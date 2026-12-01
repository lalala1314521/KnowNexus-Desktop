"""Isolated JSON-contract graph generator; it does not persist or select a production path."""

from __future__ import annotations

import json
from typing import Any

from app.prompts.knowledge_contract_graph import CONTRACT_GRAPH_PROMPT
from app.services.knowledge_contract import validate_knowledge_contract
from app.services.llm import invoke_safe
from app.services.mermaid import validate_mermaid


def _parse_object(text: str) -> dict[str, Any]:
    stripped = text.strip()
    if stripped.startswith("```json") and stripped.endswith("```"):
        stripped = stripped[7:-3].strip()
    value = json.loads(stripped)
    if not isinstance(value, dict):
        raise ValueError("模型未返回 JSON 对象")
    return value


def _label(value: str) -> str:
    # Mermaid HTML labels and control syntax must remain inert source data.
    return (str(value).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;")
            .replace("\n", " ").replace("\r", " ").replace("[", "（")
            .replace("]", "）"))[:200]


def render_contract_graph(contract: dict[str, Any]) -> tuple[str, str]:
    """Render reviewed candidates without inventing hierarchy or semantic edges."""
    nodes = contract.get("nodes") or []
    relations = contract.get("relations") or []
    lines = ["flowchart TD"]
    for node in nodes:
        lines.append(f'    {node["id"]}["{_label(node["label"])}"]')
    for relation in relations:
        source, target = relation["from"], relation["to"]
        connector = "---" if not relation["directed"] else "-->"
        lines.append(f"    {source} {connector} {target}")
    markdown = "# " + (contract.get("main_question") or "材料脉络")
    for point in contract.get("key_points") or []:
        markdown += "\n- " + point["text"]
    return "\n".join(lines), markdown


def generate_contract_graph(content: str, llm: Any) -> dict[str, Any]:
    """Generate and validate a contract; reject structural errors before rendering."""
    from langchain_core.messages import HumanMessage

    if not content.strip():
        return {"error": "没有可解析的内容"}
    response = invoke_safe(llm, [HumanMessage(content=CONTRACT_GRAPH_PROMPT.format(source=content))], context="contract_graph")
    raw = response.content if isinstance(response.content, str) else str(response.content)
    try:
        parsed = _parse_object(raw)
    except (ValueError, json.JSONDecodeError) as exc:
        return {"error": f"知识合同不是有效 JSON：{exc}", "raw_text": raw}
    contract, issues = validate_knowledge_contract(parsed, content)
    blocking = [item for item in issues if item["severity"] == "error"]
    if blocking or not contract["nodes"]:
        return {"error": "知识合同结构或证据校验失败", "knowledge_contract": contract, "validation_issues": issues, "raw_text": raw}
    # The visual graph and persisted contract must share exactly the same IDs.
    id_map = {node["id"]: f"n{index}" for index, node in enumerate(contract["nodes"])}
    for node in contract["nodes"]:
        node["id"] = id_map[node["id"]]
        node["mentionId"] = node["id"]
        node["parent_id"] = id_map.get(node["parent_id"]) if node["parent_id"] else None
        node["related_nodes"] = [id_map[item] for item in node["related_nodes"]]
    for relation in contract["relations"]:
        relation["from"] = id_map[relation["from"]]
        relation["to"] = id_map[relation["to"]]
    mermaid, markdown = render_contract_graph(contract)
    valid, reason = validate_mermaid(mermaid)
    if not valid:
        return {"error": f"图形校验失败：{reason}", "knowledge_contract": contract, "validation_issues": issues, "raw_text": raw}
    return {
        "graph_mermaid": mermaid, "graph_markdown": markdown,
        "node_payloads": json.dumps(contract["nodes"], ensure_ascii=False),
        "knowledge_contract": contract, "validation_issues": issues,
        "raw_text": raw, "long_text_tier": "S", "long_text_chunks": [], "chapter_payloads": [],
    }
