"""Bounded local jobs for the explicit generated-domain refresh service.

Runs persist only their database identity and lifecycle facts. The queued
closure carries those identities, then the worker captures a fresh input,
computes outside SQL transactions, and commits the generated domains together
with the terminal run state.
"""

from __future__ import annotations

import logging
import math
import os
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Callable

from app.memory.repos import domain_refresh_repo, domain_refresh_run_repo


logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 180.0
MAX_TIMEOUT_SECONDS = 1800.0
RUNTIME_LEASE_SECONDS = 30.0
RUNTIME_HEARTBEAT_SECONDS = 10.0
MAX_RUNTIME_DATABASE_PATHS = 69

_RUNTIME_LOCK = threading.RLock()
_RUNTIME_CONDITION = threading.Condition(_RUNTIME_LOCK)
# Serializes worker claim/final completion and advisory reconciliation with
# local shutdown. Domain-plan apply stays outside; commits and bounded fence
# SQL can wait, so stop_runtime bounds its gate acquisition by the total deadline.
_RUNTIME_COMMIT_GATE = threading.Lock()
_RUNTIME_MANAGEMENT_LOCK = threading.Lock()
_RUNTIME_IDENTITIES: dict[str, tuple[str, str]] = {}
_RUNTIME_SUBMISSIONS: dict[str, int] = {}
_RUNTIME_PENDING_PATHS: dict[str, int] = {}
_RUNTIME_INFLIGHT = 0
_RUNTIME_ERRORS: dict[str, str] = {}
_RUNTIME_STOP_EVENT = threading.Event()
_RUNTIME_THREAD: threading.Thread | None = None
_RUNTIME_STOPPED = False


class DomainRefreshJobError(RuntimeError):
    """Base service error for a domain refresh job request."""


class DomainRefreshScopeError(DomainRefreshJobError):
    """The request is outside the initialized, currently configured file DB."""


class DomainRefreshTimeoutError(DomainRefreshJobError):
    """The requested deadline is invalid or outside the bounded limit."""


class DomainRefreshDispatchError(DomainRefreshJobError):
    """The durable request was terminally recorded but could not be queued."""

    def __init__(self, run_id: str, run: dict[str, Any]):
        super().__init__("领域刷新任务未能进入本地队列")
        self.run_id = str(run_id)
        self.run = dict(run)


def _jobs_module():
    from app.services import jobs

    return jobs


def _configured_path() -> str:
    from app.config import config

    return domain_refresh_run_repo.canonical_database_path(config.DATABASE_PATH)


def _validated_submit_path(database_path: str | os.PathLike[str] | None) -> str:
    configured = _configured_path()
    target = domain_refresh_run_repo.canonical_database_path(database_path or configured)
    if target != configured:
        raise DomainRefreshScopeError("领域刷新只能提交到当前配置的数据库")
    if not Path(target).is_file():
        raise DomainRefreshScopeError("领域刷新只接受已初始化的文件数据库")
    return target


def _validated_owned_path(database_path: str | os.PathLike[str] | None) -> str:
    target = domain_refresh_run_repo.canonical_database_path(database_path or _configured_path())
    if not Path(target).is_file():
        raise DomainRefreshScopeError("领域刷新只接受已初始化的文件数据库")
    conn = _connect(target)
    try:
        conn.execute("BEGIN")
        domain_refresh_run_repo.read_database_identity(conn, target)
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
    return target


def _validated_timeout(timeout_seconds: float | None) -> float:
    value = DEFAULT_TIMEOUT_SECONDS if timeout_seconds is None else timeout_seconds
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise DomainRefreshTimeoutError("任务期限必须是有限正数")
    result = float(value)
    if not math.isfinite(result) or result <= 0 or result > MAX_TIMEOUT_SECONDS:
        raise DomainRefreshTimeoutError("任务期限超出允许范围")
    return result


def _connect(database_path: str, *, timeout_seconds: float = 5.0):
    """Open only an existing file; service workers must never recreate a DB."""
    target = domain_refresh_run_repo.canonical_database_path(database_path)
    if not Path(target).is_file():
        raise DomainRefreshScopeError("领域刷新数据库文件不存在")
    uri = Path(target).as_uri() + "?mode=rw"
    conn = sqlite3.connect(
        uri, uri=True, check_same_thread=False,
        timeout=max(0.0, float(timeout_seconds)),
    )
    try:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        return conn
    except BaseException:
        conn.close()
        raise


class DomainRefreshRuntimeStopped(DomainRefreshJobError):
    """The one-way runtime shutdown hook has already been used."""


def _commit_worker_transaction(
    conn: sqlite3.Connection,
    *,
    database_path: str,
    db_uuid: str,
    runtime_id: str,
    validate_before_commit: Callable[[], None] | None = None,
) -> None:
    """Fence and commit a worker transition in order with local shutdown."""
    with _RUNTIME_COMMIT_GATE:
        with _RUNTIME_LOCK:
            if (_RUNTIME_STOPPED
                    or _RUNTIME_IDENTITIES.get(database_path) != (db_uuid, runtime_id)):
                raise DomainRefreshRuntimeStopped(
                    "runtime停止或身份变化，拒绝提交旧worker事务"
                )
        if validate_before_commit is not None:
            validate_before_commit()
        conn.commit()


def _commit_preclaim_terminal(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str,
    db_uuid: str,
    expected_revision: int,
    runtime_id: str,
) -> bool:
    """Persist only a still-valid queued cancel/timeout/interruption result."""
    with _RUNTIME_COMMIT_GATE:
        identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
        row = domain_refresh_run_repo.get_run(conn, run_id, database_path)
        if (row is None or identity["db_uuid"] != db_uuid
                or identity["domain_input_revision"] != expected_revision
                or row["db_uuid"] != db_uuid
                or int(row["domain_input_revision"]) != expected_revision
                or row["runtime_id"] != runtime_id):
            return False
        now = time.time()
        status = str(row["status"])
        if status == "timeout":
            safe = float(row["deadline_at"]) <= now
        elif status == "cancelled":
            safe = (bool(row["cancel_requested"])
                    and float(row["deadline_at"]) > now
                    and float(row["owner_lease_expires_at"]) > now)
        elif status == "interrupted":
            lease = domain_refresh_run_repo.runtime_lease_state(
                conn, runtime_id=runtime_id,
                database_path=database_path, now=now,
            )
            safe = (float(row["deadline_at"]) > now
                    and float(row["owner_lease_expires_at"]) > now
                    and (lease is None or not lease["live"]))
        else:
            safe = False
        if not safe:
            return False
        conn.commit()
        return True


