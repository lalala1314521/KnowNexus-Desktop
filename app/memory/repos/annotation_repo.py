"""原文划线高亮与个人批注仓储（支持跨设备持久化与问答高权重召回）。"""

from __future__ import annotations

import json
import math
import sqlite3
import re
import uuid
from datetime import datetime, timezone
from collections.abc import Callable
from typing import Any

from app.memory.database import (
    delete_workspace_fts,
    get_connection,
    upsert_workspace_fts,
)

_VALID_COLORS = {"amber", "emerald", "sky", "rose"}


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _parse_rects_json(raw: Any) -> list[dict[str, float]] | None:
    if not raw:
        return None
    if isinstance(raw, list):
        return raw
    try:
        parsed = json.loads(str(raw))
    except Exception:
        return None
    if not isinstance(parsed, list) or not parsed:
        return None
    out: list[dict[str, float]] = []
    for item in parsed:
        if not isinstance(item, dict):
            continue
        try:
            x = float(item["x"])
            y = float(item["y"])
            w = float(item["w"])
            h = float(item["h"])
        except (KeyError, TypeError, ValueError):
            continue
        out.append({"x": x, "y": y, "w": w, "h": h})
    return out or None


def _validate_pdf_anchor(
    page: int | None,
    rects: list[dict[str, Any]] | None,
) -> tuple[int | None, list[dict[str, float]] | None]:
    clean_page: int | None = None
    if page is not None:
        if isinstance(page, bool) or not isinstance(page, int) or page < 1 or page > 50000:
            raise ValueError("page 必须为 1 到 50000 之间的正整数")
        clean_page = page

    if rects is None:
        return clean_page, None

    if not isinstance(rects, list) or len(rects) == 0:
        raise ValueError("rects 不能为空")
    if len(rects) > 200:
        raise ValueError("单条标注矩形数量不能超过 200")
    if clean_page is None:
        raise ValueError("提供 rects 时必须同时指定 page")

    clean_rects: list[dict[str, float]] = []
    for item in rects:
        if not isinstance(item, dict):
            raise ValueError("rects 元素必须为包含 x, y, w, h 的对象")
        try:
            x = float(item["x"])
            y = float(item["y"])
            w = float(item["w"])
            h = float(item["h"])
        except (KeyError, TypeError, ValueError):
            raise ValueError("rects 元素缺少有效的 x, y, w, h 数值") from None
        if not all(math.isfinite(v) for v in (x, y, w, h)):
            raise ValueError("rects 坐标必须为有限数值")
        if x < 0.0 or x > 1.0 or y < 0.0 or y > 1.0 or w <= 0.0 or w > 1.0 or h <= 0.0 or h > 1.0:
            raise ValueError("rects 坐标必须在归一化范围 [0, 1] 内且宽高大于 0")
        if x + w > 1.001 or y + h > 1.001:
            raise ValueError("rects 边界超出页面范围 [0, 1]")
        clean_rects.append({
            "x": round(min(1.0, max(0.0, x)), 6),
            "y": round(min(1.0, max(0.0, y)), 6),
            "w": round(min(1.0, w), 6),
            "h": round(min(1.0, h), 6),
        })
    return clean_page, clean_rects


