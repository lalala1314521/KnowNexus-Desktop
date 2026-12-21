"""Local embedding provider with sqlite-vec / BGE support and offline fallback."""

import hashlib
import json
import math
import re
import threading
import time
import uuid
import copy
from collections import OrderedDict
from collections.abc import Mapping

from app.config import config
from app.memory.embedding_revision import load_local_encoder

_model_cache: OrderedDict[tuple[str, str], dict] = OrderedDict()
_failed_model_cache: OrderedDict[tuple[str, str], tuple[float, str]] = OrderedDict()
_query_vector_cache: OrderedDict[tuple, tuple[tuple[float, ...], dict]] = OrderedDict()
_model_lock = threading.RLock()
_SUCCESS_CACHE_LIMIT = 2
_FAILURE_CACHE_LIMIT = 8
_QUERY_VECTOR_CACHE_LIMIT = 64
_FAILURE_TTL_SECONDS = 60.0
_WINDOW_POLICY_VERSION = "token-offset-windows-v1"
_WINDOW_AGGREGATION = "new-token-weighted-mean-l2-v1"
_WINDOW_MAX_WINDOWS = 256
_WINDOW_OVERLAP_MAX = 16
_EMBEDDING_BACKEND = "sentence_transformers_local"
_TOKEN_RE = re.compile(r"[\w\u4e00-\u9fff]+", re.UNICODE)


def _normalize_text(text: str) -> str:
    return re.sub(r"[\s_\-—:：,，.。;；!！?？()（）\[\]【】]+", "", (text or "").lower())


def _char_ngrams(text: str, max_n: int = 3) -> list[str]:
    compact = _normalize_text(text)
    grams: list[str] = []
    for n in range(1, max_n + 1):
        grams.extend(compact[i:i + n] for i in range(len(compact) - n + 1))
    return grams or [compact]


def _hash_vec(text: str, dim: int | None = None) -> list[float]:
    dim = dim or config.EMBEDDING_DIM
    vec = [0.0] * dim
    for gram in _char_ngrams(text):
        digest = hashlib.blake2b(gram.encode("utf-8"), digest_size=8).digest()
        value = int.from_bytes(digest, "big")
        index = value % dim
        vec[index] += 1.0
    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0:
        return vec
    return [v / norm for v in vec]


def reset_embedding_cache() -> None:
    """Clear local-model and successful semantic query caches for explicit retry."""
    with _model_lock:
        _model_cache.clear()
        _failed_model_cache.clear()
        _query_vector_cache.clear()


def _model_key() -> tuple[str, str]:
    return (str(config.EMBEDDING_PROVIDER or "auto"), str(config.EMBEDDING_MODEL or ""))


def _load_model_record() -> tuple[dict | None, str | None]:
    """Resolve one local model once, with bounded success and failure caches."""
    if str(config.EMBEDDING_PROVIDER or "").lower() == "ngram":
        return None, "embedding provider is ngram; semantic embeddings are unavailable"
    key = _model_key()
    now = time.monotonic()
    with _model_lock:
        cached = _model_cache.get(key)
        if cached is not None:
            _model_cache.move_to_end(key)
            return cached, None

        failure = _failed_model_cache.get(key)
        if failure is not None:
            expires_at, error = failure
            if expires_at > now:
                _failed_model_cache.move_to_end(key)
                return None, error
            del _failed_model_cache[key]

        try:
            from sentence_transformers import SentenceTransformer

            model, revision = load_local_encoder(SentenceTransformer, key[1])
        except Exception as exc:
            error = f"local embedding model unavailable: {type(exc).__name__}: {exc}"
            _failed_model_cache[key] = (now + _FAILURE_TTL_SECONDS, error)
            _failed_model_cache.move_to_end(key)
            while len(_failed_model_cache) > _FAILURE_CACHE_LIMIT:
                _failed_model_cache.popitem(last=False)
            return None, error

        record = {
            "model": model,
            "provider": _EMBEDDING_BACKEND,
            "model_name": key[1],
            "verified_revision": revision,
            "session_nonce": None if revision else uuid.uuid4().hex,
        }
        _model_cache[key] = record
        _model_cache.move_to_end(key)
        while len(_model_cache) > _SUCCESS_CACHE_LIMIT:
            _model_cache.popitem(last=False)
        _failed_model_cache.pop(key, None)
        return record, None


