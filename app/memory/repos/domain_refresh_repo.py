"""Transactional repository primitives for deterministic generated domains.

This module deliberately does not own a job table or open connections. Callers
capture on one short read transaction and apply on one ``BEGIN IMMEDIATE``
transaction so a future bounded worker can add its own durable run protocol.
"""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable


ALGORITHM_VERSION = "weighted-label-propagation/v2"
# Membership identity stays stable when the algorithm changes but the group does not.
_MEMBERSHIP_VERSION = "label-propagation/v1"
PALETTE: tuple[str, ...] = (
    "#4A8DFF", "#10B981", "#FF7A45", "#F59E0B",
    "#7B5CD6", "#EC4899", "#14B8A6", "#8B5CF6",
)
MAX_DOMAIN_ID_ATTEMPTS = 16


class DomainRefreshError(RuntimeError):
    """Base class for a domain-refresh operation that did not apply."""


class DomainInputChanged(DomainRefreshError):
    """The captured clustering input no longer matches the database."""


class DomainDatabaseMismatch(DomainRefreshError):
    """A captured input was supplied with a different database file."""


class DomainRefreshPlanInvalid(DomainRefreshError):
    """A computed result does not form a valid complete partition."""


class DomainRefreshSchemaError(DomainRefreshError):
    """The additive snapshot schema has not been initialized."""


class DomainRefreshIDAllocationError(DomainRefreshError):
    """A safe generated domain ID could not be allocated within the bound."""


@dataclass(frozen=True, slots=True)
class DomainConceptInput:
    id: str
    canonical_label: str
    mention_count: int


@dataclass(frozen=True, slots=True)
class DomainLinkInput:
    id: str
    from_concept: str
    to_concept: str
    status: str | None
    weight: int


@dataclass(frozen=True, slots=True)
class DomainInputSnapshot:
    db_uuid: str
    domain_input_revision: int
    database_path: str
    concepts: tuple[DomainConceptInput, ...]
    links: tuple[DomainLinkInput, ...]
    input_sha256: str


@dataclass(frozen=True, slots=True)
class GeneratedDomain:
    generated_key: str
    member_ids: tuple[str, ...]
    representative_id: str
    name: str
    color: str


@dataclass(frozen=True, slots=True)
class DomainRefreshPlan:
    """Internal output from ``compute_domain_plan``; digest is not a signature."""

    algorithm_version: str
    input_sha256: str
    domains: tuple[GeneratedDomain, ...]
    plan_sha256: str


def canonical_database_path(database_path: str | os.PathLike[str]) -> str:
    value = str(database_path).strip()
    if not value or value == ":memory:":
        raise ValueError("domain refresh requires an explicit file-backed database path")
    return os.path.normcase(str(Path(value).expanduser().resolve(strict=False)))


def _connection_database_path(conn: sqlite3.Connection) -> str:
    row = conn.execute("PRAGMA database_list").fetchone()
    if row is None or not row[2]:
        raise DomainDatabaseMismatch("domain refresh requires a file-backed main database")
    return canonical_database_path(str(row[2]))


def _require_transaction(conn: sqlite3.Connection, *, write: bool = False) -> None:
    if not conn.in_transaction:
        action = "apply" if write else "capture"
        raise RuntimeError(f"domain refresh {action} requires a caller-owned transaction")


def _canonical_json(value: Any) -> bytes:
    return json.dumps(
        value, ensure_ascii=True, sort_keys=True, separators=(",", ":"),
    ).encode("utf-8")


def _input_payload(
    db_uuid: str,
    revision: int,
    concepts: Iterable[DomainConceptInput],
    links: Iterable[DomainLinkInput],
) -> dict[str, Any]:
    return {
        "algorithm_version": ALGORITHM_VERSION,
        "db_uuid": db_uuid,
        "domain_input_revision": int(revision),
        "concepts": [
            {"id": row.id, "canonical_label": row.canonical_label,
             "mention_count": int(row.mention_count)}
            for row in sorted(concepts, key=lambda item: item.id)
        ],
        "links": [
            {"id": row.id, "from_concept": row.from_concept,
             "to_concept": row.to_concept, "status": row.status, "weight": row.weight}
            for row in sorted(links, key=lambda item: item.id)
        ],
    }


