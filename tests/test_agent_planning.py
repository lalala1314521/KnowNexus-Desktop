"""Long, interrupted and revised tasks through the production agent loop."""
import json
import time
import unittest
import uuid
from unittest.mock import patch

from app.memory.repos import workspace_repo as repo
from app.services import agent_runtime as runtime, jobs
from app.services.agent_stream import ProtocolError
from app.services.agent_workspace import Workspace
from app.services.token_budget import BudgetExceeded
from tests import test_agent_runtime as a1, test_agent_writes as a2


def plan(title="核对笔记", status="in_progress", reason=""):
    return {"steps": [{"title": title, "status": status},
                      {"title": "整理专题", "status": "pending"}], "reason": reason}


def batch(*calls):
    return a1.chunk(reason="tool_calls", tool_call_chunks=[
        a1.fragment(name, json.dumps(args), f"id-{i}", i) for i, (name, args) in enumerate(calls)])


def broken(*chunks):
    yield from chunks
    raise TimeoutError("private network details")


class PlanningTests(unittest.TestCase):
    document = a1.AgentTests.document
    workspace = a2.AgentWriteTests.workspace
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    run_agent = a2.AgentWriteTests.run_agent
    rows = a2.AgentWriteTests.rows

    def test_http_trace_and_deadline_require_progress_beyond_a_plan(self):
        for calls, budget in [([("update_plan", plan())], 120),
                              ([("find_notes", {})], 120),
                              ([("update_plan", plan()), ("find_notes", {}), ("find_spaces", {})], 240)]:
            self.factory.return_value = a2.fake(*calls)
            key = uuid.uuid4().hex
            payload = dict(thread_id=key, request_id=key, agent_mode=True, agent_task_id=key, question="核对")
            job_id = self.client.post("/api/v1/ask/async", json=payload).json()["data"]["id"]
            for _ in range(150):
                job = jobs.get_job(job_id)
                if job["status"] not in ("pending", "running"):
                    break
                time.sleep(.02)
            self.assertEqual(job["status"], "done", job)
            self.assertEqual(job["timeout_seconds"], budget)
            self.assertAlmostEqual(job["deadline_at"] - job["created_at"], budget)
            self.assertEqual(job["trace"], job["result"]["trace"])
            self.assertFalse(job["result"]["agent_receipts"])

    def test_cancel_during_reconnect_never_starts_another_request(self):
        cancelled = False

        def stop(event):
            nonlocal cancelled
            if event["type"] == "recovery":
                cancelled = True

        def active():
            if cancelled:
                raise jobs.JobCancelled()

        model = a1.Script(broken(), [a1.call("change_workspace", a2.changes(a2.NOTE))])
        with self.assertRaises(jobs.JobCancelled):
            self.run_agent(model, check_active=active, on_event=stop)
        self.assertEqual(len(model.requests), 1)
        self.assertFalse(self.rows("SELECT * FROM standalone_notes"))

    def test_plan_coexists_with_reads_and_can_change_without_writing(self):
        trace = []
        model = a1.Script([batch(("update_plan", plan()), ("find_notes", {}))],
                          [a1.call("update_plan", plan("改查资料", reason="没有同名笔记"))],
                          [a1.chunk("请指定资料。", "stop")])
        result = self.run_agent(model, on_event=trace.append)
        plans = [e for e in trace if e["type"] == "agent_plan"]
        self.assertEqual([e["plan_version"] for e in plans], [1, 2])
        self.assertEqual(plans[-1]["text"], "没有同名笔记")
        self.assertEqual([m.tool_call_id for m in model.requests[1][-2:]], ["id-0", "id-1"])
        self.assertEqual([e["tool"] for e in result["retrieval_diagnostics"]["tool_events"]], ["find_notes"])
        self.assertFalse(result["agent_receipts"])
        self.assertNotIn("$ref", json.dumps(model._tools))

    def test_invalid_or_repeated_plans_do_not_grant_progress(self):
        bad = plan()
        bad["steps"][1]["status"] = "in_progress"
        trace = []
        model = a2.fake(("update_plan", bad), ("update_plan", plan()), ("update_plan", plan()))
        self.run_agent(model, on_event=trace.append)
        self.assertIn("error", json.loads(model.requests[1][-1].content))
        self.assertEqual(sum(e["type"] == "agent_plan" for e in trace), 1)
        self.assertFalse(any(e["type"] == "tool" for e in trace))

    def test_plan_does_not_authorize_writes_or_bypass_independent_commit(self):
        model = a1.Script([batch(("update_plan", plan()), ("change_workspace", a2.changes(a2.NOTE)))])
        with self.assertRaises(ProtocolError):
            self.run_agent(model)
        self.assertFalse(self.rows("SELECT * FROM standalone_notes"))

    def test_plan_survives_eviction_and_real_progress_extends_long_task(self):
        model = a2.fake(("update_plan", plan()), *[("find_notes", {"query": str(i)}) for i in range(12)])
        with patch.object(runtime, "check_messages",
                          side_effect=[10, 10, BudgetExceeded()] + [10] * 12):
            result = self.run_agent(model)
        self.assertIn("核对笔记", str(model.requests[-1]))
        self.assertEqual(result["context_usage"]["model_calls"], 14)
        self.assertEqual(len(result["retrieval_diagnostics"]["tool_events"]), 12)

    def test_pre_stream_network_recovery_never_replays_committed_operations(self):
        model = a1.Script([a1.call("change_workspace", a2.changes(a2.NOTE))], broken(),
                          [a1.chunk("已创建", "stop")])
        trace = []
        res = self.run_agent(model, on_event=trace.append)
        self.assertEqual(len(model.requests), 3)
        self.assertEqual(model.requests[1], model.requests[2])
        self.assertEqual(len(self.rows("SELECT * FROM standalone_notes")), 1)
        self.assertIn("已创建", res["answer"])
        self.assertTrue(any(e["type"] == "recovery" for e in trace))
        self.assertNotIn("private", str(trace))

    def test_stream_fragments_and_second_disconnect_are_not_replayed(self):
        for items, expected in [([broken(a1.call("change_workspace", a2.changes(a2.NOTE)))], 1),
                                ([broken(), broken()], 2)]:
            model = a1.Script(*items, [a1.chunk("不该到达", "stop")])
            with self.assertRaises(ProtocolError):
                self.run_agent(model)
            self.assertEqual(len(model.requests), expected)
            self.assertFalse(self.rows("SELECT * FROM standalone_notes"))

    def test_failed_lookup_can_retry_then_switch_without_an_unbounded_loop(self):
        bad = ("find_notes", {"cursor": "lost"})
        model = a2.fake(bad, bad, bad, ("find_spaces", {}),
                        ("change_workspace", a2.changes(a2.NOTE, a2.SPACE, a2.MEMBER)))
        seen = []
        original = Workspace.call

        def count(workspace, name, args):
            seen.append(name)
            return original(workspace, name, args)

        trace = []
        with patch.object(Workspace, "call", count):
            result = self.run_agent(model, on_event=trace.append)
        self.assertEqual(seen, ["find_notes", "find_notes", "find_spaces", "change_workspace"])
        self.assertTrue(any(e["type"] == "recovery" for e in trace))
        self.assertIn("recovery", json.loads(model.requests[1][-1].content))
        events = result["retrieval_diagnostics"]["tool_events"]
        self.assertEqual([e["status"] for e in events], ["failed", "failed", "read", "committed"])
        self.assertEqual(set(events[-1]["areas"]), {"专题", "笔记"})
        self.assertEqual(events[-1]["summary"], result["agent_receipts"][0]["summary"])

    def test_failed_write_can_recover_after_new_evidence_without_partial_duplicates(self):
        v = self.document()
        gid = "source-board:" + v["source_id"]
        op = ("change_workspace", a2.changes(a2.NOTE, dict(op="add_card", graph_id=gid, title="联动", body="核对")))
        model = a2.fake(op, op, ("read_board", {}), op)
        result = self.run_agent(model, source_version_ids=[v["id"]])
        self.assertEqual(len(self.rows("SELECT * FROM standalone_notes")), 1)
        self.assertEqual(len(result["agent_receipts"]), 1)
        events = result["retrieval_diagnostics"]["tool_events"]
        self.assertEqual([e["status"] for e in events], ["failed", "read", "committed"])
        self.assertEqual(events[-1]["areas"], ["笔记", "白板"])

    def test_one_lookup_can_target_exact_space_and_bind_an_edit(self):
        sid = repo.create_space("现场")["id"]
        other = repo.create_space("现场记录")["id"]
        nid = repo.create_standalone_note("一", title="同名", space_id=sid)["id"]
        repo.create_standalone_note("二", title="同名", space_id=other)
        w = self.workspace()
        page = w.call("find_notes", {"query": "同名", "space_name": "现场"})
        self.assertEqual([row["note_id"] for row in page["items"]], [nid])
        self.assertEqual(page["filters"]["space_id"], sid)
        self.assertIn("error", w.call("find_notes", {"space_name": "现场", "space_id": other}))
        self.assertIn("error", w.call("find_sources", {"space_name": "现"}))
        move = dict(op="remove_member", space_id=sid, item_id=nid, kind="note")
        self.assertEqual(w.call("change_workspace", a2.changes(move))["status"], "committed")

    def test_same_name_space_cannot_steal_a_cursor_or_authorize_a_move(self):
        sid = repo.create_space("现场")["id"]
        for i in range(13):
            repo.create_standalone_note(str(i), space_id=sid)
        w = self.workspace()
        page = w.call("find_notes", {"space_name": "现场"})
        self.assertTrue(page["next_cursor"])
        with runtime.database.write_transaction() as conn:
            conn.execute("UPDATE spaces SET name='旧专题' WHERE id=?", (sid,))
        repo.create_space("现场")
        self.assertIn("error", w.call("find_notes", {"space_name": "现场", "cursor": page["next_cursor"]}))
        op = dict(op="remove_member", space_id=sid, kind="note", item_id=page["items"][0]["note_id"])
        self.assertIn("error", w.call("change_workspace", a2.changes(op)))

    def test_amendment_supersedes_plan_and_keeps_receipt_visible(self):
        task = "a5-revise"
        self.run_agent(a2.fake(("update_plan", plan()), ("change_workspace", a2.changes(a2.NOTE))), task=task)
        model = a1.Script([a1.chunk("已停止", "stop")])
        trace = []
        result = self.run_agent(model, task=task, amendments=["先停，不建专题"], on_event=trace.append)
        self.assertEqual(trace[0]["type"], "adjustment")
        self.assertIn("新建笔记", trace[0]["text"])
        self.assertNotIn("核对笔记", str(model.requests))
        self.assertEqual(len(result["agent_receipts"]), 1)
        self.assertFalse(self.rows("SELECT * FROM spaces"))
