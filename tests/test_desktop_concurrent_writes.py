"""桌面端独立多窗口并发业务回归：真实 SQLite WAL 快速捕获、同笔记冲突、持久化与重开。

全部用例使用隔离临时 SQLite 数据库与合成数据，不依赖 TestClient/网络/外部模型，
严格按现有契约验证多线程并发写入、乐观锁冲突、FTS5 一致性与重开持久化。
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from app.config import config
from app.memory import repository
from app.memory.database import (
    get_connection,
    init_db,
    reset_init_cache,
    workspace_fts_available,
)
from app.services import search as search_service
from app.services import source_storage
from app.web.routers.common import ApiError
from app.web.routers.workspace import (
    workspace_create_note,
    workspace_create_space,
    workspace_delete_note,
    workspace_snapshot,
    workspace_update_note,
    workspace_upsert_board_overlay,
)
from app.web.schemas import (
    BoardOverlayUpsertRequest,
    SpaceCreateRequest,
    StandaloneNoteCreateRequest,
    StandaloneNoteUpdateRequest,
)

_REPO_ROOT = Path(__file__).resolve().parent.parent


class DesktopConcurrentWritesTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="kn-concurrent-")
        self.db_path = Path(self._tmp.name) / "workspace_concurrent.db"
        self._db_patch = patch.object(config, "DATABASE_PATH", str(self.db_path))
        self._db_patch.start()
        self._orig_data_dir = os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        reset_init_cache()
        init_db()

    def tearDown(self) -> None:
        reset_init_cache()
        self._db_patch.stop()
        if self._orig_data_dir is None:
            os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        else:
            os.environ["KNOWNEXUS_DATA_DIR"] = self._orig_data_dir
        self._tmp.cleanup()

    def _search_note_ids(self, query: str) -> tuple[list[str], bool]:
        found = search_service.search(query, types=("note",), limit=10)
        note_ids = [
            item["id"]
            for group in found["groups"]
            if group["type"] == "note"
            for item in group["items"]
        ]
        return note_ids, bool(found["degraded"])

    def _assert_sqlite_and_fts_healthy(self) -> None:
        with closing(get_connection()) as conn:
            self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(conn.execute("PRAGMA foreign_key_check").fetchall(), [])
            journal_mode = str(conn.execute("PRAGMA journal_mode").fetchone()[0]).lower()
            self.assertEqual(journal_mode, "wal")
            if workspace_fts_available(conn):
                dup_fts = conn.execute(
                    """SELECT entity_type, entity_id, COUNT(*)
                       FROM workspace_search_fts
                       GROUP BY entity_type, entity_id
                       HAVING COUNT(*) > 1"""
                ).fetchall()
                self.assertEqual(dup_fts, [], "workspace_search_fts must not accumulate duplicate rows")

    def _reopen_summary_in_subprocess(self) -> dict:
        """Open the same SQLite DB from a brand-new Python process to verify real reopen durability."""
        code = (
            "import json, sqlite3, sys; "
            "from app.config import config; "
            "from app.memory import repository; "
            "from app.memory.database import init_db, reset_init_cache; "
            "config.DATABASE_PATH = sys.argv[1]; "
            "reset_init_cache(); init_db(); "
            "snap = repository.get_workspace_snapshot(); "
            "conn = sqlite3.connect(sys.argv[1], timeout=15.0); "
            "integrity = conn.execute('PRAGMA integrity_check').fetchone()[0]; "
            "fk = conn.execute('PRAGMA foreign_key_check').fetchall(); "
            "conn.close(); "
            "print(json.dumps({"
            "'note_ids': sorted(n['id'] for n in snap['standalone_notes']), "
            "'notes': {n['id']: {'title': n['title'], 'content': n['content'], 'tags': n['tags'], 'pinned': n['pinned']} for n in snap['standalone_notes']}, "
            "'space_items': {s['id']: sorted((i['item_type'], i['item_id']) for i in s['items']) for s in snap['spaces']}, "
            "'boards': {gid: {'version': b['version'], 'payload': b['payload']} for gid, b in snap['board_overlays'].items()}, "
            "'layouts': sorted(snap['window_layouts'].keys()), "
            "'ask_sessions': sorted(a['thread_id'] for a in snap['ask_ui_sessions']), "
            "'integrity': integrity, 'fk_errors': len(fk)"
            "}, ensure_ascii=False))"
        )
        env = os.environ.copy()
        env["PYTHONPATH"] = str(_REPO_ROOT)
        env["PYTHONUTF8"] = "1"
        env["DATABASE_PATH"] = str(self.db_path)
        env.pop("KNOWNEXUS_DATA_DIR", None)
        proc = subprocess.run(
            [sys.executable, "-c", code, str(self.db_path)],
            cwd=str(_REPO_ROOT),
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=30,
            check=True,
        )
        return json.loads(proc.stdout.strip().splitlines()[-1])

    def test_quick_capture_concurrent_independent_notes_same_space_and_reopen(self) -> None:
        space = workspace_create_space(SpaceCreateRequest(name="快速捕获并发空间"))["data"]
        space_id = space["id"]
        writer_count = 12
        reader_count = 3
        barrier = threading.Barrier(writer_count + reader_count)

        def create_quick_note(idx: int) -> dict:
            barrier.wait(timeout=10)
            explicit_id = f"note-qc-{idx:02d}" if idx % 2 == 0 else None
            resp = workspace_create_note(
                StandaloneNoteCreateRequest(
                    id=explicit_id,
                    title=f"闪念捕获_{idx:02d}",
                    content=f"多窗口快速捕获独立正文 qctoken_{idx:02d}",
                    color=("amber", "emerald", "sky", "rose")[idx % 4],
                    tags=[f"批次{idx % 3}", "快速捕获"],
                    pinned=(idx % 4 == 0),
                    space_id=space_id,
                )
            )
            return resp["data"]

        def read_snapshots(_idx: int) -> list[int]:
            barrier.wait(timeout=10)
            counts: list[int] = []
            for _ in range(4):
                snap = workspace_snapshot()["data"]
                note_ids = {n["id"] for n in snap["standalone_notes"]}
                matched = next(s for s in snap["spaces"] if s["id"] == space_id)
                space_note_ids = {i["item_id"] for i in matched["items"] if i["item_type"] == "note"}
                # Snapshot must never expose a space_item pointing to an uncommitted note.
                self.assertTrue(space_note_ids.issubset(note_ids))
                counts.append(len(note_ids))
            return counts

        with ThreadPoolExecutor(max_workers=writer_count + reader_count) as pool:
            writer_futs = [pool.submit(create_quick_note, i) for i in range(writer_count)]
            reader_futs = [pool.submit(read_snapshots, i) for i in range(reader_count)]
            created = [f.result() for f in writer_futs]
            for rf in reader_futs:
                self.assertEqual(len(rf.result()), 4)

        created_ids = sorted(item["id"] for item in created)
        self.assertEqual(len(set(created_ids)), writer_count)

        # Verify FTS5 & unified search reflect all concurrently created notes.
        for idx in (0, 5, 11):
            hit_ids, degraded = self._search_note_ids(f"qctoken_{idx:02d}")
            self.assertFalse(degraded)
            self.assertEqual(len(hit_ids), 1)
            self.assertIn(hit_ids[0], created_ids)

        self._assert_sqlite_and_fts_healthy()

        # Reopen in-process after clearing init cache, plus cold reopen in a separate Python process.
        reset_init_cache()
        init_db()
        reopened = self._reopen_summary_in_subprocess()
        self.assertEqual(reopened["integrity"], "ok")
        self.assertEqual(reopened["fk_errors"], 0)
        self.assertEqual(reopened["note_ids"], created_ids)
        self.assertEqual(
            reopened["space_items"][space_id],
            sorted(["note", nid] for nid in created_ids),
        )

    def test_same_note_concurrent_disjoint_field_updates_preserve_both_and_fts(self) -> None:
        for trial in range(10):
            note = workspace_create_note(
                StandaloneNoteCreateRequest(
                    title=f"协同笔记_{trial}",
                    content=f"初始正文_{trial}",
                    color="amber",
                    tags=["初稿"],
                    pinned=False,
                )
            )["data"]
            nid = note["id"]
            barrier = threading.Barrier(2)

            def update_body() -> dict:
                barrier.wait(timeout=10)
                return workspace_update_note(
                    nid,
                    StandaloneNoteUpdateRequest(content=f"窗口A修订正文 disjoin_{trial:02d}"),
                )["data"]

            def update_meta() -> dict:
                barrier.wait(timeout=10)
                return workspace_update_note(
                    nid,
                    StandaloneNoteUpdateRequest(
                        color="emerald",
                        tags=["窗口B标签", "重要"],
                        pinned=True,
                    ),
                )["data"]

            with ThreadPoolExecutor(max_workers=2) as pool:
                fa = pool.submit(update_body)
                fb = pool.submit(update_meta)
                fa.result()
                fb.result()

            saved = next(n for n in repository.list_standalone_notes() if n["id"] == nid)
            self.assertEqual(saved["content"], f"窗口A修订正文 disjoin_{trial:02d}")
            self.assertEqual(saved["color"], "emerald")
            self.assertEqual(saved["tags"], ["窗口B标签", "重要"])
            self.assertTrue(saved["pinned"])

        hit_ids, degraded = self._search_note_ids("disjoin_09")
        self.assertFalse(degraded)
        self.assertEqual(len(hit_ids), 1)
        self._assert_sqlite_and_fts_healthy()

    def test_same_note_concurrent_conflicting_content_updates_lww_and_fts_parity(self) -> None:
        note = workspace_create_note(
            StandaloneNoteCreateRequest(title="初始标题", content="初始内容 seedtoken_init")
        )["data"]
        nid = note["id"]
        workers = 8
        barrier = threading.Barrier(workers)

        def write_revision(idx: int) -> dict:
            barrier.wait(timeout=10)
            return workspace_update_note(
                nid,
                StandaloneNoteUpdateRequest(
                    title=f"冲突版本_{idx}",
                    content=f"窗口_{idx} 写入正文 lwwtoken_{idx:02d}",
                ),
            )["data"]

        with ThreadPoolExecutor(max_workers=workers) as pool:
            results = list(pool.map(write_revision, range(workers)))
        self.assertEqual(len(results), workers)

        # Existing contract: Last-Writer-Wins atomically per transaction (title & content match same writer).
        final = next(n for n in repository.list_standalone_notes() if n["id"] == nid)
        self.assertTrue(final["title"].startswith("冲突版本_"))
        winner_idx = int(final["title"].split("_")[1])
        self.assertEqual(final["content"], f"窗口_{winner_idx} 写入正文 lwwtoken_{winner_idx:02d}")

        # FTS5 index must stay strictly synchronized with the single winning revision.
        winner_hits, degraded = self._search_note_ids(f"lwwtoken_{winner_idx:02d}")
        self.assertFalse(degraded)
        self.assertEqual(winner_hits, [nid])
        for idx in range(workers):
            if idx == winner_idx:
                continue
            stale_hits, _ = self._search_note_ids(f"lwwtoken_{idx:02d}")
            self.assertEqual(stale_hits, [], f"stale token lwwtoken_{idx:02d} leaked into search results")

        self._assert_sqlite_and_fts_healthy()
        reopened = self._reopen_summary_in_subprocess()
        self.assertEqual(reopened["notes"][nid]["title"], final["title"])
        self.assertEqual(reopened["notes"][nid]["content"], final["content"])

    def test_same_note_concurrent_update_vs_soft_delete_and_restore_consistency(self) -> None:
        observed_update_404 = 0
        observed_both_200 = 0

        for trial in range(10):
            nid = workspace_create_note(
                StandaloneNoteCreateRequest(
                    title=f"删改竞态_{trial}",
                    content=f"原始正文 racetoken_orig_{trial:02d}",
                )
            )["data"]["id"]
            barrier = threading.Barrier(2)

            def do_update() -> str:
                barrier.wait(timeout=10)
                try:
                    workspace_update_note(
                        nid,
                        StandaloneNoteUpdateRequest(content=f"并发修改 racetoken_edit_{trial:02d}"),
                    )
                    return "updated"
                except ApiError as exc:
                    self.assertEqual(exc.status, 404)
                    return "not_found"

            def do_delete() -> dict:
                barrier.wait(timeout=10)
                return workspace_delete_note(nid)["data"]

            with ThreadPoolExecutor(max_workers=2) as pool:
                fu = pool.submit(do_update)
                fd = pool.submit(do_delete)
                update_outcome = fu.result()
                delete_outcome = fd.result()

            self.assertTrue(delete_outcome["deleted"])
            if update_outcome == "not_found":
                observed_update_404 += 1
            else:
                observed_both_200 += 1

            # Soft-deleted note must be hidden from active list and search index.
            active_ids = {n["id"] for n in repository.list_standalone_notes()}
            self.assertNotIn(nid, active_ids)
            deleted_map = {n["id"]: n for n in repository.list_deleted_standalone_notes()}
            self.assertIn(nid, deleted_map)
            expected_body = (
                f"并发修改 racetoken_edit_{trial:02d}"
                if update_outcome == "updated"
                else f"原始正文 racetoken_orig_{trial:02d}"
            )
            self.assertEqual(deleted_map[nid]["content"], expected_body)
            stale_edit_hits, _ = self._search_note_ids(f"racetoken_edit_{trial:02d}")
            self.assertEqual(stale_edit_hits, [])

            # Restoring must re-expose exact persisted body and rebuild FTS5 cleanly.
            self.assertTrue(repository.restore_standalone_note(nid))
            restored = next(n for n in repository.list_standalone_notes() if n["id"] == nid)
            self.assertEqual(restored["content"], expected_body)
            expected_token = (
                f"racetoken_edit_{trial:02d}"
                if update_outcome == "updated"
                else f"racetoken_orig_{trial:02d}"
            )
            hits, degraded = self._search_note_ids(expected_token)
            self.assertFalse(degraded)
            self.assertEqual(hits, [nid])

        self.assertEqual(observed_update_404 + observed_both_200, 10)
        self._assert_sqlite_and_fts_healthy()

    def test_same_note_explicit_id_concurrent_create_single_winner_and_integrity(self) -> None:
        space = workspace_create_space(SpaceCreateRequest(name="重复ID冲突测试空间"))["data"]
        dup_id = "note-explicit-conflict-01"
        workers = 4
        barrier = threading.Barrier(workers)

        def attempt_create(idx: int) -> tuple[str, str]:
            barrier.wait(timeout=10)
            try:
                created = workspace_create_note(StandaloneNoteCreateRequest(
                    content=f"显式ID冲突正文 dup_{idx}",
                    title=f"显式ID标题_{idx}",
                    space_id=space["id"],
                    id=dup_id,
                ))["data"]
                return ("ok", created["content"])
            except ApiError as exc:
                self.assertEqual(exc.status, 400)
                self.assertIn("已存在", str(exc))
                return ("duplicate", "")

        with ThreadPoolExecutor(max_workers=workers) as pool:
            outcomes = list(pool.map(attempt_create, range(workers)))

        winners = [body for kind, body in outcomes if kind == "ok"]
        conflicts = [kind for kind, _ in outcomes if kind == "duplicate"]
        self.assertEqual(len(winners), 1)
        self.assertEqual(len(conflicts), workers - 1)

        notes = [n for n in repository.list_standalone_notes() if n["id"] == dup_id]
        self.assertEqual(len(notes), 1)
        self.assertEqual(notes[0]["content"], winners[0])
        matched_space = next(s for s in repository.list_spaces() if s["id"] == space["id"])
        self.assertEqual(
            [(i["item_type"], i["item_id"]) for i in matched_space["items"]],
            [("note", dup_id)],
        )
        self._assert_sqlite_and_fts_healthy()

        workspace_delete_note(dup_id)
        with self.assertRaisesRegex(ApiError, "回收站") as exc:
            workspace_create_note(StandaloneNoteCreateRequest(id=dup_id, content="不应重建"))
        self.assertEqual(exc.exception.status, 400)
        self.assertFalse(repository.list_standalone_notes())

    def test_same_link_and_watched_vault_are_unique_across_writers(self) -> None:
        first, second = [repository.create_standalone_note(k)["id"] for k in ("first", "second")]
        folder = str(self.db_path.parent / "vault")
        barrier = threading.Barrier(6)

        def write(_):
            barrier.wait(timeout=10)
            link = repository.create_note_link("note", first, "note", second)
            vault = repository.upsert_watched_vault(folder)
            return link["id"], vault["id"]

        with ThreadPoolExecutor(max_workers=6) as pool:
            pairs = list(pool.map(write, range(6)))
        self.assertEqual(len(set(pairs)), 1)
        self.assertEqual(len(repository.list_note_links()), 1)
        self.assertEqual(len(repository.list_watched_vaults()), 1)

    def test_concurrent_space_and_annotation_edits_merge_distinct_fields(self) -> None:
        source = repository.get_or_create_source(
            canonical_key="test:parallel", title="Doc", source_type="text", source_name="d.txt",
        )
        version = repository.create_version(
            source_id=source["id"], content_hash="h1", parsed_content="hello", parse_status="ready",
        )
        ann = repository.create_source_annotation(source["id"], version["id"], "hello")["id"]
        space = repository.create_space("initial")["id"]
        barrier = threading.Barrier(4)

        def write(fn, key, kwargs):
            barrier.wait(timeout=10)
            return fn(key, **kwargs)

        with ThreadPoolExecutor(max_workers=4) as pool:
            edits = [
                pool.submit(write, repository.update_space, space, {"name": "final"}),
                pool.submit(write, repository.update_space, space, {"description": "saved"}),
                pool.submit(write, repository.upsert_annotation_extension, ann, {"tags": ["new"]}),
                pool.submit(write, repository.upsert_annotation_extension, ann, {"pinned": True}),
            ]
            for edit in edits:
                self.assertIsNotNone(edit.result())
        row = repository.list_spaces()[0]
        self.assertEqual((row["name"], row["description"]), ("final", "saved"))
        ext = repository.list_annotation_extensions()[ann]
        self.assertEqual((ext["tags"], ext["pinned"]), (["new"], True))
        self._assert_sqlite_and_fts_healthy()

    def test_board_overlay_concurrent_optimistic_lock_single_winner_and_reopen(self) -> None:
        graph_id = "graph-concurrent-board"
        workers = 6

        for expected_ver in (0, 1):
            barrier = threading.Barrier(workers)

            def try_save(idx: int) -> tuple[int, dict | None]:
                barrier.wait(timeout=10)
                payload = {"positions": {"n1": {"x": idx * 10, "y": expected_ver * 100}}}
                try:
                    saved = workspace_upsert_board_overlay(
                        graph_id,
                        BoardOverlayUpsertRequest(payload=payload, expected_version=expected_ver),
                    )["data"]
                    return (200, saved)
                except ApiError as exc:
                    return (exc.status, None)

            with ThreadPoolExecutor(max_workers=workers) as pool:
                outcomes = list(pool.map(try_save, range(workers)))

            succeeded = [data for status, data in outcomes if status == 200]
            rejected = [status for status, _ in outcomes if status == 409]
            self.assertEqual(len(succeeded), 1)
            self.assertEqual(len(rejected), workers - 1)
            self.assertEqual(succeeded[0]["version"], expected_ver + 1)

            persisted = repository.get_board_overlay(graph_id)
            self.assertIsNotNone(persisted)
            self.assertEqual(persisted["version"], expected_ver + 1)
            self.assertEqual(persisted["payload"], succeeded[0]["payload"])

        reopened = self._reopen_summary_in_subprocess()
        self.assertEqual(reopened["boards"][graph_id]["version"], 2)
        self.assertEqual(reopened["integrity"], "ok")

    def test_mixed_multi_window_concurrent_writes_and_reopen_integrity(self) -> None:
        space = workspace_create_space(SpaceCreateRequest(name="多窗口混合写入空间"))["data"]
        space_id = space["id"]
        persisted_sources = [
            source_storage.persist_source(
                title=f"并发资料_{i}",
                source_name=f"doc_{i}.txt",
                source_type="text",
                raw=f"synthetic source body {i}".encode("utf-8"),
                content=f"synthetic source body {i}",
                original_filename=f"doc_{i}.txt",
            )["source"]["id"]
            for i in range(4)
        ]

        barrier = threading.Barrier(10)

        def qc_writer(idx: int) -> str:
            barrier.wait(timeout=10)
            return workspace_create_note(
                StandaloneNoteCreateRequest(
                    title=f"混合闪念_{idx}",
                    content=f"混合工作区并发写入 mixtoken_{idx:02d}",
                    space_id=space_id,
                )
            )["data"]["id"]

        def space_source_adder(source_id: str) -> None:
            barrier.wait(timeout=10)
            repository.replace_space_items(
                space_id,
                [{"item_type": "source", "item_id": source_id}],
                sources_only=True,
                source_delta="add",
            )

        def layout_and_session_writer(idx: int) -> None:
            barrier.wait(timeout=10)
            repository.upsert_window_layout(f"window-slot-{idx}", {"width": 1200 + idx * 40})
            repository.upsert_ask_ui_session(
                f"thread-win-{idx}",
                title=f"窗口会话_{idx}",
                scope={"kind": "all"},
                messages=[{"id": f"m{idx}", "role": "user", "text": f"问题 {idx}"}],
            )

        with ThreadPoolExecutor(max_workers=10) as pool:
            note_futs = [pool.submit(qc_writer, i) for i in range(4)]
            src_futs = [pool.submit(space_source_adder, sid) for sid in persisted_sources]
            meta_futs = [pool.submit(layout_and_session_writer, i) for i in range(2)]
            created_note_ids = [f.result() for f in note_futs]
            for f in src_futs:
                f.result()
            for f in meta_futs:
                f.result()

        self._assert_sqlite_and_fts_healthy()

        reopened = self._reopen_summary_in_subprocess()
        self.assertEqual(reopened["integrity"], "ok")
        self.assertEqual(reopened["fk_errors"], 0)
        self.assertEqual(reopened["note_ids"], sorted(created_note_ids))
        expected_items = sorted(
            [["note", nid] for nid in created_note_ids]
            + [["source", sid] for sid in persisted_sources]
        )
        self.assertEqual(reopened["space_items"][space_id], expected_items)
        self.assertEqual(reopened["layouts"], ["window-slot-0", "window-slot-1"])
        self.assertEqual(reopened["ask_sessions"], ["thread-win-0", "thread-win-1"])


if __name__ == "__main__":
    unittest.main()
