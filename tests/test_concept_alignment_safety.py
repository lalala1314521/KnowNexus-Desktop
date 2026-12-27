"""Safety regressions for ambiguous concept alignment and reversible merges.

Every test uses a disposable SQLite database and local ngram vectors. Model
decisions are stubbed; this module must never contact a real provider.
"""

from __future__ import annotations

import hashlib
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import dotenv


# app.config imports load_dotenv directly. Replace it before importing any app
# module so a repository .env can never be read during this test module import.
_original_load_dotenv = dotenv.load_dotenv
dotenv.load_dotenv = lambda *args, **kwargs: False

_provider_env_keys = (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "MODEL_VAULT_KEY",
    "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY",
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "COHERE_API_KEY",
    "MISTRAL_API_KEY",
)
_import_env_keys = (
    *_provider_env_keys,
    "DATABASE_PATH",
    "EMBEDDING_PROVIDER",
    "EMBEDDING_MODEL",
    "CONCEPT_LLM_DISAMBIGUATION",
    "SEMANTIC_ALIGN_ENABLED",
    "PYTHON_DOTENV_DISABLED",
)
_import_env_before = {key: os.environ.get(key) for key in _import_env_keys}
_import_sandbox = tempfile.TemporaryDirectory(prefix="concept-alignment-import-")
_import_root = Path(_import_sandbox.name)
(_import_root / "source_objects").mkdir()
for _key in _provider_env_keys:
    os.environ[_key] = ""
os.environ["DATABASE_PATH"] = str(_import_root / "import-only.sqlite3")
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["EMBEDDING_MODEL"] = "stage3-safety-fixture"
os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["PYTHON_DOTENV_DISABLED"] = "1"

from fastapi.testclient import TestClient

from app.config import config
from app.graph import nodes as graph_nodes
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.memory.embeddings import embed_text
from app.memory.repos import concept_merge_repo
from app.memory.repos.concept_repo import (
    ALIGNMENT_POLICY_VERSION,
    GeneratedAlignmentConflict,
    concept_representation_sha256,
    ensure_generated_alignment,
    ensure_pending_alignment,
    get_generated_alignment_state,
)
from app.services import concept_alignment as alignment_service
from app.services.concept_alignment import align_graph_nodes
from app.services.concept_embeddings import ConceptVector
from app.web.server import app

dotenv.load_dotenv = _original_load_dotenv
for _key, _value in _import_env_before.items():
    if _value is None:
        os.environ.pop(_key, None)
    else:
        os.environ[_key] = _value


_TEST_SPACE_ID = "concept-space/v1/verified/" + "a" * 64


