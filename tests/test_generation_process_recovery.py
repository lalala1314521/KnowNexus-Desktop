"""Process-boundary recovery contracts over fresh synthetic SQLite only.

The hard-kill case commits one post-save receipt in a child, terminates only
that marked child, then resumes from a second process. The missing-receipt
case synthesizes a legacy-shaped partial DB by deleting one receipt created by
the real postprocess dispatcher in this fresh fixture; it does not inspect or
migrate a user's historical database.
"""

from __future__ import annotations

import hashlib
import json
import multiprocessing
import os
from pathlib import Path
import tempfile
import threading
import time
import unittest
import uuid

import psutil
from unittest.mock import patch

from tests.test_generation_pending_failure import (
    GenerationPendingFailureTest as _PendingFixtureHelpers,
)


_PROVIDER_ENV_KEYS = (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "OPENAI_API_KEY",
    "OPENAI_COMPATIBLE_API_KEY", "OPENAI_BASE_URL", "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY", "GEMINI_API_KEY", "COHERE_API_KEY", "QWEN_API_KEY",
    "DASHSCOPE_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    "OPEN_METEO_API_KEY", "HF_TOKEN",
)


def _child_environment(database_path: str) -> None:
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["DATABASE_PATH"] = database_path
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    for key in _PROVIDER_ENV_KEYS:
        os.environ[key] = ""
    tempfile.tempdir = str(Path(database_path).parent)


def _trusted_job_context(
    claimed: dict,
    *,
    job_id: str,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    database_path: str,
) -> dict:
    return {
        **claimed,
        "id": job_id,
        "kind": "graph_generation",
        "payload_version": 1,
        "status": "running",
        "attempt": attempt,
        "attempt_mode": "post_save",
        "timeout_seconds": 180.0,
        "_attempt_mode": "post_save",
        "_persisted": True,
        "_owner_token": owner_token,
        "_runtime_id": runtime_id,
        "_database_path": database_path,
        "trace": [],
        "total_tokens": 0,
        "_state_lock": threading.RLock(),
    }


def _phase_input_sha(graph_id: str, phase_key: str, version: int) -> str:
    material = f"stage6-process-recovery-v1:{graph_id}:{phase_key}:{version}"
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def _hard_crash_worker(
    database_path: str,
    job_id: str,
    graph_id: str,
    phase_key: str,
    version: int,
    input_sha: str,
    attempt: int,
    owner_token: str,
    marker_path: str,
    marker_token: str,
    ready,
) -> None:
    process = psutil.Process(os.getpid())
    marker = {
        "marker_token": marker_token,
        "pid": os.getpid(),
        "create_time": process.create_time(),
        "phase_state": "starting",
    }
    Path(marker_path).write_text(json.dumps(marker), encoding="utf-8")
    restore_guards = None
    try:
        _child_environment(database_path)
        from tests.test_generation_postprocess import _install_guards, _remove_guards

        _install_guards()
        restore_guards = _remove_guards
        from app import config
        from app.memory.repos import generation_job_repo, generation_phase_repo
        from app.services import jobs

        config.DATABASE_PATH = database_path
        runtime_id = jobs._runtime_id
        claimed = generation_job_repo.claim_job(
            job_id,
            attempt=attempt,
            owner_token=owner_token,
            runtime_id=runtime_id,
            path=database_path,
        )
        if claimed is None:
            raise AssertionError("synthetic child could not claim its post-save attempt")
        job = _trusted_job_context(
            claimed,
            job_id=job_id,
            attempt=attempt,
            owner_token=owner_token,
            runtime_id=runtime_id,
            database_path=database_path,
        )
        begun = generation_phase_repo.begin_phase(
            job, graph_id, phase_key, input_sha, version,
        )
        if begun.get("status") != "running":
            raise AssertionError("child did not start the planned phase")
        completed = generation_phase_repo.complete_phase(
            job,
            graph_id,
            phase_key,
            input_sha,
            version,
            {"synthetic_checkpoint": "committed-before-process-kill"},
        )
        if completed.get("status") != "done":
            raise AssertionError("child phase receipt was not committed")
        marker.update({"phase_state": "receipt_committed", "child_guards_installed": True})
        Path(marker_path).write_text(json.dumps(marker), encoding="utf-8")
        ready.set()
        while True:
            time.sleep(0.25)
    except BaseException as exc:
        marker.update({
            "phase_state": "child_error",
            "error_type": type(exc).__name__,
            "child_guards_installed": restore_guards is not None,
        })
        Path(marker_path).write_text(json.dumps(marker), encoding="utf-8")
        ready.set()
        raise
    finally:
        if restore_guards is not None:
            restore_guards()


