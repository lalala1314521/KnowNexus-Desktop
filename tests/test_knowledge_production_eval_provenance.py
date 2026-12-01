"""Isolated provenance and failure-safety checks; never invoke a real provider."""

import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

os.environ["PYTHON_DOTENV_DISABLED"] = "1"

from app.services import knowledge_production_eval as runner


class ProductionEvalProvenanceTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.dataset_path = self.root / "dataset.json"
        self.dataset_path.write_text("synthetic", encoding="utf-8")
        self.output = self.root / "output.json"
        self.dataset = {"dataset_id": "synthetic", "samples": [
            {"id": "one", "source_text": "source", "source_sha256": "source-hash"},
            {"id": "two", "source_text": "other", "source_sha256": "other-hash"},
        ]}
        self.binding = {"version": 1, "dataset_sha256": "dataset", "source_sha256": {"file": "hash"},
                        "prompt_sha256": {"prompt": "hash"}, "requested_model": "deepseek-flash",
                        "thinking_mode": "disabled", "path_mode": "production"}
        self.real_binding = runner._binding
        for name, value in (("load_dataset", self.dataset), ("validate_dataset", []), ("_binding", self.binding)):
            mocker = patch.object(runner, name, return_value=value)
            mocker.start()
            self.addCleanup(mocker.stop)

    def test_request_persisted_before_call_and_completed_resume_is_untouched(self):
        class Model:
            temperature = 0.2

            def invoke(inner, messages):
                saved = json.loads(self.output.read_text(encoding="utf-8"))
                request = saved["samples"][0]["responses"][0]
                self.assertEqual(request["status"], "started")
                self.assertEqual(request["messages"], [{"role": "human", "content": "source"}])
                return SimpleNamespace(content="answer", response_metadata={
                    "model_name": "actual-model", "finish_reason": "stop",
                    "token_usage": {"prompt_tokens": 4, "completion_tokens": 3, "total_tokens": 7,
                                    "provider_private": "secret"},
                })

        def generate(content, *, llm):
            llm.invoke([content])
            return {"knowledge_contract": {}}

        with patch.object(runner, "get_llm", return_value=Model()), \
             patch.object(runner, "generate_graph_fields", side_effect=generate), \
             patch.object(runner, "validate_knowledge_contract", return_value=({}, [])):
            result = runner.run(self.dataset_path, self.output, sample_ids={"one"})
            self.assertEqual(result["run_status"], "completed")
            request = result["samples"][0]["responses"][0]
            self.assertEqual((request["temperature"], request["requested_model"]), (0.2, "deepseek-flash"))
            self.assertEqual((request["model"], request["finish_reason"]), ("actual-model", "stop"))
            self.assertEqual(request["usage"], {"prompt_tokens": 4, "completion_tokens": 3, "total_tokens": 7})
            self.assertNotIn("secret", self.output.read_text(encoding="utf-8"))
            before = self.output.read_bytes()
            runner.run(self.dataset_path, self.output, sample_ids={"one"})
            self.assertEqual(self.output.read_bytes(), before)

    def test_failure_keeps_request_and_type_without_exception_text(self):
        class Model:
            def invoke(self, messages):
                raise RuntimeError("secret-value")

        def generate(content, *, llm):
            llm.invoke([content])

        with patch.object(runner, "get_llm", return_value=Model()), \
             patch.object(runner, "generate_graph_fields", side_effect=generate):
            result = runner.run(self.dataset_path, self.output, sample_ids={"one"})
        self.assertEqual(result["run_status"], "failed")
        request = result["samples"][0]["responses"][0]
        self.assertEqual((request["status"], request["error_type"], request["temperature"]),
                         ("failed", "RuntimeError", "unknown"))
        self.assertNotIn("secret-value", self.output.read_text(encoding="utf-8"))

    def test_legacy_or_changed_binding_rejected_before_model(self):
        for previous in ({"samples": []}, {"binding": {"version": 0}, "samples": []},
                         {"binding": self.binding, "samples": [{"sample_id": "one", "status": "completed"}]}):
            self.output.write_text(json.dumps(previous), encoding="utf-8")
            before = self.output.read_bytes()
            with patch.object(runner, "get_llm") as model, self.assertRaises(ValueError):
                runner.run(self.dataset_path, self.output)
            model.assert_not_called()
            self.assertEqual(self.output.read_bytes(), before)

    def test_changed_source_cannot_complete(self):
        changed = {**self.binding, "source_sha256": {"file": "changed"}}
        with patch.object(runner, "_binding", side_effect=[self.binding, changed, changed]), \
             patch.object(runner, "get_llm", return_value=SimpleNamespace(invoke=lambda messages: SimpleNamespace(content="ok"))), \
             patch.object(runner, "generate_graph_fields", side_effect=lambda content, llm: (llm.invoke([content]), {"knowledge_contract": {}})[1]), \
             patch.object(runner, "validate_knowledge_contract", return_value=({}, [])):
            result = runner.run(self.dataset_path, self.output)
        self.assertEqual(result["run_status"], "source_changed")
        self.assertNotEqual(result["samples"][0]["status"], "completed")
        self.assertEqual([item["sample_id"] for item in result["samples"]], ["one"])

    def test_empty_selection_rejected_before_model(self):
        with patch.object(runner, "get_llm") as model, self.assertRaises(ValueError):
            runner.run(self.dataset_path, self.output, sample_ids=set())
        model.assert_not_called()
        self.assertFalse(self.output.exists())

    def test_resume_rejects_duplicate_unknown_or_wrong_source(self):
        valid = {"sample_id": "one", "source_sha256": "source-hash", "status": "completed",
                 "binding_after": self.binding}
        invalid_sets = ([valid, valid], [{**valid, "sample_id": "unknown"}],
                        [{**valid, "source_sha256": "incorrect"}])
        for samples in invalid_sets:
            self.output.write_text(json.dumps({"binding": self.binding, "binding_after": self.binding,
                                               "samples": samples}), encoding="utf-8")
            original = self.output.read_bytes()
            with patch.object(runner, "get_llm") as model, self.assertRaises(ValueError):
                runner.run(self.dataset_path, self.output)
            model.assert_not_called()
            self.assertEqual(self.output.read_bytes(), original)

    def test_provider_default_preserves_factory_default_and_request_provenance(self):
        model = SimpleNamespace(temperature=0.2, invoke=lambda messages: SimpleNamespace(content="ok"))

        def generate(content, *, llm):
            llm.invoke([content])
            return {"knowledge_contract": {}}

        with patch.object(runner, "_binding", wraps=self.real_binding) as binding_mock, \
             patch.object(runner, "get_llm", return_value=model) as factory, \
             patch.object(runner, "generate_graph_fields", side_effect=generate), \
             patch.object(runner, "validate_knowledge_contract", return_value=({}, [])):
            result = runner.run(self.dataset_path, self.output, thinking_mode="provider_default", sample_ids={"one"})
        factory.assert_called_once_with("deepseek-flash", thinking_mode=None)
        self.assertTrue(all(call.args[2] == "provider_default" for call in binding_mock.call_args_list))
        self.assertEqual(result["binding"]["thinking_mode"], "provider_default")
        request = result["samples"][0]["responses"][0]
        self.assertEqual(request["thinking_mode"], "provider_default")
        self.assertEqual(request["temperature"], 0.2)
        self.assertEqual(request["temperature_source"], "client_requested")
        self.assertEqual(request["effective_temperature"], "unknown")


if __name__ == "__main__":
    unittest.main()
