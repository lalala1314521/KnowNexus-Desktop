"""Versioned, fail-closed persistence helpers for generated graph fields."""

from __future__ import annotations

import copy
import hashlib
import json
import math
import re
import threading
from collections.abc import Mapping
from contextlib import contextmanager
from urllib.parse import urlsplit, urlunsplit

from app.memory.repos import generation_cache_repo


CACHE_FORMAT_VERSION = "graph-generation-artifact/v1"
_SENSITIVE_OPTION_MARKERS = (
    "api_key", "apikey", "auth_token", "access_token", "refresh_token",
    "authorization", "bearer", "secret", "credential", "password",
)
_MODEL_KWARGS_ALLOWLIST = {
    "temperature", "top_p", "max_tokens", "max_completion_tokens",
    "frequency_penalty", "presence_penalty", "seed", "stop", "n",
    "response_format", "reasoning_effort", "extra_body", "logprobs",
    "top_logprobs", "parallel_tool_calls", "tool_choice", "tools",
    "max_retries", "timeout",
}
_UNSAFE = object()
_FLIGHT_GUARD = threading.Lock()
_FLIGHT_LOCKS: dict[str, list] = {}


def _canonical_json(value: object) -> str:
    return json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False,
    )


def sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _safe_json_value(value: object) -> object:
    if value is None or isinstance(value, (str, bool, int)):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else _UNSAFE
    if isinstance(value, Mapping):
        result = {}
        for key, item in value.items():
            if not isinstance(key, str) or any(marker in key.lower() for marker in _SENSITIVE_OPTION_MARKERS):
                return _UNSAFE
            cleaned = _safe_json_value(item)
            if cleaned is _UNSAFE:
                return _UNSAFE
            result[key] = cleaned
        return result
    if isinstance(value, (list, tuple)):
        result = [_safe_json_value(item) for item in value]
        return _UNSAFE if any(item is _UNSAFE for item in result) else result
    return _UNSAFE


def _safe_model_kwargs(value: object) -> object:
    if not isinstance(value, Mapping):
        return _UNSAFE
    result = {}
    for key, item in value.items():
        if not isinstance(key, str):
            return _UNSAFE
        lowered = key.lower()
        if any(marker in lowered for marker in _SENSITIVE_OPTION_MARKERS):
            # Credentials must never enter a key or payload. They do not alter
            # generation semantics, so a recognized auth field can be omitted.
            continue
        if key not in _MODEL_KWARGS_ALLOWLIST:
            return _UNSAFE
        cleaned = _safe_json_value(item)
        if cleaned is _UNSAFE:
            return _UNSAFE
        result[key] = cleaned
    return result


def _safe_endpoint(value: object) -> str | None:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = urlsplit(value.strip())
        if (
            parsed.scheme.lower() not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.query
            or parsed.fragment
        ):
            return None
        host = parsed.hostname.lower()
        if ":" in host and not host.startswith("["):
            host = f"[{host}]"
        port = parsed.port
        netloc = f"{host}:{port}" if port is not None else host
        return urlunsplit((parsed.scheme.lower(), netloc, parsed.path.rstrip("/"), "", ""))
    except (TypeError, ValueError):
        return None


