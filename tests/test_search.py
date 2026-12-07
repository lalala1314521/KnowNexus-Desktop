"""统一检索服务 /api/v1/search 的隔离回归测试。

全部夹具使用临时目录内的 SQLite 数据库与临时资料对象目录，不触达用户
``data/`` 或 AppData；主应用尚未聚合本路由，因此测试自行组装 FastAPI 应用并
复用与正式服务一致的 ``ApiError`` 错误包处理器。
"""

import tempfile
import unittest
from pathlib import Path
from unittest import mock

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.memory.repos import annotation_repo, source_index_repo, workspace_repo
from app.services.source_storage import persist_source
from app.web.routers.common import ApiError
from app.web.routers.search import router as search_router


def _build_search_app() -> FastAPI:
    """按正式服务的错误包约定组装仅包含检索路由的测试应用。"""
    app = FastAPI()

    @app.exception_handler(ApiError)
    async def _api_error_handler(request, exc):  # noqa: ANN001 - FastAPI 签名
        return JSONResponse(
            status_code=exc.status,
            content={"ok": False, "data": None, "error": exc.message},
        )

    app.include_router(search_router, prefix="/api/v1")
    return app


class SearchApiTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="lca-search-test-")
        self.db_path = str(Path(self.temp_dir.name) / "search.db")
        self._original_database_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        # 语义向量模型与本任务无关，跳过以免测试触发本地模型加载。
        self._vector_patch = mock.patch(
            "app.services.source_index.ensure_source_vector_index",
            return_value={"semantic_status": "unavailable"},
        )
        self._vector_patch.start()
        init_db()
        self.client = TestClient(_build_search_app())

    def tearDown(self):
        self._vector_patch.stop()
        config.DATABASE_PATH = self._original_database_path
        self.temp_dir.cleanup()

    # -- 辅助方法 ---------------------------------------------------------

    def _persist_source(
        self, name: str, content: str, *, parse_status: str = "ready"
    ) -> dict:
        return persist_source(
            source_type="text",
            source_name=name,
            title=name,
            content=content,
            parse_status=parse_status,
            parse_error="fixture parser failure" if parse_status != "ready" else "",
        )

    def _get(self, **params):
        return self.client.get("/api/v1/search", params=params)

    def _search(self, **params) -> dict:
        response = self._get(**params)
        self.assertEqual(
            response.status_code, 200, f"unexpected {response.status_code}: {response.text}"
        )
        body = response.json()
        self.assertTrue(body["ok"])
        self.assertIsNone(body["error"])
        return body["data"]

    def _items(self, payload: dict, type_name: str) -> list[dict]:
        groups = {group["type"]: group for group in payload["groups"]}
        self.assertIn(type_name, groups)
        return groups[type_name]["items"]

    # -- 资料正文：中文、英文、混合、全角 ---------------------------------

    def test_chinese_two_four_character_and_sentence_queries(self):
        content = (
            "第三段落讨论人工智能在知识管理中的边界。"
            "知识管理的核心方法依赖证据、版本与可复核片段。"
        )
        stored = self._persist_source("中文检索资料", content)

        for query, expected in (
            ("智能", "智能"),
            ("人工智能", "人工智能"),
            ("知识管理的核心方法", "知识管理的核心方法"),
        ):
            with self.subTest(query=query):
                data = self._search(q=query)
                self.assertFalse(data["degraded"])
                items = self._items(data, "source")
                self.assertEqual(len(items), 1)
                item = items[0]
                self.assertEqual(item["id"], stored["source"]["id"])
                self.assertGreaterEqual(len(item["snippets"]), 1)
                self.assertLessEqual(len(item["snippets"]), 2)
                snippet = item["snippets"][0]
                self.assertIn("source_id", snippet)
                self.assertIn("version_id", snippet)
                self.assertIn("chunk_id", snippet)
                self.assertEqual(snippet["version_id"], stored["version"]["id"])
                # 片段 absolute 偏移必须与当前正文一致。
                self.assertEqual(
                    content[snippet["start"]:snippet["end"]], snippet["text"]
                )
                highlighted = [
                    snippet["text"][start:end] for start, end in snippet["ranges"]
                ]
                self.assertIn(expected, highlighted)
                # 归一化查询应被原样去空白并回显。
                self.assertEqual(data["query"], query)

        trimmed = self._search(q="  智能  ")
        self.assertEqual(trimmed["query"], "智能")
        self.assertEqual(len(self._items(trimmed, "source")), 1)

    def test_english_case_and_mixed_language_queries(self):
        content = (
            "The report uses Python Data Analysis for statistics. "
            "本资料使用 Python 数据分析 完成统计。"
        )
        self._persist_source("英文混合资料", content)

        for query in ("python", "PYTHON", "Python"):
            with self.subTest(query=query):
                data = self._search(q=query)
                self.assertFalse(data["degraded"])
                items = self._items(data, "source")
                self.assertEqual(len(items), 1)
                snippet = items[0]["snippets"][0]
                hits = [snippet["text"][start:end].lower() for start, end in snippet["ranges"]]
                self.assertIn("python", hits)

        for query in ("Data Analysis", "Python 数据分析", "数据分析"):
            with self.subTest(query=query):
                data = self._search(q=query)
                items = self._items(data, "source")
                self.assertEqual(len(items), 1)
                snippet = items[0]["snippets"][0]
                highlighted = [
                    snippet["text"][start:end] for start, end in snippet["ranges"]
                ]
                self.assertIn(query, highlighted)
                self.assertEqual(
                    content[snippet["start"]:snippet["end"]], snippet["text"]
                )

    def test_full_width_and_punctuation_queries(self):
        content = "全角ＡＢＣ与标点，测试：键值对。"
        stored = self._persist_source("全角资料", content)

        data = self._search(q="ＡＢＣ")
        items = self._items(data, "source")
        self.assertEqual(len(items), 1)
        snippet = items[0]["snippets"][0]
        self.assertIn(
            "ＡＢＣ", [snippet["text"][start:end] for start, end in snippet["ranges"]]
        )

        data = self._search(q="标点，测试")
        items = self._items(data, "source")
        self.assertEqual(len(items), 1)
        snippet = items[0]["snippets"][0]
        matching = [snippet["text"][start:end] for start, end in snippet["ranges"]]
        self.assertIn("标点，测试", matching)
        self.assertEqual(content[snippet["start"]:snippet["end"]], snippet["text"])
        self.assertEqual(
            stored["source"]["id"], items[0]["id"]
        )

    def test_source_snippet_count_is_capped_per_source(self):
        body = ("关键定位词。" + "填" * 100) * 3
        stored = self._persist_source("多片段资料", body)
        data = self._search(q="关键定位词")
        items = self._items(data, "source")
        self.assertEqual(len(items), 1)
        snippets = items[0]["snippets"]
        self.assertEqual(len(snippets), 2)
        for snippet in snippets:
            self.assertLessEqual(len(snippet["ranges"]), 8)
            self.assertEqual(body[snippet["start"]:snippet["end"]], snippet["text"])
        self.assertGreaterEqual(body.count("关键定位词"), 3)
        # 同一片段窗口不应重复返回。
        self.assertNotEqual(snippets[0]["text"], snippets[1]["text"])
        self.assertEqual(items[0]["id"], stored["source"]["id"])

    # -- 分页与类型过滤 ----------------------------------------------------

    def test_pagination_for_notes_is_stable_and_complete(self):
        note_ids = []
        for index in range(5):
            note = workspace_repo.create_standalone_note(
                f"分页正文{index}包含稳定分页检索词",
                title=f"分页随记{index}",
            )
            note_ids.append(note["id"])

        full = self._search(q="分页检索词", types="note", limit="50")
        full_ids = [item["id"] for item in self._items(full, "note")]
        self.assertEqual(len(full_ids), 5)
        self.assertEqual(full["total"], 5)
        self.assertEqual(full["counts"]["note"], 5)

        collected = []
        for offset, expected_size in (("0", 2), ("2", 2), ("4", 1)):
            page = self._search(
                q="分页检索词", types="note", limit="2", offset=offset
            )
            page_ids = [item["id"] for item in self._items(page, "note")]
            self.assertEqual(len(page_ids), expected_size)
            collected.extend(page_ids)
        self.assertEqual(len(collected), len(set(collected)))
        self.assertEqual(collected, full_ids)

        empty_page = self._search(
            q="分页检索词", types="note", limit="2", offset="6"
        )
        self.assertEqual(self._items(empty_page, "note"), [])
        self.assertEqual(empty_page["total"], 5)
        self.assertEqual(set(note_ids), set(full_ids))

    def test_pagination_for_source_items_is_stable(self):
        source_ids = []
        for index in range(4):
            stored = self._persist_source(f"分页资料{index}", "版本分页检索词只出现一次。")
            source_ids.append(stored["source"]["id"])

        full = self._search(q="版本分页检索词", types="source", limit="50")
        full_ids = [item["id"] for item in self._items(full, "source")]
        self.assertEqual(len(full_ids), 4)

        collected = []
        for offset in ("0", "1", "2", "3"):
            page = self._search(
                q="版本分页检索词", types="source", limit="1", offset=offset
            )
            collected.extend(item["id"] for item in self._items(page, "source"))
        self.assertEqual(collected, full_ids)
        self.assertEqual(set(source_ids), set(full_ids))

    def test_types_filter_and_cross_type_groups(self):
        source = self._persist_source("划线来源资料", "划线原文包含检索词用于批注锚点。")
        created_annotation = annotation_repo.create_source_annotation(
            source["source"]["id"],
            source["version"]["id"],
            "划线检索摘录",
            note="批注检索说明",
        )
        note_title = workspace_repo.create_standalone_note(
            "普通内容", title="检索随记标题"
        )
        note_content = workspace_repo.create_standalone_note(
            "正文包含检索随记关键词", title="普通随记标题"
        )
        workspace_repo.create_space("检索空间名")
        graph_id = repository.create_graph(title="检索白板标题")
        unrelated_graph = repository.create_graph(
            title="普通白板", description="检索描述不应命中"
        )
        workspace_repo.create_space("普通空间")
        unrelated_space = workspace_repo.list_spaces()
        unrelated_space_id = next(
            item["id"] for item in unrelated_space if item["name"] == "普通空间"
        )

        data = self._search(q="检索")
        self.assertFalse(data["degraded"])
        self.assertEqual(
            [group["type"] for group in data["groups"]],
            ["source", "note", "annotation", "graph", "space"],
        )
        self.assertEqual(set(data["counts"]), {"source", "note", "annotation", "graph", "space"})
        self.assertEqual(data["total"], sum(data["counts"].values()))
        self.assertGreaterEqual(data["counts"]["source"], 1)
        self.assertEqual(data["counts"]["note"], 2)
        self.assertEqual(data["counts"]["annotation"], 1)
        self.assertEqual(data["counts"]["graph"], 1)
        self.assertEqual(data["counts"]["space"], 1)
        note_ids = [item["id"] for item in self._items(data, "note")]
        self.assertEqual(note_ids[0], note_title["id"])  # 标题命中优先
        self.assertEqual(set(note_ids), {note_title["id"], note_content["id"]})
        self.assertEqual(
            [item["id"] for item in self._items(data, "graph")], [graph_id]
        )
        self.assertEqual(
            [item["id"] for item in self._items(data, "annotation")],
            [created_annotation["id"]],
        )
        # 描述命中不进入白板/空间结果。
        graph_ids = [item["id"] for item in self._items(data, "graph")]
        self.assertNotIn(unrelated_graph, graph_ids)
        space_ids = [item["id"] for item in self._items(data, "space")]
        self.assertNotIn(unrelated_space_id, space_ids)

        filtered = self._search(q="检索", types="note,space")
        self.assertEqual(
            [group["type"] for group in filtered["groups"]], ["note", "space"]
        )
        self.assertEqual(set(filtered["counts"]), {"note", "space"})
        self.assertEqual(filtered["counts"]["note"], 2)
        self.assertEqual(filtered["counts"]["space"], 1)
        self.assertEqual(filtered["total"], 3)

        response = self._get(q="检索", types="video")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.json()["ok"])

    # -- 删除、索引状态与降级 ---------------------------------------------

    def test_soft_deleted_items_are_excluded(self):
        deleted_note = workspace_repo.create_standalone_note(
            "无", title="已删检索随记"
        )
        workspace_repo.delete_standalone_note(deleted_note["id"])

        source = self._persist_source("已删划线来源", "正文用于划线锚点。")
        deleted_annotation = annotation_repo.create_source_annotation(
            source["source"]["id"],
            source["version"]["id"],
            "已删检索划线",
        )
        annotation_repo.delete_source_annotation(deleted_annotation["id"])

        deleted_space = workspace_repo.create_space("已删检索空间")
        workspace_repo.delete_space(deleted_space["id"])

        deleted_graph = repository.create_graph(title="已删检索白板")
        repository.archive_graph(deleted_graph)

        deleted_source = self._persist_source("已删检索资料", "已删检索资料正文内容。")
        repository.archive_source(deleted_source["source"]["id"])

        data = self._search(q="已删检索")
        self.assertEqual(data["counts"]["note"], 0)
        self.assertEqual(data["counts"]["annotation"], 0)
        self.assertEqual(data["counts"]["space"], 0)
        self.assertEqual(data["counts"]["graph"], 0)
        self.assertEqual(data["counts"]["source"], 0)
        self.assertEqual(data["total"], 0)

    def test_fts_unavailable_degrades_and_still_finds_results(self):
        content = "离线倒排降级检索能力仍需可用。"
        stored = self._persist_source("降级资料", content)

        with mock.patch.object(source_index_repo, "fts5_available", return_value=False):
            data = self._search(q="离线倒排降级检索", types="source")
        self.assertTrue(data["degraded"])
        self.assertIsInstance(data["took_ms"], int)
        items = self._items(data, "source")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["id"], stored["source"]["id"])
        snippet = items[0]["snippets"][0]
        self.assertIn(
            "离线倒排降级检索",
            [snippet["text"][start:end] for start, end in snippet["ranges"]],
        )

        # CJK 单字与拉丁 1–2 字符查询同样走有界降级路径。
        single = self._search(q="离", types="source")
        self.assertTrue(single["degraded"])
        self.assertEqual(len(self._items(single, "source")), 1)

        self._persist_source("短词资料", "Ab testing uses AB variants.")
        short_latin = self._search(q="AB", types="source")
        self.assertTrue(short_latin["degraded"])
        latin_items = self._items(short_latin, "source")
        self.assertEqual(len(latin_items), 1)
        self.assertIn(
            "ab",
            [
                latin_items[0]["snippets"][0]["text"][start:end].lower()
                for start, end in latin_items[0]["snippets"][0]["ranges"]
            ],
        )

    def test_indexing_count_and_unindexed_versions_excluded(self):
        indexed = self._persist_source("已索引资料", "索引就绪资料包含一致性核对词。")
        with mock.patch("app.services.source_storage._index_ready_source_version"):
            unindexed = self._persist_source(
                "未索引资料", "索引未就绪资料也包含一致性核对词。"
            )
        self._persist_source(
            "解析失败资料", "解析失败正文包含一致性核对词。", parse_status="failed"
        )

        data = self._search(q="一致性核对词", types="source")
        item_ids = [item["id"] for item in self._items(data, "source")]
        self.assertEqual(item_ids, [indexed["source"]["id"]])
        self.assertEqual(data["indexing_count"], 1)
        unindexed_state = source_index_repo.get_state(unindexed["version"]["id"])
        self.assertTrue(
            unindexed_state is None or unindexed_state.get("active_generation_id") is None
        )

    def test_stale_index_content_is_not_returned(self):
        stored = self._persist_source("过期索引资料", "当前索引正文包含过期核对词。")
        repository.update_version(
            stored["version"]["id"],
            parsed_content="正文已更新但尚未重建索引，仍包含过期核对词。",
        )

        data = self._search(q="过期核对词", types="source")
        self.assertEqual(self._items(data, "source"), [])
        self.assertGreaterEqual(data["indexing_count"], 1)

    # -- 参数校验与响应形状 ------------------------------------------------

    def test_query_validation_returns_error_package(self):
        invalid_requests = (
            {},
            {"q": ""},
            {"q": "   "},
            {"q": "中" * 101},
            {"q": "知识\n管理"},
            {"q": "检索", "types": "video"},
            {"q": "检索", "types": "note,,space"},
            {"q": "检索", "limit": "abc"},
            {"q": "检索", "limit": "0"},
            {"q": "检索", "limit": "51"},
            {"q": "检索", "offset": "-1"},
            {"q": "检索", "offset": "1001"},
        )
        for params in invalid_requests:
            with self.subTest(params=params):
                response = self._get(**params)
                self.assertEqual(response.status_code, 400)
                body = response.json()
                self.assertEqual(set(body), {"ok", "data", "error"})
                self.assertFalse(body["ok"])
                self.assertIsNone(body["data"])
                self.assertIsInstance(body["error"], str)
                self.assertTrue(body["error"].strip())

        # 边界值仍合法：100 字查询、limit=50、offset=1000 均可用，空页仍返回
        # 五个空分组供前端展示筛选器。
        boundary = self._search(q="中" * 100, limit="50", offset="1000")
        self.assertIsInstance(boundary["total"], int)
        self.assertEqual(boundary["total"], 0)
        self.assertEqual(
            [group["type"] for group in boundary["groups"]],
            ["source", "note", "annotation", "graph", "space"],
        )
        self.assertTrue(all(group["items"] == [] for group in boundary["groups"]))

    def test_response_shape_and_default_window(self):
        for index in range(25):
            workspace_repo.create_standalone_note(
                f"形状校验正文{index}包含形状校验词", title=f"形状随记{index}"
            )

        data = self._search(q="形状校验词", types="note")
        self.assertEqual(set(data), {
            "query", "took_ms", "total", "counts", "degraded",
            "indexing_count", "groups",
        })
        self.assertEqual(data["query"], "形状校验词")
        self.assertIsInstance(data["took_ms"], int)
        self.assertGreaterEqual(data["took_ms"], 0)
        self.assertIsInstance(data["degraded"], bool)
        self.assertIsInstance(data["indexing_count"], int)
        self.assertEqual(data["total"], 25)
        self.assertEqual(data["counts"], {"note": 25})
        items = self._items(data, "note")
        self.assertEqual(len(items), 20)  # 默认 limit=20
        for item in items:
            self.assertEqual(
                set(item), {"id", "title", "subtitle", "score", "updated_at", "snippets"}
            )
            self.assertIsInstance(item["score"], float)
            for snippet in item["snippets"]:
                self.assertIn("text", snippet)
                self.assertIn("ranges", snippet)
                self.assertIsInstance(snippet["text"], str)
                for start, end in snippet["ranges"]:
                    self.assertIsInstance(start, int)
                    self.assertIsInstance(end, int)
                    self.assertLess(start, end)
                    self.assertLessEqual(end, len(snippet["text"]))

        next_page = self._search(q="形状校验词", types="note", offset="20")
        self.assertEqual(len(self._items(next_page, "note")), 5)
        beyond = self._search(q="形状校验词", types="note", offset="40")
        self.assertEqual(self._items(beyond, "note"), [])

    def test_like_wildcards_are_escaped(self):
        percent_note = workspace_repo.create_standalone_note(
            "折扣100%完成", title="百分号随记"
        )
        workspace_repo.create_standalone_note("折扣100完成", title="普通完成随记")
        underscore_note = workspace_repo.create_standalone_note(
            "字段 a_b 命名", title="下划线随记"
        )
        workspace_repo.create_standalone_note("字段 axb 命名", title="相似随记")

        data = self._search(q="100%", types="note")
        self.assertEqual(
            [item["id"] for item in self._items(data, "note")], [percent_note["id"]]
        )

        data = self._search(q="a_b", types="note")
        self.assertEqual(
            [item["id"] for item in self._items(data, "note")], [underscore_note["id"]]
        )

    def test_annotation_quote_and_note_matches(self):
        source = self._persist_source("批注来源资料", "用于批注锚点的原文正文。")
        quote_annotation = annotation_repo.create_source_annotation(
            source["source"]["id"],
            source["version"]["id"],
            "突出划线内容甲",
            note="",
            char_start=0,
            char_end=6,
        )
        note_annotation = annotation_repo.create_source_annotation(
            source["source"]["id"],
            source["version"]["id"],
            "普通划线摘录",
            note="个人批注内容乙",
        )

        quote_data = self._search(q="突出划线内容甲")
        quote_items = self._items(quote_data, "annotation")
        self.assertEqual(len(quote_items), 1)
        self.assertEqual(quote_items[0]["id"], quote_annotation["id"])
        snippet = quote_items[0]["snippets"][0]
        self.assertEqual(snippet["source_id"], source["source"]["id"])
        self.assertEqual(snippet["version_id"], source["version"]["id"])
        self.assertEqual((snippet["start"], snippet["end"]), (0, 6))

        note_data = self._search(q="个人批注内容乙")
        note_items = self._items(note_data, "annotation")
        self.assertEqual(len(note_items), 1)
        self.assertEqual(note_items[0]["id"], note_annotation["id"])
        self.assertIn("个人批注内容乙", note_items[0]["snippets"][0]["text"])
        self.assertEqual(note_items[0]["subtitle"], "批注来源资料")

    # -- 文件名精确匹配、路径匹配与模糊搜索 ---------------------------------

    def test_exact_filename_path_heading_and_fuzzy_queries(self):
        cfg = persist_source(
            source_type="vault",
            source_name=r"F:\docs\python\c-api\init_config.txt",
            title="init_config",
            original_filename="init_config.txt",
            content="# Python 初始化配置\n这里介绍解释器启动参数和内存选项。",
            parse_status="ready",
        )
        intro = persist_source(
            source_type="vault",
            source_name=r"F:\docs\python\c-api\intro.txt",
            title="intro",
            original_filename="intro.txt",
            content="# C API 概览\n本节介绍对象协议与引用计数。",
            parse_status="ready",
        )
        body_only = persist_source(
            source_type="vault",
            source_name=r"F:\docs\python\c-api\number.txt",
            title="number",
            original_filename="number.txt",
            content="正文多次出现 int func(int a, int b) 以及 int 返回值。",
            parse_status="ready",
        )

        # 1. 输入完整文件名（含扩展名）必须直接命中，即使正文完全不包含该文件名
        exact = self._search(q="init_config.txt", types="source")
        exact_items = self._items(exact, "source")
        self.assertEqual([item["id"] for item in exact_items], [cfg["source"]["id"]])
        self.assertIn("init_config.txt", exact_items[0]["snippets"][0]["text"])

        # 2. 输入去扩展名或路径片段均可命中
        by_path = self._search(q=r"c-api\intro.txt", types="source")
        self.assertEqual(self._items(by_path, "source")[0]["id"], intro["source"]["id"])

        # 3. 文件名前缀命中（intro.txt）应排在仅正文出现 "int" 的文件（number.txt）之前
        prefix = self._search(q="int", types="source")
        prefix_ids = [item["id"] for item in self._items(prefix, "source")]
        self.assertIn(intro["source"]["id"], prefix_ids)
        self.assertIn(body_only["source"]["id"], prefix_ids)
        self.assertLess(prefix_ids.index(intro["source"]["id"]), prefix_ids.index(body_only["source"]["id"]))

        # 4. 模糊子序列（icfg -> init_config.txt）与多词路径（c-api intro）与正文一级标题（Python 初始化配置）
        fuzzy = self._search(q="icfg", types="source")
        self.assertEqual(self._items(fuzzy, "source")[0]["id"], cfg["source"]["id"])

        multi = self._search(q="c-api intro", types="source")
        self.assertEqual(self._items(multi, "source")[0]["id"], intro["source"]["id"])

        by_heading = self._search(q="初始化配置", types="source")
        self.assertEqual(self._items(by_heading, "source")[0]["id"], cfg["source"]["id"])
        self.assertEqual(self._items(by_heading, "source")[0]["title"], "Python 初始化配置")

        # 5. 资料库 list_sources 支持 vault 真实扩展名筛选与模糊/一级标题检索
        txt_rows = repository.list_sources(source_type="TXT")
        txt_ids = {row["id"] for row in txt_rows}
        self.assertIn(cfg["source"]["id"], txt_ids)
        self.assertIn(intro["source"]["id"], txt_ids)
        fuzzy_lib = repository.list_sources(query="icfg")
        self.assertEqual([row["id"] for row in fuzzy_lib], [cfg["source"]["id"]])
        heading_lib = repository.list_sources(query="初始化配置")
        self.assertEqual([row["id"] for row in heading_lib], [cfg["source"]["id"]])

    def test_find_related_sources_radar_excludes_self_and_ranks_shared_terms(self):
        from app.services.search import find_related_sources

        doc_a = persist_source(
            source_type="vault",
            source_name=r"F:\docs\c-api\objimpl.txt",
            title="objimpl",
            content="# 对象实现支持\nPyObject_Malloc 与 PyTypeObject 共同管理对象内存分配与引用计数。",
            parse_status="ready",
        )
        doc_b = persist_source(
            source_type="vault",
            source_name=r"F:\docs\c-api\typeobj.txt",
            title="typeobj",
            content="# 类型对象协议\nPyTypeObject 定义了类型槽位，并配合 PyObject_Malloc 完成实例分配。",
            parse_status="ready",
        )
        persist_source(
            source_type="vault",
            source_name=r"F:\docs\c-api\unrelated.txt",
            title="unrelated",
            content="# 气象观察记录\n今日晴朗微风，气温适宜外出散步。",
            parse_status="ready",
        )

        related = find_related_sources(doc_a["source"]["id"], limit=5)
        self.assertEqual([item["id"] for item in related], [doc_b["source"]["id"]])
        self.assertEqual(related[0]["title"], "类型对象协议")
        self.assertGreaterEqual(len(related[0]["shared_terms"]), 2)


if __name__ == "__main__":
    unittest.main()
