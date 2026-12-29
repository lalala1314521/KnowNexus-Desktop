"""/api/v1 系统与桌面端 Sidecar 控制路由：运行态信息、原件路径解析与安全关停。"""

from __future__ import annotations

import json
import logging
import os
import platform
import re
import shutil
import sqlite3
import sys
import threading
import time
import uuid
from pathlib import Path

import httpx
from fastapi import APIRouter
from pydantic import BaseModel

from app.config import (
    PROJECT_ROOT,
    config,
    is_sidecar_mode,
    resolve_data_dir,
    resolve_database_path,
    resolve_log_dir,
)
from app.logging_config import setup_logging
from app.memory import database, repository
from app.memory.database import get_connection, init_db
from app.services import domain_refresh_jobs, jobs, source_storage
from app.services.source_backup import BACKUP_DIR_ENV, is_link_like, resolve_backup_dir
from app.web import dependencies
from app.web.routers.common import ApiError, ok
from app.web.sidecar import trigger_shutdown_callback

logger = logging.getLogger(__name__)
router = APIRouter()

APP_VERSION = "0.6.4"
GITHUB_REPO = "lalala1314521/KnowNexus-Desktop"
GITHUB_RELEASES_PAGE = f"https://github.com/{GITHUB_REPO}/releases"
GITHUB_LATEST_RELEASE_API = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"

_STARTED_AT = time.time()
_SENSITIVE_LINE_RE = re.compile(
    r"("
    r"api[_-]?key|x-api-key|x-knownexus-token|authorization|bearer\s+\S+"
    r"|sk-(?:ant-)?[a-zA-Z0-9_-]{8,}|AIza[0-9A-Za-z_-]{20,}"
    r"|model_vault_key|vault\.key|\bgAAAAA[A-Za-z0-9_-]{20,}"
    r"|(?:token|secret|password|passwd|private[_-]?key|cookie)\s*[:=]\s*\S+"
    r"|https?://[^/\s:@]+:[^/\s@]+@"
    r")",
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
        "app_version": APP_VERSION,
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
        "app_version": APP_VERSION,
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


class StoragePathsUpdateRequest(BaseModel):
    data_dir: str | None = None
    backup_dir: str | None = None
    log_dir: str | None = None
    migrate_existing: bool = True


def _validate_custom_directory(raw: str | None, *, label: str) -> Path | None:
    if raw is None:
        return None
    trimmed = raw.strip()
    if not trimmed:
        return None
    if "\0" in trimmed or trimmed.startswith(r"\\") or trimmed.startswith("//"):
        raise ApiError(f"{label}不能包含空字符或网络共享 (UNC) 路径", status=400)
    candidate = Path(trimmed).expanduser()
    if ".." in candidate.parts:
        raise ApiError(f"{label}不能包含上级目录跳转 (..)", status=400)
    if not candidate.is_absolute():
        raise ApiError(f"{label}必须是绝对路径", status=400)
    if candidate.exists():
        if is_link_like(candidate):
            raise ApiError(f"{label}不能是符号链接或目录联接", status=400)
        if not candidate.is_dir():
            raise ApiError(f"{label}目标已存在且不是文件夹", status=400)
    try:
        candidate.mkdir(parents=True, exist_ok=True)
        probe = candidate / f".kn-write-probe-{os.getpid()}"
        probe.write_bytes(b"ok")
        probe.unlink(missing_ok=True)
    except OSError as exc:
        raise ApiError(f"{label}不可写：{exc}", status=400) from None
    return candidate.resolve()


def _ignore_symlink_entries(directory: str, names: list[str]) -> set[str]:
    base = Path(directory)
    return {name for name in names if is_link_like(base / name)}


def _copy_data_dir_non_destructive(
    old_dir: Path,
    new_dir: Path,
    *,
    source_db_path: Path | None = None,
) -> bool:
    """安全将已有 SQLite 数据库（经由 sqlite3.Connection.backup）及原件/附件/密钥迁移到新目录。"""
    old_resolved = old_dir.resolve()
    new_resolved = new_dir.resolve()
    if old_resolved == new_resolved or not old_resolved.is_dir():
        return False
    target_db = new_resolved / "learning_agent.db"
    if target_db.exists():
        return False

    copied = False
    src_db = (
        source_db_path.expanduser().resolve()
        if source_db_path is not None
        else old_resolved / "learning_agent.db"
    )
    if src_db.is_file() and not is_link_like(src_db):
        tmp_db = new_resolved / f".learning_agent.db.migrate-{uuid.uuid4().hex}"
        src_conn = sqlite3.connect(str(src_db), timeout=15.0)
        dst_conn = sqlite3.connect(str(tmp_db), timeout=15.0)
        try:
            src_conn.execute("PRAGMA busy_timeout=15000")
            src_conn.backup(dst_conn)
        except Exception:
            dst_conn.close()
            src_conn.close()
            tmp_db.unlink(missing_ok=True)
            raise
        else:
            dst_conn.close()
            src_conn.close()
        os.replace(tmp_db, target_db)
        copied = True

    for folder in ("source_objects", "note_attachments", "secrets"):
        src_folder = old_resolved / folder
        if src_folder.is_dir() and not is_link_like(src_folder):
            dst_folder = new_resolved / folder
            shutil.copytree(
                src_folder,
                dst_folder,
                dirs_exist_ok=True,
                symlinks=False,
                ignore=_ignore_symlink_entries,
            )
            copied = True
    return copied


def _storage_paths_config_file() -> Path:
    return PROJECT_ROOT / "data" / "storage_paths.json"


def apply_web_storage_overrides_if_present() -> None:
    """Web 模式下启动时加载已保存的自定义目录配置（不覆盖显式环境变量，不作用于 Sidecar）。"""
    if is_sidecar_mode():
        return
    cfg_path = _storage_paths_config_file()
    if not cfg_path.is_file() or is_link_like(cfg_path):
        return
    try:
        raw = json.loads(cfg_path.read_text(encoding="utf-8"))
        if not isinstance(raw, dict):
            return
    except (OSError, json.JSONDecodeError):
        return

    changed_log = False
    if not os.getenv("KNOWNEXUS_DATA_DIR") and not os.getenv("DATABASE_PATH"):
        d = raw.get("data_dir")
        if isinstance(d, str) and d.strip():
            p = Path(d.strip()).expanduser()
            if p.is_absolute() and not is_link_like(p):
                os.environ["KNOWNEXUS_DATA_DIR"] = str(p)
                config.KNOWNEXUS_DATA_DIR = str(p)
                config.DATABASE_PATH = str(resolve_database_path())
    if not os.getenv(BACKUP_DIR_ENV):
        b = raw.get("backup_dir")
        if isinstance(b, str) and b.strip():
            p = Path(b.strip()).expanduser()
            if p.is_absolute() and not is_link_like(p):
                os.environ[BACKUP_DIR_ENV] = str(p)
    if not os.getenv("KNOWNEXUS_LOG_DIR"):
        l = raw.get("log_dir")
        if isinstance(l, str) and l.strip():
            p = Path(l.strip()).expanduser()
            if p.is_absolute() and not is_link_like(p):
                os.environ["KNOWNEXUS_LOG_DIR"] = str(p)
                config.KNOWNEXUS_LOG_DIR = str(p)
                changed_log = True
    if changed_log:
        setup_logging(force_reconfigure=True)


def _persist_web_storage_overrides(
    data_dir: Path | None,
    backup_dir: Path | None,
    log_dir: Path | None,
) -> None:
    cfg_path = _storage_paths_config_file()
    cfg_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "data_dir": str(data_dir) if data_dir is not None else None,
        "backup_dir": str(backup_dir) if backup_dir is not None else None,
        "log_dir": str(log_dir) if log_dir is not None else None,
    }
    cfg_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


