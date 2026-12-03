# 脉络 KnowNexus · 桌面端对标改进方案（实施蓝图）

版本：v1.0 · 2026-12-01  
证据基线：仓库 `286dc6c`（2026-12-01，工作区干净，未提交改动）。本文所有行号均以该提交为准。  
文档性质：**待审核的实施计划**。审核通过前不修改任何业务代码；审核通过后按第 5 节里程碑分批实施、逐批验收。  
与既有文档的关系：本文承接 2026-11-27 的只读对标审查结论，把它转成可施工的批次；不替代产品主方案，视觉语言仍以[温暖私人书房重构方案](STUDIO_UI_REFACTOR_PLAN.md)中已落地的部分为准。文档基线本身的漂移由 WP-00 处理。

---

## 0. 一页结论（先看这里）

1. **先补“住在系统里”的六件事，再补检索，最后才是差异化。** 顺序是 M1 外壳与数据安全 → M2 检索 → M3 写作/捕获/侧栏 → M4 空间与阅读 → M5 系统集成。
2. **不重写编辑器、不通用化白板、不追多模态。** 现有 `[[双链]]`、`#标签#`、字符锚点、白板 overlay、复习/星图是资产；本方案只加“原语”和“入口”，不动数据语义。
3. **最大的两个真实风险不是功能少，而是“删了找不回”和“后台崩了没人知道”。** WP-04、WP-05、WP-06 必须先于任何体验优化。
4. **本次复核修正了审查报告的 4 处表述**（见 §1.2），其中“备份只有状态包”“搜索完全没有”以及 `pickFile` 的可用性都需要更精确的说法，否则会误导施工。
5. **有 10 个决策需要你拍板**（§10）。每个都给了推荐默认值；不拍板也能按默认值开工，但 Q1/Q2/Q4/Q5 会影响返工量。

---

## 1. 复核结论

### 1.1 维持不变的判断

外壳骨架（无边框自绘窗控、托盘、全局快捷键、单实例、拆窗、跨窗口 `knownexus://state-sync`）确实已经完成，工程化程度高于多数 Electron 应用；本地 Sidecar 的握手、健康探针、stdin/PID 看门狗、Windows Job Object 也都在位。真正的差距集中在**系统契约、检索、写作手感、数据安全**四层，而不是功能数量。

### 1.2 需要修正的 4 处表述

