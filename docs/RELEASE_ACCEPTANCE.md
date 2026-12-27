# KnowNexus Desktop 发版前验收

后续的安装、升级、卸载、同字段并发和星图详情实测见 [0.6.3 验收记录](RELEASE_0_6_3_ACCEPTANCE.md)。以下为 0.6.2 阶段基线。

2026-12-27 在 Windows x64 本机比较 `993418d` 与本次工作树。沿用版本 0.6.2，未发布、未签名。合成数据和构建均在独立临时目录，未读写用户资料库。以下指标用于判断本次改动，不能推断其他机器或真实资料库的绝对耗时。

## 星图首次绘制和搜索

在同一 Tauri WebView2 宿主内挂载生产 GalaxyPage 的隔离构建，窗口客户区 1440 × 960，10,000 个概念、30,000 条关系。数据由本地合成接口供应，独立于下面的 SQLite 测量。每轮重新启动宿主，按旧 A、新 A、新 B、旧 B、旧 C、新 C 交错运行，选择 `Concept 09981`，六次均打开 `c09981` 详情并写入对应深链。构建任务可能影响机器负载。单位为毫秒。

| 指标 | 旧 A / B / C | 新 A / B / C | 中位数变化 |
|---|---|---|---|
| 导航到首次 WebGL 绘制 | 2105.0 / 1984.5 / 1959.7 | 1548.8 / 1541.4 / 1437.1 | 1984.5 → 1541.4，下降 22.3% |
| 创建 Sigma 到绑定覆盖层 | 1411 / 1063 / 1062 | 617 / 607 / 534 | 1063 → 607 |
| 输入指令到首条匹配出现 | 22 / 11 / 11 | 5 / 4 / 4 | 11 → 4 |
| 点击到详情标题出现 | 73 / 28 / 28 | 33 / 32 / 28 | 28 → 32 |
| 点击到详情出现后第二次动画帧回调 | 84 / 42 / 63 | 45 / 45 / 39 | 63 → 45 |
| 外部驱动确认选中及路由 | 420.10 / 521.50 / 357.22 | 392.54 / 391.70 / 395.46 | 420.10 → 392.54 |

在临时构建用 performance.mark 标记初始化，用 MutationObserver 记录结果和详情 DOM。双帧回调不能等同于 GPU 呈现时间。外部驱动包含点击定位和轮询时间。详情标题出现没有稳定提速。每轮执行放大两次、缩小、放大、适配，六轮常规缩放活跃绘制间隔均无超过 50 ms 的样本。新版本三轮最大间隔分别为 3.5、3.5、3.4 ms。跨越细节阈值或大选区切换仍可触发批量更新。

- 图谱保留全量关系和原始定位。展示层已剔除自环，因此不再编译循环路径。反向或混合多边仍走曲线。小选区仅更新差异节点，缩放和遮罩共用边可见状态，避免反复更新隐藏边。
- 本地索引将全名、别名和摘要分开处理，输入期间不重建整张图。下拉列表只显示前六项，画布使用完整的本地命中 ID，并合并当前查询、领域及快照对应的已加载远端别名命中。超过 10,000 个概念且启用「仅看关联网络」时，未加载的远端概念无法判定连接状态，需要关闭这个过滤器才能列出。
- Gemini 独立测量的开发切片中，含噪声摘要的万条列表首次查询仍有约 108 ms 峰值。此值来自合成列表过滤，单独保留为风险，不计入上表。

### 真实 SQLite 服务调用

临时 SQLite 库内写入 10,000 个概念、30,000 条已确认关系，以 8、17、41 为目标偏移。每轮先调用 `legacy_galaxy`，再对该快照调用三次 `search_concepts(limit=20)`。下表为三轮中位数，不含 HTTP 序列化。

| 操作 | 原耗时 ms | 新耗时 ms |
|---|---:|---:|
| 全图读取 | 283.86 | 278.26 |
| 精确名称，命中 1 项 | 82.23 | 13.35 |
| 公共前缀，命中 10,000 项 | 77.49 | 9.34 |
| 无命中 | 82.07 | 12.54 |

只复用全图统计，最多保留 8 项。数据库路径与文件身份、签名快照和置信度共同限定范围，每次仍在读事务内先验签、检查过期与版本、校验游标，再读取当前匹配行。不同请求无法修改缓存中的嵌套统计。

## 双窗口和数据一致性

- 快捷捕获按草稿修订号处理保存和延迟隐藏。连击只交一次，失败保留草稿，保存中的新输入不会被旧响应清空。
- 同一窗口按笔记串行提交创建、合并编辑、删除，关闭前等待在途操作。保护本地正文时仍合入其他窗口写入的标签、颜色和置顶状态。已确认笔记在别处删除后不靠 ID 前缀自动重建。
- 独立笔记重复 ID 和回收站占用走既有参数错误响应 HTTP 400，不覆盖原记录。双向链接、专题、批注扩展和监视目录把读取、修改、回读放入同一写事务。SQLite 表结构、鉴权和响应封装保持不变。
- **并发边界** 同一笔记不同字段的增量请求可以合并。同一字段仍以后提交的值为准，没有新增笔记版本冲突提示。白板继续使用乐观锁，过期写入返回 409。

## Windows 完整包测试

使用独立应用标识 `com.knownexus.acceptance.rc993418d`，先构建桌面前端和 PyInstaller Sidecar，再打包。包内生产源文件与工作树逐项核对，验收驱动独立运行。Sidecar 冒烟测试清除继承的 `DATABASE_PATH`，核对临时目录落库、健康检查、资料列表、模型列表和正常关闭。三项请求均返回 200。

