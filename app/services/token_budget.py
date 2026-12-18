"""Local prompt admission control. Never fetch a tokenizer or send a probe."""
from dataclasses import asdict, dataclass

from app.config import config


class BudgetExceeded(ValueError):
    """The complete request cannot fit without dropping required material."""


class OutputTruncated(BudgetExceeded):
    """The provider stopped mid-response. Never parse or reuse the partial payload."""


def _positive(value) -> int:
    return value if type(value) is int and value > 0 else 0


@dataclass(frozen=True)
class TokenBudget:
    window: int
    output: int
    margin: int

    @property
    def input_limit(self) -> int:
        return self.window - self.output - self.margin

    def report(self) -> dict:
        return {**asdict(self), "input_limit": self.input_limit, "counter": "utf8_bytes_v1"}

    @staticmethod
    def cost(*texts: str) -> int:
        # Conservative for byte-fallback tokenizers, including mixed CJK/code.
        # Charge chat framing separately, even when the message is empty.
        return 16 + sum(16 + len(text.encode("utf8")) for text in texts)

    def fits(self, *texts: str) -> bool:
        return self.cost(*texts) <= self.input_limit

    def require(self, *texts: str) -> None:
        if not self.fits(*texts):
            raise BudgetExceeded(
                f"提示词预算不足（保守估算 {self.cost(*texts)}，可用 {self.input_limit}，"
                f"输出预留 {self.output} Token），请减少附加信息或调整模型窗口"
            )

    def window_size(self, template: str, content: str, ceiling: int) -> int:
        """Keep existing character boundaries when even the densest window fits."""
        room = self.input_limit - self.cost(template)
        if room < 4:
            raise BudgetExceeded("模型窗口不足以容纳提取指令与正文，请增大上下文窗口或减少输出预留")
        width = len(max(content, default=" ").encode("utf8"))
        return min(ceiling, room // width)


def model_budget(llm=None, *, model: str = "", provider: str = "") -> TokenBudget:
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
    return TokenBudget(window, output, max(128, window // 32))


def check_messages(llm, messages) -> None:
    items = messages if isinstance(messages, (tuple, list)) else [messages]
    model_budget(llm).require(*(str(getattr(item, "content", item)) for item in items))


def reject_truncated(response) -> None:
    meta = getattr(response, "response_metadata", None)
    if isinstance(meta, dict):
        reason = str(meta.get("finish_reason") or meta.get("stop_reason") or "").lower()
        if reason in {"length", "max_tokens", "max_output_tokens", "model_context_window_exceeded"}:
            raise OutputTruncated("模型响应因 Token 上限被截断，已拒绝使用不完整的生成结果")
