"""Phase 5 tests: learning path, weekly report, input sources, export."""

import pathlib
import sqlite3
import tempfile
import threading
import time
import unittest
import uuid
import zipfile
from io import BytesIO
from types import ModuleType, SimpleNamespace
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services.concept_alignment import align_graph_nodes
from app.services.knowledge import answer_question, build_knowledge_context, clear_ask_thread
from app.tools.doc_parser import parse_document
from app.web.server import app


class Phase5TestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="lca-phase5-")
        self.db_path = str(pathlib.Path(self.temp_dir.name) / "test.db")
        self._original_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        config.DATABASE_PATH = self._original_path
        self.temp_dir.cleanup()

    def test_learning_path_and_reports(self):
        graph_id = repository.create_graph(title="学习路径", graph_type="markdown")
        node_a = repository.add_node(graph_id, "线性代数", note="向量与矩阵")
        node_b = repository.add_node(graph_id, "机器学习", note="从数据学习")
        with patch("app.services.concept_alignment._disambiguate_with_llm", return_value=None):
            align_graph_nodes(graph_id)
        concepts = repository.list_concepts()
        by_label = {c["canonical_label"]: c for c in concepts}
        repository.create_concept_link(
            by_label["线性代数"]["id"],
            by_label["机器学习"]["id"],
            relation_type="depends",
            confidence=0.9,
            source="user",
            status="confirmed",
        )

        path = self.client.get(
            "/api/v1/learning-path",
            params={"target": "机器学习"},
        ).json()["data"]
        self.assertGreaterEqual(len(path["path"]), 2)
        self.assertEqual(path["target"]["canonical_label"], "机器学习")

        report = self.client.get("/api/v1/weekly-report").json()["data"]
        self.assertGreaterEqual(report["total_concepts"], 2)
        self.assertEqual(len(report["activity"]), 7)
        self.assertEqual(set(report["activity"][0]), {"date", "new_concepts", "new_links", "review", "minutes"})
        self.assertEqual(report["review_events"], 0)
        self.assertEqual(report["learning_minutes"], 0)
        achievements = self.client.get("/api/v1/achievements").json()["data"]
        self.assertGreaterEqual(len(achievements), 1)

    def test_vault_import_and_subtitles(self):
        with tempfile.TemporaryDirectory() as tmp:
            vault = pathlib.Path(tmp)
            (vault / "note.md").write_text(
                "# 注意力机制\n- 自注意力\n- 位置编码",
                encoding="utf-8",
            )
            result = self.client.post(
                "/api/v1/sources/import-vault",
                json={"path": tmp},
            ).json()["data"]
            self.assertEqual(result["imported"], 1)

        subtitle = "1\n00:00:00,000 --> 00:00:02,000\nHello world\n2\n..."
        path = pathlib.Path(tempfile.gettempdir()) / "captions.srt"
        path.write_text(subtitle, encoding="utf-8")
        try:
            parsed = parse_document(str(path))
            self.assertIn("Hello world", parsed["content"])
            self.assertNotIn("-->", parsed["content"])
        finally:
            path.unlink(missing_ok=True)

    def test_video_subtitle_success_returns_material_editor_contract(self):
        subtitle_text = "注意力机制通过查询、键和值计算上下文表示。"
        with patch(
            "app.tools.video_subtitles.fetch_video_subtitles",
            return_value={"title": "注意力机制讲解", "content": subtitle_text},
        ) as fetch_subtitles:
            response = self.client.post(
                "/api/v1/sources/video-subtitle",
                json={"url": "https://www.youtube.com/watch?v=fixture-video"},
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["source_name"], "注意力机制讲解")
        self.assertEqual(payload["content"], subtitle_text)
        self.assertEqual(payload["preview"]["char_count"], len(subtitle_text))
        fetch_subtitles.assert_called_once_with("https://www.youtube.com/watch?v=fixture-video")

    def test_video_subtitle_vtt_http_source_reaches_material_contract(self):
        body = (
            "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n"
            "注意力机制通过查询、键和值计算上下文表示。\n"
        ).encode("utf-8")

        import httpx

        def handler(request):
            response_body = b"WEBVTT\n\n" if request.url.path == "/empty.vtt" else body
            return httpx.Response(200, content=response_body, headers={"content-type": "text/vtt; charset=utf-8"})

        # Public literal + mock transport tests the real safety/decoding path
        # without opening a localhost bypass or using the network.
        def mock_client(*args, **kwargs):
            return original_client(transport=httpx.MockTransport(handler), **kwargs)

        original_client = httpx.Client
        with patch("httpx.Client", side_effect=mock_client):
            response = self.client.post(
                "/api/v1/sources/video-subtitle", json={"url": "https://8.8.8.8/captions.vtt?lang=zh"},
            )
            empty_response = self.client.post(
                "/api/v1/sources/video-subtitle", json={"url": "https://8.8.8.8/empty.vtt?lang=zh"},
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["source_name"], "captions.vtt")
        self.assertEqual(payload["content"], "注意力机制通过查询、键和值计算上下文表示。")
        self.assertEqual(payload["preview"]["char_count"], len(payload["content"]))
        self.assertEqual(empty_response.status_code, 400)

    def test_youtube_subtitle_uses_current_client_and_snippet_contract(self):
        from app.tools.video_subtitles import fetch_video_subtitles

        fetch = Mock(return_value=[
            SimpleNamespace(text="第一条字幕。"),
            {"text": "第二条字幕。"},
        ])
        client = SimpleNamespace(fetch=fetch)
        api_class = Mock(return_value=client)
        youtube_module = ModuleType("youtube_transcript_api")
        youtube_module.YouTubeTranscriptApi = api_class

        with patch.dict("sys.modules", {"youtube_transcript_api": youtube_module}):
            result = fetch_video_subtitles("https://www.youtube.com/shorts/fixture-video")

        self.assertEqual(result["content"], "第一条字幕。\n第二条字幕。")
        self.assertEqual(result["title"], "fixture-video")
        api_class.assert_called_once_with()
        fetch.assert_called_once_with(
            "fixture-video",
            languages=["zh-Hans", "zh", "en"],
        )

    def test_youtube_lookalike_host_is_not_treated_as_youtube(self):
        from app.tools.video_subtitles import fetch_video_subtitles

        result = fetch_video_subtitles("https://youtube.com.attacker.invalid/watch?v=fixture-video")

        self.assertEqual(result["content"], "")
        self.assertIn("暂支持直接字幕文件", result["error"])

    def test_weekly_report_counts_durable_review_events(self):
        graph_id = repository.create_graph(title="复习活动报告", graph_type="markdown")
        node_id = repository.add_node(graph_id, "可回溯概念", note="用于报告活动统计")
        with patch("app.services.concept_alignment._disambiguate_with_llm", return_value=None):
            align_graph_nodes(graph_id)
        quiz_id = repository.add_quiz_question(graph_id, node_id, "如何解释可回溯概念？", "保留复习证据")
        review_id = repository.ensure_review(graph_id, node_id, quiz_id)
        from app.services.review import submit_review

        self.assertTrue(submit_review(review_id, 2))
        report = self.client.get("/api/v1/weekly-report").json()["data"]
        self.assertGreaterEqual(report["review_events"], 1)
        self.assertGreaterEqual(sum(day["review"] for day in report["activity"]), 1)

    def test_weekly_report_aggregates_learning_time_events(self):
        recorded = repository.record_learning_time(90, "/review")
        self.assertEqual(recorded["duration_seconds"], 90)
        report = self.client.get("/api/v1/weekly-report").json()["data"]
        self.assertEqual(report["learning_minutes"], 1.5)
        self.assertEqual(sum(day["minutes"] for day in report["activity"]), 1.5)

        response = self.client.post(
            "/api/v1/activity/learning-time",
            json={"duration_seconds": 30, "route": "/ask"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["data"]["duration_seconds"], 30)

    def test_weekly_report_aggregates_domain_mastery_from_persisted_state(self):
        graph_id = repository.create_graph(title="领域掌握报告", graph_type="markdown")
        node_id = repository.add_node(graph_id, "领域内概念", note="用于领域掌握聚合")
        align_graph_nodes(graph_id)
        concept = repository.list_concepts()[0]
        domain_id = repository.create_domain("测试领域")
        repository.update_concept(concept["id"], domain_id=domain_id)
        repository.update_domain_count(domain_id, 1)
        quiz_id = repository.add_quiz_question(graph_id, node_id, "如何解释领域内概念？", "保留领域掌握依据")
        review_id = repository.ensure_review(graph_id, node_id, quiz_id)
        from app.services.review import submit_review

        self.assertTrue(submit_review(review_id, 2))
        report = self.client.get("/api/v1/weekly-report").json()["data"]
        domain = next(item for item in report["active_domains"] if item["id"] == domain_id)
        self.assertEqual(domain["concept_count"], 1)
        self.assertEqual(domain["mastery_known_count"], 1)
        self.assertIsNotNone(domain["mastered_count"])
        self.assertIsNotNone(domain["mastery_ratio"])
        self.assertEqual(domain["mastery_rule"], "retrievability>=0.7")
        self.assertGreaterEqual(domain["mastery_ratio"], 0)
        self.assertLessEqual(domain["mastery_ratio"], 1)

    def test_unreviewed_concepts_are_not_reported_as_mastered(self):
        graph_id = repository.create_graph(title="未复习报告", graph_type="markdown")
        labels = [f"未复习概念{i}" for i in range(10)]
        node_ids = [repository.add_node(graph_id, label, note="尚未进行自评") for label in labels]
        with patch("app.services.concept_alignment._disambiguate_with_llm", return_value=None):
            align_graph_nodes(graph_id)
        concepts = {item["canonical_label"]: item for item in repository.list_concepts()}
        domain_id = repository.create_domain("尚未覆盖的领域")
        for node_id, label in zip(node_ids, labels):
            concept_id = concepts[label]["id"]
            repository.update_concept(concept_id, domain_id=domain_id)
            quiz_id = repository.add_quiz_question(graph_id, node_id, f"解释{label}", "尚未复习")
            repository.ensure_review(graph_id, node_id, quiz_id)
        repository.update_domain_count(domain_id, len(labels))

        report = self.client.get("/api/v1/weekly-report").json()["data"]
        self.assertEqual(report["mastery_top5"], [])
        domain = next(item for item in report["active_domains"] if item["id"] == domain_id)
        self.assertEqual(domain["concept_count"], len(labels))
        self.assertEqual(domain["mastery_known_count"], 0)
        self.assertIsNone(domain["mastered_count"])
        self.assertIsNone(domain["mastery_ratio"])

        galaxy = self.client.get("/api/v1/galaxy").json()["data"]
        self.assertTrue(all(item["mastery"]["mastery"] == "unseen" for item in galaxy["concepts"]))
        self.assertTrue(all(item["mastery"]["retrievability"] is None for item in galaxy["concepts"]))

        achievements = self.client.get("/api/v1/achievements").json()["data"]
        master_ten = next(item for item in achievements if item["id"] == "master_ten")
        self.assertFalse(master_ten["unlocked"])

    def test_anki_export(self):
        repository.create_concept("注意力机制", summary="通过查询、键和值计算上下文表示")
        response = self.client.get("/api/v1/export/anki.apkg")
        self.assertEqual(response.status_code, 200)
        self.assertGreater(len(response.content), 0)
        self.assertIn("apkg", response.headers.get("content-disposition", ""))

        saved_path = pathlib.Path(self.temp_dir.name) / "learning-context.apkg"
        saved_path.write_bytes(response.content)
        self.assertEqual(saved_path.read_bytes(), response.content)
        with zipfile.ZipFile(saved_path) as package:
            self.assertIsNone(package.testzip())
            self.assertIn("collection.anki2", package.namelist())
            collection = sqlite3.connect(":memory:")
            try:
                collection.deserialize(package.read("collection.anki2"))
                notes = collection.execute("SELECT flds FROM notes").fetchall()
                self.assertEqual(len(notes), 1)
                self.assertEqual(
                    notes[0][0],
                    "注意力机制\x1f通过查询、键和值计算上下文表示",
                )
            finally:
                collection.close()

    def test_ask_falls_back_without_deepseek(self):
        original = config.DEEPSEEK_API_KEY
        config.DEEPSEEK_API_KEY = ""
        try:
            graph_id = repository.create_graph(title="问答降级", graph_type="markdown")
            repository.add_node(graph_id, "监督学习", note="使用带标签数据训练")
            response = self.client.post(
                "/api/v1/ask",
                json={"question": "什么是监督学习？", "use_database": True, "thread_id": "api-thread"},
            )
        finally:
            config.DEEPSEEK_API_KEY = original
        self.assertEqual(response.status_code, 200)
        self.assertIn("已收录知识", response.json()["data"]["answer"])
        self.assertIn("## 直接回答", response.json()["data"]["answer"])
        self.assertIn("未完成跨资料综合", response.json()["data"]["answer"])
        self.assertIn("不能据此给出超出原文", response.json()["data"]["answer"])
        self.assertEqual(response.json()["data"]["thread_id"], "api-thread")
        self.assertEqual(response.json()["data"]["turn_count"], 1)
        cleared = self.client.delete("/api/v1/ask/thread/api-thread")
        self.assertTrue(cleared.json()["data"]["cleared"])

    def test_ask_prompt_requires_explanatory_answer_contract(self):
        from app.services.knowledge import _ASK_SYSTEM

        self.assertIn("## 直接回答", _ASK_SYSTEM)
        self.assertIn("## 理解路径", _ASK_SYSTEM)
        self.assertIn("## 边界与例子", _ASK_SYSTEM)
        self.assertIn("## 依据", _ASK_SYSTEM)
        self.assertIn("填空题", _ASK_SYSTEM)
        self.assertIn("不同章节不要重复同一事实", _ASK_SYSTEM)
        self.assertIn("300-600 个中文字", _ASK_SYSTEM)
        self.assertIn("只有用户要求深入展开时才更长", _ASK_SYSTEM)

    def test_ask_thread_carries_bounded_context_and_can_be_cleared(self):
        calls = []

        def fake_ask(question, context, conversation_context=""):
            calls.append((question, context, conversation_context))
            return f"回答：{question}"

        clear_ask_thread("thread-contract")
        with patch("app.services.knowledge.ask_llm", side_effect=fake_ask):
            first = answer_question(
                "什么是监督学习？",
                use_database=False,
                web_fallback=False,
                thread_id="thread-contract",
            )
            second = answer_question(
                "它需要什么条件？",
                use_database=False,
                web_fallback=False,
                thread_id="thread-contract",
            )
            isolated = answer_question(
                "换一个问题",
                use_database=False,
                web_fallback=False,
                thread_id="other-thread",
            )

        self.assertEqual(first["turn_count"], 1)
        self.assertEqual(second["turn_count"], 2)
        self.assertIn("什么是监督学习", calls[1][2])
        self.assertNotIn("什么是监督学习", calls[2][2])
        self.assertTrue(clear_ask_thread("thread-contract"))
        self.assertFalse(clear_ask_thread("thread-contract"))
        clear_ask_thread(isolated["thread_id"])

    def test_ask_retrieves_full_question_and_object_fragments(self):
        from app.services import knowledge

        queries = []

        def fake_context(query, source_version_ids=None, context_budget=8000):
            queries.append(query)
            return f"证据：{query}", [{"type": "node", "id": query, "title": query, "context_excerpt": f"证据：{query}"}]

        with patch.object(knowledge, "build_knowledge_context", side_effect=fake_context), \
                patch.object(knowledge, "ask_llm", return_value="结构化回答"):
            result = answer_question(
                "监督学习和过拟合有什么关系？",
                use_database=True,
                web_fallback=False,
            )

        self.assertGreaterEqual(len(queries), 3)
        self.assertEqual(queries[0], "监督学习和过拟合有什么关系？")
        self.assertIn("监督学习", queries)
        self.assertIn("过拟合", queries)
        self.assertEqual(result["retrieval_queries"], queries)
        self.assertEqual(len(result["sources"]), len(set(queries)))

    def test_ask_chunk_source_exposes_reproducible_locator(self):
        graph_id = repository.create_graph(title="泛化材料", graph_type="markdown")
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 2,
            "text": "泛化能力取决于模型在未见数据上的表现。",
            "char_start": 120,
            "char_end": 143,
        }])

        context, sources = build_knowledge_context("泛化能力")

        chunk_source = next(source for source in sources if source["type"] == "chunk")
        self.assertIn("泛化能力", context)
        self.assertEqual(chunk_source["locator"], {
            "kind": "content_chunk",
            "chunk_index": 2,
            "char_start": 120,
            "char_end": 143,
        })

    def test_ask_context_deduplicates_same_graph_text_and_prefers_exact_chunk(self):
        source = repository.get_or_create_source(
            canonical_key="test://ask-context-dedup",
            title="定位去重材料",
            source_type="text",
        )
        exact_text = "定位去重标记说明：测试材料中的原文只应进入回答上下文一次。"
        version = repository.create_version(
            source_id=source["id"],
            content_hash="ask-context-dedup-hash",
            parsed_content=exact_text,
            parse_status="ready",
        )
        graph_id = repository.create_graph(
            title="定位去重标记",
            graph_type="markdown",
            raw_content=exact_text,
            source_id=source["id"],
            source_version_id=version["id"],
        )
        repository.add_node(graph_id, "定位去重标记", note=exact_text)
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 0,
            "text": exact_text,
            "char_start": 0,
            "char_end": len(exact_text),
        }])
        repository.save_memory_snapshot(graph_id, exact_text)

        context, sources = build_knowledge_context(
            "定位去重标记",
            source_version_ids=[version["id"]],
        )

        graph_sources = [source for source in sources if source.get("graph_id") == graph_id]
        self.assertEqual(len(graph_sources), 1)
        self.assertEqual(graph_sources[0]["type"], "chunk")
        self.assertEqual(graph_sources[0]["source_id"], source["id"])
        self.assertEqual(graph_sources[0]["source_version_id"], version["id"])
        self.assertEqual(graph_sources[0]["locator"]["kind"], "source_version_chunk")
        self.assertEqual(graph_sources[0]["locator"]["char_start"], 0)
        self.assertEqual(graph_sources[0]["locator"]["char_end"], len(exact_text))
        self.assertEqual(context.count(exact_text), 1)

    def test_ask_scope_filters_graphs_nodes_memories_and_chunks_by_version(self):
        version_ids = []
        graph_ids = []
        for title, suffix in (("范围材料甲", "alpha"), ("范围材料乙", "bravo")):
            source = repository.get_or_create_source(
                canonical_key=f"test://ask-scope/{suffix}",
                title=title,
                source_type="text",
            )
            version = repository.create_version(
                source_id=source["id"],
                content_hash=f"scope-hash-{suffix}",
                parsed_content=f"共同关键词只属于材料{suffix}。",
                parse_status="ready",
            )
            graph_id = repository.create_graph(
                title=title,
                graph_type="markdown",
                raw_content=f"共同关键词只属于材料{suffix}。",
                source_id=source["id"],
                source_version_id=version["id"],
            )
            repository.add_node(graph_id, "范围节点", note=f"共同关键词只属于材料{suffix}。")
            text = f"共同关键词只属于材料{suffix}。"
            repository.save_content_chunks(graph_id, [{
                "chunk_index": 0,
                "text": text,
                "char_start": 0,
                "char_end": len(text),
            }])
            repository.save_memory_snapshot(graph_id, f"共同关键词只属于材料{suffix}。")
            version_ids.append(version["id"])
            graph_ids.append(graph_id)

        context, scoped_sources = build_knowledge_context(
            "共同关键词", source_version_ids=[version_ids[0]],
        )
        self.assertIn("材料alpha", context)
        self.assertNotIn("材料bravo", context)
        self.assertTrue(scoped_sources)
        self.assertEqual({source.get("graph_id") for source in scoped_sources if source.get("graph_id")}, {graph_ids[0]})
        combined_context, combined_sources = build_knowledge_context(
            "共同关键词", source_version_ids=version_ids,
        )
        self.assertIn("材料alpha", combined_context)
        self.assertIn("材料bravo", combined_context)
        self.assertEqual(
            {source.get("graph_id") for source in combined_sources if source.get("graph_id")},
            set(graph_ids),
        )
        self.assertEqual(build_knowledge_context("共同关键词", source_version_ids=[]), ("", []))

    def test_ask_api_validates_and_passes_fixed_source_versions(self):
        from app.web.routers import knowledge as knowledge_router

        source = repository.get_or_create_source(
            canonical_key="test://ask-api-scope",
            title="问答范围资料",
            source_type="text",
        )
        version = repository.create_version(
            source_id=source["id"],
            content_hash="ask-api-scope-hash",
            parsed_content="范围验证材料",
            parse_status="ready",
        )
        answer = {
            "answer": "范围内回答",
            "sources": [],
            "has_sources": False,
            "web_fallback_used": False,
            "thread_id": "ask-scope-thread",
            "turn_count": 1,
            "retrieval_queries": ["范围验证"],
            "source_version_ids": [version["id"]],
        }
        with patch.object(knowledge_router, "answer_question", return_value=answer) as ask:
            response = self.client.post(
                "/api/v1/ask",
                json={"question": "范围验证", "source_version_ids": [version["id"]]},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(ask.call_args.kwargs["source_version_ids"], [version["id"]])
        self.assertEqual(response.json()["data"]["source_version_ids"], [version["id"]])

        with patch.object(knowledge_router, "answer_question", return_value=answer) as async_ask, \
                patch.object(knowledge_router, "start_job", return_value="ask-job") as start_job:
            async_response = self.client.post(
                "/api/v1/ask/async",
                json={"question": "范围验证", "thread_id": "fixed-thread", "source_version_ids": [version["id"]]},
            )
            self.assertEqual(async_response.status_code, 200)
            runner = start_job.call_args.args[0]
            runner()
        self.assertEqual(async_ask.call_args.kwargs["source_version_ids"], [version["id"]])
        self.assertEqual(async_ask.call_args.kwargs["thread_id"], "fixed-thread")

        invalid = self.client.post(
            "/api/v1/ask",
            json={"question": "范围验证", "source_version_ids": ["missing-version"]},
        )
        self.assertEqual(invalid.status_code, 400)

    def test_ask_cancel_interrupts_async_model_and_does_not_store_turn(self):
        import asyncio

        import httpx
        from langchain_deepseek import ChatDeepSeek

        from app.services import knowledge
        from app.services.jobs import get_job

        request_id = f"ask-cancel-model-{uuid.uuid4().hex}"
        thread_id = f"ask-cancel-thread-{uuid.uuid4().hex}"
        model_started = threading.Event()
        model_cancelled = threading.Event()
        conversation_context = None

        async def hold_provider_request(_request):
            model_started.set()
            try:
                await asyncio.Event().wait()
            except asyncio.CancelledError:
                model_cancelled.set()
                raise

        http_client = httpx.AsyncClient(transport=httpx.MockTransport(hold_provider_request))
        model = ChatDeepSeek(
            model="deepseek-chat",
            api_key="synthetic-test-key",
            base_url="https://api.deepseek.com",
            timeout=30,
            http_async_client=http_client,
        )

        previous_api_key = config.DEEPSEEK_API_KEY
        config.DEEPSEEK_API_KEY = "synthetic-test-key"
        try:
            with patch.object(knowledge, "get_llm", return_value=model):
                started = self.client.post(
                    "/api/v1/ask/async",
                    json={
                        "question": "取消时不要写入会话记忆",
                        "use_database": False,
                        "web_search_enabled": False,
                        "request_id": request_id,
                        "thread_id": thread_id,
                    },
                )
                self.assertEqual(started.status_code, 200)
                job_id = started.json()["data"]["id"]
                self.assertTrue(model_started.wait(2), "async model invocation should begin")

                cancelled = self.client.post(f"/api/v1/ask/requests/{request_id}/cancel")
                self.assertEqual(cancelled.status_code, 200)
                self.assertEqual(cancelled.json()["data"]["job_id"], job_id)

                deadline = time.monotonic() + 3
                job = get_job(job_id)
                while job and job["status"] == "running" and time.monotonic() < deadline:
                    time.sleep(0.01)
                    job = get_job(job_id)
                conversation_context = knowledge._conversation_context(thread_id)
        finally:
            config.DEEPSEEK_API_KEY = previous_api_key
            clear_ask_thread(thread_id)
            asyncio.run(http_client.aclose())

        self.assertTrue(model_cancelled.wait(1), "cancel should propagate into the async model task")
        self.assertIsNotNone(job)
        self.assertEqual(job["status"], "cancelled")
        self.assertEqual(conversation_context, "")

    def test_ask_cancel_while_waiting_for_llm_slot_does_not_start_model(self):
        from app.services import knowledge
        from app.services.jobs import get_job
        from app.services import llm as llm_service

        request_id = f"ask-cancel-queue-{uuid.uuid4().hex}"
        thread_id = f"ask-cancel-queue-thread-{uuid.uuid4().hex}"
        model_started = threading.Event()

        class NeverStartedModel:
            async def ainvoke(self, _messages):
                model_started.set()
                return SimpleNamespace(content="不应生成")

        previous_api_key = config.DEEPSEEK_API_KEY
        config.DEEPSEEK_API_KEY = "synthetic-test-key"
        try:
            with patch.object(llm_service, "_llm_semaphore", threading.Semaphore(0)), \
                    patch.object(knowledge, "get_llm", return_value=NeverStartedModel()):
                started = self.client.post(
                    "/api/v1/ask/async",
                    json={
                        "question": "排队期间取消",
                        "use_database": False,
                        "web_search_enabled": False,
                        "request_id": request_id,
                        "thread_id": thread_id,
                    },
                )
                self.assertEqual(started.status_code, 200)
                job_id = started.json()["data"]["id"]
                time.sleep(0.15)

                cancelled = self.client.post(f"/api/v1/ask/requests/{request_id}/cancel")
                self.assertEqual(cancelled.status_code, 200)

                deadline = time.monotonic() + 2
                job = get_job(job_id)
                while job and job["status"] == "running" and time.monotonic() < deadline:
                    time.sleep(0.01)
                    job = get_job(job_id)
        finally:
            config.DEEPSEEK_API_KEY = previous_api_key
            clear_ask_thread(thread_id)

        self.assertIsNotNone(job)
        self.assertEqual(job["status"], "cancelled")
        self.assertFalse(model_started.is_set())

    def test_ask_request_key_cancel_tombstone_blocks_late_start(self):
        from app.web.routers import knowledge as knowledge_router

        request_id = f"cancel-before-{uuid.uuid4().hex}"
        cancelled = self.client.post(f"/api/v1/ask/requests/{request_id}/cancel")
        self.assertEqual(cancelled.status_code, 200)
        self.assertIsNone(cancelled.json()["data"]["job_id"])

        with patch.object(knowledge_router, "start_job") as start_job:
            response = self.client.post(
                "/api/v1/ask/async",
                json={"question": "不得启动", "request_id": request_id},
            )
        self.assertEqual(response.status_code, 409)
        self.assertIn("已取消", response.json()["error"])
        start_job.assert_not_called()

    def test_ask_request_key_is_idempotent_and_bound_to_payload(self):
        from app.web.routers import knowledge as knowledge_router

        request_id = f"idempotent-{uuid.uuid4().hex}"
        with patch.object(knowledge_router, "start_job", return_value="ask-idempotent-job") as start_job:
            first = self.client.post(
                "/api/v1/ask/async",
                json={"question": "相同问题", "request_id": request_id, "source_version_ids": []},
            )
            second = self.client.post(
                "/api/v1/ask/async",
                json={"question": "相同问题", "request_id": request_id, "source_version_ids": []},
            )
            collision = self.client.post(
                "/api/v1/ask/async",
                json={"question": "不同问题", "request_id": request_id, "source_version_ids": []},
            )
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(first.json()["data"]["id"], second.json()["data"]["id"])
        self.assertEqual(first.json()["data"]["request_id"], request_id)
        self.assertEqual(collision.status_code, 409)
        start_job.assert_called_once()

    def test_ask_request_key_concurrent_duplicate_waits_for_one_job(self):
        from app.web.routers import knowledge as knowledge_router
        from app.web.schemas import AskRequest

        request_id = f"concurrent-duplicate-{uuid.uuid4().hex}"
        entered_start = threading.Event()
        release_start = threading.Event()
        duplicate_waiting = threading.Event()
        results = []

        def delayed_start(*_args, **_kwargs):
            entered_start.set()
            if not release_start.wait(3):
                raise TimeoutError("test did not release delayed job start")
            return "ask-concurrent-duplicate-job"

        original_existing_job = knowledge_router._existing_ask_job

        def note_duplicate_wait(request_key, entry):
            duplicate_waiting.set()
            return original_existing_job(request_key, entry)

        def start_request():
            try:
                results.append(knowledge_router.ask_knowledge_async(
                    AskRequest(question="并发幂等", request_id=request_id)
                ))
            except Exception as error:
                results.append(error)

        with patch.object(knowledge_router, "start_job", side_effect=delayed_start) as start_job, \
                patch.object(knowledge_router, "_existing_ask_job", side_effect=note_duplicate_wait):
            first = threading.Thread(target=start_request)
            second = threading.Thread(target=start_request)
            first.start()
            self.assertTrue(entered_start.wait(2), "first request should reserve its key")
            second.start()
            self.assertTrue(duplicate_waiting.wait(2), "duplicate should wait on the reserved key")
            release_start.set()
            first.join(3)
            second.join(3)
            self.assertFalse(first.is_alive() or second.is_alive(), "both request handlers should finish")

        self.assertEqual(len(results), 2)
        self.assertTrue(all(isinstance(result, dict) for result in results), results)
        self.assertEqual([result["data"]["id"] for result in results], ["ask-concurrent-duplicate-job"] * 2)
        start_job.assert_called_once()

    def test_ask_request_key_cancel_after_publication_targets_job(self):
        from app.web.routers import knowledge as knowledge_router

        request_id = f"cancel-after-{uuid.uuid4().hex}"
        with patch.object(knowledge_router, "start_job", return_value="ask-published-job"), \
                patch.object(knowledge_router, "cancel_job", return_value={"status": "running"}) as cancel_job:
            started = self.client.post(
                "/api/v1/ask/async",
                json={"question": "已启动", "request_id": request_id},
            )
            cancelled = self.client.post(f"/api/v1/ask/requests/{request_id}/cancel")
        self.assertEqual(started.status_code, 200)
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.json()["data"]["job_id"], "ask-published-job")
        self.assertEqual(cancelled.json()["data"]["job_status"], "running")
        cancel_job.assert_called_once_with("ask-published-job")

    def test_ask_request_key_cancel_racing_job_publication_cancels_job(self):
        from app.web.routers import knowledge as knowledge_router
        from app.web.routers.common import ApiError
        from app.web.schemas import AskRequest

        request_id = f"cancel-race-{uuid.uuid4().hex}"
        entered_start = threading.Event()
        release_start = threading.Event()
        result = {}

        def delayed_start(*_args, **_kwargs):
            entered_start.set()
            if not release_start.wait(3):
                raise TimeoutError("test did not release delayed job start")
            return "ask-cancel-race-job"

        def start_request():
            try:
                result["response"] = knowledge_router.ask_knowledge_async(
                    AskRequest(question="竞态取消", request_id=request_id)
                )
            except ApiError as error:
                result["error"] = error

        with patch.object(knowledge_router, "start_job", side_effect=delayed_start), \
                patch.object(knowledge_router, "cancel_job") as cancel_job:
            thread = threading.Thread(target=start_request)
            thread.start()
            self.assertTrue(entered_start.wait(2), "ask route should reach job startup")
            cancelled = self.client.post(f"/api/v1/ask/requests/{request_id}/cancel")
            self.assertEqual(cancelled.status_code, 200)
            self.assertIsNone(cancelled.json()["data"]["job_id"])
            release_start.set()
            thread.join(3)
            self.assertFalse(thread.is_alive(), "ask startup should finish after release")

        self.assertEqual(result["error"].status, 409)
        cancel_job.assert_called_once_with("ask-cancel-race-job")

    def test_ask_node_source_uses_same_locator_contract(self):
        graph_id = repository.create_graph(title="节点来源", graph_type="markdown")
        node_id = repository.add_node(graph_id, "泛化能力", note="模型在未见数据上的表现")

        context, sources = build_knowledge_context("泛化能力")

        node_source = next(source for source in sources if source["type"] == "node")
        self.assertIn("泛化能力", context)
        self.assertEqual(node_source["locator"], {
            "kind": "graph_node",
            "graph_id": graph_id,
            "node_id": node_id,
        })

    def test_ask_graph_and_node_sources_keep_fixed_version_without_fake_offsets(self):
        source = repository.get_or_create_source(
            canonical_key="test://ask-graph-version-locator",
            title="脉络绑定材料",
            source_type="text",
        )
        version = repository.create_version(
            source_id=source["id"],
            content_hash="ask-graph-version-locator-hash",
            parsed_content="固定版本引用的原始资料正文。",
            parse_status="ready",
        )
        graph_id = repository.create_graph(
            title="固定版本引用脉络",
            graph_type="markdown",
            raw_content="固定版本引用 图谱摘要。",
            source_id=source["id"],
            source_version_id=version["id"],
        )
        node_id = repository.add_node(graph_id, "固定版本引用节点", note="固定版本引用 节点说明。")

        _context, sources = build_knowledge_context(
            "固定版本引用",
            source_version_ids=[version["id"]],
        )

        graph_source = next(source for source in sources if source["type"] == "graph")
        node_source = next(source for source in sources if source["type"] == "node")
        for citation in (graph_source, node_source):
            self.assertEqual(citation["source_id"], source["id"])
            self.assertEqual(citation["source_version_id"], version["id"])
            self.assertNotIn("chunk_id", citation["locator"])
            self.assertNotIn("char_start", citation["locator"])
            self.assertNotIn("char_end", citation["locator"])
        self.assertEqual(node_source["node_id"], node_id)

    def test_ask_retrieves_multiple_question_segments(self):
        from app.services import knowledge

        queries = []

        def fake_context(query, source_version_ids=None, context_budget=8000):
            queries.append(query)
            return f"证据：{query}", [{"type": "node", "id": query, "title": query, "context_excerpt": f"证据：{query}"}]

        with patch.object(knowledge, "build_knowledge_context", side_effect=fake_context), \
                patch.object(knowledge, "ask_llm", return_value="结构化回答"):
            result = answer_question(
                "监督学习是什么？它与过拟合有什么关系？",
                use_database=True,
                web_fallback=False,
            )

        self.assertEqual(queries[0], "监督学习是什么？它与过拟合有什么关系？")
        self.assertIn("监督学习", queries)
        self.assertIn("过拟合", queries)
        self.assertEqual(result["retrieval_queries"], queries)

    def test_ask_context_budget_keeps_citations_aligned_with_model_context(self):
        from app.services import knowledge

        retrieval_queries = ["完整问题", "对象甲", "对象乙"]
        context_calls = []
        model_contexts = []

        def fake_context(query, source_version_ids=None, context_budget=8000):
            context_calls.append((query, context_budget))
            marker = f"证据<{query}>"
            target_length = min(context_budget, 7800 if query == "完整问题" else context_budget)
            context = marker + ("内容" * max(0, (target_length - len(marker)) // 2))
            context = context[:context_budget]
            return context, [{
                "type": "node",
                "id": query,
                "title": query,
                "context_excerpt": context,
            }]

        def capture_answer(_question, context, **_kwargs):
            model_contexts.append(context)
            return "结构化回答"

        with patch.object(knowledge, "retrieval_queries", return_value=retrieval_queries), \
                patch.object(knowledge, "build_knowledge_context", side_effect=fake_context), \
                patch.object(knowledge, "ask_llm", side_effect=capture_answer):
            result = answer_question(
                "总问题",
                use_database=True,
                web_fallback=False,
                thread_id="context-budget-regression",
            )

        self.assertEqual([call[0] for call in context_calls], retrieval_queries)
        self.assertLessEqual(sum(len(context) for context in model_contexts), 8010)
        self.assertEqual([source["id"] for source in result["sources"]], retrieval_queries)
        self.assertTrue(all(
            source["context_excerpt"] in model_contexts[0]
            for source in result["sources"]
        ))
        self.assertIn("对象甲", model_contexts[0])
        self.assertIn("对象乙", model_contexts[0])
        clear_ask_thread("context-budget-regression")

    def test_ask_deduplicates_retrieval_evidence_without_dropping_distinct_sources(self):
        from app.services import knowledge

        evidence_a = "[原文分块] 证据甲"
        evidence_b = "[原文分块] 证据乙"
        retrieval_queries = ["完整问题", "子问题一", "子问题二"]
        model_contexts = []

        def fake_context(query, source_version_ids=None, context_budget=8000):
            source_a = {
                "type": "chunk",
                "id": "chunk-a",
                "context_excerpt": evidence_a,
            }
            source_b = {
                "type": "chunk",
                "id": "chunk-b",
                "context_excerpt": evidence_b,
            }
            if query == "完整问题":
                selected = [source_a]
            elif query == "子问题一":
                selected = [source_a, source_b]
            else:
                selected = [source_b]
            return "\n\n".join(source["context_excerpt"] for source in selected), selected

        def capture_answer(_question, context, **_kwargs):
            model_contexts.append(context)
            return "结构化回答"

        with patch.object(knowledge, "retrieval_queries", return_value=retrieval_queries), \
                patch.object(knowledge, "build_knowledge_context", side_effect=fake_context), \
                patch.object(knowledge, "ask_llm", side_effect=capture_answer):
            result = answer_question(
                "总问题",
                use_database=True,
                web_fallback=False,
                thread_id="deduplicate-context-regression",
            )

        self.assertEqual(model_contexts[0].count(evidence_a), 1)
        self.assertEqual(model_contexts[0].count(evidence_b), 1)
        self.assertEqual([source["id"] for source in result["sources"]], ["chunk-a", "chunk-b"])
        self.assertTrue(all(
            source["context_excerpt"] in model_contexts[0]
            for source in result["sources"]
        ))
        clear_ask_thread("deduplicate-context-regression")

    def test_build_knowledge_context_truncates_excerpt_to_available_budget(self):
        from app.services import knowledge

        with patch.object(knowledge.repository, "search_graphs", return_value=[{
            "id": "graph-budget",
            "title": "预算测试",
            "raw_content": "证据" * 100,
        }]), patch.object(knowledge.repository, "search_nodes", return_value=[]), \
                patch.object(knowledge.repository, "search_memories", return_value=[]), \
                patch.object(knowledge.repository, "search_content_chunks", return_value=[]):
            context, sources = build_knowledge_context("预算测试", context_budget=24)

        self.assertEqual(len(context), 24)
        self.assertEqual(len(sources), 1)
        self.assertEqual(sources[0]["context_excerpt"], context)
        self.assertEqual(sources[0]["snippet"], context[:240])

    def test_ask_drops_web_citations_cut_from_final_model_context(self):
        from app.services import knowledge

        first_part = "[联网 · 来源甲](https://example.com/a)\n" + "甲" * 12000
        second_part = "[联网 · 来源乙](https://example.com/b)\n" + "乙" * 4000
        web_result = (
            [first_part, second_part],
            [
                {
                    "type": "web",
                    "title": "来源甲",
                    "url": "https://example.com/a",
                    "context_excerpt": first_part,
                },
                {
                    "type": "web",
                    "title": "来源乙",
                    "url": "https://example.com/b",
                    "context_excerpt": second_part,
                },
            ],
        )
        model_contexts = []

        def capture_answer(_question, context, **_kwargs):
            model_contexts.append(context)
            return "联网回答"

        with patch.object(config, "TAVILY_API_KEY", "test-key"), \
                patch.object(knowledge, "_web_retrieval", return_value=web_result), \
                patch.object(knowledge, "ask_llm", side_effect=capture_answer):
            result = answer_question(
                "需要联网补充的问题",
                use_database=False,
                web_fallback=True,
                thread_id="web-context-budget-regression",
            )

        self.assertEqual(len(model_contexts), 1)
        self.assertEqual(len(model_contexts[0]), 14000)
        self.assertIn(first_part, model_contexts[0])
        self.assertNotIn(second_part, model_contexts[0])
        self.assertEqual([source["url"] for source in result["sources"]], ["https://example.com/a"])
        self.assertTrue(result["web_fallback_used"])
        clear_ask_thread("web-context-budget-regression")

    def test_ask_web_search_is_explicitly_enabled(self):
        web_part = "[联网 · 文档](https://example.com/docs)\n官方说明"
        web_result = ([web_part], [{
            "type": "web",
            "title": "文档",
            "url": "https://example.com/docs",
            "snippet": "官方说明",
            "context_excerpt": web_part,
        }])
        with patch.object(config, "TAVILY_API_KEY", "test-key"), \
                patch("app.services.knowledge._web_retrieval", return_value=web_result) as web_retrieval, \
                patch("app.services.knowledge.ask_llm", return_value="联网回答"):
            enabled = self.client.post(
                "/api/v1/ask",
                json={"question": "最新文档怎么说明？", "use_database": False, "web_search_enabled": True},
            )
            disabled = self.client.post(
                "/api/v1/ask",
                json={"question": "最新文档怎么说明？", "use_database": False, "web_search_enabled": False},
            )

        self.assertEqual(enabled.status_code, 200)
        self.assertTrue(enabled.json()["data"]["web_fallback_used"])
        self.assertEqual(enabled.json()["data"]["sources"][0]["url"], "https://example.com/docs")
        self.assertEqual(disabled.status_code, 200)
        self.assertFalse(disabled.json()["data"]["web_fallback_used"])
        self.assertEqual(web_retrieval.call_count, 1)

    def test_web_retrieval_only_returns_sources_with_delivered_evidence(self):
        from app.services import knowledge

        search_results = [
            {"title": "摘要来源", "url": "https://example.com/a", "content": "摘要证据甲"},
            {"title": "正文来源", "url": "https://example.com/b", "content": ""},
            {"title": "无正文来源", "url": "https://example.com/c", "content": ""},
        ]

        def fetch(url):
            if url.endswith("/a"):
                return {"title": "摘要来源", "content": "抓取正文甲"}
            if url.endswith("/b"):
                return {"title": "正文来源", "content": "抓取正文乙"}
            return {"title": "无正文来源", "error": "unavailable"}

        with patch("app.tools.web_search.search_web", return_value=search_results), \
                patch("app.tools.web_fetcher.fetch_url", side_effect=fetch):
            parts, sources = knowledge._web_retrieval("测试检索", fetch_top=2)

        delivered_context = "\n".join(parts)
        self.assertEqual({source["url"] for source in sources}, {
            "https://example.com/a",
            "https://example.com/b",
        })
        self.assertTrue(all(
            source["context_excerpt"] in delivered_context
            for source in sources
        ))
        self.assertTrue(any("抓取正文乙" in part for part in parts))


if __name__ == "__main__":
    unittest.main()
