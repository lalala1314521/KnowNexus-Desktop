"""Regression tests for review-cycle identity and legacy-session safety."""

import os
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db
from app.services import review as review_service
from app.web.server import app


class ReviewCycleTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self.original_db_path = config.DATABASE_PATH
        config.DATABASE_PATH = self.db_path
        init_db()
        review_service._sessions.clear()
        self.client = TestClient(app)

    def tearDown(self):
        review_service._sessions.clear()
        config.DATABASE_PATH = self.original_db_path
        try:
            os.remove(self.db_path)
        except OSError:
            pass

    def _seed_review(self) -> str:
        graph_id = repository.create_graph(title="周期隔离测试", graph_type="markdown")
        node_id = repository.add_node(graph_id, "测试概念", note="周期测试说明")
        quiz_id = repository.add_quiz_question(
            graph_id, node_id, "什么是测试概念？", "周期测试说明"
        )
        return repository.ensure_review(graph_id, node_id, quiz_id)

    def _history_count(self, review_id: str) -> int:
        with sqlite3.connect(self.db_path) as connection:
            row = connection.execute(
                "SELECT COUNT(*) FROM review_history WHERE review_progress_id = ?",
                (review_id,),
            ).fetchone()
        return int(row[0])

    def test_new_cycle_can_be_scored_and_session_survives_cache_reset(self):
        review_id = self._seed_review()
        first_session = review_service.create_review_session(mode="flashcard", count=1)
        first_item = first_session["items"][0]
        self.assertEqual(first_item["review_id"], review_id)
        first_cycle = first_item["cycle_id"]

        first_result = review_service.submit_session_item(
            first_session["id"], first_item["id"],
            {"item_id": first_item["id"], "rating": 2},
        )
        self.assertTrue(first_result["persisted"])
        self.assertEqual(self._history_count(review_id), 1)
        next_cycle = repository.get_review(review_id)["cycle_id"]
        self.assertNotEqual(first_cycle, next_cycle)

        review_service._sessions.clear()
        restored = review_service.get_session(first_session["id"])
        self.assertEqual(restored["items"][0]["cycle_id"], first_cycle)
        replay = review_service.submit_session_item(
            first_session["id"], first_item["id"],
            {"item_id": first_item["id"], "rating": 3},
        )
        self.assertTrue(replay["persisted"])
        self.assertEqual(self._history_count(review_id), 1)

        with sqlite3.connect(self.db_path) as connection:
            connection.execute(
                "UPDATE review_progress SET due_at = ? WHERE id = ?",
                ((datetime.now() - timedelta(seconds=1)).isoformat(), review_id),
            )
        second_session = review_service.create_review_session(mode="flashcard", count=1)
        second_item = second_session["items"][0]
        self.assertEqual(second_item["review_id"], review_id)
        self.assertEqual(second_item["cycle_id"], next_cycle)
        second_result = review_service.submit_session_item(
            second_session["id"], second_item["id"],
            {"item_id": second_item["id"], "rating": 3},
        )
        self.assertTrue(second_result["persisted"])
        self.assertEqual(repository.get_review(review_id)["repetitions"], 2)
        self.assertEqual(self._history_count(review_id), 2)

    def test_concurrent_replay_writes_one_history_for_one_cycle(self):
        review_id = self._seed_review()
        cycle_id = repository.get_review(review_id)["cycle_id"]
        with ThreadPoolExecutor(max_workers=8) as executor:
            results = list(executor.map(
                lambda _: review_service._submit_review_result(review_id, 2, cycle_id),
                range(8),
            ))
        self.assertTrue(all(persisted for persisted, _ in results))
        self.assertEqual(sum(recorded for _, recorded in results), 1)
        self.assertEqual(repository.get_review(review_id)["repetitions"], 1)
        self.assertEqual(self._history_count(review_id), 1)

    def test_direct_endpoint_accepts_cycle_and_replays_only_that_cycle(self):
        review_id = self._seed_review()
        first_cycle = repository.get_review(review_id)["cycle_id"]
        first = self.client.post(
            f"/api/v1/review/{review_id}",
            json={"rating": 2, "cycle_id": first_cycle},
        )
        replay = self.client.post(
            f"/api/v1/review/{review_id}",
            json={"rating": 3, "cycle_id": first_cycle},
        )
        self.assertEqual(first.status_code, 200)
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(self._history_count(review_id), 1)

        second_cycle = repository.get_review(review_id)["cycle_id"]
        second = self.client.post(
            f"/api/v1/review/{review_id}",
            json={"rating": 3, "cycle_id": second_cycle},
        )
        self.assertEqual(second.status_code, 200)
        self.assertEqual(self._history_count(review_id), 2)

    def test_unkeyed_legacy_endpoint_accepts_next_due_cycle(self):
        review_id = self._seed_review()
        first = self.client.post(
            f"/api/v1/review/{review_id}", json={"rating": 2}
        )
        self.assertEqual(first.status_code, 200)
        self.assertEqual(self._history_count(review_id), 1)
        repetitions_after_first = repository.get_review(review_id)["repetitions"]
        duplicate = self.client.post(
            f"/api/v1/review/{review_id}", json={"rating": 3}
        )
        self.assertEqual(duplicate.status_code, 200)
        self.assertEqual(repository.get_review(review_id)["repetitions"], repetitions_after_first)
        self.assertEqual(self._history_count(review_id), 1)

        with sqlite3.connect(self.db_path) as connection:
            connection.execute(
                "UPDATE review_progress SET due_at = ? WHERE id = ?",
                ((datetime.now() - timedelta(seconds=1)).isoformat(), review_id),
            )
        second = self.client.post(
            f"/api/v1/review/{review_id}", json={"rating": 3}
        )
        self.assertEqual(second.status_code, 200)
        self.assertEqual(self._history_count(review_id), 2)

    def test_legacy_session_with_later_history_returns_conflict(self):
        review_id = self._seed_review()
        created_at = (datetime.now() - timedelta(minutes=1)).isoformat()
        legacy_session = {
            "id": "legacy-session",
            "mode": "flashcard",
            "created_at": created_at,
            "items": [{
                "id": "legacy-item",
                "type": "flashcard",
                "review_id": review_id,
                "prompt": "问题",
                "answer": "答案",
            }],
        }
        repository.save_review_session(legacy_session)
        self.assertTrue(review_service.submit_review(review_id, 2))

        response = self.client.post(
            f"/api/v1/review/session/{legacy_session['id']}/answer",
            json={"response": {"item_id": "legacy-item", "rating": 3}},
        )
        self.assertEqual(response.status_code, 409)
        self.assertIn("过期", response.json()["error"])
        self.assertEqual(repository.get_review(review_id)["repetitions"], 1)
        self.assertEqual(self._history_count(review_id), 1)

    def test_timestamp_comparison_keeps_subseconds_and_rejects_ambiguous_second(self):
        review_id = self._seed_review()
        with sqlite3.connect(self.db_path) as connection:
            connection.execute(
                """INSERT INTO review_history
                   (id, review_progress_id, rating, reviewed_at)
                   VALUES (?, ?, ?, ?)""",
                ("precise-history", review_id, 2, "2026-09-27T10:30:00.123457"),
            )
        self.assertTrue(repository.has_review_history_after(
            review_id, "2026-09-27T10:30:00.123456"
        ))

        with sqlite3.connect(self.db_path) as connection:
            connection.execute(
                """INSERT INTO review_history
                   (id, review_progress_id, rating, reviewed_at)
                   VALUES (?, ?, ?, ?)""",
                ("second-precision-history", review_id, 2, "2026-09-27T10:30:00"),
            )
        self.assertTrue(repository.has_review_history_after(
            review_id, "2026-09-27T10:30:00.999999"
        ))
        self.assertTrue(repository.has_review_history_after(
            review_id, "2026-09-27T10:30:00"
        ))

    def test_migration_keeps_legacy_history_and_assigns_active_cycle(self):
        fd, legacy_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        try:
            with sqlite3.connect(legacy_path) as connection:
                connection.executescript("""
                    CREATE TABLE review_progress (
                        id TEXT PRIMARY KEY, graph_id TEXT, node_id TEXT, quiz_id TEXT,
                        status TEXT, repetitions INTEGER, interval_days INTEGER,
                        ease_factor REAL, difficulty REAL, stability REAL,
                        retrievability REAL, due_at TEXT, last_reviewed_at TEXT,
                        updated_at TEXT
                    );
                    CREATE TABLE review_history (
                        id TEXT PRIMARY KEY, concept_id TEXT, review_progress_id TEXT,
                        rating INTEGER, retrievability REAL, stability REAL,
                        difficulty REAL, reviewed_at TEXT
                    );
                    INSERT INTO review_progress
                        (id, status, repetitions, interval_days, ease_factor,
                         difficulty, stability, retrievability, due_at)
                    VALUES ('legacy-review', 'review', 1, 4, 2.5, 5, 1, 0.9,
                            '2026-09-27T10:00:00');
                    INSERT INTO review_history
                        (id, review_progress_id, rating, reviewed_at)
                    VALUES ('legacy-history', 'legacy-review', 2, '2026-09-26T10:00:00');
                """)

            config.DATABASE_PATH = legacy_path
            init_db()
            row = repository.get_review("legacy-review")
            self.assertTrue(row["cycle_id"])
            with sqlite3.connect(legacy_path) as connection:
                old_history = connection.execute(
                    "SELECT cycle_id FROM review_history WHERE id = 'legacy-history'"
                ).fetchone()
                index = connection.execute(
                    "SELECT sql FROM sqlite_master WHERE type='index' AND name='idx_review_history_cycle'"
                ).fetchone()
            self.assertIsNone(old_history[0])
            self.assertIn("review_progress_id, cycle_id", index[0])
        finally:
            config.DATABASE_PATH = self.db_path
            try:
                os.remove(legacy_path)
            except OSError:
                pass


if __name__ == "__main__":
    unittest.main()
