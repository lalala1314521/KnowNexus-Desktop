"""Isolated tests for the immutable lexical source-index generations."""

import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.memory.repos import chunk_repo, source_index_repo
from app.services import source_index
from app.services.source_storage import object_matches_hash, persist_source
from tests.source_legacy_writer import overwrite_legacy_version


class SourceIndexTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="lca-index-test-")
        self.addCleanup(self.temp_dir.cleanup)
        self.db_path = str(Path(self.temp_dir.name) / "index.db")
        self.original_db_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", self.original_db_path)
        config.DATABASE_PATH = self.db_path
        init_db()

    def _persist(self, name: str, content: str, *, raw: bytes | None = None, **kwargs) -> dict:
        return persist_source(
            source_type="text", source_name=name, title=name, content=content,
            raw=raw, original_filename=f"{name}.txt" if raw is not None else "", **kwargs,
        )

    def test_ddl_is_idempotent_and_indexes_exact_slices(self):
        init_db()
        content = (
            "前言😀与CRLF。\r\n\r\n"
            + "甲乙丙丁。" * 95
            + "\r\n\r\n第二段包含唯一检索术语。"
            + "戊己庚辛。" * 90
        )
        stored = self._persist("long-source", content, raw=content.encode("utf-8"))
        version_id = stored["version"]["id"]
        status = source_index.get_source_index_status(version_id)

        self.assertEqual(status["status"], "ready")
        self.assertTrue(status["active_matches_current"])
        chunks = source_index_repo.list_version_chunks(version_id, limit=500)["items"]
        indexed = [item for item in chunks if item["generation_id"]]
        self.assertGreater(len(indexed), 1)
        for item in indexed:
            self.assertEqual(content[item["char_start"]:item["char_end"]], item["text"])
            self.assertEqual(item["locator_status"], "exact")
            self.assertEqual(item["legacy_chunk_id"], item["id"])
            self.assertEqual(item["graph_id"], "")
        hit = source_index.search_source_index_chunks(
            "唯一检索术语", source_version_ids=[version_id]
        )
        self.assertTrue(hit)
        self.assertEqual(hit[0]["source_id"], stored["source"]["id"])
        self.assertEqual(hit[0]["version_number"], stored["version"]["version_number"])
        self.assertEqual(hit[0]["title"], "long-source")
        self.assertEqual(hit[0]["source_name"], "long-source")
        self.assertIn(hit[0]["retrieval_backend"], {
            "fts5_unicode61", "python_scan_fallback", "python_scan_fts_error",
            "python_scan_query_too_large",
        })
        with patch.object(source_index, "_backend_name", return_value="python_scan_fallback"):
            fallback_hits = source_index.search_source_index_chunks(
                "唯一检索术语", source_version_ids=[version_id]
            )
        self.assertTrue(fallback_hits)
        self.assertEqual(fallback_hits[0]["retrieval_backend"], "python_scan_fallback")
        self.assertEqual(fallback_hits[0]["source_id"], stored["source"]["id"])
        resolved = chunk_repo.get_version_chunk(version_id, hit[0]["id"])
        self.assertEqual(resolved["text"], hit[0]["text"])
        self.assertEqual(resolved["generation_id"], status["active_generation_id"])
        self.assertEqual(resolved["source_id"], stored["source"]["id"])

    def test_force_failure_keeps_active_generation_and_reports_failure(self):
        stored = self._persist("rebuild-source", "稳定正文包含保留片段。")
        version_id = stored["version"]["id"]
        before = source_index.get_source_index_status(version_id)
        old_active = before["active_generation_id"]

        with patch("app.services.source_index._chunk_content", side_effect=RuntimeError("fixture build failure")):
            after = source_index.ensure_source_index(version_id, force=True)

        self.assertEqual(after["status"], "failed")
        self.assertEqual(after["active_generation_id"], old_active)
        self.assertTrue(after["active_matches_current"])
        self.assertFalse(after["needs_rebuild"])
        self.assertIn("fixture build failure", after["error"])
        self.assertTrue(source_index.search_source_index_chunks("保留片段", source_version_ids=[version_id]))

    def test_force_takes_over_stale_build_and_old_attempt_cannot_activate(self):
        stored = self._persist("concurrent-source", "并发重建定位词。")
        version_id = stored["version"]["id"]
        body_hash = hashlib.sha256(stored["version"]["parsed_content"].encode("utf-8")).hexdigest()
        old_generation = "oldgeneration00000000000000000000"
        claim = source_index_repo.begin_generation(
            version_id, old_generation, body_hash, source_index.CHUNK_SPEC, force=True
        )
        self.assertTrue(claim["started"])

        new_status = source_index.ensure_source_index(version_id, force=True)
        self.assertEqual(new_status["status"], "ready")
        self.assertNotEqual(new_status["active_generation_id"], old_generation)
        self.assertFalse(source_index_repo.complete_generation(
            version_id, old_generation, body_hash, [],
        ))
        self.assertEqual(
            source_index_repo.get_state(version_id)["active_generation_id"],
            new_status["active_generation_id"],
        )

    def test_completion_rechecks_body_hash_inside_activation_transaction(self):
        stored = self._persist("activation-race", "最初的索引正文。")
        version_id = stored["version"]["id"]
        original_content = stored["version"]["parsed_content"]
        body_hash = hashlib.sha256(original_content.encode("utf-8")).hexdigest()
        generation_id = "activationrace000000000000000000000"
        attempt = source_index_repo.begin_generation(
            version_id, generation_id, body_hash, source_index.CHUNK_SPEC, force=True
        )
        self.assertTrue(attempt["started"])
        chunks = source_index._chunk_content(original_content, generation_id)

        # Simulate a content writer that did not update the index state. Activation
        # must still reject the obsolete generation under its own write lock.
        conn = get_connection()
        try:
            conn.execute(
                "UPDATE source_versions SET parsed_content = ? WHERE id = ?",
                ("新的正文已经覆盖旧索引。", version_id),
            )
            conn.commit()
        finally:
            conn.close()

        self.assertFalse(source_index_repo.complete_generation(
            version_id, generation_id, body_hash, chunks,
        ))
        self.assertNotEqual(
            source_index_repo.get_state(version_id)["active_generation_id"], generation_id
        )
        source_index_repo.fail_generation(
            version_id, generation_id, body_hash, "content changed before activation",
        )
        self.assertEqual(source_index_repo.get_generation(generation_id)["status"], "failed")

    def test_parsed_body_hash_drives_index_and_failed_parse_stays_unindexed(self):
        raw = b"opaque original bytes"
        failed = self._persist(
            "parse-retry", "", raw=raw, parse_status="failed", parse_error="fixture parser error",
        )
        failed_status = source_index.ensure_source_index(failed["version"]["id"])
        self.assertEqual(failed_status["parse_status"], "failed")
        self.assertEqual(failed_status["status"], "pending")
        self.assertIsNone(source_index_repo.get_state(failed["version"]["id"]).get("active_generation_id"))

        parsed = self._persist("parse-retry", "解析后可索引的正文。", raw=raw)
        status = source_index.get_source_index_status(parsed["version"]["id"])
        self.assertEqual(status["status"], "ready")
        self.assertNotEqual(status["current_content_sha256"], parsed["version"]["content_hash"])
        self.assertTrue(object_matches_hash(
            parsed["version"]["object_key"], parsed["version"]["content_hash"]
        ))

    def test_index_failure_does_not_fail_source_save_and_dedup_retries(self):
        raw = b"original bytes survive an index failure"
        content = "保存成功后可重试索引。"
        with patch("app.services.source_index.ensure_source_index", side_effect=RuntimeError("index offline")):
            first = self._persist("retry-source", content, raw=raw)
        version_id = first["version"]["id"]
        self.assertEqual(first["version"]["parse_status"], "ready")
        self.assertTrue(object_matches_hash(first["version"]["object_key"], first["version"]["content_hash"]))

        second = self._persist("retry-source", content, raw=raw)
        self.assertTrue(second["deduplicated"])
        status = source_index.get_source_index_status(version_id)
        self.assertEqual(status["status"], "ready")

    def test_content_change_during_build_cannot_be_activated(self):
        stored = self._persist("changing-source", "最初的原文与定位片段。")
        version_id = stored["version"]["id"]
        old_active = source_index.get_source_index_status(version_id)["active_generation_id"]
        original_chunker = source_index._chunk_content

        def update_while_building(content, generation_id):
            overwrite_legacy_version(version_id, parsed_content="并发更新后的不同正文。")
            return original_chunker(content, generation_id)

        with patch("app.services.source_index._chunk_content", side_effect=update_while_building):
            status = source_index.ensure_source_index(version_id, force=True)

        self.assertEqual(status["status"], "needs_rebuild")
        self.assertEqual(status["active_generation_id"], old_active)
        self.assertFalse(status["active_matches_current"])
        self.assertTrue(status["needs_rebuild"])
        self.assertIsNone(status["building_generation_id"])

    def test_changed_body_marks_legacy_and_generation_locators_stale(self):
        original = "旧正文中的可精确引用片段。"
        stored = self._persist("stale-locator-source", original)
        version_id = stored["version"]["id"]
        graph_id = repository.create_graph(
            title="legacy locator fixture", raw_content=original,
            source_id=stored["source"]["id"], source_version_id=version_id,
        )
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 0, "text": original, "char_start": 0, "char_end": len(original),
        }])
        generation_chunk = source_index_repo.list_version_chunks(version_id, limit=20)["items"]
        indexed_chunk = next(item for item in generation_chunk if item["generation_id"])
        legacy_chunk = next(item for item in generation_chunk if not item["generation_id"])

        overwrite_legacy_version(version_id, parsed_content="更新后的正文，不再包含旧引用。")

        legacy_resolved = chunk_repo.get_version_chunk(version_id, legacy_chunk["id"])
        index_resolved = chunk_repo.get_version_chunk(version_id, indexed_chunk["id"])
        self.assertEqual(legacy_resolved["text"], original)
        self.assertEqual(index_resolved["text"], original)
        self.assertEqual(legacy_resolved["locator_status"], "stale")
        self.assertEqual(index_resolved["locator_status"], "stale")
        listed_legacy = next(
            item for item in source_index_repo.list_version_chunks(version_id, limit=20)["items"]
            if item["id"] == legacy_chunk["id"]
        )
        self.assertEqual(listed_legacy["text"], original)
        self.assertEqual(listed_legacy["locator_status"], "stale")
        self.assertEqual(source_index.search_source_index_chunks(
            "精确引用片段", source_version_ids=[version_id]
        ), [])

    def test_default_scope_uses_latest_unarchived_but_explicit_versions_keep_history(self):
        first = self._persist("scope-source", "旧版独有词项用于历史核对。")
        second = self._persist("scope-source", "当前版独有词项用于默认范围。")
        source_id = second["source"]["id"]

        self.assertEqual(
            source_index.search_source_index_chunks("历史核对"), []
        )
        old_hits = source_index.search_source_index_chunks(
            "历史核对", source_version_ids=[first["version"]["id"]]
        )
        self.assertTrue(old_hits)
        self.assertEqual(old_hits[0]["source_version_id"], first["version"]["id"])

        self.assertTrue(repository.archive_source(source_id))
        self.assertEqual(source_index.search_source_index_chunks("当前版独有词项"), [])
        archived_hits = source_index.search_source_index_chunks(
            "当前版独有词项", source_version_ids=[second["version"]["id"]]
        )
        self.assertTrue(archived_hits)
        self.assertEqual(archived_hits[0]["source_version_id"], second["version"]["id"])

    def test_listing_paginates_legacy_snapshots_and_active_generation_without_omissions(self):
        content = "列表旧片段与索引片段必须分别保留。"
        stored = self._persist("listing-source", content)
        graph_id = repository.create_graph(
            title="legacy fixture", raw_content=content,
            source_id=stored["source"]["id"], source_version_id=stored["version"]["id"],
        )
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 0, "text": content, "char_start": 0, "char_end": len(content),
        }])

        version_id = stored["version"]["id"]
        items = []
        cursor = ""
        while True:
            page = chunk_repo.list_version_chunks(version_id, limit=1, after_id=cursor)
            items.extend(page["items"])
            cursor = page["next_cursor"] or ""
            if not cursor:
                break
        ids = [item["id"] for item in items]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(sum(bool(item["generation_id"]) for item in items), 1)
        self.assertEqual(sum(not item["generation_id"] for item in items), 1)
        self.assertTrue(all(item["source_id"] == stored["source"]["id"] for item in items))


if __name__ == "__main__":
    unittest.main()
