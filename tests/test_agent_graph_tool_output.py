"""Agent graph generation returns reviewable knowledge evidence, not only a diagram."""

import json
import unittest
from unittest.mock import patch

from app.tools.react_tools import tool_generate_graph


class AgentGraphToolOutputTest(unittest.TestCase):
    @patch("app.tools.react_tools.repository.get_nodes", return_value=[{"id": "n1"}, {"id": "n2"}])
    @patch("app.tools.react_tools.generate_and_save_graph")
    def test_returns_focus_candidates_evidence_and_quality_state(self, generate, _nodes):
        generate.return_value = {
            "current_graph_id": "graph-1",
            "graph_mermaid": "graph TD\n A --> B",
            "graph_markdown": "# 主线",
            "long_text_report": {"tier": "S"},
            "long_text_tier": "S",
            "long_text_chapter_graph_ids": [],
            "knowledge_contract": {
                "main_question": "前置条件如何影响提取？",
                "key_points": [{"text": "条件满足后执行提取"}],
                "nodes": [{"id": "n1", "label": "前置条件"}, {"id": "n2", "label": "提取流程"}],
                "relation_generation": {"status": "completed", "strategy": "source_first_v1"},
                "relations": [{
                    "from": "n1", "to": "n2", "relation_type": "prerequisite",
                    "directed": True, "review_status": "pending",
                    "claim": "条件满足后执行提取",
                    "evidence": [{"quote": "条件满足后执行提取", "start": 0, "end": 10}],
                }],
                "quality_issues": [{
                    "code": "relation_claim_skipped", "severity": "warning",
                    "message": "有一条关系命题没有映射到节点",
                }],
            },
        }

        output = json.loads(tool_generate_graph.invoke({"content": "条件满足后执行提取"}))

        self.assertEqual(output["graph_id"], "graph-1")
        self.assertEqual(output["main_question"], "前置条件如何影响提取？")
        self.assertEqual(output["key_points"][0]["text"], "条件满足后执行提取")
        self.assertEqual(output["relation_generation"]["strategy"], "source_first_v1")
        self.assertEqual(output["pending_review_count"], 1)
        self.assertEqual(output["relation_candidates"][0]["from_label"], "前置条件")
        self.assertEqual(output["relation_candidates"][0]["to_label"], "提取流程")
        self.assertEqual(output["relation_candidates"][0]["evidence"], ["条件满足后执行提取"])
        self.assertEqual(output["quality_issues"][0]["code"], "relation_claim_skipped")
        self.assertIn("待审核建议", output["relation_notice"])


if __name__ == "__main__":
    unittest.main()
