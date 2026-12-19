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


def documents(folder: Path, group="initial"):
    groups = {"independent": INDEPENDENT, "confirmation": CONFIRMATION, "unseen": HOLDOUT}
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--texts", type=Path, required=True)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--group", choices=("initial", "holdout", "independent", "confirmation", "unseen"), default="initial")
    args = parser.parse_args()
    sys.path.insert(0, str(args.app_root.resolve()))
    with tempfile.TemporaryDirectory(prefix="kn-semantic-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", LLM_MAX_CONCURRENCY="1",
                          SINGLE_LLM_CHUNK_LIMIT="6000", LLM_CONTEXT_WINDOW="16384", LLM_OUTPUT_TOKENS="2048")
        with args.output.open("x", encoding="utf8") as out:
            for sample in documents(args.texts, args.group):
                row = run_one(sample, args.port)
                print(json.dumps(row, ensure_ascii=False), file=out, flush=True)
                print(row["id"], flush=True)


if __name__ == "__main__":
    main()
