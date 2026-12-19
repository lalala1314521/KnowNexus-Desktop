"""Offline evidence retrieval, entailment and matched-budget outline experiments.

The ONNX runtime and tokenizers are optional test tools. No network, application
settings, persisted documents or generation API are needed to score a run.
"""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import time

from benchmark_semantic_generation import documents
from independent_semantic_cases import EDITIONS, LABELS
from score_semantic_generation import _sample, score


DIGESTS = {
    "rank-config.json": "git-ef36f7221740ddc57b6cfae14977840d1fc0fc95",
    "rank-tokenizer.json": "48564c5c7d3fa64d85d95e65414a542385f88b0f128fd8d4163fd7a57f2be05c",
    "rank-model_quantized.onnx": "dd98f3e67837d23210a6b7550c08cced4f61845b940ac45be3565840a10f3244",
    "nli-config.json": "git-25b875998a15441ca06ee6d96b4cae362514549d",
    "nli-tokenizer.json": "3aca3ce69a0a35aeb144a52c4f1d41c4246b8785f8f398315cc8fb6b24057810",
    "nli-model_quantized.onnx": "27c39e884c14b03cf46cfc5485971b6db70ff330220d93dfe729c63fde43af0e",
}
CLASSES = ("entailment", "neutral", "contradiction")


def check_file(path):
    expected = DIGESTS[path.name]
    if expected.startswith("git-"):
        data = path.read_bytes()
        actual = "git-" + hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
    else:
        with path.open("rb") as stream:
            actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != expected:
        raise ValueError(f"unexpected model file: {path.name}")
    return path


class Encoder:
    def __init__(self, folder, task):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        def asset(filename):
            return check_file(folder / f"{task}-{filename}")

        cfg = json.loads(asset("config.json").read_text(encoding="utf8"))
        if task == "nli" and cfg["id2label"] != {str(i): v for i, v in enumerate(CLASSES)}:
            raise ValueError("incorrect entailment label order")
        self.width = 3 if task == "nli" else 1
        self.tokenizer = Tokenizer.from_file(str(asset("tokenizer.json")))
        self.tokenizer.no_truncation()
        self.tokenizer.enable_padding(pad_id=cfg["pad_token_id"])
        options = ort.SessionOptions()
        options.intra_op_num_threads = 4
        self.session = ort.InferenceSession(str(asset("model_quantized.onnx")),
                                           sess_options=options, providers=["CPUExecutionProvider"])
        self.stats = dict(pairs=0, tokens=0, seconds=0)

    def __call__(self, pairs):
        import numpy as np

        start = time.perf_counter()
        rows = []
        for i in range(0, len(pairs), 8):
            batch = self.tokenizer.encode_batch(pairs[i:i + 8])
            if any(len(row.ids) > 512 for row in batch):
                raise ValueError("pair exceeds encoder context")
            mask = np.asarray([r.attention_mask for r in batch], dtype=np.int64)
            logits = self.session.run(None, {
                "input_ids": np.asarray([r.ids for r in batch], dtype=np.int64),
                "attention_mask": mask,
            })[0]
            if logits.shape != (len(batch), self.width) or not np.isfinite(logits).all():
                raise ValueError("invalid cross-encoder output")
            rows.extend(logits.tolist())
            self.stats["tokens"] += int(mask.sum())
        self.stats["pairs"] += len(pairs)
        self.stats["seconds"] += time.perf_counter() - start
        return rows


def rank_indices(rank, query, texts):
    logits = rank([(query, text) for text in texts])
    return sorted(range(len(texts)), key=lambda i: -logits[i][0])


def probe(sample):
    from app.services.evidence_context import Sentences

    name, text = sample["id"], sample["source_text"]
    _, _, locator, good, bad, unknown = LABELS[name]
    parts = Sentences.split(text)
    sentences = [text[a:b] for a, b in zip(parts.starts, parts.ends, strict=True)]
    gold, = (i for i, s in enumerate(sentences) if locator in s)
    return sentences, gold, dict(zip(CLASSES, (good, unknown, bad), strict=True))