def model_fingerprint(llm: object | None) -> dict | None:
    """Return a non-secret model identity, or None when it cannot be trusted."""
    if llm is None:
        return None
    model_type = type(llm)
    class_name = f"{model_type.__module__}.{model_type.__qualname__}"
    try:
        identity_method = getattr(llm, "generation_cache_identity", None)
    except Exception:
        return None
    if callable(identity_method):
        try:
            supplied = identity_method()
        except Exception:
            return None
        if not isinstance(supplied, Mapping):
            return None
        provider = supplied.get("provider")
        model = supplied.get("model")
        endpoint_value = supplied.get("endpoint")
        options_value = supplied.get("options")
    else:
        try:
            module = model_type.__module__
            if module.startswith("langchain_deepseek"):
                provider = "deepseek"
                endpoint_value = getattr(llm, "base_url", None) or getattr(llm, "openai_api_base", None)
            elif module.startswith("langchain_openai"):
                provider = "openai_compatible"
                endpoint_value = getattr(llm, "base_url", None) or getattr(llm, "openai_api_base", None)
            elif module == "app.services.moonshot_responses":
                from app.config import config

                provider = "moonshot"
                endpoint_value = config.MOONSHOT_RESPONSES_URL
            else:
                return None
            model = None
            for attribute in ("model", "model_name", "model_id"):
                value = getattr(llm, attribute, None)
                if isinstance(value, str) and value.strip():
                    model = value.strip()
                    break
            option_names = (
                "temperature", "top_p", "max_tokens", "max_completion_tokens",
                "frequency_penalty", "presence_penalty", "seed", "stop", "n",
                "response_format", "reasoning_effort", "extra_body", "logprobs",
                "top_logprobs", "parallel_tool_calls", "tool_choice", "tools",
                "max_retries", "timeout",
            )
            options_value = {}
            for name in option_names:
                try:
                    value = getattr(llm, name)
                except AttributeError:
                    continue
                if value is not None:
                    options_value[name] = value
            try:
                model_kwargs = getattr(llm, "model_kwargs")
            except AttributeError:
                model_kwargs = None
            if model_kwargs is not None:
                safe_model_kwargs = _safe_model_kwargs(model_kwargs)
                if safe_model_kwargs is _UNSAFE:
                    return None
                options_value["model_kwargs"] = safe_model_kwargs
        except Exception:
            return None

    endpoint = _safe_endpoint(endpoint_value)
    options = _safe_json_value(options_value)
    if (
        not isinstance(provider, str) or not provider.strip()
        or not isinstance(model, str) or not model.strip()
        or endpoint is None
        or options is _UNSAFE
    ):
        return None
    return {
        "provider": provider.strip().lower(),
        "class": class_name,
        "model": model.strip(),
        "endpoint": endpoint,
        "options": options,
    }


def verified_source_identity(
    content: str,
    source_id: str | None = None,
    source_version_id: str | None = None,
    *,
    database_path: str | None = None,
) -> dict | None:
    """Bind a fixed source version only when its stored parsed body is exact."""
    content_sha = sha256_text(content)
    if source_version_id:
        if not isinstance(source_version_id, str) or not source_version_id.strip():
            return None
        try:
            if database_path is None:
                from app.memory.repos import source_repo

                version = source_repo.get_version(source_version_id)
            else:
                from app.memory.database import get_connection

                conn = get_connection(database_path)
                try:
                    row = conn.execute(
                        "SELECT id, source_id, parsed_content, content_hash, parse_status "
                        "FROM source_versions WHERE id = ?",
                        (source_version_id,),
                    ).fetchone()
                    version = dict(row) if row is not None else None
                finally:
                    conn.close()
        except Exception:
            return None
        if not isinstance(version, dict):
            return None
        stored_source_id = str(version.get("source_id") or "")
        stored_content = version.get("parsed_content")
        original_content_sha = str(version.get("content_hash") or "").lower()
        if (
            not stored_source_id
            or (source_id and source_id != stored_source_id)
            or not isinstance(stored_content, str)
            or stored_content != content
            or str(version.get("parse_status") or "") != "ready"
            or not re.fullmatch(r"[0-9a-f]{64}", original_content_sha)
            or sha256_text(stored_content) != content_sha
        ):
            return None
        return {
            "kind": "source-version",
            "source_id": stored_source_id,
            "source_version_id": source_version_id,
            "content_sha256": content_sha,
            "original_content_sha256": original_content_sha,
        }
    return {
        "kind": "inline-source-snapshot" if source_id else "inline-snapshot",
        "namespace": "inline-generation-content/v1",
        "source_id": source_id or "",
        "content_sha256": content_sha,
    }


