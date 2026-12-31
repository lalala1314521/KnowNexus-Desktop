"""Turn-scoped material handles. Never dereference remote URLs or model-supplied paths."""
from __future__ import annotations

import base64
from bisect import bisect_right
import hashlib
import json
import re
import secrets
from urllib.parse import urlsplit
from zipfile import BadZipFile, ZipFile

from app.memory.repos import source_repo, source_scope_repo
from app.services.action_history import ActionConflict
from app.services import source_layout, source_storage
from app.services.board_images import MAX_BYTES

_URL = re.compile(r"https?://[^\s<>\"']+", re.I)
_ATTACHMENT = re.compile(r"/api/v1/workspace/attachments/([a-f0-9]{64}\.(?:png|jpe?g|gif|webp))")


def _valid_url(url):
    try:
        parts = urlsplit(url)
        if parts.port == 0:
            return False
        return (len(url) <= 2048 and _URL.fullmatch(url) and parts.hostname
                and parts.username is None and "\\" not in url and not re.search(r"[\x00-\x20\x7f]", url))
    except ValueError:
        return False


def _pdf_regions(page):
    # Contained vector paths are components of the same illustration. Do not
    # merge separate adjacent images, or mistake a table for structured rows.
    rects = []
    for region in sorted(page["figures"], key=lambda f: -f["rect"][2]*f["rect"][3]):
        x, y, w, h = region["rect"]
        if w <= 0 or h <= 0 or any(a <= x and b <= y and x+w <= a+c+1e-6 and y+h <= b+d+1e-6
                                 for a, b, c, d in rects):
            continue
        # Match normalizeAnchorRect in boardOverlayUtils before receipt hashing.
        x, y, w, h = (int(v*1_000_000+.5) for v in (x, y, w, h))
        w, h = min(w, 1_000_000-x), min(h, 1_000_000-y)
        if min(x, y) >= 0 and min(w, h) > 0:
            rects.append(tuple(v // 1_000_000 if v % 1_000_000 == 0 else v / 1_000_000
                               for v in (x, y, w, h)))
    for i, rect in enumerate(sorted(rects, key=lambda r: (r[1], r[0])), 1):
        x, y, w, h = rect
        captions = [line for line in page["lines"]
                    if y+h-.01 <= line["rect"][1] <= y+h+.07
                    and x-.05 <= line["rect"][0] <= x+w
                    and re.match(r"^(?:图|表|Fig(?:ure)?\.?|Table)\s*[\d一二三四五六七八九十]", line["text"], re.I)]
        label = min(captions, key=lambda line: line["rect"][1]) if captions else None
        yield dict(kind="image", page=page["page"], rect=rect, origin="pdf",
                   title=label["text"] if label else f"第 {page['page']} 页区域 {i}",
                   **({k: label[k] for k in ("start", "end")} if label else {}))


def _materials(layout, text):
    original = layout["original"]
    for page in original.get("pages", []):
        yield from _pdf_regions(page)
    for pic in original.get("images", []):
        yield dict(**pic, origin="docx", kind="image", title=text[pic["start"]:pic["end"]])
    for cell in original.get("cells", []):
        if cell.get("mime") == "image/png":
            yield {**cell, "origin": "ipynb", "kind": "image", "title": text[cell["start"]:cell["end"]]}
    for block in layout["blocks"]:
        if block["kind"] != "table":
            continue
        start = min([block["start"], *(a for a, _ in block["related"])])
        stop = block["end"]
        if any(a < stop and start < b for a, b in original.get("merged_tables", ())):
            yield dict(kind="table", start=start, end=stop, origin="merged", available=False,
                       title="含合并单元格的原表", reason="无法确认合并单元格的对应关系，请从原件框选。")
            continue
        yield dict(kind="table", start=start, end=stop, origin="markdown",
                   title=text[start:stop].splitlines()[0].strip(" |")[:120],
                   available=stop-start <= 500_000)
    for asset in layout["assets"]:
        a, b = asset["target"]
        url = text[a:b].strip()
        title = text[slice(*asset["label"])] or ("图片" if asset["kind"] == "image" else "链接")
        item = dict(kind=asset["kind"], start=asset["start"], end=asset["end"], title=title)
        if asset["kind"] == "image":
            match = _ATTACHMENT.fullmatch(url)
            yield dict(**item, origin="attachment", available=bool(match), filename=match[1] if match else "")
        elif _valid_url(url):
            yield dict(**item, origin="url", url=url)


def _version(conn, workspace, key):
    predicate, params = source_scope_repo.scope_sql(
        conn, source_version_ids=workspace.ids, source_scope_id=workspace.scope_id)
    row = conn.execute(f"""SELECT d.title, d.current_version_id FROM source_versions v
        JOIN source_documents d ON d.id=v.source_id WHERE v.id=? AND ({predicate})
        AND d.deleted_at IS NULL AND d.archived_at IS NULL AND v.parse_status='ready'""",
                       (key, *params)).fetchone()
    if not row:
        raise ActionConflict("请先在当前范围定位可读资料版本。")
    version = source_repo._read_version(conn, key)
    stamp = (version["source_id"], row["current_version_id"], version["content_hash"],
             version.get("original_content_hash"), version.get("object_key"),
             hashlib.sha256(version["parsed_content"].encode()).hexdigest())
    return version, stamp, row["title"]


