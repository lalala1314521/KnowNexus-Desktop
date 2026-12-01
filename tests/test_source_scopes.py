"""Isolated tests for frozen all-latest scopes and SQL membership guards."""

import os
import tempfile
import unittest
from pathlib import Path


_BOOTSTRAP = tempfile.TemporaryDirectory(prefix="knownexus-source-scopes-import-")
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_PATH"] = str(Path(_BOOTSTRAP.name) / "bootstrap.db")
for _name in (
    "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY", "TAVILY_API_KEY",
    "OPEN_METEO_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY",
):
    os.environ[_name] = ""

from app.config import config  # noqa: E402
from app.memory import repository  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.repos.source_scope_repo import (  # noqa: E402
    ScopeError,
    create_all_latest_scope,
    get_source_scope,
    list_scope_members,
    preview_all_latest_scope,
    scope_sql,
    validate_source_version_ids,
)
from app.services.source_storage import persist_source  # noqa: E402


def tearDownModule():
    _BOOTSTRAP.cleanup()


class SourceScopeTests(unittest.TestCase):
    def setUp(self):
        self._temp = tempfile.TemporaryDirectory(prefix="knownexus-source-scopes-")
        self.addCleanup(self._temp.cleanup)
        previous_path = config.DATABASE_PATH
        self.addCleanup(setattr, config, "DATABASE_PATH", previous_path)
        config.DATABASE_PATH = str(Path(self._temp.name) / "scopes.db")
        init_db()

    @staticmethod
    def _persist(title: str, content: str, *, parse_status: str = "ready") -> dict:
        return persist_source(
            source_type="text",
            source_name=title,
            title=title,
            content=content,
            parse_status=parse_status,
        )

    def test_empty_scope_and_preview_are_explicit_and_reused(self):
        self.assertEqual(preview_all_latest_scope(), {
            "mode": "all_latest",
            "source_count": 0,
            "version_count": 0,
            "parse_ready_count": 0,
            "index_ready_count": 0,
        })
        created = create_all_latest_scope()
        reused = create_all_latest_scope()
        self.assertEqual(created["version_count"], 0)
        self.assertFalse(created["reused"])
        self.assertTrue(reused["reused"])
        self.assertEqual(created["id"], reused["id"])
        self.assertTrue(created["fingerprint"])

    def test_scope_freezes_membership_across_import_and_archive(self):
        old = self._persist("scope-old", "frozen old material", parse_status="ready")
        old_version = old["version"]["id"]
        frozen = create_all_latest_scope()
        repository.archive_source(old["source"]["id"])
        self._persist("scope-new", "new library material", parse_status="ready")

        restored = get_source_scope(frozen["id"])
        self.assertEqual(restored["version_count"], 1)
        self.assertEqual(restored["fingerprint"], frozen["fingerprint"])
        page = list_scope_members(frozen["id"])
        self.assertEqual(page["total"], 1)
        self.assertEqual(page["items"][0]["source_version_id"], old_version)
        conn = get_connection()
        try:
            predicate, params = scope_sql(
                conn,
                source_scope_id=frozen["id"],
                version_expr="v.id",
                source_expr="d.id",
                default_latest=True,
            )
            rows = conn.execute(
                """SELECT v.id FROM source_versions v
                   JOIN source_documents d ON d.id = v.source_id
                   WHERE """ + predicate,
                params,
            ).fetchall()
        finally:
            conn.close()
        self.assertEqual([row["id"] for row in rows], [old_version])

    def test_scope_sql_covers_more_than_200_members_and_deleted_member_fails_closed(self):
        first_version = None
        for index in range(301):
            stored = self._persist(f"scope-many-{index:03d}", f"synthetic source body {index}")
            first_version = first_version or stored["version"]["id"]
        frozen = create_all_latest_scope()
        self.assertEqual(frozen["version_count"], 301)
        pages = [list_scope_members(frozen["id"], offset)["items"] for offset in range(0, 301, 50)]
        self.assertEqual([len(page) for page in pages], [50, 50, 50, 50, 50, 50, 1])
        self.assertEqual(len({item["source_version_id"] for page in pages for item in page}), 301)

        conn = get_connection()
        try:
            predicate, params = scope_sql(
                conn,
                source_scope_id=frozen["id"],
                version_expr="v.id",
                source_expr="d.id",
                default_latest=True,
            )
            count = conn.execute(
                """SELECT COUNT(*) FROM source_versions v
                   JOIN source_documents d ON d.id = v.source_id
                   WHERE """ + predicate,
                params,
            ).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(count, 301)

        conn = get_connection()
        try:
            conn.execute("DELETE FROM source_versions WHERE id = ?", (first_version,))
            conn.commit()
        finally:
            conn.close()
        with self.assertRaises(ScopeError) as raised:
            get_source_scope(frozen["id"])
        self.assertEqual(raised.exception.code, "scope_membership_changed")
        with self.assertRaises(ScopeError):
            list_scope_members(frozen["id"])

    def test_explicit_id_validation_rejects_padding_duplicates_and_large_lists(self):
        stored = self._persist("scope-explicit", "explicit version material")
        version_id = stored["version"]["id"]
        validate_source_version_ids([version_id])
        for invalid in ([f" {version_id}"], [f"{version_id} "], [version_id, version_id]):
            with self.subTest(invalid=invalid), self.assertRaises(ScopeError):
                validate_source_version_ids(invalid)
        with self.assertRaises(ScopeError) as raised:
            validate_source_version_ids([f"v{i}" for i in range(201)])
        self.assertEqual(raised.exception.code, "scope_too_large")


if __name__ == "__main__":
    unittest.main()
