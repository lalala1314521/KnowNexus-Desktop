"""Offline, deterministic checks of the production grounded-answer path."""

import json
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.services import knowledge
from app.services.answer_verification import verify_answer


def _row(i, kind="ok", refs=("S1",), checks=()):
    return json.dumps({"i": i, "k": kind, "evidence": refs, "checks": checks}, ensure_ascii=False)


def _review(answer, *rows, evidence=("甲组有两人。",)):
    return verify_answer(
        "说明分组", answer, [{"context_excerpt": text} for text in evidence],
        lambda system, payload: "\n".join(rows),
    )[0]


class ParagraphVerificationTests(unittest.TestCase):
    def test_verdict_identity_and_independent_failures(self):
        answer = "正确段\n\n漏判段\n\n错号段\n\n破损段\n\n重复段\n\n保留段"
        updated = _review(
            answer, _row(5), _row(0), _row(99), _row(2, refs=["S9"]),
            '{"i":3,', _row(4), _row(4, "extra"), _row(True),
        )
        parts = updated.split("\n\n")
        self.assertEqual((parts[0], parts[-1]), ("正确段", "保留段"))
        self.assertTrue(all("待核" in p for p in parts[1:-1]))

    def test_verdict_actions_and_untrusted_reviewer_prose(self):
        result = _review(
            "已确认\n\n过度推断\n\n错误结论\n\n虚构姓名\n\n无依据",
            _row(0), _row(1, "extra"), _row(2, "conflict"), _row(3, "invented"),
            _row(4, "unknown", refs=[]),
        )
        self.assertTrue(result.startswith("已确认\n\n过度推断（提示"))
        self.assertEqual(result.count("撤回"), 2)
        self.assertIn("资料不足", result)
        for phrase in ("错误结论", "虚构姓名", "无依据"):
            self.assertNotIn(phrase, result)

    def test_evidence_candidates_are_delivered_bodies_only(self):
        calls = []

        def request(system, payload):
            calls.append(json.loads(payload))
            return _row(0, refs=["S2"], checks=[["P0.1", "eq", "S2.1"]])

        sources = [
            {"context_excerpt": "", "snippet": "没有提交的8人"},
            {"context_excerpt": "[原文 · 藏品 v10 片段6]\n甲组有两人。", "title": "版本20"},
        ]
        answer = "甲组有2人。[S2]"
        self.assertEqual(verify_answer("若有99人呢？", answer, sources, request), (answer, ""))
        self.assertEqual(calls[0]["sources"], {"S2": "甲组有两人。"})
        self.assertEqual(calls[0]["operands"], {"S2.1": "两人"})
        self.assertEqual(calls[0]["targets"], {"P0.1": "2人"})

    def test_unknown_citations_and_unselected_sources(self):
        for bad in ("[S2]", "[0]", "[S-1]", "片段#8", "【来源 3】", "来源#7", "[s 2]"):
            with self.subTest(bad=bad):
                result = _review("已确认\n\n不可信" + bad, _row(0), _row(1))
                self.assertTrue(result.startswith("已确认\n\n【本段待核"))
        result = _review("不可信[2]", _row(0), evidence=("甲组", "乙组"))
        self.assertIn("待核", result)

    def test_citation_labels_do_not_change_quantity_indexes_or_source_order(self):
        sources = [
            {"context_excerpt": "[原文 · 甲 v1 片段2]\n甲组。", "locator": {"chunk_index": 1}},
            {"context_excerpt": "[原文 · 乙 v3 片段8]\n乙组。", "locator": {"chunk_index": 7}},
        ]
        answer = "乙组【来源 2】（片段8）"
        self.assertEqual(verify_answer(
            "说明分组", answer, sources, lambda *args: _row(0, refs=["S2"]),
        ), (answer, ""))
        self.assertEqual(knowledge._prioritize_cited_sources(answer, sources), sources)

    def test_exact_units_bounds_and_derived_quantities(self):
        for body, claim, op, refs in (
            ("行程为1.5小时。", "行程为90分钟。", "eq", ["S1.1"]),
            ("路线为一至两公里。", "路线为1000至2000米。", "eq", ["S1.1"]),
            ("至少十人。", "不少于10人。", "eq", ["S1.1"]),
            ("首批12件，次批8件。", "共20件。", "sum", ["S1.1", "S1.2"]),
            ("首批12件，次批8件。", "相差4件。", "diff", ["S1.1", "S1.2"]),
            ("首批12件，次批8件。", "平均10件。", "avg", ["S1.1", "S1.2"]),
            ("每份2元，共8份。", "总价16元。", "mul", ["S1.1", "S1.2"]),
            ("原价100元，降价百分之二十。", "新价80元。", "cut", ["S1.1", "S1.2"]),
            ("本月15件，上月10件。", "增长50%。", "growth", ["S1.1", "S1.2"]),
        ):
            with self.subTest(claim=claim):
                self.assertEqual(_review(
                    claim, _row(0, checks=[["P0.1", op, *refs]]), evidence=(body,),
                ), claim)

    def test_count_division_cancels_units_without_losing_valid_paragraph(self):
        result = _review(
            "共5人。\n\n每人5元。\n\n确定姓名。",
            _row(0, checks=[["P0.1", "div", "S1.1", "S1.2"]]),
            _row(1, checks=[["P1.1", "div", "S1.3", "S1.2"]]),
            _row(2, "invented", refs=[]),
            evidence=("共有10人，参与者2人，合计10元。",),
        ).split("\n\n")
        self.assertIn("待核", result[0])
        self.assertEqual(result[1], "每人5元。")
        self.assertIn("撤回", result[2])

    def test_invalid_numeric_checks_are_local(self):
        for checks in (
            [], [["P0.1", "eq", "S1.1"]], [["P1.1", "eq", "S1.99"]],
            [["P1.1", "eq", "Q.1"]], [["P1.1", "eq", "P1.1"]],
            [["P1.1", "sum", "S1.1", "S1.1"]], [["P1.1", "eval", "S1.1"]],
            [["P1.1", "sum", "S1.1", "S1.2"]], [["P1.1", "eq", "S2.1"]],
            [["P1.1", "sum", "S1.1", "S1.3"]], [["P1.1", "eq", "S1.1", "S1.2"]],
            [["P1.1", "eq", "S1.1"], ["P1.1", "eq", "S1.1"]], [[[], "eq", "S1.1"]],
        ):
            with self.subTest(checks=checks):
                result = _review(
                    "正确段\n\n共有4人。", _row(0), _row(1, checks=checks),
                    evidence=("甲组2人，乙组3人，预算2元。", "其他组4人。"),
                )
                self.assertTrue(result.startswith("正确段\n\n【本段待核"))
                self.assertNotIn("4人", result)

    def test_open_bounds_and_unchecked_second_value(self):
        for claim in ("至少10人。", "超过10人，且有30人。"):
            self.assertIn("待核", _review(
                claim, _row(0, checks=[["P0.1", "eq", "S1.1"]]), evidence=("超过10人。",),
            ))

    def test_provider_failure_preserves_cancellation(self):
        def fail(*args):
            raise RuntimeError("sensitive")

        def cancelled():
            raise InterruptedError()

        args = ("说明分组", "甲组\n\n乙组", [{"context_excerpt": "原文"}], fail)
        answer, status = verify_answer(*args)
        self.assertEqual(status, "verification_pending")
        self.assertEqual(answer.count("待核"), 2)
        self.assertNotIn("sensitive", answer)
        with self.assertRaises(InterruptedError):
            verify_answer(*args, cancelled)


