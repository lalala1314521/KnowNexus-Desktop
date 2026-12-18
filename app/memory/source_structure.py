"""Immutable source coordinates (Unicode codepoints, half-open ranges)."""

import hashlib
import re
from collections.abc import Iterator

STRUCTURE_REVISION = "source-structure-v2"
_HEADING_RE = re.compile(r"^(#{1,6})\s+(.+)$")
_CHAPTER_RE = re.compile(
    r"^(?:第\s*[0-9一二三四五六七八九十百千零〇]+\s*(?:章节|章|节|篇|部分)"
    r"|Chapter\s+\d+\b|\d+(?:\.\d+){0,3}[、.]?\s+\S+|[一二三四五六七八九十]+、)",
    re.IGNORECASE,
)
_FENCE_RE = re.compile(r"^[ \t]{0,3}(\x60{3,}|~{3,})")
_PAGE_RE = re.compile(r"^第\s*\d+\s*页$")
_PARAGRAPH_BREAK = re.compile(r"(?:\r?\n)[ \t]*(?:\r?\n)")


def _paragraph_end(text: str, floor: int, ceiling: int) -> int | None:
    boundary = None
    for match in _PARAGRAPH_BREAK.finditer(text, floor, ceiling + 1):
        if match.end() <= ceiling:
            boundary = match.end()
    return boundary


def window_ranges(
    content: str, size: int, overlap: int, *, align_overlap: bool = False,
) -> Iterator[tuple[int, int]]:
    """Keep v1 retrieval paragraph alignment. Generation also accepts sentence breaks."""
    if not 0 <= overlap < size:
        raise ValueError("窗口长度必须大于重叠长度且重叠长度不能为负")
    start = 0
    while start < len(content):
        end = min(len(content), start + size)
        if end == len(content):
            yield start, end
            return
        floor = start + max(size // 2, overlap)
        boundary = _paragraph_end(content, floor, end)
        if boundary is not None:
            end = boundary
        elif not align_overlap:
            for separator in ("\n", "。", "！", "？", ". ", "! ", "? "):
                pos = content.rfind(separator, floor, end)
                if pos >= 0:
                    end = pos + len(separator)
                    break
        yield start, end
        next_start = end - overlap
        if align_overlap and overlap:
            next_start = _paragraph_end(content, max(start + 1, end - 2 * overlap), next_start) or next_start
        start = next_start


def chapter_ranges(content: str) -> list[dict]:
    """Direct ranges partition the body. subtree_end includes all nested sections."""
    chapters = []
    stack = []
    cursor = heading_index = 0
    fence = ""
    for line in content.splitlines(keepends=True):
        first = line.strip()
        marker = _FENCE_RE.match(line)
        if marker:
            token = marker.group(1)
            if not fence:
                fence = token
            elif token.startswith(fence) and not line[marker.end():].strip():
                fence = ""
        elif not fence:
            heading = _HEADING_RE.match(first)
            title = heading.group(2).strip() if heading else first
            ordinal = heading_index if heading else None
            if heading:
                heading_index += 1
            if (heading or _CHAPTER_RE.match(first)) and not _PAGE_RE.fullmatch(title):
                level = len(heading.group(1)) if heading else (2 if re.match(r"^第[^章篇]*节", title) else 1)
                if not chapters and content[:cursor].strip():
                    chapters.append(dict(title="前言", char_start=0, subtree_end=cursor, level=1))
                while stack and stack[-1]["level"] >= level:
                    stack.pop()["subtree_end"] = cursor
                chapter = dict(title=title, char_start=cursor if chapters else 0, level=level,
                               heading_index=ordinal, subtree_end=len(content))
                chapters.append(chapter)
                stack.append(chapter)
        cursor += len(line)
    if not chapters:
        return [
            dict(title=f"第 {index} 部分", level=1, char_start=start, char_end=end, subtree_end=end)
            for index, (start, end) in enumerate(window_ranges(content, max(20000, len(content) // 8), 0), 1)
        ]
    for index, chapter in enumerate(chapters):
        chapter["char_end"] = chapters[index + 1]["char_start"] if index + 1 < len(chapters) else len(content)
    return chapters


def structure_id(content: str, version_id: str) -> str:
    return hashlib.sha256(f"{STRUCTURE_REVISION}\0{version_id}\0{content}".encode()).hexdigest()


def source_structure(content: str, version_id: str) -> dict:
    return {"id": structure_id(content, version_id), "chapters": chapter_ranges(content)}
