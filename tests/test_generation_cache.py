"""Isolated contracts for safe reuse of graph-generation intermediates."""

from __future__ import annotations

import hashlib
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
from pathlib import Path
from unittest.mock import patch

os.environ["PYTHON_DOTENV_DISABLED"] = "1"
for _key in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "OPENAI_COMPATIBLE_API_KEY",
    "TAVILY_API_KEY", "MODEL_VAULT_KEY", "HF_TOKEN",
):
    os.environ[_key] = ""
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"

from app.config import config
from app.memory.database import init_db
from app.memory.repos import generation_cache_repo, source_repo
from app.services import generation_cache
from app.services import graph_generation
from app.services import llm as llm_service
from app.services import longtext
from app.services.jobs import JobCancelled, JobTimeout, current_job, job_context


SOURCE = "先准备材料，再完成提取。"
PIPELINE_SHA = "a" * 64


class CacheTestModel:
    def __init__(self, options: dict | None = None):
        self.options = options if options is not None else {"temperature": 0.2, "max_tokens": 256}
        self.calls = 0

    def generation_cache_identity(self):
        return {
            "provider": "test-provider",
            "model": "deterministic-test-model",
            "endpoint": "https://cache-test.invalid/v1",
            "options": self.options,
        }


class KnownDeepSeekModel:
    __module__ = "langchain_deepseek.fake"

    def __init__(self, model_kwargs=None):
        self.model = "deepseek-test"
        self.base_url = "https://api.deepseek.com/v1"
        self.temperature = 0.2
        self.max_tokens = None
        self.model_kwargs = model_kwargs if model_kwargs is not None else {}


def _evidence(text: str, quote: str) -> list[dict]:
    start = text.index(quote)
    return [{"quote": quote, "start": start, "end": start + len(quote)}]


def _contract(text: str = SOURCE) -> dict:
    node_quote = "准备材料" if "准备材料" in text else text[: min(12, len(text))]
    point_quote = "先准备材料" if "先准备材料" in text else node_quote
    nodes = [{
        "id": "prepare",
        "label": "准备材料",
        "note": "先准备材料",
        "node_type": "method",
        "evidence": _evidence(text, node_quote),
        "related_nodes": [],
    }]
    return {
        "schema_version": "knowledge-contract/v1",
        "main_question": "提取前先做什么？",
        "key_points": [{
            "id": "kp-1",
            "kind": "method",
            "text": "先准备材料",
            "importance_reason": "这是原文明示的先行步骤",
            "evidence": _evidence(text, point_quote),
        }],
        "nodes": nodes,
        "relations": [],
        "sources": [],
        "quality_issues": [],
        "relation_generation": {"status": "completed"},
    }


def _single_result(text: str = SOURCE) -> dict:
    contract = _contract(text)
    return {
        "graph_mermaid": 'graph TD\n    A["准备材料"]',
        "graph_markdown": "# 提取流程\n先准备材料。",
        "node_payloads": json.dumps(contract["nodes"], ensure_ascii=False),
        "knowledge_contract": contract,
        "long_text_report": {"tier": "S", "quality_issues": 0},
        "long_text_tier": "S",
        "long_text_chunks": [],
        "chapter_payloads": [],
    }


def _relation_result() -> dict:
    return {
        "relations": [],
        "endpoint_nodes": [],
        "claims_extracted": 0,
        "claims_mapped": 0,
        "claims_skipped": 0,
        "quality_issues": [],
        "claim_audit": [],
    }


def _long_result(text: str = SOURCE, *, tier: str = "M", vector=None, space=None) -> dict:
    contract = _contract(text)
    chunk = {
        "chunk_index": 0,
        "text": text,
        "char_start": 0,
        "char_end": len(text),
        "embedding": list(vector or []),
    }
    if space is not None:
        chunk["embedding_space"] = dict(space)
    return {
        "graph_mermaid": 'graph TD\n    A["准备材料"]',
        "graph_markdown": "# 提取流程\n先准备材料。",
        "node_payloads": json.dumps(contract["nodes"], ensure_ascii=False),
        "knowledge_contract": contract,
        "long_text_report": {"tier": tier, "quality_issues": 0},
        "long_text_tier": tier,
        "long_text_chunks": [chunk] if tier == "M" else [],
        "chapter_payloads": [],
        "embedding_status": "unavailable" if not vector else "test-semantic",
        "embedding_space": dict(space) if space is not None else None,
    }


