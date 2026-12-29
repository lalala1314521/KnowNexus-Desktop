"""SQLite 数据库连接管理与初始化。"""

import hashlib
import logging
import os
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path

from app.config import config
from app.memory.models import (
    CONCEPT_REVIEW_DECISIONS_DDL,
    DDL_STATEMENTS,
    WORKSPACE_SEARCH_FTS_DDL,
)

logger = logging.getLogger(__name__)

_init_lock = threading.RLock()
storage_lock = threading.RLock()
_storage_epoch = 0


def storage_identity() -> tuple:
    """A directory switch or replacement at the same path fences in-flight tools."""
    with storage_lock:
        _, path = _canonical_db_path(None)
        sig = _db_file_signature(path)
        return path, sig[:2] if sig else None, _storage_epoch
# 缓存已初始化的数据库路径及其文件标识 + schema_version，避免高频 HTTP 请求反复获取 BEGIN IMMEDIATE 写锁。
# key: os.path.normcase(os.path.realpath(db_path))
# value: (st_dev, st_ino, st_ctime_ns, schema_version)
_initialized_paths: dict[str, tuple[int, int, int, int]] = {}


def _canonical_db_path(database_path: str | Path | None = None) -> tuple[str, str]:
    raw = str(database_path or config.DATABASE_PATH)
    if raw == ":memory:" or raw.startswith("file:"):
        return raw, raw
    return raw, os.path.normcase(os.path.realpath(raw))


def _db_file_signature(path: str) -> tuple[int, int, int] | None:
    try:
        st = os.stat(path)
    except OSError:
        return None
    return (int(st.st_dev), int(st.st_ino), int(st.st_ctime_ns))


def _read_schema_version(path: str) -> int | None:
    """以纯只读方式读取 SQLite header 中的 schema_version（WAL 下不阻塞写事务）。"""
    try:
        probe = sqlite3.connect(path, timeout=15.0, check_same_thread=False)
        try:
            probe.execute("PRAGMA busy_timeout=15000")
            row = probe.execute("PRAGMA schema_version").fetchone()
            return int(row[0]) if row is not None else None
        finally:
            probe.close()
    except sqlite3.Error:
        return None


def reset_init_cache(database_path: str | Path | None = None) -> None:
    """重置 init_db() 初始化缓存；在切换数据目录、恢复备份或重建数据库后调用。"""
    global _storage_epoch
    with storage_lock, _init_lock:
        _storage_epoch += 1
        if database_path is None:
            _initialized_paths.clear()
        else:
            _, canonical = _canonical_db_path(database_path)
            _initialized_paths.pop(canonical, None)


def _is_path_initialized(raw_path: str, canonical: str) -> bool:
    if raw_path == ":memory:" or raw_path.startswith("file:"):
        return False
    with _init_lock:
        cached = _initialized_paths.get(canonical)
    if cached is None:
        return False
    sig = _db_file_signature(raw_path)
    if sig is None or sig != cached[:3]:
        return False
    schema_version = _read_schema_version(raw_path)
    if schema_version is None or schema_version != cached[3]:
        return False
    return True


def _load_vector_extension(conn: sqlite3.Connection) -> bool:
    """Load sqlite-vec when available; returns whether it was enabled."""
    try:
        import sqlite_vec
    except ImportError:
        return False
    try:
        conn.enable_load_extension(True)
        sqlite_vec.load(conn)
        return True
    except Exception:
        return False


