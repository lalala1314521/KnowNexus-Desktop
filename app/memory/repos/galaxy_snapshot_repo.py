"""Snapshot metadata and same-connection read helpers for the galaxy view.

This module deliberately does not open database connections. Callers own one
short read transaction and pass its connection to every helper so counts and
rows describe the same SQLite snapshot.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any


SNAPSHOT_TTL_SECONDS = 300
_TOKEN_VERSION = 2  # v1 cursors enumerate stored links only
MAX_SIGNED_TOKEN_CHARS = 8192
SYMMETRIC_RELATION_TYPES = frozenset({
    "related", "similar", "contrast", "same", "同义", "对比", "相关",
})
_FRONTIER_SQL_BATCH_SIZE = 900


class SnapshotConflict(RuntimeError):
    """A snapshot or cursor is expired, stale, tampered, or used out of scope."""


def ensure_schema(conn: sqlite3.Connection) -> None:
    """Install additive galaxy metadata and projection revision triggers."""
    _ensure_domain_columns(conn)
    conn.execute(
        """CREATE TABLE IF NOT EXISTS knowledge_db_metadata (
               singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
               db_uuid TEXT NOT NULL UNIQUE,
               cursor_hmac_secret BLOB NOT NULL CHECK (length(cursor_hmac_secret) = 32),
               data_revision INTEGER NOT NULL DEFAULT 0 CHECK (data_revision >= 0),
               semantic_revision INTEGER NOT NULL DEFAULT 0 CHECK (semantic_revision >= 0),
               domain_input_revision INTEGER NOT NULL DEFAULT 0 CHECK (domain_input_revision >= 0)
           )"""
    )
    conn.execute(
        """INSERT OR IGNORE INTO knowledge_db_metadata
           (singleton_id, db_uuid, cursor_hmac_secret, data_revision,
            semantic_revision, domain_input_revision)
           VALUES (1, ?, ?, 0, 0, 0)""",
        (str(uuid.uuid4()), secrets.token_bytes(32)),
    )
    metadata = conn.execute(
        "SELECT db_uuid, cursor_hmac_secret, data_revision, semantic_revision, domain_input_revision "
        "FROM knowledge_db_metadata WHERE singleton_id = 1"
    ).fetchone()
    if metadata is None or not metadata["db_uuid"] or len(bytes(metadata["cursor_hmac_secret"])) != 32:
        raise RuntimeError("knowledge_db_metadata singleton is incomplete")
    if any(int(metadata[key]) < 0 for key in ("data_revision", "semantic_revision", "domain_input_revision")):
        raise RuntimeError("knowledge_db_metadata revision cannot be negative")
    conn.execute(
        """CREATE UNIQUE INDEX IF NOT EXISTS idx_domains_generated_key_unique
           ON domains(generated_key)
           WHERE owner_kind = 'generated' AND generated_key IS NOT NULL"""
    )
    _ensure_current_projection(conn)
    _install_projection_triggers(conn)


def _ensure_current_projection(conn: sqlite3.Connection) -> None:
    """Keep history intact. Only current graph mentions can support exploration."""
    conn.execute(
        """CREATE TABLE IF NOT EXISTS concept_link_supports (
               link_id TEXT NOT NULL REFERENCES concept_links(id) ON DELETE CASCADE,
               from_graph_id TEXT NOT NULL, from_node_id TEXT NOT NULL,
               to_graph_id TEXT NOT NULL, to_node_id TEXT NOT NULL,
               PRIMARY KEY(link_id, from_graph_id, from_node_id, to_graph_id, to_node_id)
           )"""
    )
    # Keep obsolete supports after graph deletion. Otherwise the link would
    # silently revert to the pre-migration policy for links of unknown origin.
    conn.execute("CREATE INDEX IF NOT EXISTS idx_galaxy_mentions ON graph_nodes(concept_id, graph_id)")
    # init_db holds BEGIN IMMEDIATE. Replace only the previous definition,
    # never a user's graphs or any dependent rows, on an existing database.
    previous = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type='view' AND name='galaxy_current_graphs'"
    ).fetchone()
    if previous and "galaxy_graph_visibility" not in previous["sql"]:
        conn.execute("DROP VIEW galaxy_current_graphs")
        conn.execute(
            """UPDATE knowledge_db_metadata SET data_revision = data_revision + 1,
                      semantic_revision = semantic_revision + 1,
                      domain_input_revision = domain_input_revision + 1 WHERE singleton_id = 1"""
        )
    # Source purging retains user outlines but clears the binding. Detached
    # graphs must not re-enter exploration as newly independent documents.
    conn.execute(
        """CREATE VIEW IF NOT EXISTS galaxy_graph_visibility AS
           SELECT g.id, g.parent_graph_id,
                  (g.source_type IS 'long_text' AND g.parent_graph_id IS NOT NULL
                   AND g.source_id IS NULL AND g.source_version_id IS NULL) AS inherits_parent
           FROM knowledge_graphs g
           WHERE g.archived_at IS NULL AND g.deleted_at IS NULL AND g.source_detached_at IS NULL
             AND ((COALESCE(g.source_id, '') = '' AND COALESCE(g.source_version_id, '') = '')
               OR EXISTS (
                   SELECT 1 FROM source_documents d
                   JOIN source_versions v ON v.id = d.current_version_id AND v.source_id = d.id
                   WHERE d.id = g.source_id AND d.archived_at IS NULL AND d.deleted_at IS NULL
                     AND v.id = g.source_version_id
               ))"""
    )
    # Older chapters without their own binding inherit the parent's version.
    # UNION terminates even on a malformed parent cycle, which has no visible root.
    conn.execute(
        """CREATE VIEW IF NOT EXISTS galaxy_current_graphs AS
           SELECT g.* FROM knowledge_graphs g JOIN galaxy_graph_visibility v ON v.id = g.id
           WHERE NOT v.inherits_parent OR EXISTS (
               WITH RECURSIVE lineage(id) AS (
                   SELECT v.parent_graph_id
                   UNION
                   SELECT p.parent_graph_id FROM lineage l JOIN galaxy_graph_visibility p ON p.id = l.id
                   WHERE p.inherits_parent
               )
               SELECT 1 FROM lineage l JOIN galaxy_graph_visibility root ON root.id = l.id
               WHERE NOT root.inherits_parent
           )"""
    )
    conn.execute(
        """CREATE VIEW IF NOT EXISTS galaxy_current_mentions AS
           SELECT n.* FROM graph_nodes n JOIN galaxy_current_graphs g ON g.id = n.graph_id"""
    )
    conn.execute(
        """CREATE VIEW IF NOT EXISTS galaxy_current_concepts AS
           SELECT c.id, c.canonical_label, c.summary, c.domain_id, c.created_at, c.updated_at,
                  CASE WHEN EXISTS (SELECT 1 FROM graph_nodes n WHERE n.concept_id = c.id)
                       THEN (SELECT COUNT(*) FROM galaxy_current_mentions n WHERE n.concept_id = c.id)
                       ELSE c.mention_count END AS mention_count
           FROM concepts c
           WHERE NOT EXISTS (SELECT 1 FROM graph_nodes n WHERE n.concept_id = c.id)
              OR EXISTS (SELECT 1 FROM galaxy_current_mentions n WHERE n.concept_id = c.id)"""
    )
    # A shared concept name in another graph is not proof that a previous
    # automatic link still holds. Legacy candidates have no precise lineage.
    conn.execute(
        """CREATE VIEW IF NOT EXISTS galaxy_current_links AS
           SELECT l.* FROM concept_links l
           JOIN galaxy_current_concepts a ON a.id = l.from_concept
           JOIN galaxy_current_concepts b ON b.id = l.to_concept
           WHERE COALESCE(l.source, '') NOT IN ('embedding_similarity', 'shared_label_fragment')
              OR EXISTS (
                  SELECT 1 FROM concept_link_supports s
                  JOIN galaxy_current_mentions x ON x.id = s.from_node_id AND x.graph_id = s.from_graph_id
                  JOIN galaxy_current_mentions y ON y.id = s.to_node_id AND y.graph_id = s.to_graph_id
                  WHERE s.link_id = l.id AND x.concept_id = l.from_concept AND y.concept_id = l.to_concept
              )
              OR (NOT EXISTS (SELECT 1 FROM concept_link_supports s WHERE s.link_id = l.id)
                  AND NOT EXISTS (
                      SELECT 1 FROM graph_nodes n
                      WHERE n.concept_id IN (l.from_concept, l.to_concept)
                        AND NOT EXISTS (SELECT 1 FROM galaxy_current_graphs g WHERE g.id = n.graph_id)
                  ))"""
    )
    _ensure_projected_links(conn)
    # Separate trigger also upgrades installations with the original data trigger.
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS tr_galaxy_source_visibility
           AFTER UPDATE OF current_version_id, archived_at, deleted_at ON source_documents
           WHEN OLD.current_version_id IS NOT NEW.current_version_id
             OR OLD.archived_at IS NOT NEW.archived_at OR OLD.deleted_at IS NOT NEW.deleted_at
           BEGIN
             UPDATE knowledge_db_metadata SET data_revision = data_revision + 1,
                    semantic_revision = semantic_revision + 1,
                    domain_input_revision = domain_input_revision + 1 WHERE singleton_id = 1;
           END"""
    )


