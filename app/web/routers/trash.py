"""/api/v1 回收站路由：软删除与归档条目的查看、恢复、彻底删除、保留期与过期清理。"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.memory.database import init_db
from app.memory.repos import annotation_repo, graph_repo, source_repo, workspace_repo
from app.web.routers.common import ApiError, ok

logger = logging.getLogger(__name__)
router = APIRouter()

ITEM_TYPES = ("note", "annotation", "space", "source", "graph")


class TrashSettingsUpdate(BaseModel):
    retention_days: int


def _utc_stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _preview(text: str, limit: int = 80) -> str:
    clean = " ".join((text or "").split())
    return clean[:limit]


def _note_item(row: dict) -> dict:
    title = (row.get("title") or "").strip() or _preview(row.get("content") or "", 40) or "未命名随记"
    return {
        "type": "note",
        "id": row["id"],
        "title": title,
        "preview": _preview(row.get("content") or ""),
        "subtitle": "随记",
        "deleted_at": row.get("deleted_at"),
    }


def _annotation_item(row: dict) -> dict:
    return {
        "type": "annotation",
        "id": row["id"],
        "title": _preview(row.get("quote") or "", 60) or "划线摘录",
        "preview": _preview(row.get("note") or ""),
        "subtitle": row.get("source_title") or "资料划线",
        "deleted_at": row.get("deleted_at"),
        "source_id": row.get("source_id"),
        "source_version_id": row.get("source_version_id"),
    }


def _space_item(row: dict) -> dict:
    return {
        "type": "space",
        "id": row["id"],
        "title": row.get("name") or "未命名空间",
        "preview": row.get("description") or "",
        "subtitle": "专题空间",
        "deleted_at": row.get("deleted_at"),
    }


def _source_item(row: dict) -> dict:
    return {
        "type": "source",
        "id": row["id"],
        "title": row.get("title") or row.get("source_name") or "未命名资料",
        "preview": row.get("source_name") or "",
        "subtitle": f"已归档资料 · {row.get('source_type') or '文档'}",
        "deleted_at": row.get("archived_at"),
    }


def _graph_item(row: dict) -> dict:
    return {
        "type": "graph",
        "id": row["id"],
        "title": row.get("title") or "未命名线索白板",
        "preview": _preview(row.get("description") or row.get("source_name") or ""),
        "subtitle": "已归档白板",
        "deleted_at": row.get("archived_at"),
    }


def run_purge_expired(days: int) -> dict:
    if days <= 0:
        return {"purged": 0, "days": 0}
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d %H:%M:%S")
    purged = workspace_repo.purge_expired_standalone_notes(cutoff)
    purged += annotation_repo.purge_expired_source_annotations(cutoff)
    purged += workspace_repo.purge_expired_spaces(cutoff)
    purged += source_repo.purge_expired_archived_sources(cutoff)
    purged += graph_repo.purge_expired_archived_graphs(cutoff)
    return {"purged": purged, "days": days, "cutoff": cutoff, "now": _utc_stamp()}


def run_startup_trash_purge() -> int:
    """Executed once on Sidecar startup using the persisted retention policy."""
    try:
        days = workspace_repo.get_trash_retention_days()
        if days <= 0:
            return 0
        report = run_purge_expired(days)
        purged = int(report.get("purged") or 0)
        if purged > 0:
            logger.info("Startup trash purge removed %d expired items (retention=%dd)", purged, days)
        return purged
    except Exception:
        logger.exception("Startup trash purge failed; continuing startup")
        return 0


@router.get("/trash")
def list_trash(limit: int = Query(100, ge=1, le=200)):
    init_db()
    items = []
    items.extend(_note_item(row) for row in workspace_repo.list_deleted_standalone_notes(limit=limit))
    items.extend(
        _annotation_item(row) for row in annotation_repo.list_deleted_source_annotations(limit=limit)
    )
    items.extend(_space_item(row) for row in workspace_repo.list_deleted_spaces(limit=limit))
    items.extend(_source_item(row) for row in source_repo.list_archived_sources(limit=limit))
    items.extend(_graph_item(row) for row in graph_repo.list_archived_graphs(limit=limit))
    items.sort(
        key=lambda item: (str(item.get("deleted_at") or "").replace("T", " "), item["id"]),
        reverse=True,
    )
    return ok({
        "items": items[:limit],
        "total": len(items),
        "retention_days": workspace_repo.get_trash_retention_days(),
    })


@router.get("/trash/settings")
def get_trash_settings():
    init_db()
    return ok({
        "retention_days": workspace_repo.get_trash_retention_days(),
        "allowed_days": list(workspace_repo.ALLOWED_TRASH_RETENTION_DAYS),
    })


@router.put("/trash/settings")
def update_trash_settings(payload: TrashSettingsUpdate):
    init_db()
    try:
        days = workspace_repo.set_trash_retention_days(payload.retention_days)
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok({
        "retention_days": days,
        "allowed_days": list(workspace_repo.ALLOWED_TRASH_RETENTION_DAYS),
    })


@router.post("/trash/{item_type}/{item_id}/restore")
def restore_trash_item(item_type: str, item_id: str):
    init_db()
    if item_type not in ITEM_TYPES:
        raise ApiError("不支持的回收站条目类型", status=400)
    try:
        restored = {
            "note": workspace_repo.restore_standalone_note,
            "annotation": annotation_repo.restore_source_annotation,
            "space": workspace_repo.restore_space,
            "source": source_repo.restore_archived_source,
            "graph": graph_repo.restore_archived_graph,
        }[item_type](item_id)
    except workspace_repo.SpaceNameConflictError as exc:
        raise ApiError(str(exc), status=409) from None
    if not restored:
        raise ApiError("条目不存在或未被删除", status=404)
    return ok({"type": item_type, "id": item_id, "restored": True})


@router.delete("/trash/{item_type}/{item_id}")
def purge_trash_item(item_type: str, item_id: str):
    init_db()
    if item_type not in ITEM_TYPES:
        raise ApiError("不支持的回收站条目类型", status=400)
    purged = {
        "note": workspace_repo.purge_standalone_note,
        "annotation": annotation_repo.purge_source_annotation,
        "space": workspace_repo.purge_space,
        "source": source_repo.purge_archived_source,
        "graph": graph_repo.purge_archived_graph,
    }[item_type](item_id)
    if not purged:
        raise ApiError("条目不存在或未被删除", status=404)
    return ok({"type": item_type, "id": item_id, "deleted": True})


@router.delete("/trash")
def empty_trash(confirm: bool = False):
    init_db()
    if not confirm:
        raise ApiError("清空回收站需要 confirm=true", status=400)
    purged = 0
    for row in workspace_repo.list_deleted_standalone_notes(limit=10000):
        purged += int(workspace_repo.purge_standalone_note(row["id"]))
    for row in annotation_repo.list_deleted_source_annotations(limit=10000):
        purged += int(annotation_repo.purge_source_annotation(row["id"]))
    for row in workspace_repo.list_deleted_spaces(limit=10000):
        purged += int(workspace_repo.purge_space(row["id"]))
    for row in source_repo.list_archived_sources(limit=10000):
        purged += int(source_repo.purge_archived_source(row["id"]))
    for row in graph_repo.list_archived_graphs(limit=10000):
        purged += int(graph_repo.purge_archived_graph(row["id"]))
    return ok({"purged": purged})


@router.post("/trash/purge-expired")
def purge_expired_trash(days: int = Query(30, ge=0, le=3650)):
    init_db()
    return ok(run_purge_expired(days))
