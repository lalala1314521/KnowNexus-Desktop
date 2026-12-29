"""Observe actual workspace objects, then bind edits to the observed identities."""
from __future__ import annotations

import json
from contextlib import closing
from typing import Annotated

from pydantic import Field, field_validator

from app.memory import database
from app.memory.repos import source_scope_repo as scopes
from app.services import action_history as legacy, agent_changes, agent_history
from app.services.action_history import ActionConflict, fingerprint
from app.services.agent_planning import UpdatePlan, effect_areas
from app.services.agent_tools import Arguments, CurrentSource, Library, Members, Term, _WORKSPACE


class ScopedMembers(Members):
    space_name: Term = Field("", description="唯一专题全名，可代替 space_id，无需先查专题。")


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


WRITE = {"change_workspace", "undo_changes"}

GUIDE = """只执行本轮明确授权的部分，instruction 摘录本轮原话。先看、草稿、禁止修改时只读。先核实前提，条件不符按用户备选要求处理，无备选则停止。用专题和已知定位消歧，仍不唯一再问。
复杂任务可随情况调整计划，与独立读取同轮发起。计划不授权写入，无需为标完成单独调用。回答用标题与所属专题区分对象，不展示内部编号。
只查缺失信息，编辑前读当前对象。按标题查笔记即附所属专题，可一次消歧、核对归属，无需逐篇重查。已有专题全名时直接用 space_name。非资料事实无需读原文。
每轮只提交一个写工具，依赖项及同类新建合并到一次 change_workspace。@1 指第1项创建的对象。已有专题复用。追加 old 为空，其他修改 old 必须唯一，不重复追加。
只需执行时传 finish=true，仍需解释或继续工作则等回执。未提交不得宣称成功，冲突停止。撤销先查 list_operations，仅撤销明确指定组。"""


class Workspace(Library):
    def __init__(self, *, task, **kwargs):
        super().__init__(**kwargs)
        self.task = task
        self.versions, self.notes, self.members, self.boards, self.spaces = {}, {}, {}, {}, {}
        self.operations = set()
        self.reads = []
        self.last_areas = []
        self.tools.update(_WORKSPACE)
        self.tools.update({
            "update_plan": (UpdatePlan, "替换公开计划。简短标题或上版序号(从1起)，前缀 >进行中(限一项) +完成 ~跳过，无前缀待办。如[\">查阅\",\"整理\"]→[\"+1\",\">2\"]。勿含ID或推理。"),
            "read_board": (Board, "读白板。核对指定卡片时用 titles 一次查齐多个已知标题，保留重名。单篇可省版本，多画布选 graph_id。"),
            "change_workspace": (agent_changes.Changes, "按用户要求原子提交工作区变更。先定位已有对象，禁止猜 ID。"),
            "list_operations": (Operations, "查看本会话最近的操作组、对象和撤销状态。"),
            "undo_changes": (agent_changes.Undo, "撤销已查到的一组操作。instruction 必须引用用户本次撤销指令。"),
        })
        for name in ("find_notes", "find_sources"):
            self.tools[name] = (ScopedMembers, self.tools[name][1])
        self.tools["find_notes"] = (ScopedMembers, "按标题查笔记。指定 query 时附所属专题，指定专题时仅列其成员。")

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
                result = super().call(name, raw)
                if name in ("read_source", "find_sources", "search_passages", "find_spaces",
                            "find_notes") and not result.get("error"):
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
            if effect["op"] in ("create_note", "patch_note"):
                nid = effect["note_id"]
                self.note_versions.pop(nid, None)
                self.notes.pop(nid, None)
            elif effect["op"] == "create_space":
                self.spaces.pop(effect["space_id"], None)
            elif effect["op"] in ("remove_member", "add_member"):
                kind = effect["kind"]
                self.members.pop((effect["space_id"], kind, effect[kind + "_id"]), None)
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

    def _note_details(self, conn, row, args):
        key = row["id"]
        details = {"source_id": row["source_id"], "source_version_ids": [r[0] for r in conn.execute(
            "SELECT version_id FROM note_source_refs WHERE note_id=? LIMIT 12", (key,))]}
        if args.start == 0:
            self._observe_spaces(conn, "note", key, details)
        # Bind the edit to the very same row used to produce this page.
        self.notes[key] = dict(self.note_versions[key])
        return details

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
                if name == "find_notes":
                    kind, key = "note", item["note_id"]
                    row = conn.execute("SELECT title,source_id FROM standalone_notes WHERE id=? AND deleted_at IS NULL",
                                       (key,)).fetchone()
                    if not row or row["title"][:160] != item["title"]:
                        raise ActionConflict("笔记已变化。")
                    seen = self.notes.setdefault(key, {})
                    seen["title"] = fingerprint(row["title"])
                    item["source_id"] = row["source_id"]
                    if filters.get("query") and not space:
                        self._observe_spaces(conn, kind, key, item)
                else:
                    version = item["source_version_id"]
                    row = conn.execute("SELECT source_id,content_hash FROM source_versions WHERE id=?", (version,)).fetchone()
                    if not row:
                        raise ActionConflict("来源已变化。")
                    kind, key = "source", row["source_id"]
                    self.versions[version] = (key, row["content_hash"])
                if space:
                    args = (space, kind, key)
                    self.members[args] = agent_history.membership(conn, *args)
                if name == "read_source" and item["char_start"] == 0:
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

    def _workspace(self, conn, name, args):
        if name == "read_board":
            return self._board(conn, args)
        if name == "list_operations":
            rows = conn.execute("""SELECT * FROM agent_action_receipts WHERE thread_id=?
                ORDER BY created_at DESC,rowid DESC LIMIT 20""", (self.task.thread,)).fetchall()
            self.operations = {row["id"] for row in rows}
            return {"operations": [agent_history.public(row) for row in rows]}
        if name not in WRITE:
            return super()._workspace(conn, name, self._by_space(conn, args))
        if self.task.replayed:
            raise ActionConflict("此请求已有回执，重试只核对已有结果。请新发指令进行其他操作。")
        if not args.instruction.strip() or args.instruction not in self.task.instruction:
            raise ActionConflict("只能按本轮用户明确的写入指令操作。")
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
        page = [{"card_id": c.get("id"), "title": str(c.get("title", ""))[:200],
                 "body": str(c.get("body", ""))[:480]} for c in cards[args.start:end]]
        self.versions[version] = (source, info["content_hash"])
        visible = {c["card_id"] for c in page}
        previous = self.boards.get(key)
        if previous and previous[:3] == (source, version, rev):
            visible.update(previous[3])
        self.boards[key] = (source, version, rev, visible)
        return {"graph_id": key, "source_version_id": version, "version": rev, "cards": page,
                "next_start": end if end < len(cards) else None}
