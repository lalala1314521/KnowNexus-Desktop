"""知识库问答 service：混合 RAG（关键词 LIKE + 向量检索）+ 覆盖率不足时联网兜底。

Web /ask 端点与 ReAct tool_ask_knowledge 共用。
"""

import json
import re
import time
from collections.abc import Callable
from threading import RLock

from app.config import config
from app.logging_config import get_logger
from app.memory.database import get_connection
from app.memory import repository
from app.memory.repos.source_scope_repo import (
    ScopeError,
    ask_scope_fingerprint,
    bind_ask_thread_scope,
    clear_ask_thread_scope,
    create_all_latest_scope,
    explicit_scope_fingerprint,
    validate_source_scope,
    validate_source_version_ids,
)
from app.services import question_evidence, source_index
from app.services.answer_quantities import SOURCE_MARKER
from app.services.answer_verification import verify_answer
from app.services.evidence_context import Sentences
from app.services.model_tier import model_tier
from app.services.token_budget import BudgetExceeded, check_messages, is_truncated, model_budget, stop_reason
from app.services.llm import (
    get_llm,
    invoke_cancellable,
    invoke_safe,
    llm_concurrency,
)

logger = get_logger("services.knowledge")

_QUESTION_NOISE = re.compile(
    r"(什么是|怎么|如何|为什么|吗|呢|请|解释|介绍|有哪些|什么|介绍一下|"
    r"的区别|的用途|的原理|好不好|行不行)",
)

_ASK_SYSTEM = (
    "你是学习脉络智能体的知识问答助手。优先使用「已收录知识」，并与联网搜索结果区分；只有本轮上下文实际提供联网结果时，才能引用它们或表示已经搜索。\n"
    "回答必须帮助用户理解，而不是把问题改写成填空题或只列关键词。围绕用户实际询问作答，先给直接结论，再按需解释条件、证据边界和对象差异。结构与篇幅取决于问题复杂度和可用证据：简单问题简洁回答；证据充分的复杂问题可以分节并充分解释。不要固定章节、要点数量或字数，也不要把回答压成关键词或重复引用。\n"
    "只写回答本题所需且本轮上下文支持的内容。每个具体事实、背景、方法、案例和术语/译词对应都须有上下文依据；不补未询问或材料未支持的内容。清楚区分材料明示事实、推论和未知。推论或假设只能由材料明确给出的关系、条件或数值直接推出，并标明前提；不得用材料外常识包装推论，或从标题、未提及事项和证据缺口猜测方法、因果、时序、人群差异或术语映射。\n"
    "材料未提及或本轮未检索到，只表示当前上下文缺少证据，不能断言事实不存在或整个资料库都没有证据。不得擅自强化原文明示的支持条件，也不得把必要条件或可能支持改写成充分保证。\n"
    "引用只能指向本轮实际进入上下文的来源、固定版本及其支持的片段（仅在上下文提供这些信息时），并与相应主张准确对应；来源不支持的补充不能一并归给它。涉及多个对象或比较时，逐项回答各对象并给出各自依据，再解释材料支持的关系和限制。\n"
    "若本轮没有可用于回答问题的证据，用两三句话指出当前检索缺口后停止，不补背景或泛论；若只能部分回答，先答有依据的部分，再明确其余缺口。目录或列表本身可以支持复述其中标题和明示顺序，但不能据此推断标题之外的正文、流程依赖、编写意图、结果或评价标准。例子或继续学习方向只在用户要求或确有助于理解且有材料直接支持时提供。\n"
)

# 覆盖率低于该字符数时触发联网兜底
_KB_COVERAGE_THRESHOLD = 300
_ASK_CONTEXT_CHARS = 8000
_ASK_SOURCE_CANDIDATES = 24
_ASK_SUBQUERY_RESERVE_CHARS = 720
_ASK_ANSWER_CONTEXT_CHARS = 14000
_ASK_THREAD_LIMIT = 64
_ASK_TURN_LIMIT = 6
_ASK_HISTORY_CHARS = 6000
_ask_threads_lock = RLock()


def _normalize_thread_id(thread_id: str | None) -> str | None:
    if thread_id is None:
        return None
    if (
        not isinstance(thread_id, str)
        or len(thread_id) > 80
        or re.fullmatch(r"[a-zA-Z0-9._:-]+", thread_id) is None
    ):
        raise ScopeError("问答会话标识无效。", code="invalid_thread_id", status=400)
    return thread_id


def _conversation_context_with_count(
    thread_id: str | None, *, max_bytes: int | None = None, meta: dict | None = None,
    fits: Callable[[str], bool] | None = None,
    agent_turns: list | None = None,
) -> tuple[str, int]:
    key = _normalize_thread_id(thread_id)
    if not key:
        return "", 0
    turns: list[dict[str, str]] = []
    with _ask_threads_lock:
        conn = get_connection()
        try:
            row = conn.execute(
                "SELECT turns FROM ask_threads WHERE thread_id = ?", (key,)
            ).fetchone()
            if row:
                try:
                    loaded = json.loads(row["turns"] or "[]")
                except (TypeError, ValueError, json.JSONDecodeError):
                    loaded = []
                if isinstance(loaded, list):
                    turns = [
                        item for item in loaded[-_ASK_TURN_LIMIT:]
                        if isinstance(item, dict)
                        and isinstance(item.get("question"), str)
                        and isinstance(item.get("answer"), str)
                    ]
                if turns:
                    conn.execute(
                        "UPDATE ask_threads SET updated_at = CURRENT_TIMESTAMP WHERE thread_id = ?",
                        (key,),
                    )
                    conn.commit()
        finally:
            conn.close()
    if not turns:
        return "", 0
    sections = [
        f"第 {index} 轮问题：{turn['question']}\n第 {index} 轮回答：{turn['answer']}"
        for index, turn in enumerate(turns, start=1)
    ]
    history = ""
    count = 0
    for turn, section in zip(reversed(turns), reversed(sections)):
        if turn.get("omitted"):
            break
        candidate = section + ("\n\n" + history if history else "")
        if len(candidate) > _ASK_HISTORY_CHARS or (
            max_bytes is not None and len(candidate.encode("utf8")) > max_bytes
        ) or (fits is not None and not fits(candidate)):
            break
        history = candidate
        count += 1
    if meta is not None:
        meta.update(omitted=count < len(turns), last_question=turns[-1]["question"] if count else "")
    if agent_turns is not None and count:
        agent_turns.extend(turns[-count:])
    return history, count


def _conversation_context(thread_id: str | None) -> str:
    text, _count = _conversation_context_with_count(thread_id)
    return text


def _remember_ask_turn(thread_id: str | None, question: str, answer: str, *,
                       pin: tuple[str, str, str] | None = None,
                       agent_refs: dict | None = None,
                       remember: bool = True,
                       check_active: Callable[[], None] | None = None) -> int:
    key = _normalize_thread_id(thread_id)
    if not key:
        return 0
    with _ask_threads_lock:
        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            if pin:
                from app.memory.repos.source_scope_repo import pin_agent_snapshot

                key = pin_agent_snapshot(conn, *pin)
            if not remember:
                if check_active:
                    check_active()
                conn.commit()
                return 0
            row = conn.execute(
                "SELECT turns FROM ask_threads WHERE thread_id = ?", (key,)
            ).fetchone()
            try:
                loaded = json.loads(row["turns"] or "[]") if row else []
            except (TypeError, ValueError, json.JSONDecodeError):
                loaded = []
            turns = loaded if isinstance(loaded, list) else []
            turns = [item for item in turns if isinstance(item, dict)][-_ASK_TURN_LIMIT:]
            # Never save a severed answer as a complete turn or silently skip
            # back to an older subject after an oversized exchange.
            if len(question) + len(answer) + 32 > _ASK_HISTORY_CHARS:
                turns.append({"question": "", "answer": "", "omitted": True})
            else:
                turns.append({"question": question, "answer": answer})
                if agent_refs:
                    turns[-1]["agent"] = agent_refs
            turns = turns[-_ASK_TURN_LIMIT:]
            conn.execute(
                """INSERT INTO ask_threads(thread_id, turns, updated_at)
                   VALUES (?, ?, CURRENT_TIMESTAMP)
                   ON CONFLICT(thread_id) DO UPDATE SET
                     turns = excluded.turns,
                     updated_at = CURRENT_TIMESTAMP""",
                (key, json.dumps(turns, ensure_ascii=False)),
            )
            conn.execute(
                """DELETE FROM ask_threads
                   WHERE rowid IN (
                     SELECT rowid FROM ask_threads
                     WHERE thread_id LIKE 'scoped:%'
                     ORDER BY updated_at DESC, rowid DESC
                     LIMIT -1 OFFSET ?
                   )""",
                (_ASK_THREAD_LIMIT,),
            )
            if check_active:
                check_active()
            conn.commit()
            return len(turns)
        finally:
            conn.close()


def clear_ask_thread(thread_id: str | None) -> bool:
    key = _normalize_thread_id(thread_id)
    if not key:
        return False
    with _ask_threads_lock:
        return clear_ask_thread_scope(key)


def _query_signals(query: str) -> set[str]:
    """Extract lightweight retrieval signals without pretending to score answers.

    Chinese questions do not reliably contain whitespace-delimited words, so
    adjacent three-character signals provide a conservative relevance gate for
    retrieved chunks. The vector ranking remains the fallback when no chunk
    contains any signal.
    """
    signals = set(re.findall(r"[a-z0-9_]{2,}", query.lower()))
    for phrase in re.findall(r"[\u4e00-\u9fff]+", query):
        signals.update(phrase[index:index + 3] for index in range(len(phrase) - 2))
    return signals


_OVERVIEW_QUERY_RE = re.compile(
    r"(提炼核心|核心论点|核心内容|关键结论|总结|概括|综述|大纲|脉络|整体结构|主要内容|"
    r"梳理.{0,12}(概念|重点|要点|框架|内容)|有哪些重点|讲了什么|说了什么|"
    r"overview|summarize|summary|key\s+takeaways|main\s+points)",
    re.IGNORECASE,
)


def _is_overview_question(query: str) -> bool:
    text = (query or "").strip()
    if not text:
        return False
    return bool(_OVERVIEW_QUERY_RE.search(text))


def _query_signal_coverage(query: str, text: str) -> float:
    signals = _query_signals(query)
    if not signals:
        return 0.0
    lowered = (text or "").lower()
    matched = sum(1 for signal in signals if signal in lowered)
    return matched / len(signals)


def _has_query_signal(query: str, text: str) -> bool:
    return _query_signal_coverage(query, text) > 0.0


def _prioritize_cited_sources(answer: str, sources: list[dict]) -> list[dict]:
    """Move chunks explicitly cited via '片段#N' in the answer to the front without dropping sources."""
    if not answer or len(sources) <= 1:
        return sources
    # Never reorder if the answer uses positional [1] / [2] citation markers.
    if SOURCE_MARKER.search(answer):
        return sources
    mentioned_chunks = {
        int(m.group(1))
        for m in re.finditer(r"片段\s*#?\s*(\d+)", answer)
    }
    if not mentioned_chunks:
        return sources
    cited: list[dict] = []
    rest: list[dict] = []
    for src in sources:
        loc = src.get("locator") or {}
        c_idx = loc.get("chunk_index")
        if c_idx is None:
            c_idx = src.get("chunk_index")
        if isinstance(c_idx, int) and ((c_idx + 1) in mentioned_chunks or c_idx in mentioned_chunks):
            cited.append(src)
        else:
            rest.append(src)
    return cited + rest if cited else sources


