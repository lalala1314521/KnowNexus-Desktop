"""Isolated contract tests for exact-text concept embedding reuse."""

from __future__ import annotations

import importlib.abc
import os
from pathlib import Path
import socket
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "concept-embedding-dedup-2026-10-23":
    raise unittest.SkipTest(
        "isolated concept embedding contracts require their dedicated guarded runner"
    )


ISOLATION_READY = False
_owned_temp = None
_network_originals: dict[tuple[object, str], object] = {}
_blocked_finder = None
_dotenv_originals: dict[tuple[object, str], object] = {}


def _deny_network(*args, **kwargs):
    raise RuntimeError("network access is blocked in concept embedding tests")


def _block_dotenv(*args, **kwargs):
    return False


class _BlockedProviderFinder(importlib.abc.MetaPathFinder):
    _blocked_roots = {
        "anthropic",
        "cohere",
        "google.genai",
        "google.generativeai",
        "google.cloud.aiplatform",
        "huggingface_hub",
        "keras",
        "langchain_anthropic",
        "langchain_community",
        "langchain_deepseek",
        "langchain_google_genai",
        "langchain_google_vertexai",
        "langchain_openai",
        "mistralai",
        "mlx",
        "onnxruntime",
        "openai",
        "safetensors",
        "sentence_transformers",
        "tavily",
        "tokenizers",
        "torch",
        "tensorflow",
        "transformers",
    }

    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == root or fullname.startswith(root + ".") for root in self._blocked_roots):
            raise RuntimeError(f"provider or model import is blocked: {fullname}")
        return None


def _install_isolation() -> None:
    global _owned_temp, _blocked_finder

    preloaded = [
        fullname
        for fullname in sys.modules
        if any(
            fullname == root or fullname.startswith(root + ".")
            for root in _BlockedProviderFinder._blocked_roots
        )
    ]
    if preloaded:
        raise RuntimeError(f"provider or model packages loaded before test isolation: {preloaded}")

    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    for name in (
        "DEEPSEEK_API_KEY",
        "MOONSHOT_API_KEY",
        "MODEL_VAULT_KEY",
        "TAVILY_API_KEY",
        "OPEN_METEO_API_KEY",
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY",
        "HF_TOKEN",
        "HUGGINGFACE_HUB_TOKEN",
        "GEMINI_API_KEY",
        "COHERE_API_KEY",
        "MISTRAL_API_KEY",
        "VOYAGE_API_KEY",
        "JINA_API_KEY",
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
        "AWS_SESSION_TOKEN",
        "GOOGLE_APPLICATION_CREDENTIALS",
    ):
        os.environ[name] = ""

    _owned_temp = tempfile.TemporaryDirectory(prefix="concept-embedding-dedup-")
    root = Path(_owned_temp.name).resolve()
    root.mkdir(parents=True, exist_ok=True)
    for name in ("TEMP", "TMP", "TMPDIR"):
        os.environ[name] = str(root)
    tempfile.tempdir = str(root)
    os.environ["DATABASE_PATH"] = str(root / "learning-agent-test.db")
    os.environ["MODEL_PROFILE_PATH"] = str(root / "model-profile.json")
    os.environ["MODEL_VAULT_PATH"] = str(root / "model-vault.json")
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "false"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "false"
    os.environ["EMBEDDING_PROVIDER"] = "isolated-test-stub"
    os.environ["EMBEDDING_MODEL"] = "isolated-test-stub"

    import dotenv
    import dotenv.main

    _dotenv_originals[(dotenv, "load_dotenv")] = dotenv.load_dotenv
    _dotenv_originals[(dotenv.main, "load_dotenv")] = dotenv.main.load_dotenv
    dotenv.load_dotenv = _block_dotenv
    dotenv.main.load_dotenv = _block_dotenv

    for owner, name in (
        (socket.socket, "connect"),
        (socket.socket, "connect_ex"),
        (socket.socket, "sendall"),
        (socket.socket, "sendto"),
        (socket, "create_connection"),
        (socket, "getaddrinfo"),
    ):
        _network_originals[(owner, name)] = getattr(owner, name)
        setattr(owner, name, _deny_network)

    _blocked_finder = _BlockedProviderFinder()
    sys.meta_path.insert(0, _blocked_finder)


def _cleanup_test_isolation() -> None:
    global _owned_temp, _blocked_finder

    if _blocked_finder is not None:
        try:
            sys.meta_path.remove(_blocked_finder)
        except ValueError:
            pass
        _blocked_finder = None
    for (owner, name), original in list(_network_originals.items()):
        try:
            setattr(owner, name, original)
        finally:
            _network_originals.pop((owner, name), None)
    for (owner, name), original in list(_dotenv_originals.items()):
        try:
            setattr(owner, name, original)
        finally:
            _dotenv_originals.pop((owner, name), None)
    if _owned_temp is not None:
        _owned_temp.cleanup()
        _owned_temp = None


