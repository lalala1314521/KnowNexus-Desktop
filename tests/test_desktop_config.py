"""桌面端用户数据目录、密钥保险库隔离与持久化日志契约测试。"""

from __future__ import annotations

import logging
import os
import tempfile
import unittest
from pathlib import Path

from app.config import (
    PROJECT_ROOT,
    config,
    is_sidecar_mode,
    resolve_data_dir,
    resolve_database_path,
    resolve_log_dir,
    resolve_vault_key_path,
)
from app.logging_config import get_logger, setup_logging
from app.services import model_profiles, source_storage


class DesktopConfigContractTests(unittest.TestCase):
    def setUp(self) -> None:
        self._orig_env = {
            key: os.environ.get(key)
            for key in (
                "KNOWNEXUS_DATA_DIR",
                "DATABASE_PATH",
                "MODEL_VAULT_KEY",
                "KNOWNEXUS_SIDECAR_TOKEN",
            )
        }
        self._orig_db_path = config.DATABASE_PATH
        self._orig_vault_key = config.MODEL_VAULT_KEY
        self._orig_sidecar_token = config.SIDECAR_TOKEN
        self._orig_data_dir = config.KNOWNEXUS_DATA_DIR

    def tearDown(self) -> None:
        for key, value in self._orig_env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        config.DATABASE_PATH = self._orig_db_path
        config.MODEL_VAULT_KEY = self._orig_vault_key
        config.SIDECAR_TOKEN = self._orig_sidecar_token
        config.KNOWNEXUS_DATA_DIR = self._orig_data_dir
        setup_logging(force_reconfigure=True)

    def test_resolve_paths_prefer_explicit_database_then_data_dir_then_default(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "KnowNexusData"
            os.environ["KNOWNEXUS_DATA_DIR"] = str(data_dir)
            os.environ.pop("DATABASE_PATH", None)

            self.assertEqual(resolve_data_dir(), data_dir.resolve())
            self.assertEqual(resolve_database_path(), data_dir.resolve() / "learning_agent.db")
            self.assertEqual(resolve_vault_key_path(), data_dir.resolve() / "secrets" / "vault.key")
            self.assertEqual(resolve_log_dir(), data_dir.resolve() / "logs")

            custom_db = Path(tmp) / "custom.db"
            os.environ["DATABASE_PATH"] = str(custom_db)
            self.assertEqual(resolve_database_path(), custom_db)

            os.environ.pop("KNOWNEXUS_DATA_DIR", None)
            os.environ.pop("DATABASE_PATH", None)
            self.assertIsNone(resolve_data_dir())
            self.assertIsNone(resolve_log_dir())
            self.assertEqual(resolve_database_path(), PROJECT_ROOT / "data" / "learning_agent.db")

    def test_vault_key_stored_in_data_dir_secrets_without_mutating_project_env(self) -> None:
        env_path = PROJECT_ROOT / ".env"
        env_before = env_path.read_text(encoding="utf-8") if env_path.exists() else None

        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "desktop-vault"
            os.environ["KNOWNEXUS_DATA_DIR"] = str(data_dir)
            os.environ.pop("MODEL_VAULT_KEY", None)
            config.DATABASE_PATH = str(data_dir / "learning_agent.db")
            config.MODEL_VAULT_KEY = ""

            fernet_writer = model_profiles._fernet(create_if_missing=True)
            token = fernet_writer.encrypt(b"sk-test-secret-123")

            vault_file = data_dir.resolve() / "secrets" / "vault.key"
            self.assertTrue(vault_file.is_file(), "vault.key must be written into KNOWNEXUS_DATA_DIR/secrets")

            # Simulate restart: clear in-memory and env key, verify reload from vault.key
            config.MODEL_VAULT_KEY = ""
            os.environ.pop("MODEL_VAULT_KEY", None)
            fernet_reader = model_profiles._fernet(create_if_missing=False)
            self.assertEqual(fernet_reader.decrypt(token), b"sk-test-secret-123")

        env_after = env_path.read_text(encoding="utf-8") if env_path.exists() else None
        self.assertEqual(env_before, env_after, "Desktop vault creation must never modify PROJECT_ROOT/.env")

    def test_rotating_file_log_and_source_object_dir_follow_data_dir(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "desktop-logs"
            os.environ["KNOWNEXUS_DATA_DIR"] = str(data_dir)
            config.DATABASE_PATH = str(data_dir / "learning_agent.db")

            self.assertEqual(source_storage._object_dir(), data_dir / "source_objects")

            root_logger = setup_logging(level=logging.INFO, force_reconfigure=True)
            child = get_logger("desktop_test")
            child.info("desktop-sidecar-log-check")
            for handler in root_logger.handlers:
                handler.flush()

            log_file = data_dir.resolve() / "logs" / "backend.log"
            self.assertTrue(log_file.is_file())
            self.assertIn("desktop-sidecar-log-check", log_file.read_text(encoding="utf-8"))

            # Close file handlers before TemporaryDirectory cleanup on Windows
            os.environ.pop("KNOWNEXUS_DATA_DIR", None)
            setup_logging(force_reconfigure=True)

    def test_is_sidecar_mode_reflects_token(self) -> None:
        os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)
        config.SIDECAR_TOKEN = ""
        self.assertFalse(is_sidecar_mode())

        os.environ["KNOWNEXUS_SIDECAR_TOKEN"] = "deadbeef"
        self.assertTrue(is_sidecar_mode())


if __name__ == "__main__":
    unittest.main()
