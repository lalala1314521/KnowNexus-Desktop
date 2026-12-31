"""/api/v1 图谱域路由：生成、解析、脉络图/节点/链接/分块 CRUD。"""

import inspect
import json
import re
import uuid
from collections.abc import Mapping
from pathlib import Path

from fastapi import APIRouter, File, Form, Query, UploadFile
from starlette.concurrency import run_in_threadpool

from app.config import config
from app.graph.state import build_initial_state
from app.memory import repository
from app.services.graph_management import auto_link, generate_quiz, hydrate_nodes
from app.services.generation_result import (
    build_persisted_generation_result,
    project_public_concepts,
    public_generation_cache,
)
from app.services.jobs import (
    JobCancelled,
    JobPartialFailure,
    JobResumeError,
    JobTimeout,
    cancel_job,
    ensure_job_active,
    get_job,
    persist_job_state,
    record_generation_saved,
    register_runner_factory,
    register_resume_factory,
    retry_rejection_reason,
    retry_job,
    resume_persisted_job,
    start_persisted_job,
    start_job,
)
from app.tools.doc_parser import SUPPORTED_DOCUMENT_EXTENSIONS
from app.tools.safety import is_internal_url
from app.web.dependencies import ensure_database, get_graph as get_graph_runner
from app.web.routers.common import ApiError, ok
from app.web.schemas import (
    GenerateRequest,
    GraphContentContractUpdate,
    GraphLinkCreate,
    GraphRelationCreate,
    GraphRelationReviewUpdate,
    GraphUpdate,
    NodeCreate,
    NodeUpdate,
    ResumeRequest,
)
from app.services.knowledge_contract import (
    RELATION_ALIASES,
    RELATION_TYPES,
    canonical_graph_view,
    normalize_relation_type,
    validate_knowledge_contract,
)
from app.services.source_storage import persist_source

router = APIRouter()

MAX_UPLOAD_BYTES = 50 * 1024 * 1024
MAX_PASTED_TEXT_BYTES = 10 * 1024 * 1024
_MD_LINK_RE = re.compile(r"!?\[([^\]]*)\]\([^)]+\)")
_HR_LINE_RE = re.compile(r"^\s*(?:[-*_=\u2500\u2501]{3,})\s*$")


def _public_pending_fields(result: dict, *, failed: bool = False) -> dict:
    """Expose pending alignment data from top-level or graph-report results."""
    report = result.get("concept_report")
    report = report if isinstance(report, dict) else {}
    sources = (result, report)

    pending_count = None if failed else 0
    count_found = False
    for source in sources:
        if "pending_count" not in source:
            continue
        value = source.get("pending_count")
        if value is None:
            pending_count = None
            count_found = True
            break
        if type(value) is int and value >= 0:
            pending_count = value
            count_found = True
            break
    if failed and not count_found:
        pending_count = None

    pending_mentions: list = []
    for source in sources:
        value = source.get("pending_mentions")
        if isinstance(value, list):
            pending_mentions = value
            break

    fields = {
        "pending_count": pending_count,
        "pending_mentions": pending_mentions,
    }
    for source in sources:
        value = source.get("pending_observed_count")
        if type(value) is int and value >= 0:
            fields["pending_observed_count"] = value
            break
    for source in sources:
        completeness = source.get("pending_completeness")
        if isinstance(completeness, str) and completeness in {"complete", "partial", "unknown"}:
            fields["pending_completeness"] = completeness
            break
    if failed and "pending_completeness" not in fields and pending_count is None:
        fields["pending_completeness"] = "unknown"
        fields.setdefault("pending_observed_count", len(pending_mentions))
    return fields


_STAGE_LABELS = {
    "router": "意图识别",
    "prepare_conversation": "上下文准备",
    "agent": "Agent 思考",
    "tools": "工具执行",
    "parse_content": "内容解析",
    "web_search": "联网搜索",
    "generate_graph": "脉络生成",
    "save_graph": "保存脉络",
    "align_concepts": "概念对齐",
    "persist_graph_memory": "记忆持久化",
    "list_graphs": "列出脉络",
    "search_graphs": "检索脉络",
    "get_graph": "打开脉络",
    "manage_graph": "管理节点",
}


def _stage_label(node_name: str) -> str:
    return _STAGE_LABELS.get(node_name, node_name or "处理中")


def _validate_upload(filename: str, raw: bytes) -> str | None:
    suffix = Path(filename or "").suffix.lower()
    if not suffix:
        return "无法识别文件类型"
    if suffix not in SUPPORTED_DOCUMENT_EXTENSIONS:
        return f"不支持的文件格式: {suffix}"
    if suffix == ".pdf" and not raw.startswith(b"%PDF-"):
        return "文件内容不是有效的 PDF"
    if suffix == ".docx" and not raw.startswith((b"PK\x03\x04", b"PK\x05\x06")):
        return "文件内容不是有效的 DOCX"
    text_suffixes = SUPPORTED_DOCUMENT_EXTENSIONS - {".pdf", ".docx"}
    if suffix in text_suffixes:
        has_utf16_bom = raw.startswith((b"\xff\xfe", b"\xfe\xff"))
        if not has_utf16_bom and b"\x00" in raw:
            return "文本文件包含二进制内容"
        decoded = None
        for enc in ("utf-8-sig", "utf-16" if has_utf16_bom else "gb18030", "gbk"):
            try:
                decoded = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        if decoded is None:
            return "文本文件编码无法识别（支持 UTF-8 / GB18030 / UTF-16）"
        if suffix == ".ipynb":
            try:
                json.loads(decoded)
            except Exception:
                return "IPYNB 文件 JSON 解析失败"
    return None


