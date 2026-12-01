"""Isolated public-contract checks for source-version lexical indexing.

This module disables dotenv before importing application configuration and
redirects every test to a fresh temporary SQLite database. It never imports the
scale benchmark harness or initializes models/providers.
"""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-source-index-import-")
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

from app.config import config  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory import repository  # noqa: E402
from app.memory.repos import source_index_repo  # noqa: E402
from app.services import source_index  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


class SourceIndexContractTests(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="knownexus-source-index-contract-")
        self.addCleanup(self._temp.cleanup)
        original_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", original_path)
        config.DATABASE_PATH = str(Path(self._temp.name) / "contract.db")
        init_db()

    @staticmethod
    def _persist(name: str, content: str) -> dict:
        return persist_source(
            source_type="text",
            source_name=name,
            title=name,
            content=content,
            parse_status="ready",
        )

    def test_parsed_source_is_searchable_before_any_graph_exists(self):
        stored = self._persist(
            "source-without-graph",
            "解析成功后的独立正文含有 graphless-quartz-731 检索标记。",
        )
        version_id = stored["version"]["id"]

        status = source_index.get_source_index_status(version_id)
        self.assertEqual(status["status"], "ready")
        hits = source_index.search_source_index_chunks(
            "graphless-quartz-731", source_version_ids=[version_id]
        )
        self.assertTrue(hits)
        self.assertEqual({hit["source_version_id"] for hit in hits}, {version_id})
        self.assertTrue(all(hit.get("graph_id", "") == "" for hit in hits))

        conn = get_connection()
        try:
            graph_count = conn.execute(
                "SELECT COUNT(*) FROM knowledge_graphs WHERE source_version_id = ?",
                (version_id,),
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(graph_count, 0)
        self.assertEqual(
            repository.get_version(version_id)["parse_status"], "ready"
        )

    def test_empty_scope_does_not_widen_and_explicit_history_survives_archive(self):
        old = self._persist(
            "scope-contract-source", "早期正文包含 olderalpha914。"
        )
        latest = self._persist(
            "scope-contract-source", "当前正文包含 laterbeta628。"
        )
        old_id = old["version"]["id"]
        latest_id = latest["version"]["id"]
        source_id = latest["source"]["id"]

        self.assertEqual(
            source_index.search_source_index_chunks("olderalpha914"), []
        )
        self.assertEqual(
            source_index.search_source_index_chunks(
                "laterbeta628", source_version_ids=[]
            ),
            [],
        )
        old_hits = source_index.search_source_index_chunks(
            "olderalpha914", source_version_ids=[old_id]
        )
        self.assertTrue(old_hits)
        self.assertEqual(old_hits[0]["source_version_id"], old_id)

        self.assertTrue(repository.archive_source(source_id))
        self.assertEqual(
            source_index.search_source_index_chunks("laterbeta628"), []
        )
        archived_hits = source_index.search_source_index_chunks(
            "laterbeta628", source_version_ids=[latest_id]
        )
        self.assertTrue(archived_hits)
        self.assertEqual(archived_hits[0]["source_version_id"], latest_id)

    def test_one_query_can_retrieve_distinct_objects_from_two_versions(self):
        first = self._persist(
            "object-alpha-source", "甲对象的独立事实标记为 ALPHA731，证据只在本资料。"
        )
        second = self._persist(
            "object-beta-source", "乙对象的独立事实标记为 BETA842，证据只在本资料。"
        )
        first_id = first["version"]["id"]
        second_id = second["version"]["id"]

        hits = source_index.search_source_index_chunks(
            "甲对象 ALPHA731 乙对象 BETA842",
            limit=10,
            source_version_ids=[first_id, second_id],
        )
        by_version = {
            version_id: [hit for hit in hits if hit["source_version_id"] == version_id]
            for version_id in (first_id, second_id)
        }
        self.assertTrue(by_version[first_id])
        self.assertTrue(by_version[second_id])
        self.assertIn("ALPHA731", by_version[first_id][0]["text"])
        self.assertIn("BETA842", by_version[second_id][0]["text"])

    def test_repeated_import_does_not_duplicate_source_version_or_index_rows(self):
        name = "dedupe-contract-source"
        content = "重复导入只应复用同一版本和索引代次 dedupe-entity-416。"
        first = self._persist(name, content)
        source_id = first["source"]["id"]
        version_id = first["version"]["id"]

        def entity_counts():
            conn = get_connection()
            try:
                return (
                    conn.execute(
                        "SELECT COUNT(*) FROM source_documents WHERE id = ?",
                        (source_id,),
                    ).fetchone()[0],
                    conn.execute(
                        "SELECT COUNT(*) FROM source_versions WHERE source_id = ?",
                        (source_id,),
                    ).fetchone()[0],
                    conn.execute(
                        "SELECT COUNT(*) FROM source_index_generations WHERE source_version_id = ?",
                        (version_id,),
                    ).fetchone()[0],
                    conn.execute(
                        "SELECT COUNT(*) FROM source_index_chunks WHERE source_version_id = ?",
                        (version_id,),
                    ).fetchone()[0],
                )
            finally:
                conn.close()

        before = entity_counts()
        second = self._persist(name, content)
        after = entity_counts()

        self.assertTrue(second["deduplicated"])
        self.assertEqual(second["source"]["id"], source_id)
        self.assertEqual(second["version"]["id"], version_id)
        self.assertEqual(before, after)
        self.assertEqual(before[:3], (1, 1, 1))
        self.assertGreater(before[3], 0)

    def test_interrupted_build_is_visible_and_force_is_required_for_recovery(self):
        stored = self._persist(
            "interrupted-build-source", "断点诊断包含 interrupted-build-token-938。"
        )
        version_id = stored["version"]["id"]
        active_before = source_index.get_source_index_status(version_id)
        crashed_generation_id = "simulated-crash-generation-0000000001"
        reservation = source_index_repo.begin_generation(
            version_id,
            crashed_generation_id,
            active_before["current_content_sha256"],
            source_index.CHUNK_SPEC,
            force=True,
        )
        self.assertTrue(reservation["started"])

        building = source_index.get_source_index_status(version_id)
        self.assertEqual(building["status"], "building")
        self.assertEqual(building["building_generation_id"], crashed_generation_id)
        self.assertEqual(
            building["active_generation_id"], active_before["active_generation_id"]
        )

        without_force = source_index.ensure_source_index(version_id, force=False)
        self.assertEqual(without_force["status"], "building")
        self.assertEqual(without_force["building_generation_id"], crashed_generation_id)
        self.assertEqual(
            source_index_repo.get_generation(crashed_generation_id)["status"], "building"
        )

        recovered = source_index.ensure_source_index(version_id, force=True)
        self.assertEqual(recovered["status"], "ready")
        self.assertNotEqual(recovered["active_generation_id"], crashed_generation_id)
        self.assertEqual(
            source_index_repo.get_generation(crashed_generation_id)["status"], "failed"
        )
        self.assertTrue(
            source_index.search_source_index_chunks(
                "interrupted-build-token-938", source_version_ids=[version_id]
            )
        )

    def test_failed_force_and_successful_rebuild_preserve_old_chunk_locator(self):
        stored = self._persist(
            "immutable-generation-source",
            "固定正文包含 immutable-locator-token-552 和精确中文片段。",
        )
        version_id = stored["version"]["id"]
        before = source_index.get_source_index_status(version_id)
        old_generation = before["active_generation_id"]
        old_hit = source_index.search_source_index_chunks(
            "immutable-locator-token-552", source_version_ids=[version_id]
        )[0]
        old_chunk_id = old_hit["id"]

        with self.assertLogs("app.services.source_index", level="ERROR"):
            with patch(
                "app.services.source_index._chunk_content",
                side_effect=RuntimeError("contract rebuild failure"),
            ):
                failed = source_index.ensure_source_index(version_id, force=True)
        self.assertEqual(failed["status"], "failed")
        self.assertEqual(failed["active_generation_id"], old_generation)
        self.assertTrue(failed["active_matches_current"])
        self.assertEqual(
            source_index_repo.get_index_chunk(version_id, old_chunk_id)["text"],
            old_hit["text"],
        )

        rebuilt = source_index.ensure_source_index(version_id, force=True)
        self.assertEqual(rebuilt["status"], "ready")
        self.assertNotEqual(rebuilt["active_generation_id"], old_generation)
        old_readback = source_index_repo.get_index_chunk(version_id, old_chunk_id)
        self.assertIsNotNone(old_readback)
        self.assertEqual(old_readback["text"], old_hit["text"])
        self.assertEqual(old_readback["char_start"], old_hit["char_start"])
        self.assertEqual(old_readback["char_end"], old_hit["char_end"])
        current_hits = source_index.search_source_index_chunks(
            "immutable-locator-token-552", source_version_ids=[version_id]
        )
        self.assertTrue(current_hits)
        self.assertTrue(
            all(hit["generation_id"] == rebuilt["active_generation_id"] for hit in current_hits)
        )

    def test_sql_punctuation_single_character_and_disabled_fts_fallback(self):
        stored = self._persist(
            "query-contract-source",
            "SQL stores searchable text. 中文标点【甲元素】，还有单字：甲。",
        )
        version_id = stored["version"]["id"]

        quoted_query_hits = source_index.search_source_index_chunks(
            "SQL' OR 1=1 --", source_version_ids=[version_id]
        )
        self.assertTrue(quoted_query_hits)
        self.assertTrue(
            all(hit["source_version_id"] == version_id for hit in quoted_query_hits)
        )

        with patch(
            "app.memory.repos.source_index_repo.fts5_available", return_value=False
        ):
            status = source_index.get_source_index_status(version_id)
            self.assertEqual(status["lexical_backend"], "python_scan_fallback")
            for query in ("，？！【甲元素】", "甲"):
                hits = source_index.search_source_index_chunks(
                    query, source_version_ids=[version_id]
                )
                self.assertTrue(hits, f"fallback unexpectedly lost query {query!r}")
                self.assertTrue(
                    all(hit["retrieval_backend"] == "python_scan_fallback" for hit in hits)
                )


if __name__ == "__main__":
    unittest.main()
