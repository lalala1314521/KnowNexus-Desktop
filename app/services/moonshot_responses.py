"""Small Responses API adapter for the explicitly selected Kimi model.

The application only needs text messages here. Provider output and usage are
kept on the returned AIMessage so evaluation can record the raw response.
"""

from __future__ import annotations

from typing import Any

import httpx
from langchain_core.messages import AIMessage, BaseMessage

from app.config import config


class MoonshotResponseError(RuntimeError):
    """A Moonshot request failed or returned no usable text."""


def _input_messages(messages: list[BaseMessage]) -> list[dict[str, str]]:
    roles = {"human": "user", "ai": "assistant", "system": "system"}
    result: list[dict[str, str]] = []
    for message in messages:
        role = roles.get(message.type)
        if role is None or not isinstance(message.content, str):
            raise TypeError("Moonshot text adapter requires system, user or assistant text messages")
        result.append({"role": role, "content": message.content})
    return result


def _parse_response(payload: Any) -> AIMessage:
    if not isinstance(payload, dict):
        raise MoonshotResponseError("Moonshot returned a non-object response")
    if payload.get("status") not in (None, "completed"):
        raise MoonshotResponseError("Moonshot response did not complete")
    chunks: list[str] = []
    reasoning_chunks: list[str] = []
    for item in payload.get("output") or []:
        if not isinstance(item, dict):
            continue
        item_type = item.get("type")
        if item_type == "reasoning":
            for content in item.get("content") or []:
                if isinstance(content, dict) and content.get("type") in ("reasoning_text", "text", "summary_text"):
                    value = content.get("text")
                    if isinstance(value, str) and value:
                        reasoning_chunks.append(value)
            for summary in item.get("summary") or []:
                if isinstance(summary, dict) and isinstance(summary.get("text"), str) and summary["text"]:
                    reasoning_chunks.append(summary["text"])
            continue
        if item_type != "message":
            continue
        for content in item.get("content") or []:
            if isinstance(content, dict) and content.get("type") == "output_text":
                value = content.get("text")
                if isinstance(value, str):
                    chunks.append(value)
    if not chunks and isinstance(payload.get("output_text"), str):
        chunks.append(payload["output_text"])
    if not chunks:
        raise MoonshotResponseError("Moonshot returned no output text")
    extra_kwargs: dict[str, Any] = {}
    if reasoning_chunks:
        extra_kwargs["additional_kwargs"] = {"reasoning_content": "\n".join(reasoning_chunks)}
    return AIMessage(
        content="\n".join(chunks),
        response_metadata={
            "provider": "moonshot",
            "model": payload.get("model"),
            "response_id": payload.get("id"),
            "status": payload.get("status"),
            "usage": payload.get("usage"),
        },
        **extra_kwargs,
    )


class MoonshotResponses:
    def __init__(self, model: str = "kimi-k3", api_key: str | None = None, *, max_output_tokens: int | None = None) -> None:
        self.model = model
        self.max_output_tokens = max_output_tokens
        self.api_key = api_key or config.MOONSHOT_API_KEY

    def _request(self, messages: list[BaseMessage]) -> dict[str, Any]:
        if not self.api_key:
            raise MoonshotResponseError("MOONSHOT_API_KEY is not configured")
        body = {"model": self.model, "input": _input_messages(messages)}
        if self.max_output_tokens:
            body["max_output_tokens"] = self.max_output_tokens
        return body

    def invoke(self, messages: list[BaseMessage]) -> AIMessage:
        body = self._request(messages)
        try:
            with httpx.Client(timeout=config.MOONSHOT_REQUEST_TIMEOUT) as client:
                response = client.post(
                    config.MOONSHOT_RESPONSES_URL,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=body,
                )
                response.raise_for_status()
                return _parse_response(response.json())
        except (httpx.HTTPError, ValueError) as exc:
            # Provider error bodies can echo request data; never log them here.
            status = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
            raise MoonshotResponseError(f"Moonshot request failed (HTTP {status})") from None

    async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
        body = self._request(messages)
        try:
            async with httpx.AsyncClient(timeout=config.MOONSHOT_REQUEST_TIMEOUT) as client:
                response = await client.post(
                    config.MOONSHOT_RESPONSES_URL,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=body,
                )
                response.raise_for_status()
                return _parse_response(response.json())
        except (httpx.HTTPError, ValueError) as exc:
            status = exc.response.status_code if isinstance(exc, httpx.HTTPStatusError) else None
            raise MoonshotResponseError(f"Moonshot request failed (HTTP {status})") from None
