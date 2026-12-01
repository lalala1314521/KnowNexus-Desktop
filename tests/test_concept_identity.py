"""Isolated SQLite contracts for stable concept identity and duplicate labels."""

from __future__ import annotations

import importlib.abc
import os
from pathlib import Path
import socket
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from threading import Barrier
from unittest.mock import patch


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") not in {
    "concept-identity-2026-10-23",
    "concept-merge-identity-2026-10-23",
    "concept-review-creation-2026-10-23",
}:
    raise unittest.SkipTest(
        "isolated concept identity contracts require their dedicated guarded runner"
    )


ISOLATION_READY = False
_owned_temp = None
_network_originals: dict[tuple[object, str], object] = {}
_blocked_finder = None
_dotenv_originals: dict[tuple[object, str], object] = {}
_isolation_root: Path | None = None


def _deny_network(*args, **kwargs):
    raise RuntimeError("network access is blocked in concept identity tests")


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
        "langchain",
        "langchain_anthropic",
        "langchain_community",
        "langchain_deepseek",
        "langchain_google_genai",
        "langchain_google_vertexai",
        "langchain_openai",
        "llama_index",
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
    global _owned_temp, _blocked_finder, _isolation_root

    if "app" in sys.modules or any(name.startswith("app.") for name in sys.modules):
        raise RuntimeError("test requires app imports to happen after isolation is installed")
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

    _owned_temp = tempfile.TemporaryDirectory(prefix="concept-identity-")
    _isolation_root = Path(_owned_temp.name).resolve()
    for name in ("TEMP", "TMP", "TMPDIR"):
        os.environ[name] = str(_isolation_root)
    tempfile.tempdir = str(_isolation_root)
    os.environ["DATABASE_PATH"] = str(_isolation_root / "import-only.sqlite3")
    os.environ["MODEL_PROFILE_PATH"] = str(_isolation_root / "model-profile.json")
    os.environ["MODEL_VAULT_PATH"] = str(_isolation_root / "model-vault.json")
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
    global _owned_temp, _blocked_finder, _isolation_root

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
        _isolation_root = None


_install_isolation()

from app.config import config
from app.memory import database
from app.memory.database import get_connection, init_db
from app.memory.repos import concept_repo

GeneratedAlignmentConflict = concept_repo.GeneratedAlignmentConflict
ISOLATION_READY = True


