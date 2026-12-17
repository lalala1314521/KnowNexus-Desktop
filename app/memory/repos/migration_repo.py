"""历史资料迁移审计记录。"""

from app.memory.database import get_connection
from app.memory.repos.chunk_repo import snapshot_chunks
import hashlib
import uuid


def list_migration_graphs(limit: int, after_id: str = "") -> tuple[list[dict], str | None]:
    """按不可变 ID 翻页，迁移写入和编辑时间变化不影响游标。"""
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT id FROM knowledge_graphs WHERE id > ? ORDER BY id LIMIT ?",
            (after_id, limit + 1),
        ).fetchall()
        page = [dict(row) for row in rows[:limit]]
        return page, page[-1]["id"] if len(rows) > limit else None
    finally:
        conn.close()


def migrate_graph_source(graph_id: str, note: str, expected_hash: str | None = None) -> dict:
    """在同一事务内登记版本、回链和审计；保留原正文及编辑时间。"""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        graph = conn.execute("SELECT * FROM knowledge_graphs WHERE id = ?", (graph_id,)).fetchone()
        if not graph:
            raise ValueError("旧图谱不存在")
        if graph["source_id"] or graph["source_version_id"]:
            audit = conn.execute("SELECT * FROM legacy_source_migrations WHERE graph_id = ? AND status = 'migrated'", (graph_id,)).fetchone()
            version = conn.execute("SELECT * FROM source_versions WHERE id = ?", (graph["source_version_id"],)).fetchone()
            if (audit and version and audit["source_version_id"] == version["id"]
                    and version["source_id"] == graph["source_id"]
                    and version["parsed_content"] == graph["raw_content"]):
                snapshot_chunks(conn, graph_id, version["id"], version["parsed_content"])
                conn.commit()
                return {"status": "already_linked"}
            conn.rollback()
            return {"status": "already_linked"}
        content = graph["raw_content"] or ""
        if not content.strip():
            conn.rollback()
            return {"status": "missing_content"}
        digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
        if expected_hash is not None and digest != expected_hash:
            raise ValueError("正文已变化，请重新预览后迁移")
        key = f"legacy_extracted:legacy:graph:{graph_id}"
        source = conn.execute("SELECT id FROM source_documents WHERE canonical_key = ?", (key,)).fetchone()
        source_id = source["id"] if source else uuid.uuid4().hex[:16]
        if not source:
            conn.execute(
                "INSERT INTO source_documents (id, canonical_key, title, source_type, source_name, tags) VALUES (?, ?, ?, 'LEGACY_EXTRACTED', ?, '[]')",
                (source_id, key, graph["title"], f"legacy:graph:{graph_id}"),
            )
        version = conn.execute("SELECT id FROM source_versions WHERE source_id = ? AND content_hash = ? AND version_kind = 'original'", (source_id, digest)).fetchone()
        version_id = version["id"] if version else uuid.uuid4().hex[:16]
        if not version:
            number = conn.execute("SELECT COALESCE(MAX(version_number), 0) + 1 FROM source_versions WHERE source_id = ?", (source_id,)).fetchone()[0]
            conn.execute(
                "INSERT INTO source_versions (id, source_id, version_number, content_hash, parsed_content, object_key, parse_status, parse_error, body_sha256) VALUES (?, ?, ?, ?, ?, '', 'legacy_extracted_only', ?, ?)",
                (version_id, source_id, number, digest, content, note, digest),
            )
        conn.execute("UPDATE knowledge_graphs SET source_id = ?, source_version_id = ? WHERE id = ?", (source_id, version_id, graph_id))
        snapshot_chunks(conn, graph_id, version_id, content)
        conn.execute(
            """INSERT INTO legacy_source_migrations (graph_id, source_id, source_version_id, content_hash, status, note)
               VALUES (?, ?, ?, ?, 'migrated', ?)
               ON CONFLICT(graph_id) DO UPDATE SET source_id=excluded.source_id,
                 source_version_id=excluded.source_version_id, content_hash=excluded.content_hash,
                 status=excluded.status, note=excluded.note, migrated_at=CURRENT_TIMESTAMP""",
            (graph_id, source_id, version_id, digest, note),
        )
        conn.commit()
        return {"status": "migrated", "source_id": source_id, "source_version_id": version_id}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_legacy_source_migration(graph_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT * FROM legacy_source_migrations WHERE graph_id = ?",
            (graph_id,),
        ).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def record_legacy_source_migration(
    *, graph_id: str, source_id: str | None, source_version_id: str | None,
    content_hash: str | None, status: str, note: str = "",
) -> dict:
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO legacy_source_migrations
               (graph_id, source_id, source_version_id, content_hash, status, note)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(graph_id) DO UPDATE SET
                 source_id = excluded.source_id,
                 source_version_id = excluded.source_version_id,
                 content_hash = excluded.content_hash,
                 status = excluded.status,
                 note = excluded.note,
                 migrated_at = CURRENT_TIMESTAMP""",
            (graph_id, source_id, source_version_id, content_hash, status, note),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM legacy_source_migrations WHERE graph_id = ?",
            (graph_id,),
        ).fetchone()
        return dict(row)
    finally:
        conn.close()
