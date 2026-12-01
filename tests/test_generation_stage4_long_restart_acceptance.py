"""独立验收持久生成任务的硬中断与多章节续跑。

本模块只用新建的合成 SQLite、子进程和受管临时目录。应用代码仅在导入
现有隔离 helper 并安装模型/网络守卫之后加载。测试覆盖真实 job factory、
LangGraph、核心保存、dispatcher、phase receipt 和显式 resume 路由。
"""

from __future__ import annotations

import importlib.util
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import stat
import sys
import tempfile
import threading
import time
import traceback
import unittest
import uuid
from contextlib import closing
from datetime import datetime, timezone


_REPO_ROOT = Path(__file__).resolve().parents[1]
_HELPER_PATH = _REPO_ROOT / "tests" / "test_generation_stage4_restart_acceptance.py"
_HELPER_SPEC = importlib.util.spec_from_file_location(
    "_stage4_long_restart_existing_isolation_helpers", _HELPER_PATH,
)
if _HELPER_SPEC is None or _HELPER_SPEC.loader is None:
    raise RuntimeError("could not load the existing isolated restart helpers")
_HELPERS = importlib.util.module_from_spec(_HELPER_SPEC)
sys.modules[_HELPER_SPEC.name] = _HELPERS
_HELPER_SPEC.loader.exec_module(_HELPERS)

_KEY_NAMES = _HELPERS._KEY_NAMES
_FORBIDDEN_IMPORTS = _HELPERS._FORBIDDEN_IMPORTS
_GUARD_COUNTS = _HELPERS._GUARD_COUNTS


def _require_isolated_process(db_path: Path, runtime_dir: Path) -> None:
    if not db_path.is_absolute() or not runtime_dir.is_absolute():
        raise ValueError("child database and runtime paths must be absolute")
    if not db_path.parent.is_dir() or not runtime_dir.is_dir():
        raise ValueError("child database parent and runtime must already exist")
    os.environ.update({
        "DATABASE_PATH": str(db_path),
        "TEMP": str(runtime_dir),
        "TMP": str(runtime_dir),
        "PYTHON_DOTENV_DISABLED": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
        "EMBEDDING_PROVIDER": "ngram",
        "SEMANTIC_ALIGN_ENABLED": "0",
        "CONCEPT_LLM_DISAMBIGUATION": "0",
        "HF_HUB_OFFLINE": "1",
        "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
        "TRANSFORMERS_OFFLINE": "1",
    })
    for key in _KEY_NAMES:
        os.environ[key] = ""
    loaded = _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
    if loaded:
        raise AssertionError(
            f"provider/model module imported before isolation: {sorted(loaded)}"
        )


def _phase_rows(db_path: Path, job_id: str) -> list[dict]:
    return _HELPERS._query_rows(
        db_path,
        """SELECT graph_id, phase_key, version, input_sha256, status, result_json,
                  attempt
           FROM generation_job_phases WHERE job_id = ?
           ORDER BY graph_id, phase_key, version, input_sha256""",
        (job_id,),
    )


def _phase_statuses(rows: list[dict]) -> dict[tuple[str, str], str]:
    statuses: dict[tuple[str, str], str] = {}
    for row in rows:
        key = (str(row["graph_id"]), str(row["phase_key"]))
        if key in statuses:
            raise AssertionError(f"duplicate durable phase receipt: {key}")
        statuses[key] = str(row["status"])
    return statuses


def _phase_receipts_for_graphs(rows: list[dict], graph_ids: set[str], keys: set[str]) -> list[dict]:
    return [
        {key: row[key] for key in (
            "graph_id", "phase_key", "version", "input_sha256", "status",
            "result_json", "attempt",
        )}
        for row in rows
        if row["graph_id"] in graph_ids and row["phase_key"] in keys
    ]


def _effects_for_graphs(db_path: Path, graph_ids: list[str]) -> dict[str, dict]:
    return {graph_id: _HELPERS._effect_snapshot(db_path, graph_id) for graph_id in graph_ids}


def _synthetic_long_source(run_tag: str) -> tuple[str, list[dict]]:
    preface = f"隔离长文重启验收 {run_tag}。以下两章是固定原创测试内容。\n\n"
    chapter_texts = [
        (
            f"第一章 {run_tag}：系统保存核心图谱后，逐个核验每个概念的来源片段。"
            "章节范围必须与原文的 Python 字符位置一致。"
        ),
        (
            f"第二章 {run_tag}：任务进程中断后，只恢复尚未完成的阶段。"
            "已完成的对齐、记忆和来源位置应保持不变。"
        ),
    ]
    content = preface + "\n\n".join(chapter_texts)
    payloads: list[dict] = []
    for index, chapter_text in enumerate(chapter_texts, start=1):
        start = content.index(chapter_text)
        end = start + len(chapter_text)
        node = {
            "id": f"l-chapter-{index}",
            "label": f"{run_tag} 第{index}章概念",
            "note": f"根据第{index}章固定合成正文保存的概念。",
            "node_type": "concept",
            "order_index": 0,
            "evidence": [{"quote": chapter_text[:56]}],
        }
        payloads.append({
            "title": f"{run_tag} 第{index}章",
            "text": chapter_text,
            "char_start": start,
            "char_end": end,
            "mermaid": f"graph TD\n    C{index}[Chapter {index}]",
            "markdown": f"# Chapter {index}\n\n{chapter_text}",
            "knowledge_contract": {
                "schema_version": "knowledge-contract/v1",
                "main_question": f"第{index}章的核心内容是什么？",
                "key_points": ["保留章节的来源定位"],
                "nodes": [node],
                "relations": [],
                "sources": [],
            },
        })
    return content, payloads


def _synthetic_long_fields(content: str, run_tag: str) -> dict:
    _, chapters = _synthetic_long_source(run_tag)
    root_node = {
        "id": "l-root-node",
        "label": f"{run_tag} 全书主线",
        "note": "将两章作为一个不可变核心保存，并逐阶段续跑。",
        "node_type": "concept",
        "order_index": 0,
        "evidence": [{"quote": content[:56]}],
    }
    return {
        "graph_mermaid": "graph TD\n    R[Long restart root]",
        "graph_markdown": f"# {run_tag} 长文主线\n\n{content[:240]}",
        "node_payloads": json.dumps([root_node], ensure_ascii=False),
        "knowledge_contract": {
            "schema_version": "knowledge-contract/v1",
            "main_question": "两章合起来说明了什么？",
            "key_points": ["核心图谱先保存", "章节来源位置可核验"],
            "nodes": [root_node],
            "relations": [],
            "sources": [],
            "quality_issues": [],
        },
        "long_text_tier": "L",
        "long_text_chunks": [],
        "chapter_payloads": chapters,
        "long_text_report": {
            "tier": "L", "chapters": len(chapters),
            "total_chapters": len(chapters), "chunks": 0,
        },
    }


