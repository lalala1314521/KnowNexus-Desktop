"""Contract validation, long-text evidence merge, and reviewer write tests."""

import os
import tempfile
import unittest
import json
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services.knowledge_contract import relation_indices_with_blocking_issues, validate_knowledge_contract
from app.services.knowledge_eval import (
    DEFAULT_DATASET,
    FROZEN_BASELINE_DATASET_V1,
    build_report,
    load_dataset,
    score_reviewed_sample,
    validate_dataset,
)
from app.services.longtext import _extract_chunk_payload, _merge_extractions, _merge_key_points, map_reduce
from app.services.graph_generation import _extract_knowledge_contract, save_generated_graph
from app.services.llm import get_llm
from app.services.relation_audit import (
    RelationAuditError,
    audit_graph_relations,
    validate_relation_audit_response,
)
from app.services.relation_claim_pipeline import (
    RelationClaimError,
    _has_explicit_type_cue,
    _source_windows,
    _validate_alignment,
    _validate_claims,
    generate_source_first_relations,
)
from app.web.server import app


SOURCE = "升温后平均间距增加，所以样本长度通常增加。"


class KnowledgeContractValidationTest(unittest.TestCase):
    def test_duplicate_relation_ids_are_retained_but_second_edge_is_blocked(self):
        contract = {
            "nodes": [{"id": "a", "label": "A"}, {"id": "b", "label": "B"}, {"id": "c", "label": "C"}],
            "relations": [
                {"id": "same", "from": "a", "to": "b", "relation_type": "cause", "evidence": [{"quote": SOURCE}]},
                {"id": "same", "from": "a", "to": "c", "relation_type": "cause", "evidence": [{"quote": SOURCE}]},
            ],
        }
        normalized, issues = validate_knowledge_contract(contract, SOURCE)
        self.assertEqual(len(normalized["relations"]), 2)
        self.assertIn("duplicate_relation_id", {item["code"] for item in issues})
        self.assertEqual(relation_indices_with_blocking_issues(issues), {1})

    def test_default_deepseek_model_and_generation_timeout_are_configurable(self):
        with patch.object(config, "DEEPSEEK_CHAT_MODEL", "deepseek-flash"), \
             patch.object(config, "LLM_REQUEST_TIMEOUT", 120), \
             patch.object(config, "LLM_OUTPUT_TOKENS", 6144), \
             patch("app.services.model_profiles.active_model_configuration",
                   return_value=("deepseek", "deepseek-flash", "test-only", None)), \
             patch("langchain_deepseek.ChatDeepSeek") as factory:
            get_llm()
        factory.assert_called_once_with(
            model="deepseek-flash",
            max_tokens=6144,
            api_key="test-only",
            base_url=config.DEEPSEEK_BASE_URL,
            temperature=0.2,
            max_retries=1,
            timeout=120,
        )

    def test_valid_contract_attaches_stable_source_offsets(self):
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "升温后样本为什么变长？",
            "key_points": [{
                "id": "kp-1", "kind": "conclusion", "text": "样本长度通常增加。",
                "importance_reason": "主结论", "evidence": [{"quote": "样本长度通常增加。"}],
            }],
            "nodes": [{"id": "heat", "label": "升温"}, {"id": "length", "label": "长度"}],
            "relations": [{
                "id": "rel-1", "from": "heat", "to": "length", "relation_type": "causes",
                "evidence": [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
            }],
        }
        normalized, issues = validate_knowledge_contract(contract, SOURCE)
        self.assertEqual(issues, [])
        self.assertEqual(normalized["relations"][0]["relation_type"], "cause")
        point_evidence = normalized["key_points"][0]["evidence"][0]
        self.assertEqual(SOURCE[point_evidence["start"]:point_evidence["end"]], point_evidence["quote"])
        self.assertTrue(normalized["relations"][0]["directed"])

    def test_invalid_id_endpoint_cycle_and_quote_are_retained_as_issues(self):
        contract = {
            "main_question": "问题",
            "key_points": [],
            "nodes": [
                {"id": "a", "label": "A", "parent_id": "b"},
                {"id": "a", "label": "A重复", "parent_id": "a"},
                {"id": "b", "label": "B", "parent_id": "a", "related_nodes": ["missing"]},
            ],
            "relations": [
                {"from": "a", "to": "missing", "relation_type": "cause", "evidence": [{"quote": "不是原文"}]},
                {"from": "a", "to": "b", "relation_type": "supports", "evidence": [{"quote": "不是原文"}]},
            ],
        }
        normalized, issues = validate_knowledge_contract(contract, SOURCE)
        codes = {issue["code"] for issue in issues}
        self.assertTrue({
            "duplicate_node_id", "hierarchy_cycle", "invalid_related_endpoint",
            "invalid_relation_endpoint", "evidence_outside_source",
        }.issubset(codes))
        self.assertEqual(len(normalized["nodes"]), 3)
        self.assertEqual(normalized["relations"][0]["evidence"][0]["quote"], "不是原文")

    def test_question_anchors_direction_mismatch_and_missing_evidence_are_flagged(self):
        contract = {
            "main_question": "问题",
            "nodes": [
                {"id": "q", "label": "主问题", "node_type": "question"},
                {"id": "heat", "label": "升温", "node_type": "concept"},
                {"id": "length", "label": "长度", "node_type": "conclusion"},
            ],
            "relations": [
                {
                    "id": "question-edge", "from": "q", "to": "heat",
                    "relation_type": "related", "directed": False,
                    "evidence": [{"quote": SOURCE}],
                },
                {
                    "id": "directed-related", "from": "heat", "to": "length",
                    "relation_type": "related", "directed": True,
                    "evidence": [{"quote": SOURCE}],
                },
                {
                    "id": "no-evidence", "from": "heat", "to": "length",
                    "relation_type": "cause", "directed": True,
                    "evidence": [],
                },
            ],
        }
        normalized, issues = validate_knowledge_contract(contract, SOURCE)
        codes = {issue["code"] for issue in issues}
        self.assertTrue({
            "question_relation_endpoint", "relation_direction_mismatch", "relation_missing_evidence",
        }.issubset(codes))
        self.assertEqual(len(normalized["relations"]), 3)

    def test_legacy_adapter_does_not_promote_untyped_related_nodes(self):
        nodes = [
            {"id": "a", "label": "A", "node_type": "concept", "related_nodes": ["b"]},
            {"id": "b", "label": "B", "node_type": "concept", "related_nodes": ["a"]},
        ]
        contract = _extract_knowledge_contract("", json.dumps(nodes, ensure_ascii=False))
        self.assertEqual(contract["relations"], [])
        self.assertEqual(
            sum(issue["code"] == "legacy_untyped_relation_not_promoted" for issue in contract["quality_issues"]),
            2,
        )

        typed = _extract_knowledge_contract("", json.dumps([
            {"id": "a", "label": "A", "node_type": "concept", "relation_type": "related", "related_nodes": ["b"]},
            {"id": "b", "label": "B", "node_type": "concept"},
        ], ensure_ascii=False))
        self.assertEqual(typed["relations"][0]["relation_type"], "related")
        self.assertFalse(typed["relations"][0]["directed"])

    def test_relation_audit_requires_one_valid_opinion_per_candidate(self):
        valid = validate_relation_audit_response({"reviews": [
            {"candidate_id": "r-1", "decision": "accept", "reason": "原文直接说明该联系"},
            {"candidate_id": "r-2", "decision": "reject", "reason": "引用没有表达这两个端点之间的关系"},
        ]}, ["r-1", "r-2"])
        self.assertEqual(valid["r-1"]["decision"], "accept")
        with self.assertRaises(RelationAuditError):
            validate_relation_audit_response({"reviews": [
                {"candidate_id": "r-1", "decision": "accept", "reason": "支持"},
            ]}, ["r-1", "r-2"])
        with self.assertRaises(RelationAuditError):
            validate_relation_audit_response({"reviews": [
                {"candidate_id": "r-1", "decision": "accept", "reason": "支持"},
                {"candidate_id": "r-1", "decision": "reject", "reason": "拒绝"},
            ]}, ["r-1"])


