"""Isolated S/M/L generation-mock and galaxy-API scale baseline.

Run from the repository root with the already-provisioned environment:
    uv run --offline --no-sync python tests/benchmark_generation_galaxy_scale.py

The script disables dotenv before importing the application, clears known
provider credentials in this child process, uses temporary SQLite databases,
and replaces every generation model/embedding boundary with deterministic
in-process stubs. It does not start a listener or call a real provider.
"""

from __future__ import annotations

import ctypes
import ctypes.wintypes
import gc
import hashlib
import json
import math
import os
import platform
import statistics
import sys
import tempfile
import time
import tracemalloc
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock


# Establish safety before any application module imports app.config.
_TEMP_ROOT = tempfile.TemporaryDirectory(prefix="knownexus-scale-baseline-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_TEMP_ROOT.name) / "bootstrap.db")
for _name in (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "TAVILY_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "AZURE_OPENAI_API_KEY",
    "MODEL_VAULT_KEY",
    "OPEN_METEO_API_KEY",
):
    os.environ[_name] = ""
os.environ.update({
    "LONG_TEXT_THRESHOLD": "30000",
    "BOOK_TEXT_THRESHOLD": "150000",
    "SINGLE_LLM_CHUNK_LIMIT": "20000",
    "MAX_CONTENT_LENGTH": "80000",
    "CHUNK_OVERLAP_RATIO": "0.1",
    "SEMANTIC_ALIGN_ENABLED": "false",
    "CONCEPT_LLM_DISAMBIGUATION": "false",
})

# Guard against any dotenv implementation/configuration accidentally reading a
# file. app.config imports this patched function only after this point.
import dotenv  # noqa: E402

dotenv.load_dotenv = lambda *args, **kwargs: False  # type: ignore[assignment]

import sqlite3  # noqa: E402
import subprocess  # noqa: E402


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
EVIDENCE_PATH = ROOT / "docs" / "evidence" / "scale-generation-galaxy-baseline-2026-09-30.json"
HOT_REPEATS = 5
GALAXY_REQUEST_TIMEOUT_SECONDS = 20
GALAXY_MEMORY_PROBE_TIMEOUT_SECONDS = 20
GALAXY_WARM_REPEATS = 1
SINGLE_SHOT_RESPONSE = """【图表类型】: 流程图
【Mermaid】:
```mermaid
graph TD
    A[合成概念] --> B[合成结论]
```
【Markdown大纲】:
# 合成基准
- 合成概念
- 合成结论
【节点数据】:
```json
[
  {"id":"A","label":"合成概念","note":"只用于隔离基准的合成节点。","node_type":"concept","parent_id":"","related_nodes":["B"]},
  {"id":"B","label":"合成结论","note":"只用于隔离基准的合成节点。","node_type":"conclusion","parent_id":"","related_nodes":["A"]}
]
```
【知识合同】:
```json
{"schema_version":"knowledge-contract/v1","main_question":"合成基准测量什么？","key_points":[],"nodes":[{"id":"A","label":"合成概念","note":"只用于隔离基准的合成节点。","node_type":"concept","evidence":[]},{"id":"B","label":"合成结论","note":"只用于隔离基准的合成节点。","node_type":"conclusion","evidence":[]}],"relations":[],"sources":[],"quality_issues":[]}
```
"""


class NoProvider:
    """A tripwire: a provider invocation is a benchmark failure."""

    calls = 0

    def invoke(self, *_args, **_kwargs):
        type(self).calls += 1
        raise AssertionError("real/mock model object invoke must be intercepted")


def _git_commit() -> str:
    result = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True,
        text=True, check=True,
    )
    return result.stdout.strip()


def _sha256_json(value: object) -> str:
    raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _percentile95(values: list[float]) -> float | None:
    if not values:
        return None
    return sorted(values)[max(0, math.ceil(0.95 * len(values)) - 1)]


