"""Isolated production-router, legacy-coverage, and refresh-queue contracts."""

from __future__ import annotations

import importlib.abc
import hashlib
import ipaddress
import json
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from unittest.mock import patch


_PROVIDER_IMPORTS = (
    "openai", "anthropic", "google.generativeai", "google.genai", "torch",
    "transformers", "sentence_transformers", "huggingface_hub",
    "langchain_openai", "langchain_anthropic", "tavily",
)
_PROVIDER_ENV = (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL",
    "OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_BASE_URL",
    "QWEN_API_KEY", "QWEN_BASE_URL", "DASHSCOPE_API_KEY", "DASHSCOPE_BASE_URL",
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GEMINI_BASE_URL", "MODEL_VAULT_KEY",
    "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
)
_ENV_NAMES = _PROVIDER_ENV + (
    "DATABASE_PATH", "PYTHON_DOTENV_DISABLED", "EMBEDDING_PROVIDER",
    "SEMANTIC_ALIGN_ENABLED", "CONCEPT_LLM_DISAMBIGUATION", "HF_HUB_OFFLINE",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN", "TRANSFORMERS_OFFLINE", "CONCEPT_LINK_MIN_CONFIDENCE",
)
_ENV_MISSING = object()
_ORIGINAL_ENV: dict[str, str | object] = {}
_GUARD_COUNTS = {"blocked_provider_imports": [], "blocked_network": 0}


_GUARDED_CHILD_BOOTSTRAP = r'''
import importlib.abc, ipaddress, json, os, socket, sqlite3, sys, time
from pathlib import Path
from urllib.parse import unquote, urlsplit

repo_root, owned_root, database_path, *child_args = sys.argv[1:]
owned_root = Path(owned_root).resolve(strict=True)
database_path = str(Path(database_path).resolve(strict=False))
guard_counts = {"blocked_network": 0, "blocked_provider_imports": [], "blocked_outside_sqlite": 0}
os.environ["DATABASE_PATH"] = database_path
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
for key in ("DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MOONSHOT_BASE_URL",
            "MOONSHOT_RESPONSES_URL", "OPENAI_API_KEY", "OPENAI_BASE_URL",
            "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_BASE_URL", "QWEN_API_KEY",
            "QWEN_BASE_URL", "DASHSCOPE_API_KEY", "DASHSCOPE_BASE_URL", "GEMINI_API_KEY",
            "GOOGLE_API_KEY", "GOOGLE_GEMINI_BASE_URL", "MODEL_VAULT_KEY", "TAVILY_API_KEY",
            "OPEN_METEO_API_KEY"):
    os.environ[key] = ""
os.environ.update({"EMBEDDING_PROVIDER": "ngram", "SEMANTIC_ALIGN_ENABLED": "0",
                   "CONCEPT_LLM_DISAMBIGUATION": "0", "HF_HUB_OFFLINE": "1",
                   "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1", "TRANSFORMERS_OFFLINE": "1"})
sys.path.insert(0, repo_root)

def _loopback(host):
    if isinstance(host, bytes):
        host = host.decode("ascii", errors="ignore")
    text = str(host).strip().lower()
    if text == "localhost":
        return True
    try:
        return ipaddress.ip_address(text.split("%", 1)[0]).is_loopback
    except ValueError:
        return False

def _blocked_socket(sock, address):
    host = address[0] if isinstance(address, tuple) and address else address
    if not _loopback(host):
        guard_counts["blocked_network"] += 1
        raise OSError("non-loopback network access is forbidden in Stage 5 child")
    return _saved_socket_connect(sock, address)

def _blocked_socket_ex(sock, address):
    host = address[0] if isinstance(address, tuple) and address else address
    if not _loopback(host):
        guard_counts["blocked_network"] += 1
        raise OSError("non-loopback network access is forbidden in Stage 5 child")
    return _saved_socket_connect_ex(sock, address)

_saved_socket_connect = socket.socket.connect
_saved_socket_connect_ex = socket.socket.connect_ex
_saved_create_connection = socket.create_connection
_saved_getaddrinfo = socket.getaddrinfo
socket.socket.connect = _blocked_socket
socket.socket.connect_ex = _blocked_socket_ex
def _blocked_create_connection(address, *args, **kwargs):
    host = address[0] if isinstance(address, tuple) and address else address
    if not _loopback(host):
        guard_counts["blocked_network"] += 1
        raise OSError("non-loopback network access is forbidden in Stage 5 child")
    return _saved_create_connection(address, *args, **kwargs)
def _blocked_getaddrinfo(host, *args, **kwargs):
    if not _loopback(host):
        guard_counts["blocked_network"] += 1
        raise OSError("DNS/network access is forbidden in Stage 5 child")
    return _saved_getaddrinfo(host, *args, **kwargs)
socket.create_connection = _blocked_create_connection
socket.getaddrinfo = _blocked_getaddrinfo

class _BlockProviders(importlib.abc.MetaPathFinder):
    blocked = ("openai", "anthropic", "google.generativeai", "google.genai", "torch",
               "transformers", "sentence_transformers", "huggingface_hub", "langchain_openai",
               "langchain_anthropic", "tavily")
    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == name or fullname.startswith(name + ".") for name in self.blocked):
            guard_counts["blocked_provider_imports"].append(fullname)
            raise ImportError("provider import is forbidden in Stage 5 child")
        return None
sys.meta_path.insert(0, _BlockProviders())

_saved_sqlite_connect = sqlite3.connect
def _guard_sqlite_path(database):
    if isinstance(database, (str, bytes, os.PathLike)):
        raw = os.fsdecode(database)
        if raw in ("", ":memory:"):
            return
        if raw.startswith("file:"):
            parsed = urlsplit(raw)
            raw = unquote(parsed.path)
            if os.name == "nt" and len(raw) >= 3 and raw[0] == "/" and raw[2] == ":":
                raw = raw[1:]
        target = Path(raw).resolve(strict=False)
        try:
            target.relative_to(owned_root)
        except ValueError as exc:
            guard_counts["blocked_outside_sqlite"] += 1
            raise OSError("SQLite access outside the owned Stage 5 root is forbidden") from exc
def _guarded_sqlite_connect(database, *args, **kwargs):
    _guard_sqlite_path(database)
    return _saved_sqlite_connect(database, *args, **kwargs)
sqlite3.connect = _guarded_sqlite_connect
'''


