"""本地整理候选。只缓存可重建的内容特征，权限和执行由提案箱单独处理。"""
from __future__ import annotations

import hashlib
import json
import re
import sqlite3
import unicodedata
from collections import defaultdict
from dataclasses import dataclass
from urllib.parse import urlsplit
from zlib import crc32

from app.services.action_history import fingerprint


@dataclass(frozen=True)
class Suggestion:
    signature: str  # 忽略按业务事实去重，不因刷新时间或重建索引而变化
    snapshot: str   # 执行则要求具体版本、目标和展示内容都未变化
    view: dict
    target: dict


def _suggest(kind, label, subject, before, after, reason, *, identity, guard, source=None,
             other=None, target=None, concept_id=None):
    view = dict(kind=kind, label=label, subject=subject, before=before, after=after, reason=reason,
                actionable=target is not None, source_id=source["id"] if source else None,
                version_id=source["version"] if source else None, other_id=other["id"] if other else None,
                other_version_id=other.get("version") if other else None)
    if concept_id:
        view["concept_id"] = concept_id
    return Suggestion(fingerprint([kind, identity]), fingerprint([view, target, guard]), view, target or {})


def _norm(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def _source_features(body: str) -> dict:
    # 相似性只用于提示人工对照。长文抽取首、中、尾，避免只因相同前言给出建议。
    sample = body
    if len(body) > 6144:
        mid = len(body) // 2
        sample = "\n".join((body[:2048], body[mid-1024:mid+1024], body[-2048:]))
    text = _norm(sample)
    shingles = set()
    if len(text) >= 96:
        for i in range(len(text) - 7):
            shingles.add(crc32(text[i:i+8].encode()))
    return {"hash": hashlib.sha256(body.encode()).hexdigest() if body.strip() else None,
            "sample": sorted(shingles)[:96] if len(shingles) >= 24 else []}


def _note_features(body: str) -> dict:
    # 引用只认正文。对未闭合的代码围栏也保守处理，避免将示例绑定为资料。
    lines = []
    fence = ""
    for line in body.splitlines():
        # 嵌套引用和列表项可以作为代码围栏的外层容器。
        line = re.sub(r"^(?: {0,3}>[ \t]?)+", "", line)
        line = re.sub(r"^ {0,3}(?:[-+*]|\d{1,9}[.)])[ \t]+(?=`{3,}|~{3,})", "", line)
        if fence:
            marker = line.strip()
            if len(marker) >= len(fence) and set(marker) == {fence[0]}:
                fence = ""
            continue
        match = re.match(r"^\s*(`{3,}|~{3,})", line)
        if match:
            fence = match[1]
        elif not line.startswith(("    ", "\t")):
            lines.append(line)
    text = re.sub(r"(`+).*?\1", "", "\n".join(lines), flags=re.S)
    explicit = set(re.findall(r"(?<!\\)\[\[source:([^\s|\]\\]{1,200})(?:\\?\|[^\]\n]*)?\]\]", text))
    titles = {fingerprint(_norm(x)) for x in re.findall(r"(?<!\\)《([^《》\n]{4,240})》", text)}
    return {"hash": fingerprint(body), "refs": sorted(explicit), "titles": sorted(titles)}


def update_features(conn: sqlite3.Connection, limit: int = 32) -> tuple[int, bool]:
    """每次只读取一批尚未提取特征的正文。修改或清理正文时由数据库同步作废。"""
    count = 0
    for kind, query, extract in (
        ("source", """SELECT v.id, v.parsed_content
             FROM source_documents d JOIN source_versions v ON v.id=d.current_version_id AND v.source_id=d.id
             WHERE d.deleted_at IS NULL AND d.archived_at IS NULL""", _source_features),
        ("note", """SELECT v.id, v.content FROM standalone_notes v
             WHERE v.deleted_at IS NULL AND v.source_id IS NULL""", _note_features),
    ):
        rows = conn.execute(query + """ AND NOT EXISTS (
            SELECT 1 FROM organization_features f WHERE f.kind=? AND f.object_id=v.id) LIMIT ?""",
                            (kind, limit - count + 1))
        for key, body in rows:
            if count >= limit:
                return count, True
            features = extract(body or "")
            conn.execute("INSERT INTO organization_features VALUES (?,?,?)",
                         (kind, key, json.dumps(features, ensure_ascii=False)))
            count += 1
    return count, False


def _clean_title(doc: dict) -> tuple[str, str] | None:
    if doc["source_type"] not in {"url", "web", "webpage"}:
        return None
    try:
        host = (urlsplit(doc["source_name"] or "").hostname or "").lower().removeprefix("www.")
    except ValueError:
        return None
    if not host:
        return None
    names = {host, "www." + host}
    for domain, label in (("zhihu.com", "知乎"), ("csdn.net", "csdn博客"),
                          ("wikipedia.org", "维基百科，自由的百科全书"), ("weixin.qq.com", "微信公众平台")):
        if host == domain or host.endswith("." + domain):
            names.add(label)
    parts = re.split(r"\s+[–—-]\s+|\s*[|｜]\s*", doc["title"])
    if len(parts) < 2 or _norm(parts[-1]) not in names:
        return None
    cleaned = doc["title"][:-len(parts[-1])].rstrip().rstrip("-–—|｜").strip()
    if 3 <= len(cleaned) <= 240:
        return cleaned, host
    return None


def _duplicates(docs):
    hashes, index = {}, defaultdict(list)
    for doc in docs:
        features = doc["features"]
        if not features:
            continue
        exact = features["hash"]
        if not exact:
            continue
        samples = set(features["sample"])
        match = hashes.get(exact)
        if match:
            label, reason = "正文相同", "两份当前版本的解析正文完全一致，原件可能不同。"
        else:
            hashes[exact] = doc
            overlap = defaultdict(int)
            for token in samples:
                for key in index[token]:
                    overlap[key] += 1
                # 共享导航栏或页眉不能使候选桶无限增长。
                if len(index[token]) < 32:
                    index[token].append(exact)
            if not overlap:
                continue
            key = max(overlap, key=overlap.get)
            match = hashes[key]
            union = sorted(samples.union(match["features"]["sample"]))[:96]
            shared = samples.intersection(match["features"]["sample"])
            ratio = sum(x in shared for x in union) / len(union)
            if ratio < .72:
                continue
            same_title = _norm(doc["title"]) == _norm(match["title"])
            label = "疑似修订版本" if same_title else "正文相似"
            reason = ("标题相同，" if same_title else "") + f"正文抽样片段约 {ratio:.0%} 重合，请对照核实。"
        yield _suggest("duplicate", label, "对照两份资料", match["title"], doc["title"], reason,
                       identity=[match["id"], doc["id"], match["features"]["hash"], exact],
                       guard=[doc["revision"], match["revision"]], source=match, other=doc)


def _concepts(conn):
    # 仅对活跃版本有实际提及的概念给出核对入口。别名相同也不等于语义相同。
    entries = conn.execute("""
        WITH active AS (
            SELECT DISTINCT concept_id id FROM galaxy_current_mentions WHERE concept_id IS NOT NULL
        )
        SELECT c.id,c.canonical_label,a.alias FROM active JOIN concepts c ON c.id=active.id
        LEFT JOIN concept_aliases a ON a.concept_id=c.id ORDER BY c.id,a.alias""")
    labels, seen = {}, set()
    for key, name, alias in entries:
        for token in (name, alias):
            if not token or len(_norm(token)) < 2:
                continue
            other, title = labels.setdefault(_norm(token), (key, name))
            if other == key or (other, key) in seen:
                continue
            seen.add((other, key))
            yield _suggest("concept", "疑似同义概念", "在星图核对", title, name,
                           f"两个概念的名称或别名均含「{token}」，请在星图核对来源后决定是否合并。",
                           identity=[other, key, title, name, _norm(token)], guard=None,
                           concept_id=other, other={"id": key})


def candidates(conn: sqlite3.Connection, selected: list[list] | None = None):
    """提交时只计算选定写操作的依据，不重新做查重、概念核对和未选随记分析。"""
    scanning = selected is None
    scopes = selected or []
    kinds = {kind for kind, _, _ in scopes}
    source_ids = json.dumps([key for _, key, _ in scopes])
    note_ids = json.dumps([key for kind, _, key in scopes if kind == "link"])
    docs = {}
    by_title = defaultdict(list)
    query = """
        SELECT d.id,d.title,d.source_type,d.source_name,d.revision,v.id version,v.content_hash,
               f.features,EXISTS(SELECT 1 FROM space_items i JOIN spaces s ON s.id=i.space_id
                 WHERE i.item_type='source' AND i.item_id=d.id AND s.deleted_at IS NULL) classified
        FROM source_documents d JOIN source_versions v ON v.id=d.current_version_id AND v.source_id=d.id
        LEFT JOIN organization_features f ON f.kind='source' AND f.object_id=v.id
        WHERE d.deleted_at IS NULL AND d.archived_at IS NULL"""
    if not scanning:
        query += " AND d.id IN (SELECT value FROM json_each(?))"
    for row in conn.execute(query + " ORDER BY d.id", () if scanning else (source_ids,)):
        doc = dict(row)
        doc["features"] = json.loads(row["features"]) if scanning and row["features"] else None
        docs[doc["id"]] = doc
        by_title[fingerprint(_norm(doc["title"]))].append(doc["id"])

    spaces = []
    graph_tags = defaultdict(set)
    if scanning or "space" in kinds:
        spaces = [(s["id"], s["name"], s["created_at"]) for s in conn.execute(
            "SELECT id,name,created_at FROM spaces WHERE deleted_at IS NULL ORDER BY id")
                  if len(_norm(s["name"])) >= 2]
    graph_query = """SELECT g.source_version_id,g.tags FROM knowledge_graphs g
            JOIN source_documents d ON d.id=g.source_id AND d.current_version_id=g.source_version_id
            WHERE g.deleted_at IS NULL AND g.archived_at IS NULL AND g.source_detached_at IS NULL
              AND g.tags IS NOT NULL"""
    if not scanning:
        graph_query += " AND g.source_id IN (SELECT value FROM json_each(?))"
    for row in conn.execute(graph_query, () if scanning else (source_ids,)) if spaces else ():
        try:
            tags = json.loads(row["tags"])
        except ValueError:
            continue
        if isinstance(tags, list):
            graph_tags[row[0]].update(_norm(tag) for tag in tags if isinstance(tag, str))

    for doc in docs.values():
        identity = [doc["id"], doc["content_hash"]]
        cleaned = _clean_title(doc)
        if cleaned:
            title, host = cleaned
            yield _suggest("title", "清理网页标题", doc["title"], doc["title"], title,
                           f"标题末尾与来源站点 {host} 一致。只修改资料库显示名称。",
                           identity=[identity, doc["title"], title], guard=doc["revision"],
                           source=doc, target={"title": title})
        if doc["classified"]:
            continue
        name = _norm(cleaned[0] if cleaned else doc["title"])
        matches = [(sid, label, created) for sid, label, created in spaces
                   if _norm(label) in name or _norm(label) in graph_tags[doc["version"]]]
        if len(matches) == 1:
            sid, label, created = matches[0]
            basis = "资料标题包含专题名称" if _norm(label) in name else "当前版本的脉络标签与专题同名"
            yield _suggest("space", "加入专题", doc["title"], "未归类", label, basis + "，只添加归属。",
                           identity=[identity, sid, label], guard=[doc["revision"], created],
                           source=doc, target={"space_id": sid, "created": created})

    if not scanning and "link" not in kinds:
        return
    note_query = """SELECT n.id,n.title,f.features FROM standalone_notes n
            JOIN organization_features f ON f.kind='note' AND f.object_id=n.id
            WHERE n.deleted_at IS NULL AND n.source_id IS NULL"""
    if not scanning:
        note_query += " AND n.id IN (SELECT value FROM json_each(?))"
    all_titles = scanning
    for nid, title, raw in conn.execute(note_query + " ORDER BY n.id", () if scanning else (note_ids,)):
        note = json.loads(raw)
        refs = set(note["refs"])
        if not refs and note["titles"]:
            # 仅书名匹配要同时排除其他资料同名的歧义。
            if not all_titles:
                by_title.clear()
                for key, name in conn.execute("""SELECT id,title FROM source_documents
                        WHERE deleted_at IS NULL AND archived_at IS NULL AND current_version_id IS NOT NULL"""):
                    by_title[fingerprint(_norm(name))].append(key)
                all_titles = True
            for key in note["titles"]:
                refs.update(by_title[key])
        if len(refs) != 1:
            continue
        doc = docs.get(next(iter(refs)))
        if doc:
            reason = "随记含这份资料的明确双链" if note["refs"] else "随记书名号中的标题只匹配这一份资料"
            yield _suggest("link", "关联随记与资料", title or "未命名随记", "未关联资料", doc["title"],
                           reason + "，不修改随记正文。", identity=[nid, note["hash"], doc["id"]],
                           guard=[doc["revision"], note["hash"]], source=doc, other={"id": nid},
                           target={"note_id": nid})
    if scanning:
        yield from _duplicates(docs.values())
        yield from _concepts(conn)
