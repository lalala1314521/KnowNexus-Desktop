"""长期记忆快照（memory_snapshots）数据访问。"""

import json
import uuid
import hashlib
from contextlib import contextmanager

from app.memory.database import get_connection
from app.memory.repos.base import json_list


@contextmanager
def _generated_write(conn=None, *, job: dict | None = None, graph_id: str):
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


def save_memory_snapshot(
    graph_id: str, summary: str, key_points: list[str] | None = None,
) -> str:
    snap_id = uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute(
            "INSERT INTO memory_snapshots (id, graph_id, summary, key_points) VALUES (?, ?, ?, ?)",
            (snap_id, graph_id, summary, json.dumps(key_points or [], ensure_ascii=False)),
        )
        conn.commit()
    finally:
        conn.close()
    return snap_id


def ensure_generated_memory_snapshot(
    graph_id: str,
    summary: str,
    key_points: list[str] | None,
    signature: dict,
    *,
    job: dict | None = None,
    conn=None,
) -> dict:
    """Ensure one generated memory row for a stable input/prompt/model key.

    The signature is hashed into the row ID and is not stored. Callers must
    include their input, prompt/schema version and model identity in it.
    """
    if not isinstance(signature, dict) or not signature:
        raise ValueError("generated memory signature must be a non-empty object")
    try:
        canonical_signature = json.dumps(
            signature,
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
            allow_nan=False,
        )
    except (TypeError, ValueError) as exc:
        raise ValueError("generated memory signature must be stable JSON") from exc
    snapshot_key = hashlib.sha256(
        json.dumps(
            {"graph_id": graph_id, "signature": json.loads(canonical_signature)},
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
            allow_nan=False,
        ).encode("utf-8")
    ).hexdigest()
    snapshot_id = f"generated_{snapshot_key}"
    serialized_points = json.dumps(key_points or [], ensure_ascii=False)
    with _generated_write(conn, job=job, graph_id=graph_id) as tx:
        existing = tx.execute(
            "SELECT id FROM memory_snapshots WHERE id = ?", (snapshot_id,)
        ).fetchone()
        if existing:
            return {"snapshot_id": snapshot_id, "created": False}
        tx.execute(
            """INSERT INTO memory_snapshots (id, graph_id, summary, key_points)
               VALUES (?, ?, ?, ?)""",
            (snapshot_id, graph_id, summary, serialized_points),
        )
        return {"snapshot_id": snapshot_id, "created": True}


def get_memory_snapshots(graph_id: str | None = None, limit: int = 20) -> list[dict]:
    conn = get_connection()
    try:
        if graph_id:
            rows = conn.execute(
                "SELECT * FROM memory_snapshots WHERE graph_id = ? ORDER BY created_at DESC LIMIT ?",
                (graph_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM memory_snapshots ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
    finally:
        conn.close()
    results = []
    for r in rows:
        data = dict(r)
        data["key_points"] = json_list(data.get("key_points"))
        results.append(data)
    return results


def search_memories(
    query: str,
    limit: int = 10,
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
            """SELECT m.* FROM memory_snapshots m
               JOIN knowledge_graphs g ON g.id = m.graph_id
               WHERE (m.summary LIKE ? OR m.key_points LIKE ?) AND """ + scope_predicate + """
               ORDER BY m.created_at DESC LIMIT ?""",
            params,
        ).fetchall()
    finally:
        conn.close()
    results = []
    for r in rows:
        data = dict(r)
        data["key_points"] = json_list(data.get("key_points"))
        results.append(data)
    return results