def _stats(values: list[float]) -> dict[str, float | int | str | None]:
    if not values:
        return {
            "samples": 0,
            "median": None,
            "p95": None,
            "p95_reason": "no samples",
            "min": None,
            "max": None,
        }
    return {
        "samples": len(values),
        "median": round(statistics.median(values), 3),
        "p95": round(float(_percentile95(values)), 3) if len(values) >= 5 else None,
        "p95_reason": None if len(values) >= 5 else f"only {len(values)} sample(s); P95 requires at least 5 and is not reported",
        "min": round(min(values), 3),
        "max": round(max(values), 3),
    }


def _process_memory() -> dict[str, int | None]:
    """Return current and process-peak working set on Windows, when available."""
    if sys.platform != "win32":
        return {"working_set_bytes": None, "peak_working_set_bytes": None}

    class _Counters(ctypes.Structure):
        _fields_ = [
            ("cb", ctypes.wintypes.DWORD),
            ("PageFaultCount", ctypes.wintypes.DWORD),
            ("PeakWorkingSetSize", ctypes.c_size_t),
            ("WorkingSetSize", ctypes.c_size_t),
            ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
            ("QuotaPagedPoolUsage", ctypes.c_size_t),
            ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
            ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
            ("PagefileUsage", ctypes.c_size_t),
            ("PeakPagefileUsage", ctypes.c_size_t),
        ]

    try:
        counters = _Counters()
        counters.cb = ctypes.sizeof(counters)
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        ok = ctypes.windll.psapi.GetProcessMemoryInfo(
            handle, ctypes.byref(counters), counters.cb,
        )
        if not ok:
            return {"working_set_bytes": None, "peak_working_set_bytes": None}
        return {
            "working_set_bytes": int(counters.WorkingSetSize),
            "peak_working_set_bytes": int(counters.PeakWorkingSetSize),
        }
    except Exception:
        return {"working_set_bytes": None, "peak_working_set_bytes": None}


def _make_fixture(size: int, *, chapters: int = 0) -> str:
    if chapters:
        target_per_chapter = size // chapters
        parts: list[str] = []
        for number in range(1, chapters + 1):
            heading = f"第{number}章 合成规模基准\n"
            remaining = target_per_chapter - len(heading)
            unit = "合成正文用于固定输入长度和本地分块计时。\n"
            body = (unit * math.ceil(remaining / len(unit)))[:remaining]
            parts.append(heading + body)
        content = "".join(parts)
        if len(content) < size:
            content += "合" * (size - len(content))
        return content[:size]

    unit = "合成说明用于固定输入长度和本地分块计时。\n\n"
    return (unit * math.ceil(size / len(unit)))[:size]


