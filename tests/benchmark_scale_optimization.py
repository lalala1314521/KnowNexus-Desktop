"""Stage-0 diagnostic tool for the legacy content-chunk retrieval path.

This is a historical baseline harness, not the new source-index benchmark.
Running it measures the current worktree and writes a new report; it does not
recreate or validate the frozen 2026-09-30 result. Use the project's existing
offline environment and choose a new, non-existing output path:
    uv run --offline --no-sync python tests/benchmark_scale_optimization.py --output docs/evidence/scale-optimization-rerun-2026-09-30.json --scales 1000 10000 --hot-repeats 1

The frozen baseline path is protected. Non-worker runs require --output and
refuse to overwrite any existing report, including historical evidence.

The harness creates only synthetic SQLite databases in a temporary directory,
forces the local n-gram fallback, disables dotenv loading and network sockets,
and never calls an answer/model endpoint. It measures the existing
``search_content_chunks`` API; it is not an end-to-end BookAsk benchmark.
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
DEFAULT_EVIDENCE_PATH = ROOT / "docs" / "evidence" / "scale-optimization-baseline-2026-09-30.json"
OFFLINE_PROVIDER = "ngram"
EMBEDDING_DIM = 256
REPEAT_HOT = 5
PER_QUERY_TIMEOUT_SECONDS = 60
PER_SCALE_TIMEOUT_SECONDS = 180
CHUNK_BATCH_SIZE = 500
SENSITIVE_ENV_NAMES = (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "LANGCHAIN_API_KEY",
)
RETRIEVAL_SOURCE_PATHS = (
    "app/config.py",
    "app/memory/database.py",
    "app/memory/embeddings.py",
    "app/memory/models.py",
    "app/memory/repos/chunk_repo.py",
)


def configure_offline(database_path: str | None = None) -> None:
    """Prevent dotenv/key use and select deterministic local embeddings."""
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["EMBEDDING_PROVIDER"] = OFFLINE_PROVIDER
    os.environ["EMBEDDING_DIM"] = str(EMBEDDING_DIM)
    for name in SENSITIVE_ENV_NAMES:
        os.environ[name] = ""
    if database_path is not None:
        os.environ["DATABASE_PATH"] = database_path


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
        "synonym": int(scale * 0.10),
        "conflict_older": int(scale * 0.15),
        "conflict_current": int(scale * 0.15) + 1,
        "multi_object": int(scale * 0.20),
        "negation": int(scale * 0.30),
        "outside_legacy_cap": scale - 10,
    }


def special_texts(corpus: dict[str, Any]) -> dict[str, str]:
    return dict(corpus["special_chunks"])


def synthetic_chunk_text(index: int, scale: int, positions: dict[str, int], corpus: dict[str, Any]) -> str:
    role_at_index = {position: role for role, position in positions.items()}
    role = role_at_index.get(index)
    if role is not None:
        return corpus["special_chunks"][role]
    return corpus["filler_template"].format(index=index, topic=index % 97)


def seed_database(database_path: Path, scale: int, corpus: dict[str, Any]) -> dict[str, Any]:
    configure_offline(str(database_path))
    sys.path.insert(0, str(ROOT))

    from app.config import config
    from app.memory import database
    from app.memory.embeddings import embed_text, encode_embedding

    config.DATABASE_PATH = str(database_path)
    config.EMBEDDING_PROVIDER = OFFLINE_PROVIDER
    config.EMBEDDING_DIM = EMBEDDING_DIM
    # Vector search is not used by this repository path; disabling the optional
    # extension leaves the benchmark on the same Python cosine scorer as today.
    database._load_vector_extension = lambda _connection: False
    database.init_db()

    source_id = f"synthetic-source-{scale}"
    version_id = f"synthetic-version-{scale}"
    graph_id = f"synthetic-graph-{scale}"
    positions = role_positions(scale)
    connection = database.get_connection()
    try:
        connection.execute("BEGIN IMMEDIATE")
        connection.execute(
            "INSERT INTO source_documents (id, canonical_key, title, source_type, source_name) VALUES (?, ?, ?, ?, ?)",
            (source_id, f"synthetic:scale:{scale}", f"合成规模基准 {scale}", "synthetic", "offline-fixture"),
        )
        connection.execute(
            "INSERT INTO source_versions (id, source_id, version_number, content_hash, original_filename, mime_type, original_size, parsed_content, parse_status) VALUES (?, ?, 1, ?, ?, ?, 0, ?, 'ready')",
            (version_id, source_id, hashlib.sha256(f"synthetic-scale-{scale}".encode()).hexdigest(),
             f"synthetic-{scale}.txt", "text/plain", "synthetic fixture; not a user source"),
        )
        connection.execute(
            "INSERT INTO knowledge_graphs (id, title, description, raw_content, source_type, source_name, source_id, source_version_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (graph_id, f"合成规模基准 {scale}", "离线合成检索夹具", "synthetic fixture", "synthetic", "offline-fixture", source_id, version_id),
        )

        for first in range(0, scale, CHUNK_BATCH_SIZE):
            chunk_rows = []
            snapshot_rows = []
            for index in range(first, min(scale, first + CHUNK_BATCH_SIZE)):
                chunk_id = f"c-{scale}-{index:05d}"
                text = synthetic_chunk_text(index, scale, positions, corpus)
                vector_blob = encode_embedding(embed_text(text))
                chunk_rows.append((chunk_id, graph_id, index, text, vector_blob))
                snapshot_rows.append((version_id, chunk_id, graph_id, index, text, "unverified"))
            connection.executemany(
                "INSERT INTO content_chunks (id, graph_id, chunk_index, text, embedding) VALUES (?, ?, ?, ?, ?)",
                chunk_rows,
            )
            connection.executemany(
                "INSERT INTO source_version_chunks (source_version_id, legacy_chunk_id, graph_id, chunk_index, text, locator_status) VALUES (?, ?, ?, ?, ?, ?)",
                snapshot_rows,
            )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()

    check = sqlite3.connect(database_path)
    try:
        content_count = check.execute("SELECT COUNT(*) FROM content_chunks").fetchone()[0]
        snapshot_count = check.execute("SELECT COUNT(*) FROM source_version_chunks").fetchone()[0]
    finally:
        check.close()
    if content_count != scale or snapshot_count != scale:
        raise RuntimeError(f"synthetic seed count mismatch for scale {scale}")
    return {
        "chunk_count": content_count,
        "version_snapshot_count": snapshot_count,
        "source_version_id": version_id,
        "role_positions": positions,
    }


def nearest_rank(values: list[float], percentile: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    return ordered[max(0, math.ceil(percentile * len(ordered)) - 1)]


def summarize_ms(values_ns: list[int]) -> dict[str, float | int | None]:
    values_ms = [value / 1_000_000 for value in values_ns]
    return {
        "samples": len(values_ms),
        "p50_ms": round(statistics.median(values_ms), 3) if values_ms else None,
        "p95_ms_nearest_rank": round(nearest_rank(values_ms, 0.95), 3) if values_ms else None,
        "min_ms": round(min(values_ms), 3) if values_ms else None,
        "max_ms": round(max(values_ms), 3) if values_ms else None,
    }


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
        handle = kernel32.GetCurrentProcess()
        ok = psapi.GetProcessMemoryInfo(handle, ctypes.byref(counters), counters.cb)
        if not ok:
            return {"working_set_bytes": None, "peak_working_set_bytes": None}
        return {
            "working_set_bytes": int(counters.WorkingSetSize),
            "peak_working_set_bytes": int(counters.PeakWorkingSetSize),
        }

    try:
        import resource

        peak = int(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
        if sys.platform != "darwin":
            peak *= 1024
        return {"working_set_bytes": None, "peak_working_set_bytes": peak}
    except (ImportError, AttributeError, OSError):
        return {"working_set_bytes": None, "peak_working_set_bytes": None}


def load_search_api(database_path: Path):
    configure_offline(str(database_path))
    sys.path.insert(0, str(ROOT))

    from app.config import config
    from app.memory import database
    from app.memory.repos.chunk_repo import search_content_chunks

    config.DATABASE_PATH = str(database_path)
    config.EMBEDDING_PROVIDER = OFFLINE_PROVIDER
    config.EMBEDDING_DIM = EMBEDDING_DIM
    database._load_vector_extension = lambda _connection: False
    database.init_db()
    return search_content_chunks


def deny_worker_network() -> None:
    def deny_network(*_args: Any, **_kwargs: Any) -> None:
        raise RuntimeError("network access is disabled in this benchmark")

    socket.socket.connect = deny_network  # type: ignore[method-assign]
    socket.create_connection = deny_network  # type: ignore[assignment]


def benchmark_worker(database_path: Path, scale: int, case_id: str, repeat_hot: int) -> dict[str, Any]:
    search_content_chunks = load_search_api(database_path)

    queries = read_json(QUERIES_PATH)
    matching_cases = [case for case in queries["cases"] if case["id"] == case_id]
    if len(matching_cases) != 1:
        raise RuntimeError(f"query id is not present exactly once in frozen gold: {case_id}")
    case = matching_cases[0]
    positions = role_positions(scale)
    source_version_id = f"synthetic-version-{scale}"
    gold_ids = {role: f"c-{scale}-{positions[role]:05d}" for role in positions}
    candidate_cap = 20000

    deny_worker_network()

    memory_before = process_memory_bytes()
    query = case["query"]
    start = time.perf_counter_ns()
    cold_hits = search_content_chunks(query, limit=queries["top_k"], source_version_ids=[source_version_id])
    cold_ns = time.perf_counter_ns() - start
    cold_ids = [hit["id"] for hit in cold_hits]
    cold_version_ids = [hit.get("source_version_id") for hit in cold_hits]
    hot_samples: list[int] = []
    hot_ids: list[list[str]] = []
    for _ in range(repeat_hot):
        start = time.perf_counter_ns()
        hits = search_content_chunks(query, limit=queries["top_k"], source_version_ids=[source_version_id])
        hot_samples.append(time.perf_counter_ns() - start)
        hot_ids.append([hit["id"] for hit in hits])

    memory_after = process_memory_bytes()
    gold_role = case.get("gold_role")
    gold_id = gold_ids[gold_role] if gold_role else None
    rank = cold_ids.index(gold_id) + 1 if gold_id in cold_ids else None
    decoy_role = case.get("decoy_role")
    decoy_id = gold_ids[decoy_role] if decoy_role else None
    decoy_rank = cold_ids.index(decoy_id) + 1 if decoy_id in cold_ids else None
    result = {
        "id": case["id"],
        "category": case["category"],
        "cold_result_count": len(cold_hits),
        "cold_latency_ms": round(cold_ns / 1_000_000, 3),
        "hot_latency_ms": [round(value / 1_000_000, 3) for value in hot_samples],
        "gold_role": gold_role,
        "gold_chunk_id": gold_id,
        "gold_chunk_index": positions[gold_role] if gold_role else None,
        "gold_rank_at_5": rank,
        "gold_hit_at_5": rank is not None,
        "decoy_chunk_id": decoy_id,
        "decoy_rank_at_5": decoy_rank,
        "no_answer_retrieval_candidate_count": len(cold_hits) if gold_role is None else None,
        "all_results_within_requested_source_version": all(
            version_id == source_version_id for version_id in cold_version_ids
        ),
        "hot_results_stable_vs_first_call": all(ids == cold_ids for ids in hot_ids),
        "cold_top_chunk_ids": cold_ids,
    }
    return {
        "scale": scale,
        "hot_repeats": repeat_hot,
        "case": result,
        "cold_latency_ns": cold_ns,
        "hot_latency_ns": hot_samples,
        "memory": {
            "process_working_set_before_retrieval_bytes": memory_before["working_set_bytes"],
            "process_working_set_after_retrieval_bytes": memory_after["working_set_bytes"],
            "process_peak_working_set_bytes": memory_after["peak_working_set_bytes"],
            "process_peak_scope": "fresh per-query latency worker process; includes interpreter/import baseline and retrieval calls, excludes parent corpus seeding",
        },
    }


def memory_probe_worker(database_path: Path, scale: int, case_id: str) -> dict[str, Any]:
    search_content_chunks = load_search_api(database_path)
    queries = read_json(QUERIES_PATH)
    case = next((item for item in queries["cases"] if item["id"] == case_id), None)
    if case is None:
        raise RuntimeError(f"query id is not present exactly once in frozen gold: {case_id}")
    deny_worker_network()
    memory_before = process_memory_bytes()
    tracemalloc.start()
    try:
        hits = search_content_chunks(
            case["query"], limit=queries["top_k"], source_version_ids=[f"synthetic-version-{scale}"],
        )
        _current, python_peak = tracemalloc.get_traced_memory()
    finally:
        tracemalloc.stop()
    memory_after = process_memory_bytes()
    return {
        "query_id": case_id,
        "returned_candidate_count": len(hits),
        "python_tracemalloc_peak_bytes_one_query": int(python_peak),
        "process_working_set_before_bytes": memory_before["working_set_bytes"],
        "process_working_set_after_bytes": memory_after["working_set_bytes"],
        "process_peak_working_set_bytes": memory_after["peak_working_set_bytes"],
        "scope": "one retrieval call in a separate fresh worker with tracemalloc enabled; timing is not used as a latency sample",
    }


def minimal_worker_environment(database_path: Path) -> dict[str, str]:
    environment = {
        "PATH": os.environ.get("PATH", ""),
        "PYTHON_DOTENV_DISABLED": "1",
        "DATABASE_PATH": str(database_path),
        "EMBEDDING_PROVIDER": OFFLINE_PROVIDER,
        "EMBEDDING_DIM": str(EMBEDDING_DIM),
    }
    for name in ("SYSTEMROOT", "WINDIR", "TEMP", "TMP", "PYTHONHOME"):
        value = os.environ.get(name)
        if value is not None:
            environment[name] = value
    for name in SENSITIVE_ENV_NAMES:
        environment[name] = ""
    return environment


def collect_git_state() -> dict[str, Any]:
    def git_text(*args: str) -> str:
        completed = subprocess.run(
            ["git", *args], cwd=ROOT, check=True, capture_output=True, text=True,
        )
        return completed.stdout.strip()

    source_status = git_text("status", "--short", "--", *RETRIEVAL_SOURCE_PATHS)
    diff_unstaged = subprocess.run(
        ["git", "diff", "--quiet", "--", *RETRIEVAL_SOURCE_PATHS], cwd=ROOT,
    ).returncode == 0
    diff_staged = subprocess.run(
        ["git", "diff", "--cached", "--quiet", "--", *RETRIEVAL_SOURCE_PATHS], cwd=ROOT,
    ).returncode == 0
    return {
        "head": git_text("rev-parse", "HEAD"),
        "retrieval_source_worktree_status": source_status,
        "retrieval_source_matches_head": diff_unstaged and diff_staged,
        "retrieval_source_sha256": {path: sha256_file(ROOT / path) for path in RETRIEVAL_SOURCE_PATHS},
    }


def host_environment() -> dict[str, Any]:
    total_memory = None
    if os.name == "nt":
        import ctypes

        class MemoryStatus(ctypes.Structure):
            _fields_ = [
                ("dwLength", ctypes.c_ulong),
                ("dwMemoryLoad", ctypes.c_ulong),
                ("ullTotalPhys", ctypes.c_ulonglong),
                ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong),
                ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong),
                ("ullAvailVirtual", ctypes.c_ulonglong),
                ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
            ]

        status = MemoryStatus()
        status.dwLength = ctypes.sizeof(status)
        global_memory_status_ex = ctypes.windll.kernel32.GlobalMemoryStatusEx
        global_memory_status_ex.argtypes = [ctypes.POINTER(MemoryStatus)]
        global_memory_status_ex.restype = ctypes.c_int
        if global_memory_status_ex(ctypes.byref(status)):
            total_memory = int(status.ullTotalPhys)
    return {
        "os": platform.system(),
        "os_release": platform.release(),
        "machine": platform.machine(),
        "processor": platform.processor() or None,
        "logical_cpu_count": os.cpu_count(),
        "total_physical_memory_bytes": total_memory,
        "python_version": platform.python_version(),
        "python_implementation": platform.python_implementation(),
        "sqlite_version": sqlite3.sqlite_version,
    }


def summarize_scale(
    scale: int,
    seeded: dict[str, Any],
    workers: list[dict[str, Any]],
    expected_cases: list[dict[str, Any]],
    candidate_cap: int,
    timed_out_case: dict[str, Any] | None,
    memory_probe: dict[str, Any] | None,
    repeat_hot: int,
) -> dict[str, Any]:
    cases = [worker["case"] for worker in workers]
    cold_summary = summarize_ms([worker["cold_latency_ns"] for worker in workers])
    cold_summary.update({"expected_samples": len(expected_cases), "complete": len(workers) == len(expected_cases)})
    hot_count = sum(len(worker["hot_latency_ns"]) for worker in workers)
    hot_summary = summarize_ms([value for worker in workers for value in worker["hot_latency_ns"]])
    hot_summary.update({"expected_samples": len(expected_cases) * repeat_hot, "complete": hot_count == len(expected_cases) * repeat_hot})
    if repeat_hot < 5:
        for summary in (cold_summary, hot_summary):
            summary["p50_ms"] = None
            summary["p95_ms_nearest_rank"] = None
            summary["percentiles_suppressed_reason"] = "stage-0 diagnostic has fewer than five hot repetitions; retain raw per-query samples, do not claim P50/P95"
    expected_positive = sum(case.get("gold_role") is not None for case in expected_cases)
    positive = [case for case in cases if case["gold_role"] is not None]
    hits = sum(case["gold_hit_at_5"] for case in positive)
    ranks = [case["gold_rank_at_5"] for case in positive]
    no_answer = next((case for case in cases if case["gold_role"] is None), None)
    outside = next((case for case in cases if case["id"] == "target-after-legacy-cap"), None)
    measured_ids = {case["id"] for case in cases}
    return {
        "scale": scale,
        "measurement_status": "complete" if len(cases) == len(expected_cases) and timed_out_case is None else "partial",
        "seed": seeded,
        "candidate_cap_applied_by_existing_code": candidate_cap,
        "cold_definition": "first retrieval call for each query in its own fresh worker process; SQLite/OS file cache is not flushed or controlled",
        "hot_definition": f"the next {repeat_hot} identical call(s) for that query in the same worker process",
        "cold_latency": cold_summary,
        "hot_latency": hot_summary,
        "retrieval_correctness": {
            "positive_query_count": len(positive),
            "expected_positive_query_count": expected_positive,
            "gold_hit_count_at_5": hits,
            "gold_hit_rate_at_5": round(hits / len(positive), 4) if positive else None,
            "gold_mrr_at_5": round(sum((1 / rank) if rank is not None else 0 for rank in ranks) / len(positive), 4) if positive else None,
            "no_answer_retrieval_candidate_count": no_answer["no_answer_retrieval_candidate_count"] if no_answer else None,
            "no_answer_candidate_count_is_not_qa_refusal_or_unsupported_answer_rate": True,
            "qa_abstention_rate": None,
            "unsupported_answer_rate": None,
            "outside_legacy_cap_gold_chunk_index": outside["gold_chunk_index"] if outside else None,
            "outside_legacy_cap_gold_index_exceeds_20000": outside["gold_chunk_index"] >= candidate_cap if outside else None,
            "outside_legacy_cap_gold_hit_at_5": outside["gold_hit_at_5"] if outside else None,
            "all_results_within_requested_source_version": all(case["all_results_within_requested_source_version"] for case in cases) if cases else None,
            "all_hot_rankings_stable": all(case["hot_results_stable_vs_first_call"] for case in cases) if cases else None,
        },
        "completed_query_ids": [case["id"] for case in cases],
        "unmeasured_query_ids": [case["id"] for case in expected_cases if case["id"] not in measured_ids],
        "timed_out_case": timed_out_case,
        "cases": cases,
        "memory": memory_probe,
    }


def write_checkpoint(evidence_path: Path, report: dict[str, Any]) -> None:
    evidence_path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", dir=evidence_path.parent,
            prefix=evidence_path.stem + ".", suffix=".tmp", delete=False,
        ) as handle:
            temp_path = Path(handle.name)
            json.dump(report, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, evidence_path)
    finally:
        if temp_path is not None and temp_path.exists():
            temp_path.unlink()


def run_benchmark(evidence_path: Path, selected_scales: list[int] | None, repeat_hot: int) -> dict[str, Any]:
    configure_offline()
    corpus = read_json(CORPUS_PATH)
    queries = read_json(QUERIES_PATH)
    if sorted(corpus["scales"]) != [1000, 10000, 50000]:
        raise RuntimeError("fixture scales do not match the frozen 1k/10k/50k set")
    if len(queries["cases"]) != 6 or queries["top_k"] != 5:
        raise RuntimeError("fixture query set changed; review and freeze it before benchmarking")
    if repeat_hot < 1:
        raise RuntimeError("at least one hot repeat is required")
    selected_scales = list(corpus["scales"] if selected_scales is None else selected_scales)
    if not selected_scales or any(scale not in corpus["scales"] for scale in selected_scales):
        raise RuntimeError("selected scales must be a nonempty subset of the frozen scales")

    report = {
        "evidence_schema": "scale-optimization-baseline/v1",
        "status": "in_progress",
        "captured_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "rollback_tag_verification": {
            "command": "git ls-remote origin refs/tags/v0.1.0-alpha.1 refs/tags/v0.1.0-alpha.1^{}",
            "tag_object_sha": "530c96542b637e289d2ab31b0801838b06ab5fad",
            "peeled_commit_sha": "bbc758f9bc6bd84f998f3cea44f96c3e9120b751",
            "result": "verified against requested rollback commit before benchmark; no tag or remote was changed",
        },
        "repository": collect_git_state(),
        "environment": host_environment(),
        "isolation": {
            "database": "fresh temporary SQLite per scale; seeded only with synthetic source/version/graph/chunk rows; deleted when run exits",
            "dotenv_loading": "PYTHON_DOTENV_DISABLED=1 set before importing app.config; project python-dotenv uses its native disabled check and no .env contents are read",
            "credential_environment_variables": "known provider-key and vault-key variables explicitly blanked in parent and workers; values were not inspected or emitted",
            "embedding": "repository hash n-gram fallback only (provider=ngram, dimension=256); no sentence-transformer model loaded",
            "optional_sqlite_vector_extension": "disabled; this path uses the repository's Python cosine scorer",
            "network": "socket connection APIs fail closed in measurement workers; no external/model calls",
            "fixture_content": "generated from the checked-in deterministic synthetic material definition; no real or user data",
            "dependency_installation": "none; existing project virtual environment invoked offline with no sync",
        },
        "fixed_fixture": {
            "corpus_definition": "tests/fixtures/scale_optimization/corpus.json",
            "corpus_sha256": sha256_file(CORPUS_PATH),
            "query_gold": "tests/fixtures/scale_optimization/queries.json",
            "query_gold_sha256": sha256_file(QUERIES_PATH),
            "scale_counts": corpus["scales"],
            "fixed_query_count": len(queries["cases"]),
            "query_ids": [case["id"] for case in queries["cases"]],
            "top_k": queries["top_k"],
            "seed_batch_size": CHUNK_BATCH_SIZE,
            "content_chunk_id_format": "c-{scale}-{chunk_index:05d}",
            "retrieval_candidate_cap": corpus["retrieval_candidate_cap"],
            "gold_interpretation": "synthetic chunk retrieval relevance only; 90°C is an intentionally fabricated conflict value, not a scientific/content-quality claim",
        },
        "measurement_method": {
            "api": "app.memory.repos.chunk_repo.search_content_chunks(query, limit=5, source_version_ids=[synthetic_version_id])",
            "scope": "existing source-version-scoped content-chunk retrieval only: SQL candidate fetch, query embedding, cosine scoring, keyword boost, and ranking",
            "cold_calls_per_query": 1,
            "hot_repeats_per_query": repeat_hot,
            "selected_scales_for_this_run": selected_scales,
            "stage_0_diagnostic_only": repeat_hot < 5,
            "per_query_worker_timeout_seconds": PER_QUERY_TIMEOUT_SECONDS,
            "per_scale_total_timeout_seconds": PER_SCALE_TIMEOUT_SECONDS,
            "cold_latency_definition": "first retrieval call for each query in its own fresh worker process; OS file cache is uncontrolled and not flushed",
            "hot_latency_definition": f"next {repeat_hot} identical call(s) in that same worker process",
            "latency_instrumentation": "tracemalloc is disabled during cold/hot timing; each timed API call runs in a fresh per-query worker process",
            "percentiles": "stage-0 one-hot diagnostic suppresses P50/P95 and records raw query samples; use at least five repeats and a complete case set for percentile reporting",
            "correctness": "fixed chunk-id gold hit@5 and MRR for five answerable cases; no-answer records retrieval candidate count only; records whether the >20k target is returned",
            "memory": "one separate tracemalloc-enabled retrieval probe per completed scale using the fixed multi-object query; its timing is excluded from latency percentiles; process working set is also recorded",
            "answer_model_latency": None,
            "answer_model_latency_reason": "not measured: no LLM or online model calls are permitted in this offline baseline",
            "latency_budget": None,
            "quality_threshold": None,
            "threshold_decision": "pending Main Agent; measured local baseline is not itself an acceptance threshold",
        },
        "limitations": [
            "Synthetic lexical material and hash n-gram embeddings do not represent semantic answer quality or user corpora; the 90°C value is an intentionally synthetic conflicting record, not a scientific fact or content-quality gold.",
            "Cold means first application retrieval call in a fresh process; the operating-system file cache was not cleared and physical cold-disk latency is unknown.",
            "The no-answer case records retrieval candidate count only; this harness does not run QA and therefore does not measure refusal behavior or unsupported-answer rate.",
            "This does not measure BookAsk orchestration, graph/node/memory search, LLM response quality or latency, live web search, async job behavior, or production concurrency.",
            "The 20,000-row candidate cap is the current implementation behavior; this benchmark does not validate an optimization.",
            "Hardware and one local configuration do not establish production-wide capacity or budgets.",
        ],
        "scales": [],
        "not_started_scales": list(corpus["scales"]),
        "output_path": str(evidence_path.relative_to(ROOT)).replace("\\", "/"),
    }
    write_checkpoint(evidence_path, report)
    completed_scales: list[dict[str, Any]] = []
    abort_remaining_scales = False

    for scale_index, scale in enumerate(selected_scales):
        if abort_remaining_scales:
            break
        scale_started = time.monotonic()
        with tempfile.TemporaryDirectory(prefix="knownexus-scale-baseline-") as temp_dir:
            database_path = Path(temp_dir) / f"synthetic-{scale}.sqlite3"
            seeded = seed_database(database_path, scale, corpus)
            workers = []
            timed_out_case = None
            for case in queries["cases"]:
                remaining = PER_SCALE_TIMEOUT_SECONDS - (time.monotonic() - scale_started)
                if remaining <= 0:
                    timed_out_case = {
                        "query_id": case["id"],
                        "reason": "per-scale time budget was exhausted before this worker started",
                        "per_scale_timeout_seconds": PER_SCALE_TIMEOUT_SECONDS,
                    }
                    break
                timeout_seconds = min(PER_QUERY_TIMEOUT_SECONDS, max(1, int(remaining)))
                worker_started = time.monotonic()
                try:
                    completed = subprocess.run(
                        [sys.executable, str(Path(__file__).resolve()), "--worker", str(database_path), str(scale), case["id"], str(repeat_hot)],
                        cwd=ROOT,
                        env=minimal_worker_environment(database_path),
                        check=True,
                        capture_output=True,
                        text=True,
                        timeout=timeout_seconds,
                    )
                except subprocess.TimeoutExpired:
                    timed_out_case = {
                        "query_id": case["id"],
                        "reason": "worker exceeded its bound; no per-call result JSON was returned",
                        "timeout_seconds": timeout_seconds,
                        "worker_wall_seconds": round(time.monotonic() - worker_started, 3),
                        "latency_instrumentation": "tracemalloc disabled",
                    }
                    break
                workers.append(json.loads(completed.stdout))
                checkpoint_scale = summarize_scale(
                    scale, seeded, workers, queries["cases"], corpus["retrieval_candidate_cap"], None, None,
                    repeat_hot,
                )
                report["scales"] = completed_scales + [checkpoint_scale]
                report["not_started_scales"] = [
                    item for item in corpus["scales"] if item not in [result["scale"] for result in completed_scales] and item != scale
                ]
                write_checkpoint(evidence_path, report)

            memory_probe = None
            latency_complete = len(workers) == len(queries["cases"]) and timed_out_case is None
            if latency_complete:
                remaining = PER_SCALE_TIMEOUT_SECONDS - (time.monotonic() - scale_started)
                if remaining > 0:
                    probe_case_id = "multi-object-energy"
                    timeout_seconds = min(PER_QUERY_TIMEOUT_SECONDS, max(1, int(remaining)))
                    probe_started = time.monotonic()
                    try:
                        completed = subprocess.run(
                            [sys.executable, str(Path(__file__).resolve()), "--memory-probe", str(database_path), str(scale), probe_case_id],
                            cwd=ROOT,
                            env=minimal_worker_environment(database_path),
                            check=True,
                            capture_output=True,
                            text=True,
                            timeout=timeout_seconds,
                        )
                        memory_probe = json.loads(completed.stdout)
                    except subprocess.TimeoutExpired:
                        memory_probe = {
                            "status": "timed_out",
                            "query_id": probe_case_id,
                            "timeout_seconds": timeout_seconds,
                            "worker_wall_seconds": round(time.monotonic() - probe_started, 3),
                            "scope": "separate one-query tracemalloc probe; excluded from latency percentiles",
                        }
                else:
                    memory_probe = {
                        "status": "not_run",
                        "reason": "per-scale time budget exhausted after latency measurements",
                        "scope": "separate one-query tracemalloc probe; excluded from latency percentiles",
                    }

            scale_result = summarize_scale(
                scale, seeded, workers, queries["cases"], corpus["retrieval_candidate_cap"], timed_out_case, memory_probe,
                repeat_hot,
            )
            scale_result["scale_wall_seconds_including_seed_and_workers"] = round(time.monotonic() - scale_started, 3)
            completed_scales.append(scale_result)
            report["scales"] = completed_scales
            report["not_started_scales"] = [
                item for item in corpus["scales"] if item not in [result["scale"] for result in completed_scales]
            ]
            if timed_out_case is not None:
                abort_remaining_scales = True
                report["run_stop_reason"] = "stopped after the first bounded timeout; remaining cases and scales are unmeasured"
            write_checkpoint(evidence_path, report)

    complete = (
        len(completed_scales) == len(corpus["scales"])
        and all(scale_result["measurement_status"] == "complete" for scale_result in completed_scales)
        and all(isinstance(scale_result["memory"], dict) and scale_result["memory"].get("status") not in {"timed_out", "not_run"}
                for scale_result in completed_scales)
    )
    report["status"] = "complete baseline; acceptance thresholds pending Main decision" if complete else "partial baseline; see timeout and unmeasured scopes"
    report["captured_at_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    write_checkpoint(evidence_path, report)
    return report
def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        help="required for a new benchmark run; must be a new path that does not exist",
    )
    parser.add_argument("--worker", nargs=4, metavar=("DATABASE", "SCALE", "CASE_ID", "HOT_REPEATS"))
    parser.add_argument("--memory-probe", nargs=3, metavar=("DATABASE", "SCALE", "CASE_ID"))
    parser.add_argument("--scales", nargs="*", type=int, help="optional subset of the fixed 1k/10k/50k corpus scales")
    parser.add_argument("--hot-repeats", type=int, default=REPEAT_HOT, help="identical hot calls per query (use 1 only for stage-0 diagnostics)")
    args = parser.parse_args()
    if args.worker:
        result = benchmark_worker(Path(args.worker[0]), int(args.worker[1]), args.worker[2], int(args.worker[3]))
        print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
        return 0
    if args.memory_probe:
        result = memory_probe_worker(Path(args.memory_probe[0]), int(args.memory_probe[1]), args.memory_probe[2])
        print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
        return 0
    if args.output is None:
        parser.error("--output is required for a new benchmark run; choose a new path so the frozen baseline is not overwritten")
    evidence_path = args.output if args.output.is_absolute() else ROOT / args.output
    evidence_path = evidence_path.resolve()
    try:
        evidence_path.relative_to(ROOT.resolve())
    except ValueError:
        parser.error("--output must be inside the repository")
    if evidence_path.resolve() == DEFAULT_EVIDENCE_PATH.resolve():
        parser.error("the frozen stage-0 baseline path is protected; choose a new output path")
    if evidence_path.exists():
        parser.error(f"--output already exists; refusing to overwrite historical evidence: {evidence_path}")
    report = run_benchmark(evidence_path, args.scales, args.hot_repeats)
    print(json.dumps({
        "status": report["status"],
        "head": report["repository"]["head"],
        "evidence": str(evidence_path.relative_to(ROOT)).replace("\\", "/"),
        "scales": [
            {
                "scale": result["scale"],
                "cold_p50_ms": result["cold_latency"]["p50_ms"],
                "cold_p95_ms": result["cold_latency"]["p95_ms_nearest_rank"],
                "hot_p50_ms": result["hot_latency"]["p50_ms"],
                "hot_p95_ms": result["hot_latency"]["p95_ms_nearest_rank"],
                "hit_at_5": result["retrieval_correctness"]["gold_hit_rate_at_5"],
                "memory_probe_tracemalloc_peak_bytes": (
                    result["memory"].get("python_tracemalloc_peak_bytes_one_query")
                    if isinstance(result["memory"], dict) else None
                ),
                "measurement_status": result["measurement_status"],
            }
            for result in report["scales"]
        ],
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
