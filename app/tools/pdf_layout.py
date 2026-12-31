"""Offline PDF reader. Coordinates are unrotated, relative to the visible CropBox."""
from __future__ import annotations

import ctypes
import math
import re
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path
from statistics import median
from threading import Lock

# All PDFium handles, including their destruction, stay inside one critical section.
_ENGINE = Lock()
REVISION = "pdfium-tables-2"
_MAX_PIXELS = 16_000_000


@dataclass(frozen=True, slots=True)
class Run:
    text: str
    x: float
    y: float
    right: float
    bottom: float
    em: float
    glyphs: tuple = ()
    baseline: float = 0
    space_before: bool = False

    def rect(self, width, height):
        left, top = max(0, self.x), max(0, self.y)
        return [round(v, 7) for v in (left/width, top/height,
                (min(width, self.right)-left)/width, (min(height, self.bottom)-top)/height)]


def _join(chars):
    pieces = []
    glyphs = []
    previous = None
    for c in chars:
        if previous:
            gap = c.x - previous.right
            # Keep authored word spaces. Discard artificial PDFium separators between
            # individually positioned glyphs, but respect visible inter-word gaps.
            em = max(c.em, previous.em)
            word_break = (c.space_before and gap > .12 * em and
                          previous.text.isascii() and c.text.isascii())
            if (gap > .4 * em or word_break) and not (previous.text.isspace() or c.text.isspace()):
                pieces.append(" ")
                glyphs.append(None)
        pieces.append(c.text)
        glyphs.append(c)
        previous = c
    raw = "".join(pieces)
    return Run(raw.strip(), chars[0].x, min(g.y for g in chars),
               max(g.right for g in chars), max(g.bottom for g in chars), median(g.em for g in chars),
               tuple(glyphs[len(raw) - len(raw.lstrip()):len(raw.rstrip())]),
               median(c.baseline for c in chars))


def _lines(tp, raw, bbox):
    left, bottom, right, top = bbox
    glyphs = []
    seen = set()
    unmapped = 0
    matrix = raw.FS_MATRIX()
    ox, oy = ctypes.c_double(), ctypes.c_double()
    space = False
    for i in range(tp.count_chars()):
        code = raw.FPDFText_GetUnicode(tp, i)
        if code in (10, 13) or raw.FPDFText_IsGenerated(tp, i) == 1:
            space = code == 32
            continue
        if code < 32 or 127 <= code < 160:
            unmapped += 1
            continue
        if not 0 < code <= 0x10ffff or 0xd800 <= code <= 0xdfff:
            code = 0xfffd
        if code == 0xfffd or raw.FPDFText_HasUnicodeMapError(tp, i) == 1:
            unmapped += 1
        l, b, r, t = tp.get_charbox(i)
        if r <= left or l >= right or b >= top or t <= bottom:
            continue
        # The PDF text matrix can carry the entire scale (e.g. 1 Tf, 10 0 0 10 Tm).
        scale = math.hypot(matrix.c, matrix.d) if raw.FPDFText_GetMatrix(tp, i, matrix) else 1
        em = max(1.0, raw.FPDFText_GetFontSize(tp, i) * scale)
        baseline = top - (oy.value if raw.FPDFText_GetCharOrigin(tp, i, ox, oy) else b)
        # De-duplicate the same overpaint, never identical words at other positions.
        key = (code, round(l*3), round(b*3), round(r*3), round(t*3), round(em*3),
               raw.FPDFText_GetFontWeight(tp, i), round(raw.FPDFText_GetCharAngle(tp, i), 3))
        if key in seen:
            continue
        seen.add(key)
        glyphs.append(Run(chr(code), l-left, top-t, r-left, top-b, em,
                          baseline=baseline, space_before=space))
        space = False

    # Bucket by baseline. Tight glyph boxes differ for descenders and punctuation.
    rows = []
    for g in sorted(glyphs, key=lambda c: c.baseline):
        if not rows or g.baseline - rows[-1][0].baseline > max(g.em, rows[-1][0].em) * .46:
            rows.append([])
        rows[-1].append(g)
    runs = []
    for row in rows:
        chars = []
        for g in sorted(row, key=lambda c: c.x):
            if chars and g.x - chars[-1].right > max(g.em, chars[-1].em) * 1.05:
                runs.append(_join(chars))
                chars = []
            chars.append(g)
        if chars:
            runs.append(_join(chars))
    return [r for r in runs if r.text], unmapped


def _cuts(items, start, end):
    ordered = sorted(items, key=start)
    far = end(ordered[0])
    for i in range(1, len(ordered)):
        gap = start(ordered[i])-far
        if gap > 0:
            yield gap, i, ordered
        far = max(far, end(ordered[i]))