def _commit_advisory_reconciliation(
    conn: sqlite3.Connection,
    *,
    validate_before_commit: Callable[[], None] | None = None,
) -> bool:
    """Commit generic-job advice only if shutdown has not linearized."""
    with _RUNTIME_COMMIT_GATE:
        with _RUNTIME_LOCK:
            if _RUNTIME_STOPPED:
                return False
        if validate_before_commit is not None:
            validate_before_commit()
        conn.commit()
        return True


def _table_exists(conn: sqlite3.Connection, table_name: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table_name,),
    ).fetchone()
    return row is not None


def _remember_runtime_error_locked(database_path: str, error: str) -> None:
    """Keep only a bounded insertion-ordered diagnostic tail under _RUNTIME_LOCK."""
    _RUNTIME_ERRORS.pop(database_path, None)
    _RUNTIME_ERRORS[database_path] = error
    while len(_RUNTIME_ERRORS) > MAX_RUNTIME_DATABASE_PATHS:
        oldest = next(iter(_RUNTIME_ERRORS))
        _RUNTIME_ERRORS.pop(oldest, None)


def _start_heartbeat_if_needed() -> None:
    global _RUNTIME_THREAD
    while True:
        with _RUNTIME_LOCK:
            if _RUNTIME_STOPPED:
                raise DomainRefreshRuntimeStopped("当前进程的领域刷新runtime已停止")
            thread = _RUNTIME_THREAD
            if thread is not None and thread.is_alive() and not _RUNTIME_STOP_EVENT.is_set():
                return
        if thread is not None and thread.is_alive():
            thread.join(timeout=5.0)
            if thread.is_alive():
                raise DomainRefreshJobError("空闲heartbeat线程未能在期限内停止")
        with _RUNTIME_LOCK:
            if _RUNTIME_STOPPED:
                raise DomainRefreshRuntimeStopped("当前进程的领域刷新runtime已停止")
            current = _RUNTIME_THREAD
            if current is not None and current.is_alive() and not _RUNTIME_STOP_EVENT.is_set():
                return
            _RUNTIME_STOP_EVENT.clear()
            thread = threading.Thread(
                target=_heartbeat_loop,
                name="domain-refresh-runtime-heartbeat",
                daemon=True,
            )
            _RUNTIME_THREAD = thread
            thread.start()
            return


def _register_runtime_path(database_path: str) -> tuple[str, str]:
    """Register an initialized database and reserve this submission atomically."""
    global _RUNTIME_INFLIGHT
    with _RUNTIME_CONDITION:
        if _RUNTIME_STOPPED:
            raise DomainRefreshRuntimeStopped("当前进程的领域刷新runtime已停止")
        pending_paths = set(_RUNTIME_PENDING_PATHS) - set(_RUNTIME_IDENTITIES)
        if (database_path not in _RUNTIME_IDENTITIES and database_path not in pending_paths
                and len(_RUNTIME_IDENTITIES) + len(pending_paths) >= MAX_RUNTIME_DATABASE_PATHS):
            raise DomainRefreshJobError("当前进程已达到受管数据库路径上限")
        _RUNTIME_PENDING_PATHS[database_path] = _RUNTIME_PENDING_PATHS.get(database_path, 0) + 1
        _RUNTIME_INFLIGHT += 1
    identity: dict[str, Any] | None = None
    runtime_id = ""
    accepted = False
    try:
        with _RUNTIME_MANAGEMENT_LOCK:
            with _RUNTIME_LOCK:
                if _RUNTIME_STOPPED:
                    raise DomainRefreshRuntimeStopped("当前进程的领域刷新runtime已停止")
                existing = _RUNTIME_IDENTITIES.get(database_path)
            conn = _connect(database_path)
            try:
                conn.execute("BEGIN IMMEDIATE")
                # Validate initialized metadata before any domain-job DDL or lease write.
                identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
                now = time.time()
                previous_db_uuid, previous_runtime_id = existing or ("", "")
                runtime_id = uuid.uuid4().hex
                if (existing is not None and previous_db_uuid == identity["db_uuid"]
                        and _table_exists(conn, "domain_refresh_runtime_leases")):
                    lease = domain_refresh_run_repo.runtime_lease_state(
                        conn, runtime_id=previous_runtime_id,
                        database_path=database_path, now=now,
                    )
                    if lease is not None and lease["live"]:
                        runtime_id = previous_runtime_id
                domain_refresh_run_repo.ensure_schema(conn)
                domain_refresh_run_repo.ensure_runtime_lease(
                    conn,
                    runtime_id=runtime_id,
                    database_path=database_path,
                    now=now,
                    lease_seconds=RUNTIME_LEASE_SECONDS,
                )
                conn.commit()
                with _RUNTIME_COMMIT_GATE:
                    with _RUNTIME_LOCK:
                        if not _RUNTIME_STOPPED:
                            _RUNTIME_IDENTITIES[database_path] = (identity["db_uuid"], runtime_id)
                            _RUNTIME_SUBMISSIONS[database_path] = _RUNTIME_SUBMISSIONS.get(database_path, 0) + 1
                            _RUNTIME_ERRORS.pop(database_path, None)
                            accepted = True
                if not accepted:
                    conn.execute("BEGIN IMMEDIATE")
                    current = domain_refresh_run_repo.read_database_identity(conn, database_path)
                    if current["db_uuid"] == identity["db_uuid"]:
                        domain_refresh_run_repo.stop_runtime_lease(
                            conn, runtime_id=runtime_id,
                            database_path=database_path, now=time.time(),
                        )
                    conn.commit()
            except BaseException:
                conn.rollback()
                raise
            finally:
                conn.close()
    finally:
        with _RUNTIME_CONDITION:
            pending = _RUNTIME_PENDING_PATHS.get(database_path, 0)
            if pending <= 1:
                _RUNTIME_PENDING_PATHS.pop(database_path, None)
            else:
                _RUNTIME_PENDING_PATHS[database_path] = pending - 1
            _RUNTIME_INFLIGHT -= 1
            _RUNTIME_CONDITION.notify_all()
    if not accepted or identity is None:
        raise DomainRefreshRuntimeStopped("runtime已停止，提交未能注册")
    try:
        _start_heartbeat_if_needed()
    except BaseException:
        _release_submission_reservation(database_path, identity["db_uuid"], runtime_id)
        raise
    return identity["db_uuid"], runtime_id


