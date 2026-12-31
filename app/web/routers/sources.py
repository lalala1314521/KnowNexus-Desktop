"""/api/v1 来源域路由：资料版本、Vault 导入、视频字幕、Anki 导出。"""

import mimetypes
import re
from pathlib import Path

from fastapi import APIRouter, Response, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.memory.repos import annotation_repo, source_repo
from app.services.source_storage import (
    object_file_present,
    object_matches_hash,
    object_path,
    persist_source,
)
from app.web.routers.common import ApiError, ok
from app.web.schemas import (
    ImportStagedRequest,
    LegacyMigrationRequest,
    SourceAnnotationCreate,
    SourceAnnotationUpdate,
    SourceUpdateRequest,
    VaultImportRequest,
    VideoSubtitleRequest,
)

from app.tools.doc_parser import SUPPORTED_DOCUMENT_EXTENSIONS

_STAGED_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_STAGED_ALLOWED_EXTS = SUPPORTED_DOCUMENT_EXTENSIONS
_STAGED_MAX_BYTES = 200 * 1024 * 1024

router = APIRouter()


def _source_summary(source: dict) -> dict:
    latest_content = source.get("latest_content") or ""
    original_expected = bool(source.get("latest_object_key") or source.get("latest_size"))
    original_present = object_file_present(source.get("latest_object_key") or "") if original_expected else None
    return {
        "id": source["id"],
        "title": source["title"],
        "type": source["source_type"],
        "source_name": source.get("source_name") or "",
        "version": source.get("latest_version") or 0,
        "version_count": source.get("version_count") or 0,
        "current_version_id": source.get("current_version_id"),
        "revision": source.get("revision"),
        "retention": "原件缺失" if original_expected and not original_present else "原件+正文" if original_present else "仅正文",
        "original_file_present": original_present,
        "size": source.get("latest_size") or 0,
        "chunks": 0,
        "graph_count": source.get("graph_count") or 0,
        "archived_at": source.get("archived_at"),
        "summary": latest_content[:180],
        "captured_at": source.get("updated_at"),
        "latest_version_id": source.get("latest_version_id"),
        "latest_hash": source.get("latest_hash"),
        "parse_status": source.get("latest_parse_status"),
        "index_state": source.get("index_state"),
    }


@router.get("/sources")
def list_source_documents(
    q: str = "",
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0, le=50000),
    type: str = "",
    space_id: str = "",
    tag: str = "",
    include_archived: bool = False,
    archived_only: bool = False,
):
    init_db()
    return ok(
        [
            _source_summary(item)
            for item in repository.list_sources(
                q.strip(),
                limit=min(limit, 1000),
                include_archived=include_archived,
                archived_only=archived_only,
                offset=offset,
                source_type=type.strip(),
                space_id=space_id.strip(),
                tag=tag.strip(),
            )
        ]
    )


@router.get("/library/overview")
def get_library_overview():
    init_db()
    return ok(repository.get_library_overview())


@router.get("/sources/{source_id}/related")
def get_related_sources(source_id: str, limit: int = Query(6, ge=1, le=12)):
    init_db()
    from app.services.search import find_related_sources

    return ok(find_related_sources(source_id, limit=limit))


@router.delete("/sources/{source_id}")
def delete_source(source_id: str):
    init_db()
    if not source_repo.trash_source(source_id):
        raise ApiError("资料不存在或已删除", status=404)
    return ok({"id": source_id, "deleted": True})


@router.post("/sources/{source_id}/archive")
def archive_source(source_id: str):
    init_db()
    if not repository.archive_source(source_id):
        raise ApiError("资料不存在", status=404)
    return ok({"id": source_id, "archived": True})


@router.post("/sources/{source_id}/restore")
def restore_source(source_id: str):
    init_db()
    if not repository.restore_source(source_id):
        raise ApiError("资料不存在", status=404)
    return ok({"id": source_id, "archived": False})


@router.post("/sources/migrate-legacy")
def migrate_legacy_sources(payload: LegacyMigrationRequest):
    init_db()
    from app.services.legacy_migration import migrate_legacy_graphs
    return ok(migrate_legacy_graphs(limit=payload.limit, dry_run=payload.dry_run, after_id=payload.after_id, expected_hashes=payload.expected_hashes))


