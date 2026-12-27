"""Bounded, source-ordered tree reduction. Models select references, never rewrite evidence."""
from dataclasses import dataclass
import re

from app.services.generation_guards import MAX_OUTLINE_POINTS, normalize_order
from app.services.jobs import ensure_job_active
from app.services.token_budget import BudgetExceeded, TokenBudget


@dataclass(frozen=True)
class Candidate:
    key: str
    body: str
    offset: int

    def line(self) -> str:
        return f"- {self.key} {self.body}"


SELECT = """从本组原文候选中选择最多 {limit} 个编号供上层整合。优先保留不同段落的结论、前提、反例、限制、数字和否定，不把相关改成因果。只输出 JSON，例如 {{"keep":["P1","C3"]}}。严禁创造编号或改写引文。\n"""
MAX_ROWS = 64


def distinct_evidence(points: list[dict]) -> list[dict]:
    """Collapse only literal extracts fully contained at the same source offsets."""
    intervals = []
    for i, point in enumerate(points):
        spans = point.get("spans", [])
        if len(spans) == 1 and point.get("kind") == "evidence" and point["text"] == spans[0]["quote"]:
            intervals.append((spans[0]["start"], -spans[0]["end"], i))
    redundant = set()
    end = -1
    for _, negative_end, index in sorted(intervals):
        if -negative_end <= end:
            redundant.add(index)
        else:
            end = -negative_end
    return [p for i, p in enumerate(points) if i not in redundant]


def _order_keys(data, count):
    order = data.get("order") if isinstance(data, dict) else None
    if isinstance(order, str) and re.fullmatch(r"P\d+(?:[\s,，、]+P\d+)*", order.strip()):
        order = re.findall(r"P\d+", order)
    # Explicit P labels name zero-based identities, including abbreviated numbers
    # in the same list. Callers still intersect them with the exact visible set.
    if isinstance(order, list) and any(isinstance(k, str) and re.fullmatch(r"P[0-9]+", k) for k in order):
        keys = []
        for key in order:
            if type(key) is int and 0 <= key < count:
                keys.append(f"P{key}")
            elif isinstance(key, str) and re.fullmatch(r"P?[0-9]+", key):
                keys.append(key if key.startswith("P") else f"P{key}")
        return keys
    return [f"P{i}" for i in normalize_order(order, count)]


