"""Lightweight Anthropic Messages API compatible chat adapter (httpx + langchain-core).

Supports official Anthropic API, OpenCode Go/Zen Anthropic-routed models, and
Anthropic-compatible relays (NewAPI/OneAPI/DeepSeek/MiniMax) with invoke,
ainvoke, SSE streaming, and tool calling — with zero extra package dependencies.
"""

from __future__ import annotations

import json
import re
from collections.abc import AsyncIterator, Iterator
from dataclasses import dataclass, field
from typing import Any

import httpx
from langchain_core.messages import (
    AIMessage,
    AIMessageChunk,
    BaseMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage,
)

from app.config import config


DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com/v1"
ANTHROPIC_VERSION = "2023-06-01"
_TRUNCATED_STOP_REASONS = frozenset({
    "length",
    "max_tokens",
    "max_output_tokens",
    "model_context_window_exceeded",
    "max_completion_tokens",
    "incomplete",
})


class AnthropicCompatibleError(RuntimeError):
    """Raised when an Anthropic-compatible endpoint returns an error or invalid payload."""

    def __init__(self, message: str, *, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


def resolve_anthropic_messages_url(endpoint_url: str | None) -> str:
    """Normalize a user-supplied Base URL into a concrete Anthropic /messages URL."""
    base = (endpoint_url or "").strip().rstrip("/")
    if not base:
        return f"{DEFAULT_ANTHROPIC_BASE_URL}/messages"
    if base.endswith("/messages"):
        return base
    if base.endswith("/chat/completions"):
        base = base[: -len("/chat/completions")].rstrip("/")
    if re.search(r"/v\d+(?:beta\d*)?$", base, re.IGNORECASE):
        return f"{base}/messages"
    return f"{base}/v1/messages"


def _message_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and isinstance(item.get("text"), str):
                parts.append(item["text"])
        return "".join(parts)
    return str(content or "")


def _convert_messages(messages: list[BaseMessage]) -> tuple[str | None, list[dict[str, Any]]]:
    system_parts: list[str] = []
    out: list[dict[str, Any]] = []

    def push(role: str, blocks: list[dict[str, Any]]) -> None:
        if not blocks:
            return
        if out and out[-1]["role"] == role:
            prev = out[-1]["content"]
            if isinstance(prev, list):
                prev.extend(blocks)
            else:
                out[-1]["content"] = [{"type": "text", "text": str(prev)}, *blocks]
        else:
            out.append({"role": role, "content": blocks})

    for msg in messages:
        mtype = getattr(msg, "type", "")
        if mtype == "system" or isinstance(msg, SystemMessage):
            txt = _message_text(msg.content).strip()
            if txt:
                system_parts.append(txt)
            continue
        if mtype == "human" or isinstance(msg, HumanMessage):
            txt = _message_text(msg.content)
            push("user", [{"type": "text", "text": txt or " "}])
            continue
        if mtype == "ai" or isinstance(msg, AIMessage):
            blocks: list[dict[str, Any]] = []
            txt = _message_text(msg.content)
            if txt:
                blocks.append({"type": "text", "text": txt})
            tool_calls = getattr(msg, "tool_calls", None) or []
            for tc in tool_calls:
                if not isinstance(tc, dict):
                    continue
                blocks.append({
                    "type": "tool_use",
                    "id": str(tc.get("id") or "tool_call"),
                    "name": str(tc.get("name") or ""),
                    "input": tc.get("args") if isinstance(tc.get("args"), dict) else {},
                })
            if blocks:
                push("assistant", blocks)
            continue
        if mtype == "tool" or isinstance(msg, ToolMessage):
            tool_call_id = str(getattr(msg, "tool_call_id", "") or "tool_call")
            push(
                "user",
                [{
                    "type": "tool_result",
                    "tool_use_id": tool_call_id,
                    "content": _message_text(msg.content),
                }],
            )
            continue
        txt = _message_text(getattr(msg, "content", msg))
        if txt:
            push("user", [{"type": "text", "text": txt}])

    if not out:
        out.append({"role": "user", "content": [{"type": "text", "text": "Hello"}]})
    return ("\n\n".join(system_parts) if system_parts else None), out


def _convert_tools(tools: list[Any]) -> list[dict[str, Any]]:
    from langchain_core.utils.function_calling import convert_to_openai_tool

    converted: list[dict[str, Any]] = []
    for tool in tools:
        if (
            isinstance(tool, dict)
            and isinstance(tool.get("name"), str)
            and tool["name"].strip()
            and isinstance(tool.get("input_schema"), dict)
            and "function" not in tool
        ):
            converted.append({
                "name": tool["name"],
                "description": str(tool.get("description") or ""),
                "input_schema": tool["input_schema"],
            })
            continue
        try:
            schema = convert_to_openai_tool(tool)
            fn = schema.get("function") if isinstance(schema, dict) else None
            if not isinstance(fn, dict) or not fn.get("name"):
                continue
            converted.append({
                "name": fn["name"],
                "description": fn.get("description") or "",
                "input_schema": fn.get("parameters") or {"type": "object", "properties": {}},
            })
        except Exception:
            continue
    return converted


def _non_negative_int(value: Any) -> int | None:
    return value if type(value) is int and value >= 0 else None


def _is_truncated_stop_reason(reason: str | None) -> bool:
    return isinstance(reason, str) and reason.strip().lower() in _TRUNCATED_STOP_REASONS


def _sanitize_secret(text: str, secret: str) -> str:
    if secret and secret in text:
        return text.replace(secret, "***")
    return text


def _merge_raw_usage(target: dict[str, Any], incoming: Any, *, is_delta: bool = False) -> None:
    if not isinstance(incoming, dict):
        return
    for key, value in incoming.items():
        if value is None:
            continue
        if key in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"):
            count = _non_negative_int(value)
            if count is None:
                continue
            existing = _non_negative_int(target.get(key))
            if is_delta and count == 0 and existing is not None and existing > 0:
                continue
            target[key] = count
        elif key in ("output_tokens", "reasoning_tokens"):
            count = _non_negative_int(value)
            if count is not None:
                target[key] = count
        elif key == "output_tokens_details" and isinstance(value, dict):
            existing_details = target.get(key)
            merged_details = dict(existing_details) if isinstance(existing_details, dict) else {}
            for detail_key, detail_val in value.items():
                if detail_val is not None:
                    merged_details[detail_key] = detail_val
            target[key] = merged_details
        else:
            target[key] = value


def _build_usage_metadata(usage: dict[str, Any]) -> dict[str, Any] | None:
    """Build LangChain UsageMetadata only when input & output counts are complete.

    LangChain requires a full triple. Partial reports remain available in
    response_metadata.usage and must not acquire a fabricated zero.
    """
    in_tok = _non_negative_int(usage.get("input_tokens"))
    out_tok = _non_negative_int(usage.get("output_tokens"))
    if in_tok is None or out_tok is None:
        return None

    cache_creation = _non_negative_int(usage.get("cache_creation_input_tokens"))
    cache_read = _non_negative_int(usage.get("cache_read_input_tokens"))
    total_input = in_tok + (cache_creation or 0) + (cache_read or 0)
    usage_metadata: dict[str, Any] = {
        "input_tokens": total_input,
        "output_tokens": out_tok,
        "total_tokens": total_input + out_tok,
    }

    input_details: dict[str, int] = {}
    if cache_creation is not None:
        input_details["cache_creation"] = cache_creation
    if cache_read is not None:
        input_details["cache_read"] = cache_read
    if input_details:
        usage_metadata["input_token_details"] = input_details

    reasoning_tok = _non_negative_int(usage.get("reasoning_tokens"))
    if reasoning_tok is None and isinstance(usage.get("output_tokens_details"), dict):
        reasoning_tok = _non_negative_int(usage["output_tokens_details"].get("reasoning_tokens"))
    if reasoning_tok is not None:
        usage_metadata["output_token_details"] = {"reasoning": reasoning_tok}

    return usage_metadata


def _parse_anthropic_response(payload: Any) -> AIMessage:
    if not isinstance(payload, dict):
        raise AnthropicCompatibleError("Anthropic 兼容接口返回了非 JSON 对象响应")
    if isinstance(payload.get("error"), dict):
        err_msg = payload["error"].get("message") or str(payload["error"])
        raise AnthropicCompatibleError(f"模型返回错误：{err_msg}")

    text_parts: list[str] = []
    thinking_parts: list[str] = []
    tool_calls: list[dict[str, Any]] = []
    for block in payload.get("content") or []:
        if not isinstance(block, dict):
            continue
        btype = block.get("type")
        if btype == "text" and isinstance(block.get("text"), str):
            text_parts.append(block["text"])
        elif btype == "thinking" and isinstance(block.get("thinking"), str):
            thinking_parts.append(block["thinking"])
        elif btype == "tool_use":
            tool_calls.append({
                "id": str(block.get("id") or ""),
                "name": str(block.get("name") or ""),
                "args": block.get("input") if isinstance(block.get("input"), dict) else {},
                "type": "tool_call",
            })

    usage = payload.get("usage") if isinstance(payload.get("usage"), dict) else {}
    usage_metadata = _build_usage_metadata(usage)

    kwargs: dict[str, Any] = {
        "content": "".join(text_parts),
        "response_metadata": {
            "provider": "anthropic_compatible",
            "model": payload.get("model"),
            "id": payload.get("id"),
            "stop_reason": payload.get("stop_reason"),
            "usage": usage,
        },
    }
    if thinking_parts:
        kwargs["additional_kwargs"] = {"reasoning_content": "".join(thinking_parts)}
    if tool_calls:
        kwargs["tool_calls"] = tool_calls
    if usage_metadata:
        kwargs["usage_metadata"] = usage_metadata
    return AIMessage(**kwargs)


def _extract_error_detail(response: httpx.Response, *, secret: str = "") -> str:
    try:
        data = response.json()
        if isinstance(data, dict):
            if isinstance(data.get("error"), dict):
                msg = data["error"].get("message") or data["error"].get("type")
                if msg:
                    return _sanitize_secret(str(msg), secret)[:240]
            if isinstance(data.get("message"), str) and data["message"].strip():
                return _sanitize_secret(data["message"].strip(), secret)[:240]
    except Exception:
        pass
    text = (response.text or "").strip()
    return _sanitize_secret(text, secret)[:200] if text else f"HTTP {response.status_code}"


def _extract_raw_stream_error(non_sse_lines: list[str], *, secret: str = "") -> str:
    raw = "\n".join(non_sse_lines).strip()
    if not raw:
        return ""
    try:
        data = json.loads(raw)
        if isinstance(data, dict):
            err = data.get("error")
            if isinstance(err, dict):
                msg = err.get("message") or err.get("type")
                if msg:
                    return _sanitize_secret(str(msg), secret)[:240]
            if isinstance(data.get("message"), str) and data["message"].strip():
                return _sanitize_secret(data["message"].strip(), secret)[:240]
    except Exception:
        pass
    return ""


@dataclass
class _StreamBlockState:
    index: int
    block_type: str
    tool_index: int | None = None
    tool_id: str | None = None
    tool_name: str | None = None
    initial_input: dict[str, Any] | None = None
    json_parts: list[str] = field(default_factory=list)
    saw_json_delta: bool = False


class _AnthropicStreamState:
    """Stateful SSE decoder for Anthropic Messages API streaming responses.

    Keeps incremental deltas (text, public reasoning_content, tool_call_chunks)
    flowing immediately while holding single-emission metadata/usage until a
    verified stream termination so merged AIMessageChunks stay exact and
    truncation or upstream errors are never mistaken for success.
    """

    def __init__(self, *, secret: str = "", strict_termination: bool = True) -> None:
        self._secret = secret
        self._strict_termination = strict_termination
        self._event_type: str | None = None
        self._data_lines: list[str] = []
        self._non_sse_lines: list[str] = []
        self._non_sse_chars = 0

        self._saw_protocol_event = False
        self._saw_message_start = False
        self._saw_message_delta = False
        self._saw_message_stop = False
        self._saw_done = False
        self._saw_tool_use = False

        self._message_id: str | None = None
        self._model_name: str | None = None
        self._stop_reason: str | None = None
        self._usage: dict[str, Any] = {}

        self._open_blocks: dict[int, _StreamBlockState] = {}
        self._tool_call_count = 0
        self._next_implicit_index = 0

    def feed_line(self, raw_line: str) -> list[AIMessageChunk]:
        line = raw_line.rstrip("\r\n")
        if line == "":
            return self._flush_event()
        if line.startswith(":"):
            return []
        if line.startswith("event:"):
            chunks = self._flush_event() if self._data_lines else []
            self._event_type = line[6:].strip() or None
            return chunks
        if line.startswith("data:"):
            payload_part = line[6:] if line.startswith("data: ") else line[5:]
            chunks: list[AIMessageChunk] = []
            if self._data_lines and self._buffered_data_is_complete():
                chunks.extend(self._flush_event())
            self._data_lines.append(payload_part)
            return chunks
        if line.startswith(("id:", "retry:")):
            return []
        if self._non_sse_chars < 2048:
            snippet = line[: 2048 - self._non_sse_chars]
            self._non_sse_lines.append(snippet)
            self._non_sse_chars += len(snippet)
        return []

    def finish(self) -> list[AIMessageChunk]:
        chunks = self._flush_event()
        if not self._saw_protocol_event:
            if not self._strict_termination and not self._non_sse_lines and not self._saw_done:
                return chunks
            detail = _extract_raw_stream_error(self._non_sse_lines, secret=self._secret)
            if detail:
                raise AnthropicCompatibleError(f"流式响应错误：{detail}")
            raise AnthropicCompatibleError("Anthropic 兼容流式响应为空或未收到有效 SSE 事件")
        if self._open_blocks:
            raise AnthropicCompatibleError("Anthropic 兼容流式响应被截断：存在未闭合的内容块")

        has_clean_stop = self._saw_message_stop or (self._saw_done and self._saw_message_delta)
        if self._saw_tool_use:
            if not has_clean_stop:
                raise AnthropicCompatibleError("Anthropic 兼容流式工具调用意外中断：未收到结束事件")
            stop = (self._stop_reason or "").strip().lower()
            if _is_truncated_stop_reason(stop):
                raise AnthropicCompatibleError(
                    f"Anthropic 兼容流式工具调用因输出上限被截断（stop_reason={self._stop_reason}）"
                )
            if stop != "tool_use":
                raise AnthropicCompatibleError(
                    f"Anthropic 兼容流式工具调用缺少正常的 tool_use 停止原因（stop_reason={self._stop_reason or 'missing'}）"
                )
        elif self._strict_termination and not has_clean_stop:
            raise AnthropicCompatibleError("Anthropic 兼容流式响应意外中断：未收到结束事件")

        usage_metadata = _build_usage_metadata(self._usage)
        if (
            not self._strict_termination
            and self._stop_reason is None
            and not self._usage
            and not self._saw_tool_use
        ):
            return chunks

        response_metadata: dict[str, Any] = {
            "provider": "anthropic_compatible",
            "model": self._model_name,
            "id": self._message_id,
            "stop_reason": self._stop_reason,
            "usage": dict(self._usage),
        }
        final_kwargs: dict[str, Any] = {
            "content": "",
            "response_metadata": response_metadata,
            "chunk_position": "last",
        }
        if self._message_id:
            final_kwargs["id"] = self._message_id
        if usage_metadata is not None:
            final_kwargs["usage_metadata"] = usage_metadata
        chunks.append(AIMessageChunk(**final_kwargs))
        return chunks

    def _buffered_data_is_complete(self) -> bool:
        candidate = "\n".join(self._data_lines).strip()
        if not candidate:
            return False
        if candidate == "[DONE]":
            return True
        try:
            json.loads(candidate)
            return True
        except json.JSONDecodeError:
            return False

    def _flush_event(self) -> list[AIMessageChunk]:
        if not self._data_lines:
            self._event_type = None
            return []
        data_str = "\n".join(self._data_lines).strip()
        sse_event = self._event_type
        self._data_lines = []
        self._event_type = None
        if not data_str:
            return []
        if data_str == "[DONE]":
            self._saw_done = True
            return []
        try:
            event = json.loads(data_str)
        except json.JSONDecodeError as exc:
            raise AnthropicCompatibleError(
                f"Anthropic 兼容流式响应包含无效 JSON 事件：{exc.msg}"
            ) from None
        if not isinstance(event, dict):
            raise AnthropicCompatibleError("Anthropic 兼容流式响应事件不是 JSON 对象")
        return self._handle_event(event, sse_event=sse_event)

    def _handle_event(self, event: dict[str, Any], *, sse_event: str | None) -> list[AIMessageChunk]:
        etype = event.get("type") or sse_event
        if sse_event == "error" or etype == "error" or isinstance(event.get("error"), dict):
            err = event.get("error")
            if isinstance(err, dict):
                msg = err.get("message") or err.get("type") or str(err)
            elif err is not None:
                msg = str(err)
            else:
                msg = event.get("message") or "unknown stream error"
            raise AnthropicCompatibleError(
                f"流式响应错误：{_sanitize_secret(str(msg), self._secret)[:240]}"
            )

        if etype == "ping":
            return []

        if etype == "message_start":
            self._saw_protocol_event = True
            self._saw_message_start = True
            msg_obj = event.get("message")
            if isinstance(msg_obj, dict):
                if isinstance(msg_obj.get("id"), str) and msg_obj["id"].strip():
                    self._message_id = msg_obj["id"]
                if isinstance(msg_obj.get("model"), str) and msg_obj["model"].strip():
                    self._model_name = msg_obj["model"]
                if isinstance(msg_obj.get("stop_reason"), str) and msg_obj["stop_reason"].strip():
                    self._stop_reason = msg_obj["stop_reason"].strip()
                _merge_raw_usage(self._usage, msg_obj.get("usage"), is_delta=False)
            return []

        if etype == "content_block_start":
            self._saw_protocol_event = True
            return self._handle_content_block_start(event)

        if etype == "content_block_delta":
            self._saw_protocol_event = True
            return self._handle_content_block_delta(event)

        if etype == "content_block_stop":
            self._saw_protocol_event = True
            return self._handle_content_block_stop(event)

        if etype == "message_delta":
            self._saw_protocol_event = True
            self._saw_message_delta = True
            delta = event.get("delta")
            if isinstance(delta, dict):
                sr = delta.get("stop_reason")
                if isinstance(sr, str) and sr.strip():
                    self._stop_reason = sr.strip()
            _merge_raw_usage(self._usage, event.get("usage"), is_delta=True)
            return []

        if etype == "message_stop":
            self._saw_protocol_event = True
            self._saw_message_stop = True
            return []

        return []

    def _resolve_block_index(self, raw_index: Any, *, allocate: bool) -> int | None:
        idx = _non_negative_int(raw_index)
        if idx is not None:
            if idx >= self._next_implicit_index:
                self._next_implicit_index = idx + 1
            return idx
        if allocate:
            idx = self._next_implicit_index
            self._next_implicit_index += 1
            return idx
        return None

    def _handle_content_block_start(self, event: dict[str, Any]) -> list[AIMessageChunk]:
        block = event.get("content_block")
        if not isinstance(block, dict):
            raise AnthropicCompatibleError("流式 content_block_start 缺少有效 content_block")
        idx = self._resolve_block_index(event.get("index"), allocate=True)
        assert idx is not None
        if idx in self._open_blocks:
            raise AnthropicCompatibleError(f"流式响应中内容块索引 {idx} 重复打开")

        btype = str(block.get("type") or "")
        if btype == "text":
            self._open_blocks[idx] = _StreamBlockState(index=idx, block_type="text")
            initial_text = block.get("text")
            if isinstance(initial_text, str) and initial_text:
                return [AIMessageChunk(content=initial_text)]
            return []

        if btype == "thinking":
            self._open_blocks[idx] = _StreamBlockState(index=idx, block_type="thinking")
            initial_thinking = block.get("thinking")
            if isinstance(initial_thinking, str) and initial_thinking:
                return [
                    AIMessageChunk(
                        content="",
                        additional_kwargs={"reasoning_content": initial_thinking},
                    )
                ]
            return []

        if btype == "redacted_thinking":
            # Opaque ciphertext is not public reasoning and must not leak into reasoning_content.
            self._open_blocks[idx] = _StreamBlockState(index=idx, block_type="redacted_thinking")
            return []

        if btype == "tool_use":
            call_id = block.get("id")
            name = block.get("name")
            if not isinstance(call_id, str) or not call_id.strip():
                raise AnthropicCompatibleError("流式 tool_use 块缺少有效的调用 ID")
            if not isinstance(name, str) or not name.strip():
                raise AnthropicCompatibleError("流式 tool_use 块缺少有效的工具名称")
            initial_input = block.get("input")
            if initial_input is not None and not isinstance(initial_input, dict):
                raise AnthropicCompatibleError(f"流式 tool_use 块 {name} 的初始 input 必须是 JSON 对象")

            tool_idx = self._tool_call_count
            self._tool_call_count += 1
            self._saw_tool_use = True
            self._open_blocks[idx] = _StreamBlockState(
                index=idx,
                block_type="tool_use",
                tool_index=tool_idx,
                tool_id=call_id,
                tool_name=name,
                initial_input=initial_input,
            )
            return [
                AIMessageChunk(
                    content="",
                    tool_call_chunks=[
                        {
                            "name": name,
                            "args": "",
                            "id": call_id,
                            "index": tool_idx,
                            "type": "tool_call_chunk",
                        }
                    ],
                )
            ]

        self._open_blocks[idx] = _StreamBlockState(index=idx, block_type=btype or "unknown")
        return []

    def _handle_content_block_delta(self, event: dict[str, Any]) -> list[AIMessageChunk]:
        delta = event.get("delta")
        if not isinstance(delta, dict):
            raise AnthropicCompatibleError("流式 content_block_delta 缺少有效 delta")
        dtype = delta.get("type")
        idx = self._resolve_block_index(event.get("index"), allocate=False)
        open_block = self._open_blocks.get(idx) if idx is not None else None

        if dtype == "text_delta":
            if open_block is not None and open_block.block_type in ("tool_use", "redacted_thinking"):
                raise AnthropicCompatibleError(f"流式响应块 {idx} 类型冲突：在 {open_block.block_type} 中收到 text_delta")
            text = delta.get("text")
            if isinstance(text, str) and text:
                return [AIMessageChunk(content=text)]
            return []

        if dtype in ("thinking_delta", "reasoning_delta"):
            if open_block is not None and open_block.block_type in ("tool_use", "redacted_thinking"):
                raise AnthropicCompatibleError(f"流式响应块 {idx} 类型冲突：在 {open_block.block_type} 中收到思考增量")
            thinking = delta.get("thinking")
            if thinking is None and isinstance(delta.get("reasoning_content"), str):
                thinking = delta.get("reasoning_content")
            if isinstance(thinking, str) and thinking:
                return [
                    AIMessageChunk(
                        content="",
                        additional_kwargs={"reasoning_content": thinking},
                    )
                ]
            return []

        if dtype == "signature_delta":
            # Cryptographic signature is internal protocol state, not public reasoning_content.
            return []

        if dtype == "input_json_delta":
            if open_block is None or open_block.block_type != "tool_use" or open_block.tool_index is None:
                raise AnthropicCompatibleError("流式 input_json_delta 对应未知或已关闭的 tool_use 块")
            partial_json = delta.get("partial_json")
            if not isinstance(partial_json, str):
                raise AnthropicCompatibleError("流式 input_json_delta 缺少字符串 partial_json")
            if not partial_json:
                return []
            open_block.json_parts.append(partial_json)
            open_block.saw_json_delta = True
            return [
                AIMessageChunk(
                    content="",
                    tool_call_chunks=[
                        {
                            "name": None,
                            "args": partial_json,
                            "id": None,
                            "index": open_block.tool_index,
                            "type": "tool_call_chunk",
                        }
                    ],
                )
            ]

        return []

    def _handle_content_block_stop(self, event: dict[str, Any]) -> list[AIMessageChunk]:
        idx = self._resolve_block_index(event.get("index"), allocate=False)
        if idx is None:
            return []
        block = self._open_blocks.pop(idx, None)
        if block is None or block.block_type != "tool_use":
            return []

        if block.saw_json_delta:
            raw_json = "".join(block.json_parts)
            try:
                parsed = json.loads(raw_json)
            except json.JSONDecodeError as exc:
                raise AnthropicCompatibleError(
                    f"流式工具调用 {block.tool_name} 的参数 JSON 不完整或无效：{exc.msg}"
                ) from None
            if not isinstance(parsed, dict):
                raise AnthropicCompatibleError(
                    f"流式工具调用 {block.tool_name} 的参数必须是 JSON 对象"
                )
            return []

        if isinstance(block.initial_input, dict):
            serialized = json.dumps(block.initial_input, ensure_ascii=False)
            return [
                AIMessageChunk(
                    content="",
                    tool_call_chunks=[
                        {
                            "name": None,
                            "args": serialized,
                            "id": None,
                            "index": block.tool_index,
                            "type": "tool_call_chunk",
                        }
                    ],
                )
            ]
        return []


_THINKING_TOKENS = {"low": 1024, "medium": 2048, "high": 4096}


def effective_output_limit(max_tokens: int, effort: str | None) -> int:
    budget = _THINKING_TOKENS.get(str(effort or "").lower())
    return max(max_tokens, budget + 2048) if budget else max_tokens


class AnthropicCompatibleChat:
    """Drop-in LangChain-compatible chat model wrapper for Anthropic Messages APIs."""

    def __init__(
        self,
        model: str,
        api_key: str,
        endpoint_url: str | None = None,
        *,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        timeout: int | None = None,
        tools: list[dict[str, Any]] | None = None,
        reasoning_effort: str | None = None,
    ) -> None:
        self.model = model
        self.api_key = api_key
        self.endpoint_url = endpoint_url
        self.messages_url = resolve_anthropic_messages_url(endpoint_url)
        self.temperature = temperature
        self.max_tokens = max_tokens
        self.timeout = timeout or config.LLM_REQUEST_TIMEOUT
        self._tools = tools or []
        self.reasoning_effort = reasoning_effort

    def generation_cache_identity(self) -> dict[str, Any]:
        """Return a non-secret model identity for generation caching & postprocess receipts."""
        options: dict[str, Any] = {
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "timeout": self.timeout,
        }
        if self.reasoning_effort:
            options["reasoning_effort"] = self.reasoning_effort
        return {
            "provider": "anthropic_compatible",
            "model": self.model,
            "endpoint": self.messages_url,
            "options": options,
        }

    def bind_tools(self, tools: list[Any], **_kwargs: Any) -> AnthropicCompatibleChat:
        return AnthropicCompatibleChat(
            model=self.model,
            api_key=self.api_key,
            endpoint_url=self.endpoint_url,
            temperature=self.temperature,
            max_tokens=self.max_tokens,
            timeout=self.timeout,
            tools=_convert_tools(tools),
            reasoning_effort=self.reasoning_effort,
        )

    def _headers(self, *, use_bearer: bool = False) -> dict[str, str]:
        headers = {
            "anthropic-version": ANTHROPIC_VERSION,
            "content-type": "application/json",
        }
        if use_bearer:
            headers["Authorization"] = f"Bearer {self.api_key}"
        else:
            headers["x-api-key"] = self.api_key
        return headers

    def _should_retry_bearer(self, status_code: int) -> bool:
        return status_code == 401 and "api.anthropic.com" not in self.messages_url.lower()

    @property
    def effective_max_tokens(self) -> int:
        return effective_output_limit(self.max_tokens, self.reasoning_effort)

    def _build_body(self, messages: list[BaseMessage], *, stream: bool = False) -> dict[str, Any]:
        system_text, converted = _convert_messages(messages)
        budget = _THINKING_TOKENS.get(str(self.reasoning_effort or "").lower())
        body: dict[str, Any] = {
            "model": self.model,
            "max_tokens": self.effective_max_tokens,
            "messages": converted,
            "temperature": 1.0 if budget else self.temperature,
        }
        if budget:
            body["thinking"] = {"type": "enabled", "budget_tokens": budget}
        if system_text:
            body["system"] = system_text
        if self._tools:
            body["tools"] = self._tools
        if stream:
            body["stream"] = True
        return body

    def invoke(self, messages: list[BaseMessage]) -> AIMessage:
        body = self._build_body(messages, stream=False)
        try:
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(
                    self.messages_url,
                    headers=self._headers(use_bearer=False),
                    json=body,
                )
                if self._should_retry_bearer(response.status_code):
                    response = client.post(
                        self.messages_url,
                        headers=self._headers(use_bearer=True),
                        json=body,
                    )
                if response.status_code >= 400:
                    detail = _extract_error_detail(response, secret=self.api_key)
                    raise AnthropicCompatibleError(
                        f"Anthropic 兼容接口请求失败 (HTTP {response.status_code}): {detail}",
                        status_code=response.status_code,
                    )
                return _parse_anthropic_response(response.json())
        except AnthropicCompatibleError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise AnthropicCompatibleError(
                f"Anthropic 兼容接口连接失败：{_sanitize_secret(str(exc), self.api_key)}"
            ) from None

    async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
        body = self._build_body(messages, stream=False)
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(
                    self.messages_url,
                    headers=self._headers(use_bearer=False),
                    json=body,
                )
                if self._should_retry_bearer(response.status_code):
                    response = await client.post(
                        self.messages_url,
                        headers=self._headers(use_bearer=True),
                        json=body,
                    )
                if response.status_code >= 400:
                    detail = _extract_error_detail(response, secret=self.api_key)
                    raise AnthropicCompatibleError(
                        f"Anthropic 兼容接口请求失败 (HTTP {response.status_code}): {detail}",
                        status_code=response.status_code,
                    )
                return _parse_anthropic_response(response.json())
        except AnthropicCompatibleError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise AnthropicCompatibleError(
                f"Anthropic 兼容接口连接失败：{_sanitize_secret(str(exc), self.api_key)}"
            ) from None

    def stream(self, messages: list[BaseMessage]) -> Iterator[AIMessageChunk]:
        body = self._build_body(messages, stream=True)
        use_bearer = False
        try:
            with httpx.Client(timeout=self.timeout) as client:
                for attempt in range(2):
                    with client.stream(
                        "POST",
                        self.messages_url,
                        headers=self._headers(use_bearer=use_bearer),
                        json=body,
                    ) as response:
                        if attempt == 0 and self._should_retry_bearer(response.status_code):
                            use_bearer = True
                            continue
                        if response.status_code != 200:
                            response.read()
                            detail = _extract_error_detail(response, secret=self.api_key)
                            raise AnthropicCompatibleError(
                                f"Anthropic 兼容流式请求失败 (HTTP {response.status_code}): {detail}",
                                status_code=response.status_code,
                            )
                        state = _AnthropicStreamState(secret=self.api_key, strict_termination=False)
                        for raw_line in response.iter_lines():
                            for chunk in state.feed_line(raw_line):
                                yield chunk
                        for chunk in state.finish():
                            yield chunk
                        return
        except AnthropicCompatibleError:
            raise
        except httpx.HTTPError as exc:
            raise AnthropicCompatibleError(
                f"Anthropic 兼容流式连接失败：{_sanitize_secret(str(exc), self.api_key)}"
            ) from None

    async def astream(
        self,
        messages: list[BaseMessage],
        config: Any = None,
    ) -> AsyncIterator[AIMessageChunk]:
        """Native async SSE stream yielding LangChain AIMessageChunks.

        Cancellation propagates untouched (`asyncio.CancelledError` / `GeneratorExit`)
        while `async with` guarantees prompt stream and HTTP client teardown.
        """
        _ = config
        body = self._build_body(messages, stream=True)
        use_bearer = False
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                for attempt in range(2):
                    async with client.stream(
                        "POST",
                        self.messages_url,
                        headers=self._headers(use_bearer=use_bearer),
                        json=body,
                    ) as response:
                        if attempt == 0 and self._should_retry_bearer(response.status_code):
                            use_bearer = True
                            continue
                        if response.status_code != 200:
                            await response.aread()
                            detail = _extract_error_detail(response, secret=self.api_key)
                            raise AnthropicCompatibleError(
                                f"Anthropic 兼容流式请求失败 (HTTP {response.status_code}): {detail}",
                                status_code=response.status_code,
                            )
                        state = _AnthropicStreamState(secret=self.api_key, strict_termination=True)
                        async for raw_line in response.aiter_lines():
                            for chunk in state.feed_line(raw_line):
                                yield chunk
                        for chunk in state.finish():
                            yield chunk
                        return
        except AnthropicCompatibleError:
            raise
        except httpx.HTTPError as exc:
            raise AnthropicCompatibleError(
                f"Anthropic 兼容流式连接失败：{_sanitize_secret(str(exc), self.api_key)}"
            ) from None
