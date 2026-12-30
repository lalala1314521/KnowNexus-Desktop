"""SQLite persistence for versioned, resumable generation task metadata.

Runtime callables, locks and provider clients stay in ``jobs.py``.  This module
stores only validated JSON payloads and public task state.
"""

from __future__ import annotations

import json
import sqlite3
import time
from typing import Any

from app.config import config
from app.memory.database import get_connection
from app.memory.generation_runtime import confirmed_exit

PAYLOAD_RETENTION_SECONDS = 24 * 60 * 60
TERMINAL_RETENTION_SECONDS = 7 * 24 * 60 * 60
DEFAULT_LEASE_GRACE_SECONDS = 60
COMMIT_LEASE_SECONDS = 15 * 60

_PUBLIC_FIELDS = (
    "job_id",
    "kind",
    "payload_version",
    "title",
    "status",
    "stage",
    "progress",
    "result_json",
    "error",
    "error_code",
    "trace_json",
    "metrics_json",
    "total_tokens",
    "elapsed_ms",
    "timeout_seconds",
    "attempt",
    "retry_of",
    "retryable",
    "cancel_requested",
    "commit_started",
    "save_completed",
    "persisted_graph_id",
    "runtime_id",
    "lease_expires_at",
    "created_at",
    "started_at",
    "finished_at",
    "updated_at",
    "payload_expires_at",
    "terminal_expires_at",
    "deadline_at",
)


def database_path() -> str:
    """Return the configured DB identity used to isolate process-local caches."""

    return str(config.DATABASE_PATH)


def _connect(path: str | None = None) -> sqlite3.Connection:
    return get_connection(path or config.DATABASE_PATH)


def _json_dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def _json_loads(value: str | None, fallback: Any) -> Any:
    if not value:
        return fallback
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return fallback


def _row_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    return {key: row[key] for key in _PUBLIC_FIELDS}


def _finish_expired(
    conn: sqlite3.Connection,
    row: sqlite3.Row,
    now: float,
    runtime_id: str,
) -> bool:
    """Resolve a timed-out or abandoned attempt under the caller's write lock."""

    status = str(row["status"])
    if status not in {"queued", "running"}:
        return False
    expired_queue_deadline = (
        status == "queued"
        and row["deadline_at"] is not None
        and float(row["deadline_at"]) <= now
    )
    expired_lease = (
        status == "running"
        and row["lease_expires_at"] is not None
        and float(row["lease_expires_at"]) <= now
    )
    if not expired_queue_deadline and not expired_lease:
        owner = str(row["runtime_id"] or "")
        if owner == runtime_id or not confirmed_exit(owner):
            return False

    mapped = conn.execute(
        "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
        (row["job_id"],),
    ).fetchone()
    graph_id = str(mapped["graph_id"]) if mapped else None
    core_fact = conn.execute(
        "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
        (row["job_id"],),
    ).fetchone()
    core_saved = bool(
        row["save_completed"]
        and core_fact is not None
        and graph_id
        and graph_id == str(row["persisted_graph_id"] or "")
    )
    if expired_queue_deadline:
        next_status, error_code, error, retryable = (
            "timeout",
            "timeout",
            "任务在排队等待期间超过允许处理时间，系统不会自动重排",
            1,
        )
    elif bool(row["cancel_requested"]) and (not bool(row["commit_started"]) or core_saved):
        next_status, error_code, error, retryable = (
            "cancelled",
            "cancelled",
            "任务已由用户取消，进程重启后不会自动继续",
            1,
        )
    elif graph_id and not core_saved:
        next_status, error_code, error, retryable = (
            "error",
            "core_facts_unverified",
            "已有图谱映射，但完整核心保存事实尚未确认；为避免重复生成，请先人工核对。",
            0,
        )
    elif bool(row["commit_started"]) and not graph_id:
        next_status, error_code, error, retryable = (
            "error",
            "commit_uncertain",
            "保存阶段中断，当前无法确认脉络是否已写入；为避免重复建图，此任务不可重试，请先核对保存结果。",
            0,
        )
    elif core_saved:
        next_status, error_code, error, retryable = (
            "interrupted",
            "interrupted",
            "核心图谱已保存，后处理进程中断，请核验后继续。",
            0,
        )
    else:
        next_status, error_code, error, retryable = (
            "interrupted",
            "interrupted",
            "任务进程已中断；系统不会自动重放，可在保存阶段开始前显式重试。",
            1,
        )

    result = None
    stage = {"timeout": "已超时", "cancelled": "已取消"}.get(next_status, "进程中断")
    if graph_id:
        result = _json_dumps(
            {
                "id": graph_id,
                "retryable": False,
                "complete": False,
                "core_saved": core_saved,
                "resumable": core_saved,
                "warnings": ["检测到已关联的脉络；后处理状态需核验，续跑时不会重新建图"],
            }
        )
        stage = "已保存，待继续" if core_saved else "核心保存事实待核对"
        retryable = 0
    elif error_code == "commit_uncertain":
        stage = "保存状态待核对"
    changed = conn.execute(
        """UPDATE generation_jobs
           SET status = ?, stage = ?, result_json = COALESCE(?, result_json),
               error = ?, error_code = ?, retryable = ?, owner_token = NULL,
               lease_expires_at = NULL, finished_at = ?, updated_at = ?,
               terminal_expires_at = ?
           WHERE job_id = ? AND status IN ('queued', 'running')""",
        (
            next_status,
            stage,
            result,
            error,
            error_code,
            retryable,
            now,
            now,
            now + TERMINAL_RETENTION_SECONDS,
            row["job_id"],
        ),
    ).rowcount
    return changed == 1


def recover_interrupted_jobs(*, runtime_id: str, path: str | None = None) -> int:
    """Reconcile active jobs at startup without loading payloads or scheduling work."""
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        now = time.time()
        rows = conn.execute(
            """SELECT job_id, status, runtime_id, deadline_at, lease_expires_at,
                      commit_started, save_completed, persisted_graph_id, cancel_requested
               FROM generation_jobs WHERE status IN ('queued', 'running')"""
        ).fetchall()
        recovered = sum(_finish_expired(conn, row, now, runtime_id) for row in rows)
        conn.commit()
        return recovered
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _cleanup_expired(conn: sqlite3.Connection, now: float) -> None:
    # Payloads are retained long enough for an explicit retry, then redacted only
    # from non-running records. Results remain available for the full terminal TTL.
    conn.execute(
        """UPDATE generation_jobs SET payload_json = '{}', updated_at = ?,
                  title = CASE WHEN kind = 'graph_generation' THEN '' ELSE title END
           WHERE status NOT IN ('queued', 'running')
             AND payload_expires_at <= ? AND payload_json <> '{}'""",
        (now, now),
    )
    conn.execute(
        """DELETE FROM generation_jobs
           WHERE status NOT IN ('queued', 'running')
             AND terminal_expires_at IS NOT NULL AND terminal_expires_at <= ?""",
        (now,),
    )