| 本次未签名验收包 | 字节 | SHA-256 |
|---|---:|---|
| KnowNexus_0.6.2_x64_en-US.msi | 73,723,513 | `9EF9D72A04489CDD7228733D4E7030EE8B945A66C8013C59690FE56881AF2FF7` |
| KnowNexus_0.6.2_x64-setup.exe | 54,611,561 | `60958C6945837A6FE0C9D76B9DC483EA662BF808175B173A109746D4C22646F8` |

1. Windows Installer 执行 `msiexec /a` 管理安装，退出码 0。逐文件比较安装映像和打包输入的 Sidecar，2,553 项文件路径与 SHA-256 全部相同。从映像启动正式 release 可执行文件，确认子进程为同目录随包 Sidecar，数据目录指向临时库。
2. 在注册状态正常后通过系统键盘事件触发 Ctrl+Shift+N。真实窗口写入中文正文，Ctrl+Enter 后保存并隐藏。再次唤起时窗口可见且输入区为空。
3. 另开独立笔记窗口，同时触发标题失焦提交与快捷捕获连续两次提交快捷键。独立窗口列表自动更新为两条，旧笔记保留正文，新增笔记只落一次。
4. 从主窗与两个副窗交替向同一 Sidecar 并发提交 8 对创建请求，6 对的客户端时间区间有交集。对同一笔记并发 PATCH 标题和正文，两项都保留。三窗回读一致。正常退出再启动后，18 条记录的 ID、标题和内容逐项一致。SQLite 只读检查 `integrity_check` 正常，`foreign_key_check` 无违规。

### 复验要点

在 Windows 交互桌面使用独立临时工作副本，准备锁定的前后端依赖、PyInstaller、psutil、websocket-client 和本地 Tauri CLI，确保 Ctrl+Shift+N 未被占用。在副本根目录运行以下 PowerShell 流程。每个构建步骤失败时应立即停止。脚本仅接受临时目录内带验收标识的程序。

```powershell
$work = Join-Path $env:TEMP ("knownexus-rc-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $work | Out-Null
$env:CARGO_TARGET_DIR = Join-Path $work "cargo"
$env:PYTHON_DOTENV_DISABLED = "1"
$env:KNOWNEXUS_DATA_DIR = Join-Path $work "data"
$env:DATABASE_PATH = Join-Path $work "data/learning_agent.db"
$config = Join-Path $work "testconfig.json"
'{"identifier":"com.knownexus.acceptance.rc993418d","build":{"beforeBuildCommand":""}}' |
  Set-Content -Encoding ascii -LiteralPath $config
uv run --offline --no-sync --with pyinstaller python scripts/build_sidecar.py --smoke-test
if ($LASTEXITCODE) { throw "Sidecar build failed" }
npm --prefix frontend run build:desktop
if ($LASTEXITCODE) { throw "Frontend build failed" }
npx --offline --yes @tauri-apps/cli@2.13.0 build --ci --bundles nsis,msi --config $config --no-sign
if ($LASTEXITCODE) { throw "Tauri build failed" }
$msi = Get-Item "$work/cargo/release/bundle/msi/*.msi"
$target = Join-Path $work "image"
$install = Start-Process msiexec.exe -ArgumentList @('/a', ('"' + $msi.FullName + '"'),
  '/qn', ('TARGETDIR="' + $target + '"')) -Wait -PassThru -WindowStyle Hidden
if ($install.ExitCode) { throw "MSI administrative installation failed" }
.\.venv\Scripts\python.exe scripts/verify_windows_bundle.py "$target/PFiles/KnowNexus/knownexus-desktop.exe"
if ($LASTEXITCODE) { throw "Window checks failed" }
```

### 放行范围

- 本次使用本机缓存的 Tauri CLI 2.13.0。正式流程固定 2.10.0。以上哈希仅标识验收包。
- MSI 管理安装只验证安装映像与运行链路。NSIS 构建成功，未启动安装向导。当前主机没有可用的 Windows Sandbox，NSIS 预安装钩子会按进程名强制终止其他同名进程。应在干净虚拟机上用正式标识与发布工具链复验普通安装、快捷方式、文件关联、覆盖升级、托盘退出及卸载。未在用户系统上执行这些操作。

## 回归与复核

| 范围 | 实际结果 |
|---|---|
| 后端 | 22 个模块，223/223。覆盖发布流程的 13 个模块及 AI 权限、提案、历史、整理工作流与性能、桌面并发写入、星图快照和 API。以临时库按模块运行 unittest，未做全仓 discover |
| 前端 | TypeScript 项目检查与双端生产构建通过，`npm run test:v2` 202/202。使用本轮 Web 产物复验构建契约 7/7，未重复计数 |
| 入口体积 | Web JS 236,586 B，桌面 JS 236,465 B，CSS 均为 58,168 B。低于 512,000 B 和 61,440 B 的预算 |
| Rust | `cargo check --all-targets --locked --offline` 通过，`cargo test --lib --locked --offline` 46/46。增量缓存有硬链接回退与旧目录清理警告 |

Gemini 分别参与搜索、快捷捕获、仓储并发用例和独立静态复核。针对首次复核提出的两处问题补充修复与回归后，复核结论为 APPROVE。仍需跟踪两个边界，专题创建时自定义重复 ID 的错误映射，以及带搜索词从列表返回画布时约 180 ms 的高亮等待。
