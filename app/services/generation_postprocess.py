"""Fenced post-save phases shared by initial generation and explicit resume."""

from __future__ import annotations

import dataclasses
import functools
import hashlib
import inspect
import json
import math
import types
from collections.abc import Mapping
from typing import Any, Callable

from app.config import config
from app.memory import repository
from app.memory.database import get_connection
from app.memory.repos import generation_phase_repo
from app.services.generation_observability import recording_stage
from app.services.jobs import JobCancelled, JobPartialFailure, JobTimeout, ensure_job_active


PHASE_VERSION = 1
WORK_SCHEMA_VERSION = 1
MEMORY_SPEC_VERSION = "generated-memory-summary/v1"
MAX_MEMORY_WORK_BYTES = 48 * 1024


class PostprocessUnavailable(RuntimeError):
    """Post-save work cannot safely continue without manual review."""


class CheckpointConflict(PostprocessUnavailable):
    """A frozen work checkpoint no longer matches the saved graph."""


class _AlignmentPhaseFailure(PostprocessUnavailable):
    """Internal carrier for a failed alignment phase and its safe pending snapshot."""

    def __init__(
        self,
        *,
        graph_id: str,
        failure_status: str,
        failure_type: str,
        pending_mentions: list[dict] | None,
        pending_known: bool,
    ):
        super().__init__("概念对齐阶段失败")
        self.graph_id = graph_id
        self.failure_status = failure_status
        self.failure_type = failure_type
        self.pending_mentions = pending_mentions
        self.pending_known = pending_known


def _canonical(value: Any) -> str:
    return json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False,
    )


def _sha256(value: str | bytes) -> str:
    payload = value.encode("utf-8") if isinstance(value, str) else bytes(value)
    return hashlib.sha256(payload).hexdigest()


def _serialize_code_const(value: Any, seen: set[int]) -> Any:
    if isinstance(value, types.CodeType):
        return _serialize_code_object(value, seen)
    if isinstance(value, float):
        return value if math.isfinite(value) else {"nonfinite_float": repr(value)}
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, bytes):
        return {"bytes": value.hex()}
    if isinstance(value, tuple):
        return {"tuple": [_serialize_code_const(item, seen) for item in value]}
    if isinstance(value, frozenset):
        items = [_serialize_code_const(item, seen) for item in value]
        return {"frozenset": sorted(items, key=lambda item: _canonical(item))}
    return {"type": f"{type(value).__module__}.{type(value).__qualname__}", "repr": repr(value)}


def _serialize_code_object(code: types.CodeType, seen: set[int]) -> dict[str, Any]:
    obj_id = id(code)
    if obj_id in seen:
        return {"recursive_code": code.co_name}
    seen.add(obj_id)
    try:
        return {
            "name": code.co_name,
            "qualname": getattr(code, "co_qualname", code.co_name),
            "argcount": code.co_argcount,
            "posonlyargcount": code.co_posonlyargcount,
            "kwonlyargcount": code.co_kwonlyargcount,
            "nlocals": code.co_nlocals,
            "flags": code.co_flags,
            "code_hex": code.co_code.hex(),
            "names": list(code.co_names),
            "varnames": list(code.co_varnames),
            "freevars": list(code.co_freevars),
            "cellvars": list(code.co_cellvars),
            "consts": [_serialize_code_const(const, seen) for const in code.co_consts],
        }
    finally:
        seen.discard(obj_id)


def _bytecode_identity_payload(value: Any, seen: set[int]) -> dict[str, Any] | None:
    if isinstance(value, (staticmethod, classmethod)):
        inner = _bytecode_identity_payload(value.__func__, seen)
        return {"descriptor": type(value).__name__, "inner": inner} if inner is not None else None
    if isinstance(value, property):
        return {
            "descriptor": "property",
            "fget": _bytecode_identity_payload(value.fget, seen) if value.fget else None,
            "fset": _bytecode_identity_payload(value.fset, seen) if value.fset else None,
            "fdel": _bytecode_identity_payload(value.fdel, seen) if value.fdel else None,
        }
    if isinstance(value, functools.partial):
        inner = _bytecode_identity_payload(value.func, seen)
        if inner is None:
            return None
        return {
            "partial": inner,
            "args": [_serialize_code_const(arg, seen) for arg in value.args],
            "keywords": {
                str(k): _serialize_code_const(v, seen)
                for k, v in sorted((value.keywords or {}).items())
            },
        }
    target = value
    if inspect.ismethod(target):
        target = target.__func__
    try:
        target = inspect.unwrap(target)
    except Exception:
        pass

    code = getattr(target, "__code__", None)
    if isinstance(code, types.CodeType):
        defaults = getattr(target, "__defaults__", None)
        kwdefaults = getattr(target, "__kwdefaults__", None)
        return {
            "kind": "function",
            "module": str(getattr(target, "__module__", "") or ""),
            "qualname": str(getattr(target, "__qualname__", getattr(target, "__name__", "")) or ""),
            "defaults": _serialize_code_const(defaults, seen) if defaults is not None else None,
            "kwdefaults": (
                {str(k): _serialize_code_const(v, seen) for k, v in sorted(kwdefaults.items())}
                if isinstance(kwdefaults, dict)
                else None
            ),
            "code": _serialize_code_object(code, seen),
        }

    if inspect.isclass(target):
        obj_id = id(target)
        if obj_id in seen:
            return {"kind": "class_ref", "qualname": f"{target.__module__}.{target.__qualname__}"}
        seen.add(obj_id)
        try:
            members: dict[str, Any] = {}
            for name in sorted(target.__dict__.keys()):
                if name in {"__dict__", "__weakref__", "__doc__", "__module__", "__firstlineno__", "__static_attributes__"}:
                    continue
                member = target.__dict__[name]
                if isinstance(member, (types.FunctionType, staticmethod, classmethod, property, functools.partial)):
                    member_payload = _bytecode_identity_payload(member, seen)
                    if member_payload is not None:
                        members[name] = member_payload
                elif isinstance(member, (str, int, float, bool, type(None), tuple, frozenset)):
                    members[name] = _serialize_code_const(member, seen)
            dc_fields = []
            if dataclasses.is_dataclass(target):
                for field in dataclasses.fields(target):
                    dc_fields.append({
                        "name": field.name,
                        "type": str(field.type),
                        "default": repr(field.default) if field.default is not dataclasses.MISSING else "<MISSING>",
                        "has_factory": field.default_factory is not dataclasses.MISSING,
                        "init": field.init,
                        "repr": field.repr,
                        "compare": field.compare,
                    })
            annotations = {
                str(k): str(v) for k, v in sorted(getattr(target, "__annotations__", {}).items())
            }
            if not members and not dc_fields and not annotations:
                return None
            return {
                "kind": "class",
                "module": str(getattr(target, "__module__", "") or ""),
                "qualname": str(getattr(target, "__qualname__", target.__name__) or ""),
                "bases": [f"{base.__module__}.{base.__qualname__}" for base in target.__bases__],
                "annotations": annotations,
                "dataclass_fields": dc_fields,
                "members": members,
            }
        finally:
            seen.discard(obj_id)

    return None


