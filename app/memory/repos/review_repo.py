"""测验题目、复习进度与会话（纯数据访问，调度逻辑在 service 层）。"""

import json
import hashlib
import uuid
from contextlib import contextmanager
from datetime import datetime

from app.memory.database import get_connection


@contextmanager
def _generated_write(conn=None, *, job: dict | None = None, graph_id: str):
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


class GeneratedQuizConflict(RuntimeError):
    """A generated quiz key was reused with different content."""


def save_review_session(session: dict) -> None:
    """Persist the complete review session so a process restart can resume it."""
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO review_sessions(session_id, mode, payload, created_at, updated_at)
               VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP)
               ON CONFLICT(session_id) DO UPDATE SET
                 mode = excluded.mode,
                 payload = excluded.payload,
                 updated_at = CURRENT_TIMESTAMP""",
            (
                session["id"],
                session.get("mode") or "feynman",
                json.dumps(session, ensure_ascii=False),
                session.get("created_at"),
            ),
        )
        conn.commit()
    finally:
        conn.close()


def get_review_session(session_id: str) -> dict | None:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT payload FROM review_sessions WHERE session_id = ?",
            (session_id,),
        ).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    try:
        payload = json.loads(row["payload"] or "")
    except (TypeError, ValueError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def add_quiz_question(
    graph_id: str,
    node_id: str,
    question: str,
    answer: str,
    question_type: str = "short_answer",
    difficulty: int = 1,
) -> str:
    quiz_id = uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO quiz_questions
               (id, graph_id, node_id, question, answer, question_type, difficulty)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (quiz_id, graph_id, node_id, question, answer, question_type, difficulty),
        )
        conn.commit()
    finally:
        conn.close()
    return quiz_id


def list_quiz(graph_id: str | None = None) -> list[dict]:
    conn = get_connection()
    try:
        if graph_id:
            rows = conn.execute(
                "SELECT * FROM quiz_questions WHERE graph_id = ? ORDER BY created_at DESC",
                (graph_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM quiz_questions ORDER BY created_at DESC"
            ).fetchall()
    finally:
        conn.close()
    return [dict(r) for r in rows]


def _ensure_review_in_transaction(
    conn, graph_id: str, node_id: str, quiz_id: str,
) -> tuple[str, bool]:
    row = conn.execute(
        """SELECT id, cycle_id FROM review_progress
           WHERE graph_id = ? AND node_id = ? AND quiz_id = ?
           ORDER BY id LIMIT 1""",
        (graph_id, node_id, quiz_id),
    ).fetchone()
    if row:
        if not row["cycle_id"]:
            conn.execute(
                "UPDATE review_progress SET cycle_id = ? WHERE id = ?",
                (uuid.uuid4().hex, row["id"]),
            )
        return row["id"], False
    review_id = uuid.uuid4().hex[:12]
    cycle_id = uuid.uuid4().hex
    conn.execute(
        """INSERT INTO review_progress
           (id, graph_id, node_id, quiz_id, cycle_id, status, due_at)
           VALUES (?, ?, ?, ?, ?, 'new', ?)""",
        (review_id, graph_id, node_id, quiz_id, cycle_id, datetime.now().isoformat()),
    )
    return review_id, True


def ensure_review(
    graph_id: str,
    node_id: str,
    quiz_id: str,
    *,
    conn=None,
    job: dict | None = None,
) -> str:
    """Ensure review state under a write lock without resetting prior progress."""
    with _generated_write(conn, job=job, graph_id=graph_id) as tx:
        review_id, _created = _ensure_review_in_transaction(tx, graph_id, node_id, quiz_id)
        return review_id


def ensure_generated_quiz_review(
    graph_id: str,
    node_id: str,
    quiz_spec_version: str,
    question: str,
    answer: str,
    question_type: str = "short_answer",
    difficulty: int = 1,
    *,
    expected_node: dict | None = None,
    job: dict | None = None,
    conn=None,
) -> dict:
    """Atomically ensure one generated question and its review row.

    Any pre-existing question for the graph/node is reused and receives a
    missing review row, matching the long-standing one-question generation
    behavior. A new question ID is deterministic for graph/node/spec version.
    """
    if not quiz_spec_version.strip():
        raise ValueError("quiz_spec_version is required")
    key_payload = {
        "graph_id": graph_id,
        "node_id": node_id,
        "quiz_spec_version": quiz_spec_version,
    }
    key_sha = hashlib.sha256(
        json.dumps(
            key_payload,
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        ).encode("utf-8")
    ).hexdigest()
    generated_quiz_id = f"generated_quiz_{key_sha}"
    with _generated_write(conn, job=job, graph_id=graph_id) as tx:
        if expected_node is not None:
            current_node = tx.execute(
                """SELECT label, note, node_type, related_nodes
                   FROM graph_nodes WHERE id = ? AND graph_id = ?""",
                (node_id, graph_id),
            ).fetchone()
            if current_node is None:
                raise GeneratedQuizConflict("quiz source node was deleted or moved")
            try:
                current_related = json.loads(current_node["related_nodes"] or "[]")
            except (TypeError, ValueError) as exc:
                raise GeneratedQuizConflict(
                    "quiz source node has invalid related-node data"
                ) from exc
            if not isinstance(current_related, list):
                raise GeneratedQuizConflict(
                    "quiz source node has invalid related-node data"
                )
            current_related = [item for item in current_related if item]
            if (
                current_node["label"] != expected_node.get("label")
                or (current_node["note"] or "") != (expected_node.get("note") or "")
                or (current_node["node_type"] or "concept") != (expected_node.get("node_type") or "concept")
                or current_related != [item for item in (expected_node.get("related_nodes") or []) if item]
            ):
                raise GeneratedQuizConflict("quiz source node changed after candidate selection")
        existing = tx.execute(
            """SELECT id, question, answer, question_type, difficulty
               FROM quiz_questions WHERE graph_id = ? AND node_id = ?
               ORDER BY created_at DESC, id DESC LIMIT 1""",
            (graph_id, node_id),
        ).fetchone()
        quiz_created = False
        if existing:
            quiz_id = existing["id"]
            if quiz_id == generated_quiz_id and (
                existing["question"] != question
                or existing["answer"] != answer
                or existing["question_type"] != question_type
                or int(existing["difficulty"] or 1) != int(difficulty)
            ):
                raise GeneratedQuizConflict(
                    "generated quiz key already exists with different content; bump its spec version"
                )
        else:
            collision = tx.execute(
                """SELECT graph_id, node_id, question, answer, question_type, difficulty
                   FROM quiz_questions WHERE id = ?""",
                (generated_quiz_id,),
            ).fetchone()
            if collision:
                if (
                    collision["graph_id"] != graph_id
                    or collision["node_id"] != node_id
                    or collision["question"] != question
                    or collision["answer"] != answer
                    or collision["question_type"] != question_type
                    or int(collision["difficulty"] or 1) != int(difficulty)
                ):
                    raise GeneratedQuizConflict(
                        "generated quiz key already exists with different content; bump its spec version"
                    )
                quiz_id = generated_quiz_id
            else:
                tx.execute(
                    """INSERT INTO quiz_questions
                       (id, graph_id, node_id, question, answer, question_type, difficulty)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (generated_quiz_id, graph_id, node_id, question, answer, question_type, difficulty),
                )
                quiz_id = generated_quiz_id
                quiz_created = True
        review_id, review_created = _ensure_review_in_transaction(
            tx, graph_id, node_id, quiz_id
        )
        return {
            "quiz_id": quiz_id,
            "review_id": review_id,
            "quiz_created": quiz_created,
            "review_created": review_created,
        }


