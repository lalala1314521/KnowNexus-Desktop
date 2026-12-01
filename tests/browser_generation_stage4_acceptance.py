"""Synthetic, loopback-only browser fixture for persisted generation UI contracts.

This server never submits text to the generation service. It creates one
synthetic source and graph in a fresh temporary database, then short-circuits
generation/job mutations with an in-memory task registry. The React UI still
uses its real task recovery, graph inspection, resume, and metrics rendering.

Start with a new direct child of the system TEMP directory and a fresh loopback
port. The fixture prints its exact PID and a loopback shutdown URL. After the
browser agent has captured evidence, stop that server and invoke --cleanup with
a second new TEMP evidence root. Cleanup archives the JSON/log/guard evidence,
then removes only the stopped, explicitly owned runtime root.
"""

from __future__ import annotations

import argparse
import asyncio
import builtins
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import importlib.abc
import ipaddress
import json
import os
from pathlib import Path
import re
import shutil
import socket
import sys
import tempfile
import threading
import uuid


ROOT_PREFIX = "codex-browser-generation-stage4-"
EVIDENCE_PREFIX = "codex-browser-generation-stage4-evidence-"
OWNER_FILE = ".browser-generation-stage4-owner.json"
EVIDENCE_OWNER_FILE = ".browser-generation-stage4-evidence-owner.json"
DATABASE_NAME = "synthetic-generation-stage4.sqlite3"
EVENT_LOG_NAME = "request-log.jsonl"
GUARD_SNAPSHOT_NAME = "guard-snapshot.json"
RUN_RECORD_NAME = "run-record.json"
TASK_STORAGE_KEY = "kq-material-generation-task-v1"
BACKGROUND_STORAGE_KEY = "kq-material-generation-background-jobs-v1"
FIXTURE_VERSION = 1

BLANK_KEY_NAMES = (
    # Keys currently supported by app/config.py.
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    # Common provider / hub keys are blanked as defense in depth.
    "OPENAI_API_KEY",
    "OPENAI_COMPATIBLE_API_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "GEMINI_API_KEY",
    "COHERE_API_KEY",
    "QWEN_API_KEY",
    "DASHSCOPE_API_KEY",
    "GROQ_API_KEY",
    "MISTRAL_API_KEY",
    "ZHIPUAI_API_KEY",
    "SILICONFLOW_API_KEY",
    "OPENROUTER_API_KEY",
    "HF_TOKEN",
    "HUGGINGFACE_HUB_TOKEN",
)

BLANK_BASE_URL_NAMES = (
    "OPENAI_BASE_URL",
    "OPENAI_API_BASE",
    "OPENAI_COMPATIBLE_BASE_URL",
    "OPENAI_COMPATIBLE_API_BASE",
    "OPENAI_COMPATIBLE_API_BASE_URL",
    "DEEPSEEK_BASE_URL",
    "DEEPSEEK_API_BASE",
    "MOONSHOT_BASE_URL",
    "MOONSHOT_RESPONSES_URL",
    "COHERE_BASE_URL",
    "COHERE_API_BASE",
    "QWEN_BASE_URL",
    "DASHSCOPE_BASE_URL",
    "DASHSCOPE_API_BASE",
    "ANTHROPIC_BASE_URL",
    "GOOGLE_API_BASE",
    "TAVILY_BASE_URL",
    "OPEN_METEO_BASE_URL",
    "MODEL_VAULT_BASE_URL",
    "AZURE_OPENAI_ENDPOINT",
)

BLOCKED_IMPORT_ROOTS = (
    "anthropic",
    "cohere",
    "dashscope",
    "groq",
    "google.generativeai",
    "google.genai",
    "huggingface_hub",
    "langchain_anthropic",
    "langchain_cohere",
    "langchain_deepseek",
    "langchain_google_genai",
    "langchain_openai",
    "langchain_qwen",
    "mistralai",
    "openai",
    "qwen",
    "qwen_agent",
    "sentence_transformers",
    "siliconflow",
    "tavily",
    "torch",
    "transformers",
    "zhipuai",
)

RESUME_FAULTS = {"success", "lost_503", "timeout", "bad_json", "conflict"}
RESUME_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


class FixtureIsolationError(RuntimeError):
    """Raised when a requested fixture action would leave its owned boundary."""


def _is_link_or_reparse_point(path: Path) -> bool:
    if path.is_symlink():
        return True
    is_junction = getattr(path, "is_junction", None)
    if callable(is_junction) and is_junction():
        return True
    try:
        attributes = getattr(path.lstat(), "st_file_attributes", 0)
    except OSError:
        return False
    return bool(attributes & 0x400)  # FILE_ATTRIBUTE_REPARSE_POINT on Windows.


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _canonical_temp_root(raw: str) -> Path:
    requested = Path(raw).expanduser()
    if not requested.is_absolute():
        raise FixtureIsolationError("--root must be an absolute, new TEMP child")
    temp_root = Path(tempfile.gettempdir()).resolve()
    if requested.parent.resolve() != temp_root or not requested.name.startswith(ROOT_PREFIX):
        raise FixtureIsolationError(
            f"--root must be a direct child of {temp_root} named {ROOT_PREFIX}<unique>"
        )
    if requested.exists() or _is_link_or_reparse_point(requested):
        raise FixtureIsolationError(f"refusing an existing fixture root: {requested}")
    root = temp_root / requested.name
    return root


def _validate_owned_root(raw: str) -> tuple[Path, dict]:
    requested = Path(raw).expanduser()
    if not requested.is_absolute():
        raise FixtureIsolationError("--root must be an absolute owned TEMP child")
    temp_root = Path(tempfile.gettempdir()).resolve()
    if requested.parent.resolve() != temp_root or not requested.name.startswith(ROOT_PREFIX):
        raise FixtureIsolationError("refusing cleanup outside the fixture TEMP prefix")
    if _is_link_or_reparse_point(requested):
        raise FixtureIsolationError("fixture root is a symlink or reparse point")
    root = temp_root / requested.name
    if not root.is_dir():
        raise FixtureIsolationError("fixture root is missing or is a symlink")
    marker_path = root / OWNER_FILE
    if _is_link_or_reparse_point(marker_path) or not marker_path.is_file():
        raise FixtureIsolationError("fixture owner marker is missing or unsafe")
    marker = json.loads(marker_path.read_text(encoding="utf-8"))
    if (
        marker.get("fixture") != "browser-generation-stage4"
        or marker.get("version") != FIXTURE_VERSION
        or Path(str(marker.get("root", ""))).resolve() != root
        or marker.get("run_id") != root.name.removeprefix(ROOT_PREFIX)
    ):
        raise FixtureIsolationError("fixture owner marker does not match this root")
    return root, marker


