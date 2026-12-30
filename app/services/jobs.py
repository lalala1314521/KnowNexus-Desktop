"""Bounded async jobs plus versioned, JSON-backed generation recovery."""

from __future__ import annotations

import json
import logging
import queue
import os
import threading
import time
import uuid
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Callable

from app.config import config
from app.memory.generation_runtime import new_runtime_id
from app.memory.repos import generation_job_repo

logger = logging.getLogger(__name__)

PERSISTED_RUNNER_KINDS = frozenset({"graph_generation"})
MAX_WORKERS = 4
MAX_PENDING_JOBS = 64
MAX_MEMORY_TERMINAL_JOBS = 1000
_QUEUE: queue.Queue[tuple[str, str, int, str]] = queue.Queue(maxsize=MAX_PENDING_JOBS)
_INTERACTIVE: queue.Queue[tuple[str, str, int, str]] = queue.Queue(maxsize=16)
_jobs: dict[str, dict] = {}
_lock = threading.Lock()
_current_job: ContextVar[dict | None] = ContextVar("generation_job", default=None)
_runtime_id = new_runtime_id()
_runner_factories: dict[tuple[str, int], Callable[[dict], Callable[[dict | None], dict]]] = {}
_resume_factories: dict[
    tuple[str, int],
    Callable[[dict, list[dict]], Callable[[dict | None], dict]],
] = {}
_runner_factories_lock = threading.Lock()
_workers_started = False
_worker_threads: list[threading.Thread] = []
_shutdown_event = threading.Event()


class JobCancelled(RuntimeError):
    """Raised by a runner when a user cancelled the current job."""


class JobTimeout(RuntimeError):
    """Raised by a runner when its cooperative deadline has elapsed."""


class JobPartialFailure(RuntimeError):
    """A generation failed after creating a durable graph that must not be retried."""

    def __init__(self, message: str, result: dict):
        super().__init__(message)
        self.result = result


class JobResumeError(RuntimeError):
    """A safe, explicit post-save resume was rejected."""

    def __init__(self, message: str, error_code: str = "resume_rejected"):
        super().__init__(message)
        self.error_code = error_code


def _state_lock(job: dict) -> threading.RLock:
    lock = job.get("_state_lock")
    if lock is None:
        lock = threading.RLock()
        job["_state_lock"] = lock
    return lock


@contextmanager
def job_context(job: dict | None):
    """Expose the current job to nested LangGraph nodes and generation tools."""

    token = _current_job.set(job)
    try:
        yield
    finally:
        _current_job.reset(token)


def current_job() -> dict | None:
    return _current_job.get()


def _snapshot(job: dict | None) -> dict | None:
    if not job:
        return None
    private = {
        "_runner", "_state_lock", "_database_path", "_owner_token", "_runtime_id",
        "_persisted", "payload", "payload_json", "owner_token", "runtime_id",
    }
    return {
        key: value for key, value in job.items()
        if key not in private and not key.startswith("_")
    }


def _deadline_elapsed(job: dict) -> bool:
    deadline_at = job.get("deadline_at")
    if deadline_at is not None:
        return time.time() >= float(deadline_at)
    timeout_seconds = job.get("timeout_seconds")
    started_at = job.get("started_at")
    return bool(timeout_seconds and started_at and time.time() - started_at > timeout_seconds)


def _ensure_job_active_locked(job: dict, *, completed_step: bool = False) -> None:
    if job.get("status") not in {"running", "pending"}:
        if job.get("status") == "cancelled":
            raise JobCancelled()
        if job.get("status") == "timeout":
            raise JobTimeout()
        raise RuntimeError("任务已结束或执行权已失效")
    captured_path = str(job.get("_database_path") or "")
    if captured_path and os.path.abspath(captured_path) != os.path.abspath(str(config.DATABASE_PATH)):
        raise RuntimeError("任务运行期间DATABASE_PATH发生变化，已阻止跨库执行")
    if job.get("_persisted"):
        controls = generation_job_repo.control_state(
            str(job["id"]),
            completed_step=completed_step,
            attempt=int(job.get("attempt") or 1),
            owner_token=str(job.get("_owner_token") or ""),
            runtime_id=str(job.get("_runtime_id") or ""),
            path=job.get("_database_path"),
        )
        if controls is None:
            raise RuntimeError("任务租约或执行权已失效")
        job["deadline_at"] = controls["deadline_at"]
        job["cancel_requested"] = controls["cancel_requested"]
        job["commit_started"] = controls["commit_started"]
        job["core_saved"] = controls["core_saved"]
        job["cancellation_blocked"] = bool(
            controls["commit_started"] and not controls["core_saved"]
        )
        if controls["cancel_requested"] and (
            not controls["commit_started"] or controls["core_saved"]
        ):
            raise JobCancelled()
    elif job.get("cancel_requested") and not job.get("commit_started"):
        raise JobCancelled()
    if _deadline_elapsed(job) and (
        not job.get("commit_started")
        or job.get("core_saved")
    ):
        raise JobTimeout()


