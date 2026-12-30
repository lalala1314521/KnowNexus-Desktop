"""原始资料与版本的数据访问。对象字节由 source_storage 管理，本模块只保存身份与正文。"""

import hashlib
import json
import logging
import re
import uuid
from datetime import datetime
from pathlib import Path

from app.config import config
from app.memory.database import get_connection, upsert_workspace_fts, workspace_fts_available
from app.memory.repos import source_index_repo

logger = logging.getLogger(__name__)
_SAFE_OBJECT_KEY_RE = re.compile(r"^[0-9a-f]{64}(?:\.[a-z0-9]{1,10})?$")


def _source(data: dict) -> dict:
    data["tags"] = json.loads(data.get("tags") or "[]")
    return data


def _version(data: dict) -> dict:
    # content_hash identifies the import or derivation manifest, never assume it hashes the file.
    if data.get("original_version_id"):
        data["object_key"] = data.pop("origin_key", None) or ""
        data["original_content_hash"] = data.pop("origin_hash", None)
        for attr in ("original_size", "original_filename", "mime_type"):
            data[attr] = data.pop("origin_" + attr, None)
    else:
        data["original_content_hash"] = data["content_hash"]
    return {key: val for key, val in data.items() if not key.startswith("origin_")}


_ORIGINAL_COLUMNS = """
    o.object_key AS origin_key, o.content_hash AS origin_hash, o.original_size AS origin_original_size,
    o.original_filename AS origin_original_filename, o.mime_type AS origin_mime_type"""
_ORIGINAL_JOIN = """
    LEFT JOIN source_versions o ON o.id = v.original_version_id AND o.source_id = v.source_id
    AND o.version_kind = 'original'"""


def _read_version(conn, version_id: str) -> dict | None:
    row = conn.execute(
        f"""SELECT v.*, {_ORIGINAL_COLUMNS} FROM source_versions v {_ORIGINAL_JOIN}
            JOIN source_documents owner ON owner.id = v.source_id AND owner.deleted_at IS NULL WHERE v.id = ?""",
        (version_id,),
    ).fetchone()
    return _version(dict(row)) if row else None


class VersionConflict(ValueError):
    """The requested base is no longer the current version."""


def append_revision(source_id: str, base_id: str, content: str, *, kind: str) -> dict:
    """Compare and publish one immutable revision with its pending index in the same transaction."""
    if kind not in {"edit", "reparse"} or not content.strip():
        raise ValueError("无效的资料版本")
    digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        doc = conn.execute(
            """SELECT current_version_id FROM source_documents
               WHERE id = ? AND archived_at IS NULL AND deleted_at IS NULL""", (source_id,),
        ).fetchone()
        current = _read_version(conn, doc["current_version_id"]) if doc else None
        if not current or current["source_id"] != source_id:
            raise VersionConflict("资料已归档、删除或缺少当前版本，请刷新资料库。")
        # A retry can only acknowledge its own direct successor, never a later unrelated edit.
        retry = current["parent_version_id"] == base_id and current["version_kind"] == kind
        same = current["parse_status"] == "ready" and current["parsed_content"] == content
        if current["id"] != base_id and not (retry and same):
            raise VersionConflict("资料已有更新，请保留草稿并核对最新版本后再保存。")
        if same:
            conn.commit()
            return current
        original_id = current["original_version_id"] or base_id
        manifest = ["source-revision/v1", kind, base_id, original_id, digest, "text/v1"]
        identity = hashlib.sha256(json.dumps(manifest, separators=(",", ":")).encode()).hexdigest()
        version_id = uuid.uuid4().hex[:16]
        conn.execute(
            """INSERT INTO source_versions
               (id, source_id, version_number, content_hash, parsed_content, parse_status,
                parent_version_id, original_version_id, version_kind, body_sha256)
               VALUES (?, ?, ?, ?, ?, 'ready', ?, ?, ?, ?)""",
            (version_id, source_id, current["version_number"] + 1, identity, content,
             base_id, original_id, kind, digest),
        )
        published = conn.execute(
            """UPDATE source_documents SET updated_at = ?
               WHERE id = ? AND current_version_id = ?""",
            (datetime.now().isoformat(), source_id, version_id),
        )
        saved = _read_version(conn, version_id)
        if not published.rowcount or not saved:
            raise VersionConflict("未能切换到新版本，请刷新后重试。")
        conn.commit()
        return saved
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_or_create_source(
    *, canonical_key: str, title: str, source_type: str, source_name: str = "",
    job: dict | None = None,
) -> dict:
    persisted_job = job if isinstance(job, dict) and job.get("_persisted") is True else None
    database_path = persisted_job.get("_database_path") if persisted_job else None
    conn = get_connection(database_path)
    try:
        # Serialize identity lookup with archive/reimport and preserve the archived
        # document's ID, versions and references when its name is reused.
        conn.execute("BEGIN IMMEDIATE")
        if persisted_job:
            from app.memory.repos.generation_write_guard import assert_generation_core_write

            assert_generation_core_write(conn, job=persisted_job)
        row = conn.execute("SELECT * FROM source_documents WHERE canonical_key = ?", (canonical_key,)).fetchone()
        if row:
            if row["archived_at"] is None and row["deleted_at"] is None:
                conn.commit()
                return _source(dict(row))
            conn.execute(
                "UPDATE source_documents SET canonical_key = ? WHERE id = ?",
                (f"retired:{uuid.uuid4().hex}", row["id"]),
            )
        source_id = uuid.uuid4().hex[:16]
        now = datetime.now().isoformat()
        conn.execute(
            """INSERT INTO source_documents
               (id, canonical_key, title, source_type, source_name, tags, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, '[]', ?, ?)""",
            (source_id, canonical_key, title or source_name or "未命名资料", source_type, source_name, now, now),
        )
        conn.commit()
        return _source(dict(conn.execute("SELECT * FROM source_documents WHERE id = ?", (source_id,)).fetchone()))
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def find_version_by_hash(source_id: str, content_hash: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT * FROM source_versions WHERE source_id = ? AND content_hash = ? AND version_kind = 'original'",
            (source_id, content_hash),
        ).fetchone()
        return _version(dict(row)) if row else None
    finally:
        conn.close()


