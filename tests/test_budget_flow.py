"""P0-B. Offline contracts for admission, actual evidence and terminal events."""
from pathlib import Path
from types import SimpleNamespace
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

import httpx
from langchain_core.messages import AIMessage, HumanMessage

from app.config import config
from app.services import generation_observability, knowledge, longtext
from app.services import relation_claim_pipeline as claims
from app.services import token_budget as tb
from app.services.anthropic_adapter import AnthropicCompatibleChat


class BudgetFlowTest(unittest.TestCase):
    def setUp(self):
        for key, value in (("LLM_CONTEXT_WINDOW", 8192), ("LLM_OUTPUT_TOKENS", 2048),
                           ("LLM_TOKENIZER_MODEL", ""), ("LLM_TOKENIZER_PATH", "")):
            self.enterContext(patch.object(config, key, value, create=True))
        self.model = SimpleNamespace(model_name="fixture", context_window=8192, max_tokens=2048)

    def test_one_emoji_does_not_shrink_other_windows(self):
        text = "a" * 12500 + "😀" + "文字" * 2100 + "b" * 10300
        budget = tb.model_budget(self.model)
        chunks = longtext.extraction_chunks(text, self.model)
        # Derive the ASCII capacity from the actual, output-bounded template.
        with patch.object(longtext, "invoke_structured", return_value={}) as invoke:
            longtext._legacy_map("", "", budget, self.model)
            capacity = budget.input_limit - budget.cost(invoke.call_args.args[0])
        self.assertEqual(len(chunks[0]["text"]), capacity)
        self.assertEqual(len(chunks[-2]["text"]), capacity)
        for ranges in (
            [(c["char_start"], c["char_end"], c["text"]) for c in chunks],
            claims._source_windows(text, self.model),
        ):
            self.assertGreaterEqual(len(ranges[0][2]), capacity)
            end = 0
            for left, right, body in ranges:
                self.assertLessEqual(left, end)
                self.assertGreater(right, end)
                self.assertEqual(text[left:right], body)
                end = right
            self.assertEqual(end, len(text))
        with patch.object(longtext, "invoke_structured", return_value={}) as invoke:
            for chunk in chunks:
                body = chunk["text"]
                longtext._legacy_map(body, body, budget, self.model)
                prompt = invoke.call_args.args[0]
                budget.require(prompt)
                self.assertIn(body, prompt)
                self.assertIn("重点最多", prompt)
        for _, _, body in claims._source_windows(text, self.model):
            budget.require(claims.RELATION_CLAIM_EXTRACTION_PROMPT.replace("{source}", body))

    def test_dense_plan_reserves_the_prompt_that_will_actually_run(self):
        sentence = "档案中心要求保留全部验收材料和原件副本，信息不完整时须退回，并将理由记录在项目登记表中，待承办部门补交凭证后才可重新申请，复核期间不得提前归档。"
        text = "".join(f"第{i}批{sentence}" for i in range(17))
        self.assertGreater(len(text), 1200)
        budget = tb.model_budget(self.model)
        self.assertFalse(budget.fits(longtext._MAP_PROMPT.format(content=text)))
        chunks = longtext.extraction_chunks(text, self.model)
        self.assertEqual([c["text"] for c in chunks], [text])
        with patch.object(longtext, "invoke_structured", return_value={"quotes": []}) as invoke, \
             patch.object(longtext.evidence_selection, "select", return_value=[]), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            result = longtext.map_reduce(text, llm=self.model)
        self.assertIn(text, invoke.call_args_list[0].args[0])
        for call in invoke.call_args_list:
            budget.require(call.args[0])
        self.assertEqual(result["report"]["incomplete_chunks"], [0])

    def test_density_respects_the_output_slots_even_when_input_fits(self):
        text = "".join(f"第{i}次校验需要原始凭证，缺少凭证时不得归档。" for i in range(62))
        self.assertIsNotNone(longtext.layered_extraction.prepare(text, tb.model_budget(self.model)))
        chunks = longtext.extraction_chunks(text, self.model)
        self.assertGreater(len(chunks), 1)
        cursor = 0
        for chunk in chunks:
            self.assertLessEqual(chunk["char_start"], cursor)
            self.assertGreater(chunk["char_end"], cursor)
            cursor = chunk["char_end"]
            self.assertEqual(text[chunk["char_start"]:cursor], chunk["text"])
        self.assertEqual(cursor, len(text))
        self.model.max_tokens = 4096
        self.model.context_window = config.LLM_CONTEXT_WINDOW = 16384
        self.assertLess(len(longtext.extraction_chunks(text, self.model)), len(chunks))

    def test_legacy_point_capacity_tracks_the_extraction_budget(self):
        for output in (1024, 2048, 8192):
            budget = tb.TokenBudget(16384, output, 512)
            prompt = longtext._map_prompt("存档范围", budget)
            slots = min(24, output // longtext.layered_extraction.TOKENS_PER_QUOTE)
            self.assertIn(f"重点最多 {slots} 条", prompt)
            self.assertIn(f"关系最多 {min(12, output // 600)} 条", prompt)

    def test_short_legacy_tail_gets_an_output_quota(self):
        with patch.object(longtext, "invoke_structured", return_value={}) as invoke:
            body = "甲限制乙，雨天禁用。"
            longtext._legacy_map(body, body, tb.model_budget(self.model), self.model)
            self.assertIn("关系最多", invoke.call_args.args[0])
            self.assertIn(body, invoke.call_args.args[0])

    def test_exact_counter_is_local_model_bound_and_not_padded_or_truncated(self):
        encoder = Mock()
        encoder.encode.side_effect = lambda text, add_special_tokens: SimpleNamespace(ids=list(text))
        library = SimpleNamespace(Tokenizer=Mock(from_str=Mock(return_value=encoder)))
        with tempfile.TemporaryDirectory() as directory, patch.dict(sys.modules, tokenizers=library):
            asset = Path(directory) / "tokenizer.json"
            asset.write_text("{}", encoding="utf8")
            config.LLM_TOKENIZER_PATH = str(asset)
            config.LLM_TOKENIZER_MODEL = "fixture"
            old = tb.model_budget(self.model)
            self.assertEqual(old.cost("文😀"), 34)
            encoder.no_padding.assert_called_once()
            encoder.no_truncation.assert_called_once()
            self.assertEqual(tb.model_budget(model="unrelated").cost("文😀"), 39)
            asset.write_text('{"new":1}', encoding="utf8")
            self.assertNotEqual(old.report()["counter"], tb.model_budget(self.model).report()["counter"])
            config.LLM_TOKENIZER_PATH = str(asset) + ".absent"
            self.assertEqual(tb.model_budget(self.model).cost("文😀"), 39)

    def test_focus_full_prompt_budget_and_exact_source(self):
        for body in ("status is pending. " * 120, "雨天须停用。" * 950):
            passage = dict(text=body, char_start=17, source_id="s", source_version_id="v",
                           version_number=1, title="验收记录")
            sent = []
            with patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "fixture")), \
                 patch.object(knowledge, "_resolve_ask_scope", return_value=(["v"], None, "f")), \
                 patch("app.memory.repos.source_repo.read_focused_passage", return_value=passage), \
                 patch.object(knowledge, "ask_llm", return_value="待核对") as ask:
                result = knowledge.answer_question("概述资料", focus={}, web_fallback=False, on_context=sent.append)
            question, context = ask.call_args.args
            budget = tb.model_budget(self.model)
            cost = budget.cost(knowledge._ASK_SYSTEM, knowledge._ask_user_message(question, context, ""))
            self.assertLessEqual(cost, budget.input_limit)
            self.assertEqual(sent[0]["prompt_tokens"], cost)
            if body.isascii():
                self.assertIn(body, context)
            for source in result["sources"]:
                loc = source["locator"]
                excerpt = source["context_excerpt"].partition("\n")[2]
                self.assertTrue(excerpt.strip())
                self.assertIn(excerpt, context)
                self.assertEqual(body[loc["char_start"] - 17:loc["char_end"] - 17], excerpt)

    def test_unreadable_clipped_evidence_does_not_count(self):
        self.assertFalse(knowledge._evidence_window("😀文字", 1, "无匹配")[1].strip())
        self.assertEqual(knowledge._evidence_window("\n😀abcde", 5, "无匹配"), (0, "\n😀abc"))
        self.assertEqual(knowledge._evidence_window("否", 1, "否"), (0, "否"))

    def test_partial_answer_is_flagged_in_stream_and_never_remembered(self):
        def limited(*args, meta_out, on_token, **kwargs):
            meta_out["finish_reason"] = "model_context_window_exceeded"
            on_token("核准条件为")
            return "核准条件为"
        chunks = []
        with patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "fixture")), \
             patch.object(knowledge, "ask_llm", side_effect=limited), \
             patch.object(knowledge, "_remember_ask_turn") as remember:
            result = knowledge.answer_question("条件？", use_database=False, web_fallback=False, on_token=chunks.append)
        self.assertTrue(result["partial"])
        self.assertEqual("".join(chunks), result["answer"])
        self.assertIn("不完整", result["answer"])
        remember.assert_not_called()

    def test_anthropic_stream_stop_with_no_usage(self):
        sse = 'data: {"type":"message_delta","delta":{"stop_reason":"max_tokens"}}\n\n'
        transport = httpx.MockTransport(lambda _: httpx.Response(200, text=sse))
        model = AnthropicCompatibleChat(model="fixture", api_key="stub", endpoint_url="https://mock.invalid",
                                        reasoning_effort="high", max_tokens=2048)
        with patch("app.services.anthropic_adapter.httpx.Client", return_value=httpx.Client(transport=transport)):
            chunks = list(model.stream([HumanMessage(content="测试")]))
        self.assertTrue(chunks)
        with self.assertRaises(tb.OutputTruncated):
            tb.reject_truncated(chunks[-1])
        planned = tb.model_budget(provider="anthropic_compatible", model="fixture", reasoning_effort="high")
        self.assertEqual(planned.output, model.effective_max_tokens)

    def test_fast_reading_recognizes_deepseek_model_on_compatible_gateway(self):
        from app.services import llm
        for name, expected in (("DeepSeek-Flash", {"thinking": {"type": "disabled"}}), ("other", None)):
            with self.subTest(model=name), patch(
                "app.services.model_profiles.active_model_configuration",
                return_value=("openai_compatible", name, "test-only", "https://api.minimaxi.com/v1"),
            ), patch("langchain_openai.ChatOpenAI") as create:
                llm.get_fast_llm()
                self.assertEqual(create.call_args.kwargs.get("extra_body"), expected)
                llm.get_llm()
                self.assertNotIn("extra_body", create.call_args.kwargs)

    def test_responses_api_incomplete_and_usage(self):
        response = AIMessage(content="{}", response_metadata={
            "status": "incomplete", "incomplete_details": {"reason": "max_output_tokens"},
            "usage": {"input_tokens": 17, "output_tokens": 11, "total_tokens": 28},
        })
        with self.assertRaises(tb.OutputTruncated):
            tb.reject_truncated(response)
        self.assertEqual(generation_observability.provider_usage(response)["total_tokens"], 28)

    def test_summary_uses_full_outline_or_stays_local(self):
        from app.services import generation_postprocess as memory

        work = dict(graph_id="g", input_sha="a", core_sha="b", identity={}, llm=self.model)
        self.model.invoke = Mock(return_value=AIMessage(content='{"summary":"核验通过","key_points":[]}'))
        with patch.object(memory, "ensure_job_active"), patch.object(config, "MAX_CONTENT_LENGTH", 8), \
             patch.object(memory, "_memory_source", side_effect=["首段\n" + "内容" * 32 + "必须保留尾段", "正文" * 5000]):
            result = memory._prepare_memory_work({}, **work)
            self.assertEqual(result["summary"], "核验通过")
            self.assertIn("必须保留尾段", self.model.invoke.call_args.args[0][0].content)
            oversize = memory._prepare_memory_work({}, **work)
            self.assertTrue(oversize["memory_status"].startswith("fallback"))
            self.model.invoke.assert_called_once()

    def test_bound_tools_are_charged_and_partial_tool_calls_are_not_executed(self):
        from app.services import llm

        client = SimpleNamespace(bound=self.model, kwargs={"tools": [{"description": "工具" * 2000}]},
                                 invoke=Mock(return_value=AIMessage(content="ok")))
        with self.assertRaises(tb.BudgetExceeded):
            llm.invoke_safe(client, [HumanMessage(content="问题")], context="react_agent")
        client.invoke.assert_not_called()
        client.kwargs["tools"] = []
        previous = AIMessage(content="", tool_calls=[{"name": "search", "args": {"text": "甲" * 2000}, "id": "t"}])
        with self.assertRaises(tb.BudgetExceeded):
            llm.invoke_safe(client, [previous], context="react_agent")
        client.invoke.assert_not_called()
        client.invoke.return_value = AIMessage(content="", response_metadata={"finish_reason": "length"},
                                               tool_calls=[{"name": "search", "args": {}, "id": "t"}])
        with self.assertRaises(tb.OutputTruncated):
            llm.invoke_safe(client, [HumanMessage(content="小问题")], context="react_agent")

    def test_qa_admission_does_not_bill_a_rejected_question(self):
        self.model.invoke = Mock()
        with patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "fixture")), \
             patch("app.services.model_profiles.model_available", return_value=True), \
             patch.object(knowledge, "get_llm", return_value=self.model), \
             patch.object(knowledge, "_remember_ask_turn") as remember:
            result = knowledge.answer_question("保留" * 2000, use_database=False, web_fallback=False)
        self.assertEqual(result["question"], "保留" * 2000)
        self.assertEqual(result["context_usage"]["total_tokens"], 0)
        self.assertIn("预算", result["answer"])
        self.model.invoke.assert_not_called()
        remember.assert_not_called()

    def test_exact_excerpt_shrinks_but_never_moves_outside_its_source(self):
        text = "无关段落。" * 50 + "雨天必须停用。"
        part = "[原文]\n" + text
        hit = {"type": "source_index_chunk", "source_version_id": "v", "context_excerpt": part,
               "locator": {"kind": "source_version_chunk", "locator_status": "exact",
                           "char_start": 23, "char_end": len(text) + 23}}
        result = knowledge._fit_source(hit, "雨天", lambda s: len(s.encode()) < 73)
        body = result["context_excerpt"].split("\n", 1)[1]
        self.assertIn("雨天必须停用。", body)
        self.assertEqual(result["snippet"], body)
        loc = result["locator"]
        self.assertEqual(text[loc["char_start"] - 23:loc["char_end"] - 23], body)
        self.assertEqual(hit["locator"]["char_start"], 23)
        self.assertIsNone(knowledge._fit_source(hit, "雨天", lambda s: len(s) <= 2))

    def test_impossible_prompt_is_not_a_search_miss(self):
        with patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "fixture")), \
             patch.object(knowledge, "_resolve_ask_scope", return_value=(["v"], None, "fixture")), \
             patch.object(knowledge, "build_knowledge_context_detailed", return_value=("", [], {})) as lookup, \
             patch.object(knowledge, "_web_retrieval", return_value=([], [])) as web, \
             patch.object(knowledge, "_remember_ask_turn") as remember, \
             patch.object(knowledge, "ask_llm") as ask:
            result = knowledge.answer_question("越界" * 3000, use_database=True, web_fallback=True)
        self.assertIn("预算", result["answer"])
        self.assertEqual(result["context_usage"]["total_tokens"], 0)
        for method in (lookup, web, remember, ask):
            method.assert_not_called()

    def test_isolated_emoji_at_a_sentence_boundary_is_not_text(self):
        self.assertFalse(knowledge._evidence_window("😀\n正文", 1, "无匹配")[1].strip())

    def test_token_merges_cannot_trap_reduction_with_one_row(self):
        from app.services.hierarchical_reduce import Candidate, reduce_prompt

        count = 0

        def nonlinear(text):
            nonlocal count
            count += 1
            if count > 40:
                raise AssertionError("no progress")
            return 9000 if "开头" in text and "P0" in text else len(text)
        budget = tb.TokenBudget(4096, 1024, 128, "fixture", nonlinear)
        prompt, report, keys = reduce_prompt([Candidate("P0", "正文", 0)], chunks=1,
                                             template="开头{key_points}", directives="", budget=budget,
                                             invoke=Mock(side_effect=AssertionError))
        self.assertEqual(keys, set())
        self.assertEqual(report["oversize_rows"], 1)
        budget.require(prompt)

    def test_partial_and_split_stream_usage(self):
        from langchain_core.messages import AIMessageChunk

        def run(*reports):
            def stream(messages):
                yield AIMessageChunk(content="地铁")
                for item in reports:
                    yield AIMessageChunk(content="", response_metadata={"usage": item})
            model = SimpleNamespace(stream=stream)
            with patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "fixture")), \
                 patch("app.services.model_profiles.model_available", return_value=True), \
                 patch.object(knowledge, "get_llm", return_value=model), \
                 patch.object(knowledge, "_remember_ask_turn", return_value=0):
                return knowledge.answer_question("站名", False, False, on_token=lambda _: None)["context_usage"]

        partial = run({"input_tokens": 17})
        self.assertTrue(partial["estimated"])
        self.assertEqual(partial["total_tokens"], 17 + partial["completion_tokens"])
        full = run({"input_tokens": 17}, {"output_tokens": 4})
        self.assertFalse(full["estimated"])
        self.assertEqual((full["prompt_tokens"], full["completion_tokens"], full["total_tokens"]), (17, 4, 21))
        zero = run({"input_tokens": 17, "output_tokens": 0, "total_tokens": 17})
        self.assertEqual((zero["completion_tokens"], zero["total_tokens"]), (0, 17))
        updated = run({"input_tokens": 17, "output_tokens": 0, "total_tokens": 17}, {"output_tokens": 4})
        self.assertEqual((updated["completion_tokens"], updated["total_tokens"]), (4, 21))

    def test_anthropic_usage_omission_is_not_measured_zero(self):
        from app.services.anthropic_adapter import _parse_anthropic_response
        partial = _parse_anthropic_response({"usage": {"input_tokens": 17}})
        self.assertEqual(knowledge._extract_usage_dict(partial), {"prompt_tokens": 17})
        full = _parse_anthropic_response({"usage": {"input_tokens": 17, "output_tokens": 0}})
        self.assertEqual(knowledge._extract_usage_dict(full), {
            "prompt_tokens": 17, "completion_tokens": 0, "total_tokens": 17,
        })

    def test_single_overview_excerpt_is_never_submitted_twice(self):
        body = "首" * 42 + "。" + "末" * 42 + "。"
        passage = dict(text=body, char_start=0, source_id="s", source_version_id="v",
                       version_number=1, title="记录")
        context, sources = knowledge._focused_evidence(passage, "总结资料", 400, fits=lambda text: len(text) <= 90)
        self.assertEqual(len(sources), 1)
        self.assertEqual(context, sources[0]["context_excerpt"])

    def test_small_window_preserves_every_tail_and_sends_only_fitting_prompts(self):
        self.model.context_window = config.LLM_CONTEXT_WINDOW = 4096
        self.model.max_tokens = config.LLM_OUTPUT_TOKENS = 1024
        budget = tb.model_budget(self.model)
        self.assertFalse(budget.fits(longtext._map_prompt("", budget)))
        with patch.object(longtext, "invoke_structured", return_value={"quotes": []}) as invoke:
            for n in range(15, 43):
                text = "".join(f"{i:030d}档案中心要求保留全部验收材料和原件副本，信息不完整时须退回。" for i in range(n))
                chunks = longtext.extraction_chunks(text, self.model)
                end = 0
                for chunk in chunks:
                    self.assertLessEqual(chunk["char_start"], end)
                    self.assertGreater(chunk["char_end"], end)
                    end = chunk["char_end"]
                    body = chunk["text"]
                    self.assertEqual(body, text[chunk["char_start"]:end])
                    invoke.reset_mock()
                    longtext._extract_chunk_payload(body, llm=self.model, multi_window=len(chunks) > 1)
                    prompt = invoke.call_args.args[0]
                    budget.require(prompt)
                    self.assertIn(body, prompt)
                self.assertEqual(end, len(text))

    def test_dense_short_windows_use_their_actual_protocol(self):
        self.model.context_window = config.LLM_CONTEXT_WINDOW = 4096
        self.model.max_tokens = config.LLM_OUTPUT_TOKENS = 1024
        text = "".join(f"{i:030d}档案中心要求保留全部验收材料和原件副本，信息不完整时须退回。" for i in range(22))
        budget = tb.model_budget(self.model)
        chunks = longtext.extraction_chunks(text, self.model)
        self.assertGreater(len(chunks), 1)
        end = 0
        for chunk in chunks:
            self.assertLessEqual(chunk["char_start"], end)
            self.assertGreater(chunk["char_end"], end)
            end = chunk["char_end"]
            body = chunk["text"]
            self.assertEqual(body, text[chunk["char_start"]:end])
            plan = longtext.layered_extraction.prepare(body, budget, multi_window=True)
            self.assertIsNotNone(plan)
            budget.require(plan[0])
        self.assertEqual(end, len(text))

    def test_each_web_citation_is_an_actual_contiguous_prompt_fragment(self):
        hits = [{"url": "https://example.com/a", "title": "甲", "content": "甲园每日开放至下午五点。"},
                {"url": "https://example.com/b", "title": "乙", "content": "乙园每周二闭园检修。"}]
        page = {"content": "甲园入园时需出示预约凭证。"}
        with patch.object(knowledge, "_active_model_descriptor", return_value=("custom", "fixture")), \
             patch("app.tools.web_search.search_web", return_value=hits), \
             patch("app.tools.web_fetcher.fetch_url", return_value=page), \
             patch.object(knowledge, "_remember_ask_turn", return_value=0), \
             patch.object(knowledge, "ask_llm", return_value="待核对") as ask:
            result = knowledge.answer_question("概述资料", use_database=False, web_fallback=True)
        context = ask.call_args.args[1]
        self.assertEqual([s["snippet"] for s in result["sources"]], [x["content"] for x in [*hits, page]])
        for src in result["sources"]:
            self.assertIn(src["context_excerpt"], context)
            self.assertIn(src["snippet"], src["context_excerpt"])

    def test_better_input_count_does_not_promote_to_single_response(self):
        from app.services import graph_generation as graph
        body = "资料入库后，需核对原文与索引。" * 12
        prompt = graph._single_prompt(body, graph._directives("理解主线", "overview", ""))
        # Bind to the real contract prompt even when its instructions get shorter.
        required = tb.TokenBudget(8192, 2048, 256).cost(prompt)
        budget = tb.TokenBudget(required - 1 + 2048 + 256, 2048, 256, "fixture", lambda text: max(1, len(text) // 5))
        self.assertEqual(graph.classify_content(body), "S")
        self.assertTrue(budget.fits(prompt))
        self.assertFalse(budget.conservative().fits(prompt))
        summary = {"mermaid": "", "markdown": "# OK", "report": {"tier": "M"}, "node_payloads": [{"label": "核对"}]}
        with patch.object(graph, "model_budget", return_value=budget), \
             patch.object(graph, "map_reduce", return_value=summary) as reduced, \
             patch.object(graph, "_generate_single_shot", side_effect=AssertionError("unexpected single shot")):
            result = graph._generate_graph_fields_impl(body, llm=self.model, generation_depth="overview")
        reduced.assert_called_once()
        self.assertEqual(result["long_text_tier"], "M")

    def test_generation_overlap_starts_on_a_whole_sentence(self):
        from app.memory.source_structure import window_ranges
        for line in ("记录只说明两个观察期留存存在差异，不能断言是改版导致。", "The second result is still pending. "):
            text = line * 20
            size = len(line) * 6 + 2
            overlap = len(line) + 6
            # The default index coordinate contract stays unchanged.
            index = list(window_ranges(text, size, overlap))
            self.assertEqual(index[1][0], index[0][1] - overlap)
            ranges = list(window_ranges(text, size, overlap, fit=len))
            self.assertEqual(ranges[0][0], 0)
            self.assertEqual(ranges[-1][1], len(text))
            for (_, previous), (start, end) in zip(ranges, ranges[1:]):
                self.assertLess(start, previous)
                self.assertGreater(end, previous)
                self.assertEqual(start % len(line), 0)
                self.assertEqual(end % len(line), 0)
                self.assertEqual(text[start:end], line * ((end - start) // len(line)))