def _install_quiz_receipt_failure(db_path: Path) -> None:
    trigger_name = "stage4_long_restart_fail_quiz_receipt"
    with closing(sqlite3.connect(str(db_path), timeout=10.0)) as conn:
        conn.execute(f"DROP TRIGGER IF EXISTS {trigger_name}")
        conn.execute(
            f"""CREATE TRIGGER {trigger_name}
                BEFORE UPDATE OF status ON generation_job_phases
                WHEN OLD.phase_key = 'quiz' AND NEW.status = 'done'
                BEGIN SELECT RAISE(ABORT, 'stage4 long restart injected quiz receipt failure'); END"""
        )
        conn.commit()


def _child_hard_initial(
    db_path: Path, runtime_dir: Path, marker_path: Path, run_tag: str,
) -> None:
    _require_isolated_process(db_path, runtime_dir)
    _HELPERS._configure_child(db_path)
    from app.graph import agent
    from app.services import generation_postprocess, graph_generation, jobs
    from app.web.routers import graphs
    from app.web.schemas import GenerateRequest
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    if jobs._workers_started:
        raise AssertionError("hard-restart fixture expected workers to start only after profiling was armed")
    if not ("graph_generation", 1) in jobs._runner_factories:
        raise AssertionError("real graph-generation factory was not registered")

    model_calls = {"generate_fields": 0, "agent_invoke": 0}

    def synthetic_fields(content: str, **_kwargs):
        model_calls["generate_fields"] += 1
        return _HELPERS._synthetic_generated_fields(content, run_tag)

    graph_generation.generate_graph_fields = synthetic_fields
    agent.get_llm = lambda *_args, **_kwargs: _HELPERS._SyntheticToolLLM(model_calls)

    target_code = generation_postprocess._run_memory.__code__
    parked = threading.Event()
    captured = threading.Event()
    callback_lock = threading.Lock()

    def after_real_memory_return(frame, event, value):
        if event != "return" or frame.f_code is not target_code:
            return
        if not isinstance(value, dict) or value.get("phase_key") != "memory" or value.get("status") != "done":
            return
        if not callback_lock.acquire(blocking=False):
            return
        try:
            local_job = frame.f_locals.get("job")
            graph_id = str((local_job or {}).get("persisted_graph_id") or "")
            job_id = str((local_job or {}).get("id") or "")
            if not graph_id or not job_id:
                raise AssertionError("committed memory return had no persisted job/core identity")
            phase = _HELPERS._query_rows(
                db_path,
                """SELECT graph_id, phase_key, status, input_sha256, result_json, attempt
                   FROM generation_job_phases
                   WHERE job_id = ? AND graph_id = ? AND phase_key = 'memory'""",
                (job_id, graph_id),
            )
            job_rows = _HELPERS._query_rows(
                db_path,
                """SELECT status, attempt, persisted_graph_id, save_completed,
                          lease_expires_at
                   FROM generation_jobs WHERE job_id = ?""",
                (job_id,),
            )
            mapping = _HELPERS._query_rows(
                db_path,
                "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
                (job_id,),
            )
            core_facts = _HELPERS._query_rows(
                db_path,
                "SELECT manifest_sha256 FROM generation_job_core_facts WHERE job_id = ?",
                (job_id,),
            )
            effects = _HELPERS._effect_snapshot(db_path, graph_id)
            if len(phase) != 1 or phase[0]["status"] != "done":
                raise AssertionError("memory phase receipt was not committed before _run_memory returned")
            if not effects["memory_rows"]:
                raise AssertionError("memory snapshot was not committed before _run_memory returned")
            if not effects["alignment_rows"]:
                raise AssertionError("completed alignment had no durable mention rows before _run_memory returned")
            if len(job_rows) != 1 or job_rows[0]["status"] != "running":
                raise AssertionError("test must interrupt the still-running parent attempt after memory commit")
            if not job_rows[0]["save_completed"] or job_rows[0]["persisted_graph_id"] != graph_id:
                raise AssertionError("core save/mapping was not durable before the memory receipt")
            if mapping != [{"graph_id": graph_id}] or len(core_facts) != 1:
                raise AssertionError("atomic core manifest/map was not durable before the memory receipt")
            _HELPERS._write_json(marker_path, {
                "status": "committed_memory_phase_observed",
                "job_id": job_id,
                "graph_id": graph_id,
                "attempt": int(job_rows[0]["attempt"]),
                "lease_expires_at": job_rows[0]["lease_expires_at"],
                "core_manifest_sha256": core_facts[0]["manifest_sha256"],
                "memory_phase_rows": phase,
                "memory_snapshot_count": len(effects["memory_rows"]),
                "alignment_mention_count": len(effects["alignment_rows"]),
                "model_calls_before_interrupt": dict(model_calls),
                "hook": "threading.setprofile on original _run_memory.__code__ return",
                "generation_postprocess_source_sha256": _HELPERS._digest_file(
                    _REPO_ROOT / "app" / "services" / "generation_postprocess.py"
                ),
            })
            captured.set()
            # The real _run_memory has already returned after closing its DB
            # transaction. Park only this worker so the parent can hard-kill the
            # process with a durable receipt and no fabricated commit.
            parked.wait(240.0)
        finally:
            callback_lock.release()

    threading.setprofile(after_real_memory_return)
    api = FastAPI()
    api.include_router(graphs.router)
    request = GenerateRequest(
        content=(
            f"Synthetic hard-restart evidence {run_tag}. The core graph is committed, "
            "then the real memory phase receipt is committed before process termination."
        ),
        auto_link=False,
        web_search_enabled=False,
        learning_goal="stage4 isolated hard process restart",
    )
    with TestClient(api) as client:
        response = client.post("/graphs/generate/async", json=request.model_dump(mode="json"))
        if response.status_code != 200:
            raise AssertionError(f"initial async generate returned HTTP {response.status_code}")
        print(json.dumps({
            "event": "persisted_generation_submitted",
            "job_id": response.json()["data"]["id"],
        }, sort_keys=True), flush=True)
        if not captured.wait(240.0):
            raise TimeoutError("real _run_memory success return was not observed before the guard timeout")
        # Keep the process and TestClient lifespan alive while the actual
        # generation worker is parked inside the profile return callback.
        threading.Event().wait(240.0)
    raise AssertionError("parent did not terminate the parked hard-restart child")


