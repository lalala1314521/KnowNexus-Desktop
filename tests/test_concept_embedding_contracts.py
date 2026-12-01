"""Focused contracts for concept-vector identity and batch candidate reuse.

All databases are fresh synthetic SQLite files. The encoder and model decision
are deterministic fixtures; the suite must not load a real model or call a
provider.
"""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import dotenv


_PROVIDER_KEYS = (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY", "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY",
    "COHERE_API_KEY", "MISTRAL_API_KEY",
)
_IMPORT_KEYS = (
    *_PROVIDER_KEYS, "DATABASE_PATH", "EMBEDDING_PROVIDER", "EMBEDDING_MODEL",
    "CONCEPT_LLM_DISAMBIGUATION", "SEMANTIC_ALIGN_ENABLED", "PYTHON_DOTENV_DISABLED",
)
_IMPORT_ENV_BEFORE = {key: os.environ.get(key) for key in _IMPORT_KEYS}
_ORIGINAL_LOAD_DOTENV = dotenv.load_dotenv
dotenv.load_dotenv = lambda *args, **kwargs: False
_IMPORT_SANDBOX = tempfile.TemporaryDirectory(prefix="concept-embedding-contract-import-")
_IMPORT_ROOT = Path(_IMPORT_SANDBOX.name)
(_IMPORT_ROOT / "source_objects").mkdir()
for _key in _PROVIDER_KEYS:
    os.environ[_key] = ""
os.environ["DATABASE_PATH"] = str(_IMPORT_ROOT / "import-only.sqlite3")
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["EMBEDDING_MODEL"] = "concept-embedding-contract-fixture"
os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["PYTHON_DOTENV_DISABLED"] = "1"

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.memory.embeddings import decode_embedding, encode_embedding
from app.memory.repos.concept_repo import (
    ALIGNMENT_POLICY_VERSION,
    GeneratedAlignmentConflict,
    concept_representation_sha256,
    ensure_generated_alignment,
    update_concept,
)
from app.services import concept_alignment as alignment_service
from app.services.concept_embeddings import ConceptVector, _embedding_space_id

dotenv.load_dotenv = _ORIGINAL_LOAD_DOTENV
for _key, _value in _IMPORT_ENV_BEFORE.items():
    if _value is None:
        os.environ.pop(_key, None)
    else:
        os.environ[_key] = _value


def _space_record(revision: str, dimension: int = 3) -> dict:
    return {
        "provider": "synthetic-test-encoder",
        "model": "contract-v1",
        "verified_revision": revision,
        "actual_dim": dimension,
        "preprocess_fingerprint": "synthetic-normalized-text-v1",
        "normalized": True,
    }


SPACE_A = _space_record("fixture-revision-a")
SPACE_B = _space_record("fixture-revision-b")
SPACE_C = _space_record("fixture-revision-c", dimension=4)
SPACE_A_ID = _embedding_space_id(SPACE_A)
SPACE_B_ID = _embedding_space_id(SPACE_B)
SPACE_C_ID = _embedding_space_id(SPACE_C)


