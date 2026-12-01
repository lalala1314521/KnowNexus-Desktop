"""Focused checks for pending-review visibility after later post-save failures."""

from __future__ import annotations

import unittest
from contextlib import ExitStack
from unittest.mock import patch

from tests.test_generation_pending_failure import (
    GenerationPendingFailureTest as _PendingFixtureHelpers,
)


class GenerationPostprocessPendingFailureTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        super().setUpClass()
        _PendingFixtureHelpers.setUpClass()

    @classmethod
    def tearDownClass(cls) -> None:
        try:
            _PendingFixtureHelpers.tearDownClass()
        finally:
            super().tearDownClass()

    def setUp(self) -> None:
        super().setUp()
        self.fixture_helpers = _PendingFixtureHelpers(
            "test_pending_and_alignment_error_are_persisted_on_failed_job"
        )
        self.fixture_helpers.setUp()
        self.fixture = self.fixture_helpers.fixture

    def tearDown(self) -> None:
        try:
            self.fixture_helpers.tearDown()
        finally:
            super().tearDown()

    def _execute_with_phase_failure(
        self,
        job: dict,
        manifest: dict,
        *,
        matcher,
        failed_phase: str,
    ) -> dict:
        from app.services import concept_alignment, generation_postprocess

        def runner(active_job):
            return generation_postprocess.run_postprocess(manifest, active_job)

        with ExitStack() as stack:
            stack.enter_context(patch.object(
                generation_postprocess,
                "_alignment_runtime",
                return_value=({"code_sha256": "a" * 64, "mode": "synthetic"}, None),
            ))
            stack.enter_context(patch.object(
                generation_postprocess,
                "_memory_runtime",
                self.fixture_helpers._memory_runtime_stub,
            ))
            stack.enter_context(patch(
                "app.services.llm.invoke_structured",
                side_effect=self.fixture_helpers._structured_stub,
            ))
            stack.enter_context(patch.object(
                concept_alignment, "_match_concept", side_effect=matcher,
            ))
            if failed_phase == "memory":
                stack.enter_context(patch.object(
                    generation_postprocess,
                    "_prepare_memory_work",
                    side_effect=RuntimeError("synthetic memory phase failure"),
                ))
            elif failed_phase == "quiz":
                stack.enter_context(patch.object(
                    generation_postprocess,
                    "_quiz_identity",
                    return_value={"code_sha256": "c" * 64, "spec_version": "synthetic"},
                ))
                stack.enter_context(patch.object(
                    generation_postprocess,
                    "_compile_quiz_plan",
                    side_effect=RuntimeError("synthetic quiz phase failure"),
                ))
            else:
                raise AssertionError(f"unexpected failure phase: {failed_phase}")
            self.fixture.jobs._execute(job, runner)

        snapshot = self.fixture.jobs.get_job(job["id"])
        self.assertIsNotNone(snapshot)
        return snapshot

    def _pending_job(self, title: str) -> tuple[dict, str, dict]:
        helper = self.fixture_helpers
        node = helper._node(
            "pending-node",
            "Java",
            "Ambiguous synthetic mention retained as a durable review.",
        )
        job, graph_id, manifest = helper._new_core(
            title=title,
            nodes=[node],
            auto_link=False,
        )
        return job, graph_id, manifest

    def _assert_partial_pending(self, snapshot: dict, graph_id: str, phase_key: str) -> dict:
        self.assertEqual(snapshot["status"], "error", snapshot)
        result = snapshot["result"]
        self.assertIsInstance(result, dict)
        self.assertFalse(result["complete"])
        self.assertTrue(result["core_saved"])
        self.assertTrue(result["resumable"])
        self.assertFalse(result["retryable"])
        self.assertIsNone(result["pending_count"])
        self.assertEqual(result["pending_observed_count"], 1)
        self.assertEqual(result["pending_completeness"], "partial")
        self.assertEqual(len(result["pending_mentions"]), 1)
        self.assertNotIn("alignment_failures", result)
        self.assertEqual(result["postprocess_failures"], [{
            "graph_id": graph_id,
            "phase_key": phase_key,
            "status": "failed",
            "type": "RuntimeError",
        }])
        self.assertEqual(result["postprocess_failure_scope"]["job_id"], snapshot["id"])
        self.assertEqual(result["postprocess_failure_scope"]["attempt"], snapshot["attempt"])
        self.assertEqual(result["postprocess_failure_scope"]["root_graph_id"], graph_id)
        return result

    def test_alignment_pending_survives_memory_failure_in_persisted_job_result(self):
        helper = self.fixture_helpers
        job, graph_id, manifest = self._pending_job("pending then memory failure")
        result = self._assert_partial_pending(
            self._execute_with_phase_failure(
                job,
                manifest,
                matcher=helper._matcher_pending_only(helper._candidate_pool()),
                failed_phase="memory",
            ),
            graph_id,
            "memory",
        )

        self.assertEqual(
            [(item["graph_id"], item["phase_key"], item["status"])
             for item in result["phase_receipts"]],
            [(graph_id, "alignment", "done")],
        )
        review_id = result["pending_mentions"][0]["review_id"]
        rows = self.fixture._read_rows(
            "SELECT id, state FROM concept_alignment_reviews WHERE graph_id = ?",
            (graph_id,),
        )
        self.assertEqual(rows, [{"id": review_id, "state": "pending"}])

    def test_pending_and_prior_done_receipts_survive_quiz_failure(self):
        helper = self.fixture_helpers
        job, graph_id, manifest = self._pending_job("pending then quiz failure")
        result = self._assert_partial_pending(
            self._execute_with_phase_failure(
                job,
                manifest,
                matcher=helper._matcher_pending_only(helper._candidate_pool()),
                failed_phase="quiz",
            ),
            graph_id,
            "quiz",
        )

        self.assertEqual(
            [(item["graph_id"], item["phase_key"], item["status"])
             for item in result["phase_receipts"]],
            [(graph_id, "alignment", "done"), (graph_id, "memory", "done")],
        )
        pending_id = result["pending_mentions"][0]["review_id"]
        rows = self.fixture._read_rows(
            "SELECT id, state FROM concept_alignment_reviews WHERE graph_id = ?",
            (graph_id,),
        )
        self.assertEqual(rows, [{"id": pending_id, "state": "pending"}])

    def test_router_pending_projection_preserves_partial_and_unknown_contracts(self):
        from types import SimpleNamespace

        from app.services.jobs import JobPartialFailure
        from app.web.routers import graphs as graphs_router
        from app.web.schemas import GenerateRequest

        pending = [{"graph_id": "graph-a", "node_id": "node-a", "review_id": "review-a"}]
        partial = {
            "pending_count": None,
            "pending_observed_count": 1,
            "pending_completeness": "partial",
            "pending_mentions": pending,
        }
        graph_row = {"id": "graph-a", "title": "Synthetic", "graph_type": "learning"}

        class _LegacyGraphRunner:
            def invoke(self, *_args, **_kwargs):
                return {
                    "error": "synthetic generation failure",
                    "current_graph_id": "graph-a",
                    **partial,
                }

        with (
            patch.object(graphs_router, "_validate_source_reference", return_value=(None, None)),
            patch.object(graphs_router, "get_graph_runner", return_value=_LegacyGraphRunner()),
            patch.object(graphs_router.repository, "get_graph", return_value=graph_row),
        ):
            legacy_response = graphs_router.generate_graph(GenerateRequest(content="synthetic"))

        self.assertTrue(legacy_response["ok"])
        legacy_data = legacy_response["data"]
        self.assertIsNone(legacy_data["pending_count"])
        self.assertEqual(legacy_data["pending_observed_count"], 1)
        self.assertEqual(legacy_data["pending_completeness"], "partial")
        self.assertEqual(legacy_data["pending_mentions"], pending)

        class _StreamGraphRunner:
            def stream(self, *_args, **_kwargs):
                yield {"agent": {
                    "error": "synthetic stream failure",
                    "current_graph_id": "graph-a",
                    "concept_report": partial,
                }}

        with (
            patch.object(graphs_router, "_validate_source_reference", return_value=(None, None)),
            patch.object(graphs_router, "get_graph_runner", return_value=_StreamGraphRunner()),
            patch("app.graph.trace.build_trace_events", return_value=[]),
        ):
            runner = graphs_router._graph_generation_runner_factory({
                "content": "synthetic",
                "auto_link": False,
            })
            with self.assertRaises(JobPartialFailure) as raised:
                runner(None)

        stream_result = raised.exception.result
        self.assertIsNone(stream_result["pending_count"])
        self.assertEqual(stream_result["pending_observed_count"], 1)
        self.assertEqual(stream_result["pending_completeness"], "partial")
        self.assertEqual(stream_result["pending_mentions"], pending)

        from app.web.routers.graphs import _public_pending_fields

        self.assertEqual(
            _public_pending_fields({}, failed=True),
            {
                "pending_count": None,
                "pending_mentions": [],
                "pending_observed_count": 0,
                "pending_completeness": "unknown",
            },
        )
        self.assertEqual(
            _public_pending_fields({}, failed=False),
            {"pending_count": 0, "pending_mentions": []},
        )


if __name__ == "__main__":
    unittest.main()
