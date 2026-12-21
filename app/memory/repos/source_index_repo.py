"""Versioned lexical source-index storage and lookup."""

import base64
import hashlib
import heapq
import json
import os
import sqlite3
from datetime import datetime
from typing import Iterator

from app.memory.database import get_connection
from app.memory.source_index_layout import CHUNK_SPEC, verify_chunks

_CURSOR_PREFIX = "sidx1."


def _dict(row: sqlite3.Row | None) -> dict | None:
    return dict(row) if row is not None else None


def get_state(source_version_id: str) -> dict | None:
    conn = get_connection()
    try:
        return _dict(conn.execute(
            "SELECT * FROM source_index_states WHERE source_version_id = ?",
            (source_version_id,),
        ).fetchone())
    finally:
        conn.close()


def get_generation(generation_id: str) -> dict | None:
    conn = get_connection()
    try:
        return _dict(conn.execute(
            "SELECT * FROM source_index_generations WHERE id = ?",
            (generation_id,),
        ).fetchone())
    finally:
        conn.close()


def fts5_available(conn: sqlite3.Connection) -> bool:
    return conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'source_index_fts'"
    ).fetchone() is not None


def delete_fts_for_versions(
    conn: sqlite3.Connection,
    source_version_ids: list[str] | tuple[str, ...] | set[str],
) -> int:
    """Delete FTS5 rows bound to the given source_version_ids inside caller's transaction."""
    ids = [str(vid) for vid in dict.fromkeys(source_version_ids) if vid]
    if not ids or not fts5_available(conn):
        return 0
    deleted = 0
    for start in range(0, len(ids), 200):
        batch = ids[start:start + 200]
        placeholders = ", ".join("?" for _ in batch)
        cursor = conn.execute(
            f"DELETE FROM source_index_fts WHERE source_version_id IN ({placeholders})",
            batch,
        )
        if cursor.rowcount and cursor.rowcount > 0:
            deleted += int(cursor.rowcount)
    return deleted


def purge_version_fts(source_version_id: str) -> int:
    """Standalone helper to remove FTS5 rows for a permanently deleted source version."""
    if not source_version_id:
        return 0
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        deleted = delete_fts_for_versions(conn, [source_version_id])
        conn.commit()
        return deleted
    except BaseException:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()


def set_pending(source_version_id: str, current_content_sha256: str | None = None) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO source_index_states
                   (source_version_id, status, current_content_sha256, updated_at)
               VALUES (?, 'pending', ?, ?)
               ON CONFLICT(source_version_id) DO UPDATE SET
                   status = CASE
                       WHEN source_index_states.status = 'building' THEN 'building'
                       ELSE 'pending'
                   END,
                   current_content_sha256 = excluded.current_content_sha256,
                   updated_at = excluded.updated_at
               WHERE EXISTS (SELECT 1 FROM source_versions v
                             WHERE v.id = excluded.source_version_id AND v.parse_status != 'ready')""",
            (source_version_id, current_content_sha256, datetime.now().isoformat()),
        )
        conn.commit()
    finally:
        conn.close()


def begin_generation(
    source_version_id: str,
    generation_id: str,
    content_sha256: str,
    chunk_spec: str,
    *,
    force: bool,
) -> dict:
    """Reserve a generation and leave the existing active generation untouched."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        state = conn.execute(
            "SELECT * FROM source_index_states WHERE source_version_id = ?",
            (source_version_id,),
        ).fetchone()

        version = conn.execute(
            "SELECT parsed_content, parse_status FROM source_versions WHERE id = ?", (source_version_id,),
        ).fetchone()
        if (not version or version["parse_status"] != "ready" or chunk_spec != CHUNK_SPEC
                or hashlib.sha256((version["parsed_content"] or "").encode("utf-8")).hexdigest() != content_sha256):
            conn.rollback()
            return {"started": False, "status": "stale"}

        conn.execute(
            "UPDATE source_versions SET body_sha256 = ? WHERE id = ? AND body_sha256 IS NULL",
            (content_sha256, source_version_id),
        )
        if state and state["status"] == "building" and state["building_generation_id"] and not force:
            current = conn.execute(
                """SELECT status FROM source_index_generations
                   WHERE id = ? AND datetime(created_at) > datetime('now', '-15 minutes')""",
                (state["building_generation_id"],),
            ).fetchone()
            if current and current["status"] == "building":
                conn.commit()
                return {
                    "started": False,
                    "busy": True,
                    "generation_id": state["building_generation_id"],
                    "status": "building",
                }

        if state and state["status"] == "ready" and state["active_generation_id"] and not force:
            active = conn.execute(
                """SELECT id FROM source_index_generations g
                   WHERE id = ? AND source_version_id = ? AND content_sha256 = ?
                     AND chunk_spec = ? AND status = 'ready'
                     AND (chunk_count IS NULL OR chunk_count =
                          (SELECT COUNT(*) FROM source_index_chunks c WHERE c.generation_id = g.id
                           AND c.source_version_id = g.source_version_id))""",
                (state["active_generation_id"], source_version_id, content_sha256, chunk_spec),
            ).fetchone()
            if active and state["current_content_sha256"] == content_sha256:
                conn.commit()
                return {
                    "started": False,
                    "busy": False,
                    "reused": True,
                    "generation_id": active["id"],
                    "status": "ready",
                }

        if state and state["building_generation_id"]:
            conn.execute(
                """UPDATE source_index_generations
                   SET status = 'failed', error = ?, completed_at = ?
                   WHERE id = ? AND status = 'building'""",
                ("superseded by a newer generation attempt", datetime.now().isoformat(),
                 state["building_generation_id"]),
            )

        conn.execute(
            """INSERT INTO source_index_generations
                   (id, source_version_id, content_sha256, chunk_spec, status)
               VALUES (?, ?, ?, ?, 'building')""",
            (generation_id, source_version_id, content_sha256, chunk_spec),
        )
        conn.execute(
            """INSERT INTO source_index_states
                   (source_version_id, status, current_content_sha256,
                    building_generation_id, error, updated_at)
               VALUES (?, 'building', ?, ?, NULL, ?)
               ON CONFLICT(source_version_id) DO UPDATE SET
                   status = 'building',
                   current_content_sha256 = excluded.current_content_sha256,
                   building_generation_id = excluded.building_generation_id,
                   error = NULL,
                   updated_at = excluded.updated_at""",
            (source_version_id, content_sha256, generation_id, datetime.now().isoformat()),
        )
        conn.commit()
        return {
            "started": True,
            "busy": False,
            "reused": False,
            "generation_id": generation_id,
            "status": "building",
        }
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def complete_generation(
    source_version_id: str,
    generation_id: str,
    content_sha256: str,
    chunks: list[dict],
) -> bool:
    """Persist a complete generation and switch its active pointer atomically."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        state = conn.execute(
            """SELECT building_generation_id, current_content_sha256 FROM source_index_states
               WHERE source_version_id = ?""",
            (source_version_id,),
        ).fetchone()
        generation = conn.execute(
            """SELECT status, content_sha256, chunk_spec FROM source_index_generations
               WHERE id = ? AND source_version_id = ?""",
            (generation_id, source_version_id),
        ).fetchone()
        version = conn.execute(
            "SELECT parsed_content, parse_status FROM source_versions WHERE id = ?",
            (source_version_id,),
        ).fetchone()
        current_hash = (
            hashlib.sha256((version["parsed_content"] or "").encode("utf-8")).hexdigest()
            if version else None
        )
        if (not state or state["building_generation_id"] != generation_id
                or not generation or generation["status"] != "building"
                or generation["chunk_spec"] != CHUNK_SPEC
                or generation["content_sha256"] != content_sha256
                or not version or version["parse_status"] != "ready"
                or current_hash != content_sha256
                or state["current_content_sha256"] != content_sha256):
            conn.rollback()
            return False

        verify_chunks(version["parsed_content"] or "", chunks)
        conn.executemany(
            """INSERT INTO source_index_chunks
                   (id, source_version_id, generation_id, chunk_index, text,
                    lexical_tokens, char_start, char_end, locator_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'exact')""",
            [
                (chunk["id"], source_version_id, generation_id, chunk["chunk_index"],
                 chunk["text"], chunk["lexical_tokens"], chunk["char_start"], chunk["char_end"])
                for chunk in chunks
            ],
        )
        if fts5_available(conn) and chunks:
            conn.executemany(
                """INSERT INTO source_index_fts
                       (chunk_id, source_version_id, generation_id, terms)
                   VALUES (?, ?, ?, ?)""",
                [(chunk["id"], source_version_id, generation_id, chunk["lexical_tokens"])
                 for chunk in chunks],
            )
        now = datetime.now().isoformat()
        conn.execute(
            """UPDATE source_index_generations
               SET status = 'ready', error = NULL, completed_at = ?, chunk_count = ?
               WHERE id = ? AND source_version_id = ?""",
            (now, len(chunks), generation_id, source_version_id),
        )
        conn.execute(
            """UPDATE source_index_states
               SET status = 'ready', current_content_sha256 = ?,
                   active_generation_id = ?, building_generation_id = NULL,
                   error = NULL, updated_at = ?
               WHERE source_version_id = ? AND building_generation_id = ?""",
            (content_sha256, generation_id, now, source_version_id, generation_id),
        )
        # A vector builder for the previous chunk IDs cannot publish against this generation.
        conn.execute(
            """UPDATE source_index_vector_generations
               SET state = 'failed', error = 'lexical generation replaced', updated_at = ?
               WHERE source_version_id = ? AND state = 'building' AND lexical_generation_id != ?""",
            (now, source_version_id, generation_id),
        )
        conn.execute(
            """UPDATE source_index_vector_states
               SET active_generation_id = NULL, building_generation_id = NULL,
                   semantic_status = 'pending', semantic_error = NULL, updated_at = ?
               WHERE source_version_id = ?""",
            (now, source_version_id),
        )
        conn.commit()
        return True
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def fail_generation(
    source_version_id: str,
    generation_id: str,
    content_sha256: str,
    error: str,
) -> None:
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        now = datetime.now().isoformat()
        failed = conn.execute(
            """UPDATE source_index_generations
               SET status = 'failed', error = ?, completed_at = ?
               WHERE id = ? AND source_version_id = ? AND status = 'building'""",
            (error[:2000], now, generation_id, source_version_id),
        )
        if not failed.rowcount:
            conn.rollback()
            return
        if fts5_available(conn):
            conn.execute("DELETE FROM source_index_fts WHERE generation_id = ?", (generation_id,))
        conn.execute("DELETE FROM source_index_chunks WHERE generation_id = ?", (generation_id,))
        conn.execute(
            """UPDATE source_index_states
               SET status = 'failed', current_content_sha256 = ?,
                   building_generation_id = NULL, error = ?, updated_at = ?
               WHERE source_version_id = ? AND building_generation_id = ?""",
            (content_sha256, error[:2000], now, source_version_id, generation_id),
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def fail_unclaimed_attempt(source_version_id: str, content_sha256: str, error: str) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO source_index_states
                   (source_version_id, status, current_content_sha256, error, updated_at)
               VALUES (?, 'failed', ?, ?, ?)
               ON CONFLICT(source_version_id) DO UPDATE SET
                   status = 'failed', current_content_sha256 = excluded.current_content_sha256,
                   error = excluded.error, updated_at = excluded.updated_at
               WHERE source_index_states.building_generation_id IS NULL
                 AND source_index_states.active_generation_id IS NULL
                 AND source_index_states.current_content_sha256 IS excluded.current_content_sha256""",
            (source_version_id, content_sha256, error[:2000], datetime.now().isoformat()),
        )
        conn.commit()
    finally:
        conn.close()


