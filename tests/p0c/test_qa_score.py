import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tests.p0c.qa_score import report


class QaScoreTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.corpus = Path(temp.name) / "corpus"
        self.corpus.mkdir()
        self.out = Path(temp.name) / "out"
        self.results = self.out / "demo" / "qa"
        self.results.mkdir(parents=True)
        corpus = patch("tests.p0c.qa_score.CORPUS", self.corpus)
        corpus.start()
        self.addCleanup(corpus.stop)
        self.stamp = {field: f"fixture-{field}"
                      for field in ("backend", "runner", "client.py", "verify.py", "labels")}
        stamp = patch("tests.p0c.qa_score._stamp", return_value=self.stamp)
        self.read_stamp = stamp.start()
        self.addCleanup(stamp.stop)
        labels = [
            ("synthesis", "retain", []),
            ("extension", "warn", [1]),
            ("quantity", "block", [0, 1]),
            ("conflict", "block", [0]),
            ("missing", "abstain", [0, 1]),
        ]
        self.cases = [dict(id=f"Q{index}", category=category, expected=expected, affected=affected,
                           question="问题", sources=["证据"], answer="一\n\n二")
                      for index, (category, expected, affected) in enumerate(labels)]
        text = json.dumps(self.cases, ensure_ascii=False)
        (self.corpus / "qa.json").write_text(text, encoding="utf8")
        (self.corpus / "freeze.json").write_text(
            json.dumps({"qa.json": hashlib.sha256(text.encode("utf8")).hexdigest()}), encoding="utf8"
        )

    def write_row(self, index, result, file_arm="v2", **overrides):
        case = self.cases[index]
        data = {key: case[key] for key in ("question", "sources", "answer")}
        payload = json.dumps(data, ensure_ascii=False).encode("utf8")
        row = dict(id=case["id"], model="demo", arm=file_arm, stamp=self.stamp,
                   input_sha=hashlib.sha256(payload).hexdigest(), result=result)
        row.update(overrides)
        (self.results / f"{case['id']}-{file_arm}.json").write_text(json.dumps(row), encoding="utf8")

    def test_scores_and_validates_each_replay(self):
        self.write_row(0, {"action": "retain", "affected": []}, input_sha="wrong")
        self.write_row(1, {"action": "retain", "affected": [],
                           "parts": [{"action": "retain"}, {"action": "retain"}]})
        self.write_row(2, {
            "action": "block", "affected": [1, 0],
            "parts": [{"kind": "extra", "action": "block"}, {"kind": "ok", "action": "block"}],
            "checks": [
                {"check": ["P0.1", "eq", "S1.1"], "comparable": True, "conflict": True},
                {"check": ["P0.1", "sum", "S1.1", "S1.2"], "comparable": True, "conflict": True},
                {"check": ["P1.1", "eq", "S1.2"], "comparable": True, "conflict": True},
            ],
            "bad_citations": {"1": ["[9]"]},
        })
        self.write_row(4, {"action": "warn", "affected": [0],
                           "parts": [{"action": "warn"}, {"action": "retain"}]})
        model = report(self.out)["models"]["demo"]
        self.read_stamp.assert_called_once_with()
        v2 = model["v2"]
        overall = v2["overall"]
        self.assertEqual(overall["action_accuracy"], {"correct": 1, "total": 5, "rate": 0.2})
        self.assertEqual(overall["affected_exact_match"]["correct"], 1)
        self.assertEqual(overall["invalid_reasons"], {"identity_or_input_mismatch": 1})
        self.assertEqual(overall["missing"], 1)
        self.assertEqual(overall["confusion"]["retain"]["invalid"], 1)
        self.assertEqual(overall["confusion"]["block"]["missing"], 1)
        self.assertEqual(overall["errors"]["warning_omitted"], 1)
        self.assertEqual(overall["errors"]["unsupported_answer_released"], 1)
        self.assertEqual(overall["quantity_overrides"]["cases"], [{"id": "Q2", "parts": [0]}])
        self.assertEqual(v2["by_category"]["quantity"]["action_accuracy"]["rate"], 1)
        self.assertEqual(v2["by_expected_action"]["block"]["action_accuracy"]["rate"], 0.5)
        self.assertEqual(model["current"]["overall"]["missing"], 5)
        self.assertIsNone(model["current"]["overall"]["quantity_overrides"]["part_count"])
        paragraphs = overall["paragraphs"]
        self.assertEqual(paragraphs["action_accuracy"], {"correct": 3, "total": 10, "rate": 0.3})
        self.assertEqual(paragraphs["affected_action_accuracy"]["correct"], 2)
        self.assertEqual(paragraphs["affected_action_accuracy"]["total"], 6)
        self.assertEqual(paragraphs["missing"], 2)
        self.assertEqual(paragraphs["invalid"], 2)
        self.assertEqual(paragraphs["block_or_abstain_released"]["abstain"], {"retain": 1, "warn": 1})

    def test_rejects_wrong_identity_and_invalid_verdict(self):
        correct = {"action": "retain", "affected": []}
        self.write_row(0, correct, id="Q9")
        self.write_row(1, correct, arm="current")
        self.write_row(2, correct, model="other")
        self.write_row(3, {"action": "invalid", "invalid": True, "affected": []})
        self.write_row(4, {"action": "abstain", "affected": [0, True]})
        overall = report(self.out)["models"]["demo"]["v2"]["overall"]
        self.assertEqual(overall["invalid_reasons"], {
            "identity_or_input_mismatch": 3, "invalid_verdict": 2,
        })
        self.assertEqual(overall["action_accuracy"]["correct"], 0)
        self.assertEqual(overall["affected_exact_match"]["correct"], 0)

    def test_rejects_unsealed_labels(self):
        with (self.corpus / "qa.json").open("a", encoding="utf8") as file:
            file.write(" ")
        with self.assertRaisesRegex(ValueError, "does not match"):
            report(self.out)

    def test_stamp_mismatches_and_baseline_replacement(self):
        self.write_row(0, {"action": "retain", "affected": []}, stamp=None)
        self.write_row(1, {"action": "warn", "affected": [0, 1]}, file_arm="current")
        self.write_row(2, {"action": "block", "affected": [0, 1],
                           "parts": [{"action": "block"}, {"action": "warn"}]})
        self.write_row(3, {"action": "block", "affected": [0],
                           "parts": [{"action": "block"}, {"action": "block"}]})
        self.write_row(4, {"action": "abstain", "affected": [0, 1]}, file_arm="current",
                       stamp={**self.stamp, "backend": "stale"})
        model = report(self.out)["models"]["demo"]
        self.assertEqual(model["current"]["overall"]["invalid_reasons"], {"stamp_mismatch": 1})
        extension = model["current"]["by_category"]["extension"]["paragraphs"]
        self.assertEqual(extension["action_accuracy"]["correct"], 1)
        self.assertEqual(extension["retain_incorrectly_changed"]["warn"], 1)
        v2 = model["v2"]["overall"]
        self.assertEqual(v2["invalid_reasons"], {"stamp_mismatch": 1})
        self.assertEqual(v2["paragraphs"]["block_or_abstain_released"]["block"]["warn"], 1)
        self.assertEqual(v2["paragraphs"]["retain_incorrectly_changed"]["block"], 1)


if __name__ == "__main__":
    unittest.main()