class ConceptEmbeddingContractsTest(unittest.TestCase):
    def setUp(self):
        self._sandbox = tempfile.TemporaryDirectory(prefix="concept-embedding-contract-")
        self.addCleanup(self._sandbox.cleanup)
        self.root = Path(self._sandbox.name)
        (self.root / "source_objects").mkdir()
        self.db_path = self.root / "fixture.sqlite3"

        safe_env = {
            "DATABASE_PATH": str(self.db_path),
            "EMBEDDING_PROVIDER": "ngram",
            "EMBEDDING_MODEL": "concept-embedding-contract-fixture",
            "CONCEPT_LLM_DISAMBIGUATION": "0",
            "SEMANTIC_ALIGN_ENABLED": "0",
            "PYTHON_DOTENV_DISABLED": "1",
            **{key: "" for key in _PROVIDER_KEYS},
        }
        env_patcher = patch.dict(os.environ, safe_env, clear=False)
        env_patcher.start()
        self.addCleanup(env_patcher.stop)

        fields = (
            "DATABASE_PATH", "EMBEDDING_PROVIDER", "EMBEDDING_MODEL",
            "CONCEPT_LLM_DISAMBIGUATION", "SEMANTIC_ALIGN_ENABLED",
            "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY", "TAVILY_API_KEY",
            "OPEN_METEO_API_KEY",
        )
        old_config = {name: getattr(config, name) for name in fields}

        def restore_config():
            for name, value in old_config.items():
                setattr(config, name, value)

        self.addCleanup(restore_config)
        for name, value in {
            "DATABASE_PATH": str(self.db_path),
            "EMBEDDING_PROVIDER": "ngram",
            "EMBEDDING_MODEL": "concept-embedding-contract-fixture",
            "CONCEPT_LLM_DISAMBIGUATION": False,
            "SEMANTIC_ALIGN_ENABLED": False,
            "DEEPSEEK_API_KEY": "",
            "MOONSHOT_API_KEY": "",
            "MODEL_VAULT_KEY": "",
            "TAVILY_API_KEY": "",
            "OPEN_METEO_API_KEY": "",
        }.items():
            setattr(config, name, value)
        init_db()
        self.graph_index = 0
        self.encoder_batches: list[list[str]] = []

    def _graph_with_nodes(self, title: str, nodes: list[tuple[str, str]]) -> tuple[str, list[str]]:
        self.graph_index += 1
        graph_id = repository.create_graph(
            title=f"{title}-{self.graph_index}", graph_type="markdown", raw_content=""
        )
        node_ids = [repository.add_node(graph_id, label, note=note) for label, note in nodes]
        return graph_id, node_ids

    def _install_encoder(self, vector_for, *, space: dict | None = None):
        selected_space = space or SPACE_A

        def fake_detailed(texts, *, semantic_only=False, batch_size=128):
            self.encoder_batches.append(list(texts))
            if semantic_only is not True:
                raise AssertionError("concept embeddings must request semantic-only vectors")
            return {
                "vectors": [list(vector_for(text)) for text in texts],
                "space": selected_space,
                "semantic_available": True,
                "backend": "synthetic-test-encoder",
                "error": None,
            }

        encoder_patcher = patch(
            "app.services.concept_embeddings.embed_texts_detailed",
            side_effect=fake_detailed,
        )
        encoder_patcher.start()
        self.addCleanup(encoder_patcher.stop)

    def _count(self, table: str, where: str = "1 = 1", params: tuple = ()) -> int:
        conn = get_connection()
        try:
            return int(conn.execute(
                f"SELECT COUNT(*) FROM {table} WHERE {where}", params
            ).fetchone()[0])
        finally:
            conn.close()

    def test_same_dimension_different_space_and_unknown_legacy_vectors_are_excluded(self):
        legacy_label = "Legacy unknown vector"
        concept_label = "Different semantic space"
        concept_id_a = repository.create_concept(
            concept_label,
            summary="same direction, unrelated encoder revision",
            embedding=[1.0, 0.0, 0.0],
            embedding_space=SPACE_A_ID,
            embedding_text_sha256=concept_representation_sha256(
                concept_label, "same direction, unrelated encoder revision"
            ),
        )
        concept_id_legacy = repository.create_concept(
            legacy_label,
            summary="same direction without stored identity",
            embedding=[1.0, 0.0, 0.0],
        )
        self._install_encoder(lambda _text: [1.0, 0.0, 0.0], space=SPACE_B)
        graph_id, node_ids = self._graph_with_nodes(
            "different-space", [("New query label", "same direction, unrelated encoder revision")]
        )

        result = alignment_service.align_graph_nodes(graph_id, propose_links=False).to_dict()
        bound_id = repository.get_nodes(graph_id)[0]["concept_id"]

        self.assertEqual(result["aligned_mentions"], 1)
        self.assertEqual(result["pending_count"], 0)
        self.assertEqual(len(result["new_concepts"]), 1)
        self.assertNotIn(bound_id, {concept_id_a, concept_id_legacy})
        self.assertEqual(repository.get_concept(concept_id_a)["mention_count"], 1)
        self.assertEqual(repository.get_concept(concept_id_legacy)["mention_count"], 1)
        self.assertEqual(node_ids, [repository.get_nodes(graph_id)[0]["id"]])

        from app.services import generation_postprocess

        with patch.object(
            generation_postprocess,
            "_source_sha256",
            wraps=generation_postprocess._source_sha256,
        ) as source_hasher:
            runtime_identity, _llm = generation_postprocess._alignment_runtime()
        embedding_identity = runtime_identity["embedding"]
        self.assertEqual(embedding_identity["backend"], "semantic_unavailable")
        self.assertEqual(
            embedding_identity["unavailable_reason"], "ngram_provider_has_no_semantic_space"
        )
        self.assertNotEqual(embedding_identity["backend"], "ngram_fallback")
        hashed_names = {
            getattr(value, "__name__", "")
            for call in source_hasher.call_args_list
            for value in call.args
            if callable(value)
        }
        self.assertTrue({
            "ConceptVector", "encode_concept_representations", "encode_concept_representation",
            "_embedding_space_id", "concept_representation_text", "concept_representation_sha256",
            "merge_concept_summary", "iter_concept_embedding_candidates",
            "_load_concept_candidate_snapshot", "_sync_candidate_snapshot",
            "_same_compatible_space",
        }.issubset(hashed_names))

    def test_reinforcement_encodes_the_merged_summary_not_the_single_mention(self):
        canonical_label = "Canonical aggregate"
        prior_summary = "Initial definition"
        concept_id = repository.create_concept(
            canonical_label,
            summary=prior_summary,
            embedding=[1.0, 0.0, 0.0],
            embedding_space=SPACE_A_ID,
            embedding_text_sha256=concept_representation_sha256(canonical_label, prior_summary),
        )
        graph_id, _node_ids = self._graph_with_nodes(
            "aggregate", [("Mention alias", "Second definition")]
        )
        source_text = "Mention alias\nSecond definition"
        merged_summary = "Initial definition\nSecond definition"
        aggregate_text = f"{canonical_label}\n{merged_summary}"

        def vector_for(text: str) -> list[float]:
            if text == source_text:
                return [0.0, 1.0, 0.0]
            if text == aggregate_text:
                return [1.0, 0.0, 0.0]
            raise AssertionError(f"unexpected representation encoded: {text!r}")

        self._install_encoder(vector_for)
        candidate = repository.get_concept(concept_id)
        snapshot = {
            "concept_id": concept_id,
            "canonical_label": candidate["canonical_label"],
            "summary": candidate["summary"],
            "domain_id": candidate["domain_id"],
            "embedding_space": candidate["embedding_space"],
            "embedding_text_sha256": candidate["embedding_text_sha256"],
        }

        def choose_existing(_label, _note, _vector, llm=None, *, candidate_sink=None):
            candidate_sink.append({
                "concept_id": concept_id,
                "candidate_snapshot": snapshot,
            })
            return concept_id, "llm_same", 0.91

        with patch.object(alignment_service, "_match_concept", side_effect=choose_existing):
            result = alignment_service.align_graph_nodes(graph_id, propose_links=False).to_dict()

        updated = repository.get_concept(concept_id)
        self.assertEqual(result["aligned_mentions"], 1)
        self.assertEqual(len(result["reinforced_concepts"]), 1)
        self.assertEqual(updated["summary"], merged_summary)
        self.assertEqual(
            updated["embedding_text_sha256"],
            concept_representation_sha256(canonical_label, merged_summary),
        )
        self.assertEqual(decode_embedding(updated["embedding"]), [1.0, 0.0, 0.0])
        self.assertIn([aggregate_text], self.encoder_batches)
        self.assertNotEqual(
            updated["embedding_text_sha256"],
            concept_representation_sha256(canonical_label, source_text.split("\n", 1)[1]),
        )

    def test_candidate_definition_cas_and_empty_identified_updates_fail_closed(self):
        concept_id = repository.create_concept("CAS candidate", summary="Current definition")
        graph_id, _node_ids = self._graph_with_nodes("cas", [("Mention", "Source note")])
        node = repository.get_nodes(graph_id)[0]
        before_count = repository.get_concept(concept_id)["mention_count"]

        with self.assertRaises(GeneratedAlignmentConflict):
            ensure_generated_alignment(
                graph_id=graph_id,
                node_id=node["id"],
                expected_label="Mention",
                expected_note="Source note",
                candidate_concept_id=concept_id,
                summary="Current definition\nSource note",
                embedding=None,
                expected_candidate_snapshot={
                    "canonical_label": "CAS candidate",
                    "summary": "Stale definition",
                    "domain_id": None,
                },
                policy_version=ALIGNMENT_POLICY_VERSION,
            )

        self.assertIsNone(repository.get_nodes(graph_id)[0]["concept_id"])
        self.assertEqual(repository.get_concept(concept_id)["mention_count"], before_count)
        self.assertEqual(
            self._count("generation_alignment_mentions", "graph_id = ?", (graph_id,)), 0
        )
        current = repository.get_concept(concept_id)
        current_sha = concept_representation_sha256(
            current["canonical_label"], current["summary"]
        )
        for empty_vector in (None, []):
            with self.subTest(empty_vector=empty_vector):
                with self.assertRaises(ValueError):
                    update_concept(
                        concept_id,
                        embedding=empty_vector,
                        embedding_space=SPACE_A_ID,
                        embedding_text_sha256=current_sha,
                    )
        self.assertTrue(update_concept(concept_id, embedding=[]))
        self.assertEqual(repository.get_concept(concept_id)["embedding"], encode_embedding([]))
        self.assertIsNone(repository.get_concept(concept_id)["embedding_space"])
        self.assertIsNone(repository.get_concept(concept_id)["embedding_text_sha256"])

    def test_manual_embedding_preserve_keeps_blob_but_invalidates_changed_representation(self):
        canonical_label = "Review candidate"
        prior_summary = "Prior reviewed summary"
        prior_sha = concept_representation_sha256(canonical_label, prior_summary)
        concept_id = repository.create_concept(
            canonical_label,
            summary=prior_summary,
            embedding=[0.25, 0.5, 0.75],
            embedding_space=SPACE_A_ID,
            embedding_text_sha256=prior_sha,
        )
        before = repository.get_concept(concept_id)
        graph_id, _node_ids = self._graph_with_nodes(
            "manual-preserve", [("Reviewed alias", "New reviewed evidence")]
        )
        node = repository.get_nodes(graph_id)[0]
        result = ensure_generated_alignment(
            graph_id=graph_id,
            node_id=node["id"],
            expected_label="Reviewed alias",
            expected_note="New reviewed evidence",
            candidate_concept_id=concept_id,
            summary="Prior reviewed summary\nNew reviewed evidence",
            embedding=None,
            expected_candidate_snapshot={
                "concept_id": concept_id,
                "canonical_label": canonical_label,
                "summary": prior_summary,
                "domain_id": None,
                "embedding_space": SPACE_A_ID,
                "embedding_text_sha256": prior_sha,
            },
            preserve_embedding=True,
            policy_version=ALIGNMENT_POLICY_VERSION,
        )

        after = repository.get_concept(concept_id)
        new_sha = concept_representation_sha256(after["canonical_label"], after["summary"])
        query = ConceptVector(
            [0.25, 0.5, 0.75],
            space_id=SPACE_A_ID,
            representation_sha256=new_sha,
        )
        self.assertEqual(result["status"], "reinforced")
        self.assertEqual(after["embedding"], before["embedding"])
        self.assertEqual(after["embedding_space"], SPACE_A_ID)
        self.assertEqual(after["embedding_text_sha256"], prior_sha)
        self.assertNotEqual(new_sha, prior_sha)
        self.assertEqual(alignment_service._top_candidates(query), [])

    def test_full_scan_finds_candidate_past_ten_thousand_and_reuses_same_batch_insert(self):
        filler_count = 10_001
        filler_embedding = encode_embedding([0.0, 0.0, 0.0, 1.0])
        rows = []
        for index in range(filler_count):
            label = f"Bulk filler {index:05d}"
            summary = "unrelated filler definition"
            rows.append((
                f"bulk-{index:05d}", label, summary, None, filler_embedding,
                SPACE_C_ID, concept_representation_sha256(label, summary), 3,
            ))
        target_label = "Remote target"
        target_summary = "remote definition"
        target_id = "zz-target-after-ten-thousand"
        rows.append((
            target_id, target_label, target_summary, None,
            encode_embedding([1.0, 0.0, 0.0, 0.0]), SPACE_C_ID,
            concept_representation_sha256(target_label, target_summary), 1,
        ))
        conn = get_connection()
        try:
            conn.executemany(
                """INSERT INTO concepts
                   (id, canonical_label, summary, domain_id, embedding,
                    embedding_space, embedding_text_sha256, mention_count)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                rows,
            )
            conn.commit()
        finally:
            conn.close()

        long_tail_text = "Long-tail query\nremote extra context"
        refreshed_target_text = "Followup target query\nremote definition\nremote extra context"
        updated_target_representation = "Remote target\nremote definition\nremote extra context"
        batch_alpha_text = "Batch alpha\nshared batch definition"
        batch_beta_text = "Batch beta\nshared batch definition"

        def vector_for(text: str) -> list[float]:
            if text == long_tail_text:
                return [1.0, 0.0, 0.0, 0.0]
            if text in {refreshed_target_text, updated_target_representation}:
                return [0.0, 1.0, 0.0, 0.0]
            if text in {
                batch_alpha_text,
                batch_beta_text,
                "Batch alpha\nshared batch definition",
            }:
                return [0.0, 0.0, 1.0, 0.0]
            raise AssertionError(f"unexpected representation encoded: {text!r}")

        self._install_encoder(vector_for, space=SPACE_C)
        config.CONCEPT_LLM_DISAMBIGUATION = True
        graph_id, node_ids = self._graph_with_nodes(
            "long-tail-and-batch", [
                ("Long-tail query", "remote extra context"),
                ("Followup target query", "remote definition\nremote extra context"),
                ("Batch alpha", "shared batch definition"),
                ("Batch beta", "shared batch definition"),
            ]
        )
        nodes_by_label = {
            node["label"]: node for node in repository.get_nodes(graph_id)
        }
        ordered_nodes = [
            nodes_by_label[label]
            for label in (
                "Long-tail query", "Followup target query", "Batch alpha", "Batch beta"
            )
        ]

        def select_best(_label, _note, pairs, llm=None):
            if not pairs:
                return None
            return {"same_concept": True, "candidate_id": pairs[0][0]["id"]}

        with (
            patch.object(alignment_service, "_disambiguate_with_llm", side_effect=select_best),
            patch.object(
                alignment_service,
                "_load_concept_candidate_snapshot",
                wraps=alignment_service._load_concept_candidate_snapshot,
            ) as snapshot_loader,
        ):
            result = alignment_service.align_graph_nodes(
                graph_id, nodes=ordered_nodes, propose_links=False
            ).to_dict()

        bound_by_id = {
            node["id"]: node["concept_id"] for node in repository.get_nodes(graph_id)
        }
        self.assertEqual(self._count("concepts"), filler_count + 1 + 1)
        self.assertEqual(bound_by_id[node_ids[0]], target_id)
        self.assertEqual(bound_by_id[node_ids[1]], target_id)
        self.assertEqual(bound_by_id[node_ids[2]], bound_by_id[node_ids[3]])
        self.assertNotEqual(bound_by_id[node_ids[2]], target_id)
        self.assertEqual(result["aligned_mentions"], 4)
        self.assertEqual(len(result["new_concepts"]), 1)
        self.assertEqual(result["new_concepts"][0]["label"], "Batch alpha")
        self.assertEqual(len(result["reinforced_concepts"]), 3)
        self.assertEqual(repository.get_concept(target_id)["summary"], "remote definition\nremote extra context")
        self.assertEqual(
            repository.get_concept(target_id)["embedding_text_sha256"],
            concept_representation_sha256(
                target_label, "remote definition\nremote extra context"
            ),
        )
        self.assertEqual(
            decode_embedding(repository.get_concept(target_id)["embedding"]),
            [0.0, 1.0, 0.0, 0.0],
        )
        self.assertEqual(repository.get_concept(bound_by_id[node_ids[2]])["mention_count"], 2)
        self.assertEqual(self.encoder_batches[0], [
            long_tail_text, refreshed_target_text, batch_alpha_text, batch_beta_text
        ])
        self.assertEqual(snapshot_loader.call_count, 1)


if __name__ == "__main__":
    unittest.main()