def _new_evidence_root(raw: str, source_root: Path) -> Path:
    requested = Path(raw).expanduser()
    if not requested.is_absolute():
        raise FixtureIsolationError("--evidence-root must be an absolute new TEMP child")
    temp_root = Path(tempfile.gettempdir()).resolve()
    if requested.parent.resolve() != temp_root or not requested.name.startswith(EVIDENCE_PREFIX):
        raise FixtureIsolationError("evidence root must be a fresh direct child of system TEMP")
    if _is_link_or_reparse_point(requested) or requested.exists():
        raise FixtureIsolationError("refusing an existing or reused evidence root")
    root = temp_root / requested.name
    if root == source_root:
        raise FixtureIsolationError("refusing an existing or reused evidence root")
    return root


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _write_owned_json(root: Path, name: str, value: dict) -> None:
    path = root / name
    if path.parent.resolve() != root.resolve() or _is_link_or_reparse_point(path):
        raise FixtureIsolationError(f"refusing an unsafe evidence path: {path}")
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def _pid_is_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    if os.name == "nt":
        import ctypes
        from ctypes import wintypes

        process_query_limited_information = 0x1000
        still_active = 259
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        kernel32.OpenProcess.restype = wintypes.HANDLE
        kernel32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
        kernel32.GetExitCodeProcess.restype = wintypes.BOOL
        kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
        kernel32.CloseHandle.restype = wintypes.BOOL
        handle = kernel32.OpenProcess(process_query_limited_information, False, pid)
        if not handle:
            error = ctypes.get_last_error()
            # Access denied is conservatively treated as live; invalid PID is
            # the only ordinary dead-process result used for cleanup checks.
            return error != 87
        try:
            exit_code = wintypes.DWORD()
            if not kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
                return True
            return exit_code.value == still_active
        finally:
            kernel32.CloseHandle(handle)
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except OSError:
        return False
    return True


def _safe_cleanup(raw_root: str, raw_evidence_root: str) -> int:
    root, marker = _validate_owned_root(raw_root)
    pid = marker.get("server_pid")
    if isinstance(pid, int) and _pid_is_alive(pid):
        raise FixtureIsolationError(
            f"fixture PID {pid} is still alive; stop that exact server before cleanup"
        )
    if not isinstance(marker.get("stopped_at"), str):
        raise FixtureIsolationError("fixture has no stopped marker; preserve it for failure review")

    run_record_path = root / RUN_RECORD_NAME
    fixture_path = root / "fixture.json"
    log_path = root / EVENT_LOG_NAME
    guard_path = root / GUARD_SNAPSHOT_NAME
    required_evidence = (run_record_path, fixture_path, log_path, guard_path)
    if any(_is_link_or_reparse_point(path) or not path.is_file() for path in required_evidence):
        raise FixtureIsolationError("fixture evidence is missing or unsafe; refusing cleanup")
    run_record = json.loads(run_record_path.read_text(encoding="utf-8"))
    if (
        run_record.get("run_id") != marker.get("run_id")
        or not run_record.get("source_sha256_at_start")
        or not run_record.get("source_sha256_at_end")
        or not run_record.get("ended_at")
    ):
        raise FixtureIsolationError("startup/end evidence is incomplete; refusing cleanup")
    evidence_root = _new_evidence_root(raw_evidence_root, root)

    # Never recurse through a link, even when it was unexpectedly introduced
    # under the owned root after the server stopped.
    for current, directories, files in os.walk(root, topdown=True, followlinks=False):
        current_path = Path(current)
        for name in [*directories, *files]:
            item = current_path / name
            if _is_link_or_reparse_point(item):
                raise FixtureIsolationError(f"refusing cleanup with a nested symlink: {item}")
    resolved = root.resolve()
    if resolved.parent != Path(tempfile.gettempdir()).resolve():
        raise FixtureIsolationError("resolved cleanup target escaped the fixture TEMP child")

    evidence_root.mkdir(parents=False, exist_ok=False)
    copied = []
    try:
        for source in (fixture_path, log_path, guard_path, run_record_path, root / OWNER_FILE):
            if _is_link_or_reparse_point(source) or not source.is_file():
                raise FixtureIsolationError(f"refusing to archive unsafe fixture evidence: {source}")
            destination = evidence_root / source.name
            shutil.copy2(source, destination)
            copied.append({"name": source.name, "sha256": _sha256(destination)})
        evidence_owner = {
            "fixture": "browser-generation-stage4-evidence",
            "version": FIXTURE_VERSION,
            "evidence_root": str(evidence_root),
            "source_root": str(root),
            "run_id": marker["run_id"],
            "archived_at": _utc_now(),
            "files": copied,
        }
        _write_owned_json(evidence_root, EVIDENCE_OWNER_FILE, evidence_owner)
        _write_owned_json(evidence_root, "archive-manifest.json", evidence_owner)
    except BaseException:
        # The original fixture root stays intact if archiving is incomplete.
        raise

    shutil.rmtree(resolved)
    print(json.dumps({
        "cleaned_owned_root": str(resolved),
        "preserved_evidence_root": str(evidence_root),
        "server_pid": pid,
        "files": copied,
    }, ensure_ascii=False))
    return 0


def _configure_environment(root: Path) -> None:
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["DATABASE_PATH"] = str(root / DATABASE_NAME)
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
    os.environ["OPEN_METEO_MODE"] = "offline"
    os.environ["OPEN_METEO_API_KEY"] = ""
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    os.environ["HF_HOME"] = str(root / "hf-home")
    os.environ["HUGGINGFACE_HUB_CACHE"] = str(root / "hf-home" / "hub")
    for key in BLANK_KEY_NAMES:
        os.environ[key] = ""
    for name in BLANK_BASE_URL_NAMES:
        os.environ[name] = ""