def _generation_sample(content: str) -> dict:
    from app.memory import embeddings
    from app.services import graph_generation, longtext, relation_claim_pipeline

    telemetry: dict[str, float] = defaultdict(float)
    call_counts: Counter[str] = Counter()
    sample_info: dict[str, int | str] = {}
    no_provider = NoProvider()

    def timed(name, fn):
        def wrapped(*args, **kwargs):
            started = time.perf_counter_ns()
            try:
                return fn(*args, **kwargs)
            finally:
                telemetry[name] += (time.perf_counter_ns() - started) / 1_000_000
        return wrapped

    def mock_text(_llm, _prompt: str) -> str:
        started = time.perf_counter_ns()
        call_counts["single_shot_generation"] += 1
        try:
            return SINGLE_SHOT_RESPONSE
        finally:
            telemetry["mock_text_stub_overhead_ms"] += (time.perf_counter_ns() - started) / 1_000_000

    def mock_longtext_structured(prompt: str, llm=None, retries: int = 1):
        del llm, retries
        started = time.perf_counter_ns()
        try:
            if prompt.startswith("你是知识脉络抽取器"):
                call_counts["chunk_extract"] += 1
                return {
                    "main_question": "合成材料的固定基准问题是什么？",
                    "key_points": [],
                    "concepts": [{
                        "label": "合成基准概念",
                        "note": "由确定性 mock 返回，仅用于测量服务路径。",
                        "evidence": [],
                        "node_type": "concept",
                    }],
                    "relations": [],
                }
            if prompt.startswith("你是脉络图整合器"):
                call_counts["longtext_reduce"] += 1
                return {
                    "mermaid": "graph TD\n    A[合成概念] --> B[合成结论]",
                    "markdown": "# 合成基准\n- 合成概念\n- 合成结论",
                    "title": "合成规模基准",
                    "main_question": "合成材料的固定基准问题是什么？",
                    "key_points": [],
                }
            call_counts["unclassified_longtext_mock"] += 1
            raise AssertionError("unexpected long-text structured prompt")
        finally:
            telemetry["mock_structured_stub_overhead_ms"] += (time.perf_counter_ns() - started) / 1_000_000

    def mock_relation_structured(prompt: str, llm=None, retries: int = 1):
        del prompt, llm, retries
        call_counts["source_claim_extraction"] += 1
        return {"claims": []}

    def mock_embed(texts: list[str]) -> list[list[float]]:
        started = time.perf_counter_ns()
        try:
            call_counts["embedding_mock_batches"] += 1
            call_counts["embedding_mock_items"] += len(texts)
            return [[0.0] * 8 for _ in texts]
        finally:
            telemetry["embedding_stub_overhead_ms"] += (time.perf_counter_ns() - started) / 1_000_000

    original_map_reduce = longtext.map_reduce
    original_relation_stage = graph_generation._generate_source_bound_relation_candidates
    with (
        mock.patch.object(graph_generation, "classify_content", timed("classification_ms", graph_generation.classify_content)),
        mock.patch.object(graph_generation, "_invoke_text", mock_text),
        mock.patch.object(graph_generation, "_generate_single_shot", timed("single_shot_core_ms", graph_generation._generate_single_shot)),
        mock.patch.object(graph_generation, "map_reduce", timed("map_reduce_core_ms", original_map_reduce)),
        mock.patch.object(longtext, "map_reduce", timed("map_reduce_core_ms", original_map_reduce)),
        mock.patch.object(graph_generation, "prepare_book_payload", timed("book_preparation_core_ms", graph_generation.prepare_book_payload)),
        mock.patch.object(graph_generation, "_generate_source_bound_relation_candidates", timed("source_relation_pipeline_ms", original_relation_stage)),
        mock.patch.object(graph_generation, "validate_mermaid", timed("mermaid_validation_ms", graph_generation.validate_mermaid)),
        mock.patch.object(longtext, "invoke_structured", mock_longtext_structured),
        mock.patch.object(relation_claim_pipeline, "invoke_structured", mock_relation_structured),
        mock.patch.object(embeddings, "embed_texts", mock_embed),
        mock.patch.object(longtext, "embed_texts", mock_embed),
    ):
        started = time.perf_counter_ns()
        result = graph_generation.generate_graph_fields(
            content,
            output_format="both",
            llm=no_provider,
            learning_goal="合成基准",
            generation_depth="standard",
        )
        total_ms = (time.perf_counter_ns() - started) / 1_000_000

    if no_provider.calls:
        raise AssertionError(f"provider tripwire fired {no_provider.calls} time(s)")
    if result.get("error"):
        raise RuntimeError(f"mocked generation returned an error: {result['error']}")
    chapter_payloads = result.get("chapter_payloads") or []
    knowledge_contract = result.get("knowledge_contract") or {}
    chunk_count = len(result.get("long_text_chunks") or []) + sum(
        len(chapter.get("chunks") or []) for chapter in chapter_payloads
    )
    sample_info.update({
        "classified_tier": str(result.get("long_text_tier") or ""),
        "chunks_returned": chunk_count,
        "chapters_returned": len(chapter_payloads),
        "contract_nodes_returned": len(knowledge_contract.get("nodes") or []),
        "source_relation_status": knowledge_contract.get("relation_generation", {}).get("status", "not-returned"),
        "quality_issue_codes": sorted({
            str(issue.get("code")) for issue in knowledge_contract.get("quality_issues") or []
            if isinstance(issue, dict) and issue.get("code")
        }),
        "mermaid_chars": len(result.get("graph_mermaid") or ""),
        "markdown_chars": len(result.get("graph_markdown") or ""),
    })
    return {
        "total_generate_graph_fields_ms": round(total_ms, 3),
        "nested_stage_ms": {key: round(value, 3) for key, value in telemetry.items()},
        "mock_call_counts": dict(call_counts),
        "actual_provider_invocations": no_provider.calls,
        "model_latency_measured": False,
        "summary": sample_info,
    }


