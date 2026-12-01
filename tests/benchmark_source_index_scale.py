"""Isolated diagnostic benchmark for the version-bound source lexical index.

Run with the existing offline project environment and an explicitly
authorized, write-once evidence path:
    uv run --offline --no-sync python tests/benchmark_source_index_scale.py --output docs/evidence/source-index-scale-smoke-2026-10-01.json

The default run measures only 1k indexed chunks. To explicitly request 50k:
    uv run --offline --no-sync python tests/benchmark_source_index_scale.py --scales 50000 --output docs/evidence/source-index-scale-2026-10-01.json

Stage-2 diagnostic across the frozen scales (run only after the implementation
is stable and the acceptance lead authorizes measurement):
    uv run --offline --no-sync python tests/benchmark_source_index_scale.py --scales 1000 10000 50000 --output docs/evidence/source-index-scale-stage2-2026-10-01.json

The evidence output is write-once. This tool exercises only synthetic parsed
text, the public source-index API, and version-scoped lexical retrieval. It
does not call answer/model endpoints or measure semantic quality. Timing runs
and the separate memory probe use different worker processes. Results diagnose
the current worktree and do not by themselves satisfy Stage-2 acceptance.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import platform
import socket
import sqlite3
import statistics
import subprocess
import sys
import tempfile
import time
import tracemalloc
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
FIXTURE_DIR = ROOT / "tests" / "fixtures" / "scale_optimization"
CORPUS_PATH = FIXTURE_DIR / "corpus.json"
QUERIES_PATH = FIXTURE_DIR / "queries.json"
EVIDENCE_PATHS = (
    ROOT / "docs" / "evidence" / "source-index-scale-2026-10-01.json",
    ROOT / "docs" / "evidence" / "source-index-scale-smoke-2026-10-01.json",
    ROOT / "docs" / "evidence" / "source-index-scale-stage2-2026-10-01.json",
)
SCALES = (1000, 10000, 50000)
DEFAULT_SCALES = (1000,)
CHUNK_SIZE = 800
CHUNK_OVERLAP = 120
STRIDE = CHUNK_SIZE - CHUNK_OVERLAP
GOLD_SLOT_START = 200
GOLD_SLOT_LENGTH = 256
HOT_REPEATS = 5
PER_QUERY_TIMEOUT_SECONDS = 60
PER_SCALE_TIMEOUT_SECONDS = 300
SENSITIVE_ENV_NAMES = (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "LANGCHAIN_API_KEY",
)
SOURCE_PATHS = (
    "app/services/source_index.py",
    "app/services/source_storage.py",
    "app/memory/repos/source_index_repo.py",
    "app/memory/repos/source_scope_repo.py",
    "app/memory/embeddings.py",
    "app/memory/database.py",
    "app/memory/models.py",
)
EXPECTED_POSITION_FORMULAS = {
    "synonym": "floor(n * 0.10)",
    "conflict_older": "floor(n * 0.15)",
    "conflict_current": "floor(n * 0.15) + 1",
    "multi_object": "floor(n * 0.20)",
    "negation": "floor(n * 0.30)",
    "outside_legacy_cap": "n - 10",
}
EXPECTED_QUERY_IDS = (
    "zh-synonym-heart-attack",
    "multi-object-energy",
    "negation-nonmetals",
    "conflicting-revision",
    "unsupported-no-answer",
    "target-after-legacy-cap",
)


def configure_isolated(database_path: str | None = None) -> None:
    """Disable dotenv and credentials before importing application modules."""
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    for name in SENSITIVE_ENV_NAMES:
        os.environ[name] = ""
    if database_path is not None:
        os.environ["DATABASE_PATH"] = database_path
    try:
        import dotenv

        dotenv.load_dotenv = lambda *args, **kwargs: False  # type: ignore[assignment]
    except ImportError:
        pass


def deny_network() -> None:
    def blocked(*_args: Any, **_kwargs: Any) -> None:
        raise RuntimeError("network access is disabled for this synthetic benchmark")

    socket.socket.connect = blocked  # type: ignore[method-assign]
    socket.create_connection = blocked  # type: ignore[assignment]


def read_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def role_positions(scale: int) -> dict[str, int]:
    return {
        "synonym": math.floor(scale * 0.10),
        "conflict_older": math.floor(scale * 0.15),
        "conflict_current": math.floor(scale * 0.15) + 1,
        "multi_object": math.floor(scale * 0.20),
        "negation": math.floor(scale * 0.30),
        "outside_legacy_cap": scale - 10,
    }


def validate_fixtures() -> tuple[dict[str, Any], dict[str, Any]]:
    corpus = read_json(CORPUS_PATH)
    queries = read_json(QUERIES_PATH)
    if corpus.get("scales") != list(SCALES):
        raise RuntimeError("frozen corpus scales changed; benchmark stopped")
    if corpus.get("position_formulas") != EXPECTED_POSITION_FORMULAS:
        raise RuntimeError("frozen role-position formulas changed; benchmark stopped")
    if queries.get("schema_version") != "scale-optimization-queries/v1":
        raise RuntimeError("frozen query schema changed; benchmark stopped")
    if tuple(case.get("id") for case in queries.get("cases", [])) != EXPECTED_QUERY_IDS:
        raise RuntimeError("frozen query set changed; benchmark stopped")
    if queries.get("top_k") != 5 or len(queries.get("cases", [])) != 6:
        raise RuntimeError("frozen query count/top_k changed; benchmark stopped")
    if corpus.get("retrieval_candidate_cap") != 20000:
        raise RuntimeError("frozen legacy candidate-cap annotation changed; benchmark stopped")
    return corpus, queries


def synthetic_ready_body(scale: int, corpus: dict[str, Any]) -> tuple[str, dict[str, int]]:
    """Create a continuous body whose real indexer produces exactly scale chunks."""
    positions = role_positions(scale)
    role_at_index = {position: role for role, position in positions.items()}
    filler_template = corpus["filler_template"]
    special_chunks = corpus["special_chunks"]
    parts: list[str] = []
    for index in range(scale):
        block_length = STRIDE if index < scale - 1 else CHUNK_SIZE
        filler = filler_template.format(index=index, topic=index % 97)
        block = (filler * ((block_length // len(filler)) + 1))[:block_length]
        role = role_at_index.get(index)
        if role is not None:
            special = special_chunks[role]
            if len(special) > GOLD_SLOT_LENGTH:
                raise RuntimeError(f"frozen gold text exceeds fixed slot: {role}")
            start = GOLD_SLOT_START
            slot_padding = (filler * ((GOLD_SLOT_LENGTH // len(filler)) + 1))[:GOLD_SLOT_LENGTH - len(special)]
            block = block[:start] + special + slot_padding + block[start + GOLD_SLOT_LENGTH:]
        parts.append(block)
    body = "".join(parts)
    expected_length = (scale - 1) * STRIDE + CHUNK_SIZE
    if len(body) != expected_length:
        raise RuntimeError(f"synthetic body length mismatch: {len(body)} != {expected_length}")
    return body, positions


def process_memory_bytes() -> dict[str, int | None]:
    if os.name == "nt":
        import ctypes
        from ctypes import wintypes

        class ProcessMemoryCounters(ctypes.Structure):
            _fields_ = [
                ("cb", wintypes.DWORD),
                ("PageFaultCount", wintypes.DWORD),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        counters = ProcessMemoryCounters()
        counters.cb = ctypes.sizeof(counters)
        kernel32 = ctypes.windll.kernel32
        psapi = ctypes.windll.psapi
        kernel32.GetCurrentProcess.restype = wintypes.HANDLE
        psapi.GetProcessMemoryInfo.argtypes = [
            wintypes.HANDLE,
            ctypes.POINTER(ProcessMemoryCounters),
            wintypes.DWORD,
        ]
        psapi.GetProcessMemoryInfo.restype = wintypes.BOOL
        if psapi.GetProcessMemoryInfo(kernel32.GetCurrentProcess(), ctypes.byref(counters), counters.cb):
            return {
                "working_set_bytes": int(counters.WorkingSetSize),
                "peak_working_set_bytes": int(counters.PeakWorkingSetSize),
            }
        return {"working_set_bytes": None, "peak_working_set_bytes": None}
    try:
        import resource

        peak = int(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
        if sys.platform != "darwin":
            peak *= 1024
        return {"working_set_bytes": None, "peak_working_set_bytes": peak}
    except (ImportError, AttributeError, OSError):
        return {"working_set_bytes": None, "peak_working_set_bytes": None}


def prepare_app(database_path: str) -> tuple[Any, Any, Any]:
    configure_isolated(database_path)
    deny_network()
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from app.config import config
    from app.memory import database
    from app.memory import repository

    config.DATABASE_PATH = database_path
    database.init_db()
    return config, database, repository


def build_worker(database_path: str, scale: int) -> dict[str, Any]:
    _config, database, _repository = prepare_app(database_path)
    from app.services.source_storage import persist_source
    from app.services.source_index import ensure_source_index, get_source_index_status

    corpus, _queries = validate_fixtures()
    body, positions = synthetic_ready_body(scale, corpus)
    source_started = time.perf_counter()
    stored = persist_source(
        source_type="synthetic_benchmark",
        source_name=f"source-index-scale-{scale}",
        title=f"Synthetic source-index diagnostic {scale}",
        content=body,
        original_filename="",
        mime_type="text/plain",
        parse_status="ready",
    )
    version = stored["version"]
    version_id = version["id"]
    # persist_source triggers public indexing for ready versions; this explicit
    # idempotent call verifies the public ensure API returned the active state.
    ensured = ensure_source_index(version_id)
    status = get_source_index_status(version_id)
    if ensured.get("status") != "ready" or status.get("status") != "ready":
        raise RuntimeError(f"public source-index API did not reach ready: {status}")
    generation_id = status.get("active_generation_id")
    if not generation_id or not status.get("active_matches_current"):
        raise RuntimeError("active source-index generation does not match current parsed content")

    connection = database.get_connection()
    try:
        actual_count = connection.execute(
            "SELECT COUNT(*) FROM source_index_chunks WHERE source_version_id = ? AND generation_id = ?",
            (version_id, generation_id),
        ).fetchone()[0]
        graph_count = connection.execute(
            "SELECT COUNT(*) FROM knowledge_graphs WHERE source_version_id = ?",
            (version_id,),
        ).fetchone()[0]
        ready_generation_count = connection.execute(
            "SELECT COUNT(*) FROM source_index_generations WHERE source_version_id = ? AND status = 'ready'",
            (version_id,),
        ).fetchone()[0]
        role_checks: dict[str, dict[str, Any]] = {}
        for role, chunk_index in positions.items():
            row = connection.execute(
                """SELECT chunk_index, text, char_start, char_end
                   FROM source_index_chunks
                   WHERE source_version_id = ? AND generation_id = ? AND chunk_index = ?""",
                (version_id, generation_id, chunk_index),
            ).fetchone()
            expected_special = corpus["special_chunks"][role]
            exact = bool(
                row
                and row["chunk_index"] == chunk_index
                and row["char_start"] == chunk_index * STRIDE
                and row["char_start"] + GOLD_SLOT_START <= len(body)
                and body[row["char_start"] + GOLD_SLOT_START:row["char_start"] + GOLD_SLOT_START + len(expected_special)] == expected_special
                and expected_special in row["text"]
            )
            role_checks[role] = {
                "chunk_index": chunk_index,
                "chunk_id": None,
                "char_start": int(row["char_start"]) if row else None,
                "gold_text_verified_at_start_plus_200": exact,
            }
            if row:
                chunk_row = connection.execute(
                    """SELECT id FROM source_index_chunks
                       WHERE source_version_id = ? AND generation_id = ? AND chunk_index = ?""",
                    (version_id, generation_id, chunk_index),
                ).fetchone()
                role_checks[role]["chunk_id"] = chunk_row["id"] if chunk_row else None
            if not exact:
                raise RuntimeError(f"gold anchor does not map to its real indexed chunk: {role}")
    finally:
        connection.close()

    if actual_count != scale:
        raise RuntimeError(f"actual active indexed chunk count {actual_count} != requested scale {scale}")
    if graph_count != 0:
        raise RuntimeError("unexpected graph rows exist for the synthetic source version")
    if ready_generation_count != 1:
        raise RuntimeError(f"expected one ready generation, found {ready_generation_count}")
    return {
        "status": "ready",
        "scale_requested": scale,
        "actual_active_indexed_chunk_count_sql": int(actual_count),
        "ready_generation_count": int(ready_generation_count),
        "graph_rows_for_version": int(graph_count),
        "construction_api": "app.services.source_storage.persist_source(parse_status='ready') then app.services.source_index.ensure_source_index(version_id)",
        "index_api_status": status.get("status"),
        "index_backend_available": status.get("lexical_backend"),
        "active_generation_id": generation_id,
        "source_id": stored["source"]["id"],
        "source_version_id": version_id,
        "source_content_sha256": hashlib.sha256(body.encode("utf-8")).hexdigest(),
        "body_codepoint_length": len(body),
        "body_bytes_utf8": len(body.encode("utf-8")),
        "body_construction_and_index_seconds": round(time.perf_counter() - source_started, 3),
        "role_positions": role_checks,
        "special_gold_scope": "synthetic lexical retrieval relevance only; the frozen 90°C conflict is fabricated, not a natural-science fact or content-quality label",
        "outside_legacy_cap": {
            "candidate_cap": 20000,
            "gold_chunk_index": positions["outside_legacy_cap"],
            "index_exceeds_legacy_20000": positions["outside_legacy_cap"] >= 20000,
        },
        "index_rows_written_directly_by_benchmark": 0,
    }


def instrument_search_branch(source_index: Any, source_index_repo: Any) -> tuple[dict[str, Any], Any, Any]:
    trace: dict[str, Any] = {"backend_probe": [], "fts_calls": [], "scan_calls": 0}
    original_backend = source_index._backend_name
    original_fts = source_index_repo.search_fts
    original_scan = source_index_repo.scan_active_chunks

    def backend_probe() -> str:
        result = original_backend()
        trace["backend_probe"].append(result)
        return result

    def fts_probe(*args: Any, **kwargs: Any) -> Any:
        try:
            result = original_fts(*args, **kwargs)
        except Exception:
            trace["fts_calls"].append("error")
            raise
        trace["fts_calls"].append("fts5_unicode61" if result is not None else "not_available")
        return result

    def scan_probe(*args: Any, **kwargs: Any) -> Any:
        trace["scan_calls"] += 1
        return original_scan(*args, **kwargs)

    source_index._backend_name = backend_probe
    source_index_repo.search_fts = fts_probe
    source_index_repo.scan_active_chunks = scan_probe
    return trace, original_backend, (original_fts, original_scan)


def branch_name(trace: dict[str, Any], hits: list[dict[str, Any]]) -> str:
    observed = {str(hit.get("retrieval_backend")) for hit in hits if hit.get("retrieval_backend")}
    if len(observed) == 1:
        return next(iter(observed))
    if trace["fts_calls"]:
        last = trace["fts_calls"][-1]
        if last == "fts5_unicode61":
            return "fts5_unicode61"
        if last == "error" and trace["scan_calls"]:
            return "python_scan_fts_error"
    if trace["scan_calls"]:
        last_backend = trace["backend_probe"][-1] if trace["backend_probe"] else ""
        return "python_scan_query_too_large" if last_backend == "fts5_unicode61" else "python_scan_fallback"
    return "no_retrieval_branch_observed"


def query_worker(database_path: str, case_id: str) -> dict[str, Any]:
    _config, _database, _repository = prepare_app(database_path)
    from app.services import source_index
    from app.memory.repos import source_index_repo

    _corpus, queries = validate_fixtures()
    matching = [case for case in queries["cases"] if case["id"] == case_id]
    if len(matching) != 1:
        raise RuntimeError(f"query is not unique in frozen set: {case_id}")
    case = matching[0]
    source_version_id = os.environ["BENCHMARK_SOURCE_VERSION_ID"]
    trace, original_backend, originals = instrument_search_branch(source_index, source_index_repo)
    original_fts, original_scan = originals

    def call() -> tuple[int, list[dict[str, Any]], str]:
        trace["backend_probe"].clear()
        trace["fts_calls"].clear()
        trace["scan_calls"] = 0
        started = time.perf_counter_ns()
        hits = source_index.search_source_index_chunks(
            case["query"], limit=queries["top_k"], source_version_ids=[source_version_id],
        )
        elapsed = time.perf_counter_ns() - started
        return elapsed, hits, branch_name(trace, hits)

    try:
        cold_ns, cold_hits, cold_backend = call()
        hot_samples: list[dict[str, Any]] = []
        for _ in range(HOT_REPEATS):
            elapsed, hits, backend = call()
            hot_samples.append({
                "latency_ns": elapsed,
                "result_chunk_ids": [hit["id"] for hit in hits],
                "backend": backend,
            })
    finally:
        source_index._backend_name = original_backend
        source_index_repo.search_fts = original_fts
        source_index_repo.scan_active_chunks = original_scan

    roles = role_positions(int(os.environ["BENCHMARK_SCALE"]))
    gold_role = case.get("gold_role")
    gold_chunk_index = roles[gold_role] if gold_role else None
    gold_id = next((hit["id"] for hit in cold_hits if hit.get("chunk_index") == gold_chunk_index), None)
    gold_rank = next((index + 1 for index, hit in enumerate(cold_hits) if hit.get("chunk_index") == gold_chunk_index), None)
    decoy_role = case.get("decoy_role")
    decoy_chunk_index = roles[decoy_role] if decoy_role else None
    decoy_rank = next((index + 1 for index, hit in enumerate(cold_hits) if hit.get("chunk_index") == decoy_chunk_index), None)
    candidate_versions = [hit.get("source_version_id") for hit in cold_hits]
    return {
        "query_id": case_id,
        "category": case["category"],
        "cold_latency_ns": cold_ns,
        "cold_result_chunk_ids": [hit["id"] for hit in cold_hits],
        "cold_result_chunk_indices": [hit.get("chunk_index") for hit in cold_hits],
        "cold_source_version_ids": candidate_versions,
        "cold_backend": cold_backend,
        "hot_samples": hot_samples,
        "requested_top_k": queries["top_k"],
        "source_version_scope": [source_version_id],
        "all_returned_hits_in_requested_version": all(value == source_version_id for value in candidate_versions),
        "gold_role": gold_role,
        "gold_chunk_id": gold_id,
        "gold_chunk_index": gold_chunk_index,
        "gold_rank_at_5": gold_rank,
        "gold_hit_at_5": gold_rank is not None,
        "decoy_role": decoy_role,
        "decoy_chunk_index": decoy_chunk_index,
        "decoy_rank_at_5": decoy_rank,
        "no_answer_retrieval_candidate_count": len(cold_hits) if gold_role is None else None,
        "no_answer_is_not_qa_refusal_or_unsupported_answer_measure": gold_role is None,
        "hot_results_stable_vs_cold": all(item["result_chunk_ids"] == [hit["id"] for hit in cold_hits] for item in hot_samples),
    }


def memory_worker(database_path: str, case_id: str) -> dict[str, Any]:
    _config, _database, _repository = prepare_app(database_path)
    from app.services.source_index import search_source_index_chunks

    _corpus, queries = validate_fixtures()
    case = next((item for item in queries["cases"] if item["id"] == case_id), None)
    if case is None:
        raise RuntimeError(f"memory-probe query is not in fixed set: {case_id}")
    source_version_id = os.environ["BENCHMARK_SOURCE_VERSION_ID"]
    before = process_memory_bytes()
    tracemalloc.start()
    try:
        hits = search_source_index_chunks(
            case["query"], limit=queries["top_k"], source_version_ids=[source_version_id],
        )
        _current, traced_peak = tracemalloc.get_traced_memory()
    finally:
        tracemalloc.stop()
    after = process_memory_bytes()
    return {
        "query_id": case_id,
        "returned_candidate_count": len(hits),
        "python_tracemalloc_peak_bytes": int(traced_peak),
        "working_set_before_bytes": before["working_set_bytes"],
        "working_set_after_bytes": after["working_set_bytes"],
        "process_peak_working_set_bytes": after["peak_working_set_bytes"],
        "scope": "one query in a separate fresh worker with tracemalloc enabled; timing is excluded from all latency samples",
    }


def worker_environment(database_path: Path, scale: int | None = None, version_id: str | None = None) -> dict[str, str]:
    environment = {
        "PATH": os.environ.get("PATH", ""),
        "PYTHON_DOTENV_DISABLED": "1",
        "PYTHONUTF8": "1",
        "DATABASE_PATH": str(database_path),
    }
    for name in ("SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "TEMP", "TMP"):
        value = os.environ.get(name)
        if value is not None:
            environment[name] = value
    for name in SENSITIVE_ENV_NAMES:
        environment[name] = ""
    if scale is not None:
        environment["BENCHMARK_SCALE"] = str(scale)
    if version_id is not None:
        environment["BENCHMARK_SOURCE_VERSION_ID"] = version_id
    return environment


def run_worker(mode: str, database_path: Path, scale: int, timeout_seconds: int,
               case_id: str | None = None, version_id: str | None = None) -> dict[str, Any]:
    command = [sys.executable, str(Path(__file__).resolve()), "--_worker", mode,
               "--_database", str(database_path), "--_scale", str(scale)]
    if case_id:
        command.extend(["--_query", case_id])
    started = time.monotonic()
    completed = subprocess.run(
        command,
        cwd=ROOT,
        env=worker_environment(database_path, scale, version_id),
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=timeout_seconds,
        check=True,
    )
    try:
        result = json.loads(completed.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"worker returned invalid JSON; stdout={completed.stdout[:1000]!r}") from exc
    result["worker_wall_seconds"] = round(time.monotonic() - started, 3)
    return result


def nearest_rank(values: list[float], percentile: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    return ordered[max(0, math.ceil(percentile * len(ordered)) - 1)]


def summarize_ms(values_ns: list[int]) -> dict[str, Any]:
    values_ms = [value / 1_000_000 for value in values_ns]
    return {
        "sample_count": len(values_ms),
        "p50_ms": round(statistics.median(values_ms), 3) if values_ms else None,
        "p95_ms_nearest_rank": round(nearest_rank(values_ms, 0.95), 3) if values_ms else None,
        "min_ms": round(min(values_ms), 3) if values_ms else None,
        "max_ms": round(max(values_ms), 3) if values_ms else None,
    }


def error_record(exc: BaseException, timeout_seconds: int) -> dict[str, Any]:
    if isinstance(exc, subprocess.TimeoutExpired):
        return {
            "status": "timed_out",
            "timeout_seconds": timeout_seconds,
            "error": "bounded worker timeout; remaining measurements for this scale were not started",
        }
    if isinstance(exc, subprocess.CalledProcessError):
        return {
            "status": "failed",
            "returncode": exc.returncode,
            "stderr_excerpt": (exc.stderr or "")[-3000:],
            "stdout_excerpt": (exc.stdout or "")[-1000:],
        }
    return {"status": "failed", "error": f"{type(exc).__name__}: {exc}"}


def run_scale(scale: int, corpus: dict[str, Any], queries: dict[str, Any]) -> dict[str, Any]:
    started = time.monotonic()
    scale_result: dict[str, Any] = {
        "scale_requested": scale,
        "measurement_status": "in_progress",
        "construction": None,
        "queries": [],
        "memory_probe": None,
        "failure": None,
    }
    with tempfile.TemporaryDirectory(prefix=f"source-index-scale-{scale}-") as temporary_directory:
        database_path = Path(temporary_directory) / "benchmark.sqlite3"
        try:
            built = run_worker("build", database_path, scale, PER_SCALE_TIMEOUT_SECONDS)
        except Exception as exc:  # Preserve a bounded failure as evidence.
            scale_result["failure"] = {"phase": "build", **error_record(exc, PER_SCALE_TIMEOUT_SECONDS)}
            scale_result["measurement_status"] = "failed_or_timed_out"
            scale_result["not_measured_query_ids"] = [case["id"] for case in queries["cases"]]
            return scale_result
        scale_result["construction"] = built
        version_id = built["source_version_id"]
        for case in queries["cases"]:
            remaining = PER_SCALE_TIMEOUT_SECONDS - (time.monotonic() - started)
            if remaining < 1:
                scale_result["failure"] = {
                    "phase": "query",
                    "query_id": case["id"],
                    "status": "timed_out",
                    "error": "per-scale 300-second budget was exhausted before worker start",
                }
                break
            timeout_seconds = min(PER_QUERY_TIMEOUT_SECONDS, max(1, int(remaining)))
            try:
                measured = run_worker("query", database_path, scale, timeout_seconds, case["id"], version_id)
            except Exception as exc:
                scale_result["failure"] = {
                    "phase": "query",
                    "query_id": case["id"],
                    **error_record(exc, timeout_seconds),
                }
                break
            scale_result["queries"].append(measured)
            print(json.dumps({
                "progress": "query_complete",
                "scale": scale,
                "query_id": case["id"],
                "backend": measured["cold_backend"],
                "cold_ms": round(measured["cold_latency_ns"] / 1_000_000, 3),
                "hot_samples": len(measured["hot_samples"]),
            }, ensure_ascii=True), flush=True)

        completed_ids = {item["query_id"] for item in scale_result["queries"]}
        scale_result["not_measured_query_ids"] = [case["id"] for case in queries["cases"] if case["id"] not in completed_ids]
        if scale_result["failure"] is None and len(scale_result["queries"]) == len(queries["cases"]):
            remaining = PER_SCALE_TIMEOUT_SECONDS - (time.monotonic() - started)
            if remaining >= 1:
                timeout_seconds = min(PER_QUERY_TIMEOUT_SECONDS, max(1, int(remaining)))
                try:
                    scale_result["memory_probe"] = run_worker(
                        "memory", database_path, scale, timeout_seconds, "multi-object-energy", version_id,
                    )
                except Exception as exc:
                    scale_result["memory_probe"] = error_record(exc, timeout_seconds)
            else:
                scale_result["memory_probe"] = {
                    "status": "not_measured",
                    "reason": "per-scale 300-second budget left no time for the separate memory worker",
                }
        if scale_result["failure"] is None and len(scale_result["queries"]) == len(queries["cases"]):
            scale_result["measurement_status"] = "complete_diagnostic"
        else:
            scale_result["measurement_status"] = "partial"
        scale_result["scale_wall_seconds"] = round(time.monotonic() - started, 3)
    return scale_result


def summarize_scale(scale_result: dict[str, Any], queries: dict[str, Any], candidate_cap: int) -> None:
    cases = scale_result["queries"]
    cold_values = [item["cold_latency_ns"] for item in cases]
    hot_values = [sample["latency_ns"] for item in cases for sample in item["hot_samples"]]
    answerable = [item for item in cases if item.get("gold_role") is not None]
    hit_count = sum(bool(item.get("gold_hit_at_5")) for item in answerable)
    outside = next((item for item in cases if item["query_id"] == "target-after-legacy-cap"), None)
    no_answer = next((item for item in cases if item.get("gold_role") is None), None)
    scale_result["latency_summary"] = {
        "cold_one_per_query": summarize_ms(cold_values),
        "hot_five_per_query": summarize_ms(hot_values),
        "per_query_hot_p95_ms_n5": {
            item["query_id"]: round(nearest_rank([sample["latency_ns"] / 1_000_000 for sample in item["hot_samples"]], 0.95), 3)
            if item["hot_samples"] else None
            for item in cases
        },
        "timing_instrumentation": "tracemalloc disabled; search API boundary branch observer enabled; memory worker excluded",
    }
    scale_result["retrieval_correctness"] = {
        "answerable_query_count": len(answerable),
        "expected_answerable_query_count": sum(case.get("gold_role") is not None for case in queries["cases"]),
        "gold_hits_at_5": hit_count,
        "recall_at_5": round(hit_count / len(answerable), 4) if answerable else None,
        "gold_ranks_at_5": {item["query_id"]: item.get("gold_rank_at_5") for item in answerable},
        "no_answer_retrieval_candidate_count": no_answer.get("no_answer_retrieval_candidate_count") if no_answer else None,
        "qa_refusal_or_unsupported_answer_rate": None,
        "qa_refusal_or_unsupported_answer_rate_reason": "not measured; the benchmark invokes retrieval only",
        "outside_legacy_role_index": outside.get("gold_chunk_index") if outside else None,
        "outside_legacy_index_exceeds_20000": (
            outside.get("gold_chunk_index", -1) >= candidate_cap if outside else None
        ),
        "outside_legacy_gold_hit_at_5": outside.get("gold_hit_at_5") if outside else None,
        "all_hits_respected_source_version_scope": all(item.get("all_returned_hits_in_requested_version") for item in cases) if cases else None,
        "hot_rankings_stable_vs_cold": all(item.get("hot_results_stable_vs_cold") for item in cases) if cases else None,
    }
    backends = sorted({item.get("cold_backend") for item in cases})
    scale_result["observed_retrieval_backends"] = backends


def collect_repository_state() -> dict[str, Any]:
    def git(*args: str) -> str | None:
        completed = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
        return completed.stdout.strip() if completed.returncode == 0 else None

    return {
        "head": git("rev-parse", "HEAD"),
        "branch": git("branch", "--show-current"),
        "source_file_sha256": {path: sha256_file(ROOT / path) for path in SOURCE_PATHS},
        "benchmark_script_sha256": sha256_file(Path(__file__).resolve()),
    }


def host_environment() -> dict[str, Any]:
    return {
        "os": platform.system(),
        "os_release": platform.release(),
        "machine": platform.machine(),
        "processor": platform.processor() or None,
        "logical_cpu_count": os.cpu_count(),
        "python_version": platform.python_version(),
        "python_implementation": platform.python_implementation(),
        "sqlite_version": sqlite3.sqlite_version,
    }


def write_report(path: Path, report: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def run_benchmark(output_path: Path, selected_scales: list[int]) -> dict[str, Any]:
    configure_isolated()
    corpus, queries = validate_fixtures()
    if not selected_scales or len(set(selected_scales)) != len(selected_scales):
        raise RuntimeError("select one or more unique scales")
    if any(scale not in SCALES for scale in selected_scales):
        raise RuntimeError("requested scale is outside the frozen [1000, 10000, 50000] set")

    scale_results: list[dict[str, Any]] = []
    for scale in selected_scales:
        print(json.dumps({"progress": "scale_start", "scale": scale}, ensure_ascii=True), flush=True)
        result = run_scale(scale, corpus, queries)
        summarize_scale(result, queries, int(corpus["retrieval_candidate_cap"]))
        scale_results.append(result)
        print(json.dumps({
            "progress": "scale_done",
            "scale": scale,
            "status": result["measurement_status"],
            "actual_chunks": (result.get("construction") or {}).get("actual_active_indexed_chunk_count_sql"),
            "recall_at_5": result.get("retrieval_correctness", {}).get("recall_at_5"),
            "cold_p50_p95_ms": result.get("latency_summary", {}).get("cold_one_per_query", {}).get("p50_ms"),
            "hot_p50_p95_ms": result.get("latency_summary", {}).get("hot_five_per_query", {}).get("p50_ms"),
        }, ensure_ascii=True), flush=True)

    status = "diagnostic_complete" if all(item["measurement_status"] == "complete_diagnostic" for item in scale_results) else "diagnostic_partial"
    prior_failure_path = EVIDENCE_PATHS[0]
    prior_failure: dict[str, Any] | None = None
    if prior_failure_path != output_path.resolve() and prior_failure_path.exists():
        prior = read_json(prior_failure_path)
        first_scale = (prior.get("scales") or [{}])[0]
        prior_failure = {
            "path": str(prior_failure_path.relative_to(ROOT)).replace("\\", "/"),
            "sha256": sha256_file(prior_failure_path),
            "status": prior.get("status"),
            "first_scale_failure": first_scale.get("failure"),
            "note": "preserved first tool attempt; its body-padding bug failed before indexing or query measurement and is not a product retrieval result",
        }
    return {
        "evidence_schema": "source-index-scale-diagnostic/v1",
        "status": status,
        "stage2_acceptance": "not_decided_by_this_diagnostic",
        "captured_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "evidence_output_path": str(output_path.resolve().relative_to(ROOT)).replace("\\", "/"),
        "prior_failed_attempt_preserved": prior_failure,
        "repository": collect_repository_state(),
        "environment": host_environment(),
        "isolation": {
            "storage": "fresh temporary SQLite database per scale; derived source_objects path is under that temporary directory; temporary directory is removed at exit",
            "data": "only deterministic synthetic corpus material from the checked-in frozen fixture; no user sources or existing database",
            "dotenv": "PYTHON_DOTENV_DISABLED=1 and native dotenv.load_dotenv patched to no-op before application imports; no .env file is read",
            "credentials": "known provider, vault, and search-key environment names are explicitly blanked without reading or reporting prior values",
            "network": "socket connection methods fail closed inside each worker",
            "models": "none loaded or called; no model, embedding download, paid API, or answer generation",
            "dependencies": "no install; run with existing project environment via uv --offline --no-sync",
        },
        "frozen_fixtures": {
            "corpus_path": "tests/fixtures/scale_optimization/corpus.json",
            "corpus_sha256": sha256_file(CORPUS_PATH),
            "queries_path": "tests/fixtures/scale_optimization/queries.json",
            "queries_sha256": sha256_file(QUERIES_PATH),
            "scales_defined": corpus["scales"],
            "scales_requested_this_run": selected_scales,
            "query_ids": [case["id"] for case in queries["cases"]],
            "query_count": len(queries["cases"]),
            "top_k": queries["top_k"],
            "candidate_cap_legacy_annotation": corpus["retrieval_candidate_cap"],
            "gold_material_scope": "synthetic lexical retrieval relevance only; the frozen 90°C conflict is fabricated and is not a natural-science fact or content-quality gold",
            "gold_placement": {
                "chunk_size": CHUNK_SIZE,
                "overlap": CHUNK_OVERLAP,
                "expected_stride": STRIDE,
                "special_text_codepoint_start_within_target_chunk": GOLD_SLOT_START,
                "special_text_slot_length": GOLD_SLOT_LENGTH,
                "reason": "special text starts 200 code points into its target chunk, outside the previous chunk's 120-code-point overlap",
            },
        },
        "method": {
            "construction_api": "app.services.source_storage.persist_source(..., parse_status='ready') followed by app.services.source_index.ensure_source_index(version_id)",
            "index_count_verification": "SQL COUNT(*) on source_index_chunks constrained to the returned active generation; benchmark does not insert index rows",
            "retrieval_api": "app.services.source_index.search_source_index_chunks(query, limit=5, source_version_ids=[one_synthetic_version_id])",
            "scope": "each query is constrained to its one synthetic source version; no graph or legacy content_chunks index is seeded",
            "cold_and_hot": "one first search per query in a fresh worker, then five identical calls in the same worker; OS/SQLite file-cache state is uncontrolled",
            "latency": "timed API calls only; tracemalloc disabled; per-query worker timeout 60 seconds; per-scale total limit 300 seconds including build/indexing",
            "percentiles": "nearest-rank P95; aggregate cold n=6 and hot n=30 when complete; per-query hot summaries each n=5 and descriptive",
            "branch_observation": "repository search boundary wrappers record whether each call used FTS5 or Python fallback; wrapper overhead is included in the timed API boundary",
            "memory": "one separate tracemalloc-enabled fresh worker per completed scale, one fixed multi-object query; memory worker latency is excluded from timing",
            "semantic_quality": "not measured; the observed backend is local lexical FTS5 or Python scan fallback, not a semantic embedding or LLM",
            "qa_abstention_and_unsupported_answer_rates": "not measured; no-answer query reports retrieval candidate count only",
            "acceptance_thresholds": None,
        },
        "scales": scale_results,
        "not_requested_scales": [scale for scale in SCALES if scale not in selected_scales],
        "limitations": [
            "This is a synthetic retrieval diagnostic, not an end-to-end answer-quality or browser test.",
            "The intentional synthetic 90°C conflict must not be interpreted as a science fact or content-quality evaluation.",
            "The target role is index n-10 at every scale; only the 50k position 49,990 exceeds the legacy 20,000 candidate annotation. A 1k position 990 or 10k position 9,990 does not test beyond-cap reachability.",
            "The tool does not decide or satisfy Stage-2 acceptance gates; threshold comparisons require a frozen implementation and matching measurement conditions.",
        ],
    }


def build_parser() -> argparse.ArgumentParser:
    authorized_paths = ", ".join(str(path.relative_to(ROOT)).replace("\\", "/") for path in EVIDENCE_PATHS)
    parser = argparse.ArgumentParser(description="Offline synthetic diagnostic for source-index scale; not a Stage-2 acceptance result.")
    parser.add_argument("--output", type=Path, help=f"write-once output; permitted paths: {authorized_paths}")
    parser.add_argument("--scales", type=int, nargs="+", choices=SCALES, default=list(DEFAULT_SCALES),
                        help="scales to run (default: 1000 only; 50000 runs only when explicitly selected)")
    parser.add_argument("--_worker", choices=("build", "query", "memory"), help=argparse.SUPPRESS)
    parser.add_argument("--_database", type=Path, help=argparse.SUPPRESS)
    parser.add_argument("--_scale", type=int, choices=SCALES, help=argparse.SUPPRESS)
    parser.add_argument("--_query", help=argparse.SUPPRESS)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args._worker:
        if args._database is None or args._scale is None:
            parser.error("internal worker requires database and scale")
        if args._worker in {"query", "memory"} and not args._query:
            parser.error("internal query/memory worker requires a query id")
        try:
            if args._worker == "build":
                result = build_worker(str(args._database), args._scale)
            elif args._worker == "query":
                result = query_worker(str(args._database), args._query)
            else:
                result = memory_worker(str(args._database), args._query)
            print(json.dumps(result, ensure_ascii=True), flush=True)
            return 0
        except Exception as exc:
            print(f"{type(exc).__name__}: {exc}", file=sys.stderr, flush=True)
            raise

    if args.output is None:
        parser.error("--output is required; this tool never overwrites historical evidence")
    output_path = args.output.resolve()
    if output_path not in {path.resolve() for path in EVIDENCE_PATHS}:
        parser.error("output must be one of the explicitly authorized evidence paths")
    if output_path.exists():
        parser.error("output path already exists; choose no alternate path because evidence location is fixed")
    report = run_benchmark(output_path, args.scales)
    write_report(output_path, report)
    print(json.dumps({
        "evidence_path": str(output_path),
        "status": report["status"],
        "scales": [
            {
                "scale": result["scale_requested"],
                "status": result["measurement_status"],
                "actual_chunks": (result.get("construction") or {}).get("actual_active_indexed_chunk_count_sql"),
                "recall_at_5": result.get("retrieval_correctness", {}).get("recall_at_5"),
                "cold": result.get("latency_summary", {}).get("cold_one_per_query"),
                "hot": result.get("latency_summary", {}).get("hot_five_per_query"),
                "backends": result.get("observed_retrieval_backends"),
            }
            for result in report["scales"]
        ],
        "stage2_acceptance": report["stage2_acceptance"],
    }, ensure_ascii=True, indent=2), flush=True)
    return 0 if report["status"] == "diagnostic_complete" else 2


if __name__ == "__main__":
    raise SystemExit(main())
