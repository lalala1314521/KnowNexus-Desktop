"""Fixed, source-bound evaluation set and human semantic review scoring."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any


FIXTURE_ROOT = Path(__file__).resolve().parents[2] / "tests" / "fixtures"
DEFAULT_DATASET = FIXTURE_ROOT / "knowledge_extraction_gold_v3.json"
FROZEN_BASELINE_DATASET_V1 = FIXTURE_ROOT / "knowledge_extraction_gold_v1.json"


def load_dataset(path: Path = DEFAULT_DATASET) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def validate_dataset(dataset: dict[str, Any]) -> list[dict[str, str]]:
    issues: list[dict[str, str]] = []
    samples = dataset.get("samples")
    if not isinstance(samples, list) or len(samples) != 12:
        return [{"code": "sample_count", "message": "固定评测集必须恰有12份材料"}]
    seen_ids: set[str] = set()
    seen_types: set[str] = set()
    for sample_index, sample in enumerate(samples):
        sample_id = str(sample.get("id") or f"sample-{sample_index}")
        if sample_id in seen_ids:
            issues.append({"code": "duplicate_sample_id", "message": sample_id})
        seen_ids.add(sample_id)
        material_type = str(sample.get("material_type") or "")
        if not material_type or material_type in seen_types:
            issues.append({"code": "duplicate_or_missing_material_type", "message": sample_id})
        seen_types.add(material_type)
        source = str(sample.get("source_text") or "")
        digest = hashlib.sha256(source.encode("utf-8")).hexdigest()
        if sample.get("source_sha256") != digest:
            issues.append({"code": "source_hash_mismatch", "message": sample_id})
        for field in ("main_question", "key_points", "nodes", "relations", "forbidden_inferences", "question_types"):
            if field not in sample:
                issues.append({"code": "missing_annotation_field", "message": f"{sample_id}:{field}"})
        for point_index, point in enumerate(sample.get("key_points") or []):
            if not point.get("id") or not point.get("text") or not point.get("importance_reason"):
                issues.append({"code": "incomplete_key_point_annotation", "message": f"{sample_id}:kp-{point_index + 1}"})
            _validate_quotes(source, point.get("evidence") or [], issues, f"{sample_id}:key_points[{point_index}]")
        node_ids = {str(node.get("id") or "") for node in sample.get("nodes") or []}
        if len(node_ids) != len(sample.get("nodes") or []) or "" in node_ids:
            issues.append({"code": "invalid_gold_node_identity", "message": sample_id})
        relation_ids: set[str] = set()
        for relation_index, relation in enumerate(sample.get("relations") or []):
            relation_id = str(relation.get("id") or "")
            if not relation_id or relation_id in relation_ids:
                issues.append({"code": "invalid_gold_relation_identity", "message": f"{sample_id}:r-{relation_index + 1}"})
            relation_ids.add(relation_id)
            if relation.get("from") not in node_ids or relation.get("to") not in node_ids:
                issues.append({"code": "invalid_gold_relation_endpoint", "message": f"{sample_id}:{relation_id}"})
            if not relation.get("relation_type") or not isinstance(relation.get("directed"), bool):
                issues.append({"code": "incomplete_gold_relation", "message": f"{sample_id}:{relation_id}"})
            _validate_quotes(source, relation.get("evidence") or [], issues, f"{sample_id}:relations[{relation_index}]")
        if not sample.get("question_types"):
            issues.append({"code": "missing_question_types", "message": sample_id})
    return issues


def _validate_quotes(source: str, evidence: list[Any], issues: list[dict[str, str]], path: str) -> None:
    if not evidence:
        issues.append({"code": "missing_gold_evidence", "message": path})
        return
    for index, item in enumerate(evidence):
        quote = str(item.get("quote") or "") if isinstance(item, dict) else str(item)
        if not quote or quote not in source:
            issues.append({"code": "gold_evidence_not_in_source", "message": f"{path}[{index}]"})


def score_reviewed_sample(gold: dict[str, Any], review: dict[str, Any] | None) -> dict[str, Any]:
    """Score human decisions, never lexical overlap or model self-confidence."""
    if not review:
        return {"sample_id": gold["id"], "status": "not_run"}
    gold_points = {item["id"] for item in gold.get("key_points", [])}
    matched_points = set(review.get("matched_key_point_ids") or []) & gold_points
    key_point_recall = len(matched_points) / len(gold_points) if gold_points else 1.0
    candidates = review.get("candidate_relations") or []
    relation_correct = [
        item for item in candidates
        if item.get("type_correct") is True
        and item.get("direction_correct") is True
        and item.get("evidence_supported") is True
    ]
    relation_precision = len(relation_correct) / len(candidates) if candidates else None
    matched_gold_relations = {
        item.get("gold_relation_id") for item in candidates
        if item.get("gold_relation_id") and item in relation_correct
    }
    gold_relation_ids = {item["id"] for item in gold.get("relations", [])}
    relation_recall = len(matched_gold_relations & gold_relation_ids) / len(gold_relation_ids) if gold_relation_ids else 1.0
    # A precision-only score can be perfect after nearly every relation is omitted.
    # Keep the numerator visible so coverage is reviewed against the frozen gold set.
    matched_gold_count = len(matched_gold_relations & gold_relation_ids)
    unsupported_causes = sum(
        1 for item in candidates
        if str(item.get("relation_type") or "").lower() in {"cause", "causes", "导致"}
        and item.get("evidence_supported") is not True
    )
    return {
        "sample_id": gold["id"],
        "status": "reviewed",
        "key_point_recall": key_point_recall,
        "main_conclusion_preserved": bool(review.get("main_conclusion_preserved")),
        "relation_precision": relation_precision,
        "relation_recall": relation_recall,
        "matched_gold_relation_count": matched_gold_count,
        "gold_relation_count": len(gold_relation_ids),
        "candidate_relation_count": len(candidates),
        "unsupported_causal_edges": unsupported_causes,
        "forbidden_inference_count": int(review.get("forbidden_inference_count", 0)),
        "invalid_endpoint_count": int(review.get("invalid_endpoint_count", 0)),
        "duplicate_identity_count": int(review.get("duplicate_identity_count", 0)),
        "hierarchy_cycle_count": int(review.get("hierarchy_cycle_count", 0)),
        "citation_boundary_error_count": int(review.get("citation_boundary_error_count", 0)),
        "invalid_key_point_type_count": int(review.get("invalid_key_point_type_count", 0)),
        "invalid_node_type_count": int(review.get("invalid_node_type_count", 0)),
        "invalid_relation_type_count": int(review.get("invalid_relation_type_count", 0)),
        "other_contract_error_count": int(review.get("other_contract_error_count", 0)),
    }


def build_report(
    dataset: dict[str, Any],
    reviews: dict[str, dict[str, Any]] | None = None,
    outputs: dict[str, Any] | None = None,
) -> dict[str, Any]:
    reviews = reviews or {}
    validation_issues = validate_dataset(dataset)
    per_sample = [score_reviewed_sample(item, reviews.get(item["id"])) for item in dataset["samples"]]
    completed = [item for item in per_sample if item.get("status") == "reviewed"]
    review_output_issues: list[dict[str, str]] = []
    if outputs is not None:
        output_by_id = {item.get("sample_id"): item for item in outputs.get("samples", []) if isinstance(item, dict)}
        for item in dataset["samples"]:
            review = reviews.get(item["id"])
            if review is None:
                continue
            output = output_by_id.get(item["id"])
            if not output or output.get("status") != "completed":
                review_output_issues.append({"sample_id": item["id"], "code": "missing_completed_output"})
                continue
            expected = [str(relation.get("id")) for relation in output.get("contract", {}).get("relations", [])]
            actual = [str(relation.get("id")) for relation in review.get("candidate_relations", [])]
            if len(actual) != len(set(actual)) or set(actual) != set(expected):
                review_output_issues.append({"sample_id": item["id"], "code": "review_candidate_mismatch"})

    def average(key: str) -> float | None:
        values = [item[key] for item in completed if isinstance(item.get(key), (int, float))]
        return sum(values) / len(values) if values else None

    overall = {
        "reviewed_samples": len(completed),
        "total_samples": len(per_sample),
        "key_point_recall": average("key_point_recall"),
        "relation_precision": average("relation_precision"),
        "relation_recall": average("relation_recall"),
        "matched_gold_relation_count": sum(item["matched_gold_relation_count"] for item in completed),
        "gold_relation_count": sum(item["gold_relation_count"] for item in completed),
        "samples_without_gold_relation_coverage": [
            item["sample_id"] for item in completed
            if item["gold_relation_count"] and not item["matched_gold_relation_count"]
        ],
        "main_conclusions_preserved": sum(bool(item.get("main_conclusion_preserved")) for item in completed),
        "unsupported_causal_edges": sum(item.get("unsupported_causal_edges", 0) for item in completed),
        "forbidden_inference_count": sum(item.get("forbidden_inference_count", 0) for item in completed),
        "invalid_endpoint_count": sum(item.get("invalid_endpoint_count", 0) for item in completed),
        "duplicate_identity_count": sum(item.get("duplicate_identity_count", 0) for item in completed),
        "hierarchy_cycle_count": sum(item.get("hierarchy_cycle_count", 0) for item in completed),
        "citation_boundary_error_count": sum(item.get("citation_boundary_error_count", 0) for item in completed),
        "invalid_key_point_type_count": sum(item.get("invalid_key_point_type_count", 0) for item in completed),
        "invalid_node_type_count": sum(item.get("invalid_node_type_count", 0) for item in completed),
        "invalid_relation_type_count": sum(item.get("invalid_relation_type_count", 0) for item in completed),
        "other_contract_error_count": sum(item.get("other_contract_error_count", 0) for item in completed),
        "samples_below_key_point_recall_threshold": [
            item["sample_id"] for item in completed if item["key_point_recall"] < 0.85
        ],
    }
    quantitative_checks_pass = (
        not validation_issues
        and not review_output_issues
        and len(completed) == len(per_sample)
        and overall["key_point_recall"] is not None and overall["key_point_recall"] >= 0.85
        and all(item.get("key_point_recall", 0) >= 0.85 for item in completed)
        and overall["relation_precision"] is not None and overall["relation_precision"] >= 0.90
        and overall["matched_gold_relation_count"] > 0
        and not overall["samples_without_gold_relation_coverage"]
        and all(item.get("main_conclusion_preserved") for item in completed)
        and all(overall[key] == 0 for key in (
            "unsupported_causal_edges", "forbidden_inference_count", "invalid_endpoint_count", "duplicate_identity_count",
            "hierarchy_cycle_count", "citation_boundary_error_count", "invalid_key_point_type_count",
            "invalid_node_type_count", "invalid_relation_type_count", "other_contract_error_count",
        ))
    )
    if not completed:
        model_quality = "not_run"
    elif len(completed) < len(per_sample):
        model_quality = "incomplete"
    else:
        # The plan does not give a numeric relation-recall threshold. A second
        # independent semantic review and coverage decision are therefore required
        # before N05 can be called passed; this harness cannot certify them.
        model_quality = "needs_independent_coverage_review" if quantitative_checks_pass else "failed"
    return {
        "requirementId": "N05",
        "stepId": "S06",
        "dataset_id": dataset.get("dataset_id"),
        "dataset_validation": "passed" if not validation_issues else "failed",
        "dataset_issues": validation_issues,
        "review_output_issues": review_output_issues,
        "model_quality": model_quality,
        "overall": overall,
        "per_sample": per_sample,
        "thresholds": {
            "key_point_recall": 0.85,
            "key_point_recall_per_sample": 0.85,
            "relation_precision": 0.90,
            "relation_coverage": "every gold-positive sample needs a match; total recall needs independent semantic review",
            "unsupported_causal_edges": 0,
            "forbidden_inference_count": 0,
            "invalid_contract_types": 0,
            "invalid_node_types": 0,
            "other_contract_errors": 0,
        },
        "scoring_method": "human semantic decisions; exact source quote validation; no lexical-overlap proxy",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--reviews", type=Path)
    parser.add_argument("--outputs", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    dataset = load_dataset(args.dataset)
    reviews = json.loads(args.reviews.read_text(encoding="utf-8")) if args.reviews else {}
    outputs = json.loads(args.outputs.read_text(encoding="utf-8")) if args.outputs else None
    report = build_report(dataset, reviews, outputs)
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)


if __name__ == "__main__":
    main()
