"""Addressing, contract safety and cost controls for dense document extraction."""
import hashlib
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.services import graph_generation, hierarchical_reduce, layered_extraction as layer, longtext
from app.services.token_budget import OutputTruncated, TokenBudget
from tests.benchmark_layered_generation import attribution


class LayeredExtractionTests(unittest.TestCase):
    def setUp(self):
        self.budget = TokenBudget(16384, 2048, 512)
        self.llm = SimpleNamespace(context_window=16384, max_tokens=2048)
        self.source = "\n".join(
            f"## 第{i}节 校验\n" + "\n".join(
                f"样本{i}组第{j}次验收需要原始凭证和档案编号。只有完整记录通过复核后，才能归入正式档案。"
                for j in range(24)
            ) for i in range(3)
        )
        self.assertGreaterEqual(len(self.source), 3000)
        self.prompt, self.sentences, self.count = layer.prepare(self.source, self.budget)
        self.rows = [{"quote": self.source[a:b], "start": a, "end": b}
                     for a, b in zip(self.sentences.starts, self.sentences.ends)]

    def test_short_dense_tail_uses_the_same_protocol_only_in_a_multi_window_run(self):
        tail = "\n".join(f"第{i}场验收须经项目组和档案中心共同复核方可通过。" for i in range(20))
        self.assertIsNone(layer.prepare(tail, self.budget))
        prompt, sentences, _ = layer.prepare(tail, self.budget, multi_window=True)
        self.assertTrue(prompt.endswith(tail))
        self.assertEqual(sentences.text, tail)
        self.assertIsNone(layer.prepare(tail + "\n~~~", self.budget, multi_window=True))
        self.assertIsNone(layer.prepare("这是单句。" * 3, self.budget, multi_window=True))
        self.assertIsNone(layer.prepare(tail, TokenBudget(1024, 768, 128), multi_window=True))
        with patch.object(longtext, "invoke_structured", return_value={"quotes": []}) as invoke:
            longtext._parallel_extract_payloads([self.source, tail], self.llm)
            self.assertCountEqual([c.args[0] for c in invoke.call_args_list], [self.prompt, prompt])

    def test_prompt_preserves_every_character_and_respects_budget(self):
        self.budget.require(self.prompt)
        self.assertTrue(self.prompt.endswith(self.source))
        self.assertIn("各节", self.prompt)
        self.assertLessEqual(self.count * 160, self.budget.output)
        self.assertIsNone(layer.prepare(self.source, TokenBudget(4096, 2048, 256)))
        self.assertIsNone(layer.prepare(self.source, TokenBudget(16384, 512, 256)))
        self.assertIsNone(layer.prepare(self.source + "\n~~~\n", self.budget))
        self.assertIsNone(layer.prepare(self.source[:180], self.budget))

    def test_unique_position_and_deduplication_with_nonzero_base(self):
        claim = self.rows[3]["quote"]
        _, _, _, points = layer.decode({"quotes": [claim, claim, claim[:-1]]}, self.sentences, 5)
        results = longtext._ground_chunk(points, {"text": self.source, "char_start": 99}, "points", [])
        self.assertEqual(len(results), 1)
        span, = results[0]["spans"]
        self.assertEqual(span["start"], self.rows[3]["start"] + 99)
        self.assertEqual(span["quote"], claim)

    def test_ambiguity_invalid_types_headings_and_swapped_amounts_are_rejected(self):
        items = [True, 1, None, [], {}, self.rows[0]["quote"], self.rows[2]["quote"],
                 "样本9组第5次验收需要原始凭证和档案编号。", "样本0组第0次验收不需要原始凭证和档案编号。"]
        self.assertEqual(layer.decode({"quotes": items}, self.sentences, 16), ([], [], "", []))
        self.assertIsNone(layer._resolve(layer.Sentences.split("实际收费为45元且费用不退还。"), "5元且费用不退还。"))

    def test_relation_requires_visible_id_and_explicit_unqualified_predicate(self):
        data = {"links": [["P0", "账目验收", "原始凭证"], ["P0", "原始凭证", "账目验收"]]}
        point = {"spans": [{"quote": "账目验收依赖原始凭证。"}]}
        _, edges = layer.explicit_links(data, {"P0"}, [point])
        self.assertEqual([(e["from"], e["to"]) for e in edges], [("账目验收", "原始凭证")])
        self.assertFalse(layer.explicit_links(data, {"P1"}, [point])[1])
        for quote in ("账目验收不依赖原始凭证。", "假如账目验收依赖原始凭证。", "账目验收通过，归档依赖原始凭证。"):
            self.assertFalse(layer.explicit_links(data, {"P0"}, [{"spans": [{"quote": quote}]}])[1])

    def test_reduce_removes_redundant_copies_but_not_other_spans(self):
        span = self.rows[1]
        point = dict(text=span["quote"], spans=[span])
        node = dict(label="凭证", note=span["quote"], node_type="source", spans=[span])
        other = dict(label="另一主题", note="独立解释", spans=[self.rows[2]])
        rows = hierarchical_reduce.candidates([node, other], [], [point])
        self.assertEqual([r.key for r in rows], ["P0", "C1"])
        self.assertEqual(rows[0].body.count(span["quote"]), 1)
        self.assertIn(self.rows[2]["quote"], rows[1].body)
        self.assertIn("独立解释", rows[1].body)

    def _run(self, actions):
        with patch.object(longtext, "invoke_structured", side_effect=actions) as call, \
                patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            result = longtext.map_reduce(self.source, llm=self.llm)
        return result, call

    def test_model_statement_and_supplements_do_not_mask_invalid_count(self):
        claim = self.rows[1]["quote"]
        result, call = self._run([{"quotes": [claim, claim]}, {"ids": []},
                                  {"order": ["P0"]}])
        self.assertEqual(call.call_count, 3)
        self.assertEqual(call.call_args_list[0].kwargs["array_key"], "quotes")
        self.assertIn("限定条件紧随", call.call_args_list[-1].args[0])
        report = result["report"]
        self.assertEqual(report["unverified_points"], 0)
        origins = report["extraction_recovery"]["point_origins"]
        self.assertEqual(origins["model_statement"], 1)
        self.assertGreater(origins["local_supplement"], 0)
        self.assertEqual(sum(origins.values()), len(result["knowledge_contract"]["key_points"]))
        self.assertFalse(report["incomplete_chunks"])

    def test_partial_quote_is_local_repair_not_direct_statement(self):
        claim = "样本0组第0次验收需要原始凭证"
        result, _ = self._run([{"quotes": [claim]}, {"ids": []}, {"order": ["P0"]}])
        origins = result["report"]["extraction_recovery"]["point_origins"]
        self.assertEqual(origins["local_repair"], 1)
        self.assertEqual(origins["model_statement"], 0)
        self.assertIn(self.rows[1]["quote"], result["markdown"])

    def test_position_gap_uses_local_bounds_and_only_requests_uncovered_sentences(self):
        spans = [{"start": 200, "end": 500}, {"start": 260, "end": 380}, {"start": 1750, "end": 2000}]
        self.assertEqual(layer.coverage_gap(spans, 200, 1900), (300, 1550))
        claims = [self.rows[i]["quote"] for i in (1, 3, 5)]
        result, call = self._run([{"quotes": claims}, {"ids": [1]}, {"order": ["P0"]}])
        self.assertEqual(call.call_count, 3)
        self.assertNotIn(claims[0], call.call_args_list[1].args[0])
        self.assertEqual(result["report"]["extraction_recovery"]["gap_windows"], [0])
        origins = result["report"]["extraction_recovery"]["point_origins"]
        self.assertEqual(origins["model_statement"], 3)
        self.assertEqual(origins["model_selection"], 1)

    def test_well_covered_window_needs_only_map_and_reduce(self):
        claims = [self.rows[i]["quote"] for i in (1, 50, 99, 145)]
        result, call = self._run([{"quotes": claims}, {"order": ["P1", "P0"]}])
        self.assertEqual(call.call_count, 2)
        recovery = result["report"]["extraction_recovery"]
        self.assertEqual(recovery["direct_windows"], [0])
        self.assertEqual(recovery["attempted"], [])
        self.assertEqual(recovery["point_origins"]["model_statement"], 4)

    def test_supplement_is_display_only_even_when_reduction_suggests_an_edge(self):
        self.source += "\n账目验收依赖原始凭证。"
        q = "账目验收依赖原始凭证。"
        supplement = {"text": q, "kind": "evidence", "importance_reason": "补充主线未覆盖段落的原句",
                      "evidence": [q], "spans": [{"start": len(self.source) - len(q),
                                                "end": len(self.source), "quote": q}]}
        with patch.object(longtext.evidence_selection, "coverage_points", return_value=[supplement]):
            result, _ = self._run([{"quotes": [self.rows[i]["quote"] for i in (1, 50, 99, 145)]},
                                   {"order": ["P4"], "links": [["P4", "账目验收", "原始凭证"]]}])
        self.assertIn(q, result["markdown"])
        self.assertEqual(result["knowledge_contract"]["relations"], [])

    def test_selected_long_references_keep_literal_label_and_whole_evidence(self):
        for prefix, label in (("请查阅[验收记录](evidence/" + "item-" * 10 + "archive.json)", "验收记录"),
                              ("具体处理位于" + "folder/" * 10 + "snapshot-broker.ts", "snapshot-broker.ts")):
            quote = prefix + "，其余文件不参与本次审查。"
            self.source = quote + "\n" + self.source[100:]
            with patch.object(longtext.evidence_selection, "select",
                              return_value=[{"quote": quote, "start": 0, "end": len(quote)}]):
                result, _ = self._run([None, {"order": ["P0"]}])
            self.assertEqual(result["report"]["incomplete_chunks"], [])
            node, = result["knowledge_contract"]["nodes"]
            self.assertEqual(node["label"], label)
            self.assertEqual(node["evidence"][0]["quote"], quote)
            self.assertEqual(result["report"]["extraction_recovery"]["point_origins"]["model_selection"], 1)

    def test_empty_dense_and_id_pass_have_one_separate_schema_retry(self):
        q = self.rows[1]["quote"]
        legacy = {"concepts": [{"label": "验收", "evidence": q}],
                  "key_points": [{"text": q, "evidence": [q]}]}
        result, call = self._run([{"quotes": []}, {"ids": []}, legacy, {"order": ["P0"]}])
        recovery = result["report"]["extraction_recovery"]
        self.assertEqual(call.call_count, 4)
        self.assertEqual(recovery["schema_retries"], [0])
        self.assertEqual(recovery["point_origins"]["model_retry"], 1)
        self.assertEqual(recovery["point_origins"]["model_statement"], 0)
        empty, call = self._run([None, None, None])
        self.assertEqual(call.call_count, 3)
        self.assertEqual(empty["report"]["incomplete_chunks"], [0])
        self.assertFalse(empty["knowledge_contract"]["key_points"])

    def test_truncated_map_is_selection_not_statement(self):
        result, _ = self._run([OutputTruncated(), {"ids": [1]}, {"order": ["P0"]}])
        recovery = result["report"]["extraction_recovery"]
        self.assertEqual(recovery["truncated"], [0])
        self.assertEqual(recovery["point_origins"]["model_statement"], 0)
        self.assertEqual(recovery["point_origins"]["model_selection"], 1)

    def test_pipeline_cache_identity_tracks_extraction_prompt(self):
        base = graph_generation._generation_pipeline_fingerprint()
        self.assertTrue(base)
        with patch.object(layer, "PROMPT", layer.PROMPT + "new"):
            self.assertNotEqual(base, graph_generation._generation_pipeline_fingerprint())


