"""文档解析工具：支持 TXT / MD / PDF / DOCX / IPYNB / HTML / 字幕 / 代码等格式，输出规范化 Markdown 正文。"""

from __future__ import annotations

import json
import re
from pathlib import Path

_CODE_LANG_BY_SUFFIX: dict[str, str] = {
    ".py": "python",
    ".js": "javascript",
    ".ts": "typescript",
    ".tsx": "tsx",
    ".jsx": "jsx",
    ".java": "java",
    ".cpp": "cpp",
    ".c": "c",
    ".h": "c",
    ".css": "css",
    ".xml": "xml",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".sql": "sql",
    ".sh": "bash",
}

_TEXT_SUFFIXES = (
    ".txt",
    ".md",
    ".markdown",
    ".html",
    ".htm",
    ".srt",
    ".vtt",
    ".ipynb",
    *_CODE_LANG_BY_SUFFIX.keys(),
)


def _read_text_with_fallback(fp: Path) -> str:
    """优先按 UTF-8 (含 BOM) 读取，失败时兼容 Windows 中文 GB18030/GBK 编码。"""
    raw = fp.read_bytes()
    for encoding in ("utf-8-sig", "gb18030", "utf-16"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def _normalize_whitespace(text: str) -> str:
    """统一换行符并压缩超过两行的连续空行。"""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    normalized = re.sub(r"[ \t]+\n", "\n", normalized)
    normalized = re.sub(r"\n{3,}", "\n\n", normalized)
    return normalized.strip()


def _validate_magic(fp: Path, suffix: str) -> str | None:
    if suffix == ".pdf":
        with open(fp, "rb") as fh:
            if not fh.read(5).startswith(b"%PDF-"):
                return "文件内容不是有效的 PDF"
    elif suffix == ".docx":
        with open(fp, "rb") as fh:
            head = fh.read(4)
            if not head.startswith((b"PK\x03\x04", b"PK\x05\x06")):
                return "文件内容不是有效的 DOCX"
    elif suffix in _TEXT_SUFFIXES:
        with open(fp, "rb") as fh:
            raw = fh.read(4096)
            if b"\x00" in raw and not raw.startswith((b"\xff\xfe", b"\xfe\xff")):
                return "文本文件包含二进制内容"
    return None


def _normalize_rst_headings(text: str) -> str:
    """将 Sphinx/reStructuredText 风格的纯文本下划线标题转为标准 Markdown 标题。"""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    level_by_char = {"*": "#", "=": "##", "-": "###", "~": "####", "^": "####"}
    out: list[str] = []
    i = 0
    n = len(lines)
    while i < n:
        cur = lines[i]
        stripped = cur.strip()
        # 处理上划线+标题+下划线形式（如 ******\n标题\n******）
        if (
            i + 2 < n
            and len(stripped) >= 4
            and len(set(stripped)) == 1
            and stripped[0] in level_by_char
            and lines[i + 1].strip()
            and lines[i + 2].strip() == stripped
        ):
            prefix = level_by_char[stripped[0]]
            out.append(f"{prefix} {lines[i + 1].strip()}")
            i += 3
            continue
        # 处理标题+下划线形式（如 Python 内置对象参考\n*******************）
        if (
            i + 1 < n
            and stripped
            and not stripped.startswith(("#", "-", "*", ">", "|"))
            and len(stripped) <= 90
        ):
            nxt = lines[i + 1].strip()
            if len(nxt) >= 4 and len(set(nxt)) == 1 and nxt[0] in level_by_char:
                prefix = level_by_char[nxt[0]]
                out.append(f"{prefix} {stripped}")
                i += 2
                continue
        out.append(cur)
        i += 1
    return "\n".join(out)


def parse_document(file_path: str) -> dict:
    """解析文档，返回 title, content, file_type。"""
    fp = Path(file_path)
    if not fp.exists():
        return {"title": "", "content": "", "file_type": "", "error": f"文件不存在: {file_path}"}

    suffix = fp.suffix.lower()
    title = fp.stem
    magic_error = _validate_magic(fp, suffix)
    if magic_error:
        return {
            "title": title,
            "content": "",
            "file_type": suffix,
            "error": magic_error,
        }
    try:
        if suffix in (".md", ".markdown"):
            content = _normalize_whitespace(_read_text_with_fallback(fp))
            return {"title": title, "content": content, "file_type": suffix}

        if suffix == ".txt":
            raw_text = _read_text_with_fallback(fp)
            content = _normalize_whitespace(_normalize_rst_headings(raw_text))
            return {"title": title, "content": content, "file_type": suffix}

        if suffix in (".html", ".htm"):
            return _parse_html(fp)

        if suffix in _CODE_LANG_BY_SUFFIX:
            lang = _CODE_LANG_BY_SUFFIX[suffix]
            code = _read_text_with_fallback(fp).replace("\r\n", "\n").rstrip()
            content = f"# {fp.name}\n\n```{lang}\n{code}\n```"
            return {"title": title, "content": content, "file_type": suffix}

        if suffix in (".srt", ".vtt"):
            content = clean_subtitle_text(_read_text_with_fallback(fp))
            return {"title": title, "content": content, "file_type": suffix}

        if suffix == ".pdf":
            return _parse_pdf(fp)

        if suffix == ".docx":
            return _parse_docx(fp)

        if suffix == ".ipynb":
            return _parse_ipynb(fp)

        try:
            content = _normalize_whitespace(_read_text_with_fallback(fp))
            return {"title": title, "content": content, "file_type": suffix}
        except Exception:
            return {
                "title": title,
                "content": "",
                "file_type": suffix,
                "error": f"不支持的文件格式: {suffix}",
            }
    except Exception as e:
        return {"title": title, "content": "", "file_type": suffix, "error": str(e)}


def _clean_pdf_page_text(raw: str) -> str:
    """修复 PDF 提取中常见的英文连字符断词与句中硬换行，同时保留真实分段与标题。"""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    # 合并英文行尾连字符断词，如 "knowl-\nedge" -> "knowledge"
    text = re.sub(r"([A-Za-z])-\n([a-z])", r"\1\2", text)
    lines = [line.strip() for line in text.split("\n")]
    paragraphs: list[str] = []
    buf: list[str] = []

    def flush() -> None:
        if not buf:
            return
        joined = ""
        for seg in buf:
            if not joined:
                joined = seg
            elif re.search(r"[\u4e00-\u9fff]$", joined) and re.match(r"^[\u4e00-\u9fff]", seg):
                joined += seg
            else:
                joined += " " + seg
        paragraphs.append(joined)
        buf.clear()

    heading_pattern = re.compile(
        r"^(?:#{1,6}\s+|第[一二三四五六七八九十百零〇\d]+[章节篇]|[一二三四五六七八九十]+、|\d+(?:\.\d+){0,2}\s+\S)"
    )
    list_pattern = re.compile(r"^(?:[-*•·▪]|\d+[.)、])\s+")

    for line in lines:
        if not line:
            flush()
            continue
        # 跳过纯页码孤行
        if re.fullmatch(r"[-—–\s]*\d{1,4}[-—–\s]*", line):
            continue
        if heading_pattern.match(line) and len(line) <= 60:
            flush()
            paragraphs.append(line if line.startswith("#") else f"### {line}")
            continue
        if list_pattern.match(line):
            flush()
            cleaned_item = re.sub(r"^[•·▪]\s+", "- ", line)
            paragraphs.append(cleaned_item)
            continue
        buf.append(line)
        # 句末标点且长度足够时自然成段
        if re.search(r"[。！？.!?：:]$", line) and len(line) < 42:
            flush()

    flush()
    return "\n\n".join(paragraphs)


def _parse_pdf(fp: Path) -> dict:
    try:
        from PyPDF2 import PdfReader
    except ImportError:
        return {"title": fp.stem, "content": "", "file_type": ".pdf", "error": "PyPDF2 未安装"}

    reader = PdfReader(str(fp))
    title = fp.stem
    try:
        meta_title = getattr(reader.metadata, "title", None)
        if isinstance(meta_title, str) and meta_title.strip() and len(meta_title.strip()) <= 120:
            title = meta_title.strip()
    except Exception:
        pass

    sections: list[str] = []
    total_pages = len(reader.pages)
    for idx, page in enumerate(reader.pages, start=1):
        cleaned = _clean_pdf_page_text(page.extract_text() or "")
        if not cleaned:
            continue
        if total_pages > 1:
            sections.append(f"## 第 {idx} 页\n\n{cleaned}")
        else:
            sections.append(cleaned)

    content = _normalize_whitespace("\n\n".join(sections))
    return {"title": title, "content": content, "file_type": ".pdf"}


def _docx_table_to_markdown(table) -> str:
    rows: list[list[str]] = []
    for row in table.rows:
        cells = [re.sub(r"\s+", " ", cell.text.strip()).replace("|", "\\|") for cell in row.cells]
        if any(cells):
            rows.append(cells)
    if not rows:
        return ""
    col_count = max(len(r) for r in rows)
    padded = [r + [""] * (col_count - len(r)) for r in rows]
    header = "| " + " | ".join(padded[0]) + " |"
    sep = "| " + " | ".join(["---"] * col_count) + " |"
    body = ["| " + " | ".join(r) + " |" for r in padded[1:]]
    return "\n".join([header, sep, *body])


def _docx_run_to_markdown(run) -> str:
    text = run.text or ""
    if not text:
        return ""
    stripped = text.strip()
    if not stripped:
        return text
    lead = text[: len(text) - len(text.lstrip())]
    trail = text[len(text.rstrip()) :]
    font_name = ((run.font.name if run.font else "") or "").lower()
    is_mono = any(k in font_name for k in ("mono", "consolas", "courier", "menlo", "code"))
    formatted = stripped
    if is_mono and "`" not in formatted:
        formatted = f"`{formatted}`"
    else:
        if run.bold and run.italic:
            formatted = f"***{formatted}***"
        elif run.bold:
            formatted = f"**{formatted}**"
        elif run.italic:
            formatted = f"*{formatted}*"
    return f"{lead}{formatted}{trail}"


def _docx_paragraph_to_markdown(p) -> str:
    from docx.oxml.ns import qn
    from docx.text.run import Run

    parts: list[str] = []
    rels = getattr(p.part, "rels", None)
    for elem in p._p:
        tag = elem.tag
        if tag == qn("w:r"):
            parts.append(_docx_run_to_markdown(Run(elem, p)))
        elif tag == qn("w:hyperlink"):
            r_id = elem.get(qn("r:id"))
            url = ""
            if r_id and rels and r_id in rels:
                url = getattr(rels[r_id], "target_ref", "") or ""
            link_text = "".join(
                (t.text or "") for t in elem.iter(qn("w:t"))
            ).strip()
            if link_text and url:
                parts.append(f"[{link_text}]({url})")
            elif link_text:
                parts.append(link_text)
    rendered = "".join(parts).strip()
    return rendered or p.text.strip()


def _parse_docx(fp: Path) -> dict:
    try:
        from docx import Document
        from docx.oxml.table import CT_Tbl
        from docx.oxml.text.paragraph import CT_P
        from docx.table import Table
        from docx.text.paragraph import Paragraph
    except ImportError:
        return {"title": fp.stem, "content": "", "file_type": ".docx", "error": "python-docx 未安装"}

    doc = Document(str(fp))
    blocks: list[str] = []
    detected_title = ""

    for child in doc.element.body.iterchildren():
        if isinstance(child, CT_P):
            p = Paragraph(child, doc)
            plain_text = p.text.strip()
            if not plain_text:
                continue
            style_name = (p.style.name if p.style else "") or ""
            lower_style = style_name.lower()
            if lower_style == "title":
                if not detected_title:
                    detected_title = plain_text
                blocks.append(f"# {plain_text}")
            elif lower_style.startswith("heading"):
                m = re.search(r"(\d)", lower_style)
                level = min(6, max(1, int(m.group(1)))) if m else 2
                if level == 1 and not detected_title:
                    detected_title = plain_text
                blocks.append(f"{'#' * level} {plain_text}")
            elif "list bullet" in lower_style:
                blocks.append(f"- {_docx_paragraph_to_markdown(p)}")
            elif "list number" in lower_style:
                blocks.append(f"1. {_docx_paragraph_to_markdown(p)}")
            else:
                blocks.append(_docx_paragraph_to_markdown(p))
        elif isinstance(child, CT_Tbl):
            md_table = _docx_table_to_markdown(Table(child, doc))
            if md_table:
                blocks.append(md_table)

    content = _normalize_whitespace("\n\n".join(blocks))
    return {"title": detected_title or fp.stem, "content": content, "file_type": ".docx"}


def _parse_ipynb(fp: Path) -> dict:
    raw = json.loads(_read_text_with_fallback(fp))
    lang = (
        raw.get("metadata", {}).get("kernelspec", {}).get("language")
        or raw.get("metadata", {}).get("language_info", {}).get("name")
        or "python"
    )
    cells = raw.get("cells", [])
    blocks: list[str] = []
    for cell in cells:
        cell_type = cell.get("cell_type", "markdown")
        source = cell.get("source", [])
        text = "".join(source) if isinstance(source, list) else str(source)
        text = text.strip()
        if not text:
            continue
        if cell_type == "code":
            blocks.append(f"```{lang}\n{text}\n```")
        else:
            blocks.append(text)
    content = _normalize_whitespace("\n\n".join(blocks))
    return {"title": fp.stem, "content": content, "file_type": ".ipynb"}


def _parse_html_with_stdlib(html: str, default_title: str) -> tuple[str, str]:
    from html.parser import HTMLParser

    class _MarkdownHTMLParser(HTMLParser):
        def __init__(self) -> None:
            super().__init__(convert_charrefs=True)
            self.title_chunks: list[str] = []
            self.in_title = False
            self.skip_depth = 0
            self.skip_tags = {"script", "style", "nav", "footer", "header", "noscript"}
            self.blocks: list[str] = []
            self.buf: list[str] = []
            self.in_pre = False
            self.pre_lang = ""
            self.pre_buf: list[str] = []
            self.in_link = False
            self.link_href = ""
            self.link_buf: list[str] = []
            self.block_prefix = ""
            self.in_table = False
            self.table_rows: list[list[str]] = []
            self.current_row: list[str] = []
            self.in_cell = False
            self.cell_buf: list[str] = []

        def _append_inline(self, text: str) -> None:
            if self.in_link:
                self.link_buf.append(text)
            elif self.in_cell:
                self.cell_buf.append(text)
            else:
                self.buf.append(text)

        def _flush_block(self) -> None:
            text = re.sub(r"[ \t]+", " ", "".join(self.buf)).strip()
            self.buf.clear()
            prefix = self.block_prefix
            self.block_prefix = ""
            if not text:
                return
            if prefix:
                self.blocks.append(f"{prefix}{text}")
            else:
                self.blocks.append(text)

        def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
            t = tag.lower()
            attr_map = dict(attrs)
            if t == "title":
                self.in_title = True
                return
            if t in self.skip_tags:
                self.skip_depth += 1
                return
            if self.skip_depth > 0:
                return

            if t == "table":
                self._flush_block()
                self.in_table = True
                self.table_rows = []
                return
            if self.in_table:
                if t == "tr":
                    self.current_row = []
                elif t in ("th", "td"):
                    self.in_cell = True
                    self.cell_buf = []
                elif t in ("strong", "b"):
                    self._append_inline("**")
                elif t in ("em", "i"):
                    self._append_inline("*")
                elif t == "code":
                    self._append_inline("`")
                elif t == "a":
                    self.in_link = True
                    self.link_href = (attr_map.get("href") or "").strip()
                    self.link_buf = []
                return

            if t == "pre":
                self._flush_block()
                self.in_pre = True
                self.pre_lang = ""
                self.pre_buf = []
                return
            if t == "code" and self.in_pre:
                cls = attr_map.get("class") or ""
                for part in cls.split():
                    if part.startswith("language-"):
                        self.pre_lang = part[len("language-") :].strip()
                        break
                return
            if t in ("h1", "h2", "h3", "h4"):
                self._flush_block()
                self.block_prefix = f"{'#' * int(t[1])} "
            elif t == "li":
                self._flush_block()
                self.block_prefix = "- "
            elif t == "blockquote":
                self._flush_block()
                self.block_prefix = "> "
            elif t in ("p", "div", "section"):
                self._flush_block()
            elif t == "br":
                self._append_inline("\n")
            elif t in ("strong", "b"):
                self._append_inline("**")
            elif t in ("em", "i"):
                self._append_inline("*")
            elif t == "code":
                self._append_inline("`")
            elif t == "a":
                self.in_link = True
                self.link_href = (attr_map.get("href") or "").strip()
                self.link_buf = []

        def handle_endtag(self, tag: str) -> None:
            t = tag.lower()
            if t == "title":
                self.in_title = False
                return
            if t in self.skip_tags:
                self.skip_depth = max(0, self.skip_depth - 1)
                return
            if self.skip_depth > 0:
                return

            if t == "a" and self.in_link:
                self.in_link = False
                label = re.sub(r"\s+", " ", "".join(self.link_buf)).strip()
                href = self.link_href
                self.link_buf = []
                self.link_href = ""
                if label and href and not href.lower().startswith("javascript:"):
                    self._append_inline(f"[{label}]({href})")
                elif label:
                    self._append_inline(label)
                return

            if self.in_table:
                if t in ("strong", "b"):
                    self._append_inline("**")
                elif t in ("em", "i"):
                    self._append_inline("*")
                elif t == "code":
                    self._append_inline("`")
                elif t in ("th", "td") and self.in_cell:
                    self.in_cell = False
                    cell = re.sub(r"\s+", " ", "".join(self.cell_buf)).strip().replace("|", "\\|")
                    self.current_row.append(cell)
                    self.cell_buf = []
                elif t == "tr":
                    if any(self.current_row):
                        self.table_rows.append(self.current_row)
                    self.current_row = []
                elif t == "table":
                    self.in_table = False
                    if self.table_rows:
                        col_count = max(len(r) for r in self.table_rows)
                        padded = [r + [""] * (col_count - len(r)) for r in self.table_rows]
                        header = "| " + " | ".join(padded[0]) + " |"
                        sep = "| " + " | ".join(["---"] * col_count) + " |"
                        body = ["| " + " | ".join(r) + " |" for r in padded[1:]]
                        self.blocks.append("\n".join([header, sep, *body]))
                    self.table_rows = []
                return

            if t == "pre" and self.in_pre:
                self.in_pre = False
                code = "".join(self.pre_buf).strip()
                if code:
                    self.blocks.append(f"```{self.pre_lang}\n{code}\n```")
                self.pre_buf = []
                self.pre_lang = ""
                return
            if t == "code" and self.in_pre:
                return
            if t in ("strong", "b"):
                self._append_inline("**")
            elif t in ("em", "i"):
                self._append_inline("*")
            elif t == "code":
                self._append_inline("`")
            elif t in ("h1", "h2", "h3", "h4", "p", "li", "blockquote"):
                self._flush_block()

        def handle_data(self, data: str) -> None:
            if self.in_title:
                self.title_chunks.append(data)
                return
            if self.skip_depth > 0:
                return
            if self.in_pre:
                self.pre_buf.append(data)
                return
            cleaned = re.sub(r"\s+", " ", data)
            if cleaned:
                self._append_inline(cleaned)

    parser = _MarkdownHTMLParser()
    parser.feed(html)
    parser._flush_block()
    parsed_title = re.sub(r"\s+", " ", "".join(parser.title_chunks)).strip() or default_title
    return parsed_title, _normalize_whitespace("\n\n".join(parser.blocks))


def _parse_html(fp: Path) -> dict:
    html = _read_text_with_fallback(fp)
    title, stdlib_md = _parse_html_with_stdlib(html, fp.stem)

    # Prefer trafilatura markdown extraction for full articles if installed and rich.
    trafilatura_md = ""
    try:
        import trafilatura

        extracted = trafilatura.extract(
            html,
            output_format="markdown",
            include_tables=True,
            include_links=True,
            include_formatting=True,
        )
        if isinstance(extracted, str):
            trafilatura_md = _normalize_whitespace(extracted)
    except Exception:
        trafilatura_md = ""

    if trafilatura_md and (len(trafilatura_md) >= max(240, int(len(stdlib_md) * 0.75))):
        content = trafilatura_md
    else:
        content = stdlib_md or trafilatura_md
    return {"title": title or fp.stem, "content": content, "file_type": ".html"}


def clean_subtitle_text(text: str) -> str:
    """清理字幕时间轴与元数据，合并为易读段落（供 SRT/VTT 文件与在线字幕复用）。"""
    lines = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.isdigit():
            continue
        if "-->" in stripped:
            continue
        if stripped.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
            continue
        # 去掉 HTML/VTT 内联时间戳与样式标签
        stripped = re.sub(r"<[^>]+>", "", stripped).strip()
        if stripped:
            lines.append(stripped)
    return "\n".join(lines)
