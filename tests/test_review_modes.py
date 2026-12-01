"""FSRS scheduling, multi-mode review sessions, and daily brief tests."""

import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services.concept_alignment import align_graph_nodes
from app.web.server import app


class ReviewModesTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self._original_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)

    def tearDown(self):
        config.DATABASE_PATH = self._original_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def _seed_review(self):
        graph_id = repository.create_graph(title="复习概念", graph_type="markdown")
        node_id = repository.add_node(graph_id, "过拟合", note="训练好测试差")
        align_graph_nodes(graph_id)
        quiz_id = repository.add_quiz_question(
            graph_id, node_id, "什么是过拟合？", "训练好测试差",
        )
        return repository.ensure_review(graph_id, node_id, quiz_id)

    def _seed_structured_review(self):
        graph_id = repository.create_graph(title="结构化回忆图", graph_type="markdown")
        for label in ("核心概念", "关系方向", "适用条件", "反例边界", "应用场景"):
            repository.add_node(graph_id, label, note=f"关于{label}的真实节点")
        align_graph_nodes(graph_id)

    def test_fsrs_review_and_history(self):
        from app.services.review import submit_review
        review_id = self._seed_review()
        before = repository.get_due_review(limit=10)
        self.assertEqual(before[0]["id"], review_id)
        graph_id = before[0]["graph_id"]
        self.assertTrue(submit_review(review_id, 3))

        rows = repository.get_due_review(limit=10)
        self.assertNotIn(review_id, [row["id"] for row in rows])
        node = repository.get_nodes(graph_id)[0]
        concept_id = node["concept_id"]
        history = repository.list_review_history(concept_id)
        self.assertGreaterEqual(len(history), 1)
        mastery = repository.get_concept_mastery()
        self.assertGreaterEqual(mastery[concept_id]["retrievability"], 0)

    def test_session_and_brief_api(self):
        self._seed_review()
        brief = self.client.get("/api/v1/review/brief").json()["data"]
        self.assertGreaterEqual(brief["due_count"], 1)
        self.assertTrue(brief["narrative"])

        session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "flashcard", "count": 3},
        ).json()["data"]
        self.assertEqual(session["mode"], "flashcard")
        item = session["items"][0]
        answer = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {"item_id": item["id"], "rating": 3}},
        ).json()["data"]
        self.assertTrue(answer["feedback"])

    def test_session_survives_memory_cache_reset(self):
        from app.services import review as review_service

        self._seed_review()
        session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "feynman", "count": 1},
        ).json()["data"]
        review_service._sessions.clear()
        restored = self.client.get(f"/api/v1/review/session/{session['id']}").json()["data"]
        self.assertEqual(restored["id"], session["id"])
        self.assertEqual(restored["items"][0]["id"], session["items"][0]["id"])

    def test_understanding_answer_then_rating_is_idempotent(self):
        self._seed_review()
        session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "feynman", "count": 1},
        ).json()["data"]
        item = session["items"][0]

        answered = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {"item_id": item["id"], "text": "我先解释核心机制和条件。"}},
        ).json()["data"]
        self.assertFalse(answered["persisted"])
        self.assertEqual(answered["evaluation"]["status"], "not_evaluated")
        self.assertNotIn("%", answered["feedback"])

        rated = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {"item_id": item["id"], "text": "我先解释核心机制和条件。", "rating": 2}},
        ).json()["data"]
        self.assertTrue(rated["persisted"])

        repeated = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {"item_id": item["id"], "text": "重复请求", "rating": 3}},
        ).json()["data"]
        self.assertTrue(repeated["persisted"])
        concept_id = repository.get_review(item["review_id"])["concept_id"]
        self.assertEqual(len(repository.list_review_history(concept_id)), 1)

    def test_offline_feedback_uses_explicit_rubric_without_lexical_score(self):
        from app.services.review import submit_session_item

        self._seed_review()
        session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "feynman", "count": 1},
        ).json()["data"]
        item = session["items"][0]
        result = submit_session_item(
            session["id"],
            item["id"],
            {"item_id": item["id"], "text": "我理解它解决训练和测试表现不一致的问题。"},
        )
        self.assertEqual(result["evaluation"]["method"], "self_check")
        self.assertEqual(result["evaluation"]["status"], "not_evaluated")
        self.assertIn("成立条件或限制", result["feedback"])
        self.assertNotIn("%", result["feedback"])

    def test_semantic_feedback_accepts_structured_llm_rubric(self):
        from app.services.review import submit_session_item

        self._seed_review()
        session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "feynman", "count": 1},
        ).json()["data"]
        item = session["items"][0]

        class FakeLlm:
            def invoke(self, _messages):
                return SimpleNamespace(content=(
                    '{"status":"evaluated","summary":"解释抓住了核心问题。",'
                    '"strengths":["指出训练与测试差异"],'
                    '"gaps":["缺少成立条件"],'
                    '"next_step":"补充一个防止过拟合的策略。",'
                    '"confidence":"high"}'
                ))

        result = submit_session_item(
            session["id"],
            item["id"],
            {"item_id": item["id"], "text": "我理解它描述训练集和测试集表现的差异。"},
            llm=FakeLlm(),
        )
        self.assertEqual(result["evaluation"]["method"], "llm_rubric")
        self.assertEqual(result["evaluation"]["status"], "evaluated")
        self.assertIn("缺少成立条件", result["feedback"])
        self.assertEqual(result["evaluation"]["confidence"], "high")

    def test_concurrent_review_submission_has_one_transition(self):
        from app.services.review import submit_review

        review_id = self._seed_review()
        with ThreadPoolExecutor(max_workers=8) as executor:
            results = list(executor.map(lambda _: submit_review(review_id, 2), range(8)))

        self.assertTrue(all(results))
        row = repository.get_review(review_id)
        self.assertEqual(row["repetitions"], 1)
        self.assertEqual(len(repository.list_review_history(row["concept_id"])), 1)

    def test_all_modes_build(self):
        self._seed_review()
        for mode in (
            "flashcard", "graph_recall", "matching",
            "feynman", "socratic", "cross_doc",
        ):
            session = self.client.post(
                "/api/v1/review/session",
                json={"mode": mode, "count": 2},
            ).json()["data"]
            self.assertTrue(session["items"])

    def test_structured_modes_evaluate_answers_and_pairs(self):
        self._seed_structured_review()

        graph_session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "graph_recall", "count": 1},
        ).json()["data"]
        graph_item = graph_session["items"][0]
        self.assertEqual(graph_item["type"], "graph_recall")
        self.assertTrue(all(target.get("cycle_id") for target in graph_item["review_targets"]))
        answers = graph_item["answer"]
        graph_result = self.client.post(
            f"/api/v1/review/session/{graph_session['id']}/answer",
            json={"response": {"item_id": graph_item["id"], "answers": answers}},
        ).json()["data"]
        self.assertIn("图回忆：答对", graph_result["feedback"])
        self.assertEqual(graph_result["evaluation"]["status"], "evaluated")

        matching_session = self.client.post(
            "/api/v1/review/session",
            json={"mode": "matching", "count": 3},
        ).json()["data"]
        matching_item = matching_session["items"][0]
        self.assertEqual(matching_item["type"], "matching")
        self.assertTrue(all(target.get("cycle_id") for target in matching_item["review_targets"]))
        pairs = {pair["concept_id"]: pair["right"] for pair in matching_item["pairs"]}
        matching_result = self.client.post(
            f"/api/v1/review/session/{matching_session['id']}/answer",
            json={"response": {"item_id": matching_item["id"], "pairs": pairs}},
        ).json()["data"]
        self.assertIn("连线题：答对", matching_result["feedback"])
        self.assertEqual(matching_result["evaluation"]["status"], "evaluated")

    def test_graph_recall_self_rating_writes_each_target_once(self):
        from app.services import review as review_service

        self._seed_structured_review()
        session = self.client.post(
            "/api/v1/review/session", json={"mode": "graph_recall", "count": 1},
        ).json()["data"]
        item = session["items"][0]
        target_concepts = [target["concept_id"] for target in item["review_targets"]]
        self.assertTrue(all(target.get("concept_label") for target in item["review_targets"]))
        first = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {"item_id": item["id"], "answers": item["answer"], "rating": 2}},
        ).json()["data"]
        self.assertEqual(first["review_target_count"], len(target_concepts))
        self.assertEqual(first["review_persisted_count"], len(target_concepts))
        self.assertEqual(first["newly_persisted_count"], len(target_concepts))
        repetitions = [repository.get_review(target["review_id"])["repetitions"] for target in item["review_targets"]]

        repeated = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {"item_id": item["id"], "answers": item["answer"], "rating": 3}},
        ).json()["data"]
        self.assertTrue(repeated["persisted"])
        self.assertEqual(repeated["newly_persisted_count"], 0)
        self.assertEqual(
            [repository.get_review(target["review_id"])["repetitions"] for target in item["review_targets"]],
            repetitions,
        )
        for concept_id in target_concepts:
            self.assertEqual(len(repository.list_review_history(concept_id)), 1)

    def test_matching_uses_stable_concept_ids_and_persists_history(self):
        self._seed_structured_review()
        session = self.client.post(
            "/api/v1/review/session", json={"mode": "matching", "count": 3},
        ).json()["data"]
        item = session["items"][0]
        self.assertTrue(all(pair.get("concept_id") for pair in item["pairs"]))
        self.assertTrue(all(target.get("concept_label") and target.get("graph_title") for target in item["review_targets"]))
        result = self.client.post(
            f"/api/v1/review/session/{session['id']}/answer",
            json={"response": {
                "item_id": item["id"],
                "pairs": {pair["concept_id"]: pair["right"] for pair in item["pairs"]},
                "rating": 2,
            }},
        ).json()["data"]
        self.assertEqual(result["review_target_count"], len(item["pairs"]))
        self.assertEqual(result["review_persisted_count"], len(item["pairs"]))
        for target in item["review_targets"]:
            concept_id = repository.get_review(target["review_id"])["concept_id"]
            self.assertEqual(len(repository.list_review_history(concept_id)), 1)

    def test_structured_rating_retries_only_pending_targets(self):
        from app.services import review as review_service

        self._seed_structured_review()
        session = self.client.post(
            "/api/v1/review/session", json={"mode": "graph_recall", "count": 1},
        ).json()["data"]
        item = session["items"][0]
        original_submit = review_service._submit_review_result
        attempted = []

        def fail_first(review_id, rating, cycle_id=None):
            attempted.append(review_id)
            if len(attempted) == 1:
                return False, False
            return original_submit(review_id, rating, cycle_id=cycle_id)

        with patch.object(review_service, "_submit_review_result", side_effect=fail_first):
            first = review_service.submit_session_item(
                session["id"], item["id"],
                {"item_id": item["id"], "answers": item["answer"], "rating": 2},
            )
            self.assertFalse(first["persisted"])
            self.assertEqual(first["review_pending_count"], 1)

        def track_retry(review_id, rating, cycle_id=None):
            attempted.append(review_id)
            return original_submit(review_id, rating, cycle_id=cycle_id)

        with patch.object(review_service, "_submit_review_result", side_effect=track_retry):
            retry = review_service.submit_session_item(
                session["id"], item["id"],
                {"item_id": item["id"], "answers": item["answer"], "rating": 2},
            )
        self.assertTrue(retry["persisted"])
        self.assertEqual(retry["review_pending_count"], 0)
        target_ids = {target["review_id"] for target in item["review_targets"]}
        self.assertEqual(len(attempted), len(target_ids) + 1)
        for target in item["review_targets"]:
            concept_id = repository.get_review(target["review_id"])["concept_id"]
            self.assertEqual(len(repository.list_review_history(concept_id)), 1)

    def test_cross_document_practice_requires_two_real_source_graphs(self):
        from app.services.review import create_review_session

        graph_a = repository.create_graph(title="资料甲", graph_type="markdown")
        node_a = repository.add_node(graph_a, "概念甲", note="资料甲中的证据和解释")
        graph_b = repository.create_graph(title="资料乙", graph_type="markdown")
        node_b = repository.add_node(graph_b, "概念乙", note="资料乙中的证据和解释")
        align_graph_nodes(graph_a)
        align_graph_nodes(graph_b)
        concept_a = repository.get_nodes(graph_a)[0]["concept_id"]
        concept_b = repository.get_nodes(graph_b)[0]["concept_id"]
        repository.create_concept_link(
            concept_a, concept_b, relation_type="supports", confidence=0.9,
            evidence="资料甲中的条件支持资料乙中的结论", status="accepted",
        )

        session = create_review_session(mode="cross_doc", count=1)
        item = session["items"][0]
        self.assertEqual(item["type"], "cross_doc")
        self.assertTrue(all(target.get("cycle_id") for target in item["review_targets"]))
        self.assertIn("资料甲", item["prompt"])
        self.assertIn("资料乙", item["prompt"])
        self.assertEqual(len({target["graph_id"] for target in item["review_targets"]}), 2)

        same_graph = repository.create_graph(title="同一资料", graph_type="markdown")
        repository.add_node(same_graph, "同图概念一", note="一")
        repository.add_node(same_graph, "同图概念二", note="二")
        align_graph_nodes(same_graph)
        nodes = {node["label"]: node for node in repository.get_nodes(same_graph)}
        repository.create_concept_link(
            nodes["同图概念一"]["concept_id"], nodes["同图概念二"]["concept_id"],
            relation_type="related", confidence=0.9, evidence="同图关系", status="accepted",
        )
        refreshed = create_review_session(mode="cross_doc", count=4)
        self.assertTrue(refreshed["items"])
        for candidate in refreshed["items"]:
            self.assertEqual(
                len({target["graph_id"] for target in candidate["review_targets"]}),
                len(candidate["review_targets"]),
            )


if __name__ == "__main__":
    unittest.main()
