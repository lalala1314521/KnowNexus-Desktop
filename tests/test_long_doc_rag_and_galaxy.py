"""Regression tests for long-document citation relevance, legacy deduplication, and galaxy graph provenance."""

from __future__ import annotations

import os
import tempfile
import unittest
from unittest.mock import patch

from app.config import config
from app.memory import repository
from app.memory.database import get_connection, init_db
from app.services import galaxy_snapshot, knowledge, source_index, source_storage


class LongDocRagAndGalaxyTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        self._old_db = config.DATABASE_PATH
        config.DATABASE_PATH = os.path.join(self._tmpdir.name, "test_long_doc.db")
        init_db()

    def tearDown(self) -> None:
        config.DATABASE_PATH = self._old_db
        self._tmpdir.cleanup()

    def _create_long_indexed_source(self) -> tuple[str, str]:
        sections = [
            "# Spring 核心架构总览\n\nSpring 框架的核心是 IoC 容器与 AOP 面向切面编程，帮助企业级应用实现控制反转与解耦。\n\n" + ("背景架构说明与设计原则。" * 35),
            "## Bean 生命周期与三级缓存\n\nSpring 使用三级缓存解决单例 Bean 的循环依赖问题并配合 AOP 动态代理，设置 `spring.main.allow-circular-references=true` 只是允许容器尝试解决。\n\n" + ("三级缓存细节展开。" * 35),
            "## AOP 动态代理机制\n\nJDK 动态代理面向接口，CGLIB 基于子类字节码增强。声明式事务 `@Transactional` 通过 AOP 切面织入。\n\n" + ("切面代理调用链分析。" * 35),
            "## Spring MVC 请求调度流程\n\nDispatcherServlet 统一接收 HTTP 请求，经 HandlerMapping、HandlerAdapter 与 Filter 过滤器完成处理。\n\n" + ("拦截器与过滤器对比。" * 35),
            "## MyBatis 与参数绑定\n\n`#{}` 采用 PreparedStatement 预编译防止 SQL 注入，`${}` 属于文本替换存在注入风险。\n\n" + ("参数绑定案例说明。" * 35),
            "## Spring Boot 自动装配与启动时间轴\n\n`SpringApplication.run()` 依次准备环境、创建上下文、自动装配 starter 并启动内嵌 Web 容器。\n\n" + ("自动配置条件注解总结。" * 35),
        ]
        content = "\n\n".join(sections)
        result = source_storage.persist_source(
            title="Spring 深度面试专题",
            source_type="url",
            source_name="https://example.test/spring",
            raw=content.encode("utf-8"),
            content=content,
            original_filename="spring.md",
        )
        source_id = result["source"]["id"]
        version_id = result["version"]["id"]
        with patch("app.services.source_index.embed_texts_detailed", return_value={"semantic_available": False, "vectors": [], "space": None}):
            source_index.ensure_source_index(version_id)
        return source_id, version_id

    def test_sample_overview_chunks_distributes_across_long_document(self) -> None:
        _sid, vid = self._create_long_indexed_source()
        sampled = source_index.sample_overview_chunks([vid], limit=5)
        self.assertGreaterEqual(len(sampled), 4)
        self.assertEqual(sampled[0]["chunk_index"], 0)
        self.assertEqual(sampled[0]["locator_status"], "exact")
        self.assertIsNotNone(sampled[0]["char_start"])
        self.assertIsNotNone(sampled[0]["char_end"])
        # Ensure sampled chunks span from opening to later parts of the document.
        indices = [item["chunk_index"] for item in sampled]
        self.assertEqual(indices, sorted(indices))
        self.assertGreater(indices[-1], indices[0])

    def test_overview_query_skips_unverified_legacy_chunks_for_indexed_version(self) -> None:
        sid, vid = self._create_long_indexed_source()
        # Inject an unverified legacy graph + mid-word content_chunk linked to the same version.
        graph_id = repository.create_graph(
            title="Spring 深度面试专题",
            source_name="https://example.test/spring",
            source_id=sid,
            source_version_id=vid,
        )
        conn = get_connection()
        try:
            conn.execute(
                """INSERT INTO content_chunks (id, graph_id, chunk_index, text, char_start, char_end, created_at)
                   VALUES (?, ?, ?, ?, NULL, NULL, datetime('now'))""",
                (
                    "legacy_unverified_1",
                    graph_id,
                    1,
                    "otype 的循环依赖方法提炼核心论点，这是旧的未核验切碎片段。",
                ),
            )
            conn.commit()
        finally:
            conn.close()

        with patch("app.services.source_index.embed_texts_detailed", return_value={"semantic_available": False, "vectors": [], "space": None}):
            _ctx, sources, _diag = knowledge.build_knowledge_context_detailed(
                "提炼核心论点、方法与关键结论",
                source_version_ids=[vid],
            )

        self.assertGreater(len(sources), 0)
        unverified_legacy = [
            s for s in sources
            if s.get("type") == "chunk" and (s.get("locator") or {}).get("locator_status") != "exact"
        ]
        self.assertEqual(unverified_legacy, [])
        exact_indices = [
            (s.get("locator") or {}).get("chunk_index")
            for s in sources
            if s.get("type") == "source_index_chunk"
        ]
        self.assertIn(0, exact_indices)

    def test_prioritize_cited_sources_promotes_mentioned_chunks_without_breaking_bracket_citations(self) -> None:
        sources = [
            {"id": "s1", "locator": {"chunk_index": 0}},
            {"id": "s2", "locator": {"chunk_index": 43}},
            {"id": "s3", "locator": {"chunk_index": 160}},
        ]
        reordered = knowledge._prioritize_cited_sources(
            "三级缓存解决循环依赖（片段#44），并且 #{} 防止注入（片段#161）。",
            sources,
        )
        self.assertEqual([s["id"] for s in reordered], ["s2", "s3", "s1"])

        # Must preserve order when positional [1]/[2] citations are present in the answer.
        unchanged = knowledge._prioritize_cited_sources(
            "三级缓存解决循环依赖 [2]，并参考片段#161。",
            sources,
        )
        self.assertEqual([s["id"] for s in unchanged], ["s1", "s2", "s3"])

    def test_legacy_galaxy_attaches_source_graph_provenance_to_concepts(self) -> None:
        graph_id = repository.create_graph(
            title="Spring面试题",
            source_name="spring",
        )
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO concepts (id, canonical_label, summary, created_at, updated_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))",
                ("c_ioc", "IoC 容器", "控制反转容器"),
            )
            conn.execute(
                """INSERT INTO graph_nodes (id, graph_id, label, note, concept_id, created_at)
                   VALUES (?, ?, ?, ?, ?, datetime('now'))""",
                ("n_ioc", graph_id, "IoC 容器", "负责 Bean 创建与依赖注入", "c_ioc"),
            )
            conn.commit()
        finally:
            conn.close()

        payload = galaxy_snapshot.legacy_galaxy(config.DATABASE_PATH)
        by_id = {c["id"]: c for c in payload["concepts"]}
        self.assertIn("c_ioc", by_id)
        self.assertEqual(by_id["c_ioc"]["source_graph_id"], graph_id)
        self.assertEqual(by_id["c_ioc"]["source_graph_title"], "Spring面试题")


if __name__ == "__main__":
    unittest.main()