def begin_generation_commit(job: dict | None = None) -> None:
    """CAS the task into the graph-save phase before any durable graph writes."""

    target = job if job is not None else current_job()
    if target is None:
        return
    with _state_lock(target):
        persisted_id = target.get("persisted_graph_id")
        if persisted_id:
            raise JobPartialFailure(
                f"本任务已保存脉络 {persisted_id}，已拒绝重复生成；请继续使用已保存结果。",
                {
                    "id": persisted_id,
                    "retryable": False,
                    "complete": False,
                    "warnings": ["同一任务不能重复创建第二张脉络图"],
                },
            )
        _ensure_job_active_locked(target)
        if target.get("_persisted") and not generation_job_repo.begin_commit(
            str(target["id"]),
            attempt=int(target.get("attempt") or 1),
            owner_token=str(target.get("_owner_token") or ""),
            runtime_id=str(target.get("_runtime_id") or ""),
            path=target.get("_database_path"),
        ):
            raise RuntimeError("任务所有权已变化，已阻止旧执行者提交脉络")
        target["commit_started"] = True
        target["cancellation_blocked"] = True
        target["stage"] = "正在保存脉络"
        target["progress"] = max(int(target.get("progress") or 0), 90)


def update_job_fields(job: dict | None, **fields: object) -> None:
    """Thread-safely update non-structural runtime fields on an active job dict."""
    if job is None or not fields:
        return
    with _state_lock(job):
        job.update(fields)


def record_persisted_graph_id(graph_id: str, job: dict | None = None) -> None:
    """Remember a committed identity for this process; repo mapping is authoritative."""

    target = job if job is not None else current_job()
    if target is None or not graph_id:
        return
    with _state_lock(target):
        target["persisted_graph_id"] = graph_id


def record_generation_saved(
    graph_id: str,
    job: dict | None = None,
    *,
    save_kind: str | None = None,
    chapter_graph_ids: list[str] | tuple[str, ...] = (),
) -> None:
    """Record trusted core facts only for an explicit high-level generated save."""

    target = job if job is not None else current_job()
    if target is None or not graph_id:
        return
    with _state_lock(target):
        if not target.get("_persisted"):
            # Preserve the legacy in-memory/ASK marker without adding durable proof.
            target["save_completed"] = True
            return
        if save_kind != "generated":
            return
        from app.memory.repos import generation_phase_repo

        generation_phase_repo.mark_core_saved(
            target,
            str(graph_id),
            chapter_graph_ids=chapter_graph_ids,
            save_kind=save_kind,
        )
        target["core_saved"] = True
        target["cancellation_blocked"] = False


def _metrics_snapshot(job: dict) -> dict | None:
    from app.services.generation_observability import snapshot_metrics

    return snapshot_metrics(job)


def persist_generation_metrics(job: dict) -> bool:
    """Persist a safe generation-metrics snapshot under the current owner fence."""

    if not job.get("_persisted"):
        return True
    with _state_lock(job):
        if job.get("status") != "running":
            return False
        metrics = _metrics_snapshot(job)
        if metrics is None:
            return True
        return generation_job_repo.update_progress(
            str(job["id"]),
            attempt=int(job.get("attempt") or 1),
            owner_token=str(job.get("_owner_token") or ""),
            runtime_id=str(job.get("_runtime_id") or ""),
            fields={"metrics": metrics},
            lease_seconds=max(float(job.get("timeout_seconds") or 300.0), 30.0) + 60.0,
            path=job.get("_database_path"),
        )


def ensure_no_committed_graph(job: dict | None = None) -> None:
    """Prevent a ReAct loop from creating a second root graph in one job."""

    target = job if job is not None else current_job()
    if target is None:
        return
    with _state_lock(target):
        graph_id = target.get("persisted_graph_id")
        if graph_id:
            raise JobPartialFailure(
                f"本任务已保存脉络 {graph_id}，已拒绝重复生成；请继续使用已保存结果。",
                {
                    "id": graph_id,
                    "retryable": False,
                    "complete": False,
                    "warnings": ["同一任务不能重复创建第二张脉络图"],
                },
            )


def _ensure_workers_started() -> None:
    global _workers_started
    with _lock:
        if _workers_started:
            return
        _shutdown_event.clear()
        _worker_threads.clear()
        _workers_started = True
        for index in range(MAX_WORKERS + 2):
            thread = threading.Thread(
                target=_worker_loop,
                args=(index >= MAX_WORKERS,),
                name=(f"generation-worker-{index + 1}" if index < MAX_WORKERS
                      else f"agent-worker-{index - MAX_WORKERS + 1}"),
                daemon=True,
            )
            thread.start()
            _worker_threads.append(thread)


