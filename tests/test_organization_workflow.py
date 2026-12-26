"""Organization inbox HTTP workflows using isolated SQLite and synthetic records."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from threading import Barrier

from fastapi.testclient import TestClient

from app.memory.database import get_connection
from app.memory.repos import workspace_repo
from app.web.server import create_app
from tests.test_action_proposals import BASE, ProposalFixture


ORGANIZATION = "/organization"
SOURCE_TITLE = "星图研究报告 - example.org"
SUGGESTED_TITLE = "星图研究报告"
SPACE_ID = "star-study"
NOTE_TEXT = "整理摘录：[[source:doc|星图研究报告]]"


class OrganizationWorkflowTests(ProposalFixture):
    def setUp(self):
        super().setUp()
        self.sql(
            """UPDATE source_documents
               SET title = ?, source_type = 'url', source_name = 'https://example.org/report'
               WHERE id = 'doc'""",
            (SOURCE_TITLE,),
        )
        workspace_repo.create_space("星图研究", space_id=SPACE_ID)
        self.note_id = workspace_repo.create_standalone_note(NOTE_TEXT, title="读书随记")["id"]

    def sql(self, statement, params=()):
        with closing(get_connection()) as connection:
            rows = connection.execute(statement, params).fetchall()
            connection.commit()
            return [tuple(row) for row in rows]

    def scan(self):
        return self.post(ORGANIZATION + "/scan", {})

    def suggestions(self):
        items = self.scan()["items"]
        result = {}
        for kind in ("title", "space", "link"):
            matches = [item for item in items if item["kind"] == kind and item["actionable"]]
            self.assertEqual(len(matches), 1, items)
            result[kind] = matches[0]
        return result

    def apply(self, ids, *, confirmed=True, status=200):
        return self.post(ORGANIZATION + "/apply", {"ids": ids, "confirmed": confirmed}, status)

    def undo(self, batch_id, *, confirmed=True, status=200):
        return self.post(ORGANIZATION + "/undo", {"id": batch_id, "confirmed": confirmed}, status)

    def state(self):
        title = self.sql("SELECT title FROM source_documents WHERE id = 'doc'")[0][0]
        note = self.sql("SELECT source_id FROM standalone_notes WHERE id = ?", (self.note_id,))[0][0]
        members = self.sql(
            "SELECT item_id FROM space_items WHERE space_id = ? AND item_type = 'source' ORDER BY item_id",
            (SPACE_ID,),
        )
        return title, note, [member[0] for member in members]

    def rename_source(self, title):
        response = self.client.patch("/api/v1/sources/doc", json={"title": title})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["data"]["title"], title)

    def test_scan_is_read_only_and_only_selected_item_is_applied(self):
        initial = self.state()
        suggestions = self.suggestions()
        self.assertEqual(self.suggestions(), suggestions)
        self.assertEqual(self.state(), initial)
        self.assertEqual(self.scan()["history"], [])
        self.assertEqual(initial, (SOURCE_TITLE, None, []))
        fields = {
            "id", "kind", "label", "subject", "before", "after", "reason", "actionable",
            "source_id", "version_id", "other_id", "other_version_id",
        }
        for item in suggestions.values():
            self.assertTrue(fields.issubset(item), item)
            self.assertEqual(item["source_id"], "doc")
            self.assertTrue(item["reason"])
        self.assertEqual(len({item["id"] for item in suggestions.values()}), 3)

        batch = self.apply([suggestions["link"]["id"]])
        self.assertEqual(len(batch["items"]), 1)
        self.assertEqual(self.state(), (SOURCE_TITLE, "doc", []))
        self.assertEqual([item["id"] for item in self.scan()["history"]], [batch["id"]])

    def test_authentication_explicit_confirmation_and_input_validation(self):
        item_id = self.suggestions()["title"]["id"]
        initial = self.state()
        with closing(TestClient(self.app)) as anonymous:
            for path, body in (
                ("/scan", {}),
                ("/apply", {"ids": [item_id], "confirmed": True}),
                ("/dismiss", {"id": item_id}),
                ("/undo", {"id": item_id, "confirmed": True}),
            ):
                with self.subTest(path=path):
                    response = anonymous.post(BASE + ORGANIZATION + path, json=body)
                    self.assertEqual(response.status_code, 401, response.text)
        for path, body in (
            ("/scan", {"apply": True}),
            ("/apply", {"ids": [], "confirmed": True}),
            ("/apply", {"ids": [item_id]}),
            ("/apply", {"ids": [item_id], "confirmed": "true"}),
            ("/apply", {"ids": [item_id], "confirmed": True, "title": "绕过预览"}),
            ("/dismiss", {}),
            ("/undo", {"id": item_id, "confirmed": 1}),
        ):
            with self.subTest(path=path, body=body):
                self.post(ORGANIZATION + path, body, 422)
        self.apply([item_id], confirmed=False, status=409)
        self.assertEqual(self.state(), initial)
        self.assertEqual(self.scan()["history"], [])

    def test_batch_undo_survives_new_app_and_suppresses_identical_suggestions(self):
        initial = self.state()
        suggestions = self.suggestions()
        batch = self.apply([item["id"] for item in suggestions.values()])
        self.assertTrue(batch["created_at"])
        self.assertIsNone(batch["undone_at"])
        self.assertEqual(len(batch["items"]), 3)
        self.assertEqual(self.state(), (SUGGESTED_TITLE, "doc", ["doc"]))
        unrelated_note = workspace_repo.create_standalone_note("后来写下的内容")["id"]

        self.client.close()
        self.client = TestClient(create_app(), headers={"X-KnowNexus-Token": "isolated"})
        self.addCleanup(self.client.close)
        self.assertEqual([row["id"] for row in self.scan()["history"]], [batch["id"]])
        self.undo(batch["id"], confirmed=False, status=409)
        result = self.undo(batch["id"])
        self.assertEqual(result["id"], batch["id"])
        self.assertTrue(result["undone_at"])
        self.assertEqual(self.state(), initial)
        self.assertIn(unrelated_note, {note["id"] for note in workspace_repo.list_standalone_notes()})
        after = self.scan()
        self.assertFalse(any(item["actionable"] for item in after["items"]))
        self.assertTrue(after["history"][0]["undone_at"])
        self.undo(batch["id"], status=409)
        self.assertEqual(self.state(), initial)

    def test_new_source_version_invalidates_old_batch(self):
        suggestions = self.suggestions()
        self.sql("UPDATE source_documents SET current_version_id = 'v1' WHERE id = 'doc'")
        initial = self.state()
        self.apply([suggestions["title"]["id"], suggestions["link"]["id"]], status=409)
        self.assertEqual(self.state(), initial)
        self.assertEqual(self.scan()["history"], [])

    def test_space_edit_from_another_window_invalidates_batch_without_partial_writes(self):
        suggestions = self.suggestions()
        with closing(TestClient(self.app, headers={"X-KnowNexus-Token": "isolated"})) as other_window:
            response = other_window.put(
                f"/api/v1/workspace/spaces/{SPACE_ID}/items",
                params={"sources_only": "true", "source_delta": "add"},
                json={"items": [{"item_type": "source", "item_id": "doc"}]},
            )
            self.assertEqual(response.status_code, 200, response.text)
        self.apply([suggestions["title"]["id"], suggestions["space"]["id"], suggestions["link"]["id"]], status=409)
        self.assertEqual(self.state(), (SOURCE_TITLE, None, ["doc"]))
        self.assertEqual(self.scan()["history"], [])

    def test_user_edit_prevents_whole_batch_undo(self):
        batch = self.apply([item["id"] for item in self.suggestions().values()])
        self.rename_source("用户新改的资料标题")
        self.undo(batch["id"], status=409)
        self.assertEqual(self.state(), ("用户新改的资料标题", "doc", ["doc"]))
        self.assertIsNone(self.scan()["history"][0]["undone_at"])

    def test_repeated_dismiss_is_stable_but_a_changed_title_can_be_suggested(self):
        dismissed = self.suggestions()["title"]["id"]
        for _ in range(2):
            self.post(ORGANIZATION + "/dismiss", {"id": dismissed})
            self.assertFalse(any(item["kind"] == "title" and item["actionable"] for item in self.scan()["items"]))
            self.assertEqual(self.state(), (SOURCE_TITLE, None, []))

        self.rename_source("星图研究报告修订版 - example.org")
        candidates = [item for item in self.scan()["items"] if item["kind"] == "title" and item["actionable"]]
        self.assertEqual(len(candidates), 1)
        self.assertNotEqual(candidates[0]["id"], dismissed)
        self.assertEqual(self.state(), ("星图研究报告修订版 - example.org", None, []))

    def test_concurrent_apply_and_undo_are_single_use(self):
        ids = [item["id"] for item in self.suggestions().values()]

        def race(path, body):
            ready = Barrier(2)

            def submit(_):
                with closing(TestClient(self.app, headers={"X-KnowNexus-Token": "isolated"})) as client:
                    ready.wait(timeout=5)
                    return client.post(BASE + ORGANIZATION + path, json=body)

            with ThreadPoolExecutor(max_workers=2) as workers:
                responses = list(workers.map(submit, range(2)))
            self.assertEqual(sorted(response.status_code for response in responses), [200, 409])
            return next(response.json()["data"] for response in responses if response.status_code == 200)

        batch = race("/apply", {"ids": ids, "confirmed": True})
        self.assertEqual(self.state(), (SUGGESTED_TITLE, "doc", ["doc"]))
        self.assertEqual(len(self.scan()["history"]), 1)
        undone = race("/undo", {"id": batch["id"], "confirmed": True})
        self.assertTrue(undone["undone_at"])
        self.assertEqual(self.state(), (SOURCE_TITLE, None, []))