def _install_guards() -> dict:
    """Install before the first app import; logs categories only, never hosts."""
    guard_state = {
        "blocked_imports": [],
        "blocked_network_attempts": [],
        "preexisting_provider_modules": sorted(
            name for name in sys.modules
            if any(name == root or name.startswith(root + ".") for root in BLOCKED_IMPORT_ROOTS)
        ),
        "blocked_module_roots": list(BLOCKED_IMPORT_ROOTS),
    }

    def note_network(kind: str) -> None:
        guard_state["blocked_network_attempts"].append(kind)

    def parse_loopback_host(host: object, *, operation: str) -> None:
        if not isinstance(host, (str, bytes)):
            note_network(operation + ":unknown-host")
            raise FixtureIsolationError("network guard refused an unresolved host")
        text = host.decode("ascii", errors="ignore") if isinstance(host, bytes) else host
        try:
            address = ipaddress.ip_address(text.strip("[]"))
        except ValueError as exc:
            note_network(operation + ":dns-blocked")
            raise FixtureIsolationError("external DNS/hostname lookup is disabled") from exc
        if not address.is_loopback:
            note_network(operation + ":non-loopback-blocked")
            raise FixtureIsolationError("network guard allows loopback only")

    def check_socket_address(sock: socket.socket, address: object, operation: str) -> None:
        if sock.family in {getattr(socket, "AF_UNIX", object())}:
            return
        if not isinstance(address, tuple) or not address:
            note_network(operation + ":unknown-address")
            raise FixtureIsolationError("network guard refused an unknown socket address")
        parse_loopback_host(address[0], operation=operation)

    def denied_module(name: str) -> bool:
        return any(name == root or name.startswith(root + ".") for root in BLOCKED_IMPORT_ROOTS)

    class ProviderImportBlocker(importlib.abc.MetaPathFinder):
        def find_spec(self, fullname, path=None, target=None):
            if denied_module(fullname):
                guard_state["blocked_imports"].append(fullname)
                raise ImportError("browser acceptance fixture blocks provider/model SDK imports")
            return None

    sys.meta_path.insert(0, ProviderImportBlocker())
    original_import = builtins.__import__

    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        candidates = [name]
        if isinstance(fromlist, (tuple, list)):
            candidates.extend(f"{name}.{item}" for item in fromlist if isinstance(item, str))
        denied = next((candidate for candidate in candidates if denied_module(candidate)), None)
        if denied:
            guard_state["blocked_imports"].append(denied)
            raise ImportError("browser acceptance fixture blocks provider/model SDK imports")
        return original_import(name, globals, locals, fromlist, level)

    builtins.__import__ = guarded_import

    original_getaddrinfo = socket.getaddrinfo
    original_gethostbyname = socket.gethostbyname
    original_gethostbyname_ex = socket.gethostbyname_ex
    original_gethostbyaddr = socket.gethostbyaddr
    original_connect = socket.socket.connect
    original_connect_ex = socket.socket.connect_ex
    original_bind = socket.socket.bind
    original_sendto = socket.socket.sendto
    original_create_connection = socket.create_connection

    def guarded_getaddrinfo(host, *args, **kwargs):
        parse_loopback_host(host, operation="getaddrinfo")
        return original_getaddrinfo(host, *args, **kwargs)

    def guarded_gethostbyname(host):
        parse_loopback_host(host, operation="gethostbyname")
        return original_gethostbyname(host)

    def guarded_gethostbyname_ex(host):
        parse_loopback_host(host, operation="gethostbyname_ex")
        return original_gethostbyname_ex(host)

    def guarded_gethostbyaddr(host):
        parse_loopback_host(host, operation="gethostbyaddr")
        return original_gethostbyaddr(host)

    def guarded_connect(sock, address):
        check_socket_address(sock, address, "connect")
        return original_connect(sock, address)

    def guarded_connect_ex(sock, address):
        check_socket_address(sock, address, "connect_ex")
        return original_connect_ex(sock, address)

    def guarded_bind(sock, address):
        check_socket_address(sock, address, "bind")
        return original_bind(sock, address)

    def guarded_sendto(sock, data, *args):
        address = args[-1] if args else None
        check_socket_address(sock, address, "sendto")
        return original_sendto(sock, data, *args)

    def guarded_create_connection(address, *args, **kwargs):
        if isinstance(address, tuple) and address:
            parse_loopback_host(address[0], operation="create_connection")
        else:
            note_network("create_connection:unknown-address")
            raise FixtureIsolationError("network guard refused an unknown connection target")
        return original_create_connection(address, *args, **kwargs)

    socket.getaddrinfo = guarded_getaddrinfo
    socket.gethostbyname = guarded_gethostbyname
    socket.gethostbyname_ex = guarded_gethostbyname_ex
    socket.gethostbyaddr = guarded_gethostbyaddr
    socket.socket.connect = guarded_connect
    socket.socket.connect_ex = guarded_connect_ex
    socket.socket.bind = guarded_bind
    socket.socket.sendto = guarded_sendto
    socket.create_connection = guarded_create_connection
    return guard_state


def _patch_dotenv_loader() -> None:
    # Importing dotenv itself does not read a file. Patch before app.config is
    # imported so the repository .env is never consulted by this process.
    import dotenv

    dotenv.load_dotenv = lambda *args, **kwargs: False  # type: ignore[assignment]


def _phase(graph_id: str, phase_key: str, status: str, attempt: int = 1) -> dict:
    return {
        "graph_id": graph_id,
        "phase_key": phase_key,
        "version": 1,
        "status": status,
        "attempt": attempt,
        "duration_seconds": 0.1 if status == "done" else None,
    }


def _metrics_unknown_tokens() -> dict:
    return {
        "schema_version": 1,
        "observed_model_calls": {
            "attempted": 1,
            "succeeded": 1,
            "failed": 0,
            "in_flight": 0,
            "unknown_completion_count": 0,
            "elapsed_ms": 12,
        },
        "provider_tokens": {
            "input_tokens": None,
            "input_known_call_count": 0,
            "input_unknown_call_count": 1,
            "output_tokens": None,
            "output_known_call_count": 0,
            "output_unknown_call_count": 1,
            "total_tokens": None,
            "total_known_call_count": 0,
            "unknown_call_count": 1,
        },
        "estimated_trace_tokens": 43,
    }