def _run_generation_benchmarks() -> dict:
    cases = [
        ("S", 8000, 0),
        ("M", 60000, 0),
        ("L", 180000, 8),
    ]
    results = []
    for expected_tier, size, chapter_count in cases:
        content = _make_fixture(size, chapters=chapter_count)
        input_hash = hashlib.sha256(content.encode("utf-8")).hexdigest()
        measurements = []
        cold_sample = None
        for index in range(1 + HOT_REPEATS):
            measured = _generation_sample(content)
            if measured["summary"]["classified_tier"] != expected_tier:
                raise AssertionError(
                    f"expected tier {expected_tier}, got {measured['summary']['classified_tier']}"
                )
            measured["sample"] = "first_run_after_imports" if index == 0 else f"hot_{index}"
            if index == 0:
                cold_sample = measured
            else:
                measurements.append(measured)
        results.append({
            "tier": expected_tier,
            "input_chars": len(content),
            "input_sha256": input_hash,
            "requested_chapters_for_L_fixture": chapter_count,
            "first_run_after_imports": cold_sample,
            "hot_samples": measurements,
            "hot_stats": {
                "total_generate_graph_fields_ms": _stats(
                    [float(item["total_generate_graph_fields_ms"]) for item in measurements]
                ),
                "nested_stage_ms": {
                    stage: _stats([float(item["nested_stage_ms"].get(stage, 0.0)) for item in measurements])
                    for stage in sorted({
                        key for item in measurements for key in item["nested_stage_ms"]
                    })
                },
                "mock_call_counts_per_hot_sample": measurements[0]["mock_call_counts"],
            },
        })
    return {
        "method": "Direct generate_graph_fields service path with deterministic local model, relation-claim, and embedding stubs; one first-run sample and five hot repeats per tier.",
        "input_cases": ["S: 8,000 chars", "M: 60,000 chars", "L: 180,000 chars / 8 synthetic chapters"],
        "thresholds": {"S_max_chars": 30000, "M_max_chars": 150000, "chunk_chars": 20000},
        "interpretation": "All provider response latencies are excluded. First-run means first sample after module imports, not a fresh-process/cold-machine startup. Nested phase timers overlap with total and each other. This is not generation POST/API or real-model end-to-end latency.",
        "cases": results,
    }


def _write_galaxy_fixture(database_path: Path, node_count: int, link_count: int) -> str:
    from app.memory.database import init_db

    from app.config import config

    config.DATABASE_PATH = str(database_path)
    init_db()
    conn = sqlite3.connect(database_path)
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        domain_id = "domain-benchmark"
        conn.execute(
            "INSERT INTO domains (id,name,color,concept_count,created_at) VALUES (?,?,?,?,?)",
            (domain_id, "合成基准领域", "#4A8DFF", node_count, "2026-01-01 00:00:00"),
        )
        conn.executemany(
            """INSERT INTO concepts
               (id,canonical_label,summary,domain_id,mention_count,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?)""",
            (
                (f"c{idx:06d}", f"合成概念{idx:06d}", "合成基准节点", domain_id, 1,
                 "2026-01-01 00:00:00", "2026-01-01 00:00:00")
                for idx in range(node_count)
            ),
        )

        def links():
            for idx in range(link_count):
                source = idx % node_count
                offset = idx // node_count + 1
                target = (source + offset) % node_count
                yield (
                    f"l{idx:07d}", f"c{source:06d}", f"c{target:06d}",
                    "related", 0.75, "", "benchmark", "confirmed", "2026-01-01 00:00:00",
                )

        conn.executemany(
            """INSERT INTO concept_links
               (id,from_concept,to_concept,relation_type,confidence,evidence,source,status,created_at)
               VALUES (?,?,?,?,?,?,?,?,?)""",
            links(),
        )
        conn.commit()
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    finally:
        conn.close()
    recipe = {
        "kind": "synthetic-galaxy-v1",
        "node_count": node_count,
        "link_count": link_count,
        "seed": "deterministic-sequential-pairs",
        "domain_cache": "one precomputed domain with matching concept_count",
    }
    return _sha256_json(recipe)


