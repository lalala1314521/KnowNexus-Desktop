"""原始资料对象的安全保存与版本身份。"""

import hashlib
import logging
import os
import re
from pathlib import Path
from uuid import uuid4

from app.config import config
from app.memory import repository

logger = logging.getLogger(__name__)


def _object_dir(*, create: bool = False) -> Path:
    path = Path(config.DATABASE_PATH).parent / "source_objects"
    if create:
        path.mkdir(parents=True, exist_ok=True)
    if path.is_symlink():
        raise OSError("资料原件目录不能是符号链接")
    return path


def _safe_object_key(object_key: str) -> bool:
    return bool(re.fullmatch(r"[a-f0-9]{64}(?:\.[a-z0-9]{1,10})?", object_key or ""))


def _safe_suffix(filename: str) -> str:
    suffix = Path(filename or "").suffix.lower()
    return suffix if re.fullmatch(r"\.[a-z0-9]{1,10}", suffix) else ".bin"


def _object_matches(path: Path, content_hash: str) -> bool:
    try:
        if path.is_symlink() or not path.is_file():
            return False
        with path.open("rb") as source_file:
            return hashlib.file_digest(source_file, "sha256").hexdigest() == content_hash
    except OSError:
        return False


def _stage_object(raw: bytes, content_hash: str, filename: str, object_key: str = "") -> tuple[str, Path | None]:
    expected_prefix = f"{content_hash}."
    if (
        not object_key
        or object_key in {".", ".."}
        or Path(object_key).name != object_key
        or not object_key.startswith(expected_prefix)
    ):
        object_key = f"{content_hash}{_safe_suffix(filename)}"
    path = _object_dir(create=True) / object_key
    if _object_matches(path, content_hash):
        return object_key, None

    temp_path = path.with_name(f".pending-{content_hash}-{uuid4().hex}.tmp")
    try:
        with temp_path.open("xb") as staged:
            staged.write(raw)
            staged.flush()
            os.fsync(staged.fileno())
    except Exception:
        temp_path.unlink(missing_ok=True)
        raise
    return object_key, temp_path


def _promote_staged_object(temp_path: Path | None, object_key: str, content_hash: str) -> str:
    if temp_path is None:
        return object_key
    if not _safe_object_key(object_key) or not object_key.startswith(f"{content_hash}."):
        raise ValueError("资料版本对象索引与内容散列不匹配")
    path = _object_dir() / object_key
    if _object_matches(path, content_hash):
        temp_path.unlink(missing_ok=True)
        return object_key
    os.replace(temp_path, path)
    return object_key


def _ensure_object(raw: bytes, content_hash: str, filename: str, object_key: str = "") -> str:
    object_key, staged = _stage_object(raw, content_hash, filename, object_key)
    promoted = False
    try:
        result = _promote_staged_object(staged, object_key, content_hash)
        promoted = True
        return result
    finally:
        if staged is not None and not promoted:
            try:
                referenced = repository.source_object_is_referenced(object_key)
            except Exception as check_error:
                logger.warning("原件修复结果不确定，保留待恢复暂存文件：%s", check_error)
                referenced = True
            if not referenced:
                staged.unlink(missing_ok=True)
        elif staged is not None:
            staged.unlink(missing_ok=True)


def _index_ready_source_version(version: dict) -> dict | None:
    """Build the independent lexical index without changing source-save success."""
    try:
        from app.services.source_index import get_source_index_status, index_saved_version

        if version.get("parse_status") != "ready":
            return get_source_index_status(version["id"])
        status = index_saved_version(version)
        if status.get("status") != "ready":
            logger.warning(
                "Source version persisted but its lexical index is %s: %s",
                status.get("status"), status.get("error") or "no additional error",
            )
        return status
    except Exception:
        logger.exception(
            "Source version %s persisted but lexical indexing could not be started",
            version.get("id"),
        )


