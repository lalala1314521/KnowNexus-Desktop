"""Shared LLM helpers with structured JSON output, retry, concurrency gate and logging."""

import asyncio
import json
import threading
import time
from collections.abc import Callable
from contextlib import contextmanager, suppress
from contextvars import ContextVar
from urllib.parse import urlsplit

from app.config import config
from app.logging_config import get_logger
from app.services.token_budget import (
    BudgetExceeded, OutputTruncated, check_messages, estimate_text_tokens, message_text,
    model_budget, reject_truncated, stop_reason,
)

logger = get_logger("services.llm")

_llm_semaphore = threading.Semaphore(config.LLM_MAX_CONCURRENCY)
_last_llm_error_local = threading.local()
_generation_stop = ContextVar("generation_stop", default=None)


@contextmanager
def generation_requests():
    """A terminal provider rejection stops this generation, never unrelated requests."""
    token = _generation_stop.set({})
    try:
        yield
    finally:
        _generation_stop.reset(token)


def generation_stop_reason():
    return (_generation_stop.get() or {}).get("reason", "")


def record_provider_rejection(exc):
    import re
    state = _generation_stop.get()
    if state is None:
        return
    code = getattr(exc, "status_code", None) or getattr(getattr(exc, "response", None), "status_code", None)
    reason = str(exc).casefold()
    if code == 402 or re.search(r"\b(?:http|code)\s*[:=]?\s*402\b|insufficient[_ ](?:balance|quota)|余额不足", reason):
        state["reason"] = "模型额度不足，请补充额度后重试。"
    elif code in (401, 403) or re.search(r"\b(?:http|code)\s*[:=]?\s*(401|403)\b|invalid[_ ]api[_ ]key", reason):
        state["reason"] = "模型鉴权失败，请检查密钥及访问权限后重试。"
_GENERATION_CONTEXTS = frozenset({
    "structured", "graph_gen", "graph_generation", "contract_graph", "react_agent",
    "relation_claims", "relation_audit", "g02_frozen_eval", "knowledge_path",
})


def clear_last_llm_error() -> None:
    _last_llm_error_local.message = ""
    from app.services.jobs import current_job

    job = current_job()
    if isinstance(job, dict):
        job.pop("_last_llm_error", None)


def record_last_llm_error(message: str) -> None:
    clean = " ".join(str(message or "").split())[:320]
    if not clean:
        return
    _last_llm_error_local.message = clean
    from app.services.jobs import current_job

    job = current_job()
    if isinstance(job, dict):
        job["_last_llm_error"] = clean


def get_last_llm_error() -> str:
    from app.services.jobs import current_job

    job = current_job()
    if isinstance(job, dict) and job.get("_last_llm_error"):
        return str(job["_last_llm_error"])
    return str(getattr(_last_llm_error_local, "message", "") or "")


def _model_disallows_custom_temperature(model_name: str) -> bool:
    lower = (model_name or "").strip().lower()
    return (
        lower.startswith(("o1", "o3", "o4", "gpt-5"))
        or "kimi-k2.5" in lower
        or "deepseek-reasoner" in lower
    )


def infer_model_context_window(provider: str | None, model_name: str | None) -> int:
    """根据模型标识估算上下文窗口上限（tokens），用于前端上下文占用展示。"""
    lower = (model_name or "").strip().lower()
    prov = (provider or "").strip().lower()
    if "gemini" in lower:
        return 1_000_000
    if "claude" in lower or prov == "anthropic_compatible":
        return 200_000
    if "kimi-k2" in lower or "kimi-k3" in lower or "moonshot-v1-128k" in lower:
        return 128_000
    if "moonshot-v1-32k" in lower:
        return 32_000
    if "moonshot-v1-8k" in lower:
        return 8_192
    if lower.startswith(("o1", "o3", "o4", "gpt-5")):
        return 200_000
    if "gpt-4.1" in lower:
        return 1_000_000
    if "gpt-4o" in lower or "gpt-4-turbo" in lower:
        return 128_000
    if "deepseek" in lower or prov == "deepseek":
        return 64_000 if "reasoner" in lower or "r1" in lower else 128_000
    if "qwen" in lower or "glm" in lower or "minimax" in lower:
        return 128_000
    return 128_000