class GenerationCacheTest(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="generation-cache-test-")
        self.db_path = str(Path(self.temp_dir.name) / "isolated.db")
        self.old_database_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.socket_patch = patch.object(
            socket.socket,
            "connect",
            side_effect=AssertionError("unexpected network connection in cache tests"),
        )
        self.socket_patch.start()

    def tearDown(self):
        self.socket_patch.stop()
        config.DATABASE_PATH = self.old_database_path
        self.temp_dir.cleanup()

    @contextmanager
    def _single_generation(self, model: CacheTestModel, *, on_call=None):
        def generate(_content, _fmt, _llm, directives=""):
            model.calls += 1
            if on_call is not None:
                on_call()
            return _single_result()

        with ExitStack() as stack:
            stack.enter_context(patch.object(graph_generation, "_generation_pipeline_fingerprint", return_value=PIPELINE_SHA))
            stack.enter_context(patch.object(graph_generation, "_generate_single_shot", side_effect=generate))
            stack.enter_context(patch.object(graph_generation, "generate_source_first_relations", return_value=_relation_result()))
            yield

    def _generate(self, model: CacheTestModel, **overrides) -> dict:
        args = {
            "content": SOURCE,
            "output_format": "both",
            "supplementary_info": "",
            "selected_chapters": None,
            "learning_goal": "理解主线",
            "generation_depth": "standard",
            "llm": model,
        }
        args.update(overrides)
        return graph_generation.generate_graph_fields(**args)

    def _cache_key(self, model: CacheTestModel, **overrides) -> str:
        args = {
            "content": SOURCE,
            "source_id": None,
            "source_version_id": None,
            "supplementary_info": "",
            "output_format": "both",
            "selected_chapters": None,
            "learning_goal": "理解主线",
            "generation_depth": "standard",
            "model": model,
            "pipeline_fingerprint": PIPELINE_SHA,
            "database_path": self.db_path,
        }
        args.update(overrides)
        key, reason = generation_cache.build_cache_key(**args)
        self.assertIsNotNone(key, reason)
        return key

    def test_same_input_hits_without_regeneration_and_returns_deep_copies(self):
        model = CacheTestModel()
        with self._single_generation(model):
            first = self._generate(model)
            self.assertEqual(first["generation_cache"]["status"], "miss")
            self.assertTrue(first["generation_cache"]["stored"])
            first["knowledge_contract"]["nodes"][0]["label"] = "caller mutation"
            second = self._generate(model)

        self.assertEqual(model.calls, 1)
        self.assertEqual(second["generation_cache"]["status"], "hit")
        self.assertEqual(second["knowledge_contract"]["nodes"][0]["label"], "准备材料")
        evidence = second["knowledge_contract"]["key_points"][0]["evidence"][0]
        self.assertEqual(SOURCE[evidence["start"]:evidence["end"]], evidence["quote"])

    def test_key_binds_generation_inputs_and_inline_source_namespace(self):
        model = CacheTestModel()
        base = self._cache_key(model)
        changes = (
            {"supplementary_info": "new material"},
            {"learning_goal": "比较条件"},
            {"generation_depth": "detailed"},
            {"selected_chapters": [1]},
            {"output_format": "markdown"},
            {"content": SOURCE + "补充。"},
            {"source_id": "inline-source-2"},
        )
        for change in changes:
            with self.subTest(change=change):
                self.assertNotEqual(base, self._cache_key(model, **change))
        inline = generation_cache.verified_source_identity(SOURCE, "source-without-version")
        self.assertEqual(inline["kind"], "inline-source-snapshot")
        self.assertEqual(inline["namespace"], "inline-generation-content/v1")

    def test_model_fingerprint_keeps_token_budgets_and_never_auth_secrets(self):
        model = KnownDeepSeekModel({"max_tokens": 256, "max_completion_tokens": 128, "api_key": "never-store"})
        first = generation_cache.model_fingerprint(model)
        self.assertIsNotNone(first)
        self.assertEqual(first["options"]["model_kwargs"], {
            "max_tokens": 256,
            "max_completion_tokens": 128,
        })
        self.assertNotIn("never-store", json.dumps(first))
        model.model_kwargs["max_tokens"] = 512
        self.assertNotEqual(first, generation_cache.model_fingerprint(model))
        self.assertIsNone(generation_cache.model_fingerprint(KnownDeepSeekModel({"sampling_magic": 1})))

    def test_fixed_source_version_is_verified_from_captured_database(self):
        source = source_repo.get_or_create_source(
            canonical_key="test:generation-cache",
            title="isolated fixture",
            source_type="PDF",
        )
        raw_document = b"%PDF-1.7\nsynthetic original bytes differ from parsed text"
        original_content_sha = hashlib.sha256(raw_document).hexdigest()
        version = source_repo.create_version(
            source_id=source["id"],
            content_hash=original_content_sha,
            original_filename="synthetic.pdf",
            mime_type="application/pdf",
            original_size=len(raw_document),
            parsed_content=SOURCE,
            parse_status="ready",
        )
        identity = generation_cache.verified_source_identity(
            SOURCE, source["id"], version["id"], database_path=self.db_path,
        )
        self.assertEqual(identity["kind"], "source-version")
        self.assertEqual(identity["content_sha256"], hashlib.sha256(SOURCE.encode("utf-8")).hexdigest())
        self.assertEqual(identity["original_content_sha256"], original_content_sha)
        self.assertNotEqual(identity["content_sha256"], identity["original_content_sha256"])
        self.assertIsNone(generation_cache.verified_source_identity(
            SOURCE + "改动", source["id"], version["id"], database_path=self.db_path,
        ))
        self.assertIsNone(generation_cache.verified_source_identity(
            SOURCE, "another-source-id", version["id"], database_path=self.db_path,
        ))

        next_raw_document = b"%PDF-1.7\nsecond synthetic upload"
        next_version = source_repo.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(next_raw_document).hexdigest(),
            original_filename="synthetic-v2.pdf",
            mime_type="application/pdf",
            original_size=len(next_raw_document),
            parsed_content=SOURCE + " 新版本正文。",
            parse_status="ready",
        )
        self.assertIsNone(generation_cache.verified_source_identity(
            SOURCE, source["id"], next_version["id"], database_path=self.db_path,
        ))

        pending_version = source_repo.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(b"synthetic unparsed original").hexdigest(),
            original_filename="pending.pdf",
            mime_type="application/pdf",
            original_size=29,
            parsed_content=SOURCE,
            parse_status="received",
        )
        self.assertIsNone(generation_cache.verified_source_identity(
            SOURCE, source["id"], pending_version["id"], database_path=self.db_path,
        ))

        model = CacheTestModel()
        with self._single_generation(model):
            first = self._generate(
                model, source_id=source["id"], source_version_id=version["id"],
            )
            second = self._generate(
                model, source_id=source["id"], source_version_id=version["id"],
            )
        self.assertEqual(first["generation_cache"]["status"], "miss")
        self.assertTrue(first["generation_cache"]["stored"])
        self.assertEqual(second["generation_cache"]["status"], "hit")
        self.assertEqual(model.calls, 1)

    def test_unknown_model_bypasses_and_cache_io_uses_captured_database(self):
        with patch.object(graph_generation, "_generation_pipeline_fingerprint", return_value=PIPELINE_SHA), patch.object(
            graph_generation, "_generate_graph_fields_impl", return_value=_single_result(),
        ):
            result = graph_generation.generate_graph_fields(SOURCE, llm=object())
        self.assertEqual(result["generation_cache"]["reason"], "model_identity_unavailable")

        alternate_db = str(Path(self.temp_dir.name) / "switched.db")
        model = CacheTestModel()
        with self._single_generation(model, on_call=lambda: setattr(config, "DATABASE_PATH", alternate_db)):
            result = self._generate(model)
        key = self._cache_key(model, database_path=self.db_path)
        self.assertEqual(result["generation_cache"]["status"], "miss")
        self.assertIsNotNone(generation_cache_repo.get_entry(key, database_path=self.db_path))
        self.assertIsNone(generation_cache_repo.get_entry(key, database_path=alternate_db))

    def test_cache_read_write_errors_bypass_and_generation_failure_is_not_stored(self):
        model = CacheTestModel()
        with self._single_generation(model), patch.object(
            generation_cache_repo, "get_entry", side_effect=OSError("isolated read failure"),
        ):
            result = self._generate(model)
        self.assertEqual(result["generation_cache"], {"status": "bypass", "reason": "cache_read_failed"})

        model = CacheTestModel()
        with self._single_generation(model), patch.object(
            generation_cache_repo, "put_entry", side_effect=OSError("isolated write failure"),
        ):
            result = self._generate(model)
        self.assertEqual(result["generation_cache"]["reason"], "cache_write_failed")

        model = CacheTestModel()
        with (
            patch.object(graph_generation, "_generation_pipeline_fingerprint", return_value=PIPELINE_SHA),
            patch.object(graph_generation, "_generate_single_shot", return_value={"error": "stub failure"}),
        ):
            result = self._generate(model)
        self.assertEqual(result["generation_cache"]["reason"], "generation_failed")
        self.assertIsNone(generation_cache_repo.get_entry(self._cache_key(model), database_path=self.db_path))

    def test_tampered_evidence_is_rejected_after_recomputed_payload_sha(self):
        model = CacheTestModel()
        with self._single_generation(model):
            self._generate(model)
            key = self._cache_key(model)
            cached = generation_cache.decode_result(generation_cache_repo.get_entry(key, database_path=self.db_path))
            cached["knowledge_contract"]["key_points"][0]["evidence"] = [{
                "quote": "不存在的原文", "start": 0, "end": len("不存在的原文"),
            }]
            payload, digest = generation_cache.encode_result(cached)
            generation_cache_repo.put_entry(key, payload, digest, database_path=self.db_path)
            replaced = self._generate(model)
        self.assertTrue(replaced["generation_cache"]["replaced_invalid_entry"])
        self.assertEqual(model.calls, 2)
        final = generation_cache.decode_result(generation_cache_repo.get_entry(key, database_path=self.db_path))
        validated, reason = graph_generation._revalidate_cache_result(final, SOURCE, None)
        self.assertIsNotNone(validated, reason)

    def test_long_text_extract_is_cached_without_vectors_and_rebound_per_current_space(self):
        text = "first source sentence. second source sentence."
        model = CacheTestModel()
        generated = _long_result(
            text, tier="M", vector=[1.0, 1.0], space={"name": "space-old", "nonce": "old"},
        )
        map_result = {
            "mermaid": generated["graph_mermaid"],
            "markdown": generated["graph_markdown"],
            "node_payloads": json.loads(generated["node_payloads"]),
            "knowledge_contract": generated["knowledge_contract"],
            "chunks": generated["long_text_chunks"],
            "report": generated["long_text_report"],
            "embedding_status": "old-semantic",
            "embedding_space": {"name": "space-old", "nonce": "old"},
        }
        ready = {
            "vectors": [[9.0, 8.0]], "space": {"name": "space-new", "nonce": "new"},
            "semantic_available": True, "backend": "test-semantic",
        }
        unavailable = {"vectors": [], "space": None, "semantic_available": False, "backend": "unavailable"}
        with (
            patch.object(graph_generation, "_generation_pipeline_fingerprint", return_value=PIPELINE_SHA),
            patch.object(graph_generation, "classify_content", return_value="M"),
            patch.object(graph_generation, "map_reduce", return_value=map_result) as map_call,
            patch.object(graph_generation, "generate_source_first_relations", return_value=_relation_result()),
            patch.object(graph_generation, "embed_texts_detailed", side_effect=[ready, unavailable]),
        ):
            first = self._generate(model, content=text)
            key = self._cache_key(model, content=text)
            encoded = generation_cache.decode_result(generation_cache_repo.get_entry(key, database_path=self.db_path))
            self.assertNotIn("embedding", encoded["long_text_chunks"][0])
            second = self._generate(model, content=text)
            third = self._generate(model, content=text)

        self.assertEqual(first["generation_cache"]["status"], "miss")
        self.assertEqual(second["generation_cache"]["status"], "hit")
        self.assertEqual(second["long_text_chunks"][0]["embedding"], [9.0, 8.0])
        self.assertEqual(second["long_text_chunks"][0]["embedding_space"]["nonce"], "new")
        self.assertEqual(third["generation_cache"]["status"], "hit")
        self.assertEqual(third["generation_cache"]["embedding_status"], "unavailable")
        self.assertEqual(third["embedding_fallback"], "lexical")
        self.assertEqual(third["long_text_chunks"][0]["embedding"], [])
        self.assertNotIn("embedding_space", third["long_text_chunks"][0])
        map_call.assert_called_once()

    def test_unavailable_initial_embedding_still_caches_valid_text_extraction(self):
        text = "first source sentence. second source sentence."
        model = CacheTestModel()
        generated = _long_result(text, tier="M", vector=[], space=None)
        map_result = {
            "mermaid": generated["graph_mermaid"],
            "markdown": generated["graph_markdown"],
            "node_payloads": json.loads(generated["node_payloads"]),
            "knowledge_contract": generated["knowledge_contract"],
            "chunks": generated["long_text_chunks"],
            "report": generated["long_text_report"],
            "embedding_status": "unavailable",
            "embedding_space": None,
        }
        ready = {
            "vectors": [[3.0, 4.0]], "space": {"name": "later-space", "nonce": "later"},
            "semantic_available": True, "backend": "test-semantic",
        }
        with (
            patch.object(graph_generation, "_generation_pipeline_fingerprint", return_value=PIPELINE_SHA),
            patch.object(graph_generation, "classify_content", return_value="M"),
            patch.object(graph_generation, "map_reduce", return_value=map_result) as map_call,
            patch.object(graph_generation, "generate_source_first_relations", return_value=_relation_result()),
            patch.object(graph_generation, "embed_texts_detailed", return_value=ready),
        ):
            first = self._generate(model, content=text)
            second = self._generate(model, content=text)

        self.assertEqual(first["generation_cache"]["status"], "miss")
        self.assertTrue(first["generation_cache"]["stored"])
        self.assertEqual(second["generation_cache"]["status"], "hit")
        self.assertEqual(second["long_text_chunks"][0]["embedding"], [3.0, 4.0])
        map_call.assert_called_once()

    def test_m_and_l_chunks_must_match_complete_canonical_source_plans(self):
        text = "first source sentence. second source sentence."
        valid_m = _long_result(text, tier="M")
        valid, reason = graph_generation._revalidate_cache_result(valid_m, text, None, require_embeddings=False)
        self.assertIsNotNone(valid, reason)
        invalid_text = json.loads(json.dumps(valid_m))
        invalid_text["long_text_chunks"][0]["text"] = "invented chunk"
        invalid_offset = json.loads(json.dumps(valid_m))
        invalid_offset["long_text_chunks"][0]["char_start"] = 1
        for candidate in (invalid_text, invalid_offset):
            accepted, reason = graph_generation._revalidate_cache_result(
                candidate, text, None, require_embeddings=False,
            )
            self.assertIsNone(accepted)
            self.assertEqual(reason, "long_text_chunk_shape_invalid")

        chapter = {
            "title": "原文",
            "text": text,
            "char_start": 0,
            "char_end": len(text),
            "mermaid": 'graph TD\n    A["准备材料"]',
            "markdown": "# 提取流程\n先准备材料。",
            "report": {"tier": "M", "quality_issues": 0},
            "knowledge_contract": _contract(text),
            "chunks": [{
                "chunk_index": 0,
                "text": text,
                "char_start": 0,
                "char_end": len(text),
            }],
        }
        valid_l = _long_result(text, tier="L")
        valid_l["chapter_payloads"] = [chapter]
        accepted, reason = graph_generation._revalidate_cache_result(
            valid_l, text, None, require_embeddings=False,
        )
        self.assertIsNotNone(accepted, reason)
        chapter["chunks"] = [{"text": "spoofed", "char_start": 0, "char_end": len(text)}]
        accepted, reason = graph_generation._revalidate_cache_result(
            valid_l, text, None, require_embeddings=False,
        )
        self.assertIsNone(accepted)
        self.assertEqual(reason, "chapter_chunk_shape_invalid")

    def test_chunk_plan_rejects_missing_or_duplicate_chunks_and_requires_exact_source_offsets(self):
        text = "x" * (config.SINGLE_LLM_CHUNK_LIMIT + 100)
        canonical = longtext.chunk_content(text)
        self.assertGreater(len(canonical), 1)
        second = canonical[1]
        self.assertEqual(text[second["char_start"]:second["char_end"]], second["text"])
        self.assertTrue(graph_generation._chunk_spans_match(canonical, text))
        self.assertFalse(graph_generation._chunk_spans_match(canonical[:-1], text))
        self.assertFalse(graph_generation._chunk_spans_match([*canonical, canonical[0]], text))
        changed_order = list(reversed(canonical))
        self.assertFalse(graph_generation._chunk_spans_match(changed_order, text))

    def test_recomputed_digest_does_not_make_tampered_chunk_cacheable(self):
        text = "first source sentence. second source sentence."
        candidate = _long_result(text, tier="M")
        candidate["long_text_chunks"][0]["text"] = "invented chunk"
        payload, digest = generation_cache.encode_result(candidate)
        decoded = generation_cache.decode_result({
            "payload_json": payload,
            "payload_bytes": len(payload.encode("utf-8")),
            "payload_sha256": digest,
        })
        accepted, reason = graph_generation._revalidate_cache_result(
            decoded, text, None, require_embeddings=False,
        )
        self.assertIsNone(accepted)
        self.assertEqual(reason, "long_text_chunk_shape_invalid")

    def test_same_key_concurrent_requests_use_singleflight(self):
        model = CacheTestModel()
        started = threading.Event()
        release = threading.Event()

        def block_first_call():
            started.set()
            if not release.wait(5):
                raise AssertionError("generation stub timed out")

        with self._single_generation(model, on_call=block_first_call):
            with ThreadPoolExecutor(max_workers=2) as pool:
                first = pool.submit(self._generate, model)
                self.assertTrue(started.wait(5))
                second = pool.submit(self._generate, model)
                deadline = time.monotonic() + 5
                waiting = False
                while time.monotonic() < deadline:
                    with generation_cache._FLIGHT_GUARD:
                        entries = list(generation_cache._FLIGHT_LOCKS.values())
                        waiting = bool(entries and entries[0][1] >= 2)
                    if waiting:
                        break
                    time.sleep(0.01)
                self.assertTrue(waiting, "second request never joined the same cache flight")
                self.assertEqual(model.calls, 1)
                release.set()
                first_result = first.result(timeout=5)
                second_result = second.result(timeout=5)
        self.assertEqual(model.calls, 1)
        self.assertCountEqual(
            [first_result["generation_cache"]["status"], second_result["generation_cache"]["status"]],
            ["miss", "hit"],
        )

    def test_repository_enforces_count_ttl_and_entry_size_limits(self):
        with (
            patch.object(generation_cache_repo, "MAX_CACHE_ENTRIES", 2),
            patch.object(generation_cache_repo, "MAX_CACHE_BYTES", 30),
            patch.object(generation_cache_repo, "MAX_CACHE_ENTRY_BYTES", 50),
            patch.object(generation_cache_repo, "CACHE_TTL_SECONDS", 10),
        ):
            for key in ("one", "two", "three"):
                payload = key + "x" * 19
                generation_cache_repo.put_entry(key, payload, generation_cache.sha256_text(payload), database_path=self.db_path)
            from app.memory.database import get_connection
            conn = get_connection(self.db_path)
            try:
                count = conn.execute("SELECT COUNT(*) FROM generation_cache").fetchone()[0]
                self.assertLessEqual(count, 2)
                total = conn.execute("SELECT COALESCE(SUM(payload_bytes), 0) FROM generation_cache").fetchone()[0]
                self.assertLessEqual(total, 30)
                conn.execute("UPDATE generation_cache SET created_at = 0")
                conn.commit()
            finally:
                conn.close()
            self.assertIsNone(generation_cache_repo.get_entry("three", database_path=self.db_path))
            self.assertFalse(generation_cache_repo.put_entry(
                "oversize", "x" * 51, "0" * 64, database_path=self.db_path,
            ))

    def test_cache_hit_survives_process_restart_without_generation(self):
        model = CacheTestModel()
        with self._single_generation(model):
            first = self._generate(model)
        self.assertEqual(first["generation_cache"]["status"], "miss")
        env = os.environ.copy()
        env.update({
            "PYTHON_DOTENV_DISABLED": "1", "DEEPSEEK_API_KEY": "", "MOONSHOT_API_KEY": "",
            "OPENAI_COMPATIBLE_API_KEY": "", "TAVILY_API_KEY": "", "MODEL_VAULT_KEY": "",
            "HF_TOKEN": "", "HF_HUB_OFFLINE": "1", "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
            "TRANSFORMERS_OFFLINE": "1", "GENERATION_CACHE_TEST_DB": self.db_path,
        })
        script = "\n".join([
            "import os",
            "from app.config import config",
            "config.DATABASE_PATH = os.environ['GENERATION_CACHE_TEST_DB']",
            "from app.services import graph_generation",
            "from tests.test_generation_cache import CacheTestModel, SOURCE, PIPELINE_SHA, _relation_result",
            "graph_generation._generation_pipeline_fingerprint = lambda: PIPELINE_SHA",
            "def forbidden(*args, **kwargs): raise AssertionError('generation called after restart')",
            "graph_generation._generate_single_shot = forbidden",
            "graph_generation.generate_source_first_relations = lambda *args, **kwargs: _relation_result()",
            "result = graph_generation.generate_graph_fields(SOURCE, llm=CacheTestModel())",
            "assert result['generation_cache']['status'] == 'hit', result.get('generation_cache')",
            "print('restart-cache-hit')",
        ])
        completed = subprocess.run(
            [sys.executable, "-B", "-c", script],
            cwd=str(Path(__file__).resolve().parents[1]),
            env=env,
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        self.assertEqual(completed.returncode, 0, completed.stdout + completed.stderr)
        self.assertIn("restart-cache-hit", completed.stdout)

    def test_parallel_longtext_workers_receive_independent_job_contexts(self):
        job = {"status": "running", "cancel_requested": False, "commit_started": False}

        def capture_context(text, *, llm=None, multi_window):
            self.assertTrue(multi_window)
            return ([{"text": text, "job": current_job()}], [], "", [])

        with job_context(job), patch.object(longtext, "_extract_chunk_payload", side_effect=capture_context):
            results = longtext._parallel_extract_payloads(["chunk one", "chunk two"], llm=object())
        self.assertEqual(len(results), 2)
        self.assertIs(results[0][0][0]["job"], job)
        self.assertIs(results[1][0][0]["job"], job)

    def test_parallel_longtext_submission_window_is_bounded(self):
        started = threading.Event()
        release = threading.Event()
        start_lock = threading.Lock()
        started_count = 0

        class TrackingExecutor(ThreadPoolExecutor):
            instances = []

            def __init__(self, *args, **kwargs):
                super().__init__(*args, **kwargs)
                self.track_lock = threading.Lock()
                self.pending_count = 0
                self.peak_pending = 0
                self.submitted = 0
                type(self).instances.append(self)

            def submit(self, *args, **kwargs):
                with self.track_lock:
                    self.pending_count += 1
                    self.submitted += 1
                    self.peak_pending = max(self.peak_pending, self.pending_count)
                future = super().submit(*args, **kwargs)

                def completed(_future):
                    with self.track_lock:
                        self.pending_count -= 1

                future.add_done_callback(completed)
                return future

        def blocking_extract(text, *, llm=None, multi_window):
            nonlocal started_count
            self.assertTrue(multi_window)
            with start_lock:
                started_count += 1
                if started_count == 4:
                    started.set()
            if not release.wait(5):
                raise AssertionError("longtext fixture timed out")
            return ([{"text": text}], [], "", [])

        TrackingExecutor.instances.clear()
        with patch.object(longtext, "ThreadPoolExecutor", TrackingExecutor), patch.object(
            longtext, "_extract_chunk_payload", side_effect=blocking_extract,
        ):
            with ThreadPoolExecutor(max_workers=1) as caller:
                future = caller.submit(
                    longtext._parallel_extract_payloads,
                    [f"chunk {index}" for index in range(12)],
                    object(),
                )
                self.assertTrue(started.wait(5), "four bounded workers did not start")
                tracker = TrackingExecutor.instances[0]
                self.assertEqual(tracker.submitted, 4)
                self.assertLessEqual(tracker.peak_pending, 4)
                release.set()
                results = future.result(timeout=10)
        self.assertEqual(len(results), 12)
        self.assertEqual(TrackingExecutor.instances[0].submitted, 12)
        self.assertLessEqual(TrackingExecutor.instances[0].peak_pending, 4)

    def test_job_cancelled_while_waiting_for_llm_slot_does_not_invoke_model(self):
        job = {"status": "running", "cancel_requested": False, "commit_started": False}
        started = threading.Event()
        called = threading.Event()

        class StubLLM:
            def invoke(self, _messages):
                called.set()
                return type("Response", (), {"content": '{"ok": true}'})()

        def invoke_in_job():
            with job_context(job):
                started.set()
                return llm_service.invoke_structured("fixture", llm=StubLLM(), retries=1)

        with patch.object(llm_service, "_llm_semaphore", threading.Semaphore(0)):
            with ThreadPoolExecutor(max_workers=1) as caller:
                future = caller.submit(invoke_in_job)
                self.assertTrue(started.wait(5))
                time.sleep(0.15)
                job["status"] = "cancelled"
                with self.assertRaises(JobCancelled):
                    future.result(timeout=5)
        self.assertFalse(called.is_set(), "model invoked after cancellation while waiting for a slot")

    def test_cached_embedding_refresh_propagates_job_control_exceptions(self):
        cached = _long_result("first source sentence. second source sentence.", tier="M")
        for control_error in (JobCancelled(), JobTimeout()):
            with self.subTest(error=type(control_error).__name__), patch.object(
                graph_generation, "embed_texts_detailed", side_effect=control_error,
            ):
                with self.assertRaises(type(control_error)):
                    graph_generation._refresh_cached_embeddings(cached)

    def test_cancelled_book_stops_before_starting_the_next_chapter(self):
        job = {"status": "running", "cancel_requested": False, "commit_started": False}
        calls = []

        def cancel_after_first_chapter(*_args, **_kwargs):
            calls.append("started")
            job["cancel_requested"] = True
            return {}

        content = "# Chapter 1\nFirst chapter.\n# Chapter 2\nSecond chapter."
        with job_context(job), patch.object(longtext, "map_reduce", side_effect=cancel_after_first_chapter):
            with self.assertRaises(JobCancelled):
                longtext.prepare_book_payload(content, llm=object())
        self.assertEqual(calls, ["started"])


if __name__ == "__main__":
    unittest.main()
