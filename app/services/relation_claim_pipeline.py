"""Source-first extraction of relation claims before graph-node/type mapping.

Production graph generation calls this pipeline to create reviewable candidates.
Source quote and endpoint checks validate structure, not semantic quality or N05 acceptance.
"""

from __future__ import annotations

import hashlib
import json
import re
import time
from typing import Any

from app.prompts.relation_claims import (
    RELATION_CLAIM_ALIGNMENT_PROMPT,
    RELATION_CLAIM_EXTRACTION_PROMPT,
    STRICT_RELATION_CLAIMS,
)
from app.services.llm import get_llm, invoke_structured
from app.services.token_budget import BudgetExceeded, OutputTruncated, model_budget

RELATION_TYPES = {
    "contains", "depends", "prerequisite", "cause", "contrast",
    "extends", "example", "supports", "related",
}
UNDIRECTED_TYPES = {"contrast", "related"}
RELATION_CUES = {
    "contains": re.compile(r"包括|包含|构成|组成|分为|由.{1,20}(?:组成|构成)|includes?|consists? of", re.I),
    "depends": re.compile(r"依赖|取决于|取决|依靠|需要|要求|depends? on|requires?", re.I),
    "prerequisite": re.compile(r"必须先|需要先|先.{1,30}(?:再|然后|之后)|(?:后|之后)|before|after", re.I),
    "cause": re.compile(r"导致|引起|造成|使得?|会让|会使|让|可能(?:会)?(?:导致|引起|造成|增加|减少|变长|变短|使|让)|因此|所以|因为|由于|否则|causes?|leads? to|results? in", re.I),
    "contrast": re.compile(r"不等于|不代表|不表示|不同于|区别于|对比|相反|不能互换|comparison|contrasts?|unlike|rather than", re.I),
    "extends": re.compile(r"扩展|拓展|延伸|基于.{1,20}(?:扩展|拓展|延伸)|extends?|builds? on", re.I),
    "example": re.compile(r"例如|比如|譬如|such as|for example|e\.g\.", re.I),
    "supports": re.compile(r"支持|支撑|验证|证明|表明|显示|说明|限制|supports?|validates?|demonstrates?", re.I),
    "related": re.compile(r"相关|关联|联系|有关|伴随|共同变化|同时变化|related|correlat(?:ed|ion)", re.I),
}
MAX_WINDOW_CHARS = 12000
WINDOW_OVERLAP_CHARS = 400
MAX_CLAIMS = 400
ALIGNMENT_BATCH_SIZE = 20

# These are conservative procedural cues, not a general semantic classifier.
# A bare temporal conjunction must never supply an operation or a causal claim.
_TIME_ORDER = re.compile(
    r"之后|以前|之前|以后|然后|才能|才可|后(?!果|台|勤)|再|\bafter\b|\bbefore\b|\bthen\b", re.I,
)
_OPERATION = re.compile(
    r"修订|创建|读取|保存|执行|运行|验证|核对|确认|导入|导出|加载|重建|提交|"
    r"备份|恢复|测量|检查|选择|启动|停止|校准|加热|写入|更新|处理|"
    r"\b(?:validat\w*|sav(?:e|es|ed|ing)|creat\w*|read|reads|reading|"
    r"execut\w*|run|running|check\w*|verif\w*|measur\w*|revis\w*|"
    r"submit\w*|load\w*|import\w*|export\w*|start\w*|stop\w*)\b", re.I,
)
_SENTENCE_BOUNDARY = re.compile(r"[。！？!?；;\n]|\.(?=\s|$)")
_DIRECTION_QUALIFIER = re.compile(
    r"如果|假如|假设|除非|仅当|只有|条件下|情况下|可能|或许|也许|未必|不一定|有时|通常|"
    r"并非|并不|无需|不必|不能|不会|未能|没有|"
    r"不\s*(?:依赖|需要|要求|取决于|导致|引起|造成|包含|包括|支持|证明|扩展)|"
    r"\b(?:if|unless|not|never|cannot|may|might|could|possibly|sometimes|usually)\b", re.I,
)
_DIRECTION_FORMS = {
    # Each form describes the connector, the suffix, and whether the right
    # endpoint is the source of the edge defined by the alignment contract.
    "contains": (
        (r"包括|包含|分为|includes?|contains?|consists? of", "", False),
        (r"由", r"组成|构成", False),
        (r"属于|is part of", "", True),
    ),
    "depends": (
        (r"依赖(?:于)?|取决于|依靠|必须使用|需要|要求|depends? on|requires?", "", False),
        (r"is required by", "", True),
    ),
    "prerequisite": (
        (r"(?:之后|以后|后)[，,]?\s*(?:才能|才可|方可)|[，,]?\s*才能", "", False),
        (r"(?:之前|以前|前)[，,]?\s*必须|requires first", "", True),
    ),
    "cause": (
        (r"导致|引起|造成|使得?|会使|causes?|leads? to|results? in", "", False),
        (r"由", r"导致|引起|造成", True),
        (r"is caused by|results? from", "", True),
    ),
    "extends": (
        (r"扩展为|拓展为|延伸为", "", False),
        (r"扩展(?:了)?|拓展(?:了)?|extends?|builds? on", "", True),
        (r"在|基于", r"基础上扩展|的基础上扩展|基础上拓展|的基础上拓展", True),
    ),
    "example": (
        (r"[，,：:]?\s*(?:例如|比如|譬如|such as|for example)", "", False),
        (r"是", r"的(?:例子|示例|实例)", True),
        (r"is an example of", "", True),
    ),
    "supports": (
        (r"支持|支撑|验证|证明|表明|显示|说明|限制|supports?|validates?|demonstrates?", "", False),
        (r"由", r"支持|支撑|验证|证明", True),
        (r"is supported by|is demonstrated by", "", True),
    ),
}