def _supports_openai_reasoning_effort(model_name: str, endpoint_url: str | None) -> bool:
    lower = (model_name or "").strip().lower()
    url_lower = str(endpoint_url or "").lower()
    return (
        lower.startswith(("o1", "o3", "o4", "gpt-5"))
        or "gemini-2.5" in lower
        or "gemini-3" in lower
        or "gemini-4" in lower
        or "deepseek-r1" in lower
        or "deepseek-reasoner" in lower
        or "openrouter.ai" in url_lower
    )


def _is_deepseek_compatible(model: str, endpoint_url: str | None) -> bool:
    return "deepseek" in str(model or "").lower() or "deepseek" in str(endpoint_url or "").lower()


def build_llm(
    provider: str,
    selected_model: str,
    api_key: str,
    endpoint_url: str | None = None,
    *,
    thinking_mode: str | None = None,
    reasoning_effort: str | None = None,
    timeout: int | None = None,
    agent: bool = False,
):
    """根据显式协议、模型标识、密钥与服务地址构造统一的 LangChain 兼容模型实例。"""
    output_limit = model_budget(model=selected_model, provider=provider).output
    effective_timeout = timeout or config.LLM_REQUEST_TIMEOUT
    effort = reasoning_effort.strip().lower() if isinstance(reasoning_effort, str) and reasoning_effort.strip() else None
    if effort not in (None, "off", "low", "medium", "high"):
        raise ValueError("reasoning_effort must be off, low, medium, high or None")

    if provider == "moonshot":
        if thinking_mode is not None:
            raise ValueError("thinking_mode is only supported for DeepSeek")
        if endpoint_url:
            from langchain_openai import ChatOpenAI
            if agent:
                from app.services.agent_providers import CompatibleAgentChat as ChatOpenAI

            kwargs: dict = {
                "model": selected_model,
                "api_key": api_key,
                "base_url": endpoint_url,
                "max_retries": 1,
                "max_tokens": output_limit,
                "timeout": effective_timeout,
            }
            if not _model_disallows_custom_temperature(selected_model):
                kwargs["temperature"] = 0.2
            return ChatOpenAI(**kwargs)
        from app.services.moonshot_responses import MoonshotResponses

        return MoonshotResponses(selected_model, api_key, max_output_tokens=output_limit)

    if provider == "anthropic_compatible":
        if thinking_mode is not None:
            raise ValueError("thinking_mode is only supported for DeepSeek")
        from app.services.anthropic_adapter import AnthropicCompatibleChat

        return AnthropicCompatibleChat(
            model=selected_model,
            api_key=api_key,
            endpoint_url=endpoint_url,
            max_tokens=config.LLM_OUTPUT_TOKENS or min(4096, output_limit),
            temperature=0.2,
            timeout=effective_timeout,
            reasoning_effort=effort,
        )

    if provider == "openai_compatible":
        from app.services.model_profiles import normalize_endpoint_url

        normalized_url = (
            normalize_endpoint_url(provider, endpoint_url)
            or endpoint_url
            or getattr(config, "OPENAI_COMPATIBLE_BASE_URL", None)
            or "https://api.openai.com/v1"
        )
        is_deepseek_endpoint = _is_deepseek_compatible(selected_model, normalized_url)
        if thinking_mode is not None and not (is_deepseek_endpoint and thinking_mode == "disabled"):
            raise ValueError("thinking_mode is only supported for DeepSeek")
        from langchain_openai import ChatOpenAI
        if agent:
            from app.services.agent_providers import CompatibleAgentChat as ChatOpenAI

        extra_kwargs: dict = {}
        if agent and urlsplit(normalized_url).hostname in {
            "api.minimax.cn", "api.minimaxi.com", "api.minimax.io",
        }:
            extra_kwargs["stream_usage"] = True
        if is_deepseek_endpoint and (thinking_mode == "disabled" or effort == "off"):
            extra_kwargs["extra_body"] = {"thinking": {"type": "disabled"}}
        elif is_deepseek_endpoint and effort in ("low", "medium", "high"):
            extra_kwargs["extra_body"] = {"thinking": {"type": "enabled"}}
            extra_kwargs["reasoning_effort"] = effort
        elif effort in ("low", "medium", "high") and _supports_openai_reasoning_effort(
            selected_model, normalized_url
        ):
            extra_kwargs["reasoning_effort"] = effort
        if not _model_disallows_custom_temperature(selected_model):
            extra_kwargs["temperature"] = 0.2
        return ChatOpenAI(
            model=selected_model,
            api_key=api_key,
            base_url=normalized_url,
            max_tokens=output_limit,
            max_retries=1,
            timeout=effective_timeout,
            **extra_kwargs,
        )

    from langchain_deepseek import ChatDeepSeek
    if agent:
        from app.services.agent_providers import DeepSeekAgentChat as ChatDeepSeek

    if thinking_mode not in (None, "disabled", "low"):
        raise ValueError("thinking_mode must be disabled, low or None")
    effective_thinking = thinking_mode
    if effective_thinking is None and effort is not None:
        effective_thinking = "disabled" if effort == "off" else effort
    effective_model = (
        config.DEEPSEEK_CHAT_MODEL
        if effective_thinking == "disabled" and str(selected_model or "").strip().lower() == "deepseek-reasoner"
        else selected_model
    )
    if effective_thinking == "disabled":
        thinking_options = {"extra_body": {"thinking": {"type": "disabled"}}}
    elif effective_thinking in ("low", "medium", "high"):
        thinking_options = {
            "extra_body": {"thinking": {"type": "enabled"}},
            "reasoning_effort": effective_thinking,
        }
    else:
        thinking_options = {}
    return ChatDeepSeek(
        model=effective_model,
        max_tokens=output_limit,
        api_key=api_key,
        base_url=endpoint_url or config.DEEPSEEK_BASE_URL,
        temperature=0.2,
        max_retries=1,
        timeout=effective_timeout,
        **thinking_options,
    )


