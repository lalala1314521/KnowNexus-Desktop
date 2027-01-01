"""脉络图生成 + 落库 service：解析 → 分层生成 → 校验 → 保存。

确定性生成管线的唯一入口：
- 显式命令路径（parse_file / parse_url）经 nodes.generate_graph_node + save_graph_node 调用；
- ReAct 路径经 tools.react_tools.tool_generate_graph 组合调用。
"""

import copy
import hashlib
import inspect
import json
import re
import time
import uuid
from functools import wraps

from app.config import config
from app.logging_config import get_logger
from app.graph.mermaid_parser import parse_graph_structure
from app.memory import repository
from app.memory.repository import (
    create_graph as repo_create_graph,
    save_content_chunks,
)
from app.memory.embeddings import embed_texts, embed_texts_detailed
from app.memory.repos import generation_cache_repo
from app.services import sourced_outline, generation_guards
from app.services.model_tier import model_tier
from app.services.sourced_outline import READ as GRAPH_GEN_PROMPT
from app.services import evidence_context, evidence_selection, generation_cache, question_grounding
from app.services.chunking import chunk_content, classify_content
from app.services.llm import (
    clear_last_llm_error,
    generation_requests,
    generation_stop_reason,
    estimate_tokens,
    get_fast_llm,
    get_last_llm_error,
    get_llm,
    invoke_safe,
    invoke_structured,
)
from app.services.longtext import (
    create_book_subgraphs,
    extraction_chunks,
    map_reduce,
    prepare_book_payload,
)
from app.services.token_budget import BudgetExceeded, OutputTruncated, message_text, model_budget
from app.services.mermaid import repair_instruction, validate_mermaid
from app.services.knowledge_contract import (
    KNOWLEDGE_CONTRACT_VERSION,
    break_hierarchy_cycles,
    normalize_node_payloads,
    relation_indices_with_blocking_issues,
    validate_knowledge_contract,
)
from app.services.relation_claim_pipeline import RelationClaimError, generate_source_first_relations
from app.services.source_storage import ensure_generation_source
from app.services.model_profiles import model_available
from app.services.jobs import (
    JobCancelled,
    JobTimeout,
    begin_generation_commit,
    current_job,
    ensure_no_committed_graph,
    ensure_job_active,
    record_generation_saved,
    record_persisted_graph_id,
)

logger = get_logger("services.graph_generation")


def _record_graph_save_stage(function):
    @wraps(function)
    def wrapped(*args, **kwargs):
        from app.services.generation_observability import recording_stage

        with recording_stage("save"):
            return function(*args, **kwargs)

    return wrapped


def _record_graph_generate_stage(function):
    @wraps(function)
    def wrapped(*args, **kwargs):
        from app.services.generation_observability import recording_stage

        try:
            with recording_stage("generate"):
                return function(*args, **kwargs)
        except BudgetExceeded as exc:
            return {"error": str(exc), "generation_cache": {"status": "bypass", "reason": "token_budget"}}

    return wrapped

_MERMAID_RE = re.compile(r"```mermaid\s*\n(.*?)```", re.DOTALL)
_MARKDOWN_RE = re.compile(r"【Markdown大纲】:\s*\n(.*?)(?=【|\Z)", re.DOTALL)
# 【节点数据】多种格式：代码块包裹 / 单行数组 / 带冒号变体
_NODE_PAYLOADS_FENCED_RE = re.compile(
    r"【节点数据】\s*[:：]?\s*\n?```(?:json)?\s*\n(\[.*?\])\s*```", re.DOTALL
)
_NODE_PAYLOADS_INLINE_RE = re.compile(
    r"【节点数据】\s*[:：]?\s*\n?(\[[^\n]*?\])", re.DOTALL
)


def _find_json_array(text: str) -> str | None:
    """按括号配平找到文本中第一个 JSON 数组子串（跳过字符串内的括号）。"""
    start = text.find("[")
    if start == -1:
        return None
    depth = 0
    in_string = False
    escape = False
    for i in range(start, len(text)):
        ch = text[i]
        if in_string:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return text[start:i + 1]
    return None


def _extract_node_payloads(text: str) -> str:
    """鲁棒地提取节点数据 JSON 数组，兼容 LLM 输出格式漂移。"""
    candidates: list[str] = []
    for pattern in (_NODE_PAYLOADS_FENCED_RE, _NODE_PAYLOADS_INLINE_RE):
        m = pattern.search(text)
        if m:
            candidates.append(m.group(1))
    anchor = re.search(r"【节点数据】", text)
    if anchor:
        arr = _find_json_array(text[anchor.end():])
        if arr:
            candidates.append(arr)
    arr = _find_json_array(text)
    if arr:
        candidates.append(arr)
    for candidate in candidates:
        try:
            payloads = json.loads(candidate)
            if (isinstance(payloads, list) and payloads
                    and isinstance(payloads[0], dict) and "label" in payloads[0]):
                return json.dumps(payloads, ensure_ascii=False)
        except Exception:
            continue
    return ""


def _extract_knowledge_contract(text: str, node_payloads: str = "") -> dict:
    """Read the explicit contract; adapt legacy node output without inventing facts."""
    anchor = re.search(r"【知识合同】\s*[:：]?", text)
    if anchor:
        tail = text[anchor.end():]
        fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", tail, re.DOTALL | re.IGNORECASE)
        if fenced:
            try:
                payload = json.loads(fenced.group(1))
                if isinstance(payload, dict):
                    return payload
            except (json.JSONDecodeError, TypeError):
                pass
        start = tail.find("{")
        if start >= 0:
            depth = 0
            in_string = False
            escaped = False
            for index in range(start, len(tail)):
                char = tail[index]
                if in_string:
                    if escaped:
                        escaped = False
                    elif char == "\\":
                        escaped = True
                    elif char == '"':
                        in_string = False
                    continue
                if char == '"':
                    in_string = True
                elif char == "{":
                    depth += 1
                elif char == "}":
                    depth -= 1
                    if depth == 0:
                        try:
                            payload = json.loads(tail[start:index + 1])
                            if isinstance(payload, dict):
                                return payload
                        except (json.JSONDecodeError, TypeError):
                            break
    try:
        nodes = json.loads(node_payloads) if node_payloads else []
        nodes = nodes if isinstance(nodes, list) else []
    except (json.JSONDecodeError, TypeError):
        nodes = []
    relations = []
    untyped_links = []
    for node in nodes:
        if not isinstance(node, dict):
            continue
        for target in node.get("related_nodes") or []:
            raw_relation_type = str(node.get("relation_type") or "").strip()
            if not raw_relation_type:
                untyped_links.append({
                    "code": "legacy_untyped_relation_not_promoted",
                    "path": f"nodes[{node.get('id') or ''}].related_nodes",
                    "message": "旧格式只提供 related_nodes，缺少明确关系类型；候选未自动保存为图边",
                    "severity": "warning",
                    "candidate": {"from": str(node.get("id") or ""), "to": str(target)},
                })
                continue
            evidence = str(node.get("evidence") or "").strip()
            relation_type = raw_relation_type.lower()
            relations.append({
                "from": str(node.get("id") or ""),
                "to": str(target),
                "relation_type": relation_type,
                "directed": relation_type not in {"contrast", "related", "对比", "区别"},
                "review_status": node.get("relation_status") or "pending",
                "evidence": [{"quote": quote.strip()} for quote in evidence.split("；") if quote.strip()],
            })
    return {
        "schema_version": KNOWLEDGE_CONTRACT_VERSION,
        "main_question": "",
        "key_points": [],
        "nodes": nodes,
        "relations": relations,
        "sources": [],
        "quality_issues": [{
            "code": "legacy_contract_adapter",
            "path": "$",
            "message": "模型未返回知识合同；已保留旧节点输出供人工核对",
            "severity": "warning",
        }, *untyped_links],
    }


def _extract_graph_output(text: str, content: str = "") -> dict:
    """从 LLM 生成文本中提取 mermaid / markdown / 节点数据。"""
    mermaid = ""
    markdown = ""
    mermaid_match = _MERMAID_RE.search(text)
    if mermaid_match:
        mermaid = mermaid_match.group(1).strip()
    md_match = _MARKDOWN_RE.search(text)
    if md_match:
        markdown = md_match.group(1).strip()
    elif not mermaid:
        markdown = text.strip()
    node_payloads = _extract_node_payloads(text)
    return {
        "graph_mermaid": mermaid,
        "graph_markdown": markdown,
        "node_payloads": node_payloads,
        "knowledge_contract": _extract_knowledge_contract(text, node_payloads),
    }


