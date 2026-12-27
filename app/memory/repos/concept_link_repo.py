"""概念链接 / 领域 / 合并 / 掌握度 数据访问。"""

import json
import math
import uuid
from contextlib import contextmanager
from datetime import datetime
from typing import Any

from app.memory.database import get_connection


@contextmanager
def _generated_write(conn=None, *, job: dict | None = None, graph_id: str | None = None):
    active_job = job
    if active_job is None:
        from app.services.jobs import current_job

        candidate = current_job()
        if isinstance(candidate, dict) and candidate.get("_persisted") is True:
            active_job = candidate
    owns_conn = conn is None
    if owns_conn:
        database_path = active_job.get("_database_path") if active_job else None
        if active_job and not database_path:
            raise RuntimeError("persisted job database path is missing")
        conn = get_connection(database_path)
    try:
        if owns_conn:
            conn.execute("BEGIN IMMEDIATE")
        elif not conn.in_transaction:
            raise ValueError("caller-owned connection must already be in a transaction")
        if active_job:
            from app.memory.repos.generation_phase_repo import assert_job_owner

            assert_job_owner(conn, active_job, graph_id=graph_id, require_core=True)
        yield conn
        if owns_conn:
            conn.commit()
    except BaseException:
        if owns_conn:
            conn.rollback()
        raise
    finally:
        if owns_conn:
            conn.close()


