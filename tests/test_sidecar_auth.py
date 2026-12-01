"""桌面 Sidecar 鉴权中间件、动态端口、Origin 校验、本地原件路径安全与优雅停机测试。"""

from __future__ import annotations

import json
import os
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace


def _run_coro_sync(coro):
    """Drive pure ASGI coroutines without spawning a ProactorEventLoop socketpair."""
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services import jobs, source_storage
from app.web.routers.common import ApiError
from app.web.routers.models import _same_origin
from app.web.routers.system import (
    system_health,
    system_info,
    system_shutdown,
    system_source_object_path,
)
from app.web.server import SidecarAuthMiddleware, SidecarCorsMiddleware
from app.web.sidecar import (
    SIDECAR_TOKEN_HEADER,
    bind_loopback_socket,
    register_shutdown_callback,
)


async def _invoke_asgi(
    asgi_app,
    *,
    path: str,
    method: str = "GET",
    headers: list[tuple[bytes, bytes]] | None = None,
) -> tuple[int, dict[str, str], dict | None]:
    status_code = 0
    resp_headers: dict[str, str] = {}
    body_chunks: list[bytes] = []

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: dict):
        nonlocal status_code
        if message["type"] == "http.response.start":
            status_code = int(message["status"])
            for k, v in message.get("headers") or ():
                resp_headers[k.decode("latin-1").lower()] = v.decode("latin-1")
        elif message["type"] == "http.response.body":
            body_chunks.append(bytes(message.get("body") or b""))

    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "headers": headers or [],
    }
    await asgi_app(scope, receive, send)
    raw = b"".join(body_chunks)
    parsed = json.loads(raw.decode("utf-8")) if raw else None
    return status_code, resp_headers, parsed


async def _invoke_middleware(
    middleware: SidecarAuthMiddleware,
    *,
    path: str,
    method: str = "GET",
    headers: list[tuple[bytes, bytes]] | None = None,
) -> tuple[int, dict | None]:
    status, _headers, parsed = await _invoke_asgi(
        middleware, path=path, method=method, headers=headers
    )
    return status, parsed


async def _ok_downstream(_scope, _receive, send):
    payload = json.dumps({"ok": True, "data": {"reached": True}, "error": None}).encode("utf-8")
    await send({
        "type": "http.response.start",
        "status": 200,
        "headers": [(b"content-type", b"application/json")],
    })
    await send({"type": "http.response.body", "body": payload})


