"""Isolated contracts for content-free persisted-generation metrics."""

import json
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextvars import copy_context
from types import SimpleNamespace

from app.services.generation_observability import (
    record_model_call_finished,
    record_model_call_started,
    recording_stage,
    restore_metrics,
    snapshot_metrics,
)
from app.services.jobs import job_context


class GenerationObservabilityTest(unittest.TestCase):
    @staticmethod
    def _job(*, kind="graph_generation", persisted=True):
        return {
            "id": "synthetic-generation-job",
            "kind": kind,
            "_persisted": persisted,
            "status": "running",
            "attempt": 2,
            "total_tokens": 23,
        }

    def test_phase_attempts_record_elapsed_status_without_exception_text(self):
        job = self._job()
        with job_context(job):
            with recording_stage("parse"):
                pass
            with self.assertRaisesRegex(ValueError, "private phase failure"):
                with recording_stage("alignment"):
                    raise ValueError("private phase failure")

        metrics = snapshot_metrics(job)
        self.assertEqual(metrics["phases"]["parse"]["attempt_count"], 1)
        self.assertEqual(metrics["phases"]["parse"]["attempts"][0]["status"], "completed")
        self.assertGreaterEqual(metrics["phases"]["parse"]["attempts"][0]["elapsed_ms"], 0)
        self.assertEqual(metrics["phases"]["parse"]["status"], "completed")
        self.assertGreaterEqual(metrics["phases"]["parse"]["last_elapsed_ms"], 0)
        self.assertEqual(metrics["phases"]["alignment"]["failed_attempts"], 1)
        self.assertEqual(metrics["phases"]["alignment"]["status"], "failed")
        self.assertEqual(metrics["estimated_trace_tokens"], 23)
        self.assertNotIn("private phase failure", json.dumps(metrics))
        with self.assertRaises(ValueError):
            with recording_stage("not_a_phase"):
                pass

    def test_concurrent_copied_contexts_share_phase_lock_and_call_counts(self):
        job = self._job()
        call_count = 40
        with job_context(job):
            parent_context = copy_context()
        contexts = [parent_context.copy() for _ in range(call_count)]
        barrier = threading.Barrier(call_count)
        response = SimpleNamespace(
            usage_metadata={"input_tokens": 1, "output_tokens": 2, "total_tokens": 3},
            response_metadata={"token_usage": {"prompt_tokens": 1000}},
        )

        def record_one(context):
            def work():
                with recording_stage("generate"):
                    barrier.wait()
                    call_context = record_model_call_started()
                    record_model_call_finished(call_context, elapsed_ms=1, response=response)

            context.run(work)

        with ThreadPoolExecutor(max_workers=call_count) as pool:
            list(pool.map(record_one, contexts))

        metrics = snapshot_metrics(job)
        self.assertEqual(metrics["phases"]["generate"]["attempt_count"], call_count)
        self.assertEqual(metrics["phases"]["generate"]["attempt_drop_count"], call_count - 32)
        self.assertEqual(len(metrics["phases"]["generate"]["attempts"]), 32)
        self.assertEqual(metrics["phases"]["generate"]["active_attempts"], 0)
        self.assertEqual(metrics["phases"]["generate"]["completed_attempts"], call_count)
        self.assertTrue(all(
            item["status"] == "completed" and item["job_attempt"] == 2
            for item in metrics["phases"]["generate"]["attempts"]
        ))
        self.assertEqual(metrics["observed_model_calls"]["attempted"], call_count)
        self.assertEqual(metrics["observed_model_calls"]["succeeded"], call_count)
        self.assertEqual(metrics["observed_model_calls"]["in_flight"], 0)
        self.assertEqual(metrics["provider_tokens"]["input_known_call_count"], call_count)
        self.assertEqual(metrics["provider_tokens"]["output_known_call_count"], call_count)
        self.assertEqual(metrics["provider_tokens"]["total_known_call_count"], call_count)
        self.assertEqual(metrics["provider_tokens"]["input_tokens"], call_count)
        self.assertEqual(metrics["provider_tokens"]["output_tokens"], call_count * 2)
        self.assertEqual(metrics["provider_tokens"]["total_tokens"], call_count * 3)
        json.dumps(metrics, allow_nan=False)

    def test_unknown_usage_zero_usage_and_failure_counts_do_not_leak_content(self):
        job = self._job()
        with job_context(job):
            unknown_call = record_model_call_started()
            record_model_call_finished(
                unknown_call,
                elapsed_ms=4,
                response={
                    "content": "private prompt and response",
                    "response_metadata": {
                        "api_key": "secret-value",
                        "token_usage": {
                            "input_tokens": "17",
                            "output_tokens": True,
                            "total_tokens": float("nan"),
                        },
                    },
                },
            )
            zero_call = record_model_call_started()
            record_model_call_finished(
                zero_call,
                elapsed_ms=5,
                response=SimpleNamespace(
                    content="private provider response",
                    usage_metadata={"input_tokens": 0, "output_tokens": 4, "total_tokens": 4},
                    response_metadata={
                        "token_usage": {"prompt_tokens": 900, "total_tokens": 904},
                        "authorization": "secret-header",
                    },
                ),
            )
            failed_call = record_model_call_started()
            record_model_call_finished(
                failed_call,
                elapsed_ms=6,
                error=RuntimeError("provider error contains secret-value"),
            )

        metrics = snapshot_metrics(job)
        calls = metrics["observed_model_calls"]
        usage = metrics["provider_tokens"]
        self.assertEqual((calls["attempted"], calls["succeeded"], calls["failed"]), (3, 2, 1))
        self.assertEqual((usage["unknown_call_count"], usage["input_known_call_count"]), (2, 1))
        self.assertEqual(usage["output_known_call_count"], 1)
        self.assertEqual(usage["total_known_call_count"], 1)
        self.assertEqual(usage["input_tokens"], 0)
        self.assertEqual(usage["output_tokens"], 4)
        self.assertEqual(usage["total_tokens"], 4)
        serialized = json.dumps(metrics, allow_nan=False)
        for private_value in (
            "private prompt", "private provider response", "secret-value", "secret-header",
            "provider error",
        ):
            self.assertNotIn(private_value, serialized)

    def test_partial_usage_has_per_field_coverage_and_missing_values_stay_null(self):
        job = self._job()
        with job_context(job):
            call_context = record_model_call_started("longtext")
            record_model_call_finished(
                call_context,
                elapsed_ms=7,
                response={"usage_metadata": {"input_tokens": 7}},
            )

        usage = snapshot_metrics(job)["provider_tokens"]
        self.assertEqual(usage["input_tokens"], 7)
        self.assertEqual(usage["input_known_call_count"], 1)
        self.assertIsNone(usage["output_tokens"])
        self.assertEqual(usage["output_known_call_count"], 0)
        self.assertIsNone(usage["total_tokens"])
        self.assertEqual(usage["total_known_call_count"], 0)
        self.assertEqual(usage["unknown_call_count"], 0)

    def test_started_call_stays_private_and_in_flight_until_finished(self):
        job = self._job()
        with job_context(job):
            call_context = record_model_call_started("api_key=private-context")

        metrics = snapshot_metrics(job)
        self.assertEqual(metrics["observed_model_calls"]["attempted"], 1)
        self.assertEqual(metrics["observed_model_calls"]["in_flight"], 1)
        self.assertEqual(metrics["observed_model_calls"]["succeeded"], 0)
        self.assertEqual(metrics["observed_model_calls"]["failed"], 0)
        self.assertIsNone(metrics["provider_tokens"]["input_tokens"])
        self.assertEqual(metrics["provider_tokens"]["unknown_call_count"], 0)
        self.assertIn(call_context.call_id, job["_generation_metrics"]["_active_calls"])
        serialized = json.dumps(metrics, allow_nan=False)
        self.assertNotIn(call_context.call_id, serialized)
        self.assertNotIn("api_key=private-context", serialized)

        record_model_call_finished(call_context, elapsed_ms=3, error=RuntimeError("private failure"))
        self.assertEqual(snapshot_metrics(job)["observed_model_calls"]["in_flight"], 0)

    def test_duplicate_finish_does_not_double_count_call_or_usage(self):
        job = self._job()
        with job_context(job):
            call_context = record_model_call_started()
            response = {"usage_metadata": {"input_tokens": 3, "output_tokens": 4, "total_tokens": 7}}
            record_model_call_finished(call_context, elapsed_ms=8, response=response)
            record_model_call_finished(
                call_context,
                elapsed_ms=99,
                response={"usage_metadata": {"input_tokens": 300, "output_tokens": 400, "total_tokens": 700}},
                error=RuntimeError("late duplicate"),
            )

        metrics = snapshot_metrics(job)
        self.assertEqual(metrics["observed_model_calls"]["attempted"], 1)
        self.assertEqual(metrics["observed_model_calls"]["succeeded"], 1)
        self.assertEqual(metrics["observed_model_calls"]["failed"], 0)
        self.assertEqual(metrics["observed_model_calls"]["elapsed_ms"], 8)
        self.assertEqual(metrics["provider_tokens"]["input_tokens"], 3)
        self.assertEqual(metrics["provider_tokens"]["output_tokens"], 4)
        self.assertEqual(metrics["provider_tokens"]["total_tokens"], 7)

    def test_restored_in_flight_call_becomes_unknown_instead_of_success(self):
        original = self._job()
        with job_context(original):
            call_context = record_model_call_started()
        persisted_snapshot = snapshot_metrics(original)
        self.assertEqual(persisted_snapshot["observed_model_calls"]["in_flight"], 1)

        resumed = self._job()
        resumed["attempt"] = 3
        resumed["_generation_metrics"] = restore_metrics(persisted_snapshot)
        metrics = snapshot_metrics(resumed)
        self.assertEqual(metrics["observed_model_calls"]["attempted"], 1)
        self.assertEqual(metrics["observed_model_calls"]["succeeded"], 0)
        self.assertEqual(metrics["observed_model_calls"]["failed"], 0)
        self.assertEqual(metrics["observed_model_calls"]["in_flight"], 0)
        self.assertEqual(metrics["observed_model_calls"]["unknown_completion_count"], 1)
        self.assertEqual(metrics["provider_tokens"]["unknown_call_count"], 1)
        self.assertIsNone(metrics["provider_tokens"]["total_tokens"])
        self.assertNotIn(call_context.call_id, json.dumps(metrics))

    def test_ask_and_non_generation_jobs_are_not_instrumented(self):
        ask_job = self._job(kind="ask", persisted=False)
        with job_context(ask_job):
            with recording_stage("quiz"):
                pass
            call_context = record_model_call_started()
            record_model_call_finished(
                call_context,
                elapsed_ms=1,
                response={"usage_metadata": {"input_tokens": 99}},
            )
        self.assertNotIn("_generation_metrics", ask_job)
        self.assertIsNone(snapshot_metrics(ask_job))

        other_job = self._job(kind="other_persisted_kind", persisted=True)
        call_context = record_model_call_started(other_job)
        record_model_call_finished(call_context, elapsed_ms=1, error=RuntimeError("ignored"))
        self.assertNotIn("_generation_metrics", other_job)
        self.assertIsNone(snapshot_metrics(other_job))


if __name__ == "__main__":
    unittest.main()