def _invoke_text(llm, prompt: str) -> str:
    from langchain_core.messages import HumanMessage

    if llm is None:
        return ""
    try:
        response = invoke_safe(llm, [HumanMessage(content=prompt)], context="graph_gen")
        return message_text(response)
    except (BudgetExceeded, OutputTruncated, JobCancelled, JobTimeout):
        raise
    except Exception as exc:
        logger.exception("单次生成 LLM 调用失败: %s", exc)
        return ""


def _single_prompt(content: str, directives: str, budget=None) -> str:
    limit = sourced_outline.card_limit(budget) if budget is not None else 32
    return sourced_outline.prompt(content, directives, limit=limit)


def _generate_single_shot(content: str, output_format: str, llm, directives: str = "") -> dict:
    """One reading pass. Reject partial JSON and build both views from verified offsets."""
    if len(content) > config.MAX_CONTENT_LENGTH:
        return {"error": "正文超过单次提取上限，请分段生成"}

    def read(prompt):
        text = _invoke_text(llm, prompt)
        if not text or not text.strip():
            return None
        text = text.strip()
        if text.startswith("```") and text.endswith("```"):
            text = text[3:-3].strip().removeprefix("json").strip()
        try:
            return json.loads(text)
        except (ValueError, RecursionError):
            # Older providers sometimes wrap a complete contract in section markers.
            # Read only its evidence-bound data. Never accept generated views or edges.
            return _extract_knowledge_contract(text) if "【知识合同】" in text else None

    result = sourced_outline.generate(
        content, [{"text": content, "char_start": 0}], directives, model_budget(llm), read, single=True,
    )
    if result.get("error"):
        return {"error": get_last_llm_error() or result["error"]}
    return {
        "graph_mermaid": result["mermaid"] if output_format != "markdown" else "",
        "graph_markdown": result["markdown"] if output_format != "mermaid" else "",
        "node_payloads": json.dumps(result["node_payloads"], ensure_ascii=False),
        "knowledge_contract": result["knowledge_contract"],
        "long_text_report": result["report"],
    }


def _enrich_node_payloads(mermaid: str, content: str, llm) -> str:
    """从 Mermaid + 源内容用一次 LLM 调用补全节点详情 JSON 数组。"""
    if llm is None or not mermaid or len(mermaid) + len(content) > config.MAX_CONTENT_LENGTH:
        return ""
    prompt = (
        "下面是已生成的 Mermaid 脉络图与源内容。请为图中的每个节点补充详情，"
        "输出 JSON 对象 {{\"nodes\": [...]}}，nodes 为数组，每项字段："
        "id(与 Mermaid 一致或自增), label(节点文本), "
        "note(1-3 句具体解释/适用条件/关键例子，不能为空), "
        "evidence(支持该节点的原文短摘录，没有依据则留空), "
        "node_type(question/concept/method/case/formula/conclusion/source), "
        "parent_id(本图内父节点 id 或空串), related_nodes(本图内关联 id 列表)。"
        "只输出 JSON。\n\nMermaid:\n{mermaid}\n\n源内容:\n{content}"
    )
    prompt = prompt.format(mermaid=mermaid, content=content)
    if not model_budget(llm).fits(prompt):
        return ""
    data = invoke_structured(
        prompt,
        llm=llm,
        retries=1,
    )
    if not isinstance(data, dict):
        return ""
    nodes = data.get("nodes")
    if isinstance(nodes, list) and nodes:
        return json.dumps(nodes, ensure_ascii=False)
    return ""


def _detect_graph_type(mermaid: str) -> str:
    if not mermaid:
        return "markdown"
    lower = mermaid.lower()
    if "flowchart" in lower:
        return "mermaid_flow"
    if "mindmap" in lower:
        return "mermaid_mindmap"
    return "mermaid_tree"


def _generate_source_bound_relation_candidates(result: dict, content: str, llm) -> None:
    """Add source-bound relation suggestions and keep every edge reviewable.

    Relation audit is intentionally not a generation gate: valid candidates stay
    visible for a person to confirm or reject. Structural IDs, relation type,
    endpoint and exact source evidence validation remain enforced downstream.
    """
    contract = dict(result.get("knowledge_contract") or {})
    nodes = contract.get("nodes") if isinstance(contract.get("nodes"), list) else []
    if not nodes and result.get("node_payloads"):
        try:
            parsed = json.loads(result["node_payloads"])
            nodes = parsed if isinstance(parsed, list) else []
        except (json.JSONDecodeError, TypeError):
            nodes = []
    if nodes and not contract.get("nodes"):
        contract["nodes"] = nodes

    original_relations = contract.get("relations") if isinstance(contract.get("relations"), list) else []
    from app.services.jobs import current_job

    active_job = current_job()
    if isinstance(active_job, dict) and active_job.get("deadline_at") is not None:
        remaining = float(active_job["deadline_at"]) - time.time()
        if remaining < 45.0:
            logger.warning("任务剩余时间不足 (%.1fs)，跳过二次源文关系抽取并保留已生成脉络", remaining)
            contract["relations"] = [
                {**relation, "review_status": "pending"}
                for relation in original_relations if isinstance(relation, dict)
            ]
            contract["relation_generation"] = {"status": "skipped_budget"}
            result["knowledge_contract"] = contract
            return

    try:
        from app.services import fact_cards

        strict = model_tier(llm) == "standard"
        projection = (strict and result.get("long_text_tier") == "M" and not original_relations
                      and nodes and all(n.get("fact_id") for n in nodes))
        if projection:
            cards, nodes = fact_cards.organize(nodes, llm)
        generated = generate_source_first_relations(
            content,
            nodes,
            llm=llm,
            include_source_endpoints=True,
            require_explicit_type_cue=strict,
            strict_direction=strict,
            bind_reading_cards=strict and result.get("long_text_tier") == "M",
        )
        if projection:
            cards, nodes = fact_cards.separate_proven(cards, nodes, generated)
            generated = fact_cards.project(nodes, generated)
            contract["key_points"] = fact_cards.bind_points(contract["key_points"], cards)
            nodes = cards
    except JobCancelled:
        raise
    except Exception as exc:
        logger.warning("源文关系候选生成失败，保留原候选待审核: %s", exc)
        contract["relations"] = [
            {**relation, "review_status": "pending"}
            for relation in original_relations if isinstance(relation, dict)
        ]
        issues = contract.get("quality_issues")
        if not isinstance(issues, list):
            issues = []
        issues.append({
            "code": "source_first_relation_generation_failed",
            "path": "relations",
            "message": "源文关系建议生成失败；现有关系保留为待审核候选",
            "severity": "warning",
        })
        contract["quality_issues"] = issues
        contract["relation_generation"] = {"status": "failed"}
        result["knowledge_contract"] = contract
        return

    relation_nodes = [node for node in nodes if isinstance(node, dict)]
    known_ids = {str(node.get("id") or "") for node in relation_nodes}
    relation_nodes.extend(
        node for node in generated.get("endpoint_nodes", [])
        if isinstance(node, dict) and str(node.get("id") or "") not in known_ids
    )
    contract["nodes"] = relation_nodes
    source_relations = [
        relation for relation in generated.get("relations", []) if isinstance(relation, dict)
    ]
    contract["relations"] = _merge_pending_relation_candidates(source_relations, original_relations)
    issues = contract.get("quality_issues")
    if not isinstance(issues, list):
        issues = []
    issues.extend(
        issue for issue in generated.get("quality_issues", [])
        if isinstance(issue, dict) and issue not in issues
    )
    contract["quality_issues"] = issues
    contract["relation_generation"] = {
        "status": "partial" if generated.get("partial") else "completed",
        "strategy": generated.get("strategy", "source_first_v1"),
        "claims_extracted": int(generated.get("claims_extracted") or 0),
        "claims_mapped": int(generated.get("claims_mapped") or 0),
        "claims_skipped": int(generated.get("claims_skipped") or 0),
        "source_first_candidate_count": len(source_relations),
        "candidate_count": len(contract["relations"]),
        "preserved_existing_candidate_count": max(0, len(contract["relations"]) - len(source_relations)),
        "claim_audit": generated.get("claim_audit", []),
    }
    result["knowledge_contract"] = contract
    result["node_payloads"] = json.dumps(relation_nodes, ensure_ascii=False)
    report = result.get("long_text_report")
    if isinstance(report, dict):
        report.update(concepts=len(relation_nodes), relations=len(contract["relations"]),
                      relation_status=contract["relation_generation"]["status"])
    if projection and isinstance(report, dict):
        report["reading_facts"] = sum(len(n["fact_ids"]) for n in relation_nodes)
        report["grouped_cards"] = sum(len(n["fact_ids"]) > 1 for n in relation_nodes)
        incident = {r[k] for r in contract["relations"] for k in ("from", "to")}
        report["isolated_cards"] = sum(n["id"] not in incident for n in relation_nodes)
        report["paired_facts"] = len({f for r in contract["relations"] for pair in r.get("fact_pairs", []) for f in pair})
    if (source_relations or projection) and result.get("graph_mermaid") and not original_relations:
        # Reuse the same evidence-checked candidates in the exported diagram.
        # Use local rendering IDs so provider-supplied IDs cannot become syntax.
        from app.services.contract_graph_generation import render_contract_graph
        aliases = {n["id"]: f"N{i}" for i, n in enumerate(relation_nodes)}
        diagram = {
            "nodes": [{"id": aliases[n["id"]], "label": n["label"]} for n in relation_nodes],
            "relations": [
                {"from": aliases[r["from"]], "to": aliases[r["to"]], "directed": r.get("directed", True)}
                for r in source_relations if r.get("from") in aliases and r.get("to") in aliases
            ],
        }
        if diagram["relations"] or projection:
            result["graph_mermaid"] = render_contract_graph(diagram)[0]


