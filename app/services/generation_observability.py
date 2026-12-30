"""Thread-safe, content-free metrics for persisted graph-generation jobs.

Call ``record_model_call_started`` immediately before entering ``llm.invoke``
and ``record_model_call_finished`` in its ``finally`` path. The caller must
already have acquired the LLM slot and completed its cancellation check.
Metrics stay on the private in-memory job until the jobs layer persists them.
"""

from __future__ import annotations

import math
import threading
import time
import uuid
from collections.abc import Mapping
from contextlib import contextmanager
from copy import deepcopy
from dataclasses import dataclass, field
from typing import Any, Iterator


_PHASES = frozenset({"parse", "generate", "save", "alignment", "memory", "auto_link", "quiz"})
_MAX_RETAINED_PHASE_ATTEMPTS = 32
_LOCK_SETUP_GUARD = threading.Lock()


def _new_metrics() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "phases": {},
        "observed_model_calls": {
            "attempted": 0,
            "succeeded": 0,
            "failed": 0,
            "in_flight": 0,
            "unknown_completion_count": 0,
            "elapsed_ms": 0,
        },
        "provider_tokens": {
            "input_tokens": None,
            "input_known_call_count": 0,
            "output_tokens": None,
            "output_known_call_count": 0,
            "total_tokens": None,
            "total_known_call_count": 0,
            "unknown_call_count": 0,
        },
        "_active_calls": {},
    }


def _current_job() -> dict | None:
    # Keep this module safe to import from jobs/llm without creating an import cycle.
    from app.services.jobs import current_job

    return current_job()


def _is_generation_job(job: Any) -> bool:
    return (
        isinstance(job, dict)
        and job.get("_persisted") is True
        and job.get("kind") == "graph_generation"
    )


def _job_from_context(context: Any = None) -> dict | None:
    if isinstance(context, dict):
        return context if _is_generation_job(context) else None
    job = _current_job()
    return job if _is_generation_job(job) else None


def _job_lock(job: dict):
    # Real workers install this lock before exposing the job. The guard also
    # makes lazy initialization safe for copied contexts and isolated callers.
    from app.services.jobs import _state_lock

    lock = job.get("_state_lock")
    if lock is not None:
        return lock
    with _LOCK_SETUP_GUARD:
        return _state_lock(job)


def _metrics_locked(job: dict) -> dict[str, Any]:
    metrics = job.get("_generation_metrics")
    if not isinstance(metrics, dict) or metrics.get("schema_version") != 1:
        metrics = _new_metrics()
        job["_generation_metrics"] = metrics
    if not isinstance(metrics.get("_active_calls"), dict):
        metrics["_active_calls"] = {}
    return metrics


def _nonnegative_elapsed(value: Any) -> int | float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if value < 0:
        return None
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


def _token_count(value: Any) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def _job_attempt(job: dict) -> int | None:
    attempt = job.get("attempt")
    if isinstance(attempt, bool) or not isinstance(attempt, int) or attempt < 1:
        return None
    return attempt


def _persist_snapshot_if_bound(job: dict) -> None:
    if not all(job.get(key) for key in (
        "id", "_database_path", "_owner_token", "_runtime_id",
    )):
        return
    try:
        from app.services.jobs import persist_generation_metrics

        persist_generation_metrics(job)
    except Exception:
        # Metrics cannot turn a model/phase operation into a different result.
        return


def _response_member(value: Any, key: str) -> Any:
    try:
        if isinstance(value, Mapping):
            return value.get(key)
        return getattr(value, key, None)
    except Exception:
        return None


def provider_reasoning_tokens(response: Any) -> int | None:
    """Report only measured counts. Never inspect model reasoning text."""
    meta = _response_member(response, "response_metadata")
    for source, field, count in (
        (_response_member(response, "usage_metadata"), "output_token_details", "reasoning"),
        (_response_member(meta, "token_usage"), "completion_tokens_details", "reasoning_tokens"),
        (_response_member(meta, "usage"), "output_tokens_details", "reasoning_tokens"),
    ):
        value = _token_count(_response_member(_response_member(source, field), count))
        if value is not None:
            return value
    return None


def provider_usage(response: Any) -> dict[str, int | None]:
    usage_metadata = _response_member(response, "usage_metadata")
    response_metadata = _response_member(response, "response_metadata")
    token_usage = _response_member(response_metadata, "token_usage")
    sources = (usage_metadata, token_usage, _response_member(response_metadata, "usage"))
    aliases = {
        "input_tokens": ("input_tokens", "prompt_tokens"),
        "output_tokens": ("output_tokens", "completion_tokens"),
        "total_tokens": ("total_tokens",),
    }
    values: dict[str, int | None] = {}
    for field_name, field_aliases in aliases.items():
        value = None
        for source in sources:
            for alias in field_aliases:
                candidate = _token_count(_response_member(source, alias))
                if candidate is not None:
                    value = candidate
                    break
            if value is not None:
                break
        values[field_name] = value
    return values


