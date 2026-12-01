"""Isolated contracts for fenced graph-generation core saves.

Run with ``.venv/Scripts/python.exe -B -m unittest discover -s tests -p test_generation_core_save.py -v``.
Only synthetic text and fresh SQLite databases are used; provider/model imports and
non-loopback sockets are blocked before application modules load.
"""

from __future__ import annotations

import hashlib
import importlib.abc
import ipaddress
import json
import os
import socket
import sqlite3
import sys
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch


_ROOT = Path(__file__).resolve().parents[1]
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

_ISOLATED_ENV_KEYS = (
    "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_BASE_URL",
    "DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "GEMINI_API_KEY",
    "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "QWEN_API_KEY",
    "MOONSHOT_API_KEY", "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL",
    "TAVILY_API_KEY", "OPEN_METEO_API_KEY", "MODEL_VAULT_KEY", "HF_TOKEN",
    "PYTHON_DOTENV_DISABLED", "HF_HUB_OFFLINE", "HF_HUB_DISABLE_IMPLICIT_TOKEN",
    "TRANSFORMERS_OFFLINE", "EMBEDDING_PROVIDER", "SEMANTIC_ALIGN_ENABLED", "DATABASE_PATH",
)
_ORIGINAL_ENV = {key: os.environ.get(key) for key in _ISOLATED_ENV_KEYS}
_BOOTSTRAP_TEMP = tempfile.TemporaryDirectory(prefix="lca-generation-core-save-bootstrap-20261003-")
for _key in _ISOLATED_ENV_KEYS:
    if _key == "DATABASE_PATH":
        continue
    os.environ[_key] = ""
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["EMBEDDING_PROVIDER"] = "ngram"
os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
os.environ["DATABASE_PATH"] = str(Path(_BOOTSTRAP_TEMP.name) / "placeholder.db")

