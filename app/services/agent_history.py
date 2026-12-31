"""Inverse deltas for autonomous edits. Legacy proposal receipts have a different meaning."""
from __future__ import annotations

import json
import time

from app.memory.database import delete_workspace_fts
from app.memory.repos import workspace_repo as repo
from app.services import action_history as legacy
from app.services.action_history import ActionConflict, fingerprint

CONFLICT = "目标或关联已变化，整组未撤销。请核对最新内容。"


def public(row, *, include_targets=False):
    effects = json.loads(row["effects_json"])
    item = dict(id=row["id"], turn_id=row["task_id"], action="agent_changes", title="助手操作",
                destination="工作区", summary=row["summary"], created_at=row["created_at"],
                undone_at=row["undone_at"])
    for field in ("note_id", "annotation_id", "space_id"):
        item[field] = next((e[field] for e in effects if e.get(field)), None)
    # The history view has one deep link. Never combine a board with another edit's source.
    anchor = (next((e for e in effects if e.get("graph_id")), None)
              or next((e for e in effects if e.get("source_version_id")), {}))
    for field in ("graph_id", "source_id", "source_version_id"):
        item[field] = anchor.get(field)
    if include_targets:
        # A deep link has one destination, but draft checks must cover the batch.
        for field in ("note_id", "graph_id"):
            item[field + "s"] = list(dict.fromkeys(e[field] for e in effects if e.get(field)))
    return item


def history(conn, thread):
    return [public(row, include_targets=True) for row in conn.execute(
        "SELECT * FROM agent_action_receipts WHERE thread_id=? ORDER BY created_at DESC,rowid DESC",
        (thread,))]


def check_source(conn, source_id, version):
    row = conn.execute("""SELECT d.title, v.content_hash FROM source_documents d
        JOIN source_versions v ON v.source_id=d.id WHERE d.id=? AND v.id=? AND v.parse_status='ready'
        AND d.deleted_at IS NULL AND d.archived_at IS NULL""", (source_id, version)).fetchone()
    if not row:
        raise ActionConflict("关联资料或版本已不可用。")
    return row


def board_notes(payload):
    notes = payload.setdefault("pinnedNotes", [])
    if not isinstance(notes, list) or not all(isinstance(n, dict) for n in notes):
        raise ActionConflict("白板数据异常，请先在应用内核对。")
    return notes


def check_graph(conn, key, source, version):
    check_source(conn, source, version)
    if key != "source-board:" + source and not conn.execute(
        """SELECT 1 FROM knowledge_graphs WHERE id=? AND source_id=? AND source_version_id=?
           AND deleted_at IS NULL AND archived_at IS NULL AND source_detached_at IS NULL""",
        (key, source, version)).fetchone():
        raise ActionConflict("白板已不可用或更换版本。")


def card_by_id(cards, key, *, text_only=True):
    match = [c for c in cards if c.get("id") == key]
    if len(match) != 1:
        raise ActionConflict("找不到唯一的卡片。")
    if text_only and match[0].get("kind", "note") != "note":
        raise ActionConflict("找不到唯一的文字卡片。")
    return match[0]


def space_hash(conn, key):
    row = conn.execute("SELECT * FROM spaces WHERE id=? AND deleted_at IS NULL", (key,)).fetchone()
    if not row:
        raise ActionConflict("专题已移除。")
    return space_fingerprint(row)


def space_fingerprint(row):
    return fingerprint({k: row[k] for k in row.keys() if k not in ("updated_at", "added_at")})


def membership(conn, space, kind, key):
    row = conn.execute("SELECT added_at FROM space_items WHERE space_id=? AND item_type=? AND item_id=?",
                       (space, kind, key)).fetchone()
    return row[0] if row else None


def _undo_member(conn, effect):
    sid = effect["space_id"]
    space_hash(conn, sid)
    kind = effect["kind"]
    target = effect[kind + "_id"]
    if kind == "note":
        legacy.item_fingerprint(conn, kind, target)
    args = (sid, kind, target)
    if membership(conn, *args) != effect["after"]:
        raise ActionConflict(CONFLICT)
    if effect["before"] is None:
        conn.execute("DELETE FROM space_items WHERE space_id=? AND item_type=? AND item_id=?", args)
    else:
        conn.execute("INSERT INTO space_items(space_id,item_type,item_id,added_at) VALUES (?,?,?,?)",
                     (*args, effect["before"]))
    conn.execute("UPDATE spaces SET updated_at=CURRENT_TIMESTAMP WHERE id=?", (sid,))


