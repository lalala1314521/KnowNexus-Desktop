"""Import an Obsidian-style markdown vault as knowledge graphs."""

from pathlib import Path
from tempfile import TemporaryDirectory

from app.memory import repository
from app.services.source_storage import persist_source
from app.services.vault_import_state import (
    begin_vault_import,
    create_vault_graph_for_import,
    fail_vault_import,
    finish_vault_import,
    lock_vault_source,
)
from app.tools.doc_parser import parse_document


def import_vault(vault_path: str, limit: int | None = None) -> dict:
    root = Path(vault_path)
    if not root.exists() or not root.is_dir():
        raise ValueError(f"目录不存在: {vault_path}")
    files = sorted(root.rglob("*.md"))
    if limit:
        files = files[:limit]
    imported = 0
    duplicate_skipped = 0
    errors = []
    for path in files:
        # The path lock covers byte snapshotting, version creation, graph
        # generation and completion. A second process can safely retry after
        # the first exits or crashes because the OS releases its lock.
        with lock_vault_source(str(path.resolve()).casefold()):
            run_version_id = None
            try:
                raw = path.read_bytes()
                with TemporaryDirectory(prefix="lca-vault-parse-") as temporary:
                    snapshot = Path(temporary) / path.name
                    snapshot.write_bytes(raw)
                    parsed = parse_document(str(snapshot))
                if parsed.get("error"):
                    errors.append(str(path))
                    continue
                source_name = str(path.resolve())
                title = parsed.get("title") or path.stem
                stored = persist_source(
                    source_type="vault", source_name=source_name,
                    title=title, content=parsed["content"], raw=raw,
                    original_filename=path.name, mime_type="text/markdown",
                )
                source_id = stored["source"]["id"]
                run_version_id = stored["version"]["id"]
                state = begin_vault_import(source_id, run_version_id)
                if state["complete"]:
                    duplicate_skipped += 1
                    continue

                from app.services.longtext import map_reduce
                result = map_reduce(parsed["content"])
                graph_id = create_vault_graph_for_import(
                    source_id=source_id,
                    source_version_id=run_version_id,
                    title=title,
                    content=parsed["content"],
                    source_name=str(path),
                )
                for index, node in enumerate(result["node_payloads"]):
                    repository.add_node(
                        graph_id,
                        label=node["label"],
                        note=node["note"],
                        node_type=node["node_type"],
                        order_index=index,
                        created_by="agent",
                    )
                if result["chunks"]:
                    repository.save_content_chunks(graph_id, result["chunks"])
                from app.services.concept_alignment import align_graph_nodes
                align_graph_nodes(graph_id)
                finish_vault_import(run_version_id)
                imported += 1
            except Exception as exc:
                error_message = str(exc)
                if run_version_id:
                    try:
                        fail_vault_import(run_version_id, str(exc))
                    except Exception as state_error:
                        error_message += f"；恢复状态记录失败：{state_error}"
                errors.append(f"{path}: {error_message}")
    return {
        "vault_path": str(root),
        "imported": imported,
        "duplicate_skipped": duplicate_skipped,
        "files_found": len(files),
        "errors": errors[:20],
    }
