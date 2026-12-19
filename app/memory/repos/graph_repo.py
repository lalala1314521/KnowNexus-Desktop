"""知识脉络图 / 节点 / 跨脉络链接 的数据访问。"""

import json
import os
import time
import uuid
from contextlib import contextmanager

from app.memory.database import (
    delete_workspace_fts,
    get_connection,
    upsert_workspace_fts,
)
from app.memory.repos.base import json_list


@contextmanager
def _generated_graph_write(
    conn=None, *, job: dict | None = None, graph_id: str | None = None,
):
    active_job = job
    if active_job is None:
        from app.services.jobs import current_job

        candidate = current_job()
        if isinstance(candidate, dict) and candidate.get("_persisted") is True:
            active_job = candidate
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


def create_graph(
    title: str,
    description: str = "",
    graph_type: str = "auto",
    mermaid_code: str = "",
    markdown_outline: str = "",
    raw_content: str = "",
    source_type: str = "",
    source_name: str = "",
    source_id: str | None = None,
    source_version_id: str | None = None,
    tags: list[str] | None = None,
    parent_graph_id: str | None = None,
    generation_job_id: str | None = None,
    owner_token: str | None = None,
) -> str:
    attempt = None
    database_path = None
    from app.config import config
    from app.services.jobs import current_job

    active_job = current_job()
    if active_job and active_job.get("_persisted"):
        active_path = str(active_job.get("_database_path") or "")
        if not active_path or os.path.abspath(active_path) != os.path.abspath(str(config.DATABASE_PATH)):
            raise RuntimeError("当前任务的DATABASE_PATH已变化，已拒绝跨库写入")
        database_path = active_path
        if generation_job_id is None and owner_token is None and parent_graph_id is None:
            # Root creation is associated from the trusted worker context, so
            # both graph-generation and graph-tool entry points share this fence.
            generation_job_id = str(active_job.get("id") or "")
            owner_token = str(active_job.get("_owner_token") or "")
    if generation_job_id is not None or owner_token is not None:
        if not generation_job_id or not owner_token:
            raise ValueError("generation_job_id和owner_token必须同时提供")
        trusted_job = active_job
        if (
            not trusted_job
            or not trusted_job.get("_persisted")
            or str(trusted_job.get("id")) != str(generation_job_id)
            or str(trusted_job.get("_owner_token")) != str(owner_token)
        ):
            raise RuntimeError("图创建任务身份不匹配，已拒绝写入")
        database_path = str(trusted_job.get("_database_path") or "")
        if not database_path or os.path.abspath(database_path) != os.path.abspath(str(config.DATABASE_PATH)):
            raise RuntimeError("图创建任务的DATABASE_PATH已变化，已拒绝跨库写入")
        attempt = int(trusted_job.get("attempt") or 0)
        if attempt < 1:
            raise RuntimeError("图创建任务attempt无效")
        active_runtime_id = str(trusted_job.get("_runtime_id") or "")
        if not active_runtime_id:
            raise RuntimeError("图创建任务runtime身份缺失")

    graph_id = uuid.uuid4().hex[:12]
    conn = get_connection(database_path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        from app.memory.repos.generation_write_guard import assert_generation_core_write

        assert_generation_core_write(
            conn,
            parent_graph_id=parent_graph_id,
            job=active_job,
        )
        if generation_job_id is not None:
            now = time.time()
            eligible = conn.execute(
                """SELECT 1 FROM generation_jobs
                   WHERE job_id = ? AND status = 'running' AND attempt = ?
                     AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?
                     AND commit_started = 1 AND cancel_requested = 0""",
                (generation_job_id, attempt, owner_token, active_runtime_id, now),
            ).fetchone()
            if not eligible:
                raise RuntimeError("任务租约、提交阶段或取消状态已变化，已拒绝创建脉络")
            mapped = conn.execute(
                "SELECT graph_id, attempt, owner_token FROM generation_job_graphs WHERE job_id = ?",
                (generation_job_id,),
            ).fetchone()
            if mapped:
                if int(mapped["attempt"]) == attempt and str(mapped["owner_token"]) == owner_token:
                    conn.rollback()
                    if active_job is not None:
                        active_job["persisted_graph_id"] = str(mapped["graph_id"])
                    return str(mapped["graph_id"])
                raise RuntimeError("此任务已有其他执行者提交的脉络，旧attempt不能覆盖")
            unassociated = conn.execute(
                """SELECT 1 FROM generation_jobs
                   WHERE job_id = ? AND status = 'running' AND attempt = ?
                     AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?
                     AND commit_started = 1 AND cancel_requested = 0
                     AND persisted_graph_id IS NULL""",
                (generation_job_id, attempt, owner_token, active_runtime_id, now),
            ).fetchone()
            if not unassociated:
                raise RuntimeError("任务租约、提交阶段或取消状态已变化，已拒绝创建脉络")
        conn.execute(
            """INSERT INTO knowledge_graphs (id, title, description, graph_type,
               mermaid_code, markdown_outline, raw_content, source_type, source_name,
               source_id, source_version_id, tags, parent_graph_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (graph_id, title, description, graph_type,
             mermaid_code, markdown_outline, raw_content, source_type, source_name,
             source_id, source_version_id, json.dumps(tags or [], ensure_ascii=False), parent_graph_id),
        )
        if generation_job_id is not None:
            now = time.time()
            conn.execute(
                """INSERT INTO generation_job_graphs (job_id, graph_id, attempt, owner_token, created_at)
                   VALUES (?, ?, ?, ?, ?)""",
                (generation_job_id, graph_id, attempt, owner_token, now),
            )
            updated = conn.execute(
                """UPDATE generation_jobs SET persisted_graph_id = ?, stage = '脉络已保存',
                       progress = MAX(progress, 90), updated_at = ?,
                       lease_expires_at = MAX(COALESCE(lease_expires_at, 0), ?)
                   WHERE job_id = ? AND status = 'running' AND attempt = ?
                     AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?
                     AND commit_started = 1 AND cancel_requested = 0
                     AND persisted_graph_id IS NULL""",
                (
                    graph_id,
                    now,
                    now + 60.0,
                    generation_job_id,
                    attempt,
                    owner_token,
                    active_runtime_id,
                    now,
                ),
            ).rowcount
            if updated != 1:
                raise RuntimeError("任务fencing检查失败，已回滚图和任务映射")
        upsert_workspace_fts(conn, "graph", graph_id, title, "")
        conn.commit()
        if generation_job_id is not None and active_job is not None:
            active_job["persisted_graph_id"] = graph_id
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return graph_id


def get_graph(graph_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT g.*, NOT EXISTS (SELECT 1 FROM galaxy_current_graphs cg WHERE cg.id = g.id)
                      AS excluded_from_galaxy
               FROM knowledge_graphs g WHERE g.id = ?""", (graph_id,)
        ).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    data = dict(row)
    data["excluded_from_galaxy"] = bool(data["excluded_from_galaxy"])
    data["tags"] = json_list(data.get("tags"))
    return data


def find_graph_by_source_version(
    source_id: str, source_version_id: str, source_type: str = ""
) -> dict | None:
    """按稳定来源版本身份查图；用于让同一 Vault 版本重复导入保持幂等。"""
    conn = get_connection()
    try:
        if source_type:
            row = conn.execute(
                "SELECT * FROM knowledge_graphs WHERE source_id = ? AND source_version_id = ? "
                "AND source_type = ? ORDER BY created_at, id LIMIT 1",
                (source_id, source_version_id, source_type),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT * FROM knowledge_graphs WHERE source_id = ? AND source_version_id = ? "
                "ORDER BY created_at, id LIMIT 1",
                (source_id, source_version_id),
            ).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    data = dict(row)
    data["tags"] = json_list(data.get("tags"))
    return data


def update_graph(graph_id: str, **kwargs) -> bool:
    allowed = {"title", "description", "graph_type", "mermaid_code",
               "markdown_outline", "raw_content", "source_type", "source_name",
               "source_id", "source_version_id", "tags", "parent_graph_id"}
    updates = {k: v for k, v in kwargs.items() if k in allowed}
    if not updates:
        return False
    from datetime import datetime
    updates["updated_at"] = datetime.now().isoformat()
    if "tags" in updates and isinstance(updates["tags"], list):
        updates["tags"] = json.dumps(updates["tags"], ensure_ascii=False)
    set_clause = ", ".join(f"{k} = ?" for k in updates)
    conn = get_connection()
    try:
        conn.execute(
            f"UPDATE knowledge_graphs SET {set_clause} WHERE id = ?",
            (*updates.values(), graph_id),
        )
        row = conn.execute(
            "SELECT title, archived_at FROM knowledge_graphs WHERE id = ?",
            (graph_id,),
        ).fetchone()
        if row is not None:
            if row["archived_at"] is None:
                upsert_workspace_fts(conn, "graph", graph_id, row["title"], "")
            else:
                delete_workspace_fts(conn, "graph", graph_id)
        conn.commit()
    finally:
        conn.close()
    return True


def search_graphs(
    query: str = "", limit: int = 20, include_archived: bool = False,
    source_version_ids: list[str] | None = None,
    source_scope_id: str | None = None,
) -> list[dict]:
    if source_version_ids is not None and source_scope_id is not None:
        raise ValueError("explicit source versions and a frozen scope token are mutually exclusive")
    if source_version_ids is not None and not source_version_ids:
        return []
    from app.memory.repos.source_scope_repo import scope_sql

    conn = get_connection()
    try:
        clauses: list[str] = []
        params: list[object] = []
        if query:
            clauses.append("(title LIKE ? OR description LIKE ? OR tags LIKE ? OR markdown_outline LIKE ? OR mermaid_code LIKE ? OR raw_content LIKE ?)")
            params.extend([f"%{query}%"] * 6)
        if not include_archived:
            clauses.append("g.archived_at IS NULL")
        scope_predicate, scope_params = scope_sql(
            conn,
            source_version_ids=source_version_ids,
            source_scope_id=source_scope_id,
            version_expr="g.source_version_id",
            source_expr="g.source_id",
            default_latest=False,
        )
        clauses.append(scope_predicate)
        params.extend(scope_params)
        where = f" WHERE {' AND '.join(clauses)}" if clauses else ""
        params.append(limit)
        rows = conn.execute(
            f"SELECT g.* FROM knowledge_graphs g{where} ORDER BY g.updated_at DESC LIMIT ?",
            params,
        ).fetchall()
    finally:
        conn.close()
    results = []
    for r in rows:
        data = dict(r)
        data["tags"] = json_list(data.get("tags"))
        results.append(data)
    return results


def iter_link_mentions(graph_id: str):
    """Scan current aligned mentions only. Do not load node bodies or graph JSON."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            """SELECT n.id, n.label, n.concept_id, n.graph_id, g.title
               FROM galaxy_current_graphs g
               JOIN graph_nodes n ON n.graph_id = g.id
               WHERE g.id != ? AND n.concept_id IS NOT NULL AND n.concept_id != ''
                 AND n.label != ''
               ORDER BY g.updated_at DESC, g.id, n.id""",
            (graph_id,),
        )
        for row in cursor:
            yield dict(row)
    finally:
        conn.close()


def list_graphs(limit: int = 50, include_archived: bool = False) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, title, description, graph_type, source_type,
               source_name, source_id, source_version_id, tags, archived_at,
               created_at, updated_at,
               NOT EXISTS (SELECT 1 FROM galaxy_current_graphs cg WHERE cg.id = knowledge_graphs.id)
                   AS excluded_from_galaxy
               FROM knowledge_graphs""" + ("" if include_archived else " WHERE archived_at IS NULL") + " ORDER BY updated_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    finally:
        conn.close()
    results = []
    for r in rows:
        data = dict(r)
        data["excluded_from_galaxy"] = bool(data["excluded_from_galaxy"])
        data["tags"] = json_list(data.get("tags"))
        results.append(data)
    return results


def archive_graph(graph_id: str) -> bool:
    """Hide a graph from ordinary lists while retaining every linked record."""
    from datetime import datetime

    archived_at = datetime.now().isoformat()
    conn = get_connection()
    try:
        cursor = conn.execute(
            "UPDATE knowledge_graphs SET archived_at = ?, updated_at = ? WHERE id = ?",
            (archived_at, archived_at, graph_id),
        )
        if cursor.rowcount > 0:
            delete_workspace_fts(conn, "graph", graph_id)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def restore_graph(graph_id: str) -> bool:
    """Make an archived graph visible again without changing its content."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "UPDATE knowledge_graphs SET archived_at = NULL, updated_at = updated_at WHERE id = ?",
            (graph_id,),
        )
        if cursor.rowcount > 0:
            restored = conn.execute(
                "SELECT title FROM knowledge_graphs WHERE id = ? AND archived_at IS NULL",
                (graph_id,),
            ).fetchone()
            if restored is not None:
                upsert_workspace_fts(conn, "graph", graph_id, restored["title"], "")
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def list_archived_graphs(*, limit: int = 200) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, title, description, source_name, archived_at, updated_at
               FROM knowledge_graphs
               WHERE archived_at IS NOT NULL
               ORDER BY archived_at DESC, id DESC
               LIMIT ?""",
            (int(limit),),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def restore_archived_graph(graph_id: str) -> bool:
    """Restore only if currently archived (used by /trash restore)."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "UPDATE knowledge_graphs SET archived_at = NULL WHERE id = ? AND archived_at IS NOT NULL",
            (graph_id,),
        )
        if cursor.rowcount > 0:
            restored = conn.execute(
                "SELECT title FROM knowledge_graphs WHERE id = ? AND archived_at IS NULL",
                (graph_id,),
            ).fetchone()
            if restored is not None:
                upsert_workspace_fts(conn, "graph", graph_id, restored["title"], "")
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def _cleanup_orphaned_concepts_for_graph(conn, graph_id: str, affected_concept_ids: list[str]) -> None:
    """删除白板后同步更新或清理已无任何节点引用的孤立概念，避免星图残留幽灵节点。"""
    for cid in affected_concept_ids:
        row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM graph_nodes WHERE concept_id = ?",
            (cid,),
        ).fetchone()
        remaining = int(row["cnt"]) if row else 0
        if remaining <= 0:
            conn.execute("DELETE FROM concepts WHERE id = ?", (cid,))
        else:
            conn.execute(
                "UPDATE concepts SET mention_count = ? WHERE id = ?",
                (remaining, cid),
            )


def _collect_graph_concept_ids(conn, graph_id: str) -> list[str]:
    rows = conn.execute(
        "SELECT DISTINCT concept_id FROM graph_nodes WHERE graph_id = ? AND concept_id IS NOT NULL",
        (graph_id,),
    ).fetchall()
    return [str(r["concept_id"]) for r in rows if r["concept_id"]]


def purge_archived_graph(graph_id: str) -> bool:
    """Permanently delete an archived knowledge graph and its board overlay."""
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT id FROM knowledge_graphs WHERE id = ? AND archived_at IS NOT NULL",
            (graph_id,),
        ).fetchone()
        if not row:
            return False
        affected_concepts = _collect_graph_concept_ids(conn, graph_id)
        conn.execute("DELETE FROM board_overlays WHERE graph_id = ?", (graph_id,))
        conn.execute(
            "DELETE FROM space_items WHERE item_type = 'graph' AND item_id = ?",
            (graph_id,),
        )
        conn.execute(
            "DELETE FROM note_links WHERE (from_type = 'graph' AND from_id = ?) OR (to_type = 'graph' AND to_id = ?)",
            (graph_id, graph_id),
        )
        cursor = conn.execute(
            "DELETE FROM knowledge_graphs WHERE id = ? AND archived_at IS NOT NULL",
            (graph_id,),
        )
        delete_workspace_fts(conn, "graph", graph_id)
        _cleanup_orphaned_concepts_for_graph(conn, graph_id, affected_concepts)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def purge_expired_archived_graphs(cutoff_iso: str) -> int:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id FROM knowledge_graphs
               WHERE archived_at IS NOT NULL
                 AND REPLACE(SUBSTR(archived_at, 1, 19), 'T', ' ') < ?""",
            (cutoff_iso,),
        ).fetchall()
        ids = [str(row["id"]) for row in rows]
        for gid in ids:
            affected_concepts = _collect_graph_concept_ids(conn, gid)
            conn.execute("DELETE FROM board_overlays WHERE graph_id = ?", (gid,))
            conn.execute(
                "DELETE FROM space_items WHERE item_type = 'graph' AND item_id = ?",
                (gid,),
            )
            conn.execute(
                "DELETE FROM note_links WHERE (from_type = 'graph' AND from_id = ?) OR (to_type = 'graph' AND to_id = ?)",
                (gid, gid),
            )
            conn.execute(
                "DELETE FROM knowledge_graphs WHERE id = ? AND archived_at IS NOT NULL",
                (gid,),
            )
            delete_workspace_fts(conn, "graph", gid)
            _cleanup_orphaned_concepts_for_graph(conn, gid, affected_concepts)
        conn.commit()
        return len(ids)
    finally:
        conn.close()


