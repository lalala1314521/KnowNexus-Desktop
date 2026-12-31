"""Actual search endpoint and structured QA passages using offline SQLite."""
from unittest.mock import patch
import unittest

from app.services import knowledge
from tests import test_search


class ContextSearchTests(unittest.TestCase):
    setUp = test_search.SearchApiTestCase.setUp
    tearDown = test_search.SearchApiTestCase.tearDown
    _persist_source = test_search.SearchApiTestCase._persist_source
    _get = test_search.SearchApiTestCase._get
    _search = test_search.SearchApiTestCase._search
    _items = test_search.SearchApiTestCase._items

    def results(self, query):
        return self._items(self._search(q=query, types="source"), "source")

    def test_context_only_body_and_distant_row(self):
        text = ("# 迁徙调查\n单位：千只\n|所在地|水鸟总量|\n|---|---|\n"
                + "".join(f"|试验区域{i}|27|\n" for i in range(130))
                + "|海潮湾|61|\n\n注：仅统计秋季。\n\n# 林区调查\n高山林地有蓝松鼠。\n")
        self._persist_source("观测年报", text)
        for term in ("迁徙调查", "水鸟总量"):
            context = self.results(term)[0]["snippets"][0]
            self.assertEqual(context["matched_in"], "context")
            self.assertIn(term, context["context_label"])
            self.assertEqual(context["ranges"], [])
            self.assertNotIn(term, context["text"])
            for q in (term+" 海潮湾", "海潮湾 "+term):
                snippet = self.results(q)[0]["snippets"][0]
                self.assertEqual(snippet["matched_in"], "mixed", snippet)
                self.assertEqual(text[snippet["start"]:snippet["end"]], snippet["text"])
                self.assertIn(term, snippet["context_label"])
                self.assertEqual([snippet["text"][a:b] for a, b in snippet["ranges"]], ["海潮湾"])
            self.assertFalse(self.results(term+" 蓝松鼠"))
        self.assertEqual(self.results("蓝松鼠")[0]["snippets"][0]["matched_in"], "body")

    def test_exact_context_expansion_is_separate_and_deduplicated(self):
        text = ("# 货物清单\n单位：千克\n|物品|总重量|\n|---|---|\n"
                + "|盐|30|\n"*300 + "|糖|10|\n|茶|50|\n\n注：含外包装。\n")
        v = self._persist_source("货单", text)["version"]
        a = text.index("|糖")
        hits = [dict(id=f"c{i}", title="货单", source_id=v["source_id"], source_version_id=v["id"],
                     text=text[x:x+6], char_start=x, char_end=x+6, locator_status="exact")
                for i, x in enumerate([a, a+7])]
        with patch("app.services.source_index.search_source_index_chunks_detailed",
                   return_value={"items": hits, "diagnostics": {}}):
            context, sources, _ = knowledge.build_knowledge_context_detailed("糖", [v["id"]])
        self.assertEqual(context.count("总重量"), 1)
        self.assertIn("含外包装", context)
        self.assertIn("千克", context)
        for source in sources:
            loc = source["locator"]
            self.assertEqual(text[loc["char_start"]:loc["char_end"]], source["context_excerpt"].partition("\n")[2])
