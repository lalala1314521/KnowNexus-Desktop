"""Observe actual workspace objects, then bind edits to the observed identities."""
from __future__ import annotations

import json
from contextlib import closing
from typing import Annotated

from pydantic import Field, field_validator, model_validator

from app.memory import database
from app.memory.repos import source_scope_repo as scopes
from app.services import action_history as legacy, agent_changes, agent_history
from app.services.action_history import ActionConflict, fingerprint
from app.services.agent_planning import UpdatePlan, effect_areas
from app.services.agent_tools import Arguments, CurrentSource, Library, Members, Read, ReadNote, Term, _WORKSPACE


_INLINE_NOTE_LIMIT = 600


class ScopedMembers(Members):
    space_name: Term = Field("", description="唯一专题全名，可代替 space_id，无需先查专题。")


class FindNotes(ScopedMembers):
    include_text: bool = Field(
        False,
        description="需要正文传 true，首屏按标题唯一命中且不超过600字则附全文。",
    )


class NotePage(Read):
    note_id: str = Field("", max_length=128)
    title: str = Field("", max_length=500)
    space_name: Term = ""

    @model_validator(mode="after")
    def check_selector(self):
        if self.note_id:
            if self.title or self.space_name:
                raise ValueError("不能混用笔记编号和名称。")
        elif not self.title or self.start:
            raise ValueError("请指定唯一标题，续读用 note_id。")
        return self


class Board(CurrentSource):
    graph_id: Term = ""
    start: int = Field(0, ge=0, le=100000)
    titles: list[Annotated[str, Field(min_length=1, max_length=200)]] = Field(default_factory=list, max_length=10)

    @field_validator("titles")
    @classmethod
    def unique_titles(cls, values):
        # Filtering preserves canvas order, so permutations have the same result.
        return sorted(set(values))


class Operations(Arguments):
    pass


WRITE = {"change_workspace", "undo_changes", "organize_current_note"}

GUIDE = """遵循本轮授权，分清目标、排除项、条件边界和所需答复。只核对、草稿或禁止修改均只读。前提逐项有据才执行，否则按备选或停下。已满足就不重复操作。
已知标题读正文直接用 read_note(title,space_name)，无需先查专题。模糊查正文用 find_notes(include_text=true)。数量、标题、标签、归属只查列表。指定卡片用 titles 一次查齐。非资料问题不查原文。区分批注与引文、待审与已核实关系。
计划不授权。用户指定计划与调整时机时分别公示，初始计划可与查阅同轮，调整用 reason 说明依据。写前定位目标，同组变更合并，写工具单独调用。只撤销 list_operations 核实的指定组。
仅需回执用 finish=true。否则对照 verified 的生效数 changed、未变项序号 unchanged 和返回的终稿核实要求，缺证才重查。冲突停止，未提交勿报成功。只答所问，用名称代替内部编号，不补推未经核实的细节。"""


