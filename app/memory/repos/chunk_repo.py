"""原文分块（content_chunks）数据访问与向量检索。"""

import sqlite3
import uuid
import heapq
import math
import re

from app.memory.database import get_connection
from app.memory.embeddings import (
    cosine_similarity,
    decode_embedding,
    embed_text,
    embed_texts_detailed,
    encode_embedding,
)
from app.memory.repos import source_index_repo

_CJK_RUN_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+")
_TOKEN_RE = re.compile(r"[a-z0-9]+|[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+", re.I)
_MAX_CHUNK_CANDIDATES = 100
_RRF_K = 60
_CHUNK_SCAN_BATCH = 512


def snapshot_chunks(conn: sqlite3.Connection, graph_id: str, version_id: str, content: str,
                    offset: int = 0, scope_length: int | None = None) -> None:
    """在调用方事务中保留片段；不可复现的偏移明确标记为待核对。"""
    chunks = conn.execute("SELECT * FROM content_chunks WHERE graph_id = ?", (graph_id,)).fetchall()
    for chunk in chunks:
        start, end = chunk["char_start"], chunk["char_end"]
        exact = (isinstance(start, int) and isinstance(end, int)
                 and 0 <= start < end <= (scope_length if scope_length is not None else len(content))
                 and content[offset + start:offset + end] == chunk["text"])
        conn.execute(
            """INSERT OR IGNORE INTO source_version_chunks
               (source_version_id, legacy_chunk_id, graph_id, chunk_index, text, char_start, char_end, locator_status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (version_id, chunk["id"], graph_id, chunk["chunk_index"], chunk["text"],
             offset + start if exact else None, offset + end if exact else None, "exact" if exact else "unverified"),
        )


def save_content_chunks(
    graph_id: str,
    chunks: list[dict],
    *,
    embedding_space: dict | None = None,
) -> int:
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        from app.memory.repos.generation_write_guard import assert_generation_core_write

        assert_generation_core_write(conn, graph_id=graph_id)
        version = conn.execute(
            """SELECT v.id, v.parsed_content, g.raw_content, s.char_start, s.char_end FROM knowledge_graphs g
               JOIN source_versions v ON v.id = g.source_version_id AND v.source_id = g.source_id
               LEFT JOIN graph_source_spans s ON s.graph_id = g.id AND s.source_version_id = v.id
               WHERE g.id = ?""",
            (graph_id,),
        ).fetchone()
        conn.execute("DELETE FROM content_chunks WHERE graph_id = ?", (graph_id,))
        space_ids: dict[str, str] = {}
        for index, chunk in enumerate(chunks):
            chunk_id = uuid.uuid4().hex[:12]
            vector = chunk.get("embedding") or []
            conn.execute(
                """INSERT INTO content_chunks
                   (id, graph_id, chunk_index, text, embedding, char_start, char_end)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    chunk_id,
                    graph_id,
                    int(chunk.get("chunk_index", index)),
                    chunk.get("text", ""),
                    encode_embedding(vector),
                    chunk.get("char_start"),
                    chunk.get("char_end"),
                ),
            )
            chunk_space = chunk.get("embedding_space")
            if embedding_space and chunk_space:
                if embedding_space.get("identity_fingerprint") != chunk_space.get("identity_fingerprint"):
                    raise ValueError("chunk embedding space conflicts with explicit batch space")
            declared_space = chunk_space or embedding_space
            if declared_space and vector:
                fingerprint = declared_space.get("identity_fingerprint")
                if not fingerprint:
                    raise ValueError("embedding space must include identity_fingerprint")
                space_id = space_ids.get(fingerprint)
                if space_id is None:
                    space_id = source_index_repo.ensure_embedding_space(conn, declared_space)
                    space_ids[fingerprint] = space_id
                conn.execute(
                    """INSERT INTO content_chunk_embedding_spaces
                       (chunk_id, embedding_space_id, vector_blob)
                       VALUES (?, ?, ?)""",
                    (chunk_id, space_id, encode_embedding(vector)),
                )
        if version:
            full, raw = version["parsed_content"], version["raw_content"]
            start, end = version["char_start"], version["char_end"]
            if raw == full:
                snapshot_chunks(conn, graph_id, version["id"], full)
            elif (start is not None and end is not None and 0 <= start < end <= len(full)
                  and full[start:end] == raw):
                snapshot_chunks(conn, graph_id, version["id"], full, start, end - start)
        conn.commit()
        return len(chunks)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def list_content_chunks(graph_id: str, limit: int = 1000) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT id, graph_id, chunk_index, text, char_start, char_end
               FROM content_chunks
               WHERE graph_id = ? AND EXISTS (
                   SELECT 1 FROM knowledge_graphs g LEFT JOIN source_documents d ON d.id = g.source_id
                   WHERE g.id = content_chunks.graph_id AND g.deleted_at IS NULL AND d.deleted_at IS NULL
               )
               ORDER BY chunk_index LIMIT ?""",
            (graph_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def list_version_chunks(version_id: str, limit: int = 100, after_id: str = "") -> dict:
    from app.memory.repos.source_index_repo import list_version_chunks as list_all_version_chunks

    return list_all_version_chunks(version_id, limit, after_id)


def get_version_chunk(version_id: str, chunk_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT c.*, v.parsed_content, v.parse_status, v.version_number,
                      d.id AS source_id, d.title, d.source_name
               FROM source_version_chunks c
               JOIN source_versions v ON v.id = c.source_version_id
               JOIN source_documents d ON d.id = v.source_id
               WHERE c.source_version_id = ? AND c.legacy_chunk_id = ?""",
            (version_id, chunk_id),
        ).fetchone()
        if row:
            item = dict(row)
            parsed_content = item.pop("parsed_content")
            parse_status = item.pop("parse_status")
            item["id"] = item["legacy_chunk_id"]
            item["generation_id"] = None
            if item.get("locator_status") == "exact":
                from app.memory.repos.source_index_repo import derive_locator_status

                item["locator_status"] = derive_locator_status(
                    parsed_content, parse_status, item.get("char_start"),
                    item.get("char_end"), item.get("text") or "",
                    allow_legacy_extracted_only=True,
                )
            return item
    finally:
        conn.close()
    from app.memory.repos.source_index_repo import get_index_chunk

    return get_index_chunk(version_id, chunk_id)


