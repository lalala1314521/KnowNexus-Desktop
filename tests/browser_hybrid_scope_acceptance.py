"""Disposable loopback fixture for the frozen-source-scope browser acceptance.

The helper creates a new SQLite database and synthetic source records only.
It refuses an existing fixture path, disables dotenv before importing the app,
blanks provider/search credentials, and blocks all non-loopback socket connects.
Only the final answer-model boundary is replaced; source, scope, SQL retrieval,
jobs, and citation assembly continue through the product implementation.
"""

from __future__ import annotations

import argparse
import asyncio
from datetime import datetime, timedelta, timezone
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import socket
import sys
import threading
import time
from typing import Any


TARGET_TERM = "scopeTargetProofQuartz734"
ARCHIVE_TITLE = "Synthetic archive after freeze"
DELETE_TITLE = "Synthetic deleted member after freeze"
PENDING_MARKER = "pendingScopeSwitchLapis"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, help="new disposable directory for the fixture")
    parser.add_argument("--port", required=True, type=int, help="dedicated loopback port, never 5187")
    parser.add_argument(
        "--scope-delay-ms",
        type=int,
        default=2200,
        help="delay the next scope creation request (0–20000 ms)",
    )
    parsed = parser.parse_args()
    if not 0 <= parsed.scope_delay_ms <= 20000:
        parser.error("--scope-delay-ms must be between 0 and 20000")
    return parsed


def configure_isolation(root: Path) -> None:
    if root.exists():
        raise SystemExit(f"refusing to read or overwrite an existing fixture directory: {root}")
    if not (1024 < args.port < 65536) or args.port == 5187:
        raise SystemExit("port must be an isolated unprivileged port other than 5187")
    root.mkdir(parents=True, exist_ok=False)
    database_path = root / "synthetic-hybrid-scope.db"
    objects_path = root / "source_objects"
    if database_path.exists() or objects_path.exists():
        raise SystemExit("refusing an existing database or source_objects directory")
    objects_path.mkdir()

    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["DATABASE_PATH"] = str(database_path)
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
    os.environ["OPEN_METEO_MODE"] = "offline"
    for key in (
        "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY", "GEMINI_API_KEY", "TAVILY_API_KEY", "SERPAPI_API_KEY",
        "BRAVE_SEARCH_API_KEY", "BING_SEARCH_API_KEY", "OPEN_METEO_API_KEY", "MODEL_VAULT_KEY",
    ):
        os.environ[key] = ""

    import dotenv

    dotenv.load_dotenv = lambda *a, **k: False  # type: ignore[assignment]

    original_connect = socket.socket.connect

    def loopback_only_connect(sock: socket.socket, address: Any) -> Any:
        host = address[0] if isinstance(address, tuple) and address else address
        host_text = str(host).strip("[]").lower()
        if host_text == "localhost":
            return original_connect(sock, address)
        try:
            is_loopback = ipaddress.ip_address(host_text).is_loopback
        except ValueError as exc:
            raise OSError(f"synthetic fixture blocks hostname without DNS lookup: {host}") from exc
        if not is_loopback:
            raise OSError(f"synthetic fixture blocks non-loopback network: {host}")
        return original_connect(sock, address)

    socket.socket.connect = loopback_only_connect  # type: ignore[assignment]