def _drop_runtime_identity(database_path: str, expected: tuple[str, str], error: str) -> None:
    with _RUNTIME_COMMIT_GATE:
        with _RUNTIME_LOCK:
            if _RUNTIME_IDENTITIES.get(database_path) != expected:
                return
            _RUNTIME_IDENTITIES.pop(database_path, None)
            _remember_runtime_error_locked(database_path, error)
            if not _RUNTIME_IDENTITIES and not _RUNTIME_SUBMISSIONS and not _RUNTIME_PENDING_PATHS:
                _RUNTIME_STOP_EVENT.set()


def _heartbeat_loop() -> None:
    while not _RUNTIME_STOP_EVENT.wait(RUNTIME_HEARTBEAT_SECONDS):
        with _RUNTIME_LOCK:
            identities = tuple(sorted(_RUNTIME_IDENTITIES.items()))
        for path, (db_uuid, runtime_id) in identities:
            conn = None
            try:
                conn = _connect(path)
                conn.execute("BEGIN IMMEDIATE")
                identity = domain_refresh_run_repo.read_database_identity(conn, path)
                if identity["db_uuid"] != db_uuid:
                    conn.rollback()
                    _drop_runtime_identity(path, (db_uuid, runtime_id), "database UUID changed")
                    continue
                now = time.time()
                renewed = domain_refresh_run_repo.renew_runtime_lease(
                    conn,
                    runtime_id=runtime_id,
                    database_path=path,
                    now=now,
                    lease_seconds=RUNTIME_LEASE_SECONDS,
                )
                conn.commit()
                if not renewed:
                    _drop_runtime_identity(path, (db_uuid, runtime_id),
                                           "runtime lease missing, stopped, or expired; it was not revived")
                else:
                    with _RUNTIME_LOCK:
                        _RUNTIME_ERRORS.pop(path, None)
            except Exception as exc:
                if conn is not None:
                    try:
                        conn.rollback()
                    except sqlite3.Error:
                        logger.exception("domain refresh heartbeat rollback failed")
                detail = f"{type(exc).__name__}: {exc}"
                if not Path(path).is_file():
                    _drop_runtime_identity(path, (db_uuid, runtime_id), detail)
                else:
                    with _RUNTIME_LOCK:
                        _remember_runtime_error_locked(path, detail)
                logger.exception("domain refresh heartbeat failed for a managed runtime path")
            finally:
                if conn is not None:
                    conn.close()


def _release_runtime_if_idle(database_path: str, db_uuid: str, runtime_id: str) -> None:
    """Stop a path lease once no queued/running run or submit owns it."""
    global _RUNTIME_INFLIGHT
    thread: threading.Thread | None = None
    expected = (db_uuid, runtime_id)
    with _RUNTIME_CONDITION:
        if _RUNTIME_STOPPED:
            return
        if _RUNTIME_IDENTITIES.get(database_path) != expected:
            return
        if _RUNTIME_SUBMISSIONS.get(database_path, 0):
            return
        _RUNTIME_INFLIGHT += 1
    try:
        with _RUNTIME_MANAGEMENT_LOCK:
            with _RUNTIME_LOCK:
                if (_RUNTIME_STOPPED or _RUNTIME_IDENTITIES.get(database_path) != expected
                        or _RUNTIME_SUBMISSIONS.get(database_path, 0)):
                    return
            conn = None
            release = False
            identity: dict[str, Any] | None = None
            try:
                conn = _connect(database_path)
                conn.execute("BEGIN IMMEDIATE")
                identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
                if identity["db_uuid"] != db_uuid:
                    conn.rollback()
                    release = True
                    with _RUNTIME_LOCK:
                        _remember_runtime_error_locked(database_path, "database UUID changed")
                else:
                    active = None
                    if _table_exists(conn, "domain_refresh_runs"):
                        active = conn.execute(
                            """SELECT 1 FROM domain_refresh_runs
                                 WHERE database_path = ? AND runtime_id = ?
                                   AND status IN ('queued', 'running') LIMIT 1""",
                            (database_path, runtime_id),
                        ).fetchone()
                    if active is None:
                        domain_refresh_run_repo.stop_runtime_lease(
                            conn, runtime_id=runtime_id,
                            database_path=database_path, now=time.time(),
                        )
                        release = True
                    conn.commit()
            except Exception:
                if conn is not None:
                    try:
                        conn.rollback()
                    except sqlite3.Error:
                        logger.exception("idle runtime release rollback failed")
                # A missing path is no longer safe to manage. Never recreate it.
                if not Path(database_path).is_file():
                    release = True
                else:
                    with _RUNTIME_LOCK:
                        _remember_runtime_error_locked(database_path, "idle runtime release failed")
                logger.exception("could not release an idle domain refresh runtime")
            finally:
                if conn is not None:
                    conn.close()
            if release:
                with _RUNTIME_LOCK:
                    if (_RUNTIME_IDENTITIES.get(database_path) == expected
                            and not _RUNTIME_SUBMISSIONS.get(database_path, 0)):
                        _RUNTIME_IDENTITIES.pop(database_path, None)
                        if identity is not None and identity.get("db_uuid") == db_uuid:
                            _RUNTIME_ERRORS.pop(database_path, None)
                    if (not _RUNTIME_IDENTITIES and not _RUNTIME_SUBMISSIONS
                            and not _RUNTIME_PENDING_PATHS):
                        _RUNTIME_STOP_EVENT.set()
                        thread = _RUNTIME_THREAD
    finally:
        with _RUNTIME_CONDITION:
            _RUNTIME_INFLIGHT -= 1
            _RUNTIME_CONDITION.notify_all()
    if thread is not None and thread is not threading.current_thread():
        thread.join(timeout=5.0)


