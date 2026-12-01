# KnowNexus Desktop（脉络桌面端）

**KnowNexus Desktop** 是面向 Windows / macOS 的原生桌面端个人知识工作台，采用 **Tauri v2 (Rust) + React 19 / TypeScript + 本地 Python Sidecar (FastAPI / LangGraph / SQLite)** 架构，所有资料、划线批注、独立随记、空间分组、白板布局与知识图谱全部本地 SQLite 持久化。

## 核心特性

- **无边框原生桌面体验**：支持 Windows 11 悬浮窗控（`— □ ×`）与 macOS 原生风格红绿灯、系统托盘常驻、全局快捷键快速捕笔记（`Ctrl+Shift+N`）、多文档拆出独立桌面窗口与全局文件拖放导入。
- **Things 3 × Craft 空间导航 + Cosmos 探索首页**：顶部多空间快速切换、语义色彩图标、Bear 嵌套 `#父/子标签#` 树、实体书封画廊书架（Literal 风格）与 mymind 记忆重逢漫游（Serendipity，支持真实置顶留存）。
- **Bear 三栏桌面笔记室**：高对比深炭 `#23252A` 嵌套标签栏 + 纯白 3px 珊瑚红激活条列表 + 零重工具条画廊写作纸面，支持 `[[资料/概念/笔记]]` 双链实时补全、Bear 玻璃浮层大纲/反链与独立随记置顶。
- **高自由度侦探办案线索网**：全屏自由拖拽线索板 + 大头针卡片 + 珊瑚红聚焦线索连线；单击任意线索卡即在右侧滑出无边界纸面抽屉，自动定位并脉冲高亮原文对应段落。
- **全库知识星图与伴读复习台**：Sigma WebGL 知识星图、单/跨文档语义关系投影与路径探索、引用可定位 AI 伴读问答，以及基于 FSRS 的闪卡 / 划线 / 概念配对 / 费曼复习台。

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
├── docs/                # 桌面端 UI 设计蓝图、工程规范与维护手册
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

# 前端 V2 契约、逻辑与桌面桥接测试（25 项）
npm --prefix frontend run test:v2

# Rust 桌面壳检查与单测（7 项）
cd src-tauri
cargo check --all-targets
cargo test --lib
cd ..

# Python Sidecar 与工作区持久化测试（13 项）
uv run python -m unittest tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v
```

---

## 相关文档

- 桌面端 UI 概念设计与交互蓝图：[docs/DESKTOP_UI_DESIGN.md](docs/DESKTOP_UI_DESIGN.md)
- 工程规范与验证门禁：[docs/PROJECT_STANDARDS.md](docs/PROJECT_STANDARDS.md)
- 日常运维与故障排查：[docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- 用户使用指南：[docs/USER_GUIDE.md](docs/USER_GUIDE.md)