def verify_local(samples, port):
    """Independent forced choice with identical oracle evidence and no history."""
    from benchmark_local_generation import LocalModel
    from langchain_core.messages import HumanMessage

    llm = LocalModel(port)
    llm.max_tokens = 8
    rows = []
    for sample in samples:
        sentences, gold, claims = probe(sample)
        for expected, claim in claims.items():
            prompt = ("只依据证据判断陈述。A 表示证据支持，B 表示证据不足，C 表示证据与陈述矛盾。"
                      "不要用外部知识。只输出一个英文字母。\n"
                      f"证据：{sentences[gold]}\n陈述：{claim}\n判断：")
            raw = llm.invoke([HumanMessage(content=prompt)]).content.strip()
            decision = dict(zip("ABC", CLASSES, strict=True)).get(raw)
            if llm.calls[-1]["finish"] != "stop":
                decision = None
            rows.append(dict(id=sample["id"], expected=expected, claim=claim,
                             raw=raw, predicted=decision, reference=sentences[gold]))
    return dict(items=rows, calls=llm.calls,
                correct=sum(r["predicted"] == r["expected"] for r in rows),
                retained=sum(r["expected"] == r["predicted"] == "entailment" for r in rows),
                unsafe=sum(r["predicted"] == "entailment" and r["expected"] != "entailment" for r in rows),
                invalid=sum(r["predicted"] is None for r in rows))


def challenge(sample, rank, nli):
    from app.services.evidence_context import claim_risk

    sentences, gold, claims = probe(sample)
    records = []
    for label, claim in claims.items():
        order = rank_indices(rank, claim, sentences)
        best = order[0]
        # Score separately so retrieval cannot change the oracle batch's quantization.
        def predict(index):
            scores, = nli([(sentences[index], claim)])
            return CLASSES[max(range(3), key=scores.__getitem__)]

        oracle = predict(gold)
        records.append(dict(id=sample["id"], claim=claim, expected=label, rank=order.index(gold) + 1,
                            reference=sentences[gold], retrieved=sentences[best],
                            risk=claim_risk(claim, sentences[gold]), oracle=oracle,
                            predicted=oracle if best == gold else predict(best)))
    return records


def factual_summary(rows):
    counts = {"retrieved_1": sum(r["rank"] == 1 for r in rows),
              "retrieved_3": sum(r["rank"] <= 3 for r in rows)}
    for field in ("oracle", "predicted"):
        counts[field] = {
            "correct": sum(r[field] == r["expected"] for r in rows),
            **{label: [sum(r["expected"] == label and r[field] == y for r in rows)
                       for y in CLASSES] for label in CLASSES},
        }
    targeted = [r for r in rows if r["expected"] != "neutral"]
    counts["targeted"] = {"total": len(targeted), "retrieved_1": sum(r["rank"] == 1 for r in targeted),
                          "retrieved_3": sum(r["rank"] <= 3 for r in targeted)}
    counts["unflagged_by_risk_check"] = {
        label: sum(r["expected"] == label and not r["risk"] for r in rows) for label in CLASSES
    }
    return counts


def agreement(rows, judge):
    """Both scorers must see the same evidence and claim. Missing decisions abstain."""
    model, = {c["model"] for c in judge["calls"]}
    if len(judge["calls"]) != len(rows):
        raise ValueError("missing judge call")
    supported = []
    for item, decision, call in zip(rows, judge["items"], judge["calls"], strict=True):
        if any(item[k] != decision[k] for k in ("id", "reference", "claim", "expected")):
            raise ValueError("judge saw different evidence or claim")
        if call["finish"] != "stop" or decision["predicted"] != "entailment":
            continue
        if item["oracle"] == "entailment":
            supported.append(item)
    return dict(model=model, retained=sum(x["expected"] == "entailment" for x in supported),
                unsafe=sum(x["expected"] != "entailment" for x in supported),
                accepted=[(x["id"], x["expected"]) for x in supported])


def ordered_hits(words, quotes):
    """LCS of labelled facts and selected positions. Each position counts at most once."""
    lengths = [0] * (len(words) + 1)
    for text in quotes:
        old = lengths.copy()
        for i, word in enumerate(words, 1):
            lengths[i] = max(lengths[i - 1], old[i], old[i - 1] + int(word in text))
    return lengths[-1]


def outline(points, order, anchors, core, stages, query, rank):
    # Only credit model-supported labels. No supplement or restored line break
    # competes in the pool. Evaluate order independently from set selection.
    words = [w if stage in ("statement", "citation", "selection", "retry") else None
             for w, stage in zip(anchors, stages, strict=True)]
    eligible = [w for w in words if w is not None]
    central = [words[i] for i in core if words[i] is not None]
    quotes = {f"P{i}": "\n".join(s["quote"] for s in p["evidence"])
              for i, p in enumerate(points) if p["evidence"]
              and "补充主线" not in p.get("importance_reason", "")
              and "还原模型摘录的换行" not in p.get("importance_reason", "")}
    chosen = [i for i in order if i in quotes]

    def offset(key):
        return min(s["start"] for s in points[int(key[1:])]["evidence"])

    ids = list(quotes)
    ranks = rank_indices(rank, query, list(quotes.values()))
    selected = [ids[i] for i in ranks[:len(chosen)]]

    def counts(keys):
        lines = [quotes[k] for k in keys]
        return [sum(any(word in line for line in lines) for word in eligible),
                ordered_hits(central, lines)]

    return dict(size=len(chosen), chosen=chosen, selected=selected,
                model=counts(chosen), chronological=counts(sorted(chosen, key=offset)),
                reranked=counts(sorted(selected, key=offset)), pool=counts(sorted(ids, key=offset)))