class ConceptIdentityTests(unittest.TestCase):
    def setUp(self):
        self._previous_database_path = config.DATABASE_PATH
        assert _isolation_root is not None
        self.database_path = _isolation_root / f"{self._testMethodName}.sqlite3"
        config.DATABASE_PATH = str(self.database_path)
        init_db()

    def tearDown(self):
        config.DATABASE_PATH = self._previous_database_path

    def _index_metadata(self, name: str) -> tuple[dict | None, list[tuple[str | None, str | None]]]:
        conn = get_connection()
        try:
            index = next(
                (dict(row) for row in conn.execute("PRAGMA index_list(concepts)") if row["name"] == name),
                None,
            )
            keys = [
                (row["name"], row["coll"])
                for row in conn.execute(f"PRAGMA index_xinfo({name})")
                if row["key"]
            ] if index is not None else []
            return index, keys
        finally:
            conn.close()

    def test_fresh_schema_allows_duplicate_labels_with_nocase_lookup_index(self):
        ids = [
            concept_repo.create_concept(
                "Shared Label",
                summary="Meaning one.",
                domain_id="domain-a",
                distinct_meaning=True,
            ),
            concept_repo.create_concept(
                "Shared Label",
                summary="Meaning two.",
                domain_id="domain-a",
                distinct_meaning=True,
            ),
            concept_repo.create_concept(
                "Shared Label",
                summary="Meaning three.",
                domain_id="domain-b",
                distinct_meaning=True,
            ),
        ]

        self.assertEqual(len(set(ids)), 3)
        conn = get_connection()
        try:
            rows = conn.execute(
                "SELECT id, domain_id FROM concepts WHERE canonical_label = ? COLLATE NOCASE ORDER BY id",
                ("shared label",),
            ).fetchall()
            self.assertEqual({row["id"] for row in rows}, set(ids))
            self.assertEqual(sum(row["domain_id"] == "domain-a" for row in rows), 2)
            self.assertEqual(sum(row["domain_id"] == "domain-b" for row in rows), 1)
        finally:
            conn.close()

        lookup, keys = self._index_metadata("idx_concepts_canonical_lookup")
        self.assertIsNotNone(lookup)
        self.assertEqual(lookup["unique"], 0)
        self.assertEqual(lookup["partial"], 0)
        self.assertEqual(keys, [("canonical_label", "NOCASE"), ("id", "BINARY")])
        self.assertIsNone(self._index_metadata("idx_concepts_canonical")[0])

    def test_legacy_unique_index_migration_is_idempotent_and_preserves_references(self):
        concept_id = concept_repo.create_concept(
            "Legacy Label", summary="Legacy definition."
        )
        alias_id = concept_repo.add_concept_alias(concept_id, "Legacy Alias")
        conn = get_connection()
        try:
            conn.execute("DROP INDEX idx_concepts_canonical_lookup")
            conn.execute(
                "CREATE UNIQUE INDEX idx_concepts_canonical ON concepts(canonical_label)"
            )
            conn.commit()
        finally:
            conn.close()

        init_db()
        init_db()

        legacy, _ = self._index_metadata("idx_concepts_canonical")
        lookup, keys = self._index_metadata("idx_concepts_canonical_lookup")
        self.assertIsNone(legacy)
        self.assertIsNotNone(lookup)
        self.assertEqual(lookup["unique"], 0)
        self.assertEqual(keys, [("canonical_label", "NOCASE"), ("id", "BINARY")])
        conn = get_connection()
        try:
            concept = conn.execute(
                "SELECT id, canonical_label, summary FROM concepts WHERE id = ?",
                (concept_id,),
            ).fetchone()
            alias = conn.execute(
                "SELECT id, concept_id, alias FROM concept_aliases WHERE id = ?",
                (alias_id,),
            ).fetchone()
        finally:
            conn.close()
        self.assertEqual(dict(concept), {
            "id": concept_id,
            "canonical_label": "Legacy Label",
            "summary": "Legacy definition.",
        })
        self.assertEqual(dict(alias), {
            "id": alias_id,
            "concept_id": concept_id,
            "alias": "Legacy Alias",
        })

    def test_identity_migration_failure_rolls_back_index_changes(self):
        concept_id = concept_repo.create_concept(
            "Rollback Label", summary="Rollback definition."
        )
        conn = get_connection()
        try:
            conn.execute("DROP INDEX idx_concepts_canonical_lookup")
            conn.execute(
                "CREATE UNIQUE INDEX idx_concepts_canonical ON concepts(canonical_label)"
            )
            conn.commit()
            with self.assertRaisesRegex(ValueError, "active transaction"):
                database._ensure_concept_identity_schema(conn)
        finally:
            conn.close()

        with patch.object(
            database,
            "_ensure_source_index_fts",
            side_effect=RuntimeError("injected schema failure"),
        ):
            with self.assertRaisesRegex(RuntimeError, "injected schema failure"):
                init_db()

        legacy, _ = self._index_metadata("idx_concepts_canonical")
        lookup, _ = self._index_metadata("idx_concepts_canonical_lookup")
        self.assertIsNotNone(legacy)
        self.assertEqual(legacy["unique"], 1)
        self.assertIsNone(lookup)
        self.assertEqual(concept_repo.get_concept(concept_id)["canonical_label"], "Rollback Label")

    def test_explicit_identity_distinct_meaning_and_default_reuse_rules(self):
        base_id = concept_repo.create_concept(
            "  Mercury  ",
            summary="The  first\nplanet.",
            domain_id="domain-a",
        )
        reused_id = concept_repo.create_concept(
            "mercury",
            summary="The first planet.",
            domain_id="domain-b",
        )
        self.assertEqual(reused_id, base_id)

        same_domain_id = concept_repo.create_concept(
            "Mercury",
            summary="A Roman deity.",
            domain_id="domain-a",
            distinct_meaning=True,
        )
        cross_domain_id = concept_repo.create_concept(
            "Mercury",
            summary="A chemical element.",
            domain_id="domain-b",
            distinct_meaning=True,
        )
        self.assertEqual(len({base_id, same_domain_id, cross_domain_id}), 3)
        self.assertEqual(concept_repo.get_concept(cross_domain_id)["domain_id"], "domain-b")

        explicit_id = concept_repo.create_concept(
            "Pinned Label",
            summary="Exact summary.",
            domain_id="domain-a",
            concept_id="stable-pinned-id",
        )
        self.assertEqual(
            concept_repo.create_concept(
                " Pinned Label ",
                summary="Exact summary.",
                domain_id="domain-a",
                concept_id="stable-pinned-id",
            ),
            explicit_id,
        )
        with self.assertRaises(GeneratedAlignmentConflict):
            concept_repo.create_concept(
                "Pinned Label",
                summary="Exact  summary.",
                domain_id="domain-a",
                concept_id="stable-pinned-id",
            )

        missing_id = concept_repo.create_concept(
            "First use of explicit ID",
            summary="A new concept.",
            concept_id="stable-new-id",
        )
        self.assertEqual(missing_id, "stable-new-id")
        with self.assertRaises(GeneratedAlignmentConflict):
            concept_repo.create_concept(
                "Mercury",
                summary="The first planet.",
                domain_id="domain-a",
                concept_id="uncreated-explicit-id",
            )
        self.assertIsNone(concept_repo.get_concept("uncreated-explicit-id"))

        concept_repo.create_concept("Unique Name", summary="One definition.")
        with self.assertRaises(GeneratedAlignmentConflict):
            concept_repo.create_concept("Unique Name", summary="Different definition.")
        with self.assertRaises(ValueError):
            concept_repo.create_concept(
                "Invalid intent", summary="Definition.", distinct_meaning=1
            )

    def test_name_lookup_rejects_ambiguity_and_candidate_rows_are_id_stable(self):
        self.assertIsNone(concept_repo.find_concept_by_alias("missing concept"))
        unique_id = concept_repo.create_concept("Unique Label", summary="One meaning.")
        concept_repo.add_concept_alias(unique_id, "Case Alias")
        concept_repo.add_concept_alias(unique_id, "case alias")
        unique = concept_repo.find_concept_by_alias("CASE ALIAS")
        self.assertEqual(unique["id"], unique_id)
        same_identity_candidates = concept_repo.find_concept_alias_candidates(
            "case alias", limit=2
        )
        self.assertEqual([row["concept_id"] for row in same_identity_candidates], [unique_id])

        high_frequency_id = concept_repo.create_concept(
            "Shared Identity",
            summary="Meaning A.",
            concept_id="z-concept-id",
            distinct_meaning=True,
        )
        low_frequency_id = concept_repo.create_concept(
            "Shared Identity",
            summary="Meaning B.",
            concept_id="a-concept-id",
            distinct_meaning=True,
        )
        concept_repo.update_concept(high_frequency_id, mention_count=500)
        concept_repo.update_concept(low_frequency_id, mention_count=1)
        with self.assertRaises(GeneratedAlignmentConflict):
            concept_repo.find_concept_by_alias("shared identity")
        candidates = concept_repo.find_concept_alias_candidates(
            "shared identity", limit=2
        )
        self.assertEqual(
            [row["concept_id"] for row in candidates],
            ["a-concept-id", "z-concept-id"],
        )
        self.assertEqual(
            [row["mention_count"] for row in candidates],
            [1, 500],
        )

    def test_concurrent_default_creation_reuses_one_identity_without_unique_index(self):
        legacy, _ = self._index_metadata("idx_concepts_canonical")
        self.assertIsNone(legacy)
        barrier = Barrier(2)

        def create_same_concept() -> str:
            barrier.wait(timeout=3)
            return concept_repo.create_concept(
                "Concurrent Label", summary="Same verified definition."
            )

        pool = ThreadPoolExecutor(max_workers=2)
        futures = [pool.submit(create_same_concept) for _ in range(2)]
        try:
            ids = [future.result(timeout=8) for future in futures]
        except TimeoutError:
            for future in futures:
                future.cancel()
            self.fail("concurrent create_concept calls did not finish within the bound")
        finally:
            pool.shutdown(wait=True, cancel_futures=True)

        self.assertEqual(ids[0], ids[1])
        conn = get_connection()
        try:
            rows = conn.execute(
                "SELECT id, mention_count FROM concepts WHERE canonical_label = ? COLLATE NOCASE",
                ("concurrent label",),
            ).fetchall()
        finally:
            conn.close()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["id"], ids[0])


if not ISOLATION_READY:
    raise RuntimeError("concept identity test isolation did not finish before app imports")