def create_version(
    *, source_id: str, content_hash: str, original_filename: str = "", mime_type: str = "",
    original_size: int = 0, object_key: str = "", parsed_content: str = "",
    parse_status: str = "received", parse_error: str = "", job: dict | None = None,
) -> dict:
    persisted_job = job if isinstance(job, dict) and job.get("_persisted") is True else None
    database_path = persisted_job.get("_database_path") if persisted_job else None
    conn = get_connection(database_path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        if persisted_job:
            from app.memory.repos.generation_write_guard import assert_generation_core_write

            assert_generation_core_write(conn, job=persisted_job)
        if not conn.execute(
            "SELECT 1 FROM source_documents WHERE id = ? AND deleted_at IS NULL", (source_id,),
        ).fetchone():
            raise ValueError("资料不存在或已删除，无法写入新版本")
        existing = conn.execute(
            "SELECT * FROM source_versions WHERE source_id = ? AND content_hash = ? AND version_kind = 'original'",
            (source_id, content_hash),
        ).fetchone()
        if existing:
            conn.commit()
            return _version(dict(existing))
        row = conn.execute(
            "SELECT COALESCE(MAX(version_number), 0) AS latest FROM source_versions WHERE source_id = ?",
            (source_id,),
        ).fetchone()
        version_id = uuid.uuid4().hex[:16]
        version_number = int(row["latest"] or 0) + 1
        conn.execute(
            """INSERT INTO source_versions
               (id, source_id, version_number, content_hash, original_filename, mime_type,
                original_size, object_key, parsed_content, parse_status, parse_error, body_sha256)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (version_id, source_id, version_number, content_hash, original_filename, mime_type,
             original_size, object_key, parsed_content, parse_status, parse_error,
             hashlib.sha256((parsed_content or "").encode("utf-8")).hexdigest()),
        )
        conn.execute("UPDATE source_documents SET updated_at = ? WHERE id = ?", (datetime.now().isoformat(), source_id))
        conn.commit()
        return _version(dict(conn.execute("SELECT * FROM source_versions WHERE id = ?", (version_id,)).fetchone()))
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def update_version(version_id: str, **updates) -> dict | None:
    allowed = {"parsed_content", "parse_status", "parse_error", "object_key", "original_size", "mime_type"}
    values = {key: value for key, value in updates.items() if key in allowed}
    if not values:
        return get_version(version_id)
    conn = get_connection()
    try:
        # Serialize the read/compare/write sequence with parser retries so the
        # body hash and invalidation state are derived from one write snapshot.
        conn.execute("BEGIN IMMEDIATE")
        existing = conn.execute(
            "SELECT parsed_content, parse_status, version_kind FROM source_versions WHERE id = ?",
            (version_id,),
        ).fetchone()
        if not existing:
            return None
        index_input_changed = (
            ("parsed_content" in values and values["parsed_content"] != existing["parsed_content"])
            or ("parse_status" in values and values["parse_status"] != existing["parse_status"])
        )
        if existing["version_kind"] != "original" or (
            index_input_changed and (existing["parse_status"] == "ready" or existing["parsed_content"])
        ):
            raise ValueError("已保存的正文不可覆盖，请追加资料版本。")
        conn.execute(
            f"UPDATE source_versions SET {', '.join(f'{key} = ?' for key in values)} WHERE id = ?",
            (*values.values(), version_id),
        )
        if index_input_changed:
            parsed_content = values.get("parsed_content", existing["parsed_content"]) or ""
            parse_status = values.get("parse_status", existing["parse_status"])
            content_sha256 = hashlib.sha256(parsed_content.encode("utf-8")).hexdigest()
            conn.execute("UPDATE source_versions SET body_sha256 = ? WHERE id = ?", (content_sha256, version_id))
            conn.execute(
                """UPDATE source_index_states SET current_content_sha256 = ?, status = ?, error = NULL,
                       updated_at = ? WHERE source_version_id = ?""",
                (content_sha256, "needs_rebuild" if parse_status == "ready" else "pending",
                 datetime.now().isoformat(), version_id),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM source_versions WHERE id = ?", (version_id,)).fetchone()
        return _version(dict(row)) if row else None
    finally:
        conn.close()


def get_version(version_id: str, *, database_path=None) -> dict | None:
    conn = get_connection(database_path)
    try:
        return _read_version(conn, version_id)
    finally:
        conn.close()


def _rendered_span(text: str, quote: str) -> tuple[int, int] | None:
    """Map collapsed DOM whitespace back to a single contiguous span in the original."""
    import re

    needle = " ".join(quote.split())
    if not needle:
        return None
    rendered = re.sub(r"\s+", " ", text)
    left = rendered.find(needle)
    if left < 0 or rendered.find(needle, left + 1) >= 0:
        return None
    right = left + len(needle)
    for run in re.finditer(r"\s{2,}", text):
        if run.start() >= right:
            break
        delta = len(run[0]) - 1
        if run.start() < left:
            left += delta
        right += delta
    return left, right


def read_focused_passage(
    focus: dict, source_version_ids: list[str] | None, source_scope_id: str | None,
) -> dict:
    """Validate a reader selection against the original text inside its pinned scope."""
    from app.memory.repos.source_scope_repo import ScopeError, scope_sql

    conn = get_connection()
    try:
        predicate, args = scope_sql(
            conn, source_version_ids=source_version_ids, source_scope_id=source_scope_id,
        )
        row = conn.execute(
            f"""SELECT v.id AS source_version_id, v.source_id, v.version_number, v.parsed_content, d.title
                FROM source_versions v JOIN source_documents d ON d.id = v.source_id
                WHERE v.id = ? AND v.parse_status = 'ready' AND d.deleted_at IS NULL AND ({predicate})""",
            (focus["source_version_id"], *args),
        ).fetchone()
    finally:
        conn.close()
    if row is None:
        raise ScopeError("当前阅读版本不在问答范围内，请重新选择资料。")
    result = dict(row)
    text = result.pop("parsed_content") or ""
    quote = focus["quote"]
    start = focus.get("char_start")
    if start is None:
        start = text.find(quote)
        if start < 0 and (span := _rendered_span(text, quote)):
            start, end = span
            return {**result, "text": text[start:end], "char_start": start, "char_end": end}
        if start >= 0 and text.find(quote, start + 1) >= 0:
            raise ScopeError("划词片段在原文中多次出现，请扩大选区后重试。")
    end = start + len(quote)
    if not quote.strip() or start < 0 or text[start:end] != quote:
        raise ScopeError("聚焦内容与当前版本原文不一致，请刷新或重新选取。")
    return {**result, "text": text[start:end], "char_start": start, "char_end": end}


def list_source_object_references() -> list[dict]:
    """Return managed object identities without loading parsed source content."""
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT DISTINCT object_key, content_hash FROM source_versions WHERE object_key != ''"
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def source_object_is_referenced(object_key: str) -> bool:
    conn = get_connection()
    try:
        return conn.execute(
            "SELECT 1 FROM source_versions WHERE object_key = ? LIMIT 1", (object_key,)
        ).fetchone() is not None
    finally:
        conn.close()


_FORMAT_EXTENSION_MAP: dict[str, tuple[str, ...]] = {
    "TXT": (".txt", ".rst", ".log", ".csv"),
    "MD": (".md", ".markdown", ".mdx"),
    "PDF": (".pdf",),
    "DOCX": (".docx", ".doc"),
    "HTML": (".html", ".htm"),
    "PY": (".py",),
    "JSON": (".json",),
    "IPYNB": (".ipynb",),
}


def _match_source_query_fuzzy(row: dict, raw_query: str) -> bool:
    """支持资料库搜索框的文件名/路径/一级标题子串、多词与有序模糊匹配。"""
    q = (raw_query or "").strip().casefold()
    if not q:
        return True
    haystacks = [
        str(row.get("title") or ""),
        str(row.get("source_name") or ""),
        str(row.get("latest_original_filename") or ""),
        str(row.get("latest_content") or ""),
    ]
    combined = " ".join(haystacks).casefold()
    if q in combined:
        return True
    parts = [p for p in re.split(r"[\s/\\._-]+", q) if p]
    if len(parts) >= 2 and all(part in combined for part in parts):
        return True
    norm_q = "".join(ch for ch in q if ch.isalnum())
    if len(norm_q) >= 3:
        for candidate in haystacks[:3]:
            norm_c = "".join(ch for ch in candidate.casefold() if ch.isalnum())
            if not norm_c:
                continue
            if norm_q in norm_c:
                return True
            pos = 0
            positions: list[int] = []
            for ch in norm_q:
                found = norm_c.find(ch, pos)
                if found == -1:
                    positions = []
                    break
                positions.append(found)
                pos = found + 1
            if positions:
                span = positions[-1] - positions[0] + 1
                if span <= max(len(norm_q) * 3, len(norm_q) + 6):
                    return True
    return False


def list_sources(
    query: str = "",
    limit: int = 100,
    include_archived: bool = False,
    *,
    archived_only: bool = False,
    offset: int = 0,
    source_type: str = "",
    space_id: str = "",
    tag: str = "",
) -> list[dict]:
    conn = get_connection()
    try:
        clauses = []
        params: list = []
        clauses.append("d.deleted_at IS NULL")
        if archived_only:
            clauses.append("d.archived_at IS NOT NULL")
        elif not include_archived:
            clauses.append("d.archived_at IS NULL")
        clean_type = (source_type or "").strip().upper()
        if clean_type and clean_type not in {"ALL", "全部"}:
            exts = _FORMAT_EXTENSION_MAP.get(clean_type, ())
            ext_clauses = []
            ext_params: list[str] = []
            for ext in exts:
                ext_clauses.append("LOWER(COALESCE(o.original_filename, v.original_filename, '')) LIKE ?")
                ext_params.append(f"%{ext}")
                ext_clauses.append("LOWER(COALESCE(d.source_name, '')) LIKE ?")
                ext_params.append(f"%{ext}")
            if clean_type == "TXT":
                base_type_clause = "UPPER(COALESCE(d.source_type, '')) IN ('TXT', 'TEXT')"
            elif clean_type == "正文":
                base_type_clause = "UPPER(COALESCE(d.source_type, '')) = 'EXTRACTED_TEXT'"
            else:
                base_type_clause = "UPPER(COALESCE(d.source_type, '')) = ?"
                ext_params.insert(0, clean_type)
            if ext_clauses:
                clauses.append(f"({base_type_clause} OR {' OR '.join(ext_clauses)})")
            else:
                clauses.append(base_type_clause)
            params.extend(ext_params)
        clean_space = (space_id or "").strip()
        if clean_space:
            clauses.append(
                """EXISTS (
                    SELECT 1 FROM space_items si
                    JOIN spaces sp ON sp.id = si.space_id
                    WHERE si.space_id = ?
                      AND sp.deleted_at IS NULL
                      AND si.item_type = 'source'
                      AND si.item_id = d.id
                )"""
            )
            params.append(clean_space)
        clean_tag = (tag or "").strip().strip("#")
        if clean_tag:
            like_tag = f'%"{clean_tag}"%'
            clauses.append(
                """(
                    EXISTS (
                        SELECT 1 FROM knowledge_graphs kg
                        WHERE kg.source_id = d.id AND kg.archived_at IS NULL AND kg.tags LIKE ?
                    )
                    OR EXISTS (
                        SELECT 1 FROM standalone_notes sn
                        WHERE sn.source_id = d.id AND sn.deleted_at IS NULL AND sn.tags_json LIKE ?
                    )
                    OR EXISTS (
                        SELECT 1 FROM source_annotations sa
                        JOIN annotation_extensions ae ON ae.annotation_id = sa.id
                        WHERE sa.source_id = d.id AND sa.deleted_at IS NULL AND ae.tags_json LIKE ?
                    )
                )"""
            )
            params.extend((like_tag, like_tag, like_tag))
        clean_query = (query or "").strip()
        safe_limit = max(1, min(int(limit), 1000))
        safe_offset = max(0, int(offset))
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql_limit = 2000 if clean_query else safe_limit
        sql_offset = 0 if clean_query else safe_offset
        params.extend((sql_limit, sql_offset))
        rows = conn.execute(
            f"""SELECT d.*, v.id AS latest_version_id, v.version_number AS latest_version,
                       v.content_hash AS latest_hash, v.parse_status AS latest_parse_status,
                       COALESCE(o.original_filename, v.original_filename) AS latest_original_filename,
                       COALESCE(o.original_size, v.original_size) AS latest_size,
                       COALESCE(o.object_key, v.object_key) AS latest_object_key,
                       SUBSTR(v.parsed_content, 1, 240) AS latest_content,
                       ist.status AS __index_status,
                       ist.building_generation_id AS __index_building_generation_id,
                       ist.error AS __index_error,
                       CASE WHEN v.parse_status = 'ready'
                                  AND active_gen.status = 'ready'
                                  AND active_gen.chunk_spec = '{source_index_repo.CHUNK_SPEC}'
                                  AND active_gen.content_sha256 = ist.current_content_sha256
                            THEN 1 ELSE 0 END AS __index_active,
                       CASE WHEN v.parse_status = 'ready'
                                  AND active_gen.status = 'ready'
                                  AND active_gen.chunk_spec = '{source_index_repo.CHUNK_SPEC}'
                                  AND active_gen.content_sha256 = ist.current_content_sha256
                            THEN (SELECT COUNT(*) FROM source_index_chunks c
                                  WHERE c.source_version_id = v.id
                                    AND c.generation_id = active_gen.id)
                            ELSE 0 END AS __index_chunk_count,
                       (SELECT COUNT(*) FROM source_versions all_v WHERE all_v.source_id = d.id) AS version_count,
                       (SELECT COUNT(*) FROM knowledge_graphs g WHERE g.source_id = d.id) AS graph_count
                FROM source_documents d
                LEFT JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id
                {_ORIGINAL_JOIN}
                LEFT JOIN source_index_states ist ON ist.source_version_id = v.id
                LEFT JOIN source_index_generations active_gen
                  ON active_gen.id = ist.active_generation_id
                 AND active_gen.source_version_id = v.id
                {where}
                ORDER BY d.updated_at DESC, d.id DESC LIMIT ? OFFSET ?""",
            params,
        ).fetchall()
        matched_rows = [dict(row) for row in rows]
        if clean_query:
            matched_rows = [
                r for r in matched_rows if _match_source_query_fuzzy(r, clean_query)
            ][safe_offset:safe_offset + safe_limit]
        sources = []
        for row in matched_rows:
            source = _source(row)
            source.pop("latest_original_filename", None)
            index_status = source.pop("__index_status", None)
            building_generation_id = source.pop("__index_building_generation_id", None)
            index_error = source.pop("__index_error", None)
            active = bool(source.pop("__index_active", 0))
            chunk_count = int(source.pop("__index_chunk_count", 0) or 0)
            parse_ready = source.get("latest_parse_status") == "ready"
            status = index_status or "pending"
            if not parse_ready:
                status = "pending"
            elif active and status == "ready":
                status = "ready"
            elif not active and status == "ready":
                status = "needs_rebuild"
            source["index_state"] = {
                "active": active,
                "building": bool(parse_ready and building_generation_id),
                "status": status,
                "chunk_count": chunk_count,
                "needs_rebuild": bool(parse_ready and not active),
                "error": index_error,
            }
            sources.append(source)
        return sources
    finally:
        conn.close()


def get_library_overview() -> dict:
    """Return authoritative workspace entity counts without loading full rows."""
    conn = get_connection()
    try:
        sources = int(
            conn.execute("SELECT COUNT(*) FROM source_documents WHERE archived_at IS NULL AND deleted_at IS NULL").fetchone()[0]
        )
        archived_sources = int(
            conn.execute("SELECT COUNT(*) FROM source_documents WHERE archived_at IS NOT NULL AND deleted_at IS NULL").fetchone()[0]
        )
        notes = int(
            conn.execute("SELECT COUNT(*) FROM standalone_notes WHERE deleted_at IS NULL").fetchone()[0]
        )
        annotations = int(
            conn.execute(
                """SELECT COUNT(*) FROM source_annotations a JOIN source_documents d ON d.id = a.source_id
                   WHERE a.deleted_at IS NULL AND d.deleted_at IS NULL"""
            ).fetchone()[0]
        )
        graphs = int(
            conn.execute("SELECT COUNT(*) FROM knowledge_graphs WHERE archived_at IS NULL").fetchone()[0]
        )
        return {
            "sources": sources,
            "archived_sources": archived_sources,
            "notes": notes,
            "annotations": annotations,
            "graphs": graphs,
        }
    finally:
        conn.close()


def archive_source(source_id: str) -> bool:
    """Hide a source from ordinary lists without changing its versions or graphs."""
    from datetime import datetime

    conn = get_connection()
    try:
        cursor = conn.execute(
            """UPDATE source_documents SET archived_at = COALESCE(archived_at, ?), updated_at = ?
               WHERE id = ? AND deleted_at IS NULL""",
            (datetime.now().isoformat(), datetime.now().isoformat(), source_id),
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def restore_source(source_id: str) -> bool:
    """Restore an archived source while preserving its entire history."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "UPDATE source_documents SET archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND deleted_at IS NULL",
            (source_id,),
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def list_archived_sources(*, limit: int = 200) -> list[dict]:
    return _list_inactive_sources(deleted=False, limit=limit)


def list_deleted_sources(*, limit: int = 200) -> list[dict]:
    return _list_inactive_sources(deleted=True, limit=limit)


def _list_inactive_sources(*, deleted: bool, limit: int) -> list[dict]:
    condition = "deleted_at IS NOT NULL" if deleted else "deleted_at IS NULL"
    conn = get_connection()
    try:
        rows = conn.execute(
            f"""SELECT id, title, source_type, source_name, archived_at, deleted_at, updated_at
               FROM source_documents
               WHERE archived_at IS NOT NULL AND {condition}
               ORDER BY COALESCE(deleted_at, archived_at) DESC, id DESC
               LIMIT ?""",
            (int(limit),),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def trash_source(source_id: str) -> bool:
    conn = get_connection()
    try:
        changed = conn.execute(
            """UPDATE source_documents SET archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                      deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND deleted_at IS NULL""", (source_id,),
        ).rowcount
        if changed and workspace_fts_available(conn):
            conn.execute(
                """DELETE FROM workspace_search_fts WHERE entity_type = 'annotation'
                   AND entity_id IN (SELECT id FROM source_annotations WHERE source_id = ?)""", (source_id,),
            )
        conn.commit()
        return bool(changed)
    finally:
        conn.close()


def restore_archived_source(source_id: str) -> bool:
    """Legacy repository name for the trash action. Archives use restore_source."""
    conn = get_connection()
    try:
        changed = conn.execute(
            """UPDATE source_documents SET archived_at = NULL, deleted_at = NULL, updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND deleted_at IS NOT NULL""", (source_id,),
        ).rowcount
        if changed:
            for row in conn.execute(
                "SELECT id, quote, note FROM source_annotations WHERE source_id = ? AND deleted_at IS NULL",
                (source_id,),
            ):
                upsert_workspace_fts(conn, "annotation", row["id"], row["quote"], row["note"])
        conn.commit()
        return bool(changed)
    finally:
        conn.close()


def _collect_unreferenced_object_keys(conn, candidate_keys: set[str]) -> set[str]:
    """Return candidate object_keys that have zero remaining references in source_versions."""
    orphans: set[str] = set()
    for key in candidate_keys:
        clean_key = (key or "").strip()
        if not clean_key:
            continue
        still_used = conn.execute(
            "SELECT 1 FROM source_versions WHERE object_key = ? LIMIT 1",
            (clean_key,),
        ).fetchone()
        if still_used is None:
            orphans.add(clean_key)
    return orphans


def _delete_orphan_source_objects(object_keys: set[str]) -> int:
    """Safely remove unreferenced source_objects/ files strictly within the managed object dir."""
    if not object_keys:
        return 0
    object_dir = Path(config.DATABASE_PATH).expanduser().resolve().parent / "source_objects"
    if not object_dir.is_dir() or object_dir.is_symlink():
        return 0
    try:
        resolved_dir = object_dir.resolve()
    except OSError:
        return 0

    removed = 0
    for key in sorted(object_keys):
        if (
            not isinstance(key, str)
            or key in {".", ".."}
            or Path(key).name != key
            or not _SAFE_OBJECT_KEY_RE.fullmatch(key)
        ):
            continue
        # Re-check after commit in case a concurrent import re-referenced the same content hash.
        if source_object_is_referenced(key):
            continue
        candidate = object_dir / key
        if candidate.is_symlink() or not candidate.is_file():
            continue
        try:
            resolved_candidate = candidate.resolve()
            if resolved_candidate.parent != resolved_dir:
                continue
            resolved_candidate.unlink(missing_ok=True)
            removed += 1
        except OSError as exc:
            logger.warning("清理孤立资料原件失败 (%s): %s", key, exc)
    return removed


def delete_source_version(version_id: str) -> bool:
    """Permanently delete a single source_version, its FTS5 entries, and any unreferenced original."""
    orphan_keys: set[str] = set()
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT id, object_key FROM source_versions WHERE id = ?",
            (version_id,),
        ).fetchone()
        if not row:
            conn.commit()
            return False
        if conn.execute(
            "SELECT 1 FROM source_versions WHERE original_version_id = ? OR parent_version_id = ? LIMIT 1",
            (version_id, version_id),
        ).fetchone():
            return False
        candidate_keys = {str(row["object_key"])} if row["object_key"] else set()
        _clear_version_references(conn, [version_id])
        conn.execute(
            "UPDATE source_documents SET current_version_id = NULL WHERE current_version_id = ?", (version_id,),
        )
        cursor = conn.execute(
            "DELETE FROM source_versions WHERE id = ?",
            (version_id,),
        )
        if cursor.rowcount > 0 and candidate_keys:
            orphan_keys = _collect_unreferenced_object_keys(conn, candidate_keys)
        conn.commit()
        deleted = cursor.rowcount > 0
    except BaseException:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()

    if deleted and orphan_keys:
        _delete_orphan_source_objects(orphan_keys)
    return deleted


def _clear_version_references(conn, version_ids: list[str], *, source_id: str | None = None) -> None:
    # Collect identities before FK cascades. FTS and polymorphic links have no foreign keys.
    conn.execute("CREATE TEMP TABLE IF NOT EXISTS purged_versions(id TEXT PRIMARY KEY)")
    conn.execute("DELETE FROM temp.purged_versions")
    conn.executemany("INSERT INTO temp.purged_versions VALUES (?)", ((v,) for v in version_ids))
    source_index_repo.delete_fts_for_versions(conn, version_ids)
    annotation_ids = """SELECT id FROM source_annotations
                        WHERE source_version_id IN (SELECT id FROM temp.purged_versions) OR source_id = ?"""
    if workspace_fts_available(conn):
        conn.execute(
            f"DELETE FROM workspace_search_fts WHERE entity_type = 'annotation' AND entity_id IN ({annotation_ids})",
            (source_id,),
        )
    conn.execute(
        f"DELETE FROM space_items WHERE item_type = 'annotation' AND item_id IN ({annotation_ids})", (source_id,),
    )
    for side in ("from", "to"):
        conn.execute(
            f"DELETE FROM note_links WHERE {side}_type = 'annotation' AND {side}_id IN ({annotation_ids})",
            (source_id,),
        )

    # Preserve user outlines, nodes, overlays and notes. Remove source replicas, including
    # chapters created before the introduction of explicit version bindings.
    graph_ids = conn.execute(
        """WITH RECURSIVE affected(id) AS (
               SELECT id FROM knowledge_graphs WHERE source_id = ?
                  OR source_version_id IN (SELECT id FROM temp.purged_versions)
                  OR id IN (SELECT graph_id FROM graph_source_spans
                            WHERE source_version_id IN (SELECT id FROM temp.purged_versions))
               UNION
               SELECT g.id FROM knowledge_graphs g JOIN affected a ON a.id = g.parent_graph_id
               WHERE g.source_id IS NULL AND g.source_version_id IS NULL AND g.source_type = 'long_text'
           ) SELECT id FROM affected""", (source_id,),
    ).fetchall()
    from app.memory.repos.generation_job_repo import redact_source_jobs

    redact_source_jobs(
        conn, source_id=source_id, version_ids=version_ids, graph_ids=[row["id"] for row in graph_ids],
    )
    for row in graph_ids:
        key = (row["id"],)
        conn.execute("DELETE FROM content_chunks WHERE graph_id = ?", key)
        conn.execute("DELETE FROM graph_source_spans WHERE graph_id = ?", key)
        conn.execute("UPDATE graph_content_contracts SET sources = '[]' WHERE graph_id = ?", key)
        conn.execute(
            """UPDATE knowledge_graphs SET source_id = NULL, source_version_id = NULL,
                      markdown_outline = CASE WHEN source_type = 'vault' AND markdown_outline = raw_content
                                              THEN '' ELSE markdown_outline END,
                      raw_content = '', source_name = '', source_detached_at = CURRENT_TIMESTAMP,
                      updated_at = CURRENT_TIMESTAMP WHERE id = ?""", key,
        )


def purge_deleted_sources(*, source_id: str | None = None, before: str | None = None) -> int:
    """Use one writer snapshot for eligibility, dependent rows and final deletion."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        rows = conn.execute(
            """SELECT id FROM source_documents WHERE deleted_at IS NOT NULL
               AND (? IS NULL OR id = ?) AND (? IS NULL OR datetime(deleted_at) < datetime(?))""",
            (source_id, source_id, before, before),
        ).fetchall()
        candidate_keys: set[str] = set()
        for row in rows:
            sid = row["id"]
            versions = conn.execute(
                "SELECT id, object_key FROM source_versions WHERE source_id = ?", (sid,),
            ).fetchall()
            candidate_keys.update(v["object_key"] for v in versions if v["object_key"])
            _clear_version_references(conn, [v["id"] for v in versions], source_id=sid)
            conn.execute("DELETE FROM space_items WHERE item_type = 'source' AND item_id = ?", (sid,))
            conn.execute(
                """DELETE FROM note_links WHERE (from_type = 'source' AND from_id = ?)
                   OR (to_type = 'source' AND to_id = ?)""", (sid, sid),
            )
            conn.execute("DELETE FROM source_documents WHERE id = ? AND deleted_at IS NOT NULL", (sid,))
        orphan_keys = _collect_unreferenced_object_keys(conn, candidate_keys)
        conn.commit()
    finally:
        conn.close()
    if orphan_keys:
        _delete_orphan_source_objects(orphan_keys)
    return len(rows)


def purge_archived_source(source_id: str) -> bool:
    return bool(purge_deleted_sources(source_id=source_id))


def purge_expired_archived_sources(cutoff_iso: str) -> int:
    return purge_deleted_sources(before=cutoff_iso)


def update_source_title(source_id: str, title: str) -> dict | None:
    clean = (title or "").strip()
    if not clean:
        return None
    conn = get_connection()
    try:
        now = datetime.now().isoformat()
        cursor = conn.execute(
            "UPDATE source_documents SET title = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
            (clean[:240], now, source_id),
        )
        conn.commit()
        if cursor.rowcount <= 0:
            return None
        row = conn.execute("SELECT * FROM source_documents WHERE id = ?", (source_id,)).fetchone()
        return _source(dict(row)) if row else None
    finally:
        conn.close()


def get_source(source_id: str) -> dict | None:
    conn = get_connection()
    try:
        conn.execute("BEGIN")
        row = conn.execute(
            "SELECT * FROM source_documents WHERE id = ? AND deleted_at IS NULL", (source_id,),
        ).fetchone()
        if not row:
            return None
        source = _source(dict(row))
        versions = conn.execute(
            f"""SELECT v.id, v.source_id, v.version_number, v.content_hash, v.original_filename,
                       v.mime_type, v.original_size, v.object_key, v.parse_status, v.parse_error, v.captured_at,
                       v.original_version_id, v.parent_version_id, v.version_kind, v.body_sha256, {_ORIGINAL_COLUMNS}
                FROM source_versions v {_ORIGINAL_JOIN} WHERE v.source_id = ?
                ORDER BY v.version_number DESC""",
            (source_id,),
        ).fetchall()
        source["latest_version_id"] = source["current_version_id"]
        source["versions"] = [_version(dict(version)) for version in versions]
        return source
    finally:
        conn.close()
