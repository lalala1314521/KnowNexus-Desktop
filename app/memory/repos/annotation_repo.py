"""原文划线高亮与个人批注仓储（支持跨设备持久化与问答高权重召回）。"""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from typing import Any

from app.memory.database import get_connection

_VALID_COLORS = {"amber", "emerald", "sky", "rose"}


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _row_to_dict(row: Any) -> dict[str, Any]:
    return {
        "id": row["id"],
        "source_id": row["source_id"],
        "source_version_id": row["source_version_id"],
        "quote": row["quote"],
        "note": row["note"] or "",
        "color": row["color"] or "amber",
        "char_start": row["char_start"],
        "char_end": row["char_end"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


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
                          char_start, char_end, created_at, updated_at
                   FROM source_annotations
                   WHERE source_id = ? AND source_version_id = ?
                   ORDER BY created_at DESC, id DESC
                   LIMIT ?""",
                (source_id, source_version_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """SELECT id, source_id, source_version_id, quote, note, color,
                          char_start, char_end, created_at, updated_at
                   FROM source_annotations
                   WHERE source_id = ?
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
                      char_start, char_end, created_at, updated_at
               FROM source_annotations
               WHERE id = ?""",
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
) -> dict[str, Any]:
    clean_quote = (quote or "").strip()
    if not clean_quote:
        raise ValueError("划线摘录不能为空")
    clean_color = color if color in _VALID_COLORS else "amber"
    clean_note = (note or "").strip()
    now = _now()
    annotation_id = f"ann_{uuid.uuid4().hex[:12]}"

    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO source_annotations
                   (id, source_id, source_version_id, quote, note, color,
                    char_start, char_end, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                annotation_id,
                source_id,
                source_version_id,
                clean_quote,
                clean_note,
                clean_color,
                char_start,
                char_end,
                now,
                now,
            ),
        )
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
            f"UPDATE source_annotations SET {', '.join(updates)} WHERE id = ?",
            params,
        )
        conn.commit()
        if cursor.rowcount == 0:
            return None
        row = conn.execute(
            """SELECT id, source_id, source_version_id, quote, note, color,
                      char_start, char_end, created_at, updated_at
               FROM source_annotations
               WHERE id = ?""",
            (annotation_id,),
        ).fetchone()
        return _row_to_dict(row) if row else None
    finally:
        conn.close()


def delete_source_annotation(annotation_id: str, *, source_id: str | None = None) -> bool:
    conn = get_connection()
    try:
        if source_id:
            cursor = conn.execute(
                "DELETE FROM source_annotations WHERE id = ? AND source_id = ?",
                (annotation_id, source_id),
            )
        else:
            cursor = conn.execute(
                "DELETE FROM source_annotations WHERE id = ?",
                (annotation_id,),
            )
        if cursor.rowcount > 0:
            for sql, params in (
                (
                    """DELETE FROM note_links
                       WHERE (from_type = 'annotation' AND from_id = ?)
                          OR (to_type = 'annotation' AND to_id = ?)""",
                    (annotation_id, annotation_id),
                ),
                (
                    "DELETE FROM space_items WHERE item_type = 'annotation' AND item_id = ?",
                    (annotation_id,),
                ),
            ):
                try:
                    conn.execute(sql, params)
                except Exception:
                    pass
        conn.commit()
        return cursor.rowcount > 0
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
