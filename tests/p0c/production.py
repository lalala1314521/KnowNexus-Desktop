"""Observe the unchanged standard graph path. Hooks never change returned values."""
from contextlib import ExitStack
from functools import wraps
from unittest.mock import patch

from app.services import graph_generation as graph, longtext, question_grounding
from app.services.knowledge_contract import _normalize_evidence


def _statements(rows):
    return [r["text"] for r in rows if isinstance(r, dict) and isinstance(r.get("text"), str)]


def production(source, client):
    trace = dict(branch="unknown", windows=0, raw=[], aligned=[], reselected=[], supplements=[],
                 before_supplement=[], questions=[], issues=[])
    hooks = ExitStack()

    def observe(module, name, callback, before=False):
        original = getattr(module, name)

        @wraps(original)
        def call(*args, **kwargs):
            if before:
                callback(args, None)
            value = original(*args, **kwargs)
            if not before:
                callback(args, value)
            return value

        hooks.enter_context(patch.object(module, name, call))

    def located(rows):
        found = []
        for item in rows:
            if not isinstance(item, dict):
                continue
            spans = item.get("spans")
            if spans is None:
                spans = _normalize_evidence(item.get("evidence"), source, [], "key_points")
            valid = [s for s in spans if isinstance(s, dict) and type(s.get("start")) is int and type(s.get("end")) is int
                     and 0 <= s["start"] < s["end"] <= len(source)
                     and source[s["start"]:s["end"]] == s.get("quote") and s.get("valid", True)]
            if valid:
                found.append({"text": item.get("text"), "evidence": valid})
        return found

    def single(args, value):
        trace.update(branch="single", windows=1)
        contract = value.get("knowledge_contract") or {}
        trace["raw"] = _statements(contract.get("key_points") or [])
        trace["raw_question"] = contract.get("main_question", "")
        trace["aligned"] = located(contract.get("key_points") or [])

    def parallel(args, value):
        trace.update(branch="multi" if len(args[0]) > 1 else "single", windows=len(args[0]), tier="M")

    def proposals(args, value):
        data = args[0]
        if isinstance(data, dict):
            trace["raw"].extend(_statements(data.get("key_points") or []))
            quotes = data.get("quotes")
            if isinstance(quotes, list):
                trace["raw"].extend(q for q in quotes if isinstance(q, str))

    def record_question(args, value):
        trace["raw_question"] = args[0]
        trace["questions"].append((args[0], *value))

    def grounded(args, value):
        if args[2].endswith(".key_points"):
            trace["aligned"].extend(located(value))

    def by_id(args, value):
        trace["reselected"].extend(_statements(value[1]))

    def points_into(key):
        def save(args, value):
            trace[key].extend(located(value))
        return save

    with hooks:
        observe(graph, "_extract_graph_output", single)
        observe(graph, "_generate_single_shot", lambda a, _: trace.update(tier="S", branch="single", windows=1), True)
        observe(longtext, "_parallel_extract_payloads", parallel)
        observe(longtext, "_parse_map", proposals, True)
        observe(longtext.layered_extraction, "decode", proposals, True)
        observe(longtext, "_ground_chunk", grounded)
        observe(longtext, "distinct_evidence", points_into("before_supplement"))
        observe(longtext.evidence_selection, "materialize", by_id)
        observe(longtext.evidence_selection, "coverage_points", points_into("supplements"))
        observe(question_grounding, "ground", record_question)
        hooks.enter_context(patch.object(longtext, "embed_texts_detailed",
                                         return_value={"semantic_available": False, "backend": "isolated"}))
        try:
            data = graph._generate_graph_fields_impl(source, llm=client, generation_depth="standard")
        except Exception as exc:
            trace["issues"].append(["exception", type(exc).__name__])
            data = {}
    if data.get("error"):
        trace["issues"].append(["generation", str(data["error"])[:160]])
    contract = data.get("knowledge_contract") or {}
    nodes = {node.get("id"): node.get("label") or node.get("title") for node in contract.get("nodes", [])
             if isinstance(node, dict)}
    edges = []
    for edge in contract.get("relations", []):
        if isinstance(edge, dict):
            edges.append(dict(subject=nodes.get(edge.get("from"), edge.get("from")),
                              predicate=edge.get("relation_type"), object=nodes.get(edge.get("to"), edge.get("to")),
                              claim=edge.get("claim"), directed=edge.get("directed"),
                              modality=edge.get("modality"), evidence=edge.get("evidence", [])))
    points = []
    for item in contract.get("key_points", []):
        if isinstance(item, dict):
            ev = _normalize_evidence(item.get("evidence"), source, [], "key_points")
            points.append({"text": item.get("text"), "evidence": ev})
    if trace.get("tier") == "S":
        trace["before_supplement"] = points
    report = data.get("long_text_report", {})
    trace.update(tier=data.get("long_text_tier", trace.get("tier")), points=points, relations=edges,
                 question=contract.get("main_question"), markdown=data.get("graph_markdown", ""),
                 mermaid=data.get("graph_mermaid", ""), recovery=report.get("extraction_recovery"),
                 reduction=report.get("reduction"), relation_report=contract.get("relation_generation"))
    return trace
