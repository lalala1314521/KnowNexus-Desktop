"""Focused offline contracts for successful query and decoded vector caches."""

import hashlib
import json
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="source-vector-cache-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
for _key in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPEN_METEO_API_KEY",
):
    os.environ[_key] = ""

from app.config import config  # noqa: E402
from app.memory import embeddings  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.embeddings import encode_embedding  # noqa: E402
from app.memory.repos import source_index_repo  # noqa: E402
from app.services import source_index, source_vector_cache  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


def _space(session_nonce: str = "vector-cache-session") -> dict:
    values = {
        "provider": "sentence_transformers_local",
        "model": "fixture/vector-cache-model",
        "verified_revision": None,
        "session_nonce": session_nonce,
        "actual_dim": 3,
        "preprocess_fingerprint": "fixture-normalized-text-policy-v1",
        "normalized": True,
    }
    identity = hashlib.sha256(
        json.dumps(values, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return {
        "id": identity,
        **values,
        "backend": "sentence_transformers_local",
        "identity_fingerprint": identity,
    }


def _semantic_detail(texts, *, semantic_only=False, batch_size=128):
    vectors = []
    for text in texts:
        lowered = str(text).casefold()
        if "fixture-beta-vector" in lowered:
            vectors.append([0.0, 1.0, 0.0])
        elif "fixture-negative-vector" in lowered:
            vectors.append([-1.0, 0.0, 0.0])
        else:
            vectors.append([1.0, 0.0, 0.0])
    return {
        "vectors": vectors,
        "space": _space(),
        "semantic_available": True,
        "backend": "sentence_transformers_local",
        "error": None,
    }


class _FakeTokenizer:
    is_fast = True


class _FakeModel:
    def __init__(self):
        self.calls = []

    def get_sentence_embedding_dimension(self):
        return 2

    def encode(self, texts, normalize_embeddings=True):
        self.calls.append((tuple(texts), normalize_embeddings))
        return [[3.0, 4.0] for _ in texts]


def _fake_record(model: _FakeModel, nonce: str = "query-cache-session") -> dict:
    return {
        "model": model,
        "provider": "sentence_transformers_local",
        "model_name": "fixture/query-cache-model",
        "verified_revision": None,
        "session_nonce": nonce,
    }


class SourceVectorCacheTests(unittest.TestCase):
    def setUp(self):
        source_vector_cache.clear_source_vector_cache()
        embeddings.reset_embedding_cache()
        self.temp = tempfile.TemporaryDirectory(prefix="source-vector-cache-")
        self.addCleanup(self.temp.cleanup)
        self.original_database_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", self.original_database_path)
        config.DATABASE_PATH = str(Path(self.temp.name) / "primary.db")
        init_db()

    def tearDown(self):
        source_vector_cache.clear_source_vector_cache()
        embeddings.reset_embedding_cache()

    def _persist(self, name: str, content: str) -> dict:
        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail):
            return persist_source(
                source_type="text", source_name=name, title=name,
                content=content, parse_status="ready",
            )

    def test_query_cache_hit_and_exact_identity_policy_reset_and_failure_boundaries(self):
        model = _FakeModel()
        record = _fake_record(model)
        policy = {"policy_version": "fixture-v1", "normalize": "l2-v1", "max_seq_length": 16}
        with patch.object(embeddings, "_load_model_record", return_value=(record, None)), \
             patch.object(embeddings, "_resolve_encoder_context", return_value=(
                 _FakeTokenizer(), "", 16, policy,
             )), \
             patch.object(embeddings, "_plan_input_windows", side_effect=lambda text, *_args: (
                 1, 1, [{
                     "char_start": 0, "char_end": len(text), "encoded_token_count": 1,
                     "new_token_weight": 1, "overlap_from_previous_tokens": 0,
                     "token_start": 0, "token_end": 1,
                 }],
             )):
            first = embeddings.embed_texts_detailed([" exact query "], semantic_only=True, batch_size=1)
            first["vectors"][0][0] = -99.0
            first["space"]["id"] = "caller-mutation"
            second = embeddings.embed_texts_detailed([" exact query "], semantic_only=True, batch_size=1)
            self.assertEqual(len(model.calls), 1, "same exact query and space should hit")
            self.assertEqual(second["vectors"], [[0.6, 0.8]])
            self.assertNotEqual(second["space"]["id"], "caller-mutation")

            embeddings.embed_texts_detailed(["Exact query "], semantic_only=True, batch_size=1)
            self.assertEqual(len(model.calls), 2, "exact input changes must miss")

            changed_record = _fake_record(model, nonce="different-process-session")
            with patch.object(embeddings, "_load_model_record", return_value=(changed_record, None)):
                embeddings.embed_texts_detailed([" exact query "], semantic_only=True, batch_size=1)
            self.assertEqual(len(model.calls), 3, "session nonce changes must miss")

            changed_policy = {**policy, "max_seq_length": 17}
            with patch.object(embeddings, "_load_model_record", return_value=(record, None)), \
                 patch.object(embeddings, "_resolve_encoder_context", return_value=(
                     _FakeTokenizer(), "", 16, changed_policy,
                 )):
                embeddings.embed_texts_detailed([" exact query "], semantic_only=True, batch_size=1)
            self.assertEqual(len(model.calls), 4, "preprocessing policy changes must miss")

            embeddings.reset_embedding_cache()
            embeddings.embed_texts_detailed([" exact query "], semantic_only=True, batch_size=1)
            self.assertEqual(len(model.calls), 5, "explicit reset must clear query vectors")

            # The bound is enforced even when the same model/session remains active.
            for index in range(70):
                embeddings.embed_texts_detailed([f"distinct-query-{index}"], semantic_only=True, batch_size=1)
            self.assertLessEqual(len(embeddings._query_vector_cache), embeddings._QUERY_VECTOR_CACHE_LIMIT)
            before_long = len(model.calls)
            long_query = "x" * 4097
            embeddings.embed_texts_detailed([long_query], semantic_only=True, batch_size=1)
            embeddings.embed_texts_detailed([long_query], semantic_only=True, batch_size=1)
            self.assertEqual(len(model.calls), before_long + 2, "long inputs must bypass the cache")

            embeddings.reset_embedding_cache()
            failed_query = "encode failure is never cached"
            with patch.object(model, "encode", side_effect=RuntimeError("synthetic encode failure")) as failed_encode:
                failed_one = embeddings.embed_texts_detailed(
                    [failed_query], semantic_only=True, batch_size=1,
                )
                failed_two = embeddings.embed_texts_detailed(
                    [failed_query], semantic_only=True, batch_size=1,
                )
            self.assertEqual(failed_encode.call_count, 2)
            self.assertFalse(failed_one["semantic_available"])
            self.assertFalse(failed_two["semantic_available"])
            self.assertEqual(failed_one["vectors"], [])
            self.assertEqual(len(embeddings._query_vector_cache), 0)

            with patch.object(model, "encode", side_effect=RuntimeError("synthetic encode failure")):
                fallback = embeddings.embed_texts_detailed(
                    [failed_query], semantic_only=False, batch_size=1,
                )
            self.assertEqual(fallback["backend"], "ngram_fallback")
            self.assertFalse(fallback["semantic_available"])
            self.assertEqual(len(embeddings._query_vector_cache), 0)
            before_success = len(model.calls)
            semantic = embeddings.embed_texts_detailed(
                [failed_query], semantic_only=True, batch_size=1,
            )
            self.assertTrue(semantic["semantic_available"])
            self.assertEqual(len(model.calls), before_success + 1)
            self.assertEqual(len(embeddings._query_vector_cache), 1)

    def test_snapshot_parity_full_scope_ties_bad_vectors_and_identity_invalidation(self):
        if source_vector_cache._load_numpy() is None:
            self.skipTest("NumPy is optional; fallback behavior has its own test")

        long_source = self._persist("many-vector-rows", "x" * 86000)
        short_source = self._persist("second-vector-source", "fixture beta source text")
        long_version = long_source["version"]["id"]
        short_version = short_source["version"]["id"]
        long_count = int(source_index.get_source_vector_status(long_version)["indexed_chunk_count"])
        short_count = int(source_index.get_source_vector_status(short_version)["indexed_chunk_count"])
        self.assertGreater(long_count, source_index.MAX_HYBRID_CANDIDATES)

        active_vector_generation = source_index.get_source_vector_status(long_version)["active_generation_id"]
        conn = get_connection()
        try:
            chunk_rows = conn.execute(
                """SELECT chunk_id FROM source_index_vectors
                   WHERE vector_generation_id = ? ORDER BY ordinal LIMIT 4""",
                (active_vector_generation,),
            ).fetchall()
            self.assertEqual(len(chunk_rows), 4)
            blobs = [b"not-json", encode_embedding([1.0, 0.0]), b"[NaN,0,0]", encode_embedding([0.0, 0.0, 0.0])]
            for row, blob in zip(chunk_rows, blobs):
                conn.execute(
                    "UPDATE source_index_vectors SET vector_blob = ? WHERE vector_generation_id = ? AND chunk_id = ?",
                    (blob, active_vector_generation, row["chunk_id"]),
                )
            tail_row = conn.execute(
                """SELECT chunk_id FROM source_index_vectors
                   WHERE vector_generation_id = ? ORDER BY ordinal DESC LIMIT 1""",
                (active_vector_generation,),
            ).fetchone()
            self.assertIsNotNone(tail_row)
            long_tail_id = str(tail_row["chunk_id"])
            conn.execute(
                "UPDATE source_index_vectors SET vector_blob = ? WHERE vector_generation_id = ? AND chunk_id = ?",
                (encode_embedding([0.0, 1.0, 0.0]), active_vector_generation, long_tail_id),
            )
            conn.commit()
        finally:
            conn.close()

        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail):
            manifest_all = source_index_repo.get_active_vector_snapshot_manifest(
                None, source_index.CHUNK_SPEC, _space(),
            )
            self.assertIsNotNone(manifest_all)
            complete_row_count = long_count + short_count
            oversized_test_id = str(chunk_rows[1]["chunk_id"])
            conn = get_connection()
            try:
                conn.execute(
                    "UPDATE source_index_vectors SET vector_blob = ? WHERE vector_generation_id = ? AND chunk_id = ?",
                    (b"x" * 65536, active_vector_generation, oversized_test_id),
                )
                conn.commit()
            finally:
                conn.close()
            try:
                oversized_blob_result = source_index.search_source_index_chunks_detailed(
                    "fixture-beta-vector", limit=100,
                )
                self.assertEqual(
                    oversized_blob_result["diagnostics"]["candidate_counts"]["semantic_scanned"],
                    complete_row_count,
                )
                with source_vector_cache.source_vector_snapshot_lease(manifest_all["key"]) as oversized_snapshot:
                    self.assertIsNone(oversized_snapshot)
            finally:
                conn = get_connection()
                try:
                    conn.execute(
                        "UPDATE source_index_vectors SET vector_blob = ? WHERE vector_generation_id = ? AND chunk_id = ?",
                        (encode_embedding([1.0, 0.0, 0.0]), active_vector_generation, oversized_test_id),
                    )
                    conn.commit()
                finally:
                    conn.close()

            with patch.object(source_vector_cache, "MAX_SNAPSHOT_BYTES", 1024):
                low_budget = source_index.search_source_index_chunks_detailed(
                    "fixture-beta-vector", limit=100,
                )
            self.assertEqual(
                low_budget["diagnostics"]["candidate_counts"]["semantic_scanned"],
                complete_row_count,
            )
            self.assertEqual(low_budget["diagnostics"]["retrieval_mode"], "hybrid")
            with source_vector_cache.source_vector_snapshot_lease(manifest_all["key"]) as absent:
                self.assertIsNone(absent)

            all_scope = source_index.search_source_index_chunks_detailed(
                "fixture-beta-vector", limit=100,
            )
            best_cached_semantic = max(
                all_scope["items"], key=lambda item: item.get("semantic_score", float("-inf")),
            )
            self.assertEqual(best_cached_semantic["id"], long_tail_id)
            with source_vector_cache.source_vector_snapshot_lease(manifest_all["key"]) as snapshot_all:
                self.assertIsNotNone(snapshot_all)
                self.assertLessEqual(snapshot_all.estimated_bytes, source_vector_cache.MAX_SNAPSHOT_BYTES)
                snapshot_all = None
            self.assertEqual(all_scope["diagnostics"]["candidate_counts"]["semantic_scanned"], long_count + short_count)
            self.assertEqual(all_scope["diagnostics"]["candidate_counts"]["semantic"], source_index.MAX_HYBRID_CANDIDATES)

            # A repeated identical scope must reuse the decoded matrix and still
            # read only the actual top candidates from SQLite.
            with patch.object(
                source_index_repo, "iter_active_vector_snapshot_rows",
                side_effect=AssertionError("an unchanged scope should reuse its snapshot"),
            ):
                cached_repeat = source_index.search_source_index_chunks_detailed("fixture-beta-vector", limit=100)
            self.assertEqual(
                [item["id"] for item in all_scope["items"]],
                [item["id"] for item in cached_repeat["items"]],
            )

            # The original streaming scorer remains the comparison oracle.
            with patch.object(source_index, "_snapshot_semantic_candidates", return_value=None):
                scalar_all = source_index.search_source_index_chunks_detailed("fixture-beta-vector", limit=100)
            self.assertEqual(
                [item["id"] for item in all_scope["items"]],
                [item["id"] for item in scalar_all["items"]],
            )
            best_scalar_semantic = max(
                scalar_all["items"], key=lambda item: item.get("semantic_score", float("-inf")),
            )
            self.assertEqual(best_scalar_semantic["id"], long_tail_id)
            self.assertEqual(
                scalar_all["diagnostics"]["candidate_counts"]["semantic_scanned"], long_count + short_count,
            )

            scoped = source_index.search_source_index_chunks_detailed(
                "cache semantic probe", source_version_ids=[long_version], limit=100,
            )
            scoped_manifest = source_index_repo.get_active_vector_snapshot_manifest(
                [long_version], source_index.CHUNK_SPEC, _space(),
            )
            self.assertNotEqual(manifest_all["key"], scoped_manifest["key"])
            self.assertEqual(scoped["diagnostics"]["candidate_counts"]["semantic_scanned"], long_count)
            self.assertTrue(all(item["source_version_id"] == long_version for item in scoped["items"]))

            old_generation_key = scoped_manifest["key"]
            rebuilt = source_index.ensure_source_vector_index(long_version, force=True)
            self.assertTrue(rebuilt.get("activated"), rebuilt)
            new_generation_manifest = source_index_repo.get_active_vector_snapshot_manifest(
                [long_version], source_index.CHUNK_SPEC, _space(),
            )
            self.assertNotEqual(old_generation_key, new_generation_manifest["key"])
            source_index.search_source_index_chunks_detailed(
                "cache semantic probe", source_version_ids=[long_version], limit=100,
            )
            with source_vector_cache.source_vector_snapshot_lease(new_generation_manifest["key"]) as rebuilt_snapshot:
                self.assertIsNotNone(rebuilt_snapshot)
                self.assertEqual(rebuilt_snapshot.key, new_generation_manifest["key"])
                rebuilt_snapshot = None

            # A new latest-version set and a different SQLite file are separate keys.
            self._persist("third-latest-source", "another active vector source")
            latest_manifest = source_index_repo.get_active_vector_snapshot_manifest(
                None, source_index.CHUNK_SPEC, _space(),
            )
            self.assertNotEqual(manifest_all["key"], latest_manifest["key"])

            prior_database_key = latest_manifest["key"]
            alternate_path = Path(self.temp.name) / "alternate.db"
            config.DATABASE_PATH = str(alternate_path)
            init_db()
            self._persist("alternate-db-source", "isolated database vector source")
            alternate_manifest = source_index_repo.get_active_vector_snapshot_manifest(
                None, source_index.CHUNK_SPEC, _space(),
            )
            self.assertNotEqual(prior_database_key, alternate_manifest["key"])
            self.assertNotEqual(latest_manifest["database"], alternate_manifest["database"])

            alternate_snapshot_key = source_vector_cache.build_source_vector_snapshot(
                alternate_manifest,
                source_index_repo.iter_active_vector_snapshot_rows(
                    None, source_index.CHUNK_SPEC, _space()["id"],
                    batch_size=source_vector_cache.snapshot_build_limits(3)[0],
                    max_vector_blob_bytes=source_vector_cache.snapshot_build_limits(3)[1],
                ),
            )
            self.assertEqual(alternate_snapshot_key, alternate_manifest["key"])
            replacement_started = threading.Event()
            replacement_finished = threading.Event()
            replacement_errors = []
            replacement_manifest = {
                "key": "lease-replacement-fixture",
                "row_count": 1,
                "dimension": 3,
                "versions": [("source-fixture", "version-fixture")],
            }
            replacement_rows = [[{
                "id": "chunk-fixture",
                "source_version_id": "version-fixture",
                "chunk_index": 0,
                "vector_blob": encode_embedding([1.0, 0.0, 0.0]),
            }]]

            def replace_snapshot():
                replacement_started.set()
                try:
                    source_vector_cache.build_source_vector_snapshot(
                        replacement_manifest, replacement_rows,
                    )
                except BaseException as exc:
                    replacement_errors.append(exc)
                finally:
                    replacement_finished.set()

            with source_vector_cache.source_vector_snapshot_lease(alternate_manifest["key"]) as leased:
                self.assertIsNotNone(leased)
                self.assertEqual(leased.key, alternate_manifest["key"])
                replacement_thread = threading.Thread(target=replace_snapshot)
                replacement_thread.start()
                self.assertTrue(replacement_started.wait(1.0))
                self.assertFalse(replacement_finished.wait(0.05))
                leased = None
            self.assertTrue(replacement_finished.wait(2.0))
            replacement_thread.join(timeout=2.0)
            self.assertFalse(replacement_thread.is_alive())
            self.assertEqual(replacement_errors, [])
            with source_vector_cache.source_vector_snapshot_lease("lease-replacement-fixture") as replacement_snapshot:
                self.assertIsNotNone(replacement_snapshot)
                self.assertEqual(replacement_snapshot.key, "lease-replacement-fixture")
                replacement_snapshot = None
            source_vector_cache.clear_source_vector_cache()

        self.assertLess(
            source_vector_cache._estimate_snapshot_bytes(50000, 384, ["fixture-version"]),
            source_vector_cache.MAX_SNAPSHOT_BYTES,
        )
        self.assertGreater(
            source_vector_cache._estimate_snapshot_bytes(100000, 384, ["fixture-version"]),
            source_vector_cache.MAX_SNAPSHOT_BYTES,
        )

    def test_numpy_unavailable_uses_correct_full_streaming_fallback(self):
        stored = self._persist("numpy-fallback-source", "fixture fallback source marker")
        version_id = stored["version"]["id"]
        expected_count = int(source_index.get_source_vector_status(version_id)["indexed_chunk_count"])
        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail), \
             patch.object(source_vector_cache, "_load_numpy", return_value=None):
            result = source_index.search_source_index_chunks_detailed(
                "fallback query", source_version_ids=[version_id], limit=10,
            )
        self.assertTrue(result["items"])
        self.assertEqual(result["diagnostics"]["retrieval_mode"], "hybrid")
        self.assertEqual(result["diagnostics"]["candidate_counts"]["semantic_scanned"], expected_count)
        self.assertTrue(all(item["source_version_id"] == version_id for item in result["items"]))


if __name__ == "__main__":
    unittest.main()
