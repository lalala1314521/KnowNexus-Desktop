"""Regression cases for explicit generation, segmentation and review boundaries."""

import unittest
from unittest.mock import patch

from app.config import config
from app.memory.source_structure import source_structure, window_ranges
from app.graph.agent import agent_node, tools_node
from app.graph.nodes import router_node
from app.services import graph_generation as generation, longtext
from app.services.chunking import chunk_content, detect_chapters, select_chapters
from app.web.routers import graphs
from app.web.routers.common import ApiError
from app.web.schemas import GenerateRequest


class GenerationIntegrityTest(unittest.TestCase):
    def test_explicit_request_bypasses_command_routing_and_passes_selection(self):
        body = "list of English terms\n# First\nprivate\n# Second\npublic"
        payload = GenerateRequest(content=body, selected_chapters=[2])
        with patch.object(graphs, "get_graph_runner") as runner:
            runner.return_value.invoke.return_value = {}
            with self.assertRaises(ApiError):
                graphs.generate_graph(payload)
            state = runner.return_value.invoke.call_args.args[0]
        state.update(router_node(state))
        self.assertEqual(state["action"], "generate_graph")
        self.assertEqual(state["selected_chapters"], [2])
        state.update(agent_node(state))
        with patch("app.tools.react_tools.generate_and_save_graph", return_value={"error": "stop"}) as save:
            tools_node(state)
        self.assertEqual(save.call_args.kwargs["selected_chapters"], [2])
        self.assertEqual(save.call_args.args[0], body)
        with self.assertRaises(ApiError):
            graphs.generate_graph(GenerateRequest(content=body, selected_chapters=[3]))

    def test_explicit_selection_never_returns_full_body_to_chat_or_web_search(self):
        from app.graph import builder, nodes
        from app.graph.state import build_initial_state

        text = "# 不选\n不得外发\n# 选中\n正文\n## 子节\n子节内容"
        state = build_initial_state(text, action="generate_graph", selected_chapters=[1],
                                    web_search_enabled=True)
        with patch.object(builder, "agent_node", side_effect=AssertionError("unexpected chat")), \
             patch.object(nodes, "search_web", return_value=[]) as search, \
             patch.object(generation, "generate_graph_fields", return_value={"error": "stop"}) as generate:
            result = builder.build_graph(checkpointer=None).invoke(state)
        self.assertEqual(result["error"], "stop")
        self.assertNotIn("不得外发", search.call_args.args[0])
        self.assertIn("子节内容", search.call_args.args[0])
        self.assertEqual(generate.call_args.args[0], text)
        self.assertEqual(generate.call_args.kwargs["selected_chapters"], [1])

    def test_mermaid_only_summary_does_not_expand_a_chapter_to_the_whole_body(self):
        from app.graph import nodes
        from app.services import generation_postprocess

        text = "# 不选\n其他章节\n# 目标\n正文"
        mermaid = "graph TD\nA[目标]"
        graph = {"raw_content": text, "mermaid_code": mermaid, "markdown_outline": ""}
        with patch.object(generation_postprocess.repository, "get_graph", return_value=graph):
            self.assertEqual(generation_postprocess._memory_source("g"), mermaid)
        with patch.object(nodes, "invoke_structured", return_value={}) as invoke, \
             patch.object(nodes, "save_memory_snapshot", return_value="snapshot"):
            nodes.persist_graph_memory_node({
                "current_graph_id": "g", "parsed_content": text,
                "selected_chapters": [1], "graph_mermaid": mermaid,
            })
        self.assertNotIn("其他章节", invoke.call_args.args[0])
        self.assertIn("目标", invoke.call_args.args[0])

    def test_empty_selection_does_not_silently_expand_to_full_text(self):
        with self.assertRaises(ValueError):
            graphs._validate_chapter_scope(GenerateRequest(content="正文", selected_chapters=[]))
        legacy = {"content": "正文", "selected_chapters": []}
        self.assertTrue(callable(graphs._graph_generation_runner_factory(legacy)))

    def test_error_sentence_cannot_publish_a_graph(self):
        with patch.object(generation, "_invoke_text", return_value="Sorry, generation failed."), \
             patch.object(generation, "repo_create_graph") as create:
            output = generation.generate_and_save_graph("short", llm=object(), generation_depth="overview")
        self.assertTrue(output.get("error"))
        create.assert_not_called()

    def test_invalid_reading_never_reaches_graph_save_or_cache(self):
        for raw in ("{}", "[]", '"error"', '{"error":"timeout"}', '{"key_points":[{}]}',
                    '{"key_points":[]}', '{"key_points":[{"text":"failed"}]}',
                    '{"key_points":[{"text":"事实","cite_ids":["S1"]}],"error":"stopped"}',
                    '【知识合同】{"key_points":', '```json\n{bad}\n```'):
            with self.subTest(raw=raw), \
                    patch.object(generation, "_invoke_text", return_value=raw), \
                    patch.object(generation, "save_generated_graph") as save, \
                    patch.object(generation.generation_cache, "build_cache_key", return_value=("fixture", "")), \
                    patch.object(generation.generation_cache_repo, "get_entry", return_value=None) as read, \
                    patch.object(generation.generation_cache_repo, "put_entry") as put:
                result = generation.generate_and_save_graph("这是一条原文。", llm=object())
                self.assertTrue(result.get("error"))
                self.assertEqual(result["generation_cache"]["reason"], "generation_failed")
                read.assert_called_once()
                save.assert_not_called()
                put.assert_not_called()

    def test_failed_middle_window_blocks_partial_document(self):
        outline = generation.sourced_outline
        chunks = [{"char_start": i, "text": v} for i, v in ((0, "事实一。"), (4, "事实二。"), (8, "事实三。"))]
        results = iter([{"key_points": [{"text": "事实一。", "cite_ids": ["S1"]}]},
                        {"error": "failed"}, {"key_points": [{"text": "事实三。", "cite_ids": ["S1"]}]}])
        result = outline.generate("事实一。事实二。事实三。", chunks, "", None, lambda _: next(results))
        self.assertTrue(result.get("error"))
        self.assertEqual(result["report"]["incomplete_chunks"], [1])

    def test_overview_cannot_confirm_its_own_relation(self):
        output = {
            "graph_markdown": "# A\n- B", "graph_mermaid": "",
            "knowledge_contract": {
                "nodes": [{"id": "a", "label": "A"}, {"id": "b", "label": "B"}],
                "relations": [{"from": "a", "to": "b", "review_status": "confirmed"}],
            },
        }
        with patch.object(generation, "_generate_single_shot", return_value=output):
            fields = generation._generate_graph_fields_impl("A and B", llm=object(), generation_depth="overview")
        self.assertEqual(fields["knowledge_contract"]["relations"][0]["review_status"], "pending")

    def test_only_selected_section_is_sent_to_extraction(self):
        body = "# First\nprivate\n# Second\npublic"
        seen = []

        def extract(prompt, **kwargs):
            seen.append(prompt)
            return {"concepts": [{"label": "public"}]}

        with patch.object(longtext, "invoke_structured", side_effect=extract), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}), \
             patch.object(generation, "_generate_source_bound_relation_candidates") as secondary:
            fields = generation._generate_graph_fields_impl(body, llm=object(), selected_chapters=[1])
        self.assertNotIn("error", fields)
        self.assertEqual(len(fields["chapter_payloads"]), 1)
        self.assertIn("public", seen[0])
        self.assertNotIn("private", "\n".join(seen))
        secondary.assert_not_called()

    def test_long_extraction_failure_cannot_publish_a_rule_based_graph(self):
        with patch.object(longtext, "invoke_structured", return_value=None), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            fields = generation._generate_graph_fields_impl("# Heading\n" + "内容" * 20000, llm=object())
        self.assertTrue(fields.get("error"))


