"""Map-Reduce long-text pipeline and book chapterization."""

import html
import re
import uuid
from contextvars import copy_context
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

from app.config import config
from app.memory import repository
from app.memory.embeddings import embed_texts, embed_texts_detailed
from app.services.chunking import chunk_content, detect_chapters, select_chapters
from app.services.llm import invoke_structured
from app.services import sourced_outline
from app.services.generation_guards import is_placeholder
from app.services.model_tier import model_tier
from app.services import evidence_selection, layered_extraction, native_extraction, question_grounding
from app.services.evidence_context import claim_risk, restore_points
from app.services.hierarchical_reduce import (
    candidates, distinct_evidence, order_retry, point_order,
    reduce_prompt, render_outline, restore_order_ids, retry_order, supplement_outline,
)
from app.services.token_budget import OutputTruncated, model_budget
from app.services.jobs import ensure_job_active
from app.services.knowledge_contract import (
    _normalize_evidence,
    break_hierarchy_cycles,
    has_qualified_cause,
    normalize_node_payloads,
    relation_indices_with_blocking_issues,
    validate_knowledge_contract,
)

_MAP_PROMPT = """你是知识脉络抽取器。请从下面文本中提取能回答主问题的概念和关系，只输出 JSON：
{{
  "main_question": "材料试图回答的问题",
  "key_points": [{{"id": "kp-1", "kind": "conclusion|condition|evidence|method|example|counterexample|definition", "text": "独立完整的重点", "importance_reason": "它对理解主线的作用", "evidence": [{{"quote": "原文逐字连续摘录"}}]}}],
  "concepts": [{{"label": "概念名", "note": "解释、条件或例子", "evidence": "原文短摘录", "node_type": "question|concept|method|case|formula|conclusion|source"}}],
  "relations": [{{"from": "概念名", "to": "概念名", "relation_type": "contains|depends|prerequisite|cause|contrast|extends|example|supports|related", "evidence": ["原文逐字连续摘录"]}}]
}}
要求：key_points 是首要输出，不是节点标题集合；先保留主要对象/系统及其表示、核心结论/机制、决策条件和主要限制；未来建议和次要试验不能挤掉主对象。目录材料的唯一重点必须逐项复述目录主题与顺序，不能只写“这是目录/不可推断”。重点类型只能使用枚举。concepts.node_type 只能是 question|concept|method|case|formula|conclusion|source；其他重点类别不能用作节点类型。关系数量可以为零。分两遍提取关系：先逐句识别明确的谓词/结构，再将命题主语、宾语映射到节点；禁止先列节点再按同文、相邻段落或主题补边。仅 relations 的每条 evidence 只取同时含两个端点和关系词的最短完整子句，一个子句最多产生一条边，除非它包含不同的独立谓词；不得复用同一引文连接不同端点对。输出前把边改写为“A与B是X关系”，引用必须能直接推出该句，否则删边。contains 仅用于包括/构成/分为/明确表示组件，不用于目标、用途、试验、指标、限制；depends 用于取决于/依赖/需要，方向是依赖项→条件；prerequisite 用于先做后做的必要操作；cause 仅用于同一子句内明确的导致/使/造成/因为所以/因此，不可从先后顺序推断；contrast 用于明示的不同/不等于/不表示/不可互换；extends 用于基于基础的明确扩展；example 用于明确举例；supports 只用于原文明确指出的证据支持/验证/限制结论；related 只用于原文明说关联。不合任何类型时省略。列表用一个汇总节点，不将每个列项展开成重复边；流程只连明示的相邻操作。矛盾记录须以两个独立 evidence.quote 呈现两边再建 contrast；“后续研究”不自动成为因果。系统节点只连原文明示为其组件、输入、输出或约束的对象。否定、假设、可能性和限制条件必须原样保留，不得升级为确定的因果结论。所有证据须为本片段内可唯一定位的原文逐字连续子串，节点类型与关系类型逐项核对枚举；不得输出 Markdown 或 JSON 以外内容。

先抽取 key_points，再抽概念和关系。逐段核对是否漏掉不同对象、两种情形、先后步骤或反例。每个重点的 evidence 必须从下文连续复制完整原句，含句末标点，保留原语言和数值。若结论用代词承接前句、原因和结果分属两句，或后句限定前句的适用范围，一起引用相连的原句。相反记录保留双方，不替材料裁决。忽略重复页眉和无新增信息的日志，只有一条有效信息时只需一个重点和对应概念。禁止照抄 JSON 模板的占位符。
文本：
{content}"""

_REDUCE_PROMPT = """你是脉络图整合器。从候选中选择主线阅读顺序。先列核心结论，再列条件、方法、证据、限制与反例。保留不同段落的否定、数字和矛盾；不要把缺测当作验证，不从共现推断因果。
order 只能包含下方给出的 P 编号，最多 16 项，不能创造编号，没有重点候选时为空数组。title 用原文对象命名，main_question 用疑问句，不引入新事实。只输出以下 JSON，不要重写引文或绘图：
{{"title": "...", "main_question": "...", "order": ["P0","P2"]}}

概念清单：
{concepts}

关系清单：
{relations}

跨块重点候选：
{key_points}"""

_RELATION_ALIASES = {
    "depends": "depends_on",
    "dependency": "depends_on",
    "cause": "causes",
    "contrast": "contrasts",
}


def _fallback_extract(content: str) -> tuple[list[dict], list[dict]]:
    concepts: list[dict] = []
    relations: list[dict] = []
    seen: set[str] = set()
    for raw in content.splitlines():
        line = raw.strip()
        if not line:
            continue
        label = re.sub(r"^#{1,6}\s+", "", line).strip("*-")
        if not label or len(label) > 60 or label.endswith(("。", "；", "，", ",")):
            continue
        if label not in seen:
            seen.add(label)
            concepts.append({
                "label": label,
                "note": "",
                "node_type": "concept",
            })
    # 只有原文明确出现关系触发词时才建立边；相邻标题不构成知识依据。
    trigger = re.compile(r"([^。；，,\s]{2,30})\s*(依赖|导致|引起|包含|包括|属于|基于|区别于|对比)\s*([^。；，,\s]{2,30})")
    for match in trigger.finditer(content):
        for endpoint in (match.group(1).strip(), match.group(3).strip()):
            if endpoint and endpoint not in seen and len(endpoint) <= 60:
                seen.add(endpoint)
                concepts.append({"label": endpoint, "note": "", "node_type": "concept"})
        relation_type = {
            "依赖": "depends_on", "导致": "causes", "引起": "causes",
            "包含": "supports", "包括": "supports", "属于": "related",
            "基于": "depends_on", "区别于": "contrasts", "对比": "contrasts",
        }[match.group(2)]
        relations.append({
            "from": match.group(1).strip(),
            "to": match.group(3).strip(),
            "relation_type": relation_type,
            "evidence": match.group(0).strip(),
        })
    return concepts[:80], relations[:80]


