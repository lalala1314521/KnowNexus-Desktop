"""Isolation contracts for persistent generated-domain refresh jobs.

This module deliberately delays every application import until a short,
runner-owned TEMP root and its exact ownership marker have been validated.
The generic queue is replaced at its public boundary; assertions below inspect
real SQLite rows and transaction outcomes.
"""

from __future__ import annotations

import builtins
import contextlib
import importlib
import os
import shutil
import socket
import sqlite3
import sys
import tempfile
import threading
import time
import unittest
import uuid
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Iterator
from unittest.mock import patch


_BLOCKED_IMPORTS = (
    "openai", "anthropic", "cohere", "transformers", "sentence_transformers",
    "huggingface_hub", "torch", "google.generativeai", "google.genai",
)
_ISOLATED_ENV = {
    "PYTHON_DOTENV_DISABLED": "1",
    "EMBEDDING_PROVIDER": "ngram",
    "SEMANTIC_ALIGN_ENABLED": "0",
    "CONCEPT_LLM_DISAMBIGUATION": "0",
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "DEEPSEEK_API_KEY": "",
    "MOONSHOT_API_KEY": "",
    "OPENAI_API_KEY": "",
    "OPENAI_COMPATIBLE_API_KEY": "",
    "GEMINI_API_KEY": "",
    "GOOGLE_API_KEY": "",
    "QWEN_API_KEY": "",
    "ANTHROPIC_API_KEY": "",
    "COHERE_API_KEY": "",
    "GROQ_API_KEY": "",
    "TAVILY_API_KEY": "",
    "MODEL_VAULT_KEY": "",
    "HF_TOKEN": "",
    "HUGGINGFACE_HUB_TOKEN": "",
    "OPEN_METEO_API_KEY": "",
    "DATABASE_URL": "",
    "OPENAI_BASE_URL": "",
    "OPENAI_COMPATIBLE_BASE_URL": "",
    "QWEN_BASE_URL": "",
}


def _path_is_reparse(path: Path) -> bool:
    try:
        attributes = int(getattr(path.lstat(), "st_file_attributes", 0))
    except OSError:
        return True
    return path.is_symlink() or bool(attributes & 0x400)


def _require_owned_temp_root() -> Path:
    root_value = os.environ.get("DOMAIN_REFRESH_JOB_TEST_ROOT", "")
    marker_value = os.environ.get("DOMAIN_REFRESH_TEST_MARKER", "")
    if not root_value:
        raise RuntimeError("runner must set DOMAIN_REFRESH_JOB_TEST_ROOT before importing app")
    lexical_root = Path(root_value)
    lexical_marker = Path(marker_value) if marker_value else Path()
    if (not lexical_root.is_absolute() or not lexical_root.exists()
            or not lexical_root.is_dir()):
        raise RuntimeError("job test root must be an existing absolute directory")
    if (not marker_value or not lexical_marker.is_absolute()
            or os.path.normcase(str(lexical_marker)) != os.path.normcase(
                str(lexical_root / ".domain-refresh-owned")
            )):
        raise RuntimeError("runner must provide the exact .domain-refresh-owned marker path")
    if _path_is_reparse(lexical_root) or _path_is_reparse(lexical_marker):
        raise RuntimeError("job test root and ownership marker cannot be reparse points")
    root = lexical_root.resolve(strict=True)
    temp_root = Path(tempfile.gettempdir()).resolve(strict=True)
    try:
        root.relative_to(temp_root)
    except ValueError as exc:
        raise RuntimeError("job test root must remain below the OS TEMP directory") from exc
    if len(str(root)) > 160:
        raise RuntimeError("job test root must remain short enough for isolated SQLite paths")
    cursor = lexical_root
    while os.path.normcase(str(cursor)) != os.path.normcase(str(temp_root)):
        if _path_is_reparse(cursor):
            raise RuntimeError("job test root ancestors cannot be reparse points")
        parent = cursor.parent
        if parent == cursor:
            raise RuntimeError("job test root is not below the OS TEMP directory")
        cursor = parent
    if (not lexical_marker.is_file()
            or lexical_marker.read_text(encoding="utf-8") != "domain-refresh-test-root-v1"):
        raise RuntimeError("runner-owned marker is missing or has unexpected contents")
    return root


# This check runs before any import from app.* in the module.
_RUN_ROOT = _require_owned_temp_root()


class _ProviderImportBlocker:
    def __init__(self, counts: dict[str, int]):
        self.counts = counts

    def find_spec(self, fullname: str, path: Any = None, target: Any = None) -> Any:
        if any(fullname == item or fullname.startswith(item + ".") for item in _BLOCKED_IMPORTS):
            self.counts["blocked_import"] += 1
            raise AssertionError(f"provider/model import is forbidden in this suite: {fullname}")
        return None


