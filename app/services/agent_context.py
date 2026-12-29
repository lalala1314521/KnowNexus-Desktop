"""Bounded, scope-local references for follow-ups. A reference never authorizes a write."""
from __future__ import annotations

import json
from contextlib import closing

from langchain_core.messages import HumanMessage

from app.memory import database


def _addresses(effects):
    """Project identities only. Inverse patches must never enter the prompt."""
    result = []
    for effect in effects:
        address = {k: effect[k] for k in ("note_id", "space_id", "source_version_id", "graph_id", "card_id")
                   if effect.get(k)}
        if address and address not in result:
            result.append(address)
    return result


def checkpoint(workspace):
    ids = [r["id"] for r in workspace.task.receipts]
    # Store only host-issued identifiers alongside the existing bounded history.
    # Resolve receipt status on the next turn so manual undo is visible too.
    return {"receipts": ids[-4:], "reads": workspace.reads[-5:] if not ids else [],
            "partial": len(ids) > 4 or (not ids and len(workspace.reads) > 5)}


def _receipts(task, records):
    keys = {rid for rec in records for rid in rec.get("receipts", []) if isinstance(rid, str)}
    if not keys:
        return {}
    with database.storage_lock, closing(database.get_connection()) as conn:
        task.check_storage()
        rows = conn.execute(f"""SELECT id,undone_at,format_version,effects_json
            FROM agent_action_receipts WHERE thread_id=? AND id IN ({','.join('?' for _ in keys)})""",
                            (task.thread, *keys))
        result = {}
        for row in rows:
            if row["undone_at"] is not None or row["format_version"] != 1:
                result[row["id"]] = "已撤销或失效"
                continue
            objects = _addresses(json.loads(row["effects_json"]))
            result[row["id"]] = objects if len(objects) <= 6 else "对象较多，请核对范围"
        return result


def history_messages(task, turns):
    """Attach recent handles to the turn they came from, never to the current instruction."""
    records = [turn.get("agent", {}) for turn in turns[-3:]]
    current = _receipts(task, records)
    messages = []
    for i, turn in enumerate(turns):
        content = f"历史对话，仅作参考\n问：{turn['question']}\n答：{turn['answer']}"
        if i >= len(turns) - 3 and (record := turn.get("agent")):
            refs = {rid: current.get(rid, "不可用") for rid in record.get("receipts", [])}
            if record.get("reads"):
                refs["曾查阅"] = record["reads"]
            if record.get("partial"):
                refs["不完整"] = True
            if refs:
                content += "\n历史定位（编辑前重读）" + json.dumps(refs, ensure_ascii=False, separators=(",", ":"))
        messages.append(HumanMessage(content=content))
    return messages