def _merge_pending_relation_candidates(
    source_relations: list[dict], existing_relations: list[dict]
) -> list[dict]:
    """Union generated suggestions by endpoint/type identity without auto-confirming."""
    merged: list[dict] = []
    positions: dict[tuple[str, str, str, bool], int] = {}
    ids: set[str] = set()
    for index, raw in enumerate([*source_relations, *existing_relations]):
        relation = {**raw, "review_status": "pending"}
        from_id = str(relation.get("from") or relation.get("from_node_id") or "")
        to_id = str(relation.get("to") or relation.get("to_node_id") or "")
        relation_type = str(relation.get("relation_type") or relation.get("type") or "related").strip().lower()
        directed = relation.get("directed")
        if not isinstance(directed, bool):
            directed = relation_type not in {"contrast", "related"}
        if not directed and to_id < from_id:
            from_id, to_id = to_id, from_id
        identity = (from_id, to_id, relation_type, directed)
        existing_index = positions.get(identity)
        if existing_index is not None:
            current = merged[existing_index]
            evidence = []
            for candidate in (current, relation):
                items = candidate.get("evidence") or []
                for item in items if isinstance(items, list) else [items]:
                    span = item if isinstance(item, dict) else {"quote": str(item)}
                    key = (span.get("quote"), span.get("start"), span.get("end"))
                    if not any((e.get("quote"), e.get("start"), e.get("end")) == key for e in evidence):
                        evidence.append(span)
            current["evidence"] = evidence
            continue
        relation_id = str(relation.get("id") or "").strip()
        if relation_id and relation_id in ids:
            suffix = 2
            candidate_id = f"{relation_id}-candidate-{index + 1}"
            while candidate_id in ids:
                suffix += 1
                candidate_id = f"{relation_id}-candidate-{index + 1}-{suffix}"
            relation["id"] = candidate_id
            relation_id = candidate_id
        if relation_id:
            ids.add(relation_id)
        positions[identity] = len(merged)
        merged.append(relation)
    return merged


