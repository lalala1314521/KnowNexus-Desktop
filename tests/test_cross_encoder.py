"""No weights, database, downloads or inference service needed for these controls."""
import hashlib
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).parent), *sys.path]):
    import benchmark_cross_encoder as audit
    import benchmark_local_generation as local
    import benchmark_semantic_generation as runs


class EvaluationTests(unittest.TestCase):
    def test_disjoint_frozen_editions_and_probes(self):
        previous = {row[1] for row in (*runs.ACCEPTANCE, *runs.CASES, *runs.CONFIRMATION,
                                         *runs.HOLDOUT, *runs.INDEPENDENT)}
        self.assertEqual(len(audit.EDITIONS), 12)
        self.assertEqual({row[0] for row in audit.EDITIONS}, audit.LABELS.keys())
        self.assertFalse(previous.intersection(row[1] for row in audit.EDITIONS))
        for terms, indices, locator, *claims in audit.LABELS.values():
            self.assertEqual(len(set(terms)), 6)
            self.assertEqual(len(set(claims)), 3)
            self.assertEqual(tuple(sorted(set(indices))), indices)
            self.assertEqual(len(indices), 3)
            self.assertTrue(locator and 0 <= indices[0] < indices[-1] < len(terms))

    def test_asset_drift_fails_before_onnx_import(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name in audit.DIGESTS:
                path = Path(tmp) / name
                path.write_bytes(b"wrong snapshot")
                with self.assertRaisesRegex(ValueError, "unexpected model"):
                    audit.check_file(path)

    def test_each_ordered_fact_needs_a_separate_point(self):
        self.assertEqual(audit.ordered_hits(["开头", "转折", "结尾"], ["开头转折", "结尾"]), 2)
        self.assertEqual(audit.ordered_hits(["甲", "乙"], ["乙", "甲", "乙"]), 2)
        self.assertEqual(audit.ordered_hits(["甲", "乙"], ["乙", "甲"]), 1)
        self.assertEqual(audit.ordered_hits(["甲"], []), 0)

    def test_reranking_budget_excludes_supplements_and_gold_labels(self):
        points = [{"evidence": [{"quote": word, "start": i}], "importance_reason": reason}
                  for i, (word, reason) in enumerate([
                      ("甲", ""), ("乙", ""), ("本地", "补充主线"),
                      ("修复", "按原文句界还原模型摘录的换行"), ("丙", "")])]

        def rank(pairs):
            self.assertEqual(pairs, [("摘要", w) for w in "甲乙丙"])
            return [[0.1], [0.5], [1.0]]

        result = audit.outline(points, ["P1", "P0", "P2"], ["甲", "乙", "丙", "本地"], [0, 1, 2],
                               ["statement", "selection", "repair", "supplement"], "摘要", rank)
        self.assertEqual(result["size"], 2)
        self.assertEqual(result["model"], [2, 1])
        self.assertEqual(result["chronological"], [2, 2])
        self.assertEqual(result["reranked"], [1, 1])
        self.assertEqual(result["selected"], ["P4", "P1"])

    def test_retrieval_and_entailment_have_independent_errors(self):
        sample = {"id": "sports", "source_text": "这条无关。体育锻炼不少于一小时。"}
        seen = []

        def rank(pairs):
            self.assertEqual(pairs[0][1], "这条无关。")
            return [[1.0], [0.0]]

        def infer(pairs):
            evidence, claim = pairs[0]
            seen.append((evidence, claim))
            return [[0, 1, 0]] if evidence == "这条无关。" else [[1, 0, 0]]

        rows = audit.challenge(sample, rank, infer)
        summary = audit.factual_summary(rows)
        self.assertEqual(seen[0], ("体育锻炼不少于一小时。", audit.LABELS["sports"][3]))
        self.assertEqual(summary["retrieved_1"], 0)
        self.assertEqual(summary["retrieved_3"], 3)
        self.assertEqual(summary["oracle"]["contradiction"], [1, 0, 0])
        self.assertEqual(summary["predicted"]["contradiction"], [0, 1, 0])
        with self.assertRaises(ValueError):
            audit.probe(dict(sample, source_text=sample["source_text"] * 2))

    def test_truncated_or_verbose_decisions_never_count_as_support(self):
        from types import SimpleNamespace

        class MockJudge:
            def __init__(self, port):
                self.calls = []

            def invoke(self, messages):
                answer, reason = [("A", "length"), ("A for sure", "stop"), ("A", "stop")][len(self.calls)]
                self.calls.append({"finish": reason})
                return SimpleNamespace(content=answer)

        with patch.object(local, "LocalModel", MockJudge):
            result = audit.verify_local([{"id": "sports", "source_text": "每天不少于一小时。"}], 0)
        self.assertEqual(result["invalid"], 2)
        self.assertEqual(result["retained"], 0)
        self.assertEqual(result["unsafe"], 1)
        self.assertEqual(result["correct"], 0)

    def test_replay_never_resumes_after_a_changed_prompt(self):
        from types import SimpleNamespace

        def digest(value):
            return hashlib.sha256(value.encode()).hexdigest()

        calls = [{"prompt_sha256": digest(p), "model": "frozen", "finish": "stop", "seconds": 2}
                 for p in ("a", "b", "c")]
        prior = dict(id="x", sha256=digest("doc"), calls=calls, replies=["old"] * 3)
        sample = dict(id="x", source_text="doc")

        class Model:
            def __init__(self, port):
                self.calls = []
                self.model_name = "frozen"

            def invoke(self, messages):
                self.calls.append({"seconds": 1})
                return SimpleNamespace(content="new")

        def observe(sample, port):
            llm = Model(port)
            for p in ("a", "changed", "c"):
                llm.invoke([SimpleNamespace(content=p)])
            return {"calls": llm.calls}

        with patch.object(local, "LocalModel", Model), patch.object(runs, "run_one", observe):
            row = runs.trace_one(sample, 0, prior)
            self.assertEqual(row["replies"], ["old", "new", "new"])
            self.assertEqual((row["replayed"], row["seconds"]), (1, 4))
            with self.assertRaises(ValueError):
                runs.trace_one(dict(sample, source_text="other"), 0, prior)
            prior["calls"][0]["model"] = "unknown"
            with self.assertRaises(ValueError):
                runs.trace_one(sample, 0, prior)

    def test_replayed_cost_counts_input_output_and_time_without_calling_model(self):
        calls = [{"model": "same", "prompt_sha256": "fixed", "seconds": 0.5,
                  "usage": {"prompt_tokens": n, "completion_tokens": n + 1}} for n in (3, 5, 17)]
        row = dict(calls=calls, replies=["a", "b", "c"], replayed=2,
                   report=dict(chunks=2, extraction_recovery={}))
        self.assertEqual(audit.cost(row), dict(map_input=8, map_output=10, request_seconds=1.5, replayed=2))
        with self.assertRaises(ValueError):
            audit.cost(dict(row, replies=["a", "b"]))
        row["report"]["extraction_recovery"]["verbatim_retries"] = [1]
        with self.assertRaises(ValueError):
            audit.cost(row)

    def test_consensus_only_counts_aligned_and_complete_judgments(self):
        rows = [dict(id="d", claim=x, expected=x, reference="原句", oracle="entailment")
                for x in audit.CLASSES]
        judge = dict(items=[{**item, "predicted": "entailment"} for item in rows],
                     calls=[dict(model="m", finish=s) for s in ("stop", "stop", "length")])
        result = audit.agreement(rows, judge)
        self.assertEqual((result["retained"], result["unsafe"]), (1, 1))
        judge["items"][0]["reference"] = "不同的证据"
        with self.assertRaises(ValueError):
            audit.agreement(rows, judge)
