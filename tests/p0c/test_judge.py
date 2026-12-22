import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from tests.p0c import judge
from tests.p0c.client import FLASH, sha


SOURCE = "采样持续三天。复核由两人执行。  "
FIRST = {"start": 0, "end": 7, "quote": "采样持续三天。"}
SECOND = {"start": 7, "end": len(SOURCE.rstrip()), "quote": "复核由两人执行。"}
DOCUMENT = {
    "id": "fixture",
    "questions": {"positive": "采样多久？", "negative": "采样为何失败？"},
    "facts": [{**FIRST, "text": "采样期为三天"}],
    "relations": [{
        **SECOND, "subject": "复核", "predicate": "由", "object": "两人", "modality": "asserted",
    }],
}


class JudgePayloadTests(unittest.TestCase):
    def test_tasks_are_stable_under_arm_reversal_and_deduplicate_across_stages(self):
        first = judge.representation({
            "question": "采样多久？",
            "raw_question": "谁执行复核？",
            "markdown": " 三天采样 ",
            "raw": [" 采样持续三天 ", "复核由两人执行", " "],
            "aligned": [{"text": "采样持续三天"}],
            "points": [{"text": "采样持续三天", "evidence": [FIRST]}],
        }, SOURCE)
        second = judge.representation({
            "question": "谁执行复核？",
            "markdown": "三天采样",
            "raw": ["采样持续三天", "后续独立检查"],
            "points": [{"text": "采样持续三天", "evidence": [FIRST]}],
        }, SOURCE)

        tasks = list(judge.tasks(DOCUMENT, SOURCE, [first, second]))

        self.assertEqual(tasks, list(judge.tasks(DOCUMENT, SOURCE, [second, first])))
        self.assertEqual([kind for kind, _ in tasks], ["view", "fact", "support"])
        by_kind = dict(tasks)
        self.assertEqual(by_kind["view"]["M"], ["三天采样"])
        self.assertCountEqual(by_kind["view"]["Q"], ["采样多久？", "采样为何失败？", "谁执行复核？"])
        self.assertCountEqual(by_kind["fact"]["P"], ["采样持续三天", "复核由两人执行", "后续独立检查"])
        self.assertEqual(by_kind["fact"]["F"], [["采样期为三天", FIRST["quote"]]])
        self.assertEqual(by_kind["support"]["P"], [["采样持续三天", [FIRST["quote"]]]])
        for _, payload in tasks:
            self.assertTrue(set(judge.STAGES).isdisjoint(payload))
            self.assertNotIn(DOCUMENT["id"], judge.encode(payload))

    def test_review_drops_invalid_evidence_and_requires_a_quote_even_with_positive_score(self):
        relation = {"subject": "复核", "predicate": "由", "object": "两人", "modality": "asserted"}
        invalid = [
            {**SECOND, "quote": "原文没有此句"},
            {**SECOND, "end": len(SOURCE) + 1},
            {**SECOND, "valid": False},
            {"start": False, "end": FIRST["end"], "quote": FIRST["quote"]},
            {"start": SECOND["end"], "end": len(SOURCE), "quote": "  "},
            "bad span",
        ]
        result = {
            "points": [
                {"text": "采样持续三天", "evidence": [*invalid, FIRST]},
                {"text": "无法定位的陈述", "evidence": invalid},
            ],
            "relations": [{**relation, "evidence": invalid}],
        }
        rows = {("fixture-model", "fixture-arm"): {"result": result}}

        def verdict(_path, kind, data, _client):
            return {
                "view": lambda: {"q": [0] * len(data["Q"]), "m": []},
                "fact": lambda: {"hits": [[]]},
                "support": lambda: {"supported": [1] * len(data["P"])},
                "edge": lambda: {"hits": [[1]], "supported": [1]},
            }[kind]()

        with tempfile.TemporaryDirectory() as folder:
            with patch.object(judge, "cached", side_effect=verdict):
                items, grades = judge.review(DOCUMENT, SOURCE, Path(folder), rows)

        item = items["fixture-model", "fixture-arm"]
        self.assertEqual(item["support"], [
            ["采样持续三天", [FIRST["quote"]]], ["无法定位的陈述", []],
        ])
        self.assertEqual(item["edge"][0][-1], [])
        self.assertEqual(grades["support"][judge.encode(item["support"][0])], (set(), True))
        self.assertEqual(grades["support"][judge.encode(item["support"][1])], (set(), False))
        self.assertEqual(grades["edge"][judge.encode(item["edge"][0])], ({1}, False))


