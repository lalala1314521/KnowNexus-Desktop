"""Weekly knowledge network report."""

from datetime import date, timedelta

from app.memory import repository


def _domain_mastery_stats(domains: list[dict], concepts: list[dict], mastery: dict[str, dict]) -> list[dict]:
    """Attach reproducible mastery counts to the report's active domains.

    A domain is only considered mastered when its latest persisted review state
    has retrievability >= 0.7 (the same threshold used for the medium/strong
    mastery labels).  The ratio uses the domain's real concept membership as
    its denominator, while ``mastery_known_count`` makes incomplete coverage
    visible to the UI instead of turning it into a fabricated percentage.
    """
    stats = []
    concepts_by_domain: dict[str, list[dict]] = {}
    for concept in concepts:
        domain_id = concept.get("domain_id")
        if domain_id:
            concepts_by_domain.setdefault(domain_id, []).append(concept)

    for domain in domains:
        members = concepts_by_domain.get(domain["id"], [])
        known_states = [mastery[concept["id"]] for concept in members if concept["id"] in mastery]
        mastered_count = sum(
            1 for state in known_states
            if float(state.get("retrievability") or 0) >= 0.7
        )
        total = len(members)
        ratio = (mastered_count / total) if total and known_states else None
        stats.append({
            **domain,
            "concept_count": total,
            "mastered_count": mastered_count if known_states else None,
            "mastery_known_count": len(known_states),
            "mastery_ratio": round(ratio, 4) if ratio is not None else None,
            "mastery_rule": "retrievability>=0.7",
        })
    return stats


def generate_weekly_report() -> dict:
    new_concepts = repository.count_concepts_created_since(days=7)
    new_links = repository.count_concept_links_created_since(days=7)
    concepts = repository.list_concepts()
    mastery = repository.get_concept_mastery()
    ranked = sorted(
        mastery.items(),
        key=lambda item: float(item[1].get("retrievability") or 0),
        reverse=True,
    )
    top5 = []
    for concept_id, state in ranked[:5]:
        concept = repository.get_concept(concept_id)
        if concept:
            top5.append({
                "concept_id": concept_id,
                "label": concept["canonical_label"],
                "retrievability": state.get("retrievability"),
                "mastery": state.get("mastery"),
            })
    due_count = len(repository.get_due_review(limit=1000))
    domains = _domain_mastery_stats(repository.list_domains(), concepts, mastery)
    concept_activity = {
        row["date"]: row["count"]
        for row in repository.list_concept_creation_activity(days=7)
    }
    link_activity = {
        row["date"]: row["count"]
        for row in repository.list_concept_link_activity(days=7)
    }
    review_activity = {
        row["date"]: row["count"]
        for row in repository.list_review_activity(days=7)
    }
    learning_activity = {
        row["date"]: row["seconds"]
        for row in repository.list_learning_time_activity(days=7)
    }
    activity = []
    for offset in range(6, -1, -1):
        day = (date.today() - timedelta(days=offset)).isoformat()
        learning_seconds = learning_activity.get(day, 0)
        activity.append({
            "date": day,
            "new_concepts": concept_activity.get(day, 0),
            "new_links": link_activity.get(day, 0),
            "review": review_activity.get(day, 0),
            "minutes": round(learning_seconds / 60, 2),
        })
    review_events = sum(review_activity.values())
    learning_minutes = round(sum(learning_activity.values()) / 60, 2)
    return {
        "week_end": date.today().isoformat(),
        "new_concepts": new_concepts,
        "new_links": new_links,
        "total_concepts": len(concepts),
        "mastery_top5": top5,
        "active_domains": domains[:5],
        "next_week_review_pressure": due_count,
        "review_events": review_events,
        "learning_minutes": learning_minutes,
        "activity": activity,
    }
