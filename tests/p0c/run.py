"""P0-C frozen replay. Never import the app before configuring the temporary workspace."""
import argparse
import getpass
import json
import os
import sys
import tempfile
import time
from pathlib import Path

from .client import Client, Ledger, LimitReached, OUTPUT, WINDOW, sha

HERE = Path(__file__).resolve().parent
CORPUS = HERE / "corpus"
SEAL = CORPUS / "freeze.json"


def isolate(root):
    for key in ("DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "TAVILY_API_KEY", "MODEL_VAULT_KEY",
                "KNOWNEXUS_SIDECAR_TOKEN", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"):
        os.environ[key] = ""
    os.environ.update(KNOWNEXUS_DATA_DIR=root, DATABASE_PATH=str(Path(root) / "p0c.sqlite"),
                      PYTHONDONTWRITEBYTECODE="1", PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_LOG_DIR="",
                      EMBEDDING_PROVIDER="ngram", SEMANTIC_ALIGN_ENABLED="0", CONCEPT_LLM_DISAMBIGUATION="0",
                      HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", LLM_CONTEXT_WINDOW=str(WINDOW),
                      LLM_OUTPUT_TOKENS=str(OUTPUT), LLM_MAX_CONCURRENCY="1", LLM_TOKENIZER_PATH="",
                      LLM_TOKENIZER_MODEL="", NATIVE_EXTRACTION_MODELS="", OBJECT_EXTRACTION_MODELS="",
                      QUESTION_VERIFICATION_MODELS="")
    from app.config import config
    if not Path(config.DATABASE_PATH).resolve().is_relative_to(root):
        raise RuntimeError("unsafe database")


def digest(path):
    return sha(path.read_text("utf8"))  # LF-normalized, including Git Windows checkouts


def validate(folder):
    docs = []
    inputs = ["literature.json", "technical.json", "qa.json"]
    seals = {name: digest(CORPUS / name) for name in inputs}
    for name in inputs[:2]:
        docs.extend(json.loads((CORPUS / name).read_text("utf8")))
    ids = {f"{letter}{i:02d}" for letter in "ANTL" for i in range(1, 7)}
    if {d["id"] for d in docs} != ids or len(docs) != 24 or len({d["sha256"] for d in docs}) != 24:
        raise ValueError("document identities")
    if sum(d["chars"] > 20000 for d in docs) < 6:
        raise ValueError("missing long cases")
    for d in docs:
        src = (folder / (d["id"] + ".txt")).read_text("utf8")
        if sha(src) != d["sha256"] or len(src) != d["chars"]:
            raise ValueError("document mismatch " + d["id"])
        for row in d["facts"] + d["relations"]:
            a, b = row["start"], row["end"]
            if not 0 <= a < b <= len(src) or not src[a:b].strip():
                raise ValueError("label offsets " + d["id"])
        if (len(d["facts"]) < 4 or len(d["relations"]) < 2 or
                any(e["modality"] not in ("qualified", "asserted") for e in d["relations"])
                or not all(d["questions"][k] for k in ("positive", "negative"))):
            raise ValueError("labels " + d["id"])
    qa = json.loads((CORPUS / "qa.json").read_text("utf8"))
    if len(qa) != 60 or {q["id"] for q in qa} != {f"Q{i:02d}" for i in range(1, 61)}:
        raise ValueError("QA identities")
    for kind in ("synthesis", "extension", "quantity", "conflict", "missing"):
        if sum(q["category"] == kind for q in qa) != 12:
            raise ValueError(kind)
    return seals, docs, qa


def freeze(folder):
    seals, docs, qa = validate(folder)
    with SEAL.open("x", encoding="utf8", newline="\n") as out:
        print(json.dumps(seals, indent=2), file=out)
    print("Frozen", len(docs), len(qa), digest(SEAL))


def frozen(folder):
    seals, docs, qa = validate(folder)
    if seals != json.loads(SEAL.read_text("utf8")):
        raise ValueError("labels or inputs have changed")
    return docs, qa


def cases(folder, task):
    if task == "control":
        dev = json.loads((HERE.parent / "fixtures/knowledge_extraction_gold_v3.json").read_text("utf8"))
        yield "ke-11", dev["samples"][10]["source_text"]
        return
    docs, qa = frozen(folder)
    if task == "qa":
        for q in qa:
            yield q["id"], {key: q[key] for key in ("question", "sources", "answer")}
    else:
        # Round-robin within four genres, independently of answers and annotations.
        for d in sorted(docs, key=lambda d: d["id"][1:] + d["id"][0]):
            yield d["id"], (folder / (d["id"] + ".txt")).read_text("utf8")


def replay(task, client, folder, output):
    if task == "qa":
        from .verify import baseline, candidate
        arms = {"current": lambda item: baseline(**item),
                "v2": lambda item: candidate(**item, client=client)}
    else:
        from .production import production
        from .candidate import candidate
        arms = {"current": lambda text: production(text, client), "v2": lambda text: candidate(text, client)}
    output.mkdir(exist_ok=True, parents=True)
    stamp = {name: digest(HERE / name) for name in (["client.py", "verify.py"] if task == "qa"
                                                   else ["client.py", "production.py", "candidate.py"])}
    stamp["runner"] = digest(HERE / "run.py")
    app = HERE.parents[1] / "app"
    stamp["backend"] = sha("\n".join(f.relative_to(app).as_posix() + " " + digest(f)
                                     for f in sorted(app.rglob("*.py")) if "static" not in f.parts))
    stamp["labels"] = digest(SEAL) if task != "control" else "development"
    for index, (uid, item) in enumerate(cases(folder, task)):
        input_sha = sha(json.dumps(item, ensure_ascii=False))
        for arm in list(arms)[::(-1 if index % 2 else 1)]:
            name = output / f"{uid}-{arm}.json"
            if name.exists():
                old = json.loads(name.read_text("utf8"))
                if (old["stamp"] != stamp or old["model"] != client.model_name
                        or old["id"] != uid or old["arm"] != arm or old["input_sha"] != input_sha):
                    raise ValueError("incompatible previous run")
                continue
            client.calls.clear()
            start = time.perf_counter()
            try:
                result = arms[arm](item)
            except Exception as exc:
                result = {"issues": [["exception", type(exc).__name__]]}
            elapsed = round(time.perf_counter() - start, 3)
            row = dict(id=uid, arm=arm, model=client.model_name, seconds=elapsed, calls=client.calls,
                       stamp=stamp, result=result, input_sha=input_sha)
            tmp = name.with_suffix(".pending")
            tmp.write_text(json.dumps(row, ensure_ascii=False), encoding="utf8")
            tmp.replace(name)
            print(task, uid, arm, len(client.calls), elapsed,
                  sum(c.get("prompt", 0) + c.get("completion", 0) for c in client.calls),
                  len(result.get("issues", [])), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("task", choices=["freeze", "control", "qa", "documents", "all", "judge"])
    parser.add_argument("--sources", type=Path, required=True)
    parser.add_argument("--out", type=Path)
    provider = parser.add_mutually_exclusive_group()
    provider.add_argument("--port", type=int)
    provider.add_argument("--flash", action="store_true")
    args = parser.parse_args()
    if args.task == "freeze":
        return freeze(args.sources)
    if not args.out or not (args.port or args.flash):
        parser.error("provide --out and one explicit model")
    if args.task != "control":
        frozen(args.sources)
    args.out.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(prefix="kn-p0c-", ignore_cleanup_errors=True) as tmp:
        isolate(tmp)
        if args.flash:
            if not sys.stdin.isatty():
                raise RuntimeError("non-echo terminal required")
            client = Client(key=getpass.getpass("Flash API key: ").strip(),
                            ledger=Ledger(args.out / "spend.jsonl", 10))
        else:
            client = Client(port=args.port)
        try:
            if not args.flash and client.model_name not in {"Qwen3-4B-Instruct-2507", "Qwen3-8B"}:
                raise ValueError("unknown local model")
            if args.task == "judge":
                from .judge import judge
                judge(args.sources, args.out, client)
            else:
                for task in (["control", "documents", "qa"] if args.task == "all" else [args.task]):
                    replay(task, client, args.sources, args.out / client.model_name / task)
        except LimitReached as exc:
            sys.exit(str(exc))
        finally:
            client.http.close()


if __name__ == "__main__":
    main()
