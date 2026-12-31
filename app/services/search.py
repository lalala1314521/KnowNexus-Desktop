"""统一检索服务：版本化资料正文 + 随记/划线/白板/空间全文索引。

资料正文复用既有 ``source_index`` 的 CJK 二元组分词与 ``source_index_fts``
（BM25 排序）；随记、划线、白板与空间复用同一分词器写入统一虚表
``workspace_search_fts``（BM25 标题加权，支持 ``title_only`` 列限定）。
FTS 候选统一经过归一化子串后验，避免 bigram 误召回；单字 CJK、1–2 字符拉丁词等短关键词
走正常的按字精确扫描（``scan_mode="short_query"``、``degraded=False``），仅在 FTS 不可用
或查询异常回退时才标记 ``degraded=True``（``scan_mode="fallback"``），同时始终排除软删除与归档数据。
"""

from __future__ import annotations

import hashlib
import logging
import re
import time
import unicodedata
from datetime import datetime, timedelta, timezone
from typing import Any, Iterable, Sequence

from app.memory import database
from app.memory.database import get_connection
from app.memory.repos import source_index_repo
from app.services import source_index

logger = logging.getLogger(__name__)

# 对外契约：类型顺序即响应分组顺序。
SEARCH_TYPES: tuple[str, ...] = ("source", "note", "annotation", "graph", "space")
TYPE_WEIGHTS: dict[str, float] = {
    "source": 1.0,
    "note": 1.2,
    "annotation": 1.1,
    "graph": 0.8,
    "space": 0.6,
}
TYPE_ORDER: dict[str, int] = {name: index for index, name in enumerate(SEARCH_TYPES)}

MAX_QUERY_CHARS = 100
DEFAULT_LIMIT = 20
MAX_LIMIT = 50
DEFAULT_OFFSET = 0
MAX_OFFSET = 1000
TIME_RANGE_DAYS: dict[str, int | None] = {
    "all": None,
    "7d": 7,
    "30d": 30,
    "90d": 90,
}

PER_TYPE_LIMIT = 50
FTS_CANDIDATE_LIMIT = 300
FALLBACK_CANDIDATE_LIMIT = 300
FALLBACK_TIME_BUDGET_SECONDS = 1.5
SNIPPET_CONTEXT_CHARS = 40
MAX_SNIPPETS_PER_ITEM = 2
MAX_RANGES_PER_SNIPPET = 8
TITLE_BONUS = 0.8
MAX_BM25_BONUS = 0.5
FILENAME_EXACT_BONUS = 2.6
FILENAME_PREFIX_BONUS = 1.8
FILENAME_SUBSTRING_BONUS = 1.2
FILENAME_FUZZY_BONUS = 0.65
MAX_FRESHNESS_BONUS = 0.3
FRESHNESS_HALF_LIFE_DAYS = 30.0
MAX_FTS_QUERY_TOKENS = int(getattr(source_index, "MAX_FTS_QUERY_TOKENS", 64))

# LIKE 转义字符固定为 '!'，避免反斜杠在不同驱动/字面量中产生歧义。
LIKE_ESCAPE_CHAR = "!"
_CJK_RUN = re.compile(r"^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+$")
_PATH_SPLIT = re.compile(r"[\\/]+")
_QUERY_PARTS = re.compile(r"[\s/\\._-]+")
_H1_HEADING = re.compile(r"^\s*#\s+(.+?)\s*$")
_BARE_SLUG_RE = re.compile(r"^[a-z0-9_.-]{1,36}$", re.IGNORECASE)
_SCAN_BATCH_SIZE = 64

# 摘要清洗正则（与前端 cleanPlainSummary 保持双保险对齐）
_SNIPPET_MD_IMAGE_FULL = re.compile(r"!\[[^\]]*\]\((?:[^()\s]|\([^)]*\))*\)")
_SNIPPET_MD_IMAGE_TRUNC = re.compile(r"!\[[^\]]*\]\([^\s)]*")
_SNIPPET_MD_IMAGE_TAIL = re.compile(r"!\[[^\]]*$")
_SNIPPET_MD_EMPTY_LINK_FULL = re.compile(r"\[(?:[#¶§🔗\s]*)\]\((?:[^()\s]|\([^)]*\))*\)")
_SNIPPET_MD_EMPTY_LINK_TRUNC = re.compile(r"\[(?:[#¶§🔗\s]*)\]\([^\s)]*")
_SNIPPET_MD_LINK_FULL = re.compile(r"\[([^\]]+)\]\((?:[^()\s]|\([^)]*\))*\)")
_SNIPPET_MD_LINK_TRUNC = re.compile(r"\[([^\]]+)\]\([^\s)]*")
_SNIPPET_MD_LINK_HEAD_TRUNC = re.compile(r"\]\((?:https?://|/|#|%[0-9A-Fa-f]{2})[^\s)]*\)?")
_SNIPPET_LEAD_PERCENT_FRAGMENT = re.compile(
    r"^\s*[0-9A-Za-z._~:/?#\[\]@!$&'*+,;=-]*(?:%[0-9A-Fa-f]{2}){2,}[0-9A-Za-z._~:/?#\[\]@!$&'*+,;=%-]*\)?\s*"
)
_SNIPPET_INLINE_PERCENT_FRAGMENT = re.compile(
    r"(?:[0-9A-Za-z._~:/?#\[\]@!$&'*+,;=-]*%[0-9A-Fa-f]{2}){2,}[0-9A-Za-z._~:/?#\[\]@!$&'*+,;=%-]*\)?"
)
_SNIPPET_LEAD_URL_FRAGMENT = re.compile(
    r"^\s*(?:https?://|//|www\.|(?:[a-zA-Z0-9-]+\.)+(?:com|cn|org|net|io|dev|edu|gov|cc|me|app)/)[A-Za-z0-9._~:/?#\[\]@!$&'*+,;=%-]*\)?\s*",
    re.IGNORECASE,
)
_SNIPPET_LEAD_ASSET_FRAGMENT = re.compile(
    r"^\s*[A-Za-z0-9_./-]+\.(?:png|jpe?g|gif|webp|svg|bmp|ico|html?|pdf)(?:[?#][^\s)]*)?\)\s*",
    re.IGNORECASE,
)
_SNIPPET_BARE_URL = re.compile(r"https?://[^\s)\]]+\)?", re.IGNORECASE)
_SNIPPET_CALLOUT = re.compile(
    r"\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]", re.IGNORECASE
)
_SNIPPET_TASK_CHECKBOX = re.compile(r"(^|\s)[-*+]\s+\[[ xX]\]\s+")
_SNIPPET_EMBED_LABELED = re.compile(r"\[\[(?:source|concept|note):[^\]|]+\\?\|([^\]]+)\]\]", re.IGNORECASE)
_SNIPPET_EMBED_BARE = re.compile(r"\[\[(?:source|concept|note):([^\]]+)\]\]", re.IGNORECASE)
_SNIPPET_WIKILINK_LABELED = re.compile(r"\[\[[^\]|]+\\?\|([^\]]+)\]\]")
_SNIPPET_WIKILINK_BARE = re.compile(r"\[\[([^\]]+)\]\]")
_SNIPPET_CODE_FENCE = re.compile(r"```[a-zA-Z0-9_+-]*")
_SNIPPET_HTML_TAG = re.compile(r"</?[a-zA-Z][^>]*>")
_SNIPPET_HTML_TAIL = re.compile(r"</?[a-zA-Z][^>]*$")
_SNIPPET_TABLE_SEP = re.compile(r"\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?")
_SNIPPET_HEADING_PREFIX = re.compile(r"(^|\s)#{1,6}\s+")
_SNIPPET_HEADING_ORPHAN = re.compile(r"(^|\s)#{1,6}(?=\s|$|[，。！？；：、,.!?;:])")
_SNIPPET_HEADING_MULTI_TAIL = re.compile(r"#{2,6}(?=\s|$|[，。！？；：、,.!?;:])")
_SNIPPET_RST_UNDERLINE = re.compile(r"[*=~^#-]{4,}")
_SNIPPET_BLOCKQUOTE = re.compile(r"(^|\s)>\s*")
_SNIPPET_PIPE_OR_GT = re.compile(r"[|>]")
_SNIPPET_EMPHASIS_DOUBLE = re.compile(r"(?<!\\)(?:\*\*|__|~~|`)")
_SNIPPET_EMPHASIS_STAR = re.compile(r"(?<!\\)\*")
_SNIPPET_EMPHASIS_UNDER = re.compile(r"(?<![A-Za-z0-9\\])_+|(?<!\\)_+(?![A-Za-z0-9])")
_SNIPPET_MD_ESCAPE = re.compile(r"\\([_*~`\[\]()#+\-.!|])")
_SNIPPET_SENTENCE_CHUNK = re.compile(r"[^。！？!?;；\n]+[。！？!?;；\n]*")
_SNIPPET_NORM_STRIP = re.compile(r"[^\w\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+")
_SNIPPET_WS_DIRTY = re.compile(r"[\r\n\t]| {2,}")


class SearchQueryError(ValueError):
    """检索参数不合法；路由层转换为 400 错误包。"""


# ---------------------------------------------------------------------------
# 参数校验
# ---------------------------------------------------------------------------


def normalize_query(raw: Any) -> str:
    """校验并返回去除首尾空白的检索词。"""
    text = raw.strip() if isinstance(raw, str) else ""
    if not text:
        raise SearchQueryError("搜索词不能为空")
    if len(text) > MAX_QUERY_CHARS:
        raise SearchQueryError(f"搜索词最多 {MAX_QUERY_CHARS} 个字符")
    if any(unicodedata.category(char) == "Cc" for char in text):
        raise SearchQueryError("搜索词不能包含控制字符")
    return text


def resolve_types(raw: Any) -> tuple[str, ...]:
    """解析 ``types=a,b`` 白名单参数，按契约顺序去重返回。"""
    if raw is None:
        return SEARCH_TYPES
    if isinstance(raw, (list, tuple, set)):
        return _normalize_types(raw)
    text = str(raw).strip()
    if not text:
        return SEARCH_TYPES
    parts = [part.strip() for part in text.split(",")]
    if any(not part for part in parts):
        raise SearchQueryError("types 参数不合法")
    return _normalize_types(parts)


def parse_limit(raw: Any) -> int:
    try:
        value = int(str(raw).strip())
    except (TypeError, ValueError):
        raise SearchQueryError("limit 必须是整数") from None
    if not 1 <= value <= MAX_LIMIT:
        raise SearchQueryError(f"limit 必须在 1 到 {MAX_LIMIT} 之间")
    return value


