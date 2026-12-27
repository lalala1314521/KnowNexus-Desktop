"""Offline contracts for the additive galaxy snapshot reader.

No application modules are imported until the test runner has installed the
network/provider/import guards below and selected an owned temporary database.
"""

from __future__ import annotations

import importlib.abc
import json
import math
import os
import socket
import sqlite3
import sys
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from unittest.mock import patch


_BLOCKED_IMPORTS = (
    "openai", "anthropic", "google.generativeai", "google.genai", "torch",
    "transformers", "sentence_transformers", "huggingface_hub", "langchain_openai",
    "langchain_anthropic", "tavily", "httpx", "httpcore", "requests", "urllib3",
)
_PROVIDER_ENV = (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL",
    "OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_BASE_URL",
    "QWEN_API_KEY", "QWEN_BASE_URL", "DASHSCOPE_API_KEY", "DASHSCOPE_BASE_URL",
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GEMINI_BASE_URL", "MODEL_VAULT_KEY",
    "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
)
GUARD_STATE: dict[str, Any] = {
    "socket_connect_attempts": 0,
    "blocked_socket_attempts": 0,
    "blocked_import_attempts": [],
}
_guard_installed = False
_guard_finder = None
_original_connect = None
_original_create_connection = None
_original_getaddrinfo = None
_ENV_NAMES = _PROVIDER_ENV + (
    "PYTHON_DOTENV_DISABLED", "EMBEDDING_PROVIDER", "SEMANTIC_ALIGN_ENABLED",
    "CONCEPT_LLM_DISAMBIGUATION", "HF_HUB_OFFLINE", "HF_HUB_DISABLE_IMPLICIT_TOKEN",
    "TRANSFORMERS_OFFLINE", "CONCEPT_LINK_MIN_CONFIDENCE",
)
_ENV_MISSING = object()
_original_env: dict[str, str | object] = {}


class _BlockedProviderFinder(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == prefix or fullname.startswith(prefix + ".") for prefix in _BLOCKED_IMPORTS):
            GUARD_STATE["blocked_import_attempts"].append(fullname)
            raise ImportError(f"offline galaxy test blocked provider/model import: {fullname}")
        return None


def _loopback_host(host: Any) -> bool:
    import ipaddress

    if isinstance(host, bytes):
        host = host.decode("ascii", errors="ignore")
    text = str(host).strip().lower()
    if text == "localhost":
        return True
    try:
        return ipaddress.ip_address(text.split("%", 1)[0]).is_loopback
    except ValueError:
        return False


def install_isolation_guards() -> dict[str, Any]:
    """Set offline env and deny provider/model imports and non-loopback sockets."""
    global _guard_installed, _guard_finder, _original_connect, _original_env
    global _original_create_connection, _original_getaddrinfo
    if not _guard_installed:
        _original_env = {name: os.environ.get(name, _ENV_MISSING) for name in _ENV_NAMES}
    for name in _PROVIDER_ENV:
        os.environ[name] = ""
    os.environ.update({
        "PYTHON_DOTENV_DISABLED": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
        "CONCEPT_LINK_MIN_CONFIDENCE": "0.6",
    })
    if _guard_installed:
        return GUARD_STATE

    _guard_finder = _BlockedProviderFinder()
    sys.meta_path.insert(0, _guard_finder)
    _original_connect = socket.socket.connect
    _original_create_connection = socket.create_connection
    _original_getaddrinfo = socket.getaddrinfo

    def guarded_connect(sock, address):
        GUARD_STATE["socket_connect_attempts"] += 1
        host = address[0] if isinstance(address, tuple) and address else address
        if not _loopback_host(host):
            GUARD_STATE["blocked_socket_attempts"] += 1
            raise OSError("non-loopback network access blocked by galaxy snapshot tests")
        return _original_connect(sock, address)

    def guarded_create_connection(address, *args, **kwargs):
        host = address[0] if isinstance(address, tuple) and address else address
        if not _loopback_host(host):
            GUARD_STATE["blocked_socket_attempts"] += 1
            raise OSError("non-loopback network access blocked by galaxy snapshot tests")
        return _original_create_connection(address, *args, **kwargs)

    def guarded_getaddrinfo(host, *args, **kwargs):
        if not _loopback_host(host):
            GUARD_STATE["blocked_socket_attempts"] += 1
            raise OSError("DNS/network access blocked by galaxy snapshot tests")
        return _original_getaddrinfo(host, *args, **kwargs)

    socket.socket.connect = guarded_connect
    socket.create_connection = guarded_create_connection
    socket.getaddrinfo = guarded_getaddrinfo
    _guard_installed = True
    return GUARD_STATE


class GalaxySnapshotContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        install_isolation_guards()
        from app.config import config
        from app.memory import database
        from app.memory.repos import galaxy_snapshot_repo
        from app.services import galaxy_snapshot

        cls.config = config
        cls.database = database
        cls.repo = galaxy_snapshot_repo
        cls.service = galaxy_snapshot
        cls._original_database_path = config.DATABASE_PATH
        cls._test_root = Path(os.environ["GALAXY_SNAPSHOT_TEST_ROOT"]).resolve()
        if not cls._test_root.is_dir():
            raise RuntimeError("owned test fixture root is missing")

    @classmethod
    def tearDownClass(cls):
        global _guard_installed, _guard_finder
        cls.config.DATABASE_PATH = cls._original_database_path
        if _guard_finder in sys.meta_path:
            sys.meta_path.remove(_guard_finder)
        if _original_connect is not None:
            socket.socket.connect = _original_connect
        if _original_create_connection is not None:
            socket.create_connection = _original_create_connection
        if _original_getaddrinfo is not None:
            socket.getaddrinfo = _original_getaddrinfo
        for name, value in _original_env.items():
            if value is _ENV_MISSING:
                os.environ.pop(name, None)
            else:
                os.environ[name] = str(value)
        _guard_installed = False
        _guard_finder = None

    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="galaxy-case-", dir=self._test_root)
        self.addCleanup(self._temp.cleanup)
        self.db_path = str(Path(self._temp.name) / "snapshot.sqlite")
        self.config.DATABASE_PATH = self.db_path
        self.database.init_db()

    def _connect(self, path: str | None = None):
        return self.database.get_connection(path or self.db_path)

    def _metadata(self, path: str | None = None) -> dict[str, Any]:
        with closing(self._connect(path)) as conn:
            row = conn.execute(
                "SELECT db_uuid,cursor_hmac_secret,data_revision,semantic_revision,domain_input_revision "
                "FROM knowledge_db_metadata WHERE singleton_id=1"
            ).fetchone()
            return {
                "db_uuid": row["db_uuid"],
                "secret": bytes(row["cursor_hmac_secret"]),
                "data": int(row["data_revision"]),
                "semantic": int(row["semantic_revision"]),
                "input": int(row["domain_input_revision"]),
            }

    def _insert_concept(self, conn, concept_id: str, label: str, domain_id: str | None = None):
        conn.execute(
            "INSERT INTO concepts(id,canonical_label,summary,domain_id,mention_count) VALUES(?,?,?,?,0)",
            (concept_id, label, "synthetic summary", domain_id),
        )

    def test_search_shares_only_verified_snapshot_totals_and_preserves_nested_counts(self):
        from unittest.mock import patch

        with closing(self._connect()) as conn:
            self._insert_concept(conn, "needle", "Needle")
            conn.commit()
        with patch.object(self.repo, "global_totals", wraps=self.repo.global_totals) as aggregate:
            overview = self.service.open_overview(self.db_path)
            snapshot = overview["snapshot"]
            overview["totals"]["link_coverage"]["stored_all"] = -1
            for query, count in [("needle", 1), ("absent", 0)]:
                page = self.service.search_concepts(snapshot, query, database_path=self.db_path)
                self.assertEqual(page["totals"]["query_matches"], count)
                self.assertEqual(page["totals"]["link_coverage"]["stored_all"], 0)
                page["totals"]["link_coverage"]["stored_all"] = -2
            self.assertEqual(aggregate.call_count, 1)
            self.service.page_links(snapshot, min_confidence=0.271, database_path=self.db_path)
            self.assertEqual(aggregate.call_count, 2)
            with closing(self._connect()) as conn:
                self._insert_concept(conn, "second", "Needle two")
                conn.commit()
            with self.assertRaises(self.repo.SnapshotConflict):
                self.service.search_concepts(snapshot, "needle", database_path=self.db_path)
            fresh = self.service.open_overview(self.db_path)
            self.assertEqual(fresh["totals"]["explorable_concepts"], 2)
            self.assertEqual(aggregate.call_count, 3)

    def test_metadata_is_idempotent_private_and_database_specific(self):
        first = self._metadata()
        self.database.init_db()
        repeated = self._metadata()
        self.assertEqual(first, repeated)
        self.assertEqual(len(first["secret"]), 32)
        with closing(self._connect()) as conn:
            domain_columns = {row["name"] for row in conn.execute("PRAGMA table_info(domains)")}
            self.assertTrue({"owner_kind", "generated_key"}.issubset(domain_columns))
        other = str(Path(self._temp.name) / "other.sqlite")
        self.database.init_db()  # configured database remains the first one
        other_original = self.config.DATABASE_PATH
        try:
            self.config.DATABASE_PATH = other
            self.database.init_db()
        finally:
            self.config.DATABASE_PATH = other_original
        second = self._metadata(other)
        self.assertNotEqual(first["db_uuid"], second["db_uuid"])
        self.assertNotEqual(first["secret"], second["secret"])
        public = self.service.open_overview(self.db_path)
        serialized = json.dumps(public, sort_keys=True)
        self.assertNotIn(first["secret"].hex(), serialized)
        self.assertNotIn(__import__("base64").urlsafe_b64encode(first["secret"]).decode(), serialized)

    def test_snapshot_tamper_expiry_cross_database_and_stale_revision_fail_closed(self):
        with closing(self._connect()) as conn:
            self._insert_concept(conn, "concept-a", "Alpha")
            conn.commit()
        fixed = datetime(2026, 10, 4, 8, 0, tzinfo=timezone.utc)
        overview = self.service.open_overview(self.db_path, _now=fixed)
        token = overview["snapshot"]["token"]
        page = self.service.page_concepts(token, database_path=self.db_path, _now=fixed)
        self.assertEqual([item["id"] for item in page["items"]], ["concept-a"])
        encoded, signature = token.split(".")
        corrupted = ("A" if encoded[0] != "A" else "B") + encoded[1:] + "." + signature
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_concepts(corrupted, database_path=self.db_path, _now=fixed)
        ignored_punctuation = encoded[:3] + "!" + encoded[3:] + "." + signature
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_concepts(ignored_punctuation, database_path=self.db_path, _now=fixed)
        with closing(self._connect()) as conn:
            bool_version = self.repo._seal(conn, {"kind": "snapshot", "v": True})
            with self.assertRaises(self.repo.SnapshotConflict):
                self.repo._unseal(conn, bool_version, expected_kind="snapshot")
        other_path = str(Path(self._temp.name) / "other-db.sqlite")
        original_path = self.config.DATABASE_PATH
        try:
            self.config.DATABASE_PATH = other_path
            self.database.init_db()
        finally:
            self.config.DATABASE_PATH = original_path
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_concepts(token, database_path=other_path, _now=fixed)
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_concepts(token, database_path=self.db_path, _now=fixed + timedelta(seconds=301))
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concepts SET canonical_label='Alpha changed' WHERE id='concept-a'")
            conn.commit()
        with self.assertRaisesRegex(self.repo.SnapshotConflict, "revision changed"):
            self.service.page_concepts(token, database_path=self.db_path, _now=fixed)

    def test_signed_snapshot_is_valid_in_a_fresh_process(self):
        with closing(self._connect()) as conn:
            self._insert_concept(conn, "cross-process", "Persistent signed row")
            conn.commit()
        token = self.service.open_overview(self.db_path)["snapshot"]["token"]
        child = r'''
import importlib.abc, json, os, socket, sys
for key in ("DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MOONSHOT_BASE_URL", "MOONSHOT_RESPONSES_URL",
            "OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_BASE_URL",
            "QWEN_API_KEY", "QWEN_BASE_URL", "DASHSCOPE_API_KEY", "DASHSCOPE_BASE_URL",
            "GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GEMINI_BASE_URL", "MODEL_VAULT_KEY",
            "TAVILY_API_KEY", "OPEN_METEO_API_KEY"):
    os.environ[key] = ""
os.environ.update({"PYTHON_DOTENV_DISABLED":"1", "EMBEDDING_PROVIDER":"ngram",
    "SEMANTIC_ALIGN_ENABLED":"0", "CONCEPT_LLM_DISAMBIGUATION":"0", "HF_HUB_OFFLINE":"1",
    "HF_HUB_DISABLE_IMPLICIT_TOKEN":"1", "TRANSFORMERS_OFFLINE":"1", "CONCEPT_LINK_MIN_CONFIDENCE":"0.6"})
blocked = ("openai", "anthropic", "google.generativeai", "google.genai", "torch", "transformers",
           "sentence_transformers", "huggingface_hub", "langchain_openai", "langchain_anthropic",
           "tavily", "httpx", "httpcore", "requests", "urllib3")
blocked_import_attempts = []
class Finder(importlib.abc.MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if any(fullname == x or fullname.startswith(x + ".") for x in blocked):
            blocked_import_attempts.append(fullname)
            raise ImportError("offline child blocked provider/model import")
        return None
sys.meta_path.insert(0, Finder())
original = socket.socket.connect
socket_attempts = 0
blocked_socket_attempts = 0
def guarded(sock, address):
    global socket_attempts, blocked_socket_attempts
    socket_attempts += 1
    host = address[0] if isinstance(address, tuple) and address else address
    if host not in ("localhost", "127.0.0.1", "::1"):
        blocked_socket_attempts += 1
        raise OSError("non-loopback network denied")
    return original(sock, address)
socket.socket.connect = guarded
original_create_connection = socket.create_connection
def guarded_create_connection(address, *args, **kwargs):
    global blocked_socket_attempts
    host = address[0] if isinstance(address, tuple) and address else address
    if host not in ("localhost", "127.0.0.1", "::1"):
        blocked_socket_attempts += 1
        raise OSError("non-loopback network denied")
    return original_create_connection(address, *args, **kwargs)
socket.create_connection = guarded_create_connection
original_dns = socket.getaddrinfo
def guarded_dns(host, *args, **kwargs):
    if host not in ("localhost", "127.0.0.1", "::1"):
        global blocked_socket_attempts
        blocked_socket_attempts += 1
        raise OSError("DNS/network access denied")
    return original_dns(host, *args, **kwargs)
socket.getaddrinfo = guarded_dns
from app.services.galaxy_snapshot import page_concepts
result = page_concepts(sys.argv[2], database_path=sys.argv[1])
print(json.dumps({"ids":[x["id"] for x in result["items"]], "db_uuid":result["snapshot"]["db_uuid"],
                  "socket_attempts":socket_attempts, "blocked_socket_attempts":blocked_socket_attempts,
                  "blocked_import_attempts":blocked_import_attempts}))
'''
        env = os.environ.copy()
        for key in _PROVIDER_ENV:
            env[key] = ""
        env.update({
            "DATABASE_PATH": self.db_path,
            "PYTHON_DOTENV_DISABLED": "1",
            "EMBEDDING_PROVIDER": "ngram",
            "HF_HUB_OFFLINE": "1",
            "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
            "TRANSFORMERS_OFFLINE": "1",
            "CONCEPT_LINK_MIN_CONFIDENCE": "0.6",
        })
        completed = __import__("subprocess").run(
            [sys.executable, "-c", child, self.db_path, token],
            cwd=str(Path(__file__).resolve().parents[1]), env=env,
            capture_output=True, text=True, timeout=30, check=False,
        )
        self.assertEqual(completed.returncode, 0, completed.stderr)
        child_result = json.loads(completed.stdout.strip())
        self.assertEqual(child_result["ids"], ["cross-process"])
        self.assertEqual(child_result["db_uuid"], self.service.open_overview(self.db_path)["snapshot"]["db_uuid"])
        self.assertEqual(child_result["socket_attempts"], 0)
        self.assertEqual(child_result["blocked_socket_attempts"], 0)
        self.assertEqual(child_result["blocked_import_attempts"], [])

    def test_global_browse_searches_legacy_custom_dangling_and_alias_edges(self):
        with closing(self._connect()) as conn:
            conn.executemany(
                "INSERT INTO domains(id,name,owner_kind,generated_key) VALUES(?,?,?,?)",
                [("legacy", "Legacy", "legacy", None), ("custom", "Custom", "custom", None),
                 ("generated", "Generated", "generated", "gen:1"),
                 ("__unassigned__", "Real sentinel-like domain", "custom", None)],
            )
            for concept_id, label, domain_id in (
                ("c-legacy", "Legacy concept", "legacy"),
                ("c-custom", "Custom concept", "custom"),
                ("c-dangling", "Dangling concept", "missing-domain"),
                ("c-free", "Unassigned concept", None),
                ("c-generated", "Generated concept", "generated"),
                ("c-sentinel", "Sentinel-like domain concept", "__unassigned__"),
            ):
                self._insert_concept(conn, concept_id, label, domain_id)
            conn.executemany(
                "INSERT INTO concept_aliases(id,concept_id,alias) VALUES(?,?,?)",
                [(f"a-{cid}", cid, f"Alias {cid}") for cid in
                 ("c-legacy", "c-custom", "c-dangling", "c-free", "c-generated", "c-sentinel")],
            )
            conn.executemany(
                """INSERT INTO concept_links(id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES(?,?,?,?,?,?,?,?)""",
                [("edge-legacy-custom", "c-legacy", "c-custom", "related", 0.8, '["quote"]', "synthetic", "pending"),
                 ("edge-dangling-free", "c-dangling", "c-free", "contrasts", 0.9, '{"span":"exact"}', "synthetic", "confirmed"),
                 ("edge-rejected", "c-free", "c-generated", "related", 1.0, "[]", "synthetic", "rejected"),
                 ("edge-low-confidence", "c-free", "c-sentinel", "related", 0.1, "[]", "synthetic", "pending"),
                 ("edge-unknown-status", "c-free", "c-generated", "new-type", 0.9, "[]", "synthetic", "awaiting-review"),
                 ("edge-null-status", "c-free", "c-generated", "null-status-type", 0.95, "[]", "synthetic", None)],
            )
            conn.commit()
        snapshot = self.service.open_overview(self.db_path)
        all_page = self.service.page_concepts(snapshot["snapshot"]["token"], limit=20, database_path=self.db_path)
        by_id = {item["id"]: item for item in all_page["items"]}
        self.assertEqual(set(by_id), {"c-legacy", "c-custom", "c-dangling", "c-free", "c-generated", "c-sentinel"})
        self.assertTrue(all(item["is_explorable"] for item in by_id.values()))
        self.assertFalse(by_id["c-legacy"]["clustering_eligible"])
        self.assertFalse(by_id["c-custom"]["clustering_eligible"])
        self.assertFalse(by_id["c-dangling"]["clustering_eligible"])
        self.assertEqual(by_id["c-dangling"]["domain_state"], "dangling")
        self.assertEqual(snapshot["totals"]["dangling_domain_concepts"], 1)
        self.assertEqual(snapshot["totals"]["protected_concepts"], 3)
        self.assertEqual(snapshot["totals"]["clustering_eligible_concepts"], 2)
        domain_counts = {row["id"]: row["assigned_concept_count"] for row in snapshot["overview"]["domains"]}
        self.assertEqual(domain_counts, {"legacy": 1, "custom": 1, "generated": 1, "__unassigned__": 1})
        self.assertEqual(snapshot["totals"]["stored_links"], 6)
        self.assertEqual(snapshot["totals"]["pending_links"], 2)
        self.assertEqual(snapshot["totals"]["confirmed_links"], 1)
        self.assertEqual(snapshot["totals"]["rejected_links"], 1)
        self.assertEqual(snapshot["totals"]["unknown_status_links"], 2)
        self.assertEqual(snapshot["totals"]["links_below_min_confidence"], 1)
        self.assertEqual(snapshot["totals"]["explorable_links"], 4)
        coverage = snapshot["totals"]["link_coverage"]
        self.assertEqual(coverage["stored_all"], 6)
        self.assertEqual(coverage["min_confidence"], self.config.CONCEPT_LINK_MIN_CONFIDENCE)
        self.assertEqual(coverage["visible_after_cutoff"], 4)
        self.assertEqual(coverage["rejected_stored"], 1)
        self.assertEqual(coverage["below_cutoff_with_valid_endpoints"], 1)
        self.assertEqual(coverage["missing_endpoint_stored"], 0)
        self.assertEqual(coverage["unknown_status_stored"], 2)
        self.assertIn({"status": "awaiting-review", "count": 1}, coverage["stored_status_counts"])
        self.assertIn({"status": None, "count": 1}, coverage["stored_status_counts"])
        self.assertIn({"status": "awaiting-review", "count": 1}, coverage["visible_status_counts"])
        self.assertIn({"status": None, "count": 1}, coverage["visible_status_counts"])
        self.assertNotIn({"status": "rejected", "count": 1}, coverage["visible_status_counts"])
        self.assertIn({"relation_type": "new-type", "count": 1}, coverage["stored_relation_type_counts"])
        self.assertIn({"relation_type": "new-type", "count": 1}, coverage["visible_relation_type_counts"])
        self.assertIn({"relation_type": "null-status-type", "count": 1}, coverage["stored_relation_type_counts"])
        self.assertIn({"relation_type": "null-status-type", "count": 1}, coverage["visible_relation_type_counts"])
        self.assertIn({"relation_type": "related", "count": 3}, coverage["stored_relation_type_counts"])
        self.assertNotIn({"relation_type": "related", "count": 3}, coverage["visible_relation_type_counts"])
        self.assertEqual(self.service.search_concepts(snapshot["snapshot"]["token"], "ALIAS C-LEGACY", database_path=self.db_path)["items"][0]["id"], "c-legacy")
        self.assertEqual(self.service.search_concepts(snapshot["snapshot"]["token"], "alias c-dangling", database_path=self.db_path)["items"][0]["id"], "c-dangling")
        self.assertEqual(self.service.search_concepts(snapshot["snapshot"]["token"], "alias c-custom", database_path=self.db_path)["items"][0]["id"], "c-custom")
        real_domain_id = self.service.page_concepts(
            snapshot["snapshot"]["token"], database_path=self.db_path, domain_id="__unassigned__",
        )
        self.assertEqual([item["id"] for item in real_domain_id["items"]], ["c-sentinel"])
        filtered = self.service.page_links(
            snapshot["snapshot"]["token"], database_path=self.db_path, domain_id="legacy", min_confidence=0,
        )
        self.assertEqual([item["id"] for item in filtered["items"]], ["edge-legacy-custom"])
        edge = filtered["items"][0]
        self.assertEqual((edge["from_concept"], edge["to_concept"], edge["relation_type"], edge["status"]),
                         ("c-legacy", "c-custom", "related", "pending"))
        self.assertEqual(edge["evidence"], '["quote"]')
        self.assertNotIn("directed", edge)
        confirmed_only = self.service.page_links(
            snapshot["snapshot"]["token"], database_path=self.db_path, min_confidence=0,
            include_pending=False,
        )
        self.assertEqual([item["id"] for item in confirmed_only["items"]], ["edge-dangling-free"])
        dangling_edge = self.service.page_links(
            snapshot["snapshot"]["token"], database_path=self.db_path, domain_id="missing-domain", min_confidence=0,
        )["items"]
        self.assertEqual([item["id"] for item in dangling_edge], ["edge-dangling-free"])
        cutoff_first = self.service.page_links(
            snapshot["snapshot"]["token"], database_path=self.db_path, limit=1,
            min_confidence=self.config.CONCEPT_LINK_MIN_CONFIDENCE,
        )
        cutoff_all = self.service.page_links(
            snapshot["snapshot"]["token"], database_path=self.db_path, limit=20,
            min_confidence=self.config.CONCEPT_LINK_MIN_CONFIDENCE,
        )
        self.assertEqual(cutoff_first["totals"]["link_coverage"], cutoff_all["totals"]["link_coverage"])
        self.assertEqual(cutoff_first["totals"]["link_coverage"]["visible_after_cutoff"], 4)

    def test_literal_alias_search_reaches_past_legacy_prefix(self):
        with closing(self._connect()) as conn:
            conn.executemany(
                "INSERT INTO concepts(id,canonical_label,summary,mention_count) VALUES(?,?,?,0)",
                ((f"c-{index:05d}", f"Synthetic item {index:05d}", "") for index in range(10005)),
            )
            conn.execute(
                "INSERT INTO concept_aliases(id,concept_id,alias) VALUES('late-alias','c-10004','Beyond old window')"
            )
            conn.execute("INSERT INTO concept_aliases(id,concept_id,alias) VALUES('literal-percent','c-00000','T%X')")
            conn.execute("INSERT INTO concept_aliases(id,concept_id,alias) VALUES('unicode-case','c-00001','Straße')")
            conn.commit()
        snapshot = self.service.open_overview(self.db_path)
        result = self.service.search_concepts(snapshot["snapshot"]["token"], "BEYOND OLD WINDOW", database_path=self.db_path)
        self.assertEqual([item["id"] for item in result["items"]], ["c-10004"])
        self.assertEqual(result["totals"]["query_matches"], 1)
        self.assertEqual([item["id"] for item in self.service.search_concepts(snapshot["snapshot"]["token"], "%", database_path=self.db_path)["items"]], ["c-00000"])
        self.assertEqual([item["id"] for item in self.service.search_concepts(snapshot["snapshot"]["token"], "STRASSE", database_path=self.db_path)["items"]], ["c-00001"])

    def test_concept_and_link_caps_use_stable_id_keysets(self):
        with closing(self._connect()) as conn:
            conn.executemany(
                "INSERT INTO concepts(id,canonical_label,summary,mention_count) VALUES(?,?,?,0)",
                ((f"c-{index:04d}", f"Concept {index:04d}", "") for index in range(501)),
            )
            conn.executemany(
                """INSERT INTO concept_links(id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES(?,?,?,?,?,?,?,?)""",
                ((f"e-{index:04d}", "c-0000", "c-0001", f"r-{index:04d}",
                  0.1 if index < 750 else 0.99, "[]", "synthetic", "pending")
                 for index in range(1501)),
            )
            conn.commit()
        snapshot_info = self.service.open_overview(self.db_path)["snapshot"]
        snapshot = snapshot_info["token"]
        concept_first = self.service.page_concepts(snapshot, limit=500, database_path=self.db_path)
        self.assertEqual(len(concept_first["items"]), 500)
        self.assertIsNotNone(concept_first["next_cursor"])
        concept_second = self.service.page_concepts(snapshot, limit=500, cursor=concept_first["next_cursor"], database_path=self.db_path)
        concept_ids = [item["id"] for item in concept_first["items"] + concept_second["items"]]
        self.assertEqual(len(concept_ids), 501)
        self.assertEqual(len(set(concept_ids)), 501)
        self.assertEqual(concept_ids, sorted(concept_ids))
        link_first = self.service.page_links(snapshot, limit=1500, min_confidence=0, database_path=self.db_path)
        self.assertEqual(len(link_first["items"]), 1500)
        link_second = self.service.page_links(snapshot, limit=1500, min_confidence=0, cursor=link_first["next_cursor"], database_path=self.db_path)
        link_ids = [item["id"] for item in link_first["items"] + link_second["items"]]
        self.assertEqual(len(link_ids), 1501)
        self.assertEqual(len(set(link_ids)), 1501)
        self.assertEqual(link_ids, sorted(link_ids))
        self.assertEqual(concept_first["totals"]["matching_concepts"], 501)
        self.assertEqual(concept_second["totals"]["matching_concepts"], 501)
        self.assertEqual(link_first["totals"]["matching_links"], 1501)
        self.assertEqual(link_second["totals"]["matching_links"], 1501)
        with self.assertRaises(ValueError):
            self.service.page_concepts(snapshot, limit=501, database_path=self.db_path)
        with self.assertRaises(ValueError):
            self.service.page_links(snapshot, limit=1501, database_path=self.db_path)
        with self.assertRaises(ValueError):
            self.service.page_links(snapshot, min_confidence=float("nan"), database_path=self.db_path)

    def test_cursors_bind_query_filters_and_order(self):
        with closing(self._connect()) as conn:
            conn.executemany(
                "INSERT INTO domains(id,name,owner_kind) VALUES(?,?,?)",
                [("d1", "Domain 1", "legacy"), ("d2", "Domain 2", "custom")],
            )
            for concept_id, label, domain_id in (("a", "Apple", "d1"), ("b", "Apricot", "d1"), ("c", "Banana", "d2")):
                self._insert_concept(conn, concept_id, label, domain_id)
            conn.executemany(
                """INSERT INTO concept_links(id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES(?,?,?,?,?,?,?,?)""",
                [("link-a", "a", "b", "supports", 0.3, "[]", "synthetic", "pending"),
                 ("link-b", "a", "c", "contrasts", 0.9, "[]", "synthetic", "confirmed")],
            )
            conn.commit()
        snapshot_info = self.service.open_overview(self.db_path)["snapshot"]
        snapshot = snapshot_info["token"]
        first = self.service.search_concepts(snapshot, "a", limit=1, database_path=self.db_path)
        self.assertIsNotNone(first["next_cursor"])
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.search_concepts(snapshot, "b", limit=1, cursor=first["next_cursor"], database_path=self.db_path)
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_concepts(snapshot, limit=1, cursor=first["next_cursor"], database_path=self.db_path)
        cursor = self.service.page_links(
            snapshot, limit=1, database_path=self.db_path, domain_id="d1",
            min_confidence=0.2, include_pending=True,
        )["next_cursor"]
        self.assertIsNotNone(cursor)
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_links(
                snapshot, limit=1, cursor=cursor, database_path=self.db_path, domain_id="d2",
                min_confidence=0.2, include_pending=True,
            )
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_links(
                snapshot, limit=1, cursor=cursor, database_path=self.db_path, domain_id="d1",
                min_confidence=0.2, include_pending=False,
            )
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_links(
                snapshot, limit=1, cursor=cursor, database_path=self.db_path, domain_id="d1",
                min_confidence=0.4, include_pending=True,
            )
        with closing(self._connect()) as conn:
            with self.assertRaises(self.repo.SnapshotConflict):
                self.repo.verify_cursor(
                    conn, cursor, snapshot=snapshot_info,
                    filters={"domain_id": "d1", "include_pending": True, "min_confidence": 0.2},
                    order="confidence_desc",
                )
        cursor_payload, cursor_signature = cursor.split(".")
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_links(
                snapshot, limit=1, cursor=cursor_payload[:4] + "!" + cursor_payload[4:] + "." + cursor_signature,
                database_path=self.db_path, domain_id="d1", min_confidence=0.2, include_pending=True,
            )
        with self.assertRaises(ValueError):
            self.service.search_concepts(snapshot, "   ", database_path=self.db_path)

    def test_projection_revisions_follow_public_and_clustering_inputs(self):
        with closing(self._connect()) as conn:
            conn.execute("INSERT INTO domains(id,name,owner_kind,generated_key) VALUES('dg','Generated','generated','gen:dg')")
            self._insert_concept(conn, "a", "Alpha")
            self._insert_concept(conn, "b", "Beta")
            self._insert_concept(conn, "identity-only", "Identity only")
            conn.commit()
        before = self._metadata()
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concepts SET canonical_label=canonical_label WHERE id='a'")
            conn.execute("UPDATE concepts SET embedding=? WHERE id='a'", (sqlite3.Binary(b'private model bytes'),))
            conn.commit()
        self.assertEqual(before, self._metadata())
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concepts SET domain_id='dg' WHERE id='a'")
            conn.commit()
        assigned = self._metadata()
        self.assertGreater(assigned["data"], before["data"])
        self.assertEqual(assigned["semantic"], before["semantic"])
        self.assertEqual(assigned["input"], before["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE domains SET name='Generated output rename', concept_count=1 WHERE id='dg'")
            conn.commit()
        renamed = self._metadata()
        self.assertGreater(renamed["data"], assigned["data"])
        self.assertEqual(renamed["semantic"], assigned["semantic"])
        self.assertEqual(renamed["input"], assigned["input"])
        with closing(self._connect()) as conn:
            conn.execute(
                """INSERT INTO concept_links(id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES('ab','a','b','related',0.7,'old','synthetic','pending')"""
            )
            conn.commit()
        edge_added = self._metadata()
        self.assertGreater(edge_added["input"], renamed["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concept_links SET evidence='new evidence' WHERE id='ab'")
            conn.commit()
        edge_evidence_change = self._metadata()
        self.assertGreater(edge_evidence_change["data"], edge_added["data"])
        self.assertEqual(edge_evidence_change["semantic"], edge_added["semantic"])
        self.assertEqual(edge_evidence_change["input"], edge_added["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concept_links SET confidence=0.8, relation_type='causes' WHERE id='ab'")
            conn.commit()
        edge_semantic_change = self._metadata()
        self.assertGreater(edge_semantic_change["data"], edge_evidence_change["data"])
        self.assertGreater(edge_semantic_change["semantic"], edge_evidence_change["semantic"])
        self.assertEqual(edge_semantic_change["input"], edge_evidence_change["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concept_links SET status='rejected' WHERE id='ab'")
            conn.commit()
        rejected = self._metadata()
        self.assertGreater(rejected["input"], edge_semantic_change["input"])
        self.assertGreater(rejected["data"], edge_semantic_change["data"])
        before_label = rejected
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concepts SET canonical_label='Beta changed' WHERE id='b'")
            conn.commit()
        label_change = self._metadata()
        self.assertGreater(label_change["input"], before_label["input"])
        self.assertGreater(label_change["semantic"], before_label["semantic"])
        self.assertGreater(label_change["data"], before_label["data"])
        # An identity-only edit is still an input/data identity change.
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concepts SET id='identity-renamed' WHERE id='identity-only'")
            conn.commit()
        id_change = self._metadata()
        self.assertGreater(id_change["input"], label_change["input"])
        self.assertGreater(id_change["semantic"], label_change["semantic"])
        self.assertGreater(id_change["data"], label_change["data"])
        # Reassigning a generated domain's ID makes its concepts dangling and
        # therefore changes eligibility, even though no concept row was edited.
        with closing(self._connect()) as conn:
            conn.execute("UPDATE domains SET id='dg-renamed' WHERE id='dg'")
            conn.commit()
        domain_id_change = self._metadata()
        self.assertGreater(domain_id_change["input"], id_change["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE domains SET owner_kind='custom' WHERE id='dg-renamed'")
            conn.commit()
        unreferenced_owner_change = self._metadata()
        self.assertEqual(unreferenced_owner_change["input"], domain_id_change["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE domains SET owner_kind='generated' WHERE id='dg-renamed'")
            conn.commit()
        unreferenced_owner_restored = self._metadata()
        self.assertEqual(unreferenced_owner_restored["input"], unreferenced_owner_change["input"])
        # The old domain id left `a` dangling; linking it to the renamed
        # generated domain is the real dangling -> eligible transition.
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concepts SET domain_id='dg-renamed' WHERE id='a'")
            conn.commit()
        now_eligible = self._metadata()
        self.assertGreater(now_eligible["input"], unreferenced_owner_restored["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE domains SET owner_kind='custom' WHERE id='dg-renamed'")
            conn.commit()
        protected = self._metadata()
        self.assertGreater(protected["input"], now_eligible["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE domains SET owner_kind='generated' WHERE id='dg-renamed'")
            conn.commit()
        eligible_again = self._metadata()
        self.assertGreater(eligible_again["input"], protected["input"])

    def test_source_locator_and_alias_changes_invalidate_data_without_reclustering(self):
        with closing(self._connect()) as conn:
            conn.execute("INSERT INTO knowledge_graphs(id,title,raw_content) VALUES('g','Graph','source text')")
            conn.execute("INSERT INTO graph_nodes(id,graph_id,label,note) VALUES('n','g','Mention','quote')")
            conn.execute("INSERT INTO source_documents(id,canonical_key,title,source_type) VALUES('sd','synthetic:source','Synthetic source','synthetic')")
            conn.execute("INSERT INTO source_versions(id,source_id,version_number,content_hash,parsed_content) VALUES('sv','sd',1,'hash','source text')")
            conn.execute("INSERT INTO graph_source_spans(graph_id,source_version_id,char_start,char_end) VALUES('g','sv',0,11)")
            conn.execute("""INSERT INTO source_version_chunks
                           (source_version_id,legacy_chunk_id,graph_id,chunk_index,text,char_start,char_end,locator_status)
                           VALUES('sv','lc','g',0,'source text',0,11,'exact')""")
            self._insert_concept(conn, "c", "Canonical")
            conn.execute("INSERT INTO concept_aliases(id,concept_id,alias) VALUES('a','c','alias-one')")
            conn.commit()
        before = self._metadata()
        with closing(self._connect()) as conn:
            conn.execute("UPDATE concept_aliases SET alias='alias-two' WHERE id='a'")
            conn.commit()
        alias_change = self._metadata()
        self.assertGreater(alias_change["data"], before["data"])
        self.assertEqual(alias_change["semantic"], before["semantic"])
        self.assertEqual(alias_change["input"], before["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_nodes SET evidence='new quote' WHERE id='n'")
            conn.commit()
        evidence_change = self._metadata()
        self.assertGreater(evidence_change["data"], alias_change["data"])
        self.assertGreater(evidence_change["semantic"], alias_change["semantic"])
        self.assertEqual(evidence_change["input"], alias_change["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_source_spans SET char_start=1,char_end=12 WHERE graph_id='g'")
            conn.execute("UPDATE source_version_chunks SET char_start=1,char_end=12 WHERE legacy_chunk_id='lc'")
            conn.execute("UPDATE source_versions SET parsed_content='Xsource text' WHERE id='sv'")
            conn.commit()
        locator_change = self._metadata()
        self.assertGreater(locator_change["data"], evidence_change["data"])
        self.assertEqual(locator_change["semantic"], evidence_change["semantic"])
        self.assertEqual(locator_change["input"], evidence_change["input"])
        with closing(self._connect()) as conn:
            conn.execute("UPDATE knowledge_graphs SET raw_content='updated source text' WHERE id='g'")
            conn.commit()
        source_change = self._metadata()
        self.assertGreater(source_change["data"], locator_change["data"])
        self.assertGreater(source_change["semantic"], locator_change["semantic"])
        self.assertEqual(source_change["input"], locator_change["input"])
        with closing(self._connect()) as conn:
            conn.execute("DELETE FROM concepts WHERE id='c'")
            conn.commit()
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM concept_aliases WHERE concept_id='c'").fetchone()[0], 0)
        deleted = self._metadata()
        self.assertGreater(deleted["data"], source_change["data"])
        self.assertGreater(deleted["semantic"], source_change["semantic"])
        self.assertGreater(deleted["input"], source_change["input"])

    def test_mastery_is_fixed_as_of_preserves_zero_and_uses_stable_latest_id(self):
        as_of = datetime(2026, 10, 4, 12, 0, tzinfo=timezone.utc)
        local_wall = as_of.astimezone().replace(tzinfo=None)
        naive_last = (local_wall - timedelta(hours=2)).isoformat()
        aware_last = (as_of - timedelta(days=1)).astimezone(timezone(timedelta(hours=5))).isoformat()
        with closing(self._connect()) as conn:
            self._insert_concept(conn, "c-zero", "Zero stability")
            self._insert_concept(conn, "c-aware", "Aware time")
            self._insert_concept(conn, "c-unseen", "Never reviewed")
            conn.execute("INSERT INTO knowledge_graphs(id,title) VALUES('g','Synthetic graph')")
            conn.executemany(
                "INSERT INTO graph_nodes(id,graph_id,label,concept_id) VALUES(?,?,?,?)",
                [("n-zero-a", "g", "Old zero node", "c-zero"), ("n-zero-z", "g", "Latest zero node", "c-zero"),
                 ("n-aware", "g", "Aware node", "c-aware")],
            )
            conn.executemany(
                """INSERT INTO review_progress
                   (id,graph_id,node_id,cycle_id,status,repetitions,stability,retrievability,last_reviewed_at,updated_at)
                   VALUES(?,?,?,?,?,?,?,?,?,?)""",
                [("rp-a", "g", "n-zero-a", "cy-a", "active", 9, 1.0, 0.99, naive_last, "2026-10-01T00:00:00"),
                 ("rp-z", "g", "n-zero-z", "cy-z", "active", 0, 0.0, 0.0, naive_last, "2026-10-01T00:00:00"),
                 ("rp-aware", "g", "n-aware", "cy-aware", "active", 3, 2.0, 0.0, aware_last, "2026-10-02T00:00:00")],
            )
            conn.commit()
        before_updated_at = self._metadata()
        with closing(self._connect()) as conn:
            conn.execute("UPDATE review_progress SET updated_at='2026-10-03T00:00:00' WHERE id='rp-aware'")
            conn.commit()
        updated_at_only = self._metadata()
        self.assertGreater(updated_at_only["data"], before_updated_at["data"])
        self.assertEqual(updated_at_only["semantic"], before_updated_at["semantic"])
        self.assertEqual(updated_at_only["input"], before_updated_at["input"])
        snapshot = self.service.open_overview(self.db_path, _now=as_of)
        page = self.service.page_concepts(snapshot["snapshot"]["token"], limit=10, database_path=self.db_path, _now=as_of)
        by_id = {item["id"]: item for item in page["items"]}
        zero = by_id["c-zero"]["mastery"]
        self.assertEqual(zero["review_count"], 0)
        self.assertEqual(zero["repetitions"], 0)
        self.assertEqual(zero["stability"], 0.0)
        self.assertAlmostEqual(zero["retrievability"], round(math.exp(-((2 / 24) / 0.1)), 4), places=4)
        self.assertEqual(zero["mastery"], "forgotten")
        aware = by_id["c-aware"]["mastery"]
        self.assertAlmostEqual(aware["retrievability"], round(math.exp(-0.5), 4), places=4)
        self.assertEqual(aware["mastery"], "weak")
        self.assertEqual(by_id["c-unseen"]["mastery"]["state"], "unseen")
        self.assertIsNone(by_id["c-unseen"]["mastery"]["retrievability"])
        repeated = self.service.page_concepts(
            snapshot["snapshot"]["token"], limit=10, database_path=self.db_path,
            _now=as_of + timedelta(seconds=120),
        )
        repeated_by_id = {item["id"]: item for item in repeated["items"]}
        self.assertEqual(repeated["snapshot"]["as_of"], snapshot["snapshot"]["as_of"])
        self.assertEqual(repeated_by_id["c-zero"]["mastery"], zero)
        self.assertEqual(repeated_by_id["c-aware"]["mastery"], aware)

    def test_invalid_review_time_uses_stored_zero_or_unknown_fallback(self):
        with closing(self._connect()) as conn:
            self._insert_concept(conn, "c-invalid-zero", "Invalid time with true zero")
            self._insert_concept(conn, "c-invalid-null", "Invalid time with unknown")
            conn.execute("INSERT INTO knowledge_graphs(id,title) VALUES('g','Synthetic graph')")
            conn.executemany(
                "INSERT INTO graph_nodes(id,graph_id,label,concept_id) VALUES(?,?,?,?)",
                [("n-invalid-zero", "g", "Zero", "c-invalid-zero"),
                 ("n-invalid-null", "g", "Null", "c-invalid-null")],
            )
            conn.executemany(
                """INSERT INTO review_progress
                   (id,graph_id,node_id,cycle_id,status,repetitions,stability,retrievability,last_reviewed_at)
                   VALUES(?,?,?,?,?,?,?,?,?)""",
                [("rp-invalid-zero", "g", "n-invalid-zero", "cy-zero", "active", 2, 1.0, 0.0,
                  "0001-01-01T00:00:00+14:00"),
                 ("rp-invalid-null", "g", "n-invalid-null", "cy-null", "active", 1, 1.0, None,
                  "0001-01-01T00:00:00+14:00")],
            )
            conn.commit()
        as_of = datetime(2026, 10, 4, 12, 0, tzinfo=timezone.utc)
        snapshot = self.service.open_overview(self.db_path, _now=as_of)
        page = self.service.page_concepts(snapshot["snapshot"]["token"], database_path=self.db_path, _now=as_of)
        mastery = {item["id"]: item["mastery"] for item in page["items"]}
        self.assertEqual(mastery["c-invalid-zero"]["retrievability_source"], "stored_fallback")
        self.assertEqual(mastery["c-invalid-zero"]["retrievability"], 0.0)
        self.assertEqual(mastery["c-invalid-zero"]["mastery"], "forgotten")
        self.assertEqual(mastery["c-invalid-null"]["retrievability_source"], "unknown")
        self.assertIsNone(mastery["c-invalid-null"]["retrievability"])
        self.assertEqual(mastery["c-invalid-null"]["state"], "reviewed_unknown")

    def test_service_read_transaction_keeps_counts_rows_and_mastery_consistent_then_stales(self):
        with closing(self._connect()) as conn:
            self._insert_concept(conn, "a", "Alpha")
            self._insert_concept(conn, "b", "Beta")
            conn.execute("INSERT INTO knowledge_graphs(id,title) VALUES('g','Synthetic graph')")
            conn.execute("INSERT INTO graph_nodes(id,graph_id,label,concept_id) VALUES('na','g','Alpha node','a')")
            conn.execute(
                """INSERT INTO review_progress
                   (id,graph_id,node_id,cycle_id,status,repetitions,stability,retrievability,last_reviewed_at)
                   VALUES('rpa','g','na','cya','active',0,1.0,1.0,NULL)"""
            )
            conn.commit()
        snapshot = self.service.open_overview(
            self.db_path, _now=datetime(2026, 10, 4, 12, 0, tzinfo=timezone.utc),
        )["snapshot"]
        original_count = self.repo.count_concepts
        writer_fired = False

        def count_then_concurrent_commit(conn, **filters):
            nonlocal writer_fired
            result = original_count(conn, **filters)
            if not writer_fired:
                writer_fired = True
                with closing(self._connect()) as writer:
                    self._insert_concept(writer, "c", "Gamma")
                    writer.execute(
                        "UPDATE review_progress SET repetitions=2,last_reviewed_at='2026-10-04T12:00:00+00:00' WHERE id='rpa'"
                    )
                    writer.commit()
            return result

        with patch.object(self.repo, "count_concepts", side_effect=count_then_concurrent_commit):
            result = self.service.page_concepts(
                snapshot["token"], database_path=self.db_path,
                _now=datetime(2026, 10, 4, 12, 0, tzinfo=timezone.utc),
            )
        self.assertTrue(writer_fired)
        self.assertEqual(result["snapshot"]["as_of"], snapshot["as_of"])
        self.assertEqual(result["snapshot"]["data_revision"], snapshot["data_revision"])
        self.assertEqual(result["coverage"]["matching_concepts"], 2)
        self.assertEqual(result["totals"]["stored_concepts"], 2)
        self.assertEqual({item["id"] for item in result["items"]}, {"a", "b"})
        alpha = next(item for item in result["items"] if item["id"] == "a")
        self.assertEqual(alpha["mastery"]["state"], "unseen")
        self.assertEqual(alpha["mastery"]["repetitions"], 0)
        with self.assertRaisesRegex(self.repo.SnapshotConflict, "revision changed"):
            self.service.page_concepts(
                snapshot["token"], database_path=self.db_path,
                _now=datetime(2026, 10, 4, 12, 0, tzinfo=timezone.utc),
            )

        original_totals = self.service._global_totals
        domain_writer_fired = False

        def totals_then_domain_commit(conn, min_confidence, snapshot):
            nonlocal domain_writer_fired
            result = original_totals(conn, min_confidence, snapshot)
            if not domain_writer_fired:
                domain_writer_fired = True
                with closing(self._connect()) as writer:
                    writer.execute("INSERT INTO domains(id,name,owner_kind) VALUES('domain-new','New domain','custom')")
                    self._insert_concept(writer, "d", "Delta", "domain-new")
                    writer.commit()
            return result

        with patch.object(self.service, "_global_totals", side_effect=totals_then_domain_commit):
            overview_during_write = self.service.open_overview(
                self.db_path, _now=datetime(2026, 10, 4, 12, 1, tzinfo=timezone.utc),
            )
        self.assertTrue(domain_writer_fired)
        self.assertEqual(overview_during_write["totals"]["stored_concepts"], 3)
        self.assertEqual(overview_during_write["totals"]["stored_domains"], 0)
        self.assertEqual(overview_during_write["overview"]["domains"], [])
        after_domain_write = self.service.open_overview(
            self.db_path, _now=datetime(2026, 10, 4, 12, 1, 1, tzinfo=timezone.utc),
        )
        self.assertEqual(after_domain_write["totals"]["stored_concepts"], 4)
        self.assertEqual(after_domain_write["totals"]["stored_domains"], 1)
        self.assertEqual(after_domain_write["overview"]["domains"][0]["assigned_concept_count"], 1)

    def test_focus_and_path_preserve_direction_parallel_ids_and_exclude_rejected(self):
        with closing(self._connect()) as conn:
            for concept_id, label in (
                ("a", "Alpha"), ("b", "Beta"), ("c", "Gamma"),
                ("d", "Delta"), ("e", "Epsilon"), ("f", "Zeta"),
            ):
                self._insert_concept(conn, concept_id, label)
            conn.executemany(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES(?,?,?,?,?,?,?,?)""",
                [
                    ("l-ab-1", "a", "b", "causes", 0.95, "[]", "synthetic", "confirmed"),
                    ("l-ab-2", "a", "b", "requires", 0.90, "[]", "synthetic", "confirmed"),
                    ("l-cd", "c", "d", "requires", 0.95, "[]", "synthetic", "confirmed"),
                    ("l-ef", "e", "f", "similar", 0.95, "[]", "synthetic", "confirmed"),
                    ("l-rejected", "a", "e", "related", 1.0, "[]", "synthetic", "rejected"),
                ],
            )
            conn.commit()

        snapshot = self.service.open_overview(self.db_path)["snapshot"]
        focus = self.service.focus_concept(snapshot["token"], "a", database_path=self.db_path)
        self.assertEqual(focus["concept"]["id"], "a")
        self.assertEqual([item["id"] for item in focus["concepts"]], ["b"])
        self.assertEqual([item["id"] for item in focus["links"]], ["l-ab-1", "l-ab-2"])
        self.assertEqual(focus["concept"]["mastery"]["state"], "unseen")
        self.assertTrue(focus["coverage"]["complete"])

        forward = self.service.find_path(snapshot["token"], "a", "b", database_path=self.db_path)
        self.assertEqual([item["id"] for item in forward["path"]], ["a", "b"])
        self.assertEqual([item["id"] for item in forward["relations"]], ["l-ab-1"])
        self.assertEqual(forward["relations"][0]["stored_from"], "a")
        self.assertEqual(forward["relations"][0]["traversed_from"], "a")
        self.assertEqual(forward["relations"][0]["traversal_direction"], "forward")
        reverse = self.service.find_path(snapshot["token"], "b", "a", database_path=self.db_path)
        self.assertEqual(reverse["coverage"]["state"], "unreachable")
        self.assertFalse(reverse["budget"]["incomplete"])

        symmetric = self.service.find_path(snapshot["token"], "f", "e", database_path=self.db_path)
        self.assertEqual([item["id"] for item in symmetric["relations"]], ["l-ef"])
        self.assertTrue(symmetric["relations"][0]["symmetric"])
        self.assertEqual(symmetric["relations"][0]["traversal_direction"], "reverse_symmetric")
        rejected_focus = self.service.focus_concept(snapshot["token"], "e", database_path=self.db_path)
        self.assertNotIn("l-rejected", {item["id"] for item in rejected_focus["links"]})
        rejected_path = self.service.find_path(snapshot["token"], "a", "e", database_path=self.db_path)
        self.assertEqual(rejected_path["coverage"]["state"], "unreachable")

        incoming_focus = self.service.focus_concept(snapshot["token"], "d", database_path=self.db_path)
        self.assertEqual([item["id"] for item in incoming_focus["concepts"]], ["c"])
        incoming = next(link for link in incoming_focus["links"] if link["id"] == "l-cd")
        self.assertEqual((incoming["from_concept"], incoming["to_concept"]), ("c", "d"))
        self.assertNotIn("traversal_direction", incoming)
        self.assertTrue(incoming_focus["coverage"]["complete"])

    def test_path_budget_is_incomplete_not_disconnected_and_works_beyond_first_page(self):
        with closing(self._connect()) as conn:
            for index in range(130):
                concept_id = f"c-{index:03d}"
                self._insert_concept(conn, concept_id, f"Concept {index:03d}")
            self._insert_concept(conn, "z-start", "Late start")
            self._insert_concept(conn, "z-end", "Late end")
            self._insert_concept(conn, "u-isolated", "Isolated")
            conn.execute(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES('z-late-edge','z-start','z-end','causes',0.95,'[]','synthetic','confirmed')"""
            )
            conn.execute(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES('a-chain','c-000','c-001','causes',0.95,'[]','synthetic','confirmed')"""
            )
            conn.commit()
        snapshot = self.service.open_overview(self.db_path)["snapshot"]
        page = self.service.page_concepts(snapshot["token"], limit=100, database_path=self.db_path)
        self.assertNotIn("z-start", {item["id"] for item in page["items"]})

        late_path = self.service.find_path(snapshot["token"], "z-start", "z-end", database_path=self.db_path)
        self.assertEqual([item["id"] for item in late_path["path"]], ["z-start", "z-end"])

        limited = self.service.find_path(
            snapshot["token"], "c-000", "c-001", max_nodes=1, database_path=self.db_path,
        )
        self.assertEqual(limited["coverage"]["state"], "incomplete")
        self.assertTrue(limited["budget"]["incomplete"])
        self.assertEqual(limited["path"], [])

        disconnected = self.service.find_path(
            snapshot["token"], "u-isolated", "z-end", database_path=self.db_path,
        )
        self.assertEqual(disconnected["coverage"]["state"], "unreachable")
        self.assertFalse(disconnected["budget"]["incomplete"])

    def test_path_unique_edge_budget_ignores_symmetric_backedge_repeats(self):
        with closing(self._connect()) as conn:
            for concept_id, label in (("a", "Alpha"), ("b", "Beta"), ("c", "Gamma"), ("d", "Delta")):
                self._insert_concept(conn, concept_id, label)
            conn.executemany(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES(?,?,?,?,?,?,?,?)""",
                [
                    ("a-ab-related", "a", "b", "related", 0.95, "[]", "synthetic", "confirmed"),
                    ("a-ac-causes", "a", "c", "causes", 0.95, "[]", "synthetic", "confirmed"),
                    ("b-bd-causes", "b", "d", "causes", 0.95, "[]", "synthetic", "confirmed"),
                ],
            )
            conn.commit()
        snapshot = self.service.open_overview(self.db_path)["snapshot"]

        path = self.service.find_path(
            snapshot["token"], "a", "d", max_nodes=4, max_edges=3,
            max_depth=2, database_path=self.db_path,
        )
        self.assertEqual([item["id"] for item in path["path"]], ["a", "b", "d"])
        self.assertEqual([item["id"] for item in path["relations"]], ["a-ab-related", "b-bd-causes"])
        self.assertEqual(path["budget"]["examined_edges"], 3)
        self.assertFalse(path["budget"]["incomplete"])

    def test_detail_and_source_evidence_share_snapshot_connection_and_do_not_write(self):
        import json
        from app.memory.repos import concept_link_repo

        source_text = ("p" * 131_072) + " Alpha supports Beta with exact source wording. " + ("s" * 131_072)
        relation_quote = "Alpha supports Beta"
        relation_start = source_text.index(relation_quote)
        alpha_start = source_text.index("Alpha")
        beta_start = source_text.index("Beta")
        alpha_evidence = json.dumps([{
            "valid": True, "quote": "Alpha", "start": alpha_start,
            "end": alpha_start + len("Alpha"),
        }])
        beta_evidence = json.dumps([{
            "valid": True, "quote": "Beta", "start": beta_start,
            "end": beta_start + len("Beta"),
        }])
        relation_quote_entry = {
            "valid": True, "quote": relation_quote, "start": relation_start,
            "end": relation_start + len(relation_quote),
        }
        relation_evidence = json.dumps([relation_quote_entry, relation_quote_entry])
        with closing(self._connect()) as conn:
            self._insert_concept(conn, "c-alpha", "Alpha")
            self._insert_concept(conn, "c-beta", "Beta")
            conn.execute(
                """INSERT INTO source_documents(id,canonical_key,title,source_type,source_name)
                   VALUES('source-1','synthetic:source','Synthetic source','synthetic','Synthetic source')"""
            )
            conn.execute(
                """INSERT INTO source_versions(id,source_id,version_number,content_hash,parsed_content)
                   VALUES('version-1','source-1',1,'synthetic-hash',?)""",
                (source_text,),
            )
            conn.execute(
                """INSERT INTO knowledge_graphs(id,title,raw_content,source_id,source_version_id)
                   VALUES('graph-1','Synthetic graph',?,'source-1','version-1')""",
                (source_text,),
            )
            conn.executemany(
                """INSERT INTO graph_nodes
                   (id,graph_id,label,note,evidence,concept_id,order_index)
                   VALUES(?,?,?,?,?,?,?)""",
                [
                    ("node-alpha", "graph-1", "Alpha", "first mention", alpha_evidence, "c-alpha", 0),
                    ("node-beta", "graph-1", "Beta", "second mention", beta_evidence, "c-beta", 1),
                ],
            )
            conn.executemany(
                """INSERT INTO graph_nodes
                   (id,graph_id,label,note,evidence,concept_id,order_index)
                   VALUES(?,?,?,?,?,?,?)""",
                [
                    (f"node-alpha-repeat-{index:02d}", "graph-1", "Alpha", "repeated mention",
                     alpha_evidence, "c-alpha", index + 2)
                    for index in range(12)
                ],
            )
            conn.executemany(
                """INSERT INTO graph_nodes
                   (id,graph_id,label,note,evidence,concept_id,order_index)
                   VALUES(?,?,?,?,?,?,?)""",
                [
                    (f"node-beta-repeat-{index:02d}", "graph-1", "Beta", "repeated mention",
                     beta_evidence, "c-beta", index + 20)
                    for index in range(4)
                ],
            )
            conn.execute(
                """INSERT INTO graph_source_spans(graph_id,source_version_id,char_start,char_end)
                   VALUES('graph-1','version-1',0,?)""",
                (len(source_text),),
            )
            conn.execute(
                """INSERT INTO source_version_chunks
                   (source_version_id,legacy_chunk_id,graph_id,chunk_index,text,char_start,char_end,locator_status)
                   VALUES('version-1','chunk-1','graph-1',0,?,0,?,'exact')""",
                (source_text, len(source_text)),
            )
            conn.executemany(
                """INSERT INTO source_version_chunks
                   (source_version_id,legacy_chunk_id,graph_id,chunk_index,text,char_start,char_end,locator_status)
                   VALUES('version-1',?,'graph-1',?,?,?,?,'exact')""",
                [
                    (f"irrelevant-{index:03d}", index + 1, source_text[-1], len(source_text) - 1, len(source_text))
                    for index in range(80)
                ],
            )
            conn.execute(
                """INSERT INTO graph_relations
                   (id,graph_id,from_node_id,to_node_id,relation_type,directed,review_status,evidence)
                   VALUES('relation-1','graph-1','node-alpha','node-beta','supports',1,'confirmed',?)""",
                (relation_evidence,),
            )
            conn.executemany(
                """INSERT INTO graph_relations
                   (id,graph_id,from_node_id,to_node_id,relation_type,directed,review_status,evidence)
                   VALUES(?, 'graph-1', ?, ?, 'supports', 1, 'confirmed', ?)""",
                [
                    (f"relation-repeat-{index:02d}", f"node-alpha-repeat-{index:02d}",
                     f"node-beta-repeat-{index:02d}", relation_evidence)
                    for index in range(4)
                ],
            )
            conn.execute(
                """INSERT INTO concept_links
                   (id,from_concept,to_concept,relation_type,confidence,evidence,source,status)
                   VALUES('link-1','c-alpha','c-beta','supports',0.95,'[]','synthetic','confirmed')"""
            )
            conn.commit()

        before = self._metadata()
        snapshot = self.service.open_overview(self.db_path)["snapshot"]
        focus = self.service.focus_concept(snapshot["token"], "c-alpha", database_path=self.db_path)
        self.assertEqual([item["id"] for item in focus["concepts"]], ["c-beta"])
        expected = ["gr:relation-1", *(f"gr:relation-repeat-{i:02d}" for i in range(4)), "link-1"]
        self.assertEqual([item["id"] for item in focus["links"]], expected)
        exact = self.service.link_source_evidence(
            snapshot["token"], "gr:relation-repeat-02", database_path=self.db_path,
        )
        self.assertEqual(exact["status"], "exact")
        self.assertEqual(exact["coverage"]["candidates_scanned"], 1)
        self.assertEqual(len(exact["items"]), 2)
        self.assertEqual({item["relation_id"] for item in exact["items"]}, {"relation-repeat-02"})
        traced_statements = []
        original_get_connection = self.service.get_connection

        def traced_connection(path=None):
            conn = original_get_connection(path)
            conn.set_trace_callback(traced_statements.append)
            return conn

        with patch.object(self.service, "get_connection", side_effect=traced_connection):
            detail = self.service.concept_detail(snapshot["token"], "c-alpha", database_path=self.db_path)
        self.assertEqual(detail["mentions"][0]["node_id"], "node-alpha")
        self.assertEqual(detail["mentions"][0]["locator"]["status"], "exact")
        self.assertEqual(detail["mentions"][0]["locator"]["chunk_id"], "chunk-1")
        locator_queries = [
            statement for statement in traced_statements
            if "FROM source_version_chunks" in statement
        ]
        self.assertTrue(locator_queries)
        self.assertTrue(all("char_start <= " in statement and "char_end >= " in statement
                            and "LIMIT 8" in statement for statement in locator_queries))
        mention_queries = [statement for statement in traced_statements if "FROM graph_nodes n" in statement]
        self.assertEqual(len(mention_queries), 1)
        self.assertNotIn("g.raw_content", mention_queries[0])
        self.assertNotIn("v.parsed_content", mention_queries[0])
        source_scope_checks = [
            statement for statement in traced_statements
            if "AS source_offset" in statement and "FROM knowledge_graphs g" in statement
        ]
        self.assertEqual(len(source_scope_checks), 1)

        traced_statements.clear()
        with patch.object(self.service, "get_connection", side_effect=traced_connection), patch.object(
            concept_link_repo, "get_connection",
            side_effect=AssertionError("source evidence opened a second database connection"),
        ):
            evidence = self.service.link_source_evidence(
                snapshot["token"], "link-1", database_path=self.db_path,
            )
        self.assertEqual(evidence["status"], "exact")
        self.assertEqual(len(evidence["items"]), 10)
        self.assertEqual(evidence["items"][0]["quote"], relation_quote)
        self.assertEqual(evidence["items"][0]["source_version_id"], "version-1")
        candidate_queries = [
            statement for statement in traced_statements
            if "FROM graph_relations r" in statement
        ]
        self.assertEqual(len(candidate_queries), 1)
        self.assertNotIn("g.raw_content,", candidate_queries[0])
        self.assertNotIn("v.parsed_content,", candidate_queries[0])
        scope_queries = [
            statement for statement in traced_statements
            if "AS exact_scope" in statement and "FROM knowledge_graphs g" in statement
        ]
        self.assertEqual(len(scope_queries), 1)
        chunk_queries = [
            statement for statement in traced_statements
            if "FROM source_version_chunks c" in statement
        ]
        self.assertEqual(len(chunk_queries), 10)
        self.assertTrue(all("char_start <= " in statement and "char_end >= " in statement
                            and "LIMIT 1" in statement
                            and "SELECT c.legacy_chunk_id, c.chunk_index, c.char_start, c.char_end" in statement
                            and "c.char_end, c.text" not in statement
                            for statement in chunk_queries))

        with closing(self._connect()) as conn:
            legacy_items = concept_link_repo.list_concept_link_source_evidence(
                "link-1", limit=1, conn=conn,
            )
        self.assertEqual(len(legacy_items), 1)
        after_reads = self._metadata()
        self.assertEqual(
            {key: before[key] for key in ("data", "semantic", "input")},
            {key: after_reads[key] for key in ("data", "semantic", "input")},
        )

        # The other four parallel rows still have valid evidence. Never borrow it.
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_relations SET evidence='broken' WHERE id='relation-repeat-02'")
            conn.commit()
        next_token = self.service.open_overview(self.db_path)["snapshot"]["token"]
        isolated = self.service.link_source_evidence(next_token, "gr:relation-repeat-02", database_path=self.db_path)
        self.assertEqual(isolated["status"], "no_exact_evidence")
        self.assertEqual(isolated["coverage"]["candidates_scanned"], 1)
        self.assertEqual(self.service.link_source_evidence(next_token, "gr:relation-1", database_path=self.db_path)
                         ["status"], "exact")

        with closing(self._connect()) as conn:
            conn.execute(
                "UPDATE source_version_chunks SET char_start=0.5 WHERE legacy_chunk_id='chunk-1'"
            )
            conn.commit()
            fractional_items, fractional_diagnostics = concept_link_repo.list_concept_link_source_evidence(
                "link-1", limit=100, conn=conn, with_coverage=True,
            )
        self.assertEqual(fractional_items, [])
        self.assertEqual(fractional_diagnostics, {
            "candidates_scanned": 5, "candidate_scan_truncated": False,
        })

        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_relations SET evidence='[]' WHERE graph_id='graph-1'")
            conn.commit()
        refreshed_snapshot = self.service.open_overview(self.db_path)["snapshot"]
        incomplete = self.service.link_source_evidence(
            refreshed_snapshot["token"], "link-1", limit=1, database_path=self.db_path,
        )
        self.assertEqual(incomplete["items"], [])
        self.assertEqual(incomplete["status"], "no_exact_evidence")
        self.assertEqual(incomplete["coverage"]["candidates_scanned"], 2)
        self.assertIs(incomplete["coverage"]["candidate_scan_truncated"], True)
        self.assertIs(incomplete["coverage"]["truncated"], True)
        self.assertIs(incomplete["coverage"]["complete"], False)

    def test_projected_graph_edges_share_paging_counts_direction_and_review_visibility(self):
        with closing(self._connect()) as conn:
            conn.execute("INSERT INTO knowledge_graphs(id,title) VALUES('g','Graph')")
            for name in ("a", "b", "c"):
                self._insert_concept(conn, name, name.upper())
                conn.execute("INSERT INTO graph_nodes(id, graph_id, label, concept_id) VALUES(?, 'g', ?, ?)",
                             ("n" + name, name.upper(), name))
            conn.executemany(
                """INSERT INTO graph_relations
                   (id,graph_id,from_node_id,to_node_id,relation_type,directed,review_status)
                   VALUES(?,'g',?,?,?,?,?)""",
                [("ab", "na", "nb", "related", 1, "confirmed"),
                 ("bc", "nb", "nc", "supports", 0, "pending"),
                 ("ac", "na", "nc", "related", 0, "rejected")],
            )
            conn.commit()

        legacy = self.service.legacy_galaxy(self.db_path)
        token = legacy["snapshot"]["token"]
        self.assertEqual(legacy["coverage"]["links_total"], 2)
        self.assertEqual(legacy["totals"]["explorable_links"], 2)
        self.assertEqual(legacy["totals"]["stored_links"], 0)
        self.assertEqual([row["id"] for row in legacy["links"]], ["gr:ab", "gr:bc"])
        first = self.service.page_links(token, limit=1, min_confidence=1, database_path=self.db_path)
        second = self.service.page_links(token, limit=1, min_confidence=1, cursor=first["next_cursor"],
                                         database_path=self.db_path)
        self.assertEqual([row["id"] for row in first["items"] + second["items"]], ["gr:ab", "gr:bc"])
        self.assertIsNone(first["items"][0]["confidence"])
        self.assertIs(first["items"][0]["directed"], True)
        self.assertIs(second["items"][0]["directed"], False)
        detail = self.service.concept_detail(token, "b", database_path=self.db_path)
        self.assertEqual(detail["coverage"]["links_total"], 2)
        self.assertEqual({row["id"] for row in detail["links"]}, {"gr:ab", "gr:bc"})
        self.assertEqual(self.service.find_path(token, "b", "a", database_path=self.db_path)
                         ["coverage"]["state"], "unreachable")
        self.assertEqual(self.service.find_path(token, "c", "b", database_path=self.db_path)
                         ["relations"][0]["traversal_direction"], "reverse_symmetric")
        self.assertEqual(self.service.find_path(token, "c", "b", include_pending=False,
                                               database_path=self.db_path)["coverage"]["state"], "unreachable")
        self.assertEqual(self.service.link_source_evidence(token, "gr:ab", database_path=self.db_path)
                         ["status"], "no_exact_evidence")
        with self.assertRaises(self.service.GalaxyResourceNotFound):
            self.service.link_source_evidence(token, "gr:ac", database_path=self.db_path)
        with closing(self._connect()) as conn:
            conn.execute("UPDATE graph_relations SET review_status='rejected' WHERE id='ab'")
            conn.commit()
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.page_links(token, database_path=self.db_path)
        self.assertEqual([r["id"] for r in self.service.legacy_galaxy(self.db_path)["links"]], ["gr:bc"])

    def test_version_switch_hides_old_graph_even_when_both_concepts_still_exist(self):
        with closing(self._connect()) as conn:
            conn.execute("""INSERT INTO source_documents(id, canonical_key, title, source_type)
                            VALUES('src', 'test:p3', 'Source', 'file')""")
            for i in (1, 2):
                conn.execute("""INSERT INTO source_versions(id,source_id,version_number,content_hash,parsed_content)
                                VALUES(?,'src',?,?,?)""", (f"v{i}", i, f"hash{i}", f"text{i}"))
                conn.execute("""INSERT INTO knowledge_graphs(id,title,raw_content,source_id,source_version_id)
                                VALUES(?,'Graph',?,'src',?)""", (f"g{i}", f"text{i}", f"v{i}"))
                for name in ("a", "b"):
                    if i == 1:
                        self._insert_concept(conn, name, name.upper())
                    conn.execute("INSERT INTO graph_nodes(id,graph_id,label,concept_id) VALUES(?,?,?,?)",
                                 (f"{name}{i}", f"g{i}", name.upper(), name))
                conn.execute("""INSERT INTO graph_relations(id,graph_id,from_node_id,to_node_id,relation_type)
                                VALUES(?,?,?,?,'supports')""", (f"r{i}", f"g{i}", f"a{i}", f"b{i}"))
            conn.execute("UPDATE source_documents SET current_version_id='v1' WHERE id='src'")
            conn.commit()
        for change, before_ids, after_ids in (
            ("UPDATE source_documents SET current_version_id='v2'", ["gr:r1"], ["gr:r2"]),
            ("UPDATE source_documents SET archived_at=CURRENT_TIMESTAMP", ["gr:r2"], []),
            ("UPDATE source_documents SET archived_at=NULL", [], ["gr:r2"]),
            ("UPDATE knowledge_graphs SET archived_at=CURRENT_TIMESTAMP WHERE id='g2'", ["gr:r2"], []),
            ("UPDATE knowledge_graphs SET archived_at=NULL WHERE id='g2'", [], ["gr:r2"]),
            ("UPDATE source_documents SET deleted_at=CURRENT_TIMESTAMP", ["gr:r2"], []),
        ):
            with self.subTest(change=change):
                old = self.service.legacy_galaxy(self.db_path)
                self.assertEqual([row["id"] for row in old["links"]], before_ids)
                with closing(self._connect()) as conn:
                    conn.execute(change)
                    conn.commit()
                with self.assertRaises(self.repo.SnapshotConflict):
                    self.service.link_source_evidence(old["snapshot"]["token"], "gr:r1", database_path=self.db_path)
                new = self.service.open_overview(self.db_path)
                for key in ("data_revision", "semantic_revision", "domain_input_revision"):
                    self.assertGreater(new["snapshot"][key], old["snapshot"][key])
                token = new["snapshot"]["token"]
                page = self.service.page_links(token, database_path=self.db_path)
                self.assertEqual([row["id"] for row in page["items"]], after_ids)
                with self.assertRaises(self.service.GalaxyResourceNotFound):
                    self.service.link_source_evidence(token, "gr:r1", database_path=self.db_path)
        with closing(self._connect()) as conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM graph_relations").fetchone()[0], 2)

        from app.memory.repos import concept_repo, source_repo

        self.assertEqual(source_repo.purge_deleted_sources(source_id="src"), 1)
        purged = self.service.legacy_galaxy(self.db_path)
        self.assertEqual(purged["links"], [])
        self.assertEqual(purged["totals"]["explorable_concepts"], 0)
        with closing(self._connect()) as conn:
            self.assertEqual(concept_repo.list_concept_mentions("a", conn=conn), [])
            self.assertEqual(conn.execute(
                "SELECT COUNT(*) FROM knowledge_graphs WHERE source_detached_at IS NOT NULL"
            ).fetchone()[0], 2)

    def test_projection_upgrade_hides_detached_graph_and_inherits_legacy_chapter_visibility(self):
        with closing(self._connect()) as conn:
            conn.execute("BEGIN IMMEDIATE")
            conn.execute("DROP VIEW galaxy_current_graphs")
            conn.execute("CREATE VIEW galaxy_current_graphs AS SELECT * FROM knowledge_graphs WHERE archived_at IS NULL")
            conn.execute("INSERT INTO knowledge_graphs(id,title) VALUES('root','Root')")
            conn.execute("""INSERT INTO knowledge_graphs(id,title,source_type,parent_graph_id)
                            VALUES('child','Chapter','long_text','root'),
                                  ('grandchild','Subchapter','long_text','child')""")
            conn.execute("""INSERT INTO knowledge_graphs(id,title,source_detached_at)
                            VALUES('purged','Retained outline',CURRENT_TIMESTAMP)""")
            previous = self.repo.create_snapshot(conn)
            self.repo.ensure_schema(conn)
            with self.assertRaises(self.repo.SnapshotConflict):
                self.repo.verify_snapshot(conn, previous["token"])
            upgraded = self.repo.create_snapshot(conn)
            self.repo.ensure_schema(conn)
            self.repo.verify_snapshot(conn, upgraded["token"])

            def visible():
                return {row["id"] for row in conn.execute("SELECT id FROM galaxy_current_graphs")}

            self.assertEqual(visible(), {"root", "child", "grandchild"})
            conn.execute("UPDATE knowledge_graphs SET deleted_at=CURRENT_TIMESTAMP WHERE id='root'")
            self.assertEqual(visible(), set())
            with self.assertRaises(self.repo.SnapshotConflict):
                self.repo.verify_snapshot(conn, upgraded["token"])
            conn.execute("UPDATE knowledge_graphs SET deleted_at=NULL WHERE id='root'")
            self.assertEqual(visible(), {"root", "child", "grandchild"})
            conn.execute("UPDATE knowledge_graphs SET parent_graph_id='grandchild' WHERE id='child'")
            self.assertEqual(visible(), {"root"})

    def test_missing_snapshot_resources_and_bad_budgets_fail_closed(self):
        snapshot = self.service.open_overview(self.db_path)["snapshot"]
        with self.assertRaises(self.repo.SnapshotConflict):
            self.service.focus_concept("tampered", "missing", database_path=self.db_path)
        with self.assertRaises(self.service.GalaxyResourceNotFound):
            self.service.focus_concept(snapshot["token"], "missing", database_path=self.db_path)
        with self.assertRaises(self.service.GalaxyResourceNotFound):
            self.service.find_path(snapshot["token"], "missing", "missing", database_path=self.db_path)
        with self.assertRaises(self.service.GalaxyResourceNotFound):
            self.service.concept_detail(snapshot["token"], "missing", database_path=self.db_path)
        with self.assertRaises(self.service.GalaxyResourceNotFound):
            self.service.link_source_evidence(snapshot["token"], "missing", database_path=self.db_path)
        with self.assertRaises(ValueError):
            self.service.focus_concept(snapshot["token"], "x", depth=4, database_path=self.db_path)
        with self.assertRaises(ValueError):
            self.service.find_path(snapshot["token"], "x", "y", max_nodes=10001, database_path=self.db_path)


if __name__ == "__main__":
    unittest.main()