@contextmanager
def recording_stage(phase: str) -> Iterator[None]:
    """Record one actual stage attempt on the current persisted generation job."""

    if phase not in _PHASES:
        raise ValueError("unsupported generation phase")
    job = _job_from_context()
    if job is None:
        yield
        return

    started_ns = time.monotonic_ns()
    lock = _job_lock(job)
    with lock:
        metrics = _metrics_locked(job)
        phase_metrics = metrics["phases"].setdefault(
            phase,
            {
                "attempt_count": 0,
                "attempts": [],
                "completed_attempts": 0,
                "failed_attempts": 0,
                "interrupted_attempts": 0,
                "attempt_drop_count": 0,
                "active_attempts": 0,
                "elapsed_ms": 0,
                "last_elapsed_ms": None,
                "status": "not_started",
            },
        )
        attempt_id = phase_metrics["attempt_count"] + 1
        phase_metrics["attempt_count"] += 1
        phase_metrics["attempts"].append({
            "attempt_id": attempt_id,
            "job_attempt": _job_attempt(job),
            "elapsed_ms": None,
            "status": "running",
        })
        if len(phase_metrics["attempts"]) > _MAX_RETAINED_PHASE_ATTEMPTS:
            dropped = len(phase_metrics["attempts"]) - _MAX_RETAINED_PHASE_ATTEMPTS
            del phase_metrics["attempts"][:dropped]
            phase_metrics["attempt_drop_count"] += dropped
        phase_metrics["active_attempts"] += 1
        phase_metrics["status"] = "running"
    _persist_snapshot_if_bound(job)

    succeeded = False
    try:
        yield
        succeeded = True
    finally:
        elapsed_ms = max(0, round((time.monotonic_ns() - started_ns) / 1_000_000))
        with lock:
            phase_metrics = _metrics_locked(job)["phases"][phase]
            attempt_record = next(
                (item for item in phase_metrics["attempts"] if item["attempt_id"] == attempt_id),
                None,
            )
            phase_metrics["active_attempts"] = max(0, phase_metrics["active_attempts"] - 1)
            phase_metrics["elapsed_ms"] += elapsed_ms
            phase_metrics["last_elapsed_ms"] = elapsed_ms
            if succeeded:
                phase_metrics["completed_attempts"] += 1
            else:
                phase_metrics["failed_attempts"] += 1
            if attempt_record is not None:
                attempt_record["status"] = "completed" if succeeded else "failed"
                attempt_record["elapsed_ms"] = elapsed_ms
            phase_metrics["status"] = (
                "running" if phase_metrics["active_attempts"] else "completed" if succeeded else "failed"
            )
        _persist_snapshot_if_bound(job)


@dataclass
class _ModelCallContext:
    job: dict
    call_id: str
    started_ns: int
    finish_lock: threading.Lock = field(default_factory=threading.Lock)
    finished: bool = False


def record_model_call_started(context: Any = None) -> _ModelCallContext | None:
    """Count an invocation about to enter ``llm.invoke`` for a persisted generation job.

    Call only after acquiring the shared LLM semaphore and checking cancellation.
    ``context`` may be the active job dict; otherwise the current job context is used.
    String contexts are never stored or copied into metrics.
    Non-persisted ASK and other jobs return ``None`` and remain uninstrumented.
    """

    job = _job_from_context(context)
    if job is None:
        return None
    started_ns = time.monotonic_ns()
    call_id = uuid.uuid4().hex
    lock = _job_lock(job)
    with lock:
        metrics = _metrics_locked(job)
        active_calls = metrics["_active_calls"]
        active_calls[call_id] = {
            "job_attempt": _job_attempt(job),
            "started_ns": started_ns,
        }
        calls = metrics["observed_model_calls"]
        calls["attempted"] += 1
        calls["in_flight"] = len(active_calls)
    _persist_snapshot_if_bound(job)
    return _ModelCallContext(job=job, call_id=call_id, started_ns=started_ns)


