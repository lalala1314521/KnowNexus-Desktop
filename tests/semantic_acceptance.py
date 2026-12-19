"""Offline semantic acceptance on pinned public sources. No thresholds learned from the run."""
import argparse
import json
import os
from pathlib import Path
import sys
import tempfile

from benchmark_semantic_generation import documents
from score_semantic_generation import ANCHORS, PAIRS, _sample, compare

# Zero-based indices of three central facts, in narrative or expository order.
CORE = {
    "light": (0, 2, 5),
    "duck": (0, 2, 4),
    "mother": (1, 2, 5),
    "spring": (1, 2, 4),
    "kids": (1, 3, 5),
    "land": (0, 2, 4),
    "lang": (0, 2, 3),
    "grain": (0, 1, 3),
    "river": (1, 2, 4),
    "school": (0, 2, 4),
}

# Each pair uses the same passage, with one answerable and one flawed question.
# Only the quoted evidence and proposed question reach the verifier.
QUESTIONS = {
    "light": ("他忽而舉起一隻手來，屈指計數着想，十一，十三回，連今年是十六回，竟沒有一個攷官懂得文章，有眼無珠，也是可憐的事，便不由嘻嘻的失了笑。",
              "連今年在內，他算出自己考了多少回？", "他第十六回中榜後怎樣謝考官？", "十六回"),
    "duck": ("仲密夫人也出來了，報告了小鴨喫完科斗的故事。",
              "仲密夫人說科斗是被誰喫完的？", "仲密夫人是如何救回所有科斗的？", "小鴨"),
    "mother": ("我母親管束我最嚴。",
              "母親對孩子的管教有多嚴？", "母親為甚麼每次都當眾打罵孩子？", "最嚴"),
    "spring": ("北京正是春末，也許我過於性急之故罷，覺著夏意了，於是突然記起故鄉的細腰蜂。",
              "北京春末的夏意讓作者想起甚麼？", "作者在北京親自飼養了多少隻蜂？", "細腰蜂"),
    "kids": ("我現在已是五個兒女的父親了。",
              "作者當時有幾個兒女？", "作者為甚麼把六個兒女都送走了？", "五個"),
    "land": ("第二十一条　建设项目不得占用黑土地；确需占用的，应当依法严格审批，并补充数量和质量相当的耕地。",
              "确需占用黑土地要履行什么手续？", "建设项目为什么可以免审批占用黑土地？", "审批"),
    "lang": ("第二条　本法所称的国家通用语言文字是普通话和规范汉字，是国家法定全国通用的语言文字。",
              "国家通用语言文字指什么？", "为什么方言已经取代了普通话的法定地位？", "普通话和规范汉字"),
    "grain": ("承储中央政府粮食储备和省级地方政府粮食储备的企业应当剥离商业性经营业务。",
              "这类承储企业应当剥离什么业务？", "为什么所有企业都必须剥离商业性经营业务？", "商业性经营业务"),
    "river": ("禁止在长江干支流岸线一公里范围内新建、扩建化工园区和化工项目。",
              "沿长江干支流岸线多远以内禁止新建化工项目？", "为什么在岸线一公里范围内允许新建化工项目？", "一公里"),
    "school": ("实施义务教育，不收学费、杂费。",
              "实施义务教育免收哪些费用？", "实施义务教育时如何确定必须缴纳的学费？", "学费、杂费"),
}


def challenge(folder, app_root, port):
    """Measure retention independently of extraction. Both questions see identical evidence."""
    sys.path.insert(0, str(app_root.resolve()))
    from benchmark_local_generation import LocalModel
    from app.services import question_grounding

    model = LocalModel(port) if port else None
    output = []
    for sample in documents(folder, "acceptance"):
        name, source = sample["id"], sample["source_text"]
        quote, good, bad, answer = QUESTIONS[name]
        if answer not in quote or source.count(quote) != 1:
            raise ValueError(f"missing answer in {name}")
        start = source.index(quote)
        evidence = [{"start": start, "end": start + len(quote), "quote": quote}]
        for question, expected in ((good, True), (bad, False)):
            audit = {}
            kwargs = {"llm": model, "audit": audit} if model else {}
            final, origin = question_grounding.ground(question, "", source, evidence, **kwargs)
            output.append(dict(id=name, expected=expected, retained=question == final,
                               answer_match=answer in audit.get("answer", ""), origin=origin, final=final))
    return dict(items=output, calls=model.calls if model else [],
                retained=sum(r["expected"] and r["retained"] for r in output),
                confirmed=sum(r["expected"] and r["retained"] and r["answer_match"] for r in output),
                unsafe=sum(not r["expected"] and r["retained"] for r in output))


