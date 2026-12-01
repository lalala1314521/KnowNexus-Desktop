"""Durable learning-time activity records."""

import uuid
from datetime import datetime, timedelta

from app.memory.database import get_connection


def record_learning_time(duration_seconds: int, route: str = "") -> dict:
    """Persist one foreground learning interval and return its identity."""
    seconds = max(1, min(int(duration_seconds), 86400))
    now = datetime.now().isoformat()
    event = {
        "id": uuid.uuid4().hex[:12],
        "route": (route or "")[:120],
        "duration_seconds": seconds,
        "started_at": now,
        "ended_at": now,
    }
    conn = get_connection()
    try:
        conn.execute(
            """INSERT INTO learning_time_activity
               (id, route, duration_seconds, started_at, ended_at)
               VALUES (?, ?, ?, ?, ?)""",
            (event["id"], event["route"], seconds, now, now),
        )
        conn.commit()
        return event
    finally:
        conn.close()


def list_learning_time_activity(days: int = 7) -> list[dict]:
    """Return foreground learning seconds grouped by local date."""
    since = (datetime.now() - timedelta(days=max(1, days))).isoformat()
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT date(started_at) AS day, SUM(duration_seconds) AS seconds
               FROM learning_time_activity
               WHERE started_at >= ?
               GROUP BY date(started_at)
               ORDER BY day ASC""",
            (since,),
        ).fetchall()
        return [{"date": row["day"], "seconds": int(row["seconds"] or 0)} for row in rows]
    finally:
        conn.close()