class RelationAuditServiceTest(unittest.TestCase):
    def test_audit_batches_cover_every_candidate_with_endpoint_context(self):
        nodes = [
            {"id": "heat", "label": "升温"},
            {"id": "length", "label": "长度"},
            {"id": "unused", "label": "未参与关系的节点"},
        ]
        relations = [{
            "id": f"rel-{index}", "from_node_id": "heat", "to_node_id": "length",
            "relation_type": "cause", "directed": True,
            "evidence": [{"quote": SOURCE}],
        } for index in range(21)]

        def respond(prompt, llm=None, retries=1):
            relation_json = prompt.split("待审核候选关系：\n", 1)[1].split("\n\n只输出 JSON：", 1)[0]
            candidates = json.loads(relation_json)
            node_json = prompt.split("节点：\n", 1)[1].split("\n\n待审核候选关系：", 1)[0]
            prompt_nodes = json.loads(node_json)
            self.assertEqual({node["id"] for node in prompt_nodes}, {"heat", "length"})
            return {"reviews": [{
                "candidate_id": candidate["candidate_id"],
                "decision": "accept", "reason": "引文直接表达端点关系",
            } for candidate in candidates]}

        with patch("app.services.relation_audit.invoke_structured", side_effect=respond) as invoke:
            result = audit_graph_relations(SOURCE, nodes, relations, llm=object())

        self.assertEqual(invoke.call_count, 2)
        self.assertEqual(result["reviewed_count"], len(relations))
        self.assertEqual({row["candidate_id"] for row in result["reviews"]}, {row["id"] for row in relations})


