"""Semantic outline, local evidence and cross-graph retrieval invariants."""
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from app.config import config
from app.memory.database import get_connection, init_db
from app.memory.repos import concept_repo, graph_repo
from app.services import concept_alignment, hierarchical_reduce as hr, layered_extraction as layer, longtext
from app.services.token_budget import TokenBudget


def point(text, pos=0):
    return {"kind": "evidence", "text": text,
            "spans": [{"start": pos, "end": pos + len(text), "quote": text}]}


class SemanticOutlineTests(unittest.TestCase):
    def test_local_containment_never_merges_other_positions_or_roles(self):
        full = point("只有验收合格才可启用。")
        short = point("验收合格", 2)
        elsewhere = point("验收合格", 30)
        condition = dict(short, kind="condition")
        self.assertEqual(hr.distinct_evidence([short, full, elsewhere, condition]),
                         [full, elsewhere, condition])

    def test_order_is_visible_unique_and_separates_local_fills(self):
        points = [point(f"条件{i}", i * 10) for i in range(10)]
        visible = {"P0", "P2", "P4", "P6", "P8"}
        order, extra = hr.point_order({"order": [True, 2, "2", "P4", "C2", 9]}, visible, points)
        self.assertEqual(order, ["P2", "P4"])
        self.assertTrue(extra)
        self.assertFalse(set(extra).intersection(order))
        self.assertTrue(set(extra) <= visible)
        self.assertEqual(hr.point_order({"order": "P4、P0"}, visible, points)[0], ["P4", "P0"])
        self.assertEqual(hr.point_order({"order": "猜测P0"}, visible, points)[0], [])

    def test_retry_spans_entire_document_and_enforces_budget(self):
        points = [point(f"样本{i}的结论。", i * 10) for i in range(52)]
        visible = {f"P{i}" for i in range(0, 52, 2)}
        prompt, ids = hr.order_retry(points, visible, TokenBudget(4096, 1024, 128), "先看结论")
        self.assertIn("先看结论", prompt)
        self.assertTrue({"P0", "P50"} <= set(ids) <= visible)
        self.assertEqual(len(ids), 12)
        self.assertEqual(hr.order_retry(points, visible, TokenBudget(4096, 1024, 128), "长" * 2000),
                         ("", []))

    def test_failed_groups_use_dense_ids_and_remap_relation_evidence(self):
        rows = [hr.Candidate(f"P{i * 3}", f"句子{i}", i) for i in range(90)]
        prompt, report, allowed = hr.reduce_prompt(
            rows, chunks=6, template=layer.REDUCE, directives="保留例外", dense_ids=True,
            budget=TokenBudget(16384, 2048, 128), invoke=lambda _: None,
        )
        aliases = report["point_aliases"]
        self.assertEqual(len(aliases), 12)
        self.assertEqual(set(aliases.values()), allowed)
        self.assertEqual(aliases["P11"], "P267")
        self.assertIn("- P11 句子89", prompt)
        self.assertNotIn("P267", prompt)
        raw = {"order": [11, "P267", False, "P0"], "links": [
            ["P11", "系统", "资料"], ["P267", "错误", "证据"], [[], 1, 2],
        ]}
        result = hr.restore_order_ids(raw, aliases)
        self.assertEqual(result["order"], ["P267", "P0"])
        self.assertEqual(result["links"], [["P267", "系统", "资料"]])
        self.assertEqual(hr.restore_order_ids(None, aliases), None)

    def test_dense_local_ids_are_remapped_only_within_retry_subset(self):
        ids = ["P10", "P53", "P78", "P99"]
        self.assertEqual(hr.retry_order({"order": [3, "1", 3]}, ids), ["P78", "P10"])
        for invalid in (0, -1, 5, True, "P1", 1.0):
            self.assertFalse(hr.retry_order({"order": [2, invalid]}, ids))

    def test_order_by_excerpts_requires_one_exact_visible_match_per_item(self):
        prefix = "每次归档必须校验原始来源和版本"
        phrase = "事件处理完成后必须保存审核日志"
        points = [point(prefix + "。"), point(prefix + "号。"), point(phrase + "。")]
        ids = ["P0", "P1", "P2"]
        self.assertEqual(hr.retry_order({"order": [phrase, 1]}, ids, points), ["P2", "P0"])
        for invalid in (prefix, phrase + "吗", phrase[:6], 0, 4):
            self.assertEqual(hr.retry_order({"order": [1, invalid]}, ids, points), [])
        self.assertFalse(hr.retry_order({"order": [phrase]}, ids[:2], points))
        self.assertFalse(hr.retry_order({"order": list(range(1, 13))}, ids, points))

    def test_enumeration_requires_positive_whole_clause_and_bound_spans(self):
        primary = point("存储系统包括索引模块、检索模块、配置模块。", 200)
        nodes, edges = layer.memberships([primary, primary])
        self.assertEqual(len(edges), 3)
        self.assertTrue(all(e["from"] == "存储系统" and e["relation_type"] == "contains" for e in edges))
        self.assertTrue(all(n["spans"] == primary["spans"] for n in nodes))
        for q in ("存储系统不包括索引模块、检索模块。", "方案可能包含甲方、乙方。", "方案包含甲方、乙方吗？",
                  "存储系统包括索引模块、检索模块，但仅限试用。"):
            self.assertFalse(layer.memberships([point(q)])[1])

    def test_local_outline_does_not_supply_facts_or_relations(self):
        claim = "存储系统包括索引模块、检索模块、配置模块。"
        extra = "附属系统包括通信模块、展示模块。"
        source = claim + "".join(f"系统执行第{i}次独立的运行记录测试。" for i in range(90)) + extra
        supplement = point(extra, source.index(extra))
        supplement["importance_reason"] = "补充主线未覆盖段落的原句"
        with patch.object(longtext, "invoke_structured", side_effect=[
                {"quotes": [claim]}, {"ids": []}, {"order": ["P999"]}]), \
                patch.object(longtext.evidence_selection, "coverage_points", return_value=[supplement]), \
                patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "off"}):
            out = longtext.map_reduce(source, llm=SimpleNamespace(context_window=16384, max_tokens=2048))
        reduction = out["report"]["reduction"]
        self.assertEqual(reduction["ordered_points"], 0)
        self.assertEqual(reduction["displayed_points"], 2)
        self.assertEqual(reduction["enumerated_links"], 3)
        edges = out["knowledge_contract"]["relations"]
        self.assertEqual(len(edges), 3)
        for edge in edges:
            self.assertEqual(edge["evidence"][0]["quote"], claim)
            self.assertTrue(edge["evidence"][0]["valid"])


