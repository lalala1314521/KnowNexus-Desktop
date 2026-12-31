"""Recover structure after retrieval. Offsets always address the immutable version."""
from bisect import bisect_right
import re

from app.services.structure_windows import Structure


class Passage:
    def __init__(self, content):
        self.tree = Structure(content)
        self.content = content

    def related(self, start, end):
        """Only complete, separately addressable references outside this passage."""
        refs = self.tree.context(start, end)
        # A chunk crossing a section boundary can start in the preceding section.
        # Prefer table headers and qualifications over more general headings.
        return sorted(refs, key=lambda r: (r["start"] in self.tree.starts, r["start"]))

    def contextual_hit(self, start, end, terms, normalize):
        """Pair header hits with a real body line. Never use an unrelated section."""
        tree, content = self.tree, self.content
        if not tree.starts and "|" not in content:
            return
        offsets = bisect_right(tree.ends, start)
        best = None
        for block in tree.blocks[offsets:bisect_right(tree.ends, end)+1]:
            if block.kind in {"blank", "heading"} or block.start >= end:
                continue
            si = bisect_right(tree.starts, block.start)-1
            labels = []
            if si >= 0:
                for a in tree.paths[si]:
                    b = content.find("\n", a)
                    labels.append(content[a:b if b >= 0 else len(content)].strip())
            header_end = block.start
            if block.kind == "table":
                labels.extend(content[a:b].strip() for a, b in block.related if a <= block.start)
                header_end = content.find("\n", content.find("\n", block.start)+1)+1
                if header_end <= block.start:
                    continue
            if not labels:
                continue
            context = [s for s in labels if any(t in normalize(s) for t in terms)]
            if not context:
                continue
            label = " › ".join(context)
            key = normalize(label)
            missing = [t for t in terms if t not in key]
            lo, hi = max(header_end, start), min(end, block.end)
            if lo >= hi:
                continue
            for m in re.finditer(r"[^\r\n]+", content[lo:hi]):
                body = m[0]
                normalized_body = normalize(body)
                found = [t for t in terms if t in normalized_body]
                if any(t not in found for t in missing):
                    continue
                if len(found) == len(terms):
                    return  # Plain body match has priority.
                if not found and (best or not body.strip()):
                    continue
                best = dict(text=body, start=lo+m.start(), end=lo+m.end(),
                            context_label=label[:240], matched_in="mixed" if found else "context")
                if found:
                    return best
        return best


class EvidenceExpansion:
    """Per-request cache. Never expand a stale or unverified hit."""

    def __init__(self):
        self._versions = {}

    def refs(self, version, start, body):
        if version not in self._versions:
            from app.memory.repos import source_repo

            record = source_repo.get_version(version)
            content = record.get("parsed_content") if record else None
            self._versions[version] = Passage(content) if content else None
        passage = self._versions[version]
        end = start + len(body)
        if not passage or start < 0 or passage.content[start:end] != body:
            return []
        return passage.related(start, end)
