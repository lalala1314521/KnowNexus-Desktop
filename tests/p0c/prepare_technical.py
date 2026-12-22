"""Fetch the 12 P0-C engineering and legislation texts into an isolated directory.

Only the annotations live in the repository. Each URL in corpus/technical.json
pins an upstream Git commit. SHA-256 covers the exact normalized UTF-8 file.
Offsets are Python str indices, half-open [start, end), in that same text.

Upstream attribution for the locally prepared copies (changes in normalize):
T01 Kubernetes Authors, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
T02 © 2019-present Yuxi (Evan) You and Vue documentation contributors,
    CC BY 4.0, no images fetched.
T03 © 2017 Rust 中文翻译项目组, 2017–2018 Rust 中文社区, 2010 The Rust Project
    Developers. MIT or Apache-2.0, see LICENSE-MIT and LICENSE-APACHE at source.
T04 MDN contributors, CC BY-SA 2.5 for prose, examples per LICENSE.md.
    https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Headers/Content-Type
    https://creativecommons.org/licenses/by-sa/2.5/
T05 Tom Preston-Werner, translation by Wayou Liu, CC BY 3.0.
    https://semver.org/lang/zh-CN/ and https://creativecommons.org/licenses/by/3.0/
T06 Apache Software Foundation, Apache-2.0 (https://www.apache.org/licenses/LICENSE-2.0).
L01–L06 Statutory texts via https://github.com/YuleBest/chinese-laws,
    from 国家法律法规数据库. See 中华人民共和国著作权法 Article 5(1)
    https://www.ncac.gov.cn/xxfb/flfg/flfg_532/202103/t20210309_50530.html
    The samples refer to specific dated editions of the laws.
"""

import argparse
import hashlib
import json
import re
from pathlib import Path
from urllib.request import urlopen


MANIFEST = Path(__file__).with_name("corpus") / "technical.json"


def normalize(doc_id: str, raw: bytes) -> str:
    """Use UTF-8 and LF. Preserve code, tables, lists, headings and paragraph order."""
    text = raw.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    if doc_id in {"T01", "T04", "T06"}:
        text = re.sub(r"\A---\n.*?\n---\n", "", text, count=1, flags=re.DOTALL)
    if doc_id in {"T01", "T06"}:
        # Translator comments in Kubernetes and license header in Doris.
        text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
        text = re.sub(r"\n{3,}", "\n\n", text)
    if doc_id == "T05":
        # The complete normative chapter, ending immediately before the grammar.
        start = text.index("语义化版本控制规范（SemVer）\n---")
        end = text.index("\n合法语义化版本的巴科斯范式语法\n", start)
        text = text[start:end]
    if doc_id.startswith("L"):
        # Exclude the mirror's status label. Keep the adopted/revised dates.
        text = text.replace("\n> 时效性：有效\n", "\n", 1)
        text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip("\n") + "\n"


def prepare(out: Path) -> None:
    """Check existing texts or download missing ones. Never overwrite a file."""
    if out.resolve().is_relative_to(Path(__file__).resolve().parents[2] / "data"):
        raise ValueError("Use an isolated directory outside the user data tree")
    out.mkdir(parents=True, exist_ok=True)
    rows = json.loads(MANIFEST.read_text(encoding="utf-8"))
    expected = {f"{prefix}{i:02d}" for prefix in "TL" for i in range(1, 7)}
    if len(rows) != len(expected) or {row["id"] for row in rows} != expected:
        raise ValueError("Expected one entry each for T01–T06 and L01–L06")

    for row in rows:
        doc_id, url = row["id"], row["url"]
        if not re.fullmatch(
            r"https://raw\.githubusercontent\.com/[\w.-]+/[\w.-]+/[a-f0-9]{40}/[\w.%/-]+\.md",
            url,
        ):
            raise ValueError(f"{doc_id}: expected a pinned Markdown source")
        path = out / f"{doc_id}.txt"
        existing = path.exists()
        if existing:
            data = path.read_bytes()
        else:
            with urlopen(url, timeout=45) as response:
                text = normalize(doc_id, response.read())
            data = text.encode("utf-8")
        size = len(data.decode("utf-8"))
        digest = hashlib.sha256(data).hexdigest()
        if digest != row["sha256"] or size != row["chars"]:
            raise ValueError(f"{doc_id}: unexpected text ({size} characters, {digest})")
        if not existing:
            with path.open("xb") as target:
                target.write(data)
        print(doc_id, size, digest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True, help="Isolated directory for the 12 UTF-8 texts")
    prepare(parser.parse_args().out)