def sha256(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


class BrowserAcceptanceMiddleware:
    def __init__(self, app: Any, root: Path, state: dict[str, Any], state_lock: threading.Lock):
        self.app = app
        self.root = root
        self.state = state
        self.state_lock = state_lock

    def flush(self) -> None:
        snapshot = dict(self.state)
        path = self.root / "server-observations.json"
        temp = path.with_suffix(".json.tmp")
        temp.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
        temp.replace(path)

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        method = scope.get("method", "")
        path = scope.get("path", "")
        query = scope.get("query_string", b"").decode("latin1")
        timestamp = datetime.now(timezone.utc).isoformat()

        if method == "GET" and path == "/api/v1/ask/scopes/preview":
            with self.state_lock:
                fail = self.state["preview_failures_remaining"] > 0
                if fail:
                    self.state["preview_failures_remaining"] -= 1
                    self.state["events"].append({"at": timestamp, "method": method, "path": path, "injected": "one-time preview 503"})
                    self.flush()
            if fail:
                body = json.dumps({"ok": False, "data": None, "error": "Synthetic preview failure; retry is available."}).encode()
                await send({"type": "http.response.start", "status": 503, "headers": [(b"content-type", b"application/json; charset=utf-8"), (b"content-length", str(len(body)).encode())]})
                await send({"type": "http.response.body", "body": body})
                return

        if method == "POST" and path == "/api/v1/ask/scopes":
            with self.state_lock:
                delay_ms = self.state["scope_delay_next_ms"]
                if self.state["ask_model_in_progress"]:
                    delay_ms = max(delay_ms, self.state["scope_delay_during_pending_ask_ms"])
                self.state["scope_delay_next_ms"] = 0
                if delay_ms:
                    self.state["events"].append({"at": timestamp, "method": method, "path": path, "injected_delay_ms": delay_ms, "query": query})
                    self.flush()
            if delay_ms:
                await asyncio.sleep(delay_ms / 1000)

        request_body: list[bytes] = []

        async def capture_receive() -> dict[str, Any]:
            message = await receive()
            if message.get("type") == "http.request":
                request_body.append(message.get("body", b""))
            return message

        await self.app(scope, capture_receive, send)

        payload: dict[str, Any] = {}
        if request_body:
            try:
                payload = json.loads(b"".join(request_body).decode("utf-8"))
            except Exception:
                payload = {"body_parse_error": True}

        if path.startswith("/api/v1/"):
            event: dict[str, Any] = {"at": timestamp, "method": method, "path": path}
            if path == "/api/v1/ask/async":
                event["ask_payload"] = {
                    "question": payload.get("question"),
                    "thread_id": payload.get("thread_id"),
                    "source_scope_id": payload.get("source_scope_id"),
                    "source_version_ids": payload.get("source_version_ids"),
                    "web_search_enabled": payload.get("web_search_enabled"),
                }
            with self.state_lock:
                self.state["events"].append(event)
                self.flush()


args = parse_args()
fixture_root = Path(args.root).resolve()
configure_isolation(fixture_root)
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import config  # noqa: E402
from app.memory.database import get_connection, init_db  # noqa: E402
from app.memory.repos.source_scope_repo import _latest_version_rows  # noqa: E402
from app.services import knowledge, source_index, source_storage  # noqa: E402
from app.services.source_storage import persist_source  # noqa: E402
from app.web.server import app  # noqa: E402

config.DATABASE_PATH = str(fixture_root / "synthetic-hybrid-scope.db")
init_db()

# Keep fixture seeding small and deterministic: all source and lexical-index
# persistence uses the real service and only synthetic text records.
original_index_ready = source_storage._index_ready_source_version
source_storage._index_ready_source_version = lambda _version: None
seeded: list[dict[str, Any]] = []

target_content = (
    "Synthetic scope acceptance source.\n\n"
    f"The verified answer marker is {TARGET_TERM}. This exact sentence proves "
    "that a source beyond the first 200 list entries was retrieved from the "
    "server-frozen all-latest scope and cited from its immutable version."
)
target = persist_source(
    source_type="text", source_name="Synthetic scope target outside 200",
    title="Synthetic scope target outside 200", content=target_content,
    parse_status="ready",
)
seeded.append({"kind": "target", "source": target["source"], "version": target["version"]})

archive_record: dict[str, Any] | None = None
delete_record: dict[str, Any] | None = None
for index in range(300):
    if index == 10:
        title = ARCHIVE_TITLE
    elif index == 11:
        title = DELETE_TITLE
    else:
        title = f"Synthetic frozen scope source {index + 1:03d}"
    stored = persist_source(
        source_type="text", source_name=title, title=title,
        content=f"Synthetic scope filler {index + 1:03d}. No answer marker is present.",
        parse_status="ready",
    )
    item = {"kind": "filler", "source": stored["source"], "version": stored["version"]}
    seeded.append(item)
    if title == ARCHIVE_TITLE:
        archive_record = item
    elif title == DELETE_TITLE:
        delete_record = item

source_storage._index_ready_source_version = original_index_ready
target_index = source_index.ensure_source_index(target["version"]["id"], force=True)
if target_index.get("status") != "ready":
    raise RuntimeError(f"synthetic target did not receive a real source index: {target_index!r}")
for row in seeded:
    if row["version"]["id"] == target["version"]["id"]:
        continue
    indexed = source_index.ensure_source_index(row["version"]["id"], force=True)
    if indexed.get("status") != "ready":
        raise RuntimeError(f"synthetic source index failed for {row['source']['title']}: {indexed!r}")

# The product source list sorts by updated_at DESC. Make the target the oldest
# row, then independently verify its real repository position is >= 200.
conn = get_connection()
try:
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    for index, row in enumerate(seeded):
        stamp = base + timedelta(seconds=index)
        conn.execute("UPDATE source_documents SET updated_at = ? WHERE id = ?", (stamp.isoformat(), row["source"]["id"]))
    conn.commit()
    ordered = _latest_version_rows(conn)
    conn.commit()
finally:
    conn.close()

conn = get_connection()
try:
    source_rows = conn.execute("SELECT id, title FROM source_documents ORDER BY updated_at DESC").fetchall()
    source_ids = [str(row["id"]) for row in source_rows]
    target_position = source_ids.index(str(target["source"]["id"]))
    if len(source_ids) != 301 or target_position < 200:
        raise RuntimeError(f"source order fixture is invalid: count={len(source_ids)} target_position={target_position}")
    target_versions = conn.execute(
        "SELECT COUNT(*) FROM source_index_states state JOIN source_index_generations generation ON generation.id = state.active_generation_id WHERE state.source_version_id = ? AND generation.status = 'ready'",
        (target["version"]["id"],),
    ).fetchone()[0]
    all_index_ready = conn.execute(
        """SELECT COUNT(*) FROM source_versions version
           JOIN source_index_states state ON state.source_version_id = version.id
           JOIN source_index_generations generation ON generation.id = state.active_generation_id
           WHERE generation.status = 'ready'"""
    ).fetchone()[0]
finally:
    conn.close()
if int(target_versions) != 1 or int(all_index_ready) != 301:
    raise RuntimeError(f"index readiness mismatch target={target_versions} all={all_index_ready}")

vault_dir = fixture_root / "post-freeze-vault"
vault_dir.mkdir()
(vault_dir / "Synthetic Post Freeze Import.md").write_text(
    "# Synthetic Post Freeze Import\n\nThis synthetic file is imported after a frozen scope is opened. "
    "It must not enter the saved token.\n", encoding="utf-8"
)

state_lock = threading.Lock()
state: dict[str, Any] = {
    "synthetic_data_only": True,
    "dotenv_disabled_before_imports": True,
    "provider_and_search_keys_blank": True,
    "embedding_provider": "ngram",
    "loopback_only_socket_guard": True,
    "database_path": str(fixture_root / "synthetic-hybrid-scope.db"),
    "source_objects_path": str(fixture_root / "source_objects"),
    "port": args.port,
    "preview_failures_remaining": 1,
    "scope_delay_next_ms": args.scope_delay_ms,
    "scope_delay_during_pending_ask_ms": 3500,
    "ask_model_in_progress": False,
    "events": [],
    "model_calls": [],
    "target_context_excerpt": None,
}
state_lock = threading.Lock()


def flush_observations() -> None:
    snapshot = dict(state)
    path = fixture_root / "server-observations.json"
    temp = path.with_suffix(".json.tmp")
    temp.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
    temp.replace(path)

original_ask_llm = knowledge.ask_llm


def synthetic_final_ask_llm(question: str, context: str, conversation_context: str = "", check_active=None) -> str:
    call = {
        "question": question,
        "target_term_present": TARGET_TERM in context,
        "context_sha256": sha256(context.encode("utf-8")),
        "context_excerpt": context[:1600],
        "pending_marker": PENDING_MARKER in question,
    }
    with state_lock:
        state["model_calls"].append(call)
        if TARGET_TERM in context:
            state["target_context_excerpt"] = call["context_excerpt"]
        if PENDING_MARKER in question:
            state["ask_model_in_progress"] = True
        flush_observations()
    if PENDING_MARKER in question:
        try:
            time.sleep(12)
            if check_active:
                check_active()
        finally:
            with state_lock:
                state["ask_model_in_progress"] = False
                flush_observations()
    return "合成离线回答：请核对本轮引用中的固定资料版本与原文片段。"


knowledge.ask_llm = synthetic_final_ask_llm
app.add_middleware(
    BrowserAcceptanceMiddleware,
    root=fixture_root,
    state=state,
    state_lock=state_lock,
)

fixture = {
    "url": f"http://127.0.0.1:{args.port}",
    "database_path": str(fixture_root / "synthetic-hybrid-scope.db"),
    "source_objects_path": str(fixture_root / "source_objects"),
    "source_count": 301,
    "index_ready_count": 301,
    "target": {
        "source_id": target["source"]["id"],
        "source_version_id": target["version"]["id"],
        "title": target["source"]["title"],
        "position_in_sources_order": target_position,
        "term": TARGET_TERM,
        "content": target_content,
        "index_chunk_count": target_index.get("chunk_count"),
    },
    "archive_member": {"source_id": archive_record["source"]["id"], "title": ARCHIVE_TITLE},
    "delete_member": {"source_id": delete_record["source"]["id"], "source_version_id": delete_record["version"]["id"], "title": DELETE_TITLE},
    "post_freeze_import_directory": str(vault_dir),
    "pending_question_marker": PENDING_MARKER,
    "synthetic_only": True,
    "final_model_boundary_mocked": True,
    "actual_source_scope_ask_apis": True,
}
(fixture_root / "fixture.json").write_text(json.dumps(fixture, ensure_ascii=False, indent=2), encoding="utf-8")
print("BROWSER_FIXTURE=" + json.dumps(fixture, ensure_ascii=False), flush=True)

import uvicorn  # noqa: E402

try:
    uvicorn.run(app, host="127.0.0.1", port=args.port, reload=False, log_level="warning", access_log=False)
finally:
    flush_observations()
