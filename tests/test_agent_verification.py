"""A7. Observe committed facts, never trust a successful repository return alone."""
import json
import unittest
from contextlib import closing
from unittest.mock import patch

from app.memory import database
from app.memory.repos import workspace_repo as repo
from tests import test_agent_runtime as a1, test_agent_writes as a2


class VerificationTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    document = a1.AgentTests.document
    run_agent = a2.AgentWriteTests.run_agent
    rows = a2.AgentWriteTests.rows
    workspace = a2.AgentWriteTests.workspace

    def trigger(self, sql):
        with closing(database.get_connection()) as conn:
            conn.executescript(sql)

    def test_wrong_membership_rolls_back_entire_group_and_finish(self):
        self.trigger("""CREATE TRIGGER lose AFTER INSERT ON space_items BEGIN
            DELETE FROM space_items WHERE item_id=NEW.item_id; END;""")
        model = a2.fake(("change_workspace", dict(a2.changes(a2.NOTE, a2.SPACE, a2.MEMBER), finish=True)))
        result = self.run_agent(model)
        self.assertFalse(result["agent_receipts"])
        self.assertIn("未提交", result["answer"])
        for table in ("standalone_notes", "spaces", "agent_action_receipts"):
            self.assertFalse(self.rows(f"SELECT * FROM {table}"))

    def test_repository_success_without_actual_change_is_rejected(self):
        key = repo.create_standalone_note("原文")["id"]
        op = dict(op="patch_note", note_id=key, field="content", old="", new="\n追加")
        model = a2.fake(("read_note", {"note_id": key}), ("change_workspace", a2.changes(op)))
        with patch.object(repo, "update_standalone_note", return_value={"id": key}):
            out = self.run_agent(model)
        self.assertFalse(out["agent_receipts"])
        self.assertEqual(repo.list_standalone_notes()[0]["content"], "原文")

    def test_final_value_checked_after_later_operations(self):
        self.trigger("""CREATE TRIGGER late AFTER INSERT ON spaces BEGIN
            UPDATE standalone_notes SET title='误改'; END;""")
        result = self.workspace().call("change_workspace", a2.changes(a2.NOTE, a2.SPACE))
        self.assertEqual(result["status"], "not_applied")
        self.assertFalse(repo.list_standalone_notes())

    def test_card_body_mismatch_despite_correct_revision(self):
        v = self.document()
        self.trigger("""CREATE TRIGGER lost_card AFTER INSERT ON board_overlays BEGIN
            UPDATE board_overlays SET payload_json='{}'; END;""")
        op = dict(op="add_card", graph_id="source-board:" + v["source_id"], title="验证", body="正文")
        model = a2.fake(("read_board", {}), ("change_workspace", a2.changes(a2.NOTE, op)))
        result = self.run_agent(model, source_version_ids=[v["id"]])
        self.assertFalse(result["agent_receipts"])
        self.assertFalse(repo.list_standalone_notes())

    def test_missing_source_link_cannot_pass_as_success(self):
        v = self.document()
        self.trigger("""CREATE TRIGGER lose_ref AFTER INSERT ON note_source_refs BEGIN
            DELETE FROM note_source_refs; END;""")
        op = dict(a2.NOTE, source_version_ids=[v["id"]])
        out = self.run_agent(a2.fake(("read_source", {}), ("change_workspace", a2.changes(op))),
                             source_version_ids=[v["id"]])
        self.assertFalse(out["agent_receipts"])
        self.assertFalse(repo.list_standalone_notes())

    def test_verified_input_counts_noop_and_short_result(self):
        key = repo.create_standalone_note("第一行")["id"]
        same = dict(op="patch_note", note_id=key, field="content", old="第一行", new="第一行")
        model = a2.fake(("read_note", {"note_id": key}),
                        ("change_workspace", a2.changes(same, dict(same, old="", new="\n第二行"))))
        out = self.run_agent(model)
        result = json.loads(model.requests[-1][-1].content)
        self.assertEqual(result["verified"], {"changed": 1, "unchanged": [1]})
        self.assertEqual(result["objects"]["@2"]["text"], "第一行\n第二行")
        self.assertNotIn("第二行", str(out["agent_receipts"]))
        self.assertNotIn("第二行", str(out["retrieval_diagnostics"]))

    def test_partial_observation_does_not_expand_on_write(self):
        key = repo.create_standalone_note("片段\n未看内容")["id"]
        op = dict(op="patch_note", note_id=key, field="content", old="片段", new="摘要")
        model = a2.fake(("read_note", {"note_id": key, "length": 2}),
                        ("change_workspace", a2.changes(op)))
        self.run_agent(model)
        result = json.loads(model.requests[-1][-1].content)
        self.assertEqual(result["verified"]["changed"], 1)
        self.assertNotIn("未看内容", str(result))

    def test_scoped_note_moved_by_another_window_aborts_other_edits(self):
        sid = repo.create_space("旧专题")["id"]
        key = repo.create_standalone_note("原文", title="登记", space_id=sid)["id"]
        w = self.workspace()
        hit = w.call("find_notes", dict(query="登记", space_name="旧专题", include_text=True))
        self.assertEqual(hit["items"][0]["text"], "原文")
        with database.write_transaction() as tx:
            tx.execute("DELETE FROM space_items WHERE item_id=?", (key,))
        op = dict(op="patch_note", note_id=key, field="content", old="", new="追记")
        result = w.call("change_workspace", a2.changes(a2.SPACE, op))
        self.assertEqual(result["status"], "not_applied")
        self.assertEqual(len(repo.list_spaces()), 1)
        self.assertEqual(repo.get_standalone_note(key)["content"], "原文")

    def test_filtered_lookup_cannot_inherit_title_only_page_as_body(self):
        sid = repo.create_space("红")["id"]
        key = repo.create_standalone_note("红色", title="登记", space_id=sid)["id"]
        repo.create_standalone_note("蓝色", title="登记")
        model = a2.fake(("find_notes", dict(query="登记")),
                        ("find_notes", dict(query="登记", space_id=sid, include_text=True)))
        result = self.run_agent(model)
        self.assertEqual(len(result["retrieval_diagnostics"]["tool_events"]), 2)
        item, = json.loads(model.requests[-1][-1].content)["items"]
        self.assertEqual((item["note_id"], item["text"]), (key, "红色"))

    def test_complete_global_inline_lookup_can_supply_same_read(self):
        key = repo.create_standalone_note("甲乙", title="独有")["id"]
        model = a2.fake(("find_notes", dict(query="独有", include_text=True)),
                        ("read_note", {"note_id": key}))
        result = self.run_agent(model)
        self.assertEqual(len(result["retrieval_diagnostics"]["tool_events"]), 1)
        self.assertEqual(json.loads(model.requests[-1][-1].content),
                         self.workspace().call("read_note", {"note_id": key}))

    def test_noop_finish_has_no_receipt_or_summary_request(self):
        key = repo.create_standalone_note("甲")["id"]
        op = dict(op="patch_note", note_id=key, field="content", old="甲", new="甲")
        model = a2.fake(("read_note", {"note_id": key}), ("change_workspace", dict(a2.changes(op), finish=True)))
        out = self.run_agent(model)
        self.assertEqual(len(model.requests), 2)
        self.assertIn("无需变更", out["answer"])
        self.assertFalse(out["agent_receipts"])
        self.assertFalse(self.rows("SELECT * FROM agent_action_receipts"))

    def test_scope_by_id_requires_active_unchanged_space_and_note_title(self):
        sid = repo.create_space("限定范围")["id"]
        key = repo.create_standalone_note("原文", title="登记", space_id=sid)["id"]
        w = self.workspace()
        op = dict(op="patch_note", note_id=key, field="content", old="", new="追加")

        def locate():
            page = w.call("find_notes", dict(query="登记", space_id=sid, include_text=True))
            self.assertEqual(page["items"][0]["text"], "原文")

        locate()
        repo.update_standalone_note(key, title="登记已关闭")
        self.assertEqual(w.call("change_workspace", a2.changes(op))["status"], "not_applied")
        locate()
        repo.update_space(sid, name="已改名")
        self.assertEqual(w.call("change_workspace", a2.changes(op))["status"], "not_applied")
        locate()
        repo.delete_space(sid)
        self.assertEqual(w.call("change_workspace", a2.changes(op))["status"], "not_applied")
        self.assertEqual(repo.get_standalone_note(key)["content"], "原文")

    def test_unrequested_field_changed_during_transaction_rolls_back(self):
        key = repo.create_standalone_note("原文", title="登记")["id"]
        w = self.workspace()
        w.call("read_note", {"note_id": key})
        self.trigger("""CREATE TRIGGER late AFTER INSERT ON spaces BEGIN
            UPDATE standalone_notes SET title='误改'; END;""")
        op = dict(op="patch_note", note_id=key, field="content", old="", new="追加")
        self.assertEqual(w.call("change_workspace", a2.changes(op, a2.SPACE))["status"], "not_applied")
        self.assertEqual(repo.get_standalone_note(key)["title"], "登记")
        self.assertEqual(repo.get_standalone_note(key)["content"], "原文")

    def test_board_must_advance_even_if_store_reports_old_version(self):
        v = self.document()
        gid = "source-board:" + v["source_id"]
        repo.upsert_board_overlay(gid, {"pinnedNotes": []})
        save = repo.upsert_board_overlay

        def broken(*args, connection, expected_version, **kwargs):
            result = save(*args, connection=connection, expected_version=expected_version, **kwargs)
            connection.execute("UPDATE board_overlays SET version=?", (expected_version,))
            return dict(result, version=expected_version)

        op = dict(op="add_card", graph_id=gid, title="标题", body="正文")
        with patch.object(repo, "upsert_board_overlay", broken):
            model = a2.fake(("read_board", {}), ("change_workspace", a2.changes(op)))
            result = self.run_agent(model, source_version_ids=[v["id"]])
        self.assertFalse(result["agent_receipts"])
        self.assertEqual(repo.get_board_overlay(gid)["payload"]["pinnedNotes"], [])

    def test_noop_finish_after_restart_preserves_prior_receipt_context(self):
        self.run_agent(a1.Script([a1.call("change_workspace", a2.changes(a2.NOTE))], [a1.chunk("断线")]),
                       task="interrupted", request_id="lost")
        key = repo.list_standalone_notes()[0]["id"]
        op = dict(op="patch_note", note_id=key, field="title", old="清单", new="清单")
        model = a2.fake(("read_note", {"note_id": key}), ("change_workspace", dict(a2.changes(op), finish=True)))
        result = self.run_agent(model, task="interrupted", resume_request_id="lost")
        self.assertEqual(len(result["agent_receipts"]), 1)
        self.assertEqual(len(model.requests), 3)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["status"], "unchanged")
