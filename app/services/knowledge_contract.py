"""知识结构的唯一规范化入口。

生成器、旧图兼容和前端视图都使用这层约束，避免把布局坐标或模型输出
直接当成事实保存。它不改变旧表结构，只把可确定的 ID、层级和关系规则
统一下来，并为证据字段保留兼容的 note 回退。
"""

from __future__ import annotations

import re
from typing import Any


RELATION_TYPES = {
    "contains", "depends", "prerequisite", "cause", "contrast",
    "extends", "example", "supports", "related",
}
RELATION_STATUSES = {"pending", "confirmed", "rejected"}
RELATION_ALIASES = {
    "包含": "contains", "包括": "contains", "supports": "supports",
    "依赖": "depends", "dependency": "depends", "depends_on": "depends",
    "导致": "cause", "引起": "cause", "causes": "cause",
    "对比": "contrast", "区别": "contrast", "contrasts": "contrast",
    "扩展": "extends", "extends": "extends", "例子": "example", "example_of": "example",
    "前置条件": "prerequisite", "先决条件": "prerequisite", "prerequisite": "prerequisite",
}
NODE_TYPES = {"concept", "method", "case", "formula", "conclusion", "question", "source"}
KNOWLEDGE_CONTRACT_VERSION = "knowledge-contract/v1"
KEY_POINT_TYPES = {"conclusion", "condition", "evidence", "method", "example", "counterexample", "definition"}
VALIDATION_ISSUE_CODES = {
    "contract_not_object", "unsupported_schema", "missing_main_question", "missing_key_points",
    "empty_evidence", "evidence_outside_source", "invalid_key_point", "duplicate_key_point_id",
    "empty_key_point", "invalid_key_point_type", "key_point_missing_evidence",
    "missing_importance_reason", "invalid_node", "missing_node_id", "duplicate_node_id",
    "duplicate_mention_id", "empty_node_label", "invalid_related_nodes", "invalid_node_type",
    "invalid_parent_endpoint", "invalid_related_endpoint", "self_related_endpoint", "hierarchy_cycle",
    "invalid_relation", "invalid_relation_type", "duplicate_relation_identity", "duplicate_relation_id",
    "invalid_relation_endpoint", "self_relation", "invalid_relation_status", "relation_missing_evidence",
    "question_relation_endpoint", "relation_direction_mismatch", "ambiguous_evidence", "qualified_cause",
}
RELATION_STORAGE_BLOCKING_ISSUE_CODES = {
    "invalid_relation_type", "duplicate_relation_identity", "duplicate_relation_id",
    "invalid_relation_endpoint", "self_relation", "invalid_relation_status",
    "relation_missing_evidence", "evidence_outside_source", "empty_evidence",
    "question_relation_endpoint", "relation_direction_mismatch", "ambiguous_evidence", "qualified_cause",
}


def normalize_relation_type(value: Any) -> str:
    """Return one canonical relation name for every graph surface."""
    relation = str(value or "related").strip().lower()
    relation = RELATION_ALIASES.get(relation, relation)
    return relation if relation in RELATION_TYPES else "related"


def normalize_relation_status(value: Any) -> str:
    """Keep relation state explicit; unknown legacy values remain reviewable."""
    status = str(value or "pending").strip().lower()
    return status if status in RELATION_STATUSES else "pending"


def relation_indices_with_blocking_issues(issues: list[dict[str, Any]]) -> set[int]:
    """Return relation array positions that must not be written to the graph."""
    blocked: set[int] = set()
    for issue in issues:
        if not isinstance(issue, dict) or issue.get("code") not in RELATION_STORAGE_BLOCKING_ISSUE_CODES:
            continue
        match = re.match(r"relations\[(\d+)\]", str(issue.get("path") or ""))
        if match:
            blocked.add(int(match.group(1)))
    return blocked


