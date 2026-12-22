# KnowNexus Desktop — Apple macOS Tahoe 26 界面体系与生产管线重构规范（v2.0）

> **对标基准**：Apple WWDC25 **Liquid Glass / macOS Tahoe 26** 第一方桌面应用（Finder、Apple Notes、Preview / Apple Books、Freeform、System Settings、Spotlight）+ WWDC18 **Designing Fluid Interfaces**。
>
> **重构使命**：彻底终结此前“旧平面框线 + 旧水彩触感 + 局部 SVG 演示件”三代拼贴造成的**杂交观感**与**级联/引擎/窗口对齐缺陷**，建立单一、克制、物理可信、全站同频的桌面级生产管线。

---

## 一、锁定基线（阶段 1 实测，2026-12-21）

| 检查项 | 命令 | 基线结果 | 红线预算 / 余量 |
| :--- | :--- | :--- | :--- |
| TypeScript 严格检查 | `npx tsc -b --pretty false` | **PASS**（0 错误） | 零 `any` / `@ts-ignore` |
| Web 首屏入口 JS | `npm run build` | `502,370 B`（490.60 KiB） | `< 512,000 B`（余量 9.40 KiB） |
| Web 首屏入口 CSS | `npm run build` | `60,646 B`（59.22 KiB） | `< 61,440 B`（余量 0.78 KiB，重构需压缩至 `< 58 KiB`） |
| Desktop 构建 | `npm run build:desktop` | **PASS**（`502,294 B` JS / `60,646 B` CSS） | 与 Web 双端同构 |
| 前端契约单测 | `npm run test:v2` | **118 / 118 PASS** | 16 个路由懒加载 chunk + 零 CDN + WCAG 对比度 |
| 后端核心单测 | `uv run python -m unittest ...` | **19 / 19 PASS** | `/api/v1` 与 9 表契约不变 |
| Rust 桌面壳 | `cargo check --all-targets` | **PASS** | 零编译错误 |

---

## 二、Apple 第一方桌面应用对标矩阵

| Apple 原生第一方应用 | KnowNexus 对应页面 | 学习的底层结构与材质纪律（非照搬布局） |
| :--- | :--- | :--- |
| **Finder (Tahoe 26)** | `AppShell` + `DesktopSidebar` + `LibraryPage` | 悬浮圆角玻璃侧栏（单色高对比图标，删除冗余带框空间下拉卡与拥挤双行底栏）+ **单行融合顶栏（分组胶囊簇）** + 呼吸感 3D 玻璃文件夹 + 极简 4 列纸面列表 |
| **Apple Notes** | `NotesStudioPage` | 真 3 栏 `NavigationSplitView`（平静目录树 → 轻盈笔记流 → 零固定顶栏纯净纸面）+ 右上角紧贴边缘的单一悬浮玻璃操作囊（零 132px 幽灵留白） |
| **Preview / Apple Books** | `WorkspacePage` + `DocumentPane` + `PdfOriginalViewer` | 85%+ 纯净阅读纸面、单行融合顶栏、瞬态底部折射控制坞、双栏无缝磁扣融合、丝滑无拖影余弦书脊 |
| **Apple Freeform** | `KnowledgePage` + `RelationGraphCanvas` + `BoardToolDock` | 92%+ 开放无限画布、单一轻盈悬浮玻璃工具坞（彻底清除三重玻璃叠加与 `!important` 冲突） |
| **System Settings** | `SettingsPage` | 清爽分组圆角卡片（以明度台阶和极细发丝分隔替代硬边框）、统一原生控件、零开发者玩具盒、绝不裁切内部光学透镜 |
| **Spotlight / Explore** | `HomePage` + `SearchPage` | 中心单一克制光学搜索囊（无外圈厚重黑影框、无双层竞争胶囊行），下方内容区采用统一纸面明度卡片 |

---

## 三、唯一 4 级材质体系与 CSS Layer 红线

彻底废除 4 代并存 CSS、`--kn-lg-*` 平行变量与跨文件 `!important` 战争，统一归入 `@layer components`（**根除无层级规则覆盖 Tailwind `@layer utilities` `fixed/absolute` 的 P0 缺陷**）：

| 层级 | 语义名称 | CSS 类 / 令牌 | 物理表现与使用边界 |
| :--- | :--- | :--- | :--- |
| **Tier 0** | **Stage（底幕）** | `--bg-app` | 窗口不透明底衬（浅 `#ECEFF4` / 深 `#0A0B0E`），零 `backdrop-filter` |
| **Tier 1** | **Calm Paper（纸面）** | `--bg-surface` / `--bg-subtle` / `.v2-paper-card` | 正文、PDF、列表行、白板卡片、设置分组；以明度台阶与极细 `0.5px–1px` 柔线建立边界，绝不铺重玻璃 |
| **Tier 2** | **Regular Glass（常驻导航玻璃）** | `.v2-glass-bar` / `.v2-glass-surface` / `.v2-glass-island` / `.v2-tahoe-sidebar` | 悬浮侧栏、滚动态顶栏、Popover、Dropdown、ContextMenu、Dialog、Inset Sheet、工具坞；1px 渐变菲涅尔高光边 + 纯中性黑曜石暗色校准 |
| **Tier 3** | **Clear Transient Glass（瞬态折射玻璃）** | `LiquidGlassDock`、`CompareClasp`、`LiquidTeardropMenu`、`AnimatedTabs` 按压绽放滴、`Switch` 拖拽气泡、`LiquidOpticalSlider` 水晶滴 | 完整保留全部真实 2D SDF / Snell / Schlick Fresnel / Cauchy 光学组件，但**严禁玻璃叠玻璃**：置于 Tier 2 玻璃容器内的子控件通过 `data-glass-nested` 自动收敛为干净半透明填充，不二次叠加 `backdrop-filter` |

