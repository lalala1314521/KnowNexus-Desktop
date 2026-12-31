"""FastAPI 应用与启动入口。"""

import logging
import sys
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.logging_config import setup_logging
from app.memory.database import init_db
from app.web.api import ApiError, router
from app.web.routers.system import APP_VERSION
from app.web.sidecar import (
    SIDECAR_TOKEN_HEADER,
    active_sidecar_token,
    allowed_desktop_origins,
    is_valid_sidecar_token,
)
from app.services.source_storage import reconcile_source_objects

setup_logging()
BASE_DIR = Path(__file__).resolve().parent
logger = logging.getLogger(__name__)


class NoCacheStaticFiles(StaticFiles):
    """静态资源禁用浏览器缓存，保证前端模块每次拉取最新版本。"""

    def file_response(self, *args, **kwargs):
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = "no-store, max-age=0"
        return response


def _frontend_index_response():
    """Serve the built study UI or explain how to build it when it is absent."""
    built_index = BASE_DIR / "static" / "app" / "index.html"
    if not built_index.is_file():
        return HTMLResponse(
            status_code=503,
            headers={"Cache-Control": "no-store"},
            content=(
                "<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\">"
                "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
                "<title>前端尚未构建 · 脉络</title><main><h1>前端生产包尚未构建</h1>"
                "<p>请先在 frontend 目录执行 <code>npm ci</code> 和 <code>npm run build</code>，"
                "再重新启动服务。</p></main></html>"
            ),
        )
    return FileResponse(
        built_index,
        media_type="text/html; charset=utf-8",
        headers={"Cache-Control": "no-cache"},
    )


class SidecarCorsMiddleware:
    """Apply strict desktop CORS headers ONLY while authenticated Sidecar mode is active."""

    def __init__(self, app):
        self.app = app
        self._allow_methods = b"GET, POST, PUT, PATCH, DELETE, OPTIONS"
        self._allow_headers = f"Content-Type, {SIDECAR_TOKEN_HEADER}, Accept".encode("ascii")

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http" or not active_sidecar_token():
            await self.app(scope, receive, send)
            return

        origin = ""
        for raw_key, raw_val in scope.get("headers") or ():
            if raw_key.lower() == b"origin":
                origin = raw_val.decode("latin-1").strip()
                break

        allowed = bool(origin and origin in allowed_desktop_origins())
        method = str(scope.get("method") or "GET").upper()
        if method == "OPTIONS":
            headers = [(b"vary", b"Origin")]
            if allowed:
                headers.extend([
                    (b"access-control-allow-origin", origin.encode("ascii")),
                    (b"access-control-allow-methods", self._allow_methods),
                    (b"access-control-allow-headers", self._allow_headers),
                    (b"access-control-max-age", b"600"),
                ])
            await send({
                "type": "http.response.start",
                "status": 204 if allowed else 403,
                "headers": headers,
            })
            await send({"type": "http.response.body", "body": b""})
            return

        if not allowed:
            await self.app(scope, receive, send)
            return

        origin_bytes = origin.encode("ascii")

        async def send_with_cors(message):
            if message.get("type") == "http.response.start":
                headers = list(message.get("headers") or ())
                headers.append((b"access-control-allow-origin", origin_bytes))
                headers.append((b"vary", b"Origin"))
                message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, send_with_cors)


class SidecarAuthMiddleware:
    """Enforce constant-time X-KnowNexus-Token authentication in desktop Sidecar mode."""

    def __init__(self, app):
        self.app = app
        self._header_key = SIDECAR_TOKEN_HEADER.lower().encode("ascii")

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        if not active_sidecar_token():
            await self.app(scope, receive, send)
            return

        path = str(scope.get("path") or "")
        method = str(scope.get("method") or "GET").upper()
        if method == "OPTIONS" or not (path == "/api/v1" or path.startswith("/api/v1/")):
            await self.app(scope, receive, send)
            return

        provided = ""
        for raw_key, raw_val in scope.get("headers") or ():
            if raw_key.lower() == self._header_key:
                provided = raw_val.decode("latin-1")
                break

        if not is_valid_sidecar_token(provided):
            response = JSONResponse(
                status_code=401,
                content={"ok": False, "data": None, "error": "Sidecar 认证令牌无效或缺失"},
            )
            await response(scope, receive, send)
            return

        await self.app(scope, receive, send)


