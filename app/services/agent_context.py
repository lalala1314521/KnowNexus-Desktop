"""Bounded, scope-local references for follow-ups. A reference never authorizes a write."""
from __future__ import annotations

import json
from contextlib import closing

from langchain_core.messages import HumanMessage

from app.memory import database

_IDENTITY_KEYS = ("note_id", "space_id", "source_version_id", "graph_id", "card_id")
_RECEIPT_OBJECT_LIMIT = 6
_CHECKPOINT_RECEIPT_LIMIT = 4
_CHECKPOINT_READ_LIMIT = 5
_HISTORY_TURN_LIMIT = 3


def _project_address(raw):
    """Project real string identities only. Bodies and inverse patches must never enter."""
    if not isinstance(raw, dict):
        return {}
    return {k: raw[k] for k in _IDENTITY_KEYS if isinstance(raw.get(k), str) and raw[k]}


def _is_covered(address, known):
    items = address.items()
    return any(items <= existing.items() for existing in known)


def _merge_addresses(items, *, keep_first=True):
    """Eliminate exact duplicates and strict subsets without cross-binding unrelated objects."""
    merged = []
    for raw in items:
        address = _project_address(raw)
        if not address:
            continue
        addr_items = address.items()
        covering = [idx for idx, existing in enumerate(merged) if addr_items <= existing.items()]
        if covering:
            if not keep_first:
                # Preserve recency for read-only history sliced from the tail.
                merged.append(merged.pop(covering[-1]))
            continue
        insert_at = None
        kept = []
        for existing in merged:
            if existing.items() < addr_items:
                if keep_first and insert_at is None:
                    insert_at = len(kept)
                continue
            kept.append(existing)
        if insert_at is None:
            kept.append(address)
        else:
            kept.insert(insert_at, address)
        merged = kept
    return merged


def _addresses(effects):
    """Project identities only. Inverse patches must never enter the prompt."""
    return _merge_addresses(effects, keep_first=True)


def _recent_receipt_ids(receipts):
    seen = dict.fromkeys(
        item["id"]
        for item in reversed(receipts)
        if isinstance(item, dict) and isinstance(item.get("id"), str) and item["id"]
    )
    ids = list(seen)
    ids.reverse()
    return ids


def checkpoint(workspace):
    ids = _recent_receipt_ids(workspace.task.receipts)
    reads = _merge_addresses(workspace.reads, keep_first=False) if not ids else []
    # Store only host-issued identifiers alongside the existing bounded history.
    # Resolve receipt status on the next turn so manual undo is visible too.
    return {
        "receipts": ids[-_CHECKPOINT_RECEIPT_LIMIT:],
        "reads": reads[-_CHECKPOINT_READ_LIMIT:],
        "partial": len(ids) > _CHECKPOINT_RECEIPT_LIMIT or (not ids and len(reads) > _CHECKPOINT_READ_LIMIT),
    }


def _receipt_entry(objects):
    if len(objects) <= _RECEIPT_OBJECT_LIMIT:
        return objects
    return {"对象": objects[:_RECEIPT_OBJECT_LIMIT], "共": len(objects), "不完整": True}


def _emitted_addresses(entry):
    if isinstance(entry, list):
        return entry
    if isinstance(entry, dict) and isinstance(entry.get("对象"), list):
        return entry["对象"]
    return []


def _receipts(task, records):
    keys = {
        rid
        for rec in records
        if isinstance(rec, dict) and isinstance(rec.get("receipts"), list)
        for rid in rec["receipts"]
        if isinstance(rid, str) and rid
    }
    if not keys:
        return {}
    with database.storage_lock, closing(database.get_connection()) as conn:
        task.check_storage()
        rows = conn.execute(
            f"""SELECT id,undone_at,format_version,effects_json
                FROM agent_action_receipts WHERE thread_id=? AND id IN ({','.join('?' for _ in keys)})""",
            (task.thread, *keys),
        )
        result = {}
        for row in rows:
            if row["undone_at"] is not None or row["format_version"] != 1:
                result[row["id"]] = "已撤销或失效"
                continue
            try:
                effects = json.loads(row["effects_json"])
            except (TypeError, ValueError):
                result[row["id"]] = "已撤销或失效"
                continue
            if not isinstance(effects, list):
                result[row["id"]] = "已撤销或失效"
                continue
            result[row["id"]] = _receipt_entry(_addresses(effects))
        return result


def history_messages(task, turns, *, display=None):
    """Attach recent handles to the turn they came from, never to the current instruction."""
    window_start = max(0, len(turns) - _HISTORY_TURN_LIMIT)
    recent_records = [turn.get("agent", {}) for turn in turns[window_start:]]
    current = _receipts(task, recent_records)

    # Walk newest-to-oldest within the bounded window so read-only locators stay
    # on their most recent turn and are only suppressed by newer valid locators.
    turn_refs = {}
    covered = []
    for i in range(len(turns) - 1, window_start - 1, -1):
        record = turns[i].get("agent")
        if not isinstance(record, dict) or not record:
            continue
        raw_receipts = record.get("receipts")
        receipt_ids = (
            list(dict.fromkeys(rid for rid in raw_receipts if isinstance(rid, str) and rid))
            if isinstance(raw_receipts, list)
            else []
        )
        refs = {rid: current.get(rid, "不可用") for rid in receipt_ids}
        turn_valid = []
        for value in refs.values():
            turn_valid.extend(_emitted_addresses(value))

        raw_reads = record.get("reads")
        reads = _merge_addresses(raw_reads, keep_first=False) if isinstance(raw_reads, list) else []
        known = covered + turn_valid
        visible_reads = [addr for addr in reads if not _is_covered(addr, known)]
        if visible_reads:
            refs["曾查阅"] = visible_reads
        if record.get("partial"):
            refs["不完整"] = True
        if refs:
            turn_refs[i] = refs

        covered.extend(turn_valid)
        covered.extend(visible_reads)

    messages = []
    for i, turn in enumerate(turns):
        content = f"历史对话，仅作参考\n问：{turn['question']}\n答：{turn['answer']}"
        if refs := turn_refs.get(i):
            if display is not None:
                display.register(refs)
            content += "\n历史定位（编辑前重读）" + json.dumps(refs, ensure_ascii=False, separators=(",", ":"))
        messages.append(HumanMessage(content=content))
    return messages