def parse_offset(raw: Any) -> int:
    try:
        value = int(str(raw).strip())
    except (TypeError, ValueError):
        raise SearchQueryError("offset 必须是整数") from None
    if not 0 <= value <= MAX_OFFSET:
        raise SearchQueryError(f"offset 必须在 0 到 {MAX_OFFSET} 之间")
    return value


def normalize_space_id(raw: Any) -> str:
    if raw is None:
        return ""
    return str(raw).strip()


def parse_time_range(raw: Any) -> str:
    if raw is None:
        return "all"
    value = str(raw).strip().lower()
    if not value:
        return "all"
    if value not in TIME_RANGE_DAYS:
        raise SearchQueryError("time_range 仅支持 all、7d、30d 或 90d")
    return value


def parse_title_only(raw: Any) -> bool:
    if isinstance(raw, bool):
        return raw
    if raw is None:
        return False
    value = str(raw).strip().lower()
    if value in ("", "0", "false", "no", "off"):
        return False
    if value in ("1", "true", "yes", "on"):
        return True
    raise SearchQueryError("title_only 必须是布尔值")


def _normalize_types(types: Iterable[str]) -> tuple[str, ...]:
    requested: set[str] = set()
    for name in types:
        candidate = str(name or "").strip()
        if candidate not in SEARCH_TYPES:
            raise SearchQueryError(f"不支持的检索类型：{candidate or '(空)'}")
        requested.add(candidate)
    return tuple(name for name in SEARCH_TYPES if name in requested)


# ---------------------------------------------------------------------------
# 公共入口
# ---------------------------------------------------------------------------


def search(
    query: str,
    *,
    types: Sequence[str] | None = None,
    limit: int = DEFAULT_LIMIT,
    offset: int = DEFAULT_OFFSET,
    space_id: str = "",
    time_range: str = "all",
    title_only: bool = False,
) -> dict:
    """执行一次统一检索并返回 ``ok.data`` 载荷。"""
    started = time.perf_counter()
    clean_query = normalize_query(query)
    selected = _normalize_types(types) if types is not None else SEARCH_TYPES
    page_limit = parse_limit(limit)
    page_offset = parse_offset(offset)
    clean_space_id = normalize_space_id(space_id)
    clean_time_range = parse_time_range(time_range)
    clean_title_only = parse_title_only(title_only)
    normalized_query = _normalize_text(clean_query)

    space_scope = _load_space_scope(clean_space_id) if clean_space_id else None
    cutoff_ts, sql_floor = _cutoff_timestamp(clean_time_range)

    results: dict[str, list[dict]] = {name: [] for name in SEARCH_TYPES}
    degraded = False
    if "source" in selected:
        results["source"], part_degraded = _search_sources(
            clean_query,
            normalized_query,
            space_scope=space_scope,
            cutoff_ts=cutoff_ts,
            title_only=clean_title_only,
        )
        degraded = degraded or part_degraded
    if "note" in selected:
        results["note"], part_degraded = _search_notes(
            clean_query,
            normalized_query,
            space_scope=space_scope,
            cutoff_ts=cutoff_ts,
            sql_floor=sql_floor,
            title_only=clean_title_only,
        )
        degraded = degraded or part_degraded
    if "annotation" in selected:
        results["annotation"], part_degraded = _search_annotations(
            clean_query,
            normalized_query,
            space_scope=space_scope,
            cutoff_ts=cutoff_ts,
            sql_floor=sql_floor,
            title_only=clean_title_only,
        )
        degraded = degraded or part_degraded
    if "graph" in selected:
        results["graph"], part_degraded = _search_graphs(
            clean_query,
            normalized_query,
            space_scope=space_scope,
            cutoff_ts=cutoff_ts,
            sql_floor=sql_floor,
        )
        degraded = degraded or part_degraded
    if "space" in selected:
        results["space"], part_degraded = _search_spaces(
            clean_query,
            normalized_query,
            space_scope=space_scope,
            cutoff_ts=cutoff_ts,
            sql_floor=sql_floor,
        )
        degraded = degraded or part_degraded

    entries: list[tuple[str, dict]] = [
        (type_name, item)
        for type_name in SEARCH_TYPES
        if type_name in selected
        for item in results[type_name]
    ]
    entries.sort(key=_entry_sort_key)
    page = entries[page_offset:page_offset + page_limit]
    counts = {type_name: len(results[type_name]) for type_name in selected}
    groups = [
        {
            "type": type_name,
            "items": [item for entry_type, item in page if entry_type == type_name],
        }
        for type_name in selected
    ]
    took_ms = max(0, int(round((time.perf_counter() - started) * 1000)))
    if took_ms > 500:
        logger.warning(
            "检索耗时 %sms（query=%r, types=%s）", took_ms, clean_query, ",".join(selected)
        )
    short_query = _is_short_query(clean_query)
    scan_mode = "fallback" if degraded else ("short_query" if short_query else "fts")
    return {
        "query": clean_query,
        "took_ms": took_ms,
        "total": sum(counts.values()),
        "counts": counts,
        "degraded": bool(degraded),
        "scan_mode": scan_mode,
        "indexing_count": _count_indexing_sources(),
        "groups": groups,
    }


def _cutoff_timestamp(time_range: str) -> tuple[float | None, str | None]:
    days = TIME_RANGE_DAYS.get(time_range)
    if days is None:
        return None, None
    cutoff_ts = time.time() - days * 86400.0
    # 宽松 1 天作为 SQL 预筛下界以兼容不同时间戳格式/时区，随后在内存中按 cutoff_ts 精确裁剪。
    sql_floor = (datetime.now(timezone.utc) - timedelta(days=days + 1)).strftime("%Y-%m-%d")
    return cutoff_ts, sql_floor


def _within_time_range(updated_at: Any, created_at: Any, cutoff_ts: float | None) -> bool:
    if cutoff_ts is None:
        return True
    stamp = _timestamp(updated_at) or _timestamp(created_at)
    return stamp >= cutoff_ts


