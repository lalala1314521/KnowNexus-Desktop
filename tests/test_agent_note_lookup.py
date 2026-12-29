"""A7-G1 contract tests for find_notes include_text inline short-note lookup."""
from __future__ import annotations

import json
import unittest
import uuid
from contextlib import contextmanager
from unittest.mock import patch

from app.config import config
from app.memory import database
from app.memory.repos import workspace_repo as repo
from app.services import action_history as history
from app.services.agent_runs import Task
from app.services.agent_tools import Library
from app.services.agent_workspace import Workspace
from tests import test_agent_runtime as a1, test_agent_writes as a2


class AgentNoteLookupTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    document = a1.AgentTests.document
    rows = a2.AgentWriteTests.rows
    run_agent = a2.AgentWriteTests.run_agent

    def tearDown(self):
        database.reset_init_cache()

    @contextmanager
    def workspace(self, *, thread="a2", task_id=None):
        task = Task(
            task_id or uuid.uuid4().hex,
            uuid.uuid4().hex,
            thread,
            "执行",
            [],
            None,
            lambda: None,
            database.storage_identity(),
        )
        with task.session():
            yield Workspace(task=task, enabled=True, ids=None, scope_id=None, workspace=True, web=False)

    def test_schema_and_permission_boundaries(self):
        with self.workspace() as w:
            schemas = {tool["function"]["name"]: tool["function"] for tool in w.schemas()}
            self.assertNotIn("$ref", json.dumps(list(schemas.values())))

            find_notes = schemas["find_notes"]
            self.assertTrue(find_notes["description"].startswith("按标题查笔记。"))
            props = find_notes["parameters"]["properties"]
            self.assertEqual(props["include_text"]["type"], "boolean")
            self.assertIs(props["include_text"]["default"], False)
            self.assertNotIn("include_text", find_notes["parameters"].get("required", []))

            self.assertNotIn("include_text", schemas["find_sources"]["parameters"]["properties"])
            self.assertIn("error", w.call("find_sources", {"include_text": True}))
            self.assertIn("error", w.call("find_spaces", {"include_text": True}))
            for bad in ("true", 1, None):
                self.assertIn("error", w.call("find_notes", {"query": "短文", "include_text": bad}))

        repo.create_standalone_note("正文", title="短文")
        ro_lib = Library(enabled=True, ids=None, scope_id=None, workspace=True, web=False)
        self.assertIn("error", ro_lib.call("find_notes", {"query": "短文", "include_text": True}))

        v = self.document()
        scoped_lib = Library(enabled=True, ids=[v["id"]], scope_id=None, workspace=True, web=False)
        self.assertIn("error", scoped_lib.call("find_notes", {"query": "短文", "include_text": True}))
        with patch.object(config, "AGENT_WRITES", False):
            model = a2.fake(("find_notes", {"query": "短文", "include_text": True}))
            self.run_agent(model)
            self.assertIn("error", json.loads(model.requests[-1][-1].content))

    def test_short_note_inline_read_edit_undo_and_boundaries(self):
        sid = repo.create_space("现场")["id"]
        nid = repo.create_standalone_note("巡护记录\n状态正常", title="松林短记", space_id=sid)["id"]

        with self.workspace() as w:
            page = w.call("find_notes", {"query": "松林短记", "include_text": True})
            self.assertTrue(page["exhausted"])
            self.assertIsNone(page["next_cursor"])
            self.assertEqual(len(page["items"]), 1)
            item = page["items"][0]
            self.assertEqual(item["note_id"], nid)
            self.assertEqual(item["text"], "巡护记录\n状态正常")
            self.assertEqual(item["total"], len("巡护记录\n状态正常"))
            self.assertIsNone(item["next_start"])
            self.assertEqual(item["spaces"], [{"space_id": sid, "name": "现场"}])
            self.assertIn("content", w.notes[nid])
            self.assertIn(nid, w.note_versions)
            self.assertIn({"note_id": nid}, w.reads)

            patch_op = dict(op="patch_note", note_id=nid, field="content", old="", new="\n负责人：小林")
            remove_op = dict(op="remove_member", space_id=sid, kind="note", item_id=nid)
            commit = w.call("change_workspace", a2.changes(patch_op, remove_op))
            self.assertEqual(commit["status"], "committed")
            self.assertEqual(repo.get_standalone_note(nid)["content"], "巡护记录\n状态正常\n负责人：小林")
            self.assertFalse(self.rows("SELECT * FROM space_items"))

            # Committed patch must invalidate inline observation before any follow-up edit.
            second = dict(op="patch_note", note_id=nid, field="content", old="", new="\n再补一行")
            self.assertEqual(w.call("change_workspace", a2.changes(second))["status"], "not_applied")

            history.undo(commit["receipt_id"], "a2", confirmed=True)
            self.assertEqual(repo.get_standalone_note(nid)["content"], "巡护记录\n状态正常")
            self.assertEqual(len(self.rows("SELECT * FROM space_items")), 1)

            # Boundary: exact 600 chars, empty 0 chars, and >160-char title with short body.
            exact_600 = "短" * 600
            exact_id = repo.create_standalone_note(exact_600, title="边界六百")["id"]
            empty_id = repo.create_standalone_note("", title="空白短记")["id"]
            long_title = "长标题" * 60  # 180 chars > 160 display truncation
            long_title_id = repo.create_standalone_note("简短正文", title=long_title)["id"]

            p600 = w.call("find_notes", {"query": "边界六百", "include_text": True})["items"][0]
            self.assertEqual((p600["text"], p600["total"], p600["next_start"]), (exact_600, 600, None))
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="patch_note", note_id=exact_id, field="content", old="", new="尾")
                ))["status"],
                "committed",
            )

            p0 = w.call("find_notes", {"query": "空白短记", "include_text": True})["items"][0]
            self.assertEqual((p0["text"], p0["total"], p0["next_start"]), ("", 0, None))
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="patch_note", note_id=empty_id, field="content", old="", new="首行")
                ))["status"],
                "committed",
            )

            plt = w.call("find_notes", {"query": "长标题", "include_text": True})["items"][0]
            self.assertEqual(plt["title"], long_title[:160])
            self.assertEqual((plt["text"], plt["total"], plt["next_start"]), ("简短正文", 4, None))
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="patch_note", note_id=long_title_id, field="title", old=long_title, new="新标题"),
                    dict(op="patch_note", note_id=long_title_id, field="content", old="简短正文", new="已更新"),
                ))["status"],
                "committed",
            )

        # End-to-end production loop: locate + edit short note without calling read_note.
        e2e_id = repo.create_standalone_note("原始条目", title="端到端短文")["id"]
        e2e_edit = dict(a2.changes(dict(op="patch_note", note_id=e2e_id, field="content", old="", new="\n核对完毕")),
                        finish=True)
        model = a2.fake(("find_notes", {"query": "端到端短文", "include_text": True}),
                        ("change_workspace", e2e_edit))
        result = self.run_agent(model)
        self.assertEqual([e["tool"] for e in result["retrieval_diagnostics"]["tool_events"]],
                         ["find_notes", "change_workspace"])
        self.assertEqual(repo.get_standalone_note(e2e_id)["content"], "原始条目\n核对完毕")

    def test_long_note_over_600_does_not_leak_text_or_grant_content_edit(self):
        long_body = "长" * 601
        nid = repo.create_standalone_note(long_body, title="超长笔记")["id"]
        with self.workspace() as w:
            page = w.call("find_notes", {"query": "超长笔记", "include_text": True})
            self.assertTrue(page["exhausted"])
            self.assertIsNone(page["next_cursor"])
            self.assertEqual(len(page["items"]), 1)
            item = page["items"][0]
            for field in ("text", "total", "next_start"):
                self.assertNotIn(field, item)
            self.assertNotIn(long_body[:32], json.dumps(page, ensure_ascii=False))
            self.assertNotIn("content", w.notes.get(nid, {}))
            self.assertNotIn(nid, w.note_versions)
            self.assertEqual(w.reads, [])

            edit = dict(op="patch_note", note_id=nid, field="content", old="", new="追加")
            self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "not_applied")
            self.assertEqual(repo.get_standalone_note(nid)["content"], long_body)

            # On-demand read_note remains intact and authorizes editing.
            read = w.call("read_note", {"note_id": nid})
            self.assertEqual(read["text"], long_body)
            self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "committed")
            self.assertEqual(repo.get_standalone_note(nid)["content"], long_body + "追加")

            # Previously observed short note that later grew past 600 chars must not refresh content fingerprint.
            grown_id = repo.create_standalone_note("初稿", title="成长笔记")["id"]
            self.assertEqual(w.call("read_note", {"note_id": grown_id})["text"], "初稿")
            repo.update_standalone_note(grown_id, content="扩" * 601)
            grown_page = w.call("find_notes", {"query": "成长笔记", "include_text": True})
            self.assertNotIn("text", grown_page["items"][0])
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="patch_note", note_id=grown_id, field="content", old="", new="越权")
                ))["status"],
                "not_applied",
            )

    def test_default_privacy_and_missing_query_never_expose_text(self):
        sid = repo.create_space("机密专题")["id"]
        secret = "机密短文内容"
        nid = repo.create_standalone_note(secret, title="唯一短记", space_id=sid)["id"]

        cases = [
            {"query": "唯一短记"},
            {"query": "唯一短记", "include_text": False},
            {"include_text": True},
            {"query": "   ", "include_text": True},
            {"space_name": "机密专题", "include_text": True},
            {"space_id": sid, "include_text": True},
        ]
        for args in cases:
            with self.subTest(args=args), self.workspace() as w:
                page = w.call("find_notes", args)
                self.assertEqual(len(page["items"]), 1)
                self.assertTrue(page["exhausted"])
                self.assertIsNone(page["next_cursor"])
                item = page["items"][0]
                for field in ("text", "total", "next_start"):
                    self.assertNotIn(field, item)
                self.assertNotIn(secret, json.dumps(page, ensure_ascii=False))
                self.assertNotIn("content", w.notes.get(nid, {}))
                self.assertNotIn(nid, w.note_versions)
                self.assertEqual(w.reads, [])
                if args.get("query", "").strip() and not args.get("space_id") and not args.get("space_name"):
                    self.assertEqual(item["spaces"], [{"space_id": sid, "name": "机密专题"}])
                self.assertEqual(
                    w.call("change_workspace", a2.changes(
                        dict(op="patch_note", note_id=nid, field="content", old="", new="偷改")
                    ))["status"],
                    "not_applied",
                )

    def test_duplicate_titles_never_inline_until_uniquely_disambiguated(self):
        s_field = repo.create_space("现场")["id"]
        s_archive = repo.create_space("归档")["id"]
        n1 = repo.create_standalone_note("现场正文一", title="巡护日志", space_id=s_field)["id"]
        n2 = repo.create_standalone_note("归档正文二", title="巡护日志", space_id=s_archive)["id"]
        with self.workspace() as w:
            ambiguous = w.call("find_notes", {"query": "巡护日志", "include_text": True})
            self.assertEqual(len(ambiguous["items"]), 2)
            self.assertTrue(ambiguous["exhausted"])
            for item in ambiguous["items"]:
                for field in ("text", "total", "next_start"):
                    self.assertNotIn(field, item)
                self.assertIn("spaces", item)
            dumped = json.dumps(ambiguous, ensure_ascii=False)
            self.assertNotIn("现场正文一", dumped)
            self.assertNotIn("归档正文二", dumped)
            for nid in (n1, n2):
                self.assertNotIn("content", w.notes.get(nid, {}))
                self.assertNotIn(nid, w.note_versions)
                self.assertEqual(
                    w.call("change_workspace", a2.changes(
                        dict(op="patch_note", note_id=nid, field="content", old="", new="禁改")
                    ))["status"],
                    "not_applied",
                )

            # Space disambiguation makes the candidate unique and reuses space membership checks.
            unique = w.call("find_notes", {"query": "巡护日志", "space_name": "现场", "include_text": True})
            self.assertEqual(len(unique["items"]), 1)
            item = unique["items"][0]
            self.assertEqual(item["note_id"], n1)
            self.assertEqual((item["text"], item["total"], item["next_start"]), ("现场正文一", 5, None))
            self.assertNotIn("spaces", item)
            self.assertNotIn("归档正文二", json.dumps(unique, ensure_ascii=False))
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="patch_note", note_id=n2, field="content", old="", new="误改")
                ))["status"],
                "not_applied",
            )
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="patch_note", note_id=n1, field="content", old="", new="·已核对"),
                    dict(op="remove_member", space_id=s_field, kind="note", item_id=n1),
                ))["status"],
                "committed",
            )
            self.assertEqual(repo.get_standalone_note(n1)["content"], "现场正文一·已核对")
            self.assertEqual(repo.get_standalone_note(n2)["content"], "归档正文二")

            # Invalid/mismatched space_name fails closed without leaking text.
            bad_space = w.call("find_notes", {"query": "巡护日志", "space_name": "现场", "space_id": s_archive, "include_text": True})
            self.assertEqual(bad_space["status"], "not_applied")
            self.assertNotIn("归档正文二", json.dumps(bad_space, ensure_ascii=False))

            # Trashed notes never participate in matching or inline return.
            repo.delete_standalone_note(n1)
            repo.delete_standalone_note(n2)
            empty = w.call("find_notes", {"query": "巡护日志", "include_text": True})
            self.assertEqual(empty["items"], [])

    def test_pagination_never_inlines_and_binds_cursor_to_include_text(self):
        created = [
            repo.create_standalone_note(f"短文正文{i}", title=f"分页笔记{i:02d}")["id"]
            for i in range(13)
        ]
        with self.workspace() as w:
            page1 = w.call("find_notes", {"query": "分页笔记", "include_text": True})
            self.assertEqual(len(page1["items"]), 12)
            self.assertFalse(page1["exhausted"])
            self.assertTrue(page1["next_cursor"])
            for item in page1["items"]:
                for field in ("text", "total", "next_start"):
                    self.assertNotIn(field, item)
            self.assertNotIn("短文正文", json.dumps(page1, ensure_ascii=False))

            # Page 2 has exactly 1 remaining item and exhausted=True, but has a cursor -> must NOT inline!
            page2 = w.call("find_notes", {"query": "分页笔记", "include_text": True, "cursor": page1["next_cursor"]})
            self.assertEqual(len(page2["items"]), 1)
            self.assertTrue(page2["exhausted"])
            self.assertIsNone(page2["next_cursor"])
            tail_item = page2["items"][0]
            tail_id = tail_item["note_id"]
            self.assertIn(tail_id, created)
            for field in ("text", "total", "next_start"):
                self.assertNotIn(field, tail_item)
            self.assertNotIn("短文正文", json.dumps(page2, ensure_ascii=False))
            self.assertNotIn("content", w.notes.get(tail_id, {}))
            self.assertNotIn(tail_id, w.note_versions)
            self.assertEqual(w.reads, [])

            edit = dict(op="patch_note", note_id=tail_id, field="content", old="", new="补写")
            self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "not_applied")
            self.assertIn("短文正文", w.call("read_note", {"note_id": tail_id})["text"])
            self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "committed")

            # Cursor is bound to include_text: cannot flip include_text between pages.
            plain_p1 = w.call("find_notes", {"query": "分页笔记"})
            self.assertIn("error", w.call("find_notes", {
                "query": "分页笔记", "include_text": True, "cursor": plain_p1["next_cursor"]
            }))
            self.assertIn("error", w.call("find_notes", {
                "query": "分页笔记", "include_text": False, "cursor": page1["next_cursor"]
            }))

    def test_concurrent_conflicts_and_storage_guard(self):
        sid = repo.create_space("协作专题")["id"]
        with self.workspace() as w:
            with patch.object(repo, "_now", return_value="2026-12-30 07:00:00"):
                nid = repo.create_standalone_note("甲乙丙丁", title="并发短文", space_id=sid)["id"]
                page = w.call("find_notes", {"query": "并发短文", "include_text": True})
                self.assertEqual(page["items"][0]["text"], "甲乙丙丁")
                # Same-second, equal-length external edit must still be caught by fingerprint check.
                repo.update_standalone_note(nid, content="戊己庚辛")

            edit = dict(op="patch_note", note_id=nid, field="content", old="", new="！")
            self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "not_applied")
            self.assertEqual(repo.get_standalone_note(nid)["content"], "戊己庚辛")
            self.assertFalse(history.history("a2"))
            # Continuation read also sees the version mismatch from the inline observation.
            self.assertIn("error", w.call("read_note", {"note_id": nid, "start": 2}))

            # Concurrent membership replacement after inline lookup still blocks remove_member.
            with database.write_transaction() as conn:
                conn.execute("UPDATE space_items SET added_at='replaced' WHERE space_id=? AND item_id=?", (sid, nid))
            self.assertEqual(
                w.call("change_workspace", a2.changes(
                    dict(op="remove_member", space_id=sid, kind="note", item_id=nid)
                ))["status"],
                "not_applied",
            )

            # Fresh inline lookup observes the latest content and allows editing.
            refreshed = w.call("find_notes", {"query": "并发短文", "include_text": True})
            self.assertEqual(refreshed["items"][0]["text"], "戊己庚辛")
            self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "committed")
            self.assertEqual(repo.get_standalone_note(nid)["content"], "戊己庚辛！")

        # Concurrent mutation or deletion between listing and detail fetch fails closed.
        for kind in ("title", "updated_at", "delete"):
            with self.subTest(mid_lookup=kind):
                mid_id = repo.create_standalone_note("原稿", title=f"竞态_{kind}")["id"]
                with self.workspace() as mid_w:
                    orig = Library._workspace

                    def mutate_after_page(lib, conn, name, args):
                        res = orig(lib, conn, name, args)
                        if name == "find_notes":
                            with database.write_transaction() as tx:
                                if kind == "title":
                                    tx.execute("UPDATE standalone_notes SET title=? WHERE id=?", ("已改名", mid_id))
                                elif kind == "updated_at":
                                    tx.execute("UPDATE standalone_notes SET updated_at='2099-01-01 00:00:00' WHERE id=?",
                                               (mid_id,))
                                else:
                                    tx.execute("UPDATE standalone_notes SET deleted_at=CURRENT_TIMESTAMP WHERE id=?",
                                               (mid_id,))
                        return res

                    with patch.object(Library, "_workspace", mutate_after_page):
                        res = mid_w.call("find_notes", {"query": f"竞态_{kind}", "include_text": True})
                    self.assertEqual(res["status"], "not_applied")
                    self.assertNotIn("原稿", json.dumps(res, ensure_ascii=False))
                    self.assertNotIn("content", mid_w.notes.get(mid_id, {}))
                    self.assertNotIn(mid_id, mid_w.note_versions)
                    self.assertEqual(mid_w.reads, [])

        # Storage switch / epoch reset blocks inline lookup cleanly.
        with self.workspace() as guard_w:
            with patch.object(config, "DATABASE_PATH", config.DATABASE_PATH + ".other"):
                blocked = guard_w.call("find_notes", {"query": "并发短文", "include_text": True})
            self.assertEqual(blocked["status"], "not_applied")
            self.assertNotIn("戊己庚辛", json.dumps(blocked, ensure_ascii=False))
