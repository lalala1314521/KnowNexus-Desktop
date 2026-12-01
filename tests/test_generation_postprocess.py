"""Isolated SQLite coverage for the shared persisted-generation dispatcher.

This module deliberately makes no provider, model, or network calls. Tests use a
real saved synthetic core, deterministic n-gram vectors, and a stub structured
response for the memory phase.
"""

from __future__ import annotations

import importlib.abc
import ipaddress
import json
import os
import socket
import sys
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch


_ISOLATION_ENV = {
    "PYTHON_DOTENV_DISABLED": "1",
    "DATABASE_PATH": "",
    "EMBEDDING_PROVIDER": "ngram",
    "SEMANTIC_ALIGN_ENABLED": "0",
    "CONCEPT_LLM_DISAMBIGUATION": "0",
    "DEEPSEEK_API_KEY": "",
    "MOONSHOT_API_KEY": "",
    "OPENAI_API_KEY": "",
    "OPENAI_COMPATIBLE_API_KEY": "",
    "OPENAI_BASE_URL": "",
    "ANTHROPIC_API_KEY": "",
    "GOOGLE_API_KEY": "",
    "GEMINI_API_KEY": "",
    "COHERE_API_KEY": "",
    "QWEN_API_KEY": "",
    "DASHSCOPE_API_KEY": "",
    "TAVILY_API_KEY": "",
    "MODEL_VAULT_KEY": "",
    "OPEN_METEO_API_KEY": "",
    "HF_TOKEN": "",
    "HF_HUB_OFFLINE": "1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "TRANSFORMERS_OFFLINE": "1",
}
_FORBIDDEN_IMPORTS = {
    "openai", "langchain_openai", "langchain_deepseek", "anthropic", "cohere",
    "sentence_transformers", "transformers", "torch", "huggingface_hub",
}
_ORIGINAL_ENV = {key: os.environ.get(key) for key in _ISOLATION_ENV}
_BOOTSTRAP_TEMP = tempfile.TemporaryDirectory(prefix="lca-generation-postprocess-bootstrap-")
for _key, _value in _ISOLATION_ENV.items():
    os.environ[_key] = (
        str(Path(_BOOTSTRAP_TEMP.name) / "placeholder.sqlite3")
        if _key == "DATABASE_PATH" else _value
    )
_GUARD_STATE: dict[str, object] = {}


