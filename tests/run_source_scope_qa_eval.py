"""Run the frozen source-scope QA evaluation or local semantic diagnostics.

This runner uses a fresh SQLite database and source_objects directory under a
task-named temporary base. Plain --run preserves the lexical-only evaluation.
Supplying the complete semantic model manifest triple with --run enables the
explicit local semantic model for real product indexing/retrieval, then uses
the official DeepSeek HTTPX path; product retrieval and answer generation are
observed, not replaced. --semantic-retrieval-only remains an offline-only
diagnostic and never generates an answer.
"""

from __future__ import annotations

import argparse
import errno
import hashlib
import ipaddress
import json
import logging
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import traceback
from collections.abc import Mapping
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urlsplit
from uuid import uuid4


ROOT = Path(__file__).resolve().parents[1]
QA_PATH = ROOT / "tests" / "fixtures" / "source_scope_qa_gold_v1.json"
SOURCE_PATH = ROOT / "tests" / "fixtures" / "knowledge_extraction_gold_v3.json"
SCALE_QUERY_PATH = ROOT / "tests" / "fixtures" / "scale_optimization" / "queries.json"
EVIDENCE_PATH = ROOT / "docs" / "evidence" / "source-scope-qa-deepseek-2026-10-02.json"
SEMANTIC_EVIDENCE_PATH = ROOT / "docs" / "evidence" / "source-scope-semantic-retrieval-2026-10-02.json"
TASK_TEMP_NAME = "codex-source-scope-qa-2026-10-02"
OFFICIAL_DEEPSEEK_BASE_URL = "https://api.deepseek.com"
SEMANTIC_MODEL_REVISION = "e8f8c211226b894fcb81acc59f3b34ba3efd5f42"
SEMANTIC_MODEL_REPO_ID = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
SEMANTIC_MODEL_DIMENSION = 384
SEMANTIC_MODEL_MAX_SEQ_LENGTH = 128
EXPECTED_HASHES = {
    "qa_fixture_sha256": "8352edf377c5fcbbf843c0ec882cd19db97b9c7983ed468d395fb872457b424d",
    "source_dataset_sha256": "1f4f49488bc35856c1273d140ac043a6ffe068ffe65c07917c04c284c64bef7b",
    "scale_queries_sha256": "b347a93c6fc0263515c30d402a1c92a7faf40873f5bbee8da222dab172751e42",
}
JSON_WRITE_ATTEMPTS = 3
JSON_WRITE_BACKOFF_SECONDS = (0.05, 0.1)


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _guarded_deepseek_send(
    original_send: Callable[..., Any],
    transport_attempts: list[dict[str, Any]],
    client: Any,
    request: Any,
    *args: Any,
    **kwargs: Any,
) -> Any:
    url = request.url
    if url.scheme != "https" or url.host.lower() != "api.deepseek.com":
        transport_attempts.append({
            "timestamp_utc": utc_now(),
            "allowed": False,
            "reason": "request_host_or_scheme_not_allowed",
        })
        raise RuntimeError("outbound HTTP request blocked by DeepSeek-only guard")
    if url.port not in (None, 443):
        transport_attempts.append({
            "timestamp_utc": utc_now(),
            "allowed": False,
            "reason": "request_port_not_allowed",
        })
        raise RuntimeError("outbound HTTP request blocked by DeepSeek-only guard")
    item = {
        "timestamp_utc": utc_now(),
        "allowed": True,
        "method": request.method,
        "host": "api.deepseek.com",
        "path": url.path,
        "status_code": None,
        "redirects_followed": False,
    }
    transport_attempts.append(item)
    # HTTPX otherwise follows redirects inside Client.send, bypassing this
    # outer host guard for the redirected request.
    kwargs["follow_redirects"] = False
    response = original_send(client, request, *args, **kwargs)
    item["status_code"] = int(response.status_code)
    if response.is_redirect:
        item["allowed"] = False
        item["reason"] = "redirect_response_rejected"
        response.close()
        raise RuntimeError("redirect response blocked by DeepSeek-only guard")
    return response


def _is_recoverable_json_write_error(exc: OSError) -> bool:
    return exc.errno == errno.EINVAL or getattr(exc, "winerror", None) in {32, 33}


def _cleanup_owned_json_temp(path: Path, temp_path: Path) -> None:
    expected_prefix = f".{path.name}.codex-"
    if temp_path.parent != path.parent or not temp_path.name.startswith(expected_prefix):
        raise RuntimeError("refusing to clean an evidence temp file outside this write attempt")
    try:
        temp_path.unlink()
    except FileNotFoundError:
        pass


def json_write(path: Path, value: dict[str, Any]) -> None:
    """Atomically update this run's existing checkpoint, preserving the last valid JSON."""
    if path.is_symlink() or not path.is_file():
        raise ValueError("evidence checkpoint must be an existing regular file, not a symlink")
    for attempt in range(1, JSON_WRITE_ATTEMPTS + 1):
        temp_path: Path | None = None
        temp_fd: int | None = None
        stage = "serialize"
        try:
            payload = (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
            stage = "exclusive_temp_create"
            temp_fd, temp_name = tempfile.mkstemp(
                prefix=f".{path.name}.codex-",
                suffix=".tmp",
                dir=path.parent,
            )
            temp_path = Path(temp_name)
            if temp_path.parent != path.parent:
                raise RuntimeError("evidence temp file was not created beside its target")
            stage = "temp_write_flush_fsync"
            with os.fdopen(temp_fd, "wb") as stream:
                temp_fd = None
                written = stream.write(payload)
                if written != len(payload):
                    raise OSError(errno.EIO, "short write while saving evidence checkpoint")
                stream.flush()
                os.fsync(stream.fileno())
            stage = "atomic_replace"
            os.replace(temp_path, path)
            temp_path = None
            return
        except OSError as exc:
            recoverable = _is_recoverable_json_write_error(exc)
            retrying = recoverable and attempt < JSON_WRITE_ATTEMPTS
            temp_fd_close_error: OSError | None = None
            if temp_fd is not None:
                fd_to_close = temp_fd
                temp_fd = None
                try:
                    os.close(fd_to_close)
                except OSError as close_exc:
                    temp_fd_close_error = close_exc
            event: dict[str, Any] = {
                "attempt": attempt,
                "stage": stage,
                "error_type": type(exc).__name__,
                "errno": exc.errno,
                "winerror": getattr(exc, "winerror", None),
                "message": str(exc)[:500],
                "recoverable": recoverable,
                "retrying": retrying,
                "recorded_at_utc": utc_now(),
            }
            if temp_fd_close_error is not None:
                event["temp_fd_close_error"] = {
                    "error_type": type(temp_fd_close_error).__name__,
                    "errno": temp_fd_close_error.errno,
                    "message": str(temp_fd_close_error)[:300],
                }
                retrying = False
                event["retrying"] = False
            value.setdefault("evidence_write_io_events", []).append(event)
            if temp_path is not None:
                try:
                    _cleanup_owned_json_temp(path, temp_path)
                except Exception as cleanup_exc:
                    event["temp_cleanup_error"] = {
                        "error_type": type(cleanup_exc).__name__,
                        "message": str(cleanup_exc)[:300],
                    }
                    retrying = False
                    event["retrying"] = False
            print(f"[evidence-json-write] {json.dumps(event, ensure_ascii=False)}", file=sys.stderr, flush=True)
            if retrying:
                time.sleep(JSON_WRITE_BACKOFF_SECONDS[attempt - 1])
                continue
            raise
        finally:
            if temp_fd is not None:
                fd_to_close = temp_fd
                temp_fd = None
                try:
                    os.close(fd_to_close)
                except OSError as close_exc:
                    print(
                        f"[evidence-json-write-fd-close-failed] {type(close_exc).__name__}: {close_exc}",
                        file=sys.stderr,
                        flush=True,
                    )


def json_create_exclusive(path: Path, value: dict[str, Any]) -> None:
    """Create a new evidence file, never replacing an existing run."""
    try:
        with path.open("x", encoding="utf-8", newline="\n") as stream:
            stream.write(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
    except FileExistsError as exc:
        raise ValueError(f"refusing to overwrite existing evidence: {path}") from exc


def validate_output_path(value: str, *, require_new: bool) -> Path:
    """Constrain evidence output to a direct JSON child of docs/evidence."""
    evidence_root = (ROOT / "docs" / "evidence").resolve()
    requested = Path(value)
    candidate = requested if requested.is_absolute() else ROOT / requested
    if candidate.is_symlink():
        raise ValueError("evidence output may not be a symbolic link")
    resolved = candidate.resolve(strict=False)
    if resolved.parent != evidence_root or resolved.suffix.lower() != ".json":
        raise ValueError("evidence output must be a .json file directly under docs/evidence")
    if require_new and (candidate.exists() or candidate.is_symlink()):
        raise ValueError(f"refusing to overwrite existing evidence: {resolved}")
    return resolved


def named_temp_base() -> Path:
    system_temp = Path(tempfile.gettempdir()).resolve()
    base = system_temp / TASK_TEMP_NAME
    if base.parent != system_temp or base.name != TASK_TEMP_NAME:
        raise RuntimeError("task temp base validation failed")
    return base


def configure_isolated_environment(database_path: Path) -> None:
    """Set all data, search, semantic, and non-DeepSeek routes before app imports."""
    os.environ.pop("PYTHON_DOTENV_DISABLED", None)
    os.environ["DATABASE_PATH"] = str(database_path.resolve())
    os.environ["EMBEDDING_PROVIDER"] = "ngram"
    os.environ["EMBEDDING_MODEL"] = "disabled-for-source-scope-qa"
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "false"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "false"
    os.environ["TAVILY_API_KEY"] = ""
    os.environ["MOONSHOT_API_KEY"] = ""
    os.environ["MODEL_VAULT_KEY"] = ""
    os.environ["OPEN_METEO_API_KEY"] = ""
    os.environ["OPEN_METEO_MODE"] = "disabled"
    for name in (
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY",
        "AZURE_OPENAI_API_KEY",
        "LANGCHAIN_API_KEY",
        "LANGSMITH_API_KEY",
    ):
        os.environ[name] = ""
    os.environ["LANGCHAIN_TRACING_V2"] = "false"
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))


def configure_semantic_isolated_environment(
    database_path: Path,
    model_dir: Path,
    cache_root: Path,
) -> None:
    """Select only the explicit local model and disable all provider/network routes."""
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"
    os.environ["DATABASE_PATH"] = str(database_path.resolve())
    os.environ["EMBEDDING_PROVIDER"] = "sentence_transformers_local"
    os.environ["EMBEDDING_MODEL"] = str(model_dir.resolve())
    os.environ["EMBEDDING_DIM"] = str(SEMANTIC_MODEL_DIMENSION)
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "false"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "false"
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    os.environ["HF_HUB_ENABLE_HF_TRANSFER"] = "0"
    os.environ["USE_TF"] = "0"
    os.environ["USE_FLAX"] = "0"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    os.environ["OMP_NUM_THREADS"] = "1"
    os.environ["MKL_NUM_THREADS"] = "1"
    os.environ["HF_HOME"] = str((cache_root / "hf-home").resolve())
    os.environ["HUGGINGFACE_HUB_CACHE"] = str((cache_root / "hf-hub").resolve())
    os.environ["TRANSFORMERS_CACHE"] = str((cache_root / "transformers").resolve())
    os.environ["SENTENCE_TRANSFORMERS_HOME"] = str((cache_root / "sentence-transformers").resolve())
    os.environ["TORCH_HOME"] = str((cache_root / "torch").resolve())
    os.environ["XDG_CACHE_HOME"] = str((cache_root / "xdg").resolve())
    for name in (
        "DEEPSEEK_API_KEY",
        "MOONSHOT_API_KEY",
        "MODEL_VAULT_KEY",
        "TAVILY_API_KEY",
        "OPEN_METEO_API_KEY",
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY",
        "AZURE_OPENAI_API_KEY",
        "OPENAI_COMPATIBLE_API_KEY",
        "LANGCHAIN_API_KEY",
        "LANGSMITH_API_KEY",
        "HF_TOKEN",
        "HUGGING_FACE_HUB_TOKEN",
    ):
        os.environ[name] = ""
    os.environ["OPEN_METEO_MODE"] = "disabled"
    os.environ["LANGCHAIN_TRACING_V2"] = "false"
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))


def configure_semantic_answer_environment(
    database_path: Path,
    model_dir: Path,
    cache_root: Path,
) -> None:
    """Use the local semantic model while preserving only normal DeepSeek dotenv configuration."""
    configure_isolated_environment(database_path)
    os.environ["EMBEDDING_PROVIDER"] = "sentence_transformers_local"
    os.environ["EMBEDDING_MODEL"] = str(model_dir.resolve())
    os.environ["EMBEDDING_DIM"] = str(SEMANTIC_MODEL_DIMENSION)
    os.environ["SEMANTIC_ALIGN_ENABLED"] = "false"
    os.environ["CONCEPT_LLM_DISAMBIGUATION"] = "false"
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"
    os.environ["HF_HUB_ENABLE_HF_TRANSFER"] = "0"
    os.environ["USE_TF"] = "0"
    os.environ["USE_FLAX"] = "0"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    os.environ["OMP_NUM_THREADS"] = "1"
    os.environ["MKL_NUM_THREADS"] = "1"
    os.environ["HF_HOME"] = str((cache_root / "hf-home").resolve())
    os.environ["HUGGINGFACE_HUB_CACHE"] = str((cache_root / "hf-hub").resolve())
    os.environ["TRANSFORMERS_CACHE"] = str((cache_root / "transformers").resolve())
    os.environ["SENTENCE_TRANSFORMERS_HOME"] = str((cache_root / "sentence-transformers").resolve())
    os.environ["TORCH_HOME"] = str((cache_root / "torch").resolve())
    os.environ["XDG_CACHE_HOME"] = str((cache_root / "xdg").resolve())
    for name in (
        "MOONSHOT_API_KEY",
        "MODEL_VAULT_KEY",
        "TAVILY_API_KEY",
        "OPEN_METEO_API_KEY",
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
        "GOOGLE_API_KEY",
        "AZURE_OPENAI_API_KEY",
        "OPENAI_COMPATIBLE_API_KEY",
        "LANGCHAIN_API_KEY",
        "LANGSMITH_API_KEY",
        "HF_TOKEN",
        "HUGGING_FACE_HUB_TOKEN",
    ):
        os.environ[name] = ""
    os.environ["OPEN_METEO_MODE"] = "disabled"
    os.environ["LANGCHAIN_TRACING_V2"] = "false"
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))


def validate_semantic_manifest(
    manifest_path: Path,
    model_dir: Path,
    expected_manifest_sha256: str,
) -> tuple[dict[str, Any], list[dict[str, Any]], str]:
    """Verify the exact, offline model artifact declared by the root-reviewed manifest."""
    if not re.fullmatch(r"[0-9a-fA-F]{64}", expected_manifest_sha256 or ""):
        raise ValueError("--semantic-manifest-sha256 must be a 64-character SHA-256")
    if manifest_path.is_symlink() or not manifest_path.is_file():
        raise ValueError("semantic manifest must be an existing regular file")
    manifest_sha256 = sha256_file(manifest_path)
    if manifest_sha256.lower() != expected_manifest_sha256.lower():
        raise ValueError("semantic manifest SHA-256 does not match --semantic-manifest-sha256")
    if model_dir.is_symlink() or not model_dir.is_dir():
        raise ValueError("semantic model directory must be an existing non-symlink directory")
    root = model_dir.resolve(strict=True)
    if "app.config" in sys.modules or "app.memory.embeddings" in sys.modules:
        raise RuntimeError("semantic retrieval must start in a fresh Python process before app imports")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise ValueError("semantic manifest root must be a JSON object")
    model = manifest.get("model")
    if manifest.get("status") != "ready" or not isinstance(model, dict):
        raise ValueError("semantic manifest is not marked ready or has no model record")
    repo_id = model.get("repo_id")
    revision = model.get("revision")
    if repo_id != SEMANTIC_MODEL_REPO_ID:
        raise ValueError("semantic manifest repo_id differs from the authorized multilingual MiniLM model")
    if revision != SEMANTIC_MODEL_REVISION:
        raise ValueError("semantic manifest revision differs from the authorized pinned revision")
    if model.get("expected_dimension") != SEMANTIC_MODEL_DIMENSION:
        raise ValueError("semantic manifest embedding dimension differs from the authorized model contract")
    if model.get("max_seq_length") != SEMANTIC_MODEL_MAX_SEQ_LENGTH:
        raise ValueError("semantic manifest max_seq_length differs from the authorized model contract")
    if model.get("query_prefix") != "" or model.get("document_prefix") != "":
        raise ValueError("semantic model manifest must declare empty query and document prefixes")
    if model.get("trust_remote_code") is not False:
        raise ValueError("semantic model manifest must disable trust_remote_code")

    declared = model.get("files")
    if not isinstance(declared, list) or not declared:
        raise ValueError("semantic model manifest must list its runtime files")
    verified_files: list[dict[str, Any]] = []
    seen_paths: set[str] = set()
    for item in declared:
        if not isinstance(item, dict):
            raise ValueError("semantic model manifest contains an invalid file record")
        relative = item.get("relative_path")
        digest = item.get("sha256")
        size = item.get("size_bytes")
        if (
            not isinstance(relative, str)
            or not relative
            or "\\" in relative
            or not re.fullmatch(r"[0-9a-fA-F]{64}", digest or "")
            or not isinstance(size, int)
            or isinstance(size, bool)
            or size <= 0
        ):
            raise ValueError("semantic model manifest contains an invalid relative path, size, or SHA-256")
        parts = relative.split("/")
        if any(part in {"", ".", ".."} for part in parts) or relative.startswith("/"):
            raise ValueError("semantic model manifest paths must stay relative to the model directory")
        if relative in seen_paths:
            raise ValueError("semantic model manifest contains duplicate file paths")
        seen_paths.add(relative)
        candidate = root.joinpath(*parts)
        cursor = root
        for part in parts:
            cursor = cursor / part
            if cursor.is_symlink():
                raise ValueError("semantic model artifacts may not contain symlinks")
        resolved = candidate.resolve(strict=True)
        if root not in resolved.parents or not resolved.is_file():
            raise ValueError("semantic model artifact escaped its declared local directory")
        actual_size = resolved.stat().st_size
        actual_sha256 = sha256_file(resolved)
        if actual_size != size or actual_sha256.lower() != digest.lower():
            raise ValueError(f"semantic model artifact verification failed: {relative}")
        verified_files.append({
            "relative_path": relative,
            "size_bytes": actual_size,
            "sha256": actual_sha256,
        })

    actual_paths: set[str] = set()
    excluded_hf_metadata_count = 0
    for candidate in root.rglob("*"):
        relative = candidate.relative_to(root).as_posix()
        if candidate.is_symlink():
            raise ValueError("semantic model directory may not contain symlinks")
        if relative in {".cache", ".cache/huggingface"} or relative.startswith(".cache/huggingface/"):
            if candidate.is_file():
                excluded_hf_metadata_count += 1
            continue
        if candidate.is_file():
            actual_paths.add(relative)
    if actual_paths != seen_paths:
        raise ValueError("semantic model directory files do not exactly match the pinned manifest")

    tree_digest = hashlib.sha256()
    for item in sorted(verified_files, key=lambda entry: entry["relative_path"]):
        tree_digest.update(item["relative_path"].encode("utf-8"))
        tree_digest.update(b"\0")
        tree_digest.update(str(item["size_bytes"]).encode("ascii"))
        tree_digest.update(b"\0")
        tree_digest.update(item["sha256"].encode("ascii"))
        tree_digest.update(b"\n")
    summary = {
        "repo_id": repo_id,
        "revision": revision,
        "expected_dimension": SEMANTIC_MODEL_DIMENSION,
        "max_seq_length": SEMANTIC_MODEL_MAX_SEQ_LENGTH,
        "query_prefix": "",
        "document_prefix": "",
        "trust_remote_code": False,
        "manifest_sha256": manifest_sha256,
        "artifact_tree_sha256": tree_digest.hexdigest(),
        "file_count": len(verified_files),
        "excluded_huggingface_local_metadata_file_count": excluded_hf_metadata_count,
        "files": sorted(verified_files, key=lambda entry: entry["relative_path"]),
        "model_dir_name": root.name,
    }
    return summary, summary["files"], manifest_sha256


