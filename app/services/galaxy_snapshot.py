"""Read-only, revision-bound pagination for the knowledge galaxy."""

from __future__ import annotations

import math
import os
import sqlite3
from collections import OrderedDict
from copy import deepcopy
from threading import Lock
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Iterator

from app.config import config
from app.memory.database import get_connection
from app.memory.repos import galaxy_snapshot_repo as repo


MAX_CONCEPT_PAGE_SIZE = 500
MAX_LINK_PAGE_SIZE = 1500
DEFAULT_PAGE_SIZE = 100
DEFAULT_FOCUS_DEPTH = 1
MAX_FOCUS_DEPTH = 3
DEFAULT_FOCUS_NODE_LIMIT = 100
MAX_FOCUS_NODE_LIMIT = 500
DEFAULT_FOCUS_LINK_LIMIT = 300
MAX_FOCUS_LINK_LIMIT = MAX_LINK_PAGE_SIZE
DEFAULT_PATH_MAX_NODES = 2000
MAX_PATH_NODES = 10000
DEFAULT_PATH_MAX_EDGES = 10000
MAX_PATH_EDGES = 30000
DEFAULT_PATH_MAX_DEPTH = 32
MAX_PATH_DEPTH = 64
DEFAULT_DETAIL_LIMIT = 100
MAX_DETAIL_LIMIT = 100
DEFAULT_EVIDENCE_LIMIT = 100
MAX_EVIDENCE_LIMIT = 100
LEGACY_GALAXY_CONCEPT_LIMIT = 10_000
LEGACY_GALAXY_LINK_LIMIT = 100_000
EXPERIENCE_GRAPH_LIMIT = 50
EXPERIENCE_CONCEPT_LIMIT = 1_000
EXPERIENCE_LINK_LIMIT = 10_000


class GalaxyResourceNotFound(LookupError):
    """A concept or link identity is absent from the selected database."""


@contextmanager
def _read_transaction(database_path: str | None = None) -> Iterator[sqlite3.Connection]:
    conn = get_connection(database_path)
    try:
        repo.register_casefold(conn)
        conn.execute("BEGIN")
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def _token_text(snapshot_token: str | dict[str, Any]) -> str:
    if isinstance(snapshot_token, dict):
        token = snapshot_token.get("token")
    else:
        token = snapshot_token
    if not isinstance(token, str) or not token:
        raise ValueError("snapshot_token must be a non-empty signed snapshot token")
    return token


def _validate_limit(limit: int, maximum: int) -> int:
    if type(limit) is not int or limit < 1 or limit > maximum:
        raise ValueError(f"limit must be an integer from 1 through {maximum}")
    return limit


def _validate_domain_id(domain_id: str | None) -> str | None:
    if domain_id is None:
        return None
    if not isinstance(domain_id, str) or not domain_id or len(domain_id) > 256:
        raise ValueError("domain_id must be a non-empty string or None")
    return domain_id


def _validate_bool(value: bool, name: str) -> bool:
    if type(value) is not bool:
        raise ValueError(f"{name} must be a boolean")
    return value


def _validate_confidence(value: float | int | None) -> float:
    if value is None:
        value = config.CONCEPT_LINK_MIN_CONFIDENCE
    if isinstance(value, bool) or not isinstance(value, (float, int)):
        raise ValueError("min_confidence must be a finite number in [0, 1]")
    normalized = float(value)
    if not math.isfinite(normalized) or not 0.0 <= normalized <= 1.0:
        raise ValueError("min_confidence must be a finite number in [0, 1]")
    return normalized


def _validated_snapshot(conn: sqlite3.Connection, snapshot_token: str | dict[str, Any], now: datetime | None):
    return repo.verify_snapshot(conn, _token_text(snapshot_token), now=now)


# Search and pagination share an already-issued snapshot. Never cache rows,
# connection handles, cursor checks or token verification across transactions.
_totals_cache: OrderedDict[tuple[str, int, int, str, float], dict[str, Any]] = OrderedDict()
_totals_lock = Lock()


