"""/api/v1 统一检索路由：资料正文、随记、划线、白板与空间。"""

from fastapi import APIRouter

from app.memory.database import init_db
from app.services import search as search_service
from app.web.routers.common import ApiError, ok

router = APIRouter()


@router.get("/search")
def search_everything(
    q: str = "",
    types: str = "",
    limit: str = "20",
    offset: str = "0",
):
    """统一检索入口；非法的 q/types/limit/offset 一律返回 400 错误包。"""
    init_db()
    try:
        query = search_service.normalize_query(q)
        selected = search_service.resolve_types(types)
        page_limit = search_service.parse_limit(limit)
        page_offset = search_service.parse_offset(offset)
    except search_service.SearchQueryError as exc:
        raise ApiError(str(exc), status=400) from exc
    return ok(
        search_service.search(
            query,
            types=selected,
            limit=page_limit,
            offset=page_offset,
        )
    )
