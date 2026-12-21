"""Run the frozen Chinese holdout using the same observer on both app revisions."""
import argparse
import hashlib
import html
import json
import os
from pathlib import Path
import re
import sys
import tempfile

from benchmark_layered_generation import run_one
from independent_semantic_cases import EDITIONS

CASES = (
    ("library", "中华人民共和国公共图书馆法", 0, 43),
    ("education", "中华人民共和国教育法", 20, 78),
    ("weather", "中华人民共和国气象法", -35, -2),
    ("travel", "中华人民共和国旅游法", -42, -2),
    ("essay", "背影", 0, 7),
    ("archives", "中华人民共和国档案法", 11, 86),
    ("science", "中华人民共和国科学技术普及法", 0, 75),
)
DIGESTS = (
    "033adf64cdc0d6e6bea600c94d7a9eb6a74c23ccdec61dc487d692b7ce075f1b",
    "b063894e63c1b77a8b96d5ac4aa06a862792f2be94f9d8f5bbda7974d1f6bf4a",
    "4691d11257f6e8e32e9216747d1614fcc160a7b2a28aa8fa9d1eddad7562ed00",
    "f3849fae0c11c900a0308fdaa637aa45c9009d326492747a2d55ca90478c1075",
    "cb38739098bd337f07bb94b27b8c036408c21be8ba002d84f451de27c27c5556",
    "b115f838185544cb0b957fba27ba39d35070fd4266e80c9ec5c4f92f8cbf3e50",
    "a91639e58d5f8ea7799482ee82c4500c73d58c2208c1f91d11b97e6b44168a01",
)


# Locked independently of the initial and phase-nine holdout groups.
INDEPENDENT = (
    ("garden", "從百草園到三味書屋", 0, 24,
     "f9dc361725093fd8191a569288147f98d5f356e9e690730832ed64fb0a2be488"),
    ("kite", "風箏", 0, 12,
     "41771c98b105350a0534a26044d1c3ac59c5a3d5a0208100c06ea2cde930bd36"),
    ("teacher", "藤野先生", 0, 38,
     "625a6b5c7c188956c224ca30c992b3fbb9748caaceb304e0ce6d3c4b8c33034d"),
    ("access", "中华人民共和国无障碍环境建设法", 0, 42,
     "5c4db9bb19ddda7f3cd1f51adf1341d56a0095271ea5d8639d10c007911c7888"),
    ("wetland", "中华人民共和国湿地保护法", 0, 42,
     "52f5dbe236ee30d7a6d03a67627dd3fcb037a9de3746dcac2b6868e8ea26fba9"),
    ("food", "中华人民共和国反食品浪费法", 0, 52,
     "f5d7dbfa4aa36f0d5ba3ddb116b1ae647cea9da432303ec520d929b261119537"),
)


CONFIRMATION = (
    ("pond", "荷塘月色", 0, 11,
     "c476bd6c8c23e0ace27dbb78be840ed90d3bce80c331d794d4a5e63031b2354b"),
    ("books", "阿長與《山海經》", 0, 31,
     "06a9ae6f00116bed8094a3935f62dfcdafcf9d0833c69e5bf1ccd658b13619ef"),
    ("noise", "中华人民共和国噪声污染防治法", 0, 52,
     "66f2720a2afd38f305e756fbabbcfa808665612f5548160f13a702d4645dcb6b"),
    ("heritage", "中华人民共和国非物质文化遗产法", 0, 46,
     "353e7f8c4a0aaa581ceb3304c16f385f702ac8de51aea2ee70594d2f376e7ec2"),
)


HOLDOUT = (
    ("cats", "狗·貓·鼠", 7, 18,
     "01221dcbd53d2a10a4086e72e9445e681831f4367af34c3efcbffb96327abc70"),
    ("story", "藥", 0, 23,
     "06e4a81162869718cd3db83c59373acbad532d880c40058d950ee18c5a1efd04"),
    ("progress", "中華人民共和國科學技術進步法", 0, 34,
     "bb018ec448023366d2be740c644438f01718c11e286fdcba3c9e21d613235dcb"),
)


ACCEPTANCE = (
    ("light", "白光", 0, 38,
     "7d3a54b348c806939cd33a7415a1e9d68d5e580ef546e784b8c155269fe00ffb"),
    ("duck", "鴨的喜劇", 0, 24,
     "a62df2e1e13da48f6693d4afd4da74998bcd650ac791639354d85152d8ae6f6e"),
    ("mother", "我的母親 (胡適)", 0, 13,
     "e4213c1082242e3f4a5d9fed0840af66631fdcd7ec170864229c4c99263ac1c5"),
    ("spring", "春末閒談", 0, 8,
     "c42c032074c98ce6345ae4482fa4d60588c7243da0e7285f2b0d6646aa5ab072"),
    ("kids", "兒女", 0, 7,
     "3306dd02d4e93f05f56a53eb41ef1eddd4c50e77e4377a6293c14fd881633775"),
    ("land", "中华人民共和国黑土地保护法", 20, 56,
     "1150afab5f00f021863029bad1895bcfe493da4d07aebfe9873efc542e9761b9"),
    ("lang", "中华人民共和国国家通用语言文字法", 0, 65,
     "8b78e9b6f03462845dec3155492644bdc17f49a68a694766e1edc9b46eaa7e19"),
    ("grain", "中华人民共和国粮食安全保障法", 38, 84,
     "7eca88a02361e82b026c336b3056a2f876ba66d76d8bdb5d68eadb73b03e23c2"),
    ("river", "中华人民共和国长江保护法", 40, 69,
     "d658c29136f9bb52df3a77d2e30464cbdf86f17611044b326b227e70ac8472b8"),
    ("school", "中华人民共和国义务教育法", 0, 117,
     "73264f0e7deb03c710780be72d9baaab9972909aaecf0a0e61e6035e2d3f6278"),
)