def _row_to_dict(row: Any) -> dict[str, Any]:
    keys = row.keys() if hasattr(row, "keys") else ()
    page_val = row["page"] if "page" in keys else None
    rects_raw = row["rects_json"] if "rects_json" in keys else None
    return {
        "id": row["id"],
        "source_id": row["source_id"],
        "source_version_id": row["source_version_id"],
        "quote": row["quote"],
        "note": row["note"] or "",
        "color": row["color"] or "amber",
        "char_start": row["char_start"],
        "char_end": row["char_end"],
        "page": int(page_val) if page_val is not None else None,
        "rects": _parse_rects_json(rects_raw),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def list_all_source_annotations(*, limit: int | None = None) -> list[dict[str, Any]]:
    """查询全部未软删除的资料批注，按最近更新与创建时间倒序返回。"""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note, a.color,
                      a.char_start, a.char_end, a.page, a.rects_json, a.created_at, a.updated_at
               FROM source_annotations a JOIN source_documents d ON d.id = a.source_id
               WHERE a.deleted_at IS NULL AND d.deleted_at IS NULL
               ORDER BY a.updated_at DESC, a.created_at DESC, a.id DESC LIMIT ?""",
            (int(limit) if limit is not None else -1,),
        ).fetchall()
        return [_row_to_dict(row) for row in rows]
    finally:
        conn.close()


def list_source_annotations(
    source_id: str,
    source_version_id: str | None = None,
    *,
    limit: int = 200,
) -> list[dict[str, Any]]:
    conn = get_connection()
    try:
        if source_version_id:
            rows = conn.execute(
                """SELECT id, source_id, source_version_id, quote, note, color,
                          char_start, char_end, page, rects_json, created_at, updated_at
                   FROM source_annotations
                   WHERE source_id = ? AND source_version_id = ? AND deleted_at IS NULL
                   ORDER BY created_at DESC, id DESC
                   LIMIT ?""",
                (source_id, source_version_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """SELECT id, source_id, source_version_id, quote, note, color,
                          char_start, char_end, page, rects_json, created_at, updated_at
                   FROM source_annotations
                   WHERE source_id = ? AND deleted_at IS NULL
                   ORDER BY created_at DESC, id DESC
                   LIMIT ?""",
                (source_id, limit),
            ).fetchall()
        return [_row_to_dict(row) for row in rows]
    finally:
        conn.close()


def get_source_annotation(annotation_id: str) -> dict[str, Any] | None:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT id, source_id, source_version_id, quote, note, color,
                      char_start, char_end, page, rects_json, created_at, updated_at
               FROM source_annotations
               WHERE id = ? AND deleted_at IS NULL
                 AND source_id IN (SELECT id FROM source_documents WHERE deleted_at IS NULL)""",
            (annotation_id,),
        ).fetchone()
        return _row_to_dict(row) if row else None
    finally:
        conn.close()


