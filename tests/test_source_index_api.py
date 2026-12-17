"""Isolated API and Q&A checks for source-version lexical indexing."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-source-index-api-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
for _key in (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
):
    os.environ[_key] = ""

from fastapi.testclient import TestClient  # noqa: E402

from app.config import config  # noqa: E402
from app.memory import repository  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.services import knowledge, source_index  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402
from app.web.server import app  # noqa: E402


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


class SourceIndexApiTests(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="knownexus-source-index-api-")
        self.addCleanup(self._temp.cleanup)
        previous_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_path)
        config.DATABASE_PATH = str(Path(self._temp.name) / "source-index-api.db")
        init_db()
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    @staticmethod
    def _persist(title: str, content: str) -> dict:
        stored = persist_source(
            source_type="text",
            source_name=title,
            title=title,
            content=content,
            parse_status="ready",
        )
        source_index.ensure_source_index(stored["version"]["id"])
        return stored

    def test_focused_ask_uses_the_complete_verified_range_in_both_entry_points(self):
        prefix = "🌱 Other chapter: not permitted.\n"
        section = "# Chapter\n" + "原文。" * 1400 + "Only if approved."
        version = self._persist("chapter", prefix + section + "\nNext chapter: excluded.")["version"]["id"]
        request = {
            "question": "What is the requirement?",
            "source_version_ids": [version],
            "focus": {"source_version_id": version, "char_start": len(prefix), "quote": section},
        }
        with patch("app.services.knowledge.ask_llm", return_value="test") as ask, \
             patch("app.services.knowledge._web_retrieval") as web, \
             patch("app.web.routers.knowledge.start_job", return_value="focused-job") as start:
            response = self.client.post("/api/v1/ask", json=request)
            self.assertEqual(response.status_code, 200, response.text[:200])
            data = response.json()["data"]
            self.assertEqual(self.client.post("/api/v1/ask/async", json=request).status_code, 200)
            async_data = start.call_args.args[0]()
            self.assertEqual(ask.call_count, 2)
            for call in ask.call_args_list:
                self.assertEqual(call.args[0], request["question"])
                self.assertIn(section, call.args[1])
                self.assertNotIn("not permitted", call.args[1])
                self.assertNotIn("excluded", call.args[1])
            web.assert_not_called()
            for result in (data, async_data):
                loc = result["sources"][0]["locator"]
                self.assertEqual((loc["char_start"], loc["char_end"]), (len(prefix), len(prefix + section)))

    def test_focus_fails_closed_on_mismatch_ambiguity_and_wrong_version(self):
        version = self._persist("ambiguous", "duplicate 🌱 duplicate")["version"]["id"]
        for focus in (
            {"source_version_id": version, "quote": "duplicate"},
            {"source_version_id": version, "quote": "different", "char_start": 0},
            {"source_version_id": "other", "quote": "duplicate", "char_start": 0},
        ):
            with patch("app.services.knowledge.ask_llm", return_value="test") as ask:
                response = self.client.post("/api/v1/ask", json={
                    "question": "which", "source_version_ids": [version], "focus": focus,
                })
                self.assertEqual(response.status_code, 409)
                ask.assert_not_called()

    def test_index_status_and_force_rebuild_routes_validate_source_version_pair(self):
        stored = self._persist("route-source", "route-sapphire-194 原文证据。")
        source_id = stored["source"]["id"]
        version_id = stored["version"]["id"]
        base = f"/api/v1/sources/{source_id}/versions/{version_id}/index"

        status_response = self.client.get(base)
        self.assertEqual(status_response.status_code, 200)
        self.assertEqual(status_response.json()["data"]["status"], "ready")
        self.assertTrue(status_response.json()["data"]["active_matches_current"])

        wrong_source = self.client.get(f"/api/v1/sources/not-this-source/versions/{version_id}/index")
        self.assertEqual(wrong_source.status_code, 404)
        wrong_rebuild = self.client.post(f"/api/v1/sources/not-this-source/versions/{version_id}/index/rebuild")
        self.assertEqual(wrong_rebuild.status_code, 404)

    def test_force_failure_keeps_old_active_citation_readable(self):
        stored = self._persist("retry-source", "failed-force-keeps-this-citation-rose-219。")
        source_id = stored["source"]["id"]
        version_id = stored["version"]["id"]
        before = source_index.get_source_index_status(version_id)
        old_hits = source_index.search_source_index_chunks(
            "citation rose 219", source_version_ids=[version_id]
        )
        self.assertTrue(old_hits)
        old_chunk_id = old_hits[0]["id"]

        with patch("app.services.source_index._chunk_content", side_effect=RuntimeError("synthetic rebuild failure")):
            response = self.client.post(
                f"/api/v1/sources/{source_id}/versions/{version_id}/index/rebuild"
            )

        self.assertEqual(response.status_code, 200)
        after = response.json()["data"]
        self.assertEqual(after["status"], "failed")
        self.assertEqual(after["active_generation_id"], before["active_generation_id"])
        self.assertTrue(after["active_matches_current"])
        self.assertIn("synthetic rebuild failure", after["error"])

        citation = self.client.get(
            f"/api/v1/sources/{source_id}/versions/{version_id}/chunks/{old_chunk_id}"
        )
        self.assertEqual(citation.status_code, 200)
        self.assertEqual(citation.json()["data"]["locator_status"], "exact")
        self.assertIn("citation-rose-219", citation.json()["data"]["text"])

    def test_text_parse_response_includes_index_state_and_source_list_is_lightweight(self):
        response = self.client.post(
            "/api/v1/graphs/parse",
            data={"text": "parse-route-amethyst-862 可检索正文。"},
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["index_state"]["status"], "ready")
        self.assertTrue(payload["index_state"]["active_matches_current"])

        with patch("app.services.source_index.get_source_index_status", side_effect=AssertionError("source-list N+1 status read")):
            listed = self.client.get("/api/v1/sources").json()["data"]
        matching = next(item for item in listed if item["id"] == payload["source_id"])
        self.assertTrue(matching["index_state"]["active"])
        self.assertGreater(matching["index_state"]["chunk_count"], 0)
        self.assertNotIn("parsed_content", matching)

    def test_parse_to_scoped_ask_uses_real_index_and_returns_exact_version_locator(self):
        content = "前言😀固定坐标。\n\nThe saved source contains e2elocatorcitrine417 and its supporting fact."
        parsed = self.client.post("/api/v1/graphs/parse", data={"text": content})
        self.assertEqual(parsed.status_code, 200)
        parse_payload = parsed.json()["data"]
        source_id = parse_payload["source_id"]
        version_id = parse_payload["version_id"]
        self.assertEqual(parse_payload["index_state"]["status"], "ready")
        self.assertTrue(source_index.search_source_index_chunks(
            "e2elocatorcitrine417", source_version_ids=[version_id]
        ))

        conn = get_connection()
        try:
            graph_count = conn.execute(
                "SELECT COUNT(*) FROM knowledge_graphs WHERE source_version_id = ?", (version_id,)
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(graph_count, 0)

        model_contexts = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_contexts.append(context)
            return "Synthetic model response; no provider call was made."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            scoped = self.client.post(
                "/api/v1/ask",
                json={
                    "question": "e2elocatorcitrine417",
                    "use_database": True,
                    "web_search_enabled": False,
                    "thread_id": "synthetic-stage1-e2e",
                    "source_version_ids": [version_id],
                },
            )
            empty_scope = self.client.post(
                "/api/v1/ask",
                json={
                    "question": "e2elocatorcitrine417",
                    "use_database": True,
                    "web_search_enabled": False,
                    "thread_id": "synthetic-stage1-empty-scope",
                    "source_version_ids": [],
                },
            )

        self.assertEqual(scoped.status_code, 200)
        answer = scoped.json()["data"]
        self.assertTrue(answer["has_sources"], answer)
        self.assertEqual(answer["source_version_ids"], [version_id])
        self.assertIn("e2elocatorcitrine417", model_contexts[0])
        raw_sources = [source for source in answer["sources"] if source["type"] == "source_index_chunk"]
        self.assertTrue(raw_sources)
        citation = raw_sources[0]
        self.assertEqual(citation["source_id"], source_id)
        self.assertEqual(citation["source_version_id"], version_id)
        self.assertEqual(citation["locator"]["kind"], "source_version_chunk")
        self.assertTrue(citation["generation_id"])

        chunk_id = citation["locator"]["chunk_id"]
        chunk_response = self.client.get(
            f"/api/v1/sources/{source_id}/versions/{version_id}/chunks/{chunk_id}"
        )
        self.assertEqual(chunk_response.status_code, 200)
        chunk = chunk_response.json()["data"]
        self.assertEqual(chunk["locator_status"], "exact")
        self.assertEqual(content[chunk["char_start"]:chunk["char_end"]], chunk["text"])
        self.assertEqual(content[citation["locator"]["char_start"]:citation["locator"]["char_end"]], chunk["text"])

        self.assertEqual(empty_scope.status_code, 200)
        empty_answer = empty_scope.json()["data"]
        self.assertFalse(empty_answer["has_sources"])
        self.assertEqual(empty_answer["sources"], [])
        self.assertNotIn("e2elocatorcitrine417", model_contexts[1])

    def test_version_body_or_parse_change_invalidates_index_but_metadata_change_does_not(self):
        original = "unicode locator 😀 before exact-source-slice orchid-524。"
        stored = self._persist("version-change-source", original)
        version_id = stored["version"]["id"]
        source_id = stored["source"]["id"]
        active_before = source_index.get_source_index_status(version_id)["active_generation_id"]
        old_hit = source_index.search_source_index_chunks("orchid 524", source_version_ids=[version_id])[0]
        old_chunk_id = old_hit["id"]

        repository.update_version(version_id, mime_type="text/plain; synthetic metadata only")
        metadata_status = source_index.get_source_index_status(version_id)
        self.assertEqual(metadata_status["status"], "ready")
        self.assertEqual(metadata_status["active_generation_id"], active_before)

        repository.update_version(version_id, parse_status="failed", parse_error="synthetic parse retry")
        failed_status = source_index.get_source_index_status(version_id)
        self.assertEqual(failed_status["parse_status"], "failed")
        self.assertFalse(failed_status["active_matches_current"])
        self.assertEqual(
            source_index.search_source_index_chunks("orchid 524", source_version_ids=[version_id]), []
        )

        chunk = source_index.get_source_index_status(version_id)
        old_hits = source_index.search_source_index_chunks("orchid 524", source_version_ids=[version_id])
        self.assertEqual(old_hits, [])
        # Direct historical reads remain available, but their ranges cannot be
        # presented as exact while this version is not parse-ready.
        old_citation = self.client.get(
            f"/api/v1/sources/{source_id}/versions/{version_id}/chunks/{old_chunk_id}"
        ).json()["data"]
        self.assertEqual(old_citation["locator_status"], "stale")
        self.assertIn("orchid-524", old_citation["text"])
        self.assertEqual(chunk["active_generation_id"], active_before)

        repository.update_version(
            version_id,
            parsed_content="updated text no longer contains orchid-524",
            parse_status="ready",
        )
        changed = source_index.get_source_index_status(version_id)
        self.assertEqual(changed["status"], "needs_rebuild")
        self.assertFalse(changed["active_matches_current"])
        self.assertEqual(changed["active_generation_id"], active_before)
        self.assertEqual(
            source_index.search_source_index_chunks("orchid 524", source_version_ids=[version_id]), []
        )
        self.assertEqual(
            self.client.get(
                f"/api/v1/sources/{source_id}/versions/{version_id}/chunks/{old_chunk_id}"
            ).json()["data"]["locator_status"],
            "stale",
        )

    def test_context_rejects_header_only_and_keeps_clipped_emoji_locator_exact(self):
        raw_text = "\n😀prefix evidence-amber-735 continuation"
        original_content = ("x" * 40) + raw_text
        (Path(config.DATABASE_PATH).parent / "source_objects").mkdir(exist_ok=True)
        stored = self._persist("Synthetic\nTitle must stay in the header", original_content)
        source_id = stored["source"]["id"]
        version_id = stored["version"]["id"]
        hit = {
            "id": "idx_synthetic_000000",
            "source_id": source_id,
            "source_version_id": version_id,
            "generation_id": "synthetic-generation",
            "title": "Synthetic\nTitle must stay in the header",
            "source_name": "Synthetic source",
            "version_number": 1,
            "text": raw_text,
            "char_start": 40,
            "char_end": 40 + len(raw_text),
            "chunk_index": 0,
            "locator_status": "exact",
        }
        diagnostics = {
            "retrieval_mode": "lexical_only",
            "lexical_backend": "synthetic_test_fixture",
            "semantic_available": False,
            "query_space_id": None,
            "degraded_reasons": [],
            "candidate_counts": {"lexical": 1, "semantic": 0, "fused": 1, "returned": 1},
            "scope_versions": 1,
            "indexed_versions": 1,
            "semantic_versions": 0,
        }
        from app.memory.repos import chunk_repo

        with (
            patch.object(
                knowledge.source_index,
                "search_source_index_chunks_detailed",
                return_value={"items": [hit], "diagnostics": diagnostics},
            ),
            patch.object(repository, "search_graphs", return_value=[]),
            patch.object(repository, "search_nodes", return_value=[]),
            patch.object(repository, "search_memories", return_value=[]),
            patch.object(
                chunk_repo,
                "search_content_chunks_detailed",
                return_value={"items": [], "diagnostics": {}},
            ),
        ):
            header = "[原文 · Synthetic Title must stay in the header v1 片段1]\n"
            header_only_context, header_only_sources = knowledge.build_knowledge_context(
                "synthetic evidence", source_version_ids=[version_id], context_budget=len(header) + 1
            )
            self.assertEqual(header_only_context, "")
            self.assertEqual(header_only_sources, [])

            context, sources = knowledge.build_knowledge_context(
                "synthetic evidence", source_version_ids=[version_id], context_budget=len(header) + 5
            )

        self.assertEqual(len(sources), 1)
        source = sources[0]
        locator = source["locator"]
        delivered_body = source["context_excerpt"].split("\n", 1)[1]
        self.assertIn("😀", delivered_body)
        self.assertEqual(raw_text[:len(delivered_body)], delivered_body)
        self.assertEqual(
            raw_text,
            "\n😀prefix evidence-amber-735 continuation",
        )
        # The source text in this fixture starts at code-point 40. This is the
        # same indexing model the browser SourceCitation uses via [...text].
        self.assertEqual(
            original_content[locator["char_start"]:locator["char_end"]],
            delivered_body,
        )
        self.assertEqual(locator["char_start"], hit["char_start"])
        self.assertEqual(locator["char_end"], hit["char_start"] + len(delivered_body))
        self.assertTrue(context.endswith(delivered_body))

    def test_identical_text_from_distinct_versions_keeps_both_source_citations(self):
        shared_text = "the same source wording violet-601"
        (Path(config.DATABASE_PATH).parent / "source_objects").mkdir(exist_ok=True)
        stored_versions = [
            self._persist(f"shared-source-{number}", shared_text)
            for number in (1, 2)
        ]
        hits = []
        for number, stored in enumerate(stored_versions, start=1):
            hits.append({
                "id": f"idx_version_{number}",
                "source_id": stored["source"]["id"],
                "source_version_id": stored["version"]["id"],
                "generation_id": f"generation-{number}",
                "title": "Shared title",
                "source_name": f"shared-source-{number}",
                "version_number": stored["version"]["version_number"],
                "text": shared_text,
                "char_start": 0,
                "char_end": len(shared_text),
                "chunk_index": 0,
                "locator_status": "exact",
            })
        diagnostics = {
            "retrieval_mode": "lexical_only",
            "lexical_backend": "synthetic_test_fixture",
            "semantic_available": False,
            "query_space_id": None,
            "degraded_reasons": [],
            "candidate_counts": {"lexical": 2, "semantic": 0, "fused": 2, "returned": 2},
            "scope_versions": 2,
            "indexed_versions": 2,
            "semantic_versions": 0,
        }
        from app.memory.repos import chunk_repo

        with (
            patch.object(
                knowledge.source_index,
                "search_source_index_chunks_detailed",
                return_value={"items": hits, "diagnostics": diagnostics},
            ),
            patch.object(repository, "search_graphs", return_value=[]),
            patch.object(repository, "search_nodes", return_value=[]),
            patch.object(repository, "search_memories", return_value=[]),
            patch.object(
                chunk_repo,
                "search_content_chunks_detailed",
                return_value={"items": [], "diagnostics": {}},
            ),
        ):
            context, sources = knowledge.build_knowledge_context("violet", context_budget=2000)

        self.assertEqual(len(sources), 2)
        self.assertEqual(
            {source["source_version_id"] for source in sources},
            {stored["version"]["id"] for stored in stored_versions},
        )
        self.assertEqual(context.count(shared_text), 2)


if __name__ == "__main__":
    unittest.main()
