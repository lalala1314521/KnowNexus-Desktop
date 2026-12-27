"""Learning Context Agent 冒烟测试（不依赖网络 / LLM）。"""

import json
import os
import pathlib
import tempfile
import unittest
from unittest import mock

from app.config import config
from app.graph.builder import build_graph
from app.graph.mermaid_parser import parse_graph_structure
from app.graph.state import build_initial_state
from app.memory.database import init_db
from app.memory import repository
from langchain_core.messages import AIMessage


class TempDbTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._original_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()

    def tearDown(self):
        config.DATABASE_PATH = self._original_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass


class ParserTestCase(unittest.TestCase):
    def test_flowchart_parse(self):
        flow = """graph TD
A[机器学习] --> B[监督学习]
A --> C[无监督学习]
B --> D[分类]
B --- E[回归]
"""
        nodes = parse_graph_structure(flow, "")
        by_label = {n["label"]: n for n in nodes}
        self.assertEqual(len(nodes), 5)
        self.assertEqual(by_label["分类"]["parent_id"], by_label["监督学习"]["id"])
        self.assertIn(by_label["回归"]["id"], by_label["监督学习"]["related_nodes"])
        self.assertIn(by_label["监督学习"]["id"], by_label["回归"]["related_nodes"])

    def test_mindmap_parse(self):
        mindmap = """mindmap
  root[深度学习]
    监督
      分类
    无监督
      聚类
"""
        nodes = parse_graph_structure(mindmap, "")
        by_label = {n["label"]: n for n in nodes}
        self.assertEqual(len(nodes), 5)
        self.assertEqual(by_label["分类"]["parent_id"], by_label["监督"]["id"])
        self.assertEqual(by_label["聚类"]["parent_id"], by_label["无监督"]["id"])

    def test_markdown_parse(self):
        md = """# 机器学习
- 监督学习
  - 分类
## 无监督学习
- 聚类
"""
        nodes = parse_graph_structure("", md)
        by_label = {n["label"]: n for n in nodes}
        self.assertEqual(len(nodes), 5)
        self.assertEqual(by_label["分类"]["parent_id"], by_label["监督学习"]["id"])
        self.assertEqual(by_label["聚类"]["parent_id"], by_label["无监督学习"]["id"])


class RepositoryTestCase(TempDbTestCase):
    def test_crud_and_search(self):
        graph_id = repository.create_graph(
            title="机器学习", graph_type="mermaid_tree",
            markdown_outline="# 机器学习\n- 监督学习",
            raw_content="监督学习与无监督学习",
        )
        node_a = repository.add_node(graph_id, "监督学习", node_id="n1")
        node_b = repository.add_node(
            graph_id, "分类", parent_id=node_a,
            related_nodes=["n1"], node_id="n2",
        )
        self.assertEqual(node_a, "n1")
        self.assertEqual(node_b, "n2")

        nodes = repository.get_nodes(graph_id)
        self.assertEqual(len(nodes), 2)
        by_id = {n["id"]: n for n in nodes}
        self.assertEqual(by_id["n2"]["related_nodes"], ["n1"])

        hits = repository.search_graphs("无监督学习")
        self.assertEqual(hits[0]["id"], graph_id)

        self.assertTrue(repository.update_node("n2", label="新分类"))
        self.assertEqual(repository.get_nodes(graph_id)[1]["label"], "新分类")

        self.assertTrue(repository.delete_node("n2"))
        self.assertEqual(len(repository.get_nodes(graph_id)), 1)


class _FakeResponse:
    def __init__(self, content):
        self.content = content


class _FakeLLM:
    """按序返回固定文本的生成 LLM（用于确定性生成 / 结构化输出）。"""

    def __init__(self, contents):
        self._contents = list(contents)

    def invoke(self, messages):
        return _FakeResponse(self._contents.pop(0))


class _FakeReActLLM:
    """ReAct 循环用 LLM：bind_tools 返回自身；invoke 按序返回 AIMessage。"""

    def __init__(self, steps):
        self._steps = list(steps)

    def bind_tools(self, tools):
        return self

    def invoke(self, messages):
        return self._steps.pop(0)


def _tool_call_message(name: str, args: dict, call_id: str = "call_1") -> AIMessage:
    return AIMessage(content="", tool_calls=[{
        "name": name,
        "args": args,
        "id": call_id,
        "type": "tool_call",
    }])


