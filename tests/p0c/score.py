"""Score only previously cached blind ratings. Print aggregates, never provider responses."""
import argparse
import json
import tempfile
from collections import Counter
from pathlib import Path

from .client import sha
from .judge import ARMS, MODELS, RULES, STAGES, encode, load_rows, representation, review, tasks
from .run import frozen, isolate


def evaluate(doc, item, grades, row):
    """Unit is (document, fact). Duplicating a sentence cannot increase recall."""
    fact = grades["fact"]
    phases = {stage: set().union(*(fact[t] for t in item[stage])) for stage in STAGES}
    raw, aligned, picked, before, extra, final = (phases[stage] for stage in STAGES)
    selected = picked - raw
    # A supplement that only restores something the model already found is not novel.
    restored = (extra & final) - before
    new = restored - raw - picked - aligned
    md = item["markdown"]
    shown, line, unsafe, repeat = grades["view"][md] if md else ([], 0, 0, 0)
    lead = set().union(*(fact[t] for t in item["lead"]))
    support = [grades["support"][encode(p)][1] for p in item["support"]]
    verified = set().union(*(fact[p[0]] for p, good in zip(item["support"], support) if good))
    edge = [grades["edge"][encode(e)] for e in item["edge"]]
    rel = set().union(*(hits for hits, _ in edge))
    backed = set().union(*(hits for hits, ok in edge if ok))
    q, q0 = item["question"], item["raw_question"]
    good, original = (bool(t and grades["question"][t]) for t in (q, q0))
    result = row["result"]
    calls = row["calls"]
    cold = bool(calls) and all(c.get("cached") == 0 and "prompt" in c and "completion" in c for c in calls)
    recovery = result.get("recovery") or {}
    reduction = result.get("reduction") or {}
    numbers = dict(
        selected_first=int(bool(recovery.get("selected_first"))),
        schema_retries=int(bool(recovery.get("schema_retries"))),
        reduction_fallback=int(bool(reduction and (reduction.get("fallback_groups")
                                                     or reduction.get("oversize_rows") or not reduction.get("ordered_points")))),
        local_order=int(bool(reduction.get("local_order_ids"))),
        picked_final=len(selected & final), picked_shown=len(selected & set(shown)),
        before_only=len(before - raw - picked - aligned), final_other=len(final - before - extra),
        shown_only=len(set(shown) - final), unshown=len(final - set(shown)),
        uncached=int(cold), input_tokens=sum(c.get("prompt", 0) for c in calls),
        output_tokens=sum(c.get("completion", 0) for c in calls),
        graph_phase_observed=int(any(c.get("phase") == "graph" for c in calls)),
        graph_tokens=sum(c.get("prompt", 0) + c.get("completion", 0) for c in calls if c["phase"] == "graph"),
        graph_seconds=sum(c["seconds"] for c in calls if c["phase"] == "graph"),
        docs=1, facts=len(doc["facts"]), gold_edges=len(doc["relations"]),
        **{name: len(ids) for name, ids in phases.items()},
        model_union=len(raw | picked), reselected_new=len(selected), raw_not_aligned=len(raw - aligned),
        supplemented_points=len(item["supplements"]), from_model=len((raw | picked) & final),
        additional_aligned=len(aligned - raw - picked),
        raw_not_final=len(raw - final), dropped_after_alignment=len((aligned & raw) - final),
        supplement_gain=len(restored), supplement_new=len(new), supplement_visible=len(new & set(shown)),
        supported_facts=len(verified), displayed=len(shown), raw_not_shown=len(raw - set(shown)),
        statements=len(support), backed_statements=sum(support),
        located_statements=sum(bool(p[-1]) for p in item["support"]),
        native_positions=item["located_edges"], recovered_edges=item["recovered_edges"],
        predicted_edges=len(edge), supported_edges=sum(ok for _, ok in edge),
        edge_hits=len(rel), supported_edge_hits=len(backed),
        raw_q=int(bool(q0)), raw_good=int(original), kept_good=int(original and q == q0),
        raw_bad=int(bool(q0) and not original), kept_bad=int(q == q0 and bool(q) and not good),
        final_q=int(bool(q)), final_good=int(good), replaced_good=int(original and q != q0 and good),
        fallback=int(result.get("order_fallback", False)),
        lead_facts=len(lead), lead_items=len(item["lead"]), has_lead=int(bool(item["lead"])),
        display_chars=len(md), views=int(bool(md)), mainline=line, complete=int(line == 2), unsafe=unsafe, redundant=repeat,
        coherent_safe=int(line == 2 and not unsafe),
        truncated_docs=int(any(c.get("stop") == "length" for c in row["calls"])),
        truncated_calls=sum(c.get("stop") == "length" for c in row["calls"]),
        issues=int(bool(result.get("issues"))), calls=len(row["calls"]),
        tokens=sum(c.get("prompt", 0) + c.get("completion", 0) for c in row["calls"]),
        seconds=row["seconds"],
    )
    return numbers


def controls(doc, src, grades):
    """An oracle-span diagnostic, not the observed generation path."""
    from app.services.question_grounding import ground
    spans = [dict(start=f["start"], end=f["end"], quote=src[f["start"]:f["end"]]) for f in doc["facts"]]
    scores = Counter()
    for label in ("positive", "negative"):
        question = doc["questions"][label]
        _, origin = ground(question, doc["title"], src, spans)
        scores[label] += 1
        scores["current_keep_" + label] += int(origin == "model")
        scores["judge_accept_" + label] += grades["question"][question]
    return scores


