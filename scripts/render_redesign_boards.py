"""Render original SVG design boards for the unified plan (no production assets).

The palette and board spec live in ``docs/design/art-contract.json``; the sans
stack is read from the production tokens so the boards cannot drift from the
UI. Verify the output with ``python -X utf8 scripts/verify_art_assets.py``.
"""
import json
import os
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get("ART_BOARDS_OUT") or (ROOT / "docs" / "design"))
OUT.mkdir(parents=True, exist_ok=True)
CONTRACT = json.loads((ROOT / "docs" / "design" / "art-contract.json").read_text(encoding="utf-8"))
BOARD = CONTRACT["board"]
BOARD_W, BOARD_H = BOARD["width"], BOARD["height"]
P = {entry["name"]: entry["hex"] for entry in CONTRACT["palette"]["entries"]}


def _font_stack() -> str:
    css = (ROOT / BOARD["fontSource"].split("#")[0]).read_text(encoding="utf-8")
    match = re.search(r"--font-sans:\s*([^;]+);", css)
    if not match:
        raise SystemExit("tokens.css 缺少 --font-sans，无法生成图稿字体栈")
    return ", ".join(part.strip().strip('"').strip("'") for part in match.group(1).split(","))


FONT = _font_stack()
DEFS = {
    "shadow": '<filter id="shadow" x="-30%" y="-30%" width="160%" height="180%">'
    f'<feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="{P["dark-bg"]}" flood-opacity=".12"/></filter>',
    "page": f'<linearGradient id="page"><stop stop-color="{P["mat-paper-edge"]}"/>'
    f'<stop offset=".09" stop-color="{P["surface"]}"/><stop offset=".94" stop-color="{P["surface"]}"/>'
    f'<stop offset="1" stop-color="{P["mat-paper-edge-deep"]}"/></linearGradient>',
    "field": f'<radialGradient id="field"><stop stop-color="{P["fx-field-glow"]}" stop-opacity=".46"/>'
    f'<stop offset="1" stop-color="{P["fx-field-glow"]}" stop-opacity="0"/></radialGradient>',
}

PAPER, INK, MUTED, GREEN, ACCENT = P["bg"], P["text"], P["text-2"], P["primary"], P["accent"]
SURFACE, LINE, DARK_INK = P["surface"], P["line"], P["dark-text"]
DARK_SURFACE, DARK_BG, DARK_MUTED = P["dark-surface"], P["dark-bg"], P["dark-text-2"]
PRIMARY_SOFT, DARK_PRIMARY = P["primary-soft"], P["dark-primary"]
SLATE, PAPER_WARM = P["d-slate"], P["mat-paper-warm"]
CLOTH_BROWN, CLOTH_OLIVE = P["mat-cloth-brown"], P["mat-cloth-olive"]
PAPER_RULE, FIELD_BORDER = P["mat-rule-paper"], P["mat-field-border"]
DARK_ACCENT, LINE_SOFT, SLATE_SOFT = P["dark-accent"], P["line-soft"], P["d-slate-soft"]
INK_WASH, MAT_HI, MAT_WOOD = P["mat-ink-wash"], P["mat-hi"], P["mat-wood"]
KHAKI, CLOTH_BLUE, CLOTH_SAGE = P["mat-cloth-khaki"], P["mat-cloth-blue"], P["mat-cloth-sage"]
CLAY, SLEEVE_PALE, VINYL, GROOVE = P["mat-cloth-clay"], P["mat-sleeve-pale"], P["mat-vinyl"], P["mat-groove"]
FX_FIELD, DOMAIN_A, DOMAIN_B = P["fx-field-glow"], P["fx-domain-a"], P["fx-domain-b"]
DOMAIN_STROKE, NODE_FILL, NODE_STROKE = P["fx-domain-stroke"], P["fx-node-fill"], P["fx-node-stroke"]
FX_EDGE, FX_PATH, FX_LINK, ON_DARK_SOFT = P["fx-edge"], P["fx-path"], P["fx-link"], P["fx-on-dark-soft"]
BOARD_LINE = P["board-line-dark"]
DECOR_CORAL = P["coral"]


