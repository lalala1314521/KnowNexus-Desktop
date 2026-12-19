"""概念本体 / 别名 / 提及 数据访问（链接/领域/合并见 concept_link_repo）。"""

import hashlib
import json
import uuid
from contextlib import contextmanager
from datetime import datetime

from app.memory.database import get_connection
from app.memory.embeddings import encode_embedding


ALIGNMENT_POLICY_VERSION = "concept-alignment/v1"


class GeneratedAlignmentConflict(RuntimeError):
    """A generated concept alignment no longer matches its reviewed inputs."""


def _effective_job(job: dict | None) -> dict | None:
    if job is not None:
        return job
    from app.services.jobs import current_job

    active = current_job()
    return active if isinstance(active, dict) and active.get("_persisted") is True else None


@contextmanager
def _generated_write(
    conn=None, *, job: dict | None = None, graph_id: str,
):
    active_job = _effective_job(job)
    owns_conn = conn is None
    if owns_conn:
        database_path = active_job.get("_database_path") if active_job else None
        if active_job and not database_path:
            raise GeneratedAlignmentConflict("persisted job database path is missing")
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


def _semantic_sha256(label: str, note: str) -> str:
    encoded = json.dumps(
        {"label": label, "note": note},
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def concept_representation_text(canonical_label: str, summary: str | None) -> str:
    """Return the deterministic text represented by a stored concept vector."""
    label = str(canonical_label or "").strip()
    definition = str(summary or "")
    return f"{label}\n{definition}"


def concept_representation_sha256(canonical_label: str, summary: str | None) -> str:
    text = concept_representation_text(canonical_label, summary)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _valid_embedding_space_identity(value: object) -> bool:
    if not isinstance(value, str):
        return False
    parts = value.split("/")
    return bool(
        len(parts) == 4
        and parts[0] == "concept-space"
        and parts[1] == "v1"
        and parts[2] in {"runtime", "verified"}
        and len(parts[3]) == 64
        and all(char in "0123456789abcdef" for char in parts[3])
    )


def merge_concept_summary(existing: str | None, note: str | None) -> str:
    """Keep the existing mention-summary merge rule in one reusable place."""
    prior_summary = str(existing or "")
    normalized_note = str(note or "").strip()
    if not normalized_note or (prior_summary and normalized_note in prior_summary):
        return prior_summary
    if prior_summary:
        return f"{prior_summary}\n{normalized_note}"[:2000]
    return normalized_note[:2000]


def _supersede_stale_alignment_reviews(
    conn,
    *,
    graph_id: str,
    node_id: str,
    policy_version: str,
    current_semantic_sha256: str,
) -> int:
    """Retire older active reviews after a trusted write validates new inputs."""
    cursor = conn.execute(
        """UPDATE concept_alignment_reviews
           SET state = 'superseded', updated_at = CURRENT_TIMESTAMP
           WHERE graph_id = ? AND node_id = ? AND policy_version = ?
             AND semantic_sha256 <> ? AND state IN ('pending', 'needs_refresh')""",
        (graph_id, node_id, policy_version, current_semantic_sha256),
    )
    return int(cursor.rowcount or 0)


def find_concept_alias_candidates(alias: str, limit: int = 51) -> list[dict]:
    """Return every canonical-label or alias match without choosing a winner.

    Results are ordered by stable concept ID.  The cap intentionally remains
    above one: callers must treat multiple matches as ambiguity, never as a
    frequency-ranked automatic selection.
    """
    normalized = (alias or "").strip()
    if not normalized:
        return []
    try:
        requested_limit = int(limit)
    except (TypeError, ValueError) as exc:
        raise ValueError("candidate limit must be an integer of at least 2") from exc
    if requested_limit < 2:
        raise ValueError("candidate limit must be at least 2")
    bounded_limit = min(requested_limit, 51)
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT c.id AS concept_id, c.canonical_label, c.summary, c.domain_id,
                      c.embedding_space, c.embedding_text_sha256,
                      CASE WHEN c.canonical_label = ? COLLATE NOCASE
                           THEN 'canonical' ELSE 'alias' END AS match_source,
                      c.mention_count, c.created_at, c.updated_at
               FROM concepts c
               WHERE c.canonical_label = ? COLLATE NOCASE
                  OR EXISTS (
                       SELECT 1 FROM concept_aliases a
                       WHERE a.concept_id = c.id AND a.alias = ? COLLATE NOCASE
                  )
               ORDER BY c.id ASC LIMIT ?""",
            (normalized, normalized, normalized, bounded_limit),
        ).fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()


def ensure_pending_alignment(
    graph_id: str,
    node_id: str,
    expected_label: str,
    expected_note: str,
    reason: str,
    candidates: list[dict],
    policy_version: str,
    job: dict | None = None,
) -> dict:
    """Persist an idempotent ambiguity review without altering bindings/counts.

    The source label/note and job owner are checked in the same immediate
    transaction as the insert.  Candidate IDs and reason are immutable inputs
    to the review identity; a replay of those inputs returns the original row.
    """
    expected_label = str(expected_label or "")
    expected_note = str(expected_note or "")
    normalized_reason = str(reason or "").strip()
    policy = str(policy_version or "").strip()
    if not policy:
        raise ValueError("policy_version cannot be empty")
    if not normalized_reason:
        raise ValueError("reason cannot be empty")
    candidate_ids: list[str] = []
    seen: set[str] = set()
    for candidate in candidates or []:
        if not isinstance(candidate, dict):
            raise ValueError("each alignment candidate must be an object with a concept_id")
        candidate_id = str(candidate.get("concept_id") or candidate.get("id") or "").strip()
        if not candidate_id:
            raise ValueError("each alignment candidate must include a concept_id")
        if candidate_id not in seen:
            candidate_ids.append(candidate_id)
            seen.add(candidate_id)
    candidate_ids.sort()
    if len(candidate_ids) > 51:
        raise ValueError("at most 51 alignment candidates may be reviewed at once")
    semantic_sha = _semantic_sha256(expected_label.strip(), expected_note)
    candidate_json = json.dumps(candidate_ids, ensure_ascii=False, separators=(",", ":"))
    payload_sha = hashlib.sha256(json.dumps(
        {
            "candidate_ids": candidate_ids,
            "graph_id": graph_id,
            "node_id": node_id,
            "policy_version": policy,
            "reason": normalized_reason,
            "semantic_sha256": semantic_sha,
        },
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")).hexdigest()

    with _generated_write(job=job, graph_id=graph_id) as tx:
        node = tx.execute(
            """SELECT label, note, concept_id FROM graph_nodes
               WHERE id = ? AND graph_id = ?""",
            (node_id, graph_id),
        ).fetchone()
        if node is None:
            raise GeneratedAlignmentConflict("concept mention is no longer in the source graph")
        if node["label"] != expected_label or (node["note"] or "") != expected_note:
            raise GeneratedAlignmentConflict("concept mention label or note changed after candidate selection")

        ledger = tx.execute(
            """SELECT semantic_sha256, concept_id FROM generation_alignment_mentions
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?""",
            (graph_id, node_id, policy),
        ).fetchone()
        if ledger is not None:
            if ledger["semantic_sha256"] != semantic_sha:
                raise GeneratedAlignmentConflict("an applied mention changed semantic inputs")
            if ledger["concept_id"] is not None:
                if node["concept_id"] != ledger["concept_id"]:
                    raise GeneratedAlignmentConflict("mention binding differs from its alignment ledger")
                if tx.execute(
                    "SELECT 1 FROM concepts WHERE id = ?", (ledger["concept_id"],)
                ).fetchone() is None:
                    raise GeneratedAlignmentConflict("alignment ledger points to a missing concept")
                return {
                    "status": "already_bound",
                    "concept_id": node["concept_id"],
                    "created": False,
                    "semantic_sha256": semantic_sha,
                    "candidate_ids": candidate_ids,
                }
            if node["concept_id"] is not None:
                raise GeneratedAlignmentConflict("deleted concept mention has an unexpected binding")
        elif node["concept_id"] is not None:
            if tx.execute(
                "SELECT 1 FROM concepts WHERE id = ?", (node["concept_id"],)
            ).fetchone() is None:
                raise GeneratedAlignmentConflict("legacy mention points to a missing concept")
            return {
                "status": "already_bound",
                "concept_id": node["concept_id"],
                "created": False,
                "semantic_sha256": semantic_sha,
                "candidate_ids": candidate_ids,
            }

        rejected = tx.execute(
            """SELECT id, candidate_ids_json
               FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                 AND semantic_sha256 = ? AND state = 'rejected'
               ORDER BY updated_at DESC, id DESC LIMIT 1""",
            (graph_id, node_id, policy, semantic_sha),
        ).fetchone()
        if rejected is not None:
            return {
                "status": "already_rejected",
                "review_id": rejected["id"],
                "created": False,
                "semantic_sha256": semantic_sha,
                "candidate_ids": json.loads(rejected["candidate_ids_json"]),
            }

        # The current source semantic has been checked above. Retire obsolete
        # active reviews in this same transaction before reusing/creating the
        # review for the current semantic. Any later failure rolls this back.
        _supersede_stale_alignment_reviews(
            tx,
            graph_id=graph_id,
            node_id=node_id,
            policy_version=policy,
            current_semantic_sha256=semantic_sha,
        )

        active_review = tx.execute(
            """SELECT id, state, candidate_ids_json, reason, semantic_sha256
               FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                 AND semantic_sha256 = ? AND state IN ('pending', 'needs_refresh')
               ORDER BY CASE state WHEN 'pending' THEN 0 ELSE 1 END,
                        created_at ASC, id ASC LIMIT 1""",
            (graph_id, node_id, policy, semantic_sha),
        ).fetchone()
        if active_review is not None:
            return {
                "status": "already_pending" if active_review["state"] == "pending" else "needs_refresh",
                "review_id": active_review["id"],
                "created": False,
                "semantic_sha256": active_review["semantic_sha256"],
                "candidate_ids": json.loads(active_review["candidate_ids_json"]),
                "reason": active_review["reason"],
            }

        if candidate_ids:
            marks = ",".join("?" for _ in candidate_ids)
            existing_ids = {
                row["id"] for row in tx.execute(
                    f"SELECT id FROM concepts WHERE id IN ({marks})", tuple(candidate_ids)
                ).fetchall()
            }
            missing_ids = [candidate_id for candidate_id in candidate_ids if candidate_id not in existing_ids]
            if missing_ids:
                raise GeneratedAlignmentConflict(
                    "alignment candidates disappeared before pending review: " + ", ".join(missing_ids),
                )

        review = tx.execute(
            """SELECT id, state, semantic_sha256, candidate_ids_json, reason
               FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                 AND payload_sha256 = ?""",
            (graph_id, node_id, policy, payload_sha),
        ).fetchone()
        if review is not None:
            return {
                "status": "already_pending" if review["state"] == "pending" else review["state"],
                "review_id": review["id"],
                "created": False,
                "semantic_sha256": review["semantic_sha256"],
                "candidate_ids": json.loads(review["candidate_ids_json"]),
                "reason": review["reason"],
            }

        review_id = uuid.uuid4().hex[:16]
        tx.execute(
            """INSERT INTO concept_alignment_reviews
               (id, graph_id, node_id, policy_version, semantic_sha256,
                payload_sha256, reason, candidate_ids_json, state)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')""",
            (
                review_id, graph_id, node_id, policy, semantic_sha,
                payload_sha, normalized_reason, candidate_json,
            ),
        )
        persisted = tx.execute(
            """SELECT id, candidate_ids_json, reason, semantic_sha256, state
               FROM concept_alignment_reviews WHERE id = ?""",
            (review_id,),
        ).fetchone()
        return {
            "status": "pending_review",
            "review_id": persisted["id"],
            "created": True,
            "semantic_sha256": persisted["semantic_sha256"],
            "candidate_ids": json.loads(persisted["candidate_ids_json"]),
            "reason": persisted["reason"],
        }