class AttributionTests(unittest.TestCase):
    def test_disjoint_contributions_require_final_verifiable_evidence(self):
        source = "正文引用选择修复补充丢失"
        spans = [{"start": i, "end": i + 2, "quote": source[i:i + 2]} for i in range(0, len(source), 2)]
        points = [{"text": span["quote"], "evidence": [span]} for span in spans]
        sample = {"source_text": source, "key_points": points}
        row = {
            "sha256": hashlib.sha256(source.encode()).hexdigest(),
            "calls": [{"finish": "stop", "usage": {"prompt_tokens": 24, "completion_tokens": 6}}],
            "report": {"incomplete_chunks": []}, "seconds": 1,
            "proposals": [points[0], dict(points[1], text="改写"), points[-1]],
            "selections": points[:3],
            "contract": {"key_points": [*points[:4], dict(points[4], importance_reason="补充主线未覆盖段落的原句"),
                                        dict(points[-1], evidence=[dict(spans[-1], start=0)])]},
        }
        score = attribution(sample, row)
        self.assertEqual(score["stage"], ["statement", "citation", "selection", "repair", "supplement", "miss"])
        self.assertEqual(score["metrics"]["hits"], 5)
        with self.assertRaises(ValueError):
            attribution(dict(sample, source_text=source + "变更"), row)
