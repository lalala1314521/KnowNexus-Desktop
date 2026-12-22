import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import httpx

from tests.p0c import run, verify
from tests.p0c.candidate import align, candidate, partition
from tests.p0c.client import OUTPUT, WINDOW, Client, Ledger, LimitReached, sha


class CandidateHarnessTests(unittest.TestCase):
    def test_partition_keeps_codepoint_offsets_and_limits_references_to_the_window(self):
        source = "开场🙂。\n\n" + "材料" * 3000 + "。结尾🙂。"
        frames = partition(source)
        self.assertGreater(len(frames), 1)

        end = 0
        all_ids = set()
        for frame in frames:
            self.assertTrue(all_ids.isdisjoint(frame))
            all_ids.update(frame)
            for span in frame.values():
                self.assertEqual(span["start"], end)
                end = span["end"]
                self.assertEqual(span["quote"], source[span["start"]:end])
        self.assertEqual(end, len(source))

        self.assertEqual(align(source, frames[0], ["［Ｓ１］", "S1"]), [frames[0]["S1"]])
        self.assertEqual(align(source, frames[0], ["S1", next(iter(frames[1]))]), [])
        self.assertEqual(align(source, frames[0], ["S2"]), [])  # Blank separator
        self.assertEqual(align("偏" + source[1:], frames[0], ["S1"]), [])

    def test_unusable_merge_and_cross_window_cites_fall_back_to_aligned_points(self):
        source = "采样遵循固定步骤。" + "材料" * 3000 + "。结果需要复核。"
        frames = partition(source)
        self.assertEqual(len(frames), 2)
        last_id = next(reversed(frames[1]))
        relation = {
            "subject": "采样步骤", "predicate": "需要", "object": "人工复核",
            "modality": "qualified",
        }
        model = Mock()
        model.object.side_effect = [
            {
                "key_points": [
                    {"text": "固定步骤", "cite_ids": ["S1"]},
                    {"text": "跨窗证据", "cite_ids": ["S1", last_id]},
                ],
                "outline_order": [2, 1],
            },
            {
                "key_points": [{"text": "结果待复核", "cite_ids": [last_id]}],
                "outline_order": [1],
            },
            {"outline_order": [True, 2, 99]},
            {"relations": [{**relation, "cite_ids": [last_id]}]},
            {"relations": [
                {**relation, "cite_ids": [last_id]},
                {**relation, "modality": "unknown", "cite_ids": [last_id]},
            ]},
        ]

        result = candidate(source, model)

        self.assertEqual((result["branch"], result["windows"]), ("multi", 2))
        self.assertEqual(result["raw"], ["固定步骤", "跨窗证据", "结果待复核"])
        self.assertEqual([point["text"] for point in result["aligned"]], ["固定步骤", "结果待复核"])
        self.assertEqual(result["points"], result["aligned"])
        self.assertTrue(result["order_fallback"])
        self.assertEqual(result["relations"], [{**relation, "evidence": [frames[1][last_id]]}])
        self.assertEqual(result["discarded_edges"], 2)
        self.assertNotIn("跨窗证据", result["markdown"])
        self.assertNotIn("跨窗证据", result["mermaid"])
        requests = [call.args for call in model.object.call_args_list]
        self.assertEqual([phase for _, phase in requests], ["read", "read", "merge", "graph", "graph"])
        for prompt, _ in requests:
            self.assertLessEqual(len(prompt.encode("utf8")) + 32, WINDOW - OUTPUT - 512)

    def test_failed_first_extraction_preserves_later_grounded_work(self):
        source = "材料" * 3000 + "。末段仍有事实。"
        frames = partition(source)
        self.assertEqual(len(frames), 2)
        last_id = next(reversed(frames[1]))
        model = Mock()
        model.object.side_effect = [
            ValueError("invalid response"),
            {
                "key_points": [{"text": "末段事实", "cite_ids": [last_id]}],
                "outline_order": [1],
            },
            {"outline_order": [1]},
            {"relations": []},
            {"relations": []},
        ]

        result = candidate(source, model)

        self.assertIn(["read", "ValueError"], result["issues"])
        self.assertIn(["no_points", 0], result["issues"])
        self.assertEqual(result["points"], [
            {"text": "末段事实", "kind": None, "evidence": [frames[1][last_id]]},
        ])
        self.assertFalse(result["order_fallback"])


