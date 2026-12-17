"""Regression cases for explicit generation, segmentation and review boundaries."""

import unittest
from unittest.mock import patch

from app.config import config
from app.graph.agent import agent_node, tools_node
from app.graph.nodes import router_node
from app.services import graph_generation as generation, longtext
from app.services.chunking import chunk_content, detect_chapters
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

    def test_error_sentence_cannot_publish_a_graph(self):
        with patch.object(generation, "_invoke_text", return_value="Sorry, generation failed."), \
             patch.object(generation, "repo_create_graph") as create:
            output = generation.generate_and_save_graph("short", llm=object(), generation_depth="overview")
        self.assertTrue(output.get("error"))
        create.assert_not_called()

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