class PanelTests(unittest.TestCase):
    def test_offline_ratings_cannot_replace_flash_or_change_material(self):
        with tempfile.TemporaryDirectory() as folder:
            panel = Path(folder)
            doc = panel / DOCUMENT["id"]
            doc.mkdir()
            name = "000-view.json"
            data = next(judge.tasks(DOCUMENT, SOURCE, []))[1]
            (doc / name).write_text(judge.encode(data), "utf8")
            ballot = {name: {"q": [0, 1], "m": []}}
            path = panel / (DOCUMENT["id"] + "-votes.json")
            path.write_text(judge.encode(ballot), "utf8")
            _, result = judge.review(DOCUMENT, SOURCE, panel, {}, panel=panel)
            self.assertEqual(sorted(result["question"].values()), [0, 1])
            self.assertFalse((panel / "blind").exists())
            with self.assertRaisesRegex(ValueError, "missing blind review"):
                judge.review(DOCUMENT, SOURCE, panel, {})
            (doc / name).write_text("{}", "utf8")
            with self.assertRaisesRegex(ValueError, "changed or missing"):
                judge.review(DOCUMENT, SOURCE, panel, {}, panel=panel)
            (panel / (DOCUMENT["id"] + "-extra-votes.json")).write_text(judge.encode(ballot), "utf8")
            with self.assertRaisesRegex(ValueError, "duplicate"):
                judge.panel_ballots(panel, DOCUMENT["id"])


