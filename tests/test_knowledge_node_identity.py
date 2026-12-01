"""Isolated QA contracts for stable graph-node and concept identities."""

from __future__ import annotations

import os
from contextlib import ExitStack
import unittest
from unittest.mock import patch


if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "knowledge-node-identity-2026-10-24":
    raise unittest.SkipTest(
        "knowledge node identity contracts require their dedicated guarded runner"
    )

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("QA node identity contracts require the shared isolated fixture first")

from app.config import config
from app.memory import database, repository
from app.memory.repos import chunk_repo
from app.services import knowledge

ISOLATION_READY = True


class KnowledgeNodeIdentityTests(unittest.TestCase):
    def setUp(self) -> None:
        previous_database_path = config.DATABASE_PATH
        isolation_root = _identity_fixture._isolation_root
        if isolation_root is None:
            raise RuntimeError("shared identity fixture has already been cleaned up")
        self.database_path = isolation_root / f"{self._testMethodName}.sqlite3"
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_database_path)
        config.DATABASE_PATH = str(self.database_path)
        database.init_db()

    def _empty_non_node_retrieval(self) -> ExitStack:
        stack = ExitStack()
        empty_result = {"items": [], "diagnostics": {}}
        stack.enter_context(patch.object(
            knowledge.source_index,
            "search_source_index_chunks_detailed",
            return_value=empty_result,
        ))
        stack.enter_context(patch.object(
            knowledge.source_index,
            "embed_texts_detailed",
            side_effect=AssertionError("QA node identity tests must not call a semantic encoder"),
        ))
        stack.enter_context(patch.object(
            chunk_repo,
            "search_content_chunks_detailed",
            return_value=empty_result,
        ))
        stack.enter_context(patch.object(repository, "search_graphs", return_value=[]))
        stack.enter_context(patch.object(repository, "search_memories", return_value=[]))
        return stack

    def _make_bound_node(
        self,
        *,
        graph_id: str,
        node_id: str,
        concept_id: str,
        label: str,
        note: str,
    ) -> None:
        repository.create_concept(
            label,
            summary=f"Synthetic definition for {concept_id}.",
            concept_id=concept_id,
            distinct_meaning=True,
        )
        repository.add_node(
            graph_id,
            label,
            note=note,
            node_id=node_id,
        )
        conn = database.get_connection(self.database_path)
        try:
            conn.execute(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ? AND graph_id = ?",
                (concept_id, node_id, graph_id),
            )
            conn.commit()
        finally:
            conn.close()

    def test_same_name_nodes_keep_both_concept_ids_and_deduplicate_repeat_node(self) -> None:
        graph_id = repository.create_graph("Synthetic QA identity graph", graph_type="markdown")
        label = "同名 QA 节点"
        note = "检索标记：两个不同概念共享这段节点说明。"
        self._make_bound_node(
            graph_id=graph_id,
            node_id="qa-node-a",
            concept_id="qa-concept-a",
            label=label,
            note=note,
        )
        self._make_bound_node(
            graph_id=graph_id,
            node_id="qa-node-b",
            concept_id="qa-concept-b",
            label=label,
            note=note,
        )

        real_search_nodes = repository.search_nodes

        def repeat_first_real_hit(*args, **kwargs):
            hits = real_search_nodes(*args, **kwargs)
            return hits + hits[:1]

        with self._empty_non_node_retrieval(), patch.object(
            repository, "search_nodes", side_effect=repeat_first_real_hit
        ):
            context, sources, diagnostics = knowledge.build_knowledge_context_detailed(
                "检索标记", context_budget=4000
            )

        sources_by_node = {source["node_id"]: source for source in sources}
        self.assertEqual(set(sources_by_node), {"qa-node-a", "qa-node-b"})
        self.assertEqual(len(sources), 2)
        self.assertEqual(
            {node_id: source["concept_id"] for node_id, source in sources_by_node.items()},
            {"qa-node-a": "qa-concept-a", "qa-node-b": "qa-concept-b"},
        )
        for node_id, concept_id in (
            ("qa-node-a", "qa-concept-a"),
            ("qa-node-b", "qa-concept-b"),
        ):
            header = f"[节点 {label} · 节点 ID：{node_id} · 概念 ID：{concept_id}]"
            self.assertEqual(context.count(header), 1)
            self.assertIn(header + "\n" + note, context)
            self.assertEqual(sources_by_node[node_id]["context_excerpt"], header + "\n" + note)
        self.assertEqual(diagnostics["candidate_counts"]["nodes"], 3)
        self.assertEqual(diagnostics["candidate_counts"]["delivered"], 2)

    def test_small_budget_cites_only_delivered_node_body_with_its_identity(self) -> None:
        graph_id = repository.create_graph("Synthetic QA budget graph", graph_type="markdown")
        node_id = "budget-node-identity"
        concept_id = "budget-concept-identity"
        label = "同名长标题节点" + "长" * 48
        note = "预算标记：本段正文较长，截断后的引用必须与实际送入上下文的字符一致。"
        self._make_bound_node(
            graph_id=graph_id,
            node_id=node_id,
            concept_id=concept_id,
            label=label,
            note=note,
        )

        header = f"[节点 {label} · 节点 ID：{node_id} · 概念 ID：{concept_id}]"
        delivered_body = note[:12]
        context_budget = len(header) + 1 + len(delivered_body)
        with self._empty_non_node_retrieval():
            header_only_context, header_only_sources, header_only_diagnostics = (
                knowledge.build_knowledge_context_detailed(
                    "预算标记", context_budget=len(header) + 1
                )
            )
        self.assertEqual(header_only_context, "")
        self.assertEqual(header_only_sources, [])
        self.assertEqual(header_only_diagnostics["candidate_counts"]["delivered"], 0)

        with self._empty_non_node_retrieval():
            context, sources, diagnostics = knowledge.build_knowledge_context_detailed(
                "预算标记", context_budget=context_budget
            )

        self.assertEqual(context, header + "\n" + delivered_body)
        self.assertEqual(len(sources), 1)
        source = sources[0]
        self.assertEqual(source["id"], node_id)
        self.assertEqual(source["node_id"], node_id)
        self.assertEqual(source["concept_id"], concept_id)
        self.assertEqual(source["locator"], {
            "kind": "graph_node",
            "graph_id": graph_id,
            "node_id": node_id,
        })
        self.assertEqual(source["context_excerpt"], context)
        self.assertEqual(source["snippet"], delivered_body)
        self.assertEqual(diagnostics["candidate_counts"]["delivered"], 1)


if not ISOLATION_READY:
    raise RuntimeError("QA node identity tests did not confirm import-time isolation")
