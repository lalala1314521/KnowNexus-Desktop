"""整理提案箱。只执行本库已展示、重新计算后仍然成立的固定操作。"""
from __future__ import annotations

import json
import secrets
import sqlite3
import time
from contextlib import closing
from typing import Sequence

from app.config import config
from app.memory.database import get_connection, write_transaction
from app.memory.repos import organization_repo as repo
from app.services.action_history import ActionConflict
from app.services.organization_candidates import (
    Suggestion,
    candidates,
    continuing,
    scan_candidates,
    update_features,
)


def _history(conn, batch_id=None) -> list[dict]:
    return repo.fetch_history(conn, batch_id)


def _is_busy_error(error: sqlite3.OperationalError) -> bool:
    return getattr(error, "sqlite_errorcode", None) in (
        sqlite3.SQLITE_BUSY,
        sqlite3.SQLITE_BUSY_SNAPSHOT,
    )


def scan() -> dict:
    """短写事务分批填充特征，之后只在完整的 SQLite 快照上发布提案。"""
    key = str(config.DATABASE_PATH)
    with closing(get_connection(key, load_vector=False)) as conn:
        fill = continuing(key)
        processed = 0
        for _ in range(2):
            try:
                if not fill:
                    conn.execute("BEGIN")
                    inputs = repo.snapshot(conn)
                    if inputs is not None:
                        result = _publish(conn, scan_candidates(inputs), processed)
                        conn.commit()
                        return result
                    conn.rollback()
                conn.execute("BEGIN IMMEDIATE")
                count, more = update_features(conn, key=key)
                conn.commit()
                processed += count
                if more:
                    return {"processed": processed, "more": True, "items": [], "history": []}

                # A concurrent edit may invalidate a feature between transactions.
                fill = False
                conn.execute("BEGIN")
                inputs = repo.snapshot(conn)
                if inputs is None:
                    conn.rollback()
                    if processed:
                        return {"processed": processed, "more": True, "items": [], "history": []}
                    continue
                result = _publish(conn, scan_candidates(inputs), processed)
                conn.commit()
                return result
            except sqlite3.OperationalError as error:
                conn.rollback()
                if not _is_busy_error(error):
                    raise
        raise ActionConflict("资料库正在变化，请稍后检查更新。")


def _publish(conn, proposals: Sequence[Suggestion], processed: int) -> dict:
    existing, history = repo.fetch_inbox_and_history(conn)
    items = []
    to_upsert: list[tuple[str, str, str, str]] = []
    for suggestion in proposals:
        key = suggestion.signature
        row = existing.pop(key, None)
        if row and row[2] != "pending":
            continue
        if row and row[1] == suggestion.snapshot:
            identifier = row[0]
        else:
            identifier = secrets.token_urlsafe(18)
            scope = [suggestion.view[k] for k in ("kind", "source_id", "other_id")]
            to_upsert.append((identifier, key, suggestion.snapshot, json.dumps(scope)))
        items.append({"id": identifier, **suggestion.view})
    if to_upsert:
        repo.upsert_pending_inbox_batch(conn, to_upsert)
    to_delete = [r[0] for r in existing.values() if r[2] == "pending"]
    if to_delete:
        repo.delete_pending_inbox_batch(conn, to_delete)
    return {"processed": processed, "more": False, "items": items, "history": history}


def dismiss(key: str) -> dict:
    with write_transaction() as conn:
        if not conn.execute("""UPDATE organization_inbox SET state='dismissed',scope_json=NULL
                WHERE id=? AND state IN ('pending','dismissed')""", (key,)).rowcount:
            raise ActionConflict("提案已变化，请重新检查。")
        return {"id": key}


def _execute(conn, proposal: Suggestion) -> dict:
    source = proposal.view["source_id"]
    target = proposal.target
    if proposal.view["kind"] == "title":
        changed = conn.execute("""UPDATE source_documents SET title=?,
                   updated_at=strftime('%Y-%m-%dT%H:%M:%f','now') WHERE id=? RETURNING updated_at""",
                               (target["title"], source)).fetchone()[0]
        return {"changed": changed}
    if proposal.view["kind"] == "space":
        space = target["space_id"]
        added = conn.execute("""INSERT INTO space_items(space_id,item_type,item_id,added_at)
                   VALUES(?,'source',?,strftime('%Y-%m-%d %H:%M:%f','now')) RETURNING added_at""",
                             (space, source)).fetchone()[0]
        conn.execute("UPDATE spaces SET updated_at=CURRENT_TIMESTAMP WHERE id=?", (space,))
        last = conn.execute("SELECT coalesce(max(rowid),0) FROM ai_action_receipts").fetchone()[0]
        return {**target, "added": added, "last_receipt": last}
    if proposal.view["kind"] == "link":
        result = conn.execute("""UPDATE standalone_notes SET source_id=?,updated_at=CURRENT_TIMESTAMP
                 WHERE id=? AND source_id IS NULL AND deleted_at IS NULL""", (source, target["note_id"]))
        if not result.rowcount:
            raise ActionConflict("随记归属已变化。")
        return target
    raise ActionConflict("此项只能打开核对，无法批量执行。")


