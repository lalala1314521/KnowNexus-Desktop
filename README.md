# KnowNexus Desktop（脉络桌面端）

<p align="center">
  <strong>简体中文</strong> | <a href="README.en.md">English</a>
</p>

<p align="center">
  <strong>本地优先的原生桌面个人资料库、三栏笔记室、高自由度线索白板与 AI 深度研读工作台</strong>
</p>

<p align="center">
  <img alt="Tauri v2" src="https://img.shields.io/badge/Tauri-v2%20(Rust)-24C8DB?style=flat-square&logo=tauri&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19%20%2B%20TypeScript%205.9-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="Python 3.13" src="https://img.shields.io/badge/Python-3.13%20FastAPI%20%2B%20LangGraph-3776AB?style=flat-square&logo=python&logoColor=white" />
  <img alt="Local-First SQLite" src="https://img.shields.io/badge/Storage-Local--First%20SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white" />
  <img alt="License Apache-2.0" src="https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square" />
</p>

**KnowNexus Desktop** 面向深度阅读者、技术学习者、科研人员与长期个人知识库维护者，将散落的 PDF、DOCX、Markdown、网页、视频字幕与零散随记统一沉淀在本地 SQLite（全对象 FTS5 索引）与内容寻址原件库中，通过 **「探索首页 → 资料精读与 AI 伴读 → 三栏笔记室 → 空间线索白板 → 概念星图」** 闭环，让资料吸收、结构化整理与跨文档知识串联在一个安静、可靠的原生桌面应用内完成。

> 📖 完整图文功能导览请查阅：**[项目图文展示文档（docs/FEATURE_SHOWCASE.md）](docs/FEATURE_SHOWCASE.md)**

---

## 界面一览

![探索首页（昼夜水彩氛围与星环浮空卡）](docs/images/home-explore.png)

| 资料库书架与藏书票落印 | 深度阅读器与停靠式 AI 伴读 |
| :---: | :---: |
| ![资料库书架](docs/images/library-bookshelf.png) | ![深度阅读器](docs/images/reader-workspace.png) |

| AI 伴读工作台（工具链 · 思考链 · 思考强度 · 上下文仪表） | 三栏桌面笔记室（分栏预览 · 双链 · 公式） |
| :---: | :---: |
| ![AI 伴读工作台](docs/images/ai-companion-workbench.png) | ![三栏桌面笔记室](docs/images/notes-studio.png) |

| 空间线索白板（自由排布与原文高亮抽屉） | 全库 WebGL 概念星图（领域聚类与生长回放） |
| :---: | :---: |
| ![空间线索白板](docs/images/spatial-board.png) | ![全库概念星图](docs/images/concept-galaxy.png) |

| 学习周报里程碑与我的藏书票印册 | 15 组 AI 模型预设与双协议接入 |
| :---: | :---: |
| ![藏书票印册与周报](docs/images/report-exlibris.png) | ![模型预设与测试](docs/images/settings-models.png) |

---

## 核心特性

