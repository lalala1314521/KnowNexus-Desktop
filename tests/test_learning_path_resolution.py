"""Isolated ambiguity checks for learning-path concept targets.

Run only under the stage 6 guard.  The import sandbox, dotenv/provider guards,
and socket blockers are established before any application module is loaded.
"""

import atexit
import importlib.abc
import os
import pathlib
import socket
import sys
import tempfile
import threading
import unittest
import http.client
import urllib.request
from unittest.mock import patch

if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "learning-path-resolution-2026-10-23":
    raise unittest.SkipTest(
        "isolated learning-path contracts require their dedicated guarded runner"
    )

os.environ["PYTHON_DOTENV_DISABLED"] = "1"
for _provider_key in (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "GEMINI_API_KEY",
):
    os.environ[_provider_key] = ""
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"

# Profile and vault records are stored in the configured SQLite database.
_IMPORT_SANDBOX = tempfile.TemporaryDirectory(prefix="i-")
_IMPORT_SANDBOX_PATH = pathlib.Path(_IMPORT_SANDBOX.name)
os.environ["DATABASE_PATH"] = str(_IMPORT_SANDBOX_PATH / "import.db")
os.environ["MODEL_PROFILE_PATH"] = str(_IMPORT_SANDBOX_PATH / "model-profiles")
os.environ["MODEL_VAULT_PATH"] = str(_IMPORT_SANDBOX_PATH / "model-vault")


class _ProviderImportBlocker(importlib.abc.MetaPathFinder):
    _PREFIXES = (
        "openai",
        "anthropic",
        "google.genai",
        "google.generativeai",
        "tavily",
        "langchain_openai",
        "langchain_anthropic",
        "langchain_google_genai",
        "langchain_deepseek",
        "cohere",
        "mistralai",
        "torch",
        "sentence_transformers",
        "transformers",
    )

    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == prefix or fullname.startswith(prefix + ".") for prefix in self._PREFIXES):
            raise AssertionError(f"provider import is disabled in this test: {fullname}")
        return None


_PROVIDER_IMPORT_BLOCKER = _ProviderImportBlocker()
sys.meta_path.insert(0, _PROVIDER_IMPORT_BLOCKER)
_IMPORT_ISOLATION_CLEANED = False


def _deny_external_network(*args, **kwargs):
    raise AssertionError("external network access is disabled in this test")


_socketpair_depth = threading.local()
_original_socketpair = socket.socketpair
_original_connect = socket.socket.connect
_original_connect_ex = socket.socket.connect_ex
_original_getaddrinfo = socket.getaddrinfo
_original_create_connection = socket.create_connection
_LOOPBACK_HOSTS = {"127.0.0.1", "::1"}


def _is_loopback_address(address) -> bool:
    return isinstance(address, tuple) and bool(address) and address[0] in _LOOPBACK_HOSTS


def _inside_socketpair_loopback(address) -> bool:
    return bool(getattr(_socketpair_depth, "value", 0)) and _is_loopback_address(address)


def _guarded_connect(sock, address):
    if _inside_socketpair_loopback(address):
        return _original_connect(sock, address)
    return _deny_external_network(address)


def _guarded_connect_ex(sock, address):
    if _inside_socketpair_loopback(address):
        return _original_connect_ex(sock, address)
    return _deny_external_network(address)


def _guarded_getaddrinfo(host, *args, **kwargs):
    if getattr(_socketpair_depth, "value", 0) and host in _LOOPBACK_HOSTS:
        return _original_getaddrinfo(host, *args, **kwargs)
    return _deny_external_network(host)


def _guarded_create_connection(address, *args, **kwargs):
    if _inside_socketpair_loopback(address):
        return _original_create_connection(address, *args, **kwargs)
    return _deny_external_network(address)


def _guarded_socketpair(*args, **kwargs):
    _socketpair_depth.value = getattr(_socketpair_depth, "value", 0) + 1
    try:
        return _original_socketpair(*args, **kwargs)
    finally:
        _socketpair_depth.value -= 1