def knowledge_query(question: str) -> str:
    """去除疑问词噪声，保留可用于检索的关键词。"""
    cleaned = _QUESTION_NOISE.sub(" ", question)
    # Keep token boundaries: removing punctuation and whitespace concatenates
    # unrelated English terms (for example, ``scope-alpha marker-419`` would
    # become ``scopealphamarker419`` and miss the indexed tokens).
    cleaned = re.sub(r"[^\w]+", " ", cleaned, flags=re.UNICODE)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned or question


def retrieval_queries(question: str) -> list[str]:
    """Keep the full question and add conservative sub-question/object queries."""
    base = knowledge_query(question)
    queries = [question.strip() or base]
    segments = [segment.strip() for segment in re.split(r"[。！？!?；;]+", question) if segment.strip()]
    for segment in segments or [base]:
        segment_base = knowledge_query(segment)
        for fragment in re.split(r"(?:和|与|及|以及|并且|分别)", segment_base):
            fragment = re.sub(r"(?:有\s*(?:关系|区别|差异)|关系|区别|差异|原理|用途|作用|是什么|是)$", "", fragment).strip()
            if len(fragment) >= 2 and fragment not in queries:
                queries.append(fragment)
    return queries[:5]


def _resolve_ask_scope(
    *,
    use_database: bool,
    source_version_ids: list[str] | None,
    source_scope_id: str | None,
    scope_fingerprint_hint: str | None,
) -> tuple[list[str] | None, str | None, str]:
    if source_version_ids is not None and source_scope_id is not None:
        raise ScopeError("固定资料范围与显式版本列表不能同时提交。", code="scope_conflict", status=400)
    if source_version_ids is not None:
        validate_source_version_ids(source_version_ids)
        base_fingerprint = (
            explicit_scope_fingerprint(source_version_ids)
            if use_database else "database_disabled"
        )
    elif source_scope_id is not None:
        metadata = validate_source_scope(source_scope_id)
        base_fingerprint = metadata["fingerprint"] if use_database else "database_disabled"
    elif use_database:
        metadata = create_all_latest_scope()
        source_scope_id = metadata["id"]
        base_fingerprint = metadata["fingerprint"]
    else:
        base_fingerprint = "database_disabled"

    resolved_fingerprint = ask_scope_fingerprint(base_fingerprint, use_database=use_database)
    if scope_fingerprint_hint is not None and scope_fingerprint_hint != resolved_fingerprint:
        raise ScopeError(
            "问答范围在启动期间发生变化，请重新提交问题。",
            code="scope_fingerprint_mismatch",
            status=409,
        )
    return source_version_ids, source_scope_id, resolved_fingerprint


