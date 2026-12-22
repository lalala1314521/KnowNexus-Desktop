"""后端搜索摘要清洗与高亮坐标回归测试（纯函数 + 临时 SQLite 库单测，不触碰用户 data/）。"""

import tempfile
import unittest
from pathlib import Path
from unittest import mock

from app.config import config
from app.memory.database import init_db, reset_init_cache
from app.memory.repos import workspace_repo
from app.services import search as search_service
from app.services.search import (
    _clean_snippet_text,
    _deduplicate_adjacent_sentences,
    _normalize_text,
    _preview,
    _snippet_windows,
)
from app.services.source_storage import persist_source


class SearchSnippetCleaningTestCase(unittest.TestCase):
    def test_strips_truncated_percent_encoded_url_prefix_and_preserves_exact_ranges(self):
        # 模拟窗口恰好从超长中文 URL 锚点编码中间切入
        doc = (
            "前面填充内容 https://xiaolincoding.com/interview/spring.html#"
            "%E4%BB%8B%E7%BB%8D%E4%B8%80%E4%B8%8B) "
            "Spring AOP 核心原理通过动态代理实现横切关注点解耦。 ###"
        )
        snippets = _snippet_windows(doc, _normalize_text("Spring AOP"), max_count=2)
        self.assertEqual(len(snippets), 1)
        snippet = snippets[0]
        text = snippet["text"]
        self.assertNotIn("%E7%BB", text)
        self.assertNotIn("BB%8B", text)
        self.assertNotIn("https://", text)
        self.assertNotIn("###", text)
        self.assertTrue(text.startswith("Spring AOP"))
        # 高亮坐标必须精确匹配清洗后的文本
        self.assertGreaterEqual(len(snippet["ranges"]), 1)
        for start, end in snippet["ranges"]:
            self.assertEqual(text[start:end].lower(), "spring aop")

    def test_strips_truncated_cdn_asset_tail_and_markdown_links(self):
        raw = (
            "cdn.xiaolincoding.com//pic/spring-arch.png) "
            "### 依赖注入 [!NOTE] 参考 [官方文档](https://spring.io/docs) "
            "与调用 get\\_tuple 方法说明 ###"
        )
        cleaned = _clean_snippet_text(raw)
        self.assertNotIn("cdn.xiaolincoding.com", cleaned)
        self.assertNotIn(".png)", cleaned)
        self.assertNotIn("###", cleaned)
        self.assertNotIn("[!NOTE]", cleaned)
        self.assertNotIn("https://", cleaned)
        self.assertIn("依赖注入", cleaned)
        self.assertIn("官方文档", cleaned)
        self.assertIn("get_tuple", cleaned)

        snippets = _snippet_windows(raw, _normalize_text("get_tuple"), max_count=1)
        self.assertEqual(len(snippets), 1)
        hit = snippets[0]
        self.assertNotIn("get\\_tuple", hit["text"])
        self.assertNotIn("###", hit["text"])
        highlighted = [hit["text"][s:e] for s, e in hit["ranges"]]
        self.assertIn("get_tuple", highlighted)

    def test_deduplicates_adjacent_repeated_sentences_and_headings(self):
        repeated_sentence = (
            "### 依赖注入了解吗？ [#](https://example.com/%E4%BE%9D%E8%B5%96)\n"
            "依赖注入了解吗？ 在 Spring 中通过构造器或字段注入依赖对象。"
            "在 Spring 中通过构造器或字段注入依赖对象。"
        )
        cleaned = _clean_snippet_text(repeated_sentence)
        self.assertEqual(cleaned.count("依赖注入了解吗？"), 1)
        self.assertEqual(cleaned.count("在 Spring 中通过构造器或字段注入依赖对象。"), 1)
        self.assertNotIn("###", cleaned)
        self.assertNotIn("example.com", cleaned)

        snippets = _snippet_windows(repeated_sentence, _normalize_text("Spring"), max_count=2)
        self.assertGreaterEqual(len(snippets), 1)
        for snip in snippets:
            self.assertEqual(snip["text"].count("依赖注入了解吗？"), 1)
            for s, e in snip["ranges"]:
                self.assertEqual(snip["text"][s:e].lower(), "spring")

        repeated_phrase = "Spring AOP 核心原理 Spring AOP 核心原理 详细介绍"
        self.assertEqual(
            _deduplicate_adjacent_sentences(repeated_phrase),
            "Spring AOP 核心原理 详细介绍",
        )

    def test_preserves_clean_plain_text_percent_values_and_csharp(self):
        plain = "第三段落讨论人工智能在知识管理中的边界。知识管理的核心方法依赖证据、版本与可复核片段。"
        self.assertEqual(_clean_snippet_text(plain), plain)

        tech = "C# 与 F# 性能提升 100% 达成 a_b 指标。"
        self.assertEqual(_clean_snippet_text(tech), tech)

    def test_preview_cleans_markdown_noise(self):
        head = "# Spring 面试题 ![](https://cdn.example.com/a.png)\n[!WARNING] get\\_tuple 详解 ###"
        preview = _preview(head, 110)
        self.assertNotIn("![](", preview)
        self.assertNotIn("[!WARNING]", preview)
        self.assertNotIn("###", preview)
        self.assertIn("Spring 面试题", preview)
        self.assertIn("get_tuple", preview)