def apply(ids: list[str], *, confirmed: bool) -> dict:
    if confirmed is not True or not 1 <= len(ids) <= 20 or len(ids) != len(set(ids)):
        raise ActionConflict("请明确确认 1 至 20 条不重复的整理提案。")
    with write_transaction() as conn:
        # 所有选择均在写入前校验，允许同一份资料同时改显示名、归类及关联笔记。
        rows = {row["id"]: row for row in conn.execute("""SELECT id,signature,snapshot,scope_json
            FROM organization_inbox WHERE state='pending' AND id IN (SELECT value FROM json_each(?))""",
                                                        (json.dumps(ids),))}
        if len(rows) != len(ids):
            raise ActionConflict("提案已处理或已失效，请重新检查。")
        wanted = {row["signature"] for row in rows.values()}
        selected = [json.loads(row["scope_json"]) for row in rows.values()]
        current = {p.signature: p for p in candidates(conn, selected) if p.signature in wanted and p.view["actionable"]}
        for row in rows.values():
            item = current.get(row["signature"])
            if not item or item.snapshot != row["snapshot"]:
                raise ActionConflict("资料、随记或专题已变化，整批未执行。请检查更新后重新选择。")
        batch = secrets.token_urlsafe(18)
        now = int(time.time() * 1000)
        for key in ids:
            proposal = current[rows[key]["signature"]]
            effect = _execute(conn, proposal)
            effect["item"] = {"id": key, **proposal.view}
            conn.execute("""UPDATE organization_inbox SET state='applied',batch_id=?,applied_at=?,effect_json=?
                            WHERE id=?""", (batch, now, json.dumps(effect, ensure_ascii=False), key))
        return _history(conn, batch)[0]


def _revert(conn: sqlite3.Connection, effect: dict) -> None:
    item = effect["item"]
    source = item["source_id"]
    if not conn.execute("""SELECT 1 FROM source_documents d JOIN source_versions v
           ON v.source_id=d.id AND v.id=d.current_version_id WHERE d.id=? AND v.id=?
           AND d.deleted_at IS NULL AND d.archived_at IS NULL""", (source, item["version_id"])).fetchone():
        raise ActionConflict("关联资料已不可用或已更换版本，整批未撤销。")
    if item["kind"] == "title":
        result = conn.execute("""UPDATE source_documents SET title=?,updated_at=CURRENT_TIMESTAMP
            WHERE id=? AND title=? AND updated_at=?""",
                              (item["before"], source, item["after"], effect["changed"]))
    elif item["kind"] == "link":
        # 只撤销 source_id，保留之后的用户编辑。
        result = conn.execute("""UPDATE standalone_notes SET source_id=NULL,updated_at=CURRENT_TIMESTAMP
            WHERE id=? AND source_id=? AND deleted_at IS NULL""", (effect["note_id"], source))
    elif item["kind"] == "space":
        space = effect["space_id"]
        if conn.execute("""SELECT 1 FROM ai_action_receipts
                   WHERE rowid>? AND action='organize_answer' AND undone_at IS NULL
                   AND json_extract(effects_json,'$.space_id')=? AND json_extract(effects_json,'$.source_id')=?""",
                        (effect["last_receipt"], space, source)).fetchone():
            raise ActionConflict("后续伴读整理仍在使用此专题归属，请先撤销后续操作。")
        result = conn.execute("""DELETE FROM space_items WHERE space_id=? AND item_type='source'
                AND item_id=? AND added_at=? AND EXISTS (
                SELECT 1 FROM spaces WHERE id=? AND created_at=? AND deleted_at IS NULL)""",
                              (space, source, effect["added"], space, effect["created"]))
        conn.execute("UPDATE spaces SET updated_at=CURRENT_TIMESTAMP WHERE id=?", (space,))
    else:
        raise ActionConflict("无法识别这次整理记录。")
    if result.rowcount != 1:
        raise ActionConflict("整理过的字段已被修改或移除，整批未撤销。")


def undo(key: str, *, confirmed: bool) -> dict:
    if confirmed is not True:
        raise ActionConflict("需要明确确认撤销。")
    with write_transaction() as conn:
        rows = conn.execute("SELECT state,effect_json FROM organization_inbox WHERE batch_id=?", (key,)).fetchall()
        if not rows or any(row["state"] != "applied" for row in rows):
            raise ActionConflict("找不到整理记录或已撤销。")
        for row in rows:
            _revert(conn, json.loads(row["effect_json"]))
        conn.execute("UPDATE organization_inbox SET state='undone',undone_at=? WHERE batch_id=?",
                     (int(time.time() * 1000), key))
        return _history(conn, key)[0]
