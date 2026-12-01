"""On-demand, non-destructive LLM suggestions for reviewing graph relations."""

import hashlib
import json
import re
import uuid
from typing import Any

from app.config import config
from app.prompts.graph_gen import GRAPH_RELATION_AUDIT_PROMPT
from app.services.llm import get_llm, invoke_structured

MAX_AUDIT_RELATIONS = 120
AUDIT_BATCH_SIZE = 20
CONTEXT_RADIUS = 220
MAX_CONTEXT_PER_RELATION = 900


class RelationAuditError(ValueError):
    """Raised when an audit response cannot be tied safely to every candidate."""


def _evidence_quotes(relation: dict[str, Any]) -> list[dict[str, Any]]:
    raw = relation.get("evidence")
    if not isinstance(raw, list):
        return []
    return [item for item in raw if isinstance(item, dict) and str(item.get("quote") or item.get("text") or "").strip()]


def _source_window(source: str, evidence: list[dict[str, Any]]) -> str:
    windows: list[str] = []
    seen: set[tuple[int, int]] = set()
    for item in evidence:
        quote = str(item.get("quote") or item.get("text") or "").strip()
        start = item.get("start")
        end = item.get("end")
        if (
            isinstance(start, int) and isinstance(end, int)
            and 0 <= start <= end <= len(source)
            and source[start:end] == quote
        ):
            quote_start, quote_end = start, end
        else:
            quote_start = source.find(quote) if quote else -1
            if quote_start < 0:
                windows.append(f"[引文无法定位到原文] {quote}")
                continue
            quote_end = quote_start + len(quote)
        window_start = max(0, quote_start - CONTEXT_RADIUS)
        window_end = min(len(source), quote_end + CONTEXT_RADIUS)
        span = (window_start, window_end)
        if span in seen:
            continue
        seen.add(span)
        prefix = "…" if window_start else ""
        suffix = "…" if window_end < len(source) else ""
        windows.append(f"{prefix}{source[window_start:window_end]}{suffix}")
    if not windows:
        return "[该候选没有可审核的原文引文]"
    joined = "\n---\n".join(windows)
    if len(joined) > MAX_CONTEXT_PER_RELATION:
        joined = joined[:MAX_CONTEXT_PER_RELATION] + "…[上下文已截短]"
    return joined


def build_relation_audit_prompt(
    source: str,
    nodes: list[dict[str, Any]],
    relations: list[dict[str, Any]],
) -> tuple[str, list[dict[str, Any]]]:
    if len(relations) > MAX_AUDIT_RELATIONS:
        raise RelationAuditError(
            f"当前脉络有 {len(relations)} 条关系，超过单次审核上限 {MAX_AUDIT_RELATIONS}；未审核任何关系。"
        )

    node_rows = [
        {
            "id": str(node.get("id") or ""),
            "label": str(node.get("label") or ""),
            "note": str(node.get("note") or ""),
            "node_type": str(node.get("node_type") or "concept"),
        }
        for node in nodes
    ]
    node_by_id = {node["id"]: node for node in node_rows}
    candidate_rows: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for relation in relations:
        relation_id = str(relation.get("id") or "").strip()
        if not relation_id:
            raise RelationAuditError("候选关系缺少稳定 ID；未审核任何关系。")
        if relation_id in seen_ids:
            raise RelationAuditError("候选关系 ID 重复；未审核任何关系。")
        seen_ids.add(relation_id)
        from_id = str(relation.get("from_node_id") or relation.get("from") or "")
        to_id = str(relation.get("to_node_id") or relation.get("to") or "")
        evidence = _evidence_quotes(relation)
        candidate_rows.append({
            "candidate_id": relation_id,
            "from_node_id": from_id,
            "from_label": node_by_id.get(from_id, {}).get("label", ""),
            "to_node_id": to_id,
            "to_label": node_by_id.get(to_id, {}).get("label", ""),
            "relation_type": str(relation.get("relation_type") or "related"),
            "directed": bool(relation.get("directed", True)),
            "review_status": str(relation.get("review_status") or "pending"),
            "evidence": [str(item.get("quote") or item.get("text") or "").strip() for item in evidence],
            "source_context": _source_window(source, evidence),
        })

    endpoint_ids = {
        node_id
        for candidate in candidate_rows
        for node_id in (candidate["from_node_id"], candidate["to_node_id"])
    }
    audit_nodes = [node for node in node_rows if node["id"] in endpoint_ids]
    excerpt = "\n\n".join(
        f"[{item['candidate_id']}] {item['source_context']}"
        for item in candidate_rows
    )
    replacements = {
        "content": excerpt,
        "nodes": json.dumps(audit_nodes, ensure_ascii=False),
        "relations": json.dumps(candidate_rows, ensure_ascii=False),
    }
    prompt = re.sub(
        r"\{(content|nodes|relations)\}",
        lambda match: replacements[match.group(1)],
        GRAPH_RELATION_AUDIT_PROMPT,
    )
    return prompt, candidate_rows


