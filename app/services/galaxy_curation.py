"""Snapshot-bound review of the two galaxy edge stores and reversible merge history."""

from contextlib import closing
import json
import sqlite3

from app.memory.database import get_connection
from app.memory.repos import concept_link_repo, galaxy_snapshot_repo as repo
from app.services.galaxy_snapshot import GalaxyResourceNotFound
from app.services.knowledge_contract import validate_knowledge_contract


class ReviewConflict(RuntimeError):
    """The requested state transition is unsafe."""


def _require_concept(conn: sqlite3.Connection, concept_id: str, token: str) -> None:
    repo.verify_snapshot(conn, token)
    if not conn.execute("SELECT 1 FROM galaxy_current_concepts WHERE id = ?", (concept_id,)).fetchone():
        raise GalaxyResourceNotFound(concept_id)


def review_queue(concept_id: str, snapshot_token: str, status: str, offset: int, limit: int) -> dict:
    # Keep the same graph/version filters and id collision policy as the canvas.
    with closing(get_connection()) as conn:
        conn.execute("BEGIN")
        _require_concept(conn, concept_id, snapshot_token)
        where = "(from_concept = ? OR to_concept = ?)"
        args = [concept_id, concept_id]
        if status != "all":
            where += " AND status = ?"
            args.append(status)
        edges = f"FROM ({repo.projected_links_sql(review=True)}) WHERE {where}"
        total = conn.execute("SELECT count(*) " + edges, args).fetchone()[0]
        rows = conn.execute(
            f"""SELECT q.*, a.canonical_label AS from_label, b.canonical_label AS to_label
                FROM (SELECT id, from_concept, to_concept, relation_type, directed,
                             source, confidence, graph_id, status
                      {edges}
                      ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'confirmed' THEN 1 ELSE 2 END,
                               created_at DESC, id LIMIT ? OFFSET ?) q
                JOIN concepts a ON q.from_concept = a.id
                JOIN concepts b ON q.to_concept = b.id""",
            (*args, limit, offset),
        )
        return {"items": [dict(row) for row in rows], "total": total}


def _check_document_relation(conn: sqlite3.Connection, relation_id: str, link_id: str) -> None:
    row = conn.execute(
        """SELECT r.*, g.raw_content, g.source_id, v.inherits_parent,
                  a.label AS a_label, b.label AS b_label, a.node_type AS a_type, b.node_type AS b_type
           FROM graph_relations r JOIN galaxy_current_graphs g ON g.id = r.graph_id
           JOIN galaxy_graph_visibility v ON v.id = g.id
           JOIN graph_nodes a ON a.id = r.from_node_id JOIN graph_nodes b ON b.id = r.to_node_id
           WHERE r.id = ?""", (relation_id,),
    ).fetchone()
    if row["inherits_parent"]:
        raise ReviewConflict("该历史章节缺少独立的原文坐标，请先补齐资料版本与章节定位")
    try:
        evidence = json.loads(row["evidence"] or "[]")
    except ValueError:
        evidence = []
    if not isinstance(evidence, list) or not evidence or not all(isinstance(i, dict) for i in evidence):
        raise ReviewConflict("关系缺少有效引文，请先在脉络图中修正依据")
    validated, issues = validate_knowledge_contract({
        "main_question": "关系审核", "key_points": [],
        "nodes": [{"id": row["from_node_id"], "label": row["a_label"], "node_type": row["a_type"]},
                  {"id": row["to_node_id"], "label": row["b_label"], "node_type": row["b_type"]}],
        "relations": [{
            "id": relation_id, "from": row["from_node_id"], "to": row["to_node_id"],
            "directed": bool(row["directed"]), "relation_type": row["relation_type"],
            "review_status": "confirmed", "evidence": evidence,
        }],
    }, row["raw_content"] or "")
    relations = validated.get("relations") or []
    checked = relations[0].get("evidence") if relations else None
    if (any(issue.get("severity") == "error" for issue in issues) or not checked
            or len(checked) != len(evidence) or not all(item.get("valid") for item in checked)):
        raise ReviewConflict("关系依据未通过原文校验，请先在脉络图中修正")
    # Normalize unambiguous legacy quotes inside the same transaction. Failure of
    # the version/chunk check below rolls back both evidence and revision triggers.
    conn.execute("UPDATE graph_relations SET evidence = ? WHERE id = ?",
                 (json.dumps(checked, ensure_ascii=False), relation_id))
    if row["source_id"] and not concept_link_repo.list_concept_link_source_evidence(link_id, conn=conn):
        raise ReviewConflict("当前资料版本没有精确匹配的原文依据，无法确认")


def review_link(link_id: str, *, concept_id: str, snapshot_token: str,
                expected_status: str, status: str) -> dict:
    transitions = {"pending": {"confirmed", "rejected"}, "confirmed": {"pending", "rejected"},
                   "rejected": {"pending"}}
    with closing(get_connection()) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        _require_concept(conn, concept_id, snapshot_token)
        edge = conn.execute(
            f"""SELECT relation_id, status FROM ({repo.projected_links_sql(review=True)})
                WHERE id = ? AND (from_concept = ? OR to_concept = ?)""",
            (link_id, concept_id, concept_id),
        ).fetchone()
        if not edge:
            raise GalaxyResourceNotFound(link_id)
        if edge["status"] != expected_status:
            raise repo.SnapshotConflict("review status has changed")
        if status not in transitions.get(expected_status, set()):
            raise ReviewConflict("不支持此状态变更，已拒绝的关系请先恢复待审")
        # A stored id can itself start with gr:. Only the projection resolves ownership.
        if edge["relation_id"] is not None:
            if status == "confirmed":
                _check_document_relation(conn, edge["relation_id"], link_id)
            conn.execute(
                "UPDATE graph_relations SET review_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (status, edge["relation_id"]),
            )
        else:
            conn.execute("UPDATE concept_links SET status = ? WHERE id = ?", (status, link_id))
        return {"id": link_id, "status": status}


def merge_history(concept_id: str, snapshot_token: str, offset: int, limit: int) -> dict:
    with closing(get_connection()) as conn:
        conn.execute("BEGIN")
        _require_concept(conn, concept_id, snapshot_token)
        rows = conn.execute(
            """SELECT id AS merge_id, winner_id, loser_id, state, merged_at, undone_at,
                      json_extract(before_snapshot_json, '$.winner.canonical_label') AS winner_label,
                      json_extract(before_snapshot_json, '$.loser.canonical_label') AS loser_label
               FROM concept_merges WHERE winner_id = ? AND state IN ('applied','undone')
                 AND json_valid(before_snapshot_json) AND after_sha256 IS NOT NULL
               ORDER BY rowid DESC LIMIT ? OFFSET ?""",
            (concept_id, limit + 1, offset),
        ).fetchall()
        return {"items": [dict(row) for row in rows[:limit]], "has_more": len(rows) > limit}
