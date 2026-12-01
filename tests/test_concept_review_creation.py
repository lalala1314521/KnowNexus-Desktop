"""Synthetic SQLite contracts for explicit creation from a concept review."""

from __future__ import annotations

import sqlite3
import unittest
import uuid
import os

if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "concept-review-creation-2026-10-23":
    raise unittest.SkipTest(
        "isolated concept review contracts require their dedicated guarded runner"
    )

from pydantic import ValidationError

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("review creation tests require an isolated concept fixture first")

from app.memory.repos import concept_alignment_review_repo as review_repo
from app.memory.repos import concept_repo
from app.web.schemas import ConceptAlignmentReviewResolveRequest


ISOLATION_READY = True

config = _identity_fixture.config
get_connection = _identity_fixture.get_connection
init_db = _identity_fixture.init_db


class ConceptReviewCreationTests(unittest.TestCase):
    def setUp(self):
        self._previous_database_path = config.DATABASE_PATH
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("concept identity fixture has already been cleaned up")
        self.database_path = root / f"{self._testMethodName}.sqlite3"
        config.DATABASE_PATH = str(self.database_path)
        init_db()
        self._fixture_index = 0

    def tearDown(self):
        config.DATABASE_PATH = self._previous_database_path

    def _new_review(
        self,
        *,
        label: str = "Synthetic source concept",
        note: str = "Synthetic source definition.",
        candidate_ids: list[str] | None = None,
    ) -> dict:
        self._fixture_index += 1
        graph_id = uuid.uuid4().hex[:12]
        node_id = uuid.uuid4().hex[:12]
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                """INSERT INTO knowledge_graphs
                   (id, title, graph_type, raw_content)
                   VALUES (?, ?, 'markdown', '')""",
                (graph_id, f"Synthetic concept review {self._fixture_index}"),
            )
            conn.execute(
                """INSERT INTO graph_nodes
                   (id, graph_id, label, note, node_type, relation_type,
                    relation_status, evidence, related_nodes, order_index, created_by)
                   VALUES (?, ?, ?, ?, 'concept', 'related', 'pending', '', '[]', 0, 'test')""",
                (node_id, graph_id, label, note),
            )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()

        pending = concept_repo.ensure_pending_alignment(
            graph_id=graph_id,
            node_id=node_id,
            expected_label=label,
            expected_note=note,
            reason="pending_alias_review",
            candidates=[{"concept_id": item} for item in (candidate_ids or [])],
            policy_version=concept_repo.ALIGNMENT_POLICY_VERSION,
        )
        if not pending.get("review_id"):
            raise AssertionError(f"synthetic review was not created: {pending}")
        return {
            "graph_id": graph_id,
            "node_id": node_id,
            "review_id": pending["review_id"],
            "label": label,
            "note": note,
        }

    def _create_preview_token(self, review_id: str) -> str:
        detail = review_repo.get_concept_alignment_review(review_id)
        self.assertIsNotNone(detail)
        self.assertTrue(detail["can_create"], detail.get("create_blocked_reason"))
        token = detail.get("create_preview_token")
        self.assertIsInstance(token, str)
        self.assertEqual(len(token), 64)
        return token

    def _resolve_create(self, review_id: str, token: str, *, candidate_id=None):
        return review_repo.resolve_concept_alignment_review(
            review_id,
            action="create",
            candidate_concept_id=candidate_id,
            preview_token=token,
        )

    def _snapshot(self) -> dict[str, list[tuple]]:
        tables = (
            "concepts",
            "concept_aliases",
            "knowledge_graphs",
            "graph_nodes",
            "concept_alignment_reviews",
            "generation_alignment_mentions",
            "concept_alignment_review_decisions",
        )
        conn = get_connection()
        try:
            return {
                table: [
                    tuple(row)
                    for row in conn.execute(f"SELECT * FROM {table} ORDER BY 1")
                ]
                for table in tables
            }
        finally:
            conn.close()

    def _assert_create_rejected_without_writes(
        self, review_id: str, token: str | None = None
    ) -> review_repo.ConceptAlignmentReviewConflict:
        before = self._snapshot()
        with self.assertRaises(review_repo.ConceptAlignmentReviewConflict) as caught:
            self._resolve_create(review_id, token or ("0" * 64))
        self.assertEqual(self._snapshot(), before)
        return caught.exception

    def _current_create_preview_token(self, review_id: str) -> str:
        conn = get_connection()
        try:
            snapshot = review_repo._load_review(conn, review_id)
            self.assertIsNotNone(snapshot)
            return snapshot["current_create_preview_token"]
        finally:
            conn.close()

    def _assert_create_not_allowed(self, review_id: str, reason: str) -> None:
        detail = self._assert_not_creatable(review_id)
        self.assertEqual(detail["create_blocked_reason"], reason)
        self.assertIsNone(detail["create_preview_token"])
        exc = self._assert_create_rejected_without_writes(
            review_id, self._current_create_preview_token(review_id)
        )
        self.assertEqual(exc.code, "create_not_allowed")
        self.assertEqual(exc.details, {"reason": reason})

    def _assert_not_creatable(self, review_id: str) -> dict:
        detail = review_repo.get_concept_alignment_review(review_id)
        self.assertIsNotNone(detail)
        self.assertFalse(detail["can_create"])
        self.assertTrue(detail.get("create_blocked_reason"))
        return detail

    def _set_review_state(self, review_id: str, state: str) -> None:
        conn = get_connection()
        try:
            conn.execute(
                "UPDATE concept_alignment_reviews SET state = ? WHERE id = ?",
                (state, review_id),
            )
            conn.commit()
        finally:
            conn.close()

    def _delete_concept(self, concept_id: str) -> None:
        conn = get_connection()
        try:
            conn.execute("DELETE FROM concepts WHERE id = ?", (concept_id,))
            conn.commit()
        finally:
            conn.close()

    def test_legacy_decision_migration_preserves_rows_and_enforces_three_action_shapes(self):
        candidate_id = concept_repo.create_concept(
            "Migration candidate", summary="A synthetic existing meaning."
        )
        fixture = self._new_review(candidate_ids=[candidate_id])
        legacy_token = "a" * 64
        legacy_decided_at = "2020-01-02 03:04:05"

        conn = get_connection()
        try:
            conn.execute("PRAGMA foreign_keys = OFF")
            conn.commit()
            conn.execute("DROP TABLE concept_alignment_review_decisions")
            conn.execute(
                """CREATE TABLE concept_alignment_review_decisions (
                    review_id TEXT PRIMARY KEY
                        REFERENCES concept_alignment_reviews(id) ON DELETE CASCADE,
                    decision_action TEXT NOT NULL
                        CHECK(decision_action IN ('confirm', 'reject')),
                    candidate_concept_id TEXT,
                    preview_token TEXT NOT NULL
                        CHECK(length(preview_token) = 64
                              AND preview_token NOT GLOB '*[^0-9a-f]*'),
                    decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CHECK (
                        (decision_action = 'confirm' AND candidate_concept_id IS NOT NULL)
                        OR (decision_action = 'reject' AND candidate_concept_id IS NULL)
                    )
                )"""
            )
            conn.execute(
                """INSERT INTO concept_alignment_review_decisions
                   (review_id, decision_action, candidate_concept_id,
                    preview_token, decided_at)
                   VALUES (?, 'reject', NULL, ?, ?)""",
                (fixture["review_id"], legacy_token, legacy_decided_at),
            )
            conn.execute(
                "UPDATE concept_alignment_reviews SET state = 'rejected' WHERE id = ?",
                (fixture["review_id"],),
            )
            conn.commit()
            conn.execute("PRAGMA foreign_keys = ON")
        finally:
            conn.close()

        init_db()
        conn = get_connection()
        try:
            columns = {
                row["name"]
                for row in conn.execute(
                    "PRAGMA table_info(concept_alignment_review_decisions)"
                )
            }
            self.assertIn("created_concept_id", columns)
            legacy_row = dict(
                conn.execute(
                    """SELECT decision_action, candidate_concept_id,
                              created_concept_id, preview_token, decided_at
                       FROM concept_alignment_review_decisions WHERE review_id = ?""",
                    (fixture["review_id"],),
                ).fetchone()
            )
        finally:
            conn.close()
        self.assertEqual(legacy_row["decision_action"], "reject")
        self.assertIsNone(legacy_row["candidate_concept_id"])
        self.assertIsNone(legacy_row["created_concept_id"])
        self.assertEqual(legacy_row["preview_token"], legacy_token)
        self.assertEqual(legacy_row["decided_at"], legacy_decided_at)

        init_db()
        conn = get_connection()
        try:
            repeated_row = dict(
                conn.execute(
                    """SELECT decision_action, candidate_concept_id,
                              created_concept_id, preview_token, decided_at
                       FROM concept_alignment_review_decisions WHERE review_id = ?""",
                    (fixture["review_id"],),
                ).fetchone()
            )
            self.assertEqual(repeated_row, legacy_row)

            valid_concept_id = conn.execute(
                "SELECT id FROM concepts ORDER BY id LIMIT 1"
            ).fetchone()["id"]
            conn.execute("PRAGMA foreign_keys = OFF")
            invalid_rows = (
                ("create", valid_concept_id, valid_concept_id),
                ("create", None, None),
                ("confirm", valid_concept_id, valid_concept_id),
                ("reject", None, valid_concept_id),
            )
            for index, (action, candidate, created) in enumerate(invalid_rows):
                with self.subTest(action=action, candidate=candidate, created=created):
                    with self.assertRaises(sqlite3.IntegrityError):
                        conn.execute(
                            """INSERT INTO concept_alignment_review_decisions
                               (review_id, decision_action, candidate_concept_id,
                                created_concept_id, preview_token)
                               VALUES (?, ?, ?, ?, ?)""",
                            (
                                f"invalid-shape-{index}", action, candidate, created,
                                "b" * 64,
                            ),
                        )
            conn.rollback()
        finally:
            conn.close()

        legacy_retry = review_repo.resolve_concept_alignment_review(
            fixture["review_id"],
            action="reject",
            candidate_concept_id=None,
            preview_token=legacy_token,
        )
        self.assertTrue(legacy_retry["idempotent"])
        self.assertNotIn("created_concept_id", legacy_retry)
        legacy_detail = review_repo.get_concept_alignment_review(fixture["review_id"])
        self.assertIsNone(legacy_detail["decision"]["created_concept_id"])

        # An unknown layout must fail closed, and all earlier work in init_db's
        # schema transaction (including the identity-index swap) must roll back.
        conn = get_connection()
        try:
            conn.execute("PRAGMA foreign_keys = OFF")
            conn.commit()
            conn.execute("DROP INDEX idx_concepts_canonical_lookup")
            conn.execute(
                "CREATE UNIQUE INDEX idx_concepts_canonical "
                "ON concepts(canonical_label)"
            )
            conn.execute("DROP TABLE concept_alignment_review_decisions")
            conn.execute(
                """CREATE TABLE concept_alignment_review_decisions (
                    review_id TEXT PRIMARY KEY
                        REFERENCES concept_alignment_reviews(id) ON DELETE CASCADE,
                    decision_action TEXT NOT NULL
                        CHECK(decision_action IN ('confirm', 'reject')),
                    candidate_concept_id TEXT,
                    preview_token TEXT NOT NULL,
                    decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    unknown_audit_column TEXT
                )"""
            )
            conn.commit()
        finally:
            conn.close()

        with self.assertRaisesRegex(RuntimeError, "unknown concept review decision layout"):
            init_db()
        conn = get_connection()
        try:
            indexes = {
                row["name"]: dict(row)
                for row in conn.execute("PRAGMA index_list(concepts)")
            }
            unknown_table_sql = conn.execute(
                "SELECT sql FROM sqlite_master WHERE type = 'table' "
                "AND name = 'concept_alignment_review_decisions'"
            ).fetchone()["sql"]
            unknown_columns = {
                row["name"]
                for row in conn.execute(
                    "PRAGMA table_info(concept_alignment_review_decisions)"
                )
            }
        finally:
            conn.close()
        self.assertIn("idx_concepts_canonical", indexes)
        self.assertNotIn("idx_concepts_canonical_lookup", indexes)
        self.assertIn("unknown_audit_column", unknown_table_sql)
        self.assertNotIn("created_concept_id", unknown_columns)

    def test_create_commits_new_identity_and_same_token_retry_is_idempotent(self):
        source_label = "  Ambiguous source name  "
        source_note = "  First definition line.\nSecond full definition line.  "
        existing_id = concept_repo.create_concept(
            "Existing nearby identity", summary="Existing definition."
        )
        concept_repo.add_concept_alias(existing_id, source_label.strip())
        fixture = self._new_review(
            label=source_label,
            note=source_note,
            candidate_ids=[existing_id],
        )

        detail = review_repo.get_concept_alignment_review(fixture["review_id"])
        self.assertTrue(detail["can_create"])
        self.assertIsNone(detail["source"]["concept_id"])
        self.assertEqual(detail["create_preview"]["canonical_label"], source_label.strip())
        self.assertEqual(detail["create_preview"]["summary"], source_note.strip())
        self.assertIsNone(detail["create_preview"]["domain_id"])
        name_candidate_ids = {
            item.get("concept_id") or item.get("id")
            for item in detail["create_preview"]["name_candidates"]
        }
        self.assertIn(existing_id, name_candidate_ids)
        create_token = detail["create_preview_token"]
        self.assertNotEqual(create_token, detail.get("preview_token"))

        before_wrong_token = self._snapshot()
        wrong_token = self._assert_create_rejected_without_writes(
            fixture["review_id"], detail["preview_token"]
        )
        self.assertEqual(wrong_token.code, "preview_stale")
        self.assertEqual(self._snapshot(), before_wrong_token)

        created = self._resolve_create(fixture["review_id"], create_token)
        created_id = created["created_concept_id"]
        self.assertTrue(created_id)
        self.assertEqual(created["state"], "confirmed")
        self.assertEqual(created["action"], "create")
        self.assertIsNone(created["candidate_concept_id"])

        retry = self._resolve_create(fixture["review_id"], create_token)
        self.assertTrue(retry["idempotent"])
        self.assertEqual(retry["created_concept_id"], created_id)
        concept = concept_repo.get_concept(created_id)
        self.assertEqual(concept["canonical_label"], source_label.strip())
        self.assertEqual(concept["summary"], source_note.strip())
        self.assertIsNone(concept["domain_id"])

        conn = get_connection()
        try:
            binding = conn.execute(
                "SELECT concept_id FROM graph_nodes WHERE id = ?",
                (fixture["node_id"],),
            ).fetchone()["concept_id"]
            ledger = conn.execute(
                """SELECT concept_id, new_concept FROM generation_alignment_mentions
                   WHERE graph_id = ? AND node_id = ?""",
                (fixture["graph_id"], fixture["node_id"]),
            ).fetchall()
            decision = conn.execute(
                """SELECT decision_action, candidate_concept_id,
                          created_concept_id, preview_token
                   FROM concept_alignment_review_decisions WHERE review_id = ?""",
                (fixture["review_id"],),
            ).fetchone()
            matching_concepts = conn.execute(
                "SELECT id FROM concepts WHERE canonical_label = ? COLLATE NOCASE",
                (source_label.strip(),),
            ).fetchall()
        finally:
            conn.close()
        self.assertEqual(binding, created_id)
        self.assertEqual([(row["concept_id"], row["new_concept"]) for row in ledger], [(created_id, 1)])
        self.assertEqual(
            tuple(decision),
            ("create", None, created_id, create_token),
        )
        self.assertEqual([row["id"] for row in matching_concepts], [created_id])
        detail_after = review_repo.get_concept_alignment_review(fixture["review_id"])
        self.assertEqual(detail_after["state"], "confirmed")
        self.assertEqual(detail_after["source"]["note"], source_note)
        self.assertEqual(detail_after["source"]["concept_id"], created_id)
        self.assertEqual(detail_after["decision"]["created_concept_id"], created_id)

    def test_stale_source_candidate_or_new_homonym_rejects_create_without_writes(self):
        source_fixture = self._new_review()
        source_token = self._create_preview_token(source_fixture["review_id"])
        conn = get_connection()
        try:
            conn.execute(
                "UPDATE graph_nodes SET note = ? WHERE id = ?",
                ("Edited source definition.", source_fixture["node_id"]),
            )
            conn.commit()
        finally:
            conn.close()
        source_error = self._assert_create_rejected_without_writes(
            source_fixture["review_id"], source_token
        )
        self.assertEqual(source_error.code, "source_changed")

        candidate_id = concept_repo.create_concept(
            "Candidate before preview", summary="Candidate definition before edit."
        )
        candidate_fixture = self._new_review(candidate_ids=[candidate_id])
        candidate_token = self._create_preview_token(candidate_fixture["review_id"])
        self.assertTrue(
            concept_repo.update_concept(
                candidate_id, summary="Candidate definition changed after preview."
            )
        )
        candidate_error = self._assert_create_rejected_without_writes(
            candidate_fixture["review_id"], candidate_token
        )
        self.assertEqual(candidate_error.code, "preview_stale")

        homonym_fixture = self._new_review(label="New homonym after preview")
        homonym_token = self._create_preview_token(homonym_fixture["review_id"])
        added_homonym_id = concept_repo.create_concept(
            homonym_fixture["label"],
            summary="A newly added independent definition.",
            distinct_meaning=True,
        )
        before_rejected_create = self._snapshot()
        homonym_error = self._assert_create_rejected_without_writes(
            homonym_fixture["review_id"], homonym_token
        )
        self.assertEqual(homonym_error.code, "preview_stale")
        self.assertEqual(self._snapshot(), before_rejected_create)
        self.assertIsNotNone(concept_repo.get_concept(added_homonym_id))

    def test_audit_insert_failure_rolls_back_concept_alias_binding_ledger_and_review(self):
        fixture = self._new_review(label="Atomic create source", note="Atomic definition.")
        create_token = self._create_preview_token(fixture["review_id"])
        before = self._snapshot()
        conn = get_connection()
        try:
            conn.execute(
                """CREATE TRIGGER fail_synthetic_create_audit
                   BEFORE INSERT ON concept_alignment_review_decisions
                   WHEN NEW.decision_action = 'create'
                   BEGIN
                     SELECT RAISE(ABORT, 'synthetic review audit failure');
                   END"""
            )
            conn.commit()
        finally:
            conn.close()

        with self.assertRaises(review_repo.ConceptAlignmentReviewConflict) as caught:
            self._resolve_create(fixture["review_id"], create_token)
        self.assertEqual(caught.exception.code, "review_decision_conflict")
        self.assertEqual(self._snapshot(), before)

    def test_empty_stale_or_decided_reviews_and_create_id_combinations_are_blocked(self):
        empty_fixture = self._new_review(
            label="Empty definition source",
            note=" \t\n ",
        )
        empty_detail = self._assert_not_creatable(empty_fixture["review_id"])
        self.assertEqual(empty_detail["create_blocked_reason"], "definition_required")
        empty_error = self._assert_create_rejected_without_writes(
            empty_fixture["review_id"],
            self._current_create_preview_token(empty_fixture["review_id"]),
        )
        self.assertEqual(empty_error.code, "create_not_allowed")
        self.assertEqual(empty_error.details, {"reason": "definition_required"})

        crowded_label = "Crowded alias name"
        crowded_ids = []
        for index in range(51):
            concept_id = concept_repo.create_concept(
                f"Crowded identity {index:02d}",
                summary=f"Independent crowded definition {index:02d}.",
                distinct_meaning=True,
            )
            concept_repo.add_concept_alias(concept_id, crowded_label)
            crowded_ids.append(concept_id)
        crowded_fixture = self._new_review(
            label=crowded_label,
            note="A valid definition with too many name candidates.",
            candidate_ids=crowded_ids,
        )
        crowded_detail = self._assert_not_creatable(crowded_fixture["review_id"])
        self.assertEqual(crowded_detail["create_blocked_reason"], "candidate_overflow")
        crowded_error = self._assert_create_rejected_without_writes(
            crowded_fixture["review_id"],
            self._current_create_preview_token(crowded_fixture["review_id"]),
        )
        self.assertEqual(crowded_error.code, "create_not_allowed")
        self.assertEqual(crowded_error.details, {"reason": "candidate_overflow"})

        missing_candidate_id = concept_repo.create_concept(
            "Deleted candidate", summary="This candidate is removed after review creation."
        )
        missing_fixture = self._new_review(candidate_ids=[missing_candidate_id])
        self._create_preview_token(missing_fixture["review_id"])
        self._delete_concept(missing_candidate_id)
        self._assert_create_not_allowed(missing_fixture["review_id"], "candidate_missing")

        refresh_candidate_id = concept_repo.create_concept(
            "Refresh candidate", summary="A stable candidate for refresh blocking."
        )
        refresh_fixture = self._new_review(candidate_ids=[refresh_candidate_id])
        self._set_review_state(refresh_fixture["review_id"], "needs_refresh")
        self._assert_create_not_allowed(refresh_fixture["review_id"], "needs_refresh")

        bound_candidate_id = concept_repo.create_concept(
            "Bound candidate", summary="A candidate already bound to its source."
        )
        bound_fixture = self._new_review(candidate_ids=[bound_candidate_id])
        self._create_preview_token(bound_fixture["review_id"])
        conn = get_connection()
        try:
            conn.execute(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ?",
                (bound_candidate_id, bound_fixture["node_id"]),
            )
            conn.commit()
        finally:
            conn.close()
        bound_detail = self._assert_not_creatable(bound_fixture["review_id"])
        self.assertEqual(bound_detail["create_blocked_reason"], "source_already_resolved")
        bound_error = self._assert_create_rejected_without_writes(
            bound_fixture["review_id"],
            self._current_create_preview_token(bound_fixture["review_id"]),
        )
        self.assertEqual(bound_error.code, "review_not_actionable")

        ledger_candidate_id = concept_repo.create_concept(
            "Ledger candidate", summary="A candidate for the existing ledger case."
        )
        ledger_fixture = self._new_review(candidate_ids=[ledger_candidate_id])
        ledger_detail_before = review_repo.get_concept_alignment_review(
            ledger_fixture["review_id"]
        )
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO generation_alignment_mentions
                   (graph_id, node_id, policy_version, semantic_sha256,
                    concept_id, new_concept)
                   VALUES (?, ?, ?, ?, NULL, 0)""",
                (
                    ledger_fixture["graph_id"],
                    ledger_fixture["node_id"],
                    ledger_detail_before["policy_version"],
                    ledger_detail_before["semantic_sha256"],
                ),
            )
            conn.commit()
        finally:
            conn.close()
        ledger_detail = self._assert_not_creatable(ledger_fixture["review_id"])
        self.assertEqual(ledger_detail["create_blocked_reason"], "source_already_resolved")
        ledger_error = self._assert_create_rejected_without_writes(
            ledger_fixture["review_id"],
            self._current_create_preview_token(ledger_fixture["review_id"]),
        )
        self.assertEqual(ledger_error.code, "review_not_actionable")

        rejected_fixture = self._new_review()
        rejected_detail_before = review_repo.get_concept_alignment_review(
            rejected_fixture["review_id"]
        )
        review_repo.resolve_concept_alignment_review(
            rejected_fixture["review_id"],
            action="reject",
            candidate_concept_id=None,
            preview_token=rejected_detail_before["preview_token"],
        )
        rejected_detail = self._assert_not_creatable(rejected_fixture["review_id"])
        self.assertEqual(rejected_detail["create_blocked_reason"], "already_decided")
        rejected_error = self._assert_create_rejected_without_writes(
            rejected_fixture["review_id"],
            self._current_create_preview_token(rejected_fixture["review_id"]),
        )
        self.assertEqual(rejected_error.code, "review_already_decided")

        valid_create_payload = ConceptAlignmentReviewResolveRequest(
            action="create", preview_token="c" * 64
        )
        self.assertEqual(valid_create_payload.action, "create")
        with self.assertRaises(ValidationError):
            ConceptAlignmentReviewResolveRequest(
                action="create",
                candidate_concept_id=ledger_candidate_id,
                preview_token="c" * 64,
            )

        invalid_fixture = self._new_review()
        invalid_token = self._create_preview_token(invalid_fixture["review_id"])
        before_invalid_id = self._snapshot()
        with self.assertRaises(review_repo.ConceptAlignmentReviewConflict) as caught:
            self._resolve_create(
                invalid_fixture["review_id"],
                invalid_token,
                candidate_id=ledger_candidate_id,
            )
        self.assertEqual(caught.exception.code, "candidate_not_allowed")
        self.assertEqual(self._snapshot(), before_invalid_id)


if not ISOLATION_READY:
    raise RuntimeError("concept review creation tests require isolated SQLite state")
