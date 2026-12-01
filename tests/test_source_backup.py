"""资料 SQLite + 原件目录联合备份和隔离恢复。"""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.memory.repos.chunk_repo import get_version_chunk, list_version_chunks
from app.services import review as review_service
from app.services.concept_alignment import align_graph_nodes
from app.services.source_backup import BackupError, create_backup, restore_backup
from app.services.source_storage import object_path, persist_source


class SourceBackupTestCase(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="lca-backup-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.original_database_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", self.original_database_path)
        config.DATABASE_PATH = str(self.root / "learning_agent.db")
        init_db()

    def _create_source_graph(self):
        original = b"unmodified source object bytes\x00"
        stored = persist_source(
            source_type="upload", source_name="backup fixture", title="联合恢复测试",
            content="原始正文片段", raw=original, original_filename="notes.txt",
            mime_type="text/plain",
        )
        graph_id = repository.create_graph(
            title="恢复后的脉络", raw_content="原始正文片段",
            source_id=stored["source"]["id"], source_version_id=stored["version"]["id"],
        )
        node_id = repository.add_node(graph_id, "原始正文片段", note="保留图谱数据")
        repository.save_content_chunks(graph_id, [{"text": "原始正文片段", "char_start": 0, "char_end": len("原始正文片段")}])
        snapshot = list_version_chunks(stored["version"]["id"])["items"][0]

        legacy_graph_id = repository.create_graph(title="未迁移旧图", raw_content="旧版正文引用")
        repository.save_content_chunks(
            legacy_graph_id, [{"text": "旧版正文", "char_start": 0, "char_end": 4}]
        )
        legacy_chunk_id = repository.list_content_chunks(legacy_graph_id)[0]["id"]
        from app.services.legacy_migration import migrate_legacy_graphs
        migrated = migrate_legacy_graphs(dry_run=False)
        self.assertEqual(migrated["migrated"], 1)
        legacy = repository.get_graph(legacy_graph_id)
        legacy_snapshot = list_version_chunks(legacy["source_version_id"])["items"][0]
        return original, stored, graph_id, node_id, snapshot, legacy_graph_id, legacy_chunk_id, legacy_snapshot

    def test_joint_backup_restores_database_object_and_citation_in_isolated_directory(self):
        original, stored, graph_id, node_id, snapshot, legacy_graph_id, legacy_chunk_id, legacy_snapshot = self._create_source_graph()
        backup = self.root / "backup"
        created = create_backup(backup, database_path=config.DATABASE_PATH)
        self.assertEqual(created["object_count"], 1)
        self.assertTrue((backup / "manifest.json").is_file())

        restored_dir = self.root / "restored"
        restored = restore_backup(backup, restored_dir)
        self.assertEqual(restored["object_count"], 1)
        config.DATABASE_PATH = restored["database_path"]
        init_db()

        graph = repository.get_graph(graph_id)
        self.assertEqual(graph["source_id"], stored["source"]["id"])
        self.assertEqual(graph["source_version_id"], stored["version"]["id"])
        self.assertEqual(repository.get_nodes(graph_id)[0]["id"], node_id)
        restored_chunk = get_version_chunk(stored["version"]["id"], snapshot["legacy_chunk_id"])
        self.assertEqual(restored_chunk, snapshot)
        legacy_graph = repository.get_graph(legacy_graph_id)
        self.assertEqual(legacy_graph["raw_content"], "旧版正文引用")
        self.assertEqual(legacy_graph["source_version_id"], legacy_snapshot["source_version_id"])
        self.assertEqual(legacy_snapshot["legacy_chunk_id"], legacy_chunk_id)
        self.assertEqual(legacy_snapshot["locator_status"], "exact")
        self.assertEqual(repository.get_version(legacy_graph["source_version_id"])["parse_status"], "legacy_extracted_only")
        self.assertEqual(repository.get_version(legacy_graph["source_version_id"])["object_key"], "")
        restored_object = object_path(stored["version"]["object_key"])
        self.assertIsNotNone(restored_object)
        self.assertEqual(restored_object.read_bytes(), original)

        with self.assertRaisesRegex(BackupError, "已存在"):
            restore_backup(backup, restored_dir)

    def test_restore_rejects_tampered_object_and_leaves_destination_absent(self):
        self._create_source_graph()
        backup = self.root / "backup"
        create_backup(backup, database_path=config.DATABASE_PATH)
        object_file = next((backup / "source_objects").iterdir())
        object_file.write_bytes(b"tampered")
        destination = self.root / "rejected-restore"
        with self.assertRaisesRegex(BackupError, "校验失败"):
            restore_backup(backup, destination)
        self.assertFalse(destination.exists())

    def test_joint_backup_restores_review_session_and_fsrs_history(self):
        _, _, graph_id, node_id, *_ = self._create_source_graph()
        with patch("app.services.concept_alignment._disambiguate_with_llm", return_value=None):
            align_graph_nodes(graph_id)
        quiz_id = repository.add_quiz_question(
            graph_id, node_id, "解释这条知识", "答案和自评应随备份恢复。"
        )
        review_id = repository.ensure_review(graph_id, node_id, quiz_id)
        previous_sessions = dict(review_service._sessions)

        def restore_session_cache():
            review_service._sessions.clear()
            review_service._sessions.update(previous_sessions)

        self.addCleanup(restore_session_cache)
        review_service._sessions.clear()

        session = review_service.create_review_session(mode="feynman", count=1, graph_id=graph_id)
        self.assertEqual(len(session["items"]), 1)
        item_id = session["items"][0]["id"]
        with patch("app.services.review.invoke_structured", return_value=None):
            answer = review_service.submit_session_item(
                session["id"], item_id, {"text": "先保存答案，再独立保存复习自评。"}
            )
            self.assertFalse(answer["persisted"])
            rated = review_service.submit_session_item(
                session["id"], item_id, {"text": "先保存答案，再独立保存复习自评。", "rating": 2}
            )
        self.assertTrue(rated["persisted"])
        self.assertTrue(repository.has_review_history(review_id))
        self.assertEqual(repository.count_review_history(), 1)
        expected_session = repository.get_review_session(session["id"])

        backup = self.root / "review-backup"
        create_backup(backup, database_path=config.DATABASE_PATH)
        restored = restore_backup(backup, self.root / "review-restored")
        config.DATABASE_PATH = restored["database_path"]
        init_db()
        review_service._sessions.clear()

        resumed = review_service.get_session(session["id"])
        self.assertEqual(resumed, expected_session)
        self.assertEqual(resumed["items"][0]["response"]["text"], "先保存答案，再独立保存复习自评。")
        self.assertEqual(resumed["items"][0]["response"]["rating"], 2)
        self.assertTrue(repository.has_review_history(review_id))
        self.assertEqual(repository.count_review_history(), 1)
        self.assertEqual(repository.get_review(review_id)["repetitions"], 1)
        repeated = review_service.submit_session_item(
            session["id"], item_id, {"text": "重复请求不应推进调度。", "rating": 3}
        )
        self.assertTrue(repeated["persisted"])
        self.assertEqual(repository.count_review_history(), 1)
        self.assertEqual(repository.get_review(review_id)["repetitions"], 1)

    def test_backup_refuses_missing_referenced_original(self):
        _, stored, *_ = self._create_source_graph()
        object_path(stored["version"]["object_key"]).unlink()
        with self.assertRaisesRegex(BackupError, "缺失"):
            create_backup(self.root / "missing-backup", database_path=config.DATABASE_PATH)


if __name__ == "__main__":
    unittest.main()
