"""Derive locations on demand from immutable source versions. Never rebind a stale original."""
from __future__ import annotations

from bisect import bisect_right
import hashlib
import re

from app.memory.source_structure import structure_id
from app.services.structure_windows import Structure, REVISION
from app.services.source_storage import object_matches_hash, object_path
from app.tools.pdf_layout import REVISION as PDF_REVISION

_LINK = re.compile(r"(!?)\[([^\]\n]*)\]\(([^()\n]*(?:\([^()\n]*\)[^()\n]*)*)\)")
_DEFINITION = re.compile(r"^ {0,3}\[([^\]\n]+)\]:[ \t]*<?([^\s<>]+)>?", re.M)
_REFERENCE = re.compile(r"(!?)\[([^\]\n]+)\]\[([^\]\n]*)\]")
_BARE_URL = re.compile(r"(?<![\w/])https?://[^\s<>\x00-\x1f\"'，。；、]+", re.I)


def _original(version, content, *, glyphs=True):
    key = version.get("object_key") or ""
    if not key:
        return {"status": "text_only"}
    path = object_path(key)
    if not path:
        return {"status": "missing"}
    if path.suffix not in {".pdf", ".docx", ".srt", ".vtt", ".ipynb"}:
        # Snapshots, including HTML, must not fetch or reopen external resources.
        return {"status": "text_only"}
    if not object_matches_hash(key, version.get("original_content_hash") or ""):
        return {"status": "hash_mismatch"}
    from app.tools.doc_parser import parse_document
    if path.suffix == ".pdf":
        from app.tools.pdf_layout import parse_pdf

        try:
            parsed = parse_pdf(path, glyphs=glyphs)
        except (OSError, ValueError, RuntimeError):
            return {"status": "unreadable"}
    else:
        parsed = parse_document(str(path), display_name=version.get("original_filename") or "")
    if parsed.get("error"):
        return {"status": "unreadable"}
    if parsed["content"] != content:
        return {"status": "text_mismatch"}
    return {"status": "matched", **parsed.get("layout", {})}


def version_layout(version, *, glyphs=True):
    """Offsets are Unicode code points in parsed_content. Glyphs are local to each line."""
    content = version.get("parsed_content") or ""
    original = _original(version, content, glyphs=glyphs)
    tree = Structure(content)
    seed = "\0".join((structure_id(content, version["id"]), version.get("original_content_hash") or "",
                      REVISION, PDF_REVISION))
    identity = hashlib.sha256(seed.encode()).hexdigest()
    blocks = []
    assets = []
    definitions = {}
    for block in tree.blocks:
        if block.kind != "code":
            for m in _DEFINITION.finditer(content, block.start, block.end):
                definitions.setdefault(m[1].strip().casefold(), m.span(2))
    for block in tree.blocks:
        if block.kind == "blank":
            continue
        section = bisect_right(tree.starts, block.start) - 1
        path = tree.paths[section] if section >= 0 else ()
        bid = f"{identity}:{block.start}"
        row = dict(id=bid, kind=block.kind, start=block.start, end=block.end,
                   path=list(path), related=list(block.related))
        if block.kind == "code":
            row["line_start"] = bisect_right(tree.newlines, block.start) + 1
            row["line_end"] = bisect_right(tree.newlines, block.end - 1) + 1
        else:
            occupied = [m.span() for m in _DEFINITION.finditer(content, block.start, block.end)]
            for pattern in (_LINK, _REFERENCE, _BARE_URL):
                for m in pattern.finditer(content, block.start, block.end):
                    if any(a <= m.start() < b for a, b in occupied):
                        continue
                    kind = "link"
                    if pattern is _BARE_URL:
                        label = target = (m.start(), m.start()+len(m[0].rstrip(".,;:!?)]）")))
                    else:
                        label = m.span(2)
                        kind = "image" if m[1] else "link"
                        if pattern is _REFERENCE:
                            target = definitions.get((m[3] or m[2]).strip().casefold())
                            if not target:
                                continue
                        else:
                            a, b = m.span(3)
                            dest = re.fullmatch(r'\s*<?([^\s<>]+)>?(?:\s+"[^"]*")?\s*', m[3])
                            target = (a+dest.start(1), a+dest.end(1)) if dest else (a, b)
                    assets.append(dict(id=f"{bid}:{m.start()}", kind=kind, start=m.start(), end=m.end(),
                                       label=label, target=target))
                    occupied.append(m.span())
        blocks.append(row)
    return dict(id=identity, version_id=version["id"], blocks=blocks,
                assets=sorted(assets, key=lambda item: item["start"]), original=original)
