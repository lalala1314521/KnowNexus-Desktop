"""Generated fixtures with interleaved drawing commands, no user documents."""
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


def document(*pages, mapping=None):
    # Include an embedded raster as well as vector drawing commands.
    objs = [b"<< /Type /Catalog /Pages 2 0 R >>",
            ("<< /Type /Pages /Count %d /Kids [%s] >>" %
             (len(pages), " ".join(f"{5+i*2} 0 R" for i in range(len(pages))))).encode(),
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
            b"<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceRGB "
            b"/BitsPerComponent 8 /Length 3 >>\nstream\n\x00\x10\xfa\nendstream"]
    for rotation, commands in pages:
        objs.append((f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Rotate {rotation} "
                     f"/Resources << /Font << /F1 3 0 R >> /XObject << /Im 4 0 R >> >> "
                     f"/Contents {len(objs)+2} 0 R >>").encode())
        stream = "\n".join(commands).encode()
        objs.append(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream")
    if mapping:
        # A real ToUnicode map without requiring fonts installed on the host.
        objs[2] = objs[2][:-2] + b"/ToUnicode %d 0 R >>" % (len(objs)+1)
        cmap = ("/CIDInit /ProcSet findresource begin 12 dict begin begincmap\n"
                "1 begincodespacerange <00> <FF> endcodespacerange\n"
                f"{len(mapping)} beginbfchar\n" +
                "\n".join(f"<{ord(a):02X}> <{ord(b):04X}>" for a, b in mapping.items()) +
                "\nendbfchar endcmap CMapName currentdict /CMap defineresource pop end end").encode()
        objs.append(b"<< /Length %d >>\nstream\n" % len(cmap) + cmap + b"\nendstream")
    raw = bytearray(b"%PDF-1.7\n")
    offsets = []
    for n, obj in enumerate(objs, 1):
        offsets.append(len(raw))
        raw.extend(b"%d 0 obj\n" % n + obj + b"\nendobj\n")
    start = len(raw)
    raw.extend(b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs)+1))
    for offset in offsets:
        raw.extend(b"%010d 00000 n \n" % offset)
    raw.extend(b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF" % (len(objs)+1, start))
    return bytes(raw)


def line(x, y, text):
    return f"BT /F1 11 Tf 1 0 0 1 {x} {y} Tm ({text}) Tj ET"


def columns(top, left, right, count=4, split=330):
    return [line(x, top-i*17, f"{side}{i} Example material.") for i in range(count)
            for x, side in ((38, left), (split, right))]


def mixed_page():
    return (0, columns(760, "L", "R") + ["40 425 520 195 re S", line(75, 510, "Input"),
            line(350, 510, "Output"), line(235, 402, "Fig 1. Overview")] + columns(362, "A", "B"))


class PdfLayoutTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "sample.pdf"

    def test_cold_start(self):
        proc = subprocess.run([sys.executable, "-c", "import sys, app.web.sidecar, app.web.server, "
            "app.tools.doc_parser, app.services.source_layout; "
            "assert not any(k.startswith('pypdfium2') for k in sys.modules)"],
            env={**os.environ, "KNOWNEXUS_DATA_DIR": str(self.path.parent), "PYTHON_DOTENV_DISABLED": "1"},
            capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)

    def test_reading_order(self):
        from app.tools.doc_parser import parse_document
        self.path.write_bytes(document(mixed_page()))
        result = parse_document(str(self.path))
        text = result["content"]
        parts = ["L0", "L3", "R0", "R3", "Input", "Output", "Fig 1.", "A0", "A3", "B0", "B3"]
        self.assertEqual(sorted(parts, key=text.index), parts)
        for span in result["layout"]["pages"][0]["lines"]:
            self.assertEqual(text[span["start"]:span["end"]], span["text"])
            self.assertTrue(all(0 <= v <= 1 for v in span["rect"]))
        self.assertTrue(result["layout"]["pages"][0]["figures"])

    def test_short_unequal_columns_drawing_order_and_caption(self):
        from app.tools.pdf_layout import parse_pdf

        for count, split in [(2, 211), (4, 350), (8, 370)]:
            rows = [line(45, 760, "A heading spanning the entire top of the two columns of the document.")]
            rows += columns(740, "L", "R", count=count, split=split)
            rows.append(line(235, 740-count*17, "Fig 2. Overview"))
            for commands in (rows, list(reversed(rows))):
                self.path.write_bytes(document((0, commands)))
                output = parse_pdf(self.path)["content"]
                keys = ["A heading", "L0", f"L{count-1}", "R0", f"R{count-1}", "Fig 2."]
                self.assertEqual(sorted(keys, key=output.index), keys, output)

    def test_chinese_mapping_same_text_distinct_pages_and_positions(self):
        from app.tools.pdf_layout import parse_pdf
        rows = [line(36, 730, "ABCD"), line(331, 730, "CDEF"),
                line(36, 708, "EFAB"), line(331, 708, "ABCD")]
        self.path.write_bytes(document((0, rows), (270, rows), mapping=dict(zip("ABCDEF", "清风荷叶细雨"))))
        data = parse_pdf(self.path, glyphs=True)
        pages = data["layout"]["pages"]
        for page in pages:
            self.assertEqual([r["text"] for r in page["lines"]], ["清风荷叶", "细雨清风", "荷叶细雨", "清风荷叶"])
            self.assertNotEqual(page["lines"][0]["rect"], page["lines"][-1]["rect"])
        self.assertGreater(pages[1]["lines"][0]["start"], pages[0]["lines"][-1]["end"])
        self.assertEqual(pages[1]["lines"][0]["glyphs"], pages[0]["lines"][0]["glyphs"])

    def test_duplicate_paint_and_spaced_letters(self):
        from app.tools.doc_parser import parse_document
        rows = [line(40+i*7, 700, t) for i, t in enumerate("COMPUTER")]
        self.path.write_bytes(document((0, rows + [line(40, 620, "Word")] * 2 + [line(40, 560, "Word")])))
        text = parse_document(str(self.path))["content"]
        self.assertIn("COMPUTER", text)
        self.assertEqual(text.count("Word"), 2)

    def test_images_rotation_crop_and_parallel_calls(self):
        from app.tools.pdf_layout import parse_pdf, crop_png
        import struct
        self.path.write_bytes(document((90, ["q 110 0 0 90 240 400 cm /Im Do Q"]), mixed_page()))
        def worker(i):
            if i % 2:
                return parse_pdf(self.path)["layout"]["pages"][0]
            return crop_png(self.path, 1, (.4, .3875, 110/600, 90/800), scale=2)
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(worker, range(8)))
        for png in results[::2]:
            self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
            self.assertEqual(struct.unpack(">II", png[16:24]), (180, 220))
        for page in results[1::2]:
            self.assertEqual(page["rotation"], 90)
            self.assertEqual(page["lines"], [])
            self.assertTrue(page["figures"])
        with self.assertRaises(ValueError):
            crop_png(self.path, 1, (.3, .8, .9, .2))
