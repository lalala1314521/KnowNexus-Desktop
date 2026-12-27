"""ReAct 交互工具集：供 Agent 在循环内自主决策调用的高级工具。

这些工具内部桥接到确定性管线（生成落库 / 文档解析 / 知识问答），
实现"ReAct 决策 + 确定性执行"的混合架构。
"""

import json

from langchain_core.tools import tool

from app.logging_config import get_logger
from app.memory import repository
from app.services.graph_generation import generate_and_save_graph
from app.services.jobs import JobPartialFailure, current_job

logger = get_logger("tools.react")


@tool
def tool_generate_graph(
    content: str,
    output_format: str = "both",
    learning_goal: str = "理解主线",
    generation_depth: str = "standard",
    source_id: str = "",
    source_version_id: str = "",
    source_name: str = "",
    supplementary_info: str = "",
    selected_chapters: list[int] | None = None,
) -> str:
    """根据用户提供的文本内容生成一张知识脉络图并保存到知识库，返回脉络图信息。

    这是"把内容整理成脉络图"的主要工具。当用户要求生成/整理/总结一份内容为
    知识脉络时调用它。不要自行拼接 Mermaid 代码调用 tool_create_graph。
    返回主问题、重点、来源证据关系候选与质量提示；关系必须保持待审核语义。

    Args:
        content: 用户提供的正文内容（一段文字/粘贴的笔记/已解析的文档内容）
        output_format: 输出格式，both / mermaid / markdown
    """
    resolved_source_id = (source_id or "").strip() or None
    resolved_version_id = (source_version_id or "").strip() or None
    resolved_source_name = (source_name or "").strip()
    if resolved_source_id and not resolved_source_name:
        try:
            src = repository.get_source(resolved_source_id)
            if src:
                resolved_source_name = str(src.get("title") or src.get("source_name") or "").strip()
        except Exception:
            pass
    try:
        result = generate_and_save_graph(
            content,
            output_format=output_format,
            supplementary_info=supplementary_info,
            source_name=resolved_source_name,
            source_id=resolved_source_id,
            source_version_id=resolved_version_id,
            learning_goal=learning_goal,
            generation_depth=generation_depth,
            selected_chapters=selected_chapters,
        )
    except JobPartialFailure as exc:
        if current_job() is not None:
            raise
        return json.dumps({
            "error": str(exc),
            **exc.result,
            "graph_id": exc.result.get("id"),
        }, ensure_ascii=False)
    if result.get("error"):
        if result.get("current_graph_id"):
            if current_job() is not None:
                raise JobPartialFailure(
                    str(result["error"]),
                    {
                        "id": result["current_graph_id"],
                        "retryable": False,
                        "complete": False,
                        "warnings": [str(result["error"])],
                    },
                )
            return json.dumps({
                "error": result["error"],
                "graph_id": result["current_graph_id"],
                "retryable": False,
                "partial": True,
            }, ensure_ascii=False)
        return f"脉络图生成失败: {result['error']}"
    graph_id = result["current_graph_id"]
    node_count = len(repository.get_nodes(graph_id)) if graph_id else 0
    contract = result.get("knowledge_contract") if isinstance(result.get("knowledge_contract"), dict) else {}
    raw_nodes = contract.get("nodes") if isinstance(contract.get("nodes"), list) else []
    node_labels = {
        str(node.get("id")): str(node.get("label") or node.get("id"))
        for node in raw_nodes if isinstance(node, dict) and node.get("id")
    }
    raw_relations = contract.get("relations") if isinstance(contract.get("relations"), list) else []
    raw_issues = contract.get("quality_issues") if isinstance(contract.get("quality_issues"), list) else []
    relation_candidates = []
    for relation in raw_relations[:24]:
        if not isinstance(relation, dict):
            continue
        from_id = relation.get("from") or relation.get("from_node_id")
        to_id = relation.get("to") or relation.get("to_node_id")
        evidence = relation.get("evidence") if isinstance(relation.get("evidence"), list) else []
        relation_candidates.append({
            "from": from_id,
            "from_label": node_labels.get(str(from_id), str(from_id or "")),
            "to": to_id,
            "to_label": node_labels.get(str(to_id), str(to_id or "")),
            "relation_type": relation.get("relation_type") or relation.get("type"),
            "directed": relation.get("directed"),
            "review_status": relation.get("review_status") or "pending",
            "claim": relation.get("claim") or "",
            "evidence": [
                str(item.get("quote") or "")[:320]
                for item in evidence[:2]
                if isinstance(item, dict) and item.get("quote")
            ],
        })
    quality_issues = [
        {
            "code": issue.get("code"),
            "severity": issue.get("severity"),
            "message": issue.get("message"),
        }
        for issue in raw_issues[:16]
        if isinstance(issue, dict)
    ]
    generation_state = contract.get("relation_generation") if isinstance(contract.get("relation_generation"), dict) else {}
    relation_generation = {
        key: generation_state[key]
        for key in (
            "status", "strategy", "claims_extracted", "claims_mapped", "claims_skipped",
            "source_first_candidate_count", "candidate_count", "preserved_existing_candidate_count",
        )
        if key in generation_state
    } or {"status": "unknown"}
    logger.info("tool_generate_graph done graph_id=%s nodes=%d", graph_id, node_count)
    return json.dumps({
        "graph_id": graph_id,
        "node_count": node_count,
        "graph_mermaid": result.get("graph_mermaid") or "",
        "graph_markdown": result.get("graph_markdown") or "",
        "long_text_report": result.get("long_text_report") or {},
        "long_text_tier": result.get("long_text_tier") or "",
        "long_text_chapter_graph_ids": result.get("long_text_chapter_graph_ids") or [],
        "main_question": contract.get("main_question") or "",
        "key_points": contract.get("key_points") if isinstance(contract.get("key_points"), list) else [],
        "relation_generation": relation_generation,
        "relation_candidates": relation_candidates,
        "relation_candidates_omitted": max(0, len(raw_relations) - len(relation_candidates)),
        "pending_review_count": sum(
            1 for relation in raw_relations
            if isinstance(relation, dict) and (relation.get("review_status") or "pending") == "pending"
        ),
        "quality_issues": quality_issues,
        "quality_issues_omitted": max(0, len(raw_issues) - len(quality_issues)),
        "relation_notice": "关系是保留来源证据的待审核建议；未审核前不得表述为已确认事实。",
    }, ensure_ascii=False)