def embedding_space_status(space_id: str, model: str, revision: str | None) -> str:
    """Compare an active index to a successfully encoded space without loading a model."""
    key = _model_key()
    if key[0].lower() == "ngram":
        return "unavailable"
    if key[1] != model:
        return "needs_rebuild"
    # A status request should not queue behind a large model loading from disk.
    if not _model_lock.acquire(blocking=False):
        return "pending"
    try:
        record = _model_cache.get(key)
        failure = _failed_model_cache.get(key)
        if failure and failure[0] > time.monotonic():
            return "unavailable"
        if record is None:
            return "pending" if revision else "needs_rebuild"
        if record["verified_revision"] != revision:
            return "needs_rebuild"
        if "space_id" not in record:
            return "pending"
        return "ready" if record["space_id"] == space_id else "needs_rebuild"
    finally:
        _model_lock.release()


def _load_model():
    """Legacy model accessor retained for existing callers."""
    record, _error = _load_model_record()
    return record["model"] if record else None


class _EncodingUnavailable(RuntimeError):
    def __init__(self, code: str, policy: dict | None = None, inputs: list[dict] | None = None):
        super().__init__(code)
        self.code = code
        self.policy = policy
        self.inputs = list(inputs or [])


def _as_single_sequence(value, *, offsets: bool = False) -> list:
    if hasattr(value, "tolist"):
        value = value.tolist()
    if not isinstance(value, (list, tuple)):
        raise _EncodingUnavailable("tokenizer_output_shape_invalid")
    if value and isinstance(value[0], (list, tuple)):
        first = value[0]
        flat_offset_pair = (
            offsets and len(first) == 2
            and all(isinstance(item, int) and not isinstance(item, bool) for item in first)
        )
        if not flat_offset_pair:
            if len(value) != 1:
                raise _EncodingUnavailable("tokenizer_batch_shape_invalid")
            value = value[0]
    return list(value)


def _tokenizer_result(tokenizer, text: str, *, add_special_tokens: bool, offsets: bool = False) -> tuple[list[int], list[tuple[int, int]] | None]:
    try:
        kwargs = {
            "add_special_tokens": add_special_tokens,
            "truncation": False,
        }
        if offsets:
            kwargs["return_offsets_mapping"] = True
        result = tokenizer(text, **kwargs)
    except Exception as exc:
        code = "tokenizer_offsets_unavailable" if offsets else "token_count_unavailable"
        raise _EncodingUnavailable(code) from exc
    if not isinstance(result, Mapping):
        raise _EncodingUnavailable("tokenizer_output_not_mapping")
    try:
        ids = _as_single_sequence(result["input_ids"])
    except (KeyError, TypeError) as exc:
        raise _EncodingUnavailable("tokenizer_input_ids_unavailable") from exc
    if any(not isinstance(item, int) or isinstance(item, bool) for item in ids):
        raise _EncodingUnavailable("tokenizer_input_ids_invalid")
    if not offsets:
        return ids, None
    try:
        raw_offsets = _as_single_sequence(result["offset_mapping"], offsets=True)
    except (KeyError, TypeError) as exc:
        raise _EncodingUnavailable("tokenizer_offsets_unavailable") from exc
    pairs: list[tuple[int, int]] = []
    for pair in raw_offsets:
        if not isinstance(pair, (list, tuple)) or len(pair) != 2:
            raise _EncodingUnavailable("tokenizer_offsets_invalid")
        start, end = pair
        if (not isinstance(start, int) or isinstance(start, bool)
                or not isinstance(end, int) or isinstance(end, bool)):
            raise _EncodingUnavailable("tokenizer_offsets_invalid")
        pairs.append((start, end))
    return ids, pairs


