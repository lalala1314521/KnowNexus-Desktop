"""Reuse successful local observations within one user request, never between requests."""
from __future__ import annotations

from langchain_core.messages import ToolMessage

from app.memory import database


class ReadWindow:
    # Exclude remote searches and retrieval pipelines with non-SQLite state.
    LOCAL = {"read_source", "read_note", "read_board", "find_spaces", "find_notes",
             "find_sources", "source_versions", "list_operations"}

    def __init__(self, library):
        self.task = getattr(library, "task", None)
        self.observer = None
        self.version = None
        self.results = {}

    def close(self):
        if self.observer is not None:
            self.observer.close()
        self.invalidate()

    def invalidate(self):
        self.results.clear()

    def reuse(self, key, exchange, call_id):
        if self.task is None or key[0] not in self.LOCAL:
            return False
        # data_version is comparable only on the same connection. Use a passive
        # observer with no transaction or live cursor across model requests.
        with database.storage_lock:
            self.task.check_storage()
            if self.observer is None:
                self.observer = database.get_connection(load_vector=False)
            version = self.observer.execute("PRAGMA data_version").fetchone()[0]
        if self.version != version:
            self.invalidate()
            self.version = version
        if key not in self.results:
            return False
        previous, index = self.results[key]
        response = previous[index]
        # The oldest exchange can disappear on the next budget check. Keep
        # the complete observation with the *latest* call, including citations.
        previous[index] = ToolMessage(content='{"repeated_later":true}', tool_call_id=response.tool_call_id)
        self.remember(key, exchange)
        exchange.append(ToolMessage(content=response.content, tool_call_id=call_id))
        return True

    def remember(self, key, exchange):
        if self.observer is not None and key[0] in self.LOCAL:
            self.results[key] = exchange, len(exchange)
