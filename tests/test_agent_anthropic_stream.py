"""In-memory HTTP stub tests for AnthropicCompatibleChat native async astream."""

from __future__ import annotations

import asyncio
import functools
import json
import operator
import unittest
from collections.abc import AsyncIterator, Iterable
from unittest.mock import patch

import httpx
from langchain_core.messages import (
    AIMessageChunk,
    HumanMessage,
    SystemMessage,
    ToolMessage,
)
from langchain_core.tools import tool

from app.services.anthropic_adapter import (
    ANTHROPIC_VERSION,
    AnthropicCompatibleChat,
    AnthropicCompatibleError,
)
from app.services.token_budget import OutputTruncated, is_truncated, reject_truncated, stop_reason


def _sse_event(payload: dict | str, *, event_name: str | None = None, crlf: bool = False) -> str:
    sep = "\r\n" if crlf else "\n"
    data = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)
    lines: list[str] = []
    if event_name is not None:
        lines.append(f"event: {event_name}")
    for part in data.splitlines() or [""]:
        lines.append(f"data: {part}")
    return sep.join(lines) + sep + sep


def _merge_chunks(chunks: list[AIMessageChunk]) -> AIMessageChunk:
    assert chunks, "expected at least one AIMessageChunk"
    return functools.reduce(operator.add, chunks)


_REAL_ASYNC_CLIENT = httpx.AsyncClient
_REAL_SYNC_CLIENT = httpx.Client


def _patch_async_client(transport: httpx.AsyncBaseTransport):
    def factory(*args, **kwargs):
        return _REAL_ASYNC_CLIENT(*args, transport=transport, **kwargs)

    return patch("app.services.anthropic_adapter.httpx.AsyncClient", side_effect=factory)


def _patch_sync_client(transport: httpx.BaseTransport):
    def factory(*args, **kwargs):
        return _REAL_SYNC_CLIENT(*args, transport=transport, **kwargs)

    return patch("app.services.anthropic_adapter.httpx.Client", side_effect=factory)


class _ChunkedAsyncByteStream(httpx.AsyncByteStream):
    """In-memory async byte stream that yields raw byte fragments and tracks close."""

    def __init__(
        self,
        parts: Iterable[bytes],
        *,
        error_after: BaseException | None = None,
    ) -> None:
        self._parts = list(parts)
        self._error_after = error_after
        self.closed = False

    async def __aiter__(self) -> AsyncIterator[bytes]:
        for part in self._parts:
            await asyncio.sleep(0)
            yield part
        if self._error_after is not None:
            raise self._error_after

    async def aclose(self) -> None:
        self.closed = True


class _BlockingAsyncByteStream(httpx.AsyncByteStream):
    """Yields initial chunks then blocks on an Event to verify prompt cancellation."""

    def __init__(
        self,
        initial_parts: Iterable[bytes],
        *,
        entered_wait: asyncio.Event,
        release_event: asyncio.Event,
        closed_event: asyncio.Event,
    ) -> None:
        self._initial_parts = list(initial_parts)
        self._entered_wait = entered_wait
        self._release_event = release_event
        self._closed_event = closed_event
        self.closed = False

    async def __aiter__(self) -> AsyncIterator[bytes]:
        for part in self._initial_parts:
            yield part
        self._entered_wait.set()
        await self._release_event.wait()

    async def aclose(self) -> None:
        self.closed = True
        self._closed_event.set()


@tool
def search_sources(query: str, limit: int = 5) -> str:
    """按关键词检索当前资料范围内的原文片段。"""
    return f"{query}:{limit}"


@tool
def list_scope_versions() -> str:
    """列出当前资料范围绑定的不可变版本。"""
    return "[]"


