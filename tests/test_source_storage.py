"""S03 原始资料对象、版本、幂等与读取闭环。"""

import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from app.config import config
from app.memory import repository
from app.memory.database import init_db, get_connection
from app.web.server import app


class SourceStorageTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="lca-source-test-")
        self.addCleanup(self.temp_dir.cleanup)
        self.db_path = os.path.join(self.temp_dir.name, "test.db")
        self.original_db = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", self.original_db)
        config.DATABASE_PATH = self.db_path
        init_db()
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    @staticmethod
    def _vault_import_worker_source() -> str:
        return r'''import json, os, time
from pathlib import Path
from app.tools import vault_importer
from app.memory import repository
from app.services import longtext, concept_alignment

def parse_snapshot(path):
    return {"title": "恢复验收笔记", "content": Path(path).read_text(encoding="utf-8")}

def map_reduce(content):
    return {
        "node_payloads": [
            {"label": "恢复主题", "note": "第一节点", "node_type": "concept"},
            {"label": "恢复证据", "note": "第二节点", "node_type": "concept"},
        ],
        "chunks": [{"text": content, "char_start": 0, "char_end": len(content), "chunk_index": 0}],
    }

vault_importer.parse_document = parse_snapshot
longtext.map_reduce = map_reduce
concept_alignment.align_graph_nodes = lambda graph_id: None

sync_path = os.environ.get("VAULT_IMPORT_SYNC_DIR")
if sync_path:
    sync = Path(sync_path)
    (sync / f"ready-{os.getpid()}").write_text("ready", encoding="utf-8")
    deadline = time.monotonic() + 20
    while not (sync / "go").exists():
        if time.monotonic() > deadline:
            raise TimeoutError("Vault concurrency test synchronization timed out")
        time.sleep(0.01)

if os.environ.get("VAULT_CRASH_AFTER_NODE") == "1":
    original_add_node = repository.add_node
    def crash_after_first_node(*args, **kwargs):
        original_add_node(*args, **kwargs)
        os._exit(73)
    repository.add_node = crash_after_first_node

print(json.dumps(vault_importer.import_vault(os.environ["VAULT_PATH"]), ensure_ascii=False))
'''

    def _vault_subprocess_env(self, vault_path: Path, **extra: str) -> dict[str, str]:
        env = os.environ.copy()
        env.update({
            "DATABASE_PATH": self.db_path,
            "VAULT_PATH": str(vault_path),
            "PYTHONPATH": str(Path(__file__).resolve().parents[1]),
            "DEEPSEEK_API_KEY": "",
            "TAVILY_API_KEY": "",
            "OPEN_METEO_API_KEY": "",
            "EMBEDDING_PROVIDER": "ngram",
            "SEMANTIC_ALIGN_ENABLED": "false",
            "CONCEPT_LLM_DISAMBIGUATION": "false",
            **extra,
        })
        return env

    def test_original_regions_are_opt_in_and_bound_to_one_saved_text(self):
        from app.services.source_storage import persist_source, object_path
        from tests.test_pdf_layout import document, mixed_page

        raw = document(mixed_page())
        saved = persist_source(source_type="PDF", title="版面", source_name="原件.pdf",
                               original_filename="原件.pdf", raw=raw, content="旧版正文")
        base = f"/api/v1/sources/{saved['source']['id']}/versions/"
        old = base + saved["version"]["id"]
        self.assertNotIn("layout", self.client.get(old + "/content").json()["data"]["version"]["structure"])

        def read(path):
            result = self.client.get(path + "/content?include_layout=true")
            self.assertEqual(result.status_code, 200, result.text)
            version = result.json()["data"]["version"]
            return version["parsed_content"], version["structure"]["layout"]["original"]

        self.assertEqual(read(old)[1], {"status": "text_mismatch"})
        parsed = self.client.post(old + "/reparse")
        self.assertEqual(parsed.status_code, 200, parsed.text)
        new = base + parsed.json()["data"]["version"]["id"]
        body, loc = read(new)
        self.assertEqual(loc["status"], "matched")
        line = loc["pages"][0]["lines"][0]
        self.assertEqual(body[line["start"]:line["end"]], line["text"])
        self.assertEqual(len(line["glyphs"]), len(line["text"]))
        self.assertEqual(read(old)[0], "旧版正文")
        path = object_path(saved["version"]["object_key"])
        path.write_bytes(raw + b"changed")
        self.assertEqual(read(new)[1], {"status": "hash_mismatch"})
        path.unlink()
        self.assertEqual(read(new), (body, {"status": "missing"}))

    def test_source_archive_is_reversible_and_preserves_versions_and_graphs(self):
        from app.services.source_storage import persist_source

        original = b"# Archive fixture\n\nKeep this original and its graph."
        stored = persist_source(
            source_type="vault",
            source_name="archive-fixture.md",
            title="归档验收资料",
            content=original.decode("utf-8"),
            raw=original,
            original_filename="archive-fixture.md",
            mime_type="text/markdown",
        )
        graph_id = repository.create_graph(
            title="保留脉络",
            raw_content=original.decode("utf-8"),
            source_id=stored["source"]["id"],
            source_version_id=stored["version"]["id"],
        )
        source_id = stored["source"]["id"]
        version_id = stored["version"]["id"]

        archived = self.client.post(f"/api/v1/sources/{source_id}/archive")
        self.assertEqual(archived.status_code, 200)
        self.assertTrue(archived.json()["data"]["archived"])
        self.assertEqual(self.client.get("/api/v1/sources").json()["data"], [])

        retained = self.client.get("/api/v1/sources?include_archived=true").json()["data"]
        self.assertEqual(len(retained), 1)
        self.assertIsNotNone(retained[0]["archived_at"])
        self.assertEqual(retained[0]["graph_count"], 1)
        self.assertEqual(self.client.get(f"/api/v1/sources/{source_id}").json()["data"]["versions"][0]["id"], version_id)
        downloaded = self.client.get(f"/api/v1/sources/{source_id}/versions/{version_id}/download")
        self.assertEqual(downloaded.content, original)
        self.assertEqual(repository.get_graph(graph_id)["source_version_id"], version_id)

        restored = self.client.post(f"/api/v1/sources/{source_id}/restore")
        self.assertEqual(restored.status_code, 200)
        self.assertFalse(restored.json()["data"]["archived"])
        visible = self.client.get("/api/v1/sources").json()["data"]
        self.assertEqual([item["id"] for item in visible], [source_id])
        self.assertIsNone(visible[0]["archived_at"])

    def test_source_archive_column_migrates_existing_database_idempotently(self):
        legacy_db = os.path.join(self.temp_dir.name, "legacy-source-schema.db")
        previous_db = config.DATABASE_PATH
        config.DATABASE_PATH = legacy_db
        try:
            conn = get_connection()
            try:
                conn.execute(
                    """CREATE TABLE source_documents (
                        id TEXT PRIMARY KEY,
                        canonical_key TEXT NOT NULL UNIQUE,
                        title TEXT NOT NULL,
                        source_type TEXT NOT NULL,
                        source_name TEXT,
                        tags TEXT,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )"""
                )
                conn.commit()
            finally:
                conn.close()

            init_db()
            init_db()
            conn = get_connection()
            try:
                columns = {row["name"] for row in conn.execute("PRAGMA table_info(source_documents)")}
            finally:
                conn.close()
            self.assertIn("archived_at", columns)
        finally:
            config.DATABASE_PATH = previous_db

    def test_concurrent_migration_has_one_committed_version(self):
        from app.memory.repos.migration_repo import migrate_graph_source
        graph_id = repository.create_graph(title="并发迁移", raw_content="同一份正文")
        barrier = Barrier(2)

        def migrate():
            barrier.wait(timeout=5)
            return migrate_graph_source(graph_id, "仅正文")

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [executor.submit(migrate) for _ in range(2)]
            outcomes = [future.result(timeout=10) for future in futures]
        self.assertCountEqual([item["status"] for item in outcomes], ["migrated", "already_linked"])
        conn = get_connection()
        try:
            for table in ("source_documents", "source_versions", "legacy_source_migrations"):
                self.assertEqual(conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
            graph = repository.get_graph(graph_id)
            audit = repository.get_legacy_source_migration(graph_id)
            self.assertEqual(graph["source_id"], audit["source_id"])
            self.assertEqual(graph["source_version_id"], audit["source_version_id"])
        finally:
            conn.close()

    def test_concurrent_migration_across_processes_has_one_committed_version(self):
        graph_id = repository.create_graph(title="跨进程并发迁移", raw_content="同一份跨进程正文")
        sync_dir = Path(self.temp_dir.name) / "migration-sync"
        sync_dir.mkdir()
        worker = r'''import json, os, time
from pathlib import Path
from app.services import legacy_migration

sync = Path(os.environ["MIGRATION_SYNC_DIR"])
original = legacy_migration.migrate_graph_source
def gated_migrate(*args, **kwargs):
    (sync / f"ready-{os.getpid()}").write_text("ready", encoding="utf-8")
    deadline = time.monotonic() + 20
    while not (sync / "go").exists():
        if time.monotonic() > deadline:
            raise TimeoutError("concurrent migration test synchronization timed out")
        time.sleep(0.01)
    return original(*args, **kwargs)

legacy_migration.migrate_graph_source = gated_migrate
print(json.dumps(legacy_migration.migrate_legacy_graphs(dry_run=False), ensure_ascii=False))
'''
        env = os.environ.copy()
        env.update({
            "DATABASE_PATH": self.db_path,
            "MIGRATION_SYNC_DIR": str(sync_dir),
            "PYTHONPATH": str(Path(__file__).resolve().parents[1]),
            "DEEPSEEK_API_KEY": "",
            "TAVILY_API_KEY": "",
            "OPEN_METEO_API_KEY": "",
            "EMBEDDING_PROVIDER": "ngram",
            "SEMANTIC_ALIGN_ENABLED": "false",
            "CONCEPT_LLM_DISAMBIGUATION": "false",
        })
        processes = [
            subprocess.Popen(
                [sys.executable, "-c", worker],
                cwd=Path(__file__).resolve().parents[1],
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
            for _ in range(2)
        ]
        try:
            deadline = time.monotonic() + 20
            while len(list(sync_dir.glob("ready-*"))) < 2:
                if any(process.poll() is not None for process in processes):
                    break
                if time.monotonic() > deadline:
                    self.fail("migration subprocesses did not reach the concurrent start gate")
                time.sleep(0.01)
            self.assertEqual(len(list(sync_dir.glob("ready-*"))), 2)
            (sync_dir / "go").write_text("go", encoding="utf-8")
            outputs = [process.communicate(timeout=20) for process in processes]
            self.assertEqual([process.returncode for process in processes], [0, 0], outputs)
            results = [json.loads(stdout) for stdout, _ in outputs]
            statuses = [
                next((name for name in ("migrated", "already_linked") if result[name]), None)
                for result in results
            ]
            self.assertCountEqual(statuses, ["migrated", "already_linked"])
        finally:
            for process in processes:
                if process.poll() is None:
                    process.kill()
                    process.communicate(timeout=5)

        conn = get_connection()
        try:
            for table in ("source_documents", "source_versions", "legacy_source_migrations"):
                self.assertEqual(conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
            graph = repository.get_graph(graph_id)
            audit = repository.get_legacy_source_migration(graph_id)
            self.assertEqual(graph["source_id"], audit["source_id"])
            self.assertEqual(graph["source_version_id"], audit["source_version_id"])
        finally:
            conn.close()

    def test_batch_migration_rejects_edit_after_scan_before_version_commit(self):
        from app.services import legacy_migration

        graph_id = repository.create_graph(title="扫描后编辑", raw_content="扫描时正文")
        original = legacy_migration.migrate_graph_source

        def edit_between_scan_and_transaction(selected_id, note, expected_hash=None):
            repository.update_graph(selected_id, raw_content="事务前被编辑的正文")
            return original(selected_id, note, expected_hash)

        with patch.object(legacy_migration, "migrate_graph_source", side_effect=edit_between_scan_and_transaction):
            result = legacy_migration.migrate_legacy_graphs(dry_run=False)

        self.assertEqual(result["migrated"], 0)
        self.assertEqual(result["error_count"], 1)
        self.assertIn("正文已变化", result["errors"][0]["error"])
        self.assertIsNone(repository.get_graph(graph_id)["source_id"])
        conn = get_connection()
        try:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_versions").fetchone()[0], 0)
        finally:
            conn.close()

    def test_vault_import_recovers_after_process_exit_mid_graph(self):
        vault = Path(self.temp_dir.name) / "interrupted-vault"
        vault.mkdir()
        (vault / "note.md").write_text("不可丢失的恢复内容", encoding="utf-8")
        worker = self._vault_import_worker_source()

        crashed = subprocess.run(
            [sys.executable, "-c", worker],
            cwd=Path(__file__).resolve().parents[1],
            env=self._vault_subprocess_env(vault, VAULT_CRASH_AFTER_NODE="1"),
            capture_output=True,
            text=True,
            timeout=20,
        )
        self.assertEqual(crashed.returncode, 73, crashed.stderr)
        partial_graphs = [g for g in repository.list_graphs(1000, include_archived=True) if g["source_type"] == "vault"]
        self.assertEqual(len(partial_graphs), 1)
        old_graph_id = partial_graphs[0]["id"]
        self.assertEqual(len(repository.get_nodes(old_graph_id)), 1)

        recovered = subprocess.run(
            [sys.executable, "-c", worker],
            cwd=Path(__file__).resolve().parents[1],
            env=self._vault_subprocess_env(vault),
            capture_output=True,
            text=True,
            timeout=20,
        )
        self.assertEqual(recovered.returncode, 0, recovered.stderr)
        result = json.loads(recovered.stdout)
        self.assertEqual(result["imported"], 1)
        graphs = [g for g in repository.list_graphs(1000, include_archived=True) if g["source_type"] == "vault"]
        self.assertEqual(len(graphs), 1)
        self.assertNotEqual(graphs[0]["id"], old_graph_id)
        self.assertEqual(len(repository.get_nodes(graphs[0]["id"])), 2)
        self.assertEqual(len(repository.list_content_chunks(graphs[0]["id"])), 1)
        conn = get_connection()
        try:
            run = conn.execute("SELECT status, graph_id FROM vault_import_runs").fetchone()
            self.assertEqual(run["status"], "complete")
            self.assertEqual(run["graph_id"], graphs[0]["id"])
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_version_chunks").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
        finally:
            conn.close()

    def test_concurrent_vault_import_processes_create_one_complete_graph(self):
        vault = Path(self.temp_dir.name) / "concurrent-vault"
        vault.mkdir()
        (vault / "note.md").write_text("同一原件只能形成一份脉络", encoding="utf-8")
        sync = Path(self.temp_dir.name) / "vault-sync"
        sync.mkdir()
        worker = self._vault_import_worker_source()
        env = self._vault_subprocess_env(vault, VAULT_IMPORT_SYNC_DIR=str(sync))
        processes = [
            subprocess.Popen(
                [sys.executable, "-c", worker],
                cwd=Path(__file__).resolve().parents[1],
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
            for _ in range(2)
        ]
        try:
            deadline = time.monotonic() + 20
            while len(list(sync.glob("ready-*"))) < 2:
                if any(process.poll() is not None for process in processes):
                    break
                if time.monotonic() > deadline:
                    self.fail("Vault subprocesses did not reach the concurrent start gate")
                time.sleep(0.01)
            self.assertEqual(len(list(sync.glob("ready-*"))), 2)
            (sync / "go").write_text("go", encoding="utf-8")
            outputs = [process.communicate(timeout=30) for process in processes]
            self.assertEqual([process.returncode for process in processes], [0, 0], outputs)
            results = [json.loads(stdout) for stdout, _ in outputs]
            self.assertCountEqual([item["imported"] for item in results], [0, 1])
            self.assertCountEqual([item["duplicate_skipped"] for item in results], [0, 1])
        finally:
            for process in processes:
                if process.poll() is None:
                    process.kill()
                    process.communicate(timeout=5)

        graphs = [g for g in repository.list_graphs(1000, include_archived=True) if g["source_type"] == "vault"]
        self.assertEqual(len(graphs), 1)
        self.assertEqual(len(repository.get_nodes(graphs[0]["id"])), 2)
        self.assertEqual(len(repository.list_content_chunks(graphs[0]["id"])), 1)

    def test_upload_is_versioned_and_idempotent(self):
        first = self.client.post(
            "/api/v1/graphs/parse",
            files={"file": ("notes.txt", "第一版内容".encode(), "text/plain")},
        )
        self.assertEqual(first.status_code, 200)
        first_data = first.json()["data"]
        self.assertEqual(first_data["version"], 1)
        self.assertFalse(first_data["deduplicated"])

        duplicate = self.client.post(
            "/api/v1/graphs/parse",
            files={"file": ("notes.txt", "第一版内容".encode(), "text/plain")},
        )
        self.assertTrue(duplicate.json()["data"]["deduplicated"])
        self.assertEqual(duplicate.json()["data"]["version_id"], first_data["version_id"])

        second = self.client.post(
            "/api/v1/graphs/parse",
            files={"file": ("notes.txt", "第二版内容".encode(), "text/plain")},
        )
        second_data = second.json()["data"]
        self.assertEqual(second_data["version"], 2)
        self.assertNotEqual(second_data["version_id"], first_data["version_id"])
        self.assertEqual(second_data["source_id"], first_data["source_id"])

        listed = self.client.get("/api/v1/sources").json()["data"]
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0]["version_count"], 2)
        self.assertEqual(listed[0]["version"], 2)

        detail = self.client.get(f"/api/v1/sources/{first_data['source_id']}").json()["data"]
        self.assertEqual([item["version_number"] for item in detail["versions"]], [2, 1])
        content = self.client.get(
            f"/api/v1/sources/{first_data['source_id']}/versions/{first_data['version_id']}/content"
        ).json()["data"]
        self.assertEqual(content["version"]["parsed_content"], "第一版内容")

        download = self.client.get(
            f"/api/v1/sources/{first_data['source_id']}/versions/{first_data['version_id']}/download"
        )
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download.content, "第一版内容".encode())

    def test_reimport_repairs_missing_or_corrupted_original_object(self):
        from app.services.source_storage import object_path, persist_source

        original = b"verified source object bytes"
        stored = persist_source(
            source_type="TXT", source_name="repair.txt", title="修复原件",
            content="可读取正文", raw=original, original_filename="repair.txt", mime_type="text/plain",
        )
        path = object_path(stored["version"]["object_key"])
        self.assertIsNotNone(path)

        for replacement in (None, b"corrupted object bytes"):
            if replacement is None:
                path.unlink()
            else:
                path.write_bytes(replacement)
            repeated = persist_source(
                source_type="TXT", source_name="repair.txt", title="修复原件",
                content="可读取正文", raw=original, original_filename="repair.txt", mime_type="text/plain",
            )
            self.assertTrue(repeated["deduplicated"])
            self.assertEqual(repeated["version"]["id"], stored["version"]["id"])
            self.assertEqual(path.read_bytes(), original)
            download = self.client.get(
                f"/api/v1/sources/{stored['source']['id']}/versions/{stored['version']['id']}/download"
            )
            self.assertEqual(download.status_code, 200)
            self.assertEqual(download.content, original)

    def test_missing_original_is_reported_while_parsed_content_remains_readable(self):
        from app.services.source_storage import object_path, persist_source

        original = b"the retained original bytes"
        stored = persist_source(
            source_type="TXT", source_name="missing-original.txt", title="原件缺失回归",
            content="原件缺失时仍可读的正文", raw=original,
            original_filename="missing-original.txt", mime_type="text/plain",
        )
        source_id = stored["source"]["id"]
        version_id = stored["version"]["id"]
        path = object_path(stored["version"]["object_key"])
        self.assertIsNotNone(path)
        path.unlink()

        listed = self.client.get("/api/v1/sources").json()["data"]
        summary = next(item for item in listed if item["id"] == source_id)
        self.assertEqual(summary["retention"], "原件缺失")
        self.assertIs(summary["original_file_present"], False)

        detail = self.client.get(f"/api/v1/sources/{source_id}").json()["data"]
        version = next(item for item in detail["versions"] if item["id"] == version_id)
        self.assertIs(version["original_file_present"], False)
        content = self.client.get(f"/api/v1/sources/{source_id}/versions/{version_id}/content").json()["data"]
        self.assertEqual(content["version"]["parsed_content"], "原件缺失时仍可读的正文")
        self.assertIs(content["version"]["original_file_present"], False)

        missing_download = self.client.get(f"/api/v1/sources/{source_id}/versions/{version_id}/download")
        self.assertEqual(missing_download.status_code, 404)
        self.assertIn("重新导入同一资料名", missing_download.json()["error"])
        self.assertIn("联合备份恢复", missing_download.json()["error"])

        repaired = persist_source(
            source_type="TXT", source_name="missing-original.txt", title="原件缺失回归",
            content="原件缺失时仍可读的正文", raw=original,
            original_filename="missing-original.txt", mime_type="text/plain",
        )
        self.assertTrue(repaired["deduplicated"])
        self.assertEqual(repaired["version"]["id"], version_id)
        repaired_summary = next(item for item in self.client.get("/api/v1/sources").json()["data"] if item["id"] == source_id)
        self.assertEqual(repaired_summary["retention"], "原件+正文")
        restored_download = self.client.get(f"/api/v1/sources/{source_id}/versions/{version_id}/download")
        self.assertEqual(restored_download.status_code, 200)
        self.assertEqual(restored_download.content, original)

    def test_download_rejects_original_bytes_that_do_not_match_version_hash(self):
        from app.services.source_storage import object_path, persist_source

        original = b"verified original payload"
        stored = persist_source(
            source_type="TXT", source_name="corrupt-original.txt", title="原件散列回归",
            content="保留解析正文", raw=original,
            original_filename="corrupt-original.txt", mime_type="text/plain",
        )
        path = object_path(stored["version"]["object_key"])
        self.assertIsNotNone(path)
        path.write_bytes(b"X" + original[1:])
        response = self.client.get(
            f"/api/v1/sources/{stored['source']['id']}/versions/{stored['version']['id']}/download"
        )
        self.assertEqual(response.status_code, 409)
        self.assertIn("散列不一致", response.json()["error"])

        repaired = persist_source(
            source_type="TXT", source_name="corrupt-original.txt", title="原件散列回归",
            content="保留解析正文", raw=original,
            original_filename="corrupt-original.txt", mime_type="text/plain",
        )
        self.assertTrue(repaired["deduplicated"])
        restored = self.client.get(
            f"/api/v1/sources/{stored['source']['id']}/versions/{stored['version']['id']}/download"
        )
        self.assertEqual(restored.status_code, 200)
        self.assertEqual(restored.content, original)

    def test_startup_reconciles_a_committed_original_from_verified_staging_bytes(self):
        import hashlib

        from app.services.source_storage import object_path, persist_source

        original = b"staged bytes survive a process interruption"
        stored = persist_source(
            source_type="TXT", source_name="startup-recovery.txt", title="启动恢复回归",
            content="可读取的已保存正文", raw=original,
            original_filename="startup-recovery.txt", mime_type="text/plain",
        )
        key = stored["version"]["object_key"]
        final_path = object_path(key)
        self.assertIsNotNone(final_path)
        final_path.unlink()
        digest = hashlib.sha256(original).hexdigest()
        staged_path = final_path.with_name(f".pending-{digest}-test.tmp")
        staged_path.write_bytes(original)

        with TestClient(app) as startup_client:
            response = startup_client.get(
                f"/api/v1/sources/{stored['source']['id']}/versions/{stored['version']['id']}/download"
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, original)
        self.assertFalse(staged_path.exists())
        self.assertEqual(final_path.read_bytes(), original)

    def test_startup_scan_reports_a_missing_object_directory_without_creating_it(self):
        import shutil

        from app.services.source_storage import object_path, persist_source, reconcile_source_objects

        stored = persist_source(
            source_type="TXT", source_name="missing-store.txt", title="对象目录缺失回归",
            content="数据库仍引用原件", raw=b"missing-store original",
            original_filename="missing-store.txt", mime_type="text/plain",
        )
        object_dir = object_path(stored["version"]["object_key"]).parent
        shutil.rmtree(object_dir)
        report = reconcile_source_objects()
        self.assertEqual(report["missing"], [stored["version"]["object_key"]])
        self.assertFalse(object_dir.exists())

    def test_uncertain_database_commit_preserves_staging_bytes_for_startup_recovery(self):
        import hashlib

        from app.services.source_storage import persist_source

        original = b"database may commit before returning an error"
        create_version = repository.create_version

        def commit_then_report_failure(**fields):
            create_version(**fields)
            raise RuntimeError("simulated response failure after database commit")

        with patch("app.services.source_storage.repository.create_version", side_effect=commit_then_report_failure):
            with self.assertRaisesRegex(RuntimeError, "after database commit"):
                persist_source(
                    source_type="TXT", source_name="uncertain-commit.txt", title="提交结果不确定回归",
                    content="数据库中存在已登记版本", raw=original,
                    original_filename="uncertain-commit.txt", mime_type="text/plain",
                )

        source = repository.list_sources("uncertain-commit.txt")[0]
        detail = repository.get_source(source["id"])
        version = detail["versions"][0]
        object_dir = Path(self.db_path).parent / "source_objects"
        digest = hashlib.sha256(original).hexdigest()
        staged_path = next(object_dir.glob(f".pending-{digest}-*.tmp"))
        self.assertTrue(staged_path.is_file())
        self.assertFalse((object_dir / version["object_key"]).exists())

        with TestClient(app) as startup_client:
            download = startup_client.get(
                f"/api/v1/sources/{source['id']}/versions/{version['id']}/download"
            )
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download.content, original)
        self.assertFalse(staged_path.exists())

    def test_parse_failure_keeps_original_and_exposes_failed_version(self):
        from unittest.mock import Mock

        cases = [
            ("broken.txt", b"original parser exception", RuntimeError("格式无法解析")),
            ("reported-error.txt", b"original reported error", {"title": "reported-error.txt", "content": "", "error": "正文为空"}),
        ]
        for filename, original, parser_result in cases:
            parser = Mock(side_effect=parser_result) if isinstance(parser_result, Exception) else Mock(return_value=parser_result)
            with self.subTest(filename=filename), patch("app.tools.doc_parser.parse_document", new=parser):
                response = self.client.post("/api/v1/graphs/parse", files={"file": (filename, original, "text/plain")})
            self.assertEqual(response.status_code, 200)
            data = response.json()["data"]
            self.assertEqual(data["parse_status"], "failed")
            self.assertTrue(data["parse_error"])
            self.assertTrue(data["source_id"])
            self.assertTrue(data["version_id"])
            detail = self.client.get(f"/api/v1/sources/{data['source_id']}").json()["data"]
            version = next(item for item in detail["versions"] if item["id"] == data["version_id"])
            self.assertEqual(version["parse_status"], "failed")
            content = self.client.get(
                f"/api/v1/sources/{data['source_id']}/versions/{data['version_id']}/content"
            ).json()["data"]["version"]["parsed_content"]
            self.assertEqual(content, "")
            download = self.client.get(f"/api/v1/sources/{data['source_id']}/versions/{data['version_id']}/download")
            self.assertEqual(download.status_code, 200)
            self.assertEqual(download.content, original)
            listed = self.client.get("/api/v1/sources").json()["data"]
            source = next(item for item in listed if item["id"] == data["source_id"])
            self.assertEqual(source["parse_status"], "failed")

        original = b"previously parsed original"
        with patch("app.tools.doc_parser.parse_document", return_value={"title": "repeat.txt", "content": "可用正文"}):
            first = self.client.post("/api/v1/graphs/parse", files={"file": ("repeat.txt", original, "text/plain")}).json()["data"]
        with patch("app.tools.doc_parser.parse_document", side_effect=RuntimeError("transient parser error")):
            repeated = self.client.post("/api/v1/graphs/parse", files={"file": ("repeat.txt", original, "text/plain")}).json()["data"]
        self.assertTrue(repeated["deduplicated"])
        self.assertEqual(repeated["parse_status"], "ready")
        self.assertEqual(repeated["content"], "可用正文")
        self.assertEqual(repeated["version_id"], first["version_id"])

    def test_legacy_graph_migration_is_previewable_and_idempotent(self):
        graph_id = repository.create_graph(
            title="历史提取图",
            graph_type="markdown",
            raw_content="这是历史图谱中保留的提取正文。",
            source_type="text",
            source_name="旧入口",
        )
        preview = self.client.post(
            "/api/v1/sources/migrate-legacy",
            json={"dry_run": True, "limit": 10},
        )
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.json()["data"]["candidates"], 1)
        self.assertEqual(preview.json()["data"]["migrated"], 0)
        self.assertIsNone(repository.get_graph(graph_id)["source_id"])

        migrated = self.client.post(
            "/api/v1/sources/migrate-legacy",
            json={"limit": 10, "dry_run": False},
        )
        self.assertEqual(migrated.status_code, 200)
        self.assertEqual(migrated.json()["data"]["migrated"], 1)
        graph = repository.get_graph(graph_id)
        self.assertIsNotNone(graph["source_id"])
        self.assertIsNotNone(graph["source_version_id"])
        version = repository.get_version(graph["source_version_id"])
        self.assertEqual(version["parse_status"], "legacy_extracted_only")
        self.assertEqual(version["object_key"], "")
        self.assertIn("未发现可恢复", version["parse_error"])
        download = self.client.get(
            f"/api/v1/sources/{graph['source_id']}/versions/{version['id']}/download"
        )
        self.assertEqual(download.status_code, 404)

        repeat = self.client.post(
            "/api/v1/sources/migrate-legacy",
            json={"limit": 10, "dry_run": False},
        )
        self.assertEqual(repeat.status_code, 200)
        self.assertEqual(repeat.json()["data"]["migrated"], 0)
        self.assertEqual(repeat.json()["data"]["already_migrated"], 1)

    def test_migration_rolls_back_and_preserves_content(self):
        from app.services.legacy_migration import migrate_legacy_graphs
        content = "  原文\r\n末尾  \n"
        graph_id = repository.create_graph(title="回滚", raw_content=content)
        repository.save_content_chunks(graph_id, [{"text": content, "char_start": 0, "char_end": len(content)}])
        before = repository.get_graph(graph_id)
        conn = get_connection()
        try:
            conn.execute("CREATE TRIGGER fail_audit BEFORE INSERT ON legacy_source_migrations BEGIN SELECT RAISE(ABORT, 'audit failed'); END")
            conn.commit()
            failed = migrate_legacy_graphs(dry_run=False)
            self.assertEqual(failed["migrated"], 0)
            self.assertEqual(len(failed["errors"]), 1)
            self.assertIsNone(repository.get_graph(graph_id)["source_id"])
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_documents").fetchone()[0], 0)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_versions").fetchone()[0], 0)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_version_chunks").fetchone()[0], 0)
            conn.execute("DROP TRIGGER fail_audit")
            conn.commit()
            self.assertEqual(migrate_legacy_graphs(dry_run=False)["migrated"], 1)
            graph = repository.get_graph(graph_id)
            self.assertEqual(graph["updated_at"], before["updated_at"])
            self.assertEqual(repository.get_version(graph["source_version_id"])["parsed_content"], content)
        finally:
            conn.close()

    def test_migration_chunk_snapshots_preserve_identity_and_validate_offsets(self):
        from app.services.legacy_migration import migrate_legacy_graphs
        graph_id = repository.create_graph(title="分块", raw_content="甲乙丙丁")
        repository.save_content_chunks(graph_id, [
            {"text": "甲乙", "char_start": 0, "char_end": 2},
            {"text": "丙丁", "char_start": 0, "char_end": 2},
        ])
        old_chunks = repository.list_content_chunks(graph_id)
        self.assertEqual(migrate_legacy_graphs(dry_run=False)["migrated"], 1)
        graph = repository.get_graph(graph_id)
        url = f"/api/v1/sources/{graph['source_id']}/versions/{graph['source_version_id']}/chunks"
        first = self.client.get(url, params={"limit": 1}).json()["data"]
        self.assertIsNotNone(first["next_cursor"])
        second = self.client.get(url, params={"limit": 1, "after_id": first["next_cursor"]}).json()["data"]
        self.assertIsNone(second["next_cursor"])
        snapshots = {item["legacy_chunk_id"]: item for item in first["items"] + second["items"]}
        self.assertEqual(set(snapshots), {item["id"] for item in old_chunks})
        self.assertEqual(snapshots[old_chunks[0]["id"]]["locator_status"], "exact")
        self.assertEqual(snapshots[old_chunks[1]["id"]]["locator_status"], "unverified")
        self.assertIsNone(snapshots[old_chunks[1]["id"]]["char_start"])
        self.assertEqual(repository.list_content_chunks(graph_id), old_chunks)
        self.assertEqual(migrate_legacy_graphs(dry_run=False)["already_migrated"], 1)
        repository.save_content_chunks(graph_id, [])
        self.assertEqual(len(self.client.get(url).json()["data"]["items"]), 2)
        self.assertEqual(self.client.get(url.replace(graph["source_id"], "wrong-source")).status_code, 404)
        self.assertEqual(self.client.get(url, params={"limit": -1}).status_code, 422)

    def test_ask_citation_resolves_immutable_chunk_and_rejects_mismatches(self):
        from app.services.knowledge import build_knowledge_context
        from app.services.legacy_migration import migrate_legacy_graphs
        graph_id = repository.create_graph(title="引用证据", raw_content="引用证据甲乙")
        repository.save_content_chunks(graph_id, [{"text": "引用证据甲乙", "char_start": 0, "char_end": 6}])
        migrate_legacy_graphs(dry_run=False)
        graph = repository.get_graph(graph_id)
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            hits = repository.search_content_chunks("引用证据")
        with patch.object(repository, "search_graphs", return_value=[]), \
             patch.object(repository, "search_nodes", return_value=[]), \
             patch.object(repository, "search_memories", return_value=[]), \
             patch.object(repository, "search_content_chunks", return_value=hits):
            context, sources = build_knowledge_context("引用证据")
        self.assertIn("引用证据甲乙", context)
        citation = sources[0]
        self.assertEqual(citation["source_id"], graph["source_id"])
        self.assertEqual(citation["source_version_id"], graph["source_version_id"])
        self.assertEqual(citation["version_number"], 1)
        self.assertEqual(citation["locator"]["kind"], "source_version_chunk")
        chunk_id = citation["locator"]["chunk_id"]
        url = f"/api/v1/sources/{graph['source_id']}/versions/{graph['source_version_id']}/chunks/{chunk_id}"
        self.assertEqual(self.client.get(url).json()["data"]["text"], "引用证据甲乙")
        self.assertEqual(self.client.get(url.replace(graph["source_id"], "other")).status_code, 404)
        self.assertEqual(self.client.get(url.replace(graph["source_version_id"], "other")).status_code, 404)
        self.assertEqual(self.client.get(url.replace(chunk_id, "other")).status_code, 404)
        conn = get_connection()
        try:
            conn.execute("UPDATE content_chunks SET text = ? WHERE id = ?", ("引用证据已修改", chunk_id))
            conn.commit()
        finally:
            conn.close()
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            changed = repository.search_content_chunks("引用证据")[0]
        self.assertIsNone(changed["source_version_id"])
        self.assertIsNone(changed["source_id"])
        repository.save_content_chunks(graph_id, [])
        snapshot = self.client.get(url).json()["data"]
        self.assertEqual(snapshot["text"], "引用证据甲乙")
        self.assertEqual(snapshot["locator_status"], "exact")

    def test_uploaded_source_generation_and_rechunk_keep_old_citation(self):
        from app.services.graph_generation import save_generated_graph
        uploaded = self.client.post("/api/v1/graphs/parse", files={
            "file": ("citation.txt", "引用正文甲乙".encode(), "text/plain"),
        }).json()["data"]
        saved = save_generated_graph(
            content="引用正文甲乙", input_type="text", source_name="上传资料",
            source_id=uploaded["source_id"], source_version_id=uploaded["version_id"],
            graph_mermaid="", graph_markdown="# 引用正文", node_payloads="[]",
            long_text_tier="S", long_text_chunks=[{
                "text": "引用正文甲乙", "char_start": 0, "char_end": 6,
            }], chapter_payloads=[],
        )
        self.assertNotIn("error", saved)
        graph_id = saved["current_graph_id"]
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            first = repository.search_content_chunks("引用正文")[0]
        self.assertEqual(first["source_version_id"], uploaded["version_id"])
        url = f"/api/v1/sources/{uploaded['source_id']}/versions/{uploaded['version_id']}/chunks"
        old_snapshot = self.client.get(f"{url}/{first['id']}").json()["data"]
        self.assertEqual(old_snapshot["locator_status"], "exact")
        repository.save_content_chunks(graph_id, [
            {"text": "引用正文", "char_start": 0, "char_end": 4},
            {"text": "甲乙", "char_start": 4, "char_end": 6},
        ])
        self.assertEqual(self.client.get(f"{url}/{first['id']}").json()["data"], old_snapshot)
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            hits = repository.search_content_chunks("引用正文")
        self.assertEqual(len(hits), 1)
        self.assertEqual(hits[0]["text"], "引用正文")
        self.assertEqual(hits[0]["source_version_id"], uploaded["version_id"])
        self.assertNotIn(first["id"], {hit["id"] for hit in hits})
        current_chunks = repository.list_content_chunks(graph_id)
        self.assertEqual(len(current_chunks), 2)
        self.assertEqual({item["text"] for item in current_chunks}, {"引用正文", "甲乙"})
        listed = self.client.get(url).json()["data"]["items"]
        legacy_snapshots = [item for item in listed if not item["generation_id"]]
        active_index_chunks = [item for item in listed if item["generation_id"]]
        self.assertEqual(len(legacy_snapshots), 3)
        self.assertEqual(len(active_index_chunks), 1)
        self.assertEqual(len(listed), 4)
        self.assertIn(first["id"], {item["id"] for item in legacy_snapshots})
        self.assertEqual(active_index_chunks[0]["source_version_id"], uploaded["version_id"])
        self.assertNotIn(active_index_chunks[0]["id"], {item["id"] for item in legacy_snapshots})

        paged_items = []
        after_id = ""
        while True:
            page = self.client.get(url, params={"limit": 2, "after_id": after_id}).json()["data"]
            paged_items.extend(page["items"])
            after_id = page["next_cursor"] or ""
            if not after_id:
                break
        self.assertEqual([item["id"] for item in paged_items], [item["id"] for item in listed])
        self.assertEqual(len({item["id"] for item in paged_items}), 4)
        self.assertEqual(self.client.get(f"{url}/{first['id']}").json()["data"], old_snapshot)
        newer = self.client.post("/api/v1/graphs/parse", files={
            "file": ("citation.txt", "第二版引用正文".encode(), "text/plain"),
        }).json()["data"]
        self.assertEqual(newer["version"], 2)
        repository.update_graph(graph_id, raw_content="第二版引用正文", source_version_id=newer["version_id"])
        repository.save_content_chunks(graph_id, [{"text": "第二版引用正文", "char_start": 0, "char_end": 7}])
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            current = repository.search_content_chunks("引用正文")[0]
        self.assertEqual(current["source_version_id"], newer["version_id"])
        self.assertEqual(current["version_number"], 2)
        self.assertEqual(self.client.get(f"{url}/{first['id']}").json()["data"], old_snapshot)

    def test_snapshot_failure_rolls_back_rechunk_and_mismatch_is_not_bound(self):
        from app.services.source_storage import persist_source
        stored = persist_source(source_type="text", source_name="事务", title="事务", content="原文")
        graph_id = repository.create_graph(title="事务", raw_content="原文",
            source_id=stored["source"]["id"], source_version_id=stored["version"]["id"])
        repository.save_content_chunks(graph_id, [{"text": "原文", "char_start": 0, "char_end": 2}])
        before = repository.list_content_chunks(graph_id)
        conn = get_connection()
        try:
            conn.execute("CREATE TRIGGER fail_snapshot BEFORE INSERT ON source_version_chunks BEGIN SELECT RAISE(ABORT, 'snapshot failed'); END")
            conn.commit()
            with self.assertRaisesRegex(Exception, "snapshot failed"):
                repository.save_content_chunks(graph_id, [{"text": "原"}])
            self.assertEqual(repository.list_content_chunks(graph_id), before)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_version_chunks").fetchone()[0], 1)
            conn.execute("DROP TRIGGER fail_snapshot")
            conn.commit()
        finally:
            conn.close()
        repository.update_graph(graph_id, raw_content="改写内容")
        repository.save_content_chunks(graph_id, [{"text": "改写内容"}])
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            hit = repository.search_content_chunks("改写")[0]
        self.assertIsNone(hit["source_version_id"])

    def test_generation_reports_chunk_snapshot_failure(self):
        from app.services.graph_generation import save_generated_graph
        with patch("app.services.graph_generation.save_content_chunks", side_effect=RuntimeError("snapshot failure")):
            saved = save_generated_graph(
                content="原文", input_type="text", source_name="失败用例",
                graph_mermaid="", graph_markdown="# 原文", node_payloads="[]",
                long_text_tier="S", long_text_chunks=[{"text": "原文"}], chapter_payloads=[],
            )
        self.assertIn("引用快照保存失败", saved["error"])
        self.assertIsNotNone(repository.get_graph(saved["current_graph_id"]))
        self.assertEqual(repository.list_content_chunks(saved["current_graph_id"]), [])

    def test_vault_import_preserves_original_and_versions_citations(self):
        from app.tools.doc_parser import parse_document
        vault = Path(self.temp_dir.name) / "vault"
        vault.mkdir()
        note = vault / "note.md"
        original = "# 引用笔记\r\n\r\n第一版内容。\r\n".encode()
        note.write_bytes(original)
        def parse_snapshot(snapshot_path):
            note.write_text("导入期间发生编辑", encoding="utf-8")
            return parse_document(snapshot_path)

        with patch("app.tools.vault_importer.parse_document", side_effect=parse_snapshot) as parser:
            response = self.client.post("/api/v1/sources/import-vault", json={"path": str(vault)})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["data"]["imported"], 1)
        self.assertNotEqual(parser.call_args.args[0], str(note))
        sources = self.client.get("/api/v1/sources").json()["data"]
        self.assertEqual(len(sources), 1)
        self.assertEqual(sources[0]["retention"], "原件+正文")
        self.assertEqual(sources[0]["graph_count"], 1)
        self.assertGreater(sources[0]["size"], 0)
        source_id = sources[0]["id"]
        first_version = sources[0]["latest_version_id"]
        base = f"/api/v1/sources/{source_id}/versions/{first_version}"
        self.assertEqual(self.client.get(f"{base}/download").content, original)
        snapshots = self.client.get(f"{base}/chunks").json()["data"]["items"]
        self.assertTrue(snapshots)
        chunk = snapshots[0]
        graph = repository.get_graph(chunk["graph_id"])
        self.assertIn("第一版内容", graph["raw_content"])
        self.assertEqual(graph["source_id"], source_id)
        self.assertEqual(graph["source_version_id"], first_version)
        note.write_text("# 引用笔记\n\n第二版内容。", encoding="utf-8")
        second = self.client.post("/api/v1/sources/import-vault", json={"path": str(vault)})
        self.assertEqual(second.json()["data"]["imported"], 1)
        detail = self.client.get(f"/api/v1/sources/{source_id}").json()["data"]
        self.assertEqual([v["version_number"] for v in detail["versions"]], [2, 1])
        self.assertEqual(self.client.get(f"{base}/chunks/{chunk['legacy_chunk_id']}").json()["data"], chunk)
        self.assertEqual(self.client.get(f"{base}/download").content, original)
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            hits = repository.search_content_chunks("第二版内容")
        self.assertEqual(hits[0]["source_version_id"], detail["versions"][0]["id"])

    def test_vault_reimport_of_same_source_version_does_not_duplicate_graph(self):
        vault = Path(self.temp_dir.name) / "vault-idempotent"
        vault.mkdir()
        (vault / "same.md").write_text("# 唯一笔记\n\n只导入一次。", encoding="utf-8")
        with patch("app.services.longtext.map_reduce", return_value={"node_payloads": [], "chunks": []}), \
             patch("app.services.concept_alignment.align_graph_nodes", return_value=None):
            first = self.client.post("/api/v1/sources/import-vault", json={"path": str(vault)}).json()["data"]
            repeated = self.client.post("/api/v1/sources/import-vault", json={"path": str(vault)}).json()["data"]
        self.assertEqual(first["imported"], 1)
        self.assertEqual(first["files_found"], 1)
        self.assertEqual(first["duplicate_skipped"], 0)
        self.assertEqual(repeated["imported"], 0)
        self.assertEqual(repeated["duplicate_skipped"], 1)
        self.assertEqual(repeated["files_found"], 1)
        self.assertEqual(len([item for item in repository.list_graphs(1000) if item["source_type"] == "vault"]), 1)
        sources = self.client.get("/api/v1/sources").json()["data"]
        self.assertEqual(len(sources), 1)
        self.assertEqual(sources[0]["version_count"], 1)

    def test_download_rejects_database_object_key_path_traversal(self):
        data = self.client.post("/api/v1/graphs/parse", files={
            "file": ("safe.txt", b"safe source", "text/plain"),
        }).json()["data"]
        conn = get_connection()
        try:
            conn.execute("UPDATE source_versions SET object_key = ? WHERE id = ?", ("..\\..\\private.txt", data["version_id"]))
            conn.commit()
        finally:
            conn.close()
        response = self.client.get(
            f"/api/v1/sources/{data['source_id']}/versions/{data['version_id']}/download"
        )
        self.assertEqual(response.status_code, 404)

    def test_chapter_citations_use_full_source_coordinates_and_survive_rechunk(self):
        from app.services.chunking import detect_chapters
        from app.services.longtext import create_book_subgraphs
        from app.services.source_storage import persist_source
        content = "  \r\n# 重复标题\r\n相同正文。\r\n\r\n# 重复标题\r\n相同正文。\r\n"
        chapters = detect_chapters(content)
        self.assertEqual(len(chapters), 2)
        self.assertEqual("".join(ch["text"] for ch in chapters), content)
        self.assertGreater(chapters[1]["char_start"], 0)
        stored = persist_source(source_type="text", source_name="书籍", title="书籍", content=content)
        version_id, source_id = stored["version"]["id"], stored["source"]["id"]
        mother = repository.create_graph(title="全书", raw_content=content,
            source_id=source_id, source_version_id=version_id)
        for chapter in chapters:
            self.assertEqual(content[chapter["char_start"]:chapter["char_end"]], chapter["text"])
            chapter["chunks"] = [{"text": chapter["text"], "char_start": 0, "char_end": len(chapter["text"])}]
        children = create_book_subgraphs(mother, chapters)
        graph_id = children[1]["graph_id"]
        local = repository.list_content_chunks(graph_id)[0]
        self.assertEqual(local["char_start"], 0)
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            hits = repository.search_content_chunks("相同正文")
        hit = next(h for h in hits if h["graph_id"] == graph_id)
        self.assertEqual(hit["source_version_id"], version_id)
        self.assertEqual(hit["snapshot_start"], chapters[1]["char_start"])
        self.assertEqual(content[hit["snapshot_start"]:hit["snapshot_end"]], local["text"])
        url = f"/api/v1/sources/{source_id}/versions/{version_id}/chunks/{local['id']}"
        before = self.client.get(url).json()["data"]
        repository.save_content_chunks(graph_id, [{"text": "# 重复标题", "char_start": 0, "char_end": 6}])
        self.assertEqual(self.client.get(url).json()["data"], before)
        repository.update_graph(graph_id, raw_content="章节已编辑")
        repository.save_content_chunks(graph_id, [{"text": "章节已编辑"}])
        with patch("app.memory.repos.chunk_repo.embed_text", return_value=[]):
            edited = repository.search_content_chunks("章节已编辑")[0]
        self.assertIsNone(edited["source_version_id"])

    def test_chapter_rejects_wrong_range_and_unbound_parent(self):
        from app.services.longtext import create_book_subgraphs
        from app.services.source_storage import persist_source
        stored = persist_source(source_type="text", source_name="范围", title="范围", content="前言正文")
        mother = repository.create_graph(title="范围", raw_content="前言正文",
            source_id=stored["source"]["id"], source_version_id=stored["version"]["id"])
        for start, end in [(0, 2), (-1, 2), (2, 99), (None, None)]:
            child = create_book_subgraphs(mother, [{"title": "章节", "text": "正文", "char_start": start,
                "char_end": end, "chunks": [{"text": "正文", "char_start": 0, "char_end": 2}]}])[0]
            self.assertIsNone(repository.get_graph(child["graph_id"])["source_version_id"])
        unbound = repository.create_graph(title="无来源", raw_content="正文")
        child = create_book_subgraphs(unbound, [{"title": "章节", "text": "正文", "char_start": 0, "char_end": 2}])[0]
        self.assertIsNone(repository.get_graph(child["graph_id"])["source_version_id"])

    def test_unbound_generation_registers_text_source_and_reuses_version(self):
        from app.services.graph_generation import save_generated_graph
        params = dict(content="  直接输入正文\r\n", input_type="text", source_name="",
            graph_mermaid="", graph_markdown="# 直接输入", node_payloads="[]",
            long_text_tier="S", long_text_chunks=[{"text": "直接输入正文", "char_start": 2, "char_end": 8}],
            chapter_payloads=[])
        first = save_generated_graph(**params)
        self.assertNotIn("error", first)
        graph = repository.get_graph(first["current_graph_id"])
        version = repository.get_version(graph["source_version_id"])
        self.assertEqual(version["parsed_content"], params["content"])
        self.assertEqual(version["object_key"], "")
        base = f"/api/v1/sources/{graph['source_id']}/versions/{version['id']}"
        self.assertEqual(self.client.get(f"{base}/download").status_code, 404)
        snapshots = self.client.get(f"{base}/chunks").json()["data"]["items"]
        self.assertEqual(snapshots[0]["locator_status"], "exact")
        again = save_generated_graph(**params)
        self.assertEqual(repository.get_graph(again["current_graph_id"])["source_version_id"], version["id"])
        self.assertEqual(len(self.client.get("/api/v1/sources").json()["data"]), 1)
        rejected = save_generated_graph(**{**params, "content": "不同正文"},
            source_id=graph["source_id"], source_version_id=version["id"])
        self.assertIn("正文与指定资料版本不一致", rejected["error"])
        self.assertEqual(rejected["current_graph_id"], "")
        self.assertEqual(len(repository.list_graphs()), 2)

    def test_generation_source_failure_does_not_create_graph(self):
        from app.services.graph_generation import save_generated_graph
        with patch("app.services.source_storage.persist_source", side_effect=RuntimeError("storage unavailable")):
            result = save_generated_graph(content="正文", input_type="text", source_name="",
                graph_mermaid="", graph_markdown="# 正文", node_payloads="[]",
                long_text_tier="S", long_text_chunks=[], chapter_payloads=[])
        self.assertIn("来源保存失败", result["error"])
        self.assertEqual(repository.list_graphs(), [])

    def test_generation_api_rejects_stale_source_before_running_model(self):
        from app.services.source_storage import persist_source
        stored = persist_source(source_type="text", source_name="预检", title="预检", content=" 正文\r\n")
        source_id, version_id = stored["source"]["id"], stored["version"]["id"]
        for endpoint in ("/api/v1/graphs/generate", "/api/v1/graphs/generate/async"):
            with self.subTest(endpoint=endpoint), patch("app.web.routers.graphs.get_graph_runner") as runner, \
                 patch("app.web.routers.graphs.start_job") as start_job:
                mismatch = self.client.post(endpoint, json={
                    "content": "正文", "source_id": source_id, "source_version_id": version_id,
                })
                self.assertEqual(mismatch.status_code, 409)
                self.assertIn("正文与指定资料版本不一致", mismatch.json()["error"])
                incomplete = self.client.post(endpoint, json={"content": " 正文\r\n", "source_id": source_id})
                self.assertEqual(incomplete.status_code, 400)
                runner.assert_not_called()
                start_job.assert_not_called()
        self.assertEqual(repository.list_graphs(), [])
        fake = Mock()
        saved_id = repository.create_graph(title="预检", source_id=source_id, source_version_id=version_id)
        fake.invoke.return_value = {"error": "", "current_graph_id": saved_id, "graph_markdown": "# 预检"}
        with patch("app.web.routers.graphs.get_graph_runner", return_value=fake), \
             patch("app.web.routers.graphs.generate_quiz"), patch("app.web.routers.graphs.auto_link"):
            accepted = self.client.post("/api/v1/graphs/generate", json={
                "content": " 正文\r\n", "source_version_id": version_id,
            })
        self.assertEqual(accepted.status_code, 200)
        initial = fake.invoke.call_args.args[0]
        self.assertEqual(initial["source_id"], source_id)
        self.assertEqual(initial["user_input"], " 正文\r\n")
        from app.graph.nodes import parse_content_node
        self.assertEqual(parse_content_node(initial)["parsed_content"], " 正文\r\n")

    def test_existing_migration_can_backfill_chunks(self):
        from app.services.legacy_migration import migrate_legacy_graphs
        graph_id = repository.create_graph(title="旧迁移", raw_content="正文")
        migrate_legacy_graphs(dry_run=False)
        repository.save_content_chunks(graph_id, [{"text": "正文", "char_start": 0, "char_end": 2}])
        migrate_legacy_graphs(dry_run=False)
        migrate_legacy_graphs(dry_run=False)
        conn = get_connection()
        try:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM source_version_chunks").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
        finally:
            conn.close()

    def test_preview_selection_rejects_changed_content(self):
        graph_id = repository.create_graph(title="预览", raw_content="初版")
        preview = self.client.post("/api/v1/sources/migrate-legacy", json={}).json()["data"]
        selected = {item["graph_id"]: item["content_hash"] for item in preview["items"]}
        other = repository.create_graph(title="后来新增", raw_content="不能自动迁移")
        repository.update_graph(graph_id, raw_content="改版")
        failed = self.client.post("/api/v1/sources/migrate-legacy", json={"dry_run": False, "expected_hashes": selected}).json()["data"]
        self.assertEqual(failed["error_count"], 1)
        self.assertEqual(failed["migrated"], 0)
        self.assertIsNone(repository.get_graph(other)["source_id"])
        self.assertIsNone(repository.get_graph(graph_id)["source_id"])
        repository.update_graph(graph_id, raw_content="初版")
        success = self.client.post("/api/v1/sources/migrate-legacy", json={"dry_run": False, "expected_hashes": selected}).json()["data"]
        self.assertEqual(success["migrated"], 1)
        self.assertIsNone(repository.get_graph(other)["source_id"])

    def test_migration_cursor_covers_multiple_batches(self):
        ids = {repository.create_graph(title=f"分批 {i}", raw_content=f"正文 {i}") for i in range(5)}
        cursor = ""
        seen = set()
        while True:
            response = self.client.post("/api/v1/sources/migrate-legacy", json={
                "limit": 2, "after_id": cursor, "dry_run": False,
            })
            self.assertEqual(response.status_code, 200)
            batch = response.json()["data"]
            self.assertLessEqual(batch["scanned"], 2)
            self.assertEqual(batch["error_count"], 0)
            seen.update(item["graph_id"] for item in batch["items"])
            if batch["next_cursor"] is None:
                break
            self.assertGreater(batch["next_cursor"], cursor)
            cursor = batch["next_cursor"]
        self.assertEqual(seen, ids)
        self.assertTrue(all(repository.get_graph(graph_id)["source_version_id"] for graph_id in ids))

    def test_missing_content_can_be_retried_and_default_is_preview(self):
        from app.services.legacy_migration import migrate_legacy_graphs
        graph_id = repository.create_graph(title="补回正文")
        self.assertEqual(migrate_legacy_graphs(dry_run=False)["missing_content"], 1)
        repository.update_graph(graph_id, raw_content="已补回")
        preview = self.client.post("/api/v1/sources/migrate-legacy", json={}).json()["data"]
        self.assertTrue(preview["dry_run"])
        self.assertEqual(preview["candidates"], 1)
        self.assertIsNone(repository.get_graph(graph_id)["source_id"])
        self.assertEqual(migrate_legacy_graphs(dry_run=False)["migrated"], 1)

    def test_import_staged_file_and_security_guards(self):
        inbox = Path(self.db_path).parent / "inbox"
        inbox.mkdir(parents=True, exist_ok=True)
        staged_file = inbox / "staged_abc123.md"
        staged_file.write_text("# 外链导入测试\n\n通过文件关联暂存进入 inbox 的正文。", encoding="utf-8")

        resp = self.client.post(
            "/api/v1/sources/import-staged",
            json={"staged_id": "staged_abc123.md", "original_name": "读书笔记.md"},
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()["data"]
        self.assertTrue(data["source_id"])
        self.assertEqual(data["parse_status"], "ready")
        self.assertEqual(data["source_name"], "读书笔记.md")
        # Staged inbox copy must be deleted after consumption
        self.assertFalse(staged_file.exists())

        # Re-importing consumed staged file returns 404
        missing = self.client.post(
            "/api/v1/sources/import-staged",
            json={"staged_id": "staged_abc123.md"},
        )
        self.assertEqual(missing.status_code, 404)

        # Path traversal and disallowed extensions must be rejected with 400
        for bad_id in ["../secrets/vault.key", "sub/a.md", "bad.exe", "..\\evil.md"]:
            bad = self.client.post("/api/v1/sources/import-staged", json={"staged_id": bad_id})
            self.assertEqual(bad.status_code, 400, f"expected 400 for {bad_id}")

    def test_vault_import_discovers_multi_format_documents_and_skips_hidden_dirs(self):
        vault = Path(self.temp_dir.name) / "multi-format-vault"
        (vault / "papers").mkdir(parents=True)
        (vault / ".git").mkdir(parents=True)
        (vault / "node_modules").mkdir(parents=True)

        (vault / "note.md").write_text("# Markdown 笔记\n\n核心概念整理。", encoding="utf-8")
        (vault / "readme.txt").write_text("纯文本资料\n\n用于测试多格式批量导入。", encoding="utf-8")
        (vault / "papers" / "article.html").write_text(
            "<html><head><title>网页论文</title></head><body><h1>摘要</h1><p>多格式目录扫描正文。</p></body></html>",
            encoding="utf-8",
        )
        (vault / "papers" / "script.py").write_text("def hello():\n    return 'world'\n", encoding="utf-8")
        # Hidden/noise dirs and unsupported binaries must be ignored cleanly.
        (vault / ".git" / "hidden.md").write_text("# Ignore me", encoding="utf-8")
        (vault / "node_modules" / "pkg.md").write_text("# Ignore pkg", encoding="utf-8")
        (vault / "photo.png").write_bytes(b"\x89PNG\r\n\x1a\n")

        with patch("app.services.longtext.map_reduce", return_value={"node_payloads": [], "chunks": []}), \
             patch("app.services.concept_alignment.align_graph_nodes", return_value=None):
            resp = self.client.post("/api/v1/sources/import-vault", json={"path": str(vault)})
        self.assertEqual(resp.status_code, 200)
        report = resp.json()["data"]
        self.assertEqual(report["files_found"], 4)
        self.assertEqual(report["imported"], 4)
        self.assertEqual(report["errors"], [])

        sources = self.client.get("/api/v1/sources").json()["data"]
        imported_names = {Path(item["source_name"]).name for item in sources}
        self.assertEqual(imported_names, {"note.md", "readme.txt", "article.html", "script.py"})

    def test_vault_import_index_only_mode_skips_graph_generation(self):
        vault = Path(self.temp_dir.name) / "index-only-vault"
        vault.mkdir()
        (vault / "a.txt").write_text("索引模式资料一\n\n纯入库不自动建白板。", encoding="utf-8")
        (vault / "b.md").write_text("# 索引模式资料二\n\n支持全文搜索与稍后按需生成。", encoding="utf-8")

        resp = self.client.post(
            "/api/v1/sources/import-vault",
            json={"path": str(vault), "generate_graphs": False},
        )
        self.assertEqual(resp.status_code, 200)
        report = resp.json()["data"]
        self.assertEqual(report["files_found"], 2)
        self.assertEqual(report["imported"], 2)
        self.assertEqual(report["duplicate_skipped"], 0)
        self.assertEqual(repository.list_graphs(100), [])

        # Re-importing the exact same files in index-only mode deduplicates cleanly.
        again = self.client.post(
            "/api/v1/sources/import-vault",
            json={"path": str(vault), "generate_graphs": False},
        ).json()["data"]
        self.assertEqual(again["imported"], 0)
        self.assertEqual(again["duplicate_skipped"], 2)
        self.assertEqual(repository.list_graphs(100), [])
