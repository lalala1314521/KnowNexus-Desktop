"""Independent checks for evidence selection, semantic drift and answer admission."""
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from app.services import evidence_selection as selection
from app.services import graph_generation, knowledge, llm, longtext
from app.services.evidence_context import claim_risk, restore_single_contract
from app.services.jobs import JobCancelled
from app.services.question_evidence import assess
from app.services.token_budget import TokenBudget


def source(body):
    return [{"type": "chunk", "id": "record", "context_excerpt": "[原文 · 记录 v1 片段1]\n" + body}]


class LongRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.model = SimpleNamespace(context_window=16384, max_tokens=1024)
        self.line = "这是页面中出现的例行提示。\r\n"
        self.first = "北门须提前登记。"
        self.second = "南门暂时关闭。"
        self.body = self.line * 50 + self.first + "\n" + self.line * 30 + self.second

    def test_prompt_compaction_keeps_unique_rows_and_only_collapses_runs(self):
        compact = selection.compact_runs(self.body)
        self.assertEqual(compact, self.line + self.first + "\n" + self.line + self.second)
        self.assertEqual(selection.compact_runs(self.body[:300]), self.body[:300])
        distinct = "".join(f"观测批次{i}未通过检验。\n" for i in range(100))
        self.assertEqual(selection.compact_runs(distinct), distinct)

    def test_selection_is_source_ordered_and_does_not_accept_fabricated_quotes(self):
        result = {"ids": ["2", [1], 2], "text": "南门已经开放。"}
        rows = selection.select(self.body, self.model, Mock(return_value=result), [])
        self.assertEqual([row["quote"] for row in rows], [self.first, self.second])
        nodes, points = selection.materialize(rows, 501)
        self.assertEqual(len(nodes), 2)
        for point in points:
            span, = point["spans"]
            self.assertEqual(point["text"], self.body[span["start"] - 501:span["end"] - 501])
            self.assertNotIn("已经开放", str(point))

    def test_invalid_ids_do_not_produce_evidence_or_retry_recursively(self):
        for result in (None, {}, {"ids": [True]}, {"ids": [1, 3]}, {"ids": ["S1"]},
                       {"ids": [0]}, {"ids": [[1, "文字"]]}, {"ids": [1.1]}, {"ids": "1"}):
            with self.subTest(result=result):
                call = Mock(return_value=result)
                self.assertEqual(selection.select(self.body, self.model, call, []), [])
                call.assert_called_once()

    def test_budget_and_cancellation_apply_to_secondary_request(self):
        body = "".join(f"第{i}次测量不合格。" for i in range(100))
        budget = TokenBudget(1024, 256, 128)
        invoke = Mock(return_value={"ids": [1]})
        with patch.object(selection, "model_budget", return_value=budget):
            selection.select(body, self.model, invoke, [])
        prompt = invoke.call_args.args[0]
        budget.require(prompt)
        self.assertIn("第0次", prompt)
        self.assertIn("第99次", prompt)
        with patch.object(selection, "ensure_job_active", side_effect=[None, JobCancelled("cancelled")]):
            with self.assertRaises(JobCancelled):
                selection.select(body, self.model, invoke, [])

    def test_no_call_when_every_candidate_is_covered(self):
        invoke = Mock(side_effect=AssertionError)
        self.assertFalse(selection.select(self.body, self.model, invoke, [{"quote": self.body}]))

    def test_bare_array_is_only_accepted_by_opted_in_selectors(self):
        for value in ("[1, 2]", "```json\n[1,2]\n```"):
            with patch.object(llm, "invoke_safe", return_value=SimpleNamespace(content=value)):
                self.assertIsNone(llm.invoke_structured("map", llm=self.model))
                self.assertEqual(llm.invoke_structured("selection", llm=self.model, array_key="ids"),
                                 {"ids": [1, 2]})

    def test_quote_records_are_atomic_and_do_not_enable_other_selectors(self):
        records = '["第一句"]\r\n["第二句"]'
        for content in (records, "```json\n" + records + "\n```"):
            with patch.object(llm, "invoke_safe", return_value=SimpleNamespace(content=content)) as call:
                self.assertEqual(llm.invoke_structured("map", self.model, array_key="quotes"),
                                 {"quotes": ["第一句", "第二句"]})
                call.assert_called_once()
                for key in ("order", "ids", None):
                    self.assertIsNone(llm.invoke_structured("map", self.model, array_key=key))

    def test_quote_records_reject_partial_mixed_or_ambiguous_responses(self):
        for suffix in ('["截断"', '["附加"]解释', '[1]', '["多项","另一项"]', '{"quotes":[]}',
                       '[""]', '[]', '\n["跨空行"]', '["合法"]\n错误', '["合法"] ["同一行"]'):
            value = '["开头"]\n' + suffix
            with self.subTest(suffix=suffix), patch.object(
                llm, "invoke_safe", return_value=SimpleNamespace(content=value)
            ):
                self.assertIsNone(llm.invoke_structured("map", self.model, array_key="quotes"))

    def test_quote_records_still_require_unique_verbatim_evidence(self):
        rows = [f"来自第{i}个站点的原始记录尚待复核。" for i in range(90)]
        raw = f'["{rows[12]}"]\n["{rows[12]}"]\n["所有站点的记录已经通过验收。"]'
        with patch.object(llm, "invoke_safe", return_value=SimpleNamespace(content=raw)):
            _, _, _, points = longtext._extract_chunk_payload("\n".join(rows), self.model)
        self.assertEqual([p["text"] for p in points], [rows[12]])

    def test_sparse_selection_preserves_local_offset_then_rebases_once(self):
        with patch.object(longtext, "invoke_structured", return_value={"ids": [1, 2]}) as call:
            nodes, edges, _, points = longtext._extract_chunk_payload(self.body, llm=self.model)
        call.assert_called_once()
        self.assertFalse(edges)
        self.assertEqual(len(nodes), 2)
        grounded = longtext._ground_chunk(points, {"text": self.body, "char_start": 123}, "points", [])
        self.assertEqual(grounded[0]["spans"][0]["start"], self.body.index(self.first) + 123)
        self.assertEqual(grounded[1]["spans"][0]["start"], self.body.index(self.second) + 123)

    def test_orphan_log_suffix_and_identifier_are_not_recovered_as_claims(self):
        text = "changed.\n" + "Record unchanged.\n" * 90 + "文档编号：WW-339。\n" + self.first
        self.assertEqual([r["quote"] for r in selection.sparse_rows(text)], [self.first])

    def test_bad_map_can_recover_without_leaking_invented_graph_content(self):
        outputs = [{"concepts": [{"label": "虚假", "evidence": "不在文中"}]},
                   {"ids": [2, 1]}, {"order": ["P1", "P0"]}]
        with patch.object(selection, "sparse_rows", return_value=[]), \
             patch.object(longtext, "invoke_structured", side_effect=outputs), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            result = longtext.map_reduce(self.body, llm=self.model)
        self.assertEqual(result["report"]["incomplete_chunks"], [])
        self.assertEqual(result["report"]["extraction_recovery"]["points"], 2)
        self.assertNotIn("虚假", result["mermaid"])
        self.assertEqual(result["knowledge_contract"]["relations"], [])
        self.assertEqual(result["chunks"][0]["text"], self.body)
        for p in result["knowledge_contract"]["key_points"]:
            span, = p["evidence"]
            self.assertEqual(self.body[span["start"]:span["end"]], p["text"])

    def test_failed_selection_keeps_incomplete_status(self):
        with patch.object(longtext, "invoke_structured", side_effect=[{}, {"ids": [99]}]), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            result = longtext.map_reduce(self.body, llm=self.model)
        self.assertEqual(result["report"]["incomplete_chunks"], [0])
        self.assertFalse(result["knowledge_contract"]["key_points"])

    def test_repair_policy_participates_in_cache_key(self):
        before = graph_generation._generation_pipeline_fingerprint()
        self.assertTrue(before)
        with patch.object(selection, "_SELECT", "different policy"):
            self.assertNotEqual(before, graph_generation._generation_pipeline_fingerprint())