def validate_relation_audit_response(
    response: dict[str, Any] | None,
    candidate_ids: list[str],
) -> dict[str, dict[str, str]]:
    if not isinstance(response, dict) or not isinstance(response.get("reviews"), list):
        raise RelationAuditError("模型未返回可解析的逐边审核结果。")
    expected = set(candidate_ids)
    seen: set[str] = set()
    checked: dict[str, dict[str, str]] = {}
    for row in response["reviews"]:
        if not isinstance(row, dict):
            raise RelationAuditError("模型审核结果包含无效条目。")
        candidate_id = str(row.get("candidate_id") or "").strip()
        decision = str(row.get("decision") or "").strip().lower()
        reason = str(row.get("reason") or "").strip()
        if candidate_id not in expected:
            raise RelationAuditError("模型审核结果含有不存在的关系 ID。")
        if candidate_id in seen:
            raise RelationAuditError("模型重复审核了同一条关系。")
        if decision not in {"accept", "reject"} or not reason or len(reason) > 600:
            raise RelationAuditError("模型审核意见格式无效，或缺少简短理由。")
        seen.add(candidate_id)
        checked[candidate_id] = {"decision": decision, "reason": reason}
    missing = expected - seen
    if missing:
        raise RelationAuditError(f"模型没有审核全部关系，缺少 {len(missing)} 条意见。")
    return checked


def audit_graph_relations(
    source: str,
    nodes: list[dict[str, Any]],
    relations: list[dict[str, Any]],
    *,
    llm=None,
) -> dict[str, Any]:
    """Return per-edge model suggestions without changing graph or review state."""
    if not relations:
        return {"audit_status": "advisory", "reviewed_count": 0, "reviews": []}
    if len(relations) > MAX_AUDIT_RELATIONS:
        raise RelationAuditError(
            f"当前脉络有 {len(relations)} 条关系，超过单次审核上限 {MAX_AUDIT_RELATIONS}；未审核任何关系。"
        )
    all_ids = [str(item.get("id") or "").strip() for item in relations]
    if any(not item for item in all_ids) or len(set(all_ids)) != len(all_ids):
        raise RelationAuditError("候选关系缺少稳定或唯一 ID；未审核任何关系。")
    current_llm = llm if llm is not None else get_llm()
    candidates: list[dict[str, Any]] = []
    checked: dict[str, dict[str, str]] = {}
    for offset in range(0, len(relations), AUDIT_BATCH_SIZE):
        batch = relations[offset:offset + AUDIT_BATCH_SIZE]
        prompt, batch_candidates = build_relation_audit_prompt(source, nodes, batch)
        response = invoke_structured(prompt, llm=current_llm, retries=1)
        batch_checked = validate_relation_audit_response(
            response,
            [item["candidate_id"] for item in batch_candidates],
        )
        if set(checked).intersection(batch_checked):
            raise RelationAuditError("批次审核重复覆盖了同一条关系。")
        candidates.extend(batch_candidates)
        checked.update(batch_checked)
    rows = []
    for candidate in candidates:
        suggestion = checked[candidate["candidate_id"]]
        rows.append({
            **{key: candidate[key] for key in (
                "candidate_id", "from_node_id", "from_label", "to_node_id", "to_label",
                "relation_type", "directed", "review_status",
            )},
            **suggestion,
        })
    return {
        "audit_status": "advisory",
        "reviewed_count": len(rows),
        "run_id": uuid.uuid4().hex[:16],
        "model": config.DEEPSEEK_CHAT_MODEL,
        "prompt_sha256": hashlib.sha256(GRAPH_RELATION_AUDIT_PROMPT.encode("utf-8")).hexdigest(),
        "source_sha256": hashlib.sha256(source.encode("utf-8")).hexdigest(),
        "reviews": rows,
    }
