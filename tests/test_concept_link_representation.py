"""Isolated regressions for prepared cross-graph concept-link representations."""

from __future__ import annotations

import copy
import os
import sys
import unittest
from unittest.mock import patch


CASE_MARKER = "concept-link-representation-2026-10-24"
if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != CASE_MARKER:
    raise unittest.SkipTest(
        "concept-link representation regressions require their dedicated guarded runner"
    )

identity_fixture = sys.modules.get("test_concept_identity_isolated")
if identity_fixture is None or getattr(identity_fixture, "ISOLATION_READY", False) is not True:
    raise RuntimeError("the isolated concept identity fixture must install before app imports")

from app.config import config
from app.memory.database import get_connection, init_db
from app.memory.repos import concept_repo, graph_repo
from app.services import concept_alignment
from app.services.concept_embeddings import ConceptVector


ISOLATION_READY = True
FAKE_SPACE_ID = "concept-space/v1/verified/" + "a" * 64


class ConceptLinkRepresentationTests(unittest.TestCase):
    def setUp(self):
        self._previous_database_path = config.DATABASE_PATH
        self._use_database(self._testMethodName)

    def tearDown(self):
        config.DATABASE_PATH = self._previous_database_path

    def _use_database(self, suffix: str) -> None:
        isolation_root = getattr(identity_fixture, "_isolation_root", None)
        if isolation_root is None:
            raise RuntimeError("the isolated concept identity fixture has no owned temp root")
        config.DATABASE_PATH = str(isolation_root / f"{suffix}.sqlite3")
        init_db()

    def _create_pair(
        self,
        *,
        label: str,
        source_summary: str,
        target_summary: str,
    ) -> dict[str, str]:
        source_graph = graph_repo.create_graph(
            title=f"{self._testMethodName} source", graph_type="markdown"
        )
        target_graph = graph_repo.create_graph(
            title=f"{self._testMethodName} target", graph_type="markdown"
        )
        source_node = graph_repo.add_node(source_graph, label)
        target_node = graph_repo.add_node(target_graph, label)
        source_concept = concept_repo.create_concept(
            label,
            summary=source_summary,
            concept_id=f"{self._testMethodName}-source",
            distinct_meaning=bool(source_summary.strip()),
        )
        target_concept = concept_repo.create_concept(
            label,
            summary=target_summary,
            concept_id=f"{self._testMethodName}-target",
            distinct_meaning=bool(target_summary.strip()),
        )

        conn = get_connection()
        try:
            conn.executemany(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ?",
                [(source_concept, source_node), (target_concept, target_node)],
            )
            conn.commit()
        finally:
            conn.close()

        return {
            "source_graph": source_graph,
            "target_graph": target_graph,
            "source_node": source_node,
            "target_node": target_node,
            "source_concept": source_concept,
            "target_concept": target_concept,
            "label": label,
            "source_summary": source_summary,
            "target_summary": target_summary,
        }

    def _controlled_encoder(self, vectors: dict[tuple[str, str], list[float]], calls: list):
        def encode(canonical_label: str, summary: str | None) -> ConceptVector:
            normalized_summary = str(summary or "")
            calls.append((canonical_label, normalized_summary))
            key = (canonical_label, normalized_summary)
            if key not in vectors:
                raise AssertionError(f"unexpected semantic encoding input: {key!r}")
            return ConceptVector(
                list(vectors[key]),
                space_id=FAKE_SPACE_ID,
                representation_sha256=concept_repo.concept_representation_sha256(
                    canonical_label, normalized_summary
                ),
            )

        return encode

    def _link_rows(self) -> list[dict]:
        conn = get_connection()
        try:
            return [dict(row) for row in conn.execute(
                """SELECT from_concept, to_concept, confidence, source, status
                   FROM concept_links ORDER BY id"""
            ).fetchall()]
        finally:
            conn.close()

    def _resign(self, prepared: dict) -> None:
        payload = {
            "graph_id": prepared["graph_id"],
            "policy_version": prepared["policy_version"],
            "candidate_limit": prepared["candidate_limit"],
            "candidates": prepared["candidates"],
        }
        prepared["input_sha256"] = concept_alignment._canonical_sha256(payload)

    def test_same_label_different_ids_use_full_definitions_and_persist_pending_link(self):
        label = "Mercury"
        source_summary = "The innermost planet of the Solar System."
        target_summary = "A metallic chemical element with symbol Hg."
        pair = self._create_pair(
            label=label,
            source_summary=source_summary,
            target_summary=target_summary,
        )
        calls: list[tuple[str, str]] = []
        encoder = self._controlled_encoder(
            {(label, source_summary): [1.0, 0.0], (label, target_summary): [0.0, 1.0]},
            calls,
        )

        with patch.object(concept_alignment, "encode_concept_representation", side_effect=encoder):
            prepared = concept_alignment.prepare_concept_link_candidates(
                pair["source_graph"], graph_repo.get_nodes(pair["source_graph"])
            )

        self.assertEqual(calls, [(label, source_summary), (label, target_summary)])
        self.assertEqual(prepared["policy_version"], "alignment-concept-links/v2")
        self.assertEqual(len(prepared["candidates"]), 1)
        candidate = prepared["candidates"][0]
        self.assertEqual(candidate["from_concept"], pair["source_concept"])
        self.assertEqual(candidate["to_concept"], pair["target_concept"])
        self.assertEqual(
            candidate["from_representation_sha256"],
            concept_repo.concept_representation_sha256(label, source_summary),
        )
        self.assertEqual(
            candidate["to_representation_sha256"],
            concept_repo.concept_representation_sha256(label, target_summary),
        )
        self.assertEqual(candidate["similarity"], 0.0)
        self.assertEqual(candidate["confidence"], 0.55)
        self.assertEqual(candidate["status"], "pending")

        result = concept_alignment.apply_concept_link_candidates(prepared)

        self.assertEqual(result["created_count"], 1)
        self.assertEqual(self._link_rows(), [{
            "from_concept": pair["source_concept"],
            "to_concept": pair["target_concept"],
            "confidence": 0.55,
            "source": "embedding_similarity",
            "status": "pending",
        }])

    def test_blank_summary_is_lexical_only_and_never_semantically_encoded(self):
        label = "Orion"
        target_summary = "A named constellation in the night sky."
        pair = self._create_pair(
            label=label,
            source_summary="",
            target_summary=target_summary,
        )
        calls: list[tuple[str, str]] = []
        encoder = self._controlled_encoder({(label, target_summary): [1.0, 0.0]}, calls)

        with patch.object(concept_alignment, "encode_concept_representation", side_effect=encoder):
            prepared = concept_alignment.prepare_concept_link_candidates(
                pair["source_graph"], graph_repo.get_nodes(pair["source_graph"])
            )

        self.assertEqual(calls, [(label, target_summary)])
        self.assertEqual(len(prepared["candidates"]), 1)
        candidate = prepared["candidates"][0]
        self.assertEqual(candidate["from_concept"], pair["source_concept"])
        self.assertEqual(candidate["to_concept"], pair["target_concept"])
        self.assertEqual(candidate["source"], "shared_label_fragment")
        self.assertEqual(candidate["similarity"], 0.0)
        self.assertEqual(candidate["confidence"], 0.55)
        self.assertEqual(candidate["status"], "pending")
        self.assertIn("没有可比较的同空间语义向量", candidate["evidence"])
        self.assertNotIn("概念表示相似度", candidate["evidence"])

    def test_summary_label_and_deletion_changes_fail_write_cas_without_link(self):
        mutations = ("summary", "canonical_label", "delete")
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                self._use_database(f"{self._testMethodName}-{mutation}")
                pair = self._create_pair(
                    label="Cassiopeia",
                    source_summary="A northern constellation.",
                    target_summary="A character in Greek mythology.",
                )
                calls: list[tuple[str, str]] = []
                encoder = self._controlled_encoder({
                    ("Cassiopeia", "A northern constellation."): [1.0, 0.0],
                    ("Cassiopeia", "A character in Greek mythology."): [0.0, 1.0],
                }, calls)
                with patch.object(
                    concept_alignment, "encode_concept_representation", side_effect=encoder
                ):
                    prepared = concept_alignment.prepare_concept_link_candidates(
                        pair["source_graph"], graph_repo.get_nodes(pair["source_graph"])
                    )

                self.assertEqual(len(prepared["candidates"]), 1)
                if mutation == "summary":
                    self.assertTrue(concept_repo.update_concept(
                        pair["target_concept"], summary="A changed definition after selection."
                    ))
                elif mutation == "canonical_label":
                    self.assertTrue(concept_repo.update_concept(
                        pair["target_concept"], canonical_label="Cassiopeia Revised"
                    ))
                else:
                    self.assertTrue(concept_repo.delete_concept(pair["target_concept"]))

                with self.assertRaisesRegex(
                    RuntimeError, "representation changed after candidate selection"
                ):
                    concept_alignment.apply_concept_link_candidates(prepared)
                self.assertEqual(self._link_rows(), [])

    def test_v1_and_invalid_v2_representation_snapshots_fail_before_write(self):
        label = "Pleiades"
        source_summary = "An open star cluster in Taurus."
        target_summary = "A group of seven sisters in Greek myth."
        pair = self._create_pair(
            label=label,
            source_summary=source_summary,
            target_summary=target_summary,
        )
        calls: list[tuple[str, str]] = []
        encoder = self._controlled_encoder({
            (label, source_summary): [1.0, 0.0],
            (label, target_summary): [0.0, 1.0],
        }, calls)
        with patch.object(concept_alignment, "encode_concept_representation", side_effect=encoder):
            base = concept_alignment.prepare_concept_link_candidates(
                pair["source_graph"], graph_repo.get_nodes(pair["source_graph"])
            )
        self.assertEqual(len(base["candidates"]), 1)

        legacy = copy.deepcopy(base)
        legacy["policy_version"] = "alignment-concept-links/v1"
        for key in ("from_representation_sha256", "to_representation_sha256"):
            legacy["candidates"][0].pop(key, None)
        self._resign(legacy)

        missing = copy.deepcopy(base)
        missing["candidates"][0].pop("from_representation_sha256")
        self._resign(missing)

        malformed = copy.deepcopy(base)
        malformed["candidates"][0]["to_representation_sha256"] = "not-a-sha256"
        self._resign(malformed)

        rejected = (
            ("frozen_v1", legacy, "prepared concept-link candidate contract is invalid"),
            ("missing_v2_snapshot", missing, "prepared concept-link representation snapshot is invalid"),
            ("malformed_v2_snapshot", malformed, "prepared concept-link representation snapshot is invalid"),
        )
        with patch.object(
            concept_alignment,
            "encode_concept_representation",
            side_effect=AssertionError("apply must not re-encode or upgrade a prepared payload"),
        ):
            for name, prepared, message in rejected:
                with self.subTest(payload=name):
                    with self.assertRaisesRegex(ValueError, message):
                        concept_alignment.apply_concept_link_candidates(prepared)
                    self.assertEqual(self._link_rows(), [])
