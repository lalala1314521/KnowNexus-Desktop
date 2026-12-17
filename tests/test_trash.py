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

    def test_archived_source_stays_out_of_trash_and_legacy_restore_still_works(self) -> None:
        graph_id = repository.create_graph(
            title="待归档线索白板",
            description="用于回收站验证",
            source_id=self.source_id,
            source_version_id=self.version_id,
        )
        self.assertTrue(repository.archive_source(self.source_id))
        self.assertTrue(repository.archive_graph(graph_id))

        items = self._trash_items()
        types_by_id = {item["id"]: item["type"] for item in items}
        self.assertNotIn(self.source_id, types_by_id)
        self.assertEqual(self.client.delete(f"/api/v1/trash/source/{self.source_id}").status_code, 404)
        self.assertEqual(types_by_id.get(graph_id), "graph")

        self.assertEqual(
            self.client.post(f"/api/v1/trash/source/{self.source_id}/restore").status_code, 200
        )
        self.assertEqual(
            self.client.post(f"/api/v1/trash/graph/{graph_id}/restore").status_code, 200
        )
        # Re-restoring already active item returns 404.
        self.assertEqual(
            self.client.post(f"/api/v1/trash/graph/{graph_id}/restore").status_code, 404
        )

        # Re-archive and purge graph permanently.
        self.assertTrue(repository.archive_graph(graph_id))
        self.assertEqual(self.client.delete(f"/api/v1/trash/graph/{graph_id}").status_code, 200)
        self.assertIsNone(repository.get_graph(graph_id))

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
