"""全栈系统性审核后端修复单元测试（#1, #2, #5-backend, #11-backend, #12, #13, #20-backend, #21, #22-backend, #23）。

所有测试均使用隔离的 tempfile.TemporaryDirectory()，绝不触碰用户 data/ 目录，
且不依赖 Windows 沙箱受限的 TestClient / socketpair。
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import httpx

from app.config import config
from app.logging_config import get_logger, setup_logging
from app.memory import database, repository
from app.memory.database import get_connection, init_db, reset_init_cache
from app.memory.repos import source_repo
from app.services import source_backup, source_index, source_storage
from app.tools import doc_parser, vault_importer, web_fetcher
from app.web import dependencies
from app.web.routers import graphs as graphs_router
from app.web.routers import sources as sources_router
from app.web.routers import system as system_router
from app.web.routers import workspace as workspace_router
from app.web.routers.common import ApiError
from app.web.server import create_app


_PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01"
    b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)
_PNG_1X1_ALT = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82"
)
_REAL_HTTPX_CLIENT = httpx.Client


def _run_coro_sync(coro):
    """Drive pure coroutines without spawning a ProactorEventLoop socketpair."""
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


class _FakeUploadFile:
    def __init__(self, filename: str, raw: bytes, content_type: str = "application/octet-stream"):
        self.filename = filename
        self.content_type = content_type
        self._raw = raw
        self._offset = 0

    async def read(self, size: int = -1) -> bytes:
        if size is None or size < 0:
            chunk = self._raw[self._offset :]
            self._offset = len(self._raw)
            return chunk
        chunk = self._raw[self._offset : self._offset + size]
        self._offset += len(chunk)
        return chunk


class _MockTransportClient:
    def __init__(self, handler):
        self._handler = handler

    def __call__(self, *args, **kwargs):
        kwargs.pop("trust_env", None)
        return _REAL_HTTPX_CLIENT(transport=httpx.MockTransport(self._handler), **kwargs)


class _IsolatedBackendMixin:
    def _init_isolated_env(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="knownexus-audit-fix-")
        self.addCleanup(self._tmp.cleanup)
        self.root = Path(self._tmp.name)
        self.data_dir = self.root / "data"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = self.data_dir / "learning_agent.db"

        self._orig_env = {
            k: os.environ.get(k)
            for k in (
                "KNOWNEXUS_DATA_DIR",
                "DATABASE_PATH",
                "KNOWNEXUS_LOG_DIR",
                "KNOWNEXUS_BACKUP_DIR",
                "KNOWNEXUS_SIDECAR_TOKEN",
            )
        }
        self._orig_db = config.DATABASE_PATH
        self._orig_data_dir = config.KNOWNEXUS_DATA_DIR
        self._orig_log_dir = config.KNOWNEXUS_LOG_DIR
        self._orig_token = config.SIDECAR_TOKEN

        self.addCleanup(self._restore_env)
        os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        os.environ.pop("DATABASE_PATH", None)
        os.environ.pop("KNOWNEXUS_LOG_DIR", None)
        os.environ.pop("KNOWNEXUS_BACKUP_DIR", None)
        os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)
        config.KNOWNEXUS_DATA_DIR = ""
        config.KNOWNEXUS_LOG_DIR = ""
        config.SIDECAR_TOKEN = ""
        config.DATABASE_PATH = str(self.db_path)
        reset_init_cache()
        init_db()

    def _restore_env(self) -> None:
        dependencies.close_graph_runtime()
        for key, value in self._orig_env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        config.DATABASE_PATH = self._orig_db
        config.KNOWNEXUS_DATA_DIR = self._orig_data_dir
        config.KNOWNEXUS_LOG_DIR = self._orig_log_dir
        config.SIDECAR_TOKEN = self._orig_token
        reset_init_cache()
        setup_logging(force_reconfigure=True)


class Audit1BackupNoteAttachmentsTests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def test_backup_includes_note_attachments_verifies_restores_and_blocks_zip_slip(self) -> None:
        source_storage.persist_source(
            source_type="TXT",
            source_name="doc.txt",
            title="备份附件测试",
            content="含图片附件的正文",
            raw=b"source-doc-bytes",
            original_filename="doc.txt",
            mime_type="text/plain",
        )
        stored_img_1 = workspace_router._store_image_attachment(_PNG_1X1, "a.png", "image/png")
        stored_img_2 = workspace_router._store_image_attachment(_PNG_1X1_ALT, "b.png", "image/png")
        att_names = sorted([stored_img_1["id"], stored_img_2["id"]])

        backup_dir = self.root / "backup-with-attachments"
        created = source_backup.create_backup(backup_dir, database_path=self.db_path)
        self.assertEqual(created["object_count"], 1)
        self.assertEqual(created["attachment_count"], 2)

        manifest = json.loads((backup_dir / "manifest.json").read_text(encoding="utf-8"))
        self.assertIn("note_attachments", manifest)
        self.assertEqual([item["name"] for item in manifest["note_attachments"]], att_names)

        report = source_backup.verify_backup(backup_dir)
        self.assertTrue(report["ok"], report["errors"])
        self.assertEqual(report["attachment_count"], 2)
        self.assertEqual(report["checked_files"], 4)  # db + 1 source object + 2 attachments

        # Tampering an attachment fails both verify and restore
        first_att = backup_dir / "note_attachments" / att_names[0]
        original_att_bytes = first_att.read_bytes()
        first_att.write_bytes(b"corrupted-png")
        bad_report = source_backup.verify_backup(backup_dir)
        self.assertFalse(bad_report["ok"])
        self.assertTrue(any("笔记附件" in err for err in bad_report["errors"]))
        with self.assertRaisesRegex(source_backup.BackupError, "笔记附件"):
            source_backup.restore_backup(backup_dir, self.root / "bad-restore")
        first_att.write_bytes(original_att_bytes)

        # Zip-slip path traversal inside manifest must be rejected
        manifest_path = backup_dir / "manifest.json"
        original_manifest_text = manifest_path.read_text(encoding="utf-8")
        tampered = json.loads(original_manifest_text)
        tampered["note_attachments"].append({
            "name": "../escape.png",
            "sha256": hashlib.sha256(_PNG_1X1).hexdigest(),
            "size": len(_PNG_1X1),
        })
        manifest_path.write_text(json.dumps(tampered, ensure_ascii=False, indent=2), encoding="utf-8")
        slip_report = source_backup.verify_backup(backup_dir)
        self.assertFalse(slip_report["ok"])
        with self.assertRaisesRegex(source_backup.BackupError, "笔记附件"):
            source_backup.restore_backup(backup_dir, self.root / "slip-restore")
        manifest_path.write_text(original_manifest_text, encoding="utf-8")

        # Isolated restore recovers note_attachments accurately
        restored_dir = self.root / "restored-isolated"
        restored = source_backup.restore_backup(backup_dir, restored_dir)
        self.assertEqual(restored["attachment_count"], 2)
        self.assertEqual((restored_dir / "note_attachments" / stored_img_1["id"]).read_bytes(), _PNG_1X1)
        self.assertEqual((restored_dir / "note_attachments" / stored_img_2["id"]).read_bytes(), _PNG_1X1_ALT)

        # prepare_restore_staging stages backup's note_attachments
        live_target = self.root / "live-data"
        live_target.mkdir()
        (live_target / "note_attachments").mkdir()
        (live_target / "note_attachments" / "stale_only_in_live.png").write_bytes(_PNG_1X1)
        staged = source_backup.prepare_restore_staging(backup_dir, live_target)
        staging_path = Path(staged["staging"])
        self.assertEqual(staged["attachment_count"], 2)
        self.assertTrue((staging_path / "note_attachments" / stored_img_1["id"]).is_file())
        self.assertFalse((staging_path / "note_attachments" / "stale_only_in_live.png").exists())

    def test_legacy_backup_without_note_attachments_preserves_existing_attachments(self) -> None:
        backup_dir = self.root / "legacy-backup"
        source_backup.create_backup(backup_dir, database_path=self.db_path)

        # Strip note_attachments field and directory to emulate a pre-fix legacy backup
        manifest_path = backup_dir / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest.pop("note_attachments", None)
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        legacy_att_dir = backup_dir / "note_attachments"
        if legacy_att_dir.exists():
            legacy_att_dir.rmdir()

        report = source_backup.verify_backup(backup_dir)
        self.assertTrue(report["ok"], report["errors"])

        # Existing live data_dir has note_attachments/ and secrets/ that MUST be preserved
        existing_att = workspace_router._store_image_attachment(_PNG_1X1, "keep.png", "image/png")
        secrets_dir = self.data_dir / "secrets"
        secrets_dir.mkdir(exist_ok=True)
        (secrets_dir / "vault.key").write_bytes(b"vault-secret")

        staged = source_backup.prepare_restore_staging(backup_dir, self.data_dir)
        staging_path = Path(staged["staging"])
        self.assertEqual((staging_path / "note_attachments" / existing_att["id"]).read_bytes(), _PNG_1X1)
        self.assertEqual((staging_path / "secrets" / "vault.key").read_bytes(), b"vault-secret")

    def test_restore_staging_preserves_desktop_shell_configs_and_model_vault_decryption(self) -> None:
        from app.services import model_profiles

        old_data_dir_env = os.environ.get("KNOWNEXUS_DATA_DIR")
        old_vault_key_env = os.environ.get("MODEL_VAULT_KEY")
        old_vault_key_cfg = config.MODEL_VAULT_KEY
        old_db_path = config.DATABASE_PATH
        try:
            # Desktop mode stores vault.key inside KNOWNEXUS_DATA_DIR/secrets/vault.key.
            os.environ["KNOWNEXUS_DATA_DIR"] = str(self.data_dir)
            os.environ.pop("MODEL_VAULT_KEY", None)
            config.MODEL_VAULT_KEY = ""
            profile = model_profiles.add_model_profile(
                "DeepSeek 恢复验收",
                "deepseek",
                "deepseek-chat",
                "sk-restore-integrity-check-998877",
                None,
            )
            model_profiles.select_model_profile(profile["id"])

            # Seed desktop shell config files co-located inside default Windows AppData directory.
            (self.data_dir / "preferences.json").write_text('{"closeAction":"tray"}\n', encoding="utf-8")
            (self.data_dir / "window-state.json").write_text('{"main":{"width":1440}}\n', encoding="utf-8")
            (self.data_dir / "recent.json").write_text('[{"title":"sample.pdf"}]\n', encoding="utf-8")

            backup_dir = self.root / "full-backup-with-vault"
            source_backup.create_backup(backup_dir, database_path=self.db_path)

            # Stage restore and simulate atomic swap onto live data_dir.
            staged = source_backup.prepare_restore_staging(backup_dir, self.data_dir)
            staging_path = Path(staged["staging"])
            self.assertEqual((staging_path / "preferences.json").read_text(encoding="utf-8"), '{"closeAction":"tray"}\n')
            self.assertEqual((staging_path / "window-state.json").read_text(encoding="utf-8"), '{"main":{"width":1440}}\n')
            self.assertEqual((staging_path / "recent.json").read_text(encoding="utf-8"), '[{"title":"sample.pdf"}]\n')
            self.assertTrue((staging_path / "secrets" / "vault.key").is_file())

            # Simulate Sidecar restart against the restored staging directory with cleared in-memory key.
            os.environ["KNOWNEXUS_DATA_DIR"] = str(staging_path)
            config.DATABASE_PATH = str(staging_path / "learning_agent.db")
            config.MODEL_VAULT_KEY = ""
            os.environ.pop("MODEL_VAULT_KEY", None)
            provider, model, api_key, _endpoint = model_profiles.active_model_configuration()
            self.assertEqual(provider, "deepseek")
            self.assertEqual(model, "deepseek-chat")
            self.assertEqual(api_key, "sk-restore-integrity-check-998877")

            # Cross-machine / mismatched vault.key must fail cleanly without crashing list_model_profiles.
            from cryptography.fernet import Fernet
            (staging_path / "secrets" / "vault.key").write_text(
                Fernet.generate_key().decode("ascii") + "\n", encoding="utf-8"
            )
            config.MODEL_VAULT_KEY = ""
            os.environ.pop("MODEL_VAULT_KEY", None)
            listed = model_profiles.list_model_profiles()
            self.assertEqual(listed["active_id"], profile["id"])
            self.assertFalse(model_profiles.model_available())
            with self.assertRaisesRegex(model_profiles.ModelProfileError, "密钥无法解密"):
                model_profiles.active_model_configuration()
        finally:
            if old_data_dir_env is None:
                os.environ.pop("KNOWNEXUS_DATA_DIR", None)
            else:
                os.environ["KNOWNEXUS_DATA_DIR"] = old_data_dir_env
            if old_vault_key_env is None:
                os.environ.pop("MODEL_VAULT_KEY", None)
            else:
                os.environ["MODEL_VAULT_KEY"] = old_vault_key_env
            config.DATABASE_PATH = old_db_path
            config.MODEL_VAULT_KEY = old_vault_key_cfg

    def test_diagnostics_log_tail_redacts_all_credential_patterns(self) -> None:
        log_dir = self.root / "diag-logs"
        log_dir.mkdir(exist_ok=True)
        (log_dir / "backend.log").write_text(
            "\n".join([
                "2026-12-27 INFO startup complete on 127.0.0.1:43122",
                "2026-12-27 DEBUG X-KnowNexus-Token: deadbeef123456",
                "2026-12-27 DEBUG Authorization: Bearer secret-jwt-token",
                "2026-12-27 DEBUG key=sk-ant-1234567890abcdef",
                "2026-12-27 DEBUG MODEL_VAULT_KEY=abc123",
                "2026-12-27 DEBUG encrypted=gAAAAABnTestFernetTokenPayload1234567890",
                "2026-12-27 DEBUG proxy=https://alice:hunter2@proxy.local:8080",
                "2026-12-27 DEBUG password=my-secret-pass",
                "2026-12-27 INFO galaxy snapshot ready (408 concepts)",
            ]),
            encoding="utf-8",
        )
        lines = system_router._read_sanitized_log_tail(log_dir, max_lines=50)
        self.assertEqual(lines[0], "2026-12-27 INFO startup complete on 127.0.0.1:43122")
        self.assertEqual(lines[-1], "2026-12-27 INFO galaxy snapshot ready (408 concepts)")
        for redacted_line in lines[1:-1]:
            self.assertEqual(redacted_line, "[已脱敏：该日志行包含令牌或密钥字段]")


class Audit2SqliteInitCacheAndWalTests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def test_connection_pragmas_single_init_skips_write_lock_and_reinitializes_after_delete(self) -> None:
        # Fresh DB path before init_db: get_connection sets busy_timeout/FK/synchronous without forcing WAL
        fresh_db = self.root / "fresh-pragma.db"
        with closing(get_connection(fresh_db)) as conn:
            self.assertEqual(conn.execute("PRAGMA busy_timeout").fetchone()[0], 15000)
            self.assertEqual(conn.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA synchronous").fetchone()[0], 1)  # NORMAL == 1
            self.assertNotEqual(str(conn.execute("PRAGMA journal_mode").fetchone()[0]).lower(), "wal")

        # init_db switches journal_mode to WAL
        init_db(fresh_db)
        with closing(get_connection(fresh_db)) as conn:
            self.assertEqual(str(conn.execute("PRAGMA journal_mode").fetchone()[0]).lower(), "wal")

        # While a writer holds BEGIN IMMEDIATE, repeat init_db() must return immediately (no write lock!)
        writer = get_connection(fresh_db)
        try:
            writer.execute("BEGIN IMMEDIATE")
            init_db(fresh_db)  # Would fail/block if it tried BEGIN IMMEDIATE or journal_mode=WAL
            writer.rollback()
        finally:
            writer.close()

        # Deleting DB file at same path must trigger clean re-initialization
        for suffix in ("", "-wal", "-shm"):
            Path(f"{fresh_db}{suffix}").unlink(missing_ok=True)
        init_db(fresh_db)
        with closing(get_connection(fresh_db)) as conn:
            tables = {row["name"] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            self.assertIn("source_documents", tables)

        # reset_init_cache forces re-running DDL check on next init_db
        reset_init_cache(fresh_db)
        with patch.object(database, "_ensure_source_index_fts", wraps=database._ensure_source_index_fts) as spy:
            init_db(fresh_db)
            self.assertEqual(spy.call_count, 1)
            init_db(fresh_db)
            self.assertEqual(spy.call_count, 1)


class Audit5And22StorageMigrationAndShutdownTests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def test_web_storage_migration_uses_sqlite_backup_and_closes_graph_runtime(self) -> None:
        # Write live data in WAL mode plus objects, attachments, and secrets
        source_storage.persist_source(
            source_type="TXT",
            source_name="migrate.txt",
            title="迁移测试资料",
            content="通过 sqlite3.backup 安全迁移的正文。",
            raw=b"migrate-original-bytes",
            original_filename="migrate.txt",
            mime_type="text/plain",
        )
        img = workspace_router._store_image_attachment(_PNG_1X1, "m.png", "image/png")
        secrets_dir = self.data_dir / "secrets"
        secrets_dir.mkdir(exist_ok=True)
        (secrets_dir / "vault.key").write_bytes(b"secret-key-data")

        # Simulate an active SqliteSaver long-lived connection cached in dependencies
        fake_conn = MagicMock()
        fake_cp = SimpleNamespace(conn=fake_conn)
        dependencies._checkpointer = fake_cp
        dependencies._graph = SimpleNamespace(checkpointer=fake_cp)

        new_data_dir = self.root / "migrated-data"
        fake_cfg_file = self.root / "storage_paths.json"
        with patch.object(system_router, "_storage_paths_config_file", return_value=fake_cfg_file):
            resp = system_router.update_storage_paths(
                system_router.StoragePathsUpdateRequest(
                    data_dir=str(new_data_dir),
                    migrate_existing=True,
                )
            )
        self.assertTrue(resp["ok"])
        self.assertTrue(resp["data"]["migrated"])
        fake_conn.close.assert_called_once()
        self.assertIsNone(dependencies._graph)

        migrated_db = new_data_dir / "learning_agent.db"
        self.assertTrue(migrated_db.is_file())
        with closing(sqlite3.connect(migrated_db)) as conn:
            self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            titles = [r[0] for r in conn.execute("SELECT title FROM source_documents").fetchall()]
            self.assertIn("迁移测试资料", titles)
        self.assertTrue((new_data_dir / "note_attachments" / img["id"]).is_file())
        self.assertTrue((new_data_dir / "secrets" / "vault.key").is_file())
        self.assertTrue(any((new_data_dir / "source_objects").iterdir()))

    def test_system_shutdown_closes_graph_runtime_before_wal_checkpoint(self) -> None:
        os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = "shutdown-test-token"
        events: list[str] = []

        class _TrackedConn:
            def close(self) -> None:
                events.append("close_checkpointer")

        fake_cp = SimpleNamespace(conn=_TrackedConn())
        dependencies._checkpointer = fake_cp
        dependencies._graph = SimpleNamespace(checkpointer=fake_cp)

        real_get_conn = system_router.get_connection

        def _tracked_get_conn(*args, **kwargs):
            events.append("open_checkpoint_conn")
            return real_get_conn(*args, **kwargs)

        callback_fired = threading.Event()
        from app.web.sidecar import register_shutdown_callback

        register_shutdown_callback(callback_fired.set)
        self.addCleanup(register_shutdown_callback, None)

        with patch.object(system_router, "get_connection", side_effect=_tracked_get_conn):
            resp = system_router.system_shutdown()

        self.assertTrue(resp["ok"])
        self.assertTrue(resp["data"]["wal_checkpointed"])
        self.assertIsNone(dependencies._graph)
        self.assertEqual(events[:2], ["close_checkpointer", "open_checkpoint_conn"])
        self.assertTrue(callback_fired.wait(timeout=2.0))


class Audit11And13ParseSourceAndUploadTests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def test_derive_pasted_text_title_rules(self) -> None:
        self.assertEqual(
            graphs_router._derive_pasted_text_title("# Checkpointers\n\nBody text"),
            "Checkpointers",
        )
        self.assertEqual(
            graphs_router._derive_pasted_text_title("> **重要** `代码` 说明\n下一行"),
            "重要 代码 说明",
        )
        long_line = "这是一个超过四十八个字符的粘贴测试段落用来验证自动标题提炼会被正确截断到四十八字以内并且保持整洁"
        derived = graphs_router._derive_pasted_text_title(long_line)
        self.assertEqual(len(derived), 48)
        self.assertEqual(
            graphs_router._derive_pasted_text_title("   ---\n***\n```\ncode\n```"),
            "粘贴文本",
        )
        explicit_long = "标题" * 60
        explicit = graphs_router._derive_pasted_text_title("正文", explicit_long)
        self.assertEqual(len(explicit), 80)

    def test_parse_text_validation_auto_title_threadpool_and_no_duplicate_index(self) -> None:
        threadpool_targets: list[str] = []

        async def _sync_threadpool(fn, *args, **kwargs):
            threadpool_targets.append(getattr(fn, "__name__", str(fn)))
            return fn(*args, **kwargs)

        # Reject blank text
        with self.assertRaises(ApiError) as blank_err:
            _run_coro_sync(graphs_router.parse_source(file=None, url=None, text="   \n\t  ", title=None, persist=True))
        self.assertEqual(blank_err.exception.status, 400)
        self.assertIn("不能为空", blank_err.exception.message)

        # Reject oversized text (> 10MB)
        with self.assertRaises(ApiError) as big_err:
            _run_coro_sync(
                graphs_router.parse_source(
                    file=None,
                    url=None,
                    text="a" * (graphs_router.MAX_PASTED_TEXT_BYTES + 1),
                    title=None,
                    persist=True,
                )
            )
        self.assertEqual(big_err.exception.status, 400)
        self.assertIn("10MB", big_err.exception.message)

        # Valid markdown text: auto title, threadpool persist_source, and single ensure_source_index call
        with (
            patch.object(graphs_router, "run_in_threadpool", side_effect=_sync_threadpool),
            patch.object(source_index, "ensure_source_index", wraps=source_index.ensure_source_index) as idx_spy,
        ):
            res = _run_coro_sync(
                graphs_router.parse_source(
                    file=None,
                    url=None,
                    text="# LangGraph Checkpointers\n\nPersistence keeps state across super-steps.",
                    title=None,
                    persist=True,
                )
            )
        self.assertTrue(res["ok"])
        data = res["data"]
        self.assertEqual(data["source_name"], "LangGraph Checkpointers")
        self.assertEqual(data["index_state"]["status"], "ready")
        self.assertTrue(data["index_state"]["active_matches_current"])
        self.assertEqual(idx_spy.call_count, 1)
        self.assertIn("persist_source", threadpool_targets)

        saved_source = repository.get_source(data["source_id"])
        self.assertEqual(saved_source["title"], "LangGraph Checkpointers")

        # Explicit title overrides auto-extraction
        with patch.object(graphs_router, "run_in_threadpool", side_effect=_sync_threadpool):
            custom = _run_coro_sync(
                graphs_router.parse_source(
                    file=None,
                    url=None,
                    text="# Ignored Heading\nBody",
                    title="  自定义粘贴标题  ",
                    persist=True,
                )
            )
        self.assertEqual(custom["data"]["source_name"], "自定义粘贴标题")
        self.assertEqual(repository.get_source(custom["data"]["source_id"])["title"], "自定义粘贴标题")

    def test_upload_rejects_unsupported_binary_suffix_and_preserves_code_display_name(self) -> None:
        async def _sync_threadpool(fn, *args, **kwargs):
            return fn(*args, **kwargs)

        for bad_name in ("sheet.xlsx", "deck.pptx", "archive.zip", "binary.exe"):
            self.assertIsNotNone(graphs_router._validate_upload(bad_name, b"PK\x03\x04dummy"))
            fake_file = _FakeUploadFile(bad_name, b"PK\x03\x04dummy")
            with self.assertRaises(ApiError) as err:
                _run_coro_sync(graphs_router.parse_source(file=fake_file, persist=True))
            self.assertEqual(err.exception.status, 400)
            self.assertIn("不支持的文件格式", err.exception.message)

        # Code file upload uses display_name (not temp UUID) in H1 heading and survives reparse
        py_bytes = b"def add(a, b):\n    return a + b\n"
        py_file = _FakeUploadFile("solver.py", py_bytes, "text/x-python")
        with patch.object(graphs_router, "run_in_threadpool", side_effect=_sync_threadpool):
            uploaded = _run_coro_sync(graphs_router.parse_source(file=py_file, persist=True))
        self.assertTrue(uploaded["ok"])
        data = uploaded["data"]
        self.assertTrue(data["content"].startswith("# solver.py\n\n```python"))
        self.assertEqual(data["source_name"], "solver")

        reparsed = sources_router.reparse_source_version(data["source_id"], data["version_id"])
        self.assertTrue(reparsed["ok"])
        self.assertTrue(reparsed["data"]["version"]["parsed_content"].startswith("# solver.py\n\n```python"))

        # Staged code import also uses original display_name and avoids duplicate ensure_source_index
        inbox = self.data_dir / "inbox"
        inbox.mkdir(parents=True, exist_ok=True)
        (inbox / "staged_uuid999.py").write_bytes(b"def mul(a, b):\n    return a * b\n")
        from app.web.schemas import ImportStagedRequest

        with patch.object(source_index, "ensure_source_index", wraps=source_index.ensure_source_index) as staged_spy:
            staged_resp = sources_router.import_staged_source(
                ImportStagedRequest(staged_id="staged_uuid999.py", original_name="math_ops.py")
            )
        self.assertTrue(staged_resp["ok"])
        self.assertEqual(staged_spy.call_count, 1)
        staged_ver = repository.get_version(staged_resp["data"]["version_id"])
        self.assertTrue(staged_ver["parsed_content"].startswith("# math_ops.py\n\n```python"))

        # URL branch also persists via run_in_threadpool and avoids duplicate indexing
        url_targets: list[str] = []

        async def _track_url_pool(fn, *args, **kwargs):
            url_targets.append(getattr(fn, "__name__", str(fn)))
            return fn(*args, **kwargs)

        with (
            patch.object(graphs_router, "is_internal_url", return_value=False),
            patch.object(graphs_router, "run_in_threadpool", side_effect=_track_url_pool),
            patch("app.tools.web_fetcher.fetch_url", return_value={"title": "Doc", "content": "URL body text", "url": "https://example.com/doc"}),
            patch.object(source_index, "ensure_source_index", wraps=source_index.ensure_source_index) as url_idx_spy,
        ):
            url_resp = _run_coro_sync(
                graphs_router.parse_source(
                    file=None,
                    url="https://example.com/doc",
                    text=None,
                    title=None,
                    persist=True,
                )
            )
        self.assertTrue(url_resp["ok"])
        self.assertIn("persist_source", url_targets)
        self.assertEqual(url_idx_spy.call_count, 1)


class Audit12VaultLocalImagesTests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def test_vault_import_ingests_relative_md_images_and_blocks_root_escape(self) -> None:
        outside_img = self.root / "secret_outside.png"
        outside_img.write_bytes(_PNG_1X1_ALT)

        vault = self.root / "my-vault"
        (vault / "docs" / "images").mkdir(parents=True)
        (vault / "docs" / "images" / "arch.png").write_bytes(_PNG_1X1)
        md_file = vault / "docs" / "guide.md"
        md_file.write_text(
            "# Vault Guide\n\n![Inside](./images/arch.png)\n\n![Outside](../../secret_outside.png)\n",
            encoding="utf-8",
        )

        with patch.object(source_index, "ensure_source_index", wraps=source_index.ensure_source_index) as idx_spy:
            report = vault_importer.import_vault(str(vault), generate_graphs=False)

        self.assertEqual(report["imported"], 1)
        self.assertEqual(report["errors"], [])
        self.assertEqual(idx_spy.call_count, 1)

        sources = repository.list_sources(limit=10)
        self.assertEqual(len(sources), 1)
        version = repository.get_version(sources[0]["latest_version_id"])
        content = version["parsed_content"]
        expected_hash = hashlib.sha256(_PNG_1X1).hexdigest()
        self.assertIn(f"![Inside](/api/v1/workspace/attachments/{expected_hash}.png)", content)
        # Path escaping above vault root MUST NOT be ingested
        self.assertIn("![Outside](../../secret_outside.png)", content)
        attachments = list((self.data_dir / "note_attachments").glob("*.png"))
        self.assertEqual([p.name for p in attachments], [f"{expected_hash}.png"])

        # Direct parse_document with asset_root also respects containment
        direct = doc_parser.parse_document(
            str(md_file),
            asset_base_dir=md_file.parent,
            asset_root=vault,
            display_name="guide.md",
        )
        self.assertIn(f"/api/v1/workspace/attachments/{expected_hash}.png", direct["content"])
        self.assertIn("../../secret_outside.png", direct["content"])


class Audit20PurgeCleansFtsAndOrphansTests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def _fts_count_for_version(self, version_id: str) -> int:
        with closing(get_connection()) as conn:
            return int(
                conn.execute(
                    "SELECT COUNT(*) FROM source_index_fts WHERE source_version_id = ?",
                    (version_id,),
                ).fetchone()[0]
            )

    def test_purge_source_and_version_clean_fts5_and_orphan_objects(self) -> None:
        unique_bytes = b"unique document alpha bytes"
        shared_bytes = b"shared binary beta bytes"

        s_a = source_storage.persist_source(
            source_type="TXT",
            source_name="alpha.txt",
            title="Alpha",
            content="alpha unique searchable content",
            raw=unique_bytes,
            original_filename="alpha.txt",
        )
        s_b = source_storage.persist_source(
            source_type="TXT",
            source_name="beta1.txt",
            title="Beta 1",
            content="beta shared searchable content one",
            raw=shared_bytes,
            original_filename="beta1.txt",
        )
        s_c = source_storage.persist_source(
            source_type="TXT",
            source_name="beta2.txt",
            title="Beta 2",
            content="beta shared searchable content two",
            raw=shared_bytes,
            original_filename="beta2.txt",
        )

        obj_a = source_storage.object_path(s_a["version"]["object_key"])
        obj_shared = source_storage.object_path(s_b["version"]["object_key"])
        self.assertEqual(s_b["version"]["object_key"], s_c["version"]["object_key"])
        self.assertIsNotNone(obj_a)
        self.assertIsNotNone(obj_shared)
        self.assertGreater(self._fts_count_for_version(s_a["version"]["id"]), 0)
        self.assertGreater(self._fts_count_for_version(s_b["version"]["id"]), 0)
        self.assertGreater(self._fts_count_for_version(s_c["version"]["id"]), 0)

        def mark_deleted(source_id):
            self.assertTrue(source_repo.archive_source(source_id))
            self.assertFalse(source_repo.purge_archived_source(source_id))
            with closing(get_connection()) as conn:
                conn.execute("UPDATE source_documents SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?", (source_id,))
                conn.commit()

        # Purge A: FTS5 cleaned AND unique disk object removed
        mark_deleted(s_a["source"]["id"])
        self.assertTrue(source_repo.purge_archived_source(s_a["source"]["id"]))
        self.assertEqual(self._fts_count_for_version(s_a["version"]["id"]), 0)
        self.assertFalse(obj_a.exists())

        # Purge B: FTS5 cleaned for B, but shared object MUST stay for C
        mark_deleted(s_b["source"]["id"])
        self.assertTrue(source_repo.purge_archived_source(s_b["source"]["id"]))
        self.assertEqual(self._fts_count_for_version(s_b["version"]["id"]), 0)
        self.assertTrue(obj_shared.exists())

        # Purge expired C: FTS5 cleaned AND shared object now removed (refcount == 0)
        mark_deleted(s_c["source"]["id"])
        with closing(get_connection()) as conn:
            conn.execute(
                "UPDATE source_documents SET deleted_at = ? WHERE id = ?",
                ("2020-01-01 00:00:00", s_c["source"]["id"]),
            )
            conn.commit()
        purged_count = source_repo.purge_expired_archived_sources("2025-01-01 00:00:00")
        self.assertEqual(purged_count, 1)
        self.assertEqual(self._fts_count_for_version(s_c["version"]["id"]), 0)
        self.assertFalse(obj_shared.exists())

        # Single version permanent delete also cleans FTS5 and unreferenced object
        s_d = source_storage.persist_source(
            source_type="TXT",
            source_name="delta.txt",
            title="Delta",
            content="delta version delete content",
            raw=b"delta-only-bytes",
            original_filename="delta.txt",
        )
        obj_d = source_storage.object_path(s_d["version"]["object_key"])
        self.assertIsNotNone(obj_d)
        self.assertTrue(source_repo.delete_source_version(s_d["version"]["id"]))
        self.assertEqual(self._fts_count_for_version(s_d["version"]["id"]), 0)
        self.assertFalse(obj_d.exists())


class Audit21LoggingAndSanitized500Tests(_IsolatedBackendMixin, unittest.TestCase):
    def setUp(self) -> None:
        self._init_isolated_env()

    def test_app_namespace_logging_and_sanitized_500_handler(self) -> None:
        os.environ["KNOWNEXUS_DATA_DIR"] = str(self.data_dir)
        config.KNOWNEXUS_DATA_DIR = str(self.data_dir)
        root_logger = setup_logging(level=logging.INFO, force_reconfigure=True)

        app_mod_logger = logging.getLogger("app.audit.probe")
        la_mod_logger = get_logger("audit_probe")
        app_mod_logger.info("audit-app-namespace-marker")
        la_mod_logger.info("audit-la-namespace-marker")

        for handler in root_logger.handlers:
            handler.flush()

        log_file = self.data_dir.resolve() / "logs" / "backend.log"
        self.assertTrue(log_file.is_file())
        log_text = log_file.read_text(encoding="utf-8")
        self.assertEqual(log_text.count("audit-app-namespace-marker"), 1)
        self.assertEqual(log_text.count("audit-la-namespace-marker"), 1)

        # Invoke FastAPI's registered unhandled 500 exception handler directly (no TestClient socketpair)
        app = create_app()
        handler_500 = app.exception_handlers[Exception]
        fake_request = SimpleNamespace(method="GET", url=SimpleNamespace(path="/api/v1/boom"))
        try:
            raise RuntimeError("secret-db-password-leak-xyz")
        except RuntimeError as boom:
            response = _run_coro_sync(handler_500(fake_request, boom))

        self.assertEqual(response.status_code, 500)
        payload = json.loads(response.body.decode("utf-8"))
        self.assertFalse(payload["ok"])
        self.assertIsNone(payload["data"])
        self.assertIn("错误编号：", payload["error"])
        self.assertNotIn("secret-db-password-leak-xyz", payload["error"])

        for handler in root_logger.handlers:
            handler.flush()
        updated_log = log_file.read_text(encoding="utf-8")
        self.assertIn("Unhandled API error [", updated_log)
        self.assertIn("secret-db-password-leak-xyz", updated_log)


class Audit23ImageProxyCacheAndSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        web_fetcher.clear_remote_image_cache()
        self.addCleanup(web_fetcher.clear_remote_image_cache)

    def test_fetch_remote_image_lru_cache_ttl_size_limit_and_time_budget(self) -> None:
        calls = 0

        def png_handler(request: httpx.Request) -> httpx.Response:
            nonlocal calls
            calls += 1
            return httpx.Response(200, headers={"Content-Type": "image/png"}, content=_PNG_1X1, request=request)

        now_holder = [1000.0]

        with (
            patch("app.tools.web_fetcher.is_internal_url", return_value=False),
            patch("httpx.Client", side_effect=_MockTransportClient(png_handler)),
            patch("app.tools.web_fetcher.time.monotonic", side_effect=lambda: now_holder[0]),
        ):
            raw1, mime1 = web_fetcher.fetch_remote_image("https://cdn.example.com/img/cache-hit.png")
            raw2, mime2 = web_fetcher.fetch_remote_image("https://cdn.example.com/img/cache-hit.png")
            self.assertEqual((raw1, mime1), (_PNG_1X1, "image/png"))
            self.assertEqual((raw2, mime2), (_PNG_1X1, "image/png"))
            self.assertEqual(calls, 1)

            # Advance past 300s TTL -> refetches
            now_holder[0] += 301.0
            web_fetcher.fetch_remote_image("https://cdn.example.com/img/cache-hit.png")
            self.assertEqual(calls, 2)

            # Oversized payload (> _IMAGE_CACHE_MAX_ITEM_BYTES) must NOT be cached
            with patch.object(web_fetcher, "_IMAGE_CACHE_MAX_ITEM_BYTES", 10):
                web_fetcher.fetch_remote_image("https://cdn.example.com/img/too-large-to-cache.png")
                web_fetcher.fetch_remote_image("https://cdn.example.com/img/too-large-to-cache.png")
            self.assertEqual(calls, 4)

        # Total monotonic time budget enforcement: when budget is exhausted after initial 403, stops immediately
        budget_clock = iter([2000.0, 2000.1, 2000.2, 2000.3, 2020.0, 2020.1])

        def slow_403_handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(403, request=request)

        with (
            patch("app.tools.web_fetcher.is_internal_url", return_value=False),
            patch("httpx.Client", side_effect=_MockTransportClient(slow_403_handler)),
            patch("app.tools.web_fetcher.time.monotonic", side_effect=lambda: next(budget_clock, 2025.0)),
        ):
            with self.assertRaises(TimeoutError):
                web_fetcher.fetch_remote_image("https://cdn.example.com/img/slow-403.png")

    def test_workspace_image_proxy_headers_for_bitmap_and_svg(self) -> None:
        with patch("app.tools.web_fetcher.fetch_remote_image", return_value=(_PNG_1X1, "image/png")):
            png_resp = workspace_router.workspace_proxy_remote_image(url="https://cdn.example.com/a.png")
        self.assertEqual(png_resp.media_type, "image/png")
        self.assertEqual(png_resp.headers.get("cache-control"), "private, max-age=300")
        self.assertEqual(png_resp.headers.get("x-content-type-options"), "nosniff")
        self.assertNotIn("content-security-policy", png_resp.headers)

        svg_bytes = b'<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'
        with patch("app.tools.web_fetcher.fetch_remote_image", return_value=(svg_bytes, "image/svg+xml")):
            svg_resp = workspace_router.workspace_proxy_remote_image(url="https://cdn.example.com/diagram.svg")
        self.assertEqual(svg_resp.media_type, "image/svg+xml")
        self.assertEqual(svg_resp.headers.get("cache-control"), "private, max-age=300")
        self.assertEqual(svg_resp.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(svg_resp.headers.get("content-security-policy"), "default-src 'none'; sandbox")


if __name__ == "__main__":
    unittest.main()
