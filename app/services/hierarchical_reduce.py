"""Bounded, source-ordered tree reduction. Models select references, never rewrite evidence."""
from dataclasses import dataclass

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
                body = f"{quotes[0]}（{item.get('kind', 'conclusion')}）"
            elif quotes and not (prefix == "C" and quotes == [item.get("note")]):
                body += " 依据：" + " / ".join(quotes)
            rows.append(Candidate(f"{prefix}{i}", body, spans[0]["start"] if spans else -1))
    return sorted(rows, key=lambda r: r.offset)


def reduce_prompt(rows, *, chunks, template, directives, budget: TokenBudget, invoke):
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
        if len(row.line().encode()) + 1 <= room:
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
            cost = len(row.line().encode()) + 1
            if group and (used + cost > room or len(group) >= limit):
                groups.append(group)
                group, used = [], 0
            group.append(row)
            used += cost
        groups.append(group)
        next_rows = []
        for group in groups:
            ensure_job_active()
            if len(group) == 1:
                next_rows.extend(group)
                continue
            keep = max(1, len(group) // 2)
            prompt = SELECT.format(limit=keep) + suffix + "\n" + "\n".join(r.line() for r in group)
            budget.require(prompt)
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
            preferred.extend(points)
            preferred.extend(keys)
            preferred.extend(r.key for r in group)
            selected = set(list(dict.fromkeys(preferred))[:keep])
            next_rows.extend(r for r in group if r.key in selected)
        stats["levels"] += 1
        if len(next_rows) >= len(current):
            # Even pairs no longer fit. Select alternating whole rows, never
            # retry an identical request or split a quote in the middle.
            stats["fallback_groups"] += 1
            next_rows = current[::2]
            if len(next_rows) > 1:
                next_rows[-1] = current[-1]
        current = next_rows
    stats["output_rows"] = len(current)
    prompt = render(current)
    budget.require(prompt)
    return prompt, stats, {row.key for row in current}


def render_outline(plan, allowed, key_points):
    """Order evidence by the model's plan, retaining omitted spans in source order."""
    order = plan.get("order") if isinstance(plan, dict) else None
    order = order if isinstance(order, list) else []
    index = {f"P{i}": p for i, p in enumerate(key_points) if p.get("spans")}
    chosen = list(dict.fromkeys(k for k in order if isinstance(k, str) and k in allowed and k in index))[:16]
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