def get_connection(database_path: str | Path | None = None, *, load_vector: bool = True) -> sqlite3.Connection:
    """Open the configured SQLite DB, or an explicit isolated DB path.

    The optional path lets persistent job workers stay bound to the database
    captured when they were submitted, even if tests or a local runtime switch
    ``DATABASE_PATH`` while that work is still queued.
    """
    target_path = str(database_path or config.DATABASE_PATH)
    if target_path != ":memory:" and not target_path.startswith("file:"):
        Path(target_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target_path, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    # sqlite3.connect(timeout=15.0) already sets busy_timeout to 15000 ms.
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA synchronous=NORMAL")
    if load_vector:
        _load_vector_extension(conn)
    return conn


@contextmanager
def write_transaction(connection: sqlite3.Connection | None = None):
    """事务只由最外层持有者提交。内层仓储不得提交或关闭借入的连接。"""
    if connection is not None:
        if not connection.in_transaction:
            raise RuntimeError("借用的写连接未开启事务")
        yield connection
        return
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        yield conn
        conn.commit()
    except BaseException:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()


def init_db(database_path: str | Path | None = None) -> None:
    raw_path, canonical = _canonical_db_path(database_path)
    if _is_path_initialized(raw_path, canonical):
        return

    with _init_lock:
        if _is_path_initialized(raw_path, canonical):
            return
        conn = get_connection(raw_path)
        try:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("BEGIN IMMEDIATE")
            for stmt in DDL_STATEMENTS:
                conn.execute(stmt)
            _ensure_concept_identity_schema(conn)
            _ensure_concept_review_decisions_schema(conn)
            _ensure_source_index_fts(conn)
            _ensure_model_profiles_schema(conn)
            _ensure_column(conn, "graph_nodes", "node_type", "TEXT DEFAULT 'concept'")
            _ensure_column(conn, "graph_nodes", "concept_id", "TEXT")
            _ensure_column(conn, "graph_nodes", "relation_type", "TEXT DEFAULT 'related'")
            _ensure_column(conn, "graph_nodes", "relation_status", "TEXT DEFAULT 'pending'")
            _ensure_column(conn, "graph_nodes", "evidence", "TEXT")
            _ensure_column(conn, "concepts", "embedding_space", "TEXT")
            _ensure_column(conn, "concepts", "embedding_text_sha256", "TEXT")
            _ensure_column(conn, "knowledge_graphs", "parent_graph_id", "TEXT")
            _ensure_column(conn, "knowledge_graphs", "source_id", "TEXT")
            _ensure_column(conn, "knowledge_graphs", "source_version_id", "TEXT")
            _ensure_column(conn, "knowledge_graphs", "archived_at", "TIMESTAMP")
            # Historical archives have no deletion intent and must never acquire an expiry.
            _ensure_column(conn, "knowledge_graphs", "deleted_at", "TIMESTAMP")
            _ensure_column(conn, "knowledge_graphs", "source_detached_at", "TIMESTAMP")
            _ensure_column(conn, "generation_jobs", "metrics_json", "TEXT NOT NULL DEFAULT '{}'")
            _ensure_column(conn, "source_documents", "archived_at", "TIMESTAMP")
            # Never infer deletion from a legacy archive timestamp.
            _ensure_column(conn, "source_documents", "deleted_at", "TIMESTAMP")
            _ensure_source_revisions(conn)
            _ensure_column(conn, "standalone_notes", "deleted_at", "TIMESTAMP")
            _ensure_column(conn, "agent_runs", "checkpoint_json", "TEXT")
            _ensure_column(conn, "source_annotations", "deleted_at", "TIMESTAMP")
            _ensure_column(conn, "source_annotations", "page", "INTEGER")
            _ensure_column(conn, "source_annotations", "rects_json", "TEXT")
            conn.execute(
                """CREATE VIEW IF NOT EXISTS workspace_hidden_items(kind, id) AS
                   SELECT 'note', id FROM standalone_notes WHERE deleted_at IS NOT NULL
                   UNION ALL SELECT 'graph', id FROM knowledge_graphs WHERE deleted_at IS NOT NULL
                   UNION ALL SELECT 'source', id FROM source_documents WHERE deleted_at IS NOT NULL
                   UNION ALL SELECT 'annotation', a.id FROM source_annotations a
                     JOIN source_documents d ON d.id = a.source_id
                     WHERE a.deleted_at IS NOT NULL OR d.deleted_at IS NOT NULL"""
            )
            _ensure_column(conn, "spaces", "deleted_at", "TIMESTAMP")
            conn.execute(
                """CREATE INDEX IF NOT EXISTS idx_standalone_notes_active
                   ON standalone_notes(pinned DESC, updated_at DESC)
                   WHERE deleted_at IS NULL"""
            )
            conn.execute(
                """CREATE INDEX IF NOT EXISTS idx_source_annotations_active
                   ON source_annotations(source_id, source_version_id, created_at DESC)
                   WHERE deleted_at IS NULL"""
            )
            conn.execute(
                """CREATE INDEX IF NOT EXISTS idx_spaces_active
                   ON spaces(sort_order, created_at)
                   WHERE deleted_at IS NULL"""
            )
            _ensure_column(conn, "quiz_questions", "concept_id", "TEXT")
            _ensure_column(conn, "review_progress", "cycle_id", "TEXT")
            _ensure_column(conn, "review_history", "cycle_id", "TEXT")
            _ensure_column(conn, "review_progress", "difficulty", "REAL DEFAULT 5.0")
            _ensure_column(conn, "review_progress", "stability", "REAL DEFAULT 1.0")
            _ensure_column(conn, "review_progress", "retrievability", "REAL DEFAULT 1.0")
            _ensure_column(conn, "knowledge_graphs", "structure_version", "TEXT DEFAULT 'knowledge-structure/v1'")
            _ensure_column(conn, "concept_merges", "state", "TEXT NOT NULL DEFAULT 'legacy'")
            _ensure_column(conn, "concept_merges", "preview_sha256", "TEXT")
            _ensure_column(conn, "concept_merges", "before_snapshot_json", "TEXT")
            _ensure_column(conn, "concept_merges", "after_sha256", "TEXT")
            _ensure_column(conn, "concept_merges", "undone_at", "TIMESTAMP")
            conn.execute(
                """UPDATE review_progress
                   SET cycle_id = lower(hex(randomblob(16)))
                   WHERE cycle_id IS NULL OR cycle_id = ''"""
            )
            conn.execute(
                """CREATE UNIQUE INDEX IF NOT EXISTS idx_review_history_cycle
                   ON review_history(review_progress_id, cycle_id)
                   WHERE cycle_id IS NOT NULL"""
            )
            from app.memory.repos.galaxy_snapshot_repo import ensure_schema as _ensure_galaxy_snapshot_schema

            _ensure_galaxy_snapshot_schema(conn)
            _ensure_workspace_search_fts(conn)
            conn.commit()
            sv_row = conn.execute("PRAGMA schema_version").fetchone()
            schema_version = int(sv_row[0]) if sv_row is not None else None
        except BaseException:
            if conn.in_transaction:
                conn.rollback()
            _initialized_paths.pop(canonical, None)
            raise
        finally:
            conn.close()

        if raw_path != ":memory:" and not raw_path.startswith("file:") and schema_version is not None:
            sig = _db_file_signature(raw_path)
            if sig is not None:
                _initialized_paths[canonical] = (*sig, schema_version)


def _ensure_concept_identity_schema(conn: sqlite3.Connection) -> None:
    """Replace name uniqueness inside the caller's schema transaction.

    IDs remain the identity. Existing labels, aliases, bindings and references
    are never rewritten to manufacture uniqueness or a code-only downgrade.
    """
    if not conn.in_transaction:
        raise ValueError("concept identity migration requires an active transaction")
    legacy = conn.execute(
        "SELECT tbl_name FROM sqlite_master WHERE type = 'index' AND name = ?",
        ("idx_concepts_canonical",),
    ).fetchone()
    if legacy is not None:
        columns = [row["name"] for row in conn.execute("PRAGMA index_info(idx_concepts_canonical)")]
        if legacy["tbl_name"] != "concepts" or columns != ["canonical_label"]:
            raise RuntimeError("unexpected legacy concept-name index; migration refused")
        conn.execute("DROP INDEX idx_concepts_canonical")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_concepts_canonical_lookup "
        "ON concepts(canonical_label COLLATE NOCASE, id)"
    )
    lookup = next((
        row for row in conn.execute("PRAGMA index_list(concepts)")
        if row["name"] == "idx_concepts_canonical_lookup"
    ), None)
    keys = [
        (row["name"], row["coll"])
        for row in conn.execute("PRAGMA index_xinfo(idx_concepts_canonical_lookup)")
        if row["key"]
    ]
    if (
        lookup is None or lookup["unique"] or lookup["partial"]
        or keys != [("canonical_label", "NOCASE"), ("id", "BINARY")]
    ):
        raise RuntimeError("unexpected concept-name lookup index; migration refused")


