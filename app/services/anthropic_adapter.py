"""Lightweight Anthropic Messages API compatible chat adapter (httpx + langchain-core).

Supports official Anthropic API, OpenCode Go/Zen Anthropic-routed models, and
Anthropic-compatible relays (NewAPI/OneAPI/DeepSeek/MiniMax) with invoke,
ainvoke, SSE streaming, and tool calling — with zero extra package dependencies.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from typing import Any

import httpx
from langchain_core.messages import AIMessage, AIMessageChunk, BaseMessage, ToolMessage

from app.config import config


DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com/v1"
ANTHROPIC_VERSION = "2023-06-01"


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
        if mtype == "system":
            txt = _message_text(msg.content).strip()
            if txt:
                system_parts.append(txt)
            continue
        if mtype == "human":
            txt = _message_text(msg.content)
            push("user", [{"type": "text", "text": txt or " "}])
            continue
        if mtype == "ai":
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
    in_tok = usage.get("input_tokens")
    out_tok = usage.get("output_tokens")
    # LangChain requires a full triple. Partial reports remain available in
    # response_metadata.usage and must not acquire a fabricated zero.
    usage_metadata = None
    if all(type(n) is int and n >= 0 for n in (in_tok, out_tok)):
        usage_metadata = {
            "input_tokens": in_tok,
            "output_tokens": out_tok,
            "total_tokens": in_tok + out_tok,
        }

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


def _extract_error_detail(response: httpx.Response) -> str:
    try:
        data = response.json()
        if isinstance(data, dict):
            if isinstance(data.get("error"), dict):
                msg = data["error"].get("message") or data["error"].get("type")
                if msg:
                    return str(msg)[:240]
            if isinstance(data.get("message"), str) and data["message"].strip():
                return data["message"].strip()[:240]
    except Exception:
        pass
    text = (response.text or "").strip()
    return text[:200] if text else f"HTTP {response.status_code}"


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
                    detail = _extract_error_detail(response)
                    raise AnthropicCompatibleError(
                        f"Anthropic 兼容接口请求失败 (HTTP {response.status_code}): {detail}",
                        status_code=response.status_code,
                    )
                return _parse_anthropic_response(response.json())
        except AnthropicCompatibleError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise AnthropicCompatibleError(f"Anthropic 兼容接口连接失败：{exc}") from None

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
                    detail = _extract_error_detail(response)
                    raise AnthropicCompatibleError(
                        f"Anthropic 兼容接口请求失败 (HTTP {response.status_code}): {detail}",
                        status_code=response.status_code,
                    )
                return _parse_anthropic_response(response.json())
        except AnthropicCompatibleError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise AnthropicCompatibleError(f"Anthropic 兼容接口连接失败：{exc}") from None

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
                        if response.status_code >= 400:
                            response.read()
                            detail = _extract_error_detail(response)
                            raise AnthropicCompatibleError(
                                f"Anthropic 兼容流式请求失败 (HTTP {response.status_code}): {detail}",
                                status_code=response.status_code,
                            )
                        usage = {}
                        for raw_line in response.iter_lines():
                            line = raw_line.strip()
                            if not line.startswith("data:"):
                                continue
                            data_str = line[5:].strip()
                            if not data_str or data_str == "[DONE]":
                                continue
                            try:
                                event = json.loads(data_str)
                            except json.JSONDecodeError:
                                continue
                            if not isinstance(event, dict):
                                continue
                            etype = event.get("type")
                            if etype == "message_start":
                                msg_obj = event.get("message")
                                if isinstance(msg_obj, dict) and isinstance(msg_obj.get("usage"), dict):
                                    if msg_obj["usage"].get("input_tokens") is not None:
                                        usage["input_tokens"] = int(msg_obj["usage"]["input_tokens"])
                            elif etype == "message_delta":
                                delta = event.get("delta")
                                if isinstance(delta, dict) and delta.get("stop_reason"):
                                    yield AIMessageChunk(content="", response_metadata={
                                        "stop_reason": delta["stop_reason"],
                                    })
                                u = event.get("usage")
                                if isinstance(u, dict) and u.get("output_tokens") is not None:
                                    usage["output_tokens"] = int(u["output_tokens"])
                            elif etype == "content_block_delta":
                                delta = event.get("delta")
                                if isinstance(delta, dict):
                                    dtype = delta.get("type")
                                    if dtype == "text_delta":
                                        text = delta.get("text")
                                        if isinstance(text, str) and text:
                                            yield AIMessageChunk(content=text)
                                    elif dtype == "thinking_delta":
                                        thinking = delta.get("thinking")
                                        if isinstance(thinking, str) and thinking:
                                            yield AIMessageChunk(
                                                content="",
                                                additional_kwargs={"reasoning_content": thinking},
                                            )
                            elif etype == "error":
                                err = event.get("error")
                                msg = err.get("message") if isinstance(err, dict) else str(err)
                                raise AnthropicCompatibleError(f"流式响应错误：{msg}")
                        if "input_tokens" in usage and "output_tokens" in usage:
                            yield AIMessageChunk(content="", usage_metadata={
                                **usage, "total_tokens": usage["input_tokens"] + usage["output_tokens"],
                            })
                        elif usage:
                            yield AIMessageChunk(content="", response_metadata={"usage": usage})
                        return
        except AnthropicCompatibleError:
            raise
        except httpx.HTTPError as exc:
            raise AnthropicCompatibleError(f"Anthropic 兼容流式连接失败：{exc}") from None
