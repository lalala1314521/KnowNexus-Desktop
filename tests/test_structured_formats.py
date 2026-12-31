"""Round trips through the actual import surface, using synthetic files only."""
from pathlib import Path
import base64
import io
import json
import re
import tempfile
import unittest

from app.tools.doc_parser import parse_document, SUPPORTED_DOCUMENT_EXTENSIONS
from tests.test_pdf_layout import document, mixed_page

_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="


def word():
    from docx import Document

    doc = Document()
    doc.add_heading("Survey", 1)
    doc.add_picture(io.BytesIO(base64.b64decode(_PNG)))
    doc.add_paragraph("图 1 试件")
    table = doc.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "样品"
    table.cell(0, 1).text = "产地"
    table.cell(1, 0).text = "Mineral"
    table.cell(1, 1).paragraphs[0].add_run().add_picture(io.BytesIO(base64.b64decode(_PNG)))
    out = io.BytesIO()
    doc.save(out)
    return out.getvalue()


def notebook():
    return json.dumps({"cells": [
        dict(id="lesson", cell_type="markdown", source=["# 课堂🌱"]),
        dict(id="snippet", cell_type="code", source=["raise AssertionError()"], outputs=[
            dict(output_type="display_data", data={"text/plain": ["样本"], "image/png": _PNG,
                                                   "text/html": "<script>never()</script>"})]),
    ]}).encode()


class FormatTests(unittest.TestCase):
    def load(self, ext, data):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d, "课件" + ext)
            f.write_bytes(data)
            result = parse_document(str(f))
            self.assertFalse(result.get("error"), result)
            self.assertTrue(result["content"].strip(), ext)
            return result

    def test_importers_and_lossless_windows_for_every_extension(self):
        from app.services.chunking import chunk_content
        root = Path(__file__).resolve().parents[1]
        dialog = (root / "frontend/src/v2/features/library/ImportDialog.tsx").read_text(encoding="utf-8")
        rust = (root / "src-tauri/src/files.rs").read_text(encoding="utf-8")
        accept = re.search(r'SUPPORTED_FILE_ACCEPT\s*=\s*"([^"]+)"', dialog).group(1)
        allowed = re.search(r'ALLOWED_EXTS:.*?=\s*&\[([^\]]+)', rust, re.S).group(1)
        self.assertEqual(set(accept.split(",")), SUPPORTED_DOCUMENT_EXTENSIONS)
        self.assertEqual({"."+s for s in re.findall(r'"(\w+)"', allowed)}, SUPPORTED_DOCUMENT_EXTENSIONS)
        files = {".pdf": document(mixed_page()), ".docx": word(), ".ipynb": notebook(),
                 ".srt": b"1\n00:00:01,000 --> 00:00:02,000\n7\n",
                 ".vtt": b"WEBVTT\n\n00:01.000 --> 00:02.125\n<v Kim>47</v>\n",
                 ".rst": b"Notes\n=====\n\nInformation.", ".txt": "  原始\n    空格".encode("utf-16")}
        for suffix in (".html", ".htm"):
            files[suffix] = b'<h1>Art</h1><p><a href="https://example.org/a">see</a></p>'
        for suffix in (".md", ".markdown"):
            files[suffix] = "# 层\n![示意图](https://example.org/img)\n图 1".encode()
        for suffix in SUPPORTED_DOCUMENT_EXTENSIONS:
            with self.subTest(suffix=suffix):
                source = self.load(suffix, files.get(suffix, b"key = '\x60\x60\x60'\n# internal\n"))["content"]
                chunks = chunk_content(source, max_chars=25)
                self.assertEqual("".join(source[c["new_start"]:c["char_end"]] for c in chunks), source)
                for c in chunks:
                    self.assertEqual(source[c["char_start"]:c["char_end"]], c["text"])
                if suffix not in files:
                    self.assertIn("\x60\x60\x60\x60", source)
                if suffix in (".html", ".htm"):
                    self.assertIn("https://example.org/a", source)
        self.assertEqual(self.load(".txt", files[".txt"])["content"], "  原始\n    空格")

    def test_static_assets_recoverable_without_executing_code(self):
        data = self.load(".ipynb", notebook())
        cells = data["layout"]["cells"]
        self.assertEqual(len(cells), 4)
        self.assertEqual(cells[3]["cell_id"], "snippet")
        self.assertEqual(cells[3]["mime"], "image/png")
        self.assertNotIn("never()", data["content"])
        self.assertNotIn(_PNG, data["content"])
        data = self.load(".docx", word())
        self.assertEqual(len(data["layout"]["images"]), 2)
        for i, entry in enumerate(data["layout"]["images"], 1):
            self.assertEqual(data["content"][entry["start"]:entry["end"]], f"〔文档插图 {i}〕")
            self.assertEqual(entry["mime"], "image/png")

    def test_subtitle_offsets_time_and_numbers(self):
        data = self.load(".vtt", "WEBVTT\n\n00:01.000 --> 00:02.125\n<v Kim>47</v>\n\n"
                         "00:02.500 --> 00:03.100\n🌱\n".encode())
        self.assertEqual(data["content"], "47\n🌱")
        a, b = data["layout"]["cues"]
        self.assertEqual((a["speaker"], a["start_ms"], a["end_ms"]), ("Kim", 1000, 2125))
        self.assertEqual((b["speaker"], b["start"], b["end"]), (None, 3, 4))

    def test_assets_have_exact_version_locations_and_code_is_inert(self):
        from app.services.source_layout import version_layout

        text = "# 通知\n🌱[引用](https://example.org/doc)\n~~~txt\n![不算图](bad)\n~~~\n"
        a = version_layout(dict(id="a", parsed_content=text))
        b = version_layout(dict(id="b", parsed_content=text))
        self.assertNotEqual(a["id"], b["id"])
        link, = a["assets"]
        self.assertEqual(text[slice(*link["target"])], "https://example.org/doc")
        self.assertEqual(a["original"]["status"], "text_only")
        self.assertEqual(a["blocks"][-1]["kind"], "code")
