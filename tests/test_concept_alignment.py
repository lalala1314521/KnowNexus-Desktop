"""Concept layer tests for embedding, alignment, and API surface."""

import json
import os
import pathlib
import sqlite3
import tempfile
import unittest

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.memory.embeddings import cosine_similarity, embed_text
from app.memory.repos.source_span_repo import bind_chapter_source
from app.services.concept_alignment import align_graph_nodes
from app.services.knowledge_contract import canonical_graph_view, normalize_node_payloads
from app.web.server import app


class ConceptDbTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._original_path = config.DATABASE_PATH
        self._original_llm = config.CONCEPT_LLM_DISAMBIGUATION
        config.DATABASE_PATH = self.db_path
        config.CONCEPT_LLM_DISAMBIGUATION = False
        init_db()

    def tearDown(self):
        config.DATABASE_PATH = self._original_path
        config.CONCEPT_LLM_DISAMBIGUATION = self._original_llm
        try:
            os.remove(self.db_path)
        except OSError:
            pass


class EmbeddingTestCase(unittest.TestCase):
    def test_embedding_is_deterministic_and_normalized(self):
        a = embed_text("梯度下降")
        b = embed_text("梯度下降")
        c = embed_text("反向传播")
        self.assertEqual(a, b)
        self.assertGreater(cosine_similarity(a, b), cosine_similarity(a, c))
        self.assertAlmostEqual(sum(v * v for v in a), 1.0, places=5)


class KnowledgeContractTestCase(unittest.TestCase):
    def test_explicit_relation_replaces_legacy_adjacency_for_same_pair(self):
        view = canonical_graph_view(
            {"id": "g"},
            [
                {"id": "a", "label": "原因", "related_nodes": ["b"], "relation_type": "related"},
                {"id": "b", "label": "结果", "related_nodes": ["a"], "relation_type": "related"},
            ],
            relations=[{"id": "r", "from_node_id": "a", "to_node_id": "b",
                        "relation_type": "cause", "directed": True, "evidence": "原因导致结果"}],
        )
        self.assertEqual([(edge["id"], edge["relation_type"]) for edge in view["edges"]], [("r", "cause")])

    def test_relation_alias_status_and_evidence_are_canonical(self):
        nodes = normalize_node_payloads([
            {"id": "a", "label": "前提", "relation_type": "causes", "status": "mystery"},
            {"id": "b", "label": "结论", "parent_id": "a"},
        ])
        view = canonical_graph_view(
            {"id": "g", "title": "契约"},
            nodes,
            [
                {
                    "id": "link-1",
                    "from_node_id": "a",
                    "to_node_id": "b",
                    "relation_type": "causes",
                    "status": "mystery",
                    "evidence": "原文依据",
                },
                {"id": "self", "from_node_id": "a", "to_node_id": "a"},
            ],
        )

        relation = next(edge for edge in view["edges"] if edge["id"] == "link-1")
        self.assertEqual(relation["relation_type"], "cause")
        self.assertEqual(relation["status"], "pending")
        self.assertEqual(relation["evidence"], "原文依据")
        self.assertNotIn("self", [edge["id"] for edge in view["edges"]])


