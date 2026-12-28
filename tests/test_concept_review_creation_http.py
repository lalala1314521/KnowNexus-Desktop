"""Synthetic ASGI wire contracts for explicit concept-review creation."""

from __future__ import annotations

import ast
import asyncio
import copy
import importlib
import os
from pathlib import Path
import socket
import sys
import threading
import types
import unittest
import uuid
from unittest.mock import patch


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "concept-review-create-http-2026-10-24":
    raise unittest.SkipTest(
        "concept review creation HTTP contracts require their dedicated guarded runner"
    )

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("HTTP contracts require the shared isolated identity fixture first")


def _install_socketpair_loopback_allowance() -> list:
    """Permit only loopback work performed inside socket.socketpair creation."""
    originals = _identity_fixture._network_originals
    required = (
        (socket.socket, "bind"),
        (socket.socket, "listen"),
        (socket.socket, "connect"),
        (socket.socket, "connect_ex"),
        (socket.socket, "sendall"),
        (socket, "create_connection"),
        (socket, "getaddrinfo"),
    )
    if any(key not in originals for key in required):
        raise RuntimeError("identity fixture network guard does not expose its original socket methods")

    depth = threading.local()
    original_socketpair = socket.socketpair
    original_bind = originals[(socket.socket, "bind")]
    original_listen = originals[(socket.socket, "listen")]
    original_connect = originals[(socket.socket, "connect")]
    original_connect_ex = originals[(socket.socket, "connect_ex")]
    original_sendall = originals[(socket.socket, "sendall")]
    original_create_connection = originals[(socket, "create_connection")]
    original_getaddrinfo = originals[(socket, "getaddrinfo")]
    loopback_hosts = {"127.0.0.1", "::1"}

    def in_socketpair() -> bool:
        return bool(getattr(depth, "value", 0))

    def allowed_address(address) -> bool:
        return (
            in_socketpair()
            and isinstance(address, tuple)
            and bool(address)
            and address[0] in loopback_hosts
        )

    def guarded_bind(sock, address):
        if allowed_address(address) and len(address) >= 2 and address[1] == 0:
            return original_bind(sock, address)
        raise RuntimeError("network bind is blocked outside socketpair loopback setup")

    def guarded_listen(sock, *args):
        if in_socketpair():
            return original_listen(sock, *args)
        raise RuntimeError("network listen is blocked outside socketpair loopback setup")

    def guarded_connect(sock, address):
        if allowed_address(address):
            return original_connect(sock, address)
        raise RuntimeError("network access is blocked outside socketpair loopback setup")

    def guarded_connect_ex(sock, address):
        if allowed_address(address):
            return original_connect_ex(sock, address)
        raise RuntimeError("network access is blocked outside socketpair loopback setup")

    def guarded_create_connection(address, *args, **kwargs):
        if allowed_address(address):
            return original_create_connection(address, *args, **kwargs)
        raise RuntimeError("network access is blocked outside socketpair loopback setup")

    def guarded_getaddrinfo(host, *args, **kwargs):
        if in_socketpair() and host in loopback_hosts:
            return original_getaddrinfo(host, *args, **kwargs)
        raise RuntimeError("network resolution is blocked outside socketpair loopback setup")

    def guarded_sendall(sock, data, *args, **kwargs):
        if in_socketpair():
            return original_sendall(sock, data, *args, **kwargs)
        raise RuntimeError("socket sendall is blocked outside socketpair setup")

    def guarded_socketpair(*args, **kwargs):
        depth.value = getattr(depth, "value", 0) + 1
        try:
            return original_socketpair(*args, **kwargs)
        finally:
            depth.value -= 1

    replacements = (
        ("socket.socket.bind", guarded_bind),
        ("socket.socket.listen", guarded_listen),
        ("socket.socket.connect", guarded_connect),
        ("socket.socket.connect_ex", guarded_connect_ex),
        ("socket.socket.sendall", guarded_sendall),
        ("socket.create_connection", guarded_create_connection),
        ("socket.getaddrinfo", guarded_getaddrinfo),
        ("socket.socketpair", guarded_socketpair),
    )
    patchers = []
    try:
        for target, replacement in replacements:
            blocker = patch(target, new=replacement)
            blocker.start()
            patchers.append(blocker)
    except BaseException:
        for blocker in reversed(patchers):
            blocker.stop()
        raise
    return patchers


_SOCKETPAIR_PATCHERS = _install_socketpair_loopback_allowance()

import httpx
from fastapi import APIRouter, FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.config import config
from app.memory import database
from app.memory.repos import concept_repo


ROOT = Path(__file__).resolve().parents[1]
SERVER_SOURCE = ROOT / "app" / "web" / "server.py"


