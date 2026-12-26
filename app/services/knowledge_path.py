"""Shortest path and narrative explanation between two concepts."""

from collections import deque

from app.memory import repository
from app.services.llm import get_llm, invoke_safe
from app.services.token_budget import message_text


class PathSearchIncomplete(RuntimeError):
    """Search reached its budget before connectivity could be determined."""


def find_shortest_path(
    start_id: str,
    end_id: str,
    max_depth: int = 8,
) -> list[dict]:
    concepts, _ = find_shortest_path_with_edges(start_id, end_id, max_depth=max_depth)
    return concepts


def find_shortest_path_with_edges(
    start_id: str,
    end_id: str,
    max_depth: int = 8,
) -> tuple[list[dict], list[dict]]:
    """返回概念链和实际关系边，过滤 rejected 并尊重有向关系。"""
    from app.services.galaxy_snapshot import exploration_snapshot

    with exploration_snapshot() as (conn, links, truncated):
        ids, edges = _path_ids(start_id, end_id, max_depth, links, truncated)
        concepts = [repository.get_concept(cid, conn=conn, current_only=True) for cid in ids]
        if any(item is None for item in concepts):
            return [], []
        return concepts, edges


def _path_ids(start_id: str, end_id: str, max_depth: int, links: list[dict], truncated: bool):
    from app.memory.repos.galaxy_snapshot_repo import SYMMETRIC_RELATION_TYPES

    if start_id == end_id:
        return [start_id], []
    symmetric = SYMMETRIC_RELATION_TYPES | {"contrasts"}
    adjacency: dict[str, list[tuple[str, dict]]] = {}
    for link in links:
        source, target = link["from_concept"], link["to_concept"]
        adjacency.setdefault(source, []).append((target, link))
        directed = link.get("directed")
        if directed is None:
            directed = (link.get("relation_type") or "related").lower() not in symmetric
        if not directed:
            adjacency.setdefault(target, []).append((source, link))
    queue = deque([(start_id, [start_id], [])])
    visited = {start_id}
    depth_limited = False
    while queue:
        current, path, steps = queue.popleft()
        if len(path) > max_depth:
            if any(neighbor not in visited for neighbor, _ in adjacency.get(current, [])):
                depth_limited = True
            continue
        for neighbor, link in adjacency.get(current, []):
            if neighbor in visited:
                continue
            next_path = path + [neighbor]
            steps_to_neighbor = [*steps, {
                "id": link.get("id"), "from_concept": current, "to_concept": neighbor,
                "relation_type": link.get("relation_type") or "related",
                "confidence": link.get("confidence"), "status": link.get("status"),
                "evidence": link.get("evidence") or "", "source": link.get("source"),
            }]
            if neighbor == end_id:
                return next_path, steps_to_neighbor
            visited.add(neighbor)
            queue.append((neighbor, next_path, steps_to_neighbor))
    if truncated:
        raise PathSearchIncomplete("关系数量超出本次检索范围，暂时无法判断是否连通")
    if depth_limited:
        raise PathSearchIncomplete("已达到路径搜索深度上限，暂时无法判断是否连通")
    return [], []


def explain_path(path: list[dict], relations: list[dict] | None = None, llm=None) -> str:
    if len(path) < 2:
        return ""
    labels = [c["canonical_label"] for c in path]
    unresolved = [
        item for item in (relations or [])
        if item.get("status") != "confirmed" or item.get("source") in {"rule", "embedding_similarity", "shared_label_fragment"}
    ]
    if unresolved:
        return (
            f"从「{labels[0]}」到「{labels[-1]}」目前只能找到一条候选路径。"
            "其中包含待确认或来源依据不可追溯的跨资料联系；路径仅用于探索，"
            "不能视作资料已经证明这些概念之间存在该关系。"
        )
    relation_summary = "；".join(
        f"{item.get('relation_type') or '相关'}（依据：{item.get('evidence') or '未提供'}）"
        for item in (relations or [])
    )
    if llm is not None or _has_api_key():
        try:
            current = llm or get_llm()
            from langchain_core.messages import HumanMessage
            prompt = (
                "请用 3-5 句解释下面这条知识链路中的概念如何一步步连接起来，"
                "语气像在讲一个连贯的学习故事。\n链路："
                + " -> ".join(labels)
                + (f"\n关系证据：{relation_summary}" if relation_summary else "")
            )
            response = invoke_safe(current, [HumanMessage(content=prompt)], context="knowledge_path")
            text = message_text(response)
            if text and text.strip():
                return str(text).strip()
        except Exception:
            pass
    return (
        "从「{}」到「{}」，你的知识网络沿 {} 这条链路连通。"
        "这些概念之间由带类型的关系边关联，说明它们不是孤立知识点，"
        "复习时可以从链路的一端逐步迁移到另一端。"
    ).format(labels[0], labels[-1], " -> ".join(labels[1:-1] or labels))


def _has_api_key() -> bool:
    from app.config import config
    return bool(config.DEEPSEEK_API_KEY)
