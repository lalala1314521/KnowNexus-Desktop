"""Batch import a local directory of supported documents (PDF, DOCX, Markdown, TXT, HTML, code, etc.)."""

import inspect
import mimetypes
import os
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
from app.tools.doc_parser import SUPPORTED_DOCUMENT_EXTENSIONS, parse_document

MAX_VAULT_FILE_BYTES = 50 * 1024 * 1024

_IGNORED_DIR_NAMES: frozenset[str] = frozenset(
    {
        ".git",
        ".svn",
        ".hg",
        ".obsidian",
        ".trash",
        ".idea",
        ".vscode",
        ".venv",
        "venv",
        "node_modules",
        "__pycache__",
        ".pytest_cache",
        ".mypy_cache",
        "dist",
        "build",
        "target",
    }
)

_FALLBACK_MIME_BY_SUFFIX: dict[str, str] = {
    ".md": "text/markdown",
    ".markdown": "text/markdown",
    ".txt": "text/plain",
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".html": "text/html",
    ".htm": "text/html",
    ".ipynb": "application/x-ipynb+json",
    ".srt": "application/x-subrip",
    ".vtt": "text/vtt",
    ".json": "application/json",
    ".yaml": "application/x-yaml",
    ".yml": "application/x-yaml",
}


def _guess_mime_type(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix in _FALLBACK_MIME_BY_SUFFIX:
        return _FALLBACK_MIME_BY_SUFFIX[suffix]
    guessed, _ = mimetypes.guess_type(path.name)
    return guessed or "text/plain"


def _discover_supported_files(root: Path) -> list[Path]:
    discovered: list[Path] = []
    for current_dir, dirnames, filenames in os.walk(root, followlinks=False):
        dirnames[:] = sorted(
            name
            for name in dirnames
            if name not in _IGNORED_DIR_NAMES and not name.startswith(".")
        )
        base = Path(current_dir)
        for filename in sorted(filenames):
            if filename.startswith("."):
                continue
            candidate = base / filename
            if candidate.is_symlink():
                continue
            if candidate.suffix.lower() in SUPPORTED_DOCUMENT_EXTENSIONS:
                discovered.append(candidate)
    discovered.sort(key=lambda item: str(item).casefold())
    return discovered


def _call_parse_document(snapshot: Path, *, original_path: Path, vault_root: Path) -> dict:
    """Invoke ``parse_document`` with vault asset context while staying compatible with 1-arg test doubles."""
    kwargs = {
        "asset_base_dir": original_path.parent,
        "asset_root": vault_root,
        "display_name": original_path.name,
    }
    side_effect = getattr(parse_document, "side_effect", None)
    inspect_target = side_effect if callable(side_effect) else parse_document
    try:
        sig = inspect.signature(inspect_target)
        accepts_var_kw = any(
            param.kind == inspect.Parameter.VAR_KEYWORD for param in sig.parameters.values()
        )
        if not accepts_var_kw:
            kwargs = {key: value for key, value in kwargs.items() if key in sig.parameters}
    except (TypeError, ValueError):
        kwargs = {}
    if kwargs:
        return parse_document(str(snapshot), **kwargs)
    return parse_document(str(snapshot))


def import_vault(
    vault_path: str,
    limit: int | None = None,
    *,
    generate_graphs: bool = True,
) -> dict:
    root = Path(vault_path)
    if not root.exists() or not root.is_dir():
        raise ValueError(f"目录不存在: {vault_path}")
    files = _discover_supported_files(root)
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
                stat = path.stat()
                if stat.st_size <= 0:
                    errors.append(f"{path.name}: 文件内容为空")
                    continue
                if stat.st_size > MAX_VAULT_FILE_BYTES:
                    errors.append(f"{path.name}: 文件超过 50 MB 大小限制")
                    continue
                raw = path.read_bytes()
                with TemporaryDirectory(prefix="lca-vault-parse-") as temporary:
                    snapshot = Path(temporary) / path.name
                    snapshot.write_bytes(raw)
                    parsed = _call_parse_document(
                        snapshot,
                        original_path=path,
                        vault_root=root,
                    )
                if parsed.get("error"):
                    errors.append(f"{path.name}: {parsed['error']}")
                    continue
                content = (parsed.get("content") or "").strip()
                if not content:
                    errors.append(f"{path.name}: 未提取到可用正文内容")
                    continue
                source_name = str(path.resolve())
                title = parsed.get("title") or path.stem
                stored = persist_source(
                    source_type="vault", source_name=source_name,
                    title=title, content=parsed["content"], raw=raw,
                    original_filename=path.name, mime_type=_guess_mime_type(path),
                )
                source_id = stored["source"]["id"]
                run_version_id = stored["version"]["id"]

                if not generate_graphs:
                    if stored.get("deduplicated"):
                        duplicate_skipped += 1
                        continue
                    from app.services.source_index import ensure_source_index, get_source_index_status

                    idx_status = get_source_index_status(run_version_id)
                    if not (
                        idx_status.get("parse_status") == "ready"
                        and idx_status.get("status") == "ready"
                        and idx_status.get("active_matches_current")
                    ):
                        ensure_source_index(run_version_id)
                    imported += 1
                    continue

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
                if run_version_id and generate_graphs:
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