def create_concept_link(
    from_concept: str,
    to_concept: str,
    relation_type: str = "related",
    confidence: float = 0.6,
    evidence: str = "",
    source: str = "llm",
    status: str = "pending",
) -> str:
    if from_concept == to_concept:
        return ""
    conn = get_connection()
    try:
        existing = conn.execute(
            """SELECT id FROM concept_links
               WHERE from_concept = ? AND to_concept = ? AND relation_type = ?""",
            (from_concept, to_concept, relation_type),
        ).fetchone()
        if existing:
            return existing["id"]
        link_id = uuid.uuid4().hex[:12]
        conn.execute(
            """INSERT INTO concept_links
               (id, from_concept, to_concept, relation_type, confidence,
                evidence, source, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                link_id, from_concept, to_concept, relation_type,
                float(confidence), evidence, source, status,
            ),
        )
        conn.commit()
        return link_id
    finally:
        conn.close()


def ensure_generated_concept_link(
    from_concept: str,
    to_concept: str,
    relation_type: str = "related",
    confidence: float = 0.6,
    evidence: str = "",
    source: str = "embedding_similarity",
    status: str = "pending",
    *,
    graph_id: str | None = None,
    job: dict | None = None,
    conn=None,
    expected_mentions: list[dict] | None = None,
    expected_concepts: list[dict] | None = None,
) -> dict:
    """Atomically ensure a generated concept candidate without confirming it.

    Optional mention and concept snapshots fence bindings and the represented
    definitions at the write boundary after candidate selection has run.
    """
    if from_concept == to_concept:
        return {"link_id": "", "created": False}
    from app.memory.repos.concept_repo import concept_representation_sha256

    with _generated_write(conn, job=job, graph_id=graph_id) as tx:
        for expected in expected_concepts or []:
            row = tx.execute(
                "SELECT canonical_label, summary FROM concepts WHERE id = ?",
                (expected.get("concept_id"),),
            ).fetchone()
            if row is None or concept_representation_sha256(
                row["canonical_label"], row["summary"]
            ) != expected.get("representation_sha256"):
                raise RuntimeError(
                    "generated concept-link representation changed after candidate selection"
                )
        for expected in expected_mentions or []:
            mention_id = str(expected.get("node_id") or "")
            mention_graph = str(expected.get("graph_id") or "")
            row = tx.execute(
                """SELECT label, concept_id FROM graph_nodes
                   WHERE id = ? AND graph_id = ?""",
                (mention_id, mention_graph),
            ).fetchone()
            if (
                row is None
                or row["label"] != expected.get("label")
                or row["concept_id"] != expected.get("concept_id")
            ):
                raise RuntimeError(
                    "generated concept-link mention changed after candidate selection"
                )
        existing = tx.execute(
            """SELECT id, source FROM concept_links
               WHERE from_concept = ? AND to_concept = ? AND relation_type = ?""",
            (from_concept, to_concept, relation_type),
        ).fetchone()
        link_id = existing["id"] if existing else uuid.uuid4().hex[:12]
        if not existing:
            tx.execute(
                """INSERT INTO concept_links
                   (id, from_concept, to_concept, relation_type, confidence,
                    evidence, source, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (link_id, from_concept, to_concept, relation_type,
                 float(confidence), evidence, source, status),
            )
        mentions = {item["concept_id"]: item for item in expected_mentions or []}
        if (from_concept in mentions and to_concept in mentions
                and (existing["source"] if existing else source) in {"embedding_similarity", "shared_label_fragment"}):
            left, right = mentions[from_concept], mentions[to_concept]
            tx.execute(
                """INSERT OR IGNORE INTO concept_link_supports
                   (link_id, from_graph_id, from_node_id, to_graph_id, to_node_id)
                   VALUES (?, ?, ?, ?, ?)""",
                (link_id, left["graph_id"], left["node_id"], right["graph_id"], right["node_id"]),
            )
        return {"link_id": link_id, "created": not existing}


def list_concept_links(
    limit: int = 1000,
    status: str | None = None,
    min_confidence: float = 0.0,
) -> list[dict]:
    sql = """
        SELECT cl.*, c1.canonical_label AS from_label,
               c2.canonical_label AS to_label
        FROM galaxy_current_links cl
        JOIN concepts c1 ON c1.id = cl.from_concept
        JOIN concepts c2 ON c2.id = cl.to_concept
        WHERE cl.confidence >= ?
    """
    args: list = [min_confidence]
    if status:
        sql += " AND cl.status = ?"
        args.append(status)
    sql += " ORDER BY cl.confidence DESC, cl.created_at DESC LIMIT ?"
    args.append(limit)
    conn = get_connection()
    try:
        rows = conn.execute(sql, args).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def list_concept_links_for_concept(concept_id: str) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT cl.*, c1.canonical_label AS from_label,
                      c2.canonical_label AS to_label
               FROM galaxy_current_links cl
               JOIN concepts c1 ON c1.id = cl.from_concept
               JOIN concepts c2 ON c2.id = cl.to_concept
               WHERE (cl.from_concept = ? OR cl.to_concept = ?)
                 AND cl.status IS NOT 'rejected'
               ORDER BY cl.confidence DESC""",
            (concept_id, concept_id),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def list_concept_link_source_evidence(
    link_id: str,
    limit: int = 100,
    *,
    conn=None,
    with_coverage: bool = False,
) -> list[dict] | None | tuple[list[dict] | None, dict[str, Any]]:
    """Return exact, version-bound local relation evidence for a global concept link.

    A pair of concepts appearing in a source is not enough. The source must contain
    an explicit graph relation between mentions aligned to these exact concept IDs,
    and each returned quote must match both the graph text and immutable version.
    """
    safe_limit = max(1, min(int(limit), 1000))
    owns_connection = conn is None
    if owns_connection:
        conn = get_connection()
    try:
        if owns_connection:
            conn.execute("BEGIN")
        link = conn.execute(
            """SELECT from_concept, to_concept, relation_type, relation_id, directed
               FROM galaxy_projected_links WHERE id = ? AND status IS NOT 'rejected'""",
            (link_id,),
        ).fetchone()
        if not link:
            if with_coverage:
                return None, {"candidates_scanned": 0, "candidate_scan_truncated": False}
            return None

        candidate_query_limit = safe_limit + 1 if with_coverage else safe_limit
        # A graph edge can only cite itself. A stored edge may draw support
        # from multiple source graphs sharing its endpoints and direction.
        if link["relation_id"] is not None:
            predicate = "r.id = ?"
            args = (link["relation_id"],)
        else:
            predicate = """((n_from.concept_id = ? AND n_to.concept_id = ?)
                          OR (n_from.concept_id = ? AND n_to.concept_id = ?))"""
            args = (link["from_concept"], link["to_concept"], link["to_concept"], link["from_concept"])
        candidates = conn.execute(
            f"""SELECT r.id, r.graph_id, r.from_node_id, r.to_node_id,
                      r.relation_type, r.directed, r.review_status, r.evidence,
                      r.created_at, n_from.concept_id AS from_concept_id,
                      n_to.concept_id AS to_concept_id,
                      g.title AS graph_title,
                      g.source_id, g.source_version_id,
                      v.version_number,
                      COALESCE(NULLIF(trim(d.source_name), ''), d.title) AS source_name
               FROM graph_relations r
               JOIN graph_nodes n_from
                 ON n_from.id = r.from_node_id AND n_from.graph_id = r.graph_id
               JOIN graph_nodes n_to
                 ON n_to.id = r.to_node_id AND n_to.graph_id = r.graph_id
               JOIN galaxy_current_graphs g ON g.id = r.graph_id
               JOIN source_versions v
                 ON v.id = g.source_version_id AND v.source_id = g.source_id
               JOIN source_documents d ON d.id = g.source_id
               LEFT JOIN graph_source_spans gs
                 ON gs.graph_id = g.id AND gs.source_version_id = v.id
               WHERE COALESCE(r.review_status, 'pending') IN ('pending', 'confirmed')
                 AND {predicate}
               ORDER BY CASE r.review_status WHEN 'confirmed' THEN 0 ELSE 1 END,
                        r.created_at DESC, r.id ASC
               LIMIT ?""",
            (*args, candidate_query_limit),
        ).fetchall()

        result: list[dict] = []
        candidate_scan_truncated = with_coverage and len(candidates) > safe_limit
        scan_rows = candidates[:safe_limit]
        candidates_scanned = 0
        stopped_before_scan_end = False
        stop_scan = False
        scope_cache: dict[tuple[str, str], tuple[bool, int]] = {}
        for candidate_index, row in enumerate(scan_rows):
            candidates_scanned += 1
            scope = (str(row["graph_id"]), str(row["source_version_id"]))
            if scope not in scope_cache:
                scope_row = conn.execute(
                    """SELECT gs.char_start, gs.char_end,
                              CASE
                                WHEN g.raw_content IS NULL OR v.parsed_content IS NULL THEN 0
                                WHEN gs.char_start IS NULL AND gs.char_end IS NULL
                                  THEN CASE WHEN g.raw_content = v.parsed_content THEN 1 ELSE 0 END
                                WHEN gs.char_start IS NOT NULL AND gs.char_end IS NOT NULL
                                  AND gs.char_start >= 0 AND gs.char_end > gs.char_start
                                  AND gs.char_end <= length(v.parsed_content)
                                  AND substr(v.parsed_content, gs.char_start + 1,
                                             gs.char_end - gs.char_start) = g.raw_content
                                  THEN 1
                                ELSE 0
                              END AS exact_scope
                       FROM knowledge_graphs g
                       JOIN source_versions v
                         ON v.id = g.source_version_id AND v.source_id = g.source_id
                       LEFT JOIN graph_source_spans gs
                         ON gs.graph_id = g.id AND gs.source_version_id = v.id
                       WHERE g.id = ? AND v.id = ?""",
                    scope,
                ).fetchone()
                if scope_row is None:
                    scope_cache[scope] = (False, 0)
                else:
                    span_start, span_end = scope_row["char_start"], scope_row["char_end"]
                    if span_start is None and span_end is None:
                        source_offset = 0
                    elif type(span_start) is int and type(span_end) is int:
                        source_offset = span_start
                    else:
                        source_offset = 0
                    scope_cache[scope] = (bool(scope_row["exact_scope"]), source_offset)
            exact_scope, source_offset = scope_cache[scope]
            if not exact_scope:
                continue

            relation_type = str(row["relation_type"] or "related").strip().lower()
            link_type = str(link["relation_type"] or "related").strip().lower()
            if link_type != "related" and relation_type != link_type:
                continue
            if link["directed"]:
                # A directional global edge needs an equally directional source edge.
                if not bool(row["directed"]):
                    continue
                if (row["from_concept_id"], row["to_concept_id"]) != (
                    link["from_concept"], link["to_concept"],
                ):
                    continue

            try:
                evidence_items = json.loads(row["evidence"] or "[]")
            except (TypeError, json.JSONDecodeError):
                continue
            if not isinstance(evidence_items, list):
                continue

            for item_index, item in enumerate(evidence_items):
                if not isinstance(item, dict) or item.get("valid") is not True:
                    continue
                quote = str(item.get("quote") or item.get("text") or "")
                local_start, local_end = item.get("start"), item.get("end")
                if (not quote.strip() or type(local_start) is not int or type(local_end) is not int
                        or not 0 <= local_start < local_end):
                    continue
                start, end = source_offset + local_start, source_offset + local_end
                quote_matches = conn.execute(
                    """SELECT CASE WHEN ? > ?
                                      AND ? <= length(g.raw_content)
                                      AND ? <= length(v.parsed_content)
                                      AND substr(g.raw_content, ? + 1, ? - ?) = ?
                                      AND substr(v.parsed_content, ? + 1, ? - ?) = ?
                                   THEN 1 ELSE 0 END AS matches
                       FROM knowledge_graphs g
                       JOIN source_versions v
                         ON v.id = g.source_version_id AND v.source_id = g.source_id
                       WHERE g.id = ? AND v.id = ?""",
                    (local_end, local_start, local_end, end,
                     local_start, local_end, local_start, quote,
                     start, end, start, quote, row["graph_id"], row["source_version_id"]),
                ).fetchone()
                if quote_matches is None or not quote_matches["matches"]:
                    continue
                matching_chunk = conn.execute(
                    """SELECT c.legacy_chunk_id, c.chunk_index, c.char_start, c.char_end
                       FROM source_version_chunks c
                       JOIN source_versions v ON v.id = c.source_version_id
                       WHERE c.source_version_id = ? AND c.graph_id = ?
                         AND c.locator_status = 'exact'
                         AND typeof(c.char_start) = 'integer'
                         AND typeof(c.char_end) = 'integer'
                         AND c.char_start >= 0 AND c.char_end > c.char_start
                         AND c.char_end <= length(v.parsed_content)
                         AND c.char_start <= ? AND c.char_end >= ?
                         AND substr(v.parsed_content, c.char_start + 1,
                                    c.char_end - c.char_start) = c.text
                       ORDER BY c.chunk_index ASC, c.legacy_chunk_id ASC
                       LIMIT 1""",
                    (row["source_version_id"], row["graph_id"], start, end),
                ).fetchone()
                if not matching_chunk:
                    continue
                result.append({
                    "graph_id": row["graph_id"],
                    "graph_title": row["graph_title"],
                    "relation_id": row["id"],
                    "relation_type": relation_type,
                    "directed": bool(row["directed"]),
                    "review_status": row["review_status"],
                    "source_id": row["source_id"],
                    "source_name": row["source_name"],
                    "source_version_id": row["source_version_id"],
                    "version_number": row["version_number"],
                    "quote": quote,
                    "start": start,
                    "end": end,
                    "chunk_id": matching_chunk["legacy_chunk_id"],
                    "chunk_index": matching_chunk["chunk_index"],
                    "locator_status": "exact",
                })
                if len(result) >= safe_limit:
                    stopped_before_scan_end = (
                        candidate_index < len(scan_rows) - 1
                        or item_index < len(evidence_items) - 1
                    )
                    stop_scan = True
                    break
            if stop_scan:
                break
        if with_coverage:
            return result, {
                "candidates_scanned": candidates_scanned,
                "candidate_scan_truncated": bool(
                    candidate_scan_truncated or stopped_before_scan_end
                ),
            }
        return result
    finally:
        if owns_connection:
            conn.close()


def update_concept_link_status(link_id: str, status: str) -> bool:
    conn = get_connection()
    try:
        conn.execute(
            "UPDATE concept_links SET status = ? WHERE id = ?",
            (status, link_id),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def delete_concept_link(link_id: str) -> bool:
    conn = get_connection()
    try:
        conn.execute("DELETE FROM concept_links WHERE id = ?", (link_id,))
        conn.commit()
        return True
    finally:
        conn.close()


def record_concept_merge(winner_id: str, loser_id: str) -> str:
    merge_id = uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO concept_merges (id, winner_id, loser_id)
               VALUES (?, ?, ?)""",
            (merge_id, winner_id, loser_id),
        )
        conn.commit()
        return merge_id
    finally:
        conn.close()