def _token_count(tokenizer, text: str, *, add_special_tokens: bool) -> int:
    ids, _ = _tokenizer_result(tokenizer, text, add_special_tokens=add_special_tokens)
    return len(ids)


def _resolve_model_tokenizer(model):
    tokenizer = getattr(model, "tokenizer", None)
    if tokenizer is not None:
        return tokenizer
    try:
        first_module = model[0]
    except Exception as exc:
        raise _EncodingUnavailable("model_tokenizer_unavailable") from exc
    tokenizer = getattr(first_module, "tokenizer", None)
    if tokenizer is None:
        raise _EncodingUnavailable("model_tokenizer_unavailable")
    return tokenizer


def _verify_text_preprocessing_contract(model, tokenizer, max_seq_length: int) -> None:
    """Fail closed unless Sentence Transformers will use the measured text path."""
    try:
        module = model[0]
    except Exception as exc:
        raise _EncodingUnavailable("text_preprocessor_unavailable") from exc

    module_tokenizer = getattr(module, "tokenizer", None)
    module_max_seq_length = getattr(module, "max_seq_length", None)
    modalities = getattr(module, "modality_config", None)
    processor = getattr(module, "processor", None)
    formatter = getattr(module, "input_formatter", None)
    processing_kwargs = getattr(module, "processing_kwargs", None)

    if module_tokenizer is not tokenizer or processor is not tokenizer:
        raise _EncodingUnavailable("text_processor_tokenizer_mismatch")
    if (not isinstance(module_max_seq_length, int) or isinstance(module_max_seq_length, bool)
            or module_max_seq_length != max_seq_length):
        raise _EncodingUnavailable("text_processor_limit_mismatch")
    if not isinstance(modalities, Mapping) or set(modalities) != {"text"}:
        raise _EncodingUnavailable("non_text_or_message_preprocessor_unsupported")
    if not isinstance(processing_kwargs, Mapping) or any(processing_kwargs.values()):
        # ST lets configured text/common kwargs override truncation, max_length, or formatting.
        # No non-default processor behavior is accepted until its token budget is modeled.
        raise _EncodingUnavailable("custom_processing_kwargs_unsupported")
    if (type(formatter).__module__ != "sentence_transformers.base.modality"
            or type(formatter).__name__ != "InputFormatter"
            or not callable(getattr(formatter, "parse_inputs", None))
            or not callable(getattr(formatter, "prepend_prompt_to_texts", None))):
        raise _EncodingUnavailable("custom_input_formatter_unsupported")
    if getattr(formatter, "message_format", None) not in {"flat", "structured"}:
        raise _EncodingUnavailable("message_format_unverifiable")