class ClientHarnessTests(unittest.TestCase):
    def test_malformed_response_preserves_reservation_and_blocks_dispatch_on_resume(self):
        with tempfile.TemporaryDirectory() as folder:
            ledger_path = Path(folder) / "budget.jsonl"
            budget_yuan = 0.004
            ledger = Ledger(ledger_path, budget_yuan)
            handler = Mock(return_value=httpx.Response(200, content=b"not JSON"))
            transport = httpx.MockTransport(handler)
            with httpx.Client(transport=transport, base_url="https://unittest.invalid/") as http:
                with patch("tests.p0c.client.httpx.Client", return_value=http):
                    client = Client(key="synthetic", ledger=ledger)
                    with self.assertRaises(ValueError):
                        client.object("synthetic", "read", cap=64)
                    resumed = Client(key="synthetic", ledger=Ledger(ledger_path, budget_yuan))
                    with self.assertRaises(LimitReached):
                        resumed.object("synthetic", "read", cap=64)

            self.assertEqual(handler.call_count, 1)
            self.assertEqual(len(client.calls), 1)
            self.assertEqual(client.calls[0]["http"], 200)
            self.assertEqual(resumed.calls, [])
            self.assertEqual((resumed.phase, resumed.max_tokens), ("production", OUTPUT))
            rows = [json.loads(line) for line in ledger_path.read_text("utf8").splitlines()]
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["event"], "reserve")
            self.assertGreater(rows[0]["micro_yuan"], 0)
            self.assertEqual(resumed.ledger.balance, ledger.balance)

    def test_object_rejects_truncation_and_non_object_json_but_accounts_reported_usage(self):
        def response(content, stop):
            return httpx.Response(200, json={
                "model": "fixture",
                "usage": {"prompt_tokens": 11, "completion_tokens": 7},
                "choices": [{"message": {"content": content}, "finish_reason": stop}],
            })

        handler = Mock(side_effect=[
            response('{"ok": true}', "length"),
            response('["not an object"]', "stop"),
            response('```json\n{"ok": true}\n```', "stop"),
        ])
        with tempfile.TemporaryDirectory() as folder:
            ledger = Ledger(Path(folder) / "budget.jsonl", 0.01)
            transport = httpx.MockTransport(handler)
            with httpx.Client(transport=transport, base_url="https://unittest.invalid/") as http:
                with patch("tests.p0c.client.httpx.Client", return_value=http):
                    client = Client(key="synthetic", ledger=ledger)
                    with self.assertRaisesRegex(ValueError, "unfinished response"):
                        client.object("prompt", "read", cap=64)
                    with self.assertRaisesRegex(ValueError, "expected one JSON object"):
                        client.object("prompt", "merge", cap=64)
                    self.assertEqual(client.object("prompt", "graph", cap=64), {"ok": True})

            self.assertEqual([call["stop"] for call in client.calls], ["length", "stop", "stop"])
            self.assertEqual([call["phase"] for call in client.calls], ["read", "merge", "graph"])
            self.assertEqual(ledger.balance, 10_000 - 3 * (2 * 11 + 8 * 7))
            self.assertEqual((client.phase, client.max_tokens), ("production", OUTPUT))


class ReplayHarnessTests(unittest.TestCase):
    def test_resume_reuses_matching_rows_and_rejects_changed_input_or_backend(self):
        item = {"question": "Q", "sources": ["原句"], "answer": "A"}
        client = Mock(model_name="fixture", calls=[])
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            here = root / "tests" / "p0c"
            here.mkdir(parents=True)
            seal = here / "freeze.json"
            seal.write_text("sealed", encoding="utf8")
            for name in ("client.py", "verify.py", "run.py"):
                (here / name).write_text("synthetic " + name, encoding="utf8")
            backend = root / "app" / "module.py"
            backend.parent.mkdir()
            backend.write_text("version one", encoding="utf8")
            output = root / "out"
            with (
                patch.object(run, "HERE", here),
                patch.object(run, "SEAL", seal),
                patch.object(run, "cases", return_value=[("Q01", item)]) as cases,
                patch.object(verify, "baseline", return_value={"answer": "current"}) as baseline,
                patch.object(verify, "candidate", return_value={"answer": "v2"}) as revised,
                contextlib.redirect_stdout(io.StringIO()),
            ):
                run.replay("qa", client, root, output)
                run.replay("qa", client, root, output)
                baseline.assert_called_once()
                revised.assert_called_once()
                row_path = output / "Q01-current.json"
                original = row_path.read_bytes()
                row = json.loads(original)
                self.assertEqual(row["input_sha"], sha(json.dumps(item, ensure_ascii=False)))
                self.assertEqual(row["stamp"]["labels"], run.digest(seal))
                self.assertEqual(len(list(output.glob("*.json"))), 2)
                self.assertFalse(list(output.glob("*.pending")))

                cases.return_value = [("Q01", {**item, "answer": "different"})]
                with self.assertRaisesRegex(ValueError, "incompatible previous run"):
                    run.replay("qa", client, root, output)
                cases.return_value = [("Q01", item)]
                backend.write_text("version two", encoding="utf8")
                with self.assertRaisesRegex(ValueError, "incompatible previous run"):
                    run.replay("qa", client, root, output)
                self.assertEqual(row_path.read_bytes(), original)
                baseline.assert_called_once()
                revised.assert_called_once()


if __name__ == "__main__":
    unittest.main()
