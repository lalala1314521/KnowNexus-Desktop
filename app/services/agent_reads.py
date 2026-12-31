"""Reuse successful local observations within one user request, never between requests."""
from __future__ import annotations

import json

from langchain_core.messages import ToolMessage

from app.memory import database


class ReadWindow:
    # Exclude remote searches and retrieval pipelines with non-SQLite state.
    LOCAL = {"read_source", "read_note", "read_board", "find_spaces", "find_notes",
             "find_sources", "source_versions", "list_operations", "inspect_concept", "read_annotations"}

    def __init__(self, library):
        self.library = library
        self.task = getattr(library, "task", None)
        self.observer = None
        self.version = None
        self.results = {}
        self.inline_notes = {}

    def close(self):
        if self.observer is not None:
            self.observer.close()
        self.invalidate()

    def invalidate(self):
        self.results.clear()
        self.inline_notes.clear()

    def persist(self, progress):
        if self.observer is None:
            with database.storage_lock:
                self.task.check_storage()
                self.observer = database.get_connection(load_vector=False)
        self.task.save_progress(progress.steps, progress.version, self.library.scope_id, self.observer)

    def _aliases(self, key, result):
        yield key
        name, raw = key
        args = json.loads(raw)
        if name in ("find_notes", "find_sources") and args.get("space_name"):
            sid = result.get("filters", {}).get("space_id")
            if sid:
                # A next-page cursor is bound to the original name AND id.
                if result.get("exhausted"):
                    yield self.library.read_key(name, dict(args, space_name="", space_id=sid))
                yield self.library.read_key(name, dict(args, space_id=""))
                yield self.library.read_key(name, dict(args, space_id=sid))
        elif name == "read_board" and result.get("graph_id"):
            # Only infer default -> explicit, never the reverse on multi-board sources.
            yield self.library.read_key(name, dict(args, graph_id=result["graph_id"],
                                                    source_version_id=result["source_version_id"]))
        elif name == "read_note" and args.get("title"):
            # A unique scoped name resolves to an ID, never the reverse. Never
            # cache distinct title lookups under an empty object identity.
            nid = result["note_id"]
            yield self.library.read_key(name, {"note_id": nid, "length": args["length"]})
            if result["next_start"] is None:
                yield (name, nid, 0)
        elif name in ("read_source", "read_note") and args.get("view") != "assets" and result.get("next_start") is None:
            # A terminal read is identical for every limit covering its whole tail.
            yield (name, args.get("note_id") or args.get("source_version_id"), args["start"])

    def _members(self, key, exchange, call_id):
        """Project a complete title lookup onto one known space, with no SQL reread."""
        if key[0] != "find_notes":
            return False
        args = json.loads(key[1])
        sid = args["space_id"]
        if args.get("include_text") or not sid or args["space_name"] or args["cursor"] or not args["query"]:
            return False
        full = self.results.get(self.library.read_key("find_notes", {"query": args["query"]}))
        if not full or sid not in self.library.spaces:
            return False
        page = json.loads(full[0][full[1]].content)
        if not page["exhausted"] or any("spaces" not in item or item.get("spaces_incomplete")
                                        for item in page["items"]):
            return False
        page["filters"]["space_id"] = sid
        page["items"] = [{k: v for k, v in item.items() if k != "spaces"}
                         for item in page["items"] if any(s["space_id"] == sid for s in item["spaces"])]
        for item in page["items"]:
            self.library.note_scopes.setdefault(item["note_id"], set()).add(sid)
        self.remember(key, exchange, page)
        exchange.append(ToolMessage(content=json.dumps(page, ensure_ascii=False, separators=(",", ":")),
                                    tool_call_id=call_id))
        return True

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
        hit = self.results.get(key)
        if not hit and key[0] in ("read_note", "read_source"):
            args = json.loads(key[1])
            if args.get("title") or args.get("view") == "assets":
                return False
            hit = self.results.get((key[0], args.get("note_id") or args.get("source_version_id"), args["start"]))
            if hit and args["length"] < hit[2]:
                return False
            if not hit and key[0] == "read_note" and not args["start"]:
                inline = self.inline_notes.get(args["note_id"])
                if inline and args["length"] >= inline[0]["total"]:
                    page, original = inline
                    # Keep the list, metadata and cursor. Put the full text only
                    # in the newer exchange which survives context eviction.
                    previous, index, _ = original
                    old = previous[index]
                    lookup = json.loads(old.content)
                    lookup["items"][0].pop("text", None)
                    lookup["items"][0]["text_repeated_later"] = True
                    # Do not serve a compacted history message as a fresh full
                    # lookup, including equivalent space-name/ID cache keys.
                    self.results = {k: v for k, v in self.results.items() if v is not original}
                    previous[index] = ToolMessage(content=json.dumps(lookup, ensure_ascii=False, separators=(",", ":")),
                                                  tool_call_id=old.tool_call_id)
                    self.remember(key, exchange, page)
                    exchange.append(ToolMessage(content=json.dumps(page, ensure_ascii=False, separators=(",", ":")),
                                                tool_call_id=call_id))
                    return True
        if not hit:
            return self._members(key, exchange, call_id)
        previous, index, _ = hit
        response = previous[index]
        # The oldest exchange can disappear on the next budget check. Keep
        # the complete observation with the *latest* call, including citations.
        previous[index] = ToolMessage(content='{"repeated_later":true}', tool_call_id=response.tool_call_id)
        hit[:2] = exchange, len(exchange)
        exchange.append(ToolMessage(content=response.content, tool_call_id=call_id))
        return True

    def remember(self, key, exchange, result):
        if self.observer is not None and key[0] in self.LOCAL:
            hit = [exchange, len(exchange), len(result.get("text", ""))]
            for alias in self._aliases(key, result):
                if alias:
                    self.results[alias] = hit
            if key[0] == "find_notes" and len(result["items"]) == 1:
                item = result["items"][0]
                # Keep the lookup intact when moving a later read_note response.
                # A title hit without *all* first-page metadata is not a note read.
                required = {"note_id", "title", "text", "total", "updated_at", "next_start",
                            "source_id", "source_version_ids", "spaces"}
                if required <= item.keys() and item["next_start"] is None and len(item["text"]) == item["total"]:
                    self.inline_notes[item["note_id"]] = (dict(item, start=0), hit)
