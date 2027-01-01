"""Long outlines must retain real card IDs, source spans and pending review."""
import json
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.services import card_relations as cards, graph_generation as graph, question_grounding
from app.services import sourced_outline
from app.services.jobs import JobCancelled
from app.services.token_budget import OutputTruncated


def fixture(*sentences):
    source, nodes = "", []
    for i, (label, quote) in enumerate(sentences):
        a = len(source)
        source += quote + "\n"
        span = {"quote": quote, "start": a, "end": a + len(quote)}
        nodes.append({"id": f"card-{i}", "label": label, "note": quote, "evidence": [span]})
    return source, nodes


def propose(a, kind, b):
    return {"from": a, "to": b, "type": kind}


def check(a, kind, b, left, right):
    return {**propose(a, kind, b), "from_quote": left, "to_quote": right}


def approved(*ids):
    return {"verdicts": [{"id": i, "basis": "两条原文直接支持此关系", "verdict": "proven"} for i in ids]}


class CardRelationTests(unittest.TestCase):
    def setUp(self):
        self.llm = SimpleNamespace(model_name="deepseek-flash", max_tokens=2048)
        self.source, self.nodes = fixture(
            ("新版本留档", "新版本留档依赖源文档。"),
            ("原始资料", "源文档由编辑上传。"),
            ("修订记录", "新版本留档包含修订记录。"),
            ("归档人员", "编辑可申请归档权限。"),
        )

    def run_edges(self, proposed, verified):
        with patch.object(cards, "invoke_structured", side_effect=[
            {"edges": proposed}, {"checks": verified}, approved(*range(1, len(verified) + 1)),
        ]) as send:
            result = cards.generate(self.source, self.nodes, self.llm)
        return result, send

    def test_two_pass_no_type_leak_and_pending_real_ids(self):
        result, send = self.run_edges(
            [propose(1, "depends", 2), propose(1, "contains", 3)],
            [check(1, "depends", 2, "依赖源文档", "由编辑上传"), check(1, "contains", 3, "新版本留档", "包含修订记录")],
        )
        payload = json.loads(send.call_args_list[1].args[0].splitlines()[-1])
        self.assertEqual(payload["pairs"], [[1, 2], [1, 3]])
        self.assertNotIn("edges", payload)
        self.assertEqual(len(payload["cards"]), 3)
        self.assertFalse(result["endpoint_nodes"])
        self.assertEqual(len(result["relations"]), 2)
        for edge in result["relations"]:
            self.assertEqual(edge["from"], "card-0")
            self.assertIn(edge["to"], {"card-1", "card-2"})
            self.assertEqual(edge["review_status"], "pending")
            self.assertTrue(edge["directed"])
            self.assertEqual(len(edge["evidence"]), 2)
            for s in edge["evidence"]:
                self.assertEqual(self.source[s["start"]:s["end"]], s["quote"])

    def test_failed_checks_never_fall_back_to_topic_or_adjacency(self):
        for bad in ([check(2, "depends", 1, "由编辑上传", "依赖源文档")], [check(1, "cause", 2, "依赖源文档", "由编辑上传")],
                    [check(1, "depends", 2, "编辑可申请归档权限", "由编辑上传")], [check(1, "depends", 2, "依赖源文档", "伪造的理由")],
                    [check(1, "depends", 2, None, "由编辑上传")], [check(1, "depends", 2, "依赖源文档", "由编辑上传"),
                     check(2, "depends", 1, "由编辑上传", "依赖源文档")], [check(True, "depends", 2, "依赖源文档", "由编辑上传")], []):
            result, _ = self.run_edges([propose(1, "depends", 2)], bad)
            self.assertEqual(result["relations"], [])
        for bad in ([], [[1, 2, "depends"]], [[1, 2, 2]], [propose(1, "related", 3)], [propose(1, "cause", 1)], [propose(1, "depends", 5)],
                    [propose(True, "depends", 2)], [propose(1, "depends", 2), propose(2, "depends", 1)]):
            result, send = self.run_edges(bad, [])
            self.assertFalse(result["relations"])
            send.assert_called_once()

    def test_wrong_offset_cannot_be_repaired_by_label_or_another_card(self):
        self.nodes[1]["evidence"][0]["start"] += 1
        result, send = self.run_edges(
            [propose(1, "depends", 2), propose(1, "contains", 3)],
            [check(1, "depends", 2, "依赖源文档", "由编辑上传"), check(1, "contains", 3, "新版本留档", "包含修订记录")],
        )
        edge, = result["relations"]
        self.assertEqual(edge["to"], "card-2")
        self.assertNotIn("原始资料", send.call_args_list[0].args[0])

    def test_no_unqualified_cause_or_duplicate_contrast(self):
        self.source, self.nodes = fixture(("高温", "高温可能导致停机。"), ("停机", "停机影响生产。"))
        result, _ = self.run_edges([propose(1, "cause", 2)], [check(1, "cause", 2, "高温可能导致停机", "停机影响生产")])
        self.assertFalse(result["relations"])
        self.source, self.nodes = fixture(("等待", "等待不等于执行。"), ("执行", "执行会占用资源。"))
        result, _ = self.run_edges([propose(1, "contrast", 2), propose(2, "contrast", 1)], [check(2, "contrast", 1, "执行会占用资源", "不等于执行")])
        edge, = result["relations"]
        self.assertFalse(edge["directed"])

    def test_budget_split_preserves_sibling_and_cancel_propagates(self):
        with patch.object(cards, "invoke_structured", side_effect=[
            OutputTruncated("length"), {"edges": [propose(1, "depends", 2)]}, None,
            {"checks": [check(1, "depends", 2, "依赖源文档", "由编辑上传")]}, approved(1),
        ]):
            result = cards.generate(self.source, self.nodes, self.llm)
        self.assertTrue(result["partial"])
        self.assertEqual(len(result["relations"]), 1)
        fields = {"long_text_tier": "M", "knowledge_contract": {"nodes": self.nodes}}
        with patch.object(cards, "invoke_structured", side_effect=JobCancelled("stop")):
            with self.assertRaises(JobCancelled):
                graph._generate_source_bound_relation_candidates(fields, self.source, self.llm)

    def test_m_route_renders_only_reviewed_pairs(self):
        fields = {"long_text_tier": "M", "knowledge_contract": {"nodes": self.nodes},
                  "graph_mermaid": "graph TD", "long_text_report": {}}
        with patch.object(cards, "invoke_structured", side_effect=[
            {"edges": [propose(1, "depends", 2), propose(2, "depends", 4)]},
            {"checks": [check(1, "depends", 2, "依赖源文档", "由编辑上传")]}, approved(1),
        ]):
            graph._generate_source_bound_relation_candidates(fields, self.source, self.llm)
        contract = fields["knowledge_contract"]
        self.assertEqual(contract["relation_generation"]["strategy"], "card_evidence_v2")
        self.assertEqual(len(contract["nodes"]), len(self.nodes))
        self.assertEqual(len(json.loads(fields["node_payloads"])), len(self.nodes))
        self.assertEqual(fields["graph_mermaid"].count("-->"), 1)
        self.assertEqual(fields["long_text_report"]["relations"], 1)

    def test_overlap_duplicates_consolidate_and_conflicting_windows_abstain(self):
        self.source, self.nodes = fixture(*[(f"主题{i}", f"小节{i}的原文资料。") for i in range(44)])
        self.llm.max_tokens = 8192
        for alternate in ("contrast", "depends"):
            responses = [
                {"edges": [propose(38, "contrast", 39)]},
                {"edges": [propose(39, alternate, 38)]},
                {"checks": [check(38, "contrast", 39, "小节37", "小节38")]}, approved(1),
            ]
            with patch.object(cards, "invoke_structured", side_effect=responses) as send:
                fields = cards.generate(self.source, self.nodes, self.llm)
            self.assertEqual(len(fields["relations"]), int(alternate == "contrast"))
            self.assertEqual(send.call_count, 4 if alternate == "contrast" else 2)

    def test_critic_can_veto_but_never_add_or_retype_a_relation(self):
        for rejected in ({"verdicts": [{"id": 1, "basis": "同义", "verdict": "duplicate"}]},
                         {"verdicts": approved(1, 1)["verdicts"]}, approved(2), None):
            with self.subTest(rejected=rejected), patch.object(cards, "invoke_structured", side_effect=[
                {"edges": [propose(1, "depends", 2)]},
                {"checks": [check(1, "depends", 2, "依赖源文档", "由编辑上传")]}, rejected,
            ]):
                result = cards.generate(self.source, self.nodes, self.llm)
                self.assertFalse(result["relations"])
                self.assertEqual(result["claims_skipped"], 1)

    def test_same_span_and_swapped_quotes_do_not_prove_a_pair(self):
        proposal = [propose(1, "depends", 2)]
        decision = [check(1, "depends", 2, "由编辑上传", "依赖源文档")]
        result, _ = self.run_edges(proposal, decision)
        self.assertFalse(result["relations"])
        self.nodes[1]["evidence"] = self.nodes[0]["evidence"]
        result, _ = self.run_edges(proposal, [check(1, "depends", 2, "新版本留档", "依赖源文档")])
        self.assertFalse(result["relations"])

    def test_uid_order_survives_sort_by_source_and_heading_is_not_evidence(self):
        self.nodes.reverse()
        self.nodes[0]["evidence"] = []
        result, send = self.run_edges(
            [propose(4, "depends", 3)], [check(4, "depends", 3, "依赖源文档", "由编辑上传")])
        packed = json.loads(send.call_args_list[0].args[0].splitlines()[-1])
        self.assertEqual([c[0] for c in packed["cards"]], [4, 3, 2])
        relation, = result["relations"]
        self.assertEqual((relation["from"], relation["to"]), ("card-0", "card-1"))

    def test_comparison_is_not_one_of_its_own_subjects(self):
        self.source, self.nodes = fixture(
            ("甲方案", "甲方案选用木材。"), ("乙方案", "乙方案选用钢材。"),
            ("材料差异", "甲方案与乙方案的材料不同。"))
        pairs = [(1, 2), (1, 3), (2, 3)]
        result, _ = self.run_edges(
            [propose(a, "contrast", b) for a, b in pairs],
            [check(a, "contrast", b, self.nodes[a-1]["note"], self.nodes[b-1]["note"]) for a, b in pairs])
        self.assertEqual([(e["from"], e["to"]) for e in result["relations"]], [("card-0", "card-1")])
        self.assertEqual([x["stage"] for x in result["claim_audit"]].count("mapping"), 2)

    def test_nested_names_do_not_imply_multiple_subjects(self):
        source, nodes = fixture(("限速", "限速执行中。"), ("不限速", "不限速执行中。"), ("新规", "新规不限速。"))
        pairs = {(1, 3), (2, 3)}
        entries = [(pair, {"relation_type": "contrast"}) for pair in pairs]
        self.assertFalse(cards._comparison_conflicts(cards._cards(source, nodes), entries, pairs))

    def test_no_model_if_fewer_than_two_citable_cards(self):
        self.nodes[0]["evidence"][0]["valid"] = False
        with patch.object(cards, "invoke_structured") as send:
            result = cards.generate(self.source, self.nodes[:2], self.llm)
        send.assert_not_called()
        self.assertFalse(result["relations"])

    def test_prompt_change_alters_fingerprint(self):
        before = graph._generation_pipeline_fingerprint()
        self.assertTrue(before)
        with patch.object(cards, "REVIEW", cards.REVIEW + " changed"):
            self.assertNotEqual(graph._generation_pipeline_fingerprint(), before)


