"""Cross-process proof of persisted Stage 4 post-save resume.

Run this file only through a guarded isolated runner. Child processes use a
private SQLite database and synthetic generated content; provider/model
imports and non-loopback network access are blocked before application imports.
"""

from __future__ import annotations

import hashlib
import importlib.abc
import json
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import traceback
import unittest
import uuid
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path


_REPO_ROOT = Path(__file__).resolve().parents[1]
_KEY_NAMES = (
    "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_BASE_URL",
    "DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "MOONSHOT_API_KEY",
    "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL", "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY", "GEMINI_API_KEY", "COHERE_API_KEY", "QWEN_API_KEY",
    "DASHSCOPE_API_KEY", "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
    "MODEL_VAULT_KEY", "HF_TOKEN",
)
_FORBIDDEN_IMPORTS = {
    "openai", "langchain_openai", "langchain_deepseek", "anthropic", "cohere",
    "sentence_transformers", "transformers", "torch", "huggingface_hub",
}
_GUARD_COUNTS = {"nonloopback_socket": 0, "nonloopback_dns": 0, "blocked_import": 0}
_GUARD_STATE: dict[str, object] = {}


def _is_loopback(host: object) -> bool:
    if not isinstance(host, str):
        return False
    value = host.strip().strip("[]").split("%", 1)[0].lower()
    if value in {"localhost", "localhost.localdomain"}:
        return True
    try:
        import ipaddress

        return ipaddress.ip_address(value).is_loopback
    except ValueError:
        return False