def detail(sample, row, result):
    """ID references are model decisions, never model-written text or program recall."""
    name = sample["id"]
    reduction = row["report"]["reduction"]
    primary = row["report"]["extraction_recovery"].get("native_windows", [])
    ordered = [row["contract"]["key_points"][int(key[1:])] for key in reduction["ordered_ids"]]
    ranked = [s["quote"] for p in ordered if "补充主线" not in p.get("importance_reason", "")
              for s in p["evidence"]]
    # Ordered coverage requires the labelled facts to appear in source order.
    # A single quote containing two facts contributes only one position.
    ranks = []
    stages = list(result["stage"])
    for i, word in enumerate(ANCHORS[name]):
        if stages[i] == "statement":
            windows = [p["window"] for p in row["proposals"]
                       if word in p["text"] and any(word in s["quote"] for s in p["evidence"])]
            if windows and all(w in primary for w in windows):
                stages[i] = "pointer"
        if i in CORE[name] and stages[i] in {"statement", "pointer", "citation", "selection", "retry"}:
            ranks.extend([j for j, quote in enumerate(ranked) if word in quote][:1])
    # A monotone subsequence measures central coverage without credit for reordering.
    lengths = []
    for i, rank in enumerate(ranks):
        lengths.append(1 + max((lengths[j] for j in range(i) if ranks[j] < rank), default=0))
    direct = stages.count("statement")
    selected = stages.count("pointer")
    return dict(stages=stages, direct=direct, pointer=selected, first=direct + selected,
                central=len(ranks), sequenced=max(lengths, default=0),
                ordered_pair=int(max(lengths, default=0) >= 2))


def evaluate(folder, paths):
    samples = [_sample(s["id"], s["source_text"], ANCHORS[s["id"]])
               for s in documents(folder, "acceptance")]
    score = compare(samples, paths)
    for tag, path in zip(("before", "after"), paths, strict=True):
        phase = score[tag]
        rows = [json.loads(s) for s in path.read_text(encoding="utf8").splitlines()]
        for sample, row in zip(samples, rows, strict=True):
            if len(row["calls"]) != len(row["replies"]):
                raise ValueError("missing inference")
            entry = phase["items"][sample["id"]]
            entry["native"] = detail(sample, row, entry)
        metrics = [s["native"] for s in phase["items"].values()]
        phase["native"] = {key: sum(m[key] for m in metrics) for key in metrics[0] if key != "stages"}
        total = phase["total"]
        total["tokens"] = total["input"] + total["output"]
    old, new = score["before"], score["after"]
    score["checks"] = {
        "first": new["native"]["first"] > old["native"]["first"],
        "ordered_core": new["native"]["sequenced"] > old["native"]["sequenced"],
        "same_evidence": new["total"]["pair_model"] >= old["total"]["pair_model"],
        "final": new["total"]["hits"] >= old["total"]["hits"],
        "complete": not new["total"]["incomplete"] and not new["total"]["truncated"],
        "tokens": new["total"]["tokens"] <= old["total"]["tokens"],
        "seconds": new["total"]["seconds"] <= old["total"]["seconds"],
    }
    return score


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--texts", type=Path, required=True)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--port", type=int, help="loopback port for the question challenge")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("paths", nargs="*", type=Path)
    args = parser.parse_args()
    if len(args.paths) not in (0, 2):
        parser.error("pass a matched pair of traces, or no paths for the question challenge")
    with tempfile.TemporaryDirectory(prefix="kn-acceptance-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
                          LLM_CONTEXT_WINDOW="16384", LLM_OUTPUT_TOKENS="2048")
        result = evaluate(args.texts, args.paths) if args.paths else challenge(args.texts, args.app_root, args.port)
        with args.output.open("x", encoding="utf8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