def _ensure_projected_links(conn: sqlite3.Connection) -> None:
    conn.execute("CREATE VIEW IF NOT EXISTS galaxy_projected_links AS " + projected_links_sql())


def projected_links_sql(*, review: bool = False) -> str:
    """One read-only edge identity per stored link or current graph relation.

    Keep the two write models separate. Unscored document relations have no
    synthetic confidence. Their direction is explicit, even for "related".
    """
    symmetric = ", ".join(f"'{name}'" for name in sorted(SYMMETRIC_RELATION_TYPES))
    # Only the review queue may surface rejected document edges for restoration.
    visible = "" if review else "r.review_status IS NOT 'rejected' AND "
    return f"""
            SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                   l.evidence, l.source, l.status, l.created_at,
                   NULL AS graph_id, NULL AS relation_id,
                   lower(trim(COALESCE(l.relation_type, 'related'))) NOT IN ({symmetric}) AS directed,
                   CASE WHEN l.status = 'confirmed' THEN 4
                        WHEN l.source IN ('embedding_similarity', 'shared_label_fragment') THEN 0
                        WHEN l.status = 'pending' THEN 1 ELSE 0 END AS cluster_weight
              FROM galaxy_current_links l
            UNION ALL
            SELECT 'gr:' || r.id, a.concept_id, b.concept_id, r.relation_type, NULL,
                   r.evidence, 'graph_relation', COALESCE(r.review_status, 'pending'), r.created_at,
                   r.graph_id, r.id, r.directed,
                   CASE WHEN r.review_status = 'confirmed' THEN 4
                        WHEN COALESCE(r.review_status, 'pending') <> 'pending' THEN 0
                        WHEN EXISTS (
                            SELECT 1 FROM json_each(
                                CASE WHEN json_valid(r.evidence) THEN r.evidence ELSE '[]' END
                            ) e
                            WHERE CASE WHEN e.type = 'object' THEN
                                json_type(r.evidence) = 'array'
                                AND json_type(e.value, '$.valid') = 'true'
                                AND json_type(e.value, '$.start') = 'integer'
                                AND json_type(e.value, '$.end') = 'integer'
                                AND e.value ->> '$.start' >= 0
                                AND e.value ->> '$.end' > e.value ->> '$.start'
                                AND e.value ->> '$.end' <= length(g.raw_content)
                                AND trim(COALESCE(e.value ->> '$.quote', e.value ->> '$.text', '')) <> ''
                                AND substr(g.raw_content, (e.value ->> '$.start') + 1,
                                           (e.value ->> '$.end') - (e.value ->> '$.start'))
                                    = COALESCE(e.value ->> '$.quote', e.value ->> '$.text')
                            END
                        ) THEN 2 ELSE 1 END
              FROM graph_relations r
              JOIN galaxy_current_graphs g ON g.id = r.graph_id
              JOIN graph_nodes a ON a.id = r.from_node_id AND a.graph_id = g.id
              JOIN graph_nodes b ON b.id = r.to_node_id AND b.graph_id = g.id
              JOIN concepts ca ON ca.id = a.concept_id
              JOIN concepts cb ON cb.id = b.concept_id
             WHERE {visible}a.concept_id <> b.concept_id
               AND NOT EXISTS (SELECT 1 FROM concept_links l WHERE l.id = 'gr:' || r.id)"""


def _ensure_domain_columns(conn: sqlite3.Connection) -> None:
    columns = {row["name"] for row in conn.execute("PRAGMA table_info(domains)")}
    if not columns:
        raise RuntimeError("domains table must exist before galaxy snapshot initialization")
    if "owner_kind" not in columns:
        _add_domain_column(
            conn,
            "owner_kind TEXT NOT NULL DEFAULT 'legacy' CHECK(owner_kind IN ('legacy', 'custom', 'generated'))",
            "owner_kind",
        )
    if "generated_key" not in columns:
        _add_domain_column(conn, "generated_key TEXT", "generated_key")


def _add_domain_column(conn: sqlite3.Connection, definition: str, column: str) -> None:
    try:
        conn.execute(f"ALTER TABLE domains ADD COLUMN {definition}")
    except sqlite3.OperationalError as exc:
        if "duplicate column name" not in str(exc).lower():
            raise
    columns = {row["name"] for row in conn.execute("PRAGMA table_info(domains)")}
    if column not in columns:
        raise RuntimeError(f"domains.{column} migration did not complete")


def _columns(conn: sqlite3.Connection, table: str) -> set[str]:
    return {str(row["name"]) for row in conn.execute(f"PRAGMA table_info({table})")}


def _install_projection_triggers(conn: sqlite3.Connection) -> None:
    # Data and semantic revisions are projections consumed by clients. Embedding
    # blobs, operational timestamps, and generated-domain output are excluded.
    simple: dict[str, dict[str, Any]] = {
        "concepts": {
            "data": ("canonical_label", "summary", "domain_id", "mention_count"),
            "semantic": ("canonical_label", "summary"),
        },
        "concept_link_supports": {
            "domain_input": ("link_id", "from_graph_id", "from_node_id", "to_graph_id", "to_node_id"),
            "data": ("link_id", "from_graph_id", "from_node_id", "to_graph_id", "to_node_id"),
            "semantic": ("link_id", "from_graph_id", "from_node_id", "to_graph_id", "to_node_id"),
        },
        "concept_links": {
            "data": ("from_concept", "to_concept", "relation_type", "confidence", "evidence", "source", "status", "created_at"),
            "semantic": ("from_concept", "to_concept", "relation_type", "confidence", "status"),
        },
        "concept_aliases": {"data": ("concept_id", "alias")},
        "domains": {"data": ("name", "color", "concept_count", "owner_kind", "generated_key")},
        "knowledge_graphs": {
            "data": ("title", "description", "graph_type", "mermaid_code", "markdown_outline",
                     "raw_content", "source_type", "source_name", "source_id",
                     "source_version_id", "tags", "archived_at", "parent_graph_id"),
            "semantic": ("title", "description", "graph_type", "raw_content", "source_id",
                         "source_version_id", "archived_at", "parent_graph_id"),
        },
        "graph_nodes": {
            "data": ("graph_id", "parent_id", "label", "note", "node_type", "relation_type",
                     "relation_status", "evidence", "related_nodes", "order_index", "created_by", "concept_id"),
            "semantic": ("graph_id", "parent_id", "label", "note", "node_type", "relation_type",
                         "relation_status", "evidence", "related_nodes", "order_index", "concept_id"),
        },
        "graph_relations": {
            "domain_input": ("graph_id", "from_node_id", "to_node_id", "review_status", "evidence"),
            "data": ("graph_id", "from_node_id", "to_node_id", "relation_type", "directed",
                     "review_status", "evidence", "review_note"),
            "semantic": ("graph_id", "from_node_id", "to_node_id", "relation_type", "directed",
                         "review_status", "evidence"),
        },
        "graph_content_contracts": {
            "data": ("graph_id", "schema_version", "main_question", "key_points", "sources", "quality_issues", "review_status"),
            "semantic": ("graph_id", "main_question", "key_points", "sources", "review_status"),
        },
        "graph_relation_audits": {
            "data": ("run_id", "graph_id", "relation_id", "decision", "reason", "model", "prompt_sha256", "source_sha256"),
        },
        "graph_links": {
            "data": ("from_graph_id", "from_node_id", "to_graph_id", "to_node_id", "relation_type", "note"),
            "semantic": ("from_graph_id", "from_node_id", "to_graph_id", "to_node_id", "relation_type"),
        },
        "review_progress": {
            "data": ("graph_id", "node_id", "quiz_id", "cycle_id", "status", "repetitions",
                     "interval_days", "ease_factor", "difficulty", "stability", "retrievability",
                     "due_at", "last_reviewed_at", "updated_at"),
        },
        "review_history": {
            "data": ("concept_id", "review_progress_id", "cycle_id", "rating", "retrievability",
                     "stability", "difficulty", "reviewed_at"),
        },
        "source_documents": {
            "data": ("canonical_key", "title", "source_type", "source_name", "tags", "archived_at"),
        },
        "source_versions": {
            "data": ("source_id", "version_number", "content_hash", "original_filename", "mime_type",
                     "original_size", "object_key", "parsed_content", "parse_status", "parse_error"),
        },
        "source_index_chunks": {
            "data": ("source_version_id", "generation_id", "chunk_index", "text", "char_start",
                     "char_end", "locator_status"),
        },
        "source_version_chunks": {
            "data": ("source_version_id", "legacy_chunk_id", "graph_id", "chunk_index", "text",
                     "char_start", "char_end", "locator_status", "schema_version"),
        },
        "graph_source_spans": {
            "data": ("graph_id", "source_version_id", "char_start", "char_end"),
        },
        "generation_alignment_mentions": {
            "data": ("graph_id", "node_id", "policy_version", "semantic_sha256", "concept_id", "new_concept"),
            "semantic": ("graph_id", "node_id", "policy_version", "semantic_sha256", "concept_id"),
        },
        "content_chunks": {"data": ("graph_id", "chunk_index", "text", "char_start", "char_end")},
    }
    for table, projection in simple.items():
        if not _columns(conn, table):
            continue
        for revision, raw_columns in projection.items():
            available = _columns(conn, table)
            projected = tuple(column for column in raw_columns if column in available)
            changed = (("id",) if "id" in available and "id" not in projected else ()) + projected
            if changed:
                _install_simple_revision(conn, table, changed, revision)

    _install_simple_revision(conn, "graph_nodes", ("graph_id", "concept_id"), "domain_input")
    _install_simple_revision(conn, "knowledge_graphs", ("source_id", "source_version_id", "archived_at"), "domain_input")
    _install_concept_domain_input_triggers(conn)
    _install_link_triggers(conn)
    _install_quality_triggers(conn)
    _install_domain_eligibility_triggers(conn)


