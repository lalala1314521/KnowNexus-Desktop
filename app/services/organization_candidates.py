"""本地整理候选。只缓存可重建的内容特征，权限和执行由提案箱单独处理。"""
from __future__ import annotations

import hashlib
import json
import operator
import re
import sqlite3
import threading
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass
from functools import lru_cache
from urllib.parse import urlsplit
from zlib import crc32

from app.memory.repos import organization_repo as repo
from app.services.action_history import fingerprint


_WEB_SOURCE_TYPES = frozenset({"url", "web", "webpage"})
_DOMAIN_LABELS = (
    ("zhihu.com", "知乎"),
    ("csdn.net", "csdn博客"),
    ("wikipedia.org", "维基百科，自由的百科全书"),
    ("weixin.qq.com", "微信公众平台"),
)
_TITLE_SPLIT_RE = re.compile(r"\s+[–—-]\s+|\s*[|｜]\s*")
_QUOTE_PREFIX_RE = re.compile(r"^(?: {0,3}>[ \t]?)+")
_LIST_FENCE_RE = re.compile(r"^ {0,3}(?:[-+*]|\d{1,9}[.)])[ \t]+(?=`{3,}|~{3,})")
_FENCE_START_RE = re.compile(r"^\s*(`{3,}|~{3,})")
_INLINE_CODE_RE = re.compile(r"(`+).*?\1", flags=re.S)
_EXPLICIT_REF_RE = re.compile(r"(?<!\\)\[\[source:([^\s|\]\\]{1,200})(?:\\?\|[^\]\n]*)?\]\]")
_BOOK_TITLE_RE = re.compile(r"(?<!\\)《([^《》\n]{4,240})》")
_ITEMGETTER_1 = operator.itemgetter(1)

_MAX_SAMPLE_CACHE = 4096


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
    if not text.isascii():
        text = unicodedata.normalize("NFKC", text)
    return " ".join(text.casefold().split())


_sample_cache_lock = threading.Lock()
_sample_cache: dict[str, list[int]] = {}


def _source_features(body: str) -> dict:
    # 相似性只用于提示人工对照。长文抽取首、中、尾，避免只因相同前言给出建议。
    if not body or body.isspace():
        return {"hash": None, "sample": []}
    body_hash = hashlib.sha256(body.encode()).hexdigest()
    with _sample_cache_lock:
        cached_sample = _sample_cache.get(body_hash)
    if cached_sample is not None:
        return {"hash": body_hash, "sample": list(cached_sample)}
    sample = body
    if len(body) > 6144:
        mid = len(body) // 2
        sample = "\n".join((body[:2048], body[mid - 1024:mid + 1024], body[-2048:]))
    text = _norm(sample)
    n = len(text)
    if n >= 96:
        _crc = crc32
        if text.isascii():
            mv = memoryview(text.encode("ascii"))
            shingles = {_crc(mv[i:i + 8]) for i in range(n - 7)}
        else:
            uniq = {text[i:i + 8] for i in range(n - 7)}
            shingles = {_crc(s.encode()) for s in uniq}
        m = len(shingles)
        if m >= 24:
            if m > 320:
                cutoff = (160 << 32) // m
                small = [x for x in shingles if x < cutoff]
                result_sample = sorted(small)[:96] if len(small) >= 96 else sorted(shingles)[:96]
            else:
                result_sample = sorted(shingles)[:96]
        else:
            result_sample = []
    else:
        result_sample = []
    with _sample_cache_lock:
        if len(_sample_cache) >= _MAX_SAMPLE_CACHE:
            _sample_cache.clear()
        _sample_cache[body_hash] = result_sample
    return {"hash": body_hash, "sample": list(result_sample)}