def merge_concepts(winner_id: str, loser_id: str) -> bool:
    """Legacy bool wrapper around the guarded preview/apply implementation.

    Public routes require an explicit user-held preview token. Trusted internal
    callers retain the old bool signature but still use the same CAS and full
    reference-remapping transaction.
    """
    from app.memory.repos.concept_merge_repo import (
        ConceptMergeConflict,
        apply_concept_merge,
        preview_concept_merge,
    )

    try:
        preview = preview_concept_merge(winner_id, loser_id)
        applied = apply_concept_merge(winner_id, loser_id, preview["preview_token"])
        return applied.get("state") == "applied"
    except ConceptMergeConflict:
        return False


def create_domain(name: str, color: str = "#4f8ef7") -> str:
    conn = get_connection()
    try:
        existing = conn.execute(
            "SELECT id FROM domains WHERE name = ?", (name,)
        ).fetchone()
        if existing:
            return existing["id"]
        domain_id = uuid.uuid4().hex[:12]
        conn.execute(
            "INSERT INTO domains (id, name, color, concept_count) VALUES (?, ?, ?, 0)",
            (domain_id, name, color),
        )
        conn.commit()
        return domain_id
    finally:
        conn.close()


def list_domains() -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT * FROM domains ORDER BY concept_count DESC, created_at ASC"
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def update_domain_count(domain_id: str, count: int) -> bool:
    conn = get_connection()
    try:
        conn.execute(
            "UPDATE domains SET concept_count = ? WHERE id = ?",
            (count, domain_id),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def get_concept_mastery() -> dict[str, dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT n.concept_id, rp.repetitions, rp.stability,
                      rp.retrievability, rp.last_reviewed_at, rp.updated_at
               FROM review_progress rp
               JOIN graph_nodes n ON n.id = rp.node_id
               WHERE n.concept_id IS NOT NULL
                 AND (rp.last_reviewed_at IS NOT NULL OR rp.repetitions > 0)
               ORDER BY rp.updated_at DESC""",
        ).fetchall()
        result: dict[str, dict] = {}
        latest: dict[str, dict] = {}
        for row in rows:
            cid = row["concept_id"]
            if cid in latest:
                continue
            latest[cid] = row
        now = datetime.now()
        for cid, row in latest.items():
            stability = float(row["stability"] or 1.0)
            last = row["last_reviewed_at"]
            retrievability = float(row["retrievability"] or 0.0)
            if last:
                try:
                    last_dt = datetime.fromisoformat(str(last))
                    days = max(0.0, (now - last_dt).total_seconds() / 86400.0)
                    retrievability = math.exp(-days / max(stability, 0.1))
                except Exception:
                    pass
            if retrievability >= 0.9:
                level = "strong"
            elif retrievability >= 0.7:
                level = "medium"
            elif retrievability >= 0.5:
                level = "weak"
            else:
                level = "forgotten"
            result[cid] = {
                "review_count": int(row["repetitions"] or 0),
                "repetitions": int(row["repetitions"] or 0),
                "mastery": level,
                "retrievability": round(retrievability, 4),
                "last_reviewed_at": row["last_reviewed_at"],
            }
        return result
    finally:
        conn.close()


def count_concept_links_created_since(days: int = 7) -> int:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT COUNT(*) AS count FROM concept_links
               WHERE created_at >= datetime('now', ?)""",
            (f"-{days} days",),
        ).fetchone()
        return int(row["count"])
    finally:
        conn.close()


def list_concept_link_activity(days: int = 7) -> list[dict]:
    """Return daily concept-link creation counts for a bounded report window."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT date(created_at) AS day, COUNT(*) AS count
               FROM concept_links
               WHERE created_at >= datetime('now', ?)
               GROUP BY date(created_at)
               ORDER BY day ASC""",
            (f"-{days} days",),
        ).fetchall()
        return [{"date": row["day"], "count": int(row["count"])} for row in rows]
    finally:
        conn.close()


def count_review_history() -> int:
    conn = get_connection()
    try:
        row = conn.execute("SELECT COUNT(*) AS count FROM review_history").fetchone()
        return int(row["count"])
    finally:
        conn.close()