### 1. 原生桌面液态玻璃界面、昼夜探索与数据零丢失保障
- **统一 4 级液态玻璃界面体系**：全站 12 个工作区与无边框 Tauri v2 桌面壳围绕统一 4 级材质架构（底幕 / 纯净纸面 / 常驻导航玻璃 / 瞬态折射玻璃）构建，配备悬浮圆角玻璃侧栏（单色高对比图标 + 弹簧滑行激活囊）、对称定心单行分组胶囊顶栏（切换视角零位移）、3D 磨砂玻璃文件夹、全站指针防粘连折射分段滑块、阅读器液态一体展开悬浮工具坞与纯 React 响应式泪滴菜单；平台原生快捷键（Windows `Ctrl+K` / `Ctrl+Shift+N`、macOS `⌘K` / `⌘⇧N`）与 Windows UIA 可访问性树及键盘方向键导航全面一致。
- **Tauri v2 无边框桌面壳**：原生悬浮窗控（含独立阅读窗口分屏时的系统按钮智能避让）、系统托盘常驻/退出切换、全局灵感胶囊（任意软件前台秒记并自动归档）、多文档拆出独立桌面窗口、文件关联双击打开与拖放导入，并针对 1360×860 至 2560 宽屏自适应扩展布局。
- **昼夜水彩探索首页与径向景深雾化星环**：顶部随本地时间流动呈现清晨/午后/黄昏/深夜四套水彩氛围，搭配四周散落的微缩书封与摘录卡片**径向景深雾化星环**（内环柔和隐入纸面、外环清晰舒展、70%+ 开放留白、轻呼吸微漂与分层视差、悬停清晰聚焦、零碰撞穿模）；首屏内置「上次阅读进度 + 最近伴读」一键续读卡与光学搜索胶囊。
- **全对象统一 SQLite FTS5 分页检索与深度清洗**：将资料正文、独立随记、划线批注、线索白板与专题空间全部纳入 SQLite `workspace_search_fts`（中文二元分词 + BM25 标题加权 + 专题空间/时间范围/仅标题筛选），支持 `offset + limit` 增量「加载更多」访问全部命中，前后端双保险清洗截断 URL 编码碎片、残缺链接、`###`、`[!NOTE]` 与重复句并精准保留关键词高亮。
- **多窗口保存与恢复**。退出、恢复备份和切换存储目录前，应用会逐窗确认写入结果。保存失败或超时时会取消操作。多窗编辑同一笔记时，应用按字段检测冲突并保留冲突副本。恢复中断后，桌面端会先检查恢复标记，再打开资料库。升级旧版本前请手动保存并退出。
- **自定义存储目录与可校验自愈备份**：在「设置 → 数据与备份」中可自定义**数据目录、日志目录、备份目录**（支持系统文件夹选择、原子清理式非破坏迁移与恢复默认），内置 SHA-256 联合备份校验、桌面配置保留与离线安全恢复（恢复后启动异常自动回滚）；全本地零外部 CDN，API Key 经 Fernet 加密仅留存本机，诊断日志自动脱敏。

### 2. 长文 60fps 精读、双文档对照与 PDF 原件阅读
- **DOCX / PDF 专项排版与 PDF 原件手感**：DOCX 智能区分数据表与长正文格、去重合并单元格与提取文本框；PDF 基于坐标矩阵按视觉顺序重建并默认以高清 PDF.js 原件视图打开，支持阻尼离散缩放（`50%–250%`）、文本层精准选中与逐资料页码自动记忆恢复。
- **长文 60fps 隔离、ScrollSpy 目录与原地引用核对**：正文渲染与划词浮条、批注浮窗、目录状态彻底解耦，数万字长文划词零卡顿；右侧章节目录随滚动自动高亮当前章节；划词工具条与批注弹窗自动贴边防裁切；资料库支持「仅显示归档」筛选与沉浸式藏书票落印（`Esc` 进退专注模式、`Ctrl+F` 页内查找）。
- **双文档对照合成对比卡、并行白板与液态工具坞**：阅读器右侧悬浮工具坞支持液态玻璃一体展开/收起，并与对照资料选择器共享连贯动效；支持按目录分组与模糊筛选选取任意两篇资料并排对照（左右顶栏单行对齐，独立阅读窗口自动避让系统窗控），可一键合成「对比卡」发往线索白板或笔记库，或直接展开并行线索白板与库内关联雷达（浮空岛自动避让右侧工具坞，划词或拖拽正文图片均可直接落板）。

### 3. 三栏桌面笔记室、IME 零误触写作与多级标签网络
- **中文写作手感与原生撤销栈保护**：在中文拼音输入法（IME）组合态彻底屏蔽 `/` 斜杠命令、`[[` 双链、`#` 标签与快捷键误触；通过最小差异增量编辑与回退保护，确保执行斜杠命令、插入双链或调图宽后 `Ctrl+Z` 依然自然逐步撤销；顶部提供安静清晰的「正在保存 / 已落盘 / 失败重试」微状态。
- **富文本粘贴清洗与图片调宽**：粘贴网页富文本/代码块自动转为干净 Markdown；剪贴板截图 `Ctrl+V` 自动哈希去重存入本地附件并支持自由拖拽调宽；编辑/预览双栏同步滚动，离开页面后完整记忆视图模式与上次打开笔记。
- **双向链接、反向链接与右键多级标签树**：支持 `[[资料/概念/笔记]]` 双链实时补全（兼容 Markdown 表格安全转义）、右侧信息栏实时展示「反向链接（Backlinks）」、以及笔记列表右键与标题下方双入口管理 `#父/子标签` 多级折叠分类树。

