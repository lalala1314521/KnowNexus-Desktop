"""Replay-safe generated side effects over fresh, isolated SQLite databases."""

from __future__ import annotations

import importlib.abc
import ipaddress
import os
import socket
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch


_ISOLATION_ENV = {
    "PYTHON_DOTENV_DISABLED": "1",
    "EMBEDDING_PROVIDER": "ngram",
    "SEMANTIC_ALIGN_ENABLED": "0",
    "CONCEPT_LLM_DISAMBIGUATION": "0",
    "DEEPSEEK_API_KEY": "",
    "MOONSHOT_API_KEY": "",
    "OPENAI_API_KEY": "",
    "OPENAI_COMPATIBLE_API_KEY": "",
    "ANTHROPIC_API_KEY": "",
    "GOOGLE_API_KEY": "",
    "GEMINI_API_KEY": "",
    "COHERE_API_KEY": "",
    "QWEN_API_KEY": "",
    "DASHSCOPE_API_KEY": "",
    "TAVILY_API_KEY": "",
    "MODEL_VAULT_KEY": "",
    "OPEN_METEO_API_KEY": "",
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
}

_CONFIG_PROVIDER_KEY_FIELDS = (
    "DEEPSEEK_API_KEY",
    "MOONSHOT_API_KEY",
    "OPENAI_API_KEY",
    "OPENAI_COMPATIBLE_API_KEY",
    "ANTHROPIC_API_KEY",
    "GOOGLE_API_KEY",
    "GEMINI_API_KEY",
    "COHERE_API_KEY",
    "QWEN_API_KEY",
    "DASHSCOPE_API_KEY",
    "TAVILY_API_KEY",
    "MODEL_VAULT_KEY",
    "OPEN_METEO_API_KEY",
)


class _BlockModelImports(importlib.abc.MetaPathFinder):
    _blocked = (
        "torch",
        "transformers",
        "sentence_transformers",
        "langchain_deepseek",
        "langchain_openai",
        "openai",
        "anthropic",
        "cohere",
    )

    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == prefix or fullname.startswith(prefix + ".") for prefix in self._blocked):
            raise ImportError(f"model import blocked by generated-posteffects isolation: {fullname}")
        return None


class GenerationPostEffectsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import dotenv

        cls._env_patch = patch.dict(os.environ, _ISOLATION_ENV, clear=False)
        cls._env_patch.start()
        cls._original_load_dotenv = dotenv.load_dotenv
        dotenv.load_dotenv = lambda *args, **kwargs: False
        cls._import_guard = _BlockModelImports()
        __import__("sys").meta_path.insert(0, cls._import_guard)
        cls._original_connect = socket.socket.connect
        cls._original_connect_ex = socket.socket.connect_ex

        def guarded_connect(sock, address):
            host = address[0] if isinstance(address, tuple) and address else str(address)
            try:
                allowed = ipaddress.ip_address(host).is_loopback
            except ValueError:
                allowed = host.lower() == "localhost"
            if not allowed:
                raise AssertionError(f"non-loopback network access blocked: {host}")
            return cls._original_connect(sock, address)

        def guarded_connect_ex(sock, address):
            try:
                guarded_connect(sock, address)
                return 0
            except OSError:
                return 1

        cls._socket_patch = patch.object(socket.socket, "connect", guarded_connect)
        cls._connect_ex_patch = patch.object(socket.socket, "connect_ex", guarded_connect_ex)
        cls._socket_patch.start()
        cls._connect_ex_patch.start()

        from app.config import config
        from app.memory.database import init_db

        cls.config = config
        cls._baseline_config = {
            "DATABASE_PATH": config.DATABASE_PATH,
            "EMBEDDING_PROVIDER": config.EMBEDDING_PROVIDER,
            "SEMANTIC_ALIGN_ENABLED": config.SEMANTIC_ALIGN_ENABLED,
            "CONCEPT_LLM_DISAMBIGUATION": config.CONCEPT_LLM_DISAMBIGUATION,
            "DEEPSEEK_API_KEY": config.DEEPSEEK_API_KEY,
            "MOONSHOT_API_KEY": config.MOONSHOT_API_KEY,
            "TAVILY_API_KEY": config.TAVILY_API_KEY,
            "MODEL_VAULT_KEY": config.MODEL_VAULT_KEY,
            "OPEN_METEO_API_KEY": config.OPEN_METEO_API_KEY,
        }
        for name in _CONFIG_PROVIDER_KEY_FIELDS:
            if hasattr(config, name):
                cls._baseline_config.setdefault(name, getattr(config, name))
                setattr(config, name, "")
        config.EMBEDDING_PROVIDER = "ngram"
        config.SEMANTIC_ALIGN_ENABLED = False
        config.CONCEPT_LLM_DISAMBIGUATION = False
        config.DEEPSEEK_API_KEY = ""
        config.MOONSHOT_API_KEY = ""
        config.TAVILY_API_KEY = ""
        config.MODEL_VAULT_KEY = ""
        config.OPEN_METEO_API_KEY = ""
        cls.init_db = staticmethod(init_db)

    @classmethod
    def tearDownClass(cls):
        import sys
        import dotenv

        cls._socket_patch.stop()
        cls._connect_ex_patch.stop()
        if cls._import_guard in sys.meta_path:
            sys.meta_path.remove(cls._import_guard)
        dotenv.load_dotenv = cls._original_load_dotenv
        for name, value in cls._baseline_config.items():
            setattr(cls.config, name, value)
        cls._env_patch.stop()

    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="lca-generation-posteffects-")
        self._database_path = os.path.join(self._temp.name, "isolated.sqlite3")
        self._prior_database_path = self.config.DATABASE_PATH
        self.config.DATABASE_PATH = self._database_path
        self.init_db()

    def tearDown(self):
        self.config.DATABASE_PATH = self._prior_database_path
        self._temp.cleanup()

    def _graph(self, title: str) -> str:
        from app.memory import repository

        return repository.create_graph(title=title, graph_type="markdown")

    def _node(self, graph_id: str, label: str, note: str = "", **kwargs) -> str:
        from app.memory import repository

        return repository.add_node(graph_id, label, note=note, **kwargs)

    def _query(self, sql: str, params: tuple = ()) -> list[dict]:
        from app.memory.database import get_connection
        from app.memory.repos import graph_repo

        conn = get_connection()
        try:
            return [dict(row) for row in conn.execute(sql, params).fetchall()]
        finally:
            conn.close()

    def _persisted_core_fixture(self):
        """Build a real synthetic persisted job/core manifest using a test-only manual marker.

        This fixture validates repository owner fencing and receipt transactions. Its explicit
        ``mark_core_saved`` call is not evidence that every production generation entry point
        automatically records the core marker.
        """
        import hashlib
        import uuid

        from app.memory.database import get_connection
        from app.memory.repos import generation_job_repo, graph_repo, source_repo
        from app.memory.repos.generation_phase_repo import mark_core_saved
        from app.services.jobs import begin_generation_commit, job_context

        job_id = uuid.uuid4().hex
        owner_token = uuid.uuid4().hex
        runtime_id = uuid.uuid4().hex
        text = "Synthetic persisted core used only for phase transaction tests."
        original = b"synthetic immutable source bytes for phase transaction fixture"
        payload = {"content": text, "auto_link": False}
        generation_job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=1,
            payload=payload,
            title="Synthetic persisted phase job",
            timeout_seconds=180,
            attempt=1,
            retry_of=None,
            runtime_id=runtime_id,
            path=self._database_path,
        )
        claimed = generation_job_repo.claim_job(
            job_id,
            attempt=1,
            owner_token=owner_token,
            runtime_id=runtime_id,
            path=self._database_path,
        )
        if not claimed:
            raise AssertionError("synthetic persisted job could not be claimed")
        source = source_repo.get_or_create_source(
            canonical_key=f"test:posteffects-phase:{job_id}",
            title="Synthetic persisted source",
            source_type="PDF",
            source_name="synthetic-phase.pdf",
        )
        version = source_repo.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(original).hexdigest(),
            original_filename="synthetic-phase.pdf",
            mime_type="application/pdf",
            original_size=len(original),
            parsed_content=text,
            parse_status="ready",
        )
        job = {
            **claimed,
            "id": job_id,
            "payload": payload,
            "status": "running",
            "_persisted": True,
            "_owner_token": owner_token,
            "_runtime_id": runtime_id,
            "_database_path": self._database_path,
        }
        node_id = uuid.uuid4().hex[:12]
        node = {
            "id": node_id,
            "label": "Synthetic phase concept",
            "note": "A fixed synthetic node for owner-fence tests.",
            "node_type": "concept",
            "parent_id": None,
            "related_nodes": [],
            "order_index": 0,
            "created_by": "agent",
            "relation_type": "related",
            "relation_status": "pending",
            "evidence": "",
        }
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "",
            "key_points": [],
            "sources": [{"source_id": source["id"], "source_version_id": version["id"]}],
            "quality_issues": [],
        }
        with job_context(job):
            begin_generation_commit(job)
            graph_id = graph_repo.create_graph(
                title="Synthetic persisted phase graph",
                description="Synthetic repository fixture only",
                graph_type="mermaid",
                mermaid_code="graph TD\n    A[Synthetic phase concept]",
                markdown_outline="# Synthetic persisted graph",
                raw_content=text,
                source_type="PDF",
                source_name="synthetic-phase.pdf",
                source_id=str(source["id"]),
                source_version_id=str(version["id"]),
            )
            graph_repo.save_graph_structure(graph_id, [node], [], contract)
            # Explicit test marker keeps this fixture scoped to repository phase behavior.
            mark_core_saved(job, graph_id, (), save_kind="generated")
        if not job.get("_core_manifest_sha256") or graph_id not in job.get("_core_manifest_graph_ids", frozenset()):
            raise AssertionError("synthetic core manifest was not verified for the current owner")
        with closing(get_connection(self._database_path)) as conn:
            saved = conn.execute(
                "SELECT save_completed, persisted_graph_id FROM generation_jobs WHERE job_id = ?",
                (job_id,),
            ).fetchone()
        if not saved or not saved["save_completed"] or saved["persisted_graph_id"] != graph_id:
            raise AssertionError("synthetic persisted core mapping or marker is incomplete")
        return job, graph_id, node_id

    def test_persisted_expired_owner_rejects_generated_effect_without_rows(self):
        import time

        from app.memory.database import get_connection
        from app.memory.repos.generation_phase_repo import JobOwnerError
        from app.memory.repos.memory_repo import ensure_generated_memory_snapshot

        job, graph_id, _node_id = self._persisted_core_fixture()
        conn = get_connection(self._database_path)
        try:
            conn.execute(
                "UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?",
                (time.time() - 5, job["id"]),
            )
            conn.commit()
        finally:
            conn.close()

        with self.assertRaises(JobOwnerError):
            ensure_generated_memory_snapshot(
                graph_id,
                "Synthetic summary must not be written by an expired owner.",
                ["synthetic point"],
                {
                    "input_sha256": "synthetic-expired-owner-input-v1",
                    "prompt_version": "fixture-only/v1",
                    "model_fingerprint": "stub-not-run",
                },
                job=job,
            )
        self.assertEqual(
            self._query("SELECT id FROM memory_snapshots WHERE graph_id = ?", (graph_id,)),
            [],
        )

    def test_persisted_quiz_effect_rolls_back_when_real_phase_receipt_fails(self):
        import hashlib
        import sqlite3

        from app.memory.database import get_connection
        from app.memory.repos import graph_repo
        from app.memory.repos.generation_phase_repo import begin_phase, list_phases, complete_phase
        from app.memory.repos.review_repo import ensure_generated_quiz_review

        job, graph_id, node_id = self._persisted_core_fixture()
        node = next(item for item in graph_repo.get_nodes(graph_id) if item["id"] == node_id)
        input_sha = hashlib.sha256(b"synthetic quiz phase receipt failure v1").hexdigest()
        phase = begin_phase(job, graph_id, "quiz", input_sha, version=1)
        self.assertEqual(phase["status"], "running")

        conn = get_connection(self._database_path)
        try:
            conn.execute(
                """CREATE TRIGGER reject_synthetic_quiz_receipt
                   BEFORE UPDATE OF status ON generation_job_phases
                   WHEN NEW.phase_key = 'quiz' AND NEW.status = 'done'
                   BEGIN SELECT RAISE(ABORT, 'synthetic receipt rejection'); END"""
            )
            conn.commit()
        finally:
            conn.close()

        effect = None
        conn = get_connection(self._database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            effect = ensure_generated_quiz_review(
                graph_id,
                node_id,
                "fixture-quiz-spec/v1",
                "Synthetic question",
                "Synthetic answer",
                expected_node=node,
                job=job,
                conn=conn,
            )
            self.assertTrue(effect["quiz_created"])
            self.assertTrue(effect["review_created"])
            self.assertEqual(
                conn.execute(
                    "SELECT COUNT(*) FROM quiz_questions WHERE graph_id = ? AND node_id = ?",
                    (graph_id, node_id),
                ).fetchone()[0],
                1,
            )
            with self.assertRaisesRegex(sqlite3.IntegrityError, "synthetic receipt rejection"):
                complete_phase(
                    job,
                    graph_id,
                    "quiz",
                    input_sha,
                    1,
                    {"quiz_id": effect["quiz_id"], "review_id": effect["review_id"]},
                    conn=conn,
                )
        except BaseException:
            if conn.in_transaction:
                conn.rollback()
            raise
        finally:
            conn.close()

        self.assertEqual(
            self._query("SELECT id FROM quiz_questions WHERE graph_id = ? AND node_id = ?", (graph_id, node_id)),
            [],
        )
        self.assertEqual(
            self._query("SELECT id FROM review_progress WHERE graph_id = ? AND node_id = ?", (graph_id, node_id)),
            [],
        )
        receipts = list_phases(job["id"], self._database_path)
        self.assertEqual(len(receipts), 1)
        self.assertEqual(receipts[0]["status"], "running")

    def test_persisted_quiz_effect_and_receipt_replay_preserve_review_state(self):
        import hashlib
        import uuid

        from app.memory.database import get_connection
        from app.memory.repos.generation_phase_repo import begin_phase, complete_phase, list_phases
        from app.memory.repos.review_repo import ensure_generated_quiz_review

        job, graph_id, node_id = self._persisted_core_fixture()
        from app.memory.repos import graph_repo
        node = next(item for item in graph_repo.get_nodes(graph_id) if item["id"] == node_id)
        input_sha = hashlib.sha256(b"synthetic quiz phase replay v1").hexdigest()
        phase = begin_phase(job, graph_id, "quiz", input_sha, version=1)
        self.assertEqual(phase["status"], "running")

        conn = get_connection(self._database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            first = ensure_generated_quiz_review(
                graph_id,
                node_id,
                "fixture-quiz-spec/replay-v1",
                "Synthetic replay question",
                "Synthetic replay answer",
                expected_node=node,
                job=job,
                conn=conn,
            )
            first_receipt = complete_phase(
                job,
                graph_id,
                "quiz",
                input_sha,
                1,
                {"quiz_id": first["quiz_id"], "review_id": first["review_id"]},
                conn=conn,
            )
            conn.commit()
        except BaseException:
            if conn.in_transaction:
                conn.rollback()
            raise
        finally:
            conn.close()

        cycle_id = self._query(
            "SELECT cycle_id FROM review_progress WHERE id = ?", (first["review_id"],)
        )[0]["cycle_id"]
        history_id = uuid.uuid4().hex
        conn = get_connection(self._database_path)
        try:
            conn.execute(
                """UPDATE review_progress
                   SET status = 'reviewing', repetitions = 4, interval_days = 9,
                       ease_factor = 2.35, due_at = '2099-01-01T00:00:00',
                       last_reviewed_at = '2026-10-03T10:00:00', updated_at = '2026-10-03T10:00:00'
                   WHERE id = ?""",
                (first["review_id"],),
            )
            conn.execute(
                """INSERT INTO review_history
                   (id, review_progress_id, cycle_id, rating, retrievability, stability, difficulty)
                   VALUES (?, ?, ?, 4, 0.75, 8.0, 6.5)""",
                (history_id, first["review_id"], cycle_id),
            )
            conn.commit()
        finally:
            conn.close()
        before_review = self._query(
            """SELECT status, repetitions, interval_days, ease_factor, due_at,
                      last_reviewed_at, updated_at, cycle_id
               FROM review_progress WHERE id = ?""",
            (first["review_id"],),
        )[0]
        before_history = self._query(
            "SELECT id, cycle_id, rating FROM review_history WHERE review_progress_id = ?",
            (first["review_id"],),
        )

        replay_phase = begin_phase(job, graph_id, "quiz", input_sha, version=1)
        self.assertEqual(replay_phase["status"], "done")
        conn = get_connection(self._database_path)
        try:
            conn.execute("BEGIN IMMEDIATE")
            replay = ensure_generated_quiz_review(
                graph_id,
                node_id,
                "fixture-quiz-spec/replay-v1",
                "Synthetic replay question",
                "Synthetic replay answer",
                expected_node=node,
                job=job,
                conn=conn,
            )
            replay_receipt = complete_phase(
                job,
                graph_id,
                "quiz",
                input_sha,
                1,
                {"quiz_id": replay["quiz_id"], "review_id": replay["review_id"]},
                conn=conn,
            )
            conn.commit()
        except BaseException:
            if conn.in_transaction:
                conn.rollback()
            raise
        finally:
            conn.close()

        after_review = self._query(
            """SELECT status, repetitions, interval_days, ease_factor, due_at,
                      last_reviewed_at, updated_at, cycle_id
               FROM review_progress WHERE id = ?""",
            (first["review_id"],),
        )[0]
        after_history = self._query(
            "SELECT id, cycle_id, rating FROM review_history WHERE review_progress_id = ?",
            (first["review_id"],),
        )
        self.assertEqual(first_receipt["status"], "done")
        self.assertEqual(replay_receipt["status"], "done")
        self.assertEqual(replay["quiz_id"], first["quiz_id"])
        self.assertEqual(replay["review_id"], first["review_id"])
        self.assertFalse(replay["quiz_created"])
        self.assertFalse(replay["review_created"])
        self.assertEqual(after_review, before_review)
        self.assertEqual(after_history, before_history)
        self.assertEqual(
            self._query("SELECT id FROM quiz_questions WHERE graph_id = ? AND node_id = ?", (graph_id, node_id)),
            [{"id": first["quiz_id"]}],
        )
        self.assertEqual(
            self._query("SELECT id FROM review_progress WHERE graph_id = ? AND node_id = ?", (graph_id, node_id)),
            [{"id": first["review_id"]}],
        )
        receipts = list_phases(job["id"], self._database_path)
        self.assertEqual(len(receipts), 1)
        self.assertEqual(receipts[0]["status"], "done")

    def test_alignment_replay_skips_matching_and_does_not_increment(self):
        from app.services import concept_alignment
        from app.memory.repos.concept_repo import ALIGNMENT_POLICY_VERSION

        graph_id = self._graph("alignment replay")
        node_id = self._node(graph_id, "一次性概念", "用于检查重放计数")
        first = concept_alignment.align_graph_nodes(graph_id)
        bound = next(node for node in __import__("app.memory", fromlist=["repository"]).repository.get_nodes(graph_id) if node["id"] == node_id)
        concept_id = bound["concept_id"]

        with patch.object(concept_alignment, "_mention_vector", side_effect=AssertionError("bound mention must not be rematched")):
            second = concept_alignment.align_graph_nodes(graph_id)

        concept = self._query("SELECT mention_count FROM concepts WHERE id = ?", (concept_id,))[0]
        ledger = self._query(
            """SELECT graph_id, node_id, policy_version, semantic_sha256, concept_id, new_concept
               FROM generation_alignment_mentions WHERE graph_id = ? AND node_id = ?""",
            (graph_id, node_id),
        )
        self.assertEqual(first.aligned, 1)
        self.assertEqual(second.aligned, 1)
        self.assertEqual(concept["mention_count"], 1)
        self.assertEqual(len(ledger), 1)
        self.assertEqual(ledger[0]["policy_version"], ALIGNMENT_POLICY_VERSION)
        self.assertEqual(ledger[0]["concept_id"], concept_id)
        self.assertEqual(ledger[0]["new_concept"], 1)

    def test_concurrent_new_mentions_share_one_concept_without_lost_counts(self):
        from app.services.concept_alignment import _match_concept, align_graph_nodes

        graph_a = self._graph("parallel alignment A")
        graph_b = self._graph("parallel alignment B")
        node_a = self._node(graph_a, "并发同名概念", "相同的合成说明")
        node_b = self._node(graph_b, "并发同名概念", "相同的合成说明")
        start = threading.Barrier(2)

        selected = threading.Event()

        def delayed_match(*args, **kwargs):
            match = _match_concept(*args, **kwargs)
            # Widen the read/write gap. Without label serialization both
            # threads can select "new" before the first INSERT commits.
            if not selected.wait(timeout=0.2):
                selected.set()
            return match

        def run(graph_id):
            start.wait(timeout=5)
            return align_graph_nodes(graph_id)

        with (
            patch("app.services.concept_alignment._match_concept", side_effect=delayed_match),
            ThreadPoolExecutor(max_workers=2) as pool,
        ):
            results = list(pool.map(run, (graph_a, graph_b)))

        concepts = self._query(
            "SELECT id, mention_count FROM concepts WHERE canonical_label = ?",
            ("并发同名概念",),
        )
        bindings = self._query(
            "SELECT graph_id, id AS node_id, concept_id FROM graph_nodes WHERE id IN (?, ?)",
            (node_a, node_b),
        )
        ledger = self._query(
            "SELECT new_concept FROM generation_alignment_mentions WHERE node_id IN (?, ?)",
            (node_a, node_b),
        )
        self.assertEqual([item.aligned for item in results], [1, 1])
        self.assertEqual(len(concepts), 1)
        self.assertEqual(concepts[0]["mention_count"], 2)
        self.assertEqual({row["concept_id"] for row in bindings}, {concepts[0]["id"]})
        self.assertEqual(sum(row["new_concept"] for row in ledger), 1)

    def test_stale_mention_candidate_is_rejected_before_any_binding(self):
        from app.memory.repos.concept_repo import GeneratedAlignmentConflict, ensure_generated_alignment

        graph_id = self._graph("stale mention candidate")
        node_id = self._node(graph_id, "原始标签", "原始说明")
        from app.memory import repository

        repository.update_node(node_id, label="已改标签")
        with self.assertRaises(GeneratedAlignmentConflict):
            ensure_generated_alignment(
                graph_id=graph_id,
                node_id=node_id,
                expected_label="原始标签",
                expected_note="原始说明",
                candidate_concept_id=None,
                summary="原始说明",
                embedding=[1.0, 0.0],
            )
        self.assertIsNone(repository.get_nodes(graph_id)[0]["concept_id"])
        self.assertEqual(self._query("SELECT id FROM concepts"), [])
        self.assertEqual(self._query("SELECT node_id FROM generation_alignment_mentions"), [])

    def test_alignment_ledger_failure_rolls_back_concept_alias_and_node(self):
        from app.memory.database import get_connection
        from app.memory.repos.concept_repo import ensure_generated_alignment

        graph_id = self._graph("alignment rollback")
        node_id = self._node(graph_id, "回滚概念", "触发器会拒绝ledger")
        conn = get_connection()
        try:
            conn.execute(
                """CREATE TRIGGER fail_alignment_ledger BEFORE INSERT ON generation_alignment_mentions
                   BEGIN SELECT RAISE(ABORT, 'synthetic ledger failure'); END"""
            )
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(sqlite3.IntegrityError):
            ensure_generated_alignment(
                graph_id=graph_id,
                node_id=node_id,
                expected_label="回滚概念",
                expected_note="触发器会拒绝ledger",
                candidate_concept_id=None,
                summary="触发器会拒绝ledger",
                embedding=[1.0, 0.0],
            )
        self.assertEqual(self._query("SELECT id FROM concepts"), [])
        self.assertEqual(self._query("SELECT id FROM concept_aliases"), [])
        self.assertEqual(self._query("SELECT node_id FROM generation_alignment_mentions"), [])
        self.assertIsNone(__import__("app.memory", fromlist=["repository"]).repository.get_nodes(graph_id)[0]["concept_id"])

    def test_concept_link_candidate_budget_includes_existing_rows_on_replay(self):
        from app.memory import repository
        from app.memory.database import get_connection
        from app.memory.repos.concept_link_repo import ensure_generated_concept_link
        from app.services import concept_alignment

        source_graph = self._graph("bounded concept-link source")
        source_node = self._node(source_graph, "共同候选源")
        source_concept = repository.create_concept("共同候选源概念", summary="源概念释义")
        targets: list[tuple[str, str]] = []
        for index in range(5):
            target_graph = self._graph(f"bounded concept-link target {index:02d}")
            target_node = self._node(target_graph, f"目标节点 {index:02d}")
            target_concept = repository.create_concept(f"目标概念 {index:02d}", summary=f"目标释义 {index:02d}")
            targets.append((target_node, target_concept))

        conn = get_connection()
        try:
            conn.execute(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ?",
                (source_concept, source_node),
            )
            conn.executemany(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ?",
                [(concept_id, node_id) for node_id, concept_id in targets],
            )
            conn.commit()
        finally:
            conn.close()

        def vector(label, summary):
            return concept_alignment.ConceptVector(
                [1.0, 0.0], space_id="concept-space/v1/verified/" + "a" * 64,
                representation_sha256=concept_alignment.concept_representation_sha256(label, summary),
            )

        prior_limit = self.config.MAX_CONCEPT_LINKS_PER_GRAPH
        self.config.MAX_CONCEPT_LINKS_PER_GRAPH = 2
        try:
            with patch.object(concept_alignment, "encode_concept_representation", side_effect=vector):
                aligned = repository.get_nodes(source_graph)
                prepared = concept_alignment.prepare_concept_link_candidates(source_graph, aligned)
                self.assertEqual(len(prepared["candidates"]), 2)
                self.assertEqual(
                    prepared["input_sha256"],
                    concept_alignment.prepare_concept_link_candidates(source_graph, aligned)["input_sha256"],
                )
                first = prepared["candidates"][0]
                self.assertEqual(first["source"], "embedding_similarity")
                existing = ensure_generated_concept_link(
                    first["from_concept"],
                    first["to_concept"],
                    relation_type=first["relation_type"],
                    confidence=first["confidence"],
                    evidence=first["evidence"],
                    source=first["source"],
                    status=first["status"],
                )
                self.assertTrue(existing["created"])

                first_run = concept_alignment.align_graph_nodes(source_graph)
                replay = concept_alignment.align_graph_nodes(source_graph)
        finally:
            self.config.MAX_CONCEPT_LINKS_PER_GRAPH = prior_limit

        rows = self._query(
            "SELECT from_concept, to_concept FROM concept_links WHERE relation_type = 'related'"
        )
        self.assertEqual(len(rows), 2)
        self.assertEqual(len(first_run.new_links), 1)
        self.assertEqual(len(replay.new_links), 0)

    def test_explicit_alignment_job_rejects_switched_database_before_matching(self):
        from app.memory import repository
        from app.services import concept_alignment
        from app.services import jobs

        graph_id = self._graph("alignment database fence")
        node_id = self._node(graph_id, "不应跨库匹配")
        wrong_path = os.path.join(self._temp.name, "different.sqlite3")
        job = {
            "_persisted": True,
            "_database_path": wrong_path,
            "id": "synthetic-job",
            "attempt": 1,
            "_owner_token": "synthetic-owner",
            "_runtime_id": "synthetic-runtime",
        }
        with patch.object(jobs, "ensure_job_active"), \
                patch.object(concept_alignment, "_mention_vector", side_effect=AssertionError("must fail before model/vector work")):
            with self.assertRaisesRegex(RuntimeError, "database differs"):
                concept_alignment.align_graph_nodes(graph_id, job=job)
        bound = next(node for node in repository.get_nodes(graph_id) if node["id"] == node_id)
        self.assertIsNone(bound["concept_id"])

    def test_prepared_concept_link_candidates_reject_stale_endpoint(self):
        from app.memory import repository
        from app.memory.database import get_connection
        from app.services import concept_alignment

        source_graph = self._graph("stale concept-link source")
        source_node = self._node(source_graph, "固定源标签")
        target_graph = self._graph("stale concept-link target")
        target_node = self._node(target_graph, "固定目标标签")
        source_concept = repository.create_concept("固定源概念")
        target_concept = repository.create_concept("固定目标概念")
        conn = get_connection()
        try:
            conn.executemany(
                "UPDATE graph_nodes SET concept_id = ? WHERE id = ?",
                [(source_concept, source_node), (target_concept, target_node)],
            )
            conn.commit()
        finally:
            conn.close()

        with patch.object(concept_alignment, "_mention_vector", return_value=[1.0, 0.0]), \
                patch.object(concept_alignment, "cosine_similarity", return_value=1.0):
            prepared = concept_alignment.prepare_concept_link_candidates(
                source_graph, repository.get_nodes(source_graph)
            )
            self.assertEqual(len(prepared["candidates"]), 1)
            repository.update_node(target_node, label="候选形成后已变化")
            changed = concept_alignment.prepare_concept_link_candidates(
                source_graph, repository.get_nodes(source_graph)
            )
            self.assertNotEqual(prepared["input_sha256"], changed["input_sha256"])
            with self.assertRaisesRegex(RuntimeError, "changed after candidate selection"):
                concept_alignment.apply_concept_link_candidates(prepared)
        self.assertEqual(self._query("SELECT id FROM concept_links"), [])

    def test_deleted_aligned_concept_is_not_guessed_or_recreated(self):
        from app.memory import repository
        from app.services.concept_alignment import align_graph_nodes

        graph_id = self._graph("deleted aligned concept")
        node_id = self._node(graph_id, "被删除概念", "删除后不应猜测重绑")
        first = align_graph_nodes(graph_id)
        concept_id = first.new_concepts[0]["id"]
        repository.delete_concept(concept_id)

        second = align_graph_nodes(graph_id)
        self.assertEqual(second.aligned, 0)
        self.assertTrue(any("deleted prior binding" in item for item in second.errors))
        self.assertEqual(self._query("SELECT id FROM concepts WHERE canonical_label = ?", ("被删除概念",)), [])
        ledger = self._query(
            "SELECT concept_id FROM generation_alignment_mentions WHERE graph_id = ? AND node_id = ?",
            (graph_id, node_id),
        )
        self.assertEqual(ledger, [{"concept_id": None}])

    def test_generated_concept_and_graph_links_are_idempotent(self):
        from app.memory import repository
        from app.memory.repos.concept_link_repo import ensure_generated_concept_link
        from app.memory.repos.graph_repo import ensure_generated_graph_link

        concept_a = repository.create_concept("概念链接端点甲")
        concept_b = repository.create_concept("概念链接端点乙")
        first_concept_link = ensure_generated_concept_link(
            concept_a, concept_b, evidence="合成候选证据", status="pending"
        )
        second_concept_link = ensure_generated_concept_link(
            concept_a, concept_b, evidence="不同的重放文本", status="confirmed"
        )
        stored_concept_link = self._query(
            "SELECT id, evidence, status FROM concept_links WHERE id = ?",
            (first_concept_link["link_id"],),
        )[0]

        graph_a = self._graph("link graph A")
        graph_b = self._graph("link graph B")
        node_a = self._node(graph_a, "候选端点甲")
        node_b = self._node(graph_b, "候选端点乙")
        first_graph_link = ensure_generated_graph_link(
            graph_a, node_a, graph_b, node_b,
            note="待确认候选", expected_from_label="候选端点甲", expected_to_label="候选端点乙",
        )
        second_graph_link = ensure_generated_graph_link(
            graph_a, node_a, graph_b, node_b,
            note="重放不得覆盖原文", expected_from_label="候选端点甲", expected_to_label="候选端点乙",
        )
        stored_graph_link = self._query(
            "SELECT id, note, relation_type FROM graph_links WHERE id = ?",
            (first_graph_link["link_id"],),
        )[0]

        self.assertTrue(first_concept_link["created"])
        self.assertFalse(second_concept_link["created"])
        self.assertEqual(second_concept_link["link_id"], first_concept_link["link_id"])
        self.assertEqual(stored_concept_link["evidence"], "合成候选证据")
        self.assertEqual(stored_concept_link["status"], "pending")
        self.assertTrue(first_graph_link["created"])
        self.assertFalse(second_graph_link["created"])
        self.assertEqual(second_graph_link["link_id"], first_graph_link["link_id"])
        self.assertEqual(stored_graph_link["note"], "待确认候选")
        self.assertEqual(stored_graph_link["relation_type"], "related")

    def test_prepared_auto_link_counts_existing_matches_in_the_twenty_limit(self):
        from app.memory import repository
        from app.services.graph_management import apply_auto_link_candidates, prepare_auto_link_candidates

        source_graph = self._graph("bounded auto-link source")
        source_node = self._node(source_graph, "共同自动链接标签")
        for index in range(25):
            other_graph = self._graph(f"bounded auto-link target {index:02d}")
            self._node(other_graph, "共同自动链接标签")
        source_nodes = repository.get_nodes(source_graph)
        prepared = prepare_auto_link_candidates(source_graph, source_nodes)
        self.assertEqual(len(prepared["candidates"]), 20)
        self.assertEqual(
            prepared["input_sha256"],
            prepare_auto_link_candidates(source_graph, source_nodes)["input_sha256"],
        )

        first = prepared["candidates"][0]
        repository.create_link(
            source_graph,
            source_node,
            first["to_graph_id"],
            first["to_node_id"],
            relation_type=first["relation_type"],
            note="pre-existing candidate",
        )
        applied = apply_auto_link_candidates(prepared)
        replayed = apply_auto_link_candidates(prepared)
        rows = self._query(
            "SELECT from_node_id, to_node_id FROM graph_links WHERE from_graph_id = ?",
            (source_graph,),
        )
        self.assertEqual(applied["candidate_count"], 20)
        self.assertEqual(applied["created_count"], 19)
        self.assertEqual(replayed["created_count"], 0)
        self.assertEqual(len(rows), 20)

    def test_prepared_auto_link_fails_closed_on_digest_or_endpoint_change(self):
        from app.memory import repository
        from app.services.graph_management import apply_auto_link_candidates, prepare_auto_link_candidates

        source_graph = self._graph("auto-link stale source")
        source_node = self._node(source_graph, "精确匹配标签")
        target_graph = self._graph("auto-link stale target")
        target_node = self._node(target_graph, "精确匹配标签")
        prepared = prepare_auto_link_candidates(source_graph, repository.get_nodes(source_graph))
        self.assertEqual(len(prepared["candidates"]), 1)

        tampered = dict(prepared)
        tampered["candidates"] = []
        with self.assertRaisesRegex(ValueError, "digest"):
            apply_auto_link_candidates(tampered)
        repository.update_node(target_node, label="候选准备后改名")
        with self.assertRaisesRegex(ValueError, "changed after candidate selection"):
            apply_auto_link_candidates(prepared)
        self.assertEqual(self._query("SELECT id FROM graph_links"), [])

    def test_generated_memory_snapshot_uses_stable_identity_and_respects_caller_transaction(self):
        from app.memory.database import get_connection
        from app.memory.repos.memory_repo import ensure_generated_memory_snapshot

        graph_id = self._graph("memory snapshot")
        signature = {
            "input_sha256": "a" * 64,
            "prompt_sha256": "b" * 64,
            "model": "synthetic-model/v1",
            "schema_version": "memory/v1",
        }
        first = ensure_generated_memory_snapshot(graph_id, "稳定摘要", ["点甲"], signature)
        repeated = ensure_generated_memory_snapshot(graph_id, "另一个重放摘要", ["点乙"], signature)
        different_model = ensure_generated_memory_snapshot(
            graph_id, "稳定摘要", ["点甲"], {**signature, "model": "synthetic-model/v2"}
        )

        conn = get_connection()
        try:
            conn.execute("BEGIN IMMEDIATE")
            pending = ensure_generated_memory_snapshot(
                graph_id,
                "待回滚摘要",
                [],
                {**signature, "input_sha256": "c" * 64},
                conn=conn,
            )
            self.assertTrue(conn.in_transaction)
            conn.rollback()
        finally:
            conn.close()

        rows = self._query("SELECT id, summary FROM memory_snapshots WHERE graph_id = ?", (graph_id,))
        self.assertTrue(first["created"])
        self.assertFalse(repeated["created"])
        self.assertEqual(first["snapshot_id"], repeated["snapshot_id"])
        self.assertNotEqual(first["snapshot_id"], different_model["snapshot_id"])
        self.assertTrue(pending["created"])
        self.assertEqual(len(rows), 2)
        self.assertEqual(next(row["summary"] for row in rows if row["id"] == first["snapshot_id"]), "稳定摘要")

    def test_generated_quiz_and_review_rollback_together_and_repair_missing_review(self):
        from app.memory import repository
        from app.memory.database import get_connection
        from app.memory.repos.review_repo import ensure_generated_quiz_review

        graph_id = self._graph("quiz atomicity")
        node_id = self._node(graph_id, "原子练习", "合成答案", node_type="method")
        node = repository.get_nodes(graph_id)[0]
        conn = get_connection()
        try:
            conn.execute(
                """CREATE TRIGGER fail_review_insert BEFORE INSERT ON review_progress
                   BEGIN SELECT RAISE(ABORT, 'synthetic review failure'); END"""
            )
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(sqlite3.IntegrityError):
            ensure_generated_quiz_review(
                graph_id, node_id, "quiz-spec/v1", "问题", "答案",
                question_type="transfer", expected_node=node,
            )
        self.assertEqual(self._query("SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,)), [])
        self.assertEqual(self._query("SELECT id FROM review_progress WHERE graph_id = ?", (graph_id,)), [])

        conn = get_connection()
        try:
            conn.execute("DROP TRIGGER fail_review_insert")
            conn.commit()
        finally:
            conn.close()
        manual_quiz_id = repository.add_quiz_question(
            graph_id, node_id, "既有问题", "既有答案", question_type="short_answer"
        )
        repaired = ensure_generated_quiz_review(
            graph_id,
            node_id,
            "quiz-spec/v1",
            "新候选问题",
            "新候选答案",
            question_type="transfer",
            expected_node=node,
        )
        review = self._query(
            "SELECT id, cycle_id, status, due_at, repetitions FROM review_progress WHERE quiz_id = ?",
            (manual_quiz_id,),
        )
        self.assertEqual(repaired["quiz_id"], manual_quiz_id)
        self.assertFalse(repaired["quiz_created"])
        self.assertTrue(repaired["review_created"])
        self.assertEqual(len(self._query("SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,))), 1)
        self.assertEqual(len(review), 1)
        self.assertTrue(review[0]["cycle_id"])
        self.assertEqual(review[0]["status"], "new")
        self.assertEqual(review[0]["repetitions"], 0)

    def test_generated_quiz_rejects_stale_node_and_reused_key_with_new_content(self):
        from app.memory import repository
        from app.memory.repos.review_repo import GeneratedQuizConflict, ensure_generated_quiz_review

        graph_id = self._graph("quiz candidate fencing")
        node_id = self._node(graph_id, "原始出题节点", "固定依据")
        expected_node = repository.get_nodes(graph_id)[0]
        repository.update_node(node_id, label="出题后发生变化")
        with self.assertRaisesRegex(GeneratedQuizConflict, "changed after candidate selection"):
            ensure_generated_quiz_review(
                graph_id,
                node_id,
                "quiz-spec/fenced-v1",
                "问题",
                "答案",
                expected_node=expected_node,
            )
        self.assertEqual(self._query("SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,)), [])

        repository.update_node(node_id, label="原始出题节点")
        first = ensure_generated_quiz_review(
            graph_id,
            node_id,
            "quiz-spec/fenced-v1",
            "固定问题",
            "固定答案",
            expected_node=expected_node,
        )
        with self.assertRaisesRegex(GeneratedQuizConflict, "bump its spec version"):
            ensure_generated_quiz_review(
                graph_id,
                node_id,
                "quiz-spec/fenced-v1",
                "固定问题",
                "被篡改的答案",
                expected_node=expected_node,
            )
        question = self._query(
            "SELECT id, question, answer FROM quiz_questions WHERE id = ?", (first["quiz_id"],)
        )[0]
        self.assertEqual(question, {
            "id": first["quiz_id"],
            "question": "固定问题",
            "answer": "固定答案",
        })

    def test_generated_quiz_replay_preserves_review_schedule_and_history(self):
        from app.memory import repository
        from app.memory.database import get_connection
        from app.memory.repos.review_repo import ensure_generated_quiz_review

        graph_id = self._graph("quiz schedule preservation")
        node_id = self._node(graph_id, "复习排程", "已有排程不可重置")
        node = repository.get_nodes(graph_id)[0]
        first = ensure_generated_quiz_review(
            graph_id, node_id, "quiz-spec/v1", "问题", "答案", expected_node=node
        )
        cycle_id = self._query(
            "SELECT cycle_id FROM review_progress WHERE id = ?", (first["review_id"],)
        )[0]["cycle_id"]
        conn = get_connection()
        try:
            conn.execute(
                """UPDATE review_progress
                   SET status = 'reviewing', repetitions = 3, interval_days = 7,
                       due_at = '2099-01-01T00:00:00', last_reviewed_at = '2026-10-03T10:00:00'
                   WHERE id = ?""",
                (first["review_id"],),
            )
            conn.execute(
                """INSERT INTO review_history
                   (id, concept_id, review_progress_id, cycle_id, rating)
                   VALUES ('synthetic-history', NULL, ?, ?, 3)""",
                (first["review_id"], cycle_id),
            )
            conn.commit()
        finally:
            conn.close()
        second = ensure_generated_quiz_review(
            graph_id, node_id, "quiz-spec/v1", "问题", "答案", expected_node=node
        )
        row = self._query(
            "SELECT status, repetitions, interval_days, due_at, last_reviewed_at FROM review_progress WHERE id = ?",
            (first["review_id"],),
        )[0]
        history = self._query(
            "SELECT id FROM review_history WHERE review_progress_id = ?", (first["review_id"],)
        )
        self.assertEqual(second["quiz_id"], first["quiz_id"])
        self.assertEqual(second["review_id"], first["review_id"])
        self.assertFalse(second["quiz_created"])
        self.assertFalse(second["review_created"])
        self.assertEqual(row, {
            "status": "reviewing",
            "repetitions": 3,
            "interval_days": 7,
            "due_at": "2099-01-01T00:00:00",
            "last_reviewed_at": "2026-10-03T10:00:00",
        })
        self.assertEqual(history, [{"id": "synthetic-history"}])

    def test_concurrent_generated_quiz_ensure_creates_one_question_and_review(self):
        from app.memory import repository
        from app.memory.repos.review_repo import ensure_generated_quiz_review

        graph_id = self._graph("parallel quiz ensure")
        node_id = self._node(graph_id, "并发练习", "并发答案")
        node = repository.get_nodes(graph_id)[0]
        start = threading.Barrier(4)

        def ensure(_index):
            start.wait(timeout=5)
            return ensure_generated_quiz_review(
                graph_id, node_id, "quiz-spec/v1", "固定问题", "固定答案", expected_node=node
            )

        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(ensure, range(4)))
        quizzes = self._query("SELECT id FROM quiz_questions WHERE graph_id = ? AND node_id = ?", (graph_id, node_id))
        reviews = self._query("SELECT id, quiz_id FROM review_progress WHERE graph_id = ? AND node_id = ?", (graph_id, node_id))
        self.assertEqual(len(quizzes), 1)
        self.assertEqual(len(reviews), 1)
        self.assertEqual({item["quiz_id"] for item in results}, {quizzes[0]["id"]})
        self.assertEqual({item["review_id"] for item in results}, {reviews[0]["id"]})
        self.assertEqual(sum(item["quiz_created"] for item in results), 1)
        self.assertEqual(sum(item["review_created"] for item in results), 1)


if __name__ == "__main__":
    unittest.main()
