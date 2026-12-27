"""Load only the production concepts routes and error handlers for in-process HTTP."""

from __future__ import annotations

import ast
import atexit
from contextlib import ExitStack
from importlib import import_module
import os
from pathlib import Path
import socket
import sys
from threading import local
from types import ModuleType
from unittest.mock import patch


_ROOT = Path(__file__).resolve().parents[1]
ISOLATION_READY = False


def _allow_socketpair_setup(stack: ExitStack) -> None:
    # Windows Python can use a loopback connection for asyncio's wakeup pair.
    if sys.platform != "win32" or socket.socketpair.__name__ != "_fallback_socketpair":
        return
    setup = local()
    original_socketpair = socket.socketpair
    originals = _identity_fixture._network_originals
    original_bind = originals[socket.socket, "bind"]
    original_connect = originals[socket.socket, "connect"]
    original_listen = originals[socket.socket, "listen"]
    original_accept = socket.socket.accept
    blocked_bind = socket.socket.bind
    blocked_connect = socket.socket.connect
    blocked_listen = socket.socket.listen

    def guarded_socketpair(*args, **kwargs):
        setup.active = True
        setup.listener = None
        try:
            return original_socketpair(*args, **kwargs)
        finally:
            setup.active = False
            setup.listener = None

    def guarded_bind(sock, address):
        if (
            getattr(setup, "active", False)
            and setup.listener is None
            and isinstance(address, tuple)
            and len(address) == 2
            and address[0] in {"127.0.0.1", "::1"}
            and address[1] == 0
        ):
            original_bind(sock, address)
            setup.listener = sock
            return
        return blocked_bind(sock, address)

    def guarded_listen(sock, *args):
        if sock is getattr(setup, "listener", None):
            return original_listen(sock, *args)
        return blocked_listen(sock, *args)

    def guarded_connect(sock, address):
        listener = getattr(setup, "listener", None)
        if listener is not None and address == listener.getsockname()[:2]:
            return original_connect(sock, address)
        return blocked_connect(sock, address)

    def bounded_accept(sock):
        if sock is getattr(setup, "listener", None):
            sock.settimeout(2)
        return original_accept(sock)

    stack.enter_context(patch.object(socket, "socketpair", guarded_socketpair))
    stack.enter_context(patch.object(socket.socket, "bind", guarded_bind))
    stack.enter_context(patch.object(socket.socket, "listen", guarded_listen))
    stack.enter_context(patch.object(socket.socket, "connect", guarded_connect))
    stack.enter_context(patch.object(socket.socket, "accept", bounded_accept))


def _load_concepts_router(stack: ExitStack):
    from app.memory.database import init_db

    modules = ("app.web.dependencies", "app.web.routers", "app.web.routers.concepts")
    if any(name in sys.modules for name in modules):
        raise RuntimeError("selected concepts router was imported before HTTP isolation")

    # Importing the regular aggregate router eagerly loads unrelated providers.
    dependencies = ModuleType("app.web.dependencies")
    dependencies.ensure_database = init_db
    routers = ModuleType("app.web.routers")
    routers.__path__ = [str(_ROOT / "app" / "web" / "routers")]
    for name in modules:
        stack.callback(sys.modules.pop, name, None)
    sys.modules[dependencies.__name__] = dependencies
    sys.modules[routers.__name__] = routers

    concepts = import_module("app.web.routers.concepts")
    if Path(concepts.__file__).resolve() != _ROOT / "app" / "web" / "routers" / "concepts.py":
        raise RuntimeError("fixture did not load the production concepts router")
    return concepts


def _load_production_handlers(api_error_type: type) -> dict:
    from fastapi import Request
    from fastapi.encoders import jsonable_encoder
    from fastapi.exceptions import RequestValidationError
    from fastapi.responses import JSONResponse

    # The exact handlers are nested inside create_app, which assembles all providers.
    source = _ROOT / "app" / "web" / "server.py"
    tree = ast.parse(source.read_text(encoding="utf-8"), filename=str(source))
    create_app = next(
        (node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "create_app"),
        None,
    )
    if create_app is None:
        raise RuntimeError("production server create_app definition changed")

    namespace = {
        "ApiError": api_error_type,
        "JSONResponse": JSONResponse,
        "Request": Request,
        "RequestValidationError": RequestValidationError,
        "jsonable_encoder": jsonable_encoder,
    }
    expected = {
        "api_error_handler": "ApiError",
        "validation_error_handler": "RequestValidationError",
    }
    for name, exception_name in expected.items():
        handlers = [
            node for node in create_app.body
            if isinstance(node, ast.AsyncFunctionDef) and node.name == name
        ]
        decorator = ast.parse(f"app.exception_handler({exception_name})", mode="eval").body
        if (
            len(handlers) != 1
            or [ast.dump(expr) for expr in handlers[0].decorator_list] != [ast.dump(decorator)]
        ):
            raise RuntimeError(f"production exception handler registration changed: {name}")
        handler = handlers[0]
        handler.decorator_list = []
        module = ast.Module(body=[handler], type_ignores=[])
        exec(compile(module, str(source), "exec"), namespace)
    return {name: namespace[name] for name in expected}


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") == "domain-refresh-http-identity-2026-10-25":
    import test_concept_identity_isolated as _identity_fixture

    if _identity_fixture.ISOLATION_READY is not True:
        raise RuntimeError("HTTP contracts require the shared isolated identity fixture first")
    with ExitStack() as _setup:
        _allow_socketpair_setup(_setup)
        _concepts_route = _load_concepts_router(_setup)
        _production_handlers = _load_production_handlers(_concepts_route.ApiError)
        atexit.register(_setup.pop_all().close)
        ISOLATION_READY = True
