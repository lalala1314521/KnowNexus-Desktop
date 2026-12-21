"""Isolated end-to-end contracts for hybrid retrieval and exact citations.

Retrieval, chunk repositories, source indexing, and context assembly use the
real SQLite-backed implementations. Only the embedding boundary and final
``ask_llm`` call are deterministic local fixtures.
"""

import hashlib
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-hybrid-citation-import-")
_IMPORT_ENV_KEYS = (
    "PYTHON_DOTENV_DISABLED", "DATABASE_PATH", "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY", "TAVILY_API_KEY", "OPEN_METEO_API_KEY", "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY", "EMBEDDING_PROVIDER",
)
_ORIGINAL_ENV = {key: os.environ.get(key) for key in _IMPORT_ENV_KEYS}
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_IMPORT_SCOPE.name) / "bootstrap.db")
os.environ["EMBEDDING_PROVIDER"] = "ngram"
for _key in _IMPORT_ENV_KEYS[2:9]:
    os.environ[_key] = ""
_BOOTSTRAP_OBJECT_DIR = Path(_IMPORT_SCOPE.name) / "source_objects"
_BOOTSTRAP_OBJECT_DIR.mkdir(parents=True, exist_ok=True)

from app.config import config  # noqa: E402
from app.memory import repository  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.embeddings import reset_embedding_cache  # noqa: E402
from app.memory.repos import chunk_repo  # noqa: E402
from app.services import knowledge, source_index  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402


def tearDownModule():
    for key, value in _ORIGINAL_ENV.items():
        if value is None:
            os.environ.pop(key, None)
        else:
            os.environ[key] = value
    _IMPORT_SCOPE.cleanup()


def _space() -> dict:
    fields = {
        "provider": "fixture_local_model",
        "model": "fixture/two-dimensional",
        "verified_revision": "citation-contracts-v1",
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
        "vectors": [],
        "space": None,
        "semantic_available": False,
        "backend": "ngram_fallback",
        "error": "fixture semantic model unavailable",
    }


def _capture_model(captured: dict):
    def ask(question, context, conversation_context="", check_active=None, *, reasoning_effort=None, meta_out=None):
        captured["question"] = question
        captured["context"] = context
        return "fixture answer"

    return ask