class GraphFlowTestCase(TempDbTestCase):
    """ReAct 自由文本生成流程：agent 调用 tool_generate_graph → 工具桥接确定性管线。"""

    def test_legacy_node_payloads_preserve_hierarchy_but_not_untyped_edges(self):
        from app.services.graph_generation import _extract_graph_output, save_generated_graph

        fields = _extract_graph_output("""【Mermaid】:
```mermaid
graph TD
A[机器学习] --> B[监督学习]
A --> C[无监督学习]
B --- D[关联概念]
```
【Markdown大纲】:
# 机器学习
- 监督学习
  - 关联概念
【节点数据】:
```json
[
  {"id": "A", "label": "机器学习", "note": "从数据中学习规律的学科", "node_type": "concept", "parent_id": "", "related_nodes": []},
  {"id": "B", "label": "监督学习", "note": "使用带标签数据训练", "node_type": "method", "parent_id": "A", "related_nodes": []},
  {"id": "C", "label": "无监督学习", "note": "使用无标签数据发现结构", "node_type": "method", "parent_id": "A", "related_nodes": []},
  {"id": "D", "label": "关联概念", "note": "与监督学习相关的概念", "node_type": "concept", "parent_id": "B", "related_nodes": ["B"]}
]
```
""")
        saved = save_generated_graph(
            content="机器学习", input_type="text", source_name="", **fields,
            long_text_tier="S", long_text_chunks=[], chapter_payloads=[],
        )
        self.assertFalse(saved.get("error"))
        graph_id = saved["current_graph_id"]
        nodes = repository.get_nodes(graph_id)
        by_label = {n["label"]: n for n in nodes}
        self.assertEqual(by_label["机器学习"]["note"], "从数据中学习规律的学科")
        self.assertEqual(by_label["机器学习"]["node_type"], "concept")
        self.assertEqual(by_label["监督学习"]["note"], "使用带标签数据训练")
        self.assertEqual(by_label["监督学习"]["node_type"], "method")
        self.assertEqual(
            by_label["监督学习"]["parent_id"],
            by_label["机器学习"]["id"],
        )
        self.assertEqual(len(nodes), 4)
        self.assertEqual(by_label["关联概念"]["related_nodes"], [])
        self.assertEqual(repository.list_graph_relations(graph_id), [])
        contract = repository.get_graph_content_contract(graph_id)
        self.assertTrue(any(
            issue["code"] == "legacy_untyped_relation_not_promoted"
            for issue in contract["quality_issues"]
        ))

    def _generate_outline(self, points, thread_id, output_format="both"):
        source = "".join(points)
        # 正式流程由已授权的生成动作派发工具，模型只负责后续回答。
        fake_agent = _FakeReActLLM([AIMessage(content="脉络图已保存。")])
        fake_gen = _FakeLLM([
            json.dumps({"title": "机器学习", "key_points": [
                {"text": text, "cite_ids": [f"S{i}"]} for i, text in enumerate(points, 1)
            ]}, ensure_ascii=False),
            '{"relations": []}',
            '{"summary": "机器学习摘要", "key_points": ["监督学习"]}',
        ])
        graph = build_graph()
        with mock.patch.object(config, "DEEPSEEK_API_KEY", "mock-test-key"), \
                mock.patch("app.graph.agent.get_llm", return_value=fake_agent), \
                mock.patch("app.services.llm.get_llm", return_value=fake_gen), \
                mock.patch("app.services.graph_generation.get_llm", return_value=fake_gen), \
                mock.patch("app.graph.nodes._llm_intent", return_value=""):
            result = graph.invoke(
                build_initial_state(source, output_format=output_format),
                {"configurable": {"thread_id": thread_id}},
            )
        self.assertFalse(result.get("error"))
        graph_id = result["current_graph_id"]
        self.assertTrue(graph_id)
        contract = repository.get_graph_content_contract(graph_id)
        self.assertEqual([p["text"] for p in contract["key_points"]], points)
        for point in contract["key_points"]:
            self.assertEqual(point["origin"], "model")
            evidence, = point["evidence"]
            self.assertEqual(evidence["quote"], point["text"])
            self.assertEqual(source[evidence["start"]:evidence["end"]], evidence["quote"])
        return result

    def test_structured_node_payloads(self):
        points = ["机器学习是从数据中学习规律的学科。", "监督学习使用带标签数据训练。"]
        result = self._generate_outline(points, "payload-test")
        nodes = repository.get_nodes(result["current_graph_id"])
        self.assertCountEqual([n["note"] for n in nodes], points)
        self.assertTrue(all(n["node_type"] == "concept" and not n["parent_id"] for n in nodes))
        # ReAct 轨迹已记录
        self.assertTrue(result["intermediate_steps"])
        self.assertEqual(result["intermediate_steps"][0]["tool"], "tool_generate_graph")

    def test_generate_save_nodes_and_memory(self):
        points = ["机器学习让计算机从数据中学习。", "监督学习使用带标签数据训练。",
                  "无监督学习使用无标签数据发现结构。", "聚类按相似性划分样本。"]
        result = self._generate_outline(points, "flow-test")
        graph_id = result["current_graph_id"]
        self.assertTrue(result["memory_snapshot_id"])
        nodes = repository.get_nodes(graph_id)
        self.assertEqual(len(nodes), 4)
        self.assertCountEqual([n["note"] for n in nodes], points)
        self.assertTrue(all(not n["related_nodes"] for n in nodes))
        self.assertEqual(repository.list_graph_relations(graph_id), [])
        stored = repository.get_graph(graph_id)
        self.assertTrue(stored["mermaid_code"].lower().startswith("graph td"))
        self.assertNotIn("-->", stored["mermaid_code"])

    def test_web_search_toggle_forces_search(self):
        """勾选联网搜索后，生成流程确定性触发 tool_web_search 并保存结果。"""
        fake_agent = _FakeReActLLM([
            AIMessage(content="已搜索并完成。"),
        ])
        fake_search = mock.MagicMock(return_value=[
            {"title": "ML", "url": "http://x", "content": "监督学习相关背景信息"},
        ])
        graph = build_graph()
        with mock.patch("app.graph.agent.get_llm", return_value=fake_agent), \
                mock.patch("app.tools.web_search.search_web", fake_search), \
                mock.patch("app.graph.nodes._llm_intent", return_value="generate_graph"):
            result = graph.invoke(
                build_initial_state("机器学习", web_search_enabled=True),
                {"configurable": {"thread_id": "websearch-test"}},
            )
        self.assertTrue(fake_search.called)
        tools_called = [s["tool"] for s in result["intermediate_steps"]]
        self.assertIn("tool_web_search", tools_called)
        # 搜索结果应写入 supplementary_info 供生成使用
        self.assertIn("监督学习", result.get("supplementary_info", ""))

    def test_node_id_collision_between_graphs(self):
        """LLM 节点短 id（A/B）跨图冲突时，仍应正确保存节点并重映射引用。"""
        from app.services.graph_generation import save_generated_graph

        payloads = ('[{"id": "A", "label": "机器学习", "note": "note1", '
                    '"node_type": "concept", "parent_id": "", "related_nodes": []}, '
                    '{"id": "B", "label": "监督学习", "note": "note2", '
                    '"node_type": "method", "parent_id": "A", "related_nodes": ["A"]}]')
        # 先造一张已占用 id=A / B 的旧图
        g0 = repository.create_graph(title="旧图", graph_type="markdown")
        repository.add_node(g0, "旧机器学习", node_id="A")
        repository.add_node(g0, "旧监督学习", node_id="B")

        result = save_generated_graph(
            content="内容",
            input_type="text",
            source_name="",
            graph_mermaid="graph TD\nA[机器学习] --> B[监督学习]",
            graph_markdown="# 机器学习\n- 监督学习",
            node_payloads=payloads,
            long_text_tier="S",
            long_text_chunks=[],
            chapter_payloads=[],
        )
        self.assertFalse(result.get("error"))
        nodes = repository.get_nodes(result["current_graph_id"])
        self.assertEqual(len(nodes), 2)
        by_label = {n["label"]: n for n in nodes}
        self.assertNotIn(by_label["机器学习"]["id"], ("A", "B"))  # 已重映射唯一 id
        self.assertEqual(by_label["监督学习"]["parent_id"], by_label["机器学习"]["id"])
        self.assertEqual(
            by_label["监督学习"]["related_nodes"],
            [],
        )
        self.assertEqual(repository.list_graph_relations(result["current_graph_id"]), [])
        self.assertEqual(by_label["机器学习"]["note"], "note1")

    def test_manage_and_open_flow(self):
        graph_id = repository.create_graph(title="测试脉络", graph_type="markdown")
        graph = build_graph()
        result = graph.invoke(
            build_initial_state(f"添加节点 {graph_id} 新知识点"),
            {"configurable": {"thread_id": "manage-test"}},
        )
        self.assertEqual(result["action"], "manage_graph")
        self.assertIn("已添加节点", result["parsed_content"])

        nodes = repository.get_nodes(graph_id)
        self.assertEqual(len(nodes), 1)
        node_id = nodes[0]["id"]

        result = graph.invoke(
            build_initial_state(f"更新节点 {node_id} 修改后的知识点"),
            {"configurable": {"thread_id": "manage-test"}},
        )
        self.assertIn("更新成功", result["parsed_content"])

        result = graph.invoke(
            build_initial_state(f"打开 {graph_id}"),
            {"configurable": {"thread_id": "open-test"}},
        )
        self.assertEqual(result["action"], "get_graph")
        self.assertIn("修改后的知识点", result["parsed_content"])

    def test_output_format_filter(self):
        result = self._generate_outline(["深度学习依赖神经网络。"], "format-test", "mermaid")
        self.assertTrue(result["graph_mermaid"])
        self.assertEqual(result["graph_markdown"], "")
        stored = repository.get_graph(result["current_graph_id"])
        self.assertFalse(stored["markdown_outline"])

    def test_batch_files_flow(self):
        fd1, path1 = tempfile.mkstemp(suffix=".txt")
        os.close(fd1)
        fd2, path2 = tempfile.mkstemp(suffix=".txt")
        os.close(fd2)
        pathlib.Path(path1).write_text("监督学习内容", encoding="utf-8")
        pathlib.Path(path2).write_text("无监督学习内容", encoding="utf-8")
        self.addCleanup(os.remove, path1)
        self.addCleanup(os.remove, path2)

        fake_gen = _FakeLLM([
            '{"title":"批量文件","key_points":[{"text":"监督学习内容","cite_ids":["S2"]},'
            '{"text":"无监督学习内容","cite_ids":["S4"]}]}',
            '{"relations":[]}',
            '{"summary": "批量文件摘要", "key_points": ["监督学习"]}',
        ])
        graph = build_graph()
        with mock.patch.object(config, "DEEPSEEK_API_KEY", "mock-test-key"), \
                mock.patch("app.services.llm.get_llm", return_value=fake_gen), \
                mock.patch("app.services.graph_generation.get_llm", return_value=fake_gen):
            result = graph.invoke(
                build_initial_state(f"files:{path1};{path2}"),
                {"configurable": {"thread_id": "batch-test"}},
            )
        self.assertFalse(result.get("error"))
        self.assertEqual(result["parsed_content"].count("### 文件:"), 2)
        stored = repository.get_graph(result["current_graph_id"])
        self.assertIn("监督学习内容", stored["raw_content"])
        self.assertIn("无监督学习内容", stored["raw_content"])

    def test_review_search_flow(self):
        repository.create_graph(
            title="线性代数", graph_type="markdown",
            markdown_outline="# 线性代数\n- 矩阵",
        )
        graph = build_graph()
        result = graph.invoke(
            build_initial_state("回顾 线性代数"),
            {"configurable": {"thread_id": "review-test"}},
        )
        self.assertEqual(result["action"], "search_graphs")
        self.assertIn("线性代数", result["parsed_content"])

    def test_tool_generate_graph_binds_existing_source_without_duplicate(self):
        """从已有资料生成脉络时应绑定原 source_id/version_id，不得新建重复的 EXTRACTED_TEXT 资料。"""
        from langchain_core.messages import AIMessage
        from app.graph.agent import tools_node
        from app.services.source_storage import persist_source

        content = "Python 内置对象包含内置类型、内置函数与内置异常。"
        stored = persist_source(
            source_type="TXT",
            source_name="index.txt",
            title="index",
            content=content,
        )
        src_id = stored["source"]["id"]
        ver_id = stored["version"]["id"]
        self.assertEqual(len(repository.list_sources(limit=100)), 1)

        fake_fields = {
            "graph_mermaid": 'graph TD\n  A["Python 内置对象"] --> B["内置类型"]',
            "graph_markdown": "# Python 内置对象",
            "node_payloads": '[{"id":"A","label":"Python 内置对象","note":"说明","node_type":"concept"}]',
            "knowledge_contract": {
                "schema_version": "knowledge-contract/v1",
                "main_question": "什么是内置对象",
                "key_points": [],
                "nodes": [{"id": "A", "label": "Python 内置对象", "note": "说明", "node_type": "concept", "evidence": []}],
                "relations": [],
                "sources": [],
                "quality_issues": [],
            },
            "long_text_tier": "S",
            "long_text_chunks": [],
            "chapter_payloads": [],
        }
        state = build_initial_state(
            content,
            source_id=src_id,
            source_version_id=ver_id,
            source_name="index",
            action="generate_graph",
        )
        state["messages"] = [
            AIMessage(
                content="",
                tool_calls=[{
                    "name": "tool_generate_graph",
                    "args": {"content": content, "output_format": "both"},
                    "id": "call-bind-src",
                    "type": "tool_call",
                }],
            )
        ]
        with mock.patch("app.services.graph_generation.generate_graph_fields", return_value=fake_fields):
            out = tools_node(state)

        after_sources = repository.list_sources(limit=100)
        self.assertEqual(len(after_sources), 1)
        graph_row = repository.get_graph(out["current_graph_id"])
        self.assertIsNotNone(graph_row)
        self.assertEqual(graph_row["source_id"], src_id)
        self.assertEqual(graph_row["source_version_id"], ver_id)
        self.assertEqual(graph_row["title"], "index")


if __name__ == "__main__":
    unittest.main()