def delete_graph(graph_id: str) -> bool:
    conn = get_connection()
    try:
        affected_concepts = _collect_graph_concept_ids(conn, graph_id)
        conn.execute("DELETE FROM board_overlays WHERE graph_id = ?", (graph_id,))
        conn.execute(
            "DELETE FROM space_items WHERE item_type = 'graph' AND item_id = ?",
            (graph_id,),
        )
        conn.execute(
            "DELETE FROM note_links WHERE (from_type = 'graph' AND from_id = ?) OR (to_type = 'graph' AND to_id = ?)",
            (graph_id, graph_id),
        )
        cursor = conn.execute("DELETE FROM knowledge_graphs WHERE id = ?", (graph_id,))
        delete_workspace_fts(conn, "graph", graph_id)
        _cleanup_orphaned_concepts_for_graph(conn, graph_id, affected_concepts)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def add_node(
    graph_id: str, label: str,
    parent_id: str | None = None, note: str = "",
    related_nodes: list[str] | None = None,
    order_index: int = 0, created_by: str = "agent",
    node_id: str | None = None,
    node_type: str = "concept",
    relation_type: str = "related",
    relation_status: str = "pending",
    evidence: str = "",
) -> str:
    node_id = node_id or uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        from app.memory.repos.generation_write_guard import assert_generation_core_write

        assert_generation_core_write(conn, graph_id=graph_id)
        conn.execute(
            """INSERT INTO graph_nodes (id, graph_id, parent_id, label, note,
               node_type, relation_type, relation_status, evidence, related_nodes, order_index, created_by)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (node_id, graph_id, parent_id, label, note, node_type,
             relation_type, relation_status, evidence,
             json.dumps(related_nodes or [], ensure_ascii=False),
             order_index, created_by),
        )
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
    return node_id


def get_nodes(graph_id: str) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT n.*, c.canonical_label AS concept_label,
                      c.mention_count AS concept_mention_count
               FROM graph_nodes n
               LEFT JOIN concepts c ON c.id = n.concept_id
               WHERE n.graph_id = ?
               ORDER BY n.order_index""",
            (graph_id,),
        ).fetchall()
    finally:
        conn.close()
    results = []
    for r in rows:
        data = dict(r)
        data["related_nodes"] = json_list(data.get("related_nodes"))
        results.append(data)
    return results