def slices(doc, row):
    length = "long" if doc["chars"] > 20_000 else "short"
    branch = row["result"].get("branch", "unknown")
    tier = row["result"].get("tier")
    return ("all", length, branch, length + "_" + branch, doc["genre"], "tier_" + str(tier or "na"))


def report(sources, out, *, group="all", panel=None):
    docs, _ = frozen(sources)
    if group not in ("all", "policy", "other") or (panel is not None and group != "policy"):
        raise ValueError("offline ratings require an explicit policy-only report")
    if group != "all":
        docs = [d for d in docs if (d["genre"] == "policy") == (group == "policy")]
    if panel is not None and json.loads((panel / "rules.json").read_text("utf8")) != RULES:
        raise ValueError("offline rubric changed")
    checks, by_model, detailed = Counter(), {}, {}
    for doc in docs:
        uid = doc["id"]
        src = (sources / (uid + ".txt")).read_text("utf8")
        rows = load_rows(out, doc, src)
        items, grades = review(doc, src, out, rows, panel=panel)
        checks.update(controls(doc, src, grades))
        for (model, arm), row in rows.items():
            scores = evaluate(doc, items[model, arm], grades, row)
            detailed.setdefault(uid, {}).setdefault(model, {})[arm] = scores
            target = by_model.setdefault(model, {}).setdefault(arm, {})
            for name in slices(doc, row):
                target.setdefault(name, Counter()).update(scores)
    paired = {}
    for model in MODELS:
        paired[model] = {}
        for label in ("raw", "displayed", "supported_facts", "mainline", "supported_edge_hits", "tokens", "seconds"):
            signs = Counter()
            for rows in detailed.values():
                a, b = (rows[model][arm][label] for arm in ARMS)
                signs["higher" if b > a else "lower" if b < a else "same"] += 1
            paired[model][label] = signs
        leads = [x[model] for x in detailed.values() if all(x[model][a]["has_lead"] for a in ARMS)]
        paired[model]["both_leads"] = {
            "pairs": len(leads),
            **{a: {k: sum(d[a][k] for d in leads) for k in ("facts", "lead_items", "lead_facts")} for a in ARMS},
        }
        cold = [x[model] for x in detailed.values() if all(x[model][a]["uncached"] for a in ARMS)]
        paired[model]["both_uncached"] = {
            "pairs": len(cold),
            **{a: {k: sum(d[a][k] for d in cold) for k in ("seconds", "tokens")} for a in ARMS},
        }
    return {"judge": "offline" if panel is not None else "deepseek-flash", "group": group,
            "models": by_model, "controls": checks, "paired_v2": paired, "documents": detailed}


def export_policy(sources, out, dest):
    """Export the same blind batches for a separate policy-only evaluation."""
    docs, _ = frozen(sources)
    dest.mkdir(exist_ok=False, parents=True)
    (dest / "rules.json").write_text(encode(RULES), "utf8")
    for doc in docs:
        if doc["genre"] != "policy":
            continue
        uid = doc["id"]
        src = (sources / (uid + ".txt")).read_text("utf8")
        rows = load_rows(out, doc, src)
        items = [representation(row["result"], src) for row in rows.values()]
        folder = dest / uid
        folder.mkdir()
        for i, (kind, data) in enumerate(tasks(doc, src, items)):
            (folder / f"{i:03d}-{kind}.json").write_text(encode(data), "utf8")


def sample(sources, out, dest):
    """One predetermined document per genre. Give reviewers only the review directory."""
    docs, _ = frozen(sources)
    picked = [min((d for d in docs if d["genre"] == genre), key=lambda d: sha("audit1/" + d["id"]))
              for genre in sorted({d["genre"] for d in docs})]
    folder = dest / "review"
    folder.mkdir(exist_ok=False, parents=True)
    key = {}
    for doc in picked:
        uid = doc["id"]
        src = (sources / (uid + ".txt")).read_text("utf8")
        rows = load_rows(out, doc, src)
        blinded = {}
        for i, pair in enumerate(sorted(rows, key=lambda k: sha("sample1/" + uid + encode(k))), 1):
            ident = f"{uid}-{i}"
            key[ident] = pair
            result = rows[pair]["result"]
            blinded[ident] = {k: result.get(k) or "" for k in ("question", "markdown")}
        record = {"source": src, "outputs": blinded}
        (folder / (uid + ".json")).write_text(json.dumps(record, ensure_ascii=False, indent=2), "utf8")
    (dest / "key.json").write_text(json.dumps(key, indent=2), "utf8")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--sources", type=Path, required=True)
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--sample", type=Path, help="Only export an ungraded, blinded manual review packet")
    cli.add_argument("--group", choices=("all", "policy", "other"), default="all")
    cli.add_argument("--panel", type=Path, help="Offline packet and ballots for --group policy only")
    cli.add_argument("--export-policy", type=Path, help="Export rating packets, without model identifiers")
    args = cli.parse_args()
    if args.export_policy:
        return export_policy(args.sources, args.out, args.export_policy)
    if args.sample:
        return sample(args.sources, args.out, args.sample)
    with tempfile.TemporaryDirectory(prefix="kn-p0c-score-", ignore_cleanup_errors=True) as tmp:
        isolate(tmp)
        print(json.dumps(report(args.sources, args.out, group=args.group, panel=args.panel), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