class OverviewTests(unittest.TestCase):
    def setUp(self):
        self.llm = SimpleNamespace(model_name="deepseek-flash", max_tokens=2048, invoke=lambda *a: None)
        self.source, nodes = fixture(("集雨", "集雨依靠屋面汇流。"), ("过滤", "过滤通过砂层截留杂物。"))
        self.points = [{"spans": n["evidence"], "label": n["label"], "text": n["note"]} for n in nodes]
        self.question = "集雨和过滤分别如何实现？"
        self.answers = [{"term": "集雨", "id": 1}, {"term": "过滤", "id": 2}]

    def check(self, support, supported=True):
        with patch("app.services.llm.invoke_structured", return_value={"supported": supported, "support": support}):
            return question_grounding.verify_overview(self.question, self.points, self.source, self.llm)

    def test_verbatim_answers_preserve_question_in_both_views(self):
        self.assertTrue(self.check(self.answers))
        responses = iter([
            {"title": "集雨", "key_points": [{"text": p["text"], "cite_ids": ["S1"]}]} for p in self.points
        ] + [{"title": "集雨和过滤", "main_question": self.question, "outline_order": [1, 2],
              "answer_ids": [1, 2], "core_answer": "集雨依靠屋面汇流，过滤通过砂层截留杂物。"}])
        chunks = [{"text": p["text"], "char_start": p["spans"][0]["start"]} for p in self.points]
        review = {"supported": True, "answer_supported": True, "goal": "实现",
                  "support": [dict(item, missing=item["term"]) for item in self.answers]}
        with patch("app.services.llm.invoke_structured", return_value=review):
            result = sourced_outline.generate(self.source, chunks, "", cards.model_budget(self.llm),
                                               lambda prompt: next(responses), llm=self.llm)
        self.assertEqual(result["knowledge_contract"]["main_question"], self.question)
        self.assertIn(self.question, result["markdown"])

    def test_topic_fallback_discards_invented_premise_and_preserves_source_names(self):
        question = question_grounding.outline_topics("集雨为什么必然导致过滤失败？", self.points, self.source)
        self.assertIn("集雨", question)
        self.assertIn("过滤", question)
        self.assertNotIn("导致", question)
        self.assertNotIn("失败", question)
        self.assertFalse(question_grounding.outline_topics("集雨为什么失败？", self.points, self.source))

    def test_missing_short_labels_use_body_terms_and_repeated_headings(self):
        source, nodes = fixture(
            ("", "GPS 用于定位。"),
            ("", "**采样**记录水深。"),
            ("", "### 蓄水池容量如何计算？"),
            ("", "蓄水池容量按需求确定。"),
            ("", "### 蓄水池选址问题"),
        )
        points = [{"spans": nodes[i]["evidence"]} for i in (0, 1, 3)]
        q = "GPS为什么必然导致采样和蓄水池选址失败？"
        self.assertEqual(question_grounding.outline_topics(q, points, source),
                         "文中分别如何解释“GPS”、“采样”、“蓄水池”？")
        points[-1]["spans"][0]["start"] += 1
        self.assertNotIn("蓄水池", question_grounding.outline_topics(q, points, source))

    def test_unverified_or_duplicated_answers_are_not_a_pass(self):
        self.assertFalse(self.check(self.answers, False))
        for bad in [self.answers[:1], self.answers[:1] * 2, [self.answers[0], {"term": "过滤", "id": 1}],
                    [self.answers[0], {"term": "过滤", "id": 3}], [self.answers[0], {"term": "沉淀", "id": 2}]]:
            self.assertFalse(self.check(bad))
        self.points[1]["spans"][0]["start"] += 1
        self.assertFalse(self.check(self.answers))