def _regions(items, depth=0):
    """XY cut on local whitespace. Split interrupted gutters at spanning rows first."""
    if not items:
        return
    if len(items) < 3 or depth >= 20:
        yield items
        return
    em = median(r.em for r in items)
    horizontal = list(_cuts(items, lambda r: r.y, lambda r: r.bottom))
    vertical = list(_cuts(items, lambda r: r.x, lambda r: r.right))
    # Separate isolated edge captions and headings before measuring a gutter.
    # A short centred caption can otherwise look like the first row of a column.
    for gap, i, rows in horizontal:
        if i != 1 and i != len(items)-1:
            continue
        edge = rows[0] if i == 1 else rows[-1]
        if (gap > em * 1.65 or edge.em > em * 1.2
                or re.match(r"^(?:图|表|Fig(?:ure)?\.?|Table)\s*\d", edge.text, re.I)):
            yield from _regions(rows[:i], depth+1)
            yield from _regions(rows[i:], depth+1)
            return
    # A genuine column occupies several baselines. Isolated labels are not columns.
    gutters = [(gap, i, ordered) for gap, i, ordered in vertical if gap >= em
               and min(i, len(items)-i) >= 2]
    bands = [c for c in horizontal if c[0] > em * 1.65]
    # A coincident paragraph break inside two columns is not by itself a spanning object.
    choices = gutters or bands
    if not choices and horizontal:
        # A title or centred caption can interrupt an otherwise clear vertical cut.
        # Only split a tight band when several lines exhibit distinct columns.
        starts = sorted(items, key=lambda r: r.y)
        paired = [a for a, b in zip(starts, starts[1:]) if abs(a.y-b.y) < em*.5
                  and (a.right+em < b.x or b.right+em < a.x)]
        if len(paired) >= 2:
            # A full-width title with the same line gap as the body must not split the
            # columns midway. Prefer cuts isolating a run overlapping the local gutter.
            width = max(g.right for g in items) - min(g.x for g in items)
            crossing = {id(r) for r in items if r.right - r.x > .55 * width}
            choices = [c for c in horizontal if id(c[2][c[1]-1]) in crossing or id(c[2][c[1]]) in crossing]
            if not choices:
                choices = horizontal
    if not choices:
        yield items
        return
    _, i, ordered = max(choices, key=lambda c: (c[0], min(c[1], len(items)-c[1])))
    yield from _regions(ordered[:i], depth+1)
    yield from _regions(ordered[i:], depth+1)


def _figures(page, raw, bbox):
    l, b, r, t = bbox
    shapes = []
    for obj in page.get_objects(filter=[raw.FPDF_PAGEOBJ_IMAGE, raw.FPDF_PAGEOBJ_PATH]):
        x, y, u, v = obj.get_bounds()
        if u <= l or x >= r or y >= t or v <= b:
            continue
        if obj.type == raw.FPDF_PAGEOBJ_PATH and (u-x < 12 or v-y < 12):
            continue
        if obj.type == raw.FPDF_PAGEOBJ_PATH and (u-x)*(v-y) > .92*(r-l)*(t-b):
            continue
        kind = "image" if obj.type == raw.FPDF_PAGEOBJ_IMAGE else "drawing"
        shapes.append(Run(kind, x-l, t-v, u-l, t-y, 1))
    return shapes


def _ordered(lines, shapes, width):
    # Spanning graphics separate the text above and below. Retain every label.
    rest = lines
    for shape in sorted(shapes, key=lambda s: s.y):
        if shape.right - shape.x < .48 * width or not rest:
            continue
        above, inside, below = [], [], []
        for item in rest:
            mid = (item.bottom + item.y)/2
            (above if mid < shape.y else inside if mid <= shape.bottom else below).append(item)
        yield from _regions(above)
        if inside:
            yield inside
        rest = below
    yield from _regions(rest)


def _blocks(page, raw, bbox, lines, shapes, width):
    from .pdf_tables import grids

    rest = lines
    for grid in sorted(grids(page, raw, bbox, lines, _join), key=lambda g: min(r.y for r in g.members)):
        start = min(r.baseline for r in grid.members)
        ids = set(map(id, grid.members))
        yield from _ordered([r for r in rest if r.baseline < start], shapes, width)
        yield grid
        rest = [r for r in rest if r.baseline >= start and id(r) not in ids]
    yield from _ordered(rest, shapes, width)


