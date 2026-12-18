"""Shared character ranges for building and verifying source-index generations."""

from app.memory.source_structure import window_ranges

CHUNK_SIZE = 800
CHUNK_OVERLAP = 120
CHUNK_SPEC = "source-index-chars-v1-800-120"


def chunk_ranges(content: str):
    yield from window_ranges(content, CHUNK_SIZE, CHUNK_OVERLAP, align_overlap=True)


def verify_chunks(content: str, chunks: list[dict]) -> None:
    if not content or not chunks:
        raise ValueError("正文或索引片段为空，无法启用索引")
    for index, ((start, end), chunk) in enumerate(zip(chunk_ranges(content), chunks, strict=True)):
        if (chunk["chunk_index"] != index or chunk["char_start"] != start
                or chunk["char_end"] != end or chunk["text"] != content[start:end]):
            raise ValueError(f"索引片段 {index + 1} 与正文范围不一致")
