"""Production contracts and negative controls for model-directed extraction."""
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.config import config
from app.services import graph_generation, layered_extraction, longtext, native_extraction, question_grounding
from app.services.evidence_context import Sentences
from app.services.token_budget import OutputTruncated, TokenBudget


class NativeSelectionTests(unittest.TestCase):
    def setUp(self):
        self.rows = [f"本期第{i}号档案由项目负责人确认，验收之后才能移交。"
                     for i in range(1, 57)]
        self.source = "\n".join(self.rows)
        self.sentences = Sentences.split(self.source)
        self.plan = native_extraction.prepare(self.sentences, TokenBudget(16384, 2048, 512))
        self.enterContext(patch.object(config, "NATIVE_EXTRACTION_MODELS", frozenset({"tested"})))
        self.enterContext(patch.object(config, "QUESTION_VERIFICATION_MODELS", frozenset({"tested"})))
        self.model = SimpleNamespace(model_name="tested", context_window=16384, max_tokens=2048)
        self.ids = {key: [1, 7, 14] for key in self.plan.groups}

    def test_object_protocol_is_opt_in_and_cache_sensitive(self):
        self.enterContext(patch.object(config, "NATIVE_EXTRACTION_MODELS", frozenset()))
        self.enterContext(patch.object(config, "OBJECT_EXTRACTION_MODELS", frozenset()))
        baseline = graph_generation._generation_pipeline_fingerprint()
        with patch.object(config, "OBJECT_EXTRACTION_MODELS", frozenset({"tested"})):
            fingerprint = graph_generation._generation_pipeline_fingerprint()
            self.assertNotEqual(baseline, fingerprint)
            with patch.object(layered_extraction, "OBJECT_PROMPT", "different"):
                self.assertNotEqual(fingerprint, graph_generation._generation_pipeline_fingerprint())
            with patch.object(longtext, "invoke_structured", return_value={"quotes": self.rows[:2]}) as invoke:
                payload = longtext._extract_chunk_payload(self.source, self.model)
            prompt = invoke.call_args.args[0]
            self.assertIn("<原文>\n" + self.source + "\n</原文>", prompt)
            self.assertIn("quotes", prompt)
            self.assertEqual([p["text"] for p in payload[3]], self.rows[:2])

    def test_object_protocol_keeps_original_global_order_request(self):
        with patch.object(config, "NATIVE_EXTRACTION_MODELS", frozenset()), \
                patch.object(config, "OBJECT_EXTRACTION_MODELS", frozenset({"tested"})), \
                patch.object(longtext, "invoke_structured", side_effect=[
                    {"quotes": self.rows[::6]}, {"order": ["P0", "P1", "P2"]},
                ]) as invoke:
            longtext.map_reduce(self.source, llm=self.model)
        self.assertEqual(invoke.call_count, 2)
        self.assertIn(layered_extraction.REDUCE.split("。")[0], invoke.call_args.args[0])

    def test_object_protocol_never_trims_text_to_fit(self):
        budget = TokenBudget(16384, 2048, 512)
        default = layered_extraction.prepare(self.source, budget)[0]
        exact = TokenBudget(budget.cost(default) + 2048 + 512, 2048, 512)
        prompt = layered_extraction.prepare(self.source, exact, object_mode=True)[0]
        self.assertEqual(prompt, default)

    def test_grouped_protocol_keeps_precedence(self):
        with patch.object(config, "OBJECT_EXTRACTION_MODELS", frozenset({"tested"})), \
                patch.object(longtext, "invoke_structured", return_value=self.ids) as invoke:
            longtext._extract_chunk_payload(self.source, self.model)
        self.assertEqual(invoke.call_args.args[0], self.plan.prompt)

    def test_only_exactly_enabled_models_change_protocol_and_cache(self):
        fingerprint = graph_generation._generation_pipeline_fingerprint()
        with patch.object(config, "NATIVE_EXTRACTION_MODELS", frozenset({"tested-v2"})):
            self.assertNotEqual(fingerprint, graph_generation._generation_pipeline_fingerprint())
            self.assertFalse(native_extraction.enabled(self.model, config.NATIVE_EXTRACTION_MODELS))
            with patch.object(longtext, "invoke_structured", return_value={"quotes": []}) as call:
                longtext._extract_chunk_payload(self.source, self.model)
            self.assertTrue(call.call_args.args[0].endswith(self.source))

    def test_complete_input_or_fallback(self):
        for line in self.rows:
            self.assertEqual(self.plan.prompt.count(line), 1)
        self.assertIsNone(native_extraction.prepare(self.sentences, TokenBudget(4096, 2048, 512)))
        self.assertIsNone(native_extraction.prepare(self.sentences, TokenBudget(16384, 512, 512)))

    def test_invalid_reference_cannot_borrow_from_adjacent_group(self):
        for value in ([True], [0], [-1], [1, 15], 2, ["2"], [1.0], [1, 2, 3, 4]):
            with self.subTest(value=value):
                data = {"1": value, "2": [1, 1]}
                points = native_extraction.resolve(data, self.plan, self.sentences)[3]
                self.assertEqual([p["text"] for p in points], [self.rows[14]])

    def test_offsets_disambiguate_identical_sentences(self):
        rows = list(self.rows)
        rows[14] = rows[0]
        sentences = Sentences.split("\n".join(rows))
        result = native_extraction.resolve({"2": [1]}, self.plan, sentences)
        span = result[3][0]["evidence"][0]
        self.assertEqual(span["start"], sentences.starts[14])
        self.assertEqual(sentences.text[span["start"]:span["end"]], self.rows[0])

    def generate(self, responses):
        with patch.object(longtext, "invoke_structured", side_effect=responses) as invoke, \
                patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            result = longtext.map_reduce(self.source, llm=self.model)
        self.assertEqual(invoke.call_count, len(responses))
        self.assertFalse(result["report"]["incomplete_chunks"])
        return result

    def test_native_choices_are_neither_written_summaries_nor_supplements(self):
        result = self.generate([self.ids, {"order": ["P0", "P5", "P11"]}])
        recovery = result["report"]["extraction_recovery"]
        self.assertEqual(recovery["native_windows"], [0])
        origins = recovery["point_origins"]
        self.assertEqual(origins["model_pointer"], 12)
        self.assertEqual(origins["model_statement"] + origins["local_supplement"], 0)
        points = result["knowledge_contract"]["key_points"]
        self.assertEqual(sum(origins.values()), len(points))
        self.assertIn(self.rows[-1], result["markdown"])
        for p in points:
            self.assertNotIn("_native_choice", p)
            for s in p["evidence"]:
                self.assertEqual(self.source[s["start"]:s["end"]], s["quote"])

    def test_invalid_numbering_has_one_separate_verbatim_pass(self):
        quotes = [self.rows[i] for i in (0, 12, 24, 36, 48, 55)]
        result = self.generate([{"1": 0, "2": []}, {"quotes": quotes}, {"order": ["P1"]}])
        recovery = result["report"]["extraction_recovery"]
        self.assertEqual(recovery["schema_retries"], [0])
        self.assertEqual(recovery["verbatim_retries"], [0])
        self.assertEqual(recovery["point_origins"]["model_retry"], 6)
        self.assertEqual(recovery["point_origins"]["model_pointer"], 0)

    def test_paragraph_recovery_never_changes_model_requests_or_order(self):
        quotes = [self.rows[i] for i in (0, 12, 24, 36, 48, 55)]
        decision = {"order": ["P0", "P2", "P5"]}
        restored = self.rows[1] + self.rows[2]
        with patch.object(longtext, "invoke_structured", side_effect=[
                {"quotes": quotes}, decision, {"quotes": [restored, *quotes]}, decision]) as invoke, \
                patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            before = longtext.map_reduce(self.source, llm=self.model)
            after = longtext.map_reduce(self.source, llm=self.model)
        self.assertEqual(invoke.call_args_list[:2], invoke.call_args_list[2:])
        self.assertEqual(before["report"]["reduction"], after["report"]["reduction"])
        self.assertEqual(before["knowledge_contract"]["nodes"], after["knowledge_contract"]["nodes"])
        self.assertEqual(after["report"]["extraction_recovery"]["point_origins"]["boundary_repair"], 2)
        self.assertIn(self.rows[2], after["markdown"])
        self.assertNotIn(self.rows[2], after["markdown"].split("## 分段重点")[0])

    def test_fingerprint_covers_both_protocols(self):
        original = graph_generation._generation_pipeline_fingerprint()
        self.assertTrue(original)
        for module, name in ((native_extraction, "prepare"), (question_grounding, "verify_answer")):
            with patch.object(module, name, question_grounding._supported):
                self.assertNotEqual(graph_generation._generation_pipeline_fingerprint(), original)