def _guarded_child_script(body: str) -> str:
    return _GUARDED_CHILD_BOOTSTRAP + "\n" + body


def _child_environment(database_path: Path) -> dict[str, str]:
    env = dict(os.environ)
    env["DATABASE_PATH"] = str(database_path)
    env["PYTHON_DOTENV_DISABLED"] = "1"
    for name in _PROVIDER_ENV:
        env[name] = ""
    env.update({
        "EMBEDDING_PROVIDER": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
    })
    return env


def _is_reparse(path: Path) -> bool:
    try:
        attributes = int(getattr(path.lstat(), "st_file_attributes", 0))
    except OSError:
        return True
    return path.is_symlink() or bool(attributes & 0x400)


def _is_loopback(host: Any) -> bool:
    if isinstance(host, bytes):
        host = host.decode("ascii", errors="ignore")
    text = str(host).strip().lower()
    if text == "localhost":
        return True
    try:
        return ipaddress.ip_address(text.split("%", 1)[0]).is_loopback
    except ValueError:
        return False


def _owned_root_before_app_import() -> Path:
    root_value = os.environ.get("GALAXY_STAGE5_INTEGRATION_TEST_ROOT", "")
    marker_value = os.environ.get("GALAXY_STAGE5_INTEGRATION_TEST_MARKER", "")
    if not root_value or not marker_value:
        raise RuntimeError("runner must provide the owned Stage 5 integration TEMP root and marker")
    raw_root = Path(root_value)
    raw_marker = Path(marker_value)
    expected_marker = raw_root / ".galaxy-stage5-integration-owned"
    if (not raw_root.is_absolute() or not raw_root.exists() or not raw_root.is_dir()
            or not raw_marker.is_absolute()
            or os.path.normcase(str(raw_marker)) != os.path.normcase(str(expected_marker))):
        raise RuntimeError("Stage 5 integration root/marker path is invalid")
    temp_root = Path(tempfile.gettempdir()).resolve(strict=True)
    root = raw_root.resolve(strict=True)
    try:
        root.relative_to(temp_root)
    except ValueError as exc:
        raise RuntimeError("Stage 5 integration root must be under OS TEMP") from exc
    if len(str(root)) > 160:
        raise RuntimeError("Stage 5 integration root is too long for isolated SQLite paths")
    cursor = raw_root
    while os.path.normcase(str(cursor)) != os.path.normcase(str(temp_root)):
        if _is_reparse(cursor):
            raise RuntimeError("Stage 5 integration root parents cannot be reparse points")
        parent = cursor.parent
        if parent == cursor:
            raise RuntimeError("Stage 5 integration root is not below OS TEMP")
        cursor = parent
    if (_is_reparse(raw_marker) or not raw_marker.is_file()
            or raw_marker.read_text(encoding="utf-8") != "galaxy-stage5-integration-owned-v1"):
        raise RuntimeError("Stage 5 integration ownership marker is missing or invalid")
    return root


_OWNED_ROOT = _owned_root_before_app_import()


class _BlockedProviderFinder(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname: str, path=None, target=None):
        if any(fullname == item or fullname.startswith(item + ".") for item in _PROVIDER_IMPORTS):
            _GUARD_COUNTS["blocked_provider_imports"].append(fullname)
            raise ImportError(f"offline Stage 5 integration test blocked provider import: {fullname}")
        return None