def _load_space_scope(space_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        space_row = conn.execute(
            "SELECT id FROM spaces WHERE id = ? AND deleted_at IS NULL",
            (space_id,),
        ).fetchone()
        if not space_row:
            return {
                "id": space_id,
                "exists": False,
                "source_ids": set(),
                "note_ids": set(),
                "annotation_ids": set(),
                "graph_ids": set(),
            }
        rows = conn.execute(
            "SELECT item_type, item_id FROM space_items WHERE space_id = ?",
            (space_id,),
        ).fetchall()
    finally:
        conn.close()

    source_ids: set[str] = set()
    note_ids: set[str] = set()
    annotation_ids: set[str] = set()
    graph_ids: set[str] = set()
    for row in rows:
        item_type = row["item_type"]
        item_id = str(row["item_id"] or "")
        if not item_id:
            continue
        if item_type == "source":
            source_ids.add(item_id)
        elif item_type == "note":
            note_ids.add(item_id)
        elif item_type == "annotation":
            annotation_ids.add(item_id)
        elif item_type == "graph":
            graph_ids.add(item_id)
    return {
        "id": space_id,
        "exists": True,
        "source_ids": source_ids,
        "note_ids": note_ids,
        "annotation_ids": annotation_ids,
        "graph_ids": graph_ids,
    }


def _resolve_filtered_source_versions(
    space_scope: dict[str, Any] | None,
    cutoff_ts: float | None,
) -> list[str] | None:
    """当启用了空间或时间范围过滤时，解析符合条件的最新资料版本 ID 列表。"""
    if space_scope is None and cutoff_ts is None:
        return None
    if space_scope is not None and (not space_scope["exists"] or not space_scope["source_ids"]):
        return []

    clauses = ["d.archived_at IS NULL", "v.parse_status = 'ready'"]
    params: list[Any] = []
    if space_scope is not None:
        sorted_ids = sorted(space_scope["source_ids"])
        placeholders = ",".join("?" for _ in sorted_ids)
        clauses.append(f"d.id IN ({placeholders})")
        params.extend(sorted_ids)

    conn = get_connection()
    try:
        rows = conn.execute(
            f"""SELECT v.id AS source_version_id, d.updated_at, d.created_at
                FROM source_documents d
                JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL
                WHERE {' AND '.join(clauses)}""",
            params,
        ).fetchall()
    finally:
        conn.close()

    allowed: list[str] = []
    for row in rows:
        if _within_time_range(row["updated_at"], row["created_at"], cutoff_ts):
            allowed.append(str(row["source_version_id"]))
    return allowed


# ---------------------------------------------------------------------------
# 资料正文
# ---------------------------------------------------------------------------


def _search_sources(
    query: str,
    normalized_query: str,
    *,
    space_scope: dict[str, Any] | None = None,
    cutoff_ts: float | None = None,
    title_only: bool = False,
) -> tuple[list[dict], bool]:
    """检索资料文件名/标题与正文，返回（按源聚合的结果, 是否降级）。

    文件名/标题/路径匹配（精确、前缀、子串、多词与有序模糊）与正文 FTS 并行召回并按
    source_id 合并：精确文件名命中优先排在正文偶发命中之前，即使正文不包含文件名也能搜到。
    """
    tokens = source_index._lexical_tokens(query)
    if not normalized_query and not query.strip():
        return [], False
    if space_scope is not None and (not space_scope["exists"] or not space_scope["source_ids"]):
        return [], False

    meta_hits = _search_source_metadata(
        query,
        normalized_query,
        space_scope=space_scope,
        cutoff_ts=cutoff_ts,
        title_only=title_only,
    )

    degraded = False
    grouped: dict[str, list[dict]] = {}
    body_terms = _split_query_terms(query)
    used_multi_term = False

    if not title_only and normalized_query and tokens:
        allowed_version_ids = _resolve_filtered_source_versions(space_scope, cutoff_ts)
        if allowed_version_ids is None or len(allowed_version_ids) > 0:
            short_query = _is_short_query(query)
            rows: list[dict] | None = None
            if not short_query:
                try:
                    if _fts_available():
                        rows = source_index_repo.search_fts(
                            _fts_and_query(tokens),
                            source_index.CHUNK_SPEC,
                            FTS_CANDIDATE_LIMIT,
                            allowed_version_ids,
                        )
                        if rows is None:
                            degraded = True
                    else:
                        degraded = True
                except Exception:
                    logger.exception("资料正文 FTS 检索失败，退回有界扫描")
                    rows = None
                    degraded = True

            if rows is None:
                probe = normalized_query if short_query else _longest_token(tokens)
                rows = _scan_active_chunks(probe, allowed_version_ids=allowed_version_ids)
                if not short_query:
                    degraded = True

            matched = [
                row for row in rows
                if normalized_query in _normalize_text(row.get("text") or "")
            ]
            # 若整串未连续命中且查询含多个空格分词，放宽为“同一片段同时包含所有分词”。
            if not matched and len(body_terms) >= 2:
                matched = [
                    row for row in rows
                    if _chunk_contains_all_terms(row.get("text") or "", body_terms)
                ]
                used_multi_term = bool(matched)

            # A table header or section title may live many chunks before its
            # body. Probe each term separately, but only admit verified pairs.
            candidates = {r["id"]: r for r in matched}
            direct = set(candidates)
            if 2 <= len(body_terms) <= 4:
                for term in body_terms:
                    parts = source_index._lexical_tokens(term)
                    if not parts:
                        continue
                    extra = None
                    if not degraded and not _is_short_query(term):
                        try:
                            extra = source_index_repo.search_fts(
                                _fts_and_query(parts), source_index.CHUNK_SPEC,
                                FTS_CANDIDATE_LIMIT // len(body_terms), allowed_version_ids)
                        except Exception:
                            degraded = True
                    if extra is None:
                        extra = _scan_active_chunks(term, allowed_version_ids=allowed_version_ids)
                    for r in extra:
                        if term in _normalize_text(r["text"]):
                            candidates.setdefault(r["id"], r)
            from app.services.retrieval_context import Passage
            # Verify in bulk, then release each version's structure before
            # moving on to the next document in a large result set.
            current_version = None
            passage = None
            seen = set()
            for row in sorted(_verify_source_rows(list(candidates.values())), key=lambda r: r["source_version_id"]):
                key = row["source_version_id"]
                content = row.pop("_content")
                if key != current_version:
                    current_version = key
                    passage = Passage(content) if "\n" in content else None
                result = passage and passage.contextual_hit(
                    row["char_start"], row["char_end"], body_terms, _normalize_text)
                if result:
                    mark = (key, result["context_label"], result["matched_in"])
                    if mark in seen:
                        continue
                    seen.add(mark)
                    row["_match"] = result
                elif row["id"] not in direct:
                    continue
                grouped.setdefault(row["source_id"], []).append(row)

    all_source_ids = set(grouped.keys()) | set(meta_hits.keys())
    if not all_source_ids:
        return [], degraded

    items: list[dict] = []
    for source_id in all_source_ids:
        chunks = grouped.get(source_id, [])
        meta = meta_hits.get(source_id)
        snippets: list[dict] = []

        if chunks:
            chunks.sort(
                key=lambda row: (
                    {"mixed": 0, "context": 2}.get(row.get("_match", {}).get("matched_in"), 1),
                    -_occurrence_count(row.get("text") or "", normalized_query),
                    int(row.get("chunk_index") or 0),
                    str(row.get("id") or ""),
                )
            )
            for chunk in chunks:
                remaining = MAX_SNIPPETS_PER_ITEM - len(snippets)
                if remaining <= 0:
                    break
                if "_match" in chunk:
                    hit = chunk["_match"]
                    ranges = _merge_ranges([r for t in body_terms for r in _find_occurrences(hit["text"], t, 4)])
                    snippets.append(dict(hit, ranges=ranges[:MAX_RANGES_PER_SNIPPET],
                                         source_id=source_id, version_id=chunk["source_version_id"], chunk_id=chunk["id"]))
                elif used_multi_term:
                    snippets.extend(_chunk_multi_term_snippets(chunk, body_terms, remaining))
                else:
                    snippets.extend(_chunk_snippets(chunk, normalized_query, remaining))

        for snippet in snippets:
            snippet.setdefault("matched_in", "body")
            snippet.setdefault("context_label", "")
        if meta and not snippets:
            snippets = meta["snippets"]
        if not snippets:
            continue

        if chunks:
            first = chunks[0]
            raw_title = str(first.get("title") or "").strip()
            title = (meta["title"] if meta and raw_title and _BARE_SLUG_RE.match(raw_title) else raw_title)
            subtitle = _source_subtitle(first, title)
            updated_at = first.get("source_updated_at")
        else:
            assert meta is not None
            title = meta["title"]
            subtitle = meta["subtitle"]
            updated_at = meta["updated_at"]

        title_hit = bool(normalized_query) and normalized_query in _normalize_text(title)
        meta_bonus = float(meta["bonus"]) if meta else 0.0
        base_score = _item_score("source", updated_at, title_hit and meta_bonus <= 0.0)
        score = round(base_score + meta_bonus, 6)

        items.append(
            {
                "id": source_id,
                "title": title or "未命名资料",
                "subtitle": subtitle,
                "score": score,
                "updated_at": updated_at,
                "snippets": snippets[:MAX_SNIPPETS_PER_ITEM],
            }
        )
    items.sort(key=_item_sort_key)
    return items[:PER_TYPE_LIMIT], degraded


def _split_query_terms(query: str) -> list[str]:
    terms: list[str] = []
    for part in (query or "").strip().split():
        norm = _normalize_text(part)
        if norm and norm not in terms:
            terms.append(norm)
    return terms


def _chunk_contains_all_terms(text: str, terms: list[str]) -> bool:
    if not text or not terms:
        return False
    norm_text = _normalize_text(text)
    return all(term in norm_text for term in terms)


def _chunk_multi_term_snippets(chunk: dict, terms: list[str], max_count: int) -> list[dict]:
    text = chunk.get("text") or ""
    if not text or not terms or max_count <= 0:
        return []
    anchor = max(terms, key=len)
    snippets = _snippet_windows(
        text,
        anchor,
        max_count,
        source_meta={
            "source_id": chunk.get("source_id"),
            "version_id": chunk.get("source_version_id"),
            "chunk_id": chunk.get("id"),
        },
        char_base=int(chunk.get("char_start") or 0),
    )
    for snippet in snippets:
        merged: list[list[int]] = list(snippet.get("ranges") or [])
        for term in terms:
            if term == anchor:
                continue
            merged.extend(_find_occurrences(snippet["text"], term, 4))
        snippet["ranges"] = _merge_ranges(merged)[:MAX_RANGES_PER_SNIPPET]
    return snippets


def _merge_ranges(ranges: list[list[int]]) -> list[list[int]]:
    if not ranges:
        return []
    ordered = sorted((int(s), int(e)) for s, e in ranges if s < e)
    merged: list[list[int]] = []
    for start, end in ordered:
        if not merged or start > merged[-1][1]:
            merged.append([start, end])
        else:
            merged[-1][1] = max(merged[-1][1], end)
    return merged


def _extract_basename(raw: str) -> str:
    cleaned = (raw or "").strip()
    if not cleaned:
        return ""
    parts = [p for p in _PATH_SPLIT.split(cleaned) if p]
    return parts[-1] if parts else cleaned


def _strip_extension(filename: str) -> str:
    if "." not in filename:
        return filename
    stem, ext = filename.rsplit(".", 1)
    if stem and 1 <= len(ext) <= 8 and ext.isalnum():
        return stem
    return filename


def _extract_first_heading(content: str) -> str:
    if not content:
        return ""
    for line in content[:600].splitlines()[:12]:
        match = _H1_HEADING.match(line)
        if match:
            heading = match.group(1).strip()
            if heading:
                return heading[:120]
    return ""


def _fuzzy_subsequence_ranges(text: str, normalized_query: str) -> list[list[int]]:
    """在文件名或标题中执行有序模糊子序列匹配，返回合并后的高亮区间。"""
    if not text or len(normalized_query) < 3:
        return []
    norm_text, offsets = _normalized_with_offsets(text)
    if len(norm_text) < len(normalized_query):
        return []

    positions: list[int] = []
    cursor = 0
    for ch in normalized_query:
        found = norm_text.find(ch, cursor)
        if found == -1:
            return []
        positions.append(found)
        cursor = found + 1

    span = positions[-1] - positions[0] + 1
    if span > max(len(normalized_query) * 3, len(normalized_query) + 6):
        return []

    raw_ranges = [[offsets[pos], offsets[pos] + 1] for pos in positions]
    return _merge_ranges(raw_ranges)[:MAX_RANGES_PER_SNIPPET]


def _find_raw_ranges(text: str, raw_query: str) -> list[list[int]]:
    if not text or not raw_query:
        return []
    lower_text = text.casefold()
    lower_query = raw_query.casefold()
    pos = lower_text.find(lower_query)
    if pos == -1:
        return []
    return [[pos, pos + len(lower_query)]]


def _score_metadata_candidates(
    query: str,
    normalized_query: str,
    primary_labels: list[str],
    secondary_labels: list[str],
) -> tuple[float, str, list[list[int]]]:
    """对文件名、主标题、路径等候选标签打分，返回 (bonus, matched_label, ranges)。"""
    raw_q = query.strip()
    raw_lower = raw_q.casefold()
    query_parts = [
        _normalize_text(p) for p in _QUERY_PARTS.split(raw_q) if _normalize_text(p)
    ]

    best_bonus = 0.0
    best_label = ""
    best_ranges: list[list[int]] = []

    def _consider(bonus: float, label: str, ranges: list[list[int]]) -> None:
        nonlocal best_bonus, best_label, best_ranges
        if bonus > best_bonus:
            best_bonus = bonus
            best_label = label
            best_ranges = ranges

    for label in primary_labels:
        clean = label.strip()
        if not clean:
            continue
        low = clean.casefold()
        norm = _normalize_text(clean)

        if raw_lower == low or (normalized_query and normalized_query == norm):
            _consider(FILENAME_EXACT_BONUS, clean, [[0, len(clean)]])
            continue
        if raw_lower and low.startswith(raw_lower):
            _consider(FILENAME_PREFIX_BONUS, clean, [[0, len(raw_q)]])
            continue
        if normalized_query and norm.startswith(normalized_query):
            ranges = _find_occurrences(clean, normalized_query, 1)
            _consider(FILENAME_PREFIX_BONUS, clean, ranges)
            continue
        if raw_lower and raw_lower in low:
            _consider(FILENAME_SUBSTRING_BONUS, clean, _find_raw_ranges(clean, raw_q))
            continue
        if normalized_query and normalized_query in norm:
            ranges = _find_occurrences(clean, normalized_query, MAX_RANGES_PER_SNIPPET)
            _consider(FILENAME_SUBSTRING_BONUS, clean, ranges)
            continue

    for label in secondary_labels:
        clean = label.strip()
        if not clean:
            continue
        low = clean.casefold()
        norm = _normalize_text(clean)

        if raw_lower == low:
            _consider(FILENAME_EXACT_BONUS - 0.1, clean, [[0, len(clean)]])
        elif raw_lower and raw_lower in low:
            _consider(FILENAME_SUBSTRING_BONUS - 0.15, clean, _find_raw_ranges(clean, raw_q))
        elif normalized_query and normalized_query in norm:
            ranges = _find_occurrences(clean, normalized_query, MAX_RANGES_PER_SNIPPET)
            _consider(FILENAME_SUBSTRING_BONUS - 0.2, clean, ranges)

    if best_bonus > 0.0:
        return best_bonus, best_label, best_ranges

    # 多词拆分匹配（例如 "c-api intro" 或 "init cfg" 匹配文件名与路径）。
    if len(query_parts) >= 2:
        for label in [*primary_labels, *secondary_labels]:
            clean = label.strip()
            if not clean:
                continue
            norm = _normalize_text(clean)
            if all(part in norm for part in query_parts):
                ranges: list[list[int]] = []
                for part in query_parts:
                    ranges.extend(_find_occurrences(clean, part, 2))
                return FILENAME_FUZZY_BONUS + 0.25, clean, _merge_ranges(ranges)[:MAX_RANGES_PER_SNIPPET]

    # 有序模糊子序列匹配（仅在文件名/主标题上执行，如 "icfg" -> "init_config.txt"）。
    if normalized_query and len(normalized_query) >= 3:
        for label in primary_labels:
            clean = label.strip()
            if not clean:
                continue
            ranges = _fuzzy_subsequence_ranges(clean, normalized_query)
            if ranges:
                return FILENAME_FUZZY_BONUS, clean, ranges

    return 0.0, "", []


def _search_source_metadata(
    query: str,
    normalized_query: str,
    *,
    space_scope: dict[str, Any] | None = None,
    cutoff_ts: float | None = None,
    title_only: bool = False,
) -> dict[str, dict]:
    """按文件名、原始文件名、路径与主标题检索未归档且解析就绪的资料。"""
    if space_scope is not None and (not space_scope["exists"] or not space_scope["source_ids"]):
        return {}

    clauses = ["d.archived_at IS NULL", "v.parse_status = 'ready'"]
    params: list[Any] = []
    if space_scope is not None:
        sorted_ids = sorted(space_scope["source_ids"])
        placeholders = ",".join("?" for _ in sorted_ids)
        clauses.append(f"d.id IN ({placeholders})")
        params.extend(sorted_ids)

    conn = get_connection()
    try:
        rows = conn.execute(
            f"""SELECT d.id AS source_id, d.title, d.source_name,
                       d.created_at AS source_created_at,
                       d.updated_at AS source_updated_at,
                       v.id AS source_version_id, COALESCE(v.original_filename,
                       (SELECT original_filename FROM source_versions o WHERE o.id = v.original_version_id)) AS original_filename,
                       substr(COALESCE(v.parsed_content, ''), 1, 600) AS content_head
                FROM source_documents d
                JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL
                WHERE {' AND '.join(clauses)}
                ORDER BY d.updated_at DESC, d.id ASC""",
            params,
        ).fetchall()
    finally:
        conn.close()

    hits: dict[str, dict] = {}
    for row in rows:
        if not _within_time_range(row["source_updated_at"], row["source_created_at"], cutoff_ts):
            continue
        title = str(row["title"] or "").strip()
        source_name = str(row["source_name"] or "").strip()
        orig_filename = str(row["original_filename"] or "").strip()
        content_head = str(row["content_head"] or "")

        basename = _extract_basename(orig_filename or source_name)
        stem = _strip_extension(basename) if basename else ""
        h1_heading = "" if title_only else _extract_first_heading(content_head)

        primary_labels: list[str] = []
        for candidate in (orig_filename, basename, stem, title, h1_heading):
            if candidate and candidate not in primary_labels:
                primary_labels.append(candidate)
        secondary_labels: list[str] = []
        if source_name and source_name not in primary_labels:
            secondary_labels.append(source_name)

        bonus, matched_label, ranges = _score_metadata_candidates(
            query, normalized_query, primary_labels, secondary_labels
        )
        if bonus <= 0.0:
            continue

        source_id = str(row["source_id"])
        version_id = str(row["source_version_id"])
        snippets: list[dict] = [
            {
                "text": matched_label,
                "ranges": ranges,
                "source_id": source_id,
                "version_id": version_id,
            }
        ]
        if not title_only:
            preview = _preview(content_head, 110)
            if preview and preview != matched_label:
                snippets.append(
                    {
                        "text": preview,
                        "ranges": _find_occurrences(preview, normalized_query, 4) if normalized_query else [],
                        "source_id": source_id,
                        "version_id": version_id,
                    }
                )

        promoted_title = (
            h1_heading
            if h1_heading and (not title or _BARE_SLUG_RE.match(title))
            else (title or basename or "未命名资料")
        )
        hits[source_id] = {
            "title": promoted_title,
            "subtitle": _source_subtitle({"source_name": source_name}, promoted_title),
            "updated_at": row["source_updated_at"],
            "bonus": bonus,
            "snippets": snippets,
        }
    return hits


def _fts_available() -> bool:
    conn = get_connection()
    try:
        return source_index_repo.fts5_available(conn)
    finally:
        conn.close()


def _fts_and_query(tokens: list[str]) -> str:
    quoted = [
        '"' + token.replace('"', '""') + '"'
        for token in tokens[:MAX_FTS_QUERY_TOKENS]
    ]
    return " AND ".join(quoted)


def _longest_token(tokens: list[str]) -> str:
    return max(tokens, key=lambda token: (len(token), token))


def _scan_active_chunks(
    probe: str,
    *,
    allowed_version_ids: list[str] | None = None,
) -> list[dict]:
    """有界扫描：instr 预筛 + LIMIT + 1.5s 预算，供 FTS 不可用时降级。"""
    if allowed_version_ids is not None and not allowed_version_ids:
        return []
    safe_probe = probe.casefold()
    deadline = time.perf_counter() + FALLBACK_TIME_BUDGET_SECONDS
    rows: list[dict] = []
    version_clause = ""
    params: list[Any] = [source_index.CHUNK_SPEC]
    if allowed_version_ids is not None:
        placeholders = ",".join("?" for _ in allowed_version_ids)
        version_clause = f" AND v.id IN ({placeholders})"
        params.extend(allowed_version_ids)
    params.extend((safe_probe, FALLBACK_CANDIDATE_LIMIT))

    conn = get_connection()
    try:
        cursor = conn.execute(
            f"""SELECT c.id, c.source_version_id, c.generation_id, c.chunk_index,
                       c.text, c.char_start, c.char_end,
                       d.id AS source_id, d.title, d.source_name,
                       d.updated_at AS source_updated_at, v.version_number
                FROM source_index_chunks c
                JOIN source_index_states s
                  ON s.source_version_id = c.source_version_id
                 AND s.active_generation_id = c.generation_id
                JOIN source_index_generations g
                  ON g.id = c.generation_id AND g.status = 'ready'
                JOIN source_versions v
                  ON v.id = c.source_version_id AND v.parse_status = 'ready'
                JOIN source_documents d
                  ON d.id = v.source_id AND d.archived_at IS NULL
                WHERE g.content_sha256 = s.current_content_sha256
                  AND g.chunk_spec = ?
                  AND v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL{version_clause}
                  AND instr(lower(c.text), ?) > 0
                ORDER BY d.id, c.chunk_index, c.id
                LIMIT ?""",
            params,
        )
        while len(rows) < FALLBACK_CANDIDATE_LIMIT:
            batch = cursor.fetchmany(_SCAN_BATCH_SIZE)
            if not batch:
                break
            rows.extend(dict(row) for row in batch)
            if time.perf_counter() >= deadline:
                break
        cursor.close()
    finally:
        conn.close()
    return rows


def _verify_source_rows(rows: list[dict]) -> list[dict]:
    """只保留当前正文散列、活动代与精确切片都一致的片段。"""
    version_ids = sorted({str(row["source_version_id"]) for row in rows})
    metadata = _load_version_metadata(version_ids)
    verified: list[dict] = []
    for row in rows:
        info = metadata.get(str(row["source_version_id"]))
        if not info:
            continue
        if info["parse_status"] != "ready":
            continue
        if info["active_generation_id"] != row.get("generation_id"):
            continue
        if info["generation_status"] != "ready":
            continue
        # 活动代索引的散列必须等于当前正文的实际散列，避免正文已改但未重建时
        # 用旧片段冒充当前内容。
        if info["generation_content_sha256"] != info["content_sha256"]:
            continue
        try:
            char_start = int(row["char_start"])
            char_end = int(row["char_end"])
        except (KeyError, TypeError, ValueError):
            continue
        content = info["parsed_content"]
        if not 0 <= char_start < char_end <= len(content):
            continue
        if content[char_start:char_end] != (row.get("text") or ""):
            continue
        verified.append({**row, "source_updated_at": info["source_updated_at"], "_content": content})
    return verified


def _load_version_metadata(version_ids: list[str]) -> dict[str, dict]:
    if not version_ids:
        return {}
    placeholders = ",".join("?" for _ in version_ids)
    conn = get_connection()
    try:
        rows = conn.execute(
            f"""SELECT v.id AS source_version_id, v.parse_status, v.parsed_content,
                       d.archived_at, d.updated_at AS source_updated_at,
                       s.active_generation_id, g.id AS generation_id,
                       g.status AS generation_status, g.content_sha256
                FROM source_versions v
                JOIN source_documents d ON d.id = v.source_id
                LEFT JOIN source_index_states s ON s.source_version_id = v.id
                LEFT JOIN source_index_generations g ON g.id = s.active_generation_id
                WHERE v.id IN ({placeholders})
                  AND d.archived_at IS NULL
                  AND v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL""",
            version_ids,
        ).fetchall()
    finally:
        conn.close()
    metadata: dict[str, dict] = {}
    for row in rows:
        parsed_content = row["parsed_content"] or ""
        metadata[str(row["source_version_id"])] = {
            "parse_status": row["parse_status"],
            "parsed_content": parsed_content,
            "content_sha256": hashlib.sha256(parsed_content.encode("utf-8")).hexdigest(),
            "source_updated_at": row["source_updated_at"],
            "active_generation_id": row["active_generation_id"],
            "generation_id": row["generation_id"],
            "generation_status": row["generation_status"],
            "generation_content_sha256": row["content_sha256"],
        }
    return metadata


def _chunk_snippets(chunk: dict, normalized_query: str, max_count: int) -> list[dict]:
    return _snippet_windows(
        chunk.get("text") or "",
        normalized_query,
        max_count,
        source_meta={
            "source_id": chunk.get("source_id"),
            "version_id": chunk.get("source_version_id"),
            "chunk_id": chunk.get("id"),
        },
        char_base=int(chunk.get("char_start") or 0),
    )


def _source_subtitle(row: dict, title: str) -> str:
    source_name = str(row.get("source_name") or "").strip()
    if not source_name or source_name == title:
        return "资料正文"
    return source_name


def _occurrence_count(text: str, normalized_query: str) -> int:
    if not text or not normalized_query:
        return 0
    return _normalize_text(text).count(normalized_query)


# ---------------------------------------------------------------------------
# 随记 / 划线 / 白板 / 空间（统一 workspace_search_fts + 降级 LIKE 扫描）
# ---------------------------------------------------------------------------


def _workspace_fts_token_expr(token: str) -> str:
    escaped = '"' + token.replace('"', '""') + '"'
    if len(token) >= 3 and not _CJK_RUN.fullmatch(token):
        return f"{escaped}*"
    return escaped


def _workspace_fts_match_query(tokens: list[str], *, title_only: bool) -> str:
    terms = [_workspace_fts_token_expr(token) for token in tokens[:MAX_FTS_QUERY_TOKENS]]
    if title_only:
        return " AND ".join(f"title_tokens : {term}" for term in terms)
    return " AND ".join(terms)


def _has_significant_symbol(query: str) -> bool:
    """判断查询是否包含除空白外的非字母数字字符（如 %、_、标点）。"""
    normalized = unicodedata.normalize("NFKC", query or "").casefold()
    return any(not ch.isalnum() and not ch.isspace() for ch in normalized)


def _nfkc_casefold(text: str) -> str:
    return unicodedata.normalize("NFKC", text or "").casefold()


def _matches_query_text(
    text: str,
    query: str,
    normalized_query: str,
    *,
    has_symbol: bool,
) -> bool:
    if not text:
        return False
    if has_symbol:
        return _nfkc_casefold(query) in _nfkc_casefold(text)
    if not normalized_query:
        return False
    return normalized_query in _normalize_text(text)


def _can_use_workspace_fts(query: str, tokens: list[str]) -> bool:
    return (
        bool(tokens)
        and len(tokens) <= MAX_FTS_QUERY_TOKENS
        and not _is_short_query(query)
    )


def _search_notes(
    query: str,
    normalized_query: str,
    *,
    space_scope: dict[str, Any] | None = None,
    cutoff_ts: float | None = None,
    sql_floor: str | None = None,
    title_only: bool = False,
) -> tuple[list[dict], bool]:
    if space_scope is not None:
        if not space_scope["exists"]:
            return [], False
        if not space_scope["note_ids"] and not space_scope["source_ids"]:
            return [], False

    tokens = source_index._lexical_tokens(query)
    has_symbol = _has_significant_symbol(query)
    short_query = _is_short_query(query)
    rows: list[Any] | None = None
    used_fts = False
    degraded = False

    if _can_use_workspace_fts(query, tokens):
        match_expr = _workspace_fts_match_query(tokens, title_only=title_only)
        clauses = [
            "workspace_search_fts MATCH ?",
            "workspace_search_fts.entity_type = 'note'",
            "n.deleted_at IS NULL",
        ]
        params: list[Any] = [match_expr]
        if space_scope is not None:
            space_parts: list[str] = []
            if space_scope["note_ids"]:
                sorted_note_ids = sorted(space_scope["note_ids"])
                space_parts.append(f"n.id IN ({','.join('?' for _ in sorted_note_ids)})")
                params.extend(sorted_note_ids)
            if space_scope["source_ids"]:
                sorted_source_ids = sorted(space_scope["source_ids"])
                space_parts.append(f"n.source_id IN ({','.join('?' for _ in sorted_source_ids)})")
                params.extend(sorted_source_ids)
            clauses.append(f"({' OR '.join(space_parts)})")
        if sql_floor:
            clauses.append("COALESCE(n.updated_at, n.created_at) >= ?")
            params.append(sql_floor)
        params.append(FTS_CANDIDATE_LIMIT)

        conn = get_connection()
        try:
            if database.workspace_fts_available(conn):
                rows = conn.execute(
                    f"""SELECT n.id, n.title, n.content, n.created_at, n.updated_at,
                               -bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0) AS fts_score
                        FROM workspace_search_fts
                        JOIN standalone_notes n
                          ON n.id = workspace_search_fts.entity_id
                        WHERE {' AND '.join(clauses)}
                        ORDER BY bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0),
                                 n.updated_at DESC, n.id ASC
                        LIMIT ?""",
                    params,
                ).fetchall()
                used_fts = True
            else:
                degraded = True
        except Exception:
            logger.exception("随记 FTS5 检索失败，退回 LIKE 扫描")
            rows = None
            degraded = True
        finally:
            conn.close()
    elif not short_query:
        degraded = True

    if rows is None:
        if not short_query:
            degraded = True
        pattern = _like_pattern(query)
        clauses = ["deleted_at IS NULL"]
        params = []
        if title_only:
            clauses.append("title LIKE ? ESCAPE '!'")
            params.append(pattern)
        else:
            clauses.append("(title LIKE ? ESCAPE '!' OR content LIKE ? ESCAPE '!')")
            params.extend((pattern, pattern))

        if space_scope is not None:
            space_parts = []
            if space_scope["note_ids"]:
                sorted_note_ids = sorted(space_scope["note_ids"])
                space_parts.append(f"id IN ({','.join('?' for _ in sorted_note_ids)})")
                params.extend(sorted_note_ids)
            if space_scope["source_ids"]:
                sorted_source_ids = sorted(space_scope["source_ids"])
                space_parts.append(f"source_id IN ({','.join('?' for _ in sorted_source_ids)})")
                params.extend(sorted_source_ids)
            clauses.append(f"({' OR '.join(space_parts)})")

        if sql_floor:
            clauses.append("COALESCE(updated_at, created_at) >= ?")
            params.append(sql_floor)

        sql_limit = PER_TYPE_LIMIT * 2 if cutoff_ts is not None else PER_TYPE_LIMIT
        order_clause = (
            "ORDER BY updated_at DESC, id ASC"
            if title_only
            else "ORDER BY (CASE WHEN title LIKE ? ESCAPE '!' THEN 0 ELSE 1 END), updated_at DESC, id ASC"
        )
        if not title_only:
            params.append(pattern)
        params.append(sql_limit)

        conn = get_connection()
        try:
            rows = conn.execute(
                f"""SELECT id, title, content, created_at, updated_at
                    FROM standalone_notes
                    WHERE {' AND '.join(clauses)}
                    {order_clause}
                    LIMIT ?""",
                params,
            ).fetchall()
        finally:
            conn.close()

    items: list[dict] = []
    for row in rows:
        if not _within_time_range(row["updated_at"], row["created_at"], cutoff_ts):
            continue
        title = str(row["title"] or "").strip()
        content = row["content"] or ""
        title_hit = _matches_query_text(title, query, normalized_query, has_symbol=has_symbol)
        content_hit = (
            False
            if title_only
            else _matches_query_text(content, query, normalized_query, has_symbol=has_symbol)
        )
        if used_fts and not title_hit and not content_hit:
            continue
        display_title = title or _preview(content, 60) or "未命名随记"
        snippets: list[dict] = []
        if content_hit:
            snippets = _text_snippets(content, normalized_query)
        if not snippets and title_hit:
            snippets = _text_snippets(title, normalized_query)
        if not snippets:
            snippets = [{"text": display_title, "ranges": _find_occurrences(display_title, normalized_query, MAX_RANGES_PER_SNIPPET)}]
        bm25_score = float(row["fts_score"]) if used_fts else None
        items.append(
            {
                "id": row["id"],
                "title": display_title,
                "subtitle": "随记",
                "score": _item_score("note", row["updated_at"], title_hit, bm25_score=bm25_score),
                "updated_at": row["updated_at"],
                "snippets": snippets,
            }
        )
    items.sort(key=_item_sort_key)
    return items[:PER_TYPE_LIMIT], degraded


def _search_annotations(
    query: str,
    normalized_query: str,
    *,
    space_scope: dict[str, Any] | None = None,
    cutoff_ts: float | None = None,
    sql_floor: str | None = None,
    title_only: bool = False,
) -> tuple[list[dict], bool]:
    if space_scope is not None:
        if not space_scope["exists"]:
            return [], False
        if not space_scope["annotation_ids"] and not space_scope["source_ids"]:
            return [], False

    tokens = source_index._lexical_tokens(query)
    has_symbol = _has_significant_symbol(query)
    short_query = _is_short_query(query)
    rows: list[Any] | None = None
    used_fts = False
    degraded = False

    if _can_use_workspace_fts(query, tokens):
        match_expr = _workspace_fts_match_query(tokens, title_only=title_only)
        clauses = [
            "workspace_search_fts MATCH ?",
            "workspace_search_fts.entity_type = 'annotation'",
            "a.deleted_at IS NULL AND d.deleted_at IS NULL",
        ]
        params: list[Any] = [match_expr]
        if space_scope is not None:
            space_parts: list[str] = []
            if space_scope["annotation_ids"]:
                sorted_ann_ids = sorted(space_scope["annotation_ids"])
                space_parts.append(f"a.id IN ({','.join('?' for _ in sorted_ann_ids)})")
                params.extend(sorted_ann_ids)
            if space_scope["source_ids"]:
                sorted_source_ids = sorted(space_scope["source_ids"])
                space_parts.append(f"a.source_id IN ({','.join('?' for _ in sorted_source_ids)})")
                params.extend(sorted_source_ids)
            clauses.append(f"({' OR '.join(space_parts)})")
        if sql_floor:
            clauses.append("COALESCE(a.updated_at, a.created_at) >= ?")
            params.append(sql_floor)
        params.append(FTS_CANDIDATE_LIMIT)

        conn = get_connection()
        try:
            if database.workspace_fts_available(conn):
                rows = conn.execute(
                    f"""SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note,
                               a.char_start, a.char_end, a.created_at, a.updated_at,
                               d.title AS source_title, d.source_name,
                               -bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0) AS fts_score
                        FROM workspace_search_fts
                        JOIN source_annotations a
                          ON a.id = workspace_search_fts.entity_id
                        LEFT JOIN source_documents d ON d.id = a.source_id
                        WHERE {' AND '.join(clauses)}
                        ORDER BY bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0),
                                 a.updated_at DESC, a.id ASC
                        LIMIT ?""",
                    params,
                ).fetchall()
                used_fts = True
            else:
                degraded = True
        except Exception:
            logger.exception("划线批注 FTS5 检索失败，退回 LIKE 扫描")
            rows = None
            degraded = True
        finally:
            conn.close()
    elif not short_query:
        degraded = True

    if rows is None:
        if not short_query:
            degraded = True
        pattern = _like_pattern(query)
        clauses = ["a.deleted_at IS NULL AND d.deleted_at IS NULL"]
        params = []
        if title_only:
            clauses.append("a.quote LIKE ? ESCAPE '!'")
            params.append(pattern)
        else:
            clauses.append("(a.quote LIKE ? ESCAPE '!' OR a.note LIKE ? ESCAPE '!')")
            params.extend((pattern, pattern))

        if space_scope is not None:
            space_parts = []
            if space_scope["annotation_ids"]:
                sorted_ann_ids = sorted(space_scope["annotation_ids"])
                space_parts.append(f"a.id IN ({','.join('?' for _ in sorted_ann_ids)})")
                params.extend(sorted_ann_ids)
            if space_scope["source_ids"]:
                sorted_source_ids = sorted(space_scope["source_ids"])
                space_parts.append(f"a.source_id IN ({','.join('?' for _ in sorted_source_ids)})")
                params.extend(sorted_source_ids)
            clauses.append(f"({' OR '.join(space_parts)})")

        if sql_floor:
            clauses.append("COALESCE(a.updated_at, a.created_at) >= ?")
            params.append(sql_floor)

        sql_limit = PER_TYPE_LIMIT * 2 if cutoff_ts is not None else PER_TYPE_LIMIT
        order_clause = (
            "ORDER BY a.updated_at DESC, a.id ASC"
            if title_only
            else "ORDER BY (CASE WHEN a.quote LIKE ? ESCAPE '!' THEN 0 ELSE 1 END), a.updated_at DESC, a.id ASC"
        )
        if not title_only:
            params.append(pattern)
        params.append(sql_limit)

        conn = get_connection()
        try:
            rows = conn.execute(
                f"""SELECT a.id, a.source_id, a.source_version_id, a.quote, a.note,
                           a.char_start, a.char_end, a.created_at, a.updated_at,
                           d.title AS source_title, d.source_name
                    FROM source_annotations a
                    LEFT JOIN source_documents d ON d.id = a.source_id
                    WHERE {' AND '.join(clauses)}
                    {order_clause}
                    LIMIT ?""",
                params,
            ).fetchall()
        finally:
            conn.close()

    items: list[dict] = []
    for row in rows:
        if not _within_time_range(row["updated_at"], row["created_at"], cutoff_ts):
            continue
        quote = row["quote"] or ""
        note = row["note"] or ""
        quote_hit = _matches_query_text(quote, query, normalized_query, has_symbol=has_symbol)
        note_hit = (
            False
            if title_only
            else _matches_query_text(note, query, normalized_query, has_symbol=has_symbol)
        )
        if used_fts and not quote_hit and not note_hit:
            continue
        title = _preview(quote, 60) or "划线摘录"
        snippets: list[dict] = []
        if quote_hit:
            snippets = _text_snippets(quote, normalized_query)
            for snippet in snippets:
                _attach_annotation_span(snippet, row)
        if not snippets and note_hit:
            snippets = _text_snippets(note, normalized_query)
            for snippet in snippets:
                snippet["source_id"] = row["source_id"]
                snippet["version_id"] = row["source_version_id"]
        if not snippets:
            snippets = [{"text": title, "ranges": _find_occurrences(title, normalized_query, MAX_RANGES_PER_SNIPPET)}]
        subtitle = str(row["source_title"] or row["source_name"] or "").strip() or "资料划线"
        bm25_score = float(row["fts_score"]) if used_fts else None
        items.append(
            {
                "id": row["id"],
                "title": title,
                "subtitle": subtitle,
                "score": _item_score("annotation", row["updated_at"], quote_hit, bm25_score=bm25_score),
                "updated_at": row["updated_at"],
                "snippets": snippets,
            }
        )
    items.sort(key=_item_sort_key)
    return items[:PER_TYPE_LIMIT], degraded


def _attach_annotation_span(snippet: dict, row: dict) -> None:
    snippet["source_id"] = row["source_id"]
    snippet["version_id"] = row["source_version_id"]
    char_start = row["char_start"]
    char_end = row["char_end"]
    if isinstance(char_start, int) and isinstance(char_end, int) and 0 <= char_start < char_end:
        snippet["start"] = char_start
        snippet["end"] = char_end


def _search_graphs(
    query: str,
    normalized_query: str,
    *,
    space_scope: dict[str, Any] | None = None,
    cutoff_ts: float | None = None,
    sql_floor: str | None = None,
) -> tuple[list[dict], bool]:
    if space_scope is not None:
        if not space_scope["exists"]:
            return [], False
        if not space_scope["graph_ids"] and not space_scope["source_ids"]:
            return [], False

    tokens = source_index._lexical_tokens(query)
    has_symbol = _has_significant_symbol(query)
    short_query = _is_short_query(query)
    rows: list[Any] | None = None
    used_fts = False
    degraded = False

    if _can_use_workspace_fts(query, tokens):
        match_expr = _workspace_fts_match_query(tokens, title_only=True)
        clauses = [
            "workspace_search_fts MATCH ?",
            "workspace_search_fts.entity_type = 'graph'",
            "g.archived_at IS NULL",
        ]
        params: list[Any] = [match_expr]
        if space_scope is not None:
            space_parts: list[str] = []
            if space_scope["graph_ids"]:
                sorted_graph_ids = sorted(space_scope["graph_ids"])
                space_parts.append(f"g.id IN ({','.join('?' for _ in sorted_graph_ids)})")
                params.extend(sorted_graph_ids)
            if space_scope["source_ids"]:
                sorted_source_ids = sorted(space_scope["source_ids"])
                space_parts.append(f"g.source_id IN ({','.join('?' for _ in sorted_source_ids)})")
                params.extend(sorted_source_ids)
            clauses.append(f"({' OR '.join(space_parts)})")
        if sql_floor:
            clauses.append("COALESCE(g.updated_at, g.created_at) >= ?")
            params.append(sql_floor)
        params.append(FTS_CANDIDATE_LIMIT)

        conn = get_connection()
        try:
            if database.workspace_fts_available(conn):
                rows = conn.execute(
                    f"""SELECT g.id, g.title, g.created_at, g.updated_at,
                               -bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0) AS fts_score
                        FROM workspace_search_fts
                        JOIN knowledge_graphs g
                          ON g.id = workspace_search_fts.entity_id
                        WHERE {' AND '.join(clauses)}
                        ORDER BY bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0),
                                 g.updated_at DESC, g.id ASC
                        LIMIT ?""",
                    params,
                ).fetchall()
                used_fts = True
            else:
                degraded = True
        except Exception:
            logger.exception("白板 FTS5 检索失败，退回 LIKE 扫描")
            rows = None
            degraded = True
        finally:
            conn.close()
    elif not short_query:
        degraded = True

    if rows is None:
        if not short_query:
            degraded = True
        pattern = _like_pattern(query)
        clauses = ["archived_at IS NULL", "title LIKE ? ESCAPE '!'"]
        params = [pattern]

        if space_scope is not None:
            space_parts = []
            if space_scope["graph_ids"]:
                sorted_graph_ids = sorted(space_scope["graph_ids"])
                space_parts.append(f"id IN ({','.join('?' for _ in sorted_graph_ids)})")
                params.extend(sorted_graph_ids)
            if space_scope["source_ids"]:
                sorted_source_ids = sorted(space_scope["source_ids"])
                space_parts.append(f"source_id IN ({','.join('?' for _ in sorted_source_ids)})")
                params.extend(sorted_source_ids)
            clauses.append(f"({' OR '.join(space_parts)})")

        if sql_floor:
            clauses.append("COALESCE(updated_at, created_at) >= ?")
            params.append(sql_floor)

        sql_limit = PER_TYPE_LIMIT * 2 if cutoff_ts is not None else PER_TYPE_LIMIT
        params.append(sql_limit)

        conn = get_connection()
        try:
            rows = conn.execute(
                f"""SELECT id, title, created_at, updated_at
                    FROM knowledge_graphs
                    WHERE {' AND '.join(clauses)}
                    ORDER BY updated_at DESC, id ASC
                    LIMIT ?""",
                params,
            ).fetchall()
        finally:
            conn.close()

    items: list[dict] = []
    for row in rows:
        if not _within_time_range(row["updated_at"], row["created_at"], cutoff_ts):
            continue
        title = str(row["title"] or "").strip()
        display_title = title or "未命名白板"
        title_hit = _matches_query_text(title, query, normalized_query, has_symbol=has_symbol)
        if used_fts and not title_hit:
            continue
        snippets = _text_snippets(title, normalized_query) if title else []
        if not snippets:
            snippets = [{"text": display_title, "ranges": _find_occurrences(display_title, normalized_query, MAX_RANGES_PER_SNIPPET)}]
        bm25_score = float(row["fts_score"]) if used_fts else None
        items.append(
            {
                "id": row["id"],
                "title": display_title,
                "subtitle": "白板",
                "score": _item_score("graph", row["updated_at"], title_hit, bm25_score=bm25_score),
                "updated_at": row["updated_at"],
                "snippets": snippets,
            }
        )
    items.sort(key=_item_sort_key)
    return items[:PER_TYPE_LIMIT], degraded


def _search_spaces(
    query: str,
    normalized_query: str,
    *,
    space_scope: dict[str, Any] | None = None,
    cutoff_ts: float | None = None,
    sql_floor: str | None = None,
) -> tuple[list[dict], bool]:
    if space_scope is not None and not space_scope["exists"]:
        return [], False

    tokens = source_index._lexical_tokens(query)
    has_symbol = _has_significant_symbol(query)
    short_query = _is_short_query(query)
    rows: list[Any] | None = None
    used_fts = False
    degraded = False

    if _can_use_workspace_fts(query, tokens):
        match_expr = _workspace_fts_match_query(tokens, title_only=True)
        clauses = [
            "workspace_search_fts MATCH ?",
            "workspace_search_fts.entity_type = 'space'",
            "s.deleted_at IS NULL",
        ]
        params: list[Any] = [match_expr]
        if space_scope is not None:
            clauses.append("s.id = ?")
            params.append(space_scope["id"])
        if sql_floor:
            clauses.append("COALESCE(s.updated_at, s.created_at) >= ?")
            params.append(sql_floor)
        params.append(FTS_CANDIDATE_LIMIT)

        conn = get_connection()
        try:
            if database.workspace_fts_available(conn):
                rows = conn.execute(
                    f"""SELECT s.id, s.name, s.created_at, s.updated_at,
                               -bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0) AS fts_score
                        FROM workspace_search_fts
                        JOIN spaces s
                          ON s.id = workspace_search_fts.entity_id
                        WHERE {' AND '.join(clauses)}
                        ORDER BY bm25(workspace_search_fts, 0.0, 0.0, 3.0, 1.0),
                                 s.updated_at DESC, s.id ASC
                        LIMIT ?""",
                    params,
                ).fetchall()
                used_fts = True
            else:
                degraded = True
        except Exception:
            logger.exception("空间 FTS5 检索失败，退回 LIKE 扫描")
            rows = None
            degraded = True
        finally:
            conn.close()
    elif not short_query:
        degraded = True

    if rows is None:
        if not short_query:
            degraded = True
        pattern = _like_pattern(query)
        clauses = ["deleted_at IS NULL", "name LIKE ? ESCAPE '!'"]
        params = [pattern]

        if space_scope is not None:
            clauses.append("id = ?")
            params.append(space_scope["id"])

        if sql_floor:
            clauses.append("COALESCE(updated_at, created_at) >= ?")
            params.append(sql_floor)

        sql_limit = PER_TYPE_LIMIT * 2 if cutoff_ts is not None else PER_TYPE_LIMIT
        params.append(sql_limit)

        conn = get_connection()
        try:
            rows = conn.execute(
                f"""SELECT id, name, created_at, updated_at
                    FROM spaces
                    WHERE {' AND '.join(clauses)}
                    ORDER BY updated_at DESC, id ASC
                    LIMIT ?""",
                params,
            ).fetchall()
        finally:
            conn.close()

    items: list[dict] = []
    for row in rows:
        if not _within_time_range(row["updated_at"], row["created_at"], cutoff_ts):
            continue
        name = str(row["name"] or "").strip()
        display_title = name or "未命名空间"
        title_hit = _matches_query_text(name, query, normalized_query, has_symbol=has_symbol)
        if used_fts and not title_hit:
            continue
        snippets = _text_snippets(name, normalized_query) if name else []
        if not snippets:
            snippets = [{"text": display_title, "ranges": _find_occurrences(display_title, normalized_query, MAX_RANGES_PER_SNIPPET)}]
        bm25_score = float(row["fts_score"]) if used_fts else None
        items.append(
            {
                "id": row["id"],
                "title": display_title,
                "subtitle": "空间",
                "score": _item_score("space", row["updated_at"], title_hit, bm25_score=bm25_score),
                "updated_at": row["updated_at"],
                "snippets": snippets,
            }
        )
    items.sort(key=_item_sort_key)
    return items[:PER_TYPE_LIMIT], degraded


# ---------------------------------------------------------------------------
# 片段、归一化与排序
# ---------------------------------------------------------------------------


def _normalized_with_offsets(text: str) -> tuple[str, list[int]]:
    """NFKC + casefold + 仅保留字母数字，并记录每个归一化字符的原文下标。"""
    normalized_chars: list[str] = []
    offsets: list[int] = []
    for index, char in enumerate(text or ""):
        for normalized_char in unicodedata.normalize("NFKC", char).casefold():
            if normalized_char.isalnum():
                normalized_chars.append(normalized_char)
                offsets.append(index)
    return "".join(normalized_chars), offsets


def _normalize_text(text: str) -> str:
    return _normalized_with_offsets(text)[0]


def _find_occurrences(text: str, normalized_query: str, limit: int) -> list[list[int]]:
    """返回归一化命中在原文 ``text`` 中的非重叠字符区间。"""
    if not text or not normalized_query:
        return []
    normalized_text, offsets = _normalized_with_offsets(text)
    occurrences: list[list[int]] = []
    position = normalized_text.find(normalized_query)
    while position != -1 and len(occurrences) < limit:
        start = offsets[position]
        end = offsets[position + len(normalized_query) - 1] + 1
        occurrences.append([start, end])
        position = normalized_text.find(normalized_query, position + len(normalized_query))
    return occurrences


def _deduplicate_adjacent_sentences(text: str) -> str:
    """去除摘要中连续重复的整句或空白隔开的重复标题短语，纯无重复文本保持原样。"""
    if not text:
        return ""
    chunks = _SNIPPET_SENTENCE_CHUNK.findall(text)
    if not chunks:
        return text

    deduped_chunks: list[str] = []
    prev_core = ""
    changed = False
    for chunk in chunks:
        core = _SNIPPET_NORM_STRIP.sub("", chunk).casefold()
        if len(core) >= 4 and core == prev_core:
            changed = True
            continue
        deduped_chunks.append(chunk)
        if core:
            prev_core = core

    final_chunks: list[str] = []
    for chunk in deduped_chunks:
        tokens = chunk.split()
        if len(tokens) < 2:
            final_chunks.append(chunk)
            continue
        out_tokens: list[str] = []
        chunk_changed = False
        idx = 0
        total_tokens = len(tokens)
        while idx < total_tokens:
            max_span = min((total_tokens - idx) // 2, 8)
            matched_span = 0
            for span in range(max_span, 0, -1):
                left = tokens[idx:idx + span]
                right = tokens[idx + span:idx + 2 * span]
                left_norm = _SNIPPET_NORM_STRIP.sub("", "".join(left)).casefold()
                if len(left_norm) < 6:
                    continue
                right_norm = _SNIPPET_NORM_STRIP.sub("", "".join(right)).casefold()
                if left_norm == right_norm:
                    # 若后半段携带句末标点而前半段没有，优先保留更完整的后半段。
                    if right[-1][-1:] in "。！？!?;；，," and left[-1][-1:] not in "。！？!?;；，,":
                        out_tokens.extend(right)
                    else:
                        out_tokens.extend(left)
                    idx += 2 * span
                    matched_span = span
                    chunk_changed = True
                    break
            if matched_span == 0:
                out_tokens.append(tokens[idx])
                idx += 1
        if chunk_changed:
            changed = True
            leading = " " if chunk[:1].isspace() else ""
            trailing = " " if chunk[-1:].isspace() else ""
            final_chunks.append(f"{leading}{' '.join(out_tokens)}{trailing}")
        else:
            final_chunks.append(chunk)

    if not changed:
        return text
    return "".join(final_chunks)


def _clean_snippet_text(raw: str) -> str:
    """清洗搜索摘要中的残缺 Markdown、截断 URL 编码碎片、孤立 ###、callout 与相邻重复句。

    对于本身干净且不含控制空白的纯文本，保持逐字不变以兼容既有精确偏移定位契约。
    """
    if not raw:
        return ""
    text = raw
    # 1. 完整与截断的 Markdown 图片 / 空链接 / 普通链接 / 开头截断链接尾
    text = _SNIPPET_MD_IMAGE_FULL.sub(" ", text)
    text = _SNIPPET_MD_IMAGE_TRUNC.sub(" ", text)
    text = _SNIPPET_MD_IMAGE_TAIL.sub("", text)
    text = _SNIPPET_MD_EMPTY_LINK_FULL.sub(" ", text)
    text = _SNIPPET_MD_EMPTY_LINK_TRUNC.sub(" ", text)
    text = _SNIPPET_MD_LINK_FULL.sub(r"\1", text)
    text = _SNIPPET_MD_LINK_TRUNC.sub(r"\1", text)
    text = _SNIPPET_MD_LINK_HEAD_TRUNC.sub(" ", text)
    # 2. 开头/文中截断 URL 编码碎片与裸 URL（如 BB%8B%E7%BB%8D%E4%B8%80%E4%B8%8B) 、cdn....png)）
    text = _SNIPPET_LEAD_PERCENT_FRAGMENT.sub("", text)
    text = _SNIPPET_LEAD_URL_FRAGMENT.sub("", text)
    text = _SNIPPET_LEAD_ASSET_FRAGMENT.sub("", text)
    text = _SNIPPET_BARE_URL.sub(" ", text)
    text = _SNIPPET_INLINE_PERCENT_FRAGMENT.sub(" ", text)
    # 3. GitHub callout 标记、任务复选框与 wikilink 嵌入
    text = _SNIPPET_CALLOUT.sub(" ", text)
    text = _SNIPPET_TASK_CHECKBOX.sub(r"\1", text)
    text = _SNIPPET_EMBED_LABELED.sub(r"\1", text)
    text = _SNIPPET_EMBED_BARE.sub(r"\1", text)
    text = _SNIPPET_WIKILINK_LABELED.sub(r"\1", text)
    text = _SNIPPET_WIKILINK_BARE.sub(r"\1", text)
    # 4. 代码围栏、HTML 标签、表格分隔行、标题 # 符号（含行尾孤立 ###，保护 C#/F#）
    text = _SNIPPET_CODE_FENCE.sub(" ", text)
    text = _SNIPPET_HTML_TAG.sub(" ", text)
    text = _SNIPPET_HTML_TAIL.sub("", text)
    text = _SNIPPET_TABLE_SEP.sub(" ", text)
    text = _SNIPPET_HEADING_PREFIX.sub(r"\1", text)
    text = _SNIPPET_HEADING_ORPHAN.sub(r"\1", text)
    text = _SNIPPET_HEADING_MULTI_TAIL.sub("", text)
    text = _SNIPPET_RST_UNDERLINE.sub(" ", text)
    # 5. 引用符、表格竖线、行内强调（保留反斜杠转义后还原如 get\_tuple -> get_tuple）
    text = _SNIPPET_BLOCKQUOTE.sub(r"\1", text)
    text = _SNIPPET_PIPE_OR_GT.sub(" ", text)
    text = _SNIPPET_EMPHASIS_DOUBLE.sub("", text)
    text = _SNIPPET_EMPHASIS_STAR.sub("", text)
    text = _SNIPPET_EMPHASIS_UNDER.sub("", text)
    text = _SNIPPET_MD_ESCAPE.sub(r"\1", text)
    # 6. 去除相邻重复句
    text = _deduplicate_adjacent_sentences(text)

    if text == raw and not _SNIPPET_WS_DIRTY.search(text):
        return raw
    return " ".join(text.split()).strip()


def _snippet_windows(
    text: str,
    normalized_query: str,
    max_count: int,
    *,
    source_meta: dict | None = None,
    char_base: int | None = None,
) -> list[dict]:
    if not text or not normalized_query or max_count <= 0:
        return []
    occurrences = _find_occurrences(text, normalized_query, max_count * 4)
    snippets: list[dict] = []
    used_windows: list[tuple[int, int]] = []
    for match_start, match_end in occurrences:
        if len(snippets) >= max_count:
            break
        window_start = max(0, match_start - SNIPPET_CONTEXT_CHARS)
        window_end = min(len(text), match_end + SNIPPET_CONTEXT_CHARS)
        if any(
            not (window_end <= used_start or window_start >= used_end)
            for used_start, used_end in used_windows
        ):
            continue
        raw_window = text[window_start:window_end]
        cleaned_window = _clean_snippet_text(raw_window)
        # 若窗口前段含长 URL/图片碎片被清洗掉导致内容偏短，适度向后补足上下文。
        if (
            cleaned_window != raw_window
            and len(cleaned_window) < SNIPPET_CONTEXT_CHARS
            and window_end < len(text)
        ):
            extra_end = min(len(text), window_end + SNIPPET_CONTEXT_CHARS)
            expanded_clean = _clean_snippet_text(text[window_start:extra_end])
            if len(expanded_clean) > len(cleaned_window):
                window_end = extra_end
                raw_window = text[window_start:window_end]
                cleaned_window = expanded_clean

        snippet_text = cleaned_window
        ranges = _find_occurrences(snippet_text, normalized_query, MAX_RANGES_PER_SNIPPET)
        if not ranges:
            # 极端情况（如检索词本身位于被剥离的 URL 中），回退原窗口以防漏召回。
            fallback_ranges = _find_occurrences(raw_window, normalized_query, MAX_RANGES_PER_SNIPPET)
            if not fallback_ranges:
                continue
            snippet_text = raw_window
            ranges = fallback_ranges
        snippet: dict = {"text": snippet_text, "ranges": ranges}
        if source_meta:
            for key in ("source_id", "version_id", "chunk_id"):
                value = source_meta.get(key)
                if value:
                    snippet[key] = value
            if char_base is not None:
                snippet["start"] = char_base + window_start
                snippet["end"] = char_base + window_end
        snippets.append(snippet)
        used_windows.append((window_start, window_end))
    return snippets


def _text_snippets(
    text: str, normalized_query: str, max_count: int = MAX_SNIPPETS_PER_ITEM
) -> list[dict]:
    return _snippet_windows(text, normalized_query, max_count)


def _is_short_query(query: str) -> bool:
    normalized = unicodedata.normalize("NFKC", query or "").casefold().strip()
    if not normalized:
        return False
    if _CJK_RUN.fullmatch(normalized):
        return len(normalized) == 1
    return bool(re.fullmatch(r"[a-z0-9]{1,2}", normalized))


def _like_pattern(value: str) -> str:
    escaped = value.replace(LIKE_ESCAPE_CHAR, LIKE_ESCAPE_CHAR * 2)
    escaped = escaped.replace("%", LIKE_ESCAPE_CHAR + "%")
    escaped = escaped.replace("_", LIKE_ESCAPE_CHAR + "_")
    return f"%{escaped}%"


def _preview(text: str, limit: int = 80) -> str:
    cleaned = _clean_snippet_text(text or "")
    return " ".join(cleaned.split())[:limit]


def _timestamp(value: Any) -> float:
    if not value:
        return 0.0
    try:
        parsed = datetime.fromisoformat(str(value).strip().replace("Z", "+00:00"))
    except ValueError:
        return 0.0
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    try:
        return float(parsed.timestamp())
    except (OverflowError, OSError, ValueError):
        return 0.0


def _freshness_bonus(updated_at: Any) -> float:
    stamp = _timestamp(updated_at)
    if stamp <= 0:
        return 0.0
    age_days = max(0.0, (time.time() - stamp) / 86400.0)
    return MAX_FRESHNESS_BONUS / (1.0 + age_days / FRESHNESS_HALF_LIFE_DAYS)


def _bm25_bonus(bm25_score: float | None) -> float:
    if bm25_score is None:
        return 0.0
    positive = max(0.0, float(bm25_score))
    if positive <= 0.0:
        return 0.0
    return MAX_BM25_BONUS * (positive / (1.0 + positive))


def _item_score(
    type_name: str,
    updated_at: Any,
    title_hit: bool,
    *,
    bm25_score: float | None = None,
) -> float:
    score = TYPE_WEIGHTS[type_name]
    if title_hit:
        score += TITLE_BONUS
    score += _bm25_bonus(bm25_score)
    score += _freshness_bonus(updated_at)
    return round(score, 6)


def _item_sort_key(item: dict) -> tuple:
    return (
        -float(item.get("score") or 0.0),
        -_timestamp(item.get("updated_at")),
        str(item.get("id") or ""),
    )


def _entry_sort_key(entry: tuple[str, dict]) -> tuple:
    type_name, item = entry
    return (
        -float(item.get("score") or 0.0),
        -_timestamp(item.get("updated_at")),
        str(item.get("id") or ""),
        TYPE_ORDER[type_name],
    )


def _count_indexing_sources() -> int:
    """统计解析成功但当前活动索引不可用的最新资料版本数。"""
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT COUNT(*) FROM (
                   SELECT v.id AS version_id, s.active_generation_id,
                          g.status AS generation_status,
                          g.content_sha256 AS generation_sha256,
                          s.current_content_sha256 AS state_sha256,
                          g.chunk_spec AS chunk_spec
                   FROM source_documents d
                   JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL
                   LEFT JOIN source_index_states s ON s.source_version_id = v.id
                   LEFT JOIN source_index_generations g ON g.id = s.active_generation_id
                   WHERE d.archived_at IS NULL AND v.parse_status = 'ready'
               )
               WHERE NOT (
                   active_generation_id IS NOT NULL
                   AND generation_status = 'ready'
                   AND state_sha256 IS NOT NULL AND generation_sha256 = state_sha256
                   AND chunk_spec = ?
               )""",
            (source_index.CHUNK_SPEC,),
        ).fetchone()
        return int(row[0] or 0) if row else 0
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# 库内关联雷达（基于关键词/标识符重叠发现库内相关资料）
# ---------------------------------------------------------------------------

_RADAR_IDENT_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_]{3,36}|[\u4e00-\u9fff]{2,6}")
_RADAR_STOPWORDS = frozenset({
    "the", "and", "for", "that", "this", "with", "from", "have", "will", "into",
    "return", "returns", "value", "object", "null", "none", "true", "false",
    "version", "added", "changed", "deprecated", "note", "warning", "const", "void",
    "如果", "可以", "一个", "这个", "或者", "以及", "通过", "使用", "用于", "返回",
    "没有", "需要", "表示", "时候", "因为", "所以", "但是", "其中", "对于", "关于",
})


def _extract_radar_terms(title: str, content: str, max_terms: int = 16) -> list[str]:
    """从文档标题与前段正文中提炼高区分度关键词与技术标识符。"""
    counts: dict[str, float] = {}

    def _feed(text: str, weight: float) -> None:
        for match in _RADAR_IDENT_RE.finditer(text or ""):
            raw = match.group(0).strip()
            low = raw.casefold()
            if len(low) < 2 or low in _RADAR_STOPWORDS or low.isdigit():
                continue
            counts[raw] = counts.get(raw, 0.0) + weight

    _feed(title, 3.0)
    _feed(_extract_first_heading(content), 2.8)
    _feed((content or "")[:4000], 1.0)

    # 按得分与区分度排序（偏爱驼峰/下划线标识符与 2-4 字中文词）
    ranked = sorted(
        counts.items(),
        key=lambda item: (
            -(item[1] * (1.5 if "_" in item[0] or any(c.isupper() for c in item[0][1:]) else 1.0)),
            -len(item[0]),
            item[0],
        ),
    )
    deduped: list[str] = []
    seen_low: set[str] = set()
    for term, _ in ranked:
        low = term.casefold()
        if low in seen_low:
            continue
        seen_low.add(low)
        deduped.append(term)
        if len(deduped) >= max_terms:
            break
    return deduped


def find_related_sources(source_id: str, limit: int = 6) -> list[dict]:
    """发现库内与指定资料内容高度相关的其他未归档资料（排除自身）。"""
    safe_limit = max(1, min(int(limit), 12))
    conn = get_connection()
    try:
        target = conn.execute(
            """SELECT d.id, d.title, d.source_name,
                      v.id AS version_id, v.parsed_content
               FROM source_documents d
               JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL
               WHERE d.id = ? AND d.archived_at IS NULL AND v.parse_status = 'ready'""",
            (source_id,),
        ).fetchone()
        if not target:
            return []

        target_title = str(target["title"] or "")
        target_content = str(target["parsed_content"] or "")
        salient_terms = _extract_radar_terms(target_title, target_content, max_terms=14)
        if not salient_terms:
            return []

        others = conn.execute(
            """SELECT d.id AS source_id, d.title, d.source_name, d.updated_at,
                      v.id AS version_id, COALESCE(v.original_filename,
                      (SELECT original_filename FROM source_versions o WHERE o.id = v.original_version_id)) AS original_filename,
                      substr(COALESCE(v.parsed_content, ''), 1, 3600) AS content_slice
               FROM source_documents d
               JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id AND d.deleted_at IS NULL
               WHERE d.id != ?
                 AND d.archived_at IS NULL
                 AND v.parse_status = 'ready'
               ORDER BY d.updated_at DESC, d.id ASC
               LIMIT 400""",
            (source_id,),
        ).fetchall()
    finally:
        conn.close()

    scored: list[dict] = []
    for row in others:
        content_slice = str(row["content_slice"] or "")
        raw_title = str(row["title"] or "").strip()
        source_name = str(row["source_name"] or "").strip()
        haystack_low = f"{raw_title}\n{source_name}\n{content_slice}".casefold()

        shared: list[str] = []
        score = 0.0
        for idx, term in enumerate(salient_terms):
            low_term = term.casefold()
            if low_term in haystack_low:
                shared.append(term)
                term_weight = 1.6 if idx < 4 else 1.0
                if low_term in raw_title.casefold():
                    term_weight += 1.2
                score += term_weight

        if len(shared) < 2 and score < 2.2:
            continue

        h1 = _extract_first_heading(content_slice)
        display_title = (
            h1 if h1 and (not raw_title or _BARE_SLUG_RE.match(raw_title)) else (raw_title or _extract_basename(source_name) or "未命名资料")
        )
        # 截取命中第一个共享词的上下文摘要
        first_term_low = shared[0].casefold()
        pos = content_slice.casefold().find(first_term_low)
        if pos >= 0:
            s_start = max(0, pos - 36)
            s_end = min(len(content_slice), pos + len(shared[0]) + 72)
            snippet = " ".join(content_slice[s_start:s_end].split())
        else:
            snippet = _preview(content_slice, 110)

        scored.append(
            {
                "id": str(row["source_id"]),
                "title": display_title,
                "subtitle": source_name or str(row["original_filename"] or ""),
                "latest_version_id": str(row["version_id"]),
                "shared_terms": shared[:5],
                "score": round(score, 3),
                "snippet": snippet,
                "updated_at": row["updated_at"],
            }
        )

    scored.sort(key=lambda item: (-item["score"], -len(item["shared_terms"]), item["id"]))
    return scored[:safe_limit]