class AnthropicAsyncStreamRequestAndAuthTests(unittest.IsolatedAsyncioTestCase):
    async def test_request_body_headers_and_multiturn_merged_chunk_roundtrip(self) -> None:
        captured: list[tuple[dict[str, str], dict]] = []

        async def handler(request: httpx.Request) -> httpx.Response:
            captured.append((dict(request.headers), json.loads(request.content.decode("utf-8"))))
            if len(captured) == 1:
                sse = "".join([
                    _sse_event(
                        {
                            "type": "message_start",
                            "message": {
                                "id": "msg_turn_1",
                                "model": "claude-sonnet-4",
                                "usage": {"input_tokens": 120, "output_tokens": 1},
                            },
                        },
                        event_name="message_start",
                    ),
                    _sse_event(
                        {
                            "type": "content_block_start",
                            "index": 0,
                            "content_block": {"type": "text", "text": ""},
                        },
                        event_name="content_block_start",
                    ),
                    _sse_event(
                        {
                            "type": "content_block_delta",
                            "index": 0,
                            "delta": {"type": "text_delta", "text": "先查资料。"},
                        },
                        event_name="content_block_delta",
                    ),
                    _sse_event({"type": "content_block_stop", "index": 0}, event_name="content_block_stop"),
                    _sse_event(
                        {
                            "type": "content_block_start",
                            "index": 1,
                            "content_block": {
                                "type": "tool_use",
                                "id": "toolu_1",
                                "name": "search_sources",
                                "input": {},
                            },
                        },
                        event_name="content_block_start",
                    ),
                    _sse_event(
                        {
                            "type": "content_block_delta",
                            "index": 1,
                            "delta": {"type": "input_json_delta", "partial_json": '{"query":"截止日期","limit":3}'},
                        },
                        event_name="content_block_delta",
                    ),
                    _sse_event({"type": "content_block_stop", "index": 1}, event_name="content_block_stop"),
                    _sse_event(
                        {
                            "type": "message_delta",
                            "delta": {"stop_reason": "tool_use"},
                            "usage": {"output_tokens": 35},
                        },
                        event_name="message_delta",
                    ),
                    _sse_event({"type": "message_stop"}, event_name="message_stop"),
                ])
            else:
                sse = "".join([
                    _sse_event(
                        {
                            "type": "message_start",
                            "message": {
                                "id": "msg_turn_2",
                                "model": "claude-sonnet-4",
                                "usage": {"input_tokens": 210, "output_tokens": 1},
                            },
                        },
                        event_name="message_start",
                    ),
                    _sse_event(
                        {
                            "type": "content_block_start",
                            "index": 0,
                            "content_block": {"type": "text", "text": ""},
                        },
                        event_name="content_block_start",
                    ),
                    _sse_event(
                        {
                            "type": "content_block_delta",
                            "index": 0,
                            "delta": {"type": "text_delta", "text": "已核对：2040-02-29。"},
                        },
                        event_name="content_block_delta",
                    ),
                    _sse_event({"type": "content_block_stop", "index": 0}, event_name="content_block_stop"),
                    _sse_event(
                        {
                            "type": "message_delta",
                            "delta": {"stop_reason": "end_turn"},
                            "usage": {"output_tokens": 18},
                        },
                        event_name="message_delta",
                    ),
                    _sse_event({"type": "message_stop"}, event_name="message_stop"),
                ])
            return httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="sk-test-secret",
            endpoint_url="https://relay.example.test/v1",
            temperature=0.3,
            max_tokens=2048,
            reasoning_effort="medium",
        ).bind_tools([search_sources, list_scope_versions])

        transport = httpx.MockTransport(handler)
        with _patch_async_client(transport):
            turn1_chunks = [
                c
                async for c in llm.astream(
                    [SystemMessage(content="仅基于证据作答"), HumanMessage(content="截止日期是什么？")]
                )
            ]
            merged_turn1 = _merge_chunks(turn1_chunks)

            turn2_chunks = [
                c
                async for c in llm.astream(
                    [
                        SystemMessage(content="仅基于证据作答"),
                        HumanMessage(content="截止日期是什么？"),
                        merged_turn1,
                        ToolMessage(content="原文：2040-02-29", tool_call_id="toolu_1"),
                    ]
                )
            ]
            merged_turn2 = _merge_chunks(turn2_chunks)

        # Verify request 1 headers & body compatibility
        headers1, body1 = captured[0]
        self.assertEqual(headers1.get("x-api-key"), "sk-test-secret")
        self.assertNotIn("authorization", {k.lower() for k in headers1})
        self.assertEqual(headers1.get("anthropic-version"), ANTHROPIC_VERSION)
        self.assertTrue(body1["stream"])
        self.assertEqual(body1["model"], "claude-sonnet-4")
        self.assertEqual(body1["system"], "仅基于证据作答")
        self.assertEqual(body1["thinking"], {"type": "enabled", "budget_tokens": 2048})
        self.assertEqual(body1["temperature"], 1.0)
        self.assertEqual(body1["max_tokens"], 4096)
        self.assertEqual([t["name"] for t in body1["tools"]], ["search_sources", "list_scope_versions"])

        # Verify merged AIMessageChunk from turn 1 serializes as assistant + tool_use on turn 2
        _, body2 = captured[1]
        self.assertEqual(body2["messages"][0]["role"], "user")
        self.assertEqual(body2["messages"][1]["role"], "assistant")
        self.assertEqual(
            body2["messages"][1]["content"],
            [
                {"type": "text", "text": "先查资料。"},
                {
                    "type": "tool_use",
                    "id": "toolu_1",
                    "name": "search_sources",
                    "input": {"query": "截止日期", "limit": 3},
                },
            ],
        )
        self.assertEqual(body2["messages"][2]["role"], "user")
        self.assertEqual(
            body2["messages"][2]["content"],
            [{"type": "tool_result", "tool_use_id": "toolu_1", "content": "原文：2040-02-29"}],
        )
        self.assertEqual(merged_turn2.content, "已核对：2040-02-29。")
        self.assertEqual(merged_turn2.response_metadata["stop_reason"], "end_turn")

    async def test_401_falls_back_to_bearer_on_non_official_endpoint(self) -> None:
        seen_auth: list[tuple[str | None, str | None]] = []

        async def handler(request: httpx.Request) -> httpx.Response:
            seen_auth.append((request.headers.get("x-api-key"), request.headers.get("authorization")))
            if len(seen_auth) == 1:
                return httpx.Response(401, json={"error": {"message": "need bearer token"}})
            sse = "".join([
                _sse_event({"type": "message_start", "message": {"id": "msg_b", "usage": {"input_tokens": 12}}}),
                _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}),
                _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "ok"}}),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 3}}),
                _sse_event({"type": "message_stop"}),
            ])
            return httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="relay-token-123",
            endpoint_url="https://relay.example.test/v1",
        )
        with _patch_async_client(httpx.MockTransport(handler)):
            chunks = [c async for c in llm.astream([HumanMessage(content="ping")])]

        self.assertEqual(
            seen_auth,
            [
                ("relay-token-123", None),
                (None, "Bearer relay-token-123"),
            ],
        )
        merged = _merge_chunks(chunks)
        self.assertEqual(merged.content, "ok")
        self.assertEqual(merged.usage_metadata, {"input_tokens": 12, "output_tokens": 3, "total_tokens": 15})

    async def test_401_does_not_retry_bearer_on_official_anthropic_host(self) -> None:
        calls = 0

        async def handler(request: httpx.Request) -> httpx.Response:
            nonlocal calls
            calls += 1
            return httpx.Response(401, json={"error": {"message": "invalid x-api-key sk-ant-secret"}})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="sk-ant-secret",
            endpoint_url="https://api.anthropic.com/v1",
        )
        with _patch_async_client(httpx.MockTransport(handler)):
            with self.assertRaises(AnthropicCompatibleError) as ctx:
                async for _ in llm.astream([HumanMessage(content="ping")]):
                    pass

        self.assertEqual(calls, 1)
        self.assertEqual(ctx.exception.status_code, 401)
        self.assertNotIn("sk-ant-secret", str(ctx.exception))

    async def test_401_after_bearer_retry_and_other_http_errors_fail_cleanly(self) -> None:
        for status, expected_calls in ((401, 2), (403, 1), (429, 1), (500, 1), (204, 1)):
            with self.subTest(status=status):
                calls = 0

                async def handler(_request: httpx.Request, code: int = status) -> httpx.Response:
                    nonlocal calls
                    calls += 1
                    if code == 204:
                        return httpx.Response(204)
                    return httpx.Response(code, json={"error": {"message": f"err-{code}-secret-xyz"}})

                llm = AnthropicCompatibleChat(
                    model="claude-sonnet-4",
                    api_key="secret-xyz",
                    endpoint_url="https://relay.example.test/v1",
                )
                with _patch_async_client(httpx.MockTransport(handler)):
                    with self.assertRaises(AnthropicCompatibleError) as ctx:
                        async for _ in llm.astream([HumanMessage(content="ping")]):
                            pass

                self.assertEqual(calls, expected_calls)
                self.assertEqual(ctx.exception.status_code, status)
                self.assertNotIn("secret-xyz", str(ctx.exception))