def get_llm(
    model: str | None = None,
    *,
    thinking_mode: str | None = None,
    reasoning_effort: str | None = None,
    agent: bool = False,
):
    """统一的 LLM 工厂：所有调用点都应从这里获取模型实例。"""
    if model is None:
        from app.services.model_profiles import active_model_configuration

        provider, selected_model, api_key, endpoint_url = active_model_configuration()
    elif model == config.MOONSHOT_MODEL:
        provider, selected_model, api_key, endpoint_url = "moonshot", model, config.MOONSHOT_API_KEY, None
    else:
        provider, selected_model, api_key, endpoint_url = "deepseek", model, config.DEEPSEEK_API_KEY, None
    return build_llm(
        provider,
        selected_model,
        api_key,
        endpoint_url,
        thinking_mode=thinking_mode,
        reasoning_effort=reasoning_effort,
        **({"agent": True} if agent else {}),
    )


def get_fast_llm():
    """获取低延迟/省 Token 的结构化提取模型：DeepSeek 显式关闭思考链，其余提供商复用默认配置。"""
    try:
        from app.services.model_profiles import active_model_configuration

        provider, selected_model, _api_key, endpoint_url = active_model_configuration()
    except Exception:
        return get_llm()
    if provider == "deepseek" or (
        provider == "openai_compatible" and _is_deepseek_compatible(selected_model, endpoint_url)
    ):
        return get_llm(thinking_mode="disabled")
    return get_llm()


def estimate_tokens(*texts: str) -> int:
    """未绑定模型的文本采用与请求准入一致的保守估算。"""
    return estimate_text_tokens(*texts)


@contextmanager
def llm_concurrency(check_active: Callable[[], None] | None = None):
    """并发闸门：限制同一时刻的 LLM 调用数，防止触发限流。"""
    if check_active is None:
        _llm_semaphore.acquire()
    else:
        while not _llm_semaphore.acquire(timeout=0.1):
            check_active()
    try:
        if check_active is not None:
            check_active()
        yield
    finally:
        _llm_semaphore.release()


