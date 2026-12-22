"""Offline paired benchmark. Run as a script against a loopback llama-server."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import time

import httpx
from langchain_core.messages import AIMessage


class LocalModel:
    context_window = 16384
    max_tokens = 2048

    def __init__(self, port):
        self.url = f"http://127.0.0.1:{port}"
        models = httpx.get(self.url + "/v1/models", timeout=10, trust_env=False)
        models.raise_for_status()
        self.model_name = models.json()["data"][0]["id"]
        self.calls = []
        self.lock = threading.Lock()

    def invoke(self, messages):
        with self.lock:
            start = time.monotonic()
            prompt = messages[0].content
            r = httpx.post(self.url + "/v1/chat/completions", json={
                "messages": [{"role": "user", "content": prompt}],
                "seed": 42, "temperature": 0, "max_tokens": self.max_tokens,
                "cache_prompt": False,
            }, timeout=240, trust_env=False)
            r.raise_for_status()
            data = r.json()
            if data["model"] != self.model_name:
                raise ValueError("model changed during benchmark")
            choice = data["choices"][0]
            self.calls.append({
                "prompt_sha256": hashlib.sha256(prompt.encode()).hexdigest(),
                "model": data["model"], "usage": data["usage"],
                "seconds": round(time.monotonic() - start, 2),
                "finish": choice["finish_reason"],
            })
            return AIMessage(content=choice["message"]["content"],
                             response_metadata={"finish_reason": choice["finish_reason"]})


def long_fixture():
    facts = [
        "青岚试点仅限三座车站。", "上线前必须通过夜间验收。", "东站日均节电百分之七。",
        "西站数据缺失，不能推断节电效果。", "雨天必须停用自动调光。", "最终结论是暂缓全线推广。",
    ]
    # Six distinct checkpoints spread across 30k+ characters, well inside the
    # non-overlap core of each window. Padding is mechanical, not gold evidence.
    filler = "Archive log: unchanged. No additional measurement was reported.\n"
    text = "".join(f"第{i+1}节 青岚试点记录\n" + filler * (i * 13) + fact + "\n"
                   + filler * (79 - i * 13) for i, fact in enumerate(facts))
    return {"id": "long", "source_text": text, "key_points": [
        {"evidence": [{"quote": s}]} for s in facts
    ]}


def measure(sample, result):
    source = sample["source_text"]
    points = result["knowledge_contract"]["key_points"]
    evidence = []
    for p in points:
        spans = p.get("evidence", [])
        evidence.append([e["quote"] for e in spans if e.get("quote")
                         and 0 <= e.get("start", -1) < e.get("end", -1) <= len(source)
                         and source[e["start"]:e["end"]] == e["quote"]])
    hits = []
    loose_hits = []
    for p in sample["key_points"]:
        expected = [e["quote"] for e in p["evidence"]]
        hits.append(bool(expected) and any(
            all(any(q in actual for actual in group) for q in expected) for group in evidence
        ))
        loose_hits.append(bool(expected) and any(
            all(any(q.rstrip("。.!！?？；;") in actual for actual in group) for q in expected)
            for group in evidence
        ))
    return {
        "loose_hits": loose_hits,
        "outline_quotes": sum(all(
            e["quote"].rstrip("。.!！?？；;") in result["markdown"] for e in p["evidence"]
        ) for p in sample["key_points"]),
        "gold_hits": hits, "grounded": sum(map(bool, evidence)), "points": len(points),
        "outline_hits": [p["evidence"][0]["quote"].rstrip("。") in result["markdown"]
                         for p in sample["key_points"]] if sample["id"] == "long" else [],
    }


def compare(paths, samples):
    """Re-score both raw runs using the same gold and metric definitions."""
    by_id = {sample["id"]: sample for sample in samples}
    runs = []
    models = set()
    for path in paths:
        rows = {}
        for line in path.read_text(encoding="utf8").splitlines():
            row = json.loads(line)
            name = row["id"]
            sample = by_id[name]
            digest = hashlib.sha256(sample["source_text"].encode()).hexdigest()
            if name in rows or row["source_sha256"] != digest:
                raise ValueError(f"duplicate or mismatched source: {name}")
            result = {"knowledge_contract": row["contract"], "markdown": row["markdown"]}
            counts = measure(sample, result)
            calls = row["calls"]
            models.update(c["model"] for c in calls)
            rows[name] = {
                "strict": sum(counts["gold_hits"]), "relaxed": sum(counts["loose_hits"]),
                "gold": len(counts["gold_hits"]), "grounded": counts["grounded"],
                "outline_quotes": counts["outline_quotes"],
                "points": counts["points"], "outline": sum(counts["outline_hits"]),
                "calls": len(calls), "length": sum(c["finish"] == "length" for c in calls),
                "input": sum(c["usage"]["prompt_tokens"] for c in calls),
                "output": sum(c["usage"]["completion_tokens"] for c in calls),
                "failed": int(bool(row["report"].get("error") or row["report"].get("incomplete_chunks"))),
            }
        if set(rows) != set(by_id):
            raise ValueError("incomplete run")
        total = {k: sum(row[k] for row in rows.values()) for k in next(iter(rows.values()))}
        gold = {k: total[k] - rows.get("long", {}).get(k, 0) for k in total}
        runs.append({"samples": rows, "gold_samples": gold, "total": total})
    if len(models) != 1:
        raise ValueError("expected one model across both runs")
    print(json.dumps({"model": models.pop(), "before": runs[0], "after": runs[1]}, ensure_ascii=False))


def replay_coverage(path: Path, samples):
    """Change only extractive supplements. This does not regenerate an outline."""
    from app.services.evidence_selection import coverage_points

    by_id = {sample["id"]: sample for sample in samples}
    results = {}
    models = set()
    for line in path.read_text(encoding="utf8").splitlines():
        row = json.loads(line)
        name = row["id"]
        sample = by_id[name]
        source = sample["source_text"]
        if name in results or hashlib.sha256(source.encode()).hexdigest() != row["source_sha256"]:
            raise ValueError(f"duplicate or mismatched source: {name}")
        if row["report"].get("error") or row["report"].get("incomplete_chunks"):
            raise ValueError(f"incomplete extraction: {name}")
        models.update(c["model"] for c in row["calls"])
        direct, previous = [], []
        for point in row["contract"]["key_points"]:
            target = previous if "补充主线" in point.get("importance_reason", "") else direct
            for e in point["evidence"]:
                if not 0 <= e["start"] < e["end"] <= len(source) or source[e["start"]:e["end"]] != e["quote"]:
                    raise ValueError(f"invalid evidence: {name}")
            target.append(point)
        if len(previous) != row["report"]["extraction_recovery"]["supplemented"]:
            raise ValueError(f"ambiguous supplement count: {name}")
        spans = [e for p in direct for e in p["evidence"]]
        current = [{"evidence": p["spans"]} for p in coverage_points(source, spans)]

        def score(points):
            return measure(sample, {"knowledge_contract": {"key_points": points}, "markdown": ""})["gold_hits"]

        old, new = score(direct + previous), score(direct + current)
        results[name] = {
            "anchors": len(old), "direct": sum(score(direct)), "before": sum(old), "after": sum(new),
            "gained": sum(b and not a for a, b in zip(old, new)),
            "lost": sum(a and not b for a, b in zip(old, new)),
            "old_count": len(previous), "new_count": len(current),
            "old_chars": sum(len(e["quote"]) for p in previous for e in p["evidence"]),
            "new_chars": sum(len(e["quote"]) for p in current for e in p["evidence"]),
        }
    if set(results) != set(by_id) or len(models) != 1:
        raise ValueError("expected one complete run of one model")
    totals = {k: sum(row[k] for row in results.values()) for k in next(iter(results.values()))}
    print(json.dumps({"model": models.pop(), "samples": results, "total": totals}, ensure_ascii=False))


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--port", type=int, default=18943)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--output", type=Path)
    mode.add_argument("--replay-coverage", type=Path, help="re-evaluate supplements for complete documents")
    mode.add_argument("--compare", type=Path, nargs=2, metavar=("BEFORE", "AFTER"))
    parser.add_argument("--samples", nargs="+")
    groups = parser.add_mutually_exclusive_group()
    groups.add_argument("--chinese-prose", type=Path, help="folder created by chinese_prose_cases.py")
    groups.add_argument("--natural", type=Path, help="folder containing pg11.txt and pg1661.txt")
    groups.add_argument("--independent", action="store_true", help="new holdouts plus the original long control")
    args = parser.parse_args()
    dataset = Path(__file__).parent / "fixtures/knowledge_extraction_gold_v3.json"
    samples = [long_fixture(), *json.loads(dataset.read_text(encoding="utf8"))["samples"]]
    if args.independent:
        from independent_quality_cases import generation_samples

        samples = [long_fixture(), *generation_samples()]
    if args.chinese_prose:
        from chinese_prose_cases import documents

        samples = documents(args.chinese_prose)
    if args.natural:
        from natural_document_cases import documents

        samples = documents(args.natural)
    if args.compare:
        return compare(args.compare, samples)
    sys.path.insert(0, str(args.app_root.resolve()))
    with tempfile.TemporaryDirectory(prefix="kn-local-eval-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", LLM_MAX_CONCURRENCY="1",
                          SINGLE_LLM_CHUNK_LIMIT="6000", LLM_CONTEXT_WINDOW="16384",
                          LLM_OUTPUT_TOKENS="2048")
        if args.replay_coverage:
            return replay_coverage(args.replay_coverage, samples)
        from app.services.longtext import map_reduce

        with args.output.open("x", encoding="utf8") as out:
            for sample in samples:
                if args.samples and sample["id"] not in args.samples:
                    continue
                llm = LocalModel(args.port)
                source = sample["source_text"]
                try:
                    result = map_reduce(source, llm=llm)
                except ValueError as exc:
                    if type(exc).__name__ != "BudgetExceeded":
                        raise
                    result = {"knowledge_contract": {"key_points": []}, "markdown": "", "mermaid": "",
                              "report": {"error": str(exc)}}
                scores = measure(sample, result)
                row = dict(id=sample["id"], source_sha256=hashlib.sha256(source.encode()).hexdigest(),
                           chars=len(source), scores=scores, calls=llm.calls,
                           report=result["report"], contract=result["knowledge_contract"],
                           markdown=result["markdown"], mermaid=result["mermaid"])
                print(json.dumps(row, ensure_ascii=False), file=out, flush=True)
                print(sample["id"], len(llm.calls), scores, flush=True)


if __name__ == "__main__":
    run()