def _release_submission_reservation(database_path: str, db_uuid: str, runtime_id: str) -> None:
    thread: threading.Thread | None = None
    with _RUNTIME_LOCK:
        count = _RUNTIME_SUBMISSIONS.get(database_path, 0)
        if count <= 1:
            _RUNTIME_SUBMISSIONS.pop(database_path, None)
        else:
            _RUNTIME_SUBMISSIONS[database_path] = count - 1
        if (not _RUNTIME_IDENTITIES and not _RUNTIME_SUBMISSIONS
                and not _RUNTIME_PENDING_PATHS and not _RUNTIME_STOPPED):
            _RUNTIME_STOP_EVENT.set()
            thread = _RUNTIME_THREAD
    _release_runtime_if_idle(database_path, db_uuid, runtime_id)
    if thread is not None and thread is not threading.current_thread():
        thread.join(timeout=5.0)


def runtime_health() -> dict[str, Any]:
    """Return process-local health only; paths and runtime IDs are not exposed."""
    with _RUNTIME_LOCK:
        return {
            "active_path_count": len(_RUNTIME_IDENTITIES),
            "heartbeat_running": bool(_RUNTIME_THREAD and _RUNTIME_THREAD.is_alive()),
            "stopped": _RUNTIME_STOPPED,
            "error_count": len(_RUNTIME_ERRORS),
        }


def stop_runtime(timeout_seconds: float = 5.0) -> dict[str, Any]:
    """Stop this process runtime, then expire only its own leases.

    The commit gate linearizes shutdown; a timeout before that transition leaves
    the runtime active for an explicit retry. After transition, this one-way hook
    never scans or stops leases belonging to another runtime.
    """
    global _RUNTIME_STOPPED
    if isinstance(timeout_seconds, bool) or not isinstance(timeout_seconds, (int, float)):
        raise ValueError("runtime shutdown timeout must be finite and non-negative")
    timeout = float(timeout_seconds)
    if not math.isfinite(timeout) or timeout < 0:
        raise ValueError("runtime shutdown timeout must be finite and non-negative")
    deadline = time.monotonic() + timeout
    remaining = max(0.0, deadline - time.monotonic())
    if not _RUNTIME_COMMIT_GATE.acquire(timeout=remaining):
        raise DomainRefreshJobError("runtime提交仍在进行，关闭未线性化；可在期限内重试")
    try:
        remaining = max(0.0, deadline - time.monotonic())
        if not _RUNTIME_CONDITION.acquire(timeout=remaining):
            raise DomainRefreshJobError("runtime状态锁等待超时，关闭未线性化；可重试")
        try:
            _RUNTIME_STOPPED = True
            _RUNTIME_STOP_EVENT.set()
        finally:
            _RUNTIME_CONDITION.release()
    finally:
        _RUNTIME_COMMIT_GATE.release()

    remaining = max(0.0, deadline - time.monotonic())
    if not _RUNTIME_CONDITION.acquire(timeout=remaining):
        raise DomainRefreshJobError("runtime状态锁等待超时，关闭尚未完成；可重试")
    try:
        while _RUNTIME_INFLIGHT:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise DomainRefreshJobError("runtime数据库注册/释放未能在关闭期限内结束")
            _RUNTIME_CONDITION.wait(remaining)
        identities = tuple(sorted(_RUNTIME_IDENTITIES.items()))
        thread = _RUNTIME_THREAD
    finally:
        _RUNTIME_CONDITION.release()
    if thread is not None:
        thread.join(max(0.0, deadline - time.monotonic()))
        if thread.is_alive():
            raise DomainRefreshJobError("领域刷新heartbeat线程未能在期限内停止")
    errors: list[str] = []
    stopped = 0
    for path, (db_uuid, runtime_id) in identities:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            errors.append("shutdown_timeout")
            break
        conn = None
        safe_to_forget = False
        try:
            conn = _connect(path, timeout_seconds=remaining)
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                errors.append("shutdown_timeout")
                break
            conn.execute(f"PRAGMA busy_timeout={max(0, int(remaining * 1000))}")
            conn.execute("BEGIN IMMEDIATE")
            identity = domain_refresh_run_repo.read_database_identity(conn, path)
            if identity["db_uuid"] == db_uuid:
                now = time.time()
                changed = domain_refresh_run_repo.stop_runtime_lease(
                    conn, runtime_id=runtime_id, database_path=path, now=now,
                )
                lease = domain_refresh_run_repo.runtime_lease_state(
                    conn, runtime_id=runtime_id, database_path=path, now=time.time(),
                )
                if not changed and lease is not None and lease["live"]:
                    raise DomainRefreshJobError("runtime lease仍有效，停止状态未能持久化")
                stopped += 1
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                errors.append("shutdown_timeout")
                break
            conn.execute(f"PRAGMA busy_timeout={max(0, int(remaining * 1000))}")
            conn.commit()
            safe_to_forget = True
        except Exception as exc:
            if conn is not None:
                try:
                    conn.rollback()
                except sqlite3.Error:
                    logger.exception("domain refresh runtime-stop rollback failed")
            if Path(path).is_file():
                errors.append(type(exc).__name__)
                logger.exception("could not persist this runtime's stopped lease")
            else:
                # A vanished path cannot be reopened by the mode=rw worker.
                safe_to_forget = True
        finally:
            if conn is not None:
                conn.close()
        if safe_to_forget:
            remaining = max(0.0, deadline - time.monotonic())
            if not _RUNTIME_CONDITION.acquire(timeout=remaining):
                errors.append("shutdown_timeout")
                break
            try:
                if _RUNTIME_IDENTITIES.get(path) == (db_uuid, runtime_id):
                    _RUNTIME_IDENTITIES.pop(path, None)
                _RUNTIME_CONDITION.notify_all()
            finally:
                _RUNTIME_CONDITION.release()
    if errors:
        raise DomainRefreshJobError("部分runtime租约停止状态未能持久化: " + ",".join(errors))
    return {"status": "stopped", "paths_stopped": stopped}