def _resume_in_new_process(
    database_path: str,
    job_id: str,
    graph_id: str,
    phase_key: str,
    version: int,
    input_sha: str,
    output_path: str,
    marker_path: str,
    marker_token: str,
) -> None:
    marker = {
        "marker_token": marker_token,
        "pid": os.getpid(),
        "create_time": psutil.Process(os.getpid()).create_time(),
        "phase_state": "starting",
    }
    Path(marker_path).write_text(json.dumps(marker), encoding="utf-8")
    restore_guards = None
    try:
        _child_environment(database_path)
        from tests.test_generation_postprocess import _install_guards, _remove_guards

        _install_guards()
        restore_guards = _remove_guards
        from app import config
        from app.memory.repos import generation_job_repo, generation_phase_repo
        from app.services import jobs

        config.DATABASE_PATH = database_path
        before = generation_job_repo.get_job(
            job_id, runtime_id=jobs._runtime_id, path=database_path,
        )
        factory = lambda _manifest, _plan: lambda _job: {
            "id": graph_id, "complete": False,
        }
        with (
            patch.dict(jobs._resume_factories, {
                ("graph_generation", int(before["payload_version"])): factory,
            }),
            patch.object(jobs, "_enqueue", return_value=True),
        ):
            queued = jobs.resume_persisted_job(
                job_id, graph_id, f"process-recovery-{uuid.uuid4().hex[:12]}",
            )
        if queued is None:
            raise AssertionError("new process could not queue explicit resume")
        attempt = int(queued["attempt"])
        owner_token = f"recovery-owner-{uuid.uuid4().hex}"
        runtime_id = f"recovery-runtime-{uuid.uuid4().hex}"
        claimed = generation_job_repo.claim_job(
            job_id,
            attempt=attempt,
            owner_token=owner_token,
            runtime_id=runtime_id,
            path=database_path,
        )
        if claimed is None:
            raise AssertionError("new process could not claim the resumed attempt")
        active_job = _trusted_job_context(
            claimed,
            job_id=job_id,
            attempt=attempt,
            owner_token=owner_token,
            runtime_id=runtime_id,
            database_path=database_path,
        )
        reused: dict[str, object] = {}

        def resume_runner(job: dict | None) -> dict:
            assert job is not None
            receipt = generation_phase_repo.begin_phase(
                job, graph_id, phase_key, input_sha, version,
            )
            reused.update(receipt)
            return {"id": graph_id, "complete": False}

        jobs._execute(active_job, resume_runner)
        after = generation_job_repo.get_job(
            job_id, runtime_id=jobs._runtime_id, path=database_path,
        )
        phases = generation_phase_repo.list_phases(job_id, database_path)
        exact = [
            item for item in phases
            if item["graph_id"] == graph_id
            and item["phase_key"] == phase_key
            and item["version"] == version
            and item["input_sha256"] == input_sha
        ]
        payload = {
            "before_status": before["status"],
            "before_resumable": before["resumable"],
            "resume_attempt": attempt,
            "resume_status": queued["status"],
            "reused_phase_status": reused.get("status"),
            "reused_phase_attempt": reused.get("attempt"),
            "after_status": after["status"],
            "after_complete": (after.get("result") or {}).get("complete"),
            "after_resumable": after["resumable"],
            "exact_receipt_count": len(exact),
            "exact_receipt_status": exact[0]["status"] if exact else None,
            "exact_receipt_attempt": exact[0]["attempt"] if exact else None,
            "child_guards_installed": True,
        }
        Path(output_path).write_text(json.dumps(payload), encoding="utf-8")
        marker["phase_state"] = "recovery_complete"
        Path(marker_path).write_text(json.dumps(marker), encoding="utf-8")
    except BaseException as exc:
        marker.update({"phase_state": "child_error", "error_type": type(exc).__name__})
        Path(marker_path).write_text(json.dumps(marker), encoding="utf-8")
        raise
    finally:
        if restore_guards is not None:
            restore_guards()


