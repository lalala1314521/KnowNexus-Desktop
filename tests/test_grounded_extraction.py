"""Contracts for first-pass extraction, question provenance and balanced outlines."""
import json
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.services import graph_generation, hierarchical_reduce, layered_extraction, longtext
from app.services import question_grounding
from app.services.evidence_context import Sentences
from app.services.token_budget import TokenBudget


def span(text, start=0):
    return {"quote": text, "start": start, "end": start + len(text)}


class GroundingTests(unittest.TestCase):
    def test_rejects_invented_event_and_preserves_original_question(self):
        q = "何時才能與父親再見？"
        source = "父親在信中說起祖母去世的往事。" + q
        for candidate in ("父親去世後為何不再寫信？", "独立完整的重点", "主问题？", "", 4, None):
            self.assertEqual(
                question_grounding.ground(candidate, "父親", source, [span(source)])[1], "source_topic")
        self.assertEqual(question_grounding.ground(q, "", source, [span(source)]), (q, "model"))

    def test_unbound_and_partial_evidence_does_not_support_question(self):
        source = "如果试点失败，是否应当取消计划？"
        q = "是否应当取消计划？"
        for evidence in ([], [span("计划成功。")], [dict(span(source), valid=False)]):
            self.assertEqual(question_grounding.ground(q, "", source, evidence), ("", "withheld"))
        self.assertNotEqual(question_grounding.ground(q, "", source, [span(q, source.index(q))])[1], "model")

    def test_context_must_not_be_generalized_to_all_schools(self):
        source = "以少数民族学生为主的学校可以实施双语教育。"
        contract = {"main_question": "所有学校为什么都必须实施双语教育？",
                    "key_points": [{"text": source, "evidence": [source]}]}
        grounded = question_grounding.check_single(contract, source)
        self.assertNotIn("所有学校", grounded["main_question"])
        self.assertEqual(grounded["question_origin"], "source_quote")
        self.assertEqual(grounded["key_points"], contract["key_points"])
        self.assertIn("所有学校", contract["main_question"])

    def test_single_generation_checks_model_question_before_returning_contract(self):
        source = "祖母去世，父親仍在車站替我照看行李。"
        contract = {"main_question": "父親去世后我的生活如何改变？",
                    "key_points": [{"text": source, "evidence": [source]}]}
        raw = "【知识合同】\n" + json.dumps(contract, ensure_ascii=False)
        with patch.object(graph_generation, "_invoke_text", return_value=raw):
            result = graph_generation._generate_single_shot(source, "markdown", object())
        saved = result["knowledge_contract"]
        self.assertEqual(saved["question_origin"], "source_quote")
        self.assertNotIn("父親去世", saved["main_question"])
        self.assertEqual(saved["key_points"][0]["text"], source)

    def test_neutral_question_requires_a_literal_subject(self):
        q = "关于湿地保护，文中有哪些具体说明？"
        source = "资料涉及湿地保护和生态修复。"
        self.assertEqual(question_grounding.ground(q, "", source, [span(source)]), (q, "model"))
        self.assertNotEqual(question_grounding.ground(q.replace("湿地", "森林"), "", source,
                                                       [span(source)])[1], "model")

    def test_neutral_question_can_name_a_subject_but_never_assume_a_cause(self):
        source = "雨后校园出现积水，具体原因仍在调查。"
        question = "作者怎样描写校园？"
        self.assertEqual(question_grounding.ground(question, "", source, [span(source)]), (question, "model"))
        fabricated = "暴雨为什么导致校园积水？"
        self.assertNotEqual(question_grounding.ground(fabricated, "", source, [span(source)])[1], "model")

    def test_literary_expression_is_not_a_statutory_definition(self):
        source = "所谓陌生人，后来也会成为朋友。"
        self.assertNotIn("界定", question_grounding.ground("", "", source, [span(source)])[0])
        definition = "本条例所称工作日，是指法定休息日之外的日期。"
        self.assertEqual(question_grounding.ground("", "", definition, [span(definition)]),
                         ("文中如何界定“工作日”？", "source_topic"))

    def test_repeated_topic_needs_distinct_contexts(self):
        evidence = ["保护自然湿地。", "湿地生态改善。", "维护湿地资源。"]
        self.assertEqual(question_grounding.repeated_topic(evidence), "湿地")
        self.assertFalse(question_grounding.repeated_topic([evidence[0]] * 3))

    def test_fingerprint_includes_question_policy(self):
        value = graph_generation._generation_pipeline_fingerprint()
        self.assertTrue(value)
        with patch.object(question_grounding, "ground", question_grounding._supported):
            self.assertNotEqual(value, graph_generation._generation_pipeline_fingerprint())