def _install_offline_guards() -> None:
    global _ORIGINAL_ENV
    _ORIGINAL_ENV = {name: os.environ.get(name, _ENV_MISSING) for name in _ENV_NAMES}
    for name in _PROVIDER_ENV:
        os.environ[name] = ""
    os.environ.update({
        "PYTHON_DOTENV_DISABLED": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
        "CONCEPT_LINK_MIN_CONFIDENCE": "0.6",
    })
    finder = _BlockedProviderFinder()
    sys.meta_path.insert(0, finder)
    _install_offline_guards.finder = finder
    _install_offline_guards.saved = {
        "connect": socket.socket.connect,
        "connect_ex": socket.socket.connect_ex,
        "create_connection": socket.create_connection,
        "getaddrinfo": socket.getaddrinfo,
    }

    def blocked_connect(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if _is_loopback(host):
            return _install_offline_guards.saved["connect"](sock, address)
        _GUARD_COUNTS["blocked_network"] += 1
        raise OSError("non-loopback network access is forbidden in Stage 5 integration tests")

    def blocked_connect_ex(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if _is_loopback(host):
            return _install_offline_guards.saved["connect_ex"](sock, address)
        _GUARD_COUNTS["blocked_network"] += 1
        raise OSError("non-loopback network access is forbidden in Stage 5 integration tests")

    def blocked_create_connection(address, *args, **kwargs):
        host = address[0] if isinstance(address, tuple) and address else address
        if _is_loopback(host):
            return _install_offline_guards.saved["create_connection"](address, *args, **kwargs)
        _GUARD_COUNTS["blocked_network"] += 1
        raise OSError("non-loopback network access is forbidden in Stage 5 integration tests")

    def blocked_getaddrinfo(host, *args, **kwargs):
        if _is_loopback(host):
            return _install_offline_guards.saved["getaddrinfo"](host, *args, **kwargs)
        _GUARD_COUNTS["blocked_network"] += 1
        raise OSError("DNS/network access is forbidden in Stage 5 integration tests")

    socket.socket.connect = blocked_connect
    socket.socket.connect_ex = blocked_connect_ex
    socket.create_connection = blocked_create_connection
    socket.getaddrinfo = blocked_getaddrinfo


def _restore_offline_guards() -> None:
    finder = getattr(_install_offline_guards, "finder", None)
    if finder in sys.meta_path:
        sys.meta_path.remove(finder)
    saved = getattr(_install_offline_guards, "saved", {})
    if saved:
        socket.socket.connect = saved["connect"]
        socket.socket.connect_ex = saved["connect_ex"]
        socket.create_connection = saved["create_connection"]
        socket.getaddrinfo = saved["getaddrinfo"]
    for name, value in _ORIGINAL_ENV.items():
        if value is _ENV_MISSING:
            os.environ.pop(name, None)
        else:
            os.environ[name] = str(value)


class GalaxyStage5Integration(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        _install_offline_guards()
        cls.db_path = str(_OWNED_ROOT / "stage5.sqlite3")
        if Path(cls.db_path).exists():
            raise RuntimeError("refusing to reuse an existing Stage 5 integration database")
        os.environ["DATABASE_PATH"] = cls.db_path

        from fastapi.testclient import TestClient

        from app.config import config
        from app.memory import database
        from app.services import domain_refresh_jobs, jobs
        from app.web.server import create_app

        if Path(config.DATABASE_PATH).resolve(strict=False) != Path(cls.db_path).resolve(strict=False):
            raise RuntimeError("app.config did not bind to the owned Stage 5 integration database")
        config.DATABASE_PATH = cls.db_path
        cls.config = config
        cls.database = database
        cls.jobs = jobs
        cls.domain_jobs = domain_refresh_jobs
        cls.TestClient = TestClient
        cls.create_app = staticmethod(create_app)
        cls.repo_root = Path(__file__).resolve().parents[1]
        cls._original_database_path = config.DATABASE_PATH
        database.init_db()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.config.DATABASE_PATH = cls._original_database_path
        _restore_offline_guards()

    def _connect(self):
        return self.database.get_connection(self.db_path)

    def _seed(self) -> None:
        with closing(self._connect()) as conn:
            conn.executemany(
                """INSERT INTO domains
                   (id,name,color,concept_count,owner_kind,generated_key)
                   VALUES(?,?,?,0,?,NULL)""",
                [
                    ("legacy-domain", "Legacy", "#334455", "legacy"),
                    ("custom-domain", "Custom", "#445566", "custom"),
                ],
            )
            conn.executemany(
                """INSERT INTO concepts
                   (id,canonical_label,summary,domain_id,mention_count)
                   VALUES(?,?,?,?,?)""",
                [
                    ("c-alpha", "Alpha", "synthetic A", None, 2),
                    ("c-beta", "Beta", "synthetic B", None, 1),
                    ("c-legacy", "Legacy concept", "legacy", "legacy-domain", 0),
                    ("c-custom", "Custom concept", "custom", "custom-domain", 0),
                    ("c-dangling", "Dangling concept", "dangling", "missing-domain", 0),
                ],
            )
            conn.execute(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES('l-alpha-beta','c-alpha','c-beta','related',0.95,'[]','synthetic','confirmed')"""
            )
            conn.commit()

    def _metadata(self) -> dict[str, Any]:
        with closing(self._connect()) as conn:
            row = conn.execute(
                """SELECT db_uuid,data_revision,semantic_revision,domain_input_revision
                   FROM knowledge_db_metadata WHERE singleton_id=1"""
            ).fetchone()
            return {key: row[key] for key in row.keys()}

    def _memberships(self) -> dict[str, str | None]:
        with closing(self._connect()) as conn:
            return {
                str(row["id"]): row["domain_id"]
                for row in conn.execute(
                    "SELECT id,domain_id FROM concepts ORDER BY id"
                )
            }

    def _child_command(self, script: str, database_path: Path, *args: str) -> list[str]:
        return [
            sys.executable, "-I", "-B", "-c", script,
            str(self.repo_root), str(_OWNED_ROOT), str(database_path), *args,
        ]

    def test_real_owned_process_restart_waits_for_natural_lease_expiry(self) -> None:
        """Hard-kill a real worker, then let a fresh process reconcile its expired lease."""
        case_root = _OWNED_ROOT / "hard-restart-real"
        case_root.mkdir()
        database_path = case_root / "hard-restart.sqlite3"
        accepted_path = case_root / "accepted.json"
        compute_path = case_root / "compute-entered.json"
        baseline_path = case_root / "seed-projection.json"
        timeline_path = case_root / "timeline.json"
        a_stdout = case_root / "child-a.stdout.bin"
        a_stderr = case_root / "child-a.stderr.bin"
        b_stdout = case_root / "child-b.stdout.bin"
        b_stderr = case_root / "child-b.stderr.bin"
        a_exit = case_root / "child-a.exitcode.txt"
        b_exit = case_root / "child-b.exitcode.txt"
        self.assertFalse(database_path.exists())

        def utc_time(epoch: float | None = None) -> dict[str, Any]:
            value = time.time() if epoch is None else float(epoch)
            return {
                "unix_seconds": value,
                "utc": datetime.fromtimestamp(value, timezone.utc).isoformat().replace("+00:00", "Z"),
            }

        def write_timeline() -> None:
            temporary = timeline_path.with_suffix(".tmp")
            temporary.write_text(
                json.dumps(timeline, ensure_ascii=False, sort_keys=True, indent=2),
                encoding="utf-8",
            )
            os.replace(temporary, timeline_path)

        timeline: dict[str, Any] = {
            "selector": "test_galaxy_stage5_integration.GalaxyStage5Integration."
                        "test_real_owned_process_restart_waits_for_natural_lease_expiry",
            "test_source_sha256_at_start": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "python_executable": sys.executable,
            "child_python_flags": ["-I", "-B", "-c"],
            "repository_root": str(self.repo_root),
            "owned_root": str(_OWNED_ROOT),
            "database_path": str(database_path),
            "seed_projection_path": str(baseline_path),
            "lease_sql_mutations_by_parent": 0,
            "parent_started_at": utc_time(),
        }
        write_timeline()

        child_a = _guarded_child_script(r'''
from pathlib import Path
from app.memory import database
from fastapi.testclient import TestClient
from app.services import domain_refresh
from app.web.server import create_app

accepted_path = Path(child_args[0])
compute_path = Path(child_args[1])
baseline_path = Path(child_args[2])
database.init_db()
conn = database.get_connection(database_path)
try:
    conn.execute("BEGIN IMMEDIATE")
    conn.executemany(
        """INSERT INTO domains (id,name,color,concept_count,owner_kind,generated_key)
           VALUES(?,?,?,?,?,?)""",
        [("domain-generated", "Generated seed", "#345678", 1, "generated", "seed-generated-key"),
         ("domain-custom", "Custom seed", "#456789", 1, "custom", None),
         ("domain-legacy", "Legacy seed", "#56789a", 1, "legacy", None)],
    )
    conn.executemany(
        """INSERT INTO concepts (id,canonical_label,summary,domain_id,mention_count)
           VALUES(?,?,?,?,?)""",
        [("concept-generated", "Generated concept", "seed", "domain-generated", 1),
         ("concept-custom", "Custom concept", "seed", "domain-custom", 1),
         ("concept-legacy", "Legacy concept", "seed", "domain-legacy", 1),
         ("concept-free", "Free concept", "seed", None, 2)],
    )
    conn.execute(
        """INSERT INTO concept_links
           (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
           VALUES('link-seed','concept-generated','concept-free','related',0.9,'[]','synthetic','confirmed')"""
    )
    conn.commit()
finally:
    conn.close()
def db_projection():
    with sqlite3.connect(database_path) as conn:
        return {
            "metadata": list(conn.execute(
                "SELECT db_uuid,data_revision,semantic_revision,domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()),
            "domains": [list(row) for row in conn.execute(
                "SELECT id,name,color,concept_count,owner_kind,generated_key FROM domains ORDER BY id"
            )],
            "concepts": [list(row) for row in conn.execute(
                "SELECT id,canonical_label,summary,domain_id,mention_count FROM concepts ORDER BY id"
            )],
            "links": [list(row) for row in conn.execute(
                "SELECT id,from_concept,to_concept,relation_type,confidence,evidence,source,status "
                "FROM concept_links ORDER BY id"
            )],
        }
baseline_path.write_text(json.dumps(db_projection(), sort_keys=True), encoding="utf-8")
def block_only_pure_compute(snapshot):
    compute_path.write_text(json.dumps({"entered": True, "epoch": time.time(),
                                       "guards": guard_counts}), encoding="utf-8")
    while True:
        time.sleep(0.2)
domain_refresh.compute_domain_plan = block_only_pure_compute
with TestClient(create_app(), raise_server_exceptions=False) as client:
    response = client.post("/api/v1/galaxy/domains/refresh", params={"timeout_seconds": 180})
    payload = response.json()
    if response.status_code != 202 or not payload.get("ok"):
        raise RuntimeError("real domain refresh submit failed: " + json.dumps(payload))
    temporary = accepted_path.with_suffix(".tmp")
    temporary.write_text(json.dumps({"status_code": response.status_code,
                                     "accepted_epoch": time.time(),
                                     "run": payload["data"]}), encoding="utf-8")
    os.replace(temporary, accepted_path)
    while True:
        time.sleep(0.2)
''')

        child_b = _guarded_child_script(r'''
from fastapi.testclient import TestClient
from app.services import jobs
from app.web.server import create_app

run_id = child_args[0]
def no_replay(*args, **kwargs):
    raise AssertionError("GET attempted to dispatch or replay a domain job")
jobs.start_job = no_replay
def db_projection():
    with sqlite3.connect(database_path) as conn:
        return {
            "metadata": list(conn.execute(
                "SELECT db_uuid,data_revision,semantic_revision,domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()),
            "domains": [list(row) for row in conn.execute(
                "SELECT id,name,color,concept_count,owner_kind,generated_key FROM domains ORDER BY id"
            )],
            "concepts": [list(row) for row in conn.execute(
                "SELECT id,canonical_label,summary,domain_id,mention_count FROM concepts ORDER BY id"
            )],
            "links": [list(row) for row in conn.execute(
                "SELECT id,from_concept,to_concept,relation_type,confidence,evidence,source,status "
                "FROM concept_links ORDER BY id"
            )],
        }
with TestClient(create_app(), raise_server_exceptions=False) as client:
    before = db_projection()
    memory_jobs_before = len(jobs._jobs)
    response = client.get("/api/v1/galaxy/domains/refresh/" + run_id)
    if response.status_code != 200:
        raise RuntimeError("fresh-process GET failed: " + response.text)
    run = response.json()["data"]
    after = db_projection()
    memory_jobs_after = len(jobs._jobs)
    result = {"status": run["status"], "error_code": run["error_code"],
              "memory_jobs_before": memory_jobs_before, "memory_jobs_after": memory_jobs_after,
              "before": before, "after": after, "guards": guard_counts}
    if run["status"] != "interrupted" or run["error_code"] != "runtime_lease_expired":
        raise AssertionError("expired old runtime was not reconciled as interrupted: " + json.dumps(result))
    if memory_jobs_before != 0 or memory_jobs_after != 0 or before != after:
        raise AssertionError("fresh process replayed or changed domain data: " + json.dumps(result))
    if guard_counts != {"blocked_network": 0, "blocked_provider_imports": [],
                        "blocked_outside_sqlite": 0}:
        raise AssertionError("child guards observed blocked access: " + json.dumps(result))
    print(json.dumps(result, sort_keys=True))
''')

        a_command = self._child_command(
            child_a, database_path, str(accepted_path), str(compute_path), str(baseline_path),
        )
        process: subprocess.Popen[bytes] | None = None
        child_returncode: int | None = None
        with a_stdout.open("wb") as stdout_file, a_stderr.open("wb") as stderr_file:
            timeline["child_a"] = {
                "role": "real_api_submit_and_block_inside_pure_compute",
                "pid_before_spawn": None,
                "started_at": utc_time(),
                "script_sha256": hashlib.sha256(child_a.encode("utf-8")).hexdigest(),
                "command_executable": a_command[0],
                "command_flags": a_command[1:3],
                "arguments": a_command[5:],
                "stdout_path": str(a_stdout),
                "stderr_path": str(a_stderr),
                "expected_kill_exit_code": 1,
            }
            process = subprocess.Popen(
                a_command,
                cwd=str(_OWNED_ROOT), env=_child_environment(database_path),
                stdout=stdout_file, stderr=stderr_file,
            )
            timeline["child_a"]["pid"] = process.pid
            write_timeline()
            try:
                deadline = time.monotonic() + 50.0
                while time.monotonic() < deadline:
                    if process.poll() is not None:
                        self.fail(
                            "child A exited before reaching compute barrier: "
                            + a_stderr.read_bytes().decode("utf-8", errors="replace")
                        )
                    if accepted_path.is_file() and compute_path.is_file():
                        break
                    time.sleep(0.05)
                self.assertTrue(accepted_path.is_file(), "child A did not submit a real domain run")
                self.assertTrue(compute_path.is_file(), "real worker never entered pure compute")
                accepted = json.loads(accepted_path.read_text(encoding="utf-8"))
                self.assertEqual(accepted["status_code"], 202)
                self.assertTrue(baseline_path.is_file(), "child A failed to seed the synthetic baseline")
                baseline = json.loads(baseline_path.read_text(encoding="utf-8"))
                self.assertEqual(
                    [item[4] for item in baseline["domains"]],
                    ["custom", "generated", "legacy"],
                )
                timeline["accepted_at"] = utc_time(accepted["accepted_epoch"])
                timeline["compute_entered_at"] = utc_time(
                    json.loads(compute_path.read_text(encoding="utf-8"))["epoch"]
                )
                timeline["seed_projection"] = {
                    "domains": len(baseline["domains"]),
                    "concepts": len(baseline["concepts"]),
                    "links": len(baseline["links"]),
                    "sha256": hashlib.sha256(baseline_path.read_bytes()).hexdigest(),
                    "size_bytes": baseline_path.stat().st_size,
                }
                self.assertEqual(json.loads(compute_path.read_text(encoding="utf-8"))["guards"], {
                    "blocked_network": 0, "blocked_provider_imports": [],
                    "blocked_outside_sqlite": 0,
                })
                run_id = accepted["run"]["run_id"]
                timeline["run_id"] = run_id
                self.assertFalse(accepted["run"].get("database_path"))
                self.assertFalse(accepted["run"].get("generic_job_id"))

                with closing(sqlite3.connect(database_path)) as conn:
                    conn.row_factory = sqlite3.Row
                    row = conn.execute(
                        """SELECT r.status,r.runtime_id,r.deadline_at,r.owner_lease_expires_at,
                                  l.lease_expires_at
                           FROM domain_refresh_runs r
                           JOIN domain_refresh_runtime_leases l
                             ON l.runtime_id=r.runtime_id AND l.database_path=r.database_path
                           WHERE r.run_id=?""",
                        (run_id,),
                    ).fetchone()
                    self.assertIsNotNone(row)
                    self.assertEqual(row["status"], "running")
                    self.assertGreater(float(row["deadline_at"]), time.time() + 60.0)
                    self.assertGreater(float(row["owner_lease_expires_at"]),
                                       float(row["lease_expires_at"]))
                    lease_expires_at = float(row["lease_expires_at"])
                    running_observed_at = time.time()
                    timeline["running_observation"] = {
                        "status": str(row["status"]),
                        "observed_at": utc_time(running_observed_at),
                        "deadline_at": utc_time(float(row["deadline_at"])),
                        "owner_lease_expires_at": utc_time(float(row["owner_lease_expires_at"])),
                        "runtime_lease_expires_at": utc_time(lease_expires_at),
                        "runtime_lease_remaining_seconds": lease_expires_at - running_observed_at,
                    }
                    timeline["child_a"]["compute_barrier_path"] = str(compute_path)
                    write_timeline()

                timeline["child_a"]["kill_requested_at"] = utc_time()
                process.kill()
                child_returncode = process.wait(timeout=10.0)
                timeline["child_a"]["exit_code"] = child_returncode
                timeline["child_a"]["exited_at"] = utc_time()
                write_timeline()
                self.assertNotEqual(child_returncode, 0, "child A was expected to be hard-terminated")
            finally:
                if process.poll() is None:
                    process.kill()
                    process.wait(timeout=10.0)
                if child_returncode is None:
                    child_returncode = process.returncode
        a_exit.write_text(str(child_returncode), encoding="ascii")
        timeline["child_a"]["exit_code_artifact"] = str(a_exit)

        with closing(sqlite3.connect(database_path)) as conn:
            row = conn.execute(
                "SELECT status FROM domain_refresh_runs WHERE run_id=?",
                (run_id,),
            ).fetchone()
            self.assertEqual(row[0], "running", "hard kill itself must not fake durable completion")
        timeline["after_kill_before_expiry"] = {
            "observed_at": utc_time(),
            "durable_status": "running",
            "runtime_lease_sql_writes": 0,
        }
        write_timeline()

        natural_wait_started_epoch = time.time()
        natural_wait_started = time.monotonic()
        timeline["natural_lease_wait"] = {
            "started_at": utc_time(natural_wait_started_epoch),
            "target_lease_expiry": utc_time(lease_expires_at),
            "completed_at": None,
            "elapsed_seconds": None,
            "parent_lease_sql_writes": 0,
        }
        write_timeline()
        while time.time() < lease_expires_at + 0.1:
            remaining = lease_expires_at + 0.1 - time.time()
            time.sleep(min(0.25, max(0.01, remaining)))
        natural_wait_seconds = time.monotonic() - natural_wait_started
        self.assertGreater(natural_wait_seconds, 0.0)
        timeline["natural_lease_wait"]["completed_at"] = utc_time()
        timeline["natural_lease_wait"]["elapsed_seconds"] = natural_wait_seconds
        write_timeline()

        with closing(sqlite3.connect(database_path)) as conn:
            row = conn.execute(
                """SELECT r.status,l.lease_expires_at
                   FROM domain_refresh_runs r
                   JOIN domain_refresh_runtime_leases l ON l.runtime_id=r.runtime_id
                   WHERE r.run_id=?""",
                (run_id,),
            ).fetchone()
            self.assertEqual(row[0], "running")
            self.assertLessEqual(float(row[1]), time.time())

        b_command = self._child_command(child_b, database_path, run_id)
        timeline["child_b"] = {
            "role": "fresh_process_get_after_natural_runtime_lease_expiry",
            "started_at": utc_time(),
            "script_sha256": hashlib.sha256(child_b.encode("utf-8")).hexdigest(),
            "command_executable": b_command[0],
            "command_flags": b_command[1:3],
            "arguments": b_command[5:],
            "stdout_path": str(b_stdout),
            "stderr_path": str(b_stderr),
        }
        write_timeline()
        completed_b = subprocess.run(
            b_command,
            cwd=str(_OWNED_ROOT), env=_child_environment(database_path),
            capture_output=True, timeout=35.0, check=False,
        )
        b_stdout.write_bytes(completed_b.stdout)
        b_stderr.write_bytes(completed_b.stderr)
        b_exit.write_text(str(completed_b.returncode), encoding="ascii")
        b_stdout_text = completed_b.stdout.decode("utf-8", errors="replace")
        b_stderr_text = completed_b.stderr.decode("utf-8", errors="replace")
        timeline["child_b"].update({
            "exit_code": completed_b.returncode,
            "completed_at": utc_time(),
            "exit_code_artifact": str(b_exit),
            "stdout_sha256": hashlib.sha256(completed_b.stdout).hexdigest(),
            "stdout_size_bytes": len(completed_b.stdout),
            "stderr_sha256": hashlib.sha256(completed_b.stderr).hexdigest(),
            "stderr_size_bytes": len(completed_b.stderr),
        })
        timeline["test_source_sha256_at_finish"] = hashlib.sha256(
            Path(__file__).read_bytes()
        ).hexdigest()
        write_timeline()
        self.assertEqual(completed_b.returncode, 0, b_stderr_text)
        child_b_result = json.loads(b_stdout_text.strip().splitlines()[-1])
        timeline["child_b_result"] = child_b_result
        write_timeline()
        self.assertEqual(child_b_result["status"], "interrupted")
        self.assertEqual(child_b_result["error_code"], "runtime_lease_expired")
        self.assertEqual(child_b_result["memory_jobs_before"], 0)
        self.assertEqual(child_b_result["memory_jobs_after"], 0)
        self.assertEqual(child_b_result["before"], child_b_result["after"])
        self.assertEqual(child_b_result["guards"], {
            "blocked_network": 0, "blocked_provider_imports": [],
            "blocked_outside_sqlite": 0,
        })
        self.assertEqual(baseline, child_b_result["before"])
        timeline["final_assertions"] = {
            "B_status": child_b_result["status"],
            "B_error_code": child_b_result["error_code"],
            "before_equals_seed": child_b_result["before"] == baseline,
            "before_equals_after": child_b_result["before"] == child_b_result["after"],
            "memory_jobs_before_and_after": [
                child_b_result["memory_jobs_before"], child_b_result["memory_jobs_after"],
            ],
            "guards": child_b_result["guards"],
            "parent_lease_sql_mutations": 0,
        }
        write_timeline()

    def test_real_queue_saturation_persists_domain_queue_full_run(self) -> None:
        """Occupy all real workers and pending slots before submitting domain refresh."""
        case_root = _OWNED_ROOT / "queue-saturation-real"
        case_root.mkdir()
        database_path = case_root / "queue-saturation.sqlite3"
        stdout_path = case_root / "child.stdout.bin"
        stderr_path = case_root / "child.stderr.bin"
        exit_path = case_root / "child.exitcode.txt"
        self.assertFalse(database_path.exists())

        child = _guarded_child_script(r'''
import queue, threading
from fastapi.testclient import TestClient
from app.services import jobs
from app.web.server import create_app

entered = queue.Queue()
release = threading.Event()
def blocked_runner(job):
    entered.put(True)
    if not release.wait(90.0):
        raise TimeoutError("blocking runner release was not signaled")
    return {"released": True}
def pending_runner(job):
    return {"drained": True}

with TestClient(create_app(), raise_server_exceptions=False) as client:
    blockers = [jobs.start_job(blocked_runner, title="owned queue blocker", timeout_seconds=120)
                for _ in range(jobs.MAX_WORKERS)]
    for _ in blockers:
        entered.get(timeout=15.0)
    pending = [jobs.start_job(pending_runner, title="owned queue pending", timeout_seconds=120)
               for _ in range(jobs.MAX_PENDING_JOBS)]
    if jobs._QUEUE.qsize() != jobs.MAX_PENDING_JOBS:
        raise AssertionError("real pending queue did not reach its configured capacity")
    response = None
    run = None
    try:
        response = client.post("/api/v1/galaxy/domains/refresh", params={"timeout_seconds": 60})
        payload = response.json()
        run = payload.get("data", {}).get("run")
        if response.status_code != 503 or payload.get("ok") is not False or not run:
            raise AssertionError("real full queue did not return its public 503 run: "
                                 + json.dumps({"status": response.status_code, "payload": payload}))
        if run.get("status") != "error" or run.get("error_code") != "queue_full":
            raise AssertionError("queue-full run was not durably terminal: " + json.dumps(run))
        persisted = client.get("/api/v1/galaxy/domains/refresh/" + run["run_id"])
        if persisted.status_code != 200 or persisted.json()["data"].get("error_code") != "queue_full":
            raise AssertionError("queue-full durable run did not survive a fresh GET")
    finally:
        release.set()
    drain_deadline = time.monotonic() + 70.0
    terminal = {"done", "error", "cancelled", "timeout"}
    while time.monotonic() < drain_deadline:
        states = [jobs.get_job(job_id) for job_id in blockers + pending]
        if all(item is not None and item.get("status") in terminal for item in states):
            break
        time.sleep(0.05)
    states = [jobs.get_job(job_id) for job_id in blockers + pending]
    if not all(item is not None and item.get("status") == "done" for item in states):
        raise AssertionError("queue did not drain after releasing real workers")
    if jobs._QUEUE.qsize() != 0:
        raise AssertionError("real queue retained pending jobs after drain")
    print(json.dumps({"http_status": response.status_code, "run_status": run["status"],
                      "run_error_code": run["error_code"], "blockers": len(blockers),
                      "pending": len(pending), "queue_before_post": jobs.MAX_PENDING_JOBS,
                      "queue_after_drain": jobs._QUEUE.qsize(), "guards": guard_counts},
                     sort_keys=True))
    if guard_counts != {"blocked_network": 0, "blocked_provider_imports": [],
                        "blocked_outside_sqlite": 0}:
        raise AssertionError("child guards observed blocked access: " + json.dumps(guard_counts))
''')
        completed = subprocess.run(
            self._child_command(child, database_path),
            cwd=str(_OWNED_ROOT), env=_child_environment(database_path),
            capture_output=True, text=True, timeout=110.0, check=False,
        )
        stdout_path.write_bytes(completed.stdout.encode("utf-8"))
        stderr_path.write_bytes(completed.stderr.encode("utf-8"))
        exit_path.write_text(str(completed.returncode), encoding="ascii")
        self.assertEqual(completed.returncode, 0, completed.stderr)
        result = json.loads(completed.stdout.strip().splitlines()[-1])
        self.assertEqual(result["http_status"], 503)
        self.assertEqual(result["run_status"], "error")
        self.assertEqual(result["run_error_code"], "queue_full")
        self.assertEqual(result["blockers"], 4)
        self.assertEqual(result["pending"], 64)
        self.assertEqual(result["queue_before_post"], 64)
        self.assertEqual(result["queue_after_drain"], 0)
        self.assertEqual(result["guards"], {
            "blocked_network": 0, "blocked_provider_imports": [],
            "blocked_outside_sqlite": 0,
        })

    def test_zz_controlled_legacy_coverage_refresh_and_expired_lease_fixture(self) -> None:
        """Controlled SQL expiry/restart contract; not a substitute for the hard-kill test."""
        from app.services import domain_refresh_jobs

        app = self.create_app()
        client = self.TestClient(app, raise_server_exceptions=False)
        with client:
            api_paths = app.openapi()["paths"]
            self.assertIn("/api/v1/galaxy/domains/refresh", api_paths)
            self.assertIn("post", api_paths["/api/v1/galaxy/domains/refresh"])
            self.assertIn("/api/v1/galaxy/domains/refresh/{run_id}", api_paths)
            self.assertIn("get", api_paths["/api/v1/galaxy/domains/refresh/{run_id}"])
            self._seed()
            before = self._metadata()
            before_memberships = self._memberships()

            legacy_response = client.get("/api/v1/galaxy")
            self.assertEqual(legacy_response.status_code, 200, legacy_response.text)
            legacy = legacy_response.json()["data"]
            self.assertTrue({"concepts", "links", "domains", "mastery", "layers"}.issubset(legacy))
            self.assertEqual(legacy["coverage"], {
                "concepts_returned": 5, "concepts_total": 5,
                "links_returned": 1, "links_total": 1,
                "domains_returned": 2, "domains_total": 2, "complete": True,
            })
            self.assertIs(legacy["truncated"], False)

            overview_response = client.get("/api/v1/experience/overview")
            self.assertEqual(overview_response.status_code, 200, overview_response.text)
            experience = overview_response.json()["data"]
            self.assertEqual(experience["coverage"], {
                "graphs_returned": 0, "graphs_total": 0,
                "concepts_returned": 5, "concepts_total": 5,
                "links_returned": 1, "links_total": 1,
                "domains_returned": 2, "domains_total": 2, "complete": True,
            })

            started_at = time.monotonic()
            response = client.post(
                "/api/v1/galaxy/domains/refresh", params={"timeout_seconds": 30},
            )
            self.assertEqual(response.status_code, 202, response.text)
            accepted = response.json()
            self.assertEqual(set(accepted), {"ok", "data", "error"})
            self.assertIs(accepted["ok"], True)
            run = accepted["data"]
            self.assertEqual(
                set(run),
                {"run_id", "status", "db_uuid", "domain_input_revision", "created_at",
                 "started_at", "finished_at", "cancel_requested", "error_code", "error", "result"},
            )
            self.assertNotIn("database_path", json.dumps(run))
            self.assertNotIn("owner_token", json.dumps(run))
            self.assertNotIn("runtime_id", json.dumps(run))
            self.assertNotIn("generic_job_id", json.dumps(run))
            self.assertEqual(run["db_uuid"], before["db_uuid"])

            run_id = run["run_id"]
            while time.monotonic() - started_at < 10.0 and run["status"] in {"queued", "running"}:
                time.sleep(0.02)
                fetched = client.get(f"/api/v1/galaxy/domains/refresh/{run_id}")
                self.assertEqual(fetched.status_code, 200, fetched.text)
                run = fetched.json()["data"]
            self.assertEqual(run["status"], "done", run)
            self.assertIsInstance(run["result"], dict)
            self.assertEqual(run["result"]["status"], "updated")
            self.assertEqual(run["result"]["domains_created"], 1)
            self.assertEqual(run["result"]["concepts_reassigned"], 2)
            self.assertEqual(run["result"]["domain_count"], 1)
            self.assertFalse({"domains", "generated_domains", "plan", "member_ids"} & set(run["result"]))
            memberships = self._memberships()
            self.assertNotEqual(memberships["c-alpha"], None)
            self.assertEqual(memberships["c-alpha"], memberships["c-beta"])
            for protected in ("c-legacy", "c-custom", "c-dangling"):
                self.assertEqual(memberships[protected], before_memberships[protected])

            after = self._metadata()
            self.assertEqual(before["domain_input_revision"], after["domain_input_revision"])
            self.assertNotEqual(before["data_revision"], after["data_revision"])
            replay_before = len(self.jobs._jobs)
            fetched_again = client.get(f"/api/v1/galaxy/domains/refresh/{run_id}")
            self.assertEqual(fetched_again.status_code, 200, fetched_again.text)
            self.assertEqual(fetched_again.json()["data"]["status"], "done")
            self.assertEqual(len(self.jobs._jobs), replay_before)

            unknown = client.get("/api/v1/galaxy/domains/refresh/not-a-run")
            self.assertEqual(unknown.status_code, 404, unknown.text)
            invalid_timeout = client.post(
                "/api/v1/galaxy/domains/refresh", params={"timeout_seconds": 0},
            )
            self.assertEqual(invalid_timeout.status_code, 422, invalid_timeout.text)

            configured_path = self.config.DATABASE_PATH
            uninitialized_path = _OWNED_ROOT / "uninitialized.sqlite3"
            with patch.object(self.config, "DATABASE_PATH", str(uninitialized_path)):
                uninitialized_scope = client.post("/api/v1/galaxy/domains/refresh")
            self.assertEqual(uninitialized_scope.status_code, 409, uninitialized_scope.text)
            self.assertFalse(uninitialized_path.exists())
            self.config.DATABASE_PATH = configured_path

            with patch.object(self.jobs, "start_job", return_value="queue-full-id"), patch.object(
                self.jobs, "get_job",
                return_value={"id": "queue-full-id", "status": "error", "error_code": "queue_full"},
            ):
                queue_full = client.post(
                    "/api/v1/galaxy/domains/refresh", params={"timeout_seconds": 30},
                )
            self.assertEqual(queue_full.status_code, 503, queue_full.text)
            self.assertIs(queue_full.json()["ok"], False)
            self.assertEqual(queue_full.json()["data"]["run"]["status"], "error")
            self.assertEqual(queue_full.json()["data"]["run"]["error_code"], "queue_full")

            with patch.object(self.jobs, "start_job", side_effect=RuntimeError("private dispatch detail")):
                dispatch_failure = client.post(
                    "/api/v1/galaxy/domains/refresh", params={"timeout_seconds": 30},
                )
            self.assertEqual(dispatch_failure.status_code, 503, dispatch_failure.text)
            failure_body = dispatch_failure.json()
            self.assertIs(failure_body["ok"], False)
            self.assertEqual(set(failure_body["data"]), {"run"})
            failed_run = failure_body["data"]["run"]
            self.assertEqual(failed_run["status"], "error")
            self.assertEqual(failed_run["error_code"], "dispatch_error")
            self.assertNotIn("private dispatch detail", json.dumps(failure_body, ensure_ascii=False))
            self.assertNotIn("database_path", json.dumps(failed_run))
            self.assertNotIn("generic_job_id", json.dumps(failed_run))

            orphan = "restart-orphan"
            with patch.object(self.jobs, "start_job", return_value=orphan):
                queued = domain_refresh_jobs.submit_domain_refresh(timeout_seconds=60)
            self.assertEqual(queued["status"], "queued")
            with closing(self._connect()) as conn:
                row = conn.execute(
                    "SELECT runtime_id FROM domain_refresh_runs WHERE run_id=?",
                    (queued["run_id"],),
                ).fetchone()
                runtime_id = str(row["runtime_id"])
                now = time.time()
                conn.execute(
                    """UPDATE domain_refresh_runtime_leases
                       SET lease_expires_at=?,stopped_at=?,updated_at=?
                       WHERE runtime_id=?""",
                    (now - 1, now - 1, now, runtime_id),
                )
                conn.commit()
            heartbeat = domain_refresh_jobs._RUNTIME_THREAD
            domain_refresh_jobs._RUNTIME_STOP_EVENT.set()
            if heartbeat is not None:
                heartbeat.join(timeout=3.0)
                self.assertFalse(heartbeat.is_alive(), "owned heartbeat failed to stop before restart check")

            child = r'''import importlib.abc, json, os, socket, sys
repo_root, database_path, run_id = sys.argv[1:]
sys.path.insert(0, repo_root)
os.environ["DATABASE_PATH"] = database_path
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
for key in ("OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "QWEN_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY"):
    os.environ[key] = ""
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
def deny(*args, **kwargs):
    raise OSError("network is forbidden in child restart check")
socket.socket.connect = deny
socket.socket.connect_ex = deny
socket.create_connection = deny
socket.getaddrinfo = deny
class BlockProviders(importlib.abc.MetaPathFinder):
    blocked = ("openai", "anthropic", "google.generativeai", "google.genai", "torch", "transformers", "sentence_transformers", "huggingface_hub", "langchain_openai", "langchain_anthropic", "tavily")
    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == item or fullname.startswith(item + ".") for item in self.blocked):
            raise ImportError("provider import is forbidden in child restart check")
        return None
sys.meta_path.insert(0, BlockProviders())
from app.config import config
config.DATABASE_PATH = database_path
from app.services import domain_refresh_jobs, jobs
jobs.start_job = lambda *args, **kwargs: (_ for _ in ()).throw(AssertionError("automatic replay attempted"))
run = domain_refresh_jobs.get_domain_refresh_run(run_id, database_path=database_path)
print(json.dumps({"status": run["status"], "memory_jobs": len(jobs._jobs)}))
'''
            completed = subprocess.run(
                [sys.executable, "-I", "-B", "-c", child,
                 str(self.repo_root), self.db_path, queued["run_id"]],
                cwd=str(_OWNED_ROOT),
                env=dict(os.environ),
                capture_output=True,
                text=True,
                timeout=20,
                check=False,
            )
            self.assertEqual(completed.returncode, 0, completed.stderr)
            child_result = json.loads(completed.stdout.strip())
            self.assertEqual(child_result, {"status": "interrupted", "memory_jobs": 0})

        health = domain_refresh_jobs.runtime_health()
        self.assertIs(health["stopped"], True)
        self.assertIs(health["heartbeat_running"], False)
        self.assertEqual(_GUARD_COUNTS["blocked_network"], 0)
        self.assertEqual(_GUARD_COUNTS["blocked_provider_imports"], [])


if __name__ == "__main__":
    unittest.main()
