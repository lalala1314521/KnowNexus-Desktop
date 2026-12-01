"""Private persistence for bounded generated-domain refresh runs.

The domain refresh tables are deliberately not part of global database
initialization. A caller must create them on an already initialized file DB
inside its own transaction. This repository stores identities and lifecycle
facts only; it never stores a captured graph or a computed plan.
"""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Iterable


RUN_STATUSES = frozenset({
    "queued", "running", "done", "error", "cancelled", "timeout", "interrupted",
})
TERMINAL_RUN_STATUSES = frozenset({"done", "error", "cancelled", "timeout", "interrupted"})


class DomainRefreshRunError(RuntimeError):
    """Base error for the private refresh-run repository."""


class DomainRefreshRunNotFound(DomainRefreshRunError):
    """The requested run does not exist in the supplied database."""


class DomainRefreshRunConflict(DomainRefreshRunError):
    """The run is no longer in the state required by the caller."""


class DomainRefreshRuntimeLost(DomainRefreshRunConflict):
    """The local runtime lease is absent, stopped, or has expired."""


class DomainRefreshRunFenceError(DomainRefreshRunConflict):
    """A final write failed its runtime, owner, deadline, or input fence."""


class DomainRefreshDatabaseIdentityMismatch(DomainRefreshRunFenceError):
    """A path now refers to a different initialized database than this run."""


class DomainRefreshInputRevisionMismatch(DomainRefreshRunFenceError):
    """The durable run's domain input revision no longer matches the database."""


class DomainRefreshQueueIdentityMismatch(DomainRefreshRunFenceError):
    """The queued closure no longer matches the durable run identity."""


def canonical_database_path(database_path: str | os.PathLike[str]) -> str:
    value = str(database_path).strip()
    if not value or value == ":memory:":
        raise ValueError("domain refresh runs require an explicit file-backed database")
    return os.path.normcase(str(Path(value).expanduser().resolve(strict=False)))


def _require_transaction(conn: sqlite3.Connection, action: str) -> None:
    if not conn.in_transaction:
        raise RuntimeError(f"domain refresh run {action} requires a caller-owned transaction")


def _connection_path(conn: sqlite3.Connection) -> str:
    row = conn.execute("PRAGMA database_list").fetchone()
    if row is None or not row[2]:
        raise ValueError("domain refresh runs require a file-backed main database")
    return canonical_database_path(str(row[2]))


def _require_path(conn: sqlite3.Connection, database_path: str | os.PathLike[str]) -> str:
    expected = canonical_database_path(database_path)
    actual = _connection_path(conn)
    if actual != expected:
        raise ValueError("domain refresh run connection does not match its captured database")
    return expected


def ensure_schema(conn: sqlite3.Connection) -> None:
    """Install these additive tables on an existing database using ``conn``."""
    _require_transaction(conn, "schema setup")
    conn.execute(
        """CREATE TABLE IF NOT EXISTS domain_refresh_runtime_leases (
               runtime_id TEXT NOT NULL,
               database_path TEXT NOT NULL,
               lease_expires_at REAL NOT NULL,
               stopped_at REAL,
               created_at REAL NOT NULL,
               updated_at REAL NOT NULL,
               PRIMARY KEY (runtime_id, database_path)
           )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS domain_refresh_runs (
               run_id TEXT PRIMARY KEY,
               database_path TEXT NOT NULL,
               db_uuid TEXT NOT NULL,
               domain_input_revision INTEGER NOT NULL CHECK(domain_input_revision >= 0),
               runtime_id TEXT NOT NULL,
               owner_token TEXT NOT NULL,
               owner_lease_expires_at REAL NOT NULL,
               deadline_at REAL NOT NULL,
               timeout_seconds REAL NOT NULL CHECK(timeout_seconds > 0),
               generic_job_id TEXT,
               status TEXT NOT NULL CHECK(status IN (
                   'queued', 'running', 'done', 'error', 'cancelled', 'timeout', 'interrupted'
               )),
               cancel_requested INTEGER NOT NULL DEFAULT 0 CHECK(cancel_requested IN (0, 1)),
               captured_input_sha256 TEXT,
               result_json TEXT,
               error_code TEXT,
               error TEXT,
               created_at REAL NOT NULL,
               started_at REAL,
               finished_at REAL,
               updated_at REAL NOT NULL
           )"""
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_domain_refresh_runs_state_deadline "
        "ON domain_refresh_runs(status, deadline_at)"
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_domain_refresh_runs_runtime "
        "ON domain_refresh_runs(runtime_id, database_path, status)"
    )