def _global_totals(
    conn: sqlite3.Connection, min_confidence: float, snapshot: dict[str, Any],
) -> dict[str, Any]:
    """Only call after minting or verifying the snapshot inside this read."""
    path = conn.execute("PRAGMA database_list").fetchone()[2]
    try:
        identity = os.stat(path)
    except OSError:  # Memory databases and files replaced during an open read.
        return repo.global_totals(conn, min_confidence=min_confidence)
    # Copies restored to different files can have identical signed metadata.
    key = (path, identity.st_dev, identity.st_ino, snapshot["token"], min_confidence)
    with _totals_lock:
        cached = _totals_cache.get(key)
        if cached is not None:
            _totals_cache.move_to_end(key)
    if cached is not None:
        return deepcopy(cached)
    totals = repo.global_totals(conn, min_confidence=min_confidence)
    with _totals_lock:
        _totals_cache[key] = deepcopy(totals)
        if len(_totals_cache) > 8:
            _totals_cache.popitem(last=False)
    return totals


def _page_result(
    *, snapshot: dict[str, Any], items: list[dict[str, Any]], total: int,
    global_counts: dict[str, Any], has_more: bool, last_key: dict[str, Any] | None,
    filters: dict[str, Any], order: str, conn: sqlite3.Connection, match_field: str,
) -> dict[str, Any]:
    next_cursor = None
    if has_more and last_key is not None:
        next_cursor = repo.create_cursor(
            conn, snapshot=snapshot, filters=filters, order=order, last=last_key,
        )
    first_key = None
    if items:
        first_key = items[0].get("id")
    return {
        "snapshot": snapshot,
        "items": items,
        "totals": {**global_counts, match_field: total},
        "coverage": {
            "page_items": len(items),
            match_field: total,
            "has_more": has_more,
            "first_item_id": first_key,
            "last_item_id": items[-1].get("id") if items else None,
            "order": order,
        },
        "next_cursor": next_cursor,
    }


def open_overview(
    database_path: str | None = None,
    *,
    _now: datetime | None = None,
) -> dict[str, Any]:
    """Open one five-minute snapshot and return its database overview."""
    min_confidence = _validate_confidence(None)
    with _read_transaction(database_path) as conn:
        snapshot = repo.create_snapshot(conn, now=_now)
        totals = _global_totals(conn, min_confidence, snapshot)
        domains = repo.list_domain_overview(conn)
        return {
            "snapshot": snapshot,
            "overview": {"domains": domains},
            "totals": totals,
            "coverage": {
                "domains_returned": len(domains),
                "stored_domains": totals["stored_domains"],
                "complete": True,
            },
            "next_cursor": None,
        }


def _exploration_links(
    conn: sqlite3.Connection, *, concept_id: str | None = None,
) -> tuple[list[dict[str, Any]], bool]:
    """Keep source relation identities. Only the renderer groups parallel lines."""
    limit = LEGACY_GALAXY_LINK_LIMIT
    links = repo.fetch_legacy_links(
        conn, limit=limit + 1, min_confidence=_validate_confidence(None), concept_id=concept_id,
    )
    return links[:limit], len(links) > limit


def _merged_targets(conn: sqlite3.Connection) -> dict[str, str]:
    """Only active merges with a single live target can redirect read references."""
    # Walk backwards from live concepts. UNION terminates on cycles. A restored
    # concept always owns its own ID. Never rewrite user text or redirect writes.
    rows = conn.execute("""
        WITH RECURSIVE active(old, new) AS (
            SELECT loser_id, winner_id FROM concept_merges m
            WHERE state = 'applied' AND NOT EXISTS (SELECT 1 FROM concepts WHERE id = m.loser_id)
        ), resolved(old, target) AS (
            SELECT old, new FROM active JOIN concepts ON concepts.id = active.new
            UNION
            SELECT active.old, resolved.target FROM active JOIN resolved ON active.new = resolved.old
        )
        SELECT old, min(target) FROM resolved GROUP BY old HAVING count(*) = 1
    """)
    return dict(rows)


def _read_id(conn: sqlite3.Connection, requested_id: str) -> str:
    if conn.execute("SELECT 1 FROM concepts WHERE id = ?", (requested_id,)).fetchone():
        return requested_id
    return _merged_targets(conn).get(requested_id, requested_id)


@contextmanager
def concept_detail_snapshot(requested_id: str):
    """Resolve historical links, labels and incident edges in the same read."""
    with _read_transaction() as conn:
        concept_id = _read_id(conn, requested_id)
        links, truncated = _exploration_links(conn, concept_id=concept_id)
        yield conn, concept_id, links, truncated


