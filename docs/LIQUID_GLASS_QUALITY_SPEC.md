# KnowNexus Desktop — 液态玻璃桌面界面体系与生产管线重构规范（v2.0）

> **设计定位**：面向深度阅读者的原生桌面 **4 级液态玻璃与物理流体交互体系**（底幕 / 纯净纸面 / 常驻导航玻璃 / 瞬态折射玻璃）。
>
> **重构使命**：彻底终结此前“旧平面框线 + 旧水彩触感 + 局部演示件”多代拼贴造成的**杂交观感**与**级联/引擎/窗口对齐缺陷**，建立单一、克制、物理可信、全站同频的桌面级生产管线。

---

## 一、锁定基线（阶段 1 实测，2026-12-21）

| 检查项 | 命令 | 基线结果 | 红线预算 / 余量 |
| :--- | :--- | :--- | :--- |
| TypeScript 严格检查 | `npx tsc -b --pretty false` | **PASS**（0 错误） | 零 `any` / `@ts-ignore` |
| Web 首屏入口 JS | `npm run build` | `502,370 B`（490.60 KiB） | `< 512,000 B`（余量 9.40 KiB） |
| Web 首屏入口 CSS | `npm run build` | `60,646 B`（59.22 KiB） | `< 61,440 B`（余量 0.78 KiB，重构压缩至 `< 58 KiB`） |
| Desktop 构建 | `npm run build:desktop` | **PASS**（`502,294 B` JS / `60,646 B` CSS） | 与 Web 双端同构 |
| 前端契约单测 | `npm run test:v2` | **118+ PASS** | 路由懒加载 chunk + 零 CDN + WCAG 对比度 |
| 后端核心单测 | `uv run python -m unittest ...` | **PASS** | `/api/v1` 与 9 表契约不变 |
| Rust 桌面壳 | `cargo check --all-targets` | **PASS** | 零编译错误 |

---

## 二、核心工作区布局与材质纪律矩阵

| 工作区模块 | 对应组件 | 底层结构与材质纪律 |
| :--- | :--- | :--- |
| **桌面壳与资料库** | `AppShell` + `DesktopSidebar` + `LibraryPage` | 悬浮圆角玻璃侧栏（单色高对比图标 + 弹簧激活囊）+ **单行融合顶栏（对称定心分段控制与分组胶囊簇）** + 3D 磨砂玻璃文件夹 + 极简纸面列表 |
| **三栏笔记室** | `NotesStudioPage` | 真 3 栏分屏结构（平静目录树 → 轻盈笔记流 → 纯净写作纸面）+ 右上角紧贴边缘的单一悬浮玻璃操作囊 |
| **深度阅读器** | `WorkspacePage` + `DocumentPane` + `PdfOriginalViewer` | 85%+ 纯净阅读纸面、单行融合顶栏、瞬态底部折射控制坞、右侧液态一体展开工具坞、双栏无缝磁扣对照与余弦书脊 |
| **空间线索白板** | `KnowledgePage` + `RelationGraphCanvas` + `BoardToolDock` | 85%+ 开放无限画布、单一轻盈悬浮玻璃工具坞（清除多重玻璃叠加与 `!important` 冲突） |
| **工作台设置** | `SettingsPage` | 清爽分组圆角卡片（以明度台阶和极细发丝分隔替代硬边框）、统一原生控件、绝不裁切内部光学透镜 |
| **探索首页与检索** | `HomePage` + `SearchPage` | 中心单一克制光学搜索囊 + 径向景深雾化微缩星环，下方内容区采用统一纸面明度卡片 |

---

## 三、唯一 4 级材质体系与 CSS Layer 红线

彻底废除多代并存 CSS、`--kn-lg-*` 平行变量与跨文件 `!important` 冲突，统一归入 `@layer components`（**根除无层级规则覆盖 Tailwind `@layer utilities` 定位类的缺陷**）：

