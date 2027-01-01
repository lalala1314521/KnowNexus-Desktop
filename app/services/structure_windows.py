"""Generation windows. Never change retrieval v1 or manufacture source offsets."""
from __future__ import annotations

from bisect import bisect_left, bisect_right
from dataclasses import dataclass
import re

from app.memory.source_structure import explicit_sections
from app.services.token_budget import BudgetExceeded

REVISION = "block-window-v2"
_FENCE = re.compile(r"^\s*(\x60{3,}|~{3,})")
_GRID = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*\|")
_CAPTION = re.compile(r"^(?:图|表|附表|Table|Fig(?:ure)?\.?)\s*[\d一二三四五六七八九十]", re.I)
_NOTE = re.compile(r"^(?:注(?:释)?\s*[0-9]*[：:]|说明[：:]|[（(]?单位[：:]|\[\^[^\]]+\]:|Notes?[.:]|"
                   r"\(?(?:units?\s*[:：]|(?:in )?(?:thousands?|millions?|billions?)\b))", re.I)
_EXCEPTION = re.compile(r"^(?:但是|但[，、]?|除非|除.{1,32}外|例外|unless\b|except\b|provided that\b)", re.I)
_ARTICLE = re.compile(r"^第[0-9一二三四五六七八九十百千零〇]+条")
_SENTENCE = re.compile(r"[。！？；]|[.!?;][ \t]+")


@dataclass(frozen=True, slots=True)
class Block:
    start: int
    end: int
    kind: str
    # Extra context is a set of ranges in the original saved text.
    related: tuple[tuple[int, int], ...] = ()


def _ranges(text):
    for m in re.finditer(r"[^\n]*\n|[^\n]+$", text):
        yield m.start(), m.end(), m.group().strip()


def _blocks(text, sections):
    lines = list(_ranges(text))
    headings = {s["char_start"] for s in sections}
    last_table_end = 0
    i = 0
    while i < len(lines):
        a, b, s = lines[i]
        j = i+1
        related = []
        kind = "paragraph"
        if marker := _FENCE.match(s):
            kind = "code"
            related.append((a, b))
            token = marker.group(1)
            while j < len(lines):
                line = lines[j][2]
                j += 1
                if line.startswith(token) and not line.rstrip(token[0]).strip():
                    break
        elif "|" in s and j < len(lines) and _GRID.match(lines[j][2]):
            kind = "table"
            for prev in reversed(lines[max(last_table_end, i-7):i]):
                if prev[2] and not (_CAPTION.match(prev[2]) or _NOTE.match(prev[2])):
                    break
                if prev[2]:
                    related.append(prev[:2])
            related.append((a, b))
            j += 1
            while j < len(lines) and "|" in lines[j][2] and not _NOTE.match(lines[j][2]):
                if j + 1 < len(lines) and _GRID.match(lines[j + 1][2]):
                    break
                j += 1
            while j < len(lines):
                if _NOTE.match(lines[j][2]):
                    related.append(lines[j][:2])
                elif lines[j][2]:
                    break
                j += 1
            last_table_end = j
        elif a in headings:
            kind = "heading"
        elif _ARTICLE.match(s):
            kind = "article"
            related.append((a, b))
            while j < len(lines) and not (
                lines[j][0] in headings or _ARTICLE.match(lines[j][2]) or _FENCE.match(lines[j][2])
                or "|" in lines[j][2] or _CAPTION.match(lines[j][2])
            ):
                if not lines[j][2] and (j+1 == len(lines) or not _EXCEPTION.match(lines[j+1][2])):
                    break
                if _EXCEPTION.match(lines[j][2]):
                    related.append(lines[j][:2])
                j += 1
        elif s.startswith(("![", "〔文档插图")) or _CAPTION.match(s):
            kind = "figure"
            if j+1 < len(lines) and not lines[j][2] and _CAPTION.match(lines[j+1][2]):
                j += 1
            if j < len(lines) and _CAPTION.match(lines[j][2]):
                j += 1
        elif s and j < len(lines) and _EXCEPTION.match(lines[j][2]):
            kind = "condition"
            related.extend([(a, b), lines[j][:2]])
            j += 1
        elif re.match(r"^(?:[-+*]|\d+[.)、])\s+", s):
            kind = "list_item"
        elif not s:
            kind = "blank"
        yield Block(a, lines[j-1][1], kind, tuple(related))
        i = j