def _prune_memory_terminal_jobs_locked() -> None:
    terminal = [
        job for job in _jobs.values()
        if job.get("status") not in {"running", "pending"}
    ]
    excess = len(terminal) - MAX_MEMORY_TERMINAL_JOBS
    if excess <= 0:
        return
    terminal.sort(key=lambda item: float(item.get("finished_at") or item.get("created_at") or 0))
    for job in terminal[:excess]:
        _jobs.pop(str(job.get("id")), None)


def _new_memory_job(
    runner: Callable[[dict | None], dict],
    *,
    title: str,
    timeout_seconds: float | None,
    attempt: int = 1,
    retry_of: str | None = None,
) -> dict:
    now = time.time()
    return {
        "id": uuid.uuid4().hex[:12],
        "title": title,
        "status": "pending",
        "progress": 0,
        "stage": "排队中",
        "result": None,
        "error": None,
        "trace": [],
        "partial_answer": "",
        "partial_reasoning": "",
        "context_usage": None,
        "total_tokens": 0,
        "elapsed_ms": 0,
        "cancel_requested": False,
        "timeout_seconds": timeout_seconds,
        "deadline_at": now + float(timeout_seconds) if timeout_seconds else None,
        "created_at": now,
        "started_at": None,
        "finished_at": None,
        "attempt": int(attempt),
        "retry_of": retry_of,
        "retryable": True,
        "commit_started": False,
        "save_completed": False,
        "cancellation_blocked": False,
        "persisted_graph_id": None,
        "_database_path": generation_job_repo.database_path(),
        "_state_lock": threading.RLock(),
        "_runner": runner,
    }


def _enqueue(item: tuple[str, str, int, str], *, interactive: bool = False) -> bool:
    if _shutdown_event.is_set():
        return False
    _ensure_workers_started()
    if _shutdown_event.is_set():
        return False
    try:
        (_INTERACTIVE if interactive else _QUEUE).put_nowait(item)
        return True
    except queue.Full:
        return False


def start_job(
    runner: Callable[[dict | None], dict],
    title: str = "",
    timeout_seconds: float | None = 180.0,
    *, interactive: bool = False,
) -> str:
    """Keep the process-local API used by ASK, with bounded worker capacity."""

    job = _new_memory_job(runner, title=title, timeout_seconds=timeout_seconds)
    job_id = str(job["id"])
    with _lock:
        _jobs[job_id] = job
        _prune_memory_terminal_jobs_locked()
    item = ("memory", job_id, 1, str(job["_database_path"]))
    if not (_enqueue(item, interactive=True) if interactive else _enqueue(item)):
        with _state_lock(job):
            job.update({
                "status": "error",
                "stage": "队列已满",
                "error": "任务队列已满，请稍后重新提交或重试",
                "error_code": "queue_full",
                "finished_at": time.time(),
                "retryable": True,
            })
        with _lock:
            _prune_memory_terminal_jobs_locked()
    return job_id


def register_runner_factory(
    kind: str,
    version: int,
    factory: Callable[[dict], Callable[[dict | None], dict]],
) -> None:
    """Register trusted code that reconstructs a runtime runner from JSON input."""

    if kind not in PERSISTED_RUNNER_KINDS:
        raise ValueError(f"持久任务类型未列入白名单: {kind}")
    if int(version) < 1 or not callable(factory):
        raise ValueError("持久任务runner factory版本无效")
    with _runner_factories_lock:
        _runner_factories[(kind, int(version))] = factory


def register_resume_factory(
    kind: str,
    version: int,
    factory: Callable[[dict, list[dict]], Callable[[dict | None], dict]],
) -> None:
    """Register trusted code for post-save phases; it never consumes the source payload."""

    if kind not in PERSISTED_RUNNER_KINDS:
        raise ValueError(f"持久任务类型未列入白名单: {kind}")
    if int(version) < 1 or not callable(factory):
        raise ValueError("持久任务续跑factory版本无效")
    with _runner_factories_lock:
        _resume_factories[(kind, int(version))] = factory