def input_sha256(
    db_uuid: str,
    revision: int,
    concepts: Iterable[DomainConceptInput],
    links: Iterable[DomainLinkInput],
) -> str:
    return hashlib.sha256(_canonical_json(_input_payload(db_uuid, revision, concepts, links))).hexdigest()


def generated_key_for_members(member_ids: Iterable[str]) -> str:
    members = tuple(sorted(str(value) for value in member_ids))
    if not members or len(set(members)) != len(members):
        raise DomainRefreshPlanInvalid("generated domain members must be non-empty and unique")
    digest = hashlib.sha256(_canonical_json({
        "algorithm_version": _MEMBERSHIP_VERSION,
        "members": list(members),
    })).hexdigest()
    return f"{_MEMBERSHIP_VERSION}:{digest}"


def plan_sha256(
    algorithm_version: str,
    source_sha256: str,
    domains: Iterable[GeneratedDomain],
) -> str:
    rows = [
        {
            "generated_key": item.generated_key,
            "member_ids": list(item.member_ids),
            "representative_id": item.representative_id,
            "name": item.name,
            "color": item.color,
        }
        for item in domains
    ]
    return hashlib.sha256(_canonical_json({
        "algorithm_version": algorithm_version,
        "input_sha256": source_sha256,
        "domains": rows,
    })).hexdigest()


def capture_domain_input(
    conn: sqlite3.Connection,
    *,
    database_path: str | os.PathLike[str],
) -> DomainInputSnapshot:
    """Read the complete frozen clustering projection using ``conn`` only."""
    _require_transaction(conn)
    target_path = canonical_database_path(database_path)
    if _connection_database_path(conn) != target_path:
        raise DomainDatabaseMismatch("capture connection does not match the explicit database path")
    _ensure_snapshot_schema(conn)
    metadata = conn.execute(
        "SELECT db_uuid, domain_input_revision FROM knowledge_db_metadata WHERE singleton_id = 1"
    ).fetchone()
    if metadata is None:
        raise DomainRefreshSchemaError("galaxy snapshot metadata has not been initialized")

    concepts = tuple(
        DomainConceptInput(
            id=str(row["id"]),
            canonical_label=str(row["canonical_label"] or ""),
            mention_count=int(row["mention_count"] or 0),
        )
        for row in conn.execute(
            """SELECT c.id, c.canonical_label, c.mention_count
                 FROM galaxy_current_concepts c
                 LEFT JOIN domains d ON d.id = c.domain_id
                WHERE c.domain_id IS NULL OR d.owner_kind = 'generated'
                ORDER BY c.id ASC"""
        ).fetchall()
    )
    links = tuple(
        DomainLinkInput(
            id=str(row["id"]),
            from_concept=str(row["from_concept"]),
            to_concept=str(row["to_concept"]),
            status=None if row["status"] is None else str(row["status"]),
            weight=int(row["cluster_weight"]),
        )
        for row in conn.execute(
            """SELECT l.id, l.from_concept, l.to_concept, l.status, l.cluster_weight
                 FROM galaxy_projected_links l
                 JOIN concepts a ON a.id = l.from_concept
                 LEFT JOIN domains da ON da.id = a.domain_id
                 JOIN concepts b ON b.id = l.to_concept
                 LEFT JOIN domains db ON db.id = b.domain_id
                WHERE l.status IS NOT 'rejected'
                  AND (a.domain_id IS NULL OR da.owner_kind = 'generated')
                  AND (b.domain_id IS NULL OR db.owner_kind = 'generated')
                ORDER BY l.id ASC"""
        ).fetchall()
    )
    db_uuid = str(metadata["db_uuid"])
    revision = int(metadata["domain_input_revision"])
    digest = input_sha256(db_uuid, revision, concepts, links)
    return DomainInputSnapshot(
        db_uuid=db_uuid,
        domain_input_revision=revision,
        database_path=target_path,
        concepts=concepts,
        links=links,
        input_sha256=digest,
    )