def create_app() -> FastAPI:
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        from app.web.routers.system import apply_web_storage_overrides_if_present

        apply_web_storage_overrides_if_present()
        init_db()
        try:
            from app.services.board_images import recover
            recover()
        except Exception:
            logger.exception("启动时核对白板暂存图片失败，保留文件供下次核对")
        try:
            from app.services.jobs import recover_interrupted_jobs

            recovered = recover_interrupted_jobs()
            if recovered:
                logger.info("启动时已核对并结束 %d 个中断或超时的生成任务", recovered)
        except Exception:
            logger.exception("启动时核对生成任务失败，将在读取任务时再次核对")
        report = reconcile_source_objects()
        if report["recovered"]:
            logger.warning("启动时从已校验暂存文件恢复资料原件：%s 项", len(report["recovered"]))
        if report["missing"] or report["corrupt"] or report["orphans"] or report["error"]:
            logger.warning(
                "资料原件扫描发现异常：missing=%s corrupt=%s orphans=%s error=%s",
                len(report["missing"]), len(report["corrupt"]), len(report["orphans"]), report["error"],
            )
        try:
            yield
        finally:
            try:
                from app.services import jobs

                jobs.shutdown_runtime(timeout_seconds=5.0)
            except Exception:
                logger.exception("后台任务runtime未能在应用关闭期限内停止")
            try:
                from app.services import domain_refresh_jobs

                domain_refresh_jobs.stop_runtime(timeout_seconds=5.0)
            except Exception:
                logger.exception("领域刷新runtime未能在应用关闭期限内停止")
            try:
                from app.web import dependencies

                dependencies.close_graph_runtime()
            except Exception:
                logger.exception("关闭 LangGraph SqliteSaver 连接失败")

    app = FastAPI(
        title="学习脉络智能体 WebUI",
        version=APP_VERSION,
        description="本地学习脉络可视化与管理界面",
        lifespan=lifespan,
    )
    app.add_middleware(SidecarAuthMiddleware)
    app.add_middleware(SidecarCorsMiddleware)

    @app.exception_handler(ApiError)
    async def api_error_handler(request: Request, exc: ApiError):
        return JSONResponse(
            status_code=exc.status,
            content={"ok": False, "data": None, "error": exc.message},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "ok": False,
                "data": None,
                "error": "请求参数不合法",
                "detail": jsonable_encoder(exc.errors()),
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception):
        error_id = uuid.uuid4().hex[:8]
        logger.exception(
            "Unhandled API error [%s] %s %s",
            error_id,
            request.method,
            request.url.path,
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return JSONResponse(
            status_code=500,
            content={
                "ok": False,
                "data": None,
                "error": f"服务器内部错误，请查看日志（错误编号：{error_id}）",
            },
        )

    app.include_router(router, prefix="/api/v1")
    static_dir = BASE_DIR / "static"
    if static_dir.is_dir():
        app.mount(
            "/static",
            NoCacheStaticFiles(directory=static_dir),
            name="static",
        )

    @app.get("/", include_in_schema=False)
    def index():
        return _frontend_index_response()

    @app.get("/{path:path}", include_in_schema=False)
    def frontend_route(path: str):
        """让 React Router 的深链刷新回到新前端，不拦截 API/静态资源。"""
        if path.startswith("api/") or path.startswith("static/"):
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        return _frontend_index_response()

    return app


app = create_app()


def main() -> None:
    import uvicorn

    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    uvicorn.run("app.web.server:app", host="127.0.0.1", port=port, reload=False)


if __name__ == "__main__":
    main()
