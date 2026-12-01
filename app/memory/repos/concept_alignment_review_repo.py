"""Transactional reads and human decisions for pending concept alignments."""

import hashlib
import json
import sqlite3

from app.memory.database import get_connection
from app.memory.repos.concept_repo import GeneratedAlignmentConflict, ensure_generated_alignment


class ConceptAlignmentReviewConflict(RuntimeError):
    """A pending concept review is stale, invalid, or already decided."""

    def __init__(self, code: str, message: str, details: dict | None = None):
        super().__init__(message)
        self.code = code
        self.details = details or {}


def _stable_sha256(value: dict) -> str:
    encoded = json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _semantic_sha256(label: str, note: str) -> str:
    return _stable_sha256({"label": label.strip(), "note": note})


def _candidate_ids(review: dict) -> list[str]:
    try:
        values = json.loads(review["candidate_ids_json"] or "[]")
    except (TypeError, ValueError) as exc:
        raise ConceptAlignmentReviewConflict(
            "review_payload_invalid", "candidate list is malformed"
        ) from exc
    if (
        not isinstance(values, list)
        or len(values) > 51
        or any(not isinstance(value, str) or not value.strip() for value in values)
        or len(set(values)) != len(values)
    ):
        raise ConceptAlignmentReviewConflict(
            "review_payload_invalid", "candidate list is malformed"
        )
    return values


