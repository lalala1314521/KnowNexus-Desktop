"""Same-transaction fencing for writes to a generated graph's core."""

from __future__ import annotations

import sqlite3
from typing import Any


def _active_job(job: dict[str, Any] | None) -> dict[str, Any] | None:
    if job is not None:
        return job
    from app.services.jobs import current_job

    return current_job()


def assert_generation_core_write(
    conn: sqlite3.Connection,
    graph_id: str | None = None,
    parent_graph_id: str | None = None,
    job: dict[str, Any] | None = None,
    *, user_edit: bool = False,
) -> None:
    """Fence one core write using the transaction that will perform it.

    Ordinary and in-memory generation calls remain compatible. Persisted graph
    generation calls must still own the active ``generate`` attempt and may
    write only before a complete core receipt exists.
    """
    if not conn.in_transaction:
        raise ValueError("generation core writes require an active caller transaction")

    # A purge may have committed while a worker was preparing chapter text or vectors.
    # Distinguish a detached source replica from a legitimate standalone legacy board.
    board = parent_graph_id or graph_id
    if board and conn.execute(
        """SELECT 1 FROM knowledge_graphs g LEFT JOIN source_documents d ON d.id = g.source_id
           WHERE g.id = ? AND (g.deleted_at IS NOT NULL OR
                 (? = 0 AND (g.source_detached_at IS NOT NULL OR d.deleted_at IS NOT NULL)))""",
        (board, int(user_edit)),
    ).fetchone():
        raise ValueError("白板或来源资料已删除，拒绝写入")

    target = _active_job(job)
    if not isinstance(target, dict) or target.get("_persisted") is not True:
        return

    from app.memory.repos.generation_phase_repo import (
        JobOwnerError,
        assert_job_owner,
    )

    job_id = str(target.get("id") or "")
    attempt = target.get("attempt")
    if not job_id or type(attempt) is not int or attempt < 1:
        raise JobOwnerError("persisted generation job identity is incomplete")

    if parent_graph_id is not None:
        root_graph_id = assert_job_owner(
            conn, target, graph_id=str(parent_graph_id), require_core=False,
        )
        if root_graph_id != str(parent_graph_id):
            raise JobOwnerError("generated child graph must use the mapped root as its parent")
    elif graph_id is not None:
        assert_job_owner(conn, target, graph_id=str(graph_id), require_core=False)
    else:
        # Root creation and generated-source creation happen before a root
        # mapping exists; ownership is still checked on this same transaction.
        assert_job_owner(conn, target, require_core=False)

    row = conn.execute(
        """SELECT j.kind, j.save_completed, j.persisted_graph_id,
                  m.graph_id AS mapped_graph_id, m.attempt AS mapped_attempt,
                  m.owner_token AS mapped_owner, a.mode
           FROM generation_jobs j
           LEFT JOIN generation_job_graphs m ON m.job_id = j.job_id
           LEFT JOIN generation_job_attempts a
             ON a.job_id = j.job_id AND a.attempt = j.attempt
           WHERE j.job_id = ? AND j.attempt = ?""",
        (job_id, attempt),
    ).fetchone()
    if row is None or str(row["kind"]) != "graph_generation" or str(row["mode"] or "") != "generate":
        raise JobOwnerError("core writes require the current graph-generation attempt")
    if bool(row["save_completed"]):
        raise JobOwnerError("complete core facts already exist; further core writes are fenced")
    if conn.execute(
        "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
        (job_id,),
    ).fetchone():
        raise JobOwnerError("a core fact already exists; further core writes are fenced")

    mapped_graph_id = str(row["mapped_graph_id"] or "")
    if mapped_graph_id:
        if (
            int(row["mapped_attempt"] or 0) != attempt
            or str(row["mapped_owner"] or "") != str(target.get("_owner_token") or "")
            or str(row["persisted_graph_id"] or "") != mapped_graph_id
        ):
            raise JobOwnerError("immutable graph mapping is not owned by this generation attempt")
    elif row["persisted_graph_id"]:
        raise JobOwnerError("persisted graph id has no immutable root mapping")

    if parent_graph_id is not None and mapped_graph_id != str(parent_graph_id):
        raise JobOwnerError("generated child parent is not the immutable mapped root")
    if graph_id is not None and not mapped_graph_id:
        raise JobOwnerError("graph core write requires an immutable root mapping")

