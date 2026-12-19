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


def documents(folder: Path, group="initial"):
    for (name, title, start, end), digest in zip(CASES, DIGESTS, strict=True):
        if (name in {"archives", "science"}) != (group == "holdout"):
            continue
        raw = (folder / (title + ".html")).read_text(encoding="utf8")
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
    parser.add_argument("--group", choices=("initial", "holdout"), default="initial")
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