class Structure:
    def __init__(self, text):
        self.text = text
        self.sections = explicit_sections(text)
        self.starts = [s["char_start"] for s in self.sections]
        self.paths = []
        path = []
        for section in self.sections:
            while path and path[-1]["level"] >= section["level"]:
                path.pop()
            path.append(section)
            self.paths.append(tuple(h["char_start"] for h in path))
        self.blocks = list(_blocks(text, self.sections))
        self.ends = [b.end for b in self.blocks]
        self.breaks = [b.end for b in self.blocks if b.kind != "heading"]
        self.newlines = [m.end() for m in re.finditer("\n", text)]
        self.titles_by_start = {s["char_start"]: s["title"] for s in self.sections}
        self.table_metadata = {}
        self.group_starts = []
        for block in self.blocks:
            if block.kind != "table":
                continue
            for a, b in block.related:
                self.table_metadata[a] = b
            # The grid separator and spanning group labels describe other rows.
            for line in re.finditer(r"[^\n]+", text[block.start:block.end]):
                start = block.start + line.start()
                if start > block.start and re.fullmatch(r"\s*\|\s*[^|\s][^|\n]*(?:\|\s*){2,}", line[0]):
                    self.group_starts.append(start)
                elif not _GRID.match(line[0].strip()):
                    continue
                self.table_metadata[start] = block.start + line.end()

    def _table_group(self, block, offset):
        """Resolve the preceding row group in this table without rescanning the table."""
        i = bisect_left(self.group_starts, offset) - 1
        if i >= 0 and (a := self.group_starts[i]) > block.start:
            return a, self.table_metadata[a]
        return None

    def table_metadata_only(self, start, end):
        line = bisect_right(self.newlines, start)
        a = self.newlines[line - 1] if line else 0
        return start < end <= self.table_metadata.get(a, -1)

    def heading_path(self, pos: int, max_chars: int = 120) -> str:
        """Full hierarchical section path for a source offset, stripped of anchor links."""
        section = bisect_right(self.starts, pos) - 1
        if section < 0:
            return ""
        parts = []
        for start in self.paths[section]:
            title = re.sub(r"^\[#\]\([^)]*\)\s*", "", self.titles_by_start.get(start, "")).strip()
            if title and (not parts or parts[-1] != title):
                parts.append(title)
        joined = " / ".join(parts)
        return joined if len(joined) <= max_chars else joined[:max_chars - 1].rstrip() + "…"

    def table_context(self, start: int, end: int) -> list[dict]:
        """Return non-overlapping table header, caption, unit and spanning-row spans for a table row."""
        i = bisect_right(self.ends, start)
        if i >= len(self.blocks):
            return []
        block = self.blocks[i]
        if block.kind != "table" or end > block.end:
            return []
        refs = set(block.related)
        if group := self._table_group(block, start):
            refs.add(group)
        rows = []
        for a, b in sorted(refs):
            if a < end and b > start:
                continue
            value = self.text[a:b]
            if value.strip():
                rows.append(dict(start=a + len(value) - len(value.lstrip()),
                                 end=a + len(value.rstrip()),
                                 quote=value.strip()))
        return rows

    def context_only(self, start, end):
        """A title or a table header identifies evidence but cannot stand in for it."""
        i = bisect_right(self.ends, start)
        if i >= len(self.blocks):
            return False
        block = self.blocks[i]
        return (block.kind == "heading" and end <= block.end) or self.table_metadata_only(start, end)

    def context(self, start, end):
        refs = set()
        section = bisect_right(self.starts, start)-1
        if section >= 0:
            for pos in self.paths[section]:
                stop = self.text.find("\n", pos)
                refs.add((pos, stop if stop >= 0 else len(self.text)))
        first = bisect_right(self.ends, start)
        for i in range(first, min(len(self.blocks), bisect_left(self.ends, end)+1)):
            block = self.blocks[i]
            if block.start < start or end < block.end:
                refs.update(block.related)
                if block.kind == "code":
                    line = bisect_right(self.newlines, start)-1
                    for ix in range(line, max(0, line-120), -1):
                        a, b = self.newlines[ix-1], self.newlines[ix]
                        if a <= block.start:
                            break
                        if re.match(r"^(?:async\s+)?(?:def|class|function|interface|struct)\s", self.text[a:b]):
                            refs.add((a, b))
                            break
                elif block.kind == "table" and (group := self._table_group(block, start)):
                    refs.add(group)
        rows = []
        for a, b in sorted(refs):
            if a < end and b > start:
                continue
            value = self.text[a:b]
            if value.strip():
                rows.append(dict(start=a+len(value)-len(value.lstrip()), end=a+len(value.rstrip()),
                                 quote=value.strip()))
        return rows

    def boundary(self, start, ceiling, floor):
        if ceiling == len(self.text):
            return ceiling
        block = self.blocks[bisect_left(self.ends, ceiling)]
        if (block.start >= floor and block.end > ceiling and block.end-block.start <= ceiling-start
                and block.kind in {"table", "article", "condition", "figure", "code", "list_item"}
                and self.text[start:block.start].strip()):
            return block.start
        # Leave a whole section for the next window when practical. Otherwise
        # fit complete blocks, then lines inside an oversized table/code block.
        for edges, ratio in ((self.starts, .62), (self.breaks, .40), (self.newlines, .4)):
            i = bisect_right(edges, ceiling)-1
            if i >= 0 and edges[i] >= max(floor, start+int((ceiling-start)*ratio)):
                return edges[i]
        low = max(floor, (start+ceiling)//2)
        return max((m.end() for m in _SENTENCE.finditer(self.text, low, ceiling)), default=ceiling)


def windows(content, size, overlap, fit=None, fit_context=None):
    structure = Structure(content)
    start = previous = 0
    while start < len(content):
        end = min(len(content), start+size)
        while True:
            end = structure.boundary(start, end, previous+1)
            context = structure.context(start, end)
            body = content[start:end]
            if fit_context:
                # A single oversized heading/footnote can exceed a whole request.
                # Its original text is still read in its own window, never truncate a quote.
                while True:
                    try:
                        length = fit_context(body, context)
                        break
                    except BudgetExceeded:
                        if not context:
                            raise
                        context.remove(max(context, key=lambda row: len(row["quote"])))
            else:
                length = fit(body) if fit else len(body)
            if not 0 < length <= len(body):
                raise ValueError("无效的模型分块长度")
            if length == len(body):
                break
            end = start + length
            if end <= previous:
                break
        if end <= previous:
            start = previous
            continue
        yield start, end, context
        previous = end
        if end == len(content):
            break
        # Completed structural units need no overlapping rows. Retain the
        # existing proportional overlap inside unstructured or very long lines.
        if content[end-1] == "\n":
            start = end
        else:
            count = min(end-start-1, overlap*(end-start)//size)
            if count:
                # An overlapping partial sentence can look like a new, unconditional fact.
                starts = (m.end() for m in _SENTENCE.finditer(content, max(start, end-2*count), end)
                          if m.end() < end)
                start = min(starts, key=lambda p: abs(p-(end-count)), default=end-count)
            else:
                start = end