def install_offline_socket_guard() -> tuple[Callable[[], None], list[dict[str, Any]]]:
    """Block non-loopback name resolution/connections and retain sanitized denials."""
    attempts: list[dict[str, Any]] = []
    original_getaddrinfo = socket.getaddrinfo
    original_gethostbyname = socket.gethostbyname
    original_gethostbyname_ex = socket.gethostbyname_ex
    original_connect = socket.socket.connect
    original_connect_ex = socket.socket.connect_ex

    def local_host(value: Any) -> bool:
        if isinstance(value, bytes):
            try:
                value = value.decode("ascii")
            except UnicodeDecodeError:
                return False
        if not isinstance(value, str):
            return False
        host = value.strip().strip("[]").lower()
        if host == "localhost":
            return True
        try:
            return ipaddress.ip_address(host.split("%", 1)[0]).is_loopback
        except ValueError:
            return False

    def blocked(kind: str) -> None:
        attempts.append({"api": kind, "blocked": True, "target": "external_or_unresolved"})

    def guarded_getaddrinfo(host, *args, **kwargs):
        if local_host(host):
            return original_getaddrinfo(host, *args, **kwargs)
        blocked("getaddrinfo")
        raise socket.gaierror("offline semantic evaluator blocked external name resolution")

    def guarded_gethostbyname(host):
        if local_host(host):
            return original_gethostbyname(host)
        blocked("gethostbyname")
        raise socket.gaierror("offline semantic evaluator blocked external name resolution")

    def guarded_gethostbyname_ex(host):
        if local_host(host):
            return original_gethostbyname_ex(host)
        blocked("gethostbyname_ex")
        raise socket.gaierror("offline semantic evaluator blocked external name resolution")

    def guarded_connect(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if sock.family in (socket.AF_INET, socket.AF_INET6) and not local_host(host):
            blocked("socket.connect")
            raise OSError(errno.EACCES, "offline semantic evaluator blocked external socket connection")
        return original_connect(sock, address)

    def guarded_connect_ex(sock, address):
        host = address[0] if isinstance(address, tuple) and address else address
        if sock.family in (socket.AF_INET, socket.AF_INET6) and not local_host(host):
            blocked("socket.connect_ex")
            return errno.EACCES
        return original_connect_ex(sock, address)

    socket.getaddrinfo = guarded_getaddrinfo
    socket.gethostbyname = guarded_gethostbyname
    socket.gethostbyname_ex = guarded_gethostbyname_ex
    socket.socket.connect = guarded_connect
    socket.socket.connect_ex = guarded_connect_ex

    def restore() -> None:
        socket.getaddrinfo = original_getaddrinfo
        socket.gethostbyname = original_gethostbyname
        socket.gethostbyname_ex = original_gethostbyname_ex
        socket.socket.connect = original_connect
        socket.socket.connect_ex = original_connect_ex

    return restore, attempts


def load_and_validate_fixtures() -> tuple[dict[str, Any], dict[str, Any], dict[str, str]]:
    actual_hashes = {
        "qa_fixture_sha256": sha256_file(QA_PATH),
        "source_dataset_sha256": sha256_file(SOURCE_PATH),
        "scale_queries_sha256": sha256_file(SCALE_QUERY_PATH),
    }
    if actual_hashes != EXPECTED_HASHES:
        raise RuntimeError("one or more frozen fixture SHA-256 values changed")

    qa = json.loads(QA_PATH.read_text(encoding="utf-8"))
    source = json.loads(SOURCE_PATH.read_text(encoding="utf-8"))
    scale_queries = json.loads(SCALE_QUERY_PATH.read_text(encoding="utf-8"))
    queries = qa.get("queries")
    samples = source.get("samples")
    if not isinstance(queries, list) or len(queries) != 18:
        raise RuntimeError("QA fixture must contain the frozen 18 questions")
    if not isinstance(samples, list) or len(samples) != 12:
        raise RuntimeError("source dataset must contain the frozen 12 materials")
    if len(scale_queries.get("cases") or []) != 6:
        raise RuntimeError("the frozen scale baseline must contain six queries")

    sample_by_id = {str(item["id"]): item for item in samples}
    query_ids: set[str] = set()
    for query in queries:
        query_id = str(query.get("id") or "")
        if not query_id or query_id in query_ids:
            raise RuntimeError("QA fixture contains an empty or duplicate query ID")
        query_ids.add(query_id)
        allowed_samples = query.get("source_sample_ids")
        if not isinstance(allowed_samples, list) or not allowed_samples:
            raise RuntimeError(f"QA query {query_id} has no source whitelist")
        if len(set(allowed_samples)) != len(allowed_samples):
            raise RuntimeError(f"QA query {query_id} has duplicate source whitelist entries")
        if any(sample_id not in sample_by_id for sample_id in allowed_samples):
            raise RuntimeError(f"QA query {query_id} refers to an unknown source sample")
        for evidence in query.get("evidence") or []:
            sample = sample_by_id.get(evidence.get("source_sample_id"))
            if sample is None or evidence.get("source_sample_id") not in allowed_samples:
                raise RuntimeError(f"QA query {query_id} evidence is outside its source whitelist")
            if evidence.get("source_sha256") != sha256_bytes(sample["source_text"].encode("utf-8")):
                raise RuntimeError(f"QA query {query_id} source SHA-256 mismatch")
            start = evidence.get("codepoint_start")
            end = evidence.get("codepoint_end")
            if not isinstance(start, int) or not isinstance(end, int) or end < start:
                raise RuntimeError(f"QA query {query_id} has an invalid codepoint span")
            if sample["source_text"][start:end] != evidence.get("quote"):
                raise RuntimeError(f"QA query {query_id} quote does not match its codepoint span")
    return qa, source, actual_hashes


def select_qa_questions(
    qa: dict[str, Any],
    requested_ids: list[str] | None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Select fixture questions without changing their gold data or source scopes."""
    queries = qa.get("queries")
    if not isinstance(queries, list) or not queries:
        raise ValueError("QA fixture has no questions to select")

    full_ids = [str(query.get("id") or "") for query in queries]
    if any(not question_id for question_id in full_ids) or len(set(full_ids)) != len(full_ids):
        raise ValueError("QA fixture contains an empty or duplicate question ID")

    if requested_ids is None:
        selected_ids = full_ids
        selection_mode = "full_fixture_default"
    else:
        if not requested_ids:
            raise ValueError("at least one --question-id must be selected")
        if any(
            not isinstance(question_id, str)
            or not question_id
            or question_id.strip() != question_id
            for question_id in requested_ids
        ):
            raise ValueError("--question-id values must be non-empty exact IDs without surrounding whitespace")
        if len(set(requested_ids)) != len(requested_ids):
            raise ValueError("duplicate --question-id values are not allowed")
        known_ids = set(full_ids)
        unknown_ids = [question_id for question_id in requested_ids if question_id not in known_ids]
        if unknown_ids:
            raise ValueError(f"unknown --question-id value(s): {', '.join(unknown_ids)}")
        selected_ids = list(requested_ids)
        selection_mode = "explicit_question_ids"

    queries_by_id = {str(query["id"]): query for query in queries}
    selected_qa = {**qa, "queries": [queries_by_id[question_id] for question_id in selected_ids]}
    selection = {
        "selection_mode": selection_mode,
        "selected_question_ids": selected_ids,
        "full_question_ids": full_ids,
        "selected_question_count": len(selected_ids),
        "full_question_count": len(full_ids),
        "is_partial": len(selected_ids) < len(full_ids),
    }
    return selected_qa, selection


def _isolated_config(database_path: Path) -> dict[str, Any]:
    """Load normal app dotenv behavior after isolation; never return a key value."""
    configure_isolated_environment(database_path)
    from app.config import config
    from app.services.model_profiles import active_model_configuration

    provider, model, active_key, endpoint = active_model_configuration()
    deepseek_key_present = bool(config.DEEPSEEK_API_KEY)
    active_key_present = bool(active_key)
    official_host = _is_official_deepseek_url(config.DEEPSEEK_BASE_URL)
    active_route_is_deepseek = (
        provider == "deepseek"
        and isinstance(model, str)
        and bool(model.strip())
        and endpoint is None
        and deepseek_key_present
        and active_key_present
        and official_host
    )
    return {
        "deepseek_credential_present": deepseek_key_present,
        "active_credential_present": active_key_present,
        "active_provider": provider if provider in {"deepseek", "moonshot", "openai_compatible"} else "other",
        "active_model": model if isinstance(model, str) and len(model) <= 100 else "unreported",
        "official_base_url": OFFICIAL_DEEPSEEK_BASE_URL,
        "active_endpoint_is_official_default": endpoint is None and official_host,
        "active_route_is_deepseek": active_route_is_deepseek,
    }


def _is_official_deepseek_url(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    try:
        parsed = urlsplit(value)
        return (
            parsed.scheme.lower() == "https"
            and parsed.hostname is not None
            and parsed.hostname.lower() == "api.deepseek.com"
            and parsed.port in (None, 443)
            and parsed.username is None
            and parsed.password is None
        )
    except ValueError:
        return False


def _validate_actual_citations(
    sources: list[dict[str, Any]],
    *,
    source_text_by_version: dict[str, str],
    allowed_version_ids: list[str],
) -> dict[str, Any]:
    if not sources:
        return {
            "citation_count": 0,
            "status": "not_applicable_no_sources",
            "citations": [],
        }
    citations = []
    for source in sources:
        version_id = source.get("source_version_id")
        locator = source.get("locator") or {}
        excerpt = source.get("context_excerpt") or ""
        quote = excerpt.partition("\n")[2] or excerpt
        start = locator.get("char_start")
        end = locator.get("char_end")
        is_exact = (
            locator.get("kind") == "source_version_chunk"
            and locator.get("locator_status") == "exact"
            and isinstance(start, int)
            and isinstance(end, int)
            and end >= start
            and isinstance(version_id, str)
            and version_id in source_text_by_version
        )
        if is_exact:
            source_text = source_text_by_version[version_id]
            matches = source_text[start:end] == quote
            status = "exact_slice_match" if matches else "exact_slice_mismatch"
        else:
            matches = None
            status = "coarse_or_unverified_locator"
        citations.append({
            "source_version_id": version_id,
            "within_fixed_scope": version_id in allowed_version_ids if version_id else None,
            "locator_kind": locator.get("kind"),
            "locator_status": locator.get("locator_status"),
            "char_start": start,
            "char_end": end,
            "quote": quote,
            "exact_source_text_slice_match": matches,
            "validation_status": status,
        })
    mismatch_count = sum(item["validation_status"] == "exact_slice_mismatch" for item in citations)
    exact_count = sum(item["validation_status"] == "exact_slice_match" for item in citations)
    coarse_count = sum(item["validation_status"] == "coarse_or_unverified_locator" for item in citations)
    status = "exact_slice_mismatch" if mismatch_count else "reviewable_exact_and_coarse_citations"
    return {
        "citation_count": len(citations),
        "exact_locator_count": exact_count,
        "coarse_or_unverified_locator_count": coarse_count,
        "exact_slice_mismatch_count": mismatch_count,
        "status": status,
        "citations": citations,
    }


def _token_length(tokenizer: Any, text: str) -> int:
    encoded = tokenizer(text, add_special_tokens=True, truncation=False)
    if not isinstance(encoded, Mapping):
        raise TypeError("tokenizer must return a Mapping with input_ids")
    token_ids = encoded.get("input_ids")
    if not isinstance(token_ids, (list, tuple)) or not token_ids:
        raise ValueError("tokenizer returned no countable input_ids")
    if isinstance(token_ids[0], (list, tuple)):
        token_ids = token_ids[0]
    if not isinstance(token_ids, (list, tuple)) or not token_ids:
        raise ValueError("tokenizer returned an empty input_ids sequence")
    return len(token_ids)


def _tokenizer_contract(tokenizer: Any) -> dict[str, Any]:
    sample = tokenizer(
        "semantic retrieval tokenizer check",
        add_special_tokens=True,
        truncation=False,
    )
    if not isinstance(sample, Mapping) or "input_ids" not in sample:
        raise TypeError("actual model tokenizer did not return a Mapping with input_ids")
    count = _token_length(tokenizer, "semantic retrieval tokenizer check")
    return {
        "returned_type": type(sample).__name__,
        "returned_mapping": True,
        "input_ids_count": count,
        "special_tokens_included": True,
        "truncation_disabled_for_measurement": True,
        "model_encode_called": False,
    }



EXPECTED_EMPTY_PROMPT_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"


def _single_tokenizer_values(encoded: Any, key: str) -> list[Any]:
    if not isinstance(encoded, Mapping):
        raise TypeError("fast tokenizer must return a Mapping")
    values = encoded.get(key)
    if not isinstance(values, (list, tuple)):
        raise TypeError(f"fast tokenizer returned no list-like {key}")
    if values and isinstance(values[0], (list, tuple)):
        first = values[0]
        is_batched = (
            key == "input_ids" and bool(first) and isinstance(first[0], (int,))
        ) or (
            key == "offset_mapping" and bool(first)
            and isinstance(first[0], (list, tuple))
        )
        if is_batched:
            if len(values) != 1:
                raise ValueError("single-text tokenizer call unexpectedly returned a multi-item batch")
            values = first
    return list(values)


def _tokenize_without_truncation(
    tokenizer: Any, text: str, *, add_special_tokens: bool, with_offsets: bool = False
) -> tuple[list[int], list[tuple[int, int]] | None]:
    if not isinstance(text, str):
        raise TypeError("tokenizer input must be the original string")
    options = {
        "add_special_tokens": add_special_tokens,
        "truncation": False,
    }
    if with_offsets:
        options["return_offsets_mapping"] = True
    encoded = tokenizer(text, **options)
    ids_raw = _single_tokenizer_values(encoded, "input_ids")
    if any(type(value) is not int for value in ids_raw):
        raise TypeError("tokenizer input_ids must contain plain integers")
    ids = [int(value) for value in ids_raw]
    if not with_offsets:
        return ids, None
    offsets_raw = _single_tokenizer_values(encoded, "offset_mapping")
    offsets: list[tuple[int, int]] = []
    if len(offsets_raw) != len(ids):
        raise ValueError("tokenizer input_ids and offset_mapping lengths differ")
    for pair in offsets_raw:
        if not isinstance(pair, (list, tuple)) or len(pair) != 2:
            raise TypeError("tokenizer returned a malformed character offset")
        start, end = pair
        if type(start) is not int or type(end) is not int or start < 0 or end <= start or end > len(text):
            raise ValueError("tokenizer returned an invalid or zero-length body-token offset")
        offsets.append((start, end))
    return ids, offsets


def _effective_model_prompt(model: Any) -> str:
    prompt_name = getattr(model, "default_prompt_name", None)
    if prompt_name is None:
        return ""
    prompts = getattr(model, "prompts", None)
    if not isinstance(prompts, Mapping) or prompt_name not in prompts:
        raise RuntimeError("the model's configured default prompt cannot be resolved exactly")
    prompt = prompts[prompt_name]
    if not isinstance(prompt, str):
        raise TypeError("the model's configured default prompt is not a string")
    return prompt


def _runtime_window_encoding_policy(model: Any) -> tuple[dict[str, Any], str, Any]:
    tokenizer = getattr(model, "tokenizer", None)
    max_seq_length = getattr(model, "max_seq_length", None)
    if tokenizer is None or type(max_seq_length) is not int or max_seq_length <= 0:
        raise RuntimeError("runtime tokenizer or maximum sequence length is unavailable")
    tokenizer_is_fast = getattr(tokenizer, "is_fast", None)
    if type(tokenizer_is_fast) is not bool or not tokenizer_is_fast:
        raise RuntimeError("token-offset window validation requires the actual fast tokenizer")
    prompt = _effective_model_prompt(model)
    prompt_ids, _ = _tokenize_without_truncation(tokenizer, prompt, add_special_tokens=False)
    empty_plain_ids, _ = _tokenize_without_truncation(tokenizer, "", add_special_tokens=False)
    empty_special_ids, _ = _tokenize_without_truncation(tokenizer, "", add_special_tokens=True)
    special_token_count = len(empty_special_ids) - len(empty_plain_ids)
    capacity = max_seq_length - len(prompt_ids) - special_token_count
    if special_token_count <= 0 or capacity <= 0:
        raise RuntimeError("runtime prompt/special-token budget leaves no usable body capacity")
    prompt_sha256 = sha256_bytes(prompt.encode("utf-8"))
    tokenizer_type = type(tokenizer)
    policy = {
        "policy_version": "token-offset-windows-v1",
        "max_seq_length": max_seq_length,
        "special_token_count": special_token_count,
        "default_prompt_sha256": prompt_sha256,
        "overlap_tokens": min(16, capacity // 4),
        "max_windows": 256,
        "aggregation": "new-token-weighted-mean-l2-v1",
        "normalize": "l2-v1",
        "tokenizer_class": f"{tokenizer_type.__module__}.{tokenizer_type.__name__}",
        "tokenizer_is_fast": tokenizer_is_fast,
        "tokenizer_verified_revision": None,
    }
    if (
        max_seq_length != SEMANTIC_MODEL_MAX_SEQ_LENGTH
        or special_token_count != 2
        or prompt_sha256 != EXPECTED_EMPTY_PROMPT_SHA256
        or policy["overlap_tokens"] != 16
        or policy["max_windows"] != 256
        or policy["aggregation"] != "new-token-weighted-mean-l2-v1"
        or policy["normalize"] != "l2-v1"
        or policy["tokenizer_verified_revision"] is not None
    ):
        raise RuntimeError("runtime MiniLM encoding profile differs from the independently approved profile")
    return policy, prompt, tokenizer


def _window_policy_fingerprint(policy: dict[str, Any]) -> str:
    canonical = json.dumps(policy, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    return "token-offset-windows-v1;sha256:" + sha256_bytes(canonical)


def _assert_product_window_policy(embeddings: Any, model: Any, expected: dict[str, Any]) -> str:
    product_policy = getattr(embeddings, "_encoding_policy", None)
    product_fingerprint = getattr(embeddings, "_policy_fingerprint", None)
    if not callable(product_policy) or not callable(product_fingerprint):
        raise RuntimeError("product embedding code does not expose the reviewed window-policy contract")
    if product_policy(model) != expected:
        raise RuntimeError("product embedding policy differs from the runner's independent runtime profile")
    expected_fingerprint = _window_policy_fingerprint(expected)
    if product_fingerprint(expected) != expected_fingerprint:
        raise RuntimeError("product and runner canonical policy fingerprints differ")
    return expected_fingerprint


class _WindowEncodingObserver:
    """Validate every real embedding call and retain only hashes/diagnostics."""

    def __init__(
        self,
        *,
        model: Any,
        tokenizer: Any,
        prompt: str,
        policy: dict[str, Any],
        policy_fingerprint: str,
        source_index_repo: Any,
    ) -> None:
        self.model = model
        self.tokenizer = tokenizer
        self.prompt = prompt
        self.policy = dict(policy)
        self.policy_fingerprint = policy_fingerprint
        self.source_index_repo = source_index_repo
        self.space_id: str | None = None
        self.session_nonce: str | None = None
        self.calls: list[dict[str, Any]] = []
        self.index_generations: list[dict[str, Any]] = []
        self.active_index: dict[str, Any] | None = None
        self.call_context: dict[str, Any] = {}
        self._restorers: list[tuple[Any, str, Any]] = []

    def patch(self, target: Any, attribute: str, channel: str) -> None:
        original = getattr(target, attribute)

        def observed(texts, *args, **kwargs):
            if not isinstance(texts, (list, tuple)) or any(not isinstance(text, str) for text in texts):
                raise TypeError("observed embedding call must receive an ordered string batch")
            batch = list(texts)
            index_labels = self._verify_index_batch(batch) if channel == "source_index" and self.active_index else None
            started = time.monotonic()
            detail = original(texts, *args, **kwargs)
            elapsed_ms = round((time.monotonic() - started) * 1000, 3)
            call = self._validate_embedding_detail(batch, detail, channel, elapsed_ms, index_labels)
            if channel == "source_index" and index_labels is not None:
                self._commit_index_batch(index_labels)
            self.calls.append(call)
            return detail

        setattr(target, attribute, observed)
        self._restorers.append((target, attribute, original))

    def replace_attribute(self, target: Any, attribute: str, replacement: Any) -> Any:
        original = getattr(target, attribute)
        setattr(target, attribute, replacement)
        self._restorers.append((target, attribute, original))
        return original

    def restore(self) -> None:
        for target, attribute, original in reversed(self._restorers):
            setattr(target, attribute, original)
        self._restorers.clear()

    def begin_vector_indexing(self, version_id: str, sample_id: str | None) -> None:
        if self.active_index is not None:
            raise RuntimeError("nested semantic vector-index instrumentation is unsupported")
        manifest = self.source_index_repo.get_active_index_manifest(version_id)
        generation_id = manifest.get("lexical_generation_id") if manifest else None
        if not generation_id:
            raise RuntimeError("cannot bind vector embedding batches to an active lexical generation")
        self.active_index = {
            "source_version_id": version_id,
            "source_sample_id": sample_id,
            "lexical_generation_id": generation_id,
            "after_chunk_index": -1,
            "observed_chunk_ids": [],
            "observed_chunk_indices": [],
        }

    def _verify_index_batch(self, texts: list[str]) -> list[dict[str, Any]]:
        current = self.active_index
        if current is None:
            return []
        rows = self.source_index_repo.get_generation_chunk_batch(
            current["source_version_id"], current["lexical_generation_id"],
            current["after_chunk_index"], len(texts),
        )
        expected = [row.get("text") for row in rows]
        if not texts or len(rows) != len(texts) or expected != texts:
            raise RuntimeError("actual vector-index embedding batch differs from ordered active lexical chunks")
        labels = []
        for row in rows:
            chunk_id = row.get("id")
            chunk_index = row.get("chunk_index")
            if not chunk_id or type(chunk_index) is not int:
                raise RuntimeError("active lexical chunk identity is incomplete")
            labels.append({
                "source_sample_id": current["source_sample_id"],
                "source_version_id": current["source_version_id"],
                "lexical_generation_id": current["lexical_generation_id"],
                "chunk_id": chunk_id,
                "chunk_index": chunk_index,
            })
        return labels

    def _commit_index_batch(self, labels: list[dict[str, Any]]) -> None:
        current = self.active_index
        if current is None or not labels:
            raise RuntimeError("cannot commit an empty or inactive lexical embedding batch")
        for label in labels:
            if (label["source_version_id"] != current["source_version_id"]
                    or label["lexical_generation_id"] != current["lexical_generation_id"]
                    or label["chunk_index"] <= current["after_chunk_index"]):
                raise RuntimeError("validated lexical batch does not continue the active ordered generation")
            current["observed_chunk_ids"].append(label["chunk_id"])
            current["observed_chunk_indices"].append(label["chunk_index"])
        current["after_chunk_index"] = labels[-1]["chunk_index"]

    def finish_vector_indexing(self) -> None:
        current = self.active_index
        if current is None:
            raise RuntimeError("vector-index instrumentation was not active")
        try:
            all_rows = self.source_index_repo.get_generation_chunk_batch(
                current["source_version_id"], current["lexical_generation_id"], -1, 512
            )
            if len(all_rows) >= 512:
                raise RuntimeError("fixed synthetic source exceeds the bounded lexical chunk inventory")
            expected_ids = [row.get("id") for row in all_rows]
            if current["observed_chunk_ids"] != expected_ids:
                raise RuntimeError("windowed embeddings did not observe every active lexical chunk exactly once in order")
            self.index_generations.append({
                "source_sample_id": current["source_sample_id"],
                "source_version_id": current["source_version_id"],
                "lexical_generation_id": current["lexical_generation_id"],
                "expected_chunk_count": len(expected_ids),
                "observed_chunk_count": len(current["observed_chunk_ids"]),
                "ordered_chunk_inventory_matches": True,
                "status": "complete",
            })
        finally:
            self.active_index = None

    def _validate_one_input(self, text: str, item: Any, index: int) -> dict[str, Any]:
        if not isinstance(item, Mapping) or set(item) != {
            "raw_token_count", "body_token_count", "window_count", "windows"
        }:
            raise RuntimeError("encoding input record has missing or unknown fields")
        raw_ids, _ = _tokenize_without_truncation(
            self.tokenizer, self.prompt + text, add_special_tokens=True
        )
        body_ids, body_offsets = _tokenize_without_truncation(
            self.tokenizer, text, add_special_tokens=False, with_offsets=True
        )
        raw_token_count = item.get("raw_token_count")
        body_token_count = item.get("body_token_count")
        if type(raw_token_count) is not int or raw_token_count != len(raw_ids):
            raise RuntimeError("reported full raw token count differs from an independent prompt+body+special recount")
        if type(body_token_count) is not int or body_token_count != len(body_ids):
            raise RuntimeError("reported body token count differs from an independent no-special-token recount")
        if body_offsets is None or len(body_offsets) != body_token_count:
            raise RuntimeError("independent body-token offsets are incomplete")
        windows = item.get("windows")
        if not isinstance(windows, list) or not 1 <= len(windows) <= self.policy["max_windows"]:
            raise RuntimeError("window count is empty or exceeds the approved maximum")
        if type(item.get("window_count")) is not int or item["window_count"] != len(windows):
            raise RuntimeError("reported window_count differs from the window list")
        if raw_token_count <= self.policy["max_seq_length"] and len(windows) != 1:
            raise RuntimeError("an input that fits the model window was unnecessarily split")
        if raw_token_count > self.policy["max_seq_length"] and len(windows) < 2:
            raise RuntimeError("an overlength raw input was not split into multiple windows")

        expected_window_fields = {
            "char_start", "char_end", "encoded_token_count", "new_token_weight",
            "overlap_from_previous_tokens",
        }
        prior_start = prior_end = coverage_end = 0
        previously_covered: set[int] = set()
        prior_window_tokens: set[int] = set()
        sanitized_windows: list[dict[str, Any]] = []
        for window_number, window in enumerate(windows):
            if not isinstance(window, Mapping) or set(window) != expected_window_fields:
                raise RuntimeError("window record has missing or unknown fields")
            start, end = window.get("char_start"), window.get("char_end")
            encoded_count = window.get("encoded_token_count")
            new_weight = window.get("new_token_weight")
            declared_overlap = window.get("overlap_from_previous_tokens")
            if any(type(value) is not int for value in (start, end, encoded_count, new_weight, declared_overlap)):
                raise TypeError("window numeric fields must be plain integers")
            if start < 0 or end < start or end > len(text):
                raise RuntimeError("window character span is outside the original Python string")
            if window_number == 0 and start != 0:
                raise RuntimeError("window character coverage does not begin at the original string start")
            if start > coverage_end or start < prior_start or end < prior_end:
                raise RuntimeError("ordered windows contain a character gap or move backwards")
            coverage_end = max(coverage_end, end)
            prior_start, prior_end = start, end
            if not text and (len(windows) != 1 or start != 0 or end != 0):
                raise RuntimeError("empty text must use exactly one [0,0] character window")

            encoded_ids, _ = _tokenize_without_truncation(
                self.tokenizer, self.prompt + text[start:end], add_special_tokens=True
            )
            if encoded_count != len(encoded_ids) or encoded_count > self.policy["max_seq_length"]:
                raise RuntimeError("window encoded_token_count differs from the true untruncated tokenizer count or exceeds max length")
            intersecting = {
                token_index for token_index, (token_start, token_end) in enumerate(body_offsets)
                if token_start < end and token_end > start
            }
            contained = {
                token_index for token_index, (token_start, token_end) in enumerate(body_offsets)
                if start <= token_start and token_end <= end
            }
            if intersecting - contained:
                raise RuntimeError("a body token offset is cut by a window boundary")
            if declared_overlap != len(contained & prior_window_tokens):
                raise RuntimeError("reported overlap_from_previous_tokens differs from independent token-offset overlap")
            expected_new_weight = len(contained - previously_covered)
            if new_weight != expected_new_weight:
                raise RuntimeError("new_token_weight differs from newly covered global body-token offsets")
            if len(windows) > 1 and new_weight <= 0:
                raise RuntimeError("multi-window encoding made no forward token-coverage progress")
            previously_covered.update(contained)
            prior_window_tokens = contained
            sanitized_windows.append({
                "char_start": start,
                "char_end": end,
                "encoded_token_count": encoded_count,
                "new_token_weight": new_weight,
                "overlap_from_previous_tokens": declared_overlap,
            })
        if coverage_end != len(text):
            raise RuntimeError("window character-span union does not cover the complete original string")
        if previously_covered != set(range(body_token_count)):
            raise RuntimeError("window spans do not cover every original body-token offset")
        if sum(window["new_token_weight"] for window in sanitized_windows) != body_token_count:
            raise RuntimeError("new-token weights do not sum to the independent body-token count")
        if len(windows) == 1 and sanitized_windows[0]["new_token_weight"] != body_token_count:
            raise RuntimeError("single-window short/empty input does not account for all body tokens")
        if len(windows) == 1 and sanitized_windows[0]["encoded_token_count"] != raw_token_count:
            raise RuntimeError("single window does not encode the complete original prompt+body input")
        return {
            "input_index": index,
            "text_sha256": sha256_bytes(text.encode("utf-8")),
            "raw_token_count": raw_token_count,
            "body_token_count": body_token_count,
            "raw_input_exceeds_max_seq_length": raw_token_count > self.policy["max_seq_length"],
            "window_count": len(sanitized_windows),
            "full_character_coverage": True,
            "full_body_token_offset_coverage": True,
            "new_token_weights_sum_to_body_token_count": True,
            "all_windows_within_model_max_seq_length": True,
            "windows": sanitized_windows,
        }

    def _validate_embedding_detail(
        self, texts: list[str], detail: Any, channel: str, elapsed_ms: float,
        index_labels: list[dict[str, Any]] | None,
    ) -> dict[str, Any]:
        if not isinstance(detail, Mapping) or detail.get("semantic_available") is not True:
            raise RuntimeError("embedding call did not return a real available semantic backend")
        if detail.get("backend") != "sentence_transformers_local":
            raise RuntimeError("embedding call used an unexpected backend or silent fallback")
        space = detail.get("space")
        if not isinstance(space, Mapping):
            raise RuntimeError("embedding call omitted the active embedding space")
        for key, expected in (("actual_dim", SEMANTIC_MODEL_DIMENSION), ("normalized", True),
                              ("verified_revision", None), ("preprocess_fingerprint", self.policy_fingerprint)):
            if space.get(key) != expected or type(space.get(key)) is not type(expected):
                raise RuntimeError(f"embedding space field {key} differs from the approved window policy")
        space_id = space.get("id")
        nonce = space.get("session_nonce")
        if not isinstance(space_id, str) or not space_id or not isinstance(nonce, str) or not nonce:
            raise RuntimeError("embedding space identity or process nonce is missing")
        if self.space_id is None:
            self.space_id, self.session_nonce = space_id, nonce
        elif space_id != self.space_id or nonce != self.session_nonce:
            raise RuntimeError("embedding call changed nonce or space identity during the isolated process")
        encoding = detail.get("encoding")
        if not isinstance(encoding, Mapping) or set(encoding) != {"policy", "inputs"}:
            raise RuntimeError("embedding call omitted the exact window-encoding detail shape")
        reported_policy = encoding.get("policy")
        if not isinstance(reported_policy, Mapping) or set(reported_policy) != set(self.policy):
            raise RuntimeError("embedding detail policy has missing or unknown fields")
        for key, expected in self.policy.items():
            actual = reported_policy.get(key)
            if type(actual) is not type(expected) or actual != expected:
                raise RuntimeError(f"embedding detail policy field {key} differs from the exact runtime profile")
        input_details = encoding.get("inputs")
        if not isinstance(input_details, list) or len(input_details) != len(texts):
            raise RuntimeError("embedding detail input records do not match the actual call batch")
        vectors = detail.get("vectors")
        if not isinstance(vectors, list) or len(vectors) != len(texts):
            raise RuntimeError("semantic embedding vectors do not match the actual input batch")
        input_records = []
        labels = index_labels or [{} for _ in texts]
        if len(labels) != len(texts):
            raise RuntimeError("active lexical chunk labels do not match the embedding batch")
        for index, (text, item, vector, label) in enumerate(zip(texts, input_details, vectors, labels)):
            validated = self._validate_one_input(text, item, index)
            if not isinstance(vector, (list, tuple)) or len(vector) != SEMANTIC_MODEL_DIMENSION:
                raise RuntimeError("semantic encoder returned a vector with an unexpected dimension")
            norm_sq = 0.0
            for value in vector:
                if isinstance(value, bool) or not isinstance(value, (int, float)):
                    raise TypeError("semantic vector contains a nonnumeric component")
                numeric = float(value)
                if not __import__("math").isfinite(numeric):
                    raise RuntimeError("semantic vector contains a nonfinite component")
                norm_sq += numeric * numeric
            if abs(norm_sq ** 0.5 - 1.0) > 1e-4:
                raise RuntimeError("semantic vector is not L2-normalized")
            validated.update(label)
            input_records.append(validated)
        call_id = f"embedding-call-{len(self.calls) + 1:04d}"
        return {
            "call_id": call_id,
            "channel": channel,
            "elapsed_ms": elapsed_ms,
            "embedding_space_id": self.space_id,
            "process_session_nonce": self.session_nonce,
            "encoding_policy_fingerprint": self.policy_fingerprint,
            "call_context": dict(self.call_context),
            "input_count": len(texts),
            "ordered_lexical_batch_verified": bool(index_labels) if channel == "source_index" and self.active_index else None,
            "inputs": input_records,
        }

    def indexing_summary(self) -> dict[str, Any]:
        chunk_inputs = [
            item for call in self.calls for item in call["inputs"]
            if item.get("lexical_generation_id")
        ]
        return {
            "policy": dict(self.policy),
            "policy_fingerprint": self.policy_fingerprint,
            "embedding_space_id": self.space_id,
            "process_session_nonce": self.session_nonce,
            "index_generations": list(self.index_generations),
            "index_generation_count": len(self.index_generations),
            "indexed_chunk_input_count": len(chunk_inputs),
            "raw_overlength_chunk_input_count": sum(item["raw_input_exceeds_max_seq_length"] for item in chunk_inputs),
            "windowed_chunk_input_count": sum(item["window_count"] > 1 for item in chunk_inputs),
            "all_indexed_chunks_have_full_character_and_token_coverage": bool(chunk_inputs)
            and all(item["full_character_coverage"] and item["full_body_token_offset_coverage"]
                    and item["new_token_weights_sum_to_body_token_count"]
                    and item["all_windows_within_model_max_seq_length"] for item in chunk_inputs),
            "calls": list(self.calls),
        }


def _span_is_covered(start: int, end: int, chunks: list[dict[str, Any]]) -> bool:
    intervals = sorted(
        (int(item["char_start"]), int(item["char_end"]))
        for item in chunks
        if item.get("locator_status") == "exact"
        and isinstance(item.get("char_start"), int)
        and isinstance(item.get("char_end"), int)
        and int(item["char_end"]) > start
        and int(item["char_start"]) < end
    )
    cursor = start
    for left, right in intervals:
        if right <= cursor:
            continue
        if left > cursor:
            return False
        cursor = max(cursor, right)
        if cursor >= end:
            return True
    return cursor >= end


def _gold_span_ranks(
    query: dict[str, Any],
    ranked_chunks: list[dict[str, Any]],
    source_version_by_sample: dict[str, str],
) -> dict[str, Any]:
    targets = []
    for index, evidence in enumerate(query.get("evidence") or [], start=1):
        sample_id = evidence["source_sample_id"]
        version_id = source_version_by_sample[sample_id]
        start = int(evidence["codepoint_start"])
        end = int(evidence["codepoint_end"])
        matching = [
            item for item in ranked_chunks
            if item.get("source_version_id") == version_id
            and item.get("locator_status") == "exact"
            and isinstance(item.get("char_start"), int)
            and isinstance(item.get("char_end"), int)
            and int(item["char_end"]) > start
            and int(item["char_start"]) < end
        ]
        complete_rank = None
        for rank in range(1, len(ranked_chunks) + 1):
            prefix = [
                item for item in ranked_chunks[:rank]
                if item.get("source_version_id") == version_id
            ]
            if _span_is_covered(start, end, prefix):
                complete_rank = rank
                break
        first_intersection_rank = next(
            (rank for rank, item in enumerate(ranked_chunks, start=1) if item in matching),
            None,
        )
        targets.append({
            "target_index": index,
            "source_sample_id": sample_id,
            "source_version_id": version_id,
            "codepoint_start": start,
            "codepoint_end": end,
            "quote": evidence["quote"],
            "first_intersection_rank_within_search_cap": first_intersection_rank,
            "first_complete_span_coverage_rank_within_search_cap": complete_rank,
            "complete_span_covered_at_5": bool(complete_rank is not None and complete_rank <= 5),
        })
    if not targets:
        recall = None
        recall_detail = {"numerator": 0, "denominator": 0, "status": "no_gold_span_targets"}
    else:
        recalled = sum(bool(item["complete_span_covered_at_5"]) for item in targets)
        recall = recalled / len(targets)
        recall_detail = {
            "numerator": recalled,
            "denominator": len(targets),
            "status": "diagnostic_retrieval_metric_only",
        }
    return {"targets": targets, "recall_at_5": recall, "recall_at_5_count": recall_detail}


def _semantic_scope_search(
    *,
    effective_query: str,
    query_vector: list[float],
    source_version_ids: list[str],
    source_sample_by_version: dict[str, str],
    embedding_space_id: str,
    source_index: Any,
    source_index_repo: Any,
    limit: int = 100,
) -> dict[str, Any]:
    coverage = source_index_repo.get_search_coverage(
        source_version_ids,
        source_index.CHUNK_SPEC,
        embedding_space_id=embedding_space_id,
    )
    if (
        coverage.get("scope_versions") != len(source_version_ids)
        or coverage.get("indexed_versions") != len(source_version_ids)
        or coverage.get("semantic_versions") != len(source_version_ids)
    ):
        raise RuntimeError("semantic search scope lacks complete same-space source-vector coverage")
    ranked, scanned = source_index._stream_semantic_candidates(
        query_vector=query_vector,
        embedding_space_id=embedding_space_id,
        source_version_ids=source_version_ids,
        source_scope_id=None,
    )
    ranked = ranked[:limit]
    for rank, item in enumerate(ranked, start=1):
        item["semantic_rank"] = rank
        item["source_sample_id"] = source_sample_by_version.get(item.get("source_version_id"))
    return {
        "ranked_chunks": ranked,
        "semantic_chunks_scanned": scanned,
        "coverage": coverage,
        "search_cap": limit,
        "scoring": "same_space_cosine_semantic_only_no_ngram_fallback",
        "effective_query_sha256": sha256_bytes(effective_query.encode("utf-8")),
    }


def _new_semantic_evidence(
    qa: dict[str, Any],
    hashes: dict[str, str],
    manifest: dict[str, Any],
    *,
    output_path: Path,
) -> dict[str, Any]:
    return {
        "schema_version": "source-scope-semantic-retrieval-evidence/v1",
        "run_id": uuid4().hex,
        "started_at_utc": utc_now(),
        "finished_at_utc": None,
        "status": "preparing",
        "purpose": "Offline semantic retrieval and product-context diagnostic on fixed synthetic materials; no answer generation or QA quality evaluation.",
        "retrieval_assessment": "diagnostic_only_not_a_phase_gate",
        "model_quality": "not_evaluated_no_answer_generation",
        "frozen_fixture_hashes": hashes,
        "output_path": str(output_path.relative_to(ROOT)),
        "external_model_artifact": manifest,
        "runtime_embedding_space": None,
        "execution": {
            "provider_calls": 0,
            "answer_generation_attempted": False,
            "local_fallback_answers_recorded": False,
            "offline_policy": {
                "dotenv_disabled": True,
                "provider_credentials_set_blank_before_app_import": True,
                "hf_hub_offline": True,
                "transformers_offline": True,
                "local_files_only_loader": True,
                "explicit_model_directory_only": True,
                "external_name_resolution_and_socket_connections_blocked": True,
                "blocked_external_attempts": [],
            },
            "isolation": {
                "fresh_sqlite": False,
                "fresh_source_objects": False,
                "fresh_model_caches_under_temporary_root": False,
                "isolated_root_created_under_task_named_temp_base": False,
                "cleanup_status": "not_started",
            },
            "runtime_environment": None,
            "timings": {
                "model_load_ms": None,
                "model_warmup_ms": None,
                "source_persist_including_auto_index_ms": None,
                "semantic_vector_index_subset_observed_ms": None,
                "fixed_scope_query_embedding_ms": None,
                "fixed_scope_semantic_scan_ms": None,
                "full_library_diagnostic_scan_ms": None,
                "product_context_pipeline_ms": None,
            },
            "source_snapshot_before": None,
            "source_snapshot_after": None,
            "source_snapshot_unchanged": None,
            "source_versions_by_sample_id": {},
        },
        "questions": [
            {
                "id": query["id"],
                "question": query["question"],
                "source_sample_ids": query["source_sample_ids"],
                "status": "pending",
            }
            for query in qa["queries"]
        ],
        "results": [],
        "full_library_diagnostic": [],
        "summary": None,
        "issues": [],
    }


def _chunk_token_risk(
    source_index_repo: Any,
    tokenizer: Any,
    source_versions_by_sample: dict[str, dict[str, Any]],
    max_seq_length: int,
    effective_prompt: str = "",
) -> dict[str, Any]:
    """Measure full raw lengths separately from observed window coverage."""
    per_source = {}
    total_chunks = raw_over_limit = max_raw_tokens = total_body_tokens = 0
    for sample_id, version in source_versions_by_sample.items():
        manifest = source_index_repo.get_active_index_manifest(version["source_version_id"])
        generation_id = manifest.get("lexical_generation_id") if manifest else None
        if not generation_id:
            raise RuntimeError(f"source {sample_id} has no active lexical chunk generation")
        rows = source_index_repo.get_generation_chunk_batch(
            version["source_version_id"], generation_id, -1, 512
        )
        if len(rows) >= 512:
            raise RuntimeError("fixed synthetic source unexpectedly exceeds the bounded chunk inventory")
        raw_lengths = [
            len(_tokenize_without_truncation(tokenizer, effective_prompt + item["text"], add_special_tokens=True)[0])
            for item in rows
        ]
        body_lengths = [
            len(_tokenize_without_truncation(tokenizer, item["text"], add_special_tokens=False)[0])
            for item in rows
        ]
        count_over = sum(length > max_seq_length for length in raw_lengths)
        total_chunks += len(rows)
        raw_over_limit += count_over
        total_body_tokens += sum(body_lengths)
        max_raw_tokens = max([max_raw_tokens, *raw_lengths], default=max_raw_tokens)
        per_source[sample_id] = {
            "chunk_count": len(rows),
            "max_full_raw_token_count_with_prompt_and_specials": max(raw_lengths, default=0),
            "body_token_count_without_prompt_or_specials": sum(body_lengths),
            "chunks_whose_full_raw_input_exceeds_model_max_seq_length": count_over,
        }
    return {
        "max_seq_length": max_seq_length,
        "special_tokens_included_in_raw_count": True,
        "effective_prompt_included_in_raw_count": True,
        "chunk_count": total_chunks,
        "full_raw_chunks_over_model_max_seq_length": raw_over_limit,
        "max_full_raw_token_count_with_prompt_and_specials": max_raw_tokens,
        "body_token_count_without_prompt_or_specials": total_body_tokens,
        "actual_windowed_coverage_checked_from_real_embedding_calls": False,
        "raw_overlength_alone_is_not_a_truncation_or_coverage_conclusion": True,
        "by_source_sample_id": per_source,
    }


def _capture_answer_question_context(
    query: dict[str, Any],
    allowed_version_ids: list[str],
    *,
    knowledge: Any,
    source_index: Any,
    tokenizer: Any,
    max_seq_length: int,
    observer: _WindowEncodingObserver,
) -> dict[str, Any]:
    """Use the real product query split/budget/context flow and stop at ask_llm."""
    build_calls: list[dict[str, Any]] = []
    search_calls: list[dict[str, Any]] = []
    captured: list[dict[str, Any]] = []
    original_builder = knowledge.build_knowledge_context_detailed
    original_search = source_index.search_source_index_chunks_detailed
    original_ask = knowledge.ask_llm

    def timed_search(search_query, *args, **kwargs):
        started = time.monotonic()
        first_call = len(observer.calls)
        prior_context = dict(observer.call_context)
        observer.call_context = {
            **prior_context,
            "origin": "answer_question_context_search",
            "raw_query_sha256": sha256_bytes(str(search_query).encode("utf-8")),
        }
        try:
            result = original_search(search_query, *args, **kwargs)
        finally:
            observer.call_context = prior_context
        encoding_call_ids = [
            call["call_id"] for call in observer.calls[first_call:]
            if call["channel"] == "source_index"
        ]
        search_calls.append({
            "elapsed_ms": round((time.monotonic() - started) * 1000, 3),
            "diagnostics": dict(result.get("diagnostics") or {}),
            "items": list(result.get("items") or []),
            "embedding_encoding_call_ids": encoding_call_ids,
        })
        return result

    def timed_builder(context_query, *args, **kwargs):
        started = time.monotonic()
        context, sources, diagnostics = original_builder(context_query, *args, **kwargs)
        build_calls.append({
            "query": context_query,
            "elapsed_ms": round((time.monotonic() - started) * 1000, 3),
            "sources": sources,
            "diagnostics": diagnostics,
        })
        return context, sources, diagnostics

    def capture_only(question, context, conversation_context="", check_active=None):
        captured.append({"question": question, "context": context})
        return ""

    knowledge.build_knowledge_context_detailed = timed_builder
    source_index.search_source_index_chunks_detailed = timed_search
    knowledge.ask_llm = capture_only
    started = time.monotonic()
    try:
        result = knowledge.answer_question(
            query["question"],
            use_database=True,
            web_fallback=False,
            source_version_ids=allowed_version_ids,
            source_scope_id=None,
        )
    finally:
        knowledge.build_knowledge_context_detailed = original_builder
        source_index.search_source_index_chunks_detailed = original_search
        knowledge.ask_llm = original_ask
    elapsed_ms = round((time.monotonic() - started) * 1000, 3)
    if len(captured) != 1 or captured[0]["question"] != query["question"]:
        raise RuntimeError("answer_question did not reach exactly one capture-only ask_llm boundary")
    if result.get("retrieval_queries") != knowledge.retrieval_queries(query["question"]):
        raise RuntimeError("answer_question retrieval queries differ from the product splitter")

    per_subquery = []
    for index, build in enumerate(build_calls):
        search = search_calls[index] if index < len(search_calls) else None
        chunks_in_context = {
            (source.get("locator") or {}).get("chunk_id") or source.get("id")
            for source in build["sources"]
        }
        candidates = [
            item for item in (search.get("items") if search else [])
            if item.get("semantic_rank") is not None
        ]
        entered = [item.get("id") for item in candidates if item.get("id") in chunks_in_context]
        effective_query = knowledge.knowledge_query(build["query"])
        query_tokens = _token_length(tokenizer, effective_query)
        per_subquery.append({
            "query": build["query"],
            "query_token_count_with_special_tokens": query_tokens,
            "would_exceed_model_max_seq_length": query_tokens > max_seq_length,
            "context_builder_elapsed_ms_including_search_and_assembly": build["elapsed_ms"],
            "source_index_search_elapsed_ms": search["elapsed_ms"] if search else None,
            "source_index_diagnostics": search["diagnostics"] if search else None,
            "semantic_candidate_count_in_hybrid_result": len(candidates),
            "semantic_candidate_chunk_ids_in_builder_sources_before_final_deduplication": entered,
            "builder_level_candidate_intersection_only": True,
            "embedding_encoding_call_ids": search["embedding_encoding_call_ids"] if search else [],
        })
    final_context = captured[0]["context"]
    final_source_pairs = {
        (
            source.get("source_version_id"),
            (source.get("locator") or {}).get("chunk_id") or source.get("id"),
        )
        for source in result.get("sources", [])
        if isinstance(source.get("context_excerpt"), str)
        and source["context_excerpt"] in final_context
    }
    final_semantic_pairs = {
        (item.get("source_version_id"), item.get("id"))
        for call in search_calls
        for item in call["items"]
        if item.get("semantic_rank") is not None
    }
    entered_final = final_source_pairs & final_semantic_pairs
    return {
        "result": result,
        "context": final_context,
        "captured_final_context": final_context,
        "elapsed_ms": elapsed_ms,
        "subqueries": per_subquery,
        "embedding_encoding_call_ids": [
            call_id for search in search_calls for call_id in search["embedding_encoding_call_ids"]
        ],
        "semantic_candidate_chunk_version_pairs_in_final_context": [
            {"source_version_id": version_id, "chunk_id": chunk_id}
            for version_id, chunk_id in sorted(entered_final, key=lambda pair: (str(pair[0]), str(pair[1])))
        ],
        "semantic_candidate_chunks_entered_final_context_count": len(entered_final),
        "semantic_candidate_entered_final_context": bool(entered_final),
    }


def _runtime_snapshot() -> dict[str, Any]:
    completed = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
        timeout=10,
    )
    tracked_sources = (
        "tests/run_source_scope_qa_eval.py",
        "app/services/knowledge.py",
        "app/services/source_index.py",
        "app/memory/embeddings.py",
        "uv.lock",
    )
    return {
        "head": completed.stdout.strip(),
        "sha256": {name: sha256_file(ROOT / name) for name in tracked_sources},
    }


def _compact_semantic_candidate(
    item: dict[str, Any], source_sample_by_version: dict[str, str]
) -> dict[str, Any]:
    return {
        "rank": item.get("semantic_rank"),
        "source_sample_id": source_sample_by_version.get(item.get("source_version_id")),
        "source_version_id": item.get("source_version_id"),
        "chunk_id": item.get("id"),
        "chunk_index": item.get("chunk_index"),
        "char_start": item.get("char_start"),
        "char_end": item.get("char_end"),
        "locator_status": item.get("locator_status"),
        "cosine_score": item.get("semantic_score"),
    }


def run_semantic_retrieval(
    output_path: Path,
    model_dir: Path,
    manifest_path: Path,
    expected_manifest_sha256: str,
) -> int:
    qa, source_data, fixture_hashes = load_and_validate_fixtures()
    manifest_summary, _files, _manifest_sha = validate_semantic_manifest(
        manifest_path, model_dir, expected_manifest_sha256
    )
    evidence = _new_semantic_evidence(qa, fixture_hashes, manifest_summary, output_path=output_path)
    evidence["execution"]["source_snapshot_before"] = _runtime_snapshot()
    json_create_exclusive(output_path, evidence)
    temp_base = named_temp_base()
    network_restore: Callable[[], None] | None = None
    network_attempts: list[dict[str, Any]] = []
    run_root: Path | None = None
    embedding_observer: _WindowEncodingObserver | None = None
    run_started = time.monotonic()
    try:
        temp_base.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="semantic-run-", dir=temp_base) as temp_name:
            run_root = Path(temp_name).resolve()
            if run_root.parent != temp_base.resolve():
                raise RuntimeError("semantic temporary root escaped its task directory")
            db_path = run_root / "isolated.sqlite3"
            objects_path = run_root / "source_objects"
            cache_root = run_root / "model-caches"
            if any(path.exists() for path in (db_path, objects_path, cache_root)):
                raise RuntimeError("semantic temporary database/object/cache path already exists")
            objects_path.mkdir()
            cache_root.mkdir()
            configure_semantic_isolated_environment(db_path, model_dir, cache_root)
            network_restore, network_attempts = install_offline_socket_guard()
            evidence["status"] = "running_offline_retrieval_only"
            evidence["execution"]["isolation"].update({
                "fresh_sqlite": True,
                "fresh_source_objects": True,
                "fresh_model_caches_under_temporary_root": True,
                "isolated_root_created_under_task_named_temp_base": True,
                "cleanup_status": "pending_temporary_directory_exit",
            })

            # Import only after the blank-key, local-model, offline, and path settings are active.
            from app.config import config
            from app.memory.database import init_db
            from app.memory import repository, embeddings
            from app.memory.repos import source_index_repo
            from app.services import knowledge, source_index
            from app.services.source_storage import persist_source

            secret_names = (
                "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY", "TAVILY_API_KEY",
                "OPEN_METEO_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY",
                "AZURE_OPENAI_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "LANGCHAIN_API_KEY",
                "LANGSMITH_API_KEY", "HF_TOKEN", "HUGGING_FACE_HUB_TOKEN",
            )
            if any(os.environ.get(name, "") for name in secret_names):
                raise RuntimeError("a provider or hub credential was not blanked")
            if config.DEEPSEEK_API_KEY or config.MOONSHOT_API_KEY or config.TAVILY_API_KEY:
                raise RuntimeError("app config exposed a non-empty provider credential")
            if Path(config.DATABASE_PATH).resolve() != db_path.resolve():
                raise RuntimeError("configured database path escaped the fresh temporary root")
            if Path(config.EMBEDDING_MODEL).resolve() != model_dir.resolve():
                raise RuntimeError("configured embedding path differs from the explicit local model directory")
            if str(config.EMBEDDING_PROVIDER).lower() == "ngram":
                raise RuntimeError("semantic retrieval refuses ngram fallback")
            init_db()

            import torch
            if torch.get_num_threads() > 4:
                torch.set_num_threads(4)
            if torch.get_num_interop_threads() > 4:
                torch.set_num_interop_threads(4)
            if torch.get_num_threads() > 4 or torch.get_num_interop_threads() > 4:
                raise RuntimeError("CPU thread limit of four could not be enforced")
            if torch.cuda.is_available():
                raise RuntimeError("CUDA is visible in the CPU-only semantic runner")
            runtime_environment = {
                "device": "cpu",
                "torch_num_threads": torch.get_num_threads(),
                "torch_num_interop_threads": torch.get_num_interop_threads(),
                "thread_limit": 4,
                "platform": sys.platform,
                "machine": __import__("platform").machine(),
                "logical_cpu_count": os.cpu_count(),
            }

            load_started = time.monotonic()
            model_record, load_error = embeddings._load_model_record()
            model_load_ms = round((time.monotonic() - load_started) * 1000, 3)
            if model_record is None:
                raise RuntimeError(f"explicit local model unavailable: {load_error or 'unknown error'}")
            model = model_record["model"]
            device = str(getattr(model, "device", "unknown")).lower()
            max_seq_length = int(getattr(model, "max_seq_length", 0) or 0)
            tokenizer = getattr(model, "tokenizer", None)
            if not device.startswith("cpu") or max_seq_length != SEMANTIC_MODEL_MAX_SEQ_LENGTH or tokenizer is None:
                raise RuntimeError("runtime CPU device, tokenizer, or max_seq_length differs from the manifest")
            tokenizer_observation = _tokenizer_contract(tokenizer)
            expected_window_policy, effective_model_prompt, tokenizer = _runtime_window_encoding_policy(model)
            policy_fingerprint = _assert_product_window_policy(embeddings, model, expected_window_policy)
            embedding_observer = _WindowEncodingObserver(
                model=model, tokenizer=tokenizer, prompt=effective_model_prompt,
                policy=expected_window_policy, policy_fingerprint=policy_fingerprint,
                source_index_repo=source_index_repo,
            )
            embedding_observer.patch(embeddings, "embed_texts_detailed", "embedding_api")
            embedding_observer.patch(source_index, "embed_texts_detailed", "source_index")
            warmup_started = time.monotonic()
            embedding_observer.call_context = {"origin": "semantic_retrieval_warmup"}
            warmup = embeddings.embed_texts_detailed(
                ["semantic retrieval offline warmup"], semantic_only=True, batch_size=1
            )
            embedding_observer.call_context = {}
            warmup_ms = round((time.monotonic() - warmup_started) * 1000, 3)
            space = warmup.get("space")
            if (
                not warmup.get("semantic_available")
                or warmup.get("backend") != "sentence_transformers_local"
                or not space
                or int(space.get("actual_dim") or 0) != SEMANTIC_MODEL_DIMENSION
                or space.get("verified_revision") is not None
                or not space.get("session_nonce")
                or space.get("preprocess_fingerprint") != policy_fingerprint
                or space.get("normalized") is not True
            ):
                raise RuntimeError("semantic-only warmup did not return the actual expected local embedding space")
            space_id = str(space["id"])
            evidence["runtime_embedding_space"] = {
                "backend": warmup.get("backend"),
                "provider": space.get("provider"),
                "model_reference": "explicit_local_model_directory",
                "verified_revision": None,
                "external_manifest_revision": manifest_summary["revision"],
                "session_nonce": space["session_nonce"],
                "embedding_space_id": space_id,
                "identity_fingerprint": space.get("identity_fingerprint"),
                "actual_dimension": int(space["actual_dim"]),
                "normalized": bool(space.get("normalized")),
                "preprocess_fingerprint": space.get("preprocess_fingerprint"),
                "actual_device": device,
                "actual_max_seq_length": max_seq_length,
                "encoding_policy": expected_window_policy,
                "encoding_policy_fingerprint": policy_fingerprint,
                "effective_prompt_sha256": expected_window_policy["default_prompt_sha256"],
                "query_prefix": "",
                "document_prefix": "",
            }
            evidence["execution"]["runtime_environment"] = runtime_environment | {
                "tokenizer_contract_probe": tokenizer_observation,
                "model_load_ms": model_load_ms,
                "model_warmup_ms": warmup_ms,
            }
            if not all(
                Path(os.environ[name]).resolve().is_relative_to(run_root)
                for name in ("HF_HOME", "HUGGINGFACE_HUB_CACHE", "TRANSFORMERS_CACHE",
                             "SENTENCE_TRANSFORMERS_HOME", "TORCH_HOME", "XDG_CACHE_HOME")
            ):
                raise RuntimeError("one or more model cache paths escaped the fresh temporary root")

            index_times: dict[str, dict[str, float]] = {}
            active_sample: list[str | None] = [None]
            original_ensure = source_index.ensure_source_index
            original_vectors = source_index.ensure_source_vector_index

            def timed_ensure(*args, **kwargs):
                started = time.monotonic()
                try:
                    return original_ensure(*args, **kwargs)
                finally:
                    key = active_sample[0]
                    if key is not None:
                        index_times.setdefault(key, {"index_ms": 0.0, "vectors_ms": 0.0})["index_ms"] += (time.monotonic() - started) * 1000

            def timed_vectors(*args, **kwargs):
                started = time.monotonic()
                version_id = args[0] if args else kwargs.get("version_id")
                if embedding_observer is None or not version_id:
                    raise RuntimeError("semantic vector index is missing its window-encoding observer")
                embedding_observer.begin_vector_indexing(str(version_id), active_sample[0])
                try:
                    return original_vectors(*args, **kwargs)
                finally:
                    try:
                        embedding_observer.finish_vector_indexing()
                    finally:
                        key = active_sample[0]
                        if key is not None:
                            index_times.setdefault(key, {"index_ms": 0.0, "vectors_ms": 0.0})["vectors_ms"] += (time.monotonic() - started) * 1000

            source_index.ensure_source_index = timed_ensure
            source_index.ensure_source_vector_index = timed_vectors
            versions: dict[str, dict[str, Any]] = {}
            source_texts: dict[str, str] = {}
            try:
                for sample in source_data["samples"]:
                    sample_id = sample["id"]
                    active_sample[0] = sample_id
                    persist_started = time.monotonic()
                    stored = persist_source(
                        source_type="text", source_name=f"qa-gold-v3:{sample_id}",
                        title=f"QA source {sample_id}", content=sample["source_text"],
                        raw=sample["source_text"].encode("utf-8"),
                        original_filename=f"{sample_id}.txt", mime_type="text/plain; charset=utf-8",
                        parse_status="ready",
                    )
                    persist_elapsed_ms = (time.monotonic() - persist_started) * 1000
                    version = stored["version"]
                    status = source_index.get_source_index_status(version["id"])
                    vectors = source_index.get_source_vector_status(version["id"])
                    if (
                        version.get("parse_status") != "ready"
                        or status.get("status") != "ready"
                        or not status.get("active_matches_current")
                        or status.get("semantic_status") != "ready"
                        or not status.get("semantic_available")
                        or not vectors.get("active_matches_current_lexical")
                        or vectors.get("active_embedding_space_id") != space_id
                        or not isinstance(vectors.get("expected_chunk_count"), int)
                        or vectors.get("expected_chunk_count") <= 0
                        or vectors.get("expected_chunk_count") != vectors.get("indexed_chunk_count")
                    ):
                        raise RuntimeError(f"source {sample_id} is not ready in the active semantic space")
                    persisted = repository.get_version(version["id"])
                    if not persisted or persisted.get("parsed_content") != sample["source_text"]:
                        raise RuntimeError(f"source {sample_id} differs from its frozen fixture text")
                    timings = index_times.get(sample_id, {"index_ms": 0.0, "vectors_ms": 0.0})
                    versions[sample_id] = {
                        "source_id": version["source_id"],
                        "source_version_id": version["id"],
                        "source_sha256": sha256_bytes(sample["source_text"].encode("utf-8")),
                        "parse_status": status.get("parse_status"),
                        "lexical_index_status": status.get("status"),
                        "lexical_backend": status.get("lexical_backend"),
                        "semantic_status": status.get("semantic_status"),
                        "semantic_embedding_space_id": vectors.get("active_embedding_space_id"),
                        "semantic_generation_id": vectors.get("active_generation_id"),
                        "expected_chunk_count": vectors.get("expected_chunk_count"),
                        "indexed_chunk_count": vectors.get("indexed_chunk_count"),
                        "persist_source_including_auto_index_elapsed_ms": round(persist_elapsed_ms, 3),
                        "ensure_source_index_observed_elapsed_ms": round(timings["index_ms"], 3),
                        "semantic_vector_index_subset_observed_elapsed_ms": round(timings["vectors_ms"], 3),
                    }
                    source_texts[version["id"]] = sample["source_text"]
                    evidence["execution"]["source_versions_by_sample_id"] = versions
                    json_write(output_path, evidence)
            finally:
                active_sample[0] = None
                source_index.ensure_source_index = original_ensure
                source_index.ensure_source_vector_index = original_vectors

            evidence["token_truncation_risk"] = _chunk_token_risk(
                source_index_repo, tokenizer, versions, max_seq_length, effective_model_prompt
            )
            if embedding_observer is None:
                raise RuntimeError("window-encoding observer was not active during source indexing")
            evidence["token_truncation_risk"]["observed_window_encoding"] = embedding_observer.indexing_summary()
            version_by_sample = {key: value["source_version_id"] for key, value in versions.items()}
            sample_by_version = {value: key for key, value in version_by_sample.items()}
            all_ids = [version_by_sample[sample["id"]] for sample in source_data["samples"]]
            total_gold = total_top5 = total_diagnostic_gold = total_diagnostic_top5 = 0
            question_context_hits = 0
            timings = evidence["execution"]["timings"]
            timings["model_load_ms"] = model_load_ms
            timings["model_warmup_ms"] = warmup_ms
            timings["source_persist_including_auto_index_ms"] = round(sum(item["persist_source_including_auto_index_elapsed_ms"] for item in versions.values()), 3)
            timings["semantic_vector_index_subset_observed_ms"] = round(sum(item["semantic_vector_index_subset_observed_elapsed_ms"] for item in versions.values()), 3)
            fixed_embedding_elapsed = fixed_scan_elapsed = full_scan_elapsed = context_elapsed = 0.0

            for query in qa["queries"]:
                effective = knowledge.knowledge_query(query["question"])
                query_embedding_started = time.monotonic()
                if embedding_observer is None:
                    raise RuntimeError("window-encoding observer was not active for a fixed-scope query")
                embedding_observer.call_context = {"fixture_query_id": query["id"], "origin": "fixed_scope_rank_query"}
                query_detail = embeddings.embed_texts_detailed([effective], semantic_only=True, batch_size=1)
                query_encoding_call_id = embedding_observer.calls[-1]["call_id"]
                embedding_observer.call_context = {}
                query_embedding_ms = round((time.monotonic() - query_embedding_started) * 1000, 3)
                query_space = query_detail.get("space")
                if (
                    not query_detail.get("semantic_available")
                    or query_detail.get("backend") != "sentence_transformers_local"
                    or not query_space or query_space.get("id") != space_id
                    or len(query_detail.get("vectors") or []) != 1
                    or len(query_detail["vectors"][0]) != SEMANTIC_MODEL_DIMENSION
                ):
                    raise RuntimeError(f"query {query['id']} did not encode in the active semantic space")
                vector = query_detail["vectors"][0]
                fixed_ids = [version_by_sample[sample_id] for sample_id in query["source_sample_ids"]]
                fixed_start = time.monotonic()
                fixed = _semantic_scope_search(
                    effective_query=effective, query_vector=vector, source_version_ids=fixed_ids,
                    source_sample_by_version=sample_by_version, embedding_space_id=space_id,
                    source_index=source_index, source_index_repo=source_index_repo,
                )
                fixed_ms = round((time.monotonic() - fixed_start) * 1000, 3)
                fixed_gold = _gold_span_ranks(query, fixed["ranked_chunks"], version_by_sample)
                fixed_embedding_elapsed += query_embedding_ms
                fixed_scan_elapsed += fixed_ms
                total_gold += fixed_gold["recall_at_5_count"]["denominator"]
                total_top5 += fixed_gold["recall_at_5_count"]["numerator"]

                diagnostic_start = time.monotonic()
                full = _semantic_scope_search(
                    effective_query=effective, query_vector=vector, source_version_ids=all_ids,
                    source_sample_by_version=sample_by_version, embedding_space_id=space_id,
                    source_index=source_index, source_index_repo=source_index_repo,
                )
                diagnostic_ms = round((time.monotonic() - diagnostic_start) * 1000, 3)
                diagnostic_gold = _gold_span_ranks(query, full["ranked_chunks"], version_by_sample)
                full_scan_elapsed += diagnostic_ms
                total_diagnostic_gold += diagnostic_gold["recall_at_5_count"]["denominator"]
                total_diagnostic_top5 += diagnostic_gold["recall_at_5_count"]["numerator"]

                if embedding_observer is None:
                    raise RuntimeError("window-encoding observer was not active for answer_question context capture")
                embedding_observer.call_context = {"fixture_query_id": query["id"], "origin": "answer_question_context"}
                captured = _capture_answer_question_context(
                    query, fixed_ids, knowledge=knowledge, source_index=source_index,
                    tokenizer=tokenizer, max_seq_length=max_seq_length, observer=embedding_observer,
                )
                embedding_observer.call_context = {}
                context_elapsed += captured["elapsed_ms"]
                product = captured["result"]
                context_text = captured["context"]
                actual_sources = [
                    {"title": item.get("title"), "source_id": item.get("source_id"),
                     "source_version_id": item.get("source_version_id"), "id": item.get("id"),
                     "locator": item.get("locator"), "context_excerpt": item.get("context_excerpt"),
                     "snippet": item.get("snippet")}
                    for item in product.get("sources", [])
                ]
                citation = _validate_actual_citations(
                    actual_sources, source_text_by_version=source_texts, allowed_version_ids=fixed_ids
                )
                returned = {item.get("source_version_id") for item in actual_sources if item.get("source_version_id")}
                unexpected = sorted(returned - set(fixed_ids))
                excerpts_bound = all(item.get("context_excerpt") in context_text for item in actual_sources)
                if unexpected or not excerpts_bound or citation.get("exact_slice_mismatch_count"):
                    raise RuntimeError(f"question {query['id']} failed fixed-scope/exact-context citation checks")
                question_context_hits += int(captured["semantic_candidate_entered_final_context"])
                result_record = {
                    "id": query["id"], "question": query["question"],
                    "query_identity": {
                        "raw_question_sha256": sha256_bytes(query["question"].encode("utf-8")),
                        "effective_product_query": effective,
                        "effective_product_query_sha256": fixed["effective_query_sha256"],
                    },
                    "fixed_scope": {
                        "source_sample_ids": query["source_sample_ids"],
                        "source_version_ids": fixed_ids,
                        "scope_semantics": "unchanged original 18-question source whitelist",
                    },
                    "semantic_only_retrieval_probe": {
                        "effective_product_query": effective,
                        "query_embedding_backend": query_detail.get("backend"),
                        "query_embedding_space_id": query_space.get("id"),
                        "query_embedding_elapsed_ms": query_embedding_ms,
                        "semantic_scan_elapsed_ms": fixed_ms,
                        "raw_question_sha256": sha256_bytes(query["question"].encode("utf-8")),
                        "effective_product_query_sha256": fixed["effective_query_sha256"],
                        "semantic_chunks_scanned": fixed["semantic_chunks_scanned"],
                        "same_space_coverage": fixed["coverage"],
                        "search_cap": fixed["search_cap"],
                        "scoring": fixed["scoring"],
                        "gold_span_targets": fixed_gold["targets"],
                        "recall_at_5": fixed_gold["recall_at_5"],
                        "recall_at_5_count": fixed_gold["recall_at_5_count"],
                        "top_10_candidates": [_compact_semantic_candidate(item, sample_by_version) for item in fixed["ranked_chunks"][:10]],
                    },
                    "answer_question_context_pipeline": {
                        "retrieval_queries": product.get("retrieval_queries"),
                        "elapsed_ms": captured["elapsed_ms"],
                        "final_llm_boundary": "capture-only ask_llm stub; no answer generated",
                        "provider_calls": 0,
                        "context_chars": len(context_text),
                        "context_sha256": sha256_bytes(context_text.encode("utf-8")),
                        "captured_final_context": captured["captured_final_context"],
                        "all_returned_versions_within_fixed_whitelist": not unexpected,
                        "all_returned_excerpts_present_in_final_context": excerpts_bound,
                        "semantic_candidate_chunk_version_pairs_in_final_context": captured["semantic_candidate_chunk_version_pairs_in_final_context"],
                        "semantic_candidate_chunks_entered_final_context_count": captured["semantic_candidate_chunks_entered_final_context_count"],
                        "semantic_candidate_entered_final_context": captured["semantic_candidate_entered_final_context"],
                        "subqueries": captured["subqueries"],
                        "embedding_encoding_call_ids": [query_encoding_call_id, *captured["embedding_encoding_call_ids"]],
                        "sources": actual_sources,
                        "citation_validation": citation,
                        "retrieval_diagnostics": product.get("retrieval_diagnostics"),
                    },
                    "query_tokenization": {
                        "raw_token_count_with_prompt_and_special_tokens": _token_length(tokenizer, effective_model_prompt + effective),
                        "body_token_count_without_prompt_or_special_tokens": len(_tokenize_without_truncation(tokenizer, effective, add_special_tokens=False)[0]),
                        "model_max_seq_length": max_seq_length,
                        "raw_input_exceeds_model_max_seq_length": _token_length(tokenizer, effective_model_prompt + effective) > max_seq_length,
                        "encoding_window_observation_call_id": query_encoding_call_id,
                        "prefix": "", "production_configuration_changed": False,
                    },
                    "status": "retrieval_diagnostic_only_no_answer_quality_verdict",
                }
                evidence["results"].append(result_record)
                evidence["full_library_diagnostic"].append({
                    "id": query["id"], "query": query["question"],
                    "scope": "separate all-12-source interference diagnostic, not original QA scope or 50k evidence",
                    "source_sample_ids": [sample["id"] for sample in source_data["samples"]],
                    "source_version_ids": all_ids,
                    "shared_query_embedding_elapsed_ms": query_embedding_ms,
                    "query_embedding_reused_from_fixed_scope": True,
                    "semantic_scan_elapsed_ms": diagnostic_ms,
                    "raw_question_sha256": sha256_bytes(query["question"].encode("utf-8")),
                    "effective_product_query_sha256": full["effective_query_sha256"],
                    "semantic_chunks_scanned": full["semantic_chunks_scanned"],
                    "same_space_coverage": full["coverage"], "search_cap": full["search_cap"],
                    "scoring": full["scoring"],
                    "gold_span_targets": diagnostic_gold["targets"],
                    "recall_at_5": diagnostic_gold["recall_at_5"],
                    "recall_at_5_count": diagnostic_gold["recall_at_5_count"],
                    "top_10_candidates": [_compact_semantic_candidate(item, sample_by_version) for item in full["ranked_chunks"][:10]],
                    "status": "diagnostic_only_not_a_phase_gate",
                })
                evidence["questions"][len(evidence["results"]) - 1]["status"] = result_record["status"]
                evidence["window_encoding_observations"] = embedding_observer.indexing_summary()
                timings["fixed_scope_query_embedding_ms"] = round(fixed_embedding_elapsed, 3)
                timings["fixed_scope_semantic_scan_ms"] = round(fixed_scan_elapsed, 3)
                timings["full_library_diagnostic_scan_ms"] = round(full_scan_elapsed, 3)
                timings["product_context_pipeline_ms"] = round(context_elapsed, 3)
                json_write(output_path, evidence)

            evidence["summary"] = {
                "question_count": len(evidence["results"]),
                "fixed_scope_gold_span_count": total_gold,
                "fixed_scope_gold_spans_covered_at_5": total_top5,
                "fixed_scope_micro_recall_at_5": total_top5 / total_gold if total_gold else None,
                "full_library_diagnostic_gold_span_count": total_diagnostic_gold,
                "full_library_diagnostic_gold_spans_covered_at_5": total_diagnostic_top5,
                "full_library_diagnostic_micro_recall_at_5": total_diagnostic_top5 / total_diagnostic_gold if total_diagnostic_gold else None,
                "questions_with_semantic_candidate_in_real_product_context": question_context_hits,
                "answer_quality_scored": False, "qa_pass_rate": None,
                "single_sample_p95_reported": False, "50k_scale_claim": False,
            }
            evidence["execution"]["timings"].update(timings)
            evidence["execution"]["offline_policy"]["blocked_external_attempts"] = network_attempts
            evidence["status"] = (
                "blocked_unexpected_external_network_attempt" if network_attempts
                else "semantic_retrieval_finalization_pending"
            )
            if network_attempts:
                evidence["issues"].append("The socket guard blocked external network activity; this run is not a pure offline retrieval measurement.")
            evidence["run_elapsed_seconds"] = round(time.monotonic() - run_started, 3)
            evidence["finished_at_utc"] = utc_now()
            json_write(output_path, evidence)
    except Exception as exc:
        original_traceback = traceback.format_exc()
        print(original_traceback, file=sys.stderr, flush=True)
        evidence["status"] = "semantic_retrieval_runner_failed"
        evidence["issues"].append({
            "error_type": type(exc).__name__,
            "message": str(exc)[:500],
            "traceback": original_traceback,
        })
        evidence["finished_at_utc"] = utc_now()
        evidence["execution"]["offline_policy"]["blocked_external_attempts"] = network_attempts
        try:
            json_write(output_path, evidence)
        except Exception as persist_exc:
            persist_traceback = traceback.format_exc()
            print(
                f"[semantic-evidence-persist-failed] original_error={type(exc).__name__}: {exc}; "
                f"persist_error={type(persist_exc).__name__}: {persist_exc}",
                file=sys.stderr,
                flush=True,
            )
            print(persist_traceback, file=sys.stderr, flush=True)
        return 2
    finally:
        if embedding_observer is not None:
            evidence["window_encoding_observations"] = embedding_observer.indexing_summary()
            embedding_observer.restore()
        if network_restore is not None:
            network_restore()
        if evidence["execution"]["isolation"]["cleanup_status"] == "pending_temporary_directory_exit":
            isolation = evidence["execution"]["isolation"]
            root_absent = False
            if run_root is not None:
                try:
                    run_root.lstat()
                except FileNotFoundError:
                    root_absent = True
                except OSError as cleanup_check_error:
                    evidence["issues"].append({
                        "temporary_root_check_error": type(cleanup_check_error).__name__,
                        "message": "Could not confirm whether the temporary root remains.",
                    })
            isolation["temporary_root_absent_after_context_exit"] = root_absent
            if root_absent:
                isolation["cleanup_status"] = "temporary_directory_confirmed_absent"
            else:
                isolation["cleanup_status"] = "cleanup_unconfirmed_temporary_root_remains_or_unobserved"
                message = "The temporary root was not confirmed absent after TemporaryDirectory exit; no cleanup retry or deletion was attempted."
                if evidence["status"] == "semantic_retrieval_finalization_pending":
                    evidence["status"] = "partial_cleanup_unconfirmed"
                evidence["issues"].append(message)
        try:
            snapshot_after = _runtime_snapshot()
            evidence["execution"]["source_snapshot_after"] = snapshot_after
            snapshot_before = evidence["execution"].get("source_snapshot_before")
            snapshot_unchanged = snapshot_before == snapshot_after
            evidence["execution"]["source_snapshot_unchanged"] = snapshot_unchanged
            if not snapshot_unchanged:
                evidence["issues"].append("HEAD or a bound source/dependency hash changed during the run.")
                if evidence["status"] == "semantic_retrieval_finalization_pending":
                    evidence["status"] = "source_snapshot_changed_during_run"
        except Exception as snapshot_error:
            evidence["execution"]["source_snapshot_unchanged"] = False
            evidence["issues"].append({
                "source_snapshot_after_error": type(snapshot_error).__name__,
                "message": str(snapshot_error)[:300],
            })
            if evidence["status"] == "semantic_retrieval_finalization_pending":
                evidence["status"] = "source_snapshot_after_unavailable"
        if evidence["status"] == "semantic_retrieval_finalization_pending":
            evidence["status"] = "completed_retrieval_diagnostic_no_qa_verdict"
        if evidence["finished_at_utc"] is not None:
            try:
                json_write(output_path, evidence)
            except Exception as final_write_exc:
                final_traceback = traceback.format_exc()
                evidence["status"] = "semantic_evidence_persistence_failed"
                evidence["issues"].append({
                    "final_evidence_write_error": type(final_write_exc).__name__,
                    "message": str(final_write_exc)[:500],
                    "traceback": final_traceback,
                })
                print(
                    f"[semantic-evidence-final-write-failed] {type(final_write_exc).__name__}: {final_write_exc}",
                    file=sys.stderr,
                    flush=True,
                )
                print(final_traceback, file=sys.stderr, flush=True)
    return 0 if evidence["status"] == "completed_retrieval_diagnostic_no_qa_verdict" else 2


def preflight(output_path: Path, requested_question_ids: list[str] | None = None) -> dict[str, Any]:
    qa, _source, hashes = load_and_validate_fixtures()
    qa, selection = select_qa_questions(qa, requested_question_ids)
    base = named_temp_base()
    # No database or object directory is created by this preflight. The isolated
    # path is set before the app's dotenv-backed configuration is imported.
    config_result = _isolated_config(base / f"preflight-{uuid4().hex}" / "isolated.sqlite3")
    return {
        "phase": "preflight",
        "evidence_output_path": str(output_path.relative_to(ROOT)),
        "fixture_hashes": hashes,
        "question_count": len(qa["queries"]),
        "question_selection": selection,
        **config_result,
    }


def prepare_pending_evidence(
    output_path: Path,
    requested_question_ids: list[str] | None = None,
) -> dict[str, Any]:
    """Write the reviewable pending table without importing app code."""
    qa, _source, hashes = load_and_validate_fixtures()
    qa, selection = select_qa_questions(qa, requested_question_ids)
    evidence = _new_evidence(qa, hashes, selection)
    evidence["status"] = "prepared_pending_preflight_and_model_calls"
    evidence["execution"]["configuration"] = {
        "status": "not_checked_yet",
        "no_model_request_made": True,
    }
    evidence["execution"]["isolation"]["cleanup_status"] = "not_started"
    json_create_exclusive(output_path, evidence)
    return {
        "prepared_evidence_path": str(output_path.relative_to(ROOT)),
        "question_count": len(evidence["questions"]),
        "pending_count": sum(item["status"] == "pending" for item in evidence["questions"]),
        "question_selection": selection,
        "fixture_hashes": hashes,
        "model_requests_made": 0,
    }


def _safe_message(message: Any) -> dict[str, str]:
    content = getattr(message, "content", "")
    if not isinstance(content, str):
        content = json.dumps(content, ensure_ascii=False, default=str)
    role = getattr(message, "type", None) or getattr(message, "role", None) or type(message).__name__
    return {"role": str(role), "content": content}


def _safe_usage(response: Any) -> dict[str, int] | None:
    usage = getattr(response, "usage_metadata", None)
    if not isinstance(usage, dict):
        response_metadata = getattr(response, "response_metadata", None)
        usage = response_metadata.get("token_usage") if isinstance(response_metadata, dict) else None
    if not isinstance(usage, dict):
        return None
    result: dict[str, int] = {}
    aliases = {
        "input_tokens": ("input_tokens", "prompt_tokens"),
        "output_tokens": ("output_tokens", "completion_tokens"),
        "total_tokens": ("total_tokens",),
    }
    for target, keys in aliases.items():
        for key in keys:
            value = usage.get(key)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                result[target] = int(value)
                break
    return result or None


def _safe_status_code(exc: BaseException) -> int | None:
    value = getattr(exc, "status_code", None)
    if value is None:
        response = getattr(exc, "response", None)
        value = getattr(response, "status_code", None)
    return int(value) if isinstance(value, int) and 100 <= value <= 599 else None


def _question_record(query: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": query["id"],
        "category": query["category"],
        "question": query["question"],
        "source_sample_ids": query["source_sample_ids"],
        "answerability": query["answerability"],
        "must_answer_claims": query.get("must_answer_claims", []),
        "forbidden_inferences": query.get("forbidden_inferences", []),
        "gold_evidence": query.get("evidence", []),
        "status": "pending",
    }


def _new_evidence(
    qa: dict[str, Any],
    hashes: dict[str, str],
    selection: dict[str, Any],
) -> dict[str, Any]:
    return {
        "schema_version": "source-scope-qa-deepseek-evidence/v1",
        "run_id": uuid4().hex,
        "started_at_utc": utc_now(),
        "finished_at_utc": None,
        "status": "preparing",
        "purpose": "Raw outputs for independent human review; no model-quality approval or score.",
        "candidate_annotation_status": qa.get("annotation_status"),
        "candidate_precheck": {
            "status": "main_approved_after_independent_precheck",
            "finding": "Independent review checked the 18 IDs, source SHA-256 values, quote/codepoint spans, and source allowlists; no new gold blocker was reported. This is not model evaluation.",
        },
        "model_quality": "pending_independent_human_review",
        "scale_baseline_preserved": True,
        "frozen_fixture_hashes": hashes,
        "question_selection": selection,
        "summary": _run_summary(selection, responses_received=0),
        "execution": {
            "retrieval": "real product source persistence, lexical indexing, fixed-version retrieval, and answer_question context assembly; semantic retrieval is intentionally disabled with ngram embeddings.",
            "answering": "real DeepSeek provider invocation through the product ask_llm/invoke_safe path; no local answer may be counted as a model answer.",
            "transport_policy": {
                "allowed_scheme": "https",
                "allowed_host": "api.deepseek.com",
                "provider_retry_limit": 1,
                "attempts_observed_at_httpx_send": [],
            },
            "isolation": {
                "fresh_sqlite": False,
                "fresh_source_objects": False,
                "isolated_root_created_under_task_named_temp_base": False,
                "cleanup_status": "not_started",
            },
            "configuration": None,
            "source_versions_by_sample_id": {},
            "product_source_sha256": {},
            "system_prompt_sha256": None,
            "context_policy": "Only the fixed source sample IDs whitelisted by each query are passed as explicit fixed source_version_ids. The six scale queries and QA claims are not sent to the model.",
            "temperature": 0.2,
        },
        "questions": [
            {
                "id": query["id"],
                "category": query["category"],
                "question": query["question"],
                "source_sample_ids": query["source_sample_ids"],
                "status": "pending",
            }
            for query in qa["queries"]
        ],
        "results": [],
        "issues": [],
    }


def _run_summary(
    selection: dict[str, Any],
    *,
    responses_received: int,
) -> dict[str, Any]:
    selected_count = int(selection["selected_question_count"])
    full_count = int(selection["full_question_count"])
    is_partial_selection = bool(selection["is_partial"])
    return {
        "selected_question_ids": list(selection["selected_question_ids"]),
        "full_question_ids": list(selection["full_question_ids"]),
        "selected_question_denominator": selected_count,
        "full_fixture_question_denominator": full_count,
        "responses_received": responses_received,
        "response_denominator": selected_count,
        "partial_selection": is_partial_selection,
        "full_fixture_completed": not is_partial_selection and responses_received == full_count,
        "answer_quality_scored": False,
        "quality_verdict": "not_scored_pending_independent_review",
        "not_a_quality_pass": True,
    }


def _evaluation_summary(evidence: dict[str, Any], *, semantic_mode: bool) -> dict[str, Any]:
    selection = evidence["question_selection"]
    results = evidence["results"]
    responses_received = sum(
        bool(item.get("llm_call", {}).get("response_received"))
        for item in results
    )
    summary = _run_summary(selection, responses_received=responses_received)
    summary.update({
        "model_invoked_question_count": sum(
            bool(item.get("llm_call", {}).get("invoked"))
            for item in results
        ),
        "deepseek_httpx_attempts_observed": len(
            evidence["execution"]["transport_policy"]["attempts_observed_at_httpx_send"]
        ),
    })
    if semantic_mode:
        summary.update({
            "fixed_question_count": int(selection["selected_question_count"]),
            "questions_with_semantic_candidate_in_actual_captured_context": sum(
                bool((item.get("semantic_retrieval_observation") or {}).get("semantic_candidate_in_actual_captured_context"))
                for item in results
            ),
        })
    return summary


def run_evaluation(
    output_path: Path,
    *,
    requested_question_ids: list[str] | None = None,
    semantic_model_dir: Path | None = None,
    semantic_manifest_path: Path | None = None,
    semantic_manifest_sha256: str | None = None,
) -> int:
    semantic_mode = any((semantic_model_dir, semantic_manifest_path, semantic_manifest_sha256))
    qa, source_data, hashes = load_and_validate_fixtures()
    qa, selection = select_qa_questions(qa, requested_question_ids)
    semantic_manifest_summary: dict[str, Any] | None = None
    if semantic_mode:
        if not all((semantic_model_dir, semantic_manifest_path, semantic_manifest_sha256)):
            raise ValueError("semantic answer mode requires the model directory, manifest, and manifest SHA-256")
        semantic_manifest_summary, _manifest_files, _manifest_sha = validate_semantic_manifest(
            semantic_manifest_path,
            semantic_model_dir,
            semantic_manifest_sha256,
        )
    evidence = _new_evidence(qa, hashes, selection)
    if semantic_mode:
        evidence["execution"]["retrieval"] = (
            "real product source persistence, local semantic indexing, fixed-version retrieval, "
            "and answer_question context assembly; no retrieval replay or mock answer path."
        )
        evidence["execution"]["semantic_model_artifact"] = semantic_manifest_summary
        evidence["execution"]["semantic_runtime"] = None
        evidence["execution"]["semantic_model_network_guard"] = {
            "phase": "model_load_and_source_indexing_only",
            "blocked_external_attempts": [],
            "restored_before_deepseek_sdk_calls": False,
        }
        evidence["execution"]["answer_quality_scored"] = False
        evidence["execution"]["quality_verdict"] = "not_scored_waiting_for_independent_review"
        evidence["execution"]["source_snapshot_before"] = _runtime_snapshot()
        evidence["execution"]["runner_sha256"] = sha256_file(ROOT / "tests" / "run_source_scope_qa_eval.py")
        evidence["execution"]["answering"] = (
            "real product answer_question through the normal DeepSeek invoke_safe path and official HTTPX SDK; "
            "system/human prompts, model response, usage, and sanitized transport are captured; no answer stub"
        )
    json_create_exclusive(output_path, evidence)
    base = named_temp_base()
    base.mkdir(parents=True, exist_ok=True)
    run_root: Path | None = None
    semantic_network_restore: Callable[[], None] | None = None
    semantic_network_attempts: list[dict[str, Any]] = []
    embedding_observer: _WindowEncodingObserver | None = None
    final_write_failed = False
    snapshot_ready_for_success = not semantic_mode

    try:
        with tempfile.TemporaryDirectory(prefix="run-", dir=base) as temporary_root:
            run_root = Path(temporary_root).resolve()
            base_resolved = base.resolve()
            if run_root.parent != base_resolved or not run_root.name.startswith("run-"):
                raise RuntimeError("isolated root failed task-named temp-base validation")
            database_path = run_root / "isolated.sqlite3"
            objects_path = run_root / "source_objects"
            semantic_cache_root: Path | None = None
            if semantic_mode:
                semantic_cache_root = run_root / "model-caches"
                if semantic_cache_root.exists():
                    raise RuntimeError("isolated semantic model cache path unexpectedly exists")
                semantic_cache_root.mkdir()
                configure_semantic_answer_environment(
                    database_path,
                    semantic_model_dir,
                    semantic_cache_root,
                )
                semantic_network_restore, semantic_network_attempts = install_offline_socket_guard()
                evidence["execution"]["isolation"]["fresh_model_caches_under_temporary_root"] = True
                evidence["execution"]["isolation"]["semantic_cache_root_created_under_task_named_temp_base"] = True
            else:
                configure_isolated_environment(database_path)

            # App imports happen only after the database/object paths and all
            # non-DeepSeek, search, weather, and semantic routes are isolated.
            from app.config import config
            from app.memory.database import init_db
            from app.memory import embeddings, repository
            from app.memory.repos import source_index_repo
            from app.services import knowledge, source_index
            from app.services.model_profiles import active_model_configuration
            from app.services.source_index import get_source_index_status, get_source_vector_status
            from app.services.source_storage import persist_source

            provider, model, active_key, endpoint = active_model_configuration()
            configuration = {
                "deepseek_credential_present": bool(config.DEEPSEEK_API_KEY),
                "active_credential_present": bool(active_key),
                "active_provider": provider if provider in {"deepseek", "moonshot", "openai_compatible"} else "other",
                "active_model": model if isinstance(model, str) and len(model) <= 100 else "unreported",
                "official_base_url": OFFICIAL_DEEPSEEK_BASE_URL,
                "active_endpoint_is_official_default": endpoint is None and _is_official_deepseek_url(config.DEEPSEEK_BASE_URL),
                "embedding_provider": str(config.EMBEDDING_PROVIDER),
                "embedding_model_reference": "explicit local artifact from reviewed manifest" if semantic_mode else "ngram disabled semantic for lexical run",
            }
            if not configuration["deepseek_credential_present"]:
                evidence["status"] = "blocked_missing_deepseek_configuration"
                evidence["execution"]["configuration"] = configuration
                evidence["execution"]["isolation"].update({
                    "isolated_root_created_under_task_named_temp_base": True,
                    "fresh_sqlite": False,
                    "fresh_source_objects": False,
                    "cleanup_status": "temporary_root_cleaned_after_missing_credential_preflight",
                })
                for record in evidence["questions"]:
                    record["status"] = "not_attempted_missing_deepseek_credential"
                evidence["finished_at_utc"] = utc_now()
                evidence["issues"].append("The standard app dotenv-backed runtime configuration did not provide a DeepSeek credential; no model request was made.")
                json_write(output_path, evidence)
                return 2
            if (
                provider != "deepseek"
                or not isinstance(model, str)
                or not model.strip()
                or endpoint is not None
                or not _is_official_deepseek_url(config.DEEPSEEK_BASE_URL)
            ):
                evidence["status"] = "blocked_nonofficial_or_non_deepseek_active_route"
                evidence["execution"]["configuration"] = configuration
                for record in evidence["questions"]:
                    record["status"] = "not_attempted_active_route_not_deepseek_official_default"
                evidence["finished_at_utc"] = utc_now()
                evidence["issues"].append("The isolated active model route did not resolve to the configured official DeepSeek default; no request was made.")
                json_write(output_path, evidence)
                return 2

            if database_path.exists() or objects_path.exists():
                raise RuntimeError("isolated database or source_objects path unexpectedly exists before initialization")
            objects_path.mkdir(parents=True, exist_ok=False)
            init_db()
            if Path(config.DATABASE_PATH).resolve() != database_path.resolve():
                raise RuntimeError("app database path escaped the isolated temporary root")

            semantic_space_id: str | None = None
            semantic_tokenizer: Any = None
            semantic_max_seq_length: int | None = None
            if semantic_mode:
                if Path(config.EMBEDDING_MODEL).resolve() != semantic_model_dir.resolve():
                    raise RuntimeError("configured embedding path differs from the explicit local model directory")
                if str(config.EMBEDDING_PROVIDER).lower() != "sentence_transformers_local":
                    raise RuntimeError("semantic answer mode did not select the local sentence-transformers provider")
                non_deepseek_secret_names = (
                    "MOONSHOT_API_KEY", "MODEL_VAULT_KEY", "TAVILY_API_KEY", "OPEN_METEO_API_KEY",
                    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "AZURE_OPENAI_API_KEY",
                    "OPENAI_COMPATIBLE_API_KEY", "LANGCHAIN_API_KEY", "LANGSMITH_API_KEY",
                    "HF_TOKEN", "HUGGING_FACE_HUB_TOKEN",
                )
                if any(os.environ.get(name, "") for name in non_deepseek_secret_names):
                    raise RuntimeError("a non-DeepSeek provider or hub credential was not blanked")
                import torch
                if torch.get_num_threads() > 4:
                    torch.set_num_threads(4)
                if torch.get_num_interop_threads() > 4:
                    torch.set_num_interop_threads(4)
                if torch.get_num_threads() > 4 or torch.get_num_interop_threads() > 4:
                    raise RuntimeError("CPU thread limit of four could not be enforced")
                if torch.cuda.is_available():
                    raise RuntimeError("CUDA is visible in semantic answer mode")
                model_load_started = time.monotonic()
                model_record, model_load_error = embeddings._load_model_record()
                model_load_ms = round((time.monotonic() - model_load_started) * 1000, 3)
                if model_record is None:
                    raise RuntimeError(f"explicit local model unavailable: {model_load_error or 'unknown error'}")
                semantic_encoder = model_record["model"]
                model_device = str(getattr(semantic_encoder, "device", "unknown")).lower()
                semantic_max_seq_length = int(getattr(semantic_encoder, "max_seq_length", 0) or 0)
                semantic_tokenizer = getattr(semantic_encoder, "tokenizer", None)
                if (
                    not model_device.startswith("cpu")
                    or semantic_max_seq_length != SEMANTIC_MODEL_MAX_SEQ_LENGTH
                    or semantic_tokenizer is None
                ):
                    raise RuntimeError("runtime CPU device, tokenizer, or max_seq_length differs from the manifest")
                expected_window_policy, effective_model_prompt, semantic_tokenizer = _runtime_window_encoding_policy(semantic_encoder)
                policy_fingerprint = _assert_product_window_policy(embeddings, semantic_encoder, expected_window_policy)
                embedding_observer = _WindowEncodingObserver(
                    model=semantic_encoder, tokenizer=semantic_tokenizer, prompt=effective_model_prompt,
                    policy=expected_window_policy, policy_fingerprint=policy_fingerprint,
                    source_index_repo=source_index_repo,
                )
                embedding_observer.patch(embeddings, "embed_texts_detailed", "embedding_api")
                embedding_observer.patch(source_index, "embed_texts_detailed", "source_index")
                warmup_started = time.monotonic()
                embedding_observer.call_context = {"origin": "semantic_answer_warmup"}
                warmup = embeddings.embed_texts_detailed(
                    ["semantic answer run offline warmup"], semantic_only=True, batch_size=1
                )
                embedding_observer.call_context = {}
                model_warmup_ms = round((time.monotonic() - warmup_started) * 1000, 3)
                space = warmup.get("space")
                if (
                    not warmup.get("semantic_available")
                    or warmup.get("backend") != "sentence_transformers_local"
                    or not space
                    or int(space.get("actual_dim") or 0) != SEMANTIC_MODEL_DIMENSION
                    or space.get("verified_revision") is not None
                    or not space.get("session_nonce")
                    or not space.get("id")
                    or space.get("preprocess_fingerprint") != policy_fingerprint
                    or space.get("normalized") is not True
                ):
                    raise RuntimeError("semantic-only warmup did not return the expected local embedding space")
                semantic_space_id = str(space["id"])
                evidence["execution"]["semantic_runtime"] = {
                    "backend": warmup.get("backend"),
                    "provider": space.get("provider"),
                    "model_reference": "explicit_local_model_directory",
                    "external_manifest_repo_id": semantic_manifest_summary["repo_id"],
                    "external_manifest_revision": semantic_manifest_summary["revision"],
                    "external_manifest_sha256": semantic_manifest_summary["manifest_sha256"],
                    "external_artifact_tree_sha256": semantic_manifest_summary["artifact_tree_sha256"],
                    "verified_revision": None,
                    "session_nonce": space["session_nonce"],
                    "embedding_space_id": semantic_space_id,
                    "identity_fingerprint": space.get("identity_fingerprint"),
                    "actual_dimension": int(space["actual_dim"]),
                    "actual_device": model_device,
                    "actual_max_seq_length": semantic_max_seq_length,
                    "encoding_policy": expected_window_policy,
                    "encoding_policy_fingerprint": policy_fingerprint,
                    "effective_prompt_sha256": expected_window_policy["default_prompt_sha256"],
                    "tokenizer_contract_probe": _tokenizer_contract(semantic_tokenizer),
                    "torch_num_threads": torch.get_num_threads(),
                    "torch_num_interop_threads": torch.get_num_interop_threads(),
                    "thread_limit": 4,
                    "normalized": bool(space.get("normalized")),
                    "preprocess_fingerprint": space.get("preprocess_fingerprint"),
                    "query_prefix": "",
                    "document_prefix": "",
                    "model_load_ms": model_load_ms,
                    "model_warmup_ms": model_warmup_ms,
                }
                evidence["execution"]["semantic_model_network_guard"]["blocked_external_attempts"] = semantic_network_attempts
                if semantic_cache_root is None or not all(
                    Path(os.environ[name]).resolve().is_relative_to(run_root)
                    for name in (
                        "HF_HOME", "HUGGINGFACE_HUB_CACHE", "TRANSFORMERS_CACHE",
                        "SENTENCE_TRANSFORMERS_HOME", "TORCH_HOME", "XDG_CACHE_HOME",
                    )
                ):
                    raise RuntimeError("one or more semantic model cache paths escaped the fresh temporary root")

            evidence["status"] = "running"
            evidence["execution"]["configuration"] = configuration
            evidence["execution"]["isolation"].update({
                "isolated_root_created_under_task_named_temp_base": True,
                "fresh_sqlite": True,
                "fresh_source_objects": True,
                "cleanup_status": "pending_temporary_directory_exit",
            })
            evidence["execution"]["product_source_sha256"] = {
                "app/services/knowledge.py": sha256_file(ROOT / "app" / "services" / "knowledge.py"),
                "app/services/llm.py": sha256_file(ROOT / "app" / "services" / "llm.py"),
                "app/services/source_storage.py": sha256_file(ROOT / "app" / "services" / "source_storage.py"),
                "app/services/source_index.py": sha256_file(ROOT / "app" / "services" / "source_index.py"),
            }
            evidence["execution"]["system_prompt_sha256"] = sha256_bytes(knowledge._ASK_SYSTEM.encode("utf-8"))

            versions_by_sample: dict[str, dict[str, Any]] = {}
            source_text_by_version: dict[str, str] = {}
            source_index_elapsed_by_sample: dict[str, float] = {}
            active_sample_id: list[str | None] = [None]
            if semantic_mode:
                if embedding_observer is None:
                    raise RuntimeError("semantic answer mode lacks the window-encoding observer")
                original_ensure_vectors = source_index.ensure_source_vector_index
                def observed_ensure_vectors(version_id, *args, **kwargs):
                    embedding_observer.begin_vector_indexing(str(version_id), active_sample_id[0])
                    try:
                        return original_ensure_vectors(version_id, *args, **kwargs)
                    finally:
                        embedding_observer.finish_vector_indexing()
                embedding_observer.replace_attribute(source_index, "ensure_source_vector_index", observed_ensure_vectors)
            for sample in source_data["samples"]:
                persist_started = time.monotonic()
                active_sample_id[0] = sample["id"]
                try:
                    stored = persist_source(
                    source_type="text",
                    source_name=f"qa-gold-v3:{sample['id']}",
                    title=f"QA source {sample['id']}",
                    content=sample["source_text"],
                    raw=sample["source_text"].encode("utf-8"),
                    original_filename=f"{sample['id']}.txt",
                    mime_type="text/plain; charset=utf-8",
                    parse_status="ready",
                    )
                finally:
                    active_sample_id[0] = None
                persist_elapsed_ms = round((time.monotonic() - persist_started) * 1000, 3)
                version = stored["version"]
                if version.get("parse_status") != "ready":
                    raise RuntimeError(f"source {sample['id']} did not persist as ready")
                index_status = get_source_index_status(version["id"])
                if index_status.get("status") != "ready" or not index_status.get("active_matches_current"):
                    raise RuntimeError(f"source {sample['id']} did not obtain a ready lexical index")
                reloaded = repository.get_version(version["id"])
                if not reloaded or reloaded.get("parsed_content") != sample["source_text"]:
                    raise RuntimeError(f"source {sample['id']} persisted text did not match the fixed fixture")
                vector_status = get_source_vector_status(version["id"]) if semantic_mode else {}
                if semantic_mode and (
                    index_status.get("semantic_status") != "ready"
                    or not index_status.get("semantic_available")
                    or not vector_status.get("active_matches_current_lexical")
                    or vector_status.get("active_embedding_space_id") != semantic_space_id
                    or not isinstance(vector_status.get("expected_chunk_count"), int)
                    or vector_status.get("expected_chunk_count", 0) <= 0
                    or vector_status.get("expected_chunk_count") != vector_status.get("indexed_chunk_count")
                ):
                    raise RuntimeError(f"source {sample['id']} semantic vector index is not ready in the active space")
                versions_by_sample[sample["id"]] = {
                    "source_id": version["source_id"],
                    "source_version_id": version["id"],
                    "version_number": version["version_number"],
                    "source_sha256": hashlib.sha256(sample["source_text"].encode("utf-8")).hexdigest(),
                    "parse_status": index_status.get("parse_status"),
                    "lexical_index_status": index_status.get("status"),
                    "lexical_backend": index_status.get("lexical_backend"),
                    "semantic_available": index_status.get("semantic_available"),
                    "semantic_status": index_status.get("semantic_status") if semantic_mode else None,
                    "semantic_embedding_space_id": vector_status.get("active_embedding_space_id") if semantic_mode else None,
                    "semantic_generation_id": vector_status.get("active_generation_id") if semantic_mode else None,
                    "expected_chunk_count": vector_status.get("expected_chunk_count") if semantic_mode else None,
                    "indexed_chunk_count": vector_status.get("indexed_chunk_count") if semantic_mode else None,
                    "persist_source_including_auto_index_elapsed_ms": persist_elapsed_ms,
                    "object_key": version.get("object_key"),
                }
                source_index_elapsed_by_sample[sample["id"]] = persist_elapsed_ms
                source_text_by_version[version["id"]] = sample["source_text"]
            evidence["execution"]["source_versions_by_sample_id"] = versions_by_sample
            if semantic_mode:
                evidence["execution"]["timings"] = {
                    "source_persist_including_auto_index_elapsed_ms": round(sum(source_index_elapsed_by_sample.values()), 3),
                    "source_persist_including_auto_index_elapsed_ms_by_sample_id": source_index_elapsed_by_sample,
                    "source_timing_boundary": "persist_source full elapsed time, including its automatic lexical and semantic indexing; no overlapping substage sums",
                }
                evidence["execution"]["token_truncation_risk"] = _chunk_token_risk(
                    source_index_repo,
                    semantic_tokenizer,
                    versions_by_sample,
                    semantic_max_seq_length,
                    effective_model_prompt,
                )
                if embedding_observer is None:
                    raise RuntimeError("window-encoding observer was not active during semantic indexing")
                evidence["execution"]["token_truncation_risk"]["observed_window_encoding"] = embedding_observer.indexing_summary()
                if semantic_network_attempts:
                    evidence["execution"]["semantic_model_network_guard"]["blocked_external_attempts"] = semantic_network_attempts
                    raise RuntimeError("socket guard blocked external activity during local model loading or source indexing")
                if semantic_network_restore is None:
                    raise RuntimeError("semantic model network guard was not active through source indexing")
                semantic_network_restore()
                semantic_network_restore = None
                if os.environ.get("HF_HUB_OFFLINE") != "1" or os.environ.get("TRANSFORMERS_OFFLINE") != "1":
                    raise RuntimeError("Hugging Face offline flags changed before the answer phase")
                evidence["execution"]["semantic_model_network_guard"].update({
                    "restored_before_deepseek_sdk_calls": True,
                    "restored_after_source_indexing": True,
                    "huggingface_offline_flags_remain_enabled_for_answer_phase": True,
                    "blocked_external_attempts": semantic_network_attempts,
                })
            json_write(output_path, evidence)

            # Guard every actual HTTPX send. It records only sanitized request
            # host/path/method/status; headers, query strings, and keys are never
            # read or written. The original transport is called unchanged.
            import httpx

            transport_attempts: list[dict[str, Any]] = []
            original_send = httpx.Client.send
            original_detailed_search = source_index.search_source_index_chunks_detailed
            active_semantic_searches: list[dict[str, Any]] = []
            active_semantic_scope: set[str] = set()

            def observing_semantic_search(search_query, *args, **kwargs):
                started = time.monotonic()
                first_call = len(embedding_observer.calls) if semantic_mode and embedding_observer is not None else 0
                if semantic_mode and embedding_observer is not None:
                    embedding_observer.call_context = {
                        "origin": "semantic_answer_question_search",
                        "raw_query_sha256": sha256_bytes(str(search_query).encode("utf-8")),
                    }
                result = original_detailed_search(search_query, *args, **kwargs)
                encoding_call_ids = [
                    call["call_id"] for call in (embedding_observer.calls[first_call:] if embedding_observer else [])
                    if call["channel"] == "source_index"
                ]
                if semantic_mode and embedding_observer is not None:
                    embedding_observer.call_context = {}
                diagnostics = dict(result.get("diagnostics") or {})
                items = list(result.get("items") or [])
                scope_ids = kwargs.get("source_version_ids")
                allowed_ids = set(scope_ids or [])
                unexpected = sorted({
                    str(item.get("source_version_id"))
                    for item in items
                    if item.get("source_version_id") and str(item.get("source_version_id")) not in allowed_ids
                }) if scope_ids is not None else []
                active_semantic_searches.append({
                    "query": search_query,
                    "query_sha256": sha256_bytes(str(search_query).encode("utf-8")),
                    "effective_product_query": knowledge.knowledge_query(str(search_query)) if semantic_mode else None,
                    "query_token_count_with_special_tokens": (
                        _token_length(semantic_tokenizer, knowledge.knowledge_query(str(search_query)))
                        if semantic_mode and semantic_tokenizer is not None else None
                    ),
                    "query_would_exceed_model_max_seq_length": (
                        _token_length(semantic_tokenizer, knowledge.knowledge_query(str(search_query))) > semantic_max_seq_length
                        if semantic_mode and semantic_tokenizer is not None and semantic_max_seq_length is not None else None
                    ),
                    "elapsed_ms": round((time.monotonic() - started) * 1000, 3),
                    "scope_version_ids": sorted(allowed_ids),
                    "unexpected_version_ids": unexpected,
                    "embedding_encoding_call_ids": encoding_call_ids,
                    "diagnostics": diagnostics,
                    "ranked_items": [
                        {
                            "chunk_id": item.get("id"),
                            "source_version_id": item.get("source_version_id"),
                            "chunk_index": item.get("chunk_index"),
                            "semantic_rank": item.get("semantic_rank"),
                            "semantic_score": item.get("semantic_score"),
                            "lexical_rank": item.get("lexical_rank"),
                            "hybrid_score": item.get("hybrid_score"),
                            "text_sha256": sha256_bytes(str(item.get("text") or "").encode("utf-8")),
                        }
                        for item in items
                    ],
                    "_candidate_texts": [
                        {
                            "chunk_id": item.get("id"),
                            "source_version_id": item.get("source_version_id"),
                            "semantic_rank": item.get("semantic_rank"),
                            "text": str(item.get("text") or ""),
                        }
                        for item in items
                        if item.get("semantic_rank") is not None
                    ],
                })
                return result

            def guarded_send(client, request, *args, **kwargs):
                return _guarded_deepseek_send(
                    original_send,
                    transport_attempts,
                    client,
                    request,
                    *args,
                    **kwargs,
                )

            httpx.Client.send = guarded_send
            if semantic_mode:
                source_index.search_source_index_chunks_detailed = observing_semantic_search
            logging.disable(logging.CRITICAL)
            original_invoke_safe = knowledge.invoke_safe
            start_time = time.monotonic()
            try:
                for query, question_status in zip(qa["queries"], evidence["questions"]):
                    record = _question_record(query)
                    allowed_version_ids = [
                        versions_by_sample[sample_id]["source_version_id"]
                        for sample_id in query["source_sample_ids"]
                    ]
                    active_semantic_searches.clear()
                    active_semantic_scope.clear()
                    active_semantic_scope.update(allowed_version_ids)
                    observed: dict[str, Any] = {"invoked": False, "response_received": False}
                    transport_begin = len(transport_attempts)

                    def observing_invoke(llm, messages, *, context: str = ""):
                        captured_messages = [_safe_message(item) for item in messages]
                        observed["messages"] = captured_messages
                        observed["context_label"] = context
                        observed["client_class"] = type(llm).__name__
                        observed["model"] = getattr(llm, "model_name", None) or getattr(llm, "model", None) or model
                        if semantic_mode:
                            human_content = "\n".join(
                                item["content"] for item in captured_messages if item["role"] == "human"
                            )
                            matching_searches = [
                                item for item in active_semantic_searches
                                if item["diagnostics"].get("semantic_available") is True
                                and item["diagnostics"].get("query_space_id") == semantic_space_id
                                and any(candidate.get("semantic_rank") is not None for candidate in item["ranked_items"])
                                and not item["unexpected_version_ids"]
                                and set(item["scope_version_ids"]) == active_semantic_scope
                            ]
                            context_candidate_pairs = sorted({
                                (str(candidate.get("source_version_id")), str(candidate.get("chunk_id")))
                                for search in matching_searches
                                for candidate in search["_candidate_texts"]
                                if candidate.get("source_version_id")
                                and candidate.get("chunk_id")
                                and len(candidate.get("text", "").strip()) >= 32
                                and candidate["text"].strip()[: min(80, len(candidate["text"].strip()))] in human_content
                            })
                            observed["semantic_preflight"] = {
                                "search_call_count": len(active_semantic_searches),
                                "same_space_hybrid_search_call_count": len(matching_searches),
                                "semantic_candidate_chunk_version_pairs_in_actual_human_message": [
                                    {"source_version_id": version_id, "chunk_id": chunk_id}
                                    for version_id, chunk_id in context_candidate_pairs
                                ],
                                "query_space_id": semantic_space_id,
                                "provider_call_allowed": bool(matching_searches and context_candidate_pairs),
                            }
                            if not matching_searches or not context_candidate_pairs:
                                observed["semantic_preflight_blocked"] = True
                                observed["error_type"] = "SemanticRetrievalPreflightError"
                                raise RuntimeError(
                                    "answer generation stopped because no same-space semantic candidate text reached the captured fixed-scope prompt"
                                )
                        observed["invoked"] = True
                        try:
                            response = original_invoke_safe(llm, messages, context=context)
                        except Exception as exc:
                            observed["error_type"] = type(exc).__name__
                            observed["status_code"] = _safe_status_code(exc)
                            raise
                        content = getattr(response, "content", None)
                        observed["response_text"] = content if isinstance(content, str) else str(content)
                        observed["usage"] = _safe_usage(response)
                        response_metadata = getattr(response, "response_metadata", None)
                        if isinstance(response_metadata, dict):
                            observed["response_model"] = response_metadata.get("model_name") or response_metadata.get("model")
                            finish_reason = response_metadata.get("finish_reason")
                            if isinstance(finish_reason, str):
                                observed["finish_reason"] = finish_reason
                        observed["response_received"] = True
                        return response

                    knowledge.invoke_safe = observing_invoke
                    call_started = time.monotonic()
                    try:
                        result = knowledge.answer_question(
                            query["question"],
                            use_database=True,
                            web_fallback=False,
                            source_version_ids=allowed_version_ids,
                            source_scope_id=None,
                        )
                        product_error = None
                    except Exception as exc:
                        result = None
                        product_error = {
                            "error_type": type(exc).__name__,
                            "status_code": _safe_status_code(exc),
                        }
                    finally:
                        knowledge.invoke_safe = original_invoke_safe
                    call_elapsed_ms = round((time.monotonic() - call_started) * 1000, 2)

                    actual_sources = []
                    citation_validation = _validate_actual_citations(
                        actual_sources,
                        source_text_by_version=source_text_by_version,
                        allowed_version_ids=allowed_version_ids,
                    )
                    prompt_text = None
                    if result is not None:
                        actual_sources = [
                            {
                                "title": item.get("title"),
                                "source_id": item.get("source_id"),
                                "source_version_id": item.get("source_version_id"),
                                "locator": item.get("locator"),
                                "context_excerpt": item.get("context_excerpt"),
                                "snippet": item.get("snippet"),
                            }
                            for item in result.get("sources", [])
                        ]
                        citation_validation = _validate_actual_citations(
                            actual_sources,
                            source_text_by_version=source_text_by_version,
                            allowed_version_ids=allowed_version_ids,
                        )
                    if observed.get("messages"):
                        human = next((item["content"] for item in observed["messages"] if item["role"] == "human"), None)
                        prompt_text = human
                    context_excerpts_bound = bool(
                        prompt_text is not None
                        and all(
                            isinstance(item.get("context_excerpt"), str)
                            and item["context_excerpt"] in prompt_text
                            for item in actual_sources
                        )
                    )

                    received_sources = {
                        item.get("source_version_id") for item in actual_sources
                        if item.get("source_version_id")
                    }
                    unexpected_sources = sorted(received_sources - set(allowed_version_ids))
                    semantic_candidate_pairs = {
                        (str(item.get("source_version_id")), str(item.get("chunk_id")))
                        for search in active_semantic_searches
                        for item in search["ranked_items"]
                        if item.get("semantic_rank") is not None and item.get("source_version_id") and item.get("chunk_id")
                    }
                    returned_context_pairs = {
                        (
                            str(item.get("source_version_id")),
                            str((item.get("locator") or {}).get("chunk_id") or item.get("id")),
                        )
                        for item in actual_sources
                        if item.get("source_version_id")
                        and isinstance(item.get("context_excerpt"), str)
                        and item.get("context_excerpt") in (prompt_text or "")
                        and ((item.get("locator") or {}).get("chunk_id") or item.get("id"))
                    }
                    semantic_pairs_in_prompt = sorted(semantic_candidate_pairs & returned_context_pairs)
                    query_transport = transport_attempts[transport_begin:]
                    record["status"] = (
                        "semantic_preflight_blocked_no_provider_request"
                        if observed.get("semantic_preflight_blocked")
                        else
                        "model_response_received"
                        if observed.get("response_received")
                        else "provider_call_failed"
                        if observed.get("invoked")
                        else "model_not_called"
                    )
                    record.update({
                        "fixed_scope": {
                            "source_sample_ids": query["source_sample_ids"],
                            "source_version_ids": allowed_version_ids,
                            "source_scope_id": None,
                            "binding": "explicit fixed source_version_ids passed to answer_question",
                        },
                        "product_result": {
                            "answer": result.get("answer") if result is not None else None,
                            "answer_is_model_response": bool(
                                observed.get("response_received")
                                and result is not None
                                and result.get("answer") == observed.get("response_text")
                            ),
                            "local_fallback_may_be_returned": bool(
                                result is not None and not observed.get("response_received")
                            ),
                            "sources": actual_sources,
                            "source_version_ids_returned": result.get("source_version_ids") if result is not None else None,
                            "retrieval_diagnostics": result.get("retrieval_diagnostics") if result is not None else None,
                            "retrieval_queries": result.get("retrieval_queries") if result is not None else None,
                            "web_fallback_used": result.get("web_fallback_used") if result is not None else None,
                            "error": product_error,
                        },
                        "semantic_retrieval_observation": ({
                            "embedding_space_id": semantic_space_id,
                            "same_space_search_call_count": sum(
                                item["diagnostics"].get("semantic_available") is True
                                and item["diagnostics"].get("query_space_id") == semantic_space_id
                                for item in active_semantic_searches
                            ),
                            "search_calls": [
                                {key: value for key, value in item.items() if key != "_candidate_texts"}
                                for item in active_semantic_searches
                            ],
                            "semantic_candidate_in_actual_captured_context": bool(semantic_pairs_in_prompt),
                            "semantic_candidate_chunk_version_pairs_in_actual_captured_context": [
                                {"source_version_id": version_id, "chunk_id": chunk_id}
                                for version_id, chunk_id in semantic_pairs_in_prompt
                            ],
                        } if semantic_mode else None),
                        "llm_call": {
                            "invoked": observed.get("invoked", False),
                            "response_received": observed.get("response_received", False),
                            "client_class": observed.get("client_class"),
                            "model": observed.get("model"),
                            "context_label": observed.get("context_label"),
                            "messages": observed.get("messages"),
                            "human_prompt_sha256": sha256_bytes(prompt_text.encode("utf-8")) if prompt_text is not None else None,
                            "answer": observed.get("response_text"),
                            "usage": observed.get("usage"),
                            "response_model": observed.get("response_model"),
                            "finish_reason": observed.get("finish_reason"),
                            "error_type": observed.get("error_type"),
                            "status_code": observed.get("status_code"),
                            "transport_attempts": query_transport,
                            "elapsed_ms": call_elapsed_ms,
                            "semantic_preflight": observed.get("semantic_preflight") if semantic_mode else None,
                        },
                        "scope_validation": {
                            "unexpected_source_version_ids": unexpected_sources,
                            "all_returned_version_sources_within_whitelist": not unexpected_sources,
                            "returned_context_excerpts_present_in_actual_model_prompt": context_excerpts_bound,
                        },
                        "citation_validation": citation_validation,
                    })
                    question_status["status"] = record["status"]
                    evidence["execution"]["transport_policy"]["attempts_observed_at_httpx_send"] = transport_attempts
                    if semantic_mode and embedding_observer is not None:
                        evidence["execution"]["window_encoding_observations"] = embedding_observer.indexing_summary()
                    evidence["results"].append(record)
                    json_write(output_path, evidence)

                    if observed.get("semantic_preflight_blocked"):
                        evidence["status"] = "blocked_semantic_retrieval_preflight"
                        for remaining in evidence["questions"]:
                            if remaining["status"] == "pending":
                                remaining["status"] = "not_attempted_semantic_retrieval_preflight"
                        evidence["issues"].append(
                            "No DeepSeek request was made for the current question because its observed fixed-scope searches had no same-space semantic candidates."
                        )
                        json_write(output_path, evidence)
                        break
                    if semantic_mode and not observed.get("response_received") and not observed.get("invoked"):
                        evidence["status"] = "blocked_semantic_run_without_provider_invocation"
                        for remaining in evidence["questions"]:
                            if remaining["status"] == "pending":
                                remaining["status"] = "not_attempted_provider_not_invoked"
                        evidence["issues"].append(
                            "The product answer path did not reach the authorized DeepSeek SDK; no response was counted."
                        )
                        json_write(output_path, evidence)
                        break

                    # Stop if an actual outbound guard rejected a non-DeepSeek
                    # host or if the provider failed before a response. Repeating
                    # a blocked external condition would not produce new evidence.
                    if query_transport and not all(item.get("allowed") for item in query_transport):
                        evidence["status"] = "blocked_outbound_host_guard"
                        for remaining in evidence["questions"]:
                            if remaining["status"] == "pending":
                                remaining["status"] = "not_attempted_outbound_host_guard"
                        evidence["issues"].append("Outbound request was rejected because the requested scheme/host was outside the official DeepSeek HTTPS allowlist; no request was sent to that host.")
                        break
                    if observed.get("invoked") and not observed.get("response_received"):
                        evidence["status"] = "blocked_provider_request_failed"
                        for remaining in evidence["questions"]:
                            if remaining["status"] == "pending":
                                remaining["status"] = "not_attempted_after_provider_failure"
                        evidence["issues"].append("The first actual DeepSeek provider call did not return a model response; remaining questions were not sent to avoid repeating a blocking transport/configuration failure.")
                        break

                    # Persist explicit per-question completion while allowing the
                    # main agent to monitor progress without reading process logs.
                    json_write(output_path, evidence)
            finally:
                knowledge.invoke_safe = original_invoke_safe
                httpx.Client.send = original_send
                source_index.search_source_index_chunks_detailed = original_detailed_search
                logging.disable(logging.NOTSET)
                evidence["execution"]["transport_policy"]["attempts_observed_at_httpx_send"] = transport_attempts

            completed_responses = sum(bool(item.get("llm_call", {}).get("response_received")) for item in evidence["results"])
            if semantic_mode and embedding_observer is not None:
                evidence["execution"]["window_encoding_observations"] = embedding_observer.indexing_summary()
            evidence["summary"] = _evaluation_summary(evidence, semantic_mode=semantic_mode)
            if evidence["status"] == "running":
                evidence["status"] = (
                    "run_finalization_pending"
                    if completed_responses == len(evidence["questions"])
                    else "partial_run"
                )
            evidence["run_elapsed_seconds"] = round(time.monotonic() - start_time, 3)
            evidence["finished_at_utc"] = utc_now()
            json_write(output_path, evidence)
    except Exception as exc:
        exception_traceback = traceback.format_exc()
        evidence["status"] = "runner_setup_failed"
        evidence["finished_at_utc"] = utc_now()
        issue = {"error_type": type(exc).__name__, "status_code": _safe_status_code(exc)}
        if semantic_mode:
            issue.update({"message": str(exc)[:500], "traceback": exception_traceback})
            print(exception_traceback, file=sys.stderr, flush=True)
        evidence["issues"].append(issue)
        for record in evidence["questions"]:
            if record["status"] == "pending":
                record["status"] = "not_attempted_runner_setup_failed"
        try:
            json_write(output_path, evidence)
        except Exception as persist_exc:
            final_write_failed = True
            persist_traceback = traceback.format_exc()
            print(
                f"[qa-evidence-persist-failed] original_error={type(exc).__name__}: {exc}; "
                f"persist_error={type(persist_exc).__name__}: {persist_exc}",
                file=sys.stderr,
                flush=True,
            )
            print(persist_traceback, file=sys.stderr, flush=True)
        return 2
    finally:
        if embedding_observer is not None:
            evidence["execution"]["window_encoding_observations"] = embedding_observer.indexing_summary()
            embedding_observer.restore()
        if semantic_network_restore is not None:
            semantic_network_restore()
            semantic_network_restore = None
        isolation = evidence["execution"]["isolation"]
        root_absent = False
        if run_root is not None:
            try:
                run_root.lstat()
            except FileNotFoundError:
                root_absent = True
            except OSError as cleanup_check_error:
                evidence["issues"].append({
                    "temporary_root_check_error": type(cleanup_check_error).__name__,
                    "message": "Could not confirm whether the temporary root remains.",
                })
        isolation["temporary_root_absent_after_context_exit"] = root_absent
        if root_absent:
            isolation["cleanup_status"] = "temporary_directory_confirmed_absent"
        elif run_root is None:
            isolation["cleanup_status"] = "temporary_directory_not_created"
        else:
            isolation["cleanup_status"] = "cleanup_unconfirmed_temporary_root_remains_or_unobserved"
            evidence["issues"].append(
                "The temporary root was not confirmed absent after TemporaryDirectory exit; no cleanup retry or deletion was attempted."
            )
        if semantic_mode:
            evidence["execution"]["semantic_model_network_guard"]["blocked_external_attempts"] = semantic_network_attempts
            try:
                snapshot_after = _runtime_snapshot()
                evidence["execution"]["source_snapshot_after"] = snapshot_after
                snapshot_before = evidence["execution"].get("source_snapshot_before")
                snapshot_ready_for_success = snapshot_before == snapshot_after
                evidence["execution"]["source_snapshot_unchanged"] = snapshot_ready_for_success
                if not snapshot_ready_for_success:
                    evidence["issues"].append("HEAD or a bound source/dependency hash changed during the run.")
            except Exception as snapshot_error:
                snapshot_ready_for_success = False
                evidence["execution"]["source_snapshot_unchanged"] = False
                evidence["issues"].append({
                    "source_snapshot_after_error": type(snapshot_error).__name__,
                    "message": str(snapshot_error)[:300],
                })
        if evidence["status"] == "run_finalization_pending":
            completed_responses = sum(bool(item.get("llm_call", {}).get("response_received")) for item in evidence["results"])
            if not root_absent:
                evidence["status"] = "partial_cleanup_unconfirmed"
            elif semantic_mode and not snapshot_ready_for_success:
                evidence["status"] = "source_snapshot_changed_or_unavailable"
            elif completed_responses != len(evidence["questions"]):
                evidence["status"] = "partial_run"
            elif evidence["question_selection"]["is_partial"]:
                evidence["status"] = "partial_selection_awaiting_independent_human_review"
            else:
                evidence["status"] = "awaiting_independent_human_review"
        evidence["summary"] = _evaluation_summary(evidence, semantic_mode=semantic_mode)
        try:
            json_write(output_path, evidence)
        except Exception as final_write_exc:
            final_write_failed = True
            final_traceback = traceback.format_exc()
            evidence["status"] = "evidence_persistence_failed"
            evidence["issues"].append({
                "final_evidence_write_error": type(final_write_exc).__name__,
                "message": str(final_write_exc)[:500],
                "traceback": final_traceback,
            })
            print(
                f"[qa-evidence-final-write-failed] {type(final_write_exc).__name__}: {final_write_exc}",
                file=sys.stderr,
                flush=True,
            )
            print(final_traceback, file=sys.stderr, flush=True)
    return 0 if evidence["status"] in {
        "awaiting_independent_human_review",
        "partial_selection_awaiting_independent_human_review",
    } and not final_write_failed else 2


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preflight", action="store_true", help="check frozen fixture hashes and safe runtime provider configuration without model calls")
    parser.add_argument("--prepare", action="store_true", help="write the pending QA evidence table without model calls")
    parser.add_argument("--run", action="store_true", help="run the frozen QA questions; optionally select semantic retrieval with the full model-manifest argument set")
    parser.add_argument(
        "--question-id",
        action="append",
        default=None,
        help="select a frozen question ID; repeat to select multiple questions (default: all 18)",
    )
    parser.add_argument(
        "--semantic-retrieval-only",
        action="store_true",
        help="run offline local semantic retrieval diagnostics without generating answers",
    )
    parser.add_argument("--semantic-model-dir", help="explicit local model directory for semantic modes; never a Hub model name")
    parser.add_argument("--semantic-manifest", help="root-reviewed local model artifact manifest JSON for semantic modes")
    parser.add_argument("--semantic-manifest-sha256", help="expected SHA-256 of the semantic manifest")
    parser.add_argument(
        "--output",
        default=None,
        help="new .json evidence path directly under docs/evidence (preflight never writes it)",
    )
    args = parser.parse_args()
    modes = (args.run, args.preflight, args.prepare, args.semantic_retrieval_only)
    if sum(modes) != 1:
        parser.error("choose exactly one of --prepare, --preflight, --run, or --semantic-retrieval-only")
    if args.semantic_retrieval_only and args.question_id is not None:
        parser.error("--question-id is only valid with --prepare, --preflight, or --run")
    semantic_args = (args.semantic_model_dir, args.semantic_manifest, args.semantic_manifest_sha256)
    if args.semantic_retrieval_only and not all(semantic_args):
        parser.error("--semantic-retrieval-only requires --semantic-model-dir, --semantic-manifest, and --semantic-manifest-sha256")
    semantic_answer_mode = bool(args.run and any(semantic_args))
    if args.run and any(semantic_args) and not all(semantic_args):
        parser.error("semantic --run requires --semantic-model-dir, --semantic-manifest, and --semantic-manifest-sha256 together")
    if not args.semantic_retrieval_only and not semantic_answer_mode and any(semantic_args):
        parser.error("semantic model arguments are only valid with --run or --semantic-retrieval-only")
    if semantic_answer_mode and args.output is None:
        parser.error("semantic --run requires an explicit new --output evidence path")
    try:
        default_output = SEMANTIC_EVIDENCE_PATH if args.semantic_retrieval_only else EVIDENCE_PATH
        output_value = args.output or str(default_output.relative_to(ROOT))
        output_path = validate_output_path(output_value, require_new=not args.preflight)
        if args.prepare:
            print(json.dumps(prepare_pending_evidence(output_path, args.question_id), ensure_ascii=False, indent=2))
            return 0
        if args.preflight:
            print(json.dumps(preflight(output_path, args.question_id), ensure_ascii=False, indent=2))
            return 0
        if args.semantic_retrieval_only:
            model_dir = Path(args.semantic_model_dir)
            manifest_path = Path(args.semantic_manifest)
            if not model_dir.is_absolute():
                model_dir = ROOT / model_dir
            if not manifest_path.is_absolute():
                manifest_path = ROOT / manifest_path
            return run_semantic_retrieval(
                output_path,
                model_dir,
                manifest_path,
                args.semantic_manifest_sha256,
            )
        if semantic_answer_mode:
            model_dir = Path(args.semantic_model_dir)
            manifest_path = Path(args.semantic_manifest)
            if not model_dir.is_absolute():
                model_dir = ROOT / model_dir
            if not manifest_path.is_absolute():
                manifest_path = ROOT / manifest_path
            return run_evaluation(
                output_path,
                requested_question_ids=args.question_id,
                semantic_model_dir=model_dir,
                semantic_manifest_path=manifest_path,
                semantic_manifest_sha256=args.semantic_manifest_sha256,
            )
        return run_evaluation(output_path, requested_question_ids=args.question_id)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