def create_source_annotation(
    source_id: str,
    source_version_id: str,
    quote: str,
    *,
    note: str = "",
    color: str = "amber",
    char_start: int | None = None,
    char_end: int | None = None,
    page: int | None = None,
    rects: list[dict[str, Any]] | None = None,
    annotation_id: str | None = None,
    before_write: Callable[[sqlite3.Connection], None] | None = None,
) -> dict[str, Any]:
    clean_page, clean_rects = _validate_pdf_anchor(page, rects)
    clean_quote = (quote or "").strip()
    if not clean_quote:
        if clean_rects is not None and clean_page is not None:
            clean_quote = f"[第 {clean_page} 页框选区域]"
        else:
            raise ValueError("划线摘录不能为空")
    clean_color = color if color in _VALID_COLORS else "amber"
    clean_note = (note or "").strip()
    rects_json = json.dumps(clean_rects, ensure_ascii=False) if clean_rects is not None else None
    now = _now()
    annotation_id = annotation_id or f"ann_{uuid.uuid4().hex[:12]}"

    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        if before_write is not None:
            before_write(conn)
        if not conn.execute(
            """SELECT 1 FROM source_documents d JOIN source_versions v ON v.source_id = d.id
               WHERE d.id = ? AND v.id = ? AND d.deleted_at IS NULL""", (source_id, source_version_id),
        ).fetchone():
            raise ValueError("资料不存在或版本不匹配")
        conn.execute(
            """INSERT INTO source_annotations
                   (id, source_id, source_version_id, quote, note, color,
                    char_start, char_end, page, rects_json, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                annotation_id,
                source_id,
                source_version_id,
                clean_quote,
                clean_note,
                clean_color,
                char_start,
                char_end,
                clean_page,
                rects_json,
                now,
                now,
            ),
        )
        upsert_workspace_fts(conn, "annotation", annotation_id, clean_quote, clean_note)
        conn.commit()
    finally:
        conn.close()

    return {
        "id": annotation_id,
        "source_id": source_id,
        "source_version_id": source_version_id,
        "quote": clean_quote,
        "note": clean_note,
        "color": clean_color,
        "char_start": char_start,
        "char_end": char_end,
        "page": clean_page,
        "rects": clean_rects,
        "created_at": now,
        "updated_at": now,
    }


def update_source_annotation(
    annotation_id: str,
    *,
    note: str | None = None,
    color: str | None = None,
) -> dict[str, Any] | None:
    updates: list[str] = []
    params: list[Any] = []
    if note is not None:
        updates.append("note = ?")
        params.append(note.strip())
    if color is not None:
        if color not in _VALID_COLORS:
            raise ValueError("不支持的高亮颜色")
        updates.append("color = ?")
        params.append(color)
    if not updates:
        return get_source_annotation(annotation_id)

    now = _now()
    updates.append("updated_at = ?")
    params.append(now)
    params.append(annotation_id)

    conn = get_connection()
    try:
        cursor = conn.execute(
            f"""UPDATE source_annotations SET {', '.join(updates)} WHERE id = ? AND deleted_at IS NULL
                AND source_id IN (SELECT id FROM source_documents WHERE deleted_at IS NULL)""",
            params,
        )
        if cursor.rowcount == 0:
            conn.commit()
            return None
        row = conn.execute(
            """SELECT id, source_id, source_version_id, quote, note, color,
                      char_start, char_end, page, rects_json, created_at, updated_at
               FROM source_annotations
               WHERE id = ? AND deleted_at IS NULL""",
            (annotation_id,),
        ).fetchone()
        if row is not None:
            upsert_workspace_fts(conn, "annotation", annotation_id, row["quote"], row["note"])
        conn.commit()
        return _row_to_dict(row) if row else None
    finally:
        conn.close()


def delete_source_annotation(annotation_id: str, *, source_id: str | None = None) -> bool:
    conn = get_connection()
    try:
        if source_id:
            cursor = conn.execute(
                """UPDATE source_annotations SET deleted_at = ?, updated_at = ?
                   WHERE id = ? AND source_id = ? AND deleted_at IS NULL
                     AND source_id IN (SELECT id FROM source_documents WHERE deleted_at IS NULL)""",
                (_now(), _now(), annotation_id, source_id),
            )
        else:
            cursor = conn.execute(
                """UPDATE source_annotations SET deleted_at = ?, updated_at = ?
                   WHERE id = ? AND deleted_at IS NULL""",
                (_now(), _now(), annotation_id),
            )
        if cursor.rowcount > 0:
            delete_workspace_fts(conn, "annotation", annotation_id)
        # Extension metadata, links and space membership are preserved; active
        # readers exclude links whose endpoint is soft-deleted.
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def restore_source_annotation(annotation_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            """UPDATE source_annotations SET deleted_at = NULL, updated_at = ?
               WHERE id = ? AND deleted_at IS NOT NULL
                 AND source_id IN (SELECT id FROM source_documents WHERE deleted_at IS NULL)""",
            (_now(), annotation_id),
        )
        if cursor.rowcount > 0:
            restored = conn.execute(
                "SELECT quote, note FROM source_annotations WHERE id = ? AND deleted_at IS NULL",
                (annotation_id,),
            ).fetchone()
            if restored is not None:
                upsert_workspace_fts(
                    conn, "annotation", annotation_id, restored["quote"], restored["note"]
                )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def list_deleted_source_annotations(*, limit: int = 200) -> list[dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note, a.color,
                      a.char_start, a.char_end, a.created_at, a.updated_at, a.deleted_at,
                      d.title AS source_title
               FROM source_annotations a
               LEFT JOIN source_documents d ON d.id = a.source_id
               WHERE a.deleted_at IS NOT NULL
               ORDER BY a.deleted_at DESC, a.id DESC
               LIMIT ?""",
            (int(limit),),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def purge_source_annotation(annotation_id: str) -> bool:
    conn = get_connection()
    try:
        cursor = conn.execute(
            "DELETE FROM source_annotations WHERE id = ? AND deleted_at IS NOT NULL",
            (annotation_id,),
        )
        if cursor.rowcount > 0:
            conn.execute(
                """DELETE FROM note_links
                   WHERE (from_type = 'annotation' AND from_id = ?)
                      OR (to_type = 'annotation' AND to_id = ?)""",
                (annotation_id, annotation_id),
            )
            conn.execute(
                "DELETE FROM space_items WHERE item_type = 'annotation' AND item_id = ?",
                (annotation_id,),
            )
            delete_workspace_fts(conn, "annotation", annotation_id)
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def purge_expired_source_annotations(cutoff_iso: str | None) -> int:
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        # An explicit empty-trash request has no age cutoff.
        condition = "deleted_at IS NOT NULL AND (? IS NULL OR datetime(deleted_at) < datetime(?))"
        rows = conn.execute(
            f"SELECT id FROM source_annotations WHERE {condition}", (cutoff_iso, cutoff_iso),
        ).fetchall()
        for row in rows:
            conn.execute(
                """DELETE FROM note_links
                   WHERE (from_type = 'annotation' AND from_id = ?)
                      OR (to_type = 'annotation' AND to_id = ?)""",
                (row["id"], row["id"]),
            )
            conn.execute(
                "DELETE FROM space_items WHERE item_type = 'annotation' AND item_id = ?",
                (row["id"],),
            )
            delete_workspace_fts(conn, "annotation", str(row["id"]))
        cursor = conn.execute(
            f"DELETE FROM source_annotations WHERE {condition}", (cutoff_iso, cutoff_iso),
        )
        conn.commit()
        return int(cursor.rowcount)
    finally:
        conn.close()


def _extract_query_terms(query: str) -> set[str]:
    """提取中英文检索词元（含中文二/三字滑窗），用于匹配个人划线与批注。"""
    terms = set(re.findall(r"[a-z0-9_]{2,}", query.lower()))
    for phrase in re.findall(r"[\u4e00-\u9fff]+", query):
        if len(phrase) <= 3:
            if len(phrase) >= 2:
                terms.add(phrase)
        else:
            for size in (2, 3):
                for idx in range(len(phrase) - size + 1):
                    terms.add(phrase[idx : idx + size])
    return terms


def search_source_annotations(
    query: str,
    *,
    limit: int = 3,
    source_version_ids: list[str] | None = None,
    source_scope_id: str | None = None,
) -> list[dict[str, Any]]:
    """按固定资料范围检索高权重个人划线与批注，仅返回与提问真正相关的条目。"""
    if source_version_ids is not None and not source_version_ids:
        return []
    terms = _extract_query_terms(query)
    if not terms:
        return []

    conn = get_connection()
    try:
        if source_scope_id:
            rows = conn.execute(
                """SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note, a.color,
                          a.char_start, a.char_end, a.created_at, a.updated_at,
                          d.title, d.source_name, v.version_number
                   FROM source_annotations a
                   JOIN source_scope_members m
                     ON m.scope_id = ? AND m.source_version_id = a.source_version_id
                   JOIN source_documents d ON d.id = a.source_id
                   JOIN source_versions v ON v.id = a.source_version_id
                   WHERE a.deleted_at IS NULL AND d.deleted_at IS NULL
                   ORDER BY a.updated_at DESC
                   LIMIT 200""",
                (source_scope_id,),
            ).fetchall()
        elif source_version_ids is not None:
            placeholders = ",".join("?" for _ in source_version_ids)
            rows = conn.execute(
                f"""SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note, a.color,
                           a.char_start, a.char_end, a.created_at, a.updated_at,
                           d.title, d.source_name, v.version_number
                    FROM source_annotations a
                    JOIN source_documents d ON d.id = a.source_id
                    JOIN source_versions v ON v.id = a.source_version_id
                    WHERE a.source_version_id IN ({placeholders})
                      AND a.deleted_at IS NULL AND d.deleted_at IS NULL
                    ORDER BY a.updated_at DESC
                    LIMIT 200""",
                tuple(source_version_ids),
            ).fetchall()
        else:
            rows = conn.execute(
                """SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note, a.color,
                          a.char_start, a.char_end, a.created_at, a.updated_at,
                          d.title, d.source_name, v.version_number
                   FROM source_annotations a
                   JOIN source_documents d ON d.id = a.source_id AND d.archived_at IS NULL
                   JOIN source_versions v ON v.id = a.source_version_id
                   WHERE a.deleted_at IS NULL
                   ORDER BY a.updated_at DESC
                   LIMIT 200"""
            ).fetchall()
    finally:
        conn.close()

    scored: list[tuple[float, dict[str, Any]]] = []
    for row in rows:
        quote_text = str(row["quote"] or "")
        note_text = str(row["note"] or "")
        quote_lower = quote_text.lower()
        note_lower = note_text.lower()

        note_hits = sum(1 for t in terms if t in note_lower)
        quote_hits = sum(1 for t in terms if t in quote_lower)
        if note_hits == 0 and quote_hits == 0:
            continue

        # Personal written notes receive higher weight than raw highlight matches.
        score = note_hits * 2.4 + quote_hits * 1.2 + (0.6 if note_text.strip() else 0.0)
        scored.append(
            (
                score,
                {
                    **_row_to_dict(row),
                    "title": row["title"] or row["source_name"] or "原始资料",
                    "source_name": row["source_name"] or row["title"] or "原始资料",
                    "version_number": row["version_number"],
                    "score": round(score, 4),
                },
            )
        )

    scored.sort(key=lambda pair: (pair[0], pair[1]["updated_at"]), reverse=True)
    return [item for _, item in scored[:limit]]
