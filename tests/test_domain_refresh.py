"""Isolated contracts for the generated-domain capture/compute/apply slice.

The module imports application code only after the task-owned database path,
provider isolation, import blockers, and non-loopback network guards are set.
"""

from __future__ import annotations

import builtins
import contextlib
import dataclasses
import importlib
import itertools
import os
import shutil
import socket
import sqlite3
import sys
import tempfile
import threading
import unittest
import uuid
from pathlib import Path
from typing import Any, Iterator
from unittest.mock import patch


_BLOCKED_IMPORTS = (
    "openai", "anthropic", "cohere", "transformers", "sentence_transformers",
    "huggingface_hub", "torch", "google.generativeai", "google.genai",
)
_ISOLATED_ENV = {
    "PYTHON_DOTENV_DISABLED": "1",
    "EMBEDDING_PROVIDER": "ngram",
    "SEMANTIC_ALIGN_ENABLED": "0",
    "CONCEPT_LLM_DISAMBIGUATION": "0",
    "HF_HUB_OFFLINE": "1",
    "TRANSFORMERS_OFFLINE": "1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
    "DEEPSEEK_API_KEY": "",
    "MOONSHOT_API_KEY": "",
    "OPENAI_API_KEY": "",
    "OPENAI_COMPATIBLE_API_KEY": "",
    "GEMINI_API_KEY": "",
    "GOOGLE_API_KEY": "",
    "QWEN_API_KEY": "",
    "ANTHROPIC_API_KEY": "",
    "COHERE_API_KEY": "",
    "GROQ_API_KEY": "",
    "TAVILY_API_KEY": "",
    "MODEL_VAULT_KEY": "",
    "HF_TOKEN": "",
    "HUGGINGFACE_HUB_TOKEN": "",
    "OPEN_METEO_API_KEY": "",
    "DATABASE_URL": "",
    "OPENAI_BASE_URL": "",
    "OPENAI_COMPATIBLE_BASE_URL": "",
    "QWEN_BASE_URL": "",
}


def _path_is_reparse(path: Path) -> bool:
    try:
        attrs = int(getattr(path.lstat(), "st_file_attributes", 0))
    except OSError:
        return True
    return path.is_symlink() or bool(attrs & 0x400)


class _ProviderImportBlocker:
    def __init__(self, counts: dict[str, int]):
        self.counts = counts

    def find_spec(self, fullname: str, path: Any = None, target: Any = None) -> Any:
        if any(fullname == item or fullname.startswith(item + ".") for item in _BLOCKED_IMPORTS):
            self.counts["blocked_import"] += 1
            raise AssertionError(f"blocked provider/model import attempted: {fullname}")
        return None


class DomainRefreshContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        already_loaded_app = sorted(
            name for name in sys.modules if name == "app" or name.startswith("app.")
        )
        already_loaded_models = sorted(
            name for name in sys.modules
            if any(name == item or name.startswith(item + ".") for item in _BLOCKED_IMPORTS)
        )
        if already_loaded_app or already_loaded_models:
            raise RuntimeError("application/provider modules were imported before the isolation guards")
        root_value = os.environ.get("DOMAIN_REFRESH_TEST_ROOT", "")
        lexical_root = Path(root_value) if root_value else Path()
        marker_value = os.environ.get("DOMAIN_REFRESH_TEST_MARKER", "")
        lexical_marker = Path(marker_value) if marker_value else Path()
        if not root_value or not lexical_root.is_absolute() or not lexical_root.exists() or not lexical_root.is_dir():
            raise RuntimeError("runner must provide an existing absolute DOMAIN_REFRESH_TEST_ROOT directory")
        if not marker_value or not lexical_marker.is_absolute() or lexical_marker != lexical_root / ".domain-refresh-owned":
            raise RuntimeError("runner must provide the exact owned-root marker path")
        if _path_is_reparse(lexical_root) or _path_is_reparse(lexical_marker):
            raise RuntimeError("domain refresh test root and marker must not be reparse points")
        root = lexical_root.resolve(strict=True)
        temp_root = Path(tempfile.gettempdir()).resolve(strict=True)
        try:
            root.relative_to(temp_root)
        except ValueError as exc:
            raise RuntimeError("domain refresh test root must remain under the OS temp directory") from exc
        cursor = lexical_root
        while os.path.normcase(str(cursor)) != os.path.normcase(str(temp_root)):
            if _path_is_reparse(cursor):
                raise RuntimeError("domain refresh test root ancestor cannot be a reparse point")
            parent = cursor.parent
            if parent == cursor:
                raise RuntimeError("domain refresh test root is not below the OS temp directory")
            cursor = parent
        if not lexical_marker.is_file() or lexical_marker.read_text(encoding="utf-8") != "domain-refresh-test-root-v1":
            raise RuntimeError("runner-owned marker is missing or invalid")
        cls._root = root
        cls._env_before = {
            key: os.environ.get(key)
            for key in (*_ISOLATED_ENV, "DATABASE_PATH", "DOMAIN_REFRESH_TEST_MARKER", "PYTHONDONTWRITEBYTECODE")
        }
        cls._config_before: str | None = None
        cls._guard_counts = {"blocked_import": 0, "blocked_network": 0, "blocked_dns": 0}
        cls._saved_import = builtins.__import__
        cls._dont_write_bytecode_before = sys.dont_write_bytecode
        cls._import_guard = _ProviderImportBlocker(cls._guard_counts)
        cls._saved_socket = {
            "connect": socket.socket.connect,
            "connect_ex": socket.socket.connect_ex,
            "create_connection": socket.create_connection,
            "getaddrinfo": socket.getaddrinfo,
        }
        cls._active = True
        try:
            for key, value in _ISOLATED_ENV.items():
                os.environ[key] = value
            os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
            sys.dont_write_bytecode = True
            bootstrap_db = root / "bootstrap" / "knowledge.sqlite3"
            os.environ["DATABASE_PATH"] = str(bootstrap_db)
            sys.meta_path.insert(0, cls._import_guard)

            def guarded_import(name: str, globals: Any = None, locals: Any = None,
                              fromlist: Any = (), level: int = 0) -> Any:
                if any(name == item or name.startswith(item + ".") for item in _BLOCKED_IMPORTS):
                    cls._guard_counts["blocked_import"] += 1
                    raise AssertionError(f"blocked provider/model import attempted: {name}")
                return cls._saved_import(name, globals, locals, fromlist, level)

            builtins.__import__ = guarded_import

            def _is_loopback(address: Any) -> bool:
                host = address[0] if isinstance(address, tuple) and address else address
                if not isinstance(host, str):
                    return False
                if host.lower() == "localhost":
                    return True
                try:
                    import ipaddress
                    return ipaddress.ip_address(host.split("%", 1)[0]).is_loopback
                except ValueError:
                    return False

            def blocked_connect(sock: Any, address: Any) -> Any:
                if not _is_loopback(address):
                    cls._guard_counts["blocked_network"] += 1
                    raise AssertionError("non-loopback network access is disabled in this test")
                return cls._saved_socket["connect"](sock, address)

            def blocked_connect_ex(sock: Any, address: Any) -> Any:
                if not _is_loopback(address):
                    cls._guard_counts["blocked_network"] += 1
                    raise AssertionError("non-loopback network access is disabled in this test")
                return cls._saved_socket["connect_ex"](sock, address)

            def blocked_create_connection(address: Any, *args: Any, **kwargs: Any) -> Any:
                if not _is_loopback(address):
                    cls._guard_counts["blocked_network"] += 1
                    raise AssertionError("non-loopback network access is disabled in this test")
                return cls._saved_socket["create_connection"](address, *args, **kwargs)

            def blocked_getaddrinfo(host: Any, *args: Any, **kwargs: Any) -> Any:
                if not _is_loopback(host):
                    cls._guard_counts["blocked_dns"] += 1
                    raise AssertionError("DNS lookup is disabled in this test")
                return cls._saved_socket["getaddrinfo"](host, *args, **kwargs)

            socket.socket.connect = blocked_connect  # type: ignore[method-assign]
            socket.socket.connect_ex = blocked_connect_ex  # type: ignore[method-assign]
            socket.create_connection = blocked_create_connection  # type: ignore[assignment]
            socket.getaddrinfo = blocked_getaddrinfo  # type: ignore[assignment]

            cls.config = importlib.import_module("app.config").config
            if Path(cls.config.DATABASE_PATH).resolve(strict=False) != bootstrap_db.resolve(strict=False):
                raise RuntimeError("app.config was loaded with a database path outside the guarded bootstrap")
            cls.database = importlib.import_module("app.memory.database")
            cls.repo = importlib.import_module("app.memory.repos.domain_refresh_repo")
            cls.service = importlib.import_module("app.services.domain_refresh")
            original_database_env = cls._env_before.get("DATABASE_PATH")
            cls._config_before = (
                original_database_env
                if original_database_env is not None
                else str(importlib.import_module("app.config").PROJECT_ROOT / "data" / "learning_agent.db")
            )
            cls.asserted_import_boundaries = tuple(_BLOCKED_IMPORTS)
        except BaseException:
            cls._restore_class_state()
            raise

    @classmethod
    def _restore_class_state(cls) -> None:
        if not getattr(cls, "_active", False):
            return
        if hasattr(cls, "_import_guard") and cls._import_guard in sys.meta_path:
            sys.meta_path.remove(cls._import_guard)
        if hasattr(cls, "_saved_import"):
            builtins.__import__ = cls._saved_import
        for name, value in getattr(cls, "_saved_socket", {}).items():
            if name == "create_connection":
                socket.create_connection = value  # type: ignore[assignment]
            elif name == "getaddrinfo":
                socket.getaddrinfo = value  # type: ignore[assignment]
            elif name == "connect":
                socket.socket.connect = value  # type: ignore[method-assign]
            elif name == "connect_ex":
                socket.socket.connect_ex = value  # type: ignore[method-assign]
        if getattr(cls, "_config_before", None) is not None:
            cls.config.DATABASE_PATH = cls._config_before
        if hasattr(cls, "_dont_write_bytecode_before"):
            sys.dont_write_bytecode = cls._dont_write_bytecode_before
        for key, value in getattr(cls, "_env_before", {}).items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        cls._active = False

    @classmethod
    def tearDownClass(cls) -> None:
        cls._restore_class_state()

    def setUp(self) -> None:
        self._guard_before = dict(type(self)._guard_counts)
        self.test_root = type(self)._root / f"{self._testMethodName}-{uuid.uuid4().hex[:8]}"
        self.test_root.mkdir()
        if _path_is_reparse(self.test_root):
            self.fail("test-owned child unexpectedly became a reparse point")
        self.db_path = self.test_root / "knowledge.sqlite3"
        type(self).config.DATABASE_PATH = str(self.db_path)
        os.environ["DATABASE_PATH"] = str(self.db_path)
        type(self).database.init_db()

    def tearDown(self) -> None:
        deltas = {
            key: type(self)._guard_counts[key] - self._guard_before[key]
            for key in self._guard_before
        }
        try:
            self.assertEqual(deltas, {"blocked_import": 0, "blocked_network": 0, "blocked_dns": 0})
        finally:
            if self.test_root.exists():
                resolved = self.test_root.resolve(strict=True)
                if resolved.parent != type(self)._root:
                    raise RuntimeError("refusing to remove a test directory outside the owned root")
                shutil.rmtree(resolved)

    @contextlib.contextmanager
    def connection(self, database_path: Path | None = None) -> Iterator[Any]:
        conn = type(self).database.get_connection(str(database_path or self.db_path))
        try:
            yield conn
        finally:
            conn.close()

    def insert_domain(
        self, conn: Any, domain_id: str, name: str, owner_kind: str,
        *, generated_key: str | None = None,
    ) -> None:
        conn.execute(
            """INSERT INTO domains(id, name, color, concept_count, owner_kind, generated_key)
               VALUES (?, ?, '#123456', 0, ?, ?)""",
            (domain_id, name, owner_kind, generated_key),
        )

    def insert_concept(
        self, conn: Any, concept_id: str, label: str,
        *, domain_id: str | None = None, mentions: int = 0,
    ) -> None:
        conn.execute(
            """INSERT INTO concepts(id, canonical_label, summary, domain_id, mention_count)
               VALUES (?, ?, 'synthetic summary', ?, ?)""",
            (concept_id, label, domain_id, mentions),
        )

    def insert_link(
        self, conn: Any, link_id: str, source: str, target: str,
        *, status: str = "confirmed", relation_type: str = "related", confidence: float = 0.8,
    ) -> None:
        conn.execute(
            """INSERT INTO concept_links(id, from_concept, to_concept, relation_type,
                       confidence, evidence, source, status)
               VALUES (?, ?, ?, ?, ?, 'synthetic evidence', 'fixture', ?)""",
            (link_id, source, target, relation_type, confidence, status),
        )

    def capture_and_compute(self) -> tuple[Any, Any]:
        snapshot = type(self).service.capture_domain_input(self.db_path)
        return snapshot, type(self).service.compute_domain_plan(snapshot)

    def metadata(self) -> tuple[int, int, int]:
        with self.connection() as conn:
            row = conn.execute(
                "SELECT data_revision, semantic_revision, domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()
            return tuple(int(row[key]) for key in (
                "data_revision", "semantic_revision", "domain_input_revision",
            ))

    def generated_rows(self) -> list[tuple[str, str, str, int]]:
        with self.connection() as conn:
            rows = conn.execute(
                "SELECT id, generated_key, name, concept_count FROM domains "
                "WHERE owner_kind='generated' ORDER BY generated_key"
            ).fetchall()
            return [(str(row[0]), str(row[1]), str(row[2]), int(row[3])) for row in rows]

    def test_capture_is_sorted_and_uses_only_eligible_non_rejected_edges(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_domain(conn, "legacy-domain", "Legacy", "legacy")
            self.insert_domain(conn, "custom-domain", "Custom", "custom")
            self.insert_domain(conn, "generated-domain", "Generated", "generated", generated_key="old-key")
            self.insert_concept(conn, "a-null", "A")
            self.insert_concept(conn, "b-generated", "B", domain_id="generated-domain")
            self.insert_concept(conn, "c-custom", "C", domain_id="custom-domain")
            self.insert_concept(conn, "d-legacy", "D", domain_id="legacy-domain")
            self.insert_concept(conn, "e-dangling", "E", domain_id="dangling-domain")
            self.insert_link(conn, "link-eligible", "a-null", "b-generated")
            self.insert_link(
                conn, "link-low-confidence", "a-null", "b-generated",
                status="pending", relation_type="context", confidence=-0.4,
            )
            self.insert_link(conn, "link-protected", "a-null", "c-custom")
            self.insert_link(
                conn, "link-rejected", "a-null", "b-generated",
                status="rejected", relation_type="contrast",
            )
            conn.commit()
        snapshot = type(self).service.capture_domain_input(self.db_path)
        self.assertEqual([item.id for item in snapshot.concepts], ["a-null", "b-generated"])
        self.assertEqual(
            [item.id for item in snapshot.links], ["link-eligible", "link-low-confidence"],
        )
        with self.connection() as conn:
            with self.assertRaisesRegex(RuntimeError, "caller-owned transaction"):
                type(self).repo.capture_domain_input(conn, database_path=str(self.db_path))

    def test_compute_is_order_independent_and_uses_codepoint_ties_and_representative_order(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha", mentions=99)
            self.insert_concept(conn, "b", "Beta", mentions=1)
            self.insert_concept(conn, "c", "Gamma", mentions=5)
            self.insert_link(conn, "ab", "a", "b")
            self.insert_link(conn, "bc", "b", "c")
            conn.commit()
        snapshot = type(self).service.capture_domain_input(self.db_path)
        normal = type(self).service.compute_domain_plan(snapshot)
        permuted = dataclasses.replace(
            snapshot,
            concepts=tuple(reversed(snapshot.concepts)),
            links=tuple(reversed(snapshot.links)),
        )
        reordered = type(self).service.compute_domain_plan(permuted)
        self.assertEqual(normal, reordered)
        self.assertEqual(len(normal.domains), 1)
        self.assertEqual(normal.domains[0].member_ids, ("a", "b", "c"))
        self.assertEqual(normal.domains[0].representative_id, "b")
        self.assertEqual(normal.domains[0].name, "Beta")

    def test_weighted_neighbors_resist_parallel_pending_edges_and_ignore_similarity_hints(self):
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            for name in "abcde":
                self.insert_concept(conn, name, name.upper())
            self.insert_link(conn, "ab", "a", "b")
            self.insert_link(conn, "ce", "c", "e", status="pending")
            conn.execute("UPDATE concept_links SET source='embedding_similarity' WHERE id='ce'")
            conn.execute("INSERT INTO knowledge_graphs(id,title,raw_content) VALUES('g','Graph','A supports C')")
            for name in "acd":
                conn.execute("INSERT INTO graph_nodes(id,graph_id,concept_id,label) VALUES(?,'g',?,?)",
                             ("n" + name, name, name.upper()))
            conn.execute("""INSERT INTO graph_relations
                            (id,graph_id,from_node_id,to_node_id,relation_type,review_status)
                            VALUES('cd','g','nc','nd','supports','confirmed')""")
            for i in range(6):
                conn.execute("""INSERT INTO graph_relations
                                (id,graph_id,from_node_id,to_node_id,relation_type,review_status,evidence)
                                VALUES(?,'g','na','nc',?,'pending',?)""",
                             (f"weak{i}", f"rel{i}", "invalid" if i == 0 else '["old format"]'))
            conn.execute("""INSERT INTO graph_relations
                            (id,graph_id,from_node_id,to_node_id,relation_type,review_status,evidence)
                            VALUES('quote','g','na','nc','supports','pending',?)""",
                         ('[{"valid":true,"start":0,"end":12,"quote":"A supports C"}]',))
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        weights = {item.id: item.weight for item in snapshot.links}
        self.assertEqual((weights["ab"], weights["gr:cd"], weights["gr:quote"], weights["ce"]), (4, 4, 2, 0))
        self.assertEqual([weights[f"gr:weak{i}"] for i in range(6)], [1] * 6)
        self.assertEqual([domain.member_ids for domain in plan.domains], [("a", "b"), ("c", "d"), ("e",)])
        self.assertEqual([domain.representative_id for domain in plan.domains], ["a", "c", "e"])
        # A validity flag cannot promote a quote with incorrect coordinates.
        with self.connection() as conn:
            conn.execute("UPDATE knowledge_graphs SET raw_content='C supports A' WHERE id='g'")
            conn.commit()
        updated, _ = self.capture_and_compute()
        self.assertEqual(next(row.weight for row in updated.links if row.id == "gr:quote"), 1)
        self.assertGreater(updated.domain_input_revision, snapshot.domain_input_revision)
        with self.assertRaises(type(self).repo.DomainInputChanged):
            type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(self.generated_rows(), [])

    def test_graph_review_and_source_version_invalidate_inflight_plan(self):
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute("""INSERT INTO source_documents(id, canonical_key, title, source_type)
                            VALUES('s','test:domain','Source','file')""")
            for index in (1, 2):
                conn.execute("""INSERT INTO source_versions(id, source_id, version_number, content_hash)
                                VALUES(?,'s',?,?)""", (f"v{index}", index, f"hash{index}"))
            conn.execute("UPDATE source_documents SET current_version_id='v1' WHERE id='s'")
            conn.execute("""INSERT INTO knowledge_graphs(id,title,source_id,source_version_id)
                            VALUES('g','Graph','s','v1')""")
            for name in ("a", "b"):
                self.insert_concept(conn, name, name.upper())
                conn.execute("INSERT INTO graph_nodes(id,graph_id,concept_id,label) VALUES(?,'g',?,?)",
                             ("n" + name, name, name.upper()))
            conn.execute("""INSERT INTO graph_relations(id,graph_id,from_node_id,to_node_id,relation_type)
                            VALUES('r','g','na','nb','supports')""")
            conn.commit()
        for change, weights in (
            ("UPDATE graph_relations SET review_status='confirmed'", [4]),
            ("UPDATE graph_relations SET review_status='rejected'", []),
            ("UPDATE graph_relations SET review_status='pending'", [1]),
            ("UPDATE source_documents SET current_version_id='v2'", []),
        ):
            with self.subTest(change=change):
                snapshot, plan = self.capture_and_compute()
                with self.connection() as conn:
                    conn.execute(change)
                    conn.commit()
                fresh, _ = self.capture_and_compute()
                self.assertGreater(fresh.domain_input_revision, snapshot.domain_input_revision)
                self.assertNotEqual(fresh.input_sha256, snapshot.input_sha256)
                self.assertEqual([row.weight for row in fresh.links], weights)
                with self.assertRaises(type(self).repo.DomainInputChanged):
                    type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
                self.assertEqual(self.generated_rows(), [])

    def test_same_key_reuses_ids_and_repeat_apply_is_noop(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha")
            self.insert_concept(conn, "b", "Beta")
            self.insert_link(conn, "ab", "a", "b")
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        before_first = self.metadata()
        first = type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        first_rows = self.generated_rows()
        after_first = self.metadata()
        second = type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(first["status"], "updated")
        self.assertEqual(second["status"], "noop")
        self.assertGreater(after_first[0], before_first[0])
        self.assertEqual(after_first[1:], before_first[1:])
        self.assertEqual(first_rows, self.generated_rows())
        self.assertEqual(after_first, self.metadata())
        self.assertEqual(first["generated_domains"][0]["id"], second["generated_domains"][0]["id"])
        self.assertEqual(self.metadata()[2], snapshot.domain_input_revision)

    def test_split_and_merge_replace_only_obsolete_generated_memberships(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            for concept_id in ("a", "b", "c", "d"):
                self.insert_concept(conn, concept_id, concept_id.upper())
            self.insert_link(conn, "ab", "a", "b")
            self.insert_link(conn, "cd", "c", "d")
            conn.commit()
        snapshot1, plan1 = self.capture_and_compute()
        self.assertEqual(len(plan1.domains), 2)
        next_id = itertools.count(1)
        with patch.object(
            type(self).repo,
            "_new_domain_id",
            side_effect=lambda: f"generated-{next(next_id):08d}",
        ):
            type(self).service.apply_domain_plan(self.db_path, snapshot1, plan1)
            initial_ids = {row[0] for row in self.generated_rows()}
            with self.connection() as conn:
                conn.execute("BEGIN IMMEDIATE")
                self.insert_link(conn, "bc", "b", "c")
                conn.commit()
            snapshot2, plan2 = self.capture_and_compute()
            self.assertEqual(len(plan2.domains), 1)
            merged = type(self).service.apply_domain_plan(self.db_path, snapshot2, plan2)
            merged_ids = {row[0] for row in self.generated_rows()}
            self.assertEqual(len(merged_ids), 1)
            self.assertTrue(initial_ids.isdisjoint(merged_ids))
            self.assertEqual(merged["domains_removed"], 2)
            with self.connection() as conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute("DELETE FROM concept_links WHERE id='bc'")
                conn.commit()
            snapshot3, plan3 = self.capture_and_compute()
            self.assertEqual(len(plan3.domains), 2)
            split = type(self).service.apply_domain_plan(self.db_path, snapshot3, plan3)
            split_ids = {row[0] for row in self.generated_rows()}
            self.assertEqual(len(split_ids), 2)
            self.assertTrue(merged_ids.isdisjoint(split_ids))
            self.assertEqual(split["domains_removed"], 1)
        self.assertEqual(self.metadata()[2], snapshot3.domain_input_revision)

    def test_protected_same_name_is_not_reused_and_generated_ids_avoid_dangling_references(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_domain(conn, "custom-a", "Alpha", "custom")
            self.insert_domain(conn, "legacy-b", "Legacy", "legacy")
            self.insert_concept(conn, "protected", "Protected", domain_id="custom-a")
            self.insert_concept(conn, "legacy-protected", "Legacy protected", domain_id="legacy-b")
            self.insert_concept(conn, "dangling", "Dangling", domain_id="dangling-id")
            self.insert_concept(conn, "eligible", "Alpha")
            conn.commit()
        def protected_domain_rows() -> list[tuple[Any, ...]]:
            with self.connection() as conn:
                return [tuple(row) for row in conn.execute(
                    "SELECT id, name, color, concept_count, owner_kind, generated_key "
                    "FROM domains WHERE owner_kind IN ('legacy', 'custom') ORDER BY id"
                )]

        protected_before = protected_domain_rows()
        snapshot, plan = self.capture_and_compute()
        self.assertEqual(plan.domains[0].name, "Alpha")
        with patch.object(type(self).repo, "_new_domain_id", side_effect=["dangling-id", "fresh-domain"]):
            type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(protected_domain_rows(), protected_before)
        rows = self.generated_rows()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0][0], "fresh-domain")
        self.assertNotEqual(rows[0][0], "custom-a")
        with self.connection() as conn:
            protected = conn.execute("SELECT domain_id FROM concepts WHERE id='protected'").fetchone()[0]
            legacy = conn.execute("SELECT domain_id FROM concepts WHERE id='legacy-protected'").fetchone()[0]
            dangling = conn.execute("SELECT domain_id FROM concepts WHERE id='dangling'").fetchone()[0]
            eligible = conn.execute("SELECT domain_id FROM concepts WHERE id='eligible'").fetchone()[0]
        self.assertEqual(protected, "custom-a")
        self.assertEqual(legacy, "legacy-b")
        self.assertEqual(dangling, "dangling-id")
        self.assertEqual(eligible, "fresh-domain")
        self.assertEqual(self.metadata()[2], snapshot.domain_input_revision)

        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "new-eligible", "Zeta")
            conn.commit()
        next_snapshot, next_plan = self.capture_and_compute()
        before_rows = self.generated_rows()
        before_metadata = self.metadata()
        with patch.object(type(self).repo, "_new_domain_id", return_value="dangling-id"):
            with self.assertRaises(type(self).repo.DomainRefreshIDAllocationError):
                type(self).service.apply_domain_plan(self.db_path, next_snapshot, next_plan)
        self.assertEqual(self.generated_rows(), before_rows)
        self.assertEqual(self.metadata(), before_metadata)
        with self.connection() as conn:
            self.assertIsNone(conn.execute(
                "SELECT domain_id FROM concepts WHERE id='new-eligible'"
            ).fetchone()[0])

    def test_non_clustering_display_changes_do_not_stale_the_captured_plan(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha")
            self.insert_concept(conn, "b", "Beta")
            self.insert_link(conn, "ab", "a", "b")
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        before_revision = self.metadata()[2]
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute("UPDATE concepts SET summary='new display summary' WHERE id='a'")
            conn.execute(
                "UPDATE concept_links SET relation_type='supports', confidence=0.95, evidence='new evidence' WHERE id='ab'"
            )
            conn.commit()
        self.assertEqual(self.metadata()[2], before_revision)
        result = type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(result["status"], "updated")
        self.assertEqual(self.metadata()[2], before_revision)

    def test_input_change_rejects_apply_without_refresh_side_effects(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha")
            self.insert_concept(conn, "b", "Beta")
            self.insert_link(conn, "ab", "a", "b")
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute("UPDATE concepts SET canonical_label='Changed' WHERE id='a'")
            conn.commit()
        before = self.metadata()
        with self.assertRaises(type(self).repo.DomainInputChanged):
            type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(self.generated_rows(), [])
        self.assertEqual(self.metadata(), before)
        with self.connection() as conn:
            self.assertTrue(all(row[0] is None for row in conn.execute("SELECT domain_id FROM concepts")))

    def test_snapshot_cannot_be_applied_to_another_database(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha")
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        other_dir = type(self)._root / f"cross-db-{uuid.uuid4().hex[:8]}"
        other_dir.mkdir()
        other_db = other_dir / "other.sqlite3"
        before_config = type(self).config.DATABASE_PATH
        try:
            type(self).config.DATABASE_PATH = str(other_db)
            with patch.dict(os.environ, {"DATABASE_PATH": str(other_db)}):
                type(self).database.init_db()
            with self.assertRaises(type(self).repo.DomainDatabaseMismatch):
                type(self).service.apply_domain_plan(other_db, snapshot, plan)
            with self.connection(other_db) as conn:
                self.assertEqual(conn.execute(
                    "SELECT COUNT(*) FROM domains WHERE owner_kind='generated'"
                ).fetchone()[0], 0)
            # The service stays bound to its explicit captured file even while
            # the process-level config points elsewhere.
            type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
            self.assertEqual(len(self.generated_rows()), len(plan.domains))
        finally:
            type(self).config.DATABASE_PATH = before_config
            if other_dir.exists():
                shutil.rmtree(other_dir)
        before_uuid_mismatch = self.generated_rows()
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute("UPDATE knowledge_db_metadata SET db_uuid='replacement-db-identity' WHERE singleton_id=1")
            conn.commit()
        with self.assertRaises(type(self).repo.DomainDatabaseMismatch):
            type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(self.generated_rows(), before_uuid_mismatch)

    def test_tampered_partition_and_generated_key_fail_closed(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha")
            self.insert_concept(conn, "b", "Beta")
            self.insert_link(conn, "ab", "a", "b")
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        first = plan.domains[0]
        omitted_members = first.member_ids[:-1]
        omitted = dataclasses.replace(
            first,
            generated_key=type(self).repo.generated_key_for_members(omitted_members),
            member_ids=omitted_members,
            representative_id=omitted_members[0],
            name=next(item.canonical_label for item in snapshot.concepts if item.id == omitted_members[0]),
        )
        tampered_partition_domains = (omitted, *plan.domains[1:])
        tampered_partition = dataclasses.replace(
            plan,
            domains=tampered_partition_domains,
            plan_sha256=type(self).repo.plan_sha256(
                plan.algorithm_version, plan.input_sha256, tampered_partition_domains,
            ),
        )
        wrong_key = dataclasses.replace(first, generated_key="label-propagation/v1:wrong")
        tampered_key_domains = (wrong_key, *plan.domains[1:])
        tampered_key = dataclasses.replace(
            plan,
            domains=tampered_key_domains,
            plan_sha256=type(self).repo.plan_sha256(
                plan.algorithm_version, plan.input_sha256, tampered_key_domains,
            ),
        )
        bad_name_domain = dataclasses.replace(first, name="forged display name")
        bad_name_domains = (bad_name_domain, *plan.domains[1:])
        tampered_name = dataclasses.replace(
            plan,
            domains=bad_name_domains,
            plan_sha256=type(self).repo.plan_sha256(
                plan.algorithm_version, plan.input_sha256, bad_name_domains,
            ),
        )
        bad_color_domain = dataclasses.replace(first, color=type(self).repo.PALETTE[1])
        bad_color_domains = (bad_color_domain, *plan.domains[1:])
        tampered_color = dataclasses.replace(
            plan,
            domains=bad_color_domains,
            plan_sha256=type(self).repo.plan_sha256(
                plan.algorithm_version, plan.input_sha256, bad_color_domains,
            ),
        )
        for bad_plan in (tampered_partition, tampered_key, tampered_name, tampered_color):
            with self.subTest(plan=bad_plan.domains[0].generated_key):
                with self.assertRaises(type(self).repo.DomainRefreshPlanInvalid):
                    type(self).service.apply_domain_plan(self.db_path, snapshot, bad_plan)
                self.assertEqual(self.generated_rows(), [])
                with self.connection() as conn:
                    self.assertTrue(all(row[0] is None for row in conn.execute("SELECT domain_id FROM concepts")))

    def test_sql_failure_rolls_back_domains_memberships_and_revisions(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.insert_concept(conn, "a", "Alpha")
            self.insert_concept(conn, "b", "Beta")
            self.insert_link(conn, "ab", "a", "b")
            conn.commit()
            conn.execute(
                """CREATE TRIGGER fail_generated_assignment BEFORE UPDATE OF domain_id ON concepts
                   WHEN NEW.id='b' AND NEW.domain_id IS NOT NULL
                   BEGIN SELECT RAISE(ABORT, 'injected assignment failure'); END"""
            )
        snapshot, plan = self.capture_and_compute()
        before = self.metadata()
        with self.assertRaisesRegex(sqlite3.IntegrityError, "injected assignment failure"):
            type(self).service.apply_domain_plan(self.db_path, snapshot, plan)
        self.assertEqual(self.generated_rows(), [])
        self.assertEqual(self.metadata(), before)
        with self.connection() as conn:
            self.assertTrue(all(row[0] is None for row in conn.execute("SELECT domain_id FROM concepts")))

    def test_concurrent_same_revision_apply_converges_on_stable_ids(self) -> None:
        with self.connection() as conn:
            conn.execute("BEGIN IMMEDIATE")
            for concept_id in ("a", "b", "c"):
                self.insert_concept(conn, concept_id, concept_id.upper())
            self.insert_link(conn, "ab", "a", "b")
            self.insert_link(conn, "bc", "b", "c")
            conn.commit()
        snapshot, plan = self.capture_and_compute()
        barrier = threading.Barrier(2)
        results: list[dict[str, Any]] = []
        errors: list[BaseException] = []

        def apply_after_barrier() -> None:
            try:
                barrier.wait(timeout=5)
                results.append(type(self).service.apply_domain_plan(self.db_path, snapshot, plan))
            except BaseException as exc:
                errors.append(exc)

        workers = [threading.Thread(target=apply_after_barrier, daemon=True) for _ in range(2)]
        for worker in workers:
            worker.start()
        for worker in workers:
            worker.join(timeout=10)
        self.assertTrue(all(not worker.is_alive() for worker in workers), "apply worker did not terminate")
        self.assertEqual(errors, [])
        self.assertEqual(sorted(item["status"] for item in results), ["noop", "updated"])
        ids_per_result = [tuple(row["id"] for row in item["generated_domains"]) for item in results]
        self.assertEqual(ids_per_result[0], ids_per_result[1])
        self.assertEqual(len(self.generated_rows()), len(plan.domains))
        self.assertEqual(self.metadata()[2], snapshot.domain_input_revision)


if __name__ == "__main__":
    unittest.main()