def build_cache_key(
    *,
    content: str,
    source_id: str | None,
    source_version_id: str | None,
    supplementary_info: str,
    output_format: str,
    selected_chapters: list[int] | None,
    learning_goal: str,
    generation_depth: str,
    model: object | None,
    pipeline_fingerprint: str,
    database_path: str | None = None,
) -> tuple[str | None, str]:
    model_id = model_fingerprint(model)
    if model_id is None:
        return None, "model_identity_unavailable"
    source = verified_source_identity(
        content, source_id, source_version_id, database_path=database_path,
    )
    if source is None:
        return None, "source_version_unverified"
    if not isinstance(pipeline_fingerprint, str) or len(pipeline_fingerprint) != 64:
        return None, "pipeline_identity_unavailable"
    material = {
        "cache_format": CACHE_FORMAT_VERSION,
        "source": source,
        "supplementary_sha256": sha256_text(supplementary_info or ""),
        "learning_goal": learning_goal or "",
        "generation_depth": generation_depth or "",
        "selected_chapters": list(selected_chapters or []),
        "output_format": output_format,
        "model": model_id,
        "pipeline_sha256": pipeline_fingerprint,
    }
    return sha256_text(_canonical_json(material)), ""


def encode_result(result: dict) -> tuple[str, str] | None:
    """Serialize a deep copy without stale vectors or embedding-space identity."""
    try:
        snapshot = copy.deepcopy(result)
        _strip_embeddings(snapshot)
        payload_json = _canonical_json({
            "format_version": CACHE_FORMAT_VERSION,
            "result": snapshot,
        })
        return payload_json, sha256_text(payload_json)
    except (TypeError, ValueError, RecursionError):
        return None


def _strip_embeddings(value: object) -> None:
    if isinstance(value, dict):
        for key in ("embedding", "embedding_space", "embedding_vectors", "vectors"):
            value.pop(key, None)
        for item in value.values():
            _strip_embeddings(item)
    elif isinstance(value, list):
        for item in value:
            _strip_embeddings(item)


def decode_result(entry: Mapping) -> dict | None:
    try:
        payload_json = entry["payload_json"]
        payload_bytes = entry["payload_bytes"]
        payload_sha256 = entry["payload_sha256"]
        if (
            not isinstance(payload_json, str)
            or len(payload_json.encode("utf-8")) != int(payload_bytes)
            or sha256_text(payload_json) != payload_sha256
        ):
            return None
        envelope = json.loads(payload_json)
        if (
            not isinstance(envelope, dict)
            or envelope.get("format_version") != CACHE_FORMAT_VERSION
            or not isinstance(envelope.get("result"), dict)
        ):
            return None
        return copy.deepcopy(envelope["result"])
    except (KeyError, TypeError, ValueError, json.JSONDecodeError, RecursionError):
        return None


def cache_limits() -> dict[str, int]:
    return {
        "entries": generation_cache_repo.MAX_CACHE_ENTRIES,
        "bytes": generation_cache_repo.MAX_CACHE_BYTES,
        "entry_bytes": generation_cache_repo.MAX_CACHE_ENTRY_BYTES,
        "ttl_seconds": generation_cache_repo.CACHE_TTL_SECONDS,
    }


@contextmanager
def singleflight(cache_key: str, check_active=None, *, namespace: str = ""):
    """Serialize same-process misses so a repeated concurrent request can hit."""
    flight_key = sha256_text(f"{namespace}\0{cache_key}")
    with _FLIGHT_GUARD:
        entry = _FLIGHT_LOCKS.get(flight_key)
        if entry is None:
            entry = [threading.Lock(), 0]
            _FLIGHT_LOCKS[flight_key] = entry
        entry[1] += 1
    lock = entry[0]
    acquired = False
    try:
        while not acquired:
            acquired = lock.acquire(timeout=0.1)
            if not acquired and check_active is not None:
                check_active()
        yield
    finally:
        if acquired:
            lock.release()
        with _FLIGHT_GUARD:
            entry[1] -= 1
            if entry[1] == 0 and not lock.locked():
                _FLIGHT_LOCKS.pop(flight_key, None)

