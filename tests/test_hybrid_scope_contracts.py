"""Isolated behavioral contracts for hybrid source retrieval and ask scopes.

All application imports happen after dotenv is disabled and provider keys are
blanked. Each test receives a new SQLite database and uses synthetic sources;
the model and network boundaries are closed so this suite cannot call a real
provider.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import socket
import sys
import tempfile
import threading
import unittest
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import ModuleType
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-hybrid-scope-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
os.environ["EMBEDDING_PROVIDER"] = "ngram"
for _key in (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "LANGCHAIN_API_KEY",
):
    os.environ[_key] = ""

from fastapi.testclient import TestClient  # noqa: E402

from app.config import config  # noqa: E402
from app.memory import embeddings  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory import repository  # noqa: E402
from app.memory.repos import source_index_repo, source_scope_repo  # noqa: E402
from app.services import knowledge, source_index  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402
from app.web.server import app  # noqa: E402


_ORIGINAL_SOCKET_CONNECT = socket.socket.connect


def _deny_external_socket_connect(sock, address):
    # Windows' Proactor loop may emulate socketpair with a loopback TCP pair.
    # Permit only that local runtime plumbing; provider/network destinations fail closed.
    if isinstance(address, tuple) and address and address[0] in {"127.0.0.1", "::1", "localhost"}:
        return _ORIGINAL_SOCKET_CONNECT(sock, address)
    raise AssertionError("external network access is disabled in contract tests")


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


class _CapAwareTokenizer:
    is_fast = True

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if truncation is not False:
            raise AssertionError("candidate must disable tokenizer truncation")
        ids = [ord(char) + 1 for char in text]
        offsets = [(index, index + 1) for index in range(len(text))]
        if add_special_tokens:
            ids = [101, *ids, 102]
            offsets = [(0, 0), *offsets, (0, 0)]
        result = {"input_ids": ids}
        if return_offsets_mapping:
            result["offset_mapping"] = offsets
        return result


class InputFormatter:
    message_format = "structured"

    def parse_inputs(self, inputs):
        return "text", {"text": inputs}, {}

    def prepend_prompt_to_texts(self, texts, prompt):
        return [prompt + text for text in texts]


InputFormatter.__module__ = "sentence_transformers.base.modality"


class _CapAwareTransformer:
    def __init__(self, owner):
        self.owner = owner
        self.tokenizer = owner.tokenizer
        self.processor = owner.tokenizer
        self.modality_config = {"text": {"method": "forward"}}
        self.processing_kwargs = {}
        self.input_formatter = InputFormatter()

    @property
    def max_seq_length(self):
        return self.owner.max_seq_length


class _CapAwareFixture:
    def __init__(self):
        # Keep the 800-char fixture chunk in one window so the second batch tests late-chunk failure.
        self.max_seq_length = 1024
        self.tokenizer = _CapAwareTokenizer()
        self.default_prompt_name = None
        self.prompts = {}
        self.module = _CapAwareTransformer(self)

    def __getitem__(self, index):
        if index != 0:
            raise IndexError(index)
        return self.module


class _ConstantFixtureEncoder(_CapAwareFixture):
    def __init__(self):
        super().__init__()

    def encode(self, texts, normalize_embeddings=True):
        return [[1.0, 0.0] for _ in texts]


class _ChangingFixtureEncoder(_CapAwareFixture):
    def __init__(self):
        super().__init__()
        self.calls = 0

    def encode(self, texts, normalize_embeddings=True):
        self.calls += 1
        if self.calls > 1:
            return [[math.nan, 0.0] for _ in texts]
        return [[1.0, 0.0] for _ in texts]


class HybridScopeContractTests(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="knownexus-hybrid-scope-")
        self.addCleanup(self._temp.cleanup)
        previous_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_path)
        config.DATABASE_PATH = str(Path(self._temp.name) / "hybrid-scope.db")
        previous_embedding_provider = config.EMBEDDING_PROVIDER
        self.addCleanup(setattr, config, "EMBEDDING_PROVIDER", previous_embedding_provider)
        config.EMBEDDING_PROVIDER = "ngram"
        previous_embedding_model = config.EMBEDDING_MODEL
        self.addCleanup(setattr, config, "EMBEDDING_MODEL", previous_embedding_model)
        embeddings.reset_embedding_cache()
        self.addCleanup(embeddings.reset_embedding_cache)
        init_db()
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self._network_patches = [
            patch.object(socket.socket, "connect", new=_deny_external_socket_connect),
            patch.object(socket, "create_connection", side_effect=AssertionError("network disabled in contract tests")),
        ]
        for network_patch in self._network_patches:
            network_patch.start()
            self.addCleanup(network_patch.stop)

    @staticmethod
    def _persist(name: str, content: str, *, parse_status: str = "ready") -> dict:
        return persist_source(
            source_type="text",
            source_name=name,
            title=name,
            content=content,
            parse_status=parse_status,
        )

    def _post_scope(self) -> dict:
        response = self.client.post("/api/v1/ask/scopes", json={"mode": "all_latest"})
        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()["data"]
        self.assertEqual(payload["mode"], "all_latest")
        self.assertIsInstance(payload["id"], str)
        self.assertIsInstance(payload["fingerprint"], str)
        self.assertEqual(len(payload["fingerprint"]), 64)
        for field in ("source_count", "version_count", "parse_ready_count", "index_ready_count"):
            self.assertIsInstance(payload[field], int)
        return payload

    def _get_scope(self, scope_id: str) -> dict:
        response = self.client.get(f"/api/v1/ask/scopes/{scope_id}")
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]

    def _ask(self, question: str, **overrides):
        payload = {
            "question": question,
            "use_database": True,
            "web_search_enabled": False,
            **overrides,
        }
        return self.client.post("/api/v1/ask", json=payload)

    @staticmethod
    def _binding(thread_id: str) -> dict | None:
        conn = get_connection()
        try:
            row = conn.execute(
                "SELECT * FROM ask_thread_scopes WHERE thread_id = ?", (thread_id,)
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

    @staticmethod
    def _history(thread_key: str) -> dict | None:
        conn = get_connection()
        try:
            row = conn.execute(
                "SELECT thread_id, turns FROM ask_threads WHERE thread_id = ?", (thread_key,)
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

    @staticmethod
    def _derived_history_key(thread_id: str, binding: dict) -> str:
        fingerprint = binding.get("scope_fingerprint") or binding.get("fingerprint")
        if not fingerprint:
            raise AssertionError(f"ask thread binding did not expose its fingerprint: {binding.keys()}")
        digest = hashlib.sha256(f"{thread_id}\0{fingerprint}".encode("utf-8")).hexdigest()
        result = f"scoped:{digest}"
        if len(result) > 80:
            raise AssertionError("derived thread key exceeds the frozen 80-character limit")
        return result

    @staticmethod
    def _fixture_model_record(session_nonce: str, model_name: str = "fixture-model") -> dict:
        # Mirror a successful model load for read-only index status checks.
        record = {
            "model": _ConstantFixtureEncoder(),
            "provider": "sentence_transformers_local",
            "model_name": model_name,
            "verified_revision": None,
            "session_nonce": session_nonce,
        }
        embeddings._model_cache[embeddings._model_key()] = record
        return record

    @staticmethod
    def _fixture_space(identity: str) -> dict:
        fingerprint = hashlib.sha256(identity.encode("utf-8")).hexdigest()
        return {
            "id": fingerprint,
            "provider": "sentence_transformers_local",
            "model": "fixture-model",
            "verified_revision": None,
            "session_nonce": identity,
            "actual_dim": 2,
            "preprocess_fingerprint": "raw-text-v1;normalize-l2-v1",
            "normalized": True,
            "backend": "sentence_transformers_local",
            "identity_fingerprint": fingerprint,
        }

    def test_ngram_and_unknown_embeddings_are_lexical_only(self):
        semantic = embeddings.embed_texts_detailed(["合成语义文本"], semantic_only=True)
        self.assertFalse(semantic["semantic_available"])
        self.assertEqual(semantic["vectors"], [])
        self.assertIsNone(semantic["space"])
        self.assertEqual(semantic["backend"], "unavailable")

        fallback = embeddings.embed_texts_detailed(["合成词法文本"], semantic_only=False)
        self.assertFalse(fallback["semantic_available"])
        self.assertIsNone(fallback["space"])
        self.assertEqual(fallback["backend"], "ngram_fallback")
        self.assertTrue(fallback["vectors"])

    def test_embedding_space_identity_pins_actual_provider_model_revision_nonce_and_dimension(self):
        class FakeEncoder(_CapAwareFixture):
            def __init__(self, dimension):
                super().__init__()
                self.dimension = dimension

            def encode(self, texts, normalize_embeddings=True):
                return [[float(index + 1) for index in range(self.dimension)] for _ in texts]

        base = {
            "model": FakeEncoder(2),
            "provider": "sentence_transformers_local",
            "model_name": "fixture-model",
            "verified_revision": "rev-a",
            "session_nonce": "session-a",
        }

        def build_space(record):
            with patch.object(config, "EMBEDDING_PROVIDER", "auto"), patch.object(
                embeddings, "_load_model_record", return_value=(record, None)
            ):
                result = embeddings.embed_texts_detailed(["fixture text"], semantic_only=True)
            self.assertTrue(result["semantic_available"], result)
            self.assertIsNotNone(result["space"])
            return result["space"]

        base_space = build_space(base)
        self.assertEqual(base_space["provider"], "sentence_transformers_local")
        self.assertNotEqual(base_space["provider"], config.EMBEDDING_PROVIDER)
        self.assertEqual(base_space["actual_dim"], 2)
        self.assertTrue(base_space["normalized"])

        variants = (
            {**base, "verified_revision": "rev-b"},
            {**base, "session_nonce": "session-b"},
            {**base, "provider": "other-local-backend"},
            {**base, "model_name": "different-model"},
            {**base, "model": FakeEncoder(3)},
        )
        for variant in variants:
            with self.subTest(variant={key: value for key, value in variant.items() if key != "model"}):
                self.assertNotEqual(build_space(variant)["id"], base_space["id"])

    def test_non_finite_model_vectors_are_rejected_with_lexical_fallback(self):
        class NonFiniteEncoder(_CapAwareFixture):
            def __init__(self):
                super().__init__()

            def encode(self, texts, normalize_embeddings=True):
                return [[math.nan, math.inf] for _ in texts]

        record = {
            "model": NonFiniteEncoder(),
            "provider": "sentence_transformers_local",
            "model_name": "non-finite-fixture",
            "verified_revision": "rev-a",
            "session_nonce": "session-nan",
        }
        with patch.object(embeddings, "_load_model_record", return_value=(record, None)):
            semantic = embeddings.embed_texts_detailed(["fixture"], semantic_only=True)
            fallback = embeddings.embed_texts_detailed(["fixture"], semantic_only=False)
        self.assertFalse(semantic["semantic_available"])
        self.assertEqual(semantic["vectors"], [])
        self.assertIsNone(semantic["space"])
        self.assertIn("non-finite", semantic["error"])
        self.assertFalse(fallback["semantic_available"])
        self.assertEqual(fallback["backend"], "ngram_fallback")
        self.assertTrue(fallback["vectors"])
        self.assertIn("non-finite", fallback["error"])

    def test_failed_model_cache_is_thread_safe_ttl_bound_and_lru_bounded(self):
        config.EMBEDDING_PROVIDER = "local-fixture"
        config.EMBEDDING_MODEL = "ttl-model"
        calls = 0
        now = [100.0]
        module = ModuleType("sentence_transformers")

        def fail_to_load(*args, **kwargs):
            nonlocal calls
            calls += 1
            raise RuntimeError("offline synthetic model failure")

        module.SentenceTransformer = fail_to_load
        with patch.dict(sys.modules, {"sentence_transformers": module}), patch.object(
            embeddings.time, "monotonic", side_effect=lambda: now[0]
        ):
            first = embeddings._load_model_record()
            now[0] = 159.9
            second = embeddings._load_model_record()
            self.assertEqual(calls, 1, "cached failure must avoid repeated model construction")
            self.assertEqual(first, second)
            now[0] = 160.1
            embeddings._load_model_record()
            self.assertEqual(calls, 2, "expired failure TTL permits one new load attempt")

        embeddings.reset_embedding_cache()
        config.EMBEDDING_MODEL = "thread-model"
        calls = 0

        def slow_failure(*args, **kwargs):
            nonlocal calls
            calls += 1
            import time
            time.sleep(0.02)
            raise RuntimeError("thread-safe synthetic failure")

        module.SentenceTransformer = slow_failure
        with patch.dict(sys.modules, {"sentence_transformers": module}):
            with ThreadPoolExecutor(max_workers=8) as pool:
                results = list(pool.map(lambda _index: embeddings._load_model_record(), range(8)))
        self.assertEqual(calls, 1)
        self.assertTrue(all(result == results[0] for result in results))

        embeddings.reset_embedding_cache()
        config.EMBEDDING_MODEL = "lru-0"
        calls = 0
        with patch.dict(sys.modules, {"sentence_transformers": module}):
            for index in range(9):
                config.EMBEDDING_MODEL = f"lru-{index}"
                embeddings._load_model_record()
        self.assertEqual(calls, 9)
        self.assertLessEqual(len(embeddings._failed_model_cache), embeddings._FAILURE_CACHE_LIMIT)
        self.assertNotIn(("local-fixture", "lru-0"), embeddings._failed_model_cache)

    def test_single_cjk_character_uses_scoped_internal_substring_scan(self):
        target = self._persist("single-character-target", "急性心肌梗死属于本条合成资料。")
        outside = self._persist("single-character-outside", "心肌梗死也出现在范围外资料。")
        detail = source_index.search_source_index_chunks_detailed(
            "心", source_version_ids=[target["version"]["id"]]
        )
        self.assertEqual(detail["diagnostics"]["lexical_backend"], "python_scan_single_char")
        self.assertTrue(detail["items"])
        self.assertTrue(any("心" in item["text"] for item in detail["items"]))
        self.assertEqual(
            {item["source_version_id"] for item in detail["items"]},
            {target["version"]["id"]},
        )
        self.assertNotIn(outside["version"]["id"], {
            item["source_version_id"] for item in detail["items"]
        })

    def test_empty_explicit_scope_returns_without_loading_embedding_model(self):
        with patch(
            "app.services.source_index.embed_texts_detailed",
            side_effect=AssertionError("empty scope must not load or probe a model"),
        ):
            detail = source_index.search_source_index_chunks_detailed(
                "synthetic-query", source_version_ids=[]
            )
        self.assertEqual(detail["items"], [])
        self.assertEqual(detail["diagnostics"]["lexical_backend"], "empty_scope")
        self.assertFalse(detail["diagnostics"]["semantic_available"])

    def test_session_space_change_stays_lexical_until_nonforce_sidecar_rebuild(self):
        with patch.object(source_index, "ensure_source_vector_index", return_value={"started": False}):
            stored = self._persist(
                "vector-space-switch", "space-switch lexical marker keeps the source searchable."
            )
        version_id = stored["version"]["id"]
        config.EMBEDDING_PROVIDER = "local-fixture"
        config.EMBEDDING_MODEL = "same-configured-model"
        record_a = self._fixture_model_record("load-session-a", "same-configured-model")
        with patch.object(embeddings, "_load_model_record", return_value=(record_a, None)):
            built_a = source_index.ensure_source_vector_index(version_id, force=False)
            status_a = source_index.get_source_vector_status(version_id)
        self.assertTrue(built_a.get("activated"), built_a)
        self.assertEqual(status_a["semantic_status"], "ready")
        active_a = status_a["active_generation_id"]
        space_a = status_a["active_embedding_space_id"]
        self.assertTrue(active_a)
        self.assertTrue(space_a)

        # A model unload/reload can change the nonce despite an unchanged model
        # name. Queries must stay lexical until an explicit sidecar rebuild.
        embeddings.reset_embedding_cache()
        record_b = self._fixture_model_record("load-session-b", "same-configured-model")
        with patch.object(embeddings, "_load_model_record", return_value=(record_b, None)), patch.object(
            source_index, "ensure_source_vector_index",
            side_effect=AssertionError("search must not rebuild the whole library"),
        ):
            before_rebuild = source_index.search_source_index_chunks_detailed(
                "space-switch lexical marker", source_version_ids=[version_id]
            )
            expected_space_b = embeddings.embed_texts_detailed(
                ["space-switch lexical marker"], semantic_only=True
            )["space"]["id"]
        self.assertNotEqual(space_a, expected_space_b)
        changed_status = source_index.get_source_index_status(version_id)
        self.assertEqual(changed_status["semantic_status"], "needs_rebuild")
        self.assertFalse(changed_status["semantic_available"])
        self.assertEqual(before_rebuild["diagnostics"]["query_space_id"], expected_space_b)
        self.assertEqual(before_rebuild["diagnostics"]["semantic_versions"], 0)
        self.assertEqual(before_rebuild["diagnostics"]["retrieval_mode"], "lexical_only")
        self.assertTrue(before_rebuild["items"])
        self.assertEqual(
            source_index.get_source_vector_status(version_id)["active_generation_id"], active_a
        )

        with patch.object(embeddings, "_load_model_record", return_value=(record_b, None)):
            rebuilt_b = source_index.ensure_source_vector_index(version_id, force=False)
            status_b = source_index.get_source_vector_status(version_id)
        self.assertTrue(rebuilt_b.get("activated"), rebuilt_b)
        self.assertNotEqual(status_b["active_generation_id"], active_a)
        self.assertEqual(status_b["active_embedding_space_id"], expected_space_b)

        with patch.object(embeddings, "_load_model_record", return_value=(record_b, None)):
            after_rebuild = source_index.search_source_index_chunks_detailed(
                "space-switch lexical marker", source_version_ids=[version_id]
            )
        self.assertTrue(after_rebuild["diagnostics"]["semantic_available"])
        self.assertGreater(after_rebuild["diagnostics"]["candidate_counts"]["semantic"], 0)

    def test_failed_semantic_rebuild_keeps_old_sidecar_and_lexical_hits(self):
        content = "vector-failure-marker " * 300
        with patch.object(source_index, "ensure_source_vector_index", return_value={"started": False}):
            stored = self._persist("vector-failure-retains-old", content)
        version_id = stored["version"]["id"]
        config.EMBEDDING_PROVIDER = "local-fixture"
        config.EMBEDDING_MODEL = "stable-fixture-model"
        good_record = self._fixture_model_record("failure-test-session", "stable-fixture-model")
        with patch.object(embeddings, "_load_model_record", return_value=(good_record, None)):
            initial = source_index.ensure_source_vector_index(version_id, force=False)
        self.assertTrue(initial.get("activated"), initial)
        old_status = source_index.get_source_vector_status(version_id)
        old_active = old_status["active_generation_id"]
        old_space = old_status["active_embedding_space_id"]
        self.assertTrue(old_active)

        failing_record = {
            **good_record,
            "model": _ChangingFixtureEncoder(),
        }
        with patch("app.services.source_index.VECTOR_BATCH_SIZE", 1), patch.object(
            embeddings, "_load_model_record", return_value=(failing_record, None)
        ):
            failed = source_index.ensure_source_vector_index(version_id, force=True)
        self.assertIn("error", failed)
        after_failure = source_index.get_source_vector_status(version_id)
        self.assertEqual(after_failure["active_generation_id"], old_active)
        self.assertEqual(after_failure["active_embedding_space_id"], old_space)
        self.assertEqual(after_failure["semantic_status"], "failed")
        self.assertIsNone(after_failure["building_generation_id"])
        with patch.object(embeddings, "_load_model_record", return_value=(None, "offline lexical verification")):
            self.assertTrue(source_index.search_source_index_chunks(
                "vector-failure-marker", source_version_ids=[version_id]
            ))

        with patch.object(embeddings, "_load_model_record", return_value=(good_record, None)):
            old_semantic = source_index.search_source_index_chunks_detailed(
                "vector-failure-marker", source_version_ids=[version_id]
            )
        self.assertTrue(old_semantic["diagnostics"]["semantic_available"])
        self.assertGreater(old_semantic["diagnostics"]["candidate_counts"]["semantic"], 0)

    def test_incomplete_vector_finish_fails_and_clears_owned_building_pointer(self):
        with patch.object(source_index, "ensure_source_vector_index", return_value={"started": False}):
            stored = self._persist("incomplete-vector-generation", "one indexed lexical chunk.")
        version_id = stored["version"]["id"]
        manifest = source_index_repo.get_active_index_manifest(version_id)
        generation_id = uuid.uuid4().hex
        attempt = source_index_repo.begin_vector_generation(
            version_id,
            generation_id,
            manifest["lexical_generation_id"],
            manifest["current_content_sha256"],
            self._fixture_space("incomplete-finish"),
            force=False,
        )
        self.assertTrue(attempt.get("started"), attempt)
        self.assertFalse(source_index_repo.finish_vector_generation(
            version_id,
            generation_id,
            manifest["lexical_generation_id"],
            manifest["current_content_sha256"],
        ))

        status = source_index.get_source_vector_status(version_id)
        self.assertIsNone(status["building_generation_id"])
        self.assertEqual(status["semantic_status"], "failed")
        conn = get_connection()
        try:
            generation = conn.execute(
                "SELECT state, indexed_chunk_count, expected_chunk_count "
                "FROM source_index_vector_generations WHERE id = ?",
                (generation_id,),
            ).fetchone()
        finally:
            conn.close()
        self.assertEqual(generation["state"], "failed")
        self.assertEqual(generation["indexed_chunk_count"], 0)
        self.assertGreater(generation["expected_chunk_count"], 0)

    def test_late_vector_attempt_cannot_replace_newer_attempt_on_success_or_failure(self):
        config.EMBEDDING_PROVIDER = "local-fixture"
        config.EMBEDDING_MODEL = "concurrent-fixture-model"
        record = self._fixture_model_record("same-concurrent-space", "concurrent-fixture-model")

        for late_failure in (False, True):
            with self.subTest(late_failure=late_failure):
                with patch.object(source_index, "ensure_source_vector_index", return_value={"started": False}):
                    stored = self._persist(
                        f"vector-race-{late_failure}", f"concurrent race marker {late_failure}."
                    )
                version_id = stored["version"]["id"]
                first_at_finish = threading.Event()
                release_first = threading.Event()
                lock = threading.Lock()
                first_generation: list[str] = []
                original_finish = source_index_repo.finish_vector_generation

                def controlled_finish(source_version_id, generation_id, lexical_generation_id, content_sha256):
                    with lock:
                        is_first = not first_generation
                        if is_first:
                            first_generation.append(generation_id)
                    if is_first:
                        first_at_finish.set()
                        if not release_first.wait(timeout=15):
                            raise TimeoutError("fixture did not release the late vector attempt")
                        if late_failure:
                            raise RuntimeError("late vector finisher failed after being superseded")
                    return original_finish(
                        source_version_id, generation_id, lexical_generation_id, content_sha256
                    )

                with patch.object(embeddings, "_load_model_record", return_value=(record, None)), patch.object(
                    source_index_repo, "finish_vector_generation", side_effect=controlled_finish
                ):
                    with ThreadPoolExecutor(max_workers=2) as pool:
                        first_future = pool.submit(
                            source_index.ensure_source_vector_index, version_id, True
                        )
                        self.assertTrue(first_at_finish.wait(timeout=15), "first attempt never reached finish")
                        second_future = pool.submit(
                            source_index.ensure_source_vector_index, version_id, True
                        )
                        second_result = second_future.result(timeout=30)
                        release_first.set()
                        first_result = first_future.result(timeout=30)
                self.assertTrue(second_result.get("activated"), second_result)
                self.assertTrue(first_generation)
                final_status = source_index.get_source_vector_status(version_id)
                self.assertEqual(final_status["semantic_status"], "ready")
                self.assertIsNone(final_status["building_generation_id"])
                self.assertEqual(
                    final_status["active_generation_id"], second_result["active_generation_id"]
                )
                self.assertNotEqual(final_status["active_generation_id"], first_generation[0])
                if late_failure:
                    self.assertIn("error", first_result)
                else:
                    self.assertTrue(first_result.get("superseded"), first_result)

    def test_scope_preview_post_and_get_have_stable_snapshot_metadata(self):
        self._persist(
            "scope-alpha",
            "fixed scope contains scopealpha-marker-419.",
            parse_status="failed",
        )

        conn = get_connection()
        try:
            before = conn.execute("SELECT COUNT(*) FROM source_scopes").fetchone()[0]
        finally:
            conn.close()
        preview_response = self.client.get("/api/v1/ask/scopes/preview")
        self.assertEqual(preview_response.status_code, 200, preview_response.text)
        preview = preview_response.json()["data"]
        self.assertEqual(preview["mode"], "all_latest")
        self.assertEqual(preview["version_count"], 1)
        self.assertEqual(preview["parse_ready_count"], 0)
        self.assertEqual(preview["index_ready_count"], 0)
        self.assertNotIn("id", preview)
        self.assertNotIn("fingerprint", preview)
        self.assertNotIn("created_at", preview)
        self.assertTrue(all(isinstance(preview[key], int) for key in (
            "source_count", "parse_ready_count", "index_ready_count"
        )))
        conn = get_connection()
        try:
            after = conn.execute("SELECT COUNT(*) FROM source_scopes").fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(before, after, "preview must not persist a scope")

        created = self._post_scope()
        stored = self._get_scope(created["id"])
        for key in ("id", "mode", "fingerprint", "source_count", "version_count",
                    "parse_ready_count", "index_ready_count"):
            self.assertEqual(stored[key], created[key])
        self.assertEqual(created["version_count"], 1)
        reused = self._post_scope()
        self.assertEqual(reused["id"], created["id"])
        self.assertEqual(reused["fingerprint"], created["fingerprint"])
        self.assertTrue(reused["reused"])

    def test_scope_sql_predicates_preserve_frozen_members_and_default_latest(self):
        alpha = self._persist(
            "scope-sql-alpha", "scope-sql-alpha-marker-280.", parse_status="failed"
        )
        alpha_version_id = alpha["version"]["id"]
        scope = self._post_scope()
        beta = self._persist(
            "scope-sql-beta", "scope-sql-beta-marker-391.", parse_status="failed"
        )
        self.assertTrue(repository.archive_source(alpha["source"]["id"]))

        conn = get_connection()
        try:
            frozen_predicate, frozen_params = source_scope_repo.scope_sql(
                conn,
                source_scope_id=scope["id"],
                version_expr="v.id",
                source_expr="d.id",
            )
            frozen_ids = {
                row["id"]
                for row in conn.execute(
                    f"SELECT v.id FROM source_versions v JOIN source_documents d ON d.id = v.source_id WHERE {frozen_predicate}",
                    frozen_params,
                ).fetchall()
            }
            latest_predicate, latest_params = source_scope_repo.scope_sql(
                conn,
                version_expr="v.id",
                source_expr="d.id",
                default_latest=True,
            )
            latest_ids = {
                row["id"]
                for row in conn.execute(
                    f"SELECT v.id FROM source_versions v JOIN source_documents d ON d.id = v.source_id WHERE {latest_predicate}",
                    latest_params,
                ).fetchall()
            }
            empty_predicate, empty_params = source_scope_repo.scope_sql(
                conn,
                source_version_ids=[],
                version_expr="v.id",
                source_expr="d.id",
            )
            empty_ids = conn.execute(
                f"SELECT v.id FROM source_versions v JOIN source_documents d ON d.id = v.source_id WHERE {empty_predicate}",
                empty_params,
            ).fetchall()
        finally:
            conn.close()

        self.assertEqual(frozen_ids, {alpha_version_id})
        self.assertEqual(latest_ids, {beta["version"]["id"]})
        self.assertEqual(empty_predicate, "0")
        self.assertEqual(empty_ids, [])

    def test_new_thread_binding_is_stored_without_source_foreign_keys(self):
        thread_id = "ddl-scope-binding-contract"
        fingerprint = "a" * 64
        storage_key = source_scope_repo.bind_ask_thread_scope(thread_id, fingerprint)
        expected_digest = hashlib.sha256(f"{thread_id}\0{fingerprint}".encode("utf-8")).hexdigest()
        self.assertEqual(storage_key, f"scoped:{expected_digest}")
        self.assertLessEqual(len(storage_key), 80)

        conn = get_connection()
        try:
            binding = conn.execute(
                "SELECT thread_id, scope_fingerprint FROM ask_thread_scopes WHERE thread_id = ?",
                (thread_id,),
            ).fetchone()
            foreign_keys = conn.execute("PRAGMA foreign_key_list(ask_thread_scopes)").fetchall()
        finally:
            conn.close()
        self.assertIsNotNone(binding)
        self.assertEqual(binding["scope_fingerprint"], fingerprint)
        self.assertEqual(foreign_keys, [], "old logical history and explicit scopes must not be FK-blocked")

    def test_all_latest_scope_keeps_archived_members_and_excludes_later_imports(self):
        alpha = self._persist("scope-fixed-alpha", "scopealpha-marker-731 is fixed evidence.")
        alpha_version = alpha["version"]["id"]
        scope = self._post_scope()

        beta = self._persist("scope-later-beta", "scopelaterbeta-marker-842 is outside the snapshot.")
        self.assertTrue(repository.archive_source(alpha["source"]["id"]))
        stored_after_changes = self._get_scope(scope["id"])
        self.assertEqual(stored_after_changes["source_count"], scope["source_count"])
        self.assertEqual(stored_after_changes["version_count"], scope["version_count"])
        self.assertEqual(stored_after_changes["index_ready_count"], scope["index_ready_count"])

        model_contexts: list[tuple[str, str]] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_contexts.append((context, conversation_context))
            return "Synthetic answer; no real model call."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            alpha_response = self._ask(
                "scopealpha-marker-731",
                source_scope_id=scope["id"],
                thread_id="fixed-all-latest-scope",
            )
            beta_response = self._ask(
                "scopelaterbeta-marker-842",
                source_scope_id=scope["id"],
                thread_id="fixed-all-latest-scope",
            )

        self.assertEqual(alpha_response.status_code, 200, alpha_response.text)
        self.assertTrue(alpha_response.json()["data"]["has_sources"])
        self.assertEqual(alpha_response.json()["data"]["source_scope_id"], scope["id"])
        self.assertIn(alpha_version, {
            source.get("source_version_id")
            for source in alpha_response.json()["data"]["sources"]
        })
        self.assertEqual(beta_response.status_code, 200, beta_response.text)
        beta_source_versions = {
            source.get("source_version_id")
            for source in beta_response.json()["data"]["sources"]
        }
        self.assertTrue(beta_source_versions <= {alpha_version})
        self.assertNotIn(beta["version"]["id"], beta_source_versions)
        self.assertNotIn("scopelaterbeta-marker-842", model_contexts[1][0])
        self.assertEqual(beta["version"]["id"] not in {
            source.get("source_version_id") for source in alpha_response.json()["data"]["sources"]
        }, True)

    def test_missing_scope_is_frozen_before_ask_and_returns_its_identity(self):
        first = self._persist("implicit-scope-first", "implicit-scope-anchor-915 is initially visible.")
        imported_during_answer: list[dict] = []
        model_contexts: list[str] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_contexts.append(context)
            if not imported_during_answer:
                imported_during_answer.append(
                    self._persist("implicit-scope-late", "implicit-scope-late-marker-926 was imported later.")
                )
            return "Synthetic answer; no real model call."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            response = self._ask(
                "implicit-scope-anchor-915",
                thread_id="implicit-all-latest-freeze",
            )

        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()["data"]
        scope_id = payload["source_scope_id"]
        self.assertTrue(scope_id)
        self.assertIn("implicit-scope-anchor-915", model_contexts[0])
        self.assertNotIn("implicit-scope-late-marker-926", model_contexts[0])
        frozen = self._get_scope(scope_id)
        self.assertEqual(frozen["version_count"], 1)
        self.assertEqual(frozen["source_count"], 1)
        self.assertEqual(payload["sources"][0]["source_version_id"], first["version"]["id"])

    def test_same_thread_rejects_new_scope_before_model_context_can_leak(self):
        alpha = self._persist("thread-scope-alpha", "threadalpha-marker-118 identifies scope A only.")
        scope_a = self._post_scope()
        self._persist("thread-scope-beta", "threadbeta-marker-229 belongs only to scope B.")
        scope_b = self._post_scope()
        self.assertNotEqual(scope_a["fingerprint"], scope_b["fingerprint"])
        self.assertNotEqual(scope_a["id"], scope_b["id"])

        model_calls: list[tuple[str, str]] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_calls.append((context, conversation_context))
            return "A_SCOPE_SECRET_RESPONSE; synthetic, not a provider output."

        thread_id = "cross-scope-history-guard"
        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            first = self._ask(
                "threadalpha-marker-118",
                source_scope_id=scope_a["id"],
                thread_id=thread_id,
            )
            second = self._ask(
                "unmatched-query-zzq-771",
                source_scope_id=scope_b["id"],
                thread_id=thread_id,
            )

        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(first.json()["data"]["answer"], "A_SCOPE_SECRET_RESPONSE; synthetic, not a provider output.")
        self.assertGreaterEqual(second.status_code, 400, second.text)
        self.assertEqual(len(model_calls), 1, "scope mismatch must fail before the model receives prior turns")
        self.assertNotIn("A_SCOPE_SECRET_RESPONSE", "\n".join(context for _, context in model_calls))
        self.assertEqual(first.json()["data"]["sources"][0]["source_version_id"], alpha["version"]["id"])

    def test_explicit_version_ids_bind_thread_scope_and_reject_scope_changes(self):
        alpha = self._persist("explicit-version-alpha", "explicit-alpha-marker-331 evidence.")
        beta = self._persist("explicit-version-beta", "explicit-beta-marker-442 evidence.")
        alpha_id = alpha["version"]["id"]
        beta_id = beta["version"]["id"]
        calls: list[tuple[str, str]] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            calls.append((context, conversation_context))
            return "Synthetic answer."

        thread_id = "explicit-version-thread"
        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            first = self._ask(
                "explicit-alpha-marker-331",
                source_version_ids=[alpha_id],
                thread_id=thread_id,
            )
            repeat = self._ask(
                "explicit-alpha-marker-331",
                source_version_ids=[alpha_id],
                thread_id=thread_id,
            )
            changed = self._ask(
                "explicit-beta-marker-442",
                source_version_ids=[beta_id],
                thread_id=thread_id,
            )

        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(repeat.status_code, 200, repeat.text)
        self.assertGreaterEqual(changed.status_code, 400, changed.text)
        self.assertEqual(len(calls), 2)
        self.assertEqual(first.json()["data"]["source_version_ids"], [alpha_id])
        binding = self._binding(thread_id)
        self.assertIsNotNone(binding)
        self.assertTrue(binding.get("scope_fingerprint") or binding.get("fingerprint"))

    def test_legacy_unbound_history_is_ignored_and_preserved_on_first_scope_binding(self):
        stored = self._persist("legacy-thread-source", "legacy-thread-evidence-553 supports a scoped answer.")
        scope = self._post_scope()
        thread_id = "legacy-unbound-thread"
        original_turns = json.dumps(
            [{"question": "old unrelated question", "answer": "LEGACY_OLD_SCOPE_SECRET"}],
            ensure_ascii=False,
        )
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO ask_threads(thread_id, turns) VALUES (?, ?)",
                (thread_id, original_turns),
            )
            conn.commit()
        finally:
            conn.close()

        conversations: list[str] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            conversations.append(conversation_context)
            return "New scoped answer."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            response = self._ask(
                "legacy-thread-evidence-553",
                source_scope_id=scope["id"],
                thread_id=thread_id,
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(conversations, [""])
        self.assertNotIn("LEGACY_OLD_SCOPE_SECRET", conversations[0])
        old_logical_row = self._history(thread_id)
        self.assertIsNotNone(old_logical_row)
        self.assertEqual(old_logical_row["turns"], original_turns)
        binding = self._binding(thread_id)
        self.assertIsNotNone(binding)
        derived_key = self._derived_history_key(thread_id, binding)
        derived_row = self._history(derived_key)
        self.assertIsNotNone(derived_row)
        self.assertIn("New scoped answer.", derived_row["turns"])
        self.assertNotEqual(derived_key, thread_id)
        self.assertEqual(response.json()["data"]["sources"][0]["source_version_id"], stored["version"]["id"])

    def test_use_database_false_binds_separate_history_without_reading_legacy_turns(self):
        thread_id = "database-disabled-thread"
        original_turns = json.dumps(
            [{"question": "old kb question", "answer": "OLD_DATABASE_ANSWER_SECRET"}],
            ensure_ascii=False,
        )
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO ask_threads(thread_id, turns) VALUES (?, ?)",
                (thread_id, original_turns),
            )
            conn.commit()
        finally:
            conn.close()

        conversations: list[tuple[str, str]] = []
        answers = iter(("Database-disabled synthetic response one.", "Database-disabled synthetic response two."))

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            conversations.append((context, conversation_context))
            return next(answers)

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            first = self._ask(
                "offline-only question",
                use_database=False,
                thread_id=thread_id,
            )
            binding_before = self._binding(thread_id)
            self._persist("created-between-disabled-turns", "new-library-marker-997 must not enter disabled context.")
            second = self._ask(
                "continue the offline-only conversation",
                use_database=False,
                thread_id=thread_id,
            )

        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(second.status_code, 200, second.text)
        self.assertEqual(first.json()["data"]["sources"], [])
        self.assertEqual(second.json()["data"]["sources"], [])
        self.assertEqual(conversations[0], ("", ""))
        self.assertNotIn("OLD_DATABASE_ANSWER_SECRET", conversations[0][1])
        self.assertEqual(conversations[1][0], "")
        self.assertIn("Database-disabled synthetic response one.", conversations[1][1])
        self.assertEqual(self._history(thread_id)["turns"], original_turns)
        binding = self._binding(thread_id)
        self.assertIsNotNone(binding, "database-disabled mode uses its own scope fingerprint")
        self.assertEqual(binding, binding_before, "library changes must not widen the disabled-scope fingerprint")
        fingerprint = binding.get("scope_fingerprint") or binding.get("fingerprint")
        self.assertIsInstance(fingerprint, str)
        self.assertEqual(len(fingerprint), 64)
        derived_row = self._history(self._derived_history_key(thread_id, binding))
        self.assertIsNotNone(derived_row)
        self.assertIn("Database-disabled synthetic response one.", derived_row["turns"])
        self.assertIn("Database-disabled synthetic response two.", derived_row["turns"])

    def test_database_disabled_mode_rejects_a_thread_bound_to_knowledge_scope(self):
        self._persist("database-disabled-scope-source", "scope-bound-marker-664 is indexed.")
        scope = self._post_scope()
        thread_id = "database-disabled-scope-change"
        model_calls: list[str] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_calls.append(context)
            return "Should not be called after changing scope."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            first = self._ask(
                "scope-bound-marker-664",
                source_scope_id=scope["id"],
                thread_id=thread_id,
            )
            disabled = self._ask(
                "question without database",
                use_database=False,
                thread_id=thread_id,
            )

        self.assertEqual(first.status_code, 200, first.text)
        self.assertGreaterEqual(disabled.status_code, 400, disabled.text)
        self.assertEqual(len(model_calls), 1)

    def test_clear_thread_removes_logical_derived_history_and_binding(self):
        stored = self._persist("clear-thread-source", "clear-thread-marker-775 supports history cleanup.")
        scope = self._post_scope()
        thread_id = "clear-scoped-thread"
        with patch(
            "app.services.knowledge.ask_llm",
            return_value="Synthetic answer to be cleared.",
        ):
            response = self._ask(
                "clear-thread-marker-775",
                source_scope_id=scope["id"],
                thread_id=thread_id,
            )
        self.assertEqual(response.status_code, 200, response.text)
        binding = self._binding(thread_id)
        self.assertIsNotNone(binding)
        derived_key = self._derived_history_key(thread_id, binding)
        self.assertIsNotNone(self._history(derived_key))
        self.assertEqual(self._history(thread_id), None)

        cleared = self.client.delete(f"/api/v1/ask/thread/{thread_id}")
        self.assertEqual(cleared.status_code, 200, cleared.text)
        self.assertTrue(cleared.json()["data"]["cleared"])
        self.assertIsNone(self._history(thread_id))
        self.assertIsNone(self._history(derived_key))
        self.assertIsNone(self._binding(thread_id))
        self.assertEqual(response.json()["data"]["sources"][0]["source_version_id"], stored["version"]["id"])

    def test_ask_rejects_scope_id_and_explicit_versions_together(self):
        stored = self._persist("mutually-exclusive-source", "exclusive-scope-marker-886.")
        scope = self._post_scope()
        response = self._ask(
            "exclusive-scope-marker-886",
            source_scope_id=scope["id"],
            source_version_ids=[stored["version"]["id"]],
            thread_id="mutually-exclusive-scope-thread",
        )
        self.assertEqual(response.status_code, 400, response.text)

    def test_all_latest_scope_supports_300_members_and_reports_deleted_members(self):
        for index in range(300):
            self._persist(
                f"scope-capacity-{index:03d}",
                f"Synthetic parse-failed member {index:03d}.",
                parse_status="failed",
            )
        scope = self._post_scope()
        self.assertEqual(scope["source_count"], 300)
        self.assertEqual(scope["version_count"], 300)
        self.assertEqual(scope["parse_ready_count"], 0)
        self.assertEqual(scope["index_ready_count"], 0)

        conn = get_connection()
        try:
            member = conn.execute(
                "SELECT source_version_id FROM source_scope_members WHERE scope_id = ? ORDER BY source_version_id LIMIT 1",
                (scope["id"],),
            ).fetchone()
            self.assertIsNotNone(member)
            member_source_id = conn.execute(
                "SELECT source_id FROM source_scope_members WHERE scope_id = ? AND source_version_id = ?",
                (scope["id"], member["source_version_id"]),
            ).fetchone()["source_id"]
        finally:
            conn.close()
        self._persist(
            "scope-capacity-later",
            "A later source must not alter an already frozen 300-member scope.",
            parse_status="failed",
        )
        self.assertTrue(repository.archive_source(member_source_id))

        unchanged = self._get_scope(scope["id"])
        self.assertEqual(unchanged["version_count"], 300)
        self.assertEqual(unchanged["source_count"], 300)

        conn = get_connection()
        try:
            conn.execute(
                "DELETE FROM source_scope_members WHERE scope_id = ? AND source_version_id = ?",
                (scope["id"], member["source_version_id"]),
            )
            conn.commit()
        finally:
            conn.close()
        invalid = self.client.get(f"/api/v1/ask/scopes/{scope['id']}")
        self.assertEqual(invalid.status_code, 409, invalid.text)

    def test_more_than_200_member_scope_can_answer_from_late_ready_source(self):
        marker = "late-scope-answer-marker-429"
        self.assertEqual(config.EMBEDDING_PROVIDER, "ngram")
        target = self._persist("late-scope-target", f"Target evidence contains {marker}.")
        conn = get_connection()
        try:
            # The old source-list path orders by updated_at DESC before its
            # 200-row limit. Keep this ready target older than every filler.
            conn.execute(
                "UPDATE source_documents SET updated_at = ? WHERE id = ?",
                ("2000-01-01T00:00:00", target["source"]["id"]),
            )
            conn.commit()
        finally:
            conn.close()

        for index in range(300):
            self._persist(
                f"late-scope-filler-{index:04d}",
                f"Synthetic parse-failed filler {index:04d}.",
                parse_status="failed",
            )

        first_200_source_ids = {
            row["id"] for row in repository.list_sources(limit=200)
        }
        self.assertNotIn(target["source"]["id"], first_200_source_ids)

        scope = self._post_scope()
        self.assertGreater(scope["version_count"], 300)
        self.assertEqual(scope["parse_ready_count"], 1)
        self.assertEqual(scope["index_ready_count"], 1)

        model_contexts: list[str] = []
        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None):
            model_contexts.append(context)
            return "Synthetic answer grounded only in the provided context."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            response = self._ask(
                marker,
                source_scope_id=scope["id"],
                thread_id="late-member-answer-thread",
            )

        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()["data"]
        self.assertTrue(payload["has_sources"], payload)
        self.assertEqual(len(model_contexts), 1)
        self.assertIn(marker, model_contexts[0])
        citations = [
            source for source in payload["sources"]
            if source.get("source_version_id") == target["version"]["id"]
        ]
        self.assertTrue(citations, payload["sources"])
        exact = next(source for source in citations if marker in source.get("context_excerpt", ""))
        self.assertEqual(exact["locator"]["kind"], "source_version_chunk")
        self.assertIn(marker, exact["context_excerpt"])

    def test_async_idempotent_replay_keeps_original_implicit_scope_after_import(self):
        original = self._persist("async-scope-original", "async-scope-original-marker-508 is visible.")
        request_id = "async_scope_replay_20261001"
        thread_id = "async-scope-replay-thread"
        raw_payload = {
            "question": "async-scope-original-marker-508",
            "use_database": True,
            "web_search_enabled": False,
            "request_id": request_id,
            "thread_id": thread_id,
        }
        started_runners: list[tuple[object, str]] = []

        def synthetic_start_job(runner, title="", timeout_seconds=None):
            job_id = f"synthetic-async-job-{len(started_runners) + 1}"
            started_runners.append((runner, job_id))
            return job_id

        from app.web.routers import knowledge as ask_router

        def cleanup_request_entry():
            with ask_router._ask_request_lock:
                ask_router._ask_requests.pop(request_id, None)

        self.addCleanup(cleanup_request_entry)

        with patch("app.web.routers.knowledge.start_job", side_effect=synthetic_start_job):
            first = self.client.post("/api/v1/ask/async", json=raw_payload)
            self.assertEqual(first.status_code, 200, first.text)
            self.assertEqual(len(started_runners), 1)
            self._persist(
                "async-scope-later",
                "async-scope-later-marker-619 must be outside the first job.",
                parse_status="failed",
            )
            conn = get_connection()
            try:
                scope_count_before_replay = conn.execute("SELECT COUNT(*) FROM source_scopes").fetchone()[0]
            finally:
                conn.close()
            replay = self.client.post("/api/v1/ask/async", json=raw_payload)
            self.assertEqual(replay.status_code, 200, replay.text)
            self.assertEqual(replay.json()["data"]["id"], first.json()["data"]["id"])
            self.assertEqual(len(started_runners), 1, "an exact replay must not start another worker")
            conn = get_connection()
            try:
                scope_count_after_replay = conn.execute("SELECT COUNT(*) FROM source_scopes").fetchone()[0]
            finally:
                conn.close()
            self.assertEqual(scope_count_after_replay, scope_count_before_replay)

            changed_payload = {**raw_payload, "question": "different question with same request id"}
            changed = self.client.post("/api/v1/ask/async", json=changed_payload)
            self.assertEqual(changed.status_code, 409, changed.text)
            self.assertEqual(len(started_runners), 1)

        model_contexts: list[str] = []

        def synthetic_model(question, context, conversation_context="", check_active=None, *,
                            reasoning_effort=None, meta_out=None, on_token=None, on_reasoning=None):
            model_contexts.append(context)
            return "Synthetic async answer."

        with patch("app.services.knowledge.ask_llm", side_effect=synthetic_model):
            runner, _job_id = started_runners[0]
            result = runner(None)

        self.assertTrue(result["source_scope_id"])
        self.assertEqual(self._get_scope(result["source_scope_id"])["version_count"], 1)
        self.assertEqual(result["sources"][0]["source_version_id"], original["version"]["id"])
        self.assertIn("async-scope-original-marker-508", model_contexts[0])
        self.assertNotIn("async-scope-later-marker-619", model_contexts[0])


if __name__ == "__main__":
    unittest.main()
