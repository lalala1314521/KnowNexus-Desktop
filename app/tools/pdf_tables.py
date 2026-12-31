"""Recover ruled and numeric tables before column ordering, retaining physical glyphs."""
from bisect import bisect_right
from dataclasses import dataclass
import re
from statistics import median


@dataclass
class Grid:
    rows: list
    # The members are the original line runs, before splitting at rules.
    members: list


def _rows(lines, em):
    rows = []
    for line in sorted(lines, key=lambda r: (r.baseline, r.x)):
        if not rows or line.baseline - rows[-1][0].baseline > .54 * em:
            rows.append([])
        rows[-1].append(line)
    return [sorted(row, key=lambda r: r.x) for row in rows]


def _numeric(text):
    return bool(re.fullmatch(r"[-+±(−]?\s*\d[\d., \u00a0]*[%)]?", text.strip()))


def _ruled(members, bars, em, join, rules=()):
    # A divider that starts below a higher-level heading does not split its text.
    cuts = sorted(bars)
    positions = [x for x, _ in cuts]
    width = len(cuts) + 1
    rows = []
    groups = _rows(members, em)
    for group in groups:
        cells = [[] for _ in range(width)]
        for run in group:
            edges = [x for x, y in cuts if y < run.baseline]
            parts = {}
            for g in run.glyphs:
                if g:
                    k = bisect_right(edges, (g.x + g.right) / 2)
                    parts.setdefault(k, []).append(g)
            for k, part in parts.items():
                piece = join(part)
                if not piece.text:
                    continue
                # Flatten spanning headings to unambiguous column paths.
                lo = bisect_right(positions, edges[k-1]) if k else 0
                hi = bisect_right(positions, edges[k]) if k < len(edges) else width
                for col in range(lo, hi):
                    cells[col].append(piece)
        rows.append(cells)
    # For a fully boxed grid the horizontal rules define records, including
    # wrapped cell texts and empty cells. Do not infer text tables from gutters.
    if len(rules) >= 4 and all(y <= rules[0] + .4*em for _, y in cuts):
        records = [[[] for _ in range(width)] for _ in rules[1:]]
        for group, row in zip(groups, rows, strict=True):
            index = bisect_right(rules, group[0].baseline) - 1
            if not 0 <= index < len(records):
                return
            for cell, pieces in zip(records[index], row, strict=True):
                cell.extend(pieces)
        if (all(records[0]) and all(any(row) for row in records[1:])
                and sum(sum(map(bool, row)) >= 2 for row in records[1:]) >= 2):
            return Grid(records, members)
    dense = [i for i, row in enumerate(rows)
             if len({id(r) for cell in row for r in cell if _numeric(r.text)}) >= 2]
    if len(dense) < 2:
        return
    header = dense[0]
    while header > 1 and sum(map(bool, rows[header-1])) < 2:
        header -= 1
    if not header:
        return
    names = [[piece for row in rows[:header] for piece in row[i]] for i in range(width)]
    for name in names:
        # Superscript footnote numbers belong after the text on their baseline.
        name.sort(key=lambda r: (round((r.baseline - members[0].baseline) / em), r.x))
    if sum(map(bool, names)) < 2:
        return
    return Grid([names, *rows[header:]], members)


def _aligned(rows, em):
    """Borderless grids require a header and repeated, aligned numeric rows."""
    i = 0
    while i + 2 < len(rows):
        head = rows[i]
        i += 1
        if not 3 <= len(head) <= 48 or any(len(r.text) > 60 for r in head):
            continue
        if any(_numeric(r.text) for r in head[1:]):
            continue
        if any(a.right + em >= b.x for a, b in zip(head, head[1:])):
            continue
        j = i
        while j < len(rows):
            row = rows[j]
            if (len(row) != len(head) or row[0].baseline - rows[j-1][0].baseline > 2.4 * em
                    or sum(_numeric(r.text) for r in row[1:]) < 2):
                break
            if any(min(abs(a.x-b.x), abs(a.right-b.right),
                       abs(a.x+a.right-b.x-b.right)/2) > 1.6*em for a, b in zip(head, row)):
                break
            j += 1
        if j-i >= 2:
            group = rows[i-1:j]
            yield Grid([[[c] for c in row] for row in group], [c for row in group for c in row])
            i = j


def _box(horizontal, cuts, start, end, em):
    """A closed box also bounds the table in a multi-column page."""
    left, right = cuts[0][0], cuts[-1][0]
    tol = .4 * em
    rules = []
    for a, b, y in horizontal:
        if abs(a-left) <= tol and abs(b-right) <= tol and start-tol <= y <= end+tol:
            rules.append(y)
    distinct = []
    for y in sorted(rules):
        if not distinct or y-distinct[-1] > tol:
            distinct.append(y)
    if len(distinct) >= 2 and distinct[0] <= start+tol and distinct[-1] >= end-tol:
        return distinct
    return []


def grids(page, raw, bbox, lines, join):
    left, _, _, top = bbox
    em = median(r.em for r in lines)
    segments = {}
    horizontal = []
    for obj in page.get_objects(filter=[raw.FPDF_PAGEOBJ_PATH]):
        x, y, u, v = obj.get_bounds()
        if u-x <= .28*em and v-y >= .8*em:
            column = round((x+u)/2-left, 1)
            segments.setdefault(column, []).append((top-v, top-y))
        elif v-y <= .28*em and u-x >= 3*em:
            horizontal.append((x-left, u-left, top-(y+v)/2))
    # Spreadsheet exporters often end a vertical rule at every horizontal
    # border. Rejoin only collinear fragments separated by a stroke-width gap.
    bands = {}
    for x, intervals in segments.items():
        joined = []
        for y, bottom in sorted(intervals):
            if joined and y <= joined[-1][1] + .25*em:
                joined[-1] = (joined[-1][0], max(joined[-1][1], bottom))
            else:
                joined.append((y, bottom))
        for y, bottom in joined:
            if bottom-y >= 3*em:
                bands.setdefault(round(bottom/em), []).append((x, y, bottom))
    used = set()
    for bars in bands.values():
        if not 2 <= len(bars) <= 64:
            continue
        cuts = []
        for x, y, _ in sorted(bars):
            if not cuts or x - cuts[-1][0] > .4*em:
                cuts.append((x, y))
        start, end = min(b[1] for b in bars), max(b[2] for b in bars)
        members = [r for r in lines if start <= r.baseline <= end and id(r) not in used]
        rules = _box(horizontal, cuts, start, end, em)
        if rules:
            members = [r for r in members if cuts[0][0] <= r.x and r.right <= cuts[-1][0]]
        if not members:
            continue
        # Outer borders are not empty columns.
        low, high = min(r.x for r in members), max(r.right for r in members)
        cuts = [(x, y) for x, y in cuts if low < x < high]
        if len(cuts) >= (1 if rules else 2) and (grid := _ruled(members, cuts, em, join, rules)):
            used.update(map(id, members))
            yield grid
    for grid in _aligned(_rows(lines, em), em):
        if not any(id(r) in used for r in grid.members):
            yield grid
