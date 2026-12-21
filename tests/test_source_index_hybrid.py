"""Offline contract tests for source-index semantic sidecars and diagnostics."""

import hashlib
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-source-hybrid-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
for _key in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPEN_METEO_API_KEY",
):
    os.environ[_key] = ""

from app.config import config  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.embeddings import encode_embedding  # noqa: E402
from app.memory.repos import source_index_repo  # noqa: E402
from app.services import source_index  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


def _space() -> dict:
    fields = {
        "provider": "fixture_local_model",
        "model": "fixture/two-dimensional",
        "verified_revision": "unit-revision-1",
        "session_nonce": None,
        "actual_dim": 2,
        "preprocess_fingerprint": "fixture-raw-normalized-v1",
        "normalized": True,
    }
    fingerprint = hashlib.sha256(
        json.dumps(fields, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return {"id": fingerprint, "identity_fingerprint": fingerprint, **fields}


def _semantic_detail(texts, *, semantic_only=False, batch_size=128):
    return {
        "vectors": [[1.0, 0.0] for _ in texts],
        "space": _space(),
        "semantic_available": True,
        "backend": "fixture_local_model",
        "error": None,
    }


def _unavailable_detail(texts, *, semantic_only=False, batch_size=128):
    return {
        "vectors": [] if semantic_only else [[1.0, 0.0] for _ in texts],
        "space": None,
        "semantic_available": False,
        "backend": "unavailable" if semantic_only else "ngram_fallback",
        "error": "fixture model unavailable",
    }


class SourceIndexHybridTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="knownexus-source-hybrid-")
        self.addCleanup(self.temp.cleanup)
        original_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", original_path)
        config.DATABASE_PATH = str(Path(self.temp.name) / "isolated.db")
        init_db()
        # _semantic_detail replaces the encoder, including its loaded-space cache.
        self.enterContext(patch.object(
            source_index, "embedding_space_status",
            side_effect=lambda space_id, *_: "ready" if space_id == _space()["id"] else "needs_rebuild",
        ))

    def _persist(self, name: str, content: str, detail=_unavailable_detail):
        with patch.object(source_index, "embed_texts_detailed", side_effect=detail):
            return persist_source(
                source_type="text", source_name=name, title=name,
                content=content, parse_status="ready",
            )

    def test_matching_space_sidecar_produces_hybrid_hits_and_truthful_coverage(self):
        stored = self._persist(
            "hybrid-source", "hybrid-query-proof appears in this source index. ",
            detail=_semantic_detail,
        )
        version_id = stored["version"]["id"]
        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail):
            detail = source_index.search_source_index_chunks_detailed(
                "hybrid-query-proof", source_version_ids=[version_id], limit=10,
            )

        self.assertTrue(detail["items"])
        self.assertEqual(detail["diagnostics"]["retrieval_mode"], "hybrid")
        self.assertTrue(detail["diagnostics"]["semantic_available"])
        self.assertEqual(detail["diagnostics"]["scope_versions"], 1)
        self.assertEqual(detail["diagnostics"]["indexed_versions"], 1)
        self.assertEqual(detail["diagnostics"]["semantic_versions"], 1)
        self.assertTrue(any(item.get("semantic_rank") for item in detail["items"]))
        self.assertTrue(all(item["source_version_id"] == version_id for item in detail["items"]))
        status = source_index.get_source_index_status(version_id)
        self.assertEqual(status["semantic_status"], "ready")

    def test_vector_attempt_ownership_and_incomplete_activation_preserve_old_active(self):
        stored = self._persist(
            "vector-race-source", "vector race has one lexical chunk for ownership checks.",
            detail=_semantic_detail,
        )
        version_id = stored["version"]["id"]
        status = source_index.get_source_vector_status(version_id)
        old_active = status["active_generation_id"]
        manifest = source_index_repo.get_active_index_manifest(version_id)
        lexical_id = manifest["lexical_generation_id"]
        body_hash = manifest["current_content_sha256"]
        space = _space()

        incomplete_id = "incomplete-vector-attempt"
        incomplete = source_index_repo.begin_vector_generation(
            version_id, incomplete_id, lexical_id, body_hash, space, force=True,
        )
        self.assertTrue(incomplete["started"])
        self.assertFalse(source_index_repo.finish_vector_generation(
            version_id, incomplete_id, lexical_id, body_hash,
        ))
        after_incomplete = source_index.get_source_vector_status(version_id)
        self.assertEqual(after_incomplete["active_generation_id"], old_active)
        self.assertIsNone(after_incomplete["building_generation_id"])
        self.assertEqual(after_incomplete["semantic_status"], "failed")

        old_attempt_id = "older-vector-attempt"
        current_attempt_id = "newer-vector-attempt"
        self.assertTrue(source_index_repo.begin_vector_generation(
            version_id, old_attempt_id, lexical_id, body_hash, space, force=True,
        )["started"])
        self.assertTrue(source_index_repo.begin_vector_generation(
            version_id, current_attempt_id, lexical_id, body_hash, space, force=True,
        )["started"])
        chunks = source_index_repo.get_generation_chunk_batch(version_id, lexical_id, -1, 128)
        self.assertTrue(chunks)
        self.assertTrue(source_index_repo.write_source_vector_batch(
            version_id, current_attempt_id, lexical_id,
            [(row["id"], encode_embedding([1.0, 0.0]), row["chunk_index"]) for row in chunks],
        ))
        self.assertTrue(source_index_repo.finish_vector_generation(
            version_id, current_attempt_id, lexical_id, body_hash,
        ))
        self.assertFalse(source_index_repo.finish_vector_generation(
            version_id, old_attempt_id, lexical_id, body_hash,
        ))
        final = source_index.get_source_vector_status(version_id)
        self.assertEqual(final["active_generation_id"], current_attempt_id)
        self.assertIsNone(final["building_generation_id"])

    def test_missing_vector_or_late_unavailable_report_cannot_claim_coverage(self):
        version = self._persist("damaged", "tangerine " * 160, detail=_semantic_detail)["version"]["id"]
        state = source_index.get_source_index_status(version)
        generation = state["semantic_active_generation_id"]
        self.assertTrue(state["semantic_available"])
        conn = get_connection()
        try:
            conn.execute(
                "DELETE FROM source_index_vectors WHERE vector_generation_id = ? AND ordinal = 0",
                (generation,),
            )
            conn.commit()
        finally:
            conn.close()
        damaged = source_index.get_source_index_status(version)
        self.assertTrue(damaged["active_matches_current"])
        self.assertFalse(damaged["semantic_available"])
        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail):
            rebuilt = source_index.ensure_source_index(version, force=True)
        self.assertTrue(rebuilt["semantic_available"])
        source_index_repo.record_vector_unavailable(version, state["active_generation_id"], "late report")
        self.assertEqual(source_index.get_source_index_status(version)["semantic_status"], "ready")

    def test_single_character_scans_scope_but_ordinary_fts_zero_does_not_scan(self):
        stored = self._persist("single-char-source", "正文里单独出现甲字，也包含普通词。")
        version_id = stored["version"]["id"]
        with patch.object(source_index, "embed_texts_detailed", side_effect=_unavailable_detail):
            single = source_index.search_source_index_chunks_detailed(
                "甲", source_version_ids=[version_id],
            )
            self.assertTrue(single["items"])
            self.assertEqual(single["diagnostics"]["lexical_backend"], "python_scan_single_char")

            with patch.object(source_index, "_backend_name", return_value="fts5_unicode61"), \
                 patch.object(source_index_repo, "search_fts", return_value=[]):
                absent = source_index.search_source_index_chunks_detailed(
                    "not-present-zzq", source_version_ids=[version_id],
                )
        self.assertEqual(absent["diagnostics"]["candidate_counts"]["lexical_scanned"], 0)
        self.assertEqual(absent["items"], [])


if __name__ == "__main__":
    unittest.main()