class AnthropicAsyncStreamParsingAndMergeTests(unittest.IsolatedAsyncioTestCase):
    async def test_streams_public_reasoning_text_and_multiple_tool_deltas_accurately(self) -> None:
        raw_sse = "".join([
            ": keep-alive comment\n\n",
            _sse_event(
                {
                    "type": "message_start",
                    "message": {
                        "id": "msg_full_01",
                        "model": "claude-sonnet-4",
                        "usage": {
                            "input_tokens": 100,
                            "cache_creation_input_tokens": 20,
                            "cache_read_input_tokens": 30,
                            "output_tokens": 1,
                        },
                    },
                },
                event_name="message_start",
            ),
            _sse_event({"type": "ping"}, event_name="ping"),
            # Block 0: public thinking + cryptographic signature (signature must NOT leak)
            _sse_event(
                {
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "thinking", "thinking": "阶段零："},
                },
                event_name="content_block_start",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "thinking_delta", "thinking": "先查版本，"},
                },
                event_name="content_block_delta",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "thinking_delta", "thinking": "再检原文。"},
                },
                event_name="content_block_delta",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "signature_delta", "signature": "INTERNAL_SIGNATURE_DO_NOT_EXPOSE"},
                },
                event_name="content_block_delta",
            ),
            _sse_event({"type": "content_block_stop", "index": 0}, event_name="content_block_stop"),
            # Block 1: redacted_thinking (opaque ciphertext must NOT leak)
            _sse_event(
                {
                    "type": "content_block_start",
                    "index": 1,
                    "content_block": {"type": "redacted_thinking", "data": "OPAQUE_REDACTED_PAYLOAD"},
                },
                event_name="content_block_start",
            ),
            _sse_event({"type": "content_block_stop", "index": 1}, event_name="content_block_stop"),
            # Block 2: public text with Chinese + emoji
            _sse_event(
                {
                    "type": "content_block_start",
                    "index": 2,
                    "content_block": {"type": "text", "text": ""},
                },
                event_name="content_block_start",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 2,
                    "delta": {"type": "text_delta", "text": "我将调用两个工具："},
                },
                event_name="content_block_delta",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 2,
                    "delta": {"type": "text_delta", "text": "检索与版本列表。"},
                },
                event_name="content_block_delta",
            ),
            _sse_event({"type": "content_block_stop", "index": 2}, event_name="content_block_stop"),
            # Block 3: tool_use with fragmented JSON (including empty initial partial_json)
            _sse_event(
                {
                    "type": "content_block_start",
                    "index": 3,
                    "content_block": {
                        "type": "tool_use",
                        "id": "toolu_search",
                        "name": "search_sources",
                        "input": {},
                    },
                },
                event_name="content_block_start",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 3,
                    "delta": {"type": "input_json_delta", "partial_json": ""},
                },
                event_name="content_block_delta",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 3,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query": "条件'},
                },
                event_name="content_block_delta",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 3,
                    "delta": {"type": "input_json_delta", "partial_json": '与限制", "filters": {"strict": tr'},
                },
                event_name="content_block_delta",
            ),
            _sse_event(
                {
                    "type": "content_block_delta",
                    "index": 3,
                    "delta": {"type": "input_json_delta", "partial_json": 'ue, "tags": ["A", "中文🔍"]}}'},
                },
                event_name="content_block_delta",
            ),
            _sse_event({"type": "content_block_stop", "index": 3}, event_name="content_block_stop"),
            # Block 4: zero-arg tool_use (no input_json_delta)
            _sse_event(
                {
                    "type": "content_block_start",
                    "index": 4,
                    "content_block": {
                        "type": "tool_use",
                        "id": "toolu_versions",
                        "name": "list_scope_versions",
                        "input": {},
                    },
                },
                event_name="content_block_start",
            ),
            _sse_event({"type": "content_block_stop", "index": 4}, event_name="content_block_stop"),
            # Cumulative usage with relay zero-placeholder for input_tokens (must NOT erase 100)
            _sse_event(
                {
                    "type": "message_delta",
                    "delta": {"stop_reason": "tool_use"},
                    "usage": {"input_tokens": 0, "output_tokens": 77},
                },
                event_name="message_delta",
            ),
            _sse_event({"type": "message_stop"}, event_name="message_stop"),
        ])

        # Slice raw UTF-8 bytes into tiny 7-byte packets to exercise multi-byte & line boundary decoding
        raw_bytes = raw_sse.encode("utf-8")
        packets = [raw_bytes[i : i + 7] for i in range(0, len(raw_bytes), 7)]
        stream = _ChunkedAsyncByteStream(packets)

        async def handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, stream=stream, headers={"content-type": "text/event-stream"})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        chunks: list[AIMessageChunk] = []
        with _patch_async_client(httpx.MockTransport(handler)):
            async for chunk in llm.astream([HumanMessage(content="测试")]):
                chunks.append(chunk)

        self.assertTrue(stream.closed)
        # Incremental delivery: thinking, text, tool start, tool deltas, final metadata chunk
        self.assertGreaterEqual(len(chunks), 8)
        self.assertEqual(chunks[-1].chunk_position, "last")

        merged = _merge_chunks(chunks)
        self.assertEqual(merged.id, "msg_full_01")
        self.assertEqual(merged.content, "我将调用两个工具：检索与版本列表。")
        self.assertEqual(merged.additional_kwargs, {"reasoning_content": "阶段零：先查版本，再检原文。"})
        self.assertNotIn("INTERNAL_SIGNATURE_DO_NOT_EXPOSE", repr(merged))
        self.assertNotIn("OPAQUE_REDACTED_PAYLOAD", repr(merged))
        self.assertEqual(
            merged.tool_calls,
            [
                {
                    "name": "search_sources",
                    "args": {"query": "条件与限制", "filters": {"strict": True, "tags": ["A", "中文🔍"]}},
                    "id": "toolu_search",
                    "type": "tool_call",
                },
                {
                    "name": "list_scope_versions",
                    "args": {},
                    "id": "toolu_versions",
                    "type": "tool_call",
                },
            ],
        )
        self.assertEqual(merged.tool_call_chunks[1]["args"], "{}")
        self.assertEqual(merged.invalid_tool_calls, [])
        self.assertEqual(
            merged.usage_metadata,
            {
                "input_tokens": 150,
                "output_tokens": 77,
                "total_tokens": 227,
                "input_token_details": {"cache_creation": 20, "cache_read": 30},
            },
        )
        self.assertEqual(merged.response_metadata["provider"], "anthropic_compatible")
        self.assertEqual(merged.response_metadata["model"], "claude-sonnet-4")
        self.assertEqual(merged.response_metadata["id"], "msg_full_01")
        self.assertEqual(merged.response_metadata["stop_reason"], "tool_use")
        self.assertEqual(
            merged.response_metadata["usage"],
            {
                "input_tokens": 100,
                "cache_creation_input_tokens": 20,
                "cache_read_input_tokens": 30,
                "output_tokens": 77,
            },
        )

    async def test_relay_prefilled_tool_input_multiline_sse_and_partial_usage(self) -> None:
        pretty_tool_start = json.dumps(
            {
                "type": "content_block_start",
                "index": 0,
                "content_block": {
                    "type": "tool_use",
                    "id": "toolu_pre",
                    "name": "search_sources",
                    "input": {"query": "预填充参数", "limit": 2},
                },
            },
            ensure_ascii=False,
            indent=2,
        )
        sse = "".join([
            _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 40}}}, crlf=True),
            _sse_event(pretty_tool_start, crlf=True),
            _sse_event({"type": "content_block_stop", "index": 0}, crlf=True),
            # Partial usage (no output_tokens) + invalid bool must not fabricate a zero
            _sse_event({"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": True}}, crlf=True),
            _sse_event({"type": "message_stop"}, crlf=True),
            "data: [DONE]\r\n\r\n",
        ])

        async def handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        with _patch_async_client(httpx.MockTransport(handler)):
            chunks = [c async for c in llm.astream([HumanMessage(content="测试")])]

        merged = _merge_chunks(chunks)
        self.assertEqual(
            merged.tool_calls,
            [
                {
                    "name": "search_sources",
                    "args": {"query": "预填充参数", "limit": 2},
                    "id": "toolu_pre",
                    "type": "tool_call",
                }
            ],
        )
        self.assertIsNone(merged.usage_metadata)
        self.assertEqual(merged.response_metadata["usage"], {"input_tokens": 40})

    async def test_explicit_zero_output_tokens_and_no_blank_line_relay_sse(self) -> None:
        sse = (
            'data: {"type":"message_start","message":{"id":"m0","usage":{"input_tokens":15,"output_tokens":0}}}\n'
            'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":0}}\n'
            'data: [DONE]\n'
        )

        async def handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, text=sse)

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        with _patch_async_client(httpx.MockTransport(handler)):
            chunks = [c async for c in llm.astream([HumanMessage(content="空输出")])]

        merged = _merge_chunks(chunks)
        self.assertEqual(merged.content, "")
        self.assertEqual(merged.usage_metadata, {"input_tokens": 15, "output_tokens": 0, "total_tokens": 15})
        self.assertEqual(merged.response_metadata["stop_reason"], "end_turn")


