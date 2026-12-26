"""Deterministic, transactionally applied generated-domain refresh primitives.

This is intentionally a service boundary, not a background-job entry point.
Callers capture an explicit database identity, compute without holding a SQL
transaction, then apply through a short write transaction.
"""

from __future__ import annotations

from collections import Counter
from pathlib import Path
from typing import Any

from app.memory import database
from app.memory.repos import domain_refresh_repo as repo


DomainInputSnapshot = repo.DomainInputSnapshot
DomainRefreshPlan = repo.DomainRefreshPlan
DomainRefreshError = repo.DomainRefreshError
DomainInputChanged = repo.DomainInputChanged
DomainDatabaseMismatch = repo.DomainDatabaseMismatch
DomainRefreshPlanInvalid = repo.DomainRefreshPlanInvalid


def capture_domain_input(database_path: str | Path) -> DomainInputSnapshot:
    """Capture one consistent clustering projection from the explicit DB."""
    target = repo.canonical_database_path(database_path)
    conn = database.get_connection(target)
    try:
        conn.execute("BEGIN")
        snapshot = repo.capture_domain_input(conn, database_path=target)
        conn.commit()
        return snapshot
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def compute_domain_plan(snapshot: DomainInputSnapshot) -> DomainRefreshPlan:
    """Pure deterministic 24-round in-place, quality-weighted label propagation."""
    repo._validate_snapshot(snapshot)
    concept_by_id = {item.id: item for item in snapshot.concepts}
    concept_ids = sorted(concept_by_id)
    adjacency: dict[str, dict[str, int]] = {concept_id: {} for concept_id in concept_ids}
    for link in snapshot.links:
        if link.from_concept not in adjacency or link.to_concept not in adjacency:
            raise DomainRefreshPlanInvalid("captured link references a non-eligible concept")
        # Parallel edges and reverse duplicates are one vote per neighbor.
        # A repeated extraction must never outweigh an explicit confirmation.
        a, b = link.from_concept, link.to_concept
        if a != b and link.weight > adjacency[a].get(b, 0):
            adjacency[a][b] = adjacency[b][a] = link.weight

    labels = {concept_id: concept_id for concept_id in concept_ids}
    for _ in range(24):
        changed = False
        for concept_id in concept_ids:
            if not adjacency[concept_id]:
                continue
            counts: Counter[str] = Counter()
            for neighbor, weight in adjacency[concept_id].items():
                counts[labels[neighbor]] += weight
            largest = max(counts.values())
            chosen = min(label for label, count in counts.items() if count == largest)
            if labels[concept_id] != chosen:
                labels[concept_id] = chosen
                changed = True
        if not changed:
            break

    members_by_label: dict[str, list[str]] = {}
    for concept_id in concept_ids:
        members_by_label.setdefault(labels[concept_id], []).append(concept_id)
    member_groups = sorted(
        (tuple(sorted(members)) for members in members_by_label.values()),
    )

    clusters: list[repo.GeneratedDomain] = []
    for index, members in enumerate(member_groups):
        representative = min(
            members,
            key=lambda concept_id: (
                -sum(adjacency[concept_id].values()),
                -int(concept_by_id[concept_id].mention_count),
                concept_id,
            ),
        )
        name = concept_by_id[representative].canonical_label or f"领域 {index + 1}"
        clusters.append(repo.GeneratedDomain(
            generated_key=repo.generated_key_for_members(members),
            member_ids=members,
            representative_id=representative,
            name=name,
            color=repo.PALETTE[index % len(repo.PALETTE)],
        ))
    domain_rows = tuple(clusters)
    plan = repo.DomainRefreshPlan(
        algorithm_version=repo.ALGORITHM_VERSION,
        input_sha256=snapshot.input_sha256,
        domains=domain_rows,
        plan_sha256=repo.plan_sha256(
            repo.ALGORITHM_VERSION, snapshot.input_sha256, domain_rows,
        ),
    )
    repo.validate_domain_plan(snapshot, plan)
    return plan


def apply_domain_plan(
    database_path: str | Path,
    snapshot: DomainInputSnapshot,
    plan: DomainRefreshPlan,
) -> dict[str, Any]:
    """CAS and replace generated outputs atomically on the captured DB only."""
    target = repo.canonical_database_path(database_path)
    if target != snapshot.database_path:
        raise DomainDatabaseMismatch("apply path differs from the captured database")
    conn = database.get_connection(target)
    try:
        conn.execute("BEGIN IMMEDIATE")
        result = repo.apply_domain_plan(conn, snapshot, plan)
        conn.commit()
        return result
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()

