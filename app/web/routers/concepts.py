"""/api/v1 概念层域路由：概念、概念链接、星图、领域、路径。"""

from fastapi import APIRouter, Query

from app.memory import repository
from app.memory.repos.concept_merge_repo import (
    ConceptMergeConflict,
    apply_concept_merge,
    preview_concept_merge,
    undo_concept_merge,
)
from app.memory.repos.concept_alignment_review_repo import (
    ConceptAlignmentReviewConflict,
    get_concept_alignment_review,
    list_concept_alignment_reviews,
    resolve_concept_alignment_review,
)
from app.web.dependencies import ensure_database
from app.web.routers.common import ApiError, ok
from app.web.schemas import (
    ConceptAlignmentReviewResolveRequest,
    ConceptLinkStatusUpdate,
    ConceptMergePreviewRequest,
    ConceptMergeRequest,
)

router = APIRouter()


def _raise_alignment_review_error(exc: ConceptAlignmentReviewConflict):
    status = 404 if exc.code == "review_not_found" else 409
    raise ApiError({"code": exc.code, "message": str(exc), "details": exc.details}, status=status) from exc


@router.get("/concept-alignment-reviews")
def list_alignment_reviews(
    limit: int = Query(50, ge=1, le=50),
    after_id: str = "",
    graph_id: str = "",
    state: str = Query(
        "",
        pattern="^(pending|needs_refresh|confirmed|rejected|superseded)?$",
    ),
):
    ensure_database()
    try:
        return ok(list_concept_alignment_reviews(
            limit=limit,
            after_id=after_id or None,
            graph_id=graph_id or None,
            state=state or None,
        ))
    except ValueError as exc:
        raise ApiError(str(exc), status=422) from exc


@router.get("/concept-alignment-reviews/{review_id}")
def get_alignment_review(review_id: str):
    ensure_database()
    try:
        review = get_concept_alignment_review(review_id)
    except ConceptAlignmentReviewConflict as exc:
        _raise_alignment_review_error(exc)
    if review is None:
        raise ApiError({"code": "review_not_found", "message": "概念对齐待审记录不存在", "details": {}}, status=404)
    return ok(review)


@router.post("/concept-alignment-reviews/{review_id}/resolve")
def resolve_alignment_review(review_id: str, payload: ConceptAlignmentReviewResolveRequest):
    ensure_database()
    try:
        return ok(resolve_concept_alignment_review(
            review_id,
            action=payload.action,
            candidate_concept_id=payload.candidate_concept_id,
            preview_token=payload.preview_token,
        ))
    except ConceptAlignmentReviewConflict as exc:
        _raise_alignment_review_error(exc)


@router.get("/concepts")
def list_concepts(graph_id: str = "", limit: int = 200):
    ensure_database()
    if graph_id:
        return ok(repository.get_concepts_for_graph(graph_id))
    return ok(repository.list_concepts(limit=min(limit, 1000)))


@router.post("/concepts/merge")
def merge_concepts(payload: ConceptMergeRequest):
    ensure_database()
    try:
        return ok(apply_concept_merge(
            payload.winner_id, payload.loser_id, payload.preview_token
        ))
    except ConceptMergeConflict as exc:
        raise ApiError({"code": exc.code, "message": str(exc), "details": exc.details}, status=409) from exc


@router.post("/concepts/merge/preview")
def preview_merge_concepts(payload: ConceptMergePreviewRequest):
    try:
        return ok(preview_concept_merge(payload.winner_id, payload.loser_id))
    except ConceptMergeConflict as exc:
        raise ApiError({"code": exc.code, "message": str(exc), "details": exc.details}, status=409) from exc


@router.post("/concepts/merges/{merge_id}/undo")
def undo_merge_concepts(merge_id: str):
    ensure_database()
    try:
        return ok(undo_concept_merge(merge_id))
    except ConceptMergeConflict as exc:
        raise ApiError({"code": exc.code, "message": str(exc), "details": exc.details}, status=409) from exc


