"""Cross-check the single-writer Flash ledger against completed experiment artifacts."""
import argparse
import json
from pathlib import Path

from .client import FLASH


def report(out):
    ledger = out / "spend.jsonl"
    reserved, settled, balance, high = 0, 0, 0, 0
    for line in ledger.read_text("utf8").splitlines():
        entry = json.loads(line)
        amount = entry["micro_yuan"]
        if type(amount) is not int or entry["event"] not in {"reserve", "settle"}:
            raise ValueError("unknown ledger entry")
        if entry["event"] == "reserve":
            if amount <= 0:
                raise ValueError("invalid reservation")
            reserved += 1
        else:
            settled += 1
        balance += amount
        high = max(balance, high)
        if not 0 <= balance <= 10_000_000 or settled > reserved:
            raise ValueError("invalid cumulative reservations")
    tasks = {k: out / FLASH / k for k in ("control", "documents", "qa")}
    tasks["blind"] = out / "blind"
    results = {}
    for task, folder in tasks.items():
        records = [json.loads(f.read_text("utf8")) for f in folder.rglob("*.json")]
        calls = [c for record in records for c in record["calls"]]
        valid = [c for c in calls if "prompt" in c and "completion" in c]
        for c in valid:
            if (any(type(c[k]) is not int or c[k] < 0 for k in ("prompt", "completion"))
                    or c["completion"] > c["cap"] or c.get("model") != FLASH
                    or (c.get("cached") is not None and not 0 <= c["cached"] <= c["prompt"])):
                raise ValueError("invalid usage")
        prompt = sum(c["prompt"] for c in valid)
        answer = sum(c["completion"] for c in valid)
        cached = sum(c.get("cached") or 0 for c in valid)
        results[task] = {
            "requests": len(calls), "missing_usage": len(calls) - len(valid),
            "input": prompt, "output": answer, "cached": cached,
            "missing_cache_status": sum(c.get("cached") is None for c in valid),
            "seconds": round(sum(c["seconds"] for c in calls), 3),
            "peak_micro_yuan": prompt * 2 + answer * 8,
        }
    return {
        "tasks": results, "reservations": reserved, "settlements": settled,
        "peak_micro_yuan": balance, "high_water_micro_yuan": high,
        "outside_completed_records": reserved - sum(row["requests"] for row in results.values()),
        "outside_completed_micro_yuan": balance - sum(row["peak_micro_yuan"] for row in results.values()),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    print(json.dumps(report(parser.parse_args().out), indent=2))
