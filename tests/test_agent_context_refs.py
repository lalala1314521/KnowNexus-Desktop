"""Isolated contract tests for A4-G multi-object references in agent_context."""
from __future__ import annotations

import json
import tempfile
import unittest
import uuid
from contextlib import closing, contextmanager
from pathlib import Path
from unittest.mock import patch

from app.config import config
from app.memory import database
from app.memory.repos import source_repo, workspace_repo as repo
from app.services import action_history, agent_context
from app.services.agent_runs import Task
from app.services.agent_workspace import Workspace

_MARKER = "\n历史定位（编辑前重读）"


def _changes(*ops, instruction="执行"):
    return {"instruction": instruction, "changes": list(ops)}


def _turn(question, answer, agent=None):
    item = {"question": question, "answer": answer}
    if agent is not None:
        item["agent"] = agent
    return item


def _extract_refs(message):
    if _MARKER not in message.content:
        return None
    return json.loads(message.content.split(_MARKER, 1)[1])


class AgentContextRefsTests(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(tmp) / "library.db")))
        database.reset_init_cache()
        database.init_db()

    def tearDown(self):
        database.reset_init_cache()

    def document(self, name, body):
        source = source_repo.get_or_create_source(canonical_key=name, title=name, source_type="text")
        version = source_repo.create_version(
            source_id=source["id"],
            content_hash=body,
            parsed_content=body,
            parse_status="ready",
        )
        with closing(database.get_connection()) as conn:
            conn.execute(
                "UPDATE source_documents SET current_version_id=? WHERE id=?",
                (version["id"], source["id"]),
            )
            conn.commit()
        return version

    @contextmanager
    def task(self, thread="a4g", instruction="执行"):
        task = Task(
            uuid.uuid4().hex,
            uuid.uuid4().hex,
            thread,
            instruction,
            [],
            None,
            lambda: None,
            database.storage_identity(),
        )
        with task.session():
            yield task

    @contextmanager
    def workspace(self, thread="a4g", instruction="执行"):
        with self.task(thread=thread, instruction=instruction) as task:
            yield Workspace(
                task=task,
                enabled=True,
                ids=None,
                scope_id=None,
                workspace=True,
                web=False,
            )

    def render_history(self, turns, thread="a4g"):
        with self.task(thread=thread) as task:
            return agent_context.history_messages(task, turns)

    def test_large_batch_keeps_bounded_addresses_and_marks_incomplete(self):
        with self.workspace() as w:
            ops = [dict(op="create_space", name="批量专题")]
            for i in range(7):
                ops.append(dict(op="create_note", title=f"笔记{i + 1}", content=f"正文{i + 1}"))
            for i in range(7):
                ops.append(dict(op="add_member", space_id="@1", kind="note", item_id=f"@{i + 2}"))
            commit = w.call("change_workspace", _changes(*ops))
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            sid = commit["objects"]["@1"]["space_id"]
            note_ids = [commit["objects"][f"@{i + 2}"]["note_id"] for i in range(7)]
            cp = agent_context.checkpoint(w)

        msgs = self.render_history([_turn("批量创建", "已提交", cp)])
        refs = _extract_refs(msgs[0])
        self.assertIsNotNone(refs)
        entry = refs[rid]
        self.assertIsInstance(entry, dict)
        self.assertTrue(entry.get("不完整"))
        self.assertEqual(entry.get("共"), 7)
        objects = entry.get("对象")
        self.assertIsInstance(objects, list)
        self.assertEqual(len(objects), 6)
        self.assertEqual(objects, [{"note_id": nid, "space_id": sid} for nid in note_ids[:6]])
        self.assertNotIn(note_ids[6], msgs[0].content)
        self.assertNotIn("正文", msgs[0].content)

        # Retained pointers still never authorize writes in a subsequent turn.
        with self.workspace() as next_w:
            denied = next_w.call(
                "change_workspace",
                _changes(dict(op="patch_note", note_id=note_ids[0], field="content", old="", new="越权")),
            )
            self.assertEqual(denied["status"], "not_applied")
        self.assertEqual(repo.get_standalone_note(note_ids[0])["content"], "正文1")

    def test_redundant_subsets_merge_within_limit_without_truncation(self):
        with self.workspace() as w:
            # 13 raw effects (1 create_space + 6 create_note + 6 add_member) collapse to 6 addresses.
            ops = [dict(op="create_space", name="六条专题")]
            for i in range(6):
                ops.append(dict(op="create_note", title=f"条目{i + 1}", content=f"内容{i + 1}"))
            for i in range(6):
                ops.append(dict(op="add_member", space_id="@1", kind="note", item_id=f"@{i + 2}"))
            commit = w.call("change_workspace", _changes(*ops))
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            sid = commit["objects"]["@1"]["space_id"]
            note_ids = [commit["objects"][f"@{i + 2}"]["note_id"] for i in range(6)]
            cp = agent_context.checkpoint(w)

        msgs = self.render_history([_turn("建六条", "已建", cp)])
        refs = _extract_refs(msgs[0])
        self.assertEqual(refs[rid], [{"note_id": nid, "space_id": sid} for nid in note_ids])
        self.assertNotIn("不完整", refs)

    def test_composite_multi_object_batch_preserves_associations_without_cross_binding(self):
        v1 = self.document("资料甲", "甲正文内容")
        v2 = self.document("资料乙", "乙正文内容")
        g1 = "source-board:" + v1["source_id"]
        g2 = "source-board:" + v2["source_id"]

        with self.workspace() as w:
            self.assertEqual(w.call("read_board", {"source_version_id": v1["id"]})["graph_id"], g1)
            self.assertEqual(w.call("read_board", {"source_version_id": v2["id"]})["graph_id"], g2)

            commit = w.call(
                "change_workspace",
                _changes(
                    dict(op="create_note", title="甲笔记", content="甲笔记正文", source_version_ids=[v1["id"]]),
                    dict(op="create_note", title="乙笔记", content="乙笔记正文", source_version_ids=[v2["id"]]),
                    dict(op="create_space", name="专题甲"),
                    dict(op="create_space", name="专题乙"),
                    dict(op="add_member", space_id="@3", kind="note", item_id="@1"),
                    dict(op="add_member", space_id="@3", kind="source", item_id=v2["source_id"]),
                    dict(op="add_member", space_id="@4", kind="note", item_id="@2"),
                    dict(op="add_card", graph_id=g1, title="甲卡", body="甲卡正文"),
                    dict(op="add_card", graph_id=g2, title="乙卡", body="乙卡正文"),
                ),
            )
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            n1 = commit["objects"]["@1"]["note_id"]
            n2 = commit["objects"]["@2"]["note_id"]
            s1 = commit["objects"]["@3"]["space_id"]
            s2 = commit["objects"]["@4"]["space_id"]
            c1 = commit["objects"]["@8"]["card_id"]
            c2 = commit["objects"]["@9"]["card_id"]
            cp = agent_context.checkpoint(w)

        msgs = self.render_history([_turn("复合整理", "完成", cp)])
        refs = _extract_refs(msgs[0])
        entry = refs[rid]
        self.assertIsInstance(entry, dict)
        self.assertTrue(entry["不完整"])
        self.assertEqual(entry["共"], 7)
        objects = entry["对象"]
        self.assertEqual(len(objects), 6)

        expected_all = [
            {"note_id": n1, "source_version_id": v1["id"]},
            {"note_id": n2, "source_version_id": v2["id"]},
            {"note_id": n1, "space_id": s1},
            {"note_id": n2, "space_id": s2},
            {"space_id": s1, "source_version_id": v2["id"]},
            {"source_version_id": v1["id"], "graph_id": g1, "card_id": c1},
            {"source_version_id": v2["id"], "graph_id": g2, "card_id": c2},
        ]
        self.assertEqual(objects, expected_all[:6])

        # Verify zero cross-binding across notes, spaces, boards, cards, and sources.
        for addr in objects:
            if "card_id" in addr:
                self.assertNotIn("note_id", addr)
                self.assertNotIn("space_id", addr)
                if addr["card_id"] == c1:
                    self.assertEqual(addr["graph_id"], g1)
                    self.assertEqual(addr["source_version_id"], v1["id"])
            if addr.get("note_id") == n1:
                self.assertNotEqual(addr.get("source_version_id"), v2["id"])
                self.assertNotEqual(addr.get("space_id"), s2)
            if addr.get("note_id") == n2:
                self.assertNotEqual(addr.get("source_version_id"), v1["id"])
                self.assertNotEqual(addr.get("space_id"), s1)

    def test_early_created_space_subsumed_by_later_member_survives_truncation(self):
        v1 = self.document("画布资料", "画布正文")
        g1 = "source-board:" + v1["source_id"]
        with self.workspace() as w:
            self.assertEqual(w.call("read_board", {"source_version_id": v1["id"]})["graph_id"], g1)

            ops = [dict(op="create_space", name="先建专题")]
            for i in range(6):
                ops.append(dict(op="add_card", graph_id=g1, title=f"卡{i + 1}", body=f"卡正文{i + 1}"))
            ops.append(dict(op="create_note", title="末尾笔记", content="末尾正文"))
            ops.append(dict(op="add_member", space_id="@1", kind="note", item_id="@8"))
            commit = w.call("change_workspace", _changes(*ops))
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            sid = commit["objects"]["@1"]["space_id"]
            nid = commit["objects"]["@8"]["note_id"]
            cp = agent_context.checkpoint(w)

        msgs = self.render_history([_turn("混建", "完成", cp)])
        entry = _extract_refs(msgs[0])[rid]
        self.assertIsInstance(entry, dict)
        self.assertTrue(entry["不完整"])
        self.assertEqual(entry["共"], 7)
        self.assertEqual(entry["对象"][0], {"note_id": nid, "space_id": sid})
        self.assertEqual(len(entry["对象"]), 6)

    def test_checkpoint_merges_redundant_reads_and_keeps_most_recent(self):
        docs = [self.document(f"文档{i}", f"正文{i}") for i in range(5)]
        with self.workspace() as w:
            for doc in docs:
                self.assertNotIn("error", w.call("read_source", {"source_version_id": doc["id"]}))
                self.assertNotIn("error", w.call("read_board", {"source_version_id": doc["id"]}))
            cp = agent_context.checkpoint(w)
        self.assertFalse(cp["partial"])
        self.assertEqual(
            cp["reads"],
            [{"source_version_id": d["id"], "graph_id": "source-board:" + d["source_id"]} for d in docs],
        )

        # Reading V0 early, then 5 notes, then V0's board must retain V0's board in the 5 most recent reads.
        notes = [repo.create_standalone_note(f"正文{i}", title=f"笔记{i}")["id"] for i in range(5)]
        with self.workspace() as w2:
            self.assertNotIn("error", w2.call("read_source", {"source_version_id": docs[0]["id"]}))
            for nid in notes:
                self.assertNotIn("error", w2.call("read_note", {"note_id": nid}))
            self.assertNotIn("error", w2.call("read_board", {"source_version_id": docs[0]["id"]}))
            cp2 = agent_context.checkpoint(w2)
        self.assertTrue(cp2["partial"])
        self.assertEqual(len(cp2["reads"]), 5)
        self.assertEqual(
            cp2["reads"][-1],
            {"source_version_id": docs[0]["id"], "graph_id": "source-board:" + docs[0]["source_id"]},
        )

        # Reverse order within one turn: reading board first, then 5 notes, then re-reading source refreshes recency.
        with self.workspace() as w3:
            self.assertNotIn("error", w3.call("read_board", {"source_version_id": docs[0]["id"]}))
            for nid in notes:
                self.assertNotIn("error", w3.call("read_note", {"note_id": nid}))
            self.assertNotIn("error", w3.call("read_source", {"source_version_id": docs[0]["id"]}))
            cp3 = agent_context.checkpoint(w3)
        self.assertTrue(cp3["partial"])
        self.assertEqual(len(cp3["reads"]), 5)
        self.assertEqual(
            cp3["reads"][-1],
            {"source_version_id": docs[0]["id"], "graph_id": "source-board:" + docs[0]["source_id"]},
        )

    def test_multi_turn_deduplicates_repeated_readonly_refs_and_keeps_turn_ownership(self):
        n1 = repo.create_standalone_note("正文1", title="甲")["id"]
        n2 = repo.create_standalone_note("正文2", title="乙")["id"]
        v1 = self.document("资料1", "资料正文1")
        g1 = "source-board:" + v1["source_id"]

        with self.workspace() as w1:
            w1.call("read_note", {"note_id": n1})
            w1.call("read_note", {"note_id": n2})
            w1.call("read_source", {"source_version_id": v1["id"]})
            cp1 = agent_context.checkpoint(w1)

        with self.workspace() as w2:
            w2.call("read_note", {"note_id": n1})
            cp2 = agent_context.checkpoint(w2)

        with self.workspace() as w3:
            w3.call("read_note", {"note_id": n1})
            w3.call("read_board", {"source_version_id": v1["id"]})
            cp3 = agent_context.checkpoint(w3)

        turns = [
            _turn("第一轮", "答1", cp1),
            _turn("第二轮", "答2", cp2),
            _turn("第三轮", "答3", cp3),
        ]
        msgs = self.render_history(turns)
        self.assertEqual(_extract_refs(msgs[0]), {"曾查阅": [{"note_id": n2}]})
        self.assertIsNone(_extract_refs(msgs[1]))
        self.assertEqual(
            _extract_refs(msgs[2]),
            {"曾查阅": [{"note_id": n1}, {"source_version_id": v1["id"], "graph_id": g1}]},
        )

        # Reverse order: newer source-only read must NOT drop older board locator carrying graph_id.
        with self.workspace() as w_board:
            w_board.call("read_board", {"source_version_id": v1["id"]})
            cp_board = agent_context.checkpoint(w_board)
        with self.workspace() as w_source:
            w_source.call("read_source", {"source_version_id": v1["id"]})
            cp_source = agent_context.checkpoint(w_source)
        rev_msgs = self.render_history(
            [
                _turn("先看白板", "答A", cp_board),
                _turn("再看原文", "答B", cp_source),
            ]
        )
        self.assertEqual(
            _extract_refs(rev_msgs[0]),
            {"曾查阅": [{"source_version_id": v1["id"], "graph_id": g1}]},
        )
        self.assertEqual(_extract_refs(rev_msgs[1]), {"曾查阅": [{"source_version_id": v1["id"]}]})

    def test_write_turn_followed_by_repeated_reads_keeps_receipt_and_latest_read(self):
        with self.workspace() as w1:
            commit = w1.call(
                "change_workspace",
                _changes(
                    dict(op="create_note", title="甲", content="甲正文"),
                    dict(op="create_note", title="乙", content="乙正文"),
                ),
            )
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            n1 = commit["objects"]["@1"]["note_id"]
            n2 = commit["objects"]["@2"]["note_id"]
            cp1 = agent_context.checkpoint(w1)

        with self.workspace() as w2:
            w2.call("read_note", {"note_id": n1})
            cp2 = agent_context.checkpoint(w2)

        with self.workspace() as w3:
            w3.call("read_note", {"note_id": n1})
            cp3 = agent_context.checkpoint(w3)

        msgs = self.render_history(
            [
                _turn("建两条", "已建", cp1),
                _turn("看第一条", "已看", cp2),
                _turn("再看第一条", "再看", cp3),
            ]
        )
        self.assertEqual(_extract_refs(msgs[0]), {rid: [{"note_id": n1}, {"note_id": n2}]})
        self.assertIsNone(_extract_refs(msgs[1]))
        self.assertEqual(_extract_refs(msgs[2]), {"曾查阅": [{"note_id": n1}]})

    def test_active_receipt_suppresses_older_read_and_undo_restores_valid_read(self):
        n1 = repo.create_standalone_note("原稿一", title="甲")["id"]
        n2 = repo.create_standalone_note("原稿二", title="乙")["id"]

        with self.workspace() as w1:
            w1.call("read_note", {"note_id": n1})
            w1.call("read_note", {"note_id": n2})
            cp1 = agent_context.checkpoint(w1)

        with self.workspace() as w2:
            w2.call("read_note", {"note_id": n1})
            commit = w2.call(
                "change_workspace",
                _changes(dict(op="patch_note", note_id=n1, field="content", old="原稿一", new="新稿一")),
            )
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            cp2 = agent_context.checkpoint(w2)

        turns = [
            _turn("先读两条", "读完", cp1),
            _turn("改第一条", "已改", cp2),
        ]
        before_undo = self.render_history(turns)
        self.assertEqual(_extract_refs(before_undo[0]), {"曾查阅": [{"note_id": n2}]})
        self.assertEqual(_extract_refs(before_undo[1]), {rid: [{"note_id": n1}]})

        action_history.undo(rid, "a4g", confirmed=True)
        after_undo = self.render_history(turns)
        self.assertEqual(_extract_refs(after_undo[0]), {"曾查阅": [{"note_id": n1}, {"note_id": n2}]})
        self.assertEqual(_extract_refs(after_undo[1]), {rid: "已撤销或失效"})
        self.assertNotIn(n1, after_undo[1].content)

    def test_truncated_receipt_does_not_suppress_earlier_read_of_omitted_object(self):
        notes = [repo.create_standalone_note(f"初稿{i}", title=f"标题{i}")["id"] for i in range(7)]

        with self.workspace() as w1:
            w1.call("read_note", {"note_id": notes[0]})
            w1.call("read_note", {"note_id": notes[6]})
            cp1 = agent_context.checkpoint(w1)

        with self.workspace() as w2:
            for nid in notes:
                w2.call("read_note", {"note_id": nid})
            commit = w2.call(
                "change_workspace",
                _changes(
                    *[
                        dict(op="patch_note", note_id=nid, field="content", old=f"初稿{i}", new=f"终稿{i}")
                        for i, nid in enumerate(notes)
                    ]
                ),
            )
            self.assertEqual(commit["status"], "committed")
            rid = commit["receipt_id"]
            cp2 = agent_context.checkpoint(w2)

        turns = [
            _turn("先看首尾", "已看", cp1),
            _turn("批量修改", "已改", cp2),
        ]
        msgs = self.render_history(turns)
        self.assertEqual(_extract_refs(msgs[0]), {"曾查阅": [{"note_id": notes[6]}]})
        self.assertEqual(
            _extract_refs(msgs[1]),
            {rid: {"对象": [{"note_id": nid} for nid in notes[:6]], "共": 7, "不完整": True}},
        )

    def test_invalid_format_version_three_turn_limit_session_boundary_and_no_leak(self):
        n1 = repo.create_standalone_note("绝密正文_NEVER_LEAK", title="绝密标题_NEVER_LEAK")["id"]
        n2 = repo.create_standalone_note("第二条", title="二")["id"]
        n3 = repo.create_standalone_note("第三条", title="三")["id"]

        # 4 turns: Turn 1 falls outside the 3-turn limit, Turn 2 is deduped by Turn 4.
        turns_4 = []
        for q, nid in [("轮1", n1), ("轮2", n2), ("轮3", n3), ("轮4", n2)]:
            with self.workspace() as w:
                w.call("read_note", {"note_id": nid})
                turns_4.append(_turn(q, "好", agent_context.checkpoint(w)))
        msgs_4 = self.render_history(turns_4)
        self.assertIsNone(_extract_refs(msgs_4[0]))
        self.assertIsNone(_extract_refs(msgs_4[1]))
        self.assertEqual(_extract_refs(msgs_4[2]), {"曾查阅": [{"note_id": n3}]})
        self.assertEqual(_extract_refs(msgs_4[3]), {"曾查阅": [{"note_id": n2}]})

        # Receipt created on thread "other" is unavailable in thread "a4g" and never leaks IDs.
        with self.workspace(thread="other") as w_other:
            w_other.call("read_note", {"note_id": n1})
            other_commit = w_other.call(
                "change_workspace",
                _changes(
                    dict(
                        op="patch_note",
                        note_id=n1,
                        field="content",
                        old="绝密正文_NEVER_LEAK",
                        new="替换后正文_NEVER_LEAK",
                    )
                ),
            )
            other_rid = other_commit["receipt_id"]

        with self.workspace(thread="a4g") as w_read:
            w_read.call("read_note", {"note_id": n1})
            cp_read = agent_context.checkpoint(w_read)
        cross_msgs = self.render_history(
            [
                _turn("本会话先读", "好", cp_read),
                _turn("跨会话回执", "好", {"receipts": [other_rid], "reads": [], "partial": False}),
            ],
            thread="a4g",
        )
        self.assertEqual(_extract_refs(cross_msgs[0]), {"曾查阅": [{"note_id": n1}]})
        self.assertEqual(_extract_refs(cross_msgs[1]), {other_rid: "不可用"})

        # Non-v1 format_version invalidates the receipt and never leaks inverse patch fields.
        with closing(database.get_connection()) as conn:
            conn.execute("UPDATE agent_action_receipts SET format_version=2 WHERE id=?", (other_rid,))
            conn.commit()
        other_msgs = self.render_history(
            [
                _turn("旧读", "好", {"receipts": [], "reads": [{"note_id": n1}], "partial": False}),
                _turn("旧写", "好", {"receipts": [other_rid], "reads": [], "partial": False}),
            ],
            thread="other",
        )
        self.assertEqual(_extract_refs(other_msgs[0]), {"曾查阅": [{"note_id": n1}]})
        self.assertEqual(_extract_refs(other_msgs[1]), {other_rid: "已撤销或失效"})
        for m in (*msgs_4, *cross_msgs, *other_msgs):
            for secret in ("绝密正文_NEVER_LEAK", "绝密标题_NEVER_LEAK", "替换后正文_NEVER_LEAK", "removed", "item_hash"):
                self.assertNotIn(secret, m.content)


if __name__ == "__main__":
    unittest.main()
