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

**KnowNexus Desktop** 面向学生、科研人员与知识工作者，将散落的 PDF、DOCX、Markdown、网页、视频字幕与零散随记统一沉淀在本地 SQLite 与内容寻址原件库中，通过 **「探索首页 → 资料阅读与 AI 伴读 → 三栏笔记室 → 空间线索白板 → 概念星图」** 闭环，让资料吸收、结构化整理与长期知识串联在一个原生桌面应用内完成。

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

### 1. 原生桌面体验、昼夜水彩探索与本地数据主权
- **Tauri v2 无边框桌面壳**：原生悬浮窗控、系统托盘常驻/退出切换、全局灵感胶囊（`Alt+Space` / `Ctrl+Shift+N` 任意软件前台秒记并自动归档）、多文档拆出独立桌面窗口、文件关联双击打开与拖放导入。
- **昼夜水彩探索首页与全字段检索**：顶部随本地时间流动呈现清晨/午后/黄昏/深夜四套水彩氛围，搭配 3D 实体卡纸微倾星环浮空卡；支持文件名、路径、正文、随记与白板的精确及模糊联合检索。
- **自定义存储目录与可校验备份**：在「设置 → 数据与备份」中可自定义**数据目录、日志目录、备份目录**（支持系统文件夹选择、切换数据目录时自动非破坏性迁移与恢复默认），内置 SHA-256 联合备份校验与离线安全恢复。
- **全本地零外部 CDN**：SQLite 9 表持久化工作区、内容寻址原件存储、本地 KaTeX 字体，所有 API Key 经 Fernet 加密仅留存于本机。

### 2. 多格式文档深度解析、双文档对照与沉浸阅读
- **DOCX / PDF 专项排版适配**：DOCX 智能区分数据表与表单/任务书长正文格、去重合并单元格、提取文本框与软换行；PDF 基于坐标矩阵按真实视觉阅读顺序重建（支持双栏检测、字号标题与内联项符号拆分），默认以高清 PDF.js 原件视图打开并支持一键切回智能排版或「重新解析」。
- **双文档并排对照与库内关联雷达**：阅读时可按文件夹分组与模糊筛选选取库内任意资料并排对照精读；本地 FTS5「库内关联雷达」自动发现跨文档撞车知识点，支持一键并排对照或直接拉入空间白板并绘制原文 ↔ 白板贝塞尔引力连线（划词拖向右侧边缘亦可自动唤醒白板）。
- **藏书票自动落印与专注模式**：读完文档自动触发水彩墨晕「已读落印」盖章并支持记录一句读后感，持久沉淀到资料库「已落印」筛选与「我的藏书票印册」；支持一键进入/退出沉浸专注模式（`Esc`）、居中栏边缘拖拽调宽与 `Ctrl+F` 悬浮页内查找。

### 3. 三栏桌面笔记室与知识双向链接
- **结构化写作工具**：支持 `/` 斜杠命令面板、14 项快捷格式、4 套常用模板、纸面排版预设、`[[资料/概念/笔记]]` 双链实时补全、`#父/子标签#` 嵌套标签树与实时分栏 KaTeX 预览。
- **剪贴板图片本地落盘**：在编辑器中直接 `Ctrl+V` 粘贴截图，自动哈希去重存入本地附件目录并在 Web 与 Tauri 鉴权模式下安全渲染。

### 4. AI 深度伴读工作台与多协议模型中心
- **透明思考链、工具链与思考强度控制**：支持 **关闭 / 轻度 / 标准 / 深度** 四档思考强度动态调节检索预算与模型推理深度；实时展示结构化多步**工具调用轨迹**（策略规划、原文分块检索、批注检索、脉络检索、联网检索）与可折叠**模型思考链**，并在输入栏提供**上下文窗口使用环形仪表与 Token 构成明细**。
- **浮窗 ↔ 右侧分屏无缝承接与对话沉淀**：阅读器中 AI 伴读浮空岛与右侧停靠分屏切换时，正在流式输出或已生成的回答、思考链与引用完整保留不中断；支持引用定位原文、单轮编辑重发及整段对话一键沉淀为笔记。
- **通用模型适配与 15 组一键预设**：同时支持 **OpenAI 兼容（`/chat/completions`）**、**Anthropic 兼容（`/messages`）**、DeepSeek 原生与 Moonshot 原生协议；内置 **OpenCode Go / Zen**、DeepSeek、OpenAI、Anthropic Claude、Google Gemini、OpenRouter、硅基流动、阿里百炼、智谱 BigModel、火山方舟、Ollama / LM Studio 本机免密钥预设，支持**一键拉取模型列表**与**实测连通性（含协议自动纠偏建议）**。

### 5. 空间线索白板、概念星图与水彩海报导出
- **自由线索白板**：支持双击建卡、自由拖拽编组、彩色关系连线、摘录卡片与右侧滑出原文高亮抽屉对照研读。
- **全库概念星图与时光回放**：基于 Sigma WebGL 呈现跨文档概念网络、领域聚类、缩放自适应标签、概念路径探索与按时间演进的「生长回放（Timelapse）」。
- **水彩海报与藏书票导出预览**：支持将空间白板、学习周报或单枚实体藏书票渲染为高清 PNG，内置预览弹窗（支持一键复制图片、桌面端原生「另存为」路径选择、保存后显示完整路径并支持一键「打开所在文件夹」）。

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

# Python 后端单元测试（检索、推理遥测、文档解析、模型协议、配置、鉴权、工作区持久化）
uv run python -m unittest tests.test_ask_reasoning_telemetry tests.test_search tests.test_model_profiles tests.test_doc_parser_and_models tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
```

---

## 相关文档

- **[项目图文功能导览（中文）](docs/FEATURE_SHOWCASE.md)** | **[Visual Feature Showcase (English)](docs/FEATURE_SHOWCASE.en.md)** — 9 大核心工作区实景截图与完整使用流程
- **[用户使用指南（USER_GUIDE.md）](docs/USER_GUIDE.md)** — 详细功能说明与快捷键速查
- **[English README](README.en.md)** — Complete English documentation

---

## 开源协议

本项目基于 [Apache License 2.0](LICENSE) 开源。