_install_isolation()

from app.memory.repos.concept_repo import concept_representation_sha256
from app.services import concept_embeddings

ConceptVector = concept_embeddings.ConceptVector
encode_concept_representations = concept_embeddings.encode_concept_representations
ISOLATION_READY = True


def _valid_space() -> dict:
    return {
        "provider": "stub-provider",
        "model": "stub-model",
        "actual_dim": 2,
        "preprocess_fingerprint": "stub-preprocess-v1",
        "normalized": True,
        "verified_revision": "stub-revision-v1",
    }


def _available_result(vectors: list[list[float]]) -> dict:
    return {
        "vectors": vectors,
        "space": _valid_space(),
        "semantic_available": True,
    }


class ConceptEmbeddingDedupTests(unittest.TestCase):
    def test_duplicate_texts_encode_once_and_restore_order_with_independent_vectors(self):
        encoder = Mock(return_value=_available_result([[1.0, 2.0], [3.0, 4.0]]))
        representations = [("Alpha", "first"), ("Beta", "second"), ("Alpha", "first")]

        with patch.object(concept_embeddings, "embed_texts_detailed", encoder):
            result = encode_concept_representations(representations)

        encoder.assert_called_once_with(["Alpha\nfirst", "Beta\nsecond"], semantic_only=True)
        self.assertEqual(len(result), len(representations))
        self.assertEqual([list(vector) for vector in result], [[1.0, 2.0], [3.0, 4.0], [1.0, 2.0]])
        self.assertTrue(all(isinstance(vector, ConceptVector) for vector in result))
        self.assertIsNot(result[0], result[2])
        result[0][0] = 99.0
        self.assertEqual(list(result[2]), [1.0, 2.0])
        self.assertEqual(
            [vector.representation_sha256 for vector in result],
            [concept_representation_sha256(*item) for item in representations],
        )
        self.assertTrue(all(vector.space_id == result[0].space_id for vector in result))
        self.assertIsNotNone(result[0].space_id)

    def test_distinct_representation_texts_are_not_merged(self):
        encoder = Mock(
            return_value=_available_result(
                [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
            )
        )
        representations = [
            ("Alpha", "summary"),
            ("Alpha", " summary"),
            ("Beta", "summary"),
        ]

        with patch.object(concept_embeddings, "embed_texts_detailed", encoder):
            result = encode_concept_representations(representations)

        encoder.assert_called_once_with(
            ["Alpha\nsummary", "Alpha\n summary", "Beta\nsummary"],
            semantic_only=True,
        )
        self.assertEqual(
            [list(vector) for vector in result],
            [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]],
        )
        self.assertEqual(
            len({vector.representation_sha256 for vector in result}), len(representations)
        )

    def test_empty_input_returns_without_encoding(self):
        encoder = Mock()

        with patch.object(concept_embeddings, "embed_texts_detailed", encoder):
            result = encode_concept_representations([])

        self.assertEqual(result, [])
        encoder.assert_not_called()

    def test_invalid_or_unavailable_encoder_results_fail_closed_and_keep_shape(self):
        representations = [("Alpha", "one"), ("Beta", "two"), ("Alpha", "one")]
        cases = (
            ("invalid cardinality", _available_result([[1.0, 2.0]])),
            (
                "empty vector",
                {**_available_result([[1.0, 2.0], []]), "semantic_available": True},
            ),
            (
                "invalid space",
                {
                    "vectors": [[1.0, 2.0], [3.0, 4.0]],
                    "space": None,
                    "semantic_available": True,
                },
            ),
            (
                "semantic unavailable",
                {
                    "vectors": [[9.0, 9.0], [8.0, 8.0]],
                    "space": _valid_space(),
                    "semantic_available": False,
                },
            ),
        )

        for label, detailed in cases:
            with self.subTest(label=label):
                encoder = Mock(return_value=detailed)
                with patch.object(concept_embeddings, "embed_texts_detailed", encoder):
                    result = encode_concept_representations(representations)

                encoder.assert_called_once_with(["Alpha\none", "Beta\ntwo"], semantic_only=True)
                self.assertEqual(len(result), len(representations))
                self.assertTrue(all(isinstance(vector, ConceptVector) for vector in result))
                self.assertTrue(all(list(vector) == [] for vector in result))
                self.assertTrue(all(vector.space_id is None for vector in result))
                self.assertEqual(
                    [vector.representation_sha256 for vector in result],
                    [concept_representation_sha256(*item) for item in representations],
                )


if not ISOLATION_READY:
    raise RuntimeError("concept embedding test isolation did not finish before app imports")