def persist_source(
    *, source_type: str, source_name: str, title: str, content: str,
    raw: bytes | None = None, original_filename: str = "", mime_type: str = "",
    parse_status: str = "ready", parse_error: str = "", job: dict | None = None,
) -> dict:
    identity_bytes = raw if raw is not None else content.encode("utf-8")
    content_hash = hashlib.sha256(identity_bytes).hexdigest()
    canonical_key = f"{source_type.lower()}:{source_name.lower().strip() or content_hash[:32]}"
    source = repository.get_or_create_source(
        canonical_key=canonical_key,
        title=title or source_name or "未命名资料",
        source_type=source_type,
        source_name=source_name,
        job=job,
    )
    existing = repository.find_version_by_hash(source["id"], content_hash)
    if existing:
        updates = {}
        if raw is not None:
            object_key = _ensure_object(raw, content_hash, original_filename, existing.get("object_key") or "")
            if existing.get("object_key") != object_key:
                updates["object_key"] = object_key
            if existing.get("original_size") != len(raw):
                updates["original_size"] = len(raw)
            if not existing.get("mime_type") and mime_type:
                updates["mime_type"] = mime_type
        if parse_status == "ready" and existing.get("parse_status") != "ready":
            updates.update(parsed_content=content, parse_status="ready", parse_error="")
        if updates:
            if isinstance(job, dict) and job.get("_persisted") is True:
                raise RuntimeError(
                    "生成来源已存在但需要修改版本状态；拒绝在未加写入栅栏的路径上更新"
                )
            existing = repository.update_version(existing["id"], **updates) or existing
        return {"source": source, "version": existing, "deduplicated": True,
                "index_state": _index_ready_source_version(existing)}

    object_key = ""
    staged_object: Path | None = None
    if raw is not None:
        object_key, staged_object = _stage_object(raw, content_hash, original_filename)
    try:
        version = repository.create_version(
            source_id=source["id"], content_hash=content_hash, original_filename=original_filename,
            mime_type=mime_type, original_size=len(raw or b""), object_key=object_key,
            parsed_content=content, parse_status=parse_status, parse_error=parse_error, job=job,
        )
    except Exception:
        if staged_object is not None:
            try:
                referenced = repository.source_object_is_referenced(object_key)
            except Exception as check_error:
                logger.warning("资料版本写入结果不确定，保留待恢复原件暂存文件：%s", check_error)
                referenced = True
            if not referenced:
                staged_object.unlink(missing_ok=True)
        raise
    if raw is not None:
        version_object_key = version.get("object_key") or object_key
        if version.get("object_key") != version_object_key:
            try:
                updated = repository.update_version(
                    version["id"], object_key=version_object_key,
                    original_size=len(raw), mime_type=mime_type,
                )
                if updated is None:
                    raise RuntimeError("资料版本在原件对象登记前消失")
                version = updated
            except Exception:
                logger.exception("原件版本已登记但对象索引更新失败，保留暂存文件供启动恢复")
                raise
        object_key = _promote_staged_object(staged_object, version_object_key, content_hash)
    return {"source": source, "version": version, "deduplicated": False,
            "index_state": _index_ready_source_version(version)}


def ensure_generation_source(*, content: str, title: str, source_name: str,
                             source_id: str | None, version_id: str | None,
                             job: dict | None = None) -> tuple[str, str]:
    """只绑定逐字一致的版本；没有来源身份时保存明确的仅正文资料。"""
    if version_id:
        version = repository.get_version(version_id)
        if not version or (source_id and version["source_id"] != source_id):
            raise ValueError("资料与版本不匹配，无法保存脉络")
        if version["parsed_content"] != content:
            raise ValueError("正文与指定资料版本不一致，请重新保存资料后生成")
        return version["source_id"], version_id
    if source_id:
        raise ValueError("已指定资料但缺少版本，请选择具体版本后生成")
    if not content.strip():
        raise ValueError("没有可保存的原始正文")
    stored = persist_source(
        source_type="EXTRACTED_TEXT", source_name=source_name,
        title=title, content=content, job=job,
    )
    return stored["source"]["id"], stored["version"]["id"]


def object_path(object_key: str) -> Path | None:
    if not _safe_object_key(object_key):
        return None
    try:
        path = _object_dir() / object_key
    except OSError:
        return None
    return path if not path.is_symlink() and path.is_file() else None


def object_file_present(object_key: str) -> bool:
    """Report whether a safe managed object exists without creating its directory."""
    return object_path(object_key) is not None


def object_matches_hash(object_key: str, content_hash: str) -> bool:
    """Verify that the managed bytes still match their immutable version identity."""
    if not _safe_object_key(object_key) or not re.fullmatch(r"[a-f0-9]{64}", content_hash or ""):
        return False
    if not object_key.startswith(f"{content_hash}."):
        return False
    path = object_path(object_key)
    return bool(path and _object_matches(path, content_hash))


def reconcile_source_objects() -> dict:
    """Repair committed versions from verified staged bytes and report other gaps.

    The scan never deletes original objects or invents bytes. A staged object is
    promoted only when its SHA-256 matches a database version that references it.
    """
    try:
        object_dir = _object_dir()
    except OSError as exc:
        return {"recovered": [], "missing": [], "corrupt": [], "orphans": [], "error": str(exc)}
    recovered: list[str] = []
    missing: list[str] = []
    corrupt: list[str] = []
    orphans: list[str] = []
    try:
        references = repository.list_source_object_references()
        if not object_dir.exists():
            return {
                "recovered": [],
                "missing": [item["object_key"] for item in references],
                "corrupt": [],
                "orphans": [],
                "error": None,
            }
        referenced_keys = {item["object_key"] for item in references}
        for item in references:
            key = item["object_key"]
            digest = item["content_hash"]
            if not _safe_object_key(key) or not re.fullmatch(r"[a-f0-9]{64}", digest or "") or not key.startswith(f"{digest}."):
                corrupt.append(key)
                continue
            target = object_path(key)
            if object_matches_hash(key, digest):
                continue
            staged_candidates = sorted(object_dir.glob(f".pending-{digest}-*.tmp"))
            staged = next((candidate for candidate in staged_candidates if _object_matches(candidate, digest)), None)
            if staged is not None:
                target_path = object_dir / key
                os.replace(staged, target_path)
                recovered.append(key)
            elif target is None:
                missing.append(key)
            else:
                corrupt.append(key)

        for path in object_dir.iterdir():
            if path.name.startswith(".pending-") and path.name.endswith(".tmp"):
                continue
            if path.name not in referenced_keys:
                orphans.append(path.name)
    except Exception as exc:
        return {"recovered": recovered, "missing": missing, "corrupt": corrupt, "orphans": orphans, "error": str(exc)}
    return {"recovered": recovered, "missing": missing, "corrupt": corrupt, "orphans": sorted(orphans), "error": None}
