"""Paired source checks independent of generation. No prompts receive these labels."""
import argparse
import json
from pathlib import Path

from benchmark_layered_generation import attribution, manual
from benchmark_semantic_generation import documents
from natural_document_cases import _sample


# Six literal anchors and two same-proposition checks per unseen text.
ANCHORS = {
    "light": ("陳士成在榜上終于沒有見", "連今年是十六回", "祖宗埋着無數的銀子",
              "白光如一柄白團扇", "悟到這許是下巴骨", "萬流湖裏看見一個浮屍"),
    "duck": ("沙漠上似的寂寞", "在爪哇是遍地是音樂", "已經買到了幾十個科斗子",
              "一共買了四個", "小鴨喫完科斗", "還是一無消息"),
    "mother": ("不曾享過兒童遊戲的生活", "我的恩師便是我的慈母", "從來不在別人面前罵我",
              "她更事事留心", "不受一點人格上的侮辱", "我都得感謝我的慈母"),
    "spring": ("突然記起故鄉的細腰蜂", "必須捉螟蛉去做繼子", "給幼蜂做食料",
              "僅在運動神經球上一螫", "無法禁止人們的思想", "卻還能做服役和戰爭的機械"),
    "kids": ("五個兒女的父親", "我的心像鐘擺", "我們家真是成日的千軍萬馬",
              "由於我們撫育不得法", "還是由他們自己去定", "從此好好地做一回父親"),
    "land": ("将黑土地落实到具体地块", "加强黑土地农田基础设施建设", "实行轮作等用地养地",
              "防止侵蚀沟变宽变深变长", "建设项目不得占用黑土地", "保护资金纳入本级预算"),
    "lang": ("普通话和规范汉字", "公民有学习和使用", "为基本的教育教学用语用字",
              "可以使用方言", "可以保留或者使用繁体字", "国家通用语言文字以《汉语拼音方案》"),
    "grain": ("稳定粮食播种", "国家建立政府粮食储备体系", "应当剥离商业性经营业务",
              "粮食供求关系和价格显著变化", "应当服从口粮保障", "属地管理为主的粮食应急管理体制"),
    "river": ("禁止非法侵占河湖水域", "长江干支流岸线一公里范围内", "国家建立长江流域河道采砂",
              "保障长江河口咸淡水平衡", "组织划定饮用水水源", "维护湿地生态功能和生物多样性"),
    "school": ("国家实行九年义务教育制度", "不收学费、杂费", "少年免试入学",
              "不得分设重点班和非重点班", "国家将义务教育全面纳入", "义务教育经费的审计监督"),
    "cats": ("貓是老虎的師父", "老鼠跳梁的世界", "老鼠的大敵其實並不是貓",
             "我的隱鼠，是常在眼前遊行的", "充填以報仇的惡念", "隱鼠其實並非被貓所害"),
    "story": ("華老栓忽然坐起身", "料他安心睡了", "眼裏閃出一種攫取的光",
              "慌忙摸出洋錢", "用荷葉重新包了那紅的饅頭", "睡一會罷，——便好了"),
    "progress": ("促进科技成果向现实生产力转化", "支撑实现碳达峰碳中和目标", "保障开展科学技术研究开发的自由",
                 "应当受到全社会的尊重", "有利于创新的科学技术评价制度", "每年5月30日为全国科技工作者日"),
    "pond": ("心裏頗不寧靜", "超出了平常的自己", "彌望的是田田的葉子",
             "月光如流水一般", "采蓮是江南的舊俗", "這令我到底惦着江南了"),
    "books": ("一向帶領著我的女工", "明天是正月初一", "發生過空前的敬意",
              "渴慕著繪圖的《山海經》", "是四本小小的書", "願在你懷裏永安她的魂靈"),
    "noise": ("干扰周围生活环境的声音", "明确有关部门的噪声污染防治监督管理职责", "保护声环境的义务",
              "划定本行政区域各类声环境质量标准的适用区域", "及时编制声环境质量改善规划", "防治设施进行验收"),
    "heritage": ("各族人民世代相传", "真实性、整体性和传承性", "负责全国非物质文化遗产",
                 "依法进行非物质文化遗产调查", "征得调查对象的同意", "专家评审小组成员过半数通过"),
    "garden": ("但那時卻是我的樂園", "很大的赤練蛇", "冬天的百草園比較的無味",
               "將我送進書塾裏去了", "三味書屋後面也有一個園", "先生讀書入神的時候"),
    "kite": ("風箏時節，是春二月", "向來不愛放風箏的", "胡蝶風箏的竹骨",
             "游戲是兒童最正當的行爲", "他什麽也不記得了", "我的心只得沈重着"),
    "teacher": ("仙台的醫學專門學校", "每一星期要送給他看一回", "解剖圖不是美術",
                "將這事告知了藤野先生", "我將不學醫學", "他所改正的講義"),
    "access": ("自主安全地通行道路", "各自职责范围内，开展无障碍环境建设工作", "与主体工程同步规划",
               "不得擅自将未经验收", "采取必要的替代性措施", "无障碍停车位优先供肢体残疾人"),
    "wetland": ("低潮时水深不超过六米", "负责湿地资源的监督管理", "培养学生的湿地保护意识",
                "湿地面积总量管控要求", "无法避让的应当尽量减少占用", "临时占用湿地期满后一年内"),
    "food": ("各种供人食用或者饮用的食物", "节俭安排用餐数量", "不得诱导、误导消费者超量点餐",
             "建立健全引进和退出机制", "用餐需求合理点餐", "督促学校加强反食品浪费教育"),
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
    "light": (("陳士成", "沒有見"), ("萬流湖", "浮屍")),
    "duck": (("愛羅先珂", "科斗子"), ("小鴨", "喫完科斗")),
    "mother": (("別人面前", "罵我"), ("寬恕人", "感謝我的慈母")),
    "spring": (("細腰蜂", "故鄉"), ("無法禁止", "思想")),
    "kids": (("五個兒女", "父親"), ("責備孩子", "撫育不得法")),
    "land": (("县级人民政府", "具体地块"), ("建设项目", "不得占用")),
    "lang": (("国家通用语言文字", "普通话和规范汉字"), ("学校", "教育教学用语用字")),
    "grain": (("承储中央政府", "剥离商业性经营业务"), ("粮食应急", "属地管理为主")),
    "river": (("一公里范围内", "化工项目"), ("禁止非法侵占", "河湖水域")),
    "school": (("义务教育", "不收学费"), ("学校", "不得分设重点班")),
    "cats": (("失掉了所愛", "報仇的惡念"), ("並非被貓所害", "長媽媽", "一腳踏死")),
    "story": (("老栓", "摸出洋錢", "不敢"), ("燈籠罩", "荷葉", "紅的饅頭")),
    "progress": (("研究开发的自由", "保护科学技术人员"), ("5月30日", "全国科技工作者日")),
    "pond": (("荷塘", "田田的葉子"), ("采蓮", "江南的舊俗")),
    "books": (("長媽媽", "保姆"), ("四本小小的書", "九頭的蛇")),
    "noise": (("噪声", "干扰周围生活环境"), ("使用之前", "防治设施进行验收")),
    "heritage": (("非物质文化遗产", "整体性和传承性"), ("调查对象的同意", "风俗习惯")),
    "garden": (("相傳", "赤練蛇"), ("三味書屋", "尋蟬蛻")),
    "kite": (("不愛放風箏", "沒出息"), ("游戲", "兒童最正當的行爲")),
    "teacher": (("血管", "位置"), ("不學醫學", "離開這仙臺")),
    "access": (("主体工程", "同步验收"), ("不具备", "替代性措施")),
    "wetland": (("六米", "除外"), ("期满后一年内", "恢复湿地面积")),
    "food": (("餐饮服务经营者", "不得诱导"), ("校外供餐单位", "退出机制")),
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
    selected_ids = reduction.get("ordered_ids", [])
    valid_ids = {f"P{i}" for i in range(len(points))}
    if "ordered_ids" in reduction and (
        len(selected_ids) != order or len(set(selected_ids)) != order or any(
            key not in valid_ids for key in selected_ids)
    ):
        raise ValueError("missing or invalid ordering metadata")
    ranked = [points[int(key[1:])] for key in selected_ids]
    # Keep model-ordered local additions out of the model-only outline score.
    ranked_raw = [s["quote"] for p in ranked if "补充主线" not in p.get("importance_reason", "")
                  for s in p["evidence"]]
    generated = row["contract"].get("main_question") or ""
    origin = reduction.get("question_origin", "model" if generated else "withheld")
    result["metrics"].update(
        ranked_hits=sum(stage in ("statement", "citation", "selection", "retry")
                        and any(word in q for q in ranked_raw)
                        for stage, word in zip(result["stage"], terms, strict=True)),
        pair_model=sum(model), pair_final=sum(final), pair_total=len(pairs),
        first_pass=sum(result["metrics"][k] for k in ("statement", "citation")),
        question_model=int(origin == "model" and bool(generated)),
        question_local=int(origin.startswith("source_")),
        question_empty=int(not generated),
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
    parser.add_argument("--group", choices=("initial", "holdout", "independent", "confirmation", "unseen", "acceptance"), default="initial")
    args = parser.parse_args()
    samples = manual() if args.manual else [
        _sample(s["id"], s["source_text"], ANCHORS[s["id"]]) for s in documents(args.texts, args.group)
    ]
    print(json.dumps(compare(samples, args.paths), ensure_ascii=False))
