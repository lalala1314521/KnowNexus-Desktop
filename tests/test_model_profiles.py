"""Model settings and secret handling in an isolated database."""

import asyncio
import json
import os
import sqlite3
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import httpx
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from langchain_core.messages import HumanMessage

from app.config import config
from app.services.llm import get_llm
from app.services.model_profiles import active_model_configuration, active_model_credentials, model_available
from app.services.moonshot_responses import MoonshotResponseError, MoonshotResponses
from app.web.server import app


class ModelProfileApiTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.directory.name, "profiles.db")
        self.patches = [
            patch.object(config, "DATABASE_PATH", self.path),
            patch.object(config, "MODEL_VAULT_KEY", Fernet.generate_key().decode("ascii")),
            patch.object(config, "MOONSHOT_API_KEY", "env-moonshot-test"),
            patch.object(config, "DEEPSEEK_API_KEY", "env-deepseek-test"),
        ]
        for item in self.patches:
            item.start()
        self.client = TestClient(app)

    def tearDown(self):
        for item in reversed(self.patches):
            item.stop()
        self.directory.cleanup()

    def test_add_select_replace_delete_key_never_returns_plaintext(self):
        initial = self.client.get("/api/v1/models").json()["data"]
        self.assertEqual(len(initial["profiles"]), 2)
        created = self.client.post("/api/v1/models", json={
            "label": "评测 Kimi", "provider": "moonshot", "model": "kimi-k3",
            "api_key": "test-secret-A",
        })
        self.assertEqual(created.status_code, 200)
        profile_id = created.json()["data"]["id"]
        self.assertNotIn("test-secret-A", created.text)
        self.assertNotIn("test-secret-A", self.client.get("/api/v1/models").text)
        with open(self.path, "rb") as handle:
            self.assertNotIn(b"test-secret-A", handle.read())

        selected = self.client.post(f"/api/v1/models/{profile_id}/select")
        self.assertEqual(selected.json()["data"]["active_id"], profile_id)
        self.assertEqual(active_model_credentials(), ("moonshot", "kimi-k3", "test-secret-A"))
        self.assertIsInstance(get_llm(), MoonshotResponses)

        replaced = self.client.put(f"/api/v1/models/{profile_id}/key", json={"api_key": "test-secret-B"})
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(active_model_credentials()[2], "test-secret-B")
        deleted = self.client.delete(f"/api/v1/models/{profile_id}")
        self.assertTrue(deleted.json()["data"]["deleted"])
        self.assertNotEqual(self.client.get("/api/v1/models").json()["data"]["active_id"], profile_id)
        self.assertEqual(active_model_credentials()[0], "deepseek")

    def test_update_metadata_clears_endpoint_and_keeps_or_replaces_key(self):
        created = self.client.post("/api/v1/models", json={
            "label": "兼容服务", "provider": "openai_compatible", "model": "reasoner-large",
            "endpoint_url": "https://models.example.test/v1", "api_key": "original-secret",
        })
        self.assertEqual(created.status_code, 200)
        profile_id = created.json()["data"]["id"]
        self.assertEqual(self.client.post(f"/api/v1/models/{profile_id}/select").status_code, 200)
        rejected = self.client.put(f"/api/v1/models/{profile_id}", json={
            "label": "不安全更新", "provider": "openai_compatible", "model": "bad",
            "endpoint_url": "http://models.example.test/v1",
        })
        self.assertEqual(rejected.status_code, 400)
        self.assertEqual(
            active_model_configuration(),
            ("openai_compatible", "reasoner-large", "original-secret", "https://models.example.test/v1"),
        )

        updated = self.client.put(f"/api/v1/models/{profile_id}", json={
            "label": "已改名", "provider": "moonshot", "model": "kimi-k3", "endpoint_url": "",
            "api_key": "   ",
        })
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["data"], {
            "id": profile_id, "label": "已改名", "provider": "moonshot", "model": "kimi-k3",
            "endpoint_url": None, "configured": True, "source": "encrypted",
        })
        self.assertNotIn("original-secret", updated.text)
        self.assertEqual(active_model_configuration(), ("moonshot", "kimi-k3", "original-secret", None))

        replaced = self.client.put(f"/api/v1/models/{profile_id}", json={
            "label": "本地兼容模型", "provider": "openai_compatible", "model": "reasoner-v2",
            "endpoint_url": "https://models.example.test/v2/", "api_key": "replacement-secret",
        })
        self.assertEqual(replaced.status_code, 200)
        self.assertEqual(replaced.json()["data"]["endpoint_url"], "https://models.example.test/v2")
        self.assertNotIn("replacement-secret", replaced.text)
        self.assertEqual(
            active_model_configuration(),
            ("openai_compatible", "reasoner-v2", "replacement-secret", "https://models.example.test/v2"),
        )
        with open(self.path, "rb") as handle:
            self.assertNotIn("replacement-secret", handle.read().decode("latin1"))

    def test_unknown_id_key_changes_do_not_create_vault_or_write_database(self):
        from pathlib import Path
        from app.services import model_profiles

        with tempfile.TemporaryDirectory() as vault_directory, \
             patch.object(config, "MODEL_VAULT_KEY", ""), \
             patch.object(model_profiles, "PROJECT_ROOT", Path(vault_directory)), \
             patch.dict(os.environ, {"MODEL_VAULT_KEY": ""}):
            self.client.get("/api/v1/models")
            self.assertFalse(Path(self.path).exists())
            payload = {
                "label": "not found", "provider": "moonshot", "model": "kimi-k3",
                "api_key": "must-not-be-stored",
            }
            updated = self.client.put("/api/v1/models/missing-id", json=payload)
            replaced = self.client.put(
                "/api/v1/models/missing-id/key", json={"api_key": "must-not-be-stored"}
            )
            self.assertEqual(updated.status_code, 400)
            self.assertEqual(replaced.status_code, 400)
            self.assertFalse((Path(vault_directory) / ".env").exists())
            self.assertFalse(Path(self.path).exists())

    def test_runtime_decryption_is_read_only_when_vault_key_is_missing(self):
        from pathlib import Path
        from app.services import model_profiles
        from app.services.model_profiles import ModelProfileError

        created = self.client.post("/api/v1/models", json={
            "label": "saved", "provider": "moonshot", "model": "kimi-k3", "api_key": "saved-secret",
        }).json()["data"]
        self.client.post(f"/api/v1/models/{created['id']}/select")
        with tempfile.TemporaryDirectory() as vault_directory, \
             patch.object(config, "MODEL_VAULT_KEY", ""), \
             patch.object(model_profiles, "PROJECT_ROOT", Path(vault_directory)), \
             patch.dict(os.environ, {"MODEL_VAULT_KEY": ""}):
            listed = self.client.get("/api/v1/models").json()["data"]
            self.assertEqual(listed["active_id"], created["id"])
            with self.assertRaisesRegex(ModelProfileError, "MODEL_VAULT_KEY 缺失"):
                active_model_configuration()
            self.assertFalse(model_available())
            self.assertFalse((Path(vault_directory) / ".env").exists())

    def test_corrupt_selected_ciphertext_is_reported_without_fallback(self):
        from app.services.model_profiles import ModelProfileError

        created = self.client.post("/api/v1/models", json={
            "label": "saved", "provider": "moonshot", "model": "kimi-k3", "api_key": "saved-secret",
        }).json()["data"]
        self.client.post(f"/api/v1/models/{created['id']}/select")
        connection = sqlite3.connect(self.path)
        try:
            connection.execute(
                "UPDATE model_profiles SET encrypted_key = 'broken-ciphertext' WHERE id = ?",
                (created["id"],),
            )
            connection.commit()
        finally:
            connection.close()
        state = self.client.get("/api/v1/models").json()["data"]
        self.assertEqual(state["active_id"], created["id"])
        with self.assertRaisesRegex(ModelProfileError, "密钥无法解密"):
            active_model_configuration()

    def test_no_env_fallback_stable_order_and_delete_last_profile(self):
        from app.memory.database import init_db
        from app.services import model_profiles
        from app.services.model_profiles import ModelProfileError

        with patch.object(config, "MOONSHOT_API_KEY", ""), \
             patch.object(config, "DEEPSEEK_API_KEY", ""):
            empty = self.client.get("/api/v1/models").json()["data"]
            self.assertEqual(empty["profiles"], [])
            self.assertEqual(empty["active_id"], "")
            self.assertFalse(model_available())

            from unittest.mock import Mock

            with patch.object(
                model_profiles,
                "uuid",
                SimpleNamespace(uuid4=Mock(side_effect=[
                    SimpleNamespace(hex="profile-b"), SimpleNamespace(hex="profile-a"),
                ])),
            ):
                first = self.client.post("/api/v1/models", json={
                    "label": "B", "provider": "moonshot", "model": "model-b", "api_key": "key-b",
                })
                second = self.client.post("/api/v1/models", json={
                    "label": "A", "provider": "deepseek", "model": "model-a", "api_key": "key-a",
                })
            self.assertEqual(first.status_code, 200)
            self.assertEqual(second.status_code, 200)
            connection = sqlite3.connect(self.path)
            try:
                connection.execute(
                    "UPDATE model_profiles SET created_at = '2026-09-30 00:00:00'"
                )
                connection.commit()
            finally:
                connection.close()

            listed = self.client.get("/api/v1/models").json()["data"]
            custom_ids = [item["id"] for item in listed["profiles"] if item["source"] == "encrypted"]
            self.assertEqual(custom_ids, ["profile-a", "profile-b"])
            self.assertEqual(listed["active_id"], "profile-a")
            self.assertEqual(active_model_configuration(), ("deepseek", "model-a", "key-a", None))

            self.assertEqual(self.client.post("/api/v1/models/profile-a/select").status_code, 200)
            deleted = self.client.delete("/api/v1/models/profile-a").json()["data"]
            self.assertEqual(deleted["active_id"], "profile-b")
            self.assertEqual(active_model_configuration(), ("moonshot", "model-b", "key-b", None))
            final_delete = self.client.delete("/api/v1/models/profile-b").json()["data"]
            self.assertEqual(final_delete["active_id"], "")
            self.assertFalse(model_available())
            with self.assertRaisesRegex(ModelProfileError, "未配置可用模型"):
                active_model_configuration()

    def test_generated_vault_key_is_kept_outside_database_and_reused(self):
        from pathlib import Path
        from app.services import model_profiles

        with patch.object(config, "MODEL_VAULT_KEY", ""), \
             patch.object(model_profiles, "PROJECT_ROOT", Path(self.directory.name)), \
             patch.dict(os.environ, {"MODEL_VAULT_KEY": ""}):
            created = model_profiles.add_model_profile("local", "moonshot", "kimi-k3", "test-secret")
            key = config.MODEL_VAULT_KEY
            self.assertTrue(key)
            env_text = (Path(self.directory.name) / ".env").read_text(encoding="utf-8")
            self.assertIn("MODEL_VAULT_KEY=", env_text)
            self.assertNotIn("test-secret", env_text)
            model_profiles.select_model_profile(created["id"])
            self.assertEqual(active_model_credentials()[2], "test-secret")

    def test_cross_origin_mutation_and_env_key_deletion_are_rejected(self):
        blocked = self.client.post("/api/v1/models", headers={"Origin": "https://example.com"}, json={
            "label": "bad", "provider": "moonshot", "model": "kimi-k3", "api_key": "secret",
        })
        self.assertEqual(blocked.status_code, 403)
        self.assertEqual(self.client.delete("/api/v1/models/env:moonshot").status_code, 400)
        read_only = self.client.put("/api/v1/models/env:moonshot", json={
            "label": "修改环境配置", "provider": "moonshot", "model": "kimi-k3",
        })
        self.assertEqual(read_only.status_code, 400)

    def test_environment_moonshot_selection_uses_env_key(self):
        self.assertEqual(self.client.post("/api/v1/models/env:moonshot/select").status_code, 200)
        self.assertEqual(active_model_credentials(), ("moonshot", "kimi-k3", "env-moonshot-test"))
        self.assertIsInstance(get_llm(), MoonshotResponses)

    def test_openai_compatible_endpoint_is_encrypted_selectable_and_never_calls_during_setup(self):
        response = self.client.post("/api/v1/models", json={
            "label": "本地兼容模型", "provider": "openai_compatible", "model": "reasoner-large",
            "endpoint_url": "https://models.example.test/v1/", "api_key": "compatible-secret",
        })
        self.assertEqual(response.status_code, 200)
        profile = response.json()["data"]
        self.assertEqual(profile["endpoint_url"], "https://models.example.test/v1")
        self.assertNotIn("compatible-secret", response.text)
        listed = self.client.get("/api/v1/models").json()["data"]
        self.assertEqual(next(item for item in listed["profiles"] if item["id"] == profile["id"])["endpoint_url"], profile["endpoint_url"])
        self.assertEqual(self.client.post(f"/api/v1/models/{profile['id']}/select").status_code, 200)
        from app.services.model_profiles import active_model_configuration
        from langchain_openai import ChatOpenAI

        self.assertEqual(active_model_configuration(), ("openai_compatible", "reasoner-large", "compatible-secret", "https://models.example.test/v1"))
        self.assertIsInstance(get_llm(), ChatOpenAI)
        rejected = self.client.post("/api/v1/models", json={
            "label": "不安全地址", "provider": "openai_compatible", "model": "x",
            "endpoint_url": "http://models.example.test/v1", "api_key": "secret",
        })
        self.assertEqual(rejected.status_code, 400)

    def test_legacy_model_profile_constraint_migrates_only_profile_metadata(self):
        connection = sqlite3.connect(self.path)
        connection.execute("CREATE TABLE model_profiles (id TEXT PRIMARY KEY, label TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider IN ('moonshot', 'deepseek')), model TEXT NOT NULL, encrypted_key TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)")
        connection.execute("CREATE TABLE model_selection (id INTEGER PRIMARY KEY CHECK(id = 1), profile_id TEXT NOT NULL)")
        connection.execute("INSERT INTO model_profiles (id,label,provider,model,encrypted_key) VALUES ('kept','Saved profile','moonshot','kimi-k3','ciphertext')")
        connection.commit()
        connection.close()

        from app.memory.database import init_db
        init_db()
        connection = sqlite3.connect(self.path)
        try:
            row = connection.execute("SELECT id,label,provider,model,endpoint_url,encrypted_key FROM model_profiles WHERE id='kept'").fetchone()
            sql = connection.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='model_profiles'").fetchone()[0]
            columns = {row[1] for row in connection.execute("PRAGMA table_info(model_profiles)")}
        finally:
            connection.close()
        self.assertEqual(row, ("kept", "Saved profile", "moonshot", "kimi-k3", None, "ciphertext"))
        self.assertIn("endpoint_url", columns)
        self.assertNotIn("CHECK(provider", sql)


