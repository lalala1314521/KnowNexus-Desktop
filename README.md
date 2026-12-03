# KnowNexus Desktop（脉络桌面端）

**KnowNexus Desktop** 是面向大学生、职业工作者与科研工作者的原生桌面端**个人资料库、笔记/随记库与深度阅读工作台**，采用 **Tauri v2 (Rust) + React 19 / TypeScript + 本地 Python Sidecar (FastAPI / LangGraph / SQLite)** 架构，把散落各处的论文、文档、网页与零散笔记统一沉淀在本地 SQLite 中，并用大模型打通检索、串联与深度吸收。

## 核心特性

- **无边框原生桌面体验**：支持 Windows 11 悬浮窗控（`— □ ×`）与 macOS 原生风格红绿灯、系统托盘常驻、全局快捷键快速捕笔记（`Ctrl+Shift+N`）、多文档拆出独立桌面窗口与全局文件拖放导入。
- **空间化导航与探索首页**：顶部多空间快速切换、语义色彩图标、嵌套 `#父/子标签#` 树、实体书封画廊书架与随机重温（支持真实置顶留存）。
- **三栏桌面笔记室**：高对比深炭 `#23252A` 嵌套标签栏 + 纯白 3px 珊瑚红激活条列表 + 零重工具条画廊写作纸面，支持 `[[资料/概念/笔记]]` 双链实时补全、玻璃质感浮层大纲/反链与独立随记置顶。
- **高自由度线索白板**：全屏自由拖拽线索板 + 大头针卡片 + 珊瑚红聚焦线索连线；单击任意线索卡即在右侧滑出无边界纸面抽屉，自动定位并脉冲高亮原文对应段落。
- **全库概念星图与 AI 伴读工作台**：Sigma WebGL 概念星图、单/跨文档语义关系投影与路径探索、PDF 原件阅读与框选标注、全库统一检索与引用可定位的 AI 深度伴读问答。

---

## 快速开始

### 前置环境

- **Python** `>= 3.13` + [`uv`](https://docs.astral.sh/uv/)
- **Node.js** `>= 20` + `npm`
- **Rust** 工具链（`cargo`）与系统 WebView（Windows 需 Microsoft Edge WebView2 Runtime）

### 1. 初始化依赖

```powershell
# 1. 安装 Python Sidecar 后端依赖
uv sync

# 2. 安装前端依赖并构建桌面端产物（输出至 src-tauri/dist）
cd frontend
npm ci
npm run build:desktop
cd ..
```

### 2. 配置模型密钥（本地不入库）

在根目录创建 `.env`（或在应用内「工作台设置」中配置模型 Profile）：

```env
DEEPSEEK_API_KEY=your_api_key_here
```

### 3. 启动桌面应用

```powershell
cd src-tauri
cargo run
```

> 如需以本地 Web / PWA 模式运行，可在仓库根目录执行 `npm --prefix frontend run build` 后运行 `uv run python -m app.main`。

---

## 目录结构

```text
KnowNexus-Desktop/
├── src-tauri/           # Tauri v2 Rust 桌面壳（托盘、全局快捷键、独立窗口、Sidecar 鉴权启动）
├── frontend/            # React 19 + TypeScript 5.9 + Vite 7 原生桌面 UI 源码与 V2 契约测试
├── app/                 # 本地 Python Sidecar 后端（FastAPI / LangGraph / SQLite 持久化与静态回退）
├── tests/               # 后端单元测试（桌面配置、Sidecar 鉴权、工作区持久化等）
├── docs/                # 工程规范、实施计划、UI 设计说明、术语表、维护手册与用户指南
├── data/                # 本地运行时数据（SQLite 数据库、上传原件等，已 gitignore）
├── pyproject.toml       # Python 依赖与项目配置
└── uv.lock              # Python 锁定文件
```

---

## 开发与验证命令

```powershell
# 前端严格类型检查
npm --prefix frontend run build:desktop
npx --prefix frontend tsc -b --pretty false

# 前端 V2 契约、逻辑与桌面桥接测试
npm --prefix frontend run test:v2

# Rust 桌面壳检查与单测
cd src-tauri
cargo check --all-targets
cargo test --lib
cd ..

# Python Sidecar 与工作区持久化测试
uv run python -m unittest tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
```

---

## 相关文档

- 当前实施计划（工作包、里程碑与进度）：[docs/DESKTOP_PARITY_PLAN.md](docs/DESKTOP_PARITY_PLAN.md)
- 已落地的 UI 重构设计说明：[docs/STUDIO_UI_REFACTOR_PLAN.md](docs/STUDIO_UI_REFACTOR_PLAN.md)
- UI 概念稿（非验收基线）：[docs/DESKTOP_UI_DESIGN.md](docs/DESKTOP_UI_DESIGN.md)
- 工程规范与验证门禁：[docs/PROJECT_STANDARDS.md](docs/PROJECT_STANDARDS.md)
- 用户术语表：[docs/TERMINOLOGY.md](docs/TERMINOLOGY.md)
- 日常运维与故障排查：[docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- 用户使用指南：[docs/USER_GUIDE.md](docs/USER_GUIDE.md)