def read_database_identity(conn: sqlite3.Connection, database_path: str | os.PathLike[str]) -> dict[str, Any]:
    """Read UUID/revision only; callers use this for a small submit record."""
    _require_transaction(conn, "identity capture")
    _require_path(conn, database_path)
    try:
        row = conn.execute(
            "SELECT db_uuid, domain_input_revision FROM knowledge_db_metadata WHERE singleton_id = 1"
        ).fetchone()
    except sqlite3.Error as exc:
        raise RuntimeError("domain refresh snapshot metadata is not initialized") from exc
    if row is None or not str(row["db_uuid"] or ""):
        raise RuntimeError("domain refresh snapshot metadata is not initialized")
    return {"db_uuid": str(row["db_uuid"]), "domain_input_revision": int(row["domain_input_revision"])}


def ensure_runtime_lease(
    conn: sqlite3.Connection,
    *,
    runtime_id: str,
    database_path: str | os.PathLike[str],
    now: float,
    lease_seconds: float,
) -> None:
    """Create or renew a live runtime row, never resurrecting an expired one."""
    _require_transaction(conn, "runtime registration")
    path = _require_path(conn, database_path)
    row = conn.execute(
        """SELECT lease_expires_at, stopped_at FROM domain_refresh_runtime_leases
             WHERE runtime_id = ? AND database_path = ?""",
        (runtime_id, path),
    ).fetchone()
    if row is None:
        conn.execute(
            """INSERT INTO domain_refresh_runtime_leases
               (runtime_id, database_path, lease_expires_at, stopped_at, created_at, updated_at)
               VALUES (?, ?, ?, NULL, ?, ?)""",
            (runtime_id, path, now + lease_seconds, now, now),
        )
        return
    if row["stopped_at"] is not None or float(row["lease_expires_at"]) <= now:
        raise DomainRefreshRuntimeLost("runtime lease has expired and cannot be revived")
    cursor = conn.execute(
        """UPDATE domain_refresh_runtime_leases
              SET lease_expires_at = ?, updated_at = ?
            WHERE runtime_id = ? AND database_path = ?
              AND stopped_at IS NULL AND lease_expires_at > ?""",
        (now + lease_seconds, now, runtime_id, path, now),
    )
    if cursor.rowcount != 1:
        raise DomainRefreshRuntimeLost("runtime lease changed during registration")


def renew_runtime_lease(
    conn: sqlite3.Connection,
    *,
    runtime_id: str,
    database_path: str | os.PathLike[str],
    now: float,
    lease_seconds: float,
) -> bool:
    """Renew only an unexpired active lease; heartbeat cannot revive a runtime."""
    _require_transaction(conn, "heartbeat")
    path = _require_path(conn, database_path)
    cursor = conn.execute(
        """UPDATE domain_refresh_runtime_leases
              SET lease_expires_at = ?, updated_at = ?
            WHERE runtime_id = ? AND database_path = ?
              AND stopped_at IS NULL AND lease_expires_at > ?""",
        (now + lease_seconds, now, runtime_id, path, now),
    )
    return cursor.rowcount == 1


