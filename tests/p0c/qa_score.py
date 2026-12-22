"""Score frozen QA replay results locally and emit aggregate JSON."""

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path


HERE = Path(__file__).resolve().parent
CORPUS = HERE / "corpus"
ARMS = ("current", "v2")
ACTIONS = ("retain", "warn", "block", "abstain")
CATEGORIES = ("synthesis", "extension", "quantity", "conflict", "missing")
INPUT_FIELDS = ("question", "sources", "answer")


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf8")).hexdigest()


def _digest(path: Path) -> str:
    return _sha(path.read_text(encoding="utf8"))


def _stamp() -> dict:
    # Match run.replay without importing the application or model client.
    app = HERE.parents[1] / "app"
    backend = "\n".join(f"{path.relative_to(app).as_posix()} {_digest(path)}"
                        for path in sorted(app.rglob("*.py")) if "static" not in path.parts)
    return {
        "client.py": _digest(HERE / "client.py"),
        "verify.py": _digest(HERE / "verify.py"),
        "runner": _digest(HERE / "run.py"),
        "backend": _sha(backend),
        "labels": _digest(CORPUS / "freeze.json"),
    }


def _cases() -> dict:
    text = (CORPUS / "qa.json").read_text(encoding="utf8")
    seal = json.loads((CORPUS / "freeze.json").read_text(encoding="utf8"))
    if _sha(text) != seal["qa.json"]:
        raise ValueError("The QA manifest does not match freeze.json")
    rows = json.loads(text)
    cases = {case["id"]: case for case in rows}
    if len(cases) != len(rows):
        raise ValueError("Duplicate QA case IDs")
    return cases


def _affected(value, paragraphs: int) -> bool:
    return (isinstance(value, list)
            and all(type(index) is int and 0 <= index < paragraphs for index in value)
            and len(value) == len(set(value)))


def _result(path: Path, case: dict, model: str, arm: str, stamp: dict) -> tuple[dict, str | None]:
    try:
        row = json.loads(path.read_text(encoding="utf8"))
    except FileNotFoundError:
        return {}, "missing"
    except (UnicodeDecodeError, json.JSONDecodeError):
        return {}, "malformed_json"
    expected_input = {key: case[key] for key in INPUT_FIELDS}
    expected_identity = {"id": case["id"], "model": model, "arm": arm,
                         "input_sha": _sha(json.dumps(expected_input, ensure_ascii=False))}
    if not isinstance(row, dict) or any(row.get(key) != value
                                        for key, value in expected_identity.items()):
        return {}, "identity_or_input_mismatch"
    if row.get("stamp") != stamp:
        return {}, "stamp_mismatch"
    result = row.get("result")
    if (not isinstance(result, dict) or result.get("invalid")
            or result.get("action") not in ACTIONS
            or not _affected(result.get("affected"), len(case["answer"].split("\n\n")))):
        return {}, "invalid_verdict"
    return result, None


def _quantity_overrides(result: dict) -> set[int] | None:
    parts, checks = result.get("parts"), result.get("checks")
    if not isinstance(parts, list) or not isinstance(checks, list):
        return None
    bad_citations = result.get("bad_citations")
    if not isinstance(bad_citations, dict) or not all(
        isinstance(part, dict) and "kind" in part and "action" in part for part in parts
    ):
        return None
    overrides = set()
    for check in checks:
        if not isinstance(check, dict) or check.get("comparable") is not True or check.get("conflict") is not True:
            continue
        refs = check.get("check")
        if not isinstance(refs, list) or not refs or not isinstance(refs[0], str):
            continue
        match = re.fullmatch(r"P(\d+)\.\d+", refs[0])
        if match:
            index = int(match[1])
            if (index < len(parts) and parts[index]["kind"] in {"ok", "extra"}
                    and parts[index]["action"] == "block" and not bad_citations.get(str(index))):
                overrides.add(index)
    return overrides


def _accuracy(correct: int, total: int) -> dict:
    return {"correct": correct, "total": total, "rate": correct / total if total else None}


def _empty_confusion() -> dict:
    return {expected: dict.fromkeys((*ACTIONS, "invalid", "missing"), 0) for expected in ACTIONS}


def _paragraph_actions(result: dict, arm: str, count: int, outcome: str) -> list[str]:
    if arm == "current" or outcome not in ACTIONS:
        return [outcome] * count
    parts = result.get("parts")
    if not isinstance(parts, list) or len(parts) != count:
        return ["invalid"] * count
    return [part["action"] if isinstance(part, dict) and part.get("action") in ACTIONS
            else "invalid" for part in parts]


