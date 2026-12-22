"""Bounded real-path acceptance cases for Stage 4 persisted generation.

This module is intended to run alone in a guarded process. It uses a private
SQLite database and synthetic graph content; only provider/LLM call boundaries
are stubbed. The LangGraph, graph-generation tool, high-level core save,
durable marker, dispatcher, phase repository, and explicit resume route remain
real.
"""

from __future__ import annotations

import importlib.abc
import ipaddress
import json
import os
import socket
import sqlite3
import sys
import tempfile
import threading
import time
import uuid
from contextlib import ExitStack, contextmanager
from pathlib import Path
from unittest import TestCase, mock


_ROOT = Path(__file__).resolve().parents[1]
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

_ISOLATION_ENV = {
    "PYTHON_DOTENV_DISABLED": "1",
    "DATABASE_PATH": "",
    "EMBEDDING_PROVIDER": "ngram",
    "SEMANTIC_ALIGN_ENABLED": "0",
    "CONCEPT_LLM_DISAMBIGUATION": "0",
    "SINGLE_LLM_CHUNK_LIMIT": "1",
    "HF_HUB_OFFLINE": "1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "OPENAI_API_KEY": "",
    "OPENAI_COMPATIBLE_API_KEY": "",
    "OPENAI_BASE_URL": "",
    "DEEPSEEK_API_KEY": "",
    "DEEPSEEK_BASE_URL": "",
    "MOONSHOT_API_KEY": "",
    "MOONSHOT_BASE_URL": "",
    "MOONSHOT_RESPONSES_URL": "",
    "ANTHROPIC_API_KEY": "",
    "GOOGLE_API_KEY": "",
    "GEMINI_API_KEY": "",
    "COHERE_API_KEY": "",
    "QWEN_API_KEY": "",
    "DASHSCOPE_API_KEY": "",
    "TAVILY_API_KEY": "",
    "OPEN_METEO_API_KEY": "",
    "MODEL_VAULT_KEY": "",
    "HF_TOKEN": "",
}
_ORIGINAL_ENV = {key: os.environ.get(key) for key in (*_ISOLATION_ENV, "TEMP", "TMP")}
_BOOTSTRAP_TEMP = tempfile.TemporaryDirectory(prefix="stage4-acceptance-bootstrap-")
for _key, _value in _ISOLATION_ENV.items():
    os.environ[_key] = _value
os.environ["TEMP"] = _BOOTSTRAP_TEMP.name
os.environ["TMP"] = _BOOTSTRAP_TEMP.name
os.environ["DATABASE_PATH"] = str(Path(_BOOTSTRAP_TEMP.name) / "unopened-placeholder.sqlite3")

_FORBIDDEN_IMPORTS = {
    "openai", "langchain_openai", "langchain_deepseek", "anthropic", "cohere",
    "sentence_transformers", "transformers", "torch", "huggingface_hub",
}
_GUARD_STATE: dict[str, object] = {}
_GUARD_COUNTS = {"nonloopback_socket": 0, "nonloopback_dns": 0, "blocked_import": 0}


def _is_loopback(host: object) -> bool:
    if not isinstance(host, str):
        return False
    candidate = host.strip().strip("[]").split("%", 1)[0].lower()
    if candidate in {"localhost", "localhost.localdomain"}:
        return True
    try:
        return ipaddress.ip_address(candidate).is_loopback
    except ValueError:
        return False