def stop_runtime_lease(
    conn: sqlite3.Connection,
    *,
    runtime_id: str,
    database_path: str | os.PathLike[str],
    now: float,
) -> bool:
    """Mark only this runtime/path stopped so its unfinished runs can reconcile."""
    _require_transaction(conn, "runtime stop")
    path = _require_path(conn, database_path)
    cursor = conn.execute(
        """UPDATE domain_refresh_runtime_leases
              SET lease_expires_at = ?, stopped_at = ?, updated_at = ?
            WHERE runtime_id = ? AND database_path = ? AND stopped_at IS NULL""",
        (now, now, now, runtime_id, path),
    )
    return cursor.rowcount == 1


def runtime_lease_state(
    conn: sqlite3.Connection,
    *,
    runtime_id: str,
    database_path: str | os.PathLike[str],
    now: float,
) -> dict[str, Any] | None:
    """Return private lease facts for a service-side reconciliation decision."""
    _require_transaction(conn, "runtime lookup")
    path = _require_path(conn, database_path)
    row = conn.execute(
        """SELECT lease_expires_at, stopped_at, updated_at
             FROM domain_refresh_runtime_leases
            WHERE runtime_id = ? AND database_path = ?""",
        (runtime_id, path),
    ).fetchone()
    if row is None:
        return None
    expires = float(row["lease_expires_at"])
    stopped = row["stopped_at"] is not None
    return {
        "live": not stopped and expires > now,
        "lease_expires_at": expires,
        "stopped": stopped,
    }


def create_run(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    db_uuid: str,
    domain_input_revision: int,
    runtime_id: str,
    owner_token: str,
    owner_lease_expires_at: float,
    deadline_at: float,
    timeout_seconds: float,
    now: float,
) -> None:
    _require_transaction(conn, "creation")
    path = _require_path(conn, database_path)
    conn.execute(
        """INSERT INTO domain_refresh_runs (
               run_id, database_path, db_uuid, domain_input_revision, runtime_id,
               owner_token, owner_lease_expires_at, deadline_at, timeout_seconds,
               status, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)""",
        (run_id, path, db_uuid, int(domain_input_revision), runtime_id, owner_token,
         float(owner_lease_expires_at), float(deadline_at), float(timeout_seconds), now, now),
    )


def get_run(conn: sqlite3.Connection, run_id: str, database_path: str | os.PathLike[str]) -> dict[str, Any] | None:
    _require_transaction(conn, "read")
    path = _require_path(conn, database_path)
    row = conn.execute(
        "SELECT * FROM domain_refresh_runs WHERE run_id = ? AND database_path = ?",
        (run_id, path),
    ).fetchone()
    if row is not None:
        identity = read_database_identity(conn, path)
        if str(row["db_uuid"]) != identity["db_uuid"]:
            raise DomainRefreshDatabaseIdentityMismatch(
                "domain refresh run belongs to a different database UUID"
            )
    return dict(row) if row is not None else None


def attach_generic_job(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    generic_job_id: str,
    now: float,
) -> bool:
    _require_transaction(conn, "queue association")
    path = _require_path(conn, database_path)
    cursor = conn.execute(
        """UPDATE domain_refresh_runs
              SET generic_job_id = ?, updated_at = ?
            WHERE run_id = ? AND database_path = ? AND generic_job_id IS NULL
              AND status IN ('queued', 'running')""",
        (generic_job_id, now, run_id, path),
    )
    return cursor.rowcount == 1


