"""Tests for Ask reasoning effort, <think> / native reasoning extraction, tool trace & context usage."""

import json
import os
import tempfile
import unittest
from unittest.mock import patch

import httpx
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage

from app.config import config
from app.services.anthropic_adapter import AnthropicCompatibleChat
from app.services.knowledge import (
    ThinkTagStreamParser,
    answer_question,
    split_think_blocks,
)
from app.services.llm import build_llm, infer_model_context_window


class ThinkParserTest(unittest.TestCase):
    def test_streaming_parser_handles_chunk_boundaries(self):
        parser = ThinkTagStreamParser()
        chunks = ["<thi", "nk>先分析问题", "，再比对证据</th", "ink>\n\n最终结论在这里。"]
        answers: list[str] = []
        reasons: list[str] = []
        for piece in chunks:
            a, r = parser.feed(piece)
            if a:
                answers.append(a)
            if r:
                reasons.append(r)
        a_tail, r_tail = parser.flush()
        if a_tail:
            answers.append(a_tail)
        if r_tail:
            reasons.append(r_tail)
        self.assertEqual("".join(reasons), "先分析问题，再比对证据")
        self.assertEqual("".join(answers).lstrip("\n"), "最终结论在这里。")

    def test_split_think_blocks_preserves_plain_answer(self):
        answer, reasoning = split_think_blocks("直接结论：没有思考标签。")
        self.assertEqual(answer, "直接结论：没有思考标签。")
        self.assertEqual(reasoning, "")


class ReasoningProviderConfigTest(unittest.TestCase):
    def test_infer_context_window_recognizes_common_families(self):
        self.assertEqual(infer_model_context_window("anthropic_compatible", "claude-sonnet-4"), 200_000)
        self.assertEqual(infer_model_context_window("deepseek", "deepseek-reasoner"), 64_000)
        self.assertEqual(infer_model_context_window("deepseek", "deepseek-chat"), 128_000)
        self.assertEqual(infer_model_context_window("openai_compatible", "gemini-2.5-pro"), 1_000_000)

    def test_anthropic_adapter_emits_thinking_and_usage(self):
        captured: list[dict] = []

        def respond(request: httpx.Request) -> httpx.Response:
            captured.append(json.loads(request.content))
            return httpx.Response(
                200,
                json={
                    "id": "msg_1",
                    "model": "claude-sonnet-4",
                    "stop_reason": "end_turn",
                    "content": [
                        {"type": "thinking", "thinking": "先定位关键公式再对比结论。"},
                        {"type": "text", "text": "核心结论如下。"},
                    ],
                    "usage": {"input_tokens": 120, "output_tokens": 45},
                },
            )

        llm = build_llm(
            "anthropic_compatible",
            "claude-sonnet-4",
            "secret-key",
            "https://anthropic.example.test/v1",
            reasoning_effort="high",
        )
        self.assertIsInstance(llm, AnthropicCompatibleChat)
        transport = httpx.MockTransport(respond)
        with patch("app.services.anthropic_adapter.httpx.Client", return_value=httpx.Client(transport=transport)):
            msg = llm.invoke([HumanMessage(content="测试")])
        self.assertEqual(msg.content, "核心结论如下。")
        self.assertEqual(msg.additional_kwargs.get("reasoning_content"), "先定位关键公式再对比结论。")
        self.assertEqual(msg.usage_metadata["total_tokens"], 165)
        self.assertEqual(captured[0]["thinking"], {"type": "enabled", "budget_tokens": 4096})
        self.assertEqual(captured[0]["temperature"], 1.0)

    def test_anthropic_stream_emits_thinking_delta_and_usage(self):
        sse = (
            'data: {"type":"message_start","message":{"usage":{"input_tokens":88}}}\n\n'
            'data: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"第一步推理"}}\n\n'
            'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"正式回答"}}\n\n'
            'data: {"type":"message_delta","usage":{"output_tokens":32}}\n\n'
            'data: [DONE]\n\n'
        )
        transport = httpx.MockTransport(
            lambda _req: httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})
        )
        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="secret-key",
            endpoint_url="https://anthropic.example.test/v1",
            reasoning_effort="medium",
        )
        with patch("app.services.anthropic_adapter.httpx.Client", return_value=httpx.Client(transport=transport)):
            chunks = list(llm.stream([HumanMessage(content="测试流式")]))
        self.assertTrue(any(c.additional_kwargs.get("reasoning_content") == "第一步推理" for c in chunks))
        self.assertTrue(any(c.content == "正式回答" for c in chunks))
        self.assertTrue(any((c.usage_metadata or {}).get("total_tokens") == 120 for c in chunks))


class _FakeStreamingLlm:
    def stream(self, _messages):
        yield AIMessageChunk(content="", additional_kwargs={"reasoning_content": "逐步核对原文依据。"})
        yield AIMessageChunk(content="这是最终回答。")
        yield AIMessageChunk(
            content="",
            usage_metadata={
                "input_tokens": 410,
                "output_tokens": 90,
                "total_tokens": 500,
                "output_token_details": {"reasoning": 35},
            },
        )