def _install_guards() -> None:
    if _GUARD_STATE:
        return

    class _NoProviderOrModelImports(importlib.abc.MetaPathFinder):
        def find_spec(self, fullname, path=None, target=None):
            if fullname.split(".", 1)[0] in _FORBIDDEN_IMPORTS:
                _GUARD_COUNTS["blocked_import"] += 1
                raise ImportError(f"stage4 acceptance blocked provider/model import: {fullname}")
            return None

    original_connect = socket.socket.connect
    original_connect_ex = socket.socket.connect_ex
    original_getaddrinfo = socket.getaddrinfo

    def guarded_connect(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _is_loopback(host):
            _GUARD_COUNTS["nonloopback_socket"] += 1
            raise OSError("stage4 acceptance blocked non-loopback socket")
        return original_connect(sock, address)

    def guarded_connect_ex(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _is_loopback(host):
            _GUARD_COUNTS["nonloopback_socket"] += 1
            raise OSError("stage4 acceptance blocked non-loopback socket")
        return original_connect_ex(sock, address)

    def guarded_getaddrinfo(host, *args, **kwargs):
        if not _is_loopback(host):
            _GUARD_COUNTS["nonloopback_dns"] += 1
            raise OSError("stage4 acceptance blocked non-loopback DNS")
        return original_getaddrinfo(host, *args, **kwargs)

    finder = _NoProviderOrModelImports()
    sys.meta_path.insert(0, finder)
    socket.socket.connect = guarded_connect
    socket.socket.connect_ex = guarded_connect_ex
    socket.getaddrinfo = guarded_getaddrinfo
    _GUARD_STATE.update({
        "finder": finder,
        "connect": original_connect,
        "connect_ex": original_connect_ex,
        "getaddrinfo": original_getaddrinfo,
    })


def _restore_guards() -> None:
    finder = _GUARD_STATE.pop("finder", None)
    if finder is not None:
        try:
            sys.meta_path.remove(finder)
        except ValueError:
            pass
    if "connect" in _GUARD_STATE:
        socket.socket.connect = _GUARD_STATE.pop("connect")
        socket.socket.connect_ex = _GUARD_STATE.pop("connect_ex")
        socket.getaddrinfo = _GUARD_STATE.pop("getaddrinfo")


# Install before the first application import. The joint runner adds an outer
# process guard as well; restoring these wrappers preserves that outer guard.
_install_guards()


class _SyntheticToolLLM:
    def __init__(self, calls: dict[str, int]):
        self.calls = calls

    def bind_tools(self, _tools):
        return self

    def invoke(self, _messages):
        from langchain_core.messages import AIMessage

        self.calls["agent_final"] += 1
        return AIMessage(content="Synthetic tool result acknowledged.")


class GenerationStage4AcceptanceTests(TestCase):
    _CONFIG_FIELDS = (
        "DATABASE_PATH", "EMBEDDING_PROVIDER", "SEMANTIC_ALIGN_ENABLED",
        "CONCEPT_LLM_DISAMBIGUATION", "SINGLE_LLM_CHUNK_LIMIT", "MOONSHOT_API_KEY",
        "DEEPSEEK_API_KEY", "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY",
        "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "COHERE_API_KEY",
        "QWEN_API_KEY", "DASHSCOPE_API_KEY", "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
        "MODEL_VAULT_KEY", "HF_TOKEN",
    )

    @classmethod
    def setUpClass(cls):
        loaded = _FORBIDDEN_IMPORTS.intersection(
            name.split(".", 1)[0] for name in sys.modules
        )
        if loaded:
            raise AssertionError(f"provider/model modules loaded before isolation: {sorted(loaded)}")

        from app.config import config

        cls._config_snapshot = {
            key: (key in vars(config), getattr(config, key, None))
            for key in cls._CONFIG_FIELDS
        }
        config.DATABASE_PATH = str(Path(_BOOTSTRAP_TEMP.name) / "unopened-placeholder.sqlite3")

        from app.memory.database import get_connection, init_db
        from app.memory.repos import generation_job_repo
        from app.memory.repos.generation_phase_repo import list_phases, verify_core_manifest
        from app.services import jobs
        from app.web.routers import graphs
        from app.web import dependencies

        cls.config = config
        cls.get_connection = staticmethod(get_connection)
        cls.init_db = staticmethod(init_db)
        cls.job_repo = generation_job_repo
        cls.list_phases = staticmethod(list_phases)
        cls.verify_core_manifest = staticmethod(verify_core_manifest)
        cls.jobs = jobs
        cls.graphs = graphs
        cls.dependencies = dependencies
        cls._dependency_graph_before = dependencies._graph
        cls._suite_root = Path(_BOOTSTRAP_TEMP.name) / "suite"
        cls._suite_root.mkdir()
        cls.database_path = str(cls._suite_root / "stage4.sqlite3")
        config.DATABASE_PATH = cls.database_path
        config.EMBEDDING_PROVIDER = "ngram"
        config.SEMANTIC_ALIGN_ENABLED = False
        config.CONCEPT_LLM_DISAMBIGUATION = False
        config.SINGLE_LLM_CHUNK_LIMIT = 1
        for key in cls._CONFIG_FIELDS:
            if key.endswith("_API_KEY") or key in {"MODEL_VAULT_KEY", "HF_TOKEN"}:
                if hasattr(config, key):
                    setattr(config, key, "")
        cls.init_db()

    @classmethod
    def tearDownClass(cls):
        try:
            cls._wait_for_queue_idle()
        except Exception:
            _BOOTSTRAP_TEMP._finalizer.detach()
            raise
        cls._close_owned_checkpointer()
        for key, (existed, value) in cls._config_snapshot.items():
            if existed:
                setattr(cls.config, key, value)
            else:
                vars(cls.config).pop(key, None)
        _restore_guards()
        for key, value in _ORIGINAL_ENV.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        _BOOTSTRAP_TEMP.cleanup()

    def setUp(self):
        self._wait_for_queue_idle()
        self.run_tag = uuid.uuid4().hex[:10]
        self.label = f"Stage4 acceptance concept {self.run_tag}"
        self.content = (
            f"合成验收材料 {self.run_tag}。核心图谱必须先完整保存，再依据持久事实执行统一后处理。"
            "同一任务的明确续跑应复用已完成阶段，不重复创建图谱或重复写入阶段副作用。"
        )
        self.init_db()

    def tearDown(self):
        self._wait_for_queue_idle()
        self._drop_trigger("stage4_fail_phase_done")
        self._close_owned_checkpointer()

    @classmethod
    def _close_owned_checkpointer(cls) -> None:
        graph = cls.dependencies._graph
        if graph is None or graph is cls._dependency_graph_before:
            return
        checkpointer = getattr(graph, "checkpointer", None)
        connection = getattr(checkpointer, "conn", None)
        if connection is not None:
            connection.close()
        cls.dependencies._graph = cls._dependency_graph_before

    @classmethod
    def _wait_for_queue_idle(cls, timeout: float = 20.0) -> None:
        work_queue = cls.jobs._QUEUE
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            with work_queue.mutex:
                unfinished = work_queue.unfinished_tasks
            if unfinished == 0:
                return
            time.sleep(0.02)
        raise AssertionError(f"persisted worker queue did not drain: {work_queue.unfinished_tasks}")

    @contextmanager
    def _stub_only_generation_model_boundaries(self):
        """Keep the real graph/tool/save/dispatcher; replace only model decisions."""
        from app.graph import agent
        from app.services import graph_generation

        calls = {"generate_fields": 0, "agent_final": 0}

        def synthetic_fields(content: str, **_kwargs):
            calls["generate_fields"] += 1
            evidence = [{"quote": content[: min(24, len(content))]}]
            node = {
                "id": "stage4-acceptance-node",
                "label": self.label,
                "note": f"Synthetic evidence for {self.run_tag}.",
                "node_type": "concept",
                "order_index": 0,
                "evidence": evidence,
            }
            return {
                "graph_mermaid": "graph TD\n    A[Stage4 acceptance]",
                "graph_markdown": f"# Stage 4 {self.run_tag}\n\n{content[:180]}",
                "node_payloads": json.dumps([node], ensure_ascii=False),
                "knowledge_contract": {
                    "schema_version": "knowledge-contract/v1",
                    "main_question": "本次隔离验收保存了什么？",
                    "key_points": [],
                    "nodes": [node],
                    "relations": [],
                    "sources": [],
                    "quality_issues": [],
                },
                "long_text_tier": "S",
                "long_text_chunks": [],
                "chapter_payloads": [],
                "long_text_report": {"tier": "S", "quality_issues": 0},
            }

        with ExitStack() as stack:
            stack.enter_context(mock.patch.object(
                graph_generation, "generate_graph_fields", side_effect=synthetic_fields,
            ))
            stack.enter_context(mock.patch.object(
                agent, "get_llm", return_value=_SyntheticToolLLM(calls),
            ))
            yield calls

    def _submit_generate_request(self, *, auto_link: bool) -> str:
        from app.web.schemas import GenerateRequest

        request = GenerateRequest(
            content=self.content,
            auto_link=auto_link,
            web_search_enabled=False,
            learning_goal="stage4 isolated acceptance",
        )
        response = self.graphs.generate_graph_async(request)
        job_id = response["data"]["id"]
        self.assertTrue(job_id)
        return str(job_id)

    def _wait_for_terminal_job(self, job_id: str, timeout: float = 35.0) -> dict:
        deadline = time.monotonic() + timeout
        snapshot = self.jobs.get_job(job_id)
        while snapshot and snapshot.get("status") in {"queued", "pending", "running"}:
            if time.monotonic() >= deadline:
                self.fail(f"persisted generation did not finish: {snapshot}")
            time.sleep(0.03)
            snapshot = self.jobs.get_job(job_id)
        self.assertIsNotNone(snapshot, "persisted job disappeared before its terminal snapshot")
        return snapshot

    def _graph_id_from_snapshot(self, snapshot: dict) -> str:
        result = snapshot.get("result") if isinstance(snapshot.get("result"), dict) else {}
        graph_id = result.get("id") or snapshot.get("persisted_graph_id")
        self.assertTrue(graph_id, f"terminal snapshot has no retained graph ID: {snapshot}")
        return str(graph_id)

    def _query(self, sql: str, params: tuple = ()) -> list[dict]:
        conn = self.get_connection(self.database_path)
        try:
            return [dict(row) for row in conn.execute(sql, params).fetchall()]
        finally:
            conn.close()

    def _install_phase_done_trigger(self, phase_key: str) -> None:
        if phase_key not in {"memory", "auto_link", "quiz"}:
            raise ValueError("unsupported fixture phase")
        conn = self.get_connection(self.database_path)
        try:
            conn.execute("DROP TRIGGER IF EXISTS stage4_fail_phase_done")
            conn.execute(
                f"""CREATE TRIGGER stage4_fail_phase_done
                    BEFORE UPDATE OF status ON generation_job_phases
                    WHEN OLD.phase_key = '{phase_key}' AND NEW.status = 'done'
                    BEGIN SELECT RAISE(ABORT, 'stage4 acceptance blocks phase receipt'); END"""
            )
            conn.commit()
        finally:
            conn.close()

    def _drop_trigger(self, name: str) -> None:
        if not hasattr(self, "database_path"):
            return
        conn = self.get_connection(self.database_path)
        try:
            conn.execute(f"DROP TRIGGER IF EXISTS {name}")
            conn.commit()
        finally:
            conn.close()

    def _new_claimed_job(self, *, content: str, auto_link: bool = True) -> dict:
        job_id = "g" + uuid.uuid4().hex[:11]
        owner = uuid.uuid4().hex
        runtime_id = self.jobs._runtime_id
        payload = {"content": content, "auto_link": auto_link}
        self.job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=1,
            payload=payload,
            title="Stage 4 acceptance synthetic",
            timeout_seconds=180,
            attempt=1,
            retry_of=None,
            runtime_id=runtime_id,
            path=self.database_path,
        )
        claimed = self.job_repo.claim_job(
            job_id, attempt=1, owner_token=owner, runtime_id=runtime_id,
            path=self.database_path,
        )
        self.assertIsNotNone(claimed, "synthetic job was not claimed")
        return {
            **claimed,
            "id": job_id,
            "kind": "graph_generation",
            "status": "running",
            "attempt": 1,
            "attempt_mode": "generate",
            "_attempt_mode": "generate",
            "_persisted": True,
            "_owner_token": owner,
            "_runtime_id": runtime_id,
            "_database_path": self.database_path,
            "persisted_graph_id": None,
            "trace": [],
            "total_tokens": 0,
        }

    def _save_real_core(self, job: dict, *, auto_link: bool = True) -> tuple[str, dict]:
        from app.services import graph_generation
        from app.services.jobs import job_context

        node = {
            "id": "stage4-core-node",
            "label": self.label,
            "note": f"Synthetic evidence for {self.run_tag}.",
            "node_type": "concept",
            "order_index": 0,
            "evidence": [{"quote": self.content[:24]}],
        }
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "本次隔离验收保存了什么？",
            "key_points": [],
            "nodes": [node],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        }
        with job_context(job):
            saved = graph_generation.save_generated_graph(
                content=self.content,
                input_type="text",
                source_name=f"stage4-{self.run_tag}",
                graph_mermaid="graph TD\n    A[Stage4 acceptance]",
                graph_markdown=f"# Stage 4 {self.run_tag}\n\n{self.content[:180]}",
                node_payloads=json.dumps([node], ensure_ascii=False),
                long_text_tier="S",
                long_text_chunks=[{
                    "text": self.content,
                    "chunk_index": 0,
                    "char_start": 0,
                    "char_end": len(self.content),
                }],
                chapter_payloads=[],
                knowledge_contract=contract,
            )
        graph_id = str(saved.get("current_graph_id") or "")
        self.assertTrue(graph_id, f"high-level core save failed: {saved}")
        self.assertFalse(saved.get("error"), f"high-level core save returned an error: {saved}")
        verified = self.verify_core_manifest(job["id"], path=self.database_path)
        self.assertEqual(verified["manifest"]["root_graph_id"], graph_id)
        return graph_id, verified["manifest"]

    def _seed_matching_target_graph(self) -> tuple[str, str]:
        from app.memory.repos import graph_repo

        target_graph_id = graph_repo.create_graph(
            title=f"Stage4 target {self.run_tag}",
            graph_type="knowledge",
            markdown_outline="Synthetic target for candidate fencing.",
            raw_content=self.content,
        )
        target_node_id = graph_repo.add_node(
            target_graph_id,
            label=self.label,
            note="Synthetic matching target.",
            node_type="concept",
        )
        return target_graph_id, target_node_id

    def _phase_statuses(self, job_id: str, graph_id: str) -> dict[str, str]:
        return {
            row["phase_key"]: row["status"]
            for row in self.list_phases(job_id, self.database_path)
            if row["graph_id"] == graph_id
        }

    def test_real_initial_factory_runs_langgraph_core_save_and_unified_dispatcher(self):
        calls_before = dict(_GUARD_COUNTS)
        with self._stub_only_generation_model_boundaries() as model_calls:
            job_id = self._submit_generate_request(auto_link=True)
            snapshot = self._wait_for_terminal_job(job_id)

        self.assertEqual(snapshot["status"], "done", snapshot)
        graph_id = self._graph_id_from_snapshot(snapshot)
        self.assertEqual(model_calls["generate_fields"], 1)
        self.assertEqual(model_calls["agent_final"], 0, "explicit material must bypass the conversation agent")
        manifest = self.verify_core_manifest(job_id, path=self.database_path)["manifest"]
        self.assertEqual(manifest["root_graph_id"], graph_id)
        statuses = self._phase_statuses(job_id, graph_id)
        self.assertEqual(statuses, {
            "alignment": "done", "memory": "done", "auto_link": "done", "quiz": "done",
        })
        result = snapshot.get("result")
        json.dumps(result, ensure_ascii=False, allow_nan=False)
        self.assertEqual(
            self._query("SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job_id,))[0]["graph_id"],
            graph_id,
        )
        self.assertEqual(_GUARD_COUNTS, calls_before, "provider/network/model guard was exercised")

    def test_real_resume_factory_reuses_root_and_skips_done_effects_after_quiz_failure(self):
        from app.web.schemas import ResumeRequest

        self._install_phase_done_trigger("quiz")
        with self._stub_only_generation_model_boundaries() as model_calls:
            job_id = self._submit_generate_request(auto_link=True)
            first = self._wait_for_terminal_job(job_id)
            self.assertEqual(first["status"], "error", first)
            graph_id = self._graph_id_from_snapshot(first)
            self.assertTrue(first["result"].get("core_saved"))
            self.assertEqual(self._phase_statuses(job_id, graph_id), {
                "alignment": "done", "memory": "done", "auto_link": "done", "quiz": "failed",
            })
            self.assertEqual(self._query(
                "SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,),
            ), [])
            self.assertEqual(self._query(
                "SELECT id FROM review_progress WHERE graph_id = ?", (graph_id,),
            ), [])
            before = {
                "mentions": self._query(
                    "SELECT graph_id, node_id, concept_id FROM generation_alignment_mentions WHERE graph_id = ? ORDER BY node_id, concept_id",
                    (graph_id,),
                ),
                "memory": self._query(
                    "SELECT id, summary, key_points FROM memory_snapshots WHERE graph_id = ? ORDER BY id",
                    (graph_id,),
                ),
                "links": self._query(
                    "SELECT id, from_node_id, to_graph_id, to_node_id FROM graph_links WHERE from_graph_id = ? ORDER BY id",
                    (graph_id,),
                ),
            }
            self._drop_trigger("stage4_fail_phase_done")
            resumed = self.graphs.resume_generation_postprocessing(
                job_id,
                ResumeRequest(graph_id=graph_id, request_id=f"accept-{self.run_tag}"),
            )
            self.assertTrue(resumed["data"])
            terminal = self._wait_for_terminal_job(job_id)

        self.assertEqual(terminal["status"], "done", terminal)
        self.assertEqual(terminal["attempt"], 2)
        self.assertEqual(self._graph_id_from_snapshot(terminal), graph_id)
        self.assertEqual(model_calls["generate_fields"], 1)
        self.assertEqual(model_calls["agent_final"], 0, "resume must not send source material to the agent")
        self.assertEqual(self._phase_statuses(job_id, graph_id), {
            "alignment": "done", "memory": "done", "auto_link": "done", "quiz": "done",
        })
        self.assertEqual(self._query(
            "SELECT graph_id, node_id, concept_id FROM generation_alignment_mentions WHERE graph_id = ? ORDER BY node_id, concept_id",
            (graph_id,),
        ), before["mentions"])
        self.assertEqual(self._query(
            "SELECT id, summary, key_points FROM memory_snapshots WHERE graph_id = ? ORDER BY id",
            (graph_id,),
        ), before["memory"])
        self.assertEqual(self._query(
            "SELECT id, from_node_id, to_graph_id, to_node_id FROM graph_links WHERE from_graph_id = ? ORDER BY id",
            (graph_id,),
        ), before["links"])
        quizzes = self._query(
            "SELECT id, node_id, question FROM quiz_questions WHERE graph_id = ?", (graph_id,),
        )
        reviews = self._query(
            "SELECT id, quiz_id, cycle_id, due_at FROM review_progress WHERE graph_id = ?",
            (graph_id,),
        )
        self.assertEqual(len(quizzes), 1)
        self.assertEqual(len(reviews), 1)
        self.assertEqual(reviews[0]["quiz_id"], quizzes[0]["id"])
        self.assertTrue(reviews[0]["cycle_id"])
        self.assertTrue(reviews[0]["due_at"])
        self.assertEqual(self._query(
            "SELECT id FROM review_history WHERE review_progress_id = ?", (reviews[0]["id"],),
        ), [])

    def test_same_owner_dispatcher_replay_preserves_quiz_review_history_and_done_resume_is_rejected(self):
        from datetime import datetime, timedelta
        from app.memory import repository
        from app.services import generation_postprocess
        from app.services.jobs import job_context
        from app.web.routers.common import ApiError
        from app.web.schemas import ResumeRequest

        guard_counts_before = dict(_GUARD_COUNTS)
        with self._stub_only_generation_model_boundaries() as model_calls:
            job = self._new_claimed_job(content=self.content, auto_link=False)
            graph_id, manifest = self._save_real_core(job)
            with job_context(job):
                first = generation_postprocess.run_postprocess(manifest, job)

            self.assertTrue(first["complete"])
            self.assertEqual(self._phase_statuses(job["id"], graph_id), {
                "alignment": "done", "memory": "done", "quiz": "done",
            })
            quiz_before = self._query(
                "SELECT * FROM quiz_questions WHERE graph_id = ? ORDER BY id", (graph_id,),
            )
            reviews = self._query(
                "SELECT * FROM review_progress WHERE graph_id = ? ORDER BY id", (graph_id,),
            )
            self.assertEqual(len(quiz_before), 1)
            self.assertEqual(len(reviews), 1)

            review_before = reviews[0]
            now = datetime.now()
            persisted, recorded = repository.apply_review_once(
                review_id=review_before["id"],
                cycle_id=review_before["cycle_id"],
                next_cycle_id="stage4-replay-next-cycle",
                concept_id=None,
                rating=2,
                scheduled={
                    "status": "review",
                    "repetitions": int(review_before["repetitions"] or 0) + 1,
                    "interval_days": 3.0,
                    "ease_factor": 2.5,
                    "difficulty": 5.0,
                    "stability": 3.0,
                    "retrievability": 0.9,
                    "due_at": now + timedelta(days=3),
                    "last_reviewed_at": now,
                },
            )
            self.assertTrue(persisted)
            self.assertTrue(recorded)
            review_after_seed = self._query(
                "SELECT * FROM review_progress WHERE id = ?", (review_before["id"],),
            )[0]
            history_before = self._query(
                "SELECT * FROM review_history WHERE review_progress_id = ? ORDER BY id",
                (review_before["id"],),
            )
            self.assertEqual(len(history_before), 1)
            self.assertNotEqual(review_after_seed["cycle_id"], review_before["cycle_id"])
            self.assertGreater(review_after_seed["repetitions"], review_before["repetitions"])
            self.assertNotEqual(review_after_seed["due_at"], review_before["due_at"])
            self.assertTrue(review_after_seed["last_reviewed_at"])

            # Replaying the real dispatcher under the same still-active owner
            # must read the done receipts and leave learner state untouched.
            with job_context(job):
                replay = generation_postprocess.run_postprocess(manifest, job)
            self.assertTrue(replay["complete"])
            self.assertEqual(self._query(
                "SELECT * FROM quiz_questions WHERE graph_id = ? ORDER BY id", (graph_id,),
            ), quiz_before)
            self.assertEqual(self._query(
                "SELECT * FROM review_progress WHERE graph_id = ? ORDER BY id", (graph_id,),
            ), [review_after_seed])
            self.assertEqual(self._query(
                "SELECT * FROM review_history WHERE review_progress_id = ? ORDER BY id",
                (review_before["id"],),
            ), history_before)
            self.assertEqual(model_calls, {"generate_fields": 0, "agent_final": 0})

            # Persist completion through the real fenced job repository, then
            # confirm the public resume endpoint refuses an all-done attempt.
            finished = self.job_repo.finish_job(
                job["id"],
                attempt=job["attempt"],
                owner_token=job["_owner_token"],
                runtime_id=job["_runtime_id"],
                status="done",
                stage="完成",
                result=replay,
                error=None,
                error_code=None,
                retryable=False,
                elapsed_ms=0,
                total_tokens=job.get("total_tokens"),
                trace=list(job.get("trace") or []),
                metrics={},
                path=self.database_path,
            )
            self.assertTrue(finished)
            attempts_before = self._query(
                "SELECT attempt, mode, request_id FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
                (job["id"],),
            )
            with self.assertRaises(ApiError) as rejected:
                self.graphs.resume_generation_postprocessing(
                    job["id"],
                    ResumeRequest(graph_id=graph_id, request_id=f"already-done-{self.run_tag}"),
                )
            self.assertEqual(rejected.exception.status, 409)
            self.assertIn("所有后处理阶段均已完成", rejected.exception.message)
            self.assertEqual(self._query(
                "SELECT attempt, mode, request_id FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
                (job["id"],),
            ), attempts_before)
            self.assertEqual(self.jobs.get_job(job["id"])["status"], "done")
            self.assertEqual(model_calls, {"generate_fields": 0, "agent_final": 0})

        self.assertEqual(_GUARD_COUNTS, guard_counts_before)

    def test_memory_snapshot_rolls_back_when_done_receipt_is_rejected(self):
        from app.services import generation_postprocess

        job = self._new_claimed_job(content=self.content, auto_link=True)
        graph_id, manifest = self._save_real_core(job)
        self._install_phase_done_trigger("memory")
        with self.assertRaises(Exception):
            generation_postprocess.run_postprocess(manifest, job)
        self._drop_trigger("stage4_fail_phase_done")

        phases = self.list_phases(job["id"], self.database_path)
        self.assertEqual(self._phase_statuses(job["id"], graph_id).get("alignment"), "done")
        memory_phase = next(
            row for row in phases
            if row["graph_id"] == graph_id and row["phase_key"] == "memory"
        )
        self.assertEqual(memory_phase["status"], "failed")
        checkpoint = memory_phase["result"]
        self.assertIsInstance(checkpoint, dict)
        self.assertEqual(checkpoint["work"]["work_kind"], "memory-summary/v1")
        self.assertTrue(checkpoint["work"]["summary"].strip())
        self.assertTrue(checkpoint["work"]["signature"])
        self.assertEqual(len(checkpoint["work_sha256"]), 64)
        self.assertEqual(self._query(
            "SELECT id FROM memory_snapshots WHERE graph_id = ?", (graph_id,),
        ), [])
        self.assertEqual(self._query(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job["id"],),
        )[0]["graph_id"], graph_id)

    def test_auto_link_rolls_back_when_done_receipt_is_rejected(self):
        from app.services import generation_postprocess

        target_graph_id, _target_node_id = self._seed_matching_target_graph()
        job = self._new_claimed_job(content=self.content, auto_link=True)
        graph_id, manifest = self._save_real_core(job)
        self._install_phase_done_trigger("auto_link")
        with self.assertRaises(Exception):
            generation_postprocess.run_postprocess(manifest, job)
        self._drop_trigger("stage4_fail_phase_done")

        phases = self.list_phases(job["id"], self.database_path)
        self.assertEqual(self._phase_statuses(job["id"], graph_id).get("alignment"), "done")
        self.assertEqual(self._phase_statuses(job["id"], graph_id).get("memory"), "done")
        auto_phase = next(
            row for row in phases
            if row["graph_id"] == graph_id and row["phase_key"] == "auto_link"
        )
        self.assertEqual(auto_phase["status"], "failed")
        prepared = auto_phase["result"]["work"]["prepared"]
        self.assertEqual(prepared["graph_id"], graph_id)
        candidate_matches = [
            item for item in prepared["candidates"]
            if item["to_graph_id"] == target_graph_id
            and item["to_node_id"] == _target_node_id
        ]
        self.assertTrue(candidate_matches, "rollback case must prepare a real matching link candidate")
        self.assertEqual(self._query(
            "SELECT id FROM graph_links WHERE from_graph_id = ? AND to_graph_id = ?",
            (graph_id, target_graph_id),
        ), [])

    def test_auto_link_false_survives_expired_original_payload_on_resume(self):
        from app.web.schemas import ResumeRequest

        self._install_phase_done_trigger("quiz")
        with self._stub_only_generation_model_boundaries():
            job_id = self._submit_generate_request(auto_link=False)
            failed = self._wait_for_terminal_job(job_id)
            self.assertEqual(failed["status"], "error", failed)
            graph_id = self._graph_id_from_snapshot(failed)
            self._drop_trigger("stage4_fail_phase_done")

            conn = self.get_connection(self.database_path)
            try:
                conn.execute(
                    "UPDATE generation_jobs SET payload_expires_at = ? WHERE job_id = ?",
                    (time.time() - 1.0, job_id),
                )
                conn.commit()
            finally:
                conn.close()
            # TTL redaction runs on the normal job-creation lifecycle, not on
            # GET. Create an isolated queued job directly in the repository;
            # it is deliberately not enqueued or executed.
            cleanup_job_id = "g" + uuid.uuid4().hex[:11]
            self.job_repo.create_job(
                job_id=cleanup_job_id,
                kind="graph_generation",
                payload_version=1,
                payload={"content": "stage4 TTL cleanup trigger"},
                title="Stage 4 TTL cleanup trigger",
                timeout_seconds=180,
                attempt=1,
                retry_of=None,
                runtime_id=self.jobs._runtime_id,
                path=self.database_path,
            )
            payload_row = self._query(
                "SELECT payload_json FROM generation_jobs WHERE job_id = ?", (job_id,),
            )[0]
            self.assertEqual(payload_row["payload_json"], "{}")
            self.graphs.resume_generation_postprocessing(
                job_id,
                ResumeRequest(graph_id=graph_id, request_id=f"ttl-{self.run_tag}"),
            )
            terminal = self._wait_for_terminal_job(job_id)

        self.assertEqual(terminal["status"], "done", terminal)
        self.assertEqual(self._graph_id_from_snapshot(terminal), graph_id)
        phases = self._phase_statuses(job_id, graph_id)
        self.assertNotIn("auto_link", phases)
        self.assertEqual(phases.get("alignment"), "done")
        self.assertEqual(phases.get("memory"), "done")
        self.assertEqual(phases.get("quiz"), "done")
        self.assertEqual(self._query(
            "SELECT id FROM graph_links WHERE from_graph_id = ?", (graph_id,),
        ), [])

    def test_stale_owner_cancel_and_expired_lease_cannot_write_after_core_save(self):
        from app.services import generation_postprocess
        from app.services.jobs import JobCancelled

        scenarios = ("stale_owner", "cancel_requested", "expired_lease")
        for scenario in scenarios:
            with self.subTest(scenario=scenario):
                content = f"{self.content} {scenario}"
                job = self._new_claimed_job(content=content, auto_link=False)
                graph_id, manifest = self._save_real_core(job)
                attempt_job = dict(job)
                if scenario == "stale_owner":
                    attempt_job["_owner_token"] = "stale-owner-token"
                    expected = RuntimeError
                elif scenario == "cancel_requested":
                    conn = self.get_connection(self.database_path)
                    try:
                        conn.execute(
                            "UPDATE generation_jobs SET cancel_requested = 1 WHERE job_id = ?",
                            (job["id"],),
                        )
                        conn.commit()
                    finally:
                        conn.close()
                    expected = JobCancelled
                else:
                    conn = self.get_connection(self.database_path)
                    try:
                        conn.execute(
                            "UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?",
                            (time.time() - 1.0, job["id"]),
                        )
                        conn.commit()
                    finally:
                        conn.close()
                    expected = RuntimeError
                with self.assertRaises(expected):
                    generation_postprocess.run_postprocess(manifest, attempt_job)
                self.assertEqual(self._query(
                    "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
                    (job["id"],),
                )[0]["graph_id"], graph_id)
                self.assertEqual(self.list_phases(job["id"], self.database_path), [])

    def test_changed_frozen_auto_link_candidate_marks_review_and_keeps_first_checkpoint(self):
        from app.memory.repos import graph_repo
        from app.services import generation_postprocess

        target_graph_id, target_node_id = self._seed_matching_target_graph()
        job = self._new_claimed_job(content=self.content, auto_link=True)
        graph_id, manifest = self._save_real_core(job)
        original_checkpoint = generation_postprocess._checkpoint

        def checkpoint_then_change_candidate(active_job, *, graph_id, phase_key, input_sha, work):
            phase = original_checkpoint(
                active_job, graph_id=graph_id, phase_key=phase_key,
                input_sha=input_sha, work=work,
            )
            if phase_key == "auto_link":
                conn = self.get_connection(self.database_path)
                try:
                    conn.execute(
                        "UPDATE graph_nodes SET label = ? WHERE id = ? AND graph_id = ?",
                        (f"changed {self.label}", target_node_id, target_graph_id),
                    )
                    conn.commit()
                finally:
                    conn.close()
            return phase

        with mock.patch.object(
            generation_postprocess, "_checkpoint", side_effect=checkpoint_then_change_candidate,
        ), self.assertRaises(Exception):
            generation_postprocess.run_postprocess(manifest, job)

        phases = self.list_phases(job["id"], self.database_path)
        auto_phase = next(row for row in phases if row["phase_key"] == "auto_link")
        self.assertEqual(auto_phase["status"], "needs_review")
        self.assertIsInstance(auto_phase.get("result"), dict)
        self.assertEqual(auto_phase["result"]["work"]["prepared"]["graph_id"], graph_id)
        self.assertEqual(self._query(
            "SELECT id FROM graph_links WHERE from_graph_id = ? AND to_graph_id = ?",
            (graph_id, target_graph_id),
        ), [])

