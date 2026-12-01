"""/api/v1 报告域路由：学习路径、周报、成就。"""

from fastapi import APIRouter

from app.memory import repository
from app.memory.database import init_db
from app.web.routers.common import ApiError, ok
from app.web.schemas import LearningTimeRecord

router = APIRouter()


@router.get("/learning-path")
def learning_path(target: str = "", concept_id: str | None = None):
    if not target.strip() and not (concept_id or "").strip():
        raise ApiError("需要提供目标概念")
    from app.services.learning_path import (
        AmbiguousLearningTargetError,
        build_learning_path,
        resolve_target,
    )
    try:
        concept = resolve_target(target.strip(), concept_id=concept_id)
    except AmbiguousLearningTargetError as exc:
        raise ApiError({
            "code": "ambiguous_learning_target",
            "message": str(exc),
            "details": {
                "candidates": exc.candidates,
                "has_more": exc.has_more,
            },
        }, status=409) from exc
    if not concept:
        raise ApiError("没有找到匹配的概念", status=404)
    return ok({
        "target": concept,
        "path": build_learning_path(concept["id"]),
    })


@router.get("/weekly-report")
def weekly_report():
    from app.services.weekly_report import generate_weekly_report
    return ok(generate_weekly_report())


@router.post("/activity/learning-time")
def record_learning_time(payload: LearningTimeRecord):
    init_db()
    return ok(repository.record_learning_time(payload.duration_seconds, payload.route))


@router.get("/achievements")
def achievements():
    from app.services.achievements import get_achievements
    return ok(get_achievements())
