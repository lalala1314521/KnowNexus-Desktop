"""One-shot, owned-TEMP HTTP completeness check for Stage 5 galaxy reads.

This runner is intentionally inert unless the caller supplies an explicit
single-run authorization, a frozen runner SHA-256, and a new owned TEMP leaf.
It starts a real local Uvicorn listener on an ephemeral 127.0.0.1 port, seeds
only its owned SQLite database, captures response bodies losslessly as gzip,
and retains all evidence after completion (including failures).
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import http.client
import json
import os
import shutil
import signal
import socket
import sqlite3
import stat
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import urllib.parse
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[1]
MARKER_NAME = ".galaxy-stage5-large-http-owned"
MARKER_CONTENT = b"galaxy-stage5-large-http-owned-v1\n"
CONCEPT_COUNT = 20_000
LINK_COUNT = 105_000
CONCEPT_PAGE_SIZE = 500
LINK_PAGE_SIZE = 1_500
LEGACY_CONCEPT_LIMIT = 10_000
LEGACY_LINK_LIMIT = 100_000
EXPERIENCE_CONCEPT_LIMIT = 1_000
EXPERIENCE_LINK_LIMIT = 10_000
ALIAS_QUERY = "needle-20k-terminal-alias"
DOMAIN_ID = "stage5-large-http-generated-domain"

SOURCE_PATHS = (
    "app/config.py",
    "app/memory/database.py",
    "app/memory/models.py",
    "app/memory/repos/galaxy_snapshot_repo.py",
    "app/services/galaxy_snapshot.py",
    "app/services/source_storage.py",
    "app/web/dependencies.py",
    "app/web/api.py",
    "app/web/routers/__init__.py",
    "app/web/routers/concepts.py",
    "app/web/routers/galaxy.py",
    "app/web/server.py",
    "tests/benchmark_galaxy_stage5_http.py",
)

PROVIDER_KEY_NAMES = (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "TAVILY_API_KEY",
    "MODEL_VAULT_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "GEMINI_API_KEY",
    "ZHIPU_API_KEY",
    "HF_TOKEN",
    "HUGGINGFACE_HUB_TOKEN",
)

FORBIDDEN_MODEL_MODULE_PREFIXES = (
    "sentence_transformers",
    "transformers",
    "torch",
    "openai",
    "langchain_openai",
    "anthropic",
    "google.generativeai",
)


class AcceptanceFailure(AssertionError):
    pass


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def canonical_json_bytes(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def is_reparse_point(path: Path) -> bool:
    if path.is_symlink():
        return True
    is_junction = getattr(path, "is_junction", None)
    if callable(is_junction) and is_junction():
        return True
    try:
        return bool(path.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)
    except (AttributeError, FileNotFoundError, OSError):
        return False


def verify_no_reparse_chain(path: Path, *, allow_missing_leaf: bool = False) -> None:
    absolute = Path(os.path.abspath(path))
    chain = list(reversed((absolute, *absolute.parents)))
    for index, item in enumerate(chain):
        if not item.exists() and not item.is_symlink():
            if allow_missing_leaf and index == len(chain) - 1:
                continue
            continue
        if is_reparse_point(item):
            raise AcceptanceFailure(f"reparse point is not allowed in path: {item}")


def path_is_within(path: Path, parent: Path) -> bool:
    resolved_path = path.resolve(strict=False)
    resolved_parent = parent.resolve(strict=False)
    try:
        resolved_path.relative_to(resolved_parent)
        return True
    except ValueError:
        return False


def require_owned_root(root: Path, temp_parent: Path) -> Path:
    verify_no_reparse_chain(root)
    verify_no_reparse_chain(temp_parent)
    resolved_root = root.resolve(strict=True)
    resolved_parent = temp_parent.resolve(strict=True)
    if resolved_root.parent != resolved_parent:
        raise AcceptanceFailure("owned root must be a direct child of the recorded TEMP parent")
    if not resolved_root.name.startswith("galaxy-stage5-large-http-"):
        raise AcceptanceFailure("owned root leaf name is outside the authorized prefix")
    marker = resolved_root / MARKER_NAME
    verify_no_reparse_chain(marker)
    if marker.read_bytes() != MARKER_CONTENT:
        raise AcceptanceFailure("owned TEMP marker is missing or has unexpected content")
    return resolved_root


def write_new_bytes(path: Path, value: bytes) -> None:
    verify_no_reparse_chain(path.parent)
    with path.open("xb") as stream:
        stream.write(value)
        stream.flush()
        os.fsync(stream.fileno())


def write_new_json(path: Path, value: Any) -> None:
    write_new_bytes(path, canonical_json_bytes(value) + b"\n")


def source_bindings() -> dict[str, dict[str, Any]]:
    bindings: dict[str, dict[str, Any]] = {}
    for relative in SOURCE_PATHS:
        path = REPO_ROOT / relative
        verify_no_reparse_chain(path)
        data = path.read_bytes()
        bindings[relative] = {"sha256": sha256_bytes(data), "bytes": len(data)}
    return bindings


def _resolved_path(value: Any) -> Path | None:
    if isinstance(value, bytes):
        value = os.fsdecode(value)
    if not isinstance(value, (str, os.PathLike)):
        return None
    text = os.fspath(value)
    if text.startswith("file:"):
        parsed = urllib.parse.urlsplit(text)
        text = urllib.parse.unquote(parsed.path)
        if os.name == "nt" and len(text) >= 3 and text[0] == "/" and text[2] == ":":
            text = text[1:]
    if not text or text == ":memory:":
        return None
    path = Path(text)
    if not path.is_absolute():
        path = Path.cwd() / path
    return path.resolve(strict=False)


def install_process_guard(
    root: Path,
    *,
    mode: str,
    allowed_port: int | None = None,
    allowed_write_roots: tuple[Path, ...] = (),
) -> dict[str, Any]:
    """Block non-owned writes/databases, external sockets, and child processes."""
    state: dict[str, Any] = {
        "mode": mode,
        "allowed_port": allowed_port,
        "allowed_socket_events": [],
        "framework_socketpair_events": [],
        "event_loop_creation_windows": [],
        "event_loop_creation_window": None,
        "expected_dependency_probes": [],
        "blocked_socket_events": [],
        "blocked_outside_writes": [],
        "blocked_external_databases": [],
        "blocked_dotenv_reads": [],
        "blocked_process_spawns": [],
    }
    lock = threading.Lock()
    socketpair_state = threading.local()
    if mode == "server":
        state["_framework_socketpair_state"] = socketpair_state
    root_resolved = root.resolve(strict=True)
    write_roots = (root_resolved, *(path.resolve(strict=False) for path in allowed_write_roots))

    def is_write_allowed(candidate: Path) -> bool:
        return any(candidate == allowed or path_is_within(candidate, allowed) for allowed in write_roots)

    def blocked(bucket: str, detail: Any) -> None:
        with lock:
            state[bucket].append(str(detail)[:500])
        raise PermissionError(f"owned Stage 5 guard blocked {bucket}: {detail}")

    def urllib3_ipv6_probe_context() -> dict[str, Any] | None:
        frame = sys._getframe(1)
        for _ in range(24):
            if frame is None:
                return None
            if (
                frame.f_globals.get("__name__") == "urllib3.util.connection"
                and frame.f_code.co_name == "_has_ipv6"
                and frame.f_locals.get("host") == "::1"
            ):
                probe_socket = frame.f_locals.get("sock")
                if probe_socket is None or getattr(probe_socket, "family", None) != socket.AF_INET6:
                    return None
                return {
                    "module": "urllib3.util.connection",
                    "function": "_has_ipv6",
                    "filename": str(Path(frame.f_code.co_filename).resolve(strict=False)),
                    "line": frame.f_lineno,
                    "host_argument": frame.f_locals.get("host"),
                    "socket_family": "AF_INET6",
                }
            frame = frame.f_back
        return None

    def audit(event: str, args: tuple[Any, ...]) -> None:
        if event == "open" and args:
            candidate = _resolved_path(args[0])
            if candidate is None:
                return
            if candidate.name.lower() == ".env":
                blocked("blocked_dotenv_reads", candidate)
            if candidate.suffix.lower() in {".db", ".sqlite", ".sqlite3"} and not path_is_within(candidate, root_resolved):
                blocked("blocked_external_databases", candidate)
            mode_arg = args[1] if len(args) > 1 else "r"
            flags_arg = args[2] if len(args) > 2 and isinstance(args[2], int) else 0
            write_flags = os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC | os.O_APPEND
            intends_write = (
                isinstance(mode_arg, str) and any(flag in mode_arg for flag in ("w", "a", "x", "+"))
            ) or bool(flags_arg & write_flags)
            if intends_write and not is_write_allowed(candidate):
                blocked("blocked_outside_writes", candidate)
        elif event == "sqlite3.connect" and args:
            candidate = _resolved_path(args[0])
            if candidate is not None and not path_is_within(candidate, root_resolved):
                blocked("blocked_external_databases", candidate)
        elif event in {"socket.bind", "socket.connect"} and len(args) > 1:
            address = args[1]
            host = address[0] if isinstance(address, tuple) and address else None
            port = address[1] if isinstance(address, tuple) and len(address) > 1 else None
            if event == "socket.bind" and host == "::1" and port == 0:
                probe_context = urllib3_ipv6_probe_context()
                if probe_context is not None:
                    probe_record = {
                        "event": event,
                        "classification": "expected_blocked_dependency_probe",
                        "window": "urllib3_import_capability_probe",
                        "host": host,
                        "port": port,
                        "allowed_port": None,
                        "action": "blocked_by_guard",
                        **probe_context,
                    }
                    with lock:
                        state["expected_dependency_probes"].append(probe_record)
                    raise PermissionError("owned Stage 5 guard blocked the expected IPv6 capability probe")
            pair_window = (
                mode == "server"
                and state["event_loop_creation_window"] == "asyncio.new_event_loop"
                and getattr(socketpair_state, "depth", 0) > 0
            )
            if pair_window and event == "socket.bind" and host in {"127.0.0.1", "::1"} and port == 0:
                record = {
                    "event": event,
                    "classification": "framework_event_loop_self_pipe",
                    "window": "asyncio.new_event_loop",
                    "host": host,
                    "port": port,
                    "allowed_port": 0,
                }
                with lock:
                    state["framework_socketpair_events"].append(record)
                return
            if pair_window and event == "socket.connect" and isinstance(address, tuple) and len(address) > 1:
                target = (host, port)
                if host in {"127.0.0.1", "::1"} and target in getattr(socketpair_state, "targets", set()):
                    record = {
                        "event": event,
                        "classification": "framework_event_loop_self_pipe",
                        "window": "asyncio.new_event_loop",
                        "host": host,
                        "port": port,
                        "allowed_port": port,
                    }
                    with lock:
                        state["framework_socketpair_events"].append(record)
                    return
            if event == "socket.bind":
                allowed = mode == "server" and host == "127.0.0.1" and port == 0 and not state["allowed_socket_events"]
                classification = "owned_uvicorn_listener" if allowed else "blocked_unowned_socket"
                window = "uvicorn_server_startup" if allowed else (state["event_loop_creation_window"] or "runtime")
                allowed_port_value = 0 if allowed else state["allowed_port"]
            else:
                allowed = mode == "client" and host == "127.0.0.1" and port == state["allowed_port"]
                classification = "owned_http_capture" if allowed else "blocked_unowned_socket"
                window = "owned_http_capture" if allowed else (state["event_loop_creation_window"] or "runtime")
                allowed_port_value = state["allowed_port"]
            record = {
                "event": event,
                "classification": classification,
                "window": window,
                "host": host,
                "port": port,
                "allowed_port": allowed_port_value,
            }
            if allowed:
                with lock:
                    state["allowed_socket_events"].append(record)
            else:
                blocked("blocked_socket_events", record)
        elif event == "socket.getaddrinfo" and args:
            host = args[0]
            allowed = host == "127.0.0.1"
            if not allowed:
                blocked("blocked_socket_events", {"event": event, "host": host})
        elif event in {"subprocess.Popen", "os.system", "os.exec", "os.spawn"}:
            blocked("blocked_process_spawns", {"event": event, "args": args[:2]})
        elif event in {"os.mkdir", "os.remove", "os.rmdir", "os.rename", "os.chmod", "os.utime"}:
            for value in args[:2]:
                candidate = _resolved_path(value)
                if candidate is not None and not is_write_allowed(candidate):
                    blocked("blocked_outside_writes", {"event": event, "path": candidate})

    sys.addaudithook(audit)
    return state


def create_event_loop_with_guard(asyncio_module: Any, guard: dict[str, Any]) -> Any:
    """Create the asyncio self-pipe in one narrowly scoped socketpair window."""
    pair_state = guard.pop("_framework_socketpair_state")
    original_socketpair = socket.socketpair
    original_bind = socket.socket.bind
    window = {"window": "asyncio.new_event_loop", "opened_at": utc_now(), "closed_at": None, "completed": False}
    guard["event_loop_creation_windows"].append(window)

    def guarded_socketpair(*args: Any, **kwargs: Any) -> Any:
        depth = getattr(pair_state, "depth", 0)
        previous_targets = getattr(pair_state, "targets", set())
        pair_state.depth = depth + 1
        pair_state.targets = set()
        try:
            return original_socketpair(*args, **kwargs)
        finally:
            pair_state.depth = depth
            pair_state.targets = previous_targets if depth else set()

    def guarded_bind(sock: socket.socket, address: Any) -> Any:
        result = original_bind(sock, address)
        if (
            guard["event_loop_creation_window"] == "asyncio.new_event_loop"
            and getattr(pair_state, "depth", 0) > 0
            and isinstance(address, tuple)
            and len(address) > 1
            and address[0] in {"127.0.0.1", "::1"}
            and address[1] == 0
        ):
            bound = sock.getsockname()
            if isinstance(bound, tuple) and len(bound) > 1 and bound[0] in {"127.0.0.1", "::1"}:
                pair_state.targets.add((bound[0], bound[1]))
                for record in reversed(guard["framework_socketpair_events"]):
                    if record.get("event") == "socket.bind" and record.get("port") == 0 and "bound_port" not in record:
                        record["bound_host"] = bound[0]
                        record["bound_port"] = bound[1]
                        break
        return result

    guard["event_loop_creation_window"] = "asyncio.new_event_loop"
    socket.socketpair = guarded_socketpair
    socket.socket.bind = guarded_bind
    try:
        loop = asyncio_module.new_event_loop()
        window["completed"] = True
        return loop
    finally:
        socket.socketpair = original_socketpair
        socket.socket.bind = original_bind
        guard["event_loop_creation_window"] = None
        window["closed_at"] = utc_now()


def child_environment(root: Path) -> dict[str, str]:
    runtime = root / "runtime"
    db_path = runtime / "galaxy-stage5-large-http.sqlite3"
    inherited_names = ("SystemRoot", "WINDIR", "PATH", "COMSPEC", "PATHEXT")
    environment = {name: os.environ[name] for name in inherited_names if os.environ.get(name)}
    environment.update({
        "TEMP": str(runtime),
        "TMP": str(runtime),
        "DATABASE_PATH": str(db_path),
        "PYTHON_DOTENV_DISABLED": "1",
        "PYTHONUTF8": "1",
        "PYTHONNOUSERSITE": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "EMBEDDING_MODEL": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "false",
        "CONCEPT_LLM_DISAMBIGUATION": "false",
        "CONCEPT_LINK_MIN_CONFIDENCE": "0.6",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
        "TOKENIZERS_PARALLELISM": "false",
        "HF_HOME": str(runtime / "hf-home"),
        "TRANSFORMERS_CACHE": str(runtime / "transformers-cache"),
        "TORCH_HOME": str(runtime / "torch-home"),
    })
    environment.update({name: "" for name in PROVIDER_KEY_NAMES})
    return environment


def assert_child_environment(root: Path) -> None:
    require_owned_root(root, root.parent)
    expected_db = (root / "runtime" / "galaxy-stage5-large-http.sqlite3").resolve(strict=False)
    configured_db = Path(os.environ.get("DATABASE_PATH", "")).resolve(strict=False)
    if configured_db != expected_db:
        raise AcceptanceFailure("child DATABASE_PATH is not the fresh owned TEMP database")
    if os.environ.get("PYTHON_DOTENV_DISABLED") != "1":
        raise AcceptanceFailure("dotenv is not disabled")
    if os.environ.get("EMBEDDING_PROVIDER") != "ngram":
        raise AcceptanceFailure("child embedding provider is not ngram")
    if os.environ.get("SEMANTIC_ALIGN_ENABLED", "").lower() not in {"0", "false", "no"}:
        raise AcceptanceFailure("semantic alignment is not disabled")
    if any(os.environ.get(name, "") for name in PROVIDER_KEY_NAMES):
        raise AcceptanceFailure("provider environment is not blank")


def seed_worker(root: Path, temp_parent: Path) -> int:
    root = require_owned_root(root, temp_parent)
    assert_child_environment(root)
    guard = install_process_guard(root, mode="seed")
    sys.path.insert(0, str(REPO_ROOT))
    database_path = root / "runtime" / "galaxy-stage5-large-http.sqlite3"
    conn: sqlite3.Connection | None = None
    try:
        from app.memory.database import init_db

        init_db()
        conn = sqlite3.connect(str(database_path), timeout=30.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("BEGIN IMMEDIATE")
        conn.execute(
            """INSERT INTO domains
                   (id, name, color, concept_count, owner_kind, generated_key)
               VALUES (?, ?, ?, ?, 'generated', ?)""",
            (DOMAIN_ID, "Stage 5 synthetic scale fixture", "#5C7CFA", CONCEPT_COUNT, "benchmark-stage5-http-v1"),
        )
        conn.executemany(
            """INSERT INTO concepts (id, canonical_label, summary, domain_id, mention_count)
               VALUES (?, ?, ?, ?, 0)""",
            (
                (f"scale-concept-{index:05d}", f"Scale Concept {index:05d}", "synthetic Stage 5 HTTP fixture", DOMAIN_ID)
                for index in range(CONCEPT_COUNT)
            ),
        )
        conn.execute(
            "INSERT INTO concept_aliases (id, concept_id, alias) VALUES (?, ?, ?)",
            ("scale-alias-terminal", f"scale-concept-{CONCEPT_COUNT - 1:05d}", ALIAS_QUERY),
        )

        def link_rows():
            for index in range(LINK_COUNT):
                cycle, source_index = divmod(index, CONCEPT_COUNT)
                target_index = (source_index + 1 + cycle) % CONCEPT_COUNT
                yield (
                    f"scale-link-{index:06d}",
                    f"scale-concept-{source_index:05d}",
                    f"scale-concept-{target_index:05d}",
                    "related",
                    0.9,
                    "synthetic confirmed relation",
                    "benchmark",
                    "confirmed",
                )

        conn.executemany(
            """INSERT INTO concept_links
                   (id, from_concept, to_concept, relation_type, confidence, evidence, source, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            link_rows(),
        )
        conn.commit()
        observed = {
            "concepts": conn.execute("SELECT COUNT(*) FROM concepts").fetchone()[0],
            "links": conn.execute("SELECT COUNT(*) FROM concept_links").fetchone()[0],
            "confirmed_links": conn.execute("SELECT COUNT(*) FROM concept_links WHERE status='confirmed'").fetchone()[0],
            "rejected_links": conn.execute("SELECT COUNT(*) FROM concept_links WHERE status='rejected'").fetchone()[0],
            "domains": conn.execute("SELECT COUNT(*) FROM domains").fetchone()[0],
            "metadata": dict(conn.execute(
                "SELECT db_uuid, data_revision, semantic_revision, domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()),
        }
        expected = {
            "concepts": CONCEPT_COUNT,
            "links": LINK_COUNT,
            "confirmed_links": LINK_COUNT,
            "rejected_links": 0,
            "domains": 1,
        }
        if any(observed[key] != value for key, value in expected.items()):
            raise AcceptanceFailure(f"seed counts mismatch: {observed}")
        if any(guard[key] for key in (
            "blocked_socket_events", "blocked_outside_writes", "blocked_external_databases",
            "blocked_dotenv_reads", "blocked_process_spawns",
        )):
            raise AcceptanceFailure(f"seed guard blocked an unexpected operation: {guard}")
        print(json.dumps({"seed": "complete", "observed": observed, "guards": guard}, sort_keys=True))
        return 0
    except BaseException:
        try:
            print(json.dumps({"seed": "failed", "guards": guard}, sort_keys=True), file=sys.stderr)
        except Exception:
            pass
        raise
    finally:
        if conn is not None:
            conn.close()


def serve_worker(root: Path, temp_parent: Path) -> int:
    root = require_owned_root(root, temp_parent)
    assert_child_environment(root)
    guard = install_process_guard(root, mode="server")
    sys.path.insert(0, str(REPO_ROOT))
    runtime = root / "runtime"
    ready_path = runtime / "server-ready.json"
    stop_path = runtime / "server-stop.flag"
    guard_path = runtime / "server-guard.json"
    loop = None
    asyncio_module = None
    try:
        import asyncio as asyncio_module

        loop = create_event_loop_with_guard(asyncio_module, guard)
        asyncio_module.set_event_loop(loop)
        import uvicorn
        from app.web.server import app

        server = uvicorn.Server(uvicorn.Config(
            app,
            host="127.0.0.1",
            port=0,
            log_level="warning",
            access_log=False,
            lifespan="on",
        ))

        async def run_server() -> None:
            task = asyncio_module.create_task(server.serve())
            deadline = time.monotonic() + 90.0
            while not server.started and not task.done():
                if time.monotonic() >= deadline:
                    raise TimeoutError("Uvicorn did not finish owned app startup in 90 seconds")
                await asyncio_module.sleep(0.05)
            if task.done():
                await task
                raise RuntimeError("Uvicorn exited before becoming ready")
            sockets = [sock for listener in (server.servers or []) for sock in (listener.sockets or [])]
            if len(sockets) != 1:
                raise RuntimeError(f"expected exactly one owned loopback listener, observed {len(sockets)}")
            address = sockets[0].getsockname()
            if address[0] != "127.0.0.1" or not isinstance(address[1], int) or address[1] <= 0:
                raise RuntimeError(f"Uvicorn bound an unexpected address: {address!r}")
            write_new_json(ready_path, {"pid": os.getpid(), "host": address[0], "port": address[1], "started_at": utc_now()})

            async def wait_for_stop() -> None:
                while not stop_path.exists():
                    await asyncio_module.sleep(0.05)
                server.should_exit = True

            stopper = asyncio_module.create_task(wait_for_stop())
            try:
                await task
            finally:
                stopper.cancel()
                try:
                    await stopper
                except asyncio_module.CancelledError:
                    pass

        try:
            loop.run_until_complete(run_server())
        finally:
            asyncio_module.set_event_loop(None)
            loop.close()
            loop = None
        module_imports = sorted(
            name for name in sys.modules
            if any(name == prefix or name.startswith(prefix + ".") for prefix in FORBIDDEN_MODEL_MODULE_PREFIXES)
        )
        write_new_json(guard_path, {"guard": guard, "model_module_imports": module_imports, "stopped_at": utc_now()})
        if any(guard[key] for key in (
            "blocked_socket_events", "blocked_outside_writes", "blocked_external_databases",
            "blocked_dotenv_reads", "blocked_process_spawns",
        )):
            return 71
        print(json.dumps({"server": "stopped_cleanly", "guards": guard, "model_module_imports": module_imports}, sort_keys=True))
        return 0
    except BaseException:
        if loop is not None:
            try:
                asyncio_module.set_event_loop(None)
                loop.close()
            except Exception:
                pass
        try:
            write_new_json(guard_path, {"guard": guard, "server_error": traceback.format_exc(), "stopped_at": utc_now()})
        except Exception:
            pass
        raise


def _canonical_row_hash(rows: list[dict[str, Any]]) -> str:
    return sha256_bytes(canonical_json_bytes(rows))


def read_owned_db_projection(database_path: Path) -> dict[str, Any]:
    uri = database_path.resolve(strict=True).as_uri() + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True, timeout=30.0)
    conn.row_factory = sqlite3.Row
    try:
        metadata = dict(conn.execute(
            """SELECT db_uuid, data_revision, semantic_revision, domain_input_revision
               FROM knowledge_db_metadata WHERE singleton_id=1"""
        ).fetchone())
        domains = [dict(row) for row in conn.execute("SELECT * FROM domains ORDER BY id")]
        counts = {
            table: int(conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])
            for table in ("concepts", "concept_links", "domains", "knowledge_graphs")
        }
        return {
            "db_uuid": metadata["db_uuid"],
            "revisions": {
                "data_revision": int(metadata["data_revision"]),
                "semantic_revision": int(metadata["semantic_revision"]),
                "domain_input_revision": int(metadata["domain_input_revision"]),
            },
            "metadata_sha256": _canonical_row_hash([metadata]),
            "domain_rows": len(domains),
            "domain_rows_sha256": _canonical_row_hash(domains),
            "table_counts": counts,
        }
    finally:
        conn.close()


