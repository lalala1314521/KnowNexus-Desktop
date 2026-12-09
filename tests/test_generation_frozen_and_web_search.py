"""Regression tests for frozen-bundle generation identity, multi-tier web search, and Ask streaming safety."""

from __future__ import annotations

import base64
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

os.environ["PYTHON_DOTENV_DISABLED"] = "1"

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.services import generation_cache, generation_postprocess, graph_generation, jobs, knowledge
from app.services.llm import build_llm
from app.tools import web_search


class FrozenGenerationIdentityTest(unittest.TestCase):
    def test_source_sha256_falls_back_to_deterministic_bytecode_when_frozen(self):
        from app.services.concept_embeddings import ConceptVector

        def fn_a(x: int) -> int:
            return x + 1

        def fn_b(x: int) -> int:
            return x + 2

        with patch("inspect.getsource", side_effect=OSError("could not get source code")):
            digest_a1 = generation_postprocess._source_sha256(fn_a, ConceptVector, "v1")
            digest_a2 = generation_postprocess._source_sha256(fn_a, ConceptVector, "v1")
            digest_b = generation_postprocess._source_sha256(fn_b, ConceptVector, "v1")

        self.assertEqual(len(digest_a1), 64)
        self.assertEqual(digest_a1, digest_a2)
        self.assertNotEqual(digest_a1, digest_b)

    def test_all_postprocess_identities_and_pipeline_fingerprint_succeed_without_py_source(self):
        with patch.object(config, "EMBEDDING_PROVIDER", "ngram"), \
                patch.object(config, "SEMANTIC_ALIGN_ENABLED", False), \
                patch("app.services.model_profiles.model_available", return_value=False), \
                patch("inspect.getsource", side_effect=OSError("could not get source code")):
            align_id, _ = generation_postprocess._alignment_runtime()
            mem_id, _ = generation_postprocess._memory_runtime()
            link_id = generation_postprocess._auto_link_identity()
            quiz_id = generation_postprocess._quiz_identity()
            pipeline_fp = graph_generation._generation_pipeline_fingerprint()

        for identity in (align_id, mem_id, link_id, quiz_id):
            self.assertEqual(len(identity["code_sha256"]), 64)
        self.assertIsNotNone(pipeline_fp)
        self.assertEqual(len(pipeline_fp), 64)

    def test_uninspectable_builtin_still_fails_closed(self):
        with patch("inspect.getsource", side_effect=TypeError("built-in")):
            with self.assertRaises(generation_postprocess.PostprocessUnavailable):
                generation_postprocess._source_sha256(len)

    def test_model_fingerprint_supports_anthropic_and_default_openai_compatible(self):
        anthropic_llm = build_llm(
            "anthropic_compatible",
            "claude-sonnet-4-5",
            "sk-secret-anthropic-key",
            "https://api.anthropic.com/v1",
            reasoning_effort="medium",
        )
        openai_default_llm = build_llm(
            "openai_compatible",
            "gpt-4o",
            "sk-secret-openai-key",
            None,
        )
        fp_anth = generation_cache.model_fingerprint(anthropic_llm)
        fp_oai = generation_cache.model_fingerprint(openai_default_llm)

        self.assertIsNotNone(fp_anth)
        self.assertEqual(fp_anth["provider"], "anthropic_compatible")
        self.assertEqual(fp_anth["model"], "claude-sonnet-4-5")
        self.assertNotIn("sk-secret", str(fp_anth))

        self.assertIsNotNone(fp_oai)
        self.assertEqual(fp_oai["provider"], "openai_compatible")
        self.assertEqual(fp_oai["model"], "gpt-4o")
        self.assertNotIn("sk-secret", str(fp_oai))