def callable_implementation_identity(value: Any) -> str:
    """Return a deterministic implementation identity for a callable.

    Uses exact Python source when available (source checkouts / dev mode), and
    falls back to a deterministic bytecode/structural fingerprint when running
    from frozen PyInstaller bundles or bytecode-only distributions where `.py`
    source files are absent.
    """
    try:
        return inspect.getsource(value)
    except (OSError, TypeError) as exc:
        payload = _bytecode_identity_payload(value, set())
        if payload is not None:
            return "bytecode:" + _canonical(payload)
        raise PostprocessUnavailable("阶段实现源码身份不可验证") from exc


def _source_sha256(*objects: Any) -> str:
    chunks = []
    for value in objects:
        if callable(value):
            chunks.append(callable_implementation_identity(value))
        else:
            chunks.append(str(value))
    return _sha256("\n\0".join(chunks))


def _phase_input_sha(
    *, core_sha256: str, graph_id: str, phase_key: str, code_sha256: str, identity: dict,
) -> str:
    return _sha256(_canonical({
        "schema_version": 1,
        "phase_version": PHASE_VERSION,
        "core_sha256": core_sha256,
        "graph_id": graph_id,
        "phase_key": phase_key,
        "code_sha256": code_sha256,
        "identity": identity,
    }))


def _embedding_identity() -> dict[str, Any]:
    """Describe the encoder actually used by concept alignment without secrets."""
    from app.memory import embeddings

    provider = str(config.EMBEDDING_PROVIDER or "auto").strip().lower()
    model_name = str(config.EMBEDDING_MODEL or "")
    unavailable_identity = {
        "backend": "semantic_unavailable",
        "configured_provider": provider,
        "configured_model": model_name,
        "configured_dimension": int(config.EMBEDDING_DIM),
        "concept_vector_policy": "canonical-label-summary-semantic-only/v1",
    }
    if provider == "ngram":
        return {**unavailable_identity, "unavailable_reason": "ngram_provider_has_no_semantic_space"}
    record, _error = embeddings._load_model_record()
    if record is None:
        # Concept alignment requests semantic-only encodings. The legacy n-gram
        # fallback is not used as a comparable concept vector.
        return {**unavailable_identity, "unavailable_reason": "local_semantic_encoder_unavailable"}
    try:
        policy = embeddings._encoding_policy(record["model"])
        dimension = record["model"].get_sentence_embedding_dimension()
    except Exception as exc:
        raise PostprocessUnavailable("概念对齐的实际embedding身份不可验证") from exc
    if type(dimension) is not int or dimension <= 0:
        raise PostprocessUnavailable("概念对齐的embedding维度不可验证")
    revision = record.get("verified_revision")
    identity = {
        "backend": record.get("provider"),
        "model": record.get("model_name"),
        "verified_revision": revision,
        "dimension": dimension,
        "encoding_policy": policy,
    }
    if not revision:
        # A configured model alias can move. A per-process nonce prevents an
        # unpinned model from reusing receipts after its runtime is replaced.
        nonce = record.get("session_nonce")
        if not isinstance(nonce, str) or not nonce:
            raise PostprocessUnavailable("未固定revision的embedding运行身份不可验证")
        identity["runtime_nonce"] = nonce
    return identity


def _alignment_runtime() -> tuple[dict[str, Any], Any]:
    from app.services.knowledge_contract import grounded_subjects
    from app.services.concept_alignment import (
        ALIGNMENT_POLICY_VERSION,
        CONCEPT_LINK_CANDIDATE_POLICY,
        _disambiguate_with_llm,
        _document_senses,
        compare_mentions,
        _load_concept_candidate_snapshot,
        _match_concept,
        _mention_vector,
        _same_compatible_space,
        _sync_candidate_snapshot,
        _top_candidates,
        align_graph_nodes,
        apply_concept_link_candidates,
        prepare_concept_link_candidates,
    )
    from app.memory.repos.concept_repo import (
        _valid_embedding_space_identity,
        concept_representation_sha256,
        concept_representation_text,
        ensure_generated_alignment,
        ensure_pending_alignment,
        find_concept_alias_candidates,
        get_generated_alignment_state,
        iter_concept_embedding_candidates,
        merge_concept_summary,
    )
    from app.memory import embeddings
    from app.services.concept_embeddings import (
        ConceptVector,
        _embedding_space_id,
        encode_concept_representation,
        encode_concept_representations,
    )
    from app.services.graph_management import _is_confident_match
    from app.services.model_profiles import model_available

    uses_llm = bool(
        config.SEMANTIC_ALIGN_ENABLED
        and config.CONCEPT_LLM_DISAMBIGUATION
        and model_available()
    )
    llm = None
    llm_identity: dict[str, Any] = {"enabled": False}
    if uses_llm:
        from app.services.generation_cache import model_fingerprint
        from app.services.llm import get_fast_llm

        llm = get_fast_llm()
        fingerprint = model_fingerprint(llm)
        if not fingerprint:
            raise PostprocessUnavailable("概念消歧模型身份不可验证")
        llm_identity = {"enabled": True, "fingerprint_sha256": _sha256(_canonical(fingerprint))}

    code_sha = _source_sha256(
        _run_alignment,
        _embedding_identity,
        align_graph_nodes,
        _load_concept_candidate_snapshot,
        _sync_candidate_snapshot,
        _same_compatible_space,
        _mention_vector,
        _match_concept,
        _top_candidates,
        _disambiguate_with_llm,
        _document_senses,
        compare_mentions,
        grounded_subjects,
        ConceptVector,
        encode_concept_representations,
        encode_concept_representation,
        _embedding_space_id,
        concept_representation_text,
        concept_representation_sha256,
        merge_concept_summary,
        iter_concept_embedding_candidates,
        _valid_embedding_space_identity,
        find_concept_alias_candidates,
        ensure_pending_alignment,
        get_generated_alignment_state,
        ensure_generated_alignment,
        prepare_concept_link_candidates,
        apply_concept_link_candidates,
        _is_confident_match,
        embeddings.embed_text,
        embeddings.embed_texts,
        embeddings.embed_texts_detailed,
        embeddings.cosine_similarity,
        embeddings.decode_embedding,
        embeddings.encode_embedding,
        embeddings._resolve_encoder_context,
        embeddings._encoding_policy,
        ALIGNMENT_POLICY_VERSION,
        CONCEPT_LINK_CANDIDATE_POLICY,
        int(config.MAX_CONCEPT_LINKS_PER_GRAPH),
    )
    identity = {
        "embedding": _embedding_identity(),
        "llm": llm_identity,
        "semantic_align_enabled": bool(config.SEMANTIC_ALIGN_ENABLED),
        "concept_llm_disambiguation": bool(config.CONCEPT_LLM_DISAMBIGUATION),
    }
    return {"code_sha256": code_sha, **identity}, llm