def get_generated_alignment_state(
    graph_id: str,
    node_id: str,
    policy_version: str = ALIGNMENT_POLICY_VERSION,
    *,
    job: dict | None = None,
) -> dict:
    """Read the stored mention and its generated-alignment ledger state."""
    active_job = _effective_job(job)
    database_path = active_job.get("_database_path") if active_job else None
    if active_job and not database_path:
        raise GeneratedAlignmentConflict("persisted job database path is missing")
    conn = get_connection(database_path)
    try:
        if active_job:
            # Keep the owner fence and both reads on one short, consistent
            # snapshot; embedding and alignment work happens after this closes.
            conn.execute("BEGIN DEFERRED")
            from app.memory.repos.generation_phase_repo import assert_job_owner

            assert_job_owner(conn, active_job, graph_id=graph_id, require_core=True)
        node = conn.execute(
            """SELECT id, graph_id, label, note, concept_id
               FROM graph_nodes WHERE id = ? AND graph_id = ?""",
            (node_id, graph_id),
        ).fetchone()
        if node is None:
            raise GeneratedAlignmentConflict("concept mention is no longer in the source graph")
        ledger = conn.execute(
            """SELECT semantic_sha256, concept_id, new_concept, applied_at
               FROM generation_alignment_mentions
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?""",
            (graph_id, node_id, policy_version),
        ).fetchone()
        result = dict(node)
        if ledger is not None:
            result["ledger"] = dict(ledger)
            if ledger["concept_id"] is None:
                if node["concept_id"] is not None:
                    raise GeneratedAlignmentConflict(
                        "previously aligned concept was deleted but the mention was rebound"
                    )
                result["status"] = "concept_deleted"
            elif node["concept_id"] != ledger["concept_id"]:
                raise GeneratedAlignmentConflict(
                    "stored mention binding differs from its generated-alignment ledger"
                )
            else:
                result["status"] = "already_applied"
        elif node["concept_id"]:
            result["status"] = "legacy_binding"
        else:
            semantic_sha = _semantic_sha256(str(node["label"] or "").strip(), node["note"] or "")
            rejected = conn.execute(
                """SELECT id FROM concept_alignment_reviews
                   WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                     AND semantic_sha256 = ? AND state = 'rejected'
                   ORDER BY updated_at DESC, id DESC LIMIT 1""",
                (graph_id, node_id, policy_version, semantic_sha),
            ).fetchone()
            if rejected is not None:
                result["status"] = "review_rejected"
                result["review_id"] = rejected["id"]
            else:
                active_review = conn.execute(
                    """SELECT id, state, candidate_ids_json, reason, semantic_sha256
                       FROM concept_alignment_reviews
                       WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                         AND semantic_sha256 = ? AND state IN ('pending', 'needs_refresh')
                       ORDER BY CASE state WHEN 'pending' THEN 0 ELSE 1 END,
                                created_at ASC, id ASC LIMIT 1""",
                    (graph_id, node_id, policy_version, semantic_sha),
                ).fetchone()
                if active_review is None:
                    result["status"] = "unbound"
                else:
                    result["status"] = (
                        "review_pending" if active_review["state"] == "pending"
                        else "review_needs_refresh"
                    )
                    result["review_id"] = active_review["id"]
                    result["candidate_ids"] = json.loads(active_review["candidate_ids_json"])
                    result["review_reason"] = active_review["reason"]
                    result["review_semantic_sha256"] = active_review["semantic_sha256"]
        return result
    finally:
        conn.close()