def _install_simple_revision(
    conn: sqlite3.Connection, table: str, columns: tuple[str, ...], revision: str,
) -> None:
    for action, alias in (("INSERT", "NEW"), ("DELETE", "OLD")):
        name = f"tr_galaxy_{table}_{revision}_{action.lower()}"
        conn.execute(
            f"""CREATE TRIGGER IF NOT EXISTS {name} AFTER {action} ON {table}
                BEGIN UPDATE knowledge_db_metadata SET {revision}_revision = {revision}_revision + 1
                      WHERE singleton_id = 1; END"""
        )
    name = f"tr_galaxy_{table}_{revision}_update"
    predicate = " OR ".join(f"OLD.{column} IS NOT NEW.{column}" for column in columns)
    conn.execute(
        f"""CREATE TRIGGER IF NOT EXISTS {name} AFTER UPDATE OF {', '.join(columns)} ON {table}
            WHEN {predicate}
            BEGIN UPDATE knowledge_db_metadata SET {revision}_revision = {revision}_revision + 1
                  WHERE singleton_id = 1; END"""
    )


def _concept_eligible(alias: str) -> str:
    return (
        f"({alias}.domain_id IS NULL OR EXISTS (SELECT 1 FROM domains d "
        f"WHERE d.id = {alias}.domain_id AND d.owner_kind = 'generated'))"
    )


def _install_concept_domain_input_triggers(conn: sqlite3.Connection) -> None:
    cols = _columns(conn, "concepts")
    required = {"id", "domain_id", "canonical_label", "mention_count"}
    if not required.issubset(cols):
        return
    eligibility_changed = f"({_concept_eligible('OLD')} != {_concept_eligible('NEW')})"
    relevant_changed = "(OLD.id IS NOT NEW.id OR OLD.canonical_label IS NOT NEW.canonical_label " \
                        "OR OLD.mention_count IS NOT NEW.mention_count)"
    _install_conditional_revision(
        conn, "concepts", "domain_input", "INSERT", _concept_eligible("NEW")
    )
    _install_conditional_revision(
        conn, "concepts", "domain_input", "DELETE", _concept_eligible("OLD")
    )
    conn.execute(
        f"""CREATE TRIGGER IF NOT EXISTS tr_galaxy_concepts_domain_input_update
            AFTER UPDATE OF id, canonical_label, mention_count, domain_id ON concepts
            WHEN ({relevant_changed} AND ({_concept_eligible('OLD')} OR {_concept_eligible('NEW')}))
              OR {eligibility_changed}
            BEGIN UPDATE knowledge_db_metadata SET domain_input_revision = domain_input_revision + 1
                  WHERE singleton_id = 1; END"""
    )


def _install_link_triggers(conn: sqlite3.Connection) -> None:
    required = {"id", "from_concept", "to_concept", "status"}
    if not required.issubset(_columns(conn, "concept_links")):
        return
    eligible = lambda a: (
        f"({a}.status IS NOT 'rejected' AND EXISTS (SELECT 1 FROM concepts a "
        f"WHERE a.id = {a}.from_concept AND {_concept_eligible('a')}) "
        f"AND EXISTS (SELECT 1 FROM concepts b WHERE b.id = {a}.to_concept AND {_concept_eligible('b')}))"
    )
    for action, alias in (("INSERT", "NEW"), ("DELETE", "OLD")):
        _install_conditional_revision(conn, "concept_links", "domain_input", action, eligible(alias))
    conn.execute(
        f"""CREATE TRIGGER IF NOT EXISTS tr_galaxy_concept_links_domain_input_update
            AFTER UPDATE OF id, from_concept, to_concept, status ON concept_links
            WHEN (OLD.id IS NOT NEW.id OR OLD.from_concept IS NOT NEW.from_concept
               OR OLD.to_concept IS NOT NEW.to_concept OR OLD.status IS NOT NEW.status)
             AND ({eligible('OLD')} OR {eligible('NEW')})
            BEGIN UPDATE knowledge_db_metadata SET domain_input_revision = domain_input_revision + 1
                  WHERE singleton_id = 1; END"""
    )


def _install_quality_triggers(conn: sqlite3.Connection) -> None:
    # Install distinct triggers so existing databases also pick up the new
    # visibility and weight inputs without dropping their original triggers.
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS tr_galaxy_graph_visibility
           AFTER UPDATE OF deleted_at, source_detached_at, parent_graph_id, source_type ON knowledge_graphs
           WHEN OLD.deleted_at IS NOT NEW.deleted_at OR OLD.source_detached_at IS NOT NEW.source_detached_at
             OR OLD.parent_graph_id IS NOT NEW.parent_graph_id OR OLD.source_type IS NOT NEW.source_type
           BEGIN UPDATE knowledge_db_metadata SET
                 data_revision = data_revision + 1, semantic_revision = semantic_revision + 1,
                 domain_input_revision = domain_input_revision + 1 WHERE singleton_id = 1; END"""
    )
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS tr_galaxy_link_origin
           AFTER UPDATE OF source ON concept_links WHEN OLD.source IS NOT NEW.source
           BEGIN UPDATE knowledge_db_metadata SET semantic_revision = semantic_revision + 1,
                 domain_input_revision = domain_input_revision + 1 WHERE singleton_id = 1; END"""
    )
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS tr_galaxy_graph_quote_input
           AFTER UPDATE OF raw_content ON knowledge_graphs
           WHEN OLD.raw_content IS NOT NEW.raw_content AND EXISTS (
               SELECT 1 FROM graph_relations WHERE graph_id = NEW.id AND review_status = 'pending'
           )
           BEGIN UPDATE knowledge_db_metadata SET domain_input_revision = domain_input_revision + 1
                 WHERE singleton_id = 1; END"""
    )


def _install_domain_eligibility_triggers(conn: sqlite3.Connection) -> None:
    columns = _columns(conn, "domains")
    if not {"id", "owner_kind"}.issubset(columns):
        return
    for action, alias in (("INSERT", "NEW"), ("DELETE", "OLD")):
        # A generated domain can resolve a prior dangling assignment on insert;
        # deleting one can make eligible concepts protected/dangling.
        predicate = (
            f"{alias}.owner_kind = 'generated' AND EXISTS "
            f"(SELECT 1 FROM concepts c WHERE c.domain_id = {alias}.id)"
        )
        _install_conditional_revision(conn, "domains", "domain_input", action, predicate)
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS tr_galaxy_domains_domain_input_update
            AFTER UPDATE OF id, owner_kind ON domains
            WHEN (
                  OLD.owner_kind IS NOT NEW.owner_kind
                  AND EXISTS (SELECT 1 FROM concepts c WHERE c.domain_id = OLD.id)
                  AND ((OLD.owner_kind = 'generated') != (NEW.owner_kind = 'generated'))
                 )
              OR (
                  OLD.id IS NOT NEW.id
                  AND ((OLD.owner_kind = 'generated' AND EXISTS
                          (SELECT 1 FROM concepts c WHERE c.domain_id = OLD.id))
                    OR (NEW.owner_kind = 'generated' AND EXISTS
                          (SELECT 1 FROM concepts c WHERE c.domain_id = NEW.id)))
                 )
            BEGIN UPDATE knowledge_db_metadata SET domain_input_revision = domain_input_revision + 1
                  WHERE singleton_id = 1; END"""
    )


def _install_conditional_revision(
    conn: sqlite3.Connection, table: str, revision: str, action: str, predicate: str,
) -> None:
    alias = "NEW" if action == "INSERT" else "OLD"
    name = f"tr_galaxy_{table}_{revision}_{action.lower()}"
    conn.execute(
        f"""CREATE TRIGGER IF NOT EXISTS {name} AFTER {action} ON {table}
            WHEN {predicate}
            BEGIN UPDATE knowledge_db_metadata SET {revision}_revision = {revision}_revision + 1
                  WHERE singleton_id = 1; END"""
    )


def register_casefold(conn: sqlite3.Connection) -> None:
    """Register Unicode case-folding used by literal alias/canonical search."""
    conn.create_function("galaxy_casefold", 1, _casefold, deterministic=True)


