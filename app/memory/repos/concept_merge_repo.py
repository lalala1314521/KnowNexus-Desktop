"""Previewed, transactional concept merges with guarded undo."""

from __future__ import annotations

import hashlib
import json
import sqlite3
import uuid
from typing import Any

from app.memory.database import get_connection
from app.memory.repos import galaxy_snapshot_repo as galaxy


class ConceptMergeConflict(RuntimeError):
    """A merge preview is stale, unsafe, or no longer reversible."""

    def __init__(self, code: str, message: str, details: dict[str, Any] | None = None):
        super().__init__(message)
        self.code = code
        self.details = details or {}


def _pack(value: Any) -> Any:
    if isinstance(value, bytes):
        return {"__bytes_hex__": value.hex()}
    if isinstance(value, dict):
        return {str(key): _pack(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_pack(item) for item in value]
    return value


def _unpack(value: Any) -> Any:
    if isinstance(value, dict):
        if set(value) == {"__bytes_hex__"}:
            return bytes.fromhex(value["__bytes_hex__"])
        return {key: _unpack(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_unpack(item) for item in value]
    return value


def _stable_sha(value: Any) -> str:
    raw = json.dumps(
        _pack(value), ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _rows(
    conn: sqlite3.Connection,
    table: str,
    where: str,
    params: tuple[Any, ...],
    order_by: str = "id",
) -> list[dict]:
    rows = conn.execute(f"SELECT * FROM {table} WHERE {where} ORDER BY {order_by}", params).fetchall()
    return [_pack(dict(row)) for row in rows]


def _pending_alignment_reviews_for_candidate(
    conn: sqlite3.Connection, candidate_id: str
) -> list[dict]:
    """Return pending reviews referencing a candidate, failing closed on bad JSON."""
    rows = conn.execute(
        "SELECT * FROM concept_alignment_reviews ORDER BY id"
    ).fetchall()
    affected: list[dict] = []
    for row in rows:
        try:
            candidate_ids = json.loads(row["candidate_ids_json"])
        except (TypeError, ValueError) as exc:
            raise ConceptMergeConflict(
                "invalid_alignment_review_candidates",
                "an alignment review has malformed candidate IDs",
                {"review_id": row["id"]},
            ) from exc
        if not isinstance(candidate_ids, list) or any(
            not isinstance(item, str) for item in candidate_ids
        ):
            raise ConceptMergeConflict(
                "invalid_alignment_review_candidates",
                "an alignment review candidate list is not a string array",
                {"review_id": row["id"]},
            )
        if row["state"] == "pending" and candidate_id in candidate_ids:
            affected.append(_pack(dict(row)))
    return affected


def _ids(rows: list[dict]) -> list[str]:
    return [str(row["id"]) for row in rows]


def _link_supports_for_links(
    conn: sqlite3.Connection, link_ids: list[str]
) -> list[dict]:
    unique_ids = sorted({str(link_id) for link_id in link_ids if link_id})
    if not unique_ids:
        return []
    marks = ",".join("?" for _ in unique_ids)
    rows = conn.execute(
        f"""SELECT * FROM concept_link_supports
            WHERE link_id IN ({marks})
            ORDER BY link_id, from_graph_id, from_node_id, to_graph_id, to_node_id""",
        tuple(unique_ids),
    ).fetchall()
    return [_pack(dict(row)) for row in rows]


def _relation_fence(conn: sqlite3.Connection, nodes: list[dict]) -> dict:
    """A review of a moved mention must never silently transfer to another concept."""
    if not nodes:
        return {"count": 0, "sha": None}
    rows = conn.execute(
        """WITH moved AS (SELECT value AS id FROM json_each(?))
           SELECT id, graph_id, from_node_id, to_node_id, relation_type, directed,
                  review_status, review_note, evidence
           FROM graph_relations
           WHERE from_node_id IN moved OR to_node_id IN moved ORDER BY id""",
        (json.dumps(_ids(nodes)),),
    )
    values = [tuple(row) for row in rows]
    return {"count": len(values), "sha": _stable_sha(values)}


def _capture_before(conn: sqlite3.Connection, winner_id: str, loser_id: str) -> dict:
    winner = conn.execute("SELECT * FROM concepts WHERE id = ?", (winner_id,)).fetchone()
    loser = conn.execute("SELECT * FROM concepts WHERE id = ?", (loser_id,)).fetchone()
    if winner is None or loser is None:
        raise ConceptMergeConflict(
            "concept_not_found", "winner or loser concept does not exist",
            {"winner_id": winner_id, "loser_id": loser_id},
        )
    winner_links = _rows(
        conn, "concept_links", "from_concept = ? OR to_concept = ?", (winner_id, winner_id)
    )
    loser_links = _rows(
        conn, "concept_links", "from_concept = ? OR to_concept = ?", (loser_id, loser_id)
    )
    nodes = _rows(conn, "graph_nodes", "concept_id = ?", (loser_id,))
    return {
        "identity_policy": "concept-id/v2",
        "winner_id": winner_id,
        "loser_id": loser_id,
        "winner": _pack(dict(winner)),
        "loser": _pack(dict(loser)),
        "winner_aliases": _rows(conn, "concept_aliases", "concept_id = ?", (winner_id,)),
        "winner_links": winner_links,
        "winner_link_supports": _link_supports_for_links(conn, _ids(winner_links)),
        "aliases": _rows(conn, "concept_aliases", "concept_id = ?", (loser_id,)),
        "links": loser_links,
        "link_supports": _link_supports_for_links(conn, _ids(loser_links)),
        "collision_links": _rows(
            conn, "concept_links",
            "from_concept IN (?, ?) OR to_concept IN (?, ?)",
            (winner_id, loser_id, winner_id, loser_id),
        ),
        "graph_nodes": nodes,
        "relation_fence": _relation_fence(conn, nodes),
        "alignment_mentions": _rows(
            conn, "generation_alignment_mentions", "concept_id = ?", (loser_id,),
            "graph_id, node_id, policy_version",
        ),
        "quiz_questions": _rows(conn, "quiz_questions", "concept_id = ?", (loser_id,)),
        "review_history": _rows(conn, "review_history", "concept_id = ?", (loser_id,)),
        "alignment_reviews": _pending_alignment_reviews_for_candidate(conn, loser_id),
    }


def _link_effects(snapshot: dict) -> tuple[list[dict], list[dict], list[dict]]:
    winner_id = snapshot["winner_id"]
    loser_id = snapshot["loser_id"]
    collapsed: list[dict] = []
    mapped: list[dict] = []
    grouped: dict[tuple[str, str, Any], list[str]] = {}
    for packed in snapshot["collision_links"]:
        row = _unpack(packed)
        affected = row["from_concept"] == loser_id or row["to_concept"] == loser_id
        from_id = winner_id if row["from_concept"] == loser_id else row["from_concept"]
        to_id = winner_id if row["to_concept"] == loser_id else row["to_concept"]
        if from_id == to_id:
            if affected:
                collapsed.append({**row, "would_collapse_to_self_link": True})
            continue
        key = (from_id, to_id, row["relation_type"])
        # SQLite UNIQUE constraints do not collide on NULL relation_type.
        if row["relation_type"] is not None:
            grouped.setdefault(key, []).append(str(row["id"]))
        if affected:
            mapped.append({
                "id": row["id"],
                "from_concept_before": row["from_concept"],
                "to_concept_before": row["to_concept"],
                "from_concept_after": from_id,
                "to_concept_after": to_id,
                "relation_type": row["relation_type"],
            })
    collisions = [
        {"from_concept": key[0], "to_concept": key[1], "relation_type": key[2],
         "link_ids": sorted(link_ids)}
        for key, link_ids in sorted(
            grouped.items(), key=lambda item: (item[0][0], item[0][1], str(item[0][2] or ""))
        ) if len(link_ids) > 1
    ]
    return collapsed, collisions, mapped


def _build_plan(
    conn: sqlite3.Connection, winner_id: str, loser_id: str, snapshot_token: str | None = None,
) -> dict:
    if not winner_id or not loser_id or winner_id == loser_id:
        raise ConceptMergeConflict(
            "invalid_merge_pair", "winner and loser must be distinct existing concepts",
            {"winner_id": winner_id, "loser_id": loser_id},
        )
    if snapshot_token is not None:
        try:
            galaxy.verify_snapshot(conn, snapshot_token)
        except galaxy.SnapshotConflict as exc:
            raise ConceptMergeConflict("preview_stale", "星图已变化，请刷新并重新预览") from exc
        if conn.execute(
            "SELECT count(*) FROM galaxy_current_concepts WHERE id IN (?, ?)", (winner_id, loser_id),
        ).fetchone()[0] != 2:
            raise ConceptMergeConflict("concept_not_found", "所选概念已不在当前星图中")
    snapshot = _capture_before(conn, winner_id, loser_id)
    collapsed, collisions, mapped_links = _link_effects(snapshot)
    aliases = [_unpack(row) for row in snapshot["aliases"]]
    winner_aliases = {
        str(row["alias"]) for row in (_unpack(item) for item in snapshot["winner_aliases"])
    }
    canonical_alias = _unpack(snapshot["loser"])["canonical_label"]
    canonical_alias_on_loser = any(
        row["alias"] == canonical_alias for row in aliases
    )
    alias_actions = [
        {
            "id": row["id"],
            "alias": row["alias"],
            "action": "deduplicate" if row["alias"] in winner_aliases else "move_to_winner",
        }
        for row in aliases
    ]
    collapsed_link_ids = {str(item["id"]) for item in collapsed}
    link_supports = [_unpack(item) for item in snapshot.get("link_supports", [])]
    collapsed_link_support_count = sum(
        1 for row in link_supports if str(row["link_id"]) in collapsed_link_ids
    )
    effects = {
        "aliases_to_move_or_deduplicate": alias_actions,
        "canonical_alias": canonical_alias,
        "canonical_alias_present_on_winner": canonical_alias in winner_aliases,
        "canonical_alias_present_on_loser": canonical_alias_on_loser,
        "canonical_alias_action": (
            "keep_winner_alias" if canonical_alias in winner_aliases
            else "move_loser_alias" if canonical_alias_on_loser
            else "create_winner_alias"
        ),
        "canonical_alias_will_be_preserved": True,
        "self_links_to_collapse": collapsed,
        "self_link_support_count": collapsed_link_support_count,
        "link_support_count": len(link_supports),
        "link_collisions": collisions,
        "mapped_links": mapped_links,
        "graph_node_count": len(snapshot["graph_nodes"]),
        "graph_relation_count": snapshot["relation_fence"]["count"],
        "graph_nodes": [
            {"id": row["id"], "graph_id": row["graph_id"]}
            for row in (_unpack(item) for item in snapshot["graph_nodes"])
        ],
        "alignment_mention_count": len(snapshot["alignment_mentions"]),
        "alignment_mentions": [
            {"graph_id": row["graph_id"], "node_id": row["node_id"],
             "policy_version": row["policy_version"]}
            for row in (_unpack(item) for item in snapshot["alignment_mentions"])
        ],
        "quiz_question_count": len(snapshot["quiz_questions"]),
        "quiz_questions": [
            {"id": row["id"], "graph_id": row.get("graph_id"), "node_id": row.get("node_id")}
            for row in (_unpack(item) for item in snapshot["quiz_questions"])
        ],
        "review_history_count": len(snapshot["review_history"]),
        "review_history": [
            {"id": row["id"], "review_progress_id": row.get("review_progress_id"),
             "cycle_id": row.get("cycle_id")}
            for row in (_unpack(item) for item in snapshot["review_history"])
        ],
        "alignment_review_count": len(snapshot["alignment_reviews"]),
        "alignment_reviews": [
            {"id": row["id"], "from_state": row["state"], "to_state": "needs_refresh"}
            for row in (_unpack(item) for item in snapshot["alignment_reviews"])
        ],
    }
    token = _stable_sha({"snapshot": snapshot, "effects": effects})
    if snapshot_token is not None:
        token = _stable_sha([token, snapshot_token])
    winner = _unpack(snapshot["winner"])
    loser = _unpack(snapshot["loser"])
    return {
        "winner_id": winner_id,
        "loser_id": loser_id,
        "preview_token": token,
        "snapshot": snapshot,
        "effects": effects,
        "winner": {
            "id": winner_id, "canonical_label": winner["canonical_label"],
            "summary": winner.get("summary"), "domain_id": winner.get("domain_id"),
            "mention_count": int(winner.get("mention_count") or 0),
            "aliases": sorted(winner_aliases),
        },
        "loser": {
            "id": loser_id, "canonical_label": loser["canonical_label"],
            "summary": loser.get("summary"), "domain_id": loser.get("domain_id"),
            "mention_count": int(loser.get("mention_count") or 0),
            "aliases": sorted(str(row["alias"]) for row in aliases),
        },
    }


def preview_concept_merge(winner_id: str, loser_id: str, *, snapshot_token: str | None = None) -> dict:
    """Read-only deterministic preview; no database rows are changed."""
    conn = get_connection()
    try:
        conn.execute("BEGIN DEFERRED")
        plan = _build_plan(conn, winner_id, loser_id, snapshot_token)
        return {
            "winner": plan["winner"],
            "loser": plan["loser"],
            "preview_token": plan["preview_token"],
            "effects": plan["effects"],
            "ready": not bool(plan["effects"]["link_collisions"]),
        }
    finally:
        conn.close()


def _select_ids(conn: sqlite3.Connection, table: str, expected_ids: list[str]) -> list[dict]:
    if not expected_ids:
        return []
    marks = ",".join("?" for _ in expected_ids)
    rows = conn.execute(
        f"SELECT * FROM {table} WHERE id IN ({marks}) ORDER BY id", tuple(expected_ids)
    ).fetchall()
    return [_pack(dict(row)) for row in rows]


def _select_alignment_rows(conn: sqlite3.Connection, expected_rows: list[dict]) -> list[dict]:
    selected = []
    for packed in expected_rows:
        key = _unpack(packed)
        row = conn.execute(
            """SELECT * FROM generation_alignment_mentions
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?""",
            (key["graph_id"], key["node_id"], key["policy_version"]),
        ).fetchone()
        if row is not None:
            selected.append(_pack(dict(row)))
    return selected


def _capture_after(conn: sqlite3.Connection, snapshot: dict, created_alias_id: str | None) -> dict:
    has_identity_policy = "identity_policy" in snapshot
    identity_policy = snapshot.get("identity_policy")
    if has_identity_policy and identity_policy != "concept-id/v2":
        raise ConceptMergeConflict("merge_policy_unknown", "unsupported merge identity policy")
    winner_id = snapshot["winner_id"]
    loser_id = snapshot["loser_id"]
    winner = conn.execute("SELECT * FROM concepts WHERE id = ?", (winner_id,)).fetchone()
    loser_exists = conn.execute("SELECT 1 FROM concepts WHERE id = ?", (loser_id,)).fetchone() is not None
    if winner is None:
        raise ConceptMergeConflict("merge_state_invalid", "winner disappeared during merge")
    alias_ids = _ids(snapshot["aliases"])
    if created_alias_id:
        alias_ids.append(created_alias_id)
    after_state = {
        "winner": _pack(dict(winner)),
        "loser_exists": loser_exists,
        "winner_aliases": _rows(conn, "concept_aliases", "concept_id = ?", (winner_id,)),
        "winner_links": _rows(
            conn, "concept_links", "from_concept = ? OR to_concept = ?", (winner_id, winner_id)
        ),
        "aliases_expected_ids": sorted(alias_ids),
        "aliases": _select_ids(conn, "concept_aliases", alias_ids),
        "links_expected_ids": _ids(snapshot["links"]),
        "links": _select_ids(conn, "concept_links", _ids(snapshot["links"])),
        "graph_nodes_expected_ids": _ids(snapshot["graph_nodes"]),
        "graph_nodes": _select_ids(conn, "graph_nodes", _ids(snapshot["graph_nodes"])),
        "alignment_mentions_expected_keys": [
            [row["graph_id"], row["node_id"], row["policy_version"]]
            for row in snapshot["alignment_mentions"]
        ],
        "alignment_mentions": _select_alignment_rows(conn, snapshot["alignment_mentions"]),
        "quiz_questions_expected_ids": _ids(snapshot["quiz_questions"]),
        "quiz_questions": _select_ids(conn, "quiz_questions", _ids(snapshot["quiz_questions"])),
        "review_history_expected_ids": _ids(snapshot["review_history"]),
        "review_history": _select_ids(conn, "review_history", _ids(snapshot["review_history"])),
    }
    if not has_identity_policy:
        # Historical hashes included this name-uniqueness fence. Keep their
        # exact shape and conservative behaviour; never rewrite old audits.
        row = conn.execute(
            "SELECT id FROM concepts WHERE canonical_label = ? AND id != ?",
            (_unpack(snapshot["loser"])["canonical_label"], loser_id),
        ).fetchone()
        after_state["loser_canonical_label_occupant"] = row["id"] if row else None
    else:
        # New merges fence affected IDs only: unrelated homonyms do not own
        # the deleted concept's identity and must not prevent its restoration.
        after_state["identity_policy"] = identity_policy
    # Preserve undo compatibility for reversible merge snapshots created before
    # alignment-review candidate references were included in the fence.
    if "alignment_reviews" in snapshot:
        review_ids = _ids(snapshot["alignment_reviews"])
        after_state["alignment_reviews_expected_ids"] = review_ids
        after_state["alignment_reviews"] = _select_ids(
            conn, "concept_alignment_reviews", review_ids
        )
    # Preserve undo compatibility for snapshots created before link-support
    # provenance rows were included in the before/after fence.
    if "link_supports" in snapshot:
        after_state["link_supports"] = _link_supports_for_links(
            conn, _ids(snapshot["links"])
        )
    if "winner_link_supports" in snapshot:
        after_state["winner_link_supports"] = _link_supports_for_links(
            conn, _ids(after_state["winner_links"])
        )
    if "relation_fence" in snapshot:
        after_state["relation_fence"] = _relation_fence(conn, snapshot["graph_nodes"])
    return after_state


def _write_full_row(conn: sqlite3.Connection, table: str, row: dict) -> None:
    values = _unpack(row)
    columns = list(values)
    marks = ",".join("?" for _ in columns)
    if table == "concept_link_supports":
        conn.execute(
            f"INSERT INTO {table} ({','.join(columns)}) VALUES ({marks}) "
            "ON CONFLICT(link_id, from_graph_id, from_node_id, to_graph_id, to_node_id) DO NOTHING",
            tuple(values[column] for column in columns),
        )
        return
    updates = ",".join(f"{column}=excluded.{column}" for column in columns if column != "id")
    if table == "generation_alignment_mentions":
        conflict_key = "graph_id, node_id, policy_version"
    else:
        conflict_key = "id"
    conn.execute(
        f"INSERT INTO {table} ({','.join(columns)}) VALUES ({marks}) "
        f"ON CONFLICT({conflict_key}) DO UPDATE SET {updates}",
        tuple(values[column] for column in columns),
    )


def _restore_concept(conn: sqlite3.Connection, packed: dict) -> None:
    values = _unpack(packed)
    columns = list(values)
    marks = ",".join("?" for _ in columns)
    conn.execute(
        f"INSERT INTO concepts ({','.join(columns)}) VALUES ({marks})",
        tuple(values[column] for column in columns),
    )


def apply_concept_merge(
    winner_id: str, loser_id: str, preview_token: str, *, snapshot_token: str | None = None,
) -> dict:
    """Recompute the plan under BEGIN IMMEDIATE and apply all changes atomically."""
    if not preview_token or len(str(preview_token)) != 64:
        raise ConceptMergeConflict("invalid_preview_token", "a valid preview token is required")
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        plan = _build_plan(conn, winner_id, loser_id, snapshot_token)
        if plan["preview_token"] != preview_token:
            raise ConceptMergeConflict(
                "preview_stale", "concepts or references changed after preview",
                {"current_preview_token": plan["preview_token"]},
            )
        if plan["effects"]["link_collisions"]:
            raise ConceptMergeConflict(
                "concept_link_unique_collision", "merge would collapse distinct concept links",
                {"collisions": plan["effects"]["link_collisions"]},
            )
        snapshot = plan["snapshot"]
        winner = _unpack(snapshot["winner"])
        loser = _unpack(snapshot["loser"])
        merge_id = uuid.uuid4().hex[:16]
        loser_aliases = [_unpack(row) for row in snapshot["aliases"]]
        existing_winner_aliases = {
            str(row["alias"]) for row in _rows(
                conn, "concept_aliases", "concept_id = ?", (winner_id,)
            )
        }
        for alias in loser_aliases:
            if alias["alias"] in existing_winner_aliases:
                conn.execute("DELETE FROM concept_aliases WHERE id = ?", (alias["id"],))
            else:
                conn.execute(
                    "UPDATE concept_aliases SET concept_id = ? WHERE id = ?",
                    (winner_id, alias["id"]),
                )
                existing_winner_aliases.add(alias["alias"])
        created_alias_id = None
        canonical_alias = loser["canonical_label"]
        if canonical_alias not in existing_winner_aliases:
            created_alias_id = uuid.uuid4().hex[:16]
            conn.execute(
                "INSERT INTO concept_aliases (id, concept_id, alias) VALUES (?, ?, ?)",
                (created_alias_id, winner_id, canonical_alias),
            )
        conn.execute("UPDATE graph_nodes SET concept_id = ? WHERE concept_id = ?", (winner_id, loser_id))
        conn.execute(
            "UPDATE generation_alignment_mentions SET concept_id = ? WHERE concept_id = ?",
            (winner_id, loser_id),
        )
        conn.execute("UPDATE quiz_questions SET concept_id = ? WHERE concept_id = ?", (winner_id, loser_id))
        conn.execute("UPDATE review_history SET concept_id = ? WHERE concept_id = ?", (winner_id, loser_id))
        for packed in snapshot["alignment_reviews"]:
            review = _unpack(packed)
            updated = conn.execute(
                """UPDATE concept_alignment_reviews
                   SET state = 'needs_refresh', updated_at = CURRENT_TIMESTAMP
                   WHERE id = ? AND state = 'pending'""",
                (review["id"],),
            )
            if updated.rowcount != 1:
                raise ConceptMergeConflict(
                    "alignment_review_changed",
                    "an affected alignment review changed during merge",
                    {"review_id": review["id"]},
                )
        for packed in snapshot["links"]:
            link = _unpack(packed)
            from_id = winner_id if link["from_concept"] == loser_id else link["from_concept"]
            to_id = winner_id if link["to_concept"] == loser_id else link["to_concept"]
            if from_id == to_id:
                conn.execute("DELETE FROM concept_links WHERE id = ?", (link["id"],))
            else:
                conn.execute(
                    "UPDATE concept_links SET from_concept = ?, to_concept = ? WHERE id = ?",
                    (from_id, to_id, link["id"]),
                )
        conn.execute(
            """UPDATE concepts SET mention_count = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ?""",
            (int(winner.get("mention_count") or 0) + int(loser.get("mention_count") or 0), winner_id),
        )
        conn.execute("DELETE FROM concepts WHERE id = ?", (loser_id,))
        stored_snapshot = dict(snapshot)
        stored_snapshot["apply_metadata"] = {"created_canonical_alias_id": created_alias_id}
        after_state = _capture_after(conn, snapshot, created_alias_id)
        after_sha = _stable_sha(after_state)
        conn.execute(
            """INSERT INTO concept_merges
               (id, winner_id, loser_id, state, preview_sha256, before_snapshot_json, after_sha256)
               VALUES (?, ?, ?, 'applied', ?, ?, ?)""",
            (
                merge_id, winner_id, loser_id, preview_token,
                json.dumps(stored_snapshot, ensure_ascii=False, sort_keys=True, separators=(",", ":")),
                after_sha,
            ),
        )
        conn.commit()
        return {
            "merge_id": merge_id,
            "winner_id": winner_id,
            "loser_id": loser_id,
            "state": "applied",
            "preview_token": preview_token,
            "after_sha256": after_sha,
            "effects": plan["effects"],
        }
    except sqlite3.IntegrityError as exc:
        if conn.in_transaction:
            conn.rollback()
        raise ConceptMergeConflict(
            "merge_integrity_conflict", "merge would violate a database identity constraint",
            {"reason": str(exc)},
        ) from exc
    except BaseException:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()


def undo_concept_merge(merge_id: str) -> dict:
    """Restore an applied merge only if every affected after-state row is intact."""
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        merge = conn.execute("SELECT * FROM concept_merges WHERE id = ?", (merge_id,)).fetchone()
        if merge is None:
            raise ConceptMergeConflict("merge_not_found", "merge audit record does not exist", {"merge_id": merge_id})
        if merge["state"] == "undone":
            conn.commit()
            return {"merge_id": merge_id, "winner_id": merge["winner_id"],
                    "loser_id": merge["loser_id"], "state": "undone", "already_undone": True}
        if merge["state"] != "applied" or not merge["before_snapshot_json"] or not merge["after_sha256"]:
            raise ConceptMergeConflict(
                "merge_not_reversible", "this merge has no reversible snapshot or is not applied",
                {"merge_id": merge_id, "state": merge["state"]},
            )
        stored_snapshot = json.loads(merge["before_snapshot_json"])
        snapshot = {key: value for key, value in stored_snapshot.items() if key != "apply_metadata"}
        created_alias_id = (stored_snapshot.get("apply_metadata") or {}).get("created_canonical_alias_id")
        actual_after_sha = _stable_sha(_capture_after(conn, snapshot, created_alias_id))
        if actual_after_sha != merge["after_sha256"]:
            raise ConceptMergeConflict(
                "merge_after_state_changed", "affected concept state changed after merge; undo was not applied",
                {"merge_id": merge_id, "expected_after_sha256": merge["after_sha256"],
                 "actual_after_sha256": actual_after_sha},
            )

        _restore_concept(conn, snapshot["loser"])
        winner = _unpack(snapshot["winner"])
        columns = [column for column in winner if column != "id"]
        conn.execute(
            f"UPDATE concepts SET {','.join(f'{column} = ?' for column in columns)} WHERE id = ?",
            tuple(winner[column] for column in columns) + (snapshot["winner_id"],),
        )
        for packed in snapshot["aliases"]:
            _write_full_row(conn, "concept_aliases", packed)
        if created_alias_id:
            conn.execute("DELETE FROM concept_aliases WHERE id = ?", (created_alias_id,))
        for table_key, table_name in (
            ("graph_nodes", "graph_nodes"),
            ("alignment_mentions", "generation_alignment_mentions"),
            ("quiz_questions", "quiz_questions"),
            ("review_history", "review_history"),
            ("alignment_reviews", "concept_alignment_reviews"),
            ("links", "concept_links"),
            ("link_supports", "concept_link_supports"),
        ):
            for packed in snapshot.get(table_key, []):
                _write_full_row(conn, table_name, packed)
        conn.execute(
            "UPDATE concept_merges SET state = 'undone', undone_at = CURRENT_TIMESTAMP WHERE id = ?",
            (merge_id,),
        )
        conn.commit()
        return {"merge_id": merge_id, "winner_id": merge["winner_id"],
                "loser_id": merge["loser_id"], "state": "undone"}
    except sqlite3.IntegrityError as exc:
        if conn.in_transaction:
            conn.rollback()
        raise ConceptMergeConflict(
            "undo_integrity_conflict", "undo would violate a database identity constraint",
            {"reason": str(exc)},
        ) from exc
    except BaseException:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()