def _resolve_encoder_context(model) -> tuple[object, str, int, dict]:
    max_seq_length = getattr(model, "max_seq_length", None)
    if (not isinstance(max_seq_length, int) or isinstance(max_seq_length, bool)
            or max_seq_length <= 0):
        raise _EncodingUnavailable("model_max_seq_length_unavailable")
    tokenizer = _resolve_model_tokenizer(model)
    _verify_text_preprocessing_contract(model, tokenizer, max_seq_length)
    tokenizer_is_fast = getattr(tokenizer, "is_fast", None)
    if type(tokenizer_is_fast) is not bool:
        raise _EncodingUnavailable("tokenizer_fast_capability_unknown")
    tokenizer_class = type(tokenizer).__module__ + "." + type(tokenizer).__name__

    prompt_marker = object()
    default_prompt_name = getattr(model, "default_prompt_name", prompt_marker)
    prompts = getattr(model, "prompts", prompt_marker)
    if default_prompt_name is prompt_marker or not isinstance(prompts, Mapping):
        raise _EncodingUnavailable("default_prompt_configuration_unverifiable")
    if default_prompt_name is None:
        effective_prompt = ""
    elif isinstance(default_prompt_name, str) and default_prompt_name in prompts:
        effective_prompt = prompts[default_prompt_name]
        if not isinstance(effective_prompt, str):
            raise _EncodingUnavailable("default_prompt_configuration_unverifiable")
    else:
        raise _EncodingUnavailable("default_prompt_configuration_unverifiable")

    no_prompt_plain_count = _token_count(tokenizer, "", add_special_tokens=False)
    no_prompt_special_count = _token_count(tokenizer, "", add_special_tokens=True)
    special_token_count = no_prompt_special_count - no_prompt_plain_count
    if special_token_count < 0:
        raise _EncodingUnavailable("special_token_overhead_unverifiable")
    prompt_token_count = _token_count(tokenizer, effective_prompt, add_special_tokens=False)
    prompt_with_special_count = _token_count(tokenizer, effective_prompt, add_special_tokens=True)
    if prompt_with_special_count - prompt_token_count != special_token_count:
        raise _EncodingUnavailable("prompt_special_token_overhead_unverifiable")
    payload_capacity = max_seq_length - prompt_with_special_count
    if payload_capacity <= 0:
        raise _EncodingUnavailable("default_prompt_leaves_no_payload_capacity")

    overlap_tokens = min(_WINDOW_OVERLAP_MAX, payload_capacity // 4)
    prompt_sha256 = hashlib.sha256(effective_prompt.encode("utf-8")).hexdigest()
    policy = {
        "policy_version": _WINDOW_POLICY_VERSION,
        "max_seq_length": max_seq_length,
        "special_token_count": special_token_count,
        "default_prompt_sha256": prompt_sha256,
        "overlap_tokens": overlap_tokens,
        "max_windows": _WINDOW_MAX_WINDOWS,
        "aggregation": _WINDOW_AGGREGATION,
        "normalize": "l2-v1",
        "tokenizer_class": tokenizer_class,
        "tokenizer_is_fast": tokenizer_is_fast,
        "tokenizer_verified_revision": None,
    }
    return tokenizer, effective_prompt, payload_capacity, policy


def _encoding_policy(model) -> dict:
    """Return the verified, canonical policy facts for this loaded encoder."""
    return _resolve_encoder_context(model)[3]


def _policy_fingerprint(policy: dict) -> str:
    canonical = json.dumps(policy, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
    digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    return f"{_WINDOW_POLICY_VERSION};sha256:{digest}"


def _space_identity(record: dict, dimension: int, policy: dict) -> dict:
    values = {
        "provider": record["provider"],
        "model": record["model_name"],
        "verified_revision": record["verified_revision"],
        "session_nonce": record["session_nonce"],
        "actual_dim": int(dimension),
        "preprocess_fingerprint": _policy_fingerprint(policy),
        "normalized": True,
    }
    fingerprint = hashlib.sha256(
        json.dumps(values, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return {
        "id": fingerprint,
        **values,
        "backend": _EMBEDDING_BACKEND,
        "identity_fingerprint": fingerprint,
    }


def _declared_embedding_dimension(model) -> int | None:
    getter = getattr(model, "get_sentence_embedding_dimension", None)
    if not callable(getter):
        return None
    try:
        dimension = getter()
    except Exception:
        return None
    if not isinstance(dimension, int) or isinstance(dimension, bool) or dimension <= 0:
        return None
    return dimension


def _query_vector_cache_key(
    record: dict, policy: dict, text: str, dimension: int, batch_size: int,
) -> tuple:
    space = _space_identity(record, dimension, policy)
    return (
        hashlib.sha256(text.encode("utf-8")).hexdigest(),
        space["id"],
        space["preprocess_fingerprint"],
        int(dimension),
        True,  # semantic vectors in this module are L2-normalized
        True,  # this cache is only used for semantic_only=True
        int(batch_size),
        _WINDOW_POLICY_VERSION,
        _WINDOW_AGGREGATION,
    )


def _cached_query_result(key: tuple) -> tuple[list[float], dict] | None:
    with _model_lock:
        cached = _query_vector_cache.get(key)
        if cached is None:
            return None
        _query_vector_cache.move_to_end(key)
        vector, space = cached
        # Return fresh containers so a caller cannot mutate the cached value.
        return list(vector), copy.deepcopy(space)


def _remember_query_vector(key: tuple, vector: list[float], space: dict) -> None:
    with _model_lock:
        _query_vector_cache[key] = (tuple(vector), copy.deepcopy(space))
        _query_vector_cache.move_to_end(key)
        while len(_query_vector_cache) > _QUERY_VECTOR_CACHE_LIMIT:
            _query_vector_cache.popitem(last=False)


def _validated_unit_vector(row, dimension: int | None) -> tuple[list[float], int]:
    try:
        if hasattr(row, "tolist"):
            row = row.tolist()
        vector = [float(value) for value in row]
    except Exception as exc:
        raise _EncodingUnavailable("embedding_vector_shape_invalid") from exc
    if not vector:
        raise _EncodingUnavailable("embedding_vector_empty")
    if not all(math.isfinite(value) for value in vector):
        raise _EncodingUnavailable("embedding_vector_non-finite")
    if dimension and len(vector) != dimension:
        raise _EncodingUnavailable("embedding_dimension_changed")
    squared_norm = sum(value * value for value in vector)
    if not math.isfinite(squared_norm):
        raise _EncodingUnavailable("embedding_vector_norm_nonfinite")
    norm = math.sqrt(squared_norm)
    if not math.isfinite(norm) or norm <= 0:
        raise _EncodingUnavailable("embedding_vector_norm_zero")
    return [value / norm for value in vector], len(vector)


def _validate_offsets(text: str, ids: list[int], offsets: list[tuple[int, int]]) -> None:
    if len(ids) != len(offsets):
        raise _EncodingUnavailable("tokenizer_offsets_count_mismatch")
    previous_start = 0
    previous_end = 0
    for start, end in offsets:
        if not (0 <= start < end <= len(text)):
            raise _EncodingUnavailable("tokenizer_offsets_out_of_bounds")
        if start < previous_start or end < previous_end:
            raise _EncodingUnavailable("tokenizer_offsets_nonmonotonic")
        previous_start, previous_end = start, end


def _expand_to_complete_offset_boundaries(
    offsets: list[tuple[int, int]], char_start: int, char_end: int,
) -> tuple[int, int]:
    """Expand a slice until no token offset is cut at either character boundary."""
    while True:
        expanded_start = char_start
        expanded_end = char_end
        for start, end in offsets:
            if start < char_start < end:
                expanded_start = min(expanded_start, start)
            if start < char_end < end:
                expanded_end = max(expanded_end, end)
        if expanded_start == char_start and expanded_end == char_end:
            break
        char_start, char_end = expanded_start, expanded_end
    return char_start, char_end


def _plan_input_windows(
    text: str, tokenizer, prompt: str, max_seq_length: int,
    payload_capacity: int, policy: dict,
) -> tuple[int, int, list[dict]]:
    body_ids, _ = _tokenizer_result(tokenizer, text, add_special_tokens=False)
    body_token_count = len(body_ids)
    raw_token_count = _token_count(
        tokenizer, prompt + text, add_special_tokens=True
    )
    if raw_token_count <= max_seq_length:
        return raw_token_count, body_token_count, [{
            "char_start": 0,
            "char_end": len(text),
            "encoded_token_count": raw_token_count,
            "new_token_weight": body_token_count,
            "overlap_from_previous_tokens": 0,
            "token_start": 0,
            "token_end": body_token_count,
        }]

    if not policy["tokenizer_is_fast"]:
        raise _EncodingUnavailable("long_input_requires_fast_offsets")
    offset_ids, offsets = _tokenizer_result(
        tokenizer, text, add_special_tokens=False, offsets=True
    )
    if offsets is None:
        raise _EncodingUnavailable("tokenizer_offsets_unavailable")
    _validate_offsets(text, offset_ids, offsets)
    if len(offset_ids) != body_token_count:
        raise _EncodingUnavailable("tokenizer_offsets_count_mismatch")
    if not body_token_count:
        raise _EncodingUnavailable("long_input_has_no_offset_tokens")

    planned: list[dict] = []
    covered_token_end = 0
    previous_char_end = 0
    overlap_target = int(policy["overlap_tokens"])

    def try_start(start_token: int):
        minimum_end = covered_token_end + 1
        candidate_end = min(
            body_token_count,
            max(minimum_end, start_token + payload_capacity),
        )
        for requested_end in range(candidate_end, minimum_end - 1, -1):
            if start_token < 0 or start_token >= requested_end:
                continue
            if planned:
                char_start = min(offsets[start_token][0], previous_char_end)
            else:
                char_start = 0
            if requested_end == body_token_count:
                char_end = len(text)
            else:
                char_end = max(offsets[requested_end - 1][1], offsets[requested_end][0])
            char_start, char_end = _expand_to_complete_offset_boundaries(
                offsets, char_start, char_end
            )
            if planned and (
                char_start < planned[-1]["char_start"]
                or char_end < previous_char_end
            ):
                continue
            if not (0 <= char_start < char_end <= len(text)):
                continue
            if any(
                start < char_end and end > char_start
                and (start < char_start or end > char_end)
                for start, end in offsets
            ):
                continue

            # A codepoint may map to several tokens with the same offset span. Treat
            # that group as covered only when the complete character span is included.
            actual_covered_end = requested_end
            while (actual_covered_end < body_token_count
                   and offsets[actual_covered_end][1] <= char_end):
                actual_covered_end += 1
            if actual_covered_end <= covered_token_end:
                continue
            if any(
                offsets[index][0] < char_start or offsets[index][1] > char_end
                for index in range(covered_token_end, actual_covered_end)
            ):
                continue

            body = text[char_start:char_end]
            actual_count = _token_count(
                tokenizer, prompt + body, add_special_tokens=True
            )
            if actual_count > max_seq_length:
                continue
            actual_overlap = sum(
                1 for index in range(covered_token_end)
                if char_start <= offsets[index][0] and offsets[index][1] <= char_end
            )
            return {
                "char_start": char_start,
                "char_end": char_end,
                "encoded_token_count": actual_count,
                "new_token_weight": actual_covered_end - covered_token_end,
                "overlap_from_previous_tokens": actual_overlap,
                "token_start": start_token,
                "token_end": actual_covered_end,
            }
        return None

    while covered_token_end < body_token_count:
        if len(planned) >= int(policy["max_windows"]):
            raise _EncodingUnavailable("max_windows_exceeded")
        start_token = max(0, covered_token_end - overlap_target)
        window = try_start(start_token)
        if window is None and start_token < covered_token_end:
            # Drop this boundary's overlap only when it prevents forward progress.
            window = try_start(covered_token_end)
        if window is None or window["new_token_weight"] <= 0:
            raise _EncodingUnavailable("no_safe_window_makes_token_progress")
        if planned and window["char_start"] > previous_char_end:
            raise _EncodingUnavailable("window_character_coverage_gap")
        planned.append(window)
        previous_char_end = window["char_end"]
        covered_token_end = window["token_end"]

    if not planned or planned[0]["char_start"] != 0 or planned[-1]["char_end"] != len(text):
        raise _EncodingUnavailable("window_character_coverage_incomplete")
    if sum(window["new_token_weight"] for window in planned) != body_token_count:
        raise _EncodingUnavailable("window_token_coverage_incomplete")
    return raw_token_count, body_token_count, planned

def _public_window(window: dict) -> dict:
    return {
        "char_start": int(window["char_start"]),
        "char_end": int(window["char_end"]),
        "encoded_token_count": int(window["encoded_token_count"]),
        "new_token_weight": int(window["new_token_weight"]),
        "overlap_from_previous_tokens": int(window["overlap_from_previous_tokens"]),
    }


def _unavailable_result(values: list[str], semantic_only: bool, error: str, encoding: dict) -> dict:
    fallback = [] if semantic_only else [_hash_vec(text) for text in values]
    return {
        "vectors": fallback,
        "space": None,
        "semantic_available": False,
        "backend": "unavailable" if semantic_only else "ngram_fallback",
        "error": error,
        "encoding": encoding,
    }


def embed_texts_detailed(
    texts: list[str], *, semantic_only: bool = False, batch_size: int = 128
) -> dict:
    """Encode each input with a verified one-vector token-window policy."""
    values = [str(text or "") for text in texts]
    empty_encoding = {"policy": None, "inputs": []}
    if not values:
        return {
            "vectors": [], "space": None, "semantic_available": False,
            "backend": "empty_input", "error": None, "encoding": empty_encoding,
        }

    record, error = _load_model_record()
    if record is None:
        fallback = [] if semantic_only else [_hash_vec(text) for text in values]
        return {
            "vectors": fallback, "space": None, "semantic_available": False,
            "backend": "unavailable" if semantic_only else "ngram_fallback",
            "error": error or "local semantic model unavailable",
            "encoding": empty_encoding,
        }

    safe_batch_size = max(1, min(int(batch_size), 512))
    model = record["model"]
    diagnostics: list[dict] = []
    policy: dict | None = None
    query_cache_key: tuple | None = None
    try:
        tokenizer, prompt, payload_capacity, policy = _resolve_encoder_context(model)
        jobs: list[tuple[int, int]] = []
        for input_index, text in enumerate(values):
            raw_token_count, body_token_count, windows = _plan_input_windows(
                text, tokenizer, prompt, int(policy["max_seq_length"]),
                payload_capacity, policy,
            )
            diagnostics.append({
                "raw_token_count": raw_token_count,
                "body_token_count": body_token_count,
                "window_count": len(windows),
                "windows": [_public_window(window) for window in windows],
            })
            for window_index in range(len(windows)):
                jobs.append((input_index, window_index))

        if semantic_only and len(values) == 1 and len(values[0]) <= 4096:
            declared_dimension = _declared_embedding_dimension(model)
            if declared_dimension is not None:
                query_cache_key = _query_vector_cache_key(
                    record, policy, values[0], declared_dimension, safe_batch_size,
                )
                cached = _cached_query_result(query_cache_key)
                if cached is not None:
                    vector, space = cached
                    if (len(vector) == declared_dimension
                            and space.get("actual_dim") == declared_dimension):
                        record["space_id"] = space["id"]
                        return {
                            "vectors": [vector],
                            "space": space,
                            "semantic_available": True,
                            "backend": _EMBEDDING_BACKEND,
                            "error": None,
                            "encoding": {"policy": policy, "inputs": diagnostics},
                        }
                    # Treat a malformed cache value as a miss and remove it.
                    with _model_lock:
                        _query_vector_cache.pop(query_cache_key, None)

        # Encode bounded batches of raw slices; prompt application remains SentenceTransformer's own behavior.
        accumulators: list[list[float] | None] = [None] * len(values)
        output_vectors: list[list[float] | None] = [None] * len(values)
        accumulated_weights = [0] * len(values)
        dimension = 0
        for batch_start in range(0, len(jobs), safe_batch_size):
            batch_jobs = jobs[batch_start:batch_start + safe_batch_size]
            payloads = []
            for input_index, window_index in batch_jobs:
                window = diagnostics[input_index]["windows"][window_index]
                payloads.append(values[input_index][window["char_start"]:window["char_end"]])
            encoded = model.encode(payloads, normalize_embeddings=True)
            if hasattr(encoded, "tolist"):
                encoded = encoded.tolist()
            if not isinstance(encoded, (list, tuple)) or len(encoded) != len(batch_jobs):
                raise _EncodingUnavailable("embedding_batch_count_mismatch", policy, diagnostics)
            for (input_index, window_index), row in zip(batch_jobs, encoded):
                unit_vector, row_dimension = _validated_unit_vector(row, dimension)
                if dimension == 0:
                    dimension = row_dimension
                window = diagnostics[input_index]["windows"][window_index]
                if diagnostics[input_index]["window_count"] == 1:
                    # Preserve the pre-window one-vector path exactly for short/empty inputs.
                    output_vectors[input_index] = unit_vector
                    continue
                weight = int(window["new_token_weight"])
                if weight <= 0:
                    raise _EncodingUnavailable("long_window_has_no_new_token_weight", policy, diagnostics)
                if accumulators[input_index] is None:
                    accumulators[input_index] = [0.0] * dimension
                for index, value in enumerate(unit_vector):
                    accumulators[input_index][index] += value * weight
                accumulated_weights[input_index] += weight

        for input_index, text in enumerate(values):
            if output_vectors[input_index] is not None:
                continue
            expected_weight = int(diagnostics[input_index]["body_token_count"])
            if accumulated_weights[input_index] != expected_weight or expected_weight <= 0:
                raise _EncodingUnavailable("window_aggregation_weight_mismatch", policy, diagnostics)
            aggregate = accumulators[input_index]
            if aggregate is None:
                raise _EncodingUnavailable("window_aggregation_missing", policy, diagnostics)
            aggregate_vector, aggregate_dimension = _validated_unit_vector(aggregate, dimension)
            if aggregate_dimension != dimension:
                raise _EncodingUnavailable("window_aggregation_dimension_changed", policy, diagnostics)
            output_vectors[input_index] = aggregate_vector

        if dimension <= 0 or any(vector is None for vector in output_vectors):
            raise _EncodingUnavailable("embedding_output_incomplete", policy, diagnostics)
        vectors = [vector for vector in output_vectors if vector is not None]
    except _EncodingUnavailable as exc:
        encoding = {"policy": exc.policy or policy, "inputs": exc.inputs or diagnostics}
        return _unavailable_result(values, semantic_only, exc.code, encoding)
    except Exception as exc:
        encoding = {"policy": policy, "inputs": diagnostics}
        return _unavailable_result(
            values, semantic_only,
            f"local semantic encoding failed: {type(exc).__name__}", encoding,
        )

    space = _space_identity(record, dimension, policy)
    record["space_id"] = space["id"]
    if (query_cache_key is not None and len(vectors) == 1
            and query_cache_key[3] == space["actual_dim"]
            and len(vectors[0]) == space["actual_dim"]):
        _remember_query_vector(query_cache_key, vectors[0], space)
    return {
        "vectors": vectors,
        "space": space,
        "semantic_available": True,
        "backend": _EMBEDDING_BACKEND,
        "error": None,
        "encoding": {"policy": policy, "inputs": diagnostics},
    }

def embed_text(text: str) -> list[float]:
    """Embed a single text; prefers BGE when installed, falls back to n-grams."""
    vectors = embed_texts([text])
    return vectors[0] if vectors else []


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Backward-compatible vectors; callers must use detailed identity for cosine."""
    values = [str(text or "") for text in texts]
    detail = embed_texts_detailed(values)
    return detail["vectors"]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def encode_embedding(vector: list[float]) -> bytes:
    return json.dumps(vector, separators=(",", ":")).encode("utf-8")


def decode_embedding(blob: bytes | str | None) -> list[float]:
    if blob is None:
        return []
    try:
        if isinstance(blob, (bytes, bytearray)):
            text = bytes(blob).decode("utf-8")
        else:
            text = blob
        parsed = json.loads(text)
        return [float(v) for v in parsed] if isinstance(parsed, list) else []
    except Exception:
        return []