def _generation_pipeline_fingerprint() -> str | None:
    """Fingerprint generation prompts, validators, extraction code and chunk policy."""
    try:
        from app.graph import mermaid_parser
        from app.prompts import relation_claims
        from app.services import card_relations, concept_alignment, concept_witness, fact_cards, question_grounding
        from app.memory import source_structure
        from app.services import hierarchical_reduce, knowledge_contract, layered_extraction, native_extraction, token_budget
        from app.services import chunking as chunking_service
        from app.services import llm as llm_service
        from app.services import longtext as longtext_service, structure_windows
        from app.services import relation_claim_pipeline as relation_service
        from app.services import contract_graph_generation as contract_renderer

        functions = (
            _extract_graph_output,
            _single_prompt,
            _generate_single_shot,
            sourced_outline.generate,
            _directives,
            sourced_outline.prompt,
            sourced_outline.card_limit,
            sourced_outline._reading_parts,
            sourced_outline._section_parts,
            sourced_outline._uncovered_sections,
            sourced_outline._missed_ranges,
            sourced_outline._bibliography,
            sourced_outline._reading_prompt,
            sourced_outline._balanced_window,
            sourced_outline._focus_question,
            sourced_outline._representatives,
            sourced_outline._spread_main,
            sourced_outline._reread,
            sourced_outline._prose_gaps,
            sourced_outline._attach_table_context,
            fact_cards.organize,
            fact_cards._cards,
            fact_cards.grounded_focus,
            fact_cards.phrase_flags,
            fact_cards.distinct_focus,
            fact_cards.separate_proven,
            fact_cards.project,
            fact_cards.bind_points,
            fact_cards.valid_projection,
            fact_cards._note,
            fact_cards._evidence,
            concept_alignment.compare_mentions,
            sourced_outline._bind_reading,
            sourced_outline._selected_points,
            sourced_outline._extract_points,
            sourced_outline._merge_prompt,
            sourced_outline._overview_prompt,
            sourced_outline._answered,
            sourced_outline.frames,
            sourced_outline._plain,
            sourced_outline._label,
            sourced_outline.distinct,
            relation_service._strict_source_direction,
            relation_service._matches_strict_endpoint,
            sourced_outline.align,
            sourced_outline._subjects,
            sourced_outline._citations,
            sourced_outline._ordered,
            sourced_outline._reduce,
            sourced_outline.protect,
            sourced_outline.protected_spans,
            sourced_outline.render,
            contract_renderer.render_contract_graph,
            contract_renderer._label,
            generation_guards.is_placeholder,
            generation_guards.normalize_order,
            model_tier,
            extraction_chunks,
            hierarchical_reduce.candidates,
            hierarchical_reduce.distinct_evidence,
            hierarchical_reduce._order_keys,
            hierarchical_reduce.point_order,
            hierarchical_reduce.restore_order_ids,
            hierarchical_reduce.order_retry,
            hierarchical_reduce.retry_order,
            hierarchical_reduce.Candidate.line,
            hierarchical_reduce.reduce_prompt,
            hierarchical_reduce.render_outline,
            hierarchical_reduce.supplement_outline,
            token_budget.model_budget,
            token_budget.TokenBudget.conservative,
            token_budget.TokenBudget.cost,
            token_budget.TokenBudget.window_size,
            token_budget.TokenBudget.text_cost,
            token_budget.message_text,
            llm_service._parse_structured,
            llm_service._valid_selection,
            longtext_service._map_prompt,
            longtext_service._verbatim_plan,
            _enrich_node_payloads,
            _generate_source_bound_relation_candidates,
            _merge_pending_relation_candidates,
            _generate_graph_fields_impl,
            _cache_contract,
            _revalidate_cache_result,
            _chunk_spans_match,
            longtext_service._extract_chunk_payload,
            longtext_service._legacy_map,
            longtext_service._parse_map,
            layered_extraction._paragraph_index,
            layered_extraction._passage,
            layered_extraction.prepare,
            layered_extraction.output_window,
            layered_extraction._resolve,
            layered_extraction.decode,
            layered_extraction.coverage_gap,
            layered_extraction.explicit_links,
            layered_extraction.memberships,
            evidence_selection.source_label,
            evidence_selection.reference_nodes,
            longtext_service._supported_relations,
            longtext_service._parallel_extract_payloads,
            longtext_service._merge_extractions,
            longtext_service._ground_chunk,
            evidence_selection.compact_runs,
            evidence_selection.sparse_rows,
            invoke_structured,
            evidence_selection._fenced_ranges,
            evidence_selection.local_fences,
            evidence_selection.candidates,
            evidence_selection.distribute,
            evidence_selection._coverage_rows,
            evidence_selection._rank_coverage,
            evidence_selection.coverage_points,
            evidence_selection.select,
            evidence_selection.materialize,
            question_grounding.repeated_topic,
            native_extraction.enabled,
            native_extraction.prepare,
            native_extraction.resolve,
            question_grounding.verify_answer,
            question_grounding.ground,
            question_grounding._topic,
            question_grounding._supported,
            question_grounding.check_single,
            evidence_context.restore_single_contract,
            evidence_context.restore_points,
            evidence_context._restore_point,
            evidence_context.claim_risk,
            evidence_context.Sentences.split,
            evidence_context.Sentences.containing,
            evidence_context.Sentences.linked,
            evidence_context.Sentences.expand,
            evidence_context._extractive,
            evidence_context._subject_matches,
            evidence_context._directory,
            longtext_service._verify_quantities,
            longtext_service._quantities,
            longtext_service._merge_spans,
            longtext_service._representative,
            knowledge_contract._normalize_evidence,
            knowledge_contract.has_qualified_cause,
            knowledge_contract.grounded_subjects,
            knowledge_contract.mention_pattern,
            longtext_service._fallback_mermaid,
            longtext_service._merge_key_points,
            longtext_service.map_reduce,
            longtext_service.prepare_book_payload,
            chunking_service.chunk_content,
            source_structure.window_ranges,
            source_structure._paragraph_end,
            source_structure.chapter_ranges,
            chunking_service.select_chapters,
            chunking_service.detect_chapters,
            chunking_service.classify_content,
            card_relations.Card.row,
            card_relations.Card.subjects,
            card_relations._bridges,
            card_relations._shared_terms,
            card_relations._witness_exclusions,
            concept_witness.candidates,
            concept_witness._phrase_flags,
            concept_witness._endpoint,
            concept_witness._owner_card,
            concept_witness._parse,
            concept_witness.verify,
            card_relations._cross_section,
            card_relations._cards,
            card_relations._prompt,
            card_relations._parse,
            card_relations._key,
            card_relations._batch_requests,
            card_relations._verify,
            card_relations._internal,
            card_relations._needs_joint,
            card_relations._joint_proof,
            card_relations._critic,
            card_relations._comparison_conflicts,
            card_relations.generate,
            question_grounding.overview_sections,
            question_grounding._in_text,
            question_grounding.verify_overview,
            question_grounding.reading_guide,
            structure_windows._blocks,
            structure_windows.Structure.__init__,
            structure_windows.Structure.heading_path,
            structure_windows.Structure.table_metadata_only,
            structure_windows.Structure._table_group,
            structure_windows.Structure.table_context,
            structure_windows.Structure.context_only,
            question_grounding.outline_topics,
            relation_service._comparison_tables,
            relation_service._claim_prompt,
            relation_service._source_windows,
            relation_service._validate_claims,
            relation_service._validate_alignment,
            relation_service._alignment_prompt,
            relation_service._source_endpoint_candidates,
            relation_service.generate_source_first_relations,
            relation_service._has_explicit_type_cue,
            validate_knowledge_contract,
            validate_mermaid,
            repair_instruction,
            mermaid_parser.parse_graph_structure,
        )
        from app.services.generation_postprocess import callable_implementation_identity

        code_hashes = {}
        for function in functions:
            identity = f"{function.__module__}.{function.__qualname__}"
            code_hashes[identity] = hashlib.sha256(
                callable_implementation_identity(function).encode("utf-8")
            ).hexdigest()
        policy = {
            "schema_version": "graph-generation-pipeline/v2",
            "document_disambiguation": config.CONCEPT_LLM_DISAMBIGUATION,
            "source_structure_revision": source_structure.STRUCTURE_REVISION,
            "knowledge_contract_version": KNOWLEDGE_CONTRACT_VERSION,
            "layered_extraction": [layered_extraction.PROMPT, layered_extraction.REDUCE,
                                   layered_extraction.NATIVE_REDUCE, layered_extraction.OBJECT_PROMPT],
            "object_extraction_models": sorted(config.OBJECT_EXTRACTION_MODELS),
            "native_extraction_models": sorted(config.NATIVE_EXTRACTION_MODELS),
            "question_verification_models": sorted(config.QUESTION_VERIFICATION_MODELS),
            "selection": [evidence_selection._SELECT, evidence_selection._MAX_CHOICES,
                          evidence_selection._MAX_SELECTED],
            "evidence_context": {
                "patterns": [(pattern.pattern, pattern.flags) for pattern in (
                    evidence_context._BOUNDARY, evidence_context._CONTINUATION,
                    evidence_context._PROPOSITION, evidence_context._LIST_ITEM,
                )],
                "max_statement": evidence_context._MAX_STATEMENT,
                "max_node_additions": evidence_context._MAX_NODE_ADDITIONS,
            },
            "prompts": {
                "graph": GRAPH_GEN_PROMPT,
                "strict_relations": [relation_service._DIRECTION_FORMS, relation_service._DIRECTION_QUALIFIER.pattern],
                "placeholders": sorted(generation_guards._PLACEHOLDERS),
                "reading": [sourced_outline.READ, sourced_outline.ATOMIC_READ, sourced_outline.PICK, sourced_outline.MERGE,
                            generation_guards.MAX_OUTLINE_POINTS],
                "conditions": [sourced_outline._ARTICLE.pattern, sourced_outline._LIMIT.pattern,
                               sourced_outline._FRAME.pattern],
                "select": hierarchical_reduce.SELECT,
                "max_rows": hierarchical_reduce.MAX_ROWS,
                "longtext_map": longtext_service._MAP_PROMPT,
                "quantity_pattern": longtext_service._QUANTITY.pattern,
                "longtext_reduce": longtext_service._REDUCE_PROMPT,
                "relation_claim_extraction": relation_claims.RELATION_CLAIM_EXTRACTION_PROMPT,
                "card_semantics": [
                    card_relations.TYPES, card_relations.RULES, card_relations.DISCOVER,
                    card_relations.REVIEW, card_relations.INDEX, concept_witness.PROOF, concept_witness.CHECK, card_relations.CRITIQUE, question_grounding.OVERVIEW_CHECK,
                ],
                "strict_relation_extraction": relation_claims.STRICT_RELATION_CLAIMS,
                "relation_claim_alignment": relation_claims.RELATION_CLAIM_ALIGNMENT_PROMPT,
            },
            "code_sha256": code_hashes,
            "chunk_parameters": {
                "max_content_length": config.MAX_CONTENT_LENGTH,
                "generation_window_spec": structure_windows.REVISION,
                "single_llm_chunk_limit": config.SINGLE_LLM_CHUNK_LIMIT,
                "long_text_threshold": config.LONG_TEXT_THRESHOLD,
                "dense_min_chars": layered_extraction.MIN_DENSE_CHARS,
                "tokens_per_quote": layered_extraction.TOKENS_PER_QUOTE,
                "max_quote_chars": layered_extraction.MAX_QUOTE_CHARS,
                "book_text_threshold": config.BOOK_TEXT_THRESHOLD,
                "chunk_overlap_ratio": config.CHUNK_OVERLAP_RATIO,
                "relation_max_window_chars": relation_service.MAX_WINDOW_CHARS,
                "relation_window_overlap_chars": relation_service.WINDOW_OVERLAP_CHARS,
                "relation_max_claims": relation_service.MAX_CLAIMS,
                "relation_alignment_batch_size": relation_service.ALIGNMENT_BATCH_SIZE,
            },
        }
        serialized = json.dumps(
            policy, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False,
        )
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()
    except Exception as exc:
        logger.debug("生成缓存流水线指纹不可用: %s", type(exc).__name__)
        return None


def _embedding_groups(result: dict) -> list[list[dict]]:
    groups: list[list[dict]] = []
    chunks = result.get("long_text_chunks")
    if isinstance(chunks, list) and chunks:
        groups.append(chunks)
    chapters = result.get("chapter_payloads")
    if isinstance(chapters, list):
        for chapter in chapters:
            if isinstance(chapter, dict) and isinstance(chapter.get("chunks"), list) and chapter["chunks"]:
                groups.append(chapter["chunks"])
    return groups


def _chunk_spans_match(chunks: object, source_text: str, llm=None, directives="") -> bool:
    """Match canonical chunks; their offsets are metadata, not source-span proof."""
    if not isinstance(chunks, list) or not chunks:
        return False
    expected_chunks = extraction_chunks(source_text, llm, directives)
    if len(chunks) != len(expected_chunks):
        return False
    for index, (chunk, expected) in enumerate(zip(chunks, expected_chunks)):
        if not isinstance(chunk, dict):
            return False
        text = chunk.get("text")
        start = chunk.get("char_start")
        end = chunk.get("char_end")
        if (
            not isinstance(text, str)
            or type(start) is not int
            or type(end) is not int
            or type(chunk.get("chunk_index")) is not int
            or chunk.get("chunk_index") != index
            or chunk.get("chunk_index") != expected.get("chunk_index")
            or text != expected.get("text")
            or start != expected.get("char_start")
            or end != expected.get("char_end")
            or not 0 <= start <= end <= len(source_text)
            or source_text[start:end] != text
        ):
            return False
    return True


def _cache_contract(
    contract: object, source_text: str, *, require_clean: bool = True,
) -> tuple[dict | None, str]:
    if not isinstance(contract, dict):
        return None, "contract_shape_invalid"
    existing_issues = contract.get("quality_issues")
    if not isinstance(existing_issues, list):
        return None, "contract_quality_issue_shape_invalid"
    if require_clean and existing_issues:
        return None, "contract_has_quality_issues"
    from app.services.fact_cards import valid_projection

    normalized, issues = validate_knowledge_contract(contract, source_text)
    if issues or not valid_projection(normalized):
        return None, "contract_validation_failed"
    if require_clean and normalized.get("quality_issues"):
        return None, "contract_has_quality_issues"
    normalized["sources"] = []
    return normalized, ""