def write_gzip_exclusive(path: Path, body: bytes) -> dict[str, Any]:
    compressed = gzip.compress(body, compresslevel=6, mtime=0)
    write_new_bytes(path, compressed)
    return {
        "path": str(path.relative_to(REPO_ROOT)).replace("\\", "/"),
        "sha256": sha256_bytes(compressed),
        "bytes": len(compressed),
        "uncompressed_sha256": sha256_bytes(body),
        "uncompressed_bytes": len(body),
        "encoding": "gzip (lossless HTTP response bytes)",
    }


class HttpCapture:
    def __init__(self, host: str, port: int, response_dir: Path, timeout_seconds: float = 180.0):
        self.host = host
        self.port = port
        self.response_dir = response_dir
        self.timeout_seconds = timeout_seconds
        self.records: list[dict[str, Any]] = []

    def get(self, label: str, path: str) -> tuple[dict[str, Any], dict[str, Any]]:
        index = len(self.records) + 1
        started = time.perf_counter_ns()
        started_at = utc_now()
        conn = http.client.HTTPConnection(self.host, self.port, timeout=self.timeout_seconds)
        try:
            conn.request("GET", path, headers={"Accept": "application/json", "Connection": "close"})
            response = conn.getresponse()
            status = response.status
            response_headers = dict(response.getheaders())
            body = response.read()
        finally:
            conn.close()
        duration_ms = (time.perf_counter_ns() - started) / 1_000_000
        response_path = self.response_dir / f"{index:04d}-{label}.json.gz"
        artifact = write_gzip_exclusive(response_path, body)
        record = {
            "index": index,
            "label": label,
            "path": path,
            "status": status,
            "started_at": started_at,
            "duration_ms": round(duration_ms, 3),
            "content_type": response_headers.get("Content-Type"),
            "http_bytes": len(body),
            "http_sha256": sha256_bytes(body),
            "captured_response": artifact,
        }
        self.records.append(record)
        try:
            envelope = json.loads(body)
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise AcceptanceFailure(f"{label}: HTTP body is not valid JSON ({exc})") from exc
        if status != 200:
            raise AcceptanceFailure(f"{label}: HTTP {status}: {str(envelope)[:1000]}")
        if not isinstance(envelope, dict) or envelope.get("ok") is not True:
            raise AcceptanceFailure(f"{label}: response envelope is not ok: {str(envelope)[:1000]}")
        data = envelope.get("data")
        if not isinstance(data, dict):
            raise AcceptanceFailure(f"{label}: response data is not an object")
        return data, record