class AnthropicAsyncStreamCancellationTests(unittest.IsolatedAsyncioTestCase):
    async def test_cancel_while_awaiting_headers_propagates_cancelled_error(self) -> None:
        entered = asyncio.Event()
        never_finish = asyncio.Event()

        async def handler(_request: httpx.Request) -> httpx.Response:
            entered.set()
            await never_finish.wait()
            return httpx.Response(200, text="")

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )

        async def consume() -> None:
            with _patch_async_client(httpx.MockTransport(handler)):
                async for _ in llm.astream([HumanMessage(content="慢首包")]):
                    pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(entered.wait(), timeout=2.0)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await asyncio.wait_for(task, timeout=2.0)

    async def test_cancel_mid_stream_propagates_and_closes_underlying_stream(self) -> None:
        entered_wait = asyncio.Event()
        release_event = asyncio.Event()
        closed_event = asyncio.Event()
        first_chunk_seen = asyncio.Event()

        initial = (
            _sse_event({"type": "message_start", "message": {"id": "m_cancel", "usage": {"input_tokens": 10}}})
            + _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}})
            + _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "部分"}})
        ).encode("utf-8")
        stream = _BlockingAsyncByteStream(
            [initial],
            entered_wait=entered_wait,
            release_event=release_event,
            closed_event=closed_event,
        )

        async def handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, stream=stream, headers={"content-type": "text/event-stream"})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        received: list[AIMessageChunk] = []

        async def consume() -> None:
            with _patch_async_client(httpx.MockTransport(handler)):
                async for chunk in llm.astream([HumanMessage(content="中途改意")]):
                    received.append(chunk)
                    first_chunk_seen.set()

        task = asyncio.create_task(consume())
        await asyncio.wait_for(first_chunk_seen.wait(), timeout=2.0)
        await asyncio.wait_for(entered_wait.wait(), timeout=2.0)
        task.cancel()

        with self.assertRaises(asyncio.CancelledError):
            await asyncio.wait_for(task, timeout=2.0)

        await asyncio.wait_for(closed_event.wait(), timeout=2.0)
        self.assertTrue(stream.closed)
        self.assertEqual([c.content for c in received], ["部分"])
        self.assertFalse(any(c.chunk_position == "last" for c in received))

    async def test_explicit_aclose_on_async_generator_closes_stream_cleanly(self) -> None:
        entered_wait = asyncio.Event()
        release_event = asyncio.Event()
        closed_event = asyncio.Event()

        initial = (
            _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 5}}})
            + _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}})
            + _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "首块"}})
        ).encode("utf-8")
        stream = _BlockingAsyncByteStream(
            [initial],
            entered_wait=entered_wait,
            release_event=release_event,
            closed_event=closed_event,
        )

        async def handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, stream=stream, headers={"content-type": "text/event-stream"})

        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        with _patch_async_client(httpx.MockTransport(handler)):
            agen = llm.astream([HumanMessage(content="早停")])
            first = await asyncio.wait_for(agen.__anext__(), timeout=2.0)
            self.assertEqual(first.content, "首块")
            await asyncio.wait_for(agen.aclose(), timeout=2.0)

        self.assertTrue(stream.closed)


