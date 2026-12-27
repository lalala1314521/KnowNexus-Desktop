"""整理扫描的有界读取、同一时点的候选输入和批量写入。事务由调用者管理。"""
from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass

_FEATURE_INSERT_CHUNK = 100
_INBOX_UPSERT_CHUNK = 150
_IN_CLAUSE_CHUNK = 500

_PENDING = {
    "source": """SELECT d.rowid, v.id, v.parsed_content
        FROM source_documents d JOIN source_versions v
          ON v.id=d.current_version_id AND v.source_id=d.id
        WHERE d.deleted_at IS NULL AND d.archived_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM organization_features f
                          WHERE f.kind='source' AND f.object_id=d.current_version_id)""",
    "note": """SELECT d.rowid, d.id, d.content FROM standalone_notes d
        WHERE d.deleted_at IS NULL AND d.source_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM organization_features f
                          WHERE f.kind='note' AND f.object_id=d.id)""",
}


def pending(conn: sqlite3.Connection, kind: str, after: int, limit: int):
    """行号是续扫提示。扫到尾部必须回绕，避免并发编辑或回滚遗留前段缺口。"""
    query = _PENDING[kind]
    rows = conn.execute(query + " AND d.rowid > ? ORDER BY d.rowid LIMIT ?", (after, limit)).fetchall()
    if len(rows) < limit:
        rows.extend(conn.execute(query + " AND d.rowid <= ? ORDER BY d.rowid LIMIT ?",
                                 (after, limit - len(rows))).fetchall())
    return rows


def insert_features_batch(conn: sqlite3.Connection, rows: list[tuple[str, str, str]]) -> None:
    """Batch-insert extracted feature payloads using multi-row INSERT statements."""
    if not rows:
        return
    for start in range(0, len(rows), _FEATURE_INSERT_CHUNK):
        chunk = rows[start : start + _FEATURE_INSERT_CHUNK]
        placeholders = ",".join("(?,?,?)" for _ in chunk)
        params: list[str] = []
        for kind, object_id, payload in chunk:
            params.extend((kind, object_id, payload))
        conn.execute(
            f"INSERT INTO organization_features(kind, object_id, features) VALUES {placeholders}",
            params,
        )


# 由全库展示和执行前局部复查共用。只读当前版本的元数据和紧凑特征，不复制正文。
_DOCS = """SELECT d.id,d.title,d.source_type,d.source_name,d.revision,v.id,v.content_hash,
                  d.id IN (SELECT i.item_id FROM space_items i JOIN spaces s ON s.id=i.space_id
                           WHERE i.item_type='source' AND s.deleted_at IS NULL),
                  f.features
           FROM source_documents d JOIN source_versions v ON v.id=d.current_version_id AND v.source_id=d.id
           LEFT JOIN organization_features f ON f.kind='source' AND f.object_id=v.id
           WHERE d.deleted_at IS NULL AND d.archived_at IS NULL"""
_SPACES = "SELECT id,name,created_at FROM spaces WHERE deleted_at IS NULL"
_TAGS = """SELECT g.source_version_id,g.tags FROM knowledge_graphs g
           JOIN source_documents d ON d.id=g.source_id AND d.current_version_id=g.source_version_id
           WHERE g.deleted_at IS NULL AND g.archived_at IS NULL AND g.source_detached_at IS NULL
             AND g.tags IS NOT NULL AND g.tags != '[]'"""
_NOTES = """SELECT n.id,n.title,f.features FROM standalone_notes n
            LEFT JOIN organization_features f ON f.kind='note' AND f.object_id=n.id
            WHERE n.deleted_at IS NULL AND n.source_id IS NULL"""
_CONCEPTS = """SELECT c.id,c.canonical_label,a.alias
               FROM (SELECT DISTINCT concept_id FROM galaxy_current_mentions WHERE concept_id IS NOT NULL) m
               JOIN concepts c ON c.id=m.concept_id LEFT JOIN concept_aliases a ON a.concept_id=c.id"""


@dataclass(frozen=True)
class Inputs:
    docs: tuple
    spaces: tuple
    tags: tuple
    notes: tuple
    concepts: tuple


# 各组独立有序。UNION ALL 将一次只读快照流式送入 Python，避免拼接全库大字符串。
_GROUPS = (
    (_DOCS, 9, "d.id"), (_SPACES, 3, "id"), (_TAGS, 2, "g.id"),
    (_NOTES, 3, "n.id"), (_CONCEPTS, 3, "c.id,a.alias"),
)
_SCAN = " UNION ALL ".join(
    f"SELECT {index}, t.*{',NULL' * (9 - width)} FROM ({sql} ORDER BY {order}) t"
    for index, (sql, width, order) in enumerate(_GROUPS)
)


def snapshot(conn: sqlite3.Connection) -> Inputs | None:
    groups = [[] for _ in _GROUPS]
    for row in conn.execute(_SCAN):
        kind = row[0]
        values = row[1:1 + _GROUPS[kind][1]]
        if kind in (0, 3) and values[-1] is None:
            return None  # 快照内仍有待提取的当前资料或随记，禁止发布部分候选。
        groups[kind].append(values)
    return Inputs(*(tuple(group) for group in groups))


