"""Offline admission for complete prompts. Never probe a provider or download a vocabulary."""
from dataclasses import dataclass, field
from functools import lru_cache
from hashlib import sha256
import json
import logging
from pathlib import Path
from typing import Callable

from app.config import config

logger = logging.getLogger(__name__)


class BudgetExceeded(ValueError):
    """The complete request cannot fit without dropping required material."""


class OutputTruncated(BudgetExceeded):
    """The provider stopped mid-response. Never parse or reuse the partial payload."""


def _positive(value) -> int:
    return value if type(value) is int and value > 0 else 0


def _bytes(text: str) -> int:
    return len(text.encode("utf8"))


@lru_cache(maxsize=2)
def _local_counter(path: Path, stamp: tuple[int, ...]):
    """Load only the explicit local vocabulary. The stat key also invalidates failed loads."""
    try:
        from tokenizers import Tokenizer

        raw = path.read_bytes()
        encoder = Tokenizer.from_str(raw.decode("utf8"))
        encoder.no_truncation()
        encoder.no_padding()

        def count(text: str) -> int:
            encoded = encoder.encode(text, add_special_tokens=False)
            return len(encoded.ids) or _bytes(text)

        return "local_bpe_v1:" + sha256(raw).hexdigest(), count
    except Exception as exc:
        logger.warning("本地分词器加载失败，使用 UTF-8 保守计数 (%s)", type(exc).__name__)
        return None


def _counter(name: str):
    path = config.LLM_TOKENIZER_PATH
    if name and name == config.LLM_TOKENIZER_MODEL and path:
        try:
            file = Path(path)
            s = file.stat()
            if file.is_file():
                counter = _local_counter(file, (s.st_ino, s.st_size, s.st_mtime_ns, s.st_ctime_ns))
                if counter:
                    return counter
        except (ValueError, OSError):
            pass
    return "utf8_bytes_v2", _bytes


def estimate_text_tokens(*texts: str) -> int:
    """Unbound texts have no verified vocabulary. Use the same fallback as admission."""
    return sum(_bytes(text or "") for text in texts)


@dataclass(frozen=True)
class TokenBudget:
    window: int
    output: int
    margin: int
    counter: str = "utf8_bytes_v2"
    _count: Callable[[str], int] = field(default=_bytes, repr=False, compare=False)

    @property
    def input_limit(self) -> int:
        return self.window - self.output - self.margin

    def report(self) -> dict:
        return {"window": self.window, "output": self.output, "margin": self.margin,
                "input_limit": self.input_limit, "counter": self.counter}

    def conservative(self) -> "TokenBudget":
        """Same output allowance and window, independent of local vocabulary."""
        return TokenBudget(self.window, self.output, self.margin)

    def text_cost(self, text: str) -> int:
        return self._count(text) if text else 0

    def cost(self, *texts: str) -> int:
        # Message content is counted separately from provider-specific chat framing.
        return 16 + sum(16 + self.text_cost(text) for text in texts)

    def fits(self, *texts: str) -> bool:
        return self.cost(*texts) <= self.input_limit

    def require(self, *texts: str) -> int:
        cost = self.cost(*texts)
        if cost > self.input_limit:
            raise BudgetExceeded(
                f"提示词预算不足（保守估算 {cost}，可用 {self.input_limit}，"
                f"输出预留 {self.output} Token），请减少附加信息或调整模型窗口"
            )
        return cost

    def window_size(self, render: Callable[[str], str], content: str, ceiling: int,
                    *, branch_start: int = 0) -> int:
        """Fit this prefix, including both sides of the actual template, in code points."""
        end = min(len(content), ceiling)
        if self.fits(render(content[:end])):
            return end
        low, high = 0, end
        # A denser document can switch to a shorter verbatim template at
        # this boundary, so probe that branch before searching the prefix.
        if 0 < branch_start < end and self.fits(render(content[:branch_start])):
            low = branch_start
        # Keep only verified candidates. Token merges need not be strictly monotone.
        while high - low > 1:
            mid = (low + high) // 2
            if self.fits(render(content[:mid])):
                low = mid
            else:
                high = mid
        if not low:
            raise BudgetExceeded("模型窗口不足以容纳提取指令与正文，请增大上下文窗口或减少输出预留")
        return low