def _strict_source_direction(
    source: str, claim: dict[str, Any], relation_type: str,
) -> tuple[str, str] | None:
    """Prove the direction using a complete, explicit source proposition."""
    directions: set[tuple[str, str]] = set()
    predicate = claim["predicate"].casefold()
    for evidence in claim["evidence_spans"]:
        quote = evidence["quote"]
        subject = claim["subject_quote"]
        object_ = claim["object_quote"]
        if quote.count(subject) != 1 or quote.count(object_) != 1:
            continue
        subject_first = quote.index(subject) < quote.index(object_)
        left, right = (subject, object_) if subject_first else (object_, subject)
        left_at, right_at = quote.index(left), quote.index(right)
        if left_at + len(left) > right_at:
            continue
        # Treat Markdown emphasis and inline-code delimiters as formatting
        # only. Preserve the original coordinates, polarity and qualifiers.
        gap = quote[left_at + len(left):right_at].replace("**", "").replace("`", "").strip()
        start = evidence["start"] + left_at
        end = evidence["start"] + right_at + len(right)
        # Inspect context around the exact quote so a cropped quotation cannot
        # omit a negation, conditional prefix, or qualifying suffix.
        left_limit = max(0, start - 240)
        right_limit = min(len(source), end + 240)
        before = _SENTENCE_BOUNDARY.split(source[left_limit:start])
        after = _SENTENCE_BOUNDARY.split(source[end:right_limit], maxsplit=1)
        if (left_limit and len(before) == 1) or (right_limit < len(source) and len(after) == 1):
            continue
        proposition = source[start:end]
        if (
            not re.fullmatch(r"\s*(?:(?:[-+*]|\d+[.)、])\s+)?(?:\*\*|\x60)?", before[-1])
            or _SENTENCE_BOUNDARY.search(proposition)
            or _DIRECTION_QUALIFIER.search(proposition)
        ):
            continue
        tail = after[0].strip()
        suffix = tail.replace("**", "").replace("`", "").strip()
        if suffix and not quote[right_at + len(right):].lstrip().startswith(tail):
            continue
        if predicate not in gap.casefold() and predicate not in suffix.casefold():
            continue
        if relation_type == "prerequisite" and not all(
            _OPERATION.search(endpoint) or "完成" in endpoint for endpoint in (left, right)
        ):
            continue
        for connector, ending, reverse in _DIRECTION_FORMS[relation_type]:
            if re.fullmatch(connector, gap, re.I) and re.fullmatch(ending, suffix, re.I):
                roles = ("subject", "object") if subject_first != reverse else ("object", "subject")
                directions.add(roles)
    return next(iter(directions)) if len(directions) == 1 else None


class RelationClaimError(ValueError):
    """Raised when a source claim or node mapping cannot be validated."""


