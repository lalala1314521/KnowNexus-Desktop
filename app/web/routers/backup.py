"""/api/v1 联合备份路由：创建、列出与校验资料库联合备份。

备份内容（SQLite 在线快照 + 原件对象 + SHA-256 清单）由
``app.services.source_backup`` 统一生成与校验，本路由只负责参数校验、安全边界
和 ``ok/data/error`` 响应包装。恢复编排（停服务、替换数据目录、回滚）不在此处。
"""

from __future__ import annotations

import logging
import threading
import time
from pathlib import Path

from fastapi import APIRouter
from pydantic import BaseModel

from app.config import config, resolve_data_dir
from app.services.source_backup import (
    BACKUP_LABEL_MAX_LENGTH,
    BackupError,
    create_backup,
    inspect_backup,
    is_link_like,
    is_safe_backup_id,
    list_backups,
    new_backup_id,
    prepare_restore_staging,
    resolve_backup_dir,
    verify_backup,
)
from app.web.routers.common import ApiError, ok

logger = logging.getLogger(__name__)
router = APIRouter()

_restore_lock = threading.Lock()
_restore_status: dict = {
    "phase": "idle",
    "bytes_done": 0,
    "bytes_total": 0,
    "message": "",
    "backup_id": None,
    "updated_at": 0.0,
}


class BackupCreateRequest(BaseModel):
    """创建联合备份的可选参数；不带 body 时等价于未命名备份。"""

    label: str | None = None


class RestorePrepareRequest(BaseModel):
    backup_id: str


def _backup_root() -> Path:
    """解析备份根目录；解析失败按服务端配置错误处理。"""
    try:
        return resolve_backup_dir()
    except OSError as exc:
        raise ApiError(f"无法解析备份目录：{exc}", status=500) from None


def _normalize_label(label: str | None) -> str | None:
    """在进入备份服务前拒绝明显非法的标签，避免无谓地创建暂存目录。"""
    if not label:
        return None
    normalized = label.strip()
    if not normalized:
        return None
    if len(normalized) > BACKUP_LABEL_MAX_LENGTH:
        raise ApiError(f"备份标签不能超过 {BACKUP_LABEL_MAX_LENGTH} 个字符", status=400)
    if any(ord(char) < 32 or ord(char) == 127 for char in normalized):
        raise ApiError("备份标签不能包含控制字符", status=400)
    return normalized


def _safe_backup_path(backup_root: Path, backup_id: str) -> Path:
    """把备份 ID 限定为备份根目录内的一级真实目录。

    依次拒绝：非法字符/路径分隔符、``.`` 与 ``..``、绝对路径形态、符号链接以及
    解析后越过根目录的路径；未被拒绝但目录不存在的 ID 返回 404。
    """
    if not is_safe_backup_id(backup_id):
        raise ApiError("备份 ID 不合法", status=400)
    try:
        resolved_root = backup_root.resolve()
        candidate = backup_root / backup_id
        if is_link_like(candidate):
            raise ApiError("拒绝访问符号链接或重解析点备份目录", status=403)
        resolved = candidate.resolve()
    except OSError as exc:
        raise ApiError(f"无法解析备份路径：{exc}", status=400) from None
    if resolved != resolved_root and resolved.parent != resolved_root:
        raise ApiError("备份路径越界，已拒绝访问", status=403)
    if resolved == resolved_root:
        raise ApiError("备份 ID 不合法", status=400)
    if not resolved.is_dir():
        raise ApiError("备份不存在", status=404)
    return resolved


