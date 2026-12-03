"""Knowledge library milestones service."""

from app.memory import repository


def get_achievements() -> list[dict]:
    concepts = repository.list_concepts()
    links = repository.list_concept_links(limit=10000, min_confidence=0.0)
    cross_links = [link for link in links if link["confidence"] >= 0.6]
    overview = repository.get_library_overview()
    sources_count = int(overview.get("sources", 0))
    notes_and_annotations = int(overview.get("notes", 0)) + int(overview.get("annotations", 0))
    achievements = [
        {
            "id": "first_source",
            "name": "收录第一份资料",
            "unlocked": sources_count >= 1,
            "progress": min(1, sources_count / 1),
        },
        {
            "id": "first_concept",
            "name": "点亮第一颗星",
            "unlocked": len(concepts) >= 1,
            "progress": min(1, len(concepts) / 1),
        },
        {
            "id": "deep_reading",
            "name": "深度阅读与随记",
            "unlocked": notes_and_annotations >= 5,
            "progress": min(1, notes_and_annotations / 5),
        },
        {
            "id": "network_builder",
            "name": "网络建设者",
            "unlocked": len(concepts) >= 10 and len(cross_links) >= 3,
            "progress": min(1, len(concepts) / 10),
        },
        {
            "id": "cross_doc",
            "name": "融会贯通",
            "unlocked": len(cross_links) >= 3,
            "progress": min(1, len(cross_links) / 3),
        },
    ]
    return achievements
