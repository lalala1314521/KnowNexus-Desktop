"""Standalone note PATCH 字段级 expected 并发冲突、幂等合并与非法参数隔离 HTTP 验收测试。

覆盖契约：
- PATCH /api/v1/workspace/notes/{note_id} 可选 `expected` 对象，其键集必须与本次修改的字段集合完全一致。
- 同字段目标值与数据库当前值一致时幂等放行（200），即使 `expected` 已过期。
- 任一修改字段 `expected != db_value` 且 `target != db_value` 时，整次请求原子失败返回 409，不落库任何字段。
- 互不相交的字段并发或顺序修改独立合并（均 200）。
- 元数据字段（`color`、`tags`、`pinned`）与正文/标题遵循同一字段级冲突语义。
- 不带 `expected` 的旧客户端调用完全向后兼容（LWW，不触发 409）。
- 非法 `expected`（键集不一致、空/多余/未知字段、非对象、字段值类型非法等）返回 4xx 且不修改数据。

全部用例使用隔离临时 SQLite 数据库与合成数据，通过真实 FastAPI ASGI 应用执行 HTTP 往返，
不触碰仓库 `data/`、`.env`、网络或外部模型，且不依赖 Windows 沙箱受限的 socketpair。
"""

from __future__ import annotations

import json
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from typing import Any
from unittest.mock import patch
from urllib.parse import urlencode, urlsplit

import fastapi.dependencies.utils as _fastapi_dep_utils
import fastapi.routing as _fastapi_routing
import starlette._exception_handler as _starlette_exc_handler
import starlette.concurrency as _starlette_concurrency

from app.config import config
from app.memory.database import (
    get_connection,
    init_db,
    reset_init_cache,
    workspace_fts_available,
)
from app.web.server import create_app

_REPO_ROOT = Path(__file__).resolve().parent.parent
_SENTINEL_UPDATED_AT = "2020-01-01 00:00:00"


async def _inline_run_in_threadpool(func, *args, **kwargs):
    """Execute sync FastAPI endpoints inline on the caller thread without event-loop socketpairs."""
    return func(*args, **kwargs)


def _drive_asgi_sync(coro) -> None:
    """Drive an in-process ASGI coroutine synchronously on the current OS thread."""
    try:
        while True:
            coro.send(None)
    except StopIteration:
        return


class NoteFieldConflictHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._orig_log_dir = os.environ.pop("KNOWNEXUS_LOG_DIR", None)
        cls._orig_data_dir_cls = os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        try:
            cls.app = create_app()
        finally:
            if cls._orig_log_dir is not None:
                os.environ["KNOWNEXUS_LOG_DIR"] = cls._orig_log_dir
            if cls._orig_data_dir_cls is not None:
                os.environ["KNOWNEXUS_DATA_DIR"] = cls._orig_data_dir_cls

    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="kn-note-conflict-")
        self.db_path = Path(self._tmp.name) / "note_field_conflict.db"
        self.assertFalse(
            self.db_path.resolve().is_relative_to((_REPO_ROOT / "data").resolve()),
            "test database must stay isolated in a temporary directory",
        )
        self._orig_data_dir = os.environ.pop("KNOWNEXUS_DATA_DIR", None)
        self._orig_log_dir_case = os.environ.pop("KNOWNEXUS_LOG_DIR", None)
        self._orig_sidecar_token = os.environ.pop("KNOWNEXUS_SIDECAR_TOKEN", None)

        self.enterContext(patch.object(config, "DATABASE_PATH", str(self.db_path)))
        self.enterContext(patch.object(config, "SIDECAR_TOKEN", ""))
        self.enterContext(
            patch.object(_fastapi_routing, "run_in_threadpool", _inline_run_in_threadpool)
        )
        self.enterContext(
            patch.object(_fastapi_dep_utils, "run_in_threadpool", _inline_run_in_threadpool)
        )
        self.enterContext(
            patch.object(_starlette_exc_handler, "run_in_threadpool", _inline_run_in_threadpool)
        )
        self.enterContext(
            patch.object(_starlette_concurrency, "run_in_threadpool", _inline_run_in_threadpool)
        )

        reset_init_cache()
        init_db()

    def tearDown(self) -> None:
        reset_init_cache()
        for key, orig in (
            ("KNOWNEXUS_DATA_DIR", self._orig_data_dir),
            ("KNOWNEXUS_LOG_DIR", self._orig_log_dir_case),
            ("KNOWNEXUS_SIDECAR_TOKEN", self._orig_sidecar_token),
        ):
            if orig is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = orig
        self._tmp.cleanup()

    # ------------------------------------------------------------------
    # Isolated HTTP ASGI helpers
    # ------------------------------------------------------------------

    def _http_json(
        self,
        method: str,
        path: str,
        payload: Any = None,
        *,
        headers: dict[str, str] | None = None,
    ) -> tuple[int, dict[str, Any]]:
        parts = urlsplit(path)
        body_bytes = (
            json.dumps(payload, ensure_ascii=False).encode("utf-8")
            if payload is not None
            else b""
        )
        raw_headers: list[tuple[bytes, bytes]] = [
            (b"host", b"testserver"),
            (b"accept", b"application/json"),
        ]
        if payload is not None:
            raw_headers.append((b"content-type", b"application/json"))
            raw_headers.append((b"content-length", str(len(body_bytes)).encode("ascii")))
        for k, v in (headers or {}).items():
            raw_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))

        sent_body = False
        status_code = 0
        resp_chunks: list[bytes] = []

        async def receive() -> dict[str, Any]:
            nonlocal sent_body
            if not sent_body:
                sent_body = True
                return {"type": "http.request", "body": body_bytes, "more_body": False}
            return {"type": "http.disconnect"}

        async def send(message: dict[str, Any]) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = int(message["status"])
            elif message["type"] == "http.response.body":
                chunk = message.get("body") or b""
                if chunk:
                    resp_chunks.append(bytes(chunk))

        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": method.upper(),
            "scheme": "http",
            "path": parts.path,
            "raw_path": parts.path.encode("utf-8"),
            "query_string": parts.query.encode("ascii"),
            "headers": raw_headers,
            "client": ("127.0.0.1", 0),
            "server": ("testserver", 80),
        }
        _drive_asgi_sync(self.app(scope, receive, send))
        raw = b"".join(resp_chunks).decode("utf-8")
        parsed = json.loads(raw) if raw else {}
        return status_code, parsed

    def _create_note(
        self,
        *,
        title: str = "初始标题",
        content: str = "初始正文 seed_init",
        color: str = "amber",
        tags: list[str] | None = None,
        pinned: bool = False,
    ) -> dict[str, Any]:
        status, body = self._http_json(
            "POST",
            "/api/v1/workspace/notes",
            {
                "title": title,
                "content": content,
                "color": color,
                "tags": ["初始标签"] if tags is None else tags,
                "pinned": pinned,
            },
        )
        self.assertEqual(status, 200, body)
        self.assertIs(body.get("ok"), True, body)
        return body["data"]

    def _patch_note(self, note_id: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
        return self._http_json("PATCH", f"/api/v1/workspace/notes/{note_id}", payload)

    def _get_note(self, note_id: str) -> dict[str, Any]:
        status, body = self._http_json("GET", "/api/v1/workspace/notes?limit=500")
        self.assertEqual(status, 200, body)
        self.assertIs(body.get("ok"), True, body)
        for item in body["data"]["notes"]:
            if item["id"] == note_id:
                return item
        self.fail(f"note {note_id} not found in GET /api/v1/workspace/notes")

    def _search_note_ids(self, query: str) -> tuple[list[str], bool]:
        qs = urlencode({"q": query, "types": "note", "limit": "20"})
        status, body = self._http_json("GET", f"/api/v1/search?{qs}")
        self.assertEqual(status, 200, body)
        self.assertIs(body.get("ok"), True, body)
        found = body["data"]
        ids = [
            item["id"]
            for group in found["groups"]
            if group["type"] == "note"
            for item in group["items"]
        ]
        return ids, bool(found["degraded"])

    def _read_note_row(self, note_id: str) -> dict[str, Any]:
        with closing(get_connection()) as conn:
            row = conn.execute(
                """SELECT id, title, content, color, tags_json, pinned, updated_at, deleted_at
                   FROM standalone_notes WHERE id = ?""",
                (note_id,),
            ).fetchone()
            self.assertIsNotNone(row, f"missing row in standalone_notes for {note_id}")
            return dict(row)

    def _pin_updated_at(self, note_id: str, value: str = _SENTINEL_UPDATED_AT) -> None:
        with closing(get_connection()) as conn:
            with conn:
                conn.execute(
                    "UPDATE standalone_notes SET updated_at = ? WHERE id = ?",
                    (value, note_id),
                )

    def _assert_ok_200(self, status: int, body: dict[str, Any], msg: str = "") -> dict[str, Any]:
        self.assertEqual(status, 200, f"{msg} response={body}")
        self.assertIs(body.get("ok"), True, f"{msg} response={body}")
        self.assertIsNone(body.get("error"), f"{msg} response={body}")
        self.assertIsInstance(body.get("data"), dict, f"{msg} response={body}")
        return body["data"]

    def _assert_conflict_409(self, status: int, body: dict[str, Any], msg: str = "") -> None:
        self.assertEqual(status, 409, f"{msg} response={body}")
        self.assertIs(body.get("ok"), False, f"{msg} response={body}")
        self.assertIn("data", body, f"{msg} response={body}")
        self.assertIsInstance(body.get("error"), str, f"{msg} response={body}")
        self.assertTrue(body["error"].strip(), f"{msg} response={body}")

    def _assert_invalid_4xx(self, status: int, body: dict[str, Any], msg: str = "") -> None:
        self.assertGreaterEqual(status, 400, f"{msg} expected 4xx, got {status}: {body}")
        self.assertLess(status, 500, f"{msg} expected 4xx, got {status}: {body}")
        self.assertNotIn(
            status,
            (404, 409),
            f"{msg} invalid expected must be a validation 4xx (not 404/409), got {status}: {body}",
        )
        self.assertIs(body.get("ok"), False, f"{msg} response={body}")
        self.assertIn("data", body, f"{msg} response={body}")
        self.assertIsNone(body.get("data"), f"{msg} response={body}")
        self.assertIsInstance(body.get("error"), str, f"{msg} response={body}")
        self.assertTrue(body["error"].strip(), f"{msg} response={body}")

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

    # ------------------------------------------------------------------
    # 1. 两线程同字段竞争（严格 1 胜 1 败 409；相同目标值幂等双 200）
    # ------------------------------------------------------------------

    def test_conflict_readback_returns_winner_but_never_trash(self) -> None:
        note = self._create_note()
        path = f"/api/v1/workspace/notes/{note['id']}"
        status, response = self._patch_note(note["id"], {"content": "胜出正文"})
        self.assertEqual(status, 200)
        self.assertEqual(self._http_json("GET", path), (200, response))
        self.assertEqual(self._http_json("DELETE", path)[0], 200)
        self.assertEqual(self._http_json("GET", path)[0], 404)

    def test_two_threads_same_content_race_single_winner_and_409_loser(self) -> None:
        for trial in range(12):
            init_content = f"初始正文 race_init_{trial:02d}"
            note = self._create_note(
                title=f"同字段竞争_{trial:02d}",
                content=init_content,
            )
            nid = note["id"]
            target_a = f"窗口A写入正文 race_a_{trial:02d}"
            target_b = f"窗口B写入正文 race_b_{trial:02d}"
            barrier = threading.Barrier(2)

            def submit(target: str) -> tuple[str, int, dict[str, Any]]:
                barrier.wait(timeout=10)
                st, body = self._patch_note(
                    nid,
                    {
                        "content": target,
                        "expected": {"content": init_content},
                    },
                )
                return target, st, body

            with ThreadPoolExecutor(max_workers=2) as pool:
                fa = pool.submit(submit, target_a)
                fb = pool.submit(submit, target_b)
                outcomes = [fa.result(), fb.result()]

            winners = [(t, st, body) for t, st, body in outcomes if st == 200]
            losers = [(t, st, body) for t, st, body in outcomes if st == 409]
            self.assertEqual(
                len(winners),
                1,
                f"trial={trial}: expected exactly one 200 winner, got outcomes={outcomes}",
            )
            self.assertEqual(
                len(losers),
                1,
                f"trial={trial}: expected exactly one 409 loser, got outcomes={outcomes}",
            )

            win_target, win_st, win_body = winners[0]
            lose_target, lose_st, lose_body = losers[0]
            win_data = self._assert_ok_200(win_st, win_body, f"trial={trial} winner")
            self._assert_conflict_409(lose_st, lose_body, f"trial={trial} loser")
            self.assertEqual(win_data["content"], win_target)

            persisted = self._get_note(nid)
            self.assertEqual(persisted["content"], win_target)

            win_token = win_target.split()[-1]
            lose_token = lose_target.split()[-1]
            win_hits, degraded = self._search_note_ids(win_token)
            self.assertFalse(degraded)
            self.assertEqual(win_hits, [nid])
            lose_hits, _ = self._search_note_ids(lose_token)
            self.assertEqual(lose_hits, [], f"trial={trial}: rejected 409 token leaked into FTS5")
            init_hits, _ = self._search_note_ids(f"race_init_{trial:02d}")
            self.assertEqual(init_hits, [], f"trial={trial}: stale initial token leaked into FTS5")

        self._assert_sqlite_and_fts_healthy()

    def test_two_threads_same_title_race_single_winner_and_409_loser(self) -> None:
        for trial in range(8):
            init_title = f"初始标题 title_init_{trial:02d}"
            note = self._create_note(title=init_title, content=f"保留正文 title_body_{trial:02d}")
            nid = note["id"]
            title_a = f"标题A title_a_{trial:02d}"
            title_b = f"标题B title_b_{trial:02d}"
            barrier = threading.Barrier(2)

            def submit(target: str) -> tuple[str, int, dict[str, Any]]:
                barrier.wait(timeout=10)
                st, body = self._patch_note(
                    nid,
                    {"title": target, "expected": {"title": init_title}},
                )
                return target, st, body

            with ThreadPoolExecutor(max_workers=2) as pool:
                outcomes = list(pool.map(submit, (title_a, title_b)))

            winners = [item for item in outcomes if item[1] == 200]
            losers = [item for item in outcomes if item[1] == 409]
            self.assertEqual(len(winners), 1, f"trial={trial}: outcomes={outcomes}")
            self.assertEqual(len(losers), 1, f"trial={trial}: outcomes={outcomes}")
            self._assert_ok_200(winners[0][1], winners[0][2])
            self._assert_conflict_409(losers[0][1], losers[0][2])

            persisted = self._get_note(nid)
            self.assertEqual(persisted["title"], winners[0][0])
            self.assertEqual(persisted["content"], f"保留正文 title_body_{trial:02d}")

            win_hits, degraded = self._search_note_ids(winners[0][0].split()[-1])
            self.assertFalse(degraded)
            self.assertEqual(win_hits, [nid])
            lose_hits, _ = self._search_note_ids(losers[0][0].split()[-1])
            self.assertEqual(lose_hits, [])

        self._assert_sqlite_and_fts_healthy()

    def test_two_threads_same_field_identical_target_both_succeed_idempotently(self) -> None:
        for trial in range(8):
            init_content = f"幂等初始 idem_init_{trial:02d}"
            converged = f"相同目标收敛 idem_same_{trial:02d}"
            note = self._create_note(title=f"幂等竞争_{trial:02d}", content=init_content)
            nid = note["id"]
            barrier = threading.Barrier(2)

            def submit(_idx: int) -> tuple[int, dict[str, Any]]:
                barrier.wait(timeout=10)
                return self._patch_note(
                    nid,
                    {"content": converged, "expected": {"content": init_content}},
                )

            with ThreadPoolExecutor(max_workers=2) as pool:
                outcomes = list(pool.map(submit, range(2)))

            for idx, (st, body) in enumerate(outcomes):
                data = self._assert_ok_200(st, body, f"trial={trial} worker={idx}")
                self.assertEqual(data["content"], converged)

            self.assertEqual(self._get_note(nid)["content"], converged)

        hits, degraded = self._search_note_ids("idem_same_07")
        self.assertFalse(degraded)
        self.assertEqual(len(hits), 1)
        self._assert_sqlite_and_fts_healthy()

    # ------------------------------------------------------------------
    # 2. 同字段目标与库值一致幂等放行（顺序重试与部分幂等）
    # ------------------------------------------------------------------

    def test_same_field_target_equals_db_value_is_idempotent_with_stale_expected(self) -> None:
        note = self._create_note(
            title="旧标题",
            content="旧正文",
            color="amber",
            tags=["初稿"],
            pinned=False,
        )
        nid = note["id"]

        # First commit moves all 5 fields to v2.
        st, body = self._patch_note(
            nid,
            {
                "title": "新标题",
                "content": "新正文 idem_v2",
                "color": "emerald",
                "tags": ["研究", "重点"],
                "pinned": True,
                "expected": {
                    "title": "旧标题",
                    "content": "旧正文",
                    "color": "amber",
                    "tags": ["初稿"],
                    "pinned": False,
                },
            },
        )
        self._assert_ok_200(st, body, "initial v2 write")

        # Retrying the exact same PATCH with stale expected values must pass idempotently.
        st_retry_all, body_retry_all = self._patch_note(
            nid,
            {
                "title": "新标题",
                "content": "新正文 idem_v2",
                "color": "emerald",
                "tags": ["研究", "重点"],
                "pinned": True,
                "expected": {
                    "title": "旧标题",
                    "content": "旧正文",
                    "color": "amber",
                    "tags": ["初稿"],
                    "pinned": False,
                },
            },
        )
        retried = self._assert_ok_200(st_retry_all, body_retry_all, "full stale-expected idempotent retry")
        self.assertEqual(retried["title"], "新标题")
        self.assertEqual(retried["content"], "新正文 idem_v2")
        self.assertEqual(retried["color"], "emerald")
        self.assertEqual(retried["tags"], ["研究", "重点"])
        self.assertTrue(retried["pinned"])

        # Single-field stale-expected idempotent retry for each field type.
        for field_name, target_val, stale_val in (
            ("title", "新标题", "完全不同的旧标题"),
            ("content", "新正文 idem_v2", "完全不同的旧正文"),
            ("color", "emerald", "rose"),
            ("tags", ["研究", "重点"], ["过期标签"]),
            ("pinned", True, False),
        ):
            with self.subTest(field=field_name):
                st_single, body_single = self._patch_note(
                    nid,
                    {field_name: target_val, "expected": {field_name: stale_val}},
                )
                data = self._assert_ok_200(st_single, body_single, f"idempotent {field_name}")
                self.assertEqual(data[field_name], target_val)

        # Mixed PATCH: one field already equals DB (stale expected -> idempotent) +
        # another field matches expected and advances to a new value -> 200.
        st_mixed, body_mixed = self._patch_note(
            nid,
            {
                "title": "新标题",
                "color": "sky",
                "expected": {"title": "旧标题", "color": "emerald"},
            },
        )
        mixed_data = self._assert_ok_200(st_mixed, body_mixed, "mixed idempotent + cas")
        self.assertEqual(mixed_data["title"], "新标题")
        self.assertEqual(mixed_data["color"], "sky")
        self.assertEqual(self._get_note(nid)["color"], "sky")
        self._assert_sqlite_and_fts_healthy()

    # ------------------------------------------------------------------
    # 3. 异字段独立合并（并发与顺序）
    # ------------------------------------------------------------------

    def test_two_threads_disjoint_title_and_content_merge_independently(self) -> None:
        for trial in range(10):
            init_title = f"原标题 dis_t_init_{trial:02d}"
            init_content = f"原正文 dis_c_init_{trial:02d}"
            note = self._create_note(title=init_title, content=init_content)
            nid = note["id"]
            next_title = f"新标题 dis_t_new_{trial:02d}"
            next_content = f"新正文 dis_c_new_{trial:02d}"
            barrier = threading.Barrier(2)

            def patch_title() -> tuple[int, dict[str, Any]]:
                barrier.wait(timeout=10)
                return self._patch_note(
                    nid,
                    {"title": next_title, "expected": {"title": init_title}},
                )

            def patch_content() -> tuple[int, dict[str, Any]]:
                barrier.wait(timeout=10)
                return self._patch_note(
                    nid,
                    {"content": next_content, "expected": {"content": init_content}},
                )

            with ThreadPoolExecutor(max_workers=2) as pool:
                ft = pool.submit(patch_title)
                fc = pool.submit(patch_content)
                st_t, body_t = ft.result()
                st_c, body_c = fc.result()

            self._assert_ok_200(st_t, body_t, f"trial={trial} title writer")
            self._assert_ok_200(st_c, body_c, f"trial={trial} content writer")

            saved = self._get_note(nid)
            self.assertEqual(saved["title"], next_title)
            self.assertEqual(saved["content"], next_content)

        t_hits, t_deg = self._search_note_ids("dis_t_new_09")
        c_hits, c_deg = self._search_note_ids("dis_c_new_09")
        self.assertFalse(t_deg)
        self.assertFalse(c_deg)
        self.assertEqual(len(t_hits), 1)
        self.assertEqual(t_hits, c_hits)
        self._assert_sqlite_and_fts_healthy()

    def test_two_threads_disjoint_content_and_metadata_merge_independently(self) -> None:
        for trial in range(10):
            init_content = f"协同正文 init_meta_{trial:02d}"
            note = self._create_note(
                title=f"协同标题_{trial:02d}",
                content=init_content,
                color="amber",
                tags=["初稿"],
                pinned=False,
            )
            nid = note["id"]
            next_content = f"窗口A正文 merged_body_{trial:02d}"
            barrier = threading.Barrier(2)

            def patch_body() -> tuple[int, dict[str, Any]]:
                barrier.wait(timeout=10)
                return self._patch_note(
                    nid,
                    {"content": next_content, "expected": {"content": init_content}},
                )

            def patch_meta() -> tuple[int, dict[str, Any]]:
                barrier.wait(timeout=10)
                return self._patch_note(
                    nid,
                    {
                        "color": "emerald",
                        "tags": ["窗口B", "已整理"],
                        "pinned": True,
                        "expected": {
                            "color": "amber",
                            "tags": ["初稿"],
                            "pinned": False,
                        },
                    },
                )

            with ThreadPoolExecutor(max_workers=2) as pool:
                fb = pool.submit(patch_body)
                fm = pool.submit(patch_meta)
                st_b, body_b = fb.result()
                st_m, body_m = fm.result()

            self._assert_ok_200(st_b, body_b, f"trial={trial} body writer")
            self._assert_ok_200(st_m, body_m, f"trial={trial} meta writer")

            saved = self._get_note(nid)
            self.assertEqual(saved["content"], next_content)
            self.assertEqual(saved["color"], "emerald")
            self.assertEqual(saved["tags"], ["窗口B", "已整理"])
            self.assertTrue(saved["pinned"])

        hits, degraded = self._search_note_ids("merged_body_09")
        self.assertFalse(degraded)
        self.assertEqual(len(hits), 1)
        self._assert_sqlite_and_fts_healthy()

    def test_sequential_disjoint_field_updates_merge_without_conflict(self) -> None:
        note = self._create_note(
            title="顺序初始标题",
            content="顺序初始正文 seq_init",
            color="amber",
            tags=["旧标签"],
            pinned=False,
        )
        nid = note["id"]

        st1, body1 = self._patch_note(
            nid,
            {"content": "窗口A更新正文 seq_a", "expected": {"content": "顺序初始正文 seq_init"}},
        )
        self._assert_ok_200(st1, body1, "step 1 content update")

        # Window B never saw Window A's content edit, only updates disjoint fields with their old values.
        st2, body2 = self._patch_note(
            nid,
            {
                "title": "窗口B更新标题",
                "color": "sky",
                "tags": ["新标签"],
                "pinned": True,
                "expected": {
                    "title": "顺序初始标题",
                    "color": "amber",
                    "tags": ["旧标签"],
                    "pinned": False,
                },
            },
        )
        merged = self._assert_ok_200(st2, body2, "step 2 disjoint fields update")
        self.assertEqual(merged["title"], "窗口B更新标题")
        self.assertEqual(merged["content"], "窗口A更新正文 seq_a")
        self.assertEqual(merged["color"], "sky")
        self.assertEqual(merged["tags"], ["新标签"])
        self.assertTrue(merged["pinned"])

    # ------------------------------------------------------------------
    # 4. 失败原子性（单字段冲突导致整次 409，其他字段与 FTS/updated_at 均不变）
    # ------------------------------------------------------------------

    def test_conflict_failure_is_atomic_across_text_and_metadata_fields(self) -> None:
        note = self._create_note(
            title="原子标题 atom_t_keep",
            content="窗口A正文 atom_c_keep",
            color="emerald",
            tags=["保留标签"],
            pinned=False,
        )
        nid = note["id"]
        self._pin_updated_at(nid)
        before_row = self._read_note_row(nid)

        # Case A: title/color/tags/pinned all match expected, ONLY content conflicts -> whole 409.
        st_a, body_a = self._patch_note(
            nid,
            {
                "title": "不应落库标题 atom_t_reject_a",
                "content": "不应落库正文 atom_c_reject_a",
                "color": "rose",
                "tags": ["不应落库标签"],
                "pinned": True,
                "expected": {
                    "title": "原子标题 atom_t_keep",
                    "content": "过期的初始正文",
                    "color": "emerald",
                    "tags": ["保留标签"],
                    "pinned": False,
                },
            },
        )
        self._assert_conflict_409(st_a, body_a, "Case A content conflict must abort entire PATCH")
        self.assertEqual(self._read_note_row(nid), before_row)

        # Case B: title/content/tags/pinned all match expected, ONLY color conflicts -> whole 409.
        st_b, body_b = self._patch_note(
            nid,
            {
                "title": "不应落库标题 atom_t_reject_b",
                "content": "不应落库正文 atom_c_reject_b",
                "color": "sky",
                "tags": ["也不应落库"],
                "pinned": True,
                "expected": {
                    "title": "原子标题 atom_t_keep",
                    "content": "窗口A正文 atom_c_keep",
                    "color": "amber",
                    "tags": ["保留标签"],
                    "pinned": False,
                },
            },
        )
        self._assert_conflict_409(st_b, body_b, "Case B color conflict must abort entire PATCH")
        self.assertEqual(self._read_note_row(nid), before_row)

        # Case C: title is idempotent (target==db, stale expected), pinned matches expected,
        # tags conflicts (expected!=db and target!=db) -> whole 409, pinned stays False.
        st_c, body_c = self._patch_note(
            nid,
            {
                "title": "原子标题 atom_t_keep",
                "pinned": True,
                "tags": ["冲突标签"],
                "expected": {
                    "title": "任意旧标题",
                    "pinned": False,
                    "tags": ["旧标签"],
                },
            },
        )
        self._assert_conflict_409(st_c, body_c, "Case C tags conflict with idempotent title must abort")
        self.assertEqual(self._read_note_row(nid), before_row)

        # Verify HTTP readback and FTS5 remain strictly unchanged.
        saved = self._get_note(nid)
        self.assertEqual(saved["title"], "原子标题 atom_t_keep")
        self.assertEqual(saved["content"], "窗口A正文 atom_c_keep")
        self.assertEqual(saved["color"], "emerald")
        self.assertEqual(saved["tags"], ["保留标签"])
        self.assertFalse(saved["pinned"])

        keep_hits, degraded = self._search_note_ids("atom_c_keep")
        self.assertFalse(degraded)
        self.assertEqual(keep_hits, [nid])
        for rejected_token in ("atom_t_reject_a", "atom_c_reject_a", "atom_t_reject_b", "atom_c_reject_b"):
            hits, _ = self._search_note_ids(rejected_token)
            self.assertEqual(hits, [], f"aborted 409 token {rejected_token} leaked into FTS5")

        self._assert_sqlite_and_fts_healthy()

    def test_two_threads_overlapping_multifield_race_preserves_atomicity(self) -> None:
        for trial in range(10):
            init_title = f"重叠初始标题 ov_t_init_{trial:02d}"
            init_content = f"重叠初始正文 ov_c_init_{trial:02d}"
            note = self._create_note(
                title=init_title,
                content=init_content,
                color="amber",
                tags=["初始"],
                pinned=False,
            )
            nid = note["id"]
            barrier = threading.Barrier(2)

            def writer_a() -> tuple[str, int, dict[str, Any]]:
                barrier.wait(timeout=10)
                st, body = self._patch_note(
                    nid,
                    {
                        "title": f"A标题 ov_t_a_{trial:02d}",
                        "content": f"A正文 ov_c_a_{trial:02d}",
                        "expected": {"title": init_title, "content": init_content},
                    },
                )
                return "A", st, body

            def writer_b() -> tuple[str, int, dict[str, Any]]:
                barrier.wait(timeout=10)
                st, body = self._patch_note(
                    nid,
                    {
                        "content": f"B正文 ov_c_b_{trial:02d}",
                        "color": "rose",
                        "pinned": True,
                        "expected": {
                            "content": init_content,
                            "color": "amber",
                            "pinned": False,
                        },
                    },
                )
                return "B", st, body

            with ThreadPoolExecutor(max_workers=2) as pool:
                fa = pool.submit(writer_a)
                fb = pool.submit(writer_b)
                outcomes = [fa.result(), fb.result()]

            winners = [item for item in outcomes if item[1] == 200]
            losers = [item for item in outcomes if item[1] == 409]
            self.assertEqual(len(winners), 1, f"trial={trial}: outcomes={outcomes}")
            self.assertEqual(len(losers), 1, f"trial={trial}: outcomes={outcomes}")
            self._assert_ok_200(winners[0][1], winners[0][2])
            self._assert_conflict_409(losers[0][1], losers[0][2])

            saved = self._get_note(nid)
            if winners[0][0] == "A":
                self.assertEqual(saved["title"], f"A标题 ov_t_a_{trial:02d}")
                self.assertEqual(saved["content"], f"A正文 ov_c_a_{trial:02d}")
                self.assertEqual(saved["color"], "amber")
                self.assertFalse(saved["pinned"])
            else:
                self.assertEqual(saved["title"], init_title)
                self.assertEqual(saved["content"], f"B正文 ov_c_b_{trial:02d}")
                self.assertEqual(saved["color"], "rose")
                self.assertTrue(saved["pinned"])

        self._assert_sqlite_and_fts_healthy()

    # ------------------------------------------------------------------
    # 5. 元数据字段（color / tags / pinned）冲突、幂等与并发合并
    # ------------------------------------------------------------------

    def test_metadata_color_tags_pinned_conflict_idempotency_and_concurrent_race(self) -> None:
        # 5.1 color: two-thread race (1x200, 1x409)
        for trial in range(6):
            note = self._create_note(title=f"颜色竞争_{trial}", content="正文", color="amber")
            nid = note["id"]
            barrier = threading.Barrier(2)

            def set_color(target: str) -> tuple[str, int, dict[str, Any]]:
                barrier.wait(timeout=10)
                st, body = self._patch_note(
                    nid, {"color": target, "expected": {"color": "amber"}}
                )
                return target, st, body

            with ThreadPoolExecutor(max_workers=2) as pool:
                outcomes = list(pool.map(set_color, ("emerald", "rose")))

            winners = [item for item in outcomes if item[1] == 200]
            losers = [item for item in outcomes if item[1] == 409]
            self.assertEqual(len(winners), 1, outcomes)
            self.assertEqual(len(losers), 1, outcomes)
            self._assert_conflict_409(losers[0][1], losers[0][2])
            self.assertEqual(self._get_note(nid)["color"], winners[0][0])

        # 5.2 tags: two-thread race (1x200, 1x409) + idempotent retry
        for trial in range(6):
            note = self._create_note(title=f"标签竞争_{trial}", content="正文", tags=["初稿"])
            nid = note["id"]
            barrier = threading.Barrier(2)

            def set_tags(target: list[str]) -> tuple[list[str], int, dict[str, Any]]:
                barrier.wait(timeout=10)
                st, body = self._patch_note(
                    nid, {"tags": target, "expected": {"tags": ["初稿"]}}
                )
                return target, st, body

            with ThreadPoolExecutor(max_workers=2) as pool:
                outcomes = list(pool.map(set_tags, (["方案A", "核心"], ["方案B"])))

            winners = [item for item in outcomes if item[1] == 200]
            losers = [item for item in outcomes if item[1] == 409]
            self.assertEqual(len(winners), 1, outcomes)
            self.assertEqual(len(losers), 1, outcomes)
            self._assert_conflict_409(losers[0][1], losers[0][2])
            self.assertEqual(self._get_note(nid)["tags"], winners[0][0])

            # Winner retry with stale expected passes idempotently.
            st_idem, body_idem = self._patch_note(
                nid, {"tags": winners[0][0], "expected": {"tags": ["初稿"]}}
            )
            self._assert_ok_200(st_idem, body_idem, "tags idempotent retry")

        # 5.3 pinned: conflict when expected != db and target != db; idempotent when target == db
        pnote = self._create_note(title="置顶状态测试", content="正文", pinned=False)
        pnid = pnote["id"]

        st1, body1 = self._patch_note(pnid, {"pinned": True, "expected": {"pinned": False}})
        self._assert_ok_200(st1, body1, "pin False -> True")
        self.assertTrue(self._get_note(pnid)["pinned"])

        # Target True == DB True with stale expected False -> idempotent 200.
        st_idem, body_idem = self._patch_note(pnid, {"pinned": True, "expected": {"pinned": False}})
        self._assert_ok_200(st_idem, body_idem, "pinned idempotent True")
        self.assertTrue(self._get_note(pnid)["pinned"])

        # Stale expected False != DB True and target False != DB True -> 409.
        st_conf1, body_conf1 = self._patch_note(
            pnid, {"pinned": False, "expected": {"pinned": False}}
        )
        self._assert_conflict_409(st_conf1, body_conf1, "pinned False conflict against DB True")
        self.assertTrue(self._get_note(pnid)["pinned"])

        # Valid unpin True -> False -> 200.
        st_unpin, body_unpin = self._patch_note(
            pnid, {"pinned": False, "expected": {"pinned": True}}
        )
        self._assert_ok_200(st_unpin, body_unpin, "unpin True -> False")
        self.assertFalse(self._get_note(pnid)["pinned"])

        # Stale expected True != DB False and target True != DB False -> 409.
        st_conf2, body_conf2 = self._patch_note(
            pnid, {"pinned": True, "expected": {"pinned": True}}
        )
        self._assert_conflict_409(st_conf2, body_conf2, "pinned True conflict against DB False")
        self.assertFalse(self._get_note(pnid)["pinned"])

        # 5.4 Disjoint metadata-vs-metadata concurrent merge: color vs (tags + pinned)
        mnote = self._create_note(
            title="元数据并发合并",
            content="正文不变",
            color="amber",
            tags=["旧标签"],
            pinned=False,
        )
        mnid = mnote["id"]
        barrier = threading.Barrier(2)

        def patch_color() -> tuple[int, dict[str, Any]]:
            barrier.wait(timeout=10)
            return self._patch_note(mnid, {"color": "sky", "expected": {"color": "amber"}})

        def patch_tags_pinned() -> tuple[int, dict[str, Any]]:
            barrier.wait(timeout=10)
            return self._patch_note(
                mnid,
                {
                    "tags": ["并发标签"],
                    "pinned": True,
                    "expected": {"tags": ["旧标签"], "pinned": False},
                },
            )

        with ThreadPoolExecutor(max_workers=2) as pool:
            fc = pool.submit(patch_color)
            ftp = pool.submit(patch_tags_pinned)
            self._assert_ok_200(*fc.result(), "disjoint color")
            self._assert_ok_200(*ftp.result(), "disjoint tags+pinned")

        merged = self._get_note(mnid)
        self.assertEqual(merged["color"], "sky")
        self.assertEqual(merged["tags"], ["并发标签"])
        self.assertTrue(merged["pinned"])
        self._assert_sqlite_and_fts_healthy()

    # ------------------------------------------------------------------
    # 6. 旧客户端兼容（不传 expected 沿用无条件 LWW；与新客户端互操作；原有 404/400 不退化）
    # ------------------------------------------------------------------

    def test_legacy_client_without_expected_remains_compatible_and_lww(self) -> None:
        note = self._create_note(
            title="旧客户端标题",
            content="初始正文 leg_init",
            color="amber",
            tags=["初始"],
            pinned=False,
        )
        nid = note["id"]

        # Legacy PATCH without expected updates unconditionally.
        st1, body1 = self._patch_note(nid, {"content": "旧客户端写入 leg_v2"})
        d1 = self._assert_ok_200(st1, body1, "legacy content update")
        self.assertEqual(d1["content"], "旧客户端写入 leg_v2")

        st2, body2 = self._patch_note(
            nid,
            {"title": "旧客户端新标题", "color": "sky", "tags": ["旧端标签"], "pinned": True},
        )
        d2 = self._assert_ok_200(st2, body2, "legacy metadata update")
        self.assertEqual(d2["title"], "旧客户端新标题")
        self.assertEqual(d2["color"], "sky")
        self.assertEqual(d2["tags"], ["旧端标签"])
        self.assertTrue(d2["pinned"])

        # New client holding stale pre-legacy content gets 409.
        st_new_conflict, body_new_conflict = self._patch_note(
            nid,
            {
                "content": "新客户端冲突正文",
                "expected": {"content": "初始正文 leg_init"},
            },
        )
        self._assert_conflict_409(
            st_new_conflict, body_new_conflict, "new client sees legacy overwrite as conflict"
        )

        # Legacy client can still overwrite after new-client activity without expected.
        st3, body3 = self._patch_note(nid, {"content": "旧客户端再次覆盖 leg_v3"})
        self._assert_ok_200(st3, body3, "legacy second overwrite")
        self.assertEqual(self._get_note(nid)["content"], "旧客户端再次覆盖 leg_v3")

        # Concurrent legacy writes without expected both succeed (LWW, no 409 regression).
        barrier = threading.Barrier(2)

        def legacy_race(idx: int) -> tuple[int, dict[str, Any]]:
            barrier.wait(timeout=10)
            return self._patch_note(nid, {"content": f"旧客户端并发 leg_race_{idx}"})

        with ThreadPoolExecutor(max_workers=2) as pool:
            race_results = list(pool.map(legacy_race, range(2)))

        for st, body in race_results:
            self._assert_ok_200(st, body, "legacy concurrent LWW")
        final = self._get_note(nid)
        self.assertIn(final["content"], ("旧客户端并发 leg_race_0", "旧客户端并发 leg_race_1"))

        # Existing 400 / 404 contracts remain intact when valid expected is supplied.
        st_blank, body_blank = self._patch_note(
            nid,
            {
                "title": "   ",
                "content": "   ",
                "expected": {"title": final["title"], "content": final["content"]},
            },
        )
        self.assertEqual(st_blank, 400, body_blank)
        self.assertIs(body_blank.get("ok"), False)
        self.assertEqual(self._get_note(nid)["content"], final["content"])

        st_missing, body_missing = self._patch_note(
            "note-does-not-exist",
            {"title": "新标题", "expected": {"title": "旧标题"}},
        )
        self.assertEqual(st_missing, 404, body_missing)
        self.assertIs(body_missing.get("ok"), False)

        # Soft-deleted note also returns 404 with valid expected.
        st_del, body_del = self._http_json("DELETE", f"/api/v1/workspace/notes/{nid}")
        self.assertEqual(st_del, 200, body_del)
        st_deleted_patch, body_deleted_patch = self._patch_note(
            nid,
            {"title": "已删笔记编辑", "expected": {"title": final["title"]}},
        )
        self.assertEqual(st_deleted_patch, 404, body_deleted_patch)
        self.assertIs(body_deleted_patch.get("ok"), False)
        self._assert_sqlite_and_fts_healthy()

    # ------------------------------------------------------------------
    # 7. 非法 expected 返回 4xx 且严格不改库
    # ------------------------------------------------------------------

    def test_invalid_expected_payloads_return_4xx_without_mutating_note(self) -> None:
        note = self._create_note(
            title="校验标题 val_init_title",
            content="校验正文 val_init_content",
            color="amber",
            tags=["校验标签"],
            pinned=False,
        )
        nid = note["id"]
        self._pin_updated_at(nid)
        before_row = self._read_note_row(nid)

        invalid_cases: list[tuple[str, dict[str, Any]]] = [
            (
                "missing_modified_field_in_expected",
                {
                    "title": "改标题",
                    "content": "改正文",
                    "expected": {"title": "校验标题 val_init_title"},
                },
            ),
            (
                "extra_unmodified_field_in_expected",
                {
                    "title": "改标题",
                    "expected": {
                        "title": "校验标题 val_init_title",
                        "content": "校验正文 val_init_content",
                    },
                },
            ),
            (
                "disjoint_field_in_expected",
                {
                    "title": "改标题",
                    "expected": {"content": "校验正文 val_init_content"},
                },
            ),
            (
                "empty_expected_object_with_modified_field",
                {
                    "title": "改标题",
                    "expected": {},
                },
            ),
            (
                "empty_expected_object_with_no_modified_fields",
                {
                    "expected": {},
                },
            ),
            (
                "non_empty_expected_with_no_modified_fields",
                {
                    "expected": {"title": "校验标题 val_init_title"},
                },
            ),
            (
                "explicit_null_expected",
                {
                    "title": "改标题",
                    "expected": None,
                },
            ),
            (
                "null_modified_field_with_expected",
                {
                    "title": "改标题",
                    "content": None,
                    "expected": {"title": "校验标题 val_init_title"},
                },
            ),
            (
                "unknown_field_in_expected",
                {
                    "title": "改标题",
                    "expected": {
                        "title": "校验标题 val_init_title",
                        "unknown_field": "x",
                    },
                },
            ),
            (
                "non_mutable_id_in_expected",
                {
                    "title": "改标题",
                    "expected": {
                        "title": "校验标题 val_init_title",
                        "id": nid,
                    },
                },
            ),
            (
                "non_mutable_updated_at_in_expected",
                {
                    "title": "改标题",
                    "expected": {
                        "title": "校验标题 val_init_title",
                        "updated_at": _SENTINEL_UPDATED_AT,
                    },
                },
            ),
            (
                "expected_is_string",
                {"title": "改标题", "expected": "not-an-object"},
            ),
            (
                "expected_is_list",
                {"title": "改标题", "expected": ["title"]},
            ),
            (
                "expected_is_int",
                {"title": "改标题", "expected": 123},
            ),
            (
                "expected_is_bool",
                {"title": "改标题", "expected": True},
            ),
            (
                "expected_title_is_null",
                {"title": "改标题", "expected": {"title": None}},
            ),
            (
                "expected_title_wrong_type",
                {"title": "改标题", "expected": {"title": 123}},
            ),
            (
                "expected_content_wrong_type",
                {"content": "改正文", "expected": {"content": ["not", "str"]}},
            ),
            (
                "expected_color_wrong_type",
                {"color": "sky", "expected": {"color": 123}},
            ),
            (
                "expected_color_invalid_enum",
                {"color": "sky", "expected": {"color": "purple"}},
            ),
            (
                "expected_tags_not_list",
                {"tags": ["新标签"], "expected": {"tags": "校验标签"}},
            ),
            (
                "expected_tags_non_string_item",
                {"tags": ["新标签"], "expected": {"tags": [123]}},
            ),
            (
                "expected_pinned_wrong_type",
                {"pinned": True, "expected": {"pinned": ["false"]}},
            ),
            (
                "expected_pinned_int_not_bool",
                {"pinned": True, "expected": {"pinned": 0}},
            ),
            (
                "expected_pinned_str_not_bool",
                {"pinned": True, "expected": {"pinned": "false"}},
            ),
        ]

        for label, payload in invalid_cases:
            with self.subTest(case=label):
                status, body = self._patch_note(nid, payload)
                self._assert_invalid_4xx(status, body, case_label := f"case={label}")
                self.assertEqual(
                    self._read_note_row(nid),
                    before_row,
                    f"{case_label}: invalid expected must not mutate standalone_notes",
                )

        # Confirm persisted state & FTS5 are untouched after all rejected invalid requests.
        saved = self._get_note(nid)
        self.assertEqual(saved["title"], "校验标题 val_init_title")
        self.assertEqual(saved["content"], "校验正文 val_init_content")
        self.assertEqual(saved["color"], "amber")
        self.assertEqual(saved["tags"], ["校验标签"])
        self.assertFalse(saved["pinned"])
        hits, degraded = self._search_note_ids("val_init_content")
        self.assertFalse(degraded)
        self.assertEqual(hits, [nid])
        self._assert_sqlite_and_fts_healthy()


if __name__ == "__main__":
    unittest.main()