def selected_inputs(conn: sqlite3.Connection, scopes: list[list]) -> Inputs:
    ids = json.dumps([key for _, key, _ in scopes])
    notes = [key for kind, _, key in scopes if kind == "link"]
    need_spaces = any(kind == "space" for kind, _, _ in scopes)

    def read(query, params=()):
        return tuple(map(tuple, conn.execute(query, params)))

    return Inputs(
        read(_DOCS + " AND d.id IN (SELECT value FROM json_each(?)) ORDER BY d.id", (ids,)),
        read(_SPACES + " ORDER BY id") if need_spaces else (),
        read(_TAGS + " AND g.source_id IN (SELECT value FROM json_each(?))", (ids,)) if need_spaces else (),
        read(_NOTES + " AND f.features IS NOT NULL AND n.id IN (SELECT value FROM json_each(?)) ORDER BY n.id",
             (json.dumps(notes),)) if notes else (),
        (),
    )


def fetch_all_active_source_titles(conn: sqlite3.Connection) -> list[tuple[str, str]]:
    rows = conn.execute(
        """SELECT id, title FROM source_documents
           WHERE deleted_at IS NULL AND archived_at IS NULL AND current_version_id IS NOT NULL"""
    ).fetchall()
    return [(str(r[0]), str(r[1])) for r in rows]


def fetch_inbox_and_history(
    conn: sqlite3.Connection,
) -> tuple[dict[str, tuple[str, str, str]], list[dict]]:
    """Read organization_inbox once, returning pending/state lookup and formatted history."""
    existing: dict[str, tuple[str, str, str]] = {}
    history_rows: list[tuple[int, int, str, int | None, str]] = []
    for row in conn.execute(
        """SELECT rowid, signature, id, snapshot, state, batch_id, applied_at, undone_at, effect_json
           FROM organization_inbox"""
    ):
        existing[str(row[1])] = (str(row[2]), str(row[3]), str(row[4]))
        if row[5] is not None:
            history_rows.append((int(row[6] or 0), int(row[0]), str(row[5]), row[7], str(row[8])))
    history_rows.sort(key=lambda item: (item[0], item[1]), reverse=True)
    batches: dict[str, dict] = {}
    for applied_at, _, batch_id, undone_at, effect_json in history_rows:
        batch = batches.setdefault(
            batch_id,
            {"id": batch_id, "created_at": applied_at, "undone_at": undone_at, "items": []},
        )
        batch["items"].append(json.loads(effect_json)["item"])
    return existing, list(batches.values())


def fetch_history(conn: sqlite3.Connection, batch_id: str | None = None) -> list[dict]:
    batches: dict[str, dict] = {}
    query = "SELECT batch_id, applied_at, undone_at, effect_json FROM organization_inbox WHERE batch_id IS NOT NULL"
    params: tuple = ()
    if batch_id is not None:
        query += " AND batch_id = ?"
        params = (batch_id,)
    for row in conn.execute(query + " ORDER BY applied_at DESC, rowid DESC", params):
        batch = batches.setdefault(
            row[0],
            {"id": row[0], "created_at": row[1], "undone_at": row[2], "items": []},
        )
        batch["items"].append(json.loads(row[3])["item"])
    return list(batches.values())


def upsert_pending_inbox_batch(
    conn: sqlite3.Connection,
    rows: list[tuple[str, str, str, str]],
) -> None:
    """Batch-upsert pending organization_inbox entries (id, signature, snapshot, scope_json)."""
    if not rows:
        return
    for start in range(0, len(rows), _INBOX_UPSERT_CHUNK):
        chunk = rows[start : start + _INBOX_UPSERT_CHUNK]
        placeholders = ",".join("(?,?,?,'pending',?)" for _ in chunk)
        params: list[str] = []
        for identifier, signature, snapshot, scope_json in chunk:
            params.extend((identifier, signature, snapshot, scope_json))
        conn.execute(
            f"""INSERT INTO organization_inbox(id, signature, snapshot, state, scope_json)
                VALUES {placeholders}
                ON CONFLICT(signature) DO UPDATE SET
                    id = excluded.id,
                    snapshot = excluded.snapshot,
                    scope_json = excluded.scope_json
                WHERE state = 'pending'""",
            params,
        )


def delete_pending_inbox_batch(conn: sqlite3.Connection, ids: list[str]) -> None:
    """Batch-delete obsolete pending inbox rows."""
    if not ids:
        return
    for start in range(0, len(ids), _IN_CLAUSE_CHUNK):
        chunk = ids[start : start + _IN_CLAUSE_CHUNK]
        placeholders = ",".join("?" for _ in chunk)
        conn.execute(
            f"DELETE FROM organization_inbox WHERE state = 'pending' AND id IN ({placeholders})",
            chunk,
        )
