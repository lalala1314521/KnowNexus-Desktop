"""Bounded extractive recovery for long chunks. Offsets always address the original."""
from collections import Counter
from itertools import groupby
import re

from app.services.evidence_context import Sentences
from app.services.jobs import ensure_job_active
from app.services.token_budget import model_budget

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


def candidates(text: str) -> list[dict]:
    sentences = Sentences.split(text)
    occurrences = Counter(text[a:b] for a, b in zip(sentences.starts, sentences.ends))
    recurring = [s for s, count in occurrences.items() if count >= 4]
    rows = {}
    for i, (a, b) in enumerate(zip(sentences.starts, sentences.ends)):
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


def select(text: str, llm, invoke, covered: list[dict]) -> list[dict]:
    """One bounded call. The model may choose IDs but cannot write evidence."""
    ensure_job_active()
    rows = [
        row for row in candidates(text)
        if not any(row["quote"] in span["quote"] for span in covered)
    ]
    if not rows:
        return []
    budget = model_budget(llm)
    count = min(_MAX_CHOICES, len(rows))
    # Keep head, middle and tail represented when we cannot send every row.
    while count:
        choices = [rows[i * (len(rows) - 1) // max(1, count - 1)] for i in range(count)]
        prompt = _SELECT + "\n".join(f'{i}. {row["quote"]}' for i, row in enumerate(choices, 1))
        if budget.fits(prompt):
            break
        count //= 2
    else:
        return []
    result = invoke(prompt, llm=llm, retries=1, array_key="ids")
    ensure_job_active()
    ids = result.get("ids") if isinstance(result, dict) else None
    if type(ids) is int:
        ids = [ids]
    if not isinstance(ids, list) or not ids or len(ids) > _MAX_CHOICES:
        return []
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
        label = re.split(r"[。！？!?；;\n]", quote, 1)[0].strip()
        if len(label) > 60:
            label = re.split(r"[，,：:]", label, 1)[0].strip()
        if 1 < len(label) <= 60:
            nodes.append({**evidence, "label": label, "note": quote, "node_type": "source"})
    return nodes, points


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
