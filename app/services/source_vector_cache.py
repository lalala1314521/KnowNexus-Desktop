"""Bounded process-local cache for decoded active source-vector snapshots."""

from __future__ import annotations

import math
import threading
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Any, Iterable, Iterator

MAX_SNAPSHOT_BYTES = 256 * 1024 * 1024
# Reserve substantially more than the compact Python metadata currently uses.
_METADATA_BUDGET_PER_ROW = 256
_BUILD_TRANSIENT_BUDGET = 8 * 1024 * 1024
_SCORING_TRANSIENT_BYTES_PER_ROW = 8
_MAX_BUILD_BATCH_SIZE = 64
_MIN_VECTOR_BLOB_BYTES = 4096
_MAX_VECTOR_BLOB_BYTES_PER_DIM = 64
_DECODED_FLOAT_BYTES_PER_DIM = 96
_BUILD_ROW_FIXED_OVERHEAD = 4096


@dataclass(frozen=True)
class VectorSnapshot:
    key: str
    matrix: Any
    norms: Any
    valid_rows: Any
    chunk_ids: tuple[str, ...]
    source_version_ids: tuple[str, ...]
    source_version_slots: Any
    chunk_indices: Any
    scanned_count: int
    estimated_bytes: int


_lock = threading.RLock()
_condition = threading.Condition(_lock)
_build_lock = threading.Lock()
_snapshot: VectorSnapshot | None = None
_active_readers = 0
_replacing = False


def _load_numpy():
    try:
        import numpy
    except ImportError:
        return None
    return numpy


