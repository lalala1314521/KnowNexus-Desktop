"""/api/v1 知识问答域路由。"""

import hashlib
import json
import threading
import time
import uuid
from functools import partial

from fastapi import APIRouter, Query

from app.services.jobs import JobCancelled, cancel_job, ensure_job_active, get_job, start_job as submit_job, update_job_fields
from app.services.knowledge import clear_ask_thread
from app.memory import database
from app.services.agent_runtime import answer_question, LAZY_LIBRARY
from app.services import agent_runs
from app.memory.repos.source_scope_repo import (
    ScopeError,
    ask_scope_fingerprint,
    create_all_latest_scope,
    explicit_scope_fingerprint,
    get_source_scope,
    list_scope_members,
    preview_all_latest_scope,
    validate_source_scope,
    validate_source_version_ids,
)
from app.web.dependencies import ensure_database
from app.web.routers.common import ApiError, ok
from app.web.schemas import AskRequest, AskScopeCreateRequest

router = APIRouter()
start_job = partial(submit_job, interactive=True)

# `/ask/async` 与 request-key cancel 在本机单进程服务中共享同一登记表。
# 这和 jobs.py 的进程内任务表采用相同部署边界；多 worker 部署前应迁到共享存储。
_ASK_REQUEST_TTL_SECONDS = 15 * 60
_ASK_REQUEST_LIMIT = 1000
_ASK_REQUEST_START_WAIT_SECONDS = 10.0
_ask_request_lock = threading.Lock()
_ask_requests: dict[str, dict] = {}


def _prune_ask_requests(now: float) -> None:
    expired = []
    for request_id, entry in _ask_requests.items():
        if entry["status"] == "starting" or now - entry["updated_at"] <= _ASK_REQUEST_TTL_SECONDS:
            continue
        if entry["job_id"]:
            job = get_job(entry["job_id"])
            if job and job.get("status") in {"running", "pending"}:
                continue
        expired.append(request_id)
    for request_id in expired:
        _ask_requests.pop(request_id, None)


def _make_ask_request_room(now: float) -> None:
    _prune_ask_requests(now)
    if len(_ask_requests) >= _ASK_REQUEST_LIMIT:
        # Keep live job mappings and cancellation tombstones until their TTL.
        raise ApiError("问答启动请求过多，请稍后重试", status=503)