def _note_features(body: str) -> dict:
    # 引用只认正文。对未闭合的代码围栏也保守处理，避免将示例绑定为资料。
    if "[[source:" not in body and "《" not in body and "`" not in body:
        return {"hash": fingerprint(body), "refs": [], "titles": []}
    lines = []
    fence = ""
    for line in body.splitlines():
        # 嵌套引用和列表项可以作为代码围栏的外层容器。
        if ">" in line:
            line = _QUOTE_PREFIX_RE.sub("", line)
        if "`" in line or "~" in line:
            line = _LIST_FENCE_RE.sub("", line)
        if fence:
            marker = line.strip()
            if len(marker) >= len(fence) and set(marker) == {fence[0]}:
                fence = ""
            continue
        match = _FENCE_START_RE.match(line)
        if match:
            fence = match[1]
        elif not line.startswith(("    ", "\t")):
            lines.append(line)
    text = "\n".join(lines)
    if "`" in text:
        text = _INLINE_CODE_RE.sub("", text)
    explicit = set(_EXPLICIT_REF_RE.findall(text)) if "[[source:" in text else set()
    titles = {fingerprint(_norm(x)) for x in _BOOK_TITLE_RE.findall(text)} if "《" in text else set()
    return {"hash": fingerprint(body), "refs": sorted(explicit), "titles": sorted(titles)}


# Only the last batch position is retained. It is a hint, never proof of completeness.
_cursor_lock = threading.Lock()
_resume: tuple[str, str, int] | None = None


def continuing(key: str) -> bool:
    with _cursor_lock:
        return _resume is not None and _resume[0] == key


def update_features(conn: sqlite3.Connection, limit: int = 32, *, key: str = "") -> tuple[int, bool]:
    """按行号续扫，最后一批回绕复查。每批在调用方的写事务中落盘。"""
    global _resume
    with _cursor_lock:
        cursor = _resume if key and _resume and _resume[0] == key else None
    batch = []
    more = False
    kinds = [("source", _source_features), ("note", _note_features)]
    if cursor and cursor[1] == "note":
        kinds.reverse()
    for kind, extract in kinds:
        after = cursor[2] if cursor and cursor[1] == kind else 0
        remaining = limit - len(batch)
        rows = repo.pending(conn, kind, after, remaining + 1)
        for _, identifier, body in rows[:remaining]:
            payload = json.dumps(extract(body or ""), ensure_ascii=False, separators=(",", ":"))
            batch.append((kind, identifier, payload))
        if len(rows) > remaining:
            more = True
            break
    repo.insert_features_batch(conn, batch)
    if key:
        with _cursor_lock:
            _resume = (key, kind, rows[remaining - 1][0] if remaining else 0) if more else None
    return len(batch), more


