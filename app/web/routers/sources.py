"""/api/v1 来源域路由：资料版本、Vault 导入、视频字幕、Anki 导出。"""

from fastapi import APIRouter, Response, Query
from fastapi.responses import FileResponse

from app.memory import repository
from app.memory.database import init_db
from app.services.source_storage import object_file_present, object_matches_hash, object_path
from app.web.routers.common import ApiError, ok
from app.web.schemas import (
    LegacyMigrationRequest,
    SourceAnnotationCreate,
    SourceAnnotationUpdate,
    VaultImportRequest,
    VideoSubtitleRequest,
)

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
def list_source_documents(q: str = "", limit: int = 100, include_archived: bool = False):
    init_db()
    return ok([_source_summary(item) for item in repository.list_sources(q.strip(), limit=min(limit, 1000), include_archived=include_archived)])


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
def get_source_content(source_id: str, version_id: str):
    init_db()
    source = repository.get_source(source_id)
    version = repository.get_version(version_id)
    if not source or not version or version.get("source_id") != source_id:
        raise ApiError("资料版本不存在", status=404)
    original_expected = bool(version.get("object_key") or version.get("original_size"))
    version["original_file_present"] = (
        object_file_present(version.get("object_key") or "") if original_expected else None
    )
    return ok({"source": _source_summary({
        **source,
        "latest_version": version.get("version_number"),
        "latest_version_id": version_id,
        "latest_size": version.get("original_size"),
        "latest_object_key": version.get("object_key"),
        "latest_content": version.get("parsed_content"),
        "latest_parse_status": version.get("parse_status"),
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
    if not object_matches_hash(version.get("object_key") or "", version.get("content_hash") or ""):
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


@router.post("/sources/import-vault")
def import_vault(payload: VaultImportRequest):
    from app.tools.vault_importer import import_vault as run_import
    try:
        result = run_import(payload.path, limit=payload.limit)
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


@router.get("/export/anki.apkg")
def export_anki():
    from app.services.anki_export import build_apkg_bytes
    try:
        content = build_apkg_bytes()
    except RuntimeError as exc:
        raise ApiError(str(exc), status=501)
    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={"Content-Disposition": "attachment; filename=learning-context.apkg"},
    )
