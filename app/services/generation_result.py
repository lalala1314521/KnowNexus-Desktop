"""Read back the durable graph-generation result without exposing repository BLOBs."""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from typing import Any

from app.memory import repository


_PUBLIC_CONCEPT_FIELDS = (
    "id",
    "canonical_label",
    "summary",
    "domain_id",
    "mention_count",
    "created_at",
    "updated_at",
    "source_graph_title",
)

_PUBLIC_CACHE_STATES = frozenset({
    "pending", "building", "ready", "failed", "available", "unavailable",
    "disabled", "unknown", "not_applicable",
})

_PARTIAL_PENDING_FIELDS = (
    "status",
    "graph_id",
    "node_id",
    "label",
    "reason",
    "review_id",
    "candidate_ids",
    "semantic_sha256",
    "created",
)


def _partial_pending_item(item: Mapping, *, graph_id: str) -> dict | None:
    """Project one pending row only when it belongs to the verified graph."""
    if item.get("graph_id") != graph_id:
        return None
    review_id = item.get("review_id")
    node_id = item.get("node_id")
    if not isinstance(review_id, str) or not review_id:
        if not isinstance(node_id, str) or not node_id:
            return None
    projected = {key: item[key] for key in _PARTIAL_PENDING_FIELDS if key in item}
    projected["status"] = "pending_review"
    projected["graph_id"] = graph_id
    if not isinstance(projected.get("candidate_ids"), list):
        projected.pop("candidate_ids", None)
    else:
        projected["candidate_ids"] = [
            value for value in projected["candidate_ids"]
            if isinstance(value, str) and value
        ]
    if type(projected.get("created")) is not bool:
        projected.pop("created", None)
    if not isinstance(projected.get("semantic_sha256"), str):
        projected.pop("semantic_sha256", None)
    return projected


def _partial_pending_key(item: dict) -> tuple[str, ...] | None:
    review_id = item.get("review_id")
    if isinstance(review_id, str) and review_id:
        return ("review", review_id)
    graph_id = item.get("graph_id")
    node_id = item.get("node_id")
    reason = item.get("reason")
    if all(isinstance(value, str) and value for value in (graph_id, node_id, reason)):
        return ("mention", graph_id, node_id, reason)
    return None


def _validate_partial_failure_scope(
    manifest: dict[str, Any],
    job: dict[str, Any],
    *,
    graph_id: str,
    context: str,
) -> tuple[str, int, str, set[str], str]:
    if not isinstance(manifest, dict) or not isinstance(job, dict):
        raise TypeError(f"{context}上下文无效")
    job_id = job.get("id")
    attempt = job.get("attempt")
    root_graph_id = manifest.get("root_graph_id")
    manifest_graph_ids = {
        item.get("id") for item in manifest.get("graphs", [])
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    }
    bound_graph_ids = job.get("_core_manifest_graph_ids")
    if not isinstance(bound_graph_ids, (set, frozenset, list, tuple)):
        raise ValueError(f"{context}缺少清单图谱范围")
    bound_graph_id_set = {
        value for value in bound_graph_ids if isinstance(value, str)
    }
    manifest_sha256 = job.get("_core_manifest_sha256")
    if (
        not isinstance(job_id, str)
        or not job_id
        or manifest.get("job_id") != job_id
        or type(attempt) is not int
        or attempt <= 0
        or not isinstance(root_graph_id, str)
        or not root_graph_id
        or job.get("persisted_graph_id") != root_graph_id
        or not manifest_graph_ids
        or root_graph_id not in manifest_graph_ids
        or len(bound_graph_id_set) != len(bound_graph_ids)
        or bound_graph_id_set != manifest_graph_ids
        or graph_id not in manifest_graph_ids
        or not isinstance(manifest_sha256, str)
        or not re.fullmatch(r"[0-9a-f]{64}", manifest_sha256)
    ):
        raise ValueError(f"{context}身份与核心清单不匹配")
    return job_id, attempt, root_graph_id, manifest_graph_ids, manifest_sha256