def _format_chunk(row: sqlite3.Row | dict) -> dict:
    item = dict(row)
    item.pop("sort_group", None)
    item.pop("sort_position", None)
    item.pop("sort_locator_status", None)
    item.pop("source_kind", None)
    chunk_id = item.get("id") or item.get("legacy_chunk_id")
    item["id"] = chunk_id
    item["legacy_chunk_id"] = item.get("legacy_chunk_id") or chunk_id
    item["generation_id"] = item.get("generation_id") or None
    item["graph_id"] = item.get("graph_id") or ""
    item.setdefault("schema_version", "source-chunk/v1")
    return item


def derive_locator_status(
    parsed_content: str | None,
    parse_status: str | None,
    char_start: int | None,
    char_end: int | None,
    text: str,
    expected_content_sha256: str | None = None,
    *,
    allow_legacy_extracted_only: bool = False,
) -> str:
    """Derive whether a saved locator still identifies this exact source text."""
    content = parsed_content or ""
    if parse_status != "ready" and not (
        allow_legacy_extracted_only and parse_status == "legacy_extracted_only"
    ):
        return "stale"
    if (not isinstance(char_start, int) or not isinstance(char_end, int)
            or not 0 <= char_start <= char_end <= len(content)):
        return "stale"
    if (expected_content_sha256
            and hashlib.sha256(content.encode("utf-8")).hexdigest() != expected_content_sha256):
        return "stale"
    return "exact" if content[char_start:char_end] == text else "stale"


