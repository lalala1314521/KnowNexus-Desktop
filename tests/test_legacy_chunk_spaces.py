"""Offline SQL-level contracts for tagged legacy chunk vectors and bounded scans."""

import hashlib
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-legacy-space-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
for _key in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPEN_METEO_API_KEY",
):
    os.environ[_key] = ""

from app.config import config  # noqa: E402
from app.memory import repository  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.repos import chunk_repo  # noqa: E402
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


def _unavailable_detail(texts, *, semantic_only=False, batch_size=128):
    return {
        "vectors": [], "space": None, "semantic_available": False,
        "backend": "unavailable", "error": "fixture model unavailable",
    }


def _query_detail(texts, *, semantic_only=False, batch_size=128):
    return {
        "vectors": [[1.0, 0.0] for _ in texts], "space": _space(),
        "semantic_available": True, "backend": "fixture_local_model", "error": None,
    }


class LegacyChunkSpaceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="knownexus-legacy-space-")
        self.addCleanup(self.temp.cleanup)
        original_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", original_path)
        config.DATABASE_PATH = str(Path(self.temp.name) / "isolated.db")
        init_db()

    def test_save_tags_only_declared_vectors_and_stale_locator_is_reported(self):
        content = "taggedmarker unknownmarker"
        with patch.object(source_index, "embed_texts_detailed", side_effect=_unavailable_detail):
            stored = persist_source(
                source_type="text", source_name="legacy-space-source", title="legacy-space-source",
                content=content, parse_status="ready",
            )
        graph_id = repository.create_graph(
            title="legacy-space-source", raw_content=content,
            source_id=stored["source"]["id"], source_version_id=stored["version"]["id"],
        )
        with patch.object(source_index, "embed_texts_detailed", side_effect=_unavailable_detail):
            repository.save_content_chunks(graph_id, [
                {
                    "text": "taggedmarker", "embedding": [1.0, 0.0],
                    "embedding_space": _space(), "char_start": 0, "char_end": 12,
                },
                {
                    "text": "unknownmarker", "embedding": [0.0, 1.0],
                    "char_start": 13, "char_end": len(content),
                },
            ])

        conn = get_connection()
        try:
            self.assertEqual(conn.execute(
                "SELECT COUNT(*) FROM content_chunk_embedding_spaces",
            ).fetchone()[0], 1)
            untagged = conn.execute(
                """SELECT c.id FROM content_chunks c
                   LEFT JOIN content_chunk_embedding_spaces e ON e.chunk_id = c.id
                   WHERE c.graph_id = ? AND e.chunk_id IS NULL""",
                (graph_id,),
            ).fetchall()
            self.assertEqual(len(untagged), 1)
        finally:
            conn.close()

        with patch.object(chunk_repo, "embed_texts_detailed", side_effect=_query_detail):
            detail = chunk_repo.search_content_chunks_detailed("marker", limit=10)
        hits = {item["text"]: item for item in detail["items"]}
        self.assertIn("taggedmarker", hits)
        self.assertIn("unknownmarker", hits)
        self.assertIn("semantic_rank", hits["taggedmarker"])
        self.assertNotIn("semantic_rank", hits["unknownmarker"])
        self.assertEqual(detail["diagnostics"]["semantic_versions"], 1)
        self.assertEqual(hits["taggedmarker"]["locator_status"], "exact")

        conn = get_connection()
        try:
            conn.execute(
                "UPDATE source_versions SET parsed_content = ? WHERE id = ?",
                ("replacement text has no old locator", stored["version"]["id"]),
            )
            conn.commit()
        finally:
            conn.close()
        with patch.object(chunk_repo, "embed_texts_detailed", side_effect=_query_detail):
            stale = chunk_repo.search_content_chunks_detailed("marker", limit=10)
        stale_hit = next(item for item in stale["items"] if item["text"] == "taggedmarker")
        self.assertEqual(stale_hit["locator_status"], "stale")
        self.assertEqual(stale_hit["text"], "taggedmarker")

    def test_graph_and_longtext_writers_persist_space_through_sql_and_search(self):
        from app.services import graph_generation, longtext

        def persist_and_assert(content: str, tier: str, chapter_payloads=None):
            with patch.object(source_index, "embed_texts_detailed", side_effect=_unavailable_detail), \
                 patch.object(graph_generation, "embed_texts_detailed", side_effect=_query_detail):
                saved = graph_generation.save_generated_graph(
                    content=content, input_type="text", source_name=f"{tier}-writer",
                    graph_mermaid="", graph_markdown=f"# {tier} writer",
                    node_payloads="[]", long_text_tier=tier, long_text_chunks=[],
                    chapter_payloads=chapter_payloads or [],
                )
            self.assertNotIn("error", saved)
            graph_id = saved["current_graph_id"]
            if tier == "L":
                self.assertTrue(saved["long_text_chapter_graph_ids"])
                graph_id = saved["long_text_chapter_graph_ids"][0]
            conn = get_connection()
            try:
                row = conn.execute(
                    """SELECT ces.embedding_space_id, ces.vector_blob
                       FROM content_chunks c
                       JOIN content_chunk_embedding_spaces ces ON ces.chunk_id = c.id
                       WHERE c.graph_id = ? LIMIT 1""",
                    (graph_id,),
                ).fetchone()
            finally:
                conn.close()
            self.assertIsNotNone(row)
            self.assertEqual(row["embedding_space_id"], _space()["id"])
            with patch.object(chunk_repo, "embed_texts_detailed", side_effect=_query_detail):
                result = chunk_repo.search_content_chunks_detailed(content.split()[0], limit=10)
            self.assertTrue(any(
                item["graph_id"] == graph_id and item.get("semantic_rank")
                for item in result["items"]
            ))

        small_content = "smallwritersemanticproof is saved through the graph writer."
        persist_and_assert(small_content, "S")

        chapter_content = "longtextwritersemanticproof appears in this chapter."
        with patch.object(longtext, "_parallel_extract_payloads", return_value=[([], [], "", [])]), \
             patch.object(longtext, "embed_texts_detailed", side_effect=_query_detail):
            chapter = longtext.map_reduce(chapter_content)
        chapter.update({
            "title": "Semantic chapter", "text": chapter_content,
            "char_start": 0, "char_end": len(chapter_content),
        })
        with patch.object(longtext, "_parallel_extract_payloads", return_value=[([], [], "", [])]), \
             patch.object(longtext, "embed_texts_detailed", side_effect=_query_detail):
            persist_and_assert(chapter_content, "L", [chapter])

    def test_lexical_stream_finds_late_match_after_twenty_thousand_rows(self):
        graph_id = repository.create_graph(title="streaming-scan", raw_content="")
        chunks = [{"chunk_index": index, "text": "ordinary filler phrase"} for index in range(20_000)]
        chunks.append({"chunk_index": 20_000, "text": "lateproofsentinel"})
        repository.save_content_chunks(graph_id, chunks)

        with patch.object(chunk_repo, "embed_texts_detailed", side_effect=_unavailable_detail):
            detail = chunk_repo.search_content_chunks_detailed("lateproofsentinel", limit=5)
        self.assertEqual(detail["diagnostics"]["candidate_counts"]["lexical_scanned"], 20_001)
        self.assertEqual([item["text"] for item in detail["items"]], ["lateproofsentinel"])


if __name__ == "__main__":
    unittest.main()
