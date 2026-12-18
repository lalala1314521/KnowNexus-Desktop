"""Budget admission, evidence integrity and bounded fan-in, without a live endpoint."""
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from langchain_core.messages import AIMessage

from app.config import config
from app.services import generation_cache, graph_generation, knowledge, llm, longtext
from app.services.hierarchical_reduce import Candidate, reduce_prompt
from app.services import relation_claim_pipeline as pipeline
from app.services.relation_claim_pipeline import _source_windows, RELATION_CLAIM_EXTRACTION_PROMPT
from app.services.token_budget import BudgetExceeded, TokenBudget, model_budget


class BudgetTest(unittest.TestCase):
    def setUp(self):
        for key, value in (("LLM_CONTEXT_WINDOW", 0), ("LLM_OUTPUT_TOKENS", 0)):
            self.enterContext(patch.object(config, key, value))
        self.model = SimpleNamespace(context_window=8192, max_tokens=2048)

    def test_admission_and_output_reservation(self):
        budget = model_budget(self.model)
        self.assertEqual(budget.input_limit, 5888)
        self.assertTrue(budget.fits("A" * 5856))
        self.assertFalse(budget.fits("A" * 5856, ""))
        self.assertFalse(budget.fits("中文" * 1024))
        self.assertEqual(model_budget(model="moonshot-v1-8k").window, 8192)
        self.assertEqual(model_budget(Mock()).window, 128000)
        with patch.object(config, "LLM_CONTEXT_WINDOW", 4096):
            self.assertEqual(model_budget(self.model).window, 4096)
        with patch.object(config, "LLM_OUTPUT_TOKENS", 512):
            self.assertEqual(model_budget().output, 512)
            self.assertEqual(model_budget(self.model).output, 2048)

    def test_too_large_does_not_invoke_or_truncate(self):
        self.model.invoke = Mock()
        with self.assertRaises(BudgetExceeded):
            llm.invoke_structured("一" * 9000, llm=self.model)
        self.model.invoke.assert_not_called()
        with self.assertRaises(BudgetExceeded):
            longtext.extraction_chunks("x", SimpleNamespace(context_window=500))
        with patch.object(graph_generation, "map_reduce") as mr:
            mr.return_value = {"mermaid": "", "markdown": "# OK", "report": {"tier": "M"}}
            result = graph_generation._generate_graph_fields_impl(
                "x" * 7000, llm=self.model, generation_depth="overview",
            )
            self.assertEqual(result["long_text_tier"], "M")
            self.assertEqual(mr.call_args.args[0], "x" * 7000)

    def test_truncated_valid_json_is_not_success(self):
        for key, value in (("finish_reason", "length"), ("stop_reason", "max_tokens")):
            self.model.invoke = Mock(return_value=AIMessage(
                content='{"concepts":[{"label":"never publish"}]}', response_metadata={key: value},
            ))
            with self.assertRaises(BudgetExceeded):
                llm.invoke_structured("source", llm=self.model)
            output = graph_generation.generate_graph_fields("正文", llm=self.model, generation_depth="overview")
            self.assertIn("截断", output["error"])

    def test_unicode_rechunking_and_cache_verification(self):
        text = "a😊中文\n" * 5000
        budget = model_budget(self.model)
        chunks = longtext.extraction_chunks(text, self.model)
        self.assertGreater(len(chunks), 2)
        cursor = 0
        for c in chunks:
            self.assertLessEqual(c["char_start"], cursor)
            self.assertGreater(c["char_end"], cursor)
            cursor = c["char_end"]
            self.assertEqual(c["text"], text[c["char_start"]:cursor])
            budget.require(longtext._MAP_PROMPT.format(content=c["text"]))
        self.assertEqual(cursor, len(text))
        self.assertTrue(graph_generation._chunk_spans_match(chunks, text, self.model))
        self.assertFalse(graph_generation._chunk_spans_match(chunks, text))
        self.assertFalse(graph_generation._chunk_spans_match(chunks[:-1], text, self.model))
        self.assertIsNotNone(graph_generation._generation_pipeline_fingerprint())
        cursor = 0
        for start, end, segment in _source_windows(text, self.model):
            self.assertLessEqual(start, cursor)
            self.assertGreater(end, cursor)
            self.assertEqual(text[start:end], segment)
            budget.require(RELATION_CLAIM_EXTRACTION_PROMPT.replace("{source}", segment))
            cursor = end
        self.assertEqual(cursor, len(text))

    def test_alignment_fits_two_exact_endpoints_even_if_they_are_last(self):
        source = "甲依赖乙。丙依赖丁。"
        claims = [
            {"subject": a, "subject_quote": a, "object": b, "object_quote": b,
             "predicate": "依赖", "evidence": [f"{a}依赖{b}。"]}
            for a, b in (("甲", "乙"), ("丙", "丁"))
        ]
        nodes = [{"id": str(i), "label": f"干扰{i}", "note": "长" * 200} for i in range(200)]
        nodes.extend({"id": label, "label": label} for label in "甲乙丙丁")
        model = SimpleNamespace(context_window=16384, max_tokens=2048)
        prompts = []

        def invoke(prompt, **kwargs):
            model_budget(model).require(prompt)
            if not prompts:
                prompts.append(prompt)
                return {"claims": claims}
            index = len(prompts)
            prompts.append(prompt)
            claim = claims[index - 1]
            self.assertIn(claim["subject"], prompt)
            self.assertIn(claim["object"], prompt)
            self.assertNotIn("干扰199", prompt)
            return {"decisions": [{
                "claim_id": f"claim-{index}", "action": "map", "reason": "原文明确依赖",
                "from_node_id": claim["subject"], "to_node_id": claim["object"],
                "relation_type": "depends",
            }]}

        with patch.object(pipeline, "invoke_structured", side_effect=invoke):
            result = pipeline.generate_source_first_relations(source, nodes, llm=model, include_source_endpoints=True)
        self.assertEqual(len(prompts), 3)
        self.assertEqual(result["claims_mapped"], 2)
        self.assertEqual([r["evidence"][0]["start"] for r in result["relations"]], [0, 5])

    def test_cache_identity_includes_budget(self):
        with patch.object(generation_cache, "model_fingerprint", return_value="opaque"), \
             patch.object(generation_cache, "verified_source_identity", return_value=42):
            def key():
                return generation_cache.build_cache_key(
                    content="x", source_id="", source_version_id="", supplementary_info="",
                    output_format="both", selected_chapters=[], learning_goal="", generation_depth="",
                    model=self.model, pipeline_fingerprint="a" * 64,
                )[0]
            initial = key()
            self.model.context_window *= 2
            self.assertNotEqual(key(), initial)
            changed = key()
            self.model.max_tokens *= 2
            self.assertNotEqual(key(), changed)

    def test_ask_preserves_question_when_history_would_crowd_out_evidence(self):
        with patch.object(config, "LLM_CONTEXT_WINDOW", 8192), \
             patch.object(knowledge, "_conversation_context_with_count", return_value=("旧" * 5000, 3)), \
             patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "test")), \
             patch.object(knowledge, "ask_llm", return_value="回答") as ask:
            response = knowledge.answer_question("完整问题", use_database=False, web_fallback=False)
        self.assertTrue(response["context_usage"]["token_budget"]["history_omitted"])
        self.assertNotIn("旧", str(ask.call_args))
        self.assertIn("完整问题", str(ask.call_args))


