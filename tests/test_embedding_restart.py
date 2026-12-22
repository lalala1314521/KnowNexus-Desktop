"""Offline restart tests with a shared temporary SQLite file and a local encoder stub."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.memory import embedding_revision


def _probe(model_path: Path, version: str, action: str) -> dict:
    # The caller supplies all paths and disables network/dotenv before any app import.
    from app.config import config
    from app.memory import embeddings
    from app.memory.database import init_db
    from app.memory.repos import source_index_repo
    from app.services import concept_embeddings, generation_postprocess, source_index
    from app.services.source_storage import persist_source
    from tests.test_embedding_spaces import _FakeModel

    class Encoder(_FakeModel):
        def get_sentence_embedding_dimension(self):
            return 2

    loads = []

    def load(name, *, local_files_only):
        assert local_files_only
        loads.append(name)
        return Encoder()

    config.EMBEDDING_PROVIDER = "auto"
    config.EMBEDDING_MODEL = str(model_path)
    sys.modules["sentence_transformers"] = SimpleNamespace(SentenceTransformer=load)
    init_db()
    digest = Mock(wraps=embedding_revision._digest)
    embedding_revision._digest = digest
    cold = {}
    if not version:
        version = persist_source(
            source_type="text", source_name="demo", title="demo",
            content="orange apple banana", parse_status="ready",
        )["version"]["id"]
    else:
        cold = source_index.get_source_index_status(version)
        assert not loads
    if action == "unavailable":
        with patch.object(config, "EMBEDDING_PROVIDER", "ngram"):
            degraded = source_index.ensure_source_vector_index(version)
            assert degraded["semantic_status"] == "unavailable"
            assert not degraded["semantic_available"]
    if action == "fail":
        with patch.object(source_index_repo, "write_source_vector_batch", side_effect=RuntimeError("fault")):
            source_index.ensure_source_vector_index(version)
    if action == "repair":
        source_index.ensure_source_vector_index(version)
    detail = source_index.search_source_index_chunks_detailed(
        "orange", source_version_ids=[version], limit=5,
    )
    space = embeddings.embed_texts_detailed(["orange"], semantic_only=True)["space"]
    status = source_index.get_source_index_status(version)
    manifest = source_index_repo.get_active_vector_snapshot_manifest(
        [version], source_index.CHUNK_SPEC, space,
    )
    concept = concept_embeddings.encode_concept_representation("orange", "fruit")
    receipt = generation_postprocess._embedding_identity()
    assert len(loads) == 1
    assert digest.call_count == int(bool(space["verified_revision"]))
    with patch.object(config, "EMBEDDING_PROVIDER", "ngram"):
        disabled = source_index.get_source_index_status(version)
        assert not disabled["semantic_available"]
        assert disabled["active_matches_current"]
    return {
        "version": version, "cold": cold, "status": status,
        "revision": space["verified_revision"], "nonce": space["session_nonce"],
        "space": space["id"], "concept": concept.space_id, "receipt": receipt,
        "snapshot": manifest and manifest["key"],
        "mode": detail["diagnostics"]["retrieval_mode"],
        "rank": any(item.get("semantic_rank") for item in detail["items"]),
    }


class EmbeddingRestartTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(prefix="kn-embedding-restart-")
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.model = self.root / "model"
        self.model.mkdir()
        (self.model / "config.json").write_bytes(b'{"model_type":"bert"}')
        (self.model / "tokenizer.json").write_bytes(b'{"version":"1"}')
        self.weights = self.model / "model.safetensors"
        self.weights.write_bytes(b"stub-weights-1")

    def probe(self, version="", action=""):
        env = dict(os.environ)
        env.update(
            KNOWNEXUS_DATA_DIR=str(self.root), DATABASE_PATH=str(self.root / "test.db"),
            KNOWNEXUS_LOG_DIR=str(self.root / "logs"), PYTHON_DOTENV_DISABLED="1",
            HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", PYTHONUTF8="1",
            CONCEPT_LLM_DISAMBIGUATION="0", SEMANTIC_ALIGN_ENABLED="0",
        )
        for key in (
            "DEEPSEEK_API_KEY", "TAVILY_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY",
            "KNOWNEXUS_SIDECAR_TOKEN", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "OPEN_METEO_API_KEY",
        ):
            env[key] = ""
        result = subprocess.run(
            [sys.executable, "-B", "-m", "tests.test_embedding_restart", str(self.model), version, action],
            capture_output=True, encoding="utf-8", cwd=Path(__file__).resolve().parents[1],
            env=env, timeout=60,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout.splitlines()[-1])

    def test_local_hub_snapshot_pins_location_and_includes_tokenizer_and_pooling(self):
        modules = [
            {"path": "", "type": "sentence_transformers.models.Transformer"},
            {"path": "1_Pooling", "type": "sentence_transformers.models.Pooling"},
            {"path": "2_Normalize", "type": "sentence_transformers.models.Normalize"},
        ]
        (self.model / "modules.json").write_text(json.dumps(modules), encoding="utf-8")
        pool = self.model / "1_Pooling"
        pool.mkdir()
        (pool / "config.json").write_bytes(b'{"pooling_mode_cls_token":true}')
        # A parameterless Normalize has no files in a Hub snapshot.
        cached = Mock(return_value=str(self.model / "config.json"))
        hub = SimpleNamespace(try_to_load_from_cache=cached)
        load = Mock()
        with patch.dict(sys.modules, {"huggingface_hub": hub}):
            def revision():
                return embedding_revision.load_local_encoder(load, "catalog/encoder")[1]

            original = revision()
            self.assertTrue(original)
            load.assert_called_once_with(str(self.model), local_files_only=True)
            (self.model / "README.md").write_bytes(b"documentation")
            self.assertEqual(revision(), original)
            modules[0]["type"] = "sentence_transformers.sentence_transformer.modules.Transformer"
            (self.model / "modules.json").write_text(json.dumps(modules), encoding="utf-8")
            self.assertTrue(revision())
            self.assertNotEqual(revision(), original)
            for path, content in (
                (self.model / "tokenizer.json", b'{"version":"2"}'),
                (pool / "config.json", b'{"pooling_mode_cls_token":false}'),
                (self.model / "config.json", b'{"model_type":"roberta"}'),
            ):
                before = revision()
                path.write_bytes(content)
                self.assertTrue(revision())
                self.assertNotEqual(revision(), before)

    def test_asset_changes_during_load_and_unreadable_or_external_assets_are_unverified(self):
        def change_during_load(name, *, local_files_only):
            self.weights.write_bytes(b"other")
            return object()

        load = embedding_revision.load_local_encoder
        self.assertIsNone(load(change_during_load, str(self.model))[1])
        with patch.object(embedding_revision, "_digest", side_effect=PermissionError):
            self.assertIsNone(load(Mock(), str(self.model))[1])
        other_tokenizer = SimpleNamespace(name_or_path=str(self.root / "other"))
        external = Mock(return_value=SimpleNamespace(tokenizer=other_tokenizer))
        self.assertIsNone(load(external, str(self.model))[1])
        (self.model / "adapter_config.json").write_bytes(b'{"base_model_name_or_path":"unverified"}')
        self.assertIsNone(load(Mock(), str(self.model))[1])
        (self.model / "adapter_config.json").unlink()
        (self.model / "tokenizer.json").unlink()
        self.assertIsNone(load(Mock(), str(self.model))[1])

    def test_same_files_reuse_across_processes_and_same_name_replacement_isolated(self):
        first = self.probe()
        version = first["version"]
        second = self.probe(version)
        self.assertEqual(second["mode"], "hybrid")
        self.assertTrue(second["rank"])
        self.assertEqual(second["cold"]["semantic_status"], "pending")
        self.assertFalse(second["cold"]["semantic_available"])
        self.assertEqual(second["status"]["semantic_status"], "ready")
        self.assertTrue(second["status"]["semantic_available"])
        self.assertIsNone(first["nonce"])
        self.assertTrue(first["revision"])
        self.assertTrue(first["snapshot"])
        self.assertEqual(first["receipt"]["verified_revision"], first["revision"])
        self.assertIn("/verified/", first["concept"])
        for key in ("space", "concept", "receipt", "revision", "snapshot"):
            self.assertEqual(first[key], second[key], key)

        recovered = self.probe(version, "unavailable")
        self.assertEqual(recovered["mode"], "hybrid")
        self.assertEqual(recovered["status"]["semantic_status"], "ready")
        self.assertTrue(recovered["status"]["semantic_available"])
        self.assertIsNone(recovered["status"]["semantic_error"])
        self.assertEqual(recovered["snapshot"], first["snapshot"])

        stat = self.weights.stat()
        self.weights.write_bytes(b"stub-weights-2")
        os.utime(self.weights, ns=(stat.st_atime_ns, stat.st_mtime_ns))
        changed = self.probe(version)
        self.assertEqual(changed["mode"], "lexical_only")
        self.assertFalse(changed["rank"])
        self.assertIsNone(changed["snapshot"])
        self.assertFalse(changed["status"]["semantic_available"])
        self.assertEqual(changed["status"]["semantic_status"], "needs_rebuild")
        for key in ("space", "concept", "receipt", "revision"):
            self.assertNotEqual(first[key], changed[key], key)
        failed = self.probe(version, "fail")
        old_generation = first["status"]["semantic_active_generation_id"]
        self.assertEqual(failed["status"]["semantic_active_generation_id"], old_generation)
        self.assertEqual(failed["status"]["semantic_status"], "failed")
        repaired = self.probe(version, "repair")
        self.assertNotEqual(repaired["status"]["semantic_active_generation_id"], old_generation)
        self.assertEqual(repaired["mode"], "hybrid")
        self.assertNotEqual(first["snapshot"], repaired["snapshot"])

    def test_unverified_model_keeps_runtime_identity_and_old_space_requires_rebuild(self):
        self.weights.unlink()
        runtime = self.probe()
        self.assertIsNone(runtime["revision"])
        self.assertTrue(runtime["nonce"])
        self.assertEqual(runtime["receipt"]["runtime_nonce"], runtime["nonce"])
        self.assertIn("/runtime/", runtime["concept"])
        self.assertTrue(runtime["rank"])
        self.weights.write_bytes(b"stub-weights-1")
        next_load = self.probe(runtime["version"])
        self.assertEqual(next_load["cold"]["semantic_status"], "needs_rebuild")
        self.assertEqual(next_load["mode"], "lexical_only")
        self.assertFalse(next_load["status"]["semantic_available"])
        self.assertTrue(self.probe(runtime["version"], "repair")["rank"])


if __name__ == "__main__" and len(sys.argv) == 4:
    print(json.dumps(_probe(Path(sys.argv[1]), sys.argv[2], sys.argv[3])))