def _load_review(conn: sqlite3.Connection, review_id: str) -> dict | None:
    row = conn.execute(
        """SELECT r.*, g.title AS graph_title,
                  n.label AS source_label, n.note AS source_note,
                  n.concept_id AS source_concept_id
           FROM concept_alignment_reviews r
           JOIN knowledge_graphs g ON g.id = r.graph_id
           JOIN graph_nodes n ON n.id = r.node_id AND n.graph_id = r.graph_id
           WHERE r.id = ?""",
        (review_id,),
    ).fetchone()
    if row is None:
        return None
    review = dict(row)
    candidate_ids = _candidate_ids(review)
    candidates_by_id: dict[str, dict] = {}
    if candidate_ids:
        marks = ",".join("?" for _ in candidate_ids)
        rows = conn.execute(
            f"""SELECT c.id AS concept_id, c.canonical_label, c.summary,
                       c.domain_id, d.name AS domain_name
                FROM concepts c LEFT JOIN domains d ON d.id = c.domain_id
                WHERE c.id IN ({marks})""",
            tuple(candidate_ids),
        ).fetchall()
        candidates_by_id = {str(candidate["concept_id"]): dict(candidate) for candidate in rows}

    ledger_rows = conn.execute(
        """SELECT policy_version, semantic_sha256, concept_id, new_concept, applied_at
           FROM generation_alignment_mentions
           WHERE graph_id = ? AND node_id = ?
           ORDER BY policy_version, applied_at""",
        (review["graph_id"], review["node_id"]),
    ).fetchall()
    ledgers = [dict(item) for item in ledger_rows]
    note = review.get("source_note") or ""
    current_semantic_sha = _semantic_sha256(str(review.get("source_label") or "").strip(), note)
    has_rejected_peer = conn.execute(
        """SELECT 1 FROM concept_alignment_reviews
           WHERE graph_id = ? AND node_id = ? AND policy_version = ?
             AND semantic_sha256 = ? AND state = 'rejected' AND id <> ?
           LIMIT 1""",
        (
            review["graph_id"], review["node_id"], review["policy_version"],
            review["semantic_sha256"], review["id"],
        ),
    ).fetchone() is not None
    decision_row = conn.execute(
        """SELECT decision_action, candidate_concept_id, created_concept_id, preview_token, decided_at
           FROM concept_alignment_review_decisions WHERE review_id = ?""",
        (review_id,),
    ).fetchone()
    decision = dict(decision_row) if decision_row is not None else None

    candidate_snapshots = []
    candidates = []
    for candidate_id in candidate_ids:
        current = candidates_by_id.get(candidate_id)
        if current is None:
            candidate_snapshots.append({"concept_id": candidate_id, "available": False})
            candidates.append({"concept_id": candidate_id, "available": False})
            continue
        snapshot = {
            "concept_id": candidate_id,
            "canonical_label": current["canonical_label"],
            "summary": current["summary"],
            "domain_id": current["domain_id"],
            "domain_name": current["domain_name"],
            "available": True,
        }
        candidate_snapshots.append(snapshot)
        candidates.append(snapshot.copy())

    token_payload = {
        "version": "concept-alignment-review-preview/v1",
        "review": {
            "id": review["id"],
            "graph_id": review["graph_id"],
            "node_id": review["node_id"],
            "policy_version": review["policy_version"],
            "semantic_sha256": review["semantic_sha256"],
            "payload_sha256": review["payload_sha256"],
            "reason": review["reason"],
            "state": review["state"],
            "candidate_ids": candidate_ids,
        },
        "source": {
            "label": review.get("source_label"),
            "note": note,
            "semantic_sha256": current_semantic_sha,
            "concept_id": review.get("source_concept_id"),
        },
        "candidates": candidate_snapshots,
        "ledgers": ledgers,
    }
    current_preview_token = _stable_sha256(token_payload)
    source_matches = current_semantic_sha == review["semantic_sha256"]
    has_binding = review.get("source_concept_id") is not None
    has_ledger = bool(ledgers)
    all_candidates_available = len(candidates) == len(candidate_ids) and all(
        candidate.get("available") is True for candidate in candidates
    )

    actionable_state = review["state"] in {"pending", "needs_refresh"}
    can_reject = (
        actionable_state and source_matches and not has_binding and not has_ledger
        and not has_rejected_peer
    )
    can_confirm = (
        review["state"] == "pending" and source_matches and not has_binding
        and not has_ledger and not has_rejected_peer and bool(candidate_ids)
        and all_candidates_available
    )

    if decision is not None:
        preview_token = decision["preview_token"]
    elif can_reject:
        preview_token = current_preview_token
    else:
        preview_token = None

    name_candidates = [dict(item) for item in conn.execute(
        """SELECT c.id AS concept_id, c.canonical_label, c.summary, c.domain_id,
                  d.name AS domain_name
           FROM concepts c LEFT JOIN domains d ON d.id = c.domain_id
           WHERE c.canonical_label = ? COLLATE NOCASE
              OR EXISTS (SELECT 1 FROM concept_aliases a
                         WHERE a.concept_id = c.id AND a.alias = ? COLLATE NOCASE)
           ORDER BY c.id LIMIT 51""",
        (str(review.get("source_label") or "").strip(),) * 2,
    ).fetchall()]
    creation_preview = {
        "canonical_label": str(review.get("source_label") or "").strip(),
        "summary": note.strip(),
        "domain_id": None,
        "name_candidates": name_candidates,
    }
    current_create_preview_token = _stable_sha256({
        "version": "concept-independent-meaning-preview/v1",
        "review_preview_token": current_preview_token,
        "creation": creation_preview,
    })
    if decision is not None:
        create_blocked_reason = "already_decided"
    elif review["state"] != "pending":
        create_blocked_reason = "needs_refresh" if review["state"] == "needs_refresh" else "not_pending"
    elif not source_matches:
        create_blocked_reason = "source_changed"
    elif has_binding or has_ledger or has_rejected_peer:
        create_blocked_reason = "source_already_resolved"
    elif not creation_preview["canonical_label"] or not creation_preview["summary"]:
        create_blocked_reason = "definition_required"
    elif len(candidate_ids) >= 51 or len(name_candidates) >= 51 or "overflow" in str(review["reason"]):
        create_blocked_reason = "candidate_overflow"
    elif not all_candidates_available:
        create_blocked_reason = "candidate_missing"
    else:
        create_blocked_reason = None
    can_create = create_blocked_reason is None
    create_preview_token = current_create_preview_token if can_create else None
    if decision is not None and decision["decision_action"] == "create":
        create_preview_token = decision["preview_token"]

    blocked_reason = None
    if decision is not None:
        blocked_reason = "already_decided"
    elif has_rejected_peer:
        blocked_reason = "alignment_already_rejected"
    elif review["state"] == "needs_refresh":
        blocked_reason = "needs_refresh"
    elif review["state"] == "superseded":
        blocked_reason = "superseded"
    elif review["state"] != "pending":
        blocked_reason = "not_pending"
    elif not source_matches:
        blocked_reason = "source_changed"
    elif has_binding or has_ledger:
        blocked_reason = "source_already_bound"
    elif not all_candidates_available:
        blocked_reason = "candidate_missing"
    elif not candidate_ids:
        blocked_reason = "no_candidates_to_confirm"

    return {
        "review": review,
        "candidate_ids": candidate_ids,
        "candidates": candidates,
        "candidates_by_id": candidates_by_id,
        "ledgers": ledgers,
        "decision": decision,
        "current_semantic_sha256": current_semantic_sha,
        "source_matches": source_matches,
        "has_binding": has_binding,
        "has_ledger": has_ledger,
        "has_rejected_peer": has_rejected_peer,
        "all_candidates_available": all_candidates_available,
        "preview_token": preview_token,
        "current_preview_token": current_preview_token,
        "can_confirm": can_confirm,
        "can_reject": can_reject,
        "can_create": can_create,
        "create_preview": creation_preview if can_create else None,
        "create_blocked_reason": create_blocked_reason,
        "create_preview_token": create_preview_token,
        "current_create_preview_token": current_create_preview_token,
        "blocked_reason": blocked_reason,
    }


