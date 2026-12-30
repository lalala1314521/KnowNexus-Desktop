"""A9 - note resolution, read reuse and WYSIWYG operation capabilities."""
import json
import unittest
from contextlib import closing

from app.memory import database
from app.memory.repos import workspace_repo as repo
from tests import test_agent_runtime as a1, test_agent_writes as a2


class AgentInteractionTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    run_agent = a2.AgentWriteTests.run_agent
    workspace = a2.AgentWriteTests.workspace

    def test_unique_title_matches_exactly_inside_one_space(self):
        sid = repo.create_space("现场")["id"]
        repo.create_standalone_note("别处", title="记录")
        repo.create_standalone_note("同前缀", title="记录附件", space_id=sid)
        key = repo.create_standalone_note("短文", title="记录", space_id=sid)["id"]
        w = self.workspace()
        for args in ({"title": "记录"}, {"title": "记", "space_name": "现场"},
                     {"note_id": key, "space_name": "现场"}, {"note_id": key, "title": "记录"},
                     {"title": "记录", "start": 1}, {"space_name": "现场"}, {}):
            self.assertIn("error", w.call("read_note", args))
        self.assertFalse(w.notes)
        item = w.call("read_note", {"title": "记录", "space_name": "现场"})
        self.assertEqual((item["text"], item["note_id"]), ("短文", key))
        self.assertIn(sid, w.note_scopes[key])
        with closing(database.get_connection()) as conn:
            conn.execute("DELETE FROM space_items WHERE item_id=?", (key,))
            conn.commit()
        change = dict(op="patch_note", note_id=key, field="content", old="短文", new="新文")
        result = w.call("change_workspace", a2.changes(a2.SPACE, change))
        self.assertEqual(result["status"], "not_applied")
        self.assertEqual(repo.get_standalone_note(key)["content"], "短文")
        self.assertEqual(len(repo.list_spaces()), 1)

    def test_title_id_and_unrelated_title_have_distinct_cache_keys(self):
        key = repo.create_standalone_note("甲文", title="甲")["id"]
        repo.create_standalone_note("乙文", title="乙")
        model = a2.fake(("read_note", {"title": "甲"}), ("read_note", {"title": "乙"}),
                        ("read_note", {"note_id": key}))
        out = self.run_agent(model)
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 2)
        pages = [json.loads(m.content) for m in model.requests[-1] if m.type == "tool"]
        self.assertEqual(pages[0], {"repeated_later": True})
        self.assertEqual([p["text"] for p in pages[1:]], ["乙文", "甲文"])

    def test_partial_named_read_never_substitutes_for_a_full_page(self):
        key = repo.create_standalone_note("甲乙丙", title="甲")["id"]
        model = a2.fake(("read_note", {"title": "甲", "length": 1}), ("read_note", {"note_id": key}))
        result = self.run_agent(model)
        self.assertEqual(len(result["retrieval_diagnostics"]["tool_events"]), 2)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "甲乙丙")

    def test_inline_body_not_sent_twice_and_list_remains_usable(self):
        key = repo.create_standalone_note("长句" * 250, title="记录")["id"]
        model = a2.fake(("find_notes", {"query": "记录", "include_text": True}),
                        ("read_note", {"note_id": key}))
        result = self.run_agent(model)
        self.assertEqual(len(result["retrieval_diagnostics"]["tool_events"]), 1)
        first, second = [json.loads(m.content) for m in model.requests[-1] if m.type == "tool"]
        self.assertEqual(first["items"][0]["title"], "记录")
        self.assertNotIn("text", first["items"][0])
        self.assertEqual(second["text"], "长句" * 250)

    def test_workspace_projects_committed_undo_not_stale_chat_flags(self):
        from app.services import agent_history
        other = dict(a2.NOTE, title="第二篇", content="第二项")
        result = self.run_agent(a2.fake(("change_workspace", a2.changes(a2.NOTE, other))))
        rid = result["agent_receipts"][0]["id"]
        with closing(database.get_connection()) as conn:
            op = agent_history.history(conn, "a2")[0]
            self.assertCountEqual(op["note_ids"], [n["id"] for n in repo.list_standalone_notes()])
            self.assertEqual(len(op["note_ids"]), 2)
        messages = [dict(role="assistant", agentReceipts=[dict(id=rid, undone=False)])]
        for tid in ("a2", "other"):
            repo.upsert_ask_ui_session(tid, messages=messages, scope={"draft": "未发送"})
        self.run_agent(a2.fake(("list_operations", {}), ("undo_changes", dict(receipt_id=rid, instruction="执行"))))
        sessions = {s["thread_id"]: s for s in repo.list_ask_ui_sessions()}
        self.assertTrue(sessions["a2"]["messages"][0]["agentReceipts"][0]["undone"])
        self.assertFalse(sessions["other"]["messages"][0]["agentReceipts"][0]["undone"])
        self.assertEqual(sessions["a2"]["scope"]["draft"], "未发送")

    def test_undo_offered_only_when_observed_and_invalidated_after_commit(self):
        saved = self.run_agent(a2.fake(("change_workspace", a2.changes(a2.NOTE))))
        rid = saved["agent_receipts"][0]["id"]
        visible = []

        class Recorder(a1.Script):
            async def astream(self, messages):
                visible.append({tool["function"]["name"] for tool in self._tools})
                async for item in super().astream(messages):
                    yield item

        model = Recorder([a1.call("list_operations", {})],
                         [a1.call("undo_changes", dict(instruction="执行", receipt_id=rid))],
                         [a1.chunk("已撤销", "stop")])
        self.run_agent(model)
        self.assertEqual(["undo_changes" in names for names in visible], [False, True, False])
        self.assertTrue(all("change_workspace" in names for names in visible))
        self.assertFalse(repo.list_standalone_notes())