class ConceptAlignmentTestCase(ConceptDbTestCase):
    def _create_source_graph(self, title: str, content: str):
        source = repository.get_or_create_source(
            canonical_key=f"fixture:{title}", title=title, source_type="text", source_name=title,
        )
        version = repository.create_version(
            source_id=source["id"], content_hash=f"hash:{title}",
            original_filename=f"{title}.txt", parsed_content=content, parse_status="ready",
        )
        graph_id = repository.create_graph(
            title=title, graph_type="markdown", raw_content=content,
            source_id=source["id"], source_version_id=version["id"],
        )
        return source, version, graph_id

    def _add_global_pair_and_source_relation(self, graph_id, content, quote, *, relation_type="related"):
        start = content.index(quote)
        from_concept = repository.create_concept("关系端点甲")
        to_concept = repository.create_concept("关系端点乙")
        from_node = repository.add_node(graph_id, "关系端点甲")
        to_node = repository.add_node(graph_id, "关系端点乙")
        repository.update_node(from_node, concept_id=from_concept)
        repository.update_node(to_node, concept_id=to_concept)
        relation_id = repository.add_graph_relation(
            graph_id, from_node, to_node, relation_type, True,
            evidence=[{"quote": quote, "start": start, "end": start + len(quote), "valid": True}],
            review_status="confirmed",
        )
        link_id = repository.create_concept_link(
            from_concept, to_concept, "related", 0.82,
            "系统生成的概念相似度，不是原文证据", source="rule", status="confirmed",
        )
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 0, "text": content, "char_start": 0, "char_end": len(content),
        }])
        return link_id, relation_id, start

    def test_concept_link_source_evidence_returns_exact_fixed_version_locator(self):
        content = "条件甲满足后，系统会启动步骤乙并记录结果。"
        quote = "条件甲满足后，系统会启动步骤乙"
        source, version, graph_id = self._create_source_graph("固定来源关系", content)
        link_id, relation_id, start = self._add_global_pair_and_source_relation(graph_id, content, quote)

        client = TestClient(app)
        response = client.get(f"/api/v1/concept-links/{link_id}/source-evidence")

        self.assertEqual(response.status_code, 200)
        payload = response.json()["data"]
        self.assertEqual(payload["status"], "found")
        evidence = payload["items"][0]
        self.assertEqual(evidence["relation_id"], relation_id)
        self.assertEqual(evidence["source_id"], source["id"])
        self.assertEqual(evidence["source_version_id"], version["id"])
        self.assertEqual((evidence["quote"], evidence["start"], evidence["end"]),
                         (quote, start, start + len(quote)))
        self.assertEqual(evidence["locator_status"], "exact")
        self.assertIsNotNone(evidence["chunk_id"])

    def test_chapter_relation_source_evidence_maps_child_offsets_to_parent_version(self):
        content = "前言。\n\n条件甲满足后，系统会启动步骤乙。\n\n附录。"
        quote = "条件甲满足后，系统会启动步骤乙"
        source, version, parent_graph = self._create_source_graph("章节来源", content)
        child_text = content[content.index(quote):content.index(quote) + len(quote)]
        child_graph = repository.create_graph(
            title="章节关系", graph_type="markdown", raw_content=child_text,
            parent_graph_id=parent_graph,
        )
        self.assertTrue(bind_chapter_source(child_graph, content.index(quote), content.index(quote) + len(quote)))
        link_id, relation_id, local_start = self._add_global_pair_and_source_relation(child_graph, child_text, quote)
        self.assertEqual(local_start, 0)

        evidence = repository.list_concept_link_source_evidence(link_id)

        self.assertEqual(len(evidence), 1)
        self.assertEqual(evidence[0]["relation_id"], relation_id)
        self.assertEqual(evidence[0]["source_version_id"], version["id"])
        self.assertEqual(evidence[0]["start"], content.index(quote))
        self.assertEqual(evidence[0]["end"], content.index(quote) + len(quote))

    def test_concept_link_source_evidence_rejects_unrelated_type_and_invalid_quote(self):
        content = "系统介绍了关系端点甲，也介绍了关系端点乙，但没有说明二者的关系。"
        source, version, graph_id = self._create_source_graph("没有关系证据", content)
        from_concept = repository.create_concept("关系端点甲")
        to_concept = repository.create_concept("关系端点乙")
        from_node = repository.add_node(graph_id, "关系端点甲")
        to_node = repository.add_node(graph_id, "关系端点乙")
        repository.update_node(from_node, concept_id=from_concept)
        repository.update_node(to_node, concept_id=to_concept)
        repository.add_graph_relation(
            graph_id, from_node, to_node, "cause", True,
            evidence=[{"quote": "条件甲导致步骤乙", "start": 0, "end": 8, "valid": False}],
            review_status="confirmed",
        )
        link_id = repository.create_concept_link(
            from_concept, to_concept, "contrast", 0.82,
            "相似度候选", source="rule", status="confirmed",
        )

        self.assertEqual(repository.list_concept_link_source_evidence(link_id), [])

    def test_directional_link_requires_matching_directed_source_relation(self):
        content = "条件甲满足后，系统会启动步骤乙。"
        quote = "条件甲满足后，系统会启动步骤乙"
        source, version, graph_id = self._create_source_graph("方向不匹配", content)
        from_concept = repository.create_concept("关系端点甲")
        to_concept = repository.create_concept("关系端点乙")
        from_node = repository.add_node(graph_id, "关系端点甲")
        to_node = repository.add_node(graph_id, "关系端点乙")
        repository.update_node(from_node, concept_id=from_concept)
        repository.update_node(to_node, concept_id=to_concept)
        start = content.index(quote)
        evidence = [{"quote": quote, "start": start, "end": start + len(quote), "valid": True}]
        repository.add_graph_relation(
            graph_id, from_node, to_node, "cause", False, evidence=evidence,
            review_status="confirmed",
        )
        repository.add_graph_relation(
            graph_id, to_node, from_node, "cause", True, evidence=evidence,
            review_status="confirmed",
        )
        link_id = repository.create_concept_link(
            from_concept, to_concept, "cause", 0.82,
            "合成方向候选", source="embedding_similarity", status="pending",
        )
        repository.save_content_chunks(graph_id, [{
            "chunk_index": 0, "text": content, "char_start": 0, "char_end": len(content),
        }])

        self.assertEqual(repository.list_concept_link_source_evidence(link_id), [])

    def test_concept_mentions_include_fixed_source_identity(self):
        graph = repository.create_graph(
            title="版本绑定的脉络",
            graph_type="markdown",
            source_id="source-fixture",
            source_version_id="source-version-fixture",
        )
        repository.add_node(graph, "证据定位概念", note="隔离测试中的提及")
        align_graph_nodes(graph)
        concept = repository.list_concepts()[0]

        client = TestClient(app)
        detail = client.get(f"/api/v1/concepts/{concept['id']}").json()["data"]

        self.assertEqual(len(detail["mentions"]), 1)
        mention = detail["mentions"][0]
        self.assertEqual(mention["graph_id"], graph)
        self.assertEqual(mention["source_id"], "source-fixture")
        self.assertEqual(mention["source_version_id"], "source-version-fixture")

    def test_duplicate_labels_align_to_same_concept(self):
        graph_a = repository.create_graph(title="笔记A", graph_type="markdown")
        note = "沿负梯度方向更新模型参数。"
        repository.add_node(graph_a, "梯度下降", note=note)
        graph_b = repository.create_graph(title="笔记B", graph_type="markdown")
        repository.add_node(graph_b, "梯度下降", note=note)

        first = align_graph_nodes(graph_a)
        second = align_graph_nodes(graph_b)

        self.assertEqual(first.aligned, 1)
        self.assertEqual(second.aligned, 1)
        nodes_a = {n["label"]: n for n in repository.get_nodes(graph_a)}
        nodes_b = {n["label"]: n for n in repository.get_nodes(graph_b)}
        self.assertEqual(
            nodes_a["梯度下降"]["concept_id"],
            nodes_b["梯度下降"]["concept_id"],
        )
        concept = repository.get_concept(nodes_a["梯度下降"]["concept_id"])
        self.assertEqual(concept["mention_count"], 2)

    def test_alias_alignment(self):
        note = "Gradient descent is an optimization method."
        concept_id = repository.create_concept("梯度下降", summary=note)
        repository.add_concept_alias(concept_id, "GD")
        graph = repository.create_graph(title="笔记", graph_type="markdown")
        repository.add_node(graph, "GD", note=note)

        result = align_graph_nodes(graph)
        self.assertEqual(result.aligned, 1)
        self.assertEqual(repository.get_nodes(graph)[0]["concept_id"], concept_id)

    def test_api_concept_surface_and_merge(self):
        graph = repository.create_graph(title="API概念", graph_type="markdown")
        definition = "A gradient-based method updates model parameters in the negative-gradient direction."
        winner_id = repository.create_concept("梯度下降", summary=definition)
        loser_id = repository.create_concept("负梯度更新方法", summary=definition)
        winner_node = repository.add_node(graph, "梯度下降", note=definition)
        loser_node = repository.add_node(graph, "负梯度更新方法", note=definition)
        repository.update_node(winner_node, concept_id=winner_id)
        repository.update_node(loser_node, concept_id=loser_id)

        client = TestClient(app)
        concepts = client.get("/api/v1/concepts").json()["data"]
        self.assertEqual(len(concepts), 2)
        detail = client.get(f"/api/v1/concepts/{winner_id}").json()["data"]
        self.assertGreaterEqual(len(detail["mentions"]), 1)

        preview = client.post(
            "/api/v1/concepts/merge/preview",
            json={"winner_id": winner_id, "loser_id": loser_id},
        )
        self.assertEqual(preview.status_code, 200)
        preview_token = preview.json()["data"]["preview_token"]
        merged = client.post(
            "/api/v1/concepts/merge",
            json={
                "winner_id": winner_id,
                "loser_id": loser_id,
                "preview_token": preview_token,
            },
        )
        self.assertEqual(merged.status_code, 200)
        merge_id = merged.json()["data"]["merge_id"]
        remaining = client.get("/api/v1/concepts").json()["data"]
        self.assertEqual(len(remaining), 1)
        self.assertEqual(remaining[0]["id"], winner_id)

        undone = client.post(f"/api/v1/concepts/merges/{merge_id}/undo")
        self.assertEqual(undone.status_code, 200)
        restored = client.get("/api/v1/concepts").json()["data"]
        self.assertEqual({item["id"] for item in restored}, {winner_id, loser_id})

    def test_rejected_link_stays_out_of_both_details_and_empty_path(self):
        a = repository.create_concept("起点")
        b = repository.create_concept("终点")
        link_id = repository.create_concept_link(a, b, "related", 0.95, "待审核", source="rule", status="rejected")
        repository.create_concept_link(a, b, "supports", 0.1, "低分候选", status="pending")
        client = TestClient(app)
        for concept in (a, b):
            details = client.get(f"/api/v1/concepts/{concept}").json()["data"]
            self.assertNotIn(link_id, [link["id"] for link in details["links"]])
            self.assertEqual(details["links"], [])
        path = client.get(f"/api/v1/concepts/{a}/path/{b}").json()["data"]
        self.assertEqual(path["path"], [])
        self.assertEqual(path["relations"], [])

    def test_parallel_relations_keep_ids_status_and_no_fabricated_confidence(self):
        source, _, graph = self._create_source_graph("关系样本", "甲支持乙，甲扩展乙")
        a, b = repository.create_concept("甲"), repository.create_concept("乙")
        left, right = repository.add_node(graph, "甲"), repository.add_node(graph, "乙")
        repository.update_node(left, concept_id=a)
        repository.update_node(right, concept_id=b)
        for kind, status in (("supports", "pending"), ("extends", "confirmed")):
            repository.add_graph_relation(graph, left, right, kind, True, review_status=status)
        client = TestClient(app)
        for url in ("/api/v1/galaxy", f"/api/v1/concepts/{a}"):
            links = client.get(url).json()["data"]["links"]
            self.assertEqual({(l["relation_type"], l["status"]) for l in links},
                             {("supports", "pending"), ("extends", "confirmed")})
            self.assertEqual(len({l["id"] for l in links}), 2)
            self.assertTrue(all(l.get("confidence") is None for l in links))
        repository.archive_source(source["id"])
        self.assertEqual(client.get("/api/v1/galaxy").json()["data"]["links"], [])

    def test_revising_source_removes_historical_projection_but_preserves_graph(self):
        from app.memory.repos import source_repo
        from app.memory.repos.galaxy_snapshot_repo import SnapshotConflict
        from app.services import galaxy_snapshot

        text = "# 关系\n甲关联乙。"
        source, version, graph = self._create_source_graph("历史", text)
        link_id, _, _ = self._add_global_pair_and_source_relation(graph, text, "甲关联乙")
        init_db()  # Existing installs must survive reinitialization.
        client = TestClient(app)
        original = client.get(f"/api/v1/sources/{source['id']}/versions/{version['id']}/content").json()["data"]
        self.assertEqual(original["version"]["structure"]["chapters"][0]["title"], "关系")
        before = galaxy_snapshot.legacy_galaxy()
        self.assertEqual(len(before["links"]), 2)
        self.assertEqual(len(before["concepts"]), 2)
        self.assertFalse(repository.get_graph(graph)["excluded_from_galaxy"])
        source_repo.append_revision(source["id"], version["id"], "新版不再提及", kind="edit")
        after = galaxy_snapshot.legacy_galaxy()
        self.assertEqual(after["concepts"], [])
        self.assertEqual(after["links"], [])
        self.assertEqual(after["coverage"]["concepts_total"], 0)
        self.assertEqual(after["totals"]["stored_concepts"], 2)
        self.assertEqual(after["totals"]["outdated_graph_count"], 1)
        from app.memory.repos.domain_refresh_repo import capture_domain_input
        from app.memory.database import get_connection
        from contextlib import closing

        with closing(get_connection()) as conn:
            conn.execute("BEGIN")
            inputs = capture_domain_input(conn, database_path=self.db_path)
            self.assertFalse(inputs.concepts)
            self.assertFalse(inputs.links)
        self.assertEqual(galaxy_snapshot.page_concepts(after["snapshot"])["items"], [])
        self.assertGreater(after["snapshot"]["semantic_revision"], before["snapshot"]["semantic_revision"])
        with self.assertRaises(SnapshotConflict):
            galaxy_snapshot.page_concepts(before["snapshot"])
        for concept in before["concepts"]:
            detail = client.get(f"/api/v1/concepts/{concept['id']}").json()["data"]
            self.assertEqual(detail["links"], [])
            self.assertEqual(detail["mentions"], [])
            self.assertEqual(detail["concept"]["mention_count"], 0)
            same = client.get(f"/api/v1/concepts/{concept['id']}/path/{concept['id']}").json()["data"]
            self.assertEqual(same["path"], [])
        self.assertFalse(repository.list_concept_link_source_evidence(link_id))
        saved = repository.get_graph(graph)
        self.assertTrue(saved["excluded_from_galaxy"])
        self.assertEqual(saved["source_version_id"], version["id"])
        self.assertEqual(saved["raw_content"], text)
        self.assertEqual(len(repository.list_graph_relations(graph)), 1)

    def test_automatic_link_requires_current_mentions_even_when_same_concept_returns(self):
        from app.memory.repos import concept_link_repo, source_repo
        from app.services import galaxy_snapshot

        source, version, first = self._create_source_graph("第一份资料", "甲概念")
        _, _, other = self._create_source_graph("另一份资料", "乙概念")
        a = repository.create_concept("甲概念")
        b = repository.create_concept("乙概念")

        def mention(graph, concept, label):
            node = repository.add_node(graph, label)
            repository.update_node(node, concept_id=concept)
            return {"node_id": node, "graph_id": graph, "concept_id": concept, "label": label}

        left = mention(first, a, "甲概念")
        right = mention(other, b, "乙概念")
        created = concept_link_repo.ensure_generated_concept_link(
            a, b, confidence=0.97, expected_mentions=[left, right],
        )
        self.assertTrue(created["created"])
        self.assertEqual(len(galaxy_snapshot.legacy_galaxy()["links"]), 1)
        current = source_repo.append_revision(source["id"], version["id"], "甲概念 新版", kind="edit")
        new_graph = repository.create_graph(
            title="新版", graph_type="markdown", source_id=source["id"], source_version_id=current["id"],
        )
        new_left = mention(new_graph, a, "甲概念")
        updated = galaxy_snapshot.legacy_galaxy()
        self.assertEqual(len(updated["concepts"]), 2)
        self.assertEqual(updated["links"], [])
        self.assertEqual(galaxy_snapshot.find_path(updated["snapshot"], a, b)["path"], [])
        self.assertEqual([m["graph_id"] for m in repository.list_concept_mentions(a)], [new_graph])
        self.assertEqual(next(c for c in updated["concepts"] if c["id"] == a)["mention_count"], 1)
        rechecked = concept_link_repo.ensure_generated_concept_link(
            a, b, confidence=0.97, expected_mentions=[new_left, right],
        )
        self.assertFalse(rechecked["created"])
        restored = galaxy_snapshot.legacy_galaxy()
        self.assertEqual([link["id"] for link in restored["links"]], [created["link_id"]])
        self.assertEqual(len(galaxy_snapshot.find_path(restored["snapshot"], a, b)["path"]), 2)
        repository.archive_source(source["id"])
        self.assertEqual(galaxy_snapshot.legacy_galaxy()["links"], [])

    def test_galaxy_and_knowledge_path(self):
        graph_a = repository.create_graph(title="笔记A", graph_type="markdown")
        repository.add_node(graph_a, "梯度下降", note="沿负梯度方向更新参数")
        repository.add_node(graph_a, "损失函数", note="衡量预测与真实值的差距")
        graph_b = repository.create_graph(title="笔记B", graph_type="markdown")
        repository.add_node(graph_b, "梯度下降", note="迭代更新模型参数")
        repository.add_node(graph_b, "交叉熵损失", note="分类任务常用的损失")
        align_graph_nodes(graph_a)
        align_graph_nodes(graph_b)
        # Offline shared-label suggestions score 0.55, below the default 0.6.
        # Supply a visible pending edge explicitly to exercise candidate paths.
        labels = {item["canonical_label"]: item["id"] for item in repository.list_concepts()}
        repository.create_concept_link(
            labels["损失函数"], labels["交叉熵损失"], "prerequisite", 0.82, "测试候选", status="pending",
        )

        client = TestClient(app)
        # Domain computation is an explicit action and not a side effect of GET.
        self.assertEqual(client.post("/api/v1/domains/refresh").status_code, 200)
        galaxy = client.get("/api/v1/galaxy").json()["data"]
        self.assertGreaterEqual(len(galaxy["concepts"]), 3)
        self.assertGreater(len(galaxy["links"]), 0)
        self.assertGreater(len(galaxy["domains"]), 0)
        self.assertEqual([layer["id"] for layer in galaxy["layers"]], [f"L{index}" for index in range(7)])
        self.assertEqual(galaxy["layers"][0]["status"], "visual_only")
        self.assertEqual(galaxy["layers"][3]["count"], len(galaxy["concepts"]))

        labels = {c["id"]: c["canonical_label"] for c in galaxy["concepts"]}
        start = next(cid for cid, label in labels.items() if label == "损失函数")
        end = next(cid for cid, label in labels.items() if label == "交叉熵损失")
        path = client.get(
            f"/api/v1/concepts/{start}/path/{end}"
        ).json()["data"]
        self.assertGreaterEqual(len(path["path"]), 2)
        self.assertIn("候选路径", path["explanation"])
        self.assertIn("不能视作资料已经证明", path["explanation"])

    def test_galaxy_keeps_all_relations_at_the_large_graph_target(self):
        concepts = [
            (f"scale-node-{index:05}", f"规模概念 {index:05}", "隔离星图规模样本", "scale-domain", index % 6)
            for index in range(10000)
        ]
        links = []
        for index in range(10000):
            for offset, relation_type in enumerate(("prerequisite", "causes", "supports"), start=1):
                target = (index + offset) % len(concepts)
                links.append((
                    f"scale-link-{len(links):05}",
                    f"scale-node-{index:05}",
                    f"scale-node-{target:05}",
                    relation_type,
                    0.82,
                    f"隔离证据 {index:05} → {target:05}",
                    "synthetic",
                    "confirmed",
                ))

        with sqlite3.connect(self.db_path) as conn:
            conn.executemany(
                "INSERT INTO domains(id, name, concept_count) VALUES (?, ?, ?)",
                [("scale-domain", "规模测试领域", len(concepts))],
            )
            conn.executemany(
                "INSERT INTO concepts(id, canonical_label, summary, domain_id, mention_count) "
                "VALUES (?, ?, ?, ?, ?)",
                concepts,
            )
            conn.executemany(
                "INSERT INTO concept_links "
                "(id, from_concept, to_concept, relation_type, confidence, evidence, source, status) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                links,
            )

        response = TestClient(app).get("/api/v1/galaxy")
        self.assertEqual(response.status_code, 200)
        galaxy = response.json()["data"]
        self.assertEqual(len(galaxy["concepts"]), 10000)
        self.assertEqual(len(galaxy["links"]), 30000)
        self.assertEqual(galaxy["layers"][4]["count"], 30000)
        self.assertEqual(len({link["id"] for link in galaxy["links"]}), 30000)

    def test_delete_concept_and_link(self):
        graph_a = repository.create_graph(title="删除A", graph_type="markdown")
        repository.add_node(graph_a, "梯度下降", note="优化算法")
        repository.add_node(graph_a, "损失函数", note="衡量误差")
        graph_b = repository.create_graph(title="删除B", graph_type="markdown")
        repository.add_node(graph_b, "梯度下降", note="迭代更新")
        repository.add_node(graph_b, "交叉熵损失", note="分类损失")
        align_graph_nodes(graph_a)
        align_graph_nodes(graph_b)

        client = TestClient(app)
        links = client.get("/api/v1/concept-links").json()["data"]
        self.assertGreater(len(links), 0)
        link_id = links[0]["id"]
        deleted_link = client.delete(f"/api/v1/concept-links/{link_id}")
        self.assertEqual(deleted_link.status_code, 200)
        remaining = client.get("/api/v1/concept-links").json()["data"]
        self.assertNotIn(link_id, [item["id"] for item in remaining])

        concept_id = client.get("/api/v1/concepts").json()["data"][0]["id"]
        deleted_concept = client.delete(f"/api/v1/concepts/{concept_id}")
        self.assertEqual(deleted_concept.status_code, 200)
        concepts = client.get("/api/v1/concepts").json()["data"]
        self.assertNotIn(concept_id, [item["id"] for item in concepts])

    def test_golden_set_shape(self):
        path = pathlib.Path(__file__).parent / "fixtures" / "disambiguation_golden.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual(len(data["merge_pairs"]), 50)
        self.assertEqual(len(data["split_pairs"]), 50)
        for pair in data["merge_pairs"] + data["split_pairs"]:
            self.assertTrue(pair["a"].strip())
            self.assertTrue(pair["b"].strip())


if __name__ == "__main__":
    unittest.main()
