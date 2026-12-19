"""Paired benchmark for model proposals, fallback selection and local additions."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import time
from unittest.mock import patch



# Fix the source and six unique anchors per document before running either version.
_EXCERPTS = (
    ("standards", "PROJECT_STANDARDS", "## 4. 代码与 API 约定", "## 7. 开发命令", (
        "错误只在能恢复或转换语义的边界捕获", "取消/超时必须沿调用链传递",
        "来源引用必须定位到真实材料版本", "重复自评不会重复写历史",
        "数据迁移不得猜补历史证据", "布局计算与渲染分离",
    )),
    ("operations", "MAINTENANCE", "### 生成任务的保存事实与恢复边界", "## 改动时的维护边界", (
        "绑定原件字节", "不足以推断核心保存完成", "队列满不能伪装已排队成功",
        "浏览器包不得包含任何服务端密钥", "一起构成资料备份", "创建和恢复命令都拒绝覆盖已有目标",
    )),
    ("studio", "STUDIO_UI_REFACTOR_PLAN", "## 3. 分模块重构规格", "## 4. 零冲突", (
        "展示最近有阅读进度或最新导入的 2–3 份资料", "进入多选勾选态",
        "优先在 Markdown 排版 DOM", "核心问题做成卷首引语框",
        "不伪造 FSRS 写入", "每个日期方块可点击聚焦",
    )),
)


def manual():
    """Separate stress case. Overlaps the short operations excerpt; never pool totals."""
    from natural_document_cases import _sample

    text = (Path(__file__).resolve().parents[1] / "docs" / "MAINTENANCE.md").read_text(encoding="utf8")
    if hashlib.sha256(text.encode()).hexdigest() != "c9d8a514b685541423db0ebc2850069f80041369ff0783b8384798450f428a98":
        raise ValueError("expected pinned maintenance manual")
    return [_sample("manual", text, (
        "保存原件与固定来源版本", "不是完整分页来源", "准备阶段按稳定", "详情→创建→详情保留新概念ID",
        "不代表UI验收", "概念embedding隔离合同的最新汇总", "必须检查真实total", "不得互相替代",
        "不足以推断核心保存完成", "创建和恢复命令都拒绝覆盖已有目标", "首项只证明保存的receipt",
        "当前模型优先采用仍可用的显式选择",
    ))]


def corpus(folder: Path):
    from chinese_prose_cases import documents
    from natural_document_cases import _sample

    samples = documents(folder)
    text = (folder / "孔乙己.txt").read_text(encoding="utf8")
    text = "\n".join(text.splitlines()[:13]).replace("\u200b", "")
    if hashlib.sha256(text.encode()).hexdigest() != "e90900ae0e9f57c1d547014765d155b1aa39b16d9cdb36e0624de83c77c5e30b":
        raise ValueError("unexpected edition of 孔乙己")
    samples.append(_sample("kong", text, (
        "咸亨酒店裏當夥計", "站着喝酒而穿長衫", "孔乙己原來也讀過書",
        "可是沒有他", "坐着用這手慢慢走去了", "大約孔乙己的確死了",
    )))
    digests = {
        "standards": "a92f0d0a24641065ad0cae16d7d1bb1c75c9c8c641e70dd6807f71718e309a4d",
        "operations": "5e801d8bf1700cc707d73229e9566487cc97d2a7726f285727d6845c1872f430",
        "studio": "cf54610f6313e73a076b599652c96b90474e7c61fff2f81ee80526832169da51",
    }
    for name, file, first, last, anchors in _EXCERPTS:
        raw = (Path(__file__).resolve().parents[1] / "docs" / f"{file}.md").read_text(encoding="utf8")
        excerpt = raw[raw.index(first):raw.index(last, raw.index(first))].strip()
        if hashlib.sha256(excerpt.encode()).hexdigest() != digests[name]:
            raise ValueError(f"expected pinned local excerpt of {file}")
        samples.append(_sample(name, excerpt, anchors))
    return samples


def run_one(sample, port):
    from benchmark_local_generation import LocalModel
    from app.services import evidence_selection, longtext

    llm = LocalModel(port)
    source = sample["source_text"]
    proposals, selections = [], []
    ground = longtext._ground_chunk
    materialize = evidence_selection.materialize

    def observe_ground(items, chunk, path, issues):
        result = ground(items, chunk, path, issues)
        if path.endswith(".key_points"):
            for point in result:
                if point.get("importance_reason") == "按分段原句编号选取的可核验依据":
                    continue
                proposals.append({"text": point["text"], "evidence": list(point["spans"]),
                                  "window": int(path.split("[")[1].split("]")[0])})
        return result

    def observe_selection(rows, base):
        nodes, points = materialize(rows, base)
        selections.extend({"text": p["text"], "evidence": list(p["spans"])} for p in points)
        return nodes, points

    # Observe the same boundaries in both revisions without changing model responses.
    with patch.object(longtext, "_ground_chunk", observe_ground), \
         patch.object(evidence_selection, "materialize", observe_selection):
        start = time.monotonic()
        result = longtext.map_reduce(source, llm=llm)
        seconds = round(time.monotonic() - start, 3)
    retried = result["report"]["extraction_recovery"].get("schema_retries", [])
    retries = [p for p in proposals if p["window"] in retried]
    proposals = [p for p in proposals if p["window"] not in retried]
    return dict(id=sample["id"], sha256=hashlib.sha256(source.encode()).hexdigest(),
                seconds=seconds, calls=llm.calls, proposals=proposals, selections=selections, retries=retries,
                report=result["report"], contract=result["knowledge_contract"], markdown=result["markdown"])


def attribution(sample, row):
    """Score disjoint increments. A sentence ID is not a model-written statement."""
    source = sample["source_text"]
    if hashlib.sha256(source.encode()).hexdigest() != row["sha256"]:
        raise ValueError("different source")
    final = row["contract"]["key_points"]
    original = [p for p in final if "补充主线" not in p.get("importance_reason", "")]
    calls = row["calls"]
    if not calls:
        raise ValueError("no inference record")

    def supports(point, anchor):
        for span in point["evidence"]:
            start, end = span["start"], span["end"]
            if (span.get("valid", True) and 0 <= start < end <= len(source)
                    and source[start:end] == span["quote"] and anchor in span["quote"]):
                return True
        return False

    attribution = []
    for p in sample["key_points"]:
        anchor = p["evidence"][0]["quote"]
        proposals = [p for p in row["proposals"] if supports(p, anchor)]
        if not any(supports(p, anchor) for p in final):
            stage = "miss"
        elif not any(supports(p, anchor) for p in original):
            stage = "supplement"
        elif any(anchor in p["text"] for p in proposals):
            stage = "statement"
        elif proposals:
            stage = "citation"
        elif any(supports(p, anchor) for p in row["selections"]):
            stage = "selection"
        elif any(supports(p, anchor) for p in row.get("retries", [])):
            stage = "retry"
        else:
            stage = "repair"
        attribution.append(stage)
    counts = {k: attribution.count(k) for k in
              ("statement", "citation", "selection", "retry", "repair", "supplement", "miss")}
    counts.update(
        hits=len(attribution) - counts["miss"], anchors=len(attribution),
        points=len(final), supplements=len(final) - len(original),
        proposed=len(row["proposals"]), located=sum(
            any(supports(p, e["quote"]) for e in p["evidence"]) for p in row["proposals"]
        ),
        calls=len(calls), truncated=sum(c["finish"] == "length" for c in calls),
        input=sum(c["usage"]["prompt_tokens"] for c in calls),
        output=sum(c["usage"]["completion_tokens"] for c in calls),
        seconds=row["seconds"], incomplete=int(bool(row["report"]["incomplete_chunks"])),
    )
    return {"stage": attribution, "metrics": counts}


def compare(samples, paths):
    models, comparison = set(), {}
    for phase, path in zip(("before", "after"), paths, strict=True):
        rows = list(map(json.loads, path.read_text(encoding="utf8").splitlines()))
        if [r["id"] for r in rows] != [s["id"] for s in samples]:
            raise ValueError("incomplete, reordered or duplicate samples")
        by_id = {}
        for sample, row in zip(samples, rows, strict=True):
            models.update(c["model"] for c in row["calls"])
            by_id[sample["id"]] = attribution(sample, row)
        total = {k: round(sum(r["metrics"][k] for r in by_id.values()), 3)
                 for k in next(iter(by_id.values()))["metrics"]}
        comparison[phase] = {"samples": by_id, "total": total}
    if len(models) != 1:
        raise ValueError("mixed models")
    print(json.dumps({"model": models.pop(), **comparison}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    dataset = parser.add_mutually_exclusive_group(required=True)
    dataset.add_argument("--texts", type=Path)
    dataset.add_argument("--manual", action="store_true")
    parser.add_argument("--port", type=int, default=18943)
    parser.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--output", type=Path)
    mode.add_argument("--compare", type=Path, nargs=2)
    args = parser.parse_args()
    samples = manual() if args.manual else corpus(args.texts)
    if args.compare:
        return compare(samples, args.compare)
    sys.path.insert(0, str(args.app_root.resolve()))
    with tempfile.TemporaryDirectory(prefix="kn-layers-") as tmp:
        os.environ.update(PYTHON_DOTENV_DISABLED="1", KNOWNEXUS_DATA_DIR=tmp,
                          DATABASE_PATH=str(Path(tmp) / "test.db"), EMBEDDING_PROVIDER="ngram",
                          HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", LLM_MAX_CONCURRENCY="1",
                          SINGLE_LLM_CHUNK_LIMIT="20000" if args.manual else "6000",
                          LLM_CONTEXT_WINDOW="16384", LLM_OUTPUT_TOKENS="2048")
        with args.output.open("x", encoding="utf8") as out:
            for sample in samples:
                row = run_one(sample, args.port)
                print(json.dumps(row, ensure_ascii=False), file=out, flush=True)
                print(row["id"], len(row["calls"]), row["seconds"], row["report"]["incomplete_chunks"], flush=True)


if __name__ == "__main__":
    main()
