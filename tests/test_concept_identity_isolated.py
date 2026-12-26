"""Process-scoped SQLite and network isolation for guarded concept tests."""

from __future__ import annotations

import atexit
from contextlib import ExitStack
from importlib.abc import MetaPathFinder
import os
from pathlib import Path
import socket
import sqlite3
import sys
import tempfile
from unittest.mock import patch


_RUNNERS = {
    "concept-candidate-numeric-2026-10-24",
    "concept-consumer-identity-2026-10-24",
    "concept-link-representation-2026-10-24",
    "concept-merge-identity-2026-10-23",
    "concept-review-create-http-2026-10-24",
    "concept-review-creation-2026-10-23",
    "cross-doc-identity-2026-10-24",
    "domain-refresh-http-identity-2026-10-25",
    "knowledge-node-identity-2026-10-24",
}
_BLOCKED_IMPORTS = {
    "anthropic", "cohere", "google.genai", "google.generativeai",
    "google.cloud.aiplatform", "huggingface_hub", "keras", "langchain",
    "langchain_anthropic", "langchain_community", "langchain_deepseek",
    "langchain_google_genai", "langchain_google_vertexai", "langchain_openai",
    "llama_index", "mistralai", "mlx", "onnxruntime", "openai", "safetensors",
    "sentence_transformers", "tavily", "tokenizers", "torch", "tensorflow",
    "transformers",
}
_CREDENTIALS = {
    "ANTHROPIC_API_KEY", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY",
    "AWS_SESSION_TOKEN", "COHERE_API_KEY", "DEEPSEEK_API_KEY", "GEMINI_API_KEY",
    "GOOGLE_API_KEY", "GOOGLE_APPLICATION_CREDENTIALS", "HF_TOKEN",
    "HUGGINGFACE_HUB_TOKEN", "JINA_API_KEY", "KNOWNEXUS_SIDECAR_TOKEN",
    "MISTRAL_API_KEY", "MODEL_VAULT_KEY", "MOONSHOT_API_KEY", "OPENAI_API_KEY",
    "OPEN_METEO_API_KEY", "TAVILY_API_KEY", "VOYAGE_API_KEY",
}

ISOLATION_READY = False
_isolation_root: Path | None = None
_network_originals: dict[tuple[object, str], object] = {}


def _blocked_import(name: str) -> bool:
    return any(name == root or name.startswith(root + ".") for root in _BLOCKED_IMPORTS)


class _OfflineProviderFinder(MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if _blocked_import(fullname):
            raise RuntimeError(f"provider or model import is blocked: {fullname}")
        return None


def _deny_network(*args, **kwargs):
    raise RuntimeError("network access is blocked in isolated concept tests")


def _install_isolation(stack: ExitStack) -> Path:
    preloaded = sorted(
        name for name in sys.modules
        if name == "app" or name.startswith("app.") or _blocked_import(name)
    )
    if preloaded:
        raise RuntimeError(f"imports preceded concept test isolation: {preloaded}")

    root = Path(stack.enter_context(tempfile.TemporaryDirectory(prefix="concept-identity-"))).resolve()
    environment = dict.fromkeys(_CREDENTIALS, "")
    environment.update(
        DATABASE_PATH=str(root / "import-only.sqlite3"),
        KNOWNEXUS_DATA_DIR=str(root),
        KNOWNEXUS_LOG_DIR=str(root / "logs"),
        MODEL_PROFILE_PATH=str(root / "model-profile.json"),
        MODEL_VAULT_PATH=str(root / "model-vault.json"),
        PYTHON_DOTENV_DISABLED="1",
        SEMANTIC_ALIGN_ENABLED="false",
        CONCEPT_LLM_DISAMBIGUATION="false",
        EMBEDDING_PROVIDER="isolated-test-stub",
        EMBEDDING_MODEL="isolated-test-stub",
        HF_HUB_OFFLINE="1",
        TRANSFORMERS_OFFLINE="1",
        OPEN_METEO_MODE="offline",
        TEMP=str(root),
        TMP=str(root),
        TMPDIR=str(root),
    )
    stack.enter_context(patch.dict(os.environ, environment))
    stack.enter_context(patch.object(tempfile, "tempdir", str(root)))

    # Check every SQLite open, including calls with explicit database paths.
    original_connect = sqlite3.connect

    def guarded_sqlite_connect(database, *args, **kwargs):
        filename = os.fsdecode(database)
        if filename != ":memory:" and (
            filename.startswith("file:") or not Path(filename).resolve().is_relative_to(root)
        ):
            raise RuntimeError("SQLite path is outside the isolated concept test directory")
        return original_connect(database, *args, **kwargs)

    stack.enter_context(patch.object(sqlite3, "connect", guarded_sqlite_connect))

    import dotenv
    import dotenv.main

    for owner in (dotenv, dotenv.main):
        stack.enter_context(patch.object(owner, "load_dotenv", return_value=False))

    for owner, attribute in (
        (socket.socket, "bind"),
        (socket.socket, "connect"),
        (socket.socket, "connect_ex"),
        (socket.socket, "listen"),
        (socket.socket, "sendall"),
        (socket.socket, "sendto"),
        (socket, "create_connection"),
        (socket, "getaddrinfo"),
        (socket, "gethostbyname"),
        (socket, "gethostbyname_ex"),
        (socket, "gethostbyaddr"),
        (socket, "getnameinfo"),
    ):
        _network_originals[owner, attribute] = getattr(owner, attribute)
        stack.enter_context(patch.object(owner, attribute, _deny_network))
    stack.callback(_network_originals.clear)

    finder = _OfflineProviderFinder()
    sys.meta_path.insert(0, finder)
    stack.callback(sys.meta_path.remove, finder)
    return root


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") in _RUNNERS:
    with ExitStack() as _setup:
        _isolation_root = _install_isolation(_setup)

        from app.config import config
        from app.memory.database import get_connection, init_db
        from app.memory.repos import concept_repo

        atexit.register(_setup.pop_all().close)
        ISOLATION_READY = True