def _evidence_window(body: str, budget: int, query: str) -> tuple[int, str]:
    """Return one verbatim slice, preferring complete sentences around a hit."""
    if budget <= 0 or len(body) <= budget:
        return 0, body if budget > 0 else ""
    match = None
    terms = sorted(_query_signals(query), key=lambda term: (-len(term), term))
    if query.strip():
        terms.insert(0, query.strip())
    for term in terms[:32]:
        if len(term) <= budget:
            match = re.search(re.escape(term), body, re.IGNORECASE)
            if match:
                break
    sentences = Sentences.split(body)
    if not sentences.starts:
        return 0, ""
    start, end = match.span() if match else (sentences.starts[0], sentences.starts[0] + 1)
    i = sentences.containing(start, end)
    if i is None or sentences.ends[i] - sentences.starts[i] > budget:
        padding = min(budget // 3, budget - (end - start))
        offset = max(0, min(len(body) - budget, start - padding)) if match else 0
        excerpt = body[offset:offset + budget]
        # A clipped label or isolated punctuation/emoji is not a textual citation.
        return (offset, excerpt) if any(c.isalnum() for c in excerpt) else (0, "")

    # Keep the antecedent of a dependent sentence first, then its limitations.
    left = right = i
    if sentences.linked(i) and sentences.ends[i] - sentences.starts[i - 1] <= budget:
        left -= 1
    while right + 1 < len(sentences.ends) and sentences.ends[right + 1] - sentences.starts[left] <= budget:
        right += 1
    while left and sentences.ends[right] - sentences.starts[left - 1] <= budget:
        left -= 1
    offset = sentences.starts[left]
    excerpt = body[offset:sentences.ends[right]]
    return (offset, excerpt) if any(c.isalnum() for c in excerpt) else (0, "")


def _fit_excerpt(body: str, query: str, fits: Callable[[str], bool]) -> tuple[int, str]:
    """Return a verified contiguous slice. Count the surrounding prompt at each step."""
    if fits(body):
        return 0, body
    left, right = 0, len(body)
    best = (0, "")
    while right - left > 1:
        mid = (left + right) // 2
        offset, excerpt = _evidence_window(body, mid, query)
        if not excerpt or fits(excerpt):
            left = mid
            if excerpt:
                best = offset, excerpt
        else:
            right = mid
    return best


def _fit_source(source: dict, query: str, fits: Callable[[str], bool]) -> dict | None:
    excerpt = source.get("context_excerpt") or ""
    if not excerpt.strip():
        return None
    if fits(excerpt):
        return source
    # Non-contiguous summaries and annotations are indivisible. Never invent
    # a locator by truncating an approximate source to a prefix.
    loc = source.get("locator") or {}
    header, sep, body = excerpt.partition("\n")
    start = loc.get("char_start")
    if not (sep and loc.get("kind") == "source_version_chunk" and loc.get("locator_status") == "exact"
            and isinstance(start, int) and loc.get("char_end") == start + len(body)):
        return None
    offset, part = _fit_excerpt(body, query, lambda s: fits(header + sep + s))
    if not part.strip():
        return None
    start += offset
    item = {**source, "locator": {**loc, "char_start": start, "char_end": start + len(part)},
            "context_excerpt": header + sep + part, "snippet": part[:240]}
    if "text" in item:
        item["text"] = part[:200]
    return item


def _uncovered_spans(start: int, end: int, covered: list[tuple[int, int]]) -> list[tuple[int, int]]:
    """Subtract only ranges actually delivered for this exact source version."""
    uncovered = []
    cursor = start
    for left, right in sorted(covered):
        if left >= end:
            break
        if cursor < left:
            uncovered.append((cursor, left))
        cursor = max(cursor, right)
    if cursor < end:
        uncovered.append((cursor, end))
    return uncovered


def build_knowledge_context_detailed(
    query: str,
    source_version_ids: list[str] | None = None,
    context_budget: int = _ASK_CONTEXT_CHARS,
    source_scope_id: str | None = None,
) -> tuple[str, list[dict], dict]:
    """优先检索版本绑定原文，再以旧脉络、节点、记忆和快照补充。"""
    if source_version_ids is not None and source_scope_id is not None:
        raise ValueError("explicit source versions and a frozen scope token are mutually exclusive")
    if source_version_ids is not None:
        validate_source_version_ids(source_version_ids)
    scope_metadata = validate_source_scope(source_scope_id) if source_scope_id else None
    diagnostics = {
        "retrieval_mode": "lexical",
        "lexical_backend": "unknown",
        "semantic_available": False,
        "query_space_id": None,
        "degraded_reasons": [],
        "candidate_counts": {},
        "scope_versions": (
            int(scope_metadata["version_count"])
            if scope_metadata is not None
            else len(source_version_ids) if source_version_ids is not None else None
        ),
        "indexed_versions": 0,
        "semantic_versions": 0,
        "legacy_diagnostics": {
            "retrieval_mode": "lexical",
            "lexical_backend": "unknown",
            "semantic_available": False,
            "query_space_id": None,
            "scope_versions": (
                int(scope_metadata["version_count"])
                if scope_metadata is not None
                else len(source_version_ids) if source_version_ids is not None else None
            ),
            "indexed_versions": 0,
            "semantic_versions": 0,
            "degraded_reasons": [],
        },
        "legacy_candidate_counts": {},
    }
    if (source_version_ids is not None and not source_version_ids) or context_budget <= 0:
        diagnostics["lexical_backend"] = "not_queried"
        diagnostics["candidate_counts"] = {"source_index": 0, "legacy_chunks": 0, "delivered": 0}
        return "", [], diagnostics
    raw_query = query
    query = knowledge_query(query)
    sources: list[dict] = []
    parts: list[str] = []
    context_chars = 0
    seen_contexts: dict[tuple[object, ...], int] = {}
    delivered_ranges: dict[str, list[tuple[int, int]]] = {}
    exact_graph_bodies: set[tuple[str, str]] = set()

    def source_precision(source: dict) -> int:
        locator = source.get("locator") or {}
        if (
            locator.get("kind") == "source_version_chunk"
            and source.get("source_version_id")
            and locator.get("locator_status") == "exact"
            and locator.get("char_start") is not None
            and locator.get("char_end") is not None
        ):
            return 3
        if locator.get("kind") == "source_version_chunk" and source.get("source_version_id"):
            return 2
        if locator.get("kind") in {"source_version_chunk", "content_chunk"}:
            return 2
        if locator.get("kind") == "graph_node":
            return 1
        return 0

    def add_context(source: dict, text: str, *, per_source_budget: int | None = None) -> None:
        """Add a source only when its excerpt actually enters the context."""
        nonlocal context_chars
        if not text.strip():
            return
        body = text.partition("\n")[2] or text
        locator = source.get("locator") or {}
        graph_id = str(source.get("graph_id") or locator.get("graph_id") or source.get("id") or "")
        source_version_id = str(source.get("source_version_id") or "")
        if (
            source_version_id
            and locator.get("kind") == "source_version_chunk"
            and locator.get("locator_status") == "exact"
            and locator.get("char_start") is not None
            and locator.get("char_end") is not None
        ):
            context_key = (
                "source-version",
                source_version_id,
                int(locator["char_start"]),
                int(locator["char_end"]),
                body,
            )
        elif locator.get("kind") == "graph_node" and (
            source.get("node_id") or locator.get("node_id")
        ):
            context_key = (
                "graph-node",
                graph_id,
                str(source.get("node_id") or locator["node_id"]),
                str(source.get("concept_id") or ""),
                body,
            )
        else:
            context_key = (
                "graph-content",
                graph_id,
                body,
            )
        # A graph, its local summary and an unlinked node may all repeat
        # the exact same chunk. Keep the versioned citation for that graph.
        if (graph_id, body) in exact_graph_bodies and (
            source.get("type") in {"graph", "memory"}
            or (source.get("type") == "node" and not source.get("concept_id")
                and source.get("label") and source["label"] in body)
        ):
            return
        existing_index = seen_contexts.get(context_key)
        if existing_index is not None:
            existing_source = sources[existing_index]
            if source_precision(source) > source_precision(existing_source):
                preferred_source = dict(source)
                existing_excerpt = existing_source["context_excerpt"]
                existing_body = existing_excerpt.partition("\n")[2] or existing_excerpt
                preferred_source["context_excerpt"] = existing_excerpt
                preferred_source["snippet"] = existing_body[:240]
                preferred_locator = dict(preferred_source.get("locator") or {})
                if (
                    preferred_locator.get("kind") == "source_version_chunk"
                    and preferred_locator.get("locator_status") == "exact"
                    and preferred_locator.get("char_start") is not None
                    and preferred_locator.get("char_end") is not None
                ):
                    preferred_locator["char_end"] = min(
                        int(preferred_locator["char_end"]),
                        int(preferred_locator["char_start"]) + len(existing_body),
                    )
                    preferred_source["locator"] = preferred_locator
                sources[existing_index] = preferred_source
            return
        separator = "\n\n" if parts else ""
        available = context_budget - context_chars - len(separator)
        if per_source_budget is not None:
            available = min(available, max(0, per_source_budget))
        if available <= 0:
            return
        header, header_separator, body_text = text.partition("\n")
        body_start = len(header) + len(header_separator)
        source = dict(source)
        locator = dict(source.get("locator") or {})
        exact = (
            source_version_id and locator.get("kind") == "source_version_chunk"
            and locator.get("locator_status") == "exact"
            and locator.get("char_start") is not None and locator.get("char_end") is not None
            and header_separator and source.get("type") in {"source_index_chunk", "chunk"}
        )
        if exact:
            start, end = int(locator["char_start"]), int(locator["char_end"])
            budget = available - body_start
            if budget <= 0 or end - start != len(body_text):
                return
            covered = delivered_ranges.setdefault(source_version_id, [])
            gaps = _uncovered_spans(start, end, covered)
            if not gaps:
                return
            # Multiple gaps can occur when a wide legacy block contains smaller
            # indexed hits. Each citation must still cover one contiguous slice.
            left, right = max(gaps, key=lambda span: (
                _query_signal_coverage(query, body_text[span[0] - start:span[1] - start]),
                span[1] - span[0],
            ))
            segment = body_text[left - start:right - start]
            offset, delivered_body = _evidence_window(segment, budget, query)
            if not delivered_body.strip():
                return
            locator["char_start"] = left + offset
            locator["char_end"] = left + offset + len(delivered_body)
            covered.append((locator["char_start"], locator["char_end"]))
            if source.get("graph_id"):
                exact_graph_bodies.add((graph_id, delivered_body))
            source["locator"] = locator
            if "text" in source:
                source["text"] = delivered_body[:200]
            excerpt = header + header_separator + delivered_body
        else:
            excerpt = text[:available]
            delivered_body = excerpt[body_start:] if header_separator else excerpt
            if not delivered_body.strip():
                return
        parts.append(excerpt)
        # Keep the citation payload tied to the exact text delivered to the
        # model. A longer pre-truncation snippet can otherwise point at text
        # that was never part of the answer context.
        source["context_excerpt"] = excerpt
        source["snippet"] = delivered_body[:240]
        sources.append(source)
        seen_contexts[context_key] = len(sources) - 1
        context_chars += len(separator) + len(excerpt)

    try:
        detailed_search = getattr(source_index, "search_source_index_chunks_detailed", None)
        if detailed_search is None:
            source_index_hits = (
                [] if source_scope_id is not None else source_index.search_source_index_chunks(
                    query, limit=_ASK_SOURCE_CANDIDATES, source_version_ids=source_version_ids
                )
            )
            source_index_diagnostics = {}
            diagnostics["degraded_reasons"].append("source_index_detailed_unavailable")
        else:
            source_result = detailed_search(
                query,
                limit=_ASK_SOURCE_CANDIDATES,
                source_version_ids=source_version_ids,
                source_scope_id=source_scope_id,
            )
            source_index_hits = list(source_result.get("items") or [])
            source_index_diagnostics = dict(source_result.get("diagnostics") or {})
    except ScopeError:
        raise
    except ValueError:
        raise
    except Exception as exc:
        logger.exception("版本原文索引检索失败；继续兼容检索旧脉络和快照")
        source_index_hits = []
        source_index_diagnostics = {}
        diagnostics["degraded_reasons"].append(f"source_index_unavailable:{type(exc).__name__}")

    try:
        from app.memory.repos import chunk_repo

        legacy_detailed_search = getattr(chunk_repo, "search_content_chunks_detailed", None)
        if legacy_detailed_search is None:
            legacy_hits = (
                [] if source_scope_id is not None else repository.search_content_chunks(
                    query, limit=10, source_version_ids=source_version_ids
                )
            )
            legacy_diagnostics = {}
            diagnostics["degraded_reasons"].append("legacy_chunks_detailed_unavailable")
        else:
            legacy_result = legacy_detailed_search(
                query, limit=10, source_version_ids=source_version_ids, source_scope_id=source_scope_id
            )
            legacy_hits = list(legacy_result.get("items") or [])
            legacy_diagnostics = dict(legacy_result.get("diagnostics") or {})
    except ScopeError:
        raise
    except ValueError:
        raise
    except Exception as exc:
        logger.exception("旧脉络分块检索失败；继续保留其他资料证据")
        legacy_hits = []
        legacy_diagnostics = {}
        diagnostics["degraded_reasons"].append(f"legacy_chunks_unavailable:{type(exc).__name__}")

    source_index_hits = list(source_index_hits)
    legacy_hits = list(legacy_hits)
    # For broad overview/summary questions scoped to 1-3 documents, supplement with evenly spaced
    # structural slices (opening + major headings) so long documents aren't represented only by
    # random deep chunks matching generic words like '方法' or '核心'.
    if (
        source_version_ids
        and 1 <= len(source_version_ids) <= 3
        and _is_overview_question(raw_query)
    ):
        sampler = getattr(source_index, "sample_overview_chunks", None)
        if sampler is not None:
            overview_hits = list(sampler(source_version_ids, limit=6) or [])
            if overview_hits:
                seen_ids = {str(item.get("id") or "") for item in overview_hits}
                source_index_hits = overview_hits + [
                    item for item in source_index_hits
                    if str(item.get("id") or "") not in seen_ids
                ]
    diagnostics["candidate_counts"]["source_index"] = len(source_index_hits)
    diagnostics["candidate_counts"]["legacy_chunks"] = len(legacy_hits)
    diagnostics["degraded_reasons"].extend(source_index_diagnostics.get("degraded_reasons") or [])
    diagnostics["degraded_reasons"].extend(legacy_diagnostics.get("degraded_reasons") or [])
    for key in ("retrieval_mode", "lexical_backend", "semantic_available", "query_space_id",
                "scope_versions", "indexed_versions", "semantic_versions"):
        if source_index_diagnostics.get(key) is not None:
            diagnostics[key] = source_index_diagnostics[key]
    diagnostics["legacy_diagnostics"] = {
        key: legacy_diagnostics.get(key)
        for key in (
            "retrieval_mode", "lexical_backend", "semantic_available", "query_space_id",
            "scope_versions", "indexed_versions", "semantic_versions", "degraded_reasons",
        )
    }
    diagnostics["legacy_candidate_counts"] = dict(legacy_diagnostics.get("candidate_counts") or {})
    diagnostics["legacy_coverage"] = {
        key: legacy_diagnostics.get(key)
        for key in ("scope_versions", "indexed_versions", "semantic_versions")
    }
    diagnostics["semantic_available"] = bool(
        diagnostics["semantic_available"] or legacy_diagnostics.get("semantic_available")
    )
    if diagnostics["lexical_backend"] in (None, "unknown"):
        diagnostics["lexical_backend"] = (
            source_index_diagnostics.get("lexical_backend")
            or legacy_diagnostics.get("lexical_backend")
            or "unknown"
        )
    if diagnostics["semantic_available"]:
        diagnostics["retrieval_mode"] = "hybrid"
    elif source_index_diagnostics.get("retrieval_mode"):
        diagnostics["retrieval_mode"] = source_index_diagnostics["retrieval_mode"]
    elif legacy_diagnostics.get("retrieval_mode"):
        diagnostics["retrieval_mode"] = legacy_diagnostics["retrieval_mode"]

    def candidate_key(item: dict) -> tuple:
        version_id = str(item.get("source_version_id") or "")
        # Legacy graph snapshots use version-global snapshot offsets; their
        # char_start/end values may be graph-local and must not replace them.
        start = item.get("snapshot_start")
        end = item.get("snapshot_end")
        if start is None:
            start = item.get("char_start")
        if end is None:
            end = item.get("char_end")
        body = str(item.get("text") or "")
        if version_id:
            if item.get("locator_status") == "exact" and start is not None and end is not None:
                return ("version", version_id, start, end, body)
            return ("unverified-version-content", version_id, item.get("id"), body)
        return ("graph", str(item.get("graph_id") or ""), item.get("chunk_index"), body)

    exact_indexed_versions: set[str] = {
        str(item.get("source_version_id") or "")
        for item in source_index_hits
        if item.get("source_version_id") and item.get("locator_status") == "exact"
    }
    if (
        source_version_ids
        and diagnostics.get("indexed_versions")
        and int(diagnostics["indexed_versions"]) >= len(source_version_ids)
    ):
        exact_indexed_versions.update(str(v) for v in source_version_ids if v)

    merged: dict[tuple, dict] = {}
    for kind, hits in (("source_index", source_index_hits), ("legacy", legacy_hits)):
        for rank, item in enumerate(hits, start=1):
            # Skip unverified legacy content_chunks for versions already covered by exact
            # source_index_chunks so mid-word legacy splits never pollute citations.
            if (
                kind == "legacy"
                and item.get("locator_status") != "exact"
                and str(item.get("source_version_id") or "") in exact_indexed_versions
            ):
                continue
            key = candidate_key(item)
            contribution = 1.0 / (60 + rank)
            coverage_ratio = _query_signal_coverage(query, str(item.get("text") or ""))
            signal_bonus = (0.002 + 0.008 * coverage_ratio) if coverage_ratio > 0 else 0.0
            exact_bonus = 0.003 if item.get("locator_status") == "exact" else 0.0
            overview_bonus = 0.006 if item.get("overview_sampled") else 0.0
            total_delta = contribution + signal_bonus + exact_bonus + overview_bonus
            current = merged.get(key)
            if current is None:
                merged[key] = {"kind": kind, "item": item, "score": total_delta}
            else:
                current["score"] += total_delta
                if kind == "source_index":
                    current["kind"] = kind
                    current["item"] = item
    fused_candidates = sorted(merged.values(), key=lambda entry: entry["score"], reverse=True)

    # High-weight personal highlights & annotations within the active scope enter context first
    annotation_hits: list[dict] = []
    try:
        annotation_hits = repository.search_source_annotations(
            query,
            limit=3,
            source_version_ids=source_version_ids,
            source_scope_id=source_scope_id,
        )
    except Exception as exc:
        logger.warning("检索个人批注失败，已忽略: %s", exc)
        annotation_hits = []
    diagnostics["candidate_counts"]["annotations"] = len(annotation_hits)
    ann_budget = min(1400, max(320, context_budget // 4))
    ann_used = 0
    for ann in annotation_hits:
        if ann_used >= ann_budget:
            break
        title = re.sub(
            r"\s+", " ", str(ann.get("title") or ann.get("source_name") or "原始资料")
        ).strip() or "原始资料"
        version_number = ann.get("version_number")
        version_label = f" v{version_number}" if version_number is not None else ""
        quote_body = str(ann.get("quote") or "").strip()
        note_body = str(ann.get("note") or "").strip()
        lines = [f"[个人划线与批注 · {title}{version_label}]", f"原文摘录：{quote_body}"]
        if note_body:
            lines.append(f"个人批注：{note_body}")
        excerpt_text = "\n".join(lines)
        has_offsets = ann.get("char_start") is not None and ann.get("char_end") is not None
        ann_source = {
            "type": "source_annotation",
            "id": ann.get("id"),
            "source_id": ann.get("source_id"),
            "source_version_id": ann.get("source_version_id"),
            "version_number": version_number,
            "title": f"{title}（个人批注）",
            "source_name": ann.get("source_name") or title,
            "snippet": (f"{note_body} — {quote_body}" if note_body else quote_body)[:240],
            "locator": (
                {
                    "kind": "source_version_chunk",
                    "locator_status": "exact",
                    "char_start": ann.get("char_start"),
                    "char_end": ann.get("char_end"),
                }
                if has_offsets
                else {
                    "kind": "source_annotation",
                    "annotation_id": ann.get("id"),
                }
            ),
        }
        before = context_chars
        add_context(ann_source, excerpt_text, per_source_budget=ann_budget - ann_used)
        ann_used += max(0, context_chars - before)

    from app.services.retrieval_context import EvidenceExpansion
    expansion = EvidenceExpansion()
    for candidate in fused_candidates:
        chunk = candidate["item"]
        raw_chunk = str(chunk.get("text") or "")
        if not raw_chunk.strip():
            continue
        if candidate["kind"] == "source_index":
            title = re.sub(
                r"\s+", " ", str(chunk.get("title") or chunk.get("source_name") or "原始资料")
            ).strip() or "原始资料"
            version_number = chunk.get("version_number")
            exact_raw_locator = (
                chunk.get("locator_status") == "exact"
                and chunk.get("source_id")
                and chunk.get("source_version_id")
                and chunk.get("char_start") is not None
                and chunk.get("char_end") is not None
            )
            if exact_raw_locator:
                source = {
                    "type": "source_index_chunk",
                    "id": chunk.get("id"),
                    "source_id": chunk.get("source_id"),
                    "source_version_id": chunk.get("source_version_id"),
                    "generation_id": chunk.get("generation_id"),
                    "version_number": version_number,
                    "title": title,
                    "source_name": chunk.get("source_name") or title,
                    "snippet": raw_chunk[:240],
                    "locator": {
                        "kind": "source_version_chunk",
                        "chunk_id": chunk.get("id"),
                        "generation_id": chunk.get("generation_id"),
                        "chunk_index": chunk.get("chunk_index"),
                        "locator_status": "exact",
                        "char_start": chunk.get("char_start"),
                        "char_end": chunk.get("char_end"),
                    },
                }
                version_label = f" v{version_number}" if version_number is not None else ""
                excerpt = (
                    f"[原文 · {title}{version_label} 片段{(chunk.get('chunk_index') or 0) + 1}]\n"
                    f"{raw_chunk}"
                )
            else:
                source = {
                    "type": "chunk",
                    "id": chunk.get("id"),
                    "title": title,
                    "snippet": raw_chunk[:240],
                    "locator": {
                        "kind": "content_chunk",
                        "chunk_index": chunk.get("chunk_index"),
                        "locator_status": chunk.get("locator_status") or "unverified",
                    },
                }
                excerpt = f"[资料索引片段 · {title}（原文位置未核验）]\n{raw_chunk}"
        else:
            title = chunk.get("graph_title") or chunk.get("title") or chunk.get("graph_id") or "原始资料"
            source = {
                "type": "chunk",
                "id": chunk.get("id"),
                "graph_id": chunk.get("graph_id") or "",
                "source_name": chunk.get("graph_title") or title,
                "graph_title": chunk.get("graph_title") or "",
                "chunk_index": chunk.get("chunk_index"),
                "text": raw_chunk[:200],
                "title": title,
                "snippet": raw_chunk[:240],
                "locator": {
                    "kind": "content_chunk",
                    "chunk_index": chunk.get("chunk_index"),
                    "locator_status": chunk.get("locator_status") or "unverified",
                },
            }
            if (
                chunk.get("locator_status") == "exact"
                and chunk.get("source_id") and chunk.get("source_version_id")
                and chunk.get("snapshot_start") is not None
                and chunk.get("snapshot_end") is not None
            ):
                source.update({
                    "source_id": chunk["source_id"],
                    "source_version_id": chunk["source_version_id"],
                    "version_number": chunk.get("version_number"),
                })
                source["locator"].update({
                    "kind": "source_version_chunk",
                    "chunk_id": chunk.get("id"),
                    "generation_id": chunk.get("generation_id"),
                    "locator_status": "exact",
                    "char_start": chunk.get("snapshot_start"),
                    "char_end": chunk.get("snapshot_end"),
                })
            excerpt = f"[原文分块 · {title} #{chunk.get('chunk_index')}]\n{raw_chunk}"
        before = len(sources)
        add_context(source, excerpt, per_source_budget=1600)
        if (len(sources) == before or candidate["kind"] != "source_index" or not exact_raw_locator
                or sources[-1]["context_excerpt"] != excerpt):
            continue
        # Context is not part of the indexed body. Give it separate exact
        # coordinates and only cite complete passages actually sent.
        remaining = min(640, 1600-len(excerpt))
        for ref in expansion.refs(source["source_version_id"], chunk["char_start"], raw_chunk):
            a, b = ref["start"], ref["end"]
            header = f"[结构上下文 · {title}{version_label}]\n"
            extra = header + ref["quote"]
            if len(extra) > min(remaining, context_budget-context_chars-2):
                continue
            if any(left < b and right > a for left, right in delivered_ranges.get(source["source_version_id"], ())):
                continue
            part = {**source, "type": "chunk", "id": f"{source['source_version_id']}:{a}:{b}",
                    "locator": dict(kind="source_version_chunk", locator_status="exact", char_start=a, char_end=b)}
            add_context(part, extra, per_source_budget=len(extra))
            remaining -= len(extra)

    graph_hits = repository.search_graphs(
        query, limit=5, source_version_ids=source_version_ids, source_scope_id=source_scope_id
    )
    diagnostics["candidate_counts"]["graphs"] = len(graph_hits)
    for graph in graph_hits:
        raw = (graph.get("raw_content") or "")[:600]
        add_context(
            {
                "type": "graph",
                "id": graph["id"],
                "graph_id": graph["id"],
                "source_id": graph.get("source_id"),
                "source_version_id": graph.get("source_version_id"),
                "title": graph["title"],
                "snippet": raw[:240],
                "locator": {"kind": "graph", "graph_id": graph["id"]},
            },
            f"[脉络 {graph['title']}]\n{raw}",
        )
    node_hits = repository.search_nodes(
        query, limit=10, source_version_ids=source_version_ids, source_scope_id=source_scope_id
    )
    diagnostics["candidate_counts"]["nodes"] = len(node_hits)
    for node in node_hits:
        source = {
            "type": "node",
            "id": node["id"],
            "node_id": node["id"],
            "concept_id": node.get("concept_id"),
            "graph_id": node["graph_id"],
            "source_id": node.get("source_id"),
            "source_version_id": node.get("source_version_id"),
            "graph_title": node.get("graph_title") or "",
            "title": node.get("graph_title") or node["label"],
            "label": node["label"],
            "source_name": node.get("graph_title") or "知识脉络",
            "snippet": (node.get("note") or "")[:240],
            "locator": {"kind": "graph_node", "graph_id": node["graph_id"], "node_id": node["id"]},
        }
        identity = f"节点 ID：{node['id']}"
        if node.get("concept_id"):
            identity += f" · 概念 ID：{node['concept_id']}"
        add_context(
            source,
            f"[节点 {node['label']} · {identity}]\n{(node.get('note') or '')[:400]}",
        )
    memory_hits = repository.search_memories(
        query, limit=5, source_version_ids=source_version_ids, source_scope_id=source_scope_id
    )
    diagnostics["candidate_counts"]["memories"] = len(memory_hits)
    for memory in memory_hits:
        source = {
            "type": "memory",
            "id": memory["id"],
            "graph_id": memory.get("graph_id"),
            "summary": memory["summary"],
            "locator": {"kind": "memory", "memory_id": memory["id"]},
        }
        add_context(source, f"[记忆摘要]\n{memory['summary']}")

    diagnostics["candidate_counts"]["delivered"] = len(sources)
    diagnostics["degraded_reasons"] = list(dict.fromkeys(diagnostics["degraded_reasons"]))
    return "\n\n".join(parts), sources, diagnostics


def build_knowledge_context(
    query: str,
    source_version_ids: list[str] | None = None,
    context_budget: int = _ASK_CONTEXT_CHARS,
    source_scope_id: str | None = None,
) -> tuple[str, list[dict]]:
    """Compatibility wrapper preserving the historical two-value return shape."""
    context, sources, _diagnostics = build_knowledge_context_detailed(
        query,
        source_version_ids=source_version_ids,
        context_budget=context_budget,
        source_scope_id=source_scope_id,
    )
    return context, sources


def _web_retrieval(query: str, fetch_top: int = 1) -> tuple[list[str], list[dict]]:
    """联网检索（优先 Tavily，自动回退免 Key 公开搜索），并尽力抓取前几条来源的正文。"""
    from app.tools.web_search import is_web_search_error, search_web

    results = search_web(query)
    if not results or is_web_search_error(results):
        return [], []
    parts: list[str] = []
    sources: list[dict] = []
    ranked_results = results[: config.TAVILY_MAX_RESULTS]
    for r in ranked_results:
        source = {
            "type": "web",
            "title": r.get("title", ""),
            "url": r.get("url", ""),
            "locator": {"kind": "web", "url": r.get("url", "")},
        }
        snippet = (r.get("content") or "")[:300]
        if snippet.strip():
            part = f"[联网 · {r.get('title', '')}]({r.get('url', '')})\n{snippet}"
            parts.append(part)
            source["context_excerpt"] = part
            source["snippet"] = snippet
            sources.append(source)

    # 尽力抓取前几条页面正文补充细节；附加在摘要之后，避免正文截断时把所有摘要挤出预算。
    fetched = 0
    for r in ranked_results:
        if fetched >= fetch_top:
            break
        url = r.get("url", "")
        if not url:
            continue
        try:
            from app.tools.web_fetcher import fetch_url
            page = fetch_url(url)
        except Exception as exc:
            logger.warning("联网抓取失败 %s: %s", url, exc)
            continue
        if page.get("error") or not page.get("content"):
            continue
        text = page["content"][:3200]
        title = page.get("title") or r.get("title", "")
        part = f"[网页正文 · {title}]({url})\n{text}"
        parts.append(part)
        # Summary and body can have intervening hits. Each citation must
        # point to one contiguous piece of the delivered prompt.
        sources.append({
            "type": "web",
            "title": title,
            "url": url,
            "locator": {"kind": "web", "url": url},
            "context_excerpt": part,
            "snippet": text[:240],
        })
        fetched += 1
    return parts, sources


_EFFORT_LABELS = {
    "off": "关闭思考",
    "low": "轻度思考",
    "medium": "标准思考",
    "high": "深度思考",
}


def _effort_retrieval_profile(reasoning_effort: str | None) -> tuple[int, int]:
    """根据思考强度微调检索上下文预算与子查询上限。"""
    key = (reasoning_effort or "").strip().lower()
    if key == "off":
        return 6000, 3
    if key == "low":
        return 7200, 4
    if key == "high":
        return 12000, 6
    return _ASK_CONTEXT_CHARS, 5


def _format_source_trace_label(source: dict) -> str:
    title = str(
        source.get("title") or source.get("label") or source.get("summary") or source.get("id") or "资料"
    ).strip()
    locator = source.get("locator") or {}
    kind = locator.get("kind")
    if kind in ("source_version_chunk", "content_chunk") and locator.get("chunk_index") is not None:
        return f"{title} · 片段 {int(locator['chunk_index']) + 1}"
    if kind == "graph_node":
        return f"概念 · {source.get('label') or title}"
    if kind == "graph":
        return f"脉络 · {title}"
    if kind == "memory":
        return f"记忆 · {title[:32]}"
    if kind == "web":
        return title or str(source.get("url") or "网页")
    return title


def _dedupe_labels(items: list[str], limit: int = 8) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for raw in items:
        clean = " ".join(str(raw or "").split())[:64]
        if not clean or clean in seen:
            continue
        seen.add(clean)
        out.append(clean)
        if len(out) >= limit:
            break
    return out


def _active_model_descriptor() -> tuple[str, str]:
    try:
        from app.services.model_profiles import active_model_configuration

        provider, selected_model, _key, _url = active_model_configuration()
        return str(provider or "unknown"), str(selected_model or "local")
    except Exception:
        return "local", "offline-fallback"


def _focused_evidence(passage: dict, question: str, budget: int, *,
                      fits: Callable[[str], bool] | None = None) -> tuple[str, list[dict]]:
    """Rank bounded slices within a verified reader range, never the whole document."""
    from app.services.chunking import chunk_content

    text = passage["text"]
    header = "[聚焦原文]\n"
    if len(text) + len(header) <= budget and (fits is None or fits(header + text)):
        windows = [{"char_start": 0, "text": text}]
    else:
        windows = chunk_content(text, max_chars=1200, overlap_ratio=0)
        if len(windows) > 1 and _is_overview_question(question):
            windows = [windows[0], windows[-1], *windows[1:-1]]
        else:
            windows.sort(key=lambda w: _query_signal_coverage(question, w["text"]), reverse=True)

    used = 0
    sources = []
    for window in windows:
        body = window["text"]
        remaining = budget - used - len(header) - (2 if sources else 0)
        if remaining <= 0:
            break
        offset, excerpt = _evidence_window(body, remaining, question)
        if fits is not None:
            prefix = "".join(item["context_excerpt"] + "\n\n" for item in sources) + header
            extra, excerpt = _fit_excerpt(excerpt, question, lambda part: fits(prefix + part))
            offset += extra
        if not excerpt.strip():
            continue
        start = passage["char_start"] + window["char_start"] + offset
        end = start + len(excerpt)
        sources.append({
            "type": "chunk",
            "id": f"focus-{passage['source_version_id']}-{start}-{end}",
            "source_id": passage["source_id"], "source_version_id": passage["source_version_id"],
            "version_number": passage["version_number"], "title": passage["title"],
            "locator": {
                "kind": "source_version_chunk", "locator_status": "exact",
                "char_start": start, "char_end": end,
            },
            "context_excerpt": header + excerpt, "snippet": excerpt[:240],
        })
        used += len(header) + len(excerpt) + (2 if len(sources) > 1 else 0)
    return "\n\n".join(item["context_excerpt"] for item in sources), sources


def _ask_user_message(question: str, context: str, conversation: str) -> str:
    history = f"## 对话上下文（仅用于承接，不作为证据）\n{conversation}\n\n" if conversation else ""
    return (
        f"{history}## 用户问题\n{question}\n\n## 检索结果\n{context or '（未检索到相关内容）'}\n\n"
        "请直接回答用户问题。历史只用来确定追问对象。逐项回答所问的每个对象，保留原句的条件和否定，"
        "不要把相关性说成因果。记录冲突且没有裁决依据时，先说无法确定，再列出各条记录。"
        "若材料没有提供所问信息，只说明缺少什么，禁止猜测或复述无关数据。"
    )


class _GroundedMeta(dict):
    """Keep the actual synthesis model private and out of serializable usage metadata."""
    verifier: object | None = None


def _review_turn(llm, system: str, payload: str, check_active: Callable[[], None] | None) -> str:
    from langchain_core.messages import HumanMessage, SystemMessage

    messages = [SystemMessage(content=system), HumanMessage(content=payload)]
    check_messages(llm, messages)
    response = (
        invoke_safe(llm, messages, context="ask.verify")
        if check_active is None
        else invoke_cancellable(llm, messages, check_active=check_active, context="ask.verify")
    )
    # Keep complete JSON lines even if the provider stopped during a later paragraph.
    return split_think_blocks(response if isinstance(response, str) else _chunk_text(response))[0]


def answer_question(
    question: str,
    use_database: bool = True,
    web_fallback: bool = True,
    on_event=None,
    thread_id: str | None = None,
    source_version_ids: list[str] | None = None,
    check_active: Callable[[], None] | None = None,
    *,
    source_scope_id: str | None = None,
    scope_fingerprint: str | None = None,
    on_token: Callable[[str], None] | None = None,
    reasoning_effort: str | None = None,
    on_reasoning: Callable[[str], None] | None = None,
    on_context: Callable[[dict], None] | None = None,
    force_web_search: bool = False,
    focus: dict | None = None,
) -> dict:
    """混合 RAG 问答：知识库检索 → 覆盖率不足时联网兜底 → LLM 综合回答。

    on_event：可选回调，接收 {"type","text","detail","tokens",...} 轨迹事件，
    供前端实时展示 Agent 工具链与思考链（与图谱生成轨迹同构）。

    Returns:
        {"answer": str, "sources": list[dict], "has_sources": bool,
         "web_fallback_used": bool, "coverage": int, "reasoning": str,
         "reasoning_effort": str | None, "context_usage": dict}
    """
    def emit(event: dict) -> None:
        if on_event:
            on_event(event)

    def checkpoint() -> None:
        if check_active is not None:
            check_active()

    checkpoint()
    effective_effort = (
        reasoning_effort.strip().lower()
        if isinstance(reasoning_effort, str) and reasoning_effort.strip().lower() in _EFFORT_LABELS
        else None
    )
    effort_label = _EFFORT_LABELS.get(effective_effort or "", "默认")
    context_budget_limit, max_subqueries = _effort_retrieval_profile(effective_effort)

    source_version_ids, source_scope_id, resolved_scope_fingerprint = _resolve_ask_scope(
        use_database=use_database,
        source_version_ids=source_version_ids,
        source_scope_id=source_scope_id,
        scope_fingerprint_hint=scope_fingerprint,
    )
    passage = None
    if focus is not None:
        if not use_database:
            raise ScopeError("聚焦原文需要启用资料检索。", status=400)
        from app.memory.repos.source_repo import read_focused_passage

        passage = read_focused_passage(focus, source_version_ids, source_scope_id)
    thread_key = _normalize_thread_id(thread_id)
    history_key = (
        bind_ask_thread_scope(thread_key, resolved_scope_fingerprint)
        if thread_key is not None
        else None
    )
    # Prior turns can contain claims from outside the requested passage.
    if passage is not None:
        history_key = None
    active_provider, active_model = _active_model_descriptor()
    budget = model_budget(provider=active_provider, model=active_model, reasoning_effort=effective_effort)

    def prompt_cost(context: str, history: str) -> int:
        return budget.cost(_ASK_SYSTEM, _ask_user_message(question, context, history))

    # The question is mandatory. Take complete recent turns, reserving at
    # least two thirds of the remaining input for evidence when retrieving.
    base_cost = prompt_cost("", "")
    share = 3 if use_database or web_fallback or force_web_search else 1
    history_limit = base_cost + max(0, budget.input_limit - base_cost) // share

    def history_fits(text: str) -> bool:
        return prompt_cost("", text) <= history_limit

    history_meta = {}
    conversation, history_turns = _conversation_context_with_count(
        history_key, fits=history_fits, meta=history_meta,
    )
    history_omitted = bool(history_meta.get("omitted"))
    if conversation and not history_fits(conversation):
        history_omitted = True
        conversation, history_turns = "", 0
    answer_limit = _ASK_ANSWER_CONTEXT_CHARS
    context_budget_limit = min(context_budget_limit, answer_limit)
    available = max(0, budget.input_limit - prompt_cost("", conversation))

    def context_fits(text: str, reserve: int = 0) -> bool:
        return len(text) <= answer_limit and prompt_cost(text, conversation) + reserve <= budget.input_limit

    sources: list[dict] = []
    parts: list[str] = []
    kb_context = ""
    retrieval_diagnostics = {
        "retrieval_mode": "lexical",
        "lexical_backend": "not_queried" if not use_database else "unknown",
        "semantic_available": False,
        "query_space_id": None,
        "degraded_reasons": ["database_disabled"] if not use_database else [],
        "candidate_counts": {},
        "scope_versions": 0 if not use_database else None,
        "indexed_versions": 0,
        "semantic_versions": 0,
        "legacy_diagnostics": {
            "retrieval_mode": "lexical",
            "lexical_backend": "not_queried" if not use_database else "unknown",
            "semantic_available": False,
            "query_space_id": None,
            "degraded_reasons": [],
        },
        "legacy_coverage": {"scope_versions": 0 if not use_database else None,
                            "indexed_versions": 0, "semantic_versions": 0},
        "legacy_candidate_counts": {},
    }
    if base_cost > budget.input_limit:
        # A question that cannot fit should neither trigger a search nor
        # create a misleading "no evidence" turn in the conversation.
        answer = (f"问题与固定提示超出模型输入预算（估算 {base_cost}，可用 {budget.input_limit} Token）。"
                  "本轮未检索或调用模型，请缩短问题或调整模型窗口。")
        usage = {
            "model": active_model, "provider": active_provider, "reasoning_effort": effective_effort or "medium",
            "context_window": budget.window, "token_budget": {**budget.report(), "history_omitted": history_omitted},
            "prompt_tokens": 0, "completion_tokens": 0, "reasoning_tokens": 0, "total_tokens": 0,
            "usage_ratio": 0.0, "estimated": False, "evidence_gate": "input_budget",
            "breakdown": {"system_tokens": budget.text_cost(_ASK_SYSTEM), "question_tokens": budget.text_cost(question),
                          "history_tokens": 0, "history_turns": 0, "evidence_tokens": 0, "retrieved_sources": 0,
                          "context_chars": 0},
        }
        checkpoint()
        if on_context is not None:
            on_context(dict(usage))
        if on_token is not None:
            on_token(answer)
        retrieval_diagnostics.update(retrieval_mode="not_queried", lexical_backend="not_queried",
                                     degraded_reasons=["input_budget"])
        return {
            "question": question, "answer": answer, "finish_reason": None, "partial": False,
            "reasoning": "", "reasoning_effort": effective_effort or "medium", "context_usage": usage,
            "sources": [], "has_sources": False, "web_fallback_used": False, "coverage": 0,
            "thread_id": thread_key, "turn_count": history_turns, "retrieval_queries": [],
            "source_version_ids": source_version_ids, "source_scope_id": source_scope_id,
            "retrieval_diagnostics": retrieval_diagnostics,
        }
    planned_queries = (
        retrieval_queries(question)[:max_subqueries] if use_database and passage is None else [question]
    )
    previous = history_meta.get("last_question", "").strip()
    if (use_database and passage is None and conversation and 0 < len(previous) <= 256
            and re.match(r"^(?:那(?:么)?|请问|所以)?[，,\s]*(?:前者|后者|上述|它|该|这一|这些|其中|"
                         r"the former\b|the latter\b|what about\b|how about\b)", question.strip(), re.I)):
        # Only the user's previous question supplies local search terms. The
        # original question remains unchanged for the model and any web search.
        planned_queries[0] = f"{question} {previous}"
    while len(planned_queries) > 1 and context_budget_limit < len(planned_queries) * (_ASK_SUBQUERY_RESERVE_CHARS + 64):
        planned_queries.pop()
    plan_parts = [f"思考强度：{effort_label}"]
    if use_database:
        plan_parts.append(f"拆解 {len(planned_queries)} 个检索子句")
    if history_turns > 0:
        plan_parts.append(f"承接 {history_turns} 轮历史上下文")
    if web_fallback:
        plan_parts.append("允许联网补充")
    emit({
        "type": "plan",
        "tool_name": "plan_retrieval",
        "text": "规划检索策略与上下文范围",
        "detail": " · ".join(plan_parts),
        "tool_args": {
            "queries": planned_queries,
            "reasoning_effort": effective_effort or "default",
            "history_turns": history_turns,
            "web_fallback": bool(web_fallback),
        },
        "tokens": 0,
    })

    kb_started = time.perf_counter()
    if passage is not None:
        kb_context, sources = _focused_evidence(
            passage, question, context_budget_limit,
            fits=lambda text: context_fits("## 聚焦范围内的部分原文\n" + text),
        )
        retrieval_diagnostics.update({
            "lexical_backend": "focused_passage", "scope_versions": 1,
            "candidate_counts": {"delivered": len(sources)},
        })
        sampled = sum(len(s["context_excerpt"].partition("\n")[2]) for s in sources) < len(passage["text"])
        if sampled:
            retrieval_diagnostics["degraded_reasons"].append("focus_sampled")
        scope_label = "聚焦范围内的部分原文" if sampled else "聚焦原文"
        if kb_context:
            parts.append(f"## {scope_label}\n{kb_context}")
    elif use_database:
        context_blocks: list[str] = []
        seen_evidence: set[tuple] = set()
        context_chars = 0
        queries = planned_queries
        for index, query in enumerate(queries):
            section_heading = "" if index == 0 else f"## 子问题检索：{query}\n"
            separator = "\n\n" if context_blocks else ""
            pending_reserve = sum(
                _ASK_SUBQUERY_RESERVE_CHARS + 2 + len(f"## 子问题检索：{pending_query}\n")
                for pending_query in queries[index + 1:]
            )
            # Preserve a small evidence lane for each object/sub-question so a
            # broad top-level hit cannot consume the whole context allowance.
            context_budget = (
                context_budget_limit
                - context_chars
                - len(separator)
                - len(section_heading)
                - pending_reserve
            )
            if context_budget <= 0:
                break
            checkpoint()
            _context, kb_sources, query_diagnostics = build_knowledge_context_detailed(
                query,
                source_version_ids=source_version_ids,
                source_scope_id=source_scope_id,
                context_budget=context_budget,
            )
            checkpoint()
            if query_diagnostics.get("semantic_available"):
                retrieval_diagnostics["semantic_available"] = True
                retrieval_diagnostics["retrieval_mode"] = "hybrid"
            elif query_diagnostics.get("retrieval_mode"):
                retrieval_diagnostics["retrieval_mode"] = query_diagnostics["retrieval_mode"]
            if retrieval_diagnostics["lexical_backend"] in {"unknown", "not_queried"}:
                retrieval_diagnostics["lexical_backend"] = query_diagnostics.get("lexical_backend") or "unknown"
            if retrieval_diagnostics["query_space_id"] is None:
                retrieval_diagnostics["query_space_id"] = query_diagnostics.get("query_space_id")
            for count_key in ("scope_versions", "indexed_versions", "semantic_versions"):
                if query_diagnostics.get(count_key) is not None:
                    retrieval_diagnostics[count_key] = max(
                        int(retrieval_diagnostics.get(count_key) or 0),
                        int(query_diagnostics[count_key]),
                    )
            retrieval_diagnostics["degraded_reasons"].extend(
                query_diagnostics.get("degraded_reasons") or []
            )
            query_legacy = query_diagnostics.get("legacy_diagnostics") or {}
            current_legacy = retrieval_diagnostics["legacy_diagnostics"]
            current_legacy["semantic_available"] = bool(
                current_legacy.get("semantic_available") or query_legacy.get("semantic_available")
            )
            if query_legacy.get("retrieval_mode"):
                current_legacy["retrieval_mode"] = query_legacy["retrieval_mode"]
            if current_legacy.get("lexical_backend") in {"unknown", "not_queried"}:
                current_legacy["lexical_backend"] = query_legacy.get("lexical_backend") or "unknown"
            if current_legacy.get("query_space_id") is None:
                current_legacy["query_space_id"] = query_legacy.get("query_space_id")
            current_legacy["degraded_reasons"].extend(query_legacy.get("degraded_reasons") or [])
            for count_key in ("scope_versions", "indexed_versions", "semantic_versions"):
                legacy_count = (query_diagnostics.get("legacy_coverage") or {}).get(count_key)
                if legacy_count is not None:
                    retrieval_diagnostics["legacy_coverage"][count_key] = max(
                        int(retrieval_diagnostics["legacy_coverage"].get(count_key) or 0),
                        int(legacy_count),
                    )
            for count_key, count_value in (query_diagnostics.get("legacy_candidate_counts") or {}).items():
                retrieval_diagnostics["legacy_candidate_counts"][count_key] = (
                    int(retrieval_diagnostics["legacy_candidate_counts"].get(count_key) or 0)
                    + int(count_value or 0)
                )
            for count_key, count_value in (query_diagnostics.get("candidate_counts") or {}).items():
                retrieval_diagnostics["candidate_counts"][count_key] = (
                    int(retrieval_diagnostics["candidate_counts"].get(count_key) or 0)
                    + int(count_value or 0)
                )
            query_contexts: list[str] = []
            # Reserve a share for later subjects in tokens as well as characters.
            reserve = min(pending_reserve, available * (len(queries) - index - 1) // len(queries))
            before = "## 已收录知识\n" + "\n\n".join(context_blocks) + separator + section_heading
            for hit in kb_sources:
                prefix = before + "".join(item + "\n\n" for item in query_contexts)
                source = _fit_source(hit, query, lambda item: context_fits(prefix + item, reserve))
                if source is None:
                    continue
                excerpt = source["context_excerpt"]
                locator = source.get("locator") or {}
                version_id = str(source.get("source_version_id") or "")
                delivered_body = excerpt.partition("\n")[2] or excerpt
                if (
                    locator.get("kind") == "source_version_chunk"
                    and locator.get("locator_status") == "exact"
                    and version_id
                    and locator.get("char_start") is not None
                    and locator.get("char_end") is not None
                ):
                    evidence_key = (
                        "exact-source-slice",
                        version_id,
                        int(locator["char_start"]),
                        int(locator["char_end"]),
                        delivered_body,
                    )
                else:
                    evidence_key = (
                        "source-identity",
                        str(source.get("type") or ""),
                        str(source.get("id") or source.get("url") or ""),
                    )
                if evidence_key in seen_evidence:
                    continue
                seen_evidence.add(evidence_key)
                query_contexts.append(excerpt)
                sources.append(source)
            if query_contexts:
                query_context = "\n\n".join(query_contexts)
                block = f"{section_heading}{query_context}"
                context_blocks.append(block)
                context_chars += len(separator) + len(block)
        kb_context = "\n\n".join(context_blocks)
        retrieval_diagnostics["candidate_counts"]["delivered"] = len(sources)
        retrieval_diagnostics["retrieval_mode"] = (
            "hybrid" if retrieval_diagnostics["semantic_available"]
            else "not_queried" if retrieval_diagnostics["lexical_backend"] == "not_queried"
            else "lexical_only"
        )
        legacy_diagnostics = retrieval_diagnostics["legacy_diagnostics"]
        legacy_diagnostics["retrieval_mode"] = (
            "hybrid" if legacy_diagnostics["semantic_available"]
            else "not_queried" if legacy_diagnostics["lexical_backend"] == "not_queried"
            else "lexical_only"
        )
        retrieval_diagnostics["degraded_reasons"] = list(dict.fromkeys(retrieval_diagnostics["degraded_reasons"]))
        legacy_diagnostics["degraded_reasons"] = list(dict.fromkeys(legacy_diagnostics["degraded_reasons"]))
        if kb_context.strip():
            parts.append(f"## 已收录知识\n{kb_context}")

    kb_duration_ms = max(1, int((time.perf_counter() - kb_started) * 1000))
    chunk_sources = [s for s in sources if s.get("type") in ("source_index_chunk", "chunk")]
    ann_sources = [s for s in sources if s.get("type") == "source_annotation"]
    graph_sources = [s for s in sources if s.get("type") in ("graph", "node", "memory")]
    mode_label = "向量+词法混合" if retrieval_diagnostics.get("semantic_available") else "FTS5 词法索引"
    if passage is not None:
        mode_label = "聚焦原文抽样" if sampled else "聚焦原文"

    if use_database:
        chunk_items = _dedupe_labels([_format_source_trace_label(s) for s in chunk_sources], limit=6)
        emit({
            "type": "tool",
            "tool_name": "search_source_chunks",
            "text": f"检索原文分块（{mode_label}）：命中 {len(chunk_sources)} 处片段",
            "detail": "、".join(chunk_items) if chunk_items else "未命中原文片段",
            "items": chunk_items,
            "hits": len(chunk_sources),
            "duration_ms": kb_duration_ms,
            "tool_args": {
                "queries": planned_queries[:3],
                "mode": retrieval_diagnostics.get("retrieval_mode"),
            },
            "tokens": budget.text_cost(kb_context) if kb_context else 0,
        })
        if ann_sources:
            ann_items = _dedupe_labels([_format_source_trace_label(s) for s in ann_sources], limit=5)
            emit({
                "type": "tool",
                "tool_name": "search_annotations",
                "text": f"检索个人划线与批注：命中 {len(ann_sources)} 条",
                "detail": "、".join(ann_items),
                "items": ann_items,
                "hits": len(ann_sources),
                "tokens": 0,
            })
        if graph_sources:
            graph_items = _dedupe_labels([_format_source_trace_label(s) for s in graph_sources], limit=5)
            emit({
                "type": "tool",
                "tool_name": "search_knowledge_graph",
                "text": f"关联脉络节点与记忆：命中 {len(graph_sources)} 项",
                "detail": "、".join(graph_items),
                "items": graph_items,
                "hits": len(graph_sources),
                "tokens": 0,
            })

    coverage = sum(len(p) for p in parts)
    web_used = False
    should_web_search = bool(force_web_search or (web_fallback and coverage < _KB_COVERAGE_THRESHOLD))
    if should_web_search:
        checkpoint()
        query = knowledge_query(question) or question.strip()
        web_started = time.perf_counter()
        emit({
            "type": "action",
            "tool_name": "web_search",
            "text": "已开启联网检索，正在搜索公开网页补充最新信息" if force_web_search else "知识库覆盖不足，调用联网搜索补充",
            "detail": f"关键词：{query}",
            "tool_args": {"query": query},
            "tokens": 0,
        })
        web_parts, web_sources = _web_retrieval(query)
        web_duration_ms = max(1, int((time.perf_counter() - web_started) * 1000))
        checkpoint()
        web_section = "## 联网搜索结果\n"
        base_context_chars = len("\n\n".join(parts))
        separator_chars = 2 if parts else 0
        remaining_chars = (
            answer_limit
            - base_context_chars
            - separator_chars
            - len(web_section)
        )
        if web_parts and web_sources and remaining_chars > 0:
            packed_parts: list[str] = []
            used_chars = 0
            for part in web_parts:
                cost = len(part) + int(bool(packed_parts))
                candidate = web_section + "\n".join([*packed_parts, part])
                if used_chars + cost <= remaining_chars and context_fits("\n\n".join([*parts, candidate])):
                    packed_parts.append(part)
                    used_chars += cost
            delivered_web_context = "\n".join(packed_parts)
            delivered_web_sources = [
                source for source in web_sources if source.get("context_excerpt") in packed_parts
            ]
            if delivered_web_context.strip() and delivered_web_sources:
                web_used = True
                sources.extend(delivered_web_sources)
                parts.append(web_section + delivered_web_context)
            web_items = _dedupe_labels(
                [str(source.get("title") or source.get("url") or "") for source in delivered_web_sources],
                limit=5,
            )
            emit({
                "type": "tool",
                "tool_name": "web_search",
                "text": f"联网搜索返回 {len(delivered_web_sources)} 条来源",
                "detail": "、".join(web_items) or "（没有完整来源片段进入回答上下文）",
                "items": web_items,
                "hits": len(delivered_web_sources),
                "duration_ms": web_duration_ms,
                "tokens": budget.text_cost(delivered_web_context),
            })
            if web_used:
                logger.info("知识问答联网检索完成（force=%s），覆盖率 %d chars", force_web_search, coverage)
        else:
            emit({
                "type": "tool",
                "tool_name": "web_search",
                "text": "联网搜索未命中可用结果",
                "detail": "公开搜索暂未返回可引用的网页片段，将继续基于现有知识回答" if remaining_chars > 0 else "本地上下文已达上限，未能注入联网结果",
                "items": [],
                "hits": 0,
                "duration_ms": web_duration_ms,
                "tokens": 0,
            })

    context = "\n\n".join(parts)
    gate = (question_evidence.assess(question, sources)
            if use_database or web_fallback or force_web_search else question_evidence.EvidenceCheck())
    context_window = budget.window
    system_tokens = budget.text_cost(_ASK_SYSTEM)
    history_tokens = budget.text_cost(conversation)
    evidence_tokens = budget.text_cost(context)
    question_tokens = budget.text_cost(question)
    est_prompt_tokens = prompt_cost(context, conversation)

    context_usage: dict = {
        "model": active_model,
        "provider": active_provider,
        "reasoning_effort": effective_effort or "medium",
        "context_window": context_window,
        "token_budget": {**budget.report(), "history_omitted": history_omitted},
        "prompt_tokens": est_prompt_tokens,
        "completion_tokens": 0,
        "reasoning_tokens": 0,
        "total_tokens": est_prompt_tokens,
        "usage_ratio": round(min(1.0, est_prompt_tokens / max(1, context_window)), 4),
        "estimated": True,
        "breakdown": {
            "system_tokens": system_tokens,
            "history_tokens": history_tokens,
            "evidence_tokens": evidence_tokens,
            "question_tokens": question_tokens,
            "history_turns": history_turns,
            "retrieved_sources": len(sources),
            "context_chars": len(context),
        },
    }
    if gate.decision:
        context_usage.update(prompt_tokens=0, completion_tokens=0, total_tokens=0, usage_ratio=0.0,
                             estimated=False, evidence_gate=gate.decision)
    if on_context is not None:
        on_context(dict(context_usage))

    emit({
        "type": "thought",
        "tool_name": "synthesize_answer",
        "text": ("已按原文核对常规服务时段" if gate.decision == "schedule" else
                 "证据不足，已停止推断" if gate.decision else f"调用模型综合推理（{active_model} · {effort_label}）…"),
        "detail": (f"已核对 {len(sources)} 份本轮依据，未调用模型" if gate.decision else
                   f"上下文约 {est_prompt_tokens:,} / {context_window:,} tok · {len(sources)} 份依据"),
        "tokens": context_usage["prompt_tokens"],
    })

    checkpoint()
    guarded = bool(gate.body or gate.field)
    llm_meta: dict = _GroundedMeta() if guarded else {}
    ask_options: dict = {
        "conversation_context": conversation,
        "reasoning_effort": effective_effort,
        "meta_out": llm_meta,
    }
    if check_active is not None:
        ask_options["check_active"] = check_active
    # Grounded answers must be checked as a whole, including qualifications
    # after the first sentence. Keep the provider stream cancellable.
    if on_token is not None:
        ask_options["on_token"] = (lambda _: None) if guarded else on_token
    if on_reasoning is not None and not gate.field:
        ask_options["on_reasoning"] = on_reasoning
    llm_started = time.perf_counter()
    answer = gate.answer if gate.decision else ask_llm(question, context, **ask_options)
    model_answer = answer
    decision = gate.decision
    checkpoint()
    if guarded and not decision and not llm_meta.get("llm_error"):
        verifier = llm_meta.verifier if isinstance(llm_meta, _GroundedMeta) else None
        if verifier is not None:
            answer, decision = verify_answer(
                question, answer, sources,
                lambda system, payload: _review_turn(verifier, system, payload, check_active),
                check_active,
            )
        else:
            value_error = gate.verify(answer)
            replacement = value_error or gate.review(question, answer)
            if replacement:
                decision = "unsupported_value" if value_error else "unsupported_claim"
                answer = replacement
        if decision:
            llm_meta.pop("reasoning", None)
            emit({"type": "tool", "tool_name": "synthesize_answer",
                  "text": ("已逐段核对回答并标明未确认的内容" if verifier is not None else
                           "回答中有未经本轮资料支持的表述，已停止推断"), "tokens": 0})
        elif (gate.field or verifier is not None) and on_reasoning is not None and llm_meta.get("reasoning"):
            on_reasoning(llm_meta["reasoning"])
    partial = is_truncated(llm_meta.get("finish_reason"))
    notice = "\n\n> 已达到模型输出上限，回答可能不完整。请缩小问题范围后重试。" if partial else ""
    if on_token is not None:
        if guarded or decision:
            on_token(answer + notice)
        elif notice:
            on_token(notice)
    llm_duration_ms = max(1, int((time.perf_counter() - llm_started) * 1000))
    # Do not write cancelled or timed-out turns into conversation memory after
    # an in-flight model request returns.
    checkpoint()

    reasoning_text = str(llm_meta.get("reasoning") or "").strip()
    usage_info = llm_meta.get("usage") if isinstance(llm_meta.get("usage"), dict) else {}
    final_prompt_tokens = usage_info.get("prompt_tokens", est_prompt_tokens)
    final_reasoning_tokens = usage_info.get("reasoning_tokens", budget.text_cost(reasoning_text))
    final_completion_tokens = usage_info.get("completion_tokens", budget.text_cost(model_answer) + final_reasoning_tokens)
    complete_usage = "prompt_tokens" in usage_info and "completion_tokens" in usage_info
    final_total_tokens = final_prompt_tokens + final_completion_tokens
    if complete_usage:
        final_total_tokens = usage_info.get("total_tokens", final_total_tokens)
    context_usage = {
        "model": str(llm_meta.get("model") or active_model),
        "provider": str(llm_meta.get("provider") or active_provider),
        "reasoning_effort": effective_effort or "medium",
        "context_window": context_window,
        "token_budget": {**budget.report(), "history_omitted": history_omitted},
        "prompt_tokens": final_prompt_tokens,
        "completion_tokens": final_completion_tokens,
        "reasoning_tokens": final_reasoning_tokens,
        "total_tokens": final_total_tokens,
        "usage_ratio": round(min(1.0, final_total_tokens / max(1, context_window)), 4),
        "estimated": not complete_usage or bool(usage_info.get("estimated")),
        "breakdown": {
            "system_tokens": system_tokens,
            "history_tokens": history_tokens,
            "evidence_tokens": evidence_tokens,
            "question_tokens": question_tokens,
            "history_turns": history_turns,
            "retrieved_sources": len(sources),
            "context_chars": len(context),
        },
    }
    if decision:
        context_usage["evidence_gate"] = decision
    if gate.decision or llm_meta.get("not_sent"):
        context_usage.update(prompt_tokens=0, completion_tokens=0, total_tokens=0, reasoning_tokens=0,
                             usage_ratio=0.0, estimated=False)
    if on_context is not None:
        on_context(dict(context_usage))

    if reasoning_text:
        emit({
            "type": "reasoning",
            "tool_name": "model_reasoning",
            "text": f"模型深度思考完成（{len(reasoning_text)} 字）",
            "detail": f"思考约 {final_reasoning_tokens:,} tok · 耗时 {(llm_duration_ms / 1000):.1f}s",
            "duration_ms": llm_duration_ms,
            "tokens": final_reasoning_tokens,
        })
    elif llm_meta.get("reasoning_fallback"):
        emit({
            "type": "thought",
            "tool_name": "model_reasoning",
            "text": "当前模型端点不支持原生思考参数，已自动以标准模式完成回答",
            "detail": f"耗时 {(llm_duration_ms / 1000):.1f}s",
            "duration_ms": llm_duration_ms,
            "tokens": final_completion_tokens,
        })

    llm_error_reason = str(llm_meta.get("llm_error") or "").strip()
    if partial:
        answer += notice
    if llm_error_reason:
        emit({
            "type": "tool",
            "tool_name": "synthesize_answer",
            "text": "模型调用失败，已返回本地证据降级视图",
            "detail": llm_error_reason,
            "duration_ms": llm_duration_ms,
            "tokens": 0,
        })
        turn_count = history_turns
    elif partial:
        turn_count = history_turns
    else:
        turn_count = _remember_ask_turn(history_key, question, answer)
    sources = _prioritize_cited_sources(answer, sources)
    return {
        "question": question,
        "answer": answer,
        "finish_reason": llm_meta.get("finish_reason"),
        "partial": partial,
        "reasoning": reasoning_text,
        "reasoning_effort": effective_effort or "medium",
        "context_usage": context_usage,
        "sources": sources,
        "has_sources": bool(sources),
        "web_fallback_used": web_used,
        "coverage": coverage,
        "thread_id": thread_key,
        "turn_count": turn_count,
        "retrieval_queries": planned_queries if use_database else [question],
        "source_version_ids": list(source_version_ids) if source_version_ids is not None else None,
        "source_scope_id": source_scope_id,
        "retrieval_diagnostics": retrieval_diagnostics,
    }


def _summarize_llm_error(exc: Exception) -> str:
    """将常见模型接口异常归纳为清晰、脱敏的用户可读诊断。"""
    if isinstance(exc, BudgetExceeded):
        return str(exc)
    status = getattr(exc, "status_code", None)
    raw = " ".join(str(exc or "").split())
    lower = raw.lower()
    if status == 401 or "401" in lower or "unauthorized" in lower or "invalid api key" in lower or "authentication" in lower:
        return "模型鉴权失败（HTTP 401）：请检查设置页中当前模型的 API Key 是否有效。"
    if status == 403 or "403" in lower or "forbidden" in lower:
        return "模型拒绝访问（HTTP 403）：请检查账号权限、余额或端点配置。"
    if status == 404 or "404" in lower or "model_not_found" in lower or "does not exist" in lower:
        return "模型名称或接口地址不存在（HTTP 404）：请在设置页核对模型 ID 与 Base URL。"
    if status == 429 or "429" in lower or "rate limit" in lower or "quota" in lower or "insufficient_quota" in lower:
        return "模型触发限流或配额不足（HTTP 429）：请稍后重试或切换备用模型。"
    if "timeout" in lower or "timed out" in lower:
        return "模型请求超时：请检查网络连接/代理状态或稍后重试。"
    if "connect" in lower or "dns" in lower or "ssl" in lower or "proxy" in lower:
        return "无法连接到模型服务端点：请检查网络、代理设置或 Base URL。"
    # 脱敏潜在密钥片段后保留简短诊断
    sanitized = re.sub(r"sk-[A-Za-z0-9_-]{8,}", "sk-***", raw)
    return f"模型调用异常（{type(exc).__name__}）：{sanitized[:180]}" if sanitized else f"模型调用异常（{type(exc).__name__}）"


def local_answer(question: str, context: str, *, error_reason: str = "") -> str:
    """模型未配置或调用失败时的本地降级回答。"""
    reason_banner = f"> **调用诊断**：{error_reason}\n\n" if error_reason else ""
    if not context.strip():
        return (
            f"{reason_banner}"
            "## 直接回答\n"
            "现有知识库未直接覆盖这个问题，当前也无法联网或调用模型，因此不能可靠地下结论。\n\n"
            "## 理解路径\n"
            "- 请补充相关材料，或换一个更接近已有脉络的关键词。\n"
            "- 获得新材料后，可从概念、条件、方法和例子重新建立证据链。\n\n"
            "## 依据\n"
            "当前没有可引用的知识库片段。"
        )
    return (
        f"{reason_banner}"
        "## 直接回答\n"
        "当前无法调用模型，本次只返回检索到的原文证据，未完成跨资料综合；不能据此给出超出原文的比较、因果或总体优劣结论。\n\n"
        "## 理解路径\n"
        "- 逐条核对下方片段明确记载的对象、数值和条件。\n"
        "- 原文未提供的评价标准或前提应视为未知；补充这些信息后再重试综合。\n\n"
        "## 依据\n"
        f"{context}\n\n"
        "## 下一步\n"
        "稍后重试以获得结构化解释；若仍无结果，请补充材料或缩小问题范围。"
    )


def _chunk_text(chunk) -> str:
    content = getattr(chunk, "content", None)
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("type") not in ("thinking", "reasoning"):
                if isinstance(item.get("text"), str):
                    parts.append(item["text"])
        return "".join(parts)
    return ""


def _chunk_reasoning(chunk) -> str:
    parts: list[str] = []
    additional = getattr(chunk, "additional_kwargs", None)
    if isinstance(additional, dict):
        for key in ("reasoning_content", "reasoning"):
            val = additional.get(key)
            if isinstance(val, str) and val:
                parts.append(val)
    content = getattr(chunk, "content", None)
    if isinstance(content, list):
        for item in content:
            if isinstance(item, dict) and item.get("type") in ("thinking", "reasoning"):
                val = item.get("thinking") or item.get("text")
                if isinstance(val, str) and val:
                    parts.append(val)
    return "".join(parts)


def _extract_usage_dict(message) -> dict[str, int] | None:
    """Preserve explicit zeros. A missing field may arrive in a later stream event."""
    meta = getattr(message, "response_metadata", None)
    meta = meta if isinstance(meta, dict) else {}
    counts = {}
    aliases = {
        "prompt_tokens": ("input_tokens", "prompt_tokens"),
        "completion_tokens": ("output_tokens", "completion_tokens"),
        "total_tokens": ("total_tokens",),
        "reasoning_tokens": ("reasoning", "reasoning_tokens"),
    }
    for usage in (getattr(message, "usage_metadata", None), meta.get("token_usage"), meta.get("usage")):
        if not isinstance(usage, dict):
            continue
        for source in (usage, usage.get("output_token_details"), usage.get("completion_tokens_details")):
            if not isinstance(source, dict):
                continue
            for field, names in aliases.items():
                for name in names:
                    value = source.get(name)
                    if type(value) is int and value >= 0:
                        counts.setdefault(field, value)
    return counts or None


class ThinkTagStreamParser:
    """将模型输出中的 <think>...</think> 标签实时分离为思考链与正文回答。"""

    _OPEN_TAG = "<think>"
    _CLOSE_TAG = "</think>"

    def __init__(self) -> None:
        self._in_think = False
        self._buf = ""

    def feed(self, text: str) -> tuple[str, str]:
        if not text:
            return "", ""
        self._buf += text
        answer_out: list[str] = []
        reason_out: list[str] = []
        while self._buf:
            tag = self._CLOSE_TAG if self._in_think else self._OPEN_TAG
            idx = self._buf.find(tag)
            if idx != -1:
                segment = self._buf[:idx]
                if segment:
                    (reason_out if self._in_think else answer_out).append(segment)
                self._buf = self._buf[idx + len(tag):]
                self._in_think = not self._in_think
                continue
            # Preserve a trailing partial prefix of the target tag across chunks.
            keep = 0
            max_check = min(len(self._buf), len(tag) - 1)
            for k in range(max_check, 0, -1):
                if self._buf.endswith(tag[:k]):
                    keep = k
                    break
            flush_len = len(self._buf) - keep
            if flush_len > 0:
                segment = self._buf[:flush_len]
                (reason_out if self._in_think else answer_out).append(segment)
                self._buf = self._buf[flush_len:]
            break
        return "".join(answer_out), "".join(reason_out)

    def flush(self) -> tuple[str, str]:
        if not self._buf:
            return "", ""
        leftover = self._buf
        self._buf = ""
        return ("", leftover) if self._in_think else (leftover, "")


def split_think_blocks(raw_text: str) -> tuple[str, str]:
    """从完整回复文本中分离 <think>...</think> 思考段与可见回答。"""
    parser = ThinkTagStreamParser()
    a1, r1 = parser.feed(raw_text or "")
    a2, r2 = parser.flush()
    answer = (a1 + a2).lstrip("\n")
    reasoning = (r1 + r2).strip()
    return answer, reasoning


def _is_reasoning_param_rejection(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(
        needle in msg
        for needle in (
            "reasoning_effort",
            "thinking",
            "unknown parameter",
            "unrecognized request argument",
            "extra_body",
            "budget_tokens",
        )
    )


def ask_llm(
    question: str,
    context: str,
    conversation_context: str = "",
    check_active: Callable[[], None] | None = None,
    on_token: Callable[[str], None] | None = None,
    *,
    reasoning_effort: str | None = None,
    on_reasoning: Callable[[str], None] | None = None,
    meta_out: dict | None = None,
) -> str:
    """基于检索上下文（知识库 + 联网）回答问题，支持实时流式分离思考链与 Token 统计。"""
    from langchain_core.messages import HumanMessage, SystemMessage

    from app.services.model_profiles import model_available
    if not model_available():
        if meta_out is not None:
            meta_out["not_sent"] = True
        return local_answer(question, context)
    user = _ask_user_message(question, context, conversation_context)
    messages = [SystemMessage(content=_ASK_SYSTEM), HumanMessage(content=user)]

    def record_stop(message) -> None:
        reason = stop_reason(message)
        if meta_out is not None and reason and not is_truncated(meta_out.get("finish_reason")):
            meta_out["finish_reason"] = reason

    def _run_with_llm(llm) -> tuple[str, str, dict[str, int] | None]:
        answer_parts: list[str] = []
        reason_parts: list[str] = []
        usage_acc: dict[str, int] | None = None
        emit_reasoning = on_reasoning
        if isinstance(meta_out, _GroundedMeta):
            meta_out.verifier = llm if model_tier(llm) == "standard" else None
            if meta_out.verifier is not None:
                emit_reasoning = None

        if (on_token is not None or on_reasoning is not None) and hasattr(llm, "stream"):
            check_messages(llm, messages)
            parser = ThinkTagStreamParser()
            try:
                with llm_concurrency(check_active=check_active):
                    for chunk in llm.stream(messages):
                        if check_active is not None:
                            check_active()
                        record_stop(chunk)
                        native_reason = _chunk_reasoning(chunk)
                        if native_reason:
                            reason_parts.append(native_reason)
                            if emit_reasoning is not None:
                                emit_reasoning(native_reason)
                        raw_delta = _chunk_text(chunk)
                        if raw_delta:
                            ans_delta, tag_reason = parser.feed(raw_delta)
                            if tag_reason:
                                reason_parts.append(tag_reason)
                                if emit_reasoning is not None:
                                    emit_reasoning(tag_reason)
                            if ans_delta:
                                answer_parts.append(ans_delta)
                                if on_token is not None:
                                    on_token(ans_delta)
                        chunk_usage = _extract_usage_dict(chunk)
                        if chunk_usage:
                            if usage_acc and ("prompt_tokens" in chunk_usage or "completion_tokens" in chunk_usage):
                                # A later cumulative component invalidates an earlier total.
                                usage_acc.pop("total_tokens", None)
                            usage_acc = {**(usage_acc or {}), **chunk_usage}
                    ans_tail, tag_reason_tail = parser.flush()
                    if tag_reason_tail:
                        reason_parts.append(tag_reason_tail)
                        if emit_reasoning is not None:
                            emit_reasoning(tag_reason_tail)
                    if ans_tail:
                        answer_parts.append(ans_tail)
                        if on_token is not None:
                            on_token(ans_tail)
                if answer_parts or reason_parts or (meta_out and is_truncated(meta_out.get("finish_reason"))):
                    return "".join(answer_parts).lstrip("\n"), "".join(reason_parts).strip(), usage_acc
            except Exception as stream_exc:
                if check_active is not None:
                    check_active()
                if answer_parts or reason_parts:
                    raise
                if reasoning_effort and _is_reasoning_param_rejection(stream_exc):
                    raise
                logger.warning("流式问答回退至标准调用: %s", stream_exc)

        response = (
            invoke_safe(llm, messages, context="ask")
            if check_active is None
            else invoke_cancellable(
                llm,
                messages,
                check_active=check_active,
                context="ask",
            )
        )
        record_stop(response)
        raw_content = _chunk_text(response) if hasattr(response, "content") else str(response)
        native_reason = _chunk_reasoning(response)
        clean_answer, tag_reason = split_think_blocks(raw_content)
        combined_reason = "\n".join(p for p in (native_reason.strip(), tag_reason) if p).strip()
        if combined_reason and emit_reasoning is not None:
            emit_reasoning(combined_reason)
        if on_token is not None and clean_answer:
            on_token(clean_answer)
        return clean_answer, combined_reason, _extract_usage_dict(response)

    try:
        provider, selected_model = _active_model_descriptor()
        try:
            llm = get_llm(reasoning_effort=reasoning_effort) if reasoning_effort else get_llm()
            answer, reasoning_text, usage = _run_with_llm(llm)
        except Exception as exc:
            if check_active is not None:
                check_active()
            if reasoning_effort and _is_reasoning_param_rejection(exc):
                logger.warning("模型端点拒绝思考参数 (%s)，自动回退默认调用: %s", reasoning_effort, exc)
                if meta_out is not None:
                    meta_out["reasoning_fallback"] = True
                llm = get_llm()
                answer, reasoning_text, usage = _run_with_llm(llm)
            else:
                raise
        if not answer.strip() and not (meta_out and is_truncated(meta_out.get("finish_reason"))):
            raise ValueError("模型未返回可用的回答正文")
        if meta_out is not None:
            meta_out["provider"] = provider
            meta_out["model"] = selected_model
            meta_out["reasoning"] = reasoning_text
            meta_out["reasoning_effort"] = reasoning_effort
            if usage:
                meta_out["usage"] = {**usage, "estimated": not {"prompt_tokens", "completion_tokens"} <= usage.keys()}
        return answer
    except Exception as exc:
        if check_active is not None:
            check_active()
        if isinstance(exc, BudgetExceeded):
            if meta_out is not None:
                meta_out["not_sent"] = True
        else:
            logger.exception("知识问答 LLM 调用失败: %s", exc)
        err_reason = _summarize_llm_error(exc)
        if meta_out is not None:
            meta_out["llm_error"] = err_reason
        return local_answer(question, context, error_reason=err_reason)