def ensure_generated_alignment(
    *,
    graph_id: str,
    node_id: str,
    expected_label: str,
    expected_note: str,
    candidate_concept_id: str | None,
    summary: str,
    embedding: list[float] | None,
    policy_version: str = ALIGNMENT_POLICY_VERSION,
    job: dict | None = None,
    conn=None,
    expected_candidate_snapshot: dict | None = None,
    preserve_embedding: bool = False,
    allow_pending_review_id: str | None = None,
    embedding_space: str | None = None,
    embedding_text_sha256: str | None = None,
    distinct_meaning: bool = False,
) -> dict:
    """Bind a generated mention, its alias, count and audit row atomically.

    ``candidate_concept_id=None`` is create-only: if an alias/canonical match
    appeared after candidate lookup, the write fails closed. A supplied connection remains
    caller-owned and must be inside the surrounding write transaction. The
    optional ``preserve_embedding`` mode is reserved for human review decisions
    that bind an existing candidate without producing a new vector.
    """
    expected_note = expected_note or ""
    if type(distinct_meaning) is not bool:
        raise ValueError("distinct_meaning must be a boolean")
    if distinct_meaning and (
        conn is None or allow_pending_review_id is None or job is not None
        or candidate_concept_id is not None or preserve_embedding or not summary.strip()
    ):
        raise ValueError("independent meaning requires an explicit transactional pending review")
    if preserve_embedding and candidate_concept_id is None:
        raise ValueError("preserve_embedding requires an existing candidate ID")
    if preserve_embedding and (embedding_space is not None or embedding_text_sha256 is not None):
        raise ValueError("preserved embeddings cannot receive replacement identity metadata")
    if (embedding_space is None) != (embedding_text_sha256 is None):
        raise ValueError("embedding space and representation hash must be supplied together")
    if embedding_space is not None:
        if not _valid_embedding_space_identity(embedding_space):
            raise ValueError("embedding space identity is invalid")
        if (
            not isinstance(embedding_text_sha256, str)
            or len(embedding_text_sha256) != 64
            or any(char not in "0123456789abcdef" for char in embedding_text_sha256)
        ):
            raise ValueError("embedding representation hash is invalid")
        if not embedding:
            raise ValueError("identified embeddings must contain a vector")
    semantic_sha = _semantic_sha256(expected_label.strip(), expected_note)
    encoded_embedding = None if preserve_embedding else encode_embedding(embedding or [])
    with _generated_write(conn, job=job, graph_id=graph_id) as tx:
        node = tx.execute(
            """SELECT label, note, concept_id FROM graph_nodes
               WHERE id = ? AND graph_id = ?""",
            (node_id, graph_id),
        ).fetchone()
        if node is None:
            raise GeneratedAlignmentConflict("concept mention is no longer in the source graph")
        if node["label"] != expected_label or (node["note"] or "") != expected_note:
            raise GeneratedAlignmentConflict("concept mention label or note changed after candidate selection")

        ledger = tx.execute(
            """SELECT semantic_sha256, concept_id, new_concept
               FROM generation_alignment_mentions
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?""",
            (graph_id, node_id, policy_version),
        ).fetchone()
        if ledger is not None:
            if ledger["semantic_sha256"] != semantic_sha:
                raise GeneratedAlignmentConflict("an applied mention changed semantic inputs")
            if ledger["concept_id"] is None:
                if node["concept_id"] is not None:
                    raise GeneratedAlignmentConflict("deleted concept mention has an unexpected binding")
                return {"status": "concept_deleted", "concept_id": None, "created": False}
            if node["concept_id"] != ledger["concept_id"]:
                raise GeneratedAlignmentConflict("mention binding differs from its alignment ledger")
            row = tx.execute(
                "SELECT mention_count FROM concepts WHERE id = ?", (ledger["concept_id"],)
            ).fetchone()
            return {
                "status": "already_applied",
                "concept_id": ledger["concept_id"],
                "new_concept": bool(ledger["new_concept"]),
                "mention_count": int(row["mention_count"] or 0) if row else None,
                "created": False,
            }

        # A binding predating the ledger is intentionally left untouched. Its
        # historical count and applied policy cannot be reconstructed safely.
        if node["concept_id"]:
            concept = tx.execute(
                "SELECT id, mention_count FROM concepts WHERE id = ?", (node["concept_id"],)
            ).fetchone()
            if concept is None:
                raise GeneratedAlignmentConflict("legacy mention points to a missing concept")
            return {
                "status": "legacy_binding",
                "concept_id": concept["id"],
                "new_concept": False,
                "mention_count": int(concept["mention_count"] or 0),
                "created": False,
            }

        rejected = tx.execute(
            """SELECT id FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                 AND semantic_sha256 = ? AND state = 'rejected'
               ORDER BY updated_at DESC, id DESC LIMIT 1""",
            (graph_id, node_id, policy_version, semantic_sha),
        ).fetchone()
        if rejected is not None:
            return {
                "status": "already_rejected",
                "review_id": rejected["id"],
                "concept_id": None,
                "created": False,
            }

        active_reviews = tx.execute(
            """SELECT id, state, candidate_ids_json, reason
               FROM concept_alignment_reviews
               WHERE graph_id = ? AND node_id = ? AND policy_version = ?
                 AND semantic_sha256 = ? AND state IN ('pending', 'needs_refresh')
               ORDER BY CASE state WHEN 'pending' THEN 0 ELSE 1 END,
                        created_at ASC, id ASC""",
            (graph_id, node_id, policy_version, semantic_sha),
        ).fetchall()
        if allow_pending_review_id is not None:
            allowed_review = next((
                row for row in active_reviews
                if row["id"] == allow_pending_review_id and row["state"] == "pending"
            ), None)
            if allowed_review is None:
                raise GeneratedAlignmentConflict("the pending review is no longer actionable")
            if distinct_meaning and (
                len(json.loads(allowed_review["candidate_ids_json"])) >= 51
                or "overflow" in str(allowed_review["reason"])
            ):
                raise GeneratedAlignmentConflict("overflow candidates cannot authorize an independent meaning")
        elif active_reviews:
            active = active_reviews[0]
            return {
                "status": "already_pending" if active["state"] == "pending" else "needs_refresh",
                "review_id": active["id"],
                "candidate_ids": json.loads(active["candidate_ids_json"]),
                "reason": active["reason"],
                "semantic_sha256": semantic_sha,
                "concept_id": None,
                "created": False,
            }

        if candidate_concept_id is None and expected_candidate_snapshot is not None:
            raise GeneratedAlignmentConflict(
                "candidate snapshot requires an explicit matched concept ID"
            )

        created = False
        if candidate_concept_id is None:
            existing = tx.execute(
                """SELECT c.id FROM concepts c
                   WHERE c.canonical_label = ? COLLATE NOCASE
                      OR EXISTS (
                           SELECT 1 FROM concept_aliases a
                           WHERE a.concept_id = c.id AND a.alias = ? COLLATE NOCASE
                      ) LIMIT 1""",
                (expected_label.strip(), expected_label.strip()),
            ).fetchone()
            if existing and not distinct_meaning:
                raise GeneratedAlignmentConflict(
                    "an alias candidate appeared after lookup; an explicit candidate ID is required"
                )
            concept_id = uuid.uuid4().hex[:12]
            if embedding_space is not None and embedding_text_sha256 != concept_representation_sha256(
                expected_label.strip(), summary
            ):
                raise GeneratedAlignmentConflict("new concept embedding does not match its stored representation")
            tx.execute(
                """INSERT INTO concepts
                   (id, canonical_label, summary, domain_id, embedding,
                    embedding_space, embedding_text_sha256, mention_count)
                   VALUES (?, ?, ?, NULL, ?, ?, ?, 1)""",
                (
                    concept_id, expected_label.strip(), summary, encoded_embedding,
                    embedding_space, embedding_text_sha256,
                ),
            )
            created = True
        else:
            concept_id = candidate_concept_id
            concept = tx.execute(
                """SELECT id, canonical_label, summary, domain_id,
                          embedding_space, embedding_text_sha256
                   FROM concepts WHERE id = ?""",
                (concept_id,),
            ).fetchone()
            if concept is None:
                raise GeneratedAlignmentConflict("matched concept was deleted before binding")
            if expected_candidate_snapshot is not None:
                required_fields = ("canonical_label", "summary", "domain_id")
                if not isinstance(expected_candidate_snapshot, dict) or any(
                    field not in expected_candidate_snapshot for field in required_fields
                ):
                    raise GeneratedAlignmentConflict(
                        "matched concept snapshot must include canonical_label, summary, and domain_id"
                    )
                changed_fields = [
                    field for field in required_fields
                    if expected_candidate_snapshot[field] != concept[field]
                ]
                for field in ("embedding_space", "embedding_text_sha256"):
                    if field in expected_candidate_snapshot and expected_candidate_snapshot[field] != concept[field]:
                        changed_fields.append(field)
                snapshot_id = expected_candidate_snapshot.get("concept_id")
                if snapshot_id is not None and str(snapshot_id) != concept_id:
                    changed_fields.append("concept_id")
                if changed_fields:
                    raise GeneratedAlignmentConflict(
                        "matched concept representation changed after candidate selection: "
                        + ", ".join(changed_fields)
                    )

        if not created:
            concept = tx.execute(
                "SELECT canonical_label, summary FROM concepts WHERE id = ?", (concept_id,)
            ).fetchone()
            if concept is None:
                raise GeneratedAlignmentConflict("matched concept disappeared during binding")
            prior_summary = concept["summary"] or ""
            merged_summary = merge_concept_summary(prior_summary, expected_note)
            if embedding_space is not None and embedding_text_sha256 != concept_representation_sha256(
                concept["canonical_label"], merged_summary
            ):
                raise GeneratedAlignmentConflict("reinforced concept embedding does not match its merged summary")
            if preserve_embedding:
                tx.execute(
                    """UPDATE concepts SET summary = ?,
                           mention_count = COALESCE(mention_count, 0) + 1,
                           updated_at = CURRENT_TIMESTAMP WHERE id = ?""",
                    (merged_summary, concept_id),
                )
            elif embedding is None:
                if merged_summary != prior_summary:
                    # Keep historical bytes for recovery, but clear identity so
                    # they cannot describe the changed summary as semantic vectors.
                    tx.execute(
                        """UPDATE concepts SET summary = ?, embedding_space = NULL,
                               embedding_text_sha256 = NULL,
                               mention_count = COALESCE(mention_count, 0) + 1,
                               updated_at = CURRENT_TIMESTAMP WHERE id = ?""",
                        (merged_summary, concept_id),
                    )
                else:
                    tx.execute(
                        """UPDATE concepts SET mention_count = COALESCE(mention_count, 0) + 1,
                               updated_at = CURRENT_TIMESTAMP WHERE id = ?""",
                        (concept_id,),
                    )
            else:
                tx.execute(
                    """UPDATE concepts SET summary = ?, embedding = ?,
                           embedding_space = ?, embedding_text_sha256 = ?,
                           mention_count = COALESCE(mention_count, 0) + 1,
                           updated_at = CURRENT_TIMESTAMP WHERE id = ?""",
                    (
                        merged_summary, encoded_embedding, embedding_space,
                        embedding_text_sha256, concept_id,
                    ),
                )

        alias = expected_label.strip()
        tx.execute(
            """INSERT OR IGNORE INTO concept_aliases (id, concept_id, alias)
               VALUES (?, ?, ?)""",
            (uuid.uuid4().hex[:12], concept_id, alias),
        )
        cursor = tx.execute(
            """UPDATE graph_nodes SET concept_id = ?
               WHERE id = ? AND graph_id = ? AND concept_id IS NULL""",
            (concept_id, node_id, graph_id),
        )
        if cursor.rowcount != 1:
            raise GeneratedAlignmentConflict("mention binding changed while the candidate was being applied")
        tx.execute(
            """INSERT INTO generation_alignment_mentions
               (graph_id, node_id, policy_version, semantic_sha256, concept_id, new_concept)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (graph_id, node_id, policy_version, semantic_sha, concept_id, int(created)),
        )
        current = tx.execute(
            "SELECT mention_count FROM concepts WHERE id = ?", (concept_id,)
        ).fetchone()
        _supersede_stale_alignment_reviews(
            tx,
            graph_id=graph_id,
            node_id=node_id,
            policy_version=policy_version,
            current_semantic_sha256=semantic_sha,
        )
        return {
            "status": "created" if created else "reinforced",
            "concept_id": concept_id,
            "new_concept": created,
            "mention_count": int(current["mention_count"] or 0),
            "created": True,
        }


def create_concept(
    canonical_label: str,
    summary: str = "",
    embedding: list[float] | None = None,
    domain_id: str | None = None,
    concept_id: str | None = None,
    embedding_space: str | None = None,
    embedding_text_sha256: str | None = None,
    *,
    distinct_meaning: bool = False,
) -> str:
    """Create by ID; name reuse requires a unique, verified definition.

    ``distinct_meaning`` is an explicit caller decision, never an inference
    from a differing definition. User-facing callers must obtain that intent
    through the protected review workflow before requesting a separate ID.
    """
    label = (canonical_label or "").strip()
    if not label:
        raise ValueError("concept label cannot be empty")
    summary = str(summary or "")
    if type(distinct_meaning) is not bool:
        raise ValueError("distinct_meaning must be a boolean")
    if distinct_meaning and not summary.strip():
        raise ValueError("an independent meaning requires a non-empty definition")
    if concept_id is not None and (not isinstance(concept_id, str) or not concept_id.strip()):
        raise ValueError("explicit concept ID cannot be empty")
    if (embedding_space is None) != (embedding_text_sha256 is None):
        raise ValueError("embedding space and representation hash must be supplied together")
    if embedding_space is not None:
        if not _valid_embedding_space_identity(embedding_space):
            raise ValueError("embedding space identity is invalid")
        if (
            not isinstance(embedding_text_sha256, str)
            or len(embedding_text_sha256) != 64
            or any(char not in "0123456789abcdef" for char in embedding_text_sha256)
        ):
            raise ValueError("embedding representation hash is invalid")
        if not embedding or embedding_text_sha256 != concept_representation_sha256(label, summary):
            raise ValueError("identified embedding does not match the concept representation")
    conn = get_connection()
    try:
        conn.execute("BEGIN IMMEDIATE")
        if concept_id is not None:
            existing = conn.execute("SELECT * FROM concepts WHERE id = ?", (concept_id,)).fetchone()
            if existing is not None:
                if (
                    existing["canonical_label"] != label
                    or str(existing["summary"] or "") != summary
                    or existing["domain_id"] != domain_id
                ):
                    raise GeneratedAlignmentConflict("the explicit concept ID has a different payload")
                return existing["id"]
        if not distinct_meaning:
            candidates = conn.execute(
                """SELECT c.id, c.summary FROM concepts c
                   WHERE c.canonical_label = ? COLLATE NOCASE
                      OR EXISTS (
                           SELECT 1 FROM concept_aliases a
                           WHERE a.concept_id = c.id AND a.alias = ? COLLATE NOCASE
                      )
                   ORDER BY c.id LIMIT 2""",
                (label, label),
            ).fetchall()
            if candidates:
                definition = " ".join(summary.split())
                if (
                    concept_id is None and len(candidates) == 1 and definition
                    and definition == " ".join(str(candidates[0]["summary"] or "").split())
                ):
                    return candidates[0]["id"]
                raise GeneratedAlignmentConflict(
                    "name or alias reuse requires an explicit concept ID or reviewed independent meaning"
                )
        concept_id = concept_id or uuid.uuid4().hex[:12]
        conn.execute(
            """INSERT INTO concepts
               (id, canonical_label, summary, domain_id, embedding,
                embedding_space, embedding_text_sha256, mention_count)
               VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
            (
                concept_id, label, summary, domain_id,
                encode_embedding(embedding or []),
                embedding_space, embedding_text_sha256,
            ),
        )
        conn.execute(
            "INSERT OR IGNORE INTO concept_aliases (id, concept_id, alias) VALUES (?, ?, ?)",
            (uuid.uuid4().hex[:12], concept_id, label),
        )
        conn.commit()
        return concept_id
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def find_concept_by_alias(alias: str) -> dict | None:
    """Return a single unambiguous match; never rank identities by frequency."""
    alias = (alias or "").strip()
    if not alias:
        return None
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT c.* FROM concepts c
               WHERE c.canonical_label = ? COLLATE NOCASE
                  OR EXISTS (
                       SELECT 1 FROM concept_aliases a
                       WHERE a.concept_id = c.id AND a.alias = ? COLLATE NOCASE
                  )
               ORDER BY c.id LIMIT 2""",
            (alias, alias),
        ).fetchall()
        if len(rows) > 1:
            raise GeneratedAlignmentConflict("ambiguous concept alias; select a stable concept ID")
        return dict(rows[0]) if rows else None
    finally:
        conn.close()


def list_concepts(limit: int = 10000, include_embedding: bool = False) -> list[dict]:
    columns = "*" if include_embedding else (
        "id, canonical_label, summary, domain_id, mention_count, created_at, updated_at"
    )
    conn = get_connection()
    try:
        rows = conn.execute(
            f"SELECT {columns} FROM concepts ORDER BY mention_count DESC, updated_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def iter_concept_embedding_candidates(batch_size: int = 256):
    """Iterate the complete concept table through one bounded cursor snapshot."""
    try:
        page_size = int(batch_size)
    except (TypeError, ValueError) as exc:
        raise ValueError("concept candidate batch_size must be an integer") from exc
    if page_size < 1:
        raise ValueError("concept candidate batch_size must be positive")
    conn = get_connection()
    cursor = None
    try:
        cursor = conn.execute(
            """SELECT id, canonical_label, summary, domain_id, embedding,
                      embedding_space, embedding_text_sha256, mention_count,
                      created_at, updated_at
               FROM concepts ORDER BY id ASC"""
        )
        while True:
            rows = cursor.fetchmany(page_size)
            if not rows:
                break
            for row in rows:
                yield dict(row)
    finally:
        if cursor is not None:
            cursor.close()
        conn.close()


def search_concepts(query: str, limit: int = 20) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT c.id, c.canonical_label, c.summary, c.mention_count,
                      c.created_at
               FROM concepts c
               LEFT JOIN concept_aliases a ON a.concept_id = c.id
               WHERE c.canonical_label LIKE ? OR c.summary LIKE ? OR a.alias LIKE ?
               GROUP BY c.id
               ORDER BY c.mention_count DESC LIMIT ?""",
            (f"%{query}%", f"%{query}%", f"%{query}%", limit),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def link_concept_texts(concept_ids: set[str]) -> dict[str, tuple[str, str]]:
    """Load only the fields hashed by cross-graph candidate preparation."""
    if not concept_ids:
        return {}
    ids = sorted(concept_ids)
    result = {}
    conn = get_connection()
    try:
        for start in range(0, len(ids), 400):
            batch = ids[start:start + 400]
            placeholders = ",".join("?" for _ in batch)
            rows = conn.execute(
                f"SELECT id, canonical_label, summary FROM concepts WHERE id IN ({placeholders})",
                batch,
            )
            for row in rows:
                result[row["id"]] = (row["canonical_label"] or "", row["summary"] or "")
    finally:
        conn.close()
    return result