@contextmanager
def exploration_snapshot(concept_id: str | None = None):
    """Read labels, mentions and paths at the same revision as the links."""
    with _read_transaction() as conn:
        links, truncated = _exploration_links(conn, concept_id=concept_id)
        yield conn, links, truncated


def exploration_links(concept_id: str | None = None) -> tuple[list[dict[str, Any]], bool]:
    with exploration_snapshot(concept_id) as (_, links, truncated):
        return links, truncated


def legacy_galaxy(
    database_path: str | None = None,
    *,
    _now: datetime | None = None,
) -> dict[str, Any]:
    """Build the legacy galaxy payload from one short revision-bound read."""
    min_confidence = _validate_confidence(None)
    with _read_transaction(database_path) as conn:
        snapshot = repo.create_snapshot(conn, now=_now)
        as_of = datetime.fromisoformat(snapshot["as_of"])
        totals = _global_totals(conn, min_confidence, snapshot)
        concepts_page = repo.fetch_legacy_concepts(
            conn, limit=LEGACY_GALAXY_CONCEPT_LIMIT + 1,
            as_of=as_of, include_mastery=True,
        )
        concepts_truncated = len(concepts_page) > LEGACY_GALAXY_CONCEPT_LIMIT
        concepts = concepts_page[:LEGACY_GALAXY_CONCEPT_LIMIT]
        if concepts:
            source_graph_rows = conn.execute(
                """SELECT gn.concept_id, gn.graph_id, kg.title, COUNT(*) AS cnt
                   FROM graph_nodes gn
                   JOIN galaxy_current_graphs kg ON kg.id = gn.graph_id
                   WHERE gn.concept_id IS NOT NULL AND gn.concept_id != ''
                     AND kg.archived_at IS NULL
                   GROUP BY gn.concept_id, gn.graph_id, kg.title
                   ORDER BY gn.concept_id ASC, cnt DESC, kg.updated_at DESC"""
            ).fetchall()
            primary_graph_by_concept: dict[str, tuple[str, str | None]] = {}
            for row in source_graph_rows:
                cid = str(row["concept_id"])
                if cid not in primary_graph_by_concept:
                    raw_title = str(row["title"] or "").strip()
                    primary_graph_by_concept[cid] = (str(row["graph_id"]), raw_title or None)
            for item in concepts:
                pair = primary_graph_by_concept.get(str(item["id"]))
                if pair:
                    item["source_graph_id"] = pair[0]
                    item["source_graph_title"] = pair[1]
        links, links_truncated = _exploration_links(conn)
        domains = repo.fetch_legacy_domains(conn)
        mastery = {str(item["id"]): item["mastery"] for item in concepts}
        concept_total = int(totals["explorable_concepts"])
        link_total = int(totals["explorable_links"])
        domain_total = int(totals["stored_domains"])
        truncated = concepts_truncated or links_truncated
        truncation = {
            "concepts": {
                "limit": LEGACY_GALAXY_CONCEPT_LIMIT,
                "returned": len(concepts),
                "total": concept_total,
                "truncated": concepts_truncated,
            },
            "links": {
                "limit": LEGACY_GALAXY_LINK_LIMIT,
                "returned": len(links),
                "total": link_total,
                "truncated": links_truncated,
            },
            "domains": {
                "limit": None,
                "returned": len(domains),
                "total": domain_total,
                "truncated": False,
            },
        }
        layers = [
            {"id": "L0", "label": "环境底", "scope": "visual", "status": "visual_only", "count": None, "note": "背景光场不承载知识命中"},
            {"id": "L1", "label": "领域场", "scope": "domain", "status": "mapped", "count": domain_total, "note": "来自后端领域聚类"},
            {"id": "L2", "label": "聚合连接", "scope": "aggregate", "status": "derived", "count": link_total, "note": "由真实节点与关系派生"},
            {"id": "L3", "label": "概念体", "scope": "concept", "status": "mapped", "count": concept_total, "note": "真实全局概念身份"},
            {"id": "L4", "label": "关系轨迹", "scope": "relation", "status": "mapped", "count": link_total, "note": "保留方向、状态与证据"},
            {"id": "L5", "label": "标签", "scope": "label", "status": "interactive", "count": concept_total, "note": "随缩放与搜索显示"},
            {"id": "L6", "label": "阅读与操作", "scope": "interaction", "status": "interactive", "count": None, "note": "选择、路径、依据回链"},
        ]
        return {
            "concepts": concepts,
            "merged_into": {old: live for old, live in _merged_targets(conn).items() if live in mastery},
            "links": links,
            "domains": domains,
            "mastery": mastery,
            "layers": layers,
            "snapshot": snapshot,
            "totals": totals,
            "coverage": {
                "concepts_returned": len(concepts),
                "concepts_total": concept_total,
                "links_returned": len(links),
                "links_total": link_total,
                "domains_returned": len(domains),
                "domains_total": domain_total,
                "complete": not truncated,
            },
            "truncated": truncated,
            "truncation": truncation,
        }


