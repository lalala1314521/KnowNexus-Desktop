"""Capability classification and its effect on graph cache keys."""

import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.services.generation_cache import build_cache_key
from app.services.model_tier import classify_model_tier, model_tier


class CacheModel:
    model_name = "qwen3:8b"

    def generation_cache_identity(self):
        return {
            "provider": "test",
            "model": self.model_name,
            "endpoint": "http://localhost:11434/v1",
            "options": {},
        }


class GenerationModelTierTest(unittest.TestCase):
    def test_small_and_unrecognized_models_use_compact(self):
        for model in (
            None,
            object(),
            "private-model",
            "qwen3:8b",
            "qwen:latest",
            "qwen3:12b",
            "deepseek-r1:7b",
            "deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B",
            "publisher/Qwen3-8.8B-Q4_K_M.gguf",
            r"models\DeepSeek-R1-9B.Q4_K_M.gguf",
            "gpt-oss:8b",
            "llama3.2:latest",
            "phi3:mini",
            "gemma3:latest",
        ):
            with self.subTest(model=model):
                self.assertEqual(classify_model_tier(model), "compact")

    def test_standard_models(self):
        for model in (
            "deepseek-chat",
            "deepseek-reasoner",
            "openai/gpt-4o",
            "o3-mini",
            "anthropic/claude-sonnet-4",
            "google/gemini-2.5-pro",
            "moonshot-v1-32k",
            "kimi-k2-0905-preview",
            "Qwen/Qwen3-14B",
            "Qwen/Qwen3-30B-A3B",
            "qwen-plus",
        ):
            with self.subTest(model=model):
                self.assertEqual(classify_model_tier(model), "standard")

    def test_llm_model_attributes_and_override(self):
        llm = SimpleNamespace(model_name="  ", model="gemini-2.5-pro")
        self.assertEqual(classify_model_tier(llm), "standard")
        with patch.dict(os.environ, {"LLM_CAPABILITY_TIER": " STANDARD "}):
            self.assertEqual(classify_model_tier(CacheModel()), "compact")
            self.assertEqual(model_tier(CacheModel()), "standard")
            self.assertEqual(model_tier(llm, override="compact"), "compact")
        with patch.dict(os.environ, {"LLM_CAPABILITY_TIER": "invalid"}):
            self.assertEqual(model_tier(CacheModel()), "compact")

    def test_cache_uses_the_effective_capability_tier(self):
        arguments = {
            "content": "Example source",
            "source_id": None,
            "source_version_id": None,
            "supplementary_info": "",
            "output_format": "mermaid",
            "selected_chapters": None,
            "learning_goal": "",
            "generation_depth": "",
            "model": CacheModel(),
            "pipeline_fingerprint": "a" * 64,
        }
        with patch.dict(os.environ, {"LLM_CAPABILITY_TIER": "compact"}):
            compact_key, compact_error = build_cache_key(**arguments)
        with patch.dict(os.environ, {"LLM_CAPABILITY_TIER": "standard"}):
            standard_key, standard_error = build_cache_key(**arguments)
            fixed_key, fixed_error = build_cache_key(**arguments, capability_tier="compact")

        self.assertEqual((compact_error, standard_error, fixed_error), ("", "", ""))
        self.assertIsNotNone(compact_key)
        self.assertIsNotNone(standard_key)
        self.assertNotEqual(compact_key, standard_key)
        self.assertEqual(fixed_key, compact_key)