@tool
def tool_web_search(query: str) -> str:
    """联网搜索，返回与查询相关的网页摘要列表。用于补充当前知识的背景信息。

    Args:
        query: 搜索关键词（简洁、聚焦主题）
    """
    from app.tools.web_search import is_web_search_error, search_web

    results = search_web(query)
    if not results or is_web_search_error(results):
        return "联网搜索失败，请稍后重试或直接基于已有知识回答。"
    lines = []
    for r in results[:5]:
        url = f" ({r['url']})" if r.get("url") else ""
        lines.append(f"- {r['title']}{url}: {r['content'][:220]}")
    return "\n".join(lines) if lines else "未找到相关结果。"


@tool
def tool_parse_file(path: str) -> str:
    """解析本地文档（TXT/MD/PDF/DOCX/IPYNB 等），返回文档标题与正文内容。

    仅在用户明确给出本地文件路径时使用。

    Args:
        path: 本地文件路径
    """
    from app.tools.doc_parser import parse_document

    result = parse_document(path)
    if result.get("error"):
        return f"文件解析失败: {result['error']}"
    content = (result.get("content") or "")[:12000]
    return json.dumps({
        "title": result.get("title") or path,
        "content": content,
        "truncated": len(result.get("content") or "") > 12000,
    }, ensure_ascii=False)


@tool
def tool_parse_url(url: str) -> str:
    """抓取并解析一个网页 URL，返回网页标题与正文内容。

    仅在用户明确给出网址时使用。

    Args:
        url: 完整的 http/https 网址
    """
    from app.tools.web_fetcher import fetch_url

    result = fetch_url(url)
    if result.get("error"):
        return f"网页抓取失败: {result['error']}"
    content = (result.get("content") or "")[:12000]
    return json.dumps({
        "title": result.get("title") or url,
        "content": content,
        "truncated": len(result.get("content") or "") > 12000,
    }, ensure_ascii=False)


@tool
def tool_ask_knowledge(question: str) -> str:
    """仅基于本地知识库回答问题，证据不足时不自动联网。

    Args:
        question: 用户的知识性问题
    """
    from app.services.knowledge import answer_question

    result = answer_question(question, web_fallback=False)
    suffix = ""
    if result["web_fallback_used"]:
        suffix = "\n\n（注：已自动联网搜索补充，请核实具体来源链接。）"
    return f"{result['answer']}{suffix}"