_NETWORK_BLOCKERS = []
for _target, _replacement in (
    ("socket.create_connection", _guarded_create_connection),
    ("socket.getaddrinfo", _guarded_getaddrinfo),
    ("socket.socket.connect", _guarded_connect),
    ("socket.socket.connect_ex", _guarded_connect_ex),
    ("socket.socketpair", _guarded_socketpair),
    ("socket.socket.sendto", _deny_external_network),
    ("urllib.request.urlopen", _deny_external_network),
    ("http.client.HTTPConnection.connect", _deny_external_network),
    ("http.client.HTTPSConnection.connect", _deny_external_network),
):
    _blocker = patch(_target, new=_replacement)
    _blocker.start()
    _NETWORK_BLOCKERS.append(_blocker)

import dotenv

dotenv.load_dotenv = lambda *args, **kwargs: False


def cleanup_import_isolation() -> None:
    """Release import guards and remove only this module's owned sandbox."""
    global _IMPORT_ISOLATION_CLEANED
    if _IMPORT_ISOLATION_CLEANED:
        return
    _IMPORT_ISOLATION_CLEANED = True
    for _blocker in reversed(_NETWORK_BLOCKERS):
        _blocker.stop()
    try:
        sys.meta_path.remove(_PROVIDER_IMPORT_BLOCKER)
    except ValueError:
        pass
    _IMPORT_SANDBOX.cleanup()


atexit.register(cleanup_import_isolation)
_ISOLATION_READY = True

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.config import config
from app.memory.database import get_connection, init_db
from app.services.learning_path import AmbiguousLearningTargetError, resolve_target
from app.web.routers.common import ApiError
from app.web.routers.reports import router as reports_router
from app.web.server import create_app


_PRODUCTION_ERROR_HANDLER = create_app().exception_handlers[ApiError]


