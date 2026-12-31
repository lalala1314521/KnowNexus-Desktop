"""Typed, composable edits. The model chooses operations, never IDs for new objects."""
from __future__ import annotations

import json
import secrets
import time
from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.memory.repos import workspace_repo as repo
from app.services import action_history as legacy, agent_history as history
from app.services.action_history import ActionConflict, fingerprint
from app.services.agent_tools import Id


class Edit(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class NewNote(Edit):
    op: Literal["create_note"]
    title: Annotated[str, Field(min_length=1, max_length=500)]
    content: str = Field(max_length=100_000)
    source_version_ids: list[Id] = Field(default_factory=list, max_length=12)


class Patch(Edit):
    old: str = Field(max_length=8000, description="要替换的唯一原文。追加时传空字符串。")
    new: str = Field(max_length=8000, description="替换或追加的文字，换行需显式给出。")


class PatchNote(Patch):
    op: Literal["patch_note"]
    note_id: Id
    field: Literal["title", "content"]


class NoteOrganization(Edit):
    add_tags: list[Id] = Field(default_factory=list, max_length=16)
    remove_tags: list[Id] = Field(default_factory=list, max_length=16)
    pin: Literal["keep", "pin", "unpin"] = "keep"


class OrganizeNote(NoteOrganization):
    op: Literal["organize_note"]
    note_id: Id


class Attach(Edit):
    op: Literal["attach_source"]
    note_id: Id
    source_version_id: Id


class NewSpace(Edit):
    op: Literal["create_space"]
    name: Id


class Member(Edit):
    op: Literal["add_member", "remove_member"]
    space_id: Id
    kind: Literal["note", "source"]
    item_id: Id = Field(description="笔记 ID 或资料 ID，不是版本 ID。")


class NewCard(Edit):
    op: Literal["add_card"]
    graph_id: Id
    title: Id
    body: str = Field(max_length=8000)


class AssetCard(Edit):
    op: Literal["add_asset"]
    graph_id: Id
    asset_id: Id = Field(description="仅限本轮 read_source(view=assets) 返回的编号。")


class PatchCard(Patch):
    op: Literal["patch_card"]
    graph_id: Id
    card_id: Id
    field: Literal["title", "body"]


Operation = Annotated[NewNote | PatchNote | OrganizeNote | NewSpace | Member | NewCard | AssetCard | PatchCard | Attach,
                      Field(discriminator="op")]


class Commit(Edit):
    finish: bool = Field(False, description="完成全部且只需回执才传 true。")
    instruction: str = Field(min_length=1, max_length=2000, description="连续摘录本轮用户授权原话。")


class Changes(Commit):
    @classmethod
    def tool_schema(cls):
        return change_parameters(cls)

    @classmethod
    def parameter_hint(cls, location):
        # A flattened provider schema exposes the fields of unrelated operations.
        # On failure return the selected branch only, never values supplied by the model.
        if len(location) < 3 or location[0] != "changes":
            return ""
        for variant in cls.model_json_schema()["$defs"].values():
            fields = variant["properties"]
            tag = fields["op"]
            if location[2] not in (tag.get("enum") or [tag.get("const")]):
                continue
            names = [key for key in fields if key != "op"]
            return f"这项 op={location[2]} 只能另传 {', '.join(names)}，不相关字段请省略。"
        return ""

    changes: list[Operation] = Field(
        min_length=1, max_length=16, description="一起生效，@1 引用第1项创建的对象。")


class OrganizeCurrentNote(Commit, NoteOrganization):
    """A bound single-object signature, backed by the same typed transaction."""
    def bind(self, note_id):
        edit = OrganizeNote(op="organize_note", note_id=note_id,
                            **self.model_dump(include=set(NoteOrganization.model_fields)))
        return Changes(instruction=self.instruction, finish=self.finish, changes=[edit])


class Undo(Commit):
    receipt_id: Id


def change_parameters(cls):
    """Share field declarations on the wire. The discriminated union still validates every edit."""
    schema = cls.model_json_schema()
    variants = schema.pop("$defs")
    properties = {}
    signatures = []
    operations = []
    for variant in variants.values():
        fields = variant["properties"]
        tag = fields["op"]
        names = tag.get("enum") or [tag["const"]]
        operations.extend(names)
        args = []
        for key, field in fields.items():
            if key == "op":
                continue
            shared = properties.setdefault(key, dict(field))
            # Wire constraints must cover every variant independently of $defs
            # order. The discriminated validator applies the exact per-op limit.
            for constraint, combine in (("minLength", min), ("maxLength", max)):
                if constraint in field and constraint in shared:
                    shared[constraint] = combine(shared[constraint], field[constraint])
                else:
                    shared.pop(constraint, None)
            if key == "field":
                args.append("field=" + "|".join(field["enum"]))
                properties[key] = {"type": "string"}
            else:
                args.append(key if key in variant["required"] else key + "?")
        signatures.append("/".join(names) + "(" + ",".join(args) + ")")
    properties = {"op": {"type": "string", "enum": operations}, **properties}
    schema["properties"]["changes"]["items"] = {
        "type": "object", "properties": properties, "additionalProperties": False,
        "required": ["op"], "description": "每项只传对应参数，?为可选：" + "；".join(signatures),
    }
    return schema


def replace(text, change):
    if change.old and text.count(change.old) != 1:
        raise ActionConflict("原文缺失或不唯一，请读取并选取唯一片段。")
    updated = text.replace(change.old, change.new, 1) if change.old else text + change.new
    limit = {"title": 200 if isinstance(change, PatchCard) else 500, "body": 8000, "content": 100_000}
    if not updated.strip() or len(updated) > limit[change.field]:
        raise ActionConflict("编辑后内容为空或超长。")
    return updated


def inverse_delta(old, new):
    """Keep only the removed span, never duplicate the rest of the document."""
    start = 0
    limit = min(len(old), len(new))
    while start < limit and old[start] == new[start]:
        start += 1
    end = 0
    while end < limit - start and old[-1-end] == new[-1-end]:
        end += 1
    return dict(start=start, stop=len(new)-end, removed=old[start:len(old)-end], after=fingerprint(new))


class Batch:
    def __init__(self, conn, workspace, materials=None):
        self.conn = conn
        self.materials = materials or {}
        self.workspace = workspace
        self.effects = []
        self.ids = {}
        self.changed_boards = {}
        self.changed_fields = {}
        self.metadata = {}
        self.preserved_fields = {}
        # Expected values come from the requested edits, never from a repository
        # success flag. Later edits to one field supersede its intermediate state.
        self.created_notes = {}
        self.created_spaces = {}
        self.memberships = {}
        self.links = set()
        self.cards = {}
        self.unchanged = []
        self.content_slots = {}
        self.seen = set()

    def source(self, version):
        if version not in self.workspace.versions:
            raise ActionConflict("请先在当前范围定位该版本。")
        sid, expected = self.workspace.versions[version]
        if history.check_source(self.conn, sid, version)["content_hash"] != expected:
            raise ActionConflict("资料内容已变化。")
        return sid

    def resolve(self, kind, key):
        if key.startswith("@"):
            value = self.ids.get(key, {}).get(kind + "_id")
            if value:
                return value
        elif kind == "space" and key in self.workspace.spaces:
            if history.space_hash(self.conn, key) == self.workspace.spaces[key]:
                return key
        elif kind == "note" and key in self.workspace.notes:
            row = self.conn.execute("SELECT title FROM standalone_notes WHERE id=? AND deleted_at IS NULL",
                                    (key,)).fetchone()
            expected = self.changed_fields.get((key, "title"), self.workspace.notes[key]["title"])
            if row and fingerprint(row[0]) == expected:
                return key
        raise ActionConflict("目标未定位或已改变，请先查阅目标。")

    def attach(self, note, version):
        sid = self.source(version)
        self.links.add((note, sid, version))
        if self.conn.execute("INSERT OR IGNORE INTO note_source_refs VALUES(?,?,?)", (note, sid, version)).rowcount:
            self.effects.append(dict(op="attach_source", note_id=note, source_id=sid, source_version_id=version))

    def create(self, change):
        if isinstance(change, NewSpace):
            if self.conn.execute("SELECT 1 FROM spaces WHERE name=? COLLATE NOCASE AND deleted_at IS NULL",
                                 (change.name.strip(),)).fetchone():
                raise ActionConflict("已存在同名专题，请先查找并复用。")
            sid = repo.create_space(change.name, connection=self.conn)["id"]
            self.created_spaces[sid] = change.name.strip()
            self.effects.append(dict(op=change.op, space_id=sid, after=history.space_hash(self.conn, sid)))
            return {"space_id": sid}

        versions = change.source_version_ids
        sid = self.source(versions[0]) if versions else None
        nid = repo.create_standalone_note(change.content, title=change.title, source_id=sid,
                                          connection=self.conn)["id"]
        self.created_notes[nid] = (change.title.strip(), change.content.strip(), sid)
        self.effects.append(dict(op=change.op, note_id=nid, source_id=sid,
                                 item_hash=legacy.item_fingerprint(self.conn, "note", nid)))
        for version in versions:
            self.attach(nid, version)
        return {"note_id": nid}

    def patch_note(self, change):
        nid, field = change.note_id, change.field
        old = self.conn.execute("SELECT title,content FROM standalone_notes WHERE id=? AND deleted_at IS NULL",
                                (nid,)).fetchone()
        # Only advance the observed value inside this transaction. A rollback
        # must leave the request's original read set untouched.
        expected = self.changed_fields.get((nid, field), self.workspace.notes.get(nid, {}).get(field))
        if not old or fingerprint(old[field]) != expected:
            raise ActionConflict("请先读笔记。原字段已变化时必须核对新稿，不得覆盖。")
        # Preserve the sibling as it was at edit time without authorizing
        # an unread field or rejecting an independent prior user edit.
        other = "content" if field == "title" else "title"
        self.preserved_fields.setdefault((nid, other), fingerprint(old[other]))
        new = replace(old[field], change).strip()
        self.changed_fields[nid, field] = fingerprint(new)
        if new != old[field]:
            repo.update_standalone_note(nid, connection=self.conn, expected={field: old[field]}, **{field: new})
            self.effects.append(dict(op=change.op, note_id=nid, field=field, **inverse_delta(old[field], new)))
        return {"note_id": nid}

    def member(self, change):
        space = self.resolve("space", change.space_id)
        kind, key = change.kind, change.item_id
        if kind == "note":
            key = self.resolve("note", key)
            target = dict(note_id=key)
        else:
            version = next((v for v, (s, _) in self.workspace.versions.items() if s == key), None)
            self.source(version)
            target = dict(source_id=key, source_version_id=version)
        args = (space, kind, key)
        before = history.membership(self.conn, *args)
        self.memberships[args] = before
        if change.op == "remove_member":
            if before is None:
                return target
            if self.workspace.members.get(args) != before:
                raise ActionConflict("请先按该专题查询成员，确认当前归属。")
            self.conn.execute("DELETE FROM space_items WHERE space_id=? AND item_type=? AND item_id=?", args)
            after = None
        else:
            if before is not None:
                return target
            after = datetime.now(timezone.utc).isoformat(timespec="microseconds")
            self.conn.execute("INSERT INTO space_items(space_id,item_type,item_id,added_at) VALUES(?,?,?,?)",
                              (*args, after))
        self.conn.execute("UPDATE spaces SET updated_at=CURRENT_TIMESTAMP WHERE id=?", (space,))
        self.memberships[args] = after
        self.effects.append(dict(op=change.op, space_id=space, kind=kind, before=before, after=after, **target))
        return target

    def card(self, change):
        gid = change.graph_id
        if gid not in self.workspace.boards:
            raise ActionConflict("请先读取目标白板。")
        source, version, expected, visible = self.workspace.boards[gid]
        self.source(version)
        history.check_graph(self.conn, gid, source, version)
        payload, rev = legacy.read_board(self.conn, gid)
        if rev != self.changed_boards.get(gid, expected):
            raise ActionConflict("白板已更新，请先核对最新画布。")
        cards = history.board_notes(payload)
        effect = dict(op=change.op, graph_id=gid, source_id=source, source_version_id=version)
        if isinstance(change, (NewCard, AssetCard)):
            title = history.check_source(self.conn, source, version)["title"]
            right = max((int(c.get("x", 0)) + int(c.get("width", 280)) for c in cards), default=0)
            if right > 999_900:
                raise ActionConflict("白板边缘没有放置空间。")
            key = "pnote-" + secrets.token_hex(8)
            card = dict(id=key, x=right+48, y=80, color="#fef3c7", width=280, heading="h2")
            if isinstance(change, AssetCard):
                card.update(self.materials[change.asset_id])
                effect["op"] = "add_card"
            else:
                card.update(kind="note", title=change.title, body=change.body,
                            sourceAnchor={"sourceId": source, "versionId": version, "sourceTitle": title})
            cards.append(card)
            effect.update(card_id=key, after=legacy.board_part_hash(card))
        else:
            key, field = change.card_id, change.field
            if key not in visible:
                raise ActionConflict("请先读取该卡片。")
            card = history.card_by_id(cards, key)
            old = card.get(field)
            if not isinstance(old, str):
                raise ActionConflict("卡片字段不可编辑。")
            card[field] = replace(old, change)
            if old == card[field]:
                self.cards.setdefault(gid, {})[key] = legacy.board_part_hash(card)
                return {"card_id": key}
            effect.update(card_id=key, field=field, **inverse_delta(old, card[field]))
        self.cards.setdefault(gid, {})[key] = legacy.board_part_hash(card)
        repo.upsert_board_overlay(gid, payload, expected_version=rev, connection=self.conn)
        self.changed_boards[gid] = rev + 1
        self.effects.append(effect)
        return {"card_id": key}

    def organize(self, change):
        nid = self.resolve("note", change.note_id)
        add, remove = repo._clean_tags(change.add_tags), repo._clean_tags(change.remove_tags)
        if (set(add).intersection(remove) or len(add) != len(change.add_tags)
                or len(remove) != len(change.remove_tags) or not (add or remove or change.pin != "keep")):
            raise ActionConflict("请指定置顶状态或互不重复的有效标签。")
        current = history.read_metadata(self.conn, nid)
        observed = self.workspace.note_metadata.get(nid, {}) if nid not in self.created_notes else current
        updates = {}
        if add or remove:
            updates["tags"] = repo._clean_tags([t for t in current["tags"] if t not in remove] + add)
        if change.pin != "keep":
            updates["pinned"] = change.pin == "pin"
        for field, value in updates.items():
            before = current[field]
            if before != self.metadata.get((nid, field), observed.get(field)):
                raise ActionConflict("标签或置顶状态已变化，请重新查阅笔记。")
            self.metadata[nid, field] = value
            if before != value:
                self.effects.append(dict(op=change.op, note_id=nid, field=field, before=before,
                                         after=fingerprint(value)))
        changed = {k: v for k, v in updates.items() if current[k] != v}
        if changed:
            repo.update_standalone_note(nid, expected={k: current[k] for k in changed},
                                        connection=self.conn, **changed)
        return {"note_id": nid, **updates}

    def execute(self, changes):
        # Validate explicit scope predicates before this group can intentionally
        # move a note. An edit in another window may have changed only membership.
        targets = {c.note_id for c in changes if isinstance(c, (PatchNote, Attach, OrganizeNote))}
        targets.update(c.item_id for c in changes if isinstance(c, Member) and c.kind == "note")
        for nid in sorted(targets):
            spaces = self.workspace.note_scopes.get(nid)
            if not spaces:
                continue
            self.resolve("note", nid)
            for sid in spaces:
                member = (sid, "note", nid)
                if history.membership(self.conn, *member) != self.workspace.members[member]:
                    raise ActionConflict("笔记归属已变化，整组未提交。请重新核对。")
                self.resolve("space", sid)
        for i, change in enumerate(changes, 1):
            before = len(self.effects)
            signature = fingerprint(change.model_dump())
            if signature in self.seen:
                raise ActionConflict("同组重复操作，请去重。")
            self.seen.add(signature)
            if isinstance(change, (NewNote, NewSpace)):
                result = self.create(change)
            elif isinstance(change, PatchNote):
                result = self.patch_note(change)
            elif isinstance(change, OrganizeNote):
                result = self.organize(change)
            elif isinstance(change, Member):
                result = self.member(change)
            elif isinstance(change, Attach):
                nid = self.resolve("note", change.note_id)
                self.attach(nid, change.source_version_id)
                result = {"note_id": nid}
            else:
                result = self.card(change)
            self.ids[f"@{i}"] = result
            if len(self.effects) == before:
                self.unchanged.append(i)
            if isinstance(change, PatchNote) and change.field == "content":
                self.content_slots[change.note_id] = f"@{i}"

    def verify(self, *, preview):
        """Read the final state on the writer connection, before issuing a receipt."""
        def require(ok):
            if not ok:
                raise ActionConflict("写入结果与请求不一致，整组未提交。请核对目标后再操作。")

        for (nid, field), expected in self.metadata.items():
            require(history.read_metadata(self.conn, nid)[field] == expected)
        for sid, name in self.created_spaces.items():
            require(self.conn.execute("SELECT 1 FROM spaces WHERE id=? AND name=? AND deleted_at IS NULL",
                                      (sid, name)).fetchone())
        for key, expected in self.memberships.items():
            require(history.membership(self.conn, *key) == expected)
        for link in self.links:
            require(self.conn.execute("SELECT 1 FROM note_source_refs WHERE note_id=? AND source_id=? AND version_id=?",
                                      link).fetchone())
        for gid, expected_cards in self.cards.items():
            payload, rev = legacy.read_board(self.conn, gid)
            require(rev == self.changed_boards.get(gid, self.workspace.boards[gid][2]))
            cards = history.board_notes(payload)
            for key, expected in expected_cards.items():
                require(legacy.board_part_hash(history.card_by_id(cards, key, text_only=False)) == expected)

        # Only echo a short, already disclosed note, once per final version.
        remaining = 600 if preview else 0
        targets = sorted(self.created_notes.keys() | {n for n, _ in self.changed_fields})
        for nid in targets:
            row = self.conn.execute("SELECT title,content,source_id FROM standalone_notes "
                                    "WHERE id=? AND deleted_at IS NULL", (nid,)).fetchone()
            require(row)
            if nid in self.created_notes:
                require(tuple(row) == self.created_notes[nid])
            else:
                for field in ("title", "content"):
                    key = (nid, field)
                    expected = self.changed_fields.get(key, self.preserved_fields.get(key))
                    require(fingerprint(row[field]) == expected)
            if (nid in self.content_slots and len(row["content"]) <= remaining
                    and self.workspace.complete_text.get(nid) == self.workspace.notes[nid]["content"]):
                self.ids[self.content_slots[nid]]["text"] = row["content"]
                remaining -= len(row["content"])
        return {"changed": len(self.ids) - len(self.unchanged), "unchanged": self.unchanged}


_LABELS = {"create_note": "新建笔记", "patch_note": "编辑笔记", "add_card": "新增卡片", "add_asset": "添加资料素材",
           "patch_card": "修改卡片", "create_space": "新建专题", "add_member": "加入专题",
           "remove_member": "移出专题", "attach_source": "关联原文", "organize_note": "整理笔记"}


def _written_field(effect):
    if effect["op"] in ("patch_note", "patch_card", "organize_note"):
        return tuple(effect.get(k) for k in ("op", "note_id", "graph_id", "card_id", "field"))
    if effect["op"] in ("add_member", "remove_member", "attach_source"):
        return tuple(effect.get(k) for k in ("op", "space_id", "note_id", "source_id"))
    return None


def apply(workspace, args):
    from app.services.board_images import card_transaction
    task = workspace.task
    with card_transaction(workspace, args.changes) as (conn, materials):
        # Creation slots belong to a logical task, independent of model call IDs,
        # wording or revisions. Multiple same-kind outputs travel together.
        prior = conn.execute("SELECT id,payload_hash,slot FROM agent_action_receipts WHERE task_id=?",
                             (task.id,)).fetchall()
        signature = fingerprint([c.model_dump() for c in args.changes])
        creating = {c.op for c in args.changes if isinstance(c, (NewNote, NewSpace, NewCard, AssetCard))}
        for row in prior:
            if row["payload_hash"] == signature or creating.intersection(row["slot"].split("/")):
                raise ActionConflict("本任务已提交对应操作，请查回执，不能重复创建。")
        slot = "/".join([str(len(prior)), *sorted(creating)])
        batch = Batch(conn, workspace, materials)
        batch.execute(args.changes)
        if task.resume:
            # Check resolved targets inside the same transaction, including aliases.
            written = {_written_field(e) for row in conn.execute(
                "SELECT effects_json FROM agent_action_receipts WHERE task_id=?", (task.id,))
                for e in json.loads(row[0])}
            written.discard(None)
            if any(_written_field(e) in written for e in batch.effects):
                raise ActionConflict("续接前已提交过该字段，请核对操作记录。整组未提交。")
        verified = batch.verify(preview=not args.finish)
        if not batch.effects:
            return {"status": "unchanged", "objects": batch.ids, "verified": verified}
        key = "ag_" + secrets.token_hex(12)
        summary = "、".join(_LABELS[c.op] for i, c in enumerate(args.changes, 1) if i not in batch.unchanged)
        conn.execute("""INSERT INTO agent_action_receipts
            (id,request_id,task_id,thread_id,slot,payload_hash,summary,effects_json,created_at)
            VALUES (?,?,?,?,?,?,?,?,?)""", (key, task.request, task.id, task.thread, slot, signature, summary,
                                        json.dumps(batch.effects, ensure_ascii=False), int(time.time()*1000)))
    task.receipts.append(dict(id=key, summary=summary))
    workspace.after_write(batch.effects)
    return {"status": "committed", "receipt_id": key, "objects": batch.ids, "verified": verified}