def _measure_galaxy_get(client, *, memory_probe: bool = False) -> dict:
    gc.collect()
    process_before = _process_memory()
    before_current = 0
    if memory_probe:
        tracemalloc.start()
        before_current, _ = tracemalloc.get_traced_memory()
        tracemalloc.reset_peak()
    request_start = time.perf_counter_ns()
    response = client.get("/api/v1/galaxy")
    request_ms = (time.perf_counter_ns() - request_start) / 1_000_000
    if response.status_code != 200:
        raise AssertionError(f"GET /api/v1/galaxy returned {response.status_code}: {response.text[:200]}")
    body_bytes = len(response.content)
    after_response_current = peak_after_request = 0
    if memory_probe:
        after_response_current, peak_after_request = tracemalloc.get_traced_memory()
    process_after_response = _process_memory()

    parse_start = time.perf_counter_ns()
    payload = json.loads(response.content)
    parse_ms = (time.perf_counter_ns() - parse_start) / 1_000_000
    after_parse_current = peak_after_parse = 0
    if memory_probe:
        after_parse_current, peak_after_parse = tracemalloc.get_traced_memory()
    process_after_parse = _process_memory()
    data = payload.get("data") or {}
    counts = {
        "concepts": len(data.get("concepts") or []),
        "links": len(data.get("links") or []),
        "domains": len(data.get("domains") or []),
        "layers": len(data.get("layers") or []),
    }
    if memory_probe:
        tracemalloc.stop()
    del payload, data, response
    gc.collect()
    return {
        "http_status": 200,
        "asgi_get_including_route_and_json_serialization_ms": round(request_ms, 3),
        "standard_json_parse_ms": round(parse_ms, 3),
        "response_body_bytes": body_bytes,
        "returned_counts": counts,
        "python_tracemalloc_peak_delta_bytes_through_response": max(0, int(peak_after_request - before_current)) if memory_probe else None,
        "python_tracemalloc_peak_delta_bytes_through_json_parse": max(0, int(peak_after_parse - before_current)) if memory_probe else None,
        "python_tracemalloc_current_after_response_bytes": int(after_response_current) if memory_probe else None,
        "python_tracemalloc_current_after_parse_bytes": int(after_parse_current) if memory_probe else None,
        "process_memory_before": process_before,
        "process_memory_after_response": process_after_response,
        "process_memory_after_json_parse": process_after_parse,
    }


