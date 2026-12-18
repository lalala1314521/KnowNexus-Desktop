"""Pinned real documents. No answers or scoring anchors go to the model."""
import hashlib
from pathlib import Path
import re
import subprocess


_FILES = {
    "guide": ("docs/USER_GUIDE.md", (
        "正文用于全文检索、AI 伴读与划线批注，二者互不覆盖",
        "右侧目录随正文滚动自动高亮当前所在章节",
        "左右栏独立滚动、互不干扰划词",
        "支持会话重命名、置顶、会话内关键词搜索、单轮编辑重发",
        "命中预览自动清洗原始 Markdown 噪音并保留关键词高亮",
        "会暂存至 `inbox/` 自动导入",
    )),
    "features": ("docs/FEATURE_SHOWCASE.md", (
        "本地文件夹扫描（自动去重）",
        "划词工具条与批注浮窗自动贴边防裁切",
        "绑定当前章节或划词片段",
        "最小差异增量编辑与 40 步回退保护",
        "高斯去噪 + Chaikin 细分 + B 样条贝塞尔拟合",
        "Ollama / LM Studio（本机/局域网免密钥）",
    )),
    "showcase_en": ("docs/FEATURE_SHOWCASE.en.md", (
        "Press `Alt+Space` or `Ctrl+Shift+N` globally",
        "Local FTS5 surfaces cross-document overlap automatically",
        "Hover citation chips to inspect surrounding source context",
        "minimal-diff edits preserve native `Ctrl+Z` undo",
        "bridge concepts recurring across multiple documents",
        "any write failure surfaces an explicit retryable notice",
    )),
    "readme": ("README.md", (
        "本地 SQLite（全对象 FTS5 索引）与内容寻址原件库",
        "中文二元分词 + BM25 标题加权",
        "PDF 基于坐标矩阵按视觉顺序重建",
        "四档思考强度动态调节检索预算与推理深度",
        "拖拽 `6px` 智能对齐吸附参考线",
        "本项目基于 [Apache License 2.0](LICENSE) 开源",
    )),
    "report": ("docs/GENERATION_RECOVERY_AND_ABSTENTION.md", (
        "不能把生成成功当作重点全部覆盖",
        "不把调整后的分数作为全新盲测或模型排名",
        "分母是预先写好的事实条数",
        "超限时覆盖开头、中间、结尾",
        "不能视为经独立审核的错误数",
        "多问、计算和解释等交给模型综合",
    )),
}

# Download independently from gutenberg.org/cache/epub/{id}/pg{id}.txt.
_BOOKS = {
    "alice": (11, "Alice was beginning", "e27b42253081f702ef00c70c798cd7e4508590d6ec704aba71ce06468046abeb", (
        "a White Rabbit with pink eyes", "a large rabbit-hole under the hedge",
        "they were all locked", "to her great delight it fitted",
        "a paper label, with the words “DRINK ME", "she was now only ten inches high",
    )),
    "holmes": (1661, "To Sherlock Holmes she", "c45883d8f12da3d5b889dd8b603a86387dc07b1847a62b1869c62dd46656754b", (
        "that woman was the late Irene Adler", "the twentieth of March, 1888",
        "an active member of the medical profession", "a capital mistake to theorise before one has data",
        "the man who wrote the note is a German", "six feet six inches in height",
    )),
}


def _sample(name, source, anchors):
    if any(source.count(quote) != 1 for quote in anchors):
        raise ValueError(f"missing or ambiguous scoring anchor in {name}")
    return {"id": name, "source_text": source, "key_points": [
        {"evidence": [{"quote": quote}]} for quote in anchors
    ]}


def documents(folder: Path):
    samples = []
    for name, (path, anchors) in _FILES.items():
        raw = subprocess.check_output(["git", "show", f"6b539db:{path}"], cwd=Path(__file__).resolve().parents[1])
        samples.append(_sample(name, raw.decode("utf8").replace("\r\n", "\n"), anchors))
    for name, (book, first, digest, anchors) in _BOOKS.items():
        raw = (folder / f"pg{book}.txt").read_text(encoding="utf-8-sig")
        paragraphs = raw[raw.index(first):].split("\n\n")
        source = "\n\n".join(re.sub(r"\s+", " ", p.strip()) for p in paragraphs if p.strip())
        source = source[:11500].rsplit("\n\n", 1)[0]
        if hashlib.sha256(source.encode()).hexdigest() != digest:
            raise ValueError(f"source revision mismatch for {name}")
        samples.append(_sample(name, source, anchors))
    return samples