def text(x, y, value, size=16, color=INK, weight=400, extra=""):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{weight}" {extra}>{escape(value)}</text>'


def rect(x, y, w, h, fill, r=0, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" {extra}/>'


def line(x1, y1, x2, y2, color=None, width=1, extra=""):
    color = color or LINE
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{width}" {extra}/>'


def circle(x, y, r, fill, extra=""):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" {extra}/>'


def pill(x, y, label, fill=GREEN, color=None, width=150):
    color = color or SURFACE
    return rect(x, y, width, 42, fill, 21) + text(x + 20, y + 27, label, 15, color, 500)


def nav(active, dark=False):
    ink = DARK_INK if dark else INK
    out = circle(48, 39, 12, DARK_PRIMARY if dark else GREEN)
    out += circle(61, 30, 5, DARK_ACCENT if dark else ACCENT)
    out += text(80, 47, "脉络 / 知识书房", 20, ink, 600)
    for i, title in enumerate(["书房", "资料库", "脉络", "星图", "问答", "练习"]):
        x = 432 + i * 94
        if title == active:
            out += rect(x - 16, 21, 78, 38, BOARD_LINE if dark else PRIMARY_SOFT, 19)
        out += text(x, 46, title, 15, ink)
    out += text(1050, 46, "新材料 +", 15, ink) + line(
        32, 78, 1248, 78, BOARD_LINE if dark else LINE
    )
    return out


def board(name, title, body, theme="light", height=None):
    height = height or BOARD_H
    dark = theme == "dark"
    ink = DARK_INK if dark else INK
    muted = DARK_MUTED if dark else MUTED
    bg = DARK_BG if dark else PAPER
    rule = P["board-line-dark"] if dark else LINE
    footer = f'''{line(32, height - 48, 1248, height - 48, rule)}
{text(40, height - 20, "目标设计 · 示例数据 · 2026.09.20 · 与统一方案配套", 12, muted)}
{text(990, height - 20, "不是已上线效果 / 不代表验收通过", 12, muted)}'''
    content = f'<g font-family="{FONT}">{rect(0, 0, BOARD_W, height, bg)}{body}\n{footer}</g>'
    unknown = sorted({value.upper() for value in re.findall(r"#[0-9a-fA-F]{6}", content)} - {value.upper() for value in P.values()})
    if unknown:
        raise SystemExit(f"{name}: 取色 {unknown} 不在 art-contract.json 调色板，先登记再画")
    broken = re.search(r'(?:fill|stroke)=[A-Z][A-Z0-9_]*', content)
    if broken:
        raise SystemExit(f"{name}: 属性值没有被插值（{broken.group(0)}），把该处字符串改成 f-string")
    used = [key for key in BOARD["requiredDefsOrder"] if f"url(#{key})" in content]
    head = (
        f"<!-- 脉络 · 知识书房 · art-board@1 · {Path(name).stem} · {theme} · "
        "生成器 scripts/render_redesign_boards.py · 取色白名单 docs/design/art-contract.json -->"
    )
    svg = f'''{head}
<svg xmlns="http://www.w3.org/2000/svg" width="{BOARD_W}" height="{height}" viewBox="0 0 {BOARD_W} {height}" role="img" aria-labelledby="title desc">
<title id="title">{escape(title)}</title><desc id="desc">目标界面设计稿，全部内容为示例，不是当前产品截图。</desc>
<defs>{"".join(DEFS[key] for key in used)}</defs>
{content}</svg>'''
    (OUT / name).write_text(svg, encoding="utf-8")


def book(x, y, w, h, title, color=GREEN, angle=0):
    gloss = P["mat-hi"]
    return f'<g transform="rotate({angle} {x+w/2} {y+h/2})">' + rect(x,y,w,h,color,5,extra='filter="url(#shadow)"') + rect(x+5,y+5,5,h-10,gloss,2,extra='opacity=".18"') + text(x+23,y+35,title,15,SURFACE,500) + line(x+23,y+49,x+w-16,y+49,gloss,1,'opacity=".3"') + '</g>'


# A: home is an open editorial composition with a real, selectable network.
b = nav("书房") + text(64,135,"继续你的好奇心",15,GREEN,600)
b += text(64,211,"让每次理解，",48,INK,500) + text(64,279,"都长出新的联系。",48,INK,500)
b += line(207,289,446,289,INK_WASH,8)
b += text(64,337,"从一份材料、一段疑问，走进你的知识书房。",16,MUTED)
b += text(64,369,"今天继续探索：泛化能力与过拟合的关系。",16,MUTED)
b += pill(64,406,"继续这条主线 ↗",width=190) + text(274,433,"或从一个新问题开始",14,MUTED)
b += f'<path d="M620 180 C770 90 1120 116 1190 290 C1280 470 1090 560 867 505 C620 565 480 363 620 180Z" fill="{PRIMARY_SOFT}"/>'
b += f'<path d="M917 200 C1086 146 1190 260 1121 410 C1035 511 836 422 837 311Z" fill="{SLATE_SOFT}" opacity=".85"/>'
pts=[(686,211,"训练数据",34),(994,166,"损失函数",36),(871,316,"监督学习",59),(1124,348,"泛化能力",45),(1008,472,"过拟合",37),(670,437,"正则化",34)]
for x,y,label,r in pts:
    if label != "监督学习":
        b += f'<path d="M871 316 Q{(871+x)/2} {y-20} {x} {y}" fill="none" stroke="{FX_LINK}" stroke-width="2"/>'
for x,y,label,r in pts:
    b += circle(x,y,r,GREEN if label=="监督学习" else SURFACE,'filter="url(#shadow)"')
    b += text(x,y+5,label,16,SURFACE if label=="监督学习" else INK,500,'text-anchor="middle"')
b += circle(1124,348,53,"none",f'stroke="{ACCENT}" stroke-width="2"')
b += text(596,131,"学习与优化",12,MUTED) + text(1050,532,"评估与迁移",12,MUTED)
b += line(64,577,1216,577) + text(64,618,"最近翻过的资料",15,MUTED)
b += book(64,643,230,90,"机器学习 · 第一章",GREEN,-3) + book(330,643,230,90,"统计学习方法",SLATE,3)
b += text(675,621,"当前概念 / 泛化能力",14,ACCENT,500) + text(675,660,"为什么训练表现好，仍可能预测失准？",23,INK,500)
b += text(675,697,"查看 2 条已确认关系与原文依据 →",15,MUTED)
board("01-study-home.svg","书房首页：开放构图与知识主线",b)

# B: book becomes a usable textarea, while the answer remains a readable document.
b = nav("问答") + text(56,126,"把一个问题，放进书里。",34,INK,500)
b += text(57,161,"书架选择知识范围 · 抽出书本后，右页就是可以直接输入的文本框",15,MUTED)
for i,(title,c) in enumerate([("全部资料",GREEN),("机器学习",SLATE),("统计推断",CLOTH_BROWN),("我的会话",CLOTH_OLIVE)]):
    b += book(64+i*280,194,239,85,title,c,-2 if i%2==0 else 2)
b += line(48,288,1232,288,MAT_WOOD,8)
b += '<path d="M109 346 Q368 307 636 350 Q909 307 1173 347 L1173 696 Q899 660 636 706 Q361 660 109 696Z" fill="url(#page)" filter="url(#shadow)"/>'
b += line(636,350,636,703,PAPER_RULE,2)
b += text(151,392,"这次从哪里寻找答案？",21,INK,600)
b += pill(151,416,"机器学习 / 3 份",fill=PRIMARY_SOFT,color=INK,width=200)
b += text(151,496,"最近的问题",14,MUTED) + text(151,535,"正则化为什么能够抑制过拟合？",18,INK)
b += text(151,576,"知识库范围：所选材料",15,MUTED) + text(151,610,"联网补充：关闭",15,MUTED)
b += text(676,392,"写下你想弄懂的事情",21,INK,600)
b += rect(675,417,450,169,SURFACE,8,f'stroke="{FIELD_BORDER}"')
b += text(693,451,"训练误差和泛化误差有什么区别？",18,INK)
b += text(693,486,"请结合过拟合解释，并指出资料依据。",18,INK)
b += line(693,512,693,539,GREEN,2)
b += text(678,615,"输入始终可用 · 草稿自动保留",12,MUTED)
b += pill(956,604,"开始探索 ↗",width=168)
b += text(151,669,"合上并返回书架 ←",13,MUTED)
b += text(676,669,"Enter 换行 · Ctrl / ⌘ + Enter 提问",12,MUTED)
board("02-book-question.svg","书架问答：书本展开为原生文本框",b)

# C: overlapping sleeves and a focus record, no fake playback control.
b = nav("资料库") + text(56,134,"把资料，慢慢翻出来。",38,INK,500)
b += text(57,173,"原始文件、保存的正文与材料版本，都在这里。",16,MUTED)
b += rect(832,108,380,49,SURFACE,24,'stroke="#D9E0D5"') + text(853,139,"搜索标题、作者、标签…",15,MUTED)
for x,label,w in [(57,"全部资料",134),(211,"PDF",86),(317,"网页",94),(431,"笔记",94)]:
    b += pill(x,201,label,fill=GREEN if x==57 else LINE_SOFT,color=SURFACE if x==57 else INK,width=w)
for x,y,w,angle,c,title in [(126,345,220,-13,KHAKI,"统计推断"),(285,310,230,-7,CLOTH_BLUE,"模型评估"),(857,310,230,7,CLOTH_SAGE,"认知科学"),(1010,345,180,13,CLAY,"学习笔记")]:
    b += f'<g transform="rotate({angle} {x+w/2} {y+120})">'+rect(x,y,w,254,c,5,'filter="url(#shadow)"')+text(x+16,y+35,title,16,INK,500)+'</g>'
b += circle(803,439,167,VINYL,'filter="url(#shadow)"')
for r in range(73,162,9): b += circle(803,439,r,"none",f'stroke="{GROOVE}" stroke-width=".7" opacity=".45"')
b += circle(803,439,53,DECOR_CORAL)+circle(803,439,8,PAPER)
b += rect(428,280,337,336,GREEN,5,'filter="url(#shadow)"')
b += text(451,319,"资料 03 / 12",13,ON_DARK_SOFT) + text(451,380,"机器学习",39,SURFACE,600)
b += text(451,428,"泛化与过拟合",29,SURFACE,500)
b += f'<path d="M467 500 Q530 448 594 510 T728 510" fill="none" stroke="{FX_PATH}" stroke-width="3"/>'
b += text(452,576,"PDF · 原件已保存 · 版本 2",14,ON_DARK_SOFT)
b += pill(122,628,"← 上一份",fill=PRIMARY_SOFT,color=INK,width=142)+pill(1003,628,"下一份 →",fill=PRIMARY_SOFT,color=INK,width=142)
b += text(462,658,"机器学习导论 / 第二章",21,INK,600)+text(462,690,"点击封套展开原文与来源证据",14,MUTED)
b += text(462,724,"滚轮或左右键切换 · 不自动播放 · 列表视图可切换",12,MUTED)
board("03-source-records.svg","原始资料库：叠放唱片封套与原文展开",b)

# D: galaxy with actual semantic layers and readable evidence anchored to selection.
b = nav("星图",True) + text(52,131,"沿着联系，看见更大的图景。",30,DARK_INK,500)
b += text(52,168,"总览 / 机器学习 / 泛化能力",14,DARK_MUTED)
b += '<ellipse cx="411" cy="392" rx="370" ry="250" fill="url(#field)"/>'
b += '<path d="M92 338 C90 211 330 180 439 263 C577 190 751 269 775 408 C734 583 557 613 395 567 C222 625 88 530 92 338Z" fill="#294739" stroke="#456B4F"/>'
b += '<path d="M385 590 C557 490 798 559 826 708 L236 710 Q251 628 385 590Z" fill="#283F4A"/>'
pts=[(215,308,"训练数据",27),(515,262,"优化目标",30),(401,412,"监督学习",49),(677,427,"泛化能力",43),(559,548,"过拟合",31),(232,496,"正则化",30),(377,673,"统计推断",35),(742,631,"模型选择",31)]
for a,z in [(0,2),(1,2),(2,3),(2,4),(4,5),(5,0),(4,6),(3,7),(6,7)]:
    x,y,*_=pts[a]; X,Y,*_=pts[z]
    b += f'<path d="M{x} {y} Q{(x+X)/2+20} {(y+Y)/2-30} {X} {Y}" fill="none" stroke="{DARK_ACCENT if (a,z) in [(2,3),(3,7)] else "#73957D"}" stroke-width="{3 if (a,z) in [(2,3),(3,7)] else 1.5}"/>'
for x,y,label,r in pts:
    if label == "模型选择":
        b += rect(x-r,y-r,r*2,r*2,"#3C6550",12,f'stroke="#9DB898" transform="rotate(25 {x} {y})"')
    else:
        b += circle(x,y,r,"#3C6550" if label!="泛化能力" else DARK_PRIMARY,'stroke="#9DB898" stroke-width="1"')
    if label == "监督学习":
        b += circle(x,y,r+7,"none",'stroke="#9DB898" stroke-width="1" opacity=".6"')
    b += text(x,y+5,label,14,INK if label=="泛化能力" else DARK_INK,500,'text-anchor="middle"')
b += circle(677,427,52,"none",f'stroke="{DARK_ACCENT}" stroke-width="2"')
b += text(164,241,"机器学习 · 24 个概念",13,DARK_MUTED)+text(263,738,"统计推断 · 跨域依据可展开",13,DARK_MUTED)
b += rect(868,206,350,506,DARK_SURFACE,18,'stroke="#456B4F"')
b += text(894,245,"当前概念",13,DARK_MUTED)+text(894,290,"泛化能力",31,DARK_INK,600)
b += text(894,335,"从训练样本到未见样本的表现。",16,DARK_INK)
b += line(894,365,1193,365,BOARD_LINE)
b += text(894,400,"已确认关系 / 模型选择 → 泛化能力",14,DARK_ACCENT)
b += text(894,437,"依据：机器学习导论 · 第 2 章",14,DARK_MUTED)
b += text(894,475,"原文片段 + 条件 + 来源版本",14,DARK_MUTED)
b += pill(894,508,"打开原文 →",fill=DARK_PRIMARY,color=INK,width=176)
b += text(894,597,"路径：监督学习 → 泛化能力",14,DARK_INK)
b += text(894,633,"播放 / 暂停 / 返回原视角",14,DARK_MUTED)
b += text(894,678,"领域、关系、掌握状态分别编码",12,DARK_MUTED)
board("04-semantic-galaxy.svg","知识星图：领域轮廓、语义路径与证据阅读",b,theme="dark")

# E: mobile design shows deliberate reflow, not scaled-down desktop art.
b = text(52,66,"窄屏也要保留书房的性格。",32,INK,500) + text(52,103,"390 px 设计示意 · 320 px 仍须独立验收 · 输入、原文与返回路径优先",15,MUTED)
for x,title in [(60,"书房 / 今日主线"),(460,"问答 / 展开的书页"),(860,"资料库 / 翻选")]:
    b += rect(x,136,350,589,SURFACE,28,'stroke="#D9E0D5" stroke-width="2"')+text(x+22,178,title,18,INK,600)
    b += line(x+16,194,x+334,194)+line(x+16,663,x+334,663)
    b += text(x+23,697,"书房   资料   问答   星图   更多",13,MUTED)
b += text(82,238,"让理解，长出联系。",27,INK,500)
b += f'<path d="M99 309 C82 264 331 272 363 379 C399 466 202 497 125 442Z" fill="{PRIMARY_SOFT}"/>'
for x,y,label in [(154,338,"训练数据"),(270,373,"监督学习"),(186,447,"泛化能力")]:
    b += circle(x,y,35,GREEN if label=="监督学习" else SURFACE)+text(x,y+5,label,13,SURFACE if label=="监督学习" else INK,400,'text-anchor="middle"')
b += pill(85,506,"继续这条主线 ↗",width=224)+text(85,593,"最近材料 →",16,MUTED)
b += text(482,237,"所选资料：机器学习 ▾",15,MUTED)+rect(480,266,310,341,PAPER_WARM,10)
b += text(500,305,"写下你想弄懂的事",22,INK,500)+rect(500,331,270,161,SURFACE,8,f'stroke="{FIELD_BORDER}"')
b += text(512,365,"为什么训练误差低，",16,INK)+text(512,395,"泛化误差仍可能很高？",16,INK)
b += pill(503,531,"开始探索 ↗",width=260)+text(489,639,"正文在下方连续阅读，不强制分页",12,MUTED)
b += rect(881,220,307,43,PAPER,22)+text(898,248,"搜索原始资料…",15,MUTED)
b += rect(881,331,76,232,SLEEVE_PALE,7)+rect(1110,331,76,232,CLAY,7)
b += rect(921,301,226,280,GREEN,7,'filter="url(#shadow)"')+text(943,355,"机器学习",29,SURFACE,600)
b += text(943,400,"泛化与过拟合",21,SURFACE)+text(943,543,"原件已保存 / 版本 2",13,ON_DARK_SOFT)
b += text(925,622,"← 上一份    03 / 12    下一份 →",13,MUTED)
board("05-mobile-layouts.svg","移动端：首页、书页问答与叠卡资料库",b)

# F: storyboard frames are static checkpoints for comparing the final animations.
b = text(48,64,"两条新增关键动作 / E 与 F",32,INK,500)+text(48,101,"同一对象连续变形，业务焦点与滚动位置可恢复；图中时间为目标预算。",15,MUTED)
for row,heading,labels in [(0,"E · 抽书 → 展开 → 输入",["0–120 ms / 选择","120–380 ms / 抽出","380–700 ms / 展开","≤ 800 ms / 输入"]),(1,"F · 叠卡 → 切换 → 阅读",["连续位移 / 翻选","250–450 ms / 落位","450–700 ms / 展开","关闭 / 回原卡"] )]:
    y=151+row*288
    b+=text(48,y,heading,22,INK,600)
    for i,label in enumerate(labels):
        x=48+i*310
        b+=rect(x,y+25,286,200,SURFACE,12,'stroke="#D9E0D5"')+text(x+14,y+205,label,13,MUTED)
        if row==0:
            if i<2:
                b+=book(x+57,y+63-(i*13),70,108,"问答",GREEN,-8 if i else 0)+book(x+146,y+70,55,100,"资料",CLOTH_BROWN)+line(x+26,y+176,x+260,y+176,MAT_WOOD,5)
            else:
                b+=rect(x+25,y+59,236,110,PAPER_WARM,6)+line(x+143,y+60,x+143,y+165,PAPER_RULE)+text(x+158,y+95,"写下问题",12,INK)
                if i==3: b+=line(x+159,y+113,x+159,y+140,GREEN,2)
        else:
            if i<2:
                for j,c in [(0,SLEEVE_PALE),(2,CLAY),(1,GREEN)]:
                    b+=rect(x+39+j*59,y+59+(0 if j==1 else 13),91,112,c,4)
                b+=text(x+109,y+105,"原始资料",12,SURFACE)
            elif i==2:
                b+=rect(x+24,y+57,80,116,GREEN,4)+text(x+125,y+78,"原文 / 版本 2",14,INK)
                for dy in [104,125,146]: b+=line(x+125,y+dy,x+259,y+dy)
            else:
                b+=rect(x+85,y+62,115,110,GREEN,4)+text(x+103,y+118,"仍是第 3 份",13,SURFACE)
b+=text(48,757,"共同要求：Esc 中断 · 快速反向无跳帧 · 静态模式直接到达目标状态 · 错误不丢草稿与选中项",14,MUTED)
board("06-motion-storyboards.svg","抽书问答与唱片资料库的动作分镜",b)
print(f"Rendered {len(list(OUT.glob('*.svg')))} SVG boards in {OUT}")
