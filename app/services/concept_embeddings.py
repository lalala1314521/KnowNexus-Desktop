"""Verified vector identities and deterministic text for concept embeddings."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping

from app.memory.embeddings import embed_texts_detailed
from app.memory.repos.concept_repo import concept_representation_sha256, concept_representation_text


class ConceptVector(list[float]):
    """List-compatible vector carrying the facts needed for safe comparison."""

    def __init__(
        self,
        values: list[float],
        *,
        space_id: str | None,
        representation_sha256: str,
    ) -> None:
        super().__init__(values)
        self.space_id = space_id
        self.representation_sha256 = representation_sha256


def _embedding_space_id(space: object) -> str | None:
    if not isinstance(space, Mapping):
        return None
    try:
        provider = str(space.get("provider") or "").strip()
        model = str(space.get("model") or "").strip()
        dimension = int(space.get("actual_dim"))
        preprocessing = str(space.get("preprocess_fingerprint") or "").strip()
        normalized = space.get("normalized")
        revision = space.get("verified_revision")
        if not provider or not model or not preprocessing or dimension < 1 or normalized is not True:
            return None
        identity = {
            "provider": provider,
            "model": model,
            "verified_revision": str(revision).strip() if revision else None,
            "actual_dim": dimension,
            "preprocess_fingerprint": preprocessing,
            "normalized": True,
        }
        if revision:
            scope = "verified"
        else:
            nonce = str(space.get("session_nonce") or "").strip()
            if not nonce:
                return None
            identity["session_nonce"] = nonce
            scope = "runtime"
        canonical = json.dumps(identity, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
        fingerprint = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        return f"concept-space/v1/{scope}/{fingerprint}"
    except (TypeError, ValueError):
        return None


def encode_concept_representations(
    representations: list[tuple[str, str | None]],
) -> list[ConceptVector]:
    """Batch-encode canonical-label/summary texts without semantic fallbacks."""
    texts = [concept_representation_text(label, summary) for label, summary in representations]
    if not texts:
        return []
    unique_texts = list(dict.fromkeys(texts))
    text_indexes = {text: index for index, text in enumerate(unique_texts)}
    detailed = embed_texts_detailed(unique_texts, semantic_only=True)
    raw_vectors = detailed.get("vectors") if isinstance(detailed, dict) else None
    space_id = (
        _embedding_space_id(detailed.get("space"))
        if isinstance(detailed, dict) and detailed.get("semantic_available") is True
        else None
    )
    vectors = (
        raw_vectors
        if isinstance(raw_vectors, list) and len(raw_vectors) == len(unique_texts)
        else []
    )
    if not vectors or any(not isinstance(vector, list) or not vector for vector in vectors):
        vectors = []
        space_id = None
    result: list[ConceptVector] = []
    for index in range(len(texts)):
        vector_index = text_indexes[texts[index]]
        vector = (
            vectors[vector_index]
            if vectors and isinstance(vectors[vector_index], list)
            else []
        )
        result.append(ConceptVector(
            vector if space_id else [],
            space_id=space_id,
            representation_sha256=concept_representation_sha256(
                representations[index][0], representations[index][1]
            ),
        ))
    return result


def encode_concept_representation(canonical_label: str, summary: str | None) -> ConceptVector:
    return encode_concept_representations([(canonical_label, summary)])[0]