def _legacy_terms(text: str) -> list[str]:
    terms: list[str] = []
    for match in _TOKEN_RE.finditer((text or "").casefold()):
        run = match.group(0)
        if _CJK_RUN_RE.fullmatch(run):
            terms.extend([run] if len(run) == 1 else [run[i:i + 2] for i in range(len(run) - 1)])
        else:
            terms.append(run)
    return list(dict.fromkeys(term for term in terms if term))


def _legacy_lexical_score(query: str, text: str) -> float:
    query_terms = set(_legacy_terms(query))
    document_terms = set(_legacy_terms(text))
    overlap = len(query_terms & document_terms) / max(1, len(query_terms))
    lowered_query = (query or "").casefold().strip()
    phrase = 1.0 if lowered_query and lowered_query in (text or "").casefold() else 0.0
    return overlap + phrase


def _legacy_search_sql(scope_clause: str) -> str:
    return f"""SELECT c.id, c.graph_id, c.chunk_index, c.text, c.char_start, c.char_end,
                      g.title AS graph_title, g.source_id AS graph_source_id,
                      g.source_version_id, COALESCE(v.source_id, g.source_id) AS source_id,
                      v.version_number, d.title, d.source_name, snap.char_start AS snapshot_start,
                      snap.char_end AS snapshot_end, snap.locator_status AS locator_status
               FROM content_chunks c
               JOIN knowledge_graphs g ON g.id = c.graph_id
               LEFT JOIN source_versions v
                 ON v.id = g.source_version_id AND v.source_id = g.source_id
               LEFT JOIN source_documents d ON d.id = v.source_id
               LEFT JOIN source_version_chunks snap
                 ON snap.legacy_chunk_id = c.id AND snap.graph_id = c.graph_id
                AND snap.text = c.text AND snap.source_version_id = g.source_version_id
               WHERE (g.source_version_id IS NULL OR v.id IS NOT NULL) {scope_clause}"""


def _legacy_candidate(row: sqlite3.Row | dict) -> dict:
    item = dict(row)
    item["legacy_chunk_id"] = item["id"]
    item["generation_id"] = None
    item["source_name"] = item.get("source_name")
    return item