def invoke_safe(llm, messages, *, context: str = ""):
    """在并发闸门内调用 LLM 并打日志。返回 AIMessage 对象。"""
    from app.services.jobs import current_job, ensure_job_active, report_job_progress

    if reason := generation_stop_reason():
        raise RuntimeError(reason)

    _ctx_labels = {
        "graph_gen": "正在生成知识脉络结构…",
        "structured": "正在提取概念与结构化要点…",
        "relation_claims": "正在抽取原文关系证据…",
        "relation_audit": "正在核验关系方向与引文…",
        "react_agent": "正在规划处理步骤…",
    }
    stage_hint = _ctx_labels.get(context, "正在调用模型处理…")

    active_check = ensure_job_active if current_job() is not None else None
    with llm_concurrency(check_active=active_check):
        from app.services.generation_observability import (
            provider_reasoning_tokens,
            provider_usage,
            record_model_call_finished,
            record_model_call_started,
        )

        # Admission must finish before counting an actual provider request.
        if context in _GENERATION_CONTEXTS or context == "ask":
            prompt_tokens = check_messages(llm, messages)
        else:
            items = messages if isinstance(messages, (list, tuple)) else [messages]
            prompt_tokens = model_budget(llm).cost(*(message_text(item) for item in items))
        logger.info("llm.invoke context=%s ~%dtok", context or "-", prompt_tokens)

        job = current_job()
        if job is not None:
            report_job_progress(stage_hint, progress_step=2, job=job)
        call_context = record_model_call_started(job)
        started_ns = time.monotonic_ns()
        response = None
        error = None
        try:
            response = llm.invoke(messages)
            if context in _GENERATION_CONTEXTS:
                reject_truncated(response)
            if job is not None and job.get("_persisted") and job.get("kind") == "graph_generation":
                ensure_job_active(job, completed_step=True)
            return response
        except BaseException as exc:
            error = exc
            if isinstance(exc, Exception):
                record_provider_rejection(exc)
                record_last_llm_error(f"{type(exc).__name__}: {exc}")
            raise
        finally:
            elapsed_ms = max(0, round((time.monotonic_ns() - started_ns) / 1_000_000))
            record_model_call_finished(
                call_context,
                elapsed_ms=elapsed_ms,
                response=response,
                error=error,
            )
            if job is not None:
                usage = provider_usage(response)
                tok = usage["total_tokens"] or 0
                detail = f"单次耗时 {elapsed_ms / 1000:.1f}s" + (f"，{tok} tok" if tok else "")
                if context in _GENERATION_CONTEXTS and response is not None:
                    actual = usage["output_tokens"]
                    detail += f"，输出 {actual if actual is not None else '未报告'} / 请求上限 {model_budget(llm).output} tok"
                    reasoning = provider_reasoning_tokens(response)
                    if reasoning is not None:
                        detail += f"，其中思考 {reasoning} tok"
                if error is None:
                    report_job_progress(
                        stage_hint,
                        progress_step=6,
                        trace_text=f"模型阶段完成（{context or 'llm'}）",
                        trace_detail=detail,
                        tokens_delta=tok,
                        job=job,
                    )
                elif isinstance(error, OutputTruncated):
                    report_job_progress(
                        stage_hint,
                        trace_text="模型输出截断",
                        trace_detail=f"{stop_reason(response)}，{detail}，已丢弃不完整响应",
                        tokens_delta=tok,
                        job=job,
                    )
                elif isinstance(error, Exception):
                    report_job_progress(
                        stage_hint,
                        trace_text=f"模型调用异常（{context or 'llm'}）",
                        trace_detail=f"{type(error).__name__}: {str(error)[:120]}",
                        job=job,
                    )


