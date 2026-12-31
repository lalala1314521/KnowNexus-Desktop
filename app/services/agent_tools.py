"""Request-local read capabilities. Only the host chooses scope and issues cursors."""
from __future__ import annotations

from contextlib import closing
from functools import lru_cache
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.memory.database import get_connection
from app.memory.repos import source_repo, source_scope_repo as scopes
from app.services import knowledge
from app.services.action_history import fingerprint

Id = Annotated[str, Field(min_length=1, max_length=128)]
Term = Annotated[str, Field(max_length=200)]


class Arguments(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)


class Search(Arguments):
    query: Annotated[str, Field(min_length=1, max_length=200)]


class Page(Arguments):
    cursor: Term = ""


class Titles(Page):
    query: Term = Field("", description="标题子串，省略列全部。")


class Members(Titles):
    space_id: Term = ""


class Versions(Page):
    source_id: Id


class Annotations(Page):
    source_version_id: Term = ""
    annotation_id: Term = ""


class Read(Arguments):
    start: int = Field(0, ge=0, le=2**31 - 1)
    length: int = Field(2400, ge=1, le=4800)


class SourcePage(Read):
    view: Literal["body", "assets"] = "body"
    asset_cursor: Term = ""


class ReadSource(SourcePage):
    source_version_id: Id


class CurrentSource(SourcePage):
    source_version_id: Term = ""


class ReadNote(Read):
    note_id: Id


# Name, schema and callable form a closed registry. No imports or SQL from the model.
_SOURCE = {
    "find_sources": (Members, "按标题查找资料。省略 query 列出当前范围。可按专题 space_id 筛选。"),
    "source_versions": (Versions, "列出指定资料版本链。只有 readable 版本可读取。"),
    "read_source": (ReadSource, "读原文，next_start 续读。"),
    "search_passages": (Search, "按关键词检索当前范围内的原文片段。只返回相关候选，不代表全文。"),
}
_WORKSPACE = {
    "find_notes": (Members, "按标题查找笔记，可用 space_id 限定专题，省略 query 列出全部。"),
    "read_note": (ReadNote, "分段读笔记，next_start 续读。"),
    "find_spaces": (Titles, "查找专题。"),
}


def _compact(schema):
    # Empty filters and platform integer ceilings still have strict validators.
    # Keep identifiers, edit sizes, array bounds and all enums.
    result = {}
    for key, value in schema.items():
        if key == "properties":
            result[key] = {name: _compact(field) for name, field in value.items()}
        elif key == "items":
            result[key] = _compact(value)
        elif key == "maxLength" and value == 200 and schema.get("default") == "":
            continue
        elif key == "maximum" and value == 2**31 - 1:
            continue
        elif key != "title" and not (key == "default" and value in ("", [])):
            result[key] = value
    return result


@lru_cache(maxsize=32)
def _parameters(schema):
    return _compact(getattr(schema, "tool_schema", schema.model_json_schema)())