class SegmentationTest(unittest.TestCase):
    def test_actual_windows_round_trip_without_gaps(self):
        for n in (799, 800, 801, 11999, 12000, 12001, 19999, 20000, 20001,
                  29999, 30000, 30001, 39999, 40000, 40001, 60000, 150000, 150001):
            source = ("a🌱中  \r\n\r\nZ。" * (n // 10 + 1))[:n]
            end = 0
            for item in chunk_content(source):
                a, b = item["char_start"], item["char_end"]
                self.assertLessEqual(a, end)
                self.assertGreater(b, end)
                self.assertEqual(source[a:b], item["text"])
                self.assertLessEqual(len(item["text"]), config.SINGLE_LLM_CHUNK_LIMIT)
                end = b
            self.assertEqual(end, n)

    def test_overlap_counts_against_prompt_and_zero_is_respected(self):
        source = "a" * 20000 + "b" * 20000 + "c" * 19990 + "FINALCLAIM"
        chunks = chunk_content(source)
        self.assertEqual([item["char_start"] for item in chunks], [0, 18000, 36000, 54000])
        with patch.object(longtext, "invoke_structured", return_value={}) as send:
            for item in chunks:
                longtext._extract_chunk_payload(item["text"], llm=object())
        self.assertIn("FINALCLAIM", send.call_args.args[0])
        self.assertEqual("".join(x["text"] for x in chunk_content(source, overlap_ratio=0)), source)

    def test_headings_exclude_prose_pages_and_code(self):
        self.assertEqual(len(detect_chapters("This is text.\nIt is prose.\nMore here.")), 1)
        source = "# A\n~~~py\n# Comment\n~~~\n## 第 2 页\nbody\n# B\nlast"
        chapters = detect_chapters(source)
        self.assertEqual([ch["title"] for ch in chapters], ["A", "B"])
        self.assertEqual("".join(ch["text"] for ch in chapters), source)
        self.assertEqual(detect_chapters("# Single\ntext")[0]["title"], "Single")

    def test_merge_preserves_case_relation_and_late_endpoint(self):
        concepts = [{"label": f"item-{i}"} for i in range(128)] + [{"label": "pH"}, {"label": "PH"}]
        edges = [{"from": "item-0", "to": "PH", "relation_type": "extends", "evidence": ["PH"]}]
        points = [[{"id": "kp-1", "text": text}] for text in ("one", "two")]
        self.assertEqual(len({x["id"] for x in longtext._merge_key_points(points)}), 2)
        with patch.object(longtext, "_parallel_extract_payloads", return_value=[(concepts, edges, "", [])]), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            result = longtext.map_reduce("item-0 extends PH")
        self.assertEqual(len(result["node_payloads"]), 130)
        self.assertEqual(result["knowledge_contract"]["relations"][0]["relation_type"], "extends")
        self.assertEqual(result["report"]["relations"], 1)

    def test_chapter_manifest_and_generation_share_parent_boundaries(self):
        text = "🌱\r\n# 正文\r\n## 定义\r\n甲\r\n## 例子\r\n乙\r\n# 附录\r\n丙"
        manifest = source_structure(text, "v1")
        self.assertEqual(manifest["chapters"][1]["char_start"], 3)
        self.assertEqual(manifest["chapters"][1]["subtree_end"], text.index("# 附录"))
        chapters = select_chapters(detect_chapters(text), [3, 1, 2])
        self.assertEqual([ch["title"] for ch in chapters], ["正文", "定义", "例子"])
        self.assertEqual("".join(ch["text"] for ch in chapters), text[3:text.index("# 附录")])
        request = GenerateRequest(content=text, selected_chapters=[1], structure_id=manifest["id"],
                                  source_version_id="v1")
        graphs._validate_chapter_scope(request)
        for changes in ({"content": text + "修订"}, {"source_version_id": "v2"}, {"selected_chapters": []}):
            with self.assertRaises(ValueError):
                graphs._validate_chapter_scope(request.model_copy(update=changes))

    def test_shared_windows_cover_crlf_and_whitespace_without_repeating_ends(self):
        text = " " * 20001 + "🌱\r\n\r\n段落。末尾"
        self.assertEqual("".join(x["text"] for x in detect_chapters(text)), text)
        for size, overlap in ((800, 120), (12000, 500), (20000, 2000), (5, 4), (1, 0)):
            for aligned in (False, True):
                end = 0
                for left, right in window_ranges(text, size, overlap, align_overlap=aligned):
                    self.assertLessEqual(left, end)
                    self.assertGreater(right, end)
                    self.assertLessEqual(right - left, size)
                    end = right
                self.assertEqual(end, len(text))


class GroundingTest(unittest.TestCase):
    def test_ambiguous_incomplete_and_qualified_evidence_cannot_create_edges(self):
        from app.services.knowledge_contract import validate_knowledge_contract, relation_indices_with_blocking_issues

        text = "甲导致乙。甲导致乙。甲不会导致乙。甲可能导致乙。"
        for evidence, expected in (
            ({"quote": "甲导致乙"}, "ambiguous_evidence"),
            ({"quote": "甲导致乙", "start": True, "end": 5}, "evidence_outside_source"),
            ({"quote": "甲导致乙", "start": 5}, "evidence_outside_source"),
            ({"quote": "甲不会导致乙"}, "qualified_cause"),
            ({"quote": "甲可能导致乙"}, "qualified_cause"),
            ({"quote": "甲导致乙", "start": 5, "end": 9}, None),
        ):
            contract, issues = validate_knowledge_contract({
                "nodes": [{"id": "a", "label": "甲"}, {"id": "b", "label": "乙"}],
                "relations": [{"from": "a", "to": "b", "type": "cause", "evidence": [evidence]}],
            }, text)
            self.assertEqual(relation_indices_with_blocking_issues(issues), {0} if expected else set())
            if expected:
                self.assertIn(expected, [issue["code"] for issue in issues])
            else:
                self.assertEqual(contract["relations"][0]["evidence"][0]["start"], 5)

    def test_overlap_merges_by_span_and_quotes_cannot_be_borrowed_from_other_windows(self):
        text = "首次甲乙再次甲乙结尾"
        chunks = [{"char_start": i, "char_end": j, "text": text[i:j]} for i, j in ((0, 5), (2, 6), (6, 10))]
        nodes = [{"label": "甲", "evidence": ["甲乙"]}, {"label": "乙"}]
        edge = {"from": "甲", "to": "乙", "relation_type": "supports", "evidence": ["结尾"]}
        points = [{"kind": "example", "text": "例子", "evidence": ["甲乙"]}]
        outputs = [(nodes, [edge], "", points), (nodes, [], "", points), (nodes, [], "", points)]
        with patch.object(longtext, "chunk_content", return_value=chunks), \
             patch.object(longtext, "_parallel_extract_payloads", return_value=outputs), \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            contract = longtext.map_reduce(text)["knowledge_contract"]
        for group in ("key_points", "nodes"):
            self.assertEqual([s["start"] for s in contract[group][0]["evidence"]], [2, 6])
        self.assertEqual(contract["relations"][0]["evidence"], [])
        self.assertIn("chunk_evidence_outside_source", {i["code"] for i in contract["quality_issues"]})

    def test_selected_chapter_keeps_its_title_and_translates_child_offsets_only_once(self):
        text = "# 一\n重复\n# 二\n重复"
        with patch.object(longtext, "invoke_structured", side_effect=[
            {"concepts": [{"label": "概念"}], "key_points": [{"text": "事实", "evidence": ["重复"]}]},
            {"title": "错误标题", "key_points": [{"text": "编造重点", "evidence": ["# 一"]}]},
        ]), patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            book = longtext.prepare_book_payload(text, llm=object(), selected_indices=[1])
        chapter = book["chapter_payloads"][0]
        self.assertEqual(chapter["title"], "二")
        for result, start in [(chapter, 4), (book, text.rindex("重复"))]:
            points = result["knowledge_contract"]["key_points"]
            self.assertEqual(len(points), 1)
            self.assertEqual(points[0]["evidence"][0]["start"], start)

    def test_enrichment_and_audit_never_guess_a_source_prefix(self):
        from app.services.relation_audit import _source_window

        source = "中" * 10000 + "结论位于末尾"
        with patch.object(generation, "invoke_structured", return_value={}) as invoke:
            generation._enrich_node_payloads("graph TD\nA[结论]", source, object())
            self.assertIn("结论位于末尾", invoke.call_args.args[0])
        self.assertIn("无法定位", _source_window("重复重复", [{"quote": "重复"}]))

    def test_secondary_merge_distinguishes_repeated_quotes_by_position(self):
        left = {"quote": "甲乙", "start": 0, "end": 2}
        right = {"quote": "甲乙", "start": 5, "end": 7}
        edge = {"from": "A", "to": "B", "relation_type": "related"}
        result = generation._merge_pending_relation_candidates(
            [{**edge, "evidence": [left]}], [{**edge, "evidence": [left, right]}],
        )
        self.assertEqual(result[0]["evidence"], [left, right])

    def test_reduce_budget_includes_last_concept(self):
        nodes = [{"label": f"概念{i}"} for i in range(200)]
        with patch.object(longtext, "_parallel_extract_payloads", return_value=[(nodes, [], "", [])]), \
             patch.object(longtext, "invoke_structured", return_value={}) as reduce, \
             patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "test"}):
            result = longtext.map_reduce("概念0…概念199", llm=object())
        self.assertIn("概念199", reduce.call_args.args[0])
        self.assertIn("概念199", result["markdown"])
        self.assertIn("概念199", result["mermaid"])
        self.assertEqual(len(result["node_payloads"]), 200)
        self.assertTrue(result["report"]["display_limited"])
