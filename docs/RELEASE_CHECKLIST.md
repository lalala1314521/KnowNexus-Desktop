# KnowNexus Desktop 发布检查单（Release Checklist）

本检查单用于发版前核对构建产物、包体预算、系统集成、安全边界与数据安全；每项需填写实际执行结果与环境信息，不可留白或用“应该通过”替代。

---

## 1. 自动化构建与回归门禁

- [ ] 前端严格类型检查：`cd frontend && npx tsc -b --pretty false`
- [ ] 前端双端构建：
  - [ ] Web 产物：`cd frontend && npm run build`（输出 `app/web/static/app/`）
  - [ ] Desktop 产物：`cd frontend && npm run build:desktop`（输出 `src-tauri/dist/`）
- [ ] 前端契约与性能预算测试：`cd frontend && npm run test:v2`
  - [ ] 入口 JS `< 512,000 B`（500 KiB）
  - [ ] 入口 CSS `< 61,440 B`（60 KiB）
  - [ ] `SearchPage`、`TrashPage`、`PdfOriginalViewer`、`RelationGraphCanvas`、`MathMarkdownPlugin` 均独立懒加载 chunk
  - [ ] 所有构建产物零外部 CDN（无 `fonts.googleapis.com` / `cdn.` 等）
- [ ] 桌面壳检查与单测：`cd src-tauri && cargo check --all-targets && cargo test --lib`
- [ ] 后端全量核心单测：
  - [ ] `uv run python -m unittest tests.test_desktop_config tests.test_sidecar_auth tests.test_workspace_persistence tests.test_trash tests.test_backup_api tests.test_source_backup tests.test_search tests.test_annotations tests.test_source_storage -v`
  - [ ] 确认 `git status` 未触碰或提交 `data/` 下用户数据库与密钥文件

---

## 2. 安装包、签名与系统集成（手工验收）

- [ ] Windows NSIS / MSI（或 macOS DMG）安装包构建成功且版本号与 `src-tauri/tauri.conf.json`、`Cargo.toml` 一致
- [ ] 安装/升级覆盖旧版本时，用户数据目录（`%APPDATA%/com.knownexus.desktop/` 或 macOS Application Support）不受影响
- [ ] 卸载残留检查：卸载程序正常移除安装目录与快捷方式，保留用户数据目录并明确提示
- [ ] 文件关联检查：在资源管理器中双击 `.pdf`、`.md`、`.docx`、`.txt` 可拉起 KnowNexus、暂存至 `inbox/` 并自动导入打开；应用已运行时复用单实例并聚焦窗口
- [ ] 深链检查：`knownexus://source/<id>`、`knownexus://search?q=...` 在冷启动与热运行两种状态下均能正确跳转
- [ ] 窗口与出口检查：
  - [ ] 关闭窗口默认退出（并安全停止 Python Sidecar，任务管理器无残留进程）
  - [ ] 切换为“驻留托盘”后关闭窗口隐藏至托盘，托盘可恢复/打开设置/退出
  - [ ] 拖拽缩放/最大化重启后几何位置恢复；副屏拔掉后回退到主屏居中
- [ ] （如已配置 Q9 自动更新源与签名密钥）验证测试源升级与签名篡改拒绝

---

## 3. 数据安全、日志与性能基线

- [ ] 删除与回收站：删除笔记/划线/空间/资料/脉络后 8 秒内可撤销；回收站内可恢复或永久清除；保留期设置生效
- [ ] 联合备份与离线恢复：
  - [ ] 创建联合备份落在独立 `backups/` 目录（不在 `data_dir` 内）
  - [ ] 校验通过后带“已校验”徽章；未校验或篡改清单的备份拒绝恢复
  - [ ] 执行恢复后自动保留 `data.pre-restore-*` 副本，且已保存模型 API Key 仍可正常解密（`secrets/vault.key` 未丢失）
- [ ] 诊断与日志：
  - [ ] 设置 → 关于 → “复制脱敏诊断信息”不含任何 API Key、`sk-`、`X-KnowNexus-Token` 或 `Authorization` 明文
  - [ ] 桌面端可一键打开日志目录与备份目录
- [ ] 性能基准留档：
  - [ ] 冷启动到主窗可交互耗时（Rust 启动日志 `[KnowNexus] 桌面壳初始化完成，耗时 ... ms`，目标 `< 2500 ms`）
  - [ ] 空闲内存占用（主窗 + Sidecar，目标 `< 400 MB`）
  - [ ] 1 万 chunk 统一全文搜索 P95（目标 `< 300 ms`）
  - [ ] 10 页文本 PDF 与扫描件 PDF 原件打开与标注流畅性