def _assert_safe_payload(payload: dict) -> None:
    if not isinstance(payload, dict):
        raise ValueError("持久任务payload必须是对象")
    forbidden = {
        "owner_token", "generation_job_owner", "runtime_id", "database_path",
        "attempt", "retry_of", "_state_lock", "_runner",
    }

    def visit(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if str(key).lower() in forbidden:
                    raise ValueError(f"payload不能指定受信任务字段: {key}")
                visit(child)
        elif isinstance(value, list):
            for child in value:
                visit(child)

    visit(payload)
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    if len(encoded.encode("utf-8")) > 2_500_000:
        raise ValueError("任务输入超过持久化大小上限")


def start_persisted_job(
    kind: str,
    payload: dict,
    *,
    payload_version: int = 1,
    title: str = "",
    timeout_seconds: float | None = 300.0,
) -> str:
    """Persist a versioned JSON task before placing it on the bounded queue."""

    _assert_safe_payload(payload)
    key = (kind, int(payload_version))
    with _runner_factories_lock:
        factory = _runner_factories.get(key)
    if kind not in PERSISTED_RUNNER_KINDS or factory is None:
        raise ValueError("持久任务类型或版本未注册")
    try:
        factory_payload = json.loads(json.dumps(payload, ensure_ascii=False, allow_nan=False))
        preflight_runner = factory(factory_payload)
    except Exception as exc:
        raise ValueError(f"持久任务payload无法由已注册factory恢复: {exc}") from exc
    if not callable(preflight_runner):
        raise ValueError("runner factory必须返回可调用任务")
    if timeout_seconds is None:
        timeout_seconds = 300.0
    path = generation_job_repo.database_path()
    job_id = "g" + uuid.uuid4().hex[:11]
    generation_job_repo.create_job(
        job_id=job_id,
        kind=kind,
        payload_version=int(payload_version),
        payload=payload,
        title=title,
        timeout_seconds=timeout_seconds,
        attempt=1,
        retry_of=None,
        runtime_id=_runtime_id,
        path=path,
    )
    if not _enqueue(("persisted", job_id, 1, path)):
        generation_job_repo.mark_queue_full(job_id, path=path)
    return job_id


def resume_persisted_job(
    job_id: str,
    expected_graph_id: str,
    request_id: str,
) -> dict | None:
    """Explicitly enqueue verified post-save phases on the original durable job."""

    if not str(job_id).startswith("g"):
        return None
    request_id = str(request_id or "")
    if not request_id or len(request_id) > 64 or not all(
        char.isalnum() or char in "_-" for char in request_id
    ):
        raise JobResumeError("request_id格式无效", "request_id_invalid")
    path = generation_job_repo.database_path()
    source = generation_job_repo.get_job(job_id, runtime_id=_runtime_id, path=path)
    if source is None:
        return None
    key = (str(source.get("kind") or ""), int(source.get("payload_version") or 0))
    with _runner_factories_lock:
        registered = key in _resume_factories
    if not registered:
        raise JobResumeError("当前版本未注册此任务的安全后处理factory", "resume_factory_unavailable")
    attempt, created, reason, error_code = generation_job_repo.create_post_save_attempt(
        job_id,
        expected_graph_id=str(expected_graph_id or ""),
        request_id=request_id,
        runtime_id=_runtime_id,
        path=path,
    )
    if attempt is None:
        raise JobResumeError(reason or "任务当前不能安全续跑", error_code or "resume_rejected")
    if created and not _enqueue(("persisted", job_id, attempt, path)):
        generation_job_repo.mark_post_save_queue_full(
            job_id,
            attempt=attempt,
            request_id=request_id,
            path=path,
        )
    return get_job(job_id)


def _public_persisted_snapshot(record: dict | None) -> dict | None:
    if record is None:
        return None
    result = dict(record)
    result["cancellation_blocked"] = bool(
        result.get("commit_started") and not result.get("core_saved")
    )
    if result["cancellation_blocked"] and result.get("status") in {"running", "queued"}:
        result["stage"] = "正在完成保存，当前阶段无法取消"
    for private in (
        "runtime_id", "lease_expires_at", "payload_expires_at", "terminal_expires_at",
        "deadline_at",
    ):
        result.pop(private, None)
    return result


def recover_interrupted_jobs() -> int:
    """Reconcile durable metadata only. Retry and post-save resume remain explicit."""
    return generation_job_repo.recover_interrupted_jobs(runtime_id=_runtime_id)


def get_job(job_id: str) -> dict | None:
    current_path = generation_job_repo.database_path()
    if job_id.startswith("g"):
        record = generation_job_repo.get_job(job_id, runtime_id=_runtime_id, path=current_path)
        return _public_persisted_snapshot(record)
    with _lock:
        job = _jobs.get(job_id)
        if job is None or job.get("_database_path") != current_path:
            return None
        with _state_lock(job):
            return _snapshot(job)


def ensure_job_active(job: dict | None = None, *, completed_step: bool = False) -> None:
    """检查取消、超时和执行权。仅生成任务实际完成一步时续期。"""

    target = job if job is not None else current_job()
    if target is None:
        return
    with _state_lock(target):
        _ensure_job_active_locked(target, completed_step=completed_step)


def update_job(job: dict, **fields) -> bool:
    """Update an allowed runtime snapshot and persist progress with owner fencing."""

    allowed = {
        "stage", "progress", "trace", "total_tokens", "elapsed_ms", "error", "result",
    }
    changes = {key: value for key, value in fields.items() if key in allowed}
    if not changes:
        return True
    with _state_lock(job):
        if job.get("status") not in {"running", "pending"}:
            return False
        job.update(changes)
        if job.get("_persisted"):
            if "result" in changes or "error" in changes:
                # User-facing final result/error is written only by the fenced terminal CAS.
                job.pop("result", None) if "result" not in changes else None
                job.pop("error", None) if "error" not in changes else None
                progress = {key: value for key, value in changes.items() if key not in {"result", "error"}}
            else:
                progress = changes
            return generation_job_repo.update_progress(
                str(job["id"]),
                attempt=int(job.get("attempt") or 1),
                owner_token=str(job.get("_owner_token") or ""),
                runtime_id=str(job.get("_runtime_id") or ""),
                fields=progress,
                lease_seconds=max(float(job.get("timeout_seconds") or 300.0), 30.0) + 60.0,
                path=job.get("_database_path"),
            )
        return True


def persist_job_state(job: dict) -> bool:
    """Persist the current bounded trace/stage after code mutates the task directly."""

    persisted = update_job(
        job,
        stage=job.get("stage", ""),
        progress=job.get("progress", 0),
        trace=list(job.get("trace") or []),
        total_tokens=job.get("total_tokens", 0),
        elapsed_ms=job.get("elapsed_ms", 0),
    )
    return persisted and persist_generation_metrics(job)


def report_job_progress(
    stage: str | None = None,
    *,
    progress: int | None = None,
    progress_step: int = 0,
    trace_text: str | None = None,
    trace_detail: str = "",
    tokens_delta: int = 0,
    job: dict | None = None,
) -> None:
    """Thread-safe live sub-stage progress & trace emitter for long-running generation calls."""
    target = job if job is not None else current_job()
    if not isinstance(target, dict):
        return
    try:
        with _state_lock(target):
            if target.get("status") not in {"running", "pending"}:
                return
            started_at = float(target.get("started_at") or time.time())
            elapsed_ms = max(0, int((time.time() - started_at) * 1000))
            cur_progress = int(target.get("progress") or 0)
            next_progress = cur_progress
            if progress is not None:
                next_progress = max(cur_progress, min(88, int(progress)))
            elif progress_step > 0:
                next_progress = max(cur_progress, min(84, cur_progress + progress_step))
            next_stage = stage or target.get("stage") or "正在处理…"
            next_tokens = int(target.get("total_tokens") or 0) + max(0, int(tokens_delta))
            trace = list(target.get("trace") or [])
            if trace_text:
                trace.append({
                    "type": "step",
                    "text": trace_text,
                    "detail": trace_detail[:200],
                    "tokens": max(0, int(tokens_delta)),
                    "ms": elapsed_ms,
                })
                if len(trace) > 60:
                    trace = trace[-60:]
            update_job(
                target,
                stage=next_stage,
                progress=next_progress,
                trace=trace,
                total_tokens=next_tokens,
                elapsed_ms=elapsed_ms,
            )
    except Exception:
        # Never interrupt generation if progress reporting fails transiently.
        return


def _finish_success(job: dict, result: dict) -> None:
    with _state_lock(job):
        if job.get("status") not in {"running", "pending"}:
            return
        _ensure_job_active_locked(job)
        if job.get("cancel_requested") and not job.get("commit_started"):
            job.update(status="cancelled", stage="已取消", error="任务已由用户取消", result=None)
        elif _deadline_elapsed(job) and not job.get("commit_started"):
            job.update(status="timeout", stage="已超时", error="任务超过允许处理时间", result=None)
        else:
            job.update(
                result=result,
                status="done",
                progress=100,
                stage="完成",
                error=None,
                retryable=False,
            )
            if not job.get("trace") or job["trace"][-1].get("type") != "done":
                job.setdefault("trace", []).append({
                    "type": "done", "text": "生成完成", "detail": "", "tokens": 0,
                })


def _finish_terminal(
    job: dict,
    status: str,
    stage: str,
    error: str,
    *,
    result: dict | None = None,
    retryable: bool = True,
) -> None:
    with _state_lock(job):
        if job.get("status") not in {"running", "pending"}:
            return
        if job.get("cancel_requested") and not job.get("commit_started"):
            status, stage, error, result = "cancelled", "已取消", "任务已由用户取消", None
        elif _deadline_elapsed(job) and not job.get("commit_started"):
            status, stage, error, result = "timeout", "已超时", "任务超过允许处理时间", None
        job["status"] = status
        job["stage"] = stage
        job["error"] = error
        job["result"] = result
        job["retryable"] = retryable
        if status == "error":
            job["progress"] = min(int(job.get("progress") or 0), 99)


def _persist_terminal(job: dict) -> None:
    if job.get("_persisted"):
        error = job.get("error")
        code = job.get("error_code")
        status = str(job.get("status") or "error")
        generation_job_repo.finish_job(
            str(job["id"]),
            attempt=int(job.get("attempt") or 1),
            owner_token=str(job.get("_owner_token") or ""),
            runtime_id=str(job.get("_runtime_id") or ""),
            status=status,
            stage=str(job.get("stage") or ""),
            result=job.get("result"),
            error=str(error) if error else None,
            error_code=code,
            retryable=bool(job.get("retryable", True)),
            elapsed_ms=int(job.get("elapsed_ms") or 0),
            total_tokens=job.get("total_tokens"),
            trace=list(job.get("trace") or []),
            metrics=_metrics_snapshot(job),
            path=job.get("_database_path"),
        )
    with _lock:
        _prune_memory_terminal_jobs_locked()


def _execute(job: dict, runner: Callable[[dict | None], dict]) -> None:
    started = time.time()
    with _state_lock(job):
        if job.get("status") != "running":
            return
        job["started_at"] = job.get("started_at") or started
        job["progress"] = max(int(job.get("progress") or 0), 5)
    if job.get("_persisted"):
        generation_job_repo.update_progress(
            str(job["id"]),
            attempt=int(job.get("attempt") or 1),
            owner_token=str(job.get("_owner_token") or ""),
            runtime_id=str(job.get("_runtime_id") or ""),
            fields={"stage": job["stage"], "progress": job["progress"]},
            lease_seconds=max(float(job.get("timeout_seconds") or 300.0), 30.0) + 60.0,
            path=job.get("_database_path"),
        )
    try:
        with job_context(job):
            ensure_job_active(job)
            result = runner(job)
        _finish_success(job, result)
    except JobCancelled:
        _finish_terminal(job, "cancelled", "已取消", "任务已由用户取消")
    except JobTimeout:
        _finish_terminal(job, "timeout", "已超时", "任务超过允许处理时间")
    except JobPartialFailure as exc:
        _finish_terminal(
            job,
            "error",
            "保存不完整",
            str(exc),
            result=exc.result,
            retryable=False,
        )
    except Exception as exc:
        persisted_id = job.get("persisted_graph_id")
        partial_result = None
        retryable = True
        if persisted_id:
            core_saved = bool(job.get("save_completed"))
            partial_result = {
                "id": persisted_id,
                "retryable": False,
                "complete": False,
                "core_saved": core_saved,
                "resumable": core_saved,
                "warnings": [f"图谱已保存，但后续步骤失败：{exc}"],
            }
            retryable = False
        _finish_terminal(job, "error", "失败", str(exc), result=partial_result, retryable=retryable)
    finally:
        with _state_lock(job):
            job["elapsed_ms"] = int((time.time() - started) * 1000)
            job["finished_at"] = time.time()
            if not job.get("trace"):
                job["trace"] = []
            if job.get("status") == "done" and (
                not job["trace"] or job["trace"][-1].get("type") != "done"
            ):
                job["trace"].append({
                    "type": "done", "text": "生成完成", "detail": "", "tokens": 0,
                })
        _persist_terminal(job)


def _claim_memory_job(job: dict, path: str) -> bool:
    """Atomically move one queued ASK-style task to running before execution."""

    with _state_lock(job):
        if job.get("_database_path") != path or job.get("status") != "pending":
            return False
        if os.path.abspath(path) != os.path.abspath(str(config.DATABASE_PATH)):
            job.update(
                status="error",
                stage="数据库范围变化",
                error="任务创建后的DATABASE_PATH已变化，已拒绝执行跨库请求。",
                error_code="database_scope_changed",
                finished_at=time.time(),
                retryable=True,
            )
            return False
        if job.get("cancel_requested"):
            job.update(
                status="cancelled",
                stage="已取消",
                error="任务已由用户取消",
                finished_at=time.time(),
                retryable=True,
            )
            return False
        if _deadline_elapsed(job):
            job.update(
                status="timeout",
                stage="已超时",
                error="任务在队列中超过允许处理时间",
                error_code="timeout",
                finished_at=time.time(),
                retryable=True,
            )
            return False
        job["status"] = "running"
        job["started_at"] = time.time()
        job["stage"] = "处理中"
        job["progress"] = max(int(job.get("progress") or 0), 5)
        return True


def _worker_loop(interactive: bool = False) -> None:
    pending = _INTERACTIVE if interactive else _QUEUE
    while True:
        try:
            mode, job_id, attempt, path = pending.get(timeout=0.25)
        except queue.Empty:
            if _shutdown_event.is_set():
                return
            continue
        owner_token: str | None = None
        job: dict | None = None
        try:
            if mode == "__shutdown__":
                return
            if mode == "memory":
                with _lock:
                    job = _jobs.get(job_id)
                if job is None or not _claim_memory_job(job, path):
                    with _lock:
                        _prune_memory_terminal_jobs_locked()
                    continue
                _execute(job, job["_runner"])
                continue

            owner_token = uuid.uuid4().hex
            claimed = generation_job_repo.claim_job(
                job_id,
                attempt=attempt,
                owner_token=owner_token,
                runtime_id=_runtime_id,
                path=path,
            )
            if claimed is None:
                continue
            if os.path.abspath(path) != os.path.abspath(str(config.DATABASE_PATH)):
                generation_job_repo.finish_job(
                    job_id,
                    attempt=attempt,
                    owner_token=owner_token,
                    runtime_id=_runtime_id,
                    status="error",
                    stage="数据库范围变化",
                    result=None,
                    error="任务创建后的DATABASE_PATH已变化，已拒绝执行跨库请求；请切回原库后显式重试。",
                    error_code="database_scope_changed",
                    retryable=True,
                    elapsed_ms=0,
                    total_tokens=claimed.get("total_tokens"),
                    trace=[],
                    path=path,
                )
                continue
            factory_key = (str(claimed["kind"]), int(claimed["payload_version"]))
            attempt_mode = str(claimed.get("attempt_mode") or "generate")
            with _runner_factories_lock:
                factory = (
                    _resume_factories.get(factory_key)
                    if attempt_mode == "post_save"
                    else _runner_factories.get(factory_key)
                    if attempt_mode == "generate"
                    else None
                )
            if factory is None:
                generation_job_repo.finish_job(
                    job_id,
                    attempt=attempt,
                    owner_token=owner_token,
                    runtime_id=_runtime_id,
                    status="error",
                    stage="恢复失败",
                    result=None,
                    error="当前版本未注册此任务模式的安全factory",
                    error_code="resume_factory_unavailable" if attempt_mode == "post_save" else "runner_factory_unavailable",
                    retryable=False,
                    elapsed_ms=0,
                    total_tokens=claimed.get("total_tokens"),
                    trace=[],
                    metrics=claimed.get("metrics") or {},
                    path=path,
                )
                continue
            job = {
                "id": job_id,
                "kind": claimed["kind"],
                "payload_version": claimed["payload_version"],
                "title": claimed["title"],
                "status": "running",
                "stage": claimed["stage"],
                "progress": claimed["progress"],
                "result": None,
                "error": None,
                "error_code": None,
                "trace": [],
                "total_tokens": 0,
                "elapsed_ms": 0,
                "cancel_requested": False,
                "timeout_seconds": claimed["timeout_seconds"],
                "deadline_at": claimed["deadline_at"],
                "started_at": claimed["started_at"],
                "finished_at": None,
                "created_at": claimed["created_at"],
                "attempt": attempt,
                "retry_of": claimed["retry_of"],
                "retryable": True,
                "commit_started": bool(claimed["commit_started"]),
                "save_completed": bool(claimed["core_saved"]),
                "core_saved": bool(claimed["core_saved"]),
                "cancellation_blocked": bool(
                    claimed["commit_started"] and not claimed["core_saved"]
                ),
                "persisted_graph_id": claimed.get("mapping_graph_id") or claimed["persisted_graph_id"],
                "_attempt_mode": attempt_mode,
                "_phase_plan": claimed.get("phase_plan") or [],
                "_persisted": True,
                "_owner_token": owner_token,
                "_runtime_id": _runtime_id,
                "_database_path": path,
                "_state_lock": threading.RLock(),
            }
            from app.services.generation_observability import restore_metrics

            job["_generation_metrics"] = restore_metrics(claimed.get("metrics"))
            with _lock:
                _jobs[job_id] = job
            if attempt_mode == "post_save":
                from app.memory.repos import generation_phase_repo

                verified = generation_phase_repo.verify_core_manifest(job_id, path=path)
                manifest = verified["manifest"]
                if str(manifest.get("root_graph_id") or "") != str(job.get("persisted_graph_id") or ""):
                    raise RuntimeError("已保存manifest与不可变图谱映射不一致")
                graph_ids = frozenset(
                    str(item["id"])
                    for item in manifest.get("graphs", [])
                    if isinstance(item, dict) and isinstance(item.get("id"), str)
                )
                if not graph_ids or str(job["persisted_graph_id"]) not in graph_ids:
                    raise RuntimeError("已保存manifest缺少可信核心图谱身份")
                job["_core_manifest_sha256"] = str(verified["manifest_sha256"])
                job["_core_manifest_graph_ids"] = graph_ids
                runner = factory(manifest, list(claimed.get("phase_plan") or []))
            else:
                runner = factory(claimed.get("payload") or {})
            if not callable(runner):
                raise TypeError("runner factory必须返回可调用任务")
            _execute(job, runner)
        except Exception as exc:
            logger.exception("background job worker failed for %s", job_id)
            diagnostic = f"后台任务worker失败：{type(exc).__name__}: {exc}"
            if mode == "persisted":
                try:
                    generation_job_repo.fail_worker_item(
                        job_id,
                        attempt=attempt,
                        runtime_id=_runtime_id,
                        error=diagnostic,
                        owner_token=owner_token,
                        path=path,
                    )
                except Exception:
                    logger.exception("could not persist worker failure for %s", job_id)
            elif job is not None:
                with _state_lock(job):
                    if job.get("status") in {"running", "pending"}:
                        job.update(
                            status="error",
                            stage="worker失败",
                            error=diagnostic,
                            error_code="worker_error",
                            retryable=True,
                            finished_at=time.time(),
                        )
                with _lock:
                    _prune_memory_terminal_jobs_locked()
        finally:
            pending.task_done()


def cancel_job(job_id: str) -> dict | None:
    current_path = generation_job_repo.database_path()
    if job_id.startswith("g"):
        result = generation_job_repo.request_cancel(job_id, runtime_id=_runtime_id, path=current_path)
        if result is None:
            return None
        with _lock:
            job = _jobs.get(job_id)
        if job and job.get("_database_path") == current_path:
            with _state_lock(job):
                job["cancel_requested"] = bool(result.get("cancel_requested"))
                job["commit_started"] = bool(result.get("commit_started"))
                job["core_saved"] = bool(result.get("core_saved"))
                job["cancellation_blocked"] = bool(
                    result.get("commit_started") and not result.get("core_saved")
                )
                if result.get("status") == "cancelled":
                    job["status"] = "cancelled"
                    job["stage"] = "已取消"
                    job["error"] = "任务已由用户取消"
                elif result.get("commit_started") and not result.get("core_saved"):
                    job["stage"] = "正在完成保存，当前阶段无法取消"
                elif result.get("status") == "running":
                    job["stage"] = "正在取消…"
        return _public_persisted_snapshot(result)

    with _lock:
        job = _jobs.get(job_id)
        if not job or job.get("_database_path") != current_path:
            return None
        with _state_lock(job):
            if job.get("status") in {"running", "pending"}:
                if job.get("commit_started") and not job.get("core_saved"):
                    job["cancellation_blocked"] = True
                    job["stage"] = "正在完成保存，当前阶段无法取消"
                else:
                    job["cancel_requested"] = True
                    job["stage"] = "正在取消…"
            return _snapshot(job)


def retry_job(job_id: str) -> str | None:
    """Create a fenced retry attempt; persisted retries are transactionally idempotent."""

    current_path = generation_job_repo.database_path()
    if job_id.startswith("g"):
        source = generation_job_repo.get_job(job_id, runtime_id=_runtime_id, path=current_path)
        if source is None:
            return None
        key = (str(source.get("kind") or ""), int(source.get("payload_version") or 0))
        with _runner_factories_lock:
            registered = key in _runner_factories
        if not registered:
            return None
        child_id = "g" + uuid.uuid4().hex[:11]
        retry_id, created, _reason = generation_job_repo.create_retry(
            job_id,
            new_job_id=child_id,
            runtime_id=_runtime_id,
            path=current_path,
        )
        if retry_id is None:
            return None
        if created and not _enqueue(("persisted", retry_id, int(source["attempt"]) + 1, current_path)):
            generation_job_repo.mark_queue_full(retry_id, path=current_path)
        return retry_id

    with _lock:
        job = _jobs.get(job_id)
        if not job or job.get("_database_path") != current_path:
            return None
        if job.get("status") not in {"error", "cancelled", "timeout"}:
            return None
        if job.get("retryable") is False or (
            isinstance(job.get("result"), dict) and job["result"].get("retryable") is False
        ):
            return None
        existing = job.get("retry_child_id")
        if existing:
            return str(existing)
        runner = job.get("_runner")
        child = _new_memory_job(
            runner,
            title=str(job.get("title") or ""),
            timeout_seconds=job.get("timeout_seconds"),
            attempt=int(job.get("attempt") or 1) + 1,
            retry_of=job_id,
        )
        retry_id = str(child["id"])
        job["retry_child_id"] = retry_id
        _jobs[retry_id] = child
        _prune_memory_terminal_jobs_locked()
    if not _enqueue(("memory", retry_id, int(child["attempt"]), current_path)):
        with _state_lock(child):
            child.update(
                status="error",
                stage="队列已满",
                error="任务队列已满，请稍后重新提交或重试",
                error_code="queue_full",
                finished_at=time.time(),
                retryable=True,
            )
    return retry_id


def retry_rejection_reason(job_id: str) -> str | None:
    """Explain a persisted retry refusal without exposing task payload or owner."""

    if job_id.startswith("g"):
        return generation_job_repo.retry_rejection_reason(
            job_id,
            path=generation_job_repo.database_path(),
        )
    with _lock:
        job = _jobs.get(job_id)
        if not job or job.get("_database_path") != generation_job_repo.database_path():
            return "任务不存在"
        if job.get("status") not in {"error", "cancelled", "timeout"}:
            return "只有失败、取消或超时的任务可以重试"
        if job.get("retryable") is False:
            return str(job.get("error") or "当前任务不可安全重试")
        return None


def shutdown_runtime(timeout_seconds: float = 5.0) -> bool:
    """Drain and stop background job worker threads cleanly on app/Sidecar exit.

    Uses _shutdown_event + bounded queue polling instead of queue sentinels so
    repeated calls after a partial timeout never leak stale sentinels or block on a full queue.
    """
    global _workers_started
    with _lock:
        if not _workers_started and not _worker_threads:
            _shutdown_event.clear()
            return True
        threads = [thread for thread in _worker_threads if thread.is_alive()]
        _shutdown_event.set()

    deadline = time.monotonic() + max(0.0, float(timeout_seconds))
    for thread in threads:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        thread.join(timeout=remaining)

    alive = [thread for thread in threads if thread.is_alive()]
    with _lock:
        _worker_threads[:] = alive
        if not alive:
            _workers_started = False
            _shutdown_event.clear()
            return True
        return False