def get_index_chunk(source_version_id: str, chunk_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                      c.text, c.char_start, c.char_end, c.locator_status,
                      g.content_sha256, v.parsed_content, v.parse_status,
                      d.id AS source_id, v.version_number, d.title, d.source_name
               FROM source_index_chunks c
               JOIN source_index_generations g
                 ON g.id = c.generation_id AND g.source_version_id = c.source_version_id
               JOIN source_versions v ON v.id = c.source_version_id
               JOIN source_documents d ON d.id = v.source_id
               WHERE c.source_version_id = ? AND c.id = ? AND g.status = 'ready'""",
            (source_version_id, chunk_id),
        ).fetchone()
        if not row:
            return None
        item = dict(row)
        current_body = item.pop("parsed_content") or ""
        generation_hash = item.pop("content_sha256")
        parse_status = item.pop("parse_status")
        item["locator_status"] = derive_locator_status(
            current_body, parse_status, item["char_start"], item["char_end"],
            item["text"], generation_hash,
        )
        return _format_chunk(item)
    finally:
        conn.close()


def _encode_cursor(row: dict) -> str:
    payload = [
        row["sort_group"], row["sort_position"], row["chunk_index"],
        row["source_kind"], row["id"],
    ]
    encoded = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).decode()
    return _CURSOR_PREFIX + encoded.rstrip("=")


def _decode_cursor(after_id: str) -> tuple | None:
    if not after_id:
        return None
    if after_id.startswith(_CURSOR_PREFIX):
        value = after_id[len(_CURSOR_PREFIX):]
        try:
            payload = json.loads(base64.urlsafe_b64decode(value + "=" * (-len(value) % 4)))
            if (isinstance(payload, list) and len(payload) == 5
                    and isinstance(payload[0], int) and isinstance(payload[1], int)
                    and isinstance(payload[2], int) and isinstance(payload[3], int)
                    and isinstance(payload[4], str)):
                return tuple(payload)
        except (ValueError, TypeError, json.JSONDecodeError):
            return None
        return None
    return None


def list_version_chunks(source_version_id: str, limit: int = 100, after_id: str = "") -> dict:
    """Page legacy snapshots and the active exact generation in one stable order."""
    safe_limit = max(1, min(int(limit), 500))
    cursor = _decode_cursor(after_id)
    conn = get_connection()
    try:
        if after_id and cursor is None:
            # Accept cursors issued by the pre-index API by resolving the legacy ID
            # to its stable ordering key in the combined result set.
            legacy = conn.execute(
                """SELECT CASE WHEN char_start IS NULL OR locator_status != 'exact'
                                   THEN 1 ELSE 0 END AS sort_group,
                          CASE WHEN char_start IS NULL OR locator_status != 'exact'
                               THEN chunk_index ELSE char_start END AS sort_position,
                          chunk_index, 0 AS source_kind, legacy_chunk_id AS id
                   FROM source_version_chunks
                   WHERE source_version_id = ? AND legacy_chunk_id = ?""",
                (source_version_id, after_id),
            ).fetchone()
            if legacy:
                cursor = (legacy["sort_group"], legacy["sort_position"],
                          legacy["chunk_index"], 0, legacy["id"])

        cte = """
            WITH combined AS (
                SELECT c.legacy_chunk_id AS id, c.source_version_id, c.graph_id,
                       d.id AS source_id, v.version_number, d.title, d.source_name,
                       NULL AS generation_id, c.chunk_index, c.text, c.char_start,
                       c.char_end,
                       c.locator_status AS sort_locator_status,
                       CASE WHEN c.locator_status = 'exact' THEN
                           CASE WHEN v.parse_status IN ('ready', 'legacy_extracted_only')
                                 AND c.char_start IS NOT NULL AND c.char_end IS NOT NULL
                                 AND c.char_start >= 0 AND c.char_end > c.char_start
                                 AND c.char_end <= length(COALESCE(v.parsed_content, ''))
                                 AND substr(COALESCE(v.parsed_content, ''), c.char_start + 1,
                                            c.char_end - c.char_start) = c.text
                                THEN 'exact' ELSE 'stale' END
                            ELSE c.locator_status END AS locator_status,
                       c.legacy_chunk_id,
                       0 AS source_kind
                FROM source_version_chunks c
                JOIN source_versions v ON v.id = c.source_version_id
                JOIN source_documents d ON d.id = v.source_id
                WHERE c.source_version_id = ?
                UNION ALL
                SELECT c.id, c.source_version_id, '' AS graph_id,
                       d.id AS source_id, v.version_number, d.title, d.source_name,
                       c.generation_id, c.chunk_index, c.text, c.char_start,
                       c.char_end, c.locator_status AS sort_locator_status,
                       c.locator_status, c.id AS legacy_chunk_id,
                       1 AS source_kind
                FROM source_index_chunks c
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                 AND g.content_sha256 = s.current_content_sha256
                JOIN source_versions v ON v.id = c.source_version_id
                JOIN source_documents d ON d.id = v.source_id
                WHERE c.source_version_id = ? AND v.parse_status = 'ready' AND g.chunk_spec = ?
            ), ordered AS (
                SELECT *,
                       CASE WHEN char_start IS NULL OR sort_locator_status != 'exact'
                            THEN 1 ELSE 0 END AS sort_group,
                       CASE WHEN char_start IS NULL OR sort_locator_status != 'exact'
                            THEN chunk_index ELSE char_start END AS sort_position
                FROM combined
            )
        """
        params: list = [source_version_id, source_version_id, CHUNK_SPEC]
        where = ""
        if cursor:
            where = """WHERE sort_group > ? OR
                (sort_group = ? AND (sort_position > ? OR
                (sort_position = ? AND (chunk_index > ? OR
                (chunk_index = ? AND (source_kind > ? OR
                (source_kind = ? AND id > ?)))))))"""
            params.extend([cursor[0], cursor[0], cursor[1], cursor[1],
                           cursor[2], cursor[2], cursor[3], cursor[3], cursor[4]])
        rows = conn.execute(
            cte + f"SELECT * FROM ordered {where} "
                  "ORDER BY sort_group, sort_position, chunk_index, source_kind, id LIMIT ?",
            (*params, safe_limit + 1),
        ).fetchall()
        more = len(rows) > safe_limit
        page = [dict(row) for row in rows[:safe_limit]]
        next_cursor = _encode_cursor(page[-1]) if more and page else None
        items = [_format_chunk(row) for row in page]
        return {"items": items, "next_cursor": next_cursor}
    finally:
        conn.close()


def _install_scope(
    conn: sqlite3.Connection,
    source_version_ids: list[str] | None,
    *,
    source_scope_id: str | None = None,
    version_expr: str = "v.id",
    source_expr: str = "d.id",
    default_latest: bool = True,
) -> tuple[str, list]:
    from app.memory.repos import source_scope_repo

    predicate, params = source_scope_repo.scope_sql(
        conn,
        source_version_ids=source_version_ids,
        source_scope_id=source_scope_id,
        version_expr=version_expr,
        source_expr=source_expr,
        default_latest=default_latest,
    )
    return f"AND ({predicate})", list(params)


def search_fts(
    match_query: str,
    chunk_spec: str,
    limit: int,
    source_version_ids: list[str] | None,
    *,
    source_scope_id: str | None = None,
) -> list[dict] | None:
    """Return FTS-ranked active chunks, or None when FTS5 is unavailable."""
    conn = get_connection()
    try:
        if not fts5_available(conn):
            return None
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        if scope_sql == "AND 0":
            return []
        rows = conn.execute(
            f"""SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                       c.text, c.char_start, c.char_end, c.locator_status,
                       -bm25(source_index_fts, 0, 0, 0, 1) AS lexical_score,
                       d.id AS source_id, v.version_number, d.title, d.source_name
                FROM source_index_fts
                JOIN source_index_chunks c
                  ON c.id = source_index_fts.chunk_id
                 AND c.source_version_id = source_index_fts.source_version_id
                 AND c.generation_id = source_index_fts.generation_id
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                JOIN source_versions v ON v.id = c.source_version_id
                JOIN source_documents d ON d.id = v.source_id
                WHERE source_index_fts MATCH ?
                  AND g.content_sha256 = s.current_content_sha256
                  AND v.parse_status = 'ready'
                  AND g.chunk_spec = ? {scope_sql}
                ORDER BY bm25(source_index_fts, 0, 0, 0, 1),
                         c.source_version_id, c.chunk_index
                LIMIT ?""",
            (match_query, chunk_spec, *scope_params, limit),
        ).fetchall()
        return [
            {**_format_chunk(row), "lexical_score": float(row["lexical_score"]),
             "retrieval_backend": "fts5_unicode61"}
            for row in rows
        ]
    finally:
        conn.close()


def iter_active_chunks(
    source_version_ids: list[str] | None,
    chunk_spec: str,
    *,
    source_scope_id: str | None = None,
    substring: str | None = None,
    batch_size: int = 512,
) -> Iterator[list[dict]]:
    """Yield eligible active chunks in bounded pages for lexical fallback/scoring."""
    conn = get_connection()
    try:
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        if scope_sql == "AND 0":
            return
        substring_sql = " AND instr(c.text, ?) > 0" if substring else ""
        params = [chunk_spec, *scope_params]
        if substring:
            params.append(substring)
        cursor = conn.execute(
            f"""SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                       c.text, c.lexical_tokens, c.char_start, c.char_end,
                       c.locator_status, d.id AS source_id, v.version_number,
                       d.title, d.source_name
                FROM source_index_chunks c
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                JOIN source_versions v ON v.id = c.source_version_id
                JOIN source_documents d ON d.id = v.source_id
                WHERE g.content_sha256 = s.current_content_sha256
                  AND v.parse_status = 'ready'
                  AND g.chunk_spec = ? {scope_sql}{substring_sql}
                ORDER BY c.source_version_id, c.chunk_index, c.id""",
            params,
        )
        safe_batch_size = max(1, min(int(batch_size), 2048))
        while True:
            rows = cursor.fetchmany(safe_batch_size)
            if not rows:
                break
            yield [_format_chunk(row) | {"lexical_tokens": row["lexical_tokens"]} for row in rows]
    finally:
        conn.close()


def scan_active_chunks(
    source_version_ids: list[str] | None,
    chunk_spec: str,
    *,
    source_scope_id: str | None = None,
) -> list[dict]:
    """Compatibility materializer; detailed retrieval uses the bounded iterator."""
    return [
        item
        for batch in iter_active_chunks(
            source_version_ids, chunk_spec, source_scope_id=source_scope_id
        )
        for item in batch
    ]


def iter_active_vector_chunks(
    source_version_ids: list[str] | None,
    chunk_spec: str,
    embedding_space_id: str,
    *,
    source_scope_id: str | None = None,
    batch_size: int = 512,
) -> Iterator[list[dict]]:
    """Stream current, ready vectors from exactly one verified embedding space."""
    conn = get_connection()
    try:
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        cursor = conn.execute(
            f"""SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                       c.text, c.lexical_tokens, c.char_start, c.char_end,
                       c.locator_status, d.id AS source_id, v.version_number,
                       d.title, d.source_name, sv.vector_blob
                FROM source_index_vectors sv
                JOIN source_index_vector_generations vg
                  ON vg.id = sv.vector_generation_id AND vg.state = 'ready'
                JOIN source_index_vector_states vs
                  ON vs.source_version_id = vg.source_version_id
                 AND vs.active_generation_id = vg.id
                JOIN source_index_chunks c
                  ON c.id = sv.chunk_id AND c.generation_id = vg.lexical_generation_id
                 AND c.source_version_id = vg.source_version_id
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                 AND g.content_sha256 = s.current_content_sha256
                 AND g.content_sha256 = vg.content_sha256
                JOIN source_versions v ON v.id = c.source_version_id AND v.parse_status = 'ready'
                JOIN source_documents d ON d.id = v.source_id
                WHERE vg.embedding_space_id = ? AND g.chunk_spec = ? {scope_sql}
                ORDER BY c.source_version_id, c.chunk_index, c.id""",
            (embedding_space_id, chunk_spec, *scope_params),
        )
        safe_batch_size = max(1, min(int(batch_size), 2048))
        while True:
            rows = cursor.fetchmany(safe_batch_size)
            if not rows:
                break
            yield [
                _format_chunk(row) | {
                    "lexical_tokens": row["lexical_tokens"],
                    "vector_blob": row["vector_blob"],
                }
                for row in rows
            ]
    finally:
        conn.close()


def _database_identity(conn: sqlite3.Connection) -> dict | None:
    row = conn.execute("PRAGMA database_list").fetchone()
    if row is None or not row["file"]:
        return None
    path = os.path.normcase(os.path.realpath(str(row["file"])))
    try:
        stat = os.stat(path)
    except OSError:
        return None
    return {"path": path, "device": int(stat.st_dev), "inode": int(stat.st_ino)}


def get_active_vector_snapshot_manifest(
    source_version_ids: list[str] | None,
    chunk_spec: str,
    embedding_space: dict,
    *,
    source_scope_id: str | None = None,
) -> dict | None:
    """Describe one complete active vector scope without reading vector payloads.

    A missing or unverifiable manifest is a cache miss, never a reason to change
    the streaming search path.
    """
    if not isinstance(embedding_space, dict):
        return None
    space_id = embedding_space.get("id")
    dimension = embedding_space.get("actual_dim")
    session_nonce = embedding_space.get("session_nonce")
    revision = embedding_space.get("verified_revision")
    identity = revision if revision is not None else session_nonce
    if (not isinstance(space_id, str) or not space_id
            or not isinstance(dimension, int) or isinstance(dimension, bool) or dimension <= 0
            or embedding_space.get("normalized") is not True
            or (revision is not None and session_nonce is not None)
            or not isinstance(identity, str) or not identity.strip()
            or embedding_space.get("identity_fingerprint") != space_id
            or not embedding_space.get("preprocess_fingerprint")
            or not embedding_space.get("model")):
        return None

    conn = get_connection()
    try:
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        db_identity = _database_identity(conn)
        if db_identity is None:
            return None

        stored_space = conn.execute(
            """SELECT provider, model, verified_revision, session_nonce,
                      actual_dim, preprocess_fingerprint, normalized,
                      identity_fingerprint
               FROM embedding_spaces WHERE id = ?""",
            (space_id,),
        ).fetchone()
        if stored_space is None:
            return None
        if (
            stored_space["provider"] != embedding_space.get("provider")
            or stored_space["model"] != embedding_space.get("model")
            or stored_space["verified_revision"] != embedding_space.get("verified_revision")
            or stored_space["session_nonce"] != session_nonce
            or int(stored_space["actual_dim"]) != dimension
            or stored_space["preprocess_fingerprint"] != embedding_space.get("preprocess_fingerprint")
            or int(stored_space["normalized"]) != 1
            or stored_space["identity_fingerprint"] != space_id
        ):
            return None

        version_rows = conn.execute(
            f"""SELECT d.id AS source_id, v.id AS source_version_id,
                       v.version_number, v.parse_status
                FROM source_versions v
                JOIN source_documents d ON d.id = v.source_id
                WHERE 1=1 {scope_sql}
                ORDER BY d.id, v.id""",
            scope_params,
        ).fetchall()
        if not version_rows:
            return None
        versions = [
            (str(row["source_id"]), str(row["source_version_id"]),
             int(row["version_number"]), str(row["parse_status"]))
            for row in version_rows
        ]
        parse_ready_count = sum(row[3] == "ready" for row in versions)
        if parse_ready_count == 0:
            return None

        generation_rows = conn.execute(
            f"""SELECT v.id AS source_version_id,
                       s.active_generation_id AS lexical_generation_id,
                       g.content_sha256 AS lexical_content_sha256,
                       vg.id AS vector_generation_id,
                       vg.content_sha256 AS vector_content_sha256,
                       vg.embedding_space_id,
                       vg.expected_chunk_count,
                       vg.indexed_chunk_count
                FROM source_versions v
                JOIN source_documents d ON d.id = v.source_id
                JOIN source_index_states s ON s.source_version_id = v.id
                JOIN source_index_generations g
                  ON g.id = s.active_generation_id AND g.source_version_id = v.id
                 AND g.status = 'ready'
                 AND g.content_sha256 = s.current_content_sha256
                 AND g.chunk_spec = ?
                JOIN source_index_vector_states vs ON vs.source_version_id = v.id
                JOIN source_index_vector_generations vg
                  ON vg.id = vs.active_generation_id AND vg.state = 'ready'
                 AND vg.source_version_id = v.id
                 AND vg.lexical_generation_id = g.id
                 AND vg.content_sha256 = g.content_sha256
                 AND vg.embedding_space_id = ?
                WHERE v.parse_status = 'ready' {scope_sql}
                ORDER BY d.id, v.id""",
            (chunk_spec, space_id, *scope_params),
        ).fetchall()
        if len(generation_rows) != parse_ready_count:
            return None

        generations = []
        total_rows = 0
        for row in generation_rows:
            expected = int(row["expected_chunk_count"] or 0)
            indexed = int(row["indexed_chunk_count"] or 0)
            if expected != indexed:
                return None
            total_rows += indexed
            generations.append((
                str(row["source_version_id"]),
                str(row["lexical_generation_id"]),
                str(row["lexical_content_sha256"]),
                str(row["vector_generation_id"]),
                str(row["vector_content_sha256"]),
                str(row["embedding_space_id"]),
                expected,
                indexed,
            ))
        if total_rows <= 0:
            return None

        if source_scope_id is not None:
            requested_scope = {"mode": "frozen", "id": str(source_scope_id)}
        elif source_version_ids is not None:
            requested_scope = {
                "mode": "explicit",
                "ids": sorted(str(item) for item in source_version_ids),
            }
        else:
            requested_scope = {"mode": "all_latest"}
        identity = {
            "database": db_identity,
            "requested_scope": requested_scope,
            "versions": versions,
            "chunk_spec": str(chunk_spec),
            "space_id": space_id,
            "space_dim": dimension,
            "space_preprocess": embedding_space["preprocess_fingerprint"],
            "generations": generations,
        }
        encoded = json.dumps(
            identity, sort_keys=True, ensure_ascii=False, separators=(",", ":"),
        ).encode("utf-8")
        return {
            "key": hashlib.sha256(encoded).hexdigest(),
            "database": db_identity,
            "versions": versions,
            "generations": generations,
            "row_count": total_rows,
            "dimension": dimension,
            "embedding_space_id": space_id,
            "chunk_spec": str(chunk_spec),
        }
    finally:
        conn.close()


def iter_active_vector_snapshot_rows(
    source_version_ids: list[str] | None,
    chunk_spec: str,
    embedding_space_id: str,
    *,
    source_scope_id: str | None = None,
    batch_size: int,
    max_vector_blob_bytes: int,
) -> Iterator[list[dict]]:
    """Stream compact active-vector fields for a bounded decoded snapshot build."""
    conn = get_connection()
    try:
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        if (not isinstance(max_vector_blob_bytes, int)
                or isinstance(max_vector_blob_bytes, bool)
                or max_vector_blob_bytes <= 0):
            raise ValueError("max_vector_blob_bytes must be a positive integer")
        vector_blob_projection = (
            "CASE WHEN length(CAST(sv.vector_blob AS BLOB)) <= ? "
            "THEN sv.vector_blob ELSE NULL END"
        )
        query_params = [max_vector_blob_bytes, embedding_space_id, chunk_spec, *scope_params]
        cursor = conn.execute(
            f"""SELECT c.id, c.source_version_id, c.chunk_index,
                       {vector_blob_projection} AS vector_blob,
                       length(CAST(sv.vector_blob AS BLOB)) AS vector_blob_length
                FROM source_index_vectors sv
                JOIN source_index_vector_generations vg
                  ON vg.id = sv.vector_generation_id AND vg.state = 'ready'
                JOIN source_index_vector_states vs
                  ON vs.source_version_id = vg.source_version_id
                 AND vs.active_generation_id = vg.id
                JOIN source_index_chunks c
                  ON c.id = sv.chunk_id AND c.generation_id = vg.lexical_generation_id
                 AND c.source_version_id = vg.source_version_id
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                 AND g.content_sha256 = s.current_content_sha256
                 AND g.content_sha256 = vg.content_sha256
                JOIN source_versions v ON v.id = c.source_version_id AND v.parse_status = 'ready'
                JOIN source_documents d ON d.id = v.source_id
                WHERE vg.embedding_space_id = ? AND g.chunk_spec = ? {scope_sql}
                ORDER BY c.source_version_id, c.chunk_index, c.id""",
            tuple(query_params),
        )
        safe_batch_size = max(1, min(int(batch_size), 64))
        while True:
            rows = cursor.fetchmany(safe_batch_size)
            if not rows:
                break
            yield [dict(row) for row in rows]
    finally:
        conn.close()


def get_active_vector_chunks_by_ids(
    chunk_ids: list[str],
    source_version_ids: list[str] | None,
    chunk_spec: str,
    embedding_space_id: str,
    *,
    source_scope_id: str | None = None,
) -> list[dict]:
    """Read full current chunk rows only for the already-ranked candidate IDs."""
    if not chunk_ids:
        return []
    if len(chunk_ids) > 100:
        raise ValueError("candidate chunk ID lookup is limited to the production top-100 cap")
    conn = get_connection()
    try:
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        conn.execute(
            """CREATE TEMP TABLE IF NOT EXISTS requested_vector_snapshot_chunks (
                   chunk_id TEXT PRIMARY KEY
               ) WITHOUT ROWID"""
        )
        conn.execute("DELETE FROM temp.requested_vector_snapshot_chunks")
        conn.executemany(
            "INSERT INTO temp.requested_vector_snapshot_chunks(chunk_id) VALUES (?)",
            [(str(chunk_id),) for chunk_id in dict.fromkeys(chunk_ids)],
        )
        rows = conn.execute(
            f"""SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                       c.text, c.lexical_tokens, c.char_start, c.char_end,
                       c.locator_status, d.id AS source_id, v.version_number,
                       d.title, d.source_name
                FROM temp.requested_vector_snapshot_chunks requested
                JOIN source_index_chunks c ON c.id = requested.chunk_id
                JOIN source_index_vectors sv ON sv.chunk_id = c.id
                JOIN source_index_vector_generations vg
                  ON vg.id = sv.vector_generation_id AND vg.state = 'ready'
                JOIN source_index_vector_states vs
                  ON vs.source_version_id = vg.source_version_id
                 AND vs.active_generation_id = vg.id
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                 AND g.content_sha256 = s.current_content_sha256
                 AND g.content_sha256 = vg.content_sha256
                JOIN source_versions v ON v.id = c.source_version_id AND v.parse_status = 'ready'
                JOIN source_documents d ON d.id = v.source_id
                WHERE vg.embedding_space_id = ? AND g.chunk_spec = ?
                  AND c.generation_id = vg.lexical_generation_id
                  AND c.source_version_id = vg.source_version_id {scope_sql}
                ORDER BY c.source_version_id, c.chunk_index, c.id""",
            (embedding_space_id, chunk_spec, *scope_params),
        ).fetchall()
        return [
            _format_chunk(row) | {"lexical_tokens": row["lexical_tokens"]}
            for row in rows
        ]
    finally:
        conn.close()


def get_search_coverage(
    source_version_ids: list[str] | None,
    chunk_spec: str,
    *,
    source_scope_id: str | None = None,
    embedding_space_id: str | None = None,
) -> dict:
    """Count scoped version coverage with SQL only; never reads source bodies."""
    conn = get_connection()
    try:
        scope_sql, scope_params = _install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="v.id", source_expr="d.id", default_latest=True,
        )
        scope_versions = conn.execute(
            f"""SELECT COUNT(DISTINCT v.id)
                FROM source_versions v JOIN source_documents d ON d.id = v.source_id
                WHERE 1=1 {scope_sql}""",
            scope_params,
        ).fetchone()[0]
        indexed_versions = conn.execute(
            f"""SELECT COUNT(DISTINCT v.id)
                FROM source_versions v JOIN source_documents d ON d.id = v.source_id
                JOIN source_index_states s ON s.source_version_id = v.id
                JOIN source_index_generations g
                  ON g.id = s.active_generation_id AND g.source_version_id = v.id
                 AND g.status = 'ready' AND g.content_sha256 = s.current_content_sha256
                 AND g.chunk_spec = ?
                WHERE v.parse_status = 'ready' {scope_sql}""",
            (chunk_spec, *scope_params),
        ).fetchone()[0]
        semantic_versions = 0
        if embedding_space_id:
            semantic_versions = conn.execute(
                f"""SELECT COUNT(DISTINCT v.id)
                    FROM source_versions v JOIN source_documents d ON d.id = v.source_id
                    JOIN source_index_states s ON s.source_version_id = v.id
                    JOIN source_index_generations g
                      ON g.id = s.active_generation_id AND g.source_version_id = v.id
                     AND g.status = 'ready' AND g.content_sha256 = s.current_content_sha256
                     AND g.chunk_spec = ?
                    JOIN source_index_vector_states vs ON vs.source_version_id = v.id
                    JOIN source_index_vector_generations vg
                      ON vg.id = vs.active_generation_id AND vg.state = 'ready'
                     AND vg.lexical_generation_id = g.id
                     AND vg.content_sha256 = g.content_sha256
                     AND vg.embedding_space_id = ?
                    WHERE v.parse_status = 'ready' {scope_sql}""",
                (chunk_spec, embedding_space_id, *scope_params),
            ).fetchone()[0]
        return {
            "scope_versions": int(scope_versions or 0),
            "indexed_versions": int(indexed_versions or 0),
            "semantic_versions": int(semantic_versions or 0),
        }
    finally:
        conn.close()


def ensure_embedding_space(conn: sqlite3.Connection, space: dict) -> str:
    space_id = str(space["id"])
    conn.execute(
        """INSERT OR IGNORE INTO embedding_spaces
           (id, provider, model, verified_revision, session_nonce, actual_dim,
            preprocess_fingerprint, normalized, identity_fingerprint)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (space_id, space["provider"], space["model"], space.get("verified_revision"),
         space.get("session_nonce"), int(space["actual_dim"]),
         space["preprocess_fingerprint"], int(bool(space["normalized"])),
         space.get("identity_fingerprint") or space_id),
    )
    stored = conn.execute(
        "SELECT id FROM embedding_spaces WHERE identity_fingerprint = ?",
        (space.get("identity_fingerprint") or space_id,),
    ).fetchone()
    if stored is None:
        raise RuntimeError("embedding space identity could not be persisted")
    return stored["id"]


