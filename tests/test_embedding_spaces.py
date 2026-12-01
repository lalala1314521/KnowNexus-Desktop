"""Offline contract tests for local embedding-space identity and cache bounds."""

import os
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch


_IMPORT_SCOPE = tempfile.TemporaryDirectory(prefix="knownexus-embedding-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = os.path.join(_IMPORT_SCOPE.name, "bootstrap.db")
for _key in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPEN_METEO_API_KEY",
):
    os.environ[_key] = ""

from app.config import config  # noqa: E402
from app.memory import embeddings  # noqa: E402


def tearDownModule():
    _IMPORT_SCOPE.cleanup()


class _CapAwareTokenizer:
    is_fast = True

    def __call__(self, text, *, add_special_tokens=True, truncation=False, return_offsets_mapping=False):
        if truncation is not False:
            raise AssertionError("candidate must disable tokenizer truncation")
        ids = [ord(char) + 1 for char in text]
        offsets = [(index, index + 1) for index in range(len(text))]
        if add_special_tokens:
            ids = [101, *ids, 102]
            offsets = [(0, 0), *offsets, (0, 0)]
        result = {"input_ids": ids}
        if return_offsets_mapping:
            result["offset_mapping"] = offsets
        return result


class InputFormatter:
    message_format = "structured"

    def parse_inputs(self, inputs):
        return "text", {"text": inputs}, {}

    def prepend_prompt_to_texts(self, texts, prompt):
        return [prompt + text for text in texts]


InputFormatter.__module__ = "sentence_transformers.base.modality"


class _FakeTransformerModule:
    def __init__(self, owner):
        self.owner = owner
        self.tokenizer = owner.tokenizer
        self.processor = owner.tokenizer
        self.modality_config = {"text": {"method": "forward"}}
        self.processing_kwargs = {}
        self.input_formatter = InputFormatter()

    @property
    def max_seq_length(self):
        return self.owner.max_seq_length


class _FakeModel:
    def __init__(self, values=None):
        self.values = values or [[3.0, 4.0]]
        self.calls = []
        self.max_seq_length = 64
        self.tokenizer = _CapAwareTokenizer()
        self.default_prompt_name = None
        self.prompts = {}
        self.module = _FakeTransformerModule(self)

    def __getitem__(self, index):
        if index != 0:
            raise IndexError(index)
        return self.module

    def encode(self, texts, normalize_embeddings=True):
        self.calls.append((list(texts), normalize_embeddings))
        if len(self.values) == 1:
            return [self.values[0] for _ in texts]
        return self.values


def _record(model, nonce="fixture-load"):
    return {
        "model": model,
        "provider": "sentence_transformers_local",
        "model_name": "fixture/model",
        "verified_revision": None,
        "session_nonce": nonce,
    }


class EmbeddingSpaceTests(unittest.TestCase):
    def setUp(self):
        embeddings.reset_embedding_cache()

    def tearDown(self):
        embeddings.reset_embedding_cache()

    def test_detailed_identity_uses_actual_dimension_and_session_nonce(self):
        model = _FakeModel([[3.0, 4.0]])
        with patch.object(embeddings, "_load_model_record", return_value=(_record(model), None)):
            result = embeddings.embed_texts_detailed(["alpha", "beta"], semantic_only=True)

        self.assertTrue(result["semantic_available"])
        self.assertEqual(result["space"]["provider"], "sentence_transformers_local")
        self.assertEqual(result["space"]["actual_dim"], 2)
        self.assertEqual(result["space"]["session_nonce"], "fixture-load")
        self.assertTrue(result["space"]["normalized"])
        self.assertEqual(result["vectors"], [[0.6, 0.8], [0.6, 0.8]])
        self.assertEqual(len(model.calls), 1)
        self.assertTrue(model.calls[0][1])

    def test_nonfinite_or_zero_vectors_degrade_without_semantic_identity(self):
        for vector in ([float("nan"), 1.0], [float("inf"), 0.0], [0.0, 0.0]):
            with self.subTest(vector=vector):
                model = _FakeModel([vector])
                with patch.object(embeddings, "_load_model_record", return_value=(_record(model), None)):
                    result = embeddings.embed_texts_detailed(["unsafe"], semantic_only=True)
                self.assertFalse(result["semantic_available"])
                self.assertIsNone(result["space"])
                self.assertEqual(result["vectors"], [])
                self.assertTrue(result["error"])

    def test_local_model_cache_is_lru_two_and_reload_gets_new_nonce(self):
        factory = Mock(side_effect=lambda _name, local_files_only=True: _FakeModel())
        fake_module = SimpleNamespace(SentenceTransformer=factory)
        with patch.dict(sys.modules, {"sentence_transformers": fake_module}), \
             patch.object(config, "EMBEDDING_PROVIDER", "auto"), \
             patch.object(config, "EMBEDDING_MODEL", "model-a"):
            first, error = embeddings._load_model_record()
            self.assertIsNone(error)
            cached, error = embeddings._load_model_record()
            self.assertIsNone(error)
            self.assertIs(first, cached)

            with patch.object(config, "EMBEDDING_MODEL", "model-b"):
                embeddings._load_model_record()
            with patch.object(config, "EMBEDDING_MODEL", "model-c"):
                embeddings._load_model_record()
            self.assertEqual(len(embeddings._model_cache), 2)

            reloaded, error = embeddings._load_model_record()
            self.assertIsNone(error)
            self.assertNotEqual(reloaded["session_nonce"], first["session_nonce"])
            self.assertEqual(factory.call_count, 4)

    def test_failed_model_cache_has_ttl_and_eight_key_bound(self):
        factory = Mock(side_effect=RuntimeError("offline fixture"))
        fake_module = SimpleNamespace(SentenceTransformer=factory)
        with patch.dict(sys.modules, {"sentence_transformers": fake_module}), \
             patch.object(config, "EMBEDDING_PROVIDER", "auto"), \
             patch.object(config, "EMBEDDING_MODEL", "broken"), \
             patch.object(embeddings.time, "monotonic", side_effect=[100.0, 101.0, 161.0]):
            self.assertIsNone(embeddings._load_model_record()[0])
            self.assertIsNone(embeddings._load_model_record()[0])  # same failure is cached
            self.assertIsNone(embeddings._load_model_record()[0])  # TTL expired: retry
        self.assertEqual(factory.call_count, 2)

        embeddings.reset_embedding_cache()
        factory.reset_mock()
        with patch.dict(sys.modules, {"sentence_transformers": fake_module}), \
             patch.object(config, "EMBEDDING_PROVIDER", "auto"):
            for index in range(9):
                with patch.object(config, "EMBEDDING_MODEL", f"broken-{index}"):
                    self.assertIsNone(embeddings._load_model_record()[0])
        self.assertEqual(len(embeddings._failed_model_cache), 8)

    def test_legacy_wrapper_reuses_detailed_ngram_result(self):
        detail = {
            "vectors": [[0.25, 0.75]], "space": None, "semantic_available": False,
            "backend": "ngram_fallback", "error": "model unavailable",
        }
        with patch.object(embeddings, "embed_texts_detailed", return_value=detail), \
             patch.object(embeddings, "_hash_vec", side_effect=AssertionError("duplicate hash")):
            self.assertEqual(embeddings.embed_texts(["text"]), [[0.25, 0.75]])


if __name__ == "__main__":
    unittest.main()
