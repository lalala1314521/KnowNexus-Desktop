"""A8-G2 isolated SQLite contract tests for agent_galaxy.inspect_concept."""
from __future__ import annotations

import json
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from pydantic import ValidationError

from app.config import config
from app.memory import database
from app.memory.repos import source_scope_repo as scopes
from app.services import agent_galaxy, agent_tools
from app.services.agent_galaxy import InspectConcept, inspect_concept
from app.services.agent_tools import Library


class AgentGalaxyTests(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.db_path = str(Path(tmp) / "galaxy_agent.db")
        self.enterContext(patch.object(config, "DATABASE_PATH", self.db_path))
        database.reset_init_cache()
        database.init_db(self.db_path)

    def tearDown(self):
        database.reset_init_cache()

    def _add_source(
        self,
        conn,
        *,
        source_id: str,
        version_id: str,
        title: str,
        content: str,
        version_number: int = 1,
        set_current: bool = True,
        archived: bool = False,
        parse_status: str = "ready",
    ) -> None:
        conn.execute(
            """INSERT OR IGNORE INTO source_documents
               (id, canonical_key, title, source_type, source_name, archived_at)
               VALUES (?, ?, ?, 'text', ?, ?)""",
            (source_id, f"key:{source_id}", title, title, "2026-01-01 00:00:00" if archived else None),
        )
        conn.execute(
            """INSERT INTO source_versions
               (id, source_id, version_number, content_hash, parsed_content, parse_status)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (version_id, source_id, version_number, f"hash:{version_id}", content, parse_status),
        )
        if set_current:
            conn.execute(
                "UPDATE source_documents SET current_version_id = ? WHERE id = ?",
                (version_id, source_id),
            )

    def _add_graph(
        self,
        conn,
        *,
        graph_id: str,
        title: str,
        raw_content: str,
        source_id: str | None,
        version_id: str | None,
        span: tuple[int, int] | None = None,
        add_chunk: bool = True,
        chunk_start: int | None = None,
        chunk_end: int | None = None,
    ) -> None:
        conn.execute(
            """INSERT INTO knowledge_graphs
               (id, title, raw_content, source_id, source_version_id)
               VALUES (?, ?, ?, ?, ?)""",
            (graph_id, title, raw_content, source_id, version_id),
        )
        if span is not None and version_id is not None:
            conn.execute(
                """INSERT INTO graph_source_spans (graph_id, source_version_id, char_start, char_end)
                   VALUES (?, ?, ?, ?)""",
                (graph_id, version_id, span[0], span[1]),
            )
        if add_chunk and version_id is not None:
            start = span[0] if span is not None else (0 if chunk_start is None else chunk_start)
            end = span[1] if span is not None else (len(raw_content) if chunk_end is None else chunk_end)
            conn.execute(
                """INSERT INTO source_version_chunks
                   (source_version_id, legacy_chunk_id, graph_id, chunk_index, text, char_start, char_end, locator_status)
                   VALUES (?, ?, ?, 0, ?, ?, ?, 'exact')""",
                (version_id, f"chunk:{graph_id}", graph_id, raw_content, start, end),
            )

    def _add_concept(
        self,
        conn,
        concept_id: str,
        label: str,
        *,
        summary: str = "",
        aliases: list[str] | None = None,
        domain_id: str | None = None,
    ) -> None:
        conn.execute(
            "INSERT INTO concepts (id, canonical_label, summary, domain_id, mention_count) VALUES (?, ?, ?, ?, 1)",
            (concept_id, label, summary, domain_id),
        )
        for idx, alias in enumerate(aliases or []):
            conn.execute(
                "INSERT OR IGNORE INTO concept_aliases (id, concept_id, alias) VALUES (?, ?, ?)",
                (f"al:{concept_id}:{idx}", concept_id, alias),
            )

    def _add_node(
        self,
        conn,
        node_id: str,
        graph_id: str,
        label: str,
        concept_id: str,
        *,
        note: str = "",
    ) -> None:
        conn.execute(
            "INSERT INTO graph_nodes (id, graph_id, label, note, concept_id) VALUES (?, ?, ?, ?, ?)",
            (node_id, graph_id, label, note, concept_id),
        )

    def _add_graph_relation(
        self,
        conn,
        relation_id: str,
        graph_id: str,
        from_node: str,
        to_node: str,
        *,
        relation_type: str = "supports",
        directed: int = 1,
        review_status: str = "confirmed",
        evidence: list[dict] | None = None,
    ) -> None:
        conn.execute(
            """INSERT INTO graph_relations
               (id, graph_id, from_node_id, to_node_id, relation_type, directed, review_status, evidence)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                relation_id,
                graph_id,
                from_node,
                to_node,
                relation_type,
                directed,
                review_status,
                json.dumps(evidence or [], ensure_ascii=False),
            ),
        )

    def _add_concept_link(
        self,
        conn,
        link_id: str,
        from_concept: str,
        to_concept: str,
        *,
        relation_type: str = "supports",
        confidence: float = 0.9,
        evidence: str = "",
        source: str = "manual",
        status: str = "confirmed",
    ) -> None:
        conn.execute(
            """INSERT INTO concept_links
               (id, from_concept, to_concept, relation_type, confidence, evidence, source, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (link_id, from_concept, to_concept, relation_type, confidence, evidence, source, status),
        )

    def _make_library(self, *, ids=None, scope_id=None) -> Library:
        lib = Library(enabled=True, ids=ids, scope_id=scope_id, workspace=False, web=False)
        if ids is None and scope_id is None:
            lib._freeze()
        return lib

    def test_schema_and_argument_validation(self):
        schema = agent_tools._parameters(InspectConcept)
        self.assertNotIn("$ref", json.dumps(schema))
        self.assertEqual(set(schema["properties"]), {"query", "concept_id"})
        self.assertIs(schema.get("additionalProperties"), False)

        by_query = InspectConcept.model_validate({"query": "  梯度下降  "})
        self.assertEqual((by_query.query, by_query.concept_id), ("梯度下降", ""))
        by_id = InspectConcept.model_validate({"concept_id": " c1 ", "query": "   "})
        self.assertEqual((by_id.query, by_id.concept_id), ("", "c1"))

        invalid_inputs = [
            {},
            {"query": ""},
            {"query": "   "},
            {"concept_id": ""},
            {"query": "梯度", "concept_id": "c1"},
            {"query": "梯度", "extra": 1},
            {"query": 123},
            {"concept_id": None},
            {"query": "x" * 201},
        ]
        for raw in invalid_inputs:
            with self.subTest(raw=raw):
                with self.assertRaises(ValidationError):
                    InspectConcept.model_validate(raw)

    def test_unique_lookup_relations_directions_citations_and_chapter_span(self):
        doc_text = "导言段落。\n第二章：梯度下降优化损失函数，同时梯度下降依赖学习率；梯度下降与动量法相关。"
        ch_start = doc_text.index("第二章：")
        ch_text = doc_text[ch_start:]
        q1 = "梯度下降优化损失函数"
        q2 = "梯度下降依赖学习率"
        q3 = "梯度下降与动量法相关"
        with closing(database.get_connection()) as conn, conn:
            conn.execute("INSERT INTO domains (id, name, color) VALUES ('dom1', '优化方法', '#4f8ef7')")
            self._add_source(conn, source_id="s1", version_id="v1", title="深度学习笔记", content=doc_text)
            self._add_graph(
                conn, graph_id="g1", title="第二章图谱", raw_content=ch_text,
                source_id="s1", version_id="v1", span=(ch_start, len(doc_text)),
            )
            self._add_concept(conn, "c_gd", "梯度下降", summary="一阶迭代优化方法", aliases=["GD"], domain_id="dom1")
            self._add_concept(conn, "c_loss", "损失函数")
            self._add_concept(conn, "c_lr", "学习率")
            self._add_concept(conn, "c_mom", "动量法")
            self._add_node(conn, "n_gd", "g1", "梯度下降", "c_gd")
            self._add_node(conn, "n_loss", "g1", "损失函数", "c_loss")
            self._add_node(conn, "n_lr", "g1", "学习率", "c_lr")
            self._add_node(conn, "n_mom", "g1", "动量法", "c_mom")

            def ev(quote: str) -> list[dict]:
                pos = ch_text.index(quote)
                return [{"quote": quote, "start": pos, "end": pos + len(quote), "valid": True}]

            # Outgoing confirmed gr:, incoming pending gr:, undirected confirmed gr:, plus stored concept_link
            self._add_graph_relation(
                conn, "r_out", "g1", "n_gd", "n_loss",
                relation_type="supports", directed=1, review_status="confirmed", evidence=ev(q1),
            )
            self._add_graph_relation(
                conn, "r_in", "g1", "n_lr", "n_gd",
                relation_type="prerequisite", directed=1, review_status="pending", evidence=ev(q2),
            )
            self._add_graph_relation(
                conn, "r_sym", "g1", "n_gd", "n_mom",
                relation_type="related", directed=0, review_status="confirmed", evidence=ev(q3),
            )
            self._add_concept_link(
                conn, "cl_gd_loss", "c_gd", "c_loss",
                relation_type="supports", confidence=0.92, source="manual", status="confirmed",
            )

        lib = self._make_library(ids=["v1"])
        # Pre-seed an earlier citation to verify 1-based numbering continues cleanly.
        pre_cite = lib._cite(dict(
            source_id="s1", source_version_id="v1", title="深度学习笔记",
            version_number=1, char_start=0, char_end=5, text=doc_text[:5],
        ))
        self.assertEqual(pre_cite, 1)

        with closing(database.get_connection()) as conn:
            res = inspect_concept(conn, lib, InspectConcept(query="gd"))

        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["concept_id"], "c_gd")
        self.assertEqual(res["concept"]["label"], "梯度下降")
        self.assertEqual(res["concept"]["domain"], "优化方法")
        self.assertEqual(res["concept"]["aliases"], ["GD"])
        self.assertEqual(res["concept"]["mention_count"], 1)

        by_id = {r["link_id"]: r for r in res["relations"]}
        self.assertEqual(set(by_id), {"gr:r_out", "gr:r_in", "gr:r_sym", "cl_gd_loss"})

        self.assertEqual(by_id["gr:r_out"]["direction"], "outgoing")
        self.assertTrue(by_id["gr:r_out"]["directed"])
        self.assertEqual(by_id["gr:r_out"]["review_status"], "confirmed")
        self.assertEqual(by_id["gr:r_out"]["origin"], "graph_relation")
        self.assertNotIn("confidence", by_id["gr:r_out"])

        self.assertEqual(by_id["gr:r_in"]["direction"], "incoming")
        self.assertEqual(by_id["gr:r_in"]["review_status"], "pending")
        self.assertEqual(by_id["gr:r_in"]["other_concept_id"], "c_lr")

        self.assertEqual(by_id["gr:r_sym"]["direction"], "undirected")
        self.assertFalse(by_id["gr:r_sym"]["directed"])

        self.assertEqual(by_id["cl_gd_loss"]["origin"], "concept_link")
        self.assertAlmostEqual(by_id["cl_gd_loss"]["confidence"], 0.92)
        # Same span cited by gr:r_out and cl_gd_loss reuses the same citation number.
        self.assertEqual(
            by_id["gr:r_out"]["evidence"][0]["citation"],
            by_id["cl_gd_loss"]["evidence"][0]["citation"],
        )

        # Every citation maps back to exact full-document offsets (including chapter offset!).
        self.assertEqual(len(lib.sources), 4)  # 1 pre-seeded + 3 unique quotes
        for rel in res["relations"]:
            self.assertEqual(rel["evidence_status"], "exact")
            for ev_item in rel["evidence"]:
                cid = ev_item["citation"]
                self.assertGreaterEqual(cid, 2)
                stored = lib.sources[cid - 1]
                self.assertEqual(stored["source_id"], "s1")
                self.assertEqual(stored["source_version_id"], "v1")
                self.assertEqual(stored["title"], "深度学习笔记")
                self.assertEqual(stored["version_number"], 1)
                start, end = ev_item["char_start"], ev_item["char_end"]
                self.assertEqual(stored["locator"]["char_start"], start)
                self.assertEqual(stored["locator"]["char_end"], end)
                self.assertEqual(doc_text[start:end], ev_item["text"])

        self.assertTrue(res["coverage"]["complete"])
        self.assertIn("待审核", res["coverage"]["note"])

    def test_ambiguous_homonyms_list_candidates_never_guess(self):
        text = "Transformer 是注意力架构。Transformer 也是电力变压器。梯度下降与梯度消失有关。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="s1", version_id="v1", title="术语表", content=text)
            self._add_graph(conn, graph_id="g1", title="术语图", raw_content=text, source_id="s1", version_id="v1")
            self._add_concept(conn, "c_t1", "Transformer", summary="深度学习注意力模型")
            self._add_concept(conn, "c_t2", "Transformer", summary="交流电变压装置")
            self._add_concept(conn, "c_gd", "梯度下降")
            self._add_concept(conn, "c_gv", "梯度消失")
            self._add_node(conn, "n_t1", "g1", "Transformer", "c_t1", note="深度学习注意力模型")
            self._add_node(conn, "n_t2", "g1", "Transformer", "c_t2", note="交流电变压装置")
            self._add_node(conn, "n_gd", "g1", "梯度下降", "c_gd")
            self._add_node(conn, "n_gv", "g1", "梯度消失", "c_gv")

        lib = self._make_library(ids=["v1"])
        with closing(database.get_connection()) as conn:
            # Exact homonym collision -> must return candidates, never guess, zero citations.
            amb_exact = inspect_concept(conn, lib, InspectConcept(query="transformer"))
            self.assertEqual(amb_exact["status"], "ambiguous")
            self.assertEqual(amb_exact["match_type"], "exact")
            self.assertNotIn("concept_id", amb_exact)
            self.assertEqual([c["concept_id"] for c in amb_exact["candidates"]], ["c_t1", "c_t2"])
            self.assertEqual(lib.sources, [])

            # Substring ambiguity -> must return candidates, never guess.
            amb_sub = inspect_concept(conn, lib, InspectConcept(query="梯度"))
            self.assertEqual(amb_sub["status"], "ambiguous")
            self.assertEqual(amb_sub["match_type"], "substring")
            self.assertEqual([c["concept_id"] for c in amb_sub["candidates"]], ["c_gd", "c_gv"])
            self.assertEqual(lib.sources, [])

            # Disambiguate by concept_id -> returns exact chosen concept.
            chosen = inspect_concept(conn, lib, InspectConcept(concept_id="c_t2"))
            self.assertEqual(chosen["status"], "ok")
            self.assertEqual(chosen["concept_id"], "c_t2")
            self.assertEqual(chosen["concept"]["summary"], "交流电变压装置")

            # SQL wildcards must be literal, never matching everything.
            wild = inspect_concept(conn, lib, InspectConcept(query="%"))
            self.assertEqual(wild["status"], "not_found")
            self.assertEqual(wild["candidates"], [])

    def test_scope_isolation_explicit_ids_and_frozen_scope_zero_leakage(self):
        text_a = "文档甲：Alpha 与 Beta 共同出现，Alpha 支持 Gamma。"
        text_b = "文档乙机密：Alpha 导致 Beta，且 SecretOnly 影响 Delta。"
        text_c = "文档丙新入：NewAfterFreeze 关联 Alpha。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="sA", version_id="vA", title="文档甲", content=text_a)
            self._add_source(conn, source_id="sB", version_id="vB", title="文档乙机密", content=text_b)
            self._add_graph(conn, graph_id="gA", title="甲图", raw_content=text_a, source_id="sA", version_id="vA")
            self._add_graph(conn, graph_id="gB", title="乙图", raw_content=text_b, source_id="sB", version_id="vB")
            # Unbound graph (no source_id/version_id) and orphan concept (no mentions)
            self._add_graph(conn, graph_id="gUnbound", title="无源图", raw_content="UnboundAlpha",
                            source_id=None, version_id=None, add_chunk=False)

            self._add_concept(
                conn, "c_alpha", "Alpha",
                summary="甲摘要\n乙机密摘要XYZ",
                aliases=["Alpha", "SecretAliasB", "人工别名"],
            )
            self._add_concept(conn, "c_beta", "Beta")
            self._add_concept(conn, "c_gamma", "Gamma")
            self._add_concept(conn, "c_secret", "SecretOnly", summary="机密概念")
            self._add_concept(conn, "c_delta", "Delta")
            self._add_concept(conn, "c_unbound", "UnboundConcept")
            self._add_concept(conn, "c_orphan", "OrphanConcept")

            # Mentions in Doc A (in scope)
            self._add_node(conn, "nA_a", "gA", "Alpha", "c_alpha", note="甲笔记摘要")
            self._add_node(conn, "nA_b", "gA", "Beta", "c_beta")
            self._add_node(conn, "nA_g", "gA", "Gamma", "c_gamma")
            # Mentions in Doc B (out of scope)
            self._add_node(conn, "nB_a", "gB", "SecretAliasB", "c_alpha", note="乙机密笔记")
            self._add_node(conn, "nB_b", "gB", "Beta", "c_beta")
            self._add_node(conn, "nB_s", "gB", "SecretOnly", "c_secret")
            self._add_node(conn, "nB_d", "gB", "Delta", "c_delta")
            # Unbound graph mention
            self._add_node(conn, "nU_1", "gUnbound", "UnboundConcept", "c_unbound")

            # In-scope relation in Doc A: Alpha -> Gamma
            qa = "Alpha 支持 Gamma"
            self._add_graph_relation(
                conn, "rA_ag", "gA", "nA_a", "nA_g",
                relation_type="supports", directed=1, review_status="confirmed",
                evidence=[{"quote": qa, "start": text_a.index(qa), "end": text_a.index(qa) + len(qa), "valid": True}],
            )
            # Out-of-scope relation in Doc B between two concepts that ALSO appear in Doc A!
            qb = "Alpha 导致 Beta"
            self._add_graph_relation(
                conn, "rB_ab", "gB", "nB_a", "nB_b",
                relation_type="causes", directed=1, review_status="confirmed",
                evidence=[{"quote": qb, "start": text_b.index(qb), "end": text_b.index(qb) + len(qb), "valid": True}],
            )
            # Stored concept_link backed ONLY by Doc B (must NOT leak into [vA]!)
            self._add_concept_link(
                conn, "cl_from_b", "c_alpha", "c_beta",
                relation_type="causes", confidence=0.95, evidence="乙机密证据", source="llm", status="confirmed",
            )
            # Stored concept_link with NO exact evidence anywhere (must NOT leak!)
            self._add_concept_link(
                conn, "cl_ungrounded", "c_alpha", "c_beta",
                relation_type="extends", confidence=0.95, evidence="未核验笔记", source="manual", status="confirmed",
            )
            # Cross-scope stored concept_link backed by BOTH Doc A and Doc B -> must cite ONLY Doc A!
            self._add_graph_relation(
                conn, "rB_ag", "gB", "nB_a", "nB_b",
                relation_type="supports", directed=1, review_status="confirmed",
                evidence=[{"quote": qb, "start": text_b.index(qb), "end": text_b.index(qb) + len(qb), "valid": True}],
            )
            self._add_node(conn, "nB_g", "gB", "Gamma", "c_gamma")
            qb_ag = "文档乙机密"
            self._add_graph_relation(
                conn, "rB_ag_real", "gB", "nB_a", "nB_g",
                relation_type="supports", directed=1, review_status="confirmed",
                evidence=[{"quote": qb_ag, "start": 0, "end": len(qb_ag), "valid": True}],
            )
            self._add_concept_link(
                conn, "cl_shared_ag", "c_alpha", "c_gamma",
                relation_type="supports", confidence=0.9, source="manual", status="confirmed",
            )

        # 1) Explicit single-version scope: only vA
        lib_a = self._make_library(ids=["vA"])
        with closing(database.get_connection()) as conn:
            # Out-of-scope, unbound, orphan concepts are completely invisible by query or concept_id.
            for secret_query in ("SecretOnly", "SecretAliasB", "UnboundConcept", "OrphanConcept"):
                r = inspect_concept(conn, lib_a, InspectConcept(query=secret_query))
                self.assertEqual(r["status"], "not_found", secret_query)
            for secret_id in ("c_secret", "c_unbound", "c_orphan", "missing_id"):
                r = inspect_concept(conn, lib_a, InspectConcept(concept_id=secret_id))
                self.assertIn("error", r, secret_id)
                self.assertNotIn("concept_id", r)

            # Shared concept Alpha in [vA]: zero Doc B leak in summary, aliases, mention_count, relations, or citations.
            alpha = inspect_concept(conn, lib_a, InspectConcept(query="Alpha"))
            self.assertEqual(alpha["status"], "ok")
            self.assertEqual(alpha["concept"]["mention_count"], 1)
            self.assertEqual(alpha["concept"]["summary"], "甲笔记摘要")
            self.assertNotIn("乙机密", json.dumps(alpha, ensure_ascii=False))
            self.assertNotIn("SecretAliasB", alpha["concept"]["aliases"])
            # Unattributed aliases on a shared concept are not evidence of local usage.
            self.assertNotIn("人工别名", alpha["concept"]["aliases"])
            conn.execute("INSERT INTO domains(id,name,color) VALUES('private','隐藏领域','#ffffff')")
            conn.execute("UPDATE concepts SET canonical_label='隐藏名称', domain_id='private' WHERE id='c_alpha'")
            for query in ("隐藏名称", "人工别名"):
                self.assertEqual(inspect_concept(conn, lib_a, InspectConcept(query=query))["status"], "not_found")
            scoped = inspect_concept(conn, lib_a, InspectConcept(query="Alpha"))
            self.assertEqual(scoped["concept"]["label"], "Alpha")
            self.assertIsNone(scoped["concept"]["domain"])
            self.assertNotIn("隐藏", json.dumps(scoped, ensure_ascii=False))
            conn.rollback()

            link_ids = {r["link_id"] for r in alpha["relations"]}
            self.assertEqual(link_ids, {"gr:rA_ag", "cl_shared_ag"})
            self.assertTrue(all(s["source_version_id"] == "vA" for s in lib_a.sources))
            for rel in alpha["relations"]:
                for ev_item in rel["evidence"]:
                    self.assertEqual(ev_item["source_version_id"], "vA")

        # 2) Frozen all_latest scope: doc added or edited to V2 AFTER freeze must NOT leak!
        frozen_scope = scopes.create_all_latest_scope()["id"]
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="sC", version_id="vC", title="文档丙新入", content=text_c)
            self._add_graph(conn, graph_id="gC", title="丙图", raw_content=text_c, source_id="sC", version_id="vC")
            self._add_concept(conn, "c_new", "NewAfterFreeze")
            self._add_node(conn, "nC_new", "gC", "NewAfterFreeze", "c_new")
            # Edit sA to vA2 with a brand new concept V2Only
            text_a2 = "文档甲新版：V2Only 支持 Alpha。"
            self._add_source(
                conn, source_id="sA", version_id="vA2", title="文档甲",
                content=text_a2, version_number=2, set_current=True,
            )
            self._add_graph(conn, graph_id="gA2", title="甲新版图", raw_content=text_a2, source_id="sA", version_id="vA2")
            self._add_concept(conn, "c_v2only", "V2Only")
            self._add_node(conn, "nA2_v2", "gA2", "V2Only", "c_v2only")
            self._add_node(conn, "nA2_a", "gA2", "Alpha", "c_alpha")
            q_v2 = "V2Only 支持 Alpha"
            self._add_graph_relation(
                conn, "rA2", "gA2", "nA2_v2", "nA2_a",
                relation_type="supports", directed=1, review_status="confirmed",
                evidence=[{"quote": q_v2, "start": text_a2.index(q_v2), "end": text_a2.index(q_v2) + len(q_v2), "valid": True}],
            )

        lib_frozen = self._make_library(scope_id=frozen_scope)
        with closing(database.get_connection()) as conn:
            self.assertEqual(inspect_concept(conn, lib_frozen, InspectConcept(query="NewAfterFreeze"))["status"], "not_found")
            self.assertEqual(inspect_concept(conn, lib_frozen, InspectConcept(query="V2Only"))["status"], "not_found")
            self.assertIn("error", inspect_concept(conn, lib_frozen, InspectConcept(concept_id="c_v2only")))
            # Alpha in frozen scope still sees Doc B (which was in the frozen scope) and NEVER vA2 or vC!
            alpha_frozen = inspect_concept(conn, lib_frozen, InspectConcept(query="Alpha"))
            self.assertFalse(alpha_frozen["coverage"]["complete"])
            self.assertTrue(alpha_frozen["coverage"]["historical_gap"])
            self.assertNotIn("V2Only", json.dumps(alpha_frozen, ensure_ascii=False))
            self.assertNotIn("NewAfterFreeze", json.dumps(alpha_frozen, ensure_ascii=False))
            self.assertTrue(all(s["source_version_id"] in {"vA", "vB"} for s in lib_frozen.sources))

        # 3) Empty explicit scope -> returns nothing cleanly, zero leaks.
        lib_empty = self._make_library(ids=[])
        with closing(database.get_connection()) as conn:
            empty_q = inspect_concept(conn, lib_empty, InspectConcept(query="Alpha"))
            self.assertEqual(empty_q["status"], "not_found")
            self.assertIn("error", inspect_concept(conn, lib_empty, InspectConcept(concept_id="c_alpha")))
            self.assertEqual(lib_empty.sources, [])

    def test_rejected_relations_and_gr_prefix_collision_masked(self):
        text = "Alpha 支撑 Beta；Alpha 推导 Gamma；Alpha 关联 Delta。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="s1", version_id="v1", title="审核样本", content=text)
            self._add_graph(conn, graph_id="g1", title="审核图", raw_content=text, source_id="s1", version_id="v1")
            for cid, lbl in (("c_a", "Alpha"), ("c_b", "Beta"), ("c_g", "Gamma"), ("c_d", "Delta")):
                self._add_concept(conn, cid, lbl)
                self._add_node(conn, f"n_{cid}", "g1", lbl, cid)

            def ev(quote: str) -> list[dict]:
                pos = text.index(quote)
                return [{"quote": quote, "start": pos, "end": pos + len(quote), "valid": True}]

            # Pair 1 (Alpha -> Beta): concept_link rejected, gr: active -> ONLY gr: visible.
            self._add_graph_relation(
                conn, "r_ab", "g1", "n_c_a", "n_c_b",
                relation_type="supports", directed=1, review_status="confirmed", evidence=ev("Alpha 支撑 Beta"),
            )
            self._add_concept_link(
                conn, "cl_ab_rej", "c_a", "c_b",
                relation_type="supports", confidence=0.95, status="rejected",
            )

            # Pair 2 (Alpha -> Gamma): gr: rejected, concept_link active -> NEITHER visible
            # (rejected graph_relation cannot supply evidence to concept_link!).
            self._add_graph_relation(
                conn, "r_ag_rej", "g1", "n_c_a", "n_c_g",
                relation_type="causes", directed=1, review_status="rejected", evidence=ev("Alpha 推导 Gamma"),
            )
            self._add_concept_link(
                conn, "cl_ag_active", "c_a", "c_g",
                relation_type="causes", confidence=0.95, status="confirmed",
            )

            # Pair 3 (Alpha -> Delta): stored concept_link whose id literally collides with "gr:r_ad"!
            self._add_graph_relation(
                conn, "r_ad", "g1", "n_c_a", "n_c_d",
                relation_type="related", directed=0, review_status="confirmed", evidence=ev("Alpha 关联 Delta"),
            )
            self._add_concept_link(
                conn, "gr:r_ad", "c_a", "c_d",
                relation_type="related", confidence=0.88, source="manual", status="confirmed",
            )

        lib = self._make_library(ids=["v1"])
        with closing(database.get_connection()) as conn:
            res = inspect_concept(conn, lib, InspectConcept(concept_id="c_a"))
            by_id = {r["link_id"]: r for r in res["relations"]}
            self.assertEqual(set(by_id), {"gr:r_ab", "gr:r_ad"})
            self.assertEqual(by_id["gr:r_ab"]["origin"], "graph_relation")
            # Colliding stored concept_link is recognized via relation_id IS NULL, NOT prefix!
            self.assertEqual(by_id["gr:r_ad"]["origin"], "concept_link")
            self.assertNotIn("cl_ab_rej", by_id)
            self.assertNotIn("gr:r_ag_rej", by_id)
            self.assertNotIn("cl_ag_active", by_id)
            self.assertNotIn("Gamma", json.dumps(res, ensure_ascii=False))

            # Rejecting the colliding stored "gr:r_ad" must hide it completely (not fall through).
            conn.execute("UPDATE concept_links SET status = 'rejected' WHERE id = 'gr:r_ad'")
            conn.commit()
            lib2 = self._make_library(ids=["v1"])
            res2 = inspect_concept(conn, lib2, InspectConcept(concept_id="c_a"))
            self.assertEqual([r["link_id"] for r in res2["relations"]], ["gr:r_ab"])

    def test_missing_evidence_never_fabricates_citations(self):
        text = "正文只提到概念甲与概念乙，但未验证关系引文。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="s1", version_id="v1", title="缺证文档", content=text)
            self._add_graph(conn, graph_id="g1", title="缺证图", raw_content=text, source_id="s1", version_id="v1")
            self._add_concept(conn, "c_a", "概念甲")
            self._add_concept(conn, "c_b", "概念乙")
            self._add_concept(conn, "c_c", "概念丙")
            self._add_node(conn, "n_a", "g1", "概念甲", "c_a")
            self._add_node(conn, "n_b", "g1", "概念乙", "c_b")
            self._add_node(conn, "n_c", "g1", "概念丙", "c_c")

            # In-scope gr: with empty evidence
            self._add_graph_relation(
                conn, "r_empty", "g1", "n_a", "n_b",
                relation_type="causes", directed=1, review_status="pending", evidence=[],
            )
            # In-scope gr: with invalid/mismatched evidence (must NOT be cited!)
            self._add_graph_relation(
                conn, "r_bad", "g1", "n_a", "n_c",
                relation_type="supports", directed=1, review_status="pending",
                evidence=[
                    {"quote": "伪造不存在的句子", "start": 0, "end": 8, "valid": True},
                    {"quote": "正文只提到", "start": 0, "end": 5, "valid": False},
                ],
            )
            # Stored concept_link with raw text only and no verified graph relation evidence -> excluded
            self._add_concept_link(
                conn, "cl_raw_only", "c_a", "c_b",
                relation_type="causes", confidence=0.9, evidence="未经核对的摘录", status="confirmed",
            )

        lib = self._make_library(ids=["v1"])
        with closing(database.get_connection()) as conn:
            res = inspect_concept(conn, lib, InspectConcept(query="概念甲"))

        self.assertEqual(res["status"], "ok")
        self.assertEqual(lib.sources, [])
        self.assertEqual({r["link_id"] for r in res["relations"]}, {"gr:r_empty", "gr:r_bad"})
        for rel in res["relations"]:
            self.assertEqual(rel["evidence"], [])
            self.assertEqual(rel["evidence_status"], "no_exact_evidence")
            self.assertEqual(rel["review_status"], "pending")
        self.assertEqual(res["coverage"]["citations_returned"], 0)
        self.assertEqual(res["coverage"]["relations_missing_evidence"], 2)
        self.assertIn("缺少可核对的精确原文引文", res["coverage"]["note"])
        self.assertNotIn("伪造不存在的句子", json.dumps(res, ensure_ascii=False))
        self.assertNotIn("未经核对的摘录", json.dumps(res, ensure_ascii=False))

    def test_bounds_and_truncation_coverage_for_relations_evidence_quotes_and_candidates(self):
        long_quote = "超长论证片段" + ("甲" * 400)
        quotes = [f"证据句{i:02d}：核心支持目标。" for i in range(5)]
        extra_quotes = [f"关联{i:02d}：核心连接邻居{i:02d}。" for i in range(15)]
        text = "\n".join([long_quote, *quotes, *extra_quotes])

        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="s1", version_id="v1", title="大图文档", content=text)
            self._add_graph(conn, graph_id="g1", title="大图", raw_content=text, source_id="s1", version_id="v1")
            self._add_concept(conn, "c_hub", "核心")
            self._add_node(conn, "n_hub", "g1", "核心", "c_hub")

            # Target with > MAX_EVIDENCE_PER_RELATION quotes including an over-long quote
            self._add_concept(conn, "c_multi", "多证目标")
            self._add_node(conn, "n_multi", "g1", "多证目标", "c_multi")
            multi_ev = [
                {"quote": long_quote, "start": text.index(long_quote), "end": text.index(long_quote) + len(long_quote), "valid": True},
                *[
                    {"quote": q, "start": text.index(q), "end": text.index(q) + len(q), "valid": True}
                    for q in quotes
                ],
            ]
            self._add_graph_relation(
                conn, "r_00_multi", "g1", "n_hub", "n_multi",
                relation_type="supports", directed=1, review_status="confirmed", evidence=multi_ev,
            )

            # 14 additional relations (> MAX_RELATIONS = 10)
            for i in range(14):
                cid = f"c_nb_{i:02d}"
                nid = f"n_nb_{i:02d}"
                self._add_concept(conn, cid, f"邻居{i:02d}")
                self._add_node(conn, nid, "g1", f"邻居{i:02d}", cid)
                q = extra_quotes[i]
                self._add_graph_relation(
                    conn, f"r_nb_{i:02d}", "g1", "n_hub", nid,
                    relation_type="supports", directed=1,
                    review_status="confirmed" if i < 2 else "pending",
                    evidence=[{"quote": q, "start": text.index(q), "end": text.index(q) + len(q), "valid": True}],
                )

            # > MAX_CANDIDATES homonyms for candidate truncation
            for i in range(12):
                cid = f"c_dup_{i:02d}"
                self._add_concept(conn, cid, "同名项")
                self._add_node(conn, f"n_dup_{i:02d}", "g1", "同名项", cid)

        lib = self._make_library(ids=["v1"])
        with closing(database.get_connection()) as conn:
            res = inspect_concept(conn, lib, InspectConcept(concept_id="c_hub"))

        self.assertEqual(len(res["relations"]), agent_galaxy.MAX_RELATIONS)
        self.assertTrue(res["coverage"]["relations_truncated"])
        self.assertTrue(res["coverage"]["evidence_truncated"])
        self.assertTrue(res["coverage"]["truncated"])
        self.assertFalse(res["coverage"]["complete"])
        self.assertIn("上限", res["coverage"]["note"])
        # Confirmed relations must be prioritized ahead of pending relations.
        self.assertEqual(
            [r["review_status"] for r in res["relations"][:3]],
            ["confirmed", "confirmed", "confirmed"],
        )

        multi_rel = next(r for r in res["relations"] if r["link_id"] == "gr:r_00_multi")
        self.assertEqual(len(multi_rel["evidence"]), agent_galaxy.MAX_EVIDENCE_PER_RELATION)
        self.assertTrue(multi_rel["evidence_truncated"])
        first_ev = multi_rel["evidence"][0]
        self.assertTrue(first_ev.get("text_truncated"))
        self.assertEqual(len(first_ev["text"]), agent_galaxy.MAX_QUOTE_CHARS)
        self.assertEqual(first_ev["char_end"] - first_ev["char_start"], agent_galaxy.MAX_QUOTE_CHARS)
        self.assertEqual(text[first_ev["char_start"]:first_ev["char_end"]], first_ev["text"])

        # Candidate truncation check
        lib_dup = self._make_library(ids=["v1"])
        with closing(database.get_connection()) as conn:
            dup = inspect_concept(conn, lib_dup, InspectConcept(query="同名项"))
        self.assertEqual(dup["status"], "ambiguous")
        self.assertEqual(len(dup["candidates"]), agent_galaxy.MAX_CANDIDATES)
        self.assertTrue(dup["coverage"]["candidates_truncated"])
        self.assertFalse(dup["coverage"]["complete"])
        self.assertIn("上限", dup["coverage"]["note"])
        self.assertEqual(lib_dup.sources, [])

        # Tight global citation budget degrades cleanly without crashing or faking missing evidence.
        lib_tight = self._make_library(ids=["v1"])
        with patch.object(agent_galaxy, "MAX_TOTAL_CITATIONS", 2), closing(database.get_connection()) as conn:
            tight = inspect_concept(conn, lib_tight, InspectConcept(concept_id="c_hub"))
        self.assertEqual(len(lib_tight.sources), 2)
        self.assertEqual(tight["coverage"]["citations_returned"], 2)
        self.assertTrue(tight["coverage"]["evidence_truncated"])
        self.assertTrue(any(r["evidence_status"] == "omitted_by_budget" for r in tight["relations"]))

    def test_merged_concept_id_resolution_respects_scope(self):
        text_a = "甲：Winner 出现。"
        text_b = "乙：OutWinner 出现。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="sA", version_id="vA", title="甲", content=text_a)
            self._add_source(conn, source_id="sB", version_id="vB", title="乙", content=text_b)
            self._add_graph(conn, graph_id="gA", title="甲图", raw_content=text_a, source_id="sA", version_id="vA")
            self._add_graph(conn, graph_id="gB", title="乙图", raw_content=text_b, source_id="sB", version_id="vB")
            self._add_concept(conn, "c_win", "Winner")
            self._add_concept(conn, "c_out_win", "OutWinner")
            self._add_node(conn, "n_w", "gA", "Winner", "c_win")
            self._add_node(conn, "n_ow", "gB", "OutWinner", "c_out_win")
            conn.execute(
                "INSERT INTO concept_merges (id, winner_id, loser_id, state) VALUES ('m1', 'c_win', 'c_old', 'applied')"
            )
            conn.execute(
                "INSERT INTO concept_merges (id, winner_id, loser_id, state) VALUES ('m2', 'c_out_win', 'c_out_old', 'applied')"
            )

        lib = self._make_library(ids=["vA"])
        with closing(database.get_connection()) as conn:
            resolved = inspect_concept(conn, lib, InspectConcept(concept_id="c_old"))
            self.assertEqual(resolved["status"], "ok")
            self.assertEqual(resolved["concept_id"], "c_win")
            self.assertEqual(resolved["resolved_from"], "c_old")

            blocked = inspect_concept(conn, lib, InspectConcept(concept_id="c_out_old"))
            self.assertIn("error", blocked)
            self.assertNotIn("concept_id", blocked)

    def test_alias_canonical_collision_archived_graphs_low_confidence_and_deleted_scope(self):
        text = "甲文档：Alpha 与 Beta 关联，Gamma 仅在归档图中。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="s1", version_id="v1", title="甲文档", content=text)
            self._add_graph(conn, graph_id="g_live", title="有效图", raw_content=text, source_id="s1", version_id="v1")
            self._add_graph(conn, graph_id="g_arch", title="归档图", raw_content=text, source_id="s1", version_id="v1")
            conn.execute("UPDATE knowledge_graphs SET archived_at = CURRENT_TIMESTAMP WHERE id = 'g_arch'")

            # Canonical "Alpha" vs another concept with alias "Alpha" -> must be ambiguous!
            self._add_concept(conn, "c_a1", "Alpha", summary="定义一")
            self._add_concept(conn, "c_a2", "Beta", summary="定义二", aliases=["Alpha"])
            self._add_concept(conn, "c_arch", "Gamma")
            self._add_node(conn, "n_a1", "g_live", "Alpha", "c_a1")
            self._add_node(conn, "n_a2", "g_live", "Beta", "c_a2")
            self._add_node(conn, "n_arch", "g_arch", "Gamma", "c_arch")

            q = "Alpha 与 Beta 关联"
            self._add_graph_relation(
                conn, "r_ab", "g_live", "n_a1", "n_a2",
                relation_type="related", directed=0, review_status="confirmed",
                evidence=[{"quote": q, "start": text.index(q), "end": text.index(q) + len(q), "valid": True}],
            )
            # Low-confidence concept_link below default threshold (0.6) is filtered out per P3 policy.
            self._add_concept_link(
                conn, "cl_low", "c_a1", "c_a2",
                relation_type="related", confidence=0.2, status="pending",
            )

        lib = self._make_library(ids=["v1"])
        with closing(database.get_connection()) as conn:
            # Dict args accepted seamlessly; canonical + alias collision returns candidates, never guesses.
            amb = inspect_concept(conn, lib, {"query": "Alpha"})
            self.assertEqual(amb["status"], "ambiguous")
            self.assertEqual(amb["match_type"], "exact")
            self.assertEqual([c["concept_id"] for c in amb["candidates"]], ["c_a1", "c_a2"])

            # Archived graph concept is invisible.
            self.assertEqual(inspect_concept(conn, lib, {"query": "Gamma"})["status"], "not_found")
            self.assertIn("error", inspect_concept(conn, lib, {"concept_id": "c_arch"}))

            # Low-confidence stored link filtered out while gr: (confidence=None) remains visible.
            detail = inspect_concept(conn, lib, {"concept_id": "c_a1"})
            self.assertEqual([r["link_id"] for r in detail["relations"]], ["gr:r_ab"])

            # Deleting a pinned source causes scope_sql to fail closed with ScopeError.
            conn.execute("UPDATE source_documents SET deleted_at = CURRENT_TIMESTAMP WHERE id = 's1'")
            conn.commit()
            with self.assertRaises(scopes.ScopeError):
                inspect_concept(conn, lib, InspectConcept(concept_id="c_a1"))

    def test_library_call_entry_and_public_text_hiding(self):
        text = "集成测试：反向传播计算梯度。"
        with closing(database.get_connection()) as conn, conn:
            self._add_source(conn, source_id="src_int_0001", version_id="ver_int_0001", title="集成资料", content=text)
            self._add_graph(
                conn, graph_id="grp_int_0001", title="集成图", raw_content=text,
                source_id="src_int_0001", version_id="ver_int_0001",
            )
            self._add_concept(conn, "concept_bp_0001", "反向传播")
            self._add_concept(conn, "concept_gd_0002", "梯度")
            self._add_node(conn, "node_bp_0001", "grp_int_0001", "反向传播", "concept_bp_0001")
            self._add_node(conn, "node_gd_0002", "grp_int_0001", "梯度", "concept_gd_0002")
            q = "反向传播计算梯度"
            self._add_graph_relation(
                conn, "rel_int_0001", "grp_int_0001", "node_bp_0001", "node_gd_0002",
                relation_type="supports", directed=1, review_status="confirmed",
                evidence=[{"quote": q, "start": text.index(q), "end": text.index(q) + len(q), "valid": True}],
            )

        lib = Library(enabled=True, ids=None, scope_id=None, workspace=True, web=False)
        invalid = lib.call("inspect_concept", {})
        self.assertTrue(invalid.get("invalid_arguments"))
        self.assertIn("query 或 concept_id", invalid["error"])

        out = lib.call("inspect_concept", {"query": "反向传播"})
        self.assertEqual(out["status"], "ok")
        self.assertEqual(out["concept_id"], "concept_bp_0001")
        self.assertIsNotNone(lib.scope_id)
        self.assertEqual(len(lib.sources), 1)

        from app.services.agent_display import PublicText

        display = PublicText(lambda _: None)
        display.register(out)
        cleaned = display.clean("概念 concept_bp_0001 经 gr:rel_int_0001 指向 concept_gd_0002。")
        self.assertNotIn("concept_bp_0001", cleaned)
        self.assertNotIn("concept_gd_0002", cleaned)
        self.assertNotIn("gr:rel_int_0001", cleaned)


if __name__ == "__main__":
    unittest.main()