def get_active_index_manifest(source_version_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT v.id AS source_version_id, v.parse_status, s.status AS lexical_status,
                      s.current_content_sha256, s.active_generation_id AS lexical_generation_id,
                      g.status AS lexical_generation_status, g.content_sha256, g.chunk_spec
               FROM source_versions v
               LEFT JOIN source_index_states s ON s.source_version_id = v.id
               LEFT JOIN source_index_generations g ON g.id = s.active_generation_id
               WHERE v.id = ?""",
            (source_version_id,),
        ).fetchone()
        return _dict(row)
    finally:
        conn.close()


def get_generation_chunk_batch(
    source_version_id: str,
    lexical_generation_id: str,
    after_chunk_index: int,
    limit: int = 128,
) -> list[dict]:
    """Fetch one indexed page by stable ordinal for bounded vector construction."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, chunk_index, text FROM source_index_chunks
               WHERE source_version_id = ? AND generation_id = ? AND chunk_index > ?
               ORDER BY chunk_index LIMIT ?""",
            (source_version_id, lexical_generation_id, int(after_chunk_index),
             max(1, min(int(limit), 512))),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def count_generation_chunks(source_version_id: str, lexical_generation_id: str) -> int:
    conn = get_connection()
    try:
        return int(conn.execute(
            "SELECT COUNT(*) FROM source_index_chunks WHERE source_version_id = ? AND generation_id = ?",
            (source_version_id, lexical_generation_id),
        ).fetchone()[0])
    finally:
        conn.close()


def get_index_snapshot(source_version_id: str) -> dict:
    """Read parse, lexical and semantic generations from a single SQLite snapshot."""
    conn = get_connection()
    try:
        conn.execute("BEGIN")
        row = conn.execute(
            """SELECT v.parse_status, v.body_sha256,
                      CASE WHEN v.body_sha256 IS NULL THEN v.parsed_content END AS unhashed_text,
                      s.status AS lexical_status, s.error AS lexical_error,
                      s.building_generation_id AS lexical_building_id,
                      g.content_sha256 AS lexical_sha256,
                      s.current_content_sha256, s.active_generation_id AS lexical_generation_id,
                      g.chunk_spec AS lexical_spec, g.status AS generation_status,
                      vs.active_generation_id, vs.building_generation_id,
                      vs.last_lexical_generation_id, vs.semantic_status, vs.semantic_error,
                      vg.state AS active_state, vg.lexical_generation_id AS active_lexical_generation_id,
                      vg.content_sha256 AS active_content_sha256,
                      vg.embedding_space_id AS active_embedding_space_id,
                      es.model AS active_model, es.verified_revision AS active_revision,
                      vg.expected_chunk_count, vg.indexed_chunk_count
               FROM source_versions v
               LEFT JOIN source_index_states s ON s.source_version_id = v.id
               LEFT JOIN source_index_generations g ON g.id = s.active_generation_id
                 AND g.source_version_id = v.id
               LEFT JOIN source_index_vector_states vs ON vs.source_version_id = v.id
               LEFT JOIN source_index_vector_generations vg
                 ON vg.id = vs.active_generation_id AND vg.source_version_id = v.id
               LEFT JOIN embedding_spaces es ON es.id = vg.embedding_space_id
               WHERE v.id = ?""",
            (source_version_id,),
        ).fetchone()
        if not row:
            return {
                "source_version_id": source_version_id, "semantic_status": "failed",
                "semantic_error": "source version not found", "active_generation_id": None,
                "building_generation_id": None, "active_matches_current_lexical": False,
                "semantic_available": False,
            }
        item = dict(row)
        unhashed_text = item.pop("unhashed_text")
        if item["body_sha256"] is None:
            item["body_sha256"] = hashlib.sha256((unhashed_text or "").encode("utf-8")).hexdigest()
        item["lexical_available"] = bool(
            item["parse_status"] == "ready"
            and item["generation_status"] == "ready"
            and item["lexical_spec"] == CHUNK_SPEC
            and item["lexical_sha256"] == item["body_sha256"] == item["current_content_sha256"]
        )
        matches = bool(
            item["lexical_available"]
            and item.get("expected_chunk_count") == item.get("indexed_chunk_count")
            and item.get("active_state") == "ready"
            and item.get("active_generation_id")
            and item.get("active_lexical_generation_id") == item.get("lexical_generation_id")
            and item.get("active_content_sha256") == item.get("current_content_sha256")
        )
        item["source_version_id"] = source_version_id
        item["active_matches_current_lexical"] = matches
        item["semantic_available"] = matches
        if item.get("building_generation_id"):
            building = conn.execute(
                "SELECT state FROM source_index_vector_generations WHERE id = ?",
                (item["building_generation_id"],),
            ).fetchone()
            if not building or building["state"] != "building":
                item["building_generation_id"] = None
        if not matches and item.get("semantic_status") == "ready":
            item["semantic_status"] = "needs_rebuild"
        return item
    finally:
        conn.close()


def get_vector_status(source_version_id: str) -> dict:
    return get_index_snapshot(source_version_id)


def record_vector_unavailable(
    source_version_id: str, lexical_generation_id: str, error: str
) -> None:
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        now = datetime.now().isoformat()
        current = conn.execute(
            "SELECT building_generation_id FROM source_index_vector_states WHERE source_version_id = ?",
            (source_version_id,),
        ).fetchone()
        owner = conn.execute(
            "SELECT 1 FROM source_index_states WHERE source_version_id = ? AND active_generation_id = ?",
            (source_version_id, lexical_generation_id),
        ).fetchone()
        if not owner or (current and current["building_generation_id"]):
            conn.commit()
            return
        conn.execute(
            """INSERT INTO source_index_vector_states
               (source_version_id, last_lexical_generation_id, semantic_status, semantic_error, updated_at)
               VALUES (?, ?, 'unavailable', ?, ?)
               ON CONFLICT(source_version_id) DO UPDATE SET
                   last_lexical_generation_id = excluded.last_lexical_generation_id,
                   semantic_status = 'unavailable', semantic_error = excluded.semantic_error,
                   updated_at = excluded.updated_at""",
            (source_version_id, lexical_generation_id, error[:2000], now),
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def begin_vector_generation(
    source_version_id: str,
    generation_id: str,
    lexical_generation_id: str,
    content_sha256: str,
    space: dict,
    *,
    force: bool,
) -> dict:
    """Reserve a vector attempt without replacing the currently active sidecar."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        manifest = conn.execute(
            """SELECT v.parsed_content, v.parse_status, s.status AS lexical_status,
                      s.current_content_sha256, s.active_generation_id,
                      g.status AS generation_status, g.content_sha256, g.chunk_spec
               FROM source_versions v
               JOIN source_index_states s ON s.source_version_id = v.id
               JOIN source_index_generations g
                 ON g.id = s.active_generation_id AND g.source_version_id = v.id
               WHERE v.id = ?""",
            (source_version_id,),
        ).fetchone()
        actual_hash = (
            hashlib.sha256((manifest["parsed_content"] or "").encode("utf-8")).hexdigest()
            if manifest else None
        )
        if (not manifest or manifest["parse_status"] != "ready"
                or manifest["active_generation_id"] != lexical_generation_id
                or manifest["generation_status"] != "ready"
                or manifest["chunk_spec"] != CHUNK_SPEC
                or manifest["current_content_sha256"] != content_sha256
                or manifest["content_sha256"] != content_sha256
                or actual_hash != content_sha256):
            conn.rollback()
            return {"started": False, "status": "stale", "error": "active lexical generation changed"}

        vector_state = conn.execute(
            "SELECT * FROM source_index_vector_states WHERE source_version_id = ?",
            (source_version_id,),
        ).fetchone()
        if vector_state and vector_state["building_generation_id"] and not force:
            building = conn.execute(
                """SELECT state FROM source_index_vector_generations
                   WHERE id = ? AND lexical_generation_id = ?
                     AND (CASE WHEN instr(updated_at, 'T') THEN datetime(updated_at, 'utc')
                               ELSE datetime(updated_at) END) > datetime('now', '-15 minutes')""",
                (vector_state["building_generation_id"], lexical_generation_id),
            ).fetchone()
            if building and building["state"] == "building":
                conn.commit()
                return {
                    "started": False, "busy": True,
                    "generation_id": vector_state["building_generation_id"],
                    "status": "building",
                }

        embedding_space_id = ensure_embedding_space(conn, space)
        if (vector_state and vector_state["active_generation_id"] and not force):
            active = conn.execute(
                """SELECT id FROM source_index_vector_generations
                   WHERE id = ? AND state = 'ready' AND lexical_generation_id = ?
                     AND content_sha256 = ? AND embedding_space_id = ?""",
                (vector_state["active_generation_id"], lexical_generation_id,
                 content_sha256, embedding_space_id),
            ).fetchone()
            if active:
                conn.commit()
                return {
                    "started": False, "busy": False, "reused": True,
                    "generation_id": active["id"], "status": "ready",
                }

        if vector_state and vector_state["building_generation_id"]:
            conn.execute(
                """UPDATE source_index_vector_generations
                   SET state = 'failed', error = ?, updated_at = ?
                   WHERE id = ? AND state = 'building'""",
                ("superseded by a newer vector attempt", datetime.now().isoformat(),
                 vector_state["building_generation_id"]),
            )
        expected = conn.execute(
            "SELECT COUNT(*) FROM source_index_chunks WHERE source_version_id = ? AND generation_id = ?",
            (source_version_id, lexical_generation_id),
        ).fetchone()[0]
        conn.execute(
            """INSERT INTO source_index_vector_generations
               (id, source_version_id, lexical_generation_id, content_sha256,
                embedding_space_id, state, expected_chunk_count, indexed_chunk_count)
               VALUES (?, ?, ?, ?, ?, 'building', ?, 0)""",
            (generation_id, source_version_id, lexical_generation_id, content_sha256,
             embedding_space_id, int(expected)),
        )
        conn.execute(
            """INSERT INTO source_index_vector_states
               (source_version_id, building_generation_id, last_lexical_generation_id,
                semantic_status, semantic_error, updated_at)
               VALUES (?, ?, ?, 'building', NULL, ?)
               ON CONFLICT(source_version_id) DO UPDATE SET
                   building_generation_id = excluded.building_generation_id,
                   last_lexical_generation_id = excluded.last_lexical_generation_id,
                   semantic_status = 'building', semantic_error = NULL,
                   updated_at = excluded.updated_at""",
            (source_version_id, generation_id, lexical_generation_id, datetime.now().isoformat()),
        )
        conn.commit()
        return {
            "started": True, "busy": False, "reused": False,
            "generation_id": generation_id, "status": "building",
            "expected_chunk_count": int(expected), "embedding_space_id": embedding_space_id,
        }
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def write_source_vector_batch(
    source_version_id: str,
    generation_id: str,
    lexical_generation_id: str,
    rows: list[tuple[str, bytes, int]],
) -> bool:
    """Persist one bounded batch only while this attempt still owns the build pointer."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        owner = conn.execute(
            """SELECT 1 FROM source_index_vector_states s
               JOIN source_index_vector_generations g ON g.id = s.building_generation_id
               WHERE s.source_version_id = ? AND s.building_generation_id = ?
                 AND g.state = 'building' AND g.lexical_generation_id = ?""",
            (source_version_id, generation_id, lexical_generation_id),
        ).fetchone()
        if not owner:
            conn.rollback()
            return False
        for chunk_id, vector_blob, ordinal in rows:
            inserted = conn.execute(
                """INSERT INTO source_index_vectors(vector_generation_id, chunk_id, vector_blob, ordinal)
                   SELECT ?, c.id, ?, ? FROM source_index_chunks c
                   WHERE c.id = ? AND c.source_version_id = ? AND c.generation_id = ?
                   ON CONFLICT(vector_generation_id, chunk_id) DO UPDATE SET
                     vector_blob = excluded.vector_blob, ordinal = excluded.ordinal""",
                (generation_id, vector_blob, int(ordinal), chunk_id,
                 source_version_id, lexical_generation_id),
            )
            if inserted.rowcount != 1:
                conn.rollback()
                return False
        count = conn.execute(
            "SELECT COUNT(*) FROM source_index_vectors WHERE vector_generation_id = ?",
            (generation_id,),
        ).fetchone()[0]
        conn.execute(
            "UPDATE source_index_vector_generations SET indexed_chunk_count = ?, updated_at = ? WHERE id = ?",
            (int(count), datetime.now().isoformat(), generation_id),
        )
        conn.commit()
        return True
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def finish_vector_generation(
    source_version_id: str,
    generation_id: str,
    lexical_generation_id: str,
    content_sha256: str,
) -> bool:
    """Verify complete coverage and atomically activate only the current attempt."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        generation = conn.execute(
            """SELECT * FROM source_index_vector_generations
               WHERE id = ? AND source_version_id = ?""",
            (generation_id, source_version_id),
        ).fetchone()
        owner = conn.execute(
            """SELECT 1 FROM source_index_vector_states
               WHERE source_version_id = ? AND building_generation_id = ?""",
            (source_version_id, generation_id),
        ).fetchone()
        manifest = conn.execute(
            """SELECT v.parsed_content, v.parse_status, s.status AS lexical_status,
                      s.current_content_sha256, s.active_generation_id,
                      g.status AS generation_status, g.content_sha256, g.chunk_spec
               FROM source_versions v
               JOIN source_index_states s ON s.source_version_id = v.id
               JOIN source_index_generations g ON g.id = s.active_generation_id
               WHERE v.id = ?""",
            (source_version_id,),
        ).fetchone()
        actual_hash = (
            hashlib.sha256((manifest["parsed_content"] or "").encode("utf-8")).hexdigest()
            if manifest else None
        )
        count = conn.execute(
            "SELECT COUNT(*) FROM source_index_vectors WHERE vector_generation_id = ?",
            (generation_id,),
        ).fetchone()[0] if generation else 0
        lexical_count = conn.execute(
            "SELECT COUNT(*) FROM source_index_chunks WHERE source_version_id = ? AND generation_id = ?",
            (source_version_id, lexical_generation_id),
        ).fetchone()[0]
        current = bool(
            generation and generation["state"] == "building" and owner and manifest
            and generation["lexical_generation_id"] == lexical_generation_id
            and generation["content_sha256"] == content_sha256
            and manifest["parse_status"] == "ready"
            and manifest["active_generation_id"] == lexical_generation_id
            and manifest["generation_status"] == "ready"
            and manifest["chunk_spec"] == CHUNK_SPEC
            and manifest["current_content_sha256"] == content_sha256
            and manifest["content_sha256"] == content_sha256
            and actual_hash == content_sha256
            and count == generation["expected_chunk_count"] == lexical_count
        )
        now = datetime.now().isoformat()
        if not current:
            if generation and generation["state"] == "building":
                conn.execute(
                    """UPDATE source_index_vector_generations
                       SET state = 'failed', error = ?, updated_at = ?
                       WHERE id = ? AND state = 'building'""",
                    ("vector generation was superseded or incomplete", now, generation_id),
                )
            if owner:
                conn.execute(
                    """UPDATE source_index_vector_states
                       SET building_generation_id = NULL, semantic_status = 'failed',
                           semantic_error = ?, updated_at = ?
                       WHERE source_version_id = ? AND building_generation_id = ?""",
                    ("vector generation was superseded or incomplete", now,
                     source_version_id, generation_id),
                )
            conn.commit()
            return False
        conn.execute(
            """UPDATE source_index_vector_generations
               SET state = 'ready', indexed_chunk_count = ?, error = NULL,
                   updated_at = ?, activated_at = ?
               WHERE id = ? AND state = 'building'""",
            (int(count), now, now, generation_id),
        )
        conn.execute(
            """UPDATE source_index_vector_states
               SET active_generation_id = ?, building_generation_id = NULL,
                   last_lexical_generation_id = ?, semantic_status = 'ready',
                   semantic_error = NULL, updated_at = ?
               WHERE source_version_id = ? AND building_generation_id = ?""",
            (generation_id, lexical_generation_id, now, source_version_id, generation_id),
        )
        conn.commit()
        return True
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def fail_vector_generation(source_version_id: str, generation_id: str, error: str) -> bool:
    """Fail an attempt without letting a superseded builder alter current state."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        now = datetime.now().isoformat()
        conn.execute(
            """UPDATE source_index_vector_generations
               SET state = 'failed', error = ?, updated_at = ?
               WHERE id = ? AND source_version_id = ? AND state = 'building'""",
            (error[:2000], now, generation_id, source_version_id),
        )
        cursor = conn.execute(
            """UPDATE source_index_vector_states
               SET building_generation_id = NULL, semantic_status = 'failed',
                   semantic_error = ?, updated_at = ?
               WHERE source_version_id = ? AND building_generation_id = ?""",
            (error[:2000], now, source_version_id, generation_id),
        )
        conn.commit()
        return cursor.rowcount == 1
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