def _ensure_concept_review_decisions_schema(conn: sqlite3.Connection) -> None:
    """Upgrade only the known decision layout, preserving the original audit."""
    if not conn.in_transaction:
        raise ValueError("concept review migration requires an active transaction")
    table = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?",
        ("concept_alignment_review_decisions",),
    ).fetchone()
    if table is None:
        raise RuntimeError("concept review decision table is missing")

    def body(sql: str) -> str:
        compact = "".join(sql.lower().split()).rstrip(";")
        return compact[compact.index("("):]

    if body(table["sql"]) == body(CONCEPT_REVIEW_DECISIONS_DDL):
        return
    legacy_body = """(
        review_id TEXT PRIMARY KEY REFERENCES concept_alignment_reviews(id) ON DELETE CASCADE,
        decision_action TEXT NOT NULL CHECK(decision_action IN ('confirm', 'reject')),
        candidate_concept_id TEXT,
        preview_token TEXT NOT NULL CHECK(length(preview_token) = 64 AND preview_token NOT GLOB '*[^0-9a-f]*'),
        decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CHECK (
            (decision_action = 'confirm' AND candidate_concept_id IS NOT NULL)
            OR (decision_action = 'reject' AND candidate_concept_id IS NULL)
        )
    )"""
    if body(table["sql"]) != body(legacy_body):
        raise RuntimeError("unknown concept review decision layout; migration refused")
    custom_objects = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE tbl_name = ? "
        "AND type IN ('index', 'trigger') AND sql IS NOT NULL LIMIT 1",
        ("concept_alignment_review_decisions",),
    ).fetchone()
    if custom_objects is not None:
        raise RuntimeError("custom concept review objects require an explicit migration")
    for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall():
        quoted_name = row["name"].replace('"', '""')
        if any(
            str(foreign_key["table"]).lower() == "concept_alignment_review_decisions"
            for foreign_key in conn.execute(f'PRAGMA foreign_key_list("{quoted_name}")')
        ):
            raise RuntimeError("dependent concept review tables require an explicit migration")
    replacement = "concept_alignment_review_decisions_v2"
    if conn.execute("SELECT 1 FROM sqlite_master WHERE name = ?", (replacement,)).fetchone():
        raise RuntimeError("concept review migration target already exists")
    conn.execute(CONCEPT_REVIEW_DECISIONS_DDL.replace(
        "concept_alignment_review_decisions (", f"{replacement} (", 1,
    ))
    columns = "review_id, decision_action, candidate_concept_id, preview_token, decided_at"
    conn.execute(f"INSERT INTO {replacement} ({columns}) SELECT {columns} FROM concept_alignment_review_decisions")
    conn.execute("DROP TABLE concept_alignment_review_decisions")
    conn.execute(f"ALTER TABLE {replacement} RENAME TO concept_alignment_review_decisions")