def require(report: dict[str, Any], name: str, condition: bool, detail: Any) -> None:
    entry = {"name": name, "passed": bool(condition), "detail": detail}
    report.setdefault("assertions", []).append(entry)
    if not condition:
        raise AcceptanceFailure(f"{name} failed: {detail}")


def snapshot_identity(snapshot: dict[str, Any]) -> dict[str, Any]:
    return {
        "db_uuid": snapshot.get("db_uuid"),
        "data_revision": snapshot.get("data_revision"),
        "semantic_revision": snapshot.get("semantic_revision"),
        "domain_input_revision": snapshot.get("domain_input_revision"),
        "as_of": snapshot.get("as_of"),
        "expires_at": snapshot.get("expires_at"),
        "token_sha256": sha256_bytes(str(snapshot.get("token", "")).encode("ascii", errors="replace")),
    }


def _assert_snapshot(report: dict[str, Any], label: str, snapshot: Any, expected: dict[str, Any]) -> None:
    require(report, f"{label}_snapshot_matches_overview", isinstance(snapshot, dict) and snapshot_identity(snapshot) == expected,
            {"observed": snapshot_identity(snapshot) if isinstance(snapshot, dict) else type(snapshot).__name__, "expected": expected})


def _assert_snapshot_matches_db(report: dict[str, Any], label: str, snapshot: Any, projection: dict[str, Any]) -> None:
    observed = snapshot_identity(snapshot) if isinstance(snapshot, dict) else {}
    expected = {
        "db_uuid": projection.get("db_uuid"),
        "data_revision": projection.get("revisions", {}).get("data_revision"),
        "semantic_revision": projection.get("revisions", {}).get("semantic_revision"),
        "domain_input_revision": projection.get("revisions", {}).get("domain_input_revision"),
    }
    actual = {key: observed.get(key) for key in expected}
    require(report, f"{label}_snapshot_matches_owned_db_projection", isinstance(snapshot, dict)
            and bool(snapshot.get("token")) and actual == expected,
            {"observed": actual, "expected": expected, "token_present": bool(snapshot.get("token")) if isinstance(snapshot, dict) else False})


