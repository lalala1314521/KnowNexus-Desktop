"""Fetch and verify the pinned P0-C classical and non-fiction chapters.

The pinned sources in corpus/literature.json come from hanzhaodeng/chinese-ancient-text
and the Standard Ebooks repositories for The Wealth of Nations, Narrative of the
Life of Frederick Douglass, and My First Summer in the Sierra. Before redistributing
an upstream file or a prepared copy, verify the licensing and attribution terms
for the exact source edition and repository commit.
"""

import argparse
import hashlib
import json
import os
import re
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import urlopen
import xml.etree.ElementTree as ET


MANIFEST = Path(__file__).with_name("corpus") / "literature.json"
USER_DATA = Path(__file__).resolve().parents[2] / "data"
PINNED_SOURCE = re.compile(
    r"https://raw\.githubusercontent\.com/[\w.-]+/[\w.-]+/[a-f0-9]{40}"
    r"(?:/[\w%-][\w.%-]*)+\.(?:json|xhtml)"
)
CHAPTERS = {
    "A01": "天论",
    "A02": "音辞篇",
    "A03": "书记",
    "A04": "学记",
    "A05": "八说",
    "N01": "八书·河渠书",
    "N02": "僖公·僖公三十三年",
    "N03": "蜀书·庞统法正传",
    "N04": "列传·郭符许列传",
}
EPUB_TYPE = "{http://www.idpf.org/2007/ops}type"


def chinese_chapter(source: bytes, title: str) -> str:
    """Use only this article's paragraphs, dropping stray DEL control bytes."""
    articles = json.loads(source)["articles"]
    (article,) = [item for item in articles if item["title"] == title]
    return "\n".join(article["content"]).replace("\x7f", "")


def english_chapter(source: bytes) -> str:
    """Keep chapter text in reading order, omitting illustrations and note markers."""
    root = ET.fromstring(source)
    (body,) = root.findall("{*}body")
    for anchor in body.iterfind(".//{*}a"):
        if anchor.get(EPUB_TYPE) == "noteref":
            # Keep the tail, which contains the text following the footnote.
            anchor.text = ""
    paragraphs = []
    for paragraph in body.iterfind(".//{*}p"):
        text = "".join(paragraph.itertext()).replace("\u2060", "")
        paragraphs.append(" ".join(text.split()))
    return "\n".join(paragraphs)


def download(doc_id: str, url: str) -> bytes:
    """Return the entire selected chapter as UTF-8 with LF paragraph breaks."""
    with urlopen(url, timeout=60) as response:
        source = response.read()
    if doc_id in CHAPTERS:
        text = chinese_chapter(source, CHAPTERS[doc_id])
    else:
        text = english_chapter(source)
    return text.replace("\r\n", "\n").replace("\r", "\n").strip().encode("utf-8")


def write_exclusive(target: Path, data: bytes) -> None:
    """Publish a complete file in one step, failing if the destination exists."""
    staged = NamedTemporaryFile(dir=target.parent, delete=False)
    staged_path = Path(staged.name)
    try:
        with staged:
            staged.write(data)
        os.link(staged_path, target)
    finally:
        staged_path.unlink()


def prepare(out: Path) -> None:
    """Check existing chapters or fetch missing ones without overwriting files."""
    out = out.resolve()
    if out.is_relative_to(USER_DATA):
        raise ValueError("Use an isolated directory outside the user data tree")
    rows = json.loads(MANIFEST.read_text(encoding="utf-8"))
    expected = CHAPTERS.keys() | {"A06", "N05", "N06"}
    if len(rows) != len(expected) or {row["id"] for row in rows} != expected:
        raise ValueError("Expected one entry each for A01–A06 and N01–N06")
    for row in rows:
        if not PINNED_SOURCE.fullmatch(row["url"]):
            raise ValueError(f"{row['id']}: expected a pinned JSON or XHTML source")

    out.mkdir(parents=True, exist_ok=True)
    for item in rows:
        doc_id = item["id"]
        target = out / f"{doc_id}.txt"
        if target.is_symlink():
            raise FileExistsError(f"Refusing to read a linked chapter at {target}")
        existing = target.exists()
        data = target.read_bytes() if existing else download(doc_id, item["url"])
        digest = hashlib.sha256(data).hexdigest()
        if len(data.decode("utf-8")) != item["chars"] or digest != item["sha256"]:
            raise ValueError(f"{doc_id} differs from the frozen chapter")
        if not existing:
            write_exclusive(target, data)
        print(f"{doc_id} {item['chars']} {item['sha256']}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", required=True, type=Path, help="Isolated text directory")
    prepare(parser.parse_args().out)


if __name__ == "__main__":
    main()
