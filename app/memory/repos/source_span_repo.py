"""章节图谱到不可变资料版本的可验证范围。"""

from app.memory.database import get_connection


def bind_chapter_source(graph_id: str, start: int | None, end: int | None) -> bool:
    if type(start) is not int or type(end) is not int:
        return False
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        from app.memory.repos.generation_write_guard import assert_generation_core_write

        assert_generation_core_write(conn, graph_id=graph_id)
        row = conn.execute(
            """SELECT g.raw_content, p.raw_content AS parent_content,
                      v.id, v.source_id, v.parsed_content
               FROM knowledge_graphs g
               JOIN knowledge_graphs p ON p.id = g.parent_graph_id
               JOIN source_versions v ON v.id = p.source_version_id AND v.source_id = p.source_id
               WHERE g.id = ?""", (graph_id,),
        ).fetchone()
        if (not row or row["parent_content"] != row["parsed_content"]
                or not 0 <= start < end <= len(row["parsed_content"])
                or row["parsed_content"][start:end] != row["raw_content"]):
            conn.rollback()
            return False
        conn.execute("UPDATE knowledge_graphs SET source_id = ?, source_version_id = ? WHERE id = ?",
                     (row["source_id"], row["id"], graph_id))
        conn.execute(
            "INSERT OR REPLACE INTO graph_source_spans (graph_id, source_version_id, char_start, char_end) VALUES (?, ?, ?, ?)",
            (graph_id, row["id"], start, end),
        )
        conn.commit()
        return True
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