def _ensure_source_revisions(conn: sqlite3.Connection) -> None:
    """Migrate in place, keeping legacy version IDs, source objects and citation offsets."""
    _ensure_column(conn, "source_documents", "current_version_id", "TEXT")
    _ensure_column(conn, "source_documents", "revision", "INTEGER NOT NULL DEFAULT 0")
    _ensure_column(conn, "source_versions", "parent_version_id", "TEXT")
    _ensure_column(conn, "source_versions", "original_version_id", "TEXT")
    _ensure_column(conn, "source_versions", "version_kind", "TEXT NOT NULL DEFAULT 'original'")
    _ensure_column(conn, "source_versions", "body_sha256", "TEXT")
    _ensure_column(conn, "source_index_generations", "chunk_count", "INTEGER")
    conn.execute(
        """UPDATE source_documents AS d
           SET current_version_id = (SELECT v.id FROM source_versions v
                                     WHERE v.source_id = d.id ORDER BY version_number DESC LIMIT 1),
               revision = MAX(1, (SELECT MAX(version_number) FROM source_versions v WHERE v.source_id = d.id))
           WHERE current_version_id IS NULL AND EXISTS
                 (SELECT 1 FROM source_versions v WHERE v.source_id = d.id)"""
    )
    # Hash the observed legacy snapshot only. Its original upload hash may describe a binary file.
    for row in conn.execute("SELECT id, parsed_content FROM source_versions WHERE body_sha256 IS NULL"):
        digest = hashlib.sha256((row["parsed_content"] or "").encode("utf-8")).hexdigest()
        conn.execute("UPDATE source_versions SET body_sha256 = ? WHERE id = ?", (digest, row["id"]))
        conn.execute(
            """INSERT INTO source_index_states(source_version_id, current_content_sha256, status)
               VALUES (?, ?, 'pending')
               ON CONFLICT(source_version_id) DO UPDATE SET current_content_sha256 = excluded.current_content_sha256,
                   status = 'needs_rebuild', building_generation_id = NULL
               WHERE current_content_sha256 IS NOT excluded.current_content_sha256""",
            (row["id"], digest),
        )
    # Cover the importer and the legacy graph migrator, including direct inserts by older clients.
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS source_version_insert AFTER INSERT ON source_versions
           BEGIN
             UPDATE source_documents SET current_version_id = NEW.id, revision = revision + 1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = NEW.source_id AND (current_version_id IS NULL OR NEW.version_number >
                 (SELECT version_number FROM source_versions WHERE id = current_version_id));
             INSERT INTO source_index_states(source_version_id, current_content_sha256, status)
             VALUES(NEW.id, NEW.body_sha256, 'pending');
           END"""
    )
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS source_version_removed AFTER DELETE ON source_versions
           BEGIN
             UPDATE source_documents SET current_version_id =
                 (SELECT id FROM source_versions WHERE source_id = OLD.source_id ORDER BY version_number DESC LIMIT 1),
                 revision = revision + 1, updated_at = CURRENT_TIMESTAMP
             WHERE id = OLD.source_id AND current_version_id = OLD.id;
           END"""
    )
    # A legacy writer may bypass the repository. Never serve its previous chunks as current.
    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS source_body_changed AFTER UPDATE OF parsed_content, parse_status
           ON source_versions WHEN OLD.parsed_content IS NOT NEW.parsed_content OR OLD.parse_status IS NOT NEW.parse_status
           BEGIN
             UPDATE source_versions SET body_sha256 = NULL WHERE id = NEW.id;
             UPDATE source_index_generations SET status = 'failed', completed_at = CURRENT_TIMESTAMP,
                    error = 'source changed during indexing'
             WHERE source_version_id = NEW.id AND status = 'building';
             UPDATE source_index_states SET current_content_sha256 = NULL, building_generation_id = NULL,
                    status = CASE WHEN NEW.parse_status = 'ready' THEN 'needs_rebuild' ELSE 'pending' END
             WHERE source_version_id = NEW.id;
           END"""
    )
    for event in ("UPDATE", "DELETE"):
        conn.execute(
            f"""CREATE TRIGGER IF NOT EXISTS source_chunk_{event.lower()} AFTER {event} ON source_index_chunks
                BEGIN
                  UPDATE source_index_states SET active_generation_id = NULL, status = 'needs_rebuild'
                  WHERE source_version_id = OLD.source_version_id AND active_generation_id = OLD.generation_id;
                END"""
        )

    conn.execute(
        """CREATE TRIGGER IF NOT EXISTS source_vector_removed AFTER DELETE ON source_index_vectors
           BEGIN
             UPDATE source_index_vector_generations SET state = 'failed', error = 'incomplete vectors'
             WHERE id = OLD.vector_generation_id AND state = 'ready';
             UPDATE source_index_vector_states SET active_generation_id = NULL,
                    semantic_status = 'failed', semantic_error = 'incomplete vectors'
             WHERE source_version_id = (SELECT source_version_id FROM source_index_vector_generations
                                        WHERE id = OLD.vector_generation_id)
               AND active_generation_id = OLD.vector_generation_id;
           END"""
    )


def _ensure_source_index_fts(conn: sqlite3.Connection) -> bool:
    """Create the optional lexical accelerator; callers retain a full-scan fallback."""
    try:
        conn.execute(
            """CREATE VIRTUAL TABLE IF NOT EXISTS source_index_fts USING fts5(
                   chunk_id UNINDEXED,
                   source_version_id UNINDEXED,
                   generation_id UNINDEXED,
                   terms,
                   tokenize='unicode61'
               )"""
        )
        return True
    except sqlite3.OperationalError as exc:
        if "no such module: fts5" not in str(exc).lower():
            raise
        logger.warning(
            "SQLite FTS5 is unavailable; source-index search will scan all active lexical candidates"
        )
        return False


def workspace_fts_available(conn: sqlite3.Connection) -> bool:
    """Return whether the workspace_search_fts virtual table is present."""
    return (
        conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'workspace_search_fts'"
        ).fetchone()
        is not None
    )


def _workspace_fts_tokens(text: str | None) -> str:
    if not text:
        return ""
    from app.services.source_index import _lexical_tokens

    return " ".join(_lexical_tokens(str(text)))


def delete_workspace_fts(
    conn: sqlite3.Connection,
    entity_type: str,
    entity_id: str,
) -> None:
    """Delete an entity's FTS5 row inside the caller's active transaction."""
    if not entity_type or not entity_id or not workspace_fts_available(conn):
        return
    conn.execute(
        "DELETE FROM workspace_search_fts WHERE entity_type = ? AND entity_id = ?",
        (entity_type, entity_id),
    )


def upsert_workspace_fts(
    conn: sqlite3.Connection,
    entity_type: str,
    entity_id: str,
    title: str | None,
    body: str | None = "",
) -> None:
    """Upsert tokenized title/body into workspace_search_fts inside the caller's transaction."""
    if not entity_type or not entity_id or not workspace_fts_available(conn):
        return
    title_tokens = _workspace_fts_tokens(title)
    body_tokens = _workspace_fts_tokens(body)
    conn.execute(
        "DELETE FROM workspace_search_fts WHERE entity_type = ? AND entity_id = ?",
        (entity_type, entity_id),
    )
    conn.execute(
        """INSERT INTO workspace_search_fts
               (entity_type, entity_id, title_tokens, body_tokens)
           VALUES (?, ?, ?, ?)""",
        (entity_type, entity_id, title_tokens, body_tokens),
    )