class AnthropicAsyncStreamErrorAndTruncationTests(unittest.IsolatedAsyncioTestCase):
    async def _collect_expecting_error(
        self,
        response_factory,
    ) -> tuple[list[AIMessageChunk], AnthropicCompatibleError]:
        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="secret-token",
            endpoint_url="https://relay.example.test/v1",
        )
        received: list[AIMessageChunk] = []
        with _patch_async_client(httpx.MockTransport(response_factory)):
            with self.assertRaises(AnthropicCompatibleError) as ctx:
                async for chunk in llm.astream([HumanMessage(content="故障场景")]):
                    received.append(chunk)
        self.assertFalse(any(c.chunk_position == "last" for c in received))
        return received, ctx.exception

    async def test_sse_error_event_mid_stream_raises(self) -> None:
        sse = "".join([
            _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 20}}}),
            _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}),
            _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "半句"}}),
            _sse_event(
                {"type": "error", "error": {"type": "overloaded_error", "message": "upstream overloaded"}},
                event_name="error",
            ),
        ])
        received, exc = await self._collect_expecting_error(
            lambda _req: httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})
        )
        self.assertEqual([c.content for c in received], ["半句"])
        self.assertIn("upstream overloaded", str(exc))

    async def test_mid_stream_transport_error_raises(self) -> None:
        prefix = (
            _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 20}}})
            + _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}})
            + _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "片段"}})
        ).encode("utf-8")

        async def handler(request: httpx.Request) -> httpx.Response:
            stream = _ChunkedAsyncByteStream(
                [prefix],
                error_after=httpx.RemoteProtocolError("peer closed connection without sending complete message body", request=request),
            )
            return httpx.Response(200, stream=stream, headers={"content-type": "text/event-stream"})

        received, exc = await self._collect_expecting_error(handler)
        self.assertEqual([c.content for c in received], ["片段"])
        self.assertIn("连接失败", str(exc))

    async def test_premature_eof_and_unclosed_blocks_are_rejected(self) -> None:
        cases = {
            "eof_mid_text": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}),
                _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "未结束"}}),
            ]),
            "eof_after_message_delta_without_stop": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}),
                _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "缺尾"}}),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 5}}),
            ]),
            "unclosed_tool_block_before_message_stop": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_1", "name": "search_sources", "input": {}},
                }),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query":"x"}'},
                }),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 5}}),
                _sse_event({"type": "message_stop"}),
            ]),
            "truncated_sse_json_line": (
                'data: {"type":"message_start","message":{"usage":{"input_tokens":10}}}\n\n'
                'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"截断'
            ),
            "empty_200_body": "",
            "done_only_body": "data: [DONE]\n\n",
            "ping_only_body": _sse_event({"type": "ping"}),
            "raw_json_error_on_200": '{"type":"error","error":{"message":"proxy rejected stream"}}',
            "raw_html_error_on_200": "<html><body>502 Bad Gateway</body></html>",
        }
        for name, body in cases.items():
            with self.subTest(case=name):
                await self._collect_expecting_error(
                    lambda _req, payload=body: httpx.Response(200, text=payload, headers={"content-type": "text/event-stream"})
                )

    async def test_truncated_or_malformed_tool_json_never_becomes_valid_tool_call(self) -> None:
        cases = {
            "truncated_tool_json": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_cut", "name": "search_sources", "input": {}},
                }),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query": "半截'},
                }),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 12}}),
                _sse_event({"type": "message_stop"}),
            ]),
            "non_object_tool_json": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_arr", "name": "search_sources", "input": {}},
                }),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "input_json_delta", "partial_json": '["not","an","object"]'},
                }),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 12}}),
                _sse_event({"type": "message_stop"}),
            ]),
            "tool_use_with_max_tokens_stop_reason": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_max", "name": "search_sources", "input": {}},
                }),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "max_tokens"}, "usage": {"output_tokens": 4096}}),
                _sse_event({"type": "message_stop"}),
            ]),
            "tool_use_without_stop_reason": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_nostop", "name": "search_sources", "input": {}},
                }),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query":"x"}'},
                }),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_stop"}),
            ]),
            "tool_use_with_non_tool_stop_reason": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_endturn", "name": "search_sources", "input": {}},
                }),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query":"x"}'},
                }),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 8}}),
                _sse_event({"type": "message_stop"}),
            ]),
            "tool_use_eof_after_message_delta_without_stop": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_eof", "name": "search_sources", "input": {}},
                }),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 0,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query":"x"}'},
                }),
                _sse_event({"type": "content_block_stop", "index": 0}),
                _sse_event({"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 8}}),
            ]),
            "orphan_input_json_delta": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_delta",
                    "index": 9,
                    "delta": {"type": "input_json_delta", "partial_json": '{"query":"orphan"}'},
                }),
                _sse_event({"type": "message_stop"}),
            ]),
            "tool_use_missing_name": "".join([
                _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 10}}}),
                _sse_event({
                    "type": "content_block_start",
                    "index": 0,
                    "content_block": {"type": "tool_use", "id": "toolu_noname", "name": "", "input": {}},
                }),
                _sse_event({"type": "message_stop"}),
            ]),
        }
        for name, body in cases.items():
            with self.subTest(case=name):
                await self._collect_expecting_error(
                    lambda _req, payload=body: httpx.Response(200, text=payload, headers={"content-type": "text/event-stream"})
                )

    async def test_text_max_tokens_preserves_stop_reason_and_triggers_reject_truncated(self) -> None:
        sse = "".join([
            _sse_event({"type": "message_start", "message": {"id": "msg_trunc", "model": "claude-sonnet-4", "usage": {"input_tokens": 50}}}),
            _sse_event({"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}),
            _sse_event({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "截止日期为"}}),
            _sse_event({"type": "content_block_stop", "index": 0}),
            _sse_event({"type": "message_delta", "delta": {"stop_reason": "max_tokens"}, "usage": {"output_tokens": 64}}),
            _sse_event({"type": "message_stop"}),
        ])
        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        with _patch_async_client(httpx.MockTransport(lambda _req: httpx.Response(200, text=sse))):
            chunks = [c async for c in llm.astream([HumanMessage(content="问期限")])]

        merged = _merge_chunks(chunks)
        self.assertEqual(merged.content, "截止日期为")
        self.assertEqual(stop_reason(merged), "max_tokens")
        self.assertTrue(is_truncated(stop_reason(merged)))
        self.assertEqual(merged.usage_metadata, {"input_tokens": 50, "output_tokens": 64, "total_tokens": 114})
        with self.assertRaises(OutputTruncated):
            reject_truncated(merged)

    def test_sync_stream_shares_tool_delta_and_truncation_guards(self) -> None:
        sse_ok = "".join([
            _sse_event({"type": "message_start", "message": {"id": "msg_sync", "usage": {"input_tokens": 30}}}),
            _sse_event({
                "type": "content_block_start",
                "index": 0,
                "content_block": {"type": "tool_use", "id": "toolu_s", "name": "search_sources", "input": {}},
            }),
            _sse_event({
                "type": "content_block_delta",
                "index": 0,
                "delta": {"type": "input_json_delta", "partial_json": '{"query":"同步测试"}'},
            }),
            _sse_event({"type": "content_block_stop", "index": 0}),
            _sse_event({"type": "message_delta", "delta": {"stop_reason": "tool_use"}, "usage": {"output_tokens": 14}}),
            _sse_event({"type": "message_stop"}),
        ])
        llm = AnthropicCompatibleChat(
            model="claude-sonnet-4",
            api_key="test-key",
            endpoint_url="https://relay.example.test/v1",
        )
        with _patch_sync_client(httpx.MockTransport(lambda _req: httpx.Response(200, text=sse_ok))):
            merged = _merge_chunks(list(llm.stream([HumanMessage(content="测试")])))
        self.assertEqual(
            merged.tool_calls,
            [{"name": "search_sources", "args": {"query": "同步测试"}, "id": "toolu_s", "type": "tool_call"}],
        )
        self.assertEqual(merged.usage_metadata, {"input_tokens": 30, "output_tokens": 14, "total_tokens": 44})

        sse_legacy_deltas_only = (
            "event: content_block_delta\n"
            'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"你"}}\n'
            'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"好"}}\n'
            "data: [DONE]\n"
        )
        with _patch_sync_client(httpx.MockTransport(lambda _req: httpx.Response(200, text=sse_legacy_deltas_only))):
            self.assertEqual([c.content for c in llm.stream([HumanMessage(content="兼容")])], ["你", "好"])

        sse_legacy_stop_only = 'data: {"type":"message_delta","delta":{"stop_reason":"max_tokens"}}\n\n'
        with _patch_sync_client(httpx.MockTransport(lambda _req: httpx.Response(200, text=sse_legacy_stop_only))):
            legacy_chunks = list(llm.stream([HumanMessage(content="超限")]))
        self.assertTrue(legacy_chunks)
        with self.assertRaises(OutputTruncated):
            reject_truncated(legacy_chunks[-1])

        sse_tool_without_stop = "".join([
            _sse_event({"type": "message_start", "message": {"usage": {"input_tokens": 30}}}),
            _sse_event({
                "type": "content_block_start",
                "index": 0,
                "content_block": {"type": "tool_use", "id": "toolu_cut", "name": "search_sources", "input": {}},
            }),
            _sse_event({
                "type": "content_block_delta",
                "index": 0,
                "delta": {"type": "input_json_delta", "partial_json": '{"query":"未闭合"}'},
            }),
            _sse_event({"type": "content_block_stop", "index": 0}),
        ])
        with _patch_sync_client(httpx.MockTransport(lambda _req: httpx.Response(200, text=sse_tool_without_stop))):
            with self.assertRaises(AnthropicCompatibleError):
                list(llm.stream([HumanMessage(content="截断")]))


if __name__ == "__main__":
    unittest.main()