def _clean_title_fragment(raw: str) -> str:
    cleaned = _MD_LINK_RE.sub(lambda m: m.group(1), raw or "")
    cleaned = re.sub(r"^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)、]\s+)+", "", cleaned)
    cleaned = re.sub(r"[#*>`~]+", "", cleaned)
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _derive_pasted_text_title(text: str, explicit_title: str | None = None) -> str:
    """为粘贴文本解析标题：优先使用用户传入的非空 title（截断 80 字），否则从正文提炼（截断 48 字）。"""
    if explicit_title is not None:
        cleaned_explicit = re.sub(r"[\x00-\x1f\x7f]+", " ", explicit_title)
        cleaned_explicit = re.sub(r"\s+", " ", cleaned_explicit).strip()
        if cleaned_explicit:
            return cleaned_explicit[:80]

    lines = (text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")
    start_idx = 0
    # 跳过可选 YAML Frontmatter，并在其中查找显式 title 字段
    if lines and lines[0].strip() == "---":
        for idx in range(1, min(len(lines), 32)):
            stripped = lines[idx].strip()
            if stripped == "---":
                start_idx = idx + 1
                break
            if stripped.lower().startswith("title:"):
                fm_val = stripped.split(":", 1)[1].strip().strip("\"'")
                fm_clean = _clean_title_fragment(fm_val)
                if fm_clean:
                    return fm_clean[:48].rstrip()

    in_fence = False
    for raw_line in lines[start_idx:]:
        stripped = raw_line.strip()
        if not stripped:
            continue
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            continue
        if in_fence or _HR_LINE_RE.match(stripped):
            continue
        heading_match = re.match(r"^#{1,6}\s+(.+)$", stripped)
        if heading_match:
            candidate = _clean_title_fragment(heading_match.group(1))
        else:
            candidate = _clean_title_fragment(stripped)
        if candidate:
            return candidate[:48].rstrip()

    return "粘贴文本"


def _call_parse_document(path: Path, *, display_name: str = "") -> dict:
    from app.tools.doc_parser import parse_document

    kwargs = {"display_name": display_name} if display_name else {}
    side_effect = getattr(parse_document, "side_effect", None)
    inspect_target = side_effect if callable(side_effect) else parse_document
    if kwargs:
        try:
            sig = inspect.signature(inspect_target)
            accepts_var_kw = any(
                param.kind == inspect.Parameter.VAR_KEYWORD for param in sig.parameters.values()
            )
            if not accepts_var_kw:
                kwargs = {key: value for key, value in kwargs.items() if key in sig.parameters}
        except (TypeError, ValueError):
            kwargs = {}
    if kwargs:
        return parse_document(str(path), **kwargs)
    return parse_document(str(path))


def _summarize_graph(row: dict) -> dict:
    keys = (
        "id", "title", "description", "graph_type",
        "source_type", "source_name", "source_id", "source_version_id",
        "tags", "archived_at", "created_at", "updated_at",
    )
    return {key: row.get(key) for key in keys}


def _project_public_concepts(rows: list[Mapping]) -> list[dict]:
    """Project repository concept rows without exposing their embedding BLOBs."""
    return project_public_concepts(rows)


def _public_generation_cache(state: dict) -> dict | None:
    """Expose only categorical cache diagnostics, never keys or source material."""
    return public_generation_cache(state)


def _validate_source_reference(source_id: str | None, source_version_id: str | None, content: str) -> tuple[str | None, str | None]:
    """校验生成请求的资料身份，拒绝跨资料拼接错误版本。"""
    if not source_id and not source_version_id:
        return None, None
    version = repository.get_version(source_version_id) if source_version_id else None
    if source_version_id and not version:
        raise ApiError("资料版本不存在，无法建立脉络回链", status=404)
    resolved_source_id = source_id or (version or {}).get("source_id")
    if resolved_source_id and not repository.get_source(resolved_source_id):
        raise ApiError("资料不存在，无法建立脉络回链", status=404)
    if version and version.get("source_id") != resolved_source_id:
        raise ApiError("资料与版本不匹配，无法建立脉络回链", status=400)
    if source_id and not source_version_id:
        raise ApiError("已指定资料但缺少版本，请选择具体版本后生成", status=400)
    if version and version.get("parsed_content") != content:
        raise ApiError("正文与指定资料版本不一致，请重新保存资料后生成", status=409)
    return resolved_source_id, source_version_id


def _concept_links_for_nodes(nodes: list[dict]) -> list[dict]:
    concept_ids = {
        node.get("concept_id")
        for node in nodes
        if node.get("concept_id")
    }
    if not concept_ids:
        return []
    links = repository.list_concept_links(limit=10000, min_confidence=0.0)
    return [
        link for link in links
        if link["from_concept"] in concept_ids and link["to_concept"] in concept_ids
    ]


@router.get("/health")
def health():
    ensure_database()
    return ok({"status": "healthy"})


def _validate_chapter_scope(payload: GenerateRequest) -> None:
    if payload.structure_id or payload.selected_chapters:
        from app.memory.source_structure import chapter_ranges, structure_id

        if payload.structure_id and (
            not payload.selected_chapters
            or payload.structure_id != structure_id(payload.content, payload.source_version_id or "")
        ):
            raise ValueError("章节目录与资料版本不一致，请刷新后重新选择章节")
        count = len(chapter_ranges(payload.content))
        if any(index >= count for index in payload.selected_chapters or []):
            raise ValueError(f"selected_chapters索引超出资料章节范围（共 {count} 章）")


@router.post("/graphs/generate")
def generate_graph(payload: GenerateRequest):
    source_id, source_version_id = _validate_source_reference(payload.source_id, payload.source_version_id, payload.content)
    try:
        _validate_chapter_scope(payload)
    except ValueError as exc:
        raise ApiError(str(exc), status=422) from exc
    thread_id = payload.thread_id or f"web-{uuid.uuid4().hex}"
    try:
        result = get_graph_runner().invoke(
            build_initial_state(
                payload.content,
                action="generate_graph",
                selected_chapters=payload.selected_chapters,
                output_format=payload.output_format,
                web_search_enabled=payload.web_search_enabled,
                learning_goal=payload.learning_goal,
                generation_depth=payload.generation_depth,
                source_id=source_id or "",
                source_version_id=source_version_id or "",
            ),
            {"configurable": {"thread_id": thread_id}},
        )
    except Exception as e:
        raise ApiError(f"脉络生成失败: {e}", status=502)
    if result.get("error"):
        graph_id = result.get("current_graph_id") or ""
        if graph_id:
            graph = None
            try:
                graph = repository.get_graph(graph_id)
            except Exception:
                pass
            return ok({
                "id": graph_id,
                "title": graph.get("title") if graph else None,
                "graph_type": graph.get("graph_type") if graph else None,
                "complete": False,
                "retryable": False,
                "warnings": [str(result["error"])],
                **_public_pending_fields(result, failed=True),
            })
        raise ApiError(result["error"], status=502)
    graph_id = result.get("current_graph_id", "")
    if not graph_id:
        raise ApiError("脉络生成未完成，未取得已保存的脉络 ID", status=502)
    warnings: list[str] = []

    def read_after_save(label: str, callback, fallback):
        try:
            return callback()
        except Exception as exc:
            warnings.append(f"{label}未完成：{exc}")
            return fallback

    graph = read_after_save(
        "读回脉络", lambda: repository.get_graph(graph_id) if graph_id else None, None
    )
    nodes = read_after_save(
        "读取节点", lambda: repository.get_nodes(graph_id) if graph_id else [], []
    )
    auto_links = []
    if payload.auto_link and graph_id:
        auto_links = read_after_save("自动关联", lambda: auto_link(graph_id, nodes), [])
    if graph_id:
        read_after_save("生成练习", lambda: generate_quiz(graph_id, nodes), None)
    response = {
        "id": graph_id,
        "title": graph.get("title") if graph else None,
        "graph_type": graph.get("graph_type") if graph else None,
        "mermaid": result.get("graph_mermaid", ""),
        "markdown": result.get("graph_markdown", ""),
        "memory_snapshot_id": result.get("memory_snapshot_id", ""),
        "concept_report": result.get("concept_report") or {},
        **_public_pending_fields(result),
        "concepts": read_after_save(
            "读取概念",
            lambda: _project_public_concepts(
                repository.get_concepts_for_graph(graph_id) if graph_id else []
            ),
            [],
        ),
        "concept_links": read_after_save(
            "读取概念关系", lambda: _concept_links_for_nodes(nodes) if graph_id else [], []
        ),
        "long_text_report": result.get("long_text_report") or {},
        "long_text_chapter_graph_ids": result.get("long_text_chapter_graph_ids") or [],
        "chunk_count": len(repository.list_content_chunks(graph_id)) if graph_id else 0,
        "nodes": nodes,
        "auto_links": auto_links,
        "retryable": False if graph_id else True,
        "complete": not warnings,
    }
    if warnings:
        response["warnings"] = warnings
    return ok(response)


def _graph_generation_runner_factory(payload_data: dict):
    """Rebuild an in-process runner from the validated persisted request only."""

    # Version 1 jobs created before chapter manifests stored [] for the whole body.
    if payload_data.get("selected_chapters") == [] and not payload_data.get("structure_id"):
        payload_data = {**payload_data, "selected_chapters": None}
    payload = GenerateRequest.model_validate(payload_data)
    _validate_chapter_scope(payload)
    source_id, source_version_id = _validate_source_reference(
        payload.source_id, payload.source_version_id, payload.content
    )

    def runner(job: dict | None = None) -> dict:
        import time

        from app.graph.trace import build_trace_events

        thread_id = payload.thread_id or f"web-{uuid.uuid4().hex}"
        graph = get_graph_runner()
        resolved_source_name = ""
        if source_id:
            src_row = repository.get_source(source_id)
            if src_row:
                resolved_source_name = str(src_row.get("title") or src_row.get("source_name") or "").strip()
        initial = build_initial_state(
            payload.content,
            action="generate_graph",
            output_format=payload.output_format,
            web_search_enabled=payload.web_search_enabled,
            selected_chapters=payload.selected_chapters,
            learning_goal=payload.learning_goal,
            generation_depth=payload.generation_depth,
            source_id=source_id or "",
            source_version_id=source_version_id or "",
            source_name=resolved_source_name,
        )
        config_ctx = {"configurable": {"thread_id": thread_id}}
        started = time.time()
        trace: list[dict] = list((job or {}).get("trace") or [])
        total_tokens = 0
        final: dict = {}
        stream_warnings: list[str] = []
        try:
            for chunk in graph.stream(initial, config_ctx):
                ensure_job_active(job)
                for node_name, update in chunk.items():
                    # LangGraph emits None for nodes deferred to the persisted dispatcher.
                    if update is None:
                        continue
                    final.update(update)
                    _record_trusted_generated_save(job, node_name, update)
                    for event in build_trace_events(node_name, update):
                        event["ms"] = int((time.time() - started) * 1000)
                        total_tokens += int(event.get("tokens") or 0)
                        trace.append(event)
                    if job is not None:
                        job["trace"] = list(job.get("trace") or []) + [
                            e for e in trace if e not in (job.get("trace") or [])
                        ]
                        job["total_tokens"] = max(int(job.get("total_tokens") or 0), total_tokens)
                        job["elapsed_ms"] = int((time.time() - started) * 1000)
                        job["stage"] = _stage_label(node_name)
                        job["progress"] = max(int(job.get("progress") or 0), min(90, 5 + len(trace) * 9))
                        if not persist_job_state(job):
                            raise RuntimeError("任务所有权已变化，已停止写入旧任务进度")
        except (JobCancelled, JobTimeout):
            raise
        except JobPartialFailure:
            raise
        except Exception as exc:
            persisted_id = (job or {}).get("persisted_graph_id")
            save_completed = bool((job or {}).get("save_completed"))
            yielded_saved_graph = bool(final.get("current_graph_id") and not final.get("error"))
            if save_completed or yielded_saved_graph:
                stream_warnings.append(f"图谱已保存，但后续流程未完整结束：{exc}")
            elif persisted_id:
                message = f"脉络保存中断，已保留已创建的图谱 {persisted_id}：{exc}"
                raise JobPartialFailure(message, {
                    "id": persisted_id,
                    "retryable": False,
                    "complete": False,
                    "warnings": [message],
                }) from exc
            else:
                raise ApiError(f"脉络生成失败: {exc}", status=502)

        graph_id = final.get("current_graph_id") or (job or {}).get("persisted_graph_id") or ""
        if final.get("error") and not graph_id:
            raise ApiError(final["error"], status=502)
        if (
            job is not None
            and job.get("_persisted") is True
            and job.get("kind") == "graph_generation"
        ):
            from app.memory.repos import generation_phase_repo
            from app.services.generation_postprocess import run_postprocess

            verified = generation_phase_repo.verify_core_manifest(
                str(job["id"]), path=str(job["_database_path"]),
            )
            manifest = verified["manifest"]
            mapped_graph_id = str(manifest.get("root_graph_id") or "")
            if not mapped_graph_id or mapped_graph_id != graph_id:
                raise JobResumeError(
                    "生成流返回的图谱身份与已验证核心事实不一致",
                    "core_graph_identity_mismatch",
                )
            if final.get("error"):
                stream_warnings.append("生成流在核心保存后返回错误；已保留已验证图谱并继续后处理")
            postprocess = run_postprocess(manifest, job)
            result = build_persisted_generation_result(
                manifest, postprocess, job, stream_result=final,
            )
            result["trace"] = list(trace)
            result["total_tokens"] = total_tokens
            if stream_warnings:
                result.setdefault("warnings", []).extend(stream_warnings)
            return result

        if final.get("error"):
            if graph_id:
                message = str(final["error"])
                raise JobPartialFailure(message, {
                    "id": graph_id,
                    "retryable": False,
                    "complete": False,
                    "warnings": [message],
                    **_public_pending_fields(final, failed=True),
                })
            raise ApiError(final["error"], status=502)

        warnings = list(stream_warnings)

        def read_after_save(label: str, callback, fallback):
            try:
                return callback()
            except Exception as exc:
                warnings.append(f"{label}未完成：{exc}")
                return fallback

        graph_row = read_after_save(
            "读回脉络",
            lambda: repository.get_graph(graph_id) if graph_id else None,
            None,
        )
        if graph_id and graph_row is None:
            warnings.append("读回脉络未找到已保存的图谱")
        nodes = read_after_save(
            "读取节点",
            lambda: repository.get_nodes(graph_id) if graph_id else [],
            [],
        )
        auto_links = []
        if payload.auto_link and graph_id:
            auto_links = read_after_save("自动关联", lambda: auto_link(graph_id, nodes), [])
        if graph_id:
            read_after_save("生成练习", lambda: generate_quiz(graph_id, nodes), None)
        result = {
            "id": graph_id,
            "title": graph_row.get("title") if graph_row else None,
            "graph_type": graph_row.get("graph_type") if graph_row else None,
            "mermaid": final.get("graph_mermaid", ""),
            "markdown": final.get("graph_markdown", ""),
            "memory_snapshot_id": final.get("memory_snapshot_id", ""),
            "concept_report": final.get("concept_report") or {},
            **_public_pending_fields(final),
            "concepts": read_after_save(
                "读取概念",
                lambda: _project_public_concepts(
                    repository.get_concepts_for_graph(graph_id) if graph_id else []
                ),
                [],
            ),
            "concept_links": read_after_save(
                "读取概念关系",
                lambda: _concept_links_for_nodes(nodes) if graph_id else [],
                [],
            ),
            "long_text_report": final.get("long_text_report") or {},
            "long_text_chapter_graph_ids": final.get("long_text_chapter_graph_ids") or [],
            "chunk_count": read_after_save(
                "读取原文分块",
                lambda: len(repository.list_content_chunks(graph_id)) if graph_id else 0,
                0,
            ),
            "nodes": nodes,
            "auto_links": auto_links,
            "trace": trace,
            "total_tokens": total_tokens,
            "retryable": False if graph_id else True,
            "complete": not warnings,
        }
        cache_diagnostic = _public_generation_cache(final)
        if cache_diagnostic is not None:
            result["generation_cache"] = cache_diagnostic
        if warnings:
            result["warnings"] = warnings
        return result

    return runner


def _record_trusted_generated_save(job, node_name: str, update) -> bool:
    """Record a core fact only from the deterministic save node or generate tool."""

    if not isinstance(update, Mapping):
        return False
    graph_id = update.get("current_graph_id")
    if not isinstance(graph_id, str) or not graph_id or update.get("error"):
        return False
    graph_creators = [
        step.get("tool")
        for step in (update.get("intermediate_steps") or [])
        if isinstance(step, dict)
        and step.get("tool") in {"tool_generate_graph", "tool_create_graph"}
    ]
    trusted_generated_save = (
        node_name == "save_graph"
        or (
            node_name == "tools"
            and len(graph_creators) == 1
            and graph_creators[0] == "tool_generate_graph"
        )
    )
    if not trusted_generated_save:
        return False
    chapter_graph_ids = update.get("long_text_chapter_graph_ids") or []
    if not isinstance(chapter_graph_ids, (list, tuple)) or any(
        not isinstance(item, str) or not item for item in chapter_graph_ids
    ):
        raise ValueError("生成保存节点返回了无效的章节图谱身份")
    record_generation_saved(
        graph_id,
        job,
        save_kind="generated",
        chapter_graph_ids=chapter_graph_ids,
    )
    return True


register_runner_factory("graph_generation", 1, _graph_generation_runner_factory)


def _graph_postprocess_runner_factory(manifest: dict, phase_plan: list[dict]):
    """Rebuild an explicit post-save runner from verified facts, never source payload."""

    manifest_data = json.loads(json.dumps(manifest, ensure_ascii=False, allow_nan=False))
    plan_data = json.loads(json.dumps(phase_plan, ensure_ascii=False, allow_nan=False))

    def runner(job: dict | None = None) -> dict:
        if job is None or job.get("_attempt_mode") != "post_save":
            raise JobResumeError("后处理factory只接受显式续跑attempt", "resume_mode_invalid")
        job["_phase_plan"] = plan_data
        from app.services.generation_postprocess import run_postprocess

        postprocess = run_postprocess(manifest_data, job)
        return build_persisted_generation_result(manifest_data, postprocess, job)

    return runner


register_resume_factory("graph_generation", 1, _graph_postprocess_runner_factory)


@router.post("/graphs/generate/async")
def generate_graph_async(payload: GenerateRequest):
    """Persist a versioned request before placing generation on the bounded queue."""

    ensure_database()
    source_id, source_version_id = _validate_source_reference(
        payload.source_id, payload.source_version_id, payload.content
    )
    del source_id, source_version_id  # The trusted factory revalidates on execution and retry.
    try:
        _validate_chapter_scope(payload)
        request = payload.model_dump(mode="json")
        if payload.selected_chapters:
            from app.memory.source_structure import structure_id

            request["structure_id"] = structure_id(payload.content, payload.source_version_id or "")
        job_id = start_persisted_job(
            "graph_generation",
            request,
            payload_version=1,
            title=payload.content[:40],
            timeout_seconds=300.0,
        )
    except ValueError as exc:
        status = 413 if "大小上限" in str(exc) else 422
        raise ApiError(str(exc), status=status) from exc
    return ok({"id": job_id})


@router.get("/jobs/{job_id}")
def get_generation_job(job_id: str):
    job = get_job(job_id)
    if not job:
        raise ApiError("任务不存在", status=404)
    return ok(job)


@router.post("/jobs/{job_id}/cancel")
def cancel_generation_job(job_id: str):
    job = cancel_job(job_id)
    if not job:
        raise ApiError("任务不存在", status=404)
    return ok(job)


@router.post("/jobs/{job_id}/retry")
def retry_generation_job(job_id: str):
    new_id = retry_job(job_id)
    if not new_id:
        raise ApiError(
            retry_rejection_reason(job_id) or "只有失败、取消或超时的任务可以重试",
            status=409,
        )
    return ok({"id": new_id})


@router.post("/jobs/{job_id}/resume")
def resume_generation_postprocessing(job_id: str, payload: ResumeRequest):
    ensure_database()
    try:
        job = resume_persisted_job(
            job_id,
            expected_graph_id=payload.graph_id,
            request_id=payload.request_id,
        )
    except JobResumeError as exc:
        raise ApiError(str(exc), status=409) from exc
    if not job:
        raise ApiError("任务不存在", status=404)
    return ok(job)


@router.post("/graphs/parse")
async def parse_source(
    file: UploadFile | None = File(default=None),
    url: str | None = Form(default=None),
    text: str | None = Form(default=None),
    title: str | None = Form(default=None),
    persist: bool = Form(default=True),
):
    ensure_database()
    if file is not None:
        # 只读上限加一字节即可判定超限，避免在拒绝前把任意大上传全部载入内存。
        raw = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(raw) > MAX_UPLOAD_BYTES:
            raise ApiError("文件超过 50MB 限制")
        suffix = Path(file.filename or "").suffix.lower()
        if not suffix:
            raise ApiError("无法识别文件类型")
        if suffix not in SUPPORTED_DOCUMENT_EXTENSIONS:
            raise ApiError(f"不支持的文件格式: {suffix}", status=400)
        invalid = _validate_upload(file.filename or "", raw)
        if invalid:
            raise ApiError(invalid)
        target = Path(config.DATABASE_PATH).parent / "uploads"
        target.mkdir(parents=True, exist_ok=True)
        temp_path = target / f"{uuid.uuid4().hex}{suffix}"
        saved = None
        parse_error = ""
        upload_name = file.filename or ""
        try:
            temp_path.write_bytes(raw)

            def _parse_temp() -> dict:
                return _call_parse_document(temp_path, display_name=upload_name)

            try:
                parsed = await run_in_threadpool(_parse_temp)
            except Exception as exc:
                parsed = {"title": upload_name, "content": ""}
                parse_error = str(exc)
        finally:
            temp_path.unlink(missing_ok=True)
        parse_error = parse_error or str(parsed.get("error") or "")
        content = parsed.get("content", "") if not parse_error else ""
        # 解析器从临时文件名取 stem 作为 title，上传路径必须改回用户文件名，
        # 否则资料来源标题会变成随机 uuid。
        parsed_title = str(parsed.get("title") or "").strip()
        if not parsed_title or parsed_title == temp_path.stem:
            parsed_title = Path(upload_name).stem or upload_name
        if persist:
            saved = await run_in_threadpool(
                persist_source,
                source_type=suffix.lstrip(".").upper(),
                source_name=upload_name,
                title=parsed_title,
                content=content,
                raw=raw,
                original_filename=upload_name,
                mime_type=file.content_type or "",
                parse_status="failed" if parse_error else "ready",
                parse_error=parse_error,
            )
            persisted_version = saved["version"]
            if persisted_version.get("parse_status") == "ready":
                content = persisted_version.get("parsed_content") or content
                parse_error = ""
            else:
                content = ""
                parse_error = persisted_version.get("parse_error") or parse_error

        def _preview() -> dict:
            from app.services.chunking import estimate_long_text
            return estimate_long_text(content)

        response = {
            "source_name": parsed_title or upload_name,
            "content": content,
            "preview": await run_in_threadpool(_preview),
            "parse_status": "failed" if parse_error else "ready",
            "parse_error": parse_error,
        }
        if saved:
            version_id = saved["version"]["id"]
            index_state = saved.get("index_state")
            response.update({"source_id": saved["source"]["id"], "version_id": version_id, "version": saved["version"]["version_number"], "deduplicated": saved["deduplicated"], "index_state": index_state})
        return ok(response)
    if url:
        if is_internal_url(url):
            raise ApiError("不允许访问内网地址")

        def _fetch() -> dict:
            from app.tools.web_fetcher import fetch_url
            return fetch_url(url)

        parsed = await run_in_threadpool(_fetch)
        if parsed.get("error"):
            raise ApiError(parsed["error"])

        def _preview2() -> dict:
            from app.services.chunking import estimate_long_text
            return estimate_long_text(parsed["content"])

        response = {
            "source_name": parsed.get("url") or url,
            "content": parsed["content"],
            "preview": await run_in_threadpool(_preview2),
        }
        if persist:
            saved = await run_in_threadpool(
                persist_source,
                source_type="URL",
                source_name=url,
                title=parsed.get("title") or url,
                content=parsed["content"],
            )
            version_id = saved["version"]["id"]
            index_state = saved.get("index_state")
            response.update({"source_id": saved["source"]["id"], "version_id": version_id, "version": saved["version"]["version_number"], "deduplicated": saved["deduplicated"], "index_state": index_state})
        return ok(response)
    if text is not None:
        if not text.strip():
            raise ApiError("粘贴内容不能为空", status=400)
        if len(text.encode("utf-8")) > MAX_PASTED_TEXT_BYTES:
            raise ApiError("粘贴内容超过 10MB 限制", status=400)

        resolved_title = _derive_pasted_text_title(text, title)

        def _preview_text() -> dict:
            from app.services.chunking import estimate_long_text
            return estimate_long_text(text)

        response = {
            "source_name": resolved_title,
            "content": text,
            "preview": await run_in_threadpool(_preview_text),
        }
        if persist:
            saved = await run_in_threadpool(
                persist_source,
                source_type="TEXT",
                source_name="",
                title=resolved_title,
                content=text,
            )
            version_id = saved["version"]["id"]
            index_state = saved.get("index_state")
            response.update({"source_id": saved["source"]["id"], "version_id": version_id, "version": saved["version"]["version_number"], "deduplicated": saved["deduplicated"], "index_state": index_state})
        return ok(response)
    raise ApiError("需要提供 file、url 或 text 之一")


@router.get("/graphs")
def list_graphs(
    q: str = "", include_archived: bool = False, archived_only: bool = False,
    limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
):
    ensure_database()
    filters = dict(limit=limit, offset=offset, include_archived=include_archived, archived_only=archived_only)
    rows = repository.search_graphs(q.strip(), **filters) if q.strip() else repository.list_graphs(**filters)
    return ok([_summarize_graph(row) for row in rows])


@router.get("/graphs/{graph_id}")
def get_graph(graph_id: str):
    graph = repository.get_graph(graph_id)
    if not graph:
        raise ApiError("脉络图不存在", status=404)
    hydrate_nodes(graph_id)
    nodes = repository.get_nodes(graph_id)
    links = repository.list_links(graph_id)
    relations = repository.list_graph_relations(graph_id)
    audit_by_relation = repository.list_graph_relation_audits(graph_id)
    for relation in relations:
        relation["audit_suggestion"] = audit_by_relation.get(relation["id"])
    content_contract = repository.get_graph_content_contract(graph_id)
    return ok({
        "graph": graph,
        "nodes": nodes,
        "concept_links": _concept_links_for_nodes(nodes),
        "links": links,
        "relations": relations,
        "content_contract": content_contract,
        "structure": canonical_graph_view(graph, nodes, links, relations=relations),
    })


@router.post("/graphs/{graph_id}/relation-audit")
def audit_graph_relation_candidates(graph_id: str):
    """Request per-edge review suggestions; this endpoint never mutates graph data."""
    graph = repository.get_graph(graph_id)
    if not graph:
        raise ApiError("脉络图不存在", status=404)
    from app.services.relation_audit import RelationAuditError, audit_graph_relations

    try:
        result = audit_graph_relations(
            graph.get("raw_content") or "",
            repository.get_nodes(graph_id),
            repository.list_graph_relations(graph_id),
        )
    except RelationAuditError as exc:
        status = 413 if "超过单次审核上限" in str(exc) else 502
        raise ApiError(f"独立关系审核未完成：{exc}", status=status)
    except Exception:
        raise ApiError("独立关系审核服务暂时不可用；图谱和关系状态未改变。", status=502)
    if result.get("reviews"):
        try:
            audit_by_relation = repository.save_graph_relation_audit(
                graph_id,
                result["run_id"],
                result["reviews"],
                model=result["model"],
                prompt_sha256=result["prompt_sha256"],
                source_sha256=result["source_sha256"],
            )
        except Exception:
            raise ApiError("审核意见未能安全保存；脉络和关系审核状态未改变。", status=500)
        for review in result["reviews"]:
            review["audit_suggestion"] = audit_by_relation.get(review["candidate_id"])
    return ok({"graph_id": graph_id, **result})


@router.patch("/graphs/{graph_id}/content-contract")
def update_graph_content_contract(graph_id: str, payload: GraphContentContractUpdate):
    graph = repository.get_graph(graph_id)
    if not graph:
        raise ApiError("脉络图不存在", status=404)
    existing = repository.get_graph_content_contract(graph_id) or {}
    contract = {
        "schema_version": existing.get("schema_version", "knowledge-contract/v1"),
        "main_question": existing.get("main_question", ""),
        "key_points": existing.get("key_points", []),
        "sources": existing.get("sources", []),
        "quality_issues": existing.get("quality_issues", []),
        "review_status": existing.get("review_status", "pending"),
    }
    changes = payload.model_dump(exclude_unset=True)
    contract.update({key: value for key, value in changes.items() if key != "review_status"})
    for source in contract["sources"]:
        if not isinstance(source, dict):
            continue
        if any(contract[k] != existing.get(k) for k in ("main_question", "key_points")):
            source.pop("question_guide", None)
        if contract["key_points"] != existing.get("key_points"):
            source.pop("relation_conflicts", None)
    validated, issues = validate_knowledge_contract(contract, graph.get("raw_content") or "")
    hard_errors = [issue for issue in issues if issue.get("severity") == "error"]
    review_status = changes.get("review_status", contract["review_status"])
    # Reviewers must be able to reject an invalid generated contract so that
    # its quality issues remain visible and the item can enter a repair queue.
    if hard_errors and review_status != "rejected":
        raise ApiError("内容合同校验失败：" + "；".join(issue["message"] for issue in hard_errors), status=422)
    if review_status == "confirmed":
        points = validated.get("key_points") or []
        if not validated.get("main_question") or not points or any(
            not point.get("evidence") or any(not item.get("valid") for item in point["evidence"])
            for point in points
        ):
            raise ApiError("确认内容合同前，主问题与带有效原文依据的重点必须齐全", status=409)
    validated["review_status"] = review_status
    repository.save_graph_content_contract(graph_id, validated)
    return ok(repository.get_graph_content_contract(graph_id))


@router.post("/graphs/{graph_id}/relations")
def create_graph_relation(graph_id: str, payload: GraphRelationCreate):
    graph = repository.get_graph(graph_id)
    if not graph:
        raise ApiError("脉络图不存在", status=404)
    nodes_by_id = {node["id"]: node for node in repository.get_nodes(graph_id)}
    if payload.from_node_id not in nodes_by_id or payload.to_node_id not in nodes_by_id:
        raise ApiError("关系端点必须属于当前脉络图", status=422)
    if any(nodes_by_id[node_id].get("node_type") == "question" for node_id in (payload.from_node_id, payload.to_node_id)):
        raise ApiError("问题节点只作阅读锚点，不能作为关系端点", status=422)
    raw_type = payload.relation_type.strip().lower()
    if raw_type not in RELATION_TYPES and raw_type not in RELATION_ALIASES:
        raise ApiError("关系类型无效", status=422)
    relation_type = normalize_relation_type(raw_type)
    directed = payload.directed if payload.directed is not None else relation_type not in {"contrast", "related"}
    validated, issues = validate_knowledge_contract({
        "main_question": "关系审核",
        "key_points": [],
        "nodes": [
            {
                "id": node_id,
                "label": nodes_by_id[node_id].get("label") or "",
                "node_type": nodes_by_id[node_id].get("node_type") or "concept",
            }
            for node_id in dict.fromkeys((payload.from_node_id, payload.to_node_id))
        ],
        "relations": [{
            "from": payload.from_node_id,
            "to": payload.to_node_id,
            "relation_type": relation_type,
            "directed": directed,
            "evidence": payload.evidence,
        }],
    }, graph.get("raw_content") or "")
    hard_errors = [issue for issue in issues if issue.get("severity") == "error"]
    if hard_errors:
        raise ApiError("关系依据校验失败：" + "；".join(issue["message"] for issue in hard_errors), status=422)
    relation = validated["relations"][0]
    relation_id = repository.add_graph_relation(
        graph_id,
        payload.from_node_id,
        payload.to_node_id,
        relation_type,
        directed,
        relation["evidence"],
    )
    return ok(repository.get_graph_relation(relation_id))


@router.patch("/relations/{relation_id}")
def review_graph_relation(relation_id: str, payload: GraphRelationReviewUpdate):
    relation = repository.get_graph_relation(relation_id)
    if not relation:
        raise ApiError("关系不存在", status=404)
    graph = repository.get_graph(relation["graph_id"])
    if not graph:
        raise ApiError("关系所属脉络图不存在", status=404)
    nodes_by_id = {node["id"]: node for node in repository.get_nodes(relation["graph_id"])}
    endpoint_nodes = [
        {
            "id": node_id,
            "label": nodes_by_id[node_id].get("label") or "",
            "node_type": nodes_by_id[node_id].get("node_type") or "concept",
        }
        for node_id in dict.fromkeys((relation["from_node_id"], relation["to_node_id"]))
        if node_id in nodes_by_id
    ]
    evidence = payload.evidence if payload.evidence is not None else relation.get("evidence", [])
    validated, issues = validate_knowledge_contract({
        "main_question": "关系审核",
        "key_points": [],
        "nodes": endpoint_nodes,
        "relations": [{
            "id": relation_id,
            "from": relation["from_node_id"],
            "to": relation["to_node_id"],
            "relation_type": relation["relation_type"],
            "directed": relation["directed"],
            "review_status": payload.review_status,
            "evidence": evidence,
        }],
    }, graph.get("raw_content") or "")
    hard_errors = [issue for issue in issues if issue.get("severity") == "error"]
    checked_evidence = validated["relations"][0]["evidence"]
    if hard_errors and payload.review_status == "confirmed":
        raise ApiError("关系依据校验失败：" + "；".join(issue["message"] for issue in hard_errors), status=422)
    if payload.review_status == "confirmed" and (
        not checked_evidence or any(not item.get("valid") for item in checked_evidence)
    ):
        raise ApiError("确认关系前必须提供可在原文中定位的证据", status=409)
    updates = {"review_status": payload.review_status, "evidence": checked_evidence}
    if payload.review_note is not None:
        updates["review_note"] = payload.review_note
    if not repository.update_graph_relation(relation_id, **updates):
        raise ApiError("关系审核状态未能保存", status=409)
    return ok(repository.get_graph_relation(relation_id))


@router.get("/graphs/{graph_id}/outline")
def get_outline(graph_id: str):
    if not repository.get_graph(graph_id):
        raise ApiError("脉络图不存在", status=404)
    hydrate_nodes(graph_id)
    return ok(repository.get_outline(graph_id))


@router.delete("/graphs/{graph_id}")
def delete_graph(graph_id: str):
    ensure_database()
    if not repository.trash_graph(graph_id):
        raise ApiError("白板不存在或已删除", status=404)
    return ok({"id": graph_id, "deleted": True})


@router.post("/graphs/{graph_id}/archive")
def archive_graph(graph_id: str):
    ensure_database()
    if not repository.archive_graph(graph_id):
        raise ApiError("脉络图不存在", status=404)
    return ok({"id": graph_id, "archived": True})


@router.post("/graphs/{graph_id}/restore")
def restore_graph(graph_id: str):
    ensure_database()
    if not repository.restore_graph(graph_id):
        raise ApiError("脉络图不存在", status=404)
    return ok({"id": graph_id, "archived": False})


@router.patch("/graphs/{graph_id}")
def update_graph(graph_id: str, payload: GraphUpdate):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise ApiError("没有可更新的字段")
    return ok({"ok": repository.update_graph(graph_id, **updates)})


@router.post("/nodes")
def create_node(payload: NodeCreate):
    try:
        node_id = repository.add_node(
            payload.graph_id,
            payload.label,
            parent_id=payload.parent_id,
            note=payload.note,
            node_type=payload.node_type,
            related_nodes=payload.related_nodes,
            order_index=payload.order_index,
            created_by="user",
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=404) from None
    return ok({"id": node_id})


@router.patch("/nodes/{node_id}")
def update_node(node_id: str, payload: NodeUpdate):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise ApiError("没有可更新的字段")
    if not repository.update_node(node_id, **updates):
        raise ApiError("节点或所属白板不存在", status=404)
    return ok({"ok": True})


@router.delete("/nodes/{node_id}")
def delete_node(node_id: str):
    if not repository.delete_node(node_id):
        raise ApiError("条目或所属白板不存在", status=404)
    return ok({"id": node_id})


@router.get("/memories")
def list_memories(limit: int = 50):
    ensure_database()
    return ok(repository.get_memory_snapshots(limit=min(limit, 100)))


@router.get("/chunks")
def list_chunks(graph_id: str = "", limit: int = 500):
    ensure_database()
    if not graph_id:
        return ok([])
    return ok(repository.list_content_chunks(graph_id, limit=min(limit, 1000)))


@router.get("/links")
def list_links(graph_id: str = ""):
    return ok(repository.list_links(graph_id or None))


@router.post("/links")
def create_link(payload: GraphLinkCreate):
    try:
        link_id = repository.create_link(
            payload.from_graph_id,
            payload.from_node_id,
            payload.to_graph_id,
            payload.to_node_id,
            relation_type=payload.relation_type,
            note=payload.note,
        )
    except ValueError as exc:
        raise ApiError(str(exc), status=404) from None
    return ok({"id": link_id})


@router.delete("/links/{link_id}")
def delete_link(link_id: str):
    if not repository.delete_link(link_id):
        raise ApiError("条目或所属白板不存在", status=404)
    return ok({"id": link_id})
