"""Multi-mode review sessions and daily review brief."""

import random
import re
import uuid
from datetime import date, datetime

from app.memory import repository
from app.services.llm import invoke_structured

_sessions: dict[str, dict] = {}
_MODES = ("flashcard", "graph_recall", "matching", "feynman", "socratic", "cross_doc")
_SOCRATIC_NEIGHBOR_LIMIT = 3
_SOCRATIC_CONTEXT_CHARS = 160
_CROSS_DOC_CONTEXT_CHARS = 160

_RST_SPLIT_RE = re.compile(r"\s+[*=~^#-]{3,}(?:\s+|$)")
_RELATION_CN = {
    "contains": "包含",
    "includes": "包含",
    "part_of": "属于",
    "depends_on": "依赖",
    "requires": "依赖",
    "prerequisite": "前置依赖",
    "causes": "导致",
    "leads_to": "推导出",
    "contrast": "对比",
    "contrasts": "对比",
    "extends": "扩展",
    "implements": "实现",
    "instance_of": "实例化",
    "example_of": "举例说明",
    "related": "关联",
}


def _clean_review_title(raw: str | None) -> str:
    text = str(raw or "").strip()
    if not text:
        return ""
    head = _RST_SPLIT_RE.split(text, maxsplit=1)[0].strip()
    cleaned = re.sub(r"^#{1,6}\s+", "", head or text).strip()
    return cleaned or text