| # | 上次审查的说法 | 复核后的事实 | 影响 |
|---|---|---|---|
| 1 | “备份只有导出状态包” | 状态包导出/导入已经存在（[SettingsPage.tsx:94](../frontend/src/v2/features/settings/SettingsPage.tsx#L94-L131)、[589](../frontend/src/v2/features/settings/SettingsPage.tsx#L589-L623)），但只含工作区状态（专题/笔记/白板/布局/会话），**不含资料原件与资料库**；[source_backup.py:76](../app/services/source_backup.py#L76) 的联合备份只有 CLI，没有 API/UI | 备份工作应写成“补联合备份与恢复”，不是“从零做导出” |
| 2 | “完全没有全文检索” | `/sources?q=` 已在做**标题/文件名** LIKE（[sources.py:47](../app/web/routers/sources.py#L47-L50)、[source_repo.py:218](../app/memory/repos/source_repo.py#L218)）；`/galaxy/search` 存在概念搜索；缺的是**跨对象、可检索正文**的统一入口 | C1 的定性改为“资料正文不可搜、跨对象不可搜、无结果页” |
| 3 | “`pickFile/pickDirectory` 从未被调用” | 调用点确实为 0，但桥本身可用：`withGlobalTauri` 会注入插件的全局 API（Tauri 2.12.7 的 `tauri-codegen` 在 `context.rs:412` 组装 `plugin_global_api_scripts`），dialog 的 `api-iife.js` 会挂 `window.__TAURI__.dialog`，opener 同理 | 该条审查项是“接线”而非“修桥”；`pickDirectory` 可直接用于目录导入 |
| 4 | “关闭按钮隐藏到托盘” | 文案与行为一致（[FloatingWindowControls.tsx:32](../frontend/src/v2/components/desktop/FloatingWindowControls.tsx#L32)、[80](../frontend/src/v2/components/desktop/FloatingWindowControls.tsx#L80)），问题不是文案撒谎，而是**应用没有任何常规退出路径**，且用户不知道关闭只是隐藏 | A3 的修法是“给出口 + 让关闭语义可选择”，不是改一行文案 |

### 1.3 新增发现（审查报告未覆盖）

| # | 发现 | 证据 | 为什么重要 |
|---|---|---|---|
| N1 | **删除是“本地先删 + 静默吞错”** | [notesExtensionStore.ts:404](../frontend/src/v2/stores/notesExtensionStore.ts#L404-L414)、[uiStore.ts:430](../frontend/src/v2/stores/uiStore.ts#L430-L493) 先改本地 store，再 `void api...( ).catch(() => {})` | 不只是“不能撤销”，而是删除可能没落库却已从界面消失；下次水合又“复活”，或反过来永久丢失。WP-04 必须同时修一致性与撤销 |
| N2 | **文档基线与仓库实际脱节** | [PROJECT_STANDARDS.md:5](../docs/PROJECT_STANDARDS.md#L5)、[13](../docs/PROJECT_STANDARDS.md#L13-L15)、[106](../docs/PROJECT_STANDARDS.md#L106)、[147](../docs/PROJECT_STANDARDS.md#L147) 引用的 `UNIFIED_REDESIGN_PLAN.md`、`NEXUS_UI_REBASELINE.md`、`docs/design/`、`docs/evidence/`、`frontend/src/study-ui/` 均不存在；[v2-build-contract.test.mjs:69](../frontend/scripts/v2-build-contract.test.mjs#L69-L72) 明确断言 `study-ui` 已删除 | 施工者按规范找不到基线，会各自猜；WP-00 必须先校准，否则后续文档改动互相冲突 |
| N3 | **`/system/info` 不含版本、PID、日志路径** | [system.py:22](../app/web/routers/system.py#L22-L30) | 用户报障时无法确认版本/数据目录；“检查更新”“关于”“看护”都缺这个地基 |
| N4 | **窗口偏好已经有一条持久化通道** | `workspace/layouts` + `DESKTOP_PREFS_LAYOUT_KEY`（[uiStore.ts:246](../frontend/src/v2/stores/uiStore.ts#L246-L274)、[workspaceHydrator.ts:152](../frontend/src/v2/lib/workspaceHydrator.ts#L152-L161)） | 侧栏折叠、主题、阅读偏好不必新造存储；窗口几何仍应走 Rust 侧（见 WP-03） |

### 1.4 评分复核（维持审查结论，微调一项）

| 维度 | 复核分 | 与审查差异 | 理由 |
|---|---|---|---|
| 系统集成（菜单/文件关联/更新/自启） | 1.5/5 | — | 仍只有托盘 3 项与一个全局键 |
| 窗口与应用状态 | 2/5 | — | 固定尺寸/居中/每次 `/`；偏好持久化有，但窗口没有 |
| 检索与命令 | 2.5/5 | +0.5 | 已有标题级 `/sources?q=` 与 `/galaxy/search`，但正文与跨对象仍缺 |
| 捕获与导入 | 3/5 | — | 四种导入方式在；`videoSubtitle`/目录选择器/监听目录未接线 |
| 写作手感 | 2.5/5 | — | split/preview 已有，快捷键与列表续行缺 |
| 阅读与标注 | 3.5/5 | — | 文本锚点回跳完整；PDF 原件仍不可标 |
| 空间编排 | 3/5 | — | 自动布局可用；多选/分组/对齐缺 |
| 视觉与排版 | 3/5 | — | 字体未打包、中文衬线靠系统回退 |
| 信任与可靠性 | 2/5 | — | 无撤销/回收站，无联合备份，后台不可见 |
| 独有深度（AI/星图/复习/报告） | 4.5/5 | — | 仍是最强项，且 `/review` 是孤儿路由（[V2App.tsx:97](../frontend/src/v2/app/V2App.tsx#L97)） |

---

## 2. 目标、边界与“完成”的定义

### 2.1 用户可感知的目标（按优先级）

1. **能进能出**：双击图标进入上次位置；关闭/退出符合预期；不残留后台进程。
2. **找得到**：任何资料正文、笔记、划线、白板、空间，一次搜索直达原文位置。
3. **删了能找回**：删除有撤销，30 天内可从回收站恢复。
4. **崩了看得见**：服务异常有状态、有重启、有日志入口；数据有联合备份与可验证的恢复。
5. **写得顺**：Markdown 快捷键、列表续行、保存状态、粘贴链接；不打断中文输入法。
6. **摆得开**：白板可多选、分组、对齐；星图/白板/随记墙能互相跳转并说清分工。

### 2.2 非目标（本方案明确不做）

- 不把 textarea 重写成块编辑器；不改 `[[双链]]`、`#标签#`、字符锚点到别的数据模型。
- 不把白板改成通用画布/设计工具；不引入协同编辑与服务端账号。
- 不做 Cosmos 式以图搜图、商店、云端同步。
- 不做“自动把旧库迁到新 schema”；一切迁移只做**加列/加表**，且只在临时库测试。
- 不引入 CJK Web 字体包（体积不可接受），只补系统字体栈与可选拉丁子集。

### 2.3 “完成”的定义

每个 WP 的完成必须同时具备：
1. 用户可完成的纵向流程（不是“按钮出现”）；
2. 本文列出的自动验证命令**实际执行通过**（不接受“应该能过”）；
3. 手工验收路径逐条走通，并记录环境与结果；
4. 失败/空/加载/降级四种状态都有明确界面；
5. 没有把未做的部分用“后续优化”掩盖。

---

## 3. 总体技术策略

### 3.1 四层改动边界

| 层 | 位置 | 本方案会动什么 | 不会动什么 |
|---|---|---|---|
| 桌面壳 | `src-tauri/` | 菜单、退出、窗口状态、Sidecar 看护、备份恢复编排、外部文件暂存、更新 | 现有 Sidecar 握手协议、Job Object、拆窗 label 规则 |
| 后端 | `app/` | `/search`、`/trash`、`/system/backup`、`/system/info` 扩展、空间/笔记事务性写入 | `/api/v1` 既有路径、`ok/data/error` 包结构、既有状态码 |
| 前端 | `frontend/src/v2/` | 命令注册表、搜索页、回收站、设置 IA、侧栏、编辑器快捷键、白板原语 | 现有路由与 deep-link 参数、`[[`/`#tag#` 解析、动画语汇 |
| 文档 | `docs/` | 基线校准、术语表、用户指南补节 | 不重写历史审查记录 |

### 3.2 三个“单一事实源”

1. **命令**：`frontend/src/v2/app/commands.ts` 是唯一命令清单；菜单、命令面板、快捷键表、帮助页都由它生成。Rust 只负责 macOS 原生菜单的展示与事件回传，不复制业务逻辑。
2. **状态归属**：窗口几何/最大化/显示器归 Rust；业务数据归 SQLite；瞬时 UI（搜索词、最近命令、草稿）归 `localStorage`/`sessionStorage`。禁止三处各存一份。
3. **术语**：`docs/TERMINOLOGY.md`（WP-07 新建）是用户可见文案的唯一词表；代码标识不跟着改。

### 3.3 契约不变量（每个 WP 都要过）

- `/api/v1` 路径、HTTP 状态码、`X-KnowNexus-Token`、`ok/data/error` 响应包不变；只做**新增字段/新增路由**。
- SQLite 迁移可重复执行；只加列、加表、加索引；测试只用临时库，不触碰 `data/`。
- `HashRouter` 深链参数（`version_id`、`chunk`、`start`、`end`、`snippet`、`thread`、`question`、`id`、`graph`）继续有效。
- 入口 JS < 500 KiB、CSS < 60 KiB；新路由必须独立懒加载 chunk（现有契约见 [v2-build-contract.test.mjs:32](../frontend/scripts/v2-build-contract.test.mjs#L32-L67)）。
- 前端 `strict`、零 `any`、零 `@ts-ignore`。

### 3.4 每批的验证门禁

```powershell
# 前端（frontend/）
npx tsc -b --pretty false
npm run build
npm run build:desktop
npm run test:v2

# 桌面壳（src-tauri/）
cargo check --all-targets
cargo test --lib

# 后端（仓库根目录，按改动选择）
uv run python -m unittest tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
uv run python -m unittest tests.test_web_api tests.test_annotations tests.test_source_backup -v
```

新增测试文件在对应 WP 中列出；`npm run build` 会重写 `app/web/static/app/`，`npm run build:desktop` 会重写 `src-tauri/dist/`，两者都是生成产物，按规范不手改。

---

## 4. 工作包总览

| WP | 名称 | 优先级 | 里程碑 | 规模 | 依赖 | 主要触点 |
|---|---|---|---|---|---|---|
| WP-00 | 文档基线与术语校准 | P0 | M0 | S（0.5–1 人日） | 用户拍板 Q8 | `docs/PROJECT_STANDARDS.md`、`docs/STUDIO_UI_REFACTOR_PLAN.md` |
| WP-01 | 应用出口与关闭语义 | P0 | M1 | S（1–2） | Q1 | `src-tauri/src/lib.rs`、`tray.rs`、`commands.rs`、`FloatingWindowControls.tsx` |
| WP-02 | 应用菜单与命令中枢 | P0 | M1 | M（4–6） | WP-01、Q2 | `src-tauri/src/menu.rs`（新建）、`app/commands.ts`（新建）、`AppShell.tsx` |
| WP-03 | 窗口状态与上次页面 | P0 | M1 | S（1–2） | — | `src-tauri/src/window.rs`、`window-state` 插件、`V2App.tsx` |
| WP-04 | 删除撤销与回收站 | P0 | M1 | M（4–6） | — | 迁移、`workspace_repo.py`、`annotation_repo.py`、`Toaster.tsx`、`NotesStudioPage.tsx` |
| WP-05 | Sidecar 看护与状态可见 | P0 | M1 | M（3–5） | — | `sidecar.rs`、`system.py`、`api.ts`、`TaskTray.tsx` |
| WP-06 | 联合备份与恢复入口 | P0 | M1 | M（4–6） | WP-05 | `source_backup.py`、`system.py`、`SettingsPage.tsx`、`commands.rs` |
| WP-07 | 对标代号与文案清理 | P0 | M1 | S（0.5–1） | — | `ShortcutSheet.tsx`、`DesktopSidebar.tsx`、`HomePage.tsx` |
| WP-08 | 统一检索服务与 `/search` | P0 | M2 | M（5–8） | — | `app/services/search.py`（新建）、`app/web/routers/search.py`（新建） |
| WP-09 | 搜索界面与命令面板 | P0 | M2 | M（4–6） | WP-08、WP-02 | `SearchPage.tsx`（新建）、`CommandPalette.tsx`、`HomePage.tsx` |
| WP-10 | 列表服务端化与计数 | P1 | M2 | M（3–5） | WP-08 | `queries.ts`、`LibraryPage.tsx`、`sources.py` |
| WP-11 | 编辑器手感 | P1 | M3 | M（3–5） | — | `markdownEdit.ts`（新建）、`NotesStudioPage.tsx` |
| WP-12 | 捕获与导入接线 | P1 | M3 | S–M（2–3） | WP-03 | `QuickCapturePage.tsx`、`ImportDialog.tsx`、`desktopBridge.ts` |
| WP-13 | 侧栏数据驱动 | P1 | M3 | M（4–6） | WP-04、WP-14 | `DesktopSidebar.tsx`、`uiStore.ts`、`workspace.py` |
| WP-14 | 复习入口与首启引导 | P1 | M3 | S（1–2） | Q2 | `V2App.tsx`、`DesktopSidebar.tsx`、`AppShell.tsx` |
| WP-15 | 白板编排原语 | P1 | M4 | L（6–10） | — | `RelationGraphCanvas.tsx`、`boardStore.ts` |
| WP-16 | 三视图叙事 | P1 | M4 | S（1–2） | WP-15 | `GalaxyPage.tsx`、`KnowledgePage.tsx`、`LibraryPage.tsx` |
| WP-17 | PDF 原件标注 | P2 | M4 | L（10–15） | Q5 | `PdfOriginalViewer.tsx`、`DocumentPane.tsx`、新表 |
| WP-18 | 字体与排版 | P2 | M5 | S–M（2–3） | Q6 | `globals.css`、`frontend/src/assets/`（可选） |
| WP-19 | 设置 IA 与关于 | P1 | M5 | S–M（2–3） | WP-05/06、WP-02 | `SettingsPage.tsx` |
| WP-20 | 文件关联、深链、最近文档 | P2 | M5 | M（4–7） | Q7 | `tauri.conf.json`、`lib.rs`、`commands.rs`、`AppShell.tsx` |
| WP-21 | 自动更新 | P2 | M5 | M（3–5） | Q9 | `Cargo.toml`、`tauri.conf.json`、CI |
| WP-22 | 性能/包体与发布守护 | 横切 | M1–M5 | S（持续） | — | `v2-build-contract.test.mjs`、`vite.config.ts` |

规模是规划用的量级（S ≤ 2 人日，M 3–6，L ≥ 6），不是承诺；每批开始前用实际触摸文件数复核。

---

## 5. 里程碑与批次

> 审查把“全文检索”列为 P0。本方案把它放进紧随 M1 的 M2，而不是塞进 M1：M1 已包含一次 schema 变更（软删除）与 Sidecar 看护，检索要读同一批数据，串行可避免同一批回归跑两遍；M2 仍排在所有体验优化之前，优先级不变。

### M0 · 校准（0.5–1 人日）

- 包含：WP-00。
- 产出：文档引用一致；术语表初稿；本方案在 `PROJECT_STANDARDS.md` 中被登记为“实施计划”（不改产品要求）。
- 出口：`rg` 无死链；你确认 Q8。

### M1 · 可信桌面（17–28 人日）

- 包含：WP-01、WP-02、WP-03、WP-04、WP-05、WP-06、WP-07。
- 目标：能退出、能找回、崩了可见、有备份、菜单可达、窗口像应用。
- 出口演示（15 分钟）：
  1. 关闭窗口 → 按设置退出或驻留；托盘/Ctrl+Q 都能退出；任务管理器无残留 Python。
  2. 重启 → 回到上次文档、窗口位置/大小/最大化保持。
  3. 删除一条随记 → toast 撤销 → 再删 → 回收站恢复 → 清空需二次确认。
  4. 任务管理器结束 Python → 2 秒内出现“服务已停止”，自动重启一次；手动“重启服务”可用；“查看日志”打开目录。
  5. 设置 → 创建备份 → 校验通过 → 在**隔离数据目录**启动的应用中恢复（不碰真实库）。
  6. 菜单/快捷键表/命令面板三处动作一致；UI 中不再出现对标产品代号。
- 回滚点：M1 的 schema 变更只有加列；回退代码即可，数据不受影响（软删除列留在库中不影响旧代码）。

### M2 · 找得到（12–19 人日）

- 包含：WP-08、WP-09、WP-10。
- 目标：一次搜索覆盖资料正文/笔记/划线/白板/空间；结果可深链回原文高亮。
- 出口演示（10 分钟）：
  1. 搜一个只出现在 PDF 正文里的中文词 → 结果页 → 点击 → 阅读器定位并高亮。
  2. 搜一个笔记里的词 → 打开笔记并定位。
  3. 搜一个划线批注 → 跳回原文锚点。
  4. 命令面板输入同样词 → 出 8 条 + “查看全部”。
  5. 2000 份合成资料下，首屏与搜索 P95 < 300ms（本地）。
- 回滚点：`/search` 是新增路由；前端可暂时隐藏入口，不影响旧路径。

### M3 · 写得顺、找得到入口（10–16 人日）

- 包含：WP-11、WP-12、WP-13、WP-14。
- 目标：编辑快捷键与保存状态、捕获支持空间与草稿、导入支持视频与目录选择、侧栏可改造、复习可达、首启有引导。
- 出口演示：中文输入法下用 `Ctrl+B`/列表续行/`Tab` 缩进写一段；快速捕获带 `@空间` 并重启后草稿还在；目录导入用系统选择器；侧栏改名/排序后重启仍在；新用户 3 步进入复习。

### M4 · 摆得开、读得深（17–27 人日）

- 包含：WP-15、WP-16、WP-17。
- 目标：白板多选/分组/对齐/撤销；三视图互跳；PDF 文本层可标。
- 出口演示：20 张卡片的编排/分组/对齐/撤销/保存刷新一致；星图→白板→原文三跳；带文本层 PDF 划词标注后重开仍在，扫描件有明确提示。

### M5 · 住进系统（10–18 人日）

- 包含：WP-18、WP-19、WP-20、WP-21、WP-22。
- 目标：字体与关于页、文件关联/深链、自动更新、发布守护。
- 出口演示：安装包双击 PDF/MD 进入应用；`knownexus://` 深链；更新通道从 0.1.0 升到 0.1.1 且签名校验失败会拒绝。

---

## 6. 工作包详规

> 每个 WP 的“触点”只列主要文件；实施时以实际 `rg` 结果为准。所有新增 API 都遵循 `ok/data/error` 包结构。

### WP-00 · 文档基线与术语校准

**现状**
- [PROJECT_STANDARDS.md:5](../docs/PROJECT_STANDARDS.md#L5) 把“统一重构方案”作为唯一产品依据，但 `docs/UNIFIED_REDESIGN_PLAN.md` 不存在。
- [PROJECT_STANDARDS.md:106](../docs/PROJECT_STANDARDS.md#L106) 指定 `NEXUS_UI_REBASELINE.md` 为视觉基线，文件不存在；实际界面是“温暖私人书房”体系。
- [PROJECT_STANDARDS.md:147](../docs/PROJECT_STANDARDS.md#L147) 仍称 `docs/USER_GUIDE.md` 由 `frontend/src/study-ui/components/ProductGuide.tsx` 打包，但 `study-ui` 已被删除并由测试断言（[v2-build-contract.test.mjs:69](../frontend/scripts/v2-build-contract.test.mjs#L69-L72)）。
- [DESKTOP_UI_DESIGN.md:11](../docs/DESKTOP_UI_DESIGN.md#L11-L18) 的图稿指向 `C:/Users/LOVE1/.gemini/...` 外部绝对路径，换机即失效。

**目标**：任何施工者打开 `docs/` 能明确回答“产品要求看哪份、视觉基线看哪份、进度记在哪、验证怎么做”，不再遇到死链。

**方案（推荐 B，需你选）**
- A：从历史恢复 `UNIFIED_REDESIGN_PLAN.md` 与 `NEXUS_UI_REBASELINE.md`，保持规范原文。成本取决于历史文件是否还在。
- **B（推荐）**：改引用，不补造内容：把规范中的死链替换为[温暖私人书房重构方案](STUDIO_UI_REFACTOR_PLAN.md)（已实现部分）+ 本文（实施计划）+ [维护手册](MAINTENANCE.md)（架构/排障）；删除 `study-ui` 段落；在 `DESKTOP_UI_DESIGN.md` 顶部标注“概念稿，非验收基线”；新建 `docs/TERMINOLOGY.md`。
- C：把旧文档整体归档到 `docs/archive/`，只留一份新规范。动作最大，不建议在 M0 做。

**触点**：[PROJECT_STANDARDS.md](../docs/PROJECT_STANDARDS.md)、[STUDIO_UI_REFACTOR_PLAN.md](../docs/STUDIO_UI_REFACTOR_PLAN.md)、[DESKTOP_UI_DESIGN.md](../docs/DESKTOP_UI_DESIGN.md)、[README.md](../README.md)、新建 `docs/TERMINOLOGY.md`。

**验收**
- `rg -n "UNIFIED_REDESIGN_PLAN|NEXUS_UI_REBASELINE|study-ui|docs/design|docs/evidence" docs README.md` 的每一处命中都有解释（保留为历史说明或已替换）。
- Markdown 相对链接全部可解析（可用编辑器链接检查或脚本）。
- `git diff --check` 通过。

**风险/回滚**：规范变更需你明确授权；本 WP 只改引用与标注，不改产品要求，回滚为 `git revert` 单提交。

---

### WP-01 · 应用出口与关闭语义

**现状**
- 主窗口关闭被拦截为隐藏：[lib.rs:32](../src-tauri/src/lib.rs#L32-L39) `prevent_close()` + `hide()`；Alt+F4 同路径。
- 托盘只有 3 项：[tray.rs:9](../src-tauri/src/tray.rs#L9-L19)（打开/快速捕获/退出）；Windows 没有应用菜单，也没有 `Ctrl+Q`。
- 自绘关闭按钮的 tooltip 是“最小化到系统托盘”，点击调用 `window.close()`（[FloatingWindowControls.tsx:80](../frontend/src/v2/components/desktop/FloatingWindowControls.tsx#L80-L87)），用户无法从界面判断如何真正退出。

**目标**
- 任何窗口状态下，用户能在 ≤ 2 次操作内退出，且退出后无残留 Sidecar 进程。
- 关闭行为可配置：`quit`（默认）或 `tray`；首次选择有解释，之后不再打扰。
- 托盘与菜单都能退出；`Ctrl+Q`/`Cmd+Q` 始终退出。

**方案**
1. Rust 增加 `preferences.rs`：`AppPreferences { close_action: "quit"|"tray" }`，存 `app_config_dir/preferences.json`；启动时读取，缺失用 `quit`。
2. `lib.rs` 的 `CloseRequested` 改为读偏好：`quit` → 先 `hide()` 窗口，再在后台线程 `sidecar.shutdown()` 后 `app.exit(0)`（避免 12 秒退出等待冻结界面）；`tray` → `prevent_close()` + `hide()`。切换为 `tray` 时在设置页显示一次说明（“关闭后仍在后台，`Ctrl+Shift+N` 可用”），不在关闭瞬间弹窗打断。
3. 新命令：`get_app_preferences`、`set_close_action`、`quit_app`；`quit_app` 统一走 shutdown + exit，避免多入口各写一遍。
4. 托盘菜单扩为：打开主工作台 / 快速捕获（显示实际快捷键）/ 设置 / 分隔 / 退出（备份项由 WP-06 追加）；退出项调用 `quit_app`。
5. 前端：`FloatingWindowControls` 关闭按钮 tooltip 按偏好显示“关闭并退出”或“隐藏到托盘”；设置页“启动与关闭”一节可切换；切换立即写 Rust 偏好。
6. `RunEvent::ExitRequested` 兜底：确保 `sidecar_for_exit.shutdown()` 只执行一次（现有 `shutdown` 已幂等，无需改）。

**触点**：[lib.rs](../src-tauri/src/lib.rs)、[tray.rs](../src-tauri/src/tray.rs)、[commands.rs](../src-tauri/src/commands.rs)、[FloatingWindowControls.tsx](../frontend/src/v2/components/desktop/FloatingWindowControls.tsx)、[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)、[desktopBridge.ts](../frontend/src/v2/lib/desktopBridge.ts)。

**验收**
- Rust 单测：偏好文件缺失/损坏/未知值 → 默认 `quit`；`quit_app` 幂等。
- 手工 6 条：默认 quit、切 tray 后关闭、切回 quit、托盘退出、Ctrl+Q、Alt+F4；每次用任务管理器确认 `python.exe`/`knownexus-sidecar.exe` 已退出。
- `cargo check --all-targets`、`cargo test --lib`、`tsc`。

**风险/回滚**：退出时 Sidecar 正在写库 → 复用现有 `shutdown()`（HTTP shutdown + stdin EOF + 12s 等待 + Job Object）；若出现退出卡顿，回退为 `tray` 默认并保留显式退出入口。

---

### WP-02 · 应用菜单与命令中枢

**现状**
- Builder 上没有 `.menu()`（[lib.rs:17](../src-tauri/src/lib.rs#L17-L31)），macOS 只有 Tauri 默认菜单；Windows 无边框窗口没有菜单栏。
- 快捷键散落在 [AppShell.tsx:96](../frontend/src/v2/app/AppShell.tsx#L96-L189)（`Ctrl+K/U/\`、`g` 和弦、`?`），与 [ShortcutSheet.tsx:5](../frontend/src/v2/app/ShortcutSheet.tsx#L5-L39) 手写清单各维护一份，已经出现描述与实现不一致的风险。
- 命令面板只有 3 个动作 + 跳转（[CommandPalette.tsx:72](../frontend/src/v2/app/CommandPalette.tsx#L72-L110)）。

**目标**
- macOS 有原生菜单栏，Windows/Linux 有无边框风格的自绘菜单（`Alt` 呼出）。
- 菜单、快捷键、命令面板、`?` 速查表、帮助页共享同一份命令定义；新增命令只改一处。
- 菜单项包含：文件/编辑/视图/转到/帮助；退出、查找、设置、备份、重启服务、日志目录、关于都有落点。

**方案**
1. 新建 `frontend/src/v2/app/commands.ts`：
   ```ts
   export type CommandId =
     | "app.newNote" | "app.import" | "app.search" | "app.settings"
     | "app.quit" | "app.closeWindow" | "app.backup" | "app.restartSidecar"
     | "view.toggleSidebar" | "view.zen" | "view.theme"
     | "go.home" | "go.library" | "go.notes" | "go.knowledge" | "go.galaxy"
     | "go.review" | "go.report" | "help.shortcuts" | "help.guide" | "help.logs" | "help.about";
   export type CommandDef = {
     id: CommandId;
     label: string;
     group: "文件" | "编辑" | "视图" | "转到" | "帮助" | "应用";
     shortcut?: string;          // 展示用，例如 "Ctrl+K"
     accelerator?: string;       // 注册用，例如 "CmdOrCtrl+K"
     when?: (ctx: { pathname: string }) => boolean;
     run: (ctx: CommandContext) => void | Promise<void>;
   };
   export const COMMANDS: CommandDef[] = [...];
   ```
2. `useGlobalCommands()` 统一绑定 keydown（替换 `AppShell` 内散落逻辑），处理 `mod+` 与 `g` 和弦；`isTypingTarget` 时只保留 `mod+K`、`mod+S` 等显式命令。
3. macOS：新建 `src-tauri/src/menu.rs`，用 `MenuBuilder`/`SubmenuBuilder` 构建菜单，`on_menu_event` 只 `emit("knownexus://menu", id)`；前端 `listen` 后 `COMMANDS.find(id)?.run()`。
4. Windows/Linux：新建 `AppMenuBar.tsx`（仅 Tauri 非 macOS 渲染）：`Alt` 激活、左右切换菜单、上下选择、`Enter` 执行、`Esc` 关闭；菜单项来自 `COMMANDS`；不依赖系统菜单，避免无边框窗口的不确定性。
5. `ShortcutSheet` 改为从 `COMMANDS` 过滤 `shortcut` 生成；`?` 打开同一份数据。
6. 冲突校验：`commands.test.mjs` 断言 id 唯一、accelerator 不重复、每个命令有 label/run；并解析 `menu.rs` 的命令 id 字面量，断言两边集合一致（防止菜单项漂移）。
7. 设置页“键盘”一节展示所有快捷键，标注“被系统占用”的注册失败项（Rust 侧把 `register_default_shortcuts` 的失败结果通过事件告知前端；当前失败只有 `eprintln`，见 [shortcut.rs:9](../src-tauri/src/shortcut.rs#L9-L15)）。

**菜单结构（建议）**

| 菜单 | 项 |
|---|---|
| 文件 | 新建笔记 `Ctrl+N` / 放入资料 `Ctrl+U` / 关闭窗口 `Ctrl+W` / 退出 `Ctrl+Q` |
| 编辑 | 撤销 / 重做 / 剪切 / 复制 / 粘贴 / 全选（交给系统）/ 查找 `Ctrl+F`（进搜索页） |
| 视图 | 侧栏 `Ctrl+\` / 专注模式 / 主题切换 / 刷新 |
| 转到 | 首页 / 书架 / 笔记 / 线索白板 / 概念星图 / 复习 / 统计 |
| 帮助 | 快捷键 `?` / 使用指南 / 打开日志目录 / 关于 / 检查更新（WP-21 后启用） |

**触点**：[lib.rs](../src-tauri/src/lib.rs)、新建 `src-tauri/src/menu.rs`、[shortcut.rs](../src-tauri/src/shortcut.rs)、新建 `frontend/src/v2/app/commands.ts`、[AppShell.tsx](../frontend/src/v2/app/AppShell.tsx)、[ShortcutSheet.tsx](../frontend/src/v2/app/ShortcutSheet.tsx)、[CommandPalette.tsx](../frontend/src/v2/app/CommandPalette.tsx)、新建 `AppMenuBar.tsx`。

**验收**
- macOS 菜单 20 项逐一点击有效；Windows `Alt` 打开菜单并可用键盘完成“新建笔记/搜索/设置/退出”。
- `?` 表与菜单/命令面板一致；`commands.test.mjs` 通过。
- `cargo check --all-targets`、`tsc`、`test:v2`。

**风险/回滚**：Windows 原生菜单在 `decorations(false)` 下表现不可靠，因此**不用**系统菜单，改用自绘；macOS 原生菜单在 dev 与打包各验证一次。回滚只需移除 `menu.rs` 与 `AppMenuBar`，快捷键逻辑保留。

---

### WP-03 · 窗口状态与上次页面

**现状**
- 主窗固定 `1360×860` + `center()`（[window.rs:106](../src-tauri/src/window.rs#L106-L108)），每次启动都是同一个位置。
- 拆窗固定 `1120×760` + `center()`（[window.rs:266](../src-tauri/src/window.rs#L266-L272)），不记忆几何；标题静态，同路由复用同一 label。
- 路由每次从 `/` 开始（[V2App.tsx:90](../frontend/src/v2/app/V2App.tsx#L90)），不恢复上次文档。

**目标**
- 主窗与拆窗的大小/位置/最大化在重启后保持；换显示器不越界。
- 重启回到上次页面（文档/笔记/白板/星图），`/quick-capture` 除外。
- 拆窗标题反映当前文档，而不是永远“脉络 KnowNexus”。

**方案**
1. 窗口几何：优先引入 `tauri-plugin-window-state`（官方，v2），`StateFlags::all()`，在 `setup` 中先注册插件再创建窗口；**移除无条件 `center()`**，仅在无存档时居中（否则恢复位置会被覆盖）；`quick-capture` label 加入排除列表（不持久化、不恢复）。若插件与 `data_directory`/`center()` 冲突，退回 80 行自研：`window-state.json` 存 `{label: {x,y,w,h,maximized,monitor}}`，`on_window_event` 的 `Moved/Resized` 去抖 300ms 保存，启动时校验屏幕工作区后恢复。
2. 上次路由：新建 `frontend/src/v2/lib/lastRoute.ts`：
   ```ts
   export function resolveInitialRoute(saved: string | null, current: string): string;
   ```
   规则：仅在 `current === "/"` 时恢复；拒绝 `/quick-capture`、`/materials`、`//`、非 `/` 开头；恢复后在 `NotFoundView` 出现时回退 `/`。`V2App` 挂载时调用一次 `navigate(route, { replace: true })`。
3. 持久化：`localStorage["nexus-v2:last-route"]`，`AppShell` 的 `location` 变化时写入（去抖 200ms），排除 quick-capture。
4. 标题：`desktopBridge.window.setTitle(title)`（`__TAURI__.window.getCurrentWindow().setTitle` 已在全局 API 中）；`WorkspacePage` 在文档标题确定后调用；拆窗创建后由子窗口自己设置。
5. 拆窗 label 已有稳定哈希（[window.rs:277](../src-tauri/src/window.rs#L277-L317)），无需改；补一个 `label` 回传，便于几何存储。

**触点**：[window.rs](../src-tauri/src/window.rs)、[lib.rs](../src-tauri/src/lib.rs)、[Cargo.toml](../src-tauri/Cargo.toml)、[V2App.tsx](../frontend/src/v2/app/V2App.tsx)、[AppShell.tsx](../frontend/src/v2/app/AppShell.tsx)、[desktopBridge.ts](../frontend/src/v2/lib/desktopBridge.ts)、新建 `lastRoute.ts`。

**验收**
- 手工：移动/缩放/最大化主窗 → 退出 → 重开位置一致；拆两个文档窗 → 重开一致；拔掉副屏后不越界。
- 单测：`resolveInitialRoute` 的 8 个用例（空/非法/quick-capture/正常/带 query）。
- `cargo check`、`tsc`、`test:v2`。

**风险/回滚**：插件升级与 Tauri 2.12 的兼容需真机验证；自研方案作为回退，不阻塞其他 M1 项。

---

### WP-04 · 删除撤销与回收站

**现状**
- 删除随记立即从 store 移除并只弹一条不可操作的 toast（[NotesStudioPage.tsx:790](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L790-L817)）；删除划线同样直接移除。
- store 先本地删、再 `workspaceDeleteNote(...).catch(() => {})`（[notesExtensionStore.ts:404](../frontend/src/v2/stores/notesExtensionStore.ts#L404-L414)），失败静默；下次水合可能“复活”或永久丢失。
- `standalone_notes`、`source_annotations`、`spaces` 都没有软删除列（[models.py:680](../app/memory/models.py#L680-L694)、[637](../app/memory/models.py#L637-L655)、[658](../app/memory/models.py#L658-L668)）；toast 固定 4.2 秒且无 action（[uiStore.ts:501](../frontend/src/v2/stores/uiStore.ts#L501-L507)、[Toaster.tsx:16](../frontend/src/v2/components/ui/Toaster.tsx#L16-L46)）。
- 资料/白板已有 `archived_at`（[database.py:63](../app/memory/database.py#L63-L65)），可作为回收站的一类，但入口藏在筛选里。

**目标**
- 删除即时但可撤销（toast 8 秒）；撤销失败有明确错误。
- 30 天内所有删除（随记/划线/空间/资料/白板）在 `/trash` 可见、可恢复；清空需二次确认。
- 所有列表、搜索、统计、复习、导出都排除已删内容。

**方案**
1. 迁移（`database.py` 的 `_ensure_column`，幂等）：
   ```sql
   ALTER TABLE standalone_notes ADD COLUMN deleted_at TIMESTAMP;
   ALTER TABLE source_annotations ADD COLUMN deleted_at TIMESTAMP;
   ALTER TABLE spaces ADD COLUMN deleted_at TIMESTAMP;
   CREATE INDEX IF NOT EXISTS idx_standalone_notes_active
     ON standalone_notes(pinned DESC, updated_at DESC) WHERE deleted_at IS NULL;
   ```
   资料/白板继续用 `archived_at`，在 `/trash` 中映射为 `source`/`graph` 类型。
2. 仓储层：`workspace_repo.py`、`annotation_repo.py` 增加 `soft_delete_*`、`restore_*`、`purge_*`、`list_deleted`；所有 `FROM standalone_notes`/`FROM source_annotations`/`FROM spaces` 的读取统一加 `deleted_at IS NULL`。用 `rg "FROM (standalone_notes|source_annotations|spaces)"` 做一次全量清单，逐条确认。
3. 现有 `DELETE /workspace/notes/{id}`、`DELETE /workspace/spaces/{id}`、`DELETE /sources/{id}/annotations/{id}` 的**路径与响应保持**，只把实现改为软删；回收站的读取/恢复/清空走新增 `/trash` 路由。
3. API（新增，不改语义）：
   ```
   GET    /api/v1/trash?limit=100&cursor=
   POST   /api/v1/trash/{type}/{id}/restore
   DELETE /api/v1/trash/{type}/{id}
   DELETE /api/v1/trash?confirm=true          # 清空
   POST   /api/v1/trash/purge-expired          # 启动后调用一次
   ```
   `type ∈ note|annotation|space|source|graph`；未知类型 400；不存在 404；恢复冲突（同名空间）返回 409 并说明。
4. 前端：
   - `ToastItem` 增加 `action?: { label: string; onClick: () => void | Promise<void> }` 与 `timeoutMs?: number`；`Toaster` 渲染按钮；`pushToast` 支持覆盖时长。
   - `NotesStudioPage` 的删除改为 `await removeStandaloneNoteAsync(id)`（新 action），成功后再清空选中；失败保留并报错。`removeAnnotation` 同理。
   - 删除成功后 `pushToast({ kind:"info", title:`已删除…`, action:{ label:"撤销", onClick: restore }, timeoutMs: 8000 })`。
   - 新建 `/trash` 页面（懒加载）：分组、恢复、彻底删除、清空；侧栏“更多”入口（WP-13 接入）。
   - 设置“存储”一节：保留天数（7/30/90/永不，默认 30）。
5. 清理：Sidecar 启动时执行一次 `purge_expired`（默认 30 天前）；前端不负责删数据。

**触点**：[models.py](../app/memory/models.py)、[database.py](../app/memory/database.py)、[workspace_repo.py](../app/memory/repos/workspace_repo.py)、[annotation_repo.py](../app/memory/repos/annotation_repo.py)、[workspace.py](../app/web/routers/workspace.py)、新建 `app/web/routers/trash.py`、[routers/__init__.py](../app/web/routers/__init__.py)、[notesExtensionStore.ts](../frontend/src/v2/stores/notesExtensionStore.ts)、[uiStore.ts](../frontend/src/v2/stores/uiStore.ts)、[Toaster.tsx](../frontend/src/v2/components/ui/Toaster.tsx)、[NotesStudioPage.tsx](../frontend/src/v2/features/notes/NotesStudioPage.tsx)、新建 `TrashPage.tsx`、[V2App.tsx](../frontend/src/v2/app/V2App.tsx)。

**验收**
- 新增 `tests/test_trash.py`（临时库）：删除→列表不出现→回收站出现→恢复→再出现；重复恢复幂等；跨类型拒绝；清空需 `confirm`；过期清理只删超期；搜索/统计不返回已删。
- 前端新增 `trash.test.mjs`：toast action 类型、保留期解析、分组排序纯函数。
- 手工：删随记→8 秒内撤销→再删→回收站恢复→清空确认；删除时断网（停 Sidecar）→ 报错且条目仍在。
- `uv run python -m unittest tests.test_trash tests.test_workspace_persistence -v`、`tsc`、`test:v2`。

**风险/回滚**：软删除列是加法，旧代码忽略即可；最大风险是漏加过滤条件，用“删除后跑搜索/统计/复习/导出”的集成用例兜底。

---

### WP-05 · Sidecar 看护与状态可见

**现状**
- Rust 只负责 start/shutdown（[sidecar.rs:119](../src-tauri/src/sidecar.rs#L119-L216)、[218](../src-tauri/src/sidecar.rs#L218-L267)），启动后不再监视子进程；Python 崩溃后窗口还在，所有请求静默失败。
- 前端无 health 轮询；`request()` 是无超时的裸 `fetch`（[api.ts:50](../frontend/src/api.ts#L50-L64)）。
- `/system/info` 只有 runtime/data_dir/database_path（[system.py:22](../app/web/routers/system.py#L22-L30)），没有版本、PID、日志路径。

**目标**
- Sidecar 退出/启动失败在 2 秒内出现在界面上；可手动重启；自动重启有上限与退避。
- 所有请求有超时；服务不可用时给一条统一、可操作的提示，而不是每个页面各报各的。
- 日志目录一键打开（现有 `reveal_path_in_file_manager` 已允许 `logs/`，见 [commands.rs:150](../src-tauri/src/commands.rs#L150-L162)）。

**方案**
1. Rust `monitor`：
   - `SidecarManager` 增加 `status: Mutex<SidecarStatus>`；`start()` 成功后起一个线程，每 800ms `child.try_wait()`。
   - 退出 → `emit("knownexus://sidecar-status", { state:"exited", code })`；若未手动停止且尝试次数 < 3，按 1s/2s/4s 退避重启，状态 `restarting(attempt)`；超过上限 → `failed`。
   - `restart_sidecar` 命令：`shutdown()` → `start()` → 返回新 `SidecarConnection` → emit `ready`。
   - 记录 `pid`、`started_at`、`port`；`get_sidecar_status` 返回。
2. 后端 `/system/info` 增：`app_version`（从 `importlib.metadata` 或常量）、`sidecar_pid`（`os.getpid()`）、`started_at`、`log_dir`（`resolve_log_dir()`）、`data_dir`、`db_bytes`。
3. 前端：
   - `api.ts` 的 `request()` 增加 30s `AbortController`；网络错误抛 `ApiUnavailableError`；`configureApiConnection` 支持热更新。
   - 新建 `useSidecarStatus`：监听事件 + 窗口可见时 15s 轮询 health；状态 `ready/reconnecting/failed`。
   - `TaskTray` 顶部或侧栏底部显示状态胶囊：仅异常时出现，含“重启服务”“查看日志”“复制诊断信息”。
   - 重启成功后 `configureApiConnection` + `queryClient.invalidateQueries()`；保留当前路由与表单草稿。
4. 日志：设置页与状态胶囊都能打开日志目录；日志尾部 50 行可复制（脱敏：去掉 token/API key 行）。

**触点**：[sidecar.rs](../src-tauri/src/sidecar.rs)、[commands.rs](../src-tauri/src/commands.rs)、[system.py](../app/web/routers/system.py)、[logging_config.py](../app/logging_config.py)、[api.ts](../frontend/src/api.ts)、新建 `useSidecarStatus.ts`、[TaskTray.tsx](../frontend/src/v2/app/TaskTray.tsx)、[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)。

**验收**
- 手工：任务管理器结束 Python → 2 秒内状态出现 → 自动重启一次 → 页面恢复；连续 kill 4 次 → 进入 `failed`，不再无限重启；手动重启成功。
- 断网/端口占用模拟：`KNOWNEXUS_SKIP_SIDECAR=1` 启动 → 界面显示“未连接”，操作有错误提示而非空白。
- Rust 单测：状态机 `disconnected→starting→ready→exited→restarting→failed`（另含 WP-06 的 `restoring` 抑制态）的转移与上限；`test_sidecar_auth` 保持通过。
- `cargo test --lib`、`uv run python -m unittest tests.test_sidecar_auth -v`、`tsc`。

**风险/回滚**：重启风暴用上限兜底；端口变化导致 token 失效用“重启后重新下发连接”解决；若自动重启干扰调试，可先用设置项关闭自动重启（保留手动）。

---

### WP-06 · 联合备份与恢复入口

**现状**
- 联合备份服务已存在：[source_backup.py:76](../app/services/source_backup.py#L76) `create_backup`（DB+原件+manifest+校验）、[197](../app/services/source_backup.py#L197) `restore_backup`，但只有 CLI（规范 §7.1 提到命令），没有 API/UI。
- 设置页只有“工作台状态包”JSON（不含原件与资料库），且恢复是导入合并，不是整库恢复。
- 数据只在一个 SQLite + `source_objects/`，没有备份入口意味着一次误操作/磁盘故障就不可逆。

**目标**
- 设置页一键创建联合备份，显示位置、大小、校验结果；可打开备份目录。
- 恢复必须显式、可回滚：先校验，再停服务、保留当前数据目录副本、替换、重启；失败自动回滚。
- 不自动对用户现有库做迁移或清理。

**方案**
1. 备份 API：
   ```
   POST /api/v1/system/backup        {label?} -> {id, path, created_at, database_bytes, object_count, manifest_sha256}
   GET  /api/v1/system/backups       -> [{id, path, created_at, size_bytes, verified_at}]
   POST /api/v1/system/backups/{id}/verify -> {ok, errors:[], checked_files}
   ```
   默认写入**独立于数据目录**的备份目录：Rust 启动 Sidecar 时设置 `KNOWNEXUS_BACKUP_DIR`（默认 `app_local_data_dir/backups`，开发态回退 `data/backups/`），`/system/info` 暴露该路径。这样恢复替换 `data_dir` 时不会把备份历史一起挪走。备份期间先 `PRAGMA wal_checkpoint`，再用 SQLite backup API 复制 DB；原件按 manifest 复制并记录散列。
2. 恢复（离线、暂存、可回滚）：备份与校验复用 Python 逻辑，目录替换由 Rust 编排，避免任何一侧在文件被占用时移动数据目录。
   - **准备阶段（Sidecar 内）**：`POST /api/v1/system/restore/prepare {backup_id}`：
     1) 校验 manifest 与文件散列；
     2) 检查磁盘空间（备份大小 × 1.2）；
     3) 把备份解包/复制到与 `data_dir` **同级**的 `.knownexus-restore-<ts>/`（不能放在 `data_dir` 内，否则替换时会被一起移动）；
     4) 返回 `{staging, bytes, files}`；准备期间用 `GET /system/restore/status` 轮询进度。
   - **替换阶段（Rust）**：`restore_backup(backup_id)`：
     1) 调用 prepare 并等待完成；
     2) 置 `restoring` 标志，抑制 WP-05 的自动重启；
     3) `sidecar.shutdown()`，等待进程退出（此时 DB 与日志句柄已释放）；
     4) `data_dir` → `data.pre-restore-<ts>`；
     5) `.knownexus-restore-<ts>` → `data_dir`；
     6) `sidecar.start()`，清除 `restoring`，emit `knownexus://restore-finished {ok}`。
   - 失败处理：删除半成品；若第 5 步失败，把 `data.pre-restore-*` 改回 `data_dir`；重启 Sidecar；返回可读错误。
   - 启动自检：发现 `.restore.pending` 时，若 `data_dir` 缺失且存在 `data.pre-restore-*` 则回滚，否则清理 staging；绝不带着半套数据启动。
   - 恢复命令在后台线程执行，前端显示阶段进度并禁用重复触发；窗口在恢复期间只显示进度，不响应业务操作。
3. 前端：设置“数据与备份”分节：数据目录、DB 大小、原件数量、最近备份列表、创建/校验/恢复/打开目录；恢复需输入“恢复”或二次确认，并提示会关闭窗口。
4. 进度：准备阶段由 Sidecar 的 `restore/status` 提供 `{phase, bytes_done, bytes_total}`，Rust 转发 `knownexus://backup-progress`；不做假进度。

**触点**：[source_backup.py](../app/services/source_backup.py)、[system.py](../app/web/routers/system.py)、[sidecar.rs](../src-tauri/src/sidecar.rs)（注入 `KNOWNEXUS_BACKUP_DIR`）、[commands.rs](../src-tauri/src/commands.rs)、[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)、[api.ts](../frontend/src/api.ts)、[.gitignore](../.gitignore)（开发态 `data/backups/`）。

**验收**
- 扩展 `tests/test_source_backup.py`：含原件/无原件、DB 完整性、manifest 被篡改时 verify 失败、恢复到临时目录后逐表计数一致。
- 新增 `tests/test_backup_api.py`：API 契约、路径不在数据目录外、重复备份 id 唯一。
- 手工：创建 → 校验 → 在临时数据目录恢复（用独立 `KNOWNEXUS_DATA_DIR` 启动验证）→ 原库未被修改；模拟复制失败 → 回滚成功。
- `uv run python -m unittest tests.test_source_backup tests.test_backup_api -v`、`cargo test --lib`。

**风险/回滚**：恢复是唯一“破坏性”操作，必须默认关闭入口直到校验通过；M1 先交付“创建+校验+打开目录”，恢复可在 M1 末尾或 M2 开头启用（拆成两个提交）。

---

### WP-07 · 对标代号与文案清理

**现状**
- 用户可见文案里出现对标产品名与内部隐喻：[ShortcutSheet.tsx:19](../frontend/src/v2/app/ShortcutSheet.tsx#L19-L35)（“Bear 三栏”“Capacities 实时双链”“LiquidText 式”）、[DesktopSidebar.tsx:49](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L49-L52)（“侦探线索网”“重逢漫游”）、[HomePage.tsx:218](../frontend/src/v2/features/home/HomePage.tsx#L218)（“刑侦线索白板”）。
- 快捷键表里有当前不存在的功能描述，用户按表操作会失败。

**目标**：用户界面只出现产品自身概念；对标只留在内部文档；快捷键表逐条对应可用行为。

**方案**
1. 新建 `docs/TERMINOLOGY.md`：
   | 概念 | 用户词 | 不用 |
   |---|---|---|
   | 资料 | 资料 / 书架 | 材料、文档库（混用） |
   | 摘录 | 划线 / 摘录 | 高亮块 |
   | 随记 | 随记 / 笔记 | 便签 |
   | 空间 | 专题空间 | 收藏夹、文件夹 |
   | 白板 | 线索白板 | 侦探板、看板 |
   | 星图 | 概念星图 | 银河、星系 |
   | 伴读 | 伴读 | 问答机器人 |
   | 复习 | 复习 | 测验、考试 |
2. 替换清单（`rg` 驱动）：`Bear|Capacities|LiquidText|Heptabase|Kinopio|Cosmos|mymind|Things 3|Craft` 与 `侦探|刑侦|重逢漫游`。注释中的对标说明可保留，但需以“内部设计参考”标明。
3. 快捷键表改为由 `COMMANDS` 生成（依赖 WP-02）；删除未实现项；`g` 和弦与实际路由表一致。
4. 检查 `aria-label`/`title`/toast/空态/错误文案，统一“你/你的”与术语。

**触点**：[ShortcutSheet.tsx](../frontend/src/v2/app/ShortcutSheet.tsx)、[DesktopSidebar.tsx](../frontend/src/v2/components/desktop/DesktopSidebar.tsx)、[HomePage.tsx](../frontend/src/v2/features/home/HomePage.tsx)、[CommandPalette.tsx](../frontend/src/v2/app/CommandPalette.tsx)、[NotesStudioPage.tsx](../frontend/src/v2/features/notes/NotesStudioPage.tsx)、[KnowledgePage.tsx](../frontend/src/v2/features/knowledge/KnowledgePage.tsx)、新建 `docs/TERMINOLOGY.md`。

**验收**
- `rg -n "Bear|Capacities|LiquidText|Heptabase|Kinopio|Cosmos|mymind|侦探|刑侦|重逢" frontend/src/v2`：仅剩注释/内部说明，且每条有 `// 内部对标：` 前缀。
- 快捷键表逐条手工验证（能在界面上触发或明确标注“仅菜单”）。
- `tsc`、`test:v2`（注意 `v2-build-contract.test.mjs` 对 `未命名笔记` 等字符串有断言，替换时同步）。

**风险/回滚**：纯文案，风险低；但会触及测试字符串与用户肌肉记忆，一次性集中改，避免多次扰动。

---

### WP-08 · 统一检索服务与 `/search`

**现状**
- 资料列表只按标题/文件名过滤（[source_repo.py:210](../app/memory/repos/source_repo.py#L210-L220)）；正文索引 `source_index_fts` 存在但只服务 RAG（[database.py:192](../app/memory/database.py#L192-L211)、[source_index_repo.py:508](../app/memory/repos/source_index_repo.py#L508-L556)）。
- 前端首页/书架在客户端做子串匹配（[HomePage.tsx:144](../frontend/src/v2/features/home/HomePage.tsx#L144-L228)、[LibraryPage.tsx:234](../frontend/src/v2/features/library/LibraryPage.tsx#L234-L245)）。
- 无 `/search` 路由（见 `app/web/routers/` 清单）。

**目标**
- 一个 `GET /search` 覆盖：资料正文（chunk）、随记、划线批注、白板标题、空间名。
- 中文子串、英文词、中英混合都能命中；结果带精确片段与字符偏移，可深链回原文高亮。
- 空结果、索引未就绪、FTS 不可用都有明确状态；P95 在 1 万 chunk 规模下 < 300ms。

**方案**
1. `app/services/search.py`：
   - 归一化：`NFKC` + `casefold` + 去多余空白；长度 1–100；拒绝纯控制字符。
   - 分词复用 [source_index.py:49](../app/services/source_index.py#L49-L60) 的 `_lexical_tokens`（CJK 二元组 + 拉丁词）。
   - 资料：
     - FTS 可用：用 `AND` 连接的 quoted tokens 作为 `match_query`（现有 `search_fts` 支持），取 top 300；再对每个 chunk 做**子串后验**（`normalized_query in normalized_text`），避免 bigram 误召回。
     - FTS 不可用：`instr(text, ?) > 0` 的有界扫描（`LIMIT 300` + 1.5s 预算），返回 `degraded: true`。
     - 只查 `v.parse_status='ready'` 且 `active_generation` 与当前内容 hash 一致；索引未就绪的版本计入 `indexing_count`。
     - **单字查询**（CJK 1 字或拉丁 1–2 字符）不进 FTS（bigram 索引无法命中），直接走有界 `instr`/`LIKE`，并转义 `%`/`_`。
     - 按 source 聚合，每源最多 2 条片段；片段取命中前后各 40 字，返回 `snippet` 与相对 `ranges`（不返回 HTML，防 XSS）。
   - 随记/划线/白板/空间：参数化 `LIKE`（`title/content/quote/note/name`），上限各 50；标题命中优先、更新时间次之。
   - 合并排序：类型权重（资料正文 1.0 / 随记 1.2 / 划线 1.1 / 白板 0.8 / 空间 0.6）+ 标题命中 +0.8 + 新鲜度 ≤0.3；稳定 tie-break `(score desc, updated_at desc, id asc)`。
2. 路由 `app/web/routers/search.py`：
   ```http
   GET /api/v1/search?q=...&types=source,note,annotation,graph,space&limit=20&offset=0
   -> { query, took_ms, total, counts:{...}, degraded?, indexing_count,
        groups:[{ type, items:[{ id, title, subtitle, score, updated_at,
                                 snippets:[{ text, ranges:[[s,e]], source_id?, version_id?, chunk_id?, start?, end? }] }] }] }
   ```
   参数校验：`types` 白名单；`limit ≤ 50`；`offset ≤ 1000`；空 `q` 返回 400（或空结果 + `hint`）。不新增错误包格式。
3. 性能与索引：
   - 记录 `took_ms`；慢查询写日志（>500ms）。
   - 不改现有 FTS 表结构；若后续随记量大，再加 `standalone_notes_fts`（WP-10 之后评估）。
   - 用 `tests/benchmark_source_index_scale.py` 的夹具做一次 1 万 chunk 基准，结果写进 `docs/evidence/`（目录不存在则由 WP-00 决定是否创建）。

**触点**：新建 `app/services/search.py`、新建 `app/web/routers/search.py`、[app/web/routers/__init__.py](../app/web/routers/__init__.py)、[source_index.py](../app/services/source_index.py)（只复用，不改语义）、[source_index_repo.py](../app/memory/repos/source_index_repo.py)（必要时加只读 helper）。

**验收**
- 新增 `tests/test_search.py`（临时库 + 合成资料/笔记/划线）：
  - 中文两字/四字/句子子串；英文大小写；中英混合；标点与全角；
  - 命中片段偏移与原文一致；分页无重复/无遗漏；
  - 已删内容（WP-04 后）不出现；索引未就绪时 `indexing_count > 0` 且不报错；
  - FTS 不可用（mock `fts5_available=False`）走降级路径；
  - `types` 过滤、`limit/offset` 边界、超长/空查询。
- `tests/test_web_api.py` 增加 `/search` 契约（状态码、包结构、字段类型）。
- 基准：1 万 chunk 下 P95 < 300ms；把命令与结果写入验收记录。
- `uv run python -m unittest tests.test_search tests.test_web_api -v`。

**风险/回滚**：新增路由，可随时隐藏入口；CJK 召回用后验过滤兜底；FTS 不可用时明确 `degraded`，不假装完成。

---

### WP-09 · 搜索界面与命令面板

**现状**
- 搜索只在下拉里出 6 条（[HomePage.tsx:355](../frontend/src/v2/features/home/HomePage.tsx#L355-L390)），无排序、无筛选、无命中数、无结果页。
- 命令面板资料 30 条、笔记 20 条、白板 20 条（[CommandPalette.tsx:140](../frontend/src/v2/app/CommandPalette.tsx#L140-L206)），纯客户端过滤。

**目标**
- `/search?q=` 是完整结果页：分组、类型筛选、命中数、片段高亮、键盘上下/回车、最近搜索。
- 命令面板 = 命令 + 搜索（前 8 条）+ 最近使用；`Enter` 在结果上直接打开，“查看全部”进结果页。
- 结果点击后：资料正文 → `/sources/{id}?version_id=&start=&end=&snippet=`（现有定位契约，[WorkspacePage.tsx:94](../frontend/src/v2/features/workspace/WorkspacePage.tsx#L94-L116)、[DocumentPane.tsx:979](../frontend/src/v2/features/workspace/DocumentPane.tsx#L979-L1050)）；随记 → `/notes?id=`；划线 → 原文锚点；白板 → `/knowledge?graph=`；空间 → `/sources?space=`。

**方案**
1. `useSearchQuery(q, types)`：React Query，`staleTime 30s`，`keepPreviousData`，`AbortController`，debounce 200ms；`enabled: q.trim().length > 0`。
2. `SearchPage.tsx`（懒加载，加入 build-contract 的 chunk 断言）：
   - URL 同步 `q`/`type`；输入框自动聚焦；`Esc` 清空；`↑↓` 在结果间移动；`Enter` 打开；`Ctrl+Enter` 在新窗口打开（`desktopBridge.window.openDetached`）。
   - 分组标题带计数；空态区分“无结果”“索引构建中”“服务不可用”。
   - 片段用 `<mark>` 渲染（对 `ranges` 切片，不用 `dangerouslySetInnerHTML`）。
   - 底部“在笔记中搜索”“问伴读”两个次级动作（复用现有 `/ask?question=`）。
3. 命令面板：
   - 输入非空时并行调用同一 `useSearchQuery`（限 8 条），加“查看全部结果”项；
   - 命令分组来自 `COMMANDS`（WP-02）；最近使用存 `localStorage["nexus-v2:recent-commands"]`（20 条，去重）；
   - 参数化命令：`移动到空间…`、`添加标签…`、`导出备份`、`重启服务`、`打开数据目录`（依赖对应 WP）。
4. 首页/书架搜索框：回车进入 `/search?q=`；下拉保留 6 条即时结果（复用 hook，避免两套逻辑）。

**触点**：新建 `frontend/src/v2/features/search/SearchPage.tsx`、新建 `frontend/src/v2/features/search/useSearchQuery.ts`、[V2App.tsx](../frontend/src/v2/app/V2App.tsx)、[CommandPalette.tsx](../frontend/src/v2/app/CommandPalette.tsx)、[HomePage.tsx](../frontend/src/v2/features/home/HomePage.tsx)、[LibraryPage.tsx](../frontend/src/v2/features/library/LibraryPage.tsx)、[v2-build-contract.test.mjs](../frontend/scripts/v2-build-contract.test.mjs)。

**验收**
- 纯键盘完成：`Ctrl+K` → 输入 → `↓` → `Enter` → 到达并高亮；`Esc` 逐层关闭。
- 结果 XSS 用例：搜索 `<img onerror=...>` 不产生节点（渲染为文本）。
- 空/加载/错误/降级四态截图。
- `tsc`、`test:v2`（新增 `search.test.mjs` 覆盖片段切片与高亮 ranges）。
- 构建后入口 JS 仍 < 500 KiB，`SearchPage-*.js` 独立 chunk。

**风险/回滚**：入口可先只在命令面板接入，结果页后开；搜索词含特殊字符时前端只做展示，不拼 SQL。

---

### WP-10 · 列表服务端化与计数

**现状**
- `useSourcesQuery` 固定拉 1000 条（[queries.ts:24](../frontend/src/v2/api/queries.ts#L24-L30)），侧栏/首页/命令面板/书架共用。
- 书架筛选全在客户端（[LibraryPage.tsx:234](../frontend/src/v2/features/library/LibraryPage.tsx#L234-L245)）；侧栏徽章用 `sources.length`。

**目标**
- 资料规模到数千时，首屏与筛选不退化；分页“加载更多”可预期。
- 侧栏/首页的计数来自后端统计，不再依赖“已加载数组长度”。

**方案**
1. `GET /sources` 增加 `offset`、`type`、`space_id`、`tag`、`include_archived`（保持返回数组，不破坏现有契约）；新增 `GET /library/overview` 返回 `{sources, notes, annotations, graphs, archived_sources}` 计数。
2. 前端：
   - `useSourcesQuery` 拆成 `useLibraryPageQuery(filters)`（`useInfiniteQuery`，每页 100）与 `useLibraryOverviewQuery()`（侧栏/首页徽章）。
   - 书架“加载更多”/滚动触发；筛选变化时重置分页；保留返回栈位置（滚动位置存 `sessionStorage`）。
   - 标签/空间筛选改为 query 参数（`/sources?space=&tag=`），刷新可恢复。
3. 迁移期：保留旧 `useSourcesQuery` 给命令面板（只取前 50 与总览），避免一次性改所有调用点。

**触点**：[sources.py](../app/web/routers/sources.py)、[source_repo.py](../app/memory/repos/source_repo.py)、[queries.ts](../frontend/src/v2/api/queries.ts)、[LibraryPage.tsx](../frontend/src/v2/features/library/LibraryPage.tsx)、[DesktopSidebar.tsx](../frontend/src/v2/components/desktop/DesktopSidebar.tsx)、[HomePage.tsx](../frontend/src/v2/features/home/HomePage.tsx)。

**验收**
- 2000 份合成资料：首屏请求 ≤ 100 条；滚动加载无重复；筛选组合正确；侧栏计数与总览一致。
- 后端 `tests/test_web_api.py` 增补 `offset/type/space` 用例；`tsc`。
- 返回书架时滚动位置恢复。

**风险/回滚**：`/sources` 保持数组返回，改动是加法；若分页体验不稳，可退回“每页 200 + 加载更多”。

---

### WP-11 · 编辑器手感

**现状**
- 正文是 `<textarea>`（[NotesStudioPage.tsx:1942](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L1942-L1965)），`handleEditorKeyDown` 只处理 `[[` 补全（[742](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L742-L765)）。
- 已有 `split`/`preview` 模式与 Markdown 渲染（[1970](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L1970-L1997)），缺的是输入层的快捷操作。

**目标**
- 常用 Markdown 快捷键：`Ctrl+B` 粗体、`Ctrl+I` 斜体、`Ctrl+Shift+K` 链接（`Ctrl+K` 保留给全局搜索）、`Ctrl+1/2/3` 标题、`Ctrl+Shift+7/8` 有序/无序列表、`Ctrl+Shift+.` 引用、``Ctrl+` `` 行内代码。
- 列表自动续行；`Tab/Shift+Tab` 缩进/反缩进；粘贴 URL 自动生成 `[文本](url)`；`Ctrl+S` 立即保存并显示“已保存 HH:MM”；`Ctrl+Enter` 保存并退出编辑。
- 中文输入法组词期间不触发任何快捷键。

**方案**
1. 新建 `frontend/src/v2/lib/markdownEdit.ts`（纯函数，无 DOM）：
   ```ts
   export function wrapSelection(text, start, end, before, after): EditResult
   export function toggleLinePrefix(text, start, end, prefix): EditResult
   export function continueList(text, caret): EditResult | null
   export function indentLines(text, start, end, delta): EditResult
   export function autoLinkPaste(selected, url): string
   ```
   每个函数返回 `{ text, selectionStart, selectionEnd }`，便于测试与撤销（直接替换 value 会丢原生 undo，需用 `document.execCommand("insertText")` 或保留受控 + 手动 undo 栈；先用“受控 + `setRangeText`”验证撤销行为）。
2. `handleEditorKeyDown` 扩展：先判断 `e.nativeEvent.isComposing` 直接返回；再按 `mod` 组合分派；`Tab` 仅在 `editorMode !== "preview"` 时缩进，`Esc` 释放焦点（可访问性）。
3. 保存状态：复用 `flushDraftNow`，增加 `saveState: "idle"|"dirty"|"saving"|"saved"|"error"` 与时间；顶部显示轻量状态，不新增工具栏。
4. 粘贴：`onPaste` 检测 `text/uri-list` 或单个 URL，且选区非空时生成链接；图片粘贴不在本 WP（无附件存储），提示“暂不支持图片，可先导入资料”。
5. 不在本 WP 改数据模型、不改 `[[` 与 `#tag#` 解析、不引入富文本库。

**触点**：新建 `frontend/src/v2/lib/markdownEdit.ts`、[NotesStudioPage.tsx](../frontend/src/v2/features/notes/NotesStudioPage.tsx)、[noteSyntax.ts](../frontend/src/v2/lib/noteSyntax.ts)（只读参考）、新建 `frontend/scripts/markdown-edit.test.mjs`。

**验收**
- 单测覆盖：选中包裹/无选中插入、标题切换、列表续行（有序编号递增）、缩进/反缩进、粘贴链接、CRLF、空文本、选区反向。
- 手工（中文输入法）：组词中按 `Ctrl+B` 不插入；组词结束后快捷键正常；`Ctrl+Z` 能撤销一次格式化。
- `tsc`、`test:v2`（把新测试加入 `package.json` 的 `test:v2`）。

**风险/回滚**：受控 textarea 的撤销栈是主要风险；若 `setRangeText` 破坏撤销，退回“只做 Tab/列表续行/粘贴链接”三个低风险项，其余延后。

---

### WP-12 · 捕获与导入接线

**现状**
- 快速捕获固定 560×340（[window.rs:188](../src-tauri/src/window.rs#L188-L207)），只有标题/正文/颜色，无空间归属、无草稿持久化（[QuickCapturePage.tsx:16](../frontend/src/v2/features/capture/QuickCapturePage.tsx#L16-L69)）。
- 导入只有文件/粘贴/URL/目录（[ImportDialog.tsx:221](../frontend/src/v2/features/library/ImportDialog.tsx#L221-L241)）；`api.videoSubtitle`（[api.ts:405](../frontend/src/api.ts#L405-L408)）与 `pickDirectory`（[desktopBridge.ts:425](../frontend/src/v2/lib/desktopBridge.ts#L425-L435)）都没接；监听目录 API 也没有 UI。

**目标**
- 快速捕获：`@空间` 选择、草稿跨重启保留、保存后可“继续记/打开”。
- 导入：视频链接（YouTube/B 站/直链）先预览字幕再入库；本地目录用系统选择器；显示最近导入结果。
- 不改现有四种导入方式的路径与错误语义。

**方案**
1. 快速捕获：
   - `@` 触发空间候选（来自 `collections`），选中后作为 chip；保存时把 `space_id` 传给后端。
   - 后端 `WorkspaceNoteCreate` 增加可选 `space_id`，在同一事务里写 `standalone_notes` + `space_items`（`item_type='note'`）；不传则行为不变。
   - 草稿：`localStorage["nexus-v2:quick-capture-draft"]`，输入去抖 300ms；窗口隐藏不丢；重启后恢复；保存成功清除。
   - 窗口尺寸/位置记忆由 WP-03 统一处理。
2. 导入：
   - 新 tab“视频链接”：`api.videoSubtitle(url)` → 预览标题/字数/前 200 字 → “导入为资料”（复用现有导入提交，正文走 `parse` 的文本路径或新增 `source_type=video` 的导入；若后端已有对应类型则复用）。
   - 目录 tab 的路径输入旁加“选择文件夹…”按钮，调用 `desktopBridge.fs.pickDirectory()`；返回 `null`（Web 运行）时保持手输，不报错。
   - “最近导入”列表（`localStorage` 10 条：标题/时间/结果/错误），仅本地展示。
3. 监听目录（watched vaults）：设置页“资料”一节列出已登记目录（API 已有），支持添加/删除/启用；本 WP 只做登记与“立即扫描一次”（复用 `importVault`），自动监听留到后续。

**触点**：[QuickCapturePage.tsx](../frontend/src/v2/features/capture/QuickCapturePage.tsx)、[ImportDialog.tsx](../frontend/src/v2/features/library/ImportDialog.tsx)、[desktopBridge.ts](../frontend/src/v2/lib/desktopBridge.ts)、[workspace.py](../app/web/routers/workspace.py)、[workspace_repo.py](../app/memory/repos/workspace_repo.py)、[api.ts](../frontend/src/api.ts)、[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)。

**验收**
- 手工：`Ctrl+Shift+N` → 输入 `@` 选空间 → `Ctrl+Enter` → 笔记出现在该空间；关闭窗口再打开草稿还在；重启应用草稿还在。
- 视频链接：有效链接导入成功；无字幕/网络失败有明确错误，不产生空资料。
- 目录选择：Tauri 下弹出系统对话框；Web 下返回 null 并保持手输。
- 后端测试：`space_id` 写入事务（笔记 + space_items 同时成功/回滚）；`tests/test_workspace_persistence.py` 增补。
- `tsc`、`test:v2`、`uv run python -m unittest tests.test_workspace_persistence -v`。

**风险/回滚**：视频抓取依赖外部站点，失败率高，必须只作为“可选入口”；`space_id` 是新增可选字段，旧客户端不受影响。

---

### WP-13 · 侧栏数据驱动

**现状**
- 7 项写死导航（[DesktopSidebar.tsx:45](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L45-L53)）；标签只显示前 10（[546](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L546)）；`/notes` 下整条侧栏 `return null`（[212](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L212-L214)）。
- 空间右键只有“删除”（[479](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L479-L504)）；改名/排序 API 已有（[api.ts:547](../frontend/src/api.ts#L547-L560)）但从未调用。
- 空间创建/删除是本地先改再静默请求（[uiStore.ts:430](../frontend/src/v2/stores/uiStore.ts#L430-L493)），失败会与后端分叉。

**目标**
- 侧栏是用户的：空间可改名/换色/排序/置顶；固定导航之外有“最近/收藏/归档/回收站”。
- 标签超过 10 个时有“查看全部”；`/notes` 不再丢失全局导航。
- 所有写操作“后端成功后再改本地”，失败回滚并提示。

**方案**
1. IA：
   - 固定：探索 / 书架与资料 / 笔记 / 线索白板 / 概念星图 / 复习。
   - 我的空间：拖拽排序、右键（重命名/颜色/置顶/在新窗口打开/删除）；`workspaceUpdateSpace` 接线。
   - 标签：前 10 + “查看全部”（展开面板，搜索标签）。
   - 更多：归档资料 / 回收站 / 统计 / 设置。
2. 写路径：`uiStore` 的 `createCollection/deleteCollection/toggleSourceInCollection` 改为 `async`，先请求后更新；失败 `pushToast(error)` 并保持原状态。启动水合仍以 `workspace/snapshot` 为准。
3. 排序：`sort_order` 提交 `workspaceUpdateSpace` 批量（逐个 PATCH，或新增 `PUT /workspace/spaces/order` 一次事务；推荐新增，避免 N 次请求）。
4. `/notes`：保留侧栏（可折叠为 58px 图标栏），或提供“退出沉浸”按钮；二选一由 Q2 决定。推荐保留图标栏，避免用户“进去出不来”。
5. 托盘/菜单的“打开…”与侧栏共享同一空间列表。

**触点**：[DesktopSidebar.tsx](../frontend/src/v2/components/desktop/DesktopSidebar.tsx)、[uiStore.ts](../frontend/src/v2/stores/uiStore.ts)、[workspace.py](../app/web/routers/workspace.py)、[workspace_repo.py](../app/memory/repos/workspace_repo.py)、[api.ts](../frontend/src/api.ts)、[AppShell.tsx](../frontend/src/v2/app/AppShell.tsx)。

**验收**
- 手工：改名/换色/拖拽排序/置顶 → 重启仍在；第二个窗口同步（`state-sync`）；删除空间后资料不丢（只解除归属）。
- 断网改名 → 提示失败且名称回滚。
- 键盘：空间列表可聚焦，`Alt+↑/↓` 排序（或菜单“上移/下移”）。
- `tsc`、`test:v2`、`uv run python -m unittest tests.test_workspace_persistence -v`。

**风险/回滚**：拖拽与右键菜单的交互回归；先做“菜单式排序”再做拖拽，可分两个提交。

---

### WP-14 · 复习入口与首启引导

**现状**
- `/review` 有完整实现（[V2App.tsx:97](../frontend/src/v2/app/V2App.tsx#L97)），但侧栏、命令面板、首页都没有入口；全局搜索也搜不到。
- 首启没有 onboarding，空态只有“放入第一份资料”。

**目标**
- 复习可达：侧栏、命令面板、首页卡片三处入口；空态引导先生成脉络。
- 首启 3 步：放入资料 → 生成脉络 → 开始复习；可跳过，不重复弹。
- 不自动写入示例数据；如需示例，只在 UI 展示且标注“示例”。

**方案**
1. 入口：侧栏固定项加“复习”；`COMMANDS` 加 `go.review`；首页“今日复习”卡片（已有复习压力数据则显示，否则引导）。
2. `FirstRunTour.tsx`：3 步卡片，`localStorage["nexus-v2:onboarded"]`；最后一步给两个按钮“放入资料”“先逛逛”；从设置可重新播放。
3. 复习空态：说明“需要至少一份已生成脉络的资料”，按钮跳 `/sources`。
4. 不做示例库写入；如产品坚持，另开 WP 并明确 `is_sample` 标记与一键清除。

**触点**：[V2App.tsx](../frontend/src/v2/app/V2App.tsx)、[DesktopSidebar.tsx](../frontend/src/v2/components/desktop/DesktopSidebar.tsx)、[CommandPalette.tsx](../frontend/src/v2/app/CommandPalette.tsx)、[HomePage.tsx](../frontend/src/v2/features/home/HomePage.tsx)、新建 `FirstRunTour.tsx`、[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)。

**验收**
- 新 profile（清 `localStorage` + 新数据目录）启动 → 3 步可完成/跳过；第二次启动不再弹。
- `/review` 从三处入口都能进；无资料时有引导。
- `tsc`、`test:v2`。

**风险/回滚**：引导打扰老用户 → 仅当无资料且未标记时显示；可一键关闭。

---

### WP-15 · 白板编排原语

**现状**
- React Flow 只开了 `fitView/minZoom/maxZoom`（[RelationGraphCanvas.tsx:779](../frontend/src/v2/features/knowledge/RelationGraphCanvas.tsx#L779-L782)）；布局主要靠 ELK 自动排。
- 无框选多选、无分组、无对齐、无锁定、无层级、无撤销；`boardStore` 只存 overlay。

**目标**
- 从“自动关系图”变成“可编排空间”：多选、框选、分组、对齐/分布、锁定、层级、复制/删除、撤销。
- ELK 降级为“自动整理”按钮（执行前确认会移动手动节点）。
- 不改概念/关系的语义与来源；只改视图 overlay。

**方案**
1. React Flow 配置：`selectionOnDrag`、`panOnDrag={[1,2]}`、`multiSelectionKeyCode="Shift"`、`deleteKeyCode={["Backspace","Delete"]}`、`snapToGrid`、`snapGrid={[8,8]}`、`nodesDraggable`、`elevateNodesOnSelect`。
2. 分组：自定义 `GroupNode`（标题 + 容器），子节点用 `parentId` + `extent:"parent"`；拖入/拖出时更新 `parentId`；分组可折叠（隐藏子节点）。
3. 对齐工具条（多选时出现）：左/水平居中/右/上/垂直居中/下/水平分布/垂直分布；基于节点 `position` 与 `width/height` 计算。
4. 撤销：本地栈 50 步，记录 `{nodes, edges, groups}` 快照；`Ctrl+Z`/`Ctrl+Shift+Z`；保存到 overlay 前合并，避免每步一次 PATCH。
5. 层级/锁定：`zIndex`、`locked`；锁定节点不可拖拽但可选中查看。
6. 数据：`GraphBoardOverlay` 增加可选 `schema_version: 2`、`groups: []`、`node_meta: {zIndex, locked}`；旧 overlay 读取时补默认值（`normalizeBoardOverlay` 已存在，扩展即可）。
7. 演示模式（可选，P2）：按分组顺序 `fitView`，`Esc` 退出。

**触点**：[RelationGraphCanvas.tsx](../frontend/src/v2/features/knowledge/RelationGraphCanvas.tsx)、[boardStore.ts](../frontend/src/v2/stores/boardStore.ts)、[KnowledgePage.tsx](../frontend/src/v2/features/knowledge/KnowledgePage.tsx)、[workspace.py](../app/web/routers/workspace.py)（overlay 校验允许新字段）。

**验收**
- 20 节点：框选 5 个 → 分组 → 对齐 → 撤销 → 重做；保存刷新位置/分组一致；第二窗口同步。
- 旧 overlay（无 groups）加载不报错，坐标不变。
- 键盘：`Shift` 多选、`Delete` 删除、`Ctrl+Z` 撤销；焦点不丢。
- `tsc`、`test:v2`（新增 overlay 归一化测试）。

**风险/回滚**：overlay schema 只加字段；React Flow 版本升级需锁版本；对齐/分组只影响视图，不影响知识数据。

---

### WP-16 · 三视图叙事

**现状**
- 星图（Sigma）、白板（React Flow）、随记墙（卡片流）三个独立入口，互不相通，也没有一句话说明分工。

**目标**
- 同一对象在不同视图间可跳转并保留选中；帮助页说清“星图看全局、白板做编排、随记墙看素材”。
- 不合并三个视图，不统一数据模型。

**方案**
1. 统一对象菜单（右键/更多）：资料 → “在星图中查看 / 在白板中打开 / 加入空间”；概念 → “在白板中定位”；随记 → “在星图中查看关联概念”。
2. 路由参数：`/galaxy?concept=`（已有）、`/knowledge?graph=&focus=`、`/sources?highlight=`；返回栈保留。
3. `docs/USER_GUIDE.md` 增一节“三个空间怎么配合”，配一张流程图（Mermaid 或静态图）。
4. 空态互相引导：星图无数据 → 去白板/资料；白板无节点 → 从资料生成。

**触点**：[GalaxyPage.tsx](../frontend/src/v2/features/galaxy/GalaxyPage.tsx)、[KnowledgePage.tsx](../frontend/src/v2/features/knowledge/KnowledgePage.tsx)、[NotesWallView.tsx](../frontend/src/v2/features/library/NotesWallView.tsx)、[LibraryPage.tsx](../frontend/src/v2/features/library/LibraryPage.tsx)、[USER_GUIDE.md](../docs/USER_GUIDE.md)。

**验收**
- 三个方向跳转后选中对象一致；浏览器后退回到原视图。
- 帮助页流程图与文案通过校对。
- `tsc`。

**风险/回滚**：只加导航，不改视图；若参数冲突，优先保留原视图状态。

---

### WP-17 · PDF 原件标注

**现状**
- 原件视图是 `<iframe src=blob#view=FitH>`（[PdfOriginalViewer.tsx:96](../frontend/src/v2/features/workspace/PdfOriginalViewer.tsx#L96-L101)），界面自承“需要划词标注…可切回智能排版”。
- 标注只发生在解析后的文本锚点（`charStart/charEnd`）；扫描件/图表/公式无法标注。

**目标**
- PDF 文本层可选择、可标注、可跳回；坐标锚点与字符锚点并存；扫描件明确提示“仅可框选/不可选文本”。
- 不破坏现有智能排版标注与引用。

**方案（需 Q5 拍板）**
1. 依赖：`pdfjs-dist`（Apache-2.0），独立懒加载 chunk + 本地 worker（`new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), {type:"module"})`）；CSP 增加 `worker-src 'self' blob:`，`font-src` 已允许 self/data。
2. 渲染：按页 canvas + `TextLayer`；虚拟滚动只渲染可视页 ±1；缩放 0.75–2；旋转 0/90/180/270。
3. 标注：
   - 扩展 `source_annotations` 增加 `page INTEGER NULL`、`rects_json TEXT NULL`（归一化坐标 0–1，相对页面），保留 `char_start/char_end` 可空；
   - 文本选择 → `quote + page + rects`；矩形框选 → `rects` + 可选 note；
   - 高亮层按页绝对定位；点击高亮滚动到页。
4. 兼容：智能排版视图继续用字符锚点；两套锚点在 API 上同一资源，前端按 `page/rects` 是否存在选择渲染。
5. 降级：pdf.js 加载失败/加密/损坏 → 回退 iframe，并显示“当前文件仅支持原样查看”。

**触点**：[PdfOriginalViewer.tsx](../frontend/src/v2/features/workspace/PdfOriginalViewer.tsx)、[DocumentPane.tsx](../frontend/src/v2/features/workspace/DocumentPane.tsx)、[models.py](../app/memory/models.py)、[annotation_repo.py](../app/memory/repos/annotation_repo.py)、[sources.py](../app/web/routers/sources.py)、[tauri.conf.json](../src-tauri/tauri.conf.json)、[package.json](../frontend/package.json)。

**验收**
- 10 页文本 PDF：滚动流畅（每页渲染 < 200ms，缓存后 < 50ms）；选择一句话标注 → 保存 → 刷新 → 高亮位置一致；缩放/旋转后位置仍正确。
- 扫描 PDF：提示“此文件没有文本层”，框选标注可用。
- 旧标注（无 page/rects）在智能排版视图正常。
- 构建后入口 JS 不增加（pdf.js 只在原件视图 chunk）；`tsc`、`test:v2`。
- 后端 `tests/test_annotations.py` 增补 page/rects 校验（范围、越界、空）。

**风险/回滚**：包体与 CSP 是主要风险；先做“只读文本层 + 选择复制”，再加标注；失败可整体回退到 iframe（保留开关）。

---

### WP-18 · 字体与排版

**现状**
- UI 字体栈声明 `Inter` 但未打包（[globals.css:106](../frontend/src/v2/styles/globals.css#L106-L114)）；衬线栈以 `Georgia` 开头，CJK 回退到系统默认（[199](../frontend/src/v2/styles/globals.css#L199-L210)）。
- 打包产物没有字体文件，`font-src 'self' data:` 已允许。

**目标**
- 中文正文有明确的衬线回退顺序，Windows 上不再落到默认黑体；拉丁数字/标题更精致；不引入大体积 CJK 字体。
- 阅读器字号/行高/宽度预设不变。

**方案（需 Q6 拍板）**
1. 衬线栈补：`"Source Han Serif SC","Noto Serif CJK SC","Songti SC","SimSun","NSimSun",serif`；UI 栈补 `"Segoe UI Variable Text","Microsoft YaHei UI"`。
2. 可选：打包 Inter 子集（仅 Latin + 数字 + 标点，woff2 ~60–90KB，OFL），`@font-face` + `font-display: swap`；不打包 CJK。
3. 阅读器“纸面”与字体解耦：`reader-serif` 只负责字体族，纸色/字号沿用现有 CSS 变量。
4. 暗色对比检查：`--ink-secondary` 在 `--bg-surface` 上 ≥ 4.5:1。

**触点**：[globals.css](../frontend/src/v2/styles/globals.css)、`frontend/src/assets/fonts/`（新建，可选）、[vite.config.ts](../frontend/vite.config.ts)（如需 `assetsInclude`）。

**验收**
- Windows 10/11：中文衬线正文实际使用 SimSun/思源宋体（DevTools computed font 检查）；无字体请求 404。
- 入口 CSS 仍 < 60 KiB；字体文件按需加载（`unicode-range` 或仅 Latin）。
- 暗色对比度检查记录。

**风险/回滚**：字体许可（只用 OFL/Apache）；CJK 字体文件过大 → 坚持不打包。

---

### WP-19 · 设置信息架构与关于

**现状**
- 设置只有“AI 模型配置”和“外观与桌面环境”两节（[SettingsPage.tsx:350](../frontend/src/v2/features/settings/SettingsPage.tsx#L350)、[485](../frontend/src/v2/features/settings/SettingsPage.tsx#L485-L625)）；没有关于、版本、数据目录、日志、快捷键、更新。

**目标**
- 设置分节：模型 / 外观与阅读 / 数据与备份 / 键盘 / 关于。
- 关于显示版本、构建时间、Tauri/WebView2/Python 版本（可得则显示）、数据目录、日志目录、开源许可。
- “复制诊断信息”只复制本地，不含 API Key/token。

**方案**
1. 左侧分段导航（`role=tablist`）或锚点；移动端纵向。
2. 版本来源：`__TAURI__.app.getVersion()`（全局 API 已有）或新增 `get_app_info` 命令；Python 版本经 `/system/info`。
3. 数据与备份：数据目录、DB 大小、原件数、备份列表/创建/校验/恢复（WP-06）、日志入口（WP-05）、回收站保留期（WP-04）。
4. 键盘：来自 `COMMANDS`，显示冲突/注册失败。
5. 诊断信息：版本、平台、数据目录、DB 大小、Sidecar 状态、日志尾部 50 行（剔除含 `token`/`api_key`/`sk-` 的行）。

**触点**：[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)、[system.py](../app/web/routers/system.py)、[api.ts](../frontend/src/api.ts)、`commands.ts`（WP-02 新建）。

**验收**
- 五个分节键盘可达；关于页版本与实际安装包一致；诊断信息不含密钥。
- `tsc`、`test:v2`、`uv run python -m unittest tests.test_web_api -v`。

**风险/回滚**：设置页较大，按分节增量提交；不改既有模型配置逻辑。

---

### WP-20 · 文件关联、深链与最近文档

**现状**
- bundle 没有 `fileAssociations`（[tauri.conf.json:32](../src-tauri/tauri.conf.json#L32-L41)）；单实例回调丢弃 argv（[lib.rs:19](../src-tauri/src/lib.rs#L19-L21)）；没有深链插件。
- 资源管理器双击 PDF/Markdown 永远进不了应用。

**目标**
- 安装后双击 `.pdf/.docx/.md/.txt` 用 KnowNexus 打开（用户可在系统里改回）；`knownexus://` 深链打开指定路由/资料。
- “最近打开”出现在菜单/托盘（Windows Jump List 可选）。

**方案**
1. `tauri.conf.json` 增加 `bundle.fileAssociations`（ext + name + description + role `Editor`），Windows NSIS/MSI 安装时注册；macOS `CFBundleDocumentTypes` 由 Tauri 生成。
2. 单实例回调：解析 `_args` 中的文件路径/URL；校验扩展名与存在性；调用 `stage_external_file(path)`：
   - 复制在后台线程执行（避免 200MB 文件阻塞主线程），完成后 `emit`；
   - 复制到 `data_dir/inbox/<uuid>.<ext>`（限 200MB，白名单）；
   - 返回 `{staged_id, name, ext, size}`；
   - emit `knownexus://open-staged`。
3. 后端 `POST /sources/import-staged {staged_id}`：只允许读取 inbox、校验路径与大小、导入后删除暂存；复用现有解析管线。
4. 深链：`tauri-plugin-deep-link`（或自定义协议），映射 `knownexus://source/<id>`、`knownexus://search?q=`；未安装时降级为普通 URL。
5. 最近打开：Rust `recent.json`（最多 10 条，路径 + 时间），菜单“最近打开”子菜单；文件不存在时置灰。

**触点**：[tauri.conf.json](../src-tauri/tauri.conf.json)、[lib.rs](../src-tauri/src/lib.rs)、[commands.rs](../src-tauri/src/commands.rs)、[sources.py](../app/web/routers/sources.py)、新建 `frontend/src/v2/app/useOpenFiles.ts`、[AppShell.tsx](../frontend/src/v2/app/AppShell.tsx)、[Cargo.toml](../src-tauri/Cargo.toml)。

**验收**
- 安装包（NSIS）双击 PDF/MD 打开并导入；第二次双击复用同一实例并聚焦。
- 不支持的类型/损坏文件/超大文件有明确错误，不产生半条记录。
- `knownexus://source/<id>` 在应用关闭/打开两种状态下都能到达。
- 安全：`stage_external_file` 拒绝目录、符号链接、UNC、扩展名不在白名单；inbox 之外不可读。
- `cargo test --lib`、`uv run python -m unittest tests.test_source_storage -v`。

**风险/回滚**：安装器差异（NSIS/MSI）与系统默认程序冲突；先把“打开方式”做成显式菜单项，再注册默认；安全用白名单 + 复制而非直接引用原路径。

---

### WP-21 · 自动更新

**现状**：无 updater 插件、无签名、无更新源；版本 `0.1.0`。

**目标**
- 设置/菜单“检查更新”可用；有更新时展示版本说明、下载进度、安装并重启；签名校验失败必须拒绝。
- 启动时每日一次静默检查（可关）；离线不阻塞启动。

**方案（需 Q9 拍板）**
1. `tauri-plugin-updater` + `bundle.createUpdaterArtifacts: true`；`plugins.updater.pubkey` 与 `endpoints` 由构建环境注入（不把私钥入库）。
2. CI：`tauri build` 产出签名产物并上传到发布源（GitHub Releases / 静态服务器，取决于 Q9）；版本号与 CHANGELOG 同步。
3. 前端：设置“关于”一节显示当前版本与“检查更新”；更新流程用插件 JS API（`@tauri-apps/plugin-updater` 会破坏“零 @tauri-apps 依赖”的测试，需改为 Rust 命令封装 `check_update/download_and_install`，保持前端零新增依赖）。
4. 回滚：保留上一版本安装包；更新失败提示手动下载；不做静默强制更新。

**触点**：[Cargo.toml](../src-tauri/Cargo.toml)、[tauri.conf.json](../src-tauri/tauri.conf.json)、[commands.rs](../src-tauri/src/commands.rs)、[SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx)、CI 配置（仓库外或 `.github/workflows/`，若采用）。

**验收**
- 测试源 0.1.0 → 0.1.1：检查到更新、下载、安装、重启后版本正确。
- 篡改签名/断网：拒绝并给可操作错误；应用仍可启动。
- `cargo check --all-targets`、`tsc`。

**风险/回滚**：签名密钥丢失会导致无法发布更新，必须离线备份；无发布基础设施时本 WP 阻塞，不阻塞 M1–M4。

---

### WP-22 · 性能、包体与发布守护

**现状**
- 入口预算已有测试（[v2-build-contract.test.mjs:32](../frontend/scripts/v2-build-contract.test.mjs#L32-L45)），路由 chunk 也有断言（[47](../frontend/scripts/v2-build-contract.test.mjs#L47-L67)）。
- 缺的是“新增路由/依赖后预算是否仍成立”的持续检查，以及启动时间/内存的目标。

**目标**
- 每次构建都验证入口 JS/CSS、关键 chunk、无外部 CDN；新增懒加载路由自动纳入断言。
- 启动到可交互 < 2.5s（开发机冷启动）；空闲内存 < 400MB（主窗 + Sidecar）。
- 搜索/PDF/图渲染有基线数据，回退可发现。

**方案**
1. 扩展 `v2-build-contract.test.mjs`：`SearchPage-`、`TrashPage-`、`PdfOriginalViewer-`（若拆出）加入 chunk 断言；新增“无 `fonts.googleapis.com`/`cdn.` 外链”检查。
2. 新建 `frontend/scripts/perf-budget.test.mjs`：读取构建产物，输出入口/最大 chunk/字体体积表；超过阈值失败。
3. 启动计时：Rust 记录 `setup` 到 `window ready` 的时间，写日志；手工基准表（冷/热启动、首次导入、搜索）。
4. 发布检查单（`docs/RELEASE_CHECKLIST.md` 或并入本方案附录）：构建、签名、安装、升级、卸载残留、数据目录、日志。

**触点**：[v2-build-contract.test.mjs](../frontend/scripts/v2-build-contract.test.mjs)、新建 `perf-budget.test.mjs`、[vite.config.ts](../frontend/vite.config.ts)、[lib.rs](../src-tauri/src/lib.rs)。

**验收**
- `npm run build` 后 `npm run test:v2` 全绿；新增页面 chunk 存在；无外链。
- 启动/内存/搜索三项基准记录在案，与上一版对比。

**风险/回滚**：预算测试过严会阻塞正常迭代；阈值用“当前值 + 10%”起步，逐版收紧。

---

## 7. 横向工程规范

### 7.1 API 与数据库

- 只做加法：新路由、新可选字段、新列/新表；不改既有字段语义与状态码。
- 迁移函数必须幂等（`_ensure_column`/`IF NOT EXISTS`），启动时执行；测试用 `tempfile` 临时库，绝不使用 `data/`。
- 软删除/归档的过滤集中在仓储层，路由层不重复拼条件。
- 所有写操作先落库再更新 UI；失败回滚并提示（WP-04/13 的核心约束）。

### 7.2 测试策略

| 层 | 工具 | 要求 |
|---|---|---|
| 前端纯逻辑 | `node --test` + `frontend/scripts/*.test.mjs` | 新纯函数必须有测试；组件交互用可测的 reducer/选择器 |
| 前端构建 | `tsc -b` + `npm run build(:desktop)` + `test:v2` | 每个里程碑全跑 |
| Rust | `cargo test --lib` | 状态机、路径校验、偏好解析必须有单测 |
| 后端 | `unittest` + `TestClient` + 临时库 | 每个新路由至少：成功、参数错、不存在、已删/归档、并发/幂等 |
| 手工 | 里程碑出口演示 | 记录环境、步骤、预期/实际、截图/录屏路径 |

不以 mock 调用次数代替行为断言；不删除/跳过既有测试来“变绿”。

### 7.3 性能预算

- 入口 JS < 500 KiB、CSS < 60 KiB（已有测试）。
- 新路由必须懒加载；`pdfjs-dist`、`SearchPage`、`TrashPage` 不得进入入口。
- 搜索 P95 < 300ms（1 万 chunk）；PDF 单页渲染 < 200ms；白板 200 节点交互不掉帧（> 45fps）。
- 启动到可交互 < 2.5s；Sidecar 就绪等待不超过 20s（现有超时）。

### 7.4 可访问性

- 菜单：`Alt` 可开、方向键可走、`Esc` 可关、焦点返回触发元素。
- 搜索：`role=searchbox`、`aria-activedescendant`、结果计数 `aria-live=polite`。
- 回收站/对话框：焦点陷阱、`Esc` 关闭、危险操作按钮不在默认焦点。
- 快捷键：所有 `mod+` 操作都有菜单项等价入口；`Tab` 缩进在 textarea 内提供 `Esc` 释放。

### 7.5 文案与术语

- 用户可见中文；错误信息说“发生了什么 + 怎么办”，不暴露堆栈/内部阶段名。
- 对标代号只出现在 `docs/` 与代码注释，且注释以“内部对标：”开头。
- 每个新界面至少检查：空、加载、错误、无权限/服务不可用四态。

### 7.6 Git、分支与提交粒度

- 规范要求 `codex/` 前缀（[PROJECT_STANDARDS.md:192](../docs/PROJECT_STANDARDS.md#L192)）；建议分支：`codex/parity-m1-shell`、`codex/parity-m2-search`、`codex/parity-m3-writing`、`codex/parity-m4-space`、`codex/parity-m5-platform`。
- 一个 WP 一个可审阅提交（或 2–3 个小提交）；不把多个 WP 混在一个提交里。
- 提交前：`git status` 确认没有 `data/`、`dist/`、密钥；`git diff --check`。
- 生成产物（`app/web/static/app/`、`src-tauri/dist/`）按仓库惯例处理，不手改。

### 7.7 文档更新

- 每个 WP 完成后更新：`docs/MAINTENANCE.md`（新增命令/接口/排障）、`docs/USER_GUIDE.md`（用户可见行为）、本方案的状态列（若你同意把状态记在这里）。
- 不在多个文档维护同一份进度表；WP-00 决定唯一进度位置。

---

## 8. 验证矩阵

| WP | 自动验证 | 手工验收 |
|---|---|---|
| WP-00 | 链接检查、`rg` 死链、`git diff --check` | 文档走查 |
| WP-01 | `cargo test --lib`、`tsc` | 6 条退出路径 + 任务管理器 |
| WP-02 | `commands.test.mjs`、`cargo check`、`tsc` | macOS/Windows 菜单键盘操作 |
| WP-03 | `resolveInitialRoute` 单测、`cargo check` | 位置/大小/最大化/上次页面/双屏 |
| WP-04 | `tests.test_trash`、`trash.test.mjs`、`tests.test_workspace_persistence` | 删除→撤销→回收站→清空；断网删除 |
| WP-05 | `cargo test --lib`、`tests.test_sidecar_auth`、状态机单测 | kill Python、重启、日志、断网 |
| WP-06 | `tests.test_source_backup`、`tests.test_backup_api` | 创建/校验/临时目录恢复/回滚 |
| WP-07 | `rg` 代号、`tsc`、`test:v2` | 快捷键表逐条 |
| WP-08 | `tests.test_search`、`tests.test_web_api`、基准 | 中文/英文/混合/分页/降级 |
| WP-09 | `search.test.mjs`、`tsc`、构建 chunk | 纯键盘流程、XSS 用例、四态 |
| WP-10 | `tests.test_web_api`、`tsc` | 2000 份资料滚动/筛选/返回位置 |
| WP-11 | `markdown-edit.test.mjs`、`tsc` | 中文输入法、撤销、保存状态 |
| WP-12 | `tests.test_workspace_persistence`、`tsc` | 空间捕获、草稿、视频、目录选择 |
| WP-13 | `tests.test_workspace_persistence`、`tsc` | 改名/排序/置顶/同步/断网回滚 |
| WP-14 | `tsc`、`test:v2` | 新用户 3 步、三处入口 |
| WP-15 | `boardStore` 归一化测试、`tsc` | 20 节点编排/撤销/保存/同步 |
| WP-16 | `tsc` | 三向跳转/后退 |
| WP-17 | `tests.test_annotations`、`tsc`、构建体积 | 文本/扫描 PDF、缩放旋转 |
| WP-18 | 构建体积、对比度检查 | 中文衬线实际字体 |
| WP-19 | `tests.test_web_api`、`tsc` | 五节键盘可达、诊断信息脱敏 |
| WP-20 | `cargo test --lib`、`tests.test_source_storage` | 安装包双击、深链、异常文件 |
| WP-21 | `cargo check`、`tsc` | 升级/签名失败/离线 |
| WP-22 | `test:v2`、`perf-budget.test.mjs` | 启动/内存/搜索基准 |

---

## 9. 风险登记

| ID | 风险 | 影响 | 缓解 |
|---|---|---|---|
| R1 | 软删除漏过滤，已删内容出现在搜索/统计/复习 | 数据语义错误、用户困惑 | 仓储层集中过滤 + 删除后跑全链路集成用例；`rg` 清单逐条确认 |
| R2 | 恢复备份覆盖失败 | 数据丢失 | 先校验、保留 `data.pre-restore-*`、失败自动回滚、启动检测 `restore.pending` |
| R3 | Sidecar 重启风暴/端口变化 | 界面持续报错 | 3 次上限 + 退避；重启后重新下发连接并失效查询 |
| R4 | Windows 无边框菜单/焦点陷阱 | 键盘不可用 | 自绘菜单 + `Esc` 归还焦点 + 真机键盘测试 |
| R5 | CJK 搜索召回噪声/性能 | 搜索结果差 | bigram FTS 候选 + 子串后验 + 有界降级；基准门槛 |
| R6 | 白板 overlay schema 变更 | 旧白板打不开 | 只加字段 + 归一化补默认 + 版本号 |
| R7 | pdf.js 包体/CSP/worker | 首次构建失败或入口超预算 | 独立懒加载 chunk、`worker-src` 白名单、失败回退 iframe |
| R8 | 文件关联安装器差异/任意路径 | 安全与兼容 | 只从 argv/系统事件接收、inbox 暂存、扩展名/大小白名单 |
| R9 | 更新签名密钥丢失 | 无法发布更新 | 离线备份密钥、CI 密钥权限最小化、可关闭自动更新 |
| R10 | 文案替换触发测试断言/用户习惯 | 构建失败/困惑 | 集中一次改、同步测试、术语表评审 |
| R11 | 文档基线变更引发范围争议 | 施工分歧 | WP-00 只改引用不改要求；你确认 Q8 后再动 |
| R12 | `NotesStudioPage.tsx`（87KB）被多个 WP 同时改 | 合并冲突 | 文件所有权串行：WP-04 → WP-07 → WP-11 顺序执行，或同一人负责 |

---

## 10. 需要你拍板的决策

| ID | 决策 | 选项 | 推荐 | 影响 |
|---|---|---|---|---|
| Q1 | 关闭窗口默认行为 | 退出 / 驻留托盘 | **退出**（可在设置改为驻留） | WP-01；影响“关不掉”的观感 |
| Q2 | 是否引入标签页 | 引入 tab strip / 每文档一窗 | **每文档一窗**，清理 `desktopTabStore` 的 tabs 部分 | WP-02/14；影响导航模型 |
| Q3 | 快捷键是否允许用户自定义 | 本期只展示 / 允许重录 | **本期只展示，标注被占用项**（重录留到后续） | WP-02/19；影响设置页与 Rust 注册逻辑 |
| Q4 | 检索范围 v1 | 仅资料+笔记+划线 / 再加白板+空间 | **全部五类**（白板/空间只搜标题/名称） | WP-08 工作量 |
| Q5 | PDF 标注 | pdf.js / 保持 iframe 并说明边界 | **pdf.js**（P2，先 spike） | WP-17 成本最高 |
| Q6 | 字体 | 只补系统栈 / 打包 Inter 子集 | **系统栈 + 可选 Inter 子集**（不打包 CJK） | WP-18 体积 |
| Q7 | 文件关联类型 | pdf+md / 再加 docx+txt | **pdf+md+docx+txt** | WP-20 安装器 |
| Q8 | 文档基线 | 补建统一方案 / 更新引用 / 归档重写 | **更新引用（B）** | WP-00；影响所有文档 |
| Q9 | 更新源 | GitHub Releases / 自建静态 / 暂不做 | **GitHub Releases**（若仓库不公开则自建静态） | WP-21 是否阻塞 |
| Q10 | 示例数据 | 允许写库 / 仅 UI 示例 / 不做 | **仅 UI 示例**（不写库） | WP-14 数据纯度 |

拍板方式：回复“Q1 退出、Q2 每文档一窗、……”即可；未拍板的按推荐值执行，但 Q1/Q2/Q4/Q5 若后续改变，返工量较大。

---

## 附录 A · 审查条目 → 工作包映射

| 审查条目 | 工作包 | 备注 |
|---|---|---|
| A1 无应用菜单 | WP-02 | macOS 原生 + Windows 自绘 |
| A2 无文件关联/深链/最近文档 | WP-20 | 含 inbox 暂存导入 |
| A3 关闭语义找不到出口 | WP-01 | 默认退出 + 可配置 |
| A4 无更新/版本可见 | WP-19、WP-21 | 关于页先于更新 |
| B1 窗口几何/上次页面 | WP-03 | 插件优先，自研兜底 |
| B2 tab 有代码没界面 | Q2、WP-14 | 建议清理，不引入 tab strip |
| B3 拆窗无窗口感 | WP-03 | 几何 + 标题 |
| C1 无全文检索 | WP-08、WP-09、WP-10 | 服务 + UI + 列表 |
| C2 搜索无结果页/命令面板不是命令 | WP-09、WP-02 | 命令注册表 |
| D1 编辑器是 textarea | WP-11 | 只加手感，不重写 |
| D2 删除不可撤销/无回收站 | WP-04 | 同时修一致性 |
| D3 捕获/导入入口窄 | WP-12 | 接线已有能力 |
| E1 PDF 原件不可标注 | WP-17 | pdf.js |
| E2 白板缺编排原语 | WP-15 | 多选/分组/对齐/撤销 |
| E3 三视图三个世界 | WP-16 | 互跳 + 说明 |
| F1 无自带字体/中文衬线缺失 | WP-18 | 系统栈优先 |
| F2 侧栏写死 | WP-13 | 数据驱动 + 写路径修正 |
| F3 后台黑盒 | WP-05、WP-06、WP-19 | 看护 + 备份 + 日志 |
| F4 代号泄漏/复习孤儿/无引导 | WP-07、WP-14 | 文案 + 入口 + 首启 |

## 附录 B · 文件所有权与并行批次

同一文件同时被两个 WP 修改会制造冲突。建议按下列所有权串行/并行：

| 文件 | 串行顺序 | 说明 |
|---|---|---|
| [NotesStudioPage.tsx](../frontend/src/v2/features/notes/NotesStudioPage.tsx) | WP-04 → WP-07 → WP-11 → WP-12 | 删除/文案/编辑器/空间归属 |
| [DesktopSidebar.tsx](../frontend/src/v2/components/desktop/DesktopSidebar.tsx) | WP-07 → WP-13 → WP-14 | 文案/IA/复习入口 |
| [SettingsPage.tsx](../frontend/src/v2/features/settings/SettingsPage.tsx) | WP-01 → WP-06 → WP-19 | 关闭/备份/设置 IA |
| [AppShell.tsx](../frontend/src/v2/app/AppShell.tsx) | WP-02 → WP-03 → WP-09 → WP-20 | 命令/路由/搜索/打开文件 |
| [lib.rs](../src-tauri/src/lib.rs) | WP-01 → WP-02 → WP-03 → WP-05 → WP-06 → WP-20 | 每个 WP 小提交 |
| [api.ts](../frontend/src/api.ts) | WP-04 → WP-05 → WP-08 → WP-10 → WP-12 → WP-13 → WP-19 | 纯增量 |
| `app/memory/models.py` | WP-04 → WP-17 | 两次加列，互不冲突 |

可以并行的组合（不同文件域）：WP-05（Rust/sidecar）与 WP-04（DB/前端）可并行；WP-08（后端）与 WP-11（前端编辑器）可并行；WP-15（白板）与 WP-18（CSS）可并行。

## 附录 C · 证据索引（复核后）

| ID | 位置 | 说明 |
|---|---|---|
| E01 | [lib.rs:17](../src-tauri/src/lib.rs#L17-L40) | Builder 无 `.menu()`；关闭被拦截为 hide |
| E02 | [tray.rs:9](../src-tauri/src/tray.rs#L9-L19) | 托盘仅 3 项 |
| E03 | [window.rs:106](../src-tauri/src/window.rs#L106-L108) | 主窗固定 1360×860 + center |
| E04 | [window.rs:194](../src-tauri/src/window.rs#L194-L199) | 快速捕获固定 560×340 |
| E05 | [window.rs:266](../src-tauri/src/window.rs#L266-L272) | 拆窗固定 1120×760 + center |
| E06 | [shortcut.rs:9](../src-tauri/src/shortcut.rs#L9-L15) | 全局快捷键失败仅 eprintln |
| E07 | [lib.rs:19](../src-tauri/src/lib.rs#L19-L21) | 单实例丢弃 argv |
| E08 | [tauri.conf.json:32](../src-tauri/tauri.conf.json#L32-L41) | bundle 无 fileAssociations/updater |
| E09 | [sidecar.rs:119](../src-tauri/src/sidecar.rs#L119-L216) | 只 start/shutdown，无子进程监视 |
| E10 | [api.ts:50](../frontend/src/api.ts#L50-L64) | 裸 fetch，无超时/统一拦截 |
| E11 | [CommandPalette.tsx:140](../frontend/src/v2/app/CommandPalette.tsx#L140-L206) | 30/20/20 条上限 |
| E12 | [HomePage.tsx:144](../frontend/src/v2/features/home/HomePage.tsx#L144-L228) | 首页客户端子串搜索 |
| E13 | [LibraryPage.tsx:234](../frontend/src/v2/features/library/LibraryPage.tsx#L234-L245) | 书架客户端过滤 |
| E14 | [queries.ts:24](../frontend/src/v2/api/queries.ts#L24-L30) | 一次拉 1000 条资料 |
| E15 | [DesktopSidebar.tsx:45](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L45-L53) | 7 项固定导航 |
| E16 | [DesktopSidebar.tsx:546](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L546) | 标签截断 10 个 |
| E17 | [DesktopSidebar.tsx:212](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L212-L214) | `/notes` 下侧栏返回 null |
| E18 | [DesktopSidebar.tsx:479](../frontend/src/v2/components/desktop/DesktopSidebar.tsx#L479-L504) | 空间只能删、不能改名 |
| E19 | [desktopTabStore.ts:108](../frontend/src/v2/stores/desktopTabStore.ts#L108-L145) | tabs 未接入 UI |
| E20 | [NotesStudioPage.tsx:742](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L742-L765) | 编辑器 keydown 只处理 `[[` |
| E21 | [NotesStudioPage.tsx:1942](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L1942-L1965) | 正文是 textarea |
| E22 | [NotesStudioPage.tsx:790](../frontend/src/v2/features/notes/NotesStudioPage.tsx#L790-L817) | 删除即移除、仅 toast |
| E23 | [Toaster.tsx:16](../frontend/src/v2/components/ui/Toaster.tsx#L16-L46) | toast 无 action |
| E24 | [uiStore.ts:501](../frontend/src/v2/stores/uiStore.ts#L501-L507) | toast 固定 4.2s |
| E25 | [PdfOriginalViewer.tsx:96](../frontend/src/v2/features/workspace/PdfOriginalViewer.tsx#L96-L101) | 原件为 iframe |
| E26 | [RelationGraphCanvas.tsx:779](../frontend/src/v2/features/knowledge/RelationGraphCanvas.tsx#L779-L782) | 画布仅 fitView/min/maxZoom |
| E27 | [V2App.tsx:97](../frontend/src/v2/app/V2App.tsx#L97) | `/review` 孤儿路由 |
| E28 | [ShortcutSheet.tsx:19](../frontend/src/v2/app/ShortcutSheet.tsx#L19-L35) | 对标代号外溢 |
| E29 | [globals.css:106](../frontend/src/v2/styles/globals.css#L106-L114) | 字体栈声明但未打包 |
| E30 | [globals.css:199](../frontend/src/v2/styles/globals.css#L199-L210) | 衬线栈缺 CJK 明确回退 |
| E31 | [SettingsPage.tsx:350](../frontend/src/v2/features/settings/SettingsPage.tsx#L350)、[485](../frontend/src/v2/features/settings/SettingsPage.tsx#L485-L625) | 仅模型/外观两节 |
| E32 | [system.py:22](../app/web/routers/system.py#L22-L30) | info 无版本/PID/日志 |
| E33 | [source_repo.py:210](../app/memory/repos/source_repo.py#L210-L220) | 资料搜索仅标题/文件名 |
| E34 | [database.py:192](../app/memory/database.py#L192-L211) | FTS 表存在但只服务 RAG |
| E35 | [models.py:680](../app/memory/models.py#L680-L694) | 笔记无 deleted_at |
| E36 | [notesExtensionStore.ts:404](../frontend/src/v2/stores/notesExtensionStore.ts#L404-L414) | 本地先删、静默失败 |
| E37 | [uiStore.ts:430](../frontend/src/v2/stores/uiStore.ts#L430-L493) | 空间本地先改、静默失败 |
| E38 | [source_backup.py:76](../app/services/source_backup.py#L76)、[197](../app/services/source_backup.py#L197) | 联合备份仅 CLI |
| E39 | [v2-build-contract.test.mjs:32](../frontend/scripts/v2-build-contract.test.mjs#L32-L67) | 包体与 chunk 契约 |
| E40 | [PROJECT_STANDARDS.md:5](../docs/PROJECT_STANDARDS.md#L5)、[106](../docs/PROJECT_STANDARDS.md#L106)、[147](../docs/PROJECT_STANDARDS.md#L147) | 文档基线死链 |

---

## 附：审核通过后的开工顺序（建议）

1. 你回复决策（至少 Q1/Q2/Q4/Q8）。
2. 开分支 `codex/parity-m1-shell`，先做 WP-00（文档）+ WP-01（退出）两个最小可审阅提交。
3. 每个 WP 完成即跑第 8 节验证矩阵；M1 全部完成后做一次 15 分钟出口演示。
4. M1 通过后再开 M2 分支，避免检索与外壳同时大改。

---

## 附：当前实施进度（2026-12-03 全里程碑更新）

本轮按默认决策（Q1 退出、Q2 每文档一窗并清理未使用 tab 代码、Q3 快捷键展示并标冲突、Q4 五类检索、Q5 `pdfjs-dist` + iframe 降级、Q6 系统字体栈不打 CJK 字体、Q7 `.pdf/.md/.docx/.txt` 关联、Q8 更新引用、Q9 待定、Q10 仅 UI 引导不写示例库）完成 M1–M5 全部可本地闭环工作包，未提交 Git：

| WP | 状态 | 已落地 | 明确未做 / 待手工确认 |
|---|---|---|---|
| WP-00 文档基线 | **完成** | 规范死链替换为实际文档；`DESKTOP_UI_DESIGN` 标为概念稿；新增 `docs/TERMINOLOGY.md` 与 `docs/RELEASE_CHECKLIST.md`；补充 `docs/USER_GUIDE.md` 三视图协作流程与桌面端指南 | `MAINTENANCE.md`、`frontend/README.md` 历史旧路径留待单独文档清理授权 |
| WP-01 应用出口与关闭语义 | **完成（待实机终验）** | 关闭偏好 `quit/tray`（Rust `preferences.json` + 设置页）、托盘“设置/退出”、`Ctrl+Q`、退出前隐藏窗口并安全关停 Sidecar | — |
| WP-02 菜单与命令中枢 | **完成（Windows/Web 自动化全过，macOS 未实机）** | `commands.ts` 统一命令注册表；`help.logs` / `help.about` / `help.help` 全部接线；`CommandPalette` 最近命令 + 备份/重启/打开目录动作；全局快捷键占用状态追踪（`shortcut.rs`）；`commands.test.mjs` 与 `menu.rs` 强一致断言 | macOS 原生菜单实机验证 |
| WP-03 窗口状态与拆窗 | **完成（待实机终验）** | 自研防抖原子化 `window-state.json`（`window_state.rs`），支持主窗与拆窗几何/最大化记忆、多显示器越界回退主屏居中、排除 `quick-capture`、退出/关闭前 flush；修复拆窗 `about:blank` 与同步阻塞；上次页面恢复（`lastRoute.ts`） | 副屏热拔插手工回归 |
| WP-04 删除撤销与回收站 | **完成** | 五类对象全部并入回收站（`note`/`annotation`/`space`/`source`/`graph`）；空间恢复同名冲突返回 `409`；保留期配置 `0/7/30/90` 天（默认 30 天）与 Sidecar 启动期自动清理过期项；`TrashPage` 五类筛选 + 8 秒撤销；`trash.test.mjs` 与 `tests/test_trash.py` | — |
| WP-05 Sidecar 看护与状态可见 | **完成（待实机终验）** | 子进程监视 + 退避重启（恢复期间自动抑制）；`knownexus://sidecar-status`（含 `restoring`）；`/system/info`（版本/Python/平台/PID/日志与备份目录/DB 与原件数）与 `/system/diagnostics`（自动脱敏近 50 行日志）；失败浮层与一键重启 | 进程挂死不主动强杀，走 30 秒超时提示 |
| WP-06 联合备份与恢复 | **完成（待实机恢复演练）** | 备份独立于 `data_dir`（Rust 注入 `KNOWNEXUS_BACKUP_DIR`）；`verify_state.json` 持久化 `verified_at` 且不破坏清单散列；`POST /system/restore/prepare` + `GET /system/restore/status`（预检 1.2× 空间、保留 `secrets/vault.key`、校验库与原件）；Rust `restore_backup` 停服务→原子切换（保留 `data.pre-restore-*`）→失败自动回滚→重启；启动自检 `.knownexus-restore.pending.json`；设置页“输入「恢复」”二次确认与实时进度 | 桌面端实机完整恢复演练 |
| WP-07 文案清理 | **完成** | 去除用户可见对标代号与隐喻；建立 `docs/TERMINOLOGY.md` | 仅代码内部注释保留历史上下文 |
| WP-08 统一全文检索 | **完成** | `GET /api/v1/search` 五类检索（FTS5 + CJK 子串后验 + 降级标记 + 索引状态 + 稳定排序分页）；`tests/test_search.py` + `test_web_api` 契约；1 万 chunk（13,970 真实分块）基准实测 **P50=53.66ms、P95=164.80ms、Max=167.61ms**（远优于 300ms 门槛） | — |
| WP-09 搜索界面与命令面板 | **完成** | `/search` 结果页四态/键盘/`Ctrl+Enter` 新窗/无 XSS `<mark>` 高亮；命令面板与首页复用 `useSearchQuery`；`searchUtils.ts` + `search.test.mjs` | — |
| WP-10 列表服务端化与计数 | **完成** | `GET /sources` 支持 `offset/type/space_id/tag/include_archived`；新增 `GET /library/overview`；前端拆为 `useLibraryPageQuery`（`useInfiniteQuery` 每页 100）与 `useLibraryOverviewQuery`；URL 查询参数与 `sessionStorage` 滚动位置恢复；`test_web_api` 分页与总览契约 | 2000 份真实资料滚动手感手工验收 |
| WP-11 编辑器手感 | **完成** | 纯函数 `markdownEdit.ts` + `markdown-edit.test.mjs`；`NotesStudioPage` 接入 IME 防误触、全套 Markdown 快捷键、列表续行、`Tab/Shift+Tab` 缩进、保留原生撤销的局部替换、URL 自动包裹链接、图片粘贴提示与保存状态显示 | 中文输入法实机手感确认 |
| WP-12 捕获与导入接线 | **完成** | `StandaloneNoteCreateRequest` 事务性支持 `space_id`；`QuickCapturePage` `@空间` 选择、300ms 去抖草稿持久化、存入并继续/打开刚存笔记；`ImportDialog` 接入视频字幕预览导入、`pickDirectory()` 系统选文件夹与最近 10 条导入记录；设置页接入已登记本地资料目录（Watched Vaults）列表/登记/删除/一键扫描 | 自动文件监听（`notify`）按蓝图留到后续 |
| WP-13 侧栏数据驱动 | **完成（单轨稳态 + 导航收敛）** | `PUT /api/v1/workspace/spaces/order` 批量原子排序；`uiStore` 空间写路径全部改为服务端先确认、失败回滚并提示；`DesktopSidebar` 收敛为 6 项克制单色主导航、取消 `/notes` 强制折叠突变、修复 `/sources/:id` 高亮归属、URL 单一事实源并彻底移除 `desktopTabStore.ts`；macOS 折叠宽度 74px 避让红绿灯；支持拖拽与 `Alt+↑/↓` 排序、重命名、换色、置顶、拆窗与 8 秒撤销删除；标签点击/清除保留 `?view=wall` | 多窗 `state-sync` 实机手工确认 |
| WP-14 首启引导与死代码清理 | **完成（全栈复习深度清理 + 导航/动效系统重构）** | 彻底删除前端 `review/`、`review.css`、`/review` 路由与死代码 `desktopTabStore.ts`；彻底删除后端 `routers/review.py`、`services/{review,fsrs,anki_export}.py` 及 `pyproject.toml`/`uv.lock` 冗余包（`genanki`/`fsrs`/`jupyterlab`/`matplotlib`/`pandas`，保留历史 SQLite 表安全兼容）；修复僵尸成就为真实资料/随记里程碑；完成 Wave 0–4 桌面端统一导航（`DesktopPageHeader`、安全区 CSS 变量、独立拆窗专注模式、URL 单一事实源）、Rust 原子写备份与 Sidecar 生命周期锁、以及零重库 Radix + `motion.css`/`motion.ts` 物理动效与商业桌面视觉降噪 | — |
| WP-15 白板编排原语 | **完成** | `boardOverlayUtils.ts`（`schema_version: 2`、`groups`、`node_meta`，旧 v1 无损兼容）+ `board-overlay.test.mjs`；React Flow 启用框选多选、8px 网格吸附、`Shift` 多选、`Delete` 删 overlay；自定义可折叠/可双击改名 `GroupNode` + 拖入自动归组；浮动对齐/分布/锁定/层级工具条；50 步本地 Undo/Redo（`Ctrl+Z`/`Ctrl+Shift+Z`）；ELK 降级为带二次确认的“自动整理”按钮 | 20 节点多选编组对齐实机操作验收 |
| WP-16 三视图叙事 | **完成** | 书架→白板/星图、星图→白板定位（`/knowledge?graph=&focus=` 自动居中聚焦）、白板→星图/书架高亮、随记墙→星图/书架高亮；空态互相引导；`USER_GUIDE.md` 新增“三个空间怎么配合”与 Mermaid 流程图 | — |
| WP-17 PDF 原件标注 | **完成** | `source_annotations` 幂等扩展 `page` 与归一化 `rects_json` + 边界校验（`test_annotations.py`）；懒加载 `PdfOriginalViewer` 接入 `pdfjs-dist`（本地 module worker + Tauri CSP `worker-src 'self' blob:`）；分页虚拟化（可视 ±1 页）、缩放/旋转、文本层划词标注、扫描件检测提示与矩形框选标注、归一化高亮层（旋转不变性 `pdf-annotation.test.mjs`）及加密/异常自动回退 iframe | 10 页文本 PDF 与扫描件实机渲染验收 |
| WP-18 字体与排版 | **完成** | `globals.css` 补全 Windows/macOS 中文衬线回退栈与系统 UI 栈（零 CJK 字体打包）；暗色 `--ink-secondary`（7.28:1）与 `--ink-muted`（5.35:1）均满足 AA ≥ 4.5:1 对比度；入口 CSS 保持在 60 KiB 内 | Windows Computed Font DevTools 复核 |
| WP-19 设置信息架构与关于 | **完成** | 左侧 `role="tablist"` 五分节（AI 模型 / 外观与阅读 / 数据与备份 / 键盘 / 关于），URL `?tab=` 同步与键盘导航；键盘页由 `COMMANDS` 生成并标红系统占用全局快捷键；关于页展示版本/Tauri/Python/平台/开源许可、重播引导、三空间速览及“复制脱敏诊断信息” | — |
| WP-20 文件关联、深链与最近文档 | **完成（待安装包实机验收）** | `tauri.conf.json` 配置 `.pdf/.md/.docx/.txt` 文件关联；新增 `src-tauri/src/files.rs`（后台线程安全暂存 `inbox/`，拒绝目录/符号链接/UNC/越界/超 200MB/非白名单；`knownexus://` 深链解析；`recent.json` 最近 10 条含存在性检测；冷启动与单实例队列）；后端 `POST /api/v1/sources/import-staged`（消费后即删 + 路径防护）；前端 `useOpenFiles.ts` 与文件菜单“最近打开” | 安装包（NSIS）双击打开与系统协议注册实机验收 |
| WP-21 自动更新 | **阻塞于 Q9 基础设施** | 设置“关于”页已诚实展示当前版本与“手动安装更新（待配置发布源与签名密钥）”说明；未引入空配置 `tauri-plugin-updater` 以免破坏 `tauri build` | 需 Q9 确认发布源并离线生成 `TAURI_SIGNING_PRIVATE_KEY` + `pubkey` 后接入 |
| WP-22 性能、包体与发布守护 | **完成** | 懒加载拆出 `ImportDialog`/`FirstRunTour`/`PdfOriginalViewer`/`NotesWallView` 与动态加载 `workspaceHydrator`；扩展 `v2-build-contract.test.mjs`（16 个懒加载 chunk + 禁止回流 `ReviewPage-`/`desktopTabStore` 守护 + 全产物零外链 CDN 扫描）；`navigation-contract.test.mjs` 与 `ui-motion-contract.test.mjs` 并入 `test:v2`；新建 `perf-budget.test.mjs`；Rust 启动耗时日志；新建 `docs/RELEASE_CHECKLIST.md` | 实机冷启动耗时与空闲内存留档 |

**本轮全量验证（2026-12-03 架构导航与视觉动效重构终验实测结果）**

```powershell
# 1. 前端严格类型检查与双端构建 + 55 项契约/单测/预算测试（12 个测试文件）
frontend\node_modules\.bin\tsc.cmd -b frontend --pretty false          # exit 0
npm --prefix frontend run build                                        # exit 0 (Web entry JS 453.11 KiB / 500 KiB, entry CSS 54.96 KiB / 60 KiB)
npm --prefix frontend run build:desktop                                # exit 0 (Desktop entry JS 453.15 KiB / 500 KiB, entry CSS 54.96 KiB / 60 KiB)
npm --prefix frontend run test:v2                                      # 55 passed, 0 failed

# 2. Rust 桌面壳全目标检查与单测（含原子写备份、并发刷盘、生命周期锁、深链与队列）
cargo check --manifest-path src-tauri/Cargo.toml --all-targets         # exit 0（零业务源码告警）
cargo test --manifest-path src-tauri/Cargo.toml --lib                  # 33 passed, 0 failed

# 3. 后端核心单测与生成恢复套件（移除 review/fsrs/anki 后零回归）
uv run --offline --no-sync python -m unittest tests.test_desktop_config tests.test_workspace_persistence tests.test_source_backup tests.test_annotations tests.test_generation_phases tests.test_generation_postprocess tests.test_generation_stage4_acceptance tests.test_generation_cancellation tests.test_generation_observability -v   # 60 passed, 0 failed
uv run --offline --no-sync python -m unittest tests.test_sidecar_auth tests.test_trash tests.test_backup_api tests.test_search tests.test_source_storage tests.test_phase5_features.Phase5TestCase.test_weekly_report_aggregates_learning_time_events tests.test_phase5_features.Phase5TestCase.test_achievements_reflect_personal_library_milestones -v   # 81 passed, 0 failed

# 4. 1 万 chunk 搜索基准（临时隔离 SQLite，13,970 条真实 FTS5 索引分块，20 轮混合查询）
# p50 = 53.66 ms | p95 = 164.80 ms | max = 167.61 ms | degraded = False（目标 P95 < 300 ms）
```

端到端补充验证：用隔离数据目录启动 `cargo run`，确认 Sidecar 在 20 秒内就绪、数据库建表成功；随后强制结束 Python 进程，4 秒内出现新的 Sidecar 子进程（自动重启生效）。独立窗口 about:blank 的根因已用 WebView2 CDP 复现，修复已编译但按用户要求未再反复启动应用，需单次重启后手工确认。

**已确认的既有失败（非本轮引入，已在 `286dc6c` 基线复现）**

- `tests.test_web_api.WebApiTestCase.test_async_generation_job`：夹具缺少 core facts 阶段，任务返回 `error`。
- `tests.test_web_api.WebApiTestCase.test_index_and_vendor_assets`：断言 `data-page="galaxy"` 与旧标题“知识书房”，当前构建产物无该属性/标题。

**给手工验收的最短路径**

1. 设置 → 启动与关闭：切换“退出应用 / 驻留托盘”，关闭窗口观察行为；`Ctrl+Q` 与托盘退出后确认任务管理器无 `python.exe`。
2. 笔记页删除一条随记 → 8 秒内点“撤销”；再删除 → 侧栏回收站 → 恢复；清空需二次确认。
3. 阅读器删除一条划线 → 撤销；重开资料确认划线回到原位置。
4. 删除随记后重启应用，确认回收站里仍在。

### 2026-12-02 热修：Sidecar 启动超时与空快照覆盖

**现象**：`cargo run` 日志出现 `等待 Python Sidecar 就绪握手超时 (20s)`；所有需要 SQLite 的页面报“数据读取失败”；删除后的撤销无法恢复。

**根因（已复现并定位）**

1. Sidecar 在 `uvicorn` lifespan 内首次打开数据库时，`_load_vector_extension` 触发 `sqlite_vec -> numpy` 导入；当子进程以 `stdout` 管道 + `CREATE_NO_WINDOW` 启动时，该导入会阻塞（`faulthandler` 栈确认停在 `numpy._core.multiarray`）。手动把 stdout 重定向到文件时不会触发，因此此前手工启动均正常。
2. `hydrateFromWorkspace` 会用服务端快照**整体覆盖** `localStorage`。如果桌面数据目录被重置/切换导致服务端为空，本地尚未迁移的随记会被空快照清掉；这也是“回收站没有、撤销也找不到”的放大因素。

**修复**

- [sidecar.py](../app/web/sidecar.py)：在 `uvicorn` 启动前同步执行 `init_db()`，让扩展导入与迁移在事件循环之外完成；失败会直接以 traceback 退出，而不是 20 秒超时。
- [workspaceHydrator.ts](../frontend/src/v2/lib/workspaceHydrator.ts)：启动时若本地有而服务端缺失的随记/空间，先用幂等 `workspace/migrate-local` 补导；`applyWorkspaceSnapshot` 增加“服务端为空但本地有数据”时不覆盖的守卫。
- 已用真实数据目录的副本验证：修复后 Sidecar 在 `CREATE_NO_WINDOW` + 管道环境下 0.2 秒内输出 ready 握手。

**数据说明**：事发时 `AppData\Roaming\com.knownexus.desktop\learning_agent.db` 为 0 张表（从未完成初始化），删除只可能发生在 `localStorage`；WebView2 Local Storage 中仅剩一条空的“未命名笔记”，已删除条目的正文无法从该日志恢复。重启修复版后，仍留在 `localStorage` 的随记会自动补导入新数据库。

### 2026-12-02 热修：独立窗口 about:blank / 卡死

**现象**：拆出独立阅读窗口后是空白页，带不动窗口控制；主应用也随之卡住，只能强杀进程。

**根因（CDP 抓取确认）**

1. `open_workspace_window` 是同步 Tauri command，在主线程执行。运行时创建第二个 WebView2 窗口的 `build()` 会向主线程派发创建消息并等待完成，而主线程正阻塞在 command 内，形成死锁；窗口先以 `about:blank` 出现，随后整个应用无响应。
2. 原实现把路由拼进 `WebviewUrl::App("index.html#/sources/...")`；自定义协议路径解析不会把 `#` 当 fragment，独立窗口即使不卡死也可能落到空白页。

**修复**

- [commands.rs](../src-tauri/src/commands.rs)：`open_workspace_window` 改为 `async`，让窗口创建离开主线程，避免主线程自锁。
- [window.rs](../src-tauri/src/window.rs)：窗口统一用 `WebviewUrl::App("index.html")`，路由通过 `initialization_script` 注入 `window.__KN_DETACHED_ROUTE__`；[main.tsx](../frontend/src/main.tsx) 在 `HashRouter` 挂载前写入 `location.hash`。
- [desktopBridge.ts](../frontend/src/v2/lib/desktopBridge.ts)：拆窗调用加 15 秒上限，即使底层异常也不会让按钮永久无响应。

**状态**：根因已用 WebView2 CDP 复现（新目标 URL 为 `about:blank`、主页面 `Runtime.evaluate` 超时）；修复已通过 Rust/前端编译，并已由用户手工确认独立窗口正常显示、主窗口不再卡死。