def _revalidate_cache_result(
    result: object,
    content: str,
    selected_chapters: list[int] | None,
    *,
    require_embeddings: bool = True,
    llm=None,
    directives: str = "",
) -> tuple[dict | None, str]:
    """Check artifact shape and rebind every evidence span to current input."""
    if not isinstance(result, dict) or result.get("error") or result.get("partial"):
        return None, "result_is_failed_or_partial"
    if not isinstance(result.get("graph_mermaid"), str) or not isinstance(result.get("graph_markdown"), str):
        return None, "graph_shape_invalid"
    mermaid = result.get("graph_mermaid") or ""
    markdown = result.get("graph_markdown") or ""
    if mermaid and not validate_mermaid(mermaid)[0]:
        return None, "mermaid_validation_failed"
    if not mermaid and not markdown.strip():
        return None, "graph_output_empty"
    if not isinstance(result.get("long_text_tier"), str):
        return None, "long_text_tier_missing"
    report = result.get("long_text_report")
    if not isinstance(report, dict) or report.get("partial") or report.get("failed"):
        return None, "long_text_report_invalid"
    tier = result.get("long_text_tier")
    if report.get("tier") != tier:
        return None, "long_text_report_tier_mismatch"
    quality_issues = report.get("quality_issues", 0)
    if type(quality_issues) is not int or quality_issues != 0:
        return None, "long_text_quality_issues"

    snapshot = copy.deepcopy(result)
    contract, reason = _cache_contract(snapshot.get("knowledge_contract"), content)
    if contract is None:
        return None, reason
    relation_generation = contract.get("relation_generation")
    if not isinstance(relation_generation, dict) or relation_generation.get("status") != "completed":
        return None, "relation_generation_incomplete"
    snapshot["knowledge_contract"] = contract

    tier = snapshot.get("long_text_tier")
    if tier in {"S", "M"}:
        raw_payloads = snapshot.get("node_payloads")
        try:
            parsed_payloads = json.loads(raw_payloads) if isinstance(raw_payloads, str) else None
        except (TypeError, json.JSONDecodeError):
            parsed_payloads = None
        if not isinstance(parsed_payloads, list) or not parsed_payloads:
            return None, "node_payload_shape_invalid"
        if tier == "M":
            chunks = snapshot.get("long_text_chunks")
            if not _chunk_spans_match(chunks, content, llm, directives):
                return None, "long_text_chunk_shape_invalid"
    elif tier == "L":
        from app.services.chunking import detect_chapters, select_chapters

        chapters = snapshot.get("chapter_payloads")
        if not isinstance(chapters, list) or not chapters:
            return None, "chapter_payload_shape_invalid"
        expected = select_chapters(detect_chapters(content), selected_chapters)
        if len(chapters) != len(expected):
            return None, "chapter_coverage_mismatch"
        for index, (chapter, source_chapter) in enumerate(zip(chapters, expected)):
            if not isinstance(chapter, dict):
                return None, "chapter_payload_shape_invalid"
            start, end = chapter.get("char_start"), chapter.get("char_end")
            if (
                not isinstance(start, int) or not isinstance(end, int)
                or start != source_chapter["char_start"] or end != source_chapter["char_end"]
                or chapter.get("text") != content[start:end]
                or chapter.get("text") != source_chapter["text"]
            ):
                return None, "chapter_source_mismatch"
            chapter_contract, reason = _cache_contract(
                chapter.get("knowledge_contract"), chapter["text"],
            )
            if chapter_contract is None:
                return None, f"chapter_{index + 1}_{reason}"
            chapter["knowledge_contract"] = chapter_contract
            chapter_contract["sources"] = []
            chapter_report = chapter.get("report")
            if (
                not isinstance(chapter_report, dict)
                or chapter_report.get("partial")
                or chapter_report.get("failed")
                or chapter_report.get("tier") != "M"
                or type(chapter_report.get("quality_issues", 0)) is not int
                or chapter_report.get("quality_issues", 0) != 0
            ):
                return None, f"chapter_{index + 1}_report_invalid"
            chapter_mermaid = chapter.get("mermaid")
            chapter_markdown = chapter.get("markdown")
            if not isinstance(chapter_mermaid, str) or not isinstance(chapter_markdown, str):
                return None, f"chapter_{index + 1}_graph_shape_invalid"
            if chapter_mermaid and not validate_mermaid(chapter_mermaid)[0]:
                return None, f"chapter_{index + 1}_mermaid_validation_failed"
            if not chapter_mermaid and not chapter_markdown.strip():
                return None, f"chapter_{index + 1}_graph_output_empty"
            chapter_chunks = chapter.get("chunks")
            if not _chunk_spans_match(chapter_chunks, chapter["text"], llm, directives):
                return None, "chapter_chunk_shape_invalid"
    else:
        return None, "long_text_tier_invalid"

    for chunks in _embedding_groups(snapshot):
        for chunk in chunks:
            if not isinstance(chunk, dict) or not isinstance(chunk.get("text"), str):
                return None, "long_text_chunk_shape_invalid"
            if require_embeddings and not (
                isinstance(chunk.get("embedding"), list)
                and bool(chunk.get("embedding"))
                and isinstance(chunk.get("embedding_space"), dict)
            ):
                return None, "embedding_unavailable"
    return snapshot, ""


def _refresh_cached_embeddings(result: dict) -> str:
    groups = _embedding_groups(result)
    if not groups:
        return "not_applicable"
    chunks = [chunk for group in groups for chunk in group]
    for chunk in chunks:
        chunk["embedding"] = []
        chunk.pop("embedding_space", None)
    chapters = result.get("chapter_payloads")
    if isinstance(chapters, list):
        for chapter in chapters:
            if isinstance(chapter, dict):
                chapter.pop("embedding_space", None)
    try:
        detail = embed_texts_detailed([chunk["text"] for chunk in chunks], semantic_only=True)
    except (JobCancelled, JobTimeout):
        raise
    except Exception as exc:
        logger.warning("缓存文本复用成功，但当前语义向量不可用: %s", type(exc).__name__)
        detail = {"semantic_available": False, "backend": "unavailable"}
    vectors = detail.get("vectors")
    space = detail.get("space")
    if (
        not detail.get("semantic_available") or not isinstance(vectors, list)
        or len(vectors) != len(chunks) or not isinstance(space, dict)
        or any(not isinstance(vector, list) or not vector for vector in vectors)
    ):
        result["embedding_status"] = "unavailable"
        result["embedding_fallback"] = "lexical"
        result.pop("embedding_space", None)
        for chunk in chunks:
            chunk["embedding"] = []
            chunk.pop("embedding_space", None)
        if isinstance(chapters, list):
            for chapter in chapters:
                if isinstance(chapter, dict) and isinstance(chapter.get("chunks"), list):
                    chapter["embedding_status"] = "unavailable"
        return "unavailable"
    for chunk, vector in zip(chunks, vectors):
        chunk["embedding"] = vector
        chunk["embedding_space"] = copy.deepcopy(space)
    if isinstance(chapters, list):
        for chapter in chapters:
            if isinstance(chapter, dict) and isinstance(chapter.get("chunks"), list):
                chapter["embedding_space"] = copy.deepcopy(space)
                chapter["embedding_status"] = detail.get("backend")
    result["embedding_status"] = detail.get("backend") or "available"
    result["embedding_space"] = copy.deepcopy(space)
    result.pop("embedding_fallback", None)
    return "available"


def _directives(learning_goal, generation_depth, supplementary_info):
    directives: list[str] = []
    if learning_goal:
        directives.append(f"学习目标：{learning_goal}")
    if generation_depth:
        directives.append(f"展开深度：{generation_depth}")
    if supplementary_info:
        directives.append(f"联网搜索补充信息：{supplementary_info}")

    return "；".join(directives)


