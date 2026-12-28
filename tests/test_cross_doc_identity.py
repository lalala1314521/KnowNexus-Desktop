"""Isolated cross-document review contracts for stable concept identities."""

from __future__ import annotations

import importlib
import importlib.util
import os
import unittest
import uuid
from unittest.mock import patch


if importlib.util.find_spec("app.services.review") is None:
    raise unittest.SkipTest(
        "app.services.review 已随独立复习板块下线，跨文档概念身份由 "
        "test_concept_merge_identity 与 test_galaxy_consistency_closure 覆盖"
    )

if os.environ.get("CODEX_ISOLATED_TEST_RUNNER") != "cross-doc-identity-2026-10-24":
    raise unittest.SkipTest(
        "cross-document identity contracts require their dedicated guarded runner"
    )

import test_concept_identity_isolated as _identity_fixture

if _identity_fixture.ISOLATION_READY is not True:
    raise RuntimeError("cross-document contracts require the shared isolated concept fixture first")

from app.memory import database, repository

review = importlib.import_module("app.services.review")

ISOLATION_READY = True
config = _identity_fixture.config


class CrossDocIdentityTests(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_database_path = config.DATABASE_PATH
        root = _identity_fixture._isolation_root
        if root is None:
            raise RuntimeError("shared concept fixture has already been cleaned up")
        self.database_path = root / f"{self._testMethodName}-{uuid.uuid4().hex}.sqlite3"
        self.addCleanup(setattr, config, "DATABASE_PATH", self._previous_database_path)
        config.DATABASE_PATH = str(self.database_path)
        database.init_db()

        previous_sessions = dict(review._sessions)
        review._sessions.clear()
        self.addCleanup(self._restore_sessions, previous_sessions)

    @staticmethod
    def _restore_sessions(previous: dict) -> None:
        review._sessions.clear()
        review._sessions.update(previous)

    @staticmethod
    def _create_source_concept(
        concept_id: str,
        graph_title: str,
        label: str,
        summary: str,
        *,
        node_note: str,
    ) -> dict[str, str]:
        created_id = repository.create_concept(
            label,
            summary=summary,
            concept_id=concept_id,
            distinct_meaning=True,
        )
        graph_id = repository.create_graph(title=graph_title, graph_type="markdown")
        node_id = repository.add_node(graph_id, label, note=node_note)

        conn = database.get_connection(str(config.DATABASE_PATH))
        try:
            cursor = conn.execute(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ? AND graph_id = ?",
                (created_id, node_id, graph_id),
            )
            if cursor.rowcount != 1:
                raise AssertionError("synthetic source node was not bound to its concept ID")
            conn.commit()
        finally:
            conn.close()
        return {
            "concept_id": created_id,
            "graph_id": graph_id,
            "node_id": node_id,
        }

    @staticmethod
    def _truncated_summary(summary: str) -> str:
        normalized = " ".join(summary.split())
        return normalized[:159] + "…" if len(normalized) > 160 else normalized

    def _assert_session_roundtrip(self, session: dict) -> dict:
        stored = repository.get_review_session(session["id"])
        self.assertEqual(stored, session)
        review._sessions.pop(session["id"], None)
        restored = review.get_session(session["id"])
        self.assertEqual(restored, stored)
        return restored

    def test_confirmed_homonyms_keep_endpoint_ids_definitions_and_targets(self):
        left_summary = "  左端定义：只用于解释甲概念的机制与边界。\n" + ("左端补充条件。 " * 18)
        right_summary = "右端定义：只用于解释乙概念的依据与边界。\n\t" + ("右端补充条件。 " * 18)
        left = self._create_source_concept(
            "cross-left-concept",
            "同名资料标题",
            "同名概念",
            left_summary,
            node_note="节点注释不应代替概念定义甲。",
        )
        right = self._create_source_concept(
            "cross-right-concept",
            "同名资料标题",
            "同名概念",
            right_summary,
            node_note="节点注释不应代替概念定义乙。",
        )
        self.assertNotEqual(left["concept_id"], right["concept_id"])
        self.assertNotEqual(left["graph_id"], right["graph_id"])

        relation_id = repository.create_concept_link(
            left["concept_id"],
            right["concept_id"],
            relation_type="supports",
            confidence=0.95,
            evidence="",
            status="confirmed",
        )
        session = review.create_review_session(mode="cross_doc", count=1)
        self.assertEqual(session["mode"], "cross_doc")
        self.assertEqual(len(session["items"]), 1)
        item = session["items"][0]
        meta = item["meta"]

        self.assertEqual(meta["from_concept"], left["concept_id"])
        self.assertEqual(meta["to_concept"], right["concept_id"])
        self.assertEqual(meta["concept_ids"], [left["concept_id"], right["concept_id"]])
        self.assertEqual(meta["relation_id"], relation_id)
        self.assertEqual(meta["relation_status"], "confirmed")
        endpoints = meta["endpoint_context"]
        self.assertEqual(
            [endpoint["concept_id"] for endpoint in endpoints],
            [left["concept_id"], right["concept_id"]],
        )
        self.assertEqual(
            [endpoint["graph_id"] for endpoint in endpoints],
            [left["graph_id"], right["graph_id"]],
        )
        self.assertEqual(
            [endpoint["node_id"] for endpoint in endpoints],
            [left["node_id"], right["node_id"]],
        )
        self.assertEqual(
            [endpoint["graph_title"] for endpoint in endpoints],
            ["同名资料标题", "同名资料标题"],
        )
        expected_summaries = [
            self._truncated_summary(left_summary),
            self._truncated_summary(right_summary),
        ]
        self.assertEqual(
            [endpoint["summary"] for endpoint in endpoints], expected_summaries
        )
        self.assertTrue(all(len(summary) <= 160 for summary in expected_summaries))

        for endpoint, expected_summary in zip(endpoints, expected_summaries):
            self.assertIn(f"资料 ID：{endpoint['graph_id']}", item["prompt"])
            self.assertIn(f"概念 ID：{endpoint['concept_id']}", item["prompt"])
            self.assertIn(f"概念说明：{expected_summary}", item["prompt"])
        self.assertIn("关系状态已确认", item["prompt"])
        self.assertIn("材料未给出的内容请明确指出", item["prompt"])
        self.assertIn("未提供关系依据", item["answer"])
        self.assertNotIn("通过关系边关联", item["answer"])
        confirmed_evaluation = review._evaluate_response(
            item,
            {"text": "材料依据不足，不能确认关系或补造应用。"},
            llm=None,
        )
        self.assertEqual(confirmed_evaluation["method"], "self_check")
        self.assertEqual(confirmed_evaluation["status"], "not_evaluated")
        self.assertIn("缺失时明确说明", confirmed_evaluation["feedback"])
        self.assertIn("不能补造", confirmed_evaluation["feedback"])

        targets = item["review_targets"]
        self.assertEqual(
            [(target["concept_id"], target["graph_id"], target["node_id"]) for target in targets],
            [
                (left["concept_id"], left["graph_id"], left["node_id"]),
                (right["concept_id"], right["graph_id"], right["node_id"]),
            ],
        )
        restored = self._assert_session_roundtrip(session)
        restored_item = restored["items"][0]
        self.assertEqual(restored_item["meta"], meta)
        self.assertEqual(restored_item["review_targets"], targets)

    def test_pending_and_legacy_accepted_links_remain_candidates_after_session_load(self):
        left_pending = self._create_source_concept(
            "pending-left-concept",
            "资料甲",
            "待核对甲端",
            "甲端的独立含义。",
            node_note="甲端来源摘录。",
        )
        right_pending = self._create_source_concept(
            "pending-right-concept",
            "资料乙",
            "待核对乙端",
            "乙端的独立含义。",
            node_note="乙端来源摘录。",
        )
        pending_evidence = "候选线索甲：尚无材料核对。"
        pending_id = repository.create_concept_link(
            left_pending["concept_id"],
            right_pending["concept_id"],
            relation_type="supports",
            confidence=0.95,
            evidence=pending_evidence,
            status="pending",
        )

        left_legacy = self._create_source_concept(
            "legacy-left-concept",
            "资料丙",
            "旧标签甲端",
            "丙端的独立含义。",
            node_note="丙端来源摘录。",
        )
        right_legacy = self._create_source_concept(
            "legacy-right-concept",
            "资料丁",
            "旧标签乙端",
            "丁端的独立含义。",
            node_note="丁端来源摘录。",
        )
        legacy_evidence = "旧系统关系说明：仍待人工核验。"
        legacy_id = repository.create_concept_link(
            left_legacy["concept_id"],
            right_legacy["concept_id"],
            relation_type="related",
            confidence=0.90,
            evidence=legacy_evidence,
            status="accepted",
        )

        session = review.create_review_session(mode="cross_doc", count=2)
        self.assertEqual(session["mode"], "cross_doc")
        self.assertEqual(len(session["items"]), 2)
        restored = self._assert_session_roundtrip(session)
        items_by_relation = {
            item["meta"]["relation_id"]: item for item in restored["items"]
        }
        self.assertEqual(set(items_by_relation), {pending_id, legacy_id})

        expected = {
            pending_id: ("pending", pending_evidence),
            legacy_id: ("accepted", legacy_evidence),
        }
        for relation_id, (relation_status, evidence) in expected.items():
            item = items_by_relation[relation_id]
            self.assertEqual(item["meta"]["relation_id"], relation_id)
            self.assertEqual(item["meta"]["relation_status"], relation_status)
            self.assertEqual(len(item["meta"]["endpoint_context"]), 2)
            self.assertIn("待核对关联", item["prompt"])
            self.assertIn("尚未确认为知识关系", item["prompt"])
            self.assertIn("证据不足时请明确说明", item["prompt"])
            self.assertNotIn("关系状态已确认", item["prompt"])
            self.assertIn("审核要点", item["answer"])
            self.assertIn("证据不足是允许的结论", item["answer"])
            self.assertIn("候选线索（非确认结论）", item["answer"])
            self.assertIn(evidence, item["answer"])
            self.assertNotIn("通过关系边关联", item["answer"])
            candidate_evaluation = review._evaluate_response(
                item,
                {"text": "材料依据不足，关系是否成立仍待核对。"},
                llm=None,
            )
            self.assertEqual(candidate_evaluation["method"], "self_check")
            self.assertEqual(candidate_evaluation["status"], "not_evaluated")
            self.assertIn("证据不足", candidate_evaluation["feedback"])
            self.assertIn("不推定关系已确认", candidate_evaluation["feedback"])
            self.assertTrue(item["review_targets"])
            restored_item = next(
                entry for entry in restored["items"]
                if entry["meta"]["relation_id"] == relation_id
            )
            original_item = next(
                entry for entry in session["items"]
                if entry["meta"]["relation_id"] == relation_id
            )
            self.assertEqual(restored_item["review_targets"], original_item["review_targets"])

        existing_concept_id = left_pending["concept_id"]
        missing_link = {
            "id": "dangling-cross-doc-link",
            "from_concept": existing_concept_id,
            "to_concept": "missing-concept-id",
            "relation_type": "supports",
            "confidence": 0.99,
            "evidence": "must not become a review target",
            "status": "confirmed",
        }
        with (
            patch.object(repository, "list_concept_links", return_value=[missing_link]),
            patch.object(
                review,
                "_concept_review_target",
                wraps=review._concept_review_target,
            ) as create_target,
        ):
            self.assertEqual(review._cross_doc_items(count=1), [])
        create_target.assert_not_called()


if not ISOLATION_READY:
    raise RuntimeError("cross-document test isolation did not finish before application imports")
