"""Summarize recorded P0-C replay costs and diagnostics without scoring outcomes."""

import argparse
import json
from itertools import chain
from pathlib import Path


CORPUS = Path(__file__).resolve().parent / "corpus"
TASKS = ("control", "documents", "qa")
ARMS = ("current", "v2")
QA_IDS = {f"Q{index:02d}" for index in range(1, 61)}


def _read(path: Path):
    return json.loads(path.read_text(encoding="utf8"))


def _measure(values) -> dict:
    reported = [value for value in values if value is not None]
    return {"reported_total": sum(reported) if reported else None, "reported": len(reported)}


def _read_rows(folder: Path, arm: str, model: str) -> list[dict]:
    rows = []
    for path in sorted(folder.glob(f"*-{arm}.json")):
        row = _read(path)
        if (path.name != f"{row['id']}-{arm}.json" or row["arm"] != arm
                or row["model"] != model):
            raise ValueError(f"Replay identity does not match its path: {path}")
        rows.append(row)
    return rows


def _valid_span(span: dict, source_chars: int | None) -> bool:
    if not isinstance(span, dict) or not span.get("valid", True):
        return False
    start, end, quote = (span.get(field) for field in ("start", "end", "quote"))
    return (type(start) is int and type(end) is int and 0 <= start < end
            and (source_chars is None or end <= source_chars)
            and isinstance(quote, str) and bool(quote.strip()) and len(quote) == end - start)


def _effective(result: dict, task: str, source_chars: int | None) -> bool:
    if task == "qa":
        return not result.get("invalid") and bool(result.get("answer", "").strip())
    return any((point.get("text") or "").strip()
               and any(_valid_span(span, source_chars) for span in point.get("evidence") or [])
               for point in result.get("points", []))


def _summary(rows: list[dict], task: str, lengths: dict, expected: int | None = None) -> dict:
    results = [row["result"] for row in rows]
    calls = list(chain.from_iterable(row.get("calls") or [] for row in rows))
    calls_known = sum(isinstance(row.get("calls"), list) for row in rows)
    issues = [{"id": row["id"], "issue": issue}
              for row in rows for issue in row["result"].get("issues", [])]
    failed_ids = {record["id"] for record in issues
                  if record["issue"][0] in {"exception", "generation"}}
    failed_ids.update(row["id"] for row in rows if row["result"].get("invalid"))
    summary = {
        "records": len(rows),
        "requests": len(calls) if calls_known else None,
        "request_rows_reported": calls_known,
        "seconds": _measure(row.get("seconds") for row in rows),
        "call_seconds": _measure(call.get("seconds") for call in calls),
        "stop_length": sum(call.get("stop") == "length" for call in calls) if calls_known else None,
        "stop_reported": sum(call.get("stop") is not None for call in calls),
        "failures": len(failed_ids) if rows else None,
        "failure_ids": sorted(failed_ids),
        "no_effective_content": sum(
            not _effective(row["result"], task, lengths.get(row["id"])) for row in rows
        ) if rows else None,
        "issue_count": len(issues),
        "issues": issues,
    }
    for name, field in {"input_tokens": "prompt", "output_tokens": "completion",
                        "cached_tokens": "cached"}.items():
        usage = _measure(call.get(field) for call in calls)
        usage["unreported_calls"] = len(calls) - usage["reported"]
        summary[name] = usage
    if expected is not None:
        summary.update(expected=expected, missing=max(0, expected - len(rows)),
                       complete=len(rows) == expected)
    if task != "qa":
        finished = [result for result in results if "points" in result]
        summary["order_fallback"] = _measure(
            int(result.get("order_fallback", False)) for result in finished
        )
        for name, field in {"first_round_proposals": "raw", "aligned": "aligned",
                            "supplements": "supplements"}.items():
            summary[name] = _measure(
                len(result.get(field, [])) if field == "supplements" else
                len(result[field]) if field in result else None
                for result in finished
            )
    return summary


def _branches(rows: list[dict], lengths: dict) -> dict:
    groups = {}
    for row in rows:
        branch = row["result"].get("branch") or "unknown"
        groups.setdefault(branch, []).append(row)
    return {name: _summary(group, "documents", lengths) for name, group in sorted(groups.items())}


def report(out: Path, corpus: Path = CORPUS) -> dict:
    """Read finalized result files and the document IDs and lengths for coverage."""
    lengths = {row["id"]: row["chars"] for name in ("literature.json", "technical.json")
               for row in _read(corpus / name)}
    buckets = {
        "<=20000": {uid for uid, size in lengths.items() if size <= 20000},
        ">20000": {uid for uid, size in lengths.items() if size > 20000},
    }
    expected_cases = {"control": {"ke-11"}, "documents": lengths.keys(), "qa": QA_IDS}
    models = {}
    for folder in sorted(out.iterdir()):
        if not folder.is_dir() or not any((folder / task).is_dir() for task in TASKS):
            continue
        tasks = {}
        for task in TASKS:
            arms = {}
            for arm in ARMS:
                rows = _read_rows(folder / task, arm, folder.name)
                expected_ids = expected_cases[task]
                ids = {row["id"] for row in rows}
                if unexpected := sorted(ids - expected_ids):
                    raise ValueError(f"Unexpected {task} case IDs: {unexpected}")
                if len(ids) != len(rows):
                    raise ValueError(f"Duplicate {task} case IDs in {folder.name}/{arm}")
                summary = _summary(rows, task, lengths, len(expected_ids))
                if task == "documents":
                    summary["by_branch"] = _branches(rows, lengths)
                    by_length = {}
                    for name, ids in buckets.items():
                        subset = [row for row in rows if row["id"] in ids]
                        by_length[name] = _summary(subset, task, lengths, len(ids))
                        by_length[name]["by_branch"] = _branches(subset, lengths)
                    summary["by_chars"] = by_length
                arms[arm] = summary
            tasks[task] = arms
        models[folder.name] = tasks
    return {"development_task": "control", "main_tasks": ["documents", "qa"], "models": models}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True, help="Replay output root")
    args = parser.parse_args()
    if not args.out.is_dir():
        parser.error("--out must be an existing result directory")
    print(json.dumps(report(args.out), indent=2))


if __name__ == "__main__":
    main()
