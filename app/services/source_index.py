"""Offline, version-bound lexical indexing for parsed source text."""

import hashlib
import heapq
import logging
import math
import re
import unicodedata
from uuid import uuid4

from app.memory import repository
from app.memory.database import get_connection
from app.memory.embeddings import (
    cosine_similarity,
    decode_embedding,
    embed_texts_detailed,
    encode_embedding,
)
from app.memory.repos import source_index_repo
from app.services import source_vector_cache

logger = logging.getLogger(__name__)

CHUNK_SIZE = 800
CHUNK_OVERLAP = 120
CHUNK_SPEC = source_index_repo.CHUNK_SPEC
MAX_FTS_QUERY_TOKENS = 64
MAX_HYBRID_CANDIDATES = 100
RRF_K = 60
VECTOR_BATCH_SIZE = 128
SCAN_BATCH_SIZE = 512

_PARAGRAPH_BREAK = re.compile(r"(?:\r?\n)[ \t]*(?:\r?\n)")
_LEXICAL_RUN = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+|[a-z0-9]+")
_CJK_RUN = re.compile(r"^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+$")


def _content_sha256(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


def _normalized_for_phrase(text: str) -> str:
    return "".join(
        char for char in unicodedata.normalize("NFKC", text or "").casefold()
        if char.isalnum()
    )


def _lexical_tokens(text: str) -> list[str]:
    normalized = unicodedata.normalize("NFKC", text or "").casefold()
    tokens: list[str] = []
    seen: set[str] = set()
    for match in _LEXICAL_RUN.finditer(normalized):
        run = match.group(0)
        if _CJK_RUN.fullmatch(run):
            pieces = [run] if len(run) == 1 else [run[i:i + 2] for i in range(len(run) - 1)]
        else:
            pieces = [run]
        for token in pieces:
            if token and token not in seen:
                seen.add(token)
                tokens.append(token)
    return tokens


def _next_chunk_end(content: str, start: int) -> int:
    hard_end = min(len(content), start + CHUNK_SIZE)
    if hard_end == len(content):
        return hard_end
    preferred_start = start + CHUNK_SIZE // 2
    candidates = [
        match.end()
        for match in _PARAGRAPH_BREAK.finditer(content, preferred_start, hard_end + 1)
        if match.end() <= hard_end
    ]
    return candidates[-1] if candidates else hard_end


def _next_chunk_start(content: str, start: int, end: int) -> int:
    overlap_start = max(start + 1, end - CHUNK_OVERLAP)
    boundaries = [
        match.end()
        for match in _PARAGRAPH_BREAK.finditer(
            content, max(start + 1, end - 2 * CHUNK_OVERLAP), overlap_start + 1,
        )
        if match.end() <= overlap_start
    ]
    next_start = boundaries[-1] if boundaries else overlap_start
    if next_start <= start or next_start >= end:
        return overlap_start
    return next_start


def _chunk_content(content: str, generation_id: str) -> list[dict]:
    chunks: list[dict] = []
    start = 0
    while start < len(content):
        end = _next_chunk_end(content, start)
        if end <= start:
            end = min(len(content), start + CHUNK_SIZE)
        text = content[start:end]
        index = len(chunks)
        chunks.append({
            "id": f"idx_{generation_id}_{index:06d}",
            "chunk_index": index,
            "text": text,
            "lexical_tokens": " ".join(_lexical_tokens(text)),
            "char_start": start,
            "char_end": end,
        })
        if end >= len(content):
            break
        start = _next_chunk_start(content, start, end)
    return chunks


def sample_overview_chunks(
    source_version_ids: list[str] | None,
    limit: int = 6,
) -> list[dict]:
    """Sample evenly distributed, heading-preferred exact chunks across 1-3 scoped versions.

    Used for broad overview/summary queries on long documents so the model receives
    representative structural slices (opening + major sections) rather than random
    deep chunks that happen to repeat generic words like '方法' or '核心'.
    """
    if not source_version_ids:
        return []
    unique_vids = list(dict.fromkeys(str(v) for v in source_version_ids if v))
    if not unique_vids or len(unique_vids) > 3:
        return []
    safe_limit = max(1, min(int(limit), 12))
    per_version = max(2, math.ceil(safe_limit / len(unique_vids)))

    conn = get_connection()
    try:
        sampled: list[dict] = []
        for vid in unique_vids:
            rows = conn.execute(
                """SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                          c.text, c.char_start, c.char_end,
                          sv.source_id, sv.version_number,
                          d.title, d.source_name
                   FROM source_index_chunks c
                   JOIN source_index_states s
                     ON s.source_version_id = c.source_version_id
                    AND s.active_generation_id = c.generation_id
                   JOIN source_index_generations g
                     ON g.id = c.generation_id
                    AND g.status = 'ready'
                    AND g.chunk_spec = ?
                    AND g.content_sha256 = s.current_content_sha256
                   JOIN source_versions sv ON sv.id = c.source_version_id
                   JOIN source_documents d ON d.id = sv.source_id
                   WHERE c.source_version_id = ? AND sv.parse_status = 'ready'
                   ORDER BY c.chunk_index ASC""",
                (CHUNK_SPEC, vid),
            ).fetchall()
            if not rows:
                continue
            total = len(rows)
            if total <= per_version:
                chosen_indices = list(range(total))
            else:
                chosen_indices = []
                # Always include opening chunk (0) and evenly spaced buckets across the document,
                # preferring a chunk within each bucket that contains a Markdown heading.
                bucket_size = total / per_version
                for slot in range(per_version):
                    b_start = int(slot * bucket_size)
                    b_end = min(total, max(b_start + 1, int((slot + 1) * bucket_size)))
                    if slot == 0:
                        pick = 0
                    elif slot == per_version - 1:
                        pick = total - 1
                    else:
                        pick = b_start
                        for idx in range(b_start, b_end):
                            txt = str(rows[idx]["text"] or "")
                            if re.search(r"(?:^|\n)#{1,4}\s+\S", txt):
                                pick = idx
                                break
                    if pick not in chosen_indices:
                        chosen_indices.append(pick)
            for idx in chosen_indices:
                row = rows[idx]
                sampled.append({
                    "id": row["id"],
                    "source_id": row["source_id"],
                    "source_version_id": row["source_version_id"],
                    "generation_id": row["generation_id"],
                    "version_number": row["version_number"],
                    "title": row["title"],
                    "source_name": row["source_name"],
                    "chunk_index": row["chunk_index"],
                    "text": row["text"],
                    "char_start": row["char_start"],
                    "char_end": row["char_end"],
                    "locator_status": "exact",
                    "overview_sampled": True,
                })
        return sampled[:safe_limit]
    except Exception:
        logger.debug("采样长文档概览分块失败，已跳过", exc_info=True)
        return []
    finally:
        conn.close()


def _backend_name() -> str:
    conn = get_connection()
    try:
        return "fts5_unicode61" if source_index_repo.fts5_available(conn) else "python_scan_fallback"
    finally:
        conn.close()


def get_source_index_status(version_id: str) -> dict:
    version = repository.get_version(version_id)
    if not version:
        return {
            "source_version_id": version_id,
            "parse_status": None,
            "status": "failed",
            "active_generation_id": None,
            "building_generation_id": None,
            "active_content_sha256": None,
            "current_content_sha256": None,
            "active_matches_current": False,
            "error": "source version not found",
            "needs_rebuild": False,
            "lexical_backend": _backend_name(),
            "semantic_status": "failed",
            "semantic_available": False,
            "semantic_error": "source version not found",
        }

    state = source_index_repo.get_state(version_id)
    content = version.get("parsed_content") or ""
    current_hash = _content_sha256(content)
    active_id = state.get("active_generation_id") if state else None
    building_id = state.get("building_generation_id") if state else None
    active = source_index_repo.get_generation(active_id) if active_id else None
    active_matches = bool(
        version.get("parse_status") == "ready"
        and active
        and active.get("status") == "ready"
        and active.get("content_sha256") == current_hash
        and active.get("chunk_spec") == CHUNK_SPEC
    )
    status = state.get("status") if state else "pending"
    if status == "ready" and not active_matches:
        status = "needs_rebuild"
    needs_rebuild = bool(
        version.get("parse_status") == "ready"
        and (status == "needs_rebuild" or not active_matches)
    )
    semantic = source_index_repo.get_vector_status(version_id)
    return {
        "source_version_id": version_id,
        "parse_status": version.get("parse_status"),
        "status": status,
        "active_generation_id": active_id,
        "building_generation_id": building_id,
        "active_content_sha256": active.get("content_sha256") if active else None,
        "current_content_sha256": current_hash,
        "active_matches_current": active_matches,
        "error": state.get("error") if state else None,
        "needs_rebuild": needs_rebuild,
        "lexical_backend": _backend_name(),
        "semantic_status": semantic.get("semantic_status", "pending"),
        "semantic_available": bool(semantic.get("semantic_available")),
        "semantic_error": semantic.get("semantic_error"),
        "semantic_active_generation_id": semantic.get("active_generation_id"),
        "semantic_building_generation_id": semantic.get("building_generation_id"),
    }


def ensure_source_index(version_id: str, force: bool = False) -> dict:
    version = repository.get_version(version_id)
    if not version:
        return {
            "source_version_id": version_id,
            "status": "failed",
            "error": "source version not found",
            "active_generation_id": None,
            "building_generation_id": None,
            "needs_rebuild": False,
            "lexical_backend": _backend_name(),
        }

    content = version.get("parsed_content") or ""
    content_sha256 = _content_sha256(content)
    if version.get("parse_status") != "ready":
        source_index_repo.set_pending(version_id, content_sha256)
        return get_source_index_status(version_id)

    generation_id = uuid4().hex
    try:
        attempt = source_index_repo.begin_generation(
            version_id, generation_id, content_sha256, CHUNK_SPEC, force=bool(force)
        )
        if not attempt["started"]:
            result = get_source_index_status(version_id)
            if attempt.get("reused") and result.get("active_matches_current"):
                try:
                    semantic = ensure_source_vector_index(version_id, force=bool(force))
                except Exception as exc:
                    logger.exception("Source vector indexing failed for version %s", version_id)
                    semantic = {"semantic_status": "failed", "semantic_error": str(exc)}
                result = get_source_index_status(version_id)
                result["semantic_build"] = semantic
            return result

        chunks = _chunk_content(content, generation_id)
        latest = repository.get_version(version_id)
        if (not latest or latest.get("parse_status") != "ready"
                or _content_sha256(latest.get("parsed_content") or "") != content_sha256):
            raise RuntimeError("parsed content changed while the source index was building")

        activated = source_index_repo.complete_generation(
            version_id, generation_id, content_sha256, chunks
        )
        if not activated:
            source_index_repo.fail_generation(
                version_id, generation_id, content_sha256,
                "generation was superseded before activation",
            )
    except Exception as exc:
        error = str(exc) or type(exc).__name__
        try:
            if generation_id and source_index_repo.get_generation(generation_id):
                source_index_repo.fail_generation(version_id, generation_id, content_sha256, error)
            else:
                source_index_repo.fail_unclaimed_attempt(version_id, content_sha256, error)
        except Exception:
            logger.exception("Could not persist source-index failure state for version %s", version_id)
        logger.exception("Source index build failed for version %s", version_id)
    result = get_source_index_status(version_id)
    if result.get("status") == "ready" and result.get("active_matches_current"):
        try:
            semantic = ensure_source_vector_index(version_id, force=bool(force))
        except Exception as exc:
            logger.exception("Source vector indexing failed for version %s", version_id)
            semantic = {"semantic_status": "failed", "semantic_error": str(exc)}
        result = get_source_index_status(version_id)
        result["semantic_build"] = semantic
    return result


def _fts_match_query(tokens: list[str]) -> str:
    return " OR ".join('"' + token.replace('"', '""') + '"' for token in tokens)


def get_source_vector_status(version_id: str) -> dict:
    """Return persisted semantic state without loading or probing an embedding model."""
    return source_index_repo.get_vector_status(version_id)


def ensure_source_vector_index(version_id: str, force: bool = False) -> dict:
    """Build a separate semantic generation for the current lexical generation."""
    manifest = source_index_repo.get_active_index_manifest(version_id)
    if (not manifest or manifest.get("parse_status") != "ready"
            or manifest.get("lexical_generation_status") != "ready"
            or not manifest.get("lexical_generation_id")
            or manifest.get("content_sha256") != manifest.get("current_content_sha256")):
        status = get_source_vector_status(version_id)
        return {**status, "started": False, "status": "not_ready"}

    lexical_generation_id = manifest["lexical_generation_id"]
    content_sha256 = manifest["current_content_sha256"]
    first_batch = source_index_repo.get_generation_chunk_batch(
        version_id, lexical_generation_id, -1, VECTOR_BATCH_SIZE
    )
    if not first_batch:
        source_index_repo.record_vector_unavailable(
            version_id, lexical_generation_id, "current lexical generation has no chunks"
        )
        return {
            **get_source_vector_status(version_id), "started": False,
            "error": "current lexical generation has no chunks",
        }

    first_detail = embed_texts_detailed(
        [item["text"] for item in first_batch], semantic_only=True,
        batch_size=VECTOR_BATCH_SIZE,
    )
    if not first_detail.get("semantic_available") or not first_detail.get("space"):
        error = first_detail.get("error") or "local semantic model unavailable"
        source_index_repo.record_vector_unavailable(version_id, lexical_generation_id, error)
        return {**get_source_vector_status(version_id), "started": False, "error": error}

    generation_id = uuid4().hex
    attempt = source_index_repo.begin_vector_generation(
        version_id, generation_id, lexical_generation_id, content_sha256,
        first_detail["space"], force=bool(force),
    )
    if not attempt.get("started"):
        return {**get_source_vector_status(version_id), **attempt}

    try:
        embedding_space_id = attempt["embedding_space_id"]
        batch = first_batch
        detail = first_detail
        after_chunk_index = -1
        while batch:
            if not detail.get("semantic_available") or not detail.get("space"):
                raise RuntimeError(detail.get("error") or "semantic encoder became unavailable")
            if detail["space"]["id"] != embedding_space_id:
                raise RuntimeError("embedding identity changed while building vector generation")
            vectors = detail["vectors"]
            if len(vectors) != len(batch):
                raise RuntimeError("semantic encoder returned an incomplete chunk batch")
            rows = [
                (chunk["id"], encode_embedding(vector), int(chunk["chunk_index"]))
                for chunk, vector in zip(batch, vectors)
            ]
            if not source_index_repo.write_source_vector_batch(
                version_id, generation_id, lexical_generation_id, rows
            ):
                return {**get_source_vector_status(version_id), "started": False, "superseded": True}
            after_chunk_index = int(batch[-1]["chunk_index"])
            batch = source_index_repo.get_generation_chunk_batch(
                version_id, lexical_generation_id, after_chunk_index, VECTOR_BATCH_SIZE
            )
            if batch:
                detail = embed_texts_detailed(
                    [item["text"] for item in batch], semantic_only=True,
                    batch_size=VECTOR_BATCH_SIZE,
                )

        activated = source_index_repo.finish_vector_generation(
            version_id, generation_id, lexical_generation_id, content_sha256
        )
        if not activated:
            return {**get_source_vector_status(version_id), "started": False, "superseded": True}
        return {**get_source_vector_status(version_id), "started": True, "activated": True}
    except Exception as exc:
        error = str(exc) or type(exc).__name__
        try:
            source_index_repo.fail_vector_generation(version_id, generation_id, error)
        except Exception:
            logger.exception("Could not persist source-vector failure for version %s", version_id)
        logger.exception("Source vector indexing failed for version %s", version_id)
        return {**get_source_vector_status(version_id), "started": True, "error": error}


def _is_single_cjk_character(query: str) -> str | None:
    normalized = unicodedata.normalize("NFKC", query or "").strip()
    if len(normalized) == 1 and _CJK_RUN.fullmatch(normalized):
        return normalized
    return None


def _rank_lexical_row(query: str, query_tokens: list[str], row: dict) -> float:
    query_set = set(query_tokens)
    document_tokens = set((row.get("lexical_tokens") or "").split())
    matched = query_set & document_tokens
    score = len(matched) / max(1, len(query_set)) if query_set else 0.0
    normalized_query = _normalized_for_phrase(query)
    if normalized_query and normalized_query in _normalized_for_phrase(row.get("text") or ""):
        score += 1.0
    return score


def _stream_lexical_candidates(
    query: str,
    tokens: list[str],
    source_version_ids: list[str] | None,
    source_scope_id: str | None,
    backend: str,
    *,
    substring: str | None = None,
) -> tuple[list[dict], int, int]:
    heap: list[tuple[float, int, dict]] = []
    scanned = matched = sequence = 0
    for batch in source_index_repo.iter_active_chunks(
        source_version_ids, CHUNK_SPEC, source_scope_id=source_scope_id,
        substring=substring, batch_size=SCAN_BATCH_SIZE,
    ):
        for row in batch:
            scanned += 1
            score = _rank_lexical_row(query, tokens, row)
            if score <= 0:
                continue
            matched += 1
            row = {**row, "lexical_score": score, "retrieval_backend": backend}
            heapq.heappush(heap, (score, sequence, row))
            sequence += 1
            if len(heap) > MAX_HYBRID_CANDIDATES:
                heapq.heappop(heap)
    ranked = [entry[2] for entry in heap]
    ranked.sort(key=lambda item: (
        -item["lexical_score"], item["source_version_id"], item["chunk_index"], item["id"]
    ))
    return ranked, scanned, matched


def _stream_semantic_candidates(
    query_vector: list[float],
    embedding_space_id: str,
    source_version_ids: list[str] | None,
    source_scope_id: str | None,
) -> tuple[list[dict], int]:
    heap: list[tuple[float, int, dict]] = []
    scanned = sequence = 0
    for batch in source_index_repo.iter_active_vector_chunks(
        source_version_ids, CHUNK_SPEC, embedding_space_id,
        source_scope_id=source_scope_id, batch_size=SCAN_BATCH_SIZE,
    ):
        for row in batch:
            scanned += 1
            vector = decode_embedding(row.pop("vector_blob", None))
            if not vector or len(vector) != len(query_vector):
                continue
            score = cosine_similarity(query_vector, vector)
            if not math.isfinite(score):
                continue
            row["semantic_score"] = score
            heapq.heappush(heap, (score, sequence, row))
            sequence += 1
            if len(heap) > MAX_HYBRID_CANDIDATES:
                heapq.heappop(heap)
    ranked = [entry[2] for entry in heap]
    ranked.sort(key=lambda item: (
        -item["semantic_score"], item["source_version_id"], item["chunk_index"], item["id"]
    ))
    return ranked, scanned


def _score_snapshot_candidates(
    snapshot: source_vector_cache.VectorSnapshot,
    query_array,
    query_norm: float,
    embedding_space: dict,
    source_version_ids: list[str] | None,
    source_scope_id: str | None,
) -> tuple[tuple[list[dict], int] | None, bool]:
    """Score a leased snapshot; the boolean requests cache invalidation after release."""
    try:
        dots = snapshot.matrix @ query_array
    except (TypeError, ValueError, MemoryError):
        return None, False

    heap: list[tuple[float, int, dict]] = []
    sequence = 0
    for index in range(snapshot.scanned_count):
        if not bool(snapshot.valid_rows[index]):
            continue
        row_norm = float(snapshot.norms[index])
        score = 0.0 if query_norm == 0.0 or row_norm == 0.0 else float(dots[index]) / (query_norm * row_norm)
        if not math.isfinite(score):
            continue
        version_slot = int(snapshot.source_version_slots[index])
        row = {
            "id": snapshot.chunk_ids[index],
            "source_version_id": snapshot.source_version_ids[version_slot],
            "chunk_index": int(snapshot.chunk_indices[index]),
        }
        heapq.heappush(heap, (score, sequence, row))
        sequence += 1
        if len(heap) > MAX_HYBRID_CANDIDATES:
            heapq.heappop(heap)

    ranked_candidates = [entry[2] | {"semantic_score": entry[0]} for entry in heap]
    ranked_candidates.sort(key=lambda item: (
        -item["semantic_score"], item["source_version_id"], item["chunk_index"], item["id"]
    ))
    if not ranked_candidates:
        latest_manifest = source_index_repo.get_active_vector_snapshot_manifest(
            source_version_ids, CHUNK_SPEC, embedding_space,
            source_scope_id=source_scope_id,
        )
        if latest_manifest is None or latest_manifest.get("key") != snapshot.key:
            return None, True
        return ([], snapshot.scanned_count), False

    full_rows = source_index_repo.get_active_vector_chunks_by_ids(
        [item["id"] for item in ranked_candidates],
        source_version_ids, CHUNK_SPEC, embedding_space["id"],
        source_scope_id=source_scope_id,
    )
    full_rows_by_id = {item["id"]: item for item in full_rows}
    if len(full_rows_by_id) != len(ranked_candidates):
        return None, False
    latest_manifest = source_index_repo.get_active_vector_snapshot_manifest(
        source_version_ids, CHUNK_SPEC, embedding_space,
        source_scope_id=source_scope_id,
    )
    if latest_manifest is None or latest_manifest.get("key") != snapshot.key:
        return None, True

    ranked = []
    for candidate in ranked_candidates:
        row = full_rows_by_id.get(candidate["id"])
        if row is None:
            return None, False
        row["semantic_score"] = candidate["semantic_score"]
        ranked.append(row)
    return (ranked, snapshot.scanned_count), False


def _snapshot_semantic_candidates(
    query_vector: list[float],
    embedding_space: dict,
    source_version_ids: list[str] | None,
    source_scope_id: str | None,
) -> tuple[list[dict], int] | None:
    """Score one complete decoded snapshot or return None for scalar fallback."""
    try:
        import numpy
    except ImportError:
        return None
    if len(query_vector) != int(embedding_space["actual_dim"]):
        return None
    if not all(math.isfinite(float(value)) for value in query_vector):
        return None
    query_norm = math.sqrt(sum(float(value) * float(value) for value in query_vector))
    if not math.isfinite(query_norm):
        return None
    try:
        query_array = numpy.asarray(query_vector, dtype=numpy.float64)
    except (TypeError, ValueError, MemoryError):
        return None

    manifest = source_index_repo.get_active_vector_snapshot_manifest(
        source_version_ids, CHUNK_SPEC, embedding_space,
        source_scope_id=source_scope_id,
    )
    if manifest is None or not isinstance(manifest.get("key"), str):
        return None
    key = manifest["key"]

    cached_snapshot_found = False
    with source_vector_cache.source_vector_snapshot_lease(key) as snapshot:
        if snapshot is not None:
            cached_snapshot_found = True
            result, stale = _score_snapshot_candidates(
                snapshot, query_array, query_norm, embedding_space,
                source_version_ids, source_scope_id,
            )
            snapshot = None
        else:
            result, stale = None, False
    if cached_snapshot_found:
        if stale:
            source_vector_cache.clear_source_vector_cache()
        return result

    build_limits = source_vector_cache.snapshot_build_limits(manifest.get("dimension"))
    if build_limits is None:
        return None
    build_batch_size, max_vector_blob_bytes = build_limits
    built_key = source_vector_cache.build_source_vector_snapshot(
        manifest,
        source_index_repo.iter_active_vector_snapshot_rows(
            source_version_ids, CHUNK_SPEC, embedding_space["id"],
            source_scope_id=source_scope_id,
            batch_size=build_batch_size,
            max_vector_blob_bytes=max_vector_blob_bytes,
        ),
    )
    if not isinstance(built_key, str):
        return None
    latest_manifest = source_index_repo.get_active_vector_snapshot_manifest(
        source_version_ids, CHUNK_SPEC, embedding_space,
        source_scope_id=source_scope_id,
    )
    if latest_manifest is None or latest_manifest.get("key") != built_key:
        source_vector_cache.clear_source_vector_cache()
        return None

    with source_vector_cache.source_vector_snapshot_lease(key) as snapshot:
        if snapshot is None:
            return None
        result, stale = _score_snapshot_candidates(
            snapshot, query_array, query_norm, embedding_space,
            source_version_ids, source_scope_id,
        )
        snapshot = None
    if stale:
        source_vector_cache.clear_source_vector_cache()
        return None
    return result


def search_source_index_chunks_detailed(
    query: str,
    limit: int = 10,
    source_version_ids: list[str] | None = None,
    *,
    source_scope_id: str | None = None,
) -> dict:
    """Scope-first lexical/semantic retrieval with same-space RRF fusion."""
    safe_limit = max(1, min(int(limit), MAX_HYBRID_CANDIDATES))
    tokens = _lexical_tokens(query)
    single_character = _is_single_cjk_character(query)
    coverage = source_index_repo.get_search_coverage(
        source_version_ids, CHUNK_SPEC, source_scope_id=source_scope_id,
    )
    if coverage["scope_versions"] == 0:
        return {
            "items": [],
            "diagnostics": {
                "retrieval_mode": "lexical_only", "lexical_backend": "empty_scope",
                "semantic_available": False, "query_space_id": None,
                "degraded_reasons": ["empty_or_unmatched_scope"],
                "candidate_counts": {"lexical": 0, "lexical_scanned": 0,
                                     "lexical_matched": 0, "semantic": 0,
                                     "semantic_scanned": 0, "fused": 0, "returned": 0},
                **coverage,
            },
        }
    if not (query or "").strip():
        return {
            "items": [],
            "diagnostics": {
                "retrieval_mode": "lexical_only", "lexical_backend": "empty_query",
                "semantic_available": False, "query_space_id": None,
                "degraded_reasons": ["empty_query"],
                "candidate_counts": {"lexical": 0, "lexical_scanned": 0,
                                     "lexical_matched": 0, "semantic": 0,
                                     "semantic_scanned": 0, "fused": 0, "returned": 0},
                **coverage,
            },
        }
    detected_backend = _backend_name()
    lexical: list[dict] = []
    lexical_scanned = lexical_matched = 0
    if single_character:
        lexical_backend = "python_scan_single_char"
        lexical, lexical_scanned, lexical_matched = _stream_lexical_candidates(
            query, tokens, source_version_ids, source_scope_id, "python_scan_fallback",
            substring=single_character,
        )
    elif tokens and len(tokens) <= MAX_FTS_QUERY_TOKENS and detected_backend == "fts5_unicode61":
        lexical_backend = "fts5_unicode61"
        try:
            rows = source_index_repo.search_fts(
                _fts_match_query(tokens), CHUNK_SPEC, MAX_HYBRID_CANDIDATES,
                source_version_ids, source_scope_id=source_scope_id,
            )
            if rows is None:
                lexical_backend = "python_scan_fts_unavailable"
                lexical, lexical_scanned, lexical_matched = _stream_lexical_candidates(
                    query, tokens, source_version_ids, source_scope_id, lexical_backend,
                )
            else:
                lexical = rows
                lexical_matched = len(rows)
        except ValueError:
            raise
        except Exception:
            logger.exception("FTS5 query failed; using scoped bounded lexical scan")
            lexical_backend = "python_scan_fts_error"
            lexical, lexical_scanned, lexical_matched = _stream_lexical_candidates(
                query, tokens, source_version_ids, source_scope_id, lexical_backend,
            )
    elif tokens:
        lexical_backend = (
            "python_scan_query_too_large" if len(tokens) > MAX_FTS_QUERY_TOKENS
            else detected_backend if detected_backend.startswith("python_scan")
            else "python_scan_fallback"
        )
        lexical, lexical_scanned, lexical_matched = _stream_lexical_candidates(
            query, tokens, source_version_ids, source_scope_id, lexical_backend,
        )
    else:
        lexical_backend = "no_lexical_tokens"

    semantic_detail = embed_texts_detailed([query], semantic_only=True, batch_size=1)
    semantic: list[dict] = []
    semantic_scanned = 0
    space = semantic_detail.get("space")
    if semantic_detail.get("semantic_available") and semantic_detail.get("vectors") and space:
        cached_semantic = _snapshot_semantic_candidates(
            semantic_detail["vectors"][0], space,
            source_version_ids, source_scope_id,
        )
        if cached_semantic is None:
            semantic, semantic_scanned = _stream_semantic_candidates(
                semantic_detail["vectors"][0], space["id"],
                source_version_ids, source_scope_id,
            )
        else:
            semantic, semantic_scanned = cached_semantic
        coverage = source_index_repo.get_search_coverage(
            source_version_ids, CHUNK_SPEC, source_scope_id=source_scope_id,
            embedding_space_id=space["id"],
        )

    by_id: dict[str, dict] = {}
    for rank, item in enumerate(lexical, start=1):
        merged = by_id.setdefault(item["id"], dict(item))
        merged["lexical_rank"] = rank
    for rank, item in enumerate(semantic, start=1):
        merged = by_id.setdefault(item["id"], dict(item))
        merged["semantic_rank"] = rank
        merged["semantic_score"] = item["semantic_score"]

    for item in by_id.values():
        rrf = 0.0
        if item.get("lexical_rank"):
            rrf += 1.0 / (RRF_K + item["lexical_rank"])
        if item.get("semantic_rank"):
            rrf += 1.0 / (RRF_K + item["semantic_rank"])
        item["hybrid_score"] = rrf
        item.setdefault("lexical_score", 0.0)
        item.setdefault("semantic_score", 0.0)
        item["retrieval_backend"] = (
            "python_scan_fallback" if single_character else lexical_backend
        )
        if item.get("semantic_rank"):
            item["semantic_backend"] = "same_space_cosine"
    fused = list(by_id.values())
    fused.sort(key=lambda item: (
        -item["hybrid_score"], -item["semantic_score"], -item["lexical_score"],
        item["source_version_id"], item["chunk_index"], item["id"],
    ))
    items = fused[:safe_limit]
    semantic_available = bool(semantic_detail.get("semantic_available") and semantic)
    degraded_reasons: list[str] = []
    if not semantic_detail.get("semantic_available"):
        degraded_reasons.append(semantic_detail.get("error") or "semantic model unavailable")
    elif not semantic:
        degraded_reasons.append("no_matching_semantic_vectors_in_scope")
    if lexical_backend != "fts5_unicode61" and lexical_backend != "no_lexical_tokens":
        degraded_reasons.append(f"lexical_backend:{lexical_backend}")
    diagnostics = {
        "retrieval_mode": "hybrid" if semantic else "lexical_only",
        "lexical_backend": lexical_backend,
        "semantic_available": semantic_available,
        "query_space_id": space.get("id") if space else None,
        "degraded_reasons": degraded_reasons,
        "candidate_counts": {
            "lexical": len(lexical),
            "lexical_scanned": lexical_scanned,
            "lexical_matched": lexical_matched,
            "semantic": len(semantic),
            "semantic_scanned": semantic_scanned,
            "fused": len(fused),
            "returned": len(items),
        },
        **coverage,
    }
    return {"items": items, "diagnostics": diagnostics}


def search_source_index_chunks(
    query: str,
    limit: int = 10,
    source_version_ids: list[str] | None = None,
    *,
    source_scope_id: str | None = None,
) -> list[dict]:
    return search_source_index_chunks_detailed(
        query, limit, source_version_ids, source_scope_id=source_scope_id
    )["items"]
