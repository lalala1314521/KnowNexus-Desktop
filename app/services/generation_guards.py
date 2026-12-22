"""Validate generated text and numeric references before they enter an outline."""

from difflib import SequenceMatcher
import unicodedata


def _compact(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKC", text).casefold() if c.isalnum())


_PLACEHOLDERS = frozenset(map(_compact, (
    "标题", "主体", "实体", "关系", "客体", "性质", "完整事实", "要点", "主问题",
    "能由材料直接回答的主问题", "贯穿全文且可回答的问题", "材料试图回答的问题",
    "一个能由原文直接回答的主问题", "材料的核心问题是什么",
    "原文能够回答的核心问题", "完整简洁的事实", "简短主题", "独立完整的重点", "原文逐字连续摘录",
    "材料试图回答什么问题", "文章试图回答什么问题",
    "title", "subject", "complete fact", "main question", "key point",
    "main question directly answerable from the material",
    "a question that can be answered directly from the source",
    "a question that runs through the text and can be answered",
    "the question the material attempts to answer",
    "what question does the material try to answer",
    "what question does the text attempt to answer",
)))
_LONG_PLACEHOLDERS = tuple(value for value in _PLACEHOLDERS if len(value) >= 9)
MAX_OUTLINE_POINTS = 8


def is_placeholder(text: object) -> bool:
    if not isinstance(text, str):
        return False
    value = _compact(text)
    return value in _PLACEHOLDERS or any(
        abs(len(value) - len(template)) <= max(2, len(template) // 8)
        and SequenceMatcher(None, value, template).ratio() >= 0.88
        for template in _LONG_PLACEHOLDERS
    )


def normalize_order(ids: object, count: int, *, limit: int = MAX_OUTLINE_POINTS) -> list[int]:
    """Return zero-based positions after validating the entire numeric list."""
    if not isinstance(ids, list) or count <= 0:
        return []
    numbers = []
    for value in ids:
        if isinstance(value, str) and value.isascii() and value.isdigit():
            digits = value.lstrip("0") or "0"
            if len(digits) > len(str(count)):
                return []
            value = int(digits)
        if type(value) is not int:
            return []
        numbers.append(value)
    base = int(0 not in numbers)
    if any(not base <= value < count + base for value in numbers):
        return []
    return list(dict.fromkeys(value - base for value in numbers))[:max(0, min(limit, MAX_OUTLINE_POINTS))]
