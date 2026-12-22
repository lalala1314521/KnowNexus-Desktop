"""Capability tiers for selecting generation prompts and output limits."""

from __future__ import annotations

import os
import re
from typing import Literal


ModelTier = Literal["compact", "standard"]

_PARAMETER_SIZE = re.compile(r"(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*b(?![a-z0-9])")
_STANDARD_FAMILY = re.compile(
    r"^(?:deepseek[-_.:]|gpt[-_.:]|chatgpt[-_.:]|o[134](?:[-_.:]|$)|"
    r"claude[-_.:]|gemini[-_.:]|moonshot[-_.:]|kimi[-_.:])"
)
_QWEN_CLOUD_MODEL = re.compile(r"^qwen-(?:max|plus)(?:[-_.:]|$)")


def classify_model_tier(llm: object | None, *, override: str | None = None) -> ModelTier:
    """Classify a model identifier or LLM object without reading configuration."""
    normalized_override = (override or "").strip().lower()
    if normalized_override == "compact":
        return "compact"
    if normalized_override == "standard":
        return "standard"

    model_name = llm if isinstance(llm, str) else ""
    if not model_name:
        for attribute in ("model_name", "model", "model_id"):
            value = getattr(llm, attribute, None)
            if isinstance(value, str) and value.strip():
                model_name = value
                break

    name = re.split(r"[/\\]", model_name.strip().lower())[-1]
    size_match = _PARAMETER_SIZE.search(name)
    size = float(size_match[1]) if size_match else None
    if size is not None and size <= 9:
        return "compact"
    if _STANDARD_FAMILY.match(name) or _QWEN_CLOUD_MODEL.match(name):
        return "standard"
    if name.startswith("qwen") and size is not None and size >= 14:
        return "standard"
    return "compact"


def model_tier(llm: object | None, *, override: str | None = None) -> ModelTier:
    """Apply an explicit override or the deployment's LLM_CAPABILITY_TIER."""
    if override is None:
        override = os.environ.get("LLM_CAPABILITY_TIER")
    return classify_model_tier(llm, override=override)
