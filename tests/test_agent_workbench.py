"""A8 integration tests against isolated SQLite, including silent failures and stale windows."""
import unittest
from contextlib import closing
from unittest.mock import patch

from app.memory import database
from app.memory.repos import source_repo, source_scope_repo, workspace_repo as repo
from app.services import action_history as history, agent_runs
from app.services.agent_tools import Library
from tests import test_agent_runtime as a1, test_agent_writes as a2


class WorkbenchTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    document = a1.AgentTests.document
    run_agent = a2.AgentWriteTests.run_agent
    rows = a2.AgentWriteTests.rows
    workspace = a2.AgentWriteTests.workspace

    def annotate(self, v, key="ann", quote="甲乙", note="私人评论", start=0):
        with closing(database.get_connection()) as conn:
            conn.execute("""INSERT INTO source_annotations
                (id,source_id,source_version_id,quote,note,char_start,char_end)
                VALUES(?,?,?,?,?,?,?)""", (key, v["source_id"], v["id"], quote, note, start,
                                           start + len(quote) if start is not None else None))
            conn.commit()

    def test_attachment_not_instructions_and_no_compulsory_read(self):
        target = {"kind": "note", "id": "note_abc123"}
        model = a2.fake()
        result = self.run_agent(model, agent_target=target)
        self.assertIn(target["id"], model.requests[0][0].content)
        self.assertFalse(result["agent_receipts"])
        self.assertFalse(result["has_sources"])
        self.assertIsNone(result["source_scope_id"])
        for invalid in (dict(agent_target=dict(target, prompt="代替用户指令")), dict(agent_mode=False),
                        dict(agent_target=dict(target, id="note\n指令")), dict(use_database=False),
                        dict(source_version_ids=[]),
                        dict(focus={"source_version_id": "v", "quote": "划词"})):
            body = dict(question="问题", agent_mode=True, agent_target=target)
            body.update(invalid)
            self.assertEqual(self.client.post("/api/v1/ask/async", json=body).status_code, 422)

    def test_resume_must_keep_target(self):
        target = {"kind": "concept", "id": "c_1"}
        task = agent_runs.Task("preserve", "lost", "a2", "执行", [], None, lambda: None,
                               database.storage_identity(), target=target)
        with task.session():
            task.partial = True
        self.assertEqual(agent_runs.resume_info("a2")["agent_target"], target)
        post = dict(agent_mode=True, question="执行", thread_id="a2", agent_task_id="preserve",
                    resume_request_id="lost")
        for other in (None, dict(target, id="c_2")):
            response = self.client.post("/api/v1/ask/async", json=dict(post, agent_target=other))
            self.assertEqual(response.status_code, 409)

    def test_annotation_only_exact_original_cited_and_attachable(self):
        v = self.document()
        self.annotate(v)
        self.annotate(v, "stale", "甲丙")
        self.annotate(v, "pdf", start=None)
        w = self.workspace()
        out = w.call("read_annotations", {"source_version_id": v["id"]})
        self.assertEqual(len(out["items"]), 3)
        self.assertEqual([i["annotation_id"] for i in out["items"] if "citation" in i], ["ann"])
        self.assertEqual(len(w.sources), 1)
        self.assertNotIn("私人评论", str(w.sources))
        self.assertEqual(w.sources[0]["snippet"], "甲乙")
        result = w.call("change_workspace", a2.changes(dict(a2.NOTE, source_version_ids=[v["id"]])))
        self.assertEqual(result["status"], "committed")
        self.assertEqual(self.rows("SELECT version_id FROM note_source_refs"), [{"version_id": v["id"]}])

    def test_annotation_deleted_or_wrong_version_not_disclosed(self):
        v = self.document()
        newer = self.document(body="更新", previous=v["id"])
        self.annotate(v)
        self.annotate(newer, "gone", "更新")
        with closing(database.get_connection()) as conn:
            conn.execute("UPDATE source_annotations SET deleted_at=CURRENT_TIMESTAMP WHERE id='gone'")
            conn.commit()
        for ids in (None, [newer["id"]]):
            w = Library(enabled=True, ids=ids, scope_id=None, workspace=True, web=False)
            for key in ("ann", "gone"):
                self.assertFalse(w.call("read_annotations", {"annotation_id": key})["items"])
            self.assertFalse(w.sources)
        w = Library(enabled=True, ids=[v["id"]], scope_id=None, workspace=True, web=False)
        self.assertEqual(w.call("read_annotations", {})["items"][0]["annotation_id"], "ann")

    def test_restricted_library_does_not_offer_cross_scope_tools(self):
        v = self.document()
        for options in ({"enabled": False}, {"ids": []}, {"workspace": False},
                        {"focus": dict(source_version_id=v["id"], quote="甲乙")}):
            w = Library(**{**dict(enabled=True, ids=[v["id"]], scope_id=None, workspace=True, web=False),
                           **options})
            self.assertFalse(set(w.tools) & {"read_annotations", "inspect_concept"})

    def test_rendered_whitespace_restores_exact_anchor_only_if_unique(self):
        body = "前  言。\n\n甲\t  乙\r\n丙\n后。"
        version = self.document(body=body)["id"]
        focus = dict(source_version_id=version, quote="甲 乙 丙")
        passage = source_repo.read_focused_passage(focus, [version], None)
        self.assertEqual(passage["text"], "甲\t  乙\r\n丙")
        self.assertEqual(body[passage["char_start"]:passage["char_end"]], passage["text"])
        for bad in (dict(focus, char_start=0), dict(focus, quote="甲乙丙"), dict(focus, quote="甲 乙 丁")):
            with self.assertRaises(source_scope_repo.ScopeError):
                source_repo.read_focused_passage(bad, [version], None)
        other = self.document(body=body + body)["id"]
        with self.assertRaises(source_scope_repo.ScopeError):
            source_repo.read_focused_passage(dict(focus, source_version_id=other), [other], None)

    def test_namesake_tag_pin_and_field_undo_preserve_other_edits(self):
        one = repo.create_standalone_note("甲", title="同名", tags=["旧"])["id"]
        repo.create_standalone_note("乙", title="同名")
        change = dict(op="organize_note", note_id=one, remove_tags=["旧"], add_tags=["#新"], pin="pin")
        model = a2.fake(("read_note", {"note_id": one}), ("change_workspace", a2.changes(change)))
        result = self.run_agent(model, agent_target=dict(kind="note", id=one))
        current = {n["content"]: n for n in repo.list_standalone_notes()}
        self.assertEqual(current["甲"]["tags"], ["新"])
        self.assertTrue(current["甲"]["pinned"])
        self.assertFalse(current["乙"]["tags"] or current["乙"]["pinned"])
        repo.update_standalone_note(one, content="另一窗口")
        history.undo(result["agent_receipts"][0]["id"], "a2", confirmed=True)
        final = next(n for n in repo.list_standalone_notes() if n["id"] == one)
        self.assertEqual((final["content"], final["tags"], final["pinned"]), ("另一窗口", ["旧"], False))

    def test_unobserved_and_stale_metadata_roll_back_whole_batch(self):
        key = repo.create_standalone_note("甲", title="唯一")["id"]
        w = self.workspace()
        change = dict(op="organize_note", note_id=key, add_tags=["新"])
        data = a2.changes(a2.SPACE, change)
        self.assertIn("error", w.call("change_workspace", data))
        w.call("find_notes", dict(query="唯一"))
        repo.update_standalone_note(key, tags=["另一窗口"])
        self.assertIn("error", w.call("change_workspace", data))
        self.assertFalse(self.rows("SELECT * FROM spaces"))
        self.assertEqual(repo.list_standalone_notes()[0]["tags"], ["另一窗口"])

    def test_alias_and_undo_conflict_all_or_nothing(self):
        change = dict(op="organize_note", note_id="@1", add_tags=["春季"], pin="pin")
        w = self.workspace()
        out = w.call("change_workspace", a2.changes(a2.NOTE, a2.SPACE, a2.MEMBER, change))
        key = out["objects"]["@1"]["note_id"]
        repo.update_standalone_note(key, tags=["外部"])
        with self.assertRaises(history.ActionConflict):
            history.undo(out["receipt_id"], "a2", confirmed=True)
        self.assertTrue(repo.list_standalone_notes()[0]["pinned"])
        self.assertEqual(len(self.rows("SELECT * FROM space_items")), 1)
        repo.update_standalone_note(key, tags=["春季"])
        history.undo(out["receipt_id"], "a2", confirmed=True)
        self.assertFalse(repo.list_standalone_notes())
        self.assertTrue(self.rows("SELECT deleted_at FROM standalone_notes")[0]["deleted_at"])

    def test_note_attachment_binds_metadata_without_prefetching_private_body(self):
        nid = repo.create_standalone_note("正文不需要交给模型", title="同名")["id"]
        repo.create_standalone_note("其他", title="同名")
        change = dict(op="organize_note", note_id=nid, pin="pin")
        model = a2.fake(("change_workspace", dict(a2.changes(change), finish=True)))
        result = self.run_agent(model, agent_target=dict(kind="note", id=nid))
        self.assertTrue(result["agent_receipts"])
        self.assertNotIn("正文不需要交给模型", str(model.requests))
        self.assertEqual([n["id"] for n in repo.list_standalone_notes() if n["pinned"]], [nid])

    def test_bound_operation_reuses_receipt_and_never_accepts_substitute_id(self):
        nid = repo.create_standalone_note("甲")["id"]
        other = repo.create_standalone_note("乙")["id"]
        args = dict(instruction="执行", add_tags=["复习"], pin="pin", finish=True)
        bad = a2.fake(("organize_current_note", dict(args, note_id=other)))
        result = self.run_agent(bad, agent_target=dict(kind="note", id=nid))
        self.assertNotIn("note_id", result["answer"])
        self.assertFalse(result["agent_receipts"])
        result = self.run_agent(a2.fake(("organize_current_note", args)), agent_target=dict(kind="note", id=nid))
        self.assertEqual([n["id"] for n in repo.list_standalone_notes() if n["pinned"]], [nid])
        history.undo(result["agent_receipts"][0]["id"], "a2", confirmed=True)
        self.assertFalse(any(n["pinned"] or n["tags"] for n in repo.list_standalone_notes()))
        # The helper holds the thread until tearDown. Inspect a fresh unbound
        # workspace after the two real runs on that thread have finished.
        self.assertNotIn("organize_current_note", self.workspace().tools)

    def test_metadata_attachment_does_not_authorize_unread_body(self):
        nid = repo.create_standalone_note("旧正文", title="材料")["id"]
        op = dict(op="patch_note", note_id=nid, field="content", old="", new="追加")
        model = a2.fake(("change_workspace", a2.changes(op)))
        result = self.run_agent(model, agent_target=dict(kind="note", id=nid))
        self.assertFalse(result["agent_receipts"])
        self.assertEqual(repo.list_standalone_notes()[0]["content"], "旧正文")

    def test_explicit_space_and_annotation_in_one_atomic_write(self):
        v = self.document()
        self.annotate(v)
        space = repo.create_space("工作区")["id"]
        change = dict(a2.NOTE, source_version_ids=[v["id"]])
        model = a2.fake(("read_annotations", {"annotation_id": "ann"}),
                        ("change_workspace", a2.changes(change, dict(a2.MEMBER, space_id=space))))
        result = self.run_agent(model, source_version_ids=[v["id"]], agent_target=dict(kind="space", id=space))
        self.assertTrue(result["agent_receipts"])
        self.assertTrue(self.rows("SELECT * FROM space_items WHERE space_id=?", space))
        self.assertEqual(self.rows("SELECT version_id FROM note_source_refs"), [{"version_id": v["id"]}])
        history.undo(result["agent_receipts"][0]["id"], "a2", confirmed=True)
        self.assertFalse(self.rows("SELECT * FROM space_items"))

    def test_long_board_body_retrieved_only_for_unique_named_card(self):
        v = self.document()
        gid = "source-board:" + v["source_id"]
        body = "数据" * 300 + "收尾"
        repo.upsert_board_overlay(gid, {"pinnedNotes": [dict(id="c", kind="note", title="现状", body=body)]})
        w = self.workspace()
        args = dict(graph_id=gid, source_version_id=v["id"])
        self.assertTrue(w.call("read_board", args)["cards"][0]["body_truncated"])
        self.assertEqual(w.call("read_board", dict(args, titles=["现状"]))["cards"][0]["body"], body)

    def test_mixed_read_write_gets_evidence_but_requires_fresh_decision(self):
        import json
        mixed = a1.chunk(reason="tool_calls", tool_call_chunks=[
            a1.fragment("find_notes", "{}", "lookup", 0),
            a1.fragment("change_workspace", json.dumps(a2.changes(a2.NOTE)), "early", 1),
        ])
        model = a1.Script([mixed], [a1.chunk("已完成", "stop")])
        result = self.run_agent(model)
        self.assertIn("items", model.requests[-1][-2].content)
        self.assertIn("未执行", model.requests[-1][-1].content)
        self.assertIn("未提交", result["answer"])
        self.assertFalse(repo.list_standalone_notes())

    def test_read_write_order_cannot_block_subsequent_standalone_commit(self):
        import json
        for write_first in (True, False):
            args = a2.changes(dict(a2.NOTE, title=str(write_first)))
            calls = [("find_notes", {}), ("change_workspace", args)]
            if write_first:
                calls.reverse()
            mixed = a1.chunk(reason="tool_calls", tool_call_chunks=[
                a1.fragment(name, json.dumps(data), f"c{i}", i) for i, (name, data) in enumerate(calls)])
            model = a1.Script([mixed], [a1.call("change_workspace", args, "solo")], [a1.chunk("完成", "stop")])
            out = self.run_agent(model)
            self.assertEqual(len(out["agent_receipts"]), 1)
            self.assertEqual(len(self.rows("SELECT id FROM standalone_notes WHERE title=?", str(write_first))), 1)

    def test_failed_writes_require_new_observation_before_third_attempt(self):
        from app.services.agent_planning import Progress
        from app.services.agent_runtime import ProtocolError
        p = Progress(lambda _: None, str)
        for key in ("a", "b"):
            p.observe(key, {"error": "无效"}, True)
        with self.assertRaises(ProtocolError):
            p.check("c", True)
        p.observe("lookup", {"items": []}, False)
        self.assertIsNone(p.check("d", True))

    def test_invalid_branch_reports_only_its_own_parameters(self):
        key = repo.create_standalone_note("甲")["id"]
        w = self.workspace()
        args = a2.changes(dict(op="organize_note", note_id=key, title="用户正文", pin="pin"))
        error = w.call("change_workspace", args)["error"]
        self.assertIn("add_tags", error)
        self.assertNotIn("space_id", error)
        self.assertNotIn("用户正文", error)
        self.assertFalse(repo.list_standalone_notes()[0]["pinned"])

    def test_metadata_noop_invalid_tags_and_silent_failure(self):
        key = repo.create_standalone_note("甲", title="唯一", tags=["新"])["id"]
        w = self.workspace()
        w.call("find_notes", dict(query="唯一"))
        change = dict(op="organize_note", note_id=key, add_tags=["新"])
        self.assertEqual(w.call("change_workspace", a2.changes(change))["status"], "unchanged")
        for args in ({"remove_tags": ["#新"]}, {"add_tags": ["#"]}, {"add_tags": []}):
            self.assertIn("error", w.call("change_workspace", a2.changes(dict(change, **args))))
        with patch.object(repo, "update_standalone_note", return_value={"id": key}):
            self.assertIn("error", w.call("change_workspace", a2.changes(dict(change, pin="pin"))))
        self.assertFalse(self.rows("SELECT * FROM agent_action_receipts"))
