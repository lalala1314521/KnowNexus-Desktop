"""生成取消与持久化边界回归，全部使用临时 SQLite 和合成输入。"""

import json
import sqlite3
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from langchain_core.messages import AIMessage
from langgraph.graph import END, StateGraph

from app.config import config
from app.graph.state import AgentState, build_initial_state
from app.memory import repository
from app.memory.database import init_db
from app.services import jobs as jobs_service
from app.services.jobs import (
    JobCancelled,
    JobPartialFailure,
    begin_generation_commit,
    cancel_job,
    current_job,
    get_job,
    job_context,
    retry_job,
    start_job,
)


def _synthetic_fields() -> dict:
    return {
        "graph_mermaid": "",
        "graph_markdown": "# Synthetic graph\n\n- synthetic concept",
        "node_payloads": "[]",
        "knowledge_contract": {
            "schema_version": "knowledge-contract/v1",
            "main_question": "",
            "key_points": [],
            "nodes": [],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        },
        "long_text_tier": "S",
        "long_text_chunks": [],
        "chapter_payloads": [],
    }


class GenerationCancellationTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="lca-generation-cancel-")
        self.original_database_path = config.DATABASE_PATH
        config.DATABASE_PATH = str(Path(self.temporary.name) / "isolated.db")
        init_db()
        self.addCleanup(self._restore_environment)

    def _restore_environment(self):
        workers_idle = self._wait_for_worker_queue_idle(timeout=10.0)
        config.DATABASE_PATH = self.original_database_path
        if workers_idle:
            self.temporary.cleanup()
        else:
            raise AssertionError(
                f"worker仍可能使用临时数据库，保留隔离目录供诊断: {self.temporary.name}"
            )

    def _wait_for_worker_queue_idle(self, timeout: float = 5.0) -> bool:
        task_queue = jobs_service._QUEUE
        deadline = time.monotonic() + timeout
        with task_queue.all_tasks_done:
            while task_queue.unfinished_tasks:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    return False
                task_queue.all_tasks_done.wait(remaining)
        return True

    def _save_graph(self):
        from app.services.graph_generation import save_generated_graph

        return save_generated_graph(
            content="Synthetic source material for cancellation tests.",
            input_type="text",
            source_name="Synthetic source",
            graph_mermaid="",
            graph_markdown="# Synthetic graph\n\n- synthetic concept",
            node_payloads="[]",
            knowledge_contract=_synthetic_fields()["knowledge_contract"],
            long_text_tier="S",
            long_text_chunks=[],
            chapter_payloads=[],
        )

    def _count(self, table: str) -> int:
        connection = sqlite3.connect(config.DATABASE_PATH)
        try:
            return int(connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])
        finally:
            connection.close()

    def _active_job(self, *, cancelled=False) -> dict:
        return {
            "id": "synthetic-job",
            "status": "running",
            "cancel_requested": cancelled,
            "timeout_seconds": None,
            "started_at": time.time(),
            "commit_started": False,
            "_state_lock": threading.RLock(),
        }

    def _wait_for_terminal(self, job_id: str, timeout: float = 3.0) -> dict:
        deadline = time.time() + timeout
        snapshot = get_job(job_id)
        in_flight = {"queued", "running", "pending"}
        while snapshot and snapshot["status"] in in_flight and time.time() < deadline:
            time.sleep(0.005)
            snapshot = get_job(job_id)
        self.assertIsNotNone(snapshot)
        self.assertNotIn(snapshot["status"], in_flight)
        self.assertTrue(
            self._wait_for_worker_queue_idle(timeout=5.0),
            "任务状态已终止，但其worker尚未从有界队列释放",
        )
        return snapshot

    def test_real_save_function_cancels_before_source_or_graph_write(self):
        job = self._active_job(cancelled=True)
        with patch("app.services.graph_generation.chunk_content", return_value=[]):
            with job_context(job), self.assertRaises(JobCancelled):
                self._save_graph()

        self.assertEqual(self._count("knowledge_graphs"), 0)
        self.assertEqual(self._count("source_documents"), 0)
        self.assertEqual(self._count("source_versions"), 0)

    def test_real_save_committing_rejects_cancel_and_finishes_with_graph_identity(self):
        from app.services import graph_generation

        entered_create = threading.Event()
        release_create = threading.Event()
        real_create_graph = graph_generation.repo_create_graph

        def gated_create_graph(**kwargs):
            entered_create.set()
            if not release_create.wait(timeout=3):
                raise TimeoutError("synthetic save gate timed out")
            return real_create_graph(**kwargs)

        with patch("app.services.graph_generation.repo_create_graph", side_effect=gated_create_graph), patch(
            "app.services.graph_generation.chunk_content", return_value=[]
        ):
            job_id = start_job(lambda _job: self._save_graph(), title="commit boundary", timeout_seconds=5)
            self.assertTrue(entered_create.wait(timeout=2))
            cancelled = cancel_job(job_id)
            self.assertEqual(cancelled["status"], "running")
            self.assertFalse(cancelled["cancel_requested"])
            self.assertTrue(cancelled["cancellation_blocked"])
            self.assertIn("无法取消", cancelled["stage"])
            release_create.set()
            final = self._wait_for_terminal(job_id)

        self.assertEqual(final["status"], "done", final)
        graph_id = final["result"]["current_graph_id"]
        self.assertIsNotNone(repository.get_graph(graph_id))
        self.assertEqual(self._count("knowledge_graphs"), 1)
        self.assertIsNone(retry_job(job_id))

    def test_langgraph_node_receives_current_job_context(self):
        builder = StateGraph(dict)

        def observe_context(state):
            return {"same_job": current_job() is expected_job}

        builder.add_node("observe", observe_context)
        builder.set_entry_point("observe")
        builder.add_edge("observe", END)
        graph = builder.compile()
        expected_job = self._active_job()

        with job_context(expected_job):
            result = graph.invoke({})

        self.assertTrue(result["same_job"])

    def test_react_tools_node_cancellation_reaches_real_save_guard(self):
        from app.graph.agent import tools_node

        job = self._active_job()
        builder = StateGraph(AgentState)
        builder.add_node("tools", tools_node)
        builder.set_entry_point("tools")
        builder.add_edge("tools", END)
        graph = builder.compile()
        state = build_initial_state("Synthetic source material for cancellation tests.", action="generate_graph")
        state["messages"] = [AIMessage(
            content="",
            tool_calls=[{
                "name": "tool_generate_graph",
                "args": {"content": "Synthetic source material for cancellation tests."},
                "id": "call-synthetic-generation",
                "type": "tool_call",
            }],
        )]

        def cancel_after_generation(*_args, **_kwargs):
            with job["_state_lock"]:
                job["cancel_requested"] = True
            return _synthetic_fields()

        with patch("app.services.graph_generation.generate_graph_fields", side_effect=cancel_after_generation), patch(
            "app.services.graph_generation.chunk_content", return_value=[]
        ):
            with job_context(job), self.assertRaises(JobCancelled):
                graph.invoke(state)

        self.assertEqual(self._count("knowledge_graphs"), 0)
        self.assertEqual(self._count("source_documents"), 0)

    def test_react_partial_generation_cannot_create_a_second_graph_for_one_job(self):
        from app.tools.react_tools import tool_generate_graph

        job = self._active_job()
        with patch("app.services.graph_generation.generate_graph_fields", return_value=_synthetic_fields()) as generate, patch(
            "app.services.graph_generation.chunk_content",
            return_value=[{"text": "Synthetic source material", "chunk_index": 0}],
        ), patch("app.services.graph_generation.embed_texts", return_value=[[]]), patch(
            "app.services.graph_generation.save_content_chunks", side_effect=OSError("synthetic chunk failure")
        ):
            with job_context(job):
                with self.assertRaises(JobPartialFailure) as raised:
                    tool_generate_graph.invoke({
                        "content": "Synthetic source material for cancellation tests."
                    })
                first_id = raised.exception.result["id"]
                with self.assertRaises(JobPartialFailure) as commit_guard:
                    begin_generation_commit()
                with self.assertRaises(JobPartialFailure) as repeated:
                    tool_generate_graph.invoke({
                        "content": "Synthetic source material for cancellation tests."
                    })

        self.assertEqual(repeated.exception.result["id"], first_id)
        self.assertFalse(raised.exception.result["retryable"])
        self.assertEqual(commit_guard.exception.result["id"], first_id)
        self.assertFalse(repeated.exception.result["retryable"])
        self.assertEqual(generate.call_count, 1)
        self.assertEqual(self._count("knowledge_graphs"), 1)
        self.assertIsNotNone(repository.get_graph(first_id))

    def test_partial_real_save_exposes_identity_and_disables_job_retry(self):
        from app.services import graph_generation

        saved_results = []

        def runner(_job):
            result = self._save_graph()
            saved_results.append(result)
            if result.get("error") and result.get("current_graph_id"):
                raise JobPartialFailure(result["error"], {
                    "id": result["current_graph_id"],
                    "retryable": False,
                    "complete": False,
                    "warnings": [result["error"]],
                })
            return result

        with patch(
            "app.services.graph_generation.chunk_content",
            return_value=[{"text": "Synthetic source material", "chunk_index": 0}],
        ), patch("app.services.graph_generation.embed_texts", return_value=[[]]), patch(
            "app.services.graph_generation.save_content_chunks", side_effect=OSError("synthetic chunk write failure")
        ):
            job_id = start_job(runner, title="partial save", timeout_seconds=5)
            final = self._wait_for_terminal(job_id)

        self.assertEqual(final["status"], "error")
        graph_id = saved_results[0]["current_graph_id"]
        self.assertEqual(final["result"]["id"], graph_id)
        self.assertFalse(final["result"]["retryable"])
        self.assertFalse(final["retryable"])
        self.assertIsNotNone(repository.get_graph(graph_id))
        self.assertIsNone(retry_job(job_id))

    def test_post_save_phase_receipt_failures_preserve_core_and_require_explicit_resume(self):
        import uuid

        from app.services.graph_generation import save_generated_graph
        from app.web.routers import graphs as graph_routes
        from app.web.schemas import GenerateRequest, ResumeRequest

        content = "Synthetic source material for cancellation tests."
        quote = content[:16]
        node_template = {
            "label": "阶段四隔离节点",
            "note": "仅用于验证显式续跑不会重放已完成阶段。",
            "node_type": "concept",
            "evidence": [{"quote": quote, "start": 0, "end": len(quote)}],
            "related_nodes": [],
        }

        def phase_rows(job_id, graph_id):
            connection = sqlite3.connect(config.DATABASE_PATH)
            try:
                return connection.execute(
                    """SELECT phase_key, status, result_json, attempt
                       FROM generation_job_phases
                       WHERE job_id = ? AND graph_id = ?
                       ORDER BY phase_key""",
                    (job_id, graph_id),
                ).fetchall()
            finally:
                connection.close()

        def effect_counts(graph_id):
            connection = sqlite3.connect(config.DATABASE_PATH)
            try:
                return {
                    "mentions": int(connection.execute(
                        "SELECT COUNT(*) FROM generation_alignment_mentions WHERE graph_id = ?",
                        (graph_id,),
                    ).fetchone()[0]),
                    "memory": int(connection.execute(
                        "SELECT COUNT(*) FROM memory_snapshots WHERE graph_id = ?",
                        (graph_id,),
                    ).fetchone()[0]),
                    "quiz": int(connection.execute(
                        "SELECT COUNT(*) FROM quiz_questions WHERE graph_id = ?",
                        (graph_id,),
                    ).fetchone()[0]),
                    "review": int(connection.execute(
                        "SELECT COUNT(*) FROM review_progress WHERE graph_id = ?",
                        (graph_id,),
                    ).fetchone()[0]),
                    "history": int(connection.execute(
                        """SELECT COUNT(*) FROM review_history h
                           JOIN review_progress p ON p.id = h.review_progress_id
                           WHERE p.graph_id = ?""",
                        (graph_id,),
                    ).fetchone()[0]),
                }
            finally:
                connection.close()

        for phase_key in ("auto_link", "quiz"):
            with self.subTest(phase=phase_key):
                node = {"id": f"cancel-fixture-{uuid.uuid4().hex}", **node_template}
                contract = {
                    "schema_version": "knowledge-contract/v1",
                    "main_question": "合成保存合同是什么？",
                    "key_points": [],
                    "nodes": [node],
                    "relations": [],
                    "sources": [],
                    "quality_issues": [],
                }
                builder = StateGraph(AgentState)

                def save_synthetic_graph(state):
                    saved = save_generated_graph(
                        content=state["user_input"],
                        input_type="text",
                        source_name="Synthetic source",
                        graph_mermaid="",
                        graph_markdown="# Synthetic graph\n\n- 阶段四隔离节点",
                        node_payloads=json.dumps([node], ensure_ascii=False),
                        knowledge_contract=contract,
                        long_text_tier="S",
                        long_text_chunks=[],
                        chapter_payloads=[],
                    )
                    return {
                        key: saved[key]
                        for key in ("current_graph_id", "long_text_chapter_graph_ids", "error")
                        if key in saved
                    }

                builder.add_node("save_graph", save_synthetic_graph)
                builder.set_entry_point("save_graph")
                builder.add_edge("save_graph", END)
                compiled = builder.compile()
                trigger_name = f"fail_{phase_key}_receipt"
                connection = sqlite3.connect(config.DATABASE_PATH)
                try:
                    connection.execute(
                        f"""CREATE TRIGGER {trigger_name}
                            BEFORE UPDATE OF status ON generation_job_phases
                            WHEN NEW.phase_key = '{phase_key}' AND NEW.status = 'done'
                            BEGIN SELECT RAISE(ABORT, 'synthetic phase receipt failure'); END"""
                    )
                    connection.commit()
                finally:
                    connection.close()

                try:
                    with patch.object(graph_routes, "get_graph_runner", return_value=compiled), patch(
                        "app.services.graph_generation.chunk_content", return_value=[]
                    ):
                        response = graph_routes.generate_graph_async(GenerateRequest(
                            content=content,
                            auto_link=True,
                        ))
                        job_id = response["data"]["id"]
                        failed = self._wait_for_terminal(job_id, timeout=10.0)

                    graph_id = failed["persisted_graph_id"]
                    self.assertTrue(graph_id)
                    self.assertEqual(failed["status"], "error", failed)
                    self.assertEqual(failed["error_code"], "graph_saved_partial")
                    self.assertTrue(failed["core_saved"])
                    self.assertTrue(failed["resumable"])
                    self.assertFalse(failed["retryable"])
                    self.assertEqual(failed["result"]["id"], graph_id)
                    self.assertTrue(failed["result"]["core_saved"])
                    self.assertFalse(failed["result"]["complete"])
                    self.assertTrue(failed["result"]["resumable"])
                    self.assertFalse(failed["result"]["retryable"])
                    self.assertIsNotNone(repository.get_graph(graph_id))
                    self.assertIsNone(retry_job(job_id))

                    before_resume = phase_rows(job_id, graph_id)
                    before_done = {
                        row[0]: row[1:]
                        for row in before_resume
                        if row[1] == "done"
                    }
                    self.assertNotIn(phase_key, before_done)
                    self.assertIn("alignment", before_done)
                    self.assertIn("memory", before_done)
                    if phase_key == "quiz":
                        self.assertIn("auto_link", before_done)
                    counts_before_resume = effect_counts(graph_id)
                    self.assertEqual(counts_before_resume["quiz"], 0)
                    self.assertEqual(counts_before_resume["review"], 0)
                finally:
                    connection = sqlite3.connect(config.DATABASE_PATH)
                    try:
                        connection.execute(f"DROP TRIGGER IF EXISTS {trigger_name}")
                        connection.commit()
                    finally:
                        connection.close()

                resume_response = graph_routes.resume_generation_postprocessing(
                    job_id,
                    ResumeRequest(
                        graph_id=graph_id,
                        request_id=f"resume_{uuid.uuid4().hex}",
                    ),
                )
                self.assertEqual(resume_response["data"]["id"], job_id)
                completed = self._wait_for_terminal(job_id, timeout=10.0)
                self.assertEqual(completed["status"], "done", completed)
                self.assertEqual(completed["attempt"], 2)
                self.assertEqual(completed["persisted_graph_id"], graph_id)
                self.assertEqual(completed["result"]["id"], graph_id)
                self.assertTrue(completed["result"]["core_saved"])
                self.assertTrue(completed["result"]["complete"])
                self.assertFalse(completed["resumable"])
                self.assertFalse(completed["retryable"])

                after_resume = phase_rows(job_id, graph_id)
                after_done = {row[0]: row[1:] for row in after_resume if row[1] == "done"}
                for completed_phase, previous_receipt in before_done.items():
                    self.assertEqual(after_done[completed_phase], previous_receipt)
                counts_after_resume = effect_counts(graph_id)
                for key in ("mentions", "memory", "history"):
                    self.assertEqual(counts_after_resume[key], counts_before_resume[key])
                self.assertEqual(counts_after_resume["quiz"], 1)
                self.assertEqual(counts_after_resume["review"], 1)

    def test_react_partial_json_keeps_error_and_sync_api_returns_nonretryable_identity(self):
        from app.graph.agent import _extract_graph_updates
        from app.web.routers import graphs as graph_routes
        from app.web.schemas import GenerateRequest

        graph_id = repository.create_graph(
            title="Synthetic partially saved graph",
            markdown_outline="# Synthetic partial",
            raw_content="Synthetic source material for cancellation tests.",
        )
        observation = json.dumps({
            "graph_id": graph_id,
            "error": "synthetic structure write failure",
            "retryable": False,
            "partial": True,
        })
        builder = StateGraph(AgentState)
        builder.add_node(
            "react_result",
            lambda _state: _extract_graph_updates(observation, "tool_generate_graph"),
        )
        builder.set_entry_point("react_result")
        builder.add_edge("react_result", END)

        with patch.object(graph_routes, "get_graph_runner", return_value=builder.compile()):
            response = graph_routes.generate_graph(GenerateRequest(
                content="Synthetic source material for cancellation tests.",
                auto_link=False,
            ))

        self.assertTrue(response["ok"])
        self.assertEqual(response["data"]["id"], graph_id)
        self.assertFalse(response["data"]["complete"])
        self.assertFalse(response["data"]["retryable"])
        self.assertIn("synthetic structure write failure", response["data"]["warnings"][0])

    def test_low_level_create_graph_tool_obeys_precommit_cancellation(self):
        from app.tools.knowledge_graph import tool_create_graph

        job = self._active_job(cancelled=True)
        with job_context(job), self.assertRaises(JobCancelled):
            tool_create_graph.invoke({"title": "Synthetic direct graph"})
        self.assertEqual(self._count("knowledge_graphs"), 0)


if __name__ == "__main__":
    unittest.main()
