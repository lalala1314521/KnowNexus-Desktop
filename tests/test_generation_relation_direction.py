"""Offline tests for evidence-bound directed relation mappings."""

import unittest
from unittest.mock import patch

from app.services.relation_claim_pipeline import generate_source_first_relations


def _generate(
    source, subject, predicate, object_, relation_type, from_id, to_id,
    *, quote=None, strict=True, source_endpoints=False,
):
    nodes = [
        {"id": "a", "label": subject},
        {"id": "b", "label": object_},
        {"id": "c", "label": "其他实体"},
    ]
    if source_endpoints:
        nodes = nodes[2:]
    extraction = {"claims": [{
        "subject": subject,
        "subject_quote": subject,
        "predicate": predicate,
        "object": object_,
        "object_quote": object_,
        "evidence": [quote or source],
    }]}
    alignment = {"decisions": [{
        "claim_id": "claim-1",
        "action": "map",
        "from_node_id": from_id,
        "to_node_id": to_id,
        "relation_type": relation_type,
        "reason": "测试映射",
    }]}
    with patch("app.services.relation_claim_pipeline.invoke_structured", side_effect=[extraction, alignment]):
        return generate_source_first_relations(
            source, nodes, llm=object(), strict_direction=strict,
            include_source_endpoints=source_endpoints,
        )