class LearningPathResolutionTestCase(unittest.TestCase):
    def setUp(self):
        self.original_database_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", self.original_database_path)
        self.temp_dir = tempfile.TemporaryDirectory(prefix="t-")
        self.addCleanup(self.temp_dir.cleanup)
        config.DATABASE_PATH = str(pathlib.Path(self.temp_dir.name) / "test.db")
        init_db()

        app = FastAPI()
        app.add_exception_handler(ApiError, _PRODUCTION_ERROR_HANDLER)
        app.include_router(reports_router, prefix="/api/v1")
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def _insert_concept(
        self,
        concept_id: str,
        canonical_label: str,
        summary: str,
        *,
        mention_count: int = 1,
        aliases: tuple[str, ...] = (),
    ) -> None:
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO concepts
                   (id, canonical_label, summary, embedding, mention_count)
                   VALUES (?, ?, ?, ?, ?)""",
                (concept_id, canonical_label, summary, b"\x00\x01", mention_count),
            )
            for index, alias in enumerate(aliases):
                conn.execute(
                    """INSERT INTO concept_aliases (id, concept_id, alias)
                       VALUES (?, ?, ?)""",
                    (f"alias-{concept_id}-{index}", concept_id, alias),
                )
            conn.commit()
        finally:
            conn.close()

    def _insert_many_summary_matches(self, count: int) -> list[str]:
        ids = [f"bounded-{index:03d}" for index in range(count)]
        conn = get_connection()
        try:
            for index, concept_id in enumerate(ids):
                conn.execute(
                    """INSERT INTO concepts
                       (id, canonical_label, summary, embedding, mention_count)
                       VALUES (?, ?, ?, ?, ?)""",
                    (
                        concept_id,
                        f"Bounded candidate {index:03d}",
                        "matches the bounded-searchneedle fixture",
                        b"\x00\x01",
                        count - index,
                    ),
                )
            conn.commit()
        finally:
            conn.close()
        return ids

    def test_exact_alias_ambiguity_is_reported_and_explicit_id_resolves(self):
        self._insert_concept(
            "candidate-a", "候选甲", "定义甲", mention_count=900,
            aliases=("共享别名",),
        )
        self._insert_concept(
            "candidate-b", "候选乙", "定义乙", mention_count=1,
            aliases=("共享别名",),
        )

        ambiguous = self.client.get(
            "/api/v1/learning-path", params={"target": "共享别名"}
        )
        self.assertEqual(ambiguous.status_code, 409)
        error = ambiguous.json()["error"]
        self.assertEqual(error["code"], "ambiguous_learning_target")
        self.assertEqual(
            [item["concept_id"] for item in error["details"]["candidates"]],
            ["candidate-a", "candidate-b"],
        )
        self.assertFalse(error["details"]["has_more"])
        self.assertIsNone(ambiguous.json()["data"])

        selected = self.client.get(
            "/api/v1/learning-path",
            params={"target": "共享别名", "concept_id": "candidate-b"},
        )
        self.assertEqual(selected.status_code, 200)
        data = selected.json()["data"]
        self.assertEqual(set(data), {"target", "path"})
        self.assertEqual(data["target"]["id"], "candidate-b")
        self.assertEqual([item["id"] for item in data["path"]], ["candidate-b"])

    def test_explicit_id_works_alone_and_invalid_id_never_falls_back(self):
        self._insert_concept("known-id", "Known target", "explicit id fixture")

        selected = self.client.get(
            "/api/v1/learning-path", params={"concept_id": "known-id"}
        )
        self.assertEqual(selected.status_code, 200)
        self.assertEqual(selected.json()["data"]["target"]["id"], "known-id")

        invalid = self.client.get(
            "/api/v1/learning-path",
            params={"target": "Known target", "concept_id": "missing-id"},
        )
        self.assertEqual(invalid.status_code, 404)
        self.assertEqual(invalid.json()["error"], "没有找到匹配的概念")

    def test_multiple_fuzzy_matches_return_candidates_in_id_order(self):
        self._insert_concept("fuzzy-z", "Fuzzy Z", "shared searchable phrase", mention_count=500)
        self._insert_concept("fuzzy-a", "Fuzzy A", "shared searchable phrase", mention_count=1)

        response = self.client.get(
            "/api/v1/learning-path", params={"target": "searchable phrase"}
        )
        self.assertEqual(response.status_code, 409)
        error = response.json()["error"]
        self.assertEqual(error["code"], "ambiguous_learning_target")
        candidates = error["details"]["candidates"]
        self.assertEqual(
            [item["concept_id"] for item in candidates], ["fuzzy-a", "fuzzy-z"]
        )
        self.assertEqual(
            [item["canonical_label"] for item in candidates], ["Fuzzy A", "Fuzzy Z"]
        )
        self.assertTrue(all("embedding" not in item for item in candidates))

    def test_unique_exact_and_fuzzy_matches_keep_the_success_shape(self):
        self._insert_concept("exact-id", "Exact target", "exact definition")
        self._insert_concept("fuzzy-id", "Other concept", "unique fuzzy phrase")

        for query, expected_id in (("Exact target", "exact-id"), ("fuzzy phrase", "fuzzy-id")):
            with self.subTest(query=query):
                response = self.client.get(
                    "/api/v1/learning-path", params={"target": query}
                )
                self.assertEqual(response.status_code, 200)
                data = response.json()["data"]
                self.assertEqual(set(data), {"target", "path"})
                self.assertEqual(data["target"]["id"], expected_id)
                self.assertEqual([item["id"] for item in data["path"]], [expected_id])

    def test_missing_target_and_unmatched_target_keep_existing_errors(self):
        empty = self.client.get("/api/v1/learning-path")
        self.assertEqual(empty.status_code, 400)
        self.assertEqual(empty.json()["error"], "需要提供目标概念")

        missing = self.client.get(
            "/api/v1/learning-path", params={"target": "no such concept"}
        )
        self.assertEqual(missing.status_code, 404)
        self.assertEqual(missing.json()["error"], "没有找到匹配的概念")

    def test_ambiguous_candidate_response_is_bounded_and_omits_embeddings(self):
        ids = self._insert_many_summary_matches(52)

        response = self.client.get(
            "/api/v1/learning-path", params={"target": "searchneedle"}
        )
        self.assertEqual(response.status_code, 409)
        details = response.json()["error"]["details"]
        candidates = details["candidates"]
        self.assertEqual(len(candidates), 50)
        self.assertTrue(details["has_more"])
        self.assertEqual(
            [candidate["concept_id"] for candidate in candidates], ids[:50]
        )
        self.assertTrue(all("embedding" not in candidate for candidate in candidates))
        self.assertTrue(all("domain_id" in candidate for candidate in candidates))

    def test_service_resolver_requires_id_for_ambiguity(self):
        self._insert_concept("service-a", "Service A", "service definition", aliases=("service alias",))
        self._insert_concept("service-b", "Service B", "service definition", aliases=("service alias",))

        with self.assertRaises(AmbiguousLearningTargetError) as raised:
            resolve_target("service alias")
        self.assertEqual(
            [item["concept_id"] for item in raised.exception.candidates],
            ["service-a", "service-b"],
        )


if __name__ == "__main__":
    unittest.main()
