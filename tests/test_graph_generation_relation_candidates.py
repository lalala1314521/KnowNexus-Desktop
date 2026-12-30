"""Production graph generation keeps source-bound relation suggestions reviewable."""

import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services.graph_generation import generate_graph_fields, save_generated_graph
from app.web.server import app


SOURCE = "前置条件成立后执行提取。"
BASE_NODES = [
    {"id": "condition", "label": "前置条件成立", "node_type": "concept", "evidence": [{"quote": "前置条件成立"}]},
    {"id": "extract", "label": "执行提取", "node_type": "method", "evidence": [{"quote": "执行提取"}]},
]


def _base_output(relations=None):
    return {
        "graph_mermaid": 'graph TD\n    A["前置条件"] --> B["提取"]',
        "graph_markdown": "提取流程",
        "node_payloads": json.dumps(BASE_NODES, ensure_ascii=False),
        "knowledge_contract": {
            "schema_version": "knowledge-contract/v1",
            "main_question": "何时执行提取？",
            "key_points": [],
            "nodes": BASE_NODES,
            "relations": list(relations or []),
            "sources": [],
            "quality_issues": [],
        },
    }


# These cases exercise the independent extractor, not the compact evidence-only path.
@patch.dict(os.environ, {"LLM_CAPABILITY_TIER": "standard"})
class GraphGenerationRelationCandidatesTest(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self.temp_dir.name) / "knowledge.db")
        self.old_database_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)

    def tearDown(self):
        config.DATABASE_PATH = self.old_database_path
        self.temp_dir.cleanup()

    def test_reading_cards_and_mapped_edge_survive_save_and_http_readback(self):
        texts = ["- **容器** 依赖 **镜像**。", "镜像为只读模板。", *[f"第{i}节介绍运行配置。" for i in range(10)]]
        source = "\n".join(texts)
        reading = {"title": "容器", "outline_order": [1, 2], "key_points": [
            {"label": label, "text": text, "kind": "definition", "cite_ids": [f"S{i}"]}
            for i, (label, text) in enumerate(zip(["容器", "镜像"] + [""] * 10, texts), 1)
        ]}
        claims = {"claims": [{"subject": "容器", "subject_quote": "容器", "predicate": "依赖",
                              "object": "镜像", "object_quote": "镜像", "evidence": [texts[0]]}]}
        decisions = {"decisions": [{"claim_id": "claim-1", "action": "map", "from_node_id": "N0",
                                   "to_node_id": "N1", "relation_type": "depends", "reason": "原文明确"}]}
        with (patch("app.services.graph_generation._invoke_text", return_value=json.dumps(reading)),
              patch("app.services.relation_claim_pipeline.invoke_structured", side_effect=[claims, decisions]),
              patch("app.services.graph_generation.embed_texts_detailed",
                    return_value={"semantic_available": False, "vectors": []})):
            fields = generate_graph_fields(source, llm=SimpleNamespace(model_name="deepseek-flash", max_tokens=2048))
            self.assertNotIn("error", fields)
            self.assertIn("N0 --> N1", fields["graph_mermaid"])
            saved = save_generated_graph(
                content=source, input_type="text", source_name="容器原理", graph_mermaid=fields["graph_mermaid"],
                graph_markdown=fields["graph_markdown"], node_payloads=fields["node_payloads"], long_text_tier="S",
                long_text_chunks=[], chapter_payloads=[], knowledge_contract=fields["knowledge_contract"],
            )
        self.assertFalse(saved.get("error"), saved)
        detail = self.client.get(f"/api/v1/graphs/{saved['current_graph_id']}").json()["data"]
        labels = {n["id"]: n["label"] for n in detail["nodes"]}
        self.assertEqual(len(labels), 12)
        edge, = detail["relations"]
        self.assertEqual((labels[edge["from_node_id"]], labels[edge["to_node_id"]]), ("容器", "镜像"))
        self.assertEqual(edge["review_status"], "pending")
        self.assertEqual(edge["evidence"][0]["quote"], texts[0])

    def _generate(self, source_result, *, existing_relations=None):
        with (
            patch("app.services.graph_generation._generate_single_shot", return_value=_base_output(existing_relations)),
            patch("app.services.graph_generation.generate_source_first_relations", return_value=source_result) as generator,
        ):
            fields = generate_graph_fields(SOURCE, llm=object())
        return fields, generator

    def test_compact_does_not_run_independent_extractor(self):
        with patch.dict(os.environ, {"LLM_CAPABILITY_TIER": "compact"}):
            fields, generator = self._generate(None)
        generator.assert_not_called()
        self.assertEqual(fields["knowledge_contract"]["relation_generation"]["strategy"], "compact_evidence_only")

    def test_source_candidates_merge_and_persist_pending_with_exact_quote(self):
        extraction = {
            "relations": [{
                "id": "relation-1", "from": "src-claim-1-s", "to": "src-claim-1-o",
                "relation_type": "prerequisite", "directed": True,
                "review_status": "pending", "claim": "前置条件成立 后执行 执行提取",
                "evidence": [{"quote": SOURCE, "start": 0, "end": len(SOURCE)}],
            }],
            "endpoint_nodes": [
                {"id": "src-claim-1-s", "label": "前置条件成立", "node_type": "concept",
                 "evidence": [{"quote": "前置条件成立"}],
                 "evidence_spans": [{"quote": "前置条件成立", "start": 0, "end": 6}]},
                {"id": "src-claim-1-o", "label": "执行提取", "node_type": "concept",
                 "evidence": [{"quote": "执行提取"}],
                 "evidence_spans": [{"quote": "执行提取", "start": 7, "end": 11}]},
            ],
            "claims_extracted": 1, "claims_mapped": 1, "claims_skipped": 0,
            "quality_issues": [],
            "claim_audit": [{"claim_id": "claim-1", "status": "mapped"}],
        }
        old_edge = {
            "id": "freeform", "from": "condition", "to": "extract",
            "relation_type": "related", "directed": False,
            "review_status": "confirmed", "evidence": [{"quote": SOURCE}],
        }
        fields, generator = self._generate(extraction, existing_relations=[old_edge])

        self.assertNotIn("error", fields)
        generator.assert_called_once()
        self.assertEqual(generator.call_args.args[:2], (SOURCE, BASE_NODES))
        self.assertIsNotNone(generator.call_args.kwargs["llm"])
        self.assertEqual(generator.call_args.kwargs["include_source_endpoints"], True)
        self.assertIs(generator.call_args.kwargs["require_explicit_type_cue"], True)
        self.assertIs(generator.call_args.kwargs["strict_direction"], True)
        contract = fields["knowledge_contract"]
        self.assertEqual({edge["relation_type"] for edge in contract["relations"]}, {"prerequisite", "related"})
        self.assertEqual({edge["review_status"] for edge in contract["relations"]}, {"pending"})
        self.assertEqual(len(contract["nodes"]), 4)
        self.assertEqual(contract["relation_generation"]["source_first_candidate_count"], 1)
        self.assertEqual(contract["relation_generation"]["candidate_count"], 2)
        evidence = contract["relations"][0]["evidence"][0]
        self.assertEqual(SOURCE[evidence["start"]:evidence["end"]], evidence["quote"])

        saved = save_generated_graph(
            content=SOURCE, input_type="text", source_name="关系候选闭环",
            graph_mermaid=fields["graph_mermaid"], graph_markdown=fields["graph_markdown"],
            node_payloads=fields["node_payloads"], long_text_tier="S",
            long_text_chunks=[], chapter_payloads=[], knowledge_contract=contract,
        )
        self.assertFalse(saved.get("error"), saved)
        graph_id = saved["current_graph_id"]
        readback = self.client.get(f"/api/v1/graphs/{graph_id}")
        self.assertEqual(readback.status_code, 200, readback.text)
        edges = readback.json()["data"]["structure"]["edges"]
        self.assertEqual(len(edges), 2)
        self.assertEqual({edge["relation_type"] for edge in edges}, {"prerequisite", "related"})
        self.assertEqual({edge["status"] for edge in edges}, {"pending"})
        self.assertTrue(all(SOURCE in edge["evidence"] for edge in edges))
        stored_relations = repository.list_graph_relations(graph_id)
        self.assertEqual(len(stored_relations), 2)
        self.assertEqual({relation["review_status"] for relation in stored_relations}, {"pending"})

    def test_successful_empty_extraction_preserves_existing_edges_pending(self):
        fields, _ = self._generate({
            "relations": [], "endpoint_nodes": [], "claims_extracted": 0,
            "claims_mapped": 0, "claims_skipped": 0,
            "quality_issues": [], "claim_audit": [],
        }, existing_relations=[{
            "id": "ungrounded", "from": "condition", "to": "extract",
            "relation_type": "cause", "directed": True, "evidence": [{"quote": SOURCE}],
        }])

        self.assertEqual(len(fields["knowledge_contract"]["relations"]), 1)
        self.assertEqual(fields["knowledge_contract"]["relations"][0]["review_status"], "pending")
        self.assertEqual(fields["knowledge_contract"]["relation_generation"]["source_first_candidate_count"], 0)
        self.assertEqual(fields["knowledge_contract"]["relation_generation"]["candidate_count"], 1)

    def test_generation_failure_keeps_existing_candidates_pending(self):
        original = [{
            "id": "fallback", "from": "condition", "to": "extract",
            "relation_type": "related", "directed": False,
            "review_status": "confirmed", "evidence": [{"quote": SOURCE}],
        }]
        with (
            patch("app.services.graph_generation._generate_single_shot", return_value=_base_output(original)),
            patch("app.services.graph_generation.generate_source_first_relations", side_effect=RuntimeError("provider unavailable")),
        ):
            fields = generate_graph_fields(SOURCE, llm=object())

        self.assertNotIn("error", fields)
        self.assertEqual(fields["knowledge_contract"]["relations"][0]["review_status"], "pending")
        self.assertEqual(fields["knowledge_contract"]["relation_generation"]["status"], "failed")
        self.assertIn(
            "source_first_relation_generation_failed",
            {issue["code"] for issue in fields["knowledge_contract"]["quality_issues"]},
        )


if __name__ == "__main__":
    unittest.main()