def experience_overview(
    database_path: str | None = None,
    *,
    _now: datetime | None = None,
) -> dict[str, Any]:
    """Return the compatibility workbench payload with explicit read coverage."""
    min_confidence = 0.0
    with _read_transaction(database_path) as conn:
        snapshot = repo.create_snapshot(conn, now=_now)
        as_of = datetime.fromisoformat(snapshot["as_of"])
        totals = _global_totals(conn, min_confidence, snapshot)
        graph_total = repo.count_legacy_graphs(conn)
        graphs_page = repo.fetch_legacy_graphs(conn, limit=EXPERIENCE_GRAPH_LIMIT + 1)
        graphs_truncated = len(graphs_page) > EXPERIENCE_GRAPH_LIMIT
        graphs = graphs_page[:EXPERIENCE_GRAPH_LIMIT]
        concepts_page = repo.fetch_legacy_concepts(
            conn, limit=EXPERIENCE_CONCEPT_LIMIT + 1,
            as_of=as_of, include_mastery=False,
        )
        concepts_truncated = len(concepts_page) > EXPERIENCE_CONCEPT_LIMIT
        concepts = concepts_page[:EXPERIENCE_CONCEPT_LIMIT]
        links_page = repo.fetch_legacy_links(
            conn, limit=EXPERIENCE_LINK_LIMIT + 1,
            min_confidence=min_confidence,
        )
        links_truncated = len(links_page) > EXPERIENCE_LINK_LIMIT
        links = links_page[:EXPERIENCE_LINK_LIMIT]
        domains = repo.fetch_legacy_domains(conn)
        concept_total = int(totals["explorable_concepts"])
        link_total = int(totals["explorable_links"])
        domain_total = int(totals["stored_domains"])
        truncation = {
            "graphs": {
                "limit": EXPERIENCE_GRAPH_LIMIT,
                "returned": len(graphs),
                "total": graph_total,
                "truncated": graphs_truncated,
            },
            "concepts": {
                "limit": EXPERIENCE_CONCEPT_LIMIT,
                "returned": len(concepts),
                "total": concept_total,
                "truncated": concepts_truncated,
            },
            "links": {
                "limit": EXPERIENCE_LINK_LIMIT,
                "returned": len(links),
                "total": link_total,
                "truncated": links_truncated,
            },
            "domains": {
                "limit": None,
                "returned": len(domains),
                "total": domain_total,
                "truncated": False,
            },
        }
        truncated = any(item["truncated"] for item in truncation.values())
        coverage = {
            "graphs_returned": len(graphs),
            "graphs_total": graph_total,
            "concepts_returned": len(concepts),
            "concepts_total": concept_total,
            "links_returned": len(links),
            "links_total": link_total,
            "domains_returned": len(domains),
            "domains_total": domain_total,
            "complete": not truncated,
        }
        return {
            "version": "knowledge-structure/v1",
            "graphs": graphs,
            "galaxy": {
                "concepts": concepts,
                "links": links,
                "domains": domains,
            },
            "capabilities": {
                "motion_modes": ["full", "light", "static"],
                "scenes": ["workspace", "materials", "knowledge", "galaxy", "ask"],
            },
            "snapshot": snapshot,
            "totals": {
                **totals,
                "stored_graphs": graph_total,
            },
            "coverage": coverage,
            "truncated": truncated,
            "truncation": truncation,
        }