class KnowledgeVerificationTests(unittest.TestCase):
    def _run(self, tier, responses, evidence=("甲组有2人。",), question="概述分组"):
        sources = [{"id": str(i), "type": "chunk", "context_excerpt": text}
                   for i, text in enumerate(evidence)]
        tokens, reasoning = [], []
        llm = SimpleNamespace()
        with (
            patch.object(knowledge, "_resolve_ask_scope", return_value=(None, None, "test")),
            patch.object(knowledge, "_active_model_descriptor", return_value=("openai", "gpt-4o")),
            patch.object(knowledge, "build_knowledge_context_detailed", return_value=("", sources, {})),
            patch.object(knowledge, "_remember_ask_turn", return_value=1) as remember,
            patch("app.services.model_profiles.model_available", return_value=True),
            patch.object(knowledge, "get_llm", return_value=llm),
            patch.object(knowledge, "model_tier", return_value=tier),
            patch.object(knowledge, "check_messages") as budget,
            patch.object(knowledge, "invoke_safe", side_effect=responses) as invoke,
        ):
            result = knowledge.answer_question(
                question, web_fallback=False, on_token=tokens.append, on_reasoning=reasoning.append,
            )
        self.assertEqual(tokens, [result["answer"]])
        remember.assert_called_once_with(None, question, result["answer"])
        return result, invoke, reasoning, budget

    def test_standard_reviews_before_stream_and_history(self):
        result, invoke, reasoning, budget = self._run("standard", [
            SimpleNamespace(content="<think>不能泄露</think>甲组有2人。\n\n乙组有99人。"),
            SimpleNamespace(content=_row(0, checks=[["P0.1", "eq", "S1.1"]]) + "\n" + _row(1)),
        ])
        self.assertEqual(invoke.call_count, 2)
        budget.assert_called_once()
        self.assertEqual(invoke.call_args.kwargs["context"], "ask.verify")
        self.assertTrue(result["answer"].startswith("甲组有2人。\n\n【本段待核"))
        self.assertEqual(reasoning, [])
        self.assertEqual(result["reasoning"], "")
        self.assertEqual(result["context_usage"]["evidence_gate"], "verification_pending")

    def test_compact_stays_on_deterministic_rules(self):
        result, invoke, _, _ = self._run("compact", [SimpleNamespace(content="甲组有99人。")])
        self.assertEqual(invoke.call_count, 1)
        self.assertNotIn("99人", result["answer"])

    def test_no_model_on_missing_and_conflicting_evidence(self):
        for evidence, question, decision in (
            ((), "概述分组", "empty"),
            (("甲组有2人。",), "联系电话是什么？", "missing"),
            (("青松公园门票价格为30元。", "青松公园门票价格为50元。"), "青松公园票价多少元？", "conflict"),
        ):
            with self.subTest(decision=decision):
                result, invoke, _, _ = self._run("standard", [], evidence, question)
                invoke.assert_not_called()
                self.assertEqual(result["context_usage"]["evidence_gate"], decision)
