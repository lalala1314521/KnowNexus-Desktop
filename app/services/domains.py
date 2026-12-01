"""Synchronous compatibility adapter for generated-domain refresh."""

from app.config import config
from app.services import domain_refresh


def refresh_domains() -> list[dict]:
    """Preserve the legacy list response using the common transactional service.

    Cluster membership, rather than a representative's display name, determines
    generated-domain identity. The shared service also preserves protected
    memberships and rejects stale input instead of applying a partial refresh.
    """
    snapshot = domain_refresh.capture_domain_input(config.DATABASE_PATH)
    plan = domain_refresh.compute_domain_plan(snapshot)
    result = domain_refresh.apply_domain_plan(snapshot.database_path, snapshot, plan)
    return [
        {key: row[key] for key in ("id", "name", "color", "concept_count")}
        for row in result["generated_domains"]
    ]
