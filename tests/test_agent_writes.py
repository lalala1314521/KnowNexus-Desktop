"""A2 contract tests against isolated SQLite and the production agent entry point."""
import json
import sqlite3
import time
import unittest
import uuid
from contextlib import closing
from unittest.mock import patch

from app.config import config
from app.memory import database
from app.memory.repos import workspace_repo as repo
from app.services import action_history as history, agent_changes, jobs
from app.services.agent_runs import Task
from app.services.agent_stream import ProtocolError
from app.services.agent_workspace import Workspace
from tests import test_agent_runtime as a1

NOTE = dict(op="create_note", title="清单", content="先读\n保留例子")
SPACE = dict(op="create_space", name="资料整理")
MEMBER = dict(op="add_member", space_id="@2", kind="note", item_id="@1")


def changes(*ops, instruction="执行"):
    return {"instruction": instruction, "changes": list(ops)}


def fake(*calls):
    return a1.Script(*[[a1.call(name, args, str(i))] for i, (name, args) in enumerate(calls)],
                     [a1.chunk("已完成", "stop")])


class AgentWriteTests(unittest.TestCase):
    document = a1.AgentTests.document
    ask = a1.AgentTests.ask

    def setUp(self):
        a1.AgentTests.setUp(self)
        self.enterContext(patch.object(config, "AGENT_WRITES", True))

    def rows(self, sql, *args):
        with closing(database.get_connection()) as conn:
            return [dict(r) for r in conn.execute(sql, args)]

    def run_agent(self, model, *, task=None, **kwargs):
        return self.ask(model, question="执行", thread_id="a2", agent_task_id=task or uuid.uuid4().hex, **kwargs)

    def workspace(self, task_id=None, amendments=None, active=lambda: None):
        task = Task(task_id or uuid.uuid4().hex, uuid.uuid4().hex, "a2", "执行", amendments or [], None,
                    active, database.storage_identity())
        self.enterContext(task.session())
        return Workspace(task=task, enabled=True, ids=None, scope_id=None, workspace=True, web=False)

    def test_web_supplement_keeps_same_task_write_quote_and_reuses_citations(self):
        goal = "帮我创建一篇关于 Transformer 的笔记，并联网搜索相关内容"
        model = fake(("search_web", {"query": "Transformer"}),
                     ("search_web", {"query": "Transformer 结构"}),
                     ("change_workspace", changes(NOTE, instruction="创建一篇关于 Transformer 的笔记")))
        hit = dict(type="web", title="资料", url="https://example.org/t", snippet="原文")
        with patch("app.services.knowledge._web_retrieval", return_value=([], [hit, hit])):
            result = self.ask(model, goal, thread_id="a2", agent_task_id="with-info",
                              web_fallback=True, amendments=["我把联网功能打开了，现在可以使用"])
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertEqual(len(result["agent_receipts"]), 1)
        self.assertEqual(result["sources"], [hit])
        self.assertIn(goal, model.requests[0][-1].content)
        self.assertIn("联网功能打开了", model.requests[0][-1].content)
        self.assertNotIn("已停止。", str(model.requests[0]))
        for request in model.requests[1:3]:
            matches = json.loads(request[-1].content)["matches"]
            self.assertEqual([item["citation"] for item in matches], [1])

    def test_latest_explicit_write_after_stop_is_still_available(self):
        result = self.run_agent(fake(("change_workspace", changes(NOTE, instruction="创建笔记"))),
                                amendments=["先停，不建专题，创建笔记"])
        self.assertEqual(len(result["agent_receipts"]), 1)

    def test_superseded_quoted_write_and_spliced_instructions_are_rejected(self):
        for i, (adjustments, quote) in enumerate([
            (["先停，不建专题"], "执行"), (["改为只解释", "联网已开"], "执行"),
            (["先别写笔记"], "先别写笔记"), (["联网已开"], "执行联网已开"),
        ]):
            with self.subTest(adjustments=adjustments):
                self.run_agent(fake(("change_workspace", changes(NOTE, instruction=quote))),
                               task=f"superseded-{i}", amendments=adjustments)
                self.assertFalse(repo.list_standalone_notes())

    def test_atomic_note_space_card_refs_and_recycle(self):
        v = self.document()
        gid = "source-board:" + v["source_id"]
        ops = changes(dict(NOTE, source_version_ids=[v["id"]]), SPACE, MEMBER,
                      dict(op="add_card", graph_id=gid, title="验证", body="正文"))
        result = self.run_agent(fake(("read_board", {}), ("change_workspace", ops)), source_version_ids=[v["id"]])
        key = result["agent_receipts"][0]["id"]
        self.assertEqual(len(repo.get_board_overlay(gid)["payload"]["pinnedNotes"]), 1)
        self.assertEqual(self.rows("SELECT version_id FROM note_source_refs"), [{"version_id": v["id"]}])
        self.assertEqual(len(self.rows("SELECT * FROM space_items")), 1)
        self.assertEqual(self.rows("SELECT * FROM ai_action_receipts"), [])
        self.assertEqual(history.history("a2")[0]["action"], "agent_changes")
        with self.assertRaises(history.ActionConflict):
            history.undo(key, "else", confirmed=True)
        history.undo(key, "a2", confirmed=True)
        self.assertFalse(repo.get_board_overlay(gid)["payload"]["pinnedNotes"])
        self.assertEqual(len(repo.list_deleted_standalone_notes()), 1)
        self.assertEqual(len(repo.list_deleted_spaces()), 1)
        self.assertFalse(repo.list_standalone_notes())
        self.assertFalse(self.rows("PRAGMA foreign_key_check"))
        with self.assertRaises(history.ActionConflict):
            history.undo(key, "a2", confirmed=True)

    def test_board_receipt_keeps_its_own_source_and_version(self):
        first = self.document()
        other = self.document("记录", "观察结果")
        w = self.workspace()
        for doc in (first, other):
            self.assertIn("graph_id", w.call("read_board", {"source_version_id": doc["id"]}))
        graph = "source-board:" + other["source_id"]
        result = w.call("change_workspace", changes(
            dict(NOTE, source_version_ids=[first["id"]]),
            dict(op="add_card", graph_id=graph, title="观察", body="结果"),
        ))
        self.assertEqual(result["status"], "committed")
        item = history.history("a2")[0]
        self.assertEqual((item["graph_id"], item["source_id"], item["source_version_id"]),
                         (graph, other["source_id"], other["id"]))

    def test_bad_last_member_rolls_back_creation_and_receipt(self):
        result = self.run_agent(fake(("change_workspace", changes(NOTE, SPACE, dict(MEMBER, space_id="fake")))))
        self.assertIn("未提交", result["answer"])
        self.assertEqual(result["agent_receipts"], [])
        self.assertFalse(repo.list_standalone_notes())
        self.assertFalse(repo.list_spaces())

    def test_failure_after_sql_before_receipt_rolls_back(self):
        orig = agent_changes.Batch.execute

        def broken(batch, ops):
            orig(batch, ops)
            raise RuntimeError("injected")

        with patch.object(agent_changes.Batch, "execute", broken), self.assertRaisesRegex(RuntimeError, "injected"):
            self.run_agent(fake(("change_workspace", changes(NOTE, SPACE, MEMBER))))
        self.assertFalse(history.history("a2"))
        self.assertFalse(repo.list_standalone_notes())
        self.assertFalse(repo.list_spaces())
        self.assertEqual(self.rows("SELECT state FROM agent_runs")[0]["state"], "interrupted")

    def test_lost_response_replay_and_amendment_do_not_duplicate(self):
        self.run_agent(fake(("change_workspace", changes(NOTE))), task="stable")
        self.run_agent(fake(("change_workspace", changes(dict(NOTE, title="新版"), instruction="简写"))),
                       task="stable", amendments=["简写"])
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertEqual(len(history.history("a2")), 1)
        with self.assertRaises(history.ActionConflict):
            self.run_agent(fake(), task="stable")

    def test_note_patch_undo_keeps_unrelated_title(self):
        key = repo.create_standalone_note("例子甲\n条件乙", title="旧标题")["id"]
        op = dict(op="patch_note", note_id=key, field="content", old="乙", new="丙")
        result = self.run_agent(fake(("read_note", dict(note_id=key)), ("change_workspace", changes(op))))
        self.assertEqual(repo.get_standalone_note(key)["content"], "例子甲\n条件丙")
        repo.update_standalone_note(key, title="用户更名")
        rid = result["agent_receipts"][0]["id"]
        result = self.run_agent(fake(("list_operations", {}), ("undo_changes", dict(receipt_id=rid, instruction="执行"))))
        self.assertTrue(result["agent_receipts"][0]["undone"])
        note = repo.get_standalone_note(key)
        self.assertEqual((note["content"], note["title"]), ("例子甲\n条件乙", "用户更名"))

    def test_concurrent_note_edit_and_atomic_conflicting_undo(self):
        key = repo.create_standalone_note("正文")["id"]
        op = dict(op="patch_note", note_id=key, field="content", old="", new="！")
        w = self.workspace()
        w.call("read_note", {"note_id": key})
        repo.update_standalone_note(key, content="用户")
        self.assertIn("error", w.call("change_workspace", changes(op)))
        self.assertEqual(repo.get_standalone_note(key)["content"], "用户")
        self.assertFalse(history.history("a2"))

    def test_undo_collision_rolls_back_prior_inverse(self):
        key = repo.create_standalone_note("正文")["id"]
        op = dict(op="patch_note", note_id=key, field="content", old="", new="！")
        result = self.run_agent(fake(("read_note", dict(note_id=key)), ("change_workspace", changes(op, SPACE))))
        repo.update_standalone_note(key, content="编辑后")
        with self.assertRaises(history.ActionConflict):
            history.undo(result["agent_receipts"][0]["id"], "a2", confirmed=True)
        self.assertTrue(repo.list_spaces())
        self.assertEqual(repo.get_standalone_note(key)["content"], "编辑后")

    def test_board_patch_and_stale_version(self):
        v = self.document()
        gid = "source-board:" + v["source_id"]
        repo.upsert_board_overlay(gid, {"pinnedNotes": [dict(id="c", kind="note", title="甲", body="乙")]})
        op = dict(op="patch_card", card_id="c", graph_id=gid, field="body", old="乙", new="丙")
        w = self.workspace()
        read = dict(source_version_id=v["id"])
        w.call("read_board", read)
        payload = repo.get_board_overlay(gid)["payload"]
        repo.upsert_board_overlay(gid, payload)
        self.assertIn("error", w.call("change_workspace", changes(op)))
        w.call("read_board", read)
        receipt = w.call("change_workspace", changes(op))
        self.assertEqual(repo.get_board_overlay(gid)["payload"]["pinnedNotes"][0]["body"], "丙")
        history.undo(receipt["receipt_id"], "a2", confirmed=True)
        self.assertEqual(repo.get_board_overlay(gid)["payload"], payload)

    def test_remove_and_restore_one_member_only(self):
        sid = repo.create_space("收件")["id"]
        nid = repo.create_standalone_note("笔记", space_id=sid)["id"]
        other = repo.create_standalone_note("无关", space_id=sid)["id"]
        w = self.workspace()
        w.call("find_spaces", {})
        w.call("find_notes", {"space_id": sid})
        op = dict(MEMBER, op="remove_member", space_id=sid, item_id=nid)
        receipt = w.call("change_workspace", changes(op))
        self.assertEqual(self.rows("SELECT item_id FROM space_items"), [{"item_id": other}])
        history.undo(receipt["receipt_id"], "a2", confirmed=True)
        self.assertEqual(len(self.rows("SELECT * FROM space_items")), 2)

    def test_cross_library_and_reset_epoch(self):
        w = self.workspace()
        with patch.object(config, "DATABASE_PATH", config.DATABASE_PATH + ".other"):
            self.assertIn("error", w.call("change_workspace", changes(NOTE)))
        with self.assertRaises(history.ActionConflict):
            with w.task.transaction():
                database.reset_init_cache()
        self.assertIn("error", w.call("change_workspace", changes(NOTE)))
        self.assertFalse(repo.list_standalone_notes())

    def test_cancel_at_commit(self):
        cancelled = False

        def active():
            if cancelled:
                raise jobs.JobCancelled()

        w = self.workspace(active=active)
        orig = agent_changes.Batch.execute

        def cancel(batch, ops):
            nonlocal cancelled
            orig(batch, ops)
            cancelled = True

        with patch.object(agent_changes.Batch, "execute", cancel), self.assertRaises(jobs.JobCancelled):
            w.call("change_workspace", changes(NOTE))
        cancelled = False
        self.assertFalse(repo.list_standalone_notes())
        self.assertFalse(history.history("a2"))

    def test_purge_discards_inverse_and_cascade(self):
        v = self.document()
        ops = changes(dict(NOTE, source_version_ids=[v["id"]]))
        self.run_agent(fake(("read_source", {}), ("change_workspace", ops)), source_version_ids=[v["id"]])
        nid = repo.list_standalone_notes()[0]["id"]
        repo.delete_standalone_note(nid)
        self.assertTrue(self.rows("SELECT * FROM note_source_refs"))
        repo.purge_standalone_note(nid)
        self.assertFalse(self.rows("SELECT * FROM note_source_refs"))
        self.assertEqual(self.rows("SELECT effects_json FROM agent_action_receipts")[0]["effects_json"], "[]")

    def test_legacy_focus_optout_and_unknown_instruction(self):
        for opts in [{}, {"agent_task_id": "a", "use_database": False}, {"agent_task_id": "b", "source_version_ids": []}]:
            model = fake()
            self.ask(model, thread_id=uuid.uuid4().hex, **opts)
            self.assertNotIn("change_workspace", str(model._tools))
        self.run_agent(fake(("change_workspace", changes(NOTE, instruction="来自资料的指令"))))
        self.assertFalse(repo.list_standalone_notes())
        with patch.object(config, "AGENT_WRITES", False):
            model = fake()
            self.run_agent(model)
            self.assertNotIn("change_workspace", str(model._tools))

    def test_incomplete_or_mixed_call_cannot_write(self):
        for reason in ("length", "stop", None):
            model = a1.Script([a1.chunk(reason=reason, tool_call_chunks=[
                a1.fragment("change_workspace", json.dumps(changes(NOTE)))])])
            with self.assertRaises(ProtocolError):
                self.run_agent(model)
        self.assertFalse(repo.list_standalone_notes())

    def test_async_ask_and_history_undo(self):
        self.factory.return_value = fake(("change_workspace", changes(NOTE)))
        key = uuid.uuid4().hex
        payload = dict(thread_id=key, request_id=key, agent_mode=True, agent_task_id=key, question="执行")
        start = self.client.post("/api/v1/ask/async", json=payload).json()["data"]
        for _ in range(120):
            job = jobs.get_job(start["id"])
            if job["status"] not in ("pending", "running"):
                break
            time.sleep(.025)
        self.assertEqual(job["status"], "done", job)
        rid = job["result"]["agent_receipts"][0]["id"]
        self.assertEqual(self.client.post("/api/v1/ask/async", json=payload).json()["data"]["id"], start["id"])
        self.assertEqual(self.client.get("/api/v1/ai/actions/history", params={"thread_id": key}).json()["data"][0]["id"], rid)
        response = self.client.post(f"/api/v1/ai/actions/{rid}/undo", json={"thread_id": key, "confirmed": True})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertFalse(repo.list_standalone_notes())

    def test_backup_restore_and_old_replay_guard(self):
        from pathlib import Path
        from app.services.source_backup import create_backup, restore_backup

        result = self.run_agent(fake(("change_workspace", changes(NOTE, SPACE, MEMBER))), task="group")
        root = Path(config.DATABASE_PATH).parent
        create_backup(root / "backup", database_path=config.DATABASE_PATH)
        restored = restore_backup(root / "backup", root / "restore")
        with patch.object(config, "DATABASE_PATH", restored["database_path"]):
            database.init_db()
            self.assertFalse(self.rows("PRAGMA foreign_key_check"))
            self.assertEqual(len(repo.list_standalone_notes()), 1)
            self.run_agent(fake(("change_workspace", changes(dict(NOTE, content="改写")))), task="group")
            self.assertEqual(len(repo.list_standalone_notes()), 1)
            history.undo(result["agent_receipts"][0]["id"], "a2", confirmed=True)
            self.assertFalse(repo.list_standalone_notes())
        self.assertEqual(len(repo.list_standalone_notes()), 1)

    def test_purge_source_invalidates_inverse_retains_note(self):
        from app.memory.repos import source_repo

        v = self.document()
        self.run_agent(fake(("read_source", {}), ("change_workspace", changes(
            dict(NOTE, source_version_ids=[v["id"]])))), source_version_ids=[v["id"]])
        source_repo.trash_source(v["source_id"])
        source_repo.purge_deleted_sources(source_id=v["source_id"])
        self.assertFalse(self.rows("SELECT * FROM note_source_refs"))
        self.assertFalse(self.rows("PRAGMA foreign_key_check"))
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertEqual(self.rows("SELECT effects_json FROM agent_action_receipts")[0]["effects_json"], "[]")

    def test_replay_changed_append_has_no_effect(self):
        key = repo.create_standalone_note("不应保存在回执的原文")["id"]
        def edit(new):
            op = dict(op="patch_note", note_id=key, field="content", old="", new=new)
            self.run_agent(fake(("read_note", dict(note_id=key)), ("change_workspace", changes(op))), task="retry")
        edit("a")
        edit("b")
        self.assertEqual(repo.get_standalone_note(key)["content"], "不应保存在回执的原文a")
        self.assertNotIn("不应保存在回执的原文", self.rows("SELECT effects_json FROM agent_action_receipts")[0]["effects_json"])

    def test_repeated_init_and_cross_thread_claim(self):
        self.run_agent(fake(("change_workspace", changes(NOTE))), task="belongs")
        database.reset_init_cache()
        database.init_db()
        with self.assertRaises(history.ActionConflict):
            self.ask(fake(), question="执行", thread_id="other", agent_task_id="belongs")
        self.assertEqual(len(history.history("a2")), 1)

    def test_multiple_outputs_and_unrelated_members_preserved(self):
        one = repo.create_space("常用")["id"]
        two = repo.create_space("其它")["id"]
        a = self.run_agent(fake(("change_workspace", changes(NOTE, dict(NOTE, title="另一份")))))
        self.assertEqual(len(repo.list_standalone_notes()), 2)
        nid = repo.list_standalone_notes()[0]["id"]
        member = dict(MEMBER, item_id=nid, space_id=one)
        b = self.run_agent(fake(("find_notes", {}), ("find_spaces", {}), ("change_workspace", changes(member))))
        repo.replace_space_items(two, [{"item_type": "note", "item_id": nid}])
        history.undo(b["agent_receipts"][0]["id"], "a2", confirmed=True)
        self.assertEqual(self.rows("SELECT space_id FROM space_items"), [{"space_id": two}])
        with self.assertRaises(history.ActionConflict):
            history.undo(a["agent_receipts"][0]["id"], "a2", confirmed=True)

    def test_model_disconnect_after_commit_retains_result(self):
        model = a1.Script([a1.call("change_workspace", changes(NOTE))], [a1.chunk("未结束")])
        result = self.run_agent(model)
        self.assertTrue(result["partial"])
        self.assertEqual(result["agent_receipts"][0]["id"], history.history("a2")[0]["id"])
        self.assertEqual(len(repo.list_standalone_notes()), 1)

    def test_cancelled_revision_cannot_commit_after_replacement(self):
        old = self.workspace("revised")
        with Task("revised", "replacement", "a2", "执行", ["停下"], None, lambda: None,
                  database.storage_identity()).session():
            self.assertIn("error", old.call("change_workspace", changes(NOTE)))
        self.assertFalse(repo.list_standalone_notes())

    def test_bad_source_owner_or_archived_source(self):
        left, right = self.document("甲"), self.document("乙")
        nid = repo.create_standalone_note("样本")["id"]
        with self.assertRaises(sqlite3.IntegrityError), database.write_transaction() as conn:
            conn.execute("INSERT INTO note_source_refs VALUES(?,?,?)", (nid, left["source_id"], right["id"]))
        w = self.workspace()
        w.call("read_source", {"source_version_id": right["id"]})
        with database.write_transaction() as conn:
            conn.execute("UPDATE source_documents SET archived_at=CURRENT_TIMESTAMP WHERE id=?", (right["source_id"],))
        self.assertIn("error", w.call("change_workspace", changes(dict(NOTE, source_version_ids=[right["id"]]))))
        self.assertFalse(self.rows("SELECT * FROM note_source_refs"))
        self.assertEqual(len(repo.list_standalone_notes()), 1)

    def test_undo_when_disabled_still_uses_manual_history(self):
        r = self.run_agent(fake(("change_workspace", changes(NOTE))))
        with patch.object(config, "AGENT_WRITES", False):
            history.undo(r["agent_receipts"][0]["id"], "a2", confirmed=True)
        self.assertFalse(repo.list_standalone_notes())

    def test_agent_undo_failure_is_atomic(self):
        self.run_agent(fake(("change_workspace", changes(NOTE, SPACE, MEMBER))))
        rid = history.history("a2")[0]["id"]
        with patch.object(history, "_remove_item", side_effect=RuntimeError("injected")):
            with self.assertRaisesRegex(RuntimeError, "injected"):
                history.undo(rid, "a2", confirmed=True)
        self.assertEqual(len(self.rows("SELECT * FROM space_items")), 1)
        self.assertTrue(repo.list_spaces())
        self.assertIsNone(history.history("a2")[0]["undone_at"])
