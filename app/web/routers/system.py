"""/api/v1 系统与桌面端 Sidecar 控制路由：运行态信息、原件路径解析与安全关停。"""

from __future__ import annotations

import logging
import os
import platform
import re
import sys
import threading
import time
from pathlib import Path

from fastapi import APIRouter

from app.config import config, is_sidecar_mode, resolve_data_dir, resolve_log_dir
from app.memory import repository
from app.memory.database import get_connection
from app.services import domain_refresh_jobs, jobs, source_storage
from app.services.source_backup import resolve_backup_dir
from app.web.routers.common import ApiError, ok
from app.web.sidecar import trigger_shutdown_callback

logger = logging.getLogger(__name__)
router = APIRouter()

_STARTED_AT = time.time()
_SENSITIVE_LINE_RE = re.compile(
    r"(api[_-]?key|x-knownexus-token|authorization|bearer\s+\S+|sk-[a-zA-Z0-9_-]{8,}|token\s*[:=]\s*\S+)",
    re.IGNORECASE,
)


def _count_source_objects() -> int:
    try:
        object_dir = source_storage._object_dir()
        if not object_dir.is_dir():
            return 0
        return sum(
            1
            for entry in object_dir.iterdir()
            if entry.is_file() and not entry.is_symlink() and not entry.name.startswith(".")
        )
    except OSError:
        return 0


def _read_sanitized_log_tail(log_dir: Path | None, max_lines: int = 50) -> list[str]:
    if log_dir is None or not log_dir.is_dir():
        return []
    try:
        candidates = sorted(
            (p for p in log_dir.iterdir() if p.is_file() and not p.is_symlink() and p.suffix in {".log", ".txt"}),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
    except OSError:
        return []
    if not candidates:
        return []
    try:
        raw_lines = candidates[0].read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    tail = raw_lines[-max_lines:]
    sanitized: list[str] = []
    for line in tail:
        if _SENSITIVE_LINE_RE.search(line):
            sanitized.append("[已脱敏：该日志行包含令牌或密钥字段]")
        else:
            sanitized.append(line)
    return sanitized


@router.get("/system/info")
def system_info():
    data_dir = resolve_data_dir()
    database_path = Path(config.DATABASE_PATH).expanduser().resolve()
    try:
        database_bytes = database_path.stat().st_size if database_path.is_file() else 0
    except OSError:
        database_bytes = 0
    log_dir = resolve_log_dir()
    backup_dir = resolve_backup_dir()
    return ok({
        "runtime": "sidecar" if is_sidecar_mode() else "web",
        "protocol": "v1",
        "app_version": "0.1.0",
        "python_version": platform.python_version(),
        "platform": f"{platform.system()} {platform.release()}",
        "sidecar_pid": os.getpid(),
        "started_at": _STARTED_AT,
        "data_dir": str(data_dir) if data_dir is not None else None,
        "database_path": str(database_path),
        "database_bytes": database_bytes,
        "object_count": _count_source_objects(),
        "log_dir": str(log_dir) if log_dir is not None else None,
        "backup_dir": str(backup_dir),
    })


@router.get("/system/diagnostics")
def system_diagnostics():
    """返回本地脱敏诊断快照（不含 API Key 与 Sidecar Token）。"""
    data_dir = resolve_data_dir()
    database_path = Path(config.DATABASE_PATH).expanduser().resolve()
    try:
        database_bytes = database_path.stat().st_size if database_path.is_file() else 0
    except OSError:
        database_bytes = 0
    log_dir = resolve_log_dir()
    backup_dir = resolve_backup_dir()
    return ok({
        "app_version": "0.1.0",
        "runtime": "sidecar" if is_sidecar_mode() else "web",
        "python_version": platform.python_version(),
        "python_executable": Path(sys.executable).name,
        "platform": platform.platform(),
        "sidecar_pid": os.getpid(),
        "started_at": _STARTED_AT,
        "data_dir": str(data_dir) if data_dir is not None else None,
        "backup_dir": str(backup_dir),
        "log_dir": str(log_dir) if log_dir is not None else None,
        "database_bytes": database_bytes,
        "object_count": _count_source_objects(),
        "recent_logs": _read_sanitized_log_tail(log_dir, max_lines=50),
    })


@router.get("/system/health")
def system_health():
    return ok({
        "status": "ok",
        "runtime": "sidecar" if is_sidecar_mode() else "web",
        "protocol": "v1",
    })


@router.get("/system/source-object-path")
def system_source_object_path(source_id: str, version_id: str | None = None):
    if not is_sidecar_mode():
        raise ApiError("仅桌面 Sidecar 运行模式支持本地原件路径查询", status=403)

    source = repository.get_source(source_id)
    if not source:
        raise ApiError("资料不存在", status=404)

    resolved_version_id = version_id or source.get("latest_version_id")
    if not resolved_version_id:
        versions = source.get("versions") or []
        if versions and isinstance(versions[0], dict):
            resolved_version_id = versions[0].get("id")
    if not resolved_version_id:
        raise ApiError("资料缺少可用版本", status=404)

    version = repository.get_version(resolved_version_id)
    if not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)

    object_key = str(version.get("object_key") or "").strip()
    if not object_key or not source_storage._safe_object_key(object_key):
        raise ApiError("该资料版本未关联有效的本地原件文件", status=404)

    try:
        object_dir = source_storage._object_dir().resolve()
    except OSError as exc:
        raise ApiError(f"无法解析原件目录：{exc}", status=500) from None

    candidate = object_dir / object_key
    if candidate.is_symlink():
        raise ApiError("拒绝访问符号链接原件", status=403)

    resolved = candidate.resolve()
    if resolved.parent != object_dir or not resolved.is_file():
        raise ApiError("资料原件文件缺失或路径越界", status=404)

    expected_hash = str(version.get("content_hash") or "").strip()
    if expected_hash and not source_storage._object_matches(resolved, expected_hash):
        raise ApiError("资料原件完整性校验失败", status=409)

    return ok({
        "source_id": source_id,
        "version_id": version["id"],
        "path": str(resolved),
        "filename": version.get("original_filename") or resolved.name,
    })


@router.post("/system/shutdown")
def system_shutdown():
    if not is_sidecar_mode():
        raise ApiError("仅桌面 Sidecar 运行模式支持安全关停指令", status=403)

    jobs_stopped = jobs.shutdown_runtime(timeout_seconds=5.0)
    try:
        domain_refresh_jobs.stop_runtime(timeout_seconds=5.0)
        domain_stopped = True
    except Exception:
        logger.exception("Sidecar shutdown: domain_refresh_jobs stop failed")
        domain_stopped = False

    wal_checkpointed = False
    try:
        conn = get_connection()
        try:
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            wal_checkpointed = True
        finally:
            conn.close()
    except Exception:
        logger.exception("Sidecar shutdown: SQLite WAL checkpoint failed")

    # Schedule server exit slightly asynchronously so the 200 OK response flushes cleanly.
    timer = threading.Timer(0.12, trigger_shutdown_callback)
    timer.daemon = True
    timer.start()

    return ok({
        "shutting_down": True,
        "jobs_stopped": jobs_stopped,
        "domain_stopped": domain_stopped,
        "wal_checkpointed": wal_checkpointed,
    })