def _raw_ask_request_fingerprint(payload: AskRequest) -> str:
    """Fingerprint the client payload before resolving mutable library state."""
    identity = {
        "question": payload.question,
        "agent_mode": payload.agent_mode,
        "agent_task_id": payload.agent_task_id,
        "agent_target": payload.agent_target.model_dump() if payload.agent_target else None,
        "resume_request_id": payload.resume_request_id,
        "amendments": payload.amendments,
        "use_database": payload.use_database,
        "web_search_enabled": payload.web_search_enabled,
        "reasoning_effort": payload.reasoning_effort,
        "thread_id": payload.thread_id,
        "source_version_ids": payload.source_version_ids,
        "source_scope_id": payload.source_scope_id,
        "focus": payload.focus.model_dump() if payload.focus else None,
    }
    encoded = json.dumps(identity, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _reserve_ask_request(request_id: str, raw_fingerprint: str) -> tuple[dict, bool]:
    """Reserve an idempotency key, or return the existing in-flight request."""
    now = time.monotonic()
    with _ask_request_lock:
        _prune_ask_requests(now)
        existing = _ask_requests.get(request_id)
        if existing is not None:
            if existing["status"] != "cancelled" and existing.get("raw_fingerprint") != raw_fingerprint:
                raise ApiError("同一问答请求标识不能用于不同的问题或资料范围", status=409)
            return existing, False
        _make_ask_request_room(now)
        entry = {
            "status": "starting",
            "job_id": None,
            "cancelled": False,
            "raw_fingerprint": raw_fingerprint,
            "execution_fingerprint": None,
            "created_at": now,
            "updated_at": now,
            "ready": threading.Event(),
        }
        _ask_requests[request_id] = entry
        return entry, True


def _mark_ask_request_failed(request_id: str) -> None:
    with _ask_request_lock:
        entry = _ask_requests.get(request_id)
        if entry is not None and entry["status"] == "starting":
            entry["status"] = "failed"
            entry["updated_at"] = time.monotonic()
            entry["ready"].set()


def _active_agent_requests(thread_id):
    """Caller holds _ask_request_lock. Include the gap before the job reaches Task.start."""
    for previous in _ask_requests.values():
        if (previous.get("agent_thread") != thread_id or previous["cancelled"]
                or previous["status"] not in ("starting", "started")):
            continue
        if previous["job_id"]:
            job = get_job(previous["job_id"])
            if not job or job["status"] not in ("pending", "running") or job.get("cancel_requested"):
                continue
        yield previous


def _claim_agent_revision(payload: AskRequest, entry: dict) -> None:
    """Under _ask_request_lock, fence a superseded worker even if client cancel was lost."""
    if not payload.agent_mode or not payload.thread_id:
        return
    for previous in _active_agent_requests(payload.thread_id):
        if previous is entry:
            continue
        revision = previous["revision"]
        if revision >= len(payload.amendments) or previous["raw_fingerprint"] != _raw_ask_request_fingerprint(
            payload.model_copy(update={"amendments": payload.amendments[:revision],
                                       "resume_request_id": previous.get("resume_request_id")})
        ):
            raise ApiError("此会话已有执行中的任务，请先停止或调整该任务。", status=409)
        previous.update(cancelled=True, status="cancelled", updated_at=time.monotonic())
        previous["ready"].set()
        if previous["job_id"]:
            cancel_job(previous["job_id"])
    entry.update(agent_thread=payload.thread_id, revision=len(payload.amendments),
                 resume_request_id=payload.resume_request_id)


def _publish_ask_job(request_id: str, job_id: str) -> bool:
    """Publish the task ID and report whether a racing cancellation won."""
    with _ask_request_lock:
        entry = _ask_requests[request_id]
        entry["job_id"] = job_id
        entry["status"] = "cancelled" if entry["cancelled"] else "started"
        entry["updated_at"] = time.monotonic()
        entry["ready"].set()
        return entry["cancelled"]


def _cancel_ask_request(request_id: str) -> dict:
    allowed_characters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"
    invalid_id = not request_id or len(request_id) > 80 or any(char not in allowed_characters for char in request_id)
    if invalid_id:
        raise ApiError("问答请求标识无效", status=400)
    now = time.monotonic()
    with _ask_request_lock:
        _prune_ask_requests(now)
        entry = _ask_requests.get(request_id)
        if entry is None:
            _make_ask_request_room(now)
            entry = {
                "status": "cancelled",
                "job_id": None,
                "cancelled": True,
                "created_at": now,
                "updated_at": now,
                "ready": threading.Event(),
            }
            entry["ready"].set()
            _ask_requests[request_id] = entry
        else:
            entry["cancelled"] = True
            entry["status"] = "cancelled"
            entry["updated_at"] = now
            entry["ready"].set()
        job_id = entry["job_id"]

    job = cancel_job(job_id) if job_id else None
    return {"request_id": request_id, "cancelled": True, "job_id": job_id, "job_status": job.get("status") if job else None}


def _existing_ask_job(request_id: str, entry: dict) -> str:
    if entry["status"] == "starting":
        if not entry["ready"].wait(_ASK_REQUEST_START_WAIT_SECONDS):
            raise ApiError("问答任务仍在启动，请使用同一请求标识重试", status=503)
    with _ask_request_lock:
        current = _ask_requests.get(request_id)
        if current is None:
            raise ApiError("问答启动状态已过期，请重新提问", status=409)
        if current["cancelled"] or current["status"] == "cancelled":
            raise ApiError("该问答请求已取消", status=409)
        if current["status"] == "failed":
            raise ApiError("问答任务启动失败，请使用新的请求标识重试", status=503)
        job_id = current["job_id"]
        if not job_id:
            raise ApiError("问答任务尚未就绪，请稍后重试", status=503)
        return job_id


def _validated_source_versions(source_version_ids: list[str] | None) -> list[str] | None:
    if source_version_ids is None:
        return None
    try:
        validate_source_version_ids(source_version_ids)
    except ScopeError as exc:
        raise ApiError(str(exc), status=exc.status) from exc
    return list(source_version_ids)


def _resolve_request_scope(payload: AskRequest) -> tuple[list[str] | None, str | None, str, dict | None]:
    if payload.source_scope_id is not None and payload.source_version_ids is not None:
        raise ApiError("固定资料范围与显式版本列表不能同时提交", status=400)
    source_version_ids = _validated_source_versions(payload.source_version_ids)
    if not payload.use_database and payload.source_scope_id is None and source_version_ids is None:
        # Database-disabled conversations must not be bound to a snapshot that
        # would change when the user's library changes later.
        return None, None, ask_scope_fingerprint("database_disabled", use_database=False), None

    if payload.source_scope_id is not None:
        try:
            metadata = validate_source_scope(payload.source_scope_id)
        except ScopeError as exc:
            raise ApiError(str(exc), status=exc.status) from exc
        scope_id = payload.source_scope_id
        base_fingerprint = metadata["fingerprint"]
    elif source_version_ids is None and payload.use_database:
        if payload.agent_mode:
            return None, None, LAZY_LIBRARY, None
        try:
            metadata = create_all_latest_scope()
        except Exception as exc:
            if isinstance(exc, ScopeError):
                raise ApiError(str(exc), status=exc.status) from exc
            raise
        scope_id = metadata["id"]
        base_fingerprint = metadata["fingerprint"]
    else:
        metadata = None
        scope_id = None
        base_fingerprint = (
            "database_disabled"
            if not payload.use_database
            else explicit_scope_fingerprint(source_version_ids or [])
        )
    return (
        source_version_ids,
        scope_id,
        ask_scope_fingerprint(base_fingerprint, use_database=payload.use_database),
        metadata,
    )


@router.get("/ask/scopes/preview")
def preview_ask_scope():
    ensure_database()
    return ok(preview_all_latest_scope())


@router.post("/ask/scopes")
def create_ask_scope(payload: AskScopeCreateRequest):
    ensure_database()
    if payload.mode != "all_latest":
        raise ApiError("不支持的资料范围模式", status=400)
    try:
        metadata = create_all_latest_scope()
    except Exception as exc:
        if isinstance(exc, ScopeError):
            raise ApiError(str(exc), status=exc.status) from exc
        raise ApiError(f"创建固定资料范围失败: {exc}", status=500) from exc
    return ok(metadata)


@router.get("/ask/scopes/{source_scope_id}")
def get_ask_scope(source_scope_id: str):
    ensure_database()
    try:
        metadata = get_source_scope(source_scope_id)
    except ScopeError as exc:
        raise ApiError(str(exc), status=exc.status) from exc
    return ok(metadata)


@router.get("/ask/scopes/{source_scope_id}/members")
def get_ask_scope_members(source_scope_id: str, offset: int = Query(0, ge=0, le=2_147_483_647)):
    ensure_database()
    try:
        return ok(list_scope_members(source_scope_id, offset))
    except ScopeError as exc:
        raise ApiError(str(exc), status=exc.status) from exc


@router.post("/ask")
def ask_knowledge(payload: AskRequest):
    if payload.resume_request_id:
        raise ApiError("请通过助手异步续接。", status=409)
    ensure_database()
    source_version_ids, source_scope_id, _scope_fingerprint, _scope_metadata = _resolve_request_scope(payload)
    thread_id = payload.thread_id or f"ask-{uuid.uuid4().hex}"
    try:
        result = answer_question(
            payload.question,
            agent_mode=payload.agent_mode, amendments=payload.amendments,
            **({"agent_target": payload.agent_target.model_dump()} if payload.agent_target else {}),
            use_database=payload.use_database,
            web_fallback=payload.web_search_enabled,
            force_web_search=payload.web_search_enabled,
            thread_id=thread_id,
            source_version_ids=source_version_ids,
            source_scope_id=source_scope_id,
            scope_fingerprint=_scope_fingerprint,
            reasoning_effort=payload.reasoning_effort,
            **({"focus": payload.focus.model_dump()} if payload.focus else {}),
        )
    except ScopeError as e:
        raise ApiError(str(e), status=e.status) from e
    except Exception as e:
        raise ApiError(f"知识问答失败: {e}", status=502)
    return ok({
        "question": payload.question,
        "answer": result["answer"],
        "finish_reason": result.get("finish_reason"),
        "partial": result.get("partial", False),
        "reasoning": result.get("reasoning") or "",
        "reasoning_effort": result.get("reasoning_effort"),
        "context_usage": result.get("context_usage"),
        "sources": result["sources"],
        "has_sources": result["has_sources"],
        "web_fallback_used": result["web_fallback_used"],
        "thread_id": result["thread_id"],
        "turn_count": result["turn_count"],
        "retrieval_queries": result["retrieval_queries"],
        "source_version_ids": result["source_version_ids"],
        "source_scope_id": result["source_scope_id"],
        "retrieval_diagnostics": result["retrieval_diagnostics"],
    })


@router.post("/ask/async")
def ask_knowledge_async(payload: AskRequest):
    """异步知识问答：实时返回 Agent 思考链/检索/联网/回答轨迹（复用生成轨迹面板）。"""
    ensure_database()
    storage = database.storage_identity()
    request_id = payload.request_id or uuid.uuid4().hex
    entry, owns_start = _reserve_ask_request(request_id, _raw_ask_request_fingerprint(payload))
    with _ask_request_lock:
        if entry.setdefault("storage", storage) != storage:
            raise ApiError("此请求属于切换前的资料库，请发起新任务。", status=409)
    if not owns_start:
        return ok({"id": _existing_ask_job(request_id, entry), "request_id": request_id})
    with _ask_request_lock:
        if entry["cancelled"]:
            raise ApiError("该问答请求已取消", status=409)
    try:
        if payload.agent_task_id and payload.thread_id and not payload.resume_request_id:
            saved = agent_runs.resume_info(payload.thread_id)
            if (saved and saved["agent_task_id"] == payload.agent_task_id
                    and len(saved["amendments"]) == len(payload.amendments)):
                raise ApiError("此任务已有进度，请选择「继续未完成任务」。", status=409)
        if payload.resume_request_id:
            saved = agent_runs.resume_info(payload.thread_id)
            if (not payload.agent_mode or not payload.use_database or payload.focus or not saved
                    or saved.get("agent_target") != (payload.agent_target.model_dump() if payload.agent_target else None)
                    or saved["request_id"] != payload.resume_request_id or request_id == payload.resume_request_id
                    or any(saved[k] != getattr(payload, k) for k in (
                        "agent_task_id", "question", "amendments", "source_version_ids", "source_scope_id",
                        "web_search_enabled", "reasoning_effort"))):
                raise ApiError("任务已变化或不可续接，请刷新会话。", status=409)
        source_version_ids, source_scope_id, scope_fingerprint, _scope_metadata = _resolve_request_scope(payload)
        execution_identity = {
            "raw_fingerprint": entry["raw_fingerprint"],
            "source_version_ids": source_version_ids,
            "source_scope_id": source_scope_id,
            "scope_fingerprint": scope_fingerprint,
        }
        encoded_execution = json.dumps(
            execution_identity, ensure_ascii=False, sort_keys=True, separators=(",", ":")
        ).encode("utf-8")
        execution_fingerprint = hashlib.sha256(encoded_execution).hexdigest()
        with _ask_request_lock:
            if entry["cancelled"]:
                raise ApiError("该问答请求已取消", status=409)
            _claim_agent_revision(payload, entry)
            entry["execution_fingerprint"] = execution_fingerprint
    except Exception:
        _mark_ask_request_failed(request_id)
        raise

    def runner(job: dict | None = None) -> dict:
        started = time.time()
        trace: list[dict] = []
        partial_chunks: list[str] = []
        partial_reasoning_chunks: list[str] = []

        def check_active() -> None:
            if entry["cancelled"]:
                raise JobCancelled()
            ensure_job_active(job)

        def on_event(event: dict) -> None:
            check_active()
            event["ms"] = int((time.time() - started) * 1000)
            trace.append(event)
            if job is not None:
                # Extend only a planned task with an actual successful operation.
                # Anchor to submission time, never slide the deadline on retries.
                if (payload.agent_mode and job.get("timeout_seconds") == 120.0
                        and any(e["type"] == "agent_plan" and len(e["steps"]) > 1 for e in trace)
                        and any(e["type"] == "tool" and e.get("status") in {"read", "committed", "undone"}
                                for e in trace)):
                    update_job_fields(job, timeout_seconds=240.0, deadline_at=job["created_at"] + 240.0)
                update_job_fields(
                    job,
                    trace=list(trace),
                    total_tokens=sum(int(e.get("tokens") or 0) for e in trace),
                    elapsed_ms=int((time.time() - started) * 1000),
                    stage=str(event.get("text") or "知识问答")[:48],
                    **({} if payload.agent_mode else {"progress": min(85, 10 + len(trace) * 14)}),
                )

        def on_reasoning(delta: str) -> None:
            check_active()
            if not delta:
                return
            partial_reasoning_chunks.append(delta)
            if job is not None:
                update_job_fields(
                    job,
                    partial_reasoning="".join(partial_reasoning_chunks),
                    stage="模型深度思考推理中…",
                    elapsed_ms=int((time.time() - started) * 1000),
                    **({} if payload.agent_mode else {"progress": max(int(job.get("progress") or 0), 74)}),
                )

        def on_token(delta: str) -> None:
            check_active()
            if not delta:
                return
            partial_chunks.append(delta)
            if job is not None:
                update_job_fields(
                    job,
                    partial_answer="".join(partial_chunks),
                    stage="正在流式输出回答…",
                    elapsed_ms=int((time.time() - started) * 1000),
                    **({} if payload.agent_mode else {"progress": max(int(job.get("progress") or 0), 86)}),
                )

        def on_context(usage: dict) -> None:
            check_active()
            if job is not None:
                update_job_fields(job, context_usage=usage)

        def on_reset() -> None:
            check_active()
            partial_chunks.clear()
            partial_reasoning_chunks.clear()
            if job is not None:
                update_job_fields(job, partial_answer="", partial_reasoning="")

        result = answer_question(
            payload.question,
            agent_mode=payload.agent_mode, amendments=payload.amendments, on_reset=on_reset,
            **({"agent_target": payload.agent_target.model_dump()} if payload.agent_target else {}),
            **({"resume_request_id": payload.resume_request_id} if payload.resume_request_id else {}),
            **({"agent_task_id": payload.agent_task_id, "request_id": request_id, "storage": storage}
               if payload.agent_task_id and payload.agent_mode else {}),
            use_database=payload.use_database,
            web_fallback=payload.web_search_enabled,
            force_web_search=payload.web_search_enabled,
            thread_id=payload.thread_id or f"ask-{uuid.uuid4().hex}",
            on_event=on_event,
            source_version_ids=source_version_ids,
            source_scope_id=source_scope_id,
            scope_fingerprint=scope_fingerprint,
            check_active=check_active,
            on_token=on_token,
            reasoning_effort=payload.reasoning_effort,
            on_reasoning=on_reasoning,
            on_context=on_context,
            **({"focus": payload.focus.model_dump()} if payload.focus else {}),
        )
        check_active()
        result["question"] = payload.question
        result["trace"] = trace
        ctx = result.get("context_usage")
        result["total_tokens"] = (
            int(ctx["total_tokens"])
            if isinstance(ctx, dict) and ctx.get("total_tokens") is not None
            else sum(int(e.get("tokens") or 0) for e in trace)
        )
        return result

    try:
        job_id = start_job(runner, title=payload.question[:40], timeout_seconds=120.0)
    except Exception:
        _mark_ask_request_failed(request_id)
        raise
    cancelled_during_start = _publish_ask_job(request_id, job_id)
    if cancelled_during_start:
        cancel_job(job_id)
        raise ApiError("该问答请求已取消", status=409)
    return ok({"id": job_id, "request_id": request_id})


@router.post("/ask/requests/{request_id}/cancel")
def cancel_ask_request(request_id: str):
    """按客户端稳定请求标识取消，也登记尚未到达的启动请求。"""
    return ok(_cancel_ask_request(request_id))


@router.get("/ask/threads/{thread_id}/resume")
def get_agent_resume(thread_id: str):
    ensure_database()
    saved = agent_runs.resume_info(thread_id)
    if saved:
        with _ask_request_lock:
            if any(_active_agent_requests(thread_id)):
                return ok(None)
    return ok(saved)


@router.delete("/ask/thread/{thread_id}")
def delete_ask_thread(thread_id: str):
    """结束一个 Web 问答会话，避免后续问题继续携带旧上下文。"""
    try:
        return ok({"thread_id": thread_id, "cleared": clear_ask_thread(thread_id)})
    except ScopeError as exc:
        raise ApiError(str(exc), status=exc.status) from exc
