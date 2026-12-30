"""Durable core-save facts and fenced post-save phase receipts.

This module deliberately does not create schema.  The single source of DDL is
app.memory.models; that schema is being wired by the generation-job owner.
Callers that pass a connection retain transaction ownership.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import sqlite3
import time
from typing import Any

from app.memory.database import get_connection


CORE_MANIFEST_VERSION = 1
ALLOWED_PHASES = frozenset({"alignment", "memory", "auto_link", "quiz"})
MAX_CORE_MANIFEST_BYTES = 16 * 1024 * 1024
MAX_PHASE_RESULT_BYTES = 64 * 1024
PHASE_CHECKPOINT_SCHEMA_VERSION = 1
MAX_PHASE_CHECKPOINT_BYTES = MAX_PHASE_RESULT_BYTES
MAX_PHASE_ERROR_CHARS = 2048

_SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
_SECRET_RESULT_KEYS = frozenset({
    "api_key", "apikey", "access_token", "refresh_token", "authorization",
    "password", "secret", "credential", "credentials", "encrypted_key",
    "owner_token", "runtime_id",
    "provider_client", "client_object", "raw_provider_response", "provider_response",
    "raw_response",
})
_SECRET_TEXT_RE = re.compile(
    r"(?i)(api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|"
    r"owner[_-]?token|runtime[_-]?id|password|secret)\s*[:=]\s*"
    r"(?:bearer\s+)?(?:\"[^\"]*\"|'[^']*'|[^\s,;]+)"
)


class PhaseRepositoryError(RuntimeError):
    """Base error for fenced save and phase operations."""


class JobOwnerError(PhaseRepositoryError):
    """The supplied connection or task does not hold the durable write fence."""


class CoreFactsError(PhaseRepositoryError):
    """The stored graph does not match a complete, verified core manifest."""


class PhaseConflictError(PhaseRepositoryError):
    """A phase has incompatible input/version or an uncertain prior state."""


def _canonical_json(value: Any, *, max_bytes: int) -> str:
    safe = _safe_json_value(value)
    encoded = json.dumps(
        safe,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
        allow_nan=False,
    )
    if len(encoded.encode("utf-8")) > max_bytes:
        raise ValueError("phase JSON exceeds its bounded size")
    return encoded


def _safe_json_value(value: Any, path: str = "$") -> Any:
    if isinstance(value, str):
        if _SECRET_TEXT_RE.search(value):
            raise TypeError(f"{path} contains credential-like text")
        return value
    if value is None or isinstance(value, (bool, int)):
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            raise TypeError(f"{path} contains a non-finite number")
        return value
    if isinstance(value, (bytes, bytearray, memoryview)):
        raise TypeError(f"{path} contains binary data")
    if isinstance(value, (list, tuple)):
        return [_safe_json_value(item, f"{path}[{index}]") for index, item in enumerate(value)]
    if isinstance(value, dict):
        result: dict[str, Any] = {}
        for key, item in value.items():
            if not isinstance(key, str):
                raise TypeError(f"{path} contains a non-string object key")
            normalized_key = key.strip().lower().replace("-", "_")
            if (
                normalized_key in _SECRET_RESULT_KEYS
                or re.search(
                    r"(^|_)(api_key|api_token|access_token|refresh_token|authorization|"
                    r"password|secret|credential|token|owner_token|runtime_id)(_|$)",
                    normalized_key,
                )
            ):
                raise TypeError(f"{path}.{key} is not safe to persist")
            result[key] = _safe_json_value(item, f"{path}.{key}")
        return result
    raise TypeError(f"{path} contains a non-JSON object")


def _sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _sha256_bytes(value: bytes | bytearray | memoryview) -> str:
    return hashlib.sha256(bytes(value)).hexdigest()


def _digest_json(value: Any) -> str:
    return _sha256_text(_canonical_json(value, max_bytes=MAX_CORE_MANIFEST_BYTES))


def _encode_phase_checkpoint(work: Any) -> tuple[str, str, str]:
    """Return canonical envelope JSON, canonical work JSON, and its digest."""
    work_json = _canonical_json(work, max_bytes=MAX_PHASE_CHECKPOINT_BYTES)
    safe_work = json.loads(work_json)
    work_sha256 = _sha256_text(work_json)
    envelope = {
        "schema_version": PHASE_CHECKPOINT_SCHEMA_VERSION,
        "work": safe_work,
        "work_sha256": work_sha256,
    }
    envelope_json = _canonical_json(envelope, max_bytes=MAX_PHASE_CHECKPOINT_BYTES)
    return envelope_json, work_json, work_sha256


def _decode_phase_checkpoint(result_json: str) -> tuple[dict[str, Any], str, str]:
    """Validate a persisted checkpoint envelope and recompute its work digest."""
    if not isinstance(result_json, str) or not result_json:
        raise PhaseRepositoryError("phase checkpoint is empty")
    try:
        envelope = json.loads(result_json)
    except (TypeError, ValueError) as exc:
        raise PhaseRepositoryError("phase checkpoint is invalid JSON") from exc
    if (
        not isinstance(envelope, dict)
        or set(envelope) != {"schema_version", "work", "work_sha256"}
        or type(envelope.get("schema_version")) is not int
        or envelope.get("schema_version") != PHASE_CHECKPOINT_SCHEMA_VERSION
        or not isinstance(envelope.get("work_sha256"), str)
    ):
        raise PhaseRepositoryError("phase checkpoint envelope has an unsupported shape")
    try:
        canonical_envelope = _canonical_json(
            envelope, max_bytes=MAX_PHASE_CHECKPOINT_BYTES,
        )
        work_json = _canonical_json(
            envelope["work"], max_bytes=MAX_PHASE_CHECKPOINT_BYTES,
        )
    except (TypeError, ValueError) as exc:
        raise PhaseRepositoryError("phase checkpoint work is not safe bounded JSON") from exc
    if result_json != canonical_envelope:
        raise PhaseRepositoryError("phase checkpoint envelope is not canonical JSON")
    work_sha256 = str(envelope["work_sha256"])
    if (
        not _SHA256_RE.fullmatch(work_sha256)
        or _sha256_text(work_json) != work_sha256
    ):
        raise PhaseRepositoryError("phase checkpoint work digest is invalid")
    return envelope, work_json, work_sha256


def _path_key(path: str) -> str:
    return os.path.normcase(os.path.realpath(os.path.abspath(path)))


def _job_identity(job: dict[str, Any]) -> tuple[str, int, str, str, str]:
    if not isinstance(job, dict):
        raise JobOwnerError("a trusted persisted job context is required")
    job_id = str(job.get("id") or "").strip()
    attempt = job.get("attempt")
    owner_token = str(job.get("_owner_token") or "").strip()
    runtime_id = str(job.get("_runtime_id") or "").strip()
    database_path = str(job.get("_database_path") or "").strip()
    if (
        not job_id
        or type(attempt) is not int
        or attempt < 1
        or not owner_token
        or not runtime_id
        or not database_path
        or job.get("_persisted") is not True
    ):
        raise JobOwnerError("persisted job identity is incomplete")
    return job_id, attempt, owner_token, runtime_id, database_path


def _assert_connection_scope(conn: sqlite3.Connection, captured_path: str) -> None:
    if not conn.in_transaction:
        raise JobOwnerError("owner checks must share the caller's active transaction")
    rows = conn.execute("PRAGMA database_list").fetchall()
    main_path = next((str(row[2] or "") for row in rows if str(row[1]) == "main"), "")
    if not main_path or _path_key(main_path) != _path_key(captured_path):
        raise JobOwnerError("connection is outside the captured job database")


def _load_core_manifest(
    conn: sqlite3.Connection,
    job_id: str,
) -> tuple[dict[str, Any], str, str]:
    row = conn.execute(
        """SELECT manifest_json, manifest_sha256, saved_at
           FROM generation_job_core_facts WHERE job_id = ?""",
        (job_id,),
    ).fetchone()
    if row is None:
        raise CoreFactsError("complete core facts are not recorded")
    manifest_json = str(row["manifest_json"] or "")
    manifest_sha = str(row["manifest_sha256"] or "")
    if not _SHA256_RE.fullmatch(manifest_sha) or _sha256_text(manifest_json) != manifest_sha:
        raise CoreFactsError("stored core manifest digest is invalid")
    try:
        manifest = json.loads(manifest_json)
    except (TypeError, ValueError) as exc:
        raise CoreFactsError("stored core manifest is not valid JSON") from exc
    if (
        not isinstance(manifest, dict)
        or manifest.get("manifest_version") != CORE_MANIFEST_VERSION
        or manifest.get("job_id") != job_id
        or not isinstance(manifest.get("root_graph_id"), str)
        or not isinstance(manifest.get("graphs"), list)
    ):
        raise CoreFactsError("stored core manifest has an unsupported shape")
    return manifest, manifest_sha, str(row["saved_at"])


def _json_column(value: Any, field: str) -> Any:
    if value is None:
        return None
    try:
        parsed = json.loads(str(value))
    except (TypeError, ValueError) as exc:
        raise CoreFactsError(f"core field {field} is not valid JSON") from exc
    return _safe_json_value(parsed, field)


def _build_graph_facts(
    conn: sqlite3.Connection,
    graph_id: str,
    *,
    root_graph_id: str,
    root_source_id: str,
    root_version_id: str,
    root_text: str,
    is_root: bool,
) -> dict[str, Any]:
    graph = conn.execute(
        """SELECT id, title, description, graph_type, mermaid_code, markdown_outline,
                  raw_content, source_type, source_name, source_id, source_version_id,
                  parent_graph_id
           FROM knowledge_graphs WHERE id = ?""",
        (graph_id,),
    ).fetchone()
    if graph is None:
        raise CoreFactsError("a declared core graph does not exist")
    raw_content = graph["raw_content"]
    if not isinstance(raw_content, str):
        raise CoreFactsError("core graph content is missing or not text")
    source_id = str(graph["source_id"] or "")
    version_id = str(graph["source_version_id"] or "")
    if not source_id or not version_id:
        raise CoreFactsError("core graph is not bound to a fixed source version")
    if is_root:
        if graph["parent_graph_id"] is not None:
            raise CoreFactsError("mapped root graph unexpectedly has a parent")
        if source_id != root_source_id or version_id != root_version_id or raw_content != root_text:
            raise CoreFactsError("root graph source binding or body differs from its version")
    else:
        if (
            str(graph["parent_graph_id"] or "") != root_graph_id
            or source_id != root_source_id
            or version_id != root_version_id
        ):
            raise CoreFactsError("chapter graph is not bound to the root source version")

    span = conn.execute(
        """SELECT source_version_id, char_start, char_end
           FROM graph_source_spans WHERE graph_id = ?""",
        (graph_id,),
    ).fetchone()
    span_fact: dict[str, Any] | None = None
    if is_root:
        if span is not None:
            start, end = span["char_start"], span["char_end"]
            if (
                str(span["source_version_id"]) != version_id
                or type(start) is not int
                or type(end) is not int
                or not 0 <= start < end <= len(root_text)
                or root_text[start:end] != raw_content
            ):
                raise CoreFactsError("root source span is inconsistent")
            span_fact = {"source_version_id": version_id, "char_start": start, "char_end": end}
    else:
        if span is None:
            raise CoreFactsError("chapter graph has no verified source span")
        start, end = span["char_start"], span["char_end"]
        if (
            str(span["source_version_id"]) != version_id
            or type(start) is not int
            or type(end) is not int
            or not 0 <= start < end <= len(root_text)
            or root_text[start:end] != raw_content
        ):
            raise CoreFactsError("chapter graph source span is inconsistent")
        span_fact = {"source_version_id": version_id, "char_start": start, "char_end": end}

    nodes = []
    for row in conn.execute(
        """SELECT id, graph_id, parent_id, label, note, node_type, relation_type,
                  relation_status, evidence, related_nodes, order_index, created_by
           FROM graph_nodes WHERE graph_id = ? ORDER BY order_index, id""",
        (graph_id,),
    ).fetchall():
        nodes.append({
            "id": str(row["id"]),
            "graph_id": str(row["graph_id"]),
            "parent_id": row["parent_id"],
            "label": row["label"],
            "note": row["note"],
            "node_type": row["node_type"],
            "relation_type": row["relation_type"],
            "relation_status": row["relation_status"],
            "evidence": row["evidence"],
            "related_nodes": _json_column(row["related_nodes"] or "[]", "graph_nodes.related_nodes"),
            "order_index": int(row["order_index"] or 0),
            "created_by": row["created_by"],
        })
    relations = []
    for row in conn.execute(
        """SELECT id, graph_id, from_node_id, to_node_id, relation_type, directed, evidence
           FROM graph_relations WHERE graph_id = ? ORDER BY id""",
        (graph_id,),
    ).fetchall():
        relations.append({
            "id": str(row["id"]),
            "graph_id": str(row["graph_id"]),
            "from_node_id": str(row["from_node_id"]),
            "to_node_id": str(row["to_node_id"]),
            "relation_type": row["relation_type"],
            "directed": bool(row["directed"]),
            "evidence": _json_column(row["evidence"] or "[]", "graph_relations.evidence"),
        })
    contract_row = conn.execute(
        """SELECT schema_version, main_question, key_points, sources, quality_issues
           FROM graph_content_contracts WHERE graph_id = ?""",
        (graph_id,),
    ).fetchone()
    if contract_row is None:
        raise CoreFactsError("core graph has no persisted knowledge contract")
    contract = {
        "schema_version": contract_row["schema_version"],
        "main_question": contract_row["main_question"],
        "key_points": _json_column(contract_row["key_points"], "graph_content_contracts.key_points"),
        "sources": _json_column(contract_row["sources"], "graph_content_contracts.sources"),
        "quality_issues": _json_column(
            contract_row["quality_issues"], "graph_content_contracts.quality_issues"
        ),
    }

    chunks = []
    chunk_text_by_id: dict[str, str] = {}
    for row in conn.execute(
        """SELECT id, graph_id, chunk_index, text, char_start, char_end
           FROM content_chunks WHERE graph_id = ? ORDER BY chunk_index, id""",
        (graph_id,),
    ).fetchall():
        spaces = []
        for embedding in conn.execute(
            """SELECT e.embedding_space_id, e.vector_blob, s.identity_fingerprint,
                      s.provider, s.model, s.verified_revision, s.actual_dim,
                      s.preprocess_fingerprint, s.normalized
               FROM content_chunk_embedding_spaces e
               JOIN embedding_spaces s ON s.id = e.embedding_space_id
               WHERE e.chunk_id = ? ORDER BY e.embedding_space_id""",
            (row["id"],),
        ).fetchall():
            spaces.append({
                "embedding_space_id": str(embedding["embedding_space_id"]),
                "identity_fingerprint": str(embedding["identity_fingerprint"]),
                "provider": embedding["provider"],
                "model": embedding["model"],
                "verified_revision": embedding["verified_revision"],
                "actual_dim": int(embedding["actual_dim"]),
                "preprocess_fingerprint": embedding["preprocess_fingerprint"],
                "normalized": bool(embedding["normalized"]),
                "vector_sha256": _sha256_bytes(embedding["vector_blob"]),
            })
        text = str(row["text"] or "")
        chunk_text_by_id[str(row["id"])] = text
        chunks.append({
            "id": str(row["id"]),
            "graph_id": str(row["graph_id"]),
            "chunk_index": int(row["chunk_index"]),
            "text_sha256": _sha256_text(text),
            "char_start": row["char_start"],
            "char_end": row["char_end"],
            "embedding_spaces": spaces,
        })
    snapshots = []
    for row in conn.execute(
        """SELECT source_version_id, legacy_chunk_id, graph_id, chunk_index, text,
                  char_start, char_end, locator_status
           FROM source_version_chunks WHERE graph_id = ?
           ORDER BY source_version_id, chunk_index, legacy_chunk_id""",
        (graph_id,),
    ).fetchall():
        snapshots.append({
            "source_version_id": str(row["source_version_id"]),
            "legacy_chunk_id": str(row["legacy_chunk_id"]),
            "graph_id": str(row["graph_id"]),
            "chunk_index": int(row["chunk_index"]),
            "text_sha256": _sha256_text(str(row["text"] or "")),
            "char_start": row["char_start"],
            "char_end": row["char_end"],
            "locator_status": row["locator_status"],
        })
    chunk_by_id = {item["id"]: item for item in chunks}
    snapshot_by_id = {item["legacy_chunk_id"]: item for item in snapshots}
    if len(snapshot_by_id) != len(snapshots) or set(chunk_by_id) != set(snapshot_by_id):
        raise CoreFactsError("saved content chunks and immutable source snapshots disagree")
    source_base = 0 if is_root else int((span_fact or {}).get("char_start", 0))
    for chunk_id, chunk in chunk_by_id.items():
        snapshot = snapshot_by_id[chunk_id]
        if (
            snapshot["source_version_id"] != version_id
            or
            snapshot["graph_id"] != chunk["graph_id"]
            or snapshot["chunk_index"] != chunk["chunk_index"]
            or snapshot["text_sha256"] != chunk["text_sha256"]
        ):
            raise CoreFactsError("content chunk identity differs from its immutable source snapshot")
        if snapshot["locator_status"] == "exact":
            start, end = snapshot["char_start"], snapshot["char_end"]
            local_start, local_end = chunk["char_start"], chunk["char_end"]
            if (
                type(start) is not int
                or type(end) is not int
                or type(local_start) is not int
                or type(local_end) is not int
                or start != source_base + local_start
                or end != source_base + local_end
                or not 0 <= start < end <= len(root_text)
                or root_text[start:end] != chunk_text_by_id[chunk_id]
            ):
                raise CoreFactsError("exact chunk source offsets are inconsistent")
        elif snapshot["char_start"] is not None or snapshot["char_end"] is not None:
            raise CoreFactsError("unverified chunk snapshot must not claim source offsets")

    graph_payload = {
        "id": str(graph["id"]),
        "parent_graph_id": graph["parent_graph_id"],
        "metadata_sha256": _digest_json({
            "title": graph["title"],
            "description": graph["description"],
            "graph_type": graph["graph_type"],
            "source_type": graph["source_type"],
            "source_name": graph["source_name"],
        }),
        "mermaid_sha256": _sha256_text(str(graph["mermaid_code"] or "")),
        "markdown_outline_sha256": _sha256_text(str(graph["markdown_outline"] or "")),
        "raw_content_sha256": _sha256_text(raw_content),
        "source_id": source_id,
        "source_version_id": version_id,
        "source_span": span_fact,
        "nodes": {
            "ids": [item["id"] for item in nodes],
            "sha256": _digest_json(nodes),
        },
        "typed_relations": {
            "ids": [item["id"] for item in relations],
            "sha256": _digest_json(relations),
        },
        "contract_sha256": _digest_json(contract),
        "chunks": {
            "ids": [item["id"] for item in chunks],
            "sha256": _digest_json(chunks),
            "source_snapshot_sha256": _digest_json(snapshots),
        },
    }
    return _safe_json_value(graph_payload)


def _build_core_manifest(
    conn: sqlite3.Connection,
    *,
    job_id: str,
    root_graph_id: str,
    chapter_graph_ids: tuple[str, ...],
    save_kind: str,
    post_options: dict[str, Any],
    require_exact_children: bool = True,
) -> dict[str, Any]:
    mapping = conn.execute(
        "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
        (job_id,),
    ).fetchone()
    if mapping is None or str(mapping["graph_id"]) != root_graph_id:
        raise CoreFactsError("core root does not match the immutable job mapping")
    if len(set(chapter_graph_ids)) != len(chapter_graph_ids) or root_graph_id in chapter_graph_ids:
        raise CoreFactsError("chapter graph list contains duplicate or root identity")
    actual_children = {
        str(row["id"])
        for row in conn.execute(
            "SELECT id FROM knowledge_graphs WHERE parent_graph_id = ?",
            (root_graph_id,),
        ).fetchall()
    }
    if (
        (require_exact_children and actual_children != set(chapter_graph_ids))
        or (not require_exact_children and not set(chapter_graph_ids).issubset(actual_children))
    ):
        raise CoreFactsError("declared chapter list does not match persisted direct children")
    if (
        not isinstance(post_options, dict)
        or set(post_options) != {"auto_link"}
        or type(post_options.get("auto_link")) is not bool
    ):
        raise CoreFactsError("saved post-generation options are invalid")
    root = conn.execute(
        """SELECT id, source_id, source_version_id, raw_content, parent_graph_id
           FROM knowledge_graphs WHERE id = ?""",
        (root_graph_id,),
    ).fetchone()
    if root is None or root["parent_graph_id"] is not None:
        raise CoreFactsError("mapped root graph is missing or has a parent")
    source_id = str(root["source_id"] or "")
    version_id = str(root["source_version_id"] or "")
    version = conn.execute(
        """SELECT v.source_id, original.content_hash, v.parsed_content, v.parse_status
           FROM source_versions v JOIN source_versions original
             ON original.id = COALESCE(v.original_version_id, v.id) AND original.source_id = v.source_id
           WHERE v.id = ?""",
        (version_id,),
    ).fetchone()
    if (
        not source_id
        or not version_id
        or version is None
        or str(version["source_id"]) != source_id
        or str(version["parse_status"] or "") != "ready"
        or not isinstance(version["parsed_content"], str)
        or not _SHA256_RE.fullmatch(str(version["content_hash"] or "").lower())
    ):
        raise CoreFactsError("root source version is missing or mismatched")
    source_text = str(version["parsed_content"])
    source_sha = _sha256_text(source_text)
    if str(root["raw_content"] or "") != source_text:
        raise CoreFactsError("root graph body differs from the immutable source version")
    if save_kind != "generated":
        raise CoreFactsError("only the verified generated-graph save path may mark core saved")
    graphs = [
        _build_graph_facts(
            conn, root_graph_id, root_graph_id=root_graph_id,
            root_source_id=source_id, root_version_id=version_id,
            root_text=source_text, is_root=True,
        )
    ]
    graphs.extend(
        _build_graph_facts(
            conn, chapter_id, root_graph_id=root_graph_id,
            root_source_id=source_id, root_version_id=version_id,
            root_text=source_text, is_root=False,
        )
        for chapter_id in chapter_graph_ids
    )
    return {
        "manifest_version": CORE_MANIFEST_VERSION,
        "job_id": job_id,
        "root_graph_id": root_graph_id,
        "chapter_graph_ids": list(chapter_graph_ids),
        "save_kind": save_kind,
        "post_options": {"auto_link": post_options["auto_link"]},
        "source": {
            "source_id": source_id,
            "source_version_id": version_id,
            "content_sha256": source_sha,
            "original_content_sha256": str(version["content_hash"]).lower(),
        },
        "graphs": graphs,
    }


def mark_core_saved(
    job: dict[str, Any],
    graph_id: str,
    chapter_graph_ids: tuple[str, ...] | list[str] = (),
    save_kind: str = "generated",
) -> dict[str, Any]:
    """Persist complete core facts and save_completed in one owner-fenced transaction."""
    job_id, attempt, owner_token, runtime_id, path = _job_identity(job)
    chapters = tuple(str(item) for item in chapter_graph_ids)
    conn = get_connection(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        assert_job_owner(conn, job, graph_id=graph_id, require_core=False)
        row = conn.execute(
            "SELECT kind, payload_json FROM generation_jobs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        if row is None or str(row["kind"]) != "graph_generation":
            raise CoreFactsError("core facts are restricted to high-level graph generation")
        try:
            payload = json.loads(str(row["payload_json"] or "{}"))
        except (TypeError, ValueError) as exc:
            raise CoreFactsError("generation request options are not valid JSON") from exc
        if not isinstance(payload, dict):
            raise CoreFactsError("generation request options are not an object")
        auto_link = payload.get("auto_link", True)
        if type(auto_link) is not bool:
            raise CoreFactsError("generation auto_link option is invalid")
        post_options = {"auto_link": auto_link}
        manifest = _build_core_manifest(
            conn,
            job_id=job_id,
            root_graph_id=str(graph_id),
            chapter_graph_ids=chapters,
            save_kind=str(save_kind),
            post_options=post_options,
        )
        manifest_json = _canonical_json(manifest, max_bytes=MAX_CORE_MANIFEST_BYTES)
        manifest_sha = _sha256_text(manifest_json)
        existing = conn.execute(
            "SELECT manifest_json, manifest_sha256, saved_at FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        if existing is not None:
            if (
                str(existing["manifest_sha256"]) != manifest_sha
                or str(existing["manifest_json"]) != manifest_json
            ):
                raise CoreFactsError("a different core manifest is already recorded")
            saved_at = float(existing["saved_at"])
        else:
            saved_at = time.time()
            conn.execute(
                """INSERT INTO generation_job_core_facts
                   (job_id, manifest_json, manifest_sha256, saved_at)
                   VALUES (?, ?, ?, ?)""",
                (job_id, manifest_json, manifest_sha, saved_at),
            )
        changed = conn.execute(
            """UPDATE generation_jobs SET save_completed = 1, stage = '核心保存完成',
                   deadline_at = CASE WHEN save_completed = 0 AND deadline_at > ?
                       THEN MAX(deadline_at, ? + timeout_seconds) ELSE deadline_at END,
                   updated_at = ?
               WHERE job_id = ? AND status = 'running' AND attempt = ?
                 AND owner_token = ? AND runtime_id = ? AND lease_expires_at > ?
                 AND cancel_requested = 0 AND commit_started = 1
                 AND persisted_graph_id = ?""",
            (saved_at, saved_at, time.time(), job_id, attempt, owner_token, runtime_id, time.time(), graph_id),
        ).rowcount
        if changed != 1:
            raise JobOwnerError("task owner fence changed before core completion")
        conn.commit()
        _cache_core_verification(job, manifest, manifest_sha)
        job["save_completed"] = True
        return {
            "job_id": job_id,
            "root_graph_id": str(graph_id),
            "chapter_graph_ids": list(chapters),
            "manifest_sha256": manifest_sha,
            "saved_at": saved_at,
        }
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _read_and_verify_core(
    conn: sqlite3.Connection,
    job_id: str,
) -> tuple[dict[str, Any], str]:
    manifest, manifest_sha, _saved_at = _load_core_manifest(conn, job_id)
    root_graph_id = str(manifest["root_graph_id"])
    chapters_value = manifest.get("chapter_graph_ids")
    if not isinstance(chapters_value, list) or any(not isinstance(item, str) for item in chapters_value):
        raise CoreFactsError("core manifest chapter list is invalid")
    actual = _build_core_manifest(
        conn,
        job_id=job_id,
        root_graph_id=root_graph_id,
        chapter_graph_ids=tuple(chapters_value),
        save_kind=str(manifest.get("save_kind") or ""),
        post_options=manifest.get("post_options"),
        require_exact_children=False,
    )
    actual_json = _canonical_json(actual, max_bytes=MAX_CORE_MANIFEST_BYTES)
    if _sha256_text(actual_json) != manifest_sha or actual_json != _canonical_json(
        manifest, max_bytes=MAX_CORE_MANIFEST_BYTES
    ):
        raise CoreFactsError("persisted core graph facts no longer match the saved manifest")
    return manifest, manifest_sha


def verify_core_manifest(
    job_id: str,
    *,
    path: str | None = None,
    conn: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    """Recompute core facts at phase/resume boundaries, not per row-level effect."""
    if conn is not None:
        if not conn.in_transaction:
            raise PhaseRepositoryError("core verification with a supplied connection requires a transaction")
        manifest, manifest_sha = _read_and_verify_core(conn, str(job_id))
        return {"manifest": manifest, "manifest_sha256": manifest_sha}
    if not path:
        raise ValueError("an explicit captured database path is required")
    owned_conn = get_connection(path)
    try:
        owned_conn.execute("BEGIN")
        manifest, manifest_sha = _read_and_verify_core(owned_conn, str(job_id))
        owned_conn.commit()
        return {"manifest": manifest, "manifest_sha256": manifest_sha}
    except Exception:
        owned_conn.rollback()
        raise
    finally:
        owned_conn.close()


def build_post_plan(manifest: dict[str, Any]) -> list[dict[str, Any]]:
    """Return the deterministic post-save phase plan from verified core facts."""
    if (
        not isinstance(manifest, dict)
        or manifest.get("manifest_version") != CORE_MANIFEST_VERSION
        or not isinstance(manifest.get("root_graph_id"), str)
        or not isinstance(manifest.get("chapter_graph_ids"), list)
        or not isinstance(manifest.get("graphs"), list)
    ):
        raise CoreFactsError("cannot plan phases from an unsupported core manifest")
    root_graph_id = manifest["root_graph_id"]
    chapter_graph_ids = manifest["chapter_graph_ids"]
    if any(not isinstance(item, str) or not item for item in chapter_graph_ids):
        raise CoreFactsError("core manifest chapter identities are invalid")
    expected_ids = [root_graph_id, *chapter_graph_ids]
    if len(set(expected_ids)) != len(expected_ids):
        raise CoreFactsError("core manifest contains duplicate graph identities")
    graph_ids = [
        str(item.get("id"))
        for item in manifest["graphs"]
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    ]
    if graph_ids != expected_ids:
        raise CoreFactsError("core manifest graph identities are incomplete or inconsistent")
    options = manifest.get("post_options")
    if (
        not isinstance(options, dict)
        or set(options) != {"auto_link"}
        or type(options.get("auto_link")) is not bool
    ):
        raise CoreFactsError("core manifest post-generation options are missing or invalid")

    plan = [
        {"graph_id": graph_id, "phase_key": "alignment", "version": 1}
        for graph_id in expected_ids
    ]
    plan.append({"graph_id": root_graph_id, "phase_key": "memory", "version": 1})
    if options["auto_link"]:
        plan.append({"graph_id": root_graph_id, "phase_key": "auto_link", "version": 1})
    plan.append({"graph_id": root_graph_id, "phase_key": "quiz", "version": 1})
    return plan


def _cache_core_verification(job: dict[str, Any], manifest: dict[str, Any], manifest_sha: str) -> None:
    graph_ids = frozenset(
        str(item["id"])
        for item in manifest.get("graphs", [])
        if isinstance(item, dict) and isinstance(item.get("id"), str)
    )
    if not graph_ids or str(manifest.get("root_graph_id") or "") not in graph_ids:
        raise CoreFactsError("verified core manifest has no mapped root graph")
    job["_core_manifest_sha256"] = manifest_sha
    job["_core_manifest_graph_ids"] = graph_ids


def _ensure_phase_in_plan(
    manifest: dict[str, Any],
    *,
    graph_id: str,
    phase_key: str,
    version: int,
) -> None:
    if not any(
        item["graph_id"] == graph_id
        and item["phase_key"] == phase_key
        and item["version"] == version
        for item in build_post_plan(manifest)
    ):
        raise PhaseConflictError("phase is not enabled by the saved generation request")


def assert_job_owner(
    conn: sqlite3.Connection,
    job: dict[str, Any],
    graph_id: str | None = None,
    require_core: bool = False,
) -> str | None:
    """Assert active task ownership and graph scope using only the caller's connection.

    require_core checks the previously verified manifest receipt and graph
    membership in O(1). Full graph recomputation belongs at phase boundaries via
    verify_core_manifest.
    """
    job_id, attempt, owner_token, runtime_id, path = _job_identity(job)
    _assert_connection_scope(conn, path)
    now = time.time()
    row = conn.execute(
        """SELECT status, attempt, owner_token, runtime_id, lease_expires_at, deadline_at,
                  cancel_requested, commit_started, persisted_graph_id, save_completed
           FROM generation_jobs WHERE job_id = ?""",
        (job_id,),
    ).fetchone()
    if (
        row is None
        or str(row["status"]) != "running"
        or int(row["attempt"]) != attempt
        or str(row["owner_token"] or "") != owner_token
        or str(row["runtime_id"] or "") != runtime_id
        or row["lease_expires_at"] is None
        or float(row["lease_expires_at"]) <= now
        or bool(row["cancel_requested"])
        or not bool(row["commit_started"])
    ):
        raise JobOwnerError("job attempt, owner, runtime, lease, or commit state is no longer valid")
    if (
        require_core
        and row["deadline_at"] is not None
        and float(row["deadline_at"]) <= now
    ):
        raise JobOwnerError("job deadline has expired; post-save writes are fenced")
    mapping = conn.execute(
        "SELECT graph_id FROM generation_job_graphs WHERE job_id = ?",
        (job_id,),
    ).fetchone()
    root_graph_id = str(mapping["graph_id"]) if mapping else ""
    persisted_graph_id = str(row["persisted_graph_id"] or "")
    if (root_graph_id and persisted_graph_id != root_graph_id) or (
        persisted_graph_id and not root_graph_id
    ):
        raise JobOwnerError("persisted root identity differs from immutable job mapping")
    if graph_id is not None:
        graph_id = str(graph_id)
        if not root_graph_id:
            raise JobOwnerError("job has no immutable root graph mapping")
        if graph_id != root_graph_id:
            child = conn.execute(
                "SELECT parent_graph_id FROM knowledge_graphs WHERE id = ?",
                (graph_id,),
            ).fetchone()
            if child is None or str(child["parent_graph_id"] or "") != root_graph_id:
                raise JobOwnerError("graph is not the mapped root or its direct child")
    if require_core:
        if not root_graph_id or persisted_graph_id != root_graph_id or not bool(row["save_completed"]):
            raise CoreFactsError("job has no mapped root for core verification")
        fact_row = conn.execute(
            "SELECT manifest_sha256 FROM generation_job_core_facts WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        manifest_sha = str(fact_row["manifest_sha256"] or "") if fact_row else ""
        expected_sha = str(job.get("_core_manifest_sha256") or "")
        if (
            not _SHA256_RE.fullmatch(manifest_sha)
            or not expected_sha
            or expected_sha != manifest_sha
        ):
            raise CoreFactsError("current owner has not verified this core manifest")
        graph_ids = job.get("_core_manifest_graph_ids")
        if not isinstance(graph_ids, frozenset):
            raise CoreFactsError("current owner has not cached verified core graph identities")
        if (
            root_graph_id not in graph_ids
            or (graph_id is not None and graph_id not in graph_ids)
        ):
            raise CoreFactsError("graph is not included in the complete core manifest")
    return root_graph_id or None


def _phase_identity(
    job: dict[str, Any],
    graph_id: str,
    phase_key: str,
    input_sha256: str,
    version: int,
) -> tuple[str, int, str, str, str, str, int]:
    job_id, attempt, owner_token, runtime_id, path = _job_identity(job)
    phase_key = str(phase_key)
    if phase_key not in ALLOWED_PHASES:
        raise ValueError("phase_key must be one of alignment, memory, auto_link, or quiz")
    if type(version) is not int or version < 1:
        raise ValueError("phase version must be a positive integer")
    input_sha256 = str(input_sha256).lower()
    if not _SHA256_RE.fullmatch(input_sha256):
        raise ValueError("phase input_sha256 must be a lowercase SHA-256 digest")
    if not isinstance(graph_id, str) or not graph_id.strip():
        raise ValueError("phase graph_id is required")
    return job_id, attempt, owner_token, runtime_id, path, phase_key, version


def _phase_row(
    conn: sqlite3.Connection,
    *,
    job_id: str,
    graph_id: str,
    phase_key: str,
    version: int,
    input_sha256: str,
) -> sqlite3.Row | None:
    return conn.execute(
        """SELECT * FROM generation_job_phases
           WHERE job_id = ? AND graph_id = ? AND phase_key = ?
             AND version = ? AND input_sha256 = ?""",
        (job_id, graph_id, phase_key, version, input_sha256),
    ).fetchone()


def _phase_public(row: sqlite3.Row, *, include_result: bool = True) -> dict[str, Any]:
    result = None
    if include_result:
        try:
            result = json.loads(row["result_json"]) if row["result_json"] else None
            result = _safe_json_value(result)
            # Re-serialize to enforce the same bounded JSON contract on persisted
            # rows that complete_phase applies to new results.
            result = json.loads(_canonical_json(result, max_bytes=MAX_PHASE_RESULT_BYTES))
        except (TypeError, ValueError) as exc:
            raise PhaseRepositoryError("stored phase result is not safe public JSON") from exc
    error_value = row["error"]
    error_text = _safe_error(str(error_value)) if error_value else None
    status = str(row["status"])
    if status not in {"running", "done", "failed", "needs_review"}:
        raise PhaseRepositoryError("stored phase status is invalid")
    started_at = float(row["started_at"])
    completed_at = float(row["completed_at"]) if row["completed_at"] is not None else None
    duration_end = completed_at if completed_at is not None else time.time()
    return {
        "job_id": str(row["job_id"]),
        "graph_id": str(row["graph_id"]),
        "phase_key": str(row["phase_key"]),
        "version": int(row["version"]),
        "input_sha256": str(row["input_sha256"]),
        "status": status,
        "result": result,
        "error": error_text,
        "attempt": int(row["attempt"]),
        "started_at": started_at,
        "completed_at": completed_at,
        "duration_seconds": max(0.0, duration_end - started_at),
        "updated_at": float(row["updated_at"]),
    }


def _record_conflict(
    conn: sqlite3.Connection,
    *,
    job_id: str,
    graph_id: str,
    phase_key: str,
    version: int,
    input_sha256: str,
    attempt: int,
    owner_token: str,
    runtime_id: str,
    now: float,
) -> None:
    existing = _phase_row(
        conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
        version=version, input_sha256=input_sha256,
    )
    if existing is None:
        conn.execute(
            """INSERT INTO generation_job_phases
               (job_id, graph_id, phase_key, version, input_sha256, status,
                result_json, error, attempt, owner_token, runtime_id,
                started_at, completed_at, updated_at)
               VALUES (?, ?, ?, ?, ?, 'needs_review', NULL, ?, ?, ?, ?, ?, ?, ?)""",
            (
                job_id, graph_id, phase_key, version, input_sha256,
                "phase version or input digest conflicts with an existing record",
                attempt, owner_token, runtime_id, now, now, now,
            ),
        )
    else:
        conn.execute(
            """UPDATE generation_job_phases SET status = 'needs_review', error = ?,
                   completed_at = ?, updated_at = ?
               WHERE job_id = ? AND graph_id = ? AND phase_key = ?
                 AND version = ? AND input_sha256 = ?""",
            (
                "phase version or input digest conflicts with an existing record",
                now, now, job_id, graph_id, phase_key, version, input_sha256,
            ),
        )


def _mark_phase_checkpoint_needs_review(
    conn: sqlite3.Connection,
    row: sqlite3.Row,
    *,
    now: float,
    reason: str = "phase checkpoint is invalid and was retained for manual review",
) -> dict[str, Any]:
    conn.execute(
        """UPDATE generation_job_phases
           SET status = 'needs_review', error = ?, completed_at = ?, updated_at = ?
           WHERE job_id = ? AND graph_id = ? AND phase_key = ?
             AND version = ? AND input_sha256 = ?""",
        (
            reason,
            now, now, row["job_id"], row["graph_id"], row["phase_key"],
            row["version"], row["input_sha256"],
        ),
    )
    reviewed = _phase_row(
        conn,
        job_id=str(row["job_id"]), graph_id=str(row["graph_id"]),
        phase_key=str(row["phase_key"]), version=int(row["version"]),
        input_sha256=str(row["input_sha256"]),
    )
    if reviewed is None:
        raise PhaseRepositoryError("phase checkpoint row disappeared during review marking")
    return _phase_public(reviewed, include_result=False)


def begin_phase(
    job: dict[str, Any],
    graph_id: str,
    phase_key: str,
    input_sha: str,
    version: int = 1,
) -> dict[str, Any]:
    """Claim or read one explicit post-save phase; never starts before core verify."""
    job_id, attempt, owner_token, runtime_id, path = _job_identity(job)
    identity = _phase_identity(job, graph_id, phase_key, input_sha, version)
    _job_id, _attempt, _owner, _runtime, _path, phase_key, version = identity
    input_sha = str(input_sha).lower()
    conn = get_connection(path)
    try:
        conn.execute("BEGIN IMMEDIATE")
        verified = verify_core_manifest(job_id, conn=conn)
        _cache_core_verification(job, verified["manifest"], verified["manifest_sha256"])
        _ensure_phase_in_plan(
            verified["manifest"], graph_id=graph_id, phase_key=phase_key, version=version,
        )
        assert_job_owner(conn, job, graph_id=graph_id, require_core=True)
        conflicts = conn.execute(
            """SELECT version, input_sha256 FROM generation_job_phases
               WHERE job_id = ? AND graph_id = ? AND phase_key = ?""",
            (job_id, graph_id, phase_key),
        ).fetchall()
        if any(
            int(row["version"]) != version or str(row["input_sha256"]) != input_sha
            for row in conflicts
        ):
            now = time.time()
            _record_conflict(
                conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
                version=version, input_sha256=input_sha, attempt=attempt,
                owner_token=owner_token, runtime_id=runtime_id, now=now,
            )
            conn.commit()
            raise PhaseConflictError("phase input or version changed; manual review is required")
        existing = _phase_row(
            conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
            version=version, input_sha256=input_sha,
        )
        if existing is not None and str(existing["status"]) == "done":
            result = _phase_public(existing)
            conn.commit()
            return result
        now = time.time()
        if existing is not None:
            status = str(existing["status"])
            if status != "needs_review" and existing["result_json"] is not None:
                try:
                    _decode_phase_checkpoint(str(existing["result_json"]))
                except PhaseRepositoryError:
                    reviewed = _mark_phase_checkpoint_needs_review(
                        conn, existing, now=now,
                    )
                    conn.commit()
                    return reviewed
            old_attempt = int(existing["attempt"])
            old_owner = str(existing["owner_token"] or "")
            old_runtime = str(existing["runtime_id"] or "")
            if status == "needs_review":
                raise PhaseConflictError("phase is marked for manual review")
            if status == "running":
                if old_attempt < attempt:
                    pass  # A newer fenced attempt explicitly reclaims this receipt.
                elif (
                    old_attempt == attempt
                    and old_owner == owner_token
                    and old_runtime == runtime_id
                ):
                    result = _phase_public(existing)
                    conn.commit()
                    return result
                else:
                    raise PhaseConflictError("phase is owned by another active attempt")
            if old_attempt > attempt:
                raise PhaseConflictError("phase receipt belongs to a newer attempt")
            conn.execute(
                """UPDATE generation_job_phases
                   SET status = 'running', error = NULL,
                       attempt = ?, owner_token = ?, runtime_id = ?,
                       started_at = ?, completed_at = NULL, updated_at = ?
                   WHERE job_id = ? AND graph_id = ? AND phase_key = ?
                     AND version = ? AND input_sha256 = ?""",
                (
                    attempt, owner_token, runtime_id, now, now,
                    job_id, graph_id, phase_key, version, input_sha,
                ),
            )
        else:
            conn.execute(
                """INSERT INTO generation_job_phases
                   (job_id, graph_id, phase_key, version, input_sha256, status,
                    result_json, error, attempt, owner_token, runtime_id,
                    started_at, completed_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, 'running', NULL, NULL, ?, ?, ?, ?, NULL, ?)""",
                (
                    job_id, graph_id, phase_key, version, input_sha,
                    attempt, owner_token, runtime_id, now, now,
                ),
            )
        row = _phase_row(
            conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
            version=version, input_sha256=input_sha,
        )
        conn.commit()
        return _phase_public(row)
    except Exception:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()


def checkpoint_phase(
    job: dict[str, Any],
    graph_id: str,
    phase_key: str,
    input_sha: str,
    version: int,
    work: Any,
    conn: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    """Persist one immutable, safe work snapshot for a claimed running phase."""
    job_id, attempt, owner_token, runtime_id, path = _job_identity(job)
    _phase_identity(job, graph_id, phase_key, input_sha, version)
    input_sha = str(input_sha).lower()
    checkpoint_json, work_json, work_sha256 = _encode_phase_checkpoint(work)
    managed = conn is None
    active_conn = get_connection(path) if managed else conn
    assert active_conn is not None
    try:
        if managed:
            active_conn.execute("BEGIN IMMEDIATE")
        elif not active_conn.in_transaction:
            raise PhaseRepositoryError("a supplied phase connection must already be in a transaction")
        verified = verify_core_manifest(job_id, conn=active_conn)
        _cache_core_verification(job, verified["manifest"], verified["manifest_sha256"])
        _ensure_phase_in_plan(
            verified["manifest"], graph_id=graph_id, phase_key=phase_key, version=version,
        )
        assert_job_owner(active_conn, job, graph_id=graph_id, require_core=True)
        row = _phase_row(
            active_conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
            version=version, input_sha256=input_sha,
        )
        if row is None:
            raise PhaseConflictError("phase was not claimed by begin_phase")
        status = str(row["status"])
        if status == "needs_review":
            result = _phase_public(row, include_result=False)
            if managed:
                active_conn.commit()
            return result
        if status == "done":
            raise PhaseConflictError("a completed phase cannot be checkpointed")
        if (
            status != "running"
            or int(row["attempt"]) != attempt
            or str(row["owner_token"] or "") != owner_token
            or str(row["runtime_id"] or "") != runtime_id
        ):
            raise JobOwnerError("phase checkpoint is not held by the current running owner")

        now = time.time()
        existing_json = row["result_json"]
        if existing_json is not None:
            try:
                _existing_envelope, existing_work_json, existing_sha256 = _decode_phase_checkpoint(
                    str(existing_json)
                )
            except PhaseRepositoryError:
                result = _mark_phase_checkpoint_needs_review(
                    active_conn, row, now=now,
                )
            else:
                if existing_work_json == work_json and existing_sha256 == work_sha256:
                    result = _phase_public(row)
                    if managed:
                        active_conn.commit()
                    return result
                result = _mark_phase_checkpoint_needs_review(
                    active_conn,
                    row,
                    now=now,
                    reason=(
                        "phase checkpoint conflicts with existing work; first snapshot "
                        "was retained for manual review"
                    ),
                )
        else:
            changed = active_conn.execute(
                """UPDATE generation_job_phases SET result_json = ?, updated_at = ?
                   WHERE job_id = ? AND graph_id = ? AND phase_key = ?
                     AND version = ? AND input_sha256 = ? AND status = 'running'
                     AND attempt = ? AND owner_token = ? AND runtime_id = ?
                     AND result_json IS NULL""",
                (
                    checkpoint_json, now, job_id, graph_id, phase_key,
                    version, input_sha, attempt, owner_token, runtime_id,
                ),
            ).rowcount
            if changed != 1:
                raise JobOwnerError("phase owner or checkpoint state changed before persistence")
            saved = _phase_row(
                active_conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
                version=version, input_sha256=input_sha,
            )
            if saved is None:
                raise PhaseRepositoryError("phase checkpoint row disappeared after persistence")
            result = _phase_public(saved)
        if managed:
            active_conn.commit()
        return result
    except Exception:
        if managed and active_conn.in_transaction:
            active_conn.rollback()
        raise
    finally:
        if managed:
            active_conn.close()


def _phase_write(
    *,
    job: dict[str, Any],
    graph_id: str,
    phase_key: str,
    input_sha: str,
    version: int,
    result: Any = None,
    error: str | None = None,
    conn: sqlite3.Connection | None,
    status: str,
) -> dict[str, Any]:
    job_id, attempt, owner_token, runtime_id, path = _job_identity(job)
    _phase_identity(job, graph_id, phase_key, input_sha, version)
    input_sha = str(input_sha).lower()
    managed = conn is None
    active_conn = get_connection(path) if managed else conn
    assert active_conn is not None
    try:
        if managed:
            active_conn.execute("BEGIN IMMEDIATE")
        elif not active_conn.in_transaction:
            raise PhaseRepositoryError("a supplied phase connection must already be in a transaction")
        verified = verify_core_manifest(job_id, conn=active_conn)
        _cache_core_verification(job, verified["manifest"], verified["manifest_sha256"])
        _ensure_phase_in_plan(
            verified["manifest"], graph_id=graph_id, phase_key=phase_key, version=version,
        )
        assert_job_owner(active_conn, job, graph_id=graph_id, require_core=True)
        row = _phase_row(
            active_conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
            version=version, input_sha256=input_sha,
        )
        if row is None:
            raise PhaseConflictError("phase was not claimed by begin_phase")
        if str(row["status"]) == "done":
            if status == "done":
                public = _phase_public(row)
                if managed:
                    active_conn.commit()
                return public
            raise PhaseConflictError("a completed phase cannot be changed to failed")
        if (
            str(row["status"]) != "running"
            or int(row["attempt"]) != attempt
            or str(row["owner_token"] or "") != owner_token
            or str(row["runtime_id"] or "") != runtime_id
        ):
            raise JobOwnerError("phase receipt is not held by the current owner")
        now = time.time()
        if status == "done":
            result_json = _canonical_json(result, max_bytes=MAX_PHASE_RESULT_BYTES)
            error_text = None
        else:
            if row["result_json"] is not None:
                try:
                    _decode_phase_checkpoint(str(row["result_json"]))
                except PhaseRepositoryError as exc:
                    raise PhaseConflictError(
                        "phase checkpoint is invalid; the retained artifact needs manual review"
                    ) from exc
            result_json = row["result_json"]
            error_text = _safe_error(error)
        changed = active_conn.execute(
            """UPDATE generation_job_phases
               SET status = ?, result_json = ?, error = ?, completed_at = ?, updated_at = ?
               WHERE job_id = ? AND graph_id = ? AND phase_key = ?
                 AND version = ? AND input_sha256 = ? AND status = 'running'
                 AND attempt = ? AND owner_token = ? AND runtime_id = ?""",
            (
                status, result_json, error_text, now, now,
                job_id, graph_id, phase_key, version, input_sha,
                attempt, owner_token, runtime_id,
            ),
        ).rowcount
        if changed != 1:
            raise JobOwnerError("phase owner changed before receipt completion")
        final_row = _phase_row(
            active_conn, job_id=job_id, graph_id=graph_id, phase_key=phase_key,
            version=version, input_sha256=input_sha,
        )
        public = _phase_public(final_row)
        if managed:
            active_conn.commit()
        return public
    except Exception:
        if managed and active_conn.in_transaction:
            active_conn.rollback()
        raise
    finally:
        if managed:
            active_conn.close()


def _safe_error(error: str | None) -> str:
    if error is None:
        return "phase failed"
    if not isinstance(error, str):
        raise TypeError("phase error must be a string")
    text = " ".join(error.replace("\x00", " ").split())
    text = _SECRET_TEXT_RE.sub(r"\1=<redacted>", text)
    if len(text) > MAX_PHASE_ERROR_CHARS:
        text = text[:MAX_PHASE_ERROR_CHARS]
    return text or "phase failed"


def complete_phase(
    job: dict[str, Any],
    graph_id: str,
    phase_key: str,
    input_sha: str,
    version: int,
    result: Any,
    conn: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    """Record a phase result; a supplied connection owns the atomic side-effect transaction."""
    return _phase_write(
        job=job, graph_id=graph_id, phase_key=phase_key, input_sha=input_sha,
        version=version, result=result, conn=conn, status="done",
    )


def fail_phase(
    job: dict[str, Any],
    graph_id: str,
    phase_key: str,
    input_sha: str,
    version: int,
    error: str,
    conn: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    """Record a known rolled-back phase failure without exposing credentials."""
    return _phase_write(
        job=job, graph_id=graph_id, phase_key=phase_key, input_sha=input_sha,
        version=version, error=error, conn=conn, status="failed",
    )


def list_phases(job_id: str, path: str) -> list[dict[str, Any]]:
    """Return only safe public receipt fields; never expose phase ownership tokens."""
    if not str(path or "").strip():
        raise ValueError("an explicit captured database path is required")
    conn = get_connection(path)
    try:
        rows = conn.execute(
            """SELECT job_id, graph_id, phase_key, version, input_sha256, status,
                      result_json, error, attempt, started_at, completed_at, updated_at
               FROM generation_job_phases WHERE job_id = ?
               ORDER BY graph_id, phase_key, version, input_sha256""",
            (str(job_id),),
        ).fetchall()
        return [_phase_public(row) for row in rows]
    finally:
        conn.close()
