"""Performance, incremental-cache parity, permission, and concurrency tests for organization scan."""
from __future__ import annotations

import json
import sqlite3
import tempfile
import unittest
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from pathlib import Path
from threading import Barrier
from unittest.mock import patch

from app.config import config
from app.memory import database
from app.memory.repos import workspace_repo
from app.services import organization, organization_candidates as engine
from app.services.action_history import ActionConflict


def _strip_ids(items: list[dict]) -> list[dict]:
    return [{k: v for k, v in item.items() if k != "id"} for item in items]


def _drain_scan() -> tuple[dict, int, int]:
    batches = 0
    processed = 0
    while True:
        batches += 1
        res = organization.scan()
        processed += res["processed"]
        if not res["more"]:
            return res, batches, processed


class _SqlCounter:
    def __init__(self) -> None:
        self.connections = 0
        self.total = 0
        self.by_op: Counter[str] = Counter()

    def trace(self, sql: str) -> None:
        self.total += 1
        head = sql.lstrip().split(None, 1)
        op = head[0].upper() if head else "OTHER"
        if op in ("BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "RELEASE"):
            self.by_op["TXN"] += 1
        elif op in ("SELECT", "WITH"):
            self.by_op["SELECT"] += 1
        elif op in ("INSERT", "REPLACE"):
            self.by_op["INSERT"] += 1
        elif op in ("UPDATE", "DELETE", "PRAGMA"):
            self.by_op[op] += 1
        else:
            self.by_op[op] += 1

    @property
    def data_sql(self) -> int:
        return (
            self.by_op["SELECT"]
            + self.by_op["INSERT"]
            + self.by_op["UPDATE"]
            + self.by_op["DELETE"]
        )


@contextmanager
def _count_sql():
    meter = _SqlCounter()
    real_connect = sqlite3.connect

    def tracked_connect(*args, **kwargs):
        conn = real_connect(*args, **kwargs)
        meter.connections += 1
        conn.set_trace_callback(meter.trace)
        return conn

    with patch.object(database.sqlite3, "connect", side_effect=tracked_connect):
        yield meter


class OrganizationPerformanceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = self.enterContext(tempfile.TemporaryDirectory(prefix="kn-org-perf-"))
        self.db_path = Path(self.temp) / "isolated.db"
        self.enterContext(patch.object(config, "DATABASE_PATH", str(self.db_path)))
        database.reset_init_cache()
        engine.clear_caches()
        database.init_db()

    def tearDown(self) -> None:
        engine.clear_caches()
        database.reset_init_cache()

    def sql(self, query: str, params: tuple = ()) -> list[tuple]:
        with closing(database.get_connection()) as conn, conn:
            return [tuple(row) for row in conn.execute(query, params)]

    def _populate_vault(self, count: int = 120) -> dict[str, str]:
        """Create a deterministic synthetic vault exercising all 5 candidate kinds."""
        topics = ["数据库内核", "知识图谱", "编译原理", "分布式事务", "系统安全", "信息检索"]
        common_header = (
            "共享前言章节：本段内容用于验证高频片段候选桶上限截断及局部增量一致性，"
            "确保多篇资料包含相同页眉时不会错误扩大相似候选范围。"
        ) * 4

        with closing(database.get_connection()) as conn, conn:
            for idx, name in enumerate(topics):
                conn.execute(
                    "INSERT INTO spaces(id, name, created_at) VALUES (?,?,?)",
                    (f"sp-{idx:02d}", name, f"2026-01-{idx + 1:02d} 08:00:00"),
                )

            bodies: dict[int, str] = {}
            titles: dict[int, str] = {}
            for i in range(count):
                doc_id = f"doc-{i:04d}"
                ver_id = f"ver-{i:04d}"
                source_type = "url" if i % 6 == 0 else "text"
                source_name = f"https://www.zhihu.com/question/{i}" if source_type == "url" else None

                if i in (3, 4):
                    title = "同名歧义资料"
                elif i == 50:
                    title = titles[10]
                elif i % 9 == 1:
                    title = f"{topics[i % len(topics)]}专题学习 {i:04d}"
                elif i % 15 == 2:
                    title = f"{topics[0]}与{topics[1]}双匹配 {i:04d}"
                else:
                    title = f"普通研读资料 {i:04d}"

                if source_type == "url" and i % 12 == 0:
                    title = f"{title} - 知乎"

                if i == 40:
                    body = bodies[10]
                elif i == 50:
                    body = bodies[10] + " 轻微修订附注。"
                elif i == 60:
                    body = bodies[12] + " 异名相似扩展。"
                elif i < 38:
                    body = common_header + f"\n独立正文段落{i}：" + " ".join(
                        f"章节{i}-{k}探讨系统索引与增量一致性细节" for k in range(18)
                    )
                else:
                    body = f"正文#{i:04d}：" + " ".join(
                        f"主题{i}-{k}分析存储结构与查询计划演进" for k in range(20)
                    )

                bodies[i] = body
                titles[i] = title
                conn.execute(
                    """INSERT INTO source_documents(id, canonical_key, current_version_id, revision, title, source_type, source_name)
                       VALUES (?,?,?,1,?,?,?)""",
                    (doc_id, f"ck-{doc_id}", ver_id, title, source_type, source_name),
                )
                conn.execute(
                    """INSERT INTO source_versions(id, source_id, version_number, content_hash, parsed_content)
                       VALUES (?,?,1,?,?)""",
                    (ver_id, doc_id, f"ch-{i:04d}", body),
                )
                if i % 4 == 0:
                    conn.execute(
                        "INSERT INTO space_items(space_id, item_type, item_id) VALUES (?,'source',?)",
                        (f"sp-{i % len(topics):02d}", doc_id),
                    )

            # Historical version on doc-0007
            conn.execute(
                """INSERT INTO source_versions(id, source_id, version_number, content_hash, parsed_content)
                   VALUES ('ver-0007-old', 'doc-0007', 0, 'ch-old-7', '旧版本正文内容')"""
            )

            # Standalone notes
            for n in range(count // 2):
                nid = f"note-{n:04d}"
                if n % 6 == 0:
                    content = f"明确双链 [[source:doc-{n:04d}|材料]]"
                elif n % 6 == 1:
                    content = f"读过《{titles[(n + 7) % count]}》的摘记"
                elif n % 6 == 2:
                    content = "歧义书名《同名歧义资料》"
                elif n % 6 == 3:
                    content = f"示例：\n```\n[[source:doc-{n:04d}]]\n```\n`[[source:doc-{n:04d}]]`"
                else:
                    content = f"普通独立随记 {n:04d}"
                conn.execute(
                    "INSERT INTO standalone_notes(id, title, content) VALUES (?,?,?)",
                    (nid, f"随记 {n:04d}", content),
                )

            # Knowledge graphs, tags, concepts, aliases
            for g in range(20):
                gid = f"graph-{g:03d}"
                doc_id = f"doc-{g:04d}"
                ver_id = f"ver-{g:04d}"
                tags = json.dumps([topics[g % len(topics)]], ensure_ascii=False) if g % 2 == 0 else None
                conn.execute(
                    "INSERT INTO knowledge_graphs(id, title, source_id, source_version_id, tags) VALUES (?,?,?,?,?)",
                    (gid, f"脉络 {g}", doc_id, ver_id, tags),
                )
            for c in range(20):
                cid = f"c-{c:03d}"
                label = "重合概念" if c in (1, 11) else f"独立概念_{c:03d}"
                conn.execute("INSERT INTO concepts(id, canonical_label) VALUES (?,?)", (cid, label))
                conn.execute(
                    "INSERT INTO graph_nodes(id, graph_id, concept_id, label) VALUES (?,?,?,?)",
                    (f"gn-{c:03d}", f"graph-{c:03d}", cid, label),
                )
            conn.execute("INSERT INTO concept_aliases(id, concept_id, alias) VALUES ('al-1', 'c-005', '独立概念_002')")

        return {
            "overflow_ver": "ver-0005",
            "normal_ver": "ver-0080",
            "title_doc": "doc-0011",
            "note_id": "note-0005",
            "last_ver": f"ver-{count - 1:04d}",
        }

    def _assert_matches_stateless(self, scan_result: dict, label: str = "") -> None:
        with closing(database.get_connection()) as conn:
            stateless = list(engine.candidates(conn))
            non_pending = {
                row[0]
                for row in conn.execute("SELECT signature FROM organization_inbox WHERE state != 'pending'")
            }
        expected = [s.view for s in stateless if s.signature not in non_pending]
        actual = _strip_ids(scan_result["items"])
        self.assertEqual(actual, expected, f"Mismatch after {label}")

    def test_full_incremental_and_cold_parity_on_synthetic_vault(self) -> None:
        self._populate_vault(120)
        first, batches, processed = _drain_scan()
        self.assertGreater(batches, 1)
        self.assertEqual(processed, 180)
        self.assertFalse(first["more"])
        kinds = {item["kind"] for item in first["items"]}
        self.assertEqual(kinds, {"title", "space", "link", "duplicate", "concept"})
        self._assert_matches_stateless(first, "first_scan")

        # Repeat scan must preserve exact items & IDs, skip feature/dup rebuild, and stay read-only.
        with patch.object(engine, "_source_features", side_effect=AssertionError("re-extracted features")), \
                patch.object(engine._DuplicateIndex, "build", side_effect=AssertionError("rebuilt duplicates")), \
                _count_sql() as meter:
            repeat = organization.scan()
        self.assertEqual(repeat["processed"], 0)
        self.assertFalse(repeat["more"])
        self.assertEqual(repeat["items"], first["items"])
        self.assertEqual(meter.connections, 1)
        self.assertLessEqual(meter.data_sql, 2)
        self.assertLessEqual(meter.total, 6)

        # Cold restart (cleared in-memory cache) must produce identical items & IDs.
        engine.clear_caches()
        cold = organization.scan()
        self.assertEqual(cold["items"], first["items"])

    def test_single_item_mutations_match_stateless_candidates(self) -> None:
        refs = self._populate_vault(120)
        _drain_scan()

        # 1. Single body edit inside 32-bucket overflow group (incremental dup path).
        self.sql(
            "UPDATE source_versions SET parsed_content = parsed_content || ' 局部修订A' WHERE id = ?",
            (refs["overflow_ver"],),
        )
        res, _, proc = _drain_scan()
        self.assertEqual(proc, 1)
        self._assert_matches_stateless(res, "overflow_body_edit")

        # 2. Single body edit on unique doc.
        self.sql(
            "UPDATE source_versions SET parsed_content = parsed_content || ' 局部修订B' WHERE id = ?",
            (refs["normal_ver"],),
        )
        res, _, proc = _drain_scan()
        self.assertEqual(proc, 1)
        self._assert_matches_stateless(res, "normal_body_edit")

        # 3. Single body edit turning doc into an exact duplicate of another doc (fallback path).
        body_12 = self.sql("SELECT parsed_content FROM source_versions WHERE id = 'ver-0012'")[0][0]
        self.sql("UPDATE source_versions SET parsed_content = ? WHERE id = ?", (body_12, refs["normal_ver"]))
        res, _, proc = _drain_scan()
        self.assertEqual(proc, 1)
        self._assert_matches_stateless(res, "make_exact_duplicate")

        # 4. Single title + URL edit creating cleanable title suggestion.
        self.sql(
            """UPDATE source_documents
               SET title = '新增可清理标题 - example.org', source_type = 'url',
                   source_name = 'https://example.org/p', revision = revision + 1
               WHERE id = ?""",
            (refs["title_doc"],),
        )
        res, _, proc = _drain_scan()
        self.assertEqual(proc, 0)
        self._assert_matches_stateless(res, "title_edit")
        old_title_item = next(
            i for i in res["items"] if i["kind"] == "title" and i["source_id"] == refs["title_doc"]
        )

        # 5. Raw revision-only bump (does NOT fire galaxy data_revision trigger!).
        self.sql("UPDATE source_documents SET revision = revision + 1 WHERE id = ?", (refs["title_doc"],))
        res_rev = organization.scan()
        self._assert_matches_stateless(res_rev, "revision_only_bump")
        new_title_item = next(
            i for i in res_rev["items"] if i["kind"] == "title" and i["source_id"] == refs["title_doc"]
        )
        # Revision is part of snapshot guard -> pending ID MUST rotate!
        self.assertNotEqual(new_title_item["id"], old_title_item["id"])
        with self.assertRaises(ActionConflict):
            organization.apply([old_title_item["id"]], confirmed=True)

        # 6. Single note content edit (explicit link).
        self.sql(
            "UPDATE standalone_notes SET content = '引用 [[source:doc-0011|资料]]' WHERE id = ?",
            (refs["note_id"],),
        )
        res, _, proc = _drain_scan()
        self.assertEqual(proc, 1)
        self._assert_matches_stateless(res, "note_content_edit")

        # 7. Raw note title-only edit (does NOT fire organization_note_changed trigger!).
        self.sql("UPDATE standalone_notes SET title = '新随记显示名' WHERE id = ?", (refs["note_id"],))
        res = organization.scan()
        self._assert_matches_stateless(res, "note_title_only_edit")
        link_item = next(i for i in res["items"] if i["kind"] == "link" and i["other_id"] == refs["note_id"])
        self.assertEqual(link_item["subject"], "新随记显示名")

        # 8. Space creation, space rename, and space_items mutation.
        workspace_repo.create_space("普通研读资料", space_id="sp-new")
        self._assert_matches_stateless(organization.scan(), "space_created")
        self.sql("UPDATE spaces SET name = '改名后的专题' WHERE id = 'sp-new'")
        self._assert_matches_stateless(organization.scan(), "space_renamed")
        self.sql("INSERT INTO space_items(space_id, item_type, item_id) VALUES ('sp-00', 'source', 'doc-0001')")
        self._assert_matches_stateless(organization.scan(), "space_item_added")

        # 9. Graph tags, concept alias, and graph archiving.
        self.sql("UPDATE knowledge_graphs SET tags = ? WHERE id = 'graph-001'", (json.dumps(["编译原理"]),))
        self._assert_matches_stateless(organization.scan(), "graph_tags_changed")
        self.sql("INSERT INTO concept_aliases(id, concept_id, alias) VALUES ('al-2', 'c-007', '独立概念_003')")
        self._assert_matches_stateless(organization.scan(), "concept_alias_added")
        self.sql("UPDATE knowledge_graphs SET archived_at = '2026-03-01 00:00:00' WHERE id = 'graph-001'")
        self._assert_matches_stateless(organization.scan(), "graph_archived")

        # 10. Source version switch & source archival.
        self.sql("UPDATE source_documents SET current_version_id = 'ver-0007-old' WHERE id = 'doc-0007'")
        res, _, _ = _drain_scan()
        self._assert_matches_stateless(res, "version_switched")
        self.sql("UPDATE source_documents SET archived_at = '2026-03-01 00:00:00' WHERE id = 'doc-0007'")
        self._assert_matches_stateless(organization.scan(), "doc_archived")

    def test_external_connection_feature_reextract_and_max_rowid_reuse(self) -> None:
        refs = self._populate_vault(60)
        _drain_scan()

        # Simulate Window 2 modifying an interior version AND running update_features itself.
        body_10 = self.sql("SELECT parsed_content FROM source_versions WHERE id = 'ver-0010'")[0][0]
        self.sql("UPDATE source_versions SET parsed_content = ? WHERE id = ?", (body_10, refs["overflow_ver"]))
        with database.write_transaction() as conn:
            processed, more = engine.update_features(conn, limit=32)
        self.assertEqual((processed, more), (1, False))
        # Window 1 calls scan() with warm cache and zero local feature updates.
        res = organization.scan()
        self.assertEqual(res["processed"], 0)
        self._assert_matches_stateless(res, "external_reextract_interior")

        # Simulate Window 2 deleting & re-extracting the VERY LAST row (max rowid reuse).
        self.sql("DELETE FROM standalone_notes")
        _drain_scan()
        max_row = self.sql(
            "SELECT rowid, object_id FROM organization_features ORDER BY rowid DESC LIMIT 1"
        )[0]
        last_ver_id = max_row[1]
        self.sql(
            "UPDATE source_versions SET parsed_content = ? WHERE id = ?",
            (body_10, last_ver_id),
        )
        with database.write_transaction() as conn:
            processed, more = engine.update_features(conn, limit=32)
        self.assertEqual((processed, more), (1, False))
        res_last = organization.scan()
        self._assert_matches_stateless(res_last, "external_reextract_max_rowid_reuse")

    def test_permissions_dismiss_apply_undo_and_fingerprint_revocation(self) -> None:
        self._populate_vault(65)
        first, _, _ = _drain_scan()

        title_item = next(i for i in first["items"] if i["kind"] == "title" and i["actionable"])
        space_item = next(i for i in first["items"] if i["kind"] == "space" and i["actionable"])
        link_item = next(i for i in first["items"] if i["kind"] == "link" and i["actionable"])
        readonly_dup = next(i for i in first["items"] if i["kind"] == "duplicate" and not i["actionable"])
        readonly_concept = next(i for i in first["items"] if i["kind"] == "concept" and not i["actionable"])

        # Read-only proposals can never be executed.
        for ro in (readonly_dup, readonly_concept):
            with self.assertRaises(ActionConflict):
                organization.apply([ro["id"]], confirmed=True)

        # Dismiss suppresses identical suggestion under warm cache.
        organization.dismiss(title_item["id"])
        after_dismiss = organization.scan()
        self.assertTrue(all(i["id"] != title_item["id"] for i in after_dismiss["items"]))
        self._assert_matches_stateless(after_dismiss, "after_dismiss")
        with self.assertRaises(ActionConflict):
            organization.apply([title_item["id"]], confirmed=True)

        # Apply space + link atomically, verify history & suppression, then undo.
        batch = organization.apply([space_item["id"], link_item["id"]], confirmed=True)
        after_apply = organization.scan()
        self.assertEqual(len(after_apply["history"]), 1)
        self.assertEqual(after_apply["history"][0]["id"], batch["id"])
        self.assertIsNone(after_apply["history"][0]["undone_at"])
        self._assert_matches_stateless(after_apply, "after_apply")

        undone = organization.undo(batch["id"], confirmed=True)
        self.assertIsNotNone(undone["undone_at"])
        after_undo = organization.scan()
        self.assertIsNotNone(after_undo["history"][0]["undone_at"])
        # Undone facts stay suppressed by fingerprint.
        self.assertTrue(all(i["id"] not in {space_item["id"], link_item["id"]} for i in after_undo["items"]))
        self._assert_matches_stateless(after_undo, "after_undo")
        with self.assertRaises(ActionConflict):
            organization.undo(batch["id"], confirmed=True)

        # Cross-DB isolation: pending IDs from db1 must be rejected in db2.
        pending_id = next(i["id"] for i in after_undo["items"] if i["actionable"])
        other_db = Path(self.temp) / "other.db"
        with patch.object(config, "DATABASE_PATH", str(other_db)):
            database.init_db()
            with self.assertRaises(ActionConflict):
                organization.apply([pending_id], confirmed=True)

    def test_batch_cursor_wraparound_never_misses_earlier_invalidation(self) -> None:
        self._populate_vault(70)
        batch1 = organization.scan()
        self.assertEqual((batch1["processed"], batch1["more"], batch1["items"]), (32, True, []))

        # Invalidate the very first document AFTER batch 1 already moved cursor past row 32.
        self.sql("UPDATE source_versions SET parsed_content = '中途失效的首页文档正文' WHERE id = 'ver-0000'")

        final, extra_batches, extra_processed = _drain_scan()
        self.assertGreaterEqual(extra_batches, 2)
        # 70 docs + 35 notes + 1 re-extracted doc-0000 = 106 total processed.
        self.assertEqual(batch1["processed"] + extra_processed, 106)
        self.assertFalse(final["more"])
        self._assert_matches_stateless(final, "wraparound_invalidation")

    def test_concurrent_scans_and_writes_stay_consistent(self) -> None:
        self._populate_vault(80)
        _drain_scan()

        def reader(_):
            for _ in range(4):
                try:
                    res = organization.scan()
                    self.assertIn("items", res)
                except ActionConflict:
                    pass

        def writer():
            for step in range(4):
                self.sql(
                    "UPDATE source_documents SET title = ?, revision = revision + 1 WHERE id = 'doc-0011'",
                    (f"并发标题{step} - zhihu.com",),
                )
                self.sql(
                    "UPDATE standalone_notes SET content = ? WHERE id = 'note-0005'",
                    (f"并发随记{step} [[source:doc-0011]]",),
                )

        with ThreadPoolExecutor(max_workers=4) as pool:
            f_writer = pool.submit(writer)
            f_readers = [pool.submit(reader, idx) for idx in range(3)]
            f_writer.result()
            for fut in f_readers:
                fut.result()

        settled, _, _ = _drain_scan()
        self._assert_matches_stateless(settled, "after_concurrency")

    def test_concurrent_apply_undo_single_use_and_busy_snapshot_retry(self) -> None:
        self._populate_vault(30)
        first, _, _ = _drain_scan()
        ids = [
            next(i["id"] for i in first["items"] if i["kind"] == kind and i["actionable"])
            for kind in ("title", "space", "link")
        ]

        ready = Barrier(2)

        def try_apply(_):
            ready.wait(timeout=5)
            try:
                return organization.apply(ids, confirmed=True)
            except ActionConflict:
                return None

        with ThreadPoolExecutor(max_workers=2) as pool:
            apply_results = list(pool.map(try_apply, range(2)))
        winners = [r for r in apply_results if r is not None]
        self.assertEqual(len(winners), 1)
        batch_id = winners[0]["id"]

        ready_undo = Barrier(2)

        def try_undo(_):
            ready_undo.wait(timeout=5)
            try:
                return organization.undo(batch_id, confirmed=True)
            except ActionConflict:
                return None

        with ThreadPoolExecutor(max_workers=2) as pool:
            undo_results = list(pool.map(try_undo, range(2)))
        self.assertEqual(sum(r is not None for r in undo_results), 1)

        # Verify SQLITE_BUSY_SNAPSHOT retry succeeds on attempt 2 and raises ActionConflict on persistent busy.
        real_publish = organization._publish
        attempts = {"n": 0}

        def flaky_publish(conn, proposals, processed):
            attempts["n"] += 1
            if attempts["n"] == 1:
                err = sqlite3.OperationalError("snapshot busy")
                err.sqlite_errorcode = sqlite3.SQLITE_BUSY_SNAPSHOT
                raise err
            return real_publish(conn, proposals, processed)

        with patch.object(organization, "_publish", side_effect=flaky_publish):
            recovered = organization.scan()
        self.assertEqual(attempts["n"], 2)
        self._assert_matches_stateless(recovered, "busy_snapshot_retry")

        def always_busy(*_args, **_kwargs):
            err = sqlite3.OperationalError("snapshot busy")
            err.sqlite_errorcode = sqlite3.SQLITE_BUSY_SNAPSHOT
            raise err

        with patch.object(organization, "_publish", side_effect=always_busy):
            with self.assertRaises(ActionConflict):
                organization.scan()

    def test_sql_statement_reduction_and_schema_unchanged(self) -> None:
        self._populate_vault(160)
        schema_before = self.sql(
            "SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name"
        )

        with _count_sql() as m_first:
            first, batches, processed = _drain_scan()
        self.assertEqual(processed, 240)
        # Multi-row INSERT batching: far fewer INSERTs than individual objects + inbox items.
        self.assertLess(m_first.by_op["INSERT"], batches + 15)
        self.assertEqual(m_first.connections, batches)

        with _count_sql() as m_repeat:
            repeat = organization.scan()
        self.assertEqual(repeat["items"], first["items"])
        self.assertEqual(m_repeat.connections, 1)
        self.assertLessEqual(m_repeat.data_sql, 2)
        self.assertEqual(m_repeat.by_op["INSERT"], 0)
        self.assertEqual(m_repeat.by_op["UPDATE"], 0)
        self.assertEqual(m_repeat.by_op["DELETE"], 0)

        self.sql(
            """UPDATE source_documents
               SET title = '单条SQL预算测试 - example.org', source_type = 'url',
                   source_name = 'https://example.org/budget', revision = revision + 1
               WHERE id = 'doc-0015'"""
        )
        with _count_sql() as m_single:
            res_single = organization.scan()
        self.assertEqual(m_single.connections, 1)
        self.assertLessEqual(m_single.data_sql, 6)
        self._assert_matches_stateless(res_single, "sql_budget_single_title")

        schema_after = self.sql(
            "SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name"
        )
        self.assertEqual(schema_after, schema_before)


if __name__ == "__main__":
    unittest.main()
