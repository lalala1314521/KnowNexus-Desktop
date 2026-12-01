"""Run selected frozen G02 development samples without writing a graph."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from langchain_core.messages import HumanMessage

from app.config import config
from app.services.knowledge_contract import validate_knowledge_contract
from app.services.knowledge_eval import DEFAULT_DATASET, load_dataset, validate_dataset
from app.services.llm import get_llm, invoke_safe, _extract_json_object
from app.services.moonshot_responses import MoonshotResponseError


DEFAULT_PROMPT = Path(__file__).resolve().parents[2] / "docs" / "evidence" / "knowledge-extraction-deepseek-flash-contract-only-prompt-v2-2026-09-23.txt"


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def run(
    dataset_path: Path,
    prompt_path: Path,
    output_path: Path,
    model: str,
    limit: int = 12,
    sample_ids: set[str] | None = None,
    thinking_mode: str | None = None,
) -> dict:
    dataset = load_dataset(dataset_path)
    issues = validate_dataset(dataset)
    if issues:
        raise ValueError(f"冻结集验证失败：{issues}")
    prompt_template = prompt_path.read_text(encoding="utf-8")
    dataset_hash = _sha256(dataset_path.read_bytes())
    prompt_hash = _sha256(prompt_path.read_bytes())
    provider = "moonshot" if model == config.MOONSHOT_MODEL else "deepseek"
    result = {
        "requirementId": "N05", "stepId": "S06", "taskPackage": "G02",
        "dataset_id": dataset["dataset_id"], "dataset_sha256": dataset_hash,
        "prompt_sha256": prompt_hash, "model": model,
        "provider": "Moonshot Responses API" if provider == "moonshot" else "DeepSeek Chat Completions API",
        "endpoint": config.MOONSHOT_RESPONSES_URL if provider == "moonshot" else config.DEEPSEEK_BASE_URL,
        "temperature": None if provider == "moonshot" else 0.2, "samples": [],
        "thinking_mode": thinking_mode if provider == "deepseek" else None,
        "scope": "frozen repository development materials only; no graph or production database write",
    }
    if output_path.exists():
        previous = json.loads(output_path.read_text(encoding="utf-8"))
        for key in ("dataset_sha256", "prompt_sha256", "model", "thinking_mode"):
            if previous.get(key) != result[key]:
                raise ValueError(f"现有输出的 {key} 不匹配；请换新文件名")
        result = previous
    dataset_ids = {sample["id"] for sample in dataset["samples"]}
    if sample_ids is not None and not sample_ids <= dataset_ids:
        raise ValueError(f"未知样本ID：{sorted(sample_ids - dataset_ids)}")
    completed = {item["sample_id"] for item in result["samples"] if item["status"] == "completed"}
    llm = get_llm(model, thinking_mode=thinking_mode) if thinking_mode is not None else get_llm(model)
    selected_samples = dataset["samples"] if sample_ids is not None else dataset["samples"][:limit]
    for sample in selected_samples:
        if sample_ids is not None and sample["id"] not in sample_ids:
            continue
        if sample["id"] in completed:
            continue
        prompt = prompt_template.format(source=sample["source_text"])
        try:
            response = invoke_safe(llm, [HumanMessage(content=prompt)], context="g02_frozen_eval")
            raw_text = response.content if isinstance(response.content, str) else str(response.content)
            contract = _extract_json_object(raw_text)
            if contract is None:
                item = {"sample_id": sample["id"], "status": "invalid_json", "raw_text": raw_text}
            else:
                normalized, validation = validate_knowledge_contract(contract, sample["source_text"])
                item = {
                    "sample_id": sample["id"], "status": "completed", "raw_text": raw_text,
                    "contract": normalized, "validation_issues": validation,
                    "usage": response.response_metadata.get("usage") or response.response_metadata.get("token_usage") or response.usage_metadata,
                    "response_id": response.response_metadata.get("response_id"),
                    "response_status": response.response_metadata.get("status"),
                    "response_model": response.response_metadata.get("model") or response.response_metadata.get("model_name"),
                }
        except Exception as exc:
            item = {"sample_id": sample["id"], "status": "request_failed", "error_type": type(exc).__name__}
            if isinstance(exc, MoonshotResponseError):
                # The adapter only exposes a fixed, redacted error category or status.
                item["error_summary"] = str(exc)
        result["samples"] = [value for value in result["samples"] if value["sample_id"] != sample["id"]] + [item]
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{sample['id']}: {item['status']}", flush=True)
        if item["status"] == "request_failed":
            break
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--prompt", type=Path, default=DEFAULT_PROMPT)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--model", default="kimi-k3")
    parser.add_argument("--limit", type=int, default=12)
    parser.add_argument("--sample-id", action="append", dest="sample_ids", help="仅运行指定固定样本，可重复")
    parser.add_argument("--thinking", choices=("default", "disabled", "low"), default="disabled", help="DeepSeek评测默认关闭高成本思考；Kimi忽略此选项")
    args = parser.parse_args()
    thinking_mode = args.thinking if args.model != config.MOONSHOT_MODEL and args.thinking != "default" else None
    run(args.dataset, args.prompt, args.output, args.model, args.limit, set(args.sample_ids) if args.sample_ids else None, thinking_mode)


if __name__ == "__main__":
    main()
