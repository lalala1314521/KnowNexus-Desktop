"""The paid frozen-set runner must respect its explicit sample selection."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from langchain_core.messages import AIMessage

from app.services.knowledge_eval import DEFAULT_DATASET
from app.services.knowledge_kimi_eval import run
from app.services.knowledge_production_eval import run as run_production
from app.services.llm import get_llm


class KnowledgeModelEvalTest(unittest.TestCase):
    def setUp(self):
        # Selection is independent of the historical paid evaluation's frozen prompt.
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.prompt = Path(directory.name) / "selection-test.txt"
        self.prompt.write_text("Selection fixture: {source}", encoding="utf-8")

    def test_deepseek_probe_only_invokes_selected_sample(self):
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "测试",
            "key_points": [],
            "nodes": [],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        }
        response = AIMessage(
            content=json.dumps(contract, ensure_ascii=False),
            response_metadata={"model_name": "deepseek-flash", "token_usage": {"total_tokens": 7}},
        )
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "probe.json"
            with patch("app.services.knowledge_kimi_eval.get_llm") as get_llm, patch(
                "app.services.knowledge_kimi_eval.invoke_safe", return_value=response
            ) as invoke:
                result = run(DEFAULT_DATASET, self.prompt, output, "deepseek-flash", limit=1, sample_ids={"ke-03"})
            get_llm.assert_called_once_with("deepseek-flash")
            invoke.assert_called_once()
            self.assertEqual([sample["sample_id"] for sample in result["samples"]], ["ke-03"])
            self.assertEqual(result["provider"], "DeepSeek Chat Completions API")
            self.assertEqual(result["samples"][0]["response_model"], "deepseek-flash")
            self.assertEqual(result["samples"][0]["usage"]["total_tokens"], 7)

    def test_unknown_sample_is_rejected_before_model_creation(self):
        with tempfile.TemporaryDirectory() as directory, patch(
            "app.services.knowledge_kimi_eval.get_llm"
        ) as get_llm:
            with self.assertRaisesRegex(ValueError, "未知样本ID"):
                run(DEFAULT_DATASET, self.prompt, Path(directory) / "probe.json", "deepseek-flash", sample_ids={"ke-99"})
            get_llm.assert_not_called()

    def test_explicit_deepseek_cost_mode_does_not_change_default_factory(self):
        with patch("langchain_deepseek.ChatDeepSeek") as chat:
            get_llm("deepseek-flash", thinking_mode="disabled")
            self.assertEqual(chat.call_args.kwargs["extra_body"], {"thinking": {"type": "disabled"}})
            chat.reset_mock()
            get_llm("deepseek-flash")
            self.assertNotIn("extra_body", chat.call_args.kwargs)

    def test_production_probe_records_real_generation_call_without_saving(self):
        response = AIMessage(content="raw generation", response_metadata={"model_name": "deepseek-flash"})
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "production.json"

            def generate(content, *, llm):
                llm.invoke([content])
                return {"graph_markdown": "# Material", "knowledge_contract": {}, "long_text_tier": "S"}

            with patch("app.services.knowledge_production_eval.get_llm") as get_llm, patch(
                "app.services.knowledge_production_eval.generate_graph_fields", side_effect=generate
            ) as generator:
                get_llm.return_value.invoke.return_value = response
                result = run_production(DEFAULT_DATASET, output, sample_ids={"ke-04"})
            get_llm.assert_called_once_with("deepseek-flash", thinking_mode="disabled")
            generator.assert_called_once()
            self.assertEqual([item["sample_id"] for item in result["samples"]], ["ke-04"])
            self.assertEqual(result["samples"][0]["responses"][0]["raw_text"], "raw generation")


if __name__ == "__main__":
    unittest.main()