def _install_guards() -> None:
    if _GUARD_STATE:
        return

    class _NoProviderOrModelImports(importlib.abc.MetaPathFinder):
        def find_spec(self, fullname, path=None, target=None):
            if fullname.split(".", 1)[0] in _FORBIDDEN_IMPORTS:
                _GUARD_COUNTS["blocked_import"] += 1
                raise ImportError(f"stage4 restart acceptance blocked import: {fullname}")
            return None

    originals = {
        "connect": socket.socket.connect,
        "connect_ex": socket.socket.connect_ex,
        "getaddrinfo": socket.getaddrinfo,
    }

    def guarded_connect(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _is_loopback(host):
            _GUARD_COUNTS["nonloopback_socket"] += 1
            raise OSError("stage4 restart acceptance blocked non-loopback socket")
        return originals["connect"](sock, address)

    def guarded_connect_ex(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _is_loopback(host):
            _GUARD_COUNTS["nonloopback_socket"] += 1
            raise OSError("stage4 restart acceptance blocked non-loopback socket")
        return originals["connect_ex"](sock, address)

    def guarded_dns(host, *args, **kwargs):
        if not _is_loopback(host):
            _GUARD_COUNTS["nonloopback_dns"] += 1
            raise OSError("stage4 restart acceptance blocked non-loopback DNS")
        return originals["getaddrinfo"](host, *args, **kwargs)

    finder = _NoProviderOrModelImports()
    sys.meta_path.insert(0, finder)
    socket.socket.connect = guarded_connect
    socket.socket.connect_ex = guarded_connect_ex
    socket.getaddrinfo = guarded_dns
    _GUARD_STATE.update({"finder": finder, **originals})


def _restore_guards() -> None:
    finder = _GUARD_STATE.pop("finder", None)
    if finder is not None:
        try:
            sys.meta_path.remove(finder)
        except ValueError:
            pass
    for method in ("connect", "connect_ex", "getaddrinfo"):
        if method in _GUARD_STATE:
            original = _GUARD_STATE.pop(method)
            if method == "getaddrinfo":
                socket.getaddrinfo = original
            elif method == "connect":
                socket.socket.connect = original
            else:
                socket.socket.connect_ex = original


# This module installs its own guard in addition to the outer retained runner.
_install_guards()


def _safe_child_environment(db_path: Path, runtime_dir: Path) -> dict[str, str]:
    env = {
        key: os.environ[key]
        for key in ("PATH", "SYSTEMROOT", "WINDIR", "PATHEXT")
        if key in os.environ
    }
    env.update({
        "PYTHONPATH": str(_REPO_ROOT),
        "PYTHON_DOTENV_DISABLED": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONUTF8": "1",
        "PYTHONIOENCODING": "utf-8",
        "DATABASE_PATH": str(db_path),
        "TEMP": str(runtime_dir),
        "TMP": str(runtime_dir),
        "EMBEDDING_PROVIDER": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "SINGLE_LLM_CHUNK_LIMIT": "1",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
    })
    env.update({key: "" for key in _KEY_NAMES})
    return env


def _write_json(path: Path, payload: dict) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(
        json.dumps(payload, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    os.replace(temporary, path)


def _digest_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _json_sql_value(value):
    if isinstance(value, bytes):
        return {"binary_sha256": hashlib.sha256(value).hexdigest(), "length": len(value)}
    if value is None or type(value) in (str, int, float, bool):
        return value
    return str(value)


def _query_rows(db_path: Path, sql: str, params: tuple = ()) -> list[dict]:
    connection = sqlite3.connect(str(db_path), timeout=10.0)
    connection.row_factory = sqlite3.Row
    try:
        return [
            {key: _json_sql_value(row[key]) for key in row.keys()}
            for row in connection.execute(sql, params).fetchall()
        ]
    finally:
        connection.close()


def _effect_snapshot(db_path: Path, graph_id: str) -> dict:
    return {
        "alignment_rows": _query_rows(
            db_path,
            "SELECT * FROM generation_alignment_mentions WHERE graph_id = ? ORDER BY node_id, concept_id",
            (graph_id,),
        ),
        "memory_rows": _query_rows(
            db_path,
            "SELECT * FROM memory_snapshots WHERE graph_id = ? ORDER BY id",
            (graph_id,),
        ),
        "quiz_rows": _query_rows(
            db_path,
            "SELECT * FROM quiz_questions WHERE graph_id = ? ORDER BY id",
            (graph_id,),
        ),
        "review_rows": _query_rows(
            db_path,
            "SELECT * FROM review_progress WHERE graph_id = ? ORDER BY id",
            (graph_id,),
        ),
        "history_rows": _query_rows(
            db_path,
            """SELECT * FROM review_history WHERE review_progress_id IN
               (SELECT id FROM review_progress WHERE graph_id = ?) ORDER BY id""",
            (graph_id,),
        ),
    }


def _configure_child(db_path: Path):
    from app.config import config

    config.DATABASE_PATH = str(db_path)
    config.EMBEDDING_PROVIDER = "ngram"
    config.SEMANTIC_ALIGN_ENABLED = False
    config.CONCEPT_LLM_DISAMBIGUATION = False
    config.SINGLE_LLM_CHUNK_LIMIT = 1
    for key in _KEY_NAMES:
        if hasattr(config, key):
            setattr(config, key, "")

    from app.memory.database import init_db

    init_db()
    return config


def _wait_terminal(jobs, job_id: str, timeout: float = 60.0) -> dict:
    deadline = time.monotonic() + timeout
    while True:
        snapshot = jobs.get_job(job_id)
        if snapshot is None:
            raise AssertionError("persisted job disappeared")
        if snapshot.get("status") not in {"queued", "pending", "running"}:
            return snapshot
        if time.monotonic() >= deadline:
            raise TimeoutError(f"persisted job did not reach terminal state: {snapshot.get('status')}")
        time.sleep(0.025)


def _wait_queue_idle(jobs, timeout: float = 20.0) -> None:
    work_queue = jobs._QUEUE
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        with work_queue.mutex:
            unfinished = work_queue.unfinished_tasks
        if unfinished == 0:
            return
        time.sleep(0.02)
    raise TimeoutError("persisted generation worker queue did not drain")


def _close_graph_checkpointer(dependencies) -> None:
    graph = getattr(dependencies, "_graph", None)
    checkpointer = getattr(graph, "checkpointer", None) if graph is not None else None
    connection = getattr(checkpointer, "conn", None) if checkpointer is not None else None
    if connection is not None:
        connection.close()
    if graph is not None:
        dependencies._graph = None


class _SyntheticToolLLM:
    def __init__(self, calls: dict[str, int]):
        self.calls = calls

    def bind_tools(self, _tools):
        return self

    def invoke(self, _messages):
        from langchain_core.messages import AIMessage

        self.calls["agent_invoke"] += 1
        return AIMessage(content="Synthetic process-restart acceptance result.")


def _synthetic_generated_fields(content: str, run_tag: str) -> dict:
    node = {
        "id": "stage4-restart-node",
        "label": f"Synthetic restart concept {run_tag}",
        "note": f"Synthetic isolated evidence for {run_tag}.",
        "node_type": "concept",
        "order_index": 0,
        "evidence": [{"quote": content[:24]}],
    }
    return {
        "graph_mermaid": "graph TD\n    A[Stage4 process restart]",
        "graph_markdown": f"# Stage 4 restart {run_tag}\n\n{content[:180]}",
        "node_payloads": json.dumps([node], ensure_ascii=False),
        "knowledge_contract": {
            "schema_version": "knowledge-contract/v1",
            "main_question": "隔离重启验收实际保存了什么？",
            "key_points": [],
            "nodes": [node],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        },
        "long_text_tier": "S",
        "long_text_chunks": [],
        "chapter_payloads": [],
        "long_text_report": {"tier": "S", "quality_issues": 0},
    }


def _child_initial(db_path: Path, runtime_dir: Path, result_path: Path, run_tag: str) -> dict:
    if not db_path.is_absolute() or not runtime_dir.is_absolute() or not result_path.is_absolute():
        raise ValueError("child paths must be absolute")
    if not runtime_dir.is_dir() or not result_path.parent.is_dir():
        raise ValueError("child runtime and evidence directories must already exist")
    os.environ["DATABASE_PATH"] = str(db_path)
    os.environ["TEMP"] = str(runtime_dir)
    os.environ["TMP"] = str(runtime_dir)
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    for key in _KEY_NAMES:
        os.environ[key] = ""

    loaded = _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
    if loaded:
        raise AssertionError(f"provider/model module imported before process guard: {sorted(loaded)}")

    _configure_child(db_path)
    from app.graph import agent
    from app.memory.database import get_connection
    from app.memory.repos.generation_phase_repo import list_phases, verify_core_manifest
    from app.services import graph_generation, jobs
    from app.web.routers import graphs
    from app.web.schemas import GenerateRequest
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    trigger_name = "stage4_restart_fail_quiz_receipt"
    connection = get_connection(str(db_path))
    try:
        connection.execute(f"DROP TRIGGER IF EXISTS {trigger_name}")
        connection.execute(
            f"""CREATE TRIGGER {trigger_name}
                BEFORE UPDATE OF status ON generation_job_phases
                WHEN OLD.phase_key = 'quiz' AND NEW.status = 'done'
                BEGIN SELECT RAISE(ABORT, 'stage4 restart acceptance blocks quiz receipt'); END"""
        )
        connection.commit()
    finally:
        connection.close()

    content = (
        f"Synthetic cross-process recovery evidence {run_tag}. "
        "The original core is saved once; the next process resumes only unfinished durable phases."
    )
    model_calls = {"generate_fields": 0, "agent_invoke": 0}

    def generate_fields(_content: str, **_kwargs):
        model_calls["generate_fields"] += 1
        return _synthetic_generated_fields(_content, run_tag)

    graph_generation.generate_graph_fields = generate_fields
    agent.get_llm = lambda *_args, **_kwargs: _SyntheticToolLLM(model_calls)
    request = GenerateRequest(
        content=content,
        auto_link=False,
        web_search_enabled=False,
        learning_goal="stage4 isolated restart acceptance",
    )
    api = FastAPI()
    api.include_router(graphs.router)
    with TestClient(api) as client:
        response = client.post("/graphs/generate/async", json=request.model_dump(mode="json"))
        if response.status_code != 200:
            raise AssertionError(f"initial generation POST returned HTTP {response.status_code}")
        job_id = str(response.json()["data"]["id"])
        snapshot = _wait_terminal(jobs, job_id)
    if snapshot.get("status") != "error" or not snapshot.get("core_saved"):
        raise AssertionError("initial process did not stop after a durable core and injected quiz receipt failure")
    graph_id = str(snapshot.get("persisted_graph_id") or "")
    if not graph_id:
        raise AssertionError("initial process did not retain the mapped graph ID")
    verified = verify_core_manifest(job_id, path=str(db_path))
    manifest = verified["manifest"]
    if manifest.get("root_graph_id") != graph_id:
        raise AssertionError("verified core manifest root differs from the persisted mapping")
    phase_rows = list_phases(job_id, str(db_path))
    phase_statuses = {
        row["phase_key"]: row["status"]
        for row in phase_rows
        if row["graph_id"] == graph_id
    }
    if phase_statuses != {"alignment": "done", "memory": "done", "quiz": "failed"}:
        raise AssertionError(f"unexpected first-process receipt state: {phase_statuses}")
    if _query_rows(db_path, "SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,)):
        raise AssertionError("quiz side effects escaped the failed receipt transaction")
    if _query_rows(db_path, "SELECT id FROM review_progress WHERE graph_id = ?", (graph_id,)):
        raise AssertionError("review side effects escaped the failed receipt transaction")
    if model_calls["generate_fields"] != 1 or model_calls["agent_invoke"] < 1:
        raise AssertionError(f"initial real factory did not exercise only its synthetic model boundaries: {model_calls}")
    _wait_queue_idle(jobs)
    from app.web import dependencies

    _close_graph_checkpointer(dependencies)
    return {
        "process": "initial",
        "job_status": snapshot["status"],
        "job_id": job_id,
        "graph_id": graph_id,
        "attempt": snapshot.get("attempt"),
        "attempt_mode": snapshot.get("attempt_mode"),
        "core_saved": snapshot.get("core_saved"),
        "core_manifest_sha256": verified["manifest_sha256"],
        "manifest_graph_ids": [item["id"] for item in manifest["graphs"]],
        "chapter_graph_count": len(manifest["chapter_graph_ids"]),
        "phase_statuses": phase_statuses,
        "model_boundary_calls": model_calls,
        "effects": _effect_snapshot(db_path, graph_id),
        "guard_counts": dict(_GUARD_COUNTS),
        "forbidden_modules_loaded": sorted(
            _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        ),
    }


def _child_resume(
    db_path: Path,
    runtime_dir: Path,
    result_path: Path,
    job_id: str,
    graph_id: str,
    expected_manifest_sha256: str,
) -> dict:
    if not db_path.is_absolute() or not runtime_dir.is_absolute() or not result_path.is_absolute():
        raise ValueError("child paths must be absolute")
    if not runtime_dir.is_dir() or not result_path.parent.is_dir():
        raise ValueError("child runtime and evidence directories must already exist")
    os.environ["DATABASE_PATH"] = str(db_path)
    os.environ["TEMP"] = str(runtime_dir)
    os.environ["TMP"] = str(runtime_dir)
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    for key in _KEY_NAMES:
        os.environ[key] = ""

    loaded = _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
    if loaded:
        raise AssertionError(f"provider/model module imported before process guard: {sorted(loaded)}")
    _configure_child(db_path)
    from app.graph import agent
    from app.memory.repos.generation_phase_repo import list_phases, verify_core_manifest
    from app.services import graph_generation, jobs
    from app.web.routers import graphs
    from app.web.schemas import ResumeRequest
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    if ("graph_generation", 1) not in jobs._resume_factories:
        raise AssertionError("new process did not register the real post-save resume factory")
    if job_id in jobs._jobs:
        raise AssertionError("fresh process unexpectedly contains prior in-memory task state")
    initial_snapshot = jobs.get_job(job_id)
    if (
        not initial_snapshot
        or initial_snapshot.get("status") != "error"
        or not initial_snapshot.get("core_saved")
        or initial_snapshot.get("persisted_graph_id") != graph_id
    ):
        raise AssertionError("new process could not read the durable failed job and complete core")
    if initial_snapshot.get("attempt") != 1:
        raise AssertionError("new process observed an unexpected pre-resume attempt number")

    model_calls = {"generate_fields": 0, "agent_get_llm": 0}

    def forbidden_generation(*_args, **_kwargs):
        model_calls["generate_fields"] += 1
        raise AssertionError("post-save resume re-entered graph generation")

    def forbidden_model_getter(*_args, **_kwargs):
        model_calls["agent_get_llm"] += 1
        raise AssertionError("post-save resume requested a generation model")

    graph_generation.generate_graph_fields = forbidden_generation
    agent.get_llm = forbidden_model_getter
    api = FastAPI()
    api.include_router(graphs.router)
    with TestClient(api) as client:
        resume_payload = ResumeRequest(
            graph_id=graph_id, request_id=f"restart-{uuid.uuid4().hex[:16]}",
        ).model_dump(mode="json")
        response = client.post(f"/jobs/{job_id}/resume", json=resume_payload)
        if response.status_code != 200 or not response.json().get("data"):
            raise AssertionError(
                f"real resume POST did not enqueue the verified post-save attempt: HTTP {response.status_code}"
            )
        final = _wait_terminal(jobs, job_id)
    if final.get("status") != "done" or final.get("attempt") != 2:
        raise AssertionError(f"new process did not finish post-save attempt 2: {final.get('status')}")
    if final.get("persisted_graph_id") != graph_id:
        raise AssertionError("resume changed the immutable root graph ID")
    if model_calls != {"generate_fields": 0, "agent_get_llm": 0}:
        raise AssertionError(f"post-save resume called a generation boundary: {model_calls}")

    verified = verify_core_manifest(job_id, path=str(db_path))
    manifest = verified["manifest"]
    if verified["manifest_sha256"] != expected_manifest_sha256:
        raise AssertionError("core manifest changed across the process boundary")
    if manifest.get("root_graph_id") != graph_id:
        raise AssertionError("resumed core manifest no longer identifies the original root")
    phase_rows = list_phases(job_id, str(db_path))
    phase_statuses = {
        row["phase_key"]: row["status"]
        for row in phase_rows
        if row["graph_id"] == graph_id
    }
    if phase_statuses != {"alignment": "done", "memory": "done", "quiz": "done"}:
        raise AssertionError(f"unexpected resumed receipt state: {phase_statuses}")
    attempts = _query_rows(
        db_path,
        "SELECT attempt, mode, request_id FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
        (job_id,),
    )
    effects = _effect_snapshot(db_path, graph_id)
    if len(effects["quiz_rows"]) != 1 or len(effects["review_rows"]) != 1:
        raise AssertionError("resume did not create exactly one quiz and review card")
    if effects["review_rows"][0].get("quiz_id") != effects["quiz_rows"][0].get("id"):
        raise AssertionError("review card does not refer to the unique generated quiz")
    _wait_queue_idle(jobs)
    from app.web import dependencies

    _close_graph_checkpointer(dependencies)
    return {
        "process": "resume",
        "job_status": final["status"],
        "job_id": job_id,
        "graph_id": graph_id,
        "attempt": final.get("attempt"),
        "attempt_mode": final.get("attempt_mode"),
        "core_manifest_sha256": verified["manifest_sha256"],
        "manifest_graph_ids": [item["id"] for item in manifest["graphs"]],
        "chapter_graph_count": len(manifest["chapter_graph_ids"]),
        "phase_statuses": phase_statuses,
        "attempt_rows": attempts,
        "model_boundary_calls": model_calls,
        "effects": effects,
        "guard_counts": dict(_GUARD_COUNTS),
        "forbidden_modules_loaded": sorted(
            _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        ),
    }


class GenerationStage4RestartAcceptanceTests(unittest.TestCase):
    """One full initial-process exit followed by an actual fresh-process resume."""

    @classmethod
    def setUpClass(cls):
        loaded = _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        if loaded:
            raise AssertionError(f"provider/model imports preceded isolated test setup: {sorted(loaded)}")

    @classmethod
    def tearDownClass(cls):
        _restore_guards()

    def setUp(self):
        configured_root = os.environ.get("STAGE4_ACCEPTANCE_ROOT")
        if configured_root:
            parent_root = Path(configured_root).resolve()
            if not parent_root.is_dir():
                raise AssertionError("runner-provided evidence root must already exist")
            self.case_root = parent_root / "cross-process-resume"
            self.case_root.mkdir()
            self._temporary_case_root = None
        else:
            self._temporary_case_root = tempfile.TemporaryDirectory(prefix="stage4-cross-process-resume-")
            self.case_root = Path(self._temporary_case_root.name).resolve()
        self.runtime = tempfile.TemporaryDirectory(prefix="runtime-", dir=str(self.case_root))
        self.runtime_root = Path(self.runtime.name).resolve()
        self.logs = self.case_root / "child-logs"
        self.logs.mkdir()
        self.db_path = self.runtime_root / "isolated-generation.sqlite3"
        self.preserved = False

    def tearDown(self):
        if self.preserved:
            self.runtime._finalizer.detach()
            if self._temporary_case_root is not None:
                self._temporary_case_root._finalizer.detach()
        else:
            try:
                self.runtime.cleanup()
            except Exception as exc:
                self.preserved = True
                self.runtime._finalizer.detach()
                if self._temporary_case_root is not None:
                    self._temporary_case_root._finalizer.detach()
                raise AssertionError(
                    f"owned runtime cleanup raised; artifacts retained under {self.case_root}"
                ) from exc
            if self.runtime_root.exists():
                self.preserved = True
                self.runtime._finalizer.detach()
                if self._temporary_case_root is not None:
                    self._temporary_case_root._finalizer.detach()
                raise AssertionError(
                    f"owned runtime directory remains after cleanup: {self.runtime_root}"
                )
            if self._temporary_case_root is not None:
                # Keep compact child logs/reports for standalone runs; the
                # exclusively owned runtime directory was removed above.
                self._temporary_case_root._finalizer.detach()

    def _run_child(self, mode: str, *args: str, runtime_name: str) -> dict:
        runtime_dir = self.runtime_root / runtime_name
        runtime_dir.mkdir()
        result_path = self.case_root / f"{runtime_name}-result.json"
        stdout_path = self.logs / f"{runtime_name}-stdout.bin"
        stderr_path = self.logs / f"{runtime_name}-stderr.bin"
        env = _safe_child_environment(self.db_path, runtime_dir)
        command = [sys.executable, "-B", str(Path(__file__).resolve()), mode,
                   str(self.db_path), str(runtime_dir), str(result_path), *args]
        started = time.monotonic()
        try:
            completed = subprocess.run(
                command,
                cwd=str(_REPO_ROOT),
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=75.0,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            stdout = exc.stdout or b""
            stderr = exc.stderr or b""
            stdout_path.write_bytes(stdout if isinstance(stdout, bytes) else stdout.encode("utf-8", "replace"))
            stderr_path.write_bytes(stderr if isinstance(stderr, bytes) else stderr.encode("utf-8", "replace"))
            self.preserved = True
            raise AssertionError(f"{mode} child exceeded 75 seconds; output retained under {self.case_root}") from exc
        stdout_path.write_bytes(completed.stdout)
        stderr_path.write_bytes(completed.stderr)
        if completed.returncode != 0 or not result_path.is_file():
            self.preserved = True
            raise AssertionError(
                f"{mode} child failed with exit {completed.returncode}; "
                f"stdout={stdout_path}; stderr={stderr_path}; result={result_path}"
            )
        result = json.loads(result_path.read_text(encoding="utf-8"))
        if result.get("status") != "completed":
            self.preserved = True
            raise AssertionError(f"{mode} child result was not completed: {result.get('exception')}")
        result["exit_code"] = completed.returncode
        result["elapsed_ms_parent"] = int((time.monotonic() - started) * 1000)
        result["stdout_sha256"] = _digest_file(stdout_path)
        result["stderr_sha256"] = _digest_file(stderr_path)
        return result

    def test_real_core_saved_in_one_process_resumes_through_factory_in_fresh_process(self):
        try:
            run_tag = uuid.uuid4().hex[:12]
            initial = self._run_child(
                "--child-initial",
                run_tag,
                runtime_name="process-a",
            )
            self.assertEqual(initial["status"], "completed")
            self.assertEqual(initial["exit_code"], 0)
            self.assertEqual(initial["job_status"], "error")
            job_id = initial["job_id"]
            graph_id = initial["graph_id"]
            self.assertTrue(initial["core_saved"])
            self.assertEqual(initial["attempt"], 1)
            self.assertEqual(initial["attempt_mode"], "generate")
            self.assertEqual(initial["manifest_graph_ids"], [graph_id])
            self.assertEqual(initial["chapter_graph_count"], 0)
            self.assertEqual(initial["phase_statuses"], {
                "alignment": "done", "memory": "done", "quiz": "failed",
            })
            self.assertEqual(len(initial["effects"]["quiz_rows"]), 0)
            self.assertEqual(len(initial["effects"]["review_rows"]), 0)
            self.assertGreaterEqual(initial["model_boundary_calls"]["agent_invoke"], 1)
            self.assertEqual(initial["model_boundary_calls"]["generate_fields"], 1)

            # Confirm the first process has actually exited while the durable
            # job, mapping, core fact, and unfinished receipt remain in SQLite.
            with closing(sqlite3.connect(str(self.db_path), timeout=10.0)) as connection:
                job = connection.execute(
                    "SELECT status, attempt, persisted_graph_id, save_completed FROM generation_jobs WHERE job_id = ?",
                    (job_id,),
                ).fetchone()
                mapping = connection.execute(
                    "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job_id,),
                ).fetchone()
                core_fact = connection.execute(
                    "SELECT manifest_sha256 FROM generation_job_core_facts WHERE job_id = ?", (job_id,),
                ).fetchone()
                phases = connection.execute(
                    "SELECT phase_key, status FROM generation_job_phases WHERE job_id = ? AND graph_id = ? ORDER BY phase_key",
                    (job_id, graph_id),
                ).fetchall()
                trigger = connection.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name = ?",
                    ("stage4_restart_fail_quiz_receipt",),
                ).fetchone()
            self.assertEqual(job, ("error", 1, graph_id, 1))
            self.assertEqual(mapping, (graph_id,))
            self.assertIsNotNone(core_fact)
            self.assertEqual(core_fact[0], initial["core_manifest_sha256"])
            self.assertEqual(
                {phase: status for phase, status in phases},
                {"alignment": "done", "memory": "done", "quiz": "failed"},
            )
            self.assertIsNotNone(trigger, "initial process must stop only at the injected quiz receipt failure")
            with closing(sqlite3.connect(str(self.db_path), timeout=10.0)) as connection:
                connection.execute("DROP TRIGGER stage4_restart_fail_quiz_receipt")
                connection.commit()

            resumed = self._run_child(
                "--child-resume",
                job_id,
                graph_id,
                initial["core_manifest_sha256"],
                runtime_name="process-b",
            )
            self.assertEqual(resumed["status"], "completed")
            self.assertEqual(resumed["exit_code"], 0)
            self.assertEqual(resumed["job_status"], "done")
            self.assertEqual(resumed["job_id"], job_id)
            self.assertEqual(resumed["graph_id"], graph_id)
            self.assertEqual(resumed["attempt"], 2)
            self.assertEqual(resumed["attempt_mode"], "post_save")
            self.assertEqual(resumed["manifest_graph_ids"], initial["manifest_graph_ids"])
            self.assertEqual(resumed["chapter_graph_count"], initial["chapter_graph_count"])
            self.assertEqual(resumed["core_manifest_sha256"], initial["core_manifest_sha256"])
            self.assertEqual(resumed["phase_statuses"], {
                "alignment": "done", "memory": "done", "quiz": "done",
            })
            self.assertEqual(resumed["model_boundary_calls"], {
                "generate_fields": 0, "agent_get_llm": 0,
            })
            self.assertEqual(
                resumed["effects"]["alignment_rows"], initial["effects"]["alignment_rows"],
                "fresh-process replay must not duplicate or mutate completed alignment rows",
            )
            self.assertEqual(
                resumed["effects"]["memory_rows"], initial["effects"]["memory_rows"],
                "fresh-process replay must not duplicate or mutate completed memory snapshots",
            )
            self.assertEqual(len(resumed["effects"]["quiz_rows"]), 1)
            self.assertEqual(len(resumed["effects"]["review_rows"]), 1)
            self.assertEqual(len(resumed["effects"]["history_rows"]), 0)
            self.assertEqual(
                [(row["attempt"], row["mode"]) for row in resumed["attempt_rows"]],
                [(1, "generate"), (2, "post_save")],
            )
            for process_result in (initial, resumed):
                self.assertEqual(process_result["guard_counts"], {
                    "nonloopback_socket": 0, "nonloopback_dns": 0, "blocked_import": 0,
                })
                self.assertEqual(process_result["forbidden_modules_loaded"], [])
            self.assertEqual(_GUARD_COUNTS, {
                "nonloopback_socket": 0, "nonloopback_dns": 0, "blocked_import": 0,
            })
            summary = {
                "schema": "stage4-cross-process-resume/v1",
                "status": "assertions_passed_pending_teardown",
                "job_id": job_id,
                "graph_id": graph_id,
                "chapter_graph_count": resumed["chapter_graph_count"],
                "initial_process": initial,
                "resume_process": resumed,
                "guards": dict(_GUARD_COUNTS),
            }
            _write_json(self.case_root / "case-result.json", summary)
            print(json.dumps({
                "cross_process_resume": "assertions_passed_pending_teardown",
                "job_id": job_id,
                "graph_id": graph_id,
                "initial_stdout_sha256": initial["stdout_sha256"],
                "resume_stdout_sha256": resumed["stdout_sha256"],
            }, ensure_ascii=False, sort_keys=True), flush=True)
        except BaseException:
            self.preserved = True
            raise


def _dispatch_child_mode() -> int:
    if len(sys.argv) < 2 or sys.argv[1] not in {"--child-initial", "--child-resume"}:
        return 2
    mode = sys.argv[1]
    payload: dict = {"mode": mode, "status": "failed"}
    try:
        if mode == "--child-initial" and len(sys.argv) == 6:
            payload.update(_child_initial(
                Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]), sys.argv[5],
            ))
        elif mode == "--child-resume" and len(sys.argv) == 8:
            payload.update(_child_resume(
                Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]),
                sys.argv[5], sys.argv[6], sys.argv[7],
            ))
        else:
            raise ValueError("invalid cross-process child arguments")
        payload["status"] = "completed"
    except BaseException as exc:
        payload["status"] = "failed"
        payload["exception"] = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    finally:
        payload["finished_at_utc"] = datetime.now(timezone.utc).isoformat()
        payload["guard_counts"] = dict(_GUARD_COUNTS)
        payload["forbidden_modules_loaded"] = sorted(
            _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        )
        if len(sys.argv) > 4:
            report_path = Path(sys.argv[4])
            if report_path.is_absolute() and report_path.parent.is_dir():
                _write_json(report_path, payload)
    return 0 if payload["status"] == "completed" else 1


if __name__ == "__main__":
    raise SystemExit(_dispatch_child_mode())