class HybridCitationContracts(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="knownexus-hybrid-citation-")
        self.addCleanup(self.temp.cleanup)
        previous_path = config.DATABASE_PATH
        previous_provider = config.EMBEDDING_PROVIDER
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_path)
        self.addCleanup(self._restore_provider, previous_provider)
        config.DATABASE_PATH = str(Path(self.temp.name) / "isolated.db")
        config.EMBEDDING_PROVIDER = "ngram"
        (Path(self.temp.name) / "source_objects").mkdir(parents=True, exist_ok=True)
        reset_embedding_cache()
        init_db()

    @staticmethod
    def _restore_provider(provider: str) -> None:
        config.EMBEDDING_PROVIDER = provider
        reset_embedding_cache()

    def _persist(self, name: str, content: str, encoder=_unavailable_detail) -> dict:
        with patch.object(source_index, "embed_texts_detailed", side_effect=encoder):
            return persist_source(
                source_type="text", source_name=name, title=name,
                content=content, parse_status="ready",
            )

    def test_late_evidence_survives_candidate_cutoff_and_context_budget(self):
        for count in (1, 10, 11):
            content = "".join(
                (f"note {i:04d} ORBIT deadline " + "details " * 95)[:680] for i in range(count)
            ) + "final date is 29 February 2040.".rjust(120, " ")
            version = self._persist(f"orbit-{count}", content)["version"]["id"]
            captured = {}
            with patch.object(knowledge, "ask_llm", side_effect=_capture_model(captured)):
                result = knowledge.answer_question(
                    "ORBIT deadline", web_fallback=False, source_version_ids=[version],
                )
            self.assertIn("29 February 2040", captured["context"], count)
            self.assertLessEqual(len(captured["context"]), knowledge._ASK_CONTEXT_CHARS)
            spans = []
            for source in result["sources"]:
                loc = source["locator"]
                a, b = loc["char_start"], loc["char_end"]
                excerpt = source["context_excerpt"]
                self.assertEqual(content[a:b], excerpt.partition("\n")[2])
                self.assertIn(excerpt, captured["context"])
                self.assertTrue(all(b <= x or a >= y for x, y in spans))
                spans.append((a, b))

    def test_tight_budget_retains_middle_match_and_correct_offsets(self):
        content = "🌱" * 460 + "ORBIT deadline only if approved." + "后" * 300
        version = self._persist("middle", content)["version"]["id"]
        context, sources, _ = knowledge.build_knowledge_context_detailed(
            "ORBIT deadline", source_version_ids=[version], context_budget=150,
        )
        self.assertIn("ORBIT deadline only if approved.", context)
        loc = sources[0]["locator"]
        self.assertEqual(content[loc["char_start"]:loc["char_end"]], context.partition("\n")[2])

    def test_overview_samples_end_and_paragraph_retreat_is_bounded(self):
        content = "a" * 19 + "\n\n" + "b" * 8250 + "LAST"
        chunks = source_index._chunk_content(content, "fixture")
        self.assertLessEqual(chunks[0]["char_end"] - chunks[1]["char_start"], 240)
        version = self._persist("overview", content)["version"]["id"]
        self.assertTrue(source_index.sample_overview_chunks([version])[-1]["text"].endswith("LAST"))

    def test_source_index_semantic_only_hit_reaches_model_context_for_fixed_version(self):
        self.enterContext(patch.object(
            source_index, "embedding_space_status",
            side_effect=lambda space_id, *_: "ready" if space_id == _space()["id"] else "needs_rebuild",
        ))
        query = "semanticonlymarker77491"
        content = "A fictional membrane pathway changes under a measured pressure gradient."
        captured = {}

        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail), \
             patch.object(chunk_repo, "embed_texts_detailed", side_effect=_semantic_detail):
            stored = persist_source(
                source_type="text", source_name="semantic-only-source",
                title="semantic-only-source", content=content, parse_status="ready",
            )
            version_id = stored["version"]["id"]
            self.assertEqual(
                source_index.get_source_vector_status(version_id)["semantic_status"], "ready"
            )

            indexed = source_index.search_source_index_chunks_detailed(
                query, source_version_ids=[version_id], limit=10,
            )
            self.assertEqual(indexed["diagnostics"]["candidate_counts"]["lexical"], 0)
            self.assertGreater(indexed["diagnostics"]["candidate_counts"]["semantic"], 0)
            self.assertTrue(any(item.get("semantic_rank") for item in indexed["items"]))

            with patch.object(knowledge, "ask_llm", side_effect=_capture_model(captured)):
                result = knowledge.answer_question(
                    query, use_database=True, web_fallback=False,
                    source_version_ids=[version_id],
                )

        self.assertIn(content, captured["context"])
        exact = [
            item for item in result["sources"]
            if item.get("source_version_id") == version_id
            and (item.get("locator") or {}).get("locator_status") == "exact"
        ]
        self.assertTrue(exact)
        citation = exact[0]
        locator = citation["locator"]
        delivered = citation["context_excerpt"].partition("\n")[2]
        self.assertEqual(content[locator["char_start"]:locator["char_end"]], delivered)
        self.assertEqual(result["source_version_ids"], [version_id])

    def test_only_tagged_legacy_vector_reaches_context_as_semantic_hit(self):
        query = "legacysemanticmarker88213"
        tagged_text = "Porous membranes can alter molecular diffusion under pressure."
        unknown_text = "Thermal gradients influence a separate synthetic experiment."
        content = f"{tagged_text}\n{unknown_text}"
        stored = self._persist("legacy-space-source", content)
        version_id = stored["version"]["id"]
        source_id = stored["source"]["id"]
        graph_id = repository.create_graph(
            title="legacy-space-source", raw_content=content, source_type="text",
            source_name="legacy-space-source", source_id=source_id,
            source_version_id=version_id,
        )
        tagged_start, tagged_end = 0, len(tagged_text)
        unknown_start, unknown_end = tagged_end + 1, len(content)
        chunk_repo.save_content_chunks(graph_id, [
            {
                "text": tagged_text, "chunk_index": 0,
                "char_start": tagged_start, "char_end": tagged_end,
                "embedding": [1.0, 0.0], "embedding_space": _space(),
            },
            {
                "text": unknown_text, "chunk_index": 1,
                "char_start": unknown_start, "char_end": unknown_end,
                # Same numeric vector, intentionally without an identity marker.
                "embedding": [1.0, 0.0],
            },
        ])
        chunks = chunk_repo.list_content_chunks(graph_id)
        tagged_id, unknown_id = chunks[0]["id"], chunks[1]["id"]
        conn = get_connection()
        try:
            metadata_count = conn.execute(
                "SELECT COUNT(*) FROM content_chunk_embedding_spaces WHERE chunk_id IN (?, ?)",
                (tagged_id, unknown_id),
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(metadata_count, 1)

        captured = {}
        with patch.object(source_index, "embed_texts_detailed", side_effect=_unavailable_detail), \
             patch.object(chunk_repo, "embed_texts_detailed", side_effect=_semantic_detail):
            legacy = chunk_repo.search_content_chunks_detailed(
                query, source_version_ids=[version_id], limit=10,
            )
            semantic_hits = [
                item for item in legacy["items"] if item.get("semantic_rank")
            ]
            self.assertEqual([item["id"] for item in semantic_hits], [tagged_id])
            self.assertNotIn(unknown_id, {item["id"] for item in semantic_hits})
            self.assertEqual(legacy["diagnostics"]["semantic_versions"], 1)

            with patch.object(knowledge, "ask_llm", side_effect=_capture_model(captured)):
                result = knowledge.answer_question(
                    query, use_database=True, web_fallback=False,
                    source_version_ids=[version_id],
                )

        self.assertIn(tagged_text, captured["context"])
        self.assertNotIn(unknown_text, captured["context"])
        self.assertTrue(result["retrieval_diagnostics"]["legacy_diagnostics"]["semantic_available"])
        exact = [
            item for item in result["sources"]
            if item.get("source_version_id") == version_id
            and (item.get("locator") or {}).get("locator_status") == "exact"
        ]
        self.assertTrue(any(item.get("id") == tagged_id for item in exact))

    def test_non_bmp_emoji_budget_clip_keeps_python_codepoint_locator_exact(self):
        query = "emojiquotationmarker66307"
        content = "🌟" + ("安静的裁剪边界样本文字。" * 180)
        self.assertGreater(len(content), 800)
        captured = {}

        with patch.object(source_index, "embed_texts_detailed", side_effect=_semantic_detail), \
             patch.object(chunk_repo, "embed_texts_detailed", side_effect=_semantic_detail), \
             patch.object(knowledge, "_ASK_CONTEXT_CHARS", 500):
            stored = persist_source(
                source_type="text", source_name="emoji-clipping-source",
                title="emoji-clipping-source", content=content, parse_status="ready",
            )
            version_id = stored["version"]["id"]
            with patch.object(knowledge, "ask_llm", side_effect=_capture_model(captured)):
                result = knowledge.answer_question(
                    query, use_database=True, web_fallback=False,
                    source_version_ids=[version_id],
                )

        exact = [
            item for item in result["sources"]
            if item.get("source_version_id") == version_id
            and item.get("type") == "source_index_chunk"
            and (item.get("locator") or {}).get("locator_status") == "exact"
        ]
        self.assertTrue(exact)
        citation = exact[0]
        locator = citation["locator"]
        delivered = citation["context_excerpt"].partition("\n")[2]
        self.assertIn(citation["context_excerpt"], captured["context"])
        self.assertTrue(delivered.startswith("🌟"))
        self.assertLess(len(delivered), len(content))
        self.assertEqual(content[locator["char_start"]:locator["char_end"]], delivered)
        self.assertEqual(locator["char_end"] - locator["char_start"], len(delivered))

    def test_identical_body_in_distinct_fixed_versions_keeps_both_citations(self):
        query = "sharedversionmarker41852"
        content = "sharedversionmarker41852 occurs in this identical synthetic passage."
        captured = {}
        first = self._persist("same-body-source-a", content)
        second = self._persist("same-body-source-b", content)
        version_ids = [first["version"]["id"], second["version"]["id"]]
        self.assertNotEqual(version_ids[0], version_ids[1])

        with patch.object(source_index, "embed_texts_detailed", side_effect=_unavailable_detail), \
             patch.object(chunk_repo, "embed_texts_detailed", side_effect=_unavailable_detail), \
             patch.object(knowledge, "ask_llm", side_effect=_capture_model(captured)):
            result = knowledge.answer_question(
                query, use_database=True, web_fallback=False,
                source_version_ids=version_ids,
            )

        exact = [
            item for item in result["sources"]
            if item.get("type") == "source_index_chunk"
            and (item.get("locator") or {}).get("locator_status") == "exact"
        ]
        self.assertEqual({item["source_version_id"] for item in exact}, set(version_ids))
        self.assertEqual(result["source_version_ids"], version_ids)
        self.assertIn(content, captured["context"])
        self.assertEqual(len({item["source_id"] for item in exact}), 2)


if __name__ == "__main__":
    unittest.main()
