"""Disposable, loopback-only browser fixture for source-index UI acceptance.

This helper never loads the repository .env. It seeds only synthetic source
versions in an explicit temporary SQLite database and runs the app on a caller
selected localhost port. Faults are injected only into this process so the UI
can exercise GET retry, failed rebuild, and late-response guards.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path
import sys
from urllib.parse import unquote


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, help="new disposable directory for synthetic SQLite state")
    parser.add_argument("--port", required=True, type=int, help="isolated loopback port; never 5187")
    return parser.parse_args()


def _configure_isolation(root: Path) -> None:
    root.mkdir(parents=True, exist_ok=True)
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["DATABASE_PATH"] = str(root / "synthetic-source-index.db")
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "0"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "0"
    os.environ["OPEN_METEO_MODE"] = "offline"
    for key in (
        "DEEPSEEK_API_KEY",
        "MOONSHOT_API_KEY",
        "MODEL_VAULT_KEY",
        "TAVILY_API_KEY",
        "OPEN_METEO_API_KEY",
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
    ):
        os.environ[key] = ""

    # The application imports load_dotenv from this module. Replace it before
    # importing application code so this run cannot read the repository .env.
    import dotenv

    dotenv.load_dotenv = lambda *args, **kwargs: False  # type: ignore[assignment]


def main() -> int:
    args = _parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    root = Path(args.root).resolve()
    if not (1024 < args.port < 65536) or args.port == 5187:
        raise SystemExit("port must be an isolated unprivileged port other than 5187")
    _configure_isolation(root)

    # Executing this file by path puts tests/ at sys.path[0]; make the
    # repository package import explicit without relying on PYTHONPATH.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

    database_path = root / "synthetic-source-index.db"
    if database_path.exists():
        raise SystemExit(f"refusing to read or overwrite an existing fixture database: {database_path}")

    from fastapi.responses import JSONResponse
    from app.config import config
    from app.memory.database import init_db
    from app.services import knowledge, source_index
    from app.services.source_storage import persist_source
    from app.web.server import app

    config.DATABASE_PATH = str(database_path)
    init_db()

    # The source contains an emoji before the citation target to verify that
    # Python codepoint offsets survive the actual browser mark rendering.
    citation_term = "citationmarkbasalt730"
    citation_text = (
        "Synthetic source prefix 😀 remains before the exact cited phrase.\n\n"
        f"The verifiable source text is {citation_term} and this is its evidence sentence."
    )
    citation_v1 = persist_source(
        source_type="text",
        source_name="Browser citation synthetic",
        title="Browser citation synthetic",
        content="Earlier version contains only previous-synthetic-olive-218.",
        parse_status="ready",
    )
    citation_v2 = persist_source(
        source_type="text",
        source_name="Browser citation synthetic",
        title="Browser citation synthetic",
        content=citation_text,
        parse_status="ready",
    )
    citation_source_id = citation_v2["source"]["id"]
    citation_version_id = citation_v2["version"]["id"]
    citation_hit = source_index.search_source_index_chunks(
        citation_term, source_version_ids=[citation_version_id]
    )[0]
    citation_start = citation_text.index(citation_term)
    citation_end = citation_start + len(citation_term)

    retry = persist_source(
        source_type="text",
        source_name="Browser status retry synthetic",
        title="Browser status retry synthetic",
        content="Status retry fixture has retrievable text retrycrystal619.",
        parse_status="ready",
    )
    retry_source_id = retry["source"]["id"]
    retry_version_id = retry["version"]["id"]

    failure = persist_source(
        source_type="text",
        source_name="Browser failed rebuild synthetic",
        title="Browser failed rebuild synthetic",
        content="Keep the old active source citation failoldactivecopper481.",
        parse_status="ready",
    )
    failure_source_id = failure["source"]["id"]
    failure_version_id = failure["version"]["id"]

    # Force one real index-builder error before serving, preserving the old
    # active generation. A second one is armed for the UI's POST rebuild.
    original_chunk_content = source_index._chunk_content
    app.state.browser_acceptance_fail_next_chunk = False

    def synthetic_failure_chunker(content: str, generation_id: str) -> list[dict]:
        if app.state.browser_acceptance_fail_next_chunk:
            app.state.browser_acceptance_fail_next_chunk = False
            raise RuntimeError("Synthetic browser acceptance rebuild failure")
        return original_chunk_content(content, generation_id)

    source_index._chunk_content = synthetic_failure_chunker
    app.state.browser_acceptance_fail_next_chunk = True
    failure_state = source_index.ensure_source_index(failure_version_id, force=True)
    if failure_state.get("status") != "failed" or not failure_state.get("active_matches_current"):
        raise RuntimeError(f"failed-rebuild fixture did not preserve an active index: {failure_state!r}")
    app.state.browser_acceptance_fail_next_chunk = True

    # Ask requests use the real retrieval/context assembly and only replace
    # the model boundary. The synthetic answer does not contact any provider.
    app.state.browser_acceptance_model_calls = []

    def synthetic_ask_model(question: str, context: str, conversation_context: str = "", check_active=None) -> str:
        app.state.browser_acceptance_model_calls.append({
            "question": question,
            "context_contains_term": citation_term in context,
            "context_excerpt": context[:1200],
        })
        return "合成离线回答：请点击下方引用，核对对应资料版本与原文片段。"

    knowledge.ask_llm = synthetic_ask_model

    app.state.browser_acceptance = {
        "root": str(root),
        "port": args.port,
        "source_ids": {
            "citation": citation_source_id,
            "status_retry": retry_source_id,
            "failed_rebuild": failure_source_id,
        },
        "version_ids": {
            "citation_v1": citation_v1["version"]["id"],
            "citation_v2": citation_version_id,
            "status_retry": retry_version_id,
            "failed_rebuild": failure_version_id,
        },
        "citation": {
            "term": citation_term,
            "chunk_id": citation_hit["id"],
            "char_start": citation_start,
            "char_end": citation_end,
            "expected_partial_mark": citation_term,
            "python_codepoint_length": len(citation_text),
            "text": citation_text,
        },
        "initial_fail_status_get_version_id": retry_version_id,
        "initial_fail_status_get_count": 1,
        "fail_rebuild_source_id": failure_source_id,
        "fail_rebuild_version_id": failure_version_id,
        "events": [],
        "delay_status_version_id": None,
        "delay_status_count": 0,
        "delay_status_ms": 0,
    }

    def status_ids(path: str) -> tuple[str | None, str | None] | None:
        parts = [unquote(part) for part in path.strip("/").split("/")]
        if len(parts) == 7 and parts[:2] == ["api", "v1"] and parts[2] == "sources" and parts[4] == "versions" and parts[6] == "index":
            return parts[3], parts[5]
        if len(parts) == 8 and parts[:2] == ["api", "v1"] and parts[2] == "sources" and parts[4] == "versions" and parts[6:] == ["index", "rebuild"]:
            return parts[3], parts[5]
        return None

    @app.middleware("http")
    async def synthetic_browser_faults(request, call_next):
        fixture = app.state.browser_acceptance
        path = request.url.path
        if path == "/__browser_acceptance__/info" and request.method == "GET":
            return JSONResponse({
                "fixture": {key: value for key, value in fixture.items() if key not in {"root", "events"}},
                "events": fixture["events"],
                "model_calls": app.state.browser_acceptance_model_calls,
            })
        if path == "/__browser_acceptance__/arm-delay" and request.method == "GET":
            fixture["delay_status_version_id"] = request.query_params.get("version_id")
            fixture["delay_status_count"] = 1
            fixture["delay_status_ms"] = min(8000, max(0, int(request.query_params.get("ms", "2500"))))
            return JSONResponse({"armed": True, "version_id": fixture["delay_status_version_id"], "delay_ms": fixture["delay_status_ms"]})

        parsed = status_ids(path)
        event = {"method": request.method, "path": path}
        fixture["events"].append(event)
        if parsed:
            source_id, version_id = parsed
            if request.method == "GET" and version_id == fixture["initial_fail_status_get_version_id"] and fixture["initial_fail_status_get_count"]:
                fixture["initial_fail_status_get_count"] -= 1
                event["synthetic_fault"] = "one-time status GET failure"
                return JSONResponse(status_code=503, content={"ok": False, "data": None, "error": "Synthetic status read failure"})
            if request.method == "GET" and version_id == fixture["delay_status_version_id"] and fixture["delay_status_count"]:
                fixture["delay_status_count"] -= 1
                delay_ms = fixture["delay_status_ms"]
                event["synthetic_delay_ms"] = delay_ms
                await asyncio.sleep(delay_ms / 1000)
            if request.method == "POST" and source_id == fixture["fail_rebuild_source_id"] and version_id == fixture["fail_rebuild_version_id"]:
                app.state.browser_acceptance_fail_next_chunk = True
                event["synthetic_fault"] = "one-time chunk-builder failure"
        return await call_next(request)

    manifest = {
        "url": f"http://127.0.0.1:{args.port}",
        "source_ids": app.state.browser_acceptance["source_ids"],
        "version_ids": app.state.browser_acceptance["version_ids"],
        "citation": app.state.browser_acceptance["citation"],
        "failed_rebuild_initial_state": failure_state,
        "synthetic_data_only": True,
        "dotenv_loaded": False,
        "database_path": config.DATABASE_PATH,
        "llm_boundary_mocked": True,
    }
    (root / "fixture.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("BROWSER_FIXTURE=" + json.dumps(manifest, ensure_ascii=False), flush=True)

    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="warning", access_log=False)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