def get_outline(graph_id: str) -> list[dict]:
    """构建节点大纲树（id / label / note / children / related_nodes）。"""
    nodes = get_nodes(graph_id)
    by_id = {node["id"]: node for node in nodes}
    roots: list[dict] = []

    def build(node: dict) -> dict:
        children = [
            build(child)
            for child in nodes
            if child.get("parent_id") == node["id"]
        ]
        return {
            "id": node["id"],
            "label": node["label"],
            "note": node.get("note") or "",
            "related_nodes": node.get("related_nodes") or [],
            "children": children,
        }

    for node in nodes:
        parent = node.get("parent_id")
        if not parent or parent not in by_id:
            roots.append(build(node))
    return roots


def update_node(node_id: str, **kwargs) -> bool:
    allowed = {
        "label", "note", "node_type", "parent_id", "related_nodes", "order_index",
        "concept_id", "relation_type", "relation_status", "evidence",
    }
    updates = {k: v for k, v in kwargs.items() if k in allowed}
    if not updates:
        return False
    if "related_nodes" in updates and isinstance(updates["related_nodes"], list):
        updates["related_nodes"] = json.dumps(updates["related_nodes"], ensure_ascii=False)
    set_clause = ", ".join(f"{k} = ?" for k in updates)
    conn = get_connection()
    try:
        conn.execute(
            f"UPDATE graph_nodes SET {set_clause} WHERE id = ?",
            (*updates.values(), node_id),
        )
        conn.commit()
    finally:
        conn.close()
    return True