@router.post("/system/backup")
def create_system_backup(payload: BackupCreateRequest | None = None):
    """在线创建联合备份，返回新备份的标识、路径、大小与清单散列。"""
    label = _normalize_label(payload.label if payload is not None else None)
    backup_root = _backup_root()
    try:
        backup_root.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise ApiError(f"无法创建备份目录：{exc}", status=500) from None

    backup_id = new_backup_id()
    destination = backup_root / backup_id
    try:
        created = create_backup(destination, database_path=config.DATABASE_PATH, label=label)
    except BackupError as exc:
        raise ApiError(f"联合备份创建失败：{exc}", status=500) from None
    except OSError as exc:
        logger.exception("联合备份创建失败")
        raise ApiError(f"联合备份创建失败：{exc}", status=500) from None

    try:
        info = inspect_backup(destination)
    except (BackupError, OSError) as exc:
        logger.exception("联合备份已生成但无法读取清单")
        raise ApiError(f"备份已生成但无法读取清单：{exc}", status=500) from None

    return ok({
        "id": backup_id,
        "path": created["path"],
        "created_at": info["created_at"],
        "database_bytes": info["database_bytes"],
        "object_count": created["object_count"],
        "manifest_sha256": info["manifest_sha256"],
        "label": info["label"],
    })


@router.get("/system/backups")
def list_system_backups():
    """列出备份根目录中的联合备份（大小与创建时间），按新到旧排序。"""
    try:
        backups = list_backups()
    except BackupError as exc:
        raise ApiError(str(exc), status=500) from None
    except OSError as exc:
        raise ApiError(f"读取备份目录失败：{exc}", status=500) from None
    return ok(backups)


@router.post("/system/backups/{backup_id}/verify")
def verify_system_backup(backup_id: str):
    """校验备份清单与数据库、原件文件散列；不修改备份，也不恢复任何数据。"""
    backup_root = _backup_root()
    backup_path = _safe_backup_path(backup_root, backup_id)
    try:
        report = verify_backup(backup_path)
    except OSError as exc:
        raise ApiError(f"备份校验失败：{exc}", status=500) from None

    return ok({
        "id": backup_id,
        "path": str(backup_path),
        "ok": report["ok"],
        "errors": report["errors"],
        "checked_files": report["checked_files"],
        "object_count": report["object_count"],
        "database_bytes": report["database_bytes"],
        "created_at": report["created_at"],
        "manifest_sha256": report["manifest_sha256"],
        "verified_at": report.get("verified_at"),
    })


def _set_restore_status(
    phase: str,
    bytes_done: int,
    bytes_total: int,
    message: str,
    backup_id: str | None = None,
) -> None:
    with _restore_lock:
        _restore_status["phase"] = phase
        _restore_status["bytes_done"] = int(bytes_done)
        _restore_status["bytes_total"] = int(bytes_total)
        _restore_status["message"] = message
        if backup_id is not None:
            _restore_status["backup_id"] = backup_id
        _restore_status["updated_at"] = time.time()


@router.get("/system/restore/status")
def get_restore_status():
    """查询恢复准备阶段的实时进度。"""
    with _restore_lock:
        return ok(dict(_restore_status))


@router.post("/system/restore/prepare")
def prepare_system_restore(payload: RestorePrepareRequest):
    """校验备份并复制到与 data_dir 同级的暂存目录；目录替换由桌面端 Rust 编排。"""
    backup_root = _backup_root()
    backup_path = _safe_backup_path(backup_root, payload.backup_id)
    data_dir = resolve_data_dir() or Path(config.DATABASE_PATH).expanduser().resolve().parent

    _set_restore_status("preparing", 0, 0, "正在校验备份并准备暂存目录…", payload.backup_id)
    try:
        prepared = prepare_restore_staging(
            backup_path,
            data_dir,
            progress_cb=lambda phase, done, total, msg: _set_restore_status(
                phase, done, total, msg, payload.backup_id
            ),
        )
    except BackupError as exc:
        _set_restore_status("failed", 0, 0, str(exc), payload.backup_id)
        raise ApiError(str(exc), status=400) from None
    except OSError as exc:
        _set_restore_status("failed", 0, 0, f"准备恢复失败：{exc}", payload.backup_id)
        raise ApiError(f"准备恢复失败：{exc}", status=500) from None

    return ok(prepared)
