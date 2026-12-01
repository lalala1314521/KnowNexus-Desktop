"""Unit tests for Galaxy intra-graph relation projection and grounded review generation."""

from __future__ import annotations

import os
import tempfile
import unittest

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services import galaxy_snapshot, knowledge_path, review
from app.services.concept_alignment import align_graph_nodes


class GalaxyAndReviewGroundingTestCase(unittest.TestCase):
    def setUp(self) -> None:
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._orig_db = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()

    def tearDown(self) -> None:
        config.DATABASE_PATH = self._orig_db
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def _seed_single_doc_graph(self) -> str:
        gid = repository.create_graph(title="Python 内置对象参考 ***", graph_type="markdown")
        repository.add_node(gid, "Python 内置对象参考回答什么", node_type="question", note="核心总问题")
        n1 = repository.add_node(gid, "内置对象总览", node_type="concept", note="Python 核心数据类型与内置函数体系")
        n2 = repository.add_node(gid, "内置类型", node_type="concept", note="包括逻辑值检测、布尔运算、数字与序列类型")
        n3 = repository.add_node(gid, "内置类型细分", node_type="concept", note="int float complex list tuple range dict set 等")
        n4 = repository.add_node(gid, "内置异常", node_type="concept", note="所有内置异常都派生自 BaseException")
        n5 = repository.add_node(gid, "内置函数", node_type="concept", note="无需 import 即可直接调用的核心工具函数")
        repository.add_graph_relation(gid, n1, n2, "包含", directed=True, review_status="pending", evidence="总览列出内置类型")
        repository.add_graph_relation(gid, n2, n3, "包含", directed=True, review_status="pending", evidence="细分多种类型")
        repository.add_graph_relation(gid, n1, n4, "包含", directed=True, review_status="confirmed", evidence="异常体系")
        repository.add_graph_relation(gid, n1, n5, "相关", directed=False, review_status="rejected", evidence="已拒绝关系")
        align_graph_nodes(gid)
        return gid

    def test_galaxy_projects_non_rejected_intra_graph_relations_and_paths(self) -> None:
        gid = self._seed_single_doc_graph()
        gal = galaxy_snapshot.legacy_galaxy(self.db_path)
        self.assertEqual(len(gal["links"]), 3)
        pairs = {(item["from_label"], item["relation_type"], item["to_label"]) for item in gal["links"]}
        self.assertIn(("内置对象总览", "包含", "内置类型"), pairs)
        self.assertIn(("内置类型", "包含", "内置类型细分"), pairs)
        self.assertIn(("内置对象总览", "包含", "内置异常"), pairs)
        self.assertNotIn(("内置对象总览", "相关", "内置函数"), pairs)
        self.assertEqual(gal["coverage"]["links_returned"], 3)
        self.assertEqual(gal["coverage"]["links_total"], 3)

        nodes = {n["label"]: n["concept_id"] for n in repository.get_nodes(gid)}
        path, rels = knowledge_path.find_shortest_path_with_edges(nodes["内置对象总览"], nodes["内置类型细分"])
        self.assertEqual([c["canonical_label"] for c in path], ["内置对象总览", "内置类型", "内置类型细分"])
        self.assertEqual(len(rels), 2)

    def test_review_sessions_generate_grounded_prompts_and_skip_question_nodes(self) -> None:
        self._seed_single_doc_graph()

        fc = review.create_review_session("flashcard", count=5)
        self.assertTrue(fc["items"])
        labels = [it["concept_label"] for it in fc["items"]]
        self.assertNotIn("Python 内置对象参考回答什么", labels)
        self.assertNotIn("***", fc["items"][0]["prompt"])
        self.assertTrue(fc["items"][0]["answer"])

        soc = review.create_review_session("socratic", count=5)
        self.assertTrue(soc["items"])
        first_soc = soc["items"][0]
        self.assertTrue(first_soc.get("display_prompt"))
        self.assertNotIn("概念 ID", first_soc["display_prompt"])
        self.assertTrue(first_soc.get("neighbor_concepts"))

        gr = review.create_review_session("graph_recall", count=1)
        self.assertEqual(len(gr["items"]), 1)
        graph_payload = gr["items"][0]["graph"]
        self.assertEqual(len(graph_payload["edges"]), 3)
        blanks = [n for n in graph_payload["nodes"] if n["blanked"]]
        self.assertTrue(blanks)
        self.assertTrue(all(b.get("hint") for b in blanks))

        match = review.create_review_session("matching", count=4)
        self.assertEqual(len(match["items"]), 1)
        pairs = match["items"][0]["pairs"]
        self.assertGreaterEqual(len(pairs), 3)
        for pair in pairs:
            self.assertNotEqual(pair["left"], pair["right"])
            self.assertNotIn("回答什么", pair["left"])


if __name__ == "__main__":
    unittest.main()