class Library:
    def __init__(self, *, enabled, ids, scope_id, workspace, web, focus=None):
        self.ids = ids
        self.scope_id = scope_id
        self.sources = []
        self.queries = []
        self.cursors = {}
        self.materials, self.asset_pages = {}, {}
        self.tools = {}
        self.focus = None
        self.note_versions = {}
        self.complete_text = {}
        if focus:
            if not enabled:
                raise scopes.ScopeError("聚焦原文需要启用资料检索。", status=400)
            self._freeze()
            self.focus = source_repo.read_focused_passage(focus, ids, self.scope_id)
            self._cite(self.focus)
            return
        if enabled and ids != []:
            self.tools.update(_SOURCE)
            if workspace:
                from app.services.agent_galaxy import InspectConcept
                self.tools.update({
                    "inspect_concept": (InspectConcept, "查星图概念、关系方向与原文证据。query 或 concept_id 二选一。"),
                    "read_annotations": (Annotations, "按批注 ID 或资料版本读划线和批注。仅带 citation 的摘录可作原文证据。"),
                })
            if ids and len(ids) == 1:
                self.tools["read_source"] = (CurrentSource, "直接读取当前这篇资料的正文。参数可全部省略。")
            if workspace and ids is None:
                self.tools.update(_WORKSPACE)
        if web:
            self.tools["search_web"] = (Search, "按用户明确要求搜索公开网页。禁止发送资料内容或个人信息。")
        if "read_source" in self.tools:
            schema, desc = self.tools["read_source"]
            self.tools["read_source"] = (schema, desc + "view=assets 列原图、表格、链接，asset_cursor 翻页。")

    def _freeze(self):
        if self.ids is None and self.scope_id is None:
            self.scope_id = scopes.create_all_latest_scope()["id"]

    def needs_snapshot(self, name):
        return self.ids is None and self.scope_id is None and (
            name in _SOURCE or name in {"read_board", "inspect_concept", "read_annotations"})

    def schemas(self):
        return [{"type": "function", "function": {
            "name": name, "description": description, "parameters": _parameters(schema),
        }} for name, (schema, description) in self.tools.items()]

    def read_key(self, name, raw):
        """Validate before normalizing defaults. Invalid input must never hit a valid read."""
        if name not in self.tools:
            return None
        try:
            args = self.tools[name][0].model_validate(raw)
        except ValidationError:
            return None
        if isinstance(args, CurrentSource) and not args.source_version_id and self.ids and len(self.ids) == 1:
            args.source_version_id = self.ids[0]
        return name, args.model_dump_json()

    def _cite(self, passage):
        source = {key: passage[key] for key in ("source_id", "source_version_id", "title", "version_number")}
        start, end = passage["char_start"], passage["char_end"]
        text = passage["text"]
        self.sources.append({
            **source, "type": "chunk", "id": f"{source['source_version_id']}:{start}:{end}",
            "locator": {"kind": "source_version_chunk", "locator_status": "exact",
                        "char_start": start, "char_end": end},
            "context_excerpt": f"[{source['title']}]\n{text}", "snippet": text[:240],
        })
        return len(self.sources)

    def call(self, name, raw):
        if name not in self.tools:
            return {"error": "当前范围没有这个工具。"}
        try:
            args = self.tools[name][0].model_validate(raw)
        except ValidationError as exc:
            # Don't echo the input or try every unrelated branch of a union.
            errors = exc.errors(include_url=False, include_context=False, include_input=False)
            first = errors[0]
            path = ".".join(map(str, first["loc"]))[:96]
            hint = getattr(self.tools[name][0], "parameter_hint", None)
            detail = hint(first["loc"]) if hint else ""
            return {"error": f"参数不符合声明，未执行。请核对 {path} ({first['type']})。{detail}",
                    "invalid_arguments": True}
        if name in _SOURCE or name in {"inspect_concept", "read_annotations"}:
            self._freeze()
        if name in ("search_passages", "search_web"):
            self.queries.append(args.query)
            if name == "search_passages":
                _, hits, _ = knowledge.build_knowledge_context_detailed(
                    args.query, self.ids, context_budget=3600, source_scope_id=self.scope_id,
                )
            else:
                _, hits = knowledge._web_retrieval(args.query, fetch_top=0)
            excerpts = []
            # Reuse the original number across queries. Never renumber citations
            # after the model has seen them, or conflate different source spans.
            web_ids = {s["url"]: i for i, s in enumerate(self.sources, 1)
                       if s.get("type") == "web" and s.get("url")}
            returned = set()
            for hit in hits[:8]:
                if name == "search_passages" and not hit.get("source_version_id"):
                    continue
                url = hit.get("url") if name == "search_web" else None
                number = web_ids.get(url)
                if number is None:
                    self.sources.append(hit)
                    number = len(self.sources)
                    if url:
                        web_ids[url] = number
                if number in returned:
                    continue
                returned.add(number)
                excerpts.append({"citation": number, "source_version_id": hit.get("source_version_id"),
                                 "text": hit.get("context_excerpt") or hit.get("snippet", "")})
            return {"matches": excerpts, "coverage": "ranked_candidates"}
        with closing(get_connection()) as conn:
            if name == "inspect_concept":
                from app.services.agent_galaxy import inspect_concept
                return inspect_concept(conn, self, args)
            if name == "read_annotations":
                return self._annotations(conn, args)
            if name in _SOURCE:
                return self._source(conn, name, args)
            return self._workspace(conn, name, args)

    def _page(self, conn, name, args, sql, params, key, *, frozen=False):
        signature = (name, args.model_dump(exclude={"cursor"}))
        if args.cursor:
            previous, after = self.cursors.get(args.cursor, (None, None))
            if signature != previous:
                return {"error": "游标不属于本次查询，请从第一页开始。"}
        else:
            after = ""
        rows = conn.execute(f"{sql} AND {key} > ? ORDER BY {key} LIMIT 13", (*params, after)).fetchall()
        items = [dict(row) for row in rows[:12]]
        cursor = None
        if len(rows) > 12:
            cursor = f"page-{len(self.cursors) + 1}"
            self.cursors[cursor] = (signature, rows[11][0])
        return {"items": items, "filters": args.model_dump(exclude={"cursor"}),
                "next_cursor": cursor, "exhausted": not cursor,
                "consistency": "fixed_versions" if frozen else "实时列表，跨页可能变化，不能保证完整"}

    def _annotations(self, conn, args):
        version = args.source_version_id or (self.ids[0] if self.ids and len(self.ids) == 1 else "")
        if not version and not args.annotation_id:
            return {"error": "请先指定资料版本或批注。"}
        predicate, params = scopes.scope_sql(conn, source_version_ids=self.ids, source_scope_id=self.scope_id)
        page = self._page(conn, "read_annotations", args, f"""
            SELECT a.id annotation_id, v.id source_version_id, d.id source_id,
                   substr(d.title,1,160) title, v.version_number, a.page,
                   substr(a.note,1,320) note, length(a.note)>320 note_truncated,
                   substr(a.quote,1,400) quote, length(a.quote)>400 quote_truncated,
                   CASE WHEN a.char_start>=0 AND a.char_end-a.char_start=length(a.quote)
                         AND substr(v.parsed_content,a.char_start+1,length(a.quote))=a.quote
                        THEN a.char_start END exact_start
            FROM source_annotations a JOIN source_versions v ON v.id=a.source_version_id
            JOIN source_documents d ON d.id=v.source_id AND d.id=a.source_id
            WHERE d.deleted_at IS NULL AND a.deleted_at IS NULL AND v.parse_status='ready'
              AND ({predicate}) AND (?='' OR v.id=?) AND (?='' OR a.id=?)""",
            (*params, version, version, args.annotation_id, args.annotation_id), "a.id")
        for item in page["items"]:
            start = item.pop("exact_start")
            if start is not None and item["quote"].strip():
                item["citation"] = self._cite(dict(item, text=item["quote"], char_start=start,
                                                   char_end=start + len(item["quote"])))
        return page

    def _source(self, conn, name, args):
        if name == "read_source" and args.view == "assets":
            from app.services.agent_assets import catalog
            return catalog(conn, self, args)
        predicate, params = scopes.scope_sql(conn, source_version_ids=self.ids, source_scope_id=self.scope_id)
        visible = f"""FROM source_versions v JOIN source_documents d ON d.id=v.source_id
                      WHERE d.deleted_at IS NULL AND v.parse_status='ready' AND ({predicate})"""
        if name == "source_versions":
            if not conn.execute(f"SELECT 1 {visible} AND d.id=?", (*params, args.source_id)).fetchone():
                return {"error": "当前范围无此资料。"}
            return self._page(conn, name, args, f"""
                SELECT h.id source_version_id, h.version_number, h.parent_version_id, h.original_version_id,
                       EXISTS(SELECT 1 {visible} AND v.id=h.id) readable
                FROM source_versions h WHERE h.source_id=?""", (*params, args.source_id), "h.id")
        projection = "v.id source_version_id, d.id source_id, substr(d.title,1,160) title, v.version_number"
        if name == "find_sources":
            if args.space_id and "find_spaces" not in self.tools:
                return {"error": "请在全库范围内查询专题。"}
            return self._page(conn, name, args, f"""
                SELECT {projection} {visible} AND instr(lower(d.title),lower(?))>0
                AND {self._membership("source", "d.id")}""",
                (*params, args.query, args.space_id, args.space_id), "v.id", frozen=not args.space_id)
        row = conn.execute(f"""
            SELECT {projection}, substr(v.parsed_content,?,?) text, length(v.parsed_content) total
            {visible} AND v.id=?""",
            (args.start + 1, args.length, *params, args.source_version_id or self.ids[0])).fetchone()
        if not row or not row["text"]:
            return {"error": "版本不可读、超出范围或已到末尾。"}
        end = args.start + len(row["text"])
        result = {**dict(row), "char_start": args.start, "char_end": end,
                  "next_start": end if end < row["total"] else None}
        result["citation"] = self._cite(result)
        return result

    @staticmethod
    def _membership(kind, column):
        return f"""(?='' OR EXISTS(SELECT 1 FROM space_items i JOIN spaces s ON s.id=i.space_id
                  WHERE s.deleted_at IS NULL AND s.id=? AND i.item_type='{kind}' AND i.item_id={column}))"""

    def _workspace(self, conn, name, args):
        if name == "find_spaces":
            return self._page(conn, name, args, """
                SELECT id space_id, substr(name,1,160) name FROM spaces
                WHERE deleted_at IS NULL AND instr(lower(name),lower(?))>0""", (args.query,), "id")
        if name == "find_notes":
            return self._page(conn, name, args, f"""
                SELECT n.id note_id, substr(n.title,1,160) title, n.updated_at
                FROM standalone_notes n WHERE n.deleted_at IS NULL AND instr(lower(n.title),lower(?))>0
                AND {self._membership("note", "n.id")}""", (args.query, args.space_id, args.space_id), "n.id")
        row = conn.execute("""
            SELECT id, title, content, updated_at, source_id, tags_json, pinned FROM standalone_notes
            WHERE deleted_at IS NULL AND id=?""", (args.note_id,)).fetchone()
        if not row:
            return {"error": "未找到该笔记。"}
        # Timestamps only have second precision. A fresh first page starts a
        # new observation, but a continuation must still match the prior text.
        version = {key: fingerprint(row[key]) for key in ("title", "content")}
        if args.start and self.note_versions.get(args.note_id, version) != version:
            return {"error": "笔记已修改，请从 start=0 重新读取。"}
        self.note_versions[args.note_id] = version
        text = row["content"][args.start:args.start + args.length]
        total, end = len(row["content"]), args.start + len(text)
        if args.start == 0 and end == total:
            self.complete_text[args.note_id] = version["content"]
        return {"note_id": row["id"], "title": row["title"][:160], "text": text, "total": total,
                "updated_at": row["updated_at"], "start": args.start, "next_start": end if end < total else None,
                **self._note_details(conn, row, args)}

    def _note_details(self, conn, row, args):
        return {}
