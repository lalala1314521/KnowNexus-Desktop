"""Synthetic ASGI wire contracts for synchronous domain refresh identity."""

from __future__ import annotations

import asyncio
import os
import unittest
import uuid
from unittest.mock import patch


CASE_MARKER = "domain-refresh-http-identity-2026-10-25"
if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != CASE_MARKER:
    raise unittest.SkipTest(
        "domain refresh HTTP identity contracts require their dedicated guarded runner"
    )

import httpx
from fastapi import APIRouter, FastAPI
from fastapi.exceptions import RequestValidationError

import test_concept_identity_isolated as _identity_fixture
import test_concept_review_creation_http_isolated as _http_fixture

from app.config import config
from app.memory import database
from app.memory.repos import concept_repo
from app.services import domain_refresh


_concepts_route = _http_fixture._concepts_route


def _build_selected_domain_app() -> FastAPI:
    """Assemble only the production refresh route and exact production handlers."""
    if _identity_fixture.ISOLATION_READY is not True:
        raise RuntimeError("domain HTTP tests require the isolated identity fixture")
    if _concepts_route.ensure_database is not database.init_db:
        raise RuntimeError("selected route is not using the real isolated init_db seam")

    app = FastAPI(docs_url=None, redoc_url=None, lifespan=None)
    handlers = _http_fixture._production_handlers
    app.add_exception_handler(
        _concepts_route.ApiError,
        handlers["api_error_handler"],
    )
    app.add_exception_handler(
        RequestValidationError,
        handlers["validation_error_handler"],
    )

    expected_path = "/domains/refresh"
    selected = [
        route for route in _concepts_route.router.routes
        if getattr(route, "path", None) == expected_path
        and "POST" in (getattr(route, "methods", set()) or set())
    ]
    if len(selected) != 1:
        raise RuntimeError("expected exactly one production POST /domains/refresh route")
    selected_router = APIRouter()
    selected_router.routes.extend(selected)
    app.include_router(selected_router, prefix="/api/v1")
    return app


