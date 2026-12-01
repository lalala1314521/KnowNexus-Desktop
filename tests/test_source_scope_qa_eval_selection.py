from __future__ import annotations

from contextlib import redirect_stderr
from io import StringIO
import runpy
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch


_runner = runpy.run_path(
    str(Path(__file__).with_name("run_source_scope_qa_eval.py")),
    run_name="source_scope_qa_eval_selection_test",
)
select_qa_questions = _runner["select_qa_questions"]
run_summary = _runner["_run_summary"]
main = _runner["main"]


class SourceScopeQuestionSelectionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.first = {
            "id": "q-one",
            "source_sample_ids": ["sample-one"],
            "evidence": [{"source_sample_id": "sample-one", "quote": "first gold"}],
        }
        self.second = {
            "id": "q-two",
            "source_sample_ids": ["sample-two"],
            "evidence": [{"source_sample_id": "sample-two", "quote": "second gold"}],
        }
        self.qa = {"annotation_status": "reviewed", "queries": [self.first, self.second]}

    def test_unspecified_selection_preserves_full_fixture_order(self) -> None:
        selected_qa, selection = select_qa_questions(self.qa, None)

        self.assertEqual(selected_qa["queries"], [self.first, self.second])
        self.assertEqual(selection["selection_mode"], "full_fixture_default")
        self.assertEqual(selection["selected_question_ids"], ["q-one", "q-two"])
        self.assertEqual(selection["full_question_ids"], ["q-one", "q-two"])
        self.assertEqual(selection["selected_question_count"], 2)
        self.assertEqual(selection["full_question_count"], 2)
        self.assertFalse(selection["is_partial"])

    def test_explicit_selection_keeps_exact_gold_and_source_scope(self) -> None:
        selected_qa, selection = select_qa_questions(self.qa, ["q-two"])

        self.assertEqual(selected_qa["queries"], [self.second])
        self.assertIs(selected_qa["queries"][0], self.second)
        self.assertEqual(selected_qa["queries"][0]["source_sample_ids"], ["sample-two"])
        self.assertEqual(selected_qa["queries"][0]["evidence"], self.second["evidence"])
        self.assertEqual(selection["selected_question_ids"], ["q-two"])
        self.assertEqual(selection["full_question_ids"], ["q-one", "q-two"])
        self.assertEqual(selection["selected_question_count"], 1)
        self.assertEqual(selection["full_question_count"], 2)
        self.assertTrue(selection["is_partial"])

    def test_unknown_question_id_is_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "unknown --question-id"):
            select_qa_questions(self.qa, ["q-missing"])

    def test_empty_and_duplicate_selections_are_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "at least one"):
            select_qa_questions(self.qa, [])
        with self.assertRaisesRegex(ValueError, "non-empty exact IDs"):
            select_qa_questions(self.qa, [""])
        with self.assertRaisesRegex(ValueError, "duplicate --question-id"):
            select_qa_questions(self.qa, ["q-one", "q-one"])

    def test_partial_summary_uses_selected_denominator_without_claiming_full_completion(self) -> None:
        _selected_qa, selection = select_qa_questions(self.qa, ["q-two"])

        summary = run_summary(selection, responses_received=1)

        self.assertEqual(summary["selected_question_ids"], ["q-two"])
        self.assertEqual(summary["full_question_ids"], ["q-one", "q-two"])
        self.assertEqual(summary["selected_question_denominator"], 1)
        self.assertEqual(summary["full_fixture_question_denominator"], 2)
        self.assertEqual(summary["response_denominator"], 1)
        self.assertTrue(summary["partial_selection"])
        self.assertFalse(summary["full_fixture_completed"])
        self.assertFalse(summary["answer_quality_scored"])
        self.assertTrue(summary["not_a_quality_pass"])

    def test_semantic_retrieval_rejects_question_id_before_runtime(self) -> None:
        runtime_names = (
            "validate_output_path",
            "load_and_validate_fixtures",
            "_isolated_config",
            "validate_semantic_manifest",
            "run_semantic_retrieval",
        )
        runtime_mocks = {name: Mock() for name in runtime_names}
        arguments = [
            "run_source_scope_qa_eval.py",
            "--semantic-retrieval-only",
            "--question-id",
            "q-one",
            "--semantic-model-dir",
            "unused-model-path",
            "--semantic-manifest",
            "unused-manifest-path",
            "--semantic-manifest-sha256",
            "unused-manifest-hash",
        ]
        stderr = StringIO()

        with patch.object(sys, "argv", arguments):
            with patch.dict(main.__globals__, runtime_mocks):
                with redirect_stderr(stderr):
                    with self.assertRaises(SystemExit) as error:
                        main()

        self.assertEqual(error.exception.code, 2)
        self.assertIn("--question-id is only valid with --prepare, --preflight, or --run", stderr.getvalue())
        for runtime_mock in runtime_mocks.values():
            runtime_mock.assert_not_called()


if __name__ == "__main__":
    unittest.main()