def snapshot_build_limits(dimension: int) -> tuple[int, int] | None:
    """Bound fetched blob batches and decoder temporaries within the build reserve."""
    if not isinstance(dimension, int) or isinstance(dimension, bool) or dimension <= 0:
        return None
    max_vector_blob_bytes = max(_MIN_VECTOR_BLOB_BYTES, dimension * _MAX_VECTOR_BLOB_BYTES_PER_DIM)
    estimated_row_transient = (
        max_vector_blob_bytes
        + dimension * _DECODED_FLOAT_BYTES_PER_DIM
        + _BUILD_ROW_FIXED_OVERHEAD
    )
    batch_size = min(_MAX_BUILD_BATCH_SIZE, _BUILD_TRANSIENT_BUDGET // estimated_row_transient)
    if batch_size < 1:
        return None
    return int(batch_size), int(max_vector_blob_bytes)


def clear_source_vector_cache() -> None:
    """Drop the sole retained decoded snapshot."""
    global _snapshot, _replacing
    with _build_lock:
        with _condition:
            _replacing = True
            while _active_readers:
                _condition.wait()
            _snapshot = None
            _replacing = False
            _condition.notify_all()


@contextmanager
def source_vector_snapshot_lease(key: str) -> Iterator[VectorSnapshot | None]:
    """Atomically lease the cached snapshot matching ``key``, if present."""
    global _active_readers
    leased: VectorSnapshot | None = None
    with _condition:
        while _replacing:
            _condition.wait()
        if _snapshot is not None and _snapshot.key == key:
            leased = _snapshot
            _active_readers += 1
    try:
        yield leased
    finally:
        if leased is not None:
            with _condition:
                # Drop this reference before allowing a replacement allocation.
                leased = None
                _active_readers -= 1
                if _active_readers == 0:
                    _condition.notify_all()


def _estimate_snapshot_bytes(row_count: int, dimension: int, version_ids: Iterable[str]) -> int:
    if row_count < 0 or dimension <= 0:
        return MAX_SNAPSHOT_BYTES + 1
    matrix_bytes = row_count * dimension * 8
    auxiliary_bytes = row_count * (
        8 + 1 + 4 + 4 + _METADATA_BUDGET_PER_ROW + _SCORING_TRANSIENT_BYTES_PER_ROW
    )
    version_bytes = sum(len(item.encode("utf-8")) + 64 for item in version_ids)
    return matrix_bytes + auxiliary_bytes + version_bytes + _BUILD_TRANSIENT_BUDGET


def build_source_vector_snapshot(
    manifest: dict,
    row_batches: Iterable[list[dict]],
) -> str | None:
    """Build at most one large snapshot and return only its key, never its arrays."""
    global _snapshot, _replacing
    key = manifest.get("key") if isinstance(manifest, dict) else None
    with _build_lock:
        with _lock:
            cached_key = (
                _snapshot.key
                if isinstance(key, str) and _snapshot is not None and _snapshot.key == key
                else None
            )
        if cached_key is not None:
            return cached_key
        with _condition:
            _replacing = True
            while _active_readers:
                _condition.wait()
            # Release the previous large matrix before allocating its successor.
            _snapshot = None
        try:
            snapshot = _build_source_vector_snapshot_unlocked(manifest, row_batches)
            if snapshot is not None:
                with _condition:
                    _snapshot = snapshot
                snapshot_key = snapshot.key
                snapshot = None
                return snapshot_key
            return None
        finally:
            with _condition:
                _replacing = False
                _condition.notify_all()


def _build_source_vector_snapshot_unlocked(
    manifest: dict,
    row_batches: Iterable[list[dict]],
) -> VectorSnapshot | None:
    """Decode bounded DB batches into one float64 matrix, without retaining blobs.

    A missing NumPy runtime, incomplete/unexpected stream, or over-budget matrix
    returns ``None`` so the caller can use the original streaming scorer.
    """
    key = manifest.get("key")
    row_count = manifest.get("row_count")
    dimension = manifest.get("dimension")
    if (not isinstance(key, str) or not key
            or not isinstance(row_count, int) or isinstance(row_count, bool)
            or not isinstance(dimension, int) or isinstance(dimension, bool)
            or row_count <= 0 or dimension <= 0):
        return None

    manifest_versions = manifest.get("versions")
    if not isinstance(manifest_versions, list):
        return None
    version_ids = tuple(str(item[1]) for item in manifest_versions if len(item) >= 2)
    version_to_slot = {version_id: index for index, version_id in enumerate(version_ids)}
    if len(version_to_slot) != len(version_ids):
        return None
    estimated_bytes = _estimate_snapshot_bytes(row_count, dimension, version_ids)
    if estimated_bytes > MAX_SNAPSHOT_BYTES:
        return None
    build_limits = snapshot_build_limits(dimension)
    if build_limits is None:
        return None
    _, max_vector_blob_bytes = build_limits

    numpy = _load_numpy()
    if numpy is None:
        return None

    from app.memory.embeddings import decode_embedding

    try:
        matrix = numpy.zeros((row_count, dimension), dtype=numpy.float64)
        norms = numpy.zeros(row_count, dtype=numpy.float64)
        valid_rows = numpy.zeros(row_count, dtype=numpy.bool_)
        version_slots = numpy.empty(row_count, dtype=numpy.uint32)
        chunk_indices = numpy.empty(row_count, dtype=numpy.uint32)
        chunk_ids: list[str] = []
        cursor = 0
        chunk_id_extra_bytes = 0

        for batch in row_batches:
            for row in batch:
                if cursor >= row_count:
                    return None
                chunk_id = row.get("id")
                source_version_id = row.get("source_version_id")
                chunk_index = row.get("chunk_index")
                if (not isinstance(chunk_id, str) or not chunk_id
                        or not isinstance(source_version_id, str)
                        or source_version_id not in version_to_slot
                        or not isinstance(chunk_index, int) or isinstance(chunk_index, bool)
                        or chunk_index < 0 or chunk_index > 0xFFFFFFFF):
                    return None
                vector_blob = row.get("vector_blob")
                vector_blob_length = row.get("vector_blob_length")
                if vector_blob_length is None:
                    if isinstance(vector_blob, (bytes, bytearray, memoryview)):
                        vector_blob_length = len(vector_blob)
                    elif isinstance(vector_blob, str):
                        vector_blob_length = len(vector_blob.encode("utf-8"))
                    elif vector_blob is None:
                        vector_blob_length = 0
                    else:
                        return None
                if (not isinstance(vector_blob_length, int)
                        or isinstance(vector_blob_length, bool)
                        or vector_blob_length < 0
                        or vector_blob_length > max_vector_blob_bytes):
                    return None
                if isinstance(vector_blob, (bytes, bytearray)):
                    comma_count = vector_blob.count(b",")
                elif isinstance(vector_blob, str):
                    comma_count = vector_blob.count(",")
                elif vector_blob is None:
                    comma_count = 0
                else:
                    return None
                if comma_count > dimension - 1:
                    return None
                chunk_id_extra_bytes += max(0, len(chunk_id.encode("utf-8")) - 160)
                if estimated_bytes + chunk_id_extra_bytes > MAX_SNAPSHOT_BYTES:
                    return None

                chunk_ids.append(chunk_id)
                version_slots[cursor] = version_to_slot[source_version_id]
                chunk_indices[cursor] = chunk_index
                vector = decode_embedding(vector_blob)
                if vector and len(vector) == dimension and all(math.isfinite(value) for value in vector):
                    squared_norm = sum(value * value for value in vector)
                    if math.isfinite(squared_norm):
                        norms[cursor] = math.sqrt(squared_norm)
                        matrix[cursor, :] = vector
                        valid_rows[cursor] = True
                cursor += 1
                vector = None

        if cursor != row_count or len(chunk_ids) != row_count:
            return None

        # The scorer treats this matrix and its auxiliary arrays as immutable.
        matrix.flags.writeable = False
        norms.flags.writeable = False
        valid_rows.flags.writeable = False
        version_slots.flags.writeable = False
        chunk_indices.flags.writeable = False
        snapshot = VectorSnapshot(
            key=key,
            matrix=matrix,
            norms=norms,
            valid_rows=valid_rows,
            chunk_ids=tuple(chunk_ids),
            source_version_ids=version_ids,
            source_version_slots=version_slots,
            chunk_indices=chunk_indices,
            scanned_count=row_count,
            estimated_bytes=estimated_bytes + chunk_id_extra_bytes,
        )
    except (MemoryError, OverflowError, ValueError, TypeError):
        return None

    return snapshot
