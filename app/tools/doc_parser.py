"""文档解析工具：支持 TXT / MD / PDF / DOCX / IPYNB / HTML / 字幕 / 代码等格式，输出规范化 Markdown 正文。"""

from __future__ import annotations

import json
import re
from pathlib import Path
from urllib.parse import unquote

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
    ".rst",
    ".md",
    ".markdown",
    ".html",
    ".htm",
    ".srt",
    ".vtt",
    ".ipynb",
    *_CODE_LANG_BY_SUFFIX.keys(),
)

SUPPORTED_DOCUMENT_EXTENSIONS: frozenset[str] = frozenset(
    {
        ".pdf",
        ".docx",
        *_TEXT_SUFFIXES,
    }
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


_CJK_CHAR_RE = re.compile(r"[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]")
_GRID_ROW_SEP_RE = re.compile(r"^[ \t]*\+(?:-+\+)+[ \t]*$")
_GRID_HEADER_SEP_RE = re.compile(r"^[ \t]*[+|](?:=+[+|])+[ \t]*$")
_GRID_PARTIAL_SEP_RE = re.compile(r"^[ \t]*[+|](?:(?:[ \t]+|-+|=+)[+|])+[ \t]*$")
_GRID_TEXT_PARTIAL_SEP_RE = re.compile(r"^[ \t]*\|([^|+\n]*)\+(?:[-=]+\+)+[ \t]*$")
_GRID_DATA_ROW_RE = re.compile(r"^[ \t]*\|.*\|[ \t]*$")
_SIMPLE_TABLE_BORDER_RE = re.compile(r"^[ \t]*={2,}(?:[ \t]+={2,})+[ \t]*$")


def _is_partial_grid_sep(line: str) -> bool:
    if _GRID_PARTIAL_SEP_RE.match(line) and re.search(r"[-=]{2,}", line):
        return True
    return bool(_GRID_TEXT_PARTIAL_SEP_RE.match(line))


def _display_width(text: str) -> int:
    width = 0
    for ch in text:
        width += 2 if _CJK_CHAR_RE.match(ch) else 1
    return width


def _join_wrapped_fragments(fragments: list[str]) -> str:
    """合并跨行折断的单元格或段落片段：中文之间无缝衔接，英文词间保留单空格。"""
    joined = ""
    for raw in fragments:
        seg = raw.strip()
        if not seg:
            continue
        if not joined:
            joined = seg
        elif _CJK_CHAR_RE.match(joined[-1]) or _CJK_CHAR_RE.match(seg[0]):
            joined += seg
        else:
            joined += " " + seg
    return joined


def _render_gfm_table(rows: list[list[str]], indent: str = "") -> list[str]:
    if not rows:
        return []
    col_count = max(len(r) for r in rows)
    if col_count == 0:
        return []
    normalized = [
        [cell.replace("|", "\\|").strip() for cell in (r + [""] * (col_count - len(r)))]
        for r in rows
    ]
    header = f"{indent}| " + " | ".join(normalized[0]) + " |"
    sep = f"{indent}| " + " | ".join(["---"] * col_count) + " |"
    body = [f"{indent}| " + " | ".join(r) + " |" for r in normalized[1:]]
    return [header, sep, *body]


def _split_grid_cells(line: str, col_count: int) -> list[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|"):
        stripped = stripped[:-1]
    parts = [part.strip() for part in stripped.split("|")]
    if len(parts) < col_count:
        parts.extend([""] * (col_count - len(parts)))
    elif len(parts) > col_count:
        parts = parts[: col_count - 1] + [" | ".join(parts[col_count - 1 :])]
    return parts


def _convert_rst_grid_tables(text: str) -> str:
    """将 reStructuredText / Sphinx 网格表（+---+ / |===|）转换为标准 GFM Markdown 表格。"""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    i = 0
    n = len(lines)
    in_fence = False

    while i < n:
        line = lines[i]
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            i += 1
            continue
        if in_fence or not _GRID_ROW_SEP_RE.match(line):
            out.append(line)
            i += 1
            continue

        # 尝试解析从第 i 行开始的完整网格表
        col_count = max(1, stripped.count("+") - 1)
        j = i + 1
        logical_rows: list[list[str]] = []
        current_cell_lines: list[list[str]] = [[] for _ in range(col_count)]
        has_data = False
        valid = False

        def flush_row() -> None:
            nonlocal current_cell_lines
            if any(col for col in current_cell_lines):
                logical_rows.append([_join_wrapped_fragments(col) for col in current_cell_lines])
                current_cell_lines = [[] for _ in range(col_count)]

        while j < n:
            cur = lines[j]
            if _GRID_HEADER_SEP_RE.match(cur):
                flush_row()
                j += 1
                continue
            if _GRID_ROW_SEP_RE.match(cur):
                flush_row()
                j += 1
                # 检查下一行是否仍属于当前表格
                if j < n and (
                    _GRID_DATA_ROW_RE.match(lines[j])
                    or _GRID_HEADER_SEP_RE.match(lines[j])
                    or _is_partial_grid_sep(lines[j])
                ):
                    continue
                valid = has_data
                break
            if _is_partial_grid_sep(cur):
                if not _GRID_PARTIAL_SEP_RE.match(cur):
                    text_partial = _GRID_TEXT_PARTIAL_SEP_RE.match(cur)
                    if text_partial and text_partial.group(1).strip():
                        current_cell_lines[0].append(text_partial.group(1).strip())
                flush_row()
                j += 1
                continue
            if _GRID_DATA_ROW_RE.match(cur):
                has_data = True
                cells = _split_grid_cells(cur, col_count)
                for idx in range(col_count):
                    if cells[idx]:
                        current_cell_lines[idx].append(cells[idx])
                j += 1
                continue
            break

        if valid and logical_rows:
            if out and out[-1].strip():
                out.append("")
            out.extend(_render_gfm_table(logical_rows))
            if j < n and lines[j].strip():
                out.append("")
            i = j
        else:
            out.append(line)
            i += 1

    return "\n".join(out)


def _convert_rst_simple_tables(text: str) -> str:
    """将 reStructuredText / Sphinx 简单表（=== ===）转换为标准 GFM Markdown 表格。"""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    i = 0
    n = len(lines)
    in_fence = False

    while i < n:
        line = lines[i]
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            i += 1
            continue
        if in_fence or not _SIMPLE_TABLE_BORDER_RE.match(line):
            out.append(line)
            i += 1
            continue

        # 提取列边界
        spans = [(m.start(), m.end()) for m in re.finditer(r"={2,}", line)]
        if len(spans) < 2:
            out.append(line)
            i += 1
            continue

        # 寻找结束边框（需至少有 1 行内容和 1 个底边框）
        border_indices: list[int] = []
        j = i + 1
        while j < n:
            if _SIMPLE_TABLE_BORDER_RE.match(lines[j]):
                border_indices.append(j)
                if len(border_indices) >= 2:
                    break
            elif not lines[j].strip() and border_indices:
                break
            j += 1

        if not border_indices:
            out.append(line)
            i += 1
            continue

        end_idx = border_indices[-1]
        header_sep_idx = border_indices[0] if len(border_indices) >= 2 else None

        def slice_cols(raw_line: str) -> list[str]:
            # 按视觉列宽（中文占 2 列、ASCII 占 1 列）切分，避免中文简单表列偏移。
            col_ranges: list[tuple[int, int | None]] = [
                (spans[idx][0], spans[idx + 1][0] if idx + 1 < len(spans) else None)
                for idx in range(len(spans))
            ]
            buckets: list[list[str]] = [[] for _ in spans]
            col_pos = 0
            for ch in raw_line:
                ch_w = 2 if _CJK_CHAR_RE.match(ch) else 1
                for idx, (c_start, c_end) in enumerate(col_ranges):
                    if col_pos >= c_start and (c_end is None or col_pos < c_end):
                        buckets[idx].append(ch)
                        break
                col_pos += ch_w
            return ["".join(b).strip() for b in buckets]

        def collect_section(start_line: int, stop_line: int) -> list[list[str]]:
            rows_acc: list[list[list[str]]] = []
            for k in range(start_line, stop_line):
                raw_line = lines[k]
                if not raw_line.strip():
                    continue
                cols = slice_cols(raw_line)
                # 首列有内容视为新行，首列为空则合并到上一行对应列
                if cols[0] or not rows_acc:
                    rows_acc.append([[c] if c else [] for c in cols])
                else:
                    for c_idx, val in enumerate(cols):
                        if val:
                            rows_acc[-1][c_idx].append(val)
            return [[_join_wrapped_fragments(col) for col in row] for row in rows_acc]

        if header_sep_idx is not None:
            header_rows = collect_section(i + 1, header_sep_idx)
            body_rows = collect_section(header_sep_idx + 1, end_idx)
            if len(header_rows) > 1:
                merged_header = [
                    _join_wrapped_fragments([r[c] for r in header_rows])
                    for c in range(len(spans))
                ]
                all_rows = [merged_header, *body_rows]
            else:
                all_rows = [*header_rows, *body_rows]
        else:
            all_rows = collect_section(i + 1, end_idx)

        if all_rows:
            if out and out[-1].strip():
                out.append("")
            out.extend(_render_gfm_table(all_rows))
            if end_idx + 1 < n and lines[end_idx + 1].strip():
                out.append("")
            i = end_idx + 1
        else:
            out.append(line)
            i += 1

    return "\n".join(out)


def _is_structural_line(line: str) -> bool:
    stripped = line.strip()
    if not stripped:
        return True
    if line.startswith(("    ", "\t")):
        return True
    if stripped.startswith(("#", "-", "*", "+", ">", "|", "```", "~~~", ".. ", ">>>")):
        return True
    if re.match(r"^(?:\d+[.)、]|[（(]\d+[)）])\s*", stripped):
        return True
    return False


def _unwrap_cjk_prose_lines(text: str) -> str:
    """修复 Sphinx/纯文本按固定列宽硬折行导致的中文词中断裂（如 '总\\n是返回' -> '总是返回'）。"""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    in_fence = False

    for line in lines:
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            continue
        if in_fence:
            out.append(line)
            continue

        if (
            out
            and not _is_structural_line(out[-1])
            and not _is_structural_line(line)
            and _display_width(out[-1].strip()) >= 24
            and not re.search(r"[。！？：:]$", out[-1].strip())
            and (
                _CJK_CHAR_RE.match(out[-1].strip()[-1])
                or _CJK_CHAR_RE.match(stripped[0])
            )
        ):
            prev = out[-1].rstrip()
            if _CJK_CHAR_RE.match(prev[-1]) or _CJK_CHAR_RE.match(stripped[0]):
                out[-1] = prev + stripped
            else:
                out[-1] = prev + " " + stripped
        else:
            out.append(line)

    return "\n".join(out)


_DOCTEST_PROMPT_RE = re.compile(r"^[ \t]*>>>(?:[ \t]|$)")
_DOUBLE_QUOTED_LITERAL_RE = re.compile(r'""([^"\n]+?)""')
_SPHINX_SPACED_EMPHASIS_RE = re.compile(
    r"(\S)[ \t]+\*[ \t]+([^\n*]*[\u3000-\u9fff][^\n*]*?)\*(?=[ \t]|$|[，。；：、！？）)])"
)
_RST_ADMONITION_RE = re.compile(
    r"^[ \t]*\.\.[ \t]+(note|warning|tip|important|caution|seealso|versionadded|versionchanged|deprecated)::[ \t]*(.*)$",
    re.IGNORECASE,
)
_SPHINX_VERSION_LINE_RE = re.compile(
    r"^[ \t]*(Added in version|Changed in version|Deprecated since version)[ \t]+([^\n]+?)\.?[ \t]*$"
)
_CODE_LINE_HINT_RE = re.compile(
    r"^(?:def |class |import |from |return |if |for |while |try:|except|elif |else:|with |async |const |let |var |function |public |private |#include|struct |typedef |//|/\*|>>>|\.\.\.)"
)

_ADMONITION_LABELS: dict[str, str] = {
    "note": "提示",
    "tip": "技巧",
    "warning": "注意",
    "important": "重要",
    "caution": "警告",
    "seealso": "参见",
    "versionadded": "版本新增",
    "versionchanged": "版本变更",
    "deprecated": "已弃用",
}


def _dedent_sphinx_cjk_prose(text: str) -> str:
    """解除 Sphinx 纯文本中 4-8 空格缩进的中文正文描述，避免 Markdown 误渲染为代码块。"""
    lines = text.split("\n")
    out: list[str] = []
    in_fence = False
    for line in lines:
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            continue
        if in_fence:
            out.append(line)
            continue
        leading = len(line) - len(line.lstrip(" "))
        if (
            4 <= leading <= 8
            and stripped
            and not stripped.startswith(("#", "-", "*", "+", ">", "|", ".. ", ">>>"))
            and not _CODE_LINE_HINT_RE.match(stripped)
            and len(_CJK_CHAR_RE.findall(stripped)) >= 4
            and not stripped.endswith(("{", "}", ";"))
        ):
            out.append(stripped)
        else:
            out.append(line)
    return "\n".join(out)


def _convert_rst_admonitions(text: str) -> str:
    """将 Sphinx/RST 提示指令与版本说明转换为清晰的 Markdown 引用块。"""
    lines = text.split("\n")
    out: list[str] = []
    in_fence = False
    for line in lines:
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            continue
        if in_fence:
            out.append(line)
            continue
        adm = _RST_ADMONITION_RE.match(line)
        if adm:
            kind = adm.group(1).lower()
            rest = adm.group(2).strip()
            label = _ADMONITION_LABELS.get(kind, kind)
            out.append(f"> **{label}**：{rest}" if rest else f"> **{label}**")
            continue
        ver = _SPHINX_VERSION_LINE_RE.match(line)
        if ver:
            verb = ver.group(1)
            ver_num = ver.group(2).strip()
            label = (
                "版本新增"
                if verb.startswith("Added")
                else "版本变更"
                if verb.startswith("Changed")
                else "版本弃用"
            )
            out.append(f"> **{label}**：{ver_num}")
            continue
        out.append(line)
    return "\n".join(out)


def _convert_python_doctest_blocks(text: str) -> str:
    """将 Python REPL / Sphinx doctest（>>> ...）包裹为 ```python 代码块，避免 Markdown 误解析为三层引用块。"""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    i = 0
    n = len(lines)
    in_fence = False

    while i < n:
        line = lines[i]
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            i += 1
            continue
        if in_fence or not _DOCTEST_PROMPT_RE.match(line):
            out.append(line)
            i += 1
            continue

        block: list[str] = []
        j = i
        while j < n:
            cur = lines[j]
            cur_strip = cur.strip()
            if not cur_strip:
                break
            if cur_strip.startswith(("```", "~~~", "# ", "## ", "### ", "#### ", "| ")):
                break
            if _GRID_ROW_SEP_RE.match(cur) or _SIMPLE_TABLE_BORDER_RE.match(cur):
                break
            block.append(cur)
            j += 1

        # 去掉公共前导缩进，保留代码块内部相对缩进
        indents = [len(b) - len(b.lstrip(" \t")) for b in block if b.strip()]
        common_indent = min(indents) if indents else 0
        dedented = [b[common_indent:] if len(b) >= common_indent else b.lstrip() for b in block]

        if out and out[-1].strip():
            out.append("")
        out.append("```python")
        out.extend(dedented)
        out.append("```")
        if j < n and lines[j].strip():
            out.append("")
        i = j

    return "\n".join(out)


def _clean_sphinx_inline_literals(text: str) -> str:
    """清理 Sphinx 纯文本输出中形如 ""'big'"" 的双引号字面量与含前导空格的斜体标记（跳过围栏代码块）。"""
    lines = text.split("\n")
    out: list[str] = []
    in_fence = False
    for line in lines:
        if line.strip().startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(line)
            continue
        if in_fence:
            out.append(line)
            continue
        cleaned = _DOUBLE_QUOTED_LITERAL_RE.sub(r"`\1`", line)
        cleaned = _SPHINX_SPACED_EMPHASIS_RE.sub(
            lambda m: f"{m.group(1)} *{m.group(2).strip()}*" if m.group(2).strip() else m.group(0),
            cleaned,
        )
        out.append(cleaned)
    return "\n".join(out)


def _normalize_rst_headings(text: str) -> str:
    """将 Sphinx/reStructuredText 风格的纯文本下划线标题转为标准 Markdown 标题（跳过围栏代码块）。"""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    level_by_char = {"*": "#", "=": "##", "-": "###", "~": "####", "^": "####"}
    out: list[str] = []
    i = 0
    n = len(lines)
    in_fence = False
    while i < n:
        cur = lines[i]
        stripped = cur.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            out.append(cur)
            i += 1
            continue
        if in_fence:
            out.append(cur)
            i += 1
            continue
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


def _ingest_local_markdown_images(
    md_text: str,
    md_path: Path,
    *,
    asset_base_dir: Path | str | None = None,
    asset_root: Path | str | None = None,
) -> str:
    """将本地 Markdown 中引用的相对图片安全沉淀至本地附件库，避免离线破图。

    当指定 ``asset_root``（如 Vault 根目录）时，所有相对图片解析严格限制在 ``asset_root``
    内部，禁止通过 ``..`` 或符号链接逃逸出根目录。
    """
    if not md_text or ("![" not in md_text and "<img" not in md_text.lower()):
        return md_text
    try:
        from app.web.routers.workspace import _store_image_attachment
    except Exception:
        return md_text

    base_dir = (
        Path(asset_base_dir).expanduser().resolve()
        if asset_base_dir is not None
        else md_path.parent.resolve()
    )
    if asset_root is not None:
        resolved_root = Path(asset_root).expanduser().resolve()
        if base_dir != resolved_root and resolved_root not in base_dir.parents:
            return md_text
        allowed_roots = [resolved_root]
    else:
        allowed_roots = [base_dir]
        if base_dir.parent != base_dir:
            allowed_roots.append(base_dir.parent.resolve())
    cache: dict[str, str] = {}

    def _resolve_local_image(raw_src: str) -> str | None:
        cleaned = (raw_src or "").strip().strip("<>")
        if not cleaned or cleaned.startswith(("http://", "https://", "data:", "blob:", "/api/v1/", "#")):
            return None
        if cleaned in cache:
            return cache[cleaned]
        rel_raw = cleaned.split("?", 1)[0].split("#", 1)[0]
        if not rel_raw:
            return None
        candidates_rel = [rel_raw]
        unquoted = unquote(rel_raw)
        if unquoted != rel_raw:
            candidates_rel.append(unquoted)

        for rel in candidates_rel:
            norm_rel = rel.replace("\\", "/")
            if not norm_rel or norm_rel.startswith("/") or Path(norm_rel).is_absolute():
                continue
            first_part = norm_rel.split("/", 1)[0]
            if ":" in first_part:
                continue
            if asset_root is None and norm_rel.count("..") > 1:
                continue
            try:
                raw_target = base_dir / norm_rel
                if raw_target.is_symlink():
                    continue
                candidate = raw_target.resolve()
                if not any(candidate == root or root in candidate.parents for root in allowed_roots):
                    continue
                if candidate.is_symlink() or not candidate.is_file():
                    continue
                if candidate.stat().st_size > 15 * 1024 * 1024:
                    continue
                raw = candidate.read_bytes()
                stored = _store_image_attachment(raw, filename=candidate.name)
                url = str(stored.get("url") or "")
                if url:
                    cache[cleaned] = url
                    return url
            except Exception:
                continue
        return None

    img_md_re = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)(\s+\"[^\"]*\")?\)")

    def _replace_md(match: re.Match[str]) -> str:
        resolved = _resolve_local_image(match.group(2))
        if not resolved:
            return match.group(0)
        return f"![{match.group(1)}]({resolved}{match.group(3) or ''})"

    return img_md_re.sub(_replace_md, md_text)


def parse_document(
    file_path: str,
    *,
    asset_base_dir: Path | str | None = None,
    asset_root: Path | str | None = None,
    display_name: str | None = None,
) -> dict:
    """解析文档，返回 title, content, file_type。"""
    fp = Path(file_path)
    if not fp.exists():
        return {"title": "", "content": "", "file_type": "", "error": f"文件不存在: {file_path}"}

    suffix = fp.suffix.lower()
    effective_display_name = (
        Path(display_name.strip()).name
        if isinstance(display_name, str) and display_name.strip()
        else ""
    )
    title = (Path(effective_display_name).stem or effective_display_name) if effective_display_name else fp.stem

    def _finalize_title(result: dict) -> dict:
        if effective_display_name and (not result.get("title") or result.get("title") == fp.stem):
            result["title"] = title
        return result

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
            raw_md = _read_text_with_fallback(fp)
            content = _normalize_whitespace(
                _ingest_local_markdown_images(
                    raw_md,
                    fp,
                    asset_base_dir=asset_base_dir,
                    asset_root=asset_root,
                )
            )
            return {"title": title, "content": content, "file_type": suffix}

        if suffix in (".txt", ".rst"):
            raw_text = _read_text_with_fallback(fp)
            normalized = _convert_rst_grid_tables(raw_text)
            normalized = _convert_rst_simple_tables(normalized)
            normalized = _convert_python_doctest_blocks(normalized)
            normalized = _normalize_rst_headings(normalized)
            normalized = _dedent_sphinx_cjk_prose(normalized)
            normalized = _convert_rst_admonitions(normalized)
            normalized = _unwrap_cjk_prose_lines(normalized)
            normalized = _clean_sphinx_inline_literals(normalized)
            content = _normalize_whitespace(normalized)
            return {"title": title, "content": content, "file_type": suffix}

        if suffix in (".html", ".htm"):
            return _finalize_title(_parse_html(fp))

        if suffix in _CODE_LANG_BY_SUFFIX:
            lang = _CODE_LANG_BY_SUFFIX[suffix]
            code = _read_text_with_fallback(fp).replace("\r\n", "\n").rstrip()
            heading_name = effective_display_name or fp.name
            content = f"# {heading_name}\n\n```{lang}\n{code}\n```"
            return {"title": title, "content": content, "file_type": suffix}

        if suffix in (".srt", ".vtt"):
            content = clean_subtitle_text(_read_text_with_fallback(fp))
            return {"title": title, "content": content, "file_type": suffix}

        if suffix == ".pdf":
            return _finalize_title(_parse_pdf(fp))

        if suffix == ".docx":
            return _finalize_title(_parse_docx(fp))

        if suffix == ".ipynb":
            return _finalize_title(_parse_ipynb(fp))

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


_INLINE_BULLET_GLYPHS = "▸▪•●◆◦➢➤"
_LEADING_BULLET_RE = re.compile(rf"^[{_INLINE_BULLET_GLYPHS}·\-*]\s*")
_INLINE_BULLET_SPLIT_RE = re.compile(
    rf"(?<=[\u3002\uff01\uff1f\uff1b.!?;\s])\s*[{_INLINE_BULLET_GLYPHS}]\s+"
)
_INLINE_CLAUSE_SPLIT_RE = re.compile(r"(?<=[。！？；])\s*(?=\d{1,2}[.、]\s*\S)")


def _split_inline_bullets(block: str) -> list[str]:
    """将简历/任务书段落中内联拼接的项符号（▸ / • / ▪ 等）拆分为独立 Markdown 列表项。"""
    stripped = block.strip()
    if not stripped:
        return []
    if stripped.startswith(("```", "~~~", "|", "#", ">")):
        return [stripped]

    # 检测段落内部是否存在多个内联项符号（如 "foo。▸ Agent 工程化: ... ▸ 评测与前端: ..."）
    parts = _INLINE_BULLET_SPLIT_RE.split(stripped)
    if len(parts) > 1:
        out: list[str] = []
        first = parts[0].strip()
        if first:
            if re.match(rf"^[{_INLINE_BULLET_GLYPHS}]\s*", first):
                out.append("- " + re.sub(rf"^[{_INLINE_BULLET_GLYPHS}]\s*", "", first).strip())
            else:
                out.append(first)
        for item in parts[1:]:
            cleaned = re.sub(rf"^[{_INLINE_BULLET_GLYPHS}]\s*", "", item).strip()
            if cleaned:
                out.append(f"- {cleaned}")
        return out

    # 超长单段中文任务书/规范文档若包含连续顺序编号（如 "。1. ...。2. ...。3. ..."），拆分为可读条目
    if len(stripped) >= 240:
        clause_parts = _INLINE_CLAUSE_SPLIT_RE.split(stripped)
        if len(clause_parts) >= 3:
            nums: list[int] = []
            for seg in clause_parts[1:]:
                m = re.match(r"^(\d{1,2})[.、]", seg.strip())
                if m:
                    nums.append(int(m.group(1)))
            if len(nums) >= 2 and nums[0] == 1 and nums == list(range(1, len(nums) + 1)):
                out = [clause_parts[0].strip()] if clause_parts[0].strip() else []
                for seg in clause_parts[1:]:
                    cleaned = seg.strip()
                    if cleaned:
                        out.append(cleaned)
                return out

    return [stripped]


def _extract_pdf_page_layout(page) -> str:
    """利用 PyPDF2 visitor_text 获取文本片段坐标与字号，按真实视觉阅读顺序重建段落、标题与列表。"""
    fragments: list[dict] = []

    def visitor(text: str, cm, tm, _font_dict, font_size: float) -> None:
        if not text:
            return
        cleaned = text.replace("\r", "\n")
        if not cleaned.strip():
            return
        try:
            x = float(cm[0]) * float(tm[4]) + float(cm[2]) * float(tm[5]) + float(cm[4])
            y = float(cm[1]) * float(tm[4]) + float(cm[3]) * float(tm[5]) + float(cm[5])
            scale_y = abs(float(tm[3]) * float(cm[3])) or abs(float(tm[0]) * float(cm[0])) or 1.0
            eff_size = abs(float(font_size or 0.0)) * scale_y
            if eff_size <= 0.5 or eff_size > 120:
                eff_size = abs(float(font_size or 10.5)) or 10.5
        except Exception:
            return

        # 某些 PDF 一次回调里会包含换行，按行拆成独立片段保持顺序
        sub_lines = cleaned.split("\n")
        for idx, sub in enumerate(sub_lines):
            seg = sub.strip("\t")
            if not seg.strip():
                continue
            fragments.append({
                "x": x,
                "y": y - idx * max(eff_size * 1.15, 10.0),
                "size": eff_size,
                "text": seg,
            })

    try:
        page.extract_text(visitor_text=visitor)
    except Exception:
        return ""

    if not fragments:
        return ""

    # 计算页面中位正文字号
    sizes = sorted(f["size"] for f in fragments if len(f["text"].strip()) >= 2)
    body_size = sizes[len(sizes) // 2] if sizes else 10.5
    body_size = max(6.0, min(body_size, 36.0))

    def cluster_into_lines(frags: list[dict]) -> list[dict]:
        if not frags:
            return []
        ordered = sorted(frags, key=lambda item: (-item["y"], item["x"]))
        lines_out: list[dict] = []
        for frag in ordered:
            y_tol = max(2.8, min(frag["size"], body_size) * 0.45)
            placed = False
            # 向前回看最近几行以容忍轻微基线偏移（上下标/粗体字体基线差）
            for existing in reversed(lines_out[-4:]):
                if abs(existing["y"] - frag["y"]) <= y_tol:
                    existing["frags"].append(frag)
                    placed = True
                    break
            if not placed:
                lines_out.append({"y": frag["y"], "frags": [frag]})

        lines_out.sort(key=lambda ln: -ln["y"])
        result: list[dict] = []
        for ln in lines_out:
            ln_frags = sorted(ln["frags"], key=lambda item: item["x"])
            joined = ""
            prev_end_x: float | None = None
            max_size = 0.0
            total_chars = 0
            weighted_size = 0.0
            for f in ln_frags:
                seg = f["text"].strip()
                if not seg:
                    continue
                char_len = len(seg)
                max_size = max(max_size, f["size"])
                total_chars += char_len
                weighted_size += f["size"] * char_len
                if not joined:
                    joined = seg
                else:
                    gap = (f["x"] - prev_end_x) if prev_end_x is not None else 0.0
                    cjk_join = bool(
                        _CJK_CHAR_RE.match(joined[-1]) and _CJK_CHAR_RE.match(seg[0])
                    )
                    if cjk_join and gap < f["size"] * 0.85:
                        joined += seg
                    elif (
                        gap > f["size"] * 0.32
                        or (
                            not _CJK_CHAR_RE.match(joined[-1])
                            and not _CJK_CHAR_RE.match(seg[0])
                            and joined[-1] not in "([{\"'/-"
                            and seg[0] not in ")]}\"',.:;!?/"
                        )
                    ):
                        joined += " " + seg
                    else:
                        joined += seg
                # 估算片段右边界，避免中英文粘连或过度加空格
                est_w = sum(
                    f["size"] * (0.95 if _CJK_CHAR_RE.match(ch) else 0.52) for ch in seg
                )
                prev_end_x = f["x"] + est_w

            joined = re.sub(r"[ \t]{2,}", " ", joined).strip()
            if not joined:
                continue
            avg_size = (weighted_size / total_chars) if total_chars else max_size
            result.append({
                "y": ln["y"],
                "x_min": min(f["x"] for f in ln_frags),
                "x_max": max(
                    f["x"] + len(f["text"].strip()) * f["size"] * 0.55 for f in ln_frags
                ),
                "size": avg_size,
                "max_size": max_size,
                "text": joined,
            })
        return result

    # 检测清晰的双栏布局（论文/双栏简历），避免左右栏文字跨栏混拼
    all_x_min = min(f["x"] for f in fragments)
    all_x_max = max(f["x"] + len(f["text"]) * f["size"] * 0.5 for f in fragments)
    page_width = max(1.0, all_x_max - all_x_min)
    mid_x = all_x_min + page_width * 0.5

    raw_lines = cluster_into_lines(fragments)
    if len(raw_lines) >= 14 and page_width >= 260:
        left_frags = [f for f in fragments if f["x"] < mid_x - page_width * 0.04]
        right_frags = [f for f in fragments if f["x"] >= mid_x + page_width * 0.04]
        # 计算真正跨过中线的长片段数量
        spanning = [
            f
            for f in fragments
            if f["x"] < mid_x - 10
            and (f["x"] + len(f["text"]) * f["size"] * 0.52) > mid_x + 15
        ]
        if (
            len(left_frags) >= 8
            and len(right_frags) >= 8
            and len(spanning) <= max(3, int(len(fragments) * 0.08))
        ):
            # 区分页眉全宽区与下方双栏区
            right_top_y = max(f["y"] for f in right_frags)
            header_frags = [
                f for f in fragments if f["y"] > right_top_y + body_size * 1.6
            ]
            body_left = [f for f in left_frags if f["y"] <= right_top_y + body_size * 1.6]
            body_right = [f for f in right_frags if f["y"] <= right_top_y + body_size * 1.6]
            ordered_lines = (
                cluster_into_lines(header_frags)
                + cluster_into_lines(body_left)
                + cluster_into_lines(body_right)
            )
        else:
            ordered_lines = raw_lines
    else:
        ordered_lines = raw_lines

    if not ordered_lines:
        return ""

    # 计算相邻行距中位数作为自然行高
    line_gaps = [
        ordered_lines[i - 1]["y"] - ordered_lines[i]["y"]
        for i in range(1, len(ordered_lines))
        if 0.5 < (ordered_lines[i - 1]["y"] - ordered_lines[i]["y"]) < body_size * 3.5
    ]
    typical_gap = (
        sorted(line_gaps)[len(line_gaps) // 2] if line_gaps else body_size * 1.35
    )
    typical_gap = max(body_size * 1.05, typical_gap)

    heading_pattern = re.compile(
        r"^(?:#{1,6}\s+|第[一二三四五六七八九十百零〇\d]+[章节篇]|[一二三四五六七八九十]+、|\d+(?:\.\d+){0,2}\s+\S)"
    )
    list_pattern = re.compile(rf"^(?:[-*·{_INLINE_BULLET_GLYPHS}]|\d+[.)、])\s*")

    blocks: list[str] = []
    buf: list[str] = []

    def flush_buf() -> None:
        if not buf:
            return
        joined = ""
        for seg in buf:
            if not joined:
                joined = seg
            elif joined.endswith("-") and re.match(r"^[a-z]", seg):
                joined = joined[:-1] + seg
            elif _CJK_CHAR_RE.match(joined[-1]) or _CJK_CHAR_RE.match(seg[0]):
                joined += seg
            else:
                joined += " " + seg
        for item in _split_inline_bullets(joined):
            blocks.append(item)
        buf.clear()

    prev_line: dict | None = None
    for ln in ordered_lines:
        text = ln["text"]
        # 跳过纯页码孤行
        if re.fullmatch(r"[-—–\s]*\d{1,4}[-—–\s]*", text):
            continue

        # 检测视觉段落间距或切换分栏
        if prev_line is not None:
            dy = prev_line["y"] - ln["y"]
            if dy < -body_size * 2 or dy > max(typical_gap * 1.48, body_size * 1.75):
                flush_buf()

        size_ratio = ln["size"] / body_size
        # 按视觉字号识别标题
        if size_ratio >= 1.55 and len(text) <= 80 and not re.search(r"[。！？.!?]$", text):
            flush_buf()
            blocks.append(text if text.startswith("#") else f"# {text}")
            prev_line = ln
            continue
        if size_ratio >= 1.25 and len(text) <= 70 and not re.search(r"[。！？，,;；]$", text):
            flush_buf()
            blocks.append(text if text.startswith("#") else f"## {text}")
            prev_line = ln
            continue
        if heading_pattern.match(text) and len(text) <= 65 and not re.search(r"[。！？]$", text):
            flush_buf()
            blocks.append(text if text.startswith("#") else f"### {text}")
            prev_line = ln
            continue

        # 识别列表行（含 ▸ • ▪ 等）
        if list_pattern.match(text) and not re.match(r"^\d{4}\s", text):
            flush_buf()
            normalized_item = re.sub(rf"^[{_INLINE_BULLET_GLYPHS}·]\s*", "- ", text)
            for item in _split_inline_bullets(normalized_item):
                blocks.append(item)
            prev_line = ln
            continue

        # 联系方式/元数据短行（含竖线分隔或邮箱/链接）单独成行不与正文合并
        if ("|" in text or "｜" in text) and len(text) <= 120:
            flush_buf()
            blocks.append(text)
            prev_line = ln
            continue

        buf.append(text)
        if re.search(r"[。！？.!?]$", text) and len(text) < 42:
            flush_buf()
        prev_line = ln

    flush_buf()
    return "\n\n".join(blocks)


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
            elif _CJK_CHAR_RE.match(joined[-1]) or _CJK_CHAR_RE.match(seg[0]):
                joined += seg
            else:
                joined += " " + seg
        for item in _split_inline_bullets(joined):
            paragraphs.append(item)
        buf.clear()

    heading_pattern = re.compile(
        r"^(?:#{1,6}\s+|第[一二三四五六七八九十百零〇\d]+[章节篇]|[一二三四五六七八九十]+、|\d+(?:\.\d+){0,2}\s+\S)"
    )
    list_pattern = re.compile(rf"^(?:[-*·{_INLINE_BULLET_GLYPHS}]|\d+[.)、])\s+")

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
            cleaned_item = re.sub(rf"^[{_INLINE_BULLET_GLYPHS}·]\s+", "- ", line)
            for item in _split_inline_bullets(cleaned_item):
                paragraphs.append(item)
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
        cleaned = _extract_pdf_page_layout(page)
        if not cleaned:
            cleaned = _clean_pdf_page_text(page.extract_text() or "")
        if not cleaned:
            continue
        if total_pages > 1:
            sections.append(f"## 第 {idx} 页\n\n{cleaned}")
        else:
            sections.append(cleaned)

    content = _normalize_whitespace("\n\n".join(sections))
    return {"title": title, "content": content, "file_type": ".pdf"}


def _docx_run_text_with_breaks(run_elem) -> str:
    """提取 w:r 内文本并保留 w:br / w:cr 软换行与 w:tab 制表符。"""
    from docx.oxml.ns import qn

    chunks: list[str] = []
    for child in run_elem:
        tag = child.tag
        if tag == qn("w:t"):
            chunks.append(child.text or "")
        elif tag in (qn("w:br"), qn("w:cr")):
            chunks.append("\n")
        elif tag == qn("w:tab"):
            chunks.append(" ")
    return "".join(chunks)


def _docx_run_to_markdown(run) -> str:
    text = _docx_run_text_with_breaks(run._r)
    if not text:
        return ""
    if "\n" in text:
        # 软换行分别包装，避免 **跨行** 破坏 Markdown 解析
        lines = text.split("\n")
        rendered_lines: list[str] = []
        for seg in lines:
            if not seg.strip():
                rendered_lines.append("")
            else:
                rendered_lines.append(_format_docx_inline_segment(seg, run))
        return "\n".join(rendered_lines)
    return _format_docx_inline_segment(text, run)


def _format_docx_inline_segment(text: str, run) -> str:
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


def _docx_extract_textbox_paragraphs(elem, doc) -> list[str]:
    """提取 w:drawing / w:pict 文本框内段落，跳过 mc:Fallback 防止双份重复。"""
    from docx.oxml.ns import qn
    from docx.text.paragraph import Paragraph

    mc_fallback_tag = "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"
    txbx_tag = qn("w:txbxContent")
    p_tag = qn("w:p")
    collected: list[str] = []

    def walk(node) -> None:
        if node.tag == mc_fallback_tag:
            return
        if node.tag == txbx_tag:
            for child in node:
                if child.tag == p_tag:
                    rendered = _docx_paragraph_to_markdown(Paragraph(child, doc))
                    if rendered:
                        collected.append(rendered)
            return
        for child in node:
            walk(child)

    walk(elem)
    return collected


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
        elif tag in (qn("w:ins"), qn("w:smartTag"), qn("w:sdt")):
            for sub_r in elem.iter(qn("w:r")):
                parts.append(_docx_run_to_markdown(Run(sub_r, p)))
    rendered = "".join(parts).strip()
    # 合并相邻同类加粗/斜体标记（如 **foo****bar** -> **foobar**）
    rendered = rendered.replace("****", "")
    return rendered or p.text.strip()


def _docx_paragraph_blocks(p, doc) -> tuple[list[str], str]:
    """将单个 DOCX 段落（含内嵌文本框）转为结构化 Markdown 块列表，并返回可能检测到的文档标题。"""
    from docx.oxml.ns import qn

    detected_title = ""
    out: list[str] = []
    plain_text = p.text.strip()
    if plain_text:
        style_name = (p.style.name if p.style else "") or ""
        lower_style = style_name.lower().strip()
        p_pr = p._p.find(qn("w:pPr"))
        outline_lvl = None
        if p_pr is not None:
            ol = p_pr.find(qn("w:outlineLvl"))
            if ol is not None:
                val = ol.get(qn("w:val"))
                if val is not None and val.isdigit():
                    outline_lvl = int(val)

        has_num_pr = p_pr is not None and p_pr.find(qn("w:numPr")) is not None
        ilvl = 0
        if has_num_pr and p_pr is not None:
            ilvl_el = p_pr.find(f".//{qn('w:ilvl')}")
            if ilvl_el is not None:
                v = ilvl_el.get(qn("w:val"))
                if v and v.isdigit():
                    ilvl = min(3, int(v))

        if lower_style in ("title", "标题"):
            detected_title = plain_text
            out.append(f"# {plain_text}")
        elif lower_style in ("subtitle", "副标题"):
            out.append(f"## {plain_text}")
        elif lower_style.startswith("heading") or re.match(r"^标题\s*\d+$", style_name.strip()):
            m = re.search(r"(\d)", style_name)
            level = min(6, max(1, int(m.group(1)))) if m else 2
            if level == 1:
                detected_title = plain_text
            out.append(f"{'#' * level} {plain_text}")
        elif outline_lvl is not None and outline_lvl <= 5 and len(plain_text) <= 80:
            level = min(6, outline_lvl + 1)
            if level == 1:
                detected_title = plain_text
            out.append(f"{'#' * level} {plain_text}")
        else:
            md_text = _docx_paragraph_to_markdown(p)
            indent = "  " * ilvl
            if "list bullet" in lower_style or "项目符号" in style_name:
                out.append(f"{indent}- {md_text}")
            elif "list number" in lower_style or "编号" in style_name:
                out.append(f"{indent}1. {md_text}")
            elif has_num_pr and not re.match(r"^(?:[-*+]|\d+[.)、])\s", plain_text):
                out.append(f"{indent}- {md_text}")
            else:
                for sub_line in md_text.split("\n"):
                    seg = sub_line.strip()
                    if not seg:
                        continue
                    if re.match(rf"^[{_INLINE_BULLET_GLYPHS}·]\s*", seg):
                        seg = "- " + re.sub(rf"^[{_INLINE_BULLET_GLYPHS}·]\s*", "", seg).strip()
                    out.extend(_split_inline_bullets(seg))

    # 提取段落内嵌文本框（常见于简历顶部信息栏或侧栏）
    textbox_blocks = _docx_extract_textbox_paragraphs(p._p, doc)
    for tb in textbox_blocks:
        if tb and tb not in out:
            out.extend(_split_inline_bullets(tb))

    return out, detected_title


def _docx_cell_blocks(cell, doc) -> list[str]:
    """保留单元格内部的多段落、标题、列表与嵌套表格结构，不再压扁为单行。"""
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    blocks: list[str] = []
    for child in cell._tc.iterchildren():
        if isinstance(child, CT_P):
            p_blocks, _ = _docx_paragraph_blocks(Paragraph(child, doc), doc)
            blocks.extend(p_blocks)
        elif isinstance(child, CT_Tbl):
            nested = _docx_table_to_markdown(Table(child, doc), doc)
            if nested:
                blocks.append(nested)
    return blocks


def _docx_cell_is_vmerge_continue(tc) -> bool:
    from docx.oxml.ns import qn

    tc_pr = tc.find(qn("w:tcPr"))
    if tc_pr is None:
        return False
    vmerge = tc_pr.find(qn("w:vMerge"))
    if vmerge is None:
        return False
    return (vmerge.get(qn("w:val")) or "").lower() != "restart"


def _docx_table_to_markdown(table, doc=None) -> str:
    """智能识别数据表与排版/表单长文本表（如任务书、简历），避免长段落被压进单行表格框。"""
    logical_rows: list[list[list[str]]] = []
    for row in table.rows:
        seen_tc: set[int] = set()
        row_cells: list[list[str]] = []
        for cell in row.cells:
            tc_id = id(cell._tc)
            if tc_id in seen_tc:
                continue
            seen_tc.add(tc_id)
            if _docx_cell_is_vmerge_continue(cell._tc):
                row_cells.append([])
                continue
            if doc is not None:
                c_blocks = _docx_cell_blocks(cell, doc)
            else:
                raw_lines = [ln.strip() for ln in (cell.text or "").splitlines() if ln.strip()]
                c_blocks = []
                for ln in raw_lines:
                    c_blocks.extend(_split_inline_bullets(ln))
            row_cells.append(c_blocks)
        if any(row_cells):
            logical_rows.append(row_cells)

    if not logical_rows:
        return ""

    def is_prose_row(row_cells: list[list[str]]) -> bool:
        non_empty = [c for c in row_cells if c]
        if len(non_empty) <= 1:
            # 单列行若包含多段或较长正文，按正文区块输出
            if non_empty and (len(non_empty[0]) >= 2 or len(" ".join(non_empty[0])) > 60):
                return True
        for cell_blocks in non_empty:
            joined_len = sum(len(b) for b in cell_blocks)
            if len(cell_blocks) >= 3 or joined_len > 140:
                return True
        return False

    # 如果整个表格都是单列布局，直接逐格展开为标准 Markdown 段落
    if max(len(r) for r in logical_rows) <= 1:
        expanded: list[str] = []
        for r in logical_rows:
            for cell_blocks in r:
                expanded.extend(cell_blocks)
        return "\n\n".join(expanded)

    # 混合表单表（如论文任务书：上方为短信息表，下方为长正文格子）：分段渲染，互不破坏
    sections: list[str] = []
    compact_buffer: list[list[str]] = []

    def flush_compact() -> None:
        if not compact_buffer:
            return
        col_count = max(len(r) for r in compact_buffer)
        if col_count == 1:
            sections.extend(r[0] for r in compact_buffer if r and r[0])
        else:
            padded = [r + [""] * (col_count - len(r)) for r in compact_buffer]
            header = "| " + " | ".join(padded[0]) + " |"
            sep = "| " + " | ".join(["---"] * col_count) + " |"
            body = ["| " + " | ".join(r) + " |" for r in padded[1:]]
            sections.append("\n".join([header, sep, *body]))
        compact_buffer.clear()

    for row_cells in logical_rows:
        if is_prose_row(row_cells):
            flush_compact()
            non_empty = [c for c in row_cells if c]
            if (
                len(non_empty) == 2
                and len(non_empty[0]) == 1
                and len(non_empty[0][0]) <= 32
                and not non_empty[0][0].startswith("#")
            ):
                label = re.sub(r"^[#*\s]+|[*\s]+$", "", non_empty[0][0])
                sections.append(f"### {label}\n\n" + "\n\n".join(non_empty[1]))
            else:
                for cell_blocks in non_empty:
                    if not cell_blocks:
                        continue
                    first = cell_blocks[0]
                    # 识别中文一级标题开头（如 "一、主要研究内容 ..."）并提升为清晰小节
                    m_sec = re.match(r"^([一二三四五六七八九十]+、[^\s。；：:]{1,24})\s+(.+)$", first)
                    if m_sec and len(first) > 48:
                        sections.append(f"### {m_sec.group(1)}")
                        sections.extend(_split_inline_bullets(m_sec.group(2)))
                        sections.extend(cell_blocks[1:])
                    else:
                        sections.extend(cell_blocks)
        else:
            row_strs = [
                "<br>".join(c).replace("|", "\\|").strip() if c else ""
                for c in row_cells
            ]
            if compact_buffer and len(row_strs) != len(compact_buffer[-1]):
                flush_compact()
            compact_buffer.append(row_strs)

    flush_compact()
    return "\n\n".join(s for s in sections if s.strip())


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
            p_blocks, found_title = _docx_paragraph_blocks(Paragraph(child, doc), doc)
            if found_title and not detected_title:
                detected_title = found_title
            blocks.extend(p_blocks)
        elif isinstance(child, CT_Tbl):
            md_table = _docx_table_to_markdown(Table(child, doc), doc)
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
            elif t == "img":
                img_src = (
                    attr_map.get("src")
                    or attr_map.get("data-src")
                    or attr_map.get("data-original")
                    or ""
                ).strip()
                if img_src and not img_src.lower().startswith("javascript:"):
                    img_alt = (attr_map.get("alt") or "图片").strip().replace("]", "")
                    self._flush_block()
                    self.blocks.append(f"![{img_alt}]({img_src})")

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
            include_images=True,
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