class _QueueHarness:
    """Capture the service's public generic-queue calls without starting workers."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.runners: dict[str, Any] = {}
        self.views: dict[str, dict[str, Any]] = {}
        self.cancelled: list[str] = []
        self.next_view: dict[str, Any] = {"status": "pending"}

    def register(self, runner: Any, **_kwargs: Any) -> str:
        job_id = "fake-" + uuid.uuid4().hex[:10]
        with self.lock:
            self.runners[job_id] = runner
            self.views[job_id] = dict(self.next_view)
            self.next_view = {"status": "pending"}
        return job_id

    def get(self, job_id: str) -> dict[str, Any] | None:
        with self.lock:
            view = self.views.get(job_id)
            return dict(view) if view is not None else None

    def cancel(self, job_id: str) -> dict[str, Any] | None:
        with self.lock:
            self.cancelled.append(job_id)
            return dict(self.views.get(job_id, {})) or None

    def set_view(self, job_id: str, **fields: Any) -> None:
        with self.lock:
            self.views[job_id] = {**self.views.get(job_id, {}), **fields}


class _ObservedConnection:
    """Signal immediately before a heartbeat enters its SQLite write lock."""

    def __init__(self, connection: sqlite3.Connection, event: threading.Event):
        self._connection = connection
        self._event = event

    def execute(self, statement: str, *args: Any, **kwargs: Any) -> Any:
        if statement.strip().upper() == "BEGIN IMMEDIATE":
            self._event.set()
        return self._connection.execute(statement, *args, **kwargs)

    def __getattr__(self, name: str) -> Any:
        return getattr(self._connection, name)


class _ObservedLock:
    """Keep the real lock while exposing when one selected worker tries it."""

    def __init__(self, lock: Any, attempted: threading.Event, thread_prefix: str):
        self._lock = lock
        self._attempted = attempted
        self._thread_prefix = thread_prefix

    def acquire(self, *args: Any, **kwargs: Any) -> bool:
        if threading.current_thread().name.startswith(self._thread_prefix):
            self._attempted.set()
        return bool(self._lock.acquire(*args, **kwargs))

    def release(self) -> None:
        self._lock.release()

    def __enter__(self) -> "_ObservedLock":
        self.acquire()
        return self

    def __exit__(self, *_exc: Any) -> None:
        self.release()


class DomainRefreshJobsContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        already_loaded_app = sorted(
            name for name in sys.modules if name == "app" or name.startswith("app.")
        )
        already_loaded_providers = sorted(
            name for name in sys.modules
            if any(name == item or name.startswith(item + ".") for item in _BLOCKED_IMPORTS)
        )
        if already_loaded_app or already_loaded_providers:
            raise RuntimeError("app/config/provider modules were loaded before test isolation")

        cls._env_before = {
            key: os.environ.get(key)
            for key in (*_ISOLATED_ENV, "DATABASE_PATH", "PYTHONDONTWRITEBYTECODE")
        }
        cls._config_before: str | None = None
        cls._guard_counts = {"blocked_import": 0, "blocked_network": 0, "blocked_dns": 0}
        cls._saved_import = builtins.__import__
        cls._saved_socket = {
            "connect": socket.socket.connect,
            "connect_ex": socket.socket.connect_ex,
            "create_connection": socket.create_connection,
            "getaddrinfo": socket.getaddrinfo,
        }
        cls._dont_write_bytecode_before = sys.dont_write_bytecode
        cls._import_guard = _ProviderImportBlocker(cls._guard_counts)
        cls._active = True
        try:
            for key, value in _ISOLATED_ENV.items():
                os.environ[key] = value
            os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
            sys.dont_write_bytecode = True
            bootstrap_db = _RUN_ROOT / "bootstrap.sqlite3"
            os.environ["DATABASE_PATH"] = str(bootstrap_db)
            sys.meta_path.insert(0, cls._import_guard)

            def guarded_import(name: str, globals: Any = None, locals: Any = None,
                               fromlist: Any = (), level: int = 0) -> Any:
                if any(name == item or name.startswith(item + ".") for item in _BLOCKED_IMPORTS):
                    cls._guard_counts["blocked_import"] += 1
                    raise AssertionError(f"provider/model import is forbidden: {name}")
                return cls._saved_import(name, globals, locals, fromlist, level)

            builtins.__import__ = guarded_import

            def is_loopback(address: Any) -> bool:
                host = address[0] if isinstance(address, tuple) and address else address
                if not isinstance(host, str):
                    return False
                if host.lower() == "localhost":
                    return True
                try:
                    import ipaddress
                    return ipaddress.ip_address(host.split("%", 1)[0]).is_loopback
                except ValueError:
                    return False

            def blocked_connect(sock: Any, address: Any) -> Any:
                if not is_loopback(address):
                    cls._guard_counts["blocked_network"] += 1
                    raise AssertionError("non-loopback networking is forbidden")
                return cls._saved_socket["connect"](sock, address)

            def blocked_connect_ex(sock: Any, address: Any) -> Any:
                if not is_loopback(address):
                    cls._guard_counts["blocked_network"] += 1
                    raise AssertionError("non-loopback networking is forbidden")
                return cls._saved_socket["connect_ex"](sock, address)

            def blocked_create_connection(address: Any, *args: Any, **kwargs: Any) -> Any:
                if not is_loopback(address):
                    cls._guard_counts["blocked_network"] += 1
                    raise AssertionError("non-loopback networking is forbidden")
                return cls._saved_socket["create_connection"](address, *args, **kwargs)

            def blocked_getaddrinfo(host: Any, *args: Any, **kwargs: Any) -> Any:
                if not is_loopback(host):
                    cls._guard_counts["blocked_dns"] += 1
                    raise AssertionError("DNS is forbidden")
                return cls._saved_socket["getaddrinfo"](host, *args, **kwargs)

            socket.socket.connect = blocked_connect  # type: ignore[method-assign]
            socket.socket.connect_ex = blocked_connect_ex  # type: ignore[method-assign]
            socket.create_connection = blocked_create_connection  # type: ignore[assignment]
            socket.getaddrinfo = blocked_getaddrinfo  # type: ignore[assignment]

            cls.config = importlib.import_module("app.config").config
            if Path(cls.config.DATABASE_PATH).resolve(strict=False) != bootstrap_db.resolve(strict=False):
                raise RuntimeError("app.config was not loaded against the guarded bootstrap path")
            cls.database = importlib.import_module("app.memory.database")
            cls.domain_repo = importlib.import_module("app.memory.repos.domain_refresh_repo")
            cls.run_repo = importlib.import_module("app.memory.repos.domain_refresh_run_repo")
            cls.domain_service = importlib.import_module("app.services.domain_refresh")
            cls.service = importlib.import_module("app.services.domain_refresh_jobs")
            cls.jobs = importlib.import_module("app.services.jobs")
            original_database_env = cls._env_before.get("DATABASE_PATH")
            cls._config_before = (
                original_database_env
                if original_database_env is not None
                else str(importlib.import_module("app.config").PROJECT_ROOT / "data" / "learning_agent.db")
            )
        except BaseException:
            cls._restore_class_state()
            raise

    @classmethod
    def _restore_class_state(cls) -> None:
        if not getattr(cls, "_active", False):
            return
        if getattr(cls, "_import_guard", None) in sys.meta_path:
            sys.meta_path.remove(cls._import_guard)
        if hasattr(cls, "_saved_import"):
            builtins.__import__ = cls._saved_import
        for name, value in getattr(cls, "_saved_socket", {}).items():
            if name == "create_connection":
                socket.create_connection = value  # type: ignore[assignment]
            elif name == "getaddrinfo":
                socket.getaddrinfo = value  # type: ignore[assignment]
            elif name == "connect":
                socket.socket.connect = value  # type: ignore[method-assign]
            elif name == "connect_ex":
                socket.socket.connect_ex = value  # type: ignore[method-assign]
        if getattr(cls, "_config_before", None) is not None:
            cls.config.DATABASE_PATH = cls._config_before
        if hasattr(cls, "_dont_write_bytecode_before"):
            sys.dont_write_bytecode = cls._dont_write_bytecode_before
        for key, value in getattr(cls, "_env_before", {}).items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        cls._active = False

    @classmethod
    def tearDownClass(cls) -> None:
        try:
            cls.service.stop_runtime(timeout_seconds=3.0)
        except cls.service.DomainRefreshJobError as exc:
            raise AssertionError("runtime heartbeat or owned leases did not stop cleanly") from exc
        finally:
            cls._restore_class_state()

    def setUp(self) -> None:
        self._guard_before = dict(type(self)._guard_counts)
        short_name = f"{self._testMethodName[:18]}-{uuid.uuid4().hex[:6]}"
        self.test_root = _RUN_ROOT / short_name
        self.test_root.mkdir()
        if _path_is_reparse(self.test_root):
            self.fail("test-owned root unexpectedly became a reparse point")
        self._owned_paths: list[Path] = []
        self._threads: list[threading.Thread] = []
        self._thread_gates: list[threading.Event] = []
        self._config_for_test = type(self).config.DATABASE_PATH
        self._env_for_test = os.environ.get("DATABASE_PATH")
        self.db_path = self.test_root / "a.sqlite3"
        self._assert_short_sqlite_path(self.db_path)
        self._owned_paths.append(self.db_path)
        self._set_database_path(self.db_path)
        type(self).database.init_db()
        self._seed_protected_and_eligible_rows(self.db_path)

        self.queue = _QueueHarness()
        self._queue_patchers = (
            patch.object(type(self).jobs, "start_job", side_effect=self.queue.register),
            patch.object(type(self).jobs, "get_job", side_effect=self.queue.get),
            patch.object(type(self).jobs, "cancel_job", side_effect=self.queue.cancel),
        )
        for patcher in self._queue_patchers:
            patcher.start()
            self.addCleanup(patcher.stop)
        self._heartbeat_patch = patch.object(type(self).service, "RUNTIME_HEARTBEAT_SECONDS", 3600.0)
        self._heartbeat_patch.start()
        self.addCleanup(self._heartbeat_patch.stop)

    def tearDown(self) -> None:
        cls = type(self)
        for gate in self._thread_gates:
            gate.set()
        for thread in self._threads:
            if thread.is_alive():
                thread.join(timeout=3.0)
            self.assertFalse(thread.is_alive(), f"test worker thread leaked: {thread.name}")

        # Stop and join the per-process heartbeat before closing/removing owned DBs.
        cls.service._RUNTIME_STOP_EVENT.set()
        runtime_thread = cls.service._RUNTIME_THREAD
        if runtime_thread is not None and runtime_thread.is_alive():
            runtime_thread.join(timeout=3.0)
        self.assertFalse(
            bool(runtime_thread and runtime_thread.is_alive()),
            "domain refresh heartbeat thread did not stop after test-owned work ended",
        )

        self._finish_owned_rows_for_cleanup()
        with cls.service._RUNTIME_LOCK:
            identities = tuple(cls.service._RUNTIME_IDENTITIES.items())
        owned_names = {os.path.normcase(str(path.resolve(strict=False))) for path in self._owned_paths}
        for database_path, (db_uuid, runtime_id) in identities:
            if os.path.normcase(database_path) in owned_names:
                cls.service._release_runtime_if_idle(database_path, db_uuid, runtime_id)
        if cls.service.runtime_health()["stopped"]:
            try:
                cls.service.stop_runtime(timeout_seconds=2.0)
            except cls.service.DomainRefreshJobError:
                pass
        with cls.service._RUNTIME_LOCK:
            root_prefix = os.path.normcase(str(self.test_root.resolve(strict=False))) + os.sep
            for path in tuple(cls.service._RUNTIME_ERRORS):
                if path in owned_names or path.startswith(root_prefix):
                    cls.service._RUNTIME_ERRORS.pop(path, None)
        self.assertEqual(cls.service.runtime_health()["active_path_count"], 0)
        heartbeat = cls.service._RUNTIME_THREAD
        self.assertFalse(bool(heartbeat and heartbeat.is_alive()))

        for patcher in self._queue_patchers:
            patcher.stop()
        self._heartbeat_patch.stop()
        cls.config.DATABASE_PATH = self._config_for_test
        if self._env_for_test is None:
            os.environ.pop("DATABASE_PATH", None)
        else:
            os.environ["DATABASE_PATH"] = self._env_for_test

        deltas = {
            key: cls._guard_counts[key] - self._guard_before[key]
            for key in self._guard_before
        }
        self.assertEqual(deltas, {"blocked_import": 0, "blocked_network": 0, "blocked_dns": 0})
        if self.test_root.exists():
            resolved = self.test_root.resolve(strict=True)
            if resolved.parent != _RUN_ROOT:
                raise RuntimeError("refusing to remove a test directory outside runner-owned TEMP root")
            if _path_is_reparse(resolved):
                raise RuntimeError("refusing to remove a reparse-point test directory")
            shutil.rmtree(resolved)

    def _set_database_path(self, path: Path) -> None:
        type(self).config.DATABASE_PATH = str(path)
        os.environ["DATABASE_PATH"] = str(path)

    def _assert_short_sqlite_path(self, path: Path) -> None:
        if len(str(path)) + len("-wal") > 230:
            raise RuntimeError("test SQLite/WAL path exceeds the isolated short-path limit")

    def _new_database(self, filename: str) -> Path:
        path = self.test_root / filename
        self._assert_short_sqlite_path(path)
        self._owned_paths.append(path)
        old_config = type(self).config.DATABASE_PATH
        old_env = os.environ.get("DATABASE_PATH")
        self._set_database_path(path)
        try:
            type(self).database.init_db()
        finally:
            type(self).config.DATABASE_PATH = old_config
            if old_env is None:
                os.environ.pop("DATABASE_PATH", None)
            else:
                os.environ["DATABASE_PATH"] = old_env
        return path

    @contextlib.contextmanager
    def connection(self, path: Path | None = None) -> Iterator[sqlite3.Connection]:
        conn = type(self).database.get_connection(str(path or self.db_path))
        try:
            yield conn
        finally:
            conn.close()

    def _seed_protected_and_eligible_rows(self, path: Path) -> None:
        with self.connection(path) as conn:
            conn.execute(
                "INSERT INTO domains(id,name,color,concept_count,owner_kind,generated_key) "
                "VALUES ('legacy-domain','Legacy','#334455',1,'legacy',NULL)"
            )
            conn.execute(
                "INSERT INTO domains(id,name,color,concept_count,owner_kind,generated_key) "
                "VALUES ('custom-domain','Custom','#445566',1,'custom',NULL)"
            )
            conn.execute(
                "INSERT INTO concepts(id,canonical_label,summary,domain_id,mention_count) VALUES "
                "('eligible-a','Synthetic A','fixture',NULL,2),"
                "('eligible-b','Synthetic B','fixture',NULL,1),"
                "('legacy-concept','Legacy concept','fixture','legacy-domain',0),"
                "('custom-concept','Custom concept','fixture','custom-domain',0),"
                "('dangling-concept','Dangling concept','fixture','dangling-domain',0)"
            )
            conn.commit()

    def _submit(self, path: Path | None = None, *, timeout_seconds: float = 60.0) -> dict[str, Any]:
        target = path or self.db_path
        submitted = type(self).service.submit_domain_refresh(
            target, timeout_seconds=timeout_seconds,
        )
        if submitted and submitted.get("run_id"):
            self._run_ids_for(target).append(str(submitted["run_id"]))
        return submitted

    def _run_ids_for(self, path: Path) -> list[str]:
        return self.__dict__.setdefault("_run_ids", {}).setdefault(str(path), [])

    def _run_row(self, run_id: str, path: Path | None = None) -> dict[str, Any]:
        with self.connection(path) as conn:
            row = conn.execute(
                "SELECT * FROM domain_refresh_runs WHERE run_id=?",
                (run_id,),
            ).fetchone()
            if row is None:
                raise AssertionError(f"missing durable run row {run_id}")
            return dict(row)

    def _job_id_for(self, run_id: str, path: Path | None = None) -> str:
        job_id = self._run_row(run_id, path).get("generic_job_id")
        if not job_id:
            raise AssertionError("submitted run was not associated with its captured generic job")
        return str(job_id)

    def _runner_for(self, run_id: str, path: Path | None = None) -> Any:
        return self.queue.runners[self._job_id_for(run_id, path)]

    def _generated_rows(self, path: Path | None = None) -> list[tuple[str, str, str, int]]:
        with self.connection(path) as conn:
            rows = conn.execute(
                "SELECT id,generated_key,name,concept_count FROM domains "
                "WHERE owner_kind='generated' ORDER BY generated_key"
            ).fetchall()
            return [(str(r[0]), str(r[1]), str(r[2]), int(r[3])) for r in rows]

    def _memberships(self, path: Path | None = None) -> dict[str, str | None]:
        with self.connection(path) as conn:
            rows = conn.execute("SELECT id,domain_id FROM concepts ORDER BY id").fetchall()
            return {str(r[0]): None if r[1] is None else str(r[1]) for r in rows}

    def _finish_owned_rows_for_cleanup(self) -> None:
        now = time.time()
        for path in self._owned_paths:
            if not path.is_file():
                continue
            conn: sqlite3.Connection | None = None
            try:
                conn = sqlite3.connect(str(path), timeout=1.0)
                tables = {
                    str(row[0]) for row in conn.execute(
                        "SELECT name FROM sqlite_master WHERE type='table'"
                    ).fetchall()
                }
                if "domain_refresh_runs" in tables:
                    conn.execute(
                        "UPDATE domain_refresh_runs SET status='cancelled', "
                        "error_code='test_cleanup',error='test cleanup', "
                        "finished_at=COALESCE(finished_at,?),updated_at=? "
                        "WHERE status IN ('queued','running')",
                        (now, now),
                    )
                if "domain_refresh_runtime_leases" in tables:
                    conn.execute(
                        "UPDATE domain_refresh_runtime_leases SET stopped_at=COALESCE(stopped_at,?), "
                        "lease_expires_at=?,updated_at=? WHERE stopped_at IS NULL",
                        (now, now, now),
                    )
                conn.commit()
            except sqlite3.Error:
                if conn is not None:
                    conn.rollback()
            finally:
                if conn is not None:
                    conn.close()

    def _wait_until(self, predicate: Any, *, timeout: float = 2.0) -> bool:
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            if predicate():
                return True
            time.sleep(0.01)
        return bool(predicate())

    def test_completed_apply_is_bounded_and_terminal_row_is_immutable(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        job_id = self._job_id_for(run_id)
        worker_result = self.queue.runners[job_id](None)

        self.assertEqual(worker_result["status"], "done")
        public = type(self).service.get_domain_refresh_run(run_id, self.db_path)
        self.assertEqual(public["status"], "done")
        self.assertEqual(public["result"]["domain_count"], 2)
        self.assertEqual(len(self._generated_rows()), 2)
        memberships = self._memberships()
        generated_ids = {row[0] for row in self._generated_rows()}
        self.assertIn(memberships["eligible-a"], generated_ids)
        self.assertIn(memberships["eligible-b"], generated_ids)
        self.assertEqual(memberships["legacy-concept"], "legacy-domain")
        self.assertEqual(memberships["custom-concept"], "custom-domain")
        self.assertEqual(memberships["dangling-concept"], "dangling-domain")
        self.assertEqual(
            set(public["result"]),
            {
                "status", "domains_created", "domains_reused", "domains_updated",
                "domains_removed", "concepts_reassigned", "domain_count",
            },
        )
        self.assertNotIn("generated_domains", public["result"])
        self.assertNotIn("plan", public["result"])
        self.assertNotIn("members", public["result"])

        before = self._run_row(run_id)
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            changed = type(self).run_repo.finish_run(
                conn,
                run_id=run_id,
                database_path=str(self.db_path),
                status="error",
                error_code="late_error",
                error="must not rewrite a terminal run",
                now=time.time() + 1,
            )
            conn.commit()
        after = self._run_row(run_id)
        self.assertFalse(changed)
        self.assertEqual(after["status"], "done")
        self.assertEqual(after["updated_at"], before["updated_at"])
        self.assertEqual(after["result_json"], before["result_json"])
        self.assertEqual(type(self).service.runtime_health()["active_path_count"], 0)

    def test_done_sql_failure_rolls_back_generated_rows_with_run_state(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        runner = self._runner_for(run_id)
        with self.connection() as conn:
            conn.execute(
                """CREATE TRIGGER reject_done_state
                   BEFORE UPDATE OF status ON domain_refresh_runs
                   WHEN NEW.status='done'
                   BEGIN SELECT RAISE(ABORT, 'synthetic done write failure'); END"""
            )
            conn.commit()

        with self.assertRaises(sqlite3.IntegrityError):
            runner(None)

        durable = self._run_row(run_id)
        self.assertEqual(durable["status"], "error")
        self.assertEqual(durable["error_code"], "refresh_failed")
        self.assertEqual(self._generated_rows(), [])
        memberships = self._memberships()
        self.assertIsNone(memberships["eligible-a"])
        self.assertIsNone(memberships["eligible-b"])

    def test_queue_full_and_preclaim_cancel_never_enter_running(self) -> None:
        self.queue.next_view = {"status": "error", "error_code": "queue_full"}
        full = self._submit()
        full_id = str(full["run_id"])
        self.assertEqual(full["status"], "error")
        self.assertEqual(full["error_code"], "queue_full")
        full_runner = self._runner_for(full_id)
        self.assertEqual(full_runner(None)["status"], "not_claimed")
        self.assertEqual(self._run_row(full_id)["status"], "error")

        self.queue.next_view = {"status": "pending"}
        queued = self._submit()
        queued_id = str(queued["run_id"])
        queued_runner = self._runner_for(queued_id)
        cancelled = type(self).service.cancel_domain_refresh_run(queued_id, self.db_path)
        self.assertEqual(cancelled["status"], "cancelled")
        self.assertEqual(queued_runner(None)["status"], "not_claimed")
        row = self._run_row(queued_id)
        self.assertEqual(row["status"], "cancelled")
        self.assertIsNone(row["started_at"])
        self.assertEqual(self._generated_rows(), [])
        self.assertTrue(self.queue.cancelled)

        service = type(self).service
        clock = [time.time()]
        original_reconcile = service._reconcile_run
        deadline_crossed = threading.Event()
        with patch.object(service, "time", SimpleNamespace(
            time=lambda: clock[0], monotonic=time.monotonic,
        )):
            race = self._submit(timeout_seconds=1.0)
            race_id = str(race["run_id"])
            race_runner = self._runner_for(race_id)
            deadline_row = self._run_row(race_id)

            def reconcile_then_cross_deadline(run_id: str, database_path: str) -> None:
                original_reconcile(run_id, database_path)
                if str(run_id) == race_id and not deadline_crossed.is_set():
                    before_cancel = self._run_row(race_id)
                    self.assertEqual(before_cancel["status"], "queued")
                    self.assertGreater(float(before_cancel["deadline_at"]), clock[0])
                    clock[0] = float(deadline_row["deadline_at"]) + 0.1
                    deadline_crossed.set()

            with patch.object(service, "_reconcile_run", side_effect=reconcile_then_cross_deadline):
                raced_cancel = service.cancel_domain_refresh_run(race_id, self.db_path)

            self.assertTrue(deadline_crossed.is_set())
            self.assertEqual(raced_cancel["status"], "timeout")
            self.assertEqual(raced_cancel["error_code"], "timeout")
            self.assertEqual(race_runner(None)["status"], "not_claimed")
            self.assertEqual(self._generated_rows(), [])
            after_cancel = service.get_domain_refresh_run(race_id, self.db_path)
            self.assertEqual(after_cancel["status"], "timeout")
            self.assertEqual(self._run_row(race_id)["status"], "timeout")

    def test_running_cancel_is_persisted_and_blocks_domain_apply(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        runner = self._runner_for(run_id)
        entered_compute = threading.Event()
        release_compute = threading.Event()
        self._thread_gates.append(release_compute)
        original_compute = type(self).domain_service.compute_domain_plan

        def blocked_compute(snapshot: Any) -> Any:
            entered_compute.set()
            if not release_compute.wait(2.0):
                raise TimeoutError("test did not release its isolated compute gate")
            return original_compute(snapshot)

        outcome: list[Any] = []

        def invoke() -> None:
            try:
                outcome.append(runner(None))
            except BaseException as exc:
                outcome.append(exc)

        with patch.object(type(self).domain_service, "compute_domain_plan", side_effect=blocked_compute):
            worker = threading.Thread(target=invoke, name="domain-refresh-running-cancel")
            self._threads.append(worker)
            worker.start()
            self.assertTrue(entered_compute.wait(2.0))
            cancelled = type(self).service.cancel_domain_refresh_run(run_id, self.db_path)
            self.assertTrue(cancelled["cancel_requested"])
            release_compute.set()
            worker.join(timeout=3.0)

        self.assertFalse(worker.is_alive())
        self.assertTrue(outcome and isinstance(outcome[0], type(self).run_repo.DomainRefreshRunFenceError))
        durable = self._run_row(run_id)
        self.assertEqual(durable["status"], "cancelled")
        self.assertEqual(self._generated_rows(), [])

    def test_stale_closure_uuid_or_revision_never_claims_the_durable_run(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        row = self._run_row(run_id)
        service = type(self).service
        wrong_uuid = service._identity_runner(
            run_id, str(self.db_path), "stale-uuid", int(row["domain_input_revision"]),
            str(row["runtime_id"]),
        )
        wrong_revision = service._identity_runner(
            run_id, str(self.db_path), str(row["db_uuid"]),
            int(row["domain_input_revision"]) + 1, str(row["runtime_id"]),
        )
        for stale_runner in (wrong_uuid, wrong_revision):
            with self.assertRaises(type(self).run_repo.DomainRefreshQueueIdentityMismatch):
                stale_runner(None)

        durable = self._run_row(run_id)
        self.assertEqual(durable["status"], "queued")
        self.assertIsNone(durable["started_at"])
        self.assertEqual(self._generated_rows(), [])
        cancelled = type(self).service.cancel_domain_refresh_run(run_id, self.db_path)
        self.assertEqual(cancelled["status"], "cancelled")

    def test_changed_domain_input_revision_is_rejected_before_any_generated_write(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        runner = self._runner_for(run_id)
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                "UPDATE knowledge_db_metadata SET domain_input_revision=domain_input_revision+1 "
                "WHERE singleton_id=1"
            )
            conn.commit()

        with self.assertRaises(type(self).run_repo.DomainRefreshInputRevisionMismatch):
            runner(None)
        durable = self._run_row(run_id)
        self.assertEqual(durable["status"], "error")
        self.assertEqual(durable["error_code"], "input_changed")
        self.assertEqual(self._generated_rows(), [])
        self.assertIsNone(self._memberships()["eligible-a"])

    def test_owner_replacement_during_compute_fences_the_old_worker(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        runner = self._runner_for(run_id)
        entered_compute = threading.Event()
        release_compute = threading.Event()
        self._thread_gates.append(release_compute)
        original_compute = type(self).domain_service.compute_domain_plan

        def blocked_compute(snapshot: Any) -> Any:
            entered_compute.set()
            if not release_compute.wait(2.0):
                raise TimeoutError("test did not release its isolated compute gate")
            return original_compute(snapshot)

        outcome: list[Any] = []

        def invoke() -> None:
            try:
                outcome.append(runner(None))
            except BaseException as exc:
                outcome.append(exc)

        with patch.object(type(self).domain_service, "compute_domain_plan", side_effect=blocked_compute):
            worker = threading.Thread(target=invoke, name="domain-refresh-owner-fence")
            self._threads.append(worker)
            worker.start()
            self.assertTrue(entered_compute.wait(2.0))
            with self.connection() as conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    "UPDATE domain_refresh_runs SET owner_token='replacement-owner' WHERE run_id=?",
                    (run_id,),
                )
                conn.commit()
            release_compute.set()
            worker.join(timeout=3.0)

        self.assertFalse(worker.is_alive())
        self.assertTrue(outcome and isinstance(outcome[0], type(self).run_repo.DomainRefreshRunFenceError))
        durable = self._run_row(run_id)
        self.assertEqual(durable["status"], "running")
        self.assertEqual(self._generated_rows(), [])
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                "UPDATE domain_refresh_runs SET owner_lease_expires_at=? WHERE run_id=?",
                (time.time() - 1.0, run_id),
            )
            conn.commit()
        terminal = type(self).service.get_domain_refresh_run(run_id, self.db_path)
        self.assertEqual(terminal["status"], "interrupted")
        self.assertEqual(self._generated_rows(), [])

    def test_get_persists_deadline_and_runtime_expiry_while_queue_stays_visible(self) -> None:
        deadline_run = self._submit()
        runtime_run = self._submit()
        deadline_id = str(deadline_run["run_id"])
        runtime_id = str(runtime_run["run_id"])
        deadline_row = self._run_row(deadline_id)
        runtime_row = self._run_row(runtime_id)
        now = time.time()
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                "UPDATE domain_refresh_runs SET deadline_at=? WHERE run_id=?",
                (now - 1.0, deadline_id),
            )
            conn.execute(
                "UPDATE domain_refresh_runtime_leases SET lease_expires_at=? "
                "WHERE runtime_id=? AND database_path=?",
                (now - 1.0, runtime_row["runtime_id"], runtime_row["database_path"]),
            )
            conn.commit()

        deadline_result = type(self).service.get_domain_refresh_run(deadline_id, self.db_path)
        runtime_result = type(self).service.get_domain_refresh_run(runtime_id, self.db_path)
        self.assertEqual(deadline_result["status"], "timeout")
        self.assertEqual(runtime_result["status"], "interrupted")
        self.assertEqual(self.queue.get(str(deadline_row["generic_job_id"]))["status"], "pending")
        self.assertEqual(self.queue.get(str(runtime_row["generic_job_id"]))["status"], "pending")
        self.assertEqual(self._generated_rows(), [])

    def test_explicit_old_database_read_does_not_retarget_current_database_config(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        old_job_id = self._job_id_for(run_id)
        old_before = self._run_row(run_id)
        database_b = self._new_database("b.sqlite3")
        self._set_database_path(database_b)
        self.assertNotEqual(str(self.db_path.resolve()), str(database_b.resolve()))

        observed = type(self).service.get_domain_refresh_run(run_id, self.db_path)

        self.assertEqual(observed["status"], "queued")
        self.assertEqual(type(self).config.DATABASE_PATH, str(database_b))
        self.assertEqual(os.environ["DATABASE_PATH"], str(database_b))
        self.assertEqual(self._run_row(run_id, self.db_path)["generic_job_id"], old_job_id)
        self.assertEqual(self._run_row(run_id, self.db_path)["updated_at"], old_before["updated_at"])
        with self.connection(database_b) as conn:
            tables = {str(row[0]) for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
        self.assertNotIn("domain_refresh_runs", tables)
        self.assertNotIn("domain_refresh_runtime_leases", tables)

    def test_foreign_live_runtime_is_not_reconciled_as_interrupted(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        row = self._run_row(run_id)
        now = time.time()
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                "UPDATE domain_refresh_runs SET runtime_id='foreign-live-runtime' WHERE run_id=?",
                (run_id,),
            )
            conn.execute(
                "INSERT INTO domain_refresh_runtime_leases "
                "(runtime_id,database_path,lease_expires_at,stopped_at,created_at,updated_at) "
                "VALUES ('foreign-live-runtime',?,?,NULL,?,?)",
                (row["database_path"], now + 120.0, now, now),
            )
            conn.commit()

        observed = type(self).service.get_domain_refresh_run(run_id, self.db_path)

        self.assertEqual(observed["status"], "queued")
        self.assertEqual(self._run_row(run_id)["runtime_id"], "foreign-live-runtime")
        self.assertEqual(self.queue.get(str(row["generic_job_id"]))["status"], "pending")
        self.assertEqual(self._generated_rows(), [])

    def test_expired_runtime_requires_explicit_new_submission_and_releases_idle_path(self) -> None:
        first = self._submit()
        first_id = str(first["run_id"])
        first_row = self._run_row(first_id)
        now = time.time()
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                "UPDATE domain_refresh_runtime_leases SET lease_expires_at=? "
                "WHERE runtime_id=? AND database_path=?",
                (now - 1.0, first_row["runtime_id"], first_row["database_path"]),
            )
            conn.commit()

        old_result = type(self).service.get_domain_refresh_run(first_id, self.db_path)
        self.assertEqual(old_result["status"], "interrupted")
        self.assertEqual(type(self).service.runtime_health()["active_path_count"], 0)

        second = self._submit()
        second_id = str(second["run_id"])
        second_row = self._run_row(second_id)
        self.assertNotEqual(second_id, first_id)
        self.assertNotEqual(second_row["runtime_id"], first_row["runtime_id"])
        cancelled = type(self).service.cancel_domain_refresh_run(second_id, self.db_path)
        self.assertEqual(cancelled["status"], "cancelled")
        self.assertEqual(type(self).service.runtime_health()["active_path_count"], 0)
        heartbeat = type(self).service._RUNTIME_THREAD
        self.assertFalse(bool(heartbeat and heartbeat.is_alive()))

    def test_uninitialized_database_is_not_given_job_ddl_or_a_lease(self) -> None:
        empty_path = self.test_root / "empty.sqlite3"
        self._owned_paths.append(empty_path)
        conn = sqlite3.connect(str(empty_path))
        conn.close()
        self._set_database_path(empty_path)

        with self.assertRaises(RuntimeError):
            type(self).service.submit_domain_refresh(empty_path, timeout_seconds=10.0)

        conn = sqlite3.connect(str(empty_path))
        try:
            tables = {str(row[0]) for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
        finally:
            conn.close()
        self.assertEqual(tables, set())
        self.assertEqual(type(self).service.runtime_health()["active_path_count"], 0)

    def test_missing_database_worker_uses_read_write_mode_without_recreation(self) -> None:
        submitted = self._submit()
        run_id = str(submitted["run_id"])
        runner = self._runner_for(run_id)
        moved = self.test_root / "held.sqlite3"
        self.db_path.rename(moved)

        with self.assertRaises(type(self).service.DomainRefreshScopeError):
            runner(None)

        self.assertFalse(self.db_path.exists())
        self.assertTrue(moved.is_file())

    def test_replaced_database_uuid_is_not_written_by_old_heartbeat_or_run(self) -> None:
        service = type(self).service
        original_start = service._start_heartbeat_if_needed
        with patch.object(service, "RUNTIME_HEARTBEAT_SECONDS", 0.01):
            with patch.object(service, "_start_heartbeat_if_needed", return_value=None):
                submitted = self._submit()
            run_id = str(submitted["run_id"])
            runner = self._runner_for(run_id)
            replacement = self._new_database("replacement.sqlite3")
            with self.connection(replacement) as conn:
                replacement_uuid = str(conn.execute(
                    "SELECT db_uuid FROM knowledge_db_metadata WHERE singleton_id=1"
                ).fetchone()[0])
            archived = self.test_root / "old-a.sqlite3"
            self.db_path.rename(archived)
            replacement.rename(self.db_path)

            original_start()
            self.assertTrue(self._wait_until(
                lambda: service.runtime_health()["active_path_count"] == 0,
                timeout=2.0,
            ))
            with self.connection(self.db_path) as conn:
                current_uuid = str(conn.execute(
                    "SELECT db_uuid FROM knowledge_db_metadata WHERE singleton_id=1"
                ).fetchone()[0])
                tables = {str(row[0]) for row in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
            self.assertEqual(current_uuid, replacement_uuid)
            self.assertNotIn("domain_refresh_runs", tables)
            self.assertNotIn("domain_refresh_runtime_leases", tables)
            with self.assertRaises(sqlite3.OperationalError):
                runner(None)
            with self.connection(self.db_path) as conn:
                tables_after = {str(row[0]) for row in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
            self.assertEqual(tables_after, tables)
        self.assertIsNotNone(original_start)

    def test_sqlite_wait_past_lease_cannot_be_revived_by_heartbeat_or_worker_error(self) -> None:
        service = type(self).service
        started_compute = threading.Event()
        release_compute = threading.Event()
        heartbeat_write_attempt = threading.Event()
        self._thread_gates.append(release_compute)
        original_compute = type(self).domain_service.compute_domain_plan
        original_start = service._start_heartbeat_if_needed
        original_connect = service._connect
        outcome: list[Any] = []

        def delayed_failure(_snapshot: Any) -> Any:
            started_compute.set()
            if not release_compute.wait(3.0):
                raise TimeoutError("test did not release the worker after its lease expired")
            raise RuntimeError("synthetic worker failure after runtime lease expiry")

        def observed_connect(path: str, **kwargs: Any) -> Any:
            connection = original_connect(path, **kwargs)
            if threading.current_thread().name == "domain-refresh-runtime-heartbeat":
                return _ObservedConnection(connection, heartbeat_write_attempt)
            return connection

        with patch.object(service, "RUNTIME_HEARTBEAT_SECONDS", 0.01), \
                patch.object(service, "RUNTIME_LEASE_SECONDS", 0.15), \
                patch.object(service, "_start_heartbeat_if_needed", return_value=None), \
                patch.object(type(self).domain_service, "compute_domain_plan", side_effect=delayed_failure):
            submitted = self._submit(timeout_seconds=30.0)
            run_id = str(submitted["run_id"])
            runner = self._runner_for(run_id)

            def invoke() -> None:
                try:
                    outcome.append(runner(None))
                except BaseException as exc:
                    outcome.append(exc)

            worker = threading.Thread(target=invoke, name="domain-refresh-expired-worker")
            self._threads.append(worker)
            worker.start()
            self.assertTrue(started_compute.wait(2.0))
            lock_conn = type(self).database.get_connection(str(self.db_path))
            try:
                lock_conn.execute("BEGIN IMMEDIATE")
                with patch.object(service, "_connect", side_effect=observed_connect):
                    original_start()
                    self.assertTrue(heartbeat_write_attempt.wait(2.0))
                    time.sleep(0.20)
                    lock_conn.commit()
                    self.assertTrue(self._wait_until(
                        lambda: service.runtime_health()["active_path_count"] == 0,
                        timeout=2.0,
                    ))
                    release_compute.set()
                    worker.join(timeout=3.0)
            finally:
                if lock_conn.in_transaction:
                    lock_conn.rollback()
                lock_conn.close()
                release_compute.set()

        self.assertFalse(worker.is_alive())
        self.assertTrue(outcome and isinstance(outcome[0], RuntimeError))
        self.assertEqual(self._run_row(run_id)["status"], "running")
        lease = self._run_row(run_id)
        with self.connection() as conn:
            lease_row = conn.execute(
                "SELECT lease_expires_at,stopped_at FROM domain_refresh_runtime_leases "
                "WHERE runtime_id=? AND database_path=?",
                (lease["runtime_id"], lease["database_path"]),
            ).fetchone()
        self.assertLessEqual(float(lease_row["lease_expires_at"]), time.time())
        self.assertIsNone(lease_row["stopped_at"])
        terminal = type(self).service.get_domain_refresh_run(run_id, self.db_path)
        self.assertEqual(terminal["status"], "interrupted")
        self.assertEqual(self._generated_rows(), [])
        self.assertLessEqual(type(self).service.runtime_health()["error_count"], 69)
        heartbeat = type(self).service._RUNTIME_THREAD
        self.assertFalse(bool(heartbeat and heartbeat.is_alive()))

    def test_claim_gate_wait_rechecks_deadline_before_running_commit(self) -> None:
        service = type(self).service
        base_time = time.time()
        clock = [base_time]
        real_gate = service._RUNTIME_COMMIT_GATE
        attempted_gate = threading.Event()
        gate = _ObservedLock(real_gate, attempted_gate, "domain-refresh-claim-gate")
        outcome: list[Any] = []

        def invoke(runner: Any) -> None:
            try:
                outcome.append(runner(None))
            except BaseException as exc:
                outcome.append(exc)

        with patch.object(service, "_RUNTIME_COMMIT_GATE", gate), \
                patch.object(service, "time", SimpleNamespace(
                    time=lambda: clock[0], monotonic=time.monotonic,
                )):
            submitted = self._submit(timeout_seconds=1.0)
            run_id = str(submitted["run_id"])
            runner = self._runner_for(run_id)
            real_gate.acquire()
            held_by_test = True
            worker = threading.Thread(
                target=invoke, args=(runner,), name="domain-refresh-claim-gate-worker",
            )
            self._threads.append(worker)
            try:
                worker.start()
                self.assertTrue(attempted_gate.wait(2.0))
                clock[0] = base_time + 2.0
                held_by_test = False
                real_gate.release()
                worker.join(timeout=3.0)
            finally:
                if held_by_test:
                    real_gate.release()

            self.assertFalse(worker.is_alive())
            self.assertTrue(outcome and isinstance(
                outcome[0], type(self).run_repo.DomainRefreshRunFenceError,
            ))
            queued = self._run_row(run_id)
            self.assertEqual(queued["status"], "queued")
            self.assertIsNone(queued["started_at"])
            self.assertEqual(self._generated_rows(), [])
            terminal = service.get_domain_refresh_run(run_id, self.db_path)

        self.assertEqual(terminal["status"], "timeout")
        self.assertEqual(self._run_row(run_id)["status"], "timeout")

    def test_final_commit_gate_wait_rechecks_deadline_and_rolls_back_apply(self) -> None:
        service = type(self).service
        base_time = time.time()
        clock = [base_time]
        real_gate = service._RUNTIME_COMMIT_GATE
        attempted_gate = threading.Event()
        gate = _ObservedLock(real_gate, attempted_gate, "domain-refresh-final-gate")
        final_fence_checked = threading.Event()
        release_final_fence = threading.Event()
        self._thread_gates.append(release_final_fence)
        outcome: list[Any] = []
        original_readonly_fence = service._check_final_fence_readonly

        def pause_after_readonly_fence(*args: Any, **kwargs: Any) -> None:
            original_readonly_fence(*args, **kwargs)
            final_fence_checked.set()
            if not release_final_fence.wait(3.0):
                raise TimeoutError("test did not release the final-fence barrier")

        def invoke(runner: Any) -> None:
            try:
                outcome.append(runner(None))
            except BaseException as exc:
                outcome.append(exc)

        with patch.object(service, "_RUNTIME_COMMIT_GATE", gate), \
                patch.object(service, "time", SimpleNamespace(
                    time=lambda: clock[0], monotonic=time.monotonic,
                )), \
                patch.object(service, "_check_final_fence_readonly", side_effect=pause_after_readonly_fence):
            submitted = self._submit(timeout_seconds=1.0)
            run_id = str(submitted["run_id"])
            runner = self._runner_for(run_id)
            worker = threading.Thread(
                target=invoke, args=(runner,), name="domain-refresh-final-gate-worker",
            )
            self._threads.append(worker)
            worker.start()
            self.assertTrue(final_fence_checked.wait(2.0))

            real_gate.acquire()
            held_by_test = True
            try:
                attempted_gate.clear()
                release_final_fence.set()
                self.assertTrue(attempted_gate.wait(2.0))
                clock[0] = base_time + 2.0
                held_by_test = False
                real_gate.release()
                worker.join(timeout=3.0)
            finally:
                if held_by_test:
                    real_gate.release()
                release_final_fence.set()

            self.assertFalse(worker.is_alive())
            self.assertTrue(outcome and isinstance(
                outcome[0], type(self).run_repo.DomainRefreshRunFenceError,
            ))
            self.assertEqual(self._run_row(run_id)["status"], "running")
            self.assertEqual(self._generated_rows(), [])
            terminal = service.get_domain_refresh_run(run_id, self.db_path)

        self.assertEqual(terminal["status"], "timeout")
        self.assertEqual(self._run_row(run_id)["status"], "timeout")
        self.assertEqual(self._generated_rows(), [])

    def test_runtime_path_and_error_diagnostics_stay_within_configured_bound(self) -> None:
        service = type(self).service
        self.assertEqual(service.MAX_RUNTIME_DATABASE_PATHS, 69)
        databases = [self.db_path]
        databases.extend(self._new_database(f"cap-{index}.sqlite3") for index in range(2))
        with patch.object(service, "MAX_RUNTIME_DATABASE_PATHS", 2):
            submitted: list[tuple[Path, str]] = []
            for path in databases[:2]:
                self._set_database_path(path)
                result = self._submit(path)
                submitted.append((path, str(result["run_id"])))
            self._set_database_path(databases[2])
            with self.assertRaises(service.DomainRefreshJobError):
                service.submit_domain_refresh(databases[2], timeout_seconds=10.0)
            self.assertEqual(service.runtime_health()["active_path_count"], 2)

            with service._RUNTIME_LOCK:
                for index in range(3):
                    service._remember_runtime_error_locked(
                        str((self.test_root / f"diagnostic-{index}").resolve()),
                        "bounded synthetic diagnostic",
                    )
            self.assertEqual(service.runtime_health()["error_count"], 2)

            for path, run_id in submitted:
                self._set_database_path(path)
                cancelled = service.cancel_domain_refresh_run(run_id, path)
                self.assertEqual(cancelled["status"], "cancelled")

        self.assertEqual(service.runtime_health()["active_path_count"], 0)

    def test_late_queue_association_cannot_rewrite_a_terminal_run(self) -> None:
        observed_before_attach: list[dict[str, Any]] = []

        def finish_before_queue_returns(runner: Any, **kwargs: Any) -> str:
            job_id = self.queue.register(runner, **kwargs)
            runner(None)
            with self.connection() as conn:
                row = conn.execute(
                    "SELECT status,generic_job_id,updated_at FROM domain_refresh_runs"
                ).fetchone()
            observed_before_attach.append(dict(row))
            return job_id

        with patch.object(type(self).jobs, "start_job", side_effect=finish_before_queue_returns):
            submitted = self._submit()

        run_id = str(submitted["run_id"])
        before = observed_before_attach[0]
        after = self._run_row(run_id)
        self.assertEqual(before["status"], "done")
        self.assertIsNone(before["generic_job_id"])
        self.assertEqual(after["status"], "done")
        self.assertEqual(after["generic_job_id"], before["generic_job_id"])
        self.assertEqual(after["updated_at"], before["updated_at"])

    def test_z_stop_gate_timeout_and_persisted_stop_retry_fence_workers_and_reservation(self) -> None:
        service = type(self).service
        worker_path = self.db_path
        reservation_path = self._new_database("b.sqlite3")
        admitted = self._submit(worker_path)
        admitted_id = str(admitted["run_id"])
        admitted_runner = self._runner_for(admitted_id, worker_path)
        final_fence_checked = threading.Event()
        release_final_fence = threading.Event()
        reservation_entered = threading.Event()
        release_reservation = threading.Event()
        self._thread_gates.extend((release_final_fence, release_reservation))
        real_gate = service._RUNTIME_COMMIT_GATE
        commit_attempted = threading.Event()
        observed_gate = _ObservedLock(
            real_gate, commit_attempted, "domain-refresh-admitted-commit",
        )
        outcomes: dict[str, Any] = {}
        original_connect = service._connect
        original_readonly_fence = service._check_final_fence_readonly
        admitted_thread: threading.Thread | None = None
        reservation_thread: threading.Thread | None = None

        def pause_before_final_apply(*args: Any, **kwargs: Any) -> None:
            original_readonly_fence(*args, **kwargs)
            final_fence_checked.set()
            if not release_final_fence.wait(3.0):
                raise TimeoutError("test did not release the final-fence barrier")

        def run_admitted() -> None:
            try:
                outcomes["admitted"] = admitted_runner(None)
            except BaseException as exc:
                outcomes["admitted"] = exc

        def gate_reservation(path: str, **kwargs: Any) -> Any:
            if (threading.current_thread().name == "domain-refresh-reservation"
                    and Path(path).resolve(strict=False) == reservation_path.resolve(strict=False)):
                reservation_entered.set()
                if not release_reservation.wait(3.0):
                    raise TimeoutError("test did not release submit reservation")
            return original_connect(path, **kwargs)

        def reserve_second_database() -> None:
            try:
                outcomes["reservation"] = service.submit_domain_refresh(
                    reservation_path, timeout_seconds=30.0,
                )
            except BaseException as exc:
                outcomes["reservation"] = exc

        self._set_database_path(reservation_path)
        with patch.object(service, "_connect", side_effect=gate_reservation):
            with patch.object(service, "_RUNTIME_COMMIT_GATE", observed_gate):
                with patch.object(service, "_check_final_fence_readonly",
                                  side_effect=pause_before_final_apply):
                    reservation_thread = threading.Thread(
                        target=reserve_second_database, name="domain-refresh-reservation",
                    )
                    self._threads.append(reservation_thread)
                    reservation_thread.start()
                    self.assertTrue(reservation_entered.wait(2.0))

                    admitted_thread = threading.Thread(
                        target=run_admitted, name="domain-refresh-admitted-commit",
                    )
                    self._threads.append(admitted_thread)
                    admitted_thread.start()
                    self.assertTrue(final_fence_checked.wait(3.0))

                    real_gate.acquire()
                    held_by_test = True
                    try:
                        commit_attempted.clear()
                        release_final_fence.set()
                        self.assertTrue(commit_attempted.wait(3.0))

                        started = time.monotonic()
                        with self.assertRaises(service.DomainRefreshJobError):
                            service.stop_runtime(timeout_seconds=0.10)
                        self.assertLess(time.monotonic() - started, 1.0)
                        self.assertFalse(service.runtime_health()["stopped"])
                    finally:
                        if held_by_test:
                            held_by_test = False
                            real_gate.release()
                        release_final_fence.set()
                        release_reservation.set()

                    admitted_thread.join(timeout=4.0)
                    reservation_thread.join(timeout=4.0)

        self.assertFalse(admitted_thread.is_alive())
        self.assertFalse(reservation_thread.is_alive())
        self.assertEqual(outcomes["admitted"]["status"], "done")
        self.assertIsInstance(outcomes["reservation"], dict)
        queued_id = str(outcomes["reservation"]["run_id"])
        self._run_ids_for(reservation_path).append(queued_id)
        queued_runner = self._runner_for(queued_id, reservation_path)
        queued_row = self._run_row(queued_id, reservation_path)
        queued_job_id = str(queued_row["generic_job_id"])
        self.assertEqual(queued_row["status"], "queued")
        self.assertEqual(len(self._generated_rows(worker_path)), 2)
        self.assertEqual(self._generated_rows(reservation_path), [])

        lock_conn = sqlite3.connect(str(reservation_path), timeout=1.0)
        lock_conn.row_factory = sqlite3.Row
        try:
            lock_conn.execute("BEGIN IMMEDIATE")
            started = time.monotonic()
            with self.assertRaises(service.DomainRefreshJobError):
                service.stop_runtime(timeout_seconds=0.10)
            self.assertLess(time.monotonic() - started, 1.0)
            self.assertTrue(service.runtime_health()["stopped"])
            run_row = lock_conn.execute(
                "SELECT status,started_at,runtime_id FROM domain_refresh_runs WHERE run_id=?",
                (queued_id,),
            ).fetchone()
            lease_row = lock_conn.execute(
                "SELECT stopped_at,lease_expires_at FROM domain_refresh_runtime_leases "
                "WHERE runtime_id=? AND database_path=?",
                (run_row["runtime_id"], queued_row["database_path"]),
            ).fetchone()
            self.assertEqual(run_row["status"], "queued")
            self.assertIsNone(run_row["started_at"])
            self.assertIsNone(lease_row["stopped_at"])
            self.assertGreater(float(lease_row["lease_expires_at"]), time.time())
        finally:
            if lock_conn.in_transaction:
                lock_conn.rollback()
            lock_conn.close()

        queued_outcome: list[Any] = []

        def invoke_queued() -> None:
            try:
                queued_outcome.append(queued_runner(None))
            except BaseException as exc:
                queued_outcome.append(exc)

        queued_worker = threading.Thread(target=invoke_queued, name="domain-refresh-after-stop")
        self._threads.append(queued_worker)
        queued_worker.start()
        queued_worker.join(timeout=2.0)
        self.assertFalse(queued_worker.is_alive(), "post-stop worker did not fail at the local fence")
        self.assertTrue(queued_outcome and isinstance(
            queued_outcome[0], service.DomainRefreshRuntimeStopped,
        ))
        after_local_fence = self._run_row(queued_id, reservation_path)
        self.assertEqual(after_local_fence["status"], "queued")
        self.assertIsNone(after_local_fence["started_at"])
        self.assertEqual(self._generated_rows(reservation_path), [])

        # A generic queue error after local STOPPED is advisory while the
        # durable runtime lease remains live; retrying stop must persist first.
        self.queue.set_view(queued_job_id, status="error", error_code="worker_error")
        self._set_database_path(reservation_path)
        still_live = service.get_domain_refresh_run(queued_id, reservation_path)
        self.assertEqual(still_live["status"], "queued")
        with self.connection(reservation_path) as conn:
            lease = conn.execute(
                "SELECT stopped_at,lease_expires_at FROM domain_refresh_runtime_leases "
                "WHERE runtime_id=? AND database_path=?",
                (queued_row["runtime_id"], queued_row["database_path"]),
            ).fetchone()
        self.assertIsNone(lease["stopped_at"])
        self.assertGreater(float(lease["lease_expires_at"]), time.time())

        stopped = service.stop_runtime(timeout_seconds=3.0)
        self.assertEqual(stopped["status"], "stopped")
        self.assertTrue(service.runtime_health()["stopped"])
        with self.connection(reservation_path) as conn:
            lease = conn.execute(
                "SELECT stopped_at FROM domain_refresh_runtime_leases "
                "WHERE runtime_id=? AND database_path=?",
                (queued_row["runtime_id"], queued_row["database_path"]),
            ).fetchone()
        self.assertIsNotNone(lease["stopped_at"])
        reconciled = service.get_domain_refresh_run(queued_id, reservation_path)
        self.assertEqual(reconciled["status"], "interrupted")
        self.assertEqual(self._generated_rows(reservation_path), [])
        self.assertEqual(type(self).config.DATABASE_PATH, str(reservation_path))