def point_order(data, allowed, points, *, limit=MAX_OUTLINE_POINTS, balanced=False):
    """Accept only visible references. Keep fallback IDs separate from model decisions."""
    limit = max(0, min(limit, MAX_OUTLINE_POINTS))
    visible = {f"P{i}": p for i, p in enumerate(points) if f"P{i}" in allowed and p.get("spans")}
    chosen = list(dict.fromkeys(key for key in _order_keys(data, len(points)) if key in visible))
    if not chosen or not limit:
        return [], list(visible)[:limit]

    def start(key):
        return visible[key]["spans"][0]["start"]

    # Fill missing regions only. Never duplicate a selected passage or
    # attribute a position-based choice to the model.
    ordered = sorted(visible, key=start)
    bands = min(4, len(ordered))
    regions = [ordered[i * len(ordered) // bands:(i + 1) * len(ordered) // bands] for i in range(bands)]
    if balanced and len(ordered) > limit >= bands:
        # Reserve one place per region. Keep the model's relative order and
        # record separately every place filled without a model vote.
        region = {key: i for i, group in enumerate(regions) for key in group}
        first = {}
        for key in chosen:
            first.setdefault(region[key], key)
        reserved = set(first.values())
        others = [key for key in chosen if key not in reserved][:limit - bands]
        chosen = [key for key in chosen if key in reserved or key in others]
    chosen = chosen[:limit]
    extra = []
    for band in regions:
        if any(key in chosen for key in band):
            continue

        def score(key):
            q = visible[key]["text"]
            return (not balanced or "补充主线" not in visible[key].get("importance_reason", ""),
                    bool(re.search(r"然而|但是|却|卻|因此|最终|最後|只有|必须|不得|除外|包括|取决于|定义|结论", q)),
                    key in (ordered[0], ordered[-1]), -abs(len(q) - 48))

        if len(chosen) + len(extra) < limit:
            extra.append(max(band, key=score))
    return chosen, extra


def order_retry(points, allowed, budget, directives):
    """When full synthesis fails, ask only for order on a small, visible subset."""
    ids = sorted((i for i in range(len(points)) if f"P{i}" in allowed and points[i].get("spans")),
                 key=lambda i: points[i]["spans"][0]["start"])
    instruction = "按阅读顺序选 4 个关键编号，仅输出 JSON 对象，order 字段是整数数组。不要复述原文。"
    if directives:
        instruction += "\n生成约束：" + directives
    for count in (12, 8, 4):
        if len(ids) < 4:
            break
        n = min(len(ids), count)
        chosen = [ids[i * (len(ids) - 1) // (n - 1)] for i in range(n)]
        body = "\n".join(f"{pos}. {points[i]['text']}" for pos, i in enumerate(chosen, 1))
        prompt = body + "\n\n" + instruction
        if budget.fits(prompt):
            return prompt, [f"P{i}" for i in chosen]
    return "", []


def retry_order(data, visible, points=None):
    raw = data.get("order") if isinstance(data, dict) else None
    if not isinstance(raw, list) or not 1 <= len(raw) <= 6 or not visible:
        return []
    if all(isinstance(key, str) and re.fullmatch(r"P[0-9]+", key) for key in raw):
        return list(dict.fromkeys(raw))[:4] if all(key in visible for key in raw) else []
    # Retry prompts show 1..N. Accept an isolated zero for the first item,
    # but never let a stray zero silently shift the rest of a retry.
    result = []
    for item in raw:
        if type(item) is int or (isinstance(item, str) and item.isascii() and item.isdigit()):
            if item in (0, "0") and len(raw) == 1:
                return visible[:1]
            if isinstance(item, str) and len(item) > len(str(len(visible))):
                return []
            index = int(item) - 1
            if not 0 <= index < len(visible):
                return []
            result.append(visible[index])
            continue
        if points is None or not isinstance(item, str) or not 12 <= len(item) <= 320 or item.strip().isdigit():
            return []
        matches = [key for key in visible if item in points[int(key[1:])]["text"]]
        if len(matches) != 1:
            return []
        result.append(matches[0])
    return list(dict.fromkeys(result))[:4]


def candidates(concepts, relations, points):
    rows = []
    # A source node and its proposition often point to the same sentence.
    # Keep every node in the graph, send the evidence only once to reduction.
    point_ranges = {(s["start"], s["end"]) for p in points for s in p.get("spans", [])}
    for prefix, items in (("C", concepts), ("R", relations), ("P", points)):
        for i, item in enumerate(items):
            spans = item.get("spans") or []
            if prefix == "C":
                if (item.get("node_type") == "source" and spans
                        and all((s["start"], s["end"]) in point_ranges for s in spans)
                        and item.get("note") in {s["quote"] for s in spans}):
                    continue
                body = f"{item['label']}：{item.get('note', '')}"
            elif prefix == "R":
                body = f"{item['from']} --{item['relation_type']}--> {item['to']}"
            else:
                if not spans:
                    continue
                body = f"{item['text']}（{item.get('kind', 'conclusion')}）"
            quotes = list(dict.fromkeys(s["quote"] for s in spans))
            if prefix == "P" and len(quotes) == 1 and item["text"] in quotes[0]:
                body = (quotes[0] if item.get("kind") == "evidence"
                        else f"{quotes[0]}（{item.get('kind', 'conclusion')}）")
            elif quotes and not (prefix == "C" and quotes == [item.get("note")]):
                body += " 依据：" + " / ".join(quotes)
            rows.append(Candidate(f"{prefix}{i}", body, spans[0]["start"] if spans else -1))
    return sorted(rows, key=lambda r: r.offset)


def reduce_prompt(rows, *, chunks, template, directives, budget: TokenBudget, invoke, dense_ids=False):
    suffix = f"\n\n生成约束：{directives}" if directives else ""

    def render(items):
        def lines(prefix):
            return "\n".join(r.line() for r in items if r.key.startswith(prefix))
        return template.format(concepts=lines("C"), relations=lines("R"), key_points=lines("P")) + suffix

    header = SELECT.format(limit=MAX_ROWS) + suffix + "\n"
    budget.require(render([]))
    room = budget.input_limit - max(budget.cost(render([])), budget.cost(header))
    if room < 64:
        raise BudgetExceeded("归并指令占满模型上下文，无法容纳候选，请减少附加信息")
    stats = {"levels": 0, "groups": 0, "fallback_groups": 0, "oversize_rows": 0,
             "input_rows": len(rows)}
    # A row is indivisible. Keep every row in the canonical contract, even when
    # its evidence alone is too large for the overview.
    current = []
    for row in rows:
        if budget.text_cost(row.line() + "\n") <= room and budget.fits(render([row])):
            current.append(row)
        else:
            stats["oversize_rows"] += 1
    # Also summarize long runs of sparse chunks. A one-row group needs no call.
    first_limit = min(MAX_ROWS, max(2, (len(current) + 1) // 2)) if chunks >= 5 else MAX_ROWS
    while current:
        ensure_job_active()
        limit = MAX_ROWS if stats["levels"] else first_limit
        if len(current) <= limit and budget.fits(render(current)):
            break
        groups = []
        group = []
        used = 0
        for row in current:
            cost = budget.text_cost(row.line() + "\n")
            if group and (used + cost > room or len(group) >= limit):
                groups.append(group)
                group, used = [], 0
            group.append(row)
            used += cost
        groups.append(group)
        next_rows = []
        pending = list(reversed(groups))
        while pending:
            group = pending.pop()
            ensure_job_active()
            if len(group) == 1:
                next_rows.extend(group)
                continue
            keep = min(12, max(1, len(group) // 2))
            prompt = SELECT.format(limit=keep) + suffix + "\n" + "\n".join(r.line() for r in group)
            if not budget.fits(prompt):
                # The assembled message may tokenize differently at row
                # boundaries. Bisect whole rows, preserving their source order.
                mid = len(group) // 2
                pending.extend((group[mid:], group[:mid]))
                continue
            stats["groups"] += 1
            answer = invoke(prompt)
            keys = answer.get("keep") if isinstance(answer, dict) else None
            valid = {r.key for r in group}
            if not isinstance(keys, list) or not keys or any(
                not isinstance(k, str) or k not in valid for k in keys
            ):
                stats["fallback_groups"] += 1
                keys = []
            # Only P references can be ordered in the final outline. Prioritize
            # them over explanatory notes, including first/last evidence.
            points = [r.key for r in group if r.key.startswith("P")]
            anchors = points or [r.key for r in group]
            preferred = [anchors[0], anchors[-1]] if keep >= 2 else []
            preferred.extend(k for k in keys if k.startswith("P"))
            if points and len(points) > keep:
                preferred.extend(points[i * (len(points) - 1) // max(1, keep - 1)] for i in range(keep))
            preferred.extend(points)
            preferred.extend(keys)
            preferred.extend(r.key for r in group)
            selected = set(list(dict.fromkeys(preferred))[:keep])
            next_rows.extend(r for r in group if r.key in selected)
        stats["levels"] += 1
        if len(next_rows) >= len(current):
            # Even pairs no longer fit. Select alternating whole rows, never
            # retry an identical request or split a quote in the middle.
            if len(current) == 1:
                stats["oversize_rows"] += 1
                current = []
                break
            stats["fallback_groups"] += 1
            next_rows = current[::2]
            if len(next_rows) > 1:
                next_rows[-1] = current[-1]
        current = next_rows
    # A failed intermediate group signals difficulty with long lists of sparse
    # IDs. Keep full evidence in the contract and use dense aliases only here.
    points = [r for r in current if r.key.startswith("P")]
    if dense_ids and chunks >= 4 and stats["fallback_groups"] and len(points) > 12:
        selected = [points[i * (len(points) - 1) // 11] for i in range(12)]
        aliases = {f"P{i}": row.key for i, row in enumerate(selected)}
        current = [r for r in current if not r.key.startswith("P")]
        current.extend(Candidate(key, row.body, row.offset)
                       for key, row in zip(aliases, selected, strict=True))
        stats["point_aliases"] = aliases
    stats["output_rows"] = len(current)
    prompt = render(current)
    budget.require(prompt)
    aliases = stats.get("point_aliases", {})
    return prompt, stats, {aliases.get(row.key, row.key) for row in current}


def restore_order_ids(data, aliases):
    """Resolve overview IDs before checking the underlying evidence or rendering."""
    if not aliases or not isinstance(data, dict):
        return data
    mapped = list(dict.fromkeys(aliases[key] for key in _order_keys(data, len(aliases))
                                if key in aliases))[:MAX_OUTLINE_POINTS]
    links = data.get("links")
    resolved = [[aliases[item[0]], *item[1:]] for item in links
                if isinstance(item, list) and len(item) == 3
                and isinstance(item[0], str) and item[0] in aliases] if isinstance(links, list) else []
    return {**data, "order": mapped, "links": resolved}


def render_outline(plan, allowed, key_points):
    """Order evidence by the model's plan, retaining omitted spans in source order."""
    order = plan.get("order") if isinstance(plan, dict) else None
    order = order if isinstance(order, list) else []
    index = {f"P{i}": p for i, p in enumerate(key_points) if p.get("spans")}
    chosen = list(dict.fromkeys(k for k in order if isinstance(k, str) and k in allowed and k in index))
    chosen = chosen[:MAX_OUTLINE_POINTS]
    rest = sorted(index.keys() - set(chosen), key=lambda k: (index[k]["spans"][0]["start"], k))
    lines = []
    seen = set()
    for heading, keys in (("主线依据", chosen), ("分段重点", rest)):
        section = []
        for key in keys:
            quotes = []
            for span in index[key]["spans"]:
                quote = span["quote"]
                if quote not in seen:
                    seen.add(quote)
                    quotes.append(quote.replace("\n", "\n  > "))
            if quotes:
                section.append("- " + " / ".join(quotes))
        if section:
            lines.append(f"## {heading}\n" + "\n".join(section))
    return "\n\n".join(lines), len(chosen)


def supplement_outline(markdown: str, nodes: list[dict], source: str) -> str:
    """Restore verified node details omitted by the point extractor, without promoting them to claims."""
    extra = []
    seen = set()
    for node in nodes:
        for span in node.get("evidence", []):
            start, end = span.get("start"), span.get("end")
            if not (span.get("valid") and type(start) is int and type(end) is int
                    and 0 <= start < end <= len(source)):
                continue
            quote = span.get("quote", "")
            if not quote or source[start:end] != quote or quote in seen:
                continue
            seen.add(quote)
            display = quote.replace("\n", "\n  > ")
            if display.rstrip("。.!！") not in markdown:
                extra.append((start, display))
    if not extra:
        return markdown
    return markdown + "\n\n## 补充原文\n" + "\n".join(f"- {quote}" for _, quote in sorted(extra))
