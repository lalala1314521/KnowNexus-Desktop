"""Offline HTTP contracts for the registered galaxy snapshot API.

The production app/router is imported only after the provider, model, DNS and
socket guards have been installed. Tests use Starlette's in-memory TestClient;
they do not start a listening server.
"""

from __future__ import annotations

import base64
import importlib.abc
import json
import os
import socket
import sqlite3
import sys
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


# requests/urllib3 supply HTTPError and Response types imported by langchain_core during app startup;
# the isolated acceptance runner separately blocks socket and DNS I/O.
_BLOCKED_IMPORTS = (
    "openai", "anthropic", "google.generativeai", "google.genai", "torch",
    "transformers", "sentence_transformers", "huggingface_hub",
    "langchain_openai", "langchain_anthropic", "tavily",
)
_PROVIDER_ENV = (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL",
    "OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_BASE_URL",
    "QWEN_API_KEY", "QWEN_BASE_URL", "DASHSCOPE_API_KEY", "DASHSCOPE_BASE_URL",
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GEMINI_BASE_URL", "MODEL_VAULT_KEY",
    "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
)
_ENV_NAMES = _PROVIDER_ENV + (
    "PYTHON_DOTENV_DISABLED", "EMBEDDING_PROVIDER", "SEMANTIC_ALIGN_ENABLED",
    "CONCEPT_LLM_DISAMBIGUATION", "HF_HUB_OFFLINE", "HF_HUB_DISABLE_IMPLICIT_TOKEN",
    "TRANSFORMERS_OFFLINE", "CONCEPT_LINK_MIN_CONFIDENCE",
)
_ENV_MISSING = object()
_original_env: dict[str, str | object] = {}
_guard_finder = None
_original_connect = None
_original_create_connection = None
_original_getaddrinfo = None
_guard_state = {"socket_attempts": 0, "blocked_socket_attempts": 0, "blocked_import_attempts": []}


class _BlockedProviderFinder(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == prefix or fullname.startswith(prefix + ".") for prefix in _BLOCKED_IMPORTS):
            _guard_state["blocked_import_attempts"].append(fullname)
            raise ImportError(f"offline galaxy API test blocked provider/model import: {fullname}")
        return None


def _is_loopback(host: Any) -> bool:
    import ipaddress

    if isinstance(host, bytes):
        host = host.decode("ascii", errors="ignore")
    text = str(host).strip().lower()
    if text == "localhost":
        return True
    try:
        return ipaddress.ip_address(text.split("%", 1)[0]).is_loopback
    except ValueError:
        return False


def _install_offline_guards() -> None:
    global _original_env, _guard_finder, _original_connect
    global _original_create_connection, _original_getaddrinfo
    _original_env = {name: os.environ.get(name, _ENV_MISSING) for name in _ENV_NAMES}
    for name in _PROVIDER_ENV:
        os.environ[name] = ""
    os.environ.update({
        "PYTHON_DOTENV_DISABLED": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
        "CONCEPT_LINK_MIN_CONFIDENCE": "0.6",
    })
    _guard_finder = _BlockedProviderFinder()
    sys.meta_path.insert(0, _guard_finder)
    _original_connect = socket.socket.connect
    _original_create_connection = socket.create_connection
    _original_getaddrinfo = socket.getaddrinfo

    def guarded_connect(sock, address):
        _guard_state["socket_attempts"] += 1
        host = address[0] if isinstance(address, tuple) and address else address
        if not _is_loopback(host):
            _guard_state["blocked_socket_attempts"] += 1
            raise OSError("non-loopback network access blocked by galaxy API tests")
        return _original_connect(sock, address)

    def guarded_create_connection(address, *args, **kwargs):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _is_loopback(host):
            _guard_state["blocked_socket_attempts"] += 1
            raise OSError("non-loopback network access blocked by galaxy API tests")
        return _original_create_connection(address, *args, **kwargs)

    def guarded_getaddrinfo(host, *args, **kwargs):
        if not _is_loopback(host):
            _guard_state["blocked_socket_attempts"] += 1
            raise OSError("DNS/network access blocked by galaxy API tests")
        return _original_getaddrinfo(host, *args, **kwargs)

    socket.socket.connect = guarded_connect
    socket.create_connection = guarded_create_connection
    socket.getaddrinfo = guarded_getaddrinfo


class GalaxySnapshotApiContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        configured_root = os.environ.get("GALAXY_SNAPSHOT_API_TEST_ROOT")
        if not configured_root:
            raise RuntimeError("API contract runner must provide GALAXY_SNAPSHOT_API_TEST_ROOT")
        raw_root = Path(configured_root)
        if not raw_root.is_absolute() or raw_root.is_symlink():
            raise RuntimeError("API contract root must be an absolute non-symlink path")
        cls._test_root = raw_root.resolve(strict=True)
        if not cls._test_root.is_dir():
            raise RuntimeError("owned API contract root is not a directory")
        configured_db = os.environ.get("DATABASE_PATH")
        if not configured_db:
            raise RuntimeError("API contract runner must set DATABASE_PATH inside its owned root")
        raw_db = Path(configured_db)
        if not raw_db.is_absolute():
            raise RuntimeError("configured API database path must be absolute")
        expected_db = raw_db.resolve(strict=False)
        try:
            expected_db.relative_to(cls._test_root)
        except ValueError as exc:
            raise RuntimeError("configured database is outside the owned API contract root") from exc

        _install_offline_guards()
        from fastapi.testclient import TestClient

        from app.config import config
        from app.memory import database
        from app.memory.repos import galaxy_snapshot_repo
        from app.web.server import create_app

        actual_db = Path(config.DATABASE_PATH).resolve(strict=False)
        if actual_db != expected_db:
            raise RuntimeError("application DATABASE_PATH differs from the runner-owned path")

        cls.TestClient = TestClient
        cls.config = config
        cls.database = database
        cls.repo = galaxy_snapshot_repo
        cls.create_app = staticmethod(create_app)
        cls._original_database_path = config.DATABASE_PATH

    @classmethod
    def tearDownClass(cls):
        global _guard_finder
        cls.config.DATABASE_PATH = cls._original_database_path
        if _guard_finder in sys.meta_path:
            sys.meta_path.remove(_guard_finder)
        if _original_connect is not None:
            socket.socket.connect = _original_connect
        if _original_create_connection is not None:
            socket.create_connection = _original_create_connection
        if _original_getaddrinfo is not None:
            socket.getaddrinfo = _original_getaddrinfo
        for name, value in _original_env.items():
            if value is _ENV_MISSING:
                os.environ.pop(name, None)
            else:
                os.environ[name] = str(value)
        _guard_finder = None

    def setUp(self):
        previous_database_path = self.config.DATABASE_PATH
        self.addCleanup(setattr, self.config, "DATABASE_PATH", previous_database_path)
        self._case_temp = tempfile.TemporaryDirectory(prefix="galaxy-api-case-", dir=self._test_root)
        self.addCleanup(self._case_temp.cleanup)
        self.case_root = Path(self._case_temp.name).resolve()
        self.db_path = str(self.case_root / "api.sqlite")
        self.config.DATABASE_PATH = self.db_path
        self.database.init_db()
        self.app = self.create_app()
        self.client = self.TestClient(self.app, raise_server_exceptions=False)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

    def _connect(self, path: str | None = None):
        return self.database.get_connection(path or self.db_path)

    def _seed(self):
        with closing(self._connect()) as conn:
            conn.execute(
                "INSERT INTO domains(id,name,owner_kind,generated_key,concept_count) VALUES('d-api','API domain','generated','gen:api',0)"
            )
            conn.executemany(
                "INSERT INTO concepts(id,canonical_label,summary,domain_id,mention_count) VALUES(?,?,?,?,0)",
                [
                    ("c-a", "Alpha", "synthetic A", "d-api"),
                    ("c-b", "Beta", "synthetic B", "d-api"),
                    ("c-c", "Gamma", "synthetic C", None),
                ],
            )
            conn.execute("INSERT INTO concept_aliases(id,concept_id,alias) VALUES('alias-a','c-a','Straße 100% _literal')")
            conn.executemany(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES(?,?,?,?,?,?,?,?)""",
                [
                    ("l-a", "c-a", "c-b", "related", 0.95, '["synthetic quote A"]', "synthetic", "confirmed"),
                    ("l-b", "c-b", "c-c", "related", 0.80, '["synthetic quote B"]', "synthetic", "pending"),
                    ("l-c", "c-c", "c-a", "causes", 0.30, '["synthetic quote C"]', "synthetic", "pending"),
                ],
            )
            conn.commit()

    def _metadata(self, path: str | None = None) -> dict[str, Any]:
        with closing(self._connect(path)) as conn:
            row = conn.execute(
                """SELECT db_uuid,cursor_hmac_secret,data_revision,semantic_revision,domain_input_revision
                   FROM knowledge_db_metadata WHERE singleton_id=1"""
            ).fetchone()
            return {
                "db_uuid": row["db_uuid"],
                "secret": bytes(row["cursor_hmac_secret"]),
                "data": int(row["data_revision"]),
                "semantic": int(row["semantic_revision"]),
                "input": int(row["domain_input_revision"]),
            }

    def _domain_rows(self) -> list[tuple[Any, ...]]:
        with closing(self._connect()) as conn:
            return [tuple(row) for row in conn.execute("SELECT id,name,owner_kind,concept_count FROM domains ORDER BY id")]

    def _assert_error_envelope(self, response, status: int, code: str | None = None):
        self.assertEqual(response.status_code, status, response.text)
        body = response.json()
        self.assertIs(body["ok"], False)
        self.assertIsNone(body["data"])
        if code is not None:
            self.assertEqual(body["error"]["code"], code)
            self.assertIsInstance(body["error"]["details"], dict)
            self.assertTrue(body["error"]["message"])
        else:
            self.assertIsInstance(body["error"], str)
        self.assertTrue(body["error"])
        return body

    def test_production_router_and_legacy_route_shapes(self):
        openapi_paths = self.app.openapi()["paths"]
        for path in (
            "/api/v1/galaxy/overview", "/api/v1/galaxy/concepts",
            "/api/v1/galaxy/links", "/api/v1/galaxy/search",
            "/api/v1/galaxy/focus", "/api/v1/galaxy/path",
            "/api/v1/galaxy/concepts/{concept_id}",
            "/api/v1/galaxy/links/{link_id}/source-evidence",
            "/api/v1/galaxy", "/api/v1/experience/overview",
        ):
            self.assertIn(path, openapi_paths)
            self.assertIn("get", openapi_paths[path])

        # Empty owned DB keeps the legacy GET from invoking a meaningful domain
        # reclustering pass while still checking its production response shape.
        old_galaxy = self.client.get("/api/v1/galaxy")
        self.assertEqual(old_galaxy.status_code, 200, old_galaxy.text)
        galaxy_data = old_galaxy.json()["data"]
        self.assertTrue({"concepts", "links", "domains", "mastery", "layers"}.issubset(galaxy_data))
        self.assertTrue({"snapshot", "totals", "coverage", "truncated", "truncation"}.issubset(galaxy_data))
        self.assertEqual(galaxy_data["coverage"], {
            "concepts_returned": 0, "concepts_total": 0,
            "links_returned": 0, "links_total": 0,
            "domains_returned": 0, "domains_total": 0, "complete": True,
        })
        self.assertIs(galaxy_data["truncated"], False)
        self.assertEqual(galaxy_data["truncation"]["concepts"]["total"], 0)
        self.assertEqual(galaxy_data["truncation"]["links"]["total"], 0)
        old_overview = self.client.get("/api/v1/experience/overview")
        self.assertEqual(old_overview.status_code, 200, old_overview.text)
        old_data = old_overview.json()["data"]
        self.assertTrue({"version", "graphs", "galaxy", "capabilities"}.issubset(old_data))
        self.assertTrue({"snapshot", "totals", "coverage", "truncated", "truncation"}.issubset(old_data))
        self.assertTrue({"concepts", "links", "domains"}.issubset(old_data["galaxy"]))
        self.assertEqual(old_data["coverage"], {
            "graphs_returned": 0, "graphs_total": 0,
            "concepts_returned": 0, "concepts_total": 0,
            "links_returned": 0, "links_total": 0,
            "domains_returned": 0, "domains_total": 0, "complete": True,
        })
        self.assertIs(old_data["truncated"], False)

    def test_overview_pages_search_links_and_literal_alias(self):
        self._seed()
        overview_response = self.client.get("/api/v1/galaxy/overview")
        self.assertEqual(overview_response.status_code, 200, overview_response.text)
        overview_body = overview_response.json()
        self.assertEqual(set(overview_body), {"ok", "data", "error"})
        self.assertIs(overview_body["ok"], True)
        overview = overview_body["data"]
        self.assertEqual(set(overview), {"snapshot", "overview", "totals", "coverage", "next_cursor"})
        token = overview["snapshot"]["token"]
        self.assertNotIn("database_path", json.dumps(overview, ensure_ascii=False))
        self.assertNotIn(self._metadata()["secret"].hex(), json.dumps(overview, ensure_ascii=False))
        self.assertEqual(overview["totals"]["stored_concepts"], 3)
        self.assertEqual(overview["totals"]["stored_links"], 3)

        first = self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": token, "limit": 2})
        self.assertEqual(first.status_code, 200, first.text)
        first_data = first.json()["data"]
        self.assertEqual(set(first_data), {"snapshot", "items", "totals", "coverage", "next_cursor"})
        self.assertEqual([item["id"] for item in first_data["items"]], ["c-a", "c-b"])
        self.assertTrue(first_data["next_cursor"])
        second = self.client.get(
            "/api/v1/galaxy/concepts",
            params={"snapshot_token": token, "limit": 2, "cursor": first_data["next_cursor"]},
        )
        self.assertEqual(second.status_code, 200, second.text)
        self.assertEqual([item["id"] for item in second.json()["data"]["items"]], ["c-c"])

        alias = self.client.get(
            "/api/v1/galaxy/search", params={"snapshot_token": token, "query": "STRASSE 100% _LITERAL"},
        )
        self.assertEqual(alias.status_code, 200, alias.text)
        self.assertEqual([item["id"] for item in alias.json()["data"]["items"]], ["c-a"])

        links = self.client.get(
            "/api/v1/galaxy/links",
            params={"snapshot_token": token, "limit": 10, "min_confidence": 0.5, "include_pending": "true"},
        )
        self.assertEqual(links.status_code, 200, links.text)
        self.assertEqual([item["id"] for item in links.json()["data"]["items"]], ["l-a", "l-b"])
        confirmed = self.client.get(
            "/api/v1/galaxy/links",
            params={"snapshot_token": token, "min_confidence": 0.5, "include_pending": "false"},
        )
        self.assertEqual(confirmed.status_code, 200, confirmed.text)
        self.assertEqual([item["id"] for item in confirmed.json()["data"]["items"]], ["l-a"])

    def test_legacy_reads_add_truthful_coverage_without_domain_refresh(self):
        self._seed()
        before = self._metadata()
        domains_before = self._domain_rows()

        galaxy_response = self.client.get("/api/v1/galaxy")
        self.assertEqual(galaxy_response.status_code, 200, galaxy_response.text)
        galaxy = galaxy_response.json()["data"]
        self.assertTrue({"concepts", "links", "domains", "mastery", "layers"}.issubset(galaxy))
        self.assertEqual(len(galaxy["concepts"]), 3)
        self.assertEqual(len(galaxy["links"]), 2)
        self.assertEqual(len(galaxy["domains"]), 1)
        self.assertEqual(galaxy["coverage"], {
            "concepts_returned": 3, "concepts_total": 3,
            "links_returned": 2, "links_total": 2,
            "domains_returned": 1, "domains_total": 1, "complete": True,
        })
        self.assertIs(galaxy["truncated"], False)

        overview_response = self.client.get("/api/v1/experience/overview")
        self.assertEqual(overview_response.status_code, 200, overview_response.text)
        overview = overview_response.json()["data"]
        self.assertTrue({"version", "graphs", "galaxy", "capabilities"}.issubset(overview))
        self.assertTrue({"concepts", "links", "domains"}.issubset(overview["galaxy"]))
        self.assertEqual(overview["coverage"], {
            "graphs_returned": 0, "graphs_total": 0,
            "concepts_returned": 3, "concepts_total": 3,
            "links_returned": 3, "links_total": 3,
            "domains_returned": 1, "domains_total": 1, "complete": True,
        })
        self.assertIs(overview["truncated"], False)

        after = self._metadata()
        self.assertEqual(
            {key: before[key] for key in ("data", "semantic", "input")},
            {key: after[key] for key in ("data", "semantic", "input")},
        )
        self.assertEqual(domains_before, self._domain_rows())

    def test_focus_path_detail_and_source_evidence_api_contracts(self):
        self._seed()
        overview = self.client.get("/api/v1/galaxy/overview")
        self.assertEqual(overview.status_code, 200, overview.text)
        token = overview.json()["data"]["snapshot"]["token"]

        focus_response = self.client.get(
            "/api/v1/galaxy/focus",
            params={"snapshot_token": token, "concept_id": "c-a", "depth": 2},
        )
        self.assertEqual(focus_response.status_code, 200, focus_response.text)
        focus = focus_response.json()["data"]
        self.assertEqual(
            set(focus),
            {"snapshot", "concept", "concepts", "links", "totals", "coverage", "budget", "next_cursor"},
        )
        self.assertEqual(focus["concept"]["id"], "c-a")
        self.assertIsNone(focus["next_cursor"])
        self.assertIn("mastery", focus["concept"])
        self.assertTrue(all(link["status"] != "rejected" for link in focus["links"]))

        path_response = self.client.get(
            "/api/v1/galaxy/path",
            params={"snapshot_token": token, "start_id": "c-a", "end_id": "c-c"},
        )
        self.assertEqual(path_response.status_code, 200, path_response.text)
        path = path_response.json()["data"]
        self.assertEqual(
            set(path), {"snapshot", "path", "relations", "explanation", "budget", "coverage"},
        )
        self.assertEqual([item["id"] for item in path["path"]], ["c-a", "c-b", "c-c"])
        self.assertEqual([item["id"] for item in path["relations"]], ["l-a", "l-b"])
        self.assertFalse(path["budget"]["incomplete"])

        detail_response = self.client.get(
            "/api/v1/galaxy/concepts/c-a", params={"snapshot_token": token, "limit": 10},
        )
        self.assertEqual(detail_response.status_code, 200, detail_response.text)
        detail = detail_response.json()["data"]
        self.assertEqual(set(detail), {"snapshot", "concept", "mentions", "links", "coverage"})
        self.assertEqual(detail["concept"]["id"], "c-a")
        self.assertEqual([item["id"] for item in detail["links"]], ["l-a"])

        evidence_response = self.client.get(
            "/api/v1/galaxy/links/l-a/source-evidence",
            params={"snapshot_token": token, "limit": 5},
        )
        self.assertEqual(evidence_response.status_code, 200, evidence_response.text)
        evidence = evidence_response.json()["data"]
        self.assertEqual(set(evidence), {"snapshot", "link_id", "items", "status", "coverage"})
        self.assertEqual(evidence["link_id"], "l-a")
        self.assertEqual(evidence["items"], [])
        self.assertEqual(evidence["status"], "no_exact_evidence")
        self.assertEqual(evidence["coverage"], {
            "items_returned": 0, "limit": 5, "truncated": False, "complete": True,
            "candidates_scanned": 0, "candidate_scan_truncated": False,
        })

        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/focus", params={"snapshot_token": token, "concept_id": "missing"}),
            404,
        )
        self._assert_error_envelope(
            self.client.get(
                "/api/v1/galaxy/path", params={"snapshot_token": token, "start_id": "c-a", "end_id": "missing"},
            ),
            404,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/concepts/missing", params={"snapshot_token": token}),
            404,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/links/missing/source-evidence", params={"snapshot_token": token}),
            404,
        )
        self._assert_error_envelope(
            self.client.get(
                "/api/v1/galaxy/path",
                params={"snapshot_token": token, "start_id": "c-a", "end_id": "c-b", "max_depth": 65},
            ),
            422,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/focus", params={"snapshot_token": "invalid", "concept_id": "c-a"}),
            409,
        )

    def _seed_graph_relation(self):
        self._seed()
        with closing(self._connect()) as conn:
            conn.execute("""INSERT INTO source_documents(id,canonical_key,title,source_type)
                            VALUES('s','test:source','Source','file')""")
            conn.execute("""INSERT INTO source_versions(id,source_id,version_number,content_hash,parsed_content)
                            VALUES('v','s',1,'hash','Alpha supports Beta')""")
            conn.execute("UPDATE source_documents SET current_version_id='v' WHERE id='s'")
            conn.execute("""INSERT INTO knowledge_graphs(id,title,raw_content,source_id,source_version_id)
                            VALUES('g','Graph','Alpha supports Beta','s','v')""")
            conn.execute("""INSERT INTO source_version_chunks
                            (source_version_id,legacy_chunk_id,graph_id,chunk_index,text,char_start,char_end,locator_status)
                            VALUES('v','chunk','g',0,'Alpha supports Beta',0,19,'exact')""")
            conn.execute("""INSERT INTO graph_nodes(id,graph_id,label,concept_id)
                            VALUES('a','g','Alpha','c-a'), ('b','g','Beta','c-b')""")
            conn.execute("""INSERT INTO graph_relations
                            (id,graph_id,from_node_id,to_node_id,relation_type,evidence)
                            VALUES('r','g','a','b','supports',?)""",
                         ('[{"quote":"Alpha supports Beta","start":0,"end":19,"valid":true}]',))
            conn.commit()
    def _token(self):
        return self.client.get("/api/v1/galaxy").json()["data"]["snapshot"]["token"]

    def _reviews(self, **params):
        return self.client.get("/api/v1/galaxy/concepts/c-a/reviews",
                               params={"snapshot_token": self._token(), **params}).json()["data"]

    def _review(self, link, old, new, **changes):
        return self.client.patch(f"/api/v1/galaxy/links/{link}/review", json={
            "snapshot_token": self._token(), "concept_id": "c-a",
            "expected_status": old, "status": new, **changes,
        })

    def test_review_queue_pages_and_restores_rejected_document_edge(self):
        self._seed_graph_relation()
        page = self._reviews(limit=1)
        self.assertEqual((page["total"], len(page["items"])), (3, 1))
        self.assertEqual(len(self._reviews(status="pending")["items"]), 2)
        self.assertNotEqual(page["items"], self._reviews(limit=1, offset=1)["items"])
        token = self._token()
        response = self._review("gr:r", "pending", "confirmed")
        self.assertEqual(response.status_code, 200, response.text)
        self._assert_error_envelope(self._review("gr:r", "confirmed", "rejected", snapshot_token=token), 409)
        self.assertEqual(self._review("gr:r", "confirmed", "rejected").status_code, 200)
        self.assertNotIn("gr:r", [e["id"] for e in self.client.get("/api/v1/galaxy").json()["data"]["links"]])
        edge, = self._reviews(status="rejected")["items"]
        self.assertEqual((edge["id"], edge["graph_id"], edge["from_label"]), ("gr:r", "g", "Alpha"))
        self._assert_error_envelope(self._review("gr:r", "rejected", "confirmed"), 409, "review_conflict")
        self.assertEqual(self._review("gr:r", "rejected", "pending").status_code, 200)
        restored = self.client.get("/api/v1/galaxy/links/gr:r/source-evidence",
                                   params={"snapshot_token": self._token()}).json()["data"]
        self.assertEqual(restored["items"][0]["source_version_id"], "v")

    def test_legacy_review_status_remains_read_only(self):
        self._seed()
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concept_links SET status='awaiting-review' WHERE id='l-c'")
            conn.commit()
        self.assertIn("awaiting-review", [item["status"] for item in self._reviews()["items"]])
        self.assertEqual(self._reviews(status="pending")["items"], [])
        self._assert_error_envelope(self._review("l-c", "pending", "confirmed"), 409)

    def test_review_checks_membership_expected_state_and_prefix_collision(self):
        self._seed_graph_relation()
        self._assert_error_envelope(self._review("l-b", "pending", "confirmed"), 404)
        self._assert_error_envelope(self._review("l-c", "confirmed", "pending"), 409)
        self._assert_error_envelope(self._review("l-c", "pending", "unknown"), 422)
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concept_links SET id='gr:r' WHERE id='l-c'")
            conn.commit()
        self.assertEqual(self._review("gr:r", "pending", "rejected").status_code, 200)
        with closing(self._connect()) as conn:
            self.assertEqual(conn.execute("SELECT review_status FROM graph_relations").fetchone()[0], "pending")
            self.assertEqual(conn.execute("SELECT status FROM concept_links WHERE id='gr:r'").fetchone()[0], "rejected")
        self.assertEqual(self._review("gr:r", "rejected", "pending").status_code, 200)

    def test_confirmation_requires_exact_current_version_and_valid_evidence(self):
        self._seed_graph_relation()
        with closing(self._connect()) as conn:
            conn.execute("DELETE FROM source_version_chunks")
            conn.commit()
        self._assert_error_envelope(self._review("gr:r", "pending", "confirmed"), 409, "review_conflict")
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_relations SET evidence='[]'")
            conn.commit()
        self._assert_error_envelope(self._review("gr:r", "pending", "confirmed"), 409, "review_conflict")
        self.assertEqual(self._review("gr:r", "pending", "rejected").status_code, 200)
        with closing(self._connect()) as conn:
            conn.execute("UPDATE source_documents SET archived_at=CURRENT_TIMESTAMP WHERE id='s'")
            conn.commit()
        self._assert_error_envelope(self._review("gr:r", "rejected", "pending"), 404)

    def test_document_confirmation_honors_node_types_and_normalizes_unique_quote(self):
        self._seed_graph_relation()
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_nodes SET node_type='question' WHERE id='a'")
            conn.execute("UPDATE graph_relations SET evidence=?", ('[{"quote":"Alpha supports Beta"}]',))
            conn.commit()
        self._assert_error_envelope(self._review("gr:r", "pending", "confirmed"), 409, "review_conflict")
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_nodes SET node_type='concept' WHERE id='a'")
            conn.commit()
        self.assertEqual(self._review("gr:r", "pending", "confirmed").status_code, 200)
        with closing(self._connect()) as conn:
            self.assertEqual(conn.execute("SELECT json_extract(evidence, '$[0].end') FROM graph_relations")
                             .fetchone()[0], 19)

    def test_legacy_chapter_without_version_coordinates_cannot_confirm(self):
        self._seed_graph_relation()
        with closing(self._connect()) as conn:
            conn.execute("""INSERT INTO knowledge_graphs(id,title,source_id,source_version_id)
                            VALUES('root','Parent','s','v')""")
            conn.execute("""UPDATE knowledge_graphs SET parent_graph_id='root', source_type='long_text',
                            source_id=NULL, source_version_id=NULL WHERE id='g'""")
            conn.commit()
        self._assert_error_envelope(self._review("gr:r", "pending", "confirmed"), 409, "review_conflict")
        self.assertIn("gr:r", [item["id"] for item in self._reviews(status="pending")["items"]])

    def test_merge_bound_to_displayed_snapshot_and_durable_undo(self):
        self._seed_graph_relation()
        pair = {"winner_id": "c-a", "loser_id": "c-b", "snapshot_token": self._token()}
        url = "/api/v1/concepts/merge"
        plan = self.client.post(url + "/preview", json=pair).json()["data"]
        self.assertEqual(plan["effects"]["graph_relation_count"], 1)
        self._assert_error_envelope(self.client.post(url, json={
            "winner_id": "c-a", "loser_id": "c-b", "preview_token": plan["preview_token"]}), 409, "preview_stale")
        self.assertEqual(self._review("gr:r", "pending", "confirmed").status_code, 200)
        self._assert_error_envelope(self.client.post(url, json={**pair, "preview_token": plan["preview_token"]}),
                                    409, "preview_stale")
        pair["snapshot_token"] = self._token()
        preview = self.client.post(url + "/preview", json=pair).json()["data"]
        result = self.client.post(url, json={**pair, "preview_token": preview["preview_token"]})
        self.assertEqual(result.status_code, 200, result.text)
        history = "/api/v1/galaxy/concepts/c-a/merges"
        item, = self.client.get(history, params={"snapshot_token": self._token()}).json()["data"]["items"]
        self.assertEqual((item["winner_label"], item["loser_label"], item["state"]), ("Alpha", "Beta", "applied"))
        self.assertNotIn("before_snapshot_json", item)
        undo = f"/api/v1/concepts/merges/{item['merge_id']}/undo"
        self.assertEqual(self.client.post(undo).status_code, 200)
        self.assertTrue(self.client.post(undo).json()["data"]["already_undone"])
        self.assertEqual(self.client.get(history, params={"snapshot_token": self._token()})
                         .json()["data"]["items"][0]["state"], "undone")
        self.assertIn("gr:r", [row["id"] for row in self._reviews(status="confirmed")["items"]])

    def test_merge_undo_refuses_to_reassign_reviewed_relation(self):
        self._seed_graph_relation()
        pair = {"winner_id": "c-c", "loser_id": "c-b", "snapshot_token": self._token()}
        url = "/api/v1/concepts/merge"
        pair["preview_token"] = self.client.post(url + "/preview", json=pair).json()["data"]["preview_token"]
        merge = self.client.post(url, json=pair).json()["data"]
        self.assertEqual(self._review("gr:r", "pending", "rejected").status_code, 200)
        undo = f"/api/v1/concepts/merges/{merge['merge_id']}/undo"
        self._assert_error_envelope(self.client.post(undo), 409, "merge_after_state_changed")
        self.assertEqual(self._reviews(status="rejected")["items"][0]["to_concept"], "c-c")

    def test_graph_relation_evidence_is_addressable_then_stale_and_hidden(self):
        self._seed_graph_relation()
        url = "/api/v1/galaxy/links/gr%3Ar/source-evidence"
        params = {"snapshot_token": self.client.get("/api/v1/galaxy/overview").json()["data"]["snapshot"]["token"]}
        response = self.client.get(url, params=params)
        self.assertEqual(response.status_code, 200, response.text)
        evidence = response.json()["data"]
        self.assertEqual((evidence["link_id"], evidence["status"]), ("gr:r", "exact"))
        item, = evidence["items"]
        self.assertEqual(item["source_name"], "Source")
        self.assertEqual((item["relation_id"], item["source_version_id"], item["quote"]),
                         ("r", "v", "Alpha supports Beta"))
        with closing(self._connect()) as conn:
            conn.execute("UPDATE source_documents SET archived_at=CURRENT_TIMESTAMP WHERE id='s'")
            conn.commit()
        self._assert_error_envelope(self.client.get(url, params=params), 409)
        params["snapshot_token"] = self.client.get("/api/v1/galaxy/overview").json()["data"]["snapshot"]["token"]
        self._assert_error_envelope(self.client.get(url, params=params), 404)

    def test_tampered_expired_cross_query_cross_database_and_stale_tokens_return_409(self):
        self._seed()
        overview = self.client.get("/api/v1/galaxy/overview").json()["data"]
        token = overview["snapshot"]["token"]
        first = self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": token, "limit": 1})
        cursor = first.json()["data"]["next_cursor"]
        cross_query = self.client.get(
            "/api/v1/galaxy/search", params={"snapshot_token": token, "query": "Alpha", "cursor": cursor},
        )
        self._assert_error_envelope(cross_query, 409)

        encoded, signature = token.split(".", 1)
        altered = ("A" if encoded[0] != "A" else "B") + encoded[1:] + "." + signature
        tampered = self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": altered})
        self._assert_error_envelope(tampered, 409)

        expired_now = datetime.now(timezone.utc) - timedelta(minutes=10)
        with closing(self._connect()) as conn:
            expired = self.repo.create_snapshot(conn, now=expired_now)
        expired_response = self.client.get(
            "/api/v1/galaxy/concepts", params={"snapshot_token": expired["token"]},
        )
        self._assert_error_envelope(expired_response, 409)

        other_db = str(self.case_root / "other.sqlite")
        original_path = self.config.DATABASE_PATH
        try:
            self.config.DATABASE_PATH = other_db
            self.database.init_db()
            cross_database = self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": token})
        finally:
            self.config.DATABASE_PATH = original_path
        self._assert_error_envelope(cross_database, 409)

        with closing(self._connect()) as conn:
            conn.execute(
                "INSERT INTO concepts(id,canonical_label,summary,mention_count) VALUES('c-late','Late','synthetic',0)"
            )
            conn.commit()
        stale = self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": token})
        stale_body = self._assert_error_envelope(stale, 409)
        self.assertIn("刷新", stale_body["error"])

    def test_validation_errors_and_unknown_storage_errors_keep_status_envelopes(self):
        self._seed()
        token = self.client.get("/api/v1/galaxy/overview").json()["data"]["snapshot"]["token"]
        self._assert_error_envelope(self.client.get("/api/v1/galaxy/concepts"), 422)
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": token, "limit": 0}), 422,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/concepts", params={"snapshot_token": token, "limit": 501}), 422,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/links", params={"snapshot_token": token, "limit": 1501}), 422,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/links", params={"snapshot_token": token, "min_confidence": "nan"}), 422,
        )
        self._assert_error_envelope(
            self.client.get("/api/v1/galaxy/links", params={"snapshot_token": token, "min_confidence": "inf"}), 422,
        )
        blank = self.client.get("/api/v1/galaxy/search", params={"snapshot_token": token, "query": "   "})
        blank_body = self._assert_error_envelope(blank, 422)
        self.assertIn("参数", blank_body["error"])
        too_long = self.client.get(
            "/api/v1/galaxy/search", params={"snapshot_token": token, "query": "x" * 257},
        )
        self._assert_error_envelope(too_long, 422)

        original_path = self.config.DATABASE_PATH
        try:
            self.config.DATABASE_PATH = str(self.case_root)
            unknown = self.client.get("/api/v1/galaxy/overview")
        finally:
            self.config.DATABASE_PATH = original_path
        self._assert_error_envelope(unknown, 500)

    def test_get_routes_do_not_refresh_domains_or_change_revision(self):
        self._seed()
        before = self._metadata()
        domains_before = self._domain_rows()
        overview = self.client.get("/api/v1/galaxy/overview")
        self.assertEqual(overview.status_code, 200, overview.text)
        token = overview.json()["data"]["snapshot"]["token"]
        for path, params in (
            ("/api/v1/galaxy/concepts", {"snapshot_token": token}),
            ("/api/v1/galaxy/search", {"snapshot_token": token, "query": "Alpha"}),
            ("/api/v1/galaxy/links", {"snapshot_token": token}),
        ):
            response = self.client.get(path, params=params)
            self.assertEqual(response.status_code, 200, response.text)
        after = self._metadata()
        self.assertEqual({key: before[key] for key in ("data", "semantic", "input")},
                         {key: after[key] for key in ("data", "semantic", "input")})
        self.assertEqual(domains_before, self._domain_rows())
        self.assertEqual(_guard_state["blocked_socket_attempts"], 0)
        self.assertEqual(_guard_state["blocked_import_attempts"], [])


if __name__ == "__main__":
    unittest.main()
