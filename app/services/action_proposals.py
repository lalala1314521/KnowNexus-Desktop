"""伴读写入的短期授权。预览冻结完整意图，执行只接受一次性凭据。"""
from __future__ import annotations

import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import closing
from dataclasses import dataclass
from threading import Lock
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.memory.database import get_connection
from app.memory.repos import annotation_repo, workspace_repo
from app.services.action_policy import Level, permission


class ActionConflict(Exception):
    """授权无效或目标已经变化，需要用户重新预览。"""


Id = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100_000)]


class StrictInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)


class Intent(StrictInput):
    thread_id: Id
    turn_id: Id


class Note(Intent):
    action: Literal["save_note"]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    content: Text


class SourceIntent(Intent):
    source_id: Id
    source_version_id: Id


class Annotation(SourceIntent):
    action: Literal["save_annotation"]
    quote: Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)] = ""
    start: int | None = Field(default=None, ge=0, le=2**31-1)
    end: int | None = Field(default=None, ge=0, le=2**31-1)
    note: Text


class Card(StrictInput):
    title: Id
    body: str = Field(max_length=8000)
    x: int = Field(ge=-1_000_000, le=1_000_000)
    y: int = Field(ge=-1_000_000, le=1_000_000)
    width: int = Field(ge=120, le=600)
    color: str = Field(pattern=r"^#[a-fA-F0-9]{6}$")


class Cards(SourceIntent):
    action: Literal["create_cards"]
    graph_id: Id
    expected_version: int = Field(ge=0)
    cards: list[Card] = Field(min_length=1, max_length=12)


Action = Note | Annotation | Cards


@dataclass(frozen=True)
class Target:
    database: str
    destination: str
    revision: tuple = ()
    source_title: str = ""
    anchor: int | None = None


def _record_id(intent: Action) -> str:
    """跨窗口、跨重启使用同一业务主键。布局、票据和白板版本不改变草稿身份。"""
    fields = [intent.action, intent.thread_id, intent.turn_id]
    if isinstance(intent, Note):
        fields.append(intent.content)
        prefix = "note_"
    elif isinstance(intent, Annotation):
        fields.extend([intent.source_id, intent.source_version_id, intent.note])
        prefix = "ann_"
    else:
        fields.extend([intent.graph_id, intent.source_version_id])
        prefix = "pnote-"
    return prefix + hashlib.sha256(json.dumps(fields).encode()).hexdigest()[:24]


def _target(conn: sqlite3.Connection, intent: Action) -> Target:
    db = conn.execute("PRAGMA database_list").fetchone()["file"]
    if isinstance(intent, Note):
        if conn.execute("SELECT 1 FROM standalone_notes WHERE id=?", (_record_id(intent),)).fetchone():
            raise ActionConflict("该会话已保存，请在随记或回收站中查看。")
        return Target(db, "笔记工作坊 · 独立随记")
    source = conn.execute(
        """SELECT d.title, d.current_version_id, d.revision, v.version_number, v.content_hash,
                  CASE WHEN ? THEN v.parsed_content END AS original
           FROM source_documents d JOIN source_versions v ON v.source_id = d.id
           WHERE d.id = ? AND v.id = ? AND d.deleted_at IS NULL AND d.archived_at IS NULL""",
        (isinstance(intent, Annotation) and bool(intent.quote), intent.source_id, intent.source_version_id),
    ).fetchone()
    if not source:
        raise ActionConflict("资料或版本已不可用，请重新选择。")
    label = f"{source['title']} · 版本 {source['version_number']}"
    revision = tuple(source)[:-1]
    if isinstance(intent, Annotation):
        if conn.execute("SELECT 1 FROM source_annotations WHERE id=?", (_record_id(intent),)).fetchone():
            raise ActionConflict("本条回答已收进随记，请在随记或回收站中查看。")
        # 摘要、个人批注和重复段落都不能冒充唯一坐标。
        text, quote = source["original"] or "", intent.quote
        start = None
        if quote and intent.start is not None and intent.end is not None:
            # 问答的定位可覆盖整段，snippet 只含该段开头的 240 字。
            if intent.start < intent.end <= len(text):
                excerpt = text[intent.start:intent.end]
                prefix = excerpt.lstrip()
                if prefix.startswith(quote):
                    start = intent.start + len(excerpt) - len(prefix)
        elif quote:
            first = text.find(quote)
            if first >= 0 and text.find(quote, first + 1) < 0:
                start = first
        return Target(db, f"{label} · 本文随记", revision, source["title"], start)

    if intent.graph_id != f"source-board:{intent.source_id}":
        graph = conn.execute(
            """SELECT title FROM knowledge_graphs WHERE id=? AND source_id=? AND source_version_id=?
               AND archived_at IS NULL AND deleted_at IS NULL AND source_detached_at IS NULL""",
            (intent.graph_id, intent.source_id, intent.source_version_id),
        ).fetchone()
        if not graph:
            raise ActionConflict("白板与资料版本不匹配，或已不可用。")
        label += f" · {graph['title']}"
    row = conn.execute("SELECT version, payload_json FROM board_overlays WHERE graph_id=?",
                       (intent.graph_id,)).fetchone()
    if (row["version"] if row else 0) != intent.expected_version:
        raise ActionConflict("白板已更新，请刷新后重新预览。")
    # 防止删除后同版本号重建，以及在预览和提交之间替换旧画布。
    digest = hashlib.sha256(row["payload_json"].encode()).digest() if row else None
    return Target(db, f"{label} · 白板 v{intent.expected_version}", (*revision, digest), source["title"])


def _annotation_text(intent: Annotation, target: Target) -> str:
    # 无对应证据时明确标为伴读摘录，不能伪造原文坐标。
    return intent.quote if target.anchor is not None else "【伴读摘录，非原文】"


