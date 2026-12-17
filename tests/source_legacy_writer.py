"""Simulate old clients writing a version in place, bypassing the immutable repository."""

from contextlib import closing

from app.memory.database import get_connection


def overwrite_legacy_version(version_id: str, *, parsed_content=None, parse_status=None, parse_error=None):
    with closing(get_connection()) as conn, conn:
        conn.execute(
            """UPDATE source_versions SET parsed_content = COALESCE(?, parsed_content),
                   parse_status = COALESCE(?, parse_status), parse_error = COALESCE(?, parse_error)
               WHERE id = ?""",
            (parsed_content, parse_status, parse_error, version_id),
        )
