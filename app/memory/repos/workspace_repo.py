"""桌面与工作台本地持久化仓储：空间、独立笔记、批注扩展、双链、白板叠加层、布局与问答会话。"""

from __future__ import annotations

import json
import sqlite3
import uuid
from contextlib import closing, nullcontext
from datetime import datetime, timezone
from typing import Any, Literal

from app.memory.database import (
    write_transaction,
    delete_workspace_fts,
    get_connection,
    upsert_workspace_fts,
)

_VALID_NOTE_COLORS = frozenset({"amber", "emerald", "sky", "rose"})
_VALID_HIGHLIGHT_STYLES = frozenset({
    "highlight",
    "solid-underline",
    "wavy-underline",
    "dashed-underline",
})
_VALID_SPACE_ITEM_TYPES = frozenset({"source", "graph", "note", "annotation"})
_VALID_LINK_TYPES = frozenset({"annotation", "note", "concept", "source", "graph"})


class NoteFieldConflictError(RuntimeError):
    """A field being edited changed since it was read."""


class SpaceAlreadyExistsError(ValueError):
    """Raised when creating a space with an explicit custom ID that already exists."""

    def __init__(self, message: str, *, space_id: str, in_trash: bool = False):
        super().__init__(message)
        self.space_id = space_id
        self.in_trash = in_trash


class BoardVersionConflictError(RuntimeError):
    """Raised when board_overlays optimistic concurrency version check fails."""

    def __init__(self, graph_id: str, expected_version: int, current_version: int):
        super().__init__(
            f"白板 {graph_id} 版本冲突：期望 v{expected_version}，当前为 v{current_version}"
        )
        self.graph_id = graph_id
        self.expected_version = expected_version
        self.current_version = current_version


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _clean_tags(tags: list[str] | None) -> list[str]:
    result: list[str] = []
    seen: set[str] = set()
    for raw in tags or []:
        cleaned = str(raw or "").strip().strip("#").strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            result.append(cleaned)
    return result


def _parse_json(raw: str | None, fallback: Any) -> Any:
    if not raw:
        return fallback
    try:
        return json.loads(raw)
    except (ValueError, TypeError):
        return fallback


def _space_row_to_dict(row: sqlite3.Row, items: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "icon": row["icon"] or "folder",
        "color": row["color"] or "amber",
        "description": row["description"] or "",
        "sort_order": int(row["sort_order"] or 0),
        "items": items,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _note_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"] or "",
        "content": row["content"] or "",
        "color": row["color"] or "amber",
        "tags": _parse_json(row["tags_json"], []),
        "pinned": bool(row["pinned"]),
        "source_id": row["source_id"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _link_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "from_type": row["from_type"],
        "from_id": row["from_id"],
        "to_type": row["to_type"],
        "to_id": row["to_id"],
        "relation_label": row["relation_label"] or "",
        "created_at": row["created_at"],
    }


def _board_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "graph_id": row["graph_id"],
        "payload": _parse_json(row["payload_json"], {}),
        "version": int(row["version"] or 1),
        "updated_at": row["updated_at"],
    }


def _layout_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "layout_key": row["layout_key"],
        "payload": _parse_json(row["payload_json"], {}),
        "updated_at": row["updated_at"],
    }


def _ask_session_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "thread_id": row["thread_id"],
        "title": row["title"] or "",
        "scope": _parse_json(row["scope_json"], {}),
        "messages": _parse_json(row["messages_json"], []),
        "updated_at": row["updated_at"],
    }


def _vault_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "folder_path": row["folder_path"],
        "enabled": bool(row["enabled"]),
        "last_scanned_at": row["last_scanned_at"],
        "created_at": row["created_at"],
    }


# ---------------------------------------------------------------------------
# Spaces & Space Items
# ---------------------------------------------------------------------------


def _reader(connection: sqlite3.Connection | None):
    """Borrow the snapshot transaction, or own and close a standalone reader."""
    return nullcontext(connection) if connection is not None else closing(get_connection())


def list_spaces(*, connection: sqlite3.Connection | None = None) -> list[dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            """SELECT id, name, icon, color, description, sort_order, created_at, updated_at
               FROM spaces
               WHERE deleted_at IS NULL
               ORDER BY sort_order ASC, created_at ASC, id ASC"""
        ).fetchall()
        item_rows = conn.execute(
            """SELECT space_id, item_type, item_id, added_at
               FROM space_items
               WHERE (item_type, item_id) NOT IN (SELECT kind, id FROM workspace_hidden_items)
               ORDER BY added_at ASC"""
        ).fetchall()
        grouped: dict[str, list[dict[str, Any]]] = {}
        for item in item_rows:
            grouped.setdefault(item["space_id"], []).append({
                "item_type": item["item_type"],
                "item_id": item["item_id"],
                "added_at": item["added_at"],
            })
        return [_space_row_to_dict(row, grouped.get(row["id"], [])) for row in rows]


