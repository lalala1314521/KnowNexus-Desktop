"""Isolated merge-undo contracts for concept-ID identity policies."""

from __future__ import annotations

import json
import os
import unittest
from unittest.mock import patch

if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "concept-merge-identity-2026-10-23":
    raise unittest.SkipTest(
        "isolated merge identity contracts require their dedicated guarded runner"
    )

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("merge identity tests require an isolated concept fixture first")

from app.memory.repos import concept_merge_repo


ISOLATION_READY = True
config = _identity_fixture.config
concept_repo = _identity_fixture.concept_repo
get_connection = _identity_fixture.get_connection
init_db = _identity_fixture.init_db


class ConceptMergeIdentityTests(unittest.TestCase):
    def setUp(self):
        self._previous_database_path = config.DATABASE_PATH
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("concept identity fixture has already been cleaned up")
        self.database_path = root / f"{self._testMethodName}.sqlite3"
        config.DATABASE_PATH = str(self.database_path)
        init_db()

    def tearDown(self):
        config.DATABASE_PATH = self._previous_database_path

    def _merge(self, winner_id: str, loser_id: str) -> str:
        preview = concept_merge_repo.preview_concept_merge(winner_id, loser_id)
        applied = concept_merge_repo.apply_concept_merge(
            winner_id, loser_id, preview["preview_token"]
        )
        return applied["merge_id"]

    def _legacy_merge(self, winner_id: str, loser_id: str) -> str:
        original_capture = concept_merge_repo._capture_before

        def capture_without_identity_policy(conn, current_winner_id, current_loser_id):
            snapshot = original_capture(conn, current_winner_id, current_loser_id)
            snapshot.pop("identity_policy", None)
            return snapshot

        with patch.object(
            concept_merge_repo,
            "_capture_before",
            side_effect=capture_without_identity_policy,
        ):
            return self._merge(winner_id, loser_id)

    def _merge_snapshot(self, merge_id: str) -> dict:
        conn = get_connection()
        try:
            concepts = [
                tuple(row)
                for row in conn.execute(
                    """SELECT id, canonical_label, summary, domain_id, mention_count
                       FROM concepts ORDER BY id"""
                )
            ]
            aliases = [
                tuple(row)
                for row in conn.execute(
                    "SELECT id, concept_id, alias FROM concept_aliases ORDER BY id"
                )
            ]
            merge = conn.execute(
                """SELECT state, undone_at, after_sha256, before_snapshot_json
                   FROM concept_merges WHERE id = ?""",
                (merge_id,),
            ).fetchone()
            return {"concepts": concepts, "aliases": aliases, "merge": tuple(merge)}
        finally:
            conn.close()

    def _replace_identity_policy(self, merge_id: str, value) -> None:
        conn = get_connection()
        try:
            row = conn.execute(
                "SELECT before_snapshot_json FROM concept_merges WHERE id = ?",
                (merge_id,),
            ).fetchone()
            snapshot = json.loads(row["before_snapshot_json"])
            snapshot["identity_policy"] = value
            conn.execute(
                "UPDATE concept_merges SET before_snapshot_json = ? WHERE id = ?",
                (
                    json.dumps(
                        snapshot,
                        ensure_ascii=False,
                        sort_keys=True,
                        separators=(",", ":"),
                    ),
                    merge_id,
                ),
            )
            conn.commit()
        finally:
            conn.close()

    def test_v2_undo_ignores_unrelated_homonym_and_restores_original_loser_id(self):
        winner_id = concept_repo.create_concept(
            "Shared Homonym",
            summary="Winner meaning.",
            distinct_meaning=True,
        )
        loser_id = concept_repo.create_concept(
            "Shared Homonym",
            summary="Loser meaning.",
            distinct_meaning=True,
        )
        winner_before = concept_repo.get_concept(winner_id)
        loser_before = concept_repo.get_concept(loser_id)
        merge_id = self._merge(winner_id, loser_id)

        third_id = concept_repo.create_concept(
            "Shared Homonym",
            summary="Third meaning before edit.",
            distinct_meaning=True,
        )
        self.assertTrue(
            concept_repo.update_concept(
                third_id,
                summary="Third meaning edited after merge.",
                mention_count=23,
            )
        )
        third_after_edit = concept_repo.get_concept(third_id)

        result = concept_merge_repo.undo_concept_merge(merge_id)

        self.assertEqual(result["state"], "undone")
        self.assertEqual(concept_repo.get_concept(winner_id), winner_before)
        self.assertEqual(concept_repo.get_concept(loser_id), loser_before)
        self.assertEqual(concept_repo.get_concept(third_id), third_after_edit)

    def test_changed_winner_still_conflicts_without_restoring_loser(self):
        winner_id = concept_repo.create_concept(
            "Affected Winner", summary="Winner before merge."
        )
        loser_id = concept_repo.create_concept(
            "Affected Loser", summary="Loser before merge."
        )
        merge_id = self._merge(winner_id, loser_id)
        self.assertIsNone(concept_repo.get_concept(loser_id))
        self.assertTrue(
            concept_repo.update_concept(winner_id, summary="Winner edited after merge.")
        )
        state_before_rejected_undo = self._merge_snapshot(merge_id)

        with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
            concept_merge_repo.undo_concept_merge(merge_id)
        self.assertEqual(caught.exception.code, "merge_after_state_changed")
        self.assertEqual(self._merge_snapshot(merge_id), state_before_rejected_undo)
        self.assertEqual(
            concept_repo.get_concept(winner_id)["summary"],
            "Winner edited after merge.",
        )
        self.assertIsNone(concept_repo.get_concept(loser_id))
        self.assertEqual(
            self._merge_snapshot(merge_id)["merge"][:2],
            ("applied", None),
        )

    def test_legacy_hash_compatibility_and_unknown_identity_policies_fail_closed(self):
        legacy_winner_id = concept_repo.create_concept(
            "Legacy Winner", summary="Legacy winner meaning."
        )
        legacy_loser_id = concept_repo.create_concept(
            "Legacy Loser", summary="Legacy loser meaning."
        )
        compatible_merge_id = self._legacy_merge(legacy_winner_id, legacy_loser_id)

        conn = get_connection()
        try:
            row = conn.execute(
                "SELECT before_snapshot_json, after_sha256 FROM concept_merges WHERE id = ?",
                (compatible_merge_id,),
            ).fetchone()
            stored = json.loads(row["before_snapshot_json"])
            self.assertNotIn("identity_policy", stored)
            snapshot = {key: value for key, value in stored.items() if key != "apply_metadata"}
            created_alias_id = (stored.get("apply_metadata") or {}).get(
                "created_canonical_alias_id"
            )
            legacy_after = concept_merge_repo._capture_after(
                conn, snapshot, created_alias_id
            )
            self.assertIn("loser_canonical_label_occupant", legacy_after)
            self.assertNotIn("identity_policy", legacy_after)
            self.assertEqual(
                concept_merge_repo._stable_sha(legacy_after), row["after_sha256"]
            )
        finally:
            conn.close()

        compatible_undo = concept_merge_repo.undo_concept_merge(compatible_merge_id)
        self.assertEqual(compatible_undo["state"], "undone")
        self.assertIsNotNone(concept_repo.get_concept(legacy_loser_id))

        collision_winner_id = concept_repo.create_concept(
            "Legacy Collision Winner", summary="Winner meaning."
        )
        loser_label = "Legacy Collision Loser"
        collision_loser_id = concept_repo.create_concept(
            loser_label, summary="Loser meaning."
        )
        collision_merge_id = self._legacy_merge(
            collision_winner_id, collision_loser_id
        )
        replacement_id = concept_repo.create_concept(
            loser_label,
            summary="Independent replacement meaning.",
            distinct_meaning=True,
        )
        state_before_rejected_undo = self._merge_snapshot(collision_merge_id)

        with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
            concept_merge_repo.undo_concept_merge(collision_merge_id)
        self.assertEqual(caught.exception.code, "merge_after_state_changed")
        self.assertEqual(
            self._merge_snapshot(collision_merge_id), state_before_rejected_undo
        )
        self.assertIsNone(concept_repo.get_concept(collision_loser_id))
        self.assertEqual(
            concept_repo.get_concept(replacement_id)["summary"],
            "Independent replacement meaning.",
        )

        unknown_winner_id = concept_repo.create_concept(
            "Unknown Policy Winner", summary="Winner meaning."
        )
        unknown_loser_id = concept_repo.create_concept(
            "Unknown Policy Loser", summary="Loser meaning."
        )
        unknown_merge_id = self._merge(unknown_winner_id, unknown_loser_id)
        for unknown_policy in (None, "concept-id/v999"):
            with self.subTest(identity_policy=unknown_policy):
                self._replace_identity_policy(unknown_merge_id, unknown_policy)
                state_before_rejected_undo = self._merge_snapshot(unknown_merge_id)
                with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
                    concept_merge_repo.undo_concept_merge(unknown_merge_id)
                self.assertEqual(caught.exception.code, "merge_policy_unknown")
                self.assertEqual(
                    self._merge_snapshot(unknown_merge_id),
                    state_before_rejected_undo,
                )
                self.assertIsNone(concept_repo.get_concept(unknown_loser_id))


if not ISOLATION_READY:
    raise RuntimeError("concept merge identity tests require the isolated fixture")
