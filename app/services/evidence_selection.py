"""Bounded extractive recovery for long chunks. Offsets always address the original."""
from bisect import bisect_left
from collections import Counter
from itertools import groupby
import re

from app.services.evidence_context import Sentences
from app.services.jobs import ensure_job_active
from app.services.token_budget import OutputTruncated, model_budget

_SELECT = """选出下面的事实、条件和结论，忽略空行和无意义的标题。只返回 JSON 数组，列出对应的行号，不要说明理由。
"""
_MAX_CHOICES = 48
_MAX_SELECTED = 12


def compact_runs(text: str) -> str:
    """Fold only consecutive, identical, nonempty lines in prompt space."""
    if len(text) < 600 or text.count("\n") < 4:
        return text
    lines = []
    for line, run in groupby(text.splitlines(keepends=True)):
        n = sum(1 for _ in run)
        lines.append(line if n >= 4 and line.strip() else line * n)
    compact = "".join(lines)
    return compact if len(compact) * 2 <= len(text) else text


def _fenced_ranges(text: str) -> list[tuple[int, int]]:
    blocked = []
    fence = None
    for line in re.finditer(r"(?m)^[ \t]*(?:~~~|```).*?$", text):
        if fence is None:
            fence = line
        elif line.group().lstrip()[:3] == fence.group().lstrip()[:3]:
            blocked.append((fence.start(), line.end()))
            fence = None
    if fence:
        blocked.append((fence.start(), len(text)))
    return blocked


def local_fences(ranges: list[tuple[int, int]], start: int, end: int) -> list[tuple[int, int]]:
    """Project document fences onto a window that may start inside a code block."""
    first = max(0, bisect_left(ranges, (start,)) - 1)
    last = bisect_left(ranges, (end,))
    return [(max(0, a - start), min(b, end) - start) for a, b in ranges[first:last] if b > start]


def candidates(text: str, *, fences: list[tuple[int, int]] | None = None) -> list[dict]:
    sentences = Sentences.split(text)
    boundaries = iter(_fenced_ranges(text) if fences is None else fences)
    fence = next(boundaries, None)
    occurrences = Counter(text[a:b] for a, b in zip(sentences.starts, sentences.ends))
    recurring = [s for s, count in occurrences.items() if count >= 4]
    rows = {}
    for i, (a, b) in enumerate(zip(sentences.starts, sentences.ends)):
        while fence and fence[1] <= a:
            fence = next(boundaries, None)
        if fence and fence[0] < b:
            continue
        sentence = text[a:b]
        # A chunk may start in the middle of a repeated line. Exclude
        # orphan suffixes and standalone record IDs from the selection table.
        if (i == 0 and any(s != sentence and s.endswith(sentence) for s in recurring)
                or re.fullmatch(r".{1,24}(?:号|编号|ID|No\.)\s*[:：]\s*[A-Z0-9_-]+[。.]", sentence, re.I)):
            continue
        repeated = occurrences[sentence] >= 4
        if ((repeated and not re.search(r"\d|不得|须|限制|禁止|仅限|不可|不能|必须|must|only", sentence, re.I))
                or sentence.startswith(("#", "|", "~~~"))
                or not re.search(r"""[。！？!?.]["'”’」』）)]*$""", sentence)):
            continue
        if sentences.linked(i):
            a = sentences.starts[i - 1]
        quote = text[a:b]
        if 5 <= len(quote) <= 320 and quote not in rows:
            rows[quote] = {"quote": quote, "start": a, "end": b}
    return list(rows.values())


