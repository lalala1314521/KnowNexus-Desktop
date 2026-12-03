"""单元测试：验证 doc_parser 多格式与多编码解析适配能力。"""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from app.tools.doc_parser import (
    _clean_pdf_page_text,
    _parse_docx,
    _parse_html,
    clean_subtitle_text,
    parse_document,
)
from app.web.routers.graphs import _validate_upload


class TestDocParserAdaptation(unittest.TestCase):
    def test_gb18030_and_utf16_text_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            gbk_path = Path(tmp) / "chinese_gbk.txt"
            gbk_bytes = "第一章 深度强化学习\n核心思路是策略优化。".encode("gb18030")
            gbk_path.write_bytes(gbk_bytes)
            self.assertIsNone(_validate_upload(gbk_path.name, gbk_bytes))

            res = parse_document(str(gbk_path))
            self.assertNotIn("error", res)
            self.assertIn("深度强化学习", res["content"])
            self.assertIn("策略优化", res["content"])

            utf16_path = Path(tmp) / "notes_utf16.txt"
            utf16_bytes = "知识星图\n跨文档概念对齐".encode("utf-16")
            utf16_path.write_bytes(utf16_bytes)
            self.assertIsNone(_validate_upload(utf16_path.name, utf16_bytes))
            res_u16 = parse_document(str(utf16_path))
            self.assertNotIn("error", res_u16)
            self.assertIn("跨文档概念对齐", res_u16["content"])

    def test_reject_binary_null_bytes_in_txt(self) -> None:
        self.assertIsNotNone(_validate_upload("bad.txt", b"hello\x00world"))

    def test_html_to_markdown_structure(self) -> None:
        html = """<!doctype html>
        <html>
          <head><title>Transformer Notes</title><style>body{color:red}</style></head>
          <body>
            <nav>Menu Item</nav>
            <main>
              <h1>Self-Attention</h1>
              <p>Queries, Keys and Values compute attention weights.</p>
              <ul><li>Scaled Dot-Product</li><li>Multi-Head</li></ul>
            </main>
            <script>console.log('noise')</script>
          </body>
        </html>"""
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "article.html"
            fp.write_text(html, encoding="utf-8")
            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            self.assertEqual(res["title"], "Transformer Notes")
            self.assertIn("# Self-Attention", res["content"])
            self.assertIn("- Scaled Dot-Product", res["content"])
            self.assertNotIn("console.log", res["content"])
            self.assertNotIn("Menu Item", res["content"])

    def test_ipynb_preserves_kernel_language_fence(self) -> None:
        nb = {
            "metadata": {"kernelspec": {"language": "python"}},
            "cells": [
                {"cell_type": "markdown", "source": ["# Experiment\n", "Summary line."]},
                {"cell_type": "code", "source": ["def add(a, b):\n", "    return a + b"]},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "demo.ipynb"
            raw = json.dumps(nb).encode("utf-8")
            fp.write_bytes(raw)
            self.assertIsNone(_validate_upload(fp.name, raw))
            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            self.assertIn("```python", res["content"])
            self.assertIn("def add(a, b):", res["content"])

    def test_code_file_fenced_with_language(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "solver.py"
            fp.write_text("def solve(x):\n    return x * 2\n", encoding="utf-8")
            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            self.assertIn("```python", res["content"])
            self.assertIn("def solve(x):", res["content"])

    def test_pdf_text_cleaning_repairs_hyphenation_and_cjk_wraps(self) -> None:
        raw = "atten-\ntion mechanism is key.\n注意力机制在长文\n本建模中表现优异。\n\n新段落开始。"
        cleaned = _clean_pdf_page_text(raw)
        self.assertIn("attention mechanism is key.", cleaned)
        self.assertIn("注意力机制在长文本建模中表现优异。", cleaned)
        self.assertIn("\n\n新段落开始。", cleaned)

    def test_subtitle_strips_timestamps_and_html_tags(self) -> None:
        srt = (
            "1\n00:00:01,000 --> 00:00:04,000\n<i>First</i> line\n\n"
            "2\n00:00:04,500 --> 00:00:07,000\nSecond <b>line</b>\n"
        )
        cleaned = clean_subtitle_text(srt)
        self.assertEqual(cleaned, "First line\nSecond line")

    def test_docx_preserves_headings_and_markdown_tables(self) -> None:
        try:
            from docx import Document
        except ImportError:
            self.skipTest("python-docx not installed")
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "sample.docx"
            doc = Document()
            doc.add_heading("系统架构", level=1)
            doc.add_paragraph("正文描述内容。")
            table = doc.add_table(rows=2, cols=2)
            table.cell(0, 0).text = "模块"
            table.cell(0, 1).text = "职责"
            table.cell(1, 0).text = "Parser"
            table.cell(1, 1).text = "结构化解析"
            doc.save(str(fp))

            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            self.assertIn("# 系统架构", res["content"])
            self.assertIn("| 模块 | 职责 |", res["content"])
            self.assertIn("| --- | --- |", res["content"])
            self.assertIn("| Parser | 结构化解析 |", res["content"])

    def test_rst_txt_underlined_headings_and_clean_graph_title(self) -> None:
        from app.services.graph_generation import _derive_graph_title

        rst_sample = (
            "Python 内置对象参考\n"
            "*******************\n\n"
            "正文介绍。\n\n"
            "内置类型\n"
            "========\n\n"
            "* 逻辑值检测\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "index.txt"
            fp.write_text(rst_sample, encoding="utf-8")
            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            self.assertIn("# Python 内置对象参考", res["content"])
            self.assertIn("## 内置类型", res["content"])
            self.assertNotIn("*******************", res["content"])
            self.assertEqual(_derive_graph_title(rst_sample), "Python 内置对象参考")

    def test_rst_grid_table_simple_table_and_cjk_wrap_conversion(self) -> None:
        sphinx_txt = (
            '产生布尔值结果的运算和内置函数总是返回 "0" 或 "False" 作为假值，"1" 或 "True" 作为真值，除非另行说明。\n'
            '（重要例外：布尔运算 "or" 和 "and" 总\n'
            '是返回其中一个操作数。）\n\n'
            '布尔运算 --- "and", "or", "not"\n'
            '===============================\n\n'
            '这些属于布尔运算，按优先级升序排列：\n\n'
            '+---------------+-----------------------------------+---------+\n'
            '| 运算          | 结果：                            | 备注    |\n'
            '|===============|===================================|=========|\n'
            '| "x or y"      | 如果 x 为真值，则 x，否则 y       | (1)     |\n'
            '+---------------+-----------------------------------+---------+\n'
            '| "x and y"     | 如果 x 为假值，则返回 x，否则     | (2)     |\n'
            '|               | 返回 y                            |         |\n'
            '+---------------+-----------------------------------+---------+\n'
            '| "not x"       | 如果 x 为假值，则为 "True"，否    | (3)     |\n'
            '|               | 则为 "False"                      |         |\n'
            '+---------------+-----------------------------------+---------+\n\n'
            '========  ==================\n'
            '类型      说明\n'
            '========  ==================\n'
            'int       任意精度整数\n'
            'float     双精度\n'
            '          浮点数\n'
            '========  ==================\n'
        )
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "stdtypes.txt"
            fp.write_text(sphinx_txt, encoding="utf-8")
            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            content = res["content"]
            self.assertIn("总是返回其中一个操作数", content)
            self.assertIn('## 布尔运算 --- "and", "or", "not"', content)
            self.assertIn("| 运算 | 结果： | 备注 |", content)
            self.assertIn("| --- | --- | --- |", content)
            self.assertIn('| "x and y" | 如果 x 为假值，则返回 x，否则返回 y | (2) |', content)
            self.assertIn('| "not x" | 如果 x 为假值，则为 "True"，否则为 "False" | (3) |', content)
            self.assertNotIn("+---------------+", content)
            self.assertNotIn("|===============|", content)
            self.assertIn("| 类型 | 说明 |", content)
            self.assertIn("| float | 双精度浮点数 |", content)

    def test_python_doctest_blocks_fenced_and_sphinx_literals_cleaned(self) -> None:
        doctest_txt = (
            "返回表示一个整数的字节数组。\n\n"
            "   >>> (1024).to_bytes(2, byteorder='big')\n"
            "   b'\\x04\\x00'\n"
            "   >>> (-1024).to_bytes(10, byteorder='big', signed=True)\n"
            "   b'\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xfc\\x00'\n\n"
            "byteorder 参数确定用于表示整数的字节序，默认为 \"\"'big'\"\"。\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "int_docs.txt"
            fp.write_text(doctest_txt, encoding="utf-8")
            res = parse_document(str(fp))
            self.assertNotIn("error", res)
            content = res["content"]
            self.assertIn("```python\n>>> (1024).to_bytes(2, byteorder='big')\nb'\\x04\\x00'", content)
            self.assertIn("`\'big\'`", content)
            self.assertNotIn('""\'big\'""', content)


class DocParserFidelityTests(unittest.TestCase):
    def test_parse_html_preserves_headings_tables_links_and_emphasis(self) -> None:
        html = """<!doctype html>
<html>
  <head><title>Transformer Notes</title></head>
  <body>
    <nav>Skip Navigation</nav>
    <article>
      <h1>Attention Mechanism</h1>
      <p>The <strong>scaled dot-product</strong> uses <em>softmax</em> from <a href="https://arxiv.org/abs/1706.03762">Vaswani et al.</a>.</p>
      <table>
        <tr><th>Layer</th><th>Complexity</th></tr>
        <tr><td><a href="https://arxiv.org/abs/1706.03762">Self-Attention</a></td><td>O(n^2 d)</td></tr>
      </table>
      <pre><code class="language-python">def attn(q, k, v): return v</code></pre>
    </article>
  </body>
</html>
"""
        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "sample.html"
            fp.write_text(html, encoding="utf-8")
            result = _parse_html(fp)

        self.assertEqual(result["title"], "Transformer Notes")
        content = result["content"]
        self.assertIn("Attention Mechanism", content)
        self.assertIn("**scaled dot-product**", content)
        self.assertIn("*softmax*", content)
        self.assertIn("[Vaswani et al.](https://arxiv.org/abs/1706.03762)", content)
        self.assertIn("| Layer | Complexity |", content)
        self.assertIn("[Self-Attention](https://arxiv.org/abs/1706.03762)", content)
        self.assertNotIn("Skip Navigation", content)

    def test_parse_docx_preserves_bold_italic_hyperlink_and_table(self) -> None:
        from docx import Document
        from docx.opc.constants import RELATIONSHIP_TYPE as RT
        from docx.oxml import OxmlElement
        from docx.oxml.ns import qn

        with tempfile.TemporaryDirectory() as tmp:
            fp = Path(tmp) / "paper.docx"
            doc = Document()
            doc.add_heading("Research Summary", level=1)
            p = doc.add_paragraph("Key finding: ")
            bold_run = p.add_run("causal invariance")
            bold_run.bold = True
            p.add_run(" improves ")
            italic_run = p.add_run("out-of-distribution")
            italic_run.italic = True
            p.add_run(" generalization via ")

            # Add an authentic Word hyperlink element
            r_id = p.part.relate_to("https://example.org/paper", RT.HYPERLINK, is_external=True)
            hyperlink = OxmlElement("w:hyperlink")
            hyperlink.set(qn("r:id"), r_id)
            h_run = OxmlElement("w:r")
            h_text = OxmlElement("w:t")
            h_text.text = "reference appendix"
            h_run.append(h_text)
            hyperlink.append(h_run)
            p._p.append(hyperlink)

            tbl = doc.add_table(rows=2, cols=2)
            tbl.cell(0, 0).text = "Metric"
            tbl.cell(0, 1).text = "Score"
            tbl.cell(1, 0).text = "F1"
            tbl.cell(1, 1).text = "0.94"
            doc.save(str(fp))

            result = _parse_docx(fp)

        self.assertEqual(result["title"], "Research Summary")
        content = result["content"]
        self.assertIn("# Research Summary", content)
        self.assertIn("**causal invariance**", content)
        self.assertIn("*out-of-distribution*", content)
        self.assertIn("[reference appendix](https://example.org/paper)", content)
        self.assertIn("| Metric | Score |", content)
        self.assertIn("| F1 | 0.94 |", content)

    def test_clean_subtitle_text_strips_vtt_metadata_and_tags(self) -> None:
        raw = "WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<c>Hello</c> world\n"
        self.assertEqual(clean_subtitle_text(raw), "Hello world")


if __name__ == "__main__":
    unittest.main()