class SidecarAuthAndLifecycleTests(unittest.TestCase):
    def setUp(self) -> None:
        self._orig_token_env = os.environ.get("KNOWNEXUS_SIDECAR_TOKEN")
        self._orig_token_cfg = config.SIDECAR_TOKEN
        self._orig_db = config.DATABASE_PATH
        self._orig_data_dir = os.environ.get("KNOWNEXUS_DATA_DIR")

    def tearDown(self) -> None:
        if self._orig_token_env is None:
            os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)
        else:
            os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = self._orig_token_env
        if self._orig_data_dir is None:
            os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        else:
            os.environ["KNOWNEXUS_DATA_DIR"] = self._orig_data_dir
        config.SIDECAR_TOKEN = self._orig_token_cfg
        config.DATABASE_PATH = self._orig_db
        register_shutdown_callback(None)

    def test_sidecar_auth_middleware_enforces_token_only_in_sidecar_mode(self) -> None:
        middleware = SidecarAuthMiddleware(_ok_downstream)

        # Legacy web mode: no token required
        os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)
        config.SIDECAR_TOKEN = ""
        status, payload = _run_coro_sync(
            _invoke_middleware(middleware, path="/api/v1/system/info")
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])

        # Sidecar mode enabled
        os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = "token-secret-256bit"

        # Missing token -> 401 envelope
        status, payload = _run_coro_sync(
            _invoke_middleware(middleware, path="/api/v1/system/info")
        )
        self.assertEqual(status, 401)
        self.assertFalse(payload["ok"])
        self.assertIsNone(payload["data"])

        # Wrong token -> 401 envelope
        status, payload = _run_coro_sync(
            _invoke_middleware(
                middleware,
                path="/api/v1/graphs",
                headers=[(SIDECAR_TOKEN_HEADER.lower().encode("ascii"), b"wrong-token")],
            )
        )
        self.assertEqual(status, 401)
        self.assertFalse(payload["ok"])

        # Non-ASCII bytes in token header -> 401 envelope (must never raise 500 TypeError)
        status, payload = _run_coro_sync(
            _invoke_middleware(
                middleware,
                path="/api/v1/graphs",
                headers=[(SIDECAR_TOKEN_HEADER.lower().encode("ascii"), b"\xff\xfe\xc3\xa9")],
            )
        )
        self.assertEqual(status, 401)
        self.assertFalse(payload["ok"])

        # Valid token -> 200
        status, payload = _run_coro_sync(
            _invoke_middleware(
                middleware,
                path="/api/v1/graphs",
                headers=[(SIDECAR_TOKEN_HEADER.lower().encode("ascii"), b"token-secret-256bit")],
            )
        )
        self.assertEqual(status, 200)
        self.assertTrue(payload["data"]["reached"])

        # CORS preflight OPTIONS passes through to SidecarCorsMiddleware
        status, _ = _run_coro_sync(
            _invoke_middleware(middleware, path="/api/v1/graphs", method="OPTIONS")
        )
        self.assertEqual(status, 200)

        # Non-API static/root route passes through
        status, _ = _run_coro_sync(_invoke_middleware(middleware, path="/"))
        self.assertEqual(status, 200)

    def test_cors_middleware_is_inactive_in_legacy_web_mode_and_strict_in_sidecar_mode(self) -> None:
        stacked = SidecarCorsMiddleware(SidecarAuthMiddleware(_ok_downstream))
        orig_dev = os.environ.get("KNOWNEXUS_DEV_MODE")
        try:
            # Legacy web mode: ZERO Access-Control-Allow-Origin headers
            os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)
            os.environ.pop("KNOWNEXUS_DEV_MODE", None)
            config.SIDECAR_TOKEN = ""
            status, headers, _ = _run_coro_sync(
                _invoke_asgi(
                    stacked,
                    path="/api/v1/graphs",
                    headers=[(b"origin", b"http://127.0.0.1:5173")],
                )
            )
            self.assertEqual(status, 200)
            self.assertNotIn("access-control-allow-origin", headers)

            # Sidecar release mode: tauri://localhost allowed, :5173 rejected
            os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = "tok-strict"
            status, headers, _ = _run_coro_sync(
                _invoke_asgi(
                    stacked,
                    path="/api/v1/graphs",
                    method="OPTIONS",
                    headers=[(b"origin", b"tauri://localhost")],
                )
            )
            self.assertEqual(status, 204)
            self.assertEqual(headers.get("access-control-allow-origin"), "tauri://localhost")

            status, headers, _ = _run_coro_sync(
                _invoke_asgi(
                    stacked,
                    path="/api/v1/graphs",
                    method="OPTIONS",
                    headers=[(b"origin", b"http://127.0.0.1:5173")],
                )
            )
            self.assertEqual(status, 403)
            self.assertNotIn("access-control-allow-origin", headers)

            # Sidecar dev mode: :5173 allowed, evil.example still rejected
            os.environ["KNOWNEXUS_DEV_MODE"] = "1"
            status, headers, _ = _run_coro_sync(
                _invoke_asgi(
                    stacked,
                    path="/api/v1/graphs",
                    headers=[
                        (b"origin", b"http://127.0.0.1:5173"),
                        (SIDECAR_TOKEN_HEADER.lower().encode("ascii"), b"tok-strict"),
                    ],
                )
            )
            self.assertEqual(status, 200)
            self.assertEqual(headers.get("access-control-allow-origin"), "http://127.0.0.1:5173")

            status, headers, _ = _run_coro_sync(
                _invoke_asgi(
                    stacked,
                    path="/api/v1/graphs",
                    method="OPTIONS",
                    headers=[(b"origin", b"https://evil.example")],
                )
            )
            self.assertEqual(status, 403)
            self.assertNotIn("access-control-allow-origin", headers)
        finally:
            if orig_dev is None:
                os.environ.pop("KNOWNEXUS_DEV_MODE", None)
            else:
                os.environ["KNOWNEXUS_DEV_MODE"] = orig_dev

    def test_models_same_origin_allows_tauri_origins_with_valid_sidecar_token(self) -> None:
        os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = "secret-desktop-key"

        tauri_req = SimpleNamespace(
            headers={
                "origin": "tauri://localhost",
                SIDECAR_TOKEN_HEADER: "secret-desktop-key",
            },
            base_url="http://127.0.0.1:43210/",
        )
        _same_origin(tauri_req)

        win_tauri_req = SimpleNamespace(
            headers={
                "origin": "http://tauri.localhost",
                SIDECAR_TOKEN_HEADER: "secret-desktop-key",
            },
            base_url="http://127.0.0.1:43210/",
        )
        _same_origin(win_tauri_req)

        evil_req = SimpleNamespace(
            headers={
                "origin": "https://evil.example",
                SIDECAR_TOKEN_HEADER: "secret-desktop-key",
            },
            base_url="http://127.0.0.1:43210/",
        )
        with self.assertRaises(ApiError) as ctx:
            _same_origin(evil_req)
        self.assertEqual(ctx.exception.status, 403)

        bad_token_req = SimpleNamespace(
            headers={
                "origin": "tauri://localhost",
                SIDECAR_TOKEN_HEADER: "forged-token",
            },
            base_url="http://127.0.0.1:43210/",
        )
        with self.assertRaises(ApiError) as ctx2:
            _same_origin(bad_token_req)
        self.assertEqual(ctx2.exception.status, 403)

    def test_system_routes_gate_and_source_object_path_validation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "sidecar-data"
            os.environ["KNOWNEXUS_DATA_DIR"] = str(data_dir)
            config.DATABASE_PATH = str(data_dir / "learning_agent.db")
            init_db()

            # Persist one valid source object
            persisted = source_storage.persist_source(
                title="Sidecar PDF",
                source_name="sample.pdf",
                source_type="pdf",
                raw=b"%PDF-1.4 sample content",
                content="sample text",
                original_filename="sample.pdf",
            )
            source_id = persisted["source"]["id"]

            # Outside Sidecar mode -> 403
            os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)
            config.SIDECAR_TOKEN = ""
            info_web = system_info()
            self.assertEqual(info_web["data"]["runtime"], "web")
            self.assertEqual(system_health()["data"]["status"], "ok")
            with self.assertRaises(ApiError) as err_path:
                system_source_object_path(source_id)
            self.assertEqual(err_path.exception.status, 403)
            with self.assertRaises(ApiError) as err_shutdown:
                system_shutdown()
            self.assertEqual(err_shutdown.exception.status, 403)

            # Inside Sidecar mode -> resolves validated local path
            os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = "sidecar-tok"
            info_sidecar = system_info()
            self.assertEqual(info_sidecar["data"]["runtime"], "sidecar")

            res = system_source_object_path(source_id)
            self.assertTrue(res["ok"])
            resolved_path = Path(res["data"]["path"])
            self.assertTrue(resolved_path.is_file())
            self.assertEqual(resolved_path.parent, (data_dir / "source_objects").resolve())
            self.assertEqual(res["data"]["filename"], "sample.pdf")

            # Test shutdown callback invocation
            callback_fired = threading.Event()
            register_shutdown_callback(callback_fired.set)
            shutdown_resp = system_shutdown()
            self.assertTrue(shutdown_resp["ok"])
            self.assertTrue(shutdown_resp["data"]["shutting_down"])
            self.assertTrue(shutdown_resp["data"]["wal_checkpointed"])
            self.assertTrue(callback_fired.wait(timeout=2.0))

    def test_bind_loopback_socket_and_jobs_shutdown_runtime(self) -> None:
        sock, port = bind_loopback_socket("127.0.0.1", 0)
        try:
            self.assertGreater(port, 0)
        finally:
            sock.close()

        done = threading.Event()

        def _quick_runner(_job):
            done.set()
            return {"ok": True}

        job_id = jobs.start_job(_quick_runner, title="shutdown-smoke")
        self.assertTrue(done.wait(timeout=3.0))
        deadline = time.monotonic() + 2.0
        while time.monotonic() < deadline:
            snap = jobs.get_job(job_id)
            if snap and snap.get("status") == "done":
                break
            time.sleep(0.02)

        self.assertTrue(jobs.shutdown_runtime(timeout_seconds=3.0))

        # Workers restart cleanly if another job is submitted later
        done2 = threading.Event()
        jobs.start_job(lambda _j: (done2.set() or {"ok": True}), title="post-restart-smoke")
        self.assertTrue(done2.wait(timeout=3.0))
        self.assertTrue(jobs.shutdown_runtime(timeout_seconds=3.0))


if __name__ == "__main__":
    unittest.main()