def _ensure_snapshot_schema(conn: sqlite3.Connection) -> None:
    tables = {str(row[0]) for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if "knowledge_db_metadata" not in tables:
        raise DomainRefreshSchemaError("galaxy snapshot schema has not been initialized")
    domain_columns = {str(row[1]) for row in conn.execute("PRAGMA table_info(domains)")}
    if not {"owner_kind", "generated_key"}.issubset(domain_columns):
        raise DomainRefreshSchemaError("generated-domain metadata has not been initialized")


def _validate_snapshot(snapshot: DomainInputSnapshot) -> None:
    if not snapshot.db_uuid or not snapshot.database_path:
        raise DomainRefreshPlanInvalid("captured input identity is incomplete")
    if canonical_database_path(snapshot.database_path) != snapshot.database_path:
        raise DomainRefreshPlanInvalid("captured database path is not canonical")
    if snapshot.domain_input_revision < 0:
        raise DomainRefreshPlanInvalid("captured input revision is invalid")
    concept_ids = [item.id for item in snapshot.concepts]
    link_ids = [item.id for item in snapshot.links]
    if any(not value for value in concept_ids + link_ids):
        raise DomainRefreshPlanInvalid("captured input contains an empty identity")
    if len(set(concept_ids)) != len(concept_ids):
        raise DomainRefreshPlanInvalid("captured concepts are not unique")
    if len(set(link_ids)) != len(link_ids):
        raise DomainRefreshPlanInvalid("captured links are not unique")
    concept_id_set = set(concept_ids)
    if any(
        item.status == "rejected"
        or type(item.weight) is not int or item.weight not in (0, 1, 2, 4)
        or item.from_concept not in concept_id_set
        or item.to_concept not in concept_id_set
        for item in snapshot.links
    ):
        raise DomainRefreshPlanInvalid("captured links must be non-rejected and have eligible endpoints")
    if any(item.mention_count < 0 for item in snapshot.concepts):
        raise DomainRefreshPlanInvalid("captured mention count is invalid")
    expected = input_sha256(
        snapshot.db_uuid, snapshot.domain_input_revision, snapshot.concepts, snapshot.links,
    )
    if expected != snapshot.input_sha256:
        raise DomainRefreshPlanInvalid("captured input digest does not match its rows")


def validate_domain_plan(snapshot: DomainInputSnapshot, plan: DomainRefreshPlan) -> None:
    """Check internal plan consistency without rerunning label propagation.

    The digest detects accidental mutation, not a hostile caller who can reseal
    a plan. This apply primitive is not an external API; the service obtains
    plans from the pure compute function and validates their partition and
    display fields before writing.
    """
    _validate_snapshot(snapshot)
    if plan.algorithm_version != ALGORITHM_VERSION or plan.input_sha256 != snapshot.input_sha256:
        raise DomainRefreshPlanInvalid("domain plan is bound to a different algorithm or input")
    if plan.plan_sha256 != plan_sha256(plan.algorithm_version, plan.input_sha256, plan.domains):
        raise DomainRefreshPlanInvalid("domain plan digest does not match its output")
    concept_ids = {item.id for item in snapshot.concepts}
    concepts_by_id = {item.id: item for item in snapshot.concepts}
    adjacency: dict[str, set[str]] = {concept_id: set() for concept_id in concept_ids}
    for link in snapshot.links:
        if link.from_concept not in adjacency or link.to_concept not in adjacency:
            raise DomainRefreshPlanInvalid("captured link references a non-eligible concept")
        adjacency[link.from_concept].add(link.to_concept)
        adjacency[link.to_concept].add(link.from_concept)
    assigned: list[str] = []
    seen_keys: set[str] = set()
    prior_members: tuple[str, ...] | None = None
    for cluster_index, cluster in enumerate(plan.domains):
        members = cluster.member_ids
        if not members or members != tuple(sorted(members)) or len(set(members)) != len(members):
            raise DomainRefreshPlanInvalid("domain plan members must be sorted and unique")
        if prior_members is not None and members <= prior_members:
            raise DomainRefreshPlanInvalid("domain plan clusters are not in canonical order")
        prior_members = members
        if cluster.generated_key != generated_key_for_members(members):
            raise DomainRefreshPlanInvalid("generated key does not match its member digest")
        if cluster.generated_key in seen_keys:
            raise DomainRefreshPlanInvalid("domain plan repeats a generated key")
        seen_keys.add(cluster.generated_key)
        if any(member not in concept_ids for member in members):
            raise DomainRefreshPlanInvalid("domain plan contains a protected or unknown concept")
        expected_representative = min(
            members,
            key=lambda concept_id: (
                -len(adjacency[concept_id]),
                -int(concepts_by_id[concept_id].mention_count),
                concept_id,
            ),
        )
        if cluster.representative_id != expected_representative:
            raise DomainRefreshPlanInvalid("representative does not match degree/mention/id ordering")
        expected_name = concepts_by_id[expected_representative].canonical_label or f"领域 {cluster_index + 1}"
        if cluster.name != expected_name:
            raise DomainRefreshPlanInvalid("generated name does not match its representative")
        if cluster.color != PALETTE[cluster_index % len(PALETTE)]:
            raise DomainRefreshPlanInvalid("generated color does not match the fixed cluster palette")
        assigned.extend(members)
    if len(assigned) != len(set(assigned)) or set(assigned) != concept_ids:
        raise DomainRefreshPlanInvalid("domain plan must partition every eligible concept exactly once")


def apply_domain_plan(
    conn: sqlite3.Connection,
    snapshot: DomainInputSnapshot,
    plan: DomainRefreshPlan,
) -> dict[str, Any]:
    """Apply a complete plan on a caller-owned ``BEGIN IMMEDIATE`` connection."""
    _require_transaction(conn, write=True)
    validate_domain_plan(snapshot, plan)
    target_path = _connection_database_path(conn)
    if target_path != snapshot.database_path:
        raise DomainDatabaseMismatch("apply connection does not match the captured database")
    current = capture_domain_input(conn, database_path=target_path)
    if current.db_uuid != snapshot.db_uuid:
        raise DomainDatabaseMismatch("captured database UUID no longer matches this database file")
    if (current.domain_input_revision != snapshot.domain_input_revision
            or current.input_sha256 != snapshot.input_sha256):
        raise DomainInputChanged("domain clustering input revision changed; refresh the snapshot")

    before_input_revision = current.domain_input_revision
    eligible_ids = {item.id for item in snapshot.concepts}
    output_keys = {item.generated_key for item in plan.domains}
    reserved_ids = {
        str(row[0])
        for row in conn.execute(
            """SELECT id FROM domains UNION SELECT domain_id FROM concepts
                 WHERE domain_id IS NOT NULL"""
        ).fetchall()
    }
    domain_ids: dict[str, str] = {}
    result: dict[str, Any] = {
        "status": "noop",
        "db_uuid": snapshot.db_uuid,
        "input_revision": before_input_revision,
        "input_sha256": snapshot.input_sha256,
        "domains_created": 0,
        "domains_reused": 0,
        "domains_updated": 0,
        "domains_removed": 0,
        "concepts_reassigned": 0,
        "generated_domains": [],
    }

    for cluster in plan.domains:
        existing = conn.execute(
            """SELECT id, name, color, concept_count FROM domains
                WHERE owner_kind = 'generated' AND generated_key = ?""",
            (cluster.generated_key,),
        ).fetchone()
        if existing is None:
            domain_id = _allocate_domain_id(reserved_ids)
            conn.execute(
                """INSERT INTO domains
                   (id, name, color, concept_count, owner_kind, generated_key)
                   VALUES (?, ?, ?, ?, 'generated', ?)""",
                (domain_id, cluster.name, cluster.color, len(cluster.member_ids), cluster.generated_key),
            )
            result["domains_created"] += 1
            reserved_ids.add(domain_id)
        else:
            domain_id = str(existing["id"])
            result["domains_reused"] += 1
            desired = (cluster.name, cluster.color, len(cluster.member_ids))
            actual = (existing["name"], existing["color"], existing["concept_count"])
            if actual != desired:
                conn.execute(
                    """UPDATE domains SET name = ?, color = ?, concept_count = ?
                        WHERE id = ? AND owner_kind = 'generated' AND generated_key = ?""",
                    (*desired, domain_id, cluster.generated_key),
                )
                result["domains_updated"] += 1
        domain_ids[cluster.generated_key] = domain_id
        for concept_id in cluster.member_ids:
            cursor = conn.execute(
                "UPDATE concepts SET domain_id = ? WHERE id = ? AND domain_id IS NOT ?",
                (domain_id, concept_id, domain_id),
            )
            result["concepts_reassigned"] += max(cursor.rowcount, 0)

    # Reassign the complete eligible partition before removing obsolete output.
    assigned_now = {
        str(row[0])
        for row in conn.execute(
            "SELECT id FROM concepts WHERE domain_id IN ("
            "SELECT id FROM domains WHERE owner_kind = 'generated')"
        ).fetchall()
    }
    if not eligible_ids.issubset(assigned_now):
        raise DomainRefreshPlanInvalid("not every eligible concept received a generated domain")
    obsolete = conn.execute(
        "SELECT id, generated_key FROM domains WHERE owner_kind = 'generated'"
    ).fetchall()
    for row in obsolete:
        domain_id = str(row["id"])
        if row["generated_key"] in output_keys:
            continue
        remaining = conn.execute(
            "SELECT 1 FROM concepts WHERE domain_id = ? LIMIT 1", (domain_id,),
        ).fetchone()
        if remaining is not None:
            # History may still reference this group. A later source restore
            # must not silently turn its membership into a dangling domain.
            if conn.execute("SELECT 1 FROM galaxy_current_concepts WHERE domain_id = ? LIMIT 1",
                            (domain_id,)).fetchone() is not None:
                raise DomainRefreshPlanInvalid("obsolete generated domain still has concept references")
            continue
        conn.execute("DELETE FROM domains WHERE id = ? AND owner_kind = 'generated'", (domain_id,))
        result["domains_removed"] += max(conn.execute("SELECT changes()").fetchone()[0], 0)

    after = conn.execute(
        "SELECT db_uuid, domain_input_revision FROM knowledge_db_metadata WHERE singleton_id = 1"
    ).fetchone()
    if (after is None or str(after["db_uuid"]) != snapshot.db_uuid
            or int(after["domain_input_revision"]) != before_input_revision):
        raise DomainInputChanged("domain output unexpectedly changed clustering input; transaction rolled back")
    if any(result[key] for key in (
        "domains_created", "domains_updated", "domains_removed", "concepts_reassigned",
    )):
        result["status"] = "updated"
    result["generated_domains"] = [
        {
            "id": domain_ids[item.generated_key],
            "generated_key": item.generated_key,
            "name": item.name,
            "color": item.color,
            "concept_count": len(item.member_ids),
        }
        for item in plan.domains
    ]
    return result


def _allocate_domain_id(reserved_ids: set[str]) -> str:
    for _ in range(MAX_DOMAIN_ID_ATTEMPTS):
        candidate = _new_domain_id()
        if candidate and candidate not in reserved_ids:
            return candidate
    raise DomainRefreshIDAllocationError("could not allocate a domain id without claiming an existing reference")


def _new_domain_id() -> str:
    return uuid.uuid4().hex[:12]