class ParagraphAlignmentTests(unittest.TestCase):
    first = "所有合格项目必须通过初步验收。"
    second = "通过初步验收也不得免除年度检查。"

    def test_only_complete_source_sentences_restore_their_boundary(self):
        source = self.first + "\r\n" + self.second
        plan = Sentences.split(source)
        points = layered_extraction.decode({"quotes": [self.first + self.second]}, plan, 3)[3]
        self.assertEqual([p["text"] for p in points], [self.first, self.second])
        for point in points:
            self.assertTrue(point["_restored_boundary"])
            span, = point["evidence"]
            self.assertEqual(source[span["start"]:span["end"]], span["quote"])

    def test_join_cannot_cross_omissions_ambiguity_or_rewrites(self):
        joined = self.first + self.second
        for source, proposal in (
            (self.first + "\n另一条规定。\n" + self.second, joined),
            (self.first + "\n" + self.second, joined.replace("不得", "可以")),
            (self.first + "\n" + self.second, joined[2:]),
            (self.first[:-1] + "\n" + self.second, self.first[:-1] + self.second),
            ("\n".join([self.first, self.second] * 2), joined),
        ):
            with self.subTest(source=source, proposal=proposal):
                pts = layered_extraction.decode({"quotes": [proposal]}, Sentences.split(source), 5)[3]
                self.assertFalse(pts)

    def test_alignment_cannot_displace_an_original_choice(self):
        other = "最后一条规定将在下年度开始实行。"
        source = "\n".join((self.first, self.second, other))
        data = {"quotes": [self.first + self.second, other]}
        items = layered_extraction.decode(data, Sentences.split(source), 1)[3]
        self.assertEqual([p["text"] for p in items], [other])


class QuestionAuditTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(config, "NATIVE_EXTRACTION_MODELS", frozenset({"tested"})))
        self.enterContext(patch.object(config, "QUESTION_VERIFICATION_MODELS", frozenset({"tested"})))
        self.model = SimpleNamespace(model_name="tested", invoke=lambda messages: None, context_window=8192, max_tokens=1024)
        self.q = "移交工作须由谁负责？"
        self.source = "移交工作由档案管理员负责。"
        self.evidence = [{"start": 0, "end": len(self.source), "quote": self.source}]

    def test_supported_paraphrase_needs_a_literal_answer(self):
        audit = {}
        with patch("app.services.llm.invoke_structured", return_value={"supported": True, "answer": "档案管理员"}) as ask:
            actual = question_grounding.ground(self.q, "", self.source, self.evidence, llm=self.model, audit=audit)
        self.assertEqual(actual, (self.q, "model"))
        self.assertEqual(audit, {"answer": "档案管理员"})
        self.assertEqual(ask.call_count, 1)

    def test_rejects_unsupported_fabricated_and_copied_answers(self):
        for answer in (None, {"supported": 1, "answer": "档案管理员"},
                       {"supported": False, "answer": "档案管理员"}, {"supported": True, "answer": "财务部"},
                       {"supported": True, "answer": "移交工作"}, {"supported": True, "answer": ["管理员"]}):
            with patch("app.services.llm.invoke_structured", return_value=answer):
                result = question_grounding.ground(self.q, "", self.source, self.evidence, llm=self.model)
                self.assertNotEqual(result[1], "model")

    def test_unbound_or_over_budget_evidence_never_sent(self):
        with patch("app.services.llm.invoke_structured") as ask:
            question_grounding.ground(self.q, "", self.source, [dict(self.evidence[0], start=1)], llm=self.model)
            self.model.context_window = 1200
            question_grounding.ground(self.q, "", self.source, self.evidence, llm=self.model)
        ask.assert_not_called()

    def test_unqualified_model_does_not_request_an_extra_judgment(self):
        with patch.object(config, "QUESTION_VERIFICATION_MODELS", frozenset()), \
                patch("app.services.llm.invoke_structured") as ask:
            result = question_grounding.ground(self.q, "", self.source, self.evidence, llm=self.model)
            self.assertNotEqual(result[1], "model")
            ask.assert_not_called()

    def test_truncated_judgment_never_passes(self):
        with patch("app.services.llm.invoke_structured", side_effect=OutputTruncated()):
            self.assertIsNone(question_grounding.verify_answer(self.q, [self.source], self.model))

    def test_repeated_fragment_does_not_become_the_topic(self):
        text = "大家站起來。\n門外響起來。\n小鳥飛起來。"
        spans = [{"start": text.index(s), "end": text.index(s) + len(s), "quote": s} for s in text.splitlines()]
        self.assertEqual(question_grounding.ground("", "", text, spans, llm=self.model), ("", "withheld"))

    def test_single_pass_keeps_supported_rewording(self):
        contract = {"main_question": self.q, "key_points": [{"text": self.source, "evidence": [self.source]}]}
        with patch("app.services.llm.invoke_structured", return_value={"supported": True, "answer": "档案管理员"}):
            result = question_grounding.check_single(contract, self.source, llm=self.model)
        self.assertEqual(result["main_question"], self.q)
        self.assertEqual(result["question_origin"], "model")