def page_concepts(
    snapshot_token: str | dict[str, Any],
    *,
    limit: int = DEFAULT_PAGE_SIZE,
    cursor: str | None = None,
    domain_id: str | None = None,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    """Read one keyset page of concepts bound to an overview snapshot."""
    limit = _validate_limit(limit, MAX_CONCEPT_PAGE_SIZE)
    domain_id = _validate_domain_id(domain_id)
    filters = {"domain_id": domain_id, "query": None}
    order = "id_asc"
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        last = repo.verify_cursor(conn, cursor, snapshot=snapshot, filters=filters, order=order, now=_now) if cursor else None
        total = repo.count_concepts(conn, **filters)
        fetched = repo.fetch_concepts(
            conn, limit=limit + 1, last=last, **filters,
            as_of=datetime.fromisoformat(snapshot["as_of"]),
        )
        has_more = len(fetched) > limit
        items = fetched[:limit]
        last_key = {"id": str(items[-1]["id"])} if items else None
        return _page_result(
            snapshot=snapshot, items=items, total=total,
            global_counts=_global_totals(conn, _validate_confidence(None), snapshot),
            has_more=has_more, last_key=last_key, filters=filters, order=order, conn=conn,
            match_field="matching_concepts",
        )


def search_concepts(
    snapshot_token: str | dict[str, Any],
    query: str,
    *,
    limit: int = DEFAULT_PAGE_SIZE,
    cursor: str | None = None,
    domain_id: str | None = None,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    """Search all canonical labels and aliases with literal Unicode substrings."""
    limit = _validate_limit(limit, MAX_CONCEPT_PAGE_SIZE)
    if not isinstance(query, str):
        raise ValueError("query must be a string")
    query = query.strip()
    if not query or len(query) > 256:
        raise ValueError("query must contain 1 through 256 characters")
    domain_id = _validate_domain_id(domain_id)
    filters = {"domain_id": domain_id, "query": query}
    order = "id_asc"
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        last = repo.verify_cursor(conn, cursor, snapshot=snapshot, filters=filters, order=order, now=_now) if cursor else None
        total = repo.count_concepts(conn, **filters)
        fetched = repo.fetch_concepts(
            conn, limit=limit + 1, last=last, **filters,
            as_of=datetime.fromisoformat(snapshot["as_of"]),
        )
        has_more = len(fetched) > limit
        items = fetched[:limit]
        last_key = {"id": str(items[-1]["id"])} if items else None
        result = _page_result(
            snapshot=snapshot, items=items, total=total,
            global_counts=_global_totals(conn, _validate_confidence(None), snapshot),
            has_more=has_more, last_key=last_key, filters=filters, order=order, conn=conn,
            match_field="matching_concepts",
        )
        result["totals"]["query_matches"] = total
        result["coverage"]["query"] = query
        result["coverage"]["filters"] = {"domain_id": domain_id}
        return result


def page_links(
    snapshot_token: str | dict[str, Any],
    *,
    limit: int = DEFAULT_PAGE_SIZE,
    cursor: str | None = None,
    domain_id: str | None = None,
    min_confidence: float | None = None,
    include_pending: bool = True,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    """Read an ID-ordered keyset page of non-rejected concept links."""
    limit = _validate_limit(limit, MAX_LINK_PAGE_SIZE)
    domain_id = _validate_domain_id(domain_id)
    include_pending = _validate_bool(include_pending, "include_pending")
    confidence = _validate_confidence(min_confidence)
    filters = {
        "domain_id": domain_id,
        "include_pending": include_pending,
        "min_confidence": confidence,
    }
    order = "id_asc"
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        last = repo.verify_cursor(conn, cursor, snapshot=snapshot, filters=filters, order=order, now=_now) if cursor else None
        total = repo.count_links(conn, **filters)
        fetched = repo.fetch_links(conn, limit=limit + 1, last=last, **filters)
        has_more = len(fetched) > limit
        items = fetched[:limit]
        last_key = {"id": str(items[-1]["id"])} if items else None
        return _page_result(
            snapshot=snapshot, items=items, total=total,
            global_counts=_global_totals(conn, confidence, snapshot), has_more=has_more,
            last_key=last_key, filters=filters, order=order, conn=conn,
            match_field="matching_links",
        )


def _is_symmetric(row: dict[str, Any]) -> bool:
    if "directed" in row:
        return not row["directed"]
    return str(row.get("relation_type") or "related").strip().lower() in repo.SYMMETRIC_RELATION_TYPES


def _traversed_link(
    row: dict[str, Any],
    *,
    from_id: str,
    to_id: str,
    traversal_direction: str | None = None,
) -> dict[str, Any]:
    symmetric = _is_symmetric(row)
    return {
        **row,
        "stored_from": row["from_concept"],
        "stored_to": row["to_concept"],
        "traversed_from": from_id,
        "traversed_to": to_id,
        "traversal_direction": traversal_direction or (
            "forward" if from_id == row["from_concept"] else "reverse_symmetric"
        ),
        "symmetric": symmetric,
    }


def _bounded_bfs(
    conn: sqlite3.Connection,
    *,
    start_id: str,
    target_id: str | None,
    node_limit: int,
    edge_limit: int,
    depth_limit: int,
    min_confidence: float,
    include_pending: bool,
    include_incoming: bool = False,
) -> dict[str, Any]:
    """Walk only the snapshot's readable, directionally traversable links."""
    visited = {start_id}
    parents: dict[str, dict[str, str]] = {}
    frontier = [start_id]
    depth = 0
    examined_edges = 0
    incomplete = False
    found = target_id == start_id
    edge_rows: dict[str, dict[str, Any]] = {}
    traversed_edges: dict[str, dict[str, Any]] = {}

    while frontier and not found:
        if depth >= depth_limit:
            # Focus describes the complete radius requested by the caller;
            # path search must report uncertainty when deeper nodes remain.
            incomplete = target_id is not None
            break
        remaining = edge_limit - examined_edges
        if remaining <= 0:
            incomplete = True
            break
        current = set(frontier)
        rows, has_more = repo.fetch_traversal_links(
            conn, frontier, limit=remaining,
            min_confidence=min_confidence, include_pending=include_pending,
            include_incoming=include_incoming,
            exclude_link_ids=set(edge_rows),
        )
        next_frontier: list[str] = []
        for row in rows:
            edge_id = str(row["id"])
            if edge_id in edge_rows:
                continue
            if examined_edges >= edge_limit:
                incomplete = True
                break
            examined_edges += 1
            stored_from = str(row["from_concept"])
            stored_to = str(row["to_concept"])
            symmetric = _is_symmetric(row)
            if stored_from in current:
                traverse_from, traverse_to = stored_from, stored_to
                direction = "forward"
            elif symmetric and stored_to in current:
                traverse_from, traverse_to = stored_to, stored_from
                direction = "reverse_symmetric"
            elif include_incoming and stored_to in current:
                traverse_from, traverse_to = stored_to, stored_from
                direction = "incoming"
            else:
                continue
            edge_rows[edge_id] = row
            traversed_edges[edge_id] = _traversed_link(
                row, from_id=traverse_from, to_id=traverse_to,
                traversal_direction=direction,
            )
            if traverse_to in visited:
                continue
            if len(visited) >= node_limit:
                incomplete = True
                break
            visited.add(traverse_to)
            parents[traverse_to] = {
                "from_id": traverse_from,
                "edge_id": edge_id,
            }
            next_frontier.append(traverse_to)
            if target_id is not None and traverse_to == target_id:
                found = True
                break
        if found:
            break
        if incomplete:
            break
        if has_more:
            incomplete = True
            break
        frontier = next_frontier
        depth += 1

    path_ids: list[str] = []
    path_links: list[dict[str, Any]] = []
    if found and target_id is not None:
        cursor = target_id
        path_ids.append(cursor)
        while cursor != start_id:
            parent = parents.get(cursor)
            if parent is None:
                raise RuntimeError("BFS predecessor chain is incomplete")
            path_links.append(traversed_edges[parent["edge_id"]])
            cursor = parent["from_id"]
            path_ids.append(cursor)
        path_ids.reverse()
        path_links.reverse()

    return {
        "visited_ids": list(visited),
        "path_ids": path_ids,
        "path_links": path_links,
        "links": [traversed_edges[key] for key in sorted(traversed_edges)],
        "visited_nodes": len(visited),
        "examined_edges": examined_edges,
        "depth": depth + (1 if found and target_id is not None and target_id != start_id else 0),
        "found": found,
        "incomplete": incomplete,
    }


def focus_concept(
    snapshot_token: str | dict[str, Any],
    concept_id: str,
    *,
    depth: int = DEFAULT_FOCUS_DEPTH,
    node_limit: int = DEFAULT_FOCUS_NODE_LIMIT,
    link_limit: int = DEFAULT_FOCUS_LINK_LIMIT,
    min_confidence: float | None = None,
    include_pending: bool = True,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    depth = _validate_limit(depth, MAX_FOCUS_DEPTH)
    node_limit = _validate_limit(node_limit, MAX_FOCUS_NODE_LIMIT)
    link_limit = _validate_limit(link_limit, MAX_FOCUS_LINK_LIMIT)
    concept_id = _validate_domain_id(concept_id)
    include_pending = _validate_bool(include_pending, "include_pending")
    confidence = _validate_confidence(min_confidence)
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        as_of = datetime.fromisoformat(snapshot["as_of"])
        concept_id = _read_id(conn, concept_id)
        concept = repo.fetch_concept(conn, concept_id, as_of=as_of)
        if concept is None:
            raise GalaxyResourceNotFound(f"concept not found: {concept_id}")
        traversal = _bounded_bfs(
            conn, start_id=concept_id, target_id=None,
            node_limit=node_limit, edge_limit=link_limit, depth_limit=depth,
            min_confidence=confidence, include_pending=include_pending,
            include_incoming=True,
        )
        neighbor_ids = [value for value in traversal["visited_ids"] if value != concept_id]
        concepts = repo.fetch_concepts_by_ids(conn, neighbor_ids, as_of=as_of)
        # Focus links keep the ordinary link DTO; traversal annotations are
        # reserved for path relations and would break legacy frontend parsing.
        traversal_fields = {
            "stored_from", "stored_to", "traversed_from", "traversed_to",
            "traversal_direction", "symmetric",
        }
        links = [
            {key: value for key, value in link.items() if key not in traversal_fields}
            for link in traversal["links"]
        ]
        totals = _global_totals(conn, confidence, snapshot)
        totals.update({
            "matching_focus_concepts": len(neighbor_ids),
            "matching_focus_links": len(links),
        })
        incomplete = bool(traversal["incomplete"])
        return {
            "snapshot": snapshot,
            "concept": concept,
            "concepts": concepts,
            "links": links,
            "totals": totals,
            "coverage": {
                "concepts_returned": len(concepts),
                "links_returned": len(links),
                "depth": depth,
                "complete": not incomplete,
                "truncated": incomplete,
            },
            "budget": {
                "visited_nodes": traversal["visited_nodes"],
                "examined_edges": traversal["examined_edges"],
                "depth": depth,
                "node_limit": node_limit,
                "link_limit": link_limit,
                "incomplete": incomplete,
            },
            "next_cursor": None,
        }


def find_path(
    snapshot_token: str | dict[str, Any],
    start_id: str,
    end_id: str,
    *,
    max_nodes: int = DEFAULT_PATH_MAX_NODES,
    max_edges: int = DEFAULT_PATH_MAX_EDGES,
    max_depth: int = DEFAULT_PATH_MAX_DEPTH,
    min_confidence: float | None = None,
    include_pending: bool = True,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    max_nodes = _validate_limit(max_nodes, MAX_PATH_NODES)
    max_edges = _validate_limit(max_edges, MAX_PATH_EDGES)
    if type(max_depth) is not int or not 0 <= max_depth <= MAX_PATH_DEPTH:
        raise ValueError(f"max_depth must be an integer from 0 through {MAX_PATH_DEPTH}")
    start_id = _validate_domain_id(start_id)
    end_id = _validate_domain_id(end_id)
    include_pending = _validate_bool(include_pending, "include_pending")
    confidence = _validate_confidence(min_confidence)
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        as_of = datetime.fromisoformat(snapshot["as_of"])
        start_id, end_id = _read_id(conn, start_id), _read_id(conn, end_id)
        start = repo.fetch_concept(conn, start_id, as_of=as_of)
        end = repo.fetch_concept(conn, end_id, as_of=as_of)
        if start is None:
            raise GalaxyResourceNotFound(f"concept not found: {start_id}")
        if end is None:
            raise GalaxyResourceNotFound(f"concept not found: {end_id}")
        traversal = _bounded_bfs(
            conn, start_id=start_id, target_id=end_id,
            node_limit=max_nodes, edge_limit=max_edges, depth_limit=max_depth,
            min_confidence=confidence, include_pending=include_pending,
        )
        path_ids = traversal["path_ids"]
        by_id = {
            item["id"]: item
            for item in repo.fetch_concepts_by_ids(conn, path_ids, as_of=as_of)
        }
        path = [by_id[concept_id] for concept_id in path_ids]
        incomplete = bool(traversal["incomplete"])
        if path:
            explanation = "已找到符合关系方向与当前快照的最短路径"
            state = "found"
        elif incomplete:
            explanation = "路径搜索达到预算上限，当前结果不完整"
            state = "incomplete"
        else:
            explanation = "当前快照和关系方向下没有连通路径"
            state = "unreachable"
        return {
            "snapshot": snapshot,
            "path": path,
            "relations": traversal["path_links"],
            "explanation": explanation,
            "budget": {
                "visited_nodes": traversal["visited_nodes"],
                "examined_edges": traversal["examined_edges"],
                "max_nodes": max_nodes,
                "max_edges": max_edges,
                "max_depth": max_depth,
                "incomplete": incomplete,
            },
            "coverage": {
                "state": state,
                "path_nodes": len(path),
                "path_relations": len(traversal["path_links"]),
                "complete": not incomplete,
            },
        }


def concept_detail(
    snapshot_token: str | dict[str, Any],
    concept_id: str,
    *,
    limit: int = DEFAULT_DETAIL_LIMIT,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    limit = _validate_limit(limit, MAX_DETAIL_LIMIT)
    concept_id = _validate_domain_id(concept_id)
    confidence = _validate_confidence(None)
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        as_of = datetime.fromisoformat(snapshot["as_of"])
        concept_id = _read_id(conn, concept_id)
        concept = repo.fetch_concept(conn, concept_id, as_of=as_of)
        if concept is None:
            raise GalaxyResourceNotFound(f"concept not found: {concept_id}")
        mentions_total = repo.count_concept_mentions(conn, concept_id)
        mentions = repo.fetch_concept_mentions(conn, concept_id, limit=limit + 1)
        mentions_truncated = len(mentions) > limit
        mentions = mentions[:limit]
        link_total = repo.count_incident_links(
            conn, concept_id, min_confidence=confidence, include_pending=True,
        )
        links = repo.fetch_incident_links(
            conn, concept_id, limit=MAX_LINK_PAGE_SIZE + 1,
            min_confidence=confidence, include_pending=True,
        )
        links_truncated = len(links) > MAX_LINK_PAGE_SIZE
        links = links[:MAX_LINK_PAGE_SIZE]
        return {
            "snapshot": snapshot,
            "concept": concept,
            "mentions": mentions,
            "links": links,
            "coverage": {
                "mentions_total": mentions_total,
                "mentions_returned": len(mentions),
                "mentions_truncated": mentions_truncated,
                "links_total": link_total,
                "links_returned": len(links),
                "links_truncated": links_truncated,
            },
        }


def link_source_evidence(
    snapshot_token: str | dict[str, Any],
    link_id: str,
    *,
    limit: int = DEFAULT_EVIDENCE_LIMIT,
    database_path: str | None = None,
    _now: datetime | None = None,
) -> dict[str, Any]:
    limit = _validate_limit(limit, MAX_EVIDENCE_LIMIT)
    link_id = _validate_domain_id(link_id)
    with _read_transaction(database_path) as conn:
        snapshot = _validated_snapshot(conn, snapshot_token, _now)
        link = repo.fetch_link_by_id(conn, link_id)
        if link is None or link["status"] == "rejected":
            raise GalaxyResourceNotFound(f"link not found: {link_id}")
        # The existing verifier must use this transaction so the link, source
        # version, exact chunks and snapshot all describe one SQLite view.
        from app.memory.repos import concept_link_repo

        evidence_result = concept_link_repo.list_concept_link_source_evidence(
            link_id, limit=limit + 1, conn=conn, with_coverage=True,
        )
        candidates, evidence_diagnostics = evidence_result or ([], {
            "candidates_scanned": 0,
            "candidate_scan_truncated": False,
        })
        candidates = candidates or []
        candidate_scan_truncated = bool(evidence_diagnostics["candidate_scan_truncated"])
        has_more = len(candidates) > limit or candidate_scan_truncated
        items = candidates[:limit]
        return {
            "snapshot": snapshot,
            "link_id": link_id,
            "items": items,
            "status": "exact" if items else "no_exact_evidence",
            "coverage": {
                "items_returned": len(items),
                "limit": limit,
                "truncated": has_more,
                "complete": not has_more,
                "candidates_scanned": int(evidence_diagnostics["candidates_scanned"]),
                "candidate_scan_truncated": candidate_scan_truncated,
            },
        }