def claim_run(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    runtime_id: str,
    expected_db_uuid: str,
    expected_revision: int,
    now: float,
) -> dict[str, Any] | None:
    """Claim one queued run or persist a safe pre-compute terminal state."""
    _require_transaction(conn, "claim")
    path = _require_path(conn, database_path)
    row = get_run(conn, run_id, path)
    if row is None:
        raise DomainRefreshRunNotFound(run_id)
    if str(row["db_uuid"]) != str(expected_db_uuid):
        raise DomainRefreshQueueIdentityMismatch(
            "queued closure database UUID differs from the durable run"
        )
    if int(row["domain_input_revision"]) != int(expected_revision):
        raise DomainRefreshQueueIdentityMismatch(
            "queued closure input revision differs from the durable run"
        )
    identity = read_database_identity(conn, path)
    if identity["db_uuid"] != str(expected_db_uuid):
        raise DomainRefreshDatabaseIdentityMismatch(
            "queued closure database UUID differs from current database metadata"
        )
    if identity["domain_input_revision"] != int(expected_revision):
        raise DomainRefreshInputRevisionMismatch(
            "domain input revision changed before the queued run was claimed"
        )
    if row["status"] != "queued":
        return None
    if row["runtime_id"] != runtime_id:
        raise DomainRefreshRunFenceError("run belongs to a different runtime")
    if float(row["deadline_at"]) <= now:
        finish_run(
            conn, run_id=run_id, database_path=path, status="timeout",
            error_code="timeout", error="领域刷新任务已超时", now=now,
        )
        return None
    if row["cancel_requested"]:
        finish_run(
            conn, run_id=run_id, database_path=path, status="cancelled",
            error_code="cancelled", error="任务已取消", now=now,
        )
        return None
    lease = runtime_lease_state(conn, runtime_id=runtime_id, database_path=path, now=now)
    if lease is None or not lease["live"]:
        finish_run(
            conn, run_id=run_id, database_path=path, status="interrupted",
            error_code="runtime_lease_expired", error="执行进程租约已失效，未自动重放", now=now,
        )
        return None
    cursor = conn.execute(
        """UPDATE domain_refresh_runs
              SET status = 'running', started_at = ?, updated_at = ?
            WHERE run_id = ? AND database_path = ? AND runtime_id = ? AND status = 'queued'
              AND cancel_requested = 0 AND deadline_at > ? AND owner_lease_expires_at > ?""",
        (now, now, run_id, path, runtime_id, now, now),
    )
    if cursor.rowcount != 1:
        return None
    return get_run(conn, run_id, path)


def record_captured_input(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    runtime_id: str,
    owner_token: str,
    input_sha256: str,
    now: float,
) -> bool:
    _require_transaction(conn, "input record")
    path = _require_path(conn, database_path)
    cursor = conn.execute(
        """UPDATE domain_refresh_runs SET captured_input_sha256 = ?, updated_at = ?
            WHERE run_id = ? AND database_path = ? AND runtime_id = ? AND owner_token = ?
              AND status = 'running' AND cancel_requested = 0""",
        (input_sha256, now, run_id, path, runtime_id, owner_token),
    )
    return cursor.rowcount == 1


def assert_final_fence(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    runtime_id: str,
    owner_token: str,
    now: float,
    expected_db_uuid: str,
    expected_revision: int,
) -> dict[str, Any]:
    """Validate owner/runtime/cancel/deadline/input on the final write connection."""
    _require_transaction(conn, "final fence")
    path = _require_path(conn, database_path)
    row = get_run(conn, run_id, path)
    if row is None:
        raise DomainRefreshRunNotFound(run_id)
    if row["status"] != "running" or row["runtime_id"] != runtime_id or row["owner_token"] != owner_token:
        raise DomainRefreshRunFenceError("run owner or status changed before apply")
    if row["cancel_requested"]:
        raise DomainRefreshRunFenceError("run cancellation was requested before apply")
    if float(row["deadline_at"]) <= now or float(row["owner_lease_expires_at"]) <= now:
        raise DomainRefreshRunFenceError("run deadline or owner lease expired before apply")
    lease = runtime_lease_state(conn, runtime_id=runtime_id, database_path=path, now=now)
    if lease is None or not lease["live"]:
        raise DomainRefreshRuntimeLost("runtime lease expired before apply")
    if row["db_uuid"] != expected_db_uuid:
        raise DomainRefreshDatabaseIdentityMismatch("captured database UUID differs from the durable run request")
    if int(row["domain_input_revision"]) != int(expected_revision):
        raise DomainRefreshInputRevisionMismatch("captured input revision differs from the durable run request")
    metadata = conn.execute(
        "SELECT db_uuid, domain_input_revision FROM knowledge_db_metadata WHERE singleton_id = 1"
    ).fetchone()
    if metadata is None or str(metadata["db_uuid"]) != expected_db_uuid:
        raise DomainRefreshDatabaseIdentityMismatch("database UUID changed before apply")
    if int(metadata["domain_input_revision"]) != int(expected_revision):
        raise DomainRefreshInputRevisionMismatch("domain input revision changed before apply")
    return row


