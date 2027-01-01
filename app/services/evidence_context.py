"""Sentence boundaries and evidence recovery inside a single, authorized source window."""

from bisect import bisect_right
from dataclasses import dataclass
import re

from app.services.knowledge_contract import _normalize_evidence

# Newlines are hard boundaries. A decimal point is not a sentence boundary.
_BOUNDARY = re.compile(r"""(?:[。！？!?]+|\.(?=\s|$))["'”’」』）)]*|\r?\n""")
_CONTINUATION = re.compile(
    r"^(?:因此|因而|所以|然而|但是|不过|否则|与此同时|这(?:一|些|种|项|个|并|不|意味着|说明|使)|"
    r"它(?:们)?|上述|该(?:方法|系统|方案|过程|结论|结果|条件|更新|记录|模型)|"
    r"(?:this|these|those|therefore|however|otherwise|it)\b)", re.I,
)
_PROPOSITION = re.compile(
    r"包括|指的是|称为|表示|定义|用于|使用|依赖|需要|必须|只有|当.+时|如果|不得|不能|"
    r"不(?:会|能|再|是|覆盖|保证|等于)|没有|缺少|尚未|可能|条件|限制|取决于|"
    r"\b(?:is|are|means|requires?|depends?|unless|only|cannot|without|must)\b", re.I,
)
_LIST_ITEM = re.compile(r"^(?:[一二三四五六七八九十百\d]+[、.．)]|第.{1,8}[章节篇]|附录[：:]|[-*] )")
_MAX_STATEMENT = 320
_MAX_NODE_ADDITIONS = 6


@dataclass(frozen=True)
class Sentences:
    text: str
    starts: list[int]
    ends: list[int]

    @classmethod
    def split(cls, text: str) -> "Sentences":
        starts, ends = [], []
        left = 0
        for right in [*(m.end() for m in _BOUNDARY.finditer(text)), len(text)]:
            raw = text[left:right]
            if raw.strip():
                starts.append(left + len(raw) - len(raw.lstrip()))
                ends.append(left + len(raw.rstrip()))
            left = right
        return cls(text, starts, ends)

    def containing(self, start: int, end: int) -> int | None:
        i = bisect_right(self.starts, start) - 1
        return i if i >= 0 and end <= self.ends[i] else None

    def linked(self, i: int) -> bool:
        """Test the transition from the preceding sentence to sentence i."""
        if i <= 0 or self.ends[i] - self.starts[i - 1] > _MAX_STATEMENT:
            return False
        if "\n" in self.text[self.ends[i - 1]:self.starts[i]]:
            return False
        current = self.text[self.starts[i]:self.ends[i]]
        return bool(_CONTINUATION.search(current) or re.search(r"[，,](?:所以|因而|因此)", current))

    def expand(self, start: int, end: int) -> tuple[int, int]:
        i = self.containing(start, end)
        if i is None:
            # A single continuous quote can itself cross a sentence boundary.
            first = self.containing(start, start + 1)
            last = self.containing(end - 1, end)
            if first is None or last != first + 1 or not self.linked(last):
                return start, end
            i = last
        left, right = self.starts[i], self.ends[i]
        sentence = self.text[left:right]
        if (len(sentence) > _MAX_STATEMENT or sentence.startswith(("#", "|", "```"))
                or not re.search(r"""[。！？!?.]["'”’」』）)]*$""", sentence)):
            return start, end
        if self.linked(i):
            left = self.starts[i - 1]
        return left, right


def _subject_matches(label: str, quote: str) -> bool:
    parts = re.findall(r"(?=([\u4e00-\u9fff]{2}))", label) + re.findall(r"[a-z]{3,}", label.lower())
    lowered = quote.lower()
    return any(part in lowered for part in parts)


def _extractive(text: str, start: int, base: int, reason: str) -> dict:
    return {
        "text": text, "kind": "evidence", "importance_reason": reason,
        "evidence": [text],
        "spans": [{"start": start + base, "end": start + base + len(text), "quote": text}],
    }


def _directory(text: str, base: int, nodes: list[dict]) -> dict | None:
    lines = text.strip().splitlines()
    if (not 3 <= len(lines) <= 32 or lines[0].strip("# ：:") not in {"目录", "目次"}
            or len(text) > 800 or not all(_LIST_ITEM.match(line.strip()) for line in lines[1:])):
        return None
    body = text.strip()[len(lines[0]):].strip()
    titles = {_LIST_ITEM.sub("", line.strip(), count=1).strip() for line in lines[1:]}
    labels = {n["label"].strip() for n in nodes if isinstance(n.get("label"), str)}
    if "" in titles or len(titles & labels) < 2:
        return None
    return _extractive(body, text.index(body), base, "原文仅列出目录，保留题名及顺序")