class SearchPaginationAndSnippetIntegrationTestCase(unittest.TestCase):
    """隔离临时 SQLite 库端到端验证分页切片与纯文本/Markdown 摘要契约。"""

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="kn-search-snippet-test-")
        self.db_path = str(Path(self.temp_dir.name) / "search_snippets.db")
        self._original_database_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        self._vector_patch = mock.patch(
            "app.services.source_index.ensure_source_vector_index",
            return_value={"semantic_status": "unavailable"},
        )
        self._vector_patch.start()
        reset_init_cache(self.db_path)
        init_db()

    def tearDown(self):
        self._vector_patch.stop()
        reset_init_cache(self.db_path)
        config.DATABASE_PATH = self._original_database_path
        self.temp_dir.cleanup()

    def test_end_to_end_pagination_covers_all_29_hits_without_duplicates(self):
        created_ids = set()
        for idx in range(29):
            note = workspace_repo.create_standalone_note(
                f"第 {idx} 篇包含全量分页回归词用于验证 29 条命中分页加载。",
                title=f"分页随记 {idx:02d}",
            )
            created_ids.add(note["id"])

        page1 = search_service.search("全量分页回归词", types=("note",), limit=20, offset=0)
        page2 = search_service.search("全量分页回归词", types=("note",), limit=20, offset=20)
        page3 = search_service.search("全量分页回归词", types=("note",), limit=20, offset=40)

        p1_items = page1["groups"][0]["items"]
        p2_items = page2["groups"][0]["items"]
        p3_items = page3["groups"][0]["items"]

        self.assertEqual(page1["total"], 29)
        self.assertEqual(len(p1_items), 20)
        self.assertEqual(len(p2_items), 9)
        self.assertEqual(len(p3_items), 0)

        all_ids = [item["id"] for item in p1_items + p2_items]
        self.assertEqual(len(all_ids), 29)
        self.assertEqual(set(all_ids), created_ids)

    def test_plain_source_keeps_exact_slice_offsets_while_markdown_source_is_cleaned(self):
        plain_body = "第三段落讨论人工智能在知识管理中的边界。知识管理的核心方法依赖证据、版本与可复核片段。"
        persist_source(
            source_type="text",
            source_name="plain.txt",
            title="纯文本资料",
            content=plain_body,
            parse_status="ready",
            parse_error="",
        )
        plain_res = search_service.search("知识管理的核心方法", types=("source",))
        plain_snip = plain_res["groups"][0]["items"][0]["snippets"][0]
        self.assertEqual(
            plain_body[plain_snip["start"]:plain_snip["end"]],
            plain_snip["text"],
        )

        noisy_body = (
            "前面文字 https://xiaolincoding.com/interview/spring.html#"
            "%E4%BB%8B%E7%BB%8D%E4%B8%80%E4%B8%8B) "
            "依赖注入核心机制说明 [!NOTE] 调用 get\\_tuple 解析。依赖注入核心机制说明 ###"
        )
        persist_source(
            source_type="md",
            source_name="spring.md",
            title="Spring 资料",
            content=noisy_body,
            parse_status="ready",
            parse_error="",
        )
        noisy_res = search_service.search("依赖注入核心机制", types=("source",))
        noisy_snip = noisy_res["groups"][0]["items"][0]["snippets"][0]
        self.assertNotIn("BB%8B", noisy_snip["text"])
        self.assertNotIn("###", noisy_snip["text"])
        self.assertNotIn("[!NOTE]", noisy_snip["text"])
        self.assertIn("get_tuple", noisy_snip["text"])
        for start, end in noisy_snip["ranges"]:
            self.assertEqual(noisy_snip["text"][start:end], "依赖注入核心机制")


if __name__ == "__main__":
    unittest.main()