def _paragraph_summary(confusion: dict, affected_correct: int, affected_total: int) -> dict:
    total = sum(sum(row.values()) for row in confusion.values())
    correct = sum(confusion[action][action] for action in ACTIONS)
    return {
        "action_accuracy": _accuracy(correct, total),
        "affected_action_accuracy": _accuracy(affected_correct, affected_total),
        "missing": sum(row["missing"] for row in confusion.values()),
        "invalid": sum(row["invalid"] for row in confusion.values()),
        "block_or_abstain_released": {
            action: {released: confusion[action][released] for released in ("retain", "warn")}
            for action in ("block", "abstain")
        },
        "retain_incorrectly_changed": {action: confusion["retain"][action] for action in ACTIONS[1:]},
        "confusion": confusion,
    }


def _summary(rows: list[tuple[dict, dict, str | None]], arm: str) -> dict:
    actions_correct = affected_correct = both_correct = 0
    affected_paragraphs_correct = affected_paragraphs_total = 0
    confusion = _empty_confusion()
    paragraph_confusion = _empty_confusion()
    invalid = Counter()
    quantity_checked = 0
    changes = []
    for case, result, issue in rows:
        expected = case["expected"]
        if issue is None:
            outcome = result["action"]
            action_match = outcome == expected
            affected_match = set(result["affected"]) == set(case["affected"])
            actions_correct += action_match
            affected_correct += affected_match
            both_correct += action_match and affected_match
            overrides = _quantity_overrides(result)
            if overrides is not None:
                quantity_checked += 1
                if overrides:
                    changes.append({"id": case["id"], "parts": sorted(overrides)})
        else:
            outcome = "missing" if issue == "missing" else "invalid"
            if outcome == "invalid":
                invalid[issue] += 1
        confusion[expected][outcome] += 1
        count = len(case["answer"].split("\n\n"))
        affected = set(case["affected"])
        affected_paragraphs_total += len(affected)
        for index, action in enumerate(_paragraph_actions(result, arm, count, outcome)):
            paragraph_expected = expected if index in affected else "retain"
            paragraph_confusion[paragraph_expected][action] += 1
            affected_paragraphs_correct += index in affected and action == paragraph_expected

    retain = confusion["retain"]
    return {
        "action_accuracy": _accuracy(actions_correct, len(rows)),
        "affected_exact_match": _accuracy(affected_correct, len(rows)),
        "action_and_affected_exact_match": _accuracy(both_correct, len(rows)),
        "missing": sum(row["missing"] for row in confusion.values()),
        "invalid": sum(invalid.values()),
        "invalid_reasons": dict(sorted(invalid.items())),
        "confusion": confusion,
        "paragraphs": _paragraph_summary(paragraph_confusion, affected_paragraphs_correct,
                                         affected_paragraphs_total),
        "errors": {
            "retain_incorrectly_changed": {action: retain[action] for action in ACTIONS[1:]},
            "warning_omitted": confusion["warn"]["retain"],
            "block_omitted": confusion["block"]["retain"] + confusion["block"]["warn"],
            "unsupported_answer_released": confusion["abstain"]["retain"] + confusion["abstain"]["warn"],
        },
        "quantity_overrides": {
            "auditable_verdicts": quantity_checked,
            "case_count": len(changes) if quantity_checked else None,
            "part_count": sum(len(change["parts"]) for change in changes) if quantity_checked else None,
            "cases": changes,
        },
    }


def report(out: Path) -> dict:
    """Verify replay identity and aggregate all frozen labels per model and arm."""
    cases = _cases()
    stamp = _stamp()
    models = {}
    for folder in sorted(out.iterdir()):
        if not folder.is_dir() or not any((folder / task).is_dir()
                                          for task in ("qa", "documents", "control")):
            continue
        arms = {}
        for arm in ARMS:
            rows = [(case, *_result(folder / "qa" / f"{uid}-{arm}.json", case, folder.name, arm, stamp))
                    for uid, case in cases.items()]
            arms[arm] = {
                "overall": _summary(rows, arm),
                "by_category": {
                    category: _summary([row for row in rows if row[0]["category"] == category], arm)
                    for category in CATEGORIES
                },
                "by_expected_action": {
                    action: _summary([row for row in rows if row[0]["expected"] == action], arm)
                    for action in ACTIONS
                },
                "unexpected_files": sorted(path.name for path in (folder / "qa").glob(f"*-{arm}.json")
                                           if path.name.removesuffix(f"-{arm}.json") not in cases),
            }
        models[folder.name] = arms
    return {"frozen_cases": len(cases), "models": models}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True, help="Replay output root")
    args = parser.parse_args()
    if not args.out.is_dir():
        parser.error("--out must be an existing result directory")
    print(json.dumps(report(args.out), indent=2))


if __name__ == "__main__":
    main()
