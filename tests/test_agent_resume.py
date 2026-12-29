"""Restart, compact plans, scoped read reuse and public answer boundaries."""
import json
import os
import subprocess
import sys
import time
import unittest
import uuid
from contextlib import closing
from unittest.mock import patch

from app.memory import database
from app.config import config
from app.memory.repos import workspace_repo as repo
from app.services import agent_runs, jobs
from app.services.agent_display import PublicText
from app.web.routers import knowledge as router
from app.services.action_history import ActionConflict
from tests import test_agent_runtime as a1, test_agent_writes as a2, test_agent_planning as a5


class ResumeTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    document = a1.AgentTests.document
    rows = a2.AgentWriteTests.rows
    run_agent = a2.AgentWriteTests.run_agent

    def test_board_uuid_from_registered_source_stream(self):
        pieces = []
        public = PublicText(pieces.append)
        key = str(uuid.uuid4())
        public.register({"source_id":key})
        for fragment in ["白板 source-", "board:", key[:9], key[9:], " 变量 note_id"]:
            public.feed(fragment)
        public.finish()
        self.assertEqual("".join(pieces), "白板 白板 1 变量 note_id")

    def test_paginated_name_lookup_does_not_supply_id_only_cursor(self):
        sid = repo.create_space("现场")["id"]
        for i in range(13):
            repo.create_standalone_note(str(i), title="登记", space_id=sid)
        model = a2.fake(("find_notes", {"space_name": "现场"}), ("find_notes", {"space_id": sid}),
                        ("find_notes", {"space_id": sid, "cursor": "page-2"}))
        self.run_agent(model)
        self.assertEqual(len(json.loads(model.requests[-1][-1].content)["items"]), 1)

    def test_plain_retry_preserves_interruption_and_queued_resume_is_hidden(self):
        task = agent_runs.Task("preserve", "lost", "a2", "执行", [], None, lambda: None, database.storage_identity())
        with task.session():
            task.partial = True
        with self.assertRaises(ActionConflict):
            self.run_agent(a2.fake(), task="preserve")
        invalid = dict(agent_mode=True, thread_id="a2", question="执行", agent_task_id="preserve")
        self.assertEqual(self.client.post("/api/v1/ask/async", json=invalid).status_code, 409)
        with patch.dict(router._ask_requests, {"starting":dict(
                agent_thread="a2", status="starting", cancelled=False, job_id=None)}):
            self.assertIsNone(self.client.get("/api/v1/ask/threads/a2/resume").json()["data"])
        self.assertEqual(agent_runs.resume_info("a2")["request_id"], "lost")

    def test_unknown_plan_reference_cannot_claim_progress_or_leak_an_address(self):
        note = repo.create_standalone_note("一", title="清单")["id"]
        model = a2.fake(("find_notes", {}), ("update_plan", {"steps": [">核对" + note, "归档"]}),
                        ("update_plan", {"steps": ["+0", ">3"]}))
        trace = []
        self.run_agent(model, on_event=trace.append)
        plans = [event for event in trace if event["type"] == "agent_plan"]
        self.assertEqual(len(plans), 1)
        self.assertNotIn(note, str(plans))
        self.assertIn("error", json.loads(model.requests[-1][-1].content))

    def test_clear_while_running_invalidates_commit_and_resume_together(self):
        task = agent_runs.Task("task", "request", "a2", "执行", [], None, lambda: None, database.storage_identity())
        with task.session():
            self.assertTrue(self.client.delete("/api/v1/ask/thread/a2").json()["data"]["cleared"])
            with self.assertRaises(ActionConflict), task.transaction():
                self.fail("cleared thread still has write authority")
        self.assertIsNone(agent_runs.resume_info("a2"))

    def test_corrupt_progress_is_not_offered(self):
        task = agent_runs.Task("task", "request", "a2", "执行", [], None, lambda: None, database.storage_identity())
        with task.session():
            task.partial = True
        for invalid in (dict(goal={}), dict(version=None), dict(steps=[{"bad": 1}])):
            with database.write_transaction() as conn:
                conn.execute("UPDATE agent_runs SET checkpoint_json=?", (json.dumps({**task.checkpoint, **invalid}),))
            self.assertIsNone(agent_runs.resume_info("a2"))

    def test_sidecar_process_exit_after_commit_and_durable_plan(self):
        code = """
import os
from app.memory import database
from app.services.agent_runs import Task
from app.services.agent_workspace import Workspace
database.init_db()
task = Task('persistent', 'exited', 'a2', '执行', [], None, lambda: None, database.storage_identity())
with task.session():
    w = Workspace(task=task, enabled=True, ids=None, scope_id=None, workspace=True, web=False)
    w.prepare_snapshot()
    task.save_progress([dict(title='资料整理',status='in_progress')], 1, w.scope_id,
                       database.get_connection(load_vector=False))
    res = w.call('change_workspace', {'instruction':'执行','changes':[
        dict(op='create_note', title='已提交', content='原文')]})
    assert res.get('status') == 'committed', res
    os._exit(17)
"""
        self.document()
        child = subprocess.run([sys.executable, "-B", "-c", code], capture_output=True,
                               env={**os.environ, "DATABASE_PATH": str(config.DATABASE_PATH),
                                    "PYTHON_DOTENV_DISABLED": "1", "KNOWNEXUS_AGENT_WRITES": "1",
                                    "KNOWNEXUS_AGENT_ENABLED": "1"}, timeout=45)
        self.assertEqual(child.returncode, 17, child.stderr[-500:])
        info = agent_runs.resume_info("a2")
        self.assertEqual(info["steps"][0]["title"], "资料整理")
        self.assertEqual(len(info["receipts"]), 1)
        saved = json.loads(self.rows("SELECT checkpoint_json FROM agent_runs")[0]["checkpoint_json"])
        self.assertTrue(saved["pinned"])
        self.document("新增资料")
        model = a2.fake(("find_sources", {}), ("change_workspace", a2.changes(a2.SPACE)))
        result = self.run_agent(model, task="persistent", resume_request_id="exited")
        self.assertEqual(result["source_scope_id"], saved["pinned"])
        self.assertNotIn("新增资料", str(model.requests))
        self.assertEqual([r["summary"] for r in result["agent_receipts"]], ["新建笔记", "新建专题"])
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertFalse(self.rows("SELECT 1 FROM agent_runs WHERE checkpoint_json IS NOT NULL"))

    def test_checkpoint_cleared_on_cancel_delete_or_storage_replacement(self):
        def start():
            return agent_runs.Task(uuid.uuid4().hex, uuid.uuid4().hex, "a2", "执行", [],
                                   None, lambda: None, database.storage_identity())
        with self.assertRaises(jobs.JobCancelled), start().session():
            raise jobs.JobCancelled()
        self.assertIsNone(agent_runs.resume_info("a2"))
        with start().session() as task:
            task.partial = True
        with patch.object(database, "storage_identity", return_value=("other", (1, 2), 0)):
            self.assertIsNone(agent_runs.resume_info("a2"))
        self.assertTrue(agent_runs.resume_info("a2"))
        self.assertEqual(self.client.delete("/api/v1/ask/thread/a2").status_code, 200)
        self.assertIsNone(agent_runs.resume_info("a2"))

    def test_legacy_task_table_migration_is_repeatable(self):
        with closing(database.get_connection()) as conn:
            conn.execute("ALTER TABLE agent_runs DROP COLUMN checkpoint_json")
            conn.commit()
        database.init_db()
        database.init_db()
        self.assertEqual([r["name"] for r in self.rows("PRAGMA table_info(agent_runs)")].count("checkpoint_json"), 1)

    def test_only_complete_namesake_lookup_can_answer_membership(self):
        sid = repo.create_space("现场")["id"]
        target = repo.create_standalone_note("短文", title="登记", space_id=sid)["id"]
        repo.create_standalone_note("其他", title="登记")
        def check():
            model = a2.fake(("find_notes", {"query":"登记"}), ("find_notes", {"query":"登记","space_id":sid}))
            result = self.run_agent(model)
            self.assertEqual([i["note_id"] for i in json.loads(model.requests[-1][-1].content)["items"]], [target])
            return len(result["retrieval_diagnostics"]["tool_events"])
        self.assertEqual(check(), 1)
        for i in range(12):
            repo.create_standalone_note(str(i), title="登记")
        self.assertEqual(check(), 2)

    def test_reuse_does_not_shorten_a_page_or_ignore_concurrent_edit(self):
        nid = repo.create_standalone_note("一二三", title="清单")["id"]
        model = a2.fake(("read_note", {"note_id":nid}), ("read_note", {"note_id":nid,"length":2}),
                        ("update_plan", {"steps":[">检查"]}), ("read_note", {"note_id":nid,"length":5}))
        def concurrent(event):
            if event["type"] == "agent_plan":
                with database.write_transaction() as conn:
                    conn.execute("UPDATE standalone_notes SET content='替换' WHERE id=?", (nid,))
        out = self.run_agent(model, on_event=concurrent)
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 3)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "替换")

    def test_display_ids_split_across_stream_are_hidden_but_tools_work(self):
        nid = repo.create_standalone_note("等待", title="巡护笔记")["id"]
        model = a1.Script([a1.call("find_notes", {})], [a1.call("read_note", {"note_id": nid})],
                          [a1.chunk("笔记 " + nid[:4]), a1.chunk(nid[4:9]),
                           a1.chunk(nid[9:] + " 的内容为等待，变量 note_id。[1]", "stop")])
        out = []
        result = self.run_agent(model, on_token=out.append)
        self.assertNotIn(nid, "".join(out))
        self.assertEqual(result["answer"], "".join(out))
        self.assertIn("note_id。[1]", result["answer"])
        self.assertIn(nid, str(model.requests[-1]))
        self.assertNotIn(nid, json.loads(self.rows("SELECT turns FROM ask_threads")[0]["turns"])[-1]["answer"])

    def test_plan_compact_edits_and_one_logical_read_after_update(self):
        tr = []
        model = a2.fake(("update_plan", {"steps": [">核对", "整理"]}), ("find_notes", {}),
                        ("update_plan", {"steps": ["+1", ">2"]}), ("find_notes", {}))
        self.run_agent(model, on_event=tr.append)
        plans = [e for e in tr if e["type"] == "agent_plan"]
        self.assertEqual(len(plans), 2)
        self.assertEqual(plans[1]["steps"][1], {"title": "整理", "status": "in_progress"})
        self.assertEqual(sum(e["type"] == "tool" for e in tr), 1)

    def test_same_page_or_alias_does_not_need_another_business_read(self):
        sid = repo.create_space("现场")["id"]
        nid = repo.create_standalone_note("短文", title="一", space_id=sid)["id"]
        model = a2.fake(("find_notes", {"space_name": "现场"}), ("find_notes", {"space_id": sid}),
                        ("read_note", {"note_id": nid}), ("read_note", {"note_id": nid, "length": 400}))
        out = self.run_agent(model)
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 2)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "短文")

    def test_resume_bound_to_request_goal_and_user_choice(self):
        question = "执行"
        task = uuid.uuid4().hex
        request = uuid.uuid4().hex
        model = a1.Script([a1.call("update_plan", a5.plan())],
                          [a1.call("change_workspace", a2.changes(a2.NOTE))], [a1.chunk("断线")])
        self.run_agent(model, task=task, request_id=request)
        data = self.client.get("/api/v1/ask/threads/a2/resume").json()["data"]
        self.assertEqual(data["request_id"], request)
        self.assertEqual(data["steps"][0]["title"], "核对笔记")
        self.assertEqual(data["receipts"][0]["summary"], "新建笔记")
        post = dict(agent_mode=True, question=question, thread_id="a2", agent_task_id=task, resume_request_id=request)
        for invalid in ({"question": "换目标"}, {"thread_id": "other"}, {"web_search_enabled": True},
                        {"agent_mode": False}, {"use_database": False}, {"amendments": ["其他指令"]}):
            self.assertEqual(self.client.post("/api/v1/ask/async", json={**post, **invalid}).status_code, 409)
        self.factory.return_value = a2.fake(("change_workspace", dict(a2.changes(a2.SPACE), finish=True)))
        job_id = self.client.post("/api/v1/ask/async", json=post).json()["data"]["id"]
        for _ in range(200):
            job = jobs.get_job(job_id)
            if job["status"] not in ("pending", "running"):
                break
            time.sleep(.02)
        self.assertEqual(job["status"], "done", job)
        self.assertIn("核对笔记", str(self.factory.return_value.requests[0]))
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertEqual(len(repo.list_spaces()), 1)
        self.assertIsNone(self.client.get("/api/v1/ask/threads/a2/resume").json()["data"])
        self.assertEqual(self.client.post("/api/v1/ask/async", json=post).status_code, 409)

    def test_crash_owner_and_only_one_successor(self):
        previous = agent_runs.Task("task", "first", "a2", "执行", [], None, lambda: None, database.storage_identity())
        previous.start()
        with patch.object(agent_runs.generation_runtime, "confirmed_exit", return_value=False):
            self.assertIsNone(agent_runs.resume_info("a2"))
        with patch.object(agent_runs.generation_runtime, "confirmed_exit", return_value=True):
            self.assertEqual(agent_runs.resume_info("a2")["request_id"], "first")
            self.run_agent(a2.fake(("change_workspace", a2.changes(a2.NOTE))), task="task", resume_request_id="first")
            with self.assertRaises(ActionConflict):
                self.run_agent(a2.fake(("change_workspace", a2.changes(a2.SPACE))), task="task", resume_request_id="first")

    def test_regrouped_append_after_crash_cannot_duplicate_a_committed_field(self):
        nid = repo.create_standalone_note("一", title="清单")["id"]
        op = dict(op="patch_note", field="content", note_id=nid, old="", new="二")
        self.run_agent(a1.Script([a1.call("read_note", {"note_id": nid})],
                                 [a1.call("change_workspace", a2.changes(op))], [a1.chunk("中断")]),
                       task="appending", request_id="broken")
        model = a2.fake(("read_note", {"note_id": nid}),
                        ("change_workspace", a2.changes(a2.SPACE, dict(op, new="二。"))))
        self.run_agent(model, task="appending", resume_request_id="broken")
        self.assertEqual(self.rows("SELECT content FROM standalone_notes")[0]["content"], "一二")
        self.assertEqual(repo.list_spaces(), [])