def redact_source_jobs(
    conn: sqlite3.Connection, *, source_id: str | None, version_ids: list[str], graph_ids: list[str],
) -> None:
    """Remove request copies and fence live workers inside the caller's purge transaction.

    Retries clone the request. Walk both directions because an inline request
    may only acquire a graph identity on a later successful attempt. UNION
    terminates even for a malformed legacy cycle. Never match by body or title.
    """
    versions = [value for value in version_ids if value]
    graphs = [value for value in graph_ids if value]
    if not source_id and not versions and not graphs:
        return
    matches = conn.execute(
        """WITH RECURSIVE
             graphs(id) AS (SELECT value FROM json_each(:graphs)),
             related(job_id) AS (
                SELECT job_id FROM generation_jobs
                 WHERE kind = 'graph_generation' AND (
                    persisted_graph_id IN (SELECT id FROM graphs)
                    OR job_id IN (SELECT job_id FROM generation_job_graphs
                                   WHERE graph_id IN (SELECT id FROM graphs))
                    OR CASE WHEN json_valid(payload_json) THEN
                       json_extract(payload_json, '$.source_id') = :source
                       OR json_extract(payload_json, '$.source_version_id') IN (SELECT value FROM json_each(:versions))
                    END
                 )
                UNION
                SELECT j.job_id FROM generation_jobs j JOIN related r ON j.retry_of = r.job_id
                 WHERE j.kind = 'graph_generation'
                UNION
                SELECT p.job_id FROM related r JOIN generation_jobs j ON j.job_id = r.job_id
                  JOIN generation_jobs p ON p.job_id = j.retry_of WHERE p.kind = 'graph_generation'
             )
           SELECT job_id, status, commit_started, persisted_graph_id
           FROM generation_jobs WHERE job_id IN (SELECT job_id FROM related)""",
        {"source": source_id or None, "versions": _json_dumps(versions), "graphs": _json_dumps(graphs)},
    ).fetchall()
    now = time.time()
    for job_id, status, committing, graph_id in matches:
        if status in {"queued", "running"}:
            # Clearing the lease and owner in the same transaction prevents a
            # worker holding the old payload in memory from saving it again.
            uncertain = committing and not graph_id
            conn.execute(
                """UPDATE generation_jobs SET status = ?, stage = ?, error_code = ?, error = ?,
                       owner_token = NULL, lease_expires_at = NULL, finished_at = ?, terminal_expires_at = ?
                   WHERE job_id = ?""",
                (
                    "error" if uncertain else "cancelled",
                    "保存状态待核对" if uncertain else "来源已删除",
                    "commit_uncertain" if uncertain else "source_deleted",
                    "来源已删除，保存状态需人工核对" if uncertain else "来源已删除，任务已停止",
                    now, now + TERMINAL_RETENTION_SECONDS, job_id,
                ),
            )
        conn.execute(
            """UPDATE generation_jobs SET payload_json = '{}', title = '', retryable = 0,
                   updated_at = ? WHERE job_id = ?""",
            (now, job_id),
        )


def _source_unavailable(conn: sqlite3.Connection, kind: str, payload: Any) -> bool:
    """Check explicit references under the same writer lock as queue admission."""
    if kind != "graph_generation" or not isinstance(payload, dict):
        return False
    source_id, version_id = payload.get("source_id"), payload.get("source_version_id")
    if not source_id and not version_id:
        return False
    if any(item and not isinstance(item, str) for item in (source_id, version_id)):
        return True
    if version_id:
        return conn.execute(
            """SELECT 1 FROM source_versions v JOIN source_documents d ON d.id = v.source_id
               WHERE v.id = ? AND d.deleted_at IS NULL AND (? IS NULL OR d.id = ?)""",
            (version_id, source_id or None, source_id),
        ).fetchone() is None
    return conn.execute(
        "SELECT 1 FROM source_documents WHERE id = ? AND deleted_at IS NULL", (source_id,),
    ).fetchone() is None


def create_job(
    *,
    job_id: str,
    kind: str,
    payload_version: int,
    payload: dict[str, Any],
    title: str,
    timeout_seconds: float | None,
    attempt: int,
    retry_of: str | None,
    runtime_id: str,
    path: str | None = None,
) -> dict[str, Any]:
    now = time.time()
    deadline = now + float(timeout_seconds) if timeout_seconds else None
    payload_json = _json_dumps(payload)
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        if _source_unavailable(conn, kind, payload):
            raise ValueError("资料或版本已删除或不匹配，无法加入生成队列")
        _cleanup_expired(conn, now)
        conn.execute(
            """INSERT INTO generation_jobs (
                   job_id, kind, payload_version, payload_json, title, status,
                   stage, progress, timeout_seconds, attempt, retry_of, retryable,
                   runtime_id, created_at, updated_at, payload_expires_at, deadline_at
               ) VALUES (?, ?, ?, ?, ?, 'queued', '排队中', 0, ?, ?, ?, 1, ?, ?, ?, ?, ?)""",
            (
                job_id,
                kind,
                int(payload_version),
                payload_json,
                title,
                timeout_seconds,
                int(attempt),
                retry_of,
                runtime_id,
                now,
                now,
                now + PAYLOAD_RETENTION_SECONDS,
                deadline,
            ),
        )
        conn.execute(
            """INSERT INTO generation_job_attempts
               (job_id, attempt, mode, request_id, phase_plan_json, metrics_json, created_at)
               VALUES (?, ?, 'generate', NULL, '[]', '{}', ?)""",
            (job_id, int(attempt), now),
        )
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        conn.commit()
        return _row_dict(row) or {}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def mark_queue_full(job_id: str, *, path: str | None = None) -> None:
    now = time.time()
    conn = _connect(path)
    try:
        conn.execute(
            """UPDATE generation_jobs
               SET status = 'error', stage = '队列已满', error_code = 'queue_full',
                   error = '任务队列已满，请稍后重新提交或重试', retryable = 1,
                   finished_at = ?, updated_at = ?, terminal_expires_at = ?
               WHERE job_id = ? AND status = 'queued'""",
            (now, now, now + TERMINAL_RETENTION_SECONDS, job_id),
        )
        conn.commit()
    finally:
        conn.close()


