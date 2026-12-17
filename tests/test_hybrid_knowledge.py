"""Isolated context-fusion, ask-history, and async request replay contracts."""

import json
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch


_BOOTSTRAP = tempfile.TemporaryDirectory(prefix="knownexus-hybrid-knowledge-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_BOOTSTRAP.name) / "bootstrap.db")
for _name in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY", "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY",
):
    os.environ[_name] = ""

from app.config import config  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.embeddings import reset_embedding_cache  # noqa: E402
from app.memory.repos.source_scope_repo import (  # noqa: E402
    ScopeError,
    bind_ask_thread_scope,
    clear_ask_thread_scope,
)
from app.services import knowledge, source_index  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402
from app.web.routers import knowledge as knowledge_router  # noqa: E402
from app.web.routers.common import ApiError  # noqa: E402
from app.web.schemas import AskRequest  # noqa: E402


def tearDownModule():
    _BOOTSTRAP.cleanup()


class HybridKnowledgeTests(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="knownexus-hybrid-knowledge-")
        self.addCleanup(self._temp.cleanup)
        previous_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_path)
        config.DATABASE_PATH = str(Path(self._temp.name) / "hybrid.db")
        previous_provider = config.EMBEDDING_PROVIDER
        config.EMBEDDING_PROVIDER = "ngram"
        reset_embedding_cache()
        self.addCleanup(self._restore_embedding_provider, previous_provider)
        init_db()
        knowledge_router._ask_requests.clear()

    @staticmethod
    def _restore_embedding_provider(provider: str) -> None:
        config.EMBEDDING_PROVIDER = provider
        reset_embedding_cache()

    def _persist(self, title: str, content: str) -> dict:
        return persist_source(
            source_type="text",
            source_name=title,
            title=title,
            content=content,
            parse_status="ready",
        )

    def test_semantic_only_legacy_candidate_reaches_context_with_lexical_raw_hit(self):
        lexical_text = "needleterm raw evidence " + ("L" * 2400)
        semantic_text = "Membrane selectivity changes the transport pathway under osmotic pressure."
        source_text = lexical_text + semantic_text
        stored = self._persist("hybrid-scope", source_text)
        version_id = stored["version"]["id"]
        source_id = stored["source"]["id"]

        def source_results(_query, **_kwargs):
            return {
                "items": [{
                    "id": "idx-1", "source_id": source_id, "source_version_id": version_id,
                    "generation_id": "gen-1", "chunk_index": 0, "version_number": 1,
                    "title": "hybrid-scope", "source_name": "hybrid-scope", "text": lexical_text,
                    "char_start": 0, "char_end": len(lexical_text), "locator_status": "exact",
                }],
                "diagnostics": {
                    "retrieval_mode": "lexical", "lexical_backend": "synthetic_fts",
                    "semantic_available": False, "candidate_counts": {"lexical": 1},
                    "scope_versions": 1, "indexed_versions": 1, "semantic_versions": 0,
                },
            }

        def legacy_results(_query, **_kwargs):
            return {
                "items": [{
                    "id": "legacy-semantic-1", "graph_id": "legacy-graph",
                    "source_id": source_id, "source_version_id": version_id,
                    "version_number": 1, "graph_title": "hybrid-scope",
                    "title": "hybrid-scope", "text": semantic_text,
                    "snapshot_start": len(lexical_text),
                    "snapshot_end": len(lexical_text) + len(semantic_text),
                    "locator_status": "exact", "chunk_index": 1,
                }],
                "diagnostics": {
                    "retrieval_mode": "hybrid", "lexical_backend": "synthetic_scan",
                    "semantic_available": True, "query_space_id": "synthetic-space",
                    "degraded_reasons": [], "candidate_counts": {"semantic": 1},
                    "scope_versions": 1, "indexed_versions": 1, "semantic_versions": 1,
                },
            }

        from app.memory.repos import chunk_repo

        with patch.object(source_index, "search_source_index_chunks_detailed", side_effect=source_results, create=True), \
             patch.object(chunk_repo, "search_content_chunks_detailed", side_effect=legacy_results, create=True), \
             patch("app.memory.repository.search_graphs", return_value=[]), \
             patch("app.memory.repository.search_nodes", return_value=[]), \
             patch("app.memory.repository.search_memories", return_value=[]):
            context, sources, diagnostics = knowledge.build_knowledge_context_detailed(
                "needleterm", source_version_ids=[version_id], context_budget=2500
            )

        self.assertIn("needleterm raw evidence", context)
        self.assertIn("Membrane selectivity changes", context)
        self.assertEqual(diagnostics["retrieval_mode"], "hybrid")
        self.assertTrue(diagnostics["semantic_available"])
        self.assertEqual(diagnostics["candidate_counts"]["source_index"], 1)
        self.assertEqual(diagnostics["candidate_counts"]["legacy_chunks"], 1)
        self.assertEqual({item["source_version_id"] for item in sources}, {version_id})
        exact_raw = next(item for item in sources if item["type"] == "source_index_chunk")
        start = exact_raw["locator"]["char_start"]
        end = exact_raw["locator"]["char_end"]
        delivered_body = exact_raw["context_excerpt"].split("\n", 1)[1]
        self.assertEqual(source_text[start:end], delivered_body)
        exact_legacy = next(item for item in sources if item["type"] == "chunk")
        legacy_start = exact_legacy["locator"]["char_start"]
        legacy_end = exact_legacy["locator"]["char_end"]
        legacy_body = exact_legacy["context_excerpt"].split("\n", 1)[1]
        self.assertEqual(source_text[legacy_start:legacy_end], legacy_body)

    def test_english_boundaries_and_mixed_chinese_query_reach_real_index_context(self):
        question = "什么是 scope-alpha marker-419 与 心肌梗死？"
        self.assertEqual(
            knowledge.knowledge_query(question),
            "scope alpha marker 419 与 心肌梗死",
        )
        content = (
            "scope-alpha marker-419 是合成材料中的英文定位词。"
            "心肌梗死相关说明也保存在同一份原文中。"
        )
        stored = self._persist("mixed-language-source", content)
        version_id = stored["version"]["id"]
        indexed = source_index.ensure_source_index(version_id)
        self.assertEqual(indexed.get("status"), "ready")

        delivered = {}

        def mock_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            delivered["question"] = question
            delivered["context"] = context
            return "synthetic answer"

        with patch.object(knowledge, "ask_llm", side_effect=mock_model):
            result = knowledge.answer_question(
                question,
                use_database=True,
                web_fallback=False,
                source_version_ids=[version_id],
            )

        self.assertIn("scope-alpha marker-419", delivered["context"])
        self.assertIn("心肌梗死", delivered["context"])
        self.assertTrue(any(
            source.get("source_version_id") == version_id
            and (source.get("locator") or {}).get("locator_status") == "exact"
            for source in result["sources"]
        ))
        self.assertGreater(
            result["retrieval_diagnostics"]["candidate_counts"].get("source_index", 0), 0
        )

    def test_unverified_index_and_legacy_hits_do_not_claim_source_positions(self):
        body = "This historical excerpt is available but its current offset is unverified."
        stored = self._persist("stale source", body)
        version_id = stored["version"]["id"]
        source_id = stored["source"]["id"]

        def source_results(_query, **_kwargs):
            return {
                "items": [{
                    "id": "stale-index-chunk", "source_id": source_id,
                    "source_version_id": version_id, "generation_id": "old-generation",
                    "chunk_index": 0, "version_number": 1, "title": "stale source",
                    "source_name": "stale source", "text": body, "char_start": 500,
                    "char_end": 500 + len(body), "locator_status": "stale",
                }],
                "diagnostics": {"retrieval_mode": "lexical_only", "semantic_available": False},
            }

        def legacy_results(_query, **_kwargs):
            return {
                "items": [{
                    "id": "stale-legacy-chunk", "graph_id": "old-graph",
                    "source_id": source_id, "source_version_id": version_id,
                    "version_number": 1, "graph_title": "stale source", "title": "stale source",
                    "text": body, "snapshot_start": 700, "snapshot_end": 700 + len(body),
                    "char_start": 12, "char_end": 12 + len(body), "chunk_index": 0,
                    "locator_status": "stale",
                }],
                "diagnostics": {"retrieval_mode": "lexical_only", "semantic_available": False},
            }

        from app.memory.repos import chunk_repo

        with patch.object(source_index, "search_source_index_chunks_detailed", side_effect=source_results), \
             patch.object(chunk_repo, "search_content_chunks_detailed", side_effect=legacy_results), \
             patch("app.memory.repository.search_graphs", return_value=[]), \
             patch("app.memory.repository.search_nodes", return_value=[]), \
             patch("app.memory.repository.search_memories", return_value=[]):
            _context, sources, _diagnostics = knowledge.build_knowledge_context_detailed(
                "historical excerpt", source_version_ids=[version_id], context_budget=4000
            )

        stale_sources = [source for source in sources if source.get("locator", {}).get("locator_status") == "stale"]
        self.assertEqual(len(stale_sources), 2)
        for source in stale_sources:
            self.assertEqual(source.get("type"), "chunk")
            self.assertEqual(source["locator"].get("kind"), "content_chunk")
            self.assertNotIn("source_version_id", source)
            self.assertNotIn("source_id", source)
            self.assertNotIn("char_start", source["locator"])
            self.assertNotIn("char_end", source["locator"])

    def test_answer_diagnostics_keep_hybrid_mode_after_later_lexical_subquery(self):
        hybrid = {
            "retrieval_mode": "hybrid", "lexical_backend": "fts5_unicode61",
            "semantic_available": True, "query_space_id": "synthetic-space",
            "candidate_counts": {}, "scope_versions": 0, "indexed_versions": 0,
            "semantic_versions": 1,
            "legacy_diagnostics": {
                "retrieval_mode": "hybrid", "lexical_backend": "legacy-fts",
                "semantic_available": True, "query_space_id": "legacy-space",
                "degraded_reasons": [],
            },
            "legacy_coverage": {"scope_versions": 0, "indexed_versions": 0, "semantic_versions": 1},
            "legacy_candidate_counts": {},
        }
        lexical = {
            **hybrid,
            "retrieval_mode": "lexical_only",
            "semantic_available": False,
            "legacy_diagnostics": {
                "retrieval_mode": "lexical_only", "lexical_backend": "legacy-scan",
                "semantic_available": False, "query_space_id": None,
                "degraded_reasons": [],
            },
        }
        diagnostics = iter([hybrid, lexical, lexical])

        def synthetic_context(*_args, **_kwargs):
            return "", [], next(diagnostics)

        with patch.object(knowledge, "build_knowledge_context_detailed", side_effect=synthetic_context), \
             patch.object(knowledge, "ask_llm", return_value="synthetic answer"):
            result = knowledge.answer_question(
                "alpha? beta?", use_database=True, web_fallback=False, source_version_ids=[]
            )

        self.assertEqual(result["retrieval_diagnostics"]["retrieval_mode"], "hybrid")
        self.assertTrue(result["retrieval_diagnostics"]["semantic_available"])
        self.assertEqual(
            result["retrieval_diagnostics"]["legacy_diagnostics"]["retrieval_mode"],
            "hybrid",
        )

    def test_answer_deduplicates_exact_cross_query_slice_but_keeps_other_versions(self):
        body = "Same exact evidence text from the source."

        def source(source_type, item_id, version_id, header, start, locator_status="exact"):
            return {
                "type": source_type,
                "id": item_id,
                "source_id": f"source-{version_id}",
                "source_version_id": version_id,
                "context_excerpt": f"[{header}]\n{body}",
                "locator": {
                    "kind": "source_version_chunk",
                    "locator_status": locator_status,
                    "char_start": start,
                    "char_end": start + len(body),
                    "chunk_id": item_id,
                },
            }

        responses = [
            source("source_index_chunk", "raw-id", "version-one", "Raw title", 120),
            source("chunk", "legacy-id", "version-one", "Graph title", 120),
            source("source_index_chunk", "other-range-id", "version-one", "Same version, other range", 500),
            source("source_index_chunk", "other-version-id", "version-two", "Other version", 120),
            source("chunk", "unverified-id", "version-one", "Unverified historical item", 120, "stale"),
        ]
        diagnostics = {
            "retrieval_mode": "lexical_only", "lexical_backend": "synthetic",
            "semantic_available": False, "candidate_counts": {},
            "scope_versions": 0, "indexed_versions": 0, "semantic_versions": 0,
            "legacy_diagnostics": {
                "retrieval_mode": "lexical_only", "lexical_backend": "synthetic",
                "semantic_available": False, "degraded_reasons": [],
            },
            "legacy_coverage": {"scope_versions": 0, "indexed_versions": 0, "semantic_versions": 0},
            "legacy_candidate_counts": {},
        }
        calls = iter(responses)
        delivered = {}

        def synthetic_context(*_args, **_kwargs):
            return "", [next(calls)], diagnostics

        def synthetic_model(_question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            delivered["context"] = context
            return "synthetic answer"

        with patch.object(knowledge, "build_knowledge_context_detailed", side_effect=synthetic_context), \
             patch.object(knowledge, "ask_llm", side_effect=synthetic_model):
            result = knowledge.answer_question(
                "alpha? beta? gamma? delta?", use_database=True, web_fallback=False, source_version_ids=[]
            )

        self.assertEqual(
            [item["id"] for item in result["sources"]],
            ["raw-id", "other-range-id", "other-version-id", "unverified-id"],
        )
        self.assertEqual(delivered["context"].count(body), 4)

    def test_context_deduplicates_identical_nonexact_chunks_within_graph(self):
        from app.memory import repository

        graph_id = repository.create_graph(
            title="同图重复片段", graph_type="markdown",
            raw_content="监督学习使用带标签数据训练模型。",
        )
        duplicate_text = "监督学习使用带标签数据训练模型。"
        repository.save_content_chunks(graph_id, [
            {"chunk_index": 0, "text": duplicate_text},
            {"chunk_index": 1, "text": duplicate_text},
        ])

        context, sources = knowledge.build_knowledge_context("监督学习")
        matching = [
            source for source in sources
            if source.get("type") == "chunk"
            and source.get("graph_id") == graph_id
            and (source.get("context_excerpt") or "").partition("\n")[2] == duplicate_text
        ]

        self.assertIn(duplicate_text, context)
        self.assertEqual(len(matching), 1)

    def test_database_disabled_history_ignores_legacy_rows_and_is_stable(self):
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO ask_threads(thread_id, turns) VALUES (?, ?)",
                ("synthetic-disabled-thread", json.dumps([{"question": "legacy private", "answer": "old"}])),
            )
            conn.commit()
        finally:
            conn.close()

        observed_history = []

        def synthetic_answer(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            observed_history.append(conversation_context)
            return f"answer-{question}"

        with patch.object(knowledge, "ask_llm", side_effect=synthetic_answer):
            knowledge.answer_question(
                "first", use_database=False, web_fallback=False,
                thread_id="synthetic-disabled-thread",
            )
            self._persist("later-import", "new material added between disabled asks")
            knowledge.answer_question(
                "second", use_database=False, web_fallback=False,
                thread_id="synthetic-disabled-thread",
            )

        self.assertEqual(observed_history[0], "")
        self.assertNotIn("legacy private", observed_history[0])
        self.assertIn("第 1 轮问题：first", observed_history[1])
        self.assertNotIn("legacy private", observed_history[1])
        with self.assertRaises(ScopeError) as raised:
            knowledge.answer_question(
                "switch to library", use_database=True, web_fallback=False,
                thread_id="synthetic-disabled-thread",
            )
        self.assertEqual(raised.exception.code, "thread_scope_mismatch")

        self.assertTrue(knowledge.clear_ask_thread("synthetic-disabled-thread"))
        conn = get_connection()
        try:
            self.assertIsNone(conn.execute(
                "SELECT 1 FROM ask_thread_scopes WHERE thread_id = ?",
                ("synthetic-disabled-thread",),
            ).fetchone())
            self.assertIsNone(conn.execute(
                "SELECT 1 FROM ask_threads WHERE thread_id LIKE 'scoped:%'"
            ).fetchone())
        finally:
            conn.close()

    def test_same_thread_atomic_binding_allows_only_one_concurrent_scope(self):
        barrier = threading.Barrier(3)

        def bind(fingerprint):
            barrier.wait()
            try:
                return ("ok", bind_ask_thread_scope("synthetic-race-thread", fingerprint))
            except ScopeError as exc:
                return ("error", exc.code)

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [executor.submit(bind, "scope-a"), executor.submit(bind, "scope-b")]
            barrier.wait()
            results = [future.result(timeout=10) for future in futures]
        self.assertEqual(sum(result[0] == "ok" for result in results), 1)
        self.assertEqual(sum(result == ("error", "thread_scope_mismatch") for result in results), 1)

    def test_async_request_replay_reuses_first_frozen_scope_after_import(self):
        start_calls = []

        def fake_start(runner, *, title, timeout_seconds):
            start_calls.append((runner, title, timeout_seconds))
            return "synthetic-ask-job"

        payload = AskRequest(
            question="fixed request",
            use_database=True,
            web_search_enabled=False,
            request_id="synthetic-replay",
        )
        with patch.object(knowledge_router, "start_job", side_effect=fake_start), \
             patch.object(knowledge_router, "create_all_latest_scope", wraps=knowledge_router.create_all_latest_scope) as freeze:
            first = knowledge_router.ask_knowledge_async(payload)
            self._persist("import-after-first", "newly imported material")
            replay = knowledge_router.ask_knowledge_async(payload)
            self.assertEqual(freeze.call_count, 1)

            changed_question = payload.model_copy(update={"question": "different question"})
            with self.assertRaises(ApiError) as question_error:
                knowledge_router.ask_knowledge_async(changed_question)
            self.assertEqual(question_error.exception.status, 409)

            changed_scope = payload.model_copy(update={"source_scope_id": "different-token"})
            with self.assertRaises(ApiError) as token_error:
                knowledge_router.ask_knowledge_async(changed_scope)
            self.assertEqual(token_error.exception.status, 409)

        self.assertEqual(first["data"]["id"], replay["data"]["id"])
        self.assertEqual(first["data"]["id"], "synthetic-ask-job")
        self.assertEqual(len(start_calls), 1)

    def test_cancel_tombstone_wins_before_scope_freeze(self):
        knowledge_router._ask_requests.clear()
        knowledge_router._cancel_ask_request("synthetic-cancel-first")
        payload = AskRequest(
            question="must not start",
            request_id="synthetic-cancel-first",
        )
        with patch.object(knowledge_router, "create_all_latest_scope") as freeze:
            with self.assertRaises(ApiError) as raised:
                knowledge_router.ask_knowledge_async(payload)
        self.assertEqual(raised.exception.status, 409)
        freeze.assert_not_called()


if __name__ == "__main__":
    unittest.main()
