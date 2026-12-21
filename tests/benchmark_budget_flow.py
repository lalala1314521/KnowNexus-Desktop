"""Paired local P0-B replay on frozen fixtures. No profile, credentials, remote URLs or user DB."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import time
from unittest.mock import patch

import httpx
from langchain_core.messages import AIMessage


HERE = Path(__file__).resolve().parent


def fixtures():
    samples = json.loads((HERE / "fixtures/knowledge_extraction_gold_v3.json").read_text("utf8"))["samples"]
    zh = "\n\n".join(s["source_text"] for s in samples if s["id"] != "ke-09")
    collection = "\n\n".join(s["source_text"] for s in samples)
    en = samples[8]["source_text"]
    code = (HERE / "benchmark_local_generation.py").read_text("utf8").split("def long_fixture")[0]
    # A long English record with a single emoji and the decisive condition in the middle.
    logs = [f"Inspection {i:02d}. The team checked the corridor and recorded the result in the register."
            for i in range(53)]
    logs[0] = "🌧 Field notebook. Preliminary checks do not authorize opening the station."
    logs[23] = "The duty manager must obtain written approval from the independent inspector before reopening."
    logs[-1] = "The reopening request remains pending."
    mixed = "\n".join(logs)
    qa = [
        ("zh", zh, "回答两个问题。间隔复习遇到遗忘时应怎么做？导航试验能否证明新系统带来了更好的表现，为什么？"),
        ("en", en, "What is inductive bias? Can I use its statistical definition instead? Reply briefly in English."),
        ("code", code, "在这段请求代码中，随机种子、温度和提示缓存的参数名和值分别是什么？"),
        ("emoji", mixed, "What is required to reopen the station, and is the request approved? Answer in English."),
        ("insufficient", samples[9]["source_text"], "第二轮试验的预算金额是多少？"),
        ("scope", samples[10]["source_text"], "修改正文后旧版本是否会被覆盖，机器生成关系是否自动确认？"),
    ]
    generation = [
        ("short", samples[9]["source_text"], samples[9]["key_points"]),
        ("collection", collection, [fact for s in samples for fact in s["key_points"]]),
        ("mixed", mixed, [{"evidence": [{"quote": logs[i]}]} for i in (0, 23, -1)]),
    ]
    return qa, generation, [("overview", samples[10]["source_text"], samples[10]["key_points"])]


class LoopbackModel:
    context_window = 8192

    def __init__(self, port):
        self.http = httpx.Client(base_url=f"http://127.0.0.1:{port}", trust_env=False, timeout=240)
        self.model_name = self.http.get("/v1/models").raise_for_status().json()["data"][0]["id"]
        self.calls = []
        self.lock = threading.Lock()
        self.max_tokens = 512

    def invoke(self, messages):
        from app.services.token_budget import model_budget

        with self.lock:
            chat = [{"role": "system" if m.type == "system" else "user", "content": m.content}
                    for m in messages]
            budget = model_budget(self)
            estimate = budget.cost(*(m.content for m in messages))
            start = time.perf_counter()
            response = self.http.post("/v1/chat/completions", json={
                "model": self.model_name, "messages": chat, "max_tokens": self.max_tokens,
                "temperature": 0, "seed": 42, "cache_prompt": False,
            }).raise_for_status().json()
            seconds = time.perf_counter() - start
            assert response["model"] == self.model_name
            choice, usage = response["choices"][0], response["usage"]
            self.calls.append({
                "prompt": usage["prompt_tokens"], "completion": usage["completion_tokens"],
                "estimate": estimate, "limit": budget.input_limit, "stop": choice["finish_reason"],
                "elapsed": round(seconds, 3),
                "digest": hashlib.sha256(json.dumps(chat, ensure_ascii=False).encode()).hexdigest(),
                "reply": choice["message"]["content"],
            })
            return AIMessage(content=choice["message"]["content"], response_metadata={
                "finish_reason": choice["finish_reason"], "token_usage": usage,
            })


def run_qa(model, source, question):
    from app.services import knowledge

    passage = dict(text=source, char_start=0, source_id="s", source_version_id="v",
                   version_number=1, title="测试资料")
    contexts, chunks = [], []
    with patch.object(knowledge, "_active_model_descriptor", return_value=("openai_compatible", model.model_name)), \
         patch.object(knowledge, "_resolve_ask_scope", return_value=(["v"], None, "fixture")), \
         patch("app.memory.repos.source_repo.read_focused_passage", return_value=passage), \
         patch("app.services.model_profiles.model_available", return_value=True), \
         patch.object(knowledge, "get_llm", return_value=model):
        result = knowledge.answer_question(question, focus={}, web_fallback=False, on_context=contexts.append,
                                           on_token=chunks.append if model.max_tokens == 16 else None)
    delivered = []
    for item in result["sources"]:
        loc = item["locator"]
        body = item["context_excerpt"].partition("\n")[2]
        assert body == source[loc["char_start"]:loc["char_end"]]
        delivered.append([loc["char_start"], loc["char_end"]])
    return {"answer": result["answer"], "partial": result["partial"], "delivered": delivered,
            "stream_matches": "".join(chunks) == result["answer"] if model.max_tokens == 16 else None,
            "ui_estimate": contexts[0]["prompt_tokens"], "gate": result["context_usage"].get("evidence_gate")}


def run_map(model, source, facts):
    from app.services import longtext, evidence_selection

    supplements = []
    original = evidence_selection.coverage_points

    def track(*args, **kwargs):
        result = original(*args, **kwargs)
        supplements.extend(p["text"] for p in result)
        return result

    with patch.object(evidence_selection, "coverage_points", track), \
         patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "ngram"}):
        result = longtext.map_reduce(source, llm=model)
    report = result["report"]
    points = result["knowledge_contract"]["key_points"]
    groups = []
    for point in points:
        spans = point.get("evidence", [])
        for e in spans:
            assert 0 <= e["start"] < e["end"] <= len(source) and source[e["start"]:e["end"]] == e["quote"]
        groups.append(([e["quote"] for e in spans], point["text"] in supplements))

    def hits(include_supplement):
        return [i for i, fact in enumerate(facts) if fact["evidence"] and any(
            (include_supplement or not local) and all(any(e["quote"] in s for s in quotes) for e in fact["evidence"])
            for quotes, local in groups
        )]

    return {"chunks": report["chunks"], "incomplete": report["incomplete_chunks"], "points": len(points),
            "relations": report["relations"], "recovery": report["extraction_recovery"],
            "total_facts": len(facts), "hits": hits(True), "pre_supplement": hits(False),
            "outline": result["markdown"]}


def run_overview(model, source, facts):
    from app.services import longtext, graph_generation
    from app.services.token_budget import BudgetExceeded

    with patch.object(longtext, "embed_texts_detailed", return_value={"semantic_available": False, "backend": "ngram"}):
        try:
            data = graph_generation._generate_graph_fields_impl(source, llm=model, generation_depth="overview")
        except BudgetExceeded as exc:
            return {"error": str(exc)}
    contract = data.get("knowledge_contract") or {}
    evidence = [[s["quote"] for s in point.get("evidence", []) if isinstance(s, dict)
                 and s.get("quote") and source[s.get("start"):s.get("end")] == s["quote"]]
                for point in contract.get("key_points", [])]
    hits = [i for i, fact in enumerate(facts) if fact["evidence"] and any(
        all(any(e["quote"] in s for s in quotes) for e in fact["evidence"]) for quotes in evidence)]
    return {"error": data.get("error"), "tier": data.get("long_text_tier"), "hits": hits,
            "total_facts": len(facts), "points": len(evidence), "outline": data.get("graph_markdown"),
            "recovery": data.get("long_text_report", {}).get("extraction_recovery")}


def run_control(model, source, operation):
    from app.services.llm import invoke_structured
    from app.services.token_budget import BudgetExceeded, OutputTruncated
    if operation == "qa":
        return run_qa(model, source, "请分三段逐个说明这三个定义的区别，并引用原文。")
    try:
        invoke_structured('只返回一个 JSON 对象，键为 text，值为下面完整原文。\\n' + source, llm=model)
    except OutputTruncated:
        return {"rejected": "truncated"}
    except BudgetExceeded:
        return {"rejected": "before_dispatch"}
    raise AssertionError("Expected explicit rejection of the control request")


def main(args, tmp):
    for name in ("DEEPSEEK_API_KEY", "TAVILY_API_KEY", "MOONSHOT_API_KEY", "MODEL_VAULT_KEY",
                 "KNOWNEXUS_SIDECAR_TOKEN", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"):
        os.environ[name] = ""
    model = LoopbackModel(args.port)
    os.environ.update(KNOWNEXUS_DATA_DIR=tmp, DATABASE_PATH=str(Path(tmp) / "test.db"),
                      PYTHON_DOTENV_DISABLED="1", EMBEDDING_PROVIDER="ngram", CONCEPT_LLM_DISAMBIGUATION="0",
                      SEMANTIC_ALIGN_ENABLED="0", HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
                      LLM_CONTEXT_WINDOW="8192", LLM_TOKENIZER_PATH=str(args.tokenizer or ""),
                      LLM_TOKENIZER_MODEL=model.model_name if args.tokenizer else "",
                      OBJECT_EXTRACTION_MODELS="", NATIVE_EXTRACTION_MODELS="", LLM_MAX_CONCURRENCY="1")
    sys.path.insert(0, str(args.app_root.resolve()))
    from app.config import config
    from app.services.token_budget import model_budget
    from langchain_core.messages import HumanMessage

    assert Path(config.DATABASE_PATH).resolve().is_relative_to(Path(tmp).resolve())
    counter = model_budget(model).report()["counter"]
    if args.tokenizer and not counter.startswith("local_"):
        raise ValueError("explicit tokenizer is not active")
    model.invoke([HumanMessage(content="Reply OK.")])
    qa, generation, overview = fixtures()
    controls = [("cut-qa", qa[1][1], "qa"), ("cut-json", qa[1][1], "json"),
                ("oversize", "0123456789 " * 5000, "json")]
    with args.output.open("x", encoding="utf8") as out:
        for task, cases, function, cap in (("qa", qa, run_qa, 512), ("map", generation, run_map, 2048),
                                           ("overview", overview, run_overview, 2048),
                                           ("control", controls, run_control, 16)):
            for name, source, target in cases:
                if args.only and name not in args.only:
                    continue
                config.LLM_OUTPUT_TOKENS = model.max_tokens = cap
                model.calls.clear()
                start = time.perf_counter()
                row = function(model, source, target)
                row.update(id=name, task=task, counter=counter, model=model.model_name, calls=model.calls,
                           source_digest=hashlib.sha256(source.encode()).hexdigest(),
                           elapsed=round(time.perf_counter() - start, 3))
                print(json.dumps(row, ensure_ascii=False), file=out, flush=True)
                print(name, len(model.calls), sum(c["prompt"] + c["completion"] for c in model.calls),
                      row["elapsed"], row.get("answer", row.get("hits")), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app-root", type=Path, default=HERE.parent)
    parser.add_argument("--port", required=True, type=int)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--tokenizer", type=Path)
    parser.add_argument("--only", nargs="+")
    with tempfile.TemporaryDirectory(prefix="kn-token-evaluation-", ignore_cleanup_errors=True) as td:
        main(parser.parse_args(), td)