@router.patch("/sources/{source_id}")
def update_source_document(source_id: str, payload: SourceUpdateRequest):
    init_db()
    clean_title = payload.title.strip()
    if not clean_title:
        raise ApiError("标题不能为空", status=400)
    updated = repository.update_source_title(source_id, clean_title)
    if not updated:
        raise ApiError("资料不存在", status=404)
    return ok({"id": updated["id"], "title": updated["title"], "updated_at": updated.get("updated_at") or ""})


@router.get("/sources/{source_id}")
def get_source_document(source_id: str):
    init_db()
    source = repository.get_source(source_id)
    if not source:
        raise ApiError("资料不存在", status=404)
    for version in source.get("versions", []):
        original_expected = bool(version.get("object_key") or version.get("original_size"))
        version["original_file_present"] = (
            object_file_present(version.get("object_key") or "") if original_expected else None
        )
    return ok(source)


@router.get("/sources/{source_id}/versions/{version_id}/content")
def get_source_content(source_id: str, version_id: str, include_layout: bool = False):
    from app.memory.source_structure import source_structure

    init_db()
    source = repository.get_source(source_id)
    version = repository.get_version(version_id)
    if not source or not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    version["structure"] = source_structure(version.get("parsed_content") or "", version_id)
    if include_layout:
        from app.services.source_layout import version_layout

        version["structure"]["layout"] = version_layout(version)
    original_expected = bool(version.get("object_key") or version.get("original_size"))
    version["original_file_present"] = (
        object_file_present(version.get("object_key") or "") if original_expected else None
    )
    latest = next((v for v in source["versions"] if v["id"] == source["current_version_id"]), {})
    return ok({"source": _source_summary({
        **source,
        "version_count": len(source["versions"]),
        "latest_version": latest.get("version_number"),
        "latest_hash": latest.get("content_hash"),
        "latest_size": latest.get("original_size"),
        "latest_object_key": latest.get("object_key"),
        "latest_content": version.get("parsed_content") if latest.get("id") == version_id else "",
        "latest_parse_status": latest.get("parse_status"),
    }), "version": version})


@router.get("/sources/{source_id}/versions/{version_id}/index")
def get_source_version_index_status(source_id: str, version_id: str):
    init_db()
    version = repository.get_version(version_id)
    if not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    from app.services.source_index import get_source_index_status
    return ok(get_source_index_status(version_id))


@router.post("/sources/{source_id}/versions/{version_id}/index/rebuild")
def rebuild_source_version_index(source_id: str, version_id: str):
    init_db()
    version = repository.get_version(version_id)
    if not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    from app.services.source_index import ensure_source_index
    # Indexing failures are returned as state; the already stored original and
    # parsed version remain available, and the service retains any old active generation.
    return ok(ensure_source_index(version_id, force=True))


def _save_revision(source_id: str, base_id: str, content: str, kind: str):
    from app.services.source_index import index_saved_version

    try:
        saved = source_repo.append_revision(source_id, base_id, content, kind=kind)
    except source_repo.VersionConflict as exc:
        raise ApiError(str(exc), status=409) from exc
    return ok({
        "version": saved,
        "content_length": len(content),
        "index_status": index_saved_version(saved),
    })


@router.post("/sources/{source_id}/versions/{version_id}/reparse")
def reparse_source_version(source_id: str, version_id: str):
    """使用最新文档解析器从已保存的原始文件重新解析正文并重建全文索引。"""
    init_db()
    source = repository.get_source(source_id)
    version = repository.get_version(version_id)
    if not source or not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    obj_key = version.get("object_key") or ""
    path = object_path(obj_key)
    if not path:
        raise ApiError("此版本未保存原始文件，无法重新解析", status=404)
    if not object_matches_hash(obj_key, version.get("original_content_hash") or ""):
        raise ApiError("原件文件完整性校验失败，无法重新解析", status=409)

    from app.tools.doc_parser import parse_document

    original_display_name = (
        version.get("original_filename")
        or source.get("source_name")
        or source.get("title")
        or ""
    )
    parsed = parse_document(str(path), display_name=original_display_name)
    if parsed.get("error"):
        raise ApiError(f"重新解析失败：{parsed['error']}", status=422)
    new_content = parsed.get("content") or ""
    if not new_content.strip():
        raise ApiError("重新解析未提取到有效正文内容", status=422)

    return _save_revision(source_id, version_id, new_content, "reparse")


class SourceVersionContentUpdate(BaseModel):
    parsed_content: str