def finish_run(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    status: str,
    now: float,
    error_code: str | None = None,
    error: str | None = None,
    result: dict[str, Any] | None = None,
    runtime_id: str | None = None,
    owner_token: str | None = None,
    allowed_statuses: Iterable[str] = ("queued", "running"),
) -> bool:
    """CAS a run to a terminal state; already-terminal rows never change."""
    _require_transaction(conn, "terminal update")
    if status not in TERMINAL_RUN_STATUSES:
        raise ValueError("target domain refresh status must be terminal")
    states = tuple(sorted(set(allowed_statuses) & {"queued", "running"}))
    if not states:
        raise ValueError("at least one nonterminal source state is required")
    path = _require_path(conn, database_path)
    row = get_run(conn, run_id, path)
    if row is None or row["status"] not in states:
        return False
    state_sql = ",".join("?" for _ in states)
    predicates = [f"status IN ({state_sql})"]
    values: list[Any] = [status, error_code, error, _dump_result(result), now, now, run_id, path]
    values.extend(states)
    if runtime_id is not None:
        predicates.append("runtime_id = ?")
        values.append(runtime_id)
    if owner_token is not None:
        predicates.append("owner_token = ?")
        values.append(owner_token)
    cursor = conn.execute(
        """UPDATE domain_refresh_runs
              SET status = ?, error_code = ?, error = ?, result_json = ?, finished_at = ?, updated_at = ?
            WHERE run_id = ? AND database_path = ? AND """ + " AND ".join(predicates),
        values,
    )
    return cursor.rowcount == 1


def complete_run(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    runtime_id: str,
    owner_token: str,
    result: dict[str, Any],
    now: float,
) -> bool:
    _require_transaction(conn, "completion")
    path = _require_path(conn, database_path)
    cursor = conn.execute(
        """UPDATE domain_refresh_runs
              SET status = 'done', result_json = ?, error_code = NULL, error = NULL,
                  finished_at = ?, updated_at = ?, cancel_requested = 0
            WHERE run_id = ? AND database_path = ? AND runtime_id = ? AND owner_token = ?
              AND status = 'running' AND cancel_requested = 0""",
        (_dump_result(result), now, now, run_id, path, runtime_id, owner_token),
    )
    return cursor.rowcount == 1


def request_cancel(
    conn: sqlite3.Connection,
    *,
    run_id: str,
    database_path: str | os.PathLike[str],
    now: float,
) -> dict[str, Any] | None:
    _require_transaction(conn, "cancellation")
    path = _require_path(conn, database_path)
    row = get_run(conn, run_id, path)
    if row is None:
        return None
    if row["status"] == "queued":
        if float(row["deadline_at"]) <= now:
            finish_run(
                conn, run_id=run_id, database_path=path, status="timeout", now=now,
                error_code="timeout", error="领域刷新任务已超时",
                allowed_statuses=("queued",),
            )
        else:
            finish_run(
                conn, run_id=run_id, database_path=path, status="cancelled", now=now,
                error_code="cancelled", error="任务已取消", allowed_statuses=("queued",),
            )
    elif row["status"] == "running":
        conn.execute(
            """UPDATE domain_refresh_runs SET cancel_requested = 1, updated_at = ?
                WHERE run_id = ? AND database_path = ? AND status = 'running'""",
            (now, run_id, path),
        )
    return get_run(conn, run_id, path)


def _dump_result(value: dict[str, Any] | None) -> str | None:
    if value is None:
        return None
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)


def decode_run(row: dict[str, Any]) -> dict[str, Any]:
    result = dict(row)
    raw = result.pop("result_json", None)
    result["result"] = json.loads(raw) if raw else None
    result["cancel_requested"] = bool(result.get("cancel_requested"))
    return result