def _loopback(host: object) -> bool:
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
    class _NoProviderOrModelImports(importlib.abc.MetaPathFinder):
        def find_spec(self, fullname, path=None, target=None):
            if fullname.split(".", 1)[0] in _FORBIDDEN_IMPORTS:
                raise ImportError(f"postprocess test blocked provider/model import: {fullname}")
            return None

    original_connect = socket.socket.connect
    original_connect_ex = socket.socket.connect_ex
    original_getaddrinfo = socket.getaddrinfo

    def guarded_connect(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _loopback(host):
            raise OSError("postprocess test blocked non-loopback networking")
        return original_connect(sock, address)

    def guarded_connect_ex(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _loopback(host):
            raise OSError("postprocess test blocked non-loopback networking")
        return original_connect_ex(sock, address)

    def guarded_getaddrinfo(host, *args, **kwargs):
        if not _loopback(host):
            raise OSError("postprocess test blocked non-loopback DNS")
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


def _remove_guards() -> None:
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


class GenerationPostprocessDispatcherTest(unittest.TestCase):
    _CONFIG_FIELDS = (
        "DATABASE_PATH", "EMBEDDING_PROVIDER", "EMBEDDING_MODEL", "EMBEDDING_DIM",
        "SEMANTIC_ALIGN_ENABLED", "CONCEPT_LLM_DISAMBIGUATION", "DEEPSEEK_API_KEY",
        "MOONSHOT_API_KEY", "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY",
        "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "COHERE_API_KEY",
        "QWEN_API_KEY", "DASHSCOPE_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
        "OPEN_METEO_API_KEY",
    )

    @classmethod
    def setUpClass(cls):
        bootstrap_env = dict(_ISOLATION_ENV)
        bootstrap_env["DATABASE_PATH"] = str(
            Path(_BOOTSTRAP_TEMP.name) / "placeholder.sqlite3"
        )
        cls._env_patch = patch.dict(os.environ, bootstrap_env, clear=False)
        cls._env_patch.start()
        _install_guards()
        loaded = _FORBIDDEN_IMPORTS.intersection(
            name.split(".", 1)[0] for name in sys.modules
        )
        if loaded:
            raise AssertionError(f"provider/model imports loaded before isolation: {sorted(loaded)}")

        from app.config import config
        from app.memory.database import get_connection, init_db
        from app.memory.repos import generation_job_repo
        from app.memory.repos.generation_phase_repo import verify_core_manifest
        from app.services import jobs

        cls.config = config
        cls.get_connection = staticmethod(get_connection)
        cls.init_db = staticmethod(init_db)
        cls.generation_job_repo = generation_job_repo
        cls.verify_core_manifest = staticmethod(verify_core_manifest)
        cls.jobs = jobs
        cls._original_config = {
            field: (field in vars(config), getattr(config, field, None))
            for field in cls._CONFIG_FIELDS
        }

    @classmethod
    def tearDownClass(cls):
        for field, (was_instance_value, value) in cls._original_config.items():
            if was_instance_value:
                setattr(cls.config, field, value)
            else:
                vars(cls.config).pop(field, None)
        _remove_guards()
        cls._env_patch.stop()
        for key, value in _ORIGINAL_ENV.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        _BOOTSTRAP_TEMP.cleanup()

    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="lca-generation-postprocess-")
        self.database_path = str(Path(self._temp.name) / "isolated.sqlite3")
        self.config.DATABASE_PATH = self.database_path
        self.config.EMBEDDING_PROVIDER = "ngram"
        self.config.SEMANTIC_ALIGN_ENABLED = False
        self.config.CONCEPT_LLM_DISAMBIGUATION = False
        for field in self._CONFIG_FIELDS:
            if field.endswith("_API_KEY") or field in {"MODEL_VAULT_KEY", "HF_TOKEN"}:
                if hasattr(self.config, field):
                    setattr(self.config, field, "")
        self.init_db()

    def tearDown(self):
        self._temp.cleanup()

    def _new_job(self, *, content: str, auto_link: bool = True) -> dict:
        job_id = "g" + uuid.uuid4().hex[:11]
        owner = uuid.uuid4().hex
        runtime_id = self.jobs._runtime_id
        payload = {"content": content, "auto_link": auto_link}
        self.generation_job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=1,
            payload=payload,
            title="Synthetic postprocess fixture",
            timeout_seconds=180,
            attempt=1,
            retry_of=None,
            runtime_id=runtime_id,
            path=self.database_path,
        )
        claimed = self.generation_job_repo.claim_job(
            job_id,
            attempt=1,
            owner_token=owner,
            runtime_id=runtime_id,
            path=self.database_path,
        )
        if not claimed:
            raise AssertionError("synthetic generation fixture could not be claimed")
        return {
            **claimed,
            "id": job_id,
            "kind": "graph_generation",
            "payload": payload,
            "status": "running",
            "attempt": 1,
            "attempt_mode": "generate",
            "timeout_seconds": 180.0,
            "_attempt_mode": "generate",
            "_persisted": True,
            "_owner_token": owner,
            "_runtime_id": runtime_id,
            "_database_path": self.database_path,
            "trace": [],
            "total_tokens": 0,
        }

    def _save_core(self, job: dict, content: str) -> str:
        from app.services import graph_generation, source_storage
        from app.services.jobs import job_context

        node = {
            "id": "synthetic-node",
            "label": "Synthetic concept",
            "note": "Synthetic node detail.",
            "node_type": "concept",
            "order_index": 0,
            "evidence": [],
        }
        contract = {
            "schema_version": "knowledge-contract/v1",
            "main_question": "What does this synthetic material explain?",
            "key_points": ["Synthetic durable core."],
            "nodes": [node],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        }
        with (
            patch.object(source_storage, "_index_ready_source_version"),
            patch.object(
                graph_generation,
                "embed_texts_detailed",
                return_value={"vectors": [], "semantic_available": False, "space": None},
            ),
            job_context(job),
        ):
            saved = graph_generation.save_generated_graph(
                content=content,
                input_type="text",
                source_name="synthetic-postprocess-source",
                graph_mermaid="graph TD\n    A[Synthetic concept]",
                graph_markdown="# Synthetic graph\n\nSynthetic durable core.",
                node_payloads=json.dumps([node], ensure_ascii=False),
                long_text_tier="S",
                long_text_chunks=[{
                    "text": content,
                    "chunk_index": 0,
                    "char_start": 0,
                    "char_end": len(content),
                }],
                chapter_payloads=[],
                knowledge_contract=contract,
            )
        if saved.get("error") or not saved.get("current_graph_id"):
            raise AssertionError(f"synthetic core save failed: {saved}")
        return str(saved["current_graph_id"])

    def _read_rows(self, sql: str, params: tuple = ()) -> list[dict]:
        conn = self.get_connection(self.database_path)
        try:
            return [dict(row) for row in conn.execute(sql, params).fetchall()]
        finally:
            conn.close()

    @staticmethod
    def _memory_runtime_stub():
        return ({"code_sha256": "a" * 64, "mode": "stub"}, object())

    def test_initial_dispatch_runs_enabled_phases_and_returns_safe_saved_result(self):
        from app.services import generation_postprocess
        from app.services.generation_result import build_persisted_generation_result

        content = "Synthetic content used to verify a saved graph and its four post-save phases."
        job = self._new_job(content=content, auto_link=True)
        graph_id = self._save_core(job, content)
        manifest = self.verify_core_manifest(job["id"], path=self.database_path)["manifest"]
        calls = []

        def structured_stub(prompt, *, llm=None, retries=1):
            calls.append((bool(prompt), llm is not None, retries))
            return {"summary": "Synthetic summary", "key_points": ["Synthetic point"]}

        with (
            patch.object(generation_postprocess, "_memory_runtime", self._memory_runtime_stub),
            patch("app.services.llm.invoke_structured", side_effect=structured_stub),
        ):
            postprocess = generation_postprocess.run_postprocess(manifest, job)
        result = build_persisted_generation_result(
            manifest,
            postprocess,
            job,
            stream_result={
                "generation_cache": {
                    "status": "miss",
                    "reason": "cache_write_failed",
                    "key": "must-not-leak",
                },
            },
        )

        self.assertEqual([item["phase_key"] for item in postprocess["phase_receipts"]], [
            "alignment", "memory", "auto_link", "quiz",
        ])
        self.assertTrue(postprocess["complete"])
        self.assertTrue(result["complete"])
        self.assertEqual(result["id"], graph_id)
        self.assertEqual(result["generation_cache"], {"status": "miss"})
        self.assertNotIn("key", result["generation_cache"])
        self.assertEqual(len(calls), 1)
        self.assertEqual(self._read_rows(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job["id"],)
        )[0]["graph_id"], graph_id)
        self.assertEqual(len(self._read_rows(
            "SELECT id FROM memory_snapshots WHERE graph_id = ?", (graph_id,)
        )), 1)
        self.assertEqual(len(self._read_rows(
            "SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,)
        )), 1)
        json.dumps(result, ensure_ascii=False, allow_nan=False)

    def test_checkpoint_resume_keeps_root_and_skips_unfinished_alignment_replay(self):
        from app.memory.repos import generation_phase_repo
        from app.services import concept_alignment, generation_postprocess
        from app.services.jobs import JobTimeout
        from app.services.generation_result import build_persisted_generation_result

        content = "Synthetic core for explicit post-save checkpoint recovery."
        job = self._new_job(content=content, auto_link=True)
        graph_id = self._save_core(job, content)
        manifest = self.verify_core_manifest(job["id"], path=self.database_path)["manifest"]
        alignment_identity = generation_postprocess._alignment_runtime()
        with (
            patch.object(
                generation_postprocess,
                "_alignment_runtime",
                return_value=alignment_identity,
            ),
            patch.object(
                concept_alignment,
                "apply_concept_link_candidates",
                side_effect=JobTimeout("synthetic interruption after checkpoint"),
            ),
            self.assertRaises(JobTimeout),
        ):
            generation_postprocess.run_postprocess(manifest, job)

        phase_rows = generation_phase_repo.list_phases(job["id"], self.database_path)
        alignment = next(item for item in phase_rows if item["phase_key"] == "alignment")
        self.assertEqual(alignment["status"], "running")
        self.assertTrue(self._read_rows(
            "SELECT node_id FROM generation_alignment_mentions WHERE graph_id = ?", (graph_id,)
        ))
        self.assertTrue(self.generation_job_repo.finish_job(
            job["id"],
            attempt=1,
            owner_token=job["_owner_token"],
            runtime_id=job["_runtime_id"],
            status="error",
            stage="synthetic interruption",
            result={
                "id": graph_id,
                "complete": False,
                "core_saved": True,
                "resumable": True,
                "retryable": False,
                "warnings": ["synthetic process interruption"],
            },
            error="synthetic process interruption",
            error_code="worker_error",
            retryable=False,
            elapsed_ms=1,
            total_tokens=0,
            trace=[],
            path=self.database_path,
        ))
        attempt, created, reason, code = self.generation_job_repo.create_post_save_attempt(
            job["id"],
            expected_graph_id=graph_id,
            request_id="resume-after-checkpoint",
            runtime_id=job["_runtime_id"],
            path=self.database_path,
        )
        self.assertTrue(created, (reason, code))
        self.assertEqual(attempt, 2)
        owner = uuid.uuid4().hex
        claimed = self.generation_job_repo.claim_job(
            job["id"],
            attempt=attempt,
            owner_token=owner,
            runtime_id=job["_runtime_id"],
            path=self.database_path,
        )
        self.assertIsNotNone(claimed)
        resumed = {
            **claimed,
            "id": job["id"],
            "kind": "graph_generation",
            "attempt": attempt,
            "attempt_mode": "post_save",
            "_attempt_mode": "post_save",
            "_persisted": True,
            "_owner_token": owner,
            "_runtime_id": job["_runtime_id"],
            "_database_path": self.database_path,
            "payload": None,
            "timeout_seconds": 180.0,
            "trace": [],
            "total_tokens": 0,
        }
        model_calls = []

        def structured_stub(prompt, *, llm=None, retries=1):
            model_calls.append(True)
            return {"summary": "Recovered synthetic summary", "key_points": []}

        with (
            patch.object(generation_postprocess, "_memory_runtime", self._memory_runtime_stub),
            patch("app.services.llm.invoke_structured", side_effect=structured_stub),
        ):
            postprocess = generation_postprocess.run_postprocess(manifest, resumed)
        result = build_persisted_generation_result(manifest, postprocess, resumed)

        self.assertTrue(postprocess["complete"])
        self.assertEqual(result["id"], graph_id)
        self.assertNotIn("concept_report", result)
        self.assertEqual(len(model_calls), 1)
        self.assertEqual(len(self._read_rows(
            "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job["id"],)
        )), 1)
        self.assertEqual(len(self._read_rows(
            "SELECT node_id FROM generation_alignment_mentions WHERE graph_id = ?", (graph_id,)
        )), 1)
        with self.assertRaises(RuntimeError):
            self.jobs.ensure_job_active(job)

    def test_compact_quiz_checkpoint_binds_sorted_complete_inputs_without_text_copy(self):
        from app.services.generation_postprocess import (
            _compile_quiz_plan,
            _quiz_work_matches,
        )
        from app.services.graph_management import _quiz_for_node
        from app.memory.repos.generation_phase_repo import MAX_PHASE_CHECKPOINT_BYTES

        nodes = [
            {
                "id": f"node-{index:03d}",
                "label": f"Synthetic concept {index}",
                "note": f"Long synthetic note {index}. " + ("x" * 2048),
                "node_type": "concept",
                "related_nodes": ["", "node-000"] if index else [],
            }
            for index in range(80)
        ]
        _application_nodes, digests = _compile_quiz_plan(nodes, _quiz_for_node)
        _reordered_nodes, reordered_digests = _compile_quiz_plan(list(reversed(nodes)), _quiz_for_node)
        work = {
            "work_kind": "quiz-candidates/v1",
            "phase_input_sha256": "f" * 64,
            "spec_version": "fixture-quiz/v1",
            **digests,
        }
        encoded = json.dumps(work, ensure_ascii=False, sort_keys=True).encode("utf-8")
        self.assertEqual(digests, reordered_digests)
        self.assertEqual(digests["node_count"], len(nodes))
        self.assertLess(len(encoded), MAX_PHASE_CHECKPOINT_BYTES)
        self.assertNotIn(b"Long synthetic note", encoded)
        self.assertNotIn(b"answer", encoded)
        self.assertTrue(_quiz_work_matches(work, digests, "fixture-quiz/v1"))
        changed = [dict(node) for node in nodes]
        changed[0]["note"] += " changed"
        _changed_nodes, changed_digests = _compile_quiz_plan(changed, _quiz_for_node)
        self.assertFalse(_quiz_work_matches(work, changed_digests, "fixture-quiz/v1"))

    def test_oversize_memory_model_output_uses_explicit_bounded_fallback(self):
        from app.services import generation_postprocess

        job = {"status": "running", "_persisted": False}
        identity = {"code_sha256": "b" * 64, "mode": "stub"}
        with (
            patch.object(generation_postprocess, "_memory_source", return_value="Synthetic fallback title\nBody"),
            patch(
                "app.services.llm.invoke_structured",
                return_value={"summary": "x" * 60000, "key_points": ["oversized"]},
            ),
        ):
            work = generation_postprocess._prepare_memory_work(
                job,
                graph_id="synthetic-graph",
                input_sha="c" * 64,
                core_sha="d" * 64,
                identity=identity,
                llm=object(),
            )
        self.assertEqual(work["memory_status"], "fallback_oversize_output")
        self.assertEqual(work["summary"], "Synthetic fallback title")
        self.assertEqual(work["key_points"], [])
        self.assertLessEqual(
            len(json.dumps(work, ensure_ascii=False).encode("utf-8")),
            generation_postprocess.MAX_MEMORY_WORK_BYTES,
        )