class _RejectingReasoningLlm:
    def stream(self, _messages):
        raise RuntimeError("HTTP 400: unknown parameter reasoning_effort")


class _FallbackPlainLlm:
    def stream(self, _messages):
        yield AIMessageChunk(content="<think>降级模型内置思考</think>降级成功回答。")

    def invoke(self, _messages):
        return AIMessage(content="<think>降级模型内置思考</think>降级成功回答。")


class AskTelemetryIntegrationTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.directory.name, "ask_telemetry.db")
        self.patch_db = patch.object(config, "DATABASE_PATH", self.db_path)
        self.patch_db.start()
        from app.memory.database import init_db

        init_db()

    def tearDown(self):
        self.patch_db.stop()
        self.directory.cleanup()

    def test_length_stop_is_visible_and_not_remembered_in_both_call_modes(self):
        class LimitedModel:
            def stream(self, _messages):
                yield AIMessageChunk(content="期限为")
                yield AIMessageChunk(content="", response_metadata={"finish_reason": "length"})
                yield AIMessageChunk(content="")

        response = AIMessage(content="期限为", response_metadata={"finish_reason": "length"})
        for streaming in (False, True):
            with patch("app.services.model_profiles.model_available", return_value=True), \
                 patch("app.services.knowledge.get_llm", return_value=LimitedModel()), \
                 patch("app.services.knowledge.invoke_safe", return_value=response), \
                 patch("app.services.knowledge._remember_ask_turn") as remember:
                result = answer_question(
                    "问期限", use_database=False, web_fallback=False,
                    on_token=(lambda _: None) if streaming else None,
                )
            self.assertTrue(result["answer"].startswith("期限为"))
            self.assertIn("输出上限", result["answer"])
            self.assertEqual(result["finish_reason"], "length")
            self.assertTrue(result["partial"])
            remember.assert_not_called()

    def test_answer_question_streams_reasoning_tool_trace_and_context_usage(self):
        events: list[dict] = []
        reason_chunks: list[str] = []
        token_chunks: list[str] = []
        context_snapshots: list[dict] = []
        from app.services.source_storage import persist_source
        from app.services.source_index import ensure_source_index

        doc = persist_source(source_type="text", title="初始化说明", source_name="模块",
                             content="模块初始化有两种方式。", parse_status="ready")
        version = doc["version"]["id"]
        self.assertEqual(ensure_source_index(version)["status"], "ready")

        with (
            patch("app.services.model_profiles.model_available", return_value=True),
            patch(
                "app.services.model_profiles.active_model_configuration",
                return_value=("deepseek", "deepseek-reasoner", "test-key", None),
            ),
            patch("app.services.knowledge.get_llm", return_value=_FakeStreamingLlm()),
        ):
            result = answer_question(
                "模块初始化有哪些方式？",
                source_version_ids=[version],
                use_database=True,
                web_fallback=False,
                reasoning_effort="high",
                on_event=events.append,
                on_token=token_chunks.append,
                on_reasoning=reason_chunks.append,
                on_context=context_snapshots.append,
            )

        self.assertTrue(result["has_sources"])
        self.assertEqual(result["answer"], "这是最终回答。")
        self.assertEqual(result["reasoning"], "逐步核对原文依据。")
        self.assertEqual(result["reasoning_effort"], "high")
        self.assertEqual("".join(reason_chunks), "逐步核对原文依据。")
        self.assertEqual("".join(token_chunks), "这是最终回答。")
        self.assertGreaterEqual(len(context_snapshots), 2)

        ctx = result["context_usage"]
        self.assertEqual(ctx["model"], "deepseek-reasoner")
        self.assertEqual(ctx["context_window"], 64_000)
        self.assertEqual(ctx["prompt_tokens"], 410)
        self.assertEqual(ctx["completion_tokens"], 90)
        self.assertEqual(ctx["reasoning_tokens"], 35)
        self.assertEqual(ctx["total_tokens"], 500)
        self.assertFalse(ctx["estimated"])

        tool_names = [e.get("tool_name") for e in events]
        self.assertIn("plan_retrieval", tool_names)
        self.assertIn("search_source_chunks", tool_names)
        self.assertIn("model_reasoning", tool_names)

    def test_answer_question_falls_back_when_endpoint_rejects_reasoning_param(self):
        def fake_get_llm(*, reasoning_effort=None, **_kwargs):
            if reasoning_effort:
                return _RejectingReasoningLlm()
            return _FallbackPlainLlm()

        with (
            patch("app.services.model_profiles.model_available", return_value=True),
            patch(
                "app.services.model_profiles.active_model_configuration",
                return_value=("openai_compatible", "custom-model", "test-key", "https://relay.example.test/v1"),
            ),
            patch("app.services.knowledge.get_llm", side_effect=fake_get_llm),
        ):
            result = answer_question(
                "测试回退",
                use_database=False,
                web_fallback=False,
                reasoning_effort="medium",
                on_token=lambda _delta: None,
            )

        self.assertEqual(result["answer"], "降级成功回答。")
        self.assertEqual(result["reasoning"], "降级模型内置思考")


if __name__ == "__main__":
    unittest.main()