| 层级 | 语义名称 | CSS 类 / 令牌 | 物理表现与使用边界 |
| :--- | :--- | :--- | :--- |
| **Tier 0** | **Stage（底幕）** | `--bg-app` | 窗口不透明底衬（浅 `#ECEFF4` / 深 `#0A0B0E`），零 `backdrop-filter` |
| **Tier 1** | **Calm Paper（纸面）** | `--bg-surface` / `--bg-subtle` / `.v2-paper-card` | 正文、PDF、列表行、白板卡片、设置分组；以明度台阶与极细 `0.5px–1px` 柔线建立边界，绝不铺重玻璃 |
| **Tier 2** | **Regular Glass（常驻导航玻璃）** | `.v2-glass-bar` / `.v2-glass-surface` / `.v2-glass-island` / `.v2-tahoe-sidebar` | 悬浮侧栏、滚动态顶栏、Popover、Dropdown、ContextMenu、Dialog、Inset Sheet、工具坞；1px 渐变菲涅尔高光边 + 纯中性黑曜石暗色校准 |
| **Tier 3** | **Clear Transient Glass（瞬态折射玻璃）** | `LiquidGlassDock`、`CompareClasp`、`LiquidTeardropMenu`、`ReaderDock`、`AnimatedTabs` 按压绽放滴、`Switch` 拖拽气泡、`LiquidOpticalSlider` 水晶滴 | 完整保留全部真实 2D SDF / Snell / Schlick Fresnel / Cauchy 光学组件，但**严禁玻璃叠玻璃**：置于 Tier 2 玻璃容器内的子控件通过 `data-glass-nested` 自动收敛为干净半透明填充，不二次叠加 `backdrop-filter` |

### 同心圆角与安全区契约
- **同心公式**：`R_inner = max(0, R_outer - padding)`
  - 外壳/浮岛/抽屉/对话框：`--r-shell: 22px`
  - 面板/大卡/浮层：`--r-panel: 16px`
  - 控件/侧栏激活囊/列表项：`--r-control: 12px`
  - 菜单行/小钮：`--r-item: 8px`；胶囊：`--r-pill: 9999px`
- **窗口控制安全区隔离**：
  - 仅触及窗口顶角原生控制按钮的顶栏或分屏栏位应用 `--win-controls-inset-left/right`；
  - Windows Tauri 桌面端由顶框集成带统一承载应用菜单与窗口控制钮，避免无关区域出现多余留白或按钮重叠。

---

## 四、核心缺陷根治清单

1. **CSS Cascade Layer 隔离**：将玻璃表面类与分栏宽度规则纳入 `@layer components` 并消除与 Tailwind `@layer utilities` 的层叠冲突。
2. **光学引擎稳定性**：统一 `OpticalFilterSvg` 与引擎基座；切换明暗主题时仅调用 `invalidate() + repaint()`，不重建 `ResizeObserver` 或丢失交互态；统一订阅 `subscribeOpticalTuning` 与 `reducedMotion`。
3. **泪滴菜单与阅读工具坞纯净实现**：`LiquidTeardropMenu` 二级子面板采用纯 React 响应式渲染；阅读器右侧 `ReaderDock` 与对照选择器共享液态一体展开/收起光学渲染管线。
4. **指针生命周期与键盘无障碍**：`AnimatedTabs` 与 `Switch` 具备 `window` 级 `pointerup` / `pointercancel` / `blur` / `visibilitychange` 释放兜底与 `buttons === 0` 防护，彻底消除滑块粘连；全站消除双重 Trigger 包裹。
5. **文件夹与书脊性能优化**：`GlassFolder` 修复定时器与清理逻辑；`FrostedPageSpine` 采用 `rAF` 直接写 DOM transform 达到 60fps。
6. **单行对称顶栏收编**：`DesktopPageHeader` 对居中分段控件采用对称定心布局，切换视角时 0px 横向跳动；各业务页清除多重玻璃叠加与冗余边框。

---

## 五、五阶段 UI 重构生产管线（遵循 `AGENTS.md`）

1. **阶段 1 · 基线锁定**：实测锁定前端/后端/Rust 全量基线命令与精确字节预算。
2. **阶段 2 · 架构审计与切片**：划分文件所有权互斥的重构切片。
3. **阶段 3 · 分批并行执行**：按切片逐批实施并补齐单元测试。
4. **阶段 4 · 独立工程验证 + 真实数据双主题视觉门禁**：全量运行 `tsc -b`、`npm run build`、`npm run build:desktop`、`npm run test:v2`、后端 `unittest` 与 Rust `cargo check/test`，并在隔离临时数据副本上逐页实测亮/暗双主题渲染与交互。
5. **阶段 5 · 独立代码审查**：逐切片审计 Diff 行为等价性与契约合规后收口。
