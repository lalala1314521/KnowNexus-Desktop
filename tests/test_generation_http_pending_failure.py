"""HTTP and persisted-job coverage for pending reviews after postprocess failures.

All graph, review, and job rows are created in the inherited fresh SQLite
fixture. HTTP requests use the real graphs router through an in-process
FastAPI TestClient; generator output is explicitly synthetic where noted.
"""

from __future__ import annotations

import unittest
from contextlib import ExitStack
from unittest.mock import patch

from tests.test_generation_pending_failure import (
    GenerationPendingFailureTest as _PendingFixtureHelpers,
)


def _raise_synthetic_auto_link_failure(*args, **kwargs):
    """Fail during the real auto-link phase after identity inspection succeeds."""
    raise RuntimeError("synthetic auto-link phase failure")


class GenerationHttpPendingFailureTest(unittest.TestCase):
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
            "test_pending_and_alignment_error_are_persisted_on_failed_job",
        )
        self.fixture_helpers.setUp()
        self.fixture = self.fixture_helpers.fixture
        self.db_path = self.fixture.database_path

    def tearDown(self) -> None:
        try:
            self.fixture_helpers.tearDown()
        finally:
            super().tearDown()

    def _saved_pending_core(
        self,
        title: str,
        *,
        auto_link: bool,
    ) -> tuple[dict, str, dict, object]:
        node = self.fixture_helpers._node(
            "untrusted-input-id",
            "Java",
            "Ambiguous synthetic mention for HTTP pending propagation.",
        )
        job, graph_id, manifest = self.fixture_helpers._new_core(
            title=title,
            nodes=[node],
            auto_link=auto_link,
        )
        pool = self.fixture_helpers._candidate_pool()
        matcher = self.fixture_helpers._matcher_pending_only(pool)
        return job, graph_id, manifest, matcher

    def _execute_postprocess(
        self,
        job: dict,
        manifest: dict,
        *,
        matcher,
        auto_link_error: bool = False,
    ) -> tuple[dict, dict | None]:
        from app.services import concept_alignment, generation_postprocess, generation_result
        from app.services import graph_management

        captured: dict[str, dict] = {}

        def runner(active_job):
            postprocess = generation_postprocess.run_postprocess(manifest, active_job)
            captured["postprocess"] = postprocess
            return generation_result.build_persisted_generation_result(
                manifest,
                postprocess,
                active_job,
            )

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
                concept_alignment,
                "_match_concept",
                side_effect=matcher,
            ))
            if auto_link_error:
                stack.enter_context(patch.object(
                    graph_management,
                    "prepare_auto_link_candidates",
                    new=_raise_synthetic_auto_link_failure,
                ))
            self.fixture.jobs._execute(job, runner)

        snapshot = self.fixture.jobs.get_job(job["id"])
        self.assertIsNotNone(snapshot)
        return snapshot, captured.get("postprocess")

    @staticmethod
    def _router_test_client():
        from fastapi import FastAPI
        from fastapi.testclient import TestClient

        from app.web.routers import graphs as graphs_router

        app = FastAPI()
        app.include_router(graphs_router.router, prefix="/api/v1")
        return TestClient(app)

    def test_auto_link_failure_pending_is_visible_over_job_http(self):
        from app.memory.repos import generation_phase_repo

        job, graph_id, manifest, matcher = self._saved_pending_core(
            "HTTP auto-link failure after pending alignment",
            auto_link=True,
        )
        self.assertIs(manifest.get("post_options", {}).get("auto_link"), True)

        snapshot, postprocess = self._execute_postprocess(
            job,
            manifest,
            matcher=matcher,
            auto_link_error=True,
        )

        self.assertIsNone(postprocess)
        self.assertEqual(snapshot["status"], "error", snapshot)
        result = snapshot["result"]
        self.assertFalse(result["complete"])
        self.assertIsNone(result["pending_count"])
        self.assertEqual(result["pending_observed_count"], 1)
        self.assertEqual(result["pending_completeness"], "partial")
        self.assertEqual(len(result["pending_mentions"]), 1)
        self.assertEqual(
            [(item["phase_key"], item["status"]) for item in result["phase_receipts"]],
            [("alignment", "done"), ("memory", "done")],
        )
        self.assertEqual(result["postprocess_failures"], [{
            "graph_id": graph_id,
            "phase_key": "auto_link",
            "status": "failed",
            "type": "RuntimeError",
        }])

        stored_node_id = self.fixture_helpers._stored_node_id(graph_id, "Java")
        review_rows = self.fixture._read_rows(
            "SELECT id, state FROM concept_alignment_reviews "
            "WHERE graph_id = ? AND node_id = ?",
            (graph_id, stored_node_id),
        )
        self.assertEqual(len(review_rows), 1)
        self.assertEqual(review_rows[0]["state"], "pending")
        self.assertEqual(result["pending_mentions"][0]["review_id"], review_rows[0]["id"])
        phase_rows = generation_phase_repo.list_phases(
            job["id"], path=self.db_path,
        )
        self.assertEqual(
            {row["phase_key"]: row["status"] for row in phase_rows},
            {"alignment": "done", "memory": "done", "auto_link": "failed"},
        )

        with self._router_test_client() as client:
            response = client.get(f"/api/v1/jobs/{job['id']}")
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertTrue(body["ok"])
        http_job = body["data"]
        self.assertEqual(http_job["status"], "error")
        self.assertEqual(http_job["result"]["pending_count"], None)
        self.assertEqual(http_job["result"]["pending_observed_count"], 1)
        self.assertEqual(http_job["result"]["pending_completeness"], "partial")
        self.assertEqual(
            http_job["result"]["pending_mentions"][0]["review_id"], review_rows[0]["id"],
        )
        self.assertEqual(
            http_job["result"]["postprocess_failures"][0]["phase_key"], "auto_link",
        )

    def test_generate_graph_http_serializes_synthetic_partial_with_saved_graph(self):
        from app.memory import repository
        from app.services import generation_result
        from app.web.routers import graphs as graphs_router

        job, graph_id, manifest, matcher = self._saved_pending_core(
            "HTTP synthetic partial generation result",
            auto_link=False,
        )
        snapshot, postprocess = self._execute_postprocess(
            job,
            manifest,
            matcher=matcher,
        )
        self.assertEqual(snapshot["status"], "done", snapshot)
        self.assertIsInstance(postprocess, dict)
        partial = generation_result.build_postprocess_failure_result(
            manifest,
            job,
            phase_receipts=postprocess["phase_receipts"],
            graph_id=graph_id,
            phase_key="auto_link",
            failure_type="RuntimeError",
        )
        partial["error"] = "synthetic generator returned a partial postprocess result"
        partial["current_graph_id"] = graph_id

        class SyntheticGraphRunner:
            def __init__(self):
                self.calls: list[tuple[dict, dict]] = []

            def invoke(self, state, run_config):
                self.calls.append((state, run_config))
                return partial

        runner = SyntheticGraphRunner()
        with (
            patch.object(graphs_router, "get_graph_runner", return_value=runner),
            self._router_test_client() as client,
        ):
            response = client.post(
                "/api/v1/graphs/generate",
                json={"content": "synthetic route request", "auto_link": False},
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(len(runner.calls), 1)
        self.assertIsInstance(runner.calls[0][0], dict)
        body = response.json()
        self.assertTrue(body["ok"])
        data = body["data"]
        self.assertEqual(data["id"], graph_id)
        self.assertEqual(data["title"], repository.get_graph(graph_id)["title"])
        self.assertFalse(data["complete"])
        self.assertIsNone(data["pending_count"])
        self.assertEqual(data["pending_observed_count"], 1)
        self.assertEqual(data["pending_completeness"], "partial")
        self.assertEqual(len(data["pending_mentions"]), 1)
        self.assertEqual(
            data["pending_mentions"][0]["review_id"],
            partial["pending_mentions"][0]["review_id"],
        )
        self.assertIn("synthetic generator returned", data["warnings"][0])

        review_rows = self.fixture._read_rows(
            "SELECT id, state FROM concept_alignment_reviews WHERE graph_id = ?",
            (graph_id,),
        )
        self.assertEqual(len(review_rows), 1)
        self.assertEqual(review_rows[0]["state"], "pending")

    def test_generate_graph_http_marks_missing_pending_total_unknown(self):
        from app.memory import repository
        from app.web.routers import graphs as graphs_router

        job, graph_id, _manifest, _matcher = self._saved_pending_core(
            "HTTP unknown pending total",
            auto_link=False,
        )
        del job

        class SyntheticGraphRunner:
            def invoke(self, state, run_config):
                return {
                    "error": "synthetic failure without pending observation",
                    "current_graph_id": graph_id,
                }

        runner = SyntheticGraphRunner()
        with (
            patch.object(graphs_router, "get_graph_runner", return_value=runner),
            self._router_test_client() as client,
        ):
            response = client.post(
                "/api/v1/graphs/generate",
                json={"content": "synthetic unknown-result request", "auto_link": False},
            )

        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()["data"]
        self.assertEqual(data["id"], graph_id)
        self.assertIsNotNone(repository.get_graph(graph_id))
        self.assertFalse(data["complete"])
        self.assertIsNone(data["pending_count"])
        self.assertEqual(data["pending_observed_count"], 0)
        self.assertEqual(data["pending_completeness"], "unknown")
        self.assertEqual(data["pending_mentions"], [])
        self.assertEqual(
            self.fixture._read_rows(
                "SELECT id FROM concept_alignment_reviews WHERE graph_id = ?",
                (graph_id,),
            ),
            [],
        )


if __name__ == "__main__":
    unittest.main()