@router.patch("/sources/{source_id}/versions/{version_id}/content")
def update_source_version_content(
    source_id: str,
    version_id: str,
    payload: SourceVersionContentUpdate,
):
    """以读取的版本为基准追加正文快照，并单独报告索引状态。"""
    init_db()
    source = repository.get_source(source_id)
    version = repository.get_version(version_id)
    if not source or not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    new_content = payload.parsed_content
    if not new_content.strip():
        raise ApiError("正文内容不能为空", status=400)
    if len(new_content.encode("utf-8")) > 5 * 1024 * 1024:
        raise ApiError("正文内容过大（上限 5 MB）", status=400)

    return _save_revision(source_id, version_id, new_content, "edit")


@router.get("/sources/{source_id}/versions/{version_id}/download")
def download_source_object(source_id: str, version_id: str):
    init_db()
    source = repository.get_source(source_id)
    version = repository.get_version(version_id)
    if not source or not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    path = object_path(version.get("object_key") or "")
    if not path:
        if version.get("object_key") or version.get("original_size"):
            raise ApiError(
                "原件文件缺失。可重新导入同一资料名和完全相同的原始文件以按散列修复；若原文件已丢失，只能从包含此原件的联合备份恢复，解析正文无法还原原始字节。",
                status=404,
            )
        raise ApiError("此版本只保存了解析正文，没有保留上传原件", status=404)
    if not object_matches_hash(version.get("object_key") or "", version.get("original_content_hash") or ""):
        raise ApiError(
            "原件文件校验失败，内容与该版本的散列不一致。请重新导入完全相同的原始文件修复，或从包含此原件的联合备份恢复。",
            status=409,
        )
    return FileResponse(path, filename=version.get("original_filename") or path.name, media_type=version.get("mime_type") or "application/octet-stream")


@router.get("/sources/{source_id}/versions/{version_id}/chunks")
def get_version_chunks(source_id: str, version_id: str, limit: int = Query(100, ge=1, le=500), after_id: str = ""):
    init_db()
    version = repository.get_version(version_id)
    if not version or version["source_id"] != source_id:
        raise ApiError("资料版本不存在", status=404)
    from app.memory.repos.chunk_repo import list_version_chunks
    return ok(list_version_chunks(version_id, limit, after_id))


@router.get("/sources/{source_id}/versions/{version_id}/chunks/{chunk_id}")
def get_source_chunk(source_id: str, version_id: str, chunk_id: str):
    init_db()
    version = repository.get_version(version_id)
    if not version or version["source_id"] != source_id:
        raise ApiError("资料版本不存在", status=404)
    from app.memory.repos.chunk_repo import get_version_chunk
    chunk = get_version_chunk(version_id, chunk_id)
    if not chunk:
        raise ApiError("该版本没有此引用片段", status=404)
    return ok(chunk)


@router.get("/annotations")
def list_all_annotations():
    init_db()
    items = annotation_repo.list_all_source_annotations()
    return ok({"annotations": items})


@router.get("/sources/{source_id}/annotations")
def list_annotations_for_source(source_id: str, version_id: str = ""):
    init_db()
    if not repository.get_source(source_id):
        raise ApiError("资料不存在", status=404)
    items = repository.list_source_annotations(
        source_id,
        source_version_id=version_id.strip() or None,
    )
    return ok(items)


@router.post("/sources/{source_id}/annotations")
def create_annotation_for_source(source_id: str, payload: SourceAnnotationCreate):
    init_db()
    version = repository.get_version(payload.source_version_id)
    if not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    try:
        created = repository.create_source_annotation(
            source_id,
            payload.source_version_id,
            payload.quote,
            note=payload.note,
            color=payload.color,
            char_start=payload.char_start,
            char_end=payload.char_end,
            page=payload.page,
            rects=[r.model_dump() for r in payload.rects] if payload.rects else None,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400)
    return ok(created)


@router.patch("/sources/{source_id}/annotations/{annotation_id}")
def update_annotation_for_source(
    source_id: str,
    annotation_id: str,
    payload: SourceAnnotationUpdate,
):
    init_db()
    existing = repository.get_source_annotation(annotation_id)
    if not existing or existing.get("source_id") != source_id:
        raise ApiError("批注不存在", status=404)
    try:
        updated = repository.update_source_annotation(
            annotation_id,
            note=payload.note,
            color=payload.color,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400)
    if not updated:
        raise ApiError("批注不存在", status=404)
    return ok(updated)