def catalog(conn, workspace, args):
    key = args.source_version_id or (workspace.ids[0] if workspace.ids and len(workspace.ids) == 1 else "")
    version, stamp, _ = _version(conn, workspace, key)
    cache = workspace.materials
    if args.asset_cursor:
        previous = workspace.asset_pages.get(args.asset_cursor)
        if not previous or previous[:2] != (key, stamp):
            raise ActionConflict("素材游标已失效，请重新读取。")
        _, _, offset, items, status = previous
    else:
        layout = source_layout.version_layout(version, glyphs=False)
        items = list(_materials(layout, version["parsed_content"]))
        blocks = layout["blocks"]
        starts = [b["start"] for b in blocks]
        for item in items:
            ix = bisect_right(starts, item.get("start", -1))-1
            if ix >= 0:
                item["block"] = blocks[ix]["id"]
        status = layout["original"]["status"]
        offset = 0
    rows = []
    for item in items[offset:offset+10]:
        record = {k: item[k] for k in ("kind", "page", "rect", "start", "end", "block") if k in item}
        record["title"] = item["title"][:120]
        if item["kind"] == "link":
            record["url"] = item["url"][:300]
        if item.get("available", True):
            token = secrets.token_hex(8)
            cache[token] = (key, stamp, item)
            record["asset_id"] = token
        else:
            record["unavailable"] = item.get("reason", "未保留本地图片或原表过大，请手动选取。")
        rows.append(record)
    cursor = None
    if len(items) > offset + len(rows):
        cursor = secrets.token_hex(8)
        workspace.asset_pages[cursor] = (key, stamp, offset+len(rows), items, status)
    return dict(source_version_id=key, view="assets", assets=rows, total=len(items), original_status=status,
                next_asset_cursor=cursor, basis="仅目录、标题或图注，未读图。仅按用户指定用 add_asset，歧义请先澄清。")


def _image(version, item):
    if item["origin"] == "attachment":
        from app.services.board_images import read_attachment
        return read_attachment(item["filename"])
    key = version["object_key"]
    if not source_storage.object_matches_hash(key, version["original_content_hash"]):
        raise ActionConflict("原件已失效，请重新定位素材。")
    path = source_storage.object_path(key)
    if item["origin"] == "pdf":
        from app.tools.pdf_layout import crop_png
        return crop_png(path, item["page"], item["rect"])
    if item["origin"] == "docx":
        with ZipFile(path) as doc:
            part = doc.getinfo(item["part_name"].lstrip("/"))
            if part.file_size <= MAX_BYTES:
                return doc.read(part)
    if item["origin"] == "ipynb":
        cell = json.loads(path.read_text(encoding="utf-8-sig"))["cells"][item["cell_index"]]
        raw = cell["outputs"][item["output_index"]]["data"]["image/png"]
        payload = "".join("".join(raw).split())
        if len(payload) <= 4*((MAX_BYTES+2)//3):
            return base64.b64decode(payload, validate=True)
    raise ActionConflict("原件图像过大或不支持，请手动框选。")


def prepare(conn, workspace, handles, images):
    prepared = {}
    versions = {}
    for token in handles:
        if token not in workspace.materials:
            raise ActionConflict("必须使用本轮已读取的素材编号。")
        key, stamp, item = workspace.materials[token]
        if key not in versions:
            versions[key] = _version(conn, workspace, key)
        version, current, title = versions[key]
        if current != stamp:
            raise ActionConflict("来源已换版，请重新查看素材目录。")
        anchor = dict(sourceId=stamp[0], versionId=key, sourceTitle=title)
        kind = item["kind"]
        card = dict(kind=kind, title=item["title"][:120], body="", sourceAnchor=anchor)
        if "start" in item:
            a, b = item["start"], item["end"]
            anchor.update(charStart=a, charEnd=b)
        if kind == "table":
            card.update(body=version["parsed_content"][a:b], tableVersion=1, width=460, height=300)
        elif kind == "link":
            card.update(linkUrl=item["url"])
        else:
            if "rect" in item:
                anchor.update(page=item["page"], rect=dict(zip(("x", "y", "w", "h"), item["rect"])))
            try:
                url = images.stage(_image(version, item))
            except (OSError, ValueError, RuntimeError, KeyError, IndexError, BadZipFile) as exc:
                raise ActionConflict("原件图片不可用，请重新读取或手动框选。") from exc
            card.update(imageUrl=url, imageAlt=card["title"], width=360)
        prepared[token] = card
    return prepared


def verify(conn, workspace, prepared):
    checked = set()
    for token in prepared:
        key, stamp, _ = workspace.materials[token]
        if key not in checked:
            if _version(conn, workspace, key)[1] != stamp:
                raise ActionConflict("提交时素材来源已变化，整组未提交。")
            checked.add(key)