def _run_galaxy_api_benchmarks(checkpoint=None) -> dict:
    from app.config import config
    from app.memory.database import init_db
    cases = []
    scenarios = [(2000, 5000), (10000, 30000), (20000, 100250)]
    stop_after_timeout = False
    with tempfile.TemporaryDirectory(prefix="knownexus-galaxy-api-") as temp_root:
        for node_count, link_count in scenarios:
            if stop_after_timeout:
                cases.append({
                    "fixture": {"node_count": node_count, "link_count": link_count},
                    "status": "skipped_after_prior_timeout",
                })
                if checkpoint:
                    checkpoint({"status": "in_progress", "cases": list(cases)})
                continue
            database_path = Path(temp_root) / f"galaxy-{node_count}.db"
            fixture_hash = _write_galaxy_fixture(database_path, node_count, link_count)
            config.DATABASE_PATH = str(database_path)
            init_db()
            samples = []
            timed_out = False
            for index in range(1 + GALAXY_WARM_REPEATS):
                item = _run_api_get_worker(
                    database_path,
                    timeout_seconds=GALAXY_REQUEST_TIMEOUT_SECONDS,
                    memory_probe=False,
                )
                item["sample"] = "first_request_after_fixture" if index == 0 else f"hot_{index}"
                samples.append(item)
                if checkpoint:
                    checkpoint({
                        "status": "in_progress",
                        "cases": [
                            *cases,
                            {
                                "fixture": {
                                    "node_count": node_count,
                                    "link_count": link_count,
                                    "recipe_sha256": fixture_hash,
                                },
                                "status": "in_progress",
                                "samples": list(samples),
                            },
                        ],
                    })
                if item.get("status") == "timeout":
                    timed_out = True
                    stop_after_timeout = True
                    break
                if item.get("status") != "ok":
                    raise RuntimeError(f"isolated galaxy API worker failed: {item}")
            actual_counts = {"concepts": node_count, "links": link_count}
            expected_returned = {
                "concepts": min(node_count, 10000),
                "links": min(link_count, 100000),
            }
            successful = [sample for sample in samples if sample.get("status") == "ok"]
            observed = successful[-1]["returned_counts"] if successful else None
            if observed and observed["concepts"] != expected_returned["concepts"]:
                raise AssertionError(f"concept count mismatch: {observed}")
            if observed and observed["links"] != expected_returned["links"]:
                raise AssertionError(f"link count mismatch: {observed}")
            hot_samples = [sample for sample in successful if sample.get("sample", "").startswith("hot_")]
            memory_probe = None
            if not timed_out:
                memory_probe = _run_api_get_worker(
                    database_path,
                    timeout_seconds=GALAXY_MEMORY_PROBE_TIMEOUT_SECONDS,
                    memory_probe=True,
                )
                if memory_probe.get("status") != "ok":
                    stop_after_timeout = True
            case = {
                "fixture": {
                    "node_count": node_count,
                    "link_count": link_count,
                    "recipe_sha256": fixture_hash,
                    "domain_refresh_prevented_by_matching_cached_count": True,
                },
                "api_counts": {
                    "database_total": actual_counts,
                    "returned": expected_returned,
                    "not_returned_due_to_current_limit": {
                        "concepts": max(0, node_count - expected_returned["concepts"]),
                        "links": max(0, link_count - expected_returned["links"]),
                    },
                    "has_total_or_paging_metadata": False,
                },
                "samples": samples,
                "memory_probe": memory_probe,
                "first_request_metrics": ({
                    "route_json_bytes": samples[0]["response_body_bytes"],
                    "route_and_serialize_ms": samples[0]["asgi_get_including_route_and_json_serialization_ms"],
                    "json_parse_ms": samples[0]["standard_json_parse_ms"],
                } if samples[0].get("status") == "ok" else {
                    "status": "timeout",
                    "timeout_seconds": samples[0].get("timeout_seconds"),
                }),
                "hot_stats": {
                    "route_and_serialize_ms": _stats([
                        float(sample["asgi_get_including_route_and_json_serialization_ms"])
                        for sample in hot_samples
                    ]),
                    "json_parse_ms": _stats([
                        float(sample["standard_json_parse_ms"]) for sample in hot_samples
                    ]),
                    "response_body_bytes": _stats([
                        float(sample["response_body_bytes"]) for sample in hot_samples
                    ]),
                },
                "hot_repeat_limit": GALAXY_WARM_REPEATS,
                "hot_repeats_skipped_after_timeout": timed_out,
            }
            cases.append(case)
            if checkpoint:
                checkpoint({"status": "in_progress", "cases": list(cases)})
            if stop_after_timeout:
                continue

    rejected_case = None if stop_after_timeout else _run_rejected_domain_reproduction()
    return {
        "status": "partial_due_to_timeout" if stop_after_timeout else "completed",
        "method": "The production GET handler is mounted in an isolated FastAPI TestClient app over a newly initialized synthetic SQLite file; one first request and one hot repeat per size. Separate memory probe is excluded from timed samples.",
        "request_timeout_seconds": GALAXY_REQUEST_TIMEOUT_SECONDS,
        "transport": "In-process ASGI TestClient; includes SQLite handler and JSON response serialization, excludes TCP/network transfer, actual server process startup, and browser rendering.",
        "cases": cases,
        "rejected_link_domain_recompute_reproduction": rejected_case,
    }


