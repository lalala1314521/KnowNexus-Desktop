"""Isolated consumer contracts for homonymous concept identities."""

from __future__ import annotations

import hashlib
import json
import os
import sys
import types
import unittest
import uuid
from unittest.mock import patch


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "concept-consumer-identity-2026-10-24":
    raise unittest.SkipTest(
        "concept consumer identity contracts require their dedicated guarded runner"
    )

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("consumer contracts require the shared isolated concept fixture first")

from app.memory import database, repository
from app.services import anki_export, domain_refresh, domains, review

ISOLATION_READY = True
config = _identity_fixture.config


class ConceptConsumerIdentityTests(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_database_path = config.DATABASE_PATH
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("shared concept fixture has already been cleaned up")
        self.database_path = root / f"{self._testMethodName}-{uuid.uuid4().hex}.sqlite3"
        self.addCleanup(setattr, config, "DATABASE_PATH", self._previous_database_path)
        config.DATABASE_PATH = str(self.database_path)
        database.init_db()

        previous_sessions = dict(review._sessions)
        review._sessions.clear()
        self.addCleanup(self._restore_sessions, previous_sessions)

    @staticmethod
    def _restore_sessions(previous: dict) -> None:
        review._sessions.clear()
        review._sessions.update(previous)

    @staticmethod
    def _create_concept(
        concept_id: str,
        label: str,
        summary: str,
        *,
        domain_id: str | None = None,
    ) -> str:
        return repository.create_concept(
            label,
            summary=summary,
            domain_id=domain_id,
            concept_id=concept_id,
            distinct_meaning=True,
        )

    @staticmethod
    def _database_state(database_path: str) -> tuple[tuple, tuple]:
        conn = database.get_connection(database_path)
        try:
            domains_before = tuple(
                tuple(row)
                for row in conn.execute(
                    """SELECT id, name, color, concept_count, owner_kind, generated_key
                         FROM domains ORDER BY id"""
                ).fetchall()
            )
            concepts_before = tuple(
                tuple(row)
                for row in conn.execute(
                    "SELECT id, canonical_label, domain_id FROM concepts ORDER BY id"
                ).fetchall()
            )
            return domains_before, concepts_before
        finally:
            conn.close()

    def test_legacy_domain_adapter_keeps_homonym_clusters_distinct_and_reuses_them(self):
        manual_domain_id = repository.create_domain("同名领域")
        manual_concept_id = self._create_concept(
            "manual-member", "人工成员", "人工管理的成员", domain_id=manual_domain_id
        )
        concept_ids = (
            self._create_concept("homonym-a", "同名领域", "含义甲"),
            self._create_concept("homonym-b", "同名领域", "含义乙"),
        )

        first = domains.refresh_domains()
        first_by_id = {row["id"]: row for row in first}
        self.assertEqual(len(first), 2)
        self.assertEqual(set(first_by_id), {
            repository.get_concept(concept_id)["domain_id"] for concept_id in concept_ids
        })
        self.assertEqual(len(set(first_by_id)), 2)
        self.assertTrue(all(row["name"] == "同名领域" for row in first))
        self.assertTrue(all(row["concept_count"] == 1 for row in first))
        self.assertTrue(all(
            set(row) == {"id", "name", "color", "concept_count"}
            for row in first
        ))
        self.assertNotIn(manual_domain_id, first_by_id)
        self.assertEqual(
            repository.get_concept(manual_concept_id)["domain_id"], manual_domain_id
        )

        second = domains.refresh_domains()
        self.assertEqual({row["id"] for row in second}, set(first_by_id))
        self.assertTrue(all(row["concept_count"] == 1 for row in second))
        conn = database.get_connection(self.database_path)
        try:
            generated_count = conn.execute(
                "SELECT COUNT(*) FROM domains WHERE owner_kind = 'generated'"
            ).fetchone()[0]
            manual_owner = conn.execute(
                "SELECT owner_kind FROM domains WHERE id = ?", (manual_domain_id,)
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(generated_count, 2)
        self.assertNotEqual(manual_owner, "generated")

    def test_domain_adapter_uses_captured_path_and_rejects_stale_input_atomically(self):
        concept_ids = (
            self._create_concept("domain-a", "断开簇", "定义甲"),
            self._create_concept("domain-b", "断开簇", "定义乙"),
        )
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("shared concept fixture has already been cleaned up")
        alternate_path = root / f"config-drift-{uuid.uuid4().hex}.sqlite3"
        expected_database_path = str(self.database_path.resolve())
        state_after_input_change: dict[str, tuple[tuple, tuple]] = {}
        compute_domain_plan = domain_refresh.compute_domain_plan

        def compute_then_change_label(snapshot):
            self.assertEqual(
                snapshot.database_path,
                domain_refresh.repo.canonical_database_path(expected_database_path),
            )
            plan = compute_domain_plan(snapshot)
            conn = database.get_connection(snapshot.database_path)
            try:
                conn.execute(
                    "UPDATE concepts SET canonical_label = ? WHERE id = ?",
                    ("变更后的簇", concept_ids[0]),
                )
                conn.commit()
            finally:
                conn.close()
            config.DATABASE_PATH = str(alternate_path)
            state_after_input_change["database"] = self._database_state(
                snapshot.database_path
            )
            return plan

        with patch.object(
            domain_refresh, "compute_domain_plan", side_effect=compute_then_change_label
        ):
            with self.assertRaises(domain_refresh.DomainInputChanged):
                domains.refresh_domains()

        self.assertIn("database", state_after_input_change)
        self.assertEqual(
            self._database_state(expected_database_path),
            state_after_input_change["database"],
        )
        self.assertFalse(alternate_path.exists())

    def test_socratic_session_roundtrip_keeps_homonym_neighbors_by_id(self):
        target_id = self._create_concept("target", "目标概念", "目标定义")
        neighbor_a = self._create_concept("neighbor-a", "同名邻居", "含义甲")
        neighbor_b = self._create_concept("neighbor-b", "同名邻居", "含义乙")
        neighbor_c = self._create_concept("neighbor-c", "第三邻居", "含义丙")
        neighbor_d = self._create_concept("neighbor-d", "第四邻居", "超出三项")
        rejected_id = self._create_concept("neighbor-rejected", "拒绝邻居", "不应入题")

        link = repository.create_concept_link
        link(target_id, rejected_id, "related", 1.0, status="rejected")
        link(target_id, neighbor_a, "related", 0.99, status="confirmed")
        link(target_id, neighbor_a, "contrast", 0.98, status="confirmed")
        link(target_id, neighbor_b, "related", 0.97, status="pending")
        link(target_id, neighbor_c, "related", 0.96, status="confirmed")
        link(target_id, neighbor_d, "related", 0.95, status="confirmed")

        due = [{
            "id": "synthetic-review-id",
            "concept_id": target_id,
            "graph_title": "合成复习图",
            "cycle_id": "synthetic-cycle",
        }]
        with patch.object(repository, "get_due_review", return_value=due):
            session = review.create_review_session(mode="socratic", count=1)

        review._sessions.pop(session["id"], None)
        persisted = review.get_session(session["id"])
        self.assertEqual(persisted, session)
        item = persisted["items"][0]
        self.assertEqual(item["concept_id"], target_id)
        self.assertEqual(
            item["meta"]["neighbor_concept_ids"],
            [neighbor_a, neighbor_b, neighbor_c],
        )
        self.assertEqual(
            [neighbor["concept_id"] for neighbor in item["neighbor_concepts"]],
            [neighbor_a, neighbor_b, neighbor_c],
        )
        self.assertEqual(sum(
            neighbor["concept_id"] == neighbor_a
            for neighbor in item["neighbor_concepts"]
        ), 1)
        self.assertIn("待核对关联", item["prompt"])
        self.assertNotIn(rejected_id, item["prompt"])
        self.assertNotIn("拒绝邻居", item["prompt"])
        self.assertNotIn(neighbor_d, item["prompt"])
        self.assertNotIn("第四邻居", item["prompt"])
        self.assertIn(neighbor_a, item["prompt"])
        self.assertIn(neighbor_b, item["prompt"])

    @staticmethod
    def _fake_genanki() -> types.ModuleType:
        module = types.ModuleType("genanki")

        class FakeModel:
            def __init__(self, model_id, name, fields, templates):
                self.model_id = model_id
                self.name = name
                self.fields = fields
                self.templates = templates

        class FakeNote:
            def __init__(self, *, model, fields, guid):
                self.model = model
                self.fields = list(fields)
                self.guid = guid

        class FakeDeck:
            def __init__(self, deck_id, name):
                self.deck_id = deck_id
                self.name = name
                self.notes = []

            def add_note(self, note):
                self.notes.append(note)

        class FakePackage:
            write_calls = 0

            def __init__(self, deck):
                self.deck = deck

            def write_to_file(self, stream):
                type(self).write_calls += 1
                payload = {
                    "field_names": [field["name"] for field in self.deck.notes[0].model.fields],
                    "notes": [
                        {"guid": note.guid, "fields": note.fields}
                        for note in self.deck.notes
                    ],
                }
                stream.write(json.dumps(payload, ensure_ascii=False).encode("utf-8"))

        def guid_for(*parts):
            payload = json.dumps(parts, ensure_ascii=False, separators=(",", ":"))
            return hashlib.sha256(payload.encode("utf-8")).hexdigest()

        module.Model = FakeModel
        module.Note = FakeNote
        module.Deck = FakeDeck
        module.Package = FakePackage
        module.guid_for = guid_for
        return module

    def test_anki_export_uses_stable_id_guids_and_escaped_two_field_content(self):
        concepts = [
            {
                "id": " concept<a>& ",
                "canonical_label": "Same <label>&\nSecond line",
                "summary": "<script>alert('x')</script>\nsecond & value",
            },
            {
                "id": "concept-b",
                "canonical_label": "Same <label>&\nSecond line",
                "summary": "<script>alert('x')</script>\nsecond & value",
            },
        ]
        reordered_and_edited = [
            {"id": "concept-b", "canonical_label": "Renamed B", "summary": "Edited B"},
            {"id": " concept<a>& ", "canonical_label": "Renamed A", "summary": "Edited A"},
        ]
        fake_genanki = self._fake_genanki()
        with patch.dict(sys.modules, {"genanki": fake_genanki}):
            with patch.object(
                repository, "list_concepts", side_effect=[concepts, reordered_and_edited]
            ) as list_concepts:
                first = json.loads(anki_export.build_apkg_bytes().decode("utf-8"))
                second = json.loads(anki_export.build_apkg_bytes().decode("utf-8"))

        self.assertEqual(list_concepts.call_args_list[0].kwargs, {"limit": 500})
        self.assertEqual(list_concepts.call_args_list[1].kwargs, {"limit": 500})
        self.assertEqual(fake_genanki.Package.write_calls, 2)
        self.assertEqual(first["field_names"], ["Front", "Back"])
        self.assertTrue(all(len(note["fields"]) == 2 for note in first["notes"]))
        self.assertEqual(len({note["guid"] for note in first["notes"]}), 2)
        self.assertEqual(first["notes"][0]["fields"][1], first["notes"][1]["fields"][1])
        self.assertNotEqual(first["notes"][0]["fields"][0], first["notes"][1]["fields"][0])
        front_a = first["notes"][0]["fields"][0]
        front_b = first["notes"][1]["fields"][0]
        back_a = first["notes"][0]["fields"][1]
        self.assertIn("Same &lt;label&gt;&amp;<br>Second line", front_a)
        self.assertIn("概念 ID： concept&lt;a&gt;&amp; ", front_a)
        self.assertIn("概念 ID：concept-b", front_b)
        self.assertNotIn("script", front_a)
        self.assertNotIn("alert", front_a)
        self.assertNotIn("second &amp; value", front_a)
        self.assertEqual(
            back_a,
            "&lt;script&gt;alert(&#x27;x&#x27;)&lt;/script&gt;<br>second &amp; value",
        )

        first_guids = {
            concept["id"]: note["guid"]
            for concept, note in zip(concepts, first["notes"])
        }
        second_guids = {
            concept["id"]: note["guid"]
            for concept, note in zip(reordered_and_edited, second["notes"])
        }
        self.assertEqual(first_guids, second_guids)
        self.assertEqual(
            first_guids[" concept<a>& "],
            fake_genanki.guid_for("knownexus-concept/v1", " concept<a>& "),
        )

    def test_anki_export_rejects_missing_blank_or_non_string_ids_before_package_write(self):
        invalid_concepts = (
            {},
            {"id": None},
            {"id": ""},
            {"id": " \t\n"},
            {"id": 123},
            {"id": object()},
        )
        for concept in invalid_concepts:
            with self.subTest(concept=repr(concept)):
                fake_genanki = self._fake_genanki()
                with patch.dict(sys.modules, {"genanki": fake_genanki}):
                    with patch.object(repository, "list_concepts", return_value=[concept]):
                        with self.assertRaises(ValueError):
                            anki_export.build_apkg_bytes()
                self.assertEqual(fake_genanki.Package.write_calls, 0)


if not ISOLATION_READY:
    raise RuntimeError("concept consumer contracts did not confirm import-time isolation")