def select(text: str, llm, invoke, covered: list[dict], *, fences=None,
           within: tuple[int, int] | None = None) -> list[dict]:
    """One bounded call. The model may choose IDs but cannot write evidence."""
    ensure_job_active()
    rows = [
        row for row in candidates(text, fences=fences)
        if (within is None or within[0] <= row["start"] < row["end"] <= within[1])
        and not any(row["quote"] in span["quote"] for span in covered)
    ]
    if not rows:
        return []
    budget = model_budget(llm)
    if len(rows) > _MAX_SELECTED and len(text) >= 1200:
        rows = distribute(rows, _MAX_SELECTED)
    count = min(_MAX_CHOICES, len(rows))
    # Keep head, middle and tail represented when we cannot send every row.
    while count:
        choices = [rows[i * (len(rows) - 1) // max(1, count - 1)] for i in range(count)]
        prompt = _SELECT + "\n".join(f'{i}. {row["quote"]}' for i, row in enumerate(choices, 1))
        if len(text) >= 1200 and len(choices) > 3:
            prompt += "\n只输出数字数组，最多选 8 行，格式如 [2,4]。禁止复制标题和正文。"
        if budget.fits(prompt):
            break
        count //= 2
    else:
        return []
    try:
        result = invoke(prompt, llm=llm, retries=1, array_key="ids")
    except OutputTruncated:
        # A partial list cannot establish coverage, even if its prefix parses.
        return []
    ensure_job_active()
    ids = result.get("ids") if isinstance(result, dict) else None
    if type(ids) is int:
        ids = [ids]
    if not isinstance(ids, list) or not ids or len(ids) > _MAX_CHOICES:
        return []
    if len(text) >= 1200 and all(isinstance(s, str) and not s.strip().isdigit() for s in ids):
        # Some models return a list of titles or quoted rows. A returned
        # string is never evidence. Resolve unique literal anchors only.
        resolved = set()
        for item in ids:
            numbered = re.match(r"^\s*(\d{1,3})[.)、]\s*", item)
            anchor = (item[numbered.end():] if numbered else item).strip().removeprefix("- ").strip("* ")
            if len(anchor) < 5:
                continue
            matches = [i for i, r in enumerate(choices, 1) if anchor in r["quote"]]
            if len(matches) == 1 and (not numbered or int(numbered[1]) == matches[0]):
                resolved.add(matches[0])
        return [choices[i - 1] for i in sorted(resolved)[:_MAX_SELECTED]]
    selected = set()
    for item in ids:
        if isinstance(item, list) and len(item) == 1:
            item = item[0]
        if isinstance(item, str) and re.fullmatch(r"[0-9]{1,2}", item):
            item = int(item)
        if type(item) is not int or not 1 <= item <= len(choices):
            return []
        selected.add(item)
    return [choices[i - 1] for i in sorted(selected)[:_MAX_SELECTED]]


def source_label(quote: str) -> str:
    label = re.split(r"[。！？!?；;\n]", quote, maxsplit=1)[0].strip()
    if len(label) > 60:
        label = re.split(r"[，,：:]", label, maxsplit=1)[0].strip()
    heading = re.match(r"^(?:[-*]\s+)?\*\*(.{2,60}?)\*\*", quote)
    if heading:
        label = heading[1]
    if len(label) > 60:
        # A display label may abbreviate a long English sentence. The
        # evidence and point remain intact, including any qualification.
        label = label[:60].rsplit(" ", 1)[0] if " " in label[:60] else ""
    return label if 1 < len(label) <= 60 else ""


def materialize(rows: list[dict], base: int) -> tuple[list[dict], list[dict]]:
    """Extractive points and leaf nodes. Never infer edges from selected order."""
    nodes, points = [], []
    for row in rows:
        quote = row["quote"]
        evidence = {
            "evidence": [quote],
            "spans": [{**row, "start": base + row["start"], "end": base + row["end"]}],
        }
        points.append({**evidence, "text": quote, "kind": "evidence",
                       "importance_reason": "按分段原句编号选取的可核验依据"})
        label = source_label(quote)
        if label:
            nodes.append({**evidence, "label": label, "note": quote, "node_type": "source"})
    return nodes, points


def reference_nodes(points: list[dict]) -> list[dict]:
    """Use a literal link title or filename when a selected row has no short clause."""
    nodes = []
    for point in points:
        quote = point["text"]
        title = re.search(r"(?<!!)\[([^\[\]\n]{2,60})\]\([^\n)]+\)", quote)
        filename = re.search(r"[/\\]([\w.-]{1,48}\.[A-Za-z0-9]{1,10})(?![\w./\\])", quote, re.ASCII)
        name = title or filename
        if not name or len(name[1].strip()) < 2:
            continue
        nodes.append({"label": name[1].strip(), "note": quote, "node_type": "source",
                      "evidence": point["evidence"], "spans": point["spans"]})
    return nodes


def sparse_rows(text: str) -> list[dict]:
    """Use selection first only for sparse, sentence-shaped, repetitive input."""
    compact = compact_runs(text)
    if compact == text or any(marker in text for marker in ("~~~", "|---", chr(96) * 3)):
        return []
    # Do not hide lists, tables, unterminated instructions or rich prose.
    if any(len(line.strip()) > 36 and not re.search(r"[。！？!?.]$", line.strip())
           for line in compact.splitlines()):
        return []
    rows = candidates(text)
    if not 1 <= len(rows) <= _MAX_SELECTED or any(len(r["quote"]) > 60 for r in rows):
        return []
    return rows


def distribute(rows: list[dict], count: int) -> list[dict]:
    """Reserve a choice in each consecutive band, favouring substantive sentences."""
    def weight(row):
        q = row["quote"]
        constraint = re.search(
            r"必须|不得|仅限|不能|不保证|严禁|条件|限制|例外|不再|未能|否则|禁止|"
            r"\b(?:unless|only|must|never|cannot|except|without|but|however)\b", q, re.I,
        )
        detail = re.search(r"\d|[一二三四五六七八九十]+[天次种个项步]|定义|结论|因此|用于|支持|"
                           r"\b(?:because|therefore|defines?|requires?|first|instead)\b", q, re.I)
        lead = q.startswith(("- **", "**")) or row["start"] == 0
        return (3 * bool(constraint) + 2 * bool(detail) + int(lead)
                + min(len(q), 100) / 100 - (len(q) > 260))

    count = min(count, len(rows))
    return [max(rows[i * len(rows) // count:(i + 1) * len(rows) // count], key=weight)
            for i in range(count)]


def _coverage_rows(text: str, blocked: list[tuple[int, int]]) -> list[dict]:
    """Keep a qualifying sentence attached to its premise within a paragraph."""
    rows = []
    index = 0
    for row in candidates(text):
        a, b = row["start"], row["end"]
        while index < len(blocked) and blocked[index][1] <= a:
            index += 1
        if index < len(blocked) and blocked[index][0] < b:
            continue
        q = row["quote"]
        if (q.startswith(("!", "<", ">", "http", "{", "[{"))
                or not re.search(r"[\u4e00-\u9fff]{3}|[a-zA-Z]{4}", q)
                or q.count("|") >= 2):
            continue
        # A sentence can already include its antecedent. Merge only touching
        # excerpts on the same line, never across omitted material or a fence.
        if rows and b - rows[-1]["start"] <= 160 and re.search(r"[\u4e00-\u9fff]", q):
            prev = rows[-1]
            gap = text[prev["end"]:a]
            if (a >= prev["start"] and not gap.strip() and "\n" not in gap
                    and (a < prev["end"] or len(q) < 30 or len(prev["quote"]) < 30
                         or re.match(r"但|仅|只有|除非|其中|反之|注意|例外|然而|不过|否[则則]", q))):
                prev.update(end=b, quote=text[prev["start"]:b])
                continue
        rows.append(row)
    return [row for row in rows if len(row["quote"]) >= 18 or re.search(
        r"不得|不应|不能|不代表|不保证|禁止|仅限|必须|例外|严禁|无法|上限|下限", row["quote"]
    )]


def _rank_coverage(rows: list[dict], limit: int, room: int) -> list[dict]:
    """Balance locations in the source, not the number of sentences per band."""
    first = rows[0]["start"]
    width = max(1, rows[-1]["end"] - first)
    bands = [[] for _ in range(limit)]
    for row in rows:
        bands[(row["start"] - first) * limit // width].append(row)

    def score(row):
        q = row["quote"]
        constraint = re.search(r"必须|不得|不应|仅限|不能|不保证|严禁|条件|限制|例外|禁止|不可|"
                               r"不再|不代表|不等于|互不|无法|不[會会]|然而|否[则則]|"
                               r"\b(?:must|only|unless|except|cannot|never|without|however)\b", q, re.I)
        detail = re.search(r"\d|定义|结论|因此|支持|用于|事[实實]|原[来來]|[终終][于於]|"
                           r"\b(?:because|therefore|defines?|requires?|first|instead)\b", q, re.I)
        lead = q.startswith(("- **", "**")) or row in (rows[0], rows[-1])
        return (3 * bool(constraint) + 2 * bool(detail) + 2 * lead
                + min(len(q), 100) / 100 - max(0, len(q) - 120) / 120)

    # Prefer one per band before filling sparse bands from the remaining
    # candidates. Avoid exhausting the character budget at the start.
    ranked = []
    for band in bands:
        if band:
            ordered = sorted(band, key=score, reverse=True)
            ranked.append(ordered[0])
            band[:] = ordered[1:]
    chosen = []
    for pool in (ranked, [r for band in bands for r in band]):
        for row in sorted(pool, key=score, reverse=True):
            if len(chosen) == limit:
                break
            if len(row["quote"]) <= room:
                chosen.append(row)
                room -= len(row["quote"])
    return sorted(chosen, key=lambda r: r["start"])


def coverage_points(text: str, spans: list[dict]) -> list[dict]:
    """Supplement uncovered passages in dense documents, without adding graph edges."""
    if len(text) < 3000 or compact_runs(text) != text:
        return []
    blocked = []
    blocked.extend((s["start"], s["end"]) for s in spans)
    # Sweep intervals once. Avoid duplicating a model point, even where a
    # neighbouring sentence was included to resolve an anaphor.
    blocked.sort()
    rows = _coverage_rows(text, blocked)
    if len(rows) < 6:
        return []
    # One excerpt per started 500-character interval, bounded also by
    # one third of the original text. Keep disjoint excerpts in source order.
    limit = min(32, (len(text) + 499) // 500, (len(rows) + 1) // 2)
    result = []
    room = len(text) // 3
    for row in _rank_coverage(rows, limit, room):
        q = row["quote"]
        if result and result[-1]["spans"][0]["end"] > row["start"]:
            continue
        result.append({"text": q, "kind": "evidence", "importance_reason": "补充主线未覆盖段落的原句",
                       "evidence": [q], "spans": [row]})
    return result