class GenerationProcessRecoveryTest(unittest.TestCase):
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
        self.database_path = self.fixture.database_path

    def tearDown(self) -> None:
        try:
            self.fixture_helpers.tearDown()
        finally:
            super().tearDown()

    def _new_core(self, suffix: str) -> tuple[dict, str, dict]:
        node = self.fixture_helpers._node(
            f"process-recovery-{suffix}",
            "Synthetic phase",
            "Synthetic saved core for process-recovery isolation.",
        )
        return self.fixture_helpers._new_core(
            title=f"Stage6 process recovery {suffix}",
            nodes=[node],
            auto_link=False,
        )

    def _new_pending_core(self, suffix: str) -> tuple[dict, str, dict, str]:
        node = self.fixture_helpers._node(
            f"pending-process-recovery-{suffix}",
            "Java",
            "Ambiguous synthetic mention for process-recovery validation.",
        )
        job, graph_id, manifest = self.fixture_helpers._new_core(
            title=f"Stage6 process recovery pending {suffix}",
            nodes=[node],
            auto_link=False,
        )
        stored_node_id = self.fixture_helpers._stored_node_id(graph_id, node["label"])
        return job, graph_id, manifest, stored_node_id

    def _execute_real_postprocess(
        self,
        job: dict,
        manifest: dict,
        *,
        matcher=None,
        failing_phase: str | None = None,
    ) -> dict:
        """Run the actual dispatcher and jobs terminal path with synthetic model stubs."""
        from app.services import concept_alignment, generation_postprocess, generation_result

        if failing_phase not in {None, "memory"}:
            raise ValueError("only the synthetic memory failure is supported here")

        def runner(active_job: dict) -> dict:
            result = generation_postprocess.run_postprocess(manifest, active_job)
            return generation_result.build_persisted_generation_result(
                manifest, result, active_job,
            )

        def memory_failure(*_args, **_kwargs):
            raise RuntimeError("synthetic postprocess phase failure")

        align_patch = patch.object(concept_alignment, "_match_concept", side_effect=matcher)
        phase_patch = (
            patch.object(
                generation_postprocess, "_prepare_memory_work", side_effect=memory_failure,
            )
            if failing_phase == "memory"
            else patch.object(
                generation_postprocess,
                "_prepare_memory_work",
                wraps=generation_postprocess._prepare_memory_work,
            )
        )
        with (
            patch.object(
                generation_postprocess,
                "_alignment_runtime",
                return_value=({"code_sha256": "a" * 64, "mode": "synthetic"}, None),
            ),
            patch.object(
                generation_postprocess,
                "_memory_runtime",
                self.fixture_helpers._memory_runtime_stub,
            ),
            patch("app.services.llm.invoke_structured", side_effect=self.fixture_helpers._structured_stub),
            align_patch,
            phase_patch,
        ):
            self.fixture.jobs._execute(job, runner)
        snapshot = self.fixture.jobs.get_job(job["id"])
        self.assertIsNotNone(snapshot)
        return snapshot

    def _finish_error(self, job: dict, graph_id: str) -> None:
        from app.memory.repos import generation_job_repo

        finished = generation_job_repo.finish_job(
            job["id"],
            attempt=int(job["attempt"]),
            owner_token=str(job["_owner_token"]),
            runtime_id=str(job["_runtime_id"]),
            status="error",
            stage="synthetic post-save interruption",
            result={"id": graph_id, "complete": False},
            error="synthetic interrupted post-save work",
            error_code="synthetic_interruption",
            retryable=True,
            elapsed_ms=1,
            total_tokens=0,
            trace=[],
            path=self.database_path,
        )
        self.assertTrue(finished)

    def _resume_factory(self, graph_id: str):
        return lambda _manifest, _plan: lambda _job: {
            "id": graph_id, "complete": False,
        }

    def _queue_resume(self, job: dict, graph_id: str, request_id: str) -> dict:
        jobs = self.fixture.jobs
        key = ("graph_generation", int(job["payload_version"]))
        with (
            patch.dict(jobs._resume_factories, {key: self._resume_factory(graph_id)}),
            patch.object(jobs, "_enqueue", return_value=True),
        ):
            snapshot = jobs.resume_persisted_job(job["id"], graph_id, request_id)
        self.assertIsNotNone(snapshot)
        return snapshot

    def test_hard_killed_worker_reopens_and_resumes_committed_phase(self) -> None:
        """A real killed process leaves one durable receipt reusable by a new process."""
        from app.memory.repos import generation_job_repo, generation_phase_repo

        job, graph_id, manifest = self._new_core("hard-kill")
        plan = generation_phase_repo.build_post_plan(manifest)
        self.assertGreaterEqual(len(plan), 2)
        target = plan[0]
        version = int(target["version"])
        phase_key = str(target["phase_key"])
        target_graph_id = str(target["graph_id"])
        input_sha = _phase_input_sha(target_graph_id, phase_key, version)
        self._finish_error(job, graph_id)
        queued = self._queue_resume(job, graph_id, f"hard-kill-{uuid.uuid4().hex[:10]}")
        self.assertEqual(queued["attempt"], 2)
        self.assertEqual(queued["status"], "queued")

        marker_path = Path(self.fixture._temp.name) / "hard-kill-child-marker.json"
        marker_token = uuid.uuid4().hex
        ready = multiprocessing.get_context("spawn").Event()
        child = multiprocessing.get_context("spawn").Process(
            target=_hard_crash_worker,
            args=(
                self.database_path,
                job["id"],
                target_graph_id,
                phase_key,
                version,
                input_sha,
                2,
                f"hard-kill-owner-{uuid.uuid4().hex}",
                str(marker_path),
                marker_token,
                ready,
            ),
        )
        child.start()
        try:
            self.assertTrue(ready.wait(20), "owned child did not commit the phase receipt in time")
            self.assertIsNotNone(child.pid)
            marker = json.loads(marker_path.read_text(encoding="utf-8"))
            self.assertEqual(marker["marker_token"], marker_token)
            self.assertEqual(marker["pid"], child.pid)
            self.assertEqual(marker["phase_state"], "receipt_committed", marker)
            child_process = psutil.Process(child.pid)
            self.assertAlmostEqual(
                child_process.create_time(), float(marker["create_time"]), delta=0.01,
            )
            self.assertTrue(marker["child_guards_installed"])
            before = generation_phase_repo.list_phases(job["id"], self.database_path)
            exact_before = [
                item for item in before
                if item["graph_id"] == target_graph_id
                and item["phase_key"] == phase_key
                and item["version"] == version
                and item["input_sha256"] == input_sha
            ]
            self.assertEqual(len(exact_before), 1)
            self.assertEqual(exact_before[0]["status"], "done")
            self.assertEqual(exact_before[0]["attempt"], 2)
            self.assertEqual(self.fixture.jobs.recover_interrupted_jobs(), 0)
            observed = generation_job_repo.get_job(
                job["id"], runtime_id=self.fixture.jobs._runtime_id, path=self.database_path,
            )
            self.assertEqual(observed["status"], "running")
            self.assertNotEqual(observed["runtime_id"], self.fixture.jobs._runtime_id)
            self.assertGreater(observed["lease_expires_at"], time.time())
            self.assertTrue(child.is_alive())
            self.assertEqual(child.pid, int(marker["pid"]))
            self.assertAlmostEqual(
                psutil.Process(child.pid).create_time(), float(marker["create_time"]), delta=0.01,
            )
            child.terminate()
            child.join(timeout=5)
            self.assertFalse(child.is_alive())
            self.assertIsNotNone(child.exitcode)
            self.assertNotEqual(child.exitcode, 0)

            # A running observer must notice the handoff even if its startup
            # sweep occurred before the previous owner actually exited.
            self.assertGreater(observed["lease_expires_at"], time.time())
            interrupted = generation_job_repo.get_job(
                job["id"], runtime_id=self.fixture.jobs._runtime_id, path=self.database_path,
            )
            self.assertEqual(interrupted["status"], "interrupted")
            self.assertTrue(interrupted["resumable"])

            output_path = Path(self.fixture._temp.name) / "recovery-process-result.json"
            recovery_marker_path = Path(self.fixture._temp.name) / "recovery-process-marker.json"
            recovery_marker_token = uuid.uuid4().hex
            recovery = multiprocessing.get_context("spawn").Process(
                target=_resume_in_new_process,
                args=(
                    self.database_path,
                    job["id"],
                    target_graph_id,
                    phase_key,
                    version,
                    input_sha,
                    str(output_path),
                    str(recovery_marker_path),
                    recovery_marker_token,
                ),
            )
            recovery.start()
            recovery.join(timeout=25)
            if recovery.is_alive():
                marker = json.loads(recovery_marker_path.read_text(encoding="utf-8"))
                self.assertEqual(marker.get("marker_token"), recovery_marker_token)
                self.assertEqual(marker.get("pid"), recovery.pid)
                self.assertAlmostEqual(
                    psutil.Process(recovery.pid).create_time(),
                    float(marker["create_time"]),
                    delta=0.01,
                )
                recovery.terminate()
                recovery.join(timeout=5)
                self.fail("fresh recovery process exceeded 25 seconds")
            self.assertEqual(recovery.exitcode, 0)
            recovery_marker = json.loads(recovery_marker_path.read_text(encoding="utf-8"))
            self.assertEqual(recovery_marker.get("marker_token"), recovery_marker_token)
            self.assertEqual(recovery_marker.get("pid"), recovery.pid)
            self.assertEqual(recovery_marker.get("phase_state"), "recovery_complete")
            recovered = json.loads(output_path.read_text(encoding="utf-8"))
            self.assertEqual(recovered["before_status"], "interrupted")
            self.assertTrue(recovered["before_resumable"])
            self.assertEqual(recovered["resume_attempt"], 3)
            self.assertEqual(recovered["reused_phase_status"], "done")
            self.assertEqual(recovered["reused_phase_attempt"], 2)
            self.assertEqual(recovered["after_status"], "error")
            self.assertFalse(recovered["after_complete"])
            self.assertTrue(recovered["after_resumable"])
            self.assertEqual(recovered["exact_receipt_count"], 1)
            self.assertEqual(recovered["exact_receipt_status"], "done")
            self.assertEqual(recovered["exact_receipt_attempt"], 2)
            self.assertTrue(recovered["child_guards_installed"])
            after = generation_phase_repo.list_phases(job["id"], self.database_path)
            exact_after = [
                item for item in after
                if item["graph_id"] == target_graph_id
                and item["phase_key"] == phase_key
                and item["version"] == version
                and item["input_sha256"] == input_sha
            ]
            self.assertEqual(exact_after, exact_before)
        finally:
            if child.is_alive():
                if marker_path.exists():
                    final_marker = json.loads(marker_path.read_text(encoding="utf-8"))
                    if (
                        final_marker.get("marker_token") == marker_token
                        and child.pid == final_marker.get("pid")
                        and abs(
                            psutil.Process(child.pid).create_time()
                            - float(final_marker["create_time"])
                        ) <= 0.01
                    ):
                        child.terminate()
                child.join(timeout=5)

    def test_historical_missing_phase_receipt_is_not_complete_and_resumes(self) -> None:
        """A missing receipt in a fresh, synthetic prior error is replayed safely."""
        from app.memory.repos import generation_job_repo, generation_phase_repo

        job, graph_id, manifest, stored_node_id = self._new_pending_core("missing-receipt")
        pool = self.fixture_helpers._candidate_pool()
        first = self._execute_real_postprocess(
            job,
            manifest,
            matcher=self.fixture_helpers._matcher_pending_only(pool),
            failing_phase="memory",
        )
        self.assertEqual(first["status"], "error", first)
        self.assertFalse(first["result"]["complete"])
        self.assertEqual(first["result"]["pending_completeness"], "partial")
        self.assertIsNone(first["result"]["pending_count"])
        self.assertEqual(first["result"]["pending_observed_count"], 1)
        self.assertEqual(first["result"]["postprocess_failures"][0]["phase_key"], "memory")
        self.assertEqual(
            [
                (item["phase_key"], item["status"])
                for item in first["result"]["phase_receipts"]
            ],
            [("alignment", "done")],
        )
        prior_pending = first["result"]["pending_mentions"]
        self.assertEqual(len(prior_pending), 1)
        review_id = prior_pending[0]["review_id"]
        self.assertEqual(prior_pending[0]["node_id"], stored_node_id)

        before_phases = generation_phase_repo.list_phases(job["id"], self.database_path)
        alignment_done = [
            row for row in before_phases
            if row["graph_id"] == graph_id
            and row["phase_key"] == "alignment"
            and row["status"] == "done"
        ]
        self.assertEqual(len(alignment_done), 1)
        failed_memory = [
            row for row in before_phases
            if row["graph_id"] == graph_id
            and row["phase_key"] == "memory"
            and row["status"] == "failed"
        ]
        self.assertEqual(len(failed_memory), 1)
        conn = self.fixture.get_connection(self.database_path)
        try:
            conn.execute(
                """DELETE FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'alignment'
                     AND version = ? AND input_sha256 = ? AND status = 'done'""",
                (
                    job["id"], graph_id,
                    alignment_done[0]["version"], alignment_done[0]["input_sha256"],
                ),
            )
            conn.commit()
        finally:
            conn.close()

        synthetic_historical = generation_job_repo.get_job(
            job["id"], runtime_id="missing-receipt-before-resume", path=self.database_path,
        )
        self.assertEqual(synthetic_historical["status"], "error")
        self.assertFalse(synthetic_historical["result"]["complete"])
        self.assertIsNone(synthetic_historical["result"]["pending_count"])
        self.assertEqual(synthetic_historical["result"]["pending_observed_count"], 1)
        self.assertFalse(any(
            row["phase_key"] == "alignment" and row["status"] == "done"
            for row in synthetic_historical["phases"]
        ))

        active_job = self.fixture_helpers._resume_job(job, graph_id)
        resumed = self._execute_real_postprocess(
            active_job,
            manifest,
            matcher=self.fixture_helpers._matcher_pending_only(pool),
        )
        self.assertEqual(resumed["status"], "done", resumed)
        self.assertTrue(resumed["result"]["complete"])
        self.assertEqual(resumed["result"]["pending_count"], 1)
        self.assertEqual(len(resumed["result"]["pending_mentions"]), 1)
        self.assertEqual(resumed["result"]["pending_mentions"][0]["review_id"], review_id)
        self.assertEqual(resumed["result"]["pending_mentions"][0]["node_id"], stored_node_id)
        pending_rows = self.fixture._read_rows(
            """SELECT id FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ?""",
            (graph_id, stored_node_id),
        )
        self.assertEqual([row["id"] for row in pending_rows], [review_id])
        after_phases = generation_phase_repo.list_phases(job["id"], self.database_path)
        expected_phases = generation_phase_repo.build_post_plan(manifest)
        self.assertEqual(len(after_phases), len(expected_phases))
        self.assertTrue(all(row["status"] == "done" for row in after_phases))
        self.assertTrue(all(
            any(
                row["graph_id"] == str(item["graph_id"])
                and row["phase_key"] == str(item["phase_key"])
                and row["version"] == int(item["version"])
                and row["status"] == "done"
                for row in after_phases
            )
            for item in expected_phases
        ))

    def test_phase_needs_review_persists_and_blocks_resume_without_writes(self) -> None:
        """A dispatcher-observed phase identity conflict blocks real resume writes."""
        from app.memory.repos import generation_job_repo, generation_phase_repo
        from app.services.jobs import JobResumeError

        job, graph_id, manifest = self._new_core("needs-review")
        plan = generation_phase_repo.build_post_plan(manifest)
        target = plan[0]
        phase_graph = str(target["graph_id"])
        phase_key = str(target["phase_key"])
        version = int(target["version"])
        synthetic_old_input_sha = "f" * 64
        self.assertNotEqual(synthetic_old_input_sha, _phase_input_sha(phase_graph, phase_key, version))
        seeded = generation_phase_repo.begin_phase(
            job, phase_graph, phase_key, synthetic_old_input_sha, version,
        )
        self.assertEqual(seeded["status"], "running")
        matcher = self.fixture_helpers._matcher_no_pending
        failed = self._execute_real_postprocess(job, manifest, matcher=matcher)
        self.assertEqual(failed["status"], "error", failed)
        self.assertFalse(failed["result"]["complete"])
        self.assertFalse(failed["resumable"])
        self.assertTrue(failed["result"].get("alignment_failures"))
        self.assertEqual(failed["result"].get("pending_completeness"), "unknown")
        self.assertEqual(
            failed["result"]["alignment_failures"][0]["type"], "PhaseConflictError",
        )

        before = generation_job_repo.get_job(
            job["id"], runtime_id="needs-review-before-resume", path=self.database_path,
        )
        self.assertFalse(before["resumable"])
        before_attempts = self.fixture.get_connection(self.database_path)
        try:
            attempts_before = before_attempts.execute(
                "SELECT attempt, mode, request_id FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
                (job["id"],),
            ).fetchall()
            phase_rows_before = before_attempts.execute(
                "SELECT * FROM generation_job_phases WHERE job_id = ? ORDER BY graph_id, phase_key, version, input_sha256",
                (job["id"],),
            ).fetchall()
        finally:
            before_attempts.close()
        self.assertTrue(any(row["status"] == "needs_review" for row in phase_rows_before))

        with self.assertRaises(JobResumeError) as raised:
            self._queue_resume(job, graph_id, f"needs-review-{uuid.uuid4().hex[:10]}")
        self.assertEqual(raised.exception.error_code, "phase_needs_review")
        after = generation_job_repo.get_job(
            job["id"], runtime_id="needs-review-after-resume", path=self.database_path,
        )
        self.assertFalse(after["resumable"])
        conn = self.fixture.get_connection(self.database_path)
        try:
            attempts_after = conn.execute(
                "SELECT attempt, mode, request_id FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
                (job["id"],),
            ).fetchall()
            phase_rows_after = conn.execute(
                "SELECT * FROM generation_job_phases WHERE job_id = ? ORDER BY graph_id, phase_key, version, input_sha256",
                (job["id"],),
            ).fetchall()
        finally:
            conn.close()
        self.assertEqual([tuple(row) for row in attempts_after], [tuple(row) for row in attempts_before])
        self.assertEqual([tuple(row) for row in phase_rows_after], [tuple(row) for row in phase_rows_before])
