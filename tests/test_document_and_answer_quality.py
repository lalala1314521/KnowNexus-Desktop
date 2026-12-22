"""Coverage recovery, source conflicts and end-of-answer regression tests."""
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from app.services import evidence_selection as selection
from app.services import knowledge, longtext
from app.services.question_evidence import assess
from app.services.token_budget import BudgetExceeded, OutputTruncated


def delivered(*texts):
    return [{"source_version_id": f"v{i}", "title": f"版本{i}",
             "context_excerpt": f"[原文 · 标题{i}]\n{text}"} for i, text in enumerate(texts)]


class NaturalCoverageTests(unittest.TestCase):
    def setUp(self):
        self.model = SimpleNamespace(context_window=16384, max_tokens=1024)
        self.body = "\n".join(
            f"第{i}次观测结束时，值班人员记录了室内气压和温度的变化，保存当天记录以供比对。"
            for i in range(105)
        )

    def test_disjoint_balanced_exact_supplements(self):
        points = selection.coverage_points(self.body, [{"start": 0, "end": 500}])
        self.assertGreater(len(points), 3)
        self.assertLessEqual(len(points), 10)
        self.assertLessEqual(sum(len(p["text"]) for p in points), len(self.body) // 3)
        end = 500
        for point in points:
            span, = point["spans"]
            self.assertGreaterEqual(span["start"], end)
            end = span["end"]
            self.assertEqual(point["text"], self.body[span["start"]:end])
        self.assertGreater(end, len(self.body) * .7)

    def test_coverage_skips_fenced_examples_and_short_or_repetitive_text(self):
        self.assertFalse(selection.coverage_points("~~~\n" + self.body + "\n~~~", []))
        self.assertFalse(selection.coverage_points(self.body[:2000], []))
        self.assertFalse(selection.coverage_points("归档摘要。地区代码未发生变化。\n" * 400, []))

    def test_uncovered_short_limit_keeps_its_premise_without_crossing_a_barrier(self):
        first = "活动登记成功后可以领取入场凭证。仅限本人使用。"
        text = first + "\n" + self.body
        self.assertEqual(selection._coverage_rows(text, [])[0]["quote"], first)
        cut = first.index("仅限")
        rows = selection._coverage_rows(text, [(0, cut)])
        self.assertEqual(rows[0]["quote"], "仅限本人使用。")
        self.assertTrue(all(r["start"] >= cut for r in rows))
        body = "仅限本人使用。\n~~~\n仅限管理部门留存。\n~~~\n" + self.body
        self.assertFalse(any("管理部门" in r["quote"] for r in selection._coverage_rows(body, [])))

    def test_window_starting_in_code_keeps_prose_after_the_closing_fence(self):
        source = "引言文字。\n~~~txt\n不能把此示范当作事实。\n~~~\n成品只允许保存在冷库。"
        start = source.index("不能")
        ranges = selection._fenced_ranges(source)
        fences = selection.local_fences(ranges, start, len(source))
        invoke = Mock(return_value={"ids": [1]})
        points = selection.select(source[start:], self.model, invoke, [], fences=fences)
        self.assertEqual([p["quote"] for p in points], ["成品只允许保存在冷库。"])
        self.assertEqual(points[0]["start"] + start, source.index("成品"))
        self.assertNotIn("示范", invoke.call_args.args[0])
        self.assertEqual(selection.local_fences(ranges, 0, ranges[0][0]), [])

    def test_repeated_titles_and_changed_numbers_are_not_evidence(self):
        rows = ["- **湖水统计摘要**：首日共测量9次。", "- **城区水质记录**：复查时水位无异常。"]
        text = "\n".join(rows) + "\n" + "x" * 1300
        show = lambda values: selection.select(text, self.model, Mock(return_value={"ids": values}), [])
        self.assertEqual(show(["湖水统计摘要"])[0]["quote"], rows[0])
        self.assertEqual(show(["2. 城区水质记录"])[0]["quote"], rows[1])
        for invalid in (["2. 湖水统计摘要"], ["首日共测量90次"], ["原文中没有的题目"]):
            self.assertFalse(show(invalid))
        self.assertFalse(selection.select(text + "\n湖水统计摘要有新的补充。",
                                          self.model, Mock(return_value={"ids": ["湖水统计摘要"]}), []))

    def _run(self, actions):
        with patch.object(longtext, "invoke_structured", side_effect=actions), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            return longtext.map_reduce(self.body[:1450], llm=self.model)

    def test_length_stop_does_not_publish_partial_json_or_lose_grounded_excerpts(self):
        result = self._run([OutputTruncated(), {"ids": [1, 2]}, OutputTruncated()])
        report = result["report"]
        self.assertEqual(report["extraction_recovery"]["truncated"], [0])
        self.assertEqual(report["reduction"]["truncated"], 1)
        self.assertFalse(report["incomplete_chunks"])
        self.assertEqual(len(result["knowledge_contract"]["key_points"]), 2)
        self.assertIn("第0次观测", result["markdown"])

    def test_second_truncation_keeps_save_blocker(self):
        result = self._run([OutputTruncated(), OutputTruncated()])
        self.assertEqual(result["report"]["incomplete_chunks"], [0])
        self.assertFalse(result["knowledge_contract"]["key_points"])

    def test_input_budget_errors_still_stop_the_job(self):
        with self.assertRaises(BudgetExceeded):
            self._run([BudgetExceeded("input")])


class CrossSourceTests(unittest.TestCase):
    def test_incompatible_claims_in_either_order_preserve_both_sources(self):
        for query, a, b in (
            ("检测中心本次收到几份样本？", "检测中心本次收到10份样本", "检测中心本次收到25份样本"),
            ("登记中心允许他人代办吗？", "登记中心允许他人代办", "登记中心不允许他人代办"),
            ("南厅入场费是多少？", "南厅入场费为五十元", "南厅入场费是60元"),
        ):
            for data in ((a, b), (b, a)):
                gate = assess(query, delivered(*data))
                self.assertEqual(gate.decision, "conflict", data)
                for term in (a, b, "版本0", "版本1"):
                    self.assertIn(term, gate.answer)

    def test_separate_conditions_versions_or_equivalent_values(self):
        query = "南厅入场费是多少？"
        for b in ("北厅入场费为35元", "南厅儿童入场费为25元", "南厅入场费为五十元",
                  "南厅入场费为50元", "南厅入场费预计为70元", "南厅入场费去年为60元"):
            self.assertNotEqual(assess(query, delivered("南厅入场费为50元", b)).decision, "conflict")
        same = delivered("南厅入场费为50元", "南厅入场费为30元")
        same[0]["source_version_id"] = same[1]["source_version_id"]
        self.assertNotEqual(assess(query, same).decision, "conflict")

    def test_rewording_does_not_hide_conflicts_or_invent_one_from_formatting(self):
        question = "云湖公园的门票价格是多少？"
        a = "云湖公园的门票价格是60元。"
        b = "云湖公园票价为20元。"
        self.assertEqual(assess(question, delivered(a, b)).decision, "conflict")
        self.assertFalse(assess(question, delivered(a, "云湖公园票价为60.0元。")).decision)
        self.assertFalse(assess(question, delivered("节假日，" + a, "工作日，" + b)).decision)

    def test_other_attributes_do_not_overrule_the_question(self):
        gate = assess("新湖景区的联系电话是多少？", delivered(
            "新湖景区的成人票价为70元。咨询电话021-55667788。", "新湖景区的成人票价为90元。"))
        self.assertFalse(gate.decision)

    def test_subject_and_time_scope_are_not_discarded(self):
        sources = delivered("湖区成人票价为70元。湖区儿童票价为30元。", "湖区成人票价为90元。")
        self.assertFalse(assess("湖区儿童票价是多少？", sources).decision)
        periods = delivered("工作日，湖区票价为80元。", "周末，湖区票价为90元。")
        self.assertFalse(assess("湖区票价是多少？", periods).decision)

    def test_open_ended_reply_cannot_introduce_a_new_contact_or_reverse_a_ban(self):
        gate = assess("请概述相关规定。", delivered("不接受现金付款。咨询邮箱为 info@example.org。"))
        for answer in ("本店负责人是李雷。", "接受现金付款。", "咨询邮箱为 help@example.org。", "咨询电话是010-12345678。"):
            self.assertTrue(gate.review("请概述相关规定。", answer), answer)

    def test_last_sentence_is_checked_before_any_stream_output(self):
        tokens = []
        answer = "请到南厅办理。南厅办理费为90元。"

        def stream(*args, **kwargs):
            kwargs["on_token"]("请到南厅办理。")
            kwargs["on_token"]("南厅办理费为90元。")
            self.assertFalse(tokens)
            return answer

        with patch.object(knowledge, "_resolve_ask_scope", return_value=([], None, "scope")), \
             patch.object(knowledge, "_active_model_descriptor", return_value=("local", "test")), \
             patch.object(knowledge, "build_knowledge_context_detailed",
                          return_value=("", delivered("请到南厅办理。南厅办理费为40元。"), {})), \
             patch.object(knowledge, "ask_llm", stream):
            result = knowledge.answer_question("如何办理？", web_fallback=False, on_token=tokens.append)
        self.assertEqual("".join(tokens), result["answer"])
        self.assertNotIn("90元", result["answer"])
        self.assertIn("40元", result["answer"])
        self.assertEqual(result["context_usage"]["evidence_gate"], "unsupported_claim")

    def test_scope_loss_polarity_and_reassigned_values(self):
        for evidence, wrong in (
            ("商店周三上午暂停营业。", "商店周三暂停营业。"),
            ("售票处不接受现金付款。", "售票处接受现金付款。"),
            ("旧馆票价为30元。新馆票价为50元。", "新馆票价为30元。"),
            ("本季度客流上升。未设置对照组。", "客流上升表明措施有效。"),
        ):
            gate = assess("请概括相关规定和现象。", delivered(evidence))
            self.assertTrue(gate.review("相关规定和现象", wrong), wrong)
            self.assertFalse(gate.review("相关规定和现象", evidence))

    def test_cautious_explanation_is_not_mistaken_for_causality(self):
        gate = assess("如何理解？", delivered("客流从80人上升至100人。没有设置对照组。"))
        self.assertFalse(gate.review("如何理解？", "变化表明客流增加，但不能证明活动有效。"))
        self.assertFalse(gate.review("如何理解？", "可能是其他因素引起，而非活动直接导致。"))

    def test_channel_and_guarantee_must_be_supported_by_the_same_statement(self):
        question = "课程报名有哪些限制？"
        source = "讲堂不接受现场报名。网上登记成功并不保证录取，仍需抽签。电话仅供咨询。"
        gate = assess(question, delivered(source))
        for claim in ("只能通过网上登记。", "网上登记是唯一渠道。", "登记成功就一定能录取。",
                      "报名不接受现场办理。因此必须通过网络报名。"):
            replacement = gate.review(question, claim)
            self.assertIn("不接受现场报名", replacement)
            self.assertNotIn(claim, replacement)
        for supported in ("不接受现场报名。", "网上登记成功不代表一定录取。", "无法确定是否只能网上登记。"):
            self.assertFalse(gate.review(question, supported))
        self.assertFalse(assess(question, delivered("仅限线上报名。")).review(question, "只能线上报名。"))

    def test_exclusive_calendar_requires_one_service_one_subject_no_exceptions(self):
        question = "书屋什么时候提供导览，星期天可以吗？"
        restriction = "书屋仅在工作日上午提供导览。"
        gate = assess(question, delivered(restriction + "周日下午可借书。"))
        self.assertEqual(gate.decision, "schedule")
        self.assertIn("周日", gate.answer)
        self.assertIn(restriction, gate.answer)
        for text in ("书屋工作日上午提供导览。", "书屋并非仅在工作日上午提供导览。",
                     "学校仅在工作日上午提供导览。", restriction + "周日有加场导览。",
                     restriction + "节假日除外。", restriction + "另有补班安排。",
                     "书屋仅在工作日上午提供借阅服务。"):
            self.assertNotEqual(assess(question, delivered(text)).decision, "schedule", text)
        self.assertNotEqual(assess(question, delivered(restriction, "周日休息。")).decision, "schedule")
        self.assertNotEqual(assess("书屋星期天可以导览吗？费用多少？", delivered(restriction)).decision, "schedule")

    def test_adjacent_subject_is_not_carried_across_sources_or_time_periods(self):
        question = "青石展馆成人票价是多少？"
        a = "青石展馆位于南路。该馆成人票价为40元。"
        b = "青石展馆成人票价为60元。"
        check = assess(question, delivered(a, b))
        self.assertEqual(check.decision, "conflict")
        self.assertIn(a.rstrip("。"), check.answer)
        for other in ("青石展馆去年开放。该馆成人票价为40元。",
                      "青石展馆与蓝山展馆合作。该馆成人票价为40元。",
                      "青石展馆位于南路。北区开放。该馆成人票价为40元。"):
            self.assertNotEqual(assess(question, delivered(other, b)).decision, "conflict")
        self.assertNotEqual(assess(question, delivered("青石展馆位于南路。", "该馆成人票价为40元。", b)).decision, "conflict")

    def test_temporal_sequence_is_not_causal_evidence(self):
        gate = assess("请解释变化。", delivered("门店上线预约功能。此后客流增加。"))
        for claim in ("上线预约功能导致客流增加。", "客流增加是因为上线预约功能。"):
            self.assertIn("因果", gate.review("请解释变化。", claim))
        for claim in ("上线预约功能后客流增加。", "上线预约功能可能导致客流增加。"):
            self.assertFalse(gate.review("请解释变化。", claim))

    def test_schedule_stream_has_no_provider_usage_or_refusal_message(self):
        events, tokens = [], []
        evidence = delivered("码头只在工作日下午办理退票。")
        with (
            patch.object(knowledge, "_resolve_ask_scope", return_value=([], None, "scope")),
            patch.object(knowledge, "_active_model_descriptor", return_value=("local", "test")),
            patch.object(knowledge, "build_knowledge_context_detailed", return_value=("", evidence, {})),
            patch.object(knowledge, "ask_llm") as model,
        ):
            result = knowledge.answer_question("码头何时办理退票，周六可以吗？", web_fallback=False,
                                               on_event=events.append, on_token=tokens.append)
        model.assert_not_called()
        self.assertEqual(tokens, [result["answer"]])
        self.assertEqual(result["context_usage"]["total_tokens"], 0)
        self.assertIn("周六", result["answer"])
        self.assertTrue(any("核对常规服务时段" in event.get("text", "") for event in events))
        self.assertFalse(any("证据不足" in event.get("text", "") for event in events))

    def test_unmentioned_scope_is_not_a_feature_denial(self):
        question = "可以搜索档案吗？"
        source = "支持在当前档案中搜索。"
        gate = assess(question, delivered(source))
        for claim in ("不包含全局检索或跨档案搜索。", "还不支持批量导出。"):
            self.assertIn("支持在当前档案中搜索", gate.review(question, claim))
        for claim in ("资料未说明是否支持全局搜索。", "目前不能确认能否跨档案检索。", "支持档案内搜索。"):
            self.assertFalse(gate.review(question, claim))
        other = assess(question, delivered(source + "不支持批量导出，支持自动同步。"))
        self.assertFalse(other.review(question, "暂不支持批量导出。"))
        self.assertTrue(other.review(question, "不支持自动同步。"))