class GenerationRelationDirectionTest(unittest.TestCase):
    def test_dependency_preserves_source_direction_and_pending_review(self):
        result = _generate("甲依赖乙。", "甲", "依赖", "乙", "depends", "a", "b")
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"], relation["review_status"]), ("a", "b", "pending"))
        self.assertEqual(relation["evidence"], [{"quote": "甲依赖乙。", "start": 0, "end": 5}])

    def test_rejects_reversed_and_unproven_node_mappings(self):
        for from_id, to_id in (("b", "a"), ("a", "c")):
            with self.subTest(from_id=from_id, to_id=to_id):
                result = _generate("甲依赖乙。", "甲", "依赖", "乙", "depends", from_id, to_id)
                self.assertEqual(result["relations"], [])
                self.assertEqual(result["claims_skipped"], 1)
                self.assertEqual(result["quality_issues"][0]["code"], "relation_claim_direction_not_grounded")

    def test_semantic_direction_can_be_opposite_to_textual_order(self):
        result = _generate("乙由甲造成。", "乙", "造成", "甲", "cause", "b", "a")
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"]), ("b", "a"))
        result = _generate("扩展方案扩展了基础方案。", "扩展方案", "扩展了", "基础方案", "extends", "b", "a")
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"]), ("b", "a"))
        result = _generate("样本是分类方法的示例。", "样本", "是", "分类方法", "example", "b", "a")
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"]), ("b", "a"))

    def test_rejects_negation_conditions_and_cropped_endpoint_context(self):
        for source, quote in (
            ("甲不依赖乙。", "甲不依赖乙。"),
            ("如果甲依赖乙，则需更新配置。", "甲依赖乙"),
            ("甲依赖乙的备用模块。", "甲依赖乙"),
            ("甲可能依赖乙。", "甲可能依赖乙。"),
            ("甲\n依赖乙。", "甲\n依赖乙。"),
            ("甲与乙无关。另有依赖事项。", "甲与乙无关。另有依赖事项。"),
        ):
            with self.subTest(source=source):
                result = _generate(source, "甲", "依赖", "乙", "depends", "a", "b", quote=quote)
                self.assertEqual(result["relations"], [])

    def test_prerequisite_requires_more_than_sequence(self):
        result = _generate("备份数据后创建新版本。", "备份数据", "后", "创建新版本", "prerequisite", "a", "b")
        self.assertEqual(result["relations"], [])
        result = _generate("备份数据后才能创建新版本。", "备份数据", "后才能", "创建新版本", "prerequisite", "a", "b")
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"], relation["relation_type"]), ("a", "b", "prerequisite"))

    def test_strict_direction_accepts_verified_source_anchors(self):
        result = _generate(
            "甲依赖乙。", "甲", "依赖", "乙", "depends", "src-claim-1-s", "src-claim-1-o",
            source_endpoints=True,
        )
        self.assertEqual(len(result["relations"]), 1)
        self.assertEqual(len(result["endpoint_nodes"]), 2)

    def test_markdown_wrappers_preserve_exact_span_and_direction(self):
        source = "- **容器** 依赖 **镜像**。"
        result = _generate(source, "容器", "依赖", "镜像", "depends", "a", "b")
        edge, = result["relations"]
        self.assertEqual(edge["evidence"], [{"start": 0, "end": len(source), "quote": source}])
        self.assertFalse(_generate(source, "容器", "依赖", "镜像", "depends", "b", "a")["relations"])
        for prefix in ("如果", "假设", "不是", "通常"):
            self.assertFalse(_generate("- " + prefix + source[2:], "容器", "依赖",
                                       "镜像", "depends", "a", "b")["relations"])

    def test_truncated_relation_window_does_not_erase_valid_sibling(self):
        from app.services.token_budget import OutputTruncated
        first = "关系不详。"
        second = "容器依赖镜像。"
        extraction = {"claims": [{
            "subject": "容器", "subject_quote": "容器", "predicate": "依赖",
            "object": "镜像", "object_quote": "镜像", "evidence": [second],
        }]}
        mapping = {"decisions": [{"claim_id": "claim-1", "action": "map",
                    "from_node_id": "a", "to_node_id": "b", "relation_type": "depends", "reason": "原文"}]}
        nodes = [{"id": "a", "label": "容器"}, {"id": "b", "label": "镜像"}]
        with patch("app.services.relation_claim_pipeline.invoke_structured",
                   side_effect=[OutputTruncated(), OutputTruncated(), extraction, mapping]):
            result = generate_source_first_relations(first + second, nodes, llm=object(), strict_direction=True)
        self.assertTrue(result["partial"])
        edge, = result["relations"]
        self.assertEqual(edge["evidence"][0]["start"], len(first))
        self.assertEqual(edge["review_status"], "pending")

    def test_global_limit_after_dedup_preserves_supported_relations_at_both_ends(self):
        from app.services import relation_claim_pipeline as pipeline

        nodes = [{"id": name, "label": name} for name in "甲乙丙丁戊己"] + [{"id": "extra", "label": "无关卡片"}]
        claims = [{"subject": a, "subject_quote": a, "object": b, "object_quote": b,
                   "predicate": "依赖", "evidence": [f"{a}依赖{b}。"]} for a,b in ("甲乙", "甲乙", "丙丁", "戊己")]
        decisions = [{"claim_id": f"claim-{i}", "action": "map", "from_node_id": a,
                      "to_node_id": b, "relation_type": "depends", "reason": "直接表述"}
                     for i, (a,b) in ((1, "甲乙"), (3, "戊己"))]
        with patch.object(pipeline, "MAX_CLAIMS", 2), patch.object(
            pipeline, "invoke_structured", side_effect=[{"claims": claims}, {"decisions": decisions}],
        ) as send:
            result = generate_source_first_relations("甲依赖乙。丙依赖丁。戊依赖己。", nodes,
                llm=object(), strict_direction=True, include_source_endpoints=True)
        self.assertTrue(result["partial"])
        self.assertEqual(result["claims_extracted"], 2)
        self.assertEqual([(r["from"], r["to"]) for r in result["relations"]], [("甲", "乙"), ("戊", "己")])
        self.assertIn("本次最多", send.call_args_list[0].args[0])
        self.assertNotIn("无关卡片", send.call_args_list[1].args[0])
        self.assertEqual(result["quality_issues"][0]["code"], "relation_claim_budget")

    def test_header_only_claim_does_not_duplicate_table_anchors(self):
        header = "| 对比项 | 方案甲 | 方案乙 |"
        table = header + "\n|---|---|---|\n| 场地 | 室内 | 室外 |"
        claim = {"subject": "方案甲", "subject_quote": "方案甲", "object": "方案乙",
                 "object_quote": "方案乙", "predicate": "对比", "evidence": [header]}
        decisions = [{"claim_id": key, "action": "map", "from_node_id": f"src-{key}-s",
                      "to_node_id": f"src-{key}-o", "relation_type": "contrast", "reason": "对比"}
                     for key in ("claim-1", "claim-2")]
        with patch("app.services.relation_claim_pipeline.invoke_structured", side_effect=[
            {"claims": [claim]}, {"decisions": decisions},
        ]):
            result = generate_source_first_relations(table, [{"id": "a", "label": "场地"}],
                llm=object(), strict_direction=True, include_source_endpoints=True)
        self.assertEqual(result["claims_extracted"], 2)
        self.assertEqual(result["claims_mapped"], 1)
        self.assertEqual(len(result["endpoint_nodes"]), 2)
        edge, = result["relations"]
        self.assertEqual(edge["evidence"][0]["quote"], table)
        self.assertEqual(result["claim_audit"][1]["reason"], "仅有表头，缺少实际对比行")

    def test_table_comparison_requires_evidence_model_and_matching_pair(self):
        from app.services import relation_claim_pipeline as pipeline

        table = "| 对比项 | 方案甲 | 方案乙 |\n|:---|---:|---|\n| 场地 | 室内 | 室外 |"
        text = "前言\n~~~\n" + table + "\n~~~\n" + table
        nodes = [{"id": "a", "label": "方案甲"}, {"id": "b", "label": "方案乙"}]
        self.assertFalse(pipeline._comparison_tables(table.replace("对比项", "清单")))
        self.assertFalse(pipeline._comparison_tables(table.splitlines()[0]))
        claim, = pipeline._comparison_tables(text)
        self.assertEqual(claim["evidence_spans"][0]["start"], text.rindex(table))
        for action in ("map", "skip"):
            decision = {"claim_id": "claim-1", "action": action, "from_node_id": "a",
                        "to_node_id": "b", "relation_type": "contrast", "reason": "逐列比较"}
            with self.subTest(action=action), patch.object(pipeline, "invoke_structured", side_effect=[
                {"claims": []}, {"decisions": [decision]},
            ]):
                result = generate_source_first_relations(text, nodes, llm=object(),
                    strict_direction=True, include_source_endpoints=True)
            if action == "skip":
                self.assertFalse(result["relations"])
            else:
                edge, = result["relations"]
                self.assertEqual(edge["evidence"], claim["evidence_spans"])
                self.assertEqual(edge["review_status"], "pending")
                self.assertFalse(edge["directed"])

    def test_default_mapping_behavior_remains_available(self):
        result = _generate("甲依赖乙。", "甲", "依赖", "乙", "depends", "b", "a", strict=False)
        self.assertEqual(len(result["relations"]), 1)
