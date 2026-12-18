# 中文叙事重点与问答适用范围评测

2026-12-18 · 基线 `3e828e6` · 沿用[上轮](NATURAL_DOCUMENT_AND_CONFLICT_EVALUATION.md)的模型文件、窗口和计分方法

本轮需要区分三个问题。固定分段提取结果后，补入原文能否覆盖更多重要事实？变更对未用于选择参数的中文叙事是否有效？遇到有条件的说法时，应用能否在交付前阻止过度推断？

## 1. 固定模型提取结果的回放

上轮使用指南的 6 个标注都能在原始候选集中找到。旧排序按候选条数均分，短句多的区域会占去更多位置。另有一些短结论因不足 18 个字符被排除。新规则将同段紧邻的短句与前提或限定语合并，保留短限制句，按原文的位置分配名额。每个区间优先选一项，再按分数补齐。评分考虑限制、细节、首尾与标题，超过 120 字逐步降权。补充摘录仍限每 500 字向上取整、全篇 32 条、总字数不超过原文的三分之一，取最紧的限制。已提取的区间、未完成的分段与代码块继续排除，补入的句子不能产生图关系或解除保存限制。

从上次审阅包取出两份模型记录，仅替换程序补入的重点，原始提取的重点和引文区间保持不变。逐篇检查文档 SHA-256、来源范围和补入数。使用 42 个固定标注，要求标注完整出现在一条能回切的引文中。这里没有重新调用模型，也没有重新生成大纲。

| 指标 | Qwen3 4B | Gemma 3 1B |
| --- | ---: | ---: |
| 未计补入的引文命中 | 7/42 | 5/42 |
| 计入补充后，旧 → 新 | 20 → 27 | 23 → 28 |
| 新增 / 丢失 | 9 / 2 | 8 / 3 |
| 补入条数 | 106 → 106 | 112 → 112 |
| 补入字符 | 13,137 → 13,749 | 13,782 → 14,407 |
| 使用指南 | 1 → 4 | 3 → 5 |
| 中文功能展示 | 5 → 5 | 5 → 4 |
| 英文功能展示 | 4 → 3 | 3 → 3 |
| README | 5 → 6 | 5 → 6 |
| 上轮选用的评测报告 | 1 → 3 | 1 → 3 |
| Alice | 2 → 3 | 1 → 3 |
| Holmes | 2 → 3 | 5 → 4 |

初版按位置取句对两组分别命中 26 和 29 项，补入字符增加约 11%。在同一批样本上比较了五种长度计分后，采用超过 120 字逐步降权的方案，补入字符增幅降至 4.7% 和 4.5%。这批数据参与了参数选择。原先命中的内容仍可能被挤掉，尤其是两种模型都在评测报告中丢失了一个旧标注。不能把净增解释为模型能力提升，也不能将此回放当成独立测试。

## 2. 新中文样本的完整生成

