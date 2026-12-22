import json
import tempfile
import unittest
from pathlib import Path

from tests.p0c.accounting import report


class AccountingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.out = root / "out"
        self.corpus = root / "corpus"
        self.corpus.mkdir()
        (self.corpus / "literature.json").write_text(
            '[{"id":"A01","chars":20000}]', encoding="utf8"
        )
        (self.corpus / "technical.json").write_text(
            '[{"id":"T01","chars":20001}]', encoding="utf8"
        )

    def write_row(self, task, uid, arm, result, calls, model="demo"):
        folder = self.out / model / task
        folder.mkdir(parents=True, exist_ok=True)
        row = dict(id=uid, arm=arm, result=result, calls=calls, model=model, seconds=2)
        (folder / f"{uid}-{arm}.json").write_text(json.dumps(row), encoding="utf8")

    def test_partial_replay_and_missing_usage(self):
        self.write_row("documents", "A01", "v2", {
            "branch": "multi", "raw": ["first", "second"], "aligned": ["first"],
            "points": [{"text": "first", "evidence": [{"start": 5, "end": 10, "quote": "first"}]}],
            "order_fallback": True,
            "issues": [["graph", "ValueError"]],
        }, [
            {"prompt": 50, "completion": 12, "stop": "length", "seconds": 0.5},
            {"http": 500, "seconds": 0.25},
        ])
        self.write_row("documents", "T01", "current", {
            "branch": "single", "raw": [], "aligned": [], "points": [], "supplements": [],
            "issues": [["generation", "fixture"]],
        }, [{"prompt": 0, "completion": 0, "cached": 0, "stop": "stop"}])
        self.write_row("control", "ke-11", "current", {"points": []}, [])
        self.write_row("qa", "Q01", "current", {"answer": "fixture"}, [])
        self.write_row("qa", "Q01", "v2", {"invalid": True, "answer": ""}, [{}])
        self.write_row("qa", "Q01", "current", {"answer": "fixture"}, [], "other")
        ignored = self.out / "demo" / "documents" / "T01-v2.pending"
        ignored.write_text("unfinished", encoding="utf8")

        result = report(self.out, self.corpus)
        self.assertEqual(result["development_task"], "control")
        self.assertEqual(set(result["models"]), {"demo", "other"})
        model = result["models"]["demo"]
        v2 = model["documents"]["v2"]
        self.assertFalse(v2["complete"])
        self.assertEqual(v2["missing"], 1)
        self.assertEqual(v2["requests"], 2)
        self.assertEqual(v2["input_tokens"], {
            "reported_total": 50, "reported": 1, "unreported_calls": 1,
        })
        self.assertEqual(v2["output_tokens"]["reported_total"], 12)
        self.assertIsNone(v2["cached_tokens"]["reported_total"])
        self.assertEqual(v2["seconds"]["reported_total"], 2)
        self.assertEqual(v2["call_seconds"]["reported_total"], 0.75)
        self.assertEqual(v2["stop_length"], 1)
        self.assertEqual(v2["stop_reported"], 1)
        self.assertEqual(v2["no_effective_content"], 0)
        self.assertEqual(v2["issues"], [{"id": "A01", "issue": ["graph", "ValueError"]}])
        self.assertEqual(v2["first_round_proposals"]["reported_total"], 2)
        self.assertEqual(v2["aligned"]["reported_total"], 1)
        self.assertEqual(v2["order_fallback"]["reported_total"], 1)
        self.assertEqual(v2["by_chars"]["<=20000"]["by_branch"]["multi"]["records"], 1)
        self.assertEqual(v2["by_chars"][">20000"]["missing"], 1)
        self.assertIsNone(v2["by_chars"][">20000"]["requests"])

        current = model["documents"]["current"]
        self.assertEqual(current["cached_tokens"]["reported_total"], 0)
        self.assertEqual(current["failure_ids"], ["T01"])
        self.assertEqual(current["no_effective_content"], 1)
        self.assertEqual(current["by_chars"][">20000"]["by_branch"]["single"]["records"], 1)
        self.assertEqual(model["control"]["current"]["expected"], 1)
        self.assertIsNone(model["control"]["v2"]["no_effective_content"])
        self.assertEqual(model["qa"]["current"]["requests"], 0)
        self.assertIsNone(model["qa"]["current"]["input_tokens"]["reported_total"])
        self.assertEqual(model["qa"]["v2"]["missing"], 59)
        self.assertEqual(model["qa"]["v2"]["failures"], 1)
        self.assertEqual(model["qa"]["v2"]["no_effective_content"], 1)

    def test_invalid_evidence_does_not_make_content_effective(self):
        self.write_row("documents", "A01", "current", {"points": [{
            "text": "fixture",
            "evidence": [
                {"start": 0, "end": 1, "quote": "x", "valid": False},
                {"start": True, "end": 2, "quote": "x"},
                {"start": 19999, "end": 20001, "quote": "xx"},
                {"start": 0, "end": 1, "quote": " "},
                {"start": 0, "end": 2, "quote": "x"},
            ],
        }]}, [])
        documents = report(self.out, self.corpus)["models"]["demo"]["documents"]
        self.assertEqual(documents["current"]["no_effective_content"], 1)

    def test_rejects_out_of_range_and_duplicate_qa_ids(self):
        self.write_row("qa", "Q61", "v2", {"answer": "fixture"}, [])
        with self.assertRaisesRegex(ValueError, "Unexpected qa case IDs"):
            report(self.out, self.corpus)
        folder = self.out / "demo" / "qa"
        (folder / "Q61-v2.json").unlink()
        self.write_row("qa", "Q01", "v2", {"answer": "fixture"}, [])
        extra = folder / "Q02-v2.json"
        extra.write_bytes((folder / "Q01-v2.json").read_bytes())
        with self.assertRaisesRegex(ValueError, "identity"):
            report(self.out, self.corpus)


if __name__ == "__main__":
    unittest.main()