def create_post_save_attempt(
    job_id: str,
    *,
    expected_graph_id: str,
    request_id: str,
    runtime_id: str,
    path: str | None = None,
) -> tuple[int | None, bool, str | None, str | None]:
    """CAS a verified saved core into one explicit, idempotent post-save attempt."""

    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        if row is None:
            conn.rollback()
            return None, False, "任务不存在或已超过保留期限", "job_not_found"

        if str(row["kind"]) != "graph_generation":
            conn.rollback()
            return None, False, "只有图谱生成任务可以续跑后处理", "resume_kind_invalid"
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        mapped_graph_id = str(mapping["graph_id"]) if mapping else ""
        if (
            not mapped_graph_id
            or mapped_graph_id != str(expected_graph_id)
            or mapped_graph_id != str(row["persisted_graph_id"] or "")
        ):
            conn.rollback()
            return None, False, "请求图谱身份与任务的不可变保存映射不一致", "graph_identity_mismatch"

        def verified_plan():
            from app.memory.repos import generation_phase_repo

            verified_value = generation_phase_repo.verify_core_manifest(job_id, conn=conn)
            manifest_value = verified_value["manifest"]
            if str(manifest_value.get("root_graph_id") or "") != mapped_graph_id:
                raise ValueError("core manifest root differs from immutable graph mapping")
            return generation_phase_repo.build_post_plan(manifest_value)

        status = str(row["status"])
        if status in {"queued", "running"}:
            _finish_expired(conn, row, now, runtime_id)
            row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
            status = str(row["status"])

        prior_request = conn.execute(
            """SELECT attempt, mode FROM generation_job_attempts
               WHERE job_id = ? AND request_id = ?""",
            (job_id, request_id),
        ).fetchone()
        if prior_request is not None and not (
            int(prior_request["attempt"]) == int(row["attempt"])
            and str(prior_request["mode"]) == "post_save"
            and status in {"queued", "running"}
        ):
            conn.rollback()
            return None, False, "此request_id已使用，不能再次调度", "request_id_reused"

        if prior_request is not None:
            prior_attempt = int(prior_request["attempt"])
            try:
                verified_plan()
            except Exception:
                conn.rollback()
                return None, False, "核心保存事实缺失或不一致，不能安全续跑", "core_facts_unverified"
            if prior_attempt == int(row["attempt"]) and status in {"queued", "running"}:
                conn.commit()
                return prior_attempt, False, None, None

        if status in {"queued", "running"}:
            current_attempt = conn.execute(
                """SELECT mode FROM generation_job_attempts
                   WHERE job_id = ? AND attempt = ?""",
                (job_id, int(row["attempt"])),
            ).fetchone()
            if current_attempt and str(current_attempt["mode"]) == "post_save":
                try:
                    verified_plan()
                except Exception:
                    conn.rollback()
                    return None, False, "核心保存事实缺失或不一致，不能安全续跑", "core_facts_unverified"
                conn.commit()
                return int(row["attempt"]), False, None, None
            conn.rollback()
            return None, False, "当前任务仍有活动执行权，不能并发续跑", "active_attempt"
        if status not in {"error", "cancelled", "timeout", "interrupted", "done"}:
            conn.rollback()
            return None, False, "当前任务状态不支持续跑", "resume_state_invalid"

        try:
            phase_plan = verified_plan()
        except Exception:
            conn.rollback()
            return None, False, "核心保存事实缺失、不完整或与当前图谱不一致，不能安全续跑", "core_facts_unverified"

        phase_needs_review = False
        all_phases_done = bool(phase_plan)
        for item in phase_plan:
            rows = conn.execute(
                """SELECT status FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = ? AND version = ?""",
                (job_id, item["graph_id"], item["phase_key"], int(item["version"])),
            ).fetchall()
            if not rows:
                all_phases_done = False
                continue
            if len(rows) != 1:
                phase_needs_review = True
                all_phases_done = False
                continue
            statuses = {str(phase_row["status"]) for phase_row in rows}
            if "needs_review" in statuses:
                phase_needs_review = True
            if "done" not in statuses:
                all_phases_done = False
        if phase_needs_review:
            conn.rollback()
            return None, False, "后处理阶段需要人工核对，不能自动续跑", "phase_needs_review"
        if all_phases_done:
            conn.rollback()
            return None, False, "所有后处理阶段均已完成，无需续跑", "already_complete"

        attempt = int(row["attempt"]) + 1
        metrics_json = str(row["metrics_json"] or "{}")
        timeout = float(row["timeout_seconds"] or 300.0)
        conn.execute(
            """INSERT INTO generation_job_attempts
               (job_id, attempt, mode, request_id, phase_plan_json, metrics_json, created_at)
               VALUES (?, ?, 'post_save', ?, ?, ?, ?)""",
            (job_id, attempt, request_id, _json_dumps(phase_plan), metrics_json, now),
        )
        changed = conn.execute(
            """UPDATE generation_jobs
               SET attempt = ?, status = 'queued', stage = '后处理排队中',
                   progress = MAX(progress, 90), error = NULL, error_code = NULL,
                   retryable = 0, cancel_requested = 0, commit_started = 1,
                   save_completed = 1, owner_token = NULL, runtime_id = ?,
                   lease_expires_at = NULL, started_at = NULL, finished_at = NULL,
                   updated_at = ?, deadline_at = ?, terminal_expires_at = NULL
               WHERE job_id = ? AND attempt = ? AND status = ?""",
            (
                attempt, runtime_id, now, now + timeout, job_id,
                int(row["attempt"]), status,
            ),
        ).rowcount
        if changed != 1:
            conn.rollback()
            return None, False, "任务状态在续跑事务中发生变化，请重新读取", "resume_race"
        conn.commit()
        return attempt, True, None, None
    except sqlite3.IntegrityError:
        conn.rollback()
        prior = conn.execute(
            """SELECT attempt FROM generation_job_attempts
               WHERE job_id = ? AND request_id = ?""",
            (job_id, request_id),
        ).fetchone()
        if prior is not None:
            return None, False, "此request_id已使用，不能再次调度", "request_id_reused"
        return None, False, "任务续跑状态发生冲突，请重新读取", "resume_race"
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def mark_post_save_queue_full(
    job_id: str,
    *,
    attempt: int,
    request_id: str,
    path: str | None = None,
) -> bool:
    """Retain the verified core identity when a post-save attempt cannot queue."""

    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            """SELECT g.graph_id, j.persisted_graph_id, j.save_completed,
                      f.job_id AS core_fact_job_id
               FROM generation_jobs j
               JOIN generation_job_graphs g ON g.job_id = j.job_id
               JOIN generation_job_attempts a ON a.job_id = j.job_id
                    AND a.attempt = j.attempt
               LEFT JOIN generation_job_core_facts f ON f.job_id = j.job_id
               WHERE j.job_id = ? AND j.attempt = ? AND j.status = 'queued'
                 AND a.mode = 'post_save' AND a.request_id = ?""",
            (job_id, int(attempt), request_id),
        ).fetchone()
        if row is None:
            conn.rollback()
            return False
        graph_id = str(row["graph_id"])
        core_saved = bool(
            row["save_completed"]
            and row["core_fact_job_id"] is not None
            and graph_id == str(row["persisted_graph_id"] or "")
        )
        result = {
            "id": graph_id,
            "complete": False,
            "core_saved": core_saved,
            "resumable": core_saved,
            "retryable": False,
            "warnings": ["后处理任务队列已满；已保存图谱保留，可使用新的request_id显式续跑"],
        }
        changed = conn.execute(
            """UPDATE generation_jobs SET status = 'error', stage = '队列已满',
                   result_json = ?, error_code = 'queue_full',
                   error = '任务队列已满；已保存图谱保留，可稍后显式续跑',
                   retryable = 0, owner_token = NULL, lease_expires_at = NULL,
                   finished_at = ?, updated_at = ?, terminal_expires_at = ?
               WHERE job_id = ? AND attempt = ? AND status = 'queued'""",
            (
                _json_dumps(result), now, now, now + TERMINAL_RETENTION_SECONDS,
                job_id, int(attempt),
            ),
        ).rowcount
        conn.commit()
        return changed == 1
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def claim_job(
    job_id: str,
    *,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    path: str | None = None,
) -> dict[str, Any] | None:
    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        if row is None or row["status"] != "queued" or int(row["attempt"]) != int(attempt):
            conn.rollback()
            return None
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job_id,)
        ).fetchone()
        fact = conn.execute(
            "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (job_id,)
        ).fetchone()
        mapped_graph_id = str(mapping["graph_id"]) if mapping else None
        core_saved = bool(
            row["save_completed"]
            and fact is not None
            and mapped_graph_id
            and mapped_graph_id == str(row["persisted_graph_id"] or "")
        )
        terminal_result = None
        if mapped_graph_id:
            terminal_result = _json_dumps({
                "id": mapped_graph_id,
                "complete": False,
                "core_saved": core_saved,
                "resumable": core_saved,
                "retryable": False,
                "warnings": ["核心图谱已保留；队列中的后处理未执行，可在安全校验后显式续跑"]
                if core_saved else ["已有图谱映射，但完整核心保存事实尚未确认，需人工核对"],
            })
        if bool(row["cancel_requested"]):
            conn.execute(
                """UPDATE generation_jobs SET status = 'cancelled', stage = '已取消',
                       result_json = COALESCE(?, result_json),
                       error = '任务已由用户取消', error_code = 'cancelled', retryable = ?,
                       finished_at = ?, updated_at = ?, terminal_expires_at = ?
                   WHERE job_id = ? AND status = 'queued'""",
                (terminal_result, 0 if mapped_graph_id else 1, now, now, now + TERMINAL_RETENTION_SECONDS, job_id),
            )
            conn.commit()
            return None
        deadline = row["deadline_at"]
        if deadline is not None and float(deadline) <= now:
            conn.execute(
                """UPDATE generation_jobs SET status = 'timeout', stage = '已超时',
                       result_json = COALESCE(?, result_json),
                       error = '任务在队列中超过允许处理时间', error_code = 'timeout',
                       retryable = ?, finished_at = ?, updated_at = ?, terminal_expires_at = ?
                   WHERE job_id = ? AND status = 'queued'""",
                (terminal_result, 0 if mapped_graph_id else 1, now, now, now + TERMINAL_RETENTION_SECONDS, job_id),
            )
            conn.commit()
            return None
        payload = _json_loads(row["payload_json"], {})
        if not row["commit_started"] and _source_unavailable(conn, row["kind"], payload):
            conn.execute(
                """UPDATE generation_jobs SET status = 'error', stage = '来源不可用',
                       error = '资料或版本已不可用，请恢复资料后重试', error_code = 'source_unavailable',
                       finished_at = ?, updated_at = ?, terminal_expires_at = ?
                   WHERE job_id = ? AND status = 'queued'""",
                (now, now, now + TERMINAL_RETENTION_SECONDS, job_id),
            )
            conn.commit()
            return None
        lease_seconds = max(float(row["timeout_seconds"] or 300.0), 30.0) + DEFAULT_LEASE_GRACE_SECONDS
        # The queue deadline was checked above. A claimed graph gets a full
        # inactivity interval, including when resuming an existing graph.
        if row["kind"] == "graph_generation" and row["timeout_seconds"]:
            deadline = now + float(row["timeout_seconds"])
        changed = conn.execute(
            """UPDATE generation_jobs SET status = 'running', stage = '处理中',
                   progress = MAX(progress, 5), owner_token = ?, runtime_id = ?,
                   started_at = COALESCE(started_at, ?), lease_expires_at = ?, updated_at = ?, deadline_at = ?
               WHERE job_id = ? AND status = 'queued' AND attempt = ? AND cancel_requested = 0""",
            (owner_token, runtime_id, now, now + lease_seconds, now, deadline, job_id, int(attempt)),
        ).rowcount
        if changed != 1:
            conn.rollback()
            return None
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        result = _row_dict(row) or {}
        attempt_row = conn.execute(
            """SELECT mode, request_id, phase_plan_json, metrics_json
               FROM generation_job_attempts WHERE job_id = ? AND attempt = ?""",
            (job_id, int(attempt)),
        ).fetchone()
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        core_fact = conn.execute(
            "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        mapping_graph_id = str(mapping["graph_id"]) if mapping else None
        result["payload"] = payload
        result["owner_token"] = owner_token
        result["attempt_mode"] = str(attempt_row["mode"]) if attempt_row else "generate"
        result["request_id"] = str(attempt_row["request_id"]) if attempt_row and attempt_row["request_id"] else None
        result["phase_plan"] = _json_loads(attempt_row["phase_plan_json"], []) if attempt_row else []
        result["metrics"] = _json_loads(
            attempt_row["metrics_json"] if attempt_row else row["metrics_json"],
            {},
        )
        result["mapping_graph_id"] = mapping_graph_id
        result["core_saved"] = bool(
            row["save_completed"]
            and core_fact is not None
            and mapping_graph_id
            and mapping_graph_id == str(row["persisted_graph_id"] or "")
        )
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_job(job_id: str, *, runtime_id: str, path: str | None = None) -> dict[str, Any] | None:
    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        if row is None:
            conn.rollback()
            return None
        _finish_expired(conn, row, now, runtime_id)
        current = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        attempt_row = conn.execute(
            """SELECT mode, request_id FROM generation_job_attempts
               WHERE job_id = ? AND attempt = ?""",
            (job_id, int(current["attempt"])),
        ).fetchone()
        core_row = conn.execute(
            "SELECT manifest_json FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        manifest = _json_loads(core_row["manifest_json"], {}) if core_row else None
        mapping = conn.execute(
            """SELECT m.graph_id, g.source_detached_at FROM generation_job_graphs m
               JOIN knowledge_graphs g ON g.id = m.graph_id WHERE m.job_id = ?""",
            (job_id,),
        ).fetchone()
        mapped_graph_id = str(mapping["graph_id"]) if mapping else None
        conn.commit()
        result = _row_dict(current)
        if result is None:
            return None
        result["id"] = result.pop("job_id")
        result["result"] = _json_loads(result.pop("result_json"), None)
        result["trace"] = _json_loads(result.pop("trace_json"), [])
        result["retryable"] = bool(result["retryable"])
        result["cancel_requested"] = bool(result["cancel_requested"])
        result["commit_started"] = bool(result["commit_started"])
        row_save_completed = bool(result["save_completed"])
        stored_graph_id = str(result.get("persisted_graph_id") or "")
        result["metrics"] = _json_loads(result.pop("metrics_json", None), {})
        result["attempt_mode"] = str(attempt_row["mode"]) if attempt_row else "generate"
        result["request_id"] = str(attempt_row["request_id"]) if attempt_row and attempt_row["request_id"] else None
        result["persisted_graph_id"] = mapped_graph_id
        result["core_saved"] = bool(
            row_save_completed
            and core_row is not None
            and mapped_graph_id
            and mapped_graph_id == stored_graph_id
        )
        result["save_completed"] = result["core_saved"]
        result["cancellation_blocked"] = bool(
            result["commit_started"] and not result["core_saved"]
        )
        result["phases"] = []
        phase_status_unavailable = False
        plan = None
        try:
            from app.memory.repos import generation_phase_repo

            phase_records = generation_phase_repo.list_phases(job_id, str(path or config.DATABASE_PATH))
            result["phases"] = [
                {
                    field: phase[field]
                    for field in (
                        "graph_id", "phase_key", "version", "input_sha256", "status",
                        "attempt", "started_at", "completed_at", "duration_seconds", "updated_at",
                    )
                }
                for phase in phase_records
            ]
            if isinstance(manifest, dict):
                plan = generation_phase_repo.build_post_plan(manifest)
        except Exception:
            phase_status_unavailable = True
        if phase_status_unavailable:
            result["phase_status_unavailable"] = True
        planned_done = False
        phase_needs_review = False
        if plan:
            plan_statuses = []
            for item in plan:
                matching = [
                    phase for phase in result["phases"]
                    if phase["graph_id"] == item["graph_id"]
                    and phase["phase_key"] == item["phase_key"]
                    and phase["version"] == item["version"]
                ]
                if not matching:
                    plan_statuses.append("missing")
                else:
                    if len(matching) != 1:
                        phase_needs_review = True
                    status_value = (
                        "needs_review"
                        if any(phase["status"] == "needs_review" for phase in matching)
                        else "done"
                        if all(phase["status"] == "done" for phase in matching)
                        else next(
                            phase["status"] for phase in matching if phase["status"] != "done"
                        )
                    )
                    plan_statuses.append(status_value)
                    phase_needs_review = phase_needs_review or status_value == "needs_review"
            planned_done = bool(plan_statuses) and all(state == "done" for state in plan_statuses)
        result["resumable"] = bool(
            result["core_saved"]
            and mapping["source_detached_at"] is None
            and not phase_status_unavailable
            and plan is not None
            and not phase_needs_review
            and not planned_done
            and result["status"] in {"error", "cancelled", "timeout", "interrupted", "done"}
            and (
                result["status"] != "done"
                or (isinstance(result.get("result"), dict) and result["result"].get("complete") is False)
            )
        )
        if mapping and mapping["source_detached_at"] is not None and isinstance(result["result"], dict):
            result["result"].update(resumable=False, retryable=False)
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def update_progress(
    job_id: str,
    *,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    fields: dict[str, Any],
    lease_seconds: float,
    path: str | None = None,
) -> bool:
    allowed = {"stage", "progress", "trace", "total_tokens", "elapsed_ms", "metrics"}
    update: dict[str, Any] = {}
    for key, value in fields.items():
        if key not in allowed:
            continue
        if key == "trace":
            update["trace_json"] = _json_dumps(value)
        elif key == "metrics":
            update["metrics_json"] = _json_dumps(value)
        else:
            update[key] = value
    if not update:
        return True
    update["updated_at"] = time.time()
    now = update["updated_at"]
    lease_until = now + max(lease_seconds, DEFAULT_LEASE_GRACE_SECONDS)
    assignments = ", ".join(f"{column} = ?" for column in update)
    assignments += (
        ", lease_expires_at = CASE WHEN commit_started = 1 "
        "THEN MAX(COALESCE(lease_expires_at, 0), ?) "
        "ELSE MAX(COALESCE(lease_expires_at, 0), ?) END"
    )
    conn = _connect(path)
    try:
        cur = conn.execute(
            f"UPDATE generation_jobs SET {assignments} WHERE job_id = ? AND status = 'running' AND attempt = ? AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?",
            (*update.values(), now + COMMIT_LEASE_SECONDS, lease_until, job_id, int(attempt), owner_token, runtime_id, now),
        )
        if cur.rowcount == 1 and "metrics_json" in update:
            conn.execute(
                """UPDATE generation_job_attempts SET metrics_json = ?
                   WHERE job_id = ? AND attempt = ?""",
                (update["metrics_json"], job_id, int(attempt)),
            )
        conn.commit()
        return cur.rowcount == 1
    finally:
        conn.close()


def control_state(
    job_id: str,
    *,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    completed_step: bool = False,
    path: str | None = None,
) -> dict[str, Any] | None:
    """Read cross-process cancellation/fencing controls and renew the lease."""

    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            """SELECT * FROM generation_jobs
               WHERE job_id = ? AND status = 'running' AND attempt = ?
                 AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?""",
            (job_id, int(attempt), owner_token, runtime_id, now),
        ).fetchone()
        if row is None:
            conn.rollback()
            return None
        lease_seconds = (
            COMMIT_LEASE_SECONDS
            if bool(row["commit_started"])
            else max(float(row["timeout_seconds"] or 300.0), 30.0) + DEFAULT_LEASE_GRACE_SECONDS
        )
        # Reading controls renews ownership, never the work deadline. Only
        # completed work by this attempt can extend a still-live interval.
        deadline = row["deadline_at"]
        if (completed_step and row["kind"] == "graph_generation"
                and not row["cancel_requested"] and row["timeout_seconds"]
                and deadline is not None and now < deadline):
            deadline = max(deadline, now + float(row["timeout_seconds"]))
        conn.execute(
            """UPDATE generation_jobs SET lease_expires_at = MAX(COALESCE(lease_expires_at, 0), ?),
                   updated_at = ?, deadline_at = ? WHERE job_id = ? AND attempt = ? AND owner_token = ?""",
            (now + lease_seconds, now, deadline, job_id, int(attempt), owner_token),
        )
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        core_fact = conn.execute(
            "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        mapped_graph_id = str(mapping["graph_id"]) if mapping else ""
        core_saved = bool(
            row["save_completed"]
            and core_fact is not None
            and mapped_graph_id
            and mapped_graph_id == str(row["persisted_graph_id"] or "")
        )
        result = {
            "status": str(row["status"]),
            "cancel_requested": bool(row["cancel_requested"]),
            "commit_started": bool(row["commit_started"]),
            "core_saved": core_saved,
            "deadline_at": deadline,
        }
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def request_cancel(job_id: str, *, runtime_id: str, path: str | None = None) -> dict[str, Any] | None:
    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        if row is None:
            conn.rollback()
            return None
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        graph_id = str(mapping["graph_id"]) if mapping else None
        core_fact = conn.execute(
            "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        core_saved = bool(
            row["save_completed"]
            and core_fact is not None
            and graph_id
            and graph_id == str(row["persisted_graph_id"] or "")
        )
        cancellation_allowed = not bool(row["commit_started"]) or core_saved
        if row["status"] == "queued" and cancellation_allowed:
            result_json = None
            if graph_id and core_saved:
                result_json = _json_dumps(
                    {
                        "id": graph_id,
                        "complete": False,
                        "core_saved": True,
                        "resumable": True,
                        "retryable": False,
                        "warnings": ["核心图谱已保存；后处理已取消，可使用新的request_id显式续跑"],
                    }
                )
            conn.execute(
                """UPDATE generation_jobs SET status = 'cancelled', stage = '已取消',
                       error = '任务已由用户取消', error_code = 'cancelled', cancel_requested = 1,
                       result_json = COALESCE(?, result_json), retryable = ?, finished_at = ?,
                       updated_at = ?, terminal_expires_at = ?
                   WHERE job_id = ? AND status = 'queued'""",
                (
                    result_json, 0 if core_saved else 1, now, now,
                    now + TERMINAL_RETENTION_SECONDS, job_id,
                ),
            )
        elif row["status"] == "running" and cancellation_allowed:
            conn.execute(
                """UPDATE generation_jobs SET cancel_requested = 1, stage = '正在取消…', updated_at = ?
                   WHERE job_id = ? AND status = 'running' AND attempt = ? AND owner_token = ?""",
                (now, job_id, int(row["attempt"]), row["owner_token"]),
            )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return get_job(job_id, runtime_id=runtime_id, path=path)


def begin_commit(
    job_id: str,
    *,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    stage: str = "正在保存脉络",
    path: str | None = None,
) -> bool:
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT kind, payload_json FROM generation_jobs WHERE job_id = ?", (job_id,),
        ).fetchone()
        if row is None or _source_unavailable(conn, row["kind"], _json_loads(row["payload_json"], {})):
            conn.rollback()
            return False
        now = time.time()
        cur = conn.execute(
            """UPDATE generation_jobs SET commit_started = 1, stage = ?,
                   progress = MAX(progress, 90), updated_at = ?,
                   lease_expires_at = MAX(COALESCE(lease_expires_at, 0), ?)
               WHERE job_id = ? AND status = 'running' AND attempt = ?
                 AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?
                 AND cancel_requested = 0 AND commit_started = 0
                 AND persisted_graph_id IS NULL""",
            (stage, now, now + COMMIT_LEASE_SECONDS, job_id, int(attempt), owner_token, runtime_id, now),
        )
        conn.commit()
        return cur.rowcount == 1
    finally:
        conn.close()


def finish_job(
    job_id: str,
    *,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    status: str,
    stage: str,
    result: dict[str, Any] | None,
    error: str | None,
    error_code: str | None,
    retryable: bool,
    elapsed_ms: int,
    total_tokens: int | None,
    trace: list[dict[str, Any]],
    metrics: dict[str, Any] | None = None,
    path: str | None = None,
) -> bool:
    now = time.time()
    result_json = _json_dumps(result) if result is not None else None
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT * FROM generation_jobs WHERE job_id = ? AND status = 'running' AND attempt = ? AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?",
            (job_id, int(attempt), owner_token, runtime_id, now),
        ).fetchone()
        if row is None:
            conn.rollback()
            return False
        attempt_row = conn.execute(
            "SELECT mode FROM generation_job_attempts WHERE job_id = ? AND attempt = ?",
            (job_id, int(attempt)),
        ).fetchone()
        attempt_mode = str(attempt_row["mode"]) if attempt_row else "generate"
        metrics_json = _json_dumps(metrics) if metrics is not None else str(row["metrics_json"] or "{}")
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        mapped_graph_id = str(mapping["graph_id"]) if mapping else None
        core_fact = conn.execute(
            "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        core_saved = bool(
            row["save_completed"]
            and core_fact is not None
            and mapped_graph_id
            and mapped_graph_id == str(row["persisted_graph_id"] or "")
        )
        if status == "done" and attempt_mode == "post_save":
            phases_complete = False
            try:
                from app.memory.repos import generation_phase_repo

                verified = generation_phase_repo.verify_core_manifest(job_id, conn=conn)
                plan = generation_phase_repo.build_post_plan(verified["manifest"])
                phases_complete = bool(plan)
                for item in plan:
                    phase_rows = conn.execute(
                        """SELECT status FROM generation_job_phases
                           WHERE job_id = ? AND graph_id = ? AND phase_key = ? AND version = ?""",
                        (job_id, item["graph_id"], item["phase_key"], int(item["version"])),
                    ).fetchall()
                    if len(phase_rows) != 1 or str(phase_rows[0]["status"]) != "done":
                        phases_complete = False
                        break
            except Exception:
                phases_complete = False
            if not phases_complete:
                status = "error"
                stage = "后处理尚未完成"
                error_code = "postprocess_incomplete"
                error = "至少一个保存后阶段缺少可信完成记录；核心图谱已保留，可显式续跑。"
                retryable = False
        if mapped_graph_id:
            result_value = result if isinstance(result, dict) else {}
            result_value = dict(result_value)
            returned_graph_id = result_value.get("id")
            if returned_graph_id is not None and str(returned_graph_id) != mapped_graph_id:
                status = "error"
                stage = "保存身份不一致"
                error_code = "graph_identity_mismatch"
                error = (
                    "runner结果中的脉络身份与事务映射不一致；已按持久映射返回真实身份，"
                    "并将结果标记为不完整以供核对。"
                )
                retryable = False
                result_value = {
                    "id": mapped_graph_id,
                    "complete": False,
                    "core_saved": core_saved,
                    "resumable": core_saved,
                    "retryable": False,
                    "warnings": [
                        "runner结果身份与图创建事务映射不一致；已丢弃不匹配的结果详情并返回持久映射身份"
                    ],
                }
            else:
                result_value["id"] = mapped_graph_id
                result_value["core_saved"] = core_saved
                if status != "done":
                    result_value["complete"] = False
                    result_value["resumable"] = core_saved
                    result_value["retryable"] = False
                    if core_saved and status in {"cancelled", "timeout"}:
                        result_value.setdefault(
                            "warnings",
                            ["核心图谱已保存；后处理已取消或超时，可显式续跑未完成阶段"],
                        )
                    else:
                        status = "error"
                        stage = "保存不完整"
                        error_code = error_code or "graph_saved_partial"
                        error = error or "核心图谱已保存，但后处理尚未完成；请使用显式续跑。"
                        result_value.setdefault(
                            "warnings",
                            ["核心图谱已保存；后处理状态保留，可续跑未完成阶段，不会重新建图"],
                        )
                    retryable = False
                else:
                    result_value.setdefault("complete", True)
                    result_value["resumable"] = False
                    result_value["retryable"] = False
            if not core_saved:
                result_value["complete"] = False
                result_value["resumable"] = False
                result_value["retryable"] = False
                warnings = result_value.get("warnings")
                if not isinstance(warnings, list):
                    warnings = []
                warning = "图谱映射存在，但完整核心保存事实尚未验证；此任务不可重试或续跑，需先核对"
                if warning not in warnings:
                    warnings.append(warning)
                result_value["warnings"] = warnings
                if status == "done":
                    status = "error"
                    stage = "核心保存事实待核对"
                    error_code = "core_facts_unverified"
                    error = "任务返回完成，但数据库没有匹配的完整核心保存事实；为避免重复建图，请先核对保存结果。"
                retryable = False
            result = result_value
            result_json = _json_dumps(result_value)
        elif bool(row["commit_started"]):
            status = "error"
            stage = "保存状态待核对"
            error_code = "commit_uncertain"
            error = (
                f"{error or '任务在保存阶段中断'}；当前无法确认脉络是否已写入，为避免重复建图，"
                "此任务不可重试，请先核对保存结果。"
            )
            retryable = False
        if bool(row["cancel_requested"]) and (
            not bool(row["commit_started"]) or core_saved
        ):
            cancellation_result = result if mapped_graph_id and isinstance(result, dict) else None
            if cancellation_result is not None:
                cancellation_result = dict(cancellation_result)
                cancellation_result.update(
                    {
                        "id": mapped_graph_id,
                        "complete": False,
                        "core_saved": core_saved,
                        "resumable": core_saved,
                        "retryable": False,
                    }
                )
            status, stage, error, error_code, result, result_json = (
                "cancelled",
                "已取消",
                "任务已由用户取消",
                "cancelled",
                cancellation_result,
                _json_dumps(cancellation_result) if cancellation_result is not None else None,
            )
        terminal_progress = 100 if status == "done" else int(row["progress"] or 0)
        cur = conn.execute(
            """UPDATE generation_jobs SET status = ?, stage = ?, progress = ?,
                   result_json = ?, error = ?, error_code = ?, retryable = ?,
                   metrics_json = ?,
                   elapsed_ms = ?, total_tokens = ?, trace_json = ?, owner_token = NULL,
                   lease_expires_at = NULL, finished_at = ?, updated_at = ?,
                   payload_expires_at = ?, terminal_expires_at = ?
               WHERE job_id = ? AND status = 'running' AND attempt = ? AND owner_token = ?
                 AND runtime_id = ? AND lease_expires_at > ?""",
            (
                status,
                stage,
                terminal_progress,
                result_json,
                error,
                error_code,
                int(bool(retryable)),
                metrics_json,
                int(elapsed_ms),
                total_tokens,
                _json_dumps(trace),
                now,
                now,
                now + PAYLOAD_RETENTION_SECONDS,
                now + TERMINAL_RETENTION_SECONDS,
                job_id,
                int(attempt),
                owner_token,
                runtime_id,
                now,
            ),
        )
        if cur.rowcount == 1:
            conn.execute(
                """UPDATE generation_job_attempts SET metrics_json = ?
                   WHERE job_id = ? AND attempt = ?""",
                (metrics_json, job_id, int(attempt)),
            )
        conn.commit()
        return cur.rowcount == 1
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def create_retry(
    job_id: str,
    *,
    new_job_id: str,
    runtime_id: str,
    path: str | None = None,
) -> tuple[str | None, bool, str | None]:
    """Atomically create one child attempt, returning the same child on races."""

    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        _cleanup_expired(conn, now)
        source = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        if source is None:
            conn.rollback()
            return None, False, "任务不存在或已超过保留期限"
        if (not source["retryable"] and source["payload_json"] == "{}") or _source_unavailable(
            conn, source["kind"], _json_loads(source["payload_json"], {}),
        ):
            conn.rollback()
            return None, False, "资料或任务输入已不可用，无法重试"
        existing = conn.execute("SELECT job_id FROM generation_jobs WHERE retry_of = ?", (job_id,)).fetchone()
        if existing:
            conn.commit()
            return str(existing["job_id"]), False, None
        if source["status"] not in {"error", "cancelled", "timeout", "interrupted"}:
            conn.rollback()
            return None, False, "当前任务状态不支持重试"
        mapping = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job_id,)
        ).fetchone()
        if mapping or source["persisted_graph_id"]:
            conn.rollback()
            return None, False, "任务已关联已保存脉络，不能重新创建"
        if bool(source["commit_started"]) or not bool(source["retryable"]):
            conn.rollback()
            return None, False, source["error"] or "保存阶段已开始，当前任务不可安全重试"
        if float(source["payload_expires_at"] or 0) <= now or source["payload_json"] == "{}":
            conn.rollback()
            return None, False, "任务输入已过期，请重新提交生成请求"
        deadline = now + float(source["timeout_seconds"]) if source["timeout_seconds"] else None
        conn.execute(
            """INSERT INTO generation_jobs (
                   job_id, kind, payload_version, payload_json, title, status, stage,
                   progress, timeout_seconds, attempt, retry_of, retryable, runtime_id,
                   created_at, updated_at, payload_expires_at, deadline_at
               ) VALUES (?, ?, ?, ?, ?, 'queued', '排队中', 0, ?, ?, ?, 1, ?, ?, ?, ?, ?)""",
            (
                new_job_id,
                source["kind"],
                source["payload_version"],
                source["payload_json"],
                source["title"],
                source["timeout_seconds"],
                int(source["attempt"]) + 1,
                job_id,
                runtime_id,
                now,
                now,
                now + PAYLOAD_RETENTION_SECONDS,
                deadline,
            ),
        )
        conn.execute(
            """INSERT INTO generation_job_attempts
               (job_id, attempt, mode, request_id, phase_plan_json, metrics_json, created_at)
               VALUES (?, ?, 'generate', NULL, '[]', '{}', ?)""",
            (new_job_id, int(source["attempt"]) + 1, now),
        )
        conn.commit()
        return new_job_id, True, None
    except sqlite3.IntegrityError:
        conn.rollback()
        # BEGIN IMMEDIATE serializes writers; this handles a rare process race and
        # returns the winning retry child without launching a duplicate attempt.
        row = conn.execute("SELECT job_id FROM generation_jobs WHERE retry_of = ?", (job_id,)).fetchone()
        return (str(row["job_id"]), False, None) if row else (None, False, "任务已变化，请重新读取状态")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def fail_worker_item(
    job_id: str,
    *,
    attempt: int,
    runtime_id: str,
    error: str,
    owner_token: str | None,
    path: str | None = None,
) -> bool:
    """Persist queue/worker infrastructure failures without killing the worker."""

    now = time.time()
    conn = _connect(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT * FROM generation_jobs WHERE job_id = ? AND attempt = ?",
            (job_id, int(attempt)),
        ).fetchone()
        if row is None or row["status"] not in {"queued", "running"}:
            conn.rollback()
            return False
        if row["runtime_id"] != runtime_id:
            conn.rollback()
            return False
        if row["status"] == "running" and (
            not owner_token
            or row["owner_token"] != owner_token
            or row["runtime_id"] != runtime_id
            or row["lease_expires_at"] is None
            or float(row["lease_expires_at"]) <= now
        ):
            conn.rollback()
            return False
        mapped = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        graph_id = str(mapped["graph_id"]) if mapped else None
        core_fact = conn.execute(
            "SELECT 1 FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        core_saved = bool(
            row["save_completed"]
            and core_fact is not None
            and graph_id
            and graph_id == str(row["persisted_graph_id"] or "")
        )
        if graph_id:
            status, stage, code, retryable = "error", "保存不完整", "graph_saved_partial", 0
            result = {
                "id": graph_id,
                "complete": False,
                "core_saved": core_saved,
                "resumable": core_saved,
                "retryable": False,
                "warnings": ["核心图谱已关联保存；后处理状态需核验，续跑不会重新建图"],
            }
        elif bool(row["commit_started"]):
            status, stage, code, retryable = "error", "保存状态待核对", "commit_uncertain", 0
            result = None
            error = (
                f"{error}；当前无法确认脉络是否已写入，为避免重复建图，"
                "此任务不可重试，请先核对保存结果。"
            )
        else:
            status, stage, code, retryable = "error", "worker失败", "worker_error", 1
            result = None
        owner_clause = (
            "AND owner_token = ? AND lease_expires_at > ?"
            if row["status"] == "running"
            else "AND owner_token IS NULL"
        )
        params = (
            status,
            stage,
            _json_dumps(result) if result is not None else None,
            error,
            code,
            retryable,
            now,
            now,
            now + TERMINAL_RETENTION_SECONDS,
            now + PAYLOAD_RETENTION_SECONDS,
            job_id,
            int(attempt),
            row["status"],
            runtime_id,
        )
        if row["status"] == "running":
            params += (owner_token, now)
        cur = conn.execute(
            """UPDATE generation_jobs SET status = ?, stage = ?, result_json = ?,
                   error = ?, error_code = ?, retryable = ?, owner_token = NULL,
                   lease_expires_at = NULL, finished_at = ?, updated_at = ?,
                   terminal_expires_at = ?, payload_expires_at = ?
               WHERE job_id = ? AND attempt = ? AND status = ? AND runtime_id = ? """
            + owner_clause,
            params,
        )
        conn.commit()
        return cur.rowcount == 1
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def retry_rejection_reason(job_id: str, *, path: str | None = None) -> str | None:
    """Return a user-safe reason when an explicit persisted retry is disallowed."""

    now = time.time()
    conn = _connect(path)
    try:
        row = conn.execute("SELECT * FROM generation_jobs WHERE job_id = ?", (job_id,)).fetchone()
        if row is None:
            return "任务不存在或已超过保留期限"
        if row["status"] not in {"error", "cancelled", "timeout", "interrupted"}:
            return "只有失败、取消、超时或中断的任务可以重试"
        mapped = conn.execute(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job_id,)
        ).fetchone()
        if mapped or row["persisted_graph_id"]:
            return "任务已关联已保存脉络，不能重新创建"
        if bool(row["commit_started"]) or not bool(row["retryable"]):
            return str(row["error"] or "保存阶段已开始，当前任务不可安全重试")
        if float(row["payload_expires_at"] or 0) <= now or row["payload_json"] == "{}":
            return "任务输入已过期，请重新提交生成请求"
        if _source_unavailable(conn, row["kind"], _json_loads(row["payload_json"], {})):
            return "资料或版本已不可用，请恢复资料后重试"
        return None
    finally:
        conn.close()


def mapped_graph(job_id: str, *, path: str | None = None) -> str | None:
    conn = _connect(path)
    try:
        row = conn.execute("SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job_id,)).fetchone()
        return str(row["graph_id"]) if row else None
    finally:
        conn.close()

