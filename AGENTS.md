# KnowNexus Desktop 仓库协作入口

适用范围：本独立桌面端仓库（`KnowNexus-Desktop`）。开始工作时先阅读 [项目规范](docs/PROJECT_STANDARDS.md) 与 [桌面端 UI 设计蓝图](docs/DESKTOP_UI_DESIGN.md)。

- 用户要求优先；在已确认范围内推进，不因本文再次请求已获得的授权。
- 本文件作为规范入口并定义多代理运行规则，不维护第二套设计参数、任务清单或验收结论。
- 修改前检查工作区，保留已有改动。业务代码、本地数据（`data/`）和打包产物（`app/web/static/app/`、`src-tauri/dist/`）各自遵循修改与验证边界。
- 本规范更新不意味着现有代码已合规；不要为了套用规则而修改当前任务以外的代码或用户数据。

---

## 项目重构代理组协作规范

本规范定义本项目在使用 Antigravity 进行重构时的多代理协作协议、职责边界、工作流与质量红线。主代理（Coordinator）及所有子代理均必须遵守本规范；专职子代理定义位于 `.agents/agents/`。

### 1. 项目基础上下文

- **技术栈**：
  - 桌面壳：Tauri v2（Rust、`src-tauri/`），集成系统托盘、全局快捷键、独立多窗口与鉴权 Sidecar 进程管理
  - 后端 Sidecar：Python >= 3.13（`uv` + `uv.lock`）、FastAPI、Uvicorn、LangGraph / LangChain、SQLite
  - 前端：React 19、TypeScript 5.9（`strict`）、Vite 7、React Router 7、Tailwind CSS 4、React Flow (`@xyflow/react`)、ELK (`elkjs`)、Sigma / Graphology
- **目录边界**：
  - 桌面壳：`src-tauri/`（`src-tauri/src/`、`src-tauri/tauri.conf.json`、`src-tauri/capabilities/`；前端桌面产物输出至 `src-tauri/dist/`）
  - 后端业务与 Sidecar：`app/`（入口 `app/main.py`、`app/web/sidecar.py`、`app/web/server.py`；路由与契约 `app/web/routers/`、`app/web/schemas.py`；核心服务 `app/services/`；持久化与仓储 `app/memory/`）
  - 前端业务与基线：`frontend/src/`（API 与类型 `frontend/src/api.ts`、`frontend/src/types.ts`；原生桌面 UI `frontend/src/v2/`；严禁手改打包产物）
  - 文档与规范：`docs/`（工程规范 `docs/PROJECT_STANDARDS.md`、桌面 UI 设计蓝图 `docs/DESKTOP_UI_DESIGN.md`、维护手册 `docs/MAINTENANCE.md`、使用指南 `docs/USER_GUIDE.md`）
  - 测试目录：后端 `tests/`（`unittest`）；前端 `frontend/scripts/*.test.mjs`（`node --test`）；Rust `src-tauri/src/`（`cargo test --lib`）
- **基线验证命令**：
  - 前端类型检查（`frontend/`）：`npx tsc -b --pretty false`
  - 前端双端构建（`frontend/`）：`npm run build`（Web `/static/app/`）与 `npm run build:desktop`（Desktop `src-tauri/dist/`）
  - 前端单元测试（`frontend/`）：`npm run test:v2`
  - Rust 桌面壳检查与单测（`src-tauri/`）：`cargo check --all-targets` 与 `cargo test --lib`
  - 后端单元测试（仓库根目录）：`uv run python -m unittest tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence -v`
- **不可破坏的外部契约**：
  - `/api/v1` HTTP API 路径、HTTP 状态码、`X-KnowNexus-Token` Sidecar 鉴权头与 `ok/data/error` 响应包结构
  - 首屏入口预算：入口 JS `< 500 KiB`（`512,000 B`），入口 CSS `< 60 KiB`（`61,440 B`），零外部 CDN 与零 `any`/`@ts-ignore`
  - SQLite 数据库 Schema、可重复迁移与工作区 9 表持久化契约（测试必须使用临时库，绝不触碰用户 `data/`）
  - 双端静态入口兼容（Web `base = /static/app/`、Tauri Desktop `base = ./`）与路由/深链契约

### 2. 代理组角色、权限与模型分配矩阵

| 角色名 | 定位 | 工作区模式 | 权限级别 | 默认模型（`/teamwork` Swarm 精确指定） | 核心职责 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Coordinator（主代理）** | 总控与调度 | 主工作区 | 全权限 | 会话主模型（推荐 `Gemini 4 Neon (High)`） | 维护重构总览、拆解切片、分配文件所有权、合并改动、向用户汇报 |
| **refactor-architect** | 架构盘点与设计 | `inherit` | 只读 | `gemini-4-neon-xhigh`（**Gemini 4 Neon (XHigh)**） | 分析现有耦合与依赖图、制定分步重构计划、定义接口契约与切片边界 |
| **refactor-worker** | 重构执行者（可并行多个） | `share` | 读写 + 命令 | `gemini-4-neon-high`（**Gemini 4 Neon (High)**） | 严格按单个任务单重构指定文件，补齐对应单元测试，不越权改其他模块 |
| **refactor-verifier** | 回归与构建验证 | `inherit` | 只读 + 命令 | `gemini-4-carbon-high`（**Gemini 4 Carbon (High)**） | 运行构建、类型检查和全量/增量测试，输出可复现的验证报告 |
| **refactor-reviewer** | 代码与契约审查 | `inherit` | 只读 | `gemini-4-hydrogen-xhigh`（**Gemini 4 Hydrogen (XHigh)**） | 异构模型独立审查 Diff，检查行为等价性、边界遗漏、命名与架构合规性 |