def _load_selected_concepts_router():
    if "app.web.routers" in sys.modules or "app.web.routers.concepts" in sys.modules:
        raise RuntimeError("selected route loading requires the router package shim first")
    if "app.web.dependencies" in sys.modules:
        raise RuntimeError("selected route loading requires the dependency seam first")

    from app.memory.database import init_db

    dependencies = types.ModuleType("app.web.dependencies")
    dependencies.ensure_database = init_db

    def blocked_graph():
        raise RuntimeError("LangGraph and model access are outside this HTTP fixture")

    dependencies.get_graph = blocked_graph
    sys.modules["app.web.dependencies"] = dependencies

    routers_package = types.ModuleType("app.web.routers")
    routers_package.__path__ = [str(ROOT / "app" / "web" / "routers")]
    routers_package.__package__ = "app.web.routers"
    sys.modules["app.web.routers"] = routers_package

    module = importlib.import_module("app.web.routers.concepts")
    if Path(module.__file__).resolve() != (ROOT / "app" / "web" / "routers" / "concepts.py").resolve():
        raise RuntimeError("HTTP fixture did not load the production concepts route module")
    return module


_concepts_route = _load_selected_concepts_router()


def _production_error_handlers(api_error_type: type) -> dict[str, object]:
    """Compile only the exact nested handlers from server.py, without importing it."""
    tree = ast.parse(SERVER_SOURCE.read_text(encoding="utf-8"), filename=str(SERVER_SOURCE))
    create_app_nodes = [
        node for node in tree.body
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == "create_app"
    ]
    if len(create_app_nodes) != 1 or not isinstance(create_app_nodes[0], ast.FunctionDef):
        raise RuntimeError("production server create_app AST shape changed")

    expected_names = {"api_error_handler", "validation_error_handler"}
    matching_handlers = [
        node
        for node in create_app_nodes[0].body
        if isinstance(node, ast.AsyncFunctionDef) and node.name in expected_names
    ]
    if len(matching_handlers) != 2 or {node.name for node in matching_handlers} != expected_names:
        raise RuntimeError("production server error-handler AST shape changed")
    handlers = {node.name: node for node in matching_handlers}

    allowed_globals = {
        "ApiError",
        "JSONResponse",
        "Request",
        "RequestValidationError",
        "jsonable_encoder",
    }
    namespace = {
        "ApiError": api_error_type,
        "JSONResponse": JSONResponse,
        "Request": Request,
        "RequestValidationError": RequestValidationError,
        "jsonable_encoder": jsonable_encoder,
    }
    for name, original_node in handlers.items():
        node = copy.deepcopy(original_node)
        expected_handler_type = (
            "ApiError" if name == "api_error_handler" else "RequestValidationError"
        )
        if len(node.decorator_list) != 1:
            raise RuntimeError(f"production handler decorator changed: {name}")
        decorator = node.decorator_list[0]
        if not (
            isinstance(decorator, ast.Call)
            and isinstance(decorator.func, ast.Attribute)
            and isinstance(decorator.func.value, ast.Name)
            and decorator.func.value.id == "app"
            and decorator.func.attr == "exception_handler"
            and len(decorator.args) == 1
            and isinstance(decorator.args[0], ast.Name)
            and decorator.args[0].id == expected_handler_type
            and not decorator.keywords
        ):
            raise RuntimeError(f"production handler registration changed: {name}")
        node.decorator_list = []
        arguments = [
            *node.args.posonlyargs,
            *node.args.args,
            *node.args.kwonlyargs,
        ]
        if node.args.vararg is not None:
            arguments.append(node.args.vararg)
        if node.args.kwarg is not None:
            arguments.append(node.args.kwarg)
        local_names = {argument.arg for argument in arguments}
        loaded_names = {
            child.id
            for child in ast.walk(node)
            if isinstance(child, ast.Name) and isinstance(child.ctx, ast.Load)
        }
        unexpected_names = loaded_names - local_names - allowed_globals
        if unexpected_names:
            raise RuntimeError(
                f"unexpected production handler free names in {name}: {sorted(unexpected_names)}"
            )
        if [argument.arg for argument in node.args.args] != ["request", "exc"]:
            raise RuntimeError(f"production handler signature changed: {name}")
        module_ast = ast.fix_missing_locations(ast.Module(body=[node], type_ignores=[]))
        code = compile(module_ast, str(SERVER_SOURCE), "exec")
        exec(code, namespace, namespace)

    return {name: namespace[name] for name in expected_names}


_production_handlers = _production_error_handlers(_concepts_route.ApiError)
ISOLATION_READY = True


