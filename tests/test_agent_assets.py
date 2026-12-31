"""Real imports and SQLite transactions, no model, network or personal files."""
from contextlib import closing, ExitStack
import json
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from app.config import config
from app.memory import database
from app.memory.repos import workspace_repo
from app.services import action_history, agent_changes, board_images
from app.services.source_storage import persist_source
from app.tools.doc_parser import parse_document
from tests import test_agent_writes as writes
from tests.test_pdf_layout import document, line

MARKDOWN = """# 观测记录
表 2 种群
单位：只
|月份|个体数|
|---|---|
|春季|32|
|秋季|17|

注：不含幼体。
[原始数据](https://example.org/records)
[危险](javascript:alert)
![未保留](file:///no-access.png)
"""


class AssetTests(TestCase):
    setUp = writes.AgentWriteTests.setUp
    ask = writes.a1.AgentTests.ask
    workspace = writes.AgentWriteTests.workspace
    document = writes.AgentWriteTests.document

    def read(self, version, target=None):
        if hasattr(self, "session"):
            self.session.close()
        self.session = self.enterContext(ExitStack())
        with patch.object(self, "enterContext", self.session.enter_context):
            self.ws = self.workspace()
        self.gid = "source-board:" + (target or version)["source_id"]
        self.ws.call("read_board", {"source_version_id": (target or version)["id"]})
        data = self.ws.call("read_source", {"view": "assets", "source_version_id": version["id"]})
        self.assertIn("assets", data, data)
        return data["assets"]

    def place(self, items):
        return self.ws.call("change_workspace", writes.changes(*(
            dict(op="add_asset", graph_id=self.gid, asset_id=i["asset_id"]) for i in items)))

    def notes(self):
        return workspace_repo.get_board_overlay(self.gid)["payload"]["pinnedNotes"]

    def pdf(self):
        raw = document((0, [line(32, 700, "Research"), "40 447 520 115 re S",
                            line(78, 509, "Node"), line(224, 422, "Fig 1. Overview")]))
        path = Path(config.DATABASE_PATH).parent / "figure.pdf"
        path.write_bytes(raw)
        parsed = parse_document(str(path))
        return persist_source(source_type="PDF", source_name=path.name, title="图例",
                              content=parsed["content"], raw=raw, original_filename=path.name)["version"]

    def test_catalog_is_read_only_and_bound_to_turn(self):
        version = self.document(body=MARKDOWN)
        items = self.read(version)
        self.assertEqual([i["kind"] for i in items], ["table", "link", "image"])
        self.assertNotIn("asset_id", items[-1])
        self.assertNotIn("no-access", json.dumps(items))
        self.read(version)
        self.assertIn("error", self.place(items[:1]))
        self.assertTrue(self.ws.call("change_workspace", writes.changes(dict(
            op="add_asset", graph_id=self.gid, asset_id="guessed", url="https://example.com")))["invalid_arguments"])
        with closing(database.get_connection()) as conn:
            self.assertEqual(conn.execute("SELECT count(*) FROM board_overlays").fetchone()[0], 0)

    def test_cross_board_source_anchor_and_undo(self):
        src = self.document(body=MARKDOWN)
        items = self.read(src, self.document(name="他处"))
        result = self.place(items[:2])
        self.assertEqual(result.get("status"), "committed", result)
        table, url = self.notes()
        self.assertEqual(table["tableVersion"], 1)
        self.assertIn("单位：只", table["body"])
        self.assertIn("注：不含幼体。", table["body"])
        self.assertEqual(table["sourceAnchor"]["versionId"], src["id"])
        self.assertEqual(url["linkUrl"], "https://example.org/records")
        self.assertIn("error", self.place(items[:2]))
        action_history.undo(result["receipt_id"], "a2", confirmed=True)
        self.assertEqual(self.notes(), [])

    def test_version_change_and_stale_board_rejected(self):
        src = self.document(body=MARKDOWN)
        items = self.read(src)
        self.document(body=MARKDOWN+"新版")
        self.assertIn("error", self.place(items[:1]))
        items = self.read(self.document(name="独立", body=MARKDOWN))
        workspace_repo.upsert_board_overlay(self.gid, {"schema_version": 4, "pinnedNotes": []}, expected_version=0)
        self.assertIn("error", self.place(items[:1]))
        self.assertEqual(self.notes(), [])

    def test_crop_and_preserve_shared_attachment_on_failure(self):
        src = self.pdf()
        items = self.read(src)
        self.assertEqual(items[0]["page"], 1)
        root = Path(config.DATABASE_PATH).parent / "note_attachments"
        with patch.object(agent_changes.Batch, "verify", side_effect=RuntimeError("injected")):
            with self.assertRaisesRegex(RuntimeError, "injected"):
                self.place(items)
        self.assertFalse(list(root.glob("*")))
        result = self.place(items)
        self.assertEqual(result["status"], "committed", result)
        card = self.notes()[0]
        self.assertGreater(card["sourceAnchor"]["rect"]["w"], .5)
        name = card["imageUrl"].split("/")[-1]
        raw = board_images.read_attachment(name)
        self.assertTrue(raw.startswith(b"\x89PNG"))
        items = self.read(src)
        with patch.object(agent_changes.Batch, "verify", side_effect=RuntimeError("injected")):
            with self.assertRaisesRegex(RuntimeError, "injected"):
                self.place(items)
        board_images.recover()
        self.assertEqual(board_images.read_attachment(name), raw)

    def test_power_loss_after_publish_before_or_after_database_commit(self):
        self.read(self.pdf())
        raw = b"\x89PNG\r\n\x1a\nsynthetic"
        images = board_images.Images()
        url = images.stage(raw)
        images.publish()
        name = url.split("/")[-1]
        board_images.recover()
        with self.assertRaises(ValueError):
            board_images.read_attachment(name)
        images = board_images.Images()
        images.stage(raw)
        images.publish()
        workspace_repo.upsert_board_overlay(self.gid, {"pinnedNotes": [{"imageUrl": url}]}, expected_version=0)
        board_images.recover()
        self.assertEqual(board_images.read_attachment(name), raw)

    def test_cancellation_before_commit_removes_new_file_and_entire_group(self):
        from app.services.jobs import JobCancelled
        items = self.read(self.pdf())
        target = Path(config.DATABASE_PATH).parent / "note_attachments"

        def active():
            if list(target.glob("*.png")):
                raise JobCancelled("cancel")

        card = dict(op="add_asset", graph_id=self.gid, asset_id=items[0]["asset_id"])
        with patch.object(self.ws.task, "active", active), self.assertRaises(JobCancelled):
            self.ws.call("change_workspace", writes.changes(writes.NOTE, card))
        self.assertFalse(list(target.glob("*")))
        self.assertFalse(workspace_repo.list_standalone_notes())
        self.assertFalse(self.ws.task.receipts)
        self.assertIsNone(workspace_repo.get_board_overlay(self.gid))

    def test_streaming_agent_uses_returned_handle_and_commits_group(self):
        src = self.document(body=MARKDOWN)
        self.gid = "source-board:" + src["source_id"]
        target = self.gid
        goal = "把原表放入本文白板并创建笔记"
        a1 = writes.a1

        class Model(a1.Script):
            async def astream(self, messages):
                self.requests.append(messages)
                turn = len(self.requests)
                if turn == 1:
                    yield a1.call("read_board", {"source_version_id": src["id"]})
                elif turn == 2:
                    yield a1.call("read_source", {"source_version_id": src["id"], "view": "assets"}, "catalog")
                elif turn == 3:
                    token = json.loads(messages[-1].content)["assets"][0]["asset_id"]
                    changes = writes.changes(dict(op="add_asset", graph_id=target, asset_id=token),
                                             writes.NOTE, instruction=goal)
                    yield a1.call("change_workspace", changes, "write")
                else:
                    yield a1.chunk("已完成", "stop")

        result = self.ask(Model(), goal, thread_id="a2", agent_task_id="material-task")
        self.assertEqual(len(result["agent_receipts"]), 1)
        self.assertEqual(len(workspace_repo.list_standalone_notes()), 1)
        self.assertEqual(self.notes()[0]["kind"], "table")

    def test_word_and_notebook_share_image_and_restore_after_switch(self):
        from app.services.source_backup import create_backup, restore_backup
        from tests.test_structured_formats import word, notebook

        root = Path(config.DATABASE_PATH).parent
        urls = []
        for ext, raw in ((".docx", word()), (".ipynb", notebook())):
            file = root / ("example" + ext)
            file.write_bytes(raw)
            parsed = parse_document(str(file))
            src = persist_source(source_type=ext[1:], source_name=file.name, title=file.name,
                                 content=parsed["content"], raw=raw, original_filename=file.name)["version"]
            images = [i for i in self.read(src) if i["kind"] == "image"]
            self.assertTrue(images)
            self.assertEqual(self.place(images)["status"], "committed")
            urls.extend(note["imageUrl"] for note in self.notes())
        self.assertEqual(len(set(urls)), 1)
        self.session.close()
        create_backup(root/"backup", database_path=config.DATABASE_PATH)
        restored = restore_backup(root/"backup", root/"restored")
        with patch.object(config, "DATABASE_PATH", restored["database_path"]):
            database.init_db()
            board_images.recover()
            self.assertEqual(self.notes()[0]["imageUrl"], urls[0])
            self.assertTrue(board_images.read_attachment(urls[0].split("/")[-1]))

    def test_concurrent_card_edit_blocks_undo_and_invalid_group_is_atomic(self):
        items = self.read(self.document(body=MARKDOWN))
        bad = dict(op="add_asset", graph_id=self.gid, asset_id="0000000000000000")
        self.assertIn("error", self.ws.call("change_workspace", writes.changes(writes.NOTE, bad)))
        self.assertFalse(workspace_repo.list_standalone_notes())
        receipt = self.place(items[:2])
        board = workspace_repo.get_board_overlay(self.gid)
        board["payload"]["pinnedNotes"][0]["title"] = "人工修改"
        workspace_repo.upsert_board_overlay(self.gid, board["payload"], expected_version=board["version"])
        with self.assertRaises(action_history.ActionConflict):
            action_history.undo(receipt["receipt_id"], "a2", confirmed=True)
        self.assertEqual(len(self.notes()), 2)
        self.assertEqual(self.notes()[0]["title"], "人工修改")

    def test_cursor_version_binding_and_reference_links_exclude_code(self):
        raw = ("[研究样本][key]\n[key]: https://example.org/records\n"
               + "\n".join(f"https://example.org/p/{i}" for i in range(10))
               + "\n~~~\nhttps://never.invalid\n~~~\nhttps://example.org:bogus/xx")
        version = self.document(body=raw)
        self.read(version)
        args = {"view": "assets", "source_version_id": version["id"]}
        first = self.ws.call("read_source", args)
        self.assertEqual(first["total"], 11, first)
        self.assertEqual(first["assets"][0]["title"], "研究样本")
        args["asset_cursor"] = first["next_asset_cursor"]
        last = self.ws.call("read_source", args)
        self.assertEqual(last["assets"][0]["url"], "https://example.org/p/9")
        self.document(body=raw+"\n新版")
        self.assertIn("error", self.ws.call("read_source", args))

    def test_docx_merged_cell_never_becomes_invented_rows(self):
        from docx import Document
        doc = Document()
        table = doc.add_table(rows=3, cols=3)
        for i, row in enumerate(table.rows):
            for j, cell in enumerate(row.cells):
                cell.text = f"第{i}行{j}列"
        table.cell(1, 0).merge(table.cell(2, 0))
        path = Path(config.DATABASE_PATH).parent / "merged.docx"
        doc.save(path)
        parsed = parse_document(str(path))
        src = persist_source(source_type="docx", source_name=path.name, title="样表", content=parsed["content"],
                             raw=path.read_bytes(), original_filename=path.name)["version"]
        rows = self.read(src)
        self.assertTrue(rows)
        self.assertTrue(all("asset_id" not in row and "合并单元格" in row["unavailable"] for row in rows))

    def test_pdf_fractional_coordinates_survive_frontend_precision(self):
        from app.services.agent_assets import _pdf_regions
        page = {"page": 1, "lines": [], "figures": [{"rect": [0.1257812, 0.2789641, 0.3456789, 0.32]}]}
        item, = _pdf_regions(page)
        self.assertEqual(item["rect"], (0.125781, 0.278964, 0.345679, 0.32))
