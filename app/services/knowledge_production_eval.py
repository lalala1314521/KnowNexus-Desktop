"""Evaluate the production generation path on frozen material without saving graphs."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import tempfile
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Callable

from app.prompts.graph_gen import GRAPH_GEN_PROMPT
from app.prompts.knowledge_contract_graph import CONTRACT_GRAPH_PROMPT
from app.prompts.relation_claims import RELATION_CLAIM_ALIGNMENT_PROMPT, RELATION_CLAIM_EXTRACTION_PROMPT
from app.services.contract_graph_generation import generate_contract_graph
from app.services.graph_generation import generate_graph_fields
from app.services.knowledge_contract import validate_knowledge_contract
from app.services.knowledge_eval import DEFAULT_DATASET, load_dataset, validate_dataset
from app.services.llm import get_llm

ROOT = Path(__file__).resolve().parents[2]
PINNED_FILES = (
    "app/services/knowledge_production_eval.py", "app/services/graph_generation.py",
    "app/services/contract_graph_generation.py", "app/services/longtext.py",
    "app/services/knowledge_contract.py", "app/services/relation_claim_pipeline.py",
    "app/services/llm.py", "app/prompts/graph_gen.py",
    "app/prompts/knowledge_contract_graph.py", "app/prompts/relation_claims.py",
)


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _binding(dataset_path: Path, model: str, thinking_mode: str, path_mode: str) -> dict[str, Any]:
    prompts = {
        "graph": GRAPH_GEN_PROMPT, "contract": CONTRACT_GRAPH_PROMPT,
        "relation_claim_extraction": RELATION_CLAIM_EXTRACTION_PROMPT,
        "relation_claim_alignment": RELATION_CLAIM_ALIGNMENT_PROMPT,
    }
    return {
        "version": 1,
        "dataset_sha256": _sha256(dataset_path.read_bytes()),
        "source_sha256": {name: _sha256((ROOT / name).read_bytes()) for name in PINNED_FILES},
        "prompt_sha256": {name: _sha256(value.encode("utf-8")) for name, value in prompts.items()},
        "requested_model": model, "thinking_mode": thinking_mode, "path_mode": path_mode,
    }


@contextmanager
def _output_lock(output_path: Path):
    """Prevent concurrent cooperating runs from replacing one another's samples."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    lock = output_path.with_name(output_path.name + ".lock")
    fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    try:
        os.close(fd)
        yield
    finally:
        lock.unlink()


