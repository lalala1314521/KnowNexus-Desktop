"""Learning path planning from dependency edges on the concept graph."""

from collections import deque

from app.memory import repository
from app.memory.repos.concept_repo import find_concept_alias_candidates

_DEPENDENCY_TYPES = {"depends", "extends", "prerequisite", "cause"}
_TARGET_CANDIDATE_READ_LIMIT = 51
_TARGET_CANDIDATE_RESPONSE_LIMIT = 50


class AmbiguousLearningTargetError(ValueError):
    """A name matched multiple concepts and needs an explicit concept ID."""

    def __init__(self, candidates: list[dict], *, has_more: bool):
        super().__init__("目标名称对应多个概念，请通过概念ID选择。")
        self.candidates = candidates
        self.has_more = has_more


def _candidate_details(matches: list[dict]) -> tuple[list[dict], bool]:
    """Return bounded, display-safe candidates without ranking a winner."""
    has_more = len(matches) > _TARGET_CANDIDATE_RESPONSE_LIMIT
    details: list[dict] = []
    for match in matches[:_TARGET_CANDIDATE_RESPONSE_LIMIT]:
        concept_id = match.get("concept_id") or match.get("id")
        if not isinstance(concept_id, str) or not concept_id.strip():
            continue
        concept = match
        if "domain_id" not in match:
            concept = repository.get_concept(concept_id) or match
        details.append({
            "concept_id": concept_id,
            "canonical_label": str(concept.get("canonical_label") or ""),
            "summary": str(concept.get("summary") or "")[:2000],
            "domain_id": concept.get("domain_id"),
        })
    details.sort(key=lambda item: item["concept_id"])
    return details, has_more


def _raise_if_ambiguous(matches: list[dict]) -> None:
    if len(matches) <= 1:
        return
    candidates, has_more = _candidate_details(matches)
    raise AmbiguousLearningTargetError(candidates, has_more=has_more)


def build_learning_path(
    target_id: str,
    max_depth: int = 6,
) -> list[dict]:
    target = repository.get_concept(target_id)
    if not target:
        return []
    links = repository.list_concept_links(limit=100000, min_confidence=0.0)
    incoming: dict[str, list[str]] = {}
    for link in links:
        if link["relation_type"] not in _DEPENDENCY_TYPES:
            continue
        incoming.setdefault(link["to_concept"], []).append(link["from_concept"])

    depth: dict[str, int] = {target_id: 0}
    queue = deque([target_id])
    while queue:
        current = queue.popleft()
        if depth[current] >= max_depth:
            continue
        for predecessor in incoming.get(current, []):
            if predecessor in depth:
                continue
            depth[predecessor] = depth[current] + 1
            queue.append(predecessor)

    path_ids = sorted(depth, key=lambda cid: (depth[cid], cid))
    path = [
        c for c in (repository.get_concept(cid) for cid in path_ids) if c
    ]
    mastery = repository.get_concept_mastery()
    for concept in path:
        state = mastery.get(concept["id"], {})
        concept["learning_status"] = state.get("mastery", "new")
        concept["retrievability"] = state.get("retrievability")
    return path


def resolve_target(query: str = "", *, concept_id: str | None = None) -> dict | None:
    """Resolve a unique name or an explicit ID; never rank ambiguous matches."""
    if concept_id is not None:
        explicit_id = concept_id.strip()
        return repository.get_concept(explicit_id) if explicit_id else None

    normalized_query = (query or "").strip()
    if not normalized_query:
        return None

    exact_matches = find_concept_alias_candidates(
        normalized_query,
        limit=_TARGET_CANDIDATE_READ_LIMIT,
    )
    _raise_if_ambiguous(exact_matches)
    if exact_matches:
        concept_id = exact_matches[0].get("concept_id")
        return repository.get_concept(str(concept_id)) if concept_id else None

    fuzzy_matches = repository.search_concepts(
        normalized_query,
        limit=_TARGET_CANDIDATE_READ_LIMIT,
    )
    _raise_if_ambiguous(fuzzy_matches)
    if not fuzzy_matches:
        return None
    concept_id = fuzzy_matches[0].get("id")
    return repository.get_concept(str(concept_id)) if concept_id else None
