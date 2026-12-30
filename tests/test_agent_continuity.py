"""A3: native tool choice, continuity and completion. No provider credentials."""
import json
import unittest
import uuid
from unittest.mock import patch

from langchain_core.messages import HumanMessage

from app.memory.repos import workspace_repo as repo
from app.services import action_history, agent_changes, agent_runtime as runtime, knowledge
from app.services.token_budget import BudgetExceeded
from tests import test_agent_runtime as a1, test_agent_writes as a2


def finish(*ops):
    return dict(a2.changes(*ops), finish=True)


class ContinuityTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    document = a1.AgentTests.document
    run_agent = a2.AgentWriteTests.run_agent
    rows = a2.AgentWriteTests.rows

    def test_compact_wire_contract_keeps_operations_and_strict_validation(self):
        params = agent_changes.Changes.tool_schema()
        items = params["properties"]["changes"]["items"]
        self.assertEqual(set(items["properties"]["op"]["enum"]), set(agent_changes._LABELS))
        self.assertIn("title", items["properties"])
        self.assertGreaterEqual(items["properties"]["title"].get("maxLength", 500), 500)
        long_title = "题" * 256
        agent_changes.Changes.model_validate(finish(dict(a2.NOTE, title=long_title)))
        with self.assertRaises(ValueError):
            agent_changes.Changes.model_validate(finish(dict(op="add_card", graph_id="g", title=long_title, body="a")))
        self.assertNotIn("$ref", str(params))
        bad = dict(a2.NOTE, space_id="not allowed")
        with self.assertRaises(ValueError):
            agent_changes.Changes.model_validate(finish(bad))

    def test_terminal_receipt_skips_summary_request_and_reports_measured_usage(self):
        tool = a1.call("change_workspace", finish(a2.NOTE, a2.SPACE, a2.MEMBER))
        model = a1.Script([tool, a1.chunk(usage_metadata={"input_tokens": 11, "output_tokens": 5, "total_tokens": 16})])
        trace, tokens = [], []
        out = self.run_agent(model, on_event=trace.append, on_token=tokens.append)
        self.assertEqual(len(model.requests), 1)
        self.assertIn("已提交", out["answer"])
        self.assertEqual(out["answer"], "".join(tokens))
        self.assertEqual(len(out["agent_receipts"]), 1)
        self.assertEqual(len(self.rows("SELECT * FROM space_items")), 1)
        self.assertEqual(trace[-1]["model_calls"], 1)
        self.assertEqual(trace[-1]["tokens"], 16)
        self.assertTrue(trace[-1]["usage_complete"])

    def test_uncommitted_finish_cannot_hide_errors(self):
        invalid = finish(a2.NOTE, a2.MEMBER)
        model = a2.fake(("change_workspace", invalid))
        out = self.run_agent(model)
        self.assertEqual(len(model.requests), 2)
        self.assertIn("未提交", out["answer"])
        self.assertFalse(out["agent_receipts"])
        self.assertFalse(repo.list_standalone_notes())

    def test_incomplete_usage_marked_estimated_across_rounds(self):
        trace = []
        model = a1.Script([a1.call("find_spaces", {})], [a1.chunk("回答", "stop"),
                           a1.chunk(usage_metadata={"input_tokens": 5, "output_tokens": 3, "total_tokens": 8})])
        self.run_agent(model, on_event=trace.append)
        self.assertFalse(trace[-1]["usage_complete"])
        self.assertEqual(trace[-1]["model_calls"], 2)
        self.assertGreater(trace[-1]["tokens"], 8)

    def test_history_is_a_pointer_not_a_write_grant(self):
        result = self.run_agent(a1.Script([a1.call("change_workspace", finish(a2.NOTE))]))
        rid = result["agent_receipts"][0]["id"]
        nid = repo.list_standalone_notes()[0]["id"]
        op = dict(op="patch_note", field="content", note_id=nid, old="", new="未重读")
        model = a2.fake(("change_workspace", finish(op)))
        answer = self.run_agent(model)
        self.assertIn(nid, str(model.requests[0]))
        self.assertIn(rid, str(model.requests[0]))
        self.assertFalse(answer["agent_receipts"])
        self.assertEqual(repo.list_standalone_notes()[0]["content"], a2.NOTE["content"])
        other = a1.Script([a1.chunk("好", "stop")])
        self.ask(other, agent_task_id=uuid.uuid4().hex, thread_id="other")
        self.assertNotIn(nid, str(other.requests))
        action_history.undo(rid, "a2", confirmed=True)
        current = a1.Script([a1.chunk("好", "stop")])
        self.run_agent(current)
        self.assertIn("已撤销或失效", str(current.requests))
        self.assertNotIn(nid, str(current.requests))
        knowledge.clear_ask_thread("a2")
        cleared = a1.Script([a1.chunk("好", "stop")])
        self.run_agent(cleared)
        self.assertNotIn(rid, str(cleared.requests))

    def test_joint_edits_one_field_and_undo(self):
        nid = repo.create_standalone_note("甲与乙")["id"]
        def change(old, new):
            return dict(op="patch_note", field="content", note_id=nid, old=old, new=new)
        model = a1.Script([a1.call("read_note", {"note_id": nid})],
                          [a1.call("change_workspace", finish(change("甲", "一"), change("乙", "二")))])
        out = self.run_agent(model)
        self.assertEqual(repo.list_standalone_notes()[0]["content"], "一与二")
        rid = out["agent_receipts"][0]["id"]
        undo = a1.Script([a1.call("list_operations", {})],
                         [a1.call("undo_changes", dict(instruction="执行", receipt_id=rid, finish=True))])
        restored = self.run_agent(undo)
        self.assertIn("已撤销", restored["answer"])
        self.assertEqual(repo.list_standalone_notes()[0]["content"], "甲与乙")
        self.assertNotIn("removed", str(undo.requests))

    def test_rename_then_file_in_same_transaction_and_undo(self):
        nid = repo.create_standalone_note("内容", title="原名")["id"]
        sid = repo.create_space("观测")["id"]
        model = a2.fake(("read_note", {"note_id": nid}), ("find_spaces", {}),
                        ("change_workspace", finish(
                            dict(op="patch_note", field="title", note_id=nid, old="原名", new="新名"),
                            dict(op="add_member", kind="note", item_id=nid, space_id=sid))))
        result = self.run_agent(model)
        self.assertEqual(repo.list_standalone_notes()[0]["title"], "新名")
        self.assertEqual(self.rows("SELECT item_id FROM space_items"), [{"item_id": nid}])
        action_history.undo(result["agent_receipts"][0]["id"], "a2", confirmed=True)
        self.assertEqual(repo.list_standalone_notes()[0]["title"], "原名")
        self.assertFalse(self.rows("SELECT * FROM space_items"))

    def test_same_turn_duplicates_have_one_citation_and_both_responses(self):
        v = self.document()
        duplicate = a1.chunk(reason="tool_calls", tool_call_chunks=[
            a1.fragment("read_source", "{}", "q1", 0), a1.fragment("read_source", "{}", "q2", 1)])
        model = a1.Script([duplicate], [a1.chunk("好", "stop")])
        out = self.run_agent(model, source_version_ids=[v["id"]])
        self.assertEqual(len(out["sources"]), 1)
        self.assertEqual([m.tool_call_id for m in model.requests[-1][-2:]], ["q1", "q2"])
        self.assertEqual(json.loads(model.requests[-1][-1].content), {"same_result_as": "q1"})
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 1)

    def test_followup_preserves_note_reference_without_body(self):
        nid = repo.create_standalone_note("正文不进历史", title="甲")["id"]
        self.run_agent(a2.fake(("read_note", {"note_id": nid})))
        model = a1.Script([a1.chunk("好", "stop")])
        self.run_agent(model)
        self.assertIn(nid, str(model.requests[0]))
        self.assertNotIn("正文不进历史", str(model.requests[0]))

    def test_context_budget_prefers_recent_complete_turn(self):
        history = [HumanMessage(content="旧"), HumanMessage(content="新")]
        with patch.object(runtime, "check_messages", side_effect=[BudgetExceeded(), 20]):
            messages, _ = runtime._fit(None, ["系统", "目标"], history, [])
        self.assertEqual([m.content for m in messages[1:-1]], ["新"])

    def test_unknown_operation_does_not_leak_argument_text(self):
        bad = dict(a2.NOTE, op="unknown", content="私密正文")
        model = a2.fake(("change_workspace", finish(bad)))
        result = self.run_agent(model)
        feedback = json.loads(model.requests[-1][-1].content)
        self.assertTrue(feedback["invalid_arguments"])
        self.assertIn("changes", feedback["error"])
        self.assertNotIn("私密正文", feedback["error"])
        self.assertIn("操作参数无效", result["answer"])
        self.assertNotIn("changes", result["answer"])
        self.assertNotIn("私密正文", result["answer"])
        self.assertFalse(result["agent_receipts"])