def documents(folder: Path, group="initial"):
    groups = {"independent": INDEPENDENT, "confirmation": CONFIRMATION, "unseen": HOLDOUT,
              "acceptance": ACCEPTANCE, "diagnostic": EDITIONS}
    cases = groups.get(group, [
        (*case, digest) for case, digest in zip(CASES, DIGESTS, strict=True)
        if (case[0] in {"archives", "science"}) == (group == "holdout")
    ])
    for name, title, start, end, digest in cases:
        raw = (folder / (title + ".html")).read_text(encoding="utf8")
        if group in groups:
            raw = re.sub(r"<style\b[^>]*>.*?</style>", "", raw, flags=re.S)
        rows = [html.unescape(re.sub("<[^>]*>", "", p)).strip().replace("\u200b", "")
                for p in re.findall("<p[^>]*>(.*?)</p>", raw, re.S)]
        text = "\n".join([s for s in rows if s][start:end])
        if hashlib.sha256(text.encode()).hexdigest() != digest:
            raise ValueError("Edition changed: " + title)
        yield {"id": name, "source_text": text}


def trace_one(sample, port, prior=None):
    """Offline public fixtures only. Preserve raw proposals for stage attribution."""
    from threading import Lock
    from unittest.mock import patch
    from benchmark_local_generation import LocalModel
    from langchain_core.messages import AIMessage

    original = LocalModel.invoke
    replies = []
    prefix = []
    if prior is not None:
        if prior["id"] != sample["id"] or prior["sha256"] != hashlib.sha256(
            sample["source_text"].encode()
        ).hexdigest():
            raise ValueError("different document")
        prefix = list(zip(prior["calls"], prior["replies"], strict=True))
        if not prefix or {c["model"] for c, _ in prefix} != {LocalModel(port).model_name}:
            raise ValueError("different replay model")
    matched = 0

    # Serialize prefix checks and reply capture together with the corresponding
    # call. LocalModel.invoke already serializes inference under its own lock.
    trace_lock = Lock()

    def observe(model, messages):
        with trace_lock:
            return capture(model, messages)

    def capture(model, messages):
        nonlocal matched
        # Reuse only the unbroken prefix from this document and model. In
        # particular never substitute a baseline reduction after a changed map.
        if matched == len(replies) and matched < len(prefix):
            call, raw = prefix[matched]
            if (model.model_name == call["model"]
                    and call["prompt_sha256"] == hashlib.sha256(messages[0].content.encode()).hexdigest()):
                model.calls.append(call)
                replies.append(raw)
                matched += 1
                return AIMessage(content=raw, response_metadata={"finish_reason": call["finish"]})
        response = original(model, messages)
        replies.append(response.content)
        return response

    with patch.object(LocalModel, "invoke", observe):
        result = run_one(sample, port)
    if len(replies) != len(result["calls"]):
        raise ValueError("missing raw inference")
    if prior is not None:
        result["replayed"] = matched
        result["seconds"] = round(sum(c["seconds"] for c in result["calls"]), 3)
    return {**result, "replies": replies}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--texts", type=Path, required=True)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--group", choices=("initial", "holdout", "independent", "confirmation",
                                            "unseen", "acceptance", "diagnostic"), default="initial")
    parser.add_argument("--reuse-prefix", type=Path, help="only for paired runs with identical inference settings")
    args = parser.parse_args()
    sys.path.insert(0, str(args.app_root.resolve()))
    with tempfile.TemporaryDirectory(prefix="kn-semantic-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", LLM_MAX_CONCURRENCY="1",
                          SINGLE_LLM_CHUNK_LIMIT="6000", LLM_CONTEXT_WINDOW="16384", LLM_OUTPUT_TOKENS="2048")
        traced = args.group in ("acceptance", "diagnostic")
        samples = list(documents(args.texts, args.group))
        previous = [None] * len(samples)
        if args.reuse_prefix:
            if not traced:
                parser.error("reuse requires acceptance or diagnostic traces")
            previous = [json.loads(line) for line in args.reuse_prefix.read_text(encoding="utf8").splitlines()]
        with args.output.open("x", encoding="utf8") as out:
            for sample, prior in zip(samples, previous, strict=True):
                row = trace_one(sample, args.port, prior) if traced else run_one(sample, args.port)
                print(json.dumps(row, ensure_ascii=False), file=out, flush=True)
                print(row["id"], flush=True)


if __name__ == "__main__":
    main()