def _claim_prompt(body: str, budget, strict: bool = False) -> str:
    template = RELATION_CLAIM_EXTRACTION_PROMPT
    if strict:
        # Match the evidence and direction checks below. A dense section must not
        # spend the entire response on claims that cannot be mapped.
        limit = max(1, min(16, (budget.output - 256) // 224))
        template = STRICT_RELATION_CLAIMS.replace("{limit}", str(limit))
    return template.replace("{source}", body)


def _comparison_tables(source: str) -> list[dict]:
    """Only explicitly labelled, binary comparison tables with a complete data row."""
    from app.services.evidence_selection import _fenced_ranges

    fences = iter(_fenced_ranges(source))
    blocked = next(fences, None)
    rows = source.splitlines(keepends=True)
    offset = 0
    claims = []
    for index, line in enumerate(rows):
        start = offset
        offset += len(line)
        if index + 2 >= len(rows) or not line.lstrip().startswith("|"):
            continue
        while blocked and start >= blocked[1]:
            blocked = next(fences, None)
        if blocked and start >= blocked[0]:
            continue
        table = [r.strip().strip("|").split("|") for r in rows[index:index + 3]]
        if any(len(row) != 3 or not all(c.strip() for c in row) for row in table):
            continue
        heading, left, right = (c.strip().strip("\x60*").strip() for c in table[0])
        if (heading.casefold() not in {"对比项", "对比", "comparison"}
                or not all(re.fullmatch(r":?-{3,}:?", c.strip()) for c in table[1])
                or not left or not right or left == right or max(len(left), len(right)) > 80):
            continue
        quote = "".join(rows[index:index + 3]).rstrip()
        claims.append({
            "subject": left, "subject_quote": left, "predicate": heading,
            "object": right, "object_quote": right, "evidence": [quote],
            "evidence_spans": [{"start": start, "end": start + len(quote), "quote": quote}],
        })
    return claims


def _source_windows(source: str, llm=None, *, strict: bool = False) -> list[tuple[int, int, str]]:
    """Split source into exact, overlapping windows with absolute offsets."""
    from app.memory.source_structure import window_ranges

    budget = model_budget(llm)

    def fit(text: str) -> int:
        return budget.window_size(
            lambda body: _claim_prompt(body, budget, strict),
            text, MAX_WINDOW_CHARS,
        )

    return [
        (start, end, source[start:end])
        for start, end in window_ranges(source, MAX_WINDOW_CHARS, WINDOW_OVERLAP_CHARS, fit=fit)
    ]


def _validate_claims(
    response: Any,
    source_window: str,
    *,
    issue_prefix: str = "claim",
) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    if not isinstance(response, dict) or not isinstance(response.get("claims"), list):
        raise RelationClaimError("模型未返回关系命题列表")
    claims: list[dict[str, Any]] = []
    issues: list[dict[str, str]] = []
    for index, raw in enumerate(response["claims"]):
        issue_path = f"relation_claims.{issue_prefix}-{index + 1}"
        if not isinstance(raw, dict):
            issues.append(_issue("relation_claim_invalid", issue_path, "命题条目不是对象"))
            continue
        subject = str(raw.get("subject") or "").strip()
        subject_quote = str(raw.get("subject_quote") or "").strip()
        predicate = str(raw.get("predicate") or "").strip()
        object_ = str(raw.get("object") or "").strip()
        object_quote = str(raw.get("object_quote") or "").strip()
        evidence = raw.get("evidence")
        if not all((subject, subject_quote, predicate, object_, object_quote)):
            issues.append(_issue("relation_claim_incomplete", issue_path, "缺少主语、谓词、宾语或逐字定位片段"))
            continue
        if not isinstance(evidence, list) or not evidence or len(evidence) > 3:
            issues.append(_issue("relation_claim_invalid_evidence", issue_path, "命题必须带一到三段独立原文证据"))
            continue
        quote_list = [str(item or "").strip() for item in evidence]
        if any(not quote or quote not in source_window for quote in quote_list):
            issues.append(_issue("relation_claim_invalid_evidence", issue_path, "引用不在当前原文窗口中"))
            continue
        if subject_quote not in source_window or object_quote not in source_window:
            issues.append(_issue("relation_claim_invalid_endpoint_quote", issue_path, "端点定位片段不在当前原文窗口中"))
            continue
        joined_evidence = "\n".join(quote_list)
        if not all(span in joined_evidence for span in (subject_quote, predicate, object_quote)):
            issues.append(_issue("relation_claim_incomplete_evidence", issue_path, "证据没有同时覆盖两端点及原文谓词"))
            continue
        claims.append({
            "claim_id": f"claim-{index + 1}",
            "subject": subject,
            "subject_quote": subject_quote,
            "predicate": predicate,
            "object": object_,
            "object_quote": object_quote,
            "evidence": list(dict.fromkeys(quote_list)),
        })
    return claims, issues


def _validate_alignment(
    response: Any,
    claims: list[dict[str, Any]],
    node_ids: set[str],
) -> tuple[dict[str, dict[str, str]], list[dict[str, str]]]:
    if not isinstance(response, dict) or not isinstance(response.get("decisions"), list):
        raise RelationClaimError("模型未返回完整的关系命题映射")
    expected = {claim["claim_id"] for claim in claims}
    decisions: dict[str, dict[str, str]] = {}
    issues: list[dict[str, str]] = []
    seen_claim_ids: set[str] = set()
    conflicted: set[str] = set()
    for raw in response["decisions"]:
        if not isinstance(raw, dict):
            issues.append(_issue("relation_claim_invalid_mapping", "relation_claims", "映射条目不是对象"))
            continue
        claim_id = str(raw.get("claim_id") or "").strip()
        action = str(raw.get("action") or "").strip().lower()
        reason = str(raw.get("reason") or "").strip()
        if claim_id not in expected:
            issues.append(_issue("relation_claim_unknown_mapping", "relation_claims", "映射结果含未知 claim_id"))
            continue
        if claim_id in seen_claim_ids:
            decisions.pop(claim_id, None)
            conflicted.add(claim_id)
            issues.append(_issue("relation_claim_duplicate_mapping", f"relation_claims.{claim_id}", "模型重复映射该命题，已跳过"))
            continue
        seen_claim_ids.add(claim_id)
        if action not in {"map", "skip"} or not reason or len(reason) > 600:
            issues.append(_issue("relation_claim_invalid_mapping", f"relation_claims.{claim_id}", "映射动作或理由无效，已跳过"))
            continue
        if action == "map":
            from_id = str(raw.get("from_node_id") or "").strip()
            to_id = str(raw.get("to_node_id") or "").strip()
            relation_type = str(raw.get("relation_type") or "").strip().lower()
            if from_id not in node_ids or to_id not in node_ids or from_id == to_id:
                issues.append(_issue("relation_claim_invalid_mapping", f"relation_claims.{claim_id}", "引用了无效节点或自环，已跳过"))
                continue
            if relation_type not in RELATION_TYPES:
                issues.append(_issue("relation_claim_invalid_mapping", f"relation_claims.{claim_id}", "使用了无效关系类型，已跳过"))
                continue
            decisions[claim_id] = {
                "action": action,
                "from_node_id": from_id,
                "to_node_id": to_id,
                "relation_type": relation_type,
                "reason": reason,
            }
        else:
            decisions[claim_id] = {"action": action, "reason": reason}
    for claim_id in sorted(expected - seen_claim_ids - conflicted):
        issues.append(_issue("relation_claim_missing_mapping", f"relation_claims.{claim_id}", "模型未返回该命题的决定，已跳过"))
    return decisions, issues


def _issue(code: str, path: str, message: str) -> dict[str, str]:
    return {"code": code, "path": path, "message": message, "severity": "warning"}


def _has_explicit_type_cue(relation_type: str, claim: dict[str, Any]) -> bool:
    cue = RELATION_CUES.get(relation_type)
    if not cue:
        return False
    predicate = str(claim.get("predicate") or "")
    if cue.search(predicate):
        return True
    if any(
        other_type != relation_type and other_cue.search(predicate)
        for other_type, other_cue in RELATION_CUES.items()
    ):
        return False
    # A relation cue may be context outside a model's narrow predicate (e.g.
    # "so" followed by the outcome). Accept that cue only from a single exact
    # evidence span between the two endpoint mentions. A cue from a neighboring
    # clause must not justify the relation selected for this claim.
    for quote in claim["evidence"]:
        subject_quote = str(claim.get("subject_quote") or "")
        object_quote = str(claim.get("object_quote") or "")
        if not subject_quote or not object_quote:
            continue
        subject_spans = [match.span() for match in re.finditer(re.escape(subject_quote), quote)]
        object_spans = [match.span() for match in re.finditer(re.escape(object_quote), quote)]
        predicate_spans = [match.span() for match in re.finditer(re.escape(predicate), quote, re.I)] if predicate else []
        for subject_start, subject_end in subject_spans:
            for object_start, object_end in object_spans:
                if subject_start < object_end and object_start < subject_end:
                    continue
                if subject_end <= object_start:
                    gap_start, gap_end = subject_end, object_start
                else:
                    gap_start, gap_end = object_end, subject_start
                for cue_match in cue.finditer(quote):
                    if not (gap_start <= cue_match.start() and cue_match.end() <= gap_end):
                        continue
                    for predicate_start, predicate_end in predicate_spans:
                        distance = min(
                            abs(cue_match.end() - predicate_start),
                            abs(predicate_end - cue_match.start()),
                        )
                        if distance > 24:
                            continue
                        bridge_start = min(cue_match.end(), predicate_end)
                        bridge_end = max(cue_match.start(), predicate_start)
                        if re.search(r"[。！？!?；;\n]", quote[bridge_start:bridge_end]):
                            continue
                        return True
    return False


def _temporal_operation_order(claim: dict[str, Any]) -> tuple[bool, bool]:
    """Return whether local time cues exist and support subject-before-object actions.

    Only the clause containing both endpoint quotes and the predicate counts.
    Unknown verbs or ambiguous order are deliberately left for review rather
    than being converted into a prerequisite by the word 'after' alone.
    """
    subject = str(claim.get("subject_quote") or "")
    object_ = str(claim.get("object_quote") or "")
    predicate = str(claim.get("predicate") or "")
    temporal = False
    if not subject or not object_ or not predicate:
        return False, False
    for quote in claim.get("evidence") or []:
        for clause in re.split(r"[。！？!?；;\n]|\.(?=\s|$)", quote):
            if predicate.casefold() not in clause.casefold():
                continue
            for left in re.finditer(re.escape(subject), clause):
                for right in re.finditer(re.escape(object_), clause):
                    if left.start() < right.end() and right.start() < left.end():
                        continue
                    first, last = sorted((left, right), key=lambda span: span.start())
                    for marker in _TIME_ORDER.finditer(clause):
                        between = first.end() <= marker.start() and marker.end() <= last.start()
                        word = marker.group().casefold()
                        prefix = word in {"after", "before"} and marker.end() <= first.start()
                        if not between and not prefix:
                            continue
                        temporal = True
                        if prefix:
                            actions = _OPERATION.search(first.group()) and _OPERATION.search(last.group())
                            subject_first = word == "after"
                        else:
                            first_action = _OPERATION.search(first.group())
                            last_action = _OPERATION.search(last.group())
                            # A narrow endpoint such as "new version" can get its
                            # operation from the exact predicate "create". Other
                            # verbs elsewhere in this clause cannot supply it.
                            for verb_span in re.finditer(re.escape(predicate), clause, re.I):
                                if verb_span.start() < first.end() or verb_span.end() > last.start():
                                    continue
                                before_marker = clause[verb_span.start():min(verb_span.end(), marker.start())]
                                after_marker = clause[max(verb_span.start(), marker.end()):verb_span.end()]
                                first_action = first_action or _OPERATION.search(before_marker)
                                last_action = last_action or _OPERATION.search(after_marker)
                            actions = first_action and last_action
                            subject_first = word not in {"after", "之前", "以前"}
                        negated = re.search(
                            r"不(?:能|可|要|应|得|再)|无法|未能|无需|禁止|勿|"
                            r"\b(?:not|never|cannot|without|unable)\b",
                            clause[first.start():last.end()], re.I,
                        )
                        if actions and not negated and subject_first == (left.start() < right.start()):
                            return True, True
    return temporal, False


def _alignment_prompt(nodes: list[dict[str, Any]], claims: list[dict[str, Any]]) -> str:
    node_rows = []
    for node in nodes:
        row = {
            "id": str(node.get("id") or ""),
            "label": str(node.get("label") or ""),
            "note": str(node.get("note") or "")[:240],
            "node_type": str(node.get("node_type") or "concept"),
        }
        if node.get("source_claim_id") and node.get("source_endpoint_role"):
            row["source_endpoint"] = {
                "claim_id": str(node["source_claim_id"]),
                "role": str(node["source_endpoint_role"]),
            }
        node_rows.append(row)
    return RELATION_CLAIM_ALIGNMENT_PROMPT.replace(
        "{nodes}", json.dumps(node_rows, ensure_ascii=False)
    ).replace("{claims}", json.dumps(claims, ensure_ascii=False))


def _normalized_endpoint_text(value: Any) -> str:
    return re.sub(r"\s+", "", str(value or "")).casefold()


def _exact_existing_endpoint_id(quote: str, nodes: list[dict[str, Any]]) -> str | None:
    normalized_quote = _normalized_endpoint_text(quote)
    matches: set[str] = set()
    for node in nodes:
        node_id = str(node.get("id") or "")
        if _normalized_endpoint_text(node.get("label")) == normalized_quote:
            matches.add(node_id)
            continue
        for evidence in node.get("evidence") or []:
            evidence_quote = evidence.get("quote") if isinstance(evidence, dict) else evidence
            if _normalized_endpoint_text(evidence_quote) == normalized_quote:
                matches.add(node_id)
                break
    return next(iter(matches)) if len(matches) == 1 else None


def _matches_strict_endpoint(
    node_id: str,
    role: str,
    claim: dict[str, Any],
    nodes: list[dict[str, Any]],
    source_anchors: dict[str, dict[str, Any]],
) -> bool:
    anchor = source_anchors.get(node_id)
    if anchor is not None:
        return anchor["source_claim_id"] == claim["claim_id"] and anchor["source_endpoint_role"] == role
    return _exact_existing_endpoint_id(claim[f"{role}_quote"], nodes) == node_id


def _endpoint_quote_span(claim: dict[str, Any], quote: str) -> dict[str, Any]:
    for evidence in claim.get("evidence_spans") or []:
        start = evidence.get("start")
        local_start = str(evidence.get("quote") or "").find(quote)
        if isinstance(start, int) and local_start >= 0:
            absolute_start = start + local_start
            return {"quote": quote, "start": absolute_start, "end": absolute_start + len(quote)}
    raise RelationClaimError("关系命题端点无法定位到已验证的原文证据")


def _source_endpoint_candidates(
    claims: list[dict[str, Any]],
    existing_nodes: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, tuple[str, str]]]:
    """Add exact-quote endpoint anchors when the current graph has no exact node."""
    existing_ids = {str(node["id"]) for node in existing_nodes}
    endpoint_nodes: list[dict[str, Any]] = []
    endpoint_pairs: dict[str, tuple[str, str]] = {}
    for claim in claims:
        subject_id = _exact_existing_endpoint_id(claim["subject_quote"], existing_nodes)
        object_id = _exact_existing_endpoint_id(claim["object_quote"], existing_nodes)
        if subject_id and subject_id == object_id:
            # A node that describes the whole proposition cannot stand in for
            # both endpoints of an edge.
            subject_id = object_id = None
        pair: list[str] = []
        for role, node_id, term_key, quote_key in (
            ("subject", subject_id, "subject", "subject_quote"),
            ("object", object_id, "object", "object_quote"),
        ):
            if node_id:
                pair.append(node_id)
                continue
            quote = claim[quote_key]
            candidate_id = f"src-{claim['claim_id']}-{role[0]}"
            while candidate_id in existing_ids:
                candidate_id += "x"
            existing_ids.add(candidate_id)
            endpoint_nodes.append({
                "id": candidate_id,
                "label": claim[term_key][:100] or quote[:100],
                "note": f"关系命题{claim['claim_id']}的{role}端点；逐字引文已核验。",
                "node_type": "concept",
                "parent_id": "",
                "related_nodes": [],
                "evidence": [{"quote": quote}],
                "evidence_spans": [_endpoint_quote_span(claim, quote)],
                "source_claim_id": claim["claim_id"],
                "source_endpoint_role": role,
            })
            pair.append(candidate_id)
        endpoint_pairs[claim["claim_id"]] = (pair[0], pair[1])
    return endpoint_nodes, endpoint_pairs


def _stable_relation_id(from_id: str, to_id: str, relation_type: str, quote: str) -> str:
    signature = "\x1f".join((from_id, to_id, relation_type, quote))
    return f"rc-{hashlib.sha256(signature.encode('utf-8')).hexdigest()[:12]}"


def generate_source_first_relations(
    source: str,
    nodes: list[dict[str, Any]],
    *,
    llm=None,
    include_source_endpoints: bool = False,
    require_explicit_type_cue: bool = True,
    strict_direction: bool = False,
    bind_reading_cards: bool = False,
) -> dict[str, Any]:
    """Extract source claims, map/type them, and return source-bound candidates.

    No graph or database mutation occurs here. Every returned evidence span is
    an exact substring with Python character offsets in the full source.
    """
    valid_nodes = [node for node in nodes if isinstance(node, dict) and node.get("id") and node.get("label")]
    if not source or not valid_nodes:
        raise RelationClaimError("源材料或图谱节点为空")
    all_node_ids = {str(node["id"]) for node in valid_nodes}
    if len(all_node_ids) != len(valid_nodes):
        raise RelationClaimError("图谱中存在重复节点 ID，无法安全映射关系命题")
    # A question node is a reading anchor, not a semantic entity endpoint.
    relation_nodes = [
        node for node in valid_nodes
        if str(node.get("node_type") or "concept").strip().lower() != "question"
    ]
    node_ids = {str(node["id"]) for node in relation_nodes}
    current_llm = llm if llm is not None else get_llm()

    from app.services.jobs import JobTimeout, current_job

    def _ensure_relation_budget(min_remaining: float = 45.0) -> None:
        active_job = current_job()
        if isinstance(active_job, dict) and active_job.get("deadline_at") is not None:
            remaining = float(active_job["deadline_at"]) - time.time()
            if remaining < min_remaining:
                raise JobTimeout(f"任务剩余时间不足 ({remaining:.1f}s)，提前结束二次关系抽取以保留已生成脉络")

    if bind_reading_cards:
        # Long outlines already contain addressable facts. A missing or ambiguous
        # binding cannot justify creating a replacement endpoint.
        from app.services import card_relations

        _ensure_relation_budget()
        return card_relations.generate(source, relation_nodes, current_llm)

    claims = _comparison_tables(source) if strict_direction else []
    quality_issues: list[dict[str, str]] = []
    partial = False
    budget = model_budget(current_llm)
    windows = [(a, body, False) for a, _, body in reversed(
        _source_windows(source, current_llm, strict=strict_direction)
    )]
    window_index = -1
    while windows:
        window_index += 1
        window_start, window_text, retried = windows.pop()
        _ensure_relation_budget(45.0)
        prompt = _claim_prompt(window_text, budget, strict_direction)
        try:
            response = invoke_structured(prompt, llm=current_llm, retries=1)
            chunk_claims, chunk_issues = _validate_claims(
                response, window_text, issue_prefix=f"window-{window_index + 1}"
            )
        except (RelationClaimError, BudgetExceeded) as exc:
            # Retry a truncated window once at a sentence boundary. Never
            # discard earlier complete windows, nor parse unfinished JSON.
            if isinstance(exc, OutputTruncated) and not retried:
                mid = len(window_text) // 2
                split = min((m.end() for m in _SENTENCE_BOUNDARY.finditer(window_text)
                             if mid // 2 <= m.end() <= mid + mid // 2
                             and window_text[m.end():].strip()), key=lambda i: abs(i - mid), default=0)
                if split:
                    windows.extend([(window_start + split, window_text[split:], True),
                                    (window_start, window_text[:split], True)])
                    continue
            partial = True
            quality_issues.append(_issue("relation_claim_window_incomplete", f"windows[{window_index}]",
                                         "该窗口未取得完整关系命题，已保留其他窗口的结果"))
            continue
        quality_issues.extend(chunk_issues)
        for claim in chunk_claims:
            claim["evidence_spans"] = []
            for quote in claim["evidence"]:
                local_start = window_text.find(quote)
                if local_start < 0:
                    raise RelationClaimError("无法为关系命题证据计算原文偏移")
                if window_text.find(quote, local_start + 1) >= 0:
                    quality_issues.append({
                        "code": "relation_claim_ambiguous_evidence",
                        "path": f"windows[{window_index}]",
                        "message": "关系引文在当前片段中重复，无法唯一定位", "severity": "warning",
                    })
                    break
                absolute_start = window_start + local_start
                claim["evidence_spans"].append({
                    "quote": quote,
                    "start": absolute_start,
                    "end": absolute_start + len(quote),
                })
            if len(claim["evidence_spans"]) != len(claim["evidence"]):
                continue
            claims.append(claim)

    # Preserve source order across table anchors, retried subwindows and model claims.
    claims.sort(key=lambda item: item["evidence_spans"][0]["start"])
    # Overlapping source windows can yield the same proposition twice.
    unique_claims: list[dict[str, Any]] = []
    seen_claims: dict[tuple[str, str, str, tuple[str, ...]], dict] = {}
    for claim in claims:
        key = (
            re.sub(r"\s+", "", claim["subject"]).lower(),
            re.sub(r"\s+", "", claim["predicate"]).lower(),
            re.sub(r"\s+", "", claim["object"]).lower(),
            tuple(claim["evidence"]),
        )
        if key in seen_claims:
            spans = seen_claims[key]["evidence_spans"]
            spans.extend(item for item in claim["evidence_spans"] if item not in spans)
            continue
        seen_claims[key] = claim
        claim["claim_id"] = f"claim-{len(unique_claims) + 1}"
        unique_claims.append(claim)

    # Apply the global budget after overlap deduplication, sampling the entire
    # document rather than losing all prior work at candidate MAX_CLAIMS + 1.
    if len(unique_claims) > MAX_CLAIMS:
        partial = True
        quality_issues.append(_issue(
            "relation_claim_budget", "relation_claims",
            f"去重后共 {len(unique_claims)} 条命题，按全文分布保留 {MAX_CLAIMS} 条待映射",
        ))
        unique_claims = [unique_claims[i * (len(unique_claims) - 1) // max(1, MAX_CLAIMS - 1)]
                         for i in range(MAX_CLAIMS)]
    decisions: dict[str, dict[str, str]] = {}
    if unique_claims and len(node_ids) < 2 and not include_source_endpoints:
        quality_issues.extend(
            _issue("relation_claim_no_nodes", f"relation_claims.{claim['claim_id']}", "没有可用于关系映射的非问题节点")
            for claim in unique_claims
        )
    endpoint_node_by_id: dict[str, dict[str, Any]] = {}
    pending = [unique_claims[i:i + ALIGNMENT_BATCH_SIZE]
               for i in range(0, len(unique_claims), ALIGNMENT_BATCH_SIZE)]
    pending.reverse()
    if pending:
        from app.services.jobs import report_job_progress
        report_job_progress(trace_text="核对关系类型与方向", trace_detail=f"{len(unique_claims)} 条候选")
    while pending:
        batch = pending.pop()
        if len(node_ids) < 2 and not include_source_endpoints:
            break
        mapping_nodes = relation_nodes
        batch_endpoint_pairs: dict[str, tuple[str, str]] = {}
        if include_source_endpoints:
            batch_endpoint_nodes, batch_endpoint_pairs = _source_endpoint_candidates(batch, relation_nodes)
            if strict_direction:
                # Only the unambiguous exact matches and this batch's verified
                # anchors can pass strict identity checks. Do not send every card.
                ids = {node_id for pair in batch_endpoint_pairs.values() for node_id in pair}
                mapping_nodes = [n for n in relation_nodes if str(n["id"]) in ids]
            mapping_nodes = [*mapping_nodes, *batch_endpoint_nodes]
        prompt = _alignment_prompt(mapping_nodes, batch)
        if not budget.fits(prompt):
            if len(batch) > 1:
                mid = len(batch) // 2
                pending.extend((batch[mid:], batch[:mid]))
                continue
            # Never map a claim against an arbitrary prefix of the node list.
            # Retain its exact endpoints and remove optional explanatory notes.
            claim = batch[0]
            ids = set(batch_endpoint_pairs.get(claim["claim_id"], ()))
            for key in ("subject_quote", "object_quote"):
                ids.add(_exact_existing_endpoint_id(claim[key], relation_nodes))
            mapping_nodes = [{**node, "note": ""} for node in mapping_nodes if str(node["id"]) in ids]
            prompt = _alignment_prompt(mapping_nodes, batch)
            if len(mapping_nodes) < 2 or not budget.fits(prompt):
                quality_issues.append(_issue(
                    "relation_claim_budget", f"relation_claims.{claim['claim_id']}",
                    "关系映射超出模型预算，未提交不完整命题",
                ))
                continue
        if include_source_endpoints:
            endpoint_node_by_id.update({node["id"]: node for node in batch_endpoint_nodes})
        mapping_node_ids = {str(node["id"]) for node in mapping_nodes}
        _ensure_relation_budget(45.0)
        try:
            response = invoke_structured(prompt, llm=current_llm, retries=1)
            batch_decisions, batch_issues = _validate_alignment(response, batch, mapping_node_ids)
            if include_source_endpoints:
                batch_virtual_ids = {node["id"] for node in mapping_nodes if node.get("source_claim_id")}
                for claim_id, decision in list(batch_decisions.items()):
                    if decision.get("action") != "map":
                        continue
                    claim_virtual_ids = set(batch_endpoint_pairs.get(claim_id, ())) & batch_virtual_ids
                    selected_virtual_ids = {
                        endpoint_id for endpoint_id in (decision["from_node_id"], decision["to_node_id"])
                        if endpoint_id in batch_virtual_ids
                    }
                    if (not selected_virtual_ids <= claim_virtual_ids or (
                        strict_direction and {decision["from_node_id"], decision["to_node_id"]}
                        != set(batch_endpoint_pairs[claim_id])
                    )):
                        batch_decisions.pop(claim_id)
                        batch_issues.append(_issue(
                            "relation_claim_cross_claim_endpoint",
                            f"relation_claims.{claim_id}",
                            "映射使用了其他命题的来源端点，已跳过",
                        ))
            decisions.update(batch_decisions)
            quality_issues.extend(batch_issues)
        except (RelationClaimError, BudgetExceeded) as exc:
            if isinstance(exc, OutputTruncated) and len(batch) > 1:
                mid = len(batch) // 2
                pending.extend((batch[mid:], batch[:mid]))
                continue
            partial = True
            quality_issues.extend(
                _issue("relation_claim_mapping_unavailable", f"relation_claims.{claim['claim_id']}", str(exc))
                for claim in batch
            )

    relations: list[dict[str, Any]] = []
    relation_by_identity: dict[tuple[str, str, str, bool], dict[str, Any]] = {}
    mapped_claim_ids: set[str] = set()
    skipped_claim_ids: set[str] = set()
    claim_audit: list[dict[str, Any]] = []
    for claim in unique_claims:
        decision = decisions.get(claim["claim_id"])
        audit_row: dict[str, Any] = {
            "claim_id": claim["claim_id"],
            "claim": {key: claim[key] for key in (
                "subject", "subject_quote", "predicate", "object", "object_quote", "evidence", "evidence_spans"
            )},
            "mapping": decision,
            "status": "skipped",
        }
        if not decision:
            # Malformed or missing mapping results are isolated to this claim.
            skipped_claim_ids.add(claim["claim_id"])
            audit_row["reason"] = "缺少已验证的关系命题映射结果"
            claim_audit.append(audit_row)
            continue
        if decision["action"] == "skip":
            skipped_claim_ids.add(claim["claim_id"])
            audit_row["reason"] = decision["reason"]
            quality_issues.append(_issue(
                "relation_claim_unmapped", f"relation_claims.{claim['claim_id']}", decision["reason"]
            ))
            claim_audit.append(audit_row)
            continue
        from_id = decision["from_node_id"]
        to_id = decision["to_node_id"]
        relation_type = decision["relation_type"]
        # A repeated table header alone must not create another pair of virtual
        # nodes. Require the separator and a populated row, as for table seeds.
        if (strict_direction and relation_type == "contrast"
                and all(q.lstrip().startswith("|") and len(q.strip().splitlines()) < 3
                        for q in claim["evidence"])):
            skipped_claim_ids.add(claim["claim_id"])
            audit_row["reason"] = "仅有表头，缺少实际对比行"
            quality_issues.append(_issue(
                "relation_claim_incomplete_evidence", f"relation_claims.{claim['claim_id']}", audit_row["reason"]
            ))
            claim_audit.append(audit_row)
            continue
        temporal, operation_order = (False, False) if strict_direction else _temporal_operation_order(claim)
        temporal_check = relation_type == "prerequisite" or (
            relation_type == "cause" and not _has_explicit_type_cue("cause", claim)
        )
        if temporal and temporal_check:
            subject_id = _exact_existing_endpoint_id(claim["subject_quote"], relation_nodes)
            object_id = _exact_existing_endpoint_id(claim["object_quote"], relation_nodes)
            if subject_id == object_id:
                # A collapsed node cannot identify either end of a split claim.
                subject_id = object_id = None
            source_anchor = endpoint_node_by_id.get(from_id)
            target_anchor = endpoint_node_by_id.get(to_id)
            reversed_mapping = (
                subject_id is not None and subject_id != from_id
                or object_id is not None and object_id != to_id
                or source_anchor is not None and source_anchor.get("source_endpoint_role") != "subject"
                or target_anchor is not None and target_anchor.get("source_endpoint_role") != "object"
            )
            if not operation_order or reversed_mapping:
                skipped_claim_ids.add(claim["claim_id"])
                audit_row["reason"] = "时间先后不足以证明操作先决或因果，或映射方向与操作顺序不一致"
                quality_issues.append(_issue(
                    "relation_claim_temporal_not_grounded",
                    f"relation_claims.{claim['claim_id']}", audit_row["reason"],
                ))
                claim_audit.append(audit_row)
                continue
        if (
            relation_type == "cause"
            and temporal and operation_order
            and not _has_explicit_type_cue("cause", claim)
        ):
            relation_type = "prerequisite"
            decision = {
                **decision,
                "relation_type": relation_type,
                "reason": "原文明确表达操作先后；按关系定义由 cause 修正为 prerequisite。",
            }
            audit_row["type_correction"] = {"from": "cause", "to": "prerequisite"}
            audit_row["mapping"] = decision
        directed = relation_type not in UNDIRECTED_TYPES
        # Strict directional forms verify the type cue and direction together.
        verify_direction = strict_direction and directed
        if require_explicit_type_cue and not verify_direction and not _has_explicit_type_cue(relation_type, claim):
            skipped_claim_ids.add(claim["claim_id"])
            audit_row["reason"] = f"原文没有可匹配的 {relation_type} 关系触发语"
            quality_issues.append(_issue(
                "relation_claim_type_not_grounded",
                f"relation_claims.{claim['claim_id']}",
                f"原文没有可匹配的 {relation_type} 关系触发语，已跳过",
            ))
            claim_audit.append(audit_row)
            continue
        if verify_direction:
            roles = _strict_source_direction(source, claim, relation_type)
            if roles is None or not all(
                _matches_strict_endpoint(node_id, role, claim, relation_nodes, endpoint_node_by_id)
                for node_id, role in zip((from_id, to_id), roles)
            ):
                skipped_claim_ids.add(claim["claim_id"])
                audit_row["reason"] = "原文未明确支持此关系方向，或映射端点与原文方向不一致"
                quality_issues.append(_issue(
                    "relation_claim_direction_not_grounded",
                    f"relation_claims.{claim['claim_id']}", audit_row["reason"],
                ))
                claim_audit.append(audit_row)
                continue
        mapped_claim_ids.add(claim["claim_id"])
        audit_row["status"] = "mapped"
        identity = (from_id, to_id, relation_type, directed)
        if not directed and to_id < from_id:
            identity = (to_id, from_id, relation_type, directed)
        if identity in relation_by_identity:
            existing = relation_by_identity[identity]
            existing["evidence"].extend(
                item for item in claim["evidence_spans"] if item not in existing["evidence"]
            )
            existing["claim"] = "；".join(dict.fromkeys((existing["claim"], f"{claim['subject']} {claim['predicate']} {claim['object']}")))
            audit_row["relation_id"] = existing["id"]
            claim_audit.append(audit_row)
            continue
        primary_quote = claim["evidence"][0]
        relation = {
            "id": _stable_relation_id(from_id, to_id, relation_type, primary_quote),
            "from": identity[0] if not directed else from_id,
            "to": identity[1] if not directed else to_id,
            "relation_type": relation_type,
            "directed": directed,
            "review_status": "pending",
            "claim": f"{claim['subject']} {claim['predicate']} {claim['object']}",
            "evidence": claim["evidence_spans"],
        }
        relation_by_identity[identity] = relation
        relations.append(relation)
        audit_row["relation_id"] = relation["id"]
        claim_audit.append(audit_row)

    return {
        "relations": relations,
        "endpoint_nodes": [
            node for node_id, node in endpoint_node_by_id.items()
            if any(node_id in (relation["from"], relation["to"]) for relation in relations)
        ],
        "partial": partial,
        "claims_extracted": len(unique_claims),
        "claims_mapped": len(mapped_claim_ids),
        "claims_skipped": len(skipped_claim_ids),
        "quality_issue_count": len(quality_issues),
        "quality_issues": quality_issues,
        "claim_audit": claim_audit,
    }