def _casefold(value: Any) -> str:
    return str(value or "").casefold()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _iso_utc(value: datetime) -> str:
    if value.tzinfo is None:
        raise ValueError("snapshot time must be timezone-aware")
    return value.astimezone(timezone.utc).isoformat(timespec="microseconds")


def _parse_utc(value: Any, *, field: str) -> datetime:
    if not isinstance(value, str) or len(value) > 64:
        raise SnapshotConflict(f"invalid {field}")
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError as exc:
        raise SnapshotConflict(f"invalid {field}") from exc
    if parsed.tzinfo is None:
        raise SnapshotConflict(f"invalid {field}")
    try:
        return parsed.astimezone(timezone.utc)
    except (OverflowError, OSError, ValueError) as exc:
        raise SnapshotConflict(f"invalid {field}") from exc


def _b64encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _b64decode(value: str, *, max_chars: int = MAX_SIGNED_TOKEN_CHARS) -> bytes:
    if not isinstance(value, str) or not value or len(value) > max_chars:
        raise SnapshotConflict("invalid signed token")
    if any(char not in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_" for char in value):
        raise SnapshotConflict("invalid signed token")
    try:
        padding = "=" * ((4 - len(value) % 4) % 4)
        return base64.b64decode((value + padding).encode("ascii"), altchars=b"-_", validate=True)
    except Exception as exc:
        raise SnapshotConflict("invalid signed token") from exc


def _secret(conn: sqlite3.Connection) -> bytes:
    row = conn.execute(
        "SELECT cursor_hmac_secret FROM knowledge_db_metadata WHERE singleton_id = 1"
    ).fetchone()
    if row is None:
        raise RuntimeError("galaxy metadata has not been initialized")
    secret = bytes(row[0])
    if len(secret) != 32:
        raise RuntimeError("galaxy signing secret has invalid length")
    return secret


def _seal(conn: sqlite3.Connection, payload: dict[str, Any]) -> str:
    raw = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("ascii")
    signature = hmac.new(_secret(conn), raw, hashlib.sha256).digest()
    return f"{_b64encode(raw)}.{_b64encode(signature)}"


def _unseal(conn: sqlite3.Connection, token: str, *, expected_kind: str) -> dict[str, Any]:
    if not isinstance(token, str) or len(token) > MAX_SIGNED_TOKEN_CHARS:
        raise SnapshotConflict("invalid signed token")
    pieces = token.split(".")
    if len(pieces) != 2:
        raise SnapshotConflict("invalid signed token")
    raw = _b64decode(pieces[0])
    signature = _b64decode(pieces[1], max_chars=128)
    expected = hmac.new(_secret(conn), raw, hashlib.sha256).digest()
    if not hmac.compare_digest(signature, expected):
        raise SnapshotConflict("signed token authentication failed")
    if len(raw) > 6144:
        raise SnapshotConflict("signed token payload is too large")
    try:
        payload = json.loads(raw)
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise SnapshotConflict("invalid signed token payload") from exc
    if (
        not isinstance(payload, dict)
        or payload.get("kind") != expected_kind
        or type(payload.get("v")) is not int
        or payload.get("v") != _TOKEN_VERSION
    ):
        raise SnapshotConflict("unsupported signed token")
    return payload


def create_snapshot(conn: sqlite3.Connection, *, now: datetime | None = None) -> dict[str, Any]:
    now = now or utc_now()
    now_utc = now.astimezone(timezone.utc) if now.tzinfo else None
    if now_utc is None:
        raise ValueError("now must be timezone-aware")
    meta = _metadata(conn)
    issued_at = _iso_utc(now_utc)
    expires_at = _iso_utc(now_utc + timedelta(seconds=SNAPSHOT_TTL_SECONDS))
    payload = {
        "v": _TOKEN_VERSION,
        "kind": "snapshot",
        "db_uuid": str(meta["db_uuid"]),
        "data_revision": int(meta["data_revision"]),
        "semantic_revision": int(meta["semantic_revision"]),
        "domain_input_revision": int(meta["domain_input_revision"]),
        "as_of": issued_at,
        "issued_at": issued_at,
        "expires_at": expires_at,
    }
    token = _seal(conn, payload)
    return {
        "token": token,
        "db_uuid": payload["db_uuid"],
        "data_revision": payload["data_revision"],
        "semantic_revision": payload["semantic_revision"],
        "domain_input_revision": payload["domain_input_revision"],
        "as_of": payload["as_of"],
        "expires_at": payload["expires_at"],
    }


def verify_snapshot(
    conn: sqlite3.Connection, token: str, *, now: datetime | None = None,
) -> dict[str, Any]:
    payload = _unseal(conn, token, expected_kind="snapshot")
    expected_keys = {
        "v", "kind", "db_uuid", "data_revision", "semantic_revision",
        "domain_input_revision", "as_of", "issued_at", "expires_at",
    }
    if set(payload) != expected_keys:
        raise SnapshotConflict("snapshot token schema mismatch")
    now = now or utc_now()
    now = now.astimezone(timezone.utc) if now.tzinfo else None
    if now is None:
        raise ValueError("now must be timezone-aware")
    issued = _parse_utc(payload["issued_at"], field="issued_at")
    as_of = _parse_utc(payload["as_of"], field="as_of")
    expires = _parse_utc(payload["expires_at"], field="expires_at")
    if as_of > now + timedelta(seconds=5) or issued > now + timedelta(seconds=5):
        raise SnapshotConflict("snapshot timestamp is in the future")
    if expires <= now or expires <= issued or (expires - issued).total_seconds() > SNAPSHOT_TTL_SECONDS:
        raise SnapshotConflict("snapshot expired")
    meta = _metadata(conn)
    if str(payload["db_uuid"]) != str(meta["db_uuid"]):
        raise SnapshotConflict("snapshot belongs to another database")
    for key in ("data_revision", "semantic_revision", "domain_input_revision"):
        value = payload[key]
        if type(value) is not int or value < 0 or value != int(meta[key]):
            raise SnapshotConflict("snapshot revision changed")
    return {
        "token": token,
        "db_uuid": str(payload["db_uuid"]),
        "data_revision": int(payload["data_revision"]),
        "semantic_revision": int(payload["semantic_revision"]),
        "domain_input_revision": int(payload["domain_input_revision"]),
        "as_of": _iso_utc(as_of),
        "expires_at": _iso_utc(expires),
    }


def create_cursor(
    conn: sqlite3.Connection,
    *,
    snapshot: dict[str, Any],
    filters: dict[str, Any],
    order: str,
    last: dict[str, Any],
) -> str:
    payload = {
        "v": _TOKEN_VERSION,
        "kind": "cursor",
        "db_uuid": snapshot["db_uuid"],
        "snapshot_sha256": hashlib.sha256(snapshot["token"].encode("ascii")).hexdigest(),
        "filters_sha256": hashlib.sha256(
            json.dumps(filters, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("ascii")
        ).hexdigest(),
        "order": order,
        "last": last,
        "expires_at": snapshot["expires_at"],
    }
    return _seal(conn, payload)


def verify_cursor(
    conn: sqlite3.Connection,
    cursor: str,
    *,
    snapshot: dict[str, Any],
    filters: dict[str, Any],
    order: str,
    now: datetime | None = None,
) -> dict[str, Any]:
    payload = _unseal(conn, cursor, expected_kind="cursor")
    if set(payload) != {"v", "kind", "db_uuid", "snapshot_sha256", "filters_sha256", "order", "last", "expires_at"}:
        raise SnapshotConflict("cursor schema mismatch")
    expected_snapshot = hashlib.sha256(snapshot["token"].encode("ascii")).hexdigest()
    expected_filters = hashlib.sha256(
        json.dumps(filters, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("ascii")
    ).hexdigest()
    if (payload["db_uuid"] != snapshot["db_uuid"] or payload["snapshot_sha256"] != expected_snapshot
            or payload["filters_sha256"] != expected_filters or payload["order"] != order):
        raise SnapshotConflict("cursor scope changed")
    now = now or utc_now()
    now = now.astimezone(timezone.utc) if now.tzinfo else None
    if now is None:
        raise ValueError("now must be timezone-aware")
    expires = _parse_utc(payload["expires_at"], field="cursor expiry")
    if expires <= now or payload["expires_at"] != snapshot["expires_at"]:
        raise SnapshotConflict("cursor expired")
    last = payload["last"]
    if not isinstance(last, dict) or len(last) > 4:
        raise SnapshotConflict("cursor position is invalid")
    return last


def _metadata(conn: sqlite3.Connection):
    row = conn.execute(
        """SELECT db_uuid, data_revision, semantic_revision, domain_input_revision
           FROM knowledge_db_metadata WHERE singleton_id = 1"""
    ).fetchone()
    if row is None:
        raise RuntimeError("galaxy snapshot schema has not been initialized")
    return row


def global_totals(conn: sqlite3.Connection, *, min_confidence: float) -> dict[str, Any]:
    row = conn.execute(
        """SELECT (SELECT COUNT(*) FROM concepts) AS stored_concepts,
                   (SELECT COUNT(*) FROM knowledge_graphs g JOIN source_documents d ON d.id = g.source_id
                    WHERE g.archived_at IS NULL AND g.deleted_at IS NULL AND g.source_detached_at IS NULL
                      AND d.archived_at IS NULL AND d.deleted_at IS NULL
                      AND g.source_version_id IS NOT d.current_version_id) AS outdated_graph_count,
                   COUNT(*) AS explorable_concepts,
                   SUM(CASE WHEN c.domain_id IS NULL OR gd.owner_kind = 'generated' THEN 1 ELSE 0 END)
                       AS clustering_eligible_concepts,
                   SUM(CASE WHEN c.domain_id IS NULL THEN 1 ELSE 0 END) AS unassigned_concepts,
                   SUM(CASE WHEN c.domain_id IS NOT NULL AND gd.id IS NULL THEN 1 ELSE 0 END) AS dangling_domain_concepts,
                   SUM(CASE WHEN c.domain_id IS NOT NULL AND gd.id IS NOT NULL
                                  AND gd.owner_kind IS NOT 'generated' THEN 1 ELSE 0 END) AS protected_concepts
            FROM galaxy_current_concepts c LEFT JOIN domains gd ON gd.id = c.domain_id"""
    ).fetchone()
    links = conn.execute(
        """SELECT COUNT(*) AS stored_links,
                  COUNT(*) FILTER (WHERE l.status = 'rejected') AS rejected_links,
                  COUNT(*) FILTER (WHERE l.status = 'pending') AS pending_links,
                  COUNT(*) FILTER (WHERE l.status = 'confirmed') AS confirmed_links,
                  COUNT(*) FILTER (WHERE l.status IS NULL OR l.status NOT IN
                      ('pending', 'confirmed', 'rejected')) AS unknown_status_links,
                  COUNT(*) FILTER (WHERE a.id IS NULL OR b.id IS NULL) AS missing_endpoint_links
             FROM concept_links l
             LEFT JOIN concepts a ON a.id = l.from_concept
             LEFT JOIN concepts b ON b.id = l.to_concept"""
    ).fetchone()
    stored_status_counts = [dict(r) for r in conn.execute(
        "SELECT status, COUNT(*) AS count FROM concept_links GROUP BY status ORDER BY status"
    )]
    stored_type_counts = [dict(r) for r in conn.execute(
        "SELECT relation_type, COUNT(*) AS count FROM concept_links GROUP BY relation_type ORDER BY relation_type"
    )]
    # Resolve graph/version visibility once. Aggregates are local to this read
    # transaction, so a source revision cannot leak between pages or cutoffs.
    visible_links = below_cutoff = 0
    statuses: dict[str | None, int] = {}
    types: dict[str | None, int] = {}
    for group in conn.execute(
        """SELECT status, relation_type, COUNT(*) AS total,
                  COUNT(*) FILTER (WHERE relation_id IS NOT NULL OR confidence >= ?) AS visible
             FROM galaxy_projected_links
            WHERE status IS NOT 'rejected'
            GROUP BY status, relation_type""",
        (min_confidence,),
    ):
        count = group["visible"]
        below_cutoff += group["total"] - count
        if count:
            visible_links += count
            status, kind = group["status"], group["relation_type"]
            statuses[status] = statuses.get(status, 0) + count
            types[kind] = types.get(kind, 0) + count

    def counts(field, groups):
        # Preserve SQLite's ascending text order with NULL first.
        return [{field: k, "count": groups[k]} for k in sorted(groups, key=lambda k: (k is not None, k))]

    visible_status_counts = counts("status", statuses)
    visible_type_counts = counts("relation_type", types)
    return {
        **{key: int(row[key] or 0) for key in (
            "stored_concepts", "outdated_graph_count", "explorable_concepts", "clustering_eligible_concepts", "unassigned_concepts",
            "dangling_domain_concepts", "protected_concepts",
        )},
        **{key: int(links[key] or 0) for key in (
            "stored_links", "rejected_links", "pending_links",
            "confirmed_links", "unknown_status_links",
        )},
        "explorable_links": visible_links,
        "links_below_min_confidence": below_cutoff,
        # This nested summary makes the distinction between all stored rows and
        # the thresholded, endpoint-resolved visible set explicit. Rejected
        # rows appear only in the stored side; unknown statuses stay unknown.
        "link_coverage": {
            "min_confidence": min_confidence,
            "stored_all": int(links["stored_links"] or 0),
            "visible_after_cutoff": visible_links,
            "rejected_stored": int(links["rejected_links"] or 0),
            "below_cutoff_with_valid_endpoints": below_cutoff,
            "missing_endpoint_stored": int(links["missing_endpoint_links"] or 0),
            "unknown_status_stored": int(links["unknown_status_links"] or 0),
            "stored_status_counts": stored_status_counts,
            "visible_status_counts": visible_status_counts,
            "stored_relation_type_counts": stored_type_counts,
            "visible_relation_type_counts": visible_type_counts,
        },
        "stored_domains": int(conn.execute("SELECT COUNT(*) FROM domains").fetchone()[0]),
    }


def list_domain_overview(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute(
        """SELECT d.id, d.name, d.color, d.owner_kind,
                  COUNT(c.id) AS assigned_concept_count
           FROM domains d LEFT JOIN galaxy_current_concepts c ON c.domain_id = d.id
           GROUP BY d.id, d.name, d.color, d.owner_kind
           ORDER BY d.name COLLATE NOCASE, d.id"""
    ).fetchall()
    return [dict(row) for row in rows]


def fetch_legacy_concepts(
    conn: sqlite3.Connection,
    *,
    limit: int,
    as_of: datetime,
    include_mastery: bool,
) -> list[dict[str, Any]]:
    """Return legacy concept rows on the caller's snapshot connection."""
    rows = conn.execute(
        """SELECT id, canonical_label, summary, domain_id, mention_count, created_at, updated_at
             FROM galaxy_current_concepts
            ORDER BY mention_count DESC, updated_at DESC, id ASC
            LIMIT ?""",
        (limit,),
    ).fetchall()
    concepts = [dict(row) for row in rows]
    if include_mastery and concepts:
        mastery = mastery_for_concepts(conn, [str(item["id"]) for item in concepts], as_of)
        for item in concepts:
            item["mastery"] = mastery[str(item["id"])]
    return concepts


def fetch_legacy_links(
    conn: sqlite3.Connection,
    *,
    limit: int,
    min_confidence: float,
    concept_id: str | None = None,
) -> list[dict[str, Any]]:
    """Return legacy link DTOs, excluding rejected rows, in their old order."""
    endpoint_filter = ""
    params: list[Any] = [min_confidence]
    if concept_id is not None:
        endpoint_filter = "AND (l.from_concept = ? OR l.to_concept = ?)"
        params.extend((concept_id, concept_id))
    rows = conn.execute(
        f"""SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                   l.evidence, l.source, l.status, l.created_at, l.graph_id, l.directed,
                   a.canonical_label AS from_label, b.canonical_label AS to_label
             FROM galaxy_projected_links l
             JOIN concepts a ON a.id = l.from_concept
             JOIN concepts b ON b.id = l.to_concept
            WHERE (l.relation_id IS NOT NULL OR l.confidence >= ?) AND l.status IS NOT 'rejected'
              {endpoint_filter}
            ORDER BY l.confidence DESC,
                     CASE WHEN l.relation_id IS NOT NULL AND l.status = 'confirmed' THEN 0 ELSE 1 END,
                     l.created_at DESC, l.id ASC
            LIMIT ?""",
        (*params, limit),
    ).fetchall()
    return [_link_dto(row) for row in rows]


def fetch_legacy_domains(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Return the legacy domain row shape using the same read transaction."""
    return [dict(row) for row in conn.execute(
        """SELECT d.id, d.name, d.color, d.owner_kind, d.generated_key, d.created_at,
                  COALESCE(c.total, 0) AS concept_count
             FROM domains d LEFT JOIN (
                  SELECT domain_id, COUNT(*) AS total FROM galaxy_current_concepts
                   WHERE domain_id IS NOT NULL GROUP BY domain_id
             ) c ON c.domain_id = d.id
            ORDER BY concept_count DESC, d.created_at ASC, d.id ASC"""
    ).fetchall()]


def count_legacy_graphs(conn: sqlite3.Connection) -> int:
    return int(conn.execute(
        "SELECT COUNT(*) FROM galaxy_current_graphs"
    ).fetchone()[0])


def fetch_legacy_graphs(conn: sqlite3.Connection, *, limit: int) -> list[dict[str, Any]]:
    """Read the compatibility graph DTOs without opening another connection."""
    rows = conn.execute(
        """SELECT id, title, description, graph_type, source_type,
                  source_name, source_id, source_version_id, tags, archived_at,
                  created_at, updated_at
             FROM galaxy_current_graphs
            ORDER BY updated_at DESC, id ASC
            LIMIT ?""",
        (limit,),
    ).fetchall()
    graphs: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        try:
            tags = json.loads(item.get("tags") or "[]")
        except (TypeError, json.JSONDecodeError):
            tags = []
        item["tags"] = tags if isinstance(tags, list) else []
        graphs.append(item)
    return graphs


def concept_filter_sql(
    *, domain_id: str | None, query: str | None,
) -> tuple[str, list[Any]]:
    clauses: list[str] = []
    args: list[Any] = []
    if domain_id is not None:
        clauses.append("c.domain_id = ?")
        args.append(domain_id)
    if query is not None:
        clauses.append(
            "(instr(galaxy_casefold(c.canonical_label), galaxy_casefold(?)) > 0 "
            "OR EXISTS (SELECT 1 FROM concept_aliases qa WHERE qa.concept_id = c.id "
            "AND instr(galaxy_casefold(qa.alias), galaxy_casefold(?)) > 0))"
        )
        args.extend((query, query))
    return (" AND ".join(clauses) if clauses else "1=1", args)


def count_concepts(
    conn: sqlite3.Connection, *, domain_id: str | None, query: str | None,
) -> int:
    where, args = concept_filter_sql(domain_id=domain_id, query=query)
    return int(conn.execute(
        f"SELECT COUNT(*) FROM galaxy_current_concepts c LEFT JOIN domains d ON d.id = c.domain_id WHERE {where}", args
    ).fetchone()[0])


def fetch_concepts(
    conn: sqlite3.Connection,
    *,
    limit: int,
    last: dict[str, Any] | None,
    domain_id: str | None,
    query: str | None,
    as_of: datetime,
) -> list[dict[str, Any]]:
    where, args = concept_filter_sql(domain_id=domain_id, query=query)
    if last is not None:
        if set(last) != {"id"} or not isinstance(last["id"], str):
            raise SnapshotConflict("concept cursor position is invalid")
        where += " AND c.id > ?"
        args.append(last["id"])
    rows = conn.execute(
        f"""SELECT c.id, c.canonical_label, c.summary, c.domain_id, c.mention_count,
                   d.name AS domain_name, d.color AS domain_color, d.owner_kind,
                   CASE WHEN c.domain_id IS NULL THEN 'unassigned'
                        WHEN d.id IS NULL THEN 'dangling'
                        WHEN d.owner_kind = 'generated' THEN 'generated'
                        ELSE 'protected' END AS domain_state,
                   1 AS is_explorable,
                   CASE WHEN c.domain_id IS NULL OR d.owner_kind = 'generated' THEN 1 ELSE 0 END AS clustering_eligible
            FROM galaxy_current_concepts c LEFT JOIN domains d ON d.id = c.domain_id
            WHERE {where}
            ORDER BY c.id ASC
            LIMIT ?""",
        [*args, limit],
    ).fetchall()
    items = [dict(row) for row in rows]
    return _hydrate_concept_rows(conn, items, as_of)


def fetch_concepts_by_ids(
    conn: sqlite3.Connection,
    concept_ids: list[str],
    *,
    as_of: datetime,
) -> list[dict[str, Any]]:
    """Hydrate a bounded set of concepts using the caller's read snapshot."""
    unique_ids = list(dict.fromkeys(str(value) for value in concept_ids))
    items: list[dict[str, Any]] = []
    for offset in range(0, len(unique_ids), _FRONTIER_SQL_BATCH_SIZE):
        batch = unique_ids[offset:offset + _FRONTIER_SQL_BATCH_SIZE]
        if not batch:
            continue
        placeholders = ",".join("?" for _ in batch)
        rows = conn.execute(
            f"""SELECT c.id, c.canonical_label, c.summary, c.domain_id, c.mention_count,
                       d.name AS domain_name, d.color AS domain_color, d.owner_kind,
                       CASE WHEN c.domain_id IS NULL THEN 'unassigned'
                            WHEN d.id IS NULL THEN 'dangling'
                            WHEN d.owner_kind = 'generated' THEN 'generated'
                            ELSE 'protected' END AS domain_state,
                       1 AS is_explorable,
                       CASE WHEN c.domain_id IS NULL OR d.owner_kind = 'generated' THEN 1 ELSE 0 END AS clustering_eligible
                FROM galaxy_current_concepts c LEFT JOIN domains d ON d.id = c.domain_id
                WHERE c.id IN ({placeholders})
                ORDER BY c.id ASC""",
            batch,
        ).fetchall()
        items.extend(dict(row) for row in rows)
    return _hydrate_concept_rows(conn, items, as_of)


def fetch_concept(
    conn: sqlite3.Connection,
    concept_id: str,
    *,
    as_of: datetime,
) -> dict[str, Any] | None:
    items = fetch_concepts_by_ids(conn, [concept_id], as_of=as_of)
    return items[0] if items else None


def _hydrate_concept_rows(
    conn: sqlite3.Connection,
    items: list[dict[str, Any]],
    as_of: datetime,
) -> list[dict[str, Any]]:
    if not items:
        return items
    ids = [item["id"] for item in items]
    placeholders = ",".join("?" for _ in ids)
    aliases: dict[str, list[str]] = {concept_id: [] for concept_id in ids}
    for row in conn.execute(
        f"""SELECT concept_id, alias FROM concept_aliases WHERE concept_id IN ({placeholders})
            ORDER BY galaxy_casefold(alias), id""",
        ids,
    ):
        aliases[row["concept_id"]].append(row["alias"])
    mastery = mastery_for_concepts(conn, ids, as_of)
    for item in items:
        item["aliases"] = aliases[item["id"]]
        item["mention_count"] = int(item["mention_count"]) if item["mention_count"] is not None else None
        item["is_explorable"] = bool(item["is_explorable"])
        item["clustering_eligible"] = bool(item["clustering_eligible"])
        item["mastery"] = mastery[item["id"]]
    return items


def count_concept_mentions(conn: sqlite3.Connection, concept_id: str) -> int:
    return int(conn.execute(
        "SELECT COUNT(*) FROM galaxy_current_mentions WHERE concept_id = ?", (concept_id,),
    ).fetchone()[0])


def fetch_concept_mentions(
    conn: sqlite3.Connection,
    concept_id: str,
    *,
    limit: int,
) -> list[dict[str, Any]]:
    """Read bounded mention metadata without copying complete source bodies."""
    rows = conn.execute(
        """SELECT n.id AS node_id, n.graph_id, n.label, n.note, n.evidence,
                  n.node_type, n.relation_type, n.relation_status, n.order_index,
                  g.title AS graph_title,
                  g.source_id, d.source_name, g.source_version_id,
                  v.version_number
           FROM graph_nodes n
           JOIN galaxy_current_graphs g ON g.id = n.graph_id
           LEFT JOIN source_documents d ON d.id = g.source_id
           LEFT JOIN source_versions v
             ON v.id = g.source_version_id AND v.source_id = g.source_id
           LEFT JOIN graph_source_spans gs
             ON gs.graph_id = g.id AND gs.source_version_id = v.id
           WHERE n.concept_id = ?
           ORDER BY n.graph_id ASC, n.order_index ASC, n.id ASC
           LIMIT ?""",
        (concept_id, limit),
    ).fetchall()
    source_offset_cache: dict[tuple[str, str], int | None] = {}
    mentions: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        locator = _exact_mention_locator(conn, item, source_offset_cache)
        mentions.append({
            "node_id": item["node_id"],
            "graph_id": item["graph_id"],
            "graph_title": item["graph_title"],
            "label": item["label"],
            "note": item["note"],
            "node_type": item["node_type"],
            "relation_type": item["relation_type"],
            "relation_status": item["relation_status"],
            "order_index": item["order_index"],
            "source_id": item["source_id"],
            "source_name": item["source_name"],
            "source_version_id": item["source_version_id"],
            "version_number": item["version_number"],
            "locator": locator,
        })
    return mentions


def _exact_mention_locator(
    conn: sqlite3.Connection,
    row: dict[str, Any],
    source_offset_cache: dict[tuple[str, str], int | None],
) -> dict[str, Any]:
    """Verify the mention against source text inside SQLite, returning only its quote."""
    version_id = row.get("source_version_id")
    graph_id = row.get("graph_id")
    if not isinstance(version_id, str) or not isinstance(graph_id, str):
        return {"status": "unavailable"}

    scope = (version_id, graph_id)
    if scope not in source_offset_cache:
        source_scope = conn.execute(
            """SELECT CASE
                     WHEN g.raw_content IS NOT NULL AND v.parsed_content IS NOT NULL
                      AND length(g.raw_content) > 0 AND length(v.parsed_content) > 0
                      AND (
                           (gs.char_start IS NULL AND gs.char_end IS NULL
                            AND g.raw_content = v.parsed_content)
                           OR
                           (typeof(gs.char_start) = 'integer'
                            AND typeof(gs.char_end) = 'integer'
                            AND gs.char_start >= 0 AND gs.char_end > gs.char_start
                            AND gs.char_end <= length(v.parsed_content)
                            AND substr(v.parsed_content, gs.char_start + 1,
                                       gs.char_end - gs.char_start) = g.raw_content)
                          )
                     THEN CASE WHEN gs.char_start IS NULL THEN 0 ELSE gs.char_start END
                     ELSE NULL
                   END AS source_offset
               FROM knowledge_graphs g
               JOIN source_versions v
                 ON v.id = g.source_version_id AND v.source_id = g.source_id
               LEFT JOIN graph_source_spans gs
                 ON gs.graph_id = g.id AND gs.source_version_id = v.id
               WHERE g.id = ? AND v.id = ?""",
            (graph_id, version_id),
        ).fetchone()
        source_offset_cache[scope] = (
            int(source_scope["source_offset"])
            if source_scope is not None and type(source_scope["source_offset"]) is int
            else None
        )
    source_offset = source_offset_cache[scope]
    if source_offset is None:
        return {"status": "unavailable"}

    quote_range = _mention_quote_range(conn, row, source_offset)
    if quote_range is None:
        return {"status": "unavailable"}
    local_start, local_end, quote = quote_range
    start, end = source_offset + local_start, source_offset + local_end

    # A concept can have many mentions in a long source. Select only chunks
    # covering this verified quote, with a small deterministic cap for
    # pathological overlapping chunk layouts.
    chunks = conn.execute(
        """SELECT c.legacy_chunk_id, c.chunk_index
           FROM source_version_chunks c
           JOIN source_versions v ON v.id = c.source_version_id
           WHERE c.source_version_id = ? AND c.graph_id = ? AND c.locator_status = 'exact'
             AND typeof(c.char_start) = 'integer' AND typeof(c.char_end) = 'integer'
             AND c.char_start >= 0 AND c.char_end > c.char_start
             AND c.char_end <= length(v.parsed_content)
             AND substr(v.parsed_content, c.char_start + 1, c.char_end - c.char_start) = c.text
             AND c.char_start <= ? AND c.char_end >= ?
           ORDER BY c.chunk_index ASC, c.legacy_chunk_id ASC
           LIMIT 8""",
        (version_id, graph_id, start, end),
    ).fetchall()
    if not chunks:
        return {"status": "unavailable"}
    match = chunks[0]
    return {
        "status": "exact",
        "quote": quote,
        "start": start,
        "end": end,
        "chunk_id": match["legacy_chunk_id"],
        "chunk_index": match["chunk_index"],
    }


def _mention_quote_range(
    conn: sqlite3.Connection,
    row: dict[str, Any],
    source_offset: int,
) -> tuple[int, int, str] | None:
    graph_id = row["graph_id"]
    version_id = row["source_version_id"]
    try:
        evidence = row.get("evidence")
        parsed = json.loads(evidence) if isinstance(evidence, str) else evidence
    except (TypeError, json.JSONDecodeError):
        parsed = None
    if isinstance(parsed, list):
        for entry in parsed:
            if not isinstance(entry, dict) or entry.get("valid") is not True:
                continue
            quote = str(entry.get("quote") or entry.get("text") or "")
            start, end = entry.get("start"), entry.get("end")
            if not quote or type(start) is not int or type(end) is not int or not 0 <= start < end:
                continue
            actual_quote = _read_verified_mention_slice(
                conn, graph_id=graph_id, version_id=version_id,
                source_offset=source_offset, start=start, end=end,
            )
            if actual_quote == quote:
                return start, end, quote
    label = row.get("label")
    if isinstance(label, str) and label:
        position = conn.execute(
            """SELECT instr(g.raw_content, ?) AS first_position,
                      instr(substr(g.raw_content, instr(g.raw_content, ?) + length(?)), ?) AS next_position
               FROM knowledge_graphs g
               WHERE g.id = ? AND g.source_version_id = ?""",
            (label, label, label, label, graph_id, version_id),
        ).fetchone()
        first_position = int(position["first_position"] or 0) if position is not None else 0
        next_position = int(position["next_position"] or 0) if position is not None else 0
        if first_position > 0 and next_position == 0:
            start = first_position - 1
            end = start + len(label)
            actual_quote = _read_verified_mention_slice(
                conn, graph_id=graph_id, version_id=version_id,
                source_offset=source_offset, start=start, end=end,
            )
            if actual_quote == label:
                return start, end, label
    return None


def _read_verified_mention_slice(
    conn: sqlite3.Connection,
    *,
    graph_id: str,
    version_id: str,
    source_offset: int,
    start: int,
    end: int,
) -> str | None:
    row = conn.execute(
        """SELECT substr(g.raw_content, ?, ?) AS graph_quote,
                  substr(v.parsed_content, ?, ?) AS source_quote
           FROM knowledge_graphs g
           JOIN source_versions v
             ON v.id = g.source_version_id AND v.source_id = g.source_id
           WHERE g.id = ? AND v.id = ?
             AND ? >= 0 AND ? > ? AND ? <= length(g.raw_content)
             AND ? <= length(v.parsed_content)""",
        (
            start + 1, end - start,
            source_offset + start + 1, end - start,
            graph_id, version_id,
            start, end, start, end,
            source_offset + end,
        ),
    ).fetchone()
    if row is None or row["graph_quote"] is None or row["graph_quote"] != row["source_quote"]:
        return None
    return str(row["graph_quote"])


def mastery_for_concepts(
    conn: sqlite3.Connection, concept_ids: list[str], as_of: datetime,
) -> dict[str, dict[str, Any]]:
    result = {
        concept_id: {
            "state": "unseen", "review_count": 0, "repetitions": 0,
            "retrievability": None, "mastery": "unseen", "last_reviewed_at": None,
        }
        for concept_id in concept_ids
    }
    if not concept_ids:
        return result
    placeholders = ",".join("?" for _ in concept_ids)
    rows = conn.execute(
        f"""SELECT n.concept_id, rp.id, rp.repetitions, rp.stability, rp.retrievability,
                   rp.last_reviewed_at, rp.updated_at
            FROM review_progress rp JOIN galaxy_current_mentions n ON n.id = rp.node_id
            WHERE n.concept_id IN ({placeholders})
              AND (rp.last_reviewed_at IS NOT NULL OR rp.repetitions > 0)
            ORDER BY rp.updated_at DESC, rp.id DESC""",
        concept_ids,
    ).fetchall()
    selected: set[str] = set()
    for row in rows:
        concept_id = str(row["concept_id"])
        if concept_id in selected:
            continue
        selected.add(concept_id)
        reps = int(row["repetitions"]) if row["repetitions"] is not None else 0
        retrievability: float | None
        source = "stored"
        last = row["last_reviewed_at"]
        if last is not None:
            parsed = _parse_review_datetime(last)
            stability = _finite_float_or_none(row["stability"])
            if parsed is not None and stability is not None:
                days = max(0.0, (as_of - parsed).total_seconds() / 86400.0)
                import math
                retrievability = math.exp(-days / max(stability, 0.1))
                source = "derived"
            else:
                retrievability = _finite_float_or_none(row["retrievability"])
                source = "stored_fallback" if retrievability is not None else "unknown"
        else:
            retrievability = _finite_float_or_none(row["retrievability"])
        if retrievability is None:
            level = "unknown"
            state = "reviewed_unknown"
        elif retrievability >= 0.9:
            level, state = "strong", "reviewed"
        elif retrievability >= 0.7:
            level, state = "medium", "reviewed"
        elif retrievability >= 0.5:
            level, state = "weak", "reviewed"
        else:
            level, state = "forgotten", "reviewed"
        result[concept_id] = {
            "state": state,
            "review_count": reps,
            "repetitions": reps,
            "retrievability": round(retrievability, 4) if retrievability is not None else None,
            "mastery": level,
            "last_reviewed_at": last,
            "retrievability_source": source,
            "stability": _finite_float_or_none(row["stability"]),
            "updated_at": row["updated_at"],
        }
    return result


def _finite_float_or_none(value: Any) -> float | None:
    import math
    if value is None:
        return None
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    return result if math.isfinite(result) else None


def _parse_review_datetime(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    # Existing FSRS rows use naive local datetime.now().isoformat(). Preserve
    # that contract by letting astimezone interpret the local timezone. Some
    # syntactically valid extreme offsets overflow during timezone conversion;
    # treat them as invalid data so callers use stored/unknown fallback.
    try:
        if parsed.tzinfo is None:
            parsed = parsed.astimezone()
        return parsed.astimezone(timezone.utc)
    except (OverflowError, OSError, ValueError):
        return None


def concept_page_totals(conn: sqlite3.Connection, **filters: Any) -> dict[str, int]:
    total = count_concepts(conn, **filters)
    return {"matching_concepts": total}


def link_filter_sql(
    *, domain_id: str | None, min_confidence: float, include_pending: bool,
) -> tuple[str, list[Any]]:
    clauses = ["(l.relation_id IS NOT NULL OR l.confidence >= ?)", "l.status IS NOT 'rejected'"]
    args: list[Any] = [min_confidence]
    if not include_pending:
        clauses.append("l.status = 'confirmed'")
    if domain_id is not None:
        clauses.append("(a.domain_id = ? OR b.domain_id = ?)")
        args.extend((domain_id, domain_id))
    return " AND ".join(clauses), args


def count_links(conn: sqlite3.Connection, **filters: Any) -> int:
    where, args = link_filter_sql(**filters)
    return int(conn.execute(
        f"""SELECT COUNT(*) FROM galaxy_projected_links l
            JOIN concepts a ON a.id = l.from_concept
            JOIN concepts b ON b.id = l.to_concept
            LEFT JOIN domains da ON da.id = a.domain_id
            LEFT JOIN domains db ON db.id = b.domain_id
            WHERE {where}""", args,
    ).fetchone()[0])


def fetch_links(
    conn: sqlite3.Connection, *, limit: int, last: dict[str, Any] | None, **filters: Any,
) -> list[dict[str, Any]]:
    where, args = link_filter_sql(**filters)
    if last is not None:
        if set(last) != {"id"} or not isinstance(last["id"], str):
            raise SnapshotConflict("link cursor position is invalid")
        where += " AND l.id > ?"
        args.append(last["id"])
    rows = conn.execute(
        f"""SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                   l.evidence, l.source, l.status, l.created_at, l.graph_id, l.directed, l.cluster_weight,
                   a.canonical_label AS from_label, b.canonical_label AS to_label,
                   a.domain_id AS from_domain_id, b.domain_id AS to_domain_id,
                   da.owner_kind AS from_domain_owner_kind, db.owner_kind AS to_domain_owner_kind
            FROM galaxy_projected_links l
            JOIN concepts a ON a.id = l.from_concept
            JOIN concepts b ON b.id = l.to_concept
            LEFT JOIN domains da ON da.id = a.domain_id
            LEFT JOIN domains db ON db.id = b.domain_id
            WHERE {where}
            ORDER BY l.id ASC
            LIMIT ?""",
        [*args, limit],
    ).fetchall()
    return _decorate_link_rows(rows)


def _link_dto(row: sqlite3.Row | dict[str, Any]) -> dict[str, Any]:
    item = dict(row)
    if item["graph_id"] is None:
        # Stored links have no explicit direction. Preserve their legacy DTO.
        del item["graph_id"], item["directed"]
    else:
        item["directed"] = bool(item["directed"])
    return item


def _decorate_link_rows(rows: Any) -> list[dict[str, Any]]:
    items = []
    for row in rows:
        item = _link_dto(row)
        item["explorable"] = item["status"] != "rejected"
        weight = item.pop("cluster_weight")
        item["clustering_eligible"] = (
            weight > 0
            and (item["from_domain_id"] is None or item["from_domain_owner_kind"] == "generated")
            and (item["to_domain_id"] is None or item["to_domain_owner_kind"] == "generated")
        )
        items.append(item)
    return items


def fetch_traversal_links(
    conn: sqlite3.Connection,
    concept_ids: list[str],
    *,
    limit: int,
    min_confidence: float,
    include_pending: bool,
    include_incoming: bool = False,
    exclude_link_ids: set[str] | None = None,
) -> tuple[list[dict[str, Any]], bool]:
    """Fetch deterministic outgoing/symmetric adjacency for a BFS frontier.

    A directed link is traversable from its stored source only. Symmetric types
    can also be traversed from their stored destination. The query reads only
    links whose endpoints both exist and never includes rejected links.
    """
    frontier = list(dict.fromkeys(str(value) for value in concept_ids))
    if not frontier:
        return [], False
    if type(limit) is not int or limit < 1:
        raise ValueError("traversal link limit must be positive")
    if include_incoming:
        adjacency_predicate = (
            "(l.from_concept IN (SELECT id FROM frontier) "
            "OR l.to_concept IN (SELECT id FROM frontier))"
        )
    else:
        adjacency_predicate = (
            "(l.from_concept IN (SELECT id FROM frontier) "
            "OR (l.directed = 0 "
            "AND l.to_concept IN (SELECT id FROM frontier)))"
        )
    excluded_json = json.dumps(sorted(exclude_link_ids), ensure_ascii=False) if exclude_link_ids else None
    exclude_sql = " AND l.id NOT IN (SELECT CAST(value AS TEXT) FROM json_each(?))" if excluded_json else ""
    collected: dict[str, dict[str, Any]] = {}
    more = False
    for offset in range(0, len(frontier), _FRONTIER_SQL_BATCH_SIZE):
        batch = frontier[offset:offset + _FRONTIER_SQL_BATCH_SIZE]
        values_sql = ",".join("(?)" for _ in batch)
        rows = conn.execute(
            f"""WITH frontier(id) AS (VALUES {values_sql})
                SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                       l.evidence, l.source, l.status, l.created_at, l.graph_id, l.directed, l.cluster_weight,
                       a.canonical_label AS from_label, b.canonical_label AS to_label,
                       a.domain_id AS from_domain_id, b.domain_id AS to_domain_id,
                       da.owner_kind AS from_domain_owner_kind,
                       db.owner_kind AS to_domain_owner_kind
                FROM galaxy_projected_links l
                JOIN concepts a ON a.id = l.from_concept
                JOIN concepts b ON b.id = l.to_concept
                LEFT JOIN domains da ON da.id = a.domain_id
                LEFT JOIN domains db ON db.id = b.domain_id
                WHERE (l.relation_id IS NOT NULL OR l.confidence >= ?) AND l.status IS NOT 'rejected'
                  AND (? = 1 OR l.status = 'confirmed')
                  AND {adjacency_predicate}{exclude_sql}
                ORDER BY l.id ASC
                LIMIT ?""",
            [*batch, min_confidence, int(include_pending),
             *([excluded_json] if excluded_json is not None else []), limit + 1],
        ).fetchall()
        if len(rows) > limit:
            more = True
        for row in rows[:limit]:
            item = dict(row)
            collected[str(item["id"])] = item
        # Keeping only the smallest limit+1 identities per batch is sufficient
        # to determine the global prefix after merging, while bounding memory.
        if len(collected) > limit + 1:
            smallest = sorted(collected)[:limit + 1]
            collected = {key: collected[key] for key in smallest}
    ordered = [collected[key] for key in sorted(collected)]
    if len(ordered) > limit:
        more = True
        ordered = ordered[:limit]
    return _decorate_link_rows(ordered), more


def count_incident_links(
    conn: sqlite3.Connection,
    concept_id: str,
    *,
    min_confidence: float,
    include_pending: bool,
) -> int:
    where, args = link_filter_sql(
        domain_id=None, min_confidence=min_confidence, include_pending=include_pending,
    )
    return int(conn.execute(
        f"""SELECT COUNT(*) FROM galaxy_projected_links l
            JOIN concepts a ON a.id = l.from_concept
            JOIN concepts b ON b.id = l.to_concept
            LEFT JOIN domains da ON da.id = a.domain_id
            LEFT JOIN domains db ON db.id = b.domain_id
            WHERE (l.from_concept = ? OR l.to_concept = ?) AND {where}""",
        [concept_id, concept_id, *args],
    ).fetchone()[0])


def fetch_incident_links(
    conn: sqlite3.Connection,
    concept_id: str,
    *,
    limit: int,
    min_confidence: float,
    include_pending: bool,
) -> list[dict[str, Any]]:
    where, args = link_filter_sql(
        domain_id=None, min_confidence=min_confidence, include_pending=include_pending,
    )
    rows = conn.execute(
        f"""SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                   l.evidence, l.source, l.status, l.created_at, l.graph_id, l.directed, l.cluster_weight,
                   a.canonical_label AS from_label, b.canonical_label AS to_label,
                   a.domain_id AS from_domain_id, b.domain_id AS to_domain_id,
                   da.owner_kind AS from_domain_owner_kind, db.owner_kind AS to_domain_owner_kind
            FROM galaxy_projected_links l
            JOIN concepts a ON a.id = l.from_concept
            JOIN concepts b ON b.id = l.to_concept
            LEFT JOIN domains da ON da.id = a.domain_id
            LEFT JOIN domains db ON db.id = b.domain_id
            WHERE (l.from_concept = ? OR l.to_concept = ?) AND {where}
            ORDER BY l.id ASC LIMIT ?""",
        [concept_id, concept_id, *args, limit],
    ).fetchall()
    return _decorate_link_rows(rows)


def fetch_link_by_id(conn: sqlite3.Connection, link_id: str) -> dict[str, Any] | None:
    row = conn.execute(
        """SELECT l.id, l.from_concept, l.to_concept, l.relation_type, l.confidence,
                  l.evidence, l.source, l.status, l.created_at, l.graph_id, l.directed, l.cluster_weight,
                  a.canonical_label AS from_label, b.canonical_label AS to_label,
                  a.domain_id AS from_domain_id, b.domain_id AS to_domain_id,
                  da.owner_kind AS from_domain_owner_kind,
                  db.owner_kind AS to_domain_owner_kind
           FROM galaxy_projected_links l
           LEFT JOIN concepts a ON a.id = l.from_concept
           LEFT JOIN concepts b ON b.id = l.to_concept
           LEFT JOIN domains da ON da.id = a.domain_id
           LEFT JOIN domains db ON db.id = b.domain_id
           WHERE l.id = ?""",
        (link_id,),
    ).fetchone()
    return _decorate_link_rows([row])[0] if row is not None else None