_FORBIDDEN_IMPORTS = {
    "openai", "langchain_openai", "langchain_deepseek", "sentence_transformers",
    "transformers", "torch", "huggingface_hub",
}
_GUARD: dict[str, object] = {}
_TEST_DB_PREFIX = "lca-generation-core-save-20261003-"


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
    class NoProviderOrModelImports(importlib.abc.MetaPathFinder):
        def find_spec(self, fullname, path=None, target=None):
            if fullname.split(".", 1)[0] in _FORBIDDEN_IMPORTS:
                raise ImportError(f"isolated core-save test blocked import: {fullname}")
            return None

    original_connect = socket.socket.connect
    original_connect_ex = socket.socket.connect_ex
    original_getaddrinfo = socket.getaddrinfo

    def guarded_connect(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _loopback(host):
            raise OSError("isolated core-save test blocked non-loopback network access")
        return original_connect(sock, address)

    def guarded_connect_ex(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _loopback(host):
            raise OSError("isolated core-save test blocked non-loopback network access")
        return original_connect_ex(sock, address)

    def guarded_getaddrinfo(host, *args, **kwargs):
        if not _loopback(host):
            raise OSError("isolated core-save test blocked non-loopback DNS")
        return original_getaddrinfo(host, *args, **kwargs)

    finder = NoProviderOrModelImports()
    sys.meta_path.insert(0, finder)
    socket.socket.connect = guarded_connect
    socket.socket.connect_ex = guarded_connect_ex
    socket.getaddrinfo = guarded_getaddrinfo
    _GUARD.update({
        "finder": finder,
        "connect": original_connect,
        "connect_ex": original_connect_ex,
        "getaddrinfo": original_getaddrinfo,
    })


def _restore_guards() -> None:
    finder = _GUARD.pop("finder", None)
    if finder is not None:
        try:
            sys.meta_path.remove(finder)
        except ValueError:
            pass
    if "connect" in _GUARD:
        socket.socket.connect = _GUARD.pop("connect")
        socket.socket.connect_ex = _GUARD.pop("connect_ex")
        socket.getaddrinfo = _GUARD.pop("getaddrinfo")


class GenerationCoreSaveTest(unittest.TestCase):
    _CONFIG_ATTRS = (
        "DATABASE_PATH", "EMBEDDING_PROVIDER", "SEMANTIC_ALIGN_ENABLED",
        "DEEPSEEK_API_KEY", "OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY",
        "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
    )

    @classmethod
    def setUpClass(cls):
        _install_guards()
        loaded = _FORBIDDEN_IMPORTS.intersection(
            module.split(".", 1)[0] for module in sys.modules
        )
        if loaded:
            raise AssertionError(f"provider/model imports loaded before isolation: {sorted(loaded)}")
        from app.config import config
        from app.memory.database import get_connection, init_db
        from app.memory.repos import generation_job_repo, graph_repo, source_repo
        from app.memory.repos.generation_phase_repo import (
            JobOwnerError,
            verify_core_manifest,
        )
        from app.services import graph_generation, jobs, source_storage
        from app.services.jobs import begin_generation_commit, job_context, record_generation_saved

        cls.config = config
        cls.get_connection = staticmethod(get_connection)
        cls.init_db = staticmethod(init_db)
        cls.generation_job_repo = generation_job_repo
        cls.graph_repo = graph_repo
        cls.source_repo = source_repo
        cls.JobOwnerError = JobOwnerError
        cls.verify_core_manifest = staticmethod(verify_core_manifest)
        cls.graph_generation = graph_generation
        cls.jobs = jobs
        cls.source_storage = source_storage
        cls.begin_generation_commit = staticmethod(begin_generation_commit)
        cls.job_context = staticmethod(job_context)
        cls.record_generation_saved = staticmethod(record_generation_saved)
        cls._original_config_values = {
            name: (name in vars(config), getattr(config, name, None))
            for name in cls._CONFIG_ATTRS
        }

    @classmethod
    def tearDownClass(cls):
        for name, (was_instance_value, value) in cls._original_config_values.items():
            if was_instance_value:
                setattr(cls.config, name, value)
            else:
                vars(cls.config).pop(name, None)
        _restore_guards()
        for key, value in _ORIGINAL_ENV.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        _BOOTSTRAP_TEMP.cleanup()

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix=_TEST_DB_PREFIX)
        self.db_path = str(Path(self.temporary.name) / "isolated.db")
        self.config.DATABASE_PATH = self.db_path
        self.config.EMBEDDING_PROVIDER = "ngram"
        self.config.SEMANTIC_ALIGN_ENABLED = False
        self.config.DEEPSEEK_API_KEY = ""
        self.config.OPENAI_API_KEY = ""
        self.config.OPENAI_COMPATIBLE_API_KEY = ""
        self.config.GEMINI_API_KEY = ""
        self.config.ANTHROPIC_API_KEY = ""
        self.config.TAVILY_API_KEY = ""
        self.config.MODEL_VAULT_KEY = ""
        self.init_db()

    def tearDown(self):
        self.temporary.cleanup()

    def _new_job(self, *, content: str = "Synthetic generation source.") -> dict:
        job_id = uuid.uuid4().hex
        owner_token = uuid.uuid4().hex
        runtime_id = uuid.uuid4().hex
        self.generation_job_repo.create_job(
            job_id=job_id,
            kind="graph_generation",
            payload_version=1,
            payload={"content": content, "auto_link": False},
            title="Synthetic core-save job",
            timeout_seconds=180,
            attempt=1,
            retry_of=None,
            runtime_id=runtime_id,
            path=self.db_path,
        )
        claimed = self.generation_job_repo.claim_job(
            job_id,
            attempt=1,
            owner_token=owner_token,
            runtime_id=runtime_id,
            path=self.db_path,
        )
        if not claimed:
            raise AssertionError("synthetic generation job could not be claimed")
        return {
            **claimed,
            "id": job_id,
            "kind": "graph_generation",
            "status": "running",
            "attempt": 1,
            "timeout_seconds": 180,
            "commit_started": False,
            "save_completed": False,
            "core_saved": False,
            "_persisted": True,
            "_owner_token": owner_token,
            "_runtime_id": runtime_id,
            "_database_path": self.db_path,
        }

    def _begin_commit(self, job: dict) -> None:
        with self.job_context(job):
            self.begin_generation_commit(job)

    def _node(self, text: str, node_id: str = "synthetic-node") -> dict:
        quote = text[: min(12, len(text))]
        return {
            "id": node_id,
            "label": "合成概念",
            "note": "隔离保存合同",
            "node_type": "concept",
            "evidence": [{"quote": quote, "start": 0, "end": len(quote)}],
        }

    def _contract(self, text: str, *, node_id: str = "synthetic-node") -> dict:
        return {
            "schema_version": "knowledge-contract/v1",
            "main_question": "合成材料说明什么？",
            "key_points": [],
            "nodes": [self._node(text, node_id)],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        }

    @staticmethod
    def _chunk(text: str) -> dict:
        return {"text": text, "chunk_index": 0, "char_start": 0, "char_end": len(text)}

    def _save(
        self,
        job: dict,
        content: str,
        *,
        tier: str = "S",
        chapters: list[dict] | None = None,
        source_id: str | None = None,
        source_version_id: str | None = None,
    ) -> dict:
        node_payloads = [self._node(content)]
        with (
            patch.object(self.source_storage, "_index_ready_source_version"),
            patch.object(
                self.graph_generation,
                "embed_texts_detailed",
                return_value={"vectors": [], "semantic_available": False, "space": None},
            ),
            self.job_context(job),
        ):
            return self.graph_generation.save_generated_graph(
                content=content,
                input_type="text",
                source_name="synthetic-core-source",
                source_id=source_id,
                source_version_id=source_version_id,
                graph_mermaid="graph TD\n    A[合成概念]",
                graph_markdown="# Synthetic graph\n\n- 合成概念",
                node_payloads=json.dumps(node_payloads, ensure_ascii=False),
                knowledge_contract=self._contract(content),
                long_text_tier=tier,
                long_text_chunks=[self._chunk(content)],
                chapter_payloads=chapters or [],
            )

    def _source_version(self, content: str) -> tuple[str, str]:
        source = self.source_repo.get_or_create_source(
            canonical_key=f"synthetic-core:{uuid.uuid4().hex}",
            title="Synthetic source",
            source_type="SYNTHETIC_TEST",
            source_name="synthetic.txt",
        )
        version = self.source_repo.create_version(
            source_id=source["id"],
            content_hash=hashlib.sha256(content.encode("utf-8")).hexdigest(),
            original_filename="synthetic.txt",
            mime_type="text/plain",
            original_size=len(content.encode("utf-8")),
            parsed_content=content,
            parse_status="ready",
        )
        return str(source["id"]), str(version["id"])

    def _row(self, sql: str, params: tuple = ()):
        conn = self.get_connection(self.db_path)
        try:
            return conn.execute(sql, params).fetchone()
        finally:
            conn.close()

    def test_real_high_level_short_save_records_full_fact_and_generated_source(self):
        content = "Synthetic source body for a short generated graph."
        job = self._new_job(content=content)
        saved = self._save(job, content)
        self.assertFalse(saved.get("error"), saved)
        graph_id = str(saved["current_graph_id"])
        verified = self.verify_core_manifest(job["id"], path=self.db_path)
        manifest = verified["manifest"]
        self.assertEqual(manifest["root_graph_id"], graph_id)
        self.assertEqual(manifest["save_kind"], "generated")
        self.assertEqual(manifest["chapter_graph_ids"], [])
        self.assertEqual(manifest["post_options"], {"auto_link": False})
        source = self._row("SELECT source_type FROM source_documents WHERE id = ?", (manifest["source"]["source_id"],))
        version = self._row("SELECT parse_status, parsed_content FROM source_versions WHERE id = ?", (manifest["source"]["source_version_id"],))
        self.assertEqual(source["source_type"], "EXTRACTED_TEXT")
        self.assertEqual(version["parse_status"], "ready")
        self.assertEqual(version["parsed_content"], content)
        self.assertTrue(job["save_completed"])

    def test_real_high_level_long_save_records_exact_valid_chapter_span(self):
        content = "opening\nchapter body\nending"
        chapter_text = "chapter body"
        start = content.index(chapter_text)
        job = self._new_job(content=content)
        source_id, version_id = self._source_version(content)
        chapter_node = self._node(chapter_text, "chapter-node")
        chapter = {
            "title": "Synthetic chapter",
            "text": chapter_text,
            "char_start": start,
            "char_end": start + len(chapter_text),
            "mermaid": "graph TD\n    A[合成概念]",
            "markdown": "# Synthetic chapter",
            "node_payloads": [chapter_node],
            "knowledge_contract": self._contract(chapter_text, node_id="chapter-node"),
            "chunks": [self._chunk(chapter_text)],
        }
        saved = self._save(
            job, content, tier="L", chapters=[chapter],
            source_id=source_id, source_version_id=version_id,
        )
        self.assertFalse(saved.get("error"), saved)
        self.assertEqual(len(saved["long_text_chapter_graph_ids"]), 1)
        chapter_id = saved["long_text_chapter_graph_ids"][0]
        manifest = self.verify_core_manifest(job["id"], path=self.db_path)["manifest"]
        self.assertEqual(manifest["chapter_graph_ids"], [chapter_id])
        self.assertEqual(len(manifest["graphs"]), 2)
        span = self._row(
            "SELECT source_version_id, char_start, char_end FROM graph_source_spans WHERE graph_id = ?",
            (chapter_id,),
        )
        self.assertEqual(span["source_version_id"], version_id)
        self.assertEqual((span["char_start"], span["char_end"]), (start, start + len(chapter_text)))

    def test_chunk_write_failure_keeps_root_mapping_without_core_fact(self):
        content = "Synthetic source for chunk failure."
        job = self._new_job(content=content)
        with patch.object(self.graph_generation, "save_content_chunks", side_effect=OSError("synthetic chunk failure")):
            saved = self._save(job, content)
        self.assertTrue(saved.get("partial"))
        self.assertTrue(saved.get("current_graph_id"))
        self.assertEqual(self._row("SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job["id"],))["graph_id"], saved["current_graph_id"])
        self.assertIsNone(self._row("SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (job["id"],)))
        self.assertEqual(self._row("SELECT save_completed FROM generation_jobs WHERE job_id = ?", (job["id"],))["save_completed"], 0)

    def test_structure_write_failure_keeps_root_mapping_without_core_fact(self):
        content = "Synthetic source for structure failure."
        job = self._new_job(content=content)
        with patch.object(self.graph_generation.repository, "save_graph_structure", side_effect=OSError("synthetic structure failure")):
            saved = self._save(job, content)
        self.assertTrue(saved.get("partial"))
        self.assertEqual(self._row("SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job["id"],))["graph_id"], saved["current_graph_id"])
        self.assertIsNone(self._row("SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (job["id"],)))

    def test_invalid_chapter_binding_keeps_partial_root_without_core_fact(self):
        content = "opening\nchapter body\nending"
        job = self._new_job(content=content)
        source_id, version_id = self._source_version(content)
        chapter = {
            "title": "Invalid synthetic chapter",
            "text": "chapter body",
            "char_start": 0,
            "char_end": 5,
            "mermaid": "",
            "markdown": "# Invalid chapter",
            "node_payloads": [],
            "knowledge_contract": {"nodes": [], "relations": [], "sources": []},
            "chunks": [],
        }
        saved = self._save(
            job, content, tier="L", chapters=[chapter],
            source_id=source_id, source_version_id=version_id,
        )
        self.assertTrue(saved.get("partial"))
        root_id = str(saved["current_graph_id"])
        self.assertEqual(self._row("SELECT graph_id FROM generation_job_graphs WHERE job_id = ?", (job["id"],))["graph_id"], root_id)
        self.assertIsNone(self._row("SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (job["id"],)))
        self.assertEqual(self._row("SELECT save_completed FROM generation_jobs WHERE job_id = ?", (job["id"],))["save_completed"], 0)

    def test_core_fact_insert_failure_is_reported_partial_and_not_complete(self):
        content = "Synthetic source for core-fact trigger failure."
        job = self._new_job(content=content)
        conn = self.get_connection(self.db_path)
        try:
            conn.execute(
                """CREATE TRIGGER fail_core_fact_insert BEFORE INSERT ON generation_job_core_facts
                   BEGIN SELECT RAISE(ABORT, 'synthetic core-fact failure'); END"""
            )
            conn.commit()
        finally:
            conn.close()
        saved = self._save(job, content)
        self.assertTrue(saved.get("partial"))
        self.assertTrue(saved.get("current_graph_id"))
        self.assertIsNone(self._row("SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (job["id"],)))
        state = self._row("SELECT save_completed, persisted_graph_id FROM generation_jobs WHERE job_id = ?", (job["id"],))
        self.assertEqual(state["save_completed"], 0)
        self.assertEqual(state["persisted_graph_id"], saved["current_graph_id"])

    def test_root_and_immutable_mapping_rollback_together_on_mapping_failure(self):
        job = self._new_job()
        self._begin_commit(job)
        conn = self.get_connection(self.db_path)
        try:
            conn.execute(
                """CREATE TRIGGER fail_core_mapping BEFORE INSERT ON generation_job_graphs
                   BEGIN SELECT RAISE(ABORT, 'synthetic mapping failure'); END"""
            )
            conn.commit()
        finally:
            conn.close()
        with self.job_context(job), self.assertRaises(sqlite3.IntegrityError):
            self.graph_repo.create_graph(
                title="Synthetic atomic root",
                graph_type="markdown",
                markdown_outline="# Synthetic",
                raw_content="Synthetic source body.",
            )
        self.assertEqual(self._row("SELECT COUNT(*) AS count FROM knowledge_graphs")["count"], 0)
        self.assertIsNone(self._row("SELECT persisted_graph_id FROM generation_jobs WHERE job_id = ?", (job["id"],))["persisted_graph_id"])
        self.assertEqual(self._row("SELECT COUNT(*) AS count FROM generation_job_graphs")["count"], 0)

    def test_owner_lease_attempt_database_and_parent_mismatches_are_fenced(self):
        cases = ("owner", "lease", "attempt", "mode")
        for field in cases:
            with self.subTest(field=field):
                job = self._new_job()
                self._begin_commit(job)
                conn = self.get_connection(self.db_path)
                try:
                    if field == "owner":
                        conn.execute("UPDATE generation_jobs SET owner_token = ? WHERE job_id = ?", (uuid.uuid4().hex, job["id"]))
                    elif field == "lease":
                        conn.execute("UPDATE generation_jobs SET lease_expires_at = ? WHERE job_id = ?", (time.time() - 1, job["id"]))
                    elif field == "attempt":
                        conn.execute("UPDATE generation_jobs SET attempt = 2 WHERE job_id = ?", (job["id"],))
                    else:
                        conn.execute("UPDATE generation_job_attempts SET mode = 'post_save' WHERE job_id = ? AND attempt = 1", (job["id"],))
                    conn.commit()
                finally:
                    conn.close()
                with self.job_context(job), self.assertRaises(self.JobOwnerError):
                    self.graph_repo.create_graph(
                        title="Must be fenced", graph_type="markdown",
                        markdown_outline="# Synthetic", raw_content="Synthetic source body.",
                    )

        job = self._new_job()
        self._begin_commit(job)
        other_path = str(Path(self.temporary.name) / "other.db")
        other = self.get_connection(other_path)
        try:
            other.execute("BEGIN IMMEDIATE")
            from app.memory.repos.generation_write_guard import assert_generation_core_write

            with self.assertRaises(self.JobOwnerError):
                assert_generation_core_write(other, job=job)
        finally:
            other.rollback()
            other.close()

        foreign_graph = self.graph_repo.create_graph(
            title="Manual unrelated graph", graph_type="markdown", markdown_outline="# Foreign",
        )
        root_job = self._new_job()
        self._begin_commit(root_job)
        with self.job_context(root_job):
            root_graph = self.graph_repo.create_graph(
                title="Mapped root", graph_type="markdown", markdown_outline="# Root",
            )
            with self.assertRaises(self.JobOwnerError):
                self.graph_repo.create_graph(
                    title="Wrong parent", graph_type="markdown",
                    markdown_outline="# Child", parent_graph_id=foreign_graph,
                )
        self.assertEqual(self._row("SELECT COUNT(*) AS count FROM knowledge_graphs WHERE parent_graph_id = ?", (foreign_graph,))["count"], 0)
        self.assertIsNone(self._row("SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (root_job["id"],)))
        self.assertTrue(root_graph)

    def test_complete_core_blocks_further_writes_and_legacy_marker_is_not_proof(self):
        content = "Synthetic source for post-core fencing."
        job = self._new_job(content=content)
        saved = self._save(job, content)
        graph_id = str(saved["current_graph_id"])
        with self.job_context(job), self.assertRaises(self.JobOwnerError):
            self.graph_repo.add_node(graph_id, "Late core mutation")

        legacy_job = self._new_job()
        self._begin_commit(legacy_job)
        with self.job_context(legacy_job):
            graph_id = self.graph_repo.create_graph(
                title="Low-level graph only", graph_type="markdown", markdown_outline="# Low-level",
                raw_content="Synthetic incomplete graph.",
            )
            self.record_generation_saved(graph_id)
        self.assertIsNone(self._row("SELECT 1 FROM generation_job_core_facts WHERE job_id = ?", (legacy_job["id"],)))
        self.assertEqual(self._row("SELECT save_completed FROM generation_jobs WHERE job_id = ?", (legacy_job["id"],))["save_completed"], 0)

    def test_manual_and_nonpersisted_graph_writes_remain_compatible(self):
        manual_id = self.graph_repo.create_graph(
            title="Manual graph", graph_type="markdown", markdown_outline="# Manual",
        )
        manual_node = self.graph_repo.add_node(manual_id, "Manual node")
        self.assertTrue(manual_node)

        nonpersisted_job = {
            "id": "in-memory-generation",
            "kind": "graph_generation",
            "_persisted": False,
        }
        with self.job_context(nonpersisted_job):
            memory_id = self.graph_repo.create_graph(
                title="In-memory graph", graph_type="markdown", markdown_outline="# In-memory",
            )
            memory_node = self.graph_repo.add_node(memory_id, "In-memory node")
        self.assertTrue(memory_node)
        self.assertEqual(self._row("SELECT COUNT(*) AS count FROM knowledge_graphs WHERE id IN (?, ?)", (manual_id, memory_id))["count"], 2)


if __name__ == "__main__":
    unittest.main()