def parse_pdf(path: Path, *, glyphs=False) -> dict:
    from .doc_parser import _split_inline_bullets
    from .pdf_tables import Grid

    pages, pieces = [], []
    offset = 0

    def emit(text):
        nonlocal offset
        pieces.append(text)
        offset += len(text)

    with _ENGINE:
        import pypdfium2 as pdf
        with pdf.PdfDocument(str(path)) as doc:
            title = (doc.get_metadata_dict().get("Title") or "").strip()
            for n in range(len(doc)):
                with closing(doc[n]) as page:
                    bbox = page.get_bbox()
                    width, height = bbox[2]-bbox[0], bbox[3]-bbox[1]
                    if min(width, height) <= 0:
                        raise ValueError(f"第 {n+1} 页裁切区域无效")
                    with closing(page.get_textpage()) as tp:
                        lines, unmapped = _lines(tp, pdf.raw, bbox)
                    shapes = _figures(page, pdf.raw, bbox)
                    meta = dict(page=n+1, rotation=page.get_rotation(), lines=[], unmapped=unmapped,
                                figures=[dict(kind=s.text, rect=s.rect(width, height)) for s in shapes])
                    pages.append(meta)
                    if n:
                        emit("\n\n")
                    if len(doc) > 1:
                        emit(f"## 第 {n+1} 页\n\n")
                    if not lines:
                        emit("〔本页无可提取文字，请查看原件〕")
                        continue
                    normal = median(r.em for r in lines)
                    def write_run(row, text):
                        start = offset
                        emit(text)
                        line = dict(region=region, start=start, end=offset,
                                    text=text, rect=row.rect(width, height))
                        meta["lines"].append(line)
                        if glyphs and text == row.text:
                            line["glyphs"] = [g.rect(width, height) if g else None for g in row.glyphs]

                    for region, group in enumerate(_blocks(page, pdf.raw, bbox, lines, shapes, width)):
                        if isinstance(group, Grid):
                            if meta["lines"]:
                                emit("\n\n")
                            seen = set()
                            for i, cells in enumerate(group.rows):
                                if i == 1:
                                    emit("\n|" + " --- |" * len(cells))
                                emit("\n|" if i else "|")
                                for cell in cells:
                                    for part in cell:
                                        emit(" ")
                                        value = part.text.replace("|", "\\|")
                                        if id(part) in seen:
                                            # Repeated group labels are context, not duplicate glyphs.
                                            emit(value)
                                        else:
                                            write_run(part, value)
                                            seen.add(id(part))
                                    emit(" |")
                            continue
                        previous = None
                        for row in sorted(group, key=lambda r: (round(r.bottom/normal*2), r.x)):
                            heading = row.em >= normal*1.24 and len(row.text) <= 90
                            if meta["lines"]:
                                if (previous is None or heading or previous.em >= normal*1.24
                                        or row.y-previous.bottom > normal*1.3):
                                    emit("\n\n")
                                elif previous.text[-1].isascii() and row.text[0].isascii():
                                    emit(" ")
                            if heading:
                                emit("# " if row.em >= normal*1.55 else "## ")
                            text = "\n".join(_split_inline_bullets(row.text)) or row.text
                            write_run(row, text)
                            previous = row
    return {"title": title if 0 < len(title) <= 120 else path.stem, "file_type": ".pdf",
            "content": "".join(pieces), "layout": {"revision": REVISION, "pages": pages}}


def crop_png(path: Path, page_number: int, rect, *, scale=2.0) -> bytes:
    """Crop original PDF geometry without a WebView. Input rect is top-left x,y,w,h."""
    import struct
    import zlib

    x, y, w, h = rect
    if not (0 <= x < x+w <= 1 and 0 <= y < y+h <= 1 and 0 < scale <= 6):
        raise ValueError("PDF 区域超出范围")
    with _ENGINE:
        import pypdfium2 as pdf
        with pdf.PdfDocument(str(path)) as doc:
            if not 1 <= page_number <= len(doc):
                raise ValueError("PDF 页码超出范围")
            with closing(doc[page_number-1]) as page:
                for _ in range(page.get_rotation() // 90):
                    x, y, w, h = 1-y-h, x, h, w
                width, height = page.get_size()
                if (not all(math.isfinite(v) and 0 < v*scale <= 1_000_000 for v in (width, height))
                        or (math.ceil(width*scale*w)+2)*(math.ceil(height*scale*h)+2) > _MAX_PIXELS):
                    raise ValueError("PDF 区域过大")
                crop = tuple(max(0, round(v*scale)-.00001)/scale for v in
                             (x*width, (1-y-h)*height, (1-x-w)*width, y*height))
                with closing(page.render(scale=scale, crop=crop, rev_byteorder=True,
                                         force_bitmap_format=pdf.raw.FPDFBitmap_BGR)) as bmp:
                    width, height = bmp.width, bmp.height
                    view = memoryview(bmp.buffer).cast("B")
                    rows = b"".join(b"\0"+view[i*bmp.stride:i*bmp.stride+width*3].tobytes()
                                    for i in range(height))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag+data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