@generation_requests()
def _generate_graph_fields_impl(
    content: str,
    output_format: str = "both",
    supplementary_info: str = "",
    selected_chapters: list[int] | None = None,
    learning_goal: str = "理解主线",
    generation_depth: str = "standard",
    llm=None,
) -> dict:
    """生成脉络图内容（不落库），返回 graph_mermaid / graph_markdown / node_payloads
    及 long_text 相关字段。出错时返回 {"error": ...}。"""
    ensure_job_active()
    content = content or ""
    if not content.strip():
        return {"error": "没有可解析的内容"}
    directives = _directives(learning_goal, generation_depth, supplementary_info)
    logger.info("generate_graph_fields ~%dtok", estimate_tokens(content))
    clear_last_llm_error()
    depth_norm = (generation_depth or "standard").strip().lower()
    current = llm
    fast_current = llm
    if current is None and depth_norm in ("overview", "standard"):
        try:
            current = get_fast_llm()
            fast_current = current
        except Exception:
            current = llm
            fast_current = llm
    elif fast_current is None:
        try:
            fast_current = get_fast_llm()
        except Exception:
            fast_current = current
    fmt = "both" if output_format in ("auto", "both") else output_format
    # Explicit selections always use chapter processing, even for short documents.
    tier = "L" if selected_chapters else classify_content(content)
    budget = model_budget(current)
    if tier == "S" and current is not None:
        # Reserve output once. The numbered source and user directives both count.
        prompt = _single_prompt(content, directives, budget)
        if (len(content) > config.MAX_CONTENT_LENGTH
                or not budget.conservative().fits(prompt) or not budget.fits(prompt)):
            tier = "M"
    from app.services.jobs import report_job_progress

    extra_body = getattr(current, "extra_body", None) if current is not None else None
    thinking_disabled = (
        isinstance(extra_body, dict)
        and isinstance(extra_body.get("thinking"), dict)
        and extra_body["thinking"].get("type") == "disabled"
    )
    mode_suffix = " · 已请求关闭思考" if thinking_disabled else ""
    report_job_progress(
        f"正在提取概念与脉络（长文本 {tier} 级处理）…" if tier in ("M", "L") else "正在提取核心概念与脉络…",
        progress=24,
        trace_text="启动脉络提取",
        trace_detail=f"文档规模 {len(content)} 字（{tier} 级 · {depth_norm} 模式{mode_suffix}）",
    )

    result: dict = {}
    if tier == "M":
        mr = map_reduce(content, llm=current, directives=directives)
        mermaid, markdown = mr["mermaid"], mr["markdown"]
        if fmt == "mermaid":
            markdown = ""
        elif fmt == "markdown":
            mermaid = ""
        result.update({
            "graph_mermaid": mermaid,
            "graph_markdown": markdown,
            "node_payloads": json.dumps(mr.get("node_payloads", []), ensure_ascii=False),
            "knowledge_contract": mr.get("knowledge_contract") or {},
            "long_text_report": mr["report"],
            "long_text_tier": tier,
            "long_text_chunks": mr.get("chunks", []),
            "chapter_payloads": [],
            "embedding_status": mr.get("embedding_status"),
            "embedding_space": mr.get("embedding_space"),
        })
    elif tier == "L":
        book = prepare_book_payload(
            content, llm=current, selected_indices=selected_chapters or None,
            directives=directives,
        )
        mermaid, markdown = book["mermaid"], book["markdown"]
        if fmt == "mermaid":
            markdown = ""
        elif fmt == "markdown":
            mermaid = ""
        result.update({
            "graph_mermaid": mermaid,
            "graph_markdown": markdown,
            "node_payloads": "",
            "knowledge_contract": book.get("knowledge_contract") or {},
            "long_text_report": book["report"],
            "long_text_tier": tier,
            "long_text_chunks": [],
            "chapter_payloads": book.get("chapter_payloads", []),
        })
    else:
        output = _generate_single_shot(content, fmt, current, directives=directives)
        result.update(output)
        result.update({
            "long_text_report": output.get("long_text_report") or {"tier": "S", "token_budget": budget.report()},
            "long_text_tier": "S",
            "long_text_chunks": [],
            "chapter_payloads": [],
        })
    if result.get("error"):
        if reason := generation_stop_reason():
            result["error"] = reason
        return result
    report = result["long_text_report"]
    recovery = report.get("extraction_recovery") or {}
    if report.get("incomplete_chunks") and set(report["incomplete_chunks"]).issubset(recovery.get("truncated") or []):
        # An extract-only preview can diagnose the cut, but has no complete model reading.
        return {"error": "模型输出已截断，未保存脉络，请提高输出上限或分段重试。", "long_text_report": report}
    if report.get("incomplete_chunks") or report.get("incomplete_chapters"):
        return {"error": "部分正文未能提取有效概念，未保存脉络，请重试。", "long_text_report": report}
    contract = result.get("knowledge_contract") or {}
    if not contract.get("nodes") and not result.get("node_payloads") and not parse_graph_structure(
        result.get("graph_mermaid", ""), result.get("graph_markdown", ""),
    ):
        return {"error": "模型未返回有效节点，未保存脉络。"}
    if depth_norm != "overview" and not selected_chapters and model_tier(current) == "standard":
        report_job_progress("正在抽取并核验原文关系证据…", progress=76, trace_text="开始抽取原文关系证据")
        _generate_source_bound_relation_candidates(result, content, fast_current)
        relation_info = result["knowledge_contract"].get("relation_generation") or {}
        if reason := generation_stop_reason():
            relation_info.update(status="partial", reason=reason)
            result["knowledge_contract"]["relation_generation"] = relation_info
            result["knowledge_contract"].setdefault("quality_issues", []).append(
                dict(code="provider_rejected", path="relations", message=reason, severity="warning"))
            result.setdefault("long_text_report", {})["relation_status"] = "partial"
        if relation_info.get("status") in {"partial", "failed", "skipped_budget"}:
            message = f"关系核验未完成，已保留 {relation_info.get('candidate_count', 0)} 条待审核关系"
            if relation_info.get("reason"):
                message += "。" + relation_info["reason"]
            report_job_progress(trace_text="部分关系未能完整提取", trace_detail=message)
            job = current_job()
            if job is not None:
                job.setdefault("_postprocess_warnings", []).append(message)
    else:
        # The book outline has no semantic nodes. Never send unselected text
        # to a second pass. Review decisions belong to the user in every mode.
        contract["relations"] = [
            {**relation, "review_status": "pending"}
            for relation in contract.get("relations", []) if isinstance(relation, dict)
        ]
        if depth_norm != "overview" and not selected_chapters:
            contract["relation_generation"] = {"status": "completed", "strategy": "compact_evidence_only"}
        result["knowledge_contract"] = contract
        report_job_progress("已完成所选内容的核心提取，准备保存…", progress=84)
    # 所有层级统一校验程序渲染的 Mermaid。
    mermaid = result.get("graph_mermaid") or ""
    if mermaid:
        valid, reason = validate_mermaid(mermaid)
        if not valid:
            return {"error": f"脉络图结构无效，未保存：{reason}"}
    if not result.get("graph_mermaid") and not result.get("graph_markdown"):
        detail = get_last_llm_error()
        if detail:
            return {"error": f"LLM 未生成有效的脉络图内容（原因：{detail}）"}
        return {"error": "LLM 未生成有效的脉络图内容"}
    return result


def _generate_graph_fields_with_cache(
    *,
    content: str,
    output_format: str,
    supplementary_info: str,
    selected_chapters: list[int] | None,
    learning_goal: str,
    generation_depth: str,
    llm,
    cache_key: str | None,
    key_reason: str,
    database_path: str,
) -> dict:
    directives = _directives(learning_goal, generation_depth, supplementary_info)
    cache_read_ok = False
    cache_read_reason = ""
    invalid_entry = False
    if cache_key:
        try:
            entry = generation_cache_repo.get_entry(cache_key, database_path=database_path)
            cache_read_ok = True
        except Exception as exc:
            logger.warning("读取生成缓存失败，继续正常生成: %s", type(exc).__name__)
            entry = None
            cache_read_reason = "cache_read_failed"
        if entry is not None:
            cached_result = generation_cache.decode_result(entry)
            validated, invalid_reason = _revalidate_cache_result(
                cached_result, content, selected_chapters, require_embeddings=False, llm=llm,
                directives=directives,
            )
            if validated is not None:
                try:
                    ensure_job_active()
                    embedding_status = _refresh_cached_embeddings(validated)
                    ensure_job_active()
                except Exception:
                    raise
                validated["generation_cache"] = {
                    "status": "hit",
                    "stored": True,
                    "artifact": "validated-text-generation-fields",
                    "embedding_status": embedding_status,
                }
                return validated
            invalid_entry = True
            logger.warning("生成缓存条目未通过复核，将重新生成: %s", invalid_reason)
            try:
                generation_cache_repo.delete_entry(cache_key, database_path=database_path)
            except Exception as exc:
                logger.warning("清理无效生成缓存失败: %s", type(exc).__name__)

    result = _generate_graph_fields_impl(
        content,
        output_format=output_format,
        supplementary_info=supplementary_info,
        selected_chapters=selected_chapters,
        learning_goal=learning_goal,
        generation_depth=generation_depth,
        llm=llm,
    )
    if not isinstance(result, dict):
        return {"error": "生成结果格式无效", "generation_cache": {"status": "bypass", "reason": "result_shape_invalid"}}
    if result.get("error"):
        result["generation_cache"] = {"status": "bypass", "reason": "generation_failed"}
        return result
    ensure_job_active()
    if not cache_key:
        result["generation_cache"] = {"status": "bypass", "reason": key_reason}
        return result
    if not cache_read_ok:
        result["generation_cache"] = {"status": "bypass", "reason": cache_read_reason or "cache_read_failed"}
        return result

    reusable, reuse_reason = _revalidate_cache_result(
        result, content, selected_chapters, require_embeddings=False, llm=llm, directives=directives,
    )
    if reusable is None:
        result["generation_cache"] = {"status": "bypass", "reason": reuse_reason}
        return result
    encoded = generation_cache.encode_result(reusable)
    if encoded is None:
        result["generation_cache"] = {"status": "bypass", "reason": "result_not_serializable"}
        return result
    payload_json, payload_sha256 = encoded
    if len(payload_json.encode("utf-8")) > generation_cache_repo.MAX_CACHE_ENTRY_BYTES:
        result["generation_cache"] = {"status": "bypass", "reason": "entry_too_large"}
        return result
    ensure_job_active()
    try:
        stored = generation_cache_repo.put_entry(
            cache_key, payload_json, payload_sha256, database_path=database_path,
        )
    except Exception as exc:
        logger.warning("写入生成缓存失败，保留本次生成结果: %s", type(exc).__name__)
        result["generation_cache"] = {"status": "bypass", "reason": "cache_write_failed"}
        return result
    result["generation_cache"] = {
        "status": "miss",
        "stored": bool(stored),
        **({} if stored else {"reason": "entry_too_large"}),
        **({"replaced_invalid_entry": True} if invalid_entry else {}),
    }
    return result


