"""脉络图运维 helpers：节点补解析、自动跨脉络链接、自动出题。

从 Web 层迁移而来，供 API 路由与 concept_alignment（迁移脚本）共用，
消除 repository / service → web 的反向依赖。
"""

import hashlib
import json
import re
from contextlib import contextmanager

from app.logging_config import get_logger
from app.graph.mermaid_parser import parse_graph_structure
from app.memory import repository
from app.memory.database import get_connection
from app.memory.repos.graph_repo import ensure_generated_graph_link
from app.memory.repos.review_repo import ensure_generated_quiz_review

logger = get_logger("services.graph_management")

AUTO_LINK_CANDIDATE_POLICY = "generated-cross-graph-candidates/v1"
GENERATED_QUIZ_SPEC_VERSION = "graph-management-understanding/v1"


def _active_persisted_job(job: dict | None = None) -> dict | None:
    if job is not None:
        return job
    from app.services.jobs import current_job

    candidate = current_job()
    return candidate if isinstance(candidate, dict) and candidate.get("_persisted") is True else None


@contextmanager
def _generated_write(conn=None, *, job: dict | None = None, graph_id: str):
    active_job = _active_persisted_job(job)
    owns_conn = conn is None
    if owns_conn:
        database_path = active_job.get("_database_path") if active_job else None
        if active_job and not database_path:
            raise RuntimeError("persisted job database path is missing")
        conn = get_connection(database_path)
    try:
        if owns_conn:
            conn.execute("BEGIN IMMEDIATE")
        elif not conn.in_transaction:
            raise ValueError("caller-owned connection must already be in a transaction")
        if active_job:
            from app.memory.repos.generation_phase_repo import assert_job_owner

            assert_job_owner(conn, active_job, graph_id=graph_id, require_core=True)
        yield conn
        if owns_conn:
            conn.commit()
    except BaseException:
        if owns_conn:
            conn.rollback()
        raise
    finally:
        if owns_conn:
            conn.close()


def _canonical_sha256(value: dict) -> str:
    payload = json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
        allow_nan=False,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def char_overlap(a: str, b: str) -> float:
    if not a or not b:
        return 0
    sa, sb = set(a.lower()), set(b.lower())
    return len(sa & sb) / max(len(sa), len(sb))


def _compact_label(value: str) -> str:
    return re.sub(r"[^\w\u4e00-\u9fff]+", "", (value or "").lower())


def _is_confident_match(source: str, target: str) -> bool:
    source_key, target_key = _compact_label(source), _compact_label(target)
    if not source_key or not target_key or min(len(source_key), len(target_key)) < 2:
        return False
    if source_key == target_key:
        return True
    if len(source_key) >= 4 and len(target_key) >= 4 and (source_key in target_key or target_key in source_key):
        return True
    return char_overlap(source_key, target_key) >= 0.82


def hydrate_nodes(graph_id: str) -> int:
    """旧图缺少节点时，从 Mermaid / Markdown 补解析节点落库。"""
    graph = repository.get_graph(graph_id)
    if not graph or repository.get_nodes(graph_id):
        return 0
    nodes = parse_graph_structure(
        graph.get("mermaid_code") or "",
        graph.get("markdown_outline") or "",
    )
    for index, node in enumerate(nodes):
        repository.add_node(
            graph_id,
            label=node["label"],
            parent_id=node["parent_id"],
            related_nodes=node["related_nodes"],
            order_index=node["order_index"],
            created_by="agent",
            node_id=node["id"],
            note=node.get("note") or "",
        )
    if nodes:
        logger.info("hydrated %d nodes for graph %s", len(nodes), graph_id)
    return len(nodes)


def auto_link(graph_id: str, nodes: list[dict]) -> list[dict]:
    """按节点文本相似度自动建立跨脉络链接。"""
    if not nodes:
        return []
    active_job = _active_persisted_job()
    if active_job:
        raise RuntimeError(
            "persisted generation must prepare and apply a bounded auto-link candidate set"
        )
    existing = [g for g in repository.list_graphs(limit=100) if g["id"] != graph_id]
    created: list[dict] = []
    existing_links = repository.list_links(graph_id)
    seen = {
        (link["from_node_id"], link["to_graph_id"], link["to_node_id"])
        for link in existing_links
    }
    for graph in existing:
        targets = repository.get_nodes(graph["id"])
        for node in nodes:
            for target in targets:
                if _is_confident_match(node["label"], target["label"]):
                    key = (node["id"], graph["id"], target["id"])
                    if key in seen:
                        continue
                    if len(created) >= 20:
                        return created
                    ensured = ensure_generated_graph_link(
                        graph_id,
                        node["id"],
                        graph["id"],
                        target["id"],
                        relation_type="related",
                        note=f"候选依据：概念标签高度匹配（{node['label']} ↔ {target['label']}），请在关系详情中确认。",
                        expected_from_label=node["label"],
                        expected_to_label=target["label"],
                        expected_to_graph_title=graph["title"],
                    )
                    seen.add(key)
                    if not ensured["created"]:
                        continue
                    created.append({
                        "link_id": ensured["link_id"],
                        "from_node_id": node["id"],
                        "from_node_label": node["label"],
                        "to_graph_id": graph["id"],
                        "to_graph_title": graph["title"],
                        "to_node_id": target["id"],
                        "to_node_label": target["label"],
                    })
    return created


