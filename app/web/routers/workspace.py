"""/api/v1 工作台持久化域路由：空间、独立笔记、批注扩展、双向链接、白板叠加层、布局与问答会话。"""

from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, File, Query, Response, UploadFile
from fastapi.responses import FileResponse

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.memory.repos.workspace_repo import (
    BoardVersionConflictError,
    NoteFieldConflictError,
    SpaceAlreadyExistsError,
    get_standalone_note,
)
from app.web.routers.common import ApiError, ok
from app.web.schemas import (
    AnnotationExtensionUpsertRequest,
    AskUiSessionUpsertRequest,
    BoardOverlayUpsertRequest,
    NoteLinkCreateRequest,
    SpaceCreateRequest,
    SpaceItemsReplaceRequest,
    SpaceOrderUpdateRequest,
    SpaceUpdateRequest,
    StandaloneNoteCreateRequest,
    StandaloneNoteUpdateRequest,
    WatchedVaultCreateRequest,
    WindowLayoutUpsertRequest,
    WorkspaceMigrateLocalRequest,
)

router = APIRouter()


@router.get("/workspace/snapshot")
def workspace_snapshot():
    init_db()
    return ok(repository.get_workspace_snapshot())


@router.post("/workspace/migrate-local")
def workspace_migrate_local(payload: WorkspaceMigrateLocalRequest):
    init_db()
    stats = repository.migrate_local_payload(payload.model_dump())
    return ok({"stats": stats, "snapshot": repository.get_workspace_snapshot()})


# ---------------------------------------------------------------------------
# Spaces
# ---------------------------------------------------------------------------


@router.get("/workspace/spaces")
def workspace_list_spaces():
    init_db()
    return ok({"spaces": repository.list_spaces()})


@router.post("/workspace/spaces")
def workspace_create_space(payload: SpaceCreateRequest):
    init_db()
    try:
        created = repository.create_space(
            payload.name,
            icon=payload.icon,
            color=payload.color,
            description=payload.description,
            sort_order=payload.sort_order,
            space_id=payload.id,
        )
    except SpaceAlreadyExistsError as exc:
        raise ApiError(str(exc), status=409) from None
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(created)