def get_concept(concept_id: str, *, conn=None, current_only: bool = False) -> dict | None:
    owns_connection = conn is None
    if owns_connection:
        conn = get_connection()
    try:
        table = "galaxy_current_concepts" if current_only else "concepts"
        row = conn.execute(f"SELECT * FROM {table} WHERE id = ?", (concept_id,)).fetchone()
        if not row:
            return None
        concept = dict(row)
        aliases = conn.execute(
            "SELECT alias FROM concept_aliases WHERE concept_id = ? ORDER BY alias",
            (concept_id,),
        ).fetchall()
        concept["aliases"] = [a["alias"] for a in aliases]
        return concept
    finally:
        if owns_connection:
            conn.close()


def update_concept(concept_id: str, **kwargs) -> bool:
    allowed = {
        "canonical_label", "summary", "domain_id", "embedding", "mention_count",
        "embedding_space", "embedding_text_sha256",
    }
    updates = {k: v for k, v in kwargs.items() if k in allowed}
    if not updates:
        return False
    conn = get_connection()
    try:
        if "embedding" in updates:
            if updates["embedding"] is None:
                if updates.get("embedding_space") is not None or updates.get("embedding_text_sha256") is not None:
                    raise ValueError("embedding identity metadata requires a non-empty vector")
                updates["embedding_space"] = None
                updates["embedding_text_sha256"] = None
            elif not updates["embedding"]:
                if updates.get("embedding_space") is not None or updates.get("embedding_text_sha256") is not None:
                    raise ValueError("embedding identity metadata requires a non-empty vector")
                updates["embedding"] = encode_embedding([])
                updates["embedding_space"] = None
                updates["embedding_text_sha256"] = None
            else:
                updates["embedding"] = encode_embedding(updates["embedding"])
            space = updates.get("embedding_space")
            representation_sha = updates.get("embedding_text_sha256")
            if space is None and representation_sha is None:
                updates["embedding_space"] = None
                updates["embedding_text_sha256"] = None
            else:
                if (
                    not _valid_embedding_space_identity(space)
                    or not isinstance(representation_sha, str)
                    or len(representation_sha) != 64
                    or any(char not in "0123456789abcdef" for char in representation_sha)
                    or not kwargs.get("embedding")
                ):
                    raise ValueError("embedding identity metadata is invalid")
                current = conn.execute(
                    "SELECT canonical_label, summary FROM concepts WHERE id = ?", (concept_id,)
                ).fetchone()
                if current is None:
                    return False
                canonical_label = updates.get("canonical_label", current["canonical_label"])
                summary = updates.get("summary", current["summary"])
                if representation_sha != concept_representation_sha256(canonical_label, summary):
                    raise ValueError("embedding identity does not match the updated concept representation")
        elif "embedding_space" in updates or "embedding_text_sha256" in updates:
            raise ValueError("embedding identity metadata requires an embedding update")
        updates["updated_at"] = datetime.now().isoformat()
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        conn.execute(
            f"UPDATE concepts SET {set_clause} WHERE id = ?",
            (*updates.values(), concept_id),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def add_concept_alias(concept_id: str, alias: str) -> str:
    alias = (alias or "").strip()
    alias_id = uuid.uuid4().hex[:12]
    conn = get_connection()
    try:
        conn.execute(
            "INSERT OR IGNORE INTO concept_aliases (id, concept_id, alias) VALUES (?, ?, ?)",
            (alias_id, concept_id, alias),
        )
        conn.commit()
        return alias_id
    finally:
        conn.close()


def delete_concept(concept_id: str) -> bool:
    conn = get_connection()
    try:
        conn.execute(
            "UPDATE graph_nodes SET concept_id = NULL WHERE concept_id = ?",
            (concept_id,),
        )
        conn.execute("DELETE FROM concept_aliases WHERE concept_id = ?", (concept_id,))
        conn.execute(
            "DELETE FROM concept_links WHERE from_concept = ? OR to_concept = ?",
            (concept_id, concept_id),
        )
        conn.execute("DELETE FROM review_history WHERE concept_id = ?", (concept_id,))
        conn.execute("DELETE FROM concepts WHERE id = ?", (concept_id,))
        conn.commit()
        return True
    finally:
        conn.close()


def get_concepts_for_graph(graph_id: str) -> list[dict]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT DISTINCT c.*, g.title AS source_graph_title
               FROM graph_nodes n
               JOIN concepts c ON c.id = n.concept_id
               JOIN knowledge_graphs g ON g.id = n.graph_id
               WHERE n.graph_id = ?""",
            (graph_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def list_concept_mentions(concept_id: str, limit: int = 100, *, conn=None) -> list[dict]:
    owns_connection = conn is None
    if owns_connection:
        conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT n.id AS node_id, n.label, n.note, n.graph_id,
                      g.title AS graph_title, g.source_name,
                      g.source_id, g.source_version_id
               FROM graph_nodes n
               JOIN knowledge_graphs g ON g.id = n.graph_id
               LEFT JOIN source_documents d ON d.id = g.source_id
               WHERE n.concept_id = ? AND g.archived_at IS NULL
                 AND (d.id IS NULL OR EXISTS (SELECT 1 FROM galaxy_current_graphs cg WHERE cg.id = g.id))
               ORDER BY n.created_at DESC LIMIT ?""",
            (concept_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        if owns_connection:
            conn.close()


def count_concepts_created_since(days: int = 7) -> int:
    conn = get_connection()
    try:
        row = conn.execute(
            """SELECT COUNT(*) AS count FROM concepts
               WHERE created_at >= datetime('now', ?)""",
            (f"-{days} days",),
        ).fetchone()
        return int(row["count"])
    finally:
        conn.close()


def list_concept_creation_activity(days: int = 7) -> list[dict]:
    """Return daily concept creation counts for a bounded report window."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """SELECT date(created_at) AS day, COUNT(*) AS count
               FROM concepts
               WHERE created_at >= datetime('now', ?)
               GROUP BY date(created_at)
               ORDER BY day ASC""",
            (f"-{days} days",),
        ).fetchall()
        return [{"date": row["day"], "count": int(row["count"])} for row in rows]
    finally:
        conn.close()
