"""A4 autonomous reads, multi-object edits and invalidation in isolated SQLite."""
import json
import unittest
from unittest.mock import patch

from app.memory.repos import workspace_repo as repo
from app.services import action_history, agent_runtime
from app.services.agent_tools import Library
from app.services.token_budget import BudgetExceeded
from tests import test_agent_runtime as a1, test_agent_writes as a2


class AdaptiveTests(unittest.TestCase):
    setUp = a2.AgentWriteTests.setUp
    ask = a1.AgentTests.ask
    document = a1.AgentTests.document
    workspace = a2.AgentWriteTests.workspace
    run_agent = a2.AgentWriteTests.run_agent
    rows = a2.AgentWriteTests.rows

    def board(self):
        v = self.document()
        gid = "source-board:" + v["source_id"]
        cards = [dict(id=str(i), kind="note", title="现场" if i in (0, 11) else str(i), body="原稿")
                 for i in range(12)]
        repo.upsert_board_overlay(gid, {"pinnedNotes": cards})
        return gid, dict(source_version_id=v["id"])

    @staticmethod
    def card(gid, i):
        return dict(op="patch_card", graph_id=gid, card_id=str(i), field="body", old="原稿", new="新稿")

    def test_two_pages_one_commit_and_selective_undo(self):
        gid, ref = self.board()
        w = self.workspace()
        first = w.call("read_board", ref)
        w.call("read_board", dict(ref, start=first["next_start"]))
        self.assertIn("error", w.call("change_workspace", a2.changes(self.card(gid, 17))))
        result = w.call("change_workspace", a2.changes(self.card(gid, 0), self.card(gid, 11)))
        self.assertEqual(result["status"], "committed")
        bodies = lambda: [c["body"] for c in repo.get_board_overlay(gid)["payload"]["pinnedNotes"]]
        self.assertEqual(bodies(), ["新稿", *(["原稿"] * 10), "新稿"])
        action_history.undo(result["receipt_id"], "a2", confirmed=True)
        self.assertEqual(bodies(), ["原稿"] * 12)

    def test_board_revision_invalidates_earlier_pages(self):
        gid, ref = self.board()
        w = self.workspace()
        w.call("read_board", ref)
        repo.upsert_board_overlay(gid, repo.get_board_overlay(gid)["payload"])
        w.call("read_board", dict(ref, start=10))
        self.assertIn("error", w.call("change_workspace", a2.changes(self.card(gid, 0))))

    def test_targeted_cards_filter_before_paging_and_keep_ambiguity(self):
        gid, ref = self.board()
        w = self.workspace()
        page = w.call("read_board", dict(ref, titles=["现场", "3"]))
        self.assertEqual([c["card_id"] for c in page["cards"]], ["0", "3", "11"])
        self.assertIsNone(page["next_start"])
        self.assertIn("error", w.call("change_workspace", a2.changes(self.card(gid, 1))))
        self.assertEqual(w.call("read_board", dict(ref, titles=["未出现"]))["cards"], [])

    def test_edit_read_undo_read_within_a_single_request(self):
        nid = repo.create_standalone_note("原文")["id"]
        w = self.workspace()
        args = {"note_id": nid}
        self.assertEqual(w.call("read_note", args)["text"], "原文")
        op = dict(op="patch_note", field="content", note_id=nid, old="", new="补录")
        result = w.call("change_workspace", a2.changes(op))
        self.assertEqual(w.call("read_note", args)["text"], "原文补录")
        w.call("list_operations", {})
        w.call("undo_changes", {"instruction": "执行", "receipt_id": result["receipt_id"]})
        self.assertEqual(w.call("read_note", args)["text"], "原文")

    def test_same_name_move_by_observed_membership_with_cards(self):
        gid, ref = self.board()
        src, dst = [repo.create_space(name)["id"] for name in ("甲", "乙")]
        nid = repo.create_standalone_note("一", title="同名", space_id=src)["id"]
        other = repo.create_standalone_note("二", title="同名", space_id=dst)["id"]
        w = self.workspace()
        self.assertEqual(w.call("read_note", {"note_id": nid})["spaces"], [{"space_id": src, "name": "甲"}])
        w.call("find_spaces", {"query": "乙"})
        w.call("read_board", dict(ref, titles=["现场"]))
        move = dict(op="remove_member", kind="note", space_id=src, item_id=nid)
        result = w.call("change_workspace", a2.changes(move, dict(move, op="add_member", space_id=dst),
                                                      self.card(gid, 0), self.card(gid, 11)))
        members = lambda: {(r["space_id"], r["item_id"]) for r in self.rows("SELECT * FROM space_items")}
        self.assertEqual(members(), {(dst, nid), (dst, other)})
        action_history.undo(result["receipt_id"], "a2", confirmed=True)
        self.assertEqual(members(), {(src, nid), (dst, other)})

    def test_concurrent_membership_replacement_does_not_grant_removal(self):
        sid = repo.create_space("专题")["id"]
        nid = repo.create_standalone_note("一", space_id=sid)["id"]
        w = self.workspace()
        w.call("read_note", {"note_id": nid})
        with agent_runtime.database.write_transaction() as conn:
            conn.execute("UPDATE space_items SET added_at='replacement'")
        op = dict(op="remove_member", kind="note", space_id=sid, item_id=nid)
        result = w.call("change_workspace", a2.changes(a2.NOTE, op))
        self.assertIn("error", result)
        self.assertEqual(len(repo.list_standalone_notes()), 1)

    def test_equivalent_read_across_turns_one_execution_and_one_excerpt(self):
        v = self.document()
        model = a2.fake(("read_source", {}), ("find_spaces", {}),
                        ("read_source", {"source_version_id": v["id"], "length": 2400, "start": 0}))
        with patch.object(Library, "_source", autospec=True, side_effect=Library._source) as read:
            out = self.run_agent(model, source_version_ids=[v["id"]])
            self.assertEqual(read.call_count, 1)
        self.assertEqual(len(out["sources"]), 1)
        replies = [m for m in model.requests[-1] if m.type == "tool"]
        self.assertEqual([m.tool_call_id for m in replies], ["0", "1", "2"])
        self.assertEqual(sum("甲乙丙丁" in m.content for m in replies), 1)
        self.assertEqual(json.loads(replies[-1].content)["citation"], 1)

    def test_default_equivalence_does_not_turn_bad_parameters_into_valid_reads(self):
        v = self.document()
        model = a2.fake(("read_source", {}), ("read_source", {"start": False}),
                        ("read_source", {"start": 1}))
        out = self.run_agent(model, source_version_ids=[v["id"]])
        replies = [json.loads(m.content) for m in model.requests[-1] if m.type == "tool"]
        self.assertIn("error", replies[1])
        self.assertEqual(replies[-1]["text"], "乙丙丁")
        self.assertEqual(len(out["sources"]), 2)

    def test_cross_window_change_between_tool_turns_disables_reuse(self):
        sid = repo.create_space("旧")["id"]
        class Changed(a1.Script):
            async def astream(self, messages):
                if len(self.requests) == 1:
                    repo.create_space("新")
                async for item in super().astream(messages):
                    yield item
        model = Changed([a1.call("find_spaces", {}, "a")], [a1.call("find_spaces", {}, "b")],
                        [a1.chunk("好", "stop")])
        self.run_agent(model)
        items = json.loads(model.requests[-1][-1].content)["items"]
        self.assertIn(sid, {x["space_id"] for x in items})
        self.assertEqual({x["name"] for x in items}, {"新", "旧"})

    def test_no_dangling_reference_after_budget_eviction(self):
        v = self.document()
        model = a2.fake(("read_source", {}), ("find_spaces", {}), ("read_source", {}))
        with patch.object(agent_runtime, "check_messages", side_effect=[10, 10, 10, BudgetExceeded(), 10]):
            self.run_agent(model, source_version_ids=[v["id"]])
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "甲乙丙丁")

    def test_quote_full_complex_instruction_without_relaxing_provenance(self):
        goal = "只要创建以下笔记：" + "正文" * 100
        valid = a2.changes(a2.NOTE, instruction=goal)
        model = a2.fake(("change_workspace", valid))
        self.ask(model, question=goal, thread_id="long", agent_task_id="long")
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        denied = a2.fake(("change_workspace", dict(valid, instruction=goal + "越权")))
        self.assertFalse(self.ask(denied, question=goal, thread_id="long", agent_task_id="bad")["agent_receipts"])
        self.assertEqual(len(repo.list_standalone_notes()), 1)

    def test_unchanged_observations_remain_usable_after_an_unrelated_commit(self):
        w = self.workspace()
        nid = repo.create_standalone_note("原文")["id"]
        w.call("read_note", {"note_id": nid})
        w.call("change_workspace", a2.changes(a2.SPACE))
        op = dict(op="patch_note", field="content", note_id=nid, old="原文", new="更新")
        self.assertEqual(w.call("change_workspace", a2.changes(op))["status"], "committed")

    def test_after_commit_the_model_can_check_its_work_without_a_stale_hit(self):
        nid = repo.create_standalone_note("原文")["id"]
        op = dict(op="patch_note", field="content", note_id=nid, old="", new="已更新")
        read = ("read_note", {"note_id": nid})
        model = a2.fake(read, read, ("change_workspace", a2.changes(op)), read)
        out = self.run_agent(model)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "原文已更新")
        self.assertEqual(len(out["agent_receipts"]), 1)
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 3)

    def test_same_batch_defaults_collapse_but_page_boundaries_do_not(self):
        v = self.document()
        model = a1.Script([a1.chunk(reason="tool_calls", tool_call_chunks=[
            a1.fragment("read_source", "{}", "one", 0),
            a1.fragment("read_source", '{"start":0,"length":2400}', "two", 1),
            a1.fragment("read_source", '{"start":2}', "three", 2)])], [a1.chunk("好", "stop")])
        out = self.run_agent(model, source_version_ids=[v["id"]])
        self.assertEqual(len(out["sources"]), 2)
        self.assertEqual(json.loads(model.requests[-1][-2].content), {"same_result_as": "one"})
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "丙丁")

    def test_later_failed_group_cannot_be_reported_as_full_success(self):
        op = dict(op="patch_note", field="title", note_id="unknown", old="旧", new="新")
        model = a2.fake(("change_workspace", a2.changes(a2.SPACE)), ("change_workspace", a2.changes(op)))
        shown = []
        out = self.run_agent(model, on_token=shown.append, on_reset=shown.clear)
        self.assertNotIn("已完成", out["answer"])
        self.assertIn("未提交", out["answer"])
        self.assertIn("新建专题", out["answer"])
        self.assertEqual("".join(shown), out["answer"])
        self.assertEqual(len(out["agent_receipts"]), 1)

    def test_board_filter_accepts_editable_titles_and_normalizes_set_order(self):
        gid, ref = self.board()
        title = "卡片" * 100
        repo.upsert_board_overlay(gid, {"pinnedNotes": [dict(id="c", title=title, body="乙")]})
        model = a2.fake(("read_board", dict(ref, titles=[title, "乙", title])),
                        ("read_board", dict(ref, titles=["乙", title])))
        out = self.run_agent(model)
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 1)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["cards"][0]["card_id"], "c")

    def test_empty_or_incomplete_memberships_never_claim_complete_coverage(self):
        nid = repo.create_standalone_note("正文")["id"]
        w = self.workspace()
        self.assertEqual(w.call("read_note", {"note_id": nid})["spaces"], [])
        for i in range(13):
            sid = repo.create_space(str(i), space_id=f"spc_{i:02}")["id"]
            repo.replace_space_items(sid, [{"item_type": "note", "item_id": nid}])
        note = w.call("read_note", {"note_id": nid})
        self.assertTrue(note["spaces_incomplete"])
        self.assertEqual(len(note["spaces"]), 12)
        self.assertNotIn(sid, w.spaces)

    def test_no_cache_for_failed_tools_or_related_but_unequal_queries(self):
        first = repo.create_space("现场")["id"]
        second = repo.create_space("新建")["id"]
        invalid = ("find_spaces", {"cursor": "invalid"})
        model = a2.fake(invalid, invalid, ("find_spaces", {"query": "现场"}), ("find_spaces", {"query": "新建"}))
        out = self.run_agent(model)
        events = out["retrieval_diagnostics"]["tool_events"]
        self.assertEqual([e["ok"] for e in events], [False, False, True, True])
        pages = [json.loads(m.content) for m in model.requests[-1] if m.type == "tool"]
        self.assertEqual([p["items"][0]["space_id"] for p in pages[-2:]], [first, second])

    def test_lazy_snapshot_precedes_version_watch(self):
        v = self.document()
        ref = dict(source_version_id=v["id"])
        model = a2.fake(("read_source", ref), ("read_source", dict(ref, start=0, length=2400)))
        out = self.run_agent(model)
        self.assertTrue(out["source_scope_id"])
        self.assertEqual(len(out["sources"]), 1)
        self.assertEqual(len(out["retrieval_diagnostics"]["tool_events"]), 1)

    def test_external_note_update_can_restart_at_zero(self):
        nid = repo.create_standalone_note("原稿")["id"]

        class Changed(a1.Script):
            async def astream(self, messages):
                if len(self.requests) == 1:
                    repo.update_standalone_note(nid, content="另一窗口的新稿")
                async for item in super().astream(messages):
                    yield item

        model = Changed([a1.call("read_note", {"note_id": nid}, "a")],
                        [a1.call("read_note", {"note_id": nid, "start": 0}, "b")],
                        [a1.chunk("好", "stop")])
        self.run_agent(model)
        self.assertEqual(json.loads(model.requests[-1][-1].content)["text"], "另一窗口的新稿")

    def test_same_second_equal_length_edit_cannot_splice_pages_or_grant_a_write(self):
        w = self.workspace()
        with patch.object(repo, "_now", return_value="2026-12-29 12:00:00"):
            nid = repo.create_standalone_note("甲乙丙丁")["id"]
            args = dict(note_id=nid, length=2)
            self.assertEqual(w.call("read_note", args)["text"], "甲乙")
            repo.update_standalone_note(nid, content="戊己庚辛")
        self.assertIn("error", w.call("read_note", dict(args, start=2)))
        edit = dict(op="patch_note", field="content", note_id=nid, old="", new="！")
        self.assertIn("error", w.call("change_workspace", a2.changes(edit)))
        self.assertEqual(w.call("read_note", args)["text"], "戊己")
        self.assertEqual(w.call("read_note", dict(args, start=2))["text"], "庚辛")
        self.assertEqual(w.call("change_workspace", a2.changes(edit))["status"], "committed")