def submit_domain_refresh(
    database_path: str | os.PathLike[str] | None = None,
    *,
    timeout_seconds: float | None = DEFAULT_TIMEOUT_SECONDS,
) -> dict[str, Any]:
    """Persist a small request and enqueue it on the existing bounded queue."""
    target = _validated_submit_path(database_path)
    timeout = _validated_timeout(timeout_seconds)
    db_uuid, runtime_id = _register_runtime_path(target)
    run_id = uuid.uuid4().hex
    owner_token = uuid.uuid4().hex
    try:
        conn = _connect(target)
        try:
            conn.execute("BEGIN IMMEDIATE")
            identity = domain_refresh_run_repo.read_database_identity(conn, target)
            if identity["db_uuid"] != db_uuid:
                raise DomainRefreshScopeError("数据库UUID已变化，请显式重新提交")
            now = time.time()
            deadline = now + timeout
            domain_refresh_run_repo.ensure_schema(conn)
            domain_refresh_run_repo.create_run(
                conn,
                run_id=run_id,
                database_path=target,
                db_uuid=db_uuid,
                domain_input_revision=identity["domain_input_revision"],
                runtime_id=runtime_id,
                owner_token=owner_token,
                owner_lease_expires_at=deadline + RUNTIME_LEASE_SECONDS,
                deadline_at=deadline,
                timeout_seconds=timeout,
                now=now,
            )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()

        if _configured_path() != target:
            _finish_unclaimed(
                run_id, target, status="error", error_code="database_scope_changed",
                error="数据库配置已变化，任务未进入本地队列",
            )
            return get_domain_refresh_run(run_id, database_path=target) or {
                "run_id": run_id, "status": "error", "error_code": "database_scope_changed",
            }

        jobs = _jobs_module()
        runner = _identity_runner(
            run_id, target, db_uuid, int(identity["domain_input_revision"]), runtime_id,
        )
        try:
            generic_job_id = jobs.start_job(
                runner,
                title="刷新学习领域",
                timeout_seconds=timeout,
            )
        except Exception as exc:
            finished = _finish_unclaimed(
                run_id, target, status="error", error_code="dispatch_error",
                error="领域刷新任务未能进入本地队列",
            )
            if not finished:
                raise DomainRefreshJobError("领域刷新任务未能进入本地队列") from None
            durable = _read_run(target, run_id)
            if (durable is None or durable["status"] != "error"
                    or durable.get("error_code") != "dispatch_error"):
                raise DomainRefreshJobError("领域刷新任务未能进入本地队列") from None
            raise DomainRefreshDispatchError(
                run_id, _public_snapshot(durable),
            ) from None

        conn = _connect(target)
        try:
            conn.execute("BEGIN IMMEDIATE")
            identity_after_dispatch = domain_refresh_run_repo.read_database_identity(conn, target)
            if identity_after_dispatch["db_uuid"] == db_uuid:
                domain_refresh_run_repo.attach_generic_job(
                    conn, run_id=run_id, database_path=target,
                    generic_job_id=generic_job_id, now=time.time(),
                )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()

        if _configured_path() != target:
            _finish_unclaimed(
                run_id, target, status="error", error_code="database_scope_changed",
                error="数据库配置已变化，任务未执行",
            )
        else:
            _reconcile_visible_job(run_id, target, jobs.get_job(generic_job_id))
        return get_domain_refresh_run(run_id, database_path=target) or {
            "run_id": run_id, "status": "error", "error_code": "run_missing",
        }
    finally:
        _release_submission_reservation(target, db_uuid, runtime_id)


def _identity_runner(
    run_id: str,
    database_path: str,
    db_uuid: str,
    domain_input_revision: int,
    runtime_id: str,
):
    """Create a queue closure containing identity strings only, never a snapshot."""
    def run(job: dict | None) -> dict:
        return _execute_run(
            run_id, database_path, db_uuid, domain_input_revision, runtime_id, job,
        )

    return run


def _domain_result_summary(result: dict[str, Any]) -> dict[str, Any]:
    """Keep terminal rows and the generic memory job bounded to counters."""
    summary: dict[str, Any] = {"status": str(result.get("status") or "updated")}
    for key in (
        "domains_created", "domains_reused", "domains_updated",
        "domains_removed", "concepts_reassigned",
    ):
        value = result.get(key, 0)
        if isinstance(value, bool) or not isinstance(value, int) or value < 0:
            raise ValueError(f"invalid domain refresh summary counter: {key}")
        summary[key] = value
    domains = result.get("generated_domains")
    if not isinstance(domains, list):
        raise ValueError("domain refresh apply result omitted generated domain count")
    summary["domain_count"] = len(domains)
    return summary