def _atomic_write(output_path: Path, result: dict[str, Any]) -> None:
    data = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    fd, name = tempfile.mkstemp(prefix=output_path.name + ".", suffix=".tmp", dir=output_path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, output_path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def _messages_for_record(messages: Any) -> list[dict[str, Any]]:
    values = messages if isinstance(messages, (list, tuple)) else [messages]
    result = []
    for message in values:
        if isinstance(message, str):
            role, content = "human", message
        elif isinstance(message, dict):
            role, content = message.get("role"), message.get("content")
        else:
            role, content = getattr(message, "type", None), getattr(message, "content", None)
        if not isinstance(role, str):
            raise ValueError("model message has no recordable role")
        json.dumps(content, ensure_ascii=False)  # Fail before sending if exact recording is impossible.
        result.append({"role": role, "content": content})
    return result


class _RecordingLLM:
    def __init__(self, underlying: Any, model: str, thinking_mode: str, checkpoint: Callable[[], None]) -> None:
        self.underlying = underlying
        self.model = model
        self.thinking_mode = thinking_mode
        self.checkpoint = checkpoint
        self.responses: list[dict[str, Any]] = []
        self._lock = threading.RLock()

    def invoke(self, messages: Any) -> Any:
        temperature = getattr(self.underlying, "temperature", None)
        if isinstance(temperature, bool) or not isinstance(temperature, (int, float)):
            temperature = "unknown"
        entry = {
            "messages": _messages_for_record(messages), "requested_model": self.model,
            "thinking_mode": self.thinking_mode, "temperature": temperature, "status": "started",
            "temperature_source": "unknown" if temperature == "unknown" else "client_requested",
            "effective_temperature": "unknown",
        }
        with self._lock:
            self.responses.append(entry)
            self.checkpoint()  # Persist the request before the provider call.
        try:
            response = self.underlying.invoke(messages)
        except BaseException as exc:
            with self._lock:
                entry.update(status="failed", error_type=type(exc).__name__)
                self.checkpoint()
            raise
        with self._lock:
            metadata = getattr(response, "response_metadata", None)
            metadata = metadata if isinstance(metadata, dict) else {}
            returned_model = metadata.get("model_name") or metadata.get("model")
            finish_reason = metadata.get("finish_reason")
            usage = metadata.get("usage") or metadata.get("token_usage") or getattr(response, "usage_metadata", None)
            safe_usage = {}
            if isinstance(usage, dict):
                for key in ("input_tokens", "output_tokens", "total_tokens", "prompt_tokens", "completion_tokens"):
                    value = usage.get(key)
                    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
                        safe_usage[key] = value
            entry.update(
                status="completed",
                raw_text=response.content if isinstance(response.content, str) else str(response.content),
                model=returned_model if isinstance(returned_model, str) and re.fullmatch(r"[A-Za-z0-9._:/-]{1,100}", returned_model) else None,
                usage=safe_usage,
                finish_reason=finish_reason if isinstance(finish_reason, str) and finish_reason in {"stop", "length", "content_filter", "tool_calls", "function_call"} else None,
            )
            self.checkpoint()
        return response


def run(
    dataset_path: Path, output_path: Path, *, model: str = "deepseek-flash",
    thinking_mode: str = "disabled", sample_ids: set[str] | None = None,
    path_mode: str = "production",
) -> dict[str, Any]:
    if path_mode not in {"production", "contract_candidate"}:
        raise ValueError("未知生成路径")
    if thinking_mode not in {"disabled", "low", "provider_default"}:
        raise ValueError("未知思考模式")
    if sample_ids is not None and not sample_ids:
        raise ValueError("样本选择不能为空")
    with _output_lock(output_path):
        binding = _binding(dataset_path, model, thinking_mode, path_mode)
        dataset = load_dataset(dataset_path)
        if validate_dataset(dataset):
            raise ValueError("评测集结构/证据无效")
        known_ids = {item["id"] for item in dataset["samples"]}
        if sample_ids is not None and not sample_ids <= known_ids:
            raise ValueError("未知样本ID")
        result = {
            "requirementId": "N05", "taskPackage": "G02",
            "path": "generate_graph_fields(S)" if path_mode == "production" else "generate_contract_graph(S candidate)",
            "dataset_id": dataset["dataset_id"], "dataset_sha256": binding["dataset_sha256"],
            "model": model, "thinking_mode": thinking_mode, "binding": binding,
            "samples": [], "scope": "frozen repository development material; no graph or database write",
        }
        if output_path.exists():
            previous = json.loads(output_path.read_text(encoding="utf-8"))
            if previous.get("binding") != binding or previous.get("binding_after") not in (None, binding):
                raise ValueError("现有输出缺少完整绑定或版本不匹配；请换新文件名")
            previous_samples = previous.get("samples")
            source_hashes = {item["id"]: item["source_sha256"] for item in dataset["samples"]}
            if not isinstance(previous_samples, list):
                raise ValueError("现有输出样本格式无效")
            seen_ids: set[str] = set()
            for item in previous_samples:
                if not isinstance(item, dict):
                    raise ValueError("现有输出样本格式无效")
                sample_id = item.get("sample_id")
                if (not isinstance(sample_id, str) or sample_id not in source_hashes
                        or sample_id in seen_ids or item.get("source_sha256") != source_hashes[sample_id]):
                    raise ValueError("现有输出样本身份或来源不匹配")
                seen_ids.add(sample_id)
            if any(item.get("status") == "completed" and item.get("binding_after") != binding
                   for item in previous_samples):
                raise ValueError("已完成样本缺少运行后绑定；请换新文件名")
            result = previous
        completed = {item["sample_id"] for item in result["samples"] if item["status"] == "completed"}
        selected = [sample for sample in dataset["samples"] if (sample_ids is None or sample["id"] in sample_ids) and sample["id"] not in completed]
        if not selected:
            return result
        result.pop("binding_after", None)
        result["run_status"] = "running"
        _atomic_write(output_path, result)
        try:
            model_client = get_llm(model, thinking_mode=None if thinking_mode == "provider_default" else thinking_mode)
            for sample in selected:
                item = {"sample_id": sample["id"], "status": "running", "source_sha256": sample["source_sha256"], "responses": []}
                previous_item = next((value for value in result["samples"] if value["sample_id"] == sample["id"]), None)
                if previous_item is not None:
                    earlier = list(previous_item.get("prior_attempts", []))
                    earlier.append({key: value for key, value in previous_item.items() if key != "prior_attempts"})
                    item["prior_attempts"] = earlier
                result["samples"] = [value for value in result["samples"] if value["sample_id"] != sample["id"]] + [item]
                recorder = _RecordingLLM(model_client, model, thinking_mode, lambda: _atomic_write(output_path, result))
                item["responses"] = recorder.responses
                _atomic_write(output_path, result)
                try:
                    fields = (generate_graph_fields(sample["source_text"], llm=recorder)
                              if path_mode == "production" else generate_contract_graph(sample["source_text"], recorder))
                    normalized, validation = validate_knowledge_contract(fields.get("knowledge_contract") or {}, sample["source_text"])
                    failed_call = any(response["status"] != "completed" for response in recorder.responses)
                    item.update({
                        "status": "completed" if recorder.responses and not failed_call and not fields.get("error") else "generation_failed",
                        "generation_error_present": bool(fields.get("error")), "contract": normalized,
                        "validation_issues": validation, "graph_mermaid": fields.get("graph_mermaid"),
                        "graph_markdown": fields.get("graph_markdown"), "long_text_tier": fields.get("long_text_tier"),
                    })
                    item["binding_after"] = _binding(dataset_path, model, thinking_mode, path_mode)
                    if item["binding_after"] != binding:
                        item["status"] = "source_changed"
                except Exception as exc:
                    item.update(status="generation_failed", error_type=type(exc).__name__)
                _atomic_write(output_path, result)
                print(f"{sample['id']}: {item['status']}", flush=True)
                if item["status"] != "completed":
                    break
            done = {item["sample_id"] for item in result["samples"] if item["status"] == "completed"}
            result["run_status"] = "completed" if all(sample["id"] in done for sample in selected) else "failed"
        except Exception as exc:
            result.update(run_status="failed", error_type=type(exc).__name__)
        try:
            result["binding_after"] = _binding(dataset_path, model, thinking_mode, path_mode)
            if result["binding_after"] != binding:
                result["run_status"] = "source_changed"
        except Exception as exc:
            result.update(run_status="binding_check_failed", binding_error_type=type(exc).__name__)
        _atomic_write(output_path, result)
        return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--model", default="deepseek-flash")
    parser.add_argument("--thinking", choices=("disabled", "low", "provider_default"), default="disabled")
    parser.add_argument("--sample-id", action="append", dest="sample_ids", help="仅运行指定固定样本，可重复")
    parser.add_argument("--path", choices=("production", "contract_candidate"), default="production")
    args = parser.parse_args()
    result = run(args.dataset, args.output, model=args.model, thinking_mode=args.thinking,
                 sample_ids=set(args.sample_ids) if args.sample_ids else None, path_mode=args.path)
    if result.get("run_status") != "completed":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
