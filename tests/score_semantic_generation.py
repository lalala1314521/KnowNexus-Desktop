"""Paired source checks independent of generation. No prompts receive these labels."""
import argparse
import json
from pathlib import Path

from benchmark_layered_generation import attribution, manual
from benchmark_semantic_generation import documents
from natural_document_cases import _sample


# Six literal anchors and two same-proposition checks per unseen text.
ANCHORS = {
    "archives": ("具有保存价值的各种文字", "主管全国的档案工作", "接受捐献、购买、代存",
                 "严禁出卖、赠送给外国人", "尚未移交进馆档案的开放审核", "有条件的档案馆应当建设数字档案馆"),
    "science": ("科普是公益事业", "不得以科普为名", "把科普纳入社会服务职能",
                "向公众开放实验室、生产线", "及时予以澄清和纠正", "尚无条件建立科普场馆的地方"),
    "library": ("向社会公众免费开放", "图书报刊、音像制品", "应当遵守有关知识产权保护",
                "县级以上人民政府应当设立公共图书馆", "必要的办馆资金", "接受交存或者捐赠"),
    "education": ("国家通用语言文字为学校", "由地方人民政府管理", "九年制义务教育制度",
                  "不得设立为营利性组织", "有合格的教师", "公开收费项目"),
    "weather": ("实施人工影响天气作业的组织必须具备", "安装的雷电灾害防护装置应当符合",
                "侵占、损毁或者未经批准", "非法向社会发布公众气象预报", "气象信息专用传输设施", "声明保留的条款除外"),
    "travel": ("在双方自愿的基础上", "未向临时聘用的导游支付", "未征得旅游者书面同意",
               "向旅游者索取小费", "旅游者数量可能达到最大承载量", "在目的地接待旅游者的旅行社"),
    "essay": ("最不能忘記的是他的背影", "又借錢辦了喪事", "他忙着照看行李", "我買幾個橘子去",
              "我的淚很快地流下來了", "大約大去之期不遠矣"),
}
PAIRS = {
    "archives": (("档案馆", "接受捐献", "代存"), ("有条件的档案馆", "建设数字档案馆")),
    "science": (("高等学校", "社会服务职能"), ("虚假错误信息", "澄清和纠正")),
    "library": (("公共图书馆", "免费开放"), ("公共图书馆", "可以通过采购", "捐赠")),
    "education": (("中等及中等以下教育", "地方人民政府管理"), ("捐赠资产", "不得设立为营利性组织")),
    "weather": (("人工影响天气作业", "必须具备", "条件"), ("国际条约", "保留的条款除外")),
    "travel": (("双方自愿", "调解"), ("地接社", "接受组团社委托", "目的地")),
    "essay": (("看見他的背影", "我的淚"), ("舉箸提筆", "大約大去之期不遠矣")),
}


def score(sample, row, pairs):
    result = attribution(sample, row)
    source = sample["source_text"]
    points = row["contract"]["key_points"]
    spans = [s for p in points for s in p["evidence"]]
    if any(not s["valid"] or not 0 <= s["start"] < s["end"] <= len(source)
           or source[s["start"]:s["end"]] != s["quote"] for s in spans):
        raise ValueError("invalid evidence")
    overlap = 0
    end = 0
    for span in sorted(spans, key=lambda s: s["start"]):
        overlap += max(0, min(end, span["end"]) - span["start"])
        end = max(end, span["end"])
    primary = [p for p in row["proposals"] if p["evidence"]]
    model = [any(all(word in p["text"] and word in s["quote"] for word in parts)
                 for p in primary for s in p["evidence"]) for parts in pairs]
    final = [any(all(word in s["quote"] for word in parts) for s in spans) for parts in pairs]
    reduction = row["report"]["reduction"]
    order = reduction["ordered_points"]
    extra = len(reduction.get("local_order_ids", []))
    if order + extra > len(points):
        raise ValueError("impossible outline size")
    outline = row["markdown"].split("## 分段重点")[0].split("## 补充原文")[0]
    terms = [p["evidence"][0]["quote"] for p in sample["key_points"]]
    result["metrics"].update(
        pair_model=sum(model), pair_final=sum(final), pair_total=len(pairs),
        model_order=order, local_order=extra, no_model_order=int(order == 0),
        outline_hits=sum(word in outline for word in terms) if order + extra else 0,
        overlap=overlap, evidence_chars=sum(len(s["quote"]) for s in spans),
        references=len(spans), relations=len(row["contract"]["relations"]),
        enumerated=reduction.get("enumerated_links", 0),
    )
    result.update(model_pairs=model, final_pairs=final)
    return result


def compare(samples, paths):
    comparison = {}
    models = set()
    for phase, path in zip(("before", "after"), paths, strict=True):
        rows = [json.loads(line) for line in path.read_text(encoding="utf8").splitlines()]
        measured = {}
        for sample, row in zip(samples, rows, strict=True):
            name = sample["id"]
            if row["id"] != name:
                raise ValueError("wrong sample order")
            models.update(c["model"] for c in row["calls"])
            measured[name] = score(sample, row, PAIRS.get(name, ()))
        totals = {k: round(sum(m["metrics"][k] for m in measured.values()), 3)
                  for k in next(iter(measured.values()))["metrics"]}
        comparison[phase] = {"total": totals, "items": measured}
    if len(models) != 1:
        raise ValueError("mixed models")
    return dict(model=models.pop(), **comparison)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group(required=True)
    inputs.add_argument("--texts", type=Path)
    inputs.add_argument("--manual", action="store_true")
    parser.add_argument("paths", nargs=2, type=Path)
    parser.add_argument("--group", choices=("initial", "holdout"), default="initial")
    args = parser.parse_args()
    samples = manual() if args.manual else [
        _sample(s["id"], s["source_text"], ANCHORS[s["id"]]) for s in documents(args.texts, args.group)
    ]
    print(json.dumps(compare(samples, args.paths), ensure_ascii=False))
