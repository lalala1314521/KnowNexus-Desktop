"""Synthetic stage attribution, independent of the frozen material and model calls."""
import unittest

from .judge import edge_quotes, encode, representation
from .score import evaluate, slices


class StageTests(unittest.TestCase):
    def test_supplement_restores_missing_model_fact_without_inflating_net_gain(self):
        source = "abcdefgh"
        evidence = [{"quote": "ab", "start": 0, "end": 2}]
        points = [{"text": i, "evidence": evidence} for i in "cbdb"]
        result = {"raw": ["a", "a", "b"], "aligned": points[1:2], "before_supplement": points[1:2],
                  "supplements": points[:3], "reselected": ["a", "c"], "points": points,
                  "markdown": "display", "raw_question": "raw", "question": "final"}
        item = representation(result, source)
        grades = {"view": {"display": [[2, 3], 1, 1, 0]}, "question": {"raw": 1, "final": 1},
                  "fact": {s: {i} for i, s in enumerate("abcd", 1)},
                  "support": {encode(k): (set(), k[0] == "b") for k in item["support"]}}
        doc = {"facts": range(4), "relations": []}
        row = {"result": result, "calls": [{"phase": "production", "stop": "length", "prompt": 6, "completion": 9}], "seconds": 1}
        values = evaluate(doc, item, grades, row)
        for key, expected in dict(raw=2, reselected_new=1, model_union=3, points=3, raw_not_final=1,
                                  raw_not_shown=1, supplement_gain=2, supplement_new=1, supplement_visible=0,
                                  backed_statements=2, supported_facts=1, raw_good=1, kept_good=0, replaced_good=1,
                                  displayed=2, unsafe=1, tokens=15, truncated_docs=1).items():
            self.assertEqual(values[key], expected, key)

    def test_combined_lead_does_not_include_the_appendix_or_more_than_eight_items(self):
        md = "## 主线依据\n" + "\n".join(f"- {i}" for i in range(10)) + "\n\n## 分段重点\n- appendix"
        result = {"tier": "M", "questions": [], "question": "Where?", "markdown": md}
        item = representation(result, "text")
        self.assertEqual(item["raw_question"], "Where?")
        two = {"markdown": "## 主线依据\n- 正文\n\n## 补充原文\n- 附录"}
        self.assertEqual(representation(two, "text")["lead"], ["正文"])
        self.assertEqual(item["lead"], list("01234567"))
        # A recorded empty model question must not be replaced by a program-generated question.
        self.assertFalse(representation({**result, "raw_question": ""}, "text")["raw_question"])
        self.assertEqual(representation({"markdown": "# 自选样式"}, "text")["lead"], [])

    def test_recovered_edges_need_a_unique_literal_and_no_invalid_position(self):
        raw = {"evidence": [{"quote": "AB"}, "BC", {"quote": "C", "start": -1, "end": 5},
                            {"quote": "BCA", "valid": False}]}
        self.assertEqual(edge_quotes(raw, "ABCAB"), ([], ["BC"]))

    def test_empty_failure_and_length_branch_are_independent(self):
        doc = {"chars": 20000, "genre": "technical", "facts": [1, 2], "relations": [1]}
        row = {"result": {"issues": [["exception", "ValueError"]], "branch": "multi"},
               "calls": [], "seconds": 0.1}
        item = representation(row["result"], "")
        values = evaluate(doc, item, {"fact": {}}, row)
        self.assertIn("short_multi", slices(doc, row))
        self.assertEqual((values["displayed"], values["facts"], values["views"], values["issues"]), (0, 2, 0, 1))
        self.assertEqual(values["kept_bad"], 0)


if __name__ == "__main__":
    unittest.main()