@router.get("/concepts/{concept_id}")
def get_concept(concept_id: str):
    concept = repository.get_concept(concept_id)
    if not concept:
        raise ApiError("概念不存在", status=404)
    stored_links = repository.list_concept_links_for_concept(concept_id)
    try:
        from app.memory.database import get_connection
        from app.memory.repos.galaxy_snapshot_repo import fetch_derived_graph_relation_links

        conn = get_connection()
        try:
            existing_pairs = {
                (str(item["from_concept"]), str(item["to_concept"]))
                for item in stored_links
            }
            derived = [
                link
                for link in fetch_derived_graph_relation_links(conn, existing_pairs=existing_pairs, limit=2000)
                if link["from_concept"] == concept_id or link["to_concept"] == concept_id
            ]
            stored_links = [*stored_links, *derived]
        finally:
            conn.close()
    except Exception:
        pass
    return ok({
        "concept": concept,
        "mentions": repository.list_concept_mentions(concept_id),
        "links": stored_links,
    })


@router.delete("/concepts/{concept_id}")
def delete_concept(concept_id: str):
    if not repository.delete_concept(concept_id):
        raise ApiError("概念不存在", status=404)
    return ok({"id": concept_id})


@router.get("/concept-links")
def list_concept_links(
    status: str = "",
    min_confidence: float = 0.0,
    limit: int = 200,
):
    return ok(repository.list_concept_links(
        limit=min(limit, 1000),
        status=status or None,
        min_confidence=min_confidence,
    ))


@router.get("/concept-links/{link_id}/source-evidence")
def get_concept_link_source_evidence(link_id: str):
    ensure_database()
    items = repository.list_concept_link_source_evidence(link_id)
    if items is None:
        raise ApiError("概念关系不存在", status=404)
    return ok({"link_id": link_id, "items": items, "status": "found" if items else "not_found"})


@router.patch("/concept-links/{link_id}")
def update_concept_link(link_id: str, payload: ConceptLinkStatusUpdate):
    if not repository.update_concept_link_status(link_id, payload.status):
        raise ApiError("概念链接不存在", status=404)
    return ok({"id": link_id, "status": payload.status})


@router.delete("/concept-links/{link_id}")
def delete_concept_link(link_id: str):
    if not repository.delete_concept_link(link_id):
        raise ApiError("概念链接不存在", status=404)
    return ok({"id": link_id})


@router.get("/galaxy")
def get_galaxy():
    ensure_database()
    from app.services import galaxy_snapshot
    return ok(galaxy_snapshot.legacy_galaxy())


@router.get("/experience/overview")
def get_experience_overview():
    """一次读取新前端工作台所需的稳定数据契约。"""
    ensure_database()
    from app.services import galaxy_snapshot
    return ok(galaxy_snapshot.experience_overview())


@router.post("/domains/refresh")
def refresh_domains():
    ensure_database()
    from app.services.domain_refresh import DomainDatabaseMismatch, DomainInputChanged
    from app.services.domains import refresh_domains as run_refresh
    try:
        return ok(run_refresh())
    except (DomainInputChanged, DomainDatabaseMismatch) as exc:
        raise ApiError({
            "code": "domain_refresh_conflict",
            "message": "领域刷新依据已变化，请重新读取后再操作。",
            "details": {},
        }, status=409) from exc


@router.get("/concepts/{start_id}/path/{end_id}")
def concept_path(start_id: str, end_id: str):
    from app.services.knowledge_path import explain_path, find_shortest_path_with_edges
    path, relations = find_shortest_path_with_edges(start_id, end_id)
    if not path:
        return ok({"path": [], "explanation": "当前概念网络中没有连通路径"})
    return ok({
        "path": path,
        "relations": relations,
        "explanation": explain_path(path, relations=relations),
    })


@router.get("/concepts/{concept_id}/curve")
def concept_curve(concept_id: str):
    concept = repository.get_concept(concept_id)
    if not concept:
        raise ApiError("概念不存在", status=404)
    return ok({
        "concept": concept,
        "history": repository.list_review_history(concept_id),
    })


@router.post("/graphs/{graph_id}/concepts/align")
def align_graph(graph_id: str):
    if not repository.get_graph(graph_id):
        raise ApiError("脉络图不存在", status=404)
    from app.services.concept_alignment import align_graph_nodes
    result = align_graph_nodes(graph_id)
    return ok(result.to_dict())