class Workspace(Library):
    def __init__(self, *, task, **kwargs):
        super().__init__(**kwargs)
        self.task = task
        self.versions, self.notes, self.members, self.boards, self.spaces = {}, {}, {}, {}, {}
        self.note_scopes = {}
        self.note_metadata = {}
        self.operations = set()
        self.reads = []
        self.last_areas = []
        self.tools.update(_WORKSPACE)
        self.tools.update({
            "update_plan": (UpdatePlan, "替换公开计划。简短标题或上版序号(从1起)，前缀 >进行中(限一项) +完成 ~跳过，无前缀待办。如[\">查阅\",\"整理\"]→[\"+1\",\">2\"]。勿含ID或推理。"),
            "read_board": (Board, "读白板。核对指定卡片时用 titles 一次查齐多个已知标题，保留重名。单篇可省版本，多画布选 graph_id。"),
            "change_workspace": (agent_changes.Changes, "提交跨对象或多项变更。instruction 摘录用户原话，changes 是对象数组。禁止猜 ID。"),
            "list_operations": (Operations, "查看本会话操作与撤销状态，取得可用撤销回执。"),
            "undo_changes": (agent_changes.Undo, "撤销已查到的一组操作。instruction 必须引用用户本次撤销指令。"),
        })
        self.tools["find_sources"] = (ScopedMembers, self.tools["find_sources"][1])
        self.tools["find_notes"] = (
            FindNotes,
            "按标题查笔记。指定专题仅列其成员，否则按标题查询附所属专题。",
        )
        self.tools["read_note"] = (NotePage, "按 note_id 或精确 title（可加专题全名 space_name）读正文。续读用 note_id 和 next_start。")

    def target_metadata(self, target):
        """Bind an explicit UI attachment at turn start, never prefetch note content."""
        kind, key = target["kind"], target["id"]
        if kind not in ("note", "space"):
            return None
        with database.storage_lock, closing(database.get_connection()) as conn:
            self.task.check_storage()
            if kind == "space":
                row = conn.execute("SELECT * FROM spaces WHERE id=? AND deleted_at IS NULL", (key,)).fetchone()
                if row:
                    self.spaces[key] = agent_history.space_fingerprint(row)
                    return {"space_id": key, "name": row["name"][:160]}
            else:
                row = conn.execute("SELECT id,title,tags_json,pinned FROM standalone_notes "
                                   "WHERE id=? AND deleted_at IS NULL", (key,)).fetchone()
                if row:
                    self.notes[key] = {"title": fingerprint(row["title"])}
                    self.tools["organize_current_note"] = (
                        agent_changes.OrganizeCurrentNote, "当前笔记已定位，直接调整标签或置顶，无需先读正文。")
                    return {"note_id": key, "title": row["title"][:160], **self._metadata(row)}
        return {"error": "当前对象已失效，不可代用同名对象。"}

    def prepare_snapshot(self):
        # Creating a lazy scope can itself commit. Observe data_version only
        # afterwards, so the first real read is reusable like subsequent pages.
        with database.storage_lock:
            self.task.check_storage()
            self.task.active()
            self._freeze()

    def call(self, name, raw):
        if name == "update_plan":
            return {"error": "只能在当前对话的执行过程中更新计划。"}
        try:
            if name == "search_web":
                return super().call(name, raw)
            with database.storage_lock:
                self.task.check_storage()
                first_citation = len(self.sources)
                result = super().call(name, raw)
                if name in ("inspect_concept", "read_annotations") and len(self.sources) > first_citation:
                    self._remember(name, {"items": self.sources[first_citation:]})
                if name in ("read_source", "find_sources", "search_passages", "find_spaces") and not result.get("error"):
                    self._remember(name, result)
                if not result.get("error") and name in ("read_source", "read_board", "read_note"):
                    ref = {k: result[k] for k in ("source_version_id", "graph_id", "note_id") if result.get(k)}
                    if ref and ref not in self.reads:
                        self.reads.append(ref)
                return result
        except ActionConflict as exc:
            return {"error": str(exc), "status": "not_applied"}
        except (ValueError, TypeError, OverflowError):
            return {"error": "目标数据或工具参数无效，未执行操作。", "status": "not_applied"}

    def after_write(self, effects):
        # Only committed effects invalidate the corresponding observations.
        # Keep independent read dependencies for subsequent, conditional work.
        self.last_areas = effect_areas(effects)
        self.operations.clear()
        for effect in effects:
            if effect["op"] in ("create_note", "patch_note", "organize_note"):
                nid = effect["note_id"]
                self.note_metadata.pop(nid, None)
                self.note_versions.pop(nid, None)
                self.complete_text.pop(nid, None)
                self.notes.pop(nid, None)
            elif effect["op"] == "create_space":
                self.spaces.pop(effect["space_id"], None)
            elif effect["op"] in ("remove_member", "add_member"):
                kind = effect["kind"]
                self.members.pop((effect["space_id"], kind, effect[kind + "_id"]), None)
                if kind == "note":
                    self.note_scopes.get(effect["note_id"], set()).discard(effect["space_id"])
            elif "graph_id" in effect:
                self.boards.pop(effect["graph_id"], None)

    def _observe_spaces(self, conn, kind, key, item):
        rows = conn.execute("""SELECT s.*, i.added_at FROM spaces s
            JOIN space_items i ON i.space_id=s.id
            WHERE i.item_type=? AND i.item_id=? AND s.deleted_at IS NULL
            ORDER BY s.id LIMIT 13""", (kind, key)).fetchall()
        item["spaces"] = []
        for row in rows[:12]:
            sid = row["id"]
            self.spaces[sid] = agent_history.space_fingerprint(row)
            self.members[sid, kind, key] = row["added_at"]
            item["spaces"].append({"space_id": sid, "name": row["name"][:160]})
        if len(rows) > 12:
            item["spaces_incomplete"] = True

    def _metadata(self, row):
        meta = agent_history.note_metadata(row)
        self.note_metadata[row["id"]] = meta
        return meta

    def _note_details(self, conn, row, args):
        key = row["id"]
        details = {"source_id": row["source_id"], "source_version_ids": [r[0] for r in conn.execute(
            "SELECT version_id FROM note_source_refs WHERE note_id=? LIMIT 12", (key,))]}
        if args.start == 0:
            self._observe_spaces(conn, "note", key, details)
        # Bind the edit to the very same row used to produce this page.
        self.notes[key] = dict(self.note_versions[key])
        return {**details, **self._metadata(row)}

    def _remember(self, name, result):
        filters = result.get("filters", {})
        space = filters.get("space_id")
        with closing(database.get_connection()) as conn:
            if space and filters.get("space_name"):
                self._resolve_space(conn, filters["space_name"], space)
                self.spaces[space] = agent_history.space_hash(conn, space)
            for item in result.get("items", result.get("matches", [result])):
                if name == "find_spaces":
                    key = item["space_id"]
                    self.spaces[key] = agent_history.space_hash(conn, key)
                    continue
                version = item["source_version_id"]
                row = conn.execute("SELECT source_id,content_hash FROM source_versions WHERE id=?", (version,)).fetchone()
                if not row:
                    raise ActionConflict("来源已变化。")
                kind, key = "source", row["source_id"]
                self.versions[version] = (key, row["content_hash"])
                if space:
                    args = (space, kind, key)
                    self.members[args] = agent_history.membership(conn, *args)
                if name == "read_source" and item.get("char_start") == 0:
                    self._observe_spaces(conn, kind, key, item)

    @staticmethod
    def _resolve_space(conn, name, expected):
        rows = conn.execute("SELECT id FROM spaces WHERE name=? AND deleted_at IS NULL LIMIT 2",
                            (name,)).fetchall()
        if len(rows) != 1 or (expected and rows[0][0] != expected):
            raise ActionConflict("专题全名未唯一匹配或与编号不符，请核对专题。")
        return rows[0][0]

    def _by_space(self, conn, args):
        if isinstance(args, ScopedMembers) and args.space_name:
            # Resolve before pagination so the cursor is bound to the actual
            # space even if a namesake replaces it between pages.
            sid = self._resolve_space(conn, args.space_name, args.space_id)
            return args.model_copy(update={"space_id": sid})
        return args

    def _source(self, conn, name, args):
        return super()._source(conn, name, self._by_space(conn, args))

    def _find_notes(self, conn, args):
        resolved = self._by_space(conn, args)
        result = super()._workspace(conn, "find_notes", resolved)
        if result.get("error"):
            return result
        space = resolved.space_id
        if space and resolved.space_name:
            self._resolve_space(conn, resolved.space_name, space)
        if space and (resolved.space_name or result["items"]):
            self.spaces[space] = agent_history.space_hash(conn, space)
        items = result["items"]
        inline = (
            resolved.include_text
            and bool(resolved.query)
            and not resolved.cursor
            and bool(result.get("exhausted"))
            and result.get("next_cursor") is None
            and len(items) == 1
        )
        # Avoid loading a long document into Python for an optional preview.
        cols = "id,title,source_id,tags_json,pinned"
        if inline:
            cols += ",updated_at,CASE WHEN length(content)<=? THEN content END AS content"
        for item in items:
            key = item["note_id"]
            row = conn.execute(
                f"SELECT {cols} FROM standalone_notes WHERE id=? AND deleted_at IS NULL",
                (_INLINE_NOTE_LIMIT, key) if inline else (key,),
            ).fetchone()
            if not row or row["title"][:160] != item["title"] or (inline and row["updated_at"] != item["updated_at"]):
                raise ActionConflict("笔记已变化。")
            item["source_id"] = row["source_id"]
            item.update(self._metadata(row))
            if space:
                member_key = (space, "note", key)
                observed = agent_history.membership(conn, *member_key)
                if observed is None:
                    raise ActionConflict("笔记归属已变化，请重新核对。")
                self.members[member_key] = observed
                self.note_scopes.setdefault(key, set()).add(space)
            if inline and row["content"] is not None and len(row["content"]) <= _INLINE_NOTE_LIMIT:
                version = {field: fingerprint(row[field]) for field in ("title", "content")}
                self.note_versions[key] = version
                self.complete_text[key] = version["content"]
                self.notes[key] = dict(version)
                if not space:
                    item.update(self._note_details(conn, row, ReadNote(note_id=key)))
                text = row["content"]
                item.update(text=text, total=len(text), next_start=None)
                ref = {"note_id": key}
                if ref not in self.reads:
                    self.reads.append(ref)
            else:
                seen = self.notes.setdefault(key, {})
                seen["title"] = fingerprint(row["title"])
                if resolved.query and not space:
                    self._observe_spaces(conn, "note", key, item)
        return result

    def _named_note(self, conn, args):
        # A name lookup must not drift between resolving the title, membership and text.
        conn.execute("BEGIN")
        sid = self._resolve_space(conn, args.space_name, "") if args.space_name else ""
        rows = conn.execute(f"""SELECT n.id FROM standalone_notes n
            WHERE n.deleted_at IS NULL AND n.title=? AND {self._membership("note", "n.id")}
            LIMIT 2""", (args.title, sid, sid)).fetchall()
        if not rows:
            return {"error": "指定范围未找到完全同名笔记，可用 find_notes 核对标题。"}
        if len(rows) != 1:
            return {"error": "存在同名笔记，请核对专题或让用户指定目标。"}
        key = rows[0][0]
        page = super()._workspace(conn, "read_note", ReadNote(note_id=key, length=args.length))
        if sid:
            # Preserve the filter even when the note has more than 12 memberships.
            self.members[sid, "note", key] = agent_history.membership(conn, sid, "note", key)
            self.spaces[sid] = agent_history.space_hash(conn, sid)
            self.note_scopes.setdefault(key, set()).add(sid)
        return page

    def _workspace(self, conn, name, args):
        if name == "read_note" and args.title:
            return self._named_note(conn, args)
        if name == "read_board":
            return self._board(conn, args)
        if name == "find_notes":
            return self._find_notes(conn, args)
        if name == "list_operations":
            rows = conn.execute("""SELECT * FROM agent_action_receipts WHERE thread_id=?
                ORDER BY created_at DESC,rowid DESC LIMIT 20""", (self.task.thread,)).fetchall()
            self.operations = {row["id"] for row in rows}
            return {"operations": [agent_history.public(row) for row in rows]}
        if name not in WRITE:
            return super()._workspace(conn, name, self._by_space(conn, args))
        if self.task.replayed:
            raise ActionConflict("此请求已有回执，重试只核对已有结果。请新发指令进行其他操作。")
        if not args.instruction.strip() or not any(
            args.instruction in text for text in self.task.instructions
        ):
            raise ActionConflict("只能按本轮用户明确的写入指令操作。")
        if name == "organize_current_note":
            return agent_changes.apply(self, args.bind(self.target["id"]))
        if name == "change_workspace":
            return agent_changes.apply(self, args)
        if args.receipt_id not in self.operations:
            raise ActionConflict("请先读取本会话操作记录。")
        with self.task.transaction() as tx:
            row = tx.execute("SELECT * FROM agent_action_receipts WHERE id=? AND thread_id=?",
                             (args.receipt_id, self.task.thread)).fetchone()
            if not row:
                raise ActionConflict("回执已失效。")
            result = agent_history.undo(tx, row, request=self.task.request)
        item = result["operation"]
        self.task.receipts = [r for r in self.task.receipts if r["id"] != item["id"]] + [item]
        self.after_write(json.loads(row["effects_json"]))
        return {"status": "undone", "receipt_id": item["id"]}

    def _board(self, conn, args):
        self._freeze()
        version = args.source_version_id or (self.ids[0] if self.ids and len(self.ids) == 1 else None)
        predicate, params = scopes.scope_sql(conn, source_version_ids=self.ids, source_scope_id=self.scope_id)
        row = conn.execute(f"""SELECT v.source_id FROM source_versions v JOIN source_documents d ON d.id=v.source_id
                              WHERE v.id=? AND ({predicate})""", (version, *params)).fetchone()
        if not row:
            raise ActionConflict("请先在当前范围内确定资料版本。")
        source = row[0]
        info = agent_history.check_source(conn, source, version)
        graphs = [dict(r) for r in conn.execute("""SELECT id graph_id, title FROM knowledge_graphs
            WHERE source_id=? AND source_version_id=? AND archived_at IS NULL AND deleted_at IS NULL
            AND source_detached_at IS NULL ORDER BY id LIMIT 30""", (source, version))]
        fallback = "source-board:" + source
        if not graphs or conn.execute("SELECT 1 FROM board_overlays WHERE graph_id=?", (fallback,)).fetchone():
            graphs.append(dict(graph_id=fallback, title=info["title"]))
        if not args.graph_id and len(graphs) > 1:
            return {"boards": graphs}
        key = args.graph_id or graphs[0]["graph_id"]
        if not any(g["graph_id"] == key for g in graphs):
            raise ActionConflict("当前版本没有此白板。")
        payload, rev = legacy.read_board(conn, key)
        cards = agent_history.board_notes(payload)
        if args.titles:
            cards = [c for c in cards if c.get("title") in args.titles]
        end = args.start + 10
        limit = 8000 if args.titles and len(cards) == 1 else 480
        page = [{"card_id": c.get("id"), "title": str(c.get("title", ""))[:200],
                 **({"kind": c["kind"]} if c.get("kind") in ("table", "image", "link") else {}),
                 "body": str(c.get("body", ""))[:limit],
                 **({"body_truncated": True} if len(str(c.get("body", ""))) > limit else {})}
                for c in cards[args.start:end]]
        self.versions[version] = (source, info["content_hash"])
        visible = {c["card_id"] for c in page}
        previous = self.boards.get(key)
        if previous and previous[:3] == (source, version, rev):
            visible.update(previous[3])
        self.boards[key] = (source, version, rev, visible)
        return {"graph_id": key, "source_version_id": version, "version": rev, "cards": page,
                "next_start": end if end < len(cards) else None}
