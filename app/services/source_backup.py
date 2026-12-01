"""受管资料联合备份与隔离恢复。

备份由一致的 SQLite 在线快照、被引用的原件对象和 SHA-256 清单组成。
恢复只写入全新的目标目录，绝不覆盖现有数据库或对象目录。
可手动运行：``uv run python -m app.services.source_backup create <目录>``；
``uv run python -m app.services.source_backup restore <备份目录> <新目录>``。
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path
from uuid import uuid4

from app.config import config


MANIFEST_NAME = "manifest.json"
BACKUP_SCHEMA_VERSION = 1


class BackupError(ValueError):
    """备份不完整、损坏，或恢复目标不满足安全条件。"""


def _hash_file(path: Path) -> str:
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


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


def create_backup(destination: str | Path, *, database_path: str | Path | None = None) -> dict:
    """创建新目录形式的联合备份；源数据库及对象缺失/损坏时拒绝生成不完整备份。"""
    database = Path(database_path or config.DATABASE_PATH).expanduser().resolve()
    if not database.is_file():
        raise BackupError("找不到 SQLite 数据库")

    target = Path(destination).expanduser().resolve()
    object_dir = database.parent / "source_objects"
    if target.exists():
        raise BackupError("备份目标已存在；请指定一个全新的目录")
    if target == database.parent or target.is_relative_to(object_dir.resolve()):
        raise BackupError("备份目标不能位于数据库目录或原件对象目录内")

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

        manifest = {
            "schema_version": BACKUP_SCHEMA_VERSION,
            "database_name": database.name,
            "database_sha256": _hash_file(db_snapshot),
            "objects": copied_objects,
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
        "database_sha256": manifest["database_sha256"],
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
    return manifest, backup / database_name, backup / "source_objects"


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

    target.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix=f".{target.name}.restore-", dir=target.parent))
    try:
        db_path = stage / manifest["database_name"]
        shutil.copyfile(source_db, db_path)
        object_target = stage / "source_objects"
        object_target.mkdir()
        for key in manifest_objects:
            shutil.copyfile(source_objects / key, object_target / key)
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
        "database_sha256": manifest["database_sha256"],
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