def _child_long_initial(
    db_path: Path, runtime_dir: Path, result_path: Path, run_tag: str,
) -> dict:
    _require_isolated_process(db_path, runtime_dir)
    _HELPERS._configure_child(db_path)
    from app.graph import agent
    from app.memory.repos.generation_phase_repo import build_post_plan, list_phases, verify_core_manifest
    from app.memory import repository
    from app.services import graph_generation, generation_postprocess, jobs
    from app.web.routers import graphs
    from app.web.schemas import GenerateRequest
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    _install_quiz_receipt_failure(db_path)
    content, chapter_payloads = _synthetic_long_source(run_tag)
    model_calls = {"generate_fields": 0, "agent_invoke": 0}

    def synthetic_fields(_content: str, **_kwargs):
        if _content != content:
            raise AssertionError("synthetic L-tier fields received unexpected source text")
        model_calls["generate_fields"] += 1
        return _synthetic_long_fields(content, run_tag)

    graph_generation.generate_graph_fields = synthetic_fields
    agent.get_llm = lambda *_args, **_kwargs: _HELPERS._SyntheticToolLLM(model_calls)
    api = FastAPI()
    api.include_router(graphs.router)
    request = GenerateRequest(
        content=content,
        auto_link=False,
        web_search_enabled=False,
        learning_goal="stage4 isolated L-tier post-save restart",
    )
    with TestClient(api) as client:
        response = client.post("/graphs/generate/async", json=request.model_dump(mode="json"))
        if response.status_code != 200:
            raise AssertionError(f"initial L-tier async generate returned HTTP {response.status_code}")
        job_id = str(response.json()["data"]["id"])
        snapshot = _HELPERS._wait_terminal(jobs, job_id)
    if snapshot.get("status") != "error" or not snapshot.get("core_saved"):
        raise AssertionError("L-tier initial process did not preserve its core at the quiz receipt failure")
    graph_id = str(snapshot.get("persisted_graph_id") or "")
    if not graph_id:
        raise AssertionError("L-tier job has no trusted persisted root graph ID")
    verified = verify_core_manifest(job_id, path=str(db_path))
    manifest = verified["manifest"]
    plan = build_post_plan(manifest)
    graph_ids = [str(item["id"]) for item in manifest["graphs"]]
    chapter_ids = [str(item) for item in manifest["chapter_graph_ids"]]
    if manifest.get("root_graph_id") != graph_id or len(chapter_ids) != 2:
        raise AssertionError("L-tier core manifest must contain a root plus two saved chapters")
    if graph_ids != [graph_id, *chapter_ids]:
        raise AssertionError("L-tier manifest members/order differ from its root and chapter IDs")
    if any(item.get("phase_key") == "auto_link" for item in plan):
        raise AssertionError("auto_link=false unexpectedly entered the persisted post-save plan")
    if [item["phase_key"] for item in plan].count("alignment") != 3:
        raise AssertionError("L-tier plan must align root and each of its two chapters")
    if plan[-1] != {"graph_id": graph_id, "phase_key": "quiz", "version": 1}:
        raise AssertionError("root quiz is not the final planned post-save phase")
    if plan[-2] != {"graph_id": graph_id, "phase_key": "memory", "version": 1}:
        raise AssertionError("root memory phase does not precede the final root quiz phase")

    phase_data = list_phases(job_id, str(db_path))
    statuses = {(str(row["graph_id"]), str(row["phase_key"])): str(row["status"]) for row in phase_data}
    expected_alignment = {(item, "alignment"): "done" for item in graph_ids}
    expected = {
        **expected_alignment,
        (graph_id, "memory"): "done",
        (graph_id, "quiz"): "failed",
    }
    if statuses != expected:
        raise AssertionError(f"L-tier pre-resume phase receipts do not match the real plan: {statuses}")
    if len(_HELPERS._query_rows(
        db_path, "SELECT id FROM quiz_questions WHERE graph_id = ?", (graph_id,),
    )):
        raise AssertionError("quiz rows escaped the injected receipt transaction rollback")
    if len(_HELPERS._query_rows(
        db_path, "SELECT id FROM review_progress WHERE graph_id = ?", (graph_id,),
    )):
        raise AssertionError("review rows escaped the injected receipt transaction rollback")

    _HELPERS._wait_queue_idle(jobs)
    from app.web import dependencies

    _HELPERS._close_graph_checkpointer(dependencies)
    root_nodes = repository.get_nodes(graph_id)
    from app.services.graph_management import _quiz_for_node

    planned_quiz_nodes, quiz_plan_digests = generation_postprocess._compile_quiz_plan(
        root_nodes, _quiz_for_node,
    )
    if len(planned_quiz_nodes) != 1:
        raise AssertionError("the synthetic L root contract must produce one actual planned quiz node")
    spans = []
    for chapter in chapter_payloads:
        spans.append({
            "title": chapter["title"],
            "char_start": chapter["char_start"],
            "char_end": chapter["char_end"],
            "text_sha256": __import__("hashlib").sha256(chapter["text"].encode("utf-8")).hexdigest(),
        })
    trigger_exists = bool(_HELPERS._query_rows(
        db_path,
        "SELECT name FROM sqlite_master WHERE type='trigger' AND name = ?",
        ("stage4_long_restart_fail_quiz_receipt",),
    ))
    if not trigger_exists:
        raise AssertionError("L-tier crash fixture lost its owned quiz receipt trigger")
    return {
        "process": "L-tier-initial",
        "job_status": snapshot["status"],
        "job_id": job_id,
        "graph_id": graph_id,
        "attempt": snapshot.get("attempt"),
        "core_saved": snapshot.get("core_saved"),
        "core_manifest_sha256": verified["manifest_sha256"],
        "manifest_graph_ids": graph_ids,
        "chapter_graph_ids": chapter_ids,
        "chapter_spans": spans,
        "phase_plan": plan,
        "phase_rows": _phase_rows(db_path, job_id),
        "phase_statuses": {f"{key[0]}:{key[1]}": value for key, value in statuses.items()},
        "effects_by_graph": _effects_for_graphs(db_path, graph_ids),
        "quiz_expected_node_count_from_root_plan": len(planned_quiz_nodes),
        "quiz_expected_node_ids_from_root_plan": [str(node["id"]) for node in planned_quiz_nodes],
        "quiz_plan_digests": quiz_plan_digests,
        "model_boundary_calls": model_calls,
        "trigger_present": trigger_exists,
        "guard_counts": dict(_GUARD_COUNTS),
        "forbidden_modules_loaded": sorted(
            _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        ),
    }