@_record_graph_generate_stage
def generate_graph_fields(
    content: str,
    output_format: str = "both",
    supplementary_info: str = "",
    selected_chapters: list[int] | None = None,
    learning_goal: str = "理解主线",
    generation_depth: str = "standard",
    llm=None,
    source_id: str | None = None,
    source_version_id: str | None = None,
) -> dict:
    """Generate uncached fields or reuse a fully validated versioned artifact."""
    ensure_job_active()
    content = content or ""
    database_path = str(config.DATABASE_PATH)
    if not content.strip():
        return _generate_graph_fields_impl(
            content, output_format, supplementary_info, selected_chapters,
            learning_goal, generation_depth, llm,
        )

    depth_norm = (generation_depth or "standard").strip().lower()
    if llm is not None:
        current = llm
    elif model_available():
        current = get_fast_llm() if depth_norm in ("overview", "standard") else get_llm()
    else:
        current = None
    pipeline_fingerprint = _generation_pipeline_fingerprint()
    cache_key, key_reason = generation_cache.build_cache_key(
        content=content,
        source_id=source_id,
        source_version_id=source_version_id,
        supplementary_info=supplementary_info or "",
        output_format=output_format,
        selected_chapters=selected_chapters,
        learning_goal=learning_goal,
        generation_depth=generation_depth,
        model=current,
        pipeline_fingerprint=pipeline_fingerprint or "",
        database_path=database_path,
    )
    arguments = {
        "content": content,
        "output_format": output_format,
        "supplementary_info": supplementary_info,
        "selected_chapters": selected_chapters,
        "learning_goal": learning_goal,
        "generation_depth": generation_depth,
        "llm": current,
        "cache_key": cache_key,
        "key_reason": key_reason,
        "database_path": database_path,
    }
    if not cache_key:
        return _generate_graph_fields_with_cache(**arguments)
    with generation_cache.singleflight(
        cache_key, check_active=ensure_job_active, namespace=database_path,
    ):
        ensure_job_active()
        return _generate_graph_fields_with_cache(**arguments)


def _derive_graph_title(content: str, source_name: str = "") -> str:
    """从来源名或正文首行提取干净标题，自动跳过 Sphinx/RST 装饰分割线。"""
    clean_source = (source_name or "").strip()
    if clean_source:
        return clean_source[:80]
    for raw_line in (content or "").replace("\r\n", "\n").splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if re.fullmatch(r"[*=~^#\-_]{3,}", line):
            continue
        line = re.sub(r"^#{1,6}\s+", "", line).strip()
        if line:
            return line[:60]
    return "未命名脉络"