@router.patch("/workspace/spaces/{space_id}")
def workspace_update_space(space_id: str, payload: SpaceUpdateRequest):
    init_db()
    try:
        updated = repository.update_space(
            space_id,
            name=payload.name,
            icon=payload.icon,
            color=payload.color,
            description=payload.description,
            sort_order=payload.sort_order,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    if not updated:
        raise ApiError("空间不存在", status=404)
    return ok(updated)


@router.delete("/workspace/spaces/{space_id}")
def workspace_delete_space(space_id: str):
    init_db()
    if not repository.delete_space(space_id):
        raise ApiError("空间不存在", status=404)
    return ok({"deleted": True, "id": space_id})


@router.put("/workspace/spaces/order")
def workspace_reorder_spaces(payload: SpaceOrderUpdateRequest):
    init_db()
    ordered = repository.reorder_spaces(payload.space_ids)
    return ok({"spaces": ordered})


@router.put("/workspace/spaces/{space_id}/items")
def workspace_replace_space_items(
    space_id: str,
    payload: SpaceItemsReplaceRequest,
    sources_only: bool = False,
    source_delta: Literal["add", "remove"] | None = None,
):
    init_db()
    try:
        updated = repository.replace_space_items(
            space_id,
            [item.model_dump() for item in payload.items],
            sources_only=sources_only,
            source_delta=source_delta,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    if not updated:
        raise ApiError("空间不存在", status=404)
    return ok(updated)


# ---------------------------------------------------------------------------
# Standalone Notes
# ---------------------------------------------------------------------------


@router.get("/workspace/notes")
def workspace_list_notes(limit: int = 500):
    init_db()
    return ok({"notes": repository.list_standalone_notes(limit=max(1, min(limit, 2000)))})


@router.post("/workspace/notes")
def workspace_create_note(payload: StandaloneNoteCreateRequest):
    init_db()
    try:
        created = repository.create_standalone_note(
            payload.content,
            title=payload.title,
            color=payload.color,
            tags=payload.tags,
            pinned=payload.pinned,
            source_id=payload.source_id,
            space_id=payload.space_id,
            note_id=payload.id,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(created)


@router.get("/workspace/notes/{note_id}")
def workspace_get_note(note_id: str):
    init_db()
    note = get_standalone_note(note_id)
    if not note:
        raise ApiError("独立笔记不存在", status=404)
    return ok(note)


@router.patch("/workspace/notes/{note_id}")
def workspace_update_note(note_id: str, payload: StandaloneNoteUpdateRequest):
    init_db()
    try:
        updated = repository.update_standalone_note(
            note_id,
            title=payload.title,
            content=payload.content,
            color=payload.color,
            tags=payload.tags,
            pinned=payload.pinned,
            expected=payload.expected.model_dump(exclude_unset=True) if payload.expected else None,
        )
    except NoteFieldConflictError as exc:
        raise ApiError(str(exc), status=409) from None
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    if not updated:
        raise ApiError("独立笔记不存在", status=404)
    return ok(updated)


@router.delete("/workspace/notes/{note_id}")
def workspace_delete_note(note_id: str):
    init_db()
    if not repository.delete_standalone_note(note_id):
        raise ApiError("独立笔记不存在", status=404)
    return ok({"deleted": True, "id": note_id})


# ---------------------------------------------------------------------------
# Annotation Extensions
# ---------------------------------------------------------------------------


@router.put("/workspace/annotation-extensions/{annotation_id}")
def workspace_upsert_annotation_extension(
    annotation_id: str,
    payload: AnnotationExtensionUpsertRequest,
):
    init_db()
    updated = repository.upsert_annotation_extension(
        annotation_id,
        style=payload.style,
        tags=payload.tags,
        pinned=payload.pinned,
    )
    if not updated:
        raise ApiError("批注不存在，无法保存扩展标签或置顶状态", status=404)
    return ok(updated)


@router.delete("/workspace/annotation-extensions/{annotation_id}")
def workspace_delete_annotation_extension(annotation_id: str):
    init_db()
    return ok({"deleted": repository.delete_annotation_extension(annotation_id)})


# ---------------------------------------------------------------------------
# Bidirectional Note Links
# ---------------------------------------------------------------------------


@router.get("/workspace/note-links")
def workspace_list_note_links(
    entity_type: str | None = None,
    entity_id: str | None = None,
):
    init_db()
    return ok({
        "links": repository.list_note_links(entity_type=entity_type, entity_id=entity_id),
    })


@router.post("/workspace/note-links")
def workspace_create_note_link(payload: NoteLinkCreateRequest):
    init_db()
    try:
        created = repository.create_note_link(
            payload.from_type,
            payload.from_id,
            payload.to_type,
            payload.to_id,
            relation_label=payload.relation_label,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(created)


@router.delete("/workspace/note-links/{link_id}")
def workspace_delete_note_link(link_id: str):
    init_db()
    if not repository.delete_note_link(link_id):
        raise ApiError("双向链接不存在", status=404)
    return ok({"deleted": True, "id": link_id})


# ---------------------------------------------------------------------------
# Board Overlays (Optimistic Concurrency)
# ---------------------------------------------------------------------------


@router.get("/workspace/boards/{graph_id}")
def workspace_get_board_overlay(graph_id: str):
    init_db()
    board = repository.get_board_overlay(graph_id)
    if not board:
        return ok({"graph_id": graph_id, "payload": {}, "version": 0, "updated_at": None})
    return ok(board)


@router.put("/workspace/boards/{graph_id}")
def workspace_upsert_board_overlay(graph_id: str, payload: BoardOverlayUpsertRequest):
    init_db()
    try:
        saved = repository.upsert_board_overlay(
            graph_id,
            payload.payload,
            expected_version=payload.expected_version,
        )
    except BoardVersionConflictError as exc:
        raise ApiError(str(exc), status=409) from None
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(saved)


# ---------------------------------------------------------------------------
# Window Layouts & Preferences
# ---------------------------------------------------------------------------


@router.get("/workspace/layouts/{layout_key}")
def workspace_get_window_layout(layout_key: str):
    init_db()
    layout = repository.get_window_layout(layout_key)
    return ok(layout or {"layout_key": layout_key, "payload": {}, "updated_at": None})


@router.put("/workspace/layouts/{layout_key}")
def workspace_upsert_window_layout(layout_key: str, payload: WindowLayoutUpsertRequest):
    init_db()
    try:
        saved = repository.upsert_window_layout(layout_key, payload.payload)
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(saved)


# ---------------------------------------------------------------------------
# Ask UI Sessions
# ---------------------------------------------------------------------------


@router.get("/workspace/ask-sessions")
def workspace_list_ask_sessions():
    init_db()
    return ok({"sessions": repository.list_ask_ui_sessions()})


@router.put("/workspace/ask-sessions/{thread_id}")
def workspace_upsert_ask_session(thread_id: str, payload: AskUiSessionUpsertRequest):
    init_db()
    try:
        saved = repository.upsert_ask_ui_session(
            thread_id,
            title=payload.title,
            scope=payload.scope,
            messages=payload.messages,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(saved)


@router.delete("/workspace/ask-sessions/{thread_id}")
def workspace_delete_ask_session(thread_id: str):
    init_db()
    return ok({"deleted": repository.delete_ask_ui_session(thread_id)})


# ---------------------------------------------------------------------------
# Watched Vaults
# ---------------------------------------------------------------------------


@router.get("/workspace/watched-vaults")
def workspace_list_watched_vaults():
    init_db()
    return ok({"vaults": repository.list_watched_vaults()})


@router.post("/workspace/watched-vaults")
def workspace_upsert_watched_vault(payload: WatchedVaultCreateRequest):
    init_db()
    try:
        saved = repository.upsert_watched_vault(payload.folder_path, enabled=payload.enabled)
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    return ok(saved)


@router.delete("/workspace/watched-vaults/{vault_id}")
def workspace_delete_watched_vault(vault_id: str):
    init_db()
    if not repository.delete_watched_vault(vault_id):
        raise ApiError("监听目录不存在", status=404)
    return ok({"deleted": True, "id": vault_id})


# ---------------------------------------------------------------------------
# Local Note Image Attachments (Content-Addressed, Path-Contained)
# ---------------------------------------------------------------------------

_ATTACHMENT_ID_RE = re.compile(r"^[0-9a-f]{64}\.(png|jpg|jpeg|webp|gif)$")
_ATTACHMENT_MAX_BYTES = 15 * 1024 * 1024
_IMAGE_MIME_BY_EXT = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}


def _detect_image_ext(raw: bytes, filename: str, content_type: str) -> str | None:
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if raw.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if raw.startswith((b"GIF87a", b"GIF89a")):
        return ".gif"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return ".webp"
    ext = Path(filename or "").suffix.lower()
    if ext in _IMAGE_MIME_BY_EXT and (content_type or "").lower().startswith("image/"):
        return ".jpg" if ext == ".jpeg" else ext
    return None


def _attachments_dir(*, create: bool = False) -> Path:
    path = Path(config.DATABASE_PATH).parent / "note_attachments"
    if create:
        path.mkdir(parents=True, exist_ok=True)
    if path.is_symlink():
        raise OSError("附件目录不能是符号链接")
    return path


def _store_image_attachment(raw: bytes, filename: str = "", content_type: str = "") -> dict:
    if not raw:
        raise ApiError("图片内容为空", status=400)
    if len(raw) > _ATTACHMENT_MAX_BYTES:
        raise ApiError("图片大小不能超过 15 MB", status=413)
    ext = _detect_image_ext(raw, filename, content_type)
    if not ext:
        raise ApiError("仅支持 PNG / JPG / WebP / GIF 格式图片", status=400)
    digest = hashlib.sha256(raw).hexdigest()
    attachment_id = f"{digest}{ext}"
    root = _attachments_dir(create=True)
    target = (root / attachment_id).resolve()
    if target.parent != root.resolve() or target.is_symlink():
        raise ApiError("附件路径校验失败", status=400)
    if not target.exists():
        target.write_bytes(raw)
    return {
        "id": attachment_id,
        "filename": filename or attachment_id,
        "url": f"/api/v1/workspace/attachments/{attachment_id}",
        "mime_type": _IMAGE_MIME_BY_EXT.get(ext, "image/png"),
        "size": len(raw),
    }


@router.post("/workspace/attachments")
async def workspace_upload_attachment(file: UploadFile = File(...)):
    init_db()
    raw = await file.read(_ATTACHMENT_MAX_BYTES + 1)
    return ok(_store_image_attachment(raw, file.filename or "", file.content_type or ""))


@router.get("/workspace/attachments/{attachment_id}")
def workspace_get_attachment(attachment_id: str):
    if not _ATTACHMENT_ID_RE.fullmatch(attachment_id or ""):
        raise ApiError("无效的图片附件标识", status=400)
    root = _attachments_dir(create=False)
    target = (root / attachment_id).resolve()
    if target.parent != root.resolve() or target.is_symlink() or not target.is_file():
        raise ApiError("图片附件不存在", status=404)
    ext = target.suffix.lower()
    return FileResponse(
        target,
        media_type=_IMAGE_MIME_BY_EXT.get(ext, "application/octet-stream"),
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@router.get("/workspace/image-proxy")
def workspace_proxy_remote_image(url: str = Query(..., min_length=8, max_length=2048)):
    """SSRF 安全的远程图片代理（供 Markdown/网页资料在防盗链或离线缓存前加载图片）。"""
    from app.tools.web_fetcher import fetch_remote_image

    try:
        raw, mime = fetch_remote_image(url.strip())
    except ValueError as exc:
        raise ApiError(str(exc), status=400) from None
    except Exception as exc:
        raise ApiError(f"无法加载远程图片：{exc}", status=502) from None

    headers = {
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
    }
    if mime.lower().startswith("image/svg+xml"):
        headers["Content-Security-Policy"] = "default-src 'none'; sandbox"

    return Response(
        content=raw,
        media_type=mime,
        headers=headers,
    )