def get_due_review(limit: int = 20) -> list[dict]:
    now = datetime.now().isoformat()
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT rp.*, q.question, q.answer, q.question_type,
                      g.title AS graph_title, n.label AS node_label,
                      n.concept_id
               FROM review_progress rp
               JOIN quiz_questions q ON q.id = rp.quiz_id
               LEFT JOIN knowledge_graphs g ON g.id = rp.graph_id
               LEFT JOIN graph_nodes n ON n.id = rp.node_id
               WHERE rp.due_at IS NULL OR rp.due_at <= ?
               ORDER BY rp.due_at ASC LIMIT ?""",
            (now, limit),
        ).fetchall()
    finally:
        conn.close()
    return [dict(r) for r in rows]


def get_review(review_id: str) -> dict | None:
    """查询复习记录（含关联概念），供 service 层调度使用。"""
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT rp.*, n.concept_id
               FROM review_progress rp
               LEFT JOIN graph_nodes n ON n.id = rp.node_id
               WHERE rp.id = ?""",
            (review_id,),
        ).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def has_review_history(review_id: str) -> bool:
    """兼容查询：检查卡片是否有任意历史；不能用于判断当前复习周期。"""
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT 1 FROM review_history WHERE review_progress_id = ? LIMIT 1",
            (review_id,),
        ).fetchone()
        return row is not None
    finally:
        conn.close()