def record_model_call_finished(
    context: _ModelCallContext | None,
    elapsed_ms: int | float,
    response: Any = None,
    error: Any = None,
) -> None:
    """Finish a recorded invocation, storing counters and validated usage only."""

    if not isinstance(context, _ModelCallContext):
        return
    with context.finish_lock:
        if context.finished:
            return
        context.finished = True

    elapsed = _nonnegative_elapsed(elapsed_ms)
    if elapsed is None:
        elapsed = max(0, round((time.monotonic_ns() - context.started_ns) / 1_000_000))
    usage = provider_usage(response)
    succeeded = error is None

    lock = _job_lock(context.job)
    with lock:
        metrics = _metrics_locked(context.job)
        active_calls = metrics["_active_calls"]
        if active_calls.pop(context.call_id, None) is None:
            return
        calls = metrics["observed_model_calls"]
        calls["in_flight"] = len(active_calls)
        calls["elapsed_ms"] += elapsed
        calls["succeeded" if succeeded else "failed"] += 1

        provider_tokens = metrics["provider_tokens"]
        reported_fields = 0
        for field_name, value in usage.items():
            if value is not None:
                known_count = f"{field_name.removesuffix('_tokens')}_known_call_count"
                provider_tokens[known_count] += 1
                prior = provider_tokens[field_name]
                provider_tokens[field_name] = value if prior is None else prior + value
                reported_fields += 1
        if not reported_fields:
            provider_tokens["unknown_call_count"] += 1
    _persist_snapshot_if_bound(context.job)


def snapshot_metrics(job: dict | None) -> dict[str, Any] | None:
    """Return a JSON-safe copy, keeping estimate and provider-observed tokens distinct."""

    if not _is_generation_job(job):
        return None
    lock = _job_lock(job)
    with lock:
        stored = _metrics_locked(job)
        metrics = deepcopy({key: value for key, value in stored.items() if key != "_active_calls"})
        estimated = _token_count(job.get("total_tokens"))
        metrics["estimated_trace_tokens"] = estimated
        return metrics


def restore_metrics(value: Any) -> dict[str, Any]:
    """Restore only the metrics schema and mark any prior in-flight work unknown."""

    restored = _new_metrics()
    if not isinstance(value, dict) or value.get("schema_version") != 1:
        return restored

    def count(source: Any, key: str) -> int:
        item = source.get(key) if isinstance(source, dict) else None
        return item if type(item) is int and item >= 0 else 0

    calls = value.get("observed_model_calls")
    if isinstance(calls, dict):
        old_in_flight = count(calls, "in_flight")
        for key in ("attempted", "succeeded", "failed", "elapsed_ms"):
            restored["observed_model_calls"][key] = count(calls, key)
        restored["observed_model_calls"]["unknown_completion_count"] = (
            count(calls, "unknown_completion_count") + old_in_flight
        )
        restored["observed_model_calls"]["in_flight"] = 0

    tokens = value.get("provider_tokens")
    if isinstance(tokens, dict):
        for field_name in ("input_tokens", "output_tokens", "total_tokens"):
            item = _token_count(tokens.get(field_name))
            restored["provider_tokens"][field_name] = item
            prefix = field_name.removesuffix("_tokens")
            restored["provider_tokens"][f"{prefix}_known_call_count"] = count(
                tokens, f"{prefix}_known_call_count"
            )
        old_in_flight = count(calls, "in_flight")
        restored["provider_tokens"]["unknown_call_count"] = (
            count(tokens, "unknown_call_count") + old_in_flight
        )

    phases = value.get("phases")
    if isinstance(phases, dict):
        for phase in _PHASES:
            source = phases.get(phase)
            if not isinstance(source, dict):
                continue
            attempt_records = source.get("attempts")
            attempt_records = attempt_records if isinstance(attempt_records, list) else []
            safe_records = []
            for item in attempt_records[-_MAX_RETAINED_PHASE_ATTEMPTS:]:
                if not isinstance(item, dict):
                    continue
                status = item.get("status")
                if status not in {"running", "completed", "failed", "interrupted"}:
                    continue
                elapsed = _nonnegative_elapsed(item.get("elapsed_ms"))
                safe_records.append({
                    "attempt_id": count(item, "attempt_id"),
                    "job_attempt": (
                        item["job_attempt"]
                        if type(item.get("job_attempt")) is int and item["job_attempt"] >= 1
                        else None
                    ),
                    "elapsed_ms": None if status == "running" else elapsed,
                    "status": "interrupted" if status == "running" else status,
                })
            active = count(source, "active_attempts")
            interrupted = count(source, "interrupted_attempts") + active
            restored["phases"][phase] = {
                "attempt_count": max(count(source, "attempt_count"), len(safe_records)),
                "attempts": safe_records,
                "completed_attempts": count(source, "completed_attempts"),
                "failed_attempts": count(source, "failed_attempts"),
                "interrupted_attempts": interrupted,
                "attempt_drop_count": count(source, "attempt_drop_count"),
                "active_attempts": 0,
                "elapsed_ms": count(source, "elapsed_ms"),
                "last_elapsed_ms": _nonnegative_elapsed(source.get("last_elapsed_ms")),
                "status": "interrupted" if active else (
                    source.get("status")
                    if source.get("status") in {"not_started", "completed", "failed", "interrupted"}
                    else "not_started"
                ),
            }
    return restored
