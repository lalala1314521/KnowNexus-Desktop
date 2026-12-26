"""Version-bound exploration and curation APIs for the knowledge galaxy."""

from typing import Any, Callable

from fastapi import APIRouter, Path, Query
from fastapi.responses import JSONResponse

from app.memory.repos.galaxy_snapshot_repo import MAX_SIGNED_TOKEN_CHARS, SnapshotConflict
from app.services import galaxy_curation, galaxy_snapshot
from app.web.dependencies import ensure_database
from app.web.routers.common import ApiError, ok
from app.web.schemas import GalaxyRelationReview

router = APIRouter(prefix="/galaxy", tags=["galaxy"])


def _read(call: Callable[..., dict[str, Any]], *args: Any, **kwargs: Any) -> dict[str, Any]:
    try:
        return ok(call(*args, **kwargs))
    except SnapshotConflict as exc:
        raise ApiError("星图快照已过期或数据已变化，请刷新后重试", status=409) from exc
    except galaxy_snapshot.GalaxyResourceNotFound as exc:
        raise ApiError("星图对象不存在", status=404) from exc
    except ValueError as exc:
        raise ApiError(f"星图请求参数不合法：{exc}", status=422) from exc


@router.get("/concepts/{concept_id}/reviews")
def get_galaxy_reviews(
    concept_id: str,
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    status: str = Query("all", pattern="^(all|pending|confirmed|rejected)$"),
    offset: int = Query(0, ge=0, le=2**31 - 1),
    limit: int = Query(10, ge=1, le=50),
):
    ensure_database()
    return _read(galaxy_curation.review_queue, concept_id, snapshot_token, status, offset, limit)


@router.patch("/links/{link_id}/review")
def review_galaxy_link(link_id: str, payload: GalaxyRelationReview):
    ensure_database()
    try:
        return _read(galaxy_curation.review_link, link_id, **payload.model_dump())
    except galaxy_curation.ReviewConflict as exc:
        raise ApiError({"code": "review_conflict", "message": str(exc), "details": {}}, status=409) from exc


@router.get("/concepts/{concept_id}/merges")
def get_galaxy_merges(
    concept_id: str,
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    offset: int = Query(0, ge=0, le=2**31 - 1),
    limit: int = Query(10, ge=1, le=50),
):
    ensure_database()
    return _read(galaxy_curation.merge_history, concept_id, snapshot_token, offset, limit)


@router.get("/overview")
def get_galaxy_overview() -> dict[str, Any]:
    ensure_database()
    return _read(galaxy_snapshot.open_overview)