def backfill_workspace_fts(conn: sqlite3.Connection, *, force: bool = False) -> int:
    """Idempotently populate workspace_search_fts with all active workspace entities."""
    if not workspace_fts_available(conn):
        return 0
    if not force:
        has_rows = conn.execute("SELECT 1 FROM workspace_search_fts LIMIT 1").fetchone()
        if has_rows is not None:
            return 0
    else:
        conn.execute("DELETE FROM workspace_search_fts")

    rows_to_insert: list[tuple[str, str, str, str]] = []

    for row in conn.execute(
        "SELECT id, title, content FROM standalone_notes WHERE deleted_at IS NULL"
    ).fetchall():
        rows_to_insert.append(
            (
                "note",
                str(row["id"]),
                _workspace_fts_tokens(row["title"]),
                _workspace_fts_tokens(row["content"]),
            )
        )

    for row in conn.execute(
        """SELECT a.id, a.quote, a.note FROM source_annotations a JOIN source_documents d ON d.id = a.source_id
           WHERE a.deleted_at IS NULL AND d.deleted_at IS NULL"""
    ).fetchall():
        rows_to_insert.append(
            (
                "annotation",
                str(row["id"]),
                _workspace_fts_tokens(row["quote"]),
                _workspace_fts_tokens(row["note"]),
            )
        )

    for row in conn.execute(
        "SELECT id, title FROM knowledge_graphs WHERE archived_at IS NULL AND deleted_at IS NULL"
    ).fetchall():
        rows_to_insert.append(
            (
                "graph",
                str(row["id"]),
                _workspace_fts_tokens(row["title"]),
                "",
            )
        )

    for row in conn.execute(
        "SELECT id, name FROM spaces WHERE deleted_at IS NULL"
    ).fetchall():
        rows_to_insert.append(
            (
                "space",
                str(row["id"]),
                _workspace_fts_tokens(row["name"]),
                "",
            )
        )

    if rows_to_insert:
        conn.executemany(
            """INSERT INTO workspace_search_fts
                   (entity_type, entity_id, title_tokens, body_tokens)
               VALUES (?, ?, ?, ?)""",
            rows_to_insert,
        )
    return len(rows_to_insert)