class ConceptAlignmentSafetyTest(unittest.TestCase):
    def setUp(self):
        self._sandbox = tempfile.TemporaryDirectory(prefix="concept-alignment-safety-")
        self.addCleanup(self._sandbox.cleanup)
        self.root = Path(self._sandbox.name)
        (self.root / "source_objects").mkdir()
        self.db_path = self.root / "fixture.sqlite3"

        safe_env = {
            "DATABASE_PATH": str(self.db_path),
            "EMBEDDING_PROVIDER": "ngram",
            "EMBEDDING_MODEL": "stage3-safety-fixture",
            "CONCEPT_LLM_DISAMBIGUATION": "0",
            "SEMANTIC_ALIGN_ENABLED": "0",
            "PYTHON_DOTENV_DISABLED": "1",
            **{key: "" for key in _provider_env_keys},
        }
        self._env_patcher = patch.dict(os.environ, safe_env, clear=False)
        self._env_patcher.start()
        self.addCleanup(self._env_patcher.stop)

        config_fields = (
            "DATABASE_PATH",
            "DEEPSEEK_API_KEY",
            "MOONSHOT_API_KEY",
            "MODEL_VAULT_KEY",
            "TAVILY_API_KEY",
            "OPEN_METEO_API_KEY",
            "EMBEDDING_PROVIDER",
            "EMBEDDING_MODEL",
            "SEMANTIC_ALIGN_ENABLED",
            "CONCEPT_LLM_DISAMBIGUATION",
        )
        previous_config = {name: getattr(config, name) for name in config_fields}

        def restore_config():
            for name, value in previous_config.items():
                setattr(config, name, value)

        self.addCleanup(restore_config)
        for name, value in {
            "DATABASE_PATH": str(self.db_path),
            "DEEPSEEK_API_KEY": "",
            "MOONSHOT_API_KEY": "",
            "MODEL_VAULT_KEY": "",
            "TAVILY_API_KEY": "",
            "OPEN_METEO_API_KEY": "",
            "EMBEDDING_PROVIDER": "ngram",
            "EMBEDDING_MODEL": "stage3-safety-fixture",
            "SEMANTIC_ALIGN_ENABLED": False,
            "CONCEPT_LLM_DISAMBIGUATION": False,
        }.items():
            setattr(config, name, value)

        init_db()
        self.client = TestClient(app)
        self._fixture_number = 0

    def _new_graph(self, title: str, content: str = "") -> str:
        self._fixture_number += 1
        return repository.create_graph(
            title=f"{title}-{self._fixture_number}",
            graph_type="markdown",
            raw_content=content,
        )

    def _new_source_graph(self, title: str, content: str) -> tuple[str, str, str]:
        self._fixture_number += 1
        source = repository.get_or_create_source(
            canonical_key=f"stage3-fixture:{self._fixture_number}",
            title=title,
            source_type="text",
            source_name=title,
        )
        version = repository.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(content.encode("utf-8")).hexdigest(),
            original_filename=f"{title}.txt",
            parsed_content=content,
            parse_status="ready",
        )
        graph_id = repository.create_graph(
            title=f"{title}-{self._fixture_number}",
            graph_type="markdown",
            raw_content=content,
            source_id=source["id"],
            source_version_id=version["id"],
        )
        return graph_id, source["id"], version["id"]

    def _rows(self, sql: str, params: tuple = ()) -> list[tuple]:
        conn = get_connection()
        try:
            return [tuple(row) for row in conn.execute(sql, params).fetchall()]
        finally:
            conn.close()

    def _count(self, table: str, where: str = "", params: tuple = ()) -> int:
        conn = get_connection()
        try:
            sql = f"SELECT COUNT(*) FROM {table}"
            if where:
                sql += f" WHERE {where}"
            return int(conn.execute(sql, params).fetchone()[0])
        finally:
            conn.close()

    def _business_snapshot(self) -> dict[str, list[tuple]]:
        return {
            "concepts": self._rows(
                """SELECT id, canonical_label, summary, domain_id, embedding, mention_count
                   FROM concepts ORDER BY id"""
            ),
            "aliases": self._rows(
                "SELECT id, concept_id, alias FROM concept_aliases ORDER BY id"
            ),
            "nodes": self._rows(
                "SELECT id, graph_id, concept_id, label, note FROM graph_nodes ORDER BY id"
            ),
            "links": self._rows(
                """SELECT id, from_concept, to_concept, relation_type, confidence,
                          evidence, source, status
                   FROM concept_links ORDER BY id"""
            ),
            "quizzes": self._rows(
                """SELECT id, graph_id, node_id, question, answer, question_type, difficulty
                   FROM quiz_questions ORDER BY id"""
            ),
            "review_progress": self._rows(
                """SELECT id, graph_id, node_id, quiz_id, cycle_id, status, repetitions,
                          interval_days, difficulty, stability, retrievability, due_at,
                          last_reviewed_at
                   FROM review_progress ORDER BY id"""
            ),
            "review_history": self._rows(
                """SELECT id, concept_id, review_progress_id, cycle_id, rating,
                          retrievability, stability, difficulty
                   FROM review_history ORDER BY id"""
            ),
            "graphs": self._rows(
                "SELECT id, source_id, source_version_id FROM knowledge_graphs ORDER BY id"
            ),
            "sources": self._rows(
                "SELECT id, canonical_key, title, source_type, source_name FROM source_documents ORDER BY id"
            ),
            "versions": self._rows(
                """SELECT id, source_id, version_number, content_hash, object_key,
                          parsed_content, parse_status
                   FROM source_versions ORDER BY id"""
            ),
            "graph_relations": self._rows(
                """SELECT id, graph_id, from_node_id, to_node_id, relation_type,
                          directed, review_status, evidence
                   FROM graph_relations ORDER BY id"""
            ),
            "alignment_ledger": self._rows(
                """SELECT graph_id, node_id, policy_version, semantic_sha256,
                          concept_id, new_concept
                   FROM generation_alignment_mentions
                   ORDER BY graph_id, node_id, policy_version"""
            ),
            "alignment_reviews": self._rows(
                """SELECT id, graph_id, node_id, policy_version, semantic_sha256,
                          payload_sha256, reason, candidate_ids_json, state
                   FROM concept_alignment_reviews ORDER BY id"""
            ),
        }

    def _assert_pending(self, result: dict, candidate_ids: set[str]) -> dict:
        self.assertEqual(result["pending_count"], 1)
        self.assertEqual(len(result["pending_mentions"]), 1)
        pending = result["pending_mentions"][0]
        self.assertEqual(pending["status"], "pending_review")
        self.assertEqual(set(pending["candidate_ids"]), candidate_ids)
        return pending

    def test_graph_aggregation_keeps_prior_pending_mentions_when_later_graph_fails(self):
        pending = {
            "graph_id": "main-graph",
            "node_id": "pending-node",
            "status": "pending_review",
            "candidate_ids": ["candidate-a", "candidate-b"],
        }
        first_result = SimpleNamespace(
            aligned=0,
            new_concepts=[],
            reinforced=[],
            new_links=[],
            pending_links=0,
            pending_count=1,
            pending_mentions=[pending],
            errors=[],
        )
        with (
            patch.object(config, "SEMANTIC_ALIGN_ENABLED", True),
            patch.object(config, "CONCEPT_LLM_DISAMBIGUATION", True),
            patch("app.services.model_profiles.model_available", return_value=False) as model_available,
            patch.object(
                graph_nodes,
                "get_llm",
                side_effect=AssertionError("get_llm must not run when model availability is false"),
            ) as get_llm,
            patch.object(
                graph_nodes,
                "align_graph_nodes",
                side_effect=[first_result, RuntimeError("later chapter failed")],
            ) as align_graph_nodes,
        ):
            result = graph_nodes.align_concepts_node(
                {
                    "current_graph_id": "main-graph",
                    "long_text_chapter_graph_ids": ["chapter-2"],
                }
            )

        report = result["concept_report"]
        self.assertEqual(report["error"], "later chapter failed")
        self.assertEqual(report["pending_mentions"], [pending])
        self.assertEqual(report["pending_count"], 1)
        self.assertEqual(
            [call.args[0] for call in align_graph_nodes.call_args_list],
            ["main-graph", "chapter-2"],
        )
        self.assertTrue(all(call.kwargs["llm"] is None for call in align_graph_nodes.call_args_list))
        model_available.assert_called_once_with()
        get_llm.assert_not_called()

    def _preview_merge(self, winner_id: str, loser_id: str) -> str:
        response = self.client.post(
            "/api/v1/concepts/merge/preview",
            json={"winner_id": winner_id, "loser_id": loser_id},
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["preview_token"]

    def _apply_merge(self, winner_id: str, loser_id: str, preview_token: str) -> str:
        response = self.client.post(
            "/api/v1/concepts/merge",
            json={
                "winner_id": winner_id,
                "loser_id": loser_id,
                "preview_token": preview_token,
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["data"]["merge_id"]

    def _create_merge_fixture(self) -> dict:
        content = "梯度下降会导致参数更新。"
        quote = content
        graph_id, source_id, version_id = self._new_source_graph("可撤销概念合并", content)
        domain_id = repository.create_domain("stage3-safety-domain")
        winner_id = repository.create_concept(
            "Gradient Descent",
            summary="沿负梯度方向更新模型参数。",
            domain_id=domain_id,
            embedding=embed_text("Gradient Descent\n沿负梯度方向更新模型参数。"),
        )
        loser_id = repository.create_concept(
            "梯度下降",
            summary="沿负梯度方向更新模型参数。",
            domain_id=domain_id,
            embedding=embed_text("梯度下降\n沿负梯度方向更新模型参数。"),
        )
        other_id = repository.create_concept(
            "参数更新",
            summary="模型参数按学习规则变化。",
            domain_id=domain_id,
            embedding=embed_text("参数更新\n模型参数按学习规则变化。"),
        )
        loser_node_id = repository.add_node(graph_id, "梯度下降", note=content)
        other_node_id = repository.add_node(graph_id, "参数更新", note=content)
        pending_node_id = repository.add_node(
            graph_id,
            "待审提及-梯度下降",
            note="沿负梯度方向更新模型参数。",
        )
        ensure_generated_alignment(
            graph_id=graph_id,
            node_id=loser_node_id,
            expected_label="梯度下降",
            expected_note=content,
            candidate_concept_id=loser_id,
            summary=content,
            embedding=embed_text(f"梯度下降\n{content}"),
            policy_version=ALIGNMENT_POLICY_VERSION,
        )
        pending = ensure_pending_alignment(
            graph_id=graph_id,
            node_id=pending_node_id,
            expected_label="待审提及-梯度下降",
            expected_note="沿负梯度方向更新模型参数。",
            reason="pending_alias_conflict",
            candidates=[{"concept_id": loser_id}],
            policy_version=ALIGNMENT_POLICY_VERSION,
        )
        self.assertEqual(pending["status"], "pending_review")
        self.assertEqual(pending["candidate_ids"], [loser_id])
        repository.update_node(other_node_id, concept_id=other_id)
        start = content.index(quote)
        relation_id = repository.add_graph_relation(
            graph_id,
            loser_node_id,
            other_node_id,
            "cause",
            True,
            evidence=[{
                "quote": quote,
                "start": start,
                "end": start + len(quote),
                "valid": True,
            }],
            review_status="confirmed",
        )
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 0,
            "text": content,
            "char_start": 0,
            "char_end": len(content),
        }])
        link_id = repository.create_concept_link(
            loser_id,
            other_id,
            "cause",
            0.82,
            "隔离相似度候选；不是原文证明",
            source="embedding_similarity",
            status="pending",
        )
        quiz_id = repository.add_quiz_question(
            graph_id,
            loser_node_id,
            "梯度下降如何更新参数？",
            "沿负梯度方向更新参数。",
        )
        review_id = repository.ensure_review(graph_id, loser_node_id, quiz_id)
        repository.add_review_history(
            loser_id,
            review_id,
            4,
            {"retrievability": 0.87, "stability": 1.5, "difficulty": 3.0},
        )
        evidence = repository.list_concept_link_source_evidence(link_id)
        self.assertTrue(evidence)
        return {
            "graph_id": graph_id,
            "source_id": source_id,
            "version_id": version_id,
            "winner_id": winner_id,
            "loser_id": loser_id,
            "other_id": other_id,
            "loser_node_id": loser_node_id,
            "other_node_id": other_node_id,
            "pending_node_id": pending_node_id,
            "pending_review_id": pending["review_id"],
            "relation_id": relation_id,
            "link_id": link_id,
            "quiz_id": quiz_id,
            "review_id": review_id,
            "source_evidence": evidence[0],
        }

    def test_shared_alias_and_conflicting_definition_stay_pending(self):
        software = repository.create_domain("software")
        geography = repository.create_domain("geography")
        language_id = repository.create_concept(
            "Java programming language",
            summary="A language used to build software.",
            domain_id=software,
        )
        island_id = repository.create_concept(
            "Java island",
            summary="An island in Indonesia.",
            domain_id=geography,
        )
        repository.add_concept_alias(language_id, "Java")
        repository.add_concept_alias(island_id, "Java")
        repository.update_concept(language_id, mention_count=40)
        repository.update_concept(island_id, mention_count=2)

        graph_id = self._new_graph("跨领域同名", "Java is used in a backend service.")
        node_id = repository.add_node(
            graph_id,
            "Java",
            note="A backend service is implemented with Java.",
        )
        before_counts = {
            language_id: repository.get_concept(language_id)["mention_count"],
            island_id: repository.get_concept(island_id)["mention_count"],
        }

        first = align_graph_nodes(graph_id, propose_links=False).to_dict()
        first_pending = self._assert_pending(first, {language_id, island_id})
        second = align_graph_nodes(graph_id, propose_links=False).to_dict()

        self.assertEqual(second["pending_count"], 1)
        self.assertEqual(second["pending_mentions"][0]["status"], "pending_review")
        self.assertFalse(second["pending_mentions"][0]["created"])
        self.assertEqual(second["pending_mentions"][0]["review_id"], first_pending["review_id"])
        self.assertIsNone(repository.get_nodes(graph_id)[0]["concept_id"])
        self.assertEqual(
            self._count(
                "concept_alignment_reviews",
                "graph_id = ? AND node_id = ?",
                (graph_id, node_id),
            ),
            1,
        )
        self.assertEqual(
            self._count(
                "generation_alignment_mentions",
                "graph_id = ? AND node_id = ?",
                (graph_id, node_id),
            ),
            0,
        )
        self.assertEqual(
            {
                language_id: repository.get_concept(language_id)["mention_count"],
                island_id: repository.get_concept(island_id)["mention_count"],
            },
            before_counts,
        )

        existing_id = repository.create_concept(
            "Gradient descent",
            summary="A method for changing model parameters.",
        )
        other_graph = self._new_graph("同名异义定义", "")
        other_node_id = repository.add_node(
            other_graph,
            "Gradient descent",
            note="A downward slope in a mountain landscape.",
        )
        concept_count = len(repository.list_concepts())
        existing_count = repository.get_concept(existing_id)["mention_count"]

        conflicting = align_graph_nodes(other_graph, propose_links=False).to_dict()
        self._assert_pending(conflicting, {existing_id})
        self.assertIsNone(repository.get_nodes(other_graph)[0]["concept_id"])
        self.assertEqual(len(repository.list_concepts()), concept_count)
        self.assertEqual(repository.get_concept(existing_id)["mention_count"], existing_count)
        self.assertEqual(
            self._count(
                "generation_alignment_mentions",
                "graph_id = ? AND node_id = ?",
                (other_graph, other_node_id),
            ),
            0,
        )

    def test_explicit_alias_with_matching_definition_is_idempotent(self):
        summary = "Gradient descent updates parameters opposite to the gradient."
        note = "Gradient descent updates\n  parameters opposite to the gradient."
        concept_id = repository.create_concept(
            "梯度下降",
            summary=summary,
            embedding=embed_text(f"梯度下降\n{summary}"),
        )
        repository.add_concept_alias(concept_id, "GD")
        graph_id = self._new_graph("明确别名正例", "")
        node_id = repository.add_node(graph_id, "GD", note=note)

        first = align_graph_nodes(graph_id, propose_links=False).to_dict()
        first_count = repository.get_concept(concept_id)["mention_count"]
        second = align_graph_nodes(graph_id, propose_links=False).to_dict()

        self.assertEqual(first["aligned_mentions"], 1)
        self.assertEqual(first["pending_count"], 0)
        self.assertEqual(second["aligned_mentions"], 1)
        self.assertEqual(second["pending_count"], 0)
        self.assertEqual(repository.get_nodes(graph_id)[0]["concept_id"], concept_id)
        self.assertEqual(repository.get_concept(concept_id)["mention_count"], first_count)
        self.assertEqual(
            self._count(
                "generation_alignment_mentions",
                "graph_id = ? AND node_id = ? AND concept_id = ?",
                (graph_id, node_id, concept_id),
            ),
            1,
        )
        self.assertEqual(
            self._count(
                "concept_alignment_reviews",
                "graph_id = ? AND node_id = ?",
                (graph_id, node_id),
            ),
            0,
        )

    def test_disambiguation_requires_an_explicit_returned_candidate_id(self):
        candidate_a = repository.create_concept(
            "候选概念甲",
            summary="定义甲",
            embedding=embed_text("candidate a"),
        )
        candidate_b = repository.create_concept(
            "候选概念乙",
            summary="定义乙",
            embedding=embed_text("candidate b"),
        )
        candidates = [
            (repository.get_concept(candidate_a), 0.84),
            (repository.get_concept(candidate_b), 0.82),
        ]
        config.CONCEPT_LLM_DISAMBIGUATION = True
        cases = (
            (
                "invalid-id",
                {"same_concept": True, "candidate_id": "not-returned", "canonical_label": "候选概念甲"},
                None,
            ),
            (
                "missing-id",
                {"same_concept": True, "canonical_label": "候选概念甲"},
                None,
            ),
            (
                "valid-id",
                {"same_concept": True, "candidate_id": candidate_b, "canonical_label": "候选概念甲"},
                candidate_b,
            ),
        )

        for suffix, decision, expected_id in cases:
            with self.subTest(decision=suffix):
                graph_id = self._new_graph(f"模型候选-{suffix}", "")
                node_id = repository.add_node(
                    graph_id,
                    f"尚未绑定的提及-{suffix}",
                    note=f"隔离定义-{suffix}",
                )
                with (
                    patch.object(alignment_service, "_top_candidates", return_value=candidates),
                    patch.object(alignment_service, "_disambiguate_with_llm", return_value=decision),
                    patch.object(
                        alignment_service,
                        "invoke_structured",
                        side_effect=AssertionError("real model invocation is forbidden"),
                    ),
                ):
                    result = align_graph_nodes(graph_id, propose_links=False).to_dict()

                bound_id = repository.get_nodes(graph_id)[0]["concept_id"]
                if expected_id is None:
                    pending = self._assert_pending(result, {candidate_a, candidate_b})
                    self.assertTrue(pending["review_id"])
                    self.assertIsNone(bound_id)
                    self.assertEqual(result["new_concepts"], [])
                else:
                    self.assertEqual(result["aligned_mentions"], 1)
                    self.assertEqual(result["pending_count"], 0)
                    self.assertEqual(bound_id, expected_id)
                    self.assertEqual(result["new_concepts"], [])
                    self.assertEqual(
                        self._count(
                            "concept_alignment_reviews",
                            "graph_id = ? AND node_id = ?",
                            (graph_id, node_id),
                        ),
                        0,
                    )

    def test_ngram_high_similarity_is_not_semantic_identity(self):
        label = "Gradient algorithm mention"
        note = "The same fixture description is stored under another canonical title."
        vector = embed_text(f"{label}\n{note}")
        unrelated_id = repository.create_concept(
            "Unrelated canonical title",
            summary=note,
            embedding=vector,
        )
        graph_id = self._new_graph("不可信向量空间", "")
        repository.add_node(graph_id, label, note=note)

        result = align_graph_nodes(graph_id, propose_links=False).to_dict()

        self.assertEqual(result["pending_count"], 0)
        self.assertEqual(result["aligned_mentions"], 1)
        bound_id = repository.get_nodes(graph_id)[0]["concept_id"]
        self.assertIsNotNone(bound_id)
        self.assertNotEqual(bound_id, unrelated_id)
        self.assertEqual(repository.get_concept(bound_id)["canonical_label"], label)
        self.assertEqual(repository.get_concept(unrelated_id)["mention_count"], 1)

    def test_compatible_high_similarity_requires_identity_review(self):
        label = "Gradient algorithm mention"
        note = "A synthetic description with a matching semantic vector."
        candidate_label = "Different canonical title"
        vector = [1.0, 0.0]
        candidate_id = repository.create_concept(
            candidate_label,
            summary=note,
            embedding=vector,
            embedding_space=_TEST_SPACE_ID,
            embedding_text_sha256=concept_representation_sha256(candidate_label, note),
        )
        graph_id = self._new_graph("同空间向量待确认")
        node_id = repository.add_node(graph_id, label, note=note)
        mention_vector = ConceptVector(
            vector,
            space_id=_TEST_SPACE_ID,
            representation_sha256=concept_representation_sha256(label, note),
        )

        with patch.object(alignment_service, "encode_concept_representations", return_value=[mention_vector]):
            result = align_graph_nodes(graph_id, propose_links=False).to_dict()

        pending = self._assert_pending(result, {candidate_id})
        self.assertEqual(pending["reason"], "pending_unverified_vector_candidates")
        self.assertTrue(pending["review_id"])
        self.assertIsNone(repository.get_nodes(graph_id)[0]["concept_id"])
        self.assertEqual(repository.get_concept(candidate_id)["mention_count"], 1)
        self.assertEqual(
            self._count(
                "generation_alignment_mentions",
                "graph_id = ? AND node_id = ?",
                (graph_id, node_id),
            ),
            0,
        )

    def test_create_only_write_rejects_a_same_canonical_race_without_side_effects(self):
        graph_id = self._new_graph("并发新建冲突", "")
        label = "Race-safe canonical concept"
        note = "The candidate selection found no existing concept."
        node_id = repository.add_node(graph_id, label, note=note)

        # Simulate a concurrent writer creating the canonical concept after
        # candidate selection but before the create-only write reaches SQLite.
        existing_id = repository.create_concept(label, summary="created by competing writer")
        concept_count = len(repository.list_concepts())

        with self.assertRaises(GeneratedAlignmentConflict):
            ensure_generated_alignment(
                graph_id=graph_id,
                node_id=node_id,
                expected_label=label,
                expected_note=note,
                candidate_concept_id=None,
                summary=note,
                embedding=embed_text(f"{label}\n{note}"),
                policy_version=ALIGNMENT_POLICY_VERSION,
            )

        self.assertEqual(get_generated_alignment_state(graph_id, node_id)["status"], "unbound")
        self.assertIsNone(repository.get_nodes(graph_id)[0]["concept_id"])
        self.assertEqual(len(repository.list_concepts()), concept_count)
        self.assertIsNotNone(repository.get_concept(existing_id))
        self.assertEqual(
            self._count(
                "generation_alignment_mentions",
                "graph_id = ? AND node_id = ?",
                (graph_id, node_id),
            ),
            0,
        )

    def test_changed_exact_candidate_snapshot_is_not_bound(self):
        changes = (
            ("canonical_label", "renamed after selection"),
            ("summary", "definition changed after selection"),
            ("domain_id", "new domain after selection"),
        )
        for field, changed_value in changes:
            with self.subTest(field=field):
                graph_id = self._new_graph(f"候选快照变化-{field}", "")
                label = f"Matched alias {field}"
                note = "An exact, nonempty definition selected the candidate."
                original_summary = note
                original_domain_id = None
                candidate_id = repository.create_concept(
                    f"Original canonical {field}",
                    summary=original_summary,
                    domain_id=original_domain_id,
                )
                repository.add_concept_alias(candidate_id, label)
                node_id = repository.add_node(graph_id, label, note=note)
                mention_count = repository.get_concept(candidate_id)["mention_count"]
                post_mutation_snapshot = {}
                original_ensure = alignment_service.ensure_generated_alignment

                def mutate_candidate_before_write(**kwargs):
                    updates = {field: changed_value}
                    if field == "domain_id":
                        updates[field] = repository.create_domain(changed_value)
                    repository.update_concept(candidate_id, **updates)
                    post_mutation_snapshot["business"] = self._business_snapshot()
                    return original_ensure(**kwargs)

                with patch.object(
                    alignment_service,
                    "ensure_generated_alignment",
                    side_effect=mutate_candidate_before_write,
                ):
                    result = align_graph_nodes(graph_id, propose_links=False).to_dict()

                current_candidate = repository.get_concept(candidate_id)
                self.assertEqual(result["aligned_mentions"], 0)
                self.assertTrue(result["errors"])
                self.assertIsNone(repository.get_nodes(graph_id)[0]["concept_id"])
                self.assertEqual(get_generated_alignment_state(graph_id, node_id)["status"], "unbound")
                self.assertEqual(current_candidate["mention_count"], mention_count)
                if field == "domain_id":
                    self.assertNotEqual(current_candidate["domain_id"], original_domain_id)
                else:
                    self.assertEqual(current_candidate[field], changed_value)
                self.assertEqual(post_mutation_snapshot["business"], self._business_snapshot())
                self.assertEqual(
                    self._count(
                        "generation_alignment_mentions",
                        "graph_id = ? AND node_id = ?",
                        (graph_id, node_id),
                    ),
                    0,
                )
                self.assertEqual(
                    self._count(
                        "concept_alignment_reviews",
                        "graph_id = ? AND node_id = ?",
                        (graph_id, node_id),
                    ),
                    0,
                )

    def test_persisted_generation_result_preserves_pending_alignment_report(self):
        from app.services.generation_result import build_persisted_generation_result
        from app.web.routers.graphs import _public_pending_fields

        graph_id = self._new_graph("持久结果保留待审提及", "")
        pending = {
            "status": "pending_review",
            "graph_id": graph_id,
            "node_id": "pending-node",
            "label": "Java",
            "reason": "pending_alias_conflict",
            "review_id": "review-123",
            "candidate_ids": ["candidate-a", "candidate-b"],
            "semantic_sha256": "a" * 64,
            "created": True,
        }
        manifest = {"root_graph_id": graph_id, "chapter_graph_ids": []}
        job = {"trace": [], "total_tokens": 0}
        complete_receipt = {
            "complete": True,
            "phase_receipts": [{
                "phase_key": "alignment",
                "result": {
                    "report_details_complete": True,
                    "aligned_mentions": 2,
                    "new_concepts": [],
                    "reinforced": [],
                    "new_links": [],
                    "pending_count": 1,
                    "pending_mentions": [pending],
                },
            }],
        }
        result = build_persisted_generation_result(manifest, complete_receipt, job)

        self.assertEqual(result["pending_count"], 1)
        self.assertEqual(result["pending_mentions"], [pending])
        self.assertEqual(result["concept_report"]["pending_count"], 1)
        self.assertEqual(result["concept_report"]["pending_mentions"], [pending])

        incomplete_receipt = {
            "complete": False,
            "phase_receipts": [{
                "phase_key": "alignment",
                "result": {
                    "report_details_complete": False,
                    "pending_count": 1,
                    "pending_mentions": [pending],
                },
            }],
        }
        incomplete = build_persisted_generation_result(manifest, incomplete_receipt, job)
        self.assertNotIn("concept_report", incomplete)
        self.assertEqual(incomplete["pending_count"], 1)
        self.assertEqual(incomplete["pending_mentions"], [pending])

        legacy_receipt = {
            "complete": False,
            "phase_receipts": [{
                "phase_key": "alignment",
                "result": {"report_details_complete": False},
            }],
        }
        legacy = build_persisted_generation_result(manifest, legacy_receipt, job)
        self.assertNotIn("concept_report", legacy)
        self.assertEqual(legacy["pending_count"], 0)
        self.assertEqual(legacy["pending_mentions"], [])

        top_level_pending = {"status": "pending_review", "review_id": "top-level"}
        nested_pending = {"status": "pending_review", "review_id": "nested"}
        self.assertEqual(
            _public_pending_fields({
                "pending_count": 2,
                "pending_mentions": [top_level_pending],
                "concept_report": {
                    "pending_count": 1,
                    "pending_mentions": [nested_pending],
                },
            }),
            {"pending_count": 2, "pending_mentions": [top_level_pending]},
        )
        self.assertEqual(
            _public_pending_fields({
                "concept_report": {
                    "pending_count": 1,
                    "pending_mentions": [nested_pending],
                },
            }),
            {"pending_count": 1, "pending_mentions": [nested_pending]},
        )
        self.assertEqual(
            _public_pending_fields({}),
            {"pending_count": 0, "pending_mentions": []},
        )

    def test_similarity_link_candidate_is_pending_without_source_evidence_claim(self):
        graph_a = self._new_graph("合成相似关系来源保护-A", "")
        graph_b = self._new_graph("合成相似关系来源保护-B", "")
        label_a = "Synthetic overlap alpha"
        label_b = "Synthetic overlap beta"
        concept_a = repository.create_concept(label_a, summary="Synthetic definition A.")
        concept_b = repository.create_concept(label_b, summary="Synthetic definition B.")
        node_a = repository.add_node(graph_a, label_a, note="Synthetic source node A.")
        node_b = repository.add_node(graph_b, label_b, note="Synthetic source node B.")
        repository.update_node(node_a, concept_id=concept_a)
        repository.update_node(node_b, concept_id=concept_b)

        def encode(canonical_label: str, summary: str | None) -> ConceptVector:
            return ConceptVector(
                [1.0, 0.0],
                space_id=_TEST_SPACE_ID,
                representation_sha256=concept_representation_sha256(canonical_label, summary),
            )

        with patch.object(alignment_service, "encode_concept_representation", side_effect=encode):
            result = align_graph_nodes(graph_a)

        self.assertEqual(result.aligned, 1)
        self.assertEqual(len(result.new_links), 1)
        link_id = result.new_links[0]["id"]
        rows = self._rows(
            "SELECT source, status, evidence FROM concept_links WHERE id = ?",
            (link_id,),
        )
        self.assertEqual(len(rows), 1)
        source, status, evidence = rows[0]
        self.assertEqual(source, "embedding_similarity")
        self.assertEqual(status, "pending")
        self.assertIn("不是原文关系证据", evidence)
        self.assertEqual(repository.list_concept_link_source_evidence(link_id), [])

    def test_merge_preview_undo_preserves_alignment_learning_and_source_identity(self):
        fixture = self._create_merge_fixture()
        before = self._business_snapshot()
        pending_review_before = self._rows(
            """SELECT candidate_ids_json, payload_sha256, state
               FROM concept_alignment_reviews WHERE id = ?""",
            (fixture["pending_review_id"],),
        )
        preview_token = self._preview_merge(fixture["winner_id"], fixture["loser_id"])
        self.assertEqual(before, self._business_snapshot())
        merge_id = self._apply_merge(
            fixture["winner_id"],
            fixture["loser_id"],
            preview_token,
        )

        self.assertIsNone(repository.get_concept(fixture["loser_id"]))
        pending_review_after_merge = self._rows(
            """SELECT candidate_ids_json, payload_sha256, state
               FROM concept_alignment_reviews WHERE id = ?""",
            (fixture["pending_review_id"],),
        )
        self.assertEqual(
            pending_review_after_merge,
            [(pending_review_before[0][0], pending_review_before[0][1], "needs_refresh")],
        )
        self.assertEqual(pending_review_after_merge[0][0], f'["{fixture["loser_id"]}"]')
        self.assertEqual(
            next(
                node["concept_id"]
                for node in repository.get_nodes(fixture["graph_id"])
                if node["id"] == fixture["loser_node_id"]
            ),
            fixture["winner_id"],
        )
        self.assertEqual(
            get_generated_alignment_state(
                fixture["graph_id"], fixture["loser_node_id"]
            )["ledger"]["concept_id"],
            fixture["winner_id"],
        )
        self.assertEqual(
            self._rows(
                "SELECT id, from_concept, to_concept, status FROM concept_links WHERE id = ?",
                (fixture["link_id"],),
            ),
            [(fixture["link_id"], fixture["winner_id"], fixture["other_id"], "pending")],
        )
        self.assertEqual(
            self._rows(
                """SELECT id, graph_id, node_id FROM quiz_questions
                   WHERE id = ?""",
                (fixture["quiz_id"],),
            ),
            [(fixture["quiz_id"], fixture["graph_id"], fixture["loser_node_id"])],
        )
        self.assertEqual(
            self._rows(
                """SELECT id, graph_id, node_id, quiz_id FROM review_progress
                   WHERE id = ?""",
                (fixture["review_id"],),
            ),
            [(
                fixture["review_id"],
                fixture["graph_id"],
                fixture["loser_node_id"],
                fixture["quiz_id"],
            )],
        )
        self.assertEqual(
            self._rows(
                """SELECT concept_id FROM review_history
                   WHERE review_progress_id = ?""",
                (fixture["review_id"],),
            ),
            [(fixture["winner_id"],)],
        )
        self.assertEqual(
            (
                repository.get_graph(fixture["graph_id"])["source_id"],
                repository.get_graph(fixture["graph_id"])["source_version_id"],
            ),
            (fixture["source_id"], fixture["version_id"]),
        )
        merged_evidence = repository.list_concept_link_source_evidence(fixture["link_id"])
        self.assertEqual(len(merged_evidence), 1)
        for key in (
            "relation_id",
            "source_id",
            "source_version_id",
            "quote",
            "start",
            "end",
            "locator_status",
        ):
            self.assertEqual(merged_evidence[0][key], fixture["source_evidence"][key])

        undo = self.client.post(f"/api/v1/concepts/merges/{merge_id}/undo")
        self.assertEqual(undo.status_code, 200, undo.text)
        self.assertEqual(before, self._business_snapshot())
        self.assertEqual(
            self._rows(
                """SELECT candidate_ids_json, payload_sha256, state
                   FROM concept_alignment_reviews WHERE id = ?""",
                (fixture["pending_review_id"],),
            ),
            pending_review_before,
        )
        self.assertIsNotNone(repository.get_concept(fixture["loser_id"]))
        self.assertEqual(
            get_generated_alignment_state(
                fixture["graph_id"], fixture["loser_node_id"]
            )["ledger"]["concept_id"],
            fixture["loser_id"],
        )
        restored_evidence = repository.list_concept_link_source_evidence(fixture["link_id"])
        self.assertEqual(len(restored_evidence), 1)
        for key in (
            "relation_id",
            "source_id",
            "source_version_id",
            "quote",
            "start",
            "end",
            "locator_status",
        ):
            self.assertEqual(restored_evidence[0][key], fixture["source_evidence"][key])

    def test_stale_preview_and_link_collision_leave_business_state_unchanged(self):
        winner_id = repository.create_concept("Stale preview winner", summary="same definition")
        loser_id = repository.create_concept("Stale preview loser", summary="same definition")
        graph_id = self._new_graph("过期预览", "")
        node_id = repository.add_node(graph_id, "Stale preview loser", note="before preview")
        repository.update_node(node_id, concept_id=loser_id)

        token = self._preview_merge(winner_id, loser_id)
        pending_node_id = repository.add_node(
            graph_id,
            "新增待审提及",
            note="Review row added after merge preview.",
        )
        pending = ensure_pending_alignment(
            graph_id=graph_id,
            node_id=pending_node_id,
            expected_label="新增待审提及",
            expected_note="Review row added after merge preview.",
            reason="pending_alias_review",
            candidates=[{"concept_id": loser_id}],
            policy_version=ALIGNMENT_POLICY_VERSION,
        )
        self.assertEqual(pending["status"], "pending_review")
        before_rejected_apply = self._business_snapshot()
        merge_count = self._count("concept_merges")
        stale = self.client.post(
            "/api/v1/concepts/merge",
            json={"winner_id": winner_id, "loser_id": loser_id, "preview_token": token},
        )
        self.assertEqual(stale.status_code, 409, stale.text)
        self.assertEqual(before_rejected_apply, self._business_snapshot())
        self.assertEqual(self._count("concept_merges"), merge_count)

        winner_id = repository.create_concept("Collision winner", summary="same definition")
        loser_id = repository.create_concept("Collision loser", summary="same definition")
        other_id = repository.create_concept("Collision endpoint", summary="other")
        repository.create_concept_link(
            winner_id, other_id, "cause", 0.8, "existing confirmed relation",
            source="human", status="confirmed",
        )
        repository.create_concept_link(
            loser_id, other_id, "cause", 0.7, "candidate relation",
            source="embedding_similarity", status="pending",
        )
        token = self._preview_merge(winner_id, loser_id)
        before_collision_apply = self._business_snapshot()
        merge_count = self._count("concept_merges")
        collision = self.client.post(
            "/api/v1/concepts/merge",
            json={"winner_id": winner_id, "loser_id": loser_id, "preview_token": token},
        )
        self.assertEqual(collision.status_code, 409, collision.text)
        self.assertEqual(before_collision_apply, self._business_snapshot())
        self.assertEqual(self._count("concept_merges"), merge_count)

    def test_undo_conflict_does_not_overwrite_post_merge_changes(self):
        scenarios = ("winner_summary", "winner_alias", "winner_link", "legacy_loser_canonical_reused")

        original_capture = concept_merge_repo._capture_before

        def capture_without_identity_policy(conn, winner_id, loser_id):
            snapshot = original_capture(conn, winner_id, loser_id)
            snapshot.pop("identity_policy", None)
            return snapshot

        for scenario in scenarios:
            with self.subTest(scenario=scenario):
                winner_id = repository.create_concept(
                    f"Undo conflict winner {scenario}", summary="winner definition",
                )
                loser_label = f"Undo conflict loser {scenario}"
                loser_id = repository.create_concept(loser_label, summary="loser definition")
                if scenario == "legacy_loser_canonical_reused":
                    with patch.object(
                        concept_merge_repo, "_capture_before", side_effect=capture_without_identity_policy,
                    ):
                        token = self._preview_merge(winner_id, loser_id)
                        merge_id = self._apply_merge(winner_id, loser_id, token)
                else:
                    token = self._preview_merge(winner_id, loser_id)
                    merge_id = self._apply_merge(winner_id, loser_id, token)

                if scenario == "winner_summary":
                    repository.update_concept(winner_id, summary="edited after merge")
                elif scenario == "winner_alias":
                    repository.add_concept_alias(winner_id, f"new alias {scenario}")
                elif scenario == "winner_link":
                    other_id = repository.create_concept(
                        f"Undo conflict linked concept {scenario}", summary="third definition",
                    )
                    repository.create_concept_link(
                        winner_id,
                        other_id,
                        "cause",
                        0.7,
                        "link added after merge",
                        source="human",
                        status="confirmed",
                    )
                else:
                    repository.create_concept(
                        loser_label, summary="replacement after merge", distinct_meaning=True,
                    )

                after_edit = self._business_snapshot()
                merge_state = self._rows(
                    "SELECT state, undone_at FROM concept_merges WHERE id = ?",
                    (merge_id,),
                )
                undo = self.client.post(f"/api/v1/concepts/merges/{merge_id}/undo")

                self.assertEqual(undo.status_code, 409, undo.text)
                self.assertEqual(after_edit, self._business_snapshot())
                self.assertEqual(
                    merge_state,
                    self._rows(
                        "SELECT state, undone_at FROM concept_merges WHERE id = ?",
                        (merge_id,),
                    ),
                )
                self.assertIsNone(repository.get_concept(loser_id))
                if scenario == "winner_summary":
                    self.assertEqual(repository.get_concept(winner_id)["summary"], "edited after merge")
                if scenario == "legacy_loser_canonical_reused":
                    self.assertTrue(any(
                        item["canonical_label"] == loser_label
                        for item in repository.list_concepts()
                    ))

    def test_repeated_merge_undo_is_idempotent(self):
        winner_id = repository.create_concept("Idempotent undo winner", summary="winner definition")
        loser_id = repository.create_concept("Idempotent undo loser", summary="loser definition")
        before_merge = self._business_snapshot()
        token = self._preview_merge(winner_id, loser_id)
        merge_id = self._apply_merge(winner_id, loser_id, token)

        first = self.client.post(f"/api/v1/concepts/merges/{merge_id}/undo")
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(first.json()["data"]["state"], "undone")
        self.assertEqual(before_merge, self._business_snapshot())
        after_first_undo = self._business_snapshot()
        merge_state_after_first = self._rows(
            "SELECT state, undone_at FROM concept_merges WHERE id = ?",
            (merge_id,),
        )

        second = self.client.post(f"/api/v1/concepts/merges/{merge_id}/undo")

        self.assertEqual(second.status_code, 200, second.text)
        self.assertEqual(second.json()["data"]["state"], "undone")
        self.assertEqual(after_first_undo, self._business_snapshot())
        self.assertEqual(
            merge_state_after_first,
            self._rows(
                "SELECT state, undone_at FROM concept_merges WHERE id = ?",
                (merge_id,),
            ),
        )
        self.assertIsNotNone(repository.get_concept(winner_id))
        self.assertIsNotNone(repository.get_concept(loser_id))


if __name__ == "__main__":
    unittest.main()