def invoke_cancellable(
    llm,
    messages,
    *,
    check_active: Callable[[], None],
    context: str = "",
):
    """Invoke an async-capable model and cancel its in-flight request cooperatively.

    The synchronous job runner owns a worker thread, so running the provider's
    async client here gives the job's cancellation flag a chance to cancel the
    underlying HTTP operation instead of waiting for its full provider timeout.
    """
    prompt_tokens = check_messages(llm, messages)
    async_invoke = getattr(llm, "ainvoke", None)
    if not callable(async_invoke):
        raise TypeError("可取消问答要求模型实现 ainvoke")

    logger.info("llm.ainvoke context=%s ~%dtok", context or "-", prompt_tokens)

    async def run() -> object:
        task = asyncio.create_task(async_invoke(messages))
        try:
            while not task.done():
                check_active()
                await asyncio.wait({task}, timeout=0.1)
            check_active()
            return task.result()
        except BaseException:
            task.cancel()
            with suppress(BaseException):
                await task
            raise

    with llm_concurrency(check_active=check_active):
        response = asyncio.run(run())
        if context in _GENERATION_CONTEXTS:
            reject_truncated(response)
        return response


def _valid_selection(key: str, value: object) -> bool:
    """Check whole selector arrays before their callers resolve IDs and evidence."""
    if key == "ids" and type(value) is int:
        return True  # Single row shorthand supported by evidence_selection.
    if key == "order" and isinstance(value, str):
        return bool(value.strip())  # hierarchical_reduce also accepts "P1 P2".
    if not isinstance(value, list):
        return False
    for item in value:
        if key == "ids" and isinstance(item, list) and len(item) == 1:
            item = item[0]
        if key in ("ids", "order") and type(item) is int:
            continue
        if not isinstance(item, str) or not item.strip():
            return False
    return True


def _parse_structured(text: str, array_key: str | None = None) -> dict | None:
    """Consume the entire response. Never promote a nested object from a broken envelope."""
    raw = (text or "").strip()
    if raw.startswith("```") and raw.endswith("```"):
        raw = raw[3:-3].strip()
        if raw[:4].lower() == "json":
            raw = raw[4:].strip()
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        if not raw.startswith("["):
            return None
        label, end, rest = raw.partition("]")
        try:
            # A label like [说明] fails at the first item. A real JSON array
            # followed by another value fails later and must stay invalid.
            if exc.pos == 1 and end and label[1:].isalpha() and rest.lstrip().startswith("{"):
                parsed = json.loads(rest)
            elif array_key == "quotes" and "\n" in raw:
                rows = [json.loads(line) for line in raw.split("\n")]
                if not all(isinstance(row, list) and len(row) == 1 for row in rows):
                    return None
                parsed = [row[0] for row in rows]
            else:
                return None
        except json.JSONDecodeError:
            return None
    if isinstance(parsed, list) and array_key:
        parsed = {array_key: parsed}
    if not isinstance(parsed, dict):
        return None
    for key in ("quotes", "ids", "order"):
        if key in parsed and not _valid_selection(key, parsed[key]):
            return None
    return parsed


def _extract_json_object(text: str) -> dict | None:
    return _parse_structured(text)


def invoke_structured(
    prompt: str,
    llm=None,
    retries: int = 1,
    *,
    array_key: str | None = None,
) -> dict | None:
    """Parse an object. Only opt-in selectors also accept a complete array."""
    from langchain_core.messages import HumanMessage
    from app.services.jobs import JobCancelled, JobTimeout

    current = llm
    for _ in range(max(1, retries)):
        if generation_stop_reason():
            return None
        if current is None:
            current = get_llm()
        try:
            response = invoke_safe(current, [HumanMessage(content=prompt)], context="structured")
            data = _parse_structured(message_text(response), array_key)
            if data is not None:
                return data
            record_last_llm_error("模型未返回符合约定的完整 JSON")
        except (JobCancelled, JobTimeout, BudgetExceeded):
            raise
        except Exception as exc:
            record_provider_rejection(exc)
            if reason := generation_stop_reason():
                record_last_llm_error(reason)
                return None
            record_last_llm_error(f"{type(exc).__name__}: {exc}")
            logger.warning("invoke_structured failed (attempt %d): %s", _, exc)
            continue
    return None
