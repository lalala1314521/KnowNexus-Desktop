# 脉络 Nexus（KnowNexus）前端说明

本目录包含 React、TypeScript 和 Vite 前端。当前功能源码基线为 [v0.1.0-alpha.2（`3dc0629e846f5f07dc778a01df62d626bf5d1ce8`）](https://github.com/lalala1314521/KnowNexus/commit/3dc0629e846f5f07dc778a01df62d626bf5d1ce8)，预发布范围和限制见[发布说明](../docs/releases/v0.1.0-alpha.2.md)。界面基线、业务范围和当前验收状态以[统一重构方案](../docs/UNIFIED_REDESIGN_PLAN.md)为准；工程和数据规则见[项目规范](../docs/PROJECT_STANDARDS.md)。

## 本地开发

需要 Node.js 20.19+ 或 22.12+（以当前锁定的 Vite 版本要求为准）。先在仓库根目录的终端启动 FastAPI，并将数据库指向一个新建的独立目录：

    $env:LEARNING_AGENT_DATA_DIR = Join-Path (Get-Location) 'data\dev-sandbox'
    if (Test-Path -LiteralPath $env:LEARNING_AGENT_DATA_DIR) { throw '目录已存在，请选择一个全新的目录' }
    $env:DATABASE_PATH = Join-Path $env:LEARNING_AGENT_DATA_DIR 'learning_agent.db'
    uv run python -m app.web.server

然后在第二个终端运行：

    cd frontend
    npm ci
    npm run dev

Vite 会打印开发地址，默认端口为 5173。开发服务器把 /api 请求代理到 http://127.0.0.1:8000；若更改后端端口，也要同步调整 vite.config.ts 的代理地址。

数据库、source_objects 和其他运行文件以数据库所在目录为根。不要只把数据库文件名改成新名字、却仍和旧资料共用 data 目录。首次创建隔离环境时若目标目录已存在，另选一个未使用目录；服务启动会初始化数据库并扫描对象目录。完整数据边界见[维护手册](../docs/MAINTENANCE.md)。

上面的目录存在性检查只用于首次创建。确认该目录是本项目本次新建的隔离环境后，后续重启可复用；新开终端时重新设置两个环境变量指向同一目录，并跳过首次检查。来源不明的已有目录不能复用。

## 类型检查与生产构建

    npx tsc -b --pretty false
    npm run build

build 会先检查 TypeScript，再由 Vite 清空并重新生成 ../app/web/static/app。该目录由构建产出，不要手工修改或把临时文件放进去。FastAPI 根页从这个目录提供 index.html；生产包不存在时，服务会返回明确的 503 构建提示。README、维护手册和统一方案等纯文档修改不需要重建前端；[用户操作指南](../docs/USER_GUIDE.md)会被[网页帮助组件](src/study-ui/components/ProductGuide.tsx)作为原始文本打包，改动它后需重新运行 `npm run build` 才会更新生产帮助内容。

## 代码导航

- src/main.tsx：浏览器入口，挂载 src/study-ui/app/App.tsx 并启用 HashRouter。
- src/study-ui/app/App.tsx：当前实际应用壳、路由、导航、共享状态和页面装配。
- src/study-ui/app/NavBar.tsx：顶部导航和“更多设置”菜单；从“更多设置 → 模型配置”打开配置对话框。
- src/study-ui/app/ModelSettings.tsx：配置列表、编辑表单、异步刷新、焦点恢复和仅在对话框打开时启用的光标层级标记。
- src/study-ui/scenes/：工作台、材料、资料库、问答、知识脉络、星图、练习、报告与天气场景。
- src/study-ui/integration/：场景与后端数据适配。
- src/study-ui/components/：当前场景共享的玻璃面板、按钮、选择菜单等组件。
- src/study-ui/motion/、src/motion.ts 与 src/motion-preferences.ts：动效事件、系统偏好、资源生命周期和场景编排。
- src/study-ui/design/：当前前端设计 token 与场景样式。
- src/api.ts 与 src/types.ts：/api/v1 请求和共享响应类型。

src/App.tsx 与 src/components/ 属于旧壳及其组件路径，不是 src/main.tsx 当前挂载的页面入口。遇到同名组件或重复页面时，先沿当前入口的导入关系确认实际代码，避免修到未挂载的实现。

场景接入真实 API 不等同于完整验收。解析成功并持久化的普通资料版本会建立独立原文索引，书架问答可在固定资料范围内检索原文，不必先生成脉络；已保存的图谱、节点、记忆和兼容内容分块是额外的问答来源。只有存在与当前正文匹配的可用索引时，原文才可检索；索引未就绪或不匹配时，可从版本状态入口重建，重建失败仍会保留与当前正文匹配的旧活动索引。具体数据流见[维护手册的源码导航](../docs/MAINTENANCE.md#当前业务链路源码导航)。哪些行为仍待浏览器、内容或设备验收，以统一方案第15节及其证据为准；不要把缓存、任务状态、旧示例数据、单次构建或静态截图当作内容质量或整体生产验收。

## 常见故障定位

- 页面显示服务离线：确认 FastAPI 正在运行，且 vite.config.ts 的代理指向 127.0.0.1:8000。
- FastAPI 根页显示尚未构建：在 frontend/ 执行 npm ci 和 npm run build，再刷新页面。
- 模型请求失败：检查服务端模型设置或根目录 .env 中对应配置；不要把密钥放进前端代码。
- 已保存的模型配置无法解密：先恢复保存该配置时使用的 MODEL_VAULT_KEY。若密钥丢失，查看[维护手册的密钥重建条件](../docs/MAINTENANCE.md#模型配置维护)；不要删除既有配置，重新添加也只有在满足有限创建条件时才能建立新 vault。
- 模型配置列表读取失败：在对话框中使用重试入口。写操作若显示结果待确认，先刷新列表核对状态，不要立即重复提交。
- 模型配置对话框打开时看不到自定义光标：先关闭对话框，局部光标层级标记会随关闭清理；若刚更新了前端源码，在 frontend/ 运行 npm run build 后刷新页面，再从“更多设置 → 模型配置”复查。
- 页面显示意外的资料：核对 FastAPI 进程的 DATABASE_PATH 和选择的资料范围。不要为排障指向用户旧库。

验证命令和按改动选择验证的规则见[项目规范第7节](../docs/PROJECT_STANDARDS.md#7-开发命令与验证要求)。
