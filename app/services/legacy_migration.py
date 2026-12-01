"""把旧图谱中的提取正文登记为可追溯的历史资料版本。"""

import hashlib

from app.memory import repository
from app.memory.repos.migration_repo import migrate_graph_source, list_migration_graphs


LEGACY_PARSE_STATUS = "legacy_extracted_only"
LEGACY_NOTE = "历史图谱仅保留提取正文，未发现可恢复的原始文件对象；如需原件，请用户重新提供。"


def migrate_legacy_graphs(*, limit: int = 500, dry_run: bool = True, after_id: str = "", expected_hashes: dict[str, str] | None = None) -> dict:
    """迁移没有 source/version 回链的旧图谱，重复执行不会新增版本。"""
    safe_limit = max(1, min(limit, 5000))
    summaries, next_cursor = list_migration_graphs(safe_limit, after_id)
    if expected_hashes is not None:
        summaries = [{"id": graph_id} for graph_id in expected_hashes]
        next_cursor = None
    result = {
        "dry_run": dry_run,
        "next_cursor": next_cursor,
        "scanned": len(summaries),
        "candidates": 0,
        "migrated": 0,
        "already_migrated": 0,
        "already_linked": 0,
        "missing_content": 0,
        "errors": [],
        "items": [],
    }

    for summary in summaries:
        graph_id = summary["id"]
        migration = repository.get_legacy_source_migration(graph_id)
        if migration and migration["status"] == "migrated":
            if not dry_run:
                try:
                    migrate_graph_source(graph_id, LEGACY_NOTE)
                except Exception as exc:
                    result["errors"].append({"graph_id": graph_id, "error": str(exc)})
                    continue
            result["already_migrated"] += 1
            continue
        graph = repository.get_graph(graph_id)
        if not graph:
            result["errors"].append({"graph_id": graph_id, "error": "图谱已不存在，请重新预览"})
            continue
        if graph.get("source_id") or graph.get("source_version_id"):
            result["already_linked"] += 1
            continue

        raw_content = graph.get("raw_content") or ""
        if not raw_content.strip():
            result["missing_content"] += 1
            if not dry_run and not migration:
                repository.record_legacy_source_migration(
                    graph_id=graph_id,
                    source_id=None,
                    source_version_id=None,
                    content_hash=None,
                    status="missing_content",
                    note="旧图谱没有 raw_content，保留原图可读性但不伪造资料版本。",
                )
            continue

        result["candidates"] += 1
        content_hash = hashlib.sha256(raw_content.encode("utf-8")).hexdigest()
        item = {
            "graph_id": graph_id,
            "title": graph.get("title") or "未命名历史脉络",
            "content_hash": content_hash,
            "content_length": len(raw_content),
            "status": "preview" if dry_run else "migrated",
        }
        if dry_run:
            result["items"].append(item)
            continue

        try:
            # The batch scan is a preview snapshot even when the operator did
            # not submit explicit preview hashes. Refuse to silently migrate
            # different content if an edit lands between the scan and the
            # transaction that creates the immutable source version.
            outcome = migrate_graph_source(
                graph_id,
                LEGACY_NOTE,
                (expected_hashes or {}).get(graph_id, content_hash),
            )
            result[outcome["status"]] += 1
            result["items"].append({**item, **outcome})
        except Exception as exc:
            result["errors"].append({"graph_id": graph_id, "error": str(exc)})

    result["error_count"] = len(result["errors"])
    return result
