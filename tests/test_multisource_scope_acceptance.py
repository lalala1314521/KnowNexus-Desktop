"""Cross-layer multi-source retrieval contracts on an isolated SQLite corpus.

These tests exercise real persisted source versions, lexical index generations,
scope membership and answer-context assembly. Only the final LLM boundary is
replaced with a local capture stub; provider credentials and external sockets
are disabled before application imports.
"""

from __future__ import annotations

import os
import socket
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-multisource-import-")
_ENV_KEYS = (
    "PYTHON_DOTENV_DISABLED",
    "DATABASE_PATH",
    "EMBEDDING_PROVIDER",
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "LANGCHAIN_API_KEY",
)
_ORIGINAL_ENV = {key: os.environ.get(key) for key in _ENV_KEYS}
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
os.environ["EMBEDDING_PROVIDER"] = "ngram"
for _key in _ENV_KEYS[3:]:
    os.environ[_key] = ""
(Path(_IMPORT_SCOPE.name) / "source_objects").mkdir(parents=True, exist_ok=True)

from fastapi.testclient import TestClient  # noqa: E402

from app.config import config  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory import repository  # noqa: E402
from app.services import knowledge  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402
from app.web.server import app  # noqa: E402


_ORIGINAL_SOCKET_CONNECT = socket.socket.connect


def _deny_external_socket_connect(sock, address):
    # Allow loopback plumbing used by Windows' asyncio implementation only.
    if isinstance(address, tuple) and address and address[0] in {
        "127.0.0.1", "::1", "localhost",
    }:
        return _ORIGINAL_SOCKET_CONNECT(sock, address)
    raise AssertionError("external network access is disabled in these contracts")


def tearDownModule():
    for key, value in _ORIGINAL_ENV.items():
        if value is None:
            os.environ.pop(key, None)
        else:
            os.environ[key] = value
    _IMPORT_SCOPE.cleanup()


class MultisourceScopeAcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="knownexus-multisource-")
        self.addCleanup(self.temp.cleanup)
        self.database_path = Path(self.temp.name) / "isolated.db"
        (Path(self.temp.name) / "source_objects").mkdir(parents=True, exist_ok=True)

        previous_database_path = config.DATABASE_PATH
        previous_embedding_provider = config.EMBEDDING_PROVIDER
        previous_embedding_model = config.EMBEDDING_MODEL
        previous_credentials = {
            key: getattr(config, key)
            for key in (
                "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY",
                "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
            )
        }
        self.addCleanup(
            self._restore_config,
            previous_database_path,
            previous_embedding_provider,
            previous_embedding_model,
            previous_credentials,
        )
        config.DATABASE_PATH = str(self.database_path)
        config.EMBEDDING_PROVIDER = "ngram"
        for key in previous_credentials:
            setattr(config, key, "")
        init_db()

        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self._network_patches = [
            patch.object(socket.socket, "connect", new=_deny_external_socket_connect),
            patch.object(
                socket,
                "create_connection",
                side_effect=AssertionError("network access is disabled in these contracts"),
            ),
        ]
        for network_patch in self._network_patches:
            network_patch.start()
            self.addCleanup(network_patch.stop)

    @staticmethod
    def _restore_config(database_path, embedding_provider, embedding_model, credentials):
        config.DATABASE_PATH = database_path
        config.EMBEDDING_PROVIDER = embedding_provider
        config.EMBEDDING_MODEL = embedding_model
        for key, value in credentials.items():
            setattr(config, key, value)

    @staticmethod
    def _persist(name: str, content: str) -> dict:
        return persist_source(
            source_type="text",
            source_name=name,
            title=name,
            content=content,
            parse_status="ready",
        )

    def _create_scope(self) -> dict:
        response = self.client.post("/api/v1/ask/scopes", json={"mode": "all_latest"})
        self.assertEqual(response.status_code, 200, response.text)
        scope = response.json()["data"]
        self.assertEqual(scope["mode"], "all_latest")
        self.assertIsInstance(scope["id"], str)
        return scope

    def _ask(self, question: str, scope_id: str, thread_id: str):
        return self.client.post(
            "/api/v1/ask",
            json={
                "question": question,
                "use_database": True,
                "web_search_enabled": False,
                "source_scope_id": scope_id,
                "thread_id": thread_id,
            },
        )

    @staticmethod
    def _version_index_ready(version_id: str) -> bool:
        conn = get_connection()
        try:
            row = conn.execute(
                """SELECT state.status, generation.status AS generation_status,
                          generation.content_sha256, state.current_content_sha256
                   FROM source_index_states state
                   JOIN source_index_generations generation
                     ON generation.id = state.active_generation_id
                    AND generation.source_version_id = state.source_version_id
                   WHERE state.source_version_id = ?""",
                (version_id,),
            ).fetchone()
            return bool(
                row
                and row["status"] == "ready"
                and row["generation_status"] == "ready"
                and row["content_sha256"] == row["current_content_sha256"]
            )
        finally:
            conn.close()

    def test_all_latest_301_ready_indexed_sources_answers_hidden_member_after_snapshot_changes_and_fails_closed_on_delete(self):
        marker = "late-scope-answer-marker-429"
        target_content = f"Target evidence contains {marker} and remains an exact source slice."
        target = self._persist("multi-301-target", target_content)

        conn = get_connection()
        try:
            # Keep this ready target older than the newest-200 source-list window.
            conn.execute(
                "UPDATE source_documents SET updated_at = ? WHERE id = ?",
                ("2000-01-01T00:00:00", target["source"]["id"]),
            )
            conn.commit()
        finally:
            conn.close()

        fillers = []
        for index in range(300):
            fillers.append(
                self._persist(
                    f"multi-301-filler-{index:03d}",
                    f"Ready indexed filler source number {index:03d} has unrelated evidence.",
                )
            )

        self.assertTrue(self._version_index_ready(target["version"]["id"]))
        self.assertTrue(all(
            self._version_index_ready(item["version"]["id"]) for item in fillers
        ))
        displayed_ids = {source["id"] for source in repository.list_sources(limit=200)}
        self.assertNotIn(target["source"]["id"], displayed_ids)

        scope = self._create_scope()
        self.assertEqual(scope["source_count"], 301)
        self.assertEqual(scope["version_count"], 301)
        self.assertEqual(scope["parse_ready_count"], 301)
        self.assertEqual(scope["index_ready_count"], 301)
        target_filler_to_delete = fillers[0]["version"]["id"]

        late_marker = "outside-frozen-scope-marker-761"
        late_content = f"A later imported source contains {late_marker}."
        later = self._persist("multi-301-imported-after-scope", late_content)
        self.assertTrue(self._version_index_ready(later["version"]["id"]))
        self.assertTrue(repository.archive_source(target["source"]["id"]))

        unchanged = self.client.get(f"/api/v1/ask/scopes/{scope['id']}")
        self.assertEqual(unchanged.status_code, 200, unchanged.text)
        self.assertEqual(unchanged.json()["data"]["fingerprint"], scope["fingerprint"])
        self.assertEqual(unchanged.json()["data"]["version_count"], 301)
        conn = get_connection()
        try:
            self.assertEqual(
                conn.execute(
                    "SELECT COUNT(*) FROM source_scope_members WHERE scope_id = ?",
                    (scope["id"],),
                ).fetchone()[0],
                301,
            )
            self.assertEqual(
                conn.execute(
                    """SELECT COUNT(*) FROM source_scope_members
                       WHERE scope_id = ? AND source_version_id = ?""",
                    (scope["id"], later["version"]["id"]),
                ).fetchone()[0],
                0,
            )
        finally:
            conn.close()

        model_calls: list[dict[str, str]] = []

        def capture_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_calls.append({"question": question, "context": context})
            return "Synthetic answer; the real model boundary is disabled."

        with patch("app.services.knowledge.ask_llm", side_effect=capture_model):
            answer = self._ask(
                marker,
                scope["id"],
                "multisource-301-frozen-thread",
            )

        self.assertEqual(answer.status_code, 200, answer.text)
        payload = answer.json()["data"]
        self.assertEqual(payload["source_scope_id"], scope["id"])
        self.assertEqual(payload["retrieval_diagnostics"]["scope_versions"], 301)
        self.assertEqual(payload["retrieval_diagnostics"]["indexed_versions"], 301)
        self.assertEqual(len(model_calls), 1)
        captured_context = model_calls[0]["context"]
        self.assertIn(marker, captured_context)
        self.assertNotIn(late_marker, captured_context)
        self.assertNotIn(later["version"]["id"], {
            source.get("source_version_id") for source in payload["sources"]
        })

        exact = [
            source for source in payload["sources"]
            if source.get("source_version_id") == target["version"]["id"]
            and source.get("type") == "source_index_chunk"
            and (source.get("locator") or {}).get("locator_status") == "exact"
        ]
        self.assertTrue(exact, payload["sources"])
        citation = next(
            source for source in exact if marker in source.get("context_excerpt", "")
        )
        self.assertIn(citation["context_excerpt"], captured_context)
        locator = citation["locator"]
        delivered = citation["context_excerpt"].partition("\n")[2]
        self.assertEqual(
            target_content[locator["char_start"]:locator["char_end"]], delivered
        )
        self.assertIn(marker, delivered)

        # A physical source-version deletion leaves the frozen member dangling;
        # the complete scope must fail with 409 instead of silently shrinking.
        conn = get_connection()
        try:
            conn.execute(
                "DELETE FROM source_versions WHERE id = ?",
                (target_filler_to_delete,),
            )
            conn.commit()
            remaining_members = conn.execute(
                "SELECT COUNT(*) FROM source_scope_members WHERE scope_id = ?",
                (scope["id"],),
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(remaining_members, 301)

        invalid_get = self.client.get(f"/api/v1/ask/scopes/{scope['id']}")
        self.assertEqual(invalid_get.status_code, 409, invalid_get.text)
        model_calls.clear()
        with patch("app.services.knowledge.ask_llm", side_effect=capture_model):
            invalid_ask = self._ask(
                marker,
                scope["id"],
                "multisource-301-frozen-thread",
            )
        self.assertEqual(invalid_ask.status_code, 409, invalid_ask.text)
        self.assertEqual(model_calls, [], "invalid frozen scope must fail before model context")

    def test_two_object_question_delivers_complementary_exact_evidence_from_each_source(self):
        alpha_marker = "alpha-evidence-marker-733"
        beta_marker = "beta-evidence-marker-944"
        alpha_content = (
            f"Alpha protocol evidence {alpha_marker}: 42 degrees with amber catalyst. "
            "The measured boundary belongs only to the Alpha object."
        )
        beta_content = (
            f"Beta protocol evidence {beta_marker}: 67 degrees with cobalt catalyst. "
            "The measured boundary belongs only to the Beta object."
        )
        alpha = self._persist("alpha-protocol-source", alpha_content)
        beta = self._persist("beta-protocol-source", beta_content)
        contents_by_version = {
            alpha["version"]["id"]: alpha_content,
            beta["version"]["id"]: beta_content,
        }
        scope = self._create_scope()
        self.assertEqual(scope["version_count"], 2)
        self.assertEqual(scope["index_ready_count"], 2)
        self.assertTrue(all(
            self._version_index_ready(version_id) for version_id in contents_by_version
        ))

        captured: dict[str, str] = {}

        def capture_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            captured["question"] = question
            captured["context"] = context
            return "Synthetic comparison; only supplied context can support it."

        with patch("app.services.knowledge.ask_llm", side_effect=capture_model):
            response = self._ask(
                "alpha-evidence-marker-733和beta-evidence-marker-944分别是什么条件？",
                scope["id"],
                "multisource-complementary-evidence-thread",
            )

        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()["data"]
        self.assertEqual(payload["source_scope_id"], scope["id"])
        self.assertEqual(payload["retrieval_diagnostics"]["scope_versions"], 2)
        self.assertEqual(payload["retrieval_diagnostics"]["indexed_versions"], 2)
        self.assertIn(alpha_marker, captured["context"])
        self.assertIn(beta_marker, captured["context"])
        self.assertLessEqual(
            len(captured["context"]),
            knowledge._ASK_CONTEXT_CHARS + len("## 已收录知识\n"),
            "coverage is checked within the existing bounded answer context",
        )

        exact_by_version: dict[str, list[dict]] = {version_id: [] for version_id in contents_by_version}
        for source in payload["sources"]:
            version_id = source.get("source_version_id")
            if (
                version_id in exact_by_version
                and source.get("type") == "source_index_chunk"
                and (source.get("locator") or {}).get("locator_status") == "exact"
            ):
                exact_by_version[version_id].append(source)

        self.assertTrue(all(exact_by_version.values()), payload["sources"])
        for version_id, citations in exact_by_version.items():
            original_content = contents_by_version[version_id]
            for citation in citations:
                self.assertIn(citation["context_excerpt"], captured["context"])
                locator = citation["locator"]
                delivered = citation["context_excerpt"].partition("\n")[2]
                self.assertEqual(
                    original_content[locator["char_start"]:locator["char_end"]],
                    delivered,
                )
            expected_marker = alpha_marker if version_id == alpha["version"]["id"] else beta_marker
            self.assertTrue(any(
                expected_marker in citation["context_excerpt"] for citation in citations
            ))


if __name__ == "__main__":
    unittest.main()