class DomainRefreshHTTPIdentityTests(unittest.TestCase):
    def setUp(self) -> None:
        previous_database_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_database_path)
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("shared identity fixture has already been cleaned up")
        self.database_path = root / f"domain-refresh-http-{uuid.uuid4().hex}.sqlite3"
        config.DATABASE_PATH = str(self.database_path)
        database.init_db()
        self.app = _build_selected_domain_app()

    def _request(self) -> httpx.Response:
        async def send_request() -> httpx.Response:
            transport = httpx.ASGITransport(app=self.app, raise_app_exceptions=False)
            async with httpx.AsyncClient(
                transport=transport,
                base_url="http://testserver",
            ) as client:
                return await client.post("/api/v1/domains/refresh")

        return asyncio.run(send_request())

    def _create_homonym_pair(self) -> tuple[str, str]:
        first_id = concept_repo.create_concept(
            "Shared domain label",
            summary="Definition for the first independent meaning.",
            distinct_meaning=True,
        )
        second_id = concept_repo.create_concept(
            "Shared domain label",
            summary="Definition for the second independent meaning.",
            distinct_meaning=True,
        )
        if first_id == second_id:
            raise AssertionError("distinct meanings unexpectedly reused one concept ID")
        return first_id, second_id

    def _table_state(self, database_path: str | None = None) -> dict[str, tuple[tuple, ...]]:
        conn = database.get_connection(database_path or self.database_path)
        try:
            return {
                "domains": tuple(
                    tuple(row)
                    for row in conn.execute("SELECT * FROM domains ORDER BY id").fetchall()
                ),
                "concepts": tuple(
                    tuple(row)
                    for row in conn.execute("SELECT * FROM concepts ORDER BY id").fetchall()
                ),
                "knowledge_db_metadata": tuple(
                    tuple(row)
                    for row in conn.execute(
                        "SELECT * FROM knowledge_db_metadata ORDER BY singleton_id"
                    ).fetchall()
                ),
            }
        finally:
            conn.close()

    def _domain_input_revision(self, database_path: str | None = None) -> int:
        conn = database.get_connection(database_path or self.database_path)
        try:
            row = conn.execute(
                "SELECT domain_input_revision FROM knowledge_db_metadata WHERE singleton_id = 1"
            ).fetchone()
            if row is None:
                raise AssertionError("isolated database lacks the domain input revision row")
            return int(row[0])
        finally:
            conn.close()

    def test_post_refresh_returns_distinct_domain_ids_for_homonymous_concepts(self):
        first_id, second_id = self._create_homonym_pair()

        response = self._request()

        self.assertEqual(response.status_code, 200, response.text)
        envelope = response.json()
        self.assertIs(envelope.get("ok"), True)
        self.assertIsNone(envelope.get("error"))
        data = envelope.get("data")
        self.assertIsInstance(data, list)
        self.assertEqual(len(data), 2)
        for row in data:
            self.assertEqual(set(row), {"id", "name", "color", "concept_count"})
            self.assertIsInstance(row["id"], str)
            self.assertTrue(row["id"].strip())
            self.assertEqual(row["name"], "Shared domain label")
            self.assertIsInstance(row["color"], str)
            self.assertEqual(row["concept_count"], 1)

        response_by_id = {row["id"]: row for row in data}
        self.assertEqual(len(response_by_id), 2)
        self.assertEqual(
            {row["id"] for row in data},
            {
                row["domain_id"]
                for row in self._concept_rows((first_id, second_id))
            },
        )

        concept_rows = self._concept_rows((first_id, second_id))
        self.assertEqual({row["id"] for row in concept_rows}, {first_id, second_id})
        self.assertEqual({row["canonical_label"] for row in concept_rows}, {"Shared domain label"})
        self.assertEqual(
            {row["summary"] for row in concept_rows},
            {
                "Definition for the first independent meaning.",
                "Definition for the second independent meaning.",
            },
        )
        domain_rows = self._domain_rows(tuple(response_by_id))
        self.assertEqual({row["id"] for row in domain_rows}, set(response_by_id))
        for row in domain_rows:
            self.assertEqual(row["owner_kind"], "generated")
            self.assertTrue(row["generated_key"])
            self.assertEqual(row["name"], response_by_id[row["id"]]["name"])
            self.assertEqual(row["color"], response_by_id[row["id"]]["color"])
            self.assertEqual(row["concept_count"], response_by_id[row["id"]]["concept_count"])
        self.assertEqual(len({row["generated_key"] for row in domain_rows}), 2)

    def _concept_rows(self, concept_ids: tuple[str, ...]) -> list[dict]:
        marks = ",".join("?" for _ in concept_ids)
        conn = database.get_connection(self.database_path)
        try:
            return [
                dict(row)
                for row in conn.execute(
                    f"SELECT id, canonical_label, summary, domain_id FROM concepts WHERE id IN ({marks}) ORDER BY id",
                    concept_ids,
                ).fetchall()
            ]
        finally:
            conn.close()

    def _domain_rows(self, domain_ids: tuple[str, ...]) -> list[dict]:
        marks = ",".join("?" for _ in domain_ids)
        conn = database.get_connection(self.database_path)
        try:
            return [
                dict(row)
                for row in conn.execute(
                    f"SELECT id, name, color, concept_count, owner_kind, generated_key "
                    f"FROM domains WHERE id IN ({marks}) ORDER BY id",
                    domain_ids,
                ).fetchall()
            ]
        finally:
            conn.close()

    def test_stale_domain_snapshot_maps_to_409_without_partial_writes(self):
        first_id, _second_id = self._create_homonym_pair()
        original_compute = domain_refresh.compute_domain_plan
        original_apply = domain_refresh.apply_domain_plan
        observed: dict[str, object] = {}
        propagated: list[BaseException] = []

        def compute_then_commit_label_change(snapshot):
            plan = original_compute(snapshot)
            observed["captured_revision"] = snapshot.domain_input_revision
            observed["database_path"] = snapshot.database_path
            conn = database.get_connection(snapshot.database_path)
            try:
                conn.execute("BEGIN IMMEDIATE")
                cursor = conn.execute(
                    "UPDATE concepts SET canonical_label = ? WHERE id = ? AND canonical_label = ?",
                    ("Shared domain label after preview", first_id, "Shared domain label"),
                )
                if cursor.rowcount != 1:
                    raise AssertionError("synthetic concurrent label change did not update one concept")
                conn.commit()
            except BaseException:
                conn.rollback()
                raise
            finally:
                conn.close()
            observed["state_after_change"] = self._table_state(snapshot.database_path)
            observed["revision_after_change"] = self._domain_input_revision(snapshot.database_path)
            return plan

        def observe_real_apply(*args, **kwargs):
            try:
                return original_apply(*args, **kwargs)
            except domain_refresh.DomainInputChanged as exc:
                propagated.append(exc)
                raise

        with (
            patch.object(domain_refresh, "compute_domain_plan", side_effect=compute_then_commit_label_change) as compute_spy,
            patch.object(domain_refresh, "apply_domain_plan", side_effect=observe_real_apply) as apply_spy,
        ):
            response = self._request()

        self.assertEqual(compute_spy.call_count, 1)
        self.assertEqual(apply_spy.call_count, 1)
        self.assertEqual(len(propagated), 1)
        self.assertIs(type(propagated[0]), domain_refresh.DomainInputChanged)
        self.assertEqual(
            observed["database_path"],
            domain_refresh.repo.canonical_database_path(self.database_path),
        )
        self.assertGreater(
            observed["revision_after_change"],
            observed["captured_revision"],
        )

        self.assertEqual(response.status_code, 409, response.text)
        envelope = response.json()
        self.assertIs(envelope.get("ok"), False)
        self.assertIsNone(envelope.get("data"))
        self.assertEqual(envelope["error"]["code"], "domain_refresh_conflict")
        self.assertEqual(
            self._table_state(self.database_path),
            observed["state_after_change"],
        )


if _identity_fixture.ISOLATION_READY is not True or _http_fixture.ISOLATION_READY is not True:
    raise RuntimeError("domain refresh HTTP tests did not confirm import-time isolation")

ISOLATION_READY = True