def _extract_chunk(content: str, llm=None) -> tuple[list[dict], list[dict]]:
    concepts, relations, _, _ = _extract_chunk_payload(content, llm)
    return concepts, relations


def _verbatim_plan(body, budget, *, multi_window, object_mode=False):
    return layered_extraction.prepare(
        body, budget, multi_window=multi_window, object_mode=object_mode,
        allow_short=not budget.fits(_map_prompt("", budget)),
    )


def _extract_chunk_payload(
    content: str, llm=None, *, multi_window: bool = False,
) -> tuple[list[dict], list[dict], str, list[dict]]:
    ensure_job_active()
    if len(content) > config.SINGLE_LLM_CHUNK_LIMIT:
        raise ValueError("提取片段超过模型输入上限，请重新分块")
    if llm is None:
        concepts, relations = _fallback_extract(content)
        ensure_job_active()
        return concepts, relations, "", []
    sparse = evidence_selection.sparse_rows(content)
    if sparse:
        selected = evidence_selection.select(content, llm, invoke_structured, [])
        if selected:
            # Carry verified local positions through the usual grounding pass.
            recovered_nodes, recovered_points = evidence_selection.materialize(selected, 0)
            if recovered_nodes:
                for item in (*recovered_nodes, *recovered_points):
                    item["source_evidence"] = item.pop("spans")
                recovered_nodes[0]["_selected_count"] = len(recovered_points)
                return recovered_nodes, [], "", recovered_points
    body = evidence_selection.compact_runs(content)
    budget = model_budget(llm)
    grouped = native_extraction.enabled(llm, config.NATIVE_EXTRACTION_MODELS)
    use_object = not grouped and native_extraction.enabled(llm, config.OBJECT_EXTRACTION_MODELS)
    plan = _verbatim_plan(
        body, budget, multi_window=multi_window, object_mode=use_object,
    ) if body == content else None
    if plan:
        prompt, sentences, count = plan
        selection = None
        if grouped:
            selection = native_extraction.prepare(sentences, budget)
        data = invoke_structured(selection.prompt if selection else prompt, llm=llm, retries=1, array_key="quotes")
        ensure_job_active()
        if not isinstance(data, dict):
            return [], [], "", []
        reserve = min(4, 24 - count, budget.output // layered_extraction.TOKENS_PER_QUOTE - count)
        if selection and any(k in data for k in selection.groups):
            resolved = native_extraction.resolve(data, selection, sentences)
            if resolved[0] and resolved[3]:
                return resolved
            # An invalid group response must not be read as an unscoped list.
            # Try one verbatim pass before ordinary empty-result recovery.
            data = invoke_structured(prompt, llm=llm, retries=1, array_key="quotes")
            ensure_job_active()
            recovered = layered_extraction.decode(data or {}, sentences, count, reserve=reserve)
            for point in recovered[3]:
                point["_verbatim_retry"] = True
            return recovered
        if "quotes" in data:
            return layered_extraction.decode(data, sentences, count, reserve=reserve)
        # Some configured providers enforce the original schema.
    else:
        data = _legacy_map(body, content, budget, llm)
    ensure_job_active()
    return _parse_map(data)


def _map_prompt(body, budget):
    # The quota is part of admission even for short tails. Reserve space for
    # complete evidence, relation endpoints and closing the JSON structure.
    count = min(12, max(1, budget.output // 600))
    point_limit = min(24, max(1, budget.output // layered_extraction.TOKENS_PER_QUOTE))
    return _MAP_PROMPT.format(content=body) + (
        f"\n本段只输出一个完整的 JSON 对象，重点最多 {point_limit} 条、概念最多 {count} 个、关系最多 {count} 条。"
        "只保留有原文依据的项目，不必凑数。优先保留条件、结果、反例和实质性关系，保证 JSON 完整闭合。"
    )


def _legacy_map(body, content, budget, llm):
    return invoke_structured(_map_prompt(body, budget), llm=llm, retries=1)


def _parse_map(data):
    if not isinstance(data, dict) or not data:
        return [], [], "", []
    concepts = []
    for item in data.get("concepts") or []:
        if not isinstance(item, dict):
            continue
        label = str(item.get("label") or "").strip()
        if not label:
            continue
        concepts.append({
            "label": label,
            "note": str(item.get("note") or "").strip(),
            "evidence": _evidence_values(item.get("evidence")),
            "source_evidence": item.get("evidence"),
            "node_type": str(item.get("node_type") or "concept"),
        })
    relations = []
    for item in data.get("relations") or []:
        if not isinstance(item, dict):
            continue
        raw_type = str(item.get("relation_type") or "related").strip().lower()
        relations.append({
            "from": str(item.get("from") or ""),
            "to": str(item.get("to") or ""),
            "relation_type": _RELATION_ALIASES.get(raw_type, raw_type),
            "evidence": _evidence_values(item.get("evidence")),
            "source_evidence": item.get("evidence"),
        })
    key_points = []
    for item in data.get("key_points") or []:
        if not isinstance(item, dict):
            continue
        text = str(item.get("text") or item.get("statement") or "").strip()
        if text:
            key_points.append({
                "id": str(item.get("id") or "").strip(),
                "kind": str(item.get("kind") or item.get("type") or "conclusion").strip().lower(),
                "text": text,
                "importance_reason": str(item.get("importance_reason") or "").strip(),
                "evidence": item.get("evidence") or [],
            })
    question = str(data.get("main_question") or "").strip() if isinstance(data, dict) else ""
    return concepts, relations, question, key_points


def _parallel_extract(texts: list[str], llm=None) -> list[tuple[list[dict], list[dict]]]:
    return _parallel_extract_with_context(texts, llm, _extract_chunk)


def _run_extraction_with_job_checks(extractor, text: str, llm):
    ensure_job_active()
    result = extractor(text, llm=llm)
    ensure_job_active()
    return result


def _parallel_extract_with_context(texts: list[str], llm, extractor):
    ensure_job_active()
    if llm is None or len(texts) <= 1:
        results = [_run_extraction_with_job_checks(extractor, text, llm) for text in texts]
        ensure_job_active()
        return results
    max_pending = min(4, len(texts))
    results = [None] * len(texts)
    pending = {}
    next_index = 0
    pool = ThreadPoolExecutor(max_workers=max_pending)

    def run(context, text):
        return context.run(_run_extraction_with_job_checks, extractor, text, llm)

    try:
        while next_index < len(texts) or pending:
            ensure_job_active()
            while next_index < len(texts) and len(pending) < max_pending:
                ensure_job_active()
                index = next_index
                context = copy_context()
                future = pool.submit(run, context, texts[index])
                pending[future] = index
                next_index += 1
            completed, _ = wait(pending, return_when=FIRST_COMPLETED)
            for future in completed:
                index = pending.pop(future)
                results[index] = future.result()
            ensure_job_active()
    except BaseException:
        for future in pending:
            future.cancel()
        raise
    finally:
        pool.shutdown(wait=True, cancel_futures=True)
    ensure_job_active()
    return results


def _parallel_extract_payloads(texts: list[str], llm=None) -> list[tuple[list[dict], list[dict], str, list[dict]] | None]:
    def guarded(text, llm):
        try:
            return _extract_chunk_payload(text, llm=llm, multi_window=len(texts) > 1)
        except OutputTruncated:
            if len(texts) == 1 and len(text) < 600:
                raise
            # Preserve successful siblings and retry this window via IDs only.
            return None

    return _parallel_extract_with_context(texts, llm, guarded)


def _representative[T](items: list[T], limit: int = 80) -> list[T]:
    """Spread the display budget across the document, including both ends."""
    if len(items) <= limit:
        return items
    return [items[i * (len(items) - 1) // (limit - 1)] for i in range(limit)]


_QUANTITY = re.compile(r"(?<![\d.])[+\-−]?\d+(?:\.\d+)?(?:[%％‰])?")


def _quantities(text: str) -> set[str]:
    return {v.replace("％", "%").replace("−", "-") for v in _QUANTITY.findall(text)}


def _verify_quantities(points: list[dict], chunk: dict, issues: list[dict], path: str) -> list[dict]:
    """Never attach an unrelated quote to a numerical claim, even if the quote is real."""
    for i, point in enumerate(points):
        quantities = _quantities(point["text"])
        if not quantities or quantities <= _quantities(" ".join(point["evidence"])):
            continue
        # Two or more distinct values and shared subject text can identify a
        # sentence. Preserve it verbatim instead of inferring direction/units.
        matches = []
        if len(quantities) >= 2:
            terms = set(re.findall(r"(?=([\u4e00-\u9fff]{2}|[a-zA-Z]{4,}))", point["text"]))
            for sentence in re.finditer(r"[^。！？!?\n]+[。！？!?]?", chunk["text"]):
                quote = sentence.group().strip()
                if (0 < len(quote) <= 500 and quantities <= _quantities(quote)
                        and any(term in quote for term in terms)):
                    matches.append(quote)
        replacement = matches[0] if len(matches) == 1 else ""
        if replacement and chunk["text"].count(replacement) == 1:
            start = chunk["char_start"] + chunk["text"].index(replacement)
            point.update(text=replacement, evidence=[replacement], kind="evidence",
                         importance_reason="定量依据取自同一片段内唯一匹配的原句",
                         spans=[{"quote": replacement, "start": start, "end": start + len(replacement)}])
            message = "定量重点原引文缺少对应数值，已用同片段唯一匹配的原句替代"
        else:
            point.update(evidence=[], spans=[])
            message = "定量重点的数值无法从引文核实，已忽略"
        issues.append({"code": "quantity_mismatch", "path": f"{path}[{i}]",
                       "message": message, "severity": "warning"})
    return points


def _ground_chunk(items: list[dict], chunk: dict, path: str, issues: list[dict]) -> list[dict]:
    """Resolve each quote against exactly the fragment that the model saw."""
    grounded = []
    for i, item in enumerate(items):
        if not isinstance(item, dict):
            continue
        spans = _normalize_evidence(
            item.get("source_evidence", item.get("evidence")), chunk["text"], issues, f"{path}[{i}].evidence",
        )
        valid = [
            {"quote": span["quote"], "start": span["start"] + chunk["char_start"],
             "end": span["end"] + chunk["char_start"]}
            for span in spans if span["valid"]
        ]
        cleaned = {**item, "spans": valid, "evidence": [span["quote"] for span in valid]}
        cleaned.pop("source_evidence", None)
        grounded.append(cleaned)
    return grounded


def _merge_spans(target: dict, incoming: dict) -> None:
    if "spans" in incoming:
        target["spans"] = list({
            (span["start"], span["end"]): span
            for span in [*target.get("spans", []), *incoming["spans"]]
        }.values())


def _merge_extractions(results: list[tuple[list[dict], list[dict]]]) -> tuple[list[dict], list[dict]]:
    concepts: dict[str, dict] = {}
    relations: dict[tuple[str, str, str], dict] = {}
    for chunk_concepts, chunk_relations in results:
        for concept in chunk_concepts:
            label = (concept.get("label") or "").strip()
            if not label:
                continue
            normalized = label
            if normalized in concepts:
                _merge_spans(concepts[normalized], concept)
                note = concept.get("note") or ""
                if note and note not in concepts[normalized].get("note", ""):
                    concepts[normalized]["note"] = (
                        f"{concepts[normalized].get('note', '')} {note}".strip()
                    )
                evidence = _evidence_values(concept.get("evidence"))
                existing_evidence = _evidence_values(concepts[normalized].get("evidence"))
                concepts[normalized]["evidence"] = list(dict.fromkeys([*existing_evidence, *evidence]))
            else:
                cloned = dict(concept)
                if concept.get("evidence"):
                    cloned["evidence"] = _evidence_values(concept.get("evidence"))
                concepts[normalized] = cloned
        for relation in chunk_relations:
            relation_type = _RELATION_ALIASES.get(
                str(relation.get("relation_type") or "related").strip().lower(),
                str(relation.get("relation_type") or "related").strip().lower(),
            )
            source = relation.get("from", "").strip()
            target = relation.get("to", "").strip()
            if relation_type in {"contrasts", "related"} and target < source:
                source, target = target, source
            key = (
                source,
                target,
                relation_type,
            )
            if not key[0] or not key[1]:
                continue
            stored = relations.setdefault(key, {
                "from": key[0],
                "to": key[1],
                "relation_type": key[2],
                "evidence": [],
            })
            _merge_spans(stored, relation)
            stored["evidence"] = list(dict.fromkeys([
                *stored["evidence"], *_evidence_values(relation.get("evidence")),
            ]))
    return list(concepts.values()), list(relations.values())


def _evidence_values(value) -> list[str]:
    if isinstance(value, list):
        values = [
            str(item.get("quote") or item.get("text") or "").strip()
            if isinstance(item, dict) else str(item).strip()
            for item in value
        ]
    else:
        values = [str(value or "").strip()]
    return [item for item in values if item]


def _merge_key_points(chunks: list[list[dict]]) -> list[dict]:
    merged: dict[str, dict] = {}
    for points in chunks:
        for point in points:
            text = str(point.get("text") or "").strip()
            if not text or is_placeholder(text):
                continue
            key = text
            evidence = _evidence_values(point.get("evidence"))
            existing = merged.get(key)
            if existing is None:
                merged[key] = {
                    **point,
                    "id": f"kp-{len(merged) + 1}",
                    "evidence": list(dict.fromkeys(evidence)),
                }
                continue
            _merge_spans(existing, point)
            existing["evidence"] = list(dict.fromkeys([*existing["evidence"], *evidence]))
            reason = str(point.get("importance_reason") or "").strip()
            if reason and reason not in existing.get("importance_reason", ""):
                existing["importance_reason"] = (existing.get("importance_reason", "") + "；" + reason).strip("；")
    return list(merged.values())


def _fallback_mermaid(concepts: list[dict], relations: list[dict]) -> tuple[str, str]:
    lines = ["graph TD"]
    by_label = {}
    for index, concept in _representative(list(enumerate(concepts)), 60):
        label = html.escape(" ".join(concept["label"].split()), quote=True)
        lines.append(f'    N{index}["{label}"]')
        by_label[concept["label"]] = f"N{index}"
    for relation in _representative(relations):
        source = by_label.get(relation.get("from"))
        target = by_label.get(relation.get("to"))
        if source and target and source != target:
            lines.append(f"    {source} --> {target}")
    markdown = "\n".join(
        f"- {c['label']}" + (f"：{c['spans'][0]['quote']}" if c.get("spans") else "")
        for c in _representative(concepts)
    )
    return "\n".join(lines), f"# 长文本脉络\n{markdown}"


def extraction_chunks(content: str, llm=None, directives: str = "") -> list[dict]:
    if llm is None:
        return chunk_content(content)
    budget = model_budget(llm)
    if model_tier(llm) == "standard":
        return chunk_content(content, fit_context=lambda text, context: budget.window_size(
            lambda body: sourced_outline.prompt(body, directives, limit=sourced_outline.card_limit(budget),
                                                atomic=True, context=context),
            text, config.SINGLE_LLM_CHUNK_LIMIT,
        ))
    conservative = budget.conservative()

    def render(body: str) -> str:
        # Use the same template eligibility as the actual extraction, even
        # when the final window is too short to meet normal density criteria.
        if evidence_selection.compact_runs(body) == body:
            plan = _verbatim_plan(body, budget, multi_window=len(body) < len(content))
            if plan:
                return plan[0]
        return _map_prompt(body, budget)

    def fit(text: str) -> int:
        size = budget.window_size(render, text, config.SINGLE_LLM_CHUNK_LIMIT,
                                  branch_start=layered_extraction.MIN_DENSE_CHARS)
        # Preserve already admissible plans. For newly admitted text, keep
        # a larger input window from collapsing several extraction passes
        # into a single response with the same fixed number of output slots.
        body = text[:size]
        if not conservative.fits(_map_prompt(body, budget)) and evidence_selection.compact_runs(body) == body:
            size = layered_extraction.output_window(body, budget)
            if size < len(body):
                size = budget.window_size(render, body, size, branch_start=layered_extraction.MIN_DENSE_CHARS)
        return size

    return chunk_content(content, fit=fit)


def _supported_relations(relations):
    return [
        edge for edge in relations
        if any(edge["from"] in q and edge["to"] in q for q in edge["evidence"])
        and not (edge["relation_type"] == "causes" and has_qualified_cause(edge["evidence"]))
    ]


def _embed_chunks(chunks):
    ensure_job_active()
    detail = embed_texts_detailed([c["text"] for c in chunks], semantic_only=True)
    ensure_job_active()
    embeddings = detail["vectors"] if detail["semantic_available"] else []
    for index, chunk in enumerate(chunks):
        chunk["embedding"] = embeddings[index] if embeddings else []
        if detail["semantic_available"]:
            chunk["embedding_space"] = detail["space"]
    return detail


def map_reduce(content: str, llm=None, directives: str = "") -> dict:
    ensure_job_active()
    budget = model_budget(llm)
    chunks = extraction_chunks(content, llm, directives)
    ensure_job_active()
    if llm is not None and model_tier(llm) == "standard":
        result = sourced_outline.generate(
            content, chunks, directives, budget,
            lambda prompt: invoke_structured(prompt, llm=llm, retries=0), llm=llm,
        )
        if result.get("error"):
            return {**result, "mermaid": "", "markdown": "", "chunks": chunks}
        detail = _embed_chunks(chunks)
        return {**result, "chunks": chunks, "embedding_status": detail["backend"],
                "embedding_space": detail["space"] if detail["semantic_available"] else None}
    extracted = _parallel_extract_payloads([c["text"] for c in chunks], llm=llm)
    ensure_job_active()
    evidence_issues = []
    semantic_issues = []
    recovery = {"compacted": [], "selected_first": [], "attempted": [], "recovered": [], "points": 0}
    grounded = []
    # Track distinct final texts, not raw attempts from overlapping windows.
    boundary_points = []
    proposed_texts = set()
    native_texts = set()
    selected_texts = set()
    recovery["direct_windows"] = []
    recovery["gap_windows"] = []
    recovery["schema_retries"] = []
    retry_texts = set()
    recovery["truncated"] = []
    fences = evidence_selection._fenced_ranges(content)
    for index, (payload, chunk) in enumerate(zip(extracted, chunks, strict=True)):
        if payload is None:
            recovery["truncated"].append(index)
        nodes, edges, question, points = payload or ([], [], "", [])
        ensure_job_active()
        prefix = f"chunks[{index}]"
        body = chunk["text"]
        compacted = evidence_selection.compact_runs(body) != body
        # Keep deterministic boundary repairs out of all prompts and relation checks.
        repairs = [p for p in points if p.get("_restored_boundary")]
        if repairs:
            points = [p for p in points if not p.get("_restored_boundary")]
            clean = [{"text": p["text"], "evidence": p["evidence"], "kind": "evidence",
                      "importance_reason": p["importance_reason"]} for p in repairs]
            resolved = _ground_chunk(clean, chunk, f"{prefix}.boundary_repair", evidence_issues)
            boundary_points.extend(p for p in resolved if p["spans"])
            recovery.setdefault("restored_boundaries", {})[str(index)] = len(repairs)
        prefetched = None
        # Only a non-truncated dense request with no usable result can fall
        # back to the richer schema. Reuse the ID pass, never repeat it.
        if (llm is not None and payload is not None and not nodes and not points and not compacted
                and _verbatim_plan(body, budget, multi_window=len(chunks) > 1)):
            prefetched = evidence_selection.select(
                body, llm, invoke_structured, [],
                fences=evidence_selection.local_fences(fences, chunk["char_start"], chunk["char_end"]),
            )
            if not prefetched and budget.fits(_map_prompt(body, budget)):
                recovery["schema_retries"].append(index)
                ensure_job_active()
                try:
                    nodes, edges, question, points = _parse_map(_legacy_map(body, body, budget, llm))
                except OutputTruncated:
                    recovery["truncated"].append(index)
                ensure_job_active()
        verbatim_retry = sum(bool(p.pop("_verbatim_retry", False)) for p in points)
        if verbatim_retry:
            recovery["schema_retries"].append(index)
            recovery.setdefault("verbatim_retries", []).append(index)
        retried = prefetched == [] or bool(verbatim_retry)
        direct = sum(bool(point.pop("_direct_quote", False)) for point in points)
        extras = [p.pop("_extra_context") for p in points if "_extra_context" in p]
        if extras:
            recovery.setdefault("extra_quotes", {})[str(index)] = len(extras)
        native = sum(bool(point.pop("_native_choice", False)) for point in points)
        if native:
            recovery.setdefault("native_windows", []).append(index)
        if direct:
            recovery["direct_windows"].append(index)
        selected_count = nodes[0].get("_selected_count", 0) if nodes else 0
        bound_nodes = _ground_chunk(nodes, chunk, f"{prefix}.nodes", evidence_issues)
        if selected_count:
            bound_nodes[0].pop("_selected_count", None)
        points = [p for p in points if not is_placeholder(p.get("text"))]
        bound_points = _ground_chunk(points, chunk, f"{prefix}.key_points", evidence_issues)
        texts = selected_texts if selected_count else proposed_texts
        if native:
            texts = native_texts
        if retried:
            texts = retry_texts
        texts.update(p["text"] for p in bound_points if p["spans"])
        bound_points = _verify_quantities(bound_points, chunk, evidence_issues, f"{prefix}.key_points")
        bound_edges = _ground_chunk(edges, chunk, f"{prefix}.relations", evidence_issues)
        checks = []
        bound_points = restore_points(bound_points, bound_nodes, body, chunk["char_start"], issues=checks)
        for i, node in enumerate(bound_nodes):
            quote = "\n".join(dict.fromkeys(node["evidence"]))
            reason = claim_risk(node.get("note", ""), quote)
            if is_placeholder(node.get("note")):
                reason = "placeholder"
            if reason:
                node["note"] = quote
                checks.append({"code": "claim_" + reason, "path": f"nodes[{i}].note",
                               "message": "节点说明与依据可能不一致，已改用原文", "severity": "warning"})
        semantic_issues.extend({**issue, "path": f"{prefix}.{issue['path']}"} for issue in checks)
        if compacted:
            recovery["compacted"].append(index)
        # A short, ordinary passage should not pay for an extra model call.
        covered = [span for p in bound_points for span in p.get("spans", [])]
        if extras:
            base = chunk["char_start"]
            covered = [s for s in covered if not any(
                s["start"] < base + end and base + start < s["end"] for start, end in extras
            )]
        gap = None
        if direct + native >= 3 and bound_nodes:
            gap = layered_extraction.coverage_gap(covered, chunk["char_start"], len(body))
            if gap:
                recovery["gap_windows"].append(index)
        if selected_count:
            recovery["selected_first"].append(index)
            recovery["points"] += selected_count
        elif prefetched == [] or (llm is not None and compacted and evidence_selection.sparse_rows(body)):
            # Selection was already attempted before the ordinary map.
            recovery["attempted"].append(index)
        elif llm is not None and (compacted or gap or 0 < direct + native < 3 or (
            (len(body) >= 600 or len(chunks) > 1) and (not covered or not bound_nodes)
        )):
            recovery["attempted"].append(index)
            selected = prefetched if prefetched is not None else evidence_selection.select(
                body, llm, invoke_structured, covered if bound_nodes else [], within=gap,
                fences=evidence_selection.local_fences(fences, chunk["char_start"], chunk["char_end"]),
            )
            if selected:
                extra_nodes, extra_points = evidence_selection.materialize(selected, chunk["char_start"])
                # An ungrounded first pass must not contaminate the recovered graph.
                if not covered and not any(n["spans"] for n in bound_nodes):
                    bound_nodes, bound_edges, question = [], [], ""
                if not bound_nodes and not extra_nodes:
                    extra_nodes = evidence_selection.reference_nodes(extra_points)
                bound_nodes.extend(extra_nodes)
                selected_texts.update(p["text"] for p in extra_points)
                bound_points.extend(extra_points)
                recovery["recovered"].append(index)
                recovery["points"] += len(extra_points)
        bound_nodes = [n for n in bound_nodes if not is_placeholder(n.get("label", ""))]
        grounded.append((bound_nodes, bound_edges, "" if is_placeholder(question) else question, bound_points))
    extracted = grounded
    concepts, relations = _merge_extractions([(item[0], item[1]) for item in extracted])
    # Rule-only results are useful for a local preview, never a model success.
    incomplete_chunks = [
        index for index, (nodes, edges, _, points) in enumerate(extracted)
        if llm is None or not nodes or (
            not any(item.get("spans") for item in (*nodes, *edges, *points))
            and not any(node["label"] in chunks[index]["text"] for node in nodes)
        )
    ]
    ensure_job_active()
    merged_points = _merge_key_points([item[3] for item in extracted])
    key_points = [point for point in merged_points if point["spans"]]
    unverified = len(merged_points) - len(key_points)
    compact_points = distinct_evidence(key_points)
    recovery["redundant_points"] = len(key_points) - len(compact_points)
    key_points = compact_points
    # Keep the original P indices and evidence for relation checks. Supplements
    # may extend the outline but cannot supply endpoints or a new edge.
    extracted_points = key_points
    extracted_texts = {p["text"] for p in extracted_points}
    # Coverage is a display and evidence supplement only. It must never
    # turn failed model extraction into a publishable document.
    supplements = []
    if llm is not None and len(incomplete_chunks) < len(chunks):
        excluded = [{"start": chunks[i]["char_start"], "end": chunks[i]["char_end"]}
                    for i in incomplete_chunks]
        supplements = evidence_selection.coverage_points(
            content, excluded + [s for point in key_points for s in point["spans"]],
        )
        if supplements:
            key_points = _merge_key_points([key_points, supplements])
    recovery["supplemented"] = len(supplements)
    recovery["point_origins"] = {
        "model_pointer": len((extracted_texts & native_texts) - proposed_texts),
        "model_statement": len(extracted_texts & proposed_texts),
        "model_selection": len((extracted_texts & selected_texts) - proposed_texts - native_texts),
        "model_retry": len((extracted_texts & retry_texts) - proposed_texts - selected_texts - native_texts),
        "local_repair": len(extracted_texts - proposed_texts - selected_texts - retry_texts - native_texts),
        "local_supplement": len(key_points) - len(extracted_texts),
    }
    ensure_job_active()
    questions = list(dict.fromkeys(item[2] for item in extracted if item[2]))
    quality_issues = [
        {**issue, "code": "chunk_" + issue["code"]} for issue in evidence_issues
    ]
    quality_issues.extend(semantic_issues)
    if unverified:
        quality_issues.append({
            "code": "unverified_chunk_point", "path": "key_points",
            "message": "未能定位原文的重点未进入大纲和引用", "severity": "warning",
        })
    if len(questions) > 1:
        quality_issues.append({
            "code": "conflicting_chunk_main_questions",
            "path": "main_question",
            "message": "不同文本块返回了不同主问题，已保留候选并交由整篇归并核对",
            "severity": "warning",
        })
    main_question = questions[0] if questions else ""
    markdown = ""
    title = ""
    # A true quote alone does not justify its association with arbitrary nodes.
    # Keep weaker mappings in the pending review contract, off the rendered graph.
    supported = _supported_relations(relations)
    reduction = {}
    truncated_reductions = 0
    if llm is not None and concepts:
        def invoke(prompt, *, final=False):
            nonlocal truncated_reductions
            ensure_job_active()
            try:
                if final:
                    return invoke_structured(prompt, llm=llm, retries=1, array_key="order")
                return invoke_structured(prompt, llm=llm, retries=1)
            except OutputTruncated:
                truncated_reductions += 1
                return None

        layered = bool(recovery["direct_windows"] or recovery.get("native_windows"))
        template = _REDUCE_PROMPT
        if layered:
            template = (layered_extraction.NATIVE_REDUCE
                        if native_extraction.enabled(llm, config.NATIVE_EXTRACTION_MODELS)
                        else layered_extraction.REDUCE)
        prompt, reduction, allowed = reduce_prompt(
            candidates(concepts, supported, key_points), chunks=len(chunks),
            template=template,
            directives=directives, budget=budget, invoke=invoke, dense_ids=layered,
        )
        data = restore_order_ids(invoke(prompt, final=layered), reduction.get("point_aliases"))
        ensure_job_active()
        if isinstance(data, dict):
            title = str(data.get("title") or "").strip()
            main_question = str(data.get("main_question") or main_question).strip()
            if layered:
                additions = layered_extraction.explicit_links(data, allowed, extracted_points)
                if additions[1]:
                    concepts, relations = _merge_extractions([(concepts, relations), additions])
                    supported = _supported_relations(relations)
        if layered:
            enumerations = layered_extraction.memberships(extracted_points)
            if enumerations[1]:
                concepts, relations = _merge_extractions([(concepts, relations), enumerations])
                supported = _supported_relations(relations)
            reduction["enumerated_links"] = len(enumerations[1])
        chosen_ids, extra_ids = point_order(
            data, allowed, key_points, limit=8 if layered else 16, balanced=layered,
        )
        if len(chosen_ids) < 3 and len(chunks) >= 4 and len(key_points) >= 12:
            retry_prompt, visible = order_retry(key_points, allowed, budget, directives)
            if retry_prompt:
                retry = invoke(retry_prompt, final=True)
                ensure_job_active()
                mapped = retry_order(retry, visible, key_points)
                if len(mapped) > len(chosen_ids):
                    chosen_ids, extra_ids = point_order({"order": mapped}, allowed, key_points, limit=6, balanced=layered)
                    reduction["order_quote_match"] = any(
                        isinstance(item, str) and len(item) >= 12 for item in retry["order"]
                    )
                reduction["ordering_retry"] = True
        plan = {"order": chosen_ids + extra_ids}
        if boundary_points and not incomplete_chunks:
            present = {p["text"] for p in key_points}
            extra = [p for p in boundary_points if p["text"] not in present]
            previous = len(key_points)
            key_points = _merge_key_points([key_points, extra])
            recovery["point_origins"]["boundary_repair"] = len(key_points) - previous
        # Resolve all model P references before expanding or deduplicating articles.
        if not incomplete_chunks:
            key_points, conditions = sourced_outline.protect(content, key_points)
            key_points = [*key_points, *conditions]
            recovery["supplemented"] += len(conditions)
            recovery["point_origins"]["local_supplement"] += len(conditions)
        markdown, displayed = render_outline(plan, allowed, key_points)
        key_points = _merge_key_points([key_points])
        chosen = len(chosen_ids)
        reduction.update(ordered_points=chosen, ordered_ids=chosen_ids,
                         local_order_ids=extra_ids, displayed_points=displayed)
        reduction["truncated"] = truncated_reductions
        if reduction["fallback_groups"] or reduction["oversize_rows"] or not chosen:
            quality_issues.append({
                "code": "reduce_display_fallback", "path": "summary",
                "message": "部分候选未能按模型顺序归并，已保留可定位的分段依据", "severity": "warning",
            })
    if is_placeholder(main_question):
        main_question = ""
    if llm is not None and re.search("[一-鿿]", content):
        # Prefer primary evidence. Locally supplemented statements must not validate a premise.
        priority = reduction.get("ordered_ids", [])
        primary = {f"P{i}": p for i, p in enumerate(extracted_points)}
        keys = dict.fromkeys([*priority, *primary])
        spans = [s for key in keys if key in primary for s in primary[key]["spans"]]
        main_question, origin = question_grounding.ground(main_question, title, content, spans, llm=llm)
        reduction["question_origin"] = origin
    # Keep IDs stable between Mermaid, node_payloads and the validated contract.
    # Only source-verified edges can reach the rendered graph.
    mermaid, fallback_markdown = _fallback_mermaid(concepts, supported)
    markdown = markdown or fallback_markdown
    node_payloads = []
    node_ids = {
        concept["label"].strip(): f"N{index}"
        for index, concept in enumerate(concepts)
    }
    relation_by_source: dict[str, list[dict]] = {}
    for relation in supported:
        source_id = node_ids.get(relation.get("from", "").strip())
        target_id = node_ids.get(relation.get("to", "").strip())
        if not source_id or not target_id or source_id == target_id:
            continue
        relation_by_source.setdefault(source_id, []).append({"id": target_id, **relation})
    for index, concept in enumerate(concepts):
        node_id = f"N{index}"
        outgoing = relation_by_source.get(node_id, [])
        node_payloads.append({
            "id": node_id,
            "label": concept["label"],
            "note": concept.get("note", "") or "；".join(_evidence_values(concept.get("evidence"))) or (
                "；".join(_evidence_values(outgoing[0].get("evidence"))) if outgoing else ""
            ),
            "node_type": concept.get("node_type", "concept"),
            "parent_id": "",
            "related_nodes": [item["id"] for item in outgoing],
            "evidence": "；".join(dict.fromkeys([
                *_evidence_values(concept.get("evidence")),
                *(quote for item in outgoing for quote in _evidence_values(item.get("evidence"))),
            ])),
            "relation_type": outgoing[0].get("relation_type", "related") if outgoing else "related",
            "order_index": index,
        })
    contract_relations = []
    for index, relation in enumerate(relations):
        source_id = node_ids.get(relation.get("from", "").strip())
        target_id = node_ids.get(relation.get("to", "").strip())
        if not source_id or not target_id or source_id == target_id:
            continue
        relation_type = relation.get("relation_type", "related")
        contract_relations.append({
            "id": f"rel-{index + 1}",
            "from": source_id,
            "to": target_id,
            "relation_type": relation_type,
            "directed": relation_type not in {"contrasts", "related", "contrast"},
            "review_status": "pending",
            "evidence": relation["spans"],
        })
    contract_nodes = []
    for index, concept in enumerate(concepts):
        contract_nodes.append({
            "id": f"N{index}",
            "label": concept["label"],
            "note": concept.get("note", ""),
            "node_type": concept.get("node_type", "concept"),
            "evidence": concept["spans"],
        })
    for point in key_points:
        point["evidence"] = point.pop("spans", [])
    knowledge_contract = {
        "schema_version": "knowledge-contract/v1",
        "main_question": main_question,
        "key_points": key_points,
        "nodes": contract_nodes,
        "relations": contract_relations,
        "sources": [],
        "quality_issues": quality_issues,
    }
    knowledge_contract, contract_issues = validate_knowledge_contract(knowledge_contract, content)
    if llm is not None and key_points:
        markdown = supplement_outline(markdown, knowledge_contract["nodes"], content)
    for issue in contract_issues:
        if issue not in knowledge_contract["quality_issues"]:
            knowledge_contract["quality_issues"].append(issue)
    detail = _embed_chunks(chunks)
    return {
        "mermaid": mermaid,
        "markdown": markdown,
        "title": title,
        "node_payloads": node_payloads,
        "knowledge_contract": knowledge_contract,
        "chunks": chunks,
        "embedding_space": detail["space"] if detail["semantic_available"] else None,
        "embedding_status": detail["backend"],
        "concepts": concepts,
        "relations": relations,
        "report": {
            "tier": "M",
            "token_budget": budget.report(),
            "reduction": reduction,
            "extraction_recovery": recovery,
            "semantic_repairs": len(semantic_issues),
            "chunks": len(chunks),
            "source_chars": len(content),
            "overlap_chars": sum(len(chunk["text"]) for chunk in chunks) - len(content),
            "invalid_chunk_evidence": len(evidence_issues),
            "unverified_points": unverified,
            "withheld_relations": len(relations) - len(supported),
            "key_points": len(key_points),
            "concepts": len(contract_nodes),
            "relations": len(contract_relations),
            "unresolved_relations": len(relations) - len(contract_relations),
            "incomplete_chunks": incomplete_chunks,
            "display_limited": len(concepts) > 80 or len(relations) > 80 or len(key_points) > 80,
            "quality_issues": len(knowledge_contract["quality_issues"]),
        },
    }


def prepare_book_payload(
    content: str,
    llm=None,
    selected_indices: list[int] | None = None,
    directives: str = "",
) -> dict:
    ensure_job_active()
    chapters = detect_chapters(content)
    selected = select_chapters(chapters, selected_indices)
    ensure_job_active()
    chapter_payloads = []
    for chapter in selected:
        ensure_job_active()
        result = map_reduce(chapter["text"], llm=llm, directives=directives)
        ensure_job_active()
        chapter_payloads.append({
            **result,
            "title": chapter["title"],
            "text": chapter["text"],
            "char_start": chapter["char_start"],
            "char_end": chapter["char_end"],
        })
    lines = ["graph TD"]
    for index, chapter in enumerate(chapter_payloads):
        safe = chapter["title"].replace('"', "'")[:40]
        lines.append(f'    C{index}["{safe}"]')
    markdown = "\n".join(f"## {c['title']}" for c in chapter_payloads)
    chapter_contracts = [chapter.get("knowledge_contract") or {} for chapter in chapter_payloads]
    questions = list(dict.fromkeys(
        str(contract.get("main_question") or "").strip()
        for contract in chapter_contracts
        if str(contract.get("main_question") or "").strip()
    ))
    book_key_points = []
    for chapter_index, contract in enumerate(chapter_contracts):
        for point_index, point in enumerate(contract.get("key_points") or []):
            if isinstance(point, dict):
                offset = chapter_payloads[chapter_index]["char_start"]
                evidence = [
                    {**span, "start": span["start"] + offset, "end": span["end"] + offset}
                    if isinstance(span, dict) and span.get("valid") else span
                    for span in point.get("evidence", [])
                ]
                book_key_points.append({
                    **point, "id": f"ch{chapter_index + 1}-{point.get('id') or point_index + 1}",
                    "evidence": evidence,
                })
    knowledge_contract = {
        "schema_version": "knowledge-contract/v1",
        "main_question": questions[0] if len(questions) == 1 else "",
        "key_points": book_key_points,
        "nodes": [],
        "relations": [],
        "sources": [],
        "quality_issues": [
            issue
            for contract in chapter_contracts
            for issue in contract.get("quality_issues", [])
            if isinstance(issue, dict)
        ],
    }
    if len(questions) > 1:
        knowledge_contract["quality_issues"].append({
            "code": "conflicting_chapter_main_questions",
            "path": "main_question",
            "message": "章节的主问题不一致，母图保留空值并要求人工审核",
            "severity": "warning",
        })
    return {
        "mermaid": "\n".join(lines),
        "markdown": markdown,
        "title": "全书章节脉络",
        "chapter_payloads": chapter_payloads,
        "knowledge_contract": knowledge_contract,
        "report": {
            "tier": "L",
            "token_budget": model_budget(llm).report(),
            "reduction_groups": sum(c["report"]["reduction"].get("groups", 0) for c in chapter_payloads),
            "partial": any(c["report"].get("partial") for c in chapter_payloads),
            "chapters": len(chapter_payloads),
            "total_chapters": len(chapters),
            "source_chars": sum(len(chapter["text"]) for chapter in chapter_payloads),
            "quality_issues": len(knowledge_contract["quality_issues"]),
            "incomplete_chapters": [
                c["title"] for c in chapter_payloads if c["report"].get("incomplete_chunks")
            ],
            "chunks": sum(len(c["chunks"]) for c in chapter_payloads),
        },
    }


def create_book_subgraphs(mother_graph_id: str, chapter_payloads: list[dict]) -> list[dict]:
    from app.memory.repos.source_span_repo import bind_chapter_source
    created = []
    for payload in chapter_payloads:
        chapter_text = payload.get("text", "")
        raw_contract = dict(payload.get("knowledge_contract") or {})
        raw_nodes = raw_contract.get("nodes") or payload.get("node_payloads", [])
        raw_nodes = raw_nodes if isinstance(raw_nodes, list) else []
        raw_contract["nodes"] = raw_nodes
        raw_contract.setdefault("main_question", "")
        raw_contract.setdefault("key_points", [])
        raw_contract.setdefault("relations", [])
        raw_contract.setdefault("sources", [])
        raw_contract.setdefault("schema_version", "knowledge-contract/v1")
        validated_contract, issues = validate_knowledge_contract(raw_contract, chapter_text)
        seen_node_ids: set[str] = set()
        duplicate_node_ids: set[str] = set()
        for node in raw_nodes:
            if not isinstance(node, dict):
                continue
            node_id = str(node.get("id") or node.get("mentionId") or "").strip()
            if node_id in seen_node_ids:
                duplicate_node_ids.add(node_id)
            if node_id:
                seen_node_ids.add(node_id)
        candidates = []
        for node in raw_nodes:
            if not isinstance(node, dict) or str(node.get("id") or node.get("mentionId") or "").strip() in duplicate_node_ids:
                continue
            candidates.append({
                **node,
                "evidence": "；".join(_evidence_values(node.get("evidence"))),
            })
        normalized_nodes = normalize_node_payloads(break_hierarchy_cycles(candidates))
        graph_id = repository.create_graph(
            title=payload["title"],
            description="长文档章节子图",
            graph_type="auto",
            mermaid_code=payload.get("mermaid", ""),
            markdown_outline=payload.get("markdown", ""),
            raw_content=chapter_text,
            source_type="long_text",
            source_name=payload["title"],
            parent_graph_id=mother_graph_id,
        )
        bound = bind_chapter_source(graph_id, payload.get("char_start"), payload.get("char_end"))
        if not bound:
            from app.services.jobs import current_job

            job = current_job()
            if isinstance(job, dict) and job.get("_persisted") is True:
                raise ValueError("章节原文范围无法绑定到固定资料版本，已保留未完成图谱供核对")
        assigned_ids = [uuid.uuid4().hex[:12] for _ in normalized_nodes]
        id_map = {
            str(node.get("id") or "").strip(): assigned_ids[index]
            for index, node in enumerate(normalized_nodes)
            if str(node.get("id") or "").strip()
        }
        stored_nodes = []
        for index, node in enumerate(normalized_nodes):
            parent = str(node.get("parent_id") or "").strip()
            stored_nodes.append({
                "id": assigned_ids[index],
                "label": node.get("label", ""),
                "note": node.get("note", ""),
                "node_type": node.get("node_type", "concept"),
                "parent_id": id_map.get(parent) if parent else None,
                "related_nodes": [],
                "order_index": int(node.get("order_index", index)),
                "created_by": "agent",
                "relation_type": node.get("relation_type", "related"),
                "relation_status": "pending",
                "evidence": node.get("evidence", ""),
            })
        invalid_relation_indices = relation_indices_with_blocking_issues(issues)
        stored_relations = []
        for relation_index, relation in enumerate(validated_contract.get("relations", [])):
            if int(relation.get("contract_index", relation_index)) in invalid_relation_indices:
                continue
            source_id = str(relation.get("from") or "")
            target_id = str(relation.get("to") or "")
            if source_id in duplicate_node_ids or target_id in duplicate_node_ids:
                continue
            from_id = id_map.get(source_id)
            to_id = id_map.get(target_id)
            evidence = relation.get("evidence") or []
            if not from_id or not to_id or from_id == to_id or any(not item.get("valid") for item in evidence):
                continue
            stored_relations.append({
                "from_node_id": from_id,
                "to_node_id": to_id,
                "relation_type": relation.get("relation_type", "related"),
                "directed": bool(relation.get("directed", True)),
                "evidence": evidence,
                "review_status": "pending",
            })
        # related_nodes is a legacy neighbor index, not an independent source
        # of graph facts. Keep it aligned with only the typed edges that passed
        # source and endpoint validation above.
        adjacency: dict[str, set[str]] = {}
        for relation in stored_relations:
            source_node = relation["from_node_id"]
            target_node = relation["to_node_id"]
            adjacency.setdefault(source_node, set()).add(target_node)
            adjacency.setdefault(target_node, set()).add(source_node)
        for node in stored_nodes:
            node["related_nodes"] = sorted(adjacency.get(node["id"], set()))
        chapter_graph = repository.get_graph(graph_id) or {}
        validated_contract["sources"] = [{
            "source_id": chapter_graph.get("source_id"),
            "source_version_id": chapter_graph.get("source_version_id"),
        }]
        repository.save_graph_structure(graph_id, stored_nodes, stored_relations, validated_contract)
        if payload.get("chunks"):
            repository.save_content_chunks(graph_id, payload["chunks"])
        created.append({
            "graph_id": graph_id,
            "title": payload["title"],
            "chunks": len(payload.get("chunks", [])),
            "concepts": len(payload.get("node_payloads", [])),
        })
    return created
