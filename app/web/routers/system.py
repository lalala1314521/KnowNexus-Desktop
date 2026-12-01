"""/api/v1 系统与桌面端 Sidecar 控制路由：运行态信息、原件路径解析与安全关停。"""

from __future__ import annotations

import logging
import threading
from pathlib import Path

from fastapi import APIRouter

from app.config import config, is_sidecar_mode, resolve_data_dir
from app.memory import repository
from app.memory.database import get_connection
from app.services import domain_refresh_jobs, jobs, source_storage
from app.web.routers.common import ApiError, ok
from app.web.sidecar import trigger_shutdown_callback

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/system/info")
def system_info():
    data_dir = resolve_data_dir()
    return ok({
        "runtime": "sidecar" if is_sidecar_mode() else "web",
        "protocol": "v1",
        "data_dir": str(data_dir) if data_dir is not None else None,
        "database_path": str(Path(config.DATABASE_PATH).expanduser().resolve()),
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