def has_review_cycle_history(review_id: str, cycle_id: str) -> bool:
    """检查指定卡片周期是否已有评分记录。"""
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT 1 FROM review_history
               WHERE review_progress_id = ? AND cycle_id = ?
               LIMIT 1""",
            (review_id, cycle_id),
        ).fetchone()
        return row is not None
    finally:
        conn.close()


def has_review_history_after(
    review_id: str,
    created_at: str,
    excluding_cycle_id: str | None = None,
) -> bool:
    """Return whether a history row may postdate an old session.

    Compare ISO timestamps in Python rather than SQLite ``julianday``: its
    floating-point conversion can round distinct millisecond values together.
    Equality is treated as stale because a legacy timestamp without fractional
    seconds cannot establish event order within that second.
    """
    def parse_timestamp(value: object) -> tuple[datetime | None, bool]:
        raw = str(value or "")
        try:
            parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except (TypeError, ValueError):
            return None, False
        # SQLite's old CURRENT_TIMESTAMP rows have only second precision.
        has_subsecond_precision = "." in raw
        return parsed, has_subsecond_precision

    session_time, _ = parse_timestamp(created_at)
    if session_time is None:
        # A malformed legacy session timestamp cannot safely be rebound to the
        # active cycle; fail closed instead of risking a second transition.
        return True

    def comparable_pair(left: datetime, right: datetime) -> tuple[datetime, datetime]:
        if left.tzinfo is not None and right.tzinfo is not None:
            return left.astimezone().replace(tzinfo=None), right.astimezone().replace(tzinfo=None)
        # This repository writes local naive ISO timestamps. If an old payload
        # has an offset but the database row does not, compare both as local
        # wall time after dropping that offset to avoid a false ordering claim.
        return left.replace(tzinfo=None), right.replace(tzinfo=None)

    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT reviewed_at, cycle_id FROM review_history
               WHERE review_progress_id = ?""",
            (review_id,),
        ).fetchall()
    finally:
        conn.close()

    for row in rows:
        if excluding_cycle_id is not None and row["cycle_id"] == excluding_cycle_id:
            continue
        history_time, history_has_subseconds = parse_timestamp(row["reviewed_at"])
        if history_time is None:
            return True
        history_cmp, session_cmp = comparable_pair(history_time, session_time)
        if history_cmp >= session_cmp:
            return True
        if not history_has_subseconds and history_cmp.replace(microsecond=0) == session_cmp.replace(microsecond=0):
            return True
    return False


def update_review_state(review_id: str, scheduled: dict) -> None:
    """用 FSRS 调度结果更新复习进度（纯数据更新）。"""
    conn = get_connection()
    try:
        conn.execute(
            """UPDATE review_progress
               SET status = ?, repetitions = ?, interval_days = ?,
                   ease_factor = ?, difficulty = ?, stability = ?,
                   retrievability = ?, due_at = ?, last_reviewed_at = ?,
                   updated_at = ?
               WHERE id = ?""",
            (
                scheduled["status"], scheduled["repetitions"],
                scheduled["interval_days"], scheduled["ease_factor"],
                scheduled["difficulty"], scheduled["stability"],
                scheduled["retrievability"],
                scheduled["due_at"].isoformat(),
                scheduled["last_reviewed_at"].isoformat(),
                datetime.now().isoformat(), review_id,
            ),
        )
        conn.commit()
    finally:
        conn.close()