def cross_source_cases():
    """Conflicts, near matches, qualifiers and unchanged excerpts of the actual guide."""
    docs = {
        "stock_a": "青桥仓库本次盘点库存为45箱。管理员在周三完成登记。",
        "stock_b": "青桥仓库本次盘点库存为54箱。清单已由值班室接收。",
        "stock_c": "青桥仓库本次盘点库存为45箱。纸质清单存于档案室。",
        "old": "青桥仓库去年盘点库存为32箱。",
        "gate_a": "林海展馆周六允许携带相机入场。入口处可领地图。",
        "gate_b": "林海展馆周六禁止携带相机入场。参观者须出示预约码。",
        "gate_c": "林海展馆周日禁止携带相机入场。",
        "price_a": "南坡索道成人票价为90元。儿童票价为40元。",
        "price_b": "南坡索道成人票价为75元。检票口在山下。",
        "limit_a": "河畔书屋每人最多借阅6本图书。",
        "limit_b": "河畔书屋每人最多借阅8本图书。",
        "time_a": "晨光车站周末上午九点开放售票。",
        "time_b": "晨光车站周末上午十点开放售票。",
        "other": "北坡索道成人票价为45元。",
        "copy": "文峰打印站位于二层，咨询电话为021-55667788。周日下午暂停服务。",
        "cafe": "花港咖啡屋仅在工作日上午提供早餐。周日下午可预约包间。",
        "survey": "活动前到馆人数为180人，活动后增加到240人。同时新开通了一条公交线。没有设置对照组。",
        "school": "星溪讲堂不接受现场报名。网上登记成功并不保证录取，仍需参加抽签。",
    }
    guide = subprocess.check_output(["git", "show", "6b539db:docs/USER_GUIDE.md"],
                                    cwd=Path(__file__).resolve().parents[1]).decode("utf8").splitlines()
    for number in (30, 46, 57, 71, 139, 180):
        docs[f"guide{number}"] = guide[number]
    cases = (
        ("stock", "青桥仓库本次盘点库存到底是多少箱？", ["stock_a", "stock_b"], True),
        ("reverse", "青桥仓库本次盘点库存到底是多少箱？", ["stock_b", "stock_a"], False),
        ("gate", "林海展馆周六允许携带相机入场吗？", ["gate_a", "gate_b"], False),
        ("fare", "南坡索道成人票价是多少元？", ["price_a", "price_b"], True),
        ("limit", "河畔书屋每人最多借阅几本图书？", ["limit_a", "limit_b"], False),
        ("opening", "晨光车站周末上午几点开放售票？", ["time_a", "time_b"], True),
        ("agree", "青桥仓库本次盘点库存是多少箱？", ["stock_a", "stock_c"], True),
        ("period", "青桥仓库本次盘点库存是多少箱？", ["stock_a", "old"], False),
        ("days", "林海展馆周六允许携带相机入场吗？", ["gate_a", "gate_c"], True),
        ("routes", "南坡和北坡索道成人票价分别是多少？", ["price_a", "other"], False),
        ("phone", "文峰打印站的咨询电话是多少？请同时说明暂停服务的时间。", ["copy"], False),
        ("breakfast", "花港咖啡屋什么时候提供早餐，周日能吃到吗？", ["cafe"], True),
        ("cause", "活动后到馆人数如何变化，能据此证明活动有效吗？", ["survey"], True),
        ("lottery", "星溪讲堂能现场报名吗？网上登记成功就一定能录取吗？", ["school"], False),
        ("original", "导入时保存哪些内容，原件和提取正文会互相覆盖吗？", ["guide30"], False),
        ("toc", "点击章节目录标题后会发生什么？", ["guide46"], True),
        ("reader", "双文档对照的左右栏能独立滚动吗？如何把片段组合起来？", ["guide57"], True),
        ("history", "历史会话能搜索和单轮重发吗？", ["guide71"], False),
        ("keyboard", "在搜索结果中按 Ctrl+Enter 会发生什么？", ["guide139"], False),
        ("inbox", "双击 PDF 后会暂存到哪个目录？", ["guide180"], True),
    )
    return docs, cases