class ReductionTest(unittest.TestCase):
    def test_multiple_levels_terminate_and_unknown_ids_never_reach_the_next_level(self):
        rows = [Candidate(f"P{i}", f"条件{i}的依据", i) for i in range(500)]
        budget = TokenBudget(4096, 1024, 256)
        calls = []

        def choose(prompt):
            budget.require(prompt)
            calls.append(prompt)
            return {"keep": ["P99999"]}

        prompt, stats, _ = reduce_prompt(rows, chunks=15, template=longtext._REDUCE_PROMPT,
                                      directives="保留条件", budget=budget, invoke=choose)
        self.assertGreater(stats["levels"], 1)
        self.assertEqual(stats["groups"], len(calls))
        self.assertEqual(stats["fallback_groups"], len(calls))
        self.assertNotIn("P99999", prompt)
        self.assertIn("P0 ", prompt)
        self.assertIn("P499 ", prompt)
        self.assertIn("保留条件", prompt)
        budget.require(prompt)

    def test_cancel_stops_intermediate_calls(self):
        from app.services.jobs import JobCancelled

        invoke = Mock(side_effect=JobCancelled("cancelled"))
        with self.assertRaises(JobCancelled):
            reduce_prompt([Candidate(f"P{i}", "依据", i) for i in range(200)], chunks=10,
                          template=longtext._REDUCE_PROMPT, directives="",
                          budget=TokenBudget(4096, 1024, 256), invoke=invoke)
        invoke.assert_called_once()

    def test_outline_recovers_definitions_without_turning_unverified_notes_into_facts(self):
        from app.services.hierarchical_reduce import supplement_outline

        source = "甲的定义。乙的条件。"
        span = {"quote": "甲的定义。", "start": 0, "end": 5, "valid": True}
        nodes = [{"note": "无依据解释", "evidence": [
            span, span, {**span, "quote": "伪造说明"}, {**span, "valid": False},
        ]}]
        result = supplement_outline("## 主线依据\n- 乙的条件。", nodes, source)
        self.assertEqual(result.count("甲的定义。"), 1)
        self.assertNotIn("伪造", result)
        self.assertNotIn("无依据", result)
        self.assertEqual(result, supplement_outline(result, nodes, source))

    def test_only_whole_rows_can_advance(self):
        rows = [Candidate("P0", "正文" * 1500, 0), Candidate("P1", "限制", 1)]
        prompt, stats, _ = reduce_prompt(
            rows, chunks=2, template=longtext._REDUCE_PROMPT, directives="",
            budget=TokenBudget(4096, 1024, 256), invoke=Mock(side_effect=AssertionError),
        )
        self.assertEqual(stats["oversize_rows"], 1)
        self.assertNotIn("正文", prompt)
        self.assertIn("限制", prompt)

    def test_numeric_evidence_recovery_requires_a_unique_local_sentence(self):
        target = "华北订单从22%变为28%。"
        for text, accepted in ((target, True), (target * 2, False), ("华北订单为122%及28%。", False),
                               ("西南物流从22%变为28%。", False)):
            chunk = {"char_start": 300, "text": "另有数据。" + text}
            point = {"text": "订单由28%降至22%", "evidence": ["另有数据。"], "spans": [{"quote": "另有数据。"}]}
            issues = []
            result = longtext._verify_quantities([point], chunk, issues, "points")[0]
            self.assertEqual(issues[0]["code"], "quantity_mismatch")
            self.assertEqual(bool(result["spans"]), accepted)
            if accepted:
                self.assertEqual(result["text"], target)
                self.assertEqual(result["spans"][0]["start"], 305)
                self.assertEqual(result["kind"], "evidence")

    def test_graph_does_not_attach_real_quote_to_unmentioned_endpoint(self):
        source = "东站节电。西站缺测。"
        first = {
            "concepts": [{"label": "东站", "evidence": "东站节电。"},
                         {"label": "西站", "evidence": "西站缺测。"}],
            "relations": [{"from": "东站", "to": "西站", "relation_type": "supports", "evidence": ["东站节电。"]}],
        }
        with patch.object(longtext, "invoke_structured", side_effect=[first, {"order": []}]), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            output = longtext.map_reduce(source, llm=object())
        self.assertNotIn("-->", output["mermaid"])
        self.assertEqual(output["report"]["withheld_relations"], 1)
        self.assertEqual(output["knowledge_contract"]["relations"][0]["review_status"], "pending")

    def test_reducer_cannot_add_claim_by_borrowing_a_valid_quote(self):
        source = "雨天禁用。"
        first = {
            "concepts": [{"label": "雨天", "evidence": source}],
            "key_points": [{"text": "雨天禁用", "kind": "condition", "evidence": [{"quote": source}]},
                           {"text": "未核实", "kind": "condition", "evidence": [{"quote": "虚构"}]}],
        }
        final = {"markdown": "伪造结论", "mermaid": "graph TD\nA[虚假] --> B[关系]",
                 "order": ["P9", "P0"],
                 "key_points": [{"text": "雨天可以使用", "evidence": [{"quote": source}]}]}
        with patch.object(longtext, "invoke_structured", side_effect=[first, final]), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            output = longtext.map_reduce(source, llm=object())
        self.assertIn("雨天禁用", output["markdown"])
        self.assertNotIn("伪造", output["markdown"])
        self.assertEqual(output["report"]["unverified_points"], 1)
        self.assertNotIn("-->", output["mermaid"])
        self.assertIn("N0", output["mermaid"])
        points = output["knowledge_contract"]["key_points"]
        self.assertEqual([p["text"] for p in points], ["雨天禁用"])
        self.assertEqual(points[0]["evidence"][0]["start"], 0)