def add_review_history(
    concept_id: str, review_id: str, rating: int, scheduled: dict
) -> bool:
    """Write one history row and return whether this call inserted it.

    The conditional insert protects against two retrying requests racing
    between the service's read and write operations.
    """
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO review_history
               (id, concept_id, review_progress_id, rating,
                retrievability, stability, difficulty, reviewed_at)
               SELECT ?, ?, ?, ?, ?, ?, ?, ?
               WHERE NOT EXISTS (
                   SELECT 1 FROM review_history WHERE review_progress_id = ?
               )""",
            (
                uuid.uuid4().hex[:12], concept_id, review_id,
                rating, scheduled["retrievability"],
                scheduled["stability"], scheduled["difficulty"],
                datetime.now().isoformat(),
                review_id,
            ),
        )
        inserted = conn.total_changes > 0
        conn.commit()
        return inserted
    finally:
        conn.close()


def apply_review_once(
    review_id: str,
    cycle_id: str,
    next_cycle_id: str,
    concept_id: str | None,
    rating: int,
    scheduled: dict,
) -> tuple[bool, bool]:
    """原子推进一个周期并写历史，返回(持久化成功, 本次新建历史)。

    每个 review_progress 周期使用独立 cycle_id。重试可以回放同周期的成功，
    后续周期使用轮换后的 next_cycle_id，不会被旧历史阻断。
    """
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        existing = conn.execute(
            """SELECT 1 FROM review_history
               WHERE review_progress_id = ? AND cycle_id = ?
               LIMIT 1""",
            (review_id, cycle_id),
        ).fetchone()
        if existing:
            conn.commit()
            return True, False
        current = conn.execute(
            "SELECT cycle_id FROM review_progress WHERE id = ?",
            (review_id,),
        ).fetchone()
        if not current or current["cycle_id"] != cycle_id:
            conn.commit()
            return False, False
        updated = conn.execute(
            """UPDATE review_progress
               SET cycle_id = ?, status = ?, repetitions = ?, interval_days = ?,
                   ease_factor = ?, difficulty = ?, stability = ?,
                   retrievability = ?, due_at = ?, last_reviewed_at = ?,
                   updated_at = ?
               WHERE id = ? AND cycle_id = ?""",
            (
                next_cycle_id,
                scheduled["status"], scheduled["repetitions"],
                scheduled["interval_days"], scheduled["ease_factor"],
                scheduled["difficulty"], scheduled["stability"],
                scheduled["retrievability"], scheduled["due_at"].isoformat(),
                scheduled["last_reviewed_at"].isoformat(),
                datetime.now().isoformat(), review_id, cycle_id,
            ),
        ).rowcount
        if updated != 1:
            conn.rollback()
            return False, False
        conn.execute(
            """INSERT INTO review_history
               (id, concept_id, review_progress_id, cycle_id, rating,
                retrievability, stability, difficulty, reviewed_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                uuid.uuid4().hex[:12], concept_id, review_id, cycle_id, rating,
                scheduled["retrievability"], scheduled["stability"],
                scheduled["difficulty"], datetime.now().isoformat(),
            ),
        )
        conn.commit()
        return True, True
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def list_review_history(concept_id: str, limit: int = 100) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT * FROM review_history
               WHERE concept_id = ?
               ORDER BY reviewed_at ASC LIMIT ?""",
            (concept_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def list_review_activity(days: int = 7) -> list[dict]:
    """Return durable review-history counts grouped by local database date."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT date(reviewed_at) AS day, COUNT(*) AS count
               FROM review_history
               WHERE reviewed_at >= datetime('now', ?)
               GROUP BY date(reviewed_at)
               ORDER BY day ASC""",
            (f"-{days} days",),
        ).fetchall()
        return [{"date": row["day"], "count": int(row["count"])} for row in rows]
    finally:
        conn.close()


def get_review_stats(graph_id: str | None = None) -> dict:
    conn = get_connection()
    try:
        where = "WHERE graph_id = ?" if graph_id else ""
        args = (graph_id,) if graph_id else ()
        rows = conn.execute(
            f"""SELECT status, COUNT(*) AS count FROM review_progress
                {where} GROUP BY status""",
            args,
        ).fetchall()
        stats = {r["status"]: r["count"] for r in rows}
        due = conn.execute(
            f"""SELECT COUNT(*) AS count FROM review_progress
                {where + (' AND' if where else 'WHERE')} (due_at IS NULL OR due_at <= ?)""",
            args + (datetime.now().isoformat(),),
        ).fetchone()
        return {
            "new": stats.get("new", 0),
            "learning": stats.get("learning", 0),
            "review": stats.get("review", 0),
            "mastered": stats.get("mastered", 0),
            "due": due["count"],
            "total": sum(stats.values()),
        }
    finally:
        conn.close()
