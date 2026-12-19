"""Public Chinese prose fixtures, downloaded explicitly outside the project."""
import hashlib
import html
from pathlib import Path
import re

from natural_document_cases import _sample


# Score short, unique event anchors. Paragraph indices refer to the pinned
# Wikisource rendering after stripping markup, before removing page markers.
_CASES = (
    ("home", "故鄉", 1, 89, "d0951b6a857a596857cdb9143d82262b8e997a03195e60dde1e050675216d038",
     ("別了二十餘年", "搬家到我在謀食的異地去", "猹卻將身一扭", "閏土須回家裏去",
      "隔了一層可悲的厚障壁", "走的人多了")),
    ("opera", "社戲", 11, 51, "c721286c22e5a18ca7ec709a703e84289312dc6fc411b05387db4ecea31a5139",
     ("到趙莊去看戲", "我們又都是識水性的", "徑向趙莊前進", "近不得臺旁",
      "六一公公的田裏又各偷", "不再看到那夜似的好戲")),
)


def documents(folder: Path):
    samples = []
    for name, title, first, stop, sha, anchors in _CASES:
        paragraphs = (folder / (title + ".txt")).read_text(encoding="utf8").splitlines()
        source = "\n".join(paragraphs[first:stop]).replace("\u200b", "")
        if hashlib.sha256(source.encode()).hexdigest() != sha:
            raise ValueError(f"{name}: source changed, check edition and paragraph boundaries")
        samples.append(_sample(name, source, anchors))
    return samples


if __name__ == "__main__":
    import sys

    import httpx

    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    titles = [entry[1] for entry in _CASES]
    if "--with-kong" in sys.argv[2:]:
        titles.append("孔乙己")
    for title in titles:
        page = httpx.get("https://zh.wikisource.org/wiki/" + title, follow_redirects=True, timeout=30,
                         headers={"User-Agent": "KnowNexus-Desktop/0.4.2 (local offline reading evaluation; "
                                                "https://github.com/lalala1314521/KnowNexus-Desktop) httpx"})
        page.raise_for_status()
        rows = [html.unescape(re.sub("<[^>]*>", "", x)).strip()
                for x in re.findall("<p[^>]*>(.*?)</p>", page.content.decode("utf8"), re.S)]
        with (folder / (title + ".txt")).open("x", encoding="utf8") as out:
            out.write("\n".join(x for x in rows if x))
    print([sample["id"] for sample in documents(folder)])