def _memory_runtime() -> tuple[dict[str, Any], Any]:
    from app.prompts.graph_gen import MEMORY_SUMMARY_PROMPT
    from app.services.generation_cache import model_fingerprint
    from app.services.token_budget import model_budget
    from app.services.model_profiles import model_available
    from app.services.llm import invoke_structured
    from app.memory.repos.memory_repo import ensure_generated_memory_snapshot

    if not model_available():
        model_identity: dict[str, Any] = {"mode": "deterministic_fallback"}
        llm = None
    else:
        from app.services.llm import get_fast_llm

        llm = get_fast_llm()
        fingerprint = model_fingerprint(llm)
        if not fingerprint:
            raise PostprocessUnavailable("记忆摘要模型身份不可验证")
        model_identity = {
            "mode": "llm",
            "fingerprint_sha256": _sha256(_canonical(fingerprint)),
        }
    code_sha = _source_sha256(
        _run_memory,
        _prepare_memory_work,
        _memory_source,
        invoke_structured,
        ensure_generated_memory_snapshot,
        MEMORY_SUMMARY_PROMPT,
        MEMORY_SPEC_VERSION,
        MAX_MEMORY_WORK_BYTES,
        _canonical(model_budget(llm).report()) if llm is not None else "offline",
    )
    return {"code_sha256": code_sha, **model_identity}, llm


def _auto_link_identity() -> dict[str, Any]:
    from app.services.graph_management import (
        AUTO_LINK_CANDIDATE_POLICY,
        _is_confident_match,
        apply_auto_link_candidates,
        prepare_auto_link_candidates,
    )
    from app.memory.repos.graph_repo import ensure_generated_graph_link

    return {
        "code_sha256": _source_sha256(
            _run_auto_link,
            _is_confident_match,
            prepare_auto_link_candidates,
            apply_auto_link_candidates,
            ensure_generated_graph_link,
            AUTO_LINK_CANDIDATE_POLICY,
        ),
        "policy": AUTO_LINK_CANDIDATE_POLICY,
    }


def _quiz_identity() -> dict[str, Any]:
    from app.services.graph_management import (
        GENERATED_QUIZ_SPEC_VERSION,
        _quiz_for_node,
        generate_quiz,
    )
    from app.memory.repos.review_repo import ensure_generated_quiz_review

    return {
        "code_sha256": _source_sha256(
            _run_quiz,
            _compile_quiz_plan,
            _quiz_work_matches,
            _mark_checkpoint_conflict,
            _quiz_for_node, generate_quiz, ensure_generated_quiz_review,
            GENERATED_QUIZ_SPEC_VERSION,
        ),
        "spec_version": GENERATED_QUIZ_SPEC_VERSION,
    }


def _phase_work(phase: dict, *, input_sha: str, kind: str) -> dict[str, Any] | None:
    if phase.get("status") != "running":
        return None
    result = phase.get("result")
    if result is None:
        return None
    if (
        not isinstance(result, dict)
        or set(result) != {"schema_version", "work", "work_sha256"}
        or type(result.get("schema_version")) is not int
        or result.get("schema_version") != 1
        or not isinstance(result.get("work"), dict)
        or not isinstance(result.get("work_sha256"), str)
    ):
        raise PostprocessUnavailable("后处理checkpoint结构无效，需人工核对")
    work = result["work"]
    if (
        _sha256(_canonical(work)) != result["work_sha256"]
        or work.get("work_kind") != kind
        or work.get("phase_input_sha256") != input_sha
    ):
        raise PostprocessUnavailable("后处理checkpoint身份不匹配，需人工核对")
    return work


def _checkpoint(
    job: dict,
    *,
    graph_id: str,
    phase_key: str,
    input_sha: str,
    work: dict[str, Any],
) -> dict[str, Any]:
    phase = generation_phase_repo.checkpoint_phase(
        job, graph_id, phase_key, input_sha, PHASE_VERSION, work,
    )
    if phase.get("status") != "running":
        raise PostprocessUnavailable("后处理checkpoint发生冲突，阶段已转入人工核对")
    return phase


def _mark_checkpoint_conflict(
    job: dict,
    *,
    graph_id: str,
    phase_key: str,
    input_sha: str,
) -> None:
    """Ask the phase repository to retain the first work and fail closed."""
    generation_phase_repo.checkpoint_phase(
        job,
        graph_id,
        phase_key,
        input_sha,
        PHASE_VERSION,
        {
            "work_kind": "dispatcher-conflict/v1",
            "phase_input_sha256": input_sha,
        },
    )


