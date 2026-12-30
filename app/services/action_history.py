"""伴读执行回执。只记本次新增对象的身份和字段指纹，不保存回答或白板副本。"""
from __future__ import annotations

import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import closing

from app.memory.database import delete_workspace_fts, get_connection, write_transaction
from app.memory.repos import workspace_repo


class ActionConflict(Exception):
    """提案或回执已失效。"""


def fingerprint(value) -> str:
    data = json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(data.encode()).hexdigest()


def _public(row: sqlite3.Row) -> dict:
    meta = {k: row[k] for k in ("id", "turn_id", "action", "title", "destination", "summary", "created_at", "undone_at")}
    effects = json.loads(row["effects_json"])
    for key in ("note_id", "annotation_id", "graph_id", "space_id", "source_id", "source_version_id"):
        meta[key] = effects.get(key)
    return meta


def history(thread_id: str) -> list[dict]:
    from app.services import agent_history

    with closing(get_connection()) as conn:
        previous = [_public(row) for row in conn.execute(
            "SELECT * FROM ai_action_receipts WHERE thread_id=? ORDER BY created_at DESC, rowid DESC",
            (thread_id,),
        )]
        return sorted(agent_history.history(conn, thread_id) + previous,
                      key=lambda item: item["created_at"], reverse=True)


