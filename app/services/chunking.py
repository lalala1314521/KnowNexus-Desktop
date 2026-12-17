"""Structure-aware chunking and long-text tier estimation."""

import re

from app.config import config

_HEADING_RE = re.compile(r"^(#{1,6})\s+(.+)$")
_CHAPTER_RE = re.compile(
    r"^(?:第\s*[0-9一二三四五六七八九十百千零〇]+\s*(?:章节|章|节|篇|部分)"
    r"|Chapter\s+\d+\b|\d+(?:\.\d+){0,3}[、.]?\s+\S+|[一二三四五六七八九十]+、)",
    re.IGNORECASE,
)
_FENCE_RE = re.compile(r"^[ \t]{0,3}(\x60{3,}|~{3,})")
_PAGE_RE = re.compile(r"^第\s*\d+\s*页$")


def classify_content(content: str) -> str:
    length = len(content or "")
    if length <= config.LONG_TEXT_THRESHOLD:
        return "S"
    if length <= config.BOOK_TEXT_THRESHOLD:
        return "M"
    return "L"


def _window_end(content: str, start: int, size: int, overlap: int) -> int:
    """Prefer complete paragraphs and sentences, without exceeding the input budget."""
    end = min(len(content), start + size)
    if end == len(content):
        return end
    floor = start + max(size // 2, overlap)
    for separator in ("\n\n", "\n", "。", "！", "？", ". ", "! ", "? "):
        boundary = content.rfind(separator, floor, end)
        if boundary >= 0:
            return boundary + len(separator)
    return end


def chunk_content(
    content: str,
    max_chars: int | None = None,
    overlap_ratio: float | None = None,
) -> list[dict]:
    """Slice the original text directly. Overlap consumes part of each window."""
    size = config.SINGLE_LLM_CHUNK_LIMIT if max_chars is None else max_chars
    ratio = config.CHUNK_OVERLAP_RATIO if overlap_ratio is None else overlap_ratio
    if size <= 0 or not 0 <= ratio < 1:
        raise ValueError("分块长度必须为正数，重叠比例须在 0 到 1 之间且小于 1")
    overlap = int(size * ratio)
    chunks: list[dict] = []
    start = 0
    while start < len(content):
        end = _window_end(content, start, size, overlap)
        chunks.append({
            "chunk_index": len(chunks),
            "text": content[start:end],
            "char_start": start,
            "char_end": end,
        })
        if end == len(content):
            break
        start = end - overlap
    return chunks


def detect_chapters(content: str, llm=None) -> list[dict]:
    """Use original codepoint offsets, ignoring code fences and PDF page markers."""
    chapters: list[dict] = []
    current_title = "前言"
    start = cursor = 0
    fence = ""
    found_heading = False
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
            if (heading or _CHAPTER_RE.match(first)) and not _PAGE_RE.fullmatch(title):
                if content[start:cursor].strip():
                    chapters.append(_chapter(current_title, start, cursor, content))
                    start = cursor
                current_title = title
                found_heading = True
        cursor += len(line)
    if content[start:].strip():
        chapters.append(_chapter(current_title, start, len(content), content))
    if not found_heading:
        size = max(20000, len(content) // 8)
        chapters = []
        offset = 0
        while offset < len(content):
            end = min(offset + size, len(content))
            if end < len(content):
                boundary = max(content.rfind("\n", offset + size // 2, end),
                               content.rfind("。", offset + size // 2, end))
                if boundary >= 0:
                    end = boundary + 1
            if content[offset:end].strip():
                chapters.append(_chapter(f"第 {len(chapters) + 1} 部分", offset, end, content))
            offset = end
    return chapters


def _chapter(title: str, start: int, end: int, content: str) -> dict:
    return {
        "title": title or "未命名章节",
        "text": content[start:end],
        "char_start": start,
        "char_end": end,
    }


def estimate_long_text(content: str) -> dict:
    char_count = len(content or "")
    tier = classify_content(content)
    if tier == "L":
        blocks = sum(len(chunk_content(ch["text"])) for ch in detect_chapters(content))
    elif tier == "M":
        blocks = len(chunk_content(content))
    else:
        blocks = 1
    estimated_tokens = max(1, round(char_count / 1.5))
    estimated_minutes = round(blocks * 0.27, 1)
    return {
        "char_count": char_count,
        "blocks": blocks,
        "estimated_tokens": estimated_tokens,
        "estimated_minutes": estimated_minutes,
        "tier": classify_content(content),
    }