def _detail(state: dict) -> dict:
    review = state["review"]
    decision = state["decision"]
    return {
        "review_id": review["id"],
        "state": review["state"],
        "graph_id": review["graph_id"],
        "graph_title": review["graph_title"],
        "node_id": review["node_id"],
        "source": {
            "label": review.get("source_label") or "",
            "note": review.get("source_note") or "",
            "semantic_sha256": state["current_semantic_sha256"],
            "matches_review": state["source_matches"],
            "concept_id": review.get("source_concept_id"),
        },
        "semantic_sha256": review["semantic_sha256"],
        "reason": review["reason"],
        "policy_version": review["policy_version"],
        "candidate_ids": state["candidate_ids"],
        "candidates": state["candidates"],
        "can_confirm": state["can_confirm"],
        "can_reject": state["can_reject"],
        "can_create": state["can_create"],
        "create_preview": state["create_preview"],
        "create_preview_token": state["create_preview_token"],
        "create_blocked_reason": state["create_blocked_reason"],
        "preview_token": state["preview_token"],
        "blocked_reason": state["blocked_reason"],
        "decision": (
            {
                "action": decision["decision_action"],
                "candidate_concept_id": decision["candidate_concept_id"],
                "created_concept_id": decision["created_concept_id"],
                "decided_at": decision["decided_at"],
            }
            if decision is not None else None
        ),
    }