def _ensure_workspace_search_fts(conn: sqlite3.Connection) -> bool:
    """Create and idempotently backfill the unified workspace FTS5 virtual table."""
    try:
        conn.execute(WORKSPACE_SEARCH_FTS_DDL)
    except sqlite3.OperationalError as exc:
        if "no such module: fts5" not in str(exc).lower():
            raise
        logger.warning(
            "SQLite FTS5 is unavailable; workspace object search will fall back to LIKE scan"
        )
        return False
    backfill_workspace_fts(conn)
    return True


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, ddl: str) -> None:
    columns = [row["name"] for row in conn.execute(f"PRAGMA table_info({table})")]
    if column not in columns:
        try:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}")
        except sqlite3.OperationalError as exc:
            # 多个首屏 API 可能并发触发初始化；另一个请求已完成迁移时，
            # 这里的重复列错误表示目标状态已经达成，应保持幂等而不是让请求失败。
            if "duplicate column name" not in str(exc).lower():
                raise


def _ensure_model_profiles_schema(conn: sqlite3.Connection) -> None:
    """Allow user-defined OpenAI-compatible endpoints without touching learning data."""
    table = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'model_profiles'"
    ).fetchone()
    if not table:
        return
    sql = (table["sql"] or "").lower()
    if "check(provider in ('moonshot', 'deepseek'))" in sql:
        conn.execute("ALTER TABLE model_profiles RENAME TO model_profiles_legacy")
        conn.execute(
            "CREATE TABLE model_profiles ("
            "id TEXT PRIMARY KEY, label TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, "
            "endpoint_url TEXT, encrypted_key TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
        )
        conn.execute(
            "INSERT INTO model_profiles (id, label, provider, model, encrypted_key, created_at) "
            "SELECT id, label, provider, model, encrypted_key, created_at FROM model_profiles_legacy"
        )
        conn.execute("DROP TABLE model_profiles_legacy")
    else:
        _ensure_column(conn, "model_profiles", "endpoint_url", "TEXT")


def get_checkpointer():
    from langgraph.checkpoint.sqlite import SqliteSaver
    return SqliteSaver(get_connection())