def _run_rejected_domain_reproduction() -> dict:
    from app.config import config
    from app.memory.database import init_db

    with tempfile.TemporaryDirectory(prefix="knownexus-rejected-domain-") as temp_root:
        database_path = Path(temp_root) / "rejected-edge.db"
        config.DATABASE_PATH = str(database_path)
        init_db()
        conn = sqlite3.connect(database_path)
        try:
            conn.execute("PRAGMA foreign_keys=ON")
            conn.executemany(
                """INSERT INTO concepts
                   (id,canonical_label,summary,domain_id,mention_count,created_at,updated_at)
                   VALUES (?,?,?,?,?,?,?)""",
                [
                    ("r-a", "合成端点甲", "", None, 1, "2026-01-01 00:00:00", "2026-01-01 00:00:00"),
                    ("r-b", "合成端点乙", "", None, 1, "2026-01-01 00:00:00", "2026-01-01 00:00:00"),
                ],
            )
            conn.execute(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status,created_at)
                   VALUES (?,?,?,?,?,?,?,?,?)""",
                ("r-link", "r-a", "r-b", "related", 0.9, "synthetic-only", "benchmark", "rejected", "2026-01-01 00:00:00"),
            )
            conn.commit()
        finally:
            conn.close()

        before = sqlite3.connect(database_path)
        try:
            before_domain_count = before.execute("SELECT COUNT(*) FROM domains").fetchone()[0]
        finally:
            before.close()
        response = _run_api_get_worker(
            database_path,
            timeout_seconds=GALAXY_REQUEST_TIMEOUT_SECONDS,
            memory_probe=False,
        )
        if response.get("status") != "ok":
            raise AssertionError(f"rejected-edge repro failed: {response}")
        after = sqlite3.connect(database_path)
        try:
            rows = after.execute(
                "SELECT id,domain_id FROM concepts ORDER BY id"
            ).fetchall()
            after_domain_count = after.execute("SELECT COUNT(*) FROM domains").fetchone()[0]
        finally:
            after.close()
        memberships = {row[1] for row in rows}
        return {
            "fixture": "2 synthetic concepts; zero precomputed domains; one confidence 0.9 relationship with status=rejected.",
            "request": "GET /api/v1/galaxy",
            "http_status": response["http_status"],
            "domain_rows_before": before_domain_count,
            "domain_rows_after": after_domain_count,
            "concepts_share_new_domain": len(memberships) == 1 and None not in memberships,
            "returned_links": response["returned_counts"]["links"],
            "observed": "GET caused domain creation and concept assignment even though the rejected link was omitted from the returned links; the two concepts were clustered together.",
        }


def _write_evidence(baseline: dict) -> None:
    EVIDENCE_PATH.parent.mkdir(parents=True, exist_ok=True)
    EVIDENCE_PATH.write_text(
        json.dumps(baseline, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _checkpoint_galaxy_api(baseline: dict, snapshot: dict) -> None:
    baseline["galaxy_api"] = snapshot
    _write_evidence(baseline)


def main() -> None:
    baseline = {
        "schema_version": "knownexus-scale-generation-galaxy-baseline/v1",
        "measured_at": datetime.now(timezone.utc).isoformat(),
        "git_head": _git_commit(),
        "safety": {
            "dotenv_disabled_before_application_import": True,
            "known_external_provider_credentials_cleared_in_child_process": True,
            "llm_provider_invocations": 0,
            "persistent_database_touched": False,
            "database_scope": "fresh TemporaryDirectory SQLite files only",
            "network_model_or_paid_calls": False,
            "dependency_install_or_download": False,
        },
        "environment": {
            "platform": platform.platform(),
            "python": sys.version,
            "cpu_count": os.cpu_count(),
            "processor_label": platform.processor() or None,
            "fastapi_testclient": True,
            "browser_frame_measurement": "not included in this script; must be supplied by a real browser run",
        },
        "generation_mock": None,
        "galaxy_api": {"status": "pending", "cases": []},
        "browser_ui": {
            "status": "not_measured",
            "unmeasured": [
                "real-browser first-screen/ready-to-interact time",
                "actual GalaxyEngine layout and draw frame times",
                "selection/zoom/path interaction latency",
                "browser memory/GPU/resource release",
            ],
        },
    }
    baseline["generation_mock"] = _run_generation_benchmarks()
    baseline["galaxy_api"] = {"status": "in_progress", "cases": []}
    _write_evidence(baseline)
    baseline["galaxy_api"] = _run_galaxy_api_benchmarks(
        checkpoint=lambda snapshot: _checkpoint_galaxy_api(baseline, snapshot)
    )
    _write_evidence(baseline)
    print(json.dumps({
        "evidence_path": str(EVIDENCE_PATH.relative_to(ROOT)),
        "git_head": baseline["git_head"],
        "generation": [
            {
                "tier": case["tier"],
                "input_chars": case["input_chars"],
                "first_total_ms": case["first_run_after_imports"]["total_generate_graph_fields_ms"],
                "hot_total_ms": case["hot_stats"]["total_generate_graph_fields_ms"],
                "mock_calls": case["hot_stats"]["mock_call_counts_per_hot_sample"],
            }
            for case in baseline["generation_mock"]["cases"]
        ],
        "galaxy": [
            {
                "nodes_in_db": case["fixture"].get("node_count"),
                "links_in_db": case["fixture"].get("link_count"),
                "counts_returned": case.get("api_counts", {}).get("returned"),
                "first_request_ms": case.get("first_request_metrics", {}).get("route_and_serialize_ms"),
                "first_json_parse_ms": case.get("first_request_metrics", {}).get("json_parse_ms"),
                "response_bytes": case.get("first_request_metrics", {}).get("route_json_bytes"),
                "status": case.get("status", "measured"),
            }
            for case in baseline["galaxy_api"].get("cases", [])
        ],
        "rejected_repro": baseline["galaxy_api"].get("rejected_link_domain_recompute_reproduction"),
    }, ensure_ascii=False, indent=2))


def _api_get_worker(database_path: str | Path, *, memory_probe: bool = False) -> dict:
    """One isolated API request. Used only in a killable child process."""
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.config import config
    from app.memory.database import init_db
    from app.web.routers.concepts import router as concepts_router

    config.DATABASE_PATH = str(database_path)
    init_db()
    api_app = FastAPI()
    api_app.include_router(concepts_router, prefix="/api/v1")
    client = TestClient(api_app)
    result = _measure_galaxy_get(client, memory_probe=memory_probe)
    result["status"] = "ok"
    return result


def _run_api_get_worker(
    database_path: Path,
    timeout_seconds: int,
    *,
    memory_probe: bool = False,
) -> dict:
    started = time.perf_counter_ns()
    try:
        completed = subprocess.run(
            [sys.executable, str(Path(__file__).resolve()), "--api-get", str(database_path), str(memory_probe).lower()],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout_seconds,
            env=os.environ.copy(),
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {
            "status": "timeout",
            "timeout_seconds": timeout_seconds,
            "memory_probe": memory_probe,
            "worker_wall_ms": round((time.perf_counter_ns() - started) / 1_000_000, 3),
        }
    if completed.returncode != 0:
        return {
            "status": "worker_error",
            "memory_probe": memory_probe,
            "return_code": completed.returncode,
            "stderr_tail": completed.stderr[-1200:],
            "worker_wall_ms": round((time.perf_counter_ns() - started) / 1_000_000, 3),
        }
    try:
        payload = json.loads(completed.stdout.strip().splitlines()[-1])
    except (json.JSONDecodeError, IndexError) as exc:
        return {
            "status": "worker_output_error",
            "memory_probe": memory_probe,
            "error": str(exc),
            "stdout_tail": completed.stdout[-1200:],
            "stderr_tail": completed.stderr[-1200:],
        }
    payload["worker_process_wall_ms"] = round((time.perf_counter_ns() - started) / 1_000_000, 3)
    payload["memory_probe"] = memory_probe
    return payload


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "--api-get":
        if len(sys.argv) != 4:
            raise SystemExit("usage: benchmark_generation_galaxy_scale.py --api-get DB_PATH MEMORY_PROBE_BOOL")
        print(json.dumps(
            _api_get_worker(Path(sys.argv[2]), memory_probe=(sys.argv[3].lower() == "true")),
            ensure_ascii=False,
        ))
    else:
        main()