class SemanticChecks(unittest.TestCase):
    def test_reversed_quantity_and_changed_unit_are_not_supported(self):
        quote = "样本从43人增加到61人。"
        for claim in ("从61人降到43人", "样本为61箱", "样本增加到161人"):
            self.assertEqual(claim_risk(claim, quote), "quantity_or_unit")
        self.assertFalse(claim_risk("样本增加到61人", quote))

    def test_reject_opposite_trend_negation_and_stronger_claim(self):
        for claim, quote in (("成本增加", "成本下降。"), ("允许进入", "不允许进入。"),
                             ("It guarantees success.", "It does not guarantee success."),
                             ("系统证明了因果关系", "仅观察到相关性。")):
            self.assertTrue(claim_risk(claim, quote))

    def test_multi_quote_repair_keeps_evidence_discontinuous(self):
        first, second = "旧馆有82个座位。", "新馆有50个座位。"
        contract = {"key_points": [{"id": "q", "text": "旧馆有50个座位，新馆有82个。",
                                    "evidence": [first, second]}]}
        result = restore_single_contract(contract, first + "无关记录。\n" + second)
        point, = result["key_points"]
        self.assertEqual(point["text"], first + "\n" + second)
        self.assertEqual(len(point["evidence"]), 2)
        self.assertEqual(point["id"], "q")
        self.assertTrue(result["quality_issues"])