def _describe(intent: Action, target: Target) -> tuple[str, list[tuple[str, str]]]:
    if isinstance(intent, Note):
        return "沉淀为随记", [("标题", intent.title), ("正文", intent.content), ("标签", "伴读")]
    if isinstance(intent, Annotation):
        return "收进随记", [("摘录", _annotation_text(intent, target)), ("随记", intent.note)]
    return f"新增 {len(intent.cards)} 张白板卡片和 {len(intent.cards)-1} 条连线", [
        ("中心主题" if i == 0 else f"要点 {i}", f"{card.title}\n{card.body}")
        for i, card in enumerate(intent.cards)
    ]


@dataclass(frozen=True)
class Pending:
    token: str
    deadline: float
    intent: Action
    target: Target


_TTL = 300
_pending: dict[str, Pending] = {}
_lock = Lock()


def preview(intent: Action) -> dict:
    if permission(intent.action) != Level.CONFIRM:
        raise ActionConflict("此操作不允许由伴读执行。")
    with closing(get_connection()) as conn:
        conn.execute("BEGIN")
        target = _target(conn, intent)
    title, changes = _describe(intent, target)
    key, token = secrets.token_urlsafe(18), secrets.token_urlsafe(32)
    with _lock:
        now = time.monotonic()
        for old in [k for k, item in _pending.items() if item.deadline <= now]:
            del _pending[old]
        if len(_pending) >= 64:
            raise ActionConflict("待确认的操作过多，请先取消其他提案。")
        _pending[key] = Pending(token, now + _TTL, intent.model_copy(deep=True), target)
    return {
        "id": key, "token": token, "level": Level.CONFIRM, "title": title,
        "destination": target.destination, "expires_at": int((time.time() + _TTL) * 1000),
        "changes": [{"label": name, "content": text} for name, text in changes],
    }


def _claim(key: str, thread_id: str, token: str) -> Pending:
    with _lock:
        item = _pending.get(key)
        if not item or item.intent.thread_id != thread_id or not secrets.compare_digest(item.token, token):
            raise ActionConflict("操作提案无效或已处理，请重新预览。")
        del _pending[key]  # 先消耗授权，再尝试写入。失败也不可自动重试。
        if item.deadline <= time.monotonic():
            raise ActionConflict("操作提案已过期，请重新预览。")
        return item


def cancel(key: str, thread_id: str, token: str) -> None:
    _claim(key, thread_id, token)


def _append_cards(payload: dict, intent: Cards, title: str) -> None:
    if not isinstance(payload, dict) or payload.get("schema_version", 4) != 4:
        raise ActionConflict("白板格式需要先在白板页面更新。")
    payload.setdefault("schema_version", 4)
    notes, edges = payload.setdefault("pinnedNotes", []), payload.setdefault("customEdges", [])
    if not isinstance(notes, list) or not isinstance(edges, list):
        raise ActionConflict("白板数据异常，未修改原画布。")
    group_id = _record_id(intent)
    if any(isinstance(note, dict) and note.get("id") == group_id for note in notes):
        raise ActionConflict("该回答已生成白板卡片，请刷新查看。")
    center = ""
    for card in intent.cards:
        cid = "pnote-" + secrets.token_hex(8) if center else group_id
        note = dict(card.model_dump(), id=cid, kind="note")
        if not center:
            center = cid
            note.update(heading="h2", sourceAnchor={
                "sourceId": intent.source_id, "versionId": intent.source_version_id, "sourceTitle": title,
            })
        else:
            edges.append({"id": "cedge-" + secrets.token_hex(8), "from": center, "to": cid, "label": "要点",
                          "color": "#2563eb", "curve": "bezier", "directed": True})
        notes.append(note)


def confirm(key: str, thread_id: str, token: str, *, confirmed: bool) -> dict:
    if confirmed is not True:
        raise ActionConflict("需要明确确认执行。")
    item = _claim(key, thread_id, token)
    intent = item.intent

    def guard(conn: sqlite3.Connection) -> None:
        # 由仓储在 BEGIN IMMEDIATE 内调用，目标复查与写入不能被其他连接插队。
        if item.deadline <= time.monotonic() or permission(intent.action) != Level.CONFIRM:
            raise ActionConflict("授权已失效，请重新预览。")
        if _target(conn, intent) != item.target:
            raise ActionConflict("操作目标已变化，请重新预览。")

    if isinstance(intent, Note):
        record = workspace_repo.create_standalone_note(
            intent.content, title=intent.title, color="sky", tags=["伴读"], note_id=_record_id(intent), before_write=guard)
    elif isinstance(intent, Annotation):
        start = item.target.anchor
        record = annotation_repo.create_source_annotation(
            intent.source_id, intent.source_version_id, _annotation_text(intent, item.target),
            annotation_id=_record_id(intent), note=intent.note, color="emerald", char_start=start,
            char_end=start + len(intent.quote) if start is not None else None, before_write=guard)
    else:
        with closing(get_connection()) as conn:
            conn.execute("BEGIN")
            guard(conn)
            row = conn.execute("SELECT payload_json FROM board_overlays WHERE graph_id=?",
                               (intent.graph_id,)).fetchone()
        try:
            payload = json.loads(row[0]) if row else {}
        except json.JSONDecodeError as exc:
            raise ActionConflict("白板格式异常，未修改原画布。") from exc
        _append_cards(payload, intent, item.target.source_title)
        record = workspace_repo.upsert_board_overlay(
            intent.graph_id, payload, expected_version=intent.expected_version, before_write=guard)
    return {"action": intent.action, "record": record}
