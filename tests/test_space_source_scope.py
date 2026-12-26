"""Space membership updates through the API on an isolated SQLite database."""

import os
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.web.server import create_app


OLD_ADDED_AT = "2000-01-01 00:00:00"


def source(source_id):
    return {"item_type": "source", "item_id": source_id}


class SpaceSourceScopeTests(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(config, "DATABASE_PATH", str(Path(temp) / "spaces.db")))
        self.enterContext(patch.dict(os.environ, KNOWNEXUS_SIDECAR_TOKEN="isolated"))
        init_db()
        self.client = TestClient(create_app(), headers={"X-KnowNexus-Token": "isolated"})
        self.addCleanup(self.client.close)
        self.space_id = repository.create_space("专题")["id"]
        self.path = f"/api/v1/workspace/spaces/{self.space_id}/items"
        self.note_id = repository.create_standalone_note("伴读笔记", space_id=self.space_id)["id"]
        self.hidden_note_id = repository.create_standalone_note("已删除笔记", space_id=self.space_id)["id"]
        self.graph_id = repository.create_graph("主题脉络", graph_type="markdown")
        self.assertTrue(repository.delete_standalone_note(self.hidden_note_id))
        with closing(get_connection()) as conn:
            conn.executemany(
                """INSERT INTO source_documents (id, canonical_key, title, source_type, archived_at, deleted_at)
                   VALUES (?, ?, '文档', 'text', ?, ?)""",
                [
                    ("kept", "kept", None, None),
                    ("removed", "removed", None, None),
                    ("new", "new", None, None),
                    ("older-window", "older-window", None, None),
                    ("archived", "archived", OLD_ADDED_AT, None),
                    ("trashed", "trashed", None, OLD_ADDED_AT),
                    ("unlinked-hidden", "unlinked-hidden", None, OLD_ADDED_AT),
                ],
            )
            conn.executemany(
                "INSERT INTO space_items (space_id, item_type, item_id, added_at) VALUES (?, ?, ?, ?)",
                [
                    (self.space_id, "source", item_id, OLD_ADDED_AT)
                    for item_id in ("kept", "removed", "archived", "trashed")
                ] + [(self.space_id, "graph", self.graph_id, OLD_ADDED_AT)],
            )
            conn.execute(
                "UPDATE space_items SET added_at = ? WHERE space_id = ?",
                (OLD_ADDED_AT, self.space_id),
            )
            conn.commit()

    def _members(self):
        with closing(get_connection()) as conn:
            rows = conn.execute(
                "SELECT item_type, item_id, added_at FROM space_items WHERE space_id = ?",
                (self.space_id,),
            ).fetchall()
        return {(row["item_type"], row["item_id"]): row["added_at"] for row in rows}

    def test_sources_only_preserves_other_members_and_unchanged_source_timestamps(self):
        response = self.client.put(
            self.path,
            params={"sources_only": "true"},
            json={"items": [source("kept"), source("new"), source("new"), source("unlinked-hidden")]},
        )
        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertTrue(payload["ok"])
        self.assertIsNone(payload["error"])
        self.assertEqual(
            {(item["item_type"], item["item_id"]) for item in payload["data"]["items"]},
            {("source", "kept"), ("source", "new"), ("source", "archived"),
             ("note", self.note_id), ("graph", self.graph_id)},
        )
        members = self._members()
        self.assertIsNotNone(members.pop(("source", "new")))
        self.assertEqual(
            members,
            dict.fromkeys(
                [("source", "kept"), ("source", "archived"), ("source", "trashed"),
                 ("note", self.note_id), ("note", self.hidden_note_id), ("graph", self.graph_id)],
                OLD_ADDED_AT,
            ),
        )

    def test_default_replaces_all_visible_members_and_keeps_trashed_members(self):
        response = self.client.put(self.path, json={"items": [source("new")]})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            [item["item_id"] for item in response.json()["data"]["items"]],
            ["new"],
        )
        self.assertEqual(
            set(self._members()),
            {("source", "new"), ("source", "trashed"), ("note", self.hidden_note_id)},
        )

    def test_sources_only_rejects_non_source_items_without_mutating_membership(self):
        initial = self._members()
        items = [source("new"), {"item_type": "note", "item_id": self.note_id}]
        with self.assertRaises(ValueError):
            repository.replace_space_items(self.space_id, items, sources_only=True)
        response = self.client.put(self.path, params={"sources_only": "true"}, json={"items": items})
        self.assertEqual(response.status_code, 400, response.text)
        self.assertFalse(response.json()["ok"])
        self.assertEqual(self._members(), initial)

    def test_old_window_source_deltas_keep_newer_source_and_note(self):
        stale_members = self._members()
        with closing(TestClient(create_app(), headers={"X-KnowNexus-Token": "isolated"})) as newer:
            response = newer.put(
                self.path,
                params={"sources_only": "true", "source_delta": "add"},
                json={"items": [source("new")]},
            )
            self.assertEqual(response.status_code, 200, response.text)
            response = newer.post(
                "/api/v1/workspace/notes",
                json={"space_id": self.space_id, "source_id": "new", "content": "新的资料笔记"},
            )
            self.assertEqual(response.status_code, 200, response.text)
            new_note = response.json()["data"]
        self.assertNotIn(("source", "new"), stale_members)
        self.assertNotIn(("note", new_note["id"]), stale_members)
        self.assertEqual(new_note["source_id"], "new")

        removed = self.client.put(
            self.path,
            params={"sources_only": "true", "source_delta": "remove"},
            json={"items": [source("removed"), source("older-window"), source("trashed"), source("archived")]},
        )
        self.assertEqual(removed.status_code, 200, removed.text)
        current = self._members()
        self.assertNotIn(("source", "removed"), current)
        self.assertNotIn(("source", "older-window"), current)
        self.assertIn(("source", "new"), current)

        added = self.client.put(
            self.path,
            params={"sources_only": "true", "source_delta": "add"},
            json={"items": [source("older-window"), source("kept"), source("unlinked-hidden")]},
        )
        self.assertEqual(added.status_code, 200, added.text)
        self.assertEqual(
            {(item["item_type"], item["item_id"]) for item in added.json()["data"]["items"]},
            {("source", "kept"), ("source", "new"), ("source", "older-window"), ("source", "archived"),
             ("note", self.note_id), ("note", new_note["id"]), ("graph", self.graph_id)},
        )
        members = self._members()
        self.assertIsNotNone(members.pop(("source", "older-window"), None))
        self.assertEqual(members, current)
        self.assertEqual(members[("source", "kept")], OLD_ADDED_AT)
        self.assertEqual(members[("source", "trashed")], OLD_ADDED_AT)

    def test_source_delta_rejects_invalid_query_or_items_without_mutating_membership(self):
        initial = self._members()
        with self.assertRaises(ValueError):
            repository.replace_space_items(self.space_id, [source("new")], source_delta="add")
        cases = (
            ({"source_delta": "add"}, [source("new")], 400),
            ({"sources_only": "false", "source_delta": "remove"}, [source("kept")], 400),
            ({"sources_only": "true", "source_delta": "replace"}, [source("new")], 422),
            ({"sources_only": "true", "source_delta": "add"}, [source(" ")], 400),
            ({"sources_only": "true", "source_delta": "remove"},
             [{"item_type": "note", "item_id": self.note_id}], 400),
        )
        for params, items, status in cases:
            with self.subTest(params=params, items=items):
                response = self.client.put(self.path, params=params, json={"items": items})
                self.assertEqual(response.status_code, status, response.text)
                self.assertFalse(response.json()["ok"])
                self.assertIsNone(response.json()["data"])
                self.assertEqual(self._members(), initial)
