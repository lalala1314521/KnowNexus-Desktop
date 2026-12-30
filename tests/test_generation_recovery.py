"""SQLite-only contracts for bounded workers and generation recovery fencing."""

import os
import ipaddress
import hashlib
import json
import sqlite3
import socket
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

# Keep configuration isolated before app.config (and its dotenv loader) is
# imported. Tests below still swap to a fresh per-test database.
os.environ.setdefault(
    "DATABASE_PATH",
    str(Path(tempfile.gettempdir()) / "lca-generation-recovery-import-placeholder.db"),
)
for _key_name in (
    "DEEPSEEK_API_KEY", "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY",
    "ANTHROPIC_API_KEY", "MOONSHOT_API_KEY", "GEMINI_API_KEY", "HF_TOKEN",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN",
):
    os.environ[_key_name] = ""
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["PYTHON_DOTENV_DISABLED"] = "1"

_ORIGINAL_SOCKET_CONNECT = socket.socket.connect
_ORIGINAL_SOCKET_CONNECT_EX = socket.socket.connect_ex
_ORIGINAL_GETADDRINFO = socket.getaddrinfo


def _is_loopback_host(host) -> bool:
    if str(host).lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except (ValueError, TypeError):
        return False


def _guard_socket_connect(sock, address):
    if isinstance(address, tuple) and address and not _is_loopback_host(address[0]):
        raise OSError("non-loopback networking is disabled in generation recovery tests")
    return _ORIGINAL_SOCKET_CONNECT(sock, address)


def _guard_socket_connect_ex(sock, address):
    if isinstance(address, tuple) and address and not _is_loopback_host(address[0]):
        raise OSError("non-loopback networking is disabled in generation recovery tests")
    return _ORIGINAL_SOCKET_CONNECT_EX(sock, address)


def _guard_getaddrinfo(host, *args, **kwargs):
    if not _is_loopback_host(host):
        raise OSError("non-loopback DNS/networking is disabled in generation recovery tests")
    return _ORIGINAL_GETADDRINFO(host, *args, **kwargs)


socket.socket.connect = _guard_socket_connect
socket.socket.connect_ex = _guard_socket_connect_ex
socket.getaddrinfo = _guard_getaddrinfo

from app.config import config
from app.memory.database import get_connection, init_db
from app.memory.repos import generation_job_repo, graph_repo, source_repo
from app.services import jobs
from app.services.jobs import begin_generation_commit, job_context


def tearDownModule():
    socket.socket.connect = _ORIGINAL_SOCKET_CONNECT
    socket.socket.connect_ex = _ORIGINAL_SOCKET_CONNECT_EX
    socket.getaddrinfo = _ORIGINAL_GETADDRINFO


class GenerationRecoveryTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="lca-generation-recovery-")
        self.original_database_path = config.DATABASE_PATH
        self.db_a = str(Path(self.temp.name) / "a.db")
        self.db_b = str(Path(self.temp.name) / "b.db")
        config.DATABASE_PATH = self.db_a
        init_db()
        self.original_env = {
            name: os.environ.get(name)
            for name in (
                "DEEPSEEK_API_KEY", "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY",
                "ANTHROPIC_API_KEY", "MOONSHOT_API_KEY", "GEMINI_API_KEY", "HF_TOKEN",
                "HF_HUB_DISABLE_IMPLICIT_TOKEN", "HF_HUB_OFFLINE", "TRANSFORMERS_OFFLINE",
                "PYTHON_DOTENV_DISABLED",
            )
        }
        os.environ["DEEPSEEK_API_KEY"] = ""
        os.environ["OPENAI_API_KEY"] = ""
        os.environ["OPENAI_COMPATIBLE_API_KEY"] = ""
        os.environ["ANTHROPIC_API_KEY"] = ""
        os.environ["MOONSHOT_API_KEY"] = ""
        os.environ["GEMINI_API_KEY"] = ""
        os.environ["HF_TOKEN"] = ""
        os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = ""
        os.environ["HF_HUB_OFFLINE"] = "1"
        os.environ["TRANSFORMERS_OFFLINE"] = "1"
        os.environ["PYTHON_DOTENV_DISABLED"] = "1"
        self.addCleanup(self._restore)

    def _restore(self):
        config.DATABASE_PATH = self.original_database_path
        for name, value in self.original_env.items():
            if value is None:
                os.environ.pop(name, None)
            else:
                os.environ[name] = value
        self.temp.cleanup()

    def _create_claimed(
        self,
        job_id: str,
        *,
        timeout: float = 300.0,
        path: str | None = None,
        payload_version: int = 1,
        payload: dict | None = None,
    ):
        db_path = path or self.db_a
        payload = payload or {"content": "Synthetic original text"}
        generation_job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=payload_version,
            payload=payload,
            title="synthetic",
            timeout_seconds=timeout,
            attempt=1,
            retry_of=None,
            runtime_id=jobs._runtime_id,
            path=db_path,
        )
        owner = "owner-" + job_id
        claimed = generation_job_repo.claim_job(
            job_id,
            attempt=1,
            owner_token=owner,
            runtime_id=jobs._runtime_id,
            path=db_path,
        )
        self.assertIsNotNone(claimed)
        return {
            "id": job_id,
            "kind": "graph_generation",
            "payload_version": payload_version,
            "status": "running",
            "stage": "处理中",
            "progress": 5,
            "result": None,
            "error": None,
            "trace": [],
            "total_tokens": 0,
            "elapsed_ms": 0,
            "timeout_seconds": timeout,
            "deadline_at": claimed["deadline_at"],
            "started_at": claimed["started_at"],
            "attempt": 1,
            "retryable": True,
            "commit_started": False,
            "save_completed": False,
            "core_saved": False,
            "persisted_graph_id": None,
            "_persisted": True,
            "_owner_token": owner,
            "_runtime_id": jobs._runtime_id,
            "_database_path": db_path,
            "_state_lock": threading.RLock(),
        }

    def _create_verified_core(self, job_id: str, *, payload_version: int = 90):
        content = "Synthetic immutable source body for post-save recovery."
        job = self._create_claimed(
            job_id,
            payload_version=payload_version,
            payload={"content": content, "auto_link": False},
        )
        source = source_repo.get_or_create_source(
            canonical_key=f"test:recovery-source:{job_id}",
            title="Synthetic recovery source",
            source_type="text",
            source_name="synthetic.txt",
        )
        version = source_repo.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(content.encode("utf-8")).hexdigest(),
            original_filename="synthetic.txt",
            mime_type="text/plain",
            original_size=len(content.encode("utf-8")),
            parsed_content=content,
            parse_status="ready",
        )
        with job_context(job):
            begin_generation_commit(job)
            graph_id = graph_repo.create_graph(
                title="Synthetic verified core",
                raw_content=content,
                source_type="text",
                source_name="synthetic.txt",
                source_id=source["id"],
                source_version_id=version["id"],
            )
            graph_repo.save_graph_structure(
                graph_id,
                [],
                [],
                {
                    "schema_version": "knowledge-contract/v1",
                    "main_question": "",
                    "key_points": [],
                    "sources": [],
                    "quality_issues": [],
                },
            )
            jobs.record_generation_saved(
                graph_id,
                job,
                save_kind="generated",
                chapter_graph_ids=(),
            )
        return job, graph_id

    def _finish_claimed(self, job: dict, *, status: str = "error", result: dict | None = None):
        return generation_job_repo.finish_job(
            job["id"],
            attempt=int(job["attempt"]),
            owner_token=job["_owner_token"],
            runtime_id=job["_runtime_id"],
            status=status,
            stage="synthetic terminal",
            result=result,
            error="synthetic interruption" if status != "done" else None,
            error_code="synthetic_interruption" if status != "done" else None,
            retryable=status != "done",
            elapsed_ms=1,
            total_tokens=0,
            trace=[],
            path=job["_database_path"],
        )

    def _table_count(self, table: str, path: str | None = None) -> int:
        conn = sqlite3.connect(path or self.db_a)
        try:
            return int(conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])
        finally:
            conn.close()

    def test_versioned_factory_runs_from_json_and_hides_private_fields(self):
        factory_key = ("graph_generation", 41)

        def factory(payload):
            value = payload["value"]
            return lambda _job: {"value": value, "complete": True}

        jobs.register_runner_factory(*factory_key, factory)
        job_id = jobs.start_persisted_job(
            "graph_generation",
            {"value": "synthetic-stub"},
            payload_version=41,
            title="factory test",
            timeout_seconds=10,
        )
        deadline = time.time() + 5
        snapshot = jobs.get_job(job_id)
        while snapshot and snapshot["status"] in {"queued", "running", "pending"} and time.time() < deadline:
            time.sleep(0.01)
            snapshot = jobs.get_job(job_id)
        self.assertEqual(snapshot["status"], "done", snapshot)
        self.assertEqual(snapshot["result"], {"value": "synthetic-stub", "complete": True})
        for private in ("owner_token", "_owner_token", "_database_path", "runtime_id", "payload", "payload_json"):
            self.assertNotIn(private, snapshot)

    def test_root_graph_and_task_mapping_commit_atomically_and_duplicate_returns_identity(self):
        job = self._create_claimed("g-atomic")
        with job_context(job):
            begin_generation_commit(job)
            graph_id = graph_repo.create_graph(
                title="Synthetic atomic graph",
                markdown_outline="# Synthetic",
                raw_content="Synthetic original text",
            )
            duplicate_id = graph_repo.create_graph(
                title="Should return existing root",
                markdown_outline="# Duplicate",
                raw_content="Synthetic original text",
            )
        self.assertEqual(duplicate_id, graph_id)
        self.assertEqual(generation_job_repo.mapped_graph(job["id"], path=self.db_a), graph_id)
        conn = sqlite3.connect(self.db_a)
        try:
            row = conn.execute(
                "SELECT persisted_graph_id FROM generation_jobs WHERE job_id = ?", (job["id"],)
            ).fetchone()
        finally:
            conn.close()
        self.assertEqual(row[0], graph_id)
        self.assertEqual(self._table_count("knowledge_graphs"), 1)
        self.assertEqual(self._table_count("generation_job_graphs"), 1)

    def test_old_owner_cannot_create_graph_after_attempt_fence_changes(self):
        job = self._create_claimed("g-old-owner")
        with job_context(job):
            begin_generation_commit(job)
        conn = sqlite3.connect(self.db_a)
        try:
            conn.execute(
                "UPDATE generation_jobs SET attempt = 2, owner_token = 'new-owner' WHERE job_id = ?",
                (job["id"],),
            )
            conn.commit()
        finally:
            conn.close()
        with job_context(job), self.assertRaises(RuntimeError):
            graph_repo.create_graph(
                title="Must not save",
                generation_job_id=job["id"],
                owner_token=job["_owner_token"],
            )
        self.assertEqual(self._table_count("knowledge_graphs"), 0)
        self.assertEqual(self._table_count("generation_job_graphs"), 0)

    def test_expired_running_lease_is_recognized_without_automatic_requeue(self):
        job = self._create_claimed("g-expired")
        conn = sqlite3.connect(self.db_a)
        try:
            conn.execute(
                "UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?",
                (time.time() - 1, job["id"]),
            )
            conn.commit()
        finally:
            conn.close()
        queued_before = jobs._QUEUE.qsize()
        snapshot = generation_job_repo.get_job(
            job["id"], runtime_id="new-process", path=self.db_a
        )
        self.assertEqual(snapshot["status"], "interrupted")
        self.assertTrue(snapshot["retryable"])
        self.assertEqual(jobs._QUEUE.qsize(), queued_before)

    def test_unexpired_queued_task_survives_another_process_read(self):
        generation_job_repo.create_job(
            job_id="g-live-queue",
            kind="graph_generation",
            payload_version=1,
            payload={"content": "Synthetic original text"},
            title="queued synthetic",
            timeout_seconds=60,
            attempt=1,
            retry_of=None,
            runtime_id="process-a",
            path=self.db_a,
        )
        snapshot = generation_job_repo.get_job(
            "g-live-queue", runtime_id="process-b", path=self.db_a
        )
        self.assertEqual(snapshot["status"], "queued")

    def test_generation_progress_outlives_five_minutes_but_polling_and_errors_do_not(self):
        from types import SimpleNamespace
        from unittest.mock import Mock
        from app.services.llm import invoke_safe
        from app.services.token_budget import OutputTruncated

        job = self._create_claimed("g-long-reading")
        start = job["started_at"]
        job["progress"] = 24
        model = Mock()
        response = SimpleNamespace(content="{}", response_metadata={}, usage_metadata={})
        model.invoke.return_value = response
        with job_context(job), patch("app.services.llm.check_messages", return_value=10):
            for elapsed in (30.6, 64, 106.8, 138.4, 176.3, 217.7, 232.4):
                with patch("time.time", return_value=start + elapsed):
                    invoke_safe(model, [], context="structured")
            deadline = job["deadline_at"]
            self.assertAlmostEqual(deadline, start + 232.4 + 300)
            with patch("time.time", return_value=start + 286.6):
                response.response_metadata = {"finish_reason": "length"}
                with self.assertRaises(OutputTruncated):
                    invoke_safe(model, [], context="structured")
                self.assertEqual(job["deadline_at"], deadline)
            with patch("time.time", return_value=start + 302.4):
                response.response_metadata = {}
                invoke_safe(model, [], context="structured")
                jobs.ensure_job_active(job)
                self.assertEqual(job["progress"], 84)
            deadline = job["deadline_at"]
            with patch("time.time", return_value=deadline - 1):
                jobs.report_job_progress("等待", job=job)
                jobs.ensure_job_active(job)
                self.assertEqual(job["deadline_at"], deadline)
            with patch("time.time", return_value=deadline):
                with self.assertRaises(jobs.JobTimeout):
                    jobs.ensure_job_active(job, completed_step=True)

    def test_queue_wait_and_cancel_do_not_leak_into_graph_work_budget(self):
        now = time.time()
        with patch("time.time", return_value=now):
            generation_job_repo.create_job(
                job_id="g-wait", kind="graph_generation", payload_version=1,
                payload={"content": "queued"}, title="queued", timeout_seconds=300,
                attempt=1, retry_of=None, runtime_id=jobs._runtime_id, path=self.db_a,
            )
        with patch("time.time", return_value=now + 290):
            claimed = generation_job_repo.claim_job(
                "g-wait", attempt=1, owner_token="worker", runtime_id=jobs._runtime_id, path=self.db_a,
            )
        self.assertEqual(claimed["deadline_at"], now + 590)
        with patch("time.time", return_value=now + 310):
            stale = generation_job_repo.control_state(
                "g-wait", attempt=1, owner_token="other", runtime_id=jobs._runtime_id,
                completed_step=True, path=self.db_a,
            )
            self.assertIsNone(stale)
            generation_job_repo.request_cancel("g-wait", runtime_id=jobs._runtime_id, path=self.db_a)
            controls = generation_job_repo.control_state(
                "g-wait", attempt=1, owner_token="worker", runtime_id=jobs._runtime_id,
                completed_step=True, path=self.db_a,
            )
            self.assertTrue(controls["cancel_requested"])
            self.assertEqual(controls["deadline_at"], claimed["deadline_at"])

    def test_core_save_preserves_progress_and_late_timeout_keeps_original_graph(self):
        job, gid = self._create_verified_core("g-core-pause")
        jobs.report_job_progress("正在对齐", job=job, progress_step=6)
        self.assertGreaterEqual(job["progress"], 90)
        original_deadline = job["deadline_at"]
        jobs.ensure_job_active(job)
        self.assertGreaterEqual(job["deadline_at"], original_deadline)
        with patch("time.time", return_value=job["deadline_at"] + 1):
            with self.assertRaises(jobs.JobTimeout):
                jobs.ensure_job_active(job)
            self._finish_claimed(job, status="timeout")
            snap = jobs.get_job(job["id"])
        self.assertEqual(snap["persisted_graph_id"], gid)
        self.assertTrue(snap["core_saved"])
        self.assertFalse(snap["retryable"])
        self.assertTrue(snap["resumable"])

    def test_expired_queue_deadline_becomes_timeout_without_automatic_dispatch(self):
        generation_job_repo.create_job(
            job_id="g-expired-queue",
            kind="graph_generation",
            payload_version=1,
            payload={"content": "Synthetic original text"},
            title="expired queued synthetic",
            timeout_seconds=1,
            attempt=1,
            retry_of=None,
            runtime_id="process-a",
            path=self.db_a,
        )
        conn = sqlite3.connect(self.db_a)
        try:
            conn.execute(
                "UPDATE generation_jobs SET deadline_at = ? WHERE job_id = ?",
                (time.time() - 1, "g-expired-queue"),
            )
            conn.commit()
        finally:
            conn.close()
        before = jobs._QUEUE.qsize()
        snapshot = generation_job_repo.get_job(
            "g-expired-queue", runtime_id="process-b", path=self.db_a
        )
        self.assertEqual(snapshot["status"], "timeout")
        self.assertEqual(snapshot["error_code"], "timeout")
        self.assertEqual(jobs._QUEUE.qsize(), before)

    def test_factory_validation_failure_leaves_no_task_record(self):
        before = self._table_count("generation_jobs")
        jobs.register_runner_factory(
            "graph_generation", 43,
            lambda _payload: (_ for _ in ()).throw(ValueError("synthetic factory validation failure")),
        )
        with self.assertRaises(ValueError):
            jobs.start_persisted_job(
                "graph_generation", {"content": "Synthetic"}, payload_version=43
            )
        self.assertEqual(self._table_count("generation_jobs"), before)

    def test_generation_cache_result_contains_only_safe_categories(self):
        from app.web.routers.graphs import _public_generation_cache

        public = _public_generation_cache({
            "generation_cache": {
                "status": "bypass",
                "reason": "model_identity_unknown",
                "embedding_status": "unavailable",
                "cache_key": "must-not-leak",
                "source_text": "synthetic private text",
            }
        })
        self.assertEqual(public, {
            "status": "bypass",
            "reason": "model_identity_unknown",
            "embedding_status": "unavailable",
        })
        self.assertEqual(
            _public_generation_cache({"generation_cache": {"status": "bypass", "reason": "sk-secret-key"}}),
            {"status": "bypass"},
        )
        self.assertEqual(
            _public_generation_cache({
                "generation_cache": {"status": "hit", "embedding_status": "available"}
            }),
            {"status": "hit", "embedding_status": "available"},
        )

    def test_only_trusted_high_level_save_updates_emit_core_fact(self):
        from app.web.routers import graphs as graph_routes

        job = {"id": "g-save-marker", "status": "running", "_persisted": True}
        with patch.object(graph_routes, "record_generation_saved") as record:
            self.assertFalse(graph_routes._record_trusted_generated_save(
                job,
                "tools",
                {
                    "current_graph_id": "low-level-graph",
                    "intermediate_steps": [{"tool": "tool_create_graph"}],
                },
            ))
            self.assertFalse(graph_routes._record_trusted_generated_save(
                job,
                "tools",
                {
                    "current_graph_id": "ambiguous-graph",
                    "intermediate_steps": [
                        {"tool": "tool_generate_graph"},
                        {"tool": "tool_create_graph"},
                    ],
                },
            ))
            self.assertTrue(graph_routes._record_trusted_generated_save(
                job,
                "tools",
                {
                    "current_graph_id": "generated-graph",
                    "long_text_chapter_graph_ids": ["chapter-graph"],
                    "intermediate_steps": [{"tool": "tool_generate_graph"}],
                },
            ))
            self.assertTrue(graph_routes._record_trusted_generated_save(
                job,
                "save_graph",
                {"current_graph_id": "deterministic-graph"},
            ))
        self.assertEqual(record.call_count, 2)
        self.assertEqual(record.call_args_list[0].args, ("generated-graph", job))
        self.assertEqual(record.call_args_list[0].kwargs, {
            "save_kind": "generated",
            "chapter_graph_ids": ["chapter-graph"],
        })
        self.assertEqual(record.call_args_list[1].args, ("deterministic-graph", job))

    def test_record_generation_saved_does_not_promote_a_low_level_create(self):
        job = self._create_claimed("g-low-level-no-proof")
        with job_context(job):
            begin_generation_commit(job)
            graph_id = graph_repo.create_graph(
                title="Mapped but unverified low-level graph",
                raw_content="Synthetic original text",
            )
            jobs.record_generation_saved(graph_id, job)
            jobs.record_generation_saved(graph_id, job, save_kind="tool_create_graph")
        self.assertFalse(job.get("save_completed", False))
        self.assertFalse(job.get("core_saved", False))
        self.assertEqual(self._table_count("generation_job_core_facts"), 0)
        snapshot = generation_job_repo.get_job(job["id"], runtime_id=jobs._runtime_id, path=self.db_a)
        self.assertEqual(snapshot["persisted_graph_id"], graph_id)
        self.assertFalse(snapshot["core_saved"])

    def test_verified_core_allows_cancel_on_original_generate_attempt(self):
        job, graph_id = self._create_verified_core("g-cancel-after-core")
        self.assertTrue(job["core_saved"])
        cancellation = jobs.cancel_job(job["id"])
        self.assertEqual(cancellation["status"], "running")
        self.assertTrue(cancellation["core_saved"])
        self.assertFalse(cancellation["cancellation_blocked"])
        with self.assertRaises(jobs.JobCancelled):
            jobs.ensure_job_active(job)
        row = generation_job_repo.get_job(job["id"], runtime_id=jobs._runtime_id, path=self.db_a)
        self.assertEqual(row["persisted_graph_id"], graph_id)
        self.assertTrue(row["core_saved"])

    def test_explicit_resume_reuses_job_mapping_and_queues_post_save_attempt(self):
        job, graph_id = self._create_verified_core("g-explicit-post-resume")
        self.assertTrue(self._finish_claimed(job))
        jobs.register_resume_factory(
            "graph_generation", 90,
            lambda _manifest, _plan: lambda _job: {"id": graph_id, "complete": False},
        )
        dispatched = []
        with patch.object(jobs, "_enqueue", side_effect=lambda item: dispatched.append(item) or True):
            snapshot = jobs.resume_persisted_job(job["id"], graph_id, "resume-1")

        self.assertEqual(snapshot["id"], job["id"])
        self.assertEqual(snapshot["status"], "queued")
        self.assertEqual(snapshot["attempt"], 2)
        self.assertEqual(snapshot["attempt_mode"], "post_save")
        self.assertTrue(snapshot["core_saved"])
        self.assertEqual(snapshot["persisted_graph_id"], graph_id)
        self.assertEqual(snapshot["request_id"], "resume-1")
        self.assertEqual(dispatched, [("persisted", job["id"], 2, self.db_a)])
        conn = sqlite3.connect(self.db_a)
        try:
            mapping = conn.execute(
                "SELECT graph_id, attempt, owner_token FROM generation_job_graphs WHERE job_id = ?",
                (job["id"],),
            ).fetchone()
            attempts = conn.execute(
                "SELECT attempt, mode, request_id FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
                (job["id"],),
            ).fetchall()
        finally:
            conn.close()
        self.assertEqual(mapping[0], graph_id)
        self.assertEqual(mapping[1], 1)
        self.assertEqual(mapping[2], job["_owner_token"])
        self.assertEqual([tuple(row) for row in attempts], [
            (1, "generate", None), (2, "post_save", "resume-1"),
        ])

    def test_concurrent_resume_requests_enqueue_only_one_active_post_attempt(self):
        job, graph_id = self._create_verified_core("g-concurrent-post-resume")
        self.assertTrue(self._finish_claimed(job))
        jobs.register_resume_factory(
            "graph_generation", 90,
            lambda _manifest, _plan: lambda _job: {"id": graph_id, "complete": False},
        )
        dispatched = []
        dispatch_lock = threading.Lock()

        def enqueue(item):
            with dispatch_lock:
                dispatched.append(item)
            return True

        barrier = threading.Barrier(2)

        def resume(request_id):
            barrier.wait(timeout=3)
            return jobs.resume_persisted_job(job["id"], graph_id, request_id)

        with patch.object(jobs, "_enqueue", side_effect=enqueue):
            with ThreadPoolExecutor(max_workers=2) as pool:
                snapshots = list(pool.map(resume, ("resume-a", "resume-b")))

        self.assertEqual({item["id"] for item in snapshots}, {job["id"]})
        self.assertEqual({item["attempt"] for item in snapshots}, {2})
        self.assertEqual({item["attempt_mode"] for item in snapshots}, {"post_save"})
        self.assertEqual(len(dispatched), 1)
        self.assertEqual(dispatched[0][:3], ("persisted", job["id"], 2))
        self.assertEqual(self._table_count("generation_job_attempts"), 2)

    def test_mapping_without_verified_core_cannot_be_resumed(self):
        job = self._create_claimed("g-unverified-post-resume", payload_version=90)
        with job_context(job):
            begin_generation_commit(job)
            graph_id = graph_repo.create_graph(
                title="Mapped but incomplete core",
                raw_content="Synthetic original text",
            )
        self.assertTrue(self._finish_claimed(job))
        jobs.register_resume_factory(
            "graph_generation", 90,
            lambda _manifest, _plan: lambda _job: {"id": graph_id, "complete": False},
        )
        with patch.object(jobs, "_enqueue") as enqueue:
            with self.assertRaises(jobs.JobResumeError) as raised:
                jobs.resume_persisted_job(job["id"], graph_id, "unsafe-resume")
        self.assertEqual(raised.exception.error_code, "core_facts_unverified")
        enqueue.assert_not_called()
        snapshot = generation_job_repo.get_job(job["id"], runtime_id=jobs._runtime_id, path=self.db_a)
        self.assertEqual(snapshot["persisted_graph_id"], graph_id)
        self.assertFalse(snapshot["core_saved"])
        self.assertFalse(snapshot["resumable"])

        incomplete = self._create_claimed("g-unverified-done-result", payload_version=90)
        with job_context(incomplete):
            begin_generation_commit(incomplete)
            incomplete_graph_id = graph_repo.create_graph(
                title="Incomplete root with done runner result",
                raw_content="Synthetic original text",
            )
        self.assertTrue(self._finish_claimed(
            incomplete,
            status="done",
            result={"id": incomplete_graph_id, "complete": True},
        ))
        incomplete_snapshot = generation_job_repo.get_job(
            incomplete["id"], runtime_id=jobs._runtime_id, path=self.db_a
        )
        self.assertEqual(incomplete_snapshot["status"], "error")
        self.assertEqual(incomplete_snapshot["error_code"], "core_facts_unverified")
        self.assertFalse(incomplete_snapshot["result"]["complete"])
        self.assertFalse(incomplete_snapshot["core_saved"])

    def test_active_generate_attempt_cannot_be_replaced_by_post_resume(self):
        job, graph_id = self._create_verified_core("g-active-generate-resume")
        jobs.register_resume_factory(
            "graph_generation", 90,
            lambda _manifest, _plan: lambda _job: {"id": graph_id, "complete": False},
        )
        with patch.object(jobs, "_enqueue") as enqueue:
            with self.assertRaises(jobs.JobResumeError) as raised:
                jobs.resume_persisted_job(job["id"], graph_id, "active-generate-resume")
        self.assertEqual(raised.exception.error_code, "active_attempt")
        enqueue.assert_not_called()

    def test_verified_mapping_overrides_wrong_runner_result_without_leaking_details(self):
        job, graph_id = self._create_verified_core("g-core-wrong-result-id")
        self.assertTrue(self._finish_claimed(
            job,
            status="done",
            result={"id": "wrong-graph", "title": "must not leak", "complete": True},
        ))
        snapshot = generation_job_repo.get_job(job["id"], runtime_id=jobs._runtime_id, path=self.db_a)
        self.assertEqual(snapshot["status"], "error")
        self.assertEqual(snapshot["error_code"], "graph_identity_mismatch")
        self.assertEqual(snapshot["result"]["id"], graph_id)
        self.assertTrue(snapshot["result"]["core_saved"])
        self.assertTrue(snapshot["core_saved"])
        self.assertFalse(snapshot["result"]["complete"])
        self.assertNotIn("title", snapshot["result"])
        self.assertTrue(snapshot["resumable"])

    def test_queue_full_post_resume_keeps_verified_graph_resumable(self):
        job, graph_id = self._create_verified_core("g-post-resume-queue-full")
        self.assertTrue(self._finish_claimed(job))
        jobs.register_resume_factory(
            "graph_generation", 90,
            lambda _manifest, _plan: lambda _job: {"id": graph_id, "complete": False},
        )
        with patch.object(jobs, "_enqueue", return_value=False):
            snapshot = jobs.resume_persisted_job(job["id"], graph_id, "resume-full")
        self.assertEqual(snapshot["status"], "error")
        self.assertEqual(snapshot["error_code"], "queue_full")
        self.assertTrue(snapshot["core_saved"])
        self.assertTrue(snapshot["resumable"])
        self.assertEqual(snapshot["persisted_graph_id"], graph_id)
        self.assertEqual(snapshot["result"]["id"], graph_id)
        self.assertFalse(snapshot["result"]["complete"])
        with patch.object(jobs, "_enqueue") as enqueue:
            with self.assertRaises(jobs.JobResumeError) as raised:
                jobs.resume_persisted_job(job["id"], graph_id, "resume-full")
        self.assertEqual(raised.exception.error_code, "request_id_reused")
        enqueue.assert_not_called()

    def test_completed_post_plan_rejects_resume_but_partial_done_can_resume(self):
        from app.memory.repos import generation_phase_repo

        complete_job, complete_graph_id = self._create_verified_core("g-complete-post-plan")
        verified = generation_phase_repo.verify_core_manifest(complete_job["id"], path=self.db_a)
        plan = generation_phase_repo.build_post_plan(verified["manifest"])
        for item in plan:
            input_sha = hashlib.sha256(item["phase_key"].encode("utf-8")).hexdigest()
            generation_phase_repo.begin_phase(
                complete_job,
                item["graph_id"],
                item["phase_key"],
                input_sha,
                version=item["version"],
            )
            generation_phase_repo.complete_phase(
                complete_job,
                item["graph_id"],
                item["phase_key"],
                input_sha,
                item["version"],
                {"synthetic": True},
            )
        self.assertTrue(self._finish_claimed(
            complete_job,
            status="done",
            result={"id": complete_graph_id, "complete": True},
        ))
        jobs.register_resume_factory(
            "graph_generation", 90,
            lambda _manifest, _plan: lambda _job: {"id": complete_graph_id, "complete": True},
        )
        with patch.object(jobs, "_enqueue") as enqueue:
            with self.assertRaises(jobs.JobResumeError) as raised:
                jobs.resume_persisted_job(complete_job["id"], complete_graph_id, "already-done")
        self.assertEqual(raised.exception.error_code, "already_complete")
        enqueue.assert_not_called()

        partial_job, partial_graph_id = self._create_verified_core("g-partial-done-post-plan")
        self.assertTrue(self._finish_claimed(
            partial_job,
            status="done",
            result={"id": partial_graph_id, "complete": False, "warnings": ["synthetic partial"]},
        ))
        with patch.object(jobs, "_enqueue", return_value=True) as enqueue:
            partial_snapshot = jobs.resume_persisted_job(
                partial_job["id"], partial_graph_id, "partial-resume"
            )
        self.assertEqual(partial_snapshot["status"], "queued")
        self.assertEqual(partial_snapshot["attempt_mode"], "post_save")
        self.assertEqual(partial_snapshot["persisted_graph_id"], partial_graph_id)
        enqueue.assert_called_once()

    def test_invoke_safe_counts_only_calls_that_reach_invoke(self):
        from types import SimpleNamespace

        from app.services import llm
        from app.services.generation_observability import snapshot_metrics

        job = self._create_claimed("g-invoke-observer")

        class SuccessfulModel:
            def __init__(self):
                self.calls = 0

            def invoke(self, _messages):
                self.calls += 1
                return SimpleNamespace(
                    usage_metadata={"input_tokens": 2, "output_tokens": 3, "total_tokens": 5}
                )

        successful_model = SuccessfulModel()
        with job_context(job):
            response = llm.invoke_safe(successful_model, [], context="graph_generation")
        self.assertEqual(successful_model.calls, 1)
        self.assertEqual(response.usage_metadata["total_tokens"], 5)
        metrics = snapshot_metrics(job)
        self.assertEqual(metrics["observed_model_calls"]["succeeded"], 1)
        self.assertEqual(metrics["observed_model_calls"]["in_flight"], 0)
        self.assertEqual(metrics["provider_tokens"]["input_tokens"], 2)
        self.assertEqual(metrics["provider_tokens"]["total_tokens"], 5)
        self.assertEqual(metrics["provider_tokens"]["total_known_call_count"], 1)

        cancelled_job = self._create_claimed("g-invoke-cancelled-before-slot")
        cancelled_model = SuccessfulModel()
        with job_context(cancelled_job), patch.object(
            jobs, "ensure_job_active", side_effect=jobs.JobCancelled()
        ), self.assertRaises(jobs.JobCancelled):
            llm.invoke_safe(cancelled_model, [], context="graph_generation")
        self.assertEqual(cancelled_model.calls, 0)
        cancelled_metrics = snapshot_metrics(cancelled_job)
        self.assertEqual(cancelled_metrics["observed_model_calls"]["attempted"], 0)
        self.assertEqual(cancelled_metrics["observed_model_calls"]["in_flight"], 0)

    def test_generation_metrics_snapshot_is_fenced_and_persisted_per_attempt(self):
        from app.services.generation_observability import (
            record_model_call_finished,
            record_model_call_started,
        )

        job = self._create_claimed("g-metrics-persisted")
        call_context = record_model_call_started(job)
        conn = sqlite3.connect(self.db_a)
        try:
            current = json.loads(conn.execute(
                "SELECT metrics_json FROM generation_jobs WHERE job_id = ?", (job["id"],)
            ).fetchone()[0])
            attempt = json.loads(conn.execute(
                "SELECT metrics_json FROM generation_job_attempts WHERE job_id = ? AND attempt = 1",
                (job["id"],),
            ).fetchone()[0])
        finally:
            conn.close()
        self.assertEqual(current["observed_model_calls"]["in_flight"], 1)
        self.assertEqual(attempt, current)
        self.assertNotIn("Synthetic original text", json.dumps(current, ensure_ascii=False))

        record_model_call_finished(
            call_context,
            elapsed_ms=7,
            response={
                "usage_metadata": {
                    "input_tokens": 4,
                    "output_tokens": 3,
                    "total_tokens": 7,
                }
            },
        )
        conn = sqlite3.connect(self.db_a)
        try:
            current = json.loads(conn.execute(
                "SELECT metrics_json FROM generation_jobs WHERE job_id = ?", (job["id"],)
            ).fetchone()[0])
            attempt = json.loads(conn.execute(
                "SELECT metrics_json FROM generation_job_attempts WHERE job_id = ? AND attempt = 1",
                (job["id"],),
            ).fetchone()[0])
        finally:
            conn.close()
        self.assertEqual(current["observed_model_calls"]["succeeded"], 1)
        self.assertEqual(current["observed_model_calls"]["in_flight"], 0)
        self.assertEqual(current["provider_tokens"]["total_tokens"], 7)
        self.assertEqual(current["provider_tokens"]["total_known_call_count"], 1)
        self.assertEqual(attempt, current)

    def test_public_concept_projection_omits_sqlite_embedding_blob(self):
        from app.memory import repository
        from app.web.routers.graphs import _project_public_concepts

        graph_id = graph_repo.create_graph(title="Synthetic BLOB projection")
        concept_id = "concept-with-embedding-blob"
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO concepts
                   (id, canonical_label, summary, domain_id, embedding, mention_count)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (concept_id, "Vector concept", "Summary", "domain-1", b"\x00vector\xff", 7),
            )
            conn.execute(
                """INSERT INTO graph_nodes (id, graph_id, label, concept_id)
                   VALUES (?, ?, ?, ?)""",
                ("node-with-blob-concept", graph_id, "Vector concept", concept_id),
            )
            conn.commit()
        finally:
            conn.close()

        rows = repository.get_concepts_for_graph(graph_id)
        self.assertEqual(len(rows), 1)
        self.assertIsInstance(rows[0]["embedding"], bytes)
        public = _project_public_concepts(rows)
        self.assertEqual(set(public[0]), {
            "id", "canonical_label", "summary", "domain_id", "mention_count",
            "created_at", "updated_at", "source_graph_title",
        })
        self.assertEqual(public[0]["id"], concept_id)
        self.assertEqual(public[0]["canonical_label"], "Vector concept")
        self.assertEqual(public[0]["summary"], "Summary")
        self.assertEqual(public[0]["domain_id"], "domain-1")
        self.assertEqual(public[0]["mention_count"], 7)
        self.assertEqual(public[0]["source_graph_title"], "Synthetic BLOB projection")
        self.assertNotIn("embedding", public[0])
        json.dumps(public, ensure_ascii=False, allow_nan=False)

        invalid_public_value = dict(rows[0], canonical_label=b"invalid-label")
        with self.assertRaises(TypeError):
            _project_public_concepts([invalid_public_value])

    def test_empty_langgraph_update_after_save_preserves_later_stream_events(self):
        from app.web.routers import graphs as graph_routes
        from app.web.schemas import GenerateRequest

        graph_id = graph_repo.create_graph(title="Synthetic empty update")

        class Stream:
            def stream(self, *_args, **_kwargs):
                yield {"save_graph": {"current_graph_id": graph_id}}
                yield {"align_concepts": None}
                yield {"persist_graph_memory": {"memory_snapshot_id": "after-empty-update"}}

        request = GenerateRequest(content="Synthetic saved graph", auto_link=False)
        runner = graph_routes._graph_generation_runner_factory(request.model_dump(mode="json"))
        with patch.object(graph_routes, "get_graph_runner", return_value=Stream()), patch.object(
            graph_routes, "generate_quiz", return_value=None,
        ):
            response = runner()
        self.assertEqual(response["memory_snapshot_id"], "after-empty-update")
        self.assertNotIn("NoneType", str(response.get("warnings")))

    def test_invalid_public_concept_values_warn_without_losing_saved_graph_identity(self):
        from app.graph.trace import build_trace_events
        from app.web.routers import graphs as graph_routes
        from app.web.schemas import GenerateRequest

        graph_id = graph_repo.create_graph(title="Synthetic invalid concept value")
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO concepts
                   (id, canonical_label, summary, domain_id, embedding, mention_count)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                ("concept-invalid-label", b"invalid-label", "Summary", "domain-1", b"\x00vector", 1),
            )
            conn.execute(
                """INSERT INTO graph_nodes (id, graph_id, label, concept_id)
                   VALUES (?, ?, ?, ?)""",
                ("node-invalid-label", graph_id, "Display label", "concept-invalid-label"),
            )
            conn.commit()
        finally:
            conn.close()

        class SyncGraph:
            def invoke(self, *_args, **_kwargs):
                return {"current_graph_id": graph_id, "graph_markdown": "# Saved"}

        class AsyncGraph:
            def stream(self, *_args, **_kwargs):
                yield {"save_graph": {"current_graph_id": graph_id}}

        payload = GenerateRequest(content="Synthetic saved graph", auto_link=False)
        with (
            patch.object(graph_routes, "get_graph_runner", return_value=SyncGraph()),
            patch.object(graph_routes, "generate_quiz", return_value=None),
        ):
            sync_response = graph_routes.generate_graph(payload)["data"]

        async_runner = graph_routes._graph_generation_runner_factory(payload.model_dump(mode="json"))
        with (
            patch.object(graph_routes, "get_graph_runner", return_value=AsyncGraph()),
            patch.object(graph_routes, "generate_quiz", return_value=None),
            patch("app.graph.trace.build_trace_events", return_value=[]),
        ):
            async_result = async_runner()

        for result in (sync_response, async_result):
            with self.subTest(path="sync" if result is sync_response else "async"):
                self.assertEqual(result["id"], graph_id)
                self.assertFalse(result["complete"])
                self.assertFalse(result["retryable"])
                self.assertEqual(result["concepts"], [])
                self.assertIn("读取概念未完成", " ".join(result["warnings"]))

    def test_selected_chapter_indices_are_bounded_before_persisting_jobs(self):
        from pydantic import ValidationError

        from app.services.chunking import detect_chapters
        from app.web.routers.common import ApiError
        from app.web.routers.graphs import _graph_generation_runner_factory, generate_graph_async
        from app.web.schemas import GenerateRequest

        content = "# 第一章\n这是第一章内容。\n# 第二章\n这是第二章内容。"
        chapter_count = len(detect_chapters(content))
        self.assertEqual(chapter_count, 2)
        for bad_indices in ([0, 0], [-1]):
            with self.subTest(selected_chapters=bad_indices):
                with self.assertRaises(ValidationError):
                    GenerateRequest(content=content, selected_chapters=bad_indices)

        valid = GenerateRequest(content=content, selected_chapters=[1, 0])
        self.assertEqual(valid.selected_chapters, [1, 0])
        self.assertTrue(callable(_graph_generation_runner_factory(valid.model_dump(mode="json"))))

        out_of_range = GenerateRequest(content=content, selected_chapters=[chapter_count])
        with patch.object(jobs, "_enqueue", return_value=True) as enqueue:
            with self.assertRaises(ApiError) as raised:
                generate_graph_async(out_of_range)
            self.assertEqual(enqueue.call_count, 0)
        self.assertEqual(raised.exception.status, 422)
        self.assertIn("章节范围", raised.exception.message)
        self.assertEqual(self._table_count("generation_jobs"), 0)

    def test_pending_cancel_wins_the_memory_worker_claim_race(self):
        job = jobs._new_memory_job(lambda _job: {}, title="cancel race", timeout_seconds=30)
        job_id = job["id"]
        with jobs._lock:
            jobs._jobs[job_id] = job
        cancelled = jobs.cancel_job(job_id)
        self.assertEqual(cancelled["status"], "pending")
        self.assertEqual(cancelled["stage"], "正在取消…")
        claimed = jobs._claim_memory_job(job, job["_database_path"])
        self.assertFalse(claimed)
        self.assertEqual(job["status"], "cancelled")
        with jobs._lock:
            jobs._jobs.pop(job_id, None)

    def test_worker_infrastructure_error_is_recorded_and_next_item_runs(self):
        first = jobs._new_memory_job(lambda _job: {}, title="first", timeout_seconds=30)
        second = jobs._new_memory_job(lambda _job: {}, title="second", timeout_seconds=30)
        first_id, second_id = first["id"], second["id"]
        with jobs._lock:
            jobs._jobs[first_id] = first
            jobs._jobs[second_id] = second

        class TwoItemQueue:
            def __init__(self):
                self.items = [
                    ("memory", first_id, 1, first["_database_path"]),
                    ("memory", second_id, 1, second["_database_path"]),
                ]
                self.completed = 0

            def get(self, *, timeout=None):
                if not self.items:
                    raise StopIteration
                return self.items.pop(0)

            def task_done(self):
                self.completed += 1

        fake_queue = TwoItemQueue()
        dispatched = []

        def fail_first(job, _runner):
            if job["id"] == first_id:
                raise RuntimeError("synthetic worker infrastructure failure")
            dispatched.append(job["id"])

        with patch.object(jobs, "_QUEUE", fake_queue), patch.object(jobs, "_execute", side_effect=fail_first):
            with self.assertRaises(StopIteration):
                jobs._worker_loop()
        self.assertEqual(first["status"], "error")
        self.assertEqual(first["error_code"], "worker_error")
        self.assertEqual(dispatched, [second_id])
        self.assertEqual(fake_queue.completed, 2)
        with jobs._lock:
            jobs._jobs.pop(first_id, None)
            jobs._jobs.pop(second_id, None)

    def test_commit_uncertainty_is_nonretryable_and_mapped_graph_survives_runtime_result_loss(self):
        uncertain = self._create_claimed("g-uncertain")
        with job_context(uncertain):
            begin_generation_commit(uncertain)
        conn = sqlite3.connect(self.db_a)
        try:
            conn.execute(
                "UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?",
                (time.time() - 1, uncertain["id"]),
            )
            conn.commit()
        finally:
            conn.close()
        uncertain_snapshot = generation_job_repo.get_job(
            uncertain["id"], runtime_id="new-process", path=self.db_a
        )
        self.assertEqual(uncertain_snapshot["status"], "error")
        self.assertEqual(uncertain_snapshot["error_code"], "commit_uncertain")
        self.assertFalse(bool(uncertain_snapshot["retryable"]))

        mapped = self._create_claimed("g-mapped-failure")
        with job_context(mapped):
            begin_generation_commit(mapped)
            graph_id = graph_repo.create_graph(title="Saved before caller error")
        finalized = generation_job_repo.finish_job(
            mapped["id"],
            attempt=1,
            owner_token=mapped["_owner_token"],
            runtime_id=jobs._runtime_id,
            status="error",
            stage="worker error",
            result=None,
            error="synthetic caller exception before runtime ID update",
            error_code="worker_error",
            retryable=True,
            elapsed_ms=2,
            total_tokens=0,
            trace=[],
            path=self.db_a,
        )
        self.assertTrue(finalized)
        mapped_snapshot = generation_job_repo.get_job(
            mapped["id"], runtime_id=jobs._runtime_id, path=self.db_a
        )
        self.assertEqual(mapped_snapshot["status"], "error")
        self.assertFalse(bool(mapped_snapshot["retryable"]))
        self.assertEqual(mapped_snapshot["result"]["id"], graph_id)
        self.assertFalse(mapped_snapshot["result"]["complete"])

    def test_transaction_mapping_overrides_mismatched_runner_result_identity(self):
        mapped = self._create_claimed("g-mismatched-runner-result")
        with job_context(mapped):
            begin_generation_commit(mapped)
            graph_id = graph_repo.create_graph(title="Authoritative mapped graph")
        conn = sqlite3.connect(self.db_a)
        try:
            conn.execute(
                "UPDATE generation_jobs SET save_completed = 1 WHERE job_id = ?",
                (mapped["id"],),
            )
            conn.commit()
        finally:
            conn.close()

        finalized = generation_job_repo.finish_job(
            mapped["id"],
            attempt=1,
            owner_token=mapped["_owner_token"],
            runtime_id=jobs._runtime_id,
            status="done",
            stage="完成",
            result={
                "id": "untrusted-wrong-graph-id",
                "title": "must be discarded",
                "complete": True,
            },
            error=None,
            error_code=None,
            retryable=False,
            elapsed_ms=2,
            total_tokens=0,
            trace=[],
            path=self.db_a,
        )
        self.assertTrue(finalized)
        snapshot = generation_job_repo.get_job(
            mapped["id"], runtime_id=jobs._runtime_id, path=self.db_a
        )
        self.assertEqual(snapshot["status"], "error")
        self.assertEqual(snapshot["error_code"], "graph_identity_mismatch")
        self.assertFalse(bool(snapshot["retryable"]))
        self.assertEqual(snapshot["result"]["id"], graph_id)
        self.assertFalse(snapshot["result"]["complete"])
        self.assertNotIn("title", snapshot["result"])

    def test_concurrent_retry_creates_one_child_before_any_worker_dispatch(self):
        source_id = "g-retry-source"
        generation_job_repo.create_job(
            job_id=source_id,
            kind="graph_generation",
            payload_version=1,
            payload={"content": "Synthetic retry input"},
            title="retry source",
            timeout_seconds=60,
            attempt=1,
            retry_of=None,
            runtime_id=jobs._runtime_id,
            path=self.db_a,
        )
        conn = sqlite3.connect(self.db_a)
        try:
            now = time.time()
            conn.execute(
                "UPDATE generation_jobs SET status = 'error', error = 'stub failure', finished_at = ?, terminal_expires_at = ? WHERE job_id = ?",
                (now, now + 86400, source_id),
            )
            conn.commit()
        finally:
            conn.close()
        barrier = threading.Barrier(2)

        def create_retry(index):
            barrier.wait(timeout=2)
            return generation_job_repo.create_retry(
                source_id,
                new_job_id=f"g-retry-child-{index}",
                runtime_id=jobs._runtime_id,
                path=self.db_a,
            )

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(create_retry, (1, 2)))
        child_ids = {item[0] for item in results}
        self.assertEqual(len(child_ids), 1)
        self.assertEqual(sum(bool(item[1]) for item in results), 1)
        self.assertEqual(self._table_count("generation_jobs"), 2)

    def test_queue_full_is_pollable_and_database_path_isolation_blocks_old_scope(self):
        jobs.register_runner_factory("graph_generation", 42, lambda _payload: lambda _job: {})
        with patch.object(jobs, "_enqueue", return_value=False):
            job_id = jobs.start_persisted_job(
                "graph_generation", {"content": "Synthetic"}, payload_version=42
            )
        snapshot = jobs.get_job(job_id)
        self.assertEqual(snapshot["status"], "error")
        self.assertEqual(snapshot["error_code"], "queue_full")

        job = self._create_claimed("g-db-scope")
        with job_context(job):
            begin_generation_commit(job)
            config.DATABASE_PATH = self.db_b
            init_db()
            with self.assertRaises(RuntimeError):
                graph_repo.create_graph(title="Must not cross databases")
            self.assertIsNone(jobs.get_job(job["id"]))
            self.assertIsNone(jobs.cancel_job(job["id"]))
            self.assertIsNone(jobs.retry_job(job["id"]))
            self.assertEqual(self._table_count("knowledge_graphs", self.db_b), 0)
        config.DATABASE_PATH = self.db_a
        self.assertEqual(self._table_count("knowledge_graphs", self.db_a), 0)


if __name__ == "__main__":
    unittest.main()
