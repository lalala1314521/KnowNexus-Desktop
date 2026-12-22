"""Synthetic offline checks. No corpus, provider, or application database."""
import json
import unittest
from unittest.mock import Mock

from tests.p0c.verify import baseline, candidate


def _client(*kinds, checks=()):
    client = Mock()
    client.object.return_value = {
        "parts": [{"i": i, "k": kind, "why": f"核对第{i}段"} for i, kind in enumerate(kinds)],
        "checks": list(checks),
    }
    return client


class VerifyTests(unittest.TestCase):
    def test_baseline_preserves_real_gate_and_replacement(self):
        missing = baseline(question="租金是多少？", sources=["门面位于巷口。"], answer="租金十元。")
        self.assertEqual((missing["action"], missing["initial_gate"]), ("abstain", "missing"))
        self.assertIn("未提供", missing["answer"])
        value = baseline("租金是多少？", ["租金为十元。"], "租金为15元。")
        self.assertEqual((value["action"], value["gate"]), ("block", "unsupported_value"))
        self.assertEqual(value["answer"], value["replacement"])
        claim = baseline("能寄存吗？", ["前台不接受寄存。"], "前台接受寄存。")
        self.assertEqual(claim["gate"], "unsupported_claim")
        good = baseline("租金是多少？", ["租金为十元。"], "租金为10元。")
        self.assertEqual((good["action"], good["affected"], good["answer"]), ("retain", [], "租金为10元。"))

    def test_exact_predicate_disjoint_ranges_only(self):
        for original, value, action in [
            ("三十至六十分钟", "1小时", "retain"),
            ("30-60分钟", "一点五小时", "block"),
            ("不少于两小时", "119分钟", "block"),
            ("不少于两小时", "120分钟", "retain"),
            ("超过两小时", "120分钟", "block"),
            ("60分钟以下", "一小时以上", "retain"),
            ("百分之十二", "12%", "retain"),
            ("一万三千元", "13,000元", "retain"),
            ("五百米", "0.6公里", "block"),
            ("约一天", "23小时", "retain"),
        ]:
            with self.subTest(original=original, value=value):
                result = candidate("数值是多少？", ["指标为" + original], "指标为" + value, _client("ok"))
                self.assertEqual(result["action"], action)

    def test_arithmetic_uses_only_located_source_or_question_operands(self):
        for amount, action in [(24, "retain"), (28, "block")]:
            client = _client("ok", checks=[["P0.1", "mul", "S1.1", "Q.1"]])
            result = candidate("买三本需多少？", ["每本八元。"], f"合计{amount}元。", client)
            self.assertEqual(result["action"], action)
            self.assertEqual(result["checks"][0]["conflict"], action == "block")
            self.assertEqual(result["checks"][0]["operands"], ["八元", "三本"])
        for operands in (["S1.1", "S2.1"], ["S1.1"], ["S1.1", "P0.1"]):
            fabricated = _client("ok", checks=[["P0.1", "sum", *operands]])
            result = candidate("总重？", ["一千克"], "两千克", fabricated)
            self.assertEqual(result["action"], "invalid")
            self.assertFalse(result["answer"])

    def test_incompatible_units_and_discourse_counts_do_not_trigger_blocks(self):
        client = _client("ok", checks=[["P0.1", "eq", "S1.1"]])
        answer = "三个要点如下。第一点是路线全长四公里。"
        result = candidate("提炼要点", ["路线全长四公里。"], answer, client)
        self.assertEqual(result["answer"], answer)
        self.assertFalse(result["checks"][0]["comparable"])

    def test_source_ids_are_one_based_and_only_faulty_parts_change(self):
        client = _client("ok", "ok", "ok", "ok")
        parts = ["东区开放[S1]", "西区封闭[S0]", "北区关闭[S3]", "南区开放[S2]"]
        result = candidate("哪里开放？", ["东区开放", "南区开放"], "\n\n".join(parts), client)
        self.assertEqual((result["action"], result["affected"]), ("block", [1, 2]))
        self.assertTrue(result["answer"].startswith(parts[0]))
        self.assertTrue(result["answer"].endswith(parts[-1]))
        self.assertNotIn("[S0]", result["answer"])

    def test_single_turn_sees_all_qualifiers_and_warns_inline(self):
        client = _client("ok", "ok", "extra")
        parts = ["茶室可以入内。", "但仅限预约人员。", "或许还可代约。"]
        result = candidate(question="可以入内吗？", sources=["仅预约人员可进入茶室。"],
                           answer="\n\n".join(parts), client=client)
        client.object.assert_called_once()
        prompt, phase = client.object.call_args.args
        self.assertEqual((phase, client.object.call_args.kwargs), ("verify", {"cap": 640}))
        payload = json.loads(prompt.splitlines()[-1])
        self.assertEqual([payload[f"P{i}"] for i in range(3)], parts)
        self.assertEqual((result["action"], result["affected"]), ("warn", [2]))
        self.assertTrue(result["answer"].startswith("\n\n".join(parts)))

    def test_semantic_block_and_abstention_are_distinct(self):
        result = candidate("分馆开放吗？", ["南馆开放，北馆关闭。"],
                           "南馆开放。\n\n北馆也开放。", _client("ok", "conflict"))
        self.assertEqual((result["action"], result["affected"]), ("block", [1]))
        self.assertNotIn("北馆也开放", result["answer"])
        result = candidate("谁主持？", ["会场在湖边。"], "田先生主持。", _client("unknown"))
        self.assertEqual(result["action"], "abstain")
        self.assertNotIn("田先生", result["answer"])

    def test_missing_verdict_and_provider_error_do_not_pass(self):
        failed = Mock()
        failed.object.side_effect = RuntimeError("sensitive details")
        for client in [failed, _client("ok")]:
            result = candidate("问", ["原文"], "甲\n\n乙", client)
            self.assertEqual((result["action"], result["answer"]), ("invalid", ""))
            self.assertNotIn("sensitive", result["reason"])
