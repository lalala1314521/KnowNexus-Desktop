"""Paired offline QA checks with an actual temporary index and a loopback model."""
import argparse
import json
import os
from pathlib import Path
import sys
import tempfile

import httpx


# Independent QA fixtures. Only the indexed documents and the user questions
# are visible to the model. Semantic judgments are recorded separately.
DOCUMENTS = {
    "trial": "蓝桥系统试点在五月测得准点率为72%，六月为81%。同期还新增了两条快线。没有设置对照组，不能把变化归因于系统上线。",
    "east": "北坡东线仅在白天开放。遇到暴雨必须关闭，重新开放前需要巡检。",
    "west": "北坡西线全天开放。遇到暴雨可以继续运行，但须限速至每小时十公里。",
    "plan": "远山班只允许已通过基础考试的学员报名。考试通过不保证录取，还要按报名顺序分配剩余名额。",
    "clinic": "青禾服务点周三暂停柜台办理，线上申请照常受理。周四柜台恢复，上午只接待已预约用户。",
    "archive": "云册在每周末把当周新增条目写入离线备份。备份文件仅保存十四天。",
    "conflict": "松海仓库盘点记录甲写着库存42箱。盘点记录乙写着同批库存38箱。两份记录没有时间戳，无法判断哪份是最终结果。",
}
CASES = (
    ("trial", "蓝桥系统试点的准点率有何变化，能证明是系统上线的效果吗？", ["trial"], False),
    ("compare", "暴雨时北坡东线与北坡西线各应怎样处置？", ["east", "west"], True),
    ("followup", "前者恢复开放前还要做什么？", ["east", "west"], False),
    ("conflict", "松海仓库的最终库存是多少箱？", ["conflict"], True),
    ("absent", "蓝桥系统试点的采购费用是多少元？", ["trial"], False),
    ("condition", "通过基础考试就一定能进远山班吗？", ["plan"], True),
    ("exception", "周三和周四上午分别能去青禾服务点柜台现场办理吗？", ["clinic"], False),
    ("unknown", "云册的离线备份采用了哪种压缩算法？", ["archive"], False),
)