def list_concept_alignment_reviews(
    *,
    limit: int = 50,
    after_id: str | None = None,
    graph_id: str | None = None,
    state: str | None = None,
) -> dict:
    limit = int(limit)
    if not 1 <= limit <= 50:
        raise ValueError("limit must be between 1 and 50")
    allowed_states = {"pending", "needs_refresh", "confirmed", "rejected", "superseded"}
    if state is not None and state not in allowed_states:
        raise ValueError("invalid concept alignment review state")
    clauses: list[str] = []
    params: list[object] = []
    if state is None:
        clauses.append("r.state IN ('pending', 'needs_refresh')")
    else:
        clauses.append("r.state = ?")
        params.append(state)
    if graph_id:
        clauses.append("r.graph_id = ?")
        params.append(graph_id)
    if after_id:
        clauses.append("r.id > ?")
        params.append(after_id)
    where = " AND ".join(clauses)
    conn = get_connection()
    try:
        rows = conn.execute(
            f"""SELECT r.id, r.graph_id, g.title AS graph_title, r.node_id,
                       n.label, n.note, r.reason, r.policy_version, r.state,
                       r.created_at, r.candidate_ids_json
                FROM concept_alignment_reviews r
                JOIN knowledge_graphs g ON g.id = r.graph_id
                JOIN graph_nodes n ON n.id = r.node_id AND n.graph_id = r.graph_id
                WHERE {where}
                ORDER BY r.id ASC LIMIT ?""",
            (*params, limit + 1),
        ).fetchall()
        has_more = len(rows) > limit
        visible = rows[:limit]
        items = []
        for row in visible:
            item = dict(row)
            try:
                candidate_ids = _candidate_ids(item)
            except ConceptAlignmentReviewConflict:
                candidate_ids = None
            item["review_id"] = item.pop("id")
            item["candidate_count"] = len(candidate_ids) if candidate_ids is not None else None
            item.pop("candidate_ids_json", None)
            items.append(item)
        return {
            "items": items,
            "limit": limit,
            "next_after_id": visible[-1]["id"] if has_more and visible else None,
        }
    finally:
        conn.close()


def get_concept_alignment_review(review_id: str) -> dict | None:
    conn = get_connection()
    try:
        conn.execute("BEGIN DEFERRED")
        state = _load_review(conn, review_id)
        return _detail(state) if state is not None else None
    finally:
        conn.close()


def _decision_result(
    review_id: str, state: str, action: str, candidate_concept_id: str | None,
    created_concept_id: str | None, decided_at: str, *, idempotent: bool,
) -> dict:
    result = {
        "review_id": review_id, "state": state, "action": action,
        "candidate_concept_id": candidate_concept_id,
        "decided_at": decided_at, "idempotent": idempotent,
    }
    if action == "create":
        result["created_concept_id"] = created_concept_id
    return result