def create_space(
    name: str,
    *,
    icon: str = "folder",
    color: str = "amber",
    description: str = "",
    sort_order: int = 0,
    space_id: str | None = None,
    connection: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    clean_name = (name or "").strip()
    if not clean_name:
        raise ValueError("空间名称不能为空")
    sid = (space_id or "").strip() or f"spc_{uuid.uuid4().hex[:12]}"
    now = _now()
    with write_transaction(connection) as conn:
        try:
            conn.execute(
                """INSERT INTO spaces (id, name, icon, color, description, sort_order, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (sid, clean_name, icon or "folder", color or "amber", description or "", int(sort_order), now, now),
            )
        except sqlite3.IntegrityError:
            existing = conn.execute(
                "SELECT deleted_at FROM spaces WHERE id = ?",
                (sid,),
            ).fetchone()
            if existing is not None:
                in_trash = existing["deleted_at"] is not None
                msg = (
                    "该专题空间 ID 已在回收站中，请恢复原空间或改用新 ID"
                    if in_trash
                    else "专题空间 ID 已存在，请改用其他 ID"
                )
                raise SpaceAlreadyExistsError(msg, space_id=sid, in_trash=in_trash) from None
            raise
        upsert_workspace_fts(conn, "space", sid, clean_name, "")
        row = conn.execute(
            "SELECT id, name, icon, color, description, sort_order, created_at, updated_at FROM spaces WHERE id = ?",
            (sid,),
        ).fetchone()
        return _space_row_to_dict(row, [])


def update_space(
    space_id: str,
    *,
    name: str | None = None,
    icon: str | None = None,
    color: str | None = None,
    description: str | None = None,
    sort_order: int | None = None,
) -> dict[str, Any] | None:
    with write_transaction() as conn:
        row = conn.execute(
            "SELECT id, name, icon, color, description, sort_order, created_at, updated_at FROM spaces WHERE id = ? AND deleted_at IS NULL",
            (space_id,),
        ).fetchone()
        if not row:
            return None
        next_name = (name.strip() if name is not None else row["name"])
        if not next_name:
            raise ValueError("空间名称不能为空")
        next_icon = icon if icon is not None else row["icon"]
        next_color = color if color is not None else row["color"]
        next_desc = description if description is not None else row["description"]
        next_order = int(sort_order) if sort_order is not None else int(row["sort_order"])
        now = _now()
        conn.execute(
            """UPDATE spaces
               SET name = ?, icon = ?, color = ?, description = ?, sort_order = ?, updated_at = ?
               WHERE id = ? AND deleted_at IS NULL""",
            (next_name, next_icon, next_color, next_desc, next_order, now, space_id),
        )
        upsert_workspace_fts(conn, "space", space_id, next_name, "")
        updated = conn.execute(
            "SELECT id, name, icon, color, description, sort_order, created_at, updated_at FROM spaces WHERE id = ?",
            (space_id,),
        ).fetchone()
        items = [
            {
                "item_type": r["item_type"],
                "item_id": r["item_id"],
                "added_at": r["added_at"],
            }
            for r in conn.execute(
                """SELECT item_type, item_id, added_at FROM space_items WHERE space_id = ?
                   AND (item_type, item_id) NOT IN (SELECT kind, id FROM workspace_hidden_items)
                   ORDER BY added_at ASC""",
                (space_id,),
            ).fetchall()
        ]
        return _space_row_to_dict(updated, items)


def reorder_spaces(space_ids: list[str]) -> list[dict[str, Any]]:
    """Atomically update sort_order for active spaces in a single SQLite transaction."""
    clean_ids = []
    seen: set[str] = set()
    for raw in space_ids:
        sid = str(raw or "").strip()
        if sid and sid not in seen:
            seen.add(sid)
            clean_ids.append(sid)
    now = _now()
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        for idx, sid in enumerate(clean_ids):
            conn.execute(
                "UPDATE spaces SET sort_order = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
                (idx, now, sid),
            )
        conn.commit()
    except BaseException:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()
    return list_spaces()


def delete_space(space_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            "UPDATE spaces SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
            (_now(), _now(), space_id),
        )
        if cursor.rowcount > 0:
            delete_workspace_fts(conn, "space", space_id)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


class SpaceNameConflictError(ValueError):
    """Raised when restoring a soft-deleted space collides with an active space name."""


def restore_space(space_id: str) -> bool:
    conn = get_connection()
    try:
        target = conn.execute(
            "SELECT id, name FROM spaces WHERE id = ? AND deleted_at IS NOT NULL",
            (space_id,),
        ).fetchone()
        if not target:
            return False
        name = str(target["name"] or "").strip()
        if name:
            conflict = conn.execute(
                "SELECT id FROM spaces WHERE deleted_at IS NULL AND id != ? AND LOWER(TRIM(name)) = LOWER(?)",
                (space_id, name),
            ).fetchone()
            if conflict:
                raise SpaceNameConflictError(f"已存在同名专题空间「{name}」，请先重命名现有空间后再恢复。")
        cursor = conn.execute(
            "UPDATE spaces SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL",
            (_now(), space_id),
        )
        if cursor.rowcount > 0:
            upsert_workspace_fts(conn, "space", space_id, target["name"], "")
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


ALLOWED_TRASH_RETENTION_DAYS = (0, 7, 30, 90)
TRASH_SETTINGS_LAYOUT_KEY = "trash_settings"


def get_trash_retention_days() -> int:
    record = get_window_layout(TRASH_SETTINGS_LAYOUT_KEY)
    if not record:
        return 30
    payload = record.get("payload") or {}
    raw = payload.get("retention_days")
    if isinstance(raw, int) and raw in ALLOWED_TRASH_RETENTION_DAYS:
        return raw
    return 30


def set_trash_retention_days(days: int) -> int:
    if days not in ALLOWED_TRASH_RETENTION_DAYS:
        raise ValueError("保留天数仅支持 7、30、90 天或 0（永不自动清理）")
    upsert_window_layout(TRASH_SETTINGS_LAYOUT_KEY, {"retention_days": int(days)})
    return int(days)


def list_deleted_spaces(*, limit: int = 200) -> list[dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, name, icon, color, description, sort_order, created_at, updated_at, deleted_at
               FROM spaces
               WHERE deleted_at IS NOT NULL
               ORDER BY deleted_at DESC, id DESC
               LIMIT ?""",
            (int(limit),),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def purge_space(space_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            "DELETE FROM spaces WHERE id = ? AND deleted_at IS NOT NULL", (space_id,)
        )
        if cursor.rowcount > 0:
            delete_workspace_fts(conn, "space", space_id)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def purge_expired_spaces(cutoff_iso: str | None) -> int:
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        # An explicit empty-trash request has no age cutoff.
        condition = "deleted_at IS NOT NULL AND (? IS NULL OR datetime(deleted_at) < datetime(?))"
        rows = conn.execute(
            f"SELECT id FROM spaces WHERE {condition}", (cutoff_iso, cutoff_iso),
        ).fetchall()
        for row in rows:
            delete_workspace_fts(conn, "space", str(row["id"]))
        cursor = conn.execute(
            f"DELETE FROM spaces WHERE {condition}", (cutoff_iso, cutoff_iso),
        )
        conn.commit()
        return int(cursor.rowcount)
    finally:
        conn.close()


def replace_space_items(
    space_id: str,
    items: list[dict[str, str]],
    *,
    sources_only: bool = False,
    source_delta: Literal["add", "remove"] | None = None,
) -> dict[str, Any] | None:
    if source_delta is not None and (not sources_only or source_delta not in ("add", "remove")):
        raise ValueError("资料增删仅支持仅资料模式中的 add 或 remove。")
    normalized = [
        (str(item.get("item_type") or "").strip(), str(item.get("item_id") or "").strip())
        for item in items
    ]
    if sources_only and any(item_type != "source" for item_type, _ in normalized):
        raise ValueError("仅替换资料时不能提交其他类型的专题成员。")
    if source_delta is not None and any(not item_id for _, item_id in normalized):
        raise ValueError("资料 ID 不能为空。")
    unique_items = dict.fromkeys(
        (item_type, item_id) for item_type, item_id in normalized
        if item_type in _VALID_SPACE_ITEM_TYPES and item_id
    )
    requested_ids = json.dumps([item_id for _, item_id in unique_items]) if sources_only else "[]"

    with write_transaction() as conn:
        row = conn.execute(
            "SELECT id, name, icon, color, description, sort_order, created_at, updated_at FROM spaces WHERE id = ? AND deleted_at IS NULL",
            (space_id,),
        ).fetchone()
        if not row:
            return None
        now = _now()
        if source_delta != "add":
            # A removal targets requested IDs. A replacement keeps those IDs.
            conn.execute(
                """DELETE FROM space_items WHERE space_id = ?
                   AND (item_type, item_id) NOT IN (SELECT kind, id FROM workspace_hidden_items)
                   AND (NOT ? OR (
                       item_type = 'source'
                       AND item_id NOT IN (SELECT id FROM source_documents WHERE archived_at IS NOT NULL)
                       AND (item_id IN (SELECT value FROM json_each(?))) = ?
                   ))""",
                (space_id, sources_only, requested_ids, source_delta == "remove"),
            )
        if source_delta != "remove":
            conn.executemany(
                """INSERT OR IGNORE INTO space_items (space_id, item_type, item_id, added_at)
                   SELECT ?, ?, ?, ?
                   WHERE NOT ? OR NOT EXISTS (
                       SELECT 1 FROM source_documents
                       WHERE id = ? AND (archived_at IS NOT NULL OR deleted_at IS NOT NULL)
                   )""",
                ((space_id, item_type, item_id, now, sources_only, item_id)
                 for item_type, item_id in unique_items),
            )
        conn.execute("UPDATE spaces SET updated_at = ? WHERE id = ?", (now, space_id))
        updated = conn.execute(
            "SELECT id, name, icon, color, description, sort_order, created_at, updated_at FROM spaces WHERE id = ?",
            (space_id,),
        ).fetchone()
        saved_items = [
            {
                "item_type": r["item_type"],
                "item_id": r["item_id"],
                "added_at": r["added_at"],
            }
            for r in conn.execute(
                """SELECT item_type, item_id, added_at FROM space_items WHERE space_id = ?
                   AND (item_type, item_id) NOT IN (SELECT kind, id FROM workspace_hidden_items)
                   ORDER BY added_at ASC""",
                (space_id,),
            ).fetchall()
        ]
        return _space_row_to_dict(updated, saved_items)


# ---------------------------------------------------------------------------
# Standalone Notes
# ---------------------------------------------------------------------------


def list_standalone_notes(*, limit: int = 500, connection: sqlite3.Connection | None = None) -> list[dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            """SELECT id, title, content, color, tags_json, pinned, source_id, created_at, updated_at
               FROM standalone_notes
               WHERE deleted_at IS NULL
               ORDER BY pinned DESC, updated_at DESC, id DESC
               LIMIT ?""",
            (int(limit),),
        ).fetchall()
        return [_note_row_to_dict(row) for row in rows]


def create_standalone_note(
    content: str,
    *,
    title: str = "",
    color: str = "amber",
    tags: list[str] | None = None,
    pinned: bool = False,
    source_id: str | None = None,
    space_id: str | None = None,
    note_id: str | None = None,
    connection: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    clean_content = (content or "").strip()
    clean_title = (title or "").strip()
    if not clean_content and not clean_title:
        raise ValueError("笔记标题与内容不能同时为空")
    clean_color = color if color in _VALID_NOTE_COLORS else "amber"
    clean_tags = _clean_tags(tags)
    clean_space = (space_id or "").strip() or None
    nid = (note_id or "").strip() or f"note_{uuid.uuid4().hex[:12]}"
    now = _now()
    with write_transaction(connection) as conn:
        if note_id:
            existing = conn.execute(
                "SELECT deleted_at FROM standalone_notes WHERE id = ?", (nid,)
            ).fetchone()
            if existing:
                if existing["deleted_at"] is not None:
                    raise ValueError("笔记已移至回收站，请先恢复")
                raise ValueError("笔记 ID 已存在，请刷新后再编辑")
        if clean_space:
            space_row = conn.execute(
                "SELECT id FROM spaces WHERE id = ? AND deleted_at IS NULL",
                (clean_space,),
            ).fetchone()
            if not space_row:
                raise ValueError("指定的专题空间不存在或已被删除")
        resolved_source = None
        if source_id:
            found = conn.execute(
                "SELECT id FROM source_documents WHERE id = ?", (source_id,)
            ).fetchone()
            if found:
                resolved_source = source_id
        conn.execute(
            """INSERT INTO standalone_notes
                   (id, title, content, color, tags_json, pinned, source_id, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                nid,
                clean_title,
                clean_content,
                clean_color,
                json.dumps(clean_tags, ensure_ascii=False),
                1 if pinned else 0,
                resolved_source,
                now,
                now,
            ),
        )
        if clean_space:
            conn.execute(
                """INSERT OR IGNORE INTO space_items (space_id, item_type, item_id, added_at)
                   VALUES (?, 'note', ?, ?)""",
                (clean_space, nid, now),
            )
        upsert_workspace_fts(conn, "note", nid, clean_title, clean_content)
        row = conn.execute(
            """SELECT id, title, content, color, tags_json, pinned, source_id, created_at, updated_at
               FROM standalone_notes WHERE id = ?""",
            (nid,),
        ).fetchone()
        result = _note_row_to_dict(row)
        if clean_space:
            result["space_id"] = clean_space
        return result


def get_standalone_note(note_id: str) -> dict[str, Any] | None:
    with closing(get_connection()) as conn:
        row = conn.execute(
            "SELECT * FROM standalone_notes WHERE id = ? AND deleted_at IS NULL", (note_id,),
        ).fetchone()
        return _note_row_to_dict(row) if row else None


def update_standalone_note(
    note_id: str,
    *,
    title: str | None = None,
    content: str | None = None,
    color: str | None = None,
    tags: list[str] | None = None,
    pinned: bool | None = None,
    expected: dict[str, Any] | None = None,
    connection: sqlite3.Connection | None = None,
) -> dict[str, Any] | None:
    with write_transaction(connection) as conn:
        row = conn.execute(
            """SELECT id, title, content, color, tags_json, pinned, source_id, created_at, updated_at
               FROM standalone_notes WHERE id = ? AND deleted_at IS NULL""",
            (note_id,),
        ).fetchone()
        if not row:
            return None
        next_title = title.strip() if title is not None else row["title"]
        next_content = content.strip() if content is not None else row["content"]
        next_color = (
            color if color in _VALID_NOTE_COLORS else row["color"]
        ) if color is not None else row["color"]
        next_tags_json = (
            json.dumps(_clean_tags(tags), ensure_ascii=False)
            if tags is not None
            else row["tags_json"]
        )
        next_pinned = (1 if pinned else 0) if pinned is not None else int(row["pinned"])
        if expected is not None:
            changed = {"title": title, "content": content, "color": color, "tags": tags, "pinned": pinned}
            if not expected or expected.keys() != {k for k, v in changed.items() if v is not None}:
                raise ValueError("笔记原值必须与本次修改的字段一一对应")
            current = _note_row_to_dict(row)
            target = {
                "title": next_title, "content": next_content, "color": next_color,
                "tags": _parse_json(next_tags_json, []), "pinned": bool(next_pinned),
            }
            # Compare under the same write lock as the note and FTS updates. A
            # replay after a lost response is safe when the intent already holds.
            labels = {"title": "标题", "content": "正文", "color": "颜色", "tags": "标签", "pinned": "置顶"}
            conflicts = [labels[k] for k, old in expected.items()
                         if current[k] != old and current[k] != target[k]]
            if conflicts:
                raise NoteFieldConflictError(f"笔记的{'、'.join(conflicts)}已在其他窗口修改")
            if all(current[k] == target[k] for k in expected):
                return current
        if not next_title and not next_content:
            raise ValueError("笔记标题与内容不能同时为空")
        now = _now()
        conn.execute(
            """UPDATE standalone_notes
               SET title = ?, content = ?, color = ?, tags_json = ?, pinned = ?, updated_at = ?
               WHERE id = ? AND deleted_at IS NULL""",
            (next_title, next_content, next_color, next_tags_json, next_pinned, now, note_id),
        )
        upsert_workspace_fts(conn, "note", note_id, next_title, next_content)
        updated = conn.execute(
            """SELECT id, title, content, color, tags_json, pinned, source_id, created_at, updated_at
               FROM standalone_notes WHERE id = ?""",
            (note_id,),
        ).fetchone()
        return _note_row_to_dict(updated)


def delete_standalone_note(note_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            """UPDATE standalone_notes
               SET deleted_at = ?, updated_at = ?
               WHERE id = ? AND deleted_at IS NULL""",
            (_now(), _now(), note_id),
        )
        if cursor.rowcount > 0:
            delete_workspace_fts(conn, "note", note_id)
        # Links and space membership are kept so a restore brings the note back
        # with its context; active readers filter links whose endpoint is deleted.
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def restore_standalone_note(note_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            """UPDATE standalone_notes
               SET deleted_at = NULL, updated_at = ?
               WHERE id = ? AND deleted_at IS NOT NULL""",
            (_now(), note_id),
        )
        if cursor.rowcount > 0:
            restored = conn.execute(
                "SELECT title, content FROM standalone_notes WHERE id = ? AND deleted_at IS NULL",
                (note_id,),
            ).fetchone()
            if restored is not None:
                upsert_workspace_fts(conn, "note", note_id, restored["title"], restored["content"])
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def list_deleted_standalone_notes(*, limit: int = 200) -> list[dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, title, content, color, tags_json, pinned, source_id, created_at, updated_at, deleted_at
               FROM standalone_notes
               WHERE deleted_at IS NOT NULL
               ORDER BY deleted_at DESC, id DESC
               LIMIT ?""",
            (int(limit),),
        ).fetchall()
        return [{**_note_row_to_dict(row), "deleted_at": row["deleted_at"]} for row in rows]
    finally:
        conn.close()


def purge_standalone_note(note_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            "DELETE FROM standalone_notes WHERE id = ? AND deleted_at IS NOT NULL", (note_id,)
        )
        if cursor.rowcount > 0:
            conn.execute(
                """DELETE FROM note_links
                   WHERE (from_type = 'note' AND from_id = ?)
                      OR (to_type = 'note' AND to_id = ?)""",
                (note_id, note_id),
            )
            conn.execute(
                "DELETE FROM space_items WHERE item_type = 'note' AND item_id = ?",
                (note_id,),
            )
            delete_workspace_fts(conn, "note", note_id)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def purge_expired_standalone_notes(cutoff_iso: str | None) -> int:
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        # An explicit empty-trash request has no age cutoff.
        condition = "deleted_at IS NOT NULL AND (? IS NULL OR datetime(deleted_at) < datetime(?))"
        rows = conn.execute(
            f"SELECT id FROM standalone_notes WHERE {condition}", (cutoff_iso, cutoff_iso),
        ).fetchall()
        for row in rows:
            conn.execute(
                """DELETE FROM note_links
                   WHERE (from_type = 'note' AND from_id = ?)
                      OR (to_type = 'note' AND to_id = ?)""",
                (row["id"], row["id"]),
            )
            conn.execute(
                "DELETE FROM space_items WHERE item_type = 'note' AND item_id = ?",
                (row["id"],),
            )
            delete_workspace_fts(conn, "note", str(row["id"]))
        cursor = conn.execute(
            f"DELETE FROM standalone_notes WHERE {condition}", (cutoff_iso, cutoff_iso),
        )
        conn.commit()
        return int(cursor.rowcount)
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Annotation Extensions (tags & pin state)
# ---------------------------------------------------------------------------


def trash_page(limit: int, offset: int) -> tuple[list[dict], int]:
    """Page all five types in a single snapshot, fetching full details only for this page."""
    identities = """
        SELECT 'note' AS kind, id, deleted_at FROM standalone_notes WHERE deleted_at IS NOT NULL
        UNION ALL SELECT 'annotation', id, deleted_at FROM source_annotations WHERE deleted_at IS NOT NULL
        UNION ALL SELECT 'space', id, deleted_at FROM spaces WHERE deleted_at IS NOT NULL
        UNION ALL SELECT 'source', id, deleted_at FROM source_documents WHERE deleted_at IS NOT NULL
        UNION ALL SELECT 'graph', id, deleted_at FROM knowledge_graphs WHERE deleted_at IS NOT NULL
    """
    conn = get_connection()
    try:
        conn.execute("BEGIN")
        total = conn.execute(f"SELECT COUNT(*) FROM ({identities})").fetchone()[0]
        rows = conn.execute(
            f"""WITH page AS (
                    SELECT * FROM ({identities})
                    ORDER BY replace(deleted_at,'T',' ') DESC, id DESC, kind LIMIT ? OFFSET ?
                )
                SELECT p.*, COALESCE(n.title, g.title, s.title) AS title, n.content,
                       COALESCE(g.description, sp.description) AS description, sp.name,
                       COALESCE(g.source_name, s.source_name) AS source_name, s.source_type,
                       a.quote, a.note, a.source_id, a.source_version_id, d.title AS source_title
                FROM page p
                LEFT JOIN standalone_notes n ON p.kind='note' AND n.id=p.id
                LEFT JOIN spaces sp ON p.kind='space' AND sp.id=p.id
                LEFT JOIN source_documents s ON p.kind='source' AND s.id=p.id
                LEFT JOIN knowledge_graphs g ON p.kind='graph' AND g.id=p.id
                LEFT JOIN source_annotations a ON p.kind='annotation' AND a.id=p.id
                LEFT JOIN source_documents d ON d.id=a.source_id
                ORDER BY replace(p.deleted_at,'T',' ') DESC, p.id DESC, p.kind""",
            (limit, offset),
        ).fetchall()
        return [dict(row) for row in rows], total
    finally:
        conn.close()


def list_annotation_extensions(*, connection: sqlite3.Connection | None = None) -> dict[str, dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            """SELECT ae.annotation_id, ae.style, ae.tags_json, ae.pinned, ae.updated_at
               FROM annotation_extensions ae
               JOIN source_annotations a ON a.id = ae.annotation_id
               JOIN source_documents d ON d.id = a.source_id
               WHERE a.deleted_at IS NULL AND d.deleted_at IS NULL"""
        ).fetchall()
        return {
            row["annotation_id"]: {
                "annotation_id": row["annotation_id"],
                "style": row["style"] or "highlight",
                "tags": _parse_json(row["tags_json"], []),
                "pinned": bool(row["pinned"]),
                "updated_at": row["updated_at"],
            }
            for row in rows
        }


def upsert_annotation_extension(
    annotation_id: str,
    *,
    style: str | None = None,
    tags: list[str] | None = None,
    pinned: bool | None = None,
) -> dict[str, Any] | None:
    with write_transaction() as conn:
        ann = conn.execute(
            "SELECT id FROM source_annotations WHERE id = ? AND deleted_at IS NULL",
            (annotation_id,),
        ).fetchone()
        if not ann:
            return None
        existing = conn.execute(
            "SELECT style, tags_json, pinned FROM annotation_extensions WHERE annotation_id = ?",
            (annotation_id,),
        ).fetchone()
        next_style = (
            style if style in _VALID_HIGHLIGHT_STYLES else (existing["style"] if existing else "highlight")
        ) if style is not None else (existing["style"] if existing else "highlight")
        next_tags = (
            _clean_tags(tags)
            if tags is not None
            else (_parse_json(existing["tags_json"], []) if existing else [])
        )
        next_pinned = (
            bool(pinned)
            if pinned is not None
            else (bool(existing["pinned"]) if existing else False)
        )
        now = _now()
        conn.execute(
            """INSERT INTO annotation_extensions (annotation_id, style, tags_json, pinned, updated_at)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(annotation_id) DO UPDATE SET
                   style = excluded.style,
                   tags_json = excluded.tags_json,
                   pinned = excluded.pinned,
                   updated_at = excluded.updated_at""",
            (
                annotation_id,
                next_style,
                json.dumps(next_tags, ensure_ascii=False),
                1 if next_pinned else 0,
                now,
            ),
        )
        return {
            "annotation_id": annotation_id,
            "style": next_style,
            "tags": next_tags,
            "pinned": next_pinned,
            "updated_at": now,
        }


def delete_annotation_extension(annotation_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            "DELETE FROM annotation_extensions WHERE annotation_id = ?", (annotation_id,)
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Note Links (Bidirectional object / wiki links)
# ---------------------------------------------------------------------------


def list_note_links(
    *,
    entity_type: str | None = None,
    entity_id: str | None = None,
    connection: sqlite3.Connection | None = None,
) -> list[dict[str, Any]]:
    with _reader(connection) as conn:
        active_filter = """
            (from_type, from_id) NOT IN (SELECT kind, id FROM workspace_hidden_items)
            AND (to_type, to_id) NOT IN (SELECT kind, id FROM workspace_hidden_items)
        """
        if entity_type and entity_id:
            rows = conn.execute(
                f"""SELECT id, from_type, from_id, to_type, to_id, relation_label, created_at
                   FROM note_links
                   WHERE ((from_type = ? AND from_id = ?) OR (to_type = ? AND to_id = ?))
                     AND {active_filter}
                   ORDER BY created_at DESC""",
                (entity_type, entity_id, entity_type, entity_id),
            ).fetchall()
        else:
            rows = conn.execute(
                f"""SELECT id, from_type, from_id, to_type, to_id, relation_label, created_at
                   FROM note_links
                   WHERE {active_filter}
                   ORDER BY created_at DESC"""
            ).fetchall()
        return [_link_row_to_dict(row) for row in rows]


def create_note_link(
    from_type: str,
    from_id: str,
    to_type: str,
    to_id: str,
    *,
    relation_label: str = "",
    link_id: str | None = None,
) -> dict[str, Any]:
    if from_type not in _VALID_LINK_TYPES or to_type not in _VALID_LINK_TYPES:
        raise ValueError("双向链接实体类型不合法")
    clean_from = (from_id or "").strip()
    clean_to = (to_id or "").strip()
    if not clean_from or not clean_to:
        raise ValueError("双向链接两端实体 ID 不能为空")
    if from_type == to_type and clean_from == clean_to:
        raise ValueError("不支持实体链接到自身")

    lid = (link_id or "").strip() or f"nlnk_{uuid.uuid4().hex[:12]}"
    now = _now()
    with write_transaction() as conn:
        existing = conn.execute(
            """SELECT id, from_type, from_id, to_type, to_id, relation_label, created_at
               FROM note_links
               WHERE from_type = ? AND from_id = ? AND to_type = ? AND to_id = ?""",
            (from_type, clean_from, to_type, clean_to),
        ).fetchone()
        if existing:
            if relation_label and relation_label != existing["relation_label"]:
                conn.execute(
                    "UPDATE note_links SET relation_label = ? WHERE id = ?",
                    (relation_label.strip(), existing["id"]),
                )
                existing = conn.execute(
                    "SELECT id, from_type, from_id, to_type, to_id, relation_label, created_at FROM note_links WHERE id = ?",
                    (existing["id"],),
                ).fetchone()
            return _link_row_to_dict(existing)

        if link_id and conn.execute("SELECT 1 FROM note_links WHERE id = ?", (lid,)).fetchone():
            raise ValueError("链接 ID 已用于其他关联")
        conn.execute(
            """INSERT INTO note_links
                   (id, from_type, from_id, to_type, to_id, relation_label, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (lid, from_type, clean_from, to_type, clean_to, (relation_label or "").strip(), now),
        )
        row = conn.execute(
            "SELECT id, from_type, from_id, to_type, to_id, relation_label, created_at FROM note_links WHERE id = ?",
            (lid,),
        ).fetchone()
        return _link_row_to_dict(row)


def delete_note_link(link_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute("DELETE FROM note_links WHERE id = ?", (link_id,))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Board Overlays (with optimistic concurrency version lock)
# ---------------------------------------------------------------------------


def list_board_overlays(*, connection: sqlite3.Connection | None = None) -> dict[str, dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            """SELECT graph_id, payload_json, version, updated_at FROM board_overlays
               WHERE NOT EXISTS (SELECT 1 FROM knowledge_graphs g
                                 WHERE g.id = board_overlays.graph_id AND g.deleted_at IS NOT NULL)"""
        ).fetchall()
        return {row["graph_id"]: _board_row_to_dict(row) for row in rows}


def get_board_overlay(graph_id: str) -> dict[str, Any] | None:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT graph_id, payload_json, version, updated_at FROM board_overlays WHERE graph_id = ?
               AND NOT EXISTS (SELECT 1 FROM knowledge_graphs g
                               WHERE g.id = board_overlays.graph_id AND g.deleted_at IS NOT NULL)""",
            (graph_id,),
        ).fetchone()
        return _board_row_to_dict(row) if row else None
    finally:
        conn.close()


def upsert_board_overlay(
    graph_id: str,
    payload: dict[str, Any],
    *,
    expected_version: int | None = None,
    connection: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    clean_gid = (graph_id or "").strip()
    if not clean_gid:
        raise ValueError("graph_id 不能为空")
    encoded = json.dumps(payload or {}, ensure_ascii=False)
    now = _now()
    with write_transaction(connection) as conn:
        if conn.execute(
            "SELECT 1 FROM knowledge_graphs WHERE id = ? AND deleted_at IS NOT NULL", (clean_gid,),
        ).fetchone():
            raise ValueError("白板已移入回收站")
        row = conn.execute(
            "SELECT version FROM board_overlays WHERE graph_id = ?",
            (clean_gid,),
        ).fetchone()
        if row is not None:
            current_version = int(row["version"])
            if expected_version is not None and int(expected_version) != current_version:
                raise BoardVersionConflictError(clean_gid, int(expected_version), current_version)
            next_version = current_version + 1
            conn.execute(
                """UPDATE board_overlays
                   SET payload_json = ?, version = ?, updated_at = ?
                   WHERE graph_id = ?""",
                (encoded, next_version, now, clean_gid),
            )
        else:
            if expected_version is not None and int(expected_version) != 0:
                raise BoardVersionConflictError(clean_gid, int(expected_version), 0)
            next_version = 1
            conn.execute(
                """INSERT INTO board_overlays (graph_id, payload_json, version, updated_at)
                   VALUES (?, ?, ?, ?)""",
                (clean_gid, encoded, next_version, now),
            )
        return {
            "graph_id": clean_gid,
            "payload": payload or {},
            "version": next_version,
            "updated_at": now,
        }


# ---------------------------------------------------------------------------
# Window Layouts & UI Preferences
# ---------------------------------------------------------------------------


def list_window_layouts(*, connection: sqlite3.Connection | None = None) -> dict[str, dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            "SELECT layout_key, payload_json, updated_at FROM window_layouts"
        ).fetchall()
        return {row["layout_key"]: _layout_row_to_dict(row) for row in rows}


def get_window_layout(layout_key: str) -> dict[str, Any] | None:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT layout_key, payload_json, updated_at FROM window_layouts WHERE layout_key = ?",
            (layout_key,),
        ).fetchone()
        return _layout_row_to_dict(row) if row else None
    finally:
        conn.close()


def upsert_window_layout(layout_key: str, payload: dict[str, Any]) -> dict[str, Any]:
    clean_key = (layout_key or "").strip()
    if not clean_key:
        raise ValueError("layout_key 不能为空")
    encoded = json.dumps(payload or {}, ensure_ascii=False)
    now = _now()
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO window_layouts (layout_key, payload_json, updated_at)
               VALUES (?, ?, ?)
               ON CONFLICT(layout_key) DO UPDATE SET
                   payload_json = excluded.payload_json,
                   updated_at = excluded.updated_at""",
            (clean_key, encoded, now),
        )
        conn.commit()
        return {"layout_key": clean_key, "payload": payload or {}, "updated_at": now}
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Ask UI Sessions
# ---------------------------------------------------------------------------


def list_ask_ui_sessions(*, connection: sqlite3.Connection | None = None) -> list[dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            """SELECT thread_id, title, scope_json, messages_json, updated_at
               FROM ask_ui_sessions
               ORDER BY updated_at DESC"""
        ).fetchall()
        sessions = [_ask_session_row_to_dict(row) for row in rows]
        # A second window may undo a receipt after the originating turn was
        # persisted. Project current state without rewriting another window's chat.
        pending: dict[tuple[str, str], list[dict]] = {}
        for session in sessions:
            for turn in session["messages"] if isinstance(session["messages"], list) else ():
                receipts = turn.get("agentReceipts") if isinstance(turn, dict) else None
                for receipt in receipts if isinstance(receipts, list) else ():
                    if isinstance(receipt, dict) and isinstance(receipt.get("id"), str):
                        pending.setdefault((session["thread_id"], receipt["id"]), []).append(receipt)
        if pending:
            for tid, rid, undone_at in conn.execute(
                "SELECT r.thread_id, r.id, r.undone_at FROM agent_action_receipts r "
                "JOIN ask_ui_sessions s ON s.thread_id = r.thread_id"
            ):
                for receipt in pending.get((tid, rid), ()):
                    receipt["undone"] = undone_at is not None
        return sessions


def upsert_ask_ui_session(
    thread_id: str,
    *,
    title: str = "",
    scope: dict[str, Any] | None = None,
    messages: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    clean_tid = (thread_id or "").strip()
    if not clean_tid:
        raise ValueError("thread_id 不能为空")
    now = _now()
    scope_obj = scope if isinstance(scope, dict) else {}
    messages_list = messages if isinstance(messages, list) else []
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO ask_ui_sessions (thread_id, title, scope_json, messages_json, updated_at)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(thread_id) DO UPDATE SET
                   title = excluded.title,
                   scope_json = excluded.scope_json,
                   messages_json = excluded.messages_json,
                   updated_at = excluded.updated_at""",
            (
                clean_tid,
                (title or "").strip(),
                json.dumps(scope_obj, ensure_ascii=False),
                json.dumps(messages_list, ensure_ascii=False),
                now,
            ),
        )
        conn.commit()
        return {
            "thread_id": clean_tid,
            "title": (title or "").strip(),
            "scope": scope_obj,
            "messages": messages_list,
            "updated_at": now,
        }
    finally:
        conn.close()


def delete_ask_ui_session(thread_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute("DELETE FROM ask_ui_sessions WHERE thread_id = ?", (thread_id,))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Watched Vaults
# ---------------------------------------------------------------------------


def list_watched_vaults(*, connection: sqlite3.Connection | None = None) -> list[dict[str, Any]]:
    with _reader(connection) as conn:
        rows = conn.execute(
            """SELECT id, folder_path, enabled, last_scanned_at, created_at
               FROM watched_vaults
               ORDER BY created_at DESC"""
        ).fetchall()
        return [_vault_row_to_dict(row) for row in rows]


def upsert_watched_vault(folder_path: str, *, enabled: bool = True) -> dict[str, Any]:
    clean_path = (folder_path or "").strip()
    if not clean_path:
        raise ValueError("文件夹路径不能为空")
    now = _now()
    with write_transaction() as conn:
        existing = conn.execute(
            "SELECT id, folder_path, enabled, last_scanned_at, created_at FROM watched_vaults WHERE folder_path = ?",
            (clean_path,),
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE watched_vaults SET enabled = ? WHERE id = ?",
                (1 if enabled else 0, existing["id"]),
            )
            updated = conn.execute(
                "SELECT id, folder_path, enabled, last_scanned_at, created_at FROM watched_vaults WHERE id = ?",
                (existing["id"],),
            ).fetchone()
            return _vault_row_to_dict(updated)

        vid = f"vault_{uuid.uuid4().hex[:12]}"
        conn.execute(
            """INSERT INTO watched_vaults (id, folder_path, enabled, created_at)
               VALUES (?, ?, ?, ?)""",
            (vid, clean_path, 1 if enabled else 0, now),
        )
        row = conn.execute(
            "SELECT id, folder_path, enabled, last_scanned_at, created_at FROM watched_vaults WHERE id = ?",
            (vid,),
        ).fetchone()
        return _vault_row_to_dict(row)


def delete_watched_vault(vault_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute("DELETE FROM watched_vaults WHERE id = ?", (vault_id,))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Full Workspace Snapshot & Idempotent LocalStorage Migration
# ---------------------------------------------------------------------------


def get_workspace_snapshot() -> dict[str, Any]:
    """Read all workspace projections at one SQLite revision, including concurrent undo."""
    with closing(get_connection()) as conn:
        conn.execute("BEGIN")
        return {
            "spaces": list_spaces(connection=conn),
            "standalone_notes": list_standalone_notes(connection=conn),
            "annotation_extensions": list_annotation_extensions(connection=conn),
            "note_links": list_note_links(connection=conn),
            "board_overlays": list_board_overlays(connection=conn),
            "window_layouts": list_window_layouts(connection=conn),
            "ask_ui_sessions": list_ask_ui_sessions(connection=conn),
            "watched_vaults": list_watched_vaults(connection=conn),
        }


def migrate_local_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Idempotently import legacy localStorage workspace records into SQLite."""
    now = _now()
    stats = {
        "spaces_imported": 0,
        "notes_imported": 0,
        "extensions_imported": 0,
        "extensions_skipped_orphan": 0,
        "links_imported": 0,
        "boards_imported": 0,
        "layouts_imported": 0,
        "ask_sessions_imported": 0,
    }
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")

        # 1. Spaces (collections)
        for idx, raw_space in enumerate(payload.get("spaces") or []):
            if not isinstance(raw_space, dict):
                continue
            sid = str(raw_space.get("id") or "").strip()
            name = str(raw_space.get("name") or "").strip()
            if not sid or not name:
                continue
            cursor = conn.execute(
                """INSERT OR IGNORE INTO spaces
                       (id, name, icon, color, description, sort_order, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    sid,
                    name,
                    str(raw_space.get("icon") or "folder"),
                    str(raw_space.get("color") or "amber"),
                    str(raw_space.get("description") or ""),
                    int(raw_space.get("sort_order", idx)),
                    now,
                    now,
                ),
            )
            if cursor.rowcount > 0:
                stats["spaces_imported"] += 1
                upsert_workspace_fts(conn, "space", sid, name, "")
            for raw_item in raw_space.get("items") or []:
                if not isinstance(raw_item, dict):
                    continue
                itype = str(raw_item.get("item_type") or "").strip()
                iid = str(raw_item.get("item_id") or "").strip()
                if itype in _VALID_SPACE_ITEM_TYPES and iid:
                    conn.execute(
                        """INSERT OR IGNORE INTO space_items (space_id, item_type, item_id, added_at)
                           VALUES (?, ?, ?, ?)""",
                        (sid, itype, iid, now),
                    )

        # 2. Standalone Notes
        for raw_note in payload.get("standalone_notes") or []:
            if not isinstance(raw_note, dict):
                continue
            nid = str(raw_note.get("id") or "").strip()
            title = str(raw_note.get("title") or "").strip()
            content = str(raw_note.get("content") or "").strip()
            if not nid or (not title and not content):
                continue
            color = str(raw_note.get("color") or "amber")
            if color not in _VALID_NOTE_COLORS:
                color = "amber"
            source_id = str(raw_note.get("source_id") or "").strip() or None
            if source_id:
                found = conn.execute(
                    "SELECT id FROM source_documents WHERE id = ?", (source_id,)
                ).fetchone()
                if not found:
                    source_id = None
            cursor = conn.execute(
                """INSERT OR IGNORE INTO standalone_notes
                       (id, title, content, color, tags_json, pinned, source_id, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    nid,
                    title,
                    content,
                    color,
                    json.dumps(_clean_tags(raw_note.get("tags")), ensure_ascii=False),
                    1 if raw_note.get("pinned") else 0,
                    source_id,
                    str(raw_note.get("created_at") or now),
                    str(raw_note.get("updated_at") or now),
                ),
            )
            if cursor.rowcount > 0:
                stats["notes_imported"] += 1
                upsert_workspace_fts(conn, "note", nid, title, content)

        # 3. Annotation Extensions (skip orphans cleanly to preserve FK integrity)
        raw_exts = payload.get("annotation_extensions") or {}
        if isinstance(raw_exts, dict):
            for ann_id, ext in raw_exts.items():
                if not isinstance(ext, dict):
                    continue
                exists = conn.execute(
                    "SELECT id FROM source_annotations WHERE id = ? AND deleted_at IS NULL",
                    (str(ann_id),),
                ).fetchone()
                if not exists:
                    stats["extensions_skipped_orphan"] += 1
                    continue
                raw_style = str(ext.get("style") or "highlight")
                clean_style = raw_style if raw_style in _VALID_HIGHLIGHT_STYLES else "highlight"
                cursor = conn.execute(
                    """INSERT OR IGNORE INTO annotation_extensions
                           (annotation_id, style, tags_json, pinned, updated_at)
                       VALUES (?, ?, ?, ?, ?)""",
                    (
                        str(ann_id),
                        clean_style,
                        json.dumps(_clean_tags(ext.get("tags")), ensure_ascii=False),
                        1 if ext.get("pinned") else 0,
                        now,
                    ),
                )
                if cursor.rowcount > 0:
                    stats["extensions_imported"] += 1

        # 4. Note Links
        for raw_link in payload.get("note_links") or []:
            if not isinstance(raw_link, dict):
                continue
            ft = str(raw_link.get("from_type") or "").strip()
            fi = str(raw_link.get("from_id") or "").strip()
            tt = str(raw_link.get("to_type") or "").strip()
            ti = str(raw_link.get("to_id") or "").strip()
            if ft not in _VALID_LINK_TYPES or tt not in _VALID_LINK_TYPES or not fi or not ti:
                continue
            if ft == tt and fi == ti:
                continue
            lid = str(raw_link.get("id") or "").strip() or f"nlnk_{uuid.uuid4().hex[:12]}"
            cursor = conn.execute(
                """INSERT OR IGNORE INTO note_links
                       (id, from_type, from_id, to_type, to_id, relation_label, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (lid, ft, fi, tt, ti, str(raw_link.get("relation_label") or "").strip(), now),
            )
            if cursor.rowcount > 0:
                stats["links_imported"] += 1

        # 5. Board Overlays (only insert if board doesn't already exist in SQLite)
        raw_boards = payload.get("board_overlays") or {}
        if isinstance(raw_boards, dict):
            for gid, board_payload in raw_boards.items():
                clean_gid = str(gid or "").strip()
                if not clean_gid or not isinstance(board_payload, dict):
                    continue
                cursor = conn.execute(
                    """INSERT OR IGNORE INTO board_overlays
                           (graph_id, payload_json, version, updated_at)
                       VALUES (?, ?, 1, ?)""",
                    (clean_gid, json.dumps(board_payload, ensure_ascii=False), now),
                )
                if cursor.rowcount > 0:
                    stats["boards_imported"] += 1

        # 6. Window Layouts
        raw_layouts = payload.get("window_layouts") or {}
        if isinstance(raw_layouts, dict):
            for lkey, lpayload in raw_layouts.items():
                clean_key = str(lkey or "").strip()
                if not clean_key or not isinstance(lpayload, dict):
                    continue
                cursor = conn.execute(
                    """INSERT OR IGNORE INTO window_layouts (layout_key, payload_json, updated_at)
                       VALUES (?, ?, ?)""",
                    (clean_key, json.dumps(lpayload, ensure_ascii=False), now),
                )
                if cursor.rowcount > 0:
                    stats["layouts_imported"] += 1

        # 7. Ask UI Sessions
        for raw_session in payload.get("ask_ui_sessions") or []:
            if not isinstance(raw_session, dict):
                continue
            tid = str(raw_session.get("thread_id") or "").strip()
            if not tid:
                continue
            scope = raw_session.get("scope") if isinstance(raw_session.get("scope"), dict) else {}
            messages = (
                raw_session.get("messages")
                if isinstance(raw_session.get("messages"), list)
                else []
            )
            cursor = conn.execute(
                """INSERT OR IGNORE INTO ask_ui_sessions
                       (thread_id, title, scope_json, messages_json, updated_at)
                   VALUES (?, ?, ?, ?, ?)""",
                (
                    tid,
                    str(raw_session.get("title") or "").strip(),
                    json.dumps(scope, ensure_ascii=False),
                    json.dumps(messages, ensure_ascii=False),
                    now,
                ),
            )
            if cursor.rowcount > 0:
                stats["ask_sessions_imported"] += 1

        conn.commit()
        return stats
    except Exception:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()
