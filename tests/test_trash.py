"""回收站与软删除契约测试：删除可恢复、列表/快照排除、过期清理。"""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.web.server import app


class TrashTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._db_path = str(Path(self._tmp.name) / "test_trash.db")
        self._patch = patch.object(config, "DATABASE_PATH", self._db_path)
        self._patch.start()
        init_db()
        self.client = TestClient(app)

        source = repository.get_or_create_source(
            canonical_key="md:trash-fixture",
            title="回收站夹具资料",
            source_type="MD",
            source_name="trash-fixture.md",
        )
        version = repository.create_version(
            source_id=source["id"],
            content_hash="trash-hash-v1",
            parsed_content="用于验证划线删除与恢复的正文。",
            parse_status="ready",
        )
        self.source_id = source["id"]
        self.version_id = version["id"]

    def tearDown(self) -> None:
        self._patch.stop()
        self._tmp.cleanup()

    def _create_note(self, title: str = "回收站随记") -> str:
        response = self.client.post(
            "/api/v1/workspace/notes",
            json={"title": title, "content": f"{title} 的正文", "tags": ["回收站"]},
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["id"]

    def _create_annotation(self) -> str:
        response = self.client.post(
            f"/api/v1/sources/{self.source_id}/annotations",
            json={
                "source_version_id": self.version_id,
                "quote": "用于验证划线删除与恢复的正文",
                "note": "回收站测试批注",
                "color": "amber",
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["id"]

    def _trash_items(self) -> list[dict]:
        response = self.client.get("/api/v1/trash?limit=100")
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["items"]

    def test_note_soft_delete_restore_and_purge(self) -> None:
        note_id = self._create_note()
        self.assertEqual(self.client.delete(f"/api/v1/workspace/notes/{note_id}").status_code, 200)

        snapshot = self.client.get("/api/v1/workspace/snapshot").json()["data"]
        self.assertNotIn(note_id, [note["id"] for note in snapshot["standalone_notes"]])
        items = [item for item in self._trash_items() if item["type"] == "note"]
        self.assertEqual([item["id"] for item in items], [note_id])

        restored = self.client.post(f"/api/v1/trash/note/{note_id}/restore")
        self.assertEqual(restored.status_code, 200, restored.text)
        snapshot = self.client.get("/api/v1/workspace/snapshot").json()["data"]
        self.assertIn(note_id, [note["id"] for note in snapshot["standalone_notes"]])

        self.client.delete(f"/api/v1/workspace/notes/{note_id}")
        purged = self.client.delete(f"/api/v1/trash/note/{note_id}")
        self.assertEqual(purged.status_code, 200, purged.text)
        self.assertFalse([item for item in self._trash_items() if item["id"] == note_id])
        self.assertEqual(self.client.delete(f"/api/v1/trash/note/{note_id}").status_code, 404)

    def test_annotation_soft_delete_restore(self) -> None:
        annotation_id = self._create_annotation()
        deleted = self.client.delete(
            f"/api/v1/sources/{self.source_id}/annotations/{annotation_id}"
        )
        self.assertEqual(deleted.status_code, 200, deleted.text)

        listed = self.client.get(
            f"/api/v1/sources/{self.source_id}/annotations?version_id={self.version_id}"
        ).json()["data"]
        self.assertEqual(listed, [])
        self.assertTrue(
            [item for item in self._trash_items() if item["id"] == annotation_id]
        )

        restored = self.client.post(f"/api/v1/trash/annotation/{annotation_id}/restore")
        self.assertEqual(restored.status_code, 200, restored.text)
        listed = self.client.get(
            f"/api/v1/sources/{self.source_id}/annotations?version_id={self.version_id}"
        ).json()["data"]
        self.assertEqual([item["id"] for item in listed], [annotation_id])

    def test_space_soft_delete_restore(self) -> None:
        created = self.client.post(
            "/api/v1/workspace/spaces",
            json={"name": "回收站空间", "color": "sky"},
        )
        self.assertEqual(created.status_code, 200, created.text)
        space_id = created.json()["data"]["id"]

        self.assertEqual(self.client.delete(f"/api/v1/workspace/spaces/{space_id}").status_code, 200)
        spaces = self.client.get("/api/v1/workspace/spaces").json()["data"]["spaces"]
        self.assertNotIn(space_id, [space["id"] for space in spaces])
        self.assertTrue([item for item in self._trash_items() if item["id"] == space_id])

        self.assertEqual(self.client.post(f"/api/v1/trash/space/{space_id}/restore").status_code, 200)
        spaces = self.client.get("/api/v1/workspace/spaces").json()["data"]["spaces"]
        self.assertIn(space_id, [space["id"] for space in spaces])

    def test_empty_requires_confirm_and_purges_all(self) -> None:
        note_id = self._create_note("待清空随记")
        self.client.delete(f"/api/v1/workspace/notes/{note_id}")

        self.assertEqual(self.client.delete("/api/v1/trash").status_code, 400)
        emptied = self.client.delete("/api/v1/trash?confirm=true")
        self.assertEqual(emptied.status_code, 200, emptied.text)
        self.assertEqual(self._trash_items(), [])

    def test_purge_expired_only_removes_old_items(self) -> None:
        old_id = self._create_note("过期随记")
        fresh_id = self._create_note("未过期随记")
        self.client.delete(f"/api/v1/workspace/notes/{old_id}")
        self.client.delete(f"/api/v1/workspace/notes/{fresh_id}")

        conn = get_connection()
        try:
            conn.execute(
                "UPDATE standalone_notes SET deleted_at = ? WHERE id = ?",
                ("2020-01-01 00:00:00", old_id),
            )
            conn.commit()
        finally:
            conn.close()

        purged = self.client.post("/api/v1/trash/purge-expired?days=30")
        self.assertEqual(purged.status_code, 200, purged.text)
        self.assertGreaterEqual(purged.json()["data"]["purged"], 1)
        remaining = [item["id"] for item in self._trash_items()]
        self.assertNotIn(old_id, remaining)
        self.assertIn(fresh_id, remaining)

    def test_unknown_type_is_rejected(self) -> None:
        response = self.client.post("/api/v1/trash/unknown/xyz/restore")
        self.assertEqual(response.status_code, 400)
        response = self.client.delete("/api/v1/trash/unknown/xyz")
        self.assertEqual(response.status_code, 400)

    def test_archives_survive_startup_empty_and_explicit_trash_routes(self) -> None:
        from app.web.routers.trash import run_startup_trash_purge

        graph_id = repository.create_graph(
            title="待归档线索白板", source_id=self.source_id, source_version_id=self.version_id,
        )
        self.assertTrue(repository.archive_source(self.source_id))
        self.assertTrue(repository.archive_graph(graph_id))
        conn = get_connection()
        try:
            conn.execute("UPDATE knowledge_graphs SET archived_at='2000-01-01' WHERE id=?", (graph_id,))
            conn.commit()
        finally:
            conn.close()
        self.assertEqual(self._trash_items(), [])
        self.assertEqual(run_startup_trash_purge(), 0)
        self.assertEqual(self.client.delete("/api/v1/trash?confirm=true").json()["data"]["purged"], 0)
        self.assertEqual([g["id"] for g in self.client.get(
            "/api/v1/graphs?archived_only=true"
        ).json()["data"]], [graph_id])
        for kind, key in (("source", self.source_id), ("graph", graph_id)):
            trash = f"/api/v1/trash/{kind}/{key}"
            resource = f"/api/v1/{kind}s/{key}"
            self.assertEqual(self.client.delete(trash).status_code, 404)
            self.assertEqual(self.client.post(trash + "/restore").status_code, 404)
            self.assertEqual(self.client.post(resource + "/restore").status_code, 200)
            self.assertEqual(self.client.delete(resource).status_code, 200)
            self.assertEqual(self.client.delete(resource).status_code, 404)
            self.assertEqual(self.client.get(resource).status_code, 404)
            self.assertEqual(self.client.post(resource + "/restore").status_code, 404)
            self.assertEqual(self.client.post(resource + "/archive").status_code, 404)
            self.assertEqual([row["id"] for row in self._trash_items()], [key])
            self.assertEqual(self.client.post(trash + "/restore").status_code, 200)
            self.assertEqual(self.client.post(trash + "/restore").status_code, 404)
            self.assertEqual(self.client.get(resource).status_code, 200)
        self.assertTrue(repository.archive_graph(graph_id))
        self.assertEqual(self.client.delete(f"/api/v1/graphs/{graph_id}").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/trash/graph/{graph_id}").status_code, 200)
        self.assertIsNone(repository.get_graph(graph_id))

    def test_stale_editor_cannot_change_nodes_links_or_layout_in_trash(self) -> None:
        from app.memory.repos import workspace_repo

        gid = repository.create_graph(title="旧窗口")
        nid = repository.add_node(gid, "必须保留")
        other = repository.create_graph(title="关联白板")
        peer = repository.add_node(other, "关联节点")
        link = repository.create_link(gid, nid, other, peer)
        workspace_repo.upsert_board_overlay(gid, {"versionMarker": "kept"})
        self.assertEqual(self.client.delete(f"/api/v1/graphs/{gid}").status_code, 200)
        self.assertEqual(repository.list_links(other), [])
        self.assertIsNone(workspace_repo.get_board_overlay(gid))
        self.assertNotIn(gid, workspace_repo.list_board_overlays())
        with self.assertRaises(ValueError):
            workspace_repo.upsert_board_overlay(gid, {"versionMarker": "lost"})
        self.assertEqual(self.client.post(
            "/api/v1/nodes", json={"graph_id": gid, "label": "陈旧写入"}
        ).status_code, 404)
        self.assertEqual(self.client.patch(f"/api/v1/nodes/{nid}", json={"label": "陈旧写入"}).status_code, 404)
        self.assertEqual(self.client.delete(f"/api/v1/nodes/{nid}").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/v1/links/{link}").status_code, 404)
        self.assertEqual(self.client.post(f"/api/v1/trash/graph/{gid}/restore").status_code, 200)
        self.assertEqual([n["label"] for n in repository.get_nodes(gid)], ["必须保留"])
        self.assertEqual(repository.list_links(other)[0]["id"], link)
        self.assertEqual(workspace_repo.get_board_overlay(gid)["payload"]["versionMarker"], "kept")

    def test_vault_mirror_and_late_chunk_writes_cannot_restore_purged_source(self) -> None:
        from app.services.vault_import_state import begin_vault_import, create_vault_graph_for_import

        begin_vault_import(self.source_id, self.version_id)
        gid = create_vault_graph_for_import(
            source_id=self.source_id, source_version_id=self.version_id, title="导入文件",
            content="只属于资料的正文", source_name="vault.md",
        )
        edited = repository.create_graph(
            title="已编辑", source_id=self.source_id, source_version_id=self.version_id,
            source_type="vault", raw_content="只属于资料的正文", markdown_outline="自写大纲",
        )
        url = f"/api/v1/sources/{self.source_id}"
        self.assertEqual(self.client.delete(url).status_code, 200)
        self.assertFalse(repository.get_graph(gid)["markdown_outline"])
        self.assertFalse(repository.search_graphs("只属于资料"))
        self.assertEqual(self.client.delete(f"/api/v1/trash/source/{self.source_id}").status_code, 200)
        self.assertFalse(repository.get_graph(gid)["markdown_outline"])
        self.assertEqual(repository.get_graph(edited)["markdown_outline"], "自写大纲")
        with self.assertRaises(ValueError):
            repository.save_content_chunks(gid, [{"chunk_index": 0, "text": "只属于资料的正文"}])
        with self.assertRaises(ValueError):
            repository.create_graph(title="迟到的章节", parent_graph_id=gid, source_type="long_text", raw_content="正文")
        self.assertEqual(repository.list_content_chunks(gid), [])
        legacy = repository.create_graph(title="合法独立白板")
        self.assertEqual(repository.save_content_chunks(legacy, [{"text": "历史记录"}]), 1)

    def test_existing_archive_migrates_without_deletion_timestamp(self) -> None:
        from app.memory.database import reset_init_cache
        from app.web.routers.trash import run_startup_trash_purge

        gid = repository.create_graph(title="历史归档")
        conn = get_connection()
        try:
            conn.execute("UPDATE knowledge_graphs SET archived_at='2000-01-01' WHERE id=?", (gid,))
            conn.execute("DROP VIEW workspace_hidden_items")
            # Reproduce the pre-trash schema before removing the column.
            # SQLite checks all dependent views and triggers during ALTER.
            conn.execute("DROP TRIGGER tr_galaxy_graph_visibility")
            conn.execute("DROP VIEW galaxy_current_graphs")
            conn.execute("DROP VIEW galaxy_graph_visibility")
            conn.execute("""CREATE VIEW galaxy_current_graphs AS
                            SELECT * FROM knowledge_graphs WHERE archived_at IS NULL""")
            conn.execute("ALTER TABLE knowledge_graphs DROP COLUMN deleted_at")
            conn.commit()
        finally:
            conn.close()
        for _ in range(2):
            reset_init_cache(self._db_path)
            init_db()
            self.assertEqual(run_startup_trash_purge(), 0)
            board = repository.get_graph(gid)
            self.assertEqual(board["archived_at"], "2000-01-01")
            self.assertIsNone(board["deleted_at"])
            conn = get_connection()
            try:
                self.assertIsNone(conn.execute(
                    "SELECT id FROM galaxy_current_graphs WHERE id=?", (gid,),
                ).fetchone())
                self.assertIsNotNone(conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='trigger' AND name='tr_galaxy_graph_visibility'"
                ).fetchone())
            finally:
                conn.close()

    def test_failed_purge_keeps_original_and_restores_frozen_scope(self) -> None:
        import sqlite3
        from app.memory.repos import source_repo, source_scope_repo
        from app.services.source_storage import object_path, persist_source
        from app.services.source_index import ensure_source_index

        saved = persist_source(
            source_type="TXT", title="原件", source_name="原件.txt",
            content="原件不可丢失", raw=b"temporary-test", original_filename="原件.txt",
        )
        sid, vid = saved["source"]["id"], saved["version"]["id"]
        path = object_path(saved["version"]["object_key"])
        gid = repository.create_graph(title="独立标题", source_id=sid, source_version_id=vid, raw_content="正文")
        ensure_source_index(vid, force=True)
        ensure_source_index(vid, force=True)
        scope = source_scope_repo.create_all_latest_scope()
        self.assertTrue(source_repo.trash_source(sid))
        with self.assertRaises(source_scope_repo.ScopeError):
            source_scope_repo.validate_source_version_ids([vid])
        with self.assertRaises(source_scope_repo.ScopeError):
            source_scope_repo.validate_source_scope(scope["id"])
        conn = get_connection()
        try:
            conn.execute("""CREATE TRIGGER fail_purge BEFORE DELETE ON source_documents
                            BEGIN SELECT RAISE(ABORT, 'rollback'); END""")
            conn.commit()
            with self.assertRaises(sqlite3.IntegrityError):
                source_repo.purge_archived_source(sid)
            self.assertEqual(path.read_bytes(), b"temporary-test")
            self.assertFalse(repository.get_graph(gid)["raw_content"])
            self.assertEqual(conn.execute(
                "SELECT raw_content FROM knowledge_graphs WHERE id = ?", (gid,),
            ).fetchone()[0], "正文")
            self.assertTrue(source_repo.restore_archived_source(sid))
            self.assertEqual(repository.get_graph(gid)["raw_content"], "正文")
            source_scope_repo.validate_source_scope(scope["id"])
            conn.execute("DROP TRIGGER fail_purge")
            conn.commit()
            self.assertTrue(source_repo.trash_source(sid))
            self.assertEqual(self.client.delete("/api/v1/trash?confirm=true").json()["data"]["purged"], 1)
            self.assertFalse(path.exists())
            for table in ("source_index_chunks", "source_index_generations", "source_index_fts"):
                self.assertFalse(conn.execute(
                    f"SELECT 1 FROM {table} WHERE source_version_id = ?", (vid,),
                ).fetchone())
            self.assertIsNotNone(repository.get_source(self.source_id))
        finally:
            conn.close()

    def test_archive_pagination_and_deletion_age_are_independent(self) -> None:
        ids = [repository.create_graph(title=f"分页白板 {n}") for n in range(53)]
        conn = get_connection()
        try:
            conn.execute("UPDATE knowledge_graphs SET archived_at='2000-01-01'")
            conn.commit()
        finally:
            conn.close()
        for query in ("", "&q=分页"):
            pages = [self.client.get(
                f"/api/v1/graphs?archived_only=true&limit=50&offset={offset}{query}"
            ).json()["data"] for offset in (0, 50)]
            self.assertEqual([row["id"] for page in pages for row in page], sorted(ids, reverse=True))
        for gid in ids[:2]:
            self.assertEqual(self.client.delete(f"/api/v1/graphs/{gid}").status_code, 200)
        self.assertEqual(self.client.post("/api/v1/trash/purge-expired?days=30").json()["data"]["purged"], 0)
        page = self.client.get("/api/v1/trash?limit=1&offset=1").json()["data"]
        self.assertEqual(page["total"], 2)
        self.assertEqual(page["items"], self._trash_items()[1:])
        conn = get_connection()
        try:
            conn.execute("UPDATE knowledge_graphs SET deleted_at='2000-01-01' WHERE id=?", (ids[0],))
            conn.commit()
        finally:
            conn.close()
        self.assertEqual(self.client.post("/api/v1/trash/purge-expired?days=30").json()["data"]["purged"], 1)
        self.assertEqual(self.client.delete("/api/v1/trash?confirm=true").json()["data"]["purged"], 1)
        self.assertEqual(len(repository.list_graphs(limit=100, include_archived=True)), 51)

    def test_source_purge_detaches_board_keeps_notes_and_removes_annotation_residues(self) -> None:
        note = self._create_note()
        annotation = self._create_annotation()
        gid = repository.create_graph(
            title="独立白板", source_id=self.source_id, source_version_id=self.version_id,
            raw_content="不可残留的全文", markdown_outline="用户保留的大纲",
        )
        conn = get_connection()
        try:
            conn.execute("INSERT INTO content_chunks(id,graph_id,chunk_index,text) VALUES ('chunk',?,0,'原文')", (gid,))
            conn.execute("INSERT INTO spaces(id,name) VALUES ('s','专题')")
            for kind, key in (("annotation", annotation), ("source", self.source_id), ("graph", gid)):
                conn.execute("INSERT INTO space_items(space_id,item_type,item_id) VALUES ('s',?,?)", (kind, key))
                conn.execute(
                    "INSERT INTO note_links(id,from_type,from_id,to_type,to_id) VALUES (?, ?, ?, 'note', ?)",
                    (kind, kind, key, note),
                )
            conn.commit()
            url = f"/api/v1/sources/{self.source_id}"
            self.assertEqual(self.client.delete(url).status_code, 200)
            self.assertEqual(self.client.get(url + f"/versions/{self.version_id}/content").status_code, 404)
            self.assertEqual(self.client.get("/api/v1/annotations").json()["data"]["annotations"], [])
            self.assertFalse(repository.get_graph(gid)["raw_content"])
            self.assertEqual(repository.search_graphs("不可残留的全文"), [])
            self.assertEqual(repository.list_content_chunks(gid), [])
            snapshot = self.client.get("/api/v1/workspace/snapshot").json()["data"]
            self.assertEqual([link["from_id"] for link in snapshot["note_links"]], [gid])
            from app.memory.repos import workspace_repo

            workspace_repo.replace_space_items("s", [{"item_type": "graph", "item_id": gid}])
            with self.assertRaises(ValueError):
                repository.create_graph(title="迟到的生成", source_id=self.source_id, source_version_id=self.version_id)
            self.assertEqual(self.client.post(f"/api/v1/trash/source/{self.source_id}/restore").status_code, 200)
            self.assertEqual(self.client.get("/api/v1/annotations").json()["data"]["annotations"][0]["id"], annotation)
            self.assertEqual(repository.get_graph(gid)["raw_content"], "不可残留的全文")
            self.assertEqual(len(workspace_repo.list_spaces()[0]["items"]), 3)
            self.assertEqual(len(repository.list_content_chunks(gid)), 1)
            self.assertEqual(self.client.delete(url).status_code, 200)
            self.assertEqual(self.client.delete(f"/api/v1/trash/source/{self.source_id}").status_code, 200)
            graph = repository.get_graph(gid)
            self.assertEqual(graph["markdown_outline"], "用户保留的大纲")
            for field in ("source_id", "source_version_id", "raw_content"):
                self.assertFalse(graph[field])
            for table in ("content_chunks", "source_annotations", "source_versions", "source_documents"):
                self.assertEqual(conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0], 0, table)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM standalone_notes").fetchone()[0], 1)
            self.assertEqual([r[0] for r in conn.execute("SELECT item_id FROM space_items")], [gid])
            self.assertEqual([r[0] for r in conn.execute("SELECT from_id FROM note_links")], [gid])
            self.assertFalse(conn.execute(
                "SELECT 1 FROM workspace_search_fts WHERE entity_type='annotation'"
            ).fetchone())
            self.assertFalse(conn.execute("PRAGMA foreign_key_check").fetchall())
        finally:
            conn.close()

    def test_archived_source_survives_expiry_empty_trash_and_same_name_import(self) -> None:
        from app.services.source_storage import object_path, persist_source
        from app.web.routers.trash import run_startup_trash_purge

        def upload(body):
            return persist_source(
                source_type="TXT", title="sample", source_name="sample.txt",
                content=body, raw=body.encode(), original_filename="sample.txt",
            )

        original = upload("original")
        self.source_id = original["source"]["id"]
        self.version_id = original["version"]["id"]
        annotation_id = self._create_annotation()
        self.assertTrue(repository.archive_source(self.source_id))
        conn = get_connection()
        try:
            conn.execute("UPDATE source_documents SET archived_at='2000-01-01' WHERE id=?", (self.source_id,))
            conn.commit()
        finally:
            conn.close()
        latest = upload("new edition")
        self.assertNotEqual(latest["source"]["id"], self.source_id)
        self.assertEqual(upload("new edition")["version"]["id"], latest["version"]["id"])
        self.assertEqual(run_startup_trash_purge(), 0)
        self.assertEqual(self.client.post("/api/v1/trash/purge-expired?days=30").json()["data"]["purged"], 0)
        self.assertEqual(self.client.delete("/api/v1/trash?confirm=true").json()["data"]["purged"], 0)
        self.assertEqual(self.client.post(f"/api/v1/sources/{self.source_id}/restore").status_code, 200)
        for record in (original, latest):
            version = record["version"]
            self.assertEqual(object_path(version["object_key"]).read_bytes(), version["parsed_content"].encode())
        items = self.client.get(f"/api/v1/sources/{self.source_id}/annotations").json()["data"]
        self.assertIn(annotation_id, [item["id"] for item in items])

    def test_space_restore_returns_409_on_active_name_conflict(self) -> None:
        first = self.client.post(
            "/api/v1/workspace/spaces",
            json={"name": "同名冲突空间", "color": "amber"},
        ).json()["data"]["id"]
        self.assertEqual(self.client.delete(f"/api/v1/workspace/spaces/{first}").status_code, 200)

        # Create another active space with the exact same name.
        self.client.post(
            "/api/v1/workspace/spaces",
            json={"name": "同名冲突空间", "color": "sky"},
        )
        conflict = self.client.post(f"/api/v1/trash/space/{first}/restore")
        self.assertEqual(conflict.status_code, 409, conflict.text)

    def test_trash_retention_settings_roundtrip_and_validation(self) -> None:
        initial = self.client.get("/api/v1/trash/settings")
        self.assertEqual(initial.status_code, 200)
        self.assertEqual(initial.json()["data"]["retention_days"], 30)

        updated = self.client.put("/api/v1/trash/settings", json={"retention_days": 90})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["data"]["retention_days"], 90)

        never = self.client.put("/api/v1/trash/settings", json={"retention_days": 0})
        self.assertEqual(never.status_code, 200)
        self.assertEqual(never.json()["data"]["retention_days"], 0)

        invalid = self.client.put("/api/v1/trash/settings", json={"retention_days": 15})
        self.assertEqual(invalid.status_code, 400)


if __name__ == "__main__":
    unittest.main()
