"""Regression cases for source-grounded temporal relation classification.

The model responses are synthetic. These tests exercise the production pipeline
with its production cue-check setting and never call a model or database.
"""

import json
import unittest
from unittest.mock import patch

from app.services.relation_claim_pipeline import generate_source_first_relations


class TemporalRelationGroundingTests(unittest.TestCase):
    def _generate(self, source, subject, predicate, object_, relation_type, *, reverse=False):
        nodes = [{"id": "subject", "label": subject}, {"id": "object", "label": object_}]
        extraction = {"claims": [{
            "subject": subject, "subject_quote": subject, "predicate": predicate,
            "object": object_, "object_quote": object_, "evidence": [source],
        }]}
        alignment = {"decisions": [{
            "claim_id": "claim-1", "action": "map",
            "from_node_id": "object" if reverse else "subject",
            "to_node_id": "subject" if reverse else "object",
            "relation_type": relation_type, "reason": "synthetic alignment decision",
        }]}
        with patch(
            "app.services.relation_claim_pipeline.invoke_structured",
            side_effect=[extraction, alignment],
        ) as invoke:
            result = generate_source_first_relations(
                source, nodes, llm=object(), require_explicit_type_cue=False,
            )
        self.assertEqual(invoke.call_count, 2)
        self.assertEqual(result["claims_extracted"], 1, result)
        return result

    def _assert_skipped(self, result):
        self.assertEqual(result["relations"], [], result)
        self.assertEqual(result["claims_skipped"], 1, result)
        self.assertEqual(result["claim_audit"][0]["status"], "skipped")
        self.assertIn("relation_claim_temporal_not_grounded", {
            issue["code"] for issue in result["quality_issues"]
        })

    def _assert_relation(self, result, relation_type):
        self.assertEqual(result["claims_mapped"], 1, result)
        self.assertEqual(len(result["relations"]), 1, result)
        relation = result["relations"][0]
        self.assertEqual(
            (relation["from"], relation["to"], relation["relation_type"]),
            ("subject", "object", relation_type),
        )
        self.assertEqual(relation["review_status"], "pending")

    def test_chinese_natural_temporal_cause_is_skipped(self):
        self._assert_skipped(self._generate(
            "样本受热后长度增加。", "样本受热", "后", "长度增加", "cause",
        ))

    def test_chinese_natural_temporal_prerequisite_is_skipped(self):
        self._assert_skipped(self._generate(
            "样本受热后长度增加。", "样本受热", "后", "长度增加", "prerequisite",
        ))

    def test_english_natural_temporal_cause_is_skipped(self):
        self._assert_skipped(self._generate(
            "The length increased after heating.", "heating", "after", "length increased", "cause",
        ))

    def test_english_natural_temporal_prerequisite_is_skipped(self):
        self._assert_skipped(self._generate(
            "The length increased after heating.", "heating", "after", "length increased", "prerequisite",
        ))

    def test_revision_then_create_version_corrects_cause(self):
        result = self._generate(
            "正文修订后创建新版本，不覆盖旧版本。", "正文修订", "创建", "新版本", "cause",
        )
        self._assert_relation(result, "prerequisite")
        self.assertEqual(result["claim_audit"][0]["type_correction"], {
            "from": "cause", "to": "prerequisite",
        })

    def test_explicit_necessary_operation_is_retained(self):
        result = self._generate(
            "必须先核对原文才能确认关系。", "核对原文", "才能", "确认关系", "prerequisite",
        )
        self._assert_relation(result, "prerequisite")

    def test_english_operation_before_has_correct_direction(self):
        result = self._generate(
            "Validate input before saving record.", "Validate input", "before", "saving record", "prerequisite",
        )
        self._assert_relation(result, "prerequisite")

    def test_neighbouring_sentence_actions_do_not_ground_temporal_event(self):
        self._assert_skipped(self._generate(
            "先核对原文，再创建记录。样本受热后长度增加。",
            "样本受热", "后", "长度增加", "cause",
        ))

    def test_explicit_cause_is_retained(self):
        result = self._generate(
            "升温使长度增加。", "升温", "使", "长度增加", "cause",
        )
        self._assert_relation(result, "cause")

    def test_reversed_operation_mapping_is_skipped(self):
        self._assert_skipped(self._generate(
            "必须先核对原文才能确认关系。", "核对原文", "才能", "确认关系", "prerequisite", reverse=True,
        ))

    def test_unrelated_same_clause_operation_does_not_ground_observation(self):
        self._assert_skipped(self._generate(
            "先创建记录，样本加热后测量长度增加。", "样本加热", "后", "长度增加", "cause",
        ))

    def test_negated_postcondition_is_not_a_prerequisite(self):
        for negation in ("不能", "无法", "未能"):
            with self.subTest(negation=negation):
                self._assert_skipped(self._generate(
                    f"核对原文后{negation}确认关系。", "核对原文", "后", "确认关系", "prerequisite",
                ))

    def test_reversed_source_endpoint_anchors_are_skipped(self):
        source = "正文修订后创建新版本。"
        nodes = [{"id": "whole", "label": source, "evidence": [{"quote": source}]}]
        extraction = {"claims": [{
            "subject": "正文修订", "subject_quote": "正文修订", "predicate": "后创建",
            "object": "新版本", "object_quote": "新版本", "evidence": [source],
        }]}

        def respond(prompt, llm=None, retries=1):
            if "只输出 JSON：\n{\"claims\"" in prompt:
                return extraction
            node_rows = json.loads(prompt.split("现有节点：\n", 1)[1].split("\n\n待映射命题：", 1)[0])
            anchors = {
                row["source_endpoint"]["role"]: row["id"]
                for row in node_rows if row.get("source_endpoint", {}).get("claim_id") == "claim-1"
            }
            self.assertEqual(set(anchors), {"subject", "object"})
            return {"decisions": [{
                "claim_id": "claim-1", "action": "map", "from_node_id": anchors["object"],
                "to_node_id": anchors["subject"], "relation_type": "prerequisite", "reason": "reversed",
            }]}

        with patch("app.services.relation_claim_pipeline.invoke_structured", side_effect=respond) as invoke:
            result = generate_source_first_relations(
                source, nodes, llm=object(), include_source_endpoints=True, require_explicit_type_cue=False,
            )
        self.assertEqual(invoke.call_count, 2)
        self.assertEqual(result["claims_extracted"], 1, result)
        self._assert_skipped(result)


if __name__ == "__main__":
    unittest.main()