@router.put("/system/storage-paths")
def update_storage_paths(payload: StoragePathsUpdateRequest):
    with database.storage_lock:
        return _update_storage_paths(payload)


def _update_storage_paths(payload: StoragePathsUpdateRequest):
    """自定义数据目录、日志目录与备份目录（Web 模式直接生效并持久化；桌面端优先经由 Tauri 命令编排重启）。"""
    new_data_dir = _validate_custom_directory(payload.data_dir, label="数据目录")
    new_backup_dir = _validate_custom_directory(payload.backup_dir, label="备份目录")
    new_log_dir = _validate_custom_directory(payload.log_dir, label="日志目录")

    effective_data_dir = new_data_dir or resolve_data_dir() or (PROJECT_ROOT / "data").resolve()
    if new_backup_dir is not None:
        if new_backup_dir == effective_data_dir or new_backup_dir.is_relative_to(effective_data_dir):
            raise ApiError("备份目录不能位于数据目录内部，以免恢复时覆盖备份历史", status=400)

    migrated = False
    if payload.data_dir is not None:
        old_db_path = Path(config.DATABASE_PATH).expanduser().resolve()
        old_db_dir = old_db_path.parent
        if new_data_dir is not None:
            if payload.migrate_existing and old_db_dir != new_data_dir:
                try:
                    migrated = _copy_data_dir_non_destructive(
                        old_db_dir,
                        new_data_dir,
                        source_db_path=old_db_path,
                    )
                except (OSError, sqlite3.Error) as exc:
                    raise ApiError(f"迁移现有数据目录失败：{exc}", status=500) from None
            os.environ["KNOWNEXUS_DATA_DIR"] = str(new_data_dir)
            config.KNOWNEXUS_DATA_DIR = str(new_data_dir)
            os.environ.pop("DATABASE_PATH", None)
            config.DATABASE_PATH = str(resolve_database_path())
        else:
            os.environ.pop("KNOWNEXUS_DATA_DIR", None)
            os.environ.pop("DATABASE_PATH", None)
            config.KNOWNEXUS_DATA_DIR = ""
            config.DATABASE_PATH = str(resolve_database_path())
        dependencies.close_graph_runtime()
        database.reset_init_cache()
        init_db()

    if payload.backup_dir is not None:
        if new_backup_dir is not None:
            os.environ[BACKUP_DIR_ENV] = str(new_backup_dir)
        else:
            os.environ.pop(BACKUP_DIR_ENV, None)

    if payload.log_dir is not None:
        if new_log_dir is not None:
            os.environ["KNOWNEXUS_LOG_DIR"] = str(new_log_dir)
            config.KNOWNEXUS_LOG_DIR = str(new_log_dir)
        else:
            os.environ.pop("KNOWNEXUS_LOG_DIR", None)
            config.KNOWNEXUS_LOG_DIR = ""
        setup_logging(force_reconfigure=True)

    if not is_sidecar_mode():
        try:
            _persist_web_storage_overrides(
                resolve_data_dir(),
                Path(os.environ[BACKUP_DIR_ENV]).resolve() if os.environ.get(BACKUP_DIR_ENV) else None,
                Path(os.environ["KNOWNEXUS_LOG_DIR"]).resolve() if os.environ.get("KNOWNEXUS_LOG_DIR") else None,
            )
        except OSError:
            logger.warning("无法持久化 Web 模式目录配置")

    return ok({
        "data_dir": str(resolve_data_dir()) if resolve_data_dir() is not None else str(Path(config.DATABASE_PATH).resolve().parent),
        "database_path": str(Path(config.DATABASE_PATH).expanduser().resolve()),
        "backup_dir": str(resolve_backup_dir()),
        "log_dir": str(resolve_log_dir()) if resolve_log_dir() is not None else None,
        "migrated": migrated,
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

    expected_hash = str(version.get("original_content_hash") or "").strip()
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

    try:
        dependencies.close_graph_runtime()
    except Exception:
        logger.exception("Sidecar shutdown: close_graph_runtime failed")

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


def _parse_semver_tuple(raw: str | None) -> tuple[int, int, int, int]:
    """Parse semver tag like `v0.2.0` or `0.2.1-beta.1` into comparable 4-tuple (stable > prerelease)."""
    cleaned = (raw or "").strip().lstrip("vV")
    m = re.match(r"^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-(.+))?$", cleaned)
    if not m:
        return (0, 0, 0, 0)
    major = int(m.group(1) or 0)
    minor = int(m.group(2) or 0)
    patch = int(m.group(3) or 0)
    is_stable = 0 if m.group(4) else 1
    return (major, minor, patch, is_stable)


@router.get("/system/update-check")
def check_app_update(current_version: str = ""):
    """检查 GitHub Releases 最新正式版本并与当前应用版本对比。"""
    current = (current_version or "").strip().lstrip("vV") or APP_VERSION
    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            resp = client.get(
                GITHUB_LATEST_RELEASE_API,
                headers={
                    "Accept": "application/vnd.github+json",
                    "User-Agent": f"KnowNexus-Desktop/{current}",
                },
            )
        if resp.status_code == 404:
            return ok({
                "current_version": current,
                "latest_version": current,
                "has_update": False,
                "release_url": GITHUB_RELEASES_PAGE,
                "download_url": None,
                "release_notes": "",
                "published_at": None,
                "error": None,
            })
        if resp.status_code >= 400:
            return ok({
                "current_version": current,
                "latest_version": None,
                "has_update": False,
                "release_url": GITHUB_RELEASES_PAGE,
                "download_url": None,
                "release_notes": "",
                "published_at": None,
                "error": f"检查更新失败（GitHub HTTP {resp.status_code}）",
            })
        payload = resp.json()
        tag = str(payload.get("tag_name") or "").strip()
        latest = tag.lstrip("vV")
        assets = payload.get("assets") or []
        download_url = None
        for asset in assets:
            name = str(asset.get("name") or "").lower()
            url = str(asset.get("browser_download_url") or "").strip()
            if url and name.endswith("-setup.exe"):
                download_url = url
                break
        if not download_url:
            for asset in assets:
                name = str(asset.get("name") or "").lower()
                url = str(asset.get("browser_download_url") or "").strip()
                if url and (name.endswith(".exe") or name.endswith(".msi")):
                    download_url = url
                    break
        has_update = bool(latest and _parse_semver_tuple(latest) > _parse_semver_tuple(current))
        return ok({
            "current_version": current,
            "latest_version": latest or current,
            "has_update": has_update,
            "release_url": str(payload.get("html_url") or GITHUB_RELEASES_PAGE),
            "download_url": download_url,
            "release_notes": str(payload.get("body") or "")[:3000],
            "published_at": payload.get("published_at"),
            "error": None,
        })
    except Exception as exc:
        logger.info("检查应用更新请求未完成：%s", exc)
        return ok({
            "current_version": current,
            "latest_version": None,
            "has_update": False,
            "release_url": GITHUB_RELEASES_PAGE,
            "download_url": None,
            "release_notes": "",
            "published_at": None,
            "error": "无法连接 GitHub 发布源，请检查网络或手动访问 Releases 页面。",
        })
