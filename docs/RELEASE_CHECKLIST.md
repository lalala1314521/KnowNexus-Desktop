# KnowNexus Desktop 发布检查单（Release Checklist）

> **v0.7.2 全格式结构化解析、PDF 划词与白板素材升级**　引入 PDFium 多栏/多级表格解析与 27 种格式结构分窗，修复 PDF.js 旋转、跨页与避图划词，支持检索上下文命中角标、白板 Markdown 表格卡、原件区域裁剪回跳及长文重点覆盖提升（三篇对照最终覆盖率 80.0%，2,575 处坐标全部精确匹配）。跨章低孤立率关系与通用主问题综合能力留待 `v0.7.3` 做减法重构，正式 `v0.7.2` 安装包与校验值以 [GitHub Release](https://github.com/lalala1314521/KnowNexus-Desktop/releases/tag/v0.7.2) 为准。

> **v0.7.1 长文脉络修复**　[长文截断与漏节验收](GENERATION_0_7_0_JAVA_ACCEPTANCE.md) · [正文关系与主问题验收](GENERATION_0_7_0_SEMANTIC_ACCEPTANCE.md)。两份记录中的本地试验包沿用 0.7.0，正式 0.7.1 安装包和校验值以 [GitHub Release](https://github.com/lalala1314521/KnowNexus-Desktop/releases/tag/v0.7.1) 为准。升级后已有脉络保持不变，重新生成时应用新逻辑。

### v0.7.1 后续跟踪

> [概念、事实和证据分层验收](GENERATION_0_7_1_FACTS_ACCEPTANCE.md) 同文重跑，模型表述覆盖从 40 节增至 61 节，程序补录从 30 节减至 2 节。完整中间版跨小节关系从 4 组增至 8 组，跨大章从 1 组降至 0 组。修订版关系核验遇到 HTTP 402。下列三项需继续核对孤立事实、跨大章依据和模型原生主问题。

> [原子卡片与跨章关系同文复测](GENERATION_0_7_1_ATOMIC_ACCEPTANCE.md) 已完成第一轮实现与验证。修订版 199 张卡中 175 张孤立，跨大章两条线对应同一个实例且依赖补取。补取前覆盖从 58 节降至 54 节，备选主问题通过核验。以下三项保留跟踪。

- [ ] **卡片粒度与概念身份**。同文回放仍有 177/202 张正文卡孤立。优先区分单一事实、比较维度和多主体陈述，保留适用范围和原文坐标。分别复核正文卡覆盖率与错误连线，禁止用邻接、同词或固定连线数填补空缺。
- [ ] **跨章节关系**。分批提取可能遗漏远距离证据。优先检查同一概念在不同小节的解释、条件和反例，核对两端引文及方向，单独复查重复表述与支撑关系。
- [ ] **全文主问题**。本次综合问题的前提未通过核验，回退题目能点出 JMM、volatile 和线程池。后续要验证同一问题能否串联跨节证据并保留限定条件，区分模型原生问题和程序回退。

> **历史验收**　[v0.7.0 试用与发布验收](RELEASE_0_7_0_ACCEPTANCE.md) 记录本地安装包、同格式覆盖升级、伴读操作和剩余验证范围。正式发布前需按最终分发文件重新核对校验值。
>
> **下文为历史记录**　v0.6.3 的核验基线为 `codex/architecture-closure @ db4d3cd`，核验日期为 2026-12-27。详见 [v0.6.3 实测日志](RELEASE_0_6_3_ACCEPTANCE.md)。

---

## 1. 版本号与锁定文件一致性（10/10 已核对通过）

核对范围：Windows 本地工作区 `codex/architecture-closure @ db4d3cd`（2026-12-27 静态核对 + 锁校验）。

- [x] `pyproject.toml`（`version = "0.6.3"`，第 3 行）
- [x] `uv.lock`（`learning-context-agent` 节点 `version = "0.6.3"`，第 784–785 行；`uv lock --check --offline` 已在 `db4d3cd` 通过）
- [x] `app/web/routers/system.py`（`APP_VERSION = "0.6.3"`，第 42 行）
- [x] `app/web/server.py`（`FastAPI(..., version=APP_VERSION)`，第 204 行动态复用 `0.6.3`）
- [x] `frontend/package.json`（`"version": "0.6.3"`，第 4 行）
- [x] `frontend/package-lock.json`（顶层 `"version": "0.6.3"` 与 `packages[""].version = "0.6.3"`，第 3、9 行）
- [x] `src-tauri/Cargo.toml`（`version = "0.6.3"`，第 3 行）
- [x] `src-tauri/Cargo.lock`（`knownexus-desktop` 节点 `version = "0.6.3"`，第 2090–2091 行；`cargo check --locked --offline --all-targets` 已在 `db4d3cd` 通过）
- [x] `src-tauri/tauri.conf.json`（`"version": "0.6.3"`，第 4 行）
- [x] `.github/workflows/release.yml`（`workflow_dispatch` 默认 `tag: "v0.6.3"`、`@tauri-apps/cli@2.10.0` 精确锁定、中英文 Release Notes 已覆盖 `v0.6.3` 与 P5-E，零第三方对标品牌名，`SHA256SUMS.txt` 与原生命令 fail-fast 门禁已通过 8/8 故障注入）

---

## 2. 自动化构建与回归门禁

本轮重建了前端、冻结后端和桌面壳，并复核构建产物。锁文件检查、Rust 全目标检查及 **579/579** 项测试沿用 `db4d3cd` 的[验收记录](RELEASE_0_6_3_ACCEPTANCE.md)，未重复运行。

- [x] 前端严格类型检查：`cd frontend && npx tsc -b --pretty false`（0 errors）
- [x] 前端双端构建：
  - [x] Web 产物：`app/web/static/app/`（`base = /static/app/`，181 个资源文件，`index.html` 指向 `index-CTOsm9IP.js` 与 `index-BWQ3kxvo.css`）
  - [x] Desktop 产物：`src-tauri/dist/`（`base = ./`，181 个资源文件，`index.html` 指向 `index-WT-42Aya.js` 与 `index-BWQ3kxvo.css`）
- [x] 前端契约与性能预算测试：`cd frontend && npm run test:v2`（**221/221** 通过）
  - [x] 入口 JS `< 512,000 B`（`500 KiB`）：实测 Web `239,482 B`（约 `233.9 KiB`）、Desktop `239,361 B`（约 `233.8 KiB`）
  - [x] 入口 CSS `< 61,440 B`（`60 KiB` 红线）：实测 Web & Desktop 均为 `58,168 B`（约 `56.8 KiB`，满足红线；后续版本可再拆减至 `< 45 KiB`）
  - [x] 懒加载 chunk 实测验证通过：`SearchPage`（`19,489 B`）、`TrashPage`（`7,965 B`）、`PdfOriginalViewer`（`30,798 / 30,828 B`）、`RelationGraphCanvas`（`124,218 / 124,200 B`）、`MathMarkdownPlugin`（`276,629 B`）均在双端独立拆分
  - [x] 构建产物与源码卫生扫描通过：`app/web/static/app/` 与 `src-tauri/dist/` 零外部 CDN（`fonts.googleapis.com` / `fonts.gstatic.com` / `cdn.jsdelivr.net` / `unpkg.com` / `cdnjs.cloudflare.com` 命中 `0`）；`frontend/src/v2/` 零原生 `<select>`、零 `any`、零 `@ts-ignore`
- [x] 桌面壳检查与单测：`cd src-tauri && cargo check --locked --offline --all-targets && cargo test --locked --offline --lib`（**57/57** 通过；已知非阻塞项：Rust `STATIC_VCRUNTIME` 弃用警告，延后至下一版处理）
- [x] 后端发布矩阵与发布门禁全量单测：
  - [x] `.github/workflows/release.yml` 29 个后端测试模块分组全量运行（含原 12 核心模块、星图快照/一致性、字段冲突/桌面并发、AI 权限提案/操作历史、资料库整理提案箱、备份/回收站、模型分档与问答核验）：**293/293** 通过
  - [x] 发布流水线 PowerShell 故障注入单测 `scripts.test_release_workflow_gate`：**8/8** 通过
- [x] 术语与仓库卫生检查（2026-12-27 实测扫描）：
  - [x] `git ls-files data/ .env` 仅包含 `data/.gitkeep`，未跟踪或提交任何用户数据库与 `.env` 密钥；工作区原有的 4 个未跟踪实验/方案项保持隔离
  - [x] `README.md`、`README.en.md`、`docs/USER_GUIDE.md`、`docs/FEATURE_SHOWCASE.md`、`docs/FEATURE_SHOWCASE.en.md`、`.github/workflows/release.yml` 及 `frontend/src/v2/` 用户可见文案符合 [TERMINOLOGY.md](TERMINOLOGY.md)（零对标产品名残留）

---

## 3. 安装包、签名与系统集成

本轮在原生 Windows 隔离目录运行独立 AppID 的 Release 壳，未在开发宿主机安装或卸载。下文 Wine 结果归属旧包。本轮 WSL 未发现可用的 Wine 或 Xvfb，同格式升级未复测。

- [x] Windows x64 正式标识双包已从 `db4d3cd` 重建，PyInstaller Sidecar 冒烟通过。已覆盖本地候选包并回读核对 `SHA256SUMS.txt`，详见[验收记录](RELEASE_0_6_3_ACCEPTANCE.md)。
  - MSI 53,453,900 B，SHA-256 `cc75003dcd0afcf77b8bfc681d9ad306ce682a0a54ca095e488e0baca5e84b97`
  - NSIS 41,136,676 B，SHA-256 `cc5d0db90e1c3dc49001311a8bd4da2e308366a18101972175677f77d1501ab3`
- [ ] 安装/升级覆盖旧版本（同格式 `MSI → MSI` 或 `NSIS → NSIS`）时，用户数据目录不受影响（*Wine 隔离已验证 `0.6.2 → 0.6.3` 数据 6/6 一致；原生 Windows UAC 安装与同格式覆盖待独立环境点检*）
- [ ] 卸载与覆盖安装检查：正常终止 Sidecar、移除安装目录与快捷方式，保留用户数据目录（*Wine 隔离已验证 NSIS 零残留、MSI 遗留 `sidecar/_internal/VCRUNTIME140_1.dll`；原生 Windows 实机卸载及是否仍残留该 DLL 待独立环境点检*）
- [ ] 文件关联检查：双击 `.pdf`、`.md`、`.docx`、`.txt` 可拉起 KnowNexus、暂存至 `inbox/` 并自动导入打开；已运行时复用单实例聚焦（*待原生 Windows 独立环境点检*）
- [ ] 深链检查：`knownexus://source/<id>`、`knownexus://search?q=...` 在冷启动与热运行两种状态下均能正确跳转（*待原生 Windows 独立环境点检*）
- [ ] 窗口关闭、托盘与退出前落盘（Flush-on-Exit）检查：
  - [x] 主窗、独立工作区与快捷捕获窗同时退出。实测本地存储配额不足时中止退出并保留草稿，恢复配额后重试正常退出，未残留 Sidecar。重启读回最终标题及草稿。超时场景沿用既有故障注入结果。
  - [ ] 切换为“驻留托盘”后关闭窗口瞬时隐藏至托盘，托盘可恢复 / 打开设置 / 退出（*待原生 Windows 独立环境点检*）
  - [ ] 拖拽缩放/最大化重启后几何位置恢复；副屏拔掉后回退到主屏居中（*非 `v0.6.3` 阻塞项，单屏几何恢复可在独立环境点检中顺带确认*）

---

## 4. 数据安全、容错隔离与性能基线

- [x] 写入失败提示与模块级容错（已在 `db4d3cd` 源码审核与 221 项前端单测、跨窗并发用例中验证）：
  - [x] 写入失败、跨窗字段冲突副本保存失败均显式提示并保留未保存内容支持单条 Toast 重试；专题重复自定义 ID 映射 HTTP `409`
  - [x] 阅读器 / PDF / AI 伴读 / 白板 / 笔记 / 星图均具备局部 ErrorBoundary 容错隔离与单区恢复
- [x] 删除与回收站（后端 `test_trash` + 前端单测 + 跨窗升级数据校验通过）：支持 8 秒内撤销、回收站恢复/永久清除及保留期配置
- [x] 联合备份与离线恢复
  - [x] `backups/` 独立于数据目录，清单与数据库、原件、笔记附件的 SHA-256 均一致。
  - [x] 实测设置页显示「已校验」并允许恢复。篡改清单中的数据库散列后，实际恢复命令拒绝切换。未校验时的按钮禁用逻辑经源码核对。
  - [x] 恢复后保留 `data.pre-restore-*`，两份数据库分别保有预期笔记。偏好与密钥文件逐字节一致，两库均可解密测试密钥。
- [x] 诊断与日志
  - [x] 实测诊断接口和设置页复制文本均脱敏 12/12 条，正常对照可见，未发现测试凭据或真实 Sidecar 令牌。输出在写入系统剪贴板前核对。
  - [x] 点击日志与备份目录的「打开」按钮，分别确认资源管理器选中本次隔离的 `logs`、`backups`。
- [ ] 性能与实测基线
  - [ ] 全新配置首次启动到主窗可交互为 **5,002 ms**，未达到 `< 2,500 ms`。已有配置的后续启动为 1,505–1,676 ms。按冻结范围只记录结果。
  - [x] 空闲工作集主进程 33.07 MB，Sidecar 111.21 MB，合计 **144.28 MB**，低于 400 MB，不含 WebView2 子进程。
  - [x] 全对象 FTS5 统一检索与大库整理（`test_search` / `test_search_snippets` 全过，摘要双端清洗零 Markdown 噪音；万条资料整理热扫描实测约 `278 ms`）
  - [x] 万节点概念星图与核心工作区流畅度（10,000 节点 / 30,000 边实测：缩放 `>50 ms` 长帧为 `0`，点击详情标题中位数 `23 ms`，搜索结果出现 `4 ms`，首次绘制中位数 `1,456.2 ms`）

---

## 5. 本版明确不阻塞项（记录归档，延至下一版）

- **MSI 与 NSIS 跨格式混装互覆**：发布说明与用户指南已明确要求保持同格式升级（`MSI → MSI` / `NSIS → NSIS`）。
- **商业 Windows 代码签名**：开源构建暂未购买 EV/OV 证书，通过随包 `SHA256SUMS.txt` 校验清单与 Release Notes SmartScreen 说明兜底。
- **离线精简系统 WebView2 自动引导安装**：常规 Windows 10/11 已内置 Evergreen WebView2 Runtime。
- **Rust `STATIC_VCRUNTIME` 弃用警告**：不影响编译与运行，延后至下一版统一升级工具链配置时清理。