def claim_risk(claim: str, evidence: str) -> str:
    """Flag detectable contradictions, never certify an arbitrary paraphrase."""
    if not claim or not evidence or claim.strip() == evidence.strip():
        return ""
    # Compare occurrences, not sets: swapping two values reverses a comparison
    # even when both numbers can be found in the citation.
    number = r"(?<![\d.])[+\-−]?\d+(?:\.\d+)?(?:\s*(?:[%％‰]|万元|亿元|元|公里|米|公斤|千克|毫克|小时|分钟|天|年|人|箱))?"
    def quantities(value):
        return [re.sub(r"\s+", "", q).replace("％", "%").replace("−", "-")
                for q in re.findall(number, value)]
    stated, cited = quantities(claim), quantities(evidence)
    if stated:
        available = iter(cited)
        if not all(q in available for q in stated):
            return "quantity_or_unit"
    negative = (r"未能|不(?:能|会|可|予|再|适用|允许|受|得|支持|接受|保证|包括|包含|可用|是)|"
                r"禁止|没有|并非|无法|严禁|尚未|无需|不得|"
                r"\b(?:not|never|cannot|without|no|none|neither|nor|unable|fail(?:s|ed|ing)?|lack(?:s|ed|ing)?)\b|n['’]t\b")
    if bool(re.search(negative, claim, re.I)) != bool(re.search(negative, evidence, re.I)):
        return "polarity"
    for pattern in (
        r"下降|减少|低于|缩短|下调|降低|少于|小于|更小|\b(?:decreas\w*|lower|fell|reduc\w*|drop\w*|worse|degrad\w*|declin\w*|smaller|shorter|fewer|less|below|underperform\w*|hurt\w*)\b",
        r"上升|增加|高于|延长|上调|提高|超过|大于|更大|\b(?:increas\w*|higher|rose|improv\w*|gain\w*|outperform\w*|beat\w*|exceed\w*|better|boost\w*|surpass\w*|larger|longer|more|above|stronger)\b",
        r"必然|保证|确保|证明|导致|造成|引起|所有|全部|\b(?:guarantee\w*|always|caus\w*|prove\w*)\b",
    ):
        if re.search(pattern, claim, re.I) and not re.search(pattern, evidence, re.I):
            return "direction_or_strength"
    if re.search(r"才(?:能|可)|仅(?:在|限|允许)|只(?:在|能|允许)|前提|除非|有时|暂时|\b(?:only|unless|may|might|if|provided that|except)\b", evidence, re.I):
        if claim.rstrip("。.!?！？") not in evidence:
            # Only simple possibility or explicitly preserved English->Chinese "if" conditions
            # can survive translation without forcing raw verbatim fallback.
            non_cjk_src = not re.search(r"[\u4e00-\u9fff]", evidence)
            simple_modal = (
                non_cjk_src
                and len(re.findall(r"\b(?:may|might)\b", evidence, re.I)) == 1
                and not re.search(r"\b(?:only|unless|if|when|except|provided|until|without|subject to)\b",
                                  evidence, re.I)
                and bool(re.search(r"可能|也许|或许", claim))
                and not re.search(r"仅|只|前提|除非|除外|才(?:能|可)|一定|必然|总是", claim)
            )
            preserved_if = (
                non_cjk_src
                and bool(re.search(r"\bif\b", evidence, re.I))
                and not re.search(r"\b(?:only|unless|except|provided that|may|might)\b", evidence, re.I)
                and bool(re.search(r"如果|若|当.+时|在.+情况下|条件", claim))
                and not re.search(r"一定|必然|总是", claim)
            )
            if not (simple_modal or preserved_if):
                return "scope"
    return ""


def _restore_point(point: dict, sentences: Sentences, base: int) -> dict:
    ordered = sorted(point["spans"], key=lambda s: s["start"])
    text = sentences.text
    start = ordered[0]["start"] - base
    end = max(s["end"] for s in ordered) - base
    if end - start > _MAX_STATEMENT:
        return point
    left, right = sentences.expand(start, end)
    if len(ordered) == 2:
        # Two fragments may arrive in reverse order. A gap can only be
        # filled inside one sentence or a directly linked pair.
        last = sentences.containing(ordered[1]["start"] - base, end)
        if last and sentences.linked(last) and start >= sentences.starts[last - 1]:
            left, right = sentences.expand(ordered[1]["start"] - base, end)
            if left > start:
                return point
        gap = text[ordered[0]["end"] - base:ordered[1]["start"] - base]
        if (left, right) == (start, end) and (gap.strip() or "\n" in gap):
            return point
    elif len(ordered) != 1:
        return point
    else:
        # A verbatim model statement may extend its own quotation. Only
        # accept the unique occurrence that actually contains that anchor.
        claim = str(point["text"]).strip()
        if end - start < len(claim) <= _MAX_STATEMENT and text.count(claim) == 1:
            pos = text.index(claim)
            if pos <= start and end <= pos + len(claim) and "\n" not in claim:
                left, right = min(left, pos), max(right, pos + len(claim))
                if right - left > _MAX_STATEMENT:
                    return point
        quote = text[left:right]
        # Preserve paraphrases. Repair partial or misplaced verbatim
        # statements, including omitted negations and swapped citations.
        literal = claim.rstrip("。！？，,.!?")
        misplaced = len(literal) >= 4 and literal in text and literal not in quote
        fragment = literal in quote and literal != quote.rstrip("。！？，,.!?")
        # A quote can be real while its paraphrase changes the strength
        # or direction of the claim. Prefer the exact wording in that case.
        missing_limit = any(term in quote and term not in claim for term in (
            "通常", "可能", "仅当", "只有", "不一定", "不能", "不保证", "不等于",
            "并非", "尚未", "不得", "未必", "无法", "除非", "仅限",
        ))
        stronger_claim = any(term in claim and term not in quote for term in (
            "导致", "造成", "引起", "必然", "一定会", "证明了", "确保",
        ))
        if not (misplaced or fragment or missing_limit or stronger_claim):
            if (left, right) == (start, end):
                return point
            if quote.rstrip("。！？，,.!?") == ordered[0]["quote"].rstrip("。！？，,.!?"):
                updated = _extractive(quote, left, base, "")
                return {**point, "evidence": updated["evidence"], "spans": updated["spans"]}
    return {**point, **_extractive(text[left:right], left, base, "保留原句中的前提、限定语和结论")}