### 4. 自主 AI 伴读、跨工作区事务整理与分级单合同生成
- **统一工作区自主伴读与长任务跨重启续接**：独立伴读页、阅读器浮窗与右侧停靠面板共用同一助手，可从当前资料、笔记、批注、专题空间、白板或星图概念直接发起目标；助手按需自主规划、查阅与执行，支持中途补充调整要求、随时停止以及应用重启后继续未完成长任务。
- **单指令跨工作区原子写入与跨窗口整组撤销**：支持在一条指令内协同完成多步整理（如修改笔记、新建专题空间、加入成员或更新白板卡片，最多合并 16 项变更至同一事务），写入前自动核对目标状态并输出可追溯的操作回执，支持在操作记录中跨窗口同步整组撤销（字段冲突检测防止覆盖其他窗口的新编辑；可通过 `KNOWNEXUS_AGENT_WRITES=0` 强制全库只读）。
- **透明思考链、工具链、思考强度与聚焦范围**：支持 **关闭 / 轻度 / 标准 / 深度** 四档思考强度动态调节检索预算与推理深度；提供「聚焦当前章节 / 当前划词」轻开关降低长文档噪音与 Token 消耗；实时展示结构化多步**工具调用轨迹**、可折叠**模型思考链**与**上下文窗口环形仪表**。
- **按需折叠的干净引用与全宽历史栏**：回答引用区默认收束为单行「引用 N 处来源」轻胶囊按需展开并自动清洗原始 Markdown 噪音（行内 `[1]` 角标仍支持悬停原地展开前后文微预览与直跳原文）；历史会话栏操作按钮改为悬停渐变覆盖层释放完整标题宽度，支持重命名/置顶/搜索、浮空岛 ↔ 停靠分屏无缝承接、整段对话沉淀为笔记以及一键拆成白板卡片组。
- **模型能力分级单合同生成与逐段事实核验**：自动识别 `compact`（本地小模型）与 `standard`（主流云端/强模型）分档（支持 `LLM_CAPABILITY_TIER` 环境变量覆写）；全模型统一单 JSON 合同由 Python 确定性渲染 Markdown / Mermaid 消除输出截断，内置零基编号归一化、占位语拦截与长文档限定条件保真；强模型默认启用独立关系抽取（核对原文方向）及问答逐段语义核验 + 数值复算 + 单段异常局部隔离。
- **通用模型适配与 15 组一键预设**：同时支持 **OpenAI 兼容（`/chat/completions`）**、**Anthropic 兼容（`/messages`）**、DeepSeek 原生与 Moonshot 原生协议；内置 **OpenCode Go / Zen**、DeepSeek、OpenAI、Anthropic Claude、Google Gemini、OpenRouter、硅基流动、阿里百炼、智谱 BigModel、火山方舟、Ollama / LM Studio 本机免密钥预设，支持**一键拉取模型列表**与**实测连通性（含协议自动纠偏建议）**。

