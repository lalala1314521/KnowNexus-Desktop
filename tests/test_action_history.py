"""跨对象确认、执行日志及条件撤销，使用真实 HTTP 契约和临时数据库。"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from unittest.mock import patch

from app.memory.database import get_connection, init_db, workspace_fts_available
from app.memory.repos import workspace_repo as repo
from app.services import action_history, action_proposals
from tests.test_action_proposals import ANNOTATION, BASE, BOARD, NOTE, ProposalFixture


BUNDLE = dict(BOARD, action="organize_answer", title="随记标题", content="回答正文", space_id="s")
UNDO = {"thread_id": "thread-1", "confirmed": True}


class HistoryTests(ProposalFixture):
    def setUp(self):
        super().setUp()
        self.sql("INSERT INTO spaces(id,name) VALUES('s','专题一')")

    def sql(self, query, params=()):
        with closing(get_connection()) as conn:
            rows = conn.execute(query, params).fetchall()
            conn.commit()
            return [tuple(row) for row in rows]

    def history(self, thread="thread-1"):
        response = self.client.get(BASE + "/history", params={"thread_id": thread})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]

    def execute(self, intent=BUNDLE):
        path, ticket, _ = self.preview(intent)
        return self.post(path + "/confirm", dict(ticket, confirmed=True))

    def undo(self, operation, status=200, body=UNDO):
        return self.post("/" + operation["id"] + "/undo", body, status)

    def check_empty(self):
        self.assertEqual(repo.list_standalone_notes(), [])
        self.assertEqual(repo.list_board_overlays(), {})
        self.assertEqual(self.sql("SELECT * FROM space_items"), [])
        self.assertEqual(self.history(), [])
        with closing(get_connection()) as conn:
            if workspace_fts_available(conn):
                self.assertEqual(conn.execute("SELECT count(*) FROM workspace_search_fts").fetchone()[0], 0)

    def test_removing_center_card_does_not_release_active_receipt(self):
        board = self.execute(BOARD)["record"]["payload"]
        board["pinnedNotes"].pop(0)
        board["customEdges"].clear()
        repo.upsert_board_overlay("g", board)
        init_db()
        path, ticket, _ = self.preview(dict(BOARD, expected_version=2))
        self.post(path + "/confirm", dict(ticket, confirmed=True), 409)
        self.assertEqual(repo.get_board_overlay("g")["payload"], board)
        self.assertEqual(len(self.history()), 1)

    def test_workspace_snapshot_cannot_mix_revisions_across_confirm_and_undo(self):
        read_spaces = repo.list_spaces
        operations = []

        def read_then_change(**kwargs):
            spaces = read_spaces(**kwargs)
            if operations:
                self.undo(operations[0])
            else:
                operations.append(self.execute()["operation"])
            return spaces

        before = repo.get_workspace_snapshot()
        with patch.object(repo, "list_spaces", side_effect=read_then_change):
            self.assertEqual(repo.get_workspace_snapshot(), before)
        committed = repo.get_workspace_snapshot()
        self.assertTrue(committed["standalone_notes"])
        self.assertTrue(committed["board_overlays"]["g"]["payload"]["pinnedNotes"])
        with patch.object(repo, "list_spaces", side_effect=read_then_change):
            self.assertEqual(repo.get_workspace_snapshot(), committed)
        self.assertFalse(repo.get_workspace_snapshot()["standalone_notes"])

    def test_preview_freezes_destination_and_cancel_never_writes(self):
        path, ticket, preview = self.preview(BUNDLE)
        self.assertIn("专题一", preview["destination"])
        self.assertIn("回答正文", [c["content"] for c in preview["changes"]])
        self.post(path + "/cancel", ticket)
        self.post("/preview", dict(BUNDLE, space_id="absent"), 409)
        self.post("/preview", dict(BUNDLE, actions=[{"action": "delete_graph"}]), 422)
        self.post("/preview", dict(BUNDLE, note_id="existing"), 422)
        self.check_empty()

    def test_stale_space_blocks_all_writes(self):
        path, ticket, _ = self.preview(BUNDLE)
        self.sql("UPDATE spaces SET name='另一个名字'")
        self.post(path + "/confirm", dict(ticket, confirmed=True), 409)
        self.check_empty()

    def test_receipt_failure_rolls_back_note_fts_space_and_board(self):
        path, ticket, _ = self.preview(BUNDLE)
        real_record = action_history.record

        def interrupt(conn, *args):
            real_record(conn, *args)
            for table, n in (("standalone_notes", 1), ("space_items", 2), ("board_overlays", 1),
                             ("ai_action_receipts", 1)):
                self.assertEqual(conn.execute(f"SELECT count(*) FROM {table}").fetchone()[0], n)
            if workspace_fts_available(conn):
                self.assertEqual(conn.execute("SELECT count(*) FROM workspace_search_fts").fetchone()[0], 1)
            raise RuntimeError("commit interrupted")

        with patch.object(action_history, "record", side_effect=interrupt):
            with self.assertRaisesRegex(RuntimeError, "interrupted"):
                action_proposals.confirm(path[1:], **ticket, confirmed=True)
        self.post(path + "/confirm", dict(ticket, confirmed=True), 409)
        self.check_empty()

    def test_durable_history_and_undo_after_reopening(self):
        result = self.execute()
        op = result["operation"]
        self.assertEqual(result["record"]["space"]["source_ids"], ["doc"])
        self.assertEqual(op["note_id"], result["record"]["note"]["id"])
        self.assertEqual(result["record"]["note"]["source_id"], "doc")
        self.assertNotIn("回答正文", self.sql("SELECT effects_json FROM ai_action_receipts")[0][0])
        action_proposals._pending.clear()
        init_db()
        self.assertEqual(self.history(), [op])
        self.assertEqual(self.history("other"), [])
        self.undo(op, 409, dict(UNDO, thread_id="other"))
        self.undo(op, 409, dict(UNDO, confirmed=False))
        self.undo(op, 422, dict(UNDO, confirmed=1))
        self.undo(op, 422, dict(UNDO, graph_id="g"))
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        out = self.undo(op)
        self.assertIsNotNone(out["operation"]["undone_at"])
        self.assertEqual(out["board"]["version"], 2)
        self.assertFalse(out["board"]["payload"]["pinnedNotes"])
        self.assertFalse(out["board"]["payload"]["customEdges"])
        self.assertEqual(self.sql("SELECT * FROM space_items"), [])
        self.assertEqual(repo.list_standalone_notes(), [])
        self.assertEqual(len(repo.list_deleted_standalone_notes()), 1)
        self.undo(op, 409)
        self.assertEqual(self.history()[0], out["operation"])
        second = self.execute(dict(BUNDLE, expected_version=2))
        self.assertNotEqual(second["operation"]["note_id"], op["note_id"])
        self.undo(op, 409)
        self.assertEqual(len(repo.list_standalone_notes()), 1)

    def test_later_organization_depends_on_first_space_membership(self):
        first = self.execute()["operation"]
        second = self.execute(dict(BUNDLE, turn_id="turn-2", expected_version=1))["operation"]
        self.undo(first, 409)
        self.assertEqual(len(repo.list_standalone_notes()), 2)
        self.assertEqual(len(self.sql("SELECT * FROM space_items")), 3)
        self.assertEqual(self.undo(second)["space"]["source_ids"], ["doc"])
        self.assertEqual(self.undo(first)["space"]["source_ids"], [])
        self.assertIsNone(repo.update_standalone_note(first["note_id"], content="迟到的编辑"))
        self.assertEqual(repo.list_standalone_notes(), [])

    def test_unrelated_edits_and_existing_membership_survive(self):
        self.sql("INSERT INTO space_items(space_id,item_type,item_id) VALUES('s','source','doc')")
        result = self.execute()
        board = result["record"]["board"]["payload"]
        mine = {"id": "pnote-user", "title": "手写卡片"}
        board["pinnedNotes"].append(mine)
        board["pinnedNotes"][0]["sourceAnchor"].update(page=None, charStart=None, charEnd=None)
        board["canvasBg"] = "paper"
        repo.upsert_board_overlay("g", board, expected_version=1)
        self.sql("UPDATE spaces SET name='用户改名'")
        other = repo.create_standalone_note("用户笔记", space_id="s")
        out = self.undo(result["operation"])
        self.assertEqual(out["board"]["version"], 3)
        self.assertEqual(out["board"]["payload"]["pinnedNotes"], [mine])
        self.assertEqual(out["board"]["payload"]["canvasBg"], "paper")
        self.assertEqual(self.sql("SELECT name FROM spaces"), [("用户改名",)])
        self.assertEqual({x[0] for x in self.sql("SELECT item_id FROM space_items")}, {"doc", other["id"]})

    def test_edited_card_or_new_edge_blocks_undo_without_partial_deletion(self):
        result = self.execute()
        op = result["operation"]
        board = result["record"]["board"]["payload"]
        board["pinnedNotes"][1]["x"] += 12
        repo.upsert_board_overlay("g", board)
        self.undo(op, 409)
        board["pinnedNotes"][1]["x"] -= 12
        board["customEdges"].append({"id": "manual", "from": board["pinnedNotes"][1]["id"], "to": "user"})
        repo.upsert_board_overlay("g", board)
        self.undo(op, 409)
        self.assertEqual(repo.get_board_overlay("g")["payload"], board)
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertEqual(len(self.sql("SELECT * FROM space_items")), 2)
        self.assertIsNone(self.history()[0]["undone_at"])
        with closing(get_connection()) as conn:
            if workspace_fts_available(conn):
                self.assertEqual(conn.execute("SELECT count(*) FROM workspace_search_fts").fetchone()[0], 1)

    def test_user_edit_to_note_or_new_link_blocks_whole_undo(self):
        op = self.execute()["operation"]
        self.sql("UPDATE standalone_notes SET content='编辑过的笔记'")
        self.undo(op, 409)
        self.sql("UPDATE standalone_notes SET content=?", (BUNDLE["content"],))
        self.sql("""INSERT INTO note_links(id,from_type,from_id,to_type,to_id)
                    VALUES('manual','note',?,'source','doc')""", (op["note_id"],))
        self.undo(op, 409)
        self.assertEqual(len(repo.list_standalone_notes()), 1)
        self.assertEqual(repo.get_board_overlay("g")["version"], 1)
        self.assertEqual(len(self.sql("SELECT * FROM space_items")), 2)

    def test_concurrent_confirmation_then_concurrent_undo(self):
        tickets = [self.preview(BUNDLE)[:2] for _ in range(2)]

        def confirm(pair):
            try:
                return action_proposals.confirm(pair[0][1:], **pair[1], confirmed=True)
            except action_history.ActionConflict:
                return None

        def attempt(key):
            try:
                return action_history.undo(key, **UNDO)
            except action_history.ActionConflict:
                return None

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sum(bool(x) for x in pool.map(confirm, tickets)), 1)
            key = self.history()[0]["id"]
            self.assertEqual(sum(bool(x) for x in pool.map(attempt, [key, key])), 1)
        self.assertEqual(len(self.history()), 1)
        self.assertEqual(repo.get_board_overlay("g")["version"], 2)

    def test_prior_single_action_routes_undo_and_repeat_with_fresh_ids(self):
        for action in (NOTE, ANNOTATION, BOARD):
            saved = self.execute(action)
            op = saved["operation"]
            self.undo(op)
            next_action = dict(action, expected_version=2) if action is BOARD else action
            again = self.execute(next_action)
            self.assertNotEqual(again["operation"]["id"], op["id"])
            self.assertEqual(again["action"], action["action"])
            self.undo(again["operation"])
        self.assertEqual(len(self.history()), 6)

    def test_annotation_with_new_metadata_is_protected(self):
        op = self.execute(ANNOTATION)["operation"]
        self.sql("INSERT INTO annotation_extensions(annotation_id,pinned) VALUES(?,1)", (op["annotation_id"],))
        self.undo(op, 409)
        self.assertEqual(self.sql("SELECT deleted_at FROM source_annotations"), [(None,)])
