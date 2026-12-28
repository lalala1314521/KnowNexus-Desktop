"""WebUI API 冒烟测试（不依赖 LLM 网络）。"""

import json
import os
import re
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.web import server as web_server
from app.web.server import app


class WebApiTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._original_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)

    def tearDown(self):
        config.DATABASE_PATH = self._original_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def test_health(self):
        response = self.client.get("/api/v1/health")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["ok"])

    def test_system_info_exposes_runtime_diagnostics(self):
        response = self.client.get("/api/v1/system/info")
        self.assertEqual(response.status_code, 200)
        data = response.json()["data"]
        self.assertEqual(data["protocol"], "v1")
        self.assertIn("sidecar_pid", data)
        self.assertIn("log_dir", data)
        self.assertIn("database_bytes", data)
        self.assertIsInstance(data["started_at"], (int, float))

    def test_index_and_vendor_assets(self):
        index = self.client.get("/")
        self.assertEqual(index.status_code, 200)
        self.assertIn("脉络 · 个人资料与知识工作台", index.text)
        self.assertIn('<div id="root"></div>', index.text)
        script_match = re.search(r'src="(/static/app/assets/index-[^" ]+\.js)"', index.text)
        style_match = re.search(r'href="(/static/app/assets/index-[^" ]+\.css)"', index.text)
        self.assertIsNotNone(script_match)
        self.assertIsNotNone(style_match)
        self.assertEqual(self.client.get("/galaxy").status_code, 200)
        self.assertEqual(self.client.get("/knowledge").status_code, 200)
        self.assertEqual(self.client.get(script_match.group(1)).status_code, 200)
        self.assertEqual(self.client.get(style_match.group(1)).status_code, 200)
        galaxy_js = self.client.get("/static/js/components/galaxyPanel.js")
        self.assertEqual(galaxy_js.status_code, 200)
        self.assertIn("showGalaxy", galaxy_js.text)
        vendor = self.client.get("/static/vendor/mermaid.min.js")
        self.assertEqual(vendor.status_code, 200)
        self.assertGreater(len(vendor.content), 100000)

    def test_frontend_routes_explain_missing_production_build(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            with mock.patch.object(web_server, "BASE_DIR", Path(temp_dir)):
                root = self.client.get("/")
                deep_link = self.client.get("/knowledge?graph=isolated")

        for response in (root, deep_link):
            self.assertEqual(response.status_code, 503)
            self.assertIn("前端生产包尚未构建", response.text)
            self.assertIn("npm run build", response.text)

    def test_graphs_list_and_detail(self):
        graph_id = repository.create_graph(
            title="WebUI 测试",
            graph_type="markdown",
            markdown_outline="# 测试\n- 要点",
        )
        response = self.client.get("/api/v1/graphs")
        self.assertEqual(response.status_code, 200)
        data = response.json()["data"]
        self.assertEqual(data[0]["title"], "WebUI 测试")
        self.assertNotIn("mermaid_code", data[0])

        detail = self.client.get(f"/api/v1/graphs/{graph_id}")
        self.assertEqual(detail.status_code, 200)
        payload = detail.json()["data"]
        self.assertEqual(payload["graph"]["id"], graph_id)
        self.assertEqual(len(payload["nodes"]), 2)
        self.assertEqual(payload["structure"]["version"], "knowledge-structure/v1")
        self.assertGreaterEqual(len(payload["structure"]["edges"]), 1)

        missing = self.client.get("/api/v1/graphs/not-exist")
        self.assertEqual(missing.status_code, 404)
        self.assertFalse(missing.json()["ok"])

    def test_graph_archive_restore_is_reversible(self):
        graph_id = repository.create_graph(title="可归档脉络", graph_type="markdown")
        node_id = repository.add_node(graph_id, "保留节点", note="归档不应级联删除")

        archive = self.client.post(f"/api/v1/graphs/{graph_id}/archive")
        self.assertEqual(archive.status_code, 200)
        self.assertTrue(archive.json()["data"]["archived"])
        self.assertEqual(self.client.get("/api/v1/graphs").json()["data"], [])
        self.assertEqual(self.client.get("/api/v1/graphs?q=可归档").json()["data"], [])

        archived = self.client.get("/api/v1/graphs?include_archived=true")
        self.assertEqual(archived.status_code, 200)
        self.assertEqual(archived.json()["data"][0]["id"], graph_id)
        self.assertIsNotNone(archived.json()["data"][0]["archived_at"])
        self.assertEqual(self.client.get("/api/v1/graphs?q=可归档&include_archived=true").json()["data"][0]["id"], graph_id)
        self.assertEqual(self.client.get(f"/api/v1/graphs/{graph_id}").status_code, 200)
        self.assertEqual(repository.get_nodes(graph_id)[0]["id"], node_id)

        restore = self.client.post(f"/api/v1/graphs/{graph_id}/restore")
        self.assertEqual(restore.status_code, 200)
        self.assertFalse(restore.json()["data"]["archived"])
        restored = self.client.get("/api/v1/graphs").json()["data"]
        self.assertEqual(restored[0]["id"], graph_id)
        self.assertIsNone(restored[0]["archived_at"])

    def test_experience_overview_contract(self):
        response = self.client.get("/api/v1/experience/overview")
        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["version"], "knowledge-structure/v1")
        self.assertIn("galaxy", payload)
        self.assertEqual(payload["capabilities"]["motion_modes"], ["full", "light", "static"])

    def test_parse_text_and_upload(self):
        text_response = self.client.post(
            "/api/v1/graphs/parse",
            data={"text": "hello world"},
        )
        self.assertTrue(text_response.json()["ok"])
        self.assertEqual(text_response.json()["data"]["content"], "hello world")

        upload_response = self.client.post(
            "/api/v1/graphs/parse",
            files={"file": ("sample.txt", b"upload content", "text/plain")},
        )
        self.assertTrue(upload_response.json()["ok"])
        self.assertEqual(upload_response.json()["data"]["content"], "upload content")

    def test_generate_with_mocked_graph(self):
        fake_result = {
            "current_graph_id": "g1",
            "graph_mermaid": "graph TD\nA[x] --> B[y]",
            "graph_markdown": "# x\n- y",
            "memory_snapshot_id": "m1",
            "error": "",
        }
        fake_graph = mock.Mock()
        fake_graph.invoke.return_value = fake_result
        with mock.patch("app.web.routers.graphs.get_graph_runner", return_value=fake_graph):
            response = self.client.post(
                "/api/v1/graphs/generate",
                json={"content": "测试内容", "output_format": "both"},
            )
        self.assertEqual(response.status_code, 200)
        data = response.json()["data"]
        self.assertEqual(data["id"], "g1")
        self.assertEqual(data["mermaid"], fake_result["graph_mermaid"])
        self.assertEqual(data["memory_snapshot_id"], "m1")

    def test_async_generation_job(self):
        from app.services import generation_postprocess, graph_generation

        saved_ids: list[str] = []

        def fake_stream(_initial, _config_ctx):
            node = {
                "id": "async-node-1",
                "label": "异步概念",
                "note": "用于验证持久化异步生成任务。",
                "node_type": "concept",
                "order_index": 0,
                "evidence": [],
            }
            saved = graph_generation.save_generated_graph(
                content="异步内容",
                input_type="text",
                source_name="async-smoke-source",
                graph_mermaid="graph TD\nA[x] --> B[y]",
                graph_markdown="# x\n- y",
                node_payloads=json.dumps([node], ensure_ascii=False),
                long_text_tier="S",
                long_text_chunks=[{
                    "text": "异步内容",
                    "chunk_index": 0,
                    "char_start": 0,
                    "char_end": len("异步内容"),
                }],
                chapter_payloads=[],
                knowledge_contract={
                    "schema_version": "knowledge-contract/v1",
                    "main_question": "异步内容核心说明？",
                    "key_points": ["异步任务核心保存校验"],
                    "nodes": [node],
                    "relations": [],
                    "sources": [],
                    "quality_issues": [],
                },
            )
            graph_id = str(saved["current_graph_id"])
            saved_ids.append(graph_id)
            yield {
                "tools": {
                    "current_graph_id": graph_id,
                    "graph_mermaid": "graph TD\nA[x] --> B[y]",
                    "graph_markdown": "# x\n- y",
                    "long_text_report": {},
                    "long_text_chapter_graph_ids": [],
                    "intermediate_steps": [{"tool": "tool_generate_graph", "tool_input": {}, "observation": "ok"}],
                }
            }
            yield {"align_concepts": {"concept_report": {}}}
            yield {"persist_graph_memory": {"memory_snapshot_id": "m2"}}

        fake_graph = mock.Mock()
        fake_graph.stream.side_effect = fake_stream
        # 后台线程会异步读取 get_graph_runner，因此 mock 需覆盖整个轮询期
        with (
            mock.patch("app.web.routers.graphs.get_graph_runner", return_value=fake_graph),
            mock.patch.object(
                graph_generation,
                "embed_texts_detailed",
                return_value={"vectors": [], "semantic_available": False, "space": None},
            ),
            mock.patch.object(
                generation_postprocess,
                "_memory_runtime",
                return_value=({"code_sha256": "a" * 64, "mode": "stub"}, object()),
            ),
            mock.patch(
                "app.services.llm.invoke_structured",
                return_value={"summary": "异步摘要", "key_points": ["要点"]},
            ),
        ):
            started = self.client.post(
                "/api/v1/graphs/generate/async",
                json={"content": "异步内容", "output_format": "both"},
            )
            self.assertEqual(started.status_code, 200)
            job_id = started.json()["data"]["id"]
            data = None
            for _ in range(40):
                job = self.client.get(f"/api/v1/jobs/{job_id}").json()["data"]
                if job["status"] in ("done", "error"):
                    data = job
                    break
                time.sleep(0.05)
        self.assertIsNotNone(data)
        self.assertEqual(data["status"], "done", data)
        self.assertEqual(len(saved_ids), 1)
        self.assertEqual(data["result"]["id"], saved_ids[0])
        self.assertTrue(data["result"]["trace"])

    def test_node_crud_and_memories(self):
        graph_id = repository.create_graph(title="节点测试", graph_type="markdown")
        created = self.client.post(
            "/api/v1/nodes",
            json={"graph_id": graph_id, "label": "新节点"},
        )
        self.assertEqual(created.status_code, 200)
        node_id = created.json()["data"]["id"]

        updated = self.client.patch(
            f"/api/v1/nodes/{node_id}",
            json={"label": "改名节点", "related_nodes": []},
        )
        self.assertTrue(updated.json()["data"]["ok"])

        detail = self.client.get(f"/api/v1/graphs/{graph_id}")
        self.assertEqual(detail.json()["data"]["nodes"][0]["label"], "改名节点")

        repository.save_memory_snapshot(graph_id, "记忆摘要", ["关键点1"])
        memories = self.client.get("/api/v1/memories")
        self.assertEqual(memories.json()["data"][0]["key_points"], ["关键点1"])

        deleted = self.client.delete(f"/api/v1/nodes/{node_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(
            self.client.get(f"/api/v1/graphs/{graph_id}").json()["data"]["nodes"],
            [],
        )

    def test_outline_tree(self):
        graph_id = repository.create_graph(title="大纲测试", graph_type="markdown")
        root = repository.add_node(graph_id, "根", created_by="agent")
        child = repository.add_node(graph_id, "子", parent_id=root, created_by="agent")
        response = self.client.get(f"/api/v1/graphs/{graph_id}/outline")
        self.assertEqual(response.status_code, 200)
        tree = response.json()["data"]
        self.assertEqual(tree[0]["label"], "根")
        self.assertEqual(tree[0]["children"][0]["label"], "子")

    def test_links_crud(self):
        graph_a = repository.create_graph(title="图A", graph_type="markdown")
        graph_b = repository.create_graph(title="图B", graph_type="markdown")
        node_a = repository.add_node(graph_a, "监督学习")
        node_b = repository.add_node(graph_b, "监督学习")
        created = self.client.post(
            "/api/v1/links",
            json={
                "from_graph_id": graph_a,
                "from_node_id": node_a,
                "to_graph_id": graph_b,
                "to_node_id": node_b,
                "relation_type": "related",
            },
        )
        self.assertEqual(created.status_code, 200)
        link_id = created.json()["data"]["id"]
        links = self.client.get(f"/api/v1/links?graph_id={graph_a}").json()["data"]
        self.assertEqual(len(links), 1)
        deleted = self.client.delete(f"/api/v1/links/{link_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(
            self.client.get(f"/api/v1/links?graph_id={graph_a}").json()["data"],
            [],
        )

    def test_hydrate_old_graph_nodes(self):
        graph_id = repository.create_graph(
            title="旧图",
            graph_type="mermaid_tree",
            mermaid_code="graph TD\nA[机器学习] --> B[监督学习]",
            markdown_outline="# 机器学习\n- 监督学习",
        )
        self.assertEqual(repository.get_nodes(graph_id), [])
        detail = self.client.get(f"/api/v1/graphs/{graph_id}")
        self.assertEqual(len(detail.json()["data"]["nodes"]), 2)
        outline = self.client.get(f"/api/v1/graphs/{graph_id}/outline")
        self.assertEqual(len(outline.json()["data"]), 1)

    def test_ask_knowledge(self):
        from app.services.source_storage import persist_source

        previous_path = config.DATABASE_PATH
        with tempfile.TemporaryDirectory(prefix="knownexus-web-ask-source-scope-") as temp_dir:
            try:
                config.DATABASE_PATH = str(Path(temp_dir) / "ask-knowledge.db")
                (Path(temp_dir) / "source_objects").mkdir()
                init_db()
                body = "监督学习使用带标签数据训练模型。此处是合成的范围绑定原文。"
                stored = persist_source(
                    source_type="text",
                    source_name="ask-knowledge-synthetic-source",
                    title="ask-knowledge-synthetic-source",
                    content=body,
                    parse_status="ready",
                )
                graph_id = repository.create_graph(
                    title="机器学习",
                    graph_type="markdown",
                    raw_content=body,
                    source_id=stored["source"]["id"],
                    source_version_id=stored["version"]["id"],
                )
                node_id = repository.add_node(graph_id, "监督学习", note="使用带标签数据训练")
                repository.save_memory_snapshot(graph_id, "机器学习记忆", ["监督学习"])
                # mock LLM 与联网兜底，避免真实网络/模型调用
                with mock.patch(
                    "app.services.knowledge.ask_llm",
                    return_value="已收录知识：监督学习。知识库未直接覆盖：强化学习。",
                ), mock.patch(
                    "app.services.knowledge._web_retrieval",
                    return_value=([], []),
                ):
                    response = self.client.post(
                        "/api/v1/ask",
                        json={"question": "什么是监督学习？", "use_database": True},
                    )
            finally:
                config.DATABASE_PATH = previous_path
        self.assertEqual(response.status_code, 200)
        data = response.json()["data"]
        self.assertIn("已收录知识", data["answer"])
        self.assertTrue(data["has_sources"])
        self.assertIn(node_id, [source["id"] for source in data["sources"]])
        node_sources = [source for source in data["sources"] if source["id"] == node_id]
        self.assertEqual(node_sources[0]["node_id"], node_id)

    def test_knowledge_sources_match_delivered_context(self):
        repository.create_graph(title="上下文裁剪", graph_type="markdown")
        graph_id = repository.list_graphs(limit=1)[0]["id"]
        repository.add_node(
            graph_id,
            "上下文证据",
            note="这一段证据必须和交给模型的片段保持一致。" * 40,
        )
        from app.services.knowledge import build_knowledge_context

        context, sources = build_knowledge_context("上下文证据")
        self.assertTrue(context)
        self.assertTrue(sources)
        for source in sources:
            self.assertIn(source["context_excerpt"], context)
            delivered_body = source["context_excerpt"].partition("\n")[2] or source["context_excerpt"]
            self.assertEqual(source["snippet"], delivered_body[:240])

    def test_knowledge_chunks_prefer_query_signals(self):
        from app.services.knowledge import build_knowledge_context

        graph_id = repository.create_graph(
            title="监督学习材料", graph_type="markdown",
            raw_content="监督学习使用带标签数据训练模型。",
        )
        repository.save_content_chunks(graph_id, [
            {"chunk_index": 0, "text": "监督学习使用带标签数据训练模型。"},
            {"chunk_index": 1, "text": "监督学习使用带标签数据训练模型。"},
            {"chunk_index": 2, "text": "量子计算使用叠加态和纠缠。"},
        ])
        context, sources = build_knowledge_context("监督学习")
        self.assertIn("监督学习使用带标签数据训练模型", context)
        self.assertTrue(any("监督学习" in source["context_excerpt"] for source in sources))
        self.assertEqual(
            sum(
                source["type"] == "chunk"
                and "监督学习使用带标签数据训练模型" in source["context_excerpt"]
                for source in sources
            ),
            1,
        )
        self.assertFalse(any("量子计算" in source["context_excerpt"] for source in sources))

    def test_sources_pagination_filters_and_library_overview(self):
        s1 = repository.get_or_create_source(
            canonical_key="pdf:page-1",
            title="线性代数基础",
            source_type="PDF",
            source_name="linalg.pdf",
        )
        s2 = repository.get_or_create_source(
            canonical_key="md:page-2",
            title="深度学习笔记",
            source_type="MD",
            source_name="dl.md",
        )
        s3 = repository.get_or_create_source(
            canonical_key="txt:page-3",
            title="已归档备忘",
            source_type="TEXT",
            source_name="old.txt",
        )
        repository.archive_source(s3["id"])
        space = repository.create_space(name="数学专题", color="sky")
        repository.replace_space_items(
            space["id"],
            [{"item_type": "source", "item_id": s1["id"]}],
        )
        repository.create_standalone_note(title="矩阵随记", content="特征值", source_id=s1["id"], tags=["代数"])

        page1 = self.client.get("/api/v1/sources?limit=1&offset=0").json()["data"]
        page2 = self.client.get("/api/v1/sources?limit=1&offset=1").json()["data"]
        self.assertEqual(len(page1), 1)
        self.assertEqual(len(page2), 1)
        self.assertNotEqual(page1[0]["id"], page2[0]["id"])

        pdf_only = self.client.get("/api/v1/sources?type=PDF").json()["data"]
        self.assertEqual([item["id"] for item in pdf_only], [s1["id"]])

        space_only = self.client.get(f"/api/v1/sources?space_id={space['id']}").json()["data"]
        self.assertEqual([item["id"] for item in space_only], [s1["id"]])

        tag_only = self.client.get("/api/v1/sources?tag=代数").json()["data"]
        self.assertEqual([item["id"] for item in tag_only], [s1["id"]])

        overview_resp = self.client.get("/api/v1/library/overview")
        self.assertEqual(overview_resp.status_code, 200)
        ov = overview_resp.json()["data"]
        self.assertGreaterEqual(ov["sources"], 2)
        self.assertGreaterEqual(ov["archived_sources"], 1)
        self.assertGreaterEqual(ov["notes"], 1)

    def test_search_contract_and_diagnostics_redaction(self):
        repository.create_standalone_note(title="量子纠缠笔记", content="叠加态与贝尔不等式")
        resp = self.client.get("/api/v1/search?q=量子纠缠&types=note&limit=10&offset=0")
        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertTrue(body["ok"])
        data = body["data"]
        self.assertEqual(data["query"], "量子纠缠")
        self.assertIn("took_ms", data)
        self.assertIn("groups", data)
        self.assertGreaterEqual(data["total"], 1)

        with tempfile.TemporaryDirectory() as tmp_logs:
            log_file = Path(tmp_logs) / "sidecar.log"
            log_file.write_text(
                "INFO startup ok\n"
                "DEBUG header X-KnowNexus-Token: supersecret123\n"
                "DEBUG api_key=sk-1234567890abcdef\n"
                "INFO ready on loopback\n",
                encoding="utf-8",
            )
            with mock.patch("app.web.routers.system.resolve_log_dir", return_value=Path(tmp_logs)):
                diag = self.client.get("/api/v1/system/diagnostics")
            self.assertEqual(diag.status_code, 200, diag.text)
            lines = diag.json()["data"]["recent_logs"]
            joined = "\n".join(lines)
            self.assertIn("startup ok", joined)
            self.assertIn("ready on loopback", joined)
            self.assertNotIn("supersecret123", joined)
            self.assertNotIn("sk-1234567890abcdef", joined)


if __name__ == "__main__":
    unittest.main()
