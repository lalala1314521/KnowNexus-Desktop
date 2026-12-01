"""Focused persisted-job regressions for pending alignment plus phase errors.

The fixture reuses the isolated SQLite helpers from test_generation_postprocess;
the runner must disable dotenv before importing this module and point tempfile
to its task-owned workspace directory.
"""

from __future__ import annotations

import json
import time
import unittest
import uuid
from unittest.mock import patch

from tests.test_generation_postprocess import (
    GenerationPostprocessDispatcherTest as _GenerationFixture,
)


class GenerationPendingFailureTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        _GenerationFixture.setUpClass()

    @classmethod
    def tearDownClass(cls) -> None:
        _GenerationFixture.tearDownClass()

    def setUp(self) -> None:
        self.fixture = _GenerationFixture(
            "test_initial_dispatch_runs_enabled_phases_and_returns_safe_saved_result"
        )
        _GenerationFixture.setUp(self.fixture)

    def tearDown(self) -> None:
        _GenerationFixture.tearDown(self.fixture)

    @staticmethod
    def _node(node_id: str, label: str, note: str) -> dict:
        return {
            "id": node_id,
            "label": label,
            "note": note,
            "node_type": "concept",
            "order_index": 0,
            "evidence": [],
        }

    def _new_core(
        self,
        *,
        title: str,
        nodes: list[dict],
        auto_link: bool = False,
    ) -> tuple[dict, str, dict]:
        from app.services import graph_generation, source_storage

        content = f"Synthetic persisted content for {title}."
        job = self.fixture._new_job(content=content, auto_link=auto_link)
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "What does this isolated fixture verify?",
            "key_points": ["Synthetic saved core for pending receipt validation."],
            "nodes": nodes,
            "relations": [],
            "sources": [],
            "quality_issues": [],
        }
        with (
            patch.object(source_storage, "_index_ready_source_version"),
            patch.object(
                graph_generation,
                "embed_texts_detailed",
                return_value={"vectors": [], "semantic_available": False, "space": None},
            ),
            self.fixture.jobs.job_context(job),
        ):
            saved = graph_generation.save_generated_graph(
                content=content,
                input_type="text",
                source_name=f"synthetic-pending-{uuid.uuid4().hex}",
                graph_mermaid="graph TD\n    A[Synthetic concept]",
                graph_markdown=f"# {title}\n\nSynthetic persisted core.",
                node_payloads=json.dumps(nodes, ensure_ascii=False),
                long_text_tier="S",
                long_text_chunks=[{
                    "text": content,
                    "chunk_index": 0,
                    "char_start": 0,
                    "char_end": len(content),
                }],
                chapter_payloads=[],
                knowledge_contract=contract,
            )
        if saved.get("error") or not saved.get("current_graph_id"):
            raise AssertionError(f"synthetic core save failed: {saved}")
        graph_id = str(saved["current_graph_id"])
        manifest = self.fixture.verify_core_manifest(
            job["id"], path=self.fixture.database_path,
        )["manifest"]
        return job, graph_id, manifest

    @staticmethod
    def _candidate_record(concept: dict, *, snapshot: dict | None = None) -> dict:
        candidate_snapshot = snapshot or {
            "canonical_label": concept["canonical_label"],
            "summary": concept.get("summary"),
            "domain_id": concept.get("domain_id"),
        }
        return {
            "concept_id": concept["id"],
            "canonical_label": concept["canonical_label"],
            "summary": concept.get("summary"),
            "domain_id": concept.get("domain_id"),
            "match_source": "synthetic-test-candidate",
            "candidate_snapshot": candidate_snapshot,
        }

    def _candidate_pool(self) -> tuple[dict, dict, dict]:
        from app.memory import repository

        first_id = repository.create_concept(
            "Java programming language", summary="A synthetic programming language."
        )
        second_id = repository.create_concept(
            "Java island", summary="A synthetic island in Indonesia."
        )
        stale_id = repository.create_concept(
            "Gradient descent", summary="Current synthetic candidate summary."
        )
        return (
            repository.get_concept(first_id),
            repository.get_concept(second_id),
            repository.get_concept(stale_id),
        )

    def _stored_node_id(self, graph_id: str, label: str) -> str:
        from app.memory import repository

        matches = [
            node for node in repository.get_nodes(graph_id)
            if node.get("label") == label
        ]
        self.assertEqual(len(matches), 1, (graph_id, label, matches))
        stored_id = matches[0].get("id")
        self.assertIsInstance(stored_id, str)
        self.assertTrue(stored_id)
        return stored_id

    def _matcher_with_pending_then_error(self, pool: tuple[dict, dict, dict]):
        first, second, stale = pool

        def match(label, note, vector, llm=None, *, candidate_sink=None):
            if label == "Java":
                if candidate_sink is not None:
                    candidate_sink[:] = [
                        self._candidate_record(first), self._candidate_record(second),
                    ]
                return None, "pending_alias_conflict", 0.5
            if label == "Gradient descent":
                stale_snapshot = {
                    "canonical_label": stale["canonical_label"],
                    "summary": "Stale synthetic summary from selection time.",
                    "domain_id": stale.get("domain_id"),
                }
                if candidate_sink is not None:
                    candidate_sink[:] = [
                        self._candidate_record(stale, snapshot=stale_snapshot),
                    ]
                return stale["id"], "candidate_match", 0.9
            raise AssertionError(f"unexpected synthetic alignment label: {label}")

        return match

    def _matcher_successful_retry(self, pool: tuple[dict, dict, dict]):
        first, second, stale = pool

        def match(label, note, vector, llm=None, *, candidate_sink=None):
            if label == "Java":
                if candidate_sink is not None:
                    candidate_sink[:] = [
                        self._candidate_record(first), self._candidate_record(second),
                    ]
                return None, "pending_alias_conflict", 0.5
            if label == "Gradient descent":
                if candidate_sink is not None:
                    candidate_sink[:] = [self._candidate_record(stale)]
                return stale["id"], "candidate_match", 0.9
            raise AssertionError(f"unexpected synthetic alignment label: {label}")

        return match

    def _matcher_pending_only(self, pool: tuple[dict, dict, dict]):
        first, second, _stale = pool

        def match(label, note, vector, llm=None, *, candidate_sink=None):
            if label != "Java":
                raise AssertionError(f"unexpected synthetic alignment label: {label}")
            if candidate_sink is not None:
                candidate_sink[:] = [
                    self._candidate_record(first), self._candidate_record(second),
                ]
            return None, "pending_alias_conflict", 0.5

        return match

    def _matcher_stale_owner_after_pending(
        self,
        pool: tuple[dict, dict, dict],
        job: dict,
    ):
        first, second, stale = pool
        owner_replaced = False

        def match(label, note, vector, llm=None, *, candidate_sink=None):
            nonlocal owner_replaced
            if label == "Java":
                if candidate_sink is not None:
                    candidate_sink[:] = [
                        self._candidate_record(first), self._candidate_record(second),
                    ]
                return None, "pending_alias_conflict", 0.5
            if label == "Gradient descent":
                if not owner_replaced:
                    connection = self.fixture.get_connection(self.fixture.database_path)
                    try:
                        connection.execute(
                            "UPDATE generation_jobs SET owner_token = ?, lease_expires_at = ? "
                            "WHERE job_id = ?",
                            (
                                f"replacement-{uuid.uuid4().hex}",
                                time.time() + 300,
                                job["id"],
                            ),
                        )
                        connection.commit()
                    finally:
                        connection.close()
                    owner_replaced = True
                stale_snapshot = {
                    "canonical_label": stale["canonical_label"],
                    "summary": "Stale synthetic summary from selection time.",
                    "domain_id": stale.get("domain_id"),
                }
                if candidate_sink is not None:
                    candidate_sink[:] = [
                        self._candidate_record(stale, snapshot=stale_snapshot),
                    ]
                return stale["id"], "candidate_match", 0.9
            raise AssertionError(f"unexpected synthetic alignment label: {label}")

        return match

    @staticmethod
    def _matcher_no_pending(label, note, vector, llm=None, *, candidate_sink=None):
        if candidate_sink is not None:
            candidate_sink.clear()
        return None, "no_candidate", 0.0

    @staticmethod
    def _memory_runtime_stub():
        return ({"code_sha256": "b" * 64, "mode": "stub"}, object())

    @staticmethod
    def _structured_stub(prompt, *, llm=None, retries=1):
        return {"summary": "Synthetic memory summary", "key_points": ["Synthetic point"]}

    def _execute_postprocess(
        self,
        job: dict,
        manifest: dict,
        *,
        matcher=None,
        align_side_effect=None,
    ) -> dict:
        from app.services import concept_alignment, generation_postprocess, generation_result

        runtime = ({"code_sha256": "a" * 64, "mode": "synthetic"}, None)

        def runner(active_job):
            postprocess = generation_postprocess.run_postprocess(manifest, active_job)
            return generation_result.build_persisted_generation_result(
                manifest, postprocess, active_job,
            )

        align_patch = (
            patch.object(
                concept_alignment, "align_graph_nodes", side_effect=align_side_effect,
            )
            if align_side_effect is not None
            else patch.object(concept_alignment, "_match_concept", side_effect=matcher)
        )
        with (
            patch.object(generation_postprocess, "_alignment_runtime", return_value=runtime),
            patch.object(
                generation_postprocess, "_memory_runtime", self._memory_runtime_stub,
            ),
            patch("app.services.llm.invoke_structured", side_effect=self._structured_stub),
            align_patch,
        ):
            self.fixture.jobs._execute(job, runner)
        snapshot = self.fixture.jobs.get_job(job["id"])
        self.assertIsNotNone(snapshot)
        return snapshot

    def _resume_job(self, job: dict, graph_id: str) -> dict:
        from app.memory.repos import generation_job_repo

        attempt, created, reason, error_code = generation_job_repo.create_post_save_attempt(
            job["id"],
            expected_graph_id=graph_id,
            request_id=f"pending-retry-{uuid.uuid4().hex}",
            runtime_id=job["_runtime_id"],
            path=self.fixture.database_path,
        )
        self.assertTrue(created, (reason, error_code))
        owner = uuid.uuid4().hex
        claimed = generation_job_repo.claim_job(
            job["id"],
            attempt=attempt,
            owner_token=owner,
            runtime_id=job["_runtime_id"],
            path=self.fixture.database_path,
        )
        self.assertIsNotNone(claimed)
        return {
            **claimed,
            "id": job["id"],
            "kind": "graph_generation",
            "attempt": attempt,
            "attempt_mode": "post_save",
            "_attempt_mode": "post_save",
            "_persisted": True,
            "_owner_token": owner,
            "_runtime_id": job["_runtime_id"],
            "_database_path": self.fixture.database_path,
            "payload": None,
            "timeout_seconds": 180.0,
            "trace": [],
            "total_tokens": 0,
        }

    def test_pending_and_alignment_error_are_persisted_on_failed_job(self):
        from app.memory.repos import graph_repo

        pending_node = self._node(
            "pending-node", "Java", "Ambiguous synthetic mention for a durable review."
        )
        error_node = self._node(
            "error-node", "Gradient descent", "A stale candidate representation must fail closed."
        )
        job, graph_id, manifest = self._new_core(
            title="pending plus alignment error",
            nodes=[pending_node, error_node],
        )
        stored_pending_node_id = self._stored_node_id(graph_id, pending_node["label"])
        pool = self._candidate_pool()

        snapshot = self._execute_postprocess(
            job,
            manifest,
            matcher=self._matcher_with_pending_then_error(pool),
        )

        self.assertEqual(snapshot["status"], "error", snapshot)
        result = snapshot["result"]
        self.assertIsInstance(result, dict)
        self.assertFalse(result["complete"])
        self.assertTrue(result["core_saved"])
        self.assertTrue(result["resumable"])
        self.assertFalse(result["retryable"])
        self.assertEqual(result["pending_completeness"], "partial")
        self.assertIsNone(result["pending_count"])
        self.assertEqual(result["pending_observed_count"], 1)
        self.assertEqual(len(result["pending_mentions"]), 1)
        self.assertTrue(result["alignment_failures"])

        pending = result["pending_mentions"][0]
        review_rows = self.fixture._read_rows(
            """SELECT id, state FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ?""",
            (graph_id, stored_pending_node_id),
        )
        self.assertEqual(len(review_rows), 1)
        self.assertEqual(pending["review_id"], review_rows[0]["id"])
        self.assertEqual(review_rows[0]["state"], "pending")
        self.assertEqual(pending["graph_id"], graph_id)
        self.assertEqual(pending["node_id"], stored_pending_node_id)

        self.assertIsNotNone(graph_repo.get_graph(graph_id))
        alignment_rows = self.fixture._read_rows(
            """SELECT status FROM generation_job_phases
               WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'""",
            (job["id"], graph_id),
        )
        self.assertEqual([row["status"] for row in alignment_rows], ["failed"])
        self.assertTrue(result.get("alignment_failures"))
        self.assertFalse(any(
            item.get("phase_key") == "alignment"
            for item in result.get("phase_receipts", [])
        ))
        self.assertEqual(result["alignment_failure_scope"]["job_id"], job["id"])
        self.assertEqual(result["alignment_failure_scope"]["attempt"], 1)
        self.assertEqual(result["alignment_failure_scope"]["root_graph_id"], graph_id)

    def test_correctly_fenced_retry_reuses_pending_review_and_preserves_success_shape(self):
        from app.memory.repos import generation_phase_repo

        pending_node = self._node(
            "pending-node", "Java", "Ambiguous synthetic mention for retry idempotence."
        )
        error_node = self._node(
            "error-node", "Gradient descent", "A stale candidate representation must fail closed."
        )
        job, graph_id, manifest = self._new_core(
            title="pending retry idempotence",
            nodes=[pending_node, error_node],
        )
        stored_pending_node_id = self._stored_node_id(graph_id, pending_node["label"])
        pool = self._candidate_pool()
        failed = self._execute_postprocess(
            job,
            manifest,
            matcher=self._matcher_with_pending_then_error(pool),
        )
        self.assertEqual(failed["status"], "error")
        first_id = failed["result"]["pending_mentions"][0]["review_id"]
        rows_before = self.fixture._read_rows(
            """SELECT id FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ?""",
            (graph_id, stored_pending_node_id),
        )
        self.assertEqual([row["id"] for row in rows_before], [first_id])

        resumed = self._resume_job(job, graph_id)
        final = self._execute_postprocess(
            resumed,
            manifest,
            matcher=self._matcher_successful_retry(pool),
        )
        self.assertEqual(final["status"], "done", final)
        result = final["result"]
        self.assertTrue(result["complete"])
        self.assertEqual(result["pending_count"], 1)
        self.assertEqual(len(result["pending_mentions"]), 1)
        self.assertEqual(result["pending_mentions"][0]["review_id"], first_id)
        self.assertFalse(result["pending_mentions"][0]["created"])

        rows_after = self.fixture._read_rows(
            """SELECT id, state FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ?""",
            (graph_id, stored_pending_node_id),
        )
        self.assertEqual(len(rows_after), 1)
        self.assertEqual(rows_after[0]["id"], first_id)
        self.assertEqual(rows_after[0]["state"], "pending")
        phase_rows = generation_phase_repo.list_phases(
            job["id"], path=self.fixture.database_path,
        )
        alignment = next(
            item for item in phase_rows
            if item["graph_id"] == graph_id and item["phase_key"] == "alignment"
        )
        self.assertEqual(alignment["status"], "done")
        self.assertEqual(alignment["attempt"], 2)

    def test_successful_pending_result_and_other_task_are_isolated(self):
        first_node = self._node(
            "pending-node", "Java", "Ambiguous synthetic mention with a complete report."
        )
        first_job, first_graph, first_manifest = self._new_core(
            title="pending success control",
            nodes=[first_node],
        )
        pool = self._candidate_pool()
        first = self._execute_postprocess(
            first_job,
            first_manifest,
            matcher=self._matcher_pending_only(pool),
        )
        self.assertEqual(first["status"], "done", first)
        first_result = first["result"]
        self.assertEqual(first_result["pending_count"], 1)
        self.assertEqual(first_result["concept_report"]["pending_count"], 1)
        first_review_id = first_result["pending_mentions"][0]["review_id"]

        clean_node = self._node(
            "clean-node", "Synthetic unmatched concept", "A separate task has no review."
        )
        clean_job, clean_graph, clean_manifest = self._new_core(
            title="separate no-pending task",
            nodes=[clean_node],
        )
        clean = self._execute_postprocess(
            clean_job,
            clean_manifest,
            matcher=self._matcher_no_pending,
        )
        self.assertEqual(clean["status"], "done", clean)
        clean_result = clean["result"]
        self.assertEqual(clean_result["pending_count"], 0)
        self.assertEqual(clean_result["pending_mentions"], [])
        self.assertNotIn(first_review_id, json.dumps(clean_result, ensure_ascii=False))
        self.assertEqual(self.fixture._read_rows(
            "SELECT id FROM concept_alignment_reviews WHERE graph_id = ?",
            (clean_graph,),
        ), [])

        stale_nodes = [
            self._node(
                "pending-node", "Java", "A persisted pending review must not outlive its owner."
            ),
            self._node(
                "error-node", "Gradient descent", "A changed owner must fail closed."
            ),
        ]
        stale_job, stale_graph, stale_manifest = self._new_core(
            title="stale owner cannot persist partial result",
            nodes=stale_nodes,
        )
        stale_matcher = self._matcher_stale_owner_after_pending(
            self._candidate_pool(), stale_job,
        )
        stale_snapshot = self._execute_postprocess(
            stale_job,
            stale_manifest,
            matcher=stale_matcher,
        )
        self.assertEqual(stale_snapshot["status"], "running", stale_snapshot)
        self.assertIsNone(stale_snapshot.get("result"))
        stale_reviews = self.fixture._read_rows(
            "SELECT id, state FROM concept_alignment_reviews WHERE graph_id = ?",
            (stale_graph,),
        )
        self.assertEqual(len(stale_reviews), 1)
        self.assertEqual(stale_reviews[0]["state"], "pending")

    def test_missing_alignment_snapshot_is_unknown_on_failed_job(self):
        pending_node = self._node(
            "pending-node", "Java", "No trustworthy alignment snapshot is returned."
        )
        job, graph_id, manifest = self._new_core(
            title="pending state unknown",
            nodes=[pending_node],
        )

        def fail_before_snapshot(*args, **kwargs):
            raise RuntimeError("synthetic failure before alignment result snapshot")

        snapshot = self._execute_postprocess(
            job,
            manifest,
            align_side_effect=fail_before_snapshot,
        )

        self.assertEqual(snapshot["status"], "error", snapshot)
        result = snapshot["result"]
        self.assertIsInstance(result, dict)
        self.assertFalse(result["complete"])
        self.assertTrue(result["core_saved"])
        self.assertTrue(result["resumable"])
        self.assertFalse(result["retryable"])
        self.assertEqual(result["pending_completeness"], "unknown")
        self.assertIsNone(result["pending_count"])
        self.assertEqual(result["pending_observed_count"], 0)
        self.assertEqual(result["pending_mentions"], [])
        self.assertTrue(result["alignment_failures"])

        rows = self.fixture._read_rows(
            """SELECT status FROM generation_job_phases
               WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'""",
            (job["id"], graph_id),
        )
        self.assertEqual([row["status"] for row in rows], ["failed"])

