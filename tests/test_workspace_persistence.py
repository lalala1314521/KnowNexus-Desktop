"""SQLite 工作台 9 张扩展表 CRUD、并发版本锁、幂等迁移与联合备份恢复一致性测试。"""

from __future__ import annotations

import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.memory.repos.workspace_repo import BoardVersionConflictError
from app.services import source_backup, source_storage
from app.web.routers.common import ApiError
from app.web.routers.workspace import (
    workspace_create_note,
    workspace_create_space,
    workspace_migrate_local,
    workspace_snapshot,
    workspace_upsert_annotation_extension,
    workspace_upsert_board_overlay,
)
from app.web.schemas import (
    AnnotationExtensionUpsertRequest,
    BoardOverlayUpsertRequest,
    SpaceCreateRequest,
    StandaloneNoteCreateRequest,
    WorkspaceMigrateLocalRequest,
)


class WorkspacePersistenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._orig_db = config.DATABASE_PATH
        self._orig_data_dir = os.environ.get("KNOWNEXUS_DATA_DIR")
        self.db_path = Path(self._tmp.name) / "workspace_test.db"
        config.DATABASE_PATH = str(self.db_path)
        os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        init_db()
        # Verify init_db is idempotent
        init_db()

    def tearDown(self) -> None:
        config.DATABASE_PATH = self._orig_db
        if self._orig_data_dir is None:
            os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        else:
            os.environ["KNOWNEXUS_DATA_DIR"] = self._orig_data_dir
        self._tmp.cleanup()

    def test_all_workspace_tables_crud_and_cascades(self) -> None:
        # Persist a real source + annotation to verify FK cascade on annotation_extensions
        persisted = source_storage.persist_source(
            title="Test Source",
            source_name="test.txt",
            source_type="text",
            raw=b"hello world content",
            content="hello world content",
            original_filename="test.txt",
        )
        source_id = persisted["source"]["id"]
        version_id = persisted["version"]["id"]
        ann = repository.create_source_annotation(
            source_id,
            version_id,
            "hello world",
            note="first note",
            color="amber",
            char_start=0,
            char_end=11,
        )

        # Spaces + Space Items + Cascade delete
        space = repository.create_space("研究空间", icon="book", color="#1e56a0")
        updated_space = repository.replace_space_items(
            space["id"],
            [
                {"item_type": "source", "item_id": source_id},
                {"item_type": "source", "item_id": source_id},  # dedup
            ],
        )
        self.assertEqual(len(updated_space["items"]), 1)

        # Standalone note
        note = repository.create_standalone_note(
            "关于 [[概念A]] 的独立思考",
            title="核心洞察",
            color="emerald",
            tags=["研究/AI", "研究/AI", "#重点#"],
            pinned=True,
            source_id=source_id,
        )
        self.assertEqual(note["tags"], ["研究/AI", "重点"])
        self.assertTrue(note["pinned"])

        # Annotation extension (style + tags + pinned)
        ext = repository.upsert_annotation_extension(
            ann["id"],
            style="wavy-underline",
            tags=["核心", "引用"],
            pinned=True,
        )
        self.assertEqual(ext["style"], "wavy-underline")
        self.assertEqual(ext["tags"], ["核心", "引用"])
        self.assertTrue(ext["pinned"])

        # Bidirectional Note Links (unique dedup)
        link1 = repository.create_note_link("note", note["id"], "annotation", ann["id"], relation_label="支撑")
        link2 = repository.create_note_link("note", note["id"], "annotation", ann["id"], relation_label="强支撑")
        self.assertEqual(link1["id"], link2["id"])
        self.assertEqual(link2["relation_label"], "强支撑")

        # Window Layouts, Ask UI Sessions, Watched Vaults
        repository.upsert_window_layout("reader-islands", {"ask": {"mode": "floating", "x": 100}})
        repository.upsert_ask_ui_session(
            "ask-thread-1",
            title="主线提问",
            scope={"kind": "all"},
            messages=[{"id": "u1", "role": "user", "text": "什么是注意力机制？"}],
        )
        vault = repository.upsert_watched_vault("D:/Notes/Vault")
        self.assertTrue(vault["enabled"])

        snap = repository.get_workspace_snapshot()
        self.assertEqual(len(snap["spaces"]), 1)
        self.assertEqual(len(snap["standalone_notes"]), 1)
        self.assertIn(ann["id"], snap["annotation_extensions"])
        self.assertEqual(len(snap["note_links"]), 1)
        self.assertIn("reader-islands", snap["window_layouts"])
        self.assertEqual(len(snap["ask_ui_sessions"]), 1)
        self.assertEqual(len(snap["watched_vaults"]), 1)

        # Soft-deleting an annotation hides it from active reads but keeps
        # extension metadata and polymorphic rows so it can be restored.
        self.assertTrue(repository.delete_source_annotation(ann["id"]))
        self.assertNotIn(ann["id"], repository.list_annotation_extensions())
        self.assertEqual(repository.list_note_links(), [])
        self.assertEqual(repository.list_source_annotations(source_id), [])
        self.assertTrue(repository.restore_source_annotation(ann["id"]))
        self.assertIn(ann["id"], repository.list_annotation_extensions())
        self.assertEqual(
            [item["id"] for item in repository.list_source_annotations(source_id)],
            [ann["id"]],
        )

        # Purge is the irreversible step and removes extension + links.
        self.assertTrue(repository.delete_source_annotation(ann["id"]))
        self.assertTrue(repository.purge_source_annotation(ann["id"]))
        self.assertNotIn(ann["id"], repository.list_annotation_extensions())

        # update_standalone_note rejects clearing both title and content
        with self.assertRaises(ValueError):
            repository.update_standalone_note(note["id"], title="  ", content="  ")

        # Soft-deleting a note hides its space membership but keeps the row for restore.
        repository.replace_space_items(
            space["id"],
            [{"item_type": "note", "item_id": note["id"]}],
        )
        self.assertTrue(repository.delete_standalone_note(note["id"]))
        snap = repository.get_workspace_snapshot()
        active_space = next(item for item in snap["spaces"] if item["id"] == space["id"])
        self.assertNotIn(note["id"], [item["item_id"] for item in active_space["items"]])
        conn = get_connection()
        try:
            note_items = conn.execute(
                "SELECT COUNT(*) FROM space_items WHERE item_type = 'note'"
            ).fetchone()[0]
            self.assertEqual(note_items, 1)
        finally:
            conn.close()

        self.assertTrue(repository.restore_standalone_note(note["id"]))
        snap = repository.get_workspace_snapshot()
        active_space = next(item for item in snap["spaces"] if item["id"] == space["id"])
        self.assertIn(note["id"], [item["item_id"] for item in active_space["items"]])

        # Soft-deleting a space keeps its items for restore; purge cascades them.
        self.assertTrue(repository.delete_space(space["id"]))
        self.assertNotIn(space["id"], [item["id"] for item in repository.list_spaces()])
        conn = get_connection()
        try:
            count = conn.execute("SELECT COUNT(*) FROM space_items").fetchone()[0]
            self.assertEqual(count, 1)
        finally:
            conn.close()
        self.assertTrue(repository.restore_space(space["id"]))
        self.assertIn(space["id"], [item["id"] for item in repository.list_spaces()])

        self.assertTrue(repository.delete_space(space["id"]))
        self.assertTrue(repository.purge_space(space["id"]))
        conn = get_connection()
        try:
            count = conn.execute("SELECT COUNT(*) FROM space_items").fetchone()[0]
            self.assertEqual(count, 0)
        finally:
            conn.close()

    def test_board_overlay_optimistic_concurrency_returns_409(self) -> None:
        v1 = repository.upsert_board_overlay("graph-42", {"positions": {"n1": {"x": 10, "y": 20}}}, expected_version=0)
        self.assertEqual(v1["version"], 1)

        v2 = repository.upsert_board_overlay("graph-42", {"positions": {"n1": {"x": 50, "y": 60}}}, expected_version=1)
        self.assertEqual(v2["version"], 2)

        with self.assertRaises(BoardVersionConflictError) as ctx:
            repository.upsert_board_overlay("graph-42", {"positions": {}}, expected_version=1)
        self.assertEqual(ctx.exception.current_version, 2)

        # Router surfaces 409 ApiError
        with self.assertRaises(ApiError) as api_err:
            workspace_upsert_board_overlay(
                "graph-42",
                BoardOverlayUpsertRequest(payload={"positions": {}}, expected_version=1),
            )
        self.assertEqual(api_err.exception.status, 409)

    def test_migrate_local_payload_is_idempotent_and_skips_orphans(self) -> None:
        persisted = source_storage.persist_source(
            title="Migrate Source",
            source_name="m.txt",
            source_type="text",
            raw=b"migration sample",
            content="migration sample",
            original_filename="m.txt",
        )
        source_id = persisted["source"]["id"]
        version_id = persisted["version"]["id"]
        ann = repository.create_source_annotation(
            source_id,
            version_id,
            "migration",
        )

        payload = WorkspaceMigrateLocalRequest(
            spaces=[{
                "id": "col-1",
                "name": "默认专题",
                "color": "#1e56a0",
                "items": [{"item_type": "source", "item_id": source_id}],
            }],
            standalone_notes=[{
                "id": "note-legacy-1",
                "title": "旧笔记",
                "content": "来自 localStorage",
                "color": "sky",
                "tags": ["旧标签"],
                "source_id": "non-existent-source",
            }],
            annotation_extensions={
                ann["id"]: {"style": "solid-underline", "tags": ["重要"], "pinned": True},
                "orphan-ann-id": {"style": "highlight", "tags": ["孤儿"], "pinned": False},
            },
            note_links=[{
                "id": "nlink-1",
                "from_type": "note",
                "from_id": "note-legacy-1",
                "to_type": "annotation",
                "to_id": ann["id"],
                "relation_label": "supports",
            }],
            board_overlays={"global": {"positions": {"a": {"x": 1, "y": 2}}, "stages": [], "customEdges": [], "pinnedNotes": []}},
            window_layouts={"reader-islands": {"ask": {"mode": "docked-right"}}},
            ask_ui_sessions=[{"thread_id": "ask-old-1", "title": "旧会话", "scope": {"kind": "all"}, "messages": []}],
        )

        first = workspace_migrate_local(payload)
        stats1 = first["data"]["stats"]
        self.assertEqual(stats1["spaces_imported"], 1)
        self.assertEqual(stats1["notes_imported"], 1)
        self.assertEqual(stats1["extensions_imported"], 1)
        self.assertEqual(stats1["extensions_skipped_orphan"], 1)
        self.assertEqual(stats1["links_imported"], 1)
        self.assertEqual(stats1["boards_imported"], 1)
        self.assertEqual(stats1["layouts_imported"], 1)
        self.assertEqual(stats1["ask_sessions_imported"], 1)

        # Running migration a second time must be a complete no-op
        second = workspace_migrate_local(payload)
        stats2 = second["data"]["stats"]
        self.assertEqual(stats2["spaces_imported"], 0)
        self.assertEqual(stats2["notes_imported"], 0)
        self.assertEqual(stats2["extensions_imported"], 0)
        self.assertEqual(stats2["links_imported"], 0)
        self.assertEqual(stats2["boards_imported"], 0)
        self.assertEqual(stats2["layouts_imported"], 0)
        self.assertEqual(stats2["ask_sessions_imported"], 0)

        snap = workspace_snapshot()["data"]
        self.assertEqual(snap["annotation_extensions"][ann["id"]]["style"], "solid-underline")

    def test_joint_backup_and_restore_preserves_all_workspace_tables(self) -> None:
        persisted = source_storage.persist_source(
            title="Backup Source",
            source_name="backup.txt",
            source_type="text",
            raw=b"backup test body",
            content="backup test body",
            original_filename="backup.txt",
        )
        ann = repository.create_source_annotation(
            persisted["source"]["id"],
            persisted["version"]["id"],
            "backup test",
        )
        workspace_create_space(SpaceCreateRequest(name="备份专题"))
        workspace_create_note(StandaloneNoteCreateRequest(title="备份笔记", content="正文"))
        workspace_upsert_annotation_extension(
            ann["id"],
            AnnotationExtensionUpsertRequest(style="dashed-underline", tags=["备份"], pinned=True),
        )
        workspace_upsert_board_overlay(
            "global",
            BoardOverlayUpsertRequest(payload={"positions": {"k1": {"x": 8, "y": 9}}}),
        )

        backup_dir = Path(self._tmp.name) / "joint_backup"
        restore_dir = Path(self._tmp.name) / "restored_env"

        source_backup.create_backup(backup_dir, database_path=self.db_path)
        restored = source_backup.restore_backup(backup_dir, restore_dir)
        restored_db = Path(restored["database_path"])

        with closing(sqlite3.connect(restored_db)) as conn:
            self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM spaces").fetchone()[0], 1)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM standalone_notes").fetchone()[0], 1)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM annotation_extensions").fetchone()[0], 1)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM board_overlays").fetchone()[0], 1)

    def test_create_note_with_space_id_is_transactional(self) -> None:
        space = workspace_create_space(SpaceCreateRequest(name="快速捕获空间"))["data"]
        created = workspace_create_note(
            StandaloneNoteCreateRequest(
                title="带空间的随记",
                content="一条灵感",
                space_id=space["id"],
            )
        )["data"]
        self.assertEqual(created.get("space_id"), space["id"])

        snap = workspace_snapshot()["data"]
        matched_space = next(s for s in snap["spaces"] if s["id"] == space["id"])
        self.assertTrue(
            any(i["item_type"] == "note" and i["item_id"] == created["id"] for i in matched_space["items"])
        )

        # Invalid space_id must roll back so no orphan note is created.
        notes_before = len(snap["standalone_notes"])
        with self.assertRaises(ApiError):
            workspace_create_note(
                StandaloneNoteCreateRequest(
                    title="无效空间随记",
                    content="不应入库",
                    space_id="space-does-not-exist",
                )
            )
        notes_after = len(workspace_snapshot()["data"]["standalone_notes"])
        self.assertEqual(notes_after, notes_before)

    def test_reorder_spaces_updates_sort_order_atomically(self) -> None:
        from app.web.routers.workspace import workspace_reorder_spaces
        from app.web.schemas import SpaceOrderUpdateRequest

        s1 = workspace_create_space(SpaceCreateRequest(name="第一空间", sort_order=0))["data"]
        s2 = workspace_create_space(SpaceCreateRequest(name="第二空间", sort_order=1))["data"]
        s3 = workspace_create_space(SpaceCreateRequest(name="第三空间", sort_order=2))["data"]

        reordered = workspace_reorder_spaces(
            SpaceOrderUpdateRequest(space_ids=[s3["id"], s1["id"], s2["id"]])
        )["data"]["spaces"]
        self.assertEqual([s["id"] for s in reordered[:3]], [s3["id"], s1["id"], s2["id"]])
        self.assertEqual([s["sort_order"] for s in reordered[:3]], [0, 1, 2])

    def test_delete_graph_cleans_board_overlay_and_orphaned_concepts(self) -> None:
        g1 = repository.create_graph(title="待删白板", raw_content="孤立概念与共享概念")
        g2 = repository.create_graph(title="保留白板", raw_content="共享概念")
        n1_orphan = repository.add_node(g1, label="孤立概念")
        n1_shared = repository.add_node(g1, label="共享概念")
        n2_shared = repository.add_node(g2, label="共享概念")

        c_orphan = repository.create_concept("孤立概念")
        c_shared = repository.create_concept("共享概念")
        with closing(get_connection()) as conn:
            with conn:
                conn.execute("UPDATE graph_nodes SET concept_id = ? WHERE id = ?", (c_orphan, n1_orphan))
                conn.execute("UPDATE graph_nodes SET concept_id = ? WHERE id = ?", (c_shared, n1_shared))
                conn.execute("UPDATE graph_nodes SET concept_id = ? WHERE id = ?", (c_shared, n2_shared))
                conn.execute("UPDATE concepts SET mention_count = 1 WHERE id = ?", (c_orphan,))
                conn.execute("UPDATE concepts SET mention_count = 2 WHERE id = ?", (c_shared,))

        workspace_upsert_board_overlay(
            g1,
            BoardOverlayUpsertRequest(payload={"positions": {n1_orphan: {"x": 10, "y": 20}}}, expected_version=0),
        )
        self.assertTrue(repository.delete_graph(g1))
        self.assertIsNone(repository.get_graph(g1))
        self.assertIsNone(repository.get_concept(c_orphan))
        kept = repository.get_concept(c_shared)
        self.assertIsNotNone(kept)
        self.assertEqual(kept["mention_count"], 1)
        self.assertNotIn(g1, workspace_snapshot()["data"]["board_overlays"])

    def test_update_source_title_persists_custom_title(self) -> None:
        src = repository.get_or_create_source(
            canonical_key="test:rename:doc",
            title="stdtypes",
            source_type="txt",
            source_name="stdtypes.txt",
        )
        updated = repository.update_source_title(src["id"], "Python 内置类型参考")
        self.assertIsNotNone(updated)
        self.assertEqual(updated["title"], "Python 内置类型参考")
        reloaded = repository.get_source(src["id"])
        self.assertEqual(reloaded["title"], "Python 内置类型参考")
        self.assertIsNone(repository.update_source_title(src["id"], "   "))
        self.assertIsNone(repository.update_source_title("nonexistent-id", "新标题"))

    def test_workspace_attachment_upload_and_path_containment(self) -> None:
        from app.web.routers.workspace import _store_image_attachment, workspace_get_attachment

        png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
        data = _store_image_attachment(png_bytes, "clip.png", "image/png")
        self.assertTrue(data["id"].endswith(".png"))
        self.assertEqual(data["url"], f"/api/v1/workspace/attachments/{data['id']}")

        served = workspace_get_attachment(data["id"])
        self.assertEqual(Path(served.path).read_bytes(), png_bytes)

        with self.assertRaises(ApiError) as bad_id:
            workspace_get_attachment("../secret.png")
        self.assertEqual(bad_id.exception.status, 400)

        with self.assertRaises(ApiError) as bad_magic:
            _store_image_attachment(b"not-an-image", "evil.exe", "application/octet-stream")
        self.assertEqual(bad_magic.exception.status, 400)

    def test_ask_llm_streams_tokens_via_on_token(self) -> None:
        from types import SimpleNamespace
        from unittest.mock import patch
        from app.services import knowledge as ks

        class FakeStreamLLM:
            def stream(self, _messages):
                yield SimpleNamespace(content="第一段")
                yield SimpleNamespace(content="第二段")

        tokens: list[str] = []
        with (
            patch("app.services.model_profiles.model_available", return_value=True),
            patch.object(ks, "get_llm", return_value=FakeStreamLLM()),
        ):
            answer = ks.ask_llm("测试问题", "测试上下文", on_token=tokens.append)
        self.assertEqual(answer, "第一段第二段")
        self.assertEqual(tokens, ["第一段", "第二段"])

    def test_workspace_create_space_duplicate_custom_id_returns_409(self) -> None:
        first = workspace_create_space(
            SpaceCreateRequest(id="spc_custom_dup", name="专题一", icon="folder", color="amber")
        )
        self.assertTrue(first["ok"])
        self.assertEqual(first["data"]["id"], "spc_custom_dup")

        with self.assertRaises(ApiError) as dup_active:
            workspace_create_space(
                SpaceCreateRequest(id="spc_custom_dup", name="专题二", icon="folder", color="sky")
            )
        self.assertEqual(dup_active.exception.status, 409)
        self.assertIn("已存在", str(dup_active.exception))

        # Soft-deleting the space still keeps its primary key in trash; reusing the ID returns 409.
        self.assertTrue(repository.delete_space("spc_custom_dup"))
        with self.assertRaises(ApiError) as dup_trashed:
            workspace_create_space(
                SpaceCreateRequest(id="spc_custom_dup", name="专题三", icon="folder", color="rose")
            )
        self.assertEqual(dup_trashed.exception.status, 409)
        self.assertIn("回收站", str(dup_trashed.exception))


if __name__ == "__main__":
    unittest.main()