class SourceFirstRelationPipelineTest(unittest.TestCase):
    def test_windows_preserve_exact_offsets_with_overlap(self):
        source = ("第一句。" * 3000) + "尾句。"
        windows = _source_windows(source)
        self.assertGreater(len(windows), 1)
        for start, end, text in windows:
            self.assertEqual(source[start:end], text)
        for left, right in zip(windows, windows[1:]):
            self.assertLess(right[0], left[1])

    def test_claim_evidence_must_contain_both_endpoints_and_predicate(self):
        response = {"claims": [{
            "subject": "温度", "subject_quote": "温度升高",
            "predicate": "使", "object": "平均间距",
            "object_quote": "平均间距增加", "evidence": ["平均间距增加。"],
        }]}
        claims, issues = _validate_claims(response, "温度升高使平均间距增加。")
        self.assertEqual(claims, [])
        self.assertEqual(issues[0]["code"], "relation_claim_incomplete_evidence")

    def test_alignment_isolates_bad_candidates_and_reports_missing_decisions(self):
        claims = [
            {"claim_id": "claim-1"},
            {"claim_id": "claim-2"},
            {"claim_id": "claim-3"},
        ]
        response = {"decisions": [
            {"claim_id": "claim-1", "action": "map", "from_node_id": "missing", "to_node_id": "b", "relation_type": "cause", "reason": "不应保留"},
            {"claim_id": "claim-2", "action": "map", "from_node_id": "a", "to_node_id": "b", "relation_type": "cause", "reason": "有效候选"},
        ]}
        decisions, issues = _validate_alignment(response, claims, {"a", "b"})
        self.assertEqual(set(decisions), {"claim-2"})
        self.assertEqual(
            {issue["code"] for issue in issues},
            {"relation_claim_invalid_mapping", "relation_claim_missing_mapping"},
        )

    def test_duplicate_mapping_cannot_rescue_an_invalid_first_candidate(self):
        decisions, issues = _validate_alignment({"decisions": [
            {"claim_id": "claim-1", "action": "map", "from_node_id": "missing", "to_node_id": "b", "relation_type": "cause", "reason": "无效端点"},
            {"claim_id": "claim-1", "action": "map", "from_node_id": "a", "to_node_id": "b", "relation_type": "cause", "reason": "重复映射"},
        ]}, [{"claim_id": "claim-1"}], {"a", "b"})
        self.assertEqual(decisions, {})
        self.assertEqual(
            {issue["code"] for issue in issues},
            {"relation_claim_invalid_mapping", "relation_claim_duplicate_mapping"},
        )

    def test_question_nodes_are_excluded_and_bad_mapping_does_not_drop_other_claims(self):
        source = "温度升高导致间距增大。间距增大包括晶格扩张。"
        nodes = [
            {"id": "heat", "label": "温度升高"},
            {"id": "spacing", "label": "间距增大"},
            {"id": "lattice", "label": "晶格扩张"},
            {"id": "question", "label": "为什么间距增大？", "node_type": "question"},
        ]
        extraction = {"claims": [
            {"subject": "温度升高", "subject_quote": "温度升高", "predicate": "导致", "object": "间距增大", "object_quote": "间距增大", "evidence": ["温度升高导致间距增大。"]},
            {"subject": "间距增大", "subject_quote": "间距增大", "predicate": "包括", "object": "晶格扩张", "object_quote": "晶格扩张", "evidence": ["间距增大包括晶格扩张。"]},
        ]}

        def respond(prompt, llm=None, retries=1):
            if "只输出 JSON：\n{\"claims\"" in prompt:
                return extraction
            node_rows = json.loads(prompt.split("现有节点：\n", 1)[1].split("\n\n待映射命题：", 1)[0])
            self.assertNotIn("question", {node["id"] for node in node_rows})
            return {"decisions": [
                {"claim_id": "claim-1", "action": "map", "from_node_id": "question", "to_node_id": "spacing", "relation_type": "cause", "reason": "无效问题锚点"},
                {"claim_id": "claim-2", "action": "map", "from_node_id": "spacing", "to_node_id": "lattice", "relation_type": "contains", "reason": "原文明确写包括"},
            ]}

        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=respond,
        ):
            result = generate_source_first_relations(source, nodes, llm=object())

        self.assertEqual(result["claims_extracted"], 2)
        self.assertEqual(result["claims_mapped"], 1, result)
        self.assertEqual(result["claims_skipped"], 1)
        self.assertEqual(len(result["relations"]), 1)
        self.assertEqual(result["relations"][0]["from"], "spacing")
        self.assertEqual(result["relations"][0]["relation_type"], "contains")

    def test_relation_type_requires_a_cue_in_the_extracted_predicate(self):
        source = "温度升高使平均间距增加，因此整体长度增大。"
        claim = {
            "subject": "学习效率", "subject_quote": "学习效率", "predicate": "增加",
            "object": "收敛速度", "object_quote": "收敛速度", "evidence": [source],
        }
        self.assertFalse(_has_explicit_type_cue("cause", claim))

        contextual_claim = {
            **claim,
            "subject_quote": "平均间距",
            "object_quote": "整体长度",
        }
        self.assertTrue(_has_explicit_type_cue("cause", contextual_claim))

    def test_reviewed_dependency_and_postcondition_cues_are_recognized(self):
        self.assertTrue(_has_explicit_type_cue("depends", {
            "predicate": "需要",
            "subject_quote": "因果主张",
            "object_quote": "比较设计",
            "evidence": ["因果主张需要比较设计支持。"],
        }))
        self.assertTrue(_has_explicit_type_cue("prerequisite", {
            "predicate": "后创建",
            "subject_quote": "正文修订",
            "object_quote": "新版本",
            "evidence": ["正文修订后创建新版本。"],
        }))
        self.assertTrue(_has_explicit_type_cue("related", {
            "predicate": "通常伴随更多停顿",
            "subject_quote": "转弯次数",
            "object_quote": "更多停顿",
            "evidence": ["增加转弯次数通常伴随更多停顿。"],
        }))
        self.assertTrue(_has_explicit_type_cue("cause", {
            "predicate": "会让",
            "subject_quote": "统一增加坡度权重",
            "object_quote": "路线变长",
            "evidence": ["统一增加坡度权重会让路线变长。"],
        }))
        self.assertTrue(_has_explicit_type_cue("cause", {
            "predicate": "可能增加",
            "subject_quote": "统一增加坡度权重",
            "object_quote": "过街次数",
            "evidence": ["统一增加坡度权重可能增加过街次数。"],
        }))
        self.assertFalse(_has_explicit_type_cue("cause", {
            "predicate": "有关",
            "subject_quote": "圆环",
            "object_quote": "月牙",
            "evidence": ["坡度权重会让路线变长；圆环与月牙有关。"],
        }))
        self.assertFalse(_has_explicit_type_cue("cause", {
            "predicate": "只是",
            "subject_quote": "甲",
            "object_quote": "丁",
            "evidence": ["甲导致乙；丙只是丁。"],
        }))

    def test_source_endpoint_anchors_rescue_a_collapsed_graph_node(self):
        source = "正文修订后创建新版本。"
        nodes = [
            {"id": "question", "label": "如何管理版本？", "node_type": "question"},
            {"id": "whole", "label": source, "evidence": [{"quote": source}]},
        ]
        extraction = {"claims": [{
            "subject": "正文修订", "subject_quote": "正文修订",
            "predicate": "后创建", "object": "新版本", "object_quote": "新版本",
            "evidence": [source],
        }]}

        def respond(prompt, llm=None, retries=1):
            if "只输出 JSON：\n{\"claims\"" in prompt:
                return extraction
            node_rows = json.loads(prompt.split("现有节点：\n", 1)[1].split("\n\n待映射命题：", 1)[0])
            self.assertNotIn("question", {row["id"] for row in node_rows})
            endpoints = {
                row["source_endpoint"]["role"]: row["id"]
                for row in node_rows
                if row.get("source_endpoint", {}).get("claim_id") == "claim-1"
            }
            self.assertEqual(set(endpoints), {"subject", "object"})
            return {"decisions": [{
                "claim_id": "claim-1", "action": "map",
                "from_node_id": endpoints["subject"], "to_node_id": endpoints["object"],
                "relation_type": "prerequisite", "reason": "正文修订后创建新版本，明确先后。",
            }]}

        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=respond,
        ):
            result = generate_source_first_relations(
                source, nodes, llm=object(), include_source_endpoints=True
            )

        self.assertEqual(result["claims_mapped"], 1, result)
        self.assertEqual(len(result["relations"]), 1)
        self.assertEqual(len(result["endpoint_nodes"]), 2)
        self.assertEqual(
            {(span["quote"], source[span["start"]:span["end"]])
             for node in result["endpoint_nodes"] for span in node["evidence_spans"]},
            {("正文修订", "正文修订"), ("新版本", "新版本")},
        )
        self.assertEqual(
            {result["relations"][0]["from"], result["relations"][0]["to"]},
            {node["id"] for node in result["endpoint_nodes"]},
        )

    def test_source_endpoint_from_another_claim_is_rejected(self):
        source = "甲导致乙。丙导致丁。"
        nodes = [{"id": "whole", "label": "整体结论", "evidence": [{"quote": source}]}]
        extraction = {"claims": [
            {"subject": "甲", "subject_quote": "甲", "predicate": "导致", "object": "乙", "object_quote": "乙", "evidence": ["甲导致乙。"]},
            {"subject": "丙", "subject_quote": "丙", "predicate": "导致", "object": "丁", "object_quote": "丁", "evidence": ["丙导致丁。"]},
        ]}

        def respond(prompt, llm=None, retries=1):
            if "只输出 JSON：\n{\"claims\"" in prompt:
                return extraction
            node_rows = json.loads(prompt.split("现有节点：\n", 1)[1].split("\n\n待映射命题：", 1)[0])
            endpoints = {
                row["source_endpoint"]["claim_id"] + ":" + row["source_endpoint"]["role"]: row["id"]
                for row in node_rows if row.get("source_endpoint")
            }
            return {"decisions": [{
                "claim_id": "claim-1", "action": "map",
                "from_node_id": endpoints["claim-2:subject"], "to_node_id": endpoints["claim-1:object"],
                "relation_type": "cause", "reason": "端点错误，用于验证隔离。",
            }, {
                "claim_id": "claim-2", "action": "skip", "reason": "不需要候选。",
            }]}

        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=respond,
        ):
            result = generate_source_first_relations(
                source, nodes, llm=object(), include_source_endpoints=True
            )

        self.assertEqual(result["relations"], [])
        self.assertIn("relation_claim_cross_claim_endpoint", {
            issue["code"] for issue in result["quality_issues"]
        })

    def test_source_first_pipeline_maps_only_validated_claims(self):
        source = "温度升高使平均间距增加。"
        nodes = [
            {"id": "heat", "label": "温度升高", "note": "输入条件"},
            {"id": "spacing", "label": "平均间距增加", "note": "观察结果"},
        ]
        extraction = {"claims": [{
            "subject": "温度升高", "subject_quote": "温度升高",
            "predicate": "使", "object": "平均间距增加",
            "object_quote": "平均间距增加", "evidence": [source],
        }]}
        alignment = {"decisions": [{
            "claim_id": "claim-1", "action": "map",
            "from_node_id": "heat", "to_node_id": "spacing",
            "relation_type": "cause", "reason": "原文用‘使’明确表达原因与结果",
        }]}
        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=[extraction, alignment],
        ) as invoke:
            result = generate_source_first_relations(source, nodes, llm=object())

        self.assertEqual(invoke.call_count, 2)
        self.assertEqual(result["claims_extracted"], 1)
        self.assertEqual(result["claims_mapped"], 1)
        relation = result["relations"][0]
        self.assertEqual((relation["from"], relation["to"], relation["relation_type"]), ("heat", "spacing", "cause"))
        evidence = relation["evidence"][0]
        self.assertEqual(source[evidence["start"]:evidence["end"]], evidence["quote"])

    def test_production_candidates_do_not_drop_typed_claims_for_lexical_cue_mismatch(self):
        source = "甲先于乙完成。"
        nodes = [{"id": "a", "label": "甲"}, {"id": "b", "label": "乙"}]
        extraction = {"claims": [{
            "subject": "甲", "subject_quote": "甲", "predicate": "先于",
            "object": "乙", "object_quote": "乙", "evidence": [source],
        }]}
        alignment = {"decisions": [{
            "claim_id": "claim-1", "action": "map", "from_node_id": "a", "to_node_id": "b",
            "relation_type": "prerequisite", "reason": "原文明示先后顺序",
        }]}
        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=[extraction, alignment],
        ):
            result = generate_source_first_relations(
                source, nodes, llm=object(), require_explicit_type_cue=False,
            )

        self.assertEqual(len(result["relations"]), 1)
        relation = result["relations"][0]
        self.assertEqual(relation["relation_type"], "prerequisite")
        self.assertEqual(relation["review_status"], "pending")
        self.assertEqual(source[relation["evidence"][0]["start"]:relation["evidence"][0]["end"]], source)

    def test_explicit_operation_order_corrects_cause_to_prerequisite(self):
        source = "正文修订后创建新版本，不覆盖旧版本。"
        nodes = [{"id": "revise", "label": "正文修订"}, {"id": "version", "label": "新版本"}]
        extraction = {"claims": [{
            "subject": "正文修订", "subject_quote": "正文修订", "predicate": "创建",
            "object": "新版本", "object_quote": "新版本", "evidence": [source],
        }]}
        alignment = {"decisions": [{
            "claim_id": "claim-1", "action": "map", "from_node_id": "revise", "to_node_id": "version",
            "relation_type": "cause", "reason": "后创建表示因果",
        }]}
        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=[extraction, alignment],
        ):
            result = generate_source_first_relations(source, nodes, llm=object())

        self.assertEqual(result["relations"][0]["relation_type"], "prerequisite")
        self.assertEqual(
            result["claim_audit"][0]["type_correction"],
            {"from": "cause", "to": "prerequisite"},
        )

    def test_unmapped_claim_is_reported_and_not_turned_into_an_edge(self):
        source = "温度升高使平均间距增加。"
        nodes = [
            {"id": "heat", "label": "温度升高"},
            {"id": "spacing", "label": "平均间距增加"},
        ]
        extraction = {"claims": [{
            "subject": "温度升高", "subject_quote": "温度升高",
            "predicate": "使", "object": "平均间距增加",
            "object_quote": "平均间距增加", "evidence": [source],
        }]}
        skipped = {"decisions": [{
            "claim_id": "claim-1", "action": "skip", "reason": "无法判断是否为原文主张",
        }]}
        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=[extraction, skipped],
        ):
            result = generate_source_first_relations(source, nodes, llm=object())

        self.assertEqual(result["relations"], [])
        self.assertEqual(result["claims_skipped"], 1)
        self.assertEqual(result["quality_issues"][0]["code"], "relation_claim_unmapped")


