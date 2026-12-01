"""Record advisory relation audits for a frozen generation run without changing graph state."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from app.prompts.graph_gen import GRAPH_RELATION_AUDIT_PROMPT
from app.services.knowledge_eval import load_dataset, validate_dataset
from app.services.knowledge_production_eval import _RecordingLLM
from app.services.llm import get_llm
from app.services.relation_audit import audit_graph_relations


def run(dataset_path: Path, generation_path: Path, output_path: Path,
        *, sample_ids: set[str] | None = None) -> dict[str, Any]:
    dataset = load_dataset(dataset_path)
    issues = validate_dataset(dataset)
    if issues:
        raise ValueError(f"固定集结构或证据无效：{issues}")
    generation = json.loads(generation_path.read_text(encoding="utf-8"))
    digest = hashlib.sha256(dataset_path.read_bytes()).hexdigest()
    if generation.get("dataset_sha256") != digest:
        raise ValueError("生成结果与固定集散列不匹配")
    known = {sample["id"] for sample in dataset["samples"]}
    if sample_ids is not None and not sample_ids <= known:
        raise ValueError(f"未知样本ID：{sorted(sample_ids - known)}")
    expected = {
        "requirementId": "N05", "taskPackage": "G02", "scope": "advisory only; no graph or database write",
        "dataset_sha256": digest,
        "generation_sha256": hashlib.sha256(generation_path.read_bytes()).hexdigest(),
        "audit_prompt_sha256": hashlib.sha256(GRAPH_RELATION_AUDIT_PROMPT.encode("utf-8")).hexdigest(),
        "model": "deepseek-flash", "thinking_mode": "disabled", "samples": [],
    }
    result = expected
    if output_path.exists():
        previous = json.loads(output_path.read_text(encoding="utf-8"))
        for key in ("dataset_sha256", "generation_sha256", "audit_prompt_sha256", "model", "thinking_mode"):
            if previous.get(key) != expected[key]:
                raise ValueError(f"现有审核输出的 {key} 不匹配；请换新文件名")
        result = previous
    generated = {sample["sample_id"]: sample for sample in generation["samples"]}
    completed = {sample["sample_id"] for sample in result["samples"] if sample["status"] == "completed"}
    client = get_llm("deepseek-flash", thinking_mode="disabled")
    for sample in dataset["samples"]:
        sample_id = sample["id"]
        if (sample_ids is not None and sample_id not in sample_ids) or sample_id in completed:
            continue
        generated_sample = generated.get(sample_id)
        if not generated_sample or generated_sample.get("status") != "completed":
            raise ValueError(f"{sample_id} 尚无完整生成结果")
        contract = generated_sample["contract"]
        recorder = _RecordingLLM(client)
        try:
            audit = audit_graph_relations(sample["source_text"], contract["nodes"], contract["relations"], llm=recorder)
            row = {"sample_id": sample_id, "status": "completed", "audit": audit, "responses": recorder.responses}
        except Exception as exc:
            row = {"sample_id": sample_id, "status": "audit_failed", "error_type": type(exc).__name__, "error": str(exc), "responses": recorder.responses}
        result["samples"] = [item for item in result["samples"] if item["sample_id"] != sample_id] + [row]
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{sample_id}: {row['status']}", flush=True)
        if row["status"] != "completed":
            break
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--generation", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--sample-id", action="append", dest="sample_ids")
    args = parser.parse_args()
    run(args.dataset, args.generation, args.output,
        sample_ids=set(args.sample_ids) if args.sample_ids else None)


if __name__ == "__main__":
    main()