def _verify_returned_legacy_locators(conn: sqlite3.Connection, items: list[dict]) -> None:
    """Verify exact slices only for final returned hits, not every scanned chunk."""
    exact = [item for item in items if item.get("locator_status") == "exact"
             and item.get("source_version_id")]
    if not exact:
        for item in items:
            if not item.get("locator_status"):
                item["locator_status"] = "unverified"
        return
    conn.execute(
        """CREATE TEMP TABLE IF NOT EXISTS selected_legacy_locators (
               source_version_id TEXT NOT NULL, legacy_chunk_id TEXT NOT NULL,
               PRIMARY KEY(source_version_id, legacy_chunk_id)
           ) WITHOUT ROWID"""
    )
    conn.execute("DELETE FROM temp.selected_legacy_locators")
    conn.executemany(
        "INSERT INTO temp.selected_legacy_locators(source_version_id,legacy_chunk_id) VALUES (?,?)",
        [(item["source_version_id"], item["id"]) for item in exact],
    )
    rows = conn.execute(
        """SELECT selected.legacy_chunk_id,
                  CASE WHEN snap.locator_status = 'exact'
                         AND snap.text = c.text
                         AND v.parse_status IN ('ready', 'legacy_extracted_only')
                         AND snap.char_start IS NOT NULL AND snap.char_end IS NOT NULL
                         AND snap.char_start >= 0 AND snap.char_end > snap.char_start
                         AND snap.char_end <= length(COALESCE(v.parsed_content, ''))
                         AND substr(COALESCE(v.parsed_content, ''), snap.char_start + 1,
                                    snap.char_end - snap.char_start) = c.text
                       THEN 'exact' ELSE 'stale' END AS locator_status
           FROM temp.selected_legacy_locators selected
           JOIN content_chunks c ON c.id = selected.legacy_chunk_id
           JOIN source_version_chunks snap
             ON snap.legacy_chunk_id = selected.legacy_chunk_id
            AND snap.source_version_id = selected.source_version_id
            AND snap.graph_id = c.graph_id
           JOIN source_versions v ON v.id = selected.source_version_id"""
    ).fetchall()
    statuses = {row["legacy_chunk_id"]: row["locator_status"] for row in rows}
    for item in items:
        if item.get("locator_status") == "exact":
            item["locator_status"] = statuses.get(item["id"], "stale")
        elif not item.get("locator_status"):
            item["locator_status"] = "unverified"


