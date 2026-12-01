"""Isolated numeric-safety contracts for concept similarity candidates."""

from __future__ import annotations

import copy
import json
import math
import os
import unittest
import uuid


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "concept-candidate-numeric-2026-10-24":
    raise unittest.SkipTest(
        "concept candidate numeric contracts require their dedicated guarded runner"
    )

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("numeric contracts require the shared isolated concept fixture first")

from app.memory import database
from app.memory.repos import concept_repo
from app.services import concept_alignment
from app.services.concept_embeddings import ConceptVector


ISOLATION_READY = True
config = _identity_fixture.config
SPACE_ID = "concept-space/v1/verified/" + ("a" * 64)


class ConceptCandidateNumericTests(unittest.TestCase):
    def setUp(self) -> None:
        previous_database_path = config.DATABASE_PATH
        isolation_root = _identity_fixture._isolation_root
        if isolation_root is None:
            raise RuntimeError("shared concept fixture has already been cleaned up")
        self.database_path = isolation_root / f"{self._testMethodName}-{uuid.uuid4().hex}.sqlite3"
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_database_path)
        config.DATABASE_PATH = str(self.database_path)
        database.init_db()

    @staticmethod
    def _encoded_vector_blob(values: list[float]) -> bytes:
        # json.loads accepts these non-standard numeric tokens, matching the
        # persisted-corruption boundary under test without invoking an encoder.
        return json.dumps(values, separators=(",", ":"), allow_nan=True).encode("utf-8")

    def _store_concept_vector(
        self,
        concept_id: str,
        label: str,
        summary: str,
        values: list[float],
    ) -> dict[str, str]:
        created_id = concept_repo.create_concept(
            label,
            summary=summary,
            concept_id=concept_id,
            distinct_meaning=True,
        )
        self.assertEqual(created_id, concept_id)
        representation_sha = concept_repo.concept_representation_sha256(label, summary)
        alias = f"candidate-alias-{concept_id}"
        concept_repo.add_concept_alias(concept_id, alias)

        conn = database.get_connection(str(config.DATABASE_PATH))
        try:
            cursor = conn.execute(
                """UPDATE concepts
                   SET embedding = ?, embedding_space = ?, embedding_text_sha256 = ?
                   WHERE id = ?""",
                (
                    self._encoded_vector_blob(values),
                    SPACE_ID,
                    representation_sha,
                    concept_id,
                ),
            )
            if cursor.rowcount != 1:
                raise AssertionError("synthetic concept vector row was not updated")
            conn.commit()
        finally:
            conn.close()

        return {
            "id": concept_id,
            "label": label,
            "summary": summary,
            "alias": alias,
            "representation_sha256": representation_sha,
        }

    @staticmethod
    def _query_vector(values: list[float]) -> ConceptVector:
        representation_sha = concept_repo.concept_representation_sha256(
            "synthetic query", "controlled query representation"
        )
        return ConceptVector(
            values,
            space_id=SPACE_ID,
            representation_sha256=representation_sha,
        )

    @staticmethod
    def _read_identity_and_blob_rows(concept_ids: list[str]) -> list[tuple]:
        placeholders = ",".join("?" for _ in concept_ids)
        conn = database.get_connection(str(config.DATABASE_PATH))
        try:
            rows = conn.execute(
                f"""SELECT id, embedding, embedding_space, embedding_text_sha256
                    FROM concepts WHERE id IN ({placeholders}) ORDER BY id""",
                tuple(concept_ids),
            ).fetchall()
            return [
                (
                    row["id"],
                    bytes(row["embedding"] or b""),
                    row["embedding_space"],
                    row["embedding_text_sha256"],
                )
                for row in rows
            ]
        finally:
            conn.close()

    def test_corrupt_persisted_vectors_do_not_displace_finite_top_k_or_hide_aliases(self):
        corrupt_values = {
            "bad-00-nan": [float("nan"), 0.0],
            "bad-01-positive-infinity": [float("inf"), 0.0],
            "bad-02-negative-infinity": [float("-inf"), 0.0],
            "bad-03-zero": [0.0, 0.0],
            "bad-04-norm-overflow": [1e308, 1e308],
            "bad-05-dimension": [1.0, 0.0, 0.0],
        }
        stored: dict[str, dict[str, str]] = {}
        for concept_id, vector in corrupt_values.items():
            stored[concept_id] = self._store_concept_vector(
                concept_id,
                f"Corrupt candidate {concept_id}",
                f"Definition for {concept_id}",
                vector,
            )

        stored["good-positive"] = self._store_concept_vector(
            "good-positive",
            "Valid positive candidate",
            "A controlled valid positive-direction definition.",
            [1.0, 0.0],
        )
        stored["good-negative"] = self._store_concept_vector(
            "good-negative",
            "Valid negative candidate",
            "A controlled valid negative-direction definition.",
            [-1.0, 0.0],
        )
        target_ids = list(stored)

        for concept_id, details in stored.items():
            row = concept_repo.get_concept(concept_id)
            self.assertIsNotNone(row)
            self.assertEqual(row["embedding_space"], SPACE_ID)
            self.assertEqual(
                row["embedding_text_sha256"], details["representation_sha256"]
            )
        before = self._read_identity_and_blob_rows(target_ids)

        for concept_id, details in stored.items():
            alias_match = concept_repo.find_concept_by_alias(details["alias"])
            self.assertIsNotNone(alias_match)
            self.assertEqual(alias_match["id"], concept_id)

        results = concept_alignment._top_candidates(
            self._query_vector([1.0, 0.0]),
            top_k=2,
        )
        self.assertEqual(
            [candidate["id"] for candidate, _score in results],
            ["good-positive", "good-negative"],
        )
        self.assertEqual([score for _candidate, score in results], [1.0, -1.0])
        self.assertTrue(all(math.isfinite(score) for _candidate, score in results))

        after = self._read_identity_and_blob_rows(target_ids)
        self.assertEqual(after, before)

    def test_invalid_queries_and_mutated_local_snapshot_cannot_pollute_valid_top_k(self):
        self._store_concept_vector(
            "cache-first",
            "Cache-first valid concept",
            "A controlled positive-direction definition.",
            [1.0, 0.0],
        )
        self._store_concept_vector(
            "cache-negative",
            "Cache negative valid concept",
            "A controlled negative-direction definition.",
            [-1.0, 0.0],
        )
        target_ids = ["cache-first", "cache-negative"]
        before = self._read_identity_and_blob_rows(target_ids)

        normal_results = concept_alignment._top_candidates(
            self._query_vector([1.0, 0.0]),
            top_k=2,
        )
        self.assertEqual(
            [candidate["id"] for candidate, _score in normal_results],
            ["cache-first", "cache-negative"],
        )
        self.assertEqual([score for _candidate, score in normal_results], [1.0, -1.0])

        invalid_queries = (
            [float("nan"), 0.0],
            [float("inf"), 0.0],
            [float("-inf"), 0.0],
            [0.0, 0.0],
            [1e308, 1e308],
        )
        for values in invalid_queries:
            with self.subTest(query=values):
                self.assertEqual(
                    concept_alignment._top_candidates(
                        self._query_vector(values),
                        top_k=2,
                    ),
                    [],
                )

        snapshot = concept_alignment._load_concept_candidate_snapshot()
        cached_candidate = next(
            entry for entry in snapshot if entry["id"] == "cache-first"
        )
        self.assertIs(cached_candidate["_embedding_representation_valid"], True)
        invalid_cached_vectors = (
            [float("nan"), 0.0],
            [0.0, 0.0],
            [1e308, 1e308],
            [1.0, 0.0, 0.0],
        )
        for corrupt_vector in invalid_cached_vectors:
            with self.subTest(cached_vector=corrupt_vector):
                local_snapshot = copy.deepcopy(snapshot)
                local_candidate = next(
                    entry for entry in local_snapshot if entry["id"] == "cache-first"
                )
                local_candidate["_candidate_vector"] = corrupt_vector
                # Keep the already-loaded validity metadata true: ranking must
                # still validate the numeric vector held by this local snapshot.
                self.assertIs(local_candidate["_embedding_representation_valid"], True)
                query = self._query_vector([1.0, 0.0])
                query.candidate_snapshot = local_snapshot
                results = concept_alignment._top_candidates(query, top_k=2)
                self.assertEqual(
                    [candidate["id"] for candidate, _score in results],
                    ["cache-negative"],
                )
                self.assertEqual([score for _candidate, score in results], [-1.0])
                self.assertTrue(all(math.isfinite(score) for _candidate, score in results))

        after = self._read_identity_and_blob_rows(target_ids)
        self.assertEqual(after, before)


if not ISOLATION_READY:
    raise RuntimeError("concept candidate numeric isolation did not finish before application imports")