class AnswerAdmissionTests(unittest.TestCase):
    def test_missing_facts_and_supported_controls_use_same_documents(self):
        for body, missing, supported in (
            ("讲座有80个座位，入场费二十元。", "讲座总投资多少元？", "入场费多少钱？"),
            ("办公室电话是010-12345678。", "办公室邮箱是什么？", "办公室电话是什么？"),
            ("共十件工具，保管期五年。", "哪一年购买的？", "共有多少件工具？"),
            ("采用AES加密。", "采用什么压缩算法？", "采用什么加密算法？"),
        ):
            self.assertEqual(assess(missing, source(body)).decision, "missing")
            self.assertFalse(assess(supported, source(body)).decision, supported)

    def test_direct_fields_require_matching_events_roles_and_clock_times(self):
        for body, missing, supported in (
            ("2018年，园区建成。", "哪一年动工？", "哪年落成？"),
            ("2008年动工，2011年竣工。", "哪年开业？", "哪年落成？"),
            ("放映厅有12个座位。导演为程菲。", "主讲人叫什么名字？", "导演是谁？"),
            ("平日开放两小时。周末八点关门。", "地点的面积是多少？", "周末几点关门？"),
        ):
            self.assertEqual(assess(missing, source(body)).decision, "missing")
            self.assertFalse(assess(supported, source(body)).decision, supported)
        gate = assess("哪年竣工？", source("2008年动工，2011年竣工。"))
        self.assertTrue(gate.verify("2008年竣工。"))
        self.assertIsNone(gate.verify("2011年竣工。"))
        self.assertEqual(assess("几点关门？", source("仅营业两小时。")).decision, "missing")

    def test_count_units_and_roles_are_not_interchangeable(self):
        for unit in "张本箱艘":
            gate = assess(f"有多少{unit}？", source(f"总共十六{unit}。"))
            self.assertTrue(gate.field)
            self.assertIsNone(gate.verify(f"16 {unit}。"))
            self.assertTrue(gate.verify("16台。"))
            self.assertEqual(assess(f"有多少{unit}？", source("需要两个星期。")).decision, "missing")
        self.assertEqual(assess("这本书的撰稿人是谁？", source("审校人为小刘。")).decision, "missing")
        self.assertFalse(assess("这本书的撰稿人是谁？", source("王林撰稿。")).decision)
        self.assertEqual(assess("邮政编码是多少？", source("新南路16号。")).decision, "missing")
        self.assertFalse(assess("邮政编码是多少？", source("地址末尾附有邮编 321123。")).decision)

    def test_year_scope_does_not_discard_durations_and_unit_prices_match(self):
        gate = assess("哪年开业？", source("2008年开业，三年后扩建。"))
        self.assertIsNone(gate.verify("2008年开业，三年后扩建。"))
        self.assertTrue(gate.verify("2008年开业，四年后扩建。"))
        gate = assess("一份套餐多少钱？", source("每份套餐十二元。"))
        self.assertIsNone(gate.verify("一份套餐12元。"))
        self.assertTrue(gate.verify("两份套餐12元。"))
        self.assertTrue(gate.verify("一份套餐120元。"))

    def test_unsupported_amounts_and_other_units_never_pass(self):
        gate = assess("设备多少钱？", source("设备售价八十元。"))
        self.assertTrue(gate.field)
        for answer in ("设备价格80元。", "设备价格 80 元。", "售价八十元。"):
            self.assertIsNone(gate.verify(answer))
        for answer in ("价格**800元**", "80万元", "【900元】", "要九十元。"):
            self.assertTrue(gate.verify(answer), answer)

    def test_headers_are_not_evidence_and_multi_part_questions_are_not_blanket_refused(self):
        fake = [{"context_excerpt": "[办公电话 010-12345678]\n周二开放。"}]
        self.assertEqual(assess("办公电话是什么？", fake).decision, "missing")
        self.assertFalse(assess("开放时间和电话分别是什么？", fake).decision)
        self.assertFalse(assess("这里有多少人，如何计算？", source("周一接待十名。")).decision)

    def test_conflict_cannot_be_resolved_by_order_alone(self):
        gate = assess("最终库存多少箱？", source("甲记17箱，乙记19箱，无法判断哪条正确。"))
        self.assertEqual(gate.decision, "conflict")
        self.assertIn("17箱", gate.answer)
        self.assertIn("19箱", gate.answer)

    def _ask(self, question, sources, invoke):
        tokens = []
        with patch.object(knowledge, "_resolve_ask_scope", return_value=([], None, "scope")), \
             patch.object(knowledge, "_active_model_descriptor", return_value=("local", "test")), \
             patch.object(knowledge, "build_knowledge_context_detailed", return_value=("", sources, {})), \
             patch.object(knowledge, "ask_llm", invoke):
            answer = knowledge.answer_question(question, web_fallback=False, on_token=tokens.append)
        self.assertEqual("".join(tokens), answer["answer"])
        return answer

    def test_no_evidence_skips_model_and_counts_zero_usage(self):
        no_call = Mock(side_effect=AssertionError)
        for sources in ([], source("周一闭馆。")):
            answer = self._ask("电话是多少？", sources, no_call)
            self.assertEqual(answer["context_usage"]["total_tokens"], 0)
            self.assertFalse(answer["context_usage"]["estimated"])
            self.assertIn("依据", answer["answer"])
        no_call.assert_not_called()

    def test_unsupported_stream_value_never_reaches_caller(self):
        def invoke(question, context, **kwargs):
            kwargs["on_token"]("费用500元。")
            return "费用500元。"

        result = self._ask("费用是多少？", source("办理费用50元。"), invoke)
        self.assertEqual(result["context_usage"]["evidence_gate"], "unsupported_value")
        self.assertNotIn("500", result["answer"])