def search_content_chunks_detailed(
    query: str,
    limit: int = 5,
    source_version_ids: list[str] | None = None,
    *,
    source_scope_id: str | None = None,
) -> dict:
    """Retrieve legacy graph chunks lexically and only cosine-score tagged same-space vectors."""
    safe_limit = max(1, min(int(limit), _MAX_CHUNK_CANDIDATES))
    conn = get_connection()
    try:
        scope_clause, scope_params = source_index_repo._install_scope(
            conn, source_version_ids, source_scope_id=source_scope_id,
            version_expr="g.source_version_id", source_expr="g.source_id",
            default_latest=False,
        )
        scope_clause += """ AND g.deleted_at IS NULL AND NOT EXISTS (
            SELECT 1 FROM source_documents hidden WHERE hidden.id = g.source_id AND hidden.deleted_at IS NOT NULL
        )"""
        base_sql = _legacy_search_sql(scope_clause)
        if source_scope_id is not None:
            scope_versions = int(conn.execute(
                "SELECT COUNT(*) FROM source_scope_members WHERE scope_id = ?",
                (source_scope_id,),
            ).fetchone()[0] or 0)
        elif source_version_ids is not None:
            scope_versions = len(source_version_ids)
        else:
            scope_versions = int(conn.execute(
                f"""SELECT COUNT(DISTINCT g.source_version_id) FROM knowledge_graphs g
                    WHERE g.source_version_id IS NOT NULL {scope_clause}""",
                scope_params,
            ).fetchone()[0] or 0)
        if scope_versions == 0 and (source_version_ids is not None or source_scope_id is not None):
            diagnostics = {
                "retrieval_mode": "lexical_only", "lexical_backend": "legacy_python_scan",
                "semantic_available": False, "query_space_id": None,
                "degraded_reasons": ["empty_or_unmatched_scope"],
                "candidate_counts": {"lexical": 0, "lexical_scanned": 0,
                                     "semantic": 0, "semantic_scanned": 0,
                                     "fused": 0, "returned": 0},
                "scope_versions": 0, "indexed_versions": 0, "semantic_versions": 0,
            }
            return {"items": [], "diagnostics": diagnostics}
        if not (query or "").strip():
            return {"items": [], "diagnostics": {
                "retrieval_mode": "lexical_only", "lexical_backend": "empty_query",
                "semantic_available": False, "query_space_id": None,
                "degraded_reasons": ["empty_query"],
                "candidate_counts": {"lexical": 0, "lexical_scanned": 0,
                                     "lexical_matched": 0, "semantic": 0,
                                     "semantic_scanned": 0, "fused": 0, "returned": 0},
                "scope_versions": scope_versions, "indexed_versions": 0,
                "semantic_versions": 0,
            }}

        indexed_versions = int(conn.execute(
            f"""SELECT COUNT(DISTINCT g.source_version_id)
                FROM knowledge_graphs g JOIN content_chunks c ON c.graph_id = g.id
                WHERE g.source_version_id IS NOT NULL {scope_clause}""",
            scope_params,
        ).fetchone()[0] or 0)
        lexical_heap: list[tuple[float, int, dict]] = []
        lexical_scanned = lexical_matched = sequence = 0
        cursor = conn.execute(base_sql + " ORDER BY c.graph_id, c.chunk_index, c.id", scope_params)
        while True:
            rows = cursor.fetchmany(_CHUNK_SCAN_BATCH)
            if not rows:
                break
            for raw in rows:
                lexical_scanned += 1
                item = _legacy_candidate(raw)
                score = _legacy_lexical_score(query, item.get("text") or "")
                if score <= 0:
                    continue
                lexical_matched += 1
                item["lexical_score"] = score
                item["retrieval_backend"] = "legacy_python_scan"
                heapq.heappush(lexical_heap, (score, sequence, item))
                sequence += 1
                if len(lexical_heap) > _MAX_CHUNK_CANDIDATES:
                    heapq.heappop(lexical_heap)
        lexical = [entry[2] for entry in lexical_heap]
        lexical.sort(key=lambda item: (
            -item["lexical_score"], item["source_version_id"] or "",
            item["graph_id"], item["chunk_index"], item["id"],
        ))

        semantic_detail = embed_texts_detailed([query], semantic_only=True, batch_size=1)
        space = semantic_detail.get("space")
        semantic: list[dict] = []
        semantic_scanned = 0
        semantic_versions = 0
        if semantic_detail.get("semantic_available") and semantic_detail.get("vectors") and space:
            vector_sql = base_sql.replace(
                "SELECT c.id, c.graph_id, c.chunk_index, c.text, c.char_start, c.char_end,",
                "SELECT c.id, c.graph_id, c.chunk_index, c.text, c.char_start, c.char_end, ces.vector_blob,",
            ).replace(
                "FROM content_chunks c\n               JOIN knowledge_graphs g ON g.id = c.graph_id",
                "FROM content_chunk_embedding_spaces ces\n"
                "               JOIN content_chunks c ON c.id = ces.chunk_id\n"
                "               JOIN knowledge_graphs g ON g.id = c.graph_id",
            ).replace(
                "WHERE (g.source_version_id IS NULL OR v.id IS NOT NULL)",
                "WHERE ces.embedding_space_id = ? AND (g.source_version_id IS NULL OR v.id IS NOT NULL)",
            )
            semantic_sql = vector_sql + " ORDER BY c.graph_id, c.chunk_index, c.id"
            query_vector = semantic_detail["vectors"][0]
            semantic_heap: list[tuple[float, int, dict]] = []
            cursor = conn.execute(semantic_sql, (space["id"], *scope_params))
            sequence = 0
            while True:
                rows = cursor.fetchmany(_CHUNK_SCAN_BATCH)
                if not rows:
                    break
                for raw in rows:
                    semantic_scanned += 1
                    item = _legacy_candidate(raw)
                    vector = decode_embedding(item.pop("vector_blob", None))
                    if not vector or len(vector) != len(query_vector):
                        continue
                    score = cosine_similarity(query_vector, vector)
                    if not math.isfinite(score):
                        continue
                    item["semantic_score"] = score
                    heapq.heappush(semantic_heap, (score, sequence, item))
                    sequence += 1
                    if len(semantic_heap) > _MAX_CHUNK_CANDIDATES:
                        heapq.heappop(semantic_heap)
            semantic = [entry[2] for entry in semantic_heap]
            semantic.sort(key=lambda item: (
                -item["semantic_score"], item["source_version_id"] or "",
                item["graph_id"], item["chunk_index"], item["id"],
            ))
            semantic_versions = int(conn.execute(
                f"""SELECT COUNT(DISTINCT g.source_version_id)
                    FROM content_chunk_embedding_spaces ces
                    JOIN content_chunks c ON c.id = ces.chunk_id
                    JOIN knowledge_graphs g ON g.id = c.graph_id
                    WHERE ces.embedding_space_id = ? AND g.source_version_id IS NOT NULL
                    {scope_clause}""",
                (space["id"], *scope_params),
            ).fetchone()[0] or 0)

        by_id: dict[str, dict] = {}
        for rank, item in enumerate(lexical, start=1):
            merged = by_id.setdefault(item["id"], dict(item))
            merged["lexical_rank"] = rank
        for rank, item in enumerate(semantic, start=1):
            merged = by_id.setdefault(item["id"], dict(item))
            merged["semantic_rank"] = rank
            merged["semantic_score"] = item["semantic_score"]
        for item in by_id.values():
            item["hybrid_score"] = sum(
                1.0 / (_RRF_K + item[key]) for key in ("lexical_rank", "semantic_rank") if item.get(key)
            )
            item.setdefault("lexical_score", 0.0)
            item.setdefault("semantic_score", 0.0)
            item["similarity"] = item["hybrid_score"]
            item["retrieval_backend"] = (
                "legacy_python_scan" if item.get("lexical_rank") else "semantic_same_space"
            )
            if item.get("semantic_rank"):
                item["semantic_backend"] = "same_space_cosine"
        fused = list(by_id.values())
        fused.sort(key=lambda item: (
            -item["hybrid_score"], -item["semantic_score"], -item["lexical_score"],
            item["source_version_id"] or "", item["graph_id"], item["chunk_index"], item["id"],
        ))
        items = fused[:safe_limit]
        _verify_returned_legacy_locators(conn, items)
        semantic_available = bool(semantic)
        degraded_reasons = []
        if not semantic_detail.get("semantic_available"):
            degraded_reasons.append(semantic_detail.get("error") or "semantic model unavailable")
        elif not semantic:
            degraded_reasons.append("no_matching_semantic_vectors_in_scope")
        if not lexical_scanned and not semantic_scanned:
            degraded_reasons.append("no_legacy_chunks_in_scope")
        diagnostics = {
            "retrieval_mode": "hybrid" if semantic else "lexical_only",
            "lexical_backend": "legacy_python_scan",
            "semantic_available": semantic_available,
            "query_space_id": space.get("id") if space else None,
            "degraded_reasons": degraded_reasons,
            "candidate_counts": {
                "lexical": len(lexical), "lexical_scanned": lexical_scanned,
                "lexical_matched": lexical_matched, "semantic": len(semantic),
                "semantic_scanned": semantic_scanned, "fused": len(fused),
                "returned": len(items),
            },
            "scope_versions": scope_versions, "indexed_versions": indexed_versions,
            "semantic_versions": semantic_versions,
        }
        return {"items": items, "diagnostics": diagnostics}
    finally:
        conn.close()


def search_content_chunks(
    query: str,
    limit: int = 5,
    source_version_ids: list[str] | None = None,
    *,
    source_scope_id: str | None = None,
) -> list[dict]:
    items = search_content_chunks_detailed(
        query, limit, source_version_ids, source_scope_id=source_scope_id
    )["items"]
    # Preserve the legacy list API's citation safety contract: a graph-owned
    # chunk whose immutable source slice is no longer exact is an unbound hit.
    # The detailed API retains its stale locator and source identity for callers
    # that need to diagnose the mismatch.
    for item in items:
        if item.get("source_version_id") and item.get("locator_status") != "exact":
            item["source_version_id"] = None
            item["source_id"] = None
            item["version_number"] = None
            item["snapshot_start"] = None
            item["snapshot_end"] = None
    return items