def _child_resume(
    db_path: Path,
    runtime_dir: Path,
    result_path: Path,
    job_id: str,
    graph_id: str,
    expected_manifest_sha256: str,
    expected_pre_resume_status: str,
) -> dict:
    _require_isolated_process(db_path, runtime_dir)
    _HELPERS._configure_child(db_path)
    from app.graph import agent
    from app.memory.repos.generation_phase_repo import build_post_plan, list_phases, verify_core_manifest
    from app.memory import repository
    from app.services import graph_generation, generation_postprocess, jobs
    from app.web.routers import graphs
    from app.web.schemas import ResumeRequest
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    if ("graph_generation", 1) not in jobs._resume_factories:
        raise AssertionError("fresh process did not register production graph_generation/v1 resume factory")
    if job_id in jobs._jobs:
        raise AssertionError("fresh process unexpectedly retained prior in-memory generation state")
    before = jobs.get_job(job_id)
    if (
        not before
        or before.get("status") != expected_pre_resume_status
        or not before.get("core_saved")
        or before.get("persisted_graph_id") != graph_id
    ):
        raise AssertionError("fresh process could not read the expected durable interrupted/error core")

    model_calls = {"generate_fields": 0, "agent_get_llm": 0}

    def forbidden_generation(*_args, **_kwargs):
        model_calls["generate_fields"] += 1
        raise AssertionError("post-save resume re-entered graph-field generation")

    def forbidden_model_getter(*_args, **_kwargs):
        model_calls["agent_get_llm"] += 1
        raise AssertionError("post-save resume requested an agent/model provider")

    graph_generation.generate_graph_fields = forbidden_generation
    agent.get_llm = forbidden_model_getter
    api = FastAPI()
    api.include_router(graphs.router)
    request_id = f"long-restart-{uuid.uuid4().hex[:20]}"
    with TestClient(api) as client:
        response = client.post(
            f"/jobs/{job_id}/resume",
            json=ResumeRequest(graph_id=graph_id, request_id=request_id).model_dump(mode="json"),
        )
        if response.status_code != 200 or not response.json().get("data"):
            raise AssertionError(f"explicit fresh-process resume returned HTTP {response.status_code}")
        final = _HELPERS._wait_terminal(jobs, job_id)
    if final.get("status") != "done" or final.get("attempt") != 2:
        raise AssertionError("fresh-process post-save attempt did not finish as attempt 2")
    if final.get("persisted_graph_id") != graph_id:
        raise AssertionError("explicit resume changed the immutable persisted root graph ID")
    if final.get("result", {}).get("complete") is not True:
        raise AssertionError("job status done did not preserve an explicitly complete postprocess result")
    if model_calls != {"generate_fields": 0, "agent_get_llm": 0}:
        raise AssertionError(f"explicit post-save resume crossed a generation/model boundary: {model_calls}")

    verified = verify_core_manifest(job_id, path=str(db_path))
    manifest = verified["manifest"]
    if verified["manifest_sha256"] != expected_manifest_sha256:
        raise AssertionError("core manifest digest changed across explicit process restart")
    graph_ids = [str(item["id"]) for item in manifest["graphs"]]
    if manifest.get("root_graph_id") != graph_id or not graph_ids or graph_ids[0] != graph_id:
        raise AssertionError("resumed core manifest does not retain the original root/member identity")
    plan = build_post_plan(manifest)
    if manifest.get("post_options", {}).get("auto_link") is not False:
        raise AssertionError("test payload did not preserve the explicit auto_link=false option")
    if any(item.get("phase_key") == "auto_link" for item in plan):
        raise AssertionError("auto_link=false phase unexpectedly ran during resume")
    if plan[-1] != {"graph_id": graph_id, "phase_key": "quiz", "version": 1}:
        raise AssertionError("root quiz was not the last actual persisted phase in the resume plan")

    phase_rows = _phase_rows(db_path, job_id)
    statuses = _phase_statuses(phase_rows)
    expected_statuses = {(str(item["graph_id"]), str(item["phase_key"])): "done" for item in plan}
    if statuses != expected_statuses:
        raise AssertionError(f"resumed receipts do not match the actual plan: {statuses}")
    attempts = _HELPERS._query_rows(
        db_path,
        "SELECT attempt, mode, request_id, phase_plan_json FROM generation_job_attempts WHERE job_id = ? ORDER BY attempt",
        (job_id,),
    )
    if len(attempts) != 2 or attempts[1]["mode"] != "post_save" or attempts[1]["request_id"] != request_id:
        raise AssertionError("fresh-process resume did not persist one explicit post_save request attempt")
    persisted_plan = json.loads(attempts[1]["phase_plan_json"])
    if persisted_plan != plan:
        raise AssertionError("attempt phase plan differs from the verified manifest's production plan")

    effects = _effects_for_graphs(db_path, graph_ids)
    root_nodes = repository.get_nodes(graph_id)
    from app.services.graph_management import _quiz_for_node

    planned_quiz_nodes, quiz_plan_digests = generation_postprocess._compile_quiz_plan(
        root_nodes, _quiz_for_node,
    )
    if len(planned_quiz_nodes) != 1:
        raise AssertionError("the synthetic L root contract must produce one actual planned quiz node")
    root_effects = effects[graph_id]
    quiz_receipts = [
        json.loads(row["result_json"])
        for row in phase_rows
        if row["graph_id"] == graph_id and row["phase_key"] == "quiz" and row["status"] == "done"
    ]
    if len(quiz_receipts) != 1:
        raise AssertionError("expected exactly one completed root quiz receipt for the real plan")
    quiz_result = quiz_receipts[0]
    if quiz_result.get("prepared_count") != len(planned_quiz_nodes):
        raise AssertionError("quiz receipt count is not derived from the saved root-node plan")
    if quiz_result.get("created_count") != len(root_effects["quiz_rows"]):
        raise AssertionError("quiz side effects differ from the phase receipt's actual created count")
    if len(root_effects["review_rows"]) != len(root_effects["quiz_rows"]):
        raise AssertionError("root review rows do not match created quiz rows")
    review_quiz_ids = {row.get("quiz_id") for row in root_effects["review_rows"]}
    quiz_ids = {row.get("id") for row in root_effects["quiz_rows"]}
    if review_quiz_ids != quiz_ids:
        raise AssertionError("root review records do not point to the generated quiz identities")
    if root_effects["history_rows"]:
        raise AssertionError("a newly generated quiz should not manufacture review answer history")
    if any(effects[item]["quiz_rows"] or effects[item]["review_rows"] for item in graph_ids[1:]):
        raise AssertionError("the real post-save plan generated chapter quizzes outside its root quiz phase")

    _HELPERS._wait_queue_idle(jobs)
    from app.web import dependencies

    _HELPERS._close_graph_checkpointer(dependencies)
    return {
        "process": "fresh-process-resume",
        "pre_resume_status": before.get("status"),
        "job_status": final["status"],
        "job_id": job_id,
        "graph_id": graph_id,
        "attempt": final.get("attempt"),
        "attempt_mode": final.get("attempt_mode"),
        "request_id": request_id,
        "core_manifest_sha256": verified["manifest_sha256"],
        "manifest_graph_ids": graph_ids,
        "chapter_graph_ids": list(manifest["chapter_graph_ids"]),
        "phase_plan": plan,
        "phase_rows": phase_rows,
        "phase_statuses": {f"{key[0]}:{key[1]}": value for key, value in statuses.items()},
        "attempt_rows": attempts,
        "model_boundary_calls": model_calls,
        "effects_by_graph": effects,
        "quiz_expected_node_count_from_root_plan": len(planned_quiz_nodes),
        "quiz_expected_node_ids_from_root_plan": [str(node["id"]) for node in planned_quiz_nodes],
        "quiz_plan_digests": quiz_plan_digests,
        "guard_counts": dict(_GUARD_COUNTS),
        "forbidden_modules_loaded": sorted(
            _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        ),
    }