def _build_http_app() -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None, lifespan=None)
    app.add_exception_handler(
        _concepts_route.ApiError, _production_handlers["api_error_handler"]
    )
    app.add_exception_handler(
        RequestValidationError, _production_handlers["validation_error_handler"]
    )

    expected_paths = {
        "/concept-alignment-reviews",
        "/concept-alignment-reviews/{review_id}",
        "/concept-alignment-reviews/{review_id}/resolve",
    }
    selected = [
        route for route in _concepts_route.router.routes
        if getattr(route, "path", None) in expected_paths
    ]
    if {route.path for route in selected} != expected_paths or len(selected) != 3:
        raise RuntimeError("production concept review route set changed")
    required_methods = {
        "/concept-alignment-reviews": "GET",
        "/concept-alignment-reviews/{review_id}": "GET",
        "/concept-alignment-reviews/{review_id}/resolve": "POST",
    }
    for route in selected:
        if required_methods[route.path] not in (getattr(route, "methods", set()) or set()):
            raise RuntimeError(f"production review route method changed: {route.path}")

    review_router = APIRouter()
    review_router.routes.extend(selected)
    app.include_router(review_router, prefix="/api/v1")
    return app


class ConceptReviewCreationHTTPTests(unittest.TestCase):
    def setUp(self) -> None:
        previous_database_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_database_path)
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("shared identity fixture has already been cleaned up")
        self.database_path = root / f"http-{uuid.uuid4().hex}.sqlite3"
        config.DATABASE_PATH = str(self.database_path)
        database.init_db()
        self.app = _build_http_app()

    def _request(self, method: str, path: str, payload: dict | None = None) -> httpx.Response:
        async def send_request() -> httpx.Response:
            transport = httpx.ASGITransport(app=self.app, raise_app_exceptions=False)
            async with httpx.AsyncClient(
                transport=transport,
                base_url="http://testserver",
            ) as client:
                return await client.request(method, path, json=payload)

        return asyncio.run(send_request())

    def _seed_review(self) -> dict[str, str]:
        label = "Synthetic source concept"
        note = "First definition line.\nSecond full definition line."
        candidate_id = concept_repo.create_concept(
            "Existing nearby identity",
            summary="Existing definition.",
        )
        concept_repo.add_concept_alias(candidate_id, label)

        graph_id = uuid.uuid4().hex[:12]
        node_id = uuid.uuid4().hex[:12]
        conn = database.get_connection(self.database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute(
                """INSERT INTO knowledge_graphs
                   (id, title, graph_type, raw_content)
                   VALUES (?, ?, 'markdown', '')""",
                (graph_id, "Synthetic concept review HTTP fixture"),
            )
            conn.execute(
                """INSERT INTO graph_nodes
                   (id, graph_id, label, note, node_type, relation_type,
                    relation_status, evidence, related_nodes, order_index, created_by)
                   VALUES (?, ?, ?, ?, 'concept', 'related', 'pending', '', '[]', 0, 'test')""",
                (node_id, graph_id, label, note),
            )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()

        pending = concept_repo.ensure_pending_alignment(
            graph_id=graph_id,
            node_id=node_id,
            expected_label=label,
            expected_note=note,
            reason="pending_alias_review",
            candidates=[{"concept_id": candidate_id}],
            policy_version=concept_repo.ALIGNMENT_POLICY_VERSION,
        )
        review_id = pending.get("review_id")
        if not isinstance(review_id, str) or not review_id:
            raise AssertionError(f"synthetic review was not created: {pending!r}")
        return {
            "graph_id": graph_id,
            "node_id": node_id,
            "review_id": review_id,
            "candidate_id": candidate_id,
            "label": label,
            "note": note,
        }

    def _review_state(self, fixture: dict[str, str]) -> tuple:
        conn = database.get_connection(self.database_path)
        try:
            node = conn.execute(
                "SELECT concept_id, note FROM graph_nodes WHERE id = ? AND graph_id = ?",
                (fixture["node_id"], fixture["graph_id"]),
            ).fetchone()
            review = conn.execute(
                "SELECT state FROM concept_alignment_reviews WHERE id = ?",
                (fixture["review_id"],),
            ).fetchone()
            decision_count = conn.execute(
                "SELECT COUNT(*) FROM concept_alignment_review_decisions WHERE review_id = ?",
                (fixture["review_id"],),
            ).fetchone()[0]
            ledger_count = conn.execute(
                """SELECT COUNT(*) FROM generation_alignment_mentions
                   WHERE graph_id = ? AND node_id = ?""",
                (fixture["graph_id"], fixture["node_id"]),
            ).fetchone()[0]
            concept_count = conn.execute("SELECT COUNT(*) FROM concepts").fetchone()[0]
            return (
                tuple(node) if node is not None else None,
                tuple(review) if review is not None else None,
                decision_count,
                ledger_count,
                concept_count,
            )
        finally:
            conn.close()

    def test_detail_create_detail_roundtrip_preserves_created_concept_id(self):
        fixture = self._seed_review()
        detail_response = self._request(
            "GET", f"/api/v1/concept-alignment-reviews/{fixture['review_id']}"
        )
        self.assertEqual(detail_response.status_code, 200, detail_response.text)
        detail_envelope = detail_response.json()
        self.assertIs(detail_envelope.get("ok"), True)
        detail = detail_envelope["data"]
        self.assertTrue(detail["can_create"])
        create_token = detail["create_preview_token"]
        self.assertEqual(len(create_token), 64)

        created_response = self._request(
            "POST",
            f"/api/v1/concept-alignment-reviews/{fixture['review_id']}/resolve",
            {
                "action": "create",
                "candidate_concept_id": None,
                "preview_token": create_token,
            },
        )
        self.assertEqual(created_response.status_code, 200, created_response.text)
        created_envelope = created_response.json()
        self.assertIs(created_envelope.get("ok"), True)
        self.assertIsNone(created_envelope.get("error"))
        created = created_envelope["data"]
        created_id = created["created_concept_id"]
        self.assertIsInstance(created_id, str)
        self.assertTrue(created_id.strip())
        self.assertEqual(created["action"], "create")
        self.assertEqual(created["state"], "confirmed")
        self.assertIsNone(created["candidate_concept_id"])
        self.assertNotEqual(created_id, fixture["candidate_id"])

        readback = self._request(
            "GET", f"/api/v1/concept-alignment-reviews/{fixture['review_id']}"
        )
        self.assertEqual(readback.status_code, 200, readback.text)
        readback_detail = readback.json()["data"]
        self.assertEqual(readback_detail["state"], "confirmed")
        self.assertIs(readback_detail["source"]["matches_review"], True)
        self.assertEqual(readback_detail["source"]["concept_id"], created_id)
        self.assertEqual(readback_detail["decision"]["action"], "create")
        self.assertEqual(readback_detail["decision"]["created_concept_id"], created_id)

    def test_invalid_create_candidate_returns_422_before_resolver_or_writes(self):
        fixture = self._seed_review()
        detail_response = self._request(
            "GET", f"/api/v1/concept-alignment-reviews/{fixture['review_id']}"
        )
        self.assertEqual(detail_response.status_code, 200, detail_response.text)
        create_token = detail_response.json()["data"]["create_preview_token"]
        before = self._review_state(fixture)

        with patch.object(
            _concepts_route,
            "resolve_concept_alignment_review",
            wraps=_concepts_route.resolve_concept_alignment_review,
        ) as resolver:
            response = self._request(
                "POST",
                f"/api/v1/concept-alignment-reviews/{fixture['review_id']}/resolve",
                {
                    "action": "create",
                    "candidate_concept_id": fixture["candidate_id"],
                    "preview_token": create_token,
                },
            )

        self.assertEqual(response.status_code, 422, response.text)
        envelope = response.json()
        self.assertIs(envelope.get("ok"), False)
        self.assertIsNone(envelope.get("data"))
        self.assertEqual(envelope.get("error"), "请求参数不合法")
        self.assertIsInstance(envelope.get("detail"), list)
        self.assertEqual(resolver.call_count, 0)
        self.assertEqual(self._review_state(fixture), before)

    def test_stale_create_preview_maps_to_409_without_binding(self):
        fixture = self._seed_review()
        detail_response = self._request(
            "GET", f"/api/v1/concept-alignment-reviews/{fixture['review_id']}"
        )
        self.assertEqual(detail_response.status_code, 200, detail_response.text)
        create_token = detail_response.json()["data"]["create_preview_token"]

        conn = database.get_connection(self.database_path)
        try:
            conn.execute(
                "UPDATE graph_nodes SET note = ? WHERE id = ? AND graph_id = ?",
                (fixture["note"] + " (synthetic edit after preview)", fixture["node_id"], fixture["graph_id"]),
            )
            conn.commit()
        finally:
            conn.close()
        before_rejected_request = self._review_state(fixture)

        response = self._request(
            "POST",
            f"/api/v1/concept-alignment-reviews/{fixture['review_id']}/resolve",
            {
                "action": "create",
                "candidate_concept_id": None,
                "preview_token": create_token,
            },
        )
        self.assertEqual(response.status_code, 409, response.text)
        envelope = response.json()
        self.assertIs(envelope.get("ok"), False)
        self.assertIsNone(envelope.get("data"))
        self.assertEqual(envelope["error"]["code"], "source_changed")
        self.assertEqual(self._review_state(fixture), before_rejected_request)


def cleanup_test_http_isolation() -> None:
    for blocker in reversed(_SOCKETPAIR_PATCHERS):
        blocker.stop()


if not ISOLATION_READY:
    raise RuntimeError("concept review creation HTTP tests did not confirm import-time isolation")