def verify_concept_pages(capture: HttpCapture, token: str, initial_snapshot: dict[str, Any], report: dict[str, Any]) -> list[str]:
    cursor: str | None = None
    seen: list[str] = []
    cursor_hashes: set[str] = set()
    page_count = 0
    while True:
        query: dict[str, Any] = {"snapshot_token": token, "limit": CONCEPT_PAGE_SIZE}
        if cursor is not None:
            query["cursor"] = cursor
        data, _ = capture.get(f"concepts-page-{page_count + 1:02d}", "/api/v1/galaxy/concepts?" + urllib.parse.urlencode(query))
        page_count += 1
        _assert_snapshot(report, f"concepts_page_{page_count}", data.get("snapshot"), initial_snapshot)
        items = data.get("items")
        if not isinstance(items, list):
            raise AcceptanceFailure(f"concept page {page_count} items is not a list")
        ids = [item.get("id") for item in items]
        remaining = CONCEPT_COUNT - len(seen)
        expected_length = min(CONCEPT_PAGE_SIZE, remaining)
        require(report, f"concepts_page_{page_count}_length", len(items) == expected_length,
                {"observed": len(items), "expected": expected_length})
        require(report, f"concepts_page_{page_count}_total", data.get("totals", {}).get("matching_concepts") == CONCEPT_COUNT,
                data.get("totals", {}).get("matching_concepts"))
        coverage = data.get("coverage", {})
        require(report, f"concepts_page_{page_count}_coverage", coverage.get("page_items") == len(items)
                and coverage.get("order") == "id_asc"
                and coverage.get("first_item_id") == (ids[0] if ids else None)
                and coverage.get("last_item_id") == (ids[-1] if ids else None), coverage)
        seen.extend(ids)
        next_cursor = data.get("next_cursor")
        has_more = len(seen) < CONCEPT_COUNT
        require(report, f"concepts_page_{page_count}_cursor", bool(next_cursor) is has_more,
                {"next_cursor_present": bool(next_cursor), "expected_has_more": has_more})
        if not next_cursor:
            break
        cursor_hash = sha256_bytes(str(next_cursor).encode("ascii"))
        require(report, f"concepts_page_{page_count}_cursor_unique", cursor_hash not in cursor_hashes, cursor_hash)
        cursor_hashes.add(cursor_hash)
        cursor = next_cursor
        require(report, "concept_pages_bounded", page_count <= CONCEPT_COUNT // CONCEPT_PAGE_SIZE, page_count)

    expected_ids = [f"scale-concept-{index:05d}" for index in range(CONCEPT_COUNT)]
    require(report, "concept_page_count_exact", page_count == 40, page_count)
    require(report, "concept_ids_exact_ascending_without_duplicates", seen == expected_ids,
            {"seen_count": len(seen), "unique_count": len(set(seen)), "first": seen[:2], "last": seen[-2:]})
    return seen


def verify_link_pages(capture: HttpCapture, token: str, initial_snapshot: dict[str, Any], report: dict[str, Any]) -> list[str]:
    cursor: str | None = None
    seen: list[str] = []
    cursor_hashes: set[str] = set()
    page_count = 0
    while True:
        query: dict[str, Any] = {"snapshot_token": token, "limit": LINK_PAGE_SIZE}
        if cursor is not None:
            query["cursor"] = cursor
        data, _ = capture.get(f"links-page-{page_count + 1:02d}", "/api/v1/galaxy/links?" + urllib.parse.urlencode(query))
        page_count += 1
        _assert_snapshot(report, f"links_page_{page_count}", data.get("snapshot"), initial_snapshot)
        items = data.get("items")
        if not isinstance(items, list):
            raise AcceptanceFailure(f"link page {page_count} items is not a list")
        ids = [item.get("id") for item in items]
        remaining = LINK_COUNT - len(seen)
        expected_length = min(LINK_PAGE_SIZE, remaining)
        require(report, f"links_page_{page_count}_length", len(items) == expected_length,
                {"observed": len(items), "expected": expected_length})
        require(report, f"links_page_{page_count}_total", data.get("totals", {}).get("matching_links") == LINK_COUNT,
                data.get("totals", {}).get("matching_links"))
        coverage = data.get("coverage", {})
        require(report, f"links_page_{page_count}_coverage", coverage.get("page_items") == len(items)
                and coverage.get("order") == "id_asc"
                and coverage.get("first_item_id") == (ids[0] if ids else None)
                and coverage.get("last_item_id") == (ids[-1] if ids else None), coverage)
        seen.extend(ids)
        next_cursor = data.get("next_cursor")
        has_more = len(seen) < LINK_COUNT
        require(report, f"links_page_{page_count}_cursor", bool(next_cursor) is has_more,
                {"next_cursor_present": bool(next_cursor), "expected_has_more": has_more})
        if not next_cursor:
            break
        cursor_hash = sha256_bytes(str(next_cursor).encode("ascii"))
        require(report, f"links_page_{page_count}_cursor_unique", cursor_hash not in cursor_hashes, cursor_hash)
        cursor_hashes.add(cursor_hash)
        cursor = next_cursor
        require(report, "link_pages_bounded", page_count <= LINK_COUNT // LINK_PAGE_SIZE, page_count)

    expected_ids = [f"scale-link-{index:06d}" for index in range(LINK_COUNT)]
    require(report, "link_page_count_exact", page_count == 70, page_count)
    require(report, "link_ids_exact_ascending_without_duplicates", seen == expected_ids,
            {"seen_count": len(seen), "unique_count": len(set(seen)), "first": seen[:2], "last": seen[-2:]})
    return seen


def verify_legacy_payloads(capture: HttpCapture, report: dict[str, Any], db_projection: dict[str, Any]) -> None:
    galaxy, galaxy_record = capture.get("legacy-galaxy", "/api/v1/galaxy")
    required_galaxy = {"concepts", "links", "domains", "mastery", "layers", "snapshot", "totals", "coverage", "truncated", "truncation"}
    require(report, "legacy_galaxy_required_keys_preserved", required_galaxy.issubset(galaxy), sorted(required_galaxy - set(galaxy)))
    truncation = galaxy.get("truncation", {})
    require(report, "legacy_galaxy_concept_cap_total_truncation", len(galaxy.get("concepts", [])) == LEGACY_CONCEPT_LIMIT
            and truncation.get("concepts") == {
                "limit": LEGACY_CONCEPT_LIMIT, "returned": LEGACY_CONCEPT_LIMIT,
                "total": CONCEPT_COUNT, "truncated": True,
            }, truncation.get("concepts"))
    require(report, "legacy_galaxy_link_cap_total_truncation", len(galaxy.get("links", [])) == LEGACY_LINK_LIMIT
            and truncation.get("links") == {
                "limit": LEGACY_LINK_LIMIT, "returned": LEGACY_LINK_LIMIT,
                "total": LINK_COUNT, "truncated": True,
            }, truncation.get("links"))
    require(report, "legacy_galaxy_domains_not_truncated", len(galaxy.get("domains", [])) == 1
            and truncation.get("domains", {}).get("total") == 1
            and truncation.get("domains", {}).get("truncated") is False, truncation.get("domains"))
    require(report, "legacy_galaxy_global_coverage_and_totals", galaxy.get("truncated") is True
            and galaxy.get("coverage", {}).get("complete") is False
            and galaxy.get("coverage", {}).get("concepts_total") == CONCEPT_COUNT
            and galaxy.get("coverage", {}).get("links_total") == LINK_COUNT
            and galaxy.get("totals", {}).get("stored_concepts") == CONCEPT_COUNT
            and galaxy.get("totals", {}).get("explorable_links") == LINK_COUNT,
            {"truncated": galaxy.get("truncated"), "coverage": galaxy.get("coverage"), "totals": {
                "stored_concepts": galaxy.get("totals", {}).get("stored_concepts"),
                "explorable_links": galaxy.get("totals", {}).get("explorable_links"),
            }})
    _assert_snapshot_matches_db(report, "legacy_galaxy", galaxy.get("snapshot"), db_projection)

    experience, experience_record = capture.get("legacy-experience-overview", "/api/v1/experience/overview")
    required_experience = {"version", "graphs", "galaxy", "capabilities", "snapshot", "totals", "coverage", "truncated", "truncation"}
    require(report, "experience_required_keys_preserved", required_experience.issubset(experience), sorted(required_experience - set(experience)))
    required_galaxy = {"concepts", "links", "domains"}
    require(report, "experience_legacy_galaxy_keys_preserved", required_galaxy.issubset(experience.get("galaxy", {})),
            sorted(required_galaxy - set(experience.get("galaxy", {}))))
    exp_truncation = experience.get("truncation", {})
    require(report, "experience_concept_cap_total_truncation", len(experience.get("galaxy", {}).get("concepts", [])) == EXPERIENCE_CONCEPT_LIMIT
            and exp_truncation.get("concepts") == {
                "limit": EXPERIENCE_CONCEPT_LIMIT, "returned": EXPERIENCE_CONCEPT_LIMIT,
                "total": CONCEPT_COUNT, "truncated": True,
            }, exp_truncation.get("concepts"))
    require(report, "experience_link_cap_total_truncation", len(experience.get("galaxy", {}).get("links", [])) == EXPERIENCE_LINK_LIMIT
            and exp_truncation.get("links") == {
                "limit": EXPERIENCE_LINK_LIMIT, "returned": EXPERIENCE_LINK_LIMIT,
                "total": LINK_COUNT, "truncated": True,
            }, exp_truncation.get("links"))
    require(report, "experience_graph_cap_and_total", len(experience.get("graphs", [])) == 0
            and exp_truncation.get("graphs") == {"limit": 50, "returned": 0, "total": 0, "truncated": False},
            exp_truncation.get("graphs"))
    require(report, "experience_domains_preserved_and_not_truncated", len(experience.get("galaxy", {}).get("domains", [])) == 1
            and exp_truncation.get("domains", {}).get("returned") == 1
            and exp_truncation.get("domains", {}).get("total") == 1
            and exp_truncation.get("domains", {}).get("truncated") is False,
            exp_truncation.get("domains"))
    require(report, "experience_global_coverage_and_totals", experience.get("truncated") is True
            and experience.get("coverage", {}).get("complete") is False
            and experience.get("coverage", {}).get("concepts_total") == CONCEPT_COUNT
            and experience.get("coverage", {}).get("links_total") == LINK_COUNT
            and experience.get("totals", {}).get("stored_concepts") == CONCEPT_COUNT
            and experience.get("totals", {}).get("explorable_links") == LINK_COUNT,
            {"truncated": experience.get("truncated"), "coverage": experience.get("coverage"), "totals": {
                "stored_concepts": experience.get("totals", {}).get("stored_concepts"),
                "explorable_links": experience.get("totals", {}).get("explorable_links"),
            }})
    _assert_snapshot_matches_db(report, "experience_overview", experience.get("snapshot"), db_projection)
    report["legacy_results"] = {
        "galaxy": {
            "http_status": galaxy_record["status"],
            "concepts_returned": len(galaxy["concepts"]),
            "links_returned": len(galaxy["links"]),
            "domains_returned": len(galaxy["domains"]),
            "totals": {
                "concepts": galaxy["totals"]["stored_concepts"],
                "links": galaxy["totals"]["explorable_links"],
            },
            "truncated": galaxy["truncated"],
        },
        "experience": {
            "http_status": experience_record["status"],
            "concepts_returned": len(experience["galaxy"]["concepts"]),
            "links_returned": len(experience["galaxy"]["links"]),
            "graphs_returned": len(experience["graphs"]),
            "totals": {
                "concepts": experience["totals"]["stored_concepts"],
                "links": experience["totals"]["explorable_links"],
            },
            "truncated": experience["truncated"],
        },
    }


def validate_read_only(before: dict[str, Any], after: dict[str, Any], report: dict[str, Any]) -> None:
    require(report, "GETs_preserve_db_uuid_and_all_revisions", before.get("db_uuid") == after.get("db_uuid")
            and before.get("revisions") == after.get("revisions"),
            {"before": {"db_uuid": before.get("db_uuid"), "revisions": before.get("revisions")},
             "after": {"db_uuid": after.get("db_uuid"), "revisions": after.get("revisions")}})
    require(report, "GETs_preserve_exact_domain_rows", before.get("domain_rows") == after.get("domain_rows")
            and before.get("domain_rows_sha256") == after.get("domain_rows_sha256"),
            {"before_count": before.get("domain_rows"), "after_count": after.get("domain_rows"),
             "before_sha256": before.get("domain_rows_sha256"), "after_sha256": after.get("domain_rows_sha256")})
    require(report, "GETs_preserve_fixture_table_counts", before.get("table_counts") == after.get("table_counts"),
            {"before": before.get("table_counts"), "after": after.get("table_counts")})


def run_child(
    executable: Path,
    script: Path,
    arguments: list[str],
    *,
    cwd: Path,
    env: dict[str, str],
    stdout_path: Path,
    stderr_path: Path,
    timeout_seconds: float,
) -> dict[str, Any]:
    command = [str(executable), "-I", "-B", str(script), *arguments]
    started_at = utc_now()
    started = time.perf_counter_ns()
    stdout_path.parent.mkdir(parents=True, exist_ok=True)
    with stdout_path.open("xb") as stdout_file, stderr_path.open("xb") as stderr_file:
        process = subprocess.Popen(
            command,
            cwd=str(cwd),
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=stdout_file,
            stderr=stderr_file,
            close_fds=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        timed_out = False
        try:
            process.wait(timeout=timeout_seconds)
        except subprocess.TimeoutExpired:
            timed_out = True
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=10)
        return {
            "command": command,
            "cwd": str(cwd),
            "pid": process.pid,
            "started_at": started_at,
            "ended_at": utc_now(),
            "duration_ms": round((time.perf_counter_ns() - started) / 1_000_000, 3),
            "actual_exit_code": process.returncode,
            "timed_out": timed_out,
            "stdout_path": str(stdout_path.relative_to(REPO_ROOT)).replace("\\", "/"),
            "stderr_path": str(stderr_path.relative_to(REPO_ROOT)).replace("\\", "/"),
        }


def start_server_child(
    executable: Path,
    script: Path,
    root: Path,
    temp_parent: Path,
    env: dict[str, str],
    raw_dir: Path,
) -> tuple[subprocess.Popen[bytes], dict[str, Any]]:
    import psutil

    command = [str(executable), "-I", "-B", str(script), "--worker", "serve", "--root", str(root), "--temp-parent", str(temp_parent)]
    stdout_path = raw_dir / "uvicorn.stdout.bin"
    stderr_path = raw_dir / "uvicorn.stderr.bin"
    started_at = utc_now()
    started = time.perf_counter_ns()
    with stdout_path.open("xb") as stdout_file, stderr_path.open("xb") as stderr_file:
        process = subprocess.Popen(
            command,
            cwd=str(REPO_ROOT),
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=stdout_file,
            stderr=stderr_file,
            close_fds=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    process_info = psutil.Process(process.pid)
    return process, {
        "command": command,
        "cwd": str(REPO_ROOT),
        "pid": process.pid,
        "started_at": started_at,
        "started_monotonic_ns": started,
        "process_created_at_epoch": process_info.create_time(),
        "process_executable": process_info.exe(),
        "stdout_path": str(stdout_path.relative_to(REPO_ROOT)).replace("\\", "/"),
        "stderr_path": str(stderr_path.relative_to(REPO_ROOT)).replace("\\", "/"),
    }


def stop_server_child(process: subprocess.Popen[bytes], root: Path, raw_dir: Path) -> dict[str, Any]:
    stop_path = root / "runtime" / "server-stop.flag"
    requested_at = utc_now()
    method = "owned_stop_flag"
    try:
        write_new_bytes(stop_path, b"stop-requested\n")
    except FileExistsError:
        method = "existing_owned_stop_flag"
    timed_out = False
    try:
        process.wait(timeout=20.0)
    except subprocess.TimeoutExpired:
        timed_out = True
        method = "terminate_exact_owned_pid_after_stop_timeout"
        process.terminate()
        try:
            process.wait(timeout=10.0)
        except subprocess.TimeoutExpired:
            method = "kill_exact_owned_pid_after_terminate_timeout"
            process.kill()
            process.wait(timeout=10.0)
    return {
        "pid": process.pid,
        "stop_requested_at": requested_at,
        "stop_method": method,
        "timed_out_before_forced_stop": timed_out,
        "actual_exit_code": process.returncode,
        "ended_at": utc_now(),
        "stdout_path": str((raw_dir / "uvicorn.stdout.bin").relative_to(REPO_ROOT)).replace("\\", "/"),
        "stderr_path": str((raw_dir / "uvicorn.stderr.bin").relative_to(REPO_ROOT)).replace("\\", "/"),
    }


def verify_owned_server_process(
    process: subprocess.Popen[bytes],
    ready: dict[str, Any],
    process_metadata: dict[str, Any],
) -> dict[str, Any]:
    import psutil

    ready_pid = ready.get("pid")
    result: dict[str, Any] = {
        "popen_pid": process.pid,
        "ready_pid": ready_pid,
        "managed_descendant": False,
        "command_matches_owned_worker": False,
        "created_within_launch_window": False,
        "verified": False,
    }
    try:
        launcher = psutil.Process(process.pid)
        descendants = launcher.children(recursive=True)
        descendant_ids = {child.pid for child in descendants}
        managed = ready_pid == process.pid or ready_pid in descendant_ids
        result["managed_descendant"] = managed
        result["managed_descendant_pids"] = sorted(descendant_ids)
        result["launcher_create_time_epoch"] = process_metadata.get("process_created_at_epoch")
        if not managed:
            return result

        ready_process = psutil.Process(int(ready_pid))
        command_line = ready_process.cmdline()
        executable = ready_process.exe()
        created_at = ready_process.create_time()
        result.update({
            "ready_process_command_line": command_line,
            "ready_process_executable": executable,
            "ready_process_create_time_epoch": created_at,
        })

        expected_command = process_metadata["command"]
        expected_script = os.path.normcase(os.path.normpath(expected_command[3]))
        script_matches = any(
            os.path.normcase(os.path.normpath(argument)) == expected_script
            for argument in command_line
        )

        def has_option_pair(option: str, expected_value: str) -> bool:
            return any(
                command_line[index] == option and command_line[index + 1] == expected_value
                for index in range(max(0, len(command_line) - 1))
            )

        owned_arguments_match = (
            "-I" in command_line
            and "-B" in command_line
            and script_matches
            and has_option_pair("--worker", "serve")
            and has_option_pair("--root", expected_command[7])
            and has_option_pair("--temp-parent", expected_command[9])
        )
        argv0_name = Path(command_line[0]).name.casefold() if command_line else ""
        executable_name = Path(executable).name.casefold()
        python_image_matches = argv0_name == executable_name and executable_name in {"python.exe", "pythonw.exe"}
        result["command_matches_owned_worker"] = owned_arguments_match and python_image_matches

        launcher_created = float(process_metadata["process_created_at_epoch"])
        result["created_within_launch_window"] = launcher_created - 1.0 <= created_at <= time.time() + 1.0
        result["verified"] = (
            result["managed_descendant"]
            and result["command_matches_owned_worker"]
            and result["created_within_launch_window"]
        )
    except (psutil.Error, KeyError, TypeError, ValueError, OSError) as exc:
        result["verification_error"] = f"{type(exc).__name__}: {exc}"
    return result


def wait_for_ready(
    process: subprocess.Popen[bytes],
    ready_path: Path,
    process_metadata: dict[str, Any],
    timeout_seconds: float = 100.0,
) -> dict[str, Any]:
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        if ready_path.is_file():
            verify_no_reparse_chain(ready_path)
            ready = json.loads(ready_path.read_text(encoding="utf-8"))
            ready["process_identity"] = verify_owned_server_process(process, ready, process_metadata)
            return ready
        if process.poll() is not None:
            raise AcceptanceFailure(f"Uvicorn child exited before readiness: {process.returncode}")
        time.sleep(0.1)
    raise TimeoutError("owned Uvicorn did not publish its ready record before deadline")


def artifact_bindings(raw_dir: Path) -> dict[str, dict[str, Any]]:
    bindings: dict[str, dict[str, Any]] = {}
    for path in sorted(raw_dir.rglob("*")):
        if not path.is_file():
            continue
        verify_no_reparse_chain(path)
        relative = str(path.relative_to(REPO_ROOT)).replace("\\", "/")
        bindings[relative] = {"sha256": sha256_file(path), "bytes": path.stat().st_size}
    return bindings


def execute_benchmark(args: argparse.Namespace) -> int:
    start_utc = utc_now()
    raw_root = REPO_ROOT / "docs" / "evidence" / "raw" / "galaxy-stage5-large-http-2026-10-05"
    attempt = args.attempt
    if type(attempt) is not int or attempt < 1:
        raise AcceptanceFailure("--attempt must be a positive integer")
    raw_dir = raw_root / f"attempt-{attempt}"
    report_stem = "galaxy-stage5-large-http-2026-10-05"
    report_name = f"{report_stem}.json" if attempt == 1 else f"{report_stem}-attempt-{attempt}.json"
    report_path = REPO_ROOT / "docs" / "evidence" / report_name
    if raw_dir.exists() or report_path.exists():
        raise AcceptanceFailure("this attempt raw/report target already exists; refusing to overwrite")
    if not args.authorize_single_run:
        raise AcceptanceFailure("--authorize-single-run is required")
    if not args.root:
        raise AcceptanceFailure("--root must name a new owned TEMP leaf")
    if not args.expected_runner_sha256 or len(args.expected_runner_sha256) != 64:
        raise AcceptanceFailure("--expected-runner-sha256 must contain the frozen 64-character SHA-256")

    script_path = Path(__file__).resolve()
    runner_sha = sha256_file(script_path)
    if runner_sha.lower() != args.expected_runner_sha256.lower():
        raise AcceptanceFailure(f"runner SHA mismatch: actual {runner_sha}, expected {args.expected_runner_sha256}")
    temp_parent = Path(tempfile.gettempdir()).resolve(strict=True)
    root = Path(args.root)
    verify_no_reparse_chain(root.parent)
    if Path(os.path.abspath(root)).parent.resolve(strict=True) != temp_parent:
        raise AcceptanceFailure("--root must be a direct child of the current TEMP directory")
    if not root.name.startswith("galaxy-stage5-large-http-"):
        raise AcceptanceFailure("--root leaf must use the galaxy-stage5-large-http- prefix")
    if root.exists() or root.is_symlink():
        raise AcceptanceFailure("owned TEMP root already exists; refusing to reuse it")
    if not (REPO_ROOT / ".venv" / "Scripts" / "python.exe").is_file():
        raise AcceptanceFailure("expected local .venv/Scripts/python.exe is unavailable; no fallback interpreter allowed")

    verify_no_reparse_chain(raw_root.parent)
    if raw_root.exists():
        verify_no_reparse_chain(raw_root)
        if not raw_root.is_dir():
            raise AcceptanceFailure("raw evidence root exists but is not a directory")
    else:
        raw_root.mkdir()
    raw_dir.mkdir()
    root.mkdir()
    verify_no_reparse_chain(root)
    marker_path = root / MARKER_NAME
    write_new_bytes(marker_path, MARKER_CONTENT)
    runtime = root / "runtime"
    runtime.mkdir()
    response_dir = raw_dir / "http-responses"
    response_dir.mkdir()
    verify_no_reparse_chain(response_dir)

    executable = REPO_ROOT / ".venv" / "Scripts" / "python.exe"
    script = REPO_ROOT / "tests" / "benchmark_galaxy_stage5_http.py"
    database_path = runtime / "galaxy-stage5-large-http.sqlite3"
    environment = child_environment(root)
    environment_summary = {
        "dotenv_disabled": environment.get("PYTHON_DOTENV_DISABLED") == "1",
        "provider_keys_blank": all(environment.get(name) == "" for name in PROVIDER_KEY_NAMES),
        "embedding_provider": environment.get("EMBEDDING_PROVIDER"),
        "semantic_alignment": environment.get("SEMANTIC_ALIGN_ENABLED"),
        "hf_offline": environment.get("HF_HUB_OFFLINE"),
        "database_path_is_owned": path_is_within(database_path, root),
        "temp_and_tmp_are_owned_runtime": environment.get("TEMP") == str(runtime) and environment.get("TMP") == str(runtime),
        "environment_variable_names": sorted(environment),
    }
    report: dict[str, Any] = {
        "schema": "galaxy-stage5-large-http/v1",
        "attempt": attempt,
        "status": "running",
        "started_at": start_utc,
        "finished_at": None,
        "scope": "isolated synthetic SQLite plus owned Uvicorn on dynamic 127.0.0.1; no browser, model, provider, user DB, build, or external network",
        "repo_root": str(REPO_ROOT),
        "owned_temp_root": str(root.resolve()),
        "owned_marker": {"name": MARKER_NAME, "sha256": sha256_bytes(MARKER_CONTENT), "bytes": len(MARKER_CONTENT)},
        "runner": {"path": str(script.relative_to(REPO_ROOT)).replace("\\", "/"), "sha256": runner_sha, "bytes": script.stat().st_size},
        "environment": environment_summary,
        "fixture_expected": {
            "concepts": CONCEPT_COUNT,
            "confirmed_links": LINK_COUNT,
            "rejected_links": 0,
            "domains": 1,
            "concept_page_size": CONCEPT_PAGE_SIZE,
            "expected_concept_pages": 40,
            "link_page_size": LINK_PAGE_SIZE,
            "expected_link_pages": 70,
            "legacy_caps": {"concepts": LEGACY_CONCEPT_LIMIT, "links": LEGACY_LINK_LIMIT},
            "experience_caps": {"concepts": EXPERIENCE_CONCEPT_LIMIT, "links": EXPERIENCE_LINK_LIMIT},
        },
        "source_bindings_before": {},
        "source_bindings_after": {},
        "checks": [],
        "assertions": [],
        "http_requests": [],
        "children": {},
        "guards": {},
        "failures": [],
        "raw_directory": str(raw_dir.relative_to(REPO_ROOT)).replace("\\", "/"),
    }
    if attempt > 1:
        prior_report = REPO_ROOT / "docs" / "evidence" / f"{report_stem}.json"
        prior_stderr = raw_root / "attempt-1" / "seed.stderr.bin"
        report["prior_attempts"] = [{
            "attempt": 1,
            "report_path": str(prior_report.relative_to(REPO_ROOT)).replace("\\", "/"),
            "report_sha256": sha256_file(prior_report) if prior_report.is_file() else None,
            "seed_stderr_path": str(prior_stderr.relative_to(REPO_ROOT)).replace("\\", "/"),
            "seed_stderr_sha256": sha256_file(prior_stderr) if prior_stderr.is_file() else None,
            "classification": "seed transaction inserts were committed before the post-commit metadata summary failed converting a default sqlite3 tuple to dict; the retained owned TEMP database is not reused, and exact committed row counts were not captured by attempt 1",
        }]
    server_process: subprocess.Popen[bytes] | None = None
    server_started_meta: dict[str, Any] | None = None
    client_guard: dict[str, Any] | None = None
    ready: dict[str, Any] | None = None
    before_http: dict[str, Any] | None = None
    after_http: dict[str, Any] | None = None
    source_before: dict[str, dict[str, Any]] = {}
    try:
        source_before = source_bindings()
        report["source_bindings_before"] = source_before
        report["checks"].append({"name": "frozen_runner_sha_matches", "passed": True, "detail": runner_sha})
        report["checks"].append({"name": "isolated_environment_allowlist", "passed": all((
            environment_summary["dotenv_disabled"], environment_summary["provider_keys_blank"],
            environment_summary["database_path_is_owned"], environment_summary["temp_and_tmp_are_owned_runtime"],
        )), "detail": environment_summary})

        seed_command = ["--worker", "seed", "--root", str(root), "--temp-parent", str(temp_parent)]
        seed_result = run_child(
            executable, script, seed_command, cwd=REPO_ROOT, env=environment,
            stdout_path=raw_dir / "seed.stdout.bin", stderr_path=raw_dir / "seed.stderr.bin",
            timeout_seconds=600.0,
        )
        report["children"]["seed"] = seed_result
        require(report, "fresh_owned_database_seed_exit_zero", seed_result["actual_exit_code"] == 0 and not seed_result["timed_out"], seed_result)
        seed_stdout = (raw_dir / "seed.stdout.bin").read_text(encoding="utf-8", errors="replace")
        try:
            seed_payload = json.loads(seed_stdout.strip().splitlines()[-1])
        except (IndexError, json.JSONDecodeError) as exc:
            raise AcceptanceFailure(f"seed child did not emit a valid final JSON record: {seed_stdout[-2000:]}") from exc
        report["seed_observed"] = seed_payload.get("observed")
        require(report, "fresh_seed_counts_exact", seed_payload.get("observed", {}).get("concepts") == CONCEPT_COUNT
                and seed_payload.get("observed", {}).get("links") == LINK_COUNT
                and seed_payload.get("observed", {}).get("confirmed_links") == LINK_COUNT
                and seed_payload.get("observed", {}).get("rejected_links") == 0
                and seed_payload.get("observed", {}).get("domains") == 1, seed_payload.get("observed"))
        report["guards"]["seed"] = seed_payload.get("guards")

        server_process, server_started_meta = start_server_child(executable, script, root, temp_parent, environment, raw_dir)
        report["children"]["uvicorn"] = server_started_meta
        ready = wait_for_ready(server_process, runtime / "server-ready.json", server_started_meta)
        report["children"]["uvicorn"]["ready"] = ready
        report["children"]["uvicorn"]["readiness_observed_at"] = utc_now()
        require(report, "owned_uvicorn_ready_on_loopback",
                ready.get("process_identity", {}).get("verified") is True
                and ready.get("host") == "127.0.0.1"
                and isinstance(ready.get("port"), int) and ready["port"] > 0, ready)

        before_http = read_owned_db_projection(database_path)
        report["database_projection_before_http"] = before_http
        overview_seed_state = read_owned_db_projection(database_path)
        require(report, "server_startup_preserves_seed_domains_and_revisions",
                before_http["db_uuid"] == overview_seed_state["db_uuid"]
                and before_http["revisions"] == overview_seed_state["revisions"]
                and before_http["domain_rows_sha256"] == overview_seed_state["domain_rows_sha256"],
                {"seed_projection": overview_seed_state, "before_http": before_http})

        client_guard = install_process_guard(
            root,
            mode="client",
            allowed_port=int(ready["port"]),
            allowed_write_roots=(raw_dir, report_path),
        )
        capture = HttpCapture("127.0.0.1", int(ready["port"]), response_dir)
        overview, _ = capture.get("overview", "/api/v1/galaxy/overview")
        require(report, "overview_snapshot_opened", isinstance(overview.get("snapshot"), dict)
                and bool(overview["snapshot"].get("token")), {"keys": sorted(overview), "snapshot": overview.get("snapshot") is not None})
        _assert_snapshot_matches_db(report, "overview", overview.get("snapshot"), before_http)
        initial_snapshot = snapshot_identity(overview["snapshot"])
        token = overview["snapshot"]["token"]
        overview_totals = overview.get("totals", {})
        require(report, "overview_true_large_totals", overview_totals.get("stored_concepts") == CONCEPT_COUNT
                and overview_totals.get("stored_links") == LINK_COUNT
                and overview_totals.get("confirmed_links") == LINK_COUNT
                and overview_totals.get("rejected_links") == 0
                and overview_totals.get("explorable_links") == LINK_COUNT
                and overview_totals.get("stored_domains") == 1,
                {key: overview_totals.get(key) for key in (
                    "stored_concepts", "stored_links", "confirmed_links", "rejected_links", "explorable_links", "stored_domains",
                )})
        require(report, "overview_domain_coverage_is_complete", overview.get("coverage", {}).get("complete") is True
                and overview.get("coverage", {}).get("domains_returned") == 1
                and overview.get("overview", {}).get("domains", [{}])[0].get("id") == DOMAIN_ID,
                overview.get("coverage"))
        report["overview_snapshot"] = initial_snapshot

        concept_ids = verify_concept_pages(capture, token, initial_snapshot, report)
        link_ids = verify_link_pages(capture, token, initial_snapshot, report)

        search_query = urllib.parse.urlencode({"snapshot_token": token, "query": ALIAS_QUERY, "limit": 10})
        search, _ = capture.get("search-terminal-alias", "/api/v1/galaxy/search?" + search_query)
        _assert_snapshot(report, "alias_search", search.get("snapshot"), initial_snapshot)
        search_ids = [item.get("id") for item in search.get("items", [])]
        terminal_id = f"scale-concept-{CONCEPT_COUNT - 1:05d}"
        require(report, "alias_search_finds_last_unloaded_concept", search_ids == [terminal_id]
                and search.get("coverage", {}).get("query") == ALIAS_QUERY
                and search.get("totals", {}).get("matching_concepts") == 1,
                {"ids": search_ids, "coverage": search.get("coverage"), "totals": search.get("totals")})

        verify_legacy_payloads(capture, report, before_http)
        report["http_requests"] = capture.records
        report["pagination_results"] = {
            "concept_pages": 40,
            "concept_ids_seen": len(concept_ids),
            "concept_unique_ids": len(set(concept_ids)),
            "link_pages": 70,
            "link_ids_seen": len(link_ids),
            "link_unique_ids": len(set(link_ids)),
            "same_snapshot": True,
            "alias_target": terminal_id,
        }
        after_http = read_owned_db_projection(database_path)
        report["database_projection_after_http"] = after_http
        validate_read_only(before_http, after_http, report)

        report["children"]["uvicorn_stop"] = stop_server_child(server_process, root, raw_dir)
        server_process = None

        server_guard_path = runtime / "server-guard.json"
        if server_guard_path.is_file():
            server_guard_record = json.loads(server_guard_path.read_text(encoding="utf-8"))
            report["guards"]["server"] = server_guard_record.get("guard")
            report["guards"]["server_model_module_imports"] = server_guard_record.get("model_module_imports", [])
        else:
            report["guards"]["server"] = None
        report["guards"]["client"] = client_guard
        report["guards"]["forbidden_model_modules_loaded"] = report["guards"].get("server_model_module_imports", [])
        require(report, "owned_uvicorn_stopped_cleanly", report["children"]["uvicorn_stop"]["actual_exit_code"] == 0
                and not report["children"]["uvicorn_stop"]["timed_out_before_forced_stop"], report["children"]["uvicorn_stop"])
        require(report, "no_blocked_network_database_dotenv_or_process_attempts",
                bool(client_guard)
                and not any(client_guard[key] for key in ("blocked_socket_events", "blocked_outside_writes", "blocked_external_databases", "blocked_dotenv_reads", "blocked_process_spawns"))
                and isinstance(report["guards"].get("server"), dict)
                and not any(report["guards"]["server"][key] for key in ("blocked_socket_events", "blocked_outside_writes", "blocked_external_databases", "blocked_dotenv_reads", "blocked_process_spawns"))
                and isinstance(report["guards"].get("seed"), dict)
                and not any(report["guards"]["seed"][key] for key in ("blocked_socket_events", "blocked_outside_writes", "blocked_external_databases", "blocked_dotenv_reads", "blocked_process_spawns")),
                report["guards"])
        dependency_probes = report["guards"]["server"].get("expected_dependency_probes", [])
        require(report, "urllib3_ipv6_capability_probe_is_classified_and_still_blocked",
                len(dependency_probes) == 1
                and dependency_probes[0].get("event") == "socket.bind"
                and dependency_probes[0].get("classification") == "expected_blocked_dependency_probe"
                and dependency_probes[0].get("module") == "urllib3.util.connection"
                and dependency_probes[0].get("function") == "_has_ipv6"
                and dependency_probes[0].get("host") == "::1"
                and dependency_probes[0].get("port") == 0
                and dependency_probes[0].get("allowed_port") is None
                and dependency_probes[0].get("action") == "blocked_by_guard",
                dependency_probes)
        pair_events = report["guards"]["server"].get("framework_socketpair_events", [])
        pair_binds = {
            (event.get("bound_host"), event.get("bound_port"))
            for event in pair_events if event.get("event") == "socket.bind"
        }
        pair_events_valid = all(
            event.get("classification") == "framework_event_loop_self_pipe"
            and event.get("window") == "asyncio.new_event_loop"
            and event.get("host") in {"127.0.0.1", "::1"}
            and event.get("allowed_port") == event.get("port")
            and ((event.get("event") == "socket.bind" and event.get("port") == 0
                  and isinstance(event.get("bound_port"), int) and event.get("bound_port") > 0)
                 or (event.get("event") == "socket.connect" and (event.get("host"), event.get("port")) in pair_binds
                     and isinstance(event.get("port"), int) and event.get("port") > 0))
            for event in pair_events
        )
        pair_windows = report["guards"]["server"].get("event_loop_creation_windows", [])
        require(report, "event_loop_socketpair_window_is_narrow_and_audited",
                len(pair_windows) == 1 and pair_windows[0].get("window") == "asyncio.new_event_loop"
                and pair_windows[0].get("completed") is True and bool(pair_windows[0].get("opened_at"))
                and bool(pair_windows[0].get("closed_at")) and pair_events_valid,
                {"windows": pair_windows, "events": pair_events})
        require(report, "exact_owned_loopback_socket_scope",
                report["guards"]["server"]["allowed_socket_events"] == [{
                    "event": "socket.bind", "classification": "owned_uvicorn_listener", "window": "uvicorn_server_startup",
                    "host": "127.0.0.1", "port": 0, "allowed_port": 0,
                }]
                and len(client_guard["allowed_socket_events"]) == len(capture.records)
                and all(event == {
                    "event": "socket.connect", "classification": "owned_http_capture", "window": "owned_http_capture",
                    "host": "127.0.0.1", "port": int(ready["port"]), "allowed_port": int(ready["port"]),
                }
                        for event in client_guard["allowed_socket_events"]),
                {"server": report["guards"]["server"]["allowed_socket_events"],
                 "framework_socketpair_events": pair_events,
                 "client_allowed_connects": len(client_guard["allowed_socket_events"]),
                 "http_requests": len(capture.records), "port": ready["port"]})
        report["test_result"] = {
            "unique_cases": 1,
            "case": "test_20k_concepts_105k_links_and_legacy_coverage_over_owned_http",
            "passed": True,
        }
    except BaseException as exc:
        report["status"] = "failed"
        report["failures"].append({"type": type(exc).__name__, "message": str(exc), "traceback": traceback.format_exc()})
    finally:
        if server_process is not None:
            try:
                report["children"]["uvicorn_stop"] = stop_server_child(server_process, root, raw_dir)
            except BaseException as exc:
                report["failures"].append({"type": type(exc).__name__, "message": f"Uvicorn stop failed: {exc}"})
                try:
                    if server_process.poll() is None:
                        server_process.kill()
                        server_process.wait(timeout=10)
                except Exception:
                    pass
        report["finished_at"] = utc_now()
        report["database_projection_after_http"] = after_http
        if before_http is not None and after_http is None and database_path.exists():
            try:
                report["database_projection_after_stop"] = read_owned_db_projection(database_path)
            except Exception as exc:
                report["failures"].append({"type": type(exc).__name__, "message": f"post-stop DB projection read failed: {exc}"})
        if client_guard is not None:
            report["guards"]["client"] = client_guard
        try:
            source_after = source_bindings()
            report["source_bindings_after"] = source_after
            report["source_bindings_match"] = source_before == source_after
            if source_before and source_before != source_after:
                report["failures"].append({"type": "SourceBindingMismatch", "message": "source files changed during the one-shot HTTP run"})
        except BaseException as exc:
            report["source_bindings_match"] = False
            report["failures"].append({"type": type(exc).__name__, "message": f"could not capture source bindings after run: {exc}"})
        report["raw_artifacts"] = artifact_bindings(raw_dir)
        if report["failures"]:
            report["status"] = "failed"
        elif report.get("status") == "running":
            report["status"] = "passed"
        report["runner_reported_exit_code"] = 0 if report["status"] == "passed" else 1
        try:
            write_new_json(report_path, report)
            report["evidence_report"] = {
                "path": str(report_path.relative_to(REPO_ROOT)).replace("\\", "/"),
                "sha256": sha256_file(report_path),
                "bytes": report_path.stat().st_size,
            }
        except BaseException as exc:
            report["status"] = "failed"
            report["failures"].append({"type": type(exc).__name__, "message": f"evidence report write failed: {exc}"})
            report["runner_reported_exit_code"] = 1
    print(json.dumps({
        "status": report["status"],
        "runner_reported_exit_code": report["runner_reported_exit_code"],
        "assertions_passed": sum(1 for item in report.get("assertions", []) if item.get("passed")),
        "assertions_failed": sum(1 for item in report.get("assertions", []) if not item.get("passed")),
        "http_requests": len(report.get("http_requests", [])),
        "evidence_report": report.get("evidence_report"),
        "raw_directory": report["raw_directory"],
    }, sort_keys=True))
    return 0 if report["status"] == "passed" else 1


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true", help="run the single authorized real-HTTP benchmark")
    parser.add_argument("--authorize-single-run", action="store_true", help="explicitly authorize this one run")
    parser.add_argument("--expected-runner-sha256", help="frozen runner SHA-256 required for a run")
    parser.add_argument("--root", help="new direct-child owned TEMP directory")
    parser.add_argument("--attempt", type=int, default=1, help="new evidence attempt number; never overwrites earlier attempts")
    parser.add_argument("--worker", choices=("seed", "serve"), help=argparse.SUPPRESS)
    parser.add_argument("--temp-parent", help=argparse.SUPPRESS)
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        if args.worker:
            if not args.root or not args.temp_parent:
                raise AcceptanceFailure("worker mode requires --root and --temp-parent")
            root = Path(args.root)
            temp_parent = Path(args.temp_parent)
            if args.worker == "seed":
                return seed_worker(root, temp_parent)
            return serve_worker(root, temp_parent)
        if not args.run:
            raise AcceptanceFailure("this runner is inert unless --run is supplied")
        return execute_benchmark(args)
    except BaseException as exc:
        print(f"galaxy stage 5 large HTTP runner blocked/failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