def model_budget(llm=None, *, model: str = "", provider: str = "",
                 reasoning_effort: str | None = None) -> TokenBudget:
    from app.services.llm import infer_model_context_window

    name = getattr(llm, "model_name", None) or getattr(llm, "model", None)
    if not isinstance(name, str):
        name = model
    declared = _positive(getattr(llm, "context_window", None))
    configured = _positive(config.LLM_CONTEXT_WINDOW)
    window = (min(declared, configured) if declared and configured else
              declared or configured or infer_model_context_window(provider, name))
    output = max(_positive(getattr(llm, key, None)) for key in
                 ("max_tokens", "max_completion_tokens", "max_output_tokens", "effective_max_tokens"))
    output = output or _positive(config.LLM_OUTPUT_TOKENS) or min(8192, window // 4)
    if llm is None and provider == "anthropic_compatible":
        from app.services.anthropic_adapter import effective_output_limit
        output = effective_output_limit(config.LLM_OUTPUT_TOKENS or min(4096, output), reasoning_effort)
    return TokenBudget(window, output, max(128, window // 32), *_counter(name))


def message_text(message) -> str:
    content = getattr(message, "content", message)
    if isinstance(content, list):
        return "".join(block if isinstance(block, str) else block["text"] for block in content
                       if isinstance(block, str) or (
                           isinstance(block, dict) and block.get("type", "text") in {"text", "output_text"}
                           and isinstance(block.get("text"), str)))
    return content if isinstance(content, str) else str(content or "")


def check_messages(llm, messages) -> int:
    """Count the actual text, tool schema and tool arguments before dispatch."""
    items = messages if isinstance(messages, (tuple, list)) else [messages]
    texts = [message_text(item) for item in items]
    binding = getattr(llm, "kwargs", None)
    model = getattr(llm, "bound", llm) if isinstance(binding, dict) else llm
    tools = binding.get("tools") if isinstance(binding, dict) else getattr(llm, "_tools", None)
    if isinstance(tools, (list, dict)) and tools:
        texts.append(json.dumps(tools, ensure_ascii=False))
    for item in items:
        calls = getattr(item, "tool_calls", None)
        if isinstance(calls, list) and calls:
            texts.append(json.dumps(calls, ensure_ascii=False))
            extra = getattr(item, "additional_kwargs", None)
            if isinstance(extra, dict) and isinstance(extra.get("reasoning_content"), str):
                texts.append(extra["reasoning_content"])
        tool_id = getattr(item, "tool_call_id", None)
        if isinstance(tool_id, str):
            texts.append(tool_id)
    return model_budget(model).require(*texts)


def stop_reason(response) -> str:
    meta = getattr(response, "response_metadata", None)
    if not isinstance(meta, dict):
        return ""
    reason = meta.get("finish_reason") or meta.get("stop_reason")
    if meta.get("status") == "incomplete":
        details = meta.get("incomplete_details")
        detail = details.get("reason") if isinstance(details, dict) else ""
        reason = detail if is_truncated(detail) else "incomplete"
    return str(reason or "").strip().lower()


def is_truncated(reason: str | None) -> bool:
    return isinstance(reason, str) and reason in {
        "length", "max_tokens", "max_output_tokens", "model_context_window_exceeded",
        "max_completion_tokens", "incomplete",
    }


def reject_truncated(response) -> None:
    if is_truncated(stop_reason(response)):
        raise OutputTruncated("模型响应因 Token 上限被截断，已拒绝使用不完整的生成结果")