def _child_cli() -> int:
    if len(sys.argv) < 2:
        return 2
    mode = sys.argv[1]
    result_path: Path | None = None
    payload: dict = {"mode": mode, "status": "failed"}
    try:
        if mode == "--child-hard-initial" and len(sys.argv) == 6:
            _child_hard_initial(
                Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]), sys.argv[5],
            )
            raise AssertionError("hard child returned without an external process kill")
        if mode == "--child-long-initial" and len(sys.argv) == 6:
            result_path = Path(sys.argv[4])
            payload.update(_child_long_initial(
                Path(sys.argv[2]), Path(sys.argv[3]), result_path, sys.argv[5],
            ))
        elif mode == "--child-resume" and len(sys.argv) == 9:
            result_path = Path(sys.argv[4])
            payload.update(_child_resume(
                Path(sys.argv[2]), Path(sys.argv[3]), result_path,
                sys.argv[5], sys.argv[6], sys.argv[7], sys.argv[8],
            ))
        else:
            raise ValueError("invalid stage4 long-restart child arguments")
        payload["status"] = "completed"
    except BaseException as exc:
        payload["status"] = "failed"
        payload["exception"] = "".join(
            traceback.format_exception(type(exc), exc, exc.__traceback__)
        )
    finally:
        payload["finished_at_utc"] = datetime.now(timezone.utc).isoformat()
        payload["guard_counts"] = dict(_GUARD_COUNTS)
        payload["forbidden_modules_loaded"] = sorted(
            _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        )
        if result_path is not None and result_path.is_absolute() and result_path.parent.is_dir():
            _HELPERS._write_json(result_path, payload)
    return 0 if payload["status"] == "completed" else 1


