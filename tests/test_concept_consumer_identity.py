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
from app.services import domain_refresh, domains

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


if not ISOLATION_READY:
    raise RuntimeError("concept consumer contracts did not confirm import-time isolation")