### 同心圆角与安全区契约
- **同心公式**：`R_inner = max(0, R_outer - padding)`
  - 外壳/浮岛/抽屉/对话框：`--r-shell: 22px`（Tailwind `rounded-3xl` 或统一组件类）
  - 面板/大卡/浮层：`--r-panel: 16px`
  - 控件/侧栏激活囊/列表项：`--r-control: 12px`
  - 菜单行/小钮：`--r-item: 8px`；胶囊：`--r-pill: 9999px`
- **窗口控制安全区隔离**：
  - 仅位于窗口最顶边的 `DesktopPageHeader`（`topLevel` 且其上方不存在 `AppMenuBar`）应用 `--win-controls-inset-right`；
  - Windows Tauri 桌面端由顶框集成带统一承载 `AppMenuBar` 与 Win11 窗口控制钮（垂直中心误差 ≤ 1px），下方所有业务页顶栏、笔记悬浮胶囊与右侧吸附浮岛**彻底清零 132px 幽灵留白**。

---

## 四、核心缺陷根治清单（必须在 Slice 1–6 全数关闭）

1. **CSS Cascade Layer 劫持**：将 `.v2-glass-bar / .v2-glass-surface / .v2-glass-island / .v2-tahoe-sidebar` 纳入 `@layer components`，确保 `Dialog`、`Sheet`、`AppMenuBar`、`DesktopSidebar` 浮层 100% 保持 `fixed/absolute`。
2. **光学引擎稳定性**：新增 `useSdfEngine` / `OpticalFilterSvg` 共用基座；`LiquidGlassDock` 通过 `ref` 读取最新 `bud`/`companion`，杜绝父组件重渲染销毁重建引擎；5 个光学组件切换明暗主题时仅调用 `invalidate() + repaint()`，绝不重建 `ResizeObserver` 或丢弃交互态；统一订阅 `subscribeOpticalTuning` 与 `reducedMotion`。
3. **泪滴菜单纯净实现**：`LiquidTeardropMenu` 二级子面板改为纯 React 响应式渲染（零命令式 `innerHTML` 与闭包陈旧态），移除 CSS `transition: filter` 与 JS 每帧滤镜的打架，修复主题切换不重绘与 `items` 变更自动关闭问题，并规范放置于工具栏最右端（不遮挡搜索框）。
4. **Radix 零双触发与指针防卡死**：`AnimatedTabs` 与 `Switch` 消除指针按下与 Radix Click 的双触发/双跳，补齐 `onLostPointerCapture`，解除 `overflow-hidden` / `overflow-x-auto` 裁切；全站消除 `<SimpleTooltip><PopoverTrigger asChild>` 双重 Trigger 包裹。
5. **文件夹与书脊性能修复**：`GlassFolder` 修复 620ms 定时器闭包、卸载清理、时间对齐、吸入动效传入实际拖拽文档标题与尊重 `reducedMotion`、定制浮层坐标跟随；`FrostedPageSpine` 取消每帧 `pointermove` 触发 80 个按钮 React `setState`，改为 `rAF` 直接写 DOM transform 达到真 60fps。
6. **单行工具栏收编**：`LibraryPage` 合并双层顶栏为单行 Finder 工具栏（去重视图切换与归档开关、用标准 `Switch` 替代 `.kn-switch-track`）；`DesktopSidebar` 移除冗余带框空间下拉卡与拥挤双行底栏，复用 `springEngine` 并修复从二级路由返回时的激活囊瞬移；`NotesStudioPage`、`WorkspacePage`、`KnowledgePage`、`SettingsPage` 逐页清除双重/三重玻璃与冗余边框。

---

## 五、五阶段 UI 重构生产管线（遵循 `AGENTS.md`）

1. **阶段 1 · 基线锁定（已完成）**：`refactor-verifier` 实测锁定 6 项基线命令与精确字节预算。
2. **阶段 2 · 架构审计与切片（已完成）**：`refactor-architect` 完成 13 份 CSS 与全站组件审计，划分 6 个文件所有权完全互斥的切片。
3. **阶段 3 · 分批并行执行（进行中）**：
   - **Batch 1（Slice 1）**：统一 Token/Materials CSS + Optics Core + Zero-Bug UI 原语 + 特征单测。
   - **Batch 2（Slice 2）**：Tahoe 桌面壳、浮岛侧栏、单行融合顶栏、无框窗口控制精确对齐。
   - **Batch 3（并行 Slice 3 / 4 / 5）**：Home & Search / Library & Folders / Notes Studio（写范围零重叠）。
   - **Batch 4（并行 Slice 6a / 6b / 6c）**：Reader & PDF / Whiteboard & Galaxy / Settings & Report & Trash。
4. **阶段 4 · 独立工程验证 + 真实数据双主题视觉门禁**：
   - `refactor-verifier` 全量运行 `tsc -b`、`npm run build`、`npm run build:desktop`、`npm run test:v2`（含预算与新增交互特征测试）、后端 `unittest` 与 Rust `cargo check`。
   - **实机真实数据门禁**：使用**隔离临时 `DATA_DIR`** 启动真实本地 FastAPI 后端并注入代表性中文/技术资料、文件夹、专题空间、笔记与白板（绝不触碰用户 `data/`），在 Chromium 中逐页验证**浅色 + 深色双主题**真实渲染效果、动效交互与零控制台报错；发现任何瑕疵当场返工。
5. **阶段 5 · 异构独立代码审查**：`refactor-reviewer` 逐切片审计 Diff 行为等价性、零玻璃叠玻璃、零契约退化后收口。