def add_graph_relation(
    graph_id: str,
    from_node_id: str,
    to_node_id: str,
    relation_type: str,
    directed: bool,
    evidence: list[dict] | None = None,
    review_status: str = "pending",
    relation_id: str | None = None,
) -> str:
    relation_id = relation_id or uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO graph_relations
               (id, graph_id, from_node_id, to_node_id, relation_type, directed,
                review_status, evidence)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(graph_id, from_node_id, to_node_id, relation_type, directed)
               DO NOTHING""",
            (relation_id, graph_id, from_node_id, to_node_id, relation_type,
             int(directed), review_status, json.dumps(evidence or [], ensure_ascii=False)),
        )
        conn.commit()
        row = conn.execute(
            """SELECT id FROM graph_relations WHERE graph_id = ? AND from_node_id = ?
               AND to_node_id = ? AND relation_type = ? AND directed = ?""",
            (graph_id, from_node_id, to_node_id, relation_type, int(directed)),
        ).fetchone()
        return row["id"] if row else relation_id
    finally:
        conn.close()


def save_graph_structure(
    graph_id: str,
    nodes: list[dict],
    relations: list[dict],
    contract: dict,
) -> None:
    """Persist a new graph's nodes, explicit relations and contract atomically."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        from app.memory.repos.generation_write_guard import assert_generation_core_write

        assert_generation_core_write(conn, graph_id=graph_id)
        for node in nodes:
            conn.execute(
                """INSERT INTO graph_nodes
                   (id, graph_id, parent_id, label, note, node_type, relation_type,
                    relation_status, evidence, related_nodes, order_index, created_by)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    node["id"], graph_id, node.get("parent_id"), node["label"],
                    node.get("note", ""), node.get("node_type", "concept"),
                    node.get("relation_type", "related"), node.get("relation_status", "pending"),
                    node.get("evidence", ""),
                    json.dumps(node.get("related_nodes", []), ensure_ascii=False),
                    int(node.get("order_index", 0)), node.get("created_by", "agent"),
                ),
            )
        for relation in relations:
            conn.execute(
                """INSERT INTO graph_relations
                   (id, graph_id, from_node_id, to_node_id, relation_type, directed,
                    review_status, evidence)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    relation.get("id") or uuid.uuid4().hex[:12], graph_id,
                    relation["from_node_id"], relation["to_node_id"],
                    relation["relation_type"], int(bool(relation.get("directed", True))),
                    relation.get("review_status", "pending"),
                    json.dumps(relation.get("evidence", []), ensure_ascii=False),
                ),
            )
        conn.execute(
            """INSERT INTO graph_content_contracts
               (graph_id, schema_version, main_question, key_points, sources,
                quality_issues, review_status)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                graph_id, contract.get("schema_version", "knowledge-contract/v1"),
                contract.get("main_question", ""),
                json.dumps(contract.get("key_points", []), ensure_ascii=False),
                json.dumps(contract.get("sources", []), ensure_ascii=False),
                json.dumps(contract.get("quality_issues", []), ensure_ascii=False),
                contract.get("review_status", "pending"),
            ),
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_graph_relation(relation_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM graph_relations WHERE id = ?", (relation_id,)).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    result = dict(row)
    result["directed"] = bool(result.get("directed"))
    result["evidence"] = json_list(result.get("evidence"))
    return result


def list_graph_relations(graph_id: str) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT * FROM graph_relations WHERE graph_id = ? ORDER BY created_at, id",
            (graph_id,),
        ).fetchall()
    finally:
        conn.close()
    results = []
    for row in rows:
        item = dict(row)
        item["directed"] = bool(item.get("directed"))
        item["evidence"] = json_list(item.get("evidence"))
        results.append(item)
    return results


def save_graph_relation_audit(
    graph_id: str,
    run_id: str,
    reviews: list[dict],
    *,
    model: str,
    prompt_sha256: str,
    source_sha256: str,
) -> dict[str, dict]:
    """Persist a complete advisory audit run without changing relation status."""
    relation_ids = [str(item.get("candidate_id") or "") for item in reviews]
    if not relation_ids or any(not item for item in relation_ids) or len(set(relation_ids)) != len(relation_ids):
        raise ValueError("关系审核记录必须覆盖至少一条且不重复的稳定关系身份")
    if any(item.get("decision") not in {"accept", "reject"} or not str(item.get("reason") or "").strip() for item in reviews):
        raise ValueError("关系审核记录缺少有效决定或理由")

    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        stored_ids = {
            row["id"]
            for row in conn.execute(
                "SELECT id FROM graph_relations WHERE graph_id = ?", (graph_id,)
            ).fetchall()
        }
        if set(relation_ids) != stored_ids:
            raise ValueError("关系审核结果与当前图谱候选集合不一致")
        for item in reviews:
            conn.execute(
                """INSERT INTO graph_relation_audits
                   (id, run_id, graph_id, relation_id, decision, reason, model,
                    prompt_sha256, source_sha256)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    uuid.uuid4().hex[:16], run_id, graph_id,
                    str(item["candidate_id"]), item["decision"], str(item["reason"]).strip(),
                    model, prompt_sha256, source_sha256,
                ),
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return list_graph_relation_audits(graph_id)