def restore_points(
    points: list[dict], nodes: list[dict], text: str, base: int = 0, *, issues: list | None = None,
) -> list[dict]:
    """Use only verified local anchors. Never derive a claim from a node's free-form note."""
    directory = _directory(text, base, nodes)
    if directory and not any(p.get("_invalid") for p in points):
        return [directory]
    sentences = Sentences.split(text)
    restored = []
    covered = set()
    for index, point in enumerate(points):
        spans = point.get("spans") or []
        if spans and not point.get("_invalid"):
            point = _restore_point(point, sentences, base)
            evidence = "\n".join(dict.fromkeys(
                s["quote"] for s in sorted(point["spans"], key=lambda s: s["start"])
            ))
            reason = claim_risk(str(point["text"]), evidence)
            if reason:
                point = {**point, "text": evidence, "kind": "evidence",
                         "importance_reason": "改写可能改变原意，已保留可回查的原文"}
                if issues is not None:
                    issues.append({"code": "claim_" + reason, "path": f"key_points[{index}]",
                                   "message": "重点与引文语义可能不一致，已改用原文", "severity": "warning"})
        for span in point.get("spans", []):
            covered.add((span["start"], span["end"]))
        restored.append(point)

    additions = {}
    for node in nodes:
        label = str(node.get("label") or "")
        for span in node.get("spans", []):
            start, end = span["start"] - base, span["end"] - base
            left, right = sentences.expand(start, end)
            quote = text[left:right]
            if (node.get("_invalid") or not 8 <= len(quote) <= _MAX_STATEMENT or quote == label
                    or not _PROPOSITION.search(quote) or not _subject_matches(label, span["quote"])
                    or not re.search(r"[。！？!?.]$", quote)):
                continue
            if any(a <= left + base and b >= right + base for a, b in covered):
                continue
            additions[left, right] = _extractive(quote, left, base, "补回原文中明确说明的定义、条件或限制")
    return restored + [additions[k] for k in sorted(additions)[:_MAX_NODE_ADDITIONS]]


def restore_single_contract(contract: dict, text: str) -> dict:
    """Apply the same rule to short generation without laundering invalid original evidence."""
    def with_spans(item):
        evidence = _normalize_evidence(item.get("evidence"), text, [], "evidence")
        return {**item, "spans": [s for s in evidence if s["valid"]], "_original": item,
                "_invalid": any(not s["valid"] for s in evidence)}

    raw = contract.get("key_points") or []
    nodes = contract.get("nodes") or []
    if (not isinstance(raw, list) or not isinstance(nodes, list)
            or any(not isinstance(p, dict) or not p.get("text") for p in raw)):
        return contract
    issues = []
    restored = restore_points(
        [with_spans(p) for p in raw],
        [with_spans(n) for n in nodes if isinstance(n, dict)], text, issues=issues,
    )
    result = []
    used_ids = {str(p.get("id")) for p in raw}
    for item in restored:
        original = item.get("_original")
        if original is not None and (item.get("_invalid") or (
            item["text"] == original["text"] and item.get("evidence") == original.get("evidence")
        )):
            result.append(original)
            continue
        point = {k: v for k, v in item.items() if k not in {"spans", "_original", "_invalid"}}
        point["evidence"] = item["spans"]
        if not original:
            key = f"source-{item['spans'][0]['start']}"
            while key in used_ids:
                key += "-1"
            point["id"] = key
            used_ids.add(key)
        result.append(point)
    if issues:
        prior = contract.get("quality_issues")
        return {**contract, "key_points": result,
                "quality_issues": [*(prior if isinstance(prior, list) else []), *issues]}
    return {**contract, "key_points": result} if result != raw else contract