class MultiTierWebSearchTest(unittest.TestCase):
    def test_bing_rss_fallback_works_without_tavily_key_and_unwraps_redirect(self):
        target_url = "https://docs.langchain.com/oss/python/langgraph/overview"
        encoded = "a1" + base64.urlsafe_b64encode(target_url.encode("utf-8")).decode("ascii").rstrip("=")
        rss_xml = f"""<?xml version="1.0" encoding="utf-8"?>
        <rss version="2.0"><channel>
          <item>
            <title>LangGraph &amp; Checkpointers</title>
            <link>https://www.bing.com/ck/a?u={encoded}</link>
            <description>&lt;b&gt;LangGraph&lt;/b&gt; supports stateful agents.</description>
          </item>
        </channel></rss>"""

        fake_resp = MagicMock()
        fake_resp.text = rss_xml
        fake_resp.raise_for_status = MagicMock()
        fake_client = MagicMock()
        fake_client.__enter__.return_value.get.return_value = fake_resp

        with patch.object(config, "TAVILY_API_KEY", ""), \
                patch("app.tools.web_search.is_internal_url", return_value=False), \
                patch("httpx.Client", return_value=fake_client):
            results = web_search.search_web("LangGraph checkpointers", max_results=3)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["title"], "LangGraph & Checkpointers")
        self.assertEqual(results[0]["url"], target_url)
        self.assertEqual(results[0]["content"], "LangGraph supports stateful agents.")
        self.assertEqual(results[0]["provider"], "bing_rss")

    def test_wikipedia_fallback_used_when_bing_fails(self):
        fake_wiki_resp = MagicMock()
        fake_wiki_resp.raise_for_status = MagicMock()
        fake_wiki_resp.json.return_value = {
            "query": {
                "search": [
                    {
                        "title": "LangGraph",
                        "snippet": "A <span class='searchmatch'>stateful</span> agent framework.",
                    }
                ]
            }
        }
        fake_client = MagicMock()
        fake_client.__enter__.return_value.get.return_value = fake_wiki_resp

        with patch.object(config, "TAVILY_API_KEY", ""), \
                patch("app.tools.web_search._search_bing_rss", side_effect=RuntimeError("bing blocked")), \
                patch("httpx.Client", return_value=fake_client):
            results = web_search.search_web("LangGraph", max_results=3)

        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["provider"], "wikipedia")
        self.assertIn("wikipedia.org/wiki/LangGraph", results[0]["url"])
        self.assertEqual(results[0]["content"], "A stateful agent framework.")

    def test_force_web_search_runs_even_with_high_kb_coverage_and_no_tavily_key(self):
        with tempfile.TemporaryDirectory(prefix="kn-web-ask-") as tmpdir:
            db_path = str(Path(tmpdir) / "test.db")
            old_db = config.DATABASE_PATH
            config.DATABASE_PATH = db_path
            try:
                init_db()
                from app.services import source_index
                from app.services.source_storage import persist_source

                long_body = "LangGraph Checkpointers 持久化状态快照与线程恢复说明。" * 40
                stored = persist_source(
                    source_type="TEXT",
                    source_name="checkpointers",
                    title="Checkpointers 文档",
                    content=long_body,
                    parse_status="ready",
                )
                source_index.ensure_source_index(stored["version"]["id"])
                web_part = "[联网 · LangGraph 官方文档](https://docs.langchain.com/langgraph)\n最新持久化说明"
                web_result = (
                    [web_part],
                    [{
                        "type": "web",
                        "title": "LangGraph 官方文档",
                        "url": "https://docs.langchain.com/langgraph",
                        "snippet": "最新持久化说明",
                        "context_excerpt": web_part,
                        "locator": {"kind": "web", "url": "https://docs.langchain.com/langgraph"},
                    }],
                )
                events: list[dict] = []
                with patch.object(config, "TAVILY_API_KEY", ""), \
                        patch.object(knowledge, "_web_retrieval", return_value=web_result) as mocked_web, \
                        patch.object(knowledge, "ask_llm", return_value="结合本地和联网的回答"):
                    res = knowledge.answer_question(
                        "LangGraph Checkpointers 最新进展是什么？",
                        use_database=True,
                        web_fallback=True,
                        force_web_search=True,
                        on_event=events.append,
                        thread_id="force-web-test",
                    )

                self.assertEqual(mocked_web.call_count, 1)
                self.assertGreaterEqual(res["coverage"], knowledge._KB_COVERAGE_THRESHOLD)
                self.assertTrue(res["web_fallback_used"])
                self.assertTrue(any(s.get("type") == "web" for s in res["sources"]))
                self.assertTrue(any(e.get("tool_name") == "web_search" and e.get("type") == "tool" for e in events))
            finally:
                config.DATABASE_PATH = old_db

    def test_failed_llm_surfaces_diagnosis_and_does_not_pollute_thread_history(self):
        with tempfile.TemporaryDirectory(prefix="kn-llm-err-") as tmpdir:
            db_path = str(Path(tmpdir) / "test.db")
            old_db = config.DATABASE_PATH
            config.DATABASE_PATH = db_path
            try:
                init_db()
                events: list[dict] = []

                class BrokenLLM:
                    def invoke(self, _messages):
                        raise RuntimeError("Error code: 401 - invalid api key sk-secret123456789")

                with patch("app.services.model_profiles.model_available", return_value=True), \
                        patch.object(knowledge, "get_llm", return_value=BrokenLLM()), \
                        patch.object(knowledge, "_active_model_descriptor", return_value=("openai_compatible", "gpt-4o")):
                    res = knowledge.answer_question(
                        "测试失败诊断",
                        use_database=False,
                        web_fallback=False,
                        on_event=events.append,
                        thread_id="err-no-pollute",
                    )

                self.assertIn("HTTP 401", res["answer"])
                self.assertNotIn("sk-secret123456789", res["answer"])
                self.assertEqual(res["turn_count"], 0)
                conn = get_connection(db_path)
                try:
                    row = conn.execute("SELECT turns FROM ask_threads WHERE thread_id = ?", ("err-no-pollute",)).fetchone()
                finally:
                    conn.close()
                self.assertIsNone(row)
                self.assertTrue(any("模型调用失败" in str(e.get("text") or "") for e in events))
            finally:
                config.DATABASE_PATH = old_db

    def test_update_job_fields_is_thread_safe_and_preserves_fields(self):
        job = jobs._new_memory_job(lambda _j: {}, title="ask", timeout_seconds=30.0)
        self.assertIn("partial_answer", job)
        self.assertIn("partial_reasoning", job)
        self.assertIn("context_usage", job)
        jobs.update_job_fields(job, partial_answer="hello", progress=88)
        self.assertEqual(job["partial_answer"], "hello")
        self.assertEqual(job["progress"], 88)


if __name__ == "__main__":
    unittest.main()