### 5. 空间线索白板、概念星图与双格式导出
- **视觉减法、精确原文追滚与直觉操控**：左侧精简 6 钮核心工具坞 +「更多工具」浮层，配色与手绘/多选工具按任务态渐进披露，释放 85%+ 纯净画布；原文高亮抽屉采用精确容器追滚与视口可见性实测校验，打开即直达高亮段落；全操作接入统一原子级 `Ctrl+Z / Ctrl+Y`（输入框聚焦不冲突），支持按住 `Space` 拖画布、方向键 `1px` / `Shift+方向键 10px` 精准微调、拖拽 `6px` 智能对齐吸附参考线，以及分组框、卡片栈、章节分隔线、图片卡与框选批量改色。
- **丝滑手绘涂鸦与白板收敛成文**：手绘引擎采用缩放自适应抽稀 + 高斯去噪 + Chaikin 细分 + 凸包保形 B 样条贝塞尔曲线，缩放到 60% 依然圆润无锯齿；支持一键将白板按「章节分隔线 → 分组框 → 卡片栈 / 便利贴」汇总导出为结构化 Markdown 笔记，实现“发散整理 → 收敛成文”。
- **资料库智能整理提案箱与长列表虚拟化**：内置本地优先的「整理提案箱」（零云端调用，支持万条资料快速增量扫描），自动识别网页标题去噪、专题空间归类、随记资料补链、重复资料并排对照与概念同义核对，支持跨页勾选、差异预览确认与整批安全撤销；资料库网格/列表与提案箱均采用窗口化虚拟渲染，千级条目瞬时切页。
- **AI 伴读跨版本联动、四级权限与原子事务撤销**：引用角标直达对应历史资料版本、并排对照原文、原白板定位或星图聚焦，并可一键返回原阅读位置；伴读创作与整理采用「查询 / 视图联动 / 确认创作 / 整理提案」四级权限，支持单事务跨对象写入（随记 + 白板卡片组 + 专题归属）及可追溯操作记录整组撤销。
- **全库概念星图（万节点流畅缩放、合并撤销与关系审核）与水彩海报导出**：基于 Sigma WebGL 呈现跨文档概念网络、加权领域聚类、图例内嵌核心概念导航、缩放自适应标签分级（万节点缩放零长帧）、概念合并与完整来源支撑撤销、关系审核抽屉与「生长回放（Timelapse）」；列表视图自动清洗内部生成痕迹，聚焦**跨资料枢纽频次、已沉淀/已收录状态与关联连接度**；支持将包含文字卡、图片卡与手绘涂鸦的整张白板或学习周报/藏书票导出为高清 PNG（支持复制图片、系统「另存为」与一键打开目录）。

---

## 系统架构

```mermaid
flowchart LR
    subgraph Desktop["Tauri v2 原生桌面壳 (Rust)"]
        Win["多窗口 / 托盘 / 全局快捷键"]
        Prefs["目录与关闭偏好持久化"]
        Guard["Sidecar 生命周期与安全恢复"]
    end

    subgraph Frontend["前端工作台 (React 19 + TS 5.9 + Vite 7)"]
        UI["探索 / 资料库 / 阅读器 / 笔记室 / 白板 / 星图"]
        Bridge["desktopBridge + X-KnowNexus-Token"]
    end

    subgraph Sidecar["本地 Python Sidecar (FastAPI + LangGraph)"]
        Parser["DOCX / PDF / MD / RST / HTML 解析器"]
        RAG["全文 FTS5 索引 + 流式 AI 伴读 + 脉络生成"]
        LLM["多协议模型网关 (OpenAI / Anthropic / Native)"]
    end

    subgraph Storage["用户本地数据目录 (可自定义位置)"]
        DB[("SQLite 数据库\n(资料 / 批注 / 笔记 / 白板 / 概念)")]
        Obj["source_objects / note_attachments"]
        Vault["secrets/vault.key (Fernet 加密)"]
        Bak["独立 SHA-256 联合备份目录"]
    end

    Desktop <--> Frontend
    Frontend <-->|"HTTP + Sidecar Token"| Sidecar
    Sidecar <--> Storage
```

---

## 快速开始

### 方式一：下载 Release 安装包（推荐）