@router.delete("/sources/{source_id}/annotations/{annotation_id}")
def delete_annotation_for_source(source_id: str, annotation_id: str):
    init_db()
    if not repository.delete_source_annotation(annotation_id, source_id=source_id):
        raise ApiError("批注不存在", status=404)
    return ok({"id": annotation_id, "deleted": True})


@router.post("/sources/import-staged")
def import_staged_source(payload: ImportStagedRequest):
    init_db()
    staged_id = (payload.staged_id or "").strip()
    if not _STAGED_ID_RE.match(staged_id) or ".." in staged_id or "/" in staged_id or "\\" in staged_id:
        raise ApiError("非法的暂存文件标识", status=400)

    suffix = Path(staged_id).suffix.lower()
    if suffix not in _STAGED_ALLOWED_EXTS:
        raise ApiError(f"不支持的暂存文件类型: {suffix or '未知'}", status=400)

    inbox_dir = (Path(config.DATABASE_PATH).parent / "inbox").resolve()
    candidate = inbox_dir / staged_id
    if candidate.is_symlink():
        raise ApiError("拒绝读取符号链接暂存文件", status=400)
    if not candidate.exists():
        raise ApiError("暂存文件不存在或已被消费", status=404)
    if not candidate.is_file():
        raise ApiError("暂存目标不是有效文件", status=400)

    resolved_candidate = candidate.resolve()
    if resolved_candidate.parent != inbox_dir:
        raise ApiError("暂存文件路径超出 inbox 目录范围", status=400)

    size = resolved_candidate.stat().st_size
    if size <= 0:
        resolved_candidate.unlink(missing_ok=True)
        raise ApiError("暂存文件内容为空", status=400)
    if size > _STAGED_MAX_BYTES:
        resolved_candidate.unlink(missing_ok=True)
        raise ApiError("暂存文件超过 200 MB 大小限制", status=400)

    display_name = Path((payload.original_name or staged_id).strip()).name or staged_id
    raw = b""
    parsed: dict = {}
    parse_error = ""
    try:
        raw = resolved_candidate.read_bytes()
        from app.tools.doc_parser import parse_document

        try:
            parsed = parse_document(str(resolved_candidate), display_name=display_name)
        except Exception as exc:
            parsed = {"title": display_name, "content": ""}
            parse_error = str(exc)
    finally:
        resolved_candidate.unlink(missing_ok=True)

    parse_error = parse_error or str(parsed.get("error") or "")
    content = parsed.get("content", "") if not parse_error else ""
    parsed_title = str(parsed.get("title") or "").strip()
    if not parsed_title or parsed_title == resolved_candidate.stem:
        parsed_title = Path(display_name).stem or display_name

    mime_type, _ = mimetypes.guess_type(display_name)
    saved = persist_source(
        source_type=suffix.lstrip(".").upper(),
        source_name=display_name,
        title=parsed_title,
        content=content,
        raw=raw,
        original_filename=display_name,
        mime_type=mime_type or "",
        parse_status="failed" if parse_error else "ready",
        parse_error=parse_error,
    )
    persisted_version = saved["version"]
    version_id = persisted_version["id"]
    index_state = saved.get("index_state")

    return ok({
        "source_id": saved["source"]["id"],
        "version_id": version_id,
        "version": persisted_version.get("version_number", 1),
        "title": saved["source"]["title"],
        "source_name": saved["source"]["source_name"],
        "deduplicated": saved["deduplicated"],
        "parse_status": persisted_version.get("parse_status"),
        "parse_error": persisted_version.get("parse_error") or "",
        "index_state": index_state,
    })


@router.post("/sources/import-vault")
def import_vault(payload: VaultImportRequest):
    from app.tools.vault_importer import import_vault as run_import
    try:
        result = run_import(
            payload.path,
            limit=payload.limit,
            generate_graphs=payload.generate_graphs,
        )
    except ValueError as exc:
        raise ApiError(str(exc))
    return ok(result)


@router.post("/sources/video-subtitle")
def video_subtitle(payload: VideoSubtitleRequest):
    from app.services.chunking import estimate_long_text
    from app.tools.video_subtitles import fetch_video_subtitles
    result = fetch_video_subtitles(payload.url)
    if result.get("error"):
        raise ApiError(result["error"], status=400)
    return ok({
        "source_name": result.get("title") or payload.url,
        "content": result.get("content", ""),
        "preview": estimate_long_text(result.get("content", "")),
    })
