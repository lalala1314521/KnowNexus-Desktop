"""Production entry-point checks with stubbed models and embeddings only."""
import json
import os
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.services import graph_generation as graph, longtext, sourced_outline as outline
from app.services.jobs import JobCancelled, job_context
from app.services.token_budget import OutputTruncated


def model(name="deepseek-flash"):
    return SimpleNamespace(model_name=name, max_tokens=2048)


def reading(*texts):
    return {"title": "雨水回收", "main_question": "雨水回收如何运行？",
            "key_points": [{"text": t, "kind": "method", "cite_ids": [f"S{i}"]}
                           for i, t in enumerate(texts, 1)],
            "outline_order": list(range(1, len(texts) + 1))}


@patch.dict(os.environ, {"LLM_CAPABILITY_TIER": ""})
class ProductionOutlineTests(unittest.TestCase):
    def test_short_single_contract_both_tiers_views_and_separate_relations(self):
        source = "雨水回收系统收集屋顶径流。沉降池去除泥沙。"
        data = reading("屋顶径流被收集。", "沉降池去除泥沙。")
        data.update(outline_order=[1, 0], relations=[{"from": "N1", "to": "N0"}],
                    markdown="恶意正文", mermaid="N1 --> N0")
        for name in ("qwen3:4b", "deepseek-flash"):
            with self.subTest(name=name), patch.object(
                graph, "_invoke_text", return_value=json.dumps(data, ensure_ascii=False)
            ) as read, patch.object(graph, "generate_source_first_relations", return_value={}) as edges:
                result = graph._generate_graph_fields_impl(source, llm=model(name))
                self.assertNotIn("error", result)
                self.assertEqual(result["long_text_tier"], "S")
                read.assert_called_once()
                prompt = read.call_args.args[1]
                self.assertIn("[S2] 沉降池去除泥沙。", prompt)
                self.assertIn("cite_ids", prompt)
                self.assertNotRegex(prompt.lower(), "mermaid|markdown|节点数据|知识合同")
                self.assertNotIn("恶意正文", result["graph_markdown"])
                self.assertNotIn("-->", result["graph_mermaid"])
                self.assertIn("沉降池", result["graph_mermaid"])
                contract = result["knowledge_contract"]
                self.assertEqual(contract["relations"], [])
                self.assertEqual(contract["key_points"][0]["text"], "沉降池去除泥沙。")
                self.assertEqual(len(json.loads(result["node_payloads"])), 2)
                self.assertTrue(all(not node["related_nodes"] for node in contract["nodes"]))
                self.assert_evidence(source, contract)
                if name == "deepseek-flash":
                    edges.assert_called_once()
                    self.assertTrue(edges.call_args.kwargs["strict_direction"])
                else:
                    edges.assert_not_called()

    def assert_evidence(self, source, contract):
        for point in contract["key_points"]:
            self.assertTrue(point["evidence"])
            for s in point["evidence"]:
                self.assertTrue(s["valid"])
                self.assertEqual(source[s["start"]:s["end"]], s["quote"])

    def test_cut_response_is_never_published_as_model_success(self):
        source = "雨水回收系统收集屋顶径流。"
        with patch.object(graph, "_invoke_text", side_effect=OutputTruncated("limit")):
            result = graph._generate_single_shot(source, "markdown", model())
        self.assertEqual(result["graph_mermaid"], "")
        self.assertIn(source, result["graph_markdown"])
        self.assertTrue(result["long_text_report"]["partial"])
        self.assertEqual(result["long_text_report"]["extraction_recovery"]["truncated"], [0])
        self.assertEqual(result["knowledge_contract"]["key_points"][0]["origin"], "extract")

    def test_106380_chars_retry_same_window_without_moving_evidence_or_resending_completed_work(self):
        source = "".join(f"第{i:05d}站收集屋顶雨水并过滤泥沙。\n" for i in range(7000))[:106380]
        llm = model()
        reads = []
        job = {"status": "running", "kind": "graph_generation", "progress": 0}

        def send(messages):
            request = messages[0].content
            if request.startswith(outline.MERGE):
                return SimpleNamespace(content='{"outline_order":[1,3]}', response_metadata={})
            reads.append(request)
            if len(reads) == 2:
                # Even a parseable prefix must be rejected on a provider length stop.
                return SimpleNamespace(content=json.dumps(reading("禁止使用的截断响应。")),
                                       response_metadata={"finish_reason": "length", "token_usage": {
                                           "prompt_tokens": 11000, "completion_tokens": 2048,
                                           "completion_tokens_details": {"reasoning_tokens": 1660},
                                           "total_tokens": 13048}})
            rows = request.split("\n原文\n")[1].splitlines()
            text = [line.split("] ", 1)[1] for line in rows[:2]]
            return SimpleNamespace(content=json.dumps(reading(*text)), response_metadata={})

        llm.invoke = send
        with job_context(job), patch.object(longtext, "_embed_chunks", return_value={
            "semantic_available": False, "backend": "off",
        }), patch.object(graph, "generate_source_first_relations", return_value={}) as relations:
            result = graph._generate_graph_fields_impl(source, llm=llm)
        self.assertNotIn("error", result)
        report = result["long_text_report"]
        self.assertEqual(report["tier"], "M")
        self.assertEqual(report["source_chars"], 106380)
        self.assertEqual(report["extraction_recovery"]["truncated"], [1])
        self.assertFalse(report["incomplete_chunks"])
        self.assertFalse(report["partial"])
        self.assertGreater(report["concepts"], 8)
        self.assertNotIn("禁止使用的截断响应", str(result))
        self.assertEqual(reads.count(reads[0]), 1)
        self.assertIn("最多 12 项", reads[1])
        self.assertTrue(all("最多 6 项" in request for request in reads[2:]))
        self.assertLess(len(reads[2]), len(reads[1]))
        self.assertLess(len(reads[3]), len(reads[1]))
        def quotes(request):
            return [row.split("] ", 1)[1] for row in request.split("\n原文\n")[1].splitlines()]
        self.assertEqual(quotes(reads[1]), quotes(reads[2]) + quotes(reads[3]))
        self.assertLessEqual(len(reads), 2 * report["chunks"] + 1)
        self.assert_evidence(source, result["knowledge_contract"])
        self.assertEqual(job["total_tokens"], 13048)
        trace = str(job["trace"])
        self.assertIn("输出 2048 / 请求上限 2048", trace)
        self.assertIn("其中思考 1660 tok", trace)
        self.assertIn("缩小范围重试", trace)
        self.assertIn("已恢复", trace)
        self.assertIn("归并全文主线", trace)
        self.assertIn("开始抽取原文关系证据", trace)
        relations.assert_called_once()

    def test_repeated_cut_can_select_exact_sentences_but_never_cache_as_full_reading(self):
        source = "屋顶收集雨水。沉降池去除泥沙。滤网过滤雨水。蓄水池储存净水。"
        responses = [OutputTruncated(), OutputTruncated(), '{"ids":[2]}', '{"ids":[1]}']
        with patch.object(graph, "_invoke_text", side_effect=responses) as invoke:
            result = graph._generate_single_shot(source, "both", model())
        self.assertIn("唯一字段 ids", invoke.call_args_list[2].args[1])
        report = result["long_text_report"]
        self.assertTrue(report["partial"])
        self.assertEqual(report["incomplete_chunks"], [])
        self.assertEqual(report["extraction_recovery"]["recovered"], [0])
        result["long_text_tier"] = "S"
        reusable, reason = graph._revalidate_cache_result(result, source, None)
        self.assertIsNone(reusable)
        self.assertEqual(reason, "long_text_report_invalid")
        points = result["knowledge_contract"]["key_points"][:2]
        self.assertEqual([p["text"] for p in points], ["沉降池去除泥沙。", "滤网过滤雨水。"])
        self.assertTrue(all(p["origin"] == "extract" for p in points))
        self.assert_evidence(source, result["knowledge_contract"])

    def test_failed_recovery_stops_early_and_cannot_publish_or_cache(self):
        source = "水箱回收雨水。滤网拦截泥沙。\n" * 5000
        for last in (OutputTruncated(), {"ids": [1, 999999]}, {"ids": [True]}, {"ids": [0]}):
            with self.subTest(last=last), patch.object(longtext, "invoke_structured", side_effect=[
                OutputTruncated(), OutputTruncated(), last,
            ]) as invoke, patch.object(longtext, "_embed_chunks") as embed, patch.object(
                graph, "save_generated_graph"
            ) as save, patch.object(graph.generation_cache_repo, "put_entry") as put:
                result = graph.generate_and_save_graph(source, llm=model())
            self.assertIn("未保存", result["error"])
            self.assertEqual(result["long_text_report"]["incomplete_chunks"], [0])
            self.assertEqual(invoke.call_count, 3)
            embed.assert_not_called()
            save.assert_not_called()
            put.assert_not_called()

    def test_missing_section_card_is_an_exact_excerpt_not_a_model_claim(self):
        a = "## 水源\n屋顶收集雨水。\n"
        b = "### 储存\n净水流入蓄水池。\n"
        c = " ### [#](https://example.org) 过滤\n~~~\n### 代码示例\n不能采纳这条。\n~~~\n滤网去除泥沙和杂质。\n"
        chunks = [{"text": a, "char_start": 0}, {"text": b + c, "char_start": len(a)}]
        first, second = reading("屋顶收集雨水。"), reading("净水流入蓄水池。")
        for item in (first, second):
            item["key_points"][0]["cite_ids"] = ["S2"]
        replies = iter([first, second, {"outline_order": [1, 2]}])
        result = outline.generate(a + b + c, chunks, "", longtext.model_budget(model()), lambda _: next(replies))
        self.assertEqual(result["report"]["extraction_recovery"]["section_excerpts"], 1)
        last = result["node_payloads"][-1]
        self.assertEqual((last["label"], last["note"]), ("过滤", "滤网去除泥沙和杂质。"))
        self.assertEqual(result["knowledge_contract"]["key_points"][2]["origin"], "extract")
        self.assert_evidence(a + b + c, result["knowledge_contract"])

    def test_cancel_during_cut_stops_before_retry(self):
        job = {"status": "running"}
        def cancel(*args):
            job["cancel_requested"] = True
            raise OutputTruncated()
        with job_context(job), patch.object(graph, "_invoke_text", side_effect=cancel) as read:
            with self.assertRaises(JobCancelled):
                graph._generate_single_shot("系统收集雨水。滤网过滤泥沙。", "both", model())
        read.assert_called_once()

    def test_entirely_truncated_selected_chapter_cannot_publish_parent_or_cache(self):
        body = "# 第一章\n雨水回收系统收集屋顶径流。\n# 第二章\n沉降池去除泥沙。"
        with patch.object(longtext, "invoke_structured", side_effect=OutputTruncated("length")), \
                patch.object(longtext, "_embed_chunks", return_value={"semantic_available": False, "backend": "off"}), \
                patch.object(graph, "save_generated_graph") as save, \
                patch.object(graph.generation_cache_repo, "put_entry") as put:
            result = graph.generate_and_save_graph(body, llm=model(), selected_chapters=[1])
        self.assertTrue(result.get("error"))
        self.assertEqual(len(result["long_text_report"]["incomplete_chapters"]), 1)
        save.assert_not_called()
        put.assert_not_called()

    def test_broken_citation_still_allows_marked_extractive_recovery(self):
        source = "沉降池去除泥沙。"
        raw = reading("模型缺少依据。")
        raw["key_points"][0]["cite_ids"] = ["S90"]
        with patch.object(graph, "_invoke_text", return_value=json.dumps(raw)):
            result = graph._generate_single_shot(source, "both", model("qwen3:8b"))
        self.assertEqual(result["long_text_report"]["incomplete_chunks"], [])
        self.assertTrue(result["long_text_report"]["partial"])
        point, = result["knowledge_contract"]["key_points"]
        self.assertEqual((point["text"], point["origin"]), (source, "extract"))

    def test_invalid_order_preserves_aligned_order_and_removes_template(self):
        source = "沉降池去除泥沙。系统过滤雨水。水箱储水。"
        data = reading("沉降池去除泥沙。", "完整事实", "水箱储水。")
        data["main_question"] = "材料试图回答的问题"
        data["outline_order"] = [2, 0, 3]
        data["key_points"].append({"text": "错误引文", "cite_ids": ["S2", "S50"]})
        with patch.object(graph, "_invoke_text", return_value=json.dumps(data)):
            result = graph._generate_single_shot(source, "both", model("qwen3:8b"))
        contract = result["knowledge_contract"]
        self.assertEqual([p["text"] for p in contract["key_points"]], ["沉降池去除泥沙。", "水箱储水。"])
        self.assertNotIn(data["main_question"], str(result))
        self.assertNotIn("完整事实", str(result))
        self.assert_evidence(source, contract)

    def test_zero_based_citations_dedup_and_limit(self):
        texts = [f"第{i}站收集雨水。" for i in range(1, 13)]
        data = reading(*texts)
        data["outline_order"] = [0, 0, *range(1, 12)]
        for i, point in enumerate(data["key_points"]):
            point["cite_ids"] = [i]
        points = outline.align(data, "".join(texts), 31)
        self.assertEqual(len(points), 8)
        self.assertEqual(points[0]["spans"][0]["start"], 31)
        self.assertEqual(points[7]["spans"][0]["quote"], texts[7])
        data["outline_order"] = [False, -1, 100000]
        data["key_points"][1]["text"] = texts[0]
        self.assertLessEqual(len(outline.align(data, "".join(texts))), 8)

    def test_summary_limit_is_not_a_board_limit_and_labels_require_quotes(self):
        texts = [f"第{i}站收集雨水。" for i in range(1, 13)]
        source = "".join(texts)
        data = reading(*texts)
        data["key_points"][0]["label"] = "第1站"
        data["key_points"][1]["label"] = "不存在的术语"
        with patch.object(graph, "_invoke_text", return_value=json.dumps(data)):
            result = graph._generate_single_shot(source, "both", model())
        nodes = result["knowledge_contract"]["nodes"]
        self.assertEqual(len(nodes), 12)
        self.assertEqual(nodes[0]["label"], "第1站")
        self.assertNotIn("不存在的术语", str(nodes))
        self.assertEqual(result["long_text_report"]["reduction"]["ordered_points"], 8)
        self.assertEqual(result["long_text_report"]["concepts"], 12)
        self.assertIn("N11[", result["graph_mermaid"])
        self.assert_evidence(source, result["knowledge_contract"])

    def test_reduction_preserves_other_window_cards_without_order_edges(self):
        texts = [f"第{i}站收集雨水。" for i in range(1, 13)]
        source = "".join(texts)
        chunks = [{"char_start": len("".join(texts[:i])), "text": "".join(texts[i:i+6])}
                  for i in (0, 6)]
        responses = iter([reading(*texts[:6]), reading(*texts[6:]), {"outline_order": [1, 12]}])
        result = outline.generate(source, chunks, "", longtext.model_budget(model()), lambda _: next(responses))
        self.assertEqual(result["report"]["reduction"]["ordered_points"], 2)
        self.assertEqual([n["note"] for n in result["node_payloads"]], [texts[0], texts[-1], *texts[1:-1]])
        self.assertFalse(result["relations"])
        self.assert_evidence(source, result["knowledge_contract"])

    def test_outlying_zero_cannot_shift_an_existing_bare_reference(self):
        data = reading("回收雨水。", "回收。")
        data["key_points"][0]["cite_ids"] = [1]
        data["key_points"][1]["cite_ids"] = [0]
        points = outline.align(data, "回收雨水。沉淀。过滤。")
        self.assertEqual([p["spans"][0]["quote"] for p in points], ["回收雨水。", "回收雨水。"])

    def test_mixed_bare_zero_does_not_shift_named_sources(self):
        data = reading("第一句。", "第一句的细节。", "末句。")
        data["key_points"][0]["cite_ids"] = [0]
        data["key_points"][1]["cite_ids"] = ["S1"]
        data["key_points"][2]["cite_ids"] = ["[S2]"]
        points = outline.align(data, "第一句。末句。")
        self.assertEqual([p["spans"][0]["start"] for p in points], [0, 0, 4])

    def test_standard_multi_window_protects_subject_condition_and_unselected_article(self):
        a = "第一条 经营者应当保存记录。\n"
        b = "但经批准的试点除外。\n第二条 申请人不得转让许可。\n第三条 仅限在本市使用。"
        source = a + b
        chunks = [{"char_start": 0, "char_end": len(a), "text": a},
                  {"char_start": len(a), "char_end": len(source), "text": b}]
        other = reading("申请人不得转让许可。")
        other["key_points"][0]["cite_ids"] = ["S2"]
        with patch.object(longtext, "extraction_chunks", return_value=chunks), patch.object(
            longtext, "_parallel_extract_payloads", side_effect=AssertionError
        ), patch.object(longtext, "invoke_structured", side_effect=[
            reading("保存记录。"), other, {"title": "许可管理", "outline_order": [0]},
        ]) as read, patch.object(longtext, "embed_texts_detailed", return_value={
            "semantic_available": False, "backend": "unavailable",
        }):
            result = longtext.map_reduce(source, llm=model())
        self.assertEqual(read.call_count, 3)
        self.assertEqual(result["report"]["reduction"]["ordered_points"], 1)
        self.assertEqual(result["relations"], [])
        self.assertIn("经营者应当保存记录。 但经批准的试点除外。", result["markdown"])
        self.assertIn("第三条 仅限在本市使用。", result["markdown"])
        self.assertIn("申请人不得转让许可。", result["markdown"])
        self.assert_evidence(source, result["knowledge_contract"])
        self.assertGreaterEqual(result["report"]["extraction_recovery"]["supplemented"], 1)

    def test_compact_keeps_original_multi_window_extraction(self):
        with patch.object(longtext, "_parallel_extract_payloads", side_effect=LookupError("compact")) as read:
            with self.assertRaisesRegex(LookupError, "compact"):
                longtext.map_reduce("沉降池去除泥沙。", llm=model("qwen3:8b"))
            read.assert_called_once()

    def test_standard_windows_include_overhead_and_extract_real_offsets(self):
        source = "沉降池去除泥沙。\n\n" * 1200
        llm = model()
        with patch.object(longtext.config, "SINGLE_LLM_CHUNK_LIMIT", 2048):
            chunks = longtext.extraction_chunks(source, llm, "保留条件")
        self.assertGreater(len(chunks), 1)
        for chunk in chunks:
            self.assertEqual(source[chunk["char_start"]:chunk["char_end"]], chunk["text"])
            self.assertTrue(longtext.model_budget(llm).fits(outline.prompt(chunk["text"], "保留条件")))