def restore_field(text, effect):
    if not isinstance(text, str) or fingerprint(text) != effect["after"]:
        raise ActionConflict(CONFLICT)
    return text[:effect["start"]] + effect["removed"] + text[effect["stop"]:]


def _undo_card(conn, effect):
    key = effect["graph_id"]
    check_graph(conn, key, effect["source_id"], effect["source_version_id"])
    payload, version = legacy.read_board(conn, key)
    cards = board_notes(payload)
    card = card_by_id(cards, effect["card_id"], text_only=effect["op"] != "add_card")
    if effect["op"] == "add_card":
        if legacy.board_part_hash(card) != effect["after"]:
            raise ActionConflict(CONFLICT)
        cards.remove(card)
        if legacy._references(payload, {effect["card_id"]}):
            raise ActionConflict("卡片已被其他内容引用。")
    else:
        field = effect["field"]
        card[field] = restore_field(card.get(field), effect)
    repo.upsert_board_overlay(key, payload, expected_version=version, connection=conn)


def note_metadata(row):
    if not row:
        raise ActionConflict(CONFLICT)
    tags = json.loads(row["tags_json"])
    if not isinstance(tags, list) or repo._clean_tags(tags) != tags:
        raise ActionConflict("标签格式异常，请先核对笔记。")
    return {"tags": tags, "pinned": bool(row["pinned"])}


def read_metadata(conn, nid):
    return note_metadata(conn.execute(
        "SELECT tags_json,pinned FROM standalone_notes WHERE id=? AND deleted_at IS NULL", (nid,),
    ).fetchone())


def _undo_effect(conn, effect):
    op = effect["op"]
    if effect.get("source_version_id"):
        check_source(conn, effect["source_id"], effect["source_version_id"])
    if op == "create_note":
        legacy._remove_item(conn, "note", effect)
    elif op == "patch_note":
        field = effect["field"]
        row = conn.execute("SELECT title,content FROM standalone_notes WHERE id=? AND deleted_at IS NULL",
                           (effect["note_id"],)).fetchone()
        if not row:
            raise ActionConflict(CONFLICT)
        restored = restore_field(row[field], effect)
        repo.update_standalone_note(effect["note_id"], connection=conn, **{field: restored})
    elif op == "organize_note":
        nid, field = effect["note_id"], effect["field"]
        current = read_metadata(conn, nid)
        if field not in current or fingerprint(current[field]) != effect["after"]:
            raise ActionConflict(CONFLICT)
        repo.update_standalone_note(nid, connection=conn, **{field: effect["before"]})
        if read_metadata(conn, nid)[field] != effect["before"]:
            raise ActionConflict(CONFLICT)
    elif op == "create_space":
        sid = effect["space_id"]
        if (space_hash(conn, sid) != effect["after"]
                or conn.execute("SELECT 1 FROM space_items WHERE space_id=?", (sid,)).fetchone()):
            raise ActionConflict(CONFLICT)
        conn.execute("UPDATE spaces SET deleted_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?", (sid,))
        delete_workspace_fts(conn, "space", sid)
    elif op in ("add_member", "remove_member"):
        _undo_member(conn, effect)
    elif op in ("add_card", "patch_card"):
        _undo_card(conn, effect)
    elif op == "attach_source":
        legacy.item_fingerprint(conn, "note", effect["note_id"])
        deleted = conn.execute("DELETE FROM note_source_refs WHERE note_id=? AND source_id=? AND version_id=?",
                               (effect["note_id"], effect["source_id"], effect["source_version_id"]))
        if not deleted.rowcount:
            raise ActionConflict(CONFLICT)
    else:
        raise ActionConflict("无法识别操作版本。")


def undo(conn, row, *, request=None):
    if row["undone_at"] is not None or row["format_version"] != 1:
        raise ActionConflict("该组已撤销或关联对象已永久清理。")
    for effect in reversed(json.loads(row["effects_json"])):
        _undo_effect(conn, effect)
    item = public(row)
    item["undone_at"] = int(time.time() * 1000)
    conn.execute("UPDATE agent_action_receipts SET undone_at=?,undo_request=? WHERE id=?",
                 (item["undone_at"], request, row["id"]))
    return {"operation": item, "board": None, "space": None}