def _clean_title(doc: dict) -> tuple[str, str] | None:
    if doc["source_type"] not in _WEB_SOURCE_TYPES:
        return None
    source_name = doc["source_name"]
    if not source_name:
        return None
    try:
        host = (urlsplit(source_name).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return None
    if not host:
        return None
    parts = _TITLE_SPLIT_RE.split(doc["title"])
    if len(parts) < 2:
        return None
    tail_norm = _norm(parts[-1])
    if tail_norm != host and tail_norm != "www." + host:
        matched = False
        for domain, label in _DOMAIN_LABELS:
            if (host == domain or host.endswith("." + domain)) and tail_norm == label:
                matched = True
                break
        if not matched:
            return None
    cleaned = doc["title"][:-len(parts[-1])].rstrip().rstrip("-–—|｜").strip()
    if 3 <= len(cleaned) <= 240:
        return cleaned, host
    return None


def _make_duplicate_suggestion(match: dict, doc: dict, ratio: float | None) -> Suggestion:
    def body_hash(doc):
        value = doc["features"]
        return (json.loads(value) if isinstance(value, str) else value)["hash"]

    match_hash, doc_hash = body_hash(match), body_hash(doc)
    if ratio is None:
        label = "正文相同"
        reason = "两份当前版本的解析正文完全一致，原件可能不同。"
    else:
        same_title = _norm(doc["title"]) == _norm(match["title"])
        label = "疑似修订版本" if same_title else "正文相似"
        reason = ("标题相同，" if same_title else "") + f"正文抽样片段约 {ratio:.0%} 重合，请对照核实。"
    return _suggest(
        "duplicate",
        label,
        "对照两份资料",
        match["title"],
        doc["title"],
        reason,
        identity=[match["id"], doc["id"], match_hash, doc_hash],
        guard=[doc["revision"], match["revision"]],
        source=match,
        other=doc,
    )


class _DuplicateIndex:
    @staticmethod
    def build(features: tuple[str, ...]) -> tuple:
        """Keep the original first-match tie break and 32-document posting limit.

        The index lives only during a rebuild. Cache matched positions, never
        an inverted index full of every document's shingles or mutable proposals.
        """
        first = {}
        buckets = {}
        overflow = {}
        matches = []
        for idx, raw in enumerate(features):
            doc = json.loads(raw)
            exact = doc["hash"]
            if not exact:
                continue
            if exact in first:
                matches.append((first[exact], idx, None))
                continue
            first[exact] = idx
            overlap = Counter()
            omitted = 0
            samples = set(doc["sample"])
            for token in samples:
                bucket = buckets.get(token)
                if bucket is None:
                    buckets[token] = [idx]
                    continue
                overlap.update(bucket)
                if len(bucket) < 32:
                    bucket.append(idx)
                else:
                    omitted += 1
            overflow[idx] = omitted
            if not overlap:
                continue
            best, count = max(overlap.items(), key=_ITEMGETTER_1)
            # Even if every capped posting matched, this pair cannot reach 72%.
            if count + overflow[best] < 0.72 * len(samples):
                continue
            other = set(json.loads(features[best])["sample"])
            union = sorted(samples | other)[:96]
            ratio = sum(x in samples and x in other for x in union) / len(union)
            if ratio >= 0.72:
                matches.append((best, idx, ratio))
        return tuple(matches)


@lru_cache(maxsize=1)
def _duplicate_matches(features: tuple[str, ...]) -> tuple:
    return _DuplicateIndex.build(features)


def _duplicates(docs, *, reuse=False):
    # Tests and callers with freshly computed features may supply the decoded value.
    rows = [doc for doc in docs if doc["features"]]
    features = tuple(raw if isinstance(raw, str) else json.dumps(raw)
                     for raw in (doc["features"] for doc in rows))
    matches = _duplicate_matches(features) if reuse else _DuplicateIndex.build(features)
    for left, right, ratio in matches:
        yield _make_duplicate_suggestion(rows[left], rows[right], ratio)


def _concepts(entries):
    # 仅对活跃版本有实际提及的概念给出核对入口。别名相同也不等于语义相同。
    labels: dict[str, tuple[str, str]] = {}
    seen: set[tuple[str, str]] = set()
    last_key: str | None = None
    last_name_norm = ""
    for key, name, alias in entries:
        if key != last_key:
            last_key = key
            last_name_norm = _norm(name) if name else ""
            if last_name_norm and len(last_name_norm) >= 2:
                other, title = labels.setdefault(last_name_norm, (key, name))
                if other != key and (other, key) not in seen:
                    seen.add((other, key))
                    yield _suggest(
                        "concept",
                        "疑似同义概念",
                        "在星图核对",
                        title,
                        name,
                        f"两个概念的名称或别名均含「{name}」，请在星图核对来源后决定是否合并。",
                        identity=[other, key, title, name, last_name_norm],
                        guard=None,
                        concept_id=other,
                        other={"id": key},
                    )
        if alias:
            alias_norm = _norm(alias)
            if len(alias_norm) >= 2:
                other, title = labels.setdefault(alias_norm, (key, name))
                if other != key and (other, key) not in seen:
                    seen.add((other, key))
                    yield _suggest(
                        "concept",
                        "疑似同义概念",
                        "在星图核对",
                        title,
                        name,
                        f"两个概念的名称或别名均含「{alias}」，请在星图核对来源后决定是否合并。",
                        identity=[other, key, title, name, alias_norm],
                        guard=None,
                        concept_id=other,
                        other={"id": key},
                    )


def _normalize_spaces(raw_spaces: list[tuple[str, str, str]]) -> list[tuple[str, str, str, str]]:
    result = []
    for sid, label, created in raw_spaces:
        norm_label = _norm(label)
        if len(norm_label) >= 2:
            result.append((sid, label, norm_label, created))
    return result


def _parse_graph_tags(raw_tags: list[tuple[str, str]]) -> dict[str, set[str]]:
    graph_tags: dict[str, set[str]] = defaultdict(set)
    for ver_id, raw in raw_tags:
        try:
            tags = json.loads(raw)
        except ValueError:
            continue
        if isinstance(tags, list):
            target = graph_tags[ver_id]
            for tag in tags:
                if isinstance(tag, str):
                    target.add(_norm(tag))
    return graph_tags


def _doc_suggestions(
    doc: dict,
    norm_spaces: list[tuple[str, str, str, str]],
    graph_tags: dict[str, set[str]],
) -> list[Suggestion]:
    out: list[Suggestion] = []
    identity = [doc["id"], doc["content_hash"]]
    cleaned = _clean_title(doc)
    if cleaned:
        title, host = cleaned
        out.append(
            _suggest(
                "title",
                "清理网页标题",
                doc["title"],
                doc["title"],
                title,
                f"标题末尾与来源站点 {host} 一致。只修改资料库显示名称。",
                identity=[identity, doc["title"], title],
                guard=doc["revision"],
                source=doc,
                target={"title": title},
            )
        )
    if doc["classified"] or not norm_spaces:
        return out
    name = _norm(cleaned[0] if cleaned else doc["title"])
    tags = graph_tags.get(doc["version"])
    match_one = None
    for sid, label, norm_label, created in norm_spaces:
        in_name = norm_label in name
        if in_name or (tags and norm_label in tags):
            if match_one is not None:
                return out
            match_one = (sid, label, created, in_name)
    if match_one is not None:
        sid, label, created, in_name = match_one
        basis = "资料标题包含专题名称" if in_name else "当前版本的脉络标签与专题同名"
        out.append(
            _suggest(
                "space",
                "加入专题",
                doc["title"],
                "未归类",
                label,
                basis + "，只添加归属。",
                identity=[identity, sid, label],
                guard=[doc["revision"], created],
                source=doc,
                target={"space_id": sid, "created": created},
            )
        )
    return out


def _note_suggestion(
    nid: str,
    title: str,
    note: dict,
    docs: dict[str, dict],
    by_title: dict[str, list[str]],
) -> Suggestion | None:
    refs = set(note["refs"])
    if not refs and note["titles"]:
        for key in note["titles"]:
            matches = by_title.get(key)
            if matches:
                refs.update(matches)
    if len(refs) != 1:
        return None
    doc = docs.get(next(iter(refs)))
    if not doc:
        return None
    reason = "随记含这份资料的明确双链" if note["refs"] else "随记书名号中的标题只匹配这一份资料"
    return _suggest(
        "link",
        "关联随记与资料",
        title or "未命名随记",
        "未关联资料",
        doc["title"],
        reason + "，不修改随记正文。",
        identity=[nid, note["hash"], doc["id"]],
        guard=[doc["revision"], note["hash"]],
        source=doc,
        other={"id": nid},
        target={"note_id": nid},
    )


_FIELDS = ("id", "title", "source_type", "source_name", "revision", "version", "content_hash", "classified", "features")


def _generate(inputs: repo.Inputs, *, execution: sqlite3.Connection | None = None, reuse=False):
    docs = {row[0]: dict(zip(_FIELDS, row, strict=True)) for row in inputs.docs}
    spaces = _normalize_spaces(inputs.spaces)
    tags = _parse_graph_tags(inputs.tags) if spaces else {}
    for doc in docs.values():
        yield from _doc_suggestions(doc, spaces, tags)

    by_title = None
    for nid, title, raw in inputs.notes:
        note = json.loads(raw)
        if not note["refs"] and note["titles"] and by_title is None:
            by_title = defaultdict(list)
            # Partial revalidation must still reject titles ambiguous elsewhere.
            titles = (repo.fetch_all_active_source_titles(execution) if execution is not None
                      else ((row[0], row[1]) for row in inputs.docs))
            for key, name in titles:
                by_title[fingerprint(_norm(name))].append(key)
        suggestion = _note_suggestion(nid, title or "", note, docs, by_title or {})
        if suggestion:
            yield suggestion

    if execution is None:
        yield from _duplicates(docs.values(), reuse=reuse)
        yield from _concepts(inputs.concepts)


@lru_cache(maxsize=1)
def scan_candidates(inputs: repo.Inputs) -> tuple[Suggestion, ...]:
    """Cache only exact, immutable inputs. Inbox state and IDs are read every time."""
    return tuple(_generate(inputs, reuse=True))


def candidates(conn: sqlite3.Connection, selected: list[list] | None = None):
    """执行时按当前写事务重查选中项，永不使用展示缓存。"""
    if selected is not None:
        yield from _generate(repo.selected_inputs(conn, selected), execution=conn)
    else:
        inputs = repo.snapshot(conn)
        if inputs is not None:
            yield from _generate(inputs)


def clear_caches() -> None:
    global _resume
    scan_candidates.cache_clear()
    _duplicate_matches.cache_clear()
    with _cursor_lock:
        _resume = None
    with _sample_cache_lock:
        _sample_cache.clear()
