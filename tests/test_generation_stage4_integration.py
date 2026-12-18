"""Isolated acceptance coverage for persisted generation, save fencing, and cache reuse.

Run explicitly with ``uv run python -m unittest discover -s tests -p test_generation_stage4_integration.py -v``.
The tests use fresh SQLite databases and generated source text only. They do not invoke
provider SDKs, local embedding models, or non-loopback networking.
"""

from __future__ import annotations

import hashlib
import importlib.abc
import ipaddress
import json
import os
import socket
import sqlite3
from contextlib import closing
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path
from unittest import TestCase, mock


_ROOT = Path(__file__).resolve().parents[1]
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

# Set these before importing any application modules. Tests intentionally do not read
# .env or inspect existing provider credentials; this process and child processes use
# blank provider settings and a fresh database path.
_ISOLATION_ENV_KEYS = (
    "OPENAI_API_KEY",
    "OPENAI_COMPATIBLE_API_KEY",
    "OPENAI_BASE_URL",
    "DEEPSEEK_API_KEY",
    "DEEPSEEK_BASE_URL",
    "MOONSHOT_API_KEY",
    "MOONSHOT_BASE_URL",
    "MOONSHOT_RESPONSES_URL",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "MODEL_VAULT_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "GEMINI_API_KEY",
    "COHERE_API_KEY",
    "QWEN_API_KEY",
    "DASHSCOPE_API_KEY",
    "HF_TOKEN",
    "PYTHON_DOTENV_DISABLED",
    "EMBEDDING_PROVIDER",
    "SEMANTIC_ALIGN_ENABLED",
    "CONCEPT_LLM_DISAMBIGUATION",
    "HF_HUB_OFFLINE",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN",
    "TRANSFORMERS_OFFLINE",
    "DATABASE_PATH",
)
_ORIGINAL_ENV = {key: os.environ.get(key) for key in (*_ISOLATION_ENV_KEYS, "TEMP", "TMP")}
_BOOTSTRAP_TEMP = tempfile.TemporaryDirectory(prefix="stage4-bootstrap-")
for _key in _ISOLATION_ENV_KEYS:
    os.environ[_key] = ""
os.environ["TEMP"] = _BOOTSTRAP_TEMP.name
os.environ["TMP"] = _BOOTSTRAP_TEMP.name
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_BOOTSTRAP_TEMP.name) / "unopened-placeholder.db")

_SYNTHETIC_CONTENT = "合成阶段四材料：保存中的图与任务映射必须一起提交。"
_RESULT_PREFIX = "STAGE4_RESULT_JSON="
_FORBIDDEN_MODEL_IMPORTS = {
    "openai",
    "langchain_openai",
    "langchain_deepseek",
    "anthropic",
    "cohere",
    "sentence_transformers",
    "transformers",
    "torch",
    "huggingface_hub",
}
_GUARD_STATE: dict[str, object] = {}


def _is_loopback_host(host: object) -> bool:
    if not isinstance(host, str):
        return False
    candidate = host.strip().strip("[]").split("%", 1)[0].lower()
    if candidate in {"localhost", "localhost.localdomain"}:
        return True
    try:
        return ipaddress.ip_address(candidate).is_loopback
    except ValueError:
        return False


def _install_process_guards() -> None:
    """Block provider/model imports and every non-loopback socket connection."""
    if _GUARD_STATE:
        return

    class _NoModelImports(importlib.abc.MetaPathFinder):
        def find_spec(self, fullname, path=None, target=None):
            if fullname.split(".", 1)[0] in _FORBIDDEN_MODEL_IMPORTS:
                raise ImportError(f"stage4 isolated test blocked model/provider import: {fullname}")
            return None

    original_socket = socket.socket
    original_getaddrinfo = socket.getaddrinfo

    class _LoopbackOnlySocket(original_socket):
        @staticmethod
        def _check(address) -> None:
            host = address[0] if isinstance(address, tuple) and address else address
            if not _is_loopback_host(host):
                raise OSError("stage4 isolated test blocked non-loopback network access")

        def connect(self, address):
            self._check(address)
            return super().connect(address)

        def connect_ex(self, address):
            self._check(address)
            return super().connect_ex(address)

    def guarded_getaddrinfo(host, *args, **kwargs):
        if not _is_loopback_host(host):
            raise OSError("stage4 isolated test blocked non-loopback name resolution")
        return original_getaddrinfo(host, *args, **kwargs)

    finder = _NoModelImports()
    sys.meta_path.insert(0, finder)
    socket.socket = _LoopbackOnlySocket
    socket.getaddrinfo = guarded_getaddrinfo
    _GUARD_STATE.update({
        "finder": finder,
        "socket": original_socket,
        "getaddrinfo": original_getaddrinfo,
    })


def _restore_process_guards() -> None:
    if not _GUARD_STATE:
        return
    finder = _GUARD_STATE.pop("finder")
    try:
        sys.meta_path.remove(finder)
    except ValueError:
        pass
    socket.socket = _GUARD_STATE.pop("socket")
    socket.getaddrinfo = _GUARD_STATE.pop("getaddrinfo")


