"""One provider turn. No optimistic parsing of incomplete tool arguments."""
from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from contextlib import aclosing

from langchain_core.messages import AIMessage
from httpx import NetworkError, TimeoutException

from app.services import knowledge
from app.services.jobs import JobCancelled, JobTimeout
from app.services.token_budget import is_truncated, stop_reason


class ProtocolError(RuntimeError):
    pass


class BeforeStreamError(ProtocolError):
    """Transient transport failure before receiving even one provider chunk."""


async def _chunks(model, messages):
    if not callable(getattr(model, "astream", None)):
        yield await model.ainvoke(messages)
        return
    stream = model.astream(messages)
    try:
        async for chunk in stream:
            yield chunk
    finally:
        if hasattr(stream, "aclose"):
            await stream.aclose()


def _decode(parts):
    if len(parts) > 8 or sorted(parts) != list(range(len(parts))):
        raise ProtocolError("工具序号不连续或数量超限，已停止。")
    calls = []
    seen = set()
    for index in range(len(parts)):
        item = parts[index]
        name, identity = item["name"], item["id"]
        if not name or not identity or identity in seen or max(len(name), len(identity)) > 256:
            raise ProtocolError("工具调用身份缺失或重复，已停止。")
        seen.add(identity)
        try:
            args = json.loads(item["args"])
        except (ValueError, RecursionError):
            raise ProtocolError("工具参数未完整返回，已停止。") from None
        if not isinstance(args, dict):
            raise ProtocolError("工具参数必须是对象。")
        calls.append({"name": name, "id": identity, "args": args})
    return calls


async def turn(model, messages, active, on_token, on_reasoning):
    parser = knowledge.ThinkTagStreamParser()
    parts = defaultdict(lambda: {"id": "", "name": "", "args": ""})
    body, reasoning, provider_reasoning = [], [], []
    usage = {}
    finish = ""
    streaming = callable(getattr(model, "astream", None))
    received = False

    def emit(text, thought):
        if text:
            body.append(text)
            on_token(text)
        if thought:
            reasoning.append(thought)
            on_reasoning(thought)

    try:
        async with aclosing(_chunks(model, messages)) as stream:
            async for chunk in stream:
                received = True
                active()
                finish = stop_reason(chunk) or finish
                for key, value in (knowledge._extract_usage_dict(chunk) or {}).items():
                    usage[key] = max(value, usage.get(key, 0))
                native = knowledge._chunk_reasoning(chunk)
                if native:
                    provider_reasoning.append(native)
                    emit("", native)
                emit(*parser.feed(knowledge._chunk_text(chunk)))
                fragments = getattr(chunk, "tool_call_chunks", None)
                if not fragments:
                    if getattr(chunk, "invalid_tool_calls", None):
                        raise ProtocolError("模型返回了无效工具请求。")
                    fragments = [
                        {**call, "index": i, "args": json.dumps(call["args"], ensure_ascii=False)}
                        for i, call in enumerate(getattr(chunk, "tool_calls", []) or [])
                    ]
                for part in fragments:
                    index = part.get("index")
                    if type(index) is not int or not 0 <= index < 8:
                        raise ProtocolError("模型工具分片缺少有效序号。")
                    for key in ("id", "name", "args"):
                        if piece := part.get(key):
                            parts[index][key] += piece
                            if len(parts[index][key]) > 8192:
                                raise ProtocolError("模型工具参数过长。")
    except (JobCancelled, JobTimeout, ProtocolError, asyncio.CancelledError):
        raise
    except Exception as exc:
        # Provider SDKs wrap transport exceptions. Keep them lazy for offline clients.
        transport = (TimeoutError, ConnectionError, TimeoutException, NetworkError)
        if any(isinstance(cause, transport) for cause in (exc, exc.__cause__)):
            if not received:
                raise BeforeStreamError("模型连接暂时不可用，请稍后重试。") from None
            raise ProtocolError("模型响应中途断开，已停止，未重放本轮操作。") from None
        raise ProtocolError("模型通信失败，请检查模型服务和工具调用兼容性。") from None
    emit(*parser.flush())
    if is_truncated(finish):
        if parts or not body:
            raise ProtocolError("模型输出被截断，未执行不完整的工具调用。")
    elif finish not in {"stop", "tool_calls", "tool_use", "end_turn", "stop_sequence", "completed"}:
        if finish or streaming:
            raise ProtocolError("模型未正常结束本轮响应，已停止。")
    if not parts and finish in {"tool_calls", "tool_use"}:
        raise ProtocolError("工具请求缺失，已停止。")
    calls = _decode(parts)
    if not calls and not "".join(body).strip():
        raise ProtocolError("模型没有返回可用正文或工具调用。")
    extra = {"reasoning_content": "".join(provider_reasoning)} if calls and provider_reasoning else {}
    message = AIMessage(content="".join(body), tool_calls=calls, additional_kwargs=extra)
    return message, "".join(reasoning), finish or "stop", usage