def _task_snapshot(
    job_id: str,
    graph_id: str,
    *,
    status: str,
    core_saved: bool,
    resumable: bool = False,
    phases: list[dict] | None = None,
    legacy_mapping: bool = False,
    unknown_tokens: bool = False,
) -> dict:
    result = {"complete": False, "retryable": False}
    if legacy_mapping:
        result["id"] = graph_id
        result["retryable"] = True
    elif core_saved:
        result.update({"id": graph_id, "core_saved": True, "resumable": resumable})
    else:
        result["id"] = graph_id
    if status == "done" and phases and all(phase.get("status") == "done" for phase in phases) and not resumable:
        result["complete"] = True
    snapshot = {
        "id": job_id,
        "status": status,
        "stage": "核心脉络已保存，等待核对后续状态" if core_saved else "合成任务等待核对",
        "progress": 52 if status == "running" else 100,
        "attempt": 1,
        "attempt_mode": "generate",
        "retryable": False,
        "cancellation_blocked": False,
        "core_saved": core_saved,
        "save_completed": core_saved,
        "resumable": resumable,
        "persisted_graph_id": graph_id if not legacy_mapping else None,
        "phases": phases or [],
        "phase_status_unavailable": False,
        "result": result,
        "elapsed_ms": 120,
        "trace": [{"text": "合成状态记录，不代表真实模型调用", "type": "done", "ms": 12}],
    }
    if unknown_tokens:
        snapshot["metrics"] = _metrics_unknown_tokens()
    if legacy_mapping:
        snapshot.pop("core_saved", None)
        snapshot.pop("persisted_graph_id", None)
        snapshot.pop("save_completed", None)
        snapshot["phase_status_unavailable"] = True
    return snapshot


def _scenario_record(job_id: str, *, status: str, graph_id: str | None = None) -> dict:
    return {
        "jobId": job_id,
        "status": "running" if status in {"running", "queued", "pending"} else "saved",
        "jobStatus": status,
        "autoOpen": False,
        **({"graphId": graph_id} if graph_id else {}),
        "retryable": False,
    }


def _json_response(response_cls, payload: dict, *, status_code: int = 200):
    return response_cls(payload, status_code=status_code)