> 原则：**读、写、验、审分离**。执行重构的代理不得自己批准通过；只读分析与审查代理不得直接修改业务代码。

#### 模型调度约束
1. **授权模型池**：所有重构子代理仅从以下 4 个模型中分配：`gemini-4-neon-high`（Gemini 4 Neon (High)）、`gemini-4-neon-xhigh`（Gemini 4 Neon (XHigh)）、`gemini-4-carbon-high`（Gemini 4 Carbon (High)）、`gemini-4-hydrogen-xhigh`（Gemini 4 Hydrogen (XHigh)）。
2. **生效方式**：Antigravity 的 `.agents/agents/*.md` frontmatter 不支持 `model` 字段；上述精确模型由 Coordinator 在 `/teamwork`（`swarm`）中通过 `model` 参数显式绑定。若以普通单子代理 `invoke_subagent` 调用（仅支持 `inherit`/`pro`/`flash`/`flash_lite` 粗粒度档位），则 `refactor-architect` 与 `refactor-reviewer` 使用 `pro`，`refactor-worker` 使用 `inherit`，`refactor-verifier` 使用 `inherit`（纯日志整理时可用 `flash`）。
3. **动态升降级与异构审查原则**：
   - 特别复杂的核心切片（如状态机重写、跨图契约迁移），Coordinator 可将对应 `refactor-worker` 临时升至 `gemini-4-neon-xhigh`。
   - `refactor-reviewer` 默认固定使用异构的 `gemini-4-hydrogen-xhigh`，避免与 Neon 系写手共享同一模型盲区。
   - 若某代理遇到配额或并发上限，Coordinator 应在上述授权池内使用 `swarm(action="model")` 切换模型并保留上下文，严禁为此 `kill` 后重建。

### 3. 五阶段重构流水线

任何中型以上重构必须按以下顺序推进，禁止跳过阶段：

#### 阶段 1：基线锁定（Baseline）
1. 由 `refactor-verifier` 运行当前项目的构建与测试，确认重构前的基线状态（记录已有失败项，避免与重构引入的问题混淆）。
2. 若核心待重构模块缺少测试，必须先补充**特征测试（Characterization Tests）**锁定现有行为，再开始结构改动。

#### 阶段 2：架构分析与切片（Plan）
1. 由 `refactor-architect` 输出依赖与耦合分析、可独立编译回滚的切片清单，以及互不重叠的文件所有权边界。
2. Coordinator 向用户确认重构计划后，进入执行阶段。

#### 阶段 3：并行/分批执行（Execute）
1. Coordinator 按批次拉起 `refactor-worker`（多个并行写代理时，必须使用隔离工作区 `share` 或分批串行，严禁多代理同时写同一文件）。
2. 每个 `refactor-worker` 复述范围后完成重构与单测，返回结构化《交付报告》。

#### 阶段 4：独立验证（Verify）
1. Coordinator 整合当前切片改动后，交由 `refactor-verifier` 执行完整基线命令（前端 + Rust + 后端）。
2. 若验证失败，将精确报错日志回传修复，**同一问题连续失败超过 2 轮时暂停并上报 Coordinator 重新评估设计**。

#### 阶段 5：审查与收口（Review & Close）
1. 验证全绿后，由 `refactor-reviewer` 审查本切片 Diff，结论只能是 `APPROVE` 或 `REQUEST_CHANGES`（附精确文件行号与修改意见）。
2. 审查通过后收口并推进下一批次。

### 4. 代理间交接契约（Handoff Protocol）

#### 4.1 派发任务单（Coordinator -> Worker）
每次派发任务必须包含：切片编号与目标、授权修改文件（Write Scope）、只读参考文件（Read Scope）、接口约束（Invariants）、禁止事项（Out of Scope）、完成标准（DoD）。

#### 4.2 交付报告（Worker -> Coordinator）
Worker 完成后必须返回：变更清单、契约变更说明、自测结果（严禁伪造未运行命令）与遗留风险。

### 5. 重构红线与熔断机制

1. **禁止“顺手改功能”**：重构切片内只改代码结构，不同时混入新业务需求或行为变更（除非任务单明确要求）。
2. **禁止“大爆炸式重写”**：改动牵连范围超出原计划 30% 以上立即触发熔断并交回 `refactor-architect` 重新切片。
3. **严禁伪造验证通过**：禁止删除/跳过原有测试、放宽类型检查规则或把未执行的工具写成“通过”。
4. **严格遵守文件所有权**：必须修改授权清单外文件时先暂停并申请扩权。
5. **事实优先**：所有结论必须基于实际读取的代码和实际执行的命令输出。
