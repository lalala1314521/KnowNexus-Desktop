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
            links = [
                tuple(row)
                for row in conn.execute(
                    """SELECT id, from_concept, to_concept, relation_type, confidence,
                              evidence, source, status
                       FROM concept_links ORDER BY id"""
                )
            ]
            link_supports = [
                tuple(row)
                for row in conn.execute(
                    """SELECT link_id, from_graph_id, from_node_id, to_graph_id, to_node_id
                       FROM concept_link_supports
                       ORDER BY link_id, from_graph_id, from_node_id, to_graph_id, to_node_id"""
                )
            ]
            return {
                "concepts": concepts,
                "aliases": aliases,
                "links": links,
                "link_supports": link_supports,
                "merge": tuple(merge),
            }
        finally:
            conn.close()

    def _insert_graph_and_node(
        self, graph_id: str, node_id: str, concept_id: str, label: str
    ) -> None:
        conn = get_connection()
        try:
            conn.execute(
                "INSERT OR IGNORE INTO knowledge_graphs (id, title) VALUES (?, ?)",
                (graph_id, f"Graph {graph_id}"),
            )
            conn.execute(
                """INSERT INTO graph_nodes (id, graph_id, label, concept_id)
                   VALUES (?, ?, ?, ?)""",
                (node_id, graph_id, label, concept_id),
            )
            conn.commit()
        finally:
            conn.close()

    def _insert_link(
        self,
        link_id: str,
        from_concept: str,
        to_concept: str,
        *,
        relation_type: str = "related",
        source: str = "embedding_similarity",
        status: str = "confirmed",
    ) -> None:
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO concept_links
                   (id, from_concept, to_concept, relation_type, confidence, evidence, source, status)
                   VALUES (?, ?, ?, ?, 0.9, 'verbatim support', ?, ?)""",
                (link_id, from_concept, to_concept, relation_type, source, status),
            )
            conn.commit()
        finally:
            conn.close()

    def _insert_link_support(
        self,
        link_id: str,
        from_graph_id: str,
        from_node_id: str,
        to_graph_id: str,
        to_node_id: str,
    ) -> None:
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO concept_link_supports
                   (link_id, from_graph_id, from_node_id, to_graph_id, to_node_id)
                   VALUES (?, ?, ?, ?, ?)""",
                (link_id, from_graph_id, from_node_id, to_graph_id, to_node_id),
            )
            conn.commit()
        finally:
            conn.close()

    def _delete_link_support(
        self,
        link_id: str,
        from_graph_id: str,
        from_node_id: str,
        to_graph_id: str,
        to_node_id: str,
    ) -> None:
        conn = get_connection()
        try:
            conn.execute(
                """DELETE FROM concept_link_supports
                   WHERE link_id = ? AND from_graph_id = ? AND from_node_id = ?
                     AND to_graph_id = ? AND to_node_id = ?""",
                (link_id, from_graph_id, from_node_id, to_graph_id, to_node_id),
            )
            conn.commit()
        finally:
            conn.close()

    def _all_link_supports(self) -> list[tuple]:
        conn = get_connection()
        try:
            return [
                tuple(row)
                for row in conn.execute(
                    """SELECT link_id, from_graph_id, from_node_id, to_graph_id, to_node_id
                       FROM concept_link_supports
                       ORDER BY link_id, from_graph_id, from_node_id, to_graph_id, to_node_id"""
                )
            ]
        finally:
            conn.close()

    def _all_links(self) -> list[tuple]:
        conn = get_connection()
        try:
            return [
                tuple(row)
                for row in conn.execute(
                    """SELECT id, from_concept, to_concept, relation_type, confidence,
                              evidence, source, status
                       FROM concept_links ORDER BY id"""
                )
            ]
        finally:
            conn.close()

    def _current_link_ids(self) -> set[str]:
        conn = get_connection()
        try:
            return {
                str(row["id"])
                for row in conn.execute("SELECT id FROM galaxy_current_links")
            }
        finally:
            conn.close()

    def _pre_support_legacy_merge(self, winner_id: str, loser_id: str) -> str:
        original_capture = concept_merge_repo._capture_before

        def capture_without_link_supports(conn, current_winner_id, current_loser_id):
            snapshot = original_capture(conn, current_winner_id, current_loser_id)
            snapshot.pop("link_supports", None)
            snapshot.pop("winner_link_supports", None)
            return snapshot

        with patch.object(
            concept_merge_repo,
            "_capture_before",
            side_effect=capture_without_link_supports,
        ):
            return self._merge(winner_id, loser_id)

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

    def test_self_link_cascade_delete_restores_links_and_supports_on_undo(self):
        winner_id = concept_repo.create_concept("Winner Concept", summary="Winner")
        loser_id = concept_repo.create_concept("Loser Concept", summary="Loser")
        peer_id = concept_repo.create_concept("Peer Concept", summary="Peer")
        other_id = concept_repo.create_concept("Other Concept", summary="Other")

        self._insert_graph_and_node("g1", "n-win-1", winner_id, "Winner")
        self._insert_graph_and_node("g2", "n-win-2", winner_id, "Winner")
        self._insert_graph_and_node("g1", "n-lose-1", loser_id, "Loser")
        self._insert_graph_and_node("g2", "n-lose-2", loser_id, "Loser")
        self._insert_graph_and_node("g1", "n-peer-1", peer_id, "Peer")
        self._insert_graph_and_node("g2", "n-other-1", other_id, "Other")

        self._insert_link("link-self", winner_id, loser_id, relation_type="related")
        self._insert_link("link-map", loser_id, peer_id, relation_type="depends_on")
        self._insert_link("link-win", winner_id, other_id, relation_type="supports")

        self._insert_link_support("link-self", "g1", "n-win-1", "g1", "n-lose-1")
        self._insert_link_support("link-self", "g2", "n-win-2", "g2", "n-lose-2")
        self._insert_link_support("link-map", "g1", "n-lose-1", "g1", "n-peer-1")
        self._insert_link_support("link-win", "g2", "n-win-2", "g2", "n-other-1")

        links_before = self._all_links()
        supports_before = self._all_link_supports()
        self.assertEqual(
            self._current_link_ids(),
            {"link-self", "link-map", "link-win"},
        )

        preview = concept_merge_repo.preview_concept_merge(winner_id, loser_id)
        self.assertEqual(preview["effects"]["self_link_support_count"], 2)
        self.assertEqual(preview["effects"]["link_support_count"], 3)

        applied = concept_merge_repo.apply_concept_merge(
            winner_id, loser_id, preview["preview_token"]
        )
        merge_id = applied["merge_id"]

        # Self-loop deletion cascades its concept_link_supports rows; mapped and
        # winner links retain their supports.
        self.assertEqual(
            [row[0] for row in self._all_links()],
            ["link-map", "link-win"],
        )
        self.assertEqual(
            self._all_link_supports(),
            [
                ("link-map", "g1", "n-lose-1", "g1", "n-peer-1"),
                ("link-win", "g2", "n-win-2", "g2", "n-other-1"),
            ],
        )
        self.assertNotIn("link-self", self._current_link_ids())

        undone = concept_merge_repo.undo_concept_merge(merge_id)
        self.assertEqual(undone["state"], "undone")
        self.assertEqual(self._all_links(), links_before)
        self.assertEqual(self._all_link_supports(), supports_before)
        self.assertEqual(
            self._current_link_ids(),
            {"link-self", "link-map", "link-win"},
        )

    def test_preview_token_becomes_stale_when_link_supports_change(self):
        winner_id = concept_repo.create_concept("Preview Winner", summary="Winner")
        loser_id = concept_repo.create_concept("Preview Loser", summary="Loser")
        peer_id = concept_repo.create_concept("Preview Peer", summary="Peer")
        other_id = concept_repo.create_concept("Preview Other", summary="Other")

        self._insert_link("link-self", winner_id, loser_id, relation_type="related")
        self._insert_link("link-map", loser_id, peer_id, relation_type="depends_on")
        self._insert_link("link-win", winner_id, other_id, relation_type="supports")

        cases = (
            ("self_link_support", "link-self", "g1", "n1", "g1", "n2"),
            ("mapped_link_support", "link-map", "g1", "n3", "g1", "n4"),
            ("winner_link_support", "link-win", "g2", "n5", "g2", "n6"),
        )
        for label, link_id, fg, fn, tg, tn in cases:
            with self.subTest(case=label):
                preview = concept_merge_repo.preview_concept_merge(winner_id, loser_id)
                self._insert_link_support(link_id, fg, fn, tg, tn)
                with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
                    concept_merge_repo.apply_concept_merge(
                        winner_id, loser_id, preview["preview_token"]
                    )
                self.assertEqual(caught.exception.code, "preview_stale")
                self.assertIsNotNone(concept_repo.get_concept(loser_id))

    def test_undo_rejects_post_merge_link_support_mutations_without_overwriting(self):
        # Case 1: adding a new support row to a remapped loser link blocks undo.
        winner_id = concept_repo.create_concept("Fence Winner 1", summary="Winner")
        loser_id = concept_repo.create_concept("Fence Loser 1", summary="Loser")
        peer_id = concept_repo.create_concept("Fence Peer 1", summary="Peer")
        self._insert_link("link-map-1", loser_id, peer_id, relation_type="depends_on")
        self._insert_link_support("link-map-1", "g1", "n1", "g1", "n2")

        merge_id = self._merge(winner_id, loser_id)
        self._insert_link_support("link-map-1", "g2", "n3", "g2", "n4")
        state_before_rejected_undo = self._merge_snapshot(merge_id)

        with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
            concept_merge_repo.undo_concept_merge(merge_id)
        self.assertEqual(caught.exception.code, "merge_after_state_changed")
        self.assertEqual(self._merge_snapshot(merge_id), state_before_rejected_undo)
        self.assertIsNone(concept_repo.get_concept(loser_id))
        self.assertIn(
            ("link-map-1", "g2", "n3", "g2", "n4"),
            self._all_link_supports(),
        )

        # Case 2: deleting a support row on a remapped link blocks undo.
        winner2_id = concept_repo.create_concept("Fence Winner 2", summary="Winner")
        loser2_id = concept_repo.create_concept("Fence Loser 2", summary="Loser")
        peer2_id = concept_repo.create_concept("Fence Peer 2", summary="Peer")
        self._insert_link("link-map-2", loser2_id, peer2_id, relation_type="depends_on")
        self._insert_link_support("link-map-2", "g1", "n10", "g1", "n11")

        merge2_id = self._merge(winner2_id, loser2_id)
        self._delete_link_support("link-map-2", "g1", "n10", "g1", "n11")
        state2_before = self._merge_snapshot(merge2_id)

        with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
            concept_merge_repo.undo_concept_merge(merge2_id)
        self.assertEqual(caught.exception.code, "merge_after_state_changed")
        self.assertEqual(self._merge_snapshot(merge2_id), state2_before)
        self.assertIsNone(concept_repo.get_concept(loser2_id))

        # Case 3: mutating supports on a surviving winner link blocks undo.
        winner3_id = concept_repo.create_concept("Fence Winner 3", summary="Winner")
        loser3_id = concept_repo.create_concept("Fence Loser 3", summary="Loser")
        other3_id = concept_repo.create_concept("Fence Other 3", summary="Other")
        self._insert_link("link-win-3", winner3_id, other3_id, relation_type="supports")
        self._insert_link_support("link-win-3", "g3", "n20", "g3", "n21")

        merge3_id = self._merge(winner3_id, loser3_id)
        self._insert_link_support("link-win-3", "g4", "n22", "g4", "n23")
        state3_before = self._merge_snapshot(merge3_id)

        with self.assertRaises(concept_merge_repo.ConceptMergeConflict) as caught:
            concept_merge_repo.undo_concept_merge(merge3_id)
        self.assertEqual(caught.exception.code, "merge_after_state_changed")
        self.assertEqual(self._merge_snapshot(merge3_id), state3_before)
        self.assertIsNone(concept_repo.get_concept(loser3_id))
        self.assertIn(
            ("link-win-3", "g4", "n22", "g4", "n23"),
            self._all_link_supports(),
        )

    def test_legacy_snapshot_without_link_supports_remains_undoable(self):
        winner_id = concept_repo.create_concept("PreSupport Winner", summary="Winner")
        loser_id = concept_repo.create_concept("PreSupport Loser", summary="Loser")
        peer_id = concept_repo.create_concept("PreSupport Peer", summary="Peer")

        self._insert_link("link-legacy-self", winner_id, loser_id, relation_type="related")
        self._insert_link("link-legacy-map", loser_id, peer_id, relation_type="depends_on")
        self._insert_link_support("link-legacy-self", "g1", "n1", "g1", "n2")
        self._insert_link_support("link-legacy-map", "g1", "n2", "g1", "n3")

        merge_id = self._pre_support_legacy_merge(winner_id, loser_id)

        conn = get_connection()
        try:
            row = conn.execute(
                "SELECT before_snapshot_json, after_sha256 FROM concept_merges WHERE id = ?",
                (merge_id,),
            ).fetchone()
            stored = json.loads(row["before_snapshot_json"])
            self.assertNotIn("link_supports", stored)
            self.assertNotIn("winner_link_supports", stored)
            snapshot = {key: value for key, value in stored.items() if key != "apply_metadata"}
            created_alias_id = (stored.get("apply_metadata") or {}).get(
                "created_canonical_alias_id"
            )
            legacy_after = concept_merge_repo._capture_after(
                conn, snapshot, created_alias_id
            )
            self.assertNotIn("link_supports", legacy_after)
            self.assertNotIn("winner_link_supports", legacy_after)
            self.assertEqual(
                concept_merge_repo._stable_sha(legacy_after),
                row["after_sha256"],
            )
        finally:
            conn.close()

        undone = concept_merge_repo.undo_concept_merge(merge_id)
        self.assertEqual(undone["state"], "undone")
        self.assertIsNotNone(concept_repo.get_concept(loser_id))
        self.assertEqual(
            [row[0] for row in self._all_links()],
            ["link-legacy-map", "link-legacy-self"],
        )
        # Existing mapped support stays intact; legacy snapshot had no self-link support saved.
        self.assertEqual(
            self._all_link_supports(),
            [("link-legacy-map", "g1", "n2", "g1", "n3")],
        )


if not ISOLATION_READY:
    raise RuntimeError("concept merge identity tests require the isolated fixture")