def _safe_json_text(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def _append_event(fixture: dict, event: dict) -> None:
    event = {"at": _utc_now(), "sequence": len(fixture["events"]) + 1, **event}
    with fixture["event_lock"]:
        fixture["events"].append(event)
        with Path(fixture["event_log_path"]).open("a", encoding="utf-8", newline="\n") as stream:
            stream.write(json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n")
            stream.flush()
            os.fsync(stream.fileno())


def _guard_snapshot(guard_state: dict) -> dict:
    return {
        "dotenv_loader_patched_before_app_import": True,
        "blanked_api_key_names": list(BLANK_KEY_NAMES),
        "blanked_base_url_names": list(BLANK_BASE_URL_NAMES),
        "embedding_provider": "ngram",
        "weather_mode": "offline",
        "hf_hub_offline": True,
        "transformers_offline": True,
        "hf_implicit_token_disabled": True,
        "blocked_provider_model_import_roots": list(BLOCKED_IMPORT_ROOTS),
        "preexisting_provider_modules": list(guard_state.get("preexisting_provider_modules", [])),
        "blocked_import_attempts": list(guard_state.get("blocked_imports", [])),
        "blocked_network_attempts": list(guard_state.get("blocked_network_attempts", [])),
        "neutralized_runtime_endpoint_names": ["DEEPSEEK_BASE_URL", "MOONSHOT_RESPONSES_URL"],
        "loopback_socket_guard_enabled": True,
        "external_dns_guard_enabled": True,
    }


def _finalize_run(root: Path, owner: dict, manifest: dict, guard_state: dict,
                  run_record: dict, run_status: str, failure_type: str | None) -> dict:
    ended_at = _utc_now()
    source_path = Path(__file__).resolve()
    source_sha_at_end = _sha256(source_path)
    log_path = root / EVENT_LOG_NAME
    manifest.update({
        "run_status": run_status,
        "source_sha256_at_end": source_sha_at_end,
        "request_log_sha256_at_end": _sha256(log_path) if log_path.is_file() else None,
        "guard_snapshot_path": str(root / GUARD_SNAPSHOT_NAME),
        "run_record_path": str(root / RUN_RECORD_NAME),
    })
    guard_snapshot = _guard_snapshot(guard_state)
    run_record.update({
        "ended_at": ended_at,
        "run_status": run_status,
        "failure_type": failure_type,
        "source_sha256_at_end": source_sha_at_end,
        "fixture_json_sha256_at_end": None,
        "request_log_sha256_at_end": manifest["request_log_sha256_at_end"],
        "guard_snapshot": guard_snapshot,
    })
    _write_owned_json(root, GUARD_SNAPSHOT_NAME, guard_snapshot)
    _write_owned_json(root, "fixture.json", manifest)
    run_record["fixture_json_sha256_at_end"] = _sha256(root / "fixture.json")
    _write_owned_json(root, RUN_RECORD_NAME, run_record)
    stopped_owner = {
        **owner,
        "stopped_at": ended_at,
        "run_status": run_status,
        "source_sha256_at_end": source_sha_at_end,
    }
    _write_owned_json(root, OWNER_FILE, stopped_owner)
    return stopped_owner


def _request_is_loopback(request) -> bool:
    client = getattr(request, "client", None)
    host = getattr(client, "host", None)
    try:
        return bool(host) and ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _build_fixture(root: Path, port: int, guard_state: dict) -> tuple[object, dict]:
    # All app imports occur after environment, dotenv, provider/import, DNS, and
    # socket guards are active.
    _patch_dotenv_loader()
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

    database_path = root / DATABASE_NAME
    if database_path.exists() or database_path.is_symlink():
        raise FixtureIsolationError(f"refusing to read or overwrite an existing fixture database: {database_path}")

    from fastapi.responses import HTMLResponse, JSONResponse, Response
    from app.config import config
    from app.memory.database import init_db
    from app.memory import repository
    from app.services.source_storage import persist_source
    from app.web.server import app

    config.DATABASE_PATH = str(database_path)
    # Disable even the built-in external provider endpoints for this process.
    config.DEEPSEEK_BASE_URL = ""
    config.MOONSHOT_RESPONSES_URL = ""
    init_db()

    synthetic_text = (
        "Browser acceptance synthetic material only. "
        "This sentence is a fixture for graph inspection; it is not user content."
    )
    source = persist_source(
        source_type="text",
        source_name="Stage 4 browser synthetic source",
        title="Stage 4 browser synthetic source",
        content=synthetic_text,
        parse_status="ready",
    )
    source_id = str(source["source"]["id"])
    source_version_id = str(source["version"]["id"])
    graph_id = repository.create_graph(
        title="Stage 4 synthetic generation graph",
        description="Browser acceptance fixture; synthetic data only.",
        graph_type="concept",
        raw_content=synthetic_text,
        source_type="text",
        source_name="Stage 4 browser synthetic source",
        source_id=source_id,
        source_version_id=source_version_id,
        tags=["synthetic", "browser-acceptance"],
    )
    first_node = repository.add_node(
        graph_id,
        "Synthetic browser acceptance concept",
        note="A synthetic node used only to exercise graph inspection.",
        order_index=0,
        evidence="Synthetic fixture evidence; not a user source.",
    )
    second_node = repository.add_node(
        graph_id,
        "Synthetic saved follow-up state",
        parent_id=first_node,
        note="This node exists only in the isolated fixture database.",
        order_index=1,
        evidence="Synthetic fixture evidence; not a user source.",
    )

    run_id = uuid.uuid4().hex[:12]
    ids = {
        name: f"fixture-{run_id}-{name.replace('_', '-')}"
        for name in (
            "running_core",
            "done_incomplete",
            "legacy_mapping",
            "commit_unknown_mapping",
            "resume_lost",
            "resume_timeout",
            "resume_bad_json",
            "resume_conflict",
            "resume_double_click",
            "unknown_tokens",
        )
    }
    all_done = [_phase(graph_id, key, "done") for key in ("alignment", "memory", "auto_link", "quiz")]
    incomplete = [
        _phase(graph_id, "alignment", "done"),
        _phase(graph_id, "memory", "failed"),
        _phase(graph_id, "auto_link", "planned"),
        _phase(graph_id, "quiz", "planned"),
    ]
    resumable = deepcopy(incomplete)
    snapshots = {
        "running_core": _task_snapshot(ids["running_core"], graph_id, status="running", core_saved=True, phases=[_phase(graph_id, "alignment", "done"), _phase(graph_id, "memory", "running")]),
        "done_incomplete": _task_snapshot(ids["done_incomplete"], graph_id, status="done", core_saved=True, phases=incomplete),
        "legacy_mapping": _task_snapshot(ids["legacy_mapping"], graph_id, status="done", core_saved=False, phases=[], legacy_mapping=True),
        "commit_unknown_mapping": _task_snapshot(ids["commit_unknown_mapping"], graph_id, status="commit_unknown", core_saved=False, phases=[]),
        "resume_lost": _task_snapshot(ids["resume_lost"], graph_id, status="done", core_saved=True, resumable=True, phases=deepcopy(resumable)),
        "resume_timeout": _task_snapshot(ids["resume_timeout"], graph_id, status="done", core_saved=True, resumable=True, phases=deepcopy(resumable)),
        "resume_bad_json": _task_snapshot(ids["resume_bad_json"], graph_id, status="done", core_saved=True, resumable=True, phases=deepcopy(resumable)),
        "resume_conflict": _task_snapshot(ids["resume_conflict"], graph_id, status="done", core_saved=True, resumable=True, phases=deepcopy(resumable)),
        "resume_double_click": _task_snapshot(ids["resume_double_click"], graph_id, status="done", core_saved=True, resumable=True, phases=deepcopy(resumable)),
        "unknown_tokens": _task_snapshot(ids["unknown_tokens"], graph_id, status="done", core_saved=True, phases=deepcopy(all_done), unknown_tokens=True),
    }
    snapshots["commit_unknown_mapping"]["status"] = "commit_unknown"
    snapshots["commit_unknown_mapping"]["error_code"] = "commit_unknown"
    snapshots["commit_unknown_mapping"]["persisted_graph_id"] = graph_id
    snapshots["commit_unknown_mapping"].pop("core_saved", None)
    snapshots["commit_unknown_mapping"].pop("save_completed", None)
    snapshots["commit_unknown_mapping"]["result"] = {"id": graph_id, "complete": False, "retryable": True}

    fixture = {
        "run_id": run_id,
        "root": str(root),
        "port": port,
        "database_path": str(database_path),
        "event_log_path": str(root / EVENT_LOG_NAME),
        "events": [],
        "event_lock": threading.Lock(),
        "jobs": snapshots,
        "job_ids": ids,
        "job_scenarios": {ids[name]: name for name in ids},
        "resume_fault_by_job": {
            ids["resume_lost"]: "lost_503",
            ids["resume_timeout"]: "timeout",
            ids["resume_bad_json"]: "bad_json",
            ids["resume_conflict"]: "conflict",
            ids["resume_double_click"]: "success",
        },
        "accepted_resume_requests": {},
        "resume_posts_by_job": {},
        "next_resume_fault": None,
        "next_generate_delay_ms": 0,
        "generated_count": 0,
        "source_id": source_id,
        "source_version_id": source_version_id,
        "graph_id": str(graph_id),
        "node_ids": [str(first_node), str(second_node)],
        "guard_state": guard_state,
        "server": None,
        "shutdown_requested": False,
    }
    app.state.browser_generation_stage4 = fixture

    if guard_state["blocked_imports"]:
        raise FixtureIsolationError("provider/model import guard was exercised during app bootstrap")

    @app.middleware("http")
    async def synthetic_generation_contracts(request, call_next):
        if not _request_is_loopback(request):
            _append_event(fixture, {"method": request.method, "route": "blocked_non_loopback", "status": 403})
            return JSONResponse(status_code=403, content={"ok": False, "data": None, "error": "loopback only"})

        path = request.url.path
        if path == "/__browser_acceptance__/info" and request.method == "GET":
            launch_urls = {
                name: f"http://127.0.0.1:{port}/__browser_acceptance__/launch/{name}"
                for name in ids
            }
            return JSONResponse({
                "fixture": "browser-generation-stage4",
                "synthetic_data_only": True,
                "dotenv_disabled": True,
                "materials_url": f"http://127.0.0.1:{port}/#/materials",
                "weather": "offline and API intercepted",
                "model_provider_import_guard": guard_state["blocked_imports"],
                "blocked_provider_import_roots": guard_state["blocked_module_roots"],
                "preexisting_provider_modules": guard_state["preexisting_provider_modules"],
                "blocked_network_attempts": guard_state["blocked_network_attempts"],
                "blanked_api_key_names": list(BLANK_KEY_NAMES),
                "blanked_base_url_names": list(BLANK_BASE_URL_NAMES),
                "database_path": str(database_path),
                "source_id": source_id,
                "source_version_id": source_version_id,
                "graph_id": graph_id,
                "node_ids": fixture["node_ids"],
                "job_ids": ids,
                "launch_urls": launch_urls,
                "request_log": str(root / EVENT_LOG_NAME),
                "server_pid": os.getpid(),
                "shutdown_url": f"http://127.0.0.1:{port}/__browser_acceptance__/shutdown",
                "stop_pid_command": f"Stop-Process -Id {os.getpid()}",
                "cleanup_command": (
                    f'python tests/browser_generation_stage4_acceptance.py --cleanup --root "{root}" '
                    f'--evidence-root "{Path(tempfile.gettempdir()).resolve() / (EVIDENCE_PREFIX + fixture["run_id"])}"'
                ),
                "events": deepcopy(fixture["events"]),
            })

        if path.startswith("/__browser_acceptance__/launch/") and request.method == "GET":
            scenario = path.rsplit("/", 1)[-1]
            if scenario not in ids:
                return JSONResponse(status_code=404, content={"error": "unknown synthetic scenario"})
            job_id = ids[scenario]
            snapshot = fixture["jobs"][scenario]
            record = _scenario_record(
                job_id,
                status=snapshot["status"],
                graph_id=graph_id if snapshot.get("core_saved") is True else None,
            )
            launch_data = _safe_json_text(record)
            html = (
                "<!doctype html><meta charset='utf-8'><title>Fixture launch</title>"
                "<p>正在打开隔离的合成任务场景…</p><script>"
                f"sessionStorage.removeItem({json.dumps(BACKGROUND_STORAGE_KEY)});"
                f"sessionStorage.setItem({json.dumps(TASK_STORAGE_KEY)},{json.dumps(launch_data)});"
                "location.replace('/#/materials?browser_acceptance=1');"
                "</script>"
            )
            _append_event(fixture, {"method": "GET", "route": "launch", "scenario": scenario, "status": 200, "job_id": job_id})
            return HTMLResponse(html)

        if path == "/__browser_acceptance__/events" and request.method == "GET":
            return JSONResponse({"events": deepcopy(fixture["events"]), "request_log": str(root / EVENT_LOG_NAME)})

        if path == "/__browser_acceptance__/control/arm" and request.method == "POST":
            try:
                body = await request.json()
            except Exception:
                return JSONResponse(status_code=400, content={"error": "invalid control payload"})
            if not isinstance(body, dict):
                return JSONResponse(status_code=400, content={"error": "invalid control payload"})
            armed: dict[str, object] = {}
            fault = body.get("resume_fault")
            if fault is not None:
                if fault not in RESUME_FAULTS:
                    return JSONResponse(status_code=422, content={"error": "unsupported synthetic fault"})
                fixture["next_resume_fault"] = fault
                armed["resume_fault"] = fault
            delay = body.get("generate_delay_ms")
            if delay is not None:
                if not isinstance(delay, int) or isinstance(delay, bool) or not 0 <= delay <= 30_000:
                    return JSONResponse(status_code=422, content={"error": "generate_delay_ms out of range"})
                fixture["next_generate_delay_ms"] = delay
                armed["generate_delay_ms"] = delay
            _append_event(fixture, {"method": "POST", "route": "control_arm", "status": 200, "armed": sorted(armed)})
            return JSONResponse({"armed": armed})

        if path.startswith("/__browser_acceptance__/control/rearm/") and request.method == "POST":
            job_id = path.rsplit("/", 1)[-1]
            scenario = fixture["job_scenarios"].get(job_id)
            if scenario not in fixture["resume_fault_by_job"]:
                return JSONResponse(status_code=404, content={"error": "resume scenario not found"})
            snapshot = fixture["jobs"][scenario]
            snapshot.update({
                "status": "done",
                "attempt_mode": "generate",
                "resumable": True,
                "request_id": None,
                "progress": 100,
                "phases": deepcopy(incomplete),
                "result": {"id": graph_id, "complete": False, "core_saved": True, "resumable": True, "retryable": False},
            })
            fixture["resume_fault_by_job"][job_id] = "success"
            _append_event(fixture, {"method": "POST", "route": "control_rearm", "status": 200, "job_id": job_id})
            return JSONResponse({"rearmed": True, "job_id": job_id, "request_id": None})

        if path == "/__browser_acceptance__/shutdown" and request.method == "GET":
            fixture["shutdown_requested"] = True
            server = fixture.get("server")
            if server is not None:
                asyncio.get_running_loop().call_later(0.2, setattr, server, "should_exit", True)
            _append_event(fixture, {"method": "GET", "route": "shutdown", "status": 202, "server_pid": os.getpid()})
            return JSONResponse(status_code=202, content={"stopping": True, "server_pid": os.getpid()})

        if path.startswith("/api/v1/weather") or "/weather/" in path:
            _append_event(fixture, {"method": request.method, "route": "weather_blocked", "status": 503})
            return JSONResponse(status_code=503, content={"ok": False, "data": None, "error": "Weather is disabled in browser acceptance fixture"})

        parts = path.strip("/").split("/")
        if len(parts) == 5 and parts[:3] == ["api", "v1", "jobs"] and parts[4] == "resume" and request.method == "POST":
            job_id = parts[3]
            scenario = fixture["job_scenarios"].get(job_id)
            if scenario is None:
                return JSONResponse(status_code=404, content={"ok": False, "data": None, "error": "任务不存在"})
            try:
                body = await request.json()
            except Exception:
                return JSONResponse(status_code=400, content={"ok": False, "data": None, "error": "无效续跑请求"})
            if not isinstance(body, dict):
                return JSONResponse(status_code=400, content={"ok": False, "data": None, "error": "无效续跑请求"})
            request_id = body.get("request_id")
            requested_graph_id = body.get("graph_id")
            if not isinstance(request_id, str) or not RESUME_REQUEST_ID_RE.fullmatch(request_id):
                return JSONResponse(status_code=422, content={"ok": False, "data": None, "error": "无效请求编号"})
            if requested_graph_id != graph_id:
                _append_event(fixture, {"method": "POST", "route": "resume", "status": 409, "job_id": job_id, "request_id": request_id, "accepted": False})
                return JSONResponse(status_code=409, content={"ok": False, "data": None, "error": "合成图身份不匹配"})

            accepted = fixture["accepted_resume_requests"].setdefault(job_id, {})
            if request_id in accepted:
                _append_event(fixture, {"method": "POST", "route": "resume", "status": 200, "job_id": job_id, "request_id": request_id, "accepted": True, "duplicate": True})
                return JSONResponse({"ok": True, "data": deepcopy(accepted[request_id])})

            snapshot = fixture["jobs"][scenario]
            if snapshot.get("core_saved") is not True or snapshot.get("resumable") is not True:
                _append_event(fixture, {"method": "POST", "route": "resume", "status": 409, "job_id": job_id, "request_id": request_id, "accepted": False})
                return JSONResponse(status_code=409, content={"ok": False, "data": None, "error": "合成任务当前不可续跑"})

            fault = fixture["next_resume_fault"] or fixture["resume_fault_by_job"].get(job_id, "success")
            fixture["next_resume_fault"] = None
            if fault == "conflict":
                _append_event(fixture, {"method": "POST", "route": "resume", "status": 409, "job_id": job_id, "request_id": request_id, "accepted": False})
                return JSONResponse(status_code=409, content={"ok": False, "data": None, "error": "合成并发冲突；脉络身份保持不变"})

            accepted_snapshot = deepcopy(snapshot)
            accepted_snapshot.update({
                "status": "done",
                "stage": "合成保存后步骤已完成",
                "progress": 100,
                "attempt": int(snapshot.get("attempt") or 1) + 1,
                "attempt_mode": "post_save",
                "request_id": request_id,
                "resumable": False,
                "phases": [_phase(graph_id, key, "done", int(snapshot.get("attempt") or 1) + 1) for key in ("alignment", "memory", "auto_link", "quiz")],
                "result": {"id": graph_id, "complete": True, "core_saved": True, "resumable": False, "retryable": False},
                "cancellation_blocked": False,
            })
            snapshot.update(accepted_snapshot)
            accepted[request_id] = deepcopy(accepted_snapshot)
            fixture["resume_posts_by_job"][job_id] = fixture["resume_posts_by_job"].get(job_id, 0) + 1
            event_status = 503 if fault == "lost_503" else 200
            _append_event(fixture, {"method": "POST", "route": "resume", "status": event_status, "job_id": job_id, "request_id": request_id, "accepted": True, "fault": fault})

            if fault == "timeout":
                # The in-memory task is accepted before the client deadline;
                # the browser should reconcile with GET and never POST again.
                await asyncio.sleep(21.0)
                return JSONResponse({"ok": True, "data": accepted_snapshot})
            if fault == "lost_503":
                return JSONResponse(status_code=503, content={"ok": False, "data": None, "error": "合成响应丢失；请读取任务状态"})
            if fault == "bad_json":
                return Response(content="{synthetic invalid JSON", status_code=200, media_type="application/json")
            return JSONResponse({"ok": True, "data": accepted_snapshot})

        if len(parts) == 4 and parts[:3] == ["api", "v1", "jobs"] and request.method == "GET":
            job_id = parts[3]
            scenario = fixture["job_scenarios"].get(job_id)
            if scenario is None:
                _append_event(fixture, {"method": "GET", "route": "job_read", "status": 404, "known_job": False})
                return JSONResponse(status_code=404, content={"ok": False, "data": None, "error": "任务不存在"})
            _append_event(fixture, {"method": "GET", "route": "job_read", "status": 200, "job_id": job_id})
            current = fixture["jobs"][job_id] if scenario == "generated" else fixture["jobs"][scenario]
            return JSONResponse({"ok": True, "data": deepcopy(current)})

        if len(parts) == 5 and parts[:3] == ["api", "v1", "jobs"] and parts[4] in {"retry", "cancel"} and request.method == "POST":
            job_id = parts[3]
            route = "retry" if parts[4] == "retry" else "cancel"
            _append_event(fixture, {"method": "POST", "route": route, "status": 409, "job_id": job_id if job_id in fixture["job_scenarios"] else None})
            return JSONResponse(status_code=409, content={"ok": False, "data": None, "error": "此合成场景不执行生成重试或取消"})

        if path == "/api/v1/graphs/generate/async" and request.method == "POST":
            fixture["generated_count"] += 1
            job_id = f"fixture-{run_id}-generated-{fixture['generated_count']}"
            fixture["jobs"][job_id] = {
                "id": job_id,
                "status": "running",
                "stage": "合成生成任务已排队",
                "progress": 5,
                "attempt": 1,
                "attempt_mode": "generate",
                "retryable": False,
                "cancellation_blocked": False,
                "core_saved": False,
                "save_completed": False,
                "persisted_graph_id": None,
                "resumable": False,
                "phases": [],
                "phase_status_unavailable": False,
                "result": None,
            }
            fixture["job_scenarios"][job_id] = "generated"
            delay_ms = int(fixture["next_generate_delay_ms"] or 0)
            fixture["next_generate_delay_ms"] = 0
            _append_event(fixture, {"method": "POST", "route": "generate_async", "status": 200, "job_id": job_id, "synthetic_delay_ms": delay_ms})
            if delay_ms:
                await asyncio.sleep(delay_ms / 1000)
            return JSONResponse({"ok": True, "data": {"id": job_id}})

        if path == f"/api/v1/graphs/{graph_id}" and request.method == "GET":
            _append_event(fixture, {"method": "GET", "route": "synthetic_graph_read", "status": 200, "graph_id": graph_id})

        return await call_next(request)

    return app, fixture


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, help="unique direct child of system TEMP; must not exist")
    parser.add_argument("--port", type=int, help="fresh loopback port other than application/browser defaults")
    parser.add_argument("--cleanup", action="store_true", help="archive evidence, then remove only a stopped, owned fixture root")
    parser.add_argument("--evidence-root", help="new unique TEMP child that will preserve JSON/log/guard evidence before cleanup")
    return parser.parse_args()


def main() -> int:
    args = _parse_args()
    if args.cleanup:
        if args.port is not None or not args.evidence_root:
            raise SystemExit("--cleanup requires --evidence-root and does not accept --port")
        return _safe_cleanup(args.root, args.evidence_root)
    if args.evidence_root is not None:
        raise SystemExit("--evidence-root is only valid with --cleanup")
    if args.port is None or not 1024 < args.port < 65536:
        raise SystemExit("serve mode requires an unprivileged --port")
    if args.port in {5173, 5174, 8000, 5187}:
        raise SystemExit("choose a new loopback port; 5173, 5174, 8000 and 5187 are reserved")

    root = _canonical_temp_root(args.root)
    root.mkdir(parents=False, exist_ok=False)
    run_id = root.name.removeprefix(ROOT_PREFIX)
    source_path = Path(__file__).resolve()
    source_sha_at_start = _sha256(source_path)
    evidence_root = Path(tempfile.gettempdir()).resolve() / f"{EVIDENCE_PREFIX}{run_id}"
    owner = {
        "fixture": "browser-generation-stage4",
        "version": FIXTURE_VERSION,
        "root": str(root),
        "run_id": run_id,
        "server_pid": os.getpid(),
        "started_at": _utc_now(),
        "script": str(source_path),
        "source_sha256_at_start": source_sha_at_start,
    }
    (root / OWNER_FILE).write_text(json.dumps(owner, ensure_ascii=False, indent=2), encoding="utf-8")
    (root / "server.pid").write_text(str(os.getpid()), encoding="ascii")
    (root / EVENT_LOG_NAME).write_text("", encoding="utf-8")
    manifest = {
        "fixture": "browser-generation-stage4",
        "fixture_version": FIXTURE_VERSION,
        "run_id": run_id,
        "url": f"http://127.0.0.1:{args.port}",
        "materials_url": f"http://127.0.0.1:{args.port}/#/materials",
        "info_url": f"http://127.0.0.1:{args.port}/__browser_acceptance__/info",
        "shutdown_url": f"http://127.0.0.1:{args.port}/__browser_acceptance__/shutdown",
        "server_pid": os.getpid(),
        "database_path": str(root / DATABASE_NAME),
        "request_log_path": str(root / EVENT_LOG_NAME),
        "source_sha256_at_start": source_sha_at_start,
        "run_status": "bootstrap_pending",
        "synthetic_data_only": True,
        "task_mutations_synthetic_in_memory": True,
        "real_provider_or_model_calls": False,
        "dotenv_disabled_before_app_import": True,
        "weather_mode": "offline and API requests intercepted",
        "embedding_provider": "ngram",
        "hf_offline": True,
        "hf_implicit_token_disabled": True,
        "provider_and_torch_imports_blocked": True,
        "external_dns_and_non_loopback_socket_access_blocked": True,
        "cleanup_command": (
            f'python tests/browser_generation_stage4_acceptance.py --cleanup --root "{root}" '
            f'--evidence-root "{evidence_root}"'
        ),
        "stop_pid_command": f"Stop-Process -Id {os.getpid()}",
    }
    guard_state = {
        "blocked_imports": [],
        "blocked_network_attempts": [],
        "preexisting_provider_modules": [],
        "blocked_module_roots": list(BLOCKED_IMPORT_ROOTS),
    }
    run_record = {
        "fixture": "browser-generation-stage4",
        "version": FIXTURE_VERSION,
        "root": str(root),
        "run_id": run_id,
        "server_pid": os.getpid(),
        "started_at": owner["started_at"],
        "script": str(source_path),
        "source_sha256_at_start": source_sha_at_start,
        "port": args.port,
        "run_status": "bootstrap_pending",
    }
    fixture = None
    server = None
    failure_type = None
    run_status = "failed"
    try:
        _configure_environment(root)
        guard_state = _install_guards()
        if guard_state["preexisting_provider_modules"]:
            raise FixtureIsolationError("provider/model module was present before app bootstrap")
        _patch_dotenv_loader()
        app, fixture = _build_fixture(root, args.port, guard_state)
        manifest.update({
            "source_id": fixture["source_id"],
            "source_version_id": fixture["source_version_id"],
            "graph_id": fixture["graph_id"],
            "node_ids": fixture["node_ids"],
            "job_ids": fixture["job_ids"],
            "launch_urls": {
                name: f"http://127.0.0.1:{args.port}/__browser_acceptance__/launch/{name}"
                for name in fixture["job_ids"]
            },
            "blanked_api_key_names": list(BLANK_KEY_NAMES),
            "blanked_base_url_names": list(BLANK_BASE_URL_NAMES),
            "blocked_provider_import_roots": list(BLOCKED_IMPORT_ROOTS),
            "preexisting_provider_modules": list(guard_state["preexisting_provider_modules"]),
            "run_status": "prepared",
        })
        run_record["fixture_seeded_at"] = _utc_now()
        run_record["graph_id"] = fixture["graph_id"]
        run_record["source_id"] = fixture["source_id"]
        run_record["source_version_id"] = fixture["source_version_id"]
        _write_owned_json(root, "fixture.json", manifest)
        _write_owned_json(root, GUARD_SNAPSHOT_NAME, _guard_snapshot(guard_state))
        _write_owned_json(root, RUN_RECORD_NAME, run_record)
        print("BROWSER_GENERATION_FIXTURE=" + _safe_json_text(manifest), flush=True)
        print(f"SERVER_PID={os.getpid()}", flush=True)
        print(f"STOP_EXACT_PID=Stop-Process -Id {os.getpid()}", flush=True)
        print(f"SHUTDOWN_URL=http://127.0.0.1:{args.port}/__browser_acceptance__/shutdown", flush=True)
        print(f"CLEANUP={manifest['cleanup_command']}", flush=True)

        import uvicorn

        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=args.port, log_level="warning", access_log=False))
        fixture["server"] = server
        run_record["server_start_attempted"] = True
        run_status = "stopped"
        server.run()
    except BaseException as exc:
        failure_type = type(exc).__name__
        run_status = "failed"
        raise
    finally:
        if fixture is not None:
            run_record["shutdown_requested"] = fixture["shutdown_requested"]
        run_record["server_started"] = bool(getattr(server, "started", False))
        stopped = _finalize_run(root, owner, manifest, guard_state, run_record, run_status, failure_type)
        print("SERVER_STOPPED=" + json.dumps({
            "server_pid": os.getpid(),
            "at": stopped["stopped_at"],
            "run_status": run_status,
            "source_sha256_at_end": stopped["source_sha256_at_end"],
        }), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