def _child_env(database_path: Path) -> dict[str, str]:
    """Construct a minimal child environment without inheriting application secrets."""
    env = {
        key: os.environ[key]
        for key in ("PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "PATHEXT")
        if key in os.environ
    }
    env.update({
        "PYTHON_DOTENV_DISABLED": "1",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "PYTHONUTF8": "1",
        "PYTHONIOENCODING": "utf-8",
        "PYTHONPATH": str(_ROOT),
        "DATABASE_PATH": str(database_path),
    })
    for key in (
        "OPENAI_API_KEY", "OPENAI_BASE_URL", "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY",
        "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL", "TAVILY_API_KEY",
        "OPEN_METEO_API_KEY", "MODEL_VAULT_KEY", "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY", "QWEN_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "HF_TOKEN",
        "GEMINI_API_KEY", "COHERE_API_KEY", "DASHSCOPE_API_KEY",
        "DEEPSEEK_BASE_URL", "OPENAI_BASE_URL",
    ):
        env[key] = ""
    return env


def _atomic_marker(path: str, payload: dict) -> None:
    target = Path(path)
    temporary = target.with_name(target.name + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    temporary.replace(target)


def _synthetic_fields(content: str) -> dict:
    quote = content[: min(16, len(content))]
    node = {
        "id": "stage4-node",
        "label": "阶段四隔离节点",
        "note": "仅用于验证持久任务保存路径。",
        "node_type": "concept",
        "evidence": [{"quote": quote}],
    }
    return {
        "graph_mermaid": "",
        "graph_markdown": "# Stage 4 synthetic graph\n\n- 阶段四隔离节点",
        "node_payloads": json.dumps([node], ensure_ascii=False),
        "knowledge_contract": {
            "schema_version": "knowledge-contract/v1",
            "main_question": "合成保存合同是什么？",
            "key_points": [],
            "nodes": [node],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        },
        # Keep the save path away from embedding/model code. This acceptance test is
        # about persistence and recovery, not vector generation.
        "long_text_tier": "L",
        "long_text_chunks": [],
        "chapter_payloads": [],
        "long_text_report": {"tier": "L", "quality_issues": 0},
    }


def _valid_cache_fields(content: str) -> dict:
    """Return a complete, source-grounded short-form artifact for cache tests."""
    quote = content[: min(16, len(content))]
    evidence = [{"quote": quote, "start": 0, "end": len(quote)}]
    node = {
        "id": "stage4-cache-node",
        "label": quote,
        "note": quote,
        "node_type": "concept",
        "evidence": evidence,
        "related_nodes": [],
    }
    contract = {
        "schema_version": "knowledge-contract/v1",
        "main_question": "材料中的逐字证据说明了什么？",
        "key_points": [{
            "id": "kp-stage4-cache",
            "kind": "conclusion",
            "text": quote,
            "importance_reason": "该重点由材料中的逐字摘录支持。",
            "evidence": evidence,
        }],
        "nodes": [node],
        "relations": [],
        "sources": [],
        "quality_issues": [],
        "relation_generation": {"status": "completed"},
    }
    return {
        "graph_mermaid": "",
        "graph_markdown": "# 合成材料证据\n\n" + quote,
        "node_payloads": json.dumps([node], ensure_ascii=False),
        "knowledge_contract": contract,
        "long_text_report": {"tier": "S", "quality_issues": 0},
        "long_text_tier": "S",
        "long_text_chunks": [],
        "chapter_payloads": [],
    }


class _DeterministicGraphStream:
    """Tiny graph-stream boundary that delegates real generation/save nodes."""

    def __init__(self, mode: str, entered_path: str, committed_path: str):
        self.mode = mode
        self.entered_path = entered_path
        self.committed_path = committed_path

    def stream(self, initial: dict, _config: dict):
        from app.graph import nodes
        from app.services.jobs import begin_generation_commit, current_job

        job = current_job()
        job_id = str((job or {}).get("id") or "")
        if self.mode == "precommit_pause":
            _atomic_marker(self.entered_path, {"job_id": job_id, "stage": "before_commit"})
            while True:
                time.sleep(0.05)
        if self.mode == "commit_unknown_pause":
            begin_generation_commit(job)
            _atomic_marker(self.entered_path, {"job_id": job_id, "stage": "commit_started"})
            while True:
                time.sleep(0.05)

        content = str(initial.get("content") or initial.get("user_input") or _SYNTHETIC_CONTENT)
        state = {
            **initial,
            "parsed_content": content,
            "source_name": "stage4-synthetic",
            "input_type": "text",
            "web_search_enabled": False,
        }
        with mock.patch.object(nodes.graph_generation, "generate_graph_fields", return_value=_synthetic_fields(content)):
            fields = nodes.generate_graph_node(state)
        yield {"generate_graph": fields}

        save_state = {**state, **fields}
        if self.mode == "postcommit_crash":
            from app.services import graph_generation

            real_create_graph = graph_generation.repo_create_graph

            def commit_then_crash(*args, **kwargs):
                graph_id = real_create_graph(*args, **kwargs)
                _atomic_marker(self.committed_path, {"job_id": job_id, "graph_id": graph_id})
                os._exit(73)

            with mock.patch.object(graph_generation, "repo_create_graph", side_effect=commit_then_crash):
                saved = nodes.save_graph_node(save_state)
        else:
            saved = nodes.save_graph_node(save_state)
        yield {"save_graph": saved}


def _child_main(arguments: list[str]) -> None:
    """Subprocess entry used only by the two crash/restart integration scenarios."""
    _install_process_guards()
    mode = arguments[0]
    database_path = Path(arguments[1])

    from app.config import config
    from app.memory.database import init_db

    config.DATABASE_PATH = str(database_path)
    config.EMBEDDING_PROVIDER = "ngram"
    config.SEMANTIC_ALIGN_ENABLED = False
    config.CONCEPT_LLM_DISAMBIGUATION = False
    config.DEEPSEEK_API_KEY = ""
    config.MOONSHOT_API_KEY = ""
    config.OPENAI_API_KEY = ""
    config.TAVILY_API_KEY = ""
    config.MODEL_VAULT_KEY = ""
    init_db()

    from app.services import jobs
    from app.web.routers import graphs
    from app.web.schemas import GenerateRequest

    if mode == "retry_race":
        job_id, ready_path, gate_path = arguments[2:5]
        _atomic_marker(ready_path, {"pid": os.getpid(), "ready": True})
        while not Path(gate_path).exists():
            time.sleep(0.01)
        # This scenario measures the cross-process SQLite retry transaction. Do not
        # consume the queued child in either process; both processes must observe the
        # one durable child in its ordinary queued state.
        with mock.patch.object(jobs, "_enqueue", return_value=True):
            retry_id = jobs.retry_job(job_id)
            snapshot = jobs.get_job(retry_id) if retry_id else None
        print(_RESULT_PREFIX + json.dumps({
            "pid": os.getpid(),
            "retry_id": retry_id,
            "snapshot": snapshot,
        }, ensure_ascii=False), flush=True)
        return

    if mode.startswith("launch_"):
        crash_mode = mode.removeprefix("launch_")
        entered_path, committed_path = arguments[2], arguments[3]
        graph_mode = {
            "precommit": "precommit_pause",
            "commit_unknown": "commit_unknown_pause",
            "postcommit": "postcommit_crash",
        }[crash_mode]
        fake_graph = _DeterministicGraphStream(graph_mode, entered_path, committed_path)
        with mock.patch.object(graphs, "get_graph_runner", return_value=fake_graph):
            payload = GenerateRequest(content=_SYNTHETIC_CONTENT, auto_link=False).model_dump(mode="json")
            jobs.start_persisted_job(
                "graph_generation", payload, payload_version=1,
                title="stage4 synthetic", timeout_seconds=300.0,
            )
            while True:
                time.sleep(1.0)

    job_id = arguments[2]
    snapshot = jobs.get_job(job_id)
    retry_id = None
    retry_snapshot = None
    if mode == "recover_precommit":
        fake_graph = _DeterministicGraphStream("save", "", "")
        with mock.patch.object(graphs, "get_graph_runner", return_value=fake_graph):
            retry_id = jobs.retry_job(job_id)
            if retry_id:
                retry_snapshot = _wait_for_job_child(jobs, retry_id)
    else:
        retry_id = jobs.retry_job(job_id)

    connection = sqlite3.connect(database_path)
    try:
        graph_count = int(connection.execute("SELECT COUNT(*) FROM knowledge_graphs").fetchone()[0])
        mapping_rows = connection.execute(
            "SELECT job_id, graph_id FROM generation_job_graphs ORDER BY job_id"
        ).fetchall()
    finally:
        connection.close()
    print(_RESULT_PREFIX + json.dumps({
        "snapshot": snapshot,
        "retry_id": retry_id,
        "retry_snapshot": retry_snapshot,
        "graph_count": graph_count,
        "mappings": [list(row) for row in mapping_rows],
    }, ensure_ascii=False), flush=True)


def _wait_for_job_child(jobs_module, job_id: str, timeout: float = 12.0) -> dict | None:
    deadline = time.monotonic() + timeout
    snapshot = jobs_module.get_job(job_id)
    while snapshot and snapshot.get("status") in {"queued", "pending", "running"}:
        if time.monotonic() >= deadline:
            return snapshot
        time.sleep(0.01)
        snapshot = jobs_module.get_job(job_id)
    return snapshot


class GenerationStage4IntegrationTests(TestCase):
    _CONFIG_FIELDS = (
        "DATABASE_PATH", "EMBEDDING_PROVIDER", "SEMANTIC_ALIGN_ENABLED",
        "CONCEPT_LLM_DISAMBIGUATION", "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY",
        "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "TAVILY_API_KEY",
        "OPEN_METEO_API_KEY", "MODEL_VAULT_KEY", "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY", "GEMINI_API_KEY", "COHERE_API_KEY", "QWEN_API_KEY",
        "DASHSCOPE_API_KEY",
    )

    @classmethod
    def setUpClass(cls):
        _install_process_guards()
        loaded = _FORBIDDEN_MODEL_IMPORTS.intersection(
            module.split(".", 1)[0] for module in sys.modules
        )
        if loaded:
            raise AssertionError(f"model/provider modules loaded before test isolation: {sorted(loaded)}")

        from app.config import config

        cls._config_snapshot = {
            key: (key in vars(config), getattr(config, key, None))
            for key in cls._CONFIG_FIELDS
        }
        config.DATABASE_PATH = str(Path(_BOOTSTRAP_TEMP.name) / "unopened-placeholder.db")
        for key in cls._CONFIG_FIELDS:
            if key.endswith("_API_KEY") or key in {"MODEL_VAULT_KEY"}:
                if hasattr(config, key):
                    setattr(config, key, "")
        config.EMBEDDING_PROVIDER = "ngram"
        config.SEMANTIC_ALIGN_ENABLED = False
        config.CONCEPT_LLM_DISAMBIGUATION = False
        cls._config = config
        cls._placeholder_temp = _BOOTSTRAP_TEMP

    @classmethod
    def tearDownClass(cls):
        try:
            cls._wait_for_parent_worker_queue_idle()
        except Exception:
            cls._placeholder_temp._finalizer.detach()
            raise
        for key, (had_value, value) in cls._config_snapshot.items():
            if had_value:
                setattr(cls._config, key, value)
            else:
                vars(cls._config).pop(key, None)
        cls._placeholder_temp.cleanup()
        _restore_process_guards()
        for key, value in _ORIGINAL_ENV.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="stage4-db-")
        self.db_path = Path(self.temporary.name) / "isolated.db"
        self._old_database_path = self._config.DATABASE_PATH
        from app.services import jobs

        with jobs._runner_factories_lock:
            self._runner_factories_before = dict(jobs._runner_factories)
        self._config.DATABASE_PATH = str(self.db_path)
        from app.memory.database import init_db

        init_db()

    @staticmethod
    def _wait_for_parent_worker_queue_idle(timeout: float = 15.0) -> None:
        from app.services import jobs

        work_queue = jobs._QUEUE
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            with work_queue.mutex:
                unfinished = work_queue.unfinished_tasks
            if unfinished == 0:
                return
            time.sleep(0.01)
        raise AssertionError(
            f"parent worker queue did not drain within {timeout}s "
            f"(unfinished_tasks={work_queue.unfinished_tasks})"
        )

    def tearDown(self):
        try:
            self._wait_for_parent_worker_queue_idle()
        except Exception:
            self.temporary._finalizer.detach()
            raise
        self._config.DATABASE_PATH = self._old_database_path
        from app.services import jobs

        with jobs._runner_factories_lock:
            jobs._runner_factories.clear()
            jobs._runner_factories.update(self._runner_factories_before)
        self.temporary.cleanup()

    def _assert_valid_cache_fixture(self, content: str) -> dict:
        from app.services.graph_generation import _revalidate_cache_result
        from app.services.knowledge_contract import validate_knowledge_contract

        fields = _valid_cache_fields(content)
        _normalized, issues = validate_knowledge_contract(fields["knowledge_contract"], content)
        self.assertEqual(issues, [], f"cache fixture contract issues: {issues}")
        validated, reason = _revalidate_cache_result(
            fields, content, None, require_embeddings=False,
        )
        self.assertIsNotNone(validated, reason)
        return fields

    def _spawn_child(self, mode: str, database_path: Path, *arguments: str) -> subprocess.Popen:
        return subprocess.Popen(
            [sys.executable, str(Path(__file__).resolve()), "--stage4-child", mode,
             str(database_path), *arguments],
            cwd=str(_ROOT),
            env=_child_env(database_path),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
        )

    def _wait_marker(self, process: subprocess.Popen, marker_path: Path, timeout: float = 12.0) -> dict:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if marker_path.exists():
                return json.loads(marker_path.read_text(encoding="utf-8"))
            if process.poll() is not None:
                stdout, stderr = process.communicate(timeout=2)
                self.fail(
                    f"child exited before marker (code={process.returncode}); "
                    f"stdout={stdout[-2000:]!r}; stderr={stderr[-4000:]!r}"
                )
            time.sleep(0.02)
        self.fail(f"child did not produce marker {marker_path.name} within {timeout}s")

    def _finish_child(self, process: subprocess.Popen, *, expected: int | None = 0) -> tuple[str, str]:
        try:
            stdout, stderr = process.communicate(timeout=15)
        except subprocess.TimeoutExpired:
            process.terminate()
            try:
                stdout, stderr = process.communicate(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                stdout, stderr = process.communicate(timeout=5)
            self.fail(f"child process exceeded deadline; stdout={stdout[-2000:]!r}; stderr={stderr[-4000:]!r}")
        if expected is not None:
            self.assertEqual(process.returncode, expected, f"stdout={stdout[-2000:]!r}; stderr={stderr[-4000:]!r}")
        return stdout, stderr

    def _terminate_child(self, process: subprocess.Popen) -> None:
        if process.poll() is None:
            process.terminate()
        try:
            process.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate(timeout=5)

    @staticmethod
    def _child_json(stdout: str) -> dict:
        rows = [line[len(_RESULT_PREFIX):] for line in stdout.splitlines() if line.startswith(_RESULT_PREFIX)]
        if not rows:
            raise AssertionError(f"child omitted result marker; stdout={stdout[-2000:]!r}")
        return json.loads(rows[-1])

    def _expire_lease(self, job_id: str) -> None:
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            connection.execute(
                "UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?",
                (time.time() - 1.0, job_id),
            )

    def _db_counts(self) -> tuple[int, int]:
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            graph_count = int(connection.execute("SELECT COUNT(*) FROM knowledge_graphs").fetchone()[0])
            mapping_count = int(connection.execute("SELECT COUNT(*) FROM generation_job_graphs").fetchone()[0])
        return graph_count, mapping_count

    def test_restart_marks_precommit_interrupted_and_only_explicit_retry_saves_once(self):
        entered = Path(self.temporary.name) / "precommit-entered.json"
        committed = Path(self.temporary.name) / "precommit-committed.json"
        process = self._spawn_child("launch_precommit", self.db_path, str(entered), str(committed))
        try:
            first = self._wait_marker(process, entered)
            self.assertEqual(first["stage"], "before_commit")
        finally:
            self._terminate_child(process)

        job_id = first["job_id"]
        self._expire_lease(job_id)
        self.assertEqual(self._db_counts(), (0, 0))

        stdout, _stderr = self._finish_child(
            self._spawn_child("recover_precommit", self.db_path, job_id), expected=0,
        )
        recovered = self._child_json(stdout)
        self.assertEqual(recovered["snapshot"]["status"], "interrupted")
        self.assertTrue(recovered["snapshot"]["retryable"])
        self.assertIsNotNone(recovered["retry_id"])
        self.assertEqual(recovered["retry_snapshot"]["status"], "done")
        self.assertEqual(recovered["retry_snapshot"]["attempt"], 2)
        self.assertEqual(recovered["retry_snapshot"]["retry_of"], job_id)
        self.assertEqual(recovered["graph_count"], 1)
        self.assertEqual(len(recovered["mappings"]), 1)
        self.assertEqual(recovered["mappings"][0][0], recovered["retry_id"])
        self.assertEqual(self._db_counts(), (1, 1))

    def test_postcommit_process_crash_returns_mapped_graph_and_refuses_duplicate_retry(self):
        entered = Path(self.temporary.name) / "postcommit-entered.json"
        committed = Path(self.temporary.name) / "postcommit-committed.json"
        process = self._spawn_child("launch_postcommit", self.db_path, str(entered), str(committed))
        stdout = stderr = ""
        try:
            mapping = self._wait_marker(process, committed)
            stdout, stderr = self._finish_child(process, expected=73)
        finally:
            self._terminate_child(process)

        self.assertTrue(mapping["job_id"])
        self.assertTrue(mapping["graph_id"])
        self.assertEqual(self._db_counts(), (1, 1))
        self._expire_lease(mapping["job_id"])
        recovered_out, _ = self._finish_child(
            self._spawn_child("inspect", self.db_path, mapping["job_id"]), expected=0,
        )
        recovered = self._child_json(recovered_out)
        self.assertEqual(recovered["snapshot"]["status"], "error")
        self.assertEqual(recovered["snapshot"]["error_code"], "core_facts_unverified")
        self.assertEqual(recovered["snapshot"]["persisted_graph_id"], mapping["graph_id"])
        self.assertEqual(recovered["snapshot"]["result"]["id"], mapping["graph_id"])
        self.assertFalse(recovered["snapshot"]["core_saved"])
        self.assertFalse(recovered["snapshot"]["resumable"])
        self.assertFalse(recovered["snapshot"]["result"]["core_saved"])
        self.assertFalse(recovered["snapshot"]["result"]["resumable"])
        self.assertFalse(recovered["snapshot"]["retryable"])
        self.assertFalse(recovered["snapshot"]["result"]["retryable"])
        self.assertIsNone(recovered["retry_id"])
        self.assertEqual(recovered["graph_count"], 1)
        self.assertEqual(recovered["mappings"], [[mapping["job_id"], mapping["graph_id"]]])
        self.assertEqual(self._db_counts(), (1, 1))

    def test_commit_started_without_mapping_is_uncertain_and_cannot_retry(self):
        entered = Path(self.temporary.name) / "commit-unknown-entered.json"
        committed = Path(self.temporary.name) / "commit-unknown-committed.json"
        process = self._spawn_child("launch_commit_unknown", self.db_path, str(entered), str(committed))
        try:
            first = self._wait_marker(process, entered)
            self.assertEqual(first["stage"], "commit_started")
        finally:
            self._terminate_child(process)

        job_id = first["job_id"]
        self._expire_lease(job_id)
        stdout, _stderr = self._finish_child(
            self._spawn_child("inspect", self.db_path, job_id), expected=0,
        )
        recovered = self._child_json(stdout)
        self.assertEqual(recovered["snapshot"]["status"], "error")
        self.assertEqual(recovered["snapshot"]["error_code"], "commit_uncertain")
        self.assertFalse(recovered["snapshot"]["retryable"])
        self.assertIsNone(recovered["snapshot"]["result"])
        self.assertIsNone(recovered["retry_id"])
        self.assertEqual(recovered["graph_count"], 0)
        self.assertEqual(recovered["mappings"], [])
        self.assertEqual(self._db_counts(), (0, 0))

    def _create_claimed_job(self) -> tuple[str, str, str]:
        from app.memory.repos import generation_job_repo
        from app.services import jobs

        job_id = "g" + uuid.uuid4().hex[:11]
        owner_token = uuid.uuid4().hex
        runtime_id = jobs._runtime_id
        generation_job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=1,
            payload={"content": _SYNTHETIC_CONTENT},
            title="stage4 synthetic",
            timeout_seconds=300.0,
            attempt=1,
            retry_of=None,
            runtime_id=runtime_id,
            path=str(self.db_path),
        )
        claimed = generation_job_repo.claim_job(
            job_id,
            attempt=1,
            owner_token=owner_token,
            runtime_id=runtime_id,
            path=str(self.db_path),
        )
        self.assertIsNotNone(claimed)
        return job_id, owner_token, runtime_id

    def test_graph_mapping_trigger_failure_rolls_back_graph_and_job_pointer_together(self):
        from app.memory import repository
        from app.memory.repos import generation_job_repo
        from app.services.jobs import begin_generation_commit, job_context

        job_id, owner_token, runtime_id = self._create_claimed_job()
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            connection.execute(
                """CREATE TRIGGER fail_stage4_graph_mapping
                   BEFORE INSERT ON generation_job_graphs
                   BEGIN SELECT RAISE(ABORT, 'synthetic mapping insert failure'); END"""
            )
        job = {
            "id": job_id,
            "status": "running",
            "attempt": 1,
            "timeout_seconds": 300.0,
            "commit_started": False,
            "_persisted": True,
            "_owner_token": owner_token,
            "_runtime_id": runtime_id,
            "_database_path": str(self.db_path),
        }
        with job_context(job):
            begin_generation_commit(job)
            with self.assertRaises(sqlite3.IntegrityError):
                repository.create_graph(
                    title="synthetic rollback",
                    graph_type="markdown",
                    markdown_outline="# synthetic",
                    raw_content=_SYNTHETIC_CONTENT,
                )
        self.assertEqual(self._db_counts(), (0, 0))
        stored = generation_job_repo.get_job(
            job_id, runtime_id=runtime_id, path=str(self.db_path),
        )
        self.assertTrue(stored["commit_started"])
        self.assertIsNone(stored["persisted_graph_id"])

    def test_concurrent_retry_has_one_child_and_stale_owner_cannot_update_or_save(self):
        from app.memory import repository
        from app.memory.repos import generation_job_repo
        from app.services import jobs
        from app.services.jobs import job_context, register_runner_factory

        job_id, owner_token, runtime_id = self._create_claimed_job()
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            connection.execute(
                "UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?",
                (time.time() - 1.0, job_id),
            )
        interrupted = jobs.get_job(job_id)
        self.assertEqual(interrupted["status"], "interrupted")
        self.assertTrue(interrupted["retryable"])

        register_runner_factory(
            "graph_generation", 1,
            lambda _payload: (lambda _job: {"ok": True}),
        )
        barrier = threading.Barrier(3)
        retry_ids: list[str | None] = []
        failures: list[BaseException] = []

        def retry_at_same_boundary() -> None:
            try:
                barrier.wait(timeout=3)
                retry_ids.append(jobs.retry_job(job_id))
            except BaseException as exc:
                failures.append(exc)

        threads = [threading.Thread(target=retry_at_same_boundary) for _ in range(2)]
        for thread in threads:
            thread.start()
        barrier.wait(timeout=3)
        for thread in threads:
            thread.join(timeout=5)
        self.assertFalse(failures)
        self.assertTrue(all(not thread.is_alive() for thread in threads))
        self.assertEqual(len(retry_ids), 2)
        self.assertIsNotNone(retry_ids[0])
        self.assertEqual(retry_ids[0], retry_ids[1])
        child_id = str(retry_ids[0])
        child = self._wait_for_job(jobs, child_id)
        self.assertEqual(child["status"], "done")
        self.assertEqual(child["retry_of"], job_id)
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            child_count = int(connection.execute(
                "SELECT COUNT(*) FROM generation_jobs WHERE retry_of = ?", (job_id,),
            ).fetchone()[0])
        self.assertEqual(child_count, 1)

        self.assertFalse(generation_job_repo.update_progress(
            job_id,
            attempt=1,
            owner_token=owner_token,
            runtime_id=runtime_id,
            fields={"stage": "stale overwrite", "progress": 99},
            lease_seconds=60,
            path=str(self.db_path),
        ))
        self.assertFalse(generation_job_repo.finish_job(
            job_id,
            attempt=1,
            owner_token=owner_token,
            runtime_id=runtime_id,
            status="done",
            stage="stale completion",
            result={"id": "forbidden"},
            error=None,
            error_code=None,
            retryable=False,
            elapsed_ms=1,
            total_tokens=0,
            trace=[],
            path=str(self.db_path),
        ))
        stale_job = {
            "id": job_id,
            "status": "running",
            "attempt": 1,
            "timeout_seconds": 300.0,
            "_persisted": True,
            "_owner_token": owner_token,
            "_runtime_id": runtime_id,
            "_database_path": str(self.db_path),
        }
        with job_context(stale_job):
            with self.assertRaises(RuntimeError):
                repository.create_graph(
                    title="stale owner must be fenced",
                    graph_type="markdown",
                    markdown_outline="# stale",
                    raw_content=_SYNTHETIC_CONTENT,
                )
        self.assertEqual(self._db_counts(), (0, 0))

        other_database = Path(self.temporary.name) / "other.db"
        self._config.DATABASE_PATH = str(other_database)
        from app.memory.database import init_db

        init_db()
        self.assertIsNone(jobs.get_job(job_id))
        self.assertIsNone(jobs.get_job(child_id))
        self.assertIsNone(jobs.retry_job(job_id))
        self._config.DATABASE_PATH = str(self.db_path)
        self.assertIsNotNone(jobs.get_job(child_id))

    def test_independent_processes_retry_same_parent_once_and_leave_child_queued(self):
        from app.services import jobs

        job_id, _owner_token, _runtime_id = self._create_claimed_job()
        self._expire_lease(job_id)
        interrupted = jobs.get_job(job_id)
        self.assertEqual(interrupted["status"], "interrupted")
        self.assertTrue(interrupted["retryable"])

        gate = Path(self.temporary.name) / "retry-race-release.json"
        ready_paths = [
            Path(self.temporary.name) / f"retry-race-{index}-ready.json"
            for index in (1, 2)
        ]
        processes = [
            self._spawn_child("retry_race", self.db_path, job_id, str(ready), str(gate))
            for ready in ready_paths
        ]
        try:
            ready = [
                self._wait_marker(process, marker)
                for process, marker in zip(processes, ready_paths)
            ]
            self.assertEqual(len({item["pid"] for item in ready}), 2)
            _atomic_marker(str(gate), {"released": True})
            outputs = [self._finish_child(process, expected=0)[0] for process in processes]
        finally:
            for process in processes:
                self._terminate_child(process)

        results = [self._child_json(stdout) for stdout in outputs]
        retry_ids = [row["retry_id"] for row in results]
        self.assertTrue(retry_ids[0])
        self.assertEqual(retry_ids[0], retry_ids[1])
        for row in results:
            self.assertEqual(row["snapshot"]["id"], retry_ids[0])
            self.assertEqual(row["snapshot"]["status"], "queued")
            self.assertEqual(row["snapshot"]["retry_of"], job_id)
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            children = connection.execute(
                "SELECT job_id, status FROM generation_jobs WHERE retry_of = ?",
                (job_id,),
            ).fetchall()
        self.assertEqual(children, [(retry_ids[0], "queued")])

    @staticmethod
    def _wait_for_job(jobs_module, job_id: str, timeout: float = 8.0) -> dict:
        deadline = time.monotonic() + timeout
        snapshot = jobs_module.get_job(job_id)
        while snapshot and snapshot.get("status") in {"queued", "pending", "running"}:
            if time.monotonic() >= deadline:
                raise AssertionError(f"job did not finish before deadline: {snapshot}")
            time.sleep(0.01)
            snapshot = jobs_module.get_job(job_id)
        if snapshot is None:
            raise AssertionError("job disappeared before terminal state")
        return snapshot

    def test_legacy_memory_ask_cancellation_and_deadline_remain_terminal(self):
        from app.services import jobs
        from app.services.jobs import ensure_job_active, start_job

        started = threading.Event()

        def wait_until_cancelled(job):
            started.set()
            while True:
                ensure_job_active(job)
                time.sleep(0.005)

        cancelled_id = start_job(wait_until_cancelled, title="ASK cancellation parity", timeout_seconds=5)
        self.assertTrue(started.wait(timeout=2))
        jobs.cancel_job(cancelled_id)
        cancelled = self._wait_for_job(jobs, cancelled_id)
        self.assertEqual(cancelled["status"], "cancelled")
        self.assertIsNone(cancelled["result"])

        def wait_until_deadline(job):
            while True:
                ensure_job_active(job)
                time.sleep(0.005)

        timeout_id = start_job(wait_until_deadline, title="ASK timeout parity", timeout_seconds=0.04)
        timed_out = self._wait_for_job(jobs, timeout_id)
        self.assertEqual(timed_out["status"], "timeout")
        self.assertIsNone(timed_out["result"])

    @staticmethod
    def _stub_model(model_name: str):
        class _Model:
            def generation_cache_identity(self):
                return {
                    "provider": "stage4-test-stub",
                    "model": model_name,
                    "endpoint": "https://stage4.invalid",
                    "options": {"temperature": 0},
                }

        return _Model()

    @staticmethod
    def _relation_result() -> dict:
        return {
            "relations": [],
            "endpoint_nodes": [],
            "claims_extracted": 0,
            "claims_mapped": 0,
            "claims_skipped": 0,
            "quality_issues": [],
            "claim_audit": [],
        }

    def _source_version(self, canonical_key: str, content: str) -> tuple[str, str]:
        from app.memory.repos import source_repo

        source = source_repo.get_or_create_source(
            canonical_key=canonical_key,
            title="Stage 4 synthetic source",
            source_type="SYNTHETIC_TEST",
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
        return source["id"], version["id"]

    def test_generation_cache_binds_model_and_exact_source_version(self):
        from app.services import graph_generation
        from app.services.graph_generation import generate_graph_fields

        content_one = "材料版本一的合成证据用于缓存绑定。"
        content_two = "材料版本二的修订证据必须独立生成。"
        source_id, version_one = self._source_version("stage4:cache-source", content_one)
        _same_source_id, version_two = self._source_version("stage4:cache-source", content_two)
        self.assertEqual(source_id, _same_source_id)
        self._assert_valid_cache_fixture(content_one)
        self._assert_valid_cache_fixture(content_two)

        generated_texts = []

        def generate_for_text(text, *_args, **_kwargs):
            generated_texts.append(text)
            return _valid_cache_fields(text)

        with (
            mock.patch.object(graph_generation, "_generate_single_shot", new=generate_for_text),
            mock.patch.object(graph_generation, "generate_source_first_relations", return_value=self._relation_result()),
        ):
            first = generate_graph_fields(
                content_one, llm=self._stub_model("stub-v1"),
                source_id=source_id, source_version_id=version_one,
            )
            same = generate_graph_fields(
                content_one, llm=self._stub_model("stub-v1"),
                source_id=source_id, source_version_id=version_one,
            )
            different_model = generate_graph_fields(
                content_one, llm=self._stub_model("stub-v2"),
                source_id=source_id, source_version_id=version_one,
            )
            different_version = generate_graph_fields(
                content_two, llm=self._stub_model("stub-v1"),
                source_id=source_id, source_version_id=version_two,
            )

        self.assertEqual(first["generation_cache"]["status"], "miss", first["generation_cache"])
        self.assertEqual(same["generation_cache"]["status"], "hit")
        self.assertEqual(different_model["generation_cache"]["status"], "miss")
        self.assertEqual(different_version["generation_cache"]["status"], "miss")
        self.assertEqual(len(generated_texts), 3)

    def test_real_langgraph_state_preserves_cache_diagnostic_in_persisted_result(self):
        from langchain_core.messages import AIMessage

        from app.graph import builder, nodes
        from app.services import graph_generation
        from app.services import jobs
        from app.web import dependencies
        from app.web.routers import graphs
        from app.web.schemas import GenerateRequest

        source_path = Path(self.temporary.name) / "langgraph-source.txt"
        source_path.write_text(_SYNTHETIC_CONTENT, encoding="utf-8")
        quote = _SYNTHETIC_CONTENT[:16]
        evidence = [{"quote": quote, "start": 0, "end": len(quote)}]
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "该合成材料说明什么保存规则？",
            "key_points": [{
                "id": "kp-stage4",
                "kind": "method",
                "text": "图和任务映射应共同保存。",
                "importance_reason": "这是材料直接说明的事务边界。",
                "evidence": evidence,
            }],
            "nodes": [{
                "id": "stage4-node",
                "label": "原子映射",
                "note": "图实体和持久任务映射需要一起提交。",
                "node_type": "concept",
                "evidence": evidence,
                "related_nodes": [],
            }],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        }
        fence = chr(96) * 3
        generated_text = "\n".join((
            "【Markdown大纲】:",
            "# 阶段四合成图",
            "- 原子映射",
            "【节点数据】:",
            fence + "json",
            json.dumps(contract["nodes"], ensure_ascii=False),
            fence,
            "【知识合同】:",
            fence + "json",
            json.dumps(contract, ensure_ascii=False),
            fence,
        ))

        class StubLLM:
            def __init__(self):
                self.invoke_count = 0

            def generation_cache_identity(self):
                return {
                    "provider": "stage4-test-stub",
                    "model": "langgraph-state-test-v1",
                    "endpoint": "https://stage4.invalid/v1",
                    "options": {"temperature": 0},
                }

            def invoke(self, _messages):
                self.invoke_count += 1
                return AIMessage(content=generated_text)

        model = StubLLM()
        real_generate_fields = graph_generation.generate_graph_fields

        def generate_with_stub(content, **kwargs):
            return real_generate_fields(content, llm=model, **kwargs)

        # Build the actual compiled LangGraph without a checkpointer. The router's
        # dependency singleton remains untouched, so no SQLite connection can stay
        # bound to a database path changed by another isolated test.
        compiled_graph = builder.build_graph(checkpointer=None)
        dependency_graph_before = dependencies._graph
        payload = GenerateRequest(
            content=source_path.read_text(encoding="utf-8"),
            web_search_enabled=False,
            auto_link=False,
        ).model_dump(mode="json")

        with (
            mock.patch.object(graphs, "get_graph_runner", return_value=compiled_graph),
            mock.patch.object(graph_generation, "generate_graph_fields", side_effect=generate_with_stub),
            mock.patch.object(
                graph_generation, "generate_source_first_relations",
                return_value=self._relation_result(),
            ),
            mock.patch.object(
                nodes, "invoke_structured",
                return_value={"summary": "阶段四隔离摘要", "key_points": ["原子映射"]},
            ),
        ):
            job_id = jobs.start_persisted_job(
                "graph_generation", payload, payload_version=1,
                # Keep the claim pass above its 45s reserve. The test itself
                # still enforces a 20s wall-clock timeout.
                title="stage4 real LangGraph state", timeout_seconds=90.0,
            )
            snapshot = self._wait_for_job(jobs, job_id, timeout=20.0)

        self.assertIs(dependencies._graph, dependency_graph_before)
        self.assertEqual(snapshot["status"], "done", snapshot.get("error"))
        result = snapshot["result"]
        self.assertTrue(result["id"])
        self.assertEqual(result["generation_cache"], {"status": "miss"})
        self.assertEqual(model.invoke_count, 1)
        with closing(sqlite3.connect(self.db_path)) as connection, connection:
            mapping = connection.execute(
                "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
                (job_id,),
            ).fetchone()
            job_pointer = connection.execute(
                "SELECT persisted_graph_id FROM generation_jobs WHERE job_id = ?",
                (job_id,),
            ).fetchone()
            raw = connection.execute(
                "SELECT raw_content FROM knowledge_graphs WHERE id = ?", (result["id"],)
            ).fetchone()
        self.assertEqual(raw[0], _SYNTHETIC_CONTENT)
        self.assertEqual(mapping[0], result["id"])
        self.assertEqual(job_pointer[0], result["id"])

    def test_cached_evidence_is_revalidated_before_reuse_and_cache_is_db_scoped(self):
        from app.services import generation_cache, graph_generation
        from app.services.graph_generation import generate_graph_fields

        content = "固定来源中的逐字证据必须重新验证后才能复用。"
        model = self._stub_model("stub-cache-integrity")
        self._assert_valid_cache_fixture(content)
        calls = 0

        def generate_for_text(text, *_args, **_kwargs):
            nonlocal calls
            calls += 1
            return _valid_cache_fields(text)

        with (
            mock.patch.object(graph_generation, "_generate_single_shot", new=generate_for_text),
            mock.patch.object(graph_generation, "generate_source_first_relations", return_value=self._relation_result()),
        ):
            first = generate_graph_fields(content, llm=model)
            self.assertEqual(first["generation_cache"]["status"], "miss", first["generation_cache"])
            with closing(sqlite3.connect(self.db_path)) as connection, connection:
                row = connection.execute(
                    "SELECT cache_key, payload_json FROM generation_cache"
                ).fetchone()
            self.assertIsNotNone(row)
            envelope = json.loads(row[1])
            envelope["result"]["knowledge_contract"]["nodes"][0]["evidence"] = [
                {"quote": "这句证据不在固定来源正文中。"}
            ]
            payload_json = json.dumps(
                envelope, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False,
            )
            payload_sha = hashlib.sha256(payload_json.encode("utf-8")).hexdigest()
            with closing(sqlite3.connect(self.db_path)) as connection, connection:
                connection.execute(
                    "UPDATE generation_cache SET payload_json = ?, payload_sha256 = ?, payload_bytes = ? WHERE cache_key = ?",
                    (payload_json, payload_sha, len(payload_json.encode("utf-8")), row[0]),
                )

            regenerated = generate_graph_fields(content, llm=model)
            self.assertEqual(regenerated["generation_cache"]["status"], "miss", regenerated["generation_cache"])
            self.assertEqual(calls, 2)
            self.assertEqual(
                regenerated["knowledge_contract"]["nodes"][0]["evidence"][0]["quote"],
                content[:16],
            )

            other_db = Path(self.temporary.name) / "cache-isolated.db"
            self._config.DATABASE_PATH = str(other_db)
            from app.memory.database import init_db

            init_db()
            isolated = generate_graph_fields(content, llm=model)
            self.assertEqual(isolated["generation_cache"]["status"], "miss", isolated["generation_cache"])
            self.assertEqual(calls, 3)

            self._config.DATABASE_PATH = str(self.db_path)
            returned = generate_graph_fields(content, llm=model)
            self.assertEqual(returned["generation_cache"]["status"], "hit", returned["generation_cache"])
            self.assertEqual(calls, 3)


def _child_main_entry() -> None:
    if len(sys.argv) < 3 or sys.argv[1] != "--stage4-child":
        raise SystemExit("usage: test_generation_stage4_integration.py --stage4-child MODE DB_PATH ...")
    _child_main(sys.argv[2:])


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--stage4-child":
        _child_main_entry()
    else:
        import unittest

        unittest.main()