def _execute_run(
    run_id: str,
    database_path: str,
    expected_db_uuid: str,
    expected_revision: int,
    runtime_id: str,
    job: dict | None,
) -> dict[str, Any]:
    jobs = _jobs_module()
    owner_token: str | None = None
    try:
        jobs.ensure_job_active(job)
        conn = _connect(database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            before_claim = domain_refresh_run_repo.get_run(
                conn, run_id, database_path,
            )
            if before_claim is None:
                raise domain_refresh_run_repo.DomainRefreshRunNotFound(run_id)
            claimed = domain_refresh_run_repo.claim_run(
                conn, run_id=run_id, database_path=database_path,
                runtime_id=runtime_id, expected_db_uuid=expected_db_uuid,
                expected_revision=expected_revision, now=time.time(),
            )
            if claimed is None:
                after_claim = domain_refresh_run_repo.get_run(
                    conn, run_id, database_path,
                )
                is_new_preclaim_terminal = (
                    before_claim["status"] == "queued"
                    and after_claim is not None
                    and after_claim["status"] in {
                        "cancelled", "timeout", "interrupted",
                    }
                )
                if (not is_new_preclaim_terminal
                        or not _commit_preclaim_terminal(
                            conn, run_id=run_id, database_path=database_path,
                            db_uuid=expected_db_uuid,
                            expected_revision=expected_revision,
                            runtime_id=runtime_id,
                        )):
                    conn.rollback()
            else:
                claimed_owner_token = str(claimed["owner_token"])
                owner_token = claimed_owner_token

                def validate_claim_before_commit() -> None:
                    domain_refresh_run_repo.assert_final_fence(
                        conn,
                        run_id=run_id,
                        database_path=database_path,
                        runtime_id=runtime_id,
                        owner_token=claimed_owner_token,
                        now=time.time(),
                        expected_db_uuid=expected_db_uuid,
                        expected_revision=expected_revision,
                    )

                _commit_worker_transaction(
                    conn, database_path=database_path,
                    db_uuid=expected_db_uuid, runtime_id=runtime_id,
                    validate_before_commit=validate_claim_before_commit,
                )
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()
        if claimed is None:
            return {"run_id": run_id, "status": "not_claimed"}

        from app.services import domain_refresh

        conn = _connect(database_path)
        try:
            conn.execute("BEGIN")
            snapshot = domain_refresh_repo.capture_domain_input(
                conn, database_path=database_path,
            )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()
        if snapshot.db_uuid != claimed["db_uuid"]:
            raise domain_refresh.DomainDatabaseMismatch("数据库UUID已变化，拒绝执行领域刷新")
        if snapshot.domain_input_revision != int(claimed["domain_input_revision"]):
            raise domain_refresh.DomainInputChanged("领域输入版本已变化，请显式重新提交")
        conn = _connect(database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            recorded = domain_refresh_run_repo.record_captured_input(
                conn, run_id=run_id, database_path=database_path,
                runtime_id=runtime_id, owner_token=owner_token,
                input_sha256=snapshot.input_sha256, now=time.time(),
            )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()
        if not recorded:
            raise domain_refresh_run_repo.DomainRefreshRunFenceError("领域刷新执行权在读取后失效")

        jobs.ensure_job_active(job)
        plan = domain_refresh.compute_domain_plan(snapshot)
        jobs.ensure_job_active(job)
        _check_final_fence_readonly(
            run_id, database_path, runtime_id, owner_token, snapshot,
        )

        conn = _connect(database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            domain_refresh_run_repo.assert_final_fence(
                conn,
                run_id=run_id,
                database_path=database_path,
                runtime_id=runtime_id,
                owner_token=owner_token,
                now=time.time(),
                expected_db_uuid=snapshot.db_uuid,
                expected_revision=snapshot.domain_input_revision,
            )
            applied = domain_refresh_repo.apply_domain_plan(conn, snapshot, plan)
            result = _domain_result_summary(applied)
            # The plan apply may take long enough to cross a deadline or lose
            # its runtime lease. Recheck on the same write transaction so a
            # late result rolls back with the domain rows. The commit gate can
            # wait too, so this final fence and single-row completion run after
            # acquiring it, immediately before commit.
            def validate_final_before_commit() -> None:
                # Use one gate-admission time for both the final fence and
                # completion timestamp. SQLite commit may still take time.
                commit_now = time.time()
                domain_refresh_run_repo.assert_final_fence(
                    conn,
                    run_id=run_id,
                    database_path=database_path,
                    runtime_id=runtime_id,
                    owner_token=owner_token,
                    now=commit_now,
                    expected_db_uuid=snapshot.db_uuid,
                    expected_revision=snapshot.domain_input_revision,
                )
                if not domain_refresh_run_repo.complete_run(
                    conn, run_id=run_id, database_path=database_path,
                    runtime_id=runtime_id, owner_token=owner_token,
                    result=result, now=commit_now,
                ):
                    raise domain_refresh_run_repo.DomainRefreshRunFenceError(
                        "领域结果写入后未能以同一事务提交完成状态"
                    )

            _commit_worker_transaction(
                conn, database_path=database_path,
                db_uuid=snapshot.db_uuid, runtime_id=runtime_id,
                validate_before_commit=validate_final_before_commit,
            )
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()
        _release_runtime_if_idle(database_path, expected_db_uuid, runtime_id)
        return {"run_id": run_id, "status": "done", "result": result}
    except Exception as exc:
        _finish_from_worker_error(run_id, database_path, runtime_id, owner_token, exc)
        raise


def _check_final_fence_readonly(
    run_id: str,
    database_path: str,
    runtime_id: str,
    owner_token: str,
    snapshot: Any,
) -> None:
    conn = _connect(database_path)
    try:
        conn.execute("BEGIN")
        domain_refresh_run_repo.assert_final_fence(
            conn,
            run_id=run_id,
            database_path=database_path,
            runtime_id=runtime_id,
            owner_token=owner_token,
            now=time.time(),
            expected_db_uuid=snapshot.db_uuid,
            expected_revision=snapshot.domain_input_revision,
        )
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def _finish_unclaimed(
    run_id: str,
    database_path: str,
    *,
    status: str,
    error_code: str,
    error: str,
) -> bool:
    conn = _connect(database_path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        updated = domain_refresh_run_repo.finish_run(
            conn, run_id=run_id, database_path=database_path,
            status=status, error_code=error_code, error=error, now=time.time(),
            allowed_statuses=("queued",),
        )
        conn.commit()
        return updated
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def _finish_from_worker_error(
    run_id: str,
    database_path: str,
    runtime_id: str,
    owner_token: str | None,
    exc: Exception,
) -> None:
    jobs = _jobs_module()
    if isinstance(exc, DomainRefreshRuntimeStopped):
        # A shutdown-fenced worker leaves the durable row for lease reconciliation.
        return
    if isinstance(exc, jobs.JobCancelled):
        status, code, message = "cancelled", "cancelled", "任务已取消"
    elif isinstance(exc, jobs.JobTimeout):
        status, code, message = "timeout", "timeout", "领域刷新任务已超时"
    elif isinstance(exc, domain_refresh_run_repo.DomainRefreshRuntimeLost):
        # An expired worker cannot declare its own interruption. Reconciliation
        # by a later reader uses the expired runtime lease instead.
        return
    elif isinstance(exc, domain_refresh_repo.DomainDatabaseMismatch):
        status, code, message = "error", "database_mismatch", "领域刷新数据库身份不匹配"
    elif isinstance(exc, domain_refresh_repo.DomainInputChanged):
        status, code, message = "error", "input_changed", "领域输入已变化，请显式重新提交"
    elif isinstance(exc, domain_refresh_run_repo.DomainRefreshInputRevisionMismatch):
        status, code, message = "error", "input_changed", "领域输入已变化，请显式重新提交"
    elif isinstance(exc, domain_refresh_run_repo.DomainRefreshDatabaseIdentityMismatch):
        # The path now names a different DB; do not write the old run's state there.
        return
    elif isinstance(exc, domain_refresh_run_repo.DomainRefreshQueueIdentityMismatch):
        # The closure is stale; leave the durable row untouched for reconciliation.
        return
    elif isinstance(exc, domain_refresh_run_repo.DomainRefreshRunFenceError):
        if "cancel" in str(exc).lower():
            status, code, message = "cancelled", "cancelled", "任务已取消"
        elif "deadline" in str(exc).lower() or "lease expired" in str(exc).lower():
            return
        else:
            status, code, message = "error", "owner_fence", "领域刷新执行权已失效"
    else:
        status, code, message = "error", "refresh_failed", "领域刷新未能完成"
        logger.error(
            "domain refresh worker failed: %s: %s",
            type(exc).__name__, exc,
            exc_info=(type(exc), exc, exc.__traceback__),
        )
    conn = None
    completed_identity: tuple[str, str] | None = None
    try:
        conn = _connect(database_path)
        conn.execute("BEGIN IMMEDIATE")
        identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
        now = time.time()
        row = domain_refresh_run_repo.get_run(conn, run_id, database_path)
        if (row is None or str(row["db_uuid"]) != identity["db_uuid"]
                or str(row["runtime_id"]) != runtime_id):
            conn.rollback()
            return
        # Reconciliation owns every expired durable fence. A delayed worker error
        # must not race a deadline/owner/runtime expiry and persist another state.
        if (float(row["deadline_at"]) <= now
                or float(row["owner_lease_expires_at"]) <= now):
            conn.rollback()
            return
        lease = domain_refresh_run_repo.runtime_lease_state(
            conn, runtime_id=runtime_id, database_path=database_path, now=now,
        )
        if lease is None or not lease["live"]:
            conn.rollback()
            return
        if owner_token is None:
            # A pre-claim cancellation/timeout may finish only the queued row.
            if row["status"] != "queued":
                conn.rollback()
                return
            allowed_statuses = ("queued",)
        else:
            if str(row["owner_token"]) != owner_token or row["status"] != "running":
                conn.rollback()
                return
            allowed_statuses = ("running",)
        updated = domain_refresh_run_repo.finish_run(
            conn,
            run_id=run_id,
            database_path=database_path,
            status=status,
            error_code=code,
            error=message,
            runtime_id=runtime_id,
            owner_token=owner_token,
            now=now,
            allowed_statuses=allowed_statuses,
        )
        conn.commit()
        if updated:
            completed_identity = (str(row["db_uuid"]), runtime_id)
    except Exception:
        if conn is not None:
            try:
                conn.rollback()
            except sqlite3.Error:
                logger.exception("domain refresh failure-state rollback failed")
        logger.exception("could not persist domain refresh failure state")
    finally:
        if conn is not None:
            conn.close()
    if completed_identity is not None:
        _release_runtime_if_idle(database_path, *completed_identity)


def _reconcile_visible_job(run_id: str, database_path: str, job: dict[str, Any] | None) -> None:
    with _RUNTIME_LOCK:
        if _RUNTIME_STOPPED:
            return
    if not job or job.get("status") not in {"done", "error", "cancelled", "timeout"}:
        return
    mapping = {
        "cancelled": ("cancelled", "cancelled", "任务已取消"),
        "timeout": ("timeout", "timeout", "领域刷新任务已超时"),
        "done": ("error", "worker_state_diverged", "队列任务结束但领域刷新状态未提交"),
    }
    if job.get("status") == "error":
        code = str(job.get("error_code") or "worker_error")
        if code == "queue_full":
            mapping["error"] = ("error", "queue_full", "任务队列已满，请稍后重新提交")
        elif code == "database_scope_changed":
            mapping["error"] = ("error", "database_scope_changed", "数据库配置已变化，任务未执行")
        else:
            mapping["error"] = ("error", "worker_error", "队列任务未能执行领域刷新")
    status, code, message = mapping[str(job["status"])]
    conn = _connect(database_path)
    try:
        conn.execute("BEGIN IMMEDIATE")

        def validate_visible_job_before_commit() -> None:
            identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
            row = domain_refresh_run_repo.get_run(conn, run_id, database_path)
            now = time.time()
            if (row is not None and row["db_uuid"] == identity["db_uuid"]
                    and row["status"] in {"queued", "running"}
                    and float(row["deadline_at"]) > now
                    and float(row["owner_lease_expires_at"]) > now
                    and int(row["domain_input_revision"]) == identity["domain_input_revision"]):
                lease = domain_refresh_run_repo.runtime_lease_state(
                    conn, runtime_id=str(row["runtime_id"]),
                    database_path=database_path, now=now,
                )
                if lease is not None and lease["live"]:
                    domain_refresh_run_repo.finish_run(
                        conn, run_id=run_id, database_path=database_path,
                        status=status, error_code=code, error=message,
                        runtime_id=str(row["runtime_id"]), owner_token=str(row["owner_token"]),
                        now=now, allowed_statuses=("queued", "running"),
                    )

        if not _commit_advisory_reconciliation(
            conn, validate_before_commit=validate_visible_job_before_commit,
        ):
            conn.rollback()
            return
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def _read_run(database_path: str, run_id: str) -> dict[str, Any] | None:
    conn = _connect(database_path)
    try:
        conn.execute("BEGIN")
        identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
        row = None
        if _table_exists(conn, "domain_refresh_runs"):
            row = domain_refresh_run_repo.get_run(conn, run_id, database_path)
        # A path may have been replaced by a different initialized database.
        # Its private rows belong to the old UUID and must not be exposed.
        if row is not None and row["db_uuid"] != identity["db_uuid"]:
            row = None
        conn.commit()
        return row
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def _reconcile_persistent_fence(run_id: str, database_path: str) -> None:
    conn = _connect(database_path)
    completed_identity: tuple[str, str] | None = None
    try:
        conn.execute("BEGIN IMMEDIATE")
        identity = domain_refresh_run_repo.read_database_identity(conn, database_path)
        if not _table_exists(conn, "domain_refresh_runs"):
            conn.commit()
            return
        row = domain_refresh_run_repo.get_run(conn, run_id, database_path)
        if (row is None or row["status"] in domain_refresh_run_repo.TERMINAL_RUN_STATUSES
                or row["db_uuid"] != identity["db_uuid"]):
            conn.commit()
            return
        now = time.time()
        if float(row["deadline_at"]) <= now:
            target = ("timeout", "timeout", "领域刷新任务已超时")
        elif int(row["domain_input_revision"]) != int(identity["domain_input_revision"]):
            target = ("error", "input_changed", "领域输入已变化，请显式重新提交")
        elif float(row["owner_lease_expires_at"]) <= now:
            target = ("interrupted", "owner_lease_expired", "执行所有者租约已失效，未自动重放")
        else:
            lease = domain_refresh_run_repo.runtime_lease_state(
                conn, runtime_id=str(row["runtime_id"]),
                database_path=database_path, now=now,
            )
            if lease is None or not lease["live"]:
                target = ("interrupted", "runtime_lease_expired", "执行进程租约已失效，未自动重放")
            else:
                conn.commit()
                return
        if domain_refresh_run_repo.finish_run(
            conn,
            run_id=run_id,
            database_path=database_path,
            status=target[0],
            error_code=target[1],
            error=target[2],
            runtime_id=str(row["runtime_id"]),
            owner_token=str(row["owner_token"]),
            now=now,
            allowed_statuses=("queued", "running"),
        ):
            completed_identity = (str(row["db_uuid"]), str(row["runtime_id"]))
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
    if completed_identity is not None:
        _release_runtime_if_idle(database_path, *completed_identity)


def _reconcile_run(run_id: str, database_path: str) -> None:
    row = _read_run(database_path, run_id)
    if row is None:
        return
    if row["status"] in domain_refresh_run_repo.TERMINAL_RUN_STATUSES:
        _release_runtime_if_idle(database_path, str(row["db_uuid"]), str(row["runtime_id"]))
        return
    generic_id = row.get("generic_job_id")
    if generic_id and domain_refresh_run_repo.canonical_database_path(_configured_path()) == database_path:
        jobs = _jobs_module()
        visible_job = jobs.get_job(str(generic_id))
        if visible_job is not None:
            _reconcile_visible_job(run_id, database_path, visible_job)
    # The generic queue view is advisory. Re-read the durable row after it and
    # always apply deadline, owner, runtime and database revision fencing.
    latest = _read_run(database_path, run_id)
    if latest is None:
        return
    if latest["status"] in domain_refresh_run_repo.TERMINAL_RUN_STATUSES:
        _release_runtime_if_idle(database_path, str(latest["db_uuid"]), str(latest["runtime_id"]))
        return
    _reconcile_persistent_fence(run_id, database_path)


def get_domain_refresh_run(
    run_id: str,
    database_path: str | os.PathLike[str] | None = None,
) -> dict[str, Any] | None:
    target = _validated_owned_path(database_path)
    _reconcile_run(run_id, target)
    row = _read_run(target, run_id)
    if row is not None and row["status"] in domain_refresh_run_repo.TERMINAL_RUN_STATUSES:
        _release_runtime_if_idle(target, str(row["db_uuid"]), str(row["runtime_id"]))
    return _public_snapshot(row) if row is not None else None


def cancel_domain_refresh_run(
    run_id: str,
    database_path: str | os.PathLike[str] | None = None,
) -> dict[str, Any] | None:
    target = _validated_owned_path(database_path)
    _reconcile_run(run_id, target)
    conn = _connect(target)
    was_active = False
    try:
        conn.execute("BEGIN IMMEDIATE")
        identity = domain_refresh_run_repo.read_database_identity(conn, target)
        if not _table_exists(conn, "domain_refresh_runs"):
            row = None
        else:
            current = domain_refresh_run_repo.get_run(conn, run_id, target)
            if current is not None and current["db_uuid"] != identity["db_uuid"]:
                current = None
            was_active = current is not None and current["status"] in {"queued", "running"}
            row = domain_refresh_run_repo.request_cancel(
                conn, run_id=run_id, database_path=target, now=time.time(),
            ) if current is not None else None
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
    if row is None:
        return None
    generic_id = row.get("generic_job_id")
    if was_active and generic_id and _configured_path() == target:
        jobs = _jobs_module()
        # The persisted cancel flag is authoritative; this public queue call is
        # only a cooperative wake-up for a job still visible on this DB path.
        jobs.cancel_job(str(generic_id))
    return get_domain_refresh_run(run_id, database_path=target)


def _public_snapshot(row: dict[str, Any]) -> dict[str, Any]:
    result = row.get("result")
    if result is None and row.get("result_json"):
        import json

        result = json.loads(str(row["result_json"]))
    return {
        "run_id": str(row["run_id"]),
        "status": str(row["status"]),
        "db_uuid": str(row["db_uuid"]),
        "domain_input_revision": int(row["domain_input_revision"]),
        "created_at": float(row["created_at"]),
        "started_at": row.get("started_at"),
        "finished_at": row.get("finished_at"),
        "cancel_requested": bool(row.get("cancel_requested")),
        "error_code": row.get("error_code"),
        "error": row.get("error"),
        "result": result,
    }