def _collect_done_phase_projection(
    phase_receipts: list[dict[str, Any]],
    manifest_graph_ids: set[str],
) -> tuple[dict[tuple[str, ...], dict], bool, list[dict]]:
    pending_by_key: dict[tuple[str, ...], dict] = {}
    has_trusted_coverage = False
    projected_receipts = []
    for receipt in phase_receipts if isinstance(phase_receipts, list) else []:
        if (
            not isinstance(receipt, dict)
            or receipt.get("status") != "done"
            or receipt.get("phase_key") not in {"alignment", "memory", "auto_link", "quiz"}
            or receipt.get("graph_id") not in manifest_graph_ids
        ):
            continue
        receipt_graph_id = receipt["graph_id"]
        projected_receipts.append({
            "graph_id": receipt_graph_id,
            "phase_key": receipt["phase_key"],
            "status": "done",
        })
        if receipt.get("phase_key") != "alignment":
            continue
        phase_result = receipt.get("result")
        if not isinstance(phase_result, dict):
            continue
        phase_pending = phase_result.get("pending_mentions")
        if not isinstance(phase_pending, list):
            continue
        has_trusted_coverage = True
        for item in phase_pending:
            if not isinstance(item, Mapping):
                continue
            projected = _partial_pending_item(item, graph_id=receipt_graph_id)
            key = _partial_pending_key(projected) if projected is not None else None
            if key is not None:
                pending_by_key.setdefault(key, projected)
    return pending_by_key, has_trusted_coverage, projected_receipts


def _add_partial_pending_items(
    pending_by_key: dict[tuple[str, ...], dict],
    pending_mentions: list[dict] | None,
    *,
    graph_id: str,
) -> None:
    for item in pending_mentions if isinstance(pending_mentions, list) else []:
        if not isinstance(item, Mapping):
            continue
        projected = _partial_pending_item(item, graph_id=graph_id)
        key = _partial_pending_key(projected) if projected is not None else None
        if key is not None:
            pending_by_key.setdefault(key, projected)


def build_alignment_failure_result(
    manifest: dict[str, Any],
    job: dict[str, Any],
    *,
    phase_receipts: list[dict[str, Any]],
    graph_id: str,
    pending_mentions: list[dict] | None,
    pending_known: bool,
    failure_status: str,
    failure_type: str,
) -> dict[str, Any]:
    """Build a current-job-scoped partial result without claiming completion."""
    job_id, attempt, root_graph_id, manifest_graph_ids, manifest_sha256 = (
        _validate_partial_failure_scope(
            manifest, job, graph_id=graph_id, context="概念对齐部分失败",
        )
    )
    if failure_status not in {"failed", "needs_review"}:
        raise ValueError("概念对齐部分失败状态无效")
    if not isinstance(failure_type, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,79}", failure_type):
        failure_type = "Exception"

    pending_by_key, has_trusted_coverage, projected_receipts = (
        _collect_done_phase_projection(phase_receipts, manifest_graph_ids)
    )

    if pending_known:
        has_trusted_coverage = True
        _add_partial_pending_items(pending_by_key, pending_mentions, graph_id=graph_id)
    pending = list(pending_by_key.values())
    result = {
        "id": root_graph_id,
        "complete": False,
        "core_saved": True,
        "resumable": True,
        "retryable": False,
        "pending_count": None,
        "pending_observed_count": len(pending),
        "pending_completeness": "partial" if has_trusted_coverage else "unknown",
        "pending_mentions": pending,
        "alignment_failures": [{
            "graph_id": graph_id,
            "phase_key": "alignment",
            "status": failure_status,
            "type": failure_type,
        }],
        "phase_receipts": projected_receipts,
        "alignment_failure_scope": {
            "job_id": job_id,
            "attempt": attempt,
            "root_graph_id": root_graph_id,
            "manifest_sha256": manifest_sha256,
        },
        "warnings": [
            "图谱已保存，但概念对齐未完成；待核对项数量仅表示已观察到的部分。"
            if has_trusted_coverage
            else "图谱已保存，但概念对齐未完成；待核对项完整数量未知。"
        ],
    }
    json.dumps(result, ensure_ascii=False, allow_nan=False)
    return result