class JudgeValidationTests(unittest.TestCase):
    def test_requires_exact_vector_lengths_and_unique_one_based_indices(self):
        view = {"Q": ["question"], "M": ["markdown"], "F": ["fact"]}
        facts = {"F": ["fact"], "P": ["claim", "other claim"]}
        edges = {"G": ["reference"], "R": ["relation"]}
        judge.check("view", view, {"q": [0], "m": [[[1], 2, 0, 1]]})
        judge.check("fact", facts, {"hits": [[2, 1]]})
        judge.check("edge", edges, {"hits": [[]], "supported": [0]})
        cases = [
            ("view", view, {"q": [True], "m": []}, "binary label"),
            ("view", view, {"q": [0], "m": [[[], True, 0, 0]]}, "invalid score"),
            ("view", view, {"q": [0], "m": [[[], 1, 2, 0]]}, "binary label"),
            ("fact", facts, {"hits": [[1, 1]]}, "invalid reference"),
            ("fact", facts, {"hits": [[0]]}, "invalid reference"),
            ("fact", facts, {"hits": [[3]]}, "invalid reference"),
            ("fact", facts, {"hits": [[True]]}, "invalid reference"),
            ("edge", edges, {"hits": [], "supported": [1]}, "wrong length"),
            ("support", {"P": ["claim"]}, {"supported": [1, 0]}, "wrong length"),
        ]
        for kind, data, reply, message in cases:
            with self.subTest(kind=kind, reply=reply):
                with self.assertRaisesRegex(ValueError, message):
                    judge.check(kind, data, reply)

    def test_fails_closed_when_a_replay_result_identity_or_stamp_differs(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            here = root / "tests" / "p0c"
            here.mkdir(parents=True)
            seal = here / "freeze.json"
            seal.write_text("fixture seal", encoding="utf8")
            backend = root / "app" / "module.py"
            backend.parent.mkdir()
            backend.write_text("fixture backend", encoding="utf8")
            for name in ("client.py", "production.py", "candidate.py", "run.py"):
                (here / name).write_text("fixture " + name, encoding="utf8")
            stamp = {
                "labels": judge.digest(seal),
                "runner": judge.digest(here / "run.py"),
                "backend": sha("module.py " + judge.digest(backend)),
                **{name: judge.digest(here / name) for name in ("client.py", "production.py", "candidate.py")},
            }
            out = root / "out"
            docs = out / "fixture-model" / "documents"
            docs.mkdir(parents=True)
            path = docs / "fixture-v2.json"
            source_hash = sha(json.dumps(SOURCE, ensure_ascii=False))
            row = {
                "id": DOCUMENT["id"], "model": "fixture-model", "arm": "v2",
                "input_sha": source_hash, "stamp": stamp, "result": {},
            }
            with (
                patch.object(judge, "MODELS", ("fixture-model",)),
                patch.object(judge, "ARMS", ("current", "v2")),
                patch.object(judge, "HERE", here),
                patch.object(judge, "SEAL", seal),
            ):
                (docs / "fixture-current.json").write_text(
                    json.dumps({**row, "arm": "current"}), encoding="utf8",
                )
                mutations = [
                    ({**row, "input_sha": "different"}, "incompatible result file"),
                    ({**row, "arm": "current"}, "incompatible result file"),
                    ({**row, "stamp": {**stamp, "labels": "different"}}, "incompatible result file"),
                    ({**row, "stamp": {**stamp, "candidate.py": "different"}}, "implementation changed"),
                    ({**row, "stamp": {**stamp, "runner": "different"}}, "incompatible result file"),
                    ({**row, "stamp": {**stamp, "backend": "different"}}, "incompatible result file"),
                    ({**row, "stamp": {**stamp, "extra": "different"}}, "mixed runs"),
                ]
                path.write_text(json.dumps(row), encoding="utf8")
                loaded = judge.load_rows(out, DOCUMENT, SOURCE)
                self.assertEqual(loaded["fixture-model", "v2"], row)
                for bad_row, message in mutations:
                    with self.subTest(message=message, row=bad_row):
                        path.write_text(json.dumps(bad_row), encoding="utf8")
                        with self.assertRaisesRegex(ValueError, message):
                            judge.load_rows(out, DOCUMENT, SOURCE)


class JudgeCacheTests(unittest.TestCase):
    def test_retries_malformed_reply_once_caches_zero_and_checks_digest_on_resume(self):
        payload = {"P": [["claim", ["quote"]]]}
        negative = {"supported": [0]}
        client = Mock(model_name=FLASH, calls=[{"previous": True}])

        def vote(_prompt, phase, cap):
            client.calls.append({"phase": phase, "cap": cap})
            return {"supported": [True]} if len(client.calls) == 1 else negative

        client.object.side_effect = vote
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "review.json"
            self.assertEqual(judge.cached(path, "support", payload, client), negative)
            self.assertEqual(judge.cached(path, "support", payload), negative)
            self.assertEqual(client.object.call_count, 2)
            original, retry = [call.args[0] for call in client.object.call_args_list]
            self.assertEqual(original, judge.request("support", payload))
            self.assertTrue(retry.startswith(original + "\n"))
            record = json.loads(path.read_text("utf8"))
            self.assertEqual(record["digest"], sha(original))
            self.assertEqual(record["reply"], negative)
            self.assertEqual(record["calls"], [{"phase": "blind_support", "cap": 2048}] * 2)
            self.assertFalse(path.with_suffix(".pending").exists())

            with self.assertRaisesRegex(ValueError, "different rubric or materials"):
                judge.cached(path, "support", {"P": [["edited", ["quote"]]]}, client)
            path.write_text(json.dumps({**record, "reply": {"supported": [True]}}), encoding="utf8")
            with self.assertRaisesRegex(ValueError, "binary label"):
                judge.cached(path, "support", payload, client)
            self.assertEqual(client.object.call_count, 2)

    def test_invalid_batch_splits_and_restores_global_indexes(self):
        client = Mock()
        client.object.side_effect = [
            {"hits": {"G2": []}}, {"supported": []},
            {"hits": {"G1": [1]}, "supported": {"R1": 1}},
            {"hits": {"G1": [2]}, "supported": {"R2": 1, "R1": 0}},
        ]
        reply = judge.ask("edge", {"G": ["gold"], "R": ["a", "b", "c"]}, client)
        self.assertEqual(reply, {"hits": [[1, 3]], "supported": [1, 0, 1]})
        self.assertEqual(client.object.call_count, 4)
        with self.assertRaisesRegex(ValueError, "wrong ids"):
            judge.ordered("fact", {"F": [1, 2], "P": ["a"]}, {"hits": {"F1": []}})

    def test_explicit_axis_and_numeric_ids_are_equivalent_only_for_the_right_group(self):
        data = {"G": [1, 2], "R": ["a", "b"]}
        good = {"hits": {"2": ["R1"], "1": ["2"]}, "supported": {"1": 1, "2": 0}}
        self.assertEqual(judge.ordered("edge", data, good), {"hits": [[2], [1]], "supported": [1, 0]})
        for hits in ({"1": [], "G2": []}, {"1": ["P1"], "2": []}, {"1": ["R3"], "2": []}):
            with self.assertRaises(ValueError):
                judge.ordered("edge", data, {**good, "hits": hits})

    def test_single_relation_recovery_still_requires_all_reference_verdicts(self):
        for flags in ([0, 1], [1], [1, False]):
            client = Mock()
            client.object.side_effect = [{}, {}, {"matches": flags, "supported": [0]}]
            data = {"G": [1, 2], "R": ["only"]}
            if flags == [0, 1]:
                self.assertEqual(judge.ask("edge", data, client), {"hits": [[], [1]], "supported": [0]})
            else:
                with self.assertRaises(ValueError):
                    judge.ask("edge", data, client)

    def test_consecutive_malformed_replies_leave_no_cache_entry(self):
        client = Mock(model_name=FLASH, calls=[])
        client.object.return_value = {"supported": []}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "review.json"
            with self.assertRaisesRegex(ValueError, "wrong length"):
                judge.cached(path, "support", {"P": ["claim"]}, client)
            self.assertEqual(client.object.call_count, 2)
            self.assertFalse(list(path.parent.iterdir()))


if __name__ == "__main__":
    unittest.main()
