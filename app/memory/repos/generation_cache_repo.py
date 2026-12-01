"""Bounded SQLite storage for side-effect-free graph generation artifacts."""

from __future__ import annotations

import sqlite3
import time

from app.memory.database import get_connection


MAX_CACHE_ENTRIES = 96
MAX_CACHE_BYTES = 32 * 1024 * 1024
MAX_CACHE_ENTRY_BYTES = 4 * 1024 * 1024
CACHE_TTL_SECONDS = 30 * 24 * 60 * 60


def ensure_schema(conn: sqlite3.Connection) -> None:
    """Create only this repository's table and index; safe to call repeatedly."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS generation_cache (
               cache_key TEXT PRIMARY KEY,
               payload_json TEXT NOT NULL,
               payload_sha256 TEXT NOT NULL,
               payload_bytes INTEGER NOT NULL CHECK(payload_bytes >= 0),
               created_at REAL NOT NULL,
               last_accessed_at REAL NOT NULL
           )"""
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_generation_cache_accessed "
        "ON generation_cache(last_accessed_at, created_at)"
    )


def _prune(conn: sqlite3.Connection, now: float) -> None:
    conn.execute(
        "DELETE FROM generation_cache WHERE created_at < ?",
        (now - CACHE_TTL_SECONDS,),
    )
    conn.execute(
        """DELETE FROM generation_cache
           WHERE cache_key IN (
               SELECT cache_key FROM generation_cache
               ORDER BY last_accessed_at DESC, created_at DESC, cache_key DESC
               LIMIT -1 OFFSET ?
           )""",
        (MAX_CACHE_ENTRIES,),
    )
    total = conn.execute(
        "SELECT COALESCE(SUM(payload_bytes), 0) FROM generation_cache"
    ).fetchone()[0]
    while int(total or 0) > MAX_CACHE_BYTES:
        row = conn.execute(
            "SELECT cache_key, payload_bytes FROM generation_cache "
            "ORDER BY last_accessed_at ASC, created_at ASC, cache_key ASC LIMIT 1"
        ).fetchone()
        if row is None:
            break
        conn.execute("DELETE FROM generation_cache WHERE cache_key = ?", (row[0],))
        total = int(total or 0) - int(row[1] or 0)


def get_entry(cache_key: str, *, database_path: str | None = None) -> dict | None:
    conn = get_connection(database_path)
    try:
        with conn:
            ensure_schema(conn)
            now = time.time()
            _prune(conn, now)
            row = conn.execute(
                "SELECT cache_key, payload_json, payload_sha256, payload_bytes, "
                "created_at, last_accessed_at FROM generation_cache WHERE cache_key = ?",
                (cache_key,),
            ).fetchone()
            if row is None:
                return None
            if int(row["payload_bytes"] or 0) > MAX_CACHE_ENTRY_BYTES:
                conn.execute("DELETE FROM generation_cache WHERE cache_key = ?", (cache_key,))
                return None
            conn.execute(
                "UPDATE generation_cache SET last_accessed_at = ? WHERE cache_key = ?",
                (now, cache_key),
            )
            return dict(row)
    finally:
        conn.close()


def put_entry(
    cache_key: str,
    payload_json: str,
    payload_sha256: str,
    *,
    database_path: str | None = None,
) -> bool:
    payload_bytes = len(payload_json.encode("utf-8"))
    if payload_bytes > MAX_CACHE_ENTRY_BYTES:
        return False
    conn = get_connection(database_path)
    try:
        with conn:
            ensure_schema(conn)
            now = time.time()
            conn.execute(
                """INSERT INTO generation_cache
                   (cache_key, payload_json, payload_sha256, payload_bytes, created_at, last_accessed_at)
                   VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT(cache_key) DO UPDATE SET
                       payload_json = excluded.payload_json,
                       payload_sha256 = excluded.payload_sha256,
                       payload_bytes = excluded.payload_bytes,
                       created_at = excluded.created_at,
                       last_accessed_at = excluded.last_accessed_at""",
                (cache_key, payload_json, payload_sha256, payload_bytes, now, now),
            )
            _prune(conn, now)
        return True
    finally:
        conn.close()


def delete_entry(cache_key: str, *, database_path: str | None = None) -> None:
    conn = get_connection(database_path)
    try:
        with conn:
            ensure_schema(conn)
            conn.execute("DELETE FROM generation_cache WHERE cache_key = ?", (cache_key,))
    finally:
        conn.close()

