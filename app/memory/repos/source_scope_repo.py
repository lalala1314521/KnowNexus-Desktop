"""Frozen, version-bound source scopes used by BookAsk and retrieval repos."""

from __future__ import annotations

import hashlib
import json
import sqlite3
import uuid
from typing import Any

from app.memory.database import get_connection
from app.memory.source_index_layout import CHUNK_SPEC


_SCOPE_SQL_EXPRESSIONS = {
    ("v.id", "d.id"),
    ("g.source_version_id", "g.source_id"),
}
_MAX_EXPLICIT_VERSIONS = 200


class ScopeError(ValueError):
    """A scope is invalid, expired by data deletion, or conflicts with a thread."""

    def __init__(self, message: str, *, code: str = "invalid_scope", status: int = 409):
        super().__init__(message)
        self.code = code
        self.status = status


def _latest_version_rows(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute(
        """SELECT d.id AS source_id, v.id AS source_version_id,
                  v.version_number, v.parse_status,
                  CASE WHEN v.parse_status = 'ready'
                                 AND active.status = 'ready' AND active.chunk_spec = ?
                                 AND active.source_version_id = state.source_version_id
                                 AND active.content_sha256 = state.current_content_sha256
                       THEN 1 ELSE 0 END AS index_ready
           FROM source_documents d
           JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id
           LEFT JOIN source_index_states state ON state.source_version_id = v.id
           LEFT JOIN source_index_generations active
             ON active.id = state.active_generation_id
           WHERE d.archived_at IS NULL AND d.deleted_at IS NULL
           ORDER BY d.id, v.id""", (CHUNK_SPEC,),
    ).fetchall()
    return [dict(row) for row in rows]


def _scope_counts(rows: list[dict[str, Any]]) -> dict[str, int]:
    return {
        "source_count": len({str(row["source_id"]) for row in rows}),
        "version_count": len(rows),
        "parse_ready_count": sum(row["parse_status"] == "ready" for row in rows),
        "index_ready_count": sum(bool(row["index_ready"]) for row in rows),
    }


def preview_all_latest_scope() -> dict[str, Any]:
    """Return current live counts without creating or exposing member IDs."""
    conn = get_connection()
    try:
        rows = _latest_version_rows(conn)
        return {"mode": "all_latest", **_scope_counts(rows)}
    finally:
        conn.close()


def _scope_metadata(row: sqlite3.Row | dict[str, Any], *, reused: bool | None = None) -> dict[str, Any]:
    metadata = {
        "id": row["id"],
        "mode": row["mode"],
        "fingerprint": row["fingerprint"],
        "source_count": int(row["source_count"]),
        "version_count": int(row["version_count"]),
        "parse_ready_count": int(row["parse_ready_count"]),
        "index_ready_count": int(row["index_ready_count"]),
        "created_at": row["created_at"],
    }
    if reused is not None:
        metadata["reused"] = reused
    return metadata


def get_source_scope(source_scope_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        conn.execute("BEGIN")
        return _validate_scope_on_connection(conn, source_scope_id)
    finally:
        conn.close()


def list_scope_members(source_scope_id: str, offset: int = 0) -> dict[str, Any]:
    """Read one page from the same validated snapshot used for retrieval."""
    conn = get_connection()
    try:
        conn.execute("BEGIN")
        metadata = _validate_scope_on_connection(conn, source_scope_id)
        rows = conn.execute(
            """SELECT m.source_id, m.source_version_id, m.version_number, d.title
               FROM source_scope_members m
               JOIN source_documents d ON d.id = m.source_id
               WHERE m.scope_id = ?
               ORDER BY m.source_id, m.source_version_id
               LIMIT 50 OFFSET ?""",
            (source_scope_id, offset),
        )
        return {"items": [dict(row) for row in rows], "total": metadata["version_count"]}
    finally:
        conn.close()


def create_all_latest_scope() -> dict[str, Any]:
    """Freeze the latest version of each currently unarchived source."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        members = _latest_version_rows(conn)
        identity = sorted(
            (str(row["source_id"]), str(row["source_version_id"]))
            for row in members
        )
        encoded = json.dumps(identity, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        fingerprint = hashlib.sha256(encoded).hexdigest()
        existing = conn.execute(
            "SELECT * FROM source_scopes WHERE fingerprint = ?", (fingerprint,)
        ).fetchone()
        if existing is not None:
            metadata = _validate_scope_on_connection(conn, existing["id"])
            conn.commit()
            metadata["reused"] = True
            return metadata

        scope_id = uuid.uuid4().hex
        counts = _scope_counts(members)
        conn.execute(
            """INSERT INTO source_scopes
               (id, mode, fingerprint, source_count, version_count,
                parse_ready_count, index_ready_count)
               VALUES (?, 'all_latest', ?, ?, ?, ?, ?)""",
            (
                scope_id,
                fingerprint,
                counts["source_count"],
                counts["version_count"],
                counts["parse_ready_count"],
                counts["index_ready_count"],
            ),
        )
        conn.executemany(
            """INSERT INTO source_scope_members
               (scope_id, source_version_id, source_id, version_number)
               VALUES (?, ?, ?, ?)""",
            [
                (
                    scope_id,
                    row["source_version_id"],
                    row["source_id"],
                    int(row["version_number"]),
                )
                for row in members
            ],
        )
        metadata = _validate_scope_on_connection(conn, scope_id)
        conn.commit()
        metadata["reused"] = False
        return metadata
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _validate_scope_on_connection(
    conn: sqlite3.Connection, source_scope_id: str
) -> dict[str, Any]:
    row = conn.execute(
        "SELECT * FROM source_scopes WHERE id = ?", (source_scope_id,)
    ).fetchone()
    if row is None:
        raise ScopeError("固定资料范围不存在，请返回书架重新打开。", code="scope_not_found", status=404)
    counts = conn.execute(
        """SELECT COUNT(*) AS version_count,
                  COUNT(DISTINCT member.source_id) AS source_count,
                  SUM(CASE WHEN version.id IS NULL OR document.id IS NULL OR document.deleted_at IS NOT NULL
                                 OR version.source_id != member.source_id
                                 OR version.version_number != member.version_number
                           THEN 1 ELSE 0 END) AS invalid_count,
                  SUM(CASE WHEN version.parse_status = 'ready'
                           THEN 1 ELSE 0 END) AS parse_ready_count,
                  SUM(CASE WHEN version.parse_status = 'ready'
                                 AND active.status = 'ready' AND active.chunk_spec = ?
                                 AND active.source_version_id = state.source_version_id
                                 AND active.content_sha256 = state.current_content_sha256
                           THEN 1 ELSE 0 END) AS index_ready_count
           FROM source_scope_members member
           LEFT JOIN source_versions version ON version.id = member.source_version_id
           LEFT JOIN source_documents document ON document.id = member.source_id
           LEFT JOIN source_index_states state ON state.source_version_id = version.id
           LEFT JOIN source_index_generations active ON active.id = state.active_generation_id
           WHERE member.scope_id = ?""",
        (CHUNK_SPEC, source_scope_id),
    ).fetchone()
    valid = (
        int(counts["version_count"] or 0) == int(row["version_count"])
        and int(counts["source_count"] or 0) == int(row["source_count"])
        and int(counts["invalid_count"] or 0) == 0
    )
    if not valid:
        raise ScopeError(
            "固定资料范围中的版本已删除或身份发生变化；为避免静默缩小范围，请新建会话。",
            code="scope_membership_changed",
            status=409,
        )
    metadata = _scope_metadata(row)
    # Membership stays frozen, while parse/index coverage reflects the current
    # state of those exact versions rather than the creation-time snapshot.
    metadata["parse_ready_count"] = int(counts["parse_ready_count"] or 0)
    metadata["index_ready_count"] = int(counts["index_ready_count"] or 0)
    return metadata


def validate_source_scope(source_scope_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        conn.execute("BEGIN")
        return _validate_scope_on_connection(conn, source_scope_id)
    finally:
        conn.close()


def validate_source_version_ids(source_version_ids: list[str]) -> None:
    """Batch-check explicit IDs without loading body text or issuing N queries."""
    if len(source_version_ids) > _MAX_EXPLICIT_VERSIONS:
        raise ScopeError("显式资料范围最多选择200个固定版本。", code="scope_too_large", status=400)
    if any(not isinstance(item, str) or not item.strip() or item != item.strip() for item in source_version_ids):
        raise ScopeError("资料范围中有空的版本标识。", code="invalid_version_id", status=400)
    if len(set(source_version_ids)) != len(source_version_ids):
        raise ScopeError("资料范围中有重复的版本标识。", code="duplicate_version_id", status=400)
    if not source_version_ids:
        return

    conn = get_connection()
    try:
        conn.execute("BEGIN")
        conn.execute(
            """CREATE TEMP TABLE IF NOT EXISTS requested_source_versions (
                   source_version_id TEXT PRIMARY KEY
               ) WITHOUT ROWID"""
        )
        conn.execute("DELETE FROM temp.requested_source_versions")
        conn.executemany(
            "INSERT INTO temp.requested_source_versions(source_version_id) VALUES (?)",
            [(item,) for item in source_version_ids],
        )
        missing = conn.execute(
            """SELECT requested.source_version_id
               FROM temp.requested_source_versions requested
               LEFT JOIN source_versions version ON version.id = requested.source_version_id
               LEFT JOIN source_documents document ON document.id = version.source_id
               WHERE version.id IS NULL OR document.id IS NULL OR document.deleted_at IS NOT NULL
               LIMIT 1"""
        ).fetchone()
        if missing:
            raise ScopeError(
                "所选资料版本不存在或已删除，请刷新书架后重试。",
                code="version_not_found",
                status=409,
            )
    finally:
        conn.close()


def _validate_sql_expressions(version_expr: str, source_expr: str) -> None:
    if (version_expr, source_expr) not in _SCOPE_SQL_EXPRESSIONS:
        raise ValueError("scope SQL accepts only repository-owned source/version expressions")


def scope_sql(
    conn: sqlite3.Connection,
    *,
    source_version_ids: list[str] | None = None,
    source_scope_id: str | None = None,
    version_expr: str = "v.id",
    source_expr: str = "d.id",
    default_latest: bool = False,
) -> tuple[str, list[Any]]:
    """Return a safe SQL predicate and bound params for one retrieval query."""
    _validate_sql_expressions(version_expr, source_expr)
    if source_version_ids is not None and source_scope_id is not None:
        raise ValueError("explicit source versions and a frozen scope token are mutually exclusive")

    if not conn.in_transaction:
        conn.execute("BEGIN")

    if source_scope_id is not None:
        _validate_scope_on_connection(conn, source_scope_id)
        return (
            "EXISTS (SELECT 1 FROM source_scope_members scope_member "
            "WHERE scope_member.scope_id = ? "
            f"AND scope_member.source_version_id = {version_expr} "
            f"AND scope_member.source_id = {source_expr})",
            [source_scope_id],
        )

    if source_version_ids is not None:
        validate_list = list(source_version_ids)
        if len(validate_list) > _MAX_EXPLICIT_VERSIONS:
            raise ScopeError("显式资料范围最多选择200个固定版本。", code="scope_too_large", status=400)
        if any(not isinstance(item, str) or not item.strip() or item != item.strip() for item in validate_list):
            raise ScopeError("资料范围中有空的版本标识。", code="invalid_version_id", status=400)
        if len(set(validate_list)) != len(validate_list):
            raise ScopeError("资料范围中有重复的版本标识。", code="duplicate_version_id", status=400)
        if not validate_list:
            return "0", []

        conn.execute(
            """CREATE TEMP TABLE IF NOT EXISTS requested_source_versions (
                   source_version_id TEXT PRIMARY KEY
               ) WITHOUT ROWID"""
        )
        conn.execute("DELETE FROM temp.requested_source_versions")
        conn.executemany(
            "INSERT INTO temp.requested_source_versions(source_version_id) VALUES (?)",
            [(item,) for item in validate_list],
        )
        count = conn.execute(
            """SELECT COUNT(*) AS found_count
               FROM temp.requested_source_versions requested
               JOIN source_versions version ON version.id = requested.source_version_id
               JOIN source_documents document ON document.id = version.source_id AND document.deleted_at IS NULL"""
        ).fetchone()["found_count"]
        if int(count) != len(validate_list):
            raise ScopeError(
                "所选资料版本在检索期间已删除；请刷新书架后重新选择范围。",
                code="version_not_found",
                status=409,
            )
        return (
            f"EXISTS (SELECT 1 FROM temp.requested_source_versions requested "
            f"WHERE requested.source_version_id = {version_expr})",
            [],
        )

    if default_latest:
        return (
            "EXISTS (SELECT 1 FROM source_versions latest_scope_version "
            "JOIN source_documents latest_scope_source "
            "ON latest_scope_source.id = latest_scope_version.source_id "
            f"WHERE latest_scope_version.id = {version_expr} "
            f"AND latest_scope_version.source_id = {source_expr} "
            "AND latest_scope_source.archived_at IS NULL "
            "AND latest_scope_source.deleted_at IS NULL "
            "AND latest_scope_version.id = latest_scope_source.current_version_id)",
            [],
        )
    return "1", []


def ask_scope_fingerprint(scope_fingerprint: str, *, use_database: bool) -> str:
    value = f"ask-scope-v1\0{int(use_database)}\0{scope_fingerprint}".encode("utf-8")
    return hashlib.sha256(value).hexdigest()


def explicit_scope_fingerprint(source_version_ids: list[str]) -> str:
    identity = sorted(set(source_version_ids))
    encoded = json.dumps(identity, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(b"explicit-v1\0" + encoded).hexdigest()


def scoped_history_key(thread_id: str, scope_fingerprint: str) -> str:
    digest = hashlib.sha256(f"{thread_id}\0{scope_fingerprint}".encode("utf-8")).hexdigest()
    return f"scoped:{digest}"


def recover_agent_snapshot(thread_id: str, pending: str) -> str | None:
    """Recover the already committed snapshot if the client missed the final poll.

    Never reconstruct an explicit selection or switch to the latest versions.
    Only the exceptional reconnect path needs to compare snapshot fingerprints.
    """
    conn = get_connection()
    try:
        bound = conn.execute("SELECT scope_fingerprint FROM ask_thread_scopes WHERE thread_id=?",
                             (thread_id,)).fetchone()
        if bound and bound[0] != pending:
            for row in conn.execute("SELECT id, fingerprint FROM source_scopes ORDER BY rowid DESC"):
                if ask_scope_fingerprint(row["fingerprint"], use_database=True) == bound[0]:
                    return row["id"]
        return None
    finally:
        conn.close()


def pin_agent_snapshot(conn, thread_id: str, pending: str, fingerprint: str) -> str:
    """Move only the provisional binding and its turns in the caller's transaction."""
    changed = conn.execute(
        "UPDATE ask_thread_scopes SET scope_fingerprint=? WHERE thread_id=? AND scope_fingerprint=?",
        (fingerprint, thread_id, pending),
    )
    if not changed.rowcount:
        raise ScopeError("会话范围已变化，请重新打开会话。", code="thread_scope_mismatch")
    key = scoped_history_key(thread_id, fingerprint)
    conn.execute("UPDATE ask_threads SET thread_id=? WHERE thread_id=?",
                 (key, scoped_history_key(thread_id, pending)))
    return key


def bind_ask_thread_scope(thread_id: str, scope_fingerprint: str) -> str:
    """Atomically bind one logical thread to one scope and return its storage key."""
    if not thread_id or len(thread_id) > 80:
        raise ScopeError("问答会话标识无效。", code="invalid_thread_id", status=400)
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        existing = conn.execute(
            "SELECT scope_fingerprint FROM ask_thread_scopes WHERE thread_id = ?",
            (thread_id,),
        ).fetchone()
        if existing and existing["scope_fingerprint"] != scope_fingerprint:
            raise ScopeError(
                "此会话已绑定到另一份固定资料范围，请新建会话后再切换范围。",
                code="thread_scope_mismatch",
                status=409,
            )
        if not existing:
            conn.execute(
                "INSERT INTO ask_thread_scopes(thread_id, scope_fingerprint) VALUES (?, ?)",
                (thread_id, scope_fingerprint),
            )
        conn.commit()
        return scoped_history_key(thread_id, scope_fingerprint)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def clear_ask_thread_scope(thread_id: str) -> bool:
    """Clear legacy and scope-keyed history plus its binding in one transaction."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT scope_fingerprint FROM ask_thread_scopes WHERE thread_id = ?",
            (thread_id,),
        ).fetchone()
        storage_key = scoped_history_key(thread_id, row["scope_fingerprint"]) if row else None
        deleted = 0
        if storage_key:
            deleted += conn.execute("DELETE FROM ask_threads WHERE thread_id = ?", (storage_key,)).rowcount
        deleted += conn.execute("DELETE FROM ask_threads WHERE thread_id = ?", (thread_id,)).rowcount
        deleted += conn.execute("DELETE FROM ask_thread_scopes WHERE thread_id = ?", (thread_id,)).rowcount
        # A cleared thread cannot retain a resumable goal or authorize a later commit.
        deleted += conn.execute("""UPDATE agent_runs SET checkpoint_json=NULL,
            state=CASE WHEN state='active' THEN 'cancelled' ELSE state END
            WHERE thread_id=? AND (checkpoint_json IS NOT NULL OR state='active')""", (thread_id,)).rowcount
        conn.commit()
        return deleted > 0
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