def record(conn, intent, intent_key: str, title: str, destination: str, summary: str, effects: dict) -> dict:
    key = secrets.token_urlsafe(18)
    conn.execute(
        """INSERT INTO ai_action_receipts
           (id, thread_id, turn_id, action, intent_key, title, destination, summary, effects_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (key, intent.thread_id, intent.turn_id, intent.action, intent_key, title, destination,
         summary, json.dumps(effects, ensure_ascii=False), int(time.time() * 1000)),
    )
    return _public(conn.execute("SELECT * FROM ai_action_receipts WHERE id=?", (key,)).fetchone())


def generation(conn, intent_key: str, *, confirming: bool) -> int:
    # 卡片可能被手工移除。只有正式撤销能释放整次操作，不能只依赖中心卡的存在。
    total, undone = conn.execute(
        "SELECT count(*), count(undone_at) FROM ai_action_receipts WHERE intent_key=?",
        (intent_key,),
    ).fetchone()
    if confirming and total != undone:
        raise ActionConflict("此操作已执行，请在操作记录中核对。")
    return undone


def item_fingerprint(conn, kind: str, key: str) -> str:
    table = {"note": "standalone_notes", "annotation": "source_annotations"}[kind]
    row = conn.execute(f"SELECT * FROM {table} WHERE id=? AND deleted_at IS NULL", (key,)).fetchone()
    if row is None:
        raise ActionConflict("随记已被移除，无法整组撤销。")
    # 技术时间戳可能因无变化的自动保存刷新，不作为字段冲突。
    fields = {k: row[k] for k in row.keys() if k != "updated_at"}
    spaces = [r[0] for r in conn.execute(
        "SELECT space_id FROM space_items WHERE item_type=? AND item_id=? ORDER BY space_id", (kind, key))]
    return fingerprint([fields, spaces])


def _remove_item(conn, kind: str, effects: dict) -> None:
    key = effects[kind + "_id"]
    if item_fingerprint(conn, kind, key) != effects["item_hash"]:
        raise ActionConflict("随记的内容或专题归属已更改，未撤销任何对象。")
    linked = conn.execute(
        """SELECT 1 FROM note_links WHERE (from_type=? AND from_id=?) OR (to_type=? AND to_id=?)""",
        (kind, key, kind, key),
    ).fetchone()
    if kind == "note":
        linked = linked or conn.execute(
            "SELECT 1 FROM board_overlays WHERE instr(payload_json,?) OR instr(payload_json,?)",
            ("[[note:" + key + "|", "[[note:" + key + "]]"),
        ).fetchone()
        linked = linked or conn.execute("SELECT 1 FROM note_source_refs WHERE note_id=?", (key,)).fetchone()
    if kind == "annotation":
        linked = linked or conn.execute("SELECT 1 FROM annotation_extensions WHERE annotation_id=?", (key,)).fetchone()
        linked = linked or conn.execute("SELECT 1 FROM board_overlays WHERE instr(payload_json, ?)>0", (key,)).fetchone()
    if linked:
        raise ActionConflict("随记已有新的关联，未撤销任何对象。")
    table = {"note": "standalone_notes", "annotation": "source_annotations"}[kind]
    conn.execute(f"UPDATE {table} SET deleted_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?", (key,))
    delete_workspace_fts(conn, kind, key)


def board_part_hash(part: dict) -> str:
    # 桌面端规范化时可能为来源补齐空坐标。
    anchor = part.get("sourceAnchor")
    if isinstance(anchor, dict):
        part = {**part, "sourceAnchor": {k: v for k, v in anchor.items() if v is not None}}
    return fingerprint(part)


def read_board(conn, graph_id: str) -> tuple[dict, int]:
    row = conn.execute("SELECT payload_json, version FROM board_overlays WHERE graph_id=?", (graph_id,)).fetchone()
    try:
        payload = json.loads(row[0]) if row else {}
    except (ValueError, RecursionError) as exc:
        raise ActionConflict("白板无法读取，已保留原画布。") from exc
    if not isinstance(payload, dict) or payload.get("schema_version", 4) != 4:
        raise ActionConflict("请先在白板页面核对并更新画布格式。")
    return payload, row[1] if row else 0


def _references(value, keys: set[str]) -> bool:
    if isinstance(value, dict):
        return bool(keys.intersection(value)) or any(_references(v, keys) for v in value.values())
    if isinstance(value, list):
        return any(_references(v, keys) for v in value)
    return isinstance(value, str) and value in keys


def _remove_cards(conn, effects: dict) -> dict:
    graph_id = effects["graph_id"]
    if graph_id != "source-board:" + effects["source_id"] and not conn.execute(
        """SELECT 1 FROM knowledge_graphs WHERE id=? AND source_id=? AND source_version_id=?
           AND archived_at IS NULL AND deleted_at IS NULL AND source_detached_at IS NULL""",
        (graph_id, effects["source_id"], effects["source_version_id"]),
    ).fetchone():
        raise ActionConflict("原白板已不可用或更换了资料版本。")
    payload, version = read_board(conn, graph_id)
    removed = set()
    for field in ("pinnedNotes", "customEdges"):
        hashes = effects[field]
        parts = payload.get(field)
        if not isinstance(parts, list) or not all(isinstance(p, dict) for p in parts):
            raise ActionConflict("画布格式已更改，无法安全撤销。")
        matches = [p for p in parts if p.get("id") in hashes]
        current = {p["id"]: board_part_hash(p) for p in matches}
        if current != hashes or len(current) != len(matches):
            raise ActionConflict("卡片或连线已移动、修改或移除，未撤销任何对象。")
        payload[field] = [p for p in parts if p.get("id") not in hashes]
        removed.update(hashes)
    if _references(payload, removed):
        raise ActionConflict("卡片已被其他白板内容引用，请先处理这些关联。")
    return workspace_repo.upsert_board_overlay(graph_id, payload, expected_version=version, connection=conn)


def _remove_membership(conn, effects: dict, operation_id: str) -> dict:
    space_id = effects["space_id"]
    if not conn.execute("SELECT 1 FROM spaces WHERE id=? AND deleted_at IS NULL", (space_id,)).fetchone():
        raise ActionConflict("专题已被移除，未撤销任何对象。")
    conn.execute("DELETE FROM space_items WHERE space_id=? AND item_type='note' AND item_id=?",
                 (space_id, effects["note_id"]))
    if effects["added_source"]:
        # 同一资料后续的整理会复用首次加入的归属，不能孤立地撤掉它。
        if conn.execute(
            """SELECT 1 FROM ai_action_receipts
               WHERE rowid > (SELECT rowid FROM ai_action_receipts WHERE id=?)
                 AND action='organize_answer' AND undone_at IS NULL
                 AND json_extract(effects_json, '$.space_id')=?
                 AND json_extract(effects_json, '$.source_id')=? LIMIT 1""",
            (operation_id, space_id, effects["source_id"]),
        ).fetchone():
            raise ActionConflict("后续整理仍在使用这份资料的专题归属，请先撤销后续整理。")
        result = conn.execute(
            "DELETE FROM space_items WHERE space_id=? AND item_type='source' AND item_id=? AND added_at=?",
            (space_id, effects["source_id"], effects["added_source"]),
        )
        if not result.rowcount:
            raise ActionConflict("专题中的资料归属已改变，未撤销任何对象。")
    conn.execute("UPDATE spaces SET updated_at=CURRENT_TIMESTAMP WHERE id=?", (space_id,))
    return space_state(conn, space_id)


def space_state(conn, space_id: str) -> dict:
    sources = [r[0] for r in conn.execute(
        """SELECT i.item_id FROM space_items i JOIN source_documents d ON d.id=i.item_id
           WHERE i.space_id=? AND i.item_type='source' AND d.deleted_at IS NULL
             AND d.archived_at IS NULL ORDER BY i.added_at""", (space_id,))]
    return {"id": space_id, "source_ids": sources}


def undo(key: str, thread_id: str, *, confirmed: bool) -> dict:
    if confirmed is not True:
        raise ActionConflict("需要明确确认撤销。")
    with write_transaction() as conn:
        from app.services import agent_history

        agent = conn.execute("SELECT * FROM agent_action_receipts WHERE id=? AND thread_id=?",
                             (key, thread_id)).fetchone()
        if agent:
            return agent_history.undo(conn, agent)
        row = conn.execute("SELECT * FROM ai_action_receipts WHERE id=? AND thread_id=?", (key, thread_id)).fetchone()
        if row is None or row["undone_at"] is not None:
            raise ActionConflict("操作记录不存在或已撤销。")
        effects = json.loads(row["effects_json"])
        if effects.get("source_id") and not conn.execute(
            """SELECT 1 FROM source_documents d JOIN source_versions v ON v.source_id=d.id
               WHERE d.id=? AND v.id=? AND d.deleted_at IS NULL AND d.archived_at IS NULL""",
            (effects["source_id"], effects["source_version_id"]),
        ).fetchone():
            raise ActionConflict("关联资料或版本已不可用。")
        for kind in ("note", "annotation"):
            if effects.get(kind + "_id"):
                _remove_item(conn, kind, effects)
        space = _remove_membership(conn, effects, key) if effects.get("space_id") else None
        board = _remove_cards(conn, effects) if effects.get("graph_id") else None
        operation = _public(row)
        operation["undone_at"] = int(time.time() * 1000)
        conn.execute("UPDATE ai_action_receipts SET undone_at=? WHERE id=?", (operation["undone_at"], key))
        return {"operation": operation, "board": board, "space": space}