def build_postprocess_failure_result(
    manifest: dict[str, Any],
    job: dict[str, Any],
    *,
    phase_receipts: list[dict[str, Any]],
    graph_id: str,
    phase_key: str,
    failure_type: str,
) -> dict[str, Any]:
    """Project known pending reviews when a later post-save phase fails."""
    job_id, attempt, root_graph_id, manifest_graph_ids, manifest_sha256 = (
        _validate_partial_failure_scope(
            manifest, job, graph_id=graph_id, context="保存后处理部分失败",
        )
    )
    if phase_key not in {"memory", "auto_link", "quiz"}:
        raise ValueError("保存后处理失败阶段无效")
    if not isinstance(failure_type, str) or not re.fullmatch(
        r"[A-Za-z][A-Za-z0-9_]{0,79}", failure_type,
    ):
        failure_type = "Exception"

    pending_by_key, has_trusted_coverage, projected_receipts = (
        _collect_done_phase_projection(phase_receipts, manifest_graph_ids)
    )

    pending = list(pending_by_key.values())
    result = {
        "id": root_graph_id,
        "complete": False,
        "core_saved": True,
        "resumable": True,
        "retryable": False,
        "pending_count": None,
        "pending_observed_count": len(pending),
        "pending_completeness": "partial" if has_trusted_coverage else "unknown",
        "pending_mentions": pending,
        "postprocess_failures": [{
            "graph_id": graph_id,
            "phase_key": phase_key,
            "status": "failed",
            "type": failure_type,
        }],
        "phase_receipts": projected_receipts,
        "postprocess_failure_scope": {
            "job_id": job_id,
            "attempt": attempt,
            "root_graph_id": root_graph_id,
            "manifest_sha256": manifest_sha256,
        },
        "warnings": [
            "图谱已保存，但后续处理未完成；待核对项数量仅表示已观察到的部分。"
            if has_trusted_coverage
            else "图谱已保存，但后续处理未完成；待核对项完整数量未知。"
        ],
    }
    json.dumps(result, ensure_ascii=False, allow_nan=False)
    return result


def public_generation_cache(state: dict) -> dict | None:
    """Return categorical cache diagnostics without exposing cache identity/data."""
    raw = state.get("generation_cache") if isinstance(state, dict) else None
    if not isinstance(raw, dict):
        return None
    status = raw.get("status")
    if status not in {"hit", "miss", "bypass"}:
        return None
    public = {"status": status}
    if status == "bypass":
        reason = raw.get("reason")
        if isinstance(reason, str) and re.fullmatch(r"[A-Za-z0-9_.:-]{1,80}", reason):
            lowered = reason.lower()
            if not any(token in lowered for token in (
                "secret", "api_key", "password", "token", "sk-", "http",
            )):
                public["reason"] = reason
    embedding_status = raw.get("embedding_status")
    if embedding_status in _PUBLIC_CACHE_STATES:
        public["embedding_status"] = embedding_status
    return public


def project_public_concepts(rows: list[Mapping]) -> list[dict]:
    """Project repository concept rows through the established response allowlist."""
    projected = []
    for row in rows:
        if not isinstance(row, Mapping):
            raise TypeError("概念响应必须由映射行组成")
        projected.append({field: row[field] for field in _PUBLIC_CONCEPT_FIELDS})
    json.dumps(projected, ensure_ascii=False, allow_nan=False)
    return projected


def _concept_links_for_nodes(nodes: list[dict]) -> list[dict]:
    concept_ids = {node.get("concept_id") for node in nodes if node.get("concept_id")}
    if not concept_ids:
        return []
    links = repository.list_concept_links(limit=10000, min_confidence=0.0)
    return [
        link for link in links
        if link["from_concept"] in concept_ids and link["to_concept"] in concept_ids
    ]


def _read(label: str, callback, fallback, warnings: list[str]):
    try:
        return callback()
    except Exception as exc:
        warnings.append(f"{label}未完成：{type(exc).__name__}")
        return fallback


