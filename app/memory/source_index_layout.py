"""Shared character ranges for building and verifying source-index generations."""

import re

CHUNK_SIZE = 800
CHUNK_OVERLAP = 120
CHUNK_SPEC = "source-index-chars-v1-800-120"
_PARAGRAPH_BREAK = re.compile(r"(?:\r?\n)[ \t]*(?:\r?\n)")


def _next_chunk_end(content: str, start: int) -> int:
    hard_end = min(len(content), start + CHUNK_SIZE)
    if hard_end == len(content):
        return hard_end
    preferred_start = start + CHUNK_SIZE // 2
    candidates = [
        match.end()
        for match in _PARAGRAPH_BREAK.finditer(content, preferred_start, hard_end + 1)
        if match.end() <= hard_end
    ]
    return candidates[-1] if candidates else hard_end


def _next_chunk_start(content: str, start: int, end: int) -> int:
    overlap_start = max(start + 1, end - CHUNK_OVERLAP)
    boundaries = [
        match.end()
        for match in _PARAGRAPH_BREAK.finditer(
            content, max(start + 1, end - 2 * CHUNK_OVERLAP), overlap_start + 1,
        )
        if match.end() <= overlap_start
    ]
    next_start = boundaries[-1] if boundaries else overlap_start
    if next_start <= start or next_start >= end:
        return overlap_start
    return next_start


def chunk_ranges(content: str):
    start = 0
    while start < len(content):
        end = _next_chunk_end(content, start)
        yield start, end
        if end == len(content):
            break
        start = _next_chunk_start(content, start, end)


def verify_chunks(content: str, chunks: list[dict]) -> None:
    if not content or not chunks:
        raise ValueError("正文或索引片段为空，无法启用索引")
    for index, ((start, end), chunk) in enumerate(zip(chunk_ranges(content), chunks, strict=True)):
        if (chunk["chunk_index"] != index or chunk["char_start"] != start
                or chunk["char_end"] != end or chunk["text"] != content[start:end]):
            raise ValueError(f"索引片段 {index + 1} 与正文范围不一致")
