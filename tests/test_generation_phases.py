"""Durable post-save phase receipts, exercised only against synthetic SQLite data."""

import os

_ISOLATION_ENV = (
    "PYTHON_DOTENV_DISABLED",
    "OPENAI_API_KEY",
    "OPENAI_COMPATIBLE_API_KEY",
    "DEEPSEEK_API_KEY",
    "GEMINI_API_KEY",
    "ANTHROPIC_API_KEY",
    "HF_TOKEN",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN",
)
_PREVIOUS_ENV = {name: os.environ.get(name) for name in _ISOLATION_ENV}
for _secret_name in _ISOLATION_ENV:
    os.environ[_secret_name] = "1" if _secret_name == "PYTHON_DOTENV_DISABLED" else ""

import hashlib
import json
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from app.config import config
from app.memory.database import get_connection, init_db
from app.memory.repos import generation_job_repo, graph_repo, source_repo
from app.memory.repos.generation_phase_repo import (
    CoreFactsError,
    JobOwnerError,
    PhaseConflictError,
    assert_job_owner,
    begin_phase,
    build_post_plan,
    checkpoint_phase,
    complete_phase,
    fail_phase,
    list_phases,
    mark_core_saved,
    verify_core_manifest,
)
from app.services.jobs import job_context

for _secret_name, _old_value in _PREVIOUS_ENV.items():
    if _old_value is None:
        os.environ.pop(_secret_name, None)
    else:
        os.environ[_secret_name] = _old_value
del _PREVIOUS_ENV, _ISOLATION_ENV, _secret_name, _old_value


_SOURCE_TEXT = "Synthetic source for phase-receipt tests."
_SOURCE_RAW = b"%PDF-1.7\nsynthetic original bytes, distinct from parsed text"


class GenerationPhaseRepositoryTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="lca-generation-phases-")
        self.original_database_path = config.DATABASE_PATH
        self.database_path = str(Path(self.temporary.name) / "isolated.db")
        config.DATABASE_PATH = self.database_path
        init_db()
        self.addCleanup(self._restore_environment)
        self.job, self.root_graph_id, self.node_id = self._create_saved_graph()
        self.core_receipt = mark_core_saved(self.job, self.root_graph_id, ())

    def _restore_environment(self):
        config.DATABASE_PATH = self.original_database_path
        self.temporary.cleanup()

    def _create_saved_graph(self):
        job_id = uuid.uuid4().hex
        owner_token = uuid.uuid4().hex
        runtime_id = uuid.uuid4().hex
        payload = {"content": _SOURCE_TEXT, "auto_link": False}
        generation_job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=1,
            payload=payload,
            title="Synthetic phase job",
            timeout_seconds=180,
            attempt=1,
            retry_of=None,
            runtime_id=runtime_id,
            path=self.database_path,
        )
        claimed = generation_job_repo.claim_job(
            job_id,
            attempt=1,
            owner_token=owner_token,
            runtime_id=runtime_id,
            path=self.database_path,
        )
        if not claimed:
            raise AssertionError("synthetic persisted job could not be claimed")
        source = source_repo.get_or_create_source(
            canonical_key=f"test:phase-source:{job_id}",
            title="Synthetic uploaded source",
            source_type="PDF",
            source_name="synthetic.pdf",
        )
        source_version = source_repo.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(_SOURCE_RAW).hexdigest(),
            original_filename="synthetic.pdf",
            mime_type="application/pdf",
            original_size=len(_SOURCE_RAW),
            parsed_content=_SOURCE_TEXT,
            parse_status="ready",
        )
        self.source_id = str(source["id"])
        self.source_version_id = str(source_version["id"])
        job = {
            **claimed,
            "id": job_id,
            "payload": payload,
            "status": "running",
            "_persisted": True,
            "_owner_token": owner_token,
            "_runtime_id": runtime_id,
            "_database_path": self.database_path,
        }
        from app.services import graph_generation
        synthetic_node = {
            "id": "synthetic-concept",
            "label": "Synthetic concept",
            "note": "Original synthetic note",
            "evidence": "",
            "relation_status": "pending",
        }

        with patch(
            "app.services.graph_generation.chunk_content",
            return_value=[{
                "text": _SOURCE_TEXT,
                "chunk_index": 0,
                "char_start": 0,
                "char_end": len(_SOURCE_TEXT),
            }],
        ), patch(
            "app.services.graph_generation.embed_texts_detailed",
            return_value={"vectors": [], "semantic_available": False, "space": None},
        ), job_context(job):
            saved = graph_generation.save_generated_graph(
                content=_SOURCE_TEXT,
                input_type="text",
                source_name="Synthetic source",
                source_id=self.source_id,
                source_version_id=self.source_version_id,
                graph_mermaid="graph TD\n    A[Synthetic concept]",
                graph_markdown="# Synthetic graph\n\n- Synthetic concept",
                node_payloads=json.dumps([synthetic_node], ensure_ascii=False),
                knowledge_contract={
                    "schema_version": "knowledge-contract/v1",
                    "main_question": "",
                    "key_points": [],
                    "nodes": [synthetic_node],
                    "relations": [],
                    "sources": [],
                    "quality_issues": [],
                },
                long_text_tier="S",
                long_text_chunks=[],
                chapter_payloads=[],
            )
        if saved.get("error") or not saved.get("current_graph_id"):
            raise AssertionError(f"synthetic core graph save failed: {saved}")
        graph_id = str(saved["current_graph_id"])
        stored_nodes = graph_repo.get_nodes(graph_id)
        if not stored_nodes:
            raise AssertionError("synthetic graph save did not persist its declared node")
        return job, graph_id, str(stored_nodes[0]["id"])

    def _connection(self):
        return get_connection(self.database_path)

    @staticmethod
    def _input_sha(text: str) -> str:
        return hashlib.sha256(text.encode("utf-8")).hexdigest()

    def test_post_plan_preserves_auto_link_choice_after_payload_expiry(self):
        conn = self._connection()
        try:
            conn.execute("UPDATE generation_jobs SET payload_json = '{}' WHERE job_id = ?", (self.job["id"],))
            conn.commit()
        finally:
            conn.close()

        verified = verify_core_manifest(self.job["id"], path=self.database_path)
        plan = build_post_plan(verified["manifest"])
        self.assertIs(verified["manifest"]["post_options"]["auto_link"], False)
        self.assertNotIn(_SOURCE_TEXT, json.dumps(verified["manifest"], ensure_ascii=False))
        self.assertEqual(
            plan,
            [
                {"graph_id": self.root_graph_id, "phase_key": "alignment", "version": 1},
                {"graph_id": self.root_graph_id, "phase_key": "memory", "version": 1},
                {"graph_id": self.root_graph_id, "phase_key": "quiz", "version": 1},
            ],
        )
        self.assertTrue(all(set(item) == {"graph_id", "phase_key", "version"} for item in plan))
        with self.assertRaises(PhaseConflictError):
            begin_phase(
                self.job,
                self.root_graph_id,
                "auto_link",
                self._input_sha("disabled-auto-link"),
            )

        chapter_id = "synthetic-chapter-id"
        with_chapter = dict(verified["manifest"])
        with_chapter["chapter_graph_ids"] = [chapter_id]
        with_chapter["graphs"] = [*with_chapter["graphs"], {"id": chapter_id}]
        with_chapter["post_options"] = {"auto_link": True}
        self.assertEqual(
            build_post_plan(with_chapter),
            [
                {"graph_id": self.root_graph_id, "phase_key": "alignment", "version": 1},
                {"graph_id": chapter_id, "phase_key": "alignment", "version": 1},
                {"graph_id": self.root_graph_id, "phase_key": "memory", "version": 1},
                {"graph_id": self.root_graph_id, "phase_key": "auto_link", "version": 1},
                {"graph_id": self.root_graph_id, "phase_key": "quiz", "version": 1},
            ],
        )

    def test_owner_fence_rejects_another_database_and_expired_lease(self):
        other_db = str(Path(self.temporary.name) / "other.db")
        other = get_connection(other_db)
        try:
            other.execute("BEGIN")
            with self.assertRaises(JobOwnerError):
                assert_job_owner(other, self.job, graph_id=self.root_graph_id)
            other.rollback()
        finally:
            other.close()

        conn = self._connection()
        try:
            lease_expires = time.time() + 60
            conn.execute(
                "UPDATE generation_jobs SET deadline_at = ?, lease_expires_at = ? WHERE job_id = ?",
                (time.time() - 1, lease_expires, self.job["id"]),
            )
            conn.commit()
            conn.execute("BEGIN")
            with self.assertRaisesRegex(JobOwnerError, "deadline"):
                assert_job_owner(
                    conn, self.job, graph_id=self.root_graph_id, require_core=True,
                )
            conn.rollback()

            conn.execute("UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?", (time.time() - 1, self.job["id"]))
            conn.commit()
            conn.execute("BEGIN")
            with self.assertRaises(JobOwnerError):
                assert_job_owner(conn, self.job, graph_id=self.root_graph_id)
            conn.rollback()
        finally:
            conn.close()

    def test_only_mapped_direct_child_is_allowed_before_core_membership(self):
        root = graph_repo.get_graph(self.root_graph_id)
        child_id = graph_repo.create_graph(
            title="Synthetic chapter",
            raw_content=_SOURCE_TEXT,
            source_type="text",
            source_name="Synthetic source",
            source_id=root["source_id"],
            source_version_id=root["source_version_id"],
            parent_graph_id=self.root_graph_id,
        )
        conn = self._connection()
        try:
            conn.execute("BEGIN")
            self.assertEqual(
                assert_job_owner(conn, self.job, graph_id=child_id, require_core=False),
                self.root_graph_id,
            )
            with self.assertRaises(CoreFactsError):
                assert_job_owner(conn, self.job, graph_id=child_id, require_core=True)
            conn.rollback()
        finally:
            conn.close()

    def test_unmarked_root_cannot_begin_a_post_phase(self):
        conn = self._connection()
        try:
            conn.execute("DELETE FROM generation_job_core_facts WHERE job_id = ?", (self.job["id"],))
            conn.execute("UPDATE generation_jobs SET save_completed = 0 WHERE job_id = ?", (self.job["id"],))
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(CoreFactsError):
            begin_phase(
                self.job,
                self.root_graph_id,
                "alignment",
                self._input_sha("alignment-v1"),
            )

    def test_core_hash_ignores_post_concept_binding_but_detects_content_change(self):
        verified = verify_core_manifest(self.job["id"], path=self.database_path)
        source_fact = verified["manifest"]["source"]
        self.assertEqual(source_fact["source_id"], self.source_id)
        self.assertEqual(source_fact["source_version_id"], self.source_version_id)
        self.assertEqual(
            source_fact["content_sha256"], hashlib.sha256(_SOURCE_TEXT.encode("utf-8")).hexdigest(),
        )
        self.assertEqual(source_fact["original_content_sha256"], hashlib.sha256(_SOURCE_RAW).hexdigest())
        self.assertNotEqual(source_fact["content_sha256"], source_fact["original_content_sha256"])

        conn = self._connection()
        try:
            conn.execute(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ?",
                ("synthetic-concept-id", self.node_id),
            )
            conn.commit()
        finally:
            conn.close()
        verified = verify_core_manifest(self.job["id"], path=self.database_path)
        self.assertEqual(verified["manifest_sha256"], self.core_receipt["manifest_sha256"])

        conn = self._connection()
        try:
            conn.execute(
                "UPDATE source_versions SET parsed_content = ? WHERE id = ?",
                (_SOURCE_TEXT + " tampered", self.source_version_id),
            )
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(CoreFactsError):
            verify_core_manifest(self.job["id"], path=self.database_path)

        conn = self._connection()
        try:
            conn.execute(
                "UPDATE source_versions SET parsed_content = ? WHERE id = ?",
                (_SOURCE_TEXT, self.source_version_id),
            )
            conn.commit()
        finally:
            conn.close()
        other_raw = b"%PDF-1.7\nsecond synthetic upload"
        other_version = source_repo.create_version(
            source_id=self.source_id,
            content_hash=hashlib.sha256(other_raw).hexdigest(),
            original_filename="second-synthetic.pdf",
            mime_type="application/pdf",
            original_size=len(other_raw),
            parsed_content="A different parsed body.",
            parse_status="ready",
        )
        conn = self._connection()
        try:
            conn.execute(
                "UPDATE knowledge_graphs SET source_version_id = ? WHERE id = ?",
                (other_version["id"], self.root_graph_id),
            )
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(CoreFactsError):
            verify_core_manifest(self.job["id"], path=self.database_path)

        conn = self._connection()
        try:
            conn.execute(
                "UPDATE knowledge_graphs SET source_version_id = ? WHERE id = ?",
                (self.source_version_id, self.root_graph_id),
            )
            conn.commit()
        finally:
            conn.close()

        conn = self._connection()
        try:
            conn.execute(
                "UPDATE knowledge_graphs SET raw_content = ? WHERE id = ?",
                ("changed synthetic content", self.root_graph_id),
            )
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(CoreFactsError):
            verify_core_manifest(self.job["id"], path=self.database_path)

    def test_core_fence_uses_cached_verified_membership_without_full_rehash(self):
        input_sha = self._input_sha("alignment-input")
        begun = begin_phase(self.job, self.root_graph_id, "alignment", input_sha)
        self.assertEqual(begun["status"], "running")
        conn = self._connection()
        try:
            conn.execute("BEGIN")
            with patch("app.memory.repos.generation_phase_repo._load_core_manifest", side_effect=AssertionError("full manifest read in row fence")):
                self.assertEqual(
                    assert_job_owner(conn, self.job, graph_id=self.root_graph_id, require_core=True),
                    self.root_graph_id,
                )
            conn.rollback()
        finally:
            conn.close()

    def test_caller_transaction_owns_phase_receipt_and_same_digest_is_idempotent(self):
        input_sha = self._input_sha("memory-input")
        begin_phase(self.job, self.root_graph_id, "memory", input_sha)
        conn = self._connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            complete_phase(
                self.job,
                self.root_graph_id,
                "memory",
                input_sha,
                1,
                {"snapshot_id": "synthetic-snapshot"},
                conn=conn,
            )
            conn.rollback()
        finally:
            conn.close()
        rows = list_phases(self.job["id"], self.database_path)
        self.assertEqual(rows[0]["status"], "running")

        completed = complete_phase(
            self.job,
            self.root_graph_id,
            "memory",
            input_sha,
            1,
            {"snapshot_id": "synthetic-snapshot"},
        )
        replay = begin_phase(self.job, self.root_graph_id, "memory", input_sha)
        self.assertEqual(completed["status"], "done")
        self.assertEqual(replay["status"], "done")
        self.assertEqual(replay["result"], {"snapshot_id": "synthetic-snapshot"})
        self.assertGreaterEqual(replay["duration_seconds"], 0)

    def test_checkpoint_is_write_once_idempotent_and_conflict_requires_review(self):
        input_sha = self._input_sha("alignment-candidate-checkpoint")
        begin_phase(self.job, self.root_graph_id, "alignment", input_sha)
        work = {"candidate_ids": ["synthetic-a", "synthetic-b"], "cursor": 2}
        first = checkpoint_phase(
            self.job, self.root_graph_id, "alignment", input_sha, 1, work,
        )
        self.assertEqual(first["status"], "running")
        self.assertEqual(first["result"]["schema_version"], 1)
        self.assertEqual(first["result"]["work"], work)
        first_sha = first["result"]["work_sha256"]

        before = self._connection()
        try:
            first_row = before.execute(
                """SELECT result_json, updated_at FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = 1 AND input_sha256 = ?""",
                (self.job["id"], self.root_graph_id, input_sha),
            ).fetchone()
        finally:
            before.close()
        replay = checkpoint_phase(
            self.job, self.root_graph_id, "alignment", input_sha, 1, work,
        )
        self.assertEqual(replay["status"], "running")
        self.assertEqual(replay["result"]["work_sha256"], first_sha)
        self.assertEqual(replay["updated_at"], first_row["updated_at"])

        changed = checkpoint_phase(
            self.job,
            self.root_graph_id,
            "alignment",
            input_sha,
            1,
            {"candidate_ids": ["synthetic-c"], "cursor": 1},
        )
        self.assertEqual(changed["status"], "needs_review")
        self.assertIsNone(changed["result"])
        after = self._connection()
        try:
            row = after.execute(
                """SELECT status, result_json, updated_at FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = 1 AND input_sha256 = ?""",
                (self.job["id"], self.root_graph_id, input_sha),
            ).fetchone()
        finally:
            after.close()
        self.assertEqual(row["status"], "needs_review")
        self.assertEqual(row["result_json"], first_row["result_json"])

    def test_checkpoint_survives_failure_and_new_attempt_reclaim_but_rejects_old_owner(self):
        input_sha = self._input_sha("memory-candidate-checkpoint")
        begin_phase(self.job, self.root_graph_id, "memory", input_sha)
        work = {"selected_concepts": ["synthetic-concept"], "cursor": "after-ranking"}
        checkpoint = checkpoint_phase(
            self.job, self.root_graph_id, "memory", input_sha, 1, work,
        )
        failed = fail_phase(
            self.job, self.root_graph_id, "memory", input_sha, 1,
            "synthetic recoverable interruption",
        )
        self.assertEqual(failed["status"], "failed")
        self.assertEqual(failed["result"], checkpoint["result"])

        finished = generation_job_repo.finish_job(
            self.job["id"],
            attempt=self.job["attempt"],
            owner_token=self.job["_owner_token"],
            runtime_id=self.job["_runtime_id"],
            status="error",
            stage="synthetic post-save interruption",
            result={"id": self.root_graph_id, "complete": False},
            error="synthetic interruption",
            error_code="synthetic_interruption",
            retryable=False,
            elapsed_ms=1,
            total_tokens=None,
            trace=[],
            path=self.database_path,
        )
        self.assertTrue(finished)
        new_runtime = uuid.uuid4().hex
        new_attempt, queued, error, error_code = generation_job_repo.create_post_save_attempt(
            self.job["id"],
            expected_graph_id=self.root_graph_id,
            request_id=f"checkpoint-resume-{uuid.uuid4().hex}",
            runtime_id=new_runtime,
            path=self.database_path,
        )
        self.assertTrue(queued, (error, error_code))
        self.assertEqual(new_attempt, 2)
        new_owner = uuid.uuid4().hex
        claimed = generation_job_repo.claim_job(
            self.job["id"],
            attempt=new_attempt,
            owner_token=new_owner,
            runtime_id=new_runtime,
            path=self.database_path,
        )
        self.assertIsNotNone(claimed)
        resumed_job = {
            **claimed,
            "id": self.job["id"],
            "kind": "graph_generation",
            "status": "running",
            "attempt": new_attempt,
            "_persisted": True,
            "_owner_token": new_owner,
            "_runtime_id": new_runtime,
            "_database_path": self.database_path,
        }
        resumed = begin_phase(resumed_job, self.root_graph_id, "memory", input_sha)
        self.assertEqual(resumed["status"], "running")
        self.assertEqual(resumed["result"], checkpoint["result"])
        with self.assertRaises(JobOwnerError):
            checkpoint_phase(
                self.job,
                self.root_graph_id,
                "memory",
                input_sha,
                1,
                {"selected_concepts": ["stale-owner-write"]},
            )

    def test_checkpoint_caller_rollback_keeps_phase_running_without_result(self):
        input_sha = self._input_sha("caller-owned-candidate-checkpoint")
        begin_phase(self.job, self.root_graph_id, "quiz", input_sha)
        conn = self._connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            result = checkpoint_phase(
                self.job,
                self.root_graph_id,
                "quiz",
                input_sha,
                1,
                {"candidate_question_ids": ["synthetic-question"]},
                conn=conn,
            )
            self.assertEqual(result["status"], "running")
            self.assertTrue(conn.in_transaction)
            conn.execute("SELECT 1")
            conn.rollback()
        finally:
            if conn.in_transaction:
                conn.rollback()
            conn.close()
        phase = next(
            row for row in list_phases(self.job["id"], self.database_path)
            if row["graph_id"] == self.root_graph_id
            and row["phase_key"] == "quiz"
            and row["input_sha256"] == input_sha
        )
        self.assertEqual(phase["status"], "running")
        self.assertIsNone(phase["result"])

    def test_checkpoint_rejects_secret_work_and_begin_marks_bad_hash_for_review(self):
        input_sha = self._input_sha("checkpoint-corruption-check")
        begin_phase(self.job, self.root_graph_id, "alignment", input_sha)
        with self.assertRaises(TypeError):
            checkpoint_phase(
                self.job,
                self.root_graph_id,
                "alignment",
                input_sha,
                1,
                {"deepseek_api_key": "must-not-persist"},
            )
        conn = self._connection()
        try:
            row = conn.execute(
                """SELECT result_json FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = 1 AND input_sha256 = ?""",
                (self.job["id"], self.root_graph_id, input_sha),
            ).fetchone()
            self.assertIsNone(row["result_json"])
        finally:
            conn.close()

        checkpoint_phase(
            self.job,
            self.root_graph_id,
            "alignment",
            input_sha,
            1,
            {"candidate_ids": ["synthetic-safe-candidate"]},
        )
        conn = self._connection()
        try:
            row = conn.execute(
                """SELECT result_json FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = 1 AND input_sha256 = ?""",
                (self.job["id"], self.root_graph_id, input_sha),
            ).fetchone()
            corrupted = json.loads(row["result_json"])
            corrupted["work_sha256"] = "0" * 64
            corrupted_json = json.dumps(
                corrupted, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
            )
            conn.execute(
                """UPDATE generation_job_phases SET result_json = ?
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = 1 AND input_sha256 = ?""",
                (corrupted_json, self.job["id"], self.root_graph_id, input_sha),
            )
            conn.commit()
        finally:
            conn.close()
        resumed = begin_phase(self.job, self.root_graph_id, "alignment", input_sha)
        self.assertEqual(resumed["status"], "needs_review")
        self.assertIsNone(resumed["result"])
        conn = self._connection()
        try:
            row = conn.execute(
                """SELECT status, result_json FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = 1 AND input_sha256 = ?""",
                (self.job["id"], self.root_graph_id, input_sha),
            ).fetchone()
        finally:
            conn.close()
        self.assertEqual(row["status"], "needs_review")
        self.assertEqual(row["result_json"], corrupted_json)

    def test_input_conflict_and_unsafe_provider_result_fail_closed(self):
        old_sha = self._input_sha("quiz-v1")
        new_sha = self._input_sha("quiz-v2")
        begin_phase(self.job, self.root_graph_id, "quiz", old_sha)
        complete_phase(self.job, self.root_graph_id, "quiz", old_sha, 1, {"quiz_id": "synthetic-quiz"})
        with self.assertRaises(PhaseConflictError):
            begin_phase(self.job, self.root_graph_id, "quiz", new_sha)
        statuses = {row["input_sha256"]: row["status"] for row in list_phases(self.job["id"], self.database_path)}
        self.assertEqual(statuses[old_sha], "done")
        self.assertEqual(statuses[new_sha], "needs_review")

        unsafe_sha = self._input_sha("unsafe-result")
        begin_phase(self.job, self.root_graph_id, "memory", unsafe_sha)
        with self.assertRaises(TypeError):
            complete_phase(
                self.job,
                self.root_graph_id,
                "memory",
                unsafe_sha,
                1,
                {"deepseek_api_key": "must-not-persist"},
            )
        memory_row = next(
            row for row in list_phases(self.job["id"], self.database_path)
            if row["phase_key"] == "memory" and row["input_sha256"] == unsafe_sha
        )
        self.assertEqual(memory_row["status"], "running")
        self.assertNotIn("owner_token", memory_row)
        self.assertNotIn("runtime_id", memory_row)

    def test_node_and_chunk_source_snapshot_corruption_is_rejected(self):
        conn = self._connection()
        try:
            node = conn.execute("SELECT note FROM graph_nodes WHERE id = ?", (self.node_id,)).fetchone()
            chunk = conn.execute("SELECT text FROM content_chunks WHERE graph_id = ?", (self.root_graph_id,)).fetchone()
            snapshot = conn.execute(
                "SELECT text FROM source_version_chunks WHERE graph_id = ?",
                (self.root_graph_id,),
            ).fetchone()
        finally:
            conn.close()
        self.assertIsNotNone(node)
        self.assertIsNotNone(chunk)
        self.assertIsNotNone(snapshot)

        corruption_cases = (
            (
                "UPDATE graph_nodes SET note = ? WHERE id = ?",
                ("tampered note", self.node_id),
                "UPDATE graph_nodes SET note = ? WHERE id = ?",
                (node["note"], self.node_id),
            ),
            (
                "UPDATE content_chunks SET text = ? WHERE graph_id = ?",
                ("tampered chunk", self.root_graph_id),
                "UPDATE content_chunks SET text = ? WHERE graph_id = ?",
                (chunk["text"], self.root_graph_id),
            ),
            (
                "UPDATE source_version_chunks SET text = ? WHERE graph_id = ?",
                ("tampered snapshot", self.root_graph_id),
                "UPDATE source_version_chunks SET text = ? WHERE graph_id = ?",
                (snapshot["text"], self.root_graph_id),
            ),
        )
        for corrupt_sql, corrupt_params, restore_sql, restore_params in corruption_cases:
            conn = self._connection()
            try:
                conn.execute(corrupt_sql, corrupt_params)
                conn.commit()
            finally:
                conn.close()
            with self.assertRaises(CoreFactsError):
                verify_core_manifest(self.job["id"], path=self.database_path)
            conn = self._connection()
            try:
                conn.execute(restore_sql, restore_params)
                conn.commit()
            finally:
                conn.close()

    def test_failed_phase_redacts_credentials_from_public_projection(self):
        input_sha = self._input_sha("failed-alignment")
        begin_phase(self.job, self.root_graph_id, "alignment", input_sha)
        failed = fail_phase(
            self.job,
            self.root_graph_id,
            "alignment",
            input_sha,
            1,
            "authorization: Bearer fake-secret owner_token=synthetic-owner",
        )
        self.assertEqual(failed["status"], "failed")
        self.assertNotIn("fake-secret", failed["error"])
        self.assertNotIn("synthetic-owner", failed["error"])


if __name__ == "__main__":
    unittest.main()