def list_graph_relation_audits(graph_id: str) -> dict[str, dict]:
    """Return the latest persisted advisory result for each graph relation."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT audit.relation_id, audit.run_id, audit.decision, audit.reason,
                      audit.model, audit.prompt_sha256, audit.source_sha256, audit.created_at
               FROM graph_relation_audits AS audit
               JOIN (
                   SELECT relation_id, MAX(rowid) AS latest_rowid
                   FROM graph_relation_audits
                   WHERE graph_id = ?
                   GROUP BY relation_id
               ) AS latest ON latest.latest_rowid = audit.rowid
               ORDER BY audit.rowid""",
            (graph_id,),
        ).fetchall()
    finally:
        conn.close()
    return {row["relation_id"]: dict(row) for row in rows}


def update_graph_relation(relation_id: str, **kwargs) -> bool:
    allowed = {"review_status", "review_note", "evidence"}
    updates = {key: value for key, value in kwargs.items() if key in allowed}
    if not updates:
        return False
    if "evidence" in updates:
        updates["evidence"] = json.dumps(updates["evidence"], ensure_ascii=False)
    assignments = ", ".join(f"{key} = ?" for key in updates)
    conn = get_connection()
    try:
        cursor = conn.execute(
            f"UPDATE graph_relations SET {assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (*updates.values(), relation_id),
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def save_graph_content_contract(graph_id: str, contract: dict) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO graph_content_contracts
               (graph_id, schema_version, main_question, key_points, sources,
                quality_issues, review_status)
               VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(graph_id) DO UPDATE SET
                 schema_version = excluded.schema_version,
                 main_question = excluded.main_question,
                 key_points = excluded.key_points,
                 sources = excluded.sources,
                 quality_issues = excluded.quality_issues,
                 review_status = excluded.review_status,
                 updated_at = CURRENT_TIMESTAMP""",
            (
                graph_id,
                contract.get("schema_version", "knowledge-contract/v1"),
                contract.get("main_question", ""),
                json.dumps(contract.get("key_points", []), ensure_ascii=False),
                json.dumps(contract.get("sources", []), ensure_ascii=False),
                json.dumps(contract.get("quality_issues", []), ensure_ascii=False),
                contract.get("review_status", "pending"),
            ),
        )
        conn.commit()
    finally:
        conn.close()


def get_graph_content_contract(graph_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT * FROM graph_content_contracts WHERE graph_id = ?", (graph_id,)
        ).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    result = dict(row)
    for key in ("key_points", "sources", "quality_issues"):
        result[key] = json_list(result.get(key))
    return result


def delete_node(node_id: str) -> bool:
    conn = get_connection()
    try:
        conn.execute("DELETE FROM graph_nodes WHERE id = ?", (node_id,))
        conn.commit()
    finally:
        conn.close()
    return True


def search_nodes(
    query: str,
    limit: int = 30,
    source_version_ids: list[str] | None = None,
    source_scope_id: str | None = None,
) -> list[dict]:
    if source_version_ids is not None and source_scope_id is not None:
        raise ValueError("explicit source versions and a frozen scope token are mutually exclusive")
    if source_version_ids is not None and not source_version_ids:
        return []
    from app.memory.repos.source_scope_repo import scope_sql

    conn = get_connection()
    try:
        params: list[object] = [f"%{query}%", f"%{query}%"]
        scope_predicate, scope_params = scope_sql(
            conn,
            source_version_ids=source_version_ids,
            source_scope_id=source_scope_id,
            version_expr="g.source_version_id",
            source_expr="g.source_id",
            default_latest=False,
        )
        params.extend(scope_params)
        params.append(limit)
        rows = conn.execute(
            """SELECT n.*, g.title AS graph_title,
                      g.source_id AS source_id, g.source_version_id AS source_version_id
               FROM graph_nodes n
               JOIN knowledge_graphs g ON g.id = n.graph_id
               WHERE (n.label LIKE ? OR n.note LIKE ?) AND """ + scope_predicate + """
               ORDER BY n.created_at DESC LIMIT ?""",
            params,
        ).fetchall()
    finally:
        conn.close()
    results = []
    for r in rows:
        data = dict(r)
        data["related_nodes"] = json_list(data.get("related_nodes"))
        results.append(data)
    return results


def create_link(
    from_graph_id: str,
    from_node_id: str,
    to_graph_id: str,
    to_node_id: str,
    relation_type: str = "related",
    note: str = "",
) -> str:
    link_id = uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO graph_links
               (id, from_graph_id, from_node_id, to_graph_id, to_node_id,
                relation_type, note)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (link_id, from_graph_id, from_node_id, to_graph_id, to_node_id,
             relation_type, note),
        )
        conn.commit()
    finally:
        conn.close()
    return link_id


def ensure_generated_graph_link(
    from_graph_id: str,
    from_node_id: str,
    to_graph_id: str,
    to_node_id: str,
    relation_type: str = "related",
    note: str = "",
    *,
    expected_from_label: str | None = None,
    expected_to_label: str | None = None,
    expected_to_graph_title: str | None = None,
    job: dict | None = None,
    conn=None,
) -> dict:
    """Atomically ensure a generated cross-graph candidate link.

    Existing rows retain their original note and ID. This helper deliberately
    does not promote a candidate or add a global uniqueness migration.
    """
    if from_graph_id == to_graph_id:
        raise ValueError("generated graph links must connect different graphs")
    with _generated_graph_write(conn, job=job, graph_id=from_graph_id) as tx:
        from_node = tx.execute(
            "SELECT label FROM graph_nodes WHERE id = ? AND graph_id = ?",
            (from_node_id, from_graph_id),
        ).fetchone()
        to_node = tx.execute(
            """SELECT n.label, g.title FROM graph_nodes n
               JOIN knowledge_graphs g ON g.id = n.graph_id
               WHERE n.id = ? AND n.graph_id = ?""",
            (to_node_id, to_graph_id),
        ).fetchone()
        if from_node is None or to_node is None:
            raise ValueError("generated graph link endpoint moved or was deleted")
        if (
            expected_from_label is not None
            and from_node["label"] != expected_from_label
        ) or (
            expected_to_label is not None
            and to_node["label"] != expected_to_label
        ) or (
            expected_to_graph_title is not None
            and to_node["title"] != expected_to_graph_title
        ):
            raise ValueError("generated graph link endpoint changed after candidate selection")
        existing = tx.execute(
            """SELECT id FROM graph_links
               WHERE from_graph_id = ? AND from_node_id = ?
                 AND to_graph_id = ? AND to_node_id = ? AND relation_type = ?
               ORDER BY created_at, id LIMIT 1""",
            (from_graph_id, from_node_id, to_graph_id, to_node_id, relation_type),
        ).fetchone()
        if existing:
            return {"link_id": existing["id"], "created": False}
        link_id = uuid.uuid4().hex[:12]
        tx.execute(
            """INSERT INTO graph_links
               (id, from_graph_id, from_node_id, to_graph_id, to_node_id,
                relation_type, note)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (link_id, from_graph_id, from_node_id, to_graph_id, to_node_id,
             relation_type, note),
        )
        return {"link_id": link_id, "created": True}


def list_links(graph_id: str | None = None) -> list[dict]:
    conn = get_connection()
    try:
        if graph_id:
            rows = conn.execute(
                """SELECT * FROM graph_links
                   WHERE from_graph_id = ? OR to_graph_id = ?
                   ORDER BY created_at DESC""",
                (graph_id, graph_id),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM graph_links ORDER BY created_at DESC"
            ).fetchall()
    finally:
        conn.close()
    return [dict(r) for r in rows]


def delete_link(link_id: str) -> bool:
    conn = get_connection()
    try:
        conn.execute("DELETE FROM graph_links WHERE id = ?", (link_id,))
        conn.commit()
    finally:
        conn.close()
    return True