从维基文库取鲁迅[《故鄉》](https://zh.wikisource.org/wiki/故鄉)正文和[《社戲》](https://zh.wikisource.org/wiki/社戲)中回忆乡村看戏的连续节选，去除零宽标记和网页说明，共 9,413 字符，各预先选定 6 个事件或转折。两篇同作者，均为繁体中文。原文校验值、段落范围与评分锚点放在[样本脚本](../tests/chinese_prose_cases.py)，模型只接收原文。标注用短语精确匹配，会漏计改写，也可能给包含冗余内容的长摘录计分。

本机加载 Gemma 3 1B Q8_0 和 Qwen3 4B Instruct 2507 Q4_K_M，均为单槽、16K 上下文。每篇两版各运行一次完整 `map_reduce`，温度 0，种子 42，单次最多输出 2,048 Token。共 8 份输出。记录引文和实际模型调用，未写入用户资料库。

| 指标 | Qwen3 4B 旧 → 新 | Gemma 3 1B 旧 → 新 |
| --- | ---: | ---: |
| 《故鄉》命中，满分 6 | 4 → 4 | 3 → 3 |
| 《社戲》命中，满分 6 | 3 → 3 | 3 → 4 |
| 总命中，满分 12 | 7 → 7 | 6 → 7 |
| 排除程序补充后的命中 | 5 → 5 | 4 → 4 |
| 补入摘录字符 | 1,287 → 1,418 | 1,306 → 1,583 |
| 有定位引文的重点数 | 40 → 40 | 44 → 44 |
| 调用次数 | 10 → 10 | 12 → 12 |
| 输入和输出 Token 合计 | 30,583 → 30,762 | 28,641 → 29,192 |

Qwen3 在两篇上的命中位置均未改变，补入字符增加约 10%。 Gemma 在《故鄉》中补回少年离别，失去了月下刺猹事件，命中数没变。《社戲》新增看戏目的地，仍漏掉同伴说明识水性和船只靠不近戏台的细节。两篇补入字符增加约 21%，收益只有一个标注。单纯追加更多引文有明显代价。

Qwen3 两版在《社戲》第一段都遇到一次输出截断，原有补取机制恢复了该段，两版都没有分段缺失。Gemma 两版没有截断。 生成完成仅表示没有失败分段。大纲包含某段话也不能证明重点证据已保存，例如旧版 Qwen3 的《故鄉》大纲中能找到 5 处标注，按重点证据计分只有 4 处。两篇样本无法代表不同作者和文体，本次没有评价所有节点及关系的准确性。

## 3. 普通问答的条件和跨句核验

两款模型各跑改动前后 20 道题，题集沿用上轮的 6 道使用指南问题和 14 道合成问题。每版 10 题流式、10 题非流式，从临时 SQLite 的资料版本、正文索引、范围检索到最终答案逐步验证。使用本机模型，关闭联网回退。问答温度 0.2，未固定种子。对同一问题的回答变化不能全部归因于规则变更。

- **时间限制**　Gemma 基线重复了工作日供应早餐的原文，漏答周日能否供应。Qwen3 基线直接排除了周日。新版本只在单份材料、明确“仅在工作日”、服务与主体都匹配、问题只问常规时段且未发现例外时使用本地答复，说明常规周日不在服务时间，调休时应另行确认，并附原句。没有排他词、涉及具体日期、存在多份记录或者同时询问费用时，继续走问答。流式事件也显示时段核对，模型用量为零。
- **渠道与保证**　Qwen3 基线再次把“不接受现场报名”扩大为“只能通过网上登记”。本轮在完整回答发出前发现了无依据的唯一渠道，改为显示不接受现场报名、网上登记不保证录取和仍需抽签的两条引文。 Gemma 两版都保留了报名限制和抽签要求。排他性核验会同时核对渠道、动作和限制词，明确不保证的结果不能改写成必然录取。
- **前后关系**　在活动后客流增长的题目中，两种模型的两版结果都指出不能确定因果关系。 另用单测验证只写了先后顺序的材料不能支撑肯定因果，同时保留可能性表述。
- **跨资料冲突**　两款模型改动前后都在本地正确处理了 6 道冲突题，4 个一致记录、时间与对象对照未误拦。 其中 1 道冲突题交换了输入顺序。新增跨句指代通过合成单测单独验证，只在同一资料中、相邻的明确地点说明与“该馆”等指代之间补回问题所指主体。输出给用户的引文仍取自原文。涉及多个主体、年份变化或其他来源时不沿用上一句主体。
- **仍有遗漏**　Gemma 在双文档对照题中提到了可以合成对比卡，但省略了左右两栏各选一段的前提。另外，Qwen3 对历史会话题的主要回答正确，附加解释却把资料未说明跨会话搜索推成了明确不支持。该问题在实时评测之后才补充下述规则。 答案核验主要覆盖明确的中文断言，复杂省略、隐含的时间安排、同名主体和不同例外条款仍需人工复核。带资料的生成回答依旧等全文核验完成才交付，不能由本轮结果推断首字时延改善。

### 评测后的否定断言回放

80 条实时记录共 120 处来源，均能按资料版本和字符范围定位，所有流式正文与最终答案一致，未记录中途失败。最后一次代码改动只涉及生成后的问答复核。当回答声称不支持全局、跨对象、批量或离线等操作时，需要找到同一分句中对应范围和操作的否定证据。正文没有说明时，回退到能定位的原文。

使用最终规则回放已保存的回答和对应正文。两组新版共 40 条，仅 Qwen3 的历史会话题改变，改为引用支持会话内关键词搜索和单轮编辑重发的原文。两组旧版共 40 条，Gemma 改变早餐题，Qwen3 改变早餐、报名及历史会话三题。冲突和时段直答优先处理，不送入模型回答核验。回放没有再次调用模型，未覆盖其他措辞和再次采样。审阅包保留修改前的真实问答输出。

## 4. 复现和审阅

使用项目虚拟环境和[前两轮固定的模型文件与 llama.cpp 启动参数](GENERATION_RECOVERY_AND_ABSTENTION.md#本地复现)。在 Windows 上每次启动一个模型，端口 18943，两个模型使用不同的临时目录。仅首次取得维基文库样本需要访问公开网页，生成和问答均走本机回环。页面结构或正文变化会令摘要核验失败，需核对版本后再决定是否另建一组样本。

```powershell
$run = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("kn-prose-" + [guid]::NewGuid()))
git archive --format=zip --output="$run/base.zip" 3e828e6 app
Expand-Archive -LiteralPath "$run/base.zip" -DestinationPath "$run/base"
$env:PYTHONUTF8 = "1"
uv run --frozen python -B tests/chinese_prose_cases.py $run.FullName
foreach ($kind in @("generation", "qa")) {
  $script = "tests/benchmark_local_$kind.py"
  $dataset = @("--cross-source")
  if ($kind -eq "generation") { $dataset = @("--chinese-prose", $run.FullName) }
  $old = "$run/before-$kind.jsonl"
  $new = "$run/after-$kind.jsonl"
  uv run --frozen python -B $script @dataset --app-root "$run/base" --output $old
  uv run --frozen python -B $script @dataset --output $new
  uv run --frozen python -B $script @dataset --compare $old $new
}
```

回放第 1 节时，将审阅包中的两个 `*-natural-reviewed.jsonl` 解压到含有[上轮公开文本](NATURAL_DOCUMENT_AND_CONFLICT_EVALUATION.md#复测)的目录，将 `$records` 设为该目录的绝对路径。在本项目根目录运行并保留 Git 历史中的 `6b539db`。

```powershell
foreach ($m in @("gemma", "qwen")) {
  uv run --frozen python -B tests/benchmark_local_generation.py --natural $records --replay-coverage "$records/$m-natural-reviewed.jsonl"
}
```

审阅包内包含两组新模型原始记录、逐条比较结果、上轮固定输入、回放统计和 SHA-256 清单。模型文件、服务程序与应用数据库均未放入审阅包。

从仓库根目录在 PowerShell 中回放最后的问答检查，`$records` 指向解压后的记录目录。

```powershell
@'
from pathlib import Path
import sys
root = Path(sys.argv[1])
import json, os, tempfile
sys.path.insert(0,'tests')
from natural_document_cases import cross_source_cases
docs, cases = cross_source_cases()
with tempfile.TemporaryDirectory() as db:
    os.environ.update(KNOWNEXUS_DATA_DIR=db, PYTHON_DOTENV_DISABLED="1", DATABASE_PATH=db+"/test.db")
    from app.services.question_evidence import assess
    for filename in sorted(root.glob("*-qa.jsonl")):
        rows = [json.loads(line) for line in filename.read_text(encoding="utf8").splitlines()]
        changes = {}
        for row, case in zip(rows, cases, strict=True):
            assert row["id"] == case[0] and row["question"] == case[1]
            sources = [{"source_version_id":k, "title":k, "context_excerpt":docs[k][a:b]}
                       for k,a,b in row["sources"]]
            check = assess(row["question"],sources)
            if check.decision and check.decision == row["evidence_gate"]:
                continue
            revised = check.answer or check.verify(row["answer"]) or check.review(row["question"],row["answer"])
            if revised and revised != row["answer"]:
                changes[row['id']] = revised
        print(filename.name,len(rows),list(changes),changes.get('history','')[:280])
'@ | uv run --frozen python -B - $records
```