def prepare_auto_link_candidates(graph_id: str, nodes: list[dict]) -> dict:
    """Freeze a stable, bounded cross-graph candidate set for a persisted phase."""
    source_nodes = sorted(
        (node for node in nodes if node.get("id") and node.get("label")),
        key=lambda node: (str(node["id"]), str(node["label"])),
    )
    other_graphs = sorted(
        (graph for graph in repository.list_graphs(limit=100) if graph["id"] != graph_id),
        key=lambda graph: str(graph["id"]),
    )
    candidates: list[dict] = []
    seen: set[tuple[str, str, str, str]] = set()
    stop = False
    for graph in other_graphs:
        targets = sorted(
            repository.get_nodes(graph["id"]),
            key=lambda node: (int(node.get("order_index") or 0), str(node["id"])),
        )
        for node in source_nodes:
            for target in targets:
                if not _is_confident_match(str(node["label"]), str(target.get("label") or "")):
                    continue
                key = (str(node["id"]), str(graph["id"]), str(target["id"]), "related")
                if key in seen:
                    continue
                seen.add(key)
                candidates.append({
                    "from_node_id": str(node["id"]),
                    "from_node_label": str(node["label"]),
                    "to_graph_id": str(graph["id"]),
                    "to_graph_title": str(graph.get("title") or ""),
                    "to_node_id": str(target["id"]),
                    "to_node_label": str(target.get("label") or ""),
                    "relation_type": "related",
                    "note": (
                        f"候选依据：概念标签高度匹配（{node['label']} ↔ {target['label']}），"
                        "请在关系详情中确认。"
                    ),
                })
                if len(candidates) >= 20:
                    stop = True
                    break
            if stop:
                break
        if stop:
            break
    digest_payload = {
        "graph_id": graph_id,
        "policy_version": AUTO_LINK_CANDIDATE_POLICY,
        "candidates": candidates,
    }
    return {
        **digest_payload,
        "input_sha256": _canonical_sha256(digest_payload),
    }


def apply_auto_link_candidates(
    prepared: dict,
    *,
    job: dict | None = None,
    conn=None,
) -> dict:
    """Apply only the previously frozen candidates; count newly inserted rows."""
    if not isinstance(prepared, dict):
        raise ValueError("prepared auto-link candidates must be an object")
    graph_id = str(prepared.get("graph_id") or "")
    policy_version = prepared.get("policy_version")
    candidates = prepared.get("candidates")
    input_sha = prepared.get("input_sha256")
    if (
        not graph_id
        or policy_version != AUTO_LINK_CANDIDATE_POLICY
        or not isinstance(candidates, list)
        or len(candidates) > 20
        or not isinstance(input_sha, str)
    ):
        raise ValueError("prepared auto-link candidate contract is invalid")
    digest_payload = {
        "graph_id": graph_id,
        "policy_version": policy_version,
        "candidates": candidates,
    }
    if _canonical_sha256(digest_payload) != input_sha:
        raise ValueError("prepared auto-link candidate digest does not match")
    active_job = _active_persisted_job(job)
    created: list[dict] = []
    with _generated_write(conn, job=active_job, graph_id=graph_id) as tx:
        for candidate in candidates:
            if not isinstance(candidate, dict):
                raise ValueError("prepared auto-link candidate is invalid")
            ensured = ensure_generated_graph_link(
                graph_id,
                str(candidate.get("from_node_id") or ""),
                str(candidate.get("to_graph_id") or ""),
                str(candidate.get("to_node_id") or ""),
                relation_type=str(candidate.get("relation_type") or "related"),
                note=str(candidate.get("note") or ""),
                expected_from_label=str(candidate.get("from_node_label") or ""),
                expected_to_label=str(candidate.get("to_node_label") or ""),
                expected_to_graph_title=str(candidate.get("to_graph_title") or ""),
                job=active_job,
                conn=tx,
            )
            if ensured["created"]:
                created.append({
                    "link_id": ensured["link_id"],
                    "from_node_id": candidate["from_node_id"],
                    "from_node_label": candidate["from_node_label"],
                    "to_graph_id": candidate["to_graph_id"],
                    "to_graph_title": candidate["to_graph_title"],
                    "to_node_id": candidate["to_node_id"],
                    "to_node_label": candidate["to_node_label"],
                    "relation_type": candidate["relation_type"],
                })
    return {
        "graph_id": graph_id,
        "input_sha256": input_sha,
        "candidate_count": len(candidates),
        "created_count": len(created),
        "created_links": created,
    }


def _quiz_for_node(node: dict) -> tuple[str, str, str]:
    note = (node.get("note") or "").strip()
    related = [item for item in (node.get("related_nodes") or []) if item]
    if related:
        question = f"请解释「{node['label']}」与它关联的知识点之间有什么关系，并给出一个适用条件。"
        question_type = "explain_relation"
    elif node.get("node_type") in {"method", "case"}:
        question = f"在什么情境下会使用「{node['label']}」？请说明判断依据。"
        question_type = "transfer"
    else:
        question = f"请用自己的话解释「{node['label']}」，并说明它解决的核心问题。"
        question_type = "feynman"
    answer = note or f"围绕「{node['label']}」补充材料中的定义、条件和例子。"
    return question, answer, question_type


def generate_quiz(
    graph_id: str,
    nodes: list[dict],
    *,
    job: dict | None = None,
    conn=None,
) -> int:
    """为没有题目的节点生成理解型题目，而不是统一填空。"""
    count = 0
    for node in nodes:
        if not node.get("id") or not node.get("label"):
            continue
        question, answer, question_type = _quiz_for_node(node)
        ensured = ensure_generated_quiz_review(
            graph_id,
            str(node["id"]),
            GENERATED_QUIZ_SPEC_VERSION,
            question,
            answer,
            question_type=question_type,
            expected_node={
                "label": node["label"],
                "note": node.get("note") or "",
                "node_type": node.get("node_type") or "concept",
                "related_nodes": node.get("related_nodes") or [],
            },
            job=job,
            conn=conn,
        )
        count += int(ensured["quiz_created"])
    if count:
        logger.info("generated %d quiz items for graph %s", count, graph_id)
    return count