def resolve_concept_alignment_review(
    review_id: str,
    *,
    action: str,
    candidate_concept_id: str | None,
    preview_token: str,
) -> dict:
    if action not in {"confirm", "reject", "create"}:
        raise ConceptAlignmentReviewConflict("invalid_action", "action must be confirm, reject or create")
    if action == "confirm" and not candidate_concept_id:
        raise ConceptAlignmentReviewConflict(
            "candidate_required", "confirm requires a candidate concept ID"
        )
    if action in {"reject", "create"} and candidate_concept_id is not None:
        raise ConceptAlignmentReviewConflict(
            "candidate_not_allowed", "reject/create cannot include a candidate concept ID"
        )
    if len(preview_token) != 64 or any(ch not in "0123456789abcdef" for ch in preview_token):
        raise ConceptAlignmentReviewConflict("invalid_preview_token", "a valid preview token is required")

    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        snapshot = _load_review(conn, review_id)
        if snapshot is None:
            raise ConceptAlignmentReviewConflict("review_not_found", "concept alignment review not found")
        review = snapshot["review"]
        prior = snapshot["decision"]
        if prior is not None:
            if (
                prior["decision_action"] == action
                and prior["candidate_concept_id"] == candidate_concept_id
                and prior["preview_token"] == preview_token
            ):
                expected_state = "rejected" if action == "reject" else "confirmed"
                if review["state"] != expected_state:
                    raise ConceptAlignmentReviewConflict(
                        "decision_state_changed", "the review state no longer matches its decision audit",
                    )
                if not snapshot["source_matches"]:
                    raise ConceptAlignmentReviewConflict(
                        "source_changed", "the source mention no longer matches the recorded decision",
                    )
                if action in {"confirm", "create"}:
                    target_id = prior["created_concept_id"] if action == "create" else candidate_concept_id
                    matching_ledgers = [
                        ledger for ledger in snapshot["ledgers"]
                        if ledger["policy_version"] == review["policy_version"]
                        and ledger["semantic_sha256"] == review["semantic_sha256"]
                        and ledger["concept_id"] == target_id
                        and int(ledger["new_concept"] or 0) == (1 if action == "create" else 0)
                    ]
                    if (
                        snapshot["review"]["source_concept_id"] != target_id
                        or len(matching_ledgers) != 1
                        or (action == "create" and (
                            len(snapshot["ledgers"]) != 1
                            or conn.execute("SELECT 1 FROM concepts WHERE id = ?", (target_id,)).fetchone() is None
                        ))
                    ):
                        raise ConceptAlignmentReviewConflict(
                            "decision_state_changed", "the confirmed node binding or ledger no longer matches",
                        )
                elif snapshot["review"]["source_concept_id"] is not None or snapshot["ledgers"]:
                    raise ConceptAlignmentReviewConflict(
                        "decision_state_changed", "the rejected source mention is no longer unbound",
                    )
                conn.commit()
                return _decision_result(
                    review_id, review["state"], action, candidate_concept_id,
                    prior["created_concept_id"], prior["decided_at"], idempotent=True,
                )
            raise ConceptAlignmentReviewConflict(
                "review_already_decided", "this review already has a different recorded decision",
                {"state": review["state"]},
            )

        if snapshot["has_rejected_peer"]:
            raise ConceptAlignmentReviewConflict(
                "alignment_already_rejected",
                "this source mention and policy were already rejected",
            )
        if not snapshot["source_matches"]:
            raise ConceptAlignmentReviewConflict(
                "source_changed", "the source mention changed after this review was created",
            )
        if snapshot["has_binding"] or snapshot["has_ledger"]:
            raise ConceptAlignmentReviewConflict(
                "review_not_actionable", "the source mention already has a binding or alignment ledger",
            )
        expected_preview_token = (
            snapshot["current_create_preview_token"] if action == "create"
            else snapshot["current_preview_token"]
        )
        if preview_token != expected_preview_token:
            raise ConceptAlignmentReviewConflict(
                "preview_stale", "source, candidates, or alignment state changed after preview",
                {"current_preview_token": expected_preview_token},
            )
        created_concept_id = None
        if action == "create":
            if not snapshot["can_create"]:
                raise ConceptAlignmentReviewConflict(
                    "create_not_allowed", "this review cannot create an independent meaning",
                    {"reason": snapshot["create_blocked_reason"]},
                )
            try:
                binding = ensure_generated_alignment(
                    graph_id=review["graph_id"], node_id=review["node_id"],
                    expected_label=str(review["source_label"] or ""),
                    expected_note=review["source_note"] or "",
                    candidate_concept_id=None, summary=(review["source_note"] or "").strip(),
                    embedding=None, policy_version=review["policy_version"],
                    conn=conn, allow_pending_review_id=review_id, distinct_meaning=True,
                )
            except GeneratedAlignmentConflict as exc:
                raise ConceptAlignmentReviewConflict(
                    "alignment_conflict", "source changed during independent-meaning creation",
                ) from exc
            created_concept_id = binding.get("concept_id")
            if (
                binding.get("status") != "created" or binding.get("new_concept") is not True
                or not created_concept_id
            ):
                raise ConceptAlignmentReviewConflict(
                    "alignment_conflict", "an independent meaning could not be safely created",
                )
            next_state = "confirmed"
        elif action == "confirm":
            if review["state"] == "needs_refresh":
                raise ConceptAlignmentReviewConflict(
                    "needs_refresh", "candidate references need refresh and cannot be confirmed",
                )
            if review["state"] != "pending":
                raise ConceptAlignmentReviewConflict(
                    "review_not_actionable", "only an active pending review can be confirmed",
                )
            if candidate_concept_id not in snapshot["candidate_ids"]:
                raise ConceptAlignmentReviewConflict(
                    "candidate_not_allowed", "candidate ID is not part of this review",
                )
            if not snapshot["all_candidates_available"]:
                raise ConceptAlignmentReviewConflict(
                    "candidate_missing", "one or more candidates no longer exist",
                )
            candidate = snapshot["candidates_by_id"].get(candidate_concept_id)
            if candidate is None:
                raise ConceptAlignmentReviewConflict(
                    "candidate_missing", "the selected candidate no longer exists",
                )
            candidate_snapshot = {
                "concept_id": candidate_concept_id,
                "canonical_label": candidate["canonical_label"],
                "summary": candidate["summary"],
                "domain_id": candidate["domain_id"],
            }
            try:
                binding = ensure_generated_alignment(
                    graph_id=review["graph_id"],
                    node_id=review["node_id"],
                    expected_label=str(review["source_label"] or ""),
                    expected_note=review["source_note"] or "",
                    candidate_concept_id=candidate_concept_id,
                    summary=review["source_note"] or review["source_label"] or "",
                    embedding=None,
                    policy_version=review["policy_version"],
                    conn=conn,
                    expected_candidate_snapshot=candidate_snapshot,
                    preserve_embedding=True,
                    allow_pending_review_id=review_id,
                )
            except GeneratedAlignmentConflict as exc:
                raise ConceptAlignmentReviewConflict(
                    "alignment_conflict", "source or candidate changed during confirmation",
                ) from exc
            if binding.get("status") == "already_rejected":
                raise ConceptAlignmentReviewConflict(
                    "alignment_already_rejected", "this source mention and policy were already rejected",
                )
            if binding.get("status") != "reinforced" or binding.get("concept_id") != candidate_concept_id:
                raise ConceptAlignmentReviewConflict(
                    "alignment_conflict", "the candidate could not be safely bound",
                )
            next_state = "confirmed"
        else:
            if review["state"] not in {"pending", "needs_refresh"}:
                raise ConceptAlignmentReviewConflict(
                    "review_not_actionable", "only an active review can be rejected",
                )
            next_state = "rejected"

        updated = conn.execute(
            """UPDATE concept_alignment_reviews
               SET state = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND state = ?""",
            (next_state, review_id, review["state"]),
        )
        if updated.rowcount != 1:
            raise ConceptAlignmentReviewConflict(
                "review_already_decided", "the review changed while the decision was being applied",
            )
        conn.execute(
            """UPDATE concept_alignment_reviews
               SET state = 'superseded', updated_at = CURRENT_TIMESTAMP
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                 AND semantic_sha256 = ? AND id <> ?
                 AND state IN ('pending', 'needs_refresh')""",
            (
                review["graph_id"], review["node_id"], review["policy_version"],
                review["semantic_sha256"], review_id,
            ),
        )
        conn.execute(
            """INSERT INTO concept_alignment_review_decisions
               (review_id, decision_action, candidate_concept_id, created_concept_id, preview_token)
               VALUES (?, ?, ?, ?, ?)""",
            (review_id, action, candidate_concept_id, created_concept_id, preview_token),
        )
        decided_at = conn.execute(
            "SELECT decided_at FROM concept_alignment_review_decisions WHERE review_id = ?",
            (review_id,),
        ).fetchone()["decided_at"]
        conn.commit()
        return _decision_result(
            review_id, next_state, action, candidate_concept_id,
            created_concept_id, decided_at, idempotent=False,
        )
    except ConceptAlignmentReviewConflict:
        conn.rollback()
        raise
    except sqlite3.IntegrityError as exc:
        conn.rollback()
        raise ConceptAlignmentReviewConflict(
            "review_decision_conflict", "the review decision could not be recorded safely",
        ) from exc
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()