class PassageExtractionTests(unittest.TestCase):
    def setUp(self):
        self.rows = [f"第{i}批样本的登记数量为{i * 15}件，只有验收完成后才能发放。" for i in range(1, 53)]
        self.text = "\n".join(self.rows)
        self.sentences = Sentences.split(self.text)

    def test_full_source_and_budget_are_preserved(self):
        prompt, _, count = layered_extraction.prepare(self.text, TokenBudget(16384, 2048, 512))
        self.assertTrue(prompt.endswith(self.text))
        self.assertLessEqual(count * 160, 2048)
        self.assertIsNone(layered_extraction.prepare(self.text, TokenBudget(4096, 2048, 512)))

    def test_rewritten_or_unbounded_passages_are_not_salvaged(self):
        passage = "\n".join(self.rows[:3])
        for invalid in (True, self.text, passage[2:], passage.replace("才能", "无需", 1)):
            self.assertFalse(list(layered_extraction._passage(self.sentences, invalid)))
        spans = [s for s, _ in layered_extraction._passage(self.sentences, passage)]
        self.assertEqual([s["quote"] for s in spans], self.rows[:3])

    def test_late_model_quotes_are_not_discarded_by_prefix_cap(self):
        pts = layered_extraction.decode({"quotes": self.rows[:18]}, self.sentences, 6, reserve=2)[3]
        self.assertEqual(len(pts), 8)
        self.assertEqual([p["text"] for p in pts[:6]], self.rows[:6])
        self.assertEqual(pts[-1]["text"], self.rows[17])

    def test_overflow_does_not_suppress_gap_reselection(self):
        llm = SimpleNamespace(context_window=16384, max_tokens=2048)
        with patch.object(longtext, "invoke_structured", return_value={"quotes": [*self.rows[:10], self.rows[26], self.rows[-1]]}), \
                patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}), \
                patch.object(longtext.evidence_selection, "select", return_value=[]) as select:
            result = longtext.map_reduce(self.text, llm=llm)
        selection = select.call_args
        self.assertEqual(selection.kwargs["within"], (self.sentences.ends[9], len(self.text)))
        self.assertEqual(len(selection.args[3]), 10)
        self.assertEqual(result["report"]["extraction_recovery"]["extra_quotes"], {"0": 2})
        self.assertIn(self.rows[-1], result["markdown"])

    def test_first_pass_quotes_are_distinct_from_local_additions(self):
        chosen = [self.rows[i] for i in (0, 11, 26, 37, 51)]
        answers = [{"quotes": chosen}, {"order": [0, 2, 4], "main_question": "所有样本已经全部发放了吗？"}]
        with patch.object(longtext, "invoke_structured", side_effect=answers), \
                patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            result = longtext.map_reduce(self.text, llm=SimpleNamespace(context_window=16384, max_tokens=2048))
        origins = result["report"]["extraction_recovery"]["point_origins"]
        self.assertEqual(origins["model_statement"], len(chosen))
        self.assertEqual(origins["model_selection"], 0)
        self.assertNotIn("全部发放", result["knowledge_contract"]["main_question"])
        for p in result["knowledge_contract"]["key_points"]:
            for s in p["evidence"]:
                self.assertEqual(self.text[s["start"]:s["end"]], s["quote"])

    def test_prefix_cannot_exhaust_all_outline_slots(self):
        points = [{"text": str(i), "spans": [span(str(i), i * 5)]} for i in range(32)]
        allowed = {f"P{i}" for i in range(32)}
        chosen, local = hierarchical_reduce.point_order({"order": list(range(8))}, allowed, points, balanced=True)
        self.assertEqual(len(local), 3)
        self.assertEqual(len(chosen) + len(local), 8)
        self.assertEqual({int(k[1:]) // 8 for k in chosen + local}, set(range(4)))