前往仓库 **[Releases](https://github.com/lalala1314521/KnowNexus-Desktop/releases)** 页面下载对应平台的最新版本安装包并安装运行。

### 方式二：从源码构建与运行

#### 前置环境
- **Python** `>= 3.13` + [`uv`](https://docs.astral.sh/uv/)
- **Node.js** `>= 20` + `npm`
- **Rust** 工具链（`cargo`）与系统 WebView（Windows 需 Edge WebView2 Runtime）

#### 1. 安装依赖与构建前端
```powershell
# 安装 Python Sidecar 后端依赖
uv sync

# 安装前端依赖并构建桌面端产物（输出至 src-tauri/dist）
cd frontend
npm ci
npm run build:desktop
cd ..
```

#### 2. 启动桌面应用（开发 / 本地运行）
```powershell
cd src-tauri
cargo run
```

> **提示**：首次打开后，可在应用内「设置 → AI 模型 → 新增模型」中任选 **OpenCode Go / DeepSeek / Claude / Gemini / Ollama** 等预设配置模型，API Key 仅加密保存在本机，无需手改 `.env`。
>
> 如需以浏览器 Web 模式运行，可在仓库根目录执行 `npm --prefix frontend run build` 后运行 `uv run python -m app.main`。

#### 3. 构建 Release 桌面可执行文件 / 安装包
```powershell
# 1. 构建桌面端前端静态资源
npm --prefix frontend run build:desktop

# 2. 编译 Rust Release 原生可执行程序（输出至 src-tauri/target/release/knownexus-desktop.exe）
cd src-tauri
cargo build --release
cd ..

# 如已安装 Tauri CLI，可直接打包 NSIS / MSI 安装包：
# npx --yes @tauri-apps/cli@2 build
```

---

## 技术栈与语言构成

| 层级 | 主要语言 | 核心框架与职责 |
| :--- | :--- | :--- |
| **原生桌面壳** (`src-tauri/`) | **Rust** | Tauri v2、多窗口与托盘管理、全局快捷键、自定义存储目录与 Sidecar 生命周期管理 |
| **前端工作台** (`frontend/`) | **TypeScript / React / CSS** | React 19、Vite 7、Tailwind CSS 4、React Flow、Sigma WebGL、PDF.js、本地 KaTeX |
| **本地 AI Sidecar** (`app/`) | **Python 3.13** | FastAPI、LangGraph / LangChain、多协议 LLM 网关（OpenAI / Anthropic / 原生）、DOCX/PDF 解析与 SQLite FTS5 |

---

## 目录结构

```text
KnowNexus-Desktop/
├── src-tauri/                  # Tauri v2 Rust 桌面壳（托盘、快捷键、独立窗口、自定义目录与 Sidecar 管理）
├── frontend/                   # React 19 + TypeScript 5.9 + Vite 7 原生桌面 UI 源码与 V2 契约测试
├── app/                        # 本地 Python Sidecar 后端（FastAPI / LangGraph / 多协议 LLM / 解析器 / SQLite）
├── tests/                      # 后端单元测试（文档解析、模型协议、桌面配置、Sidecar 鉴权、工作区持久化）
├── docs/                       # 面向用户的图文展示与使用指南
│   ├── FEATURE_SHOWCASE.md     # 项目图文功能导览（简体中文）
│   ├── FEATURE_SHOWCASE.en.md  # Visual Feature Showcase (English)
│   ├── USER_GUIDE.md           # 用户使用指南
│   └── images/                 # 展示截图（全部基于合成演示数据，无个人数据）
├── data/                       # 本地运行时目录（已 gitignore，仅保留 .gitkeep）
├── .github/workflows/          # 自动化 Release 打包工作流
├── pyproject.toml              # Python 项目与依赖声明
└── uv.lock                     # Python 锁定文件
```

---

## 开发与质量验证命令

```powershell
# 前端严格类型检查与双端构建
cd frontend
npx tsc -b --pretty false
npm run build
npm run build:desktop

# 前端 V2 契约、逻辑与首屏包体预算测试（入口 JS < 500 KiB，CSS < 60 KiB）
npm run test:v2
cd ..

# Rust 桌面壳静态检查与单元测试
cd src-tauri
cargo check --all-targets
cargo test --lib
cd ..

# Python 后端完整单元测试（全对象 FTS5 检索与摘要清洗、长文 RAG、网页抓取、推理遥测、解析器、模型协议、配置、鉴权与持久化）
uv run python -m unittest tests.test_generation_postprocess tests.test_search_snippets -v
uv run python -m unittest tests.test_long_doc_rag_and_galaxy tests.test_generation_frozen_and_web_search tests.test_audit_backend_fixes tests.test_web_fetcher_and_images tests.test_ask_reasoning_telemetry tests.test_search tests.test_doc_parser_and_models tests.test_model_profiles tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
```

---

## 相关文档

- **[项目图文功能导览（中文）](docs/FEATURE_SHOWCASE.md)** | **[Visual Feature Showcase (English)](docs/FEATURE_SHOWCASE.en.md)** — 9 大核心工作区实景截图与完整使用流程
- **[用户使用指南（USER_GUIDE.md）](docs/USER_GUIDE.md)** — 详细功能说明与快捷键速查
- **[English README](README.en.md)** — Complete English documentation

---

## 开源协议

Copyright © 2026 lalala1314521. 本项目基于 [Apache License 2.0](LICENSE) 开源，归属声明见 [NOTICE](NOTICE)。