def _candidate_conflict(exc: Exception) -> bool:
    if isinstance(exc, (JobCancelled, JobTimeout)):
        return False
    message = str(exc).lower()
    return any(marker in message for marker in (
        "changed after", "changed before", "no longer", "does not match",
        "digest does not", "was deleted", "moved", "candidate contract",
    ))


def _fail_phase(job: dict, graph_id: str, phase_key: str, input_sha: str, exc: Exception) -> None:
    if isinstance(exc, (JobCancelled, JobTimeout)):
        return
    try:
        generation_phase_repo.fail_phase(
            job, graph_id, phase_key, input_sha, PHASE_VERSION,
            f"phase failed: {type(exc).__name__}",
        )
    except Exception:
        # Preserve the causal error; a stale owner cannot write a failure receipt.
        return


def _begin(
    job: dict,
    *,
    graph_id: str,
    phase_key: str,
    input_sha: str,
    work_kind: str,
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    ensure_job_active(job)
    phase = generation_phase_repo.begin_phase(
        job, graph_id, phase_key, input_sha, version=PHASE_VERSION,
    )
    status = phase.get("status")
    if status == "done":
        return phase, None
    if status != "running":
        raise PostprocessUnavailable("后处理阶段需要人工核对")
    return phase, _phase_work(phase, input_sha=input_sha, kind=work_kind)


def _receipt(phase: dict, result: dict[str, Any]) -> dict[str, Any]:
    if phase.get("status") != "done" or not isinstance(phase.get("result"), dict):
        raise PostprocessUnavailable("后处理阶段没有可信完成回执")
    receipt_result = dict(phase["result"])
    if phase.get("phase_key") == "alignment":
        pending_mentions = receipt_result.get("pending_mentions")
        if not isinstance(pending_mentions, list):
            pending_mentions = []
        pending_count = receipt_result.get("pending_count")
        if type(pending_count) is not int or pending_count < 0:
            pending_count = len(pending_mentions)
        receipt_result["pending_mentions"] = pending_mentions
        receipt_result["pending_count"] = pending_count
    return {
        "graph_id": str(phase["graph_id"]),
        "phase_key": str(phase["phase_key"]),
        "status": "done",
        "result": receipt_result,
    }


def _run_alignment(
    job: dict,
    *,
    graph_id: str,
    core_sha: str,
    identity: dict[str, Any],
    llm: Any,
) -> dict[str, Any]:
    from app.services.concept_alignment import (
        align_graph_nodes,
        apply_concept_link_candidates,
        prepare_concept_link_candidates,
    )

    input_sha = _phase_input_sha(
        core_sha256=core_sha,
        graph_id=graph_id,
        phase_key="alignment",
        code_sha256=identity["code_sha256"],
        identity={key: value for key, value in identity.items() if key != "code_sha256"},
    )
    with recording_stage("alignment"):
        phase, work = _begin(
            job, graph_id=graph_id, phase_key="alignment", input_sha=input_sha,
            work_kind="alignment-link-candidates/v1",
        )
        if phase.get("status") == "done":
            return _receipt(phase, {})
        pending_snapshot: list[dict] | None = None
        pending_snapshot_known = False
        if isinstance(work, dict) and isinstance(work.get("pending_mentions"), list):
            pending_snapshot = [
                dict(item) for item in work["pending_mentions"] if isinstance(item, dict)
            ]
            pending_snapshot_known = True
        try:
            if work is None:
                ensure_job_active(job)
                aligned_mentions = align_graph_nodes(
                    graph_id,
                    llm=llm,
                    job=job,
                    propose_links=False,
                )
                raw_pending = getattr(aligned_mentions, "pending_mentions", None)
                if isinstance(raw_pending, list):
                    pending_snapshot = [
                        dict(item) for item in raw_pending if isinstance(item, dict)
                    ]
                    pending_snapshot_known = True
                else:
                    pending_snapshot = None
                    pending_snapshot_known = False
                if aligned_mentions.errors:
                    raise PostprocessUnavailable("概念提及对齐存在需核对项")
                nodes = repository.get_nodes(graph_id)
                prepared = prepare_concept_link_candidates(graph_id, nodes, job=job)
                pending_mentions = pending_snapshot or []
                report_details_complete = (
                    job.get("_attempt_mode") == "generate"
                    and int(phase.get("attempt") or 0) == int(job.get("attempt") or 0)
                )
                raw_new = aligned_mentions.new_concepts
                raw_reinforced = aligned_mentions.reinforced
                report_details_complete = report_details_complete and (
                    isinstance(raw_new, list)
                    and all(
                        isinstance(item, dict)
                        and isinstance(item.get("id"), str)
                        and isinstance(item.get("label"), str)
                        and isinstance(item.get("source_graph_title"), str)
                        for item in raw_new
                    )
                    and isinstance(raw_reinforced, list)
                    and all(
                        isinstance(item, dict)
                        and isinstance(item.get("id"), str)
                        and isinstance(item.get("label"), str)
                        and type(item.get("mention_count")) is int
                        for item in raw_reinforced
                    )
                )
                report_details = {"new_concepts": [], "reinforced": []}
                if report_details_complete:
                    report_details = {
                        "new_concepts": [
                            {key: item[key] for key in ("id", "label", "source_graph_title")}
                            for item in raw_new
                        ],
                        "reinforced": [
                            {key: item[key] for key in ("id", "label", "mention_count")}
                            for item in raw_reinforced
                        ],
                    }
                work = {
                    "work_kind": "alignment-link-candidates/v1",
                    "phase_input_sha256": input_sha,
                    "aligned_mentions": int(aligned_mentions.aligned),
                    "pending_count": len(pending_mentions),
                    "pending_mentions": pending_mentions,
                    "prepared": prepared,
                    "report_details_complete": report_details_complete,
                    "report_attempt": int(phase.get("attempt") or 0)
                    if report_details_complete else None,
                }
                if report_details_complete:
                    candidate_work = {**work, **report_details}
                    if len(_canonical(candidate_work).encode("utf-8")) <= generation_phase_repo.MAX_PHASE_CHECKPOINT_BYTES - 1024:
                        work = candidate_work
                    else:
                        work["report_details_complete"] = False
                _checkpoint(
                    job, graph_id=graph_id, phase_key="alignment", input_sha=input_sha,
                    work=work,
                )
            prepared = work.get("prepared")
            if not isinstance(prepared, dict) or prepared.get("graph_id") != graph_id:
                raise PostprocessUnavailable("概念关系候选checkpoint无效")
            pending_mentions = work.get("pending_mentions")
            if not isinstance(pending_mentions, list):
                pending_mentions = []
            pending_mentions = [
                dict(item) for item in pending_mentions if isinstance(item, dict)
            ]
            pending_count = work.get("pending_count")
            if type(pending_count) is not int or pending_count < 0:
                pending_count = len(pending_mentions)
            ensure_job_active(job)
            applied = apply_concept_link_candidates(prepared, job=job)
            result = {
                "aligned_mentions": int(work.get("aligned_mentions") or 0),
                "pending_count": pending_count,
                "pending_mentions": pending_mentions,
                "candidate_count": int(applied.get("candidate_count") or 0),
                "candidate_sha256": str(applied.get("input_sha256") or ""),
                "report_details_complete": (
                    work.get("report_details_complete") is True
                    and job.get("_attempt_mode") == "generate"
                    and work.get("report_attempt") == int(job.get("attempt") or 0)
                    and int(phase.get("attempt") or 0) == int(job.get("attempt") or 0)
                ),
            }
            if result["report_details_complete"]:
                result["new_concepts"] = list(work.get("new_concepts") or [])
                result["reinforced"] = list(work.get("reinforced") or [])
                result["new_links"] = list(applied.get("created_links") or [])
                result["pending_links"] = len(result["new_links"])
            phase = generation_phase_repo.complete_phase(
                job, graph_id, "alignment", input_sha, PHASE_VERSION, result,
            )
            return _receipt(phase, result)
        except Exception as exc:
            if isinstance(exc, (JobCancelled, JobTimeout)):
                raise
            failure_status = "failed"
            if work is not None and _candidate_conflict(exc):
                try:
                    _mark_checkpoint_conflict(
                        job, graph_id=graph_id, phase_key="alignment", input_sha=input_sha,
                    )
                    failure_status = "needs_review"
                except Exception as conflict_exc:
                    _fail_phase(job, graph_id, "alignment", input_sha, conflict_exc)
            else:
                _fail_phase(job, graph_id, "alignment", input_sha, exc)
            # Do not emit a partial result if this attempt lost its owner fence.
            ensure_job_active(job)
            raise _AlignmentPhaseFailure(
                graph_id=graph_id,
                failure_status=failure_status,
                failure_type=type(exc).__name__,
                pending_mentions=pending_snapshot,
                pending_known=pending_snapshot_known,
            ) from exc


def _memory_source(graph_id: str) -> str:
    graph = repository.get_graph(graph_id)
    if not isinstance(graph, dict):
        raise PostprocessUnavailable("记忆摘要的已保存图谱不存在")
    # A chapter-only mother graph retains the complete immutable source for
    # coordinates. Its generated outline or Mermaid represents the chosen scope.
    source = graph.get("markdown_outline") or graph.get("mermaid_code") or graph.get("raw_content") or ""
    if not isinstance(source, str) or not source:
        raise PostprocessUnavailable("记忆摘要的已保存内容为空")
    return source


def _prepare_memory_work(
    job: dict,
    *,
    graph_id: str,
    input_sha: str,
    core_sha: str,
    identity: dict[str, Any],
    llm: Any,
) -> dict[str, Any]:
    from app.prompts.graph_gen import MEMORY_SUMMARY_PROMPT
    from app.services.llm import invoke_structured

    source = _memory_source(graph_id)
    prompt = MEMORY_SUMMARY_PROMPT.replace("{content}", source)
    status = "model"
    data = None
    if llm is not None:
        ensure_job_active(job)
        try:
            data = invoke_structured(prompt, llm=llm, retries=1)
        except (JobCancelled, JobTimeout):
            raise
        except Exception:
            data = None
        ensure_job_active(job)
    if (
        isinstance(data, dict)
        and isinstance(data.get("summary"), str)
        and isinstance(data.get("key_points", []), list)
        and all(isinstance(point, str) for point in data.get("key_points", []))
        and data["summary"].strip()
    ):
        summary = data["summary"].strip()
        key_points = [point.strip() for point in data.get("key_points", []) if point.strip()]
    else:
        summary = (source.strip().splitlines() or ["脉络图摘要"])[0][:80]
        key_points = []
        status = "fallback_no_model" if llm is None else "fallback_model_output_unavailable"
    work = {
        "work_kind": "memory-summary/v1",
        "phase_input_sha256": input_sha,
        "summary": summary,
        "key_points": key_points,
        "memory_status": status,
        "signature": {
            "spec_version": MEMORY_SPEC_VERSION,
            "core_sha256": core_sha,
            "phase_input_sha256": input_sha,
            "source_sha256": _sha256(source),
            "model_identity_sha256": _sha256(_canonical(
                {key: value for key, value in identity.items() if key != "code_sha256"}
            )),
        },
    }
    if len(_canonical(work).encode("utf-8")) > MAX_MEMORY_WORK_BYTES:
        summary = (source.strip().splitlines() or ["脉络图摘要"])[0][:80]
        key_points = []
        work["summary"] = summary
        work["key_points"] = key_points
        work["memory_status"] = "fallback_oversize_output"
    return work


def _run_memory(
    job: dict,
    *,
    graph_id: str,
    core_sha: str,
    identity: dict[str, Any],
    llm: Any,
) -> dict[str, Any]:
    from app.memory.repos.memory_repo import ensure_generated_memory_snapshot

    input_sha = _phase_input_sha(
        core_sha256=core_sha,
        graph_id=graph_id,
        phase_key="memory",
        code_sha256=identity["code_sha256"],
        identity={key: value for key, value in identity.items() if key != "code_sha256"},
    )
    with recording_stage("memory"):
        phase, work = _begin(
            job, graph_id=graph_id, phase_key="memory", input_sha=input_sha,
            work_kind="memory-summary/v1",
        )
        if phase.get("status") == "done":
            return _receipt(phase, {})
        try:
            if work is None:
                work = _prepare_memory_work(
                    job, graph_id=graph_id, input_sha=input_sha, core_sha=core_sha,
                    identity=identity, llm=llm,
                )
                _checkpoint(
                    job, graph_id=graph_id, phase_key="memory", input_sha=input_sha,
                    work=work,
                )
            if (
                not isinstance(work.get("summary"), str)
                or not isinstance(work.get("key_points"), list)
                or not isinstance(work.get("signature"), dict)
            ):
                raise PostprocessUnavailable("记忆摘要checkpoint无效")
            ensure_job_active(job)
            conn = get_connection(job["_database_path"])
            try:
                conn.execute("BEGIN IMMEDIATE")
                ensured = ensure_generated_memory_snapshot(
                    graph_id,
                    work["summary"],
                    work["key_points"],
                    work["signature"],
                    job=job,
                    conn=conn,
                )
                result = {
                    "snapshot_id": str(ensured["snapshot_id"]),
                    "memory_status": str(work.get("memory_status") or "model"),
                }
                phase = generation_phase_repo.complete_phase(
                    job, graph_id, "memory", input_sha, PHASE_VERSION, result, conn=conn,
                )
                if phase.get("status") != "done":
                    raise PostprocessUnavailable("记忆摘要阶段没有可信完成回执")
                conn.commit()
            except BaseException:
                conn.rollback()
                raise
            finally:
                conn.close()
            return _receipt(phase, result)
        except Exception as exc:
            _fail_phase(job, graph_id, "memory", input_sha, exc)
            raise


def _run_auto_link(
    job: dict, *, graph_id: str, core_sha: str, identity: dict[str, Any],
) -> dict[str, Any]:
    from app.services.graph_management import apply_auto_link_candidates, prepare_auto_link_candidates

    input_sha = _phase_input_sha(
        core_sha256=core_sha,
        graph_id=graph_id,
        phase_key="auto_link",
        code_sha256=identity["code_sha256"],
        identity={key: value for key, value in identity.items() if key != "code_sha256"},
    )
    with recording_stage("auto_link"):
        phase, work = _begin(
            job, graph_id=graph_id, phase_key="auto_link", input_sha=input_sha,
            work_kind="auto-link-candidates/v1",
        )
        if phase.get("status") == "done":
            return _receipt(phase, {})
        try:
            if work is None:
                ensure_job_active(job)
                prepared = prepare_auto_link_candidates(graph_id, repository.get_nodes(graph_id))
                work = {
                    "work_kind": "auto-link-candidates/v1",
                    "phase_input_sha256": input_sha,
                    "prepared": prepared,
                }
                _checkpoint(
                    job, graph_id=graph_id, phase_key="auto_link", input_sha=input_sha,
                    work=work,
                )
            prepared = work.get("prepared")
            if not isinstance(prepared, dict) or prepared.get("graph_id") != graph_id:
                raise PostprocessUnavailable("自动关联候选checkpoint无效")
            ensure_job_active(job)
            conn = get_connection(job["_database_path"])
            try:
                conn.execute("BEGIN IMMEDIATE")
                applied = apply_auto_link_candidates(prepared, job=job, conn=conn)
                result = {
                    "candidate_count": int(applied.get("candidate_count") or 0),
                    "candidate_sha256": str(applied.get("input_sha256") or ""),
                    "created_links": applied.get("created_links") or [],
                    "created_links_complete": (
                        job.get("_attempt_mode") == "generate"
                        and int(phase.get("attempt") or 0) == int(job.get("attempt") or 0)
                        and work.get("phase_input_sha256") == input_sha
                    ),
                }
                phase = generation_phase_repo.complete_phase(
                    job, graph_id, "auto_link", input_sha, PHASE_VERSION, result, conn=conn,
                )
                if phase.get("status") != "done":
                    raise PostprocessUnavailable("自动关联阶段没有可信完成回执")
                conn.commit()
            except BaseException:
                conn.rollback()
                raise
            finally:
                conn.close()
            return _receipt(phase, result)
        except Exception as exc:
            if work is not None and _candidate_conflict(exc):
                _mark_checkpoint_conflict(
                    job, graph_id=graph_id, phase_key="auto_link", input_sha=input_sha,
                )
                raise PostprocessUnavailable("冻结的自动关联候选已变化，需人工核对") from exc
            _fail_phase(job, graph_id, "auto_link", input_sha, exc)
            raise


def _compile_quiz_plan(nodes: list[dict], quiz_for_node: Callable) -> tuple[list[dict], dict[str, Any]]:
    """Digest every saved node and deterministic quiz without persisting node text."""
    if not isinstance(nodes, list):
        raise PostprocessUnavailable("已保存节点集合无效")
    if any(not isinstance(node, dict) for node in nodes):
        raise PostprocessUnavailable("已保存节点集合包含无法验证的项目")
    if any(not isinstance(node.get("id"), str) or not node.get("id") for node in nodes):
        raise PostprocessUnavailable("已保存节点集合包含缺失身份")
    ordered_nodes = sorted(nodes, key=lambda node: node["id"])
    quiz_nodes: list[dict] = []
    node_ids: list[str] = []
    semantic_rows: list[dict[str, str]] = []
    output_rows: list[dict[str, str]] = []
    seen: set[str] = set()
    for index, node in enumerate(ordered_nodes):
        node_id = node.get("id")
        label = node.get("label")
        note_value = node.get("note")
        type_value = node.get("node_type")
        related_value = node.get("related_nodes")
        if (
            not isinstance(node_id, str) or not node_id
            or node_id in seen
            or not isinstance(label, str) or not label
            or (note_value is not None and not isinstance(note_value, str))
            or (type_value is not None and not isinstance(type_value, str))
            or (related_value is not None and (
                not isinstance(related_value, list)
                or any(not isinstance(item, str) for item in related_value)
            ))
        ):
            raise PostprocessUnavailable(f"第{index + 1}个节点的练习输入不完整或重复")
        seen.add(node_id)
        node_input = {
            "id": node_id,
            "label": label,
            "note": note_value or "",
            "node_type": type_value or "concept",
            "related_nodes": list(related_value or []),
        }
        question, answer, question_type = quiz_for_node(node_input)
        if not all(isinstance(value, str) for value in (question, answer, question_type)):
            raise PostprocessUnavailable("确定性练习配方返回了无效字段")
        node_ids.append(node_id)
        semantic_rows.append({
            "id": node_id,
            "sha256": _sha256(_canonical(node_input)),
        })
        output_rows.append({
            "id": node_id,
            "sha256": _sha256(_canonical({
                "question": question,
                "answer": answer,
                "question_type": question_type,
            })),
        })
        quiz_nodes.append(node_input)
    digests = {
        "node_count": len(node_ids),
        "node_ids_sha256": _sha256(_canonical(node_ids)),
        "node_inputs_sha256": _sha256(_canonical(semantic_rows)),
        "quiz_outputs_sha256": _sha256(_canonical(output_rows)),
    }
    return quiz_nodes, digests


def _quiz_work_matches(
    work: dict[str, Any], digests: dict[str, Any], spec_version: str,
) -> bool:
    expected_keys = {
        "work_kind", "phase_input_sha256", "spec_version", "node_count",
        "node_ids_sha256", "node_inputs_sha256", "quiz_outputs_sha256",
    }
    return (
        isinstance(work, dict)
        and set(work) == expected_keys
        and work.get("work_kind") == "quiz-candidates/v1"
        and work.get("spec_version") == spec_version
        and all(work.get(key) == value for key, value in digests.items())
    )


def _run_quiz(
    job: dict, *, graph_id: str, core_sha: str, identity: dict[str, Any],
) -> dict[str, Any]:
    from app.services.graph_management import _quiz_for_node, generate_quiz

    input_sha = _phase_input_sha(
        core_sha256=core_sha,
        graph_id=graph_id,
        phase_key="quiz",
        code_sha256=identity["code_sha256"],
        identity={key: value for key, value in identity.items() if key != "code_sha256"},
    )
    with recording_stage("quiz"):
        phase, work = _begin(
            job, graph_id=graph_id, phase_key="quiz", input_sha=input_sha,
            work_kind="quiz-candidates/v1",
        )
        if phase.get("status") == "done":
            return _receipt(phase, {})
        try:
            ensure_job_active(job)
            current_nodes = repository.get_nodes(graph_id)
            quiz_nodes, quiz_digests = _compile_quiz_plan(current_nodes, _quiz_for_node)
            if work is None:
                work = {
                    "work_kind": "quiz-candidates/v1",
                    "phase_input_sha256": input_sha,
                    "spec_version": identity["spec_version"],
                    **quiz_digests,
                }
                _checkpoint(
                    job, graph_id=graph_id, phase_key="quiz", input_sha=input_sha,
                    work=work,
                )
            elif not _quiz_work_matches(work, quiz_digests, identity["spec_version"]):
                _mark_checkpoint_conflict(
                    job, graph_id=graph_id, phase_key="quiz", input_sha=input_sha,
                )
                raise CheckpointConflict("冻结的练习题节点或输出已变化，需人工核对")
            ensure_job_active(job)
            conn = get_connection(job["_database_path"])
            try:
                conn.execute("BEGIN IMMEDIATE")
                created = generate_quiz(graph_id, quiz_nodes, job=job, conn=conn)
                result = {"prepared_count": len(quiz_nodes), "created_count": int(created)}
                phase = generation_phase_repo.complete_phase(
                    job, graph_id, "quiz", input_sha, PHASE_VERSION, result, conn=conn,
                )
                if phase.get("status") != "done":
                    raise PostprocessUnavailable("练习生成阶段没有可信完成回执")
                conn.commit()
            except BaseException:
                conn.rollback()
                raise
            finally:
                conn.close()
            return _receipt(phase, result)
        except CheckpointConflict:
            raise
        except Exception as exc:
            if work is not None and _candidate_conflict(exc):
                _mark_checkpoint_conflict(
                    job, graph_id=graph_id, phase_key="quiz", input_sha=input_sha,
                )
                raise PostprocessUnavailable("冻结的练习题输入已变化，需人工核对") from exc
            _fail_phase(job, graph_id, "quiz", input_sha, exc)
            raise


def run_postprocess(manifest: dict[str, Any], job: dict[str, Any]) -> dict[str, Any]:
    """Run verified post-save work for either the initial attempt or explicit resume."""
    if not isinstance(manifest, dict) or not isinstance(job, dict):
        raise PostprocessUnavailable("已保存任务的后处理上下文无效")
    if (
        job.get("_persisted") is not True
        or job.get("kind") != "graph_generation"
        or job.get("_attempt_mode") not in {"generate", "post_save"}
        or not all(job.get(key) for key in (
            "id", "attempt", "_owner_token", "_runtime_id", "_database_path",
        ))
    ):
        raise PostprocessUnavailable("后处理dispatcher只接受当前持有执行权的持久生成任务")
    ensure_job_active(job)
    verified = generation_phase_repo.verify_core_manifest(
        str(job["id"]), path=str(job["_database_path"]),
    )
    verified_manifest = verified["manifest"]
    core_sha = str(verified["manifest_sha256"])
    if _canonical(manifest) != _canonical(verified_manifest):
        raise PostprocessUnavailable("后处理factory提供的核心事实已变化，需人工核对")
    root_graph_id = str(verified_manifest.get("root_graph_id") or "")
    if not root_graph_id or root_graph_id != str(job.get("persisted_graph_id") or ""):
        raise PostprocessUnavailable("后处理任务与不可变图谱映射不一致")
    job["_core_manifest_sha256"] = core_sha
    job["_core_manifest_graph_ids"] = frozenset(
        str(item["id"])
        for item in verified_manifest.get("graphs", [])
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    )
    plan = generation_phase_repo.build_post_plan(verified_manifest)
    supplied_plan = job.get("_phase_plan")
    if supplied_plan and _canonical(supplied_plan) != _canonical(plan):
        raise PostprocessUnavailable("续跑phase计划与已保存核心清单不一致")

    ensure_job_active(job)
    alignment_identity, alignment_llm = _alignment_runtime()
    memory_identity, memory_llm = _memory_runtime()
    auto_identity = _auto_link_identity()
    quiz_identity = _quiz_identity()
    identities = {
        "alignment": alignment_identity,
        "memory": memory_identity,
        "auto_link": auto_identity,
        "quiz": quiz_identity,
    }
    results: list[dict[str, Any]] = []
    memory_status = "unknown"
    memory_snapshot_id = ""
    auto_links: list[dict] = []
    auto_links_known = not bool(
        verified_manifest.get("post_options", {}).get("auto_link")
    )
    alignment_results: list[dict[str, Any]] = []

    for index, item in enumerate(plan, start=1):
        ensure_job_active(job)
        phase_key = str(item["phase_key"])
        graph_id = str(item["graph_id"])
        job["stage"] = {
            "alignment": "概念对齐",
            "memory": "长期记忆",
            "auto_link": "自动关联",
            "quiz": "生成练习",
        }[phase_key]
        job["progress"] = min(99, 90 + round(index * 9 / max(1, len(plan))))
        if phase_key == "alignment":
            try:
                current = _run_alignment(
                    job, graph_id=graph_id, core_sha=core_sha,
                    identity=identities[phase_key], llm=alignment_llm,
                )
            except (JobCancelled, JobTimeout):
                raise
            except Exception as exc:
                ensure_job_active(job)
                from app.services.generation_result import build_alignment_failure_result

                if isinstance(exc, _AlignmentPhaseFailure):
                    failed_graph_id = exc.graph_id
                    failure_status = exc.failure_status
                    failure_type = exc.failure_type
                    pending_snapshot = exc.pending_mentions
                    pending_known = exc.pending_known
                else:
                    failed_graph_id = graph_id
                    failure_status = "failed"
                    failure_type = type(exc).__name__
                    pending_snapshot = None
                    pending_known = False
                partial_result = build_alignment_failure_result(
                    verified_manifest,
                    job,
                    phase_receipts=results,
                    graph_id=failed_graph_id,
                    pending_mentions=pending_snapshot,
                    pending_known=pending_known,
                    failure_status=failure_status,
                    failure_type=failure_type,
                )
                raise JobPartialFailure(
                    "核心图谱已保存，但概念对齐阶段未完成。",
                    partial_result,
                ) from exc
            alignment_results.append(current["result"])
        elif phase_key == "memory":
            try:
                current = _run_memory(
                    job, graph_id=graph_id, core_sha=core_sha,
                    identity=identities[phase_key], llm=memory_llm,
                )
            except (JobCancelled, JobTimeout):
                raise
            except Exception as exc:
                _raise_postprocess_partial_failure(
                    verified_manifest, job, results, graph_id=graph_id,
                    phase_key=phase_key, exc=exc,
                )
            receipt = current["result"]
            memory_snapshot_id = str(receipt.get("snapshot_id") or "")
            memory_status = str(receipt.get("memory_status") or "unknown")
            if memory_status.startswith("fallback"):
                job.setdefault("_postprocess_warnings", []).append(
                    "记忆摘要使用确定性回退；没有记录模型生成质量"
                )
        elif phase_key == "auto_link":
            try:
                current = _run_auto_link(
                    job, graph_id=graph_id, core_sha=core_sha,
                    identity=identities[phase_key],
                )
            except (JobCancelled, JobTimeout):
                raise
            except Exception as exc:
                _raise_postprocess_partial_failure(
                    verified_manifest, job, results, graph_id=graph_id,
                    phase_key=phase_key, exc=exc,
                )
            if current["result"].get("created_links_complete") is True:
                auto_links = list(current["result"].get("created_links") or [])
                auto_links_known = True
            else:
                auto_links_known = False
        elif phase_key == "quiz":
            try:
                current = _run_quiz(
                    job, graph_id=graph_id, core_sha=core_sha,
                    identity=identities[phase_key],
                )
            except (JobCancelled, JobTimeout):
                raise
            except Exception as exc:
                _raise_postprocess_partial_failure(
                    verified_manifest, job, results, graph_id=graph_id,
                    phase_key=phase_key, exc=exc,
                )
        else:
            raise PostprocessUnavailable("核心清单包含未知后处理阶段")
        results.append(current)
        ensure_job_active(job, completed_step=True)

    warnings = list(job.pop("_postprocess_warnings", []))
    result = {
        "id": root_graph_id,
        "core_saved": True,
        "complete": all(item.get("status") == "done" for item in results)
        and len(results) == len(plan),
        "resumable": False,
        "retryable": False,
        "memory_snapshot_id": memory_snapshot_id,
        "memory_status": memory_status,
        "alignment_receipts": alignment_results,
        "phase_receipts": results,
        "warnings": warnings,
    }
    if auto_links_known:
        result["auto_links"] = auto_links
    return result


def _raise_postprocess_partial_failure(
    manifest: dict[str, Any],
    job: dict[str, Any],
    phase_receipts: list[dict[str, Any]],
    *,
    graph_id: str,
    phase_key: str,
    exc: Exception,
) -> None:
    """Carry only trusted completed receipts across a later phase failure."""
    if isinstance(exc, (JobCancelled, JobTimeout)):
        raise exc
    # A partial result is writable only while this attempt still owns the job.
    ensure_job_active(job)
    from app.services.generation_result import build_postprocess_failure_result

    partial_result = build_postprocess_failure_result(
        manifest,
        job,
        phase_receipts=phase_receipts,
        graph_id=graph_id,
        phase_key=phase_key,
        failure_type=type(exc).__name__,
    )
    raise JobPartialFailure(
        "核心图谱已保存，但保存后处理阶段未完成。",
        partial_result,
    ) from exc
