"""Process-safe lock and durable recovery state for Vault imports."""

from __future__ import annotations

import hashlib
import os
import threading
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

from app.config import config
from app.memory.database import get_connection

_local_locks_guard = threading.Lock()
_local_locks: dict[str, threading.Lock] = {}


@contextmanager
def lock_vault_source(source_key: str):
    """Serialize imports of one Vault path across threads and local processes."""
    lock_dir = Path(config.DATABASE_PATH).expanduser().resolve().parent / ".vault-import-locks"
    lock_dir.mkdir(parents=True, exist_ok=True)
    lock_path = lock_dir / f"{hashlib.sha256(source_key.encode('utf-8')).hexdigest()}.lock"
    with _local_locks_guard:
        local_lock = _local_locks.setdefault(str(lock_path), threading.Lock())
    with local_lock:
        with lock_path.open("a+b") as handle:
            if os.name == "nt":
                import msvcrt

                deadline = time.monotonic() + 120
                while True:
                    handle.seek(0)
                    try:
                        msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
                        break
                    except OSError:
                        if time.monotonic() >= deadline:
                            raise TimeoutError("等待同一Vault资料导入锁超时")
                        time.sleep(0.05)
                try:
                    yield
                finally:
                    handle.seek(0)
                    msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl

                fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
                try:
                    yield
                finally:
                    fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def begin_vault_import(source_id: str, source_version_id: str) -> dict:
    """Start or recover one import; completed legacy graphs are adopted as complete."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        state = conn.execute(
            "SELECT * FROM vault_import_runs WHERE source_version_id = ?",
            (source_version_id,),
        ).fetchone()
        graph = conn.execute(
            """SELECT id FROM knowledge_graphs
               WHERE source_id = ? AND source_version_id = ? AND source_type = 'vault' AND deleted_at IS NULL
               ORDER BY created_at, id LIMIT 1""",
            (source_id, source_version_id),
        ).fetchone()

        if state and state["status"] == "complete" and graph:
            conn.commit()
            return {"complete": True, "graph_id": graph["id"]}

        if state and state["status"] in {"in_progress", "failed"}:
            # Only a graph linked from our unfinished run is ours to rebuild.
            # Graph creation and recording graph_id share one transaction below.
            if state["graph_id"] and conn.execute(
                """SELECT 1 FROM knowledge_graphs WHERE id = ? AND source_id = ? AND source_version_id = ?
                   AND source_type = 'vault' AND archived_at IS NULL AND deleted_at IS NULL""",
                (state["graph_id"], source_id, source_version_id),
            ).fetchone():
                conn.execute(
                    "DELETE FROM source_version_chunks WHERE source_version_id = ? AND graph_id = ?",
                    (source_version_id, state["graph_id"]),
                )
                conn.execute(
                    """DELETE FROM knowledge_graphs WHERE id = ? AND source_id = ?
                       AND source_version_id = ? AND source_type = 'vault'""",
                    (state["graph_id"], source_id, source_version_id),
                )
            conn.execute(
                """UPDATE vault_import_runs SET graph_id = NULL, status = 'in_progress',
                   error = '', updated_at = CURRENT_TIMESTAMP WHERE source_version_id = ?""",
                (source_version_id,),
            )
        elif graph:
            # Preserve idempotency for Vault graphs created before run tracking existed.
            conn.execute(
                """INSERT INTO vault_import_runs
                   (source_version_id, source_id, graph_id, status, error)
                   VALUES (?, ?, ?, 'complete', '')
                   ON CONFLICT(source_version_id) DO UPDATE SET source_id=excluded.source_id,
                     graph_id=excluded.graph_id, status='complete', error='', updated_at=CURRENT_TIMESTAMP""",
                (source_version_id, source_id, graph["id"]),
            )
            conn.commit()
            return {"complete": True, "graph_id": graph["id"]}
        else:
            conn.execute(
                """INSERT INTO vault_import_runs
                   (source_version_id, source_id, graph_id, status, error)
                   VALUES (?, ?, NULL, 'in_progress', '')
                   ON CONFLICT(source_version_id) DO UPDATE SET source_id=excluded.source_id,
                     graph_id=NULL, status='in_progress', error='', updated_at=CURRENT_TIMESTAMP""",
                (source_version_id, source_id),
            )
        conn.commit()
        return {"complete": False, "graph_id": None}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def create_vault_graph_for_import(*, source_id: str, source_version_id: str, title: str,
                                  content: str, source_name: str) -> str:
    """Create the graph and persist its recovery identity atomically."""
    graph_id = uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        state = conn.execute(
            """SELECT r.status FROM vault_import_runs r JOIN source_documents d ON d.id = r.source_id
               WHERE r.source_version_id = ? AND r.source_id = ? AND d.deleted_at IS NULL""",
            (source_version_id, source_id),
        ).fetchone()
        if not state or state["status"] != "in_progress":
            raise RuntimeError("Vault导入状态已变化，拒绝创建未登记脉络")
        conn.execute(
            """INSERT INTO knowledge_graphs
               (id, title, description, graph_type, mermaid_code, markdown_outline,
                raw_content, source_type, source_name, source_id, source_version_id, tags)
               VALUES (?, ?, ?, 'markdown', '', ?, ?, 'vault', ?, ?, ?, '[]')""",
            (graph_id, title, "Obsidian 导入", content, content,
             source_name, source_id, source_version_id),
        )
        conn.execute(
            """UPDATE vault_import_runs SET graph_id = ?, updated_at = CURRENT_TIMESTAMP
               WHERE source_version_id = ?""",
            (graph_id, source_version_id),
        )
        conn.commit()
        return graph_id
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def finish_vault_import(source_version_id: str) -> None:
    conn = get_connection()
    try:
        cursor = conn.execute(
            """UPDATE vault_import_runs SET status = 'complete', error = '',
               updated_at = CURRENT_TIMESTAMP WHERE source_version_id = ? AND graph_id IS NOT NULL""",
            (source_version_id,),
        )
        if cursor.rowcount != 1:
            raise RuntimeError("Vault导入完成状态未能持久化")
        conn.commit()
    finally:
        conn.close()


def fail_vault_import(source_version_id: str, error: str) -> None:
    conn = get_connection()
    try:
        conn.execute(
            """UPDATE vault_import_runs SET status = 'failed', error = ?,
               updated_at = CURRENT_TIMESTAMP WHERE source_version_id = ?""",
            (error[:2000], source_version_id),
        )
        conn.commit()
    finally:
        conn.close()