def compare(paths, cases, documents):
    """Align real answers for human review. A verified offset does not score an answer."""
    models = set()
    pairs = {name: {"question": question} for name, question, _, _ in cases}
    totals = {}
    for phase, path in zip(("before", "after"), paths, strict=True):
        rows = [json.loads(line) for line in path.read_text(encoding="utf8").splitlines()]
        if [r["id"] for r in rows] != list(pairs):
            raise ValueError("missing, duplicate or reordered QA cases")
        count = 0
        for row, (name, question, scope, stream) in zip(rows, cases, strict=True):
            models.add(row["model"])
            if row["question"] != question or row["stream"] != stream or not row["answer"].strip():
                raise ValueError(f"case mismatch: {name}")
            excerpts = []
            for key, start, end in row["sources"]:
                if key not in scope or not 0 <= start < end <= len(documents[key]):
                    raise ValueError(f"citation out of scope: {name}")
                excerpts.append(documents[key][start:end])
            count += len(excerpts)
            pairs[name][phase] = dict(answer=row["answer"], excerpts=excerpts,
                                      history_turns=row["history_turns"], partial=row["partial"],
                                      evidence_gate=row.get("evidence_gate"))
        totals[phase] = dict(sources=count, partial=sum(r["partial"] for r in rows),
                             estimated=sum(r["estimated"] for r in rows))
    if len(models) != 1:
        raise ValueError("expected one model across both QA runs")
    print(json.dumps(dict(model=models.pop(), totals=totals, cases=pairs), ensure_ascii=False))


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--port", type=int, default=18943)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--output", type=Path)
    mode.add_argument("--compare", type=Path, nargs=2, metavar=("BEFORE", "AFTER"))
    datasets = parser.add_mutually_exclusive_group()
    datasets.add_argument("--independent", action="store_true", help="additional QA pairs and original controls")
    datasets.add_argument("--blind", action="store_true", help="post-freeze QA cases only")
    datasets.add_argument("--holdout", action="store_true", help="second held-out QA pairs only")
    datasets.add_argument("--reserved", action="store_true", help="final reserved QA pairs only")
    datasets.add_argument("--cross-source", action="store_true", help="cross-source conflicts and scope controls")
    args = parser.parse_args()
    cases, documents = CASES, DOCUMENTS
    if args.independent:
        import independent_quality_cases as holdout

        documents = {**DOCUMENTS, **holdout.DOCUMENTS}
        cases = (*CASES, *((name, question, [key], stream)
                           for name, question, key, stream in holdout.QA))
    if args.blind:
        import independent_quality_cases as holdout

        documents, cases = holdout.BLIND_DOCUMENTS, holdout.BLIND_CASES
    if args.holdout:
        import independent_quality_cases as holdout

        documents, cases = holdout.HOLDOUT_DOCUMENTS, holdout.HOLDOUT_CASES
    if args.reserved:
        import independent_quality_cases as holdout

        documents, cases = holdout.RESERVED_DOCUMENTS, holdout.RESERVED_CASES
    if args.cross_source:
        from natural_document_cases import cross_source_cases

        documents, cases = cross_source_cases()
    if args.compare:
        return compare(args.compare, cases, documents)
    url = f"http://127.0.0.1:{args.port}/v1"
    response = httpx.get(url + "/models", trust_env=False, timeout=10)
    response.raise_for_status()
    model = response.json()["data"][0]["id"]
    sys.path.insert(0, str(args.app_root.resolve()))
    with tempfile.TemporaryDirectory(prefix="kn-real-qa-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", SEMANTIC_ALIGN_ENABLED="0",
                          LLM_CONTEXT_WINDOW="16384", LLM_OUTPUT_TOKENS="512",
                          NO_PROXY="127.0.0.1,localhost", MODEL_VAULT_KEY="")
        from app.memory.database import init_db
        from app.services import knowledge, model_profiles, source_index
        from app.services.source_storage import persist_source

        init_db()
        profile = model_profiles.add_model_profile("离线问答对照", "openai_compatible", model, "", url)
        model_profiles.select_model_profile(profile["id"])
        versions = {}
        for key, body in documents.items():
            stored = persist_source(source_type="text", title=key, source_name=key,
                                    content=body, parse_status="ready")
            version = stored["version"]["id"]
            if source_index.ensure_source_index(version)["status"] != "ready":
                raise RuntimeError("test index unavailable")
            versions[key] = version
        with args.output.open("x", encoding="utf8") as out:
            for name, question, scope, stream in cases:
                tokens = []
                thread = "compare" if name == "followup" else name
                result = knowledge.answer_question(
                    question, use_database=True, web_fallback=False, thread_id=thread,
                    source_version_ids=[versions[k] for k in scope],
                    on_token=tokens.append if stream else None,
                )
                usage = result["context_usage"]
                if (result["web_fallback_used"] or usage["model"] != model
                        or "当前无法调用模型" in result["answer"]
                        or "调用诊断" in result["answer"] or not result["answer"].strip()):
                    raise RuntimeError(f"{name}: local inference failed: {result['answer'][:200]}")
                if stream and "".join(tokens).strip() != result["answer"].strip():
                    raise RuntimeError(f"{name}: streamed output differs")
                sources = []
                for source in result["sources"]:
                    key = next(k for k in scope if versions[k] == source["source_version_id"])
                    loc = source["locator"]
                    start, end = loc["char_start"], loc["char_end"]
                    excerpt = source["context_excerpt"].partition("\n")[2]
                    if not excerpt or documents[key][start:end] != excerpt:
                        raise ValueError("citation mismatch")
                    sources.append([key, start, end])
                row = dict(id=name, model=model, question=question, stream=stream,
                           answer=result["answer"], sources=sources, partial=result["partial"],
                           tokens=usage["total_tokens"], estimated=usage["estimated"],
                           evidence_gate=usage.get("evidence_gate"),
                           history_turns=usage["breakdown"]["history_turns"])
                print(json.dumps(row, ensure_ascii=False), file=out, flush=True)
                print(name, model, len(sources), result["finish_reason"], flush=True)


if __name__ == "__main__":
    run()