def _clean_review_prose(raw: str | None) -> str:
    text = str(raw or "").replace("\r\n", "\n").strip()
    if not text:
        return ""
    text = re.sub(r"^[ \t]*[*=~^]{4,}[ \t]*$", "", text, flags=re.MULTILINE)
    text = re.sub(r"\s+---\s+", " — ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _relation_label_cn(rel: str | None) -> str:
    raw = str(rel or "related").strip()
    return _RELATION_CN.get(raw.lower(), raw or "关联")


def _trim_clue(text: str, limit: int = 110) -> str:
    clean = _clean_review_prose(text)
    if len(clean) <= limit:
        return clean
    cut = clean[:limit]
    for sep in ("。", "；", "，", "、", ";", ".", " "):
        idx = cut.rfind(sep)
        if idx >= int(limit * 0.55):
            return cut[:idx].rstrip("，、; ") + "…"
    return cut.rstrip() + "…"


def _mask_label_in_hint(text: str, label: str) -> str:
    clean = _clean_review_prose(text)
    target = (label or "").strip()
    if target and len(target) >= 2:
        clean = re.sub(re.escape(target), "____", clean, flags=re.IGNORECASE)
    return _trim_clue(clean, 90)


def _is_question_framing_node(label: str | None, node_type: str | None = None) -> bool:
    if str(node_type or "").strip().lower() == "question":
        return True
    text = str(label or "").strip()
    return bool(text) and (
        text.endswith("回答什么")
        or text.endswith("解决什么问题")
        or text.endswith("是什么？")
        or text.endswith("?")
        or text.endswith("？")
    )


def _intra_graph_neighbors_for_concept(concept_id: str, limit: int = 5) -> list[dict]:
    """Read non-rejected intra-graph relations mapped to concept identities."""
    if not concept_id:
        return []
    try:
        from app.memory.database import get_connection
        from app.memory.repos.galaxy_snapshot_repo import fetch_derived_graph_relation_links

        conn = get_connection()
        try:
            derived = fetch_derived_graph_relation_links(conn, existing_pairs=set(), limit=2000)
        finally:
            conn.close()
    except Exception:
        return []

    neighbors: list[dict] = []
    seen: set[str] = set()
    for link in derived:
        if link["from_concept"] == concept_id:
            other_id = link["to_concept"]
            direction = "out"
        elif link["to_concept"] == concept_id:
            other_id = link["from_concept"]
            direction = "in"
        else:
            continue
        if other_id == concept_id or other_id in seen:
            continue
        other = repository.get_concept(other_id)
        if not other:
            continue
        seen.add(other_id)
        neighbors.append({
            "concept_id": other_id,
            "canonical_label": other["canonical_label"],
            "summary": _clean_review_prose(other.get("summary") or ""),
            "relation_id": link["id"],
            "relation_type": link.get("relation_type") or "related",
            "relation_status": link.get("status") or "pending",
            "direction": direction,
            "evidence": _clean_review_prose(link.get("evidence") or ""),
        })
        if len(neighbors) >= limit:
            break
    return neighbors


def _concept_rich_context(concept_id: str | None, fallback_label: str = "") -> dict:
    """Gather rich grounded context (summary, note, evidence, source title, neighbors)."""
    concept = repository.get_concept(concept_id) if concept_id else None
    mentions = repository.list_concept_mentions(concept_id, limit=5) if concept_id else []
    best_mention = next((m for m in mentions if str(m.get("note") or "").strip()), mentions[0] if mentions else None)

    summary = _clean_review_prose(
        (concept.get("summary") if concept else "")
        or (best_mention.get("note") if best_mention else "")
    )
    evidence = _clean_review_prose(best_mention.get("evidence") if best_mention else "")
    graph_title = _clean_review_title(best_mention.get("graph_title") if best_mention else "")
    node_type = str(best_mention.get("node_type") or "concept") if best_mention else "concept"

    neighbors: list[dict] = []
    seen_ids: set[str] = set()
    if concept_id:
        for link in repository.list_concept_links_for_concept(concept_id):
            if link.get("status") == "rejected":
                continue
            if link["from_concept"] == concept_id:
                other_id, direction = link["to_concept"], "out"
            elif link["to_concept"] == concept_id:
                other_id, direction = link["from_concept"], "in"
            else:
                continue
            if other_id == concept_id or other_id in seen_ids:
                continue
            other = repository.get_concept(other_id)
            if not other:
                continue
            seen_ids.add(other_id)
            neighbors.append({
                "concept_id": other_id,
                "canonical_label": other["canonical_label"],
                "summary": _clean_review_prose(other.get("summary") or ""),
                "relation_id": link["id"],
                "relation_type": link.get("relation_type") or "related",
                "relation_status": link.get("status") or "pending",
                "direction": direction,
            })
            if len(neighbors) >= 4:
                break
        if len(neighbors) < 4:
            for extra in _intra_graph_neighbors_for_concept(concept_id, limit=4):
                if extra["concept_id"] in seen_ids:
                    continue
                seen_ids.add(extra["concept_id"])
                neighbors.append(extra)
                if len(neighbors) >= 4:
                    break

    return {
        "label": (concept.get("canonical_label") if concept else "") or fallback_label,
        "summary": summary,
        "evidence": evidence,
        "graph_title": graph_title,
        "node_type": node_type,
        "neighbors": neighbors,
        "mentions": mentions,
    }


def _build_grounded_prompt(mode: str, label: str, ctx: dict) -> str:
    """Build a specific, source-grounded review question instead of generic boilerplate."""
    title = ctx.get("graph_title") or ""
    prefix = f"结合《{title}》：" if title else ""
    neighbors = ctx.get("neighbors") or []
    first = neighbors[0] if neighbors else None
    second = neighbors[1] if len(neighbors) > 1 else None

    if mode == "feynman":
        if first:
            rel = _relation_label_cn(first.get("relation_type"))
            if first.get("direction") == "out":
                return f"{prefix}用自己的话讲清「{label}」的核心机制，并说明它为什么会{rel}「{first['canonical_label']}」？"
            return f"{prefix}用自己的话解释「{label}」在「{first['canonical_label']}」（{rel}关系）中承担什么作用？请举一个具体例子。"
        return f"{prefix}不用照搬术语，向没读过原文的人讲清「{label}」解决的核心问题、适用边界与一个例子。"

    if mode == "flashcard":
        if first and second:
            rel1 = _relation_label_cn(first.get("relation_type"))
            return f"{prefix}回想「{label}」的定义与核心特征，以及它与「{first['canonical_label']}」（{rel1}）、「{second['canonical_label']}」之间的区分。"
        if first:
            rel1 = _relation_label_cn(first.get("relation_type"))
            if first.get("direction") == "out":
                return f"{prefix}「{label}」的核心含义是什么？它如何{rel1}「{first['canonical_label']}」？"
            return f"{prefix}「{label}」具体指什么？它与「{first['canonical_label']}」之间是什么{rel1}关系？"
        return f"{prefix}回想「{label}」的核心定义、典型特征与常见使用场景。"

    return f"{prefix}请解释「{label}」的核心含义、适用条件与一个具体例子。"


class ReviewCycleConflict(Exception):
    """A stale review request no longer belongs to the active review cycle."""


def submit_review(review_id: str, rating: int, cycle_id: str | None = None) -> bool:
    """Submit a review, keeping retry compatibility for legacy callers.

    Legacy callers without a cycle key are treated as retries until the card
    becomes due again. Once due, a delayed retry cannot be distinguished from
    an intentional next-cycle rating; new callers should send the cycle key.
    """
    if type(rating) is not int or rating not in (0, 1, 2, 3):
        return False
    if cycle_id is None:
        row = repository.get_review(review_id)
        if not row:
            return False
        if repository.has_review_history(review_id) and not _review_is_due(row):
            return True
        # Freeze the observed cycle before the first transaction so concurrent
        # no-key retries cannot drift onto a new cycle before it becomes due.
        cycle_id = row.get("cycle_id")
    persisted, _ = _submit_review_result(review_id, rating, cycle_id=cycle_id)
    return persisted


def _submit_review_result(
    review_id: str,
    rating: int,
    cycle_id: str | None = None,
) -> tuple[bool, bool]:
    """Return both durable success and whether this call created history."""
    from datetime import datetime

    from app.services.fsrs import schedule_review

    if type(rating) is not int or rating not in (0, 1, 2, 3):
        return False, False
    row = repository.get_review(review_id)
    if not row:
        return False, False
    requested_cycle = cycle_id or row.get("cycle_id")
    if not requested_cycle:
        raise ReviewCycleConflict("复习周期已变化，请刷新复习队列后重试")
    # A retry is successful only for the exact cycle it originally submitted.
    # A later cycle has a different identity and may be rated independently.
    if repository.has_review_cycle_history(review_id, requested_cycle):
        return True, False
    if row.get("cycle_id") != requested_cycle:
        raise ReviewCycleConflict("复习周期已变化，请刷新复习队列后重试")
    now = datetime.now()
    scheduled = schedule_review(
        {
            "repetitions": row["repetitions"],
            "interval_days": row["interval_days"],
            "ease_factor": row["ease_factor"],
            "difficulty": row["difficulty"],
            "stability": row["stability"],
            "last_reviewed_at": row["last_reviewed_at"],
            "lapses": row["lapses"] if "lapses" in row else 0,
        },
        rating,
        now=now,
    )
    next_cycle_id = uuid.uuid4().hex
    persisted, recorded = repository.apply_review_once(
        review_id,
        requested_cycle,
        next_cycle_id,
        row.get("concept_id"),
        rating,
        scheduled,
    )
    if not persisted:
        # Another request may have completed the same cycle after the reads
        # above. Only that same-cycle history is a successful idempotent replay.
        if repository.has_review_cycle_history(review_id, requested_cycle):
            return True, False
        raise ReviewCycleConflict("复习周期已变化，请刷新复习队列后重试")
    return True, recorded


def create_review_session(
    mode: str | None = None,
    count: int = 8,
    graph_id: str | None = None,
    llm=None,
) -> dict:
    mode = mode if mode in _MODES else None
    due = repository.get_due_review(limit=max(count, 20))
    if not due:
        due = _due_from_concepts(count)
    if mode is None:
        seed = (due[0].get("id") or "session") if due else "session"
        mode = _MODES[sum(ord(c) for c in seed) % len(_MODES)]

    items = _build_items(mode, due, count, graph_id, llm=llm)
    if not items:
        items = _build_items("flashcard", due, count, graph_id, llm=llm)
    _freeze_review_cycles(items)
    session_id = uuid.uuid4().hex[:12]
    session = {
        "id": session_id,
        "mode": mode,
        "created_at": datetime.now().isoformat(),
        "items": items,
    }
    _sessions[session_id] = session
    repository.save_review_session(session)
    return session


def get_session(session_id: str) -> dict | None:
    session = _sessions.get(session_id)
    if session is None:
        session = repository.get_review_session(session_id)
        if session:
            _sessions[session_id] = session
    return session


def submit_session_item(
    session_id: str,
    item_id: str,
    response: dict,
    llm=None,
) -> dict:
    session = get_session(session_id)
    if not session:
        raise ValueError("复习会话不存在")
    item = next((i for i in session["items"] if i["id"] == item_id), None)
    if not item:
        raise ValueError("复习题不存在")
    if item.get("answered"):
        if response.get("rating") is not None and not item.get("persisted"):
            _bind_legacy_review_cycles(session, item)
            repository.save_review_session(session)
            stored_response = item.get("response")
            if not isinstance(stored_response, dict):
                stored_response = {}
            stored_response["rating"] = response.get("rating")
            item["response"] = stored_response
            item.update(_persist_review_targets(item, response.get("rating")))
            result = _session_item_result(session, item, include_new_write=True)
            item["result"] = result
            item["newly_persisted_count"] = 0
            repository.save_review_session(session)
            return result
        return _session_item_result(session, item)
    if _valid_rating(response.get("rating")):
        _bind_legacy_review_cycles(session, item)
        # Persist the fixed cycle identity before the first history write. If
        # the process exits after the transaction commits, a retry can replay
        # the same cycle instead of being rebound to the next one.
        repository.save_review_session(session)
    item["answered"] = True
    item["response"] = response
    evaluation = _evaluate_response(item, response, llm=llm)
    item["feedback"] = evaluation["feedback"]
    item["evaluation"] = evaluation
    item.update(_persist_review_targets(item, response.get("rating")))
    result = _session_item_result(session, item, include_new_write=True)
    item["result"] = result
    item["newly_persisted_count"] = 0
    repository.save_review_session(session)
    return result


def _session_item_result(session: dict, item: dict, include_new_write: bool = False) -> dict:
    result = dict(item.get("result") or {})
    result.update({
        "item_id": item["id"],
        "feedback": item.get("feedback") or "回答已保留。",
        "answer": item.get("answer"),
        "next": _next_item(session, item["id"]),
        "persisted": bool(item.get("persisted")),
        "review_target_count": int(item.get("review_target_count") or 0),
        "review_persisted_count": int(item.get("review_persisted_count") or 0),
        "review_pending_count": int(item.get("review_pending_count") or 0),
        "newly_persisted_count": int(item.get("newly_persisted_count") or 0) if include_new_write else 0,
        "evaluation": item.get("evaluation") or {"method": "self_check", "status": "not_evaluated"},
    })
    return result


def _persist_review_targets(item: dict, rating: object) -> dict:
    targets = _review_targets(item)
    target_ids = list(dict.fromkeys(target["review_id"] for target in targets))
    cycles = {target["review_id"]: target.get("cycle_id") for target in targets}
    persisted_ids = set(item.get("persisted_review_ids") or [])
    newly_persisted = 0
    if type(rating) is int and rating in (0, 1, 2, 3):
        for review_id in target_ids:
            if review_id in persisted_ids:
                continue
            try:
                persisted, recorded = _submit_review_result(
                    review_id, rating, cycle_id=cycles.get(review_id)
                )
            except ReviewCycleConflict:
                raise
            except Exception:
                persisted, recorded = False, False
            if persisted:
                persisted_ids.add(review_id)
                newly_persisted += int(recorded)

    item["persisted_review_ids"] = sorted(persisted_ids.intersection(target_ids))
    pending = len(target_ids) - len(item["persisted_review_ids"])
    return {
        "persisted": bool(target_ids) and pending == 0,
        "review_target_count": len(target_ids),
        "review_persisted_count": len(target_ids) - pending,
        "review_pending_count": pending,
        "newly_persisted_count": newly_persisted,
    }


def _review_targets(item: dict) -> list[dict]:
    raw_targets = item.get("review_targets")
    if isinstance(raw_targets, list):
        return [
            {
                "review_id": target["review_id"],
                "cycle_id": target.get("cycle_id"),
            }
            for target in raw_targets
            if isinstance(target, dict) and isinstance(target.get("review_id"), str) and target["review_id"]
        ]
    review_id = item.get("review_id")
    return [{"review_id": review_id, "cycle_id": item.get("cycle_id")}] if isinstance(review_id, str) and review_id else []


def _valid_rating(rating: object) -> bool:
    return type(rating) is int and rating in (0, 1, 2, 3)


def _review_is_due(row: dict) -> bool:
    due_at = row.get("due_at")
    if not due_at:
        return True
    try:
        due = datetime.fromisoformat(str(due_at).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return False
    now = datetime.now()
    if due.tzinfo is not None:
        due = due.astimezone().replace(tzinfo=None)
    return due <= now


def _freeze_review_cycles(items: list[dict]) -> None:
    """Pin every target to the active cycle when a session is created."""
    for item in items:
        raw_targets = item.get("review_targets")
        if isinstance(raw_targets, list):
            targets = raw_targets
        else:
            targets = [item] if isinstance(item.get("review_id"), str) else []
        for target in targets:
            review_id = target.get("review_id") if isinstance(target, dict) else None
            if not isinstance(review_id, str) or not review_id:
                continue
            if target.get("cycle_id"):
                continue
            row = repository.get_review(review_id)
            if row and row.get("cycle_id"):
                target["cycle_id"] = row["cycle_id"]


def _bind_legacy_review_cycles(session: dict, item: dict) -> None:
    """Bind old persisted sessions once, rejecting sessions made stale by later history."""
    raw_targets = item.get("review_targets")
    targets = raw_targets if isinstance(raw_targets, list) else [item]
    created_at = session.get("created_at")
    for target in targets:
        if not isinstance(target, dict):
            continue
        review_id = target.get("review_id")
        if not isinstance(review_id, str) or not review_id or target.get("cycle_id"):
            continue
        if repository.has_review_history_after(review_id, str(created_at or "")):
            raise ReviewCycleConflict("此复习会话已过期，历史记录已变化；请创建新会话")
        row = repository.get_review(review_id)
        if not row or not row.get("cycle_id"):
            raise ReviewCycleConflict("复习周期已变化，请刷新复习队列后重试")
        target["cycle_id"] = row["cycle_id"]


def _ensure_node_review(
    graph_id: str,
    node: dict,
    question_type: str,
    concept_id: str | None = None,
) -> dict | None:
    node_id = node.get("id") or node.get("node_id")
    if not isinstance(node_id, str) or not node_id:
        return None
    quizzes = repository.list_quiz(graph_id)
    quiz = next((entry for entry in quizzes if entry.get("node_id") == node_id), None)
    if quiz:
        quiz_id = quiz["id"]
    else:
        label = str(node.get("label") or "这个知识节点")
        answer = str(node.get("note") or label)
        quiz_id = repository.add_quiz_question(
            graph_id,
            node_id,
            f"请解释「{label}」的含义、作用或与相邻概念的联系。",
            answer,
            question_type=question_type,
        )
    review_id = repository.ensure_review(graph_id, node_id, quiz_id)
    review = repository.get_review(review_id) or {}
    return {
        "review_id": review_id,
        "cycle_id": review.get("cycle_id"),
        "concept_id": concept_id or node.get("concept_id"),
        "concept_label": node.get("label"),
        "graph_id": graph_id,
        "node_id": node_id,
    }


def _concept_review_target(concept_id: str, exclude_graph_id: str | None = None) -> dict | None:
    mentions = repository.list_concept_mentions(concept_id, limit=100)
    mention = next((entry for entry in mentions if entry["graph_id"] != exclude_graph_id), None)
    if not mention:
        return None
    target = _ensure_node_review(
        mention["graph_id"], mention, "understanding", concept_id=concept_id
    )
    if target:
        target["graph_title"] = mention.get("graph_title")
        target["concept_label"] = mention.get("label")
    return target


def _due_from_concepts(count: int) -> list[dict]:
    concepts = repository.list_concepts(limit=count)
    items = []
    for concept in concepts:
        mentions = repository.list_concept_mentions(concept["id"], limit=1)
        if mentions:
            mention = mentions[0]
            quizzes = repository.list_quiz(mention["graph_id"])
            quiz = next((q for q in quizzes if q.get("node_id") == mention["node_id"]), None)
            quiz_id = quiz["id"] if quiz else repository.add_quiz_question(
                mention["graph_id"],
                mention["node_id"],
                f"请用自己的话解释「{concept['canonical_label']}」，并说明它与一个相关概念的联系。",
                concept.get("summary") or f"围绕「{concept['canonical_label']}」说明定义、作用、条件和关系。",
                question_type="feynman",
            )
            review_id = repository.ensure_review(mention["graph_id"], mention["node_id"], quiz_id)
            review = repository.get_review(review_id) or {}
            items.append({
                "id": review_id,
                "concept_id": concept["id"],
                "concept_label": concept["canonical_label"],
                "graph_id": mention["graph_id"],
                "graph_title": mention["graph_title"],
                "node_id": mention["node_id"],
                "question": f"请用自己的话解释「{concept['canonical_label']}」，并说明它与一个相关概念的联系。",
                "answer": concept.get("summary") or f"围绕「{concept['canonical_label']}」说明定义、作用、条件和关系。",
                "review_id": review_id,
                "cycle_id": review.get("cycle_id"),
            })
    return items


def _build_items(
    mode: str,
    due: list[dict],
    count: int,
    graph_id: str | None,
    llm=None,
) -> list[dict]:
    if mode == "graph_recall":
        return _graph_recall_items(graph_id, count)
    if mode == "matching":
        return _matching_items(count)
    if mode == "feynman":
        return _feynman_items(due, count)
    if mode == "socratic":
        return _socratic_items(due, count, llm=llm)
    if mode == "cross_doc":
        return _cross_doc_items(count, llm=llm)
    return _flashcard_items(due, count)


def _prioritize_non_question_due(due: list[dict]) -> list[dict]:
    """Keep real concept items ahead of framing question nodes whenever available."""
    preferred = [
        item for item in due
        if not _is_question_framing_node(item.get("concept_label") or item.get("node_label"))
    ]
    return preferred if preferred else due


def _flashcard_items(due: list[dict], count: int) -> list[dict]:
    items = []
    for item in _prioritize_non_question_due(due)[:count]:
        label = item.get("concept_label") or item.get("node_label") or ""
        ctx = _concept_rich_context(item.get("concept_id"), fallback_label=label)
        prompt = _build_grounded_prompt("flashcard", label or ctx["label"], ctx)
        answer = ctx["summary"] or _clean_review_prose(item.get("answer") or "")
        items.append({
            "id": uuid.uuid4().hex[:12],
            "type": "flashcard",
            "prompt": prompt,
            "display_prompt": prompt,
            "answer": answer,
            "concept_id": item.get("concept_id"),
            "graph_id": item.get("graph_id"),
            "node_id": item.get("node_id"),
            "concept_label": label or ctx["label"],
            "graph_title": ctx["graph_title"] or _clean_review_title(item.get("graph_title")),
            "meta": {
                "graph_title": ctx["graph_title"] or _clean_review_title(item.get("graph_title")),
                "node_label": item.get("node_label"),
                "concept_id": item.get("concept_id"),
                "graph_id": item.get("graph_id"),
                "node_id": item.get("node_id"),
                "evidence": ctx["evidence"],
                "neighbors": [
                    {
                        "concept_id": n["concept_id"],
                        "label": n["canonical_label"],
                        "relation_type": _relation_label_cn(n.get("relation_type")),
                        "direction": n.get("direction", "out"),
                    }
                    for n in ctx["neighbors"]
                ],
            },
            "review_id": item.get("id"),
            "cycle_id": item.get("cycle_id"),
        })
    return items


def _graph_recall_items(graph_id: str | None, count: int) -> list[dict]:
    graphs = repository.list_graphs(limit=100)
    selected = [g for g in graphs if graph_id is None or g["id"] == graph_id]
    random.shuffle(selected)
    items = []
    for graph in selected[:max(1, count)]:
        nodes = repository.get_nodes(graph["id"])
        if len(nodes) < 4:
            continue
        non_q = [n for n in nodes if not _is_question_framing_node(n.get("label"), n.get("node_type"))]
        blank_pool = non_q if len(non_q) >= 3 else nodes
        blank_count = max(1, min(4, round(len(blank_pool) * 0.3)))
        blanks = random.sample(blank_pool, blank_count)
        blank_ids = {b["id"] for b in blanks}
        targets = [
            target for node in blanks
            if (target := _ensure_node_review(graph["id"], node, "graph_recall")) is not None
        ]
        node_by_id = {n["id"]: n for n in nodes}
        raw_relations = [
            r for r in repository.list_graph_relations(graph["id"])
            if (r.get("review_status") or "pending") != "rejected"
        ]
        edges = [
            {
                "from_id": r["from_node_id"],
                "to_id": r["to_node_id"],
                "relation_type": _relation_label_cn(r.get("relation_type")),
                "directed": bool(r.get("directed", 1)),
            }
            for r in raw_relations
            if r.get("from_node_id") in node_by_id and r.get("to_node_id") in node_by_id
        ]

        def _blank_hint(node: dict) -> str:
            clues: list[str] = []
            for e in edges:
                if e["to_id"] == node["id"] and e["from_id"] not in blank_ids:
                    src = node_by_id[e["from_id"]]["label"]
                    clues.append(f"由「{src}」{e['relation_type']}")
                elif e["from_id"] == node["id"] and e["to_id"] not in blank_ids:
                    dst = node_by_id[e["to_id"]]["label"]
                    clues.append(f"{e['relation_type']}「{dst}」")
                if len(clues) >= 2:
                    break
            note_clue = _mask_label_in_hint(node.get("note") or "", node.get("label") or "")
            if clues and note_clue:
                return f"{'、'.join(clues)}；{note_clue}"
            return "、".join(clues) or note_clue

        visible = [
            {
                "id": n["id"],
                "label": n["label"],
                "blanked": n["id"] in blank_ids,
                **({"hint": _blank_hint(n)} if n["id"] in blank_ids else {}),
            }
            for n in nodes
        ]
        clean_title = _clean_review_title(graph.get("title"))
        items.append({
            "id": uuid.uuid4().hex[:12],
            "type": "graph_recall",
            "prompt": f"根据脉络连接与描述线索，补全《{clean_title}》中被遮罩的 {len(blanks)} 个概念节点",
            "graph_title": clean_title,
            "graph": {
                "id": graph["id"],
                "title": clean_title,
                "nodes": visible,
                "edges": edges,
            },
            "answer": {b["id"]: b["label"] for b in blanks},
            "review_targets": targets,
            "meta": {"concept_ids": list(dict.fromkeys(
                target["concept_id"] for target in targets if target.get("concept_id")
            ))},
        })
        if len(items) >= count:
            break
    return items


def _matching_items(count: int) -> list[dict]:
    concepts = repository.list_concepts(limit=max(count * 3, 24))
    random.shuffle(concepts)
    pairs = []
    targets = []
    seen_rights: set[str] = set()
    for concept in concepts:
        if _is_question_framing_node(concept.get("canonical_label")):
            continue
        target = _concept_review_target(concept["id"])
        if not target:
            continue
        ctx = _concept_rich_context(concept["id"], fallback_label=concept["canonical_label"])
        raw_desc = ctx["summary"] or ""
        if raw_desc and raw_desc != concept["canonical_label"]:
            clue = _mask_label_in_hint(raw_desc, concept["canonical_label"])
        else:
            clue = _trim_clue(concept.get("summary") or concept["canonical_label"], 110)
        if not clue or clue in seen_rights:
            continue
        seen_rights.add(clue)
        pairs.append({
            "concept_id": concept["id"],
            "left": concept["canonical_label"],
            "right": clue,
        })
        targets.append(target)
        if len(pairs) >= count:
            break
    if not pairs:
        return []
    return [{
        "id": uuid.uuid4().hex[:12],
        "type": "matching",
        "prompt": "为左侧每个概念匹配最准确的核心定义或功能说明",
        "pairs": pairs,
        "answer": {p["concept_id"]: p["right"] for p in pairs},
        "review_targets": targets,
        "meta": {"concept_ids": [pair["concept_id"] for pair in pairs]},
    }]


def _feynman_items(due: list[dict], count: int) -> list[dict]:
    items = []
    for item in _prioritize_non_question_due(due)[:count]:
        if not item.get("concept_id"):
            continue
        concept = repository.get_concept(item["concept_id"])
        if not concept:
            continue
        ctx = _concept_rich_context(concept["id"], fallback_label=concept["canonical_label"])
        prompt = _build_grounded_prompt("feynman", concept["canonical_label"], ctx)
        clean_title = ctx["graph_title"] or _clean_review_title(item.get("graph_title"))
        items.append({
            "id": uuid.uuid4().hex[:12],
            "type": "feynman",
            "prompt": prompt,
            "display_prompt": prompt,
            "concept": concept["canonical_label"],
            "concept_id": concept["id"],
            "graph_id": item.get("graph_id"),
            "node_id": item.get("node_id"),
            "concept_label": concept["canonical_label"],
            "graph_title": clean_title,
            "answer": ctx["summary"] or _clean_review_prose(concept.get("summary") or ""),
            "meta": {
                "concept_id": concept["id"],
                "graph_id": item.get("graph_id"),
                "node_id": item.get("node_id"),
                "graph_title": clean_title,
                "evidence": ctx["evidence"],
                "neighbors": [
                    {
                        "concept_id": n["concept_id"],
                        "label": n["canonical_label"],
                        "relation_type": _relation_label_cn(n.get("relation_type")),
                        "direction": n.get("direction", "out"),
                    }
                    for n in ctx["neighbors"]
                ],
            },
            "review_id": item.get("id"),
            "cycle_id": item.get("cycle_id"),
        })
    return items


def _socratic_items(due: list[dict], count: int, llm=None) -> list[dict]:
    items = []
    for item in _prioritize_non_question_due(due)[:count]:
        if not item.get("concept_id"):
            continue
        concept = repository.get_concept(item["concept_id"])
        if not concept:
            continue
        neighbors = []
        seen_neighbor_ids = set()
        for link in repository.list_concept_links_for_concept(concept["id"]):
            if link.get("status") == "rejected":
                continue
            if link["from_concept"] == concept["id"]:
                neighbor_id = link["to_concept"]
                direction = "out"
            elif link["to_concept"] == concept["id"]:
                neighbor_id = link["from_concept"]
                direction = "in"
            else:
                continue
            if neighbor_id == concept["id"] or neighbor_id in seen_neighbor_ids:
                continue
            neighbor = repository.get_concept(neighbor_id)
            if neighbor is None:
                continue
            seen_neighbor_ids.add(neighbor_id)
            neighbors.append({
                "concept_id": neighbor_id,
                "canonical_label": neighbor["canonical_label"],
                "summary": neighbor.get("summary") or "",
                "relation_id": link["id"],
                "relation_type": link.get("relation_type") or "related",
                "relation_status": link.get("status") or "pending",
                "direction": direction,
            })
            if len(neighbors) == _SOCRATIC_NEIGHBOR_LIMIT:
                break
        if len(neighbors) < _SOCRATIC_NEIGHBOR_LIMIT:
            for extra in _intra_graph_neighbors_for_concept(concept["id"], limit=_SOCRATIC_NEIGHBOR_LIMIT):
                if extra["concept_id"] in seen_neighbor_ids:
                    continue
                seen_neighbor_ids.add(extra["concept_id"])
                neighbors.append(extra)
                if len(neighbors) == _SOCRATIC_NEIGHBOR_LIMIT:
                    break
        neighbor_parts = []
        display_neighbor_parts = []
        for neighbor in neighbors:
            context = " ".join(neighbor["summary"].split())
            if len(context) > _SOCRATIC_CONTEXT_CHARS:
                context = context[:_SOCRATIC_CONTEXT_CHARS] + "…"
            label = f"{neighbor['canonical_label']}（概念 ID：{neighbor['concept_id']}"
            if context:
                label += f"；说明：{context}"
            if neighbor["relation_status"] != "confirmed":
                label += "；待核对关联"
            neighbor_parts.append(label + "）")
            rel_cn = _relation_label_cn(neighbor.get("relation_type"))
            display_neighbor_parts.append(f"「{neighbor['canonical_label']}」（{rel_cn}）")
        neighbor_text = "；".join(neighbor_parts)
        target_text = f"{concept['canonical_label']}（概念 ID：{concept['id']}）"
        if neighbor_text:
            prompt = (
                f"「{target_text}」和「{neighbor_text}」有什么关系？"
                "请给出你的推理，然后等待追问。"
            )
            display_prompt = (
                f"请沿着关系链推理：「{concept['canonical_label']}」与{'、'.join(display_neighbor_parts)}"
                "之间是什么依存或区分关系？若缺少前置条件会产生什么影响？"
            )
        else:
            prompt = f"请解释「{target_text}」的核心含义，并给出一个例子。"
            display_prompt = f"请拆解「{concept['canonical_label']}」的核心前提条件：它在什么场景下成立，又在什么边界下会失效？"
        ctx = _concept_rich_context(concept["id"], fallback_label=concept["canonical_label"])
        clean_title = ctx["graph_title"] or _clean_review_title(item.get("graph_title"))
        items.append({
            "id": uuid.uuid4().hex[:12],
            "type": "socratic",
            "prompt": prompt,
            "display_prompt": display_prompt,
            "concept": concept["canonical_label"],
            "concept_id": concept["id"],
            "graph_id": item.get("graph_id"),
            "node_id": item.get("node_id"),
            "concept_label": concept["canonical_label"],
            "graph_title": clean_title,
            "neighbors": neighbor_text,
            "neighbor_concepts": neighbors,
            "answer": ctx["summary"] or _clean_review_prose(concept.get("summary") or ""),
            "meta": {
                "concept_id": concept["id"],
                "graph_id": item.get("graph_id"),
                "node_id": item.get("node_id"),
                "graph_title": clean_title,
                "evidence": ctx["evidence"],
                "neighbor_concept_ids": [neighbor["concept_id"] for neighbor in neighbors],
                "neighbors": [
                    {
                        "concept_id": n["concept_id"],
                        "label": n["canonical_label"],
                        "relation_type": _relation_label_cn(n.get("relation_type")),
                        "direction": n.get("direction", "out"),
                    }
                    for n in neighbors
                ],
            },
            "review_id": item.get("id"),
            "cycle_id": item.get("cycle_id"),
        })
    return items


def _cross_doc_items(count: int, llm=None) -> list[dict]:
    links = repository.list_concept_links(limit=200, min_confidence=0.5)
    items = []
    for link in links:
        if link.get("status") == "rejected":
            continue
        if link["from_concept"] == link["to_concept"]:
            continue
        concept_ids = list(dict.fromkeys([link["from_concept"], link["to_concept"]]))
        from_concept = repository.get_concept(link["from_concept"])
        to_concept = repository.get_concept(link["to_concept"])
        if from_concept is None or to_concept is None:
            continue
        from_target = _concept_review_target(link["from_concept"])
        if not from_target:
            continue
        to_target = _concept_review_target(link["to_concept"], exclude_graph_id=from_target["graph_id"])
        if not to_target:
            continue
        targets = [from_target, to_target]
        endpoint_context = []
        endpoint_text = []
        for concept, target in ((from_concept, from_target), (to_concept, to_target)):
            summary = " ".join(str(concept.get("summary") or "").split())
            if len(summary) > _CROSS_DOC_CONTEXT_CHARS:
                summary = summary[:_CROSS_DOC_CONTEXT_CHARS - 1] + "…"
            endpoint_context.append({
                "concept_id": concept["id"],
                "canonical_label": concept["canonical_label"],
                "summary": summary,
                "graph_id": target["graph_id"],
                "node_id": target["node_id"],
                "graph_title": target.get("graph_title") or "一份资料",
            })
            description = (
                f"《{target.get('graph_title') or '一份资料'}》（资料 ID：{target['graph_id']}）中的"
                f"「{concept['canonical_label']}」（概念 ID：{concept['id']}"
            )
            if summary:
                description += f"；概念说明：{summary}"
            endpoint_text.append(description + "）")
        relation_status = link.get("status") or "pending"
        evidence = str(link.get("evidence") or "").strip()
        if relation_status == "confirmed":
            task = (
                f"关系状态已确认。请依据两份材料说明「{link['relation_type']}」的方向、条件与依据；"
                "仅在材料支持时说明应用场景，材料未给出的内容请明确指出。"
            )
            answer = evidence or "当前关系标记已确认，但未提供关系依据；请回到原文核对，不补写材料外的关系解释或应用。"
        else:
            task = (
                f"这是一条待核对关联（候选类型：{link['relation_type']}），尚未确认为知识关系。"
                "请区分两端含义，核对两份材料能否支持该关联，并说明各自依据；"
                "证据不足时请明确说明，不能将候选当作事实或编造应用场景。"
            )
            answer = (
                "审核要点：区分两端概念，核对关系是否成立及其方向、条件和材料依据；"
                "证据不足是允许的结论，不要求认定关系或给出应用场景。"
            )
            if evidence:
                answer += f"\n候选线索（非确认结论）：{evidence}"
        items.append({
            "id": uuid.uuid4().hex[:12],
            "type": "cross_doc",
            "prompt": (
                f"请比较{endpoint_text[0]}与{endpoint_text[1]}。{task}"
            ),
            "answer": answer,
            "meta": {
                "from_concept": link["from_concept"],
                "to_concept": link["to_concept"],
                "concept_ids": concept_ids,
                "relation_id": link["id"],
                "relation_status": relation_status,
                "endpoint_context": endpoint_context,
            },
            "review_targets": targets,
        })
        if len(items) >= count:
            break
    return items


def _evaluate_response(item: dict, response: dict, llm=None) -> dict:
    if item["type"] == "graph_recall":
        answers = item.get("answer") or {}
        submitted = response.get("answers") or {}
        correct = sum(
            1 for key, value in answers.items()
            if str(submitted.get(key) or "").strip() == str(value).strip()
        )
        return {
            "method": "structured_check",
            "status": "evaluated",
            "summary": f"图回忆：答对 {correct}/{len(answers)} 个节点。",
            "feedback": f"图回忆：答对 {correct}/{len(answers)} 个节点。请回看错位节点在主线中的前后关系。",
            "gaps": ["错位节点需要回到主线确认上下游关系。"] if correct < len(answers) else [],
            "next_step": "回到脉络图，沿相邻关系复述一次。" if correct < len(answers) else "用一个新例子解释这条主线。",
        }
    if item["type"] == "matching":
        pairs = item.get("pairs") or []
        submitted = response.get("pairs") or {}
        correct = sum(
            1 for pair in pairs
            if str(submitted.get(pair.get("concept_id") or pair["left"]) or "").strip()
            == str(pair["right"] or "").strip()
        )
        return {
            "method": "structured_check",
            "status": "evaluated",
            "summary": f"连线题：答对 {correct}/{len(pairs)} 对。",
            "feedback": f"连线题：答对 {correct}/{len(pairs)} 对。请说明其中一对为什么成立，而不是只记住配对结果。",
            "gaps": ["至少补充一条配对背后的理由。"] if correct < len(pairs) else [],
            "next_step": "从一对概念出发，补充条件、机制和应用。",
        }
    answer = str(item.get("answer") or "")
    text = str(response.get("text") or "")
    if not text:
        rating = response.get("rating")
        labels = {0: "忘记", 1: "困难", 2: "模糊", 3: "掌握"}
        return {
            "method": "self_check",
            "status": "not_evaluated",
            "summary": f"已记录：{labels.get(rating, '未评分')}。",
            "feedback": f"已记录：{labels.get(rating, '未评分')}。先写下一个你还不确定的条件，再继续下一题。",
            "gaps": ["还没有提交解释，暂时不能生成依据型反馈。"],
            "next_step": "补充自己的解释，再进行自评。",
        }

    criteria = _evaluation_criteria(item)
    if llm is not None and answer:
        evaluation = invoke_structured(
            "你是学习教练。请基于参考要点，对学习者的解释做语义评估；不要按关键词数量打分，"
            "不要把措辞相似当作理解。只返回 JSON，字段必须是：status(\"evaluated\"), summary(一句话), "
            "strengths(字符串数组), gaps(字符串数组), next_step(一句话), confidence(\"low\"|\"medium\"|\"high\")。"
            f"题型：{item.get('type', 'feynman')}。评估维度：{'；'.join(criteria)}。"
            f"参考要点：{answer[:3000]}。学习者回答：{text[:3000]}",
            llm=llm,
            retries=1,
        )
        if evaluation and isinstance(evaluation, dict):
            strengths = _string_list(evaluation.get("strengths"))
            gaps = _string_list(evaluation.get("gaps"))
            summary = str(evaluation.get("summary") or "已完成语义评估。")
            next_step = str(evaluation.get("next_step") or "补充一个条件或材料例子。")
            confidence = str(evaluation.get("confidence") or "medium")
            feedback = summary
            if gaps:
                feedback += f" 优先补足：{gaps[0]}"
            return {
                "method": "llm_rubric",
                "status": "evaluated",
                "summary": summary,
                "strengths": strengths,
                "gaps": gaps,
                "next_step": next_step,
                "confidence": confidence if confidence in {"low", "medium", "high"} else "medium",
                "feedback": feedback,
            }

    # Without a model, keep an explicit rubric instead of pretending that
    # lexical overlap proves understanding.
    return {
        "method": "self_check",
        "status": "not_evaluated",
        "summary": "回答已保留，当前未进行语义评分。",
        "feedback": "回答已保留。请对照参考要点检查：" + "、".join(criteria) + "。当前未进行语义评分。",
        "gaps": ["需要人工确认回答是否覆盖这些理解维度。"],
        "next_step": "补充一个材料依据或反例，再进行自评。",
    }


def _evaluation_criteria(item: dict) -> list[str]:
    kind = item.get("type")
    if kind == "socratic":
        return ["关系方向", "连接机制", "适用条件或边界", "一个应用或反例"]
    if kind == "cross_doc":
        metadata = item.get("meta")
        if not isinstance(metadata, dict) or metadata.get("relation_status") != "confirmed":
            return ["区分两端概念含义", "核对关联是否成立", "跨材料依据与边界", "证据不足时明确说明，不推定关系已确认"]
        return ["两个概念的共同语境", "关系方向与机制", "跨材料依据（缺失时明确说明，不能补造）", "材料支持的应用条件或明确未给出"]
    return ["核心概念或问题", "作用机制", "成立条件或限制", "相关概念联系", "材料依据或例子"]


def _string_list(value) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()][:5]


def _next_item(session: dict, item_id: str) -> str | None:
    ids = [item["id"] for item in session["items"]]
    try:
        index = ids.index(item_id)
    except ValueError:
        return None
    return ids[index + 1] if index + 1 < len(ids) else None


def daily_brief(llm=None) -> dict:
    due = _prioritize_non_question_due(repository.get_due_review(limit=100))
    concepts = []
    seen = set()
    for item in due:
        label = item.get("concept_label") or item.get("node_label") or ""
        concept_id = item.get("concept_id")
        if label and concept_id not in seen:
            seen.add(concept_id)
            concepts.append({
                "id": concept_id,
                "label": label,
                "graph_title": _clean_review_title(item.get("graph_title")),
                "due_at": item.get("due_at"),
            })
    narrative = _narrative(concepts, llm=llm)
    return {
        "date": date.today().isoformat(),
        "due_count": len(due),
        "concepts": concepts[:20],
        "narrative": narrative,
        "weak_areas": repository.list_domains(),
    }


def _narrative(concepts: list[dict], llm=None) -> str:
    if not concepts:
        return "今天没有到期概念，可以打开星图探索已有知识连接。"
    labels = [c["label"] for c in concepts[:8]]
    if llm is not None:
        data = invoke_structured(
            "请把下面的复习概念写成 3-5 句连贯的今日知识简报导语。"
            f"概念：{'、'.join(labels)}",
            llm=llm,
            retries=1,
        )
        if data and data.get("narrative"):
            return str(data["narrative"])
    return (
        f"早上好，今天有 {len(concepts)} 个概念到期。"
        f"它们包括：{'、'.join(labels)}。"
        "建议沿着概念边从基础概念开始复习，再迁移到跨文档综合题。"
    )
