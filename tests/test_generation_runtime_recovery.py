"""Generation runtime handoff in an isolated SQLite database, without model calls."""

import asyncio
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import hashlib
import multiprocessing
import os
from pathlib import Path
import sqlite3
import tempfile
import time
import unittest
from unittest.mock import patch
import uuid


def _create_job(path: str, job_id: str, runtime: str, *, queued=False, payload=None):
    from app.memory.repos import generation_job_repo as repo

    repo.create_job(
        job_id=job_id, kind="graph_generation", payload_version=1, payload=payload or {"content": "sample"},
        title="isolated", timeout_seconds=300, attempt=1, retry_of=None,
        runtime_id=runtime, path=path,
    )
    if queued:
        return None
    identity = dict(attempt=1, owner_token=uuid.uuid4().hex, runtime_id=runtime, path=path)
    claimed = repo.claim_job(job_id, **identity)
    if not claimed:
        raise AssertionError("test worker could not claim the task")
    return identity


def _leave_open_jobs(path: str):
    from app.memory.repos import generation_job_repo as repo
    from app.services import jobs

    runtime = jobs._runtime_id
    _create_job(path, "g-queued", runtime, queued=True)
    _create_job(path, "g-running", runtime)
    _create_job(path, "g-cancelled", runtime)
    repo.request_cancel("g-cancelled", runtime_id=runtime, path=path)
    identity = _create_job(path, "g-committing", runtime)
    if not repo.begin_commit("g-committing", **identity):
        raise AssertionError("test worker could not start the commit")
    os._exit(17)


class GenerationRuntimeRecoveryTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="generation-runtime-")
        self.addCleanup(temp.cleanup)
        self.path = str(Path(temp.name) / "isolated.db")
        self.enterContext(patch.dict(os.environ, {
            "PYTHON_DOTENV_DISABLED": "1", "DATABASE_PATH": self.path,
            "KNOWNEXUS_DATA_DIR": temp.name, "KNOWNEXUS_LOG_DIR": temp.name,
            "HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1",
            "EMBEDDING_PROVIDER": "ngram", "SEMANTIC_ALIGN_ENABLED": "0",
            "CONCEPT_LLM_DISAMBIGUATION": "0",
        }))
        # The server's shared RotatingFileHandler outlives an ASGI lifespan.
        # Keep this isolated run on stderr so Windows can remove the temp DB.
        self.enterContext(patch("app.logging_config.resolve_log_dir", return_value=None))
        from app.config import config
        from app.memory.database import init_db
        from app.memory.repos import generation_job_repo as repo
        from app.services import jobs

        self.enterContext(patch.object(config, "DATABASE_PATH", self.path))
        init_db()
        self.repo, self.jobs = repo, jobs

    def test_legacy_runtime_uses_deadline_and_lease_not_id_equality(self):
        runtime = uuid.uuid4().hex
        _create_job(self.path, "g-legacy", runtime)
        _create_job(self.path, "g-legacy-queue", runtime, queued=True)
        self.assertEqual(self.jobs.get_job("g-legacy")["status"], "running")
        self.assertEqual(self.jobs.get_job("g-legacy-queue")["status"], "queued")
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("UPDATE generation_jobs SET lease_expires_at = 1 WHERE job_id = 'g-legacy'")
            conn.execute("UPDATE generation_jobs SET deadline_at = 1 WHERE job_id = 'g-legacy-queue'")
        self.assertEqual(self.jobs.get_job("g-legacy")["status"], "interrupted")
        self.assertEqual(self.jobs.get_job("g-legacy-queue")["status"], "timeout")

    def test_pid_reuse_requires_a_positive_local_process_identity_check(self):
        from app.memory import generation_runtime

        with patch.object(generation_runtime, "_process_start", return_value=123):
            owner = generation_runtime.new_runtime_id()
            _create_job(self.path, "g-owner", owner)
            self.assertEqual(self.jobs.recover_interrupted_jobs(), 0)
        with patch.object(generation_runtime, "_process_start", side_effect=PermissionError):
            self.assertEqual(self.jobs.recover_interrupted_jobs(), 0)
        with (
            patch.object(generation_runtime, "_host_id", return_value="another-machine"),
            patch.object(generation_runtime, "_process_start", return_value=None),
        ):
            self.assertEqual(self.jobs.recover_interrupted_jobs(), 0)
        with patch.object(generation_runtime, "_process_start", return_value=456):
            self.assertEqual(self.jobs.recover_interrupted_jobs(), 1)
        self.assertEqual(self.jobs.get_job("g-owner")["status"], "interrupted")

    def test_lifespan_reconciles_only_final_storage_path(self):
        from app.config import config
        from app.memory.database import init_db
        from app.web.server import create_app

        initial = str(Path(self.path).with_name("initial.db"))
        config.DATABASE_PATH = initial
        init_db()
        for path in (initial, self.path):
            _create_job(path, "g-stale", uuid.uuid4().hex)
            with closing(sqlite3.connect(path)) as conn, conn:
                conn.execute("UPDATE generation_jobs SET lease_expires_at = 1")

        async def enter_lifespan():
            app = create_app()
            async with app.router.lifespan_context(app):
                for path, expected in ((initial, "running"), (self.path, "interrupted")):
                    with closing(sqlite3.connect(path)) as conn:
                        state = conn.execute("SELECT status FROM generation_jobs WHERE job_id='g-stale'").fetchone()
                        self.assertEqual(state[0], expected)

        with patch(
            "app.web.routers.system.apply_web_storage_overrides_if_present",
            side_effect=lambda: setattr(config, "DATABASE_PATH", self.path),
        ):
            asyncio.run(enter_lifespan())

    def test_startup_recovers_only_dead_owners_before_lease_and_never_replays(self):
        _create_job(self.path, "g-live", self.jobs._runtime_id)
        _create_job(self.path, "g-legacy", uuid.uuid4().hex)
        child = multiprocessing.get_context("spawn").Process(target=_leave_open_jobs, args=(self.path,))
        child.start()
        child.join(timeout=25)
        if child.is_alive():
            child.terminate()
            child.join(timeout=5)
            self.fail("test worker failed to exit")
        self.assertEqual(child.exitcode, 17)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertGreater(conn.execute("SELECT MIN(lease_expires_at) FROM generation_jobs").fetchone()[0], time.time())
        with (
            patch.object(self.jobs, "_enqueue", side_effect=AssertionError("replayed")),
            ThreadPoolExecutor(max_workers=2) as pool,
        ):
            participants = [pool.submit(self.jobs.recover_interrupted_jobs) for _ in range(2)]
            self.assertEqual(sorted(future.result() for future in participants), [0, 4])
            self.assertEqual(self.jobs.recover_interrupted_jobs(), 0)
        # Check storage directly, before any lazy get_job reconciliation.
        with closing(sqlite3.connect(self.path)) as conn:
            rows = dict(conn.execute("SELECT job_id, status FROM generation_jobs"))
        self.assertEqual(rows, {
            "g-queued": "interrupted", "g-running": "interrupted", "g-cancelled": "cancelled",
            "g-committing": "error", "g-live": "running", "g-legacy": "running",
        })
        for job_id in ("g-queued", "g-running"):
            snapshot = self.jobs.get_job(job_id)
            self.assertTrue(snapshot["retryable"])
            self.assertNotIn("runtime_id", snapshot)
        uncertain = self.jobs.get_job("g-committing")
        self.assertEqual(uncertain["error_code"], "commit_uncertain")
        self.assertFalse(uncertain["retryable"])
        with (
            patch.dict(self.jobs._runner_factories, {("graph_generation", 1): lambda _: None}),
            patch.object(self.jobs, "_enqueue", return_value=True) as enqueue,
        ):
            self.assertIsNone(self.jobs.retry_job("g-committing"))
            retry_id = self.jobs.retry_job("g-running")
            self.assertIsNotNone(retry_id)
            self.assertEqual(self.jobs.retry_job("g-running"), retry_id)
            enqueue.assert_called_once_with(("persisted", retry_id, 2, self.path))

    def _source(self, suffix):
        from app.memory.repos import source_repo

        text = f"synthetic content {suffix}"
        doc = source_repo.get_or_create_source(
            canonical_key=f"runtime-source-{suffix}", title="synthetic", source_type="TEXT", source_name="synthetic",
        )
        version = source_repo.create_version(
            source_id=doc["id"], content_hash=hashlib.sha256(text.encode()).hexdigest(),
            parsed_content=text, parse_status="ready",
        )
        return doc["id"], version["id"], text

    def test_missing_or_trashed_version_does_not_enter_commit(self):
        from app.services.graph_generation import save_generated_graph

        source_id, version_id, text = self._source("deleted")
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("UPDATE source_documents SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?", (source_id,))
        for job_id, version_id in (("g-missing", "missing"), ("g-trashed", version_id)):
            with self.subTest(job_id=job_id):
                runtime = self.jobs._runtime_id
                identity = _create_job(self.path, job_id, runtime)
                job = {
                    "id": job_id, "attempt": 1, "status": "running", "_persisted": True,
                    "_runtime_id": runtime, "_owner_token": identity["owner_token"], "_database_path": self.path,
                }
                with self.jobs.job_context(job):
                    result = save_generated_graph(
                        content=text, input_type="text", source_name="synthetic", source_id=source_id,
                        source_version_id=version_id, graph_mermaid="graph TD\n A[example]",
                        graph_markdown="# synthetic", node_payloads="[]", long_text_tier="S",
                        long_text_chunks=[], chapter_payloads=[],
                    )
                self.assertTrue(result["error"])
                self.assertFalse(self.jobs.get_job(job_id)["commit_started"])
                self.assertIsNone(self.repo.mapped_graph(job_id, path=self.path))

    def test_purge_fences_queued_running_and_committing_workers_and_preserves_other_sources(self):
        from app.memory.repos import source_repo

        sid, vid, text = self._source("purged")
        other_sid, other_vid, other_text = self._source("other")
        runtime = self.jobs._runtime_id
        bound = {"source_id": sid, "source_version_id": vid, "content": text}
        _create_job(self.path, "g-queue", runtime, queued=True, payload={"source_version_id": vid, "content": text})
        running = _create_job(self.path, "g-running", runtime, payload={"source_id": sid, "content": text})
        committing = _create_job(self.path, "g-commit", runtime, payload=bound)
        self.assertTrue(self.repo.begin_commit("g-commit", **committing))
        _create_job(self.path, "g-other", runtime, queued=True, payload={
            "source_id": other_sid, "source_version_id": other_vid, "content": other_text,
            "unrelated": {"source_id": sid, "source_version_id": vid},
        })
        with closing(sqlite3.connect(self.path)) as conn:
            other = conn.execute("SELECT * FROM generation_jobs WHERE job_id='g-other'").fetchone()
        self.assertTrue(source_repo.trash_source(sid))
        self.assertEqual(source_repo.purge_deleted_sources(source_id=sid), 1)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(other, conn.execute("SELECT * FROM generation_jobs WHERE job_id='g-other'").fetchone())
            rows = conn.execute(
                "SELECT payload_json, title, retryable, owner_token FROM generation_jobs WHERE job_id <> 'g-other'"
            ).fetchall()
            self.assertEqual(rows, [("{}", "", 0, None)] * 3)
        self.assertIsNone(self.repo.claim_job("g-queue", **running))
        self.assertFalse(self.repo.begin_commit("g-running", **running))
        self.assertIsNone(self.repo.control_state("g-commit", **committing))
        self.assertEqual(self.jobs.get_job("g-commit")["error_code"], "commit_uncertain")

    def test_redaction_is_transactional_and_follows_mapped_retry_chain_in_both_directions(self):
        runtime = self.jobs._runtime_id
        for job_id in ("g-parent", "g-middle", "g-child", "g-bad", "g-other"):
            _create_job(self.path, job_id, runtime, queued=True)
        with closing(sqlite3.connect(self.path)) as conn:
            conn.execute("UPDATE generation_jobs SET status='error', payload_json='bad old JSON'")
            conn.execute("UPDATE generation_jobs SET retry_of='g-parent', persisted_graph_id='mapped' WHERE job_id='g-middle'")
            conn.execute("UPDATE generation_jobs SET retry_of='g-middle' WHERE job_id='g-child'")
            conn.execute("UPDATE generation_jobs SET kind='other', persisted_graph_id='mapped' WHERE job_id='g-other'")
            conn.commit()
            original = conn.execute("SELECT * FROM generation_jobs ORDER BY job_id").fetchall()
            conn.execute("BEGIN IMMEDIATE")
            self.repo.redact_source_jobs(conn, source_id=None, version_ids=[], graph_ids=["mapped"])
            self.assertEqual(
                sorted(row[0] for row in conn.execute("SELECT job_id FROM generation_jobs WHERE title=''")),
                ["g-child", "g-middle", "g-parent"],
            )
            conn.rollback()
            self.assertEqual(original, conn.execute("SELECT * FROM generation_jobs ORDER BY job_id").fetchall())

    def test_soft_delete_between_preflight_and_queue_or_retry(self):
        from app.memory.repos import source_repo

        sid, vid, text = self._source("race")
        runtime = self.jobs._runtime_id
        payload = {"source_version_id": vid, "content": text}
        active = _create_job(self.path, "g-active", runtime, payload=payload)
        for job_id in ("g-queued", "g-failed"):
            _create_job(self.path, job_id, runtime, queued=True, payload=payload)
        self.repo.mark_queue_full("g-failed", path=self.path)
        self.assertTrue(source_repo.trash_source(sid))
        self.assertFalse(self.repo.begin_commit("g-active", **active))
        self.assertFalse(self.jobs.get_job("g-active")["commit_started"])
        with self.assertRaises(ValueError):
            _create_job(self.path, "g-late", runtime, queued=True, payload=payload)
        self.assertIsNone(self.jobs.get_job("g-late"))
        self.assertIsNone(self.repo.claim_job(
            "g-queued", attempt=1, owner_token="stale", runtime_id=runtime, path=self.path,
        ))
        self.assertEqual(self.jobs.get_job("g-queued")["status"], "error")
        retry = dict(new_job_id="g-retry", runtime_id=runtime, path=self.path)
        self.assertIsNone(self.repo.create_retry("g-failed", **retry)[0])
        self.assertTrue(source_repo.restore_archived_source(sid))
        self.assertEqual(self.repo.create_retry("g-failed", **retry)[0], "g-retry")
