"""Exact quantities for answer verification. Never evaluate model-supplied expressions."""

from dataclasses import dataclass
from fractions import Fraction
import re


_SCALES = {
    "秒": (1, "秒"), "分钟": (60, "秒"), "小时": (3600, "秒"),
    "天": (86400, "秒"), "日": (86400, "秒"), "周": (604800, "秒"),
    "毫秒": (Fraction(1, 1000), "秒"), "星期": (604800, "秒"),
    "米": (1, "米"), "公里": (1000, "米"), "千米": (1000, "米"),
    "厘米": (Fraction(1, 100), "米"), "毫米": (Fraction(1, 1000), "米"),
    "平方米": (1, "平方米"), "公顷": (10000, "平方米"), "平方公里": (1000000, "平方米"),
    "克": (1, "克"), "千克": (1000, "克"), "公斤": (1000, "克"), "吨": (1000000, "克"),
    "升": (1000, "毫升"), "毫升": (1, "毫升"), "名": (1, "人"),
    "%": (Fraction(1, 100), "%"), "％": (Fraction(1, 100), "%"),
}
_COUNTS = set("个册人台本次件位场份座张箱套辆只名项组批家把所间节支包班枚艘")
_UNITS = set(_SCALES) | _COUNTS | {"元", "美元", "欧元", "个百分点", "倍", "年", "月", "点", "岁"}
_UNIT = "|".join(sorted(_UNITS, key=lambda s: (-len(s), s)))
_NUMBER = (
    r"[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?[万亿]?|"
    r"[零〇一二三四五六七八九两十百千万亿]+(?:点[零〇一二三四五六七八九]+)?)"
)
_LOWER = {"不少于", "不低于", "不小于", "不得少于", "不得低于", "至少", "最少", "起码", "以上", "≥", ">="}
_UPPER = {"不多于", "不高于", "不超过", "不大于", "不得超过", "至多", "最多", "以下", "以内", "≤", "<="}
_GREATER = {"高于", "大于", "超过", "多于", ">"}
_LESS = {"低于", "小于", "不足", "少于", "<"}
_PREFIX = "|".join(sorted(_LOWER | _UPPER | _GREATER | _LESS, key=lambda s: (-len(s), s)))
_QUANTITY = re.compile(
    rf"(?:(?P<prefix>{_PREFIX})\s*)?(?P<percent>百分之)?(?P<a>{_NUMBER})(?:\s*(?P<u>{_UNIT}))?"
    rf"(?:\s*(?:至|到|~|～|—|–|-)\s*(?P<pct2>百分之)?(?P<b>{_NUMBER})(?:\s*(?P<v>{_UNIT}))?)?"
    r"(?:\s*(?P<suffix>以上|以下|以内))?"
)
_DIGITS = str.maketrans("零〇一二三四五六七八九两点", "001234567892.")
SOURCE_MARKER = re.compile(
    r"(?:[\[【]\s*(?:S\s*|来源\s*#?\s*)?([+-]?\d+)\s*[\]】](?!\()|来源\s*#?\s*([+-]?\d+))", re.I,
)
_LABEL = re.compile(
    r"(?:片段|[vV])\s*#?\s*\d+|"
    r"(?m:^[ \t]*(?:#{1,6}\s*)?\d+(?:[.、)](?=\s|[^\d])))"
)


def _number(raw: str) -> Fraction:
    if len(raw) > 64:
        raise ValueError("oversized numeral")
    raw = raw.translate(_DIGITS).replace(",", "")
    if raw.startswith(("-", "+")):
        return (-1 if raw[0] == "-" else 1) * _number(raw[1:])
    for unit, factor in (("亿", 10**8), ("万", 10**4), ("千", 1000), ("百", 100), ("十", 10)):
        if unit in raw:
            lead, tail = raw.split(unit, 1)
            if unit in tail or (unit in "百千万亿" and len(tail) == 1):
                raise ValueError("ambiguous numeral")
            return _number(lead or "1") * factor + _number(tail or "0")
    return Fraction(raw)


@dataclass(frozen=True)
class Quantity:
    unit: str
    lo: Fraction | None
    hi: Fraction | None
    open_lo: bool = False
    open_hi: bool = False

def _interval(m: re.Match) -> Quantity | None:
    a, b = m["a"], m["b"]
    u = "%" if m["percent"] else m["u"]
    v = "%" if m["pct2"] else m["v"]
    bound = m["prefix"] or m["suffix"]
    if not (u or v or bound or b or a.lstrip("+-")[0].isdigit()):
        return None
    if (m["prefix"] and m["suffix"]) or (b and bound):
        return None
    if b and not u and b[-1] in "万亿" and a[-1] not in "万亿":
        a += b[-1]
    u = u or v or ""
    scale, unit = _SCALES.get(u, (1, u))
    x = _number(a) * scale
    if b:
        v = v or u
        scale, unit2 = _SCALES.get(v, (1, v))
        y = _number(b) * scale
        if unit == unit2 and x <= y:
            return Quantity(unit, x, y)
        return None
    if bound in _LOWER | _GREATER:
        return Quantity(unit, x, None, open_lo=bound in _GREATER)
    if bound in _UPPER | _LESS:
        return Quantity(unit, None, x, open_hi=bound in _LESS)
    return Quantity(unit, x, x)


def quantities(text: str) -> list[tuple[str, Quantity]]:
    """Ignore document labels, list markers, approximate and ambiguous values."""
    clean = _LABEL.sub(" ", SOURCE_MARKER.sub(" ", text.replace("**", "")))
    result = []
    for m in _QUANTITY.finditer(clean):
        if re.search(r"(?:约|约为|近|大概|预计)$", clean[:m.start()].rstrip()):
            continue
        if re.match(r"(?:左右|上下|余|多|前后)", clean[m.end():]):
            continue
        try:
            interval = _interval(m)
        except ValueError:
            continue
        if interval:
            result.append((m[0], interval))
    return result


def derive(op: str, values: list[Quantity]) -> Quantity | None:
    """Only compute named operations with compatible units and exact inputs."""
    if op == "eq":
        return values[0] if len(values) == 1 else None
    numbers = [v.lo for v in values if v.lo is not None and v.lo == v.hi]
    if len(values) < 2 or len(numbers) != len(values):
        return None
    unit = values[0].unit
    same_unit = all(v.unit == unit for v in values)
    if op in {"sum", "avg"} and same_unit:
        result = sum(numbers) / (len(values) if op == "avg" else 1)
    elif len(values) == 2:
        a, b = numbers
        if op in {"minus", "diff"} and same_unit:
            result = a - b if op == "minus" else abs(a - b)
        elif op == "mul":
            dimensions = [v.unit for v in values if v.unit not in _COUNTS | {"", "%", "倍"}]
            if len(dimensions) > 1 or (same_unit and unit in _COUNTS):
                return None
            unit = dimensions[0] if dimensions else next((v.unit for v in values if v.unit in _COUNTS), "")
            result = a * b
        elif op == "div" and b and same_unit:
            unit, result = "", a / b
        elif op == "div" and b and values[1].unit in _COUNTS | {"", "倍"}:
            result = a / b
        elif op == "ratio" and same_unit and b:
            unit, result = "%", a / b
        elif op == "growth" and same_unit and b:
            unit, result = "%", (a - b) / b
        elif op in {"raise", "cut"} and values[1].unit == "%":
            result = a * (1 + b if op == "raise" else 1 - b)
        else:
            return None
    else:
        return None
    return Quantity(unit, result, result)