@router.get("/concepts")
def get_galaxy_concepts(
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    cursor: str | None = Query(None, min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    domain_id: str | None = Query(None, min_length=1, max_length=256),
    limit: int = Query(galaxy_snapshot.DEFAULT_PAGE_SIZE, ge=1, le=galaxy_snapshot.MAX_CONCEPT_PAGE_SIZE),
) -> dict[str, Any]:
    ensure_database()
    return _read(
        galaxy_snapshot.page_concepts,
        snapshot_token,
        cursor=cursor,
        domain_id=domain_id,
        limit=limit,
    )


@router.get("/focus")
def get_galaxy_focus(
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    concept_id: str = Query(..., min_length=1, max_length=256),
    depth: int = Query(galaxy_snapshot.DEFAULT_FOCUS_DEPTH, ge=1, le=galaxy_snapshot.MAX_FOCUS_DEPTH),
    node_limit: int = Query(
        galaxy_snapshot.DEFAULT_FOCUS_NODE_LIMIT,
        ge=1,
        le=galaxy_snapshot.MAX_FOCUS_NODE_LIMIT,
    ),
    link_limit: int = Query(
        galaxy_snapshot.DEFAULT_FOCUS_LINK_LIMIT,
        ge=1,
        le=galaxy_snapshot.MAX_FOCUS_LINK_LIMIT,
    ),
    min_confidence: float | None = Query(None, ge=0.0, le=1.0, allow_inf_nan=False),
    include_pending: bool = True,
) -> dict[str, Any]:
    ensure_database()
    return _read(
        galaxy_snapshot.focus_concept,
        snapshot_token,
        concept_id,
        depth=depth,
        node_limit=node_limit,
        link_limit=link_limit,
        min_confidence=min_confidence,
        include_pending=include_pending,
    )


@router.get("/search")
def search_galaxy_concepts(
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    query: str = Query(..., min_length=1, max_length=256),
    cursor: str | None = Query(None, min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    domain_id: str | None = Query(None, min_length=1, max_length=256),
    limit: int = Query(galaxy_snapshot.DEFAULT_PAGE_SIZE, ge=1, le=galaxy_snapshot.MAX_CONCEPT_PAGE_SIZE),
) -> dict[str, Any]:
    ensure_database()
    return _read(
        galaxy_snapshot.search_concepts,
        snapshot_token,
        query,
        cursor=cursor,
        domain_id=domain_id,
        limit=limit,
    )


@router.get("/links")
def get_galaxy_links(
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    cursor: str | None = Query(None, min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    domain_id: str | None = Query(None, min_length=1, max_length=256),
    limit: int = Query(galaxy_snapshot.DEFAULT_PAGE_SIZE, ge=1, le=galaxy_snapshot.MAX_LINK_PAGE_SIZE),
    min_confidence: float | None = Query(None, ge=0.0, le=1.0, allow_inf_nan=False),
    include_pending: bool = True,
) -> dict[str, Any]:
    ensure_database()
    return _read(
        galaxy_snapshot.page_links,
        snapshot_token,
        cursor=cursor,
        domain_id=domain_id,
        limit=limit,
        min_confidence=min_confidence,
        include_pending=include_pending,
    )


@router.get("/path")
def get_galaxy_path(
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    start_id: str = Query(..., min_length=1, max_length=256),
    end_id: str = Query(..., min_length=1, max_length=256),
    max_nodes: int = Query(galaxy_snapshot.DEFAULT_PATH_MAX_NODES, ge=1, le=galaxy_snapshot.MAX_PATH_NODES),
    max_edges: int = Query(galaxy_snapshot.DEFAULT_PATH_MAX_EDGES, ge=1, le=galaxy_snapshot.MAX_PATH_EDGES),
    max_depth: int = Query(galaxy_snapshot.DEFAULT_PATH_MAX_DEPTH, ge=0, le=galaxy_snapshot.MAX_PATH_DEPTH),
    min_confidence: float | None = Query(None, ge=0.0, le=1.0, allow_inf_nan=False),
    include_pending: bool = True,
) -> dict[str, Any]:
    ensure_database()
    return _read(
        galaxy_snapshot.find_path,
        snapshot_token,
        start_id,
        end_id,
        max_nodes=max_nodes,
        max_edges=max_edges,
        max_depth=max_depth,
        min_confidence=min_confidence,
        include_pending=include_pending,
    )


@router.get("/concepts/{concept_id}")
def get_galaxy_concept_detail(
    concept_id: str,
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    limit: int = Query(galaxy_snapshot.DEFAULT_DETAIL_LIMIT, ge=1, le=galaxy_snapshot.MAX_DETAIL_LIMIT),
) -> dict[str, Any]:
    ensure_database()
    return _read(galaxy_snapshot.concept_detail, snapshot_token, concept_id, limit=limit)


@router.get("/links/{link_id}/source-evidence")
def get_galaxy_link_source_evidence(
    link_id: str,
    snapshot_token: str = Query(..., min_length=1, max_length=MAX_SIGNED_TOKEN_CHARS),
    limit: int = Query(galaxy_snapshot.DEFAULT_EVIDENCE_LIMIT, ge=1, le=galaxy_snapshot.MAX_EVIDENCE_LIMIT),
) -> dict[str, Any]:
    ensure_database()
    return _read(galaxy_snapshot.link_source_evidence, snapshot_token, link_id, limit=limit)


@router.post("/domains/refresh", status_code=202)
def start_galaxy_domain_refresh(
    timeout_seconds: float = Query(180.0, gt=0.0, le=1800.0, allow_inf_nan=False),
) -> JSONResponse:
    from app.services import domain_refresh_jobs

    try:
        run = domain_refresh_jobs.submit_domain_refresh(timeout_seconds=timeout_seconds)
    except domain_refresh_jobs.DomainRefreshDispatchError as exc:
        return JSONResponse(
            status_code=503,
            content={"ok": False, "data": {"run": exc.run}, "error": str(exc)},
        )
    except domain_refresh_jobs.DomainRefreshTimeoutError as exc:
        raise ApiError(str(exc), status=422) from exc
    except domain_refresh_jobs.DomainRefreshScopeError as exc:
        raise ApiError(str(exc), status=409) from exc
    except domain_refresh_jobs.DomainRefreshJobError as exc:
        return JSONResponse(
            status_code=503,
            content={"ok": False, "data": None, "error": str(exc)},
        )
    if (run.get("status") == "error"
            and run.get("error_code") in {"queue_full", "dispatch_error"}):
        return JSONResponse(
            status_code=503,
            content={"ok": False, "data": {"run": run},
                     "error": str(run.get("error") or "领域刷新任务未能进入本地队列")},
        )
    return JSONResponse(
        status_code=202,
        content={"ok": True, "data": run, "error": None},
    )


@router.get("/domains/refresh/{run_id}")
def get_galaxy_domain_refresh(
    run_id: str = Path(..., min_length=1, max_length=128),
) -> dict[str, Any]:
    from app.services import domain_refresh_jobs

    try:
        run = domain_refresh_jobs.get_domain_refresh_run(run_id)
    except domain_refresh_jobs.DomainRefreshScopeError as exc:
        raise ApiError(str(exc), status=409) from exc
    if run is None:
        raise ApiError("领域刷新任务不存在", status=404)
    return ok(run)