class GalaxyRecallTests(unittest.TestCase):
    def test_batched_reads_cross_parameter_boundary_without_loading_aliases(self):
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(config, "DATABASE_PATH", str(Path(tmp) / "isolated.db")):
            init_db()
            ids = {f"candidate-{i}" for i in range(405)}
            conn = get_connection()
            try:
                conn.executemany("INSERT INTO concepts(id,canonical_label,summary) VALUES (?,?,?)",
                                 [(cid, "名称" + cid, "定义" + cid) for cid in ids])
                conn.commit()
            finally:
                conn.close()
            self.assertEqual(concept_repo.link_concept_texts(ids | {"missing"}),
                             {cid: ("名称" + cid, "定义" + cid) for cid in ids})

    def test_old_graph_survives_limit_and_archive_removes_support(self):
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(config, "DATABASE_PATH", str(Path(tmp) / "isolated.db")), \
                patch.object(config, "MAX_CONCEPT_LINKS_PER_GRAPH", 1):
            init_db()
            source = graph_repo.create_graph("当前", graph_type="markdown")
            target = graph_repo.create_graph("历史", graph_type="markdown")
            distractor = graph_repo.create_graph("干扰", graph_type="markdown")
            bindings = []
            for graph, label in [(source, "湿地生态保护"), (target, "湿地生态保护措施"), (distractor, "保护装置")]:
                node = graph_repo.add_node(graph, label)
                concept = concept_repo.create_concept(label)
                bindings.append((concept, node))
            conn = get_connection()
            try:
                conn.executemany("UPDATE graph_nodes SET concept_id=? WHERE id=?", bindings)
                conn.execute("UPDATE knowledge_graphs SET updated_at='1990-01-01' WHERE id=?", (target,))
                conn.executemany("INSERT INTO knowledge_graphs(id,title,graph_type) VALUES (?,?,'markdown')",
                                 [(f"empty-{i}", f"空图{i}") for i in range(501)])
                conn.commit()
            finally:
                conn.close()
            aligned = graph_repo.get_nodes(source)
            proposal = concept_alignment.prepare_concept_link_candidates(source, aligned)
            best, = proposal["candidates"]
            self.assertEqual(best["to_graph"], target)
            self.assertEqual(best["status"], "pending")
            self.assertEqual(concept_alignment.apply_concept_link_candidates(proposal)["created_count"], 1)
            self.assertEqual(concept_alignment.apply_concept_link_candidates(proposal)["created_count"], 0)
            graph_repo.archive_graph(target)
            second = concept_alignment.prepare_concept_link_candidates(source, aligned)
            self.assertEqual(second["candidates"][0]["to_graph"], distractor)
            conn = get_connection()
            try:
                self.assertEqual(conn.execute("SELECT count(*) FROM galaxy_current_links").fetchone()[0], 0)
            finally:
                conn.close()