def cost(row):
    """Sum recorded request times even when a matched prefix was replayed."""
    calls = row["calls"]
    chunks = row["report"]["chunks"]
    if not 0 < chunks <= len(calls) or len(calls) != len(row["replies"]):
        raise ValueError("incomplete trace")
    if any(not c.get("prompt_sha256") or not c.get("model") for c in calls):
        raise ValueError("missing provenance")
    # Valid for this benchmark's default mode, which makes one map request
    # per window before recovery. A grouped schema retry would invalidate it.
    if row["report"]["extraction_recovery"].get("verbatim_retries"):
        raise ValueError("unexpected extra map request")
    return dict(map_input=sum(c["usage"]["prompt_tokens"] for c in calls[:chunks]),
                map_output=sum(c["usage"]["completion_tokens"] for c in calls[:chunks]),
                request_seconds=round(sum(c["seconds"] for c in calls), 3),
                replayed=row.get("replayed", 0))


def diagnose(samples, path, rank):
    rows = [json.loads(line) for line in path.read_text(encoding="utf8").splitlines()]
    model, = {c["model"] for row in rows for c in row["calls"]}
    items = {}
    for sample, row, edition in zip(samples, rows, EDITIONS, strict=True):
        name, title = edition[:2]
        if sample["id"] != name or row["id"] != name:
            raise ValueError("unexpected document")
        anchors, core = LABELS[name][:2]
        text = sample["source_text"]
        if any(text.count(w) != 1 for w in anchors) or sorted(anchors, key=text.index) != list(anchors):
            raise ValueError(f"ambiguous, missing or unordered probes in {name}")
        measured = score(_sample(name, text, anchors), row, ())
        stages, metrics = measured["stage"], measured["metrics"]
        metrics.update(cost(row))
        view = outline(row["contract"]["key_points"], row["report"]["reduction"]["ordered_ids"],
                       anchors, core, stages, f"《{title}》的核心内容、主要变化和结论是什么？", rank)
        for key in ("model", "chronological", "reranked", "pool"):
            metrics[key + "_hits"], metrics[key + "_ordered"] = view[key]
        # Before deduplication, context expansion and fallback. No raw string
        # matching outside a verifiable proposal counts as a first-pass hit.
        metrics["proposed_hits"] = sum(any(
            word in p["text"] and any(
                0 <= e["start"] < e["end"] <= len(text)
                and text[e["start"]:e["end"]] == e["quote"] and word in e["quote"]
                for e in p["evidence"]
            ) for p in row["proposals"]
        ) for word in anchors)
        items[name] = dict(metrics=metrics, stages=stages, outline=view)
    total = {k: round(sum(item["metrics"][k] for item in items.values()), 3)
             for k in next(iter(items.values()))["metrics"]}
    return dict(model=model, items=items, total=total)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--texts", type=Path, required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--models", type=Path)
    mode.add_argument("--port", type=int)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--judge", type=Path, action="append", default=[],
                        help="pair --port results with the same reference evidence")
    parser.add_argument("runs", nargs="*", type=Path)
    args = parser.parse_args()
    if args.judge and (args.runs or args.port is not None):
        parser.error("--judge requires the --models fact challenge")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    samples = list(documents(args.texts, "diagnostic"))
    if args.port is not None:
        if args.runs:
            parser.error("runs require --models")
        result = verify_local(samples, args.port)
        with args.output.open("x", encoding="utf8") as out:
            json.dump(result, out, ensure_ascii=False, indent=2)
        return
    rank = Encoder(args.models, "rank")
    if args.runs:
        if len({p.name for p in args.runs}) != len(args.runs):
            raise ValueError("duplicate run name")
        result = {"runs": {p.name: diagnose(samples, p, rank) for p in args.runs}}
    else:
        nli = Encoder(args.models, "nli")
        rows = [item for d in samples for item in challenge(d, rank, nli)]
        result = dict(items=rows, total=factual_summary(rows), nli=nli.stats,
                      agreement=[agreement(rows, json.loads(p.read_text(encoding="utf8"))) for p in args.judge])
    with args.output.open("x", encoding="utf8") as out:
        json.dump(dict(result, rank=rank.stats), out, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