def break_hierarchy_cycles(payloads: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Copy nodes and cut one parent edge per cycle, leaving source issues intact."""
    cleaned = [dict(node) for node in payloads if isinstance(node, dict)]
    by_id: dict[str, dict[str, Any]] = {}
    for node in cleaned:
        node_id = str(node.get("id") or node.get("mentionId") or "").strip()
        if node_id:
            by_id.setdefault(node_id, node)

    state: dict[str, int] = {}
    for start in by_id:
        if state.get(start, 0) == 2:
            continue
        path: list[str] = []
        positions: dict[str, int] = {}
        current = start
        while current in by_id and state.get(current, 0) == 0:
            state[current] = 1
            positions[current] = len(path)
            path.append(current)
            parent = str(by_id[current].get("parent_id") or "").strip()
            if not parent or parent not in by_id:
                current = ""
                break
            current = parent
        if current in positions:
            # Remove the back edge from a node in the cycle; tails leading into
            # it keep their valid hierarchy relationship.
            by_id[current]["parent_id"] = None
        for node_id in path:
            state[node_id] = 2
    return cleaned


def normalize_node_payloads(payloads: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """清洗模型节点；丢弃空节点，去掉无效自环和不存在的引用。"""
    cleaned: list[dict[str, Any]] = []
    def safe_order(value: Any, fallback: int) -> int:
        try:
            return int(value)
        except (TypeError, ValueError):
            return fallback
    raw_ids: set[str] = set()
    for index, raw in enumerate(payloads):
        label = str(raw.get("label") or "").strip()
        if not label:
            continue
        raw_id = str(raw.get("id") or f"node-{index + 1}").strip()
        if raw_id in raw_ids:
            raw_id = f"{raw_id}-{index + 1}"
        raw_ids.add(raw_id)
        cleaned.append({
            "id": raw_id,
            "label": label[:200],
            "note": str(raw.get("note") or "").strip()[:4000],
            "node_type": str(raw.get("node_type") or "concept").strip().lower()
            if str(raw.get("node_type") or "concept").strip().lower() in NODE_TYPES else "concept",
            "parent_id": str(raw.get("parent_id") or "").strip() or None,
            "related_nodes": [str(value).strip() for value in (raw.get("related_nodes") or []) if str(value).strip()],
            "order_index": safe_order(raw.get("order_index"), index),
            "evidence": str(raw.get("evidence") or "").strip()[:2000],
            "relation_type": normalize_relation_type(raw.get("relation_type")),
            "relation_status": normalize_relation_status(raw.get("relation_status") or raw.get("status")),
        })
    valid_ids = {node["id"] for node in cleaned}
    for node in cleaned:
        if node["parent_id"] not in valid_ids or node["parent_id"] == node["id"]:
            node["parent_id"] = None
        node["related_nodes"] = [
            value for value in dict.fromkeys(node["related_nodes"])
            if value in valid_ids and value != node["id"]
        ]
        node["relation_type"] = normalize_relation_type(node["relation_type"])
        node["relation_status"] = normalize_relation_status(node["relation_status"])
        if node["evidence"] and node["evidence"] not in node["note"]:
            node["note"] = f"{node['note']}\n\n依据：{node['evidence']}".strip()
    return cleaned


def mention_pattern(term: str) -> str:
    """Match a literal in prose without taking a substring of an ASCII identifier."""
    if not term:
        return r"(?!)"
    left = r"(?<![A-Za-z0-9_])" if re.match(r"[A-Za-z0-9_]", term[0]) else ""
    right = r"(?![A-Za-z0-9_])" if re.match(r"[A-Za-z0-9_]", term[-1]) else ""
    return left + re.escape(term) + right


def grounded_subjects(point: dict, spans) -> tuple[str, ...]:
    """Bind every local subject to its own quoted span, including cached contracts."""
    refs = point.get("subjects")
    if not isinstance(refs, list) or not 1 <= len(refs) <= 2 or not isinstance(spans, (list, tuple)):
        return ()
    names = []
    for ref in refs:
        if not isinstance(ref, dict):
            return ()
        a, b, name = ref.get("start"), ref.get("end"), ref.get("text")
        if not (type(a) is int and type(b) is int and isinstance(name, str)
                and 2 <= len(name) <= 32 and name not in names):
            return ()
        for span in spans:
            if not isinstance(span, dict) or not span.get("valid", True):
                continue
            start, end, quote = span.get("start"), span.get("end"), span.get("quote")
            if (type(start) is int and type(end) is int and isinstance(quote, str)
                    and 0 <= start <= a < b <= end and end - start == len(quote)
                    and quote[a-start:b-start] == name):
                names.append(name)
                break
        else:
            return ()
    return tuple(names) if " 与 ".join(names) == point.get("label") else ()


def canonical_graph_view(
    graph: dict,
    nodes: list[dict],
    links: list[dict] | None = None,
    relations: list[dict] | None = None,
) -> dict:
    """将旧库行转换为前端稳定的结构版本。"""
    node_ids = {node.get("id") for node in nodes}
    edges = []
    for node in nodes:
        parent_id = node.get("parent_id")
        if parent_id in node_ids:
            edges.append({
                "id": f"hierarchy:{parent_id}:{node['id']}",
                "from": parent_id,
                "to": node["id"],
                "relation_type": "contains",
                "status": normalize_relation_status(node.get("relation_status")),
                "evidence": node.get("evidence") or "",
            })
        for related_id in node.get("related_nodes") or []:
            if related_id in node_ids and related_id != node["id"]:
                edge_id = f"related:{min(node['id'], related_id)}:{max(node['id'], related_id)}"
                if not any(edge["id"] == edge_id for edge in edges):
                    edges.append({
                        "id": edge_id,
                        "from": node["id"],
                        "to": related_id,
                        "relation_type": normalize_relation_type(node.get("relation_type")),
                        "status": normalize_relation_status(node.get("relation_status")),
                        "evidence": node.get("evidence") or "",
                    })
    explicit_relations = relations or []
    explicit_keys = {
        _relation_identity(
            str(item.get("from_node_id") or item.get("from") or ""),
            str(item.get("to_node_id") or item.get("to") or ""),
            normalize_relation_type(item.get("relation_type")),
            bool(item.get("directed", True)),
        )
        for item in explicit_relations
    }
    explicit_pairs = {
        frozenset((str(item.get("from_node_id") or item.get("from") or ""),
                   str(item.get("to_node_id") or item.get("to") or "")))
        for item in explicit_relations
    }
    if explicit_keys:
        edges = [
            edge for edge in edges
            if _relation_identity(edge["from"], edge["to"], edge["relation_type"], edge["relation_type"] not in {"contrast", "related"}) not in explicit_keys
            and not (str(edge["id"]).startswith("related:")
                     and frozenset((edge["from"], edge["to"])) in explicit_pairs)
        ]
    for relation in explicit_relations:
        from_node = relation.get("from_node_id") or relation.get("from")
        to_node = relation.get("to_node_id") or relation.get("to")
        if not from_node or not to_node or from_node == to_node:
            continue
        evidence = relation.get("evidence") or []
        if isinstance(evidence, list):
            evidence = "；".join(
                str(item.get("quote") or "") if isinstance(item, dict) else str(item)
                for item in evidence
            )
        edges.append({
            "id": relation.get("id"),
            "from": from_node,
            "to": to_node,
            "relation_type": normalize_relation_type(relation.get("relation_type")),
            "directed": bool(relation.get("directed", True)),
            "status": normalize_relation_status(relation.get("review_status") or relation.get("status")),
            "evidence": evidence,
            "review_note": relation.get("review_note") or "",
        })
    for link in links or []:
        from_node = link.get("from_node_id")
        to_node = link.get("to_node_id")
        if not from_node or not to_node or from_node == to_node:
            continue
        edges.append({
            "id": link.get("id"),
            "from": from_node,
            "to": to_node,
            "relation_type": normalize_relation_type(link.get("relation_type")),
            "status": normalize_relation_status(link.get("status")),
            "evidence": link.get("evidence") or link.get("note") or "",
            "cross_graph": True,
        })
    return {
        "version": "knowledge-structure/v1",
        "graph": graph,
        "nodes": nodes,
        "edges": edges,
        "view": {"selected_node_id": None, "layout": "semantic-hierarchy"},
    }


def _relation_identity(source: str, target: str, relation_type: str, directed: bool) -> tuple[str, str, str, bool]:
    if not directed and target < source:
        source, target = target, source
    return source, target, relation_type, directed


def _append_issue(issues: list[dict[str, str]], code: str, path: str, message: str, severity: str = "error") -> None:
    item = {"code": code, "path": path, "message": message, "severity": severity}
    if item not in issues:
        issues.append(item)


def _evidence_items(value: Any) -> list[Any]:
    if value is None or value == "":
        return []
    if isinstance(value, list):
        return value
    return [value]


def _normalize_evidence(value: Any, source_text: str, issues: list[dict[str, str]], path: str) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for index, raw in enumerate(_evidence_items(value)):
        item = raw if isinstance(raw, dict) else {"quote": raw}
        quote = str(item.get("quote") or item.get("text") or "")
        item_path = f"{path}[{index}]"
        if not quote.strip():
            _append_issue(issues, "empty_evidence", item_path, "证据摘录不能为空")
            continue
        start = item.get("start")
        end = item.get("end")
        if start is None and end is None:
            start = source_text.find(quote)
            if start >= 0 and source_text.find(quote, start + 1) >= 0:
                _append_issue(issues, "ambiguous_evidence", item_path, "摘录在原文中多次出现，需要提供准确位置或更完整的引文")
                normalized.append({"quote": quote, "start": None, "end": None, "valid": False})
                continue
            end = start + len(quote)
        valid = (
            type(start) is int and type(end) is int
            and 0 <= start <= end <= len(source_text) and source_text[start:end] == quote
        )
        if not valid:
            _append_issue(issues, "evidence_outside_source", item_path, "证据摘录不在指定原文范围内")
            normalized.append({"quote": quote, "start": None, "end": None, "valid": False})
        else:
            normalized.append({"quote": quote, "start": start, "end": end, "valid": True,
                               **({"context_only": True} if item.get("context_only") is True else {})})
    return normalized


def has_qualified_cause(quotes) -> bool:
    """Flag explicit negation and uncertainty for review, not all causal language."""
    return any(
        re.search(
            r"(?:不一定|不(?:会|能|足以)?|无法|未必|可能|或许|未能|没有)\s*(?:会)?(?:导致|造成|引起|使得)"
            r"|\b(?:may|might|could|cannot|not|never)\s+(?:cause|lead to|result in)\b",
            quote, re.IGNORECASE,
        )
        for quote in quotes
    )


def validate_knowledge_contract(contract: Any, source_text: str) -> tuple[dict[str, Any], list[dict[str, str]]]:
    """Normalize and validate a generated knowledge contract against its source.

    Validation is deliberately non-destructive: invalid candidates and evidence are
    retained in the returned contract and accompanied by issues for review.
    """
    issues: list[dict[str, str]] = []
    if not isinstance(contract, dict):
        contract = {}
        _append_issue(issues, "contract_not_object", "$", "知识合同必须是对象")
    result = dict(contract)
    result["schema_version"] = str(result.get("schema_version") or KNOWLEDGE_CONTRACT_VERSION)
    if result["schema_version"] != KNOWLEDGE_CONTRACT_VERSION:
        _append_issue(issues, "unsupported_schema", "schema_version", "不支持的知识合同版本")

    main_question = str(result.get("main_question") or "").strip()
    if not main_question:
        _append_issue(issues, "missing_main_question", "main_question", "缺少材料试图回答的主问题", "warning")
    result["main_question"] = main_question

    raw_key_points = result.get("key_points") if isinstance(result.get("key_points"), list) else []
    if not raw_key_points:
        _append_issue(issues, "missing_key_points", "key_points", "尚未提取可独立阅读的重点", "warning")
    key_points: list[dict[str, Any]] = []
    key_point_ids: set[str] = set()
    for index, raw in enumerate(raw_key_points):
        path = f"key_points[{index}]"
        if not isinstance(raw, dict):
            _append_issue(issues, "invalid_key_point", path, "重点必须是对象")
            continue
        point_id = str(raw.get("id") or f"kp-{index + 1}").strip()
        if point_id in key_point_ids:
            _append_issue(issues, "duplicate_key_point_id", f"{path}.id", "重点身份重复")
        key_point_ids.add(point_id)
        text = str(raw.get("text") or raw.get("statement") or "").strip()
        if not text:
            _append_issue(issues, "empty_key_point", f"{path}.text", "重点内容不能为空")
        kind = str(raw.get("kind") or raw.get("type") or "conclusion").strip().lower()
        if kind not in KEY_POINT_TYPES:
            _append_issue(issues, "invalid_key_point_type", f"{path}.kind", "重点类型无效")
            kind = "conclusion"
        point_evidence = _normalize_evidence(raw.get("evidence"), source_text, issues, f"{path}.evidence")
        if not point_evidence:
            _append_issue(issues, "key_point_missing_evidence", f"{path}.evidence", "重点尚无原文依据", "warning")
        if not str(raw.get("importance_reason") or "").strip():
            _append_issue(issues, "missing_importance_reason", f"{path}.importance_reason", "需要说明该重点对主线的作用", "warning")
        key_points.append({
            **raw,
            "id": point_id,
            "kind": kind,
            "text": text,
            "importance_reason": str(raw.get("importance_reason") or "").strip(),
            "evidence": point_evidence,
        })
    result["key_points"] = key_points

    raw_nodes = result.get("nodes") if isinstance(result.get("nodes"), list) else []
    nodes: list[dict[str, Any]] = []
    node_ids: set[str] = set()
    mention_ids: set[str] = set()
    for index, raw in enumerate(raw_nodes):
        path = f"nodes[{index}]"
        if not isinstance(raw, dict):
            _append_issue(issues, "invalid_node", path, "节点必须是对象")
            continue
        node_id = str(raw.get("id") or raw.get("mentionId") or "").strip()
        label = str(raw.get("label") or "").strip()
        if not node_id:
            _append_issue(issues, "missing_node_id", f"{path}.id", "节点缺少稳定身份")
        elif node_id in node_ids:
            _append_issue(issues, "duplicate_node_id", f"{path}.id", "节点身份重复")
        node_ids.add(node_id)
        mention_id = str(raw.get("mentionId") or node_id).strip()
        if mention_id and mention_id in mention_ids:
            _append_issue(issues, "duplicate_mention_id", f"{path}.mentionId", "材料提及身份重复")
        if mention_id:
            mention_ids.add(mention_id)
        if not label:
            _append_issue(issues, "empty_node_label", f"{path}.label", "节点标题不能为空")
        parent = str(raw.get("parent_id") or "").strip() or None
        related = raw.get("related_nodes") or []
        if not isinstance(related, list):
            _append_issue(issues, "invalid_related_nodes", f"{path}.related_nodes", "related_nodes 必须是数组")
            related = []
        raw_node_type = str(raw.get("node_type") or "concept").strip().lower()
        if raw_node_type not in NODE_TYPES:
            _append_issue(issues, "invalid_node_type", f"{path}.node_type", "节点类型无效")
        nodes.append({
            **raw,
            "id": node_id,
            "mentionId": str(raw.get("mentionId") or node_id),
            "label": label,
            "note": str(raw.get("note") or "").strip(),
            "node_type": raw_node_type if raw_node_type in NODE_TYPES else "concept",
            "parent_id": parent,
            "related_nodes": [str(item).strip() for item in related],
            "evidence": _normalize_evidence(raw.get("evidence"), source_text, issues, f"{path}.evidence"),
        })
    result["nodes"] = nodes

    parent_by_id = {node["id"]: node.get("parent_id") for node in nodes if node.get("id")}
    node_type_by_id = {node["id"]: node.get("node_type") for node in nodes if node.get("id")}
    for node in nodes:
        path = f"nodes[{node['id']}]"
        parent = node.get("parent_id")
        if parent and parent not in node_ids:
            _append_issue(issues, "invalid_parent_endpoint", f"{path}.parent_id", "层级父节点不存在")
        for target in node.get("related_nodes", []):
            if target not in node_ids:
                _append_issue(issues, "invalid_related_endpoint", f"{path}.related_nodes", f"关联节点不存在：{target}")
            elif target == node["id"]:
                _append_issue(issues, "self_related_endpoint", f"{path}.related_nodes", "关联不能指向节点自身")
    for start in parent_by_id:
        visited: set[str] = set()
        current = start
        while current and current in parent_by_id:
            if current in visited:
                _append_issue(issues, "hierarchy_cycle", f"nodes[{start}].parent_id", "层级关系形成循环")
                break
            visited.add(current)
            current = parent_by_id[current]

    raw_relations = result.get("relations") if isinstance(result.get("relations"), list) else []
    relations: list[dict[str, Any]] = []
    relation_keys: set[tuple[str, str, str, bool]] = set()
    relation_ids: set[str] = set()
    for index, raw in enumerate(raw_relations):
        path = f"relations[{index}]"
        if not isinstance(raw, dict):
            _append_issue(issues, "invalid_relation", path, "关系必须是对象")
            continue
        relation_id = str(raw.get("id") or f"rel-{index + 1}")
        if relation_id in relation_ids:
            _append_issue(issues, "duplicate_relation_id", path, "关系身份重复")
        relation_ids.add(relation_id)
        source = str(raw.get("from") or raw.get("from_node_id") or "").strip()
        target = str(raw.get("to") or raw.get("to_node_id") or "").strip()
        relation_type = normalize_relation_type(raw.get("type") or raw.get("relation_type"))
        raw_relation_type = str(raw.get("type") or raw.get("relation_type") or "related").strip().lower()
        if raw_relation_type not in RELATION_TYPES and raw_relation_type not in RELATION_ALIASES:
            _append_issue(issues, "invalid_relation_type", f"{path}.relation_type", "关系类型无效")
        directed = raw.get("directed")
        expected_directed = relation_type not in {"contrast", "related"}
        if not isinstance(directed, bool):
            directed = expected_directed
        elif directed != expected_directed:
            _append_issue(
                issues,
                "relation_direction_mismatch",
                f"{path}.directed",
                "有向标记必须与关系类型一致",
            )
        identity = _relation_identity(source, target, relation_type, directed)
        if identity in relation_keys:
            _append_issue(issues, "duplicate_relation_identity", path, "重复的端点/语义关系身份")
        relation_keys.add(identity)
        if not source or source not in node_ids or not target or target not in node_ids:
            _append_issue(issues, "invalid_relation_endpoint", path, "关系端点必须引用本图已存在节点")
        elif node_type_by_id.get(source) == "question" or node_type_by_id.get(target) == "question":
            _append_issue(
                issues,
                "question_relation_endpoint",
                path,
                "question 节点只作阅读锚点，不能作为关系端点",
            )
        if source and source == target:
            _append_issue(issues, "self_relation", path, "关系不能连接节点自身")
        status = normalize_relation_status(raw.get("review_status") or raw.get("status"))
        raw_status = str(raw.get("review_status") or raw.get("status") or "pending").strip().lower()
        if raw_status not in RELATION_STATUSES:
            _append_issue(issues, "invalid_relation_status", f"{path}.review_status", "关系审核状态无效")
        evidence = _normalize_evidence(raw.get("evidence"), source_text, issues, f"{path}.evidence")
        if not evidence:
            _append_issue(issues, "relation_missing_evidence", f"{path}.evidence", "关系尚无可核验的原文依据", "warning")
        if relation_type == "cause" and has_qualified_cause(span["quote"] for span in evidence):
            _append_issue(issues, "qualified_cause", path, "引文包含否定或不确定的因果表述，需人工核实")
        relations.append({
            **raw,
            "id": relation_id,
            "contract_index": index,
            "from": source,
            "to": target,
            "relation_type": relation_type,
            "directed": directed,
            "review_status": status,
            "evidence": evidence,
        })
    result["relations"] = relations
    result["sources"] = result.get("sources") if isinstance(result.get("sources"), list) else []
    existing_issues = result.get("quality_issues") if isinstance(result.get("quality_issues"), list) else []
    # Recompute validator-owned issues so a corrected item does not stay marked
    # invalid forever; preserve only generator/curator annotations from callers.
    combined = [
        item for item in existing_issues
        if isinstance(item, dict) and item.get("code") not in VALIDATION_ISSUE_CODES
    ]
    for issue in issues:
        if issue not in combined:
            combined.append(issue)
    result["quality_issues"] = combined
    return result, issues