class MoonshotResponseTest(unittest.TestCase):
    def test_responses_adapter_reads_only_message_output_and_usage(self):
        seen = []

        def respond(request: httpx.Request) -> httpx.Response:
            seen.append(json.loads(request.content))
            self.assertEqual(request.url.path, "/v1/responses")
            return httpx.Response(200, json={
                "id": "resp-test", "model": "kimi-k3", "status": "completed",
                "output": [
                    {"type": "reasoning", "content": [{"type": "reasoning_text", "text": "hidden"}]},
                    {"type": "message", "content": [{"type": "output_text", "text": "answer"}]},
                ],
                "usage": {"input_tokens": 2, "output_tokens": 3},
            })

        transport = httpx.MockTransport(respond)
        with patch("app.services.moonshot_responses.httpx.Client", return_value=httpx.Client(transport=transport)):
            result = MoonshotResponses("kimi-k3", "secret").invoke([HumanMessage(content="question")])
        self.assertEqual(result.content, "answer")
        self.assertEqual(result.response_metadata["usage"]["output_tokens"], 3)
        self.assertEqual(seen[0], {"model": "kimi-k3", "input": [{"role": "user", "content": "question"}]})

    def test_empty_output_fails_without_fabricated_answer(self):
        transport = httpx.MockTransport(lambda request: httpx.Response(200, json={"output": []}))
        with patch("app.services.moonshot_responses.httpx.Client", return_value=httpx.Client(transport=transport)):
            with self.assertRaises(MoonshotResponseError):
                MoonshotResponses("kimi-k3", "secret").invoke([HumanMessage(content="question")])

    def test_async_response_supports_cancellable_ask_path(self):
        transport = httpx.MockTransport(lambda request: httpx.Response(200, json={
            "status": "completed", "model": "kimi-k3",
            "output": [{"type": "message", "content": [{"type": "output_text", "text": "async answer"}]}],
        }))
        with patch("app.services.moonshot_responses.httpx.AsyncClient", return_value=httpx.AsyncClient(transport=transport)):
            result = asyncio.run(MoonshotResponses("kimi-k3", "secret").ainvoke([HumanMessage(content="question")]))
        self.assertEqual(result.content, "async answer")
