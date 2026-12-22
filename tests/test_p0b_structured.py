"""Boundary contracts for structured extraction and budgeted model calls."""
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from app.services import llm, token_budget


class StructuredResponseTests(unittest.TestCase):
    def setUp(self):
        self.model = SimpleNamespace(context_window=8192, max_tokens=2048)
        self.addCleanup(llm.clear_last_llm_error)

    def parse(self, content, key=None):
        self.model.invoke = Mock(return_value=AIMessage(content=content))
        result = llm.invoke_structured("提取原句", self.model, array_key=key)
        self.model.invoke.assert_called_once()
        return result

    def test_legacy_objects_and_opt_in_selectors(self):
        self.assertEqual(self.parse('{"1":[2],"2":[3]}', "quotes"), {"1": [2], "2": [3]})
        self.assertEqual(self.parse('{"concepts":[]}', "quotes"), {"concepts": []})
        self.assertEqual(self.parse('["甲"]\r\n["乙"]', "quotes"), {"quotes": ["甲", "乙"]})
        self.assertEqual(self.parse('[1,[2],"3"]', "ids"), {"ids": [1, [2], "3"]})
        self.assertEqual(self.parse('{"ids":1}', "ids"), {"ids": 1})
        self.assertEqual(self.parse('["P0",1]', "order"), {"order": ["P0", 1]})
        self.assertEqual(self.parse('{"order":"P0 P1"}', "order"), {"order": "P0 P1"})
        self.assertEqual(self.parse('{"quotes":[]}'), {"quotes": []})

    def test_selectors_reject_invalid_items_atomically(self):
        for key in ("quotes", "ids", "order"):
            for invalid in ('{"content":"正文"}', 'true', 'null', '""', '"  "', '1.25'):
                items = f'["1",{invalid}]'
                for data in (items, '{"' + key + '":' + items + '}'):
                    with self.subTest(data=data, key=key):
                        self.assertIsNone(self.parse(data, key))
        for value in ('["甲",1]', '[["甲"]]', '{"quotes":"甲"}'):
            self.assertIsNone(self.parse(value, "quotes"))

    def test_no_recovery_of_nested_or_multiple_json_roots(self):
        for text in (
            '[{"concepts":["内层"]}]', '[{"concepts":[]}', '{"list":[{"concepts":[]}',
            '[true] {"concepts":[]}', '{} {"concepts":[]}', '{"first":1} ["未完"',
            '"""{"concepts":[]}"""', '~~~{"concepts":[]}~~~',
            '```json\n{"concepts":[]}', '```json\n{"concepts":[]}\n```\n["未完"',
        ):
            with self.subTest(text=text):
                self.assertIsNone(self.parse(text))
                self.assertIsNone(llm._extract_json_object(text))

    def test_delimited_output_and_provider_text_blocks(self):
        expected = {"quotes": ["原句"]}
        for value in (
            '```JSON\r\n["原句"]\r\n```',
            '```\n{"quotes":["原句"]}\n```',
            '[说明] {"quotes":["原句"]}',
            [{"type": "reasoning", "text": '{"quotes":["干扰"]}'},
             {"type": "text", "text": '{"quo'}, 'tes":', {"type": "text", "text": '["原句"]}'}],
        ):
            with self.subTest(value=value):
                self.assertEqual(self.parse(value, "quotes"), expected)

    def test_admission_failure_is_not_a_model_call(self):
        self.model.invoke = Mock()
        with patch("app.services.generation_observability.record_model_call_started") as started:
            with self.assertRaises(token_budget.BudgetExceeded):
                llm.invoke_structured("空" * 50_000, self.model, retries=3)
            self.model.invoke.assert_not_called()
            started.assert_not_called()

    def test_partial_generation_is_rejected_and_qa_keeps_stop_metadata(self):
        partial = AIMessage(content='{"quotes":["原句"]}', response_metadata={"finish_reason": "length"})
        self.model.invoke = Mock(return_value=partial)
        self.model.ainvoke = AsyncMock(return_value=partial)
        with self.assertRaises(token_budget.OutputTruncated):
            llm.invoke_structured("提取", self.model, retries=3, array_key="quotes")
        self.model.invoke.assert_called_once()
        with self.assertRaises(token_budget.OutputTruncated):
            llm.invoke_safe(self.model, ["正文"], context="contract_graph")
        with self.assertRaises(token_budget.OutputTruncated):
            llm.invoke_cancellable(self.model, ["正文"], check_active=lambda: None, context="structured")
        self.assertIs(llm.invoke_safe(self.model, ["正文"], context="ask"), partial)
        self.assertIs(llm.invoke_cancellable(self.model, ["正文"], check_active=lambda: None, context="ask"), partial)

    def test_log_estimate_includes_every_message_frame_once(self):
        self.model.invoke = Mock(return_value=AIMessage(content="ok"))
        self.model.ainvoke = AsyncMock(return_value=AIMessage(content="ok"))
        messages = [SystemMessage(content="系统"), HumanMessage(content=[{"type": "text", "text": "提问"}])]
        expected = token_budget.model_budget(self.model).cost("系统", "提问")
        with patch.object(llm.logger, "info") as logged:
            llm.invoke_safe(self.model, messages, context="ask")
            llm.invoke_cancellable(self.model, messages, check_active=lambda: None, context="ask")
        self.assertEqual([call.args[-1] for call in logged.call_args_list], [expected, expected])
        self.assertEqual(llm.estimate_tokens("中文", "英文"), token_budget.estimate_text_tokens("中文", "英文"))