class LongTextContractMergeTest(unittest.TestCase):
    def test_chunk_map_preserves_multiple_exact_evidence_quotes(self):
        def extract(prompt, llm=None, retries=1):
            return {
                "concepts": [{"label": "结论", "note": "", "evidence": [{"quote": "第一句。"}, {"quote": "第二句。"}]}],
                "relations": [{"from": "条件", "to": "结论", "relation_type": "supports", "evidence": [{"quote": "第一句。"}, {"quote": "第二句。"}]}],
            }

        with patch("app.services.longtext.invoke_structured", side_effect=extract):
            concepts, relations, _, _ = _extract_chunk_payload("第一句。第二句。", llm=object())

        self.assertEqual(concepts[0]["evidence"], ["第一句。", "第二句。"])
        self.assertEqual(relations[0]["evidence"], ["第一句。", "第二句。"])

    def test_cross_chunk_key_points_and_relation_evidence_are_unioned(self):
        points = _merge_key_points([
            [{"id": "kp-a", "kind": "conclusion", "text": "主结论", "importance_reason": "原因一", "evidence": [{"quote": "第一段依据"}]}],
            [{"id": "kp-b", "kind": "conclusion", "text": "主结论", "importance_reason": "原因二", "evidence": [{"quote": "第二段依据"}]}],
        ])
        self.assertEqual(len(points), 1)
        self.assertEqual(points[0]["evidence"], ["第一段依据", "第二段依据"])
        self.assertIn("原因二", points[0]["importance_reason"])

        concepts, relations = _merge_extractions([
            ([], [{"from": "A", "to": "B", "relation_type": "cause", "evidence": "因果依据一"}]),
            ([], [
                {"from": "A", "to": "B", "relation_type": "causes", "evidence": "因果依据二"},
                {"from": "A", "to": "B", "relation_type": "contrast", "evidence": "对比依据"},
            ]),
        ])
        self.assertEqual(concepts, [])
        self.assertEqual(len(relations), 2)
        cause = next(item for item in relations if item["relation_type"] == "causes")
        self.assertEqual(cause["evidence"], ["因果依据一", "因果依据二"])

    def test_map_reduce_returns_cross_chunk_key_points_and_edge_evidence(self):
        source = "第一段完整依据。\n第二段完整依据。"
        chunks = [{"text": "第一段完整依据。", "char_start": 0, "char_end": 8}, {"text": "第二段完整依据。", "char_start": 9, "char_end": len(source)}]

        def extract(prompt, llm=None, retries=1):
            first = "第一段完整依据。" in prompt
            evidence = "第一段完整依据。" if first else "第二段完整依据。"
            return {
                "main_question": "两段共同回答什么？",
                "key_points": [{
                    "id": "kp-1", "kind": "conclusion", "text": "跨块核心重点",
                    "importance_reason": "共同解释材料主线", "evidence": [{"quote": evidence}],
                }],
                "concepts": [{"label": "概念A", "note": "", "evidence": evidence}, {"label": "概念B", "note": "", "evidence": evidence}],
                "relations": [{"from": "概念A", "to": "概念B", "relation_type": "supports", "evidence": evidence}],
            }

        with patch("app.services.longtext.chunk_content", return_value=chunks), \
             patch("app.services.longtext.invoke_structured", side_effect=extract):
            result = map_reduce(source, llm=object())

        contract = result["knowledge_contract"]
        self.assertEqual(len(contract["key_points"]), 1)
        point_quotes = {item["quote"] for item in contract["key_points"][0]["evidence"]}
        relation_quotes = {item["quote"] for item in contract["relations"][0]["evidence"]}
        self.assertEqual(point_quotes, {"第一段完整依据。", "第二段完整依据。"})
        self.assertEqual(relation_quotes, {"第一段完整依据。", "第二段完整依据。"})
        _, issues = validate_knowledge_contract(contract, source)
        self.assertFalse([issue for issue in issues if issue["severity"] == "error"])

    def test_single_shot_contract_is_saved_with_remapped_relation_endpoints(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "knowledge.db"
            old_path = config.DATABASE_PATH
            config.DATABASE_PATH = str(db_path)
            try:
                init_db()
                contract = {
                    "schema_version": "knowledge-contract/v1",
                    "main_question": "升温后样本为何变长？",
                    "key_points": [{
                        "id": "kp-1", "kind": "conclusion", "text": "样本长度通常增加。",
                        "importance_reason": "核心结论", "evidence": [{"quote": "样本长度通常增加。"}],
                    }],
                    "nodes": [
                        {"id": "question", "label": "主问题", "node_type": "question", "related_nodes": ["heat"]},
                        {"id": "heat", "label": "升温", "note": "温度上升", "node_type": "concept", "related_nodes": ["question"]},
                        {"id": "length", "label": "长度", "note": "整体尺寸", "node_type": "conclusion"},
                    ],
                    "relations": [
                        {
                            "id": "rel-1", "from": "heat", "to": "length", "relation_type": "cause",
                            "directed": True, "review_status": "pending",
                            "evidence": [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
                        },
                        {
                            "id": "rel-invalid", "from": "heat", "to": "length", "relation_type": "telepathy",
                            "directed": True, "review_status": "pending",
                            "evidence": [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
                        },
                        {
                            "id": "rel-question", "from": "question", "to": "heat", "relation_type": "related",
                            "directed": False, "review_status": "pending",
                            "evidence": [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
                        },
                        {
                            "id": "rel-directed-related", "from": "heat", "to": "length", "relation_type": "related",
                            "directed": True, "review_status": "pending",
                            "evidence": [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
                        },
                        {
                            "id": "rel-no-evidence", "from": "heat", "to": "length", "relation_type": "supports",
                            "directed": True, "review_status": "pending", "evidence": [],
                        },
                    ],
                }
                saved = save_generated_graph(
                    content=SOURCE,
                    input_type="text",
                    source_name="测试材料",
                    graph_mermaid='graph TD\n    A["升温"] --> B["长度"]',
                    graph_markdown="",
                    node_payloads=json.dumps(contract["nodes"], ensure_ascii=False),
                    long_text_tier="S",
                    long_text_chunks=[],
                    chapter_payloads=[],
                    knowledge_contract=contract,
                )
                self.assertFalse(saved.get("error"))
                graph_id = saved["current_graph_id"]
                stored_contract = repository.get_graph_content_contract(graph_id)
                self.assertEqual(stored_contract["main_question"], contract["main_question"])
                self.assertEqual(stored_contract["review_status"], "pending")
                self.assertIn("invalid_relation_type", {issue["code"] for issue in stored_contract["quality_issues"]})
                issue_codes = {issue["code"] for issue in stored_contract["quality_issues"]}
                self.assertTrue({
                    "question_relation_endpoint", "relation_direction_mismatch", "relation_missing_evidence",
                }.issubset(issue_codes))
                relations = repository.list_graph_relations(graph_id)
                self.assertEqual(len(relations), 1)
                nodes = repository.get_nodes(graph_id)
                node_ids = {node["id"] for node in nodes}
                self.assertIn(relations[0]["from_node_id"], node_ids)
                self.assertIn(relations[0]["to_node_id"], node_ids)
                question_node = next(node for node in nodes if node["node_type"] == "question")
                self.assertEqual(question_node["related_nodes"], [])
                heat_node = next(node for node in nodes if node["label"] == "升温")
                length_node = next(node for node in nodes if node["label"] == "长度")
                self.assertEqual(heat_node["related_nodes"], [length_node["id"]])
                self.assertEqual(length_node["related_nodes"], [heat_node["id"]])
                quote = relations[0]["evidence"][0]
                self.assertEqual(SOURCE[quote["start"]:quote["end"]], quote["quote"])
            finally:
                config.DATABASE_PATH = old_path

    def test_untyped_legacy_adjacency_is_not_saved_as_a_graph_edge(self):
        source = "甲说明一个结论。乙说明一种方法。"
        raw_nodes = [
            {"id": "q", "label": "问题", "node_type": "question", "related_nodes": ["a"]},
            {"id": "a", "label": "结论", "node_type": "conclusion", "evidence": source[:8], "related_nodes": ["b"]},
            {"id": "b", "label": "方法", "node_type": "method", "evidence": source[9:], "related_nodes": ["a"]},
        ]
        contract = _extract_knowledge_contract("", json.dumps(raw_nodes, ensure_ascii=False))
        with tempfile.TemporaryDirectory() as temp_dir:
            db_path = Path(temp_dir) / "knowledge.db"
            old_path = config.DATABASE_PATH
            config.DATABASE_PATH = str(db_path)
            try:
                init_db()
                saved = save_generated_graph(
                    content=source,
                    input_type="text",
                    source_name="旧格式无类型关系测试",
                    graph_mermaid='graph TD\n    A["结论"]\n    B["方法"]',
                    graph_markdown="",
                    node_payloads=json.dumps(raw_nodes, ensure_ascii=False),
                    long_text_tier="S",
                    long_text_chunks=[],
                    chapter_payloads=[],
                    knowledge_contract=contract,
                )
                self.assertFalse(saved.get("error"))
                graph_id = saved["current_graph_id"]
                self.assertEqual(repository.list_graph_relations(graph_id), [])
                self.assertEqual(
                    {tuple(node["related_nodes"]) for node in repository.get_nodes(graph_id)},
                    {()},
                )
                stored_contract = repository.get_graph_content_contract(graph_id)
                issues = [
                    issue for issue in stored_contract["quality_issues"]
                    if issue["code"] == "legacy_untyped_relation_not_promoted"
                ]
                self.assertEqual(len(issues), 3)
            finally:
                config.DATABASE_PATH = old_path


class KnowledgeGoldSetTest(unittest.TestCase):
    def test_reviewed_v3_is_default_and_frozen_v1_remains_available(self):
        reviewed = load_dataset(DEFAULT_DATASET)
        baseline = load_dataset(FROZEN_BASELINE_DATASET_V1)
        self.assertEqual(reviewed["annotation_status"], "reviewed_by_user")
        self.assertEqual(validate_dataset(reviewed), [])
        self.assertEqual(baseline["dataset_id"], "knowledge-extraction-gold-v1")
        self.assertEqual(DEFAULT_DATASET.name, "knowledge_extraction_gold_v3.json")

    def test_v2_candidate_preserves_sources_and_has_source_bound_relations(self):
        candidate = load_dataset(
            Path(__file__).resolve().parent / "fixtures" / "knowledge_extraction_gold_v2_candidate.json"
        )
        frozen = load_dataset()
        self.assertEqual(validate_dataset(candidate), [])
        self.assertEqual(
            [(sample["id"], sample["source_sha256"]) for sample in candidate["samples"]],
            [(sample["id"], sample["source_sha256"]) for sample in frozen["samples"]],
        )
        for sample in candidate["samples"]:
            for relation in sample["relations"]:
                self.assertEqual(
                    relation["directed"], relation["relation_type"] not in {"contrast", "related"}
                )

    def test_twelve_material_annotations_and_hashes_are_frozen(self):
        dataset = load_dataset()
        self.assertEqual(validate_dataset(dataset), [])
        report = build_report(dataset)
        self.assertEqual(report["dataset_validation"], "passed")
        self.assertEqual(report["overall"]["total_samples"], 12)
        self.assertEqual(report["overall"]["reviewed_samples"], 0)
        self.assertEqual(report["model_quality"], "not_run")

    def test_manual_review_scoring_uses_review_decisions(self):
        sample = load_dataset()["samples"][0]
        review = {
            "matched_key_point_ids": [point["id"] for point in sample["key_points"]],
            "main_conclusion_preserved": True,
            "candidate_relations": [{
                "id": "pred-1", "gold_relation_id": sample["relations"][0]["id"],
                "relation_type": "cause", "type_correct": True,
                "direction_correct": True, "evidence_supported": True,
            }],
        }
        score = score_reviewed_sample(sample, review)
        self.assertEqual(score["key_point_recall"], 1.0)
        self.assertEqual(score["relation_precision"], 1.0)
        self.assertEqual(score["relation_recall"], 0.5)

    def test_model_quality_distinguishes_incomplete_from_failed_review(self):
        dataset = load_dataset()
        complete_reviews = {}
        for sample in dataset["samples"]:
            complete_reviews[sample["id"]] = {
                "matched_key_point_ids": [point["id"] for point in sample["key_points"]],
                "main_conclusion_preserved": True,
                "candidate_relations": [{
                    "id": relation["id"],
                    "gold_relation_id": relation["id"],
                    "relation_type": relation["relation_type"],
                    "type_correct": True,
                    "direction_correct": True,
                    "evidence_supported": True,
                } for relation in sample["relations"]],
            }

        complete = build_report(dataset, complete_reviews)
        self.assertEqual(complete["model_quality"], "needs_independent_coverage_review")
        self.assertEqual(
            complete["overall"]["matched_gold_relation_count"],
            complete["overall"]["gold_relation_count"],
        )

        sparse_reviews = {key: dict(value) for key, value in complete_reviews.items()}
        positive_sample = next(sample for sample in dataset["samples"] if sample["relations"])
        sparse_reviews[positive_sample["id"]]["candidate_relations"] = []
        sparse = build_report(dataset, sparse_reviews)
        self.assertEqual(sparse["model_quality"], "failed")
        self.assertIn(
            positive_sample["id"], sparse["overall"]["samples_without_gold_relation_coverage"]
        )

        incomplete = build_report(dataset, {key: value for key, value in complete_reviews.items() if key != "ke-12"})
        self.assertEqual(incomplete["model_quality"], "incomplete")

        failed_reviews = {key: dict(value) for key, value in complete_reviews.items()}
        failed_reviews["ke-01"]["invalid_key_point_type_count"] = 1
        failed = build_report(dataset, failed_reviews)
        self.assertEqual(failed["model_quality"], "failed")

        forbidden_reviews = {key: dict(value) for key, value in complete_reviews.items()}
        forbidden_reviews["ke-06"]["forbidden_inference_count"] = 1
        forbidden = build_report(dataset, forbidden_reviews)
        self.assertEqual(forbidden["overall"]["forbidden_inference_count"], 1)
        self.assertEqual(forbidden["model_quality"], "failed")

        low_recall_reviews = {key: dict(value) for key, value in complete_reviews.items()}
        low_recall_reviews["ke-10"]["matched_key_point_ids"] = [
            point["id"] for point in dataset["samples"][9]["key_points"][:4]
        ]
        low_recall = build_report(dataset, low_recall_reviews)
        self.assertGreater(low_recall["overall"]["key_point_recall"], 0.85)
        self.assertEqual(low_recall["overall"]["samples_below_key_point_recall_threshold"], ["ke-10"])
        self.assertEqual(low_recall["model_quality"], "failed")

    def test_review_cannot_omit_failed_model_candidates(self):
        dataset = load_dataset()
        sample = dataset["samples"][0]
        review = {
            sample["id"]: {
                "matched_key_point_ids": [point["id"] for point in sample["key_points"]],
                "main_conclusion_preserved": True,
                "candidate_relations": [{
                    "id": "pred-1", "gold_relation_id": sample["relations"][0]["id"],
                    "relation_type": "depends", "type_correct": True,
                    "direction_correct": True, "evidence_supported": True,
                }],
            },
        }
        outputs = {"samples": [{"sample_id": sample["id"], "status": "completed", "contract": {
            "relations": [{"id": "pred-1"}, {"id": "pred-2"}],
        }}]}
        report = build_report(dataset, review, outputs)
        self.assertEqual(report["review_output_issues"], [
            {"sample_id": sample["id"], "code": "review_candidate_mismatch"},
        ])


class GraphReviewApiTest(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self.old_database_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)
        self.graph_id = repository.create_graph(
            title="审核图", graph_type="markdown", raw_content=SOURCE,
        )
        self.from_id = repository.add_node(self.graph_id, "升温", node_id="heat")
        self.to_id = repository.add_node(self.graph_id, "长度", node_id="length")

    def tearDown(self):
        config.DATABASE_PATH = self.old_database_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def test_graph_api_does_not_duplicate_typed_relation_from_neighbor_index(self):
        repository.update_node(self.from_id, related_nodes=[self.to_id], relation_type="related")
        repository.update_node(self.to_id, related_nodes=[self.from_id], relation_type="related")
        relation_id = repository.add_graph_relation(
            self.graph_id, self.from_id, self.to_id, "cause", True,
            [{"quote": SOURCE}],
        )
        response = self.client.get(f"/api/v1/graphs/{self.graph_id}")
        self.assertEqual(response.status_code, 200, response.text)
        edges = response.json()["data"]["structure"]["edges"]
        self.assertEqual([(edge["id"], edge["relation_type"]) for edge in edges], [(relation_id, "cause")])

    def test_relation_requires_source_evidence_and_review_write_reads_back(self):
        invalid = self.client.post(
            f"/api/v1/graphs/{self.graph_id}/relations",
            json={"from_node_id": "heat", "to_node_id": "length", "relation_type": "cause", "evidence": [{"quote": "编造依据"}]},
        )
        self.assertEqual(invalid.status_code, 422)

        created = self.client.post(
            f"/api/v1/graphs/{self.graph_id}/relations",
            json={
                "from_node_id": "heat", "to_node_id": "length", "relation_type": "cause",
                "evidence": [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
            },
        )
        self.assertEqual(created.status_code, 200, created.text)
        relation_id = created.json()["data"]["id"]
        confirmed = self.client.patch(
            f"/api/v1/relations/{relation_id}",
            json={"review_status": "confirmed", "review_note": "逐字核对原文"},
        )
        self.assertEqual(confirmed.status_code, 200, confirmed.text)
        self.assertEqual(confirmed.json()["data"]["review_status"], "confirmed")
        self.assertEqual(confirmed.json()["data"]["review_note"], "逐字核对原文")

        graph = self.client.get(f"/api/v1/graphs/{self.graph_id}").json()["data"]
        edge = next(item for item in graph["structure"]["edges"] if item["id"] == relation_id)
        self.assertEqual(edge["status"], "confirmed")
        self.assertIn("长度通常增加", edge["evidence"])

    def test_question_nodes_cannot_be_added_or_confirmed_as_relation_endpoints(self):
        question_id = repository.add_node(
            self.graph_id, "材料主问题", node_id="question", node_type="question",
        )
        quote = "升温后平均间距增加，所以样本长度通常增加。"
        rejected_create = self.client.post(
            f"/api/v1/graphs/{self.graph_id}/relations",
            json={
                "from_node_id": question_id, "to_node_id": self.to_id,
                "relation_type": "related", "evidence": [{"quote": quote}],
            },
        )
        self.assertEqual(rejected_create.status_code, 422)
        self.assertEqual(repository.list_graph_relations(self.graph_id), [])

        # Simulate an older invalid row. It may be rejected for cleanup, but
        # cannot be confirmed through the review API.
        legacy_id = repository.add_graph_relation(
            self.graph_id, question_id, self.to_id, "related", False, [{"quote": quote}],
        )
        confirmed = self.client.patch(
            f"/api/v1/relations/{legacy_id}",
            json={"review_status": "confirmed"},
        )
        self.assertEqual(confirmed.status_code, 422)
        self.assertEqual(repository.get_graph_relation(legacy_id)["review_status"], "pending")
        rejected = self.client.patch(
            f"/api/v1/relations/{legacy_id}",
            json={"review_status": "rejected"},
        )
        self.assertEqual(rejected.status_code, 200, rejected.text)
        self.assertEqual(rejected.json()["data"]["review_status"], "rejected")

    def test_relation_audit_persists_advice_without_changing_relation_status(self):
        relation_id = repository.add_graph_relation(
            self.graph_id,
            "heat",
            "length",
            "cause",
            True,
            [{"quote": "升温后平均间距增加，所以样本长度通常增加。"}],
        )
        with (
            patch("app.services.relation_audit.get_llm", return_value=object()),
            patch("app.services.relation_audit.invoke_structured", return_value={"reviews": [
                {"candidate_id": relation_id, "decision": "reject", "reason": "方向或因果类型需要人工核对"},
            ]}) as invoke,
        ):
            audited = self.client.post(f"/api/v1/graphs/{self.graph_id}/relation-audit")

        self.assertEqual(audited.status_code, 200, audited.text)
        data = audited.json()["data"]
        self.assertEqual(data["audit_status"], "advisory")
        self.assertEqual(data["reviewed_count"], 1)
        self.assertEqual(data["reviews"][0]["candidate_id"], relation_id)
        self.assertEqual(data["reviews"][0]["decision"], "reject")
        prompt = invoke.call_args.args[0]
        self.assertIn("升温后平均间距增加", prompt)
        self.assertIn('"from_label": "升温"', prompt)
        self.assertEqual(repository.get_graph_relation(relation_id)["review_status"], "pending")
        saved_audit = repository.list_graph_relation_audits(self.graph_id)[relation_id]
        self.assertEqual(saved_audit["decision"], "reject")
        self.assertEqual(saved_audit["reason"], "方向或因果类型需要人工核对")
        graph = self.client.get(f"/api/v1/graphs/{self.graph_id}").json()["data"]
        self.assertEqual(graph["relations"][0]["audit_suggestion"]["reason"], saved_audit["reason"])

        with (
            patch("app.services.relation_audit.get_llm", return_value=object()),
            patch("app.services.relation_audit.invoke_structured", return_value={"reviews": []}),
        ):
            incomplete = self.client.post(f"/api/v1/graphs/{self.graph_id}/relation-audit")
        self.assertEqual(incomplete.status_code, 502)
        self.assertEqual(repository.get_graph_relation(relation_id)["review_status"], "pending")
        self.assertEqual(len(repository.list_graph_relation_audits(self.graph_id)), 1)

    def test_confirmed_contract_requires_complete_source_bound_points(self):
        rejected = self.client.patch(
            f"/api/v1/graphs/{self.graph_id}/content-contract",
            json={
                "main_question": "材料试图回答什么？", "review_status": "confirmed",
                "key_points": [{"id": "kp-1", "kind": "conclusion", "text": "重点", "importance_reason": "主结论", "evidence": []}],
            },
        )
        self.assertEqual(rejected.status_code, 409)

        saved = self.client.patch(
            f"/api/v1/graphs/{self.graph_id}/content-contract",
            json={
                "main_question": "升温为什么会让长度增加？", "review_status": "confirmed",
                "key_points": [{
                    "id": "kp-1", "kind": "conclusion", "text": "样本长度通常增加。",
                    "importance_reason": "材料主结论", "evidence": [{"quote": "样本长度通常增加。"}],
                }],
            },
        )
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertEqual(saved.json()["data"]["review_status"], "confirmed")
        quote = saved.json()["data"]["key_points"][0]["evidence"][0]
        self.assertEqual(SOURCE[quote["start"]:quote["end"]], quote["quote"])

    def test_invalid_contract_can_be_rejected_and_keeps_issues_for_repair(self):
        repository.save_graph_content_contract(self.graph_id, {
            "schema_version": "knowledge-contract/v1",
            "main_question": "材料试图回答什么？",
            "key_points": [{
                "id": "kp-1", "kind": "conclusion", "text": "未获原文支持的结论",
                "importance_reason": "候选重点", "evidence": [{"quote": "编造依据"}],
            }],
            "sources": [], "quality_issues": [], "review_status": "pending",
        })

        response = self.client.patch(
            f"/api/v1/graphs/{self.graph_id}/content-contract",
            json={"review_status": "rejected"},
        )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["data"]["review_status"], "rejected")
        issues = response.json()["data"]["quality_issues"]
        self.assertIn("evidence_outside_source", {issue["code"] for issue in issues})
        evidence = response.json()["data"]["key_points"][0]["evidence"][0]
        self.assertFalse(evidence["valid"])

        repaired = self.client.patch(
            f"/api/v1/graphs/{self.graph_id}/content-contract",
            json={
                "main_question": "升温为什么会让长度增加？", "review_status": "confirmed",
                "key_points": [{
                    "id": "kp-1", "kind": "conclusion", "text": "样本长度通常增加。",
                    "importance_reason": "材料主结论", "evidence": [{"quote": "样本长度通常增加。"}],
                }],
            },
        )
        self.assertEqual(repaired.status_code, 200, repaired.text)
        self.assertEqual(repaired.json()["data"]["review_status"], "confirmed")
        self.assertNotIn(
            "evidence_outside_source",
            {issue["code"] for issue in repaired.json()["data"]["quality_issues"]},
        )

    def test_generated_structure_rolls_back_nodes_when_relation_insert_fails(self):
        with self.assertRaises(Exception):
            repository.save_graph_structure(
                self.graph_id,
                [{"id": "atomic-node", "label": "临时节点"}],
                [{
                    "from_node_id": "atomic-node", "to_node_id": "missing-node",
                    "relation_type": "supports", "directed": True,
                }],
                {"main_question": "测试原子写入", "key_points": [], "sources": [], "quality_issues": []},
            )

        stored_node_ids = {node["id"] for node in repository.get_nodes(self.graph_id)}
        self.assertNotIn("atomic-node", stored_node_ids)
        self.assertIsNone(repository.get_graph_content_contract(self.graph_id))


if __name__ == "__main__":
    unittest.main()
