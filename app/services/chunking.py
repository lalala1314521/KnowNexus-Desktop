"""Structure-aware chunking and long-text tier estimation."""

from collections.abc import Callable

from app.config import config
from app.services.token_budget import estimate_text_tokens
from app.memory.source_structure import chapter_ranges
from app.services.structure_windows import windows


def classify_content(content: str) -> str:
    length = len(content or "")
    if length <= config.LONG_TEXT_THRESHOLD:
        return "S"
    if length <= config.BOOK_TEXT_THRESHOLD:
        return "M"
    return "L"


def chunk_content(
    content: str,
    max_chars: int | None = None,
    overlap_ratio: float | None = None,
    *, fit: Callable[[str], int] | None = None,
    fit_context: Callable[[str, list[dict]], int] | None = None,
) -> list[dict]:
    """Slice the original text directly. Overlap consumes part of each window."""
    size = config.SINGLE_LLM_CHUNK_LIMIT if max_chars is None else max_chars
    ratio = config.CHUNK_OVERLAP_RATIO if overlap_ratio is None else overlap_ratio
    if size <= 0 or not 0 <= ratio < 1:
        raise ValueError("分块长度必须为正数，重叠比例须在 0 到 1 之间且小于 1")
    overlap = int(size * ratio)
    chunks = []
    previous = 0
    for start, end, context in windows(content, size, overlap, fit, fit_context):
        chunks.append({"chunk_index": len(chunks), "text": content[start:end],
                       "char_start": start, "char_end": end, "new_start": previous,
                       "continued": start > 0 and content[start-1] != "\n", "context": context})
        previous = end
    return chunks


def detect_chapters(content: str, llm=None) -> list[dict]:
    return [
        {**chapter, "text": content[chapter["char_start"]:chapter["char_end"]]}
        for chapter in chapter_ranges(content)
    ]


def select_chapters(chapters: list[dict], indices: list[int] | None) -> list[dict]:
    if not indices:
        return chapters
    if any(i < 0 or i >= len(chapters) for i in indices):
        raise ValueError("选定章节已不在当前资料的章节范围内")
    chosen = set(indices)
    selected = []
    end = 0
    for index, chapter in enumerate(chapters):
        if index in chosen:
            end = max(end, chapter["subtree_end"])
        if chapter["char_start"] < end:
            selected.append(chapter)
    return selected


def estimate_long_text(content: str) -> dict:
    char_count = len(content or "")
    tier = classify_content(content)
    if tier == "L":
        blocks = sum(len(chunk_content(ch["text"])) for ch in detect_chapters(content))
    elif tier == "M":
        blocks = len(chunk_content(content))
    else:
        blocks = 1
    estimated_tokens = estimate_text_tokens(content)
    estimated_minutes = round(blocks * 0.27, 1)
    return {
        "char_count": char_count,
        "blocks": blocks,
        "estimated_tokens": estimated_tokens,
        "estimated_minutes": estimated_minutes,
        "tier": classify_content(content),
    }