@_record_graph_save_stage
def save_generated_graph(
    *,
    content: str,
    input_type: str,
    source_name: str,
    source_id: str | None = None,
    source_version_id: str | None = None,
    graph_mermaid: str,
    graph_markdown: str,
    node_payloads: str,
    long_text_tier: str,
    long_text_chunks: list[dict],
    chapter_payloads: list[dict],
    knowledge_contract: dict | None = None,
) -> dict:
    """把已生成的内容落库（脉络图 + 节点 + 分块 + 书章节子图）。

    Returns:
        {"current_graph_id": ..., "long_text_chapter_graph_ids": [...], "error": ...}
    """
    mermaid = graph_mermaid or ""
    markdown = graph_markdown or ""
    if not mermaid and not markdown:
        return {"current_graph_id": "", "long_text_chapter_graph_ids": [], "error": "没有可保存的脉络内容"}

    content = content or ""
    graph_type = _detect_graph_type(mermaid)
    title = _derive_graph_title(content, source_name)
    if chapter_payloads and (
        chapter_payloads[0].get("char_start") != 0 or chapter_payloads[-1].get("char_end") != len(content)
        or any(a.get("char_end") != b.get("char_start") for a, b in zip(chapter_payloads, chapter_payloads[1:]))
    ):
        scope = chapter_payloads[0].get("title") or "所选章节"
        title = f"{source_name[:40]} · {scope}"[:80] if source_name else scope[:80]
    # Existing versions are read-only here. A missing or deleted reference is
    # a preflight failure, not an uncertain commit. For unbound input the
    # source itself is a durable write and still requires the commit fence.
    bound_source = bool(source_id or source_version_id)
    if not bound_source:
        begin_generation_commit()
    try:
        source_id, source_version_id = ensure_generation_source(
            content=content, title=title, source_name=source_name,
            source_id=source_id, version_id=source_version_id, job=current_job(),
        )
    except Exception as exc:
        logger.exception("保存生成来源失败: %s", exc)
        return {"current_graph_id": "", "long_text_chapter_graph_ids": [], "error": f"来源保存失败：{exc}"}

    raw_payloads: list[dict] = []
    try:
        if node_payloads:
            parsed_payloads = json.loads(node_payloads)
            if isinstance(parsed_payloads, list):
                raw_payloads = [node for node in parsed_payloads if isinstance(node, dict)]
    except (json.JSONDecodeError, TypeError) as exc:
        logger.warning("解析节点候选失败，保留合同质量问题: %s", exc)
    candidate_contract = dict(knowledge_contract or {})
    contract_nodes = candidate_contract.get("nodes")
    if isinstance(contract_nodes, list) and contract_nodes:
        raw_payloads = [
            {
                **node,
                "evidence": "；".join(
                    str(item.get("quote") or item.get("text") or "") if isinstance(item, dict) else str(item)
                    for item in (node.get("evidence") if isinstance(node.get("evidence"), list) else [node.get("evidence")])
                    if item
                ),
            }
            for node in contract_nodes
            if isinstance(node, dict)
        ]
    if not raw_payloads:
        raw_payloads = parse_graph_structure(mermaid, markdown)
        candidate_contract.setdefault("quality_issues", []).append({
            "code": "nodes_from_visual_fallback",
            "path": "nodes",
            "message": "没有合同化节点数据，当前节点仅从图形文本提取，等待人工核对",
            "severity": "warning",
        })
    candidate_contract.setdefault("schema_version", KNOWLEDGE_CONTRACT_VERSION)
    candidate_contract.setdefault("nodes", raw_payloads)
    candidate_contract.setdefault("relations", [])
    candidate_contract.setdefault("sources", [])
    candidate_contract["sources"] = [
        {"source_id": source_id, "source_version_id": source_version_id},
    ]
    validated_contract, contract_issues = validate_knowledge_contract(candidate_contract, content)
    projected = any(n.get("fact_ids") for n in validated_contract.get("nodes", []))
    if projected:
        from app.services.fact_cards import valid_projection

        if not valid_projection(validated_contract):
            return {"current_graph_id": "", "long_text_chapter_graph_ids": [],
                    "error": "正文事实与概念卡片的引用不一致，未保存脉络"}
    # The DB stores sources and relation evidence, not the whole generation
    # envelope. Keep provenance beside the version and the spans it belongs to.
    guide = validated_contract.get("question_guide")
    if isinstance(guide, dict) and (guide.get("answers") or guide.get("followups")):
        validated_contract["sources"][0]["question_guide"] = guide
    conflicts = [dict(facts=r["facts"], proposed=r.get("proposed"), reviewed=r.get("reviewed"))
                 for r in (validated_contract.get("relation_generation") or {}).get("claim_audit", [])
                 if r.get("facts") and (r.get("endpoint_check") == "contradicted" or r.get("stage") == "direction_conflict")]
    if conflicts:
        validated_contract["sources"][0]["relation_conflicts"] = conflicts
    duplicate_node_ids = set()
    seen_node_ids = set()
    for node in raw_payloads:
        node_id = str(node.get("id") or node.get("mentionId") or "").strip()
        if node_id in seen_node_ids:
            duplicate_node_ids.add(node_id)
        if node_id:
            seen_node_ids.add(node_id)
    # Ambiguous identities are kept in the contract for inspection, but do not
    # enter the operational graph where references would bind unpredictably.
    raw_payloads = [
        node for node in raw_payloads
        if str(node.get("id") or node.get("mentionId") or "").strip() not in duplicate_node_ids
    ]
    raw_payloads = break_hierarchy_cycles(raw_payloads)
    if not any(str(node.get("label") or "").strip() for node in raw_payloads):
        return {"current_graph_id": "", "long_text_chapter_graph_ids": [], "error": "没有可保存的有效节点"}
    if bound_source:
        begin_generation_commit()
    graph_id = repo_create_graph(
        title=title,
        description=f"由 Agent 自动生成的脉络图 - {input_type}",
        graph_type=graph_type,
        mermaid_code=mermaid,
        markdown_outline=markdown,
        raw_content=content,
        source_type=input_type,
        source_name=source_name,
        source_id=source_id,
        source_version_id=source_version_id,
    )
    record_persisted_graph_id(graph_id)
    logger.info("graph saved id=%s type=%s", graph_id, graph_type)

    try:
        chunks = list(long_text_chunks)
        if not chunks and long_text_tier != "L":
            chunk_items = chunk_content(content or "")
            detail = embed_texts_detailed(
                [c["text"] for c in chunk_items], semantic_only=True
            )
            vectors = detail["vectors"] if detail["semantic_available"] else []
            for index, chunk in enumerate(chunk_items):
                chunk["embedding"] = vectors[index] if vectors else []
                if detail["semantic_available"]:
                    chunk["embedding_space"] = detail["space"]
            chunks = chunk_items
    except Exception as exc:
        logger.exception("准备原文分块失败: %s", exc)
        return {
            "current_graph_id": graph_id,
            "long_text_chapter_graph_ids": [],
            "error": f"脉络已保存，但准备原文分块失败：{exc}",
            "retryable": False,
            "partial": True,
        }
    try:
        if chunks:
            save_content_chunks(graph_id, chunks)
    except Exception as exc:
        logger.exception("保存内容分块失败: %s", exc)
        return {
            "current_graph_id": graph_id,
            "long_text_chapter_graph_ids": [],
            "error": "脉络已保存，但原文分块及引用快照保存失败；结果已保留，请查看该脉络后再决定如何补全。",
            "retryable": False,
            "partial": True,
        }

    try:
        payloads = normalize_node_payloads(raw_payloads)
        id_map: dict[str, str] = {}
        # LLM 节点 id 常为短串（A/B/C），而 graph_nodes.id 是全局主键，
        # 因此统一分配全局身份后再重映射层级与关系端点。
        assigned = [uuid.uuid4().hex[:12] for _ in payloads]
        for index, node in enumerate(payloads):
            raw_id = str(node.get("id") or "").strip()
            if raw_id:
                id_map.setdefault(raw_id, assigned[index])
        stored_nodes = []
        for index, node in enumerate(payloads):
            parent = str(node.get("parent_id") or "").strip()
            stored_nodes.append({
                "id": assigned[index],
                "label": str(node.get("label") or "").strip(),
                "note": str(node.get("note") or "").strip(),
                "node_type": str(node.get("node_type") or "concept"),
                "parent_id": id_map.get(parent) if parent else None,
                "related_nodes": [],
                "order_index": int(node.get("order_index") or index),
                "created_by": "agent",
                "relation_type": str(node.get("relation_type") or "related"),
                "relation_status": "pending",
                "evidence": str(node.get("evidence") or ""),
            })
        invalid_relation_indices = relation_indices_with_blocking_issues(contract_issues)
        stored_relations = []
        for relation_index, relation in enumerate(validated_contract.get("relations", [])):
            if int(relation.get("contract_index", relation_index)) in invalid_relation_indices:
                continue
            source_id = str(relation.get("from") or "")
            target_id = str(relation.get("to") or "")
            if source_id in duplicate_node_ids or target_id in duplicate_node_ids:
                continue
            source_node = id_map.get(source_id)
            target_node = id_map.get(target_id)
            evidence = relation.get("evidence") or []
            if not source_node or not target_node or source_node == target_node:
                continue
            if any(not item.get("valid") for item in evidence):
                continue
            if projected:
                from app.services.fact_cards import relation_evidence
                evidence = relation_evidence(relation)
            stored_relations.append({
                "from_node_id": source_node,
                "to_node_id": target_node,
                "relation_type": str(relation.get("relation_type") or "related"),
                "directed": bool(relation.get("directed", True)),
                "evidence": evidence,
                "review_status": "pending",
            })
        # Keep the legacy adjacency field aligned with relations that survived
        # endpoint, direction, question-anchor, and source-evidence validation.
        # It is only a neighbor index; typed direction remains in graph_relations.
        adjacency: dict[str, set[str]] = {}
        for relation in stored_relations:
            source_node = relation["from_node_id"]
            target_node = relation["to_node_id"]
            adjacency.setdefault(source_node, set()).add(target_node)
            adjacency.setdefault(target_node, set()).add(source_node)
        for node in stored_nodes:
            node["related_nodes"] = sorted(adjacency.get(node["id"], set()))
        if projected:
            for point in validated_contract["key_points"]:
                if "card_id" in point:
                    point["card_id"] = id_map[point["card_id"]]
        repository.save_graph_structure(graph_id, stored_nodes, stored_relations, validated_contract)
    except Exception as exc:
        logger.exception("保存节点失败: %s", exc)
        return {
            "current_graph_id": graph_id,
            "long_text_chapter_graph_ids": [],
            "error": "脉络已创建，但结构或合同保存失败；结果已保留，请查看该脉络后再决定如何补全。",
            "retryable": False,
            "partial": True,
        }

    chapter_ids: list[str] = []
    if long_text_tier == "L":
        try:
            subgraphs = create_book_subgraphs(graph_id, chapter_payloads or [])
            chapter_ids = [item["graph_id"] for item in subgraphs]
        except Exception as exc:
            logger.exception("章节子图生成失败: %s", exc)
            return {
                "current_graph_id": graph_id,
                "long_text_chapter_graph_ids": [],
                "error": f"主脉络已保存，但章节子图生成失败: {exc}",
                "retryable": False,
                "partial": True,
            }
    try:
        record_generation_saved(
            graph_id,
            save_kind="generated",
            chapter_graph_ids=chapter_ids,
        )
    except Exception as exc:
        logger.exception("脉络核心保存已完成，但完整保存事实登记失败: %s", exc)
        return {
            "current_graph_id": graph_id,
            "long_text_chapter_graph_ids": chapter_ids,
            "error": "脉络已保存，但完整保存事实未能安全登记；结果已保留，需核对后再继续。",
            "retryable": False,
            "partial": True,
        }
    return {
        "current_graph_id": graph_id,
        "long_text_chapter_graph_ids": chapter_ids,
        "retryable": False,
    }


def generate_and_save_graph(
    content: str,
    output_format: str = "both",
    supplementary_info: str = "",
    source_name: str = "",
    source_id: str | None = None,
    source_version_id: str | None = None,
    input_type: str = "text",
    selected_chapters: list[int] | None = None,
    learning_goal: str = "理解主线",
    generation_depth: str = "standard",
    llm=None,
) -> dict:
    """生成并保存脉络图（ReAct tool_generate_graph 使用），返回完整结果字段。"""
    ensure_job_active()
    ensure_no_committed_graph()
    fields = generate_graph_fields(
        content,
        output_format=output_format,
        supplementary_info=supplementary_info,
        selected_chapters=selected_chapters,
        learning_goal=learning_goal,
        generation_depth=generation_depth,
        llm=llm,
        source_id=source_id,
        source_version_id=source_version_id,
    )
    if fields.get("error"):
        return fields
    saved = save_generated_graph(
        content=content,
        input_type=input_type,
        source_name=source_name,
        source_id=source_id,
        source_version_id=source_version_id,
        graph_mermaid=fields.get("graph_mermaid") or "",
        graph_markdown=fields.get("graph_markdown") or "",
        node_payloads=fields.get("node_payloads") or "",
        knowledge_contract=fields.get("knowledge_contract") or {},
        long_text_tier=fields.get("long_text_tier") or "",
        long_text_chunks=fields.get("long_text_chunks") or [],
        chapter_payloads=fields.get("chapter_payloads") or [],
    )
    fields.update(saved)
    fields["long_text_chapter_graph_ids"] = saved.get("long_text_chapter_graph_ids") or []
    return fields