class GenerationStage4LongRestartAcceptanceTests(unittest.TestCase):
    """Two real fresh-process acceptance cases: hard S and normal L resume."""

    @classmethod
    def setUpClass(cls):
        loaded = _FORBIDDEN_IMPORTS.intersection(name.split(".", 1)[0] for name in sys.modules)
        if loaded:
            raise AssertionError(f"provider/model imports preceded test isolation: {sorted(loaded)}")

    @classmethod
    def tearDownClass(cls):
        _HELPERS._restore_guards()

    def setUp(self):
        configured_root = os.environ.get("STAGE4_LONG_RESTART_ROOT")
        if configured_root:
            lexical_root = Path(configured_root)
            if not lexical_root.is_absolute():
                raise AssertionError("runner root must be an absolute path")
            if lexical_root.is_symlink():
                raise AssertionError("runner root must not be a symlink")
            reparse_flag = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
            if getattr(lexical_root.lstat(), "st_file_attributes", 0) & reparse_flag:
                raise AssertionError("runner root must not be a symlink or reparse point")
            run_root = lexical_root.resolve(strict=True)
            temp_root = Path(tempfile.gettempdir()).resolve(strict=True)
            if run_root.parent != temp_root:
                raise AssertionError("runner root must be an exclusive direct child of the OS TEMP")
            self.case_root = run_root / self._testMethodName
            self.case_root.mkdir()
            self._case_temporary = None
        else:
            self._case_temporary = tempfile.TemporaryDirectory(prefix="stage4-long-restart-")
            self.case_root = Path(self._case_temporary.name).resolve()
        self.logs = self.case_root / "child-logs"
        self.logs.mkdir()
        self.runtime = tempfile.TemporaryDirectory(prefix="runtime-", dir=str(self.case_root))
        self.runtime_root = Path(self.runtime.name).resolve()
        self.db_path = self.runtime_root / "isolated-generation.sqlite3"
        self.children: list[subprocess.Popen] = []
        self.process_paths: dict[int, tuple[Path, Path]] = {}
        self.preserved = False

    def tearDown(self):
        live_children = []
        for child in self.children:
            if child.poll() is None:
                child.terminate()
                try:
                    child.wait(timeout=8.0)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait(timeout=8.0)
            if child.poll() is None:
                live_children.append(child.pid)
        if live_children:
            self.preserved = True
            self.runtime._finalizer.detach()
            if self._case_temporary is not None:
                self._case_temporary._finalizer.detach()
            raise AssertionError(f"owned child remains alive; retained under {self.case_root}")
        if self.preserved:
            self.runtime._finalizer.detach()
            if self._case_temporary is not None:
                self._case_temporary._finalizer.detach()
            return
        try:
            self.runtime.cleanup()
        except Exception as exc:
            self.runtime._finalizer.detach()
            if self._case_temporary is not None:
                self._case_temporary._finalizer.detach()
            raise AssertionError("owned runtime cleanup failed; artifacts retained") from exc
        if self.runtime_root.exists():
            self.runtime._finalizer.detach()
            if self._case_temporary is not None:
                self._case_temporary._finalizer.detach()
            raise AssertionError(f"owned runtime remains after children exited: {self.runtime_root}")
        if self._case_temporary is not None:
            self._case_temporary._finalizer.detach()

    def _start_child(self, mode: str, *args: str, runtime_name: str) -> tuple[subprocess.Popen, Path, Path]:
        runtime_dir = self.runtime_root / runtime_name
        runtime_dir.mkdir()
        stdout_path = self.logs / f"{runtime_name}-stdout.bin"
        stderr_path = self.logs / f"{runtime_name}-stderr.bin"
        env = _HELPERS._safe_child_environment(self.db_path, runtime_dir)
        env["PYTHONNOUSERSITE"] = "1"
        env["STAGE4_LONG_RESTART_CHILD"] = "1"
        command = [
            sys.executable, "-B", str(Path(__file__).resolve()), mode,
            str(self.db_path), str(runtime_dir), *args,
        ]
        with stdout_path.open("xb") as stdout, stderr_path.open("xb") as stderr:
            child = subprocess.Popen(
                command,
                cwd=str(_REPO_ROOT),
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=stdout,
                stderr=stderr,
                close_fds=True,
            )
        self.children.append(child)
        self.process_paths[child.pid] = (stdout_path, stderr_path)
        return child, stdout_path, stderr_path

    def _run_child(self, mode: str, *args: str, runtime_name: str, timeout: float = 120.0) -> dict:
        result_path = self.case_root / f"{runtime_name}-result.json"
        child, stdout_path, stderr_path = self._start_child(
            mode, str(result_path), *args, runtime_name=runtime_name,
        )
        try:
            return_code = child.wait(timeout=timeout)
        except subprocess.TimeoutExpired as exc:
            self.preserved = True
            child.terminate()
            try:
                child.wait(timeout=8.0)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait(timeout=8.0)
            raise AssertionError(
                f"{mode} child timed out; stdout={stdout_path}; stderr={stderr_path}; "
                f"result={result_path}"
            ) from exc
        if return_code != 0 or not result_path.is_file():
            self.preserved = True
            raise AssertionError(
                f"{mode} child exited {return_code}; stdout={stdout_path}; "
                f"stderr={stderr_path}; result={result_path}"
            )
        result = json.loads(result_path.read_text(encoding="utf-8"))
        if result.get("status") != "completed":
            self.preserved = True
            raise AssertionError(f"{mode} child result failed; see {result_path}")
        result["exit_code"] = return_code
        result["stdout_path"] = str(stdout_path)
        result["stderr_path"] = str(stderr_path)
        result["stdout_sha256"] = _HELPERS._digest_file(stdout_path)
        result["stderr_sha256"] = _HELPERS._digest_file(stderr_path)
        return result

    def _wait_for_marker(self, child: subprocess.Popen, marker_path: Path, timeout: float = 120.0) -> dict:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if marker_path.is_file():
                return json.loads(marker_path.read_text(encoding="utf-8"))
            if child.poll() is not None:
                stdout_path, stderr_path = self.process_paths[child.pid]
                self.preserved = True
                raise AssertionError(
                    f"hard-initial child exited {child.returncode} before committed-memory marker; "
                    f"stdout={stdout_path}; stderr={stderr_path}"
                )
            time.sleep(0.025)
        self.preserved = True
        stdout_path, stderr_path = self.process_paths[child.pid]
        raise TimeoutError(
            f"committed-memory marker not written within {timeout}s; "
            f"stdout={stdout_path}; stderr={stderr_path}"
        )

    def _terminate_owned_child(self, child: subprocess.Popen, timeout: float = 8.0) -> int:
        if child.poll() is None:
            child.terminate()
            try:
                child.wait(timeout=timeout)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait(timeout=timeout)
        if child.returncode is None:
            raise AssertionError("owned child termination did not produce an actual exit code")
        return int(child.returncode)

    def test_s_hard_termination_after_committed_memory_resumes_without_replaying_done_phases(self):
        try:
            run_tag = uuid.uuid4().hex[:12]
            marker_path = self.case_root / "committed-memory-marker.json"
            if marker_path.exists():
                raise AssertionError("hard-resume marker path must be new")
            child, stdout_path, stderr_path = self._start_child(
                "--child-hard-initial", str(marker_path), run_tag,
                runtime_name="s-hard-process-a",
            )
            marker = self._wait_for_marker(child, marker_path)
            self.assertEqual(marker.get("status"), "committed_memory_phase_observed")
            self.assertEqual(marker.get("attempt"), 1)
            self.assertEqual(marker.get("memory_snapshot_count"), 1)
            self.assertGreater(marker.get("alignment_mention_count", 0), 0)
            observed_model_calls = marker.get("model_calls_before_interrupt", {})
            self.assertEqual(observed_model_calls.get("generate_fields"), 1)
            self.assertGreaterEqual(observed_model_calls.get("agent_invoke", 0), 1)
            self.assertTrue(child.poll() is None, "worker must remain parked after durable memory commit")
            job_id = str(marker["job_id"])
            graph_id = str(marker["graph_id"])
            before_phases = _phase_rows(self.db_path, job_id)
            before_effects = _effects_for_graphs(self.db_path, [graph_id])
            before_done_rows = _phase_receipts_for_graphs(
                before_phases, {graph_id}, {"alignment", "memory"},
            )
            self.assertEqual(len(before_done_rows), 2)
            self.assertGreater(len(before_effects[graph_id]["alignment_rows"]), 0)
            self.assertGreater(len(before_effects[graph_id]["memory_rows"]), 0)
            self.assertEqual(before_effects[graph_id]["history_rows"], [])
            self.assertEqual(_phase_statuses(before_phases), {
                (graph_id, "alignment"): "done",
                (graph_id, "memory"): "done",
            })
            hard_exit = self._terminate_owned_child(child)
            self.assertNotEqual(hard_exit, 0, "process A must be genuinely hard-terminated, not exit normally")

            expired_at = time.time() - 1.0
            with closing(sqlite3.connect(str(self.db_path), timeout=10.0)) as conn:
                changed = conn.execute(
                    "UPDATE generation_jobs SET lease_expires_at = ? "
                    "WHERE job_id = ? AND status = 'running' AND attempt = 1",
                    (expired_at, job_id),
                ).rowcount
                conn.commit()
                remaining = conn.execute(
                    "SELECT status, attempt, lease_expires_at, persisted_graph_id, save_completed "
                    "FROM generation_jobs WHERE job_id = ?",
                    (job_id,),
                ).fetchone()
            self.assertEqual(changed, 1, "fixture must expire exactly the interrupted owner lease")
            self.assertIsNotNone(remaining)
            self.assertEqual(tuple(remaining[:2]), ("running", 1))
            self.assertLessEqual(float(remaining[2]), time.time())
            self.assertEqual(remaining[3], graph_id)
            self.assertEqual(remaining[4], 1)

            resumed = self._run_child(
                "--child-resume",
                job_id,
                graph_id,
                str(marker["core_manifest_sha256"]),
                "interrupted",
                runtime_name="s-hard-process-b",
            )
            self.assertEqual(resumed["pre_resume_status"], "interrupted")
            self.assertEqual(resumed["job_status"], "done")
            self.assertEqual(resumed["attempt"], 2)
            self.assertEqual(resumed["attempt_mode"], "post_save")
            self.assertEqual(resumed["core_manifest_sha256"], marker["core_manifest_sha256"])
            self.assertEqual(resumed["manifest_graph_ids"], [graph_id])
            self.assertEqual(resumed["model_boundary_calls"], {
                "generate_fields": 0, "agent_get_llm": 0,
            })
            self.assertEqual(
                _phase_receipts_for_graphs(resumed["phase_rows"], {graph_id}, {"alignment", "memory"}),
                before_done_rows,
                "resume must leave already-committed alignment and memory receipts byte-identical",
            )
            self.assertEqual(resumed["effects_by_graph"][graph_id]["alignment_rows"],
                             before_effects[graph_id]["alignment_rows"])
            self.assertEqual(resumed["effects_by_graph"][graph_id]["memory_rows"],
                             before_effects[graph_id]["memory_rows"])
            self.assertEqual(len(resumed["effects_by_graph"][graph_id]["quiz_rows"]), 1)
            self.assertEqual(len(resumed["effects_by_graph"][graph_id]["review_rows"]), 1)
            self.assertEqual(resumed["effects_by_graph"][graph_id]["history_rows"], [])
            self._assert_guards_clean(resumed)
            summary = {
                "schema": "stage4-long-restart-acceptance/v1",
                "case": "s_hard_termination_after_committed_memory",
                "status": "assertions_passed_pending_owned_temp_cleanup",
                "job_id": job_id,
                "graph_id": graph_id,
                "memory_return_hook": marker,
                "hard_termination_exit_code": hard_exit,
                "lease_expired_by_test_fixture": {
                    "rows_updated": changed, "lease_expires_at": expired_at,
                },
                "before_resume_phase_rows": before_phases,
                "before_resume_effects": before_effects,
                "resume_process": resumed,
                "child_logs": {"stdout": str(stdout_path), "stderr": str(stderr_path)},
                "guards_in_parent": dict(_GUARD_COUNTS),
                "runtime_path": str(self.runtime_root),
            }
            _HELPERS._write_json(self.case_root / "case-result.json", summary)
        except BaseException:
            self.preserved = True
            raise

    def test_l_root_and_two_chapters_resume_from_actual_manifest_plan(self):
        try:
            run_tag = uuid.uuid4().hex[:12]
            initial = self._run_child(
                "--child-long-initial", run_tag,
                runtime_name="l-normal-process-a",
            )
            self.assertEqual(initial["status"], "completed")
            self.assertEqual(initial["job_status"], "error")
            self.assertTrue(initial["core_saved"])
            graph_id = initial["graph_id"]
            job_id = initial["job_id"]
            chapter_ids = initial["chapter_graph_ids"]
            graph_ids = initial["manifest_graph_ids"]
            self.assertEqual(len(chapter_ids), 2)
            self.assertEqual(graph_ids, [graph_id, *chapter_ids])
            self.assertEqual(len(initial["phase_plan"]), len(graph_ids) + 2)
            self.assertEqual(
                [row["graph_id"] for row in initial["phase_plan"] if row["phase_key"] == "alignment"],
                graph_ids,
            )
            self.assertEqual(initial["phase_plan"][-1], {
                "graph_id": graph_id, "phase_key": "quiz", "version": 1,
            })
            self.assertNotIn("auto_link", [row["phase_key"] for row in initial["phase_plan"]])
            self.assertEqual(
                {key: value for key, value in initial["phase_statuses"].items()},
                {
                    **{f"{item}:alignment": "done" for item in graph_ids},
                    f"{graph_id}:memory": "done",
                    f"{graph_id}:quiz": "failed",
                },
            )
            self.assertTrue(initial["trigger_present"])
            for graph_id_item, effects in initial["effects_by_graph"].items():
                self.assertEqual(effects["quiz_rows"], [], graph_id_item)
                self.assertEqual(effects["review_rows"], [], graph_id_item)

            expected_content, expected_chapters = _synthetic_long_source(run_tag)
            self._assert_chapter_spans(graph_ids, chapter_ids, expected_content, expected_chapters)
            before_phases = _phase_rows(self.db_path, job_id)
            before_alignment_memory_receipts = _phase_receipts_for_graphs(
                before_phases, set(graph_ids), {"alignment", "memory"},
            )
            self.assertEqual(len(before_alignment_memory_receipts), len(graph_ids) + 1)
            before_effects = _effects_for_graphs(self.db_path, graph_ids)
            for graph_id_item in graph_ids:
                self.assertGreater(
                    len(before_effects[graph_id_item]["alignment_rows"]), 0,
                    f"completed alignment for {graph_id_item} must have durable effects",
                )
                self.assertEqual(
                    before_effects[graph_id_item]["history_rows"], [],
                    "fresh synthetic L acceptance starts without review-answer history",
                )
            self.assertGreater(len(before_effects[graph_id]["memory_rows"]), 0)
            with closing(sqlite3.connect(str(self.db_path), timeout=10.0)) as conn:
                trigger_rows = conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='trigger' AND name = ?",
                    ("stage4_long_restart_fail_quiz_receipt",),
                ).fetchall()
                self.assertEqual(len(trigger_rows), 1)
                conn.execute("DROP TRIGGER stage4_long_restart_fail_quiz_receipt")
                conn.commit()

            resumed = self._run_child(
                "--child-resume",
                job_id,
                graph_id,
                str(initial["core_manifest_sha256"]),
                "error",
                runtime_name="l-normal-process-b",
            )
            self.assertEqual(resumed["job_status"], "done")
            self.assertEqual(resumed["core_manifest_sha256"], initial["core_manifest_sha256"])
            self.assertEqual(resumed["manifest_graph_ids"], graph_ids)
            self.assertEqual(resumed["chapter_graph_ids"], chapter_ids)
            self.assertEqual(resumed["model_boundary_calls"], {
                "generate_fields": 0, "agent_get_llm": 0,
            })
            self.assertEqual(
                _phase_receipts_for_graphs(resumed["phase_rows"], set(graph_ids), {"alignment", "memory"}),
                before_alignment_memory_receipts,
                "resume must preserve every completed per-member alignment and root memory receipt",
            )
            for graph_id_item in graph_ids:
                self.assertEqual(
                    resumed["effects_by_graph"][graph_id_item]["alignment_rows"],
                    before_effects[graph_id_item]["alignment_rows"],
                    f"completed alignment side effects changed for core member {graph_id_item}",
                )
            self.assertEqual(
                resumed["effects_by_graph"][graph_id]["memory_rows"],
                before_effects[graph_id]["memory_rows"],
                "completed root memory snapshot was duplicated or modified",
            )
            planned_quizzes = int(resumed["quiz_expected_node_count_from_root_plan"])
            planned_quiz_ids = resumed["quiz_expected_node_ids_from_root_plan"]
            self.assertGreater(planned_quizzes, 0)
            self.assertEqual(planned_quizzes, len(planned_quiz_ids))
            self.assertEqual(planned_quizzes, 1, "the synthetic root contract contains exactly one quiz-eligible node")
            self.assertEqual(len(resumed["effects_by_graph"][graph_id]["quiz_rows"]), planned_quizzes)
            self.assertEqual(len(resumed["effects_by_graph"][graph_id]["review_rows"]), planned_quizzes)
            self.assertEqual(resumed["effects_by_graph"][graph_id]["history_rows"], [])
            for graph_id_item in graph_ids:
                self.assertEqual(
                    resumed["effects_by_graph"][graph_id_item]["history_rows"],
                    before_effects[graph_id_item]["history_rows"],
                    "resume must not create or alter review-answer history",
                )
            for chapter_id in chapter_ids:
                self.assertEqual(resumed["effects_by_graph"][chapter_id]["quiz_rows"], [])
                self.assertEqual(resumed["effects_by_graph"][chapter_id]["review_rows"], [])
            self._assert_guards_clean(initial)
            self._assert_guards_clean(resumed)
            summary = {
                "schema": "stage4-long-restart-acceptance/v1",
                "case": "l_root_plus_two_chapters_normal_exit_then_resume",
                "status": "assertions_passed_pending_owned_temp_cleanup",
                "job_id": job_id,
                "graph_id": graph_id,
                "chapter_graph_ids": chapter_ids,
                "chapter_spans": initial["chapter_spans"],
                "initial_process": initial,
                "before_resume_phase_rows": before_phases,
                "before_resume_effects": before_effects,
                "resume_process": resumed,
                "guards_in_parent": dict(_GUARD_COUNTS),
                "runtime_path": str(self.runtime_root),
                "fixture_limitation": (
                    "chapter spans were generated and checked with exact Python-string slices; "
                    "this does not validate or repair legacy chunk offsets"
                ),
            }
            _HELPERS._write_json(self.case_root / "case-result.json", summary)
        except BaseException:
            self.preserved = True
            raise

    def _assert_chapter_spans(
        self,
        graph_ids: list[str],
        chapter_ids: list[str],
        content: str,
        expected_chapters: list[dict],
    ) -> None:
        self.assertEqual(len(chapter_ids), 2)
        self.assertEqual(len(expected_chapters), 2)
        sql = """SELECT child.id, child.parent_graph_id, child.raw_content,
                        span.source_version_id, span.char_start, span.char_end,
                        parent.source_id, parent.source_version_id AS parent_version_id,
                        parent.raw_content AS parent_raw_content, version.parsed_content
                 FROM knowledge_graphs AS child
                 JOIN knowledge_graphs AS parent ON parent.id = child.parent_graph_id
                 LEFT JOIN graph_source_spans AS span ON span.graph_id = child.id
                 LEFT JOIN source_versions AS version
                   ON version.id = parent.source_version_id AND version.source_id = parent.source_id
                 WHERE child.id IN (?, ?) ORDER BY span.char_start"""
        with closing(sqlite3.connect(str(self.db_path), timeout=10.0)) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(sql, tuple(chapter_ids)).fetchall()
        self.assertEqual(len(rows), 2)
        self.assertTrue(Path(self.db_path).is_file())
        self.assertEqual(rows[0]["id"], chapter_ids[0])
        self.assertEqual(rows[1]["id"], chapter_ids[1])
        self.assertEqual(rows[0]["parent_graph_id"], graph_ids[0])
        self.assertEqual(rows[1]["parent_graph_id"], graph_ids[0])
        self.assertEqual(rows[0]["parent_raw_content"], content)
        self.assertEqual(rows[0]["parsed_content"], content)
        for row, expected in zip(rows, expected_chapters, strict=True):
            start = int(row["char_start"])
            end = int(row["char_end"])
            self.assertEqual(row["source_version_id"], row["parent_version_id"])
            self.assertEqual(start, expected["char_start"])
            self.assertEqual(end, expected["char_end"])
            self.assertEqual(row["parsed_content"][start:end], row["raw_content"])
            self.assertEqual(row["raw_content"], expected["text"])
            self.assertEqual(content[start:end], expected["text"])

    def _assert_guards_clean(self, child_result: dict) -> None:
        self.assertEqual(child_result["guard_counts"], {
            "nonloopback_socket": 0, "nonloopback_dns": 0, "blocked_import": 0,
        })
        self.assertEqual(child_result["forbidden_modules_loaded"], [])


if __name__ == "__main__":
    raise SystemExit(_child_cli())
