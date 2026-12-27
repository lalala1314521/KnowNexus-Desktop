"""受管资料联合备份与隔离恢复。

备份由一致的 SQLite 在线快照、被引用的原件对象和 SHA-256 清单组成。
恢复只写入全新的目标目录，绝不覆盖现有数据库或对象目录。
可手动运行：``uv run python -m app.services.source_backup create <目录>``；
``uv run python -m app.services.source_backup restore <备份目录> <新目录>``。
也可由 ``/api/v1/system/backup*`` 路由复用创建、列表与校验能力（恢复编排不在服务内）。
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sqlite3
import stat
import tempfile
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from uuid import uuid4

from app.config import PROJECT_ROOT, config


MANIFEST_NAME = "manifest.json"
VERIFY_STATE_NAME = "verify_state.json"
BACKUP_SCHEMA_VERSION = 1
BACKUP_DIR_ENV = "KNOWNEXUS_BACKUP_DIR"
BACKUP_LABEL_MAX_LENGTH = 120
_FILE_ATTRIBUTE_REPARSE_POINT = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
_BACKUP_ID_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}")
_NOTE_ATTACHMENTS_DIR_NAME = "note_attachments"
_PRESERVED_SHELL_FILES = ("preferences.json", "window-state.json", "recent.json")


def _is_safe_attachment_relpath(relpath: str) -> bool:
    """校验笔记附件相对路径，阻断 zip-slip、绝对路径、反斜杠、驱动器前缀与隐藏文件。"""
    if not isinstance(relpath, str) or not relpath:
        return False
    if "\x00" in relpath or "\\" in relpath or relpath.startswith("/"):
        return False
    if PurePosixPath(relpath).is_absolute() or Path(relpath).is_absolute():
        return False
    parts = relpath.split("/")
    for part in parts:
        if not part or part in {".", ".."} or part.startswith(".") or ":" in part:
            return False
    return True


def _safe_child_path(root: Path, relpath: str) -> Path:
    """在根目录内安全解析相对路径并确保无路径穿越与符号链接逃逸。"""
    if not _is_safe_attachment_relpath(relpath):
        raise BackupError(f"笔记附件路径不安全：{relpath}")
    resolved_root = root.resolve()
    current = root
    for part in relpath.split("/"):
        current = current / part
        if current.exists() and is_link_like(current):
            raise BackupError(f"笔记附件路径包含符号链接：{relpath}")
    resolved_target = current.resolve()
    if resolved_target == resolved_root or not resolved_target.is_relative_to(resolved_root):
        raise BackupError(f"笔记附件路径越界：{relpath}")
    return current


def _scan_note_attachments(attachments_dir: Path) -> dict[str, dict]:
    """扫描数据目录下的 note_attachments/ 并计算全部普通文件的 SHA-256 与大小。"""
    if not attachments_dir.exists():
        return {}
    if is_link_like(attachments_dir) or not attachments_dir.is_dir():
        raise BackupError("笔记附件目录不能是符号链接或非目录")
    records: dict[str, dict] = {}
    for current, dirnames, filenames in os.walk(attachments_dir, followlinks=False):
        current_path = Path(current)
        for dirname in list(dirnames):
            sub_dir = current_path / dirname
            if is_link_like(sub_dir):
                raise BackupError(f"笔记附件目录含有符号链接：{dirname}")
            if dirname.startswith("."):
                dirnames.remove(dirname)
        for filename in sorted(filenames):
            if filename.startswith(".") and filename.endswith(".tmp"):
                continue
            file_path = current_path / filename
            if is_link_like(file_path) or not file_path.is_file():
                raise BackupError(f"笔记附件目录含有符号链接或非普通文件：{filename}")
            rel_posix = file_path.relative_to(attachments_dir).as_posix()
            if not _is_safe_attachment_relpath(rel_posix):
                raise BackupError(f"笔记附件路径不安全：{rel_posix}")
            records[rel_posix] = {
                "sha256": _hash_file(file_path),
                "size": file_path.stat().st_size,
            }
    return records


def _parse_manifest_attachments(manifest: dict) -> dict[str, dict] | None:
    """解析清单中的 note_attachments；旧版不含该字段时返回 None 以保持向后兼容。"""
    if _NOTE_ATTACHMENTS_DIR_NAME not in manifest:
        return None
    raw_items = manifest.get(_NOTE_ATTACHMENTS_DIR_NAME)
    if not isinstance(raw_items, list):
        raise BackupError("备份清单的笔记附件列表格式无效")
    attachments: dict[str, dict] = {}
    for item in raw_items:
        if not isinstance(item, dict):
            raise BackupError("备份清单含有无效的笔记附件项")
        name = item.get("name")
        digest = item.get("sha256")
        size = item.get("size")
        if (
            not isinstance(name, str)
            or not _is_safe_attachment_relpath(name)
            or name in attachments
            or not isinstance(digest, str)
            or len(digest) != 64
            or any(ch not in "0123456789abcdef" for ch in digest)
            or type(size) is not int
            or size < 0
        ):
            raise BackupError("备份清单含有无效或重复的笔记附件项")
        attachments[name] = {"sha256": digest, "size": size}
    return attachments


def _copy_preserved_attachments(existing_dir: Path, staging_root: Path) -> None:
    """恢复旧版不含 note_attachments 字段的备份时，安全保留现有数据目录中的笔记附件。"""
    if not existing_dir.is_dir() or is_link_like(existing_dir):
        return
    staged_attachments = staging_root / _NOTE_ATTACHMENTS_DIR_NAME
    staged_attachments.mkdir(exist_ok=True)
    for current, dirnames, filenames in os.walk(existing_dir, followlinks=False):
        current_path = Path(current)
        dirnames[:] = [
            name for name in dirnames
            if not name.startswith(".") and not is_link_like(current_path / name)
        ]
        for filename in sorted(filenames):
            if filename.startswith("."):
                continue
            src_file = current_path / filename
            if is_link_like(src_file) or not src_file.is_file():
                continue
            rel_posix = src_file.relative_to(existing_dir).as_posix()
            if not _is_safe_attachment_relpath(rel_posix):
                continue
            dst_file = _safe_child_path(staged_attachments, rel_posix)
            dst_file.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src_file, dst_file)


class BackupError(ValueError):
    """备份不完整、损坏，或恢复目标不满足安全条件。"""


def _hash_file(path: Path) -> str:
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _normalize_label(label: str | None) -> str | None:
    """规范化用户提供的备份标签；空标签按未命名处理，非法标签直接拒绝。"""
    if label is None:
        return None
    if not isinstance(label, str):
        raise BackupError("备份标签必须是字符串")
    normalized = label.strip()
    if not normalized:
        return None
    if len(normalized) > BACKUP_LABEL_MAX_LENGTH:
        raise BackupError(f"备份标签不能超过 {BACKUP_LABEL_MAX_LENGTH} 个字符")
    if any(ord(char) < 32 or ord(char) == 127 for char in normalized):
        raise BackupError("备份标签不能包含控制字符")
    return normalized


def _file_mtime_iso(path: Path) -> str:
    try:
        return datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc).isoformat(timespec="seconds")
    except OSError:
        return _utc_now_iso()


def _directory_size(directory: Path) -> int:
    """统计目录内普通文件总字节数；不跟随符号链接，避免越界读取。"""
    total = 0
    for current, dirnames, filenames in os.walk(directory, followlinks=False):
        current_path = Path(current)
        dirnames[:] = [
            name for name in dirnames if not (current_path / name).is_symlink()
        ]
        for name in filenames:
            file_path = current_path / name
            if file_path.is_symlink():
                continue
            try:
                total += file_path.stat().st_size
            except OSError:
                continue
    return total


def is_link_like(path: Path) -> bool:
    """判断路径是否符号链接或 Windows 重解析点（目录联接），备份边界不得跟随。"""
    try:
        if path.is_symlink():
            return True
        attributes = path.lstat().st_file_attributes
    except (AttributeError, OSError):
        return False
    return bool(attributes & _FILE_ATTRIBUTE_REPARSE_POINT)


def resolve_backup_dir() -> Path:
    """解析联合备份根目录：显式 ``KNOWNEXUS_BACKUP_DIR`` 优先，开发态回退 <repo>/data/backups。

    备份根目录独立于数据目录，恢复替换数据目录时不会连带丢失备份历史。
    本函数只解析路径，不创建目录、不读取用户数据。
    """
    raw = (os.getenv(BACKUP_DIR_ENV, "") or "").strip()
    if raw:
        return Path(raw).expanduser().resolve()
    return PROJECT_ROOT / "data" / "backups"


def new_backup_id(moment: datetime | None = None) -> str:
    """生成按时序可排序且全局唯一的备份目录 ID。"""
    precise = moment or datetime.now(timezone.utc)
    if precise.tzinfo is None:
        precise = precise.replace(tzinfo=timezone.utc)
    return f"backup-{precise.astimezone(timezone.utc):%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}"


def is_safe_backup_id(backup_id: str) -> bool:
    """备份 ID 只允许备份根目录内的一级目录名，拒绝路径分隔符与 ``.``/``..``。"""
    return bool(
        isinstance(backup_id, str)
        and backup_id not in {".", ".."}
        and _BACKUP_ID_PATTERN.fullmatch(backup_id)
    )


def _sqlite_check(path: Path) -> None:
    try:
        with closing(sqlite3.connect(path)) as conn:
            integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
            foreign_key_errors = conn.execute("PRAGMA foreign_key_check").fetchall()
    except sqlite3.DatabaseError as exc:
        raise BackupError(f"SQLite 数据库无法读取：{exc}") from exc
    if integrity != "ok":
        raise BackupError(f"SQLite integrity_check 失败：{integrity}")
    if foreign_key_errors:
        raise BackupError(f"SQLite 外键检查发现 {len(foreign_key_errors)} 项问题")


def _database_objects(database: Path) -> dict[str, dict]:
    try:
        with closing(sqlite3.connect(database)) as conn:
            rows = conn.execute(
                "SELECT object_key, content_hash, original_size FROM source_versions "
                "WHERE object_key IS NOT NULL AND object_key <> ''"
            ).fetchall()
    except sqlite3.DatabaseError as exc:
        raise BackupError(f"读取资料对象索引失败：{exc}") from exc

    objects: dict[str, dict] = {}
    for key, digest, size in rows:
        if (not isinstance(key, str) or not key or Path(key).name != key
                or key in {".", ".."} or not isinstance(digest, str)
                or len(digest) != 64 or any(ch not in "0123456789abcdef" for ch in digest)):
            raise BackupError("数据库含有不安全或无效的资料对象索引")
        if key != digest and not key.startswith(f"{digest}."):
            raise BackupError(f"对象名称与数据库散列不匹配：{key}")
        previous = objects.get(key)
        record = {"sha256": digest, "size": int(size or 0)}
        if previous is not None and previous != record:
            raise BackupError(f"对象 {key} 被数据库以冲突的散列或大小引用")
        objects[key] = record
    return objects


def create_backup(
    destination: str | Path,
    *,
    database_path: str | Path | None = None,
    label: str | None = None,
) -> dict:
    """创建新目录形式的联合备份；源数据库及对象缺失/损坏时拒绝生成不完整备份。"""
    normalized_label = _normalize_label(label)
    created_at = _utc_now_iso()
    database = Path(database_path or config.DATABASE_PATH).expanduser().resolve()
    if not database.is_file():
        raise BackupError("找不到 SQLite 数据库")

    target = Path(destination).expanduser().resolve()
    object_dir = database.parent / "source_objects"
    attachments_dir = database.parent / _NOTE_ATTACHMENTS_DIR_NAME
    if target.exists():
        raise BackupError("备份目标已存在；请指定一个全新的目录")
    if (
        target == database.parent
        or target.is_relative_to(object_dir.resolve())
        or target.is_relative_to(attachments_dir.resolve())
    ):
        raise BackupError("备份目标不能位于数据库目录、原件对象目录或附件目录内")

    target.parent.mkdir(parents=True, exist_ok=True)
    stage = target.with_name(f".{target.name}.staging-{uuid4().hex}")
    stage.mkdir()
    try:
        db_snapshot = stage / database.name
        source = sqlite3.connect(database)
        snapshot = sqlite3.connect(db_snapshot)
        try:
            source.backup(snapshot)
        finally:
            snapshot.close()
            source.close()
        _sqlite_check(db_snapshot)

        references = _database_objects(db_snapshot)
        copied_objects: list[dict] = []
        object_snapshot = stage / "source_objects"
        object_snapshot.mkdir()
        stored_objects: dict[str, dict] = {}
        if object_dir.exists():
            for original in object_dir.iterdir():
                if original.name.startswith(".") and original.name.endswith(".tmp"):
                    # 崩溃遗留的写入暂存文件不是已提交的原件对象。
                    continue
                if original.is_symlink() or not original.is_file():
                    raise BackupError("原件对象目录含有目录或符号链接")
                if not re.fullmatch(r"[0-9a-f]{64}(?:\.[a-z0-9]{1,10})?", original.name):
                    raise BackupError(f"原件对象目录含有无法识别的文件：{original.name}")
                digest = _hash_file(original)
                if original.name != digest and not original.name.startswith(f"{digest}."):
                    raise BackupError(f"原件对象文件名与内容散列不匹配：{original.name}")
                stored_objects[original.name] = {
                    "sha256": digest,
                    "size": original.stat().st_size,
                }
        for key, record in references.items():
            if stored_objects.get(key) != record:
                if key not in stored_objects:
                    raise BackupError(f"原件对象缺失或不是普通文件：{key}")
                raise BackupError(f"原件对象与数据库散列不一致：{key}")
        for key, record in sorted(stored_objects.items()):
            original = object_dir / key
            copied = object_snapshot / key
            shutil.copyfile(original, copied)
            if copied.stat().st_size != record["size"] or _hash_file(copied) != record["sha256"]:
                raise BackupError(f"备份中的原件对象校验失败：{key}")
            copied_objects.append({"key": key, **record})

        stored_attachments = _scan_note_attachments(attachments_dir)
        copied_attachments: list[dict] = []
        attachments_snapshot = stage / _NOTE_ATTACHMENTS_DIR_NAME
        attachments_snapshot.mkdir()
        for rel_name, record in sorted(stored_attachments.items()):
            original = _safe_child_path(attachments_dir, rel_name)
            copied = _safe_child_path(attachments_snapshot, rel_name)
            copied.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(original, copied)
            if copied.stat().st_size != record["size"] or _hash_file(copied) != record["sha256"]:
                raise BackupError(f"备份中的笔记附件校验失败：{rel_name}")
            copied_attachments.append({"name": rel_name, **record})

        manifest = {
            "schema_version": BACKUP_SCHEMA_VERSION,
            "created_at": created_at,
            "label": normalized_label,
            "database_name": database.name,
            "database_sha256": _hash_file(db_snapshot),
            "objects": copied_objects,
            _NOTE_ATTACHMENTS_DIR_NAME: copied_attachments,
        }
        (stage / MANIFEST_NAME).write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        os.replace(stage, target)
    except Exception:
        shutil.rmtree(stage, ignore_errors=True)
        raise

    return {
        "path": str(target),
        "database": database.name,
        "object_count": len(stored_objects),
        "attachment_count": len(copied_attachments),
        "database_sha256": manifest["database_sha256"],
        "created_at": created_at,
        "label": normalized_label,
    }


def _read_manifest(backup: Path) -> tuple[dict, Path, Path]:
    manifest_path = backup / MANIFEST_NAME
    if not backup.is_dir() or manifest_path.is_symlink() or not manifest_path.is_file():
        raise BackupError("备份目录缺少有效 manifest.json")
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise BackupError(f"备份清单无法读取：{exc}") from exc
    if not isinstance(manifest, dict):
        raise BackupError("备份清单格式无效")
    if type(manifest.get("schema_version")) is not int or manifest["schema_version"] != BACKUP_SCHEMA_VERSION:
        raise BackupError("不支持此备份清单版本")
    database_name = manifest.get("database_name")
    database_hash = manifest.get("database_sha256")
    if (not isinstance(database_name, str) or not database_name
            or Path(database_name).name != database_name or database_name in {".", ".."}
            or not isinstance(database_hash, str) or len(database_hash) != 64
            or any(ch not in "0123456789abcdef" for ch in database_hash)):
        raise BackupError("备份清单的数据库路径或散列无效")
    objects = manifest.get("objects")
    if not isinstance(objects, list):
        raise BackupError("备份清单缺少对象列表")
    seen: set[str] = set()
    for item in objects:
        if not isinstance(item, dict):
            raise BackupError("备份清单含有无效对象项")
        key, digest, size = item.get("key"), item.get("sha256"), item.get("size")
        if (not isinstance(key, str) or not key or Path(key).name != key
                or key in {".", ".."} or key in seen
                or not re.fullmatch(r"[0-9a-f]{64}(?:\.[a-z0-9]{1,10})?", key)
                or not isinstance(digest, str) or len(digest) != 64
                or any(ch not in "0123456789abcdef" for ch in digest)
                or not isinstance(size, int) or size < 0):
            raise BackupError("备份清单含有无效或重复的对象项")
        seen.add(key)
    _parse_manifest_attachments(manifest)
    return manifest, backup / database_name, backup / "source_objects"


def inspect_backup(backup_path: str | Path) -> dict:
    """严格读取备份清单，返回创建接口所需的元数据（不逐字节校验对象文件）。"""
    backup = Path(backup_path).expanduser().resolve()
    manifest, database_file, _objects_dir = _read_manifest(backup)
    created_at = manifest.get("created_at")
    label = manifest.get("label")
    try:
        database_bytes = (
            database_file.stat().st_size
            if database_file.is_file() and not is_link_like(database_file)
            else 0
        )
        manifest_sha256 = _hash_file(backup / MANIFEST_NAME)
    except OSError as exc:
        raise BackupError(f"读取备份元数据失败：{exc}") from exc
    return {
        "database_name": manifest["database_name"],
        "database_sha256": manifest["database_sha256"],
        "database_bytes": database_bytes,
        "object_count": len(manifest["objects"]),
        "manifest_sha256": manifest_sha256,
        "created_at": created_at if isinstance(created_at, str) and created_at.strip() else None,
        "label": label if isinstance(label, str) and label.strip() else None,
    }


def verify_backup(backup_path: str | Path) -> dict:
    """校验备份清单结构、数据库与全部原件对象的散列，返回可读错误而不是抛异常。

    该结果同时用于“校验”接口和后续离线恢复的门禁。``checked_files`` 表示实际完成
    散列比对的文件数量；``ok`` 仅在没有任何错误时为真。
    """
    backup = Path(backup_path).expanduser().resolve()
    errors: list[str] = []
    report: dict = {
        "ok": False,
        "errors": errors,
        "checked_files": 0,
        "object_count": 0,
        "attachment_count": 0,
        "database_bytes": 0,
        "created_at": None,
        "manifest_sha256": None,
    }
    try:
        manifest, database_file, objects_dir = _read_manifest(backup)
    except BackupError as exc:
        errors.append(str(exc))
        return report

    manifest_attachments = _parse_manifest_attachments(manifest)
    report["object_count"] = len(manifest["objects"])
    report["attachment_count"] = len(manifest_attachments) if manifest_attachments is not None else 0
    created_at = manifest.get("created_at")
    if isinstance(created_at, str) and created_at.strip():
        report["created_at"] = created_at.strip()
    try:
        report["manifest_sha256"] = _hash_file(backup / MANIFEST_NAME)
    except OSError as exc:
        errors.append(f"无法读取备份清单文件：{exc}")

    database_hash_matches = False
    if is_link_like(database_file) or not database_file.is_file():
        errors.append("备份数据库文件缺失或不是普通文件")
    else:
        try:
            actual_database_hash = _hash_file(database_file)
            report["database_bytes"] = database_file.stat().st_size
        except OSError as exc:
            errors.append(f"备份数据库文件无法读取：{exc}")
        else:
            report["checked_files"] += 1
            database_hash_matches = actual_database_hash == manifest["database_sha256"]
            if not database_hash_matches:
                errors.append("备份数据库散列与清单不一致")

    manifest_objects = {
        item["key"]: {"sha256": item["sha256"], "size": item["size"]}
        for item in manifest["objects"]
    }
    if manifest_objects:
        if is_link_like(objects_dir) or not objects_dir.is_dir():
            errors.append("备份缺少原件对象目录")
        else:
            try:
                entries = {entry.name: entry for entry in objects_dir.iterdir()}
            except OSError as exc:
                errors.append(f"备份对象目录无法读取：{exc}")
                entries = {}
            for name in sorted(entries):
                if name not in manifest_objects:
                    errors.append(f"备份对象目录含有清单未列出的文件：{name}")
            for key, record in manifest_objects.items():
                path = objects_dir / key
                if is_link_like(path) or not path.is_file():
                    errors.append(f"备份原件对象缺失或不是普通文件：{key}")
                    continue
                try:
                    size = path.stat().st_size
                    digest = _hash_file(path)
                except OSError as exc:
                    errors.append(f"备份原件对象无法读取：{key}（{exc}）")
                    continue
                report["checked_files"] += 1
                if size != record["size"]:
                    errors.append(f"备份原件对象大小与清单不一致：{key}")
                if digest != record["sha256"]:
                    errors.append(f"备份原件对象散列与清单不一致：{key}")

    if manifest_attachments is not None:
        attachments_dir = backup / _NOTE_ATTACHMENTS_DIR_NAME
        if manifest_attachments:
            if is_link_like(attachments_dir) or not attachments_dir.is_dir():
                errors.append("备份缺少笔记附件目录")
            else:
                actual_attachments: set[str] = set()
                for current, dirnames, filenames in os.walk(attachments_dir, followlinks=False):
                    current_path = Path(current)
                    for dirname in list(dirnames):
                        sub_dir = current_path / dirname
                        if is_link_like(sub_dir):
                            errors.append(f"备份笔记附件目录含有符号链接：{dirname}")
                            dirnames.remove(dirname)
                    for filename in sorted(filenames):
                        file_path = current_path / filename
                        rel_posix = file_path.relative_to(attachments_dir).as_posix()
                        if is_link_like(file_path) or not file_path.is_file():
                            errors.append(f"备份笔记附件含有符号链接或非普通文件：{rel_posix}")
                            continue
                        actual_attachments.add(rel_posix)
                for extra in sorted(actual_attachments - set(manifest_attachments)):
                    errors.append(f"备份笔记附件目录含有清单未列出的文件：{extra}")
                for rel_name, record in sorted(manifest_attachments.items()):
                    try:
                        path = _safe_child_path(attachments_dir, rel_name)
                    except BackupError as exc:
                        errors.append(str(exc))
                        continue
                    if is_link_like(path) or not path.is_file():
                        errors.append(f"备份笔记附件缺失或不是普通文件：{rel_name}")
                        continue
                    try:
                        size = path.stat().st_size
                        digest = _hash_file(path)
                    except OSError as exc:
                        errors.append(f"备份笔记附件无法读取：{rel_name}（{exc}）")
                        continue
                    report["checked_files"] += 1
                    if size != record["size"]:
                        errors.append(f"备份笔记附件大小与清单不一致：{rel_name}")
                    if digest != record["sha256"]:
                        errors.append(f"备份笔记附件散列与清单不一致：{rel_name}")
        elif attachments_dir.exists():
            if is_link_like(attachments_dir) or not attachments_dir.is_dir():
                errors.append("备份笔记附件目录无效")
            else:
                for current, dirnames, filenames in os.walk(attachments_dir, followlinks=False):
                    current_path = Path(current)
                    for dirname in list(dirnames):
                        if is_link_like(current_path / dirname):
                            errors.append(f"备份笔记附件目录含有符号链接：{dirname}")
                            dirnames.remove(dirname)
                    for filename in sorted(filenames):
                        rel_posix = (current_path / filename).relative_to(attachments_dir).as_posix()
                        errors.append(f"备份笔记附件目录含有清单未列出的文件：{rel_posix}")

    if database_hash_matches:
        # 数据库引用与清单一致性属于恢复前置条件；数据库散列不可信时不再叠加判断。
        try:
            references = _database_objects(database_file)
        except BackupError as exc:
            errors.append(str(exc))
        else:
            for key, record in references.items():
                if manifest_objects.get(key) != record:
                    errors.append(f"备份清单缺少数据库引用的原件对象或散列不一致：{key}")

    report["ok"] = not errors
    report["verified_at"] = None
    if report["ok"] and report.get("manifest_sha256"):
        verified_at = _utc_now_iso()
        _write_verified_at(backup, str(report["manifest_sha256"]), verified_at)
        report["verified_at"] = verified_at
    return report


def _write_verified_at(backup: Path, manifest_sha256: str, verified_at: str) -> None:
    """Persist last successful verification timestamp outside manifest.json."""
    state_path = backup / VERIFY_STATE_NAME
    if is_link_like(state_path):
        return
    try:
        payload = {
            "verified_at": verified_at,
            "manifest_sha256": manifest_sha256,
        }
        tmp = backup / f".{VERIFY_STATE_NAME}.tmp"
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, state_path)
    except OSError:
        # Read-only backup media must not turn a valid verification into an error.
        return


def _read_verified_at(backup: Path, manifest_path: Path) -> str | None:
    state_path = backup / VERIFY_STATE_NAME
    if is_link_like(state_path) or not state_path.is_file():
        return None
    try:
        state = json.loads(state_path.read_text(encoding="utf-8"))
        if not isinstance(state, dict):
            return None
        recorded_hash = state.get("manifest_sha256")
        verified_at = state.get("verified_at")
        if not isinstance(recorded_hash, str) or not isinstance(verified_at, str) or not verified_at.strip():
            return None
        if _hash_file(manifest_path) != recorded_hash:
            return None
        return verified_at.strip()
    except (OSError, json.JSONDecodeError):
        return None


def list_backups(root: str | Path | None = None) -> list[dict]:
    """列出备份根目录中的联合备份，按创建时间倒序返回大小与时间。

    只扫描一层子目录；隐藏目录、符号链接与非备份目录被跳过。清单损坏的目录仍会
    列出（大小/时间取文件系统信息，对象数按可解析字段得出），交由校验接口报告错误。
    """
    backup_root = (
        Path(root).expanduser().resolve() if root is not None else resolve_backup_dir()
    )
    try:
        if not backup_root.is_dir():
            return []
        entries = sorted(backup_root.iterdir(), key=lambda entry: entry.name)
    except OSError as exc:
        raise BackupError(f"读取备份目录失败：{exc}") from exc

    items: list[dict] = []
    for entry in entries:
        if entry.name.startswith("."):
            continue
        if is_link_like(entry) or not entry.is_dir():
            continue
        manifest_path = entry / MANIFEST_NAME
        if is_link_like(manifest_path) or not manifest_path.is_file():
            continue
        created_at: str | None = None
        label: str | None = None
        object_count = 0
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            manifest = None
        if isinstance(manifest, dict):
            raw_created_at = manifest.get("created_at")
            if isinstance(raw_created_at, str) and raw_created_at.strip():
                created_at = raw_created_at.strip()
            raw_label = manifest.get("label")
            if isinstance(raw_label, str) and raw_label.strip():
                label = raw_label.strip()
            objects = manifest.get("objects")
            if isinstance(objects, list):
                object_count = len(objects)
        if created_at is None:
            created_at = _file_mtime_iso(manifest_path)
        try:
            size_bytes = _directory_size(entry)
        except OSError:
            size_bytes = 0
        verified_at = _read_verified_at(entry, manifest_path)
        items.append({
            "id": entry.name,
            "path": str(entry),
            "created_at": created_at,
            "size_bytes": size_bytes,
            "verified_at": verified_at,
            "label": label,
            "object_count": object_count,
        })

    items.sort(key=lambda item: (item["created_at"] or "", item["id"]), reverse=True)
    return items


def restore_backup(backup_path: str | Path, destination: str | Path) -> dict:
    """验证清单、数据库和全部对象后恢复到不存在的新目录，不改动源备份。"""
    backup = Path(backup_path).expanduser().resolve()
    manifest, source_db, source_objects = _read_manifest(backup)
    target = Path(destination).expanduser().resolve()
    if target.exists():
        raise BackupError("恢复目标已存在；为保护现有资料，只能恢复到全新目录")
    if target == backup or target.is_relative_to(backup):
        raise BackupError("恢复目标不能位于备份目录内")
    if source_db.is_symlink() or not source_db.is_file():
        raise BackupError("备份数据库文件缺失或不是普通文件")
    if _hash_file(source_db) != manifest["database_sha256"]:
        raise BackupError("备份数据库散列与清单不一致")
    _sqlite_check(source_db)

    manifest_objects = {
        item["key"]: {"sha256": item["sha256"], "size": item["size"]}
        for item in manifest["objects"]
    }
    references = _database_objects(source_db)
    if any(manifest_objects.get(key) != record for key, record in references.items()):
        raise BackupError("备份清单缺少数据库引用的资料对象或散列不一致")
    if not source_objects.is_dir() or source_objects.is_symlink():
        if manifest_objects:
            raise BackupError("备份缺少原件对象目录")
    else:
        actual_files = {path.name for path in source_objects.iterdir() if path.is_file() and not path.is_symlink()}
        if actual_files != set(manifest_objects):
            raise BackupError("备份对象文件与清单不一致")
        if any(path.is_symlink() or not path.is_file() for path in source_objects.iterdir()):
            raise BackupError("备份对象目录含有目录或符号链接")
    for key, record in manifest_objects.items():
        path = source_objects / key
        if path.stat().st_size != record["size"] or _hash_file(path) != record["sha256"]:
            raise BackupError(f"备份原件对象校验失败：{key}")

    manifest_attachments = _parse_manifest_attachments(manifest)
    source_attachments = backup / _NOTE_ATTACHMENTS_DIR_NAME
    if manifest_attachments is not None:
        if not source_attachments.is_dir() or is_link_like(source_attachments):
            if manifest_attachments:
                raise BackupError("备份缺少笔记附件目录")
        else:
            actual_attachments = _scan_note_attachments(source_attachments)
            if set(actual_attachments) != set(manifest_attachments):
                raise BackupError("备份笔记附件文件与清单不一致")
            for rel_name, record in manifest_attachments.items():
                if actual_attachments.get(rel_name) != record:
                    raise BackupError(f"备份笔记附件校验失败：{rel_name}")

    target.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix=f".{target.name}.restore-", dir=target.parent))
    try:
        db_path = stage / manifest["database_name"]
        shutil.copyfile(source_db, db_path)
        object_target = stage / "source_objects"
        object_target.mkdir()
        for key in manifest_objects:
            shutil.copyfile(source_objects / key, object_target / key)
        if manifest_attachments is not None:
            attachments_target = stage / _NOTE_ATTACHMENTS_DIR_NAME
            attachments_target.mkdir()
            for rel_name, record in sorted(manifest_attachments.items()):
                src_att = _safe_child_path(source_attachments, rel_name)
                dst_att = _safe_child_path(attachments_target, rel_name)
                dst_att.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src_att, dst_att)
                if dst_att.stat().st_size != record["size"] or _hash_file(dst_att) != record["sha256"]:
                    raise BackupError(f"恢复后的笔记附件校验失败：{rel_name}")
        _sqlite_check(db_path)
        if _database_objects(db_path) != references:
            raise BackupError("恢复后的数据库资料对象索引不一致")
        os.replace(stage, target)
    except Exception:
        shutil.rmtree(stage, ignore_errors=True)
        raise

    return {
        "path": str(target),
        "database_path": str(target / manifest["database_name"]),
        "object_count": len(manifest_objects),
        "attachment_count": len(manifest_attachments) if manifest_attachments is not None else 0,
        "database_sha256": manifest["database_sha256"],
    }


def prepare_restore_staging(
    backup_path: str | Path,
    data_dir: str | Path,
    *,
    progress_cb=None,
) -> dict:
    """校验备份、检查磁盘空间并解包到与 data_dir 同级的 `.knownexus-restore-<ts>` 目录。

    不改动现有 data_dir；保留 data_dir/secrets（若存在且非符号链接）使已加密密钥在替换后仍可解密。
    """
    def _emit(phase: str, bytes_done: int, bytes_total: int, message: str) -> None:
        if progress_cb is not None:
            progress_cb(phase, bytes_done, bytes_total, message)

    backup = Path(backup_path).expanduser().resolve()
    target_data_dir = Path(data_dir).expanduser().resolve()
    parent = target_data_dir.parent

    _emit("verifying", 0, 0, "正在校验备份清单、数据库与全部原件散列…")
    report = verify_backup(backup)
    if not report.get("ok"):
        first_err = (report.get("errors") or ["备份校验失败"])[0]
        raise BackupError(f"备份校验未通过，已取消恢复：{first_err}")

    manifest, source_db, source_objects = _read_manifest(backup)
    manifest_objects = {
        item["key"]: {"sha256": item["sha256"], "size": item["size"]}
        for item in manifest["objects"]
    }
    manifest_attachments = _parse_manifest_attachments(manifest)
    source_attachments = backup / _NOTE_ATTACHMENTS_DIR_NAME
    db_size = source_db.stat().st_size
    attachment_bytes = (
        sum(item["size"] for item in manifest_attachments.values())
        if manifest_attachments is not None
        else 0
    )
    existing_attachments = target_data_dir / _NOTE_ATTACHMENTS_DIR_NAME
    preserved_attachment_bytes = (
        _directory_size(existing_attachments)
        if manifest_attachments is None and existing_attachments.is_dir() and not is_link_like(existing_attachments)
        else 0
    )
    preserved_shell_bytes = sum(
        (target_data_dir / name).stat().st_size
        for name in _PRESERVED_SHELL_FILES
        if (target_data_dir / name).is_file() and not is_link_like(target_data_dir / name)
    )
    total_bytes = db_size + sum(item["size"] for item in manifest_objects.values()) + attachment_bytes
    required_bytes = int((total_bytes + preserved_attachment_bytes + preserved_shell_bytes) * 1.2) + 4 * 1024 * 1024

    parent.mkdir(parents=True, exist_ok=True)
    free_bytes = shutil.disk_usage(parent).free
    if free_bytes < required_bytes:
        raise BackupError(
            f"磁盘可用空间不足（需要至少 {required_bytes // (1024 * 1024)} MB，当前可用 {free_bytes // (1024 * 1024)} MB）"
        )

    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    staging = parent / f".knownexus-restore-{ts}-{uuid4().hex[:8]}"
    staging.mkdir(parents=False, exist_ok=False)

    bytes_done = 0
    files_copied = 0
    total_files = 1 + len(manifest_objects) + (len(manifest_attachments) if manifest_attachments is not None else 0)
    try:
        _emit("staging", bytes_done, total_bytes, "正在复制数据库快照到暂存目录…")
        staged_db = staging / manifest["database_name"]
        shutil.copyfile(source_db, staged_db)
        bytes_done += db_size
        files_copied += 1

        staged_objects = staging / "source_objects"
        staged_objects.mkdir()
        for key, record in manifest_objects.items():
            _emit("staging", bytes_done, total_bytes, f"正在复制原件对象 ({files_copied}/{total_files})…")
            src_obj = source_objects / key
            dst_obj = staged_objects / key
            shutil.copyfile(src_obj, dst_obj)
            if dst_obj.stat().st_size != record["size"] or _hash_file(dst_obj) != record["sha256"]:
                raise BackupError(f"暂存原件校验失败：{key}")
            bytes_done += record["size"]
            files_copied += 1

        if manifest_attachments is not None:
            staged_attachments = staging / _NOTE_ATTACHMENTS_DIR_NAME
            staged_attachments.mkdir()
            for rel_name, record in sorted(manifest_attachments.items()):
                _emit("staging", bytes_done, total_bytes, f"正在复制笔记附件 ({files_copied}/{total_files})…")
                src_att = _safe_child_path(source_attachments, rel_name)
                dst_att = _safe_child_path(staged_attachments, rel_name)
                dst_att.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src_att, dst_att)
                if dst_att.stat().st_size != record["size"] or _hash_file(dst_att) != record["sha256"]:
                    raise BackupError(f"暂存笔记附件校验失败：{rel_name}")
                bytes_done += record["size"]
                files_copied += 1
        else:
            # 向后兼容旧版不含 note_attachments 字段的备份包：保留现有数据目录中的笔记图片附件。
            _copy_preserved_attachments(existing_attachments, staging)

        # Preserve local vault encryption key so restored model_profiles remain decryptable.
        existing_secrets = target_data_dir / "secrets"
        if existing_secrets.is_dir() and not is_link_like(existing_secrets):
            staged_secrets = staging / "secrets"
            staged_secrets.mkdir(exist_ok=True)
            for secret_file in existing_secrets.iterdir():
                if secret_file.is_file() and not is_link_like(secret_file):
                    shutil.copyfile(secret_file, staged_secrets / secret_file.name)

        # Preserve desktop shell state files when data_dir shares app_config_dir (default Windows AppData).
        for shell_name in _PRESERVED_SHELL_FILES:
            shell_src = target_data_dir / shell_name
            if shell_src.is_file() and not is_link_like(shell_src):
                shutil.copyfile(shell_src, staging / shell_name)

        _emit("checking", bytes_done, total_bytes, "正在复核暂存数据库完整性…")
        _sqlite_check(staged_db)
        references = _database_objects(staged_db)
        if any(manifest_objects.get(key) != record for key, record in references.items()):
            raise BackupError("暂存数据库的原件对象索引与清单不一致")
        _emit("staged", total_bytes, total_bytes, "恢复暂存目录已就绪，等待重启切换…")
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise

    return {
        "staging": str(staging),
        "bytes": bytes_done,
        "files": files_copied,
        "database_name": manifest["database_name"],
        "attachment_count": len(manifest_attachments) if manifest_attachments is not None else 0,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Learning Context Agent 资料库联合备份/恢复")
    subparsers = parser.add_subparsers(dest="command", required=True)
    create = subparsers.add_parser("create", help="备份当前 SQLite 数据库与资料原件")
    create.add_argument("destination", help="一个尚不存在的备份目录")
    restore = subparsers.add_parser("restore", help="验证后恢复到新的隔离目录")
    restore.add_argument("backup", help="联合备份目录")
    restore.add_argument("destination", help="一个尚不存在的恢复目录")
    args = parser.parse_args()
    result = create_backup(args.destination) if args.command == "create" else restore_backup(args.backup, args.destination)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