def build_persisted_generation_result(
    manifest: dict[str, Any],
    postprocess: dict[str, Any],
    job: dict[str, Any],
    *,
    stream_result: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build the public result from saved rows and safe phase receipts only."""
    if not isinstance(manifest, dict) or not isinstance(postprocess, dict):
        raise TypeError("持久生成结果上下文无效")
    root_graph_id = manifest.get("root_graph_id")
    chapter_ids = manifest.get("chapter_graph_ids")
    if not isinstance(root_graph_id, str) or not root_graph_id:
        raise ValueError("核心清单缺少根图谱身份")
    if not isinstance(chapter_ids, list) or any(not isinstance(item, str) for item in chapter_ids):
        raise ValueError("核心清单章节图谱身份无效")

    warnings = [item for item in postprocess.get("warnings", []) if isinstance(item, str)]
    readback_warnings: list[str] = []
    graph = _read(
        "读回脉络", lambda: repository.get_graph(root_graph_id), None, readback_warnings,
    )
    if graph is None:
        readback_warnings.append("读回脉络未找到已保存的图谱")
    nodes = _read(
        "读取节点", lambda: repository.get_nodes(root_graph_id), [], readback_warnings,
    )
    concepts = _read(
        "读取概念",
        lambda: project_public_concepts(repository.get_concepts_for_graph(root_graph_id)),
        [],
        readback_warnings,
    )
    concept_links = _read(
        "读取概念关系", lambda: _concept_links_for_nodes(nodes), [], readback_warnings,
    )
    chunk_count = _read(
        "读取原文分块",
        lambda: len(repository.list_content_chunks(root_graph_id)),
        0,
        readback_warnings,
    )
    warnings.extend(readback_warnings)

    phase_receipts = postprocess.get("phase_receipts")
    if not isinstance(phase_receipts, list):
        phase_receipts = []
    alignments = [
        item for item in phase_receipts
        if isinstance(item, dict) and item.get("phase_key") == "alignment"
    ]
    alignment_results = [
        item.get("result") for item in alignments if isinstance(item.get("result"), dict)
    ]
    pending_mentions: list[dict] = []
    pending_count = 0
    for phase_result in alignment_results:
        phase_pending = phase_result.get("pending_mentions")
        phase_pending = (
            [item for item in phase_pending if isinstance(item, dict)]
            if isinstance(phase_pending, list) else []
        )
        pending_mentions.extend(phase_pending)
        stored_count = phase_result.get("pending_count")
        pending_count += (
            stored_count
            if type(stored_count) is int and stored_count >= 0
            else len(phase_pending)
        )
    concept_report = None
    if alignment_results and all(
        result.get("report_details_complete") is True
        and type(result.get("aligned_mentions")) is int
        and isinstance(result.get("new_concepts"), list)
        and isinstance(result.get("reinforced"), list)
        and isinstance(result.get("new_links"), list)
        for result in alignment_results
    ):
        new_concepts = [
            item for result in alignment_results for item in result["new_concepts"]
        ]
        reinforced = [
            item for result in alignment_results for item in result["reinforced"]
        ]
        new_links = [
            item for result in alignment_results for item in result["new_links"]
        ]
        concept_report = {
            "graph_id": root_graph_id,
            "aligned_mentions": sum(result["aligned_mentions"] for result in alignment_results),
            "new_concepts": new_concepts,
            "reinforced": reinforced,
            "reinforced_concepts": reinforced,
            "new_links": new_links,
            "pending_links": len(new_links),
            "pending_count": pending_count,
            "pending_mentions": pending_mentions,
            "errors": [],
            "phase_count": len(alignment_results),
        }
    result: dict[str, Any] = {
        "id": root_graph_id,
        "title": graph.get("title") if graph else None,
        "graph_type": graph.get("graph_type") if graph else None,
        "mermaid": graph.get("mermaid_code") or "" if graph else "",
        "markdown": graph.get("markdown_outline") or "" if graph else "",
        "memory_snapshot_id": postprocess.get("memory_snapshot_id") or "",
        "memory_status": postprocess.get("memory_status") or "unknown",
        "concepts": concepts,
        "concept_links": concept_links,
        "pending_count": pending_count,
        "pending_mentions": pending_mentions,
        "long_text_report": {"chapters": len(chapter_ids)} if chapter_ids else {},
        "long_text_chapter_graph_ids": list(chapter_ids),
        "chunk_count": chunk_count,
        "nodes": nodes,
        "phase_receipts": [
            {
                "graph_id": item.get("graph_id"),
                "phase_key": item.get("phase_key"),
                "status": item.get("status"),
            }
            for item in phase_receipts
            if isinstance(item, dict)
        ],
        "trace": list(job.get("trace") or []),
        "total_tokens": int(job.get("total_tokens") or 0),
        "core_saved": True,
        "retryable": False,
        "resumable": False,
        "complete": bool(postprocess.get("complete")) and not readback_warnings,
    }
    if manifest.get("post_options", {}).get("auto_link") is False:
        result["auto_links"] = []
    elif isinstance(postprocess.get("auto_links"), list):
        result["auto_links"] = list(postprocess["auto_links"])
    # A report is shown only when the phase receipts preserve a complete,
    # trustworthy breakdown. A resumed partial phase can have real effects
    # without an attribution receipt, so empty lists would claim false zeros.
    if concept_report is not None:
        result["concept_report"] = concept_report
    # Cache diagnostics are available only on the original generation attempt.
    if isinstance(stream_result, dict) and isinstance(stream_result.get("generation_cache"), dict):
        cache = public_generation_cache(stream_result)
        if cache is not None:
            result["generation_cache"] = cache
    if warnings:
        result["warnings"] = warnings
    # Validate the complete result without coercion so BLOBs/non-finite values fail
    # into the route's durable-readback warning boundary instead of leaking outward.
    json.dumps(result, ensure_ascii=False, allow_nan=False)
    return result
