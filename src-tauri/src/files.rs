//! 外部文件关联暂存、深链解析与最近打开记录（WP-20）。
//!
//! 安全策略：
//! - 绝不把外部原始路径直接交给 Sidecar 或前端任意读取；
//! - 只接受白名单扩展名（pdf / md / markdown / docx / txt）、普通文件、非符号链接、
//!   非 UNC 路径且体积 <= 200MB 的文件；
//! - 在后台线程复制到 `<data_dir>/inbox/<staged_id>.<ext>` 后再广播 `knownexus://open-staged`。

use crate::sidecar::SidecarManager;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

pub const OPEN_STAGED_EVENT: &str = "knownexus://open-staged";
pub const OPEN_STAGED_ERROR_EVENT: &str = "knownexus://open-staged-error";
pub const DEEP_LINK_EVENT: &str = "knownexus://deep-link";

pub const ALLOWED_EXTS: &[&str] = &[
    "pdf", "md", "markdown", "docx", "txt", "rst", "ipynb", "html", "htm", "srt", "vtt",
    "py", "js", "ts", "tsx", "jsx", "java", "cpp", "c", "h", "css", "xml",
    "json", "yaml", "yml", "sql", "sh",
];
pub const MAX_STAGE_BYTES: u64 = 200 * 1024 * 1024;
const MAX_RECENT_FILES: usize = 10;
const RECENT_FILE_NAME: &str = "recent.json";

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StagedFileEvent {
    pub staged_id: String,
    pub name: String,
    pub ext: String,
    pub size: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StagedFileErrorEvent {
    pub name: String,
    pub error: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DeepLinkEvent {
    pub raw_url: String,
    pub route: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingOpenEvents {
    pub staged: Vec<StagedFileEvent>,
    pub deep_links: Vec<DeepLinkEvent>,
    pub errors: Vec<StagedFileErrorEvent>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredRecentFile {
    path: String,
    title: String,
    opened_at_ms: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RecentFileEntry {
    pub path: String,
    pub title: String,
    pub opened_at_ms: u64,
    pub exists: bool,
}

pub struct PendingOpenQueue {
    inner: Mutex<PendingQueueInner>,
}

#[derive(Default)]
struct PendingQueueInner {
    main_ready: bool,
    staged: VecDeque<StagedFileEvent>,
    deep_links: VecDeque<DeepLinkEvent>,
    errors: VecDeque<StagedFileErrorEvent>,
}

impl PendingQueueInner {
    fn push_staged(&mut self, ev: StagedFileEvent) {
        if self.staged.len() >= 20 {
            self.staged.pop_front();
        }
        self.staged.push_back(ev);
    }

    fn push_deep_link(&mut self, ev: DeepLinkEvent) {
        if self.deep_links.len() >= 20 {
            self.deep_links.pop_front();
        }
        self.deep_links.push_back(ev);
    }

    fn push_error(&mut self, ev: StagedFileErrorEvent) {
        if self.errors.len() >= 20 {
            self.errors.pop_front();
        }
        self.errors.push_back(ev);
    }
}

impl PendingOpenQueue {
    pub fn empty() -> Self {
        Self {
            inner: Mutex::new(PendingQueueInner::default()),
        }
    }

    fn queue_if_not_ready<F>(&self, enqueue: F) -> bool
    where
        F: FnOnce(&mut PendingQueueInner),
    {
        match self.inner.lock() {
            Ok(mut guard) => {
                if !guard.main_ready {
                    enqueue(&mut guard);
                    true
                } else {
                    false
                }
            }
            Err(_) => false,
        }
    }

    fn enqueue_fallback<F>(&self, enqueue: F)
    where
        F: FnOnce(&mut PendingQueueInner),
    {
        if let Ok(mut guard) = self.inner.lock() {
            enqueue(&mut guard);
        }
    }

    pub fn drain(&self) -> PendingOpenEvents {
        match self.inner.lock() {
            Ok(mut guard) => {
                guard.main_ready = true;
                PendingOpenEvents {
                    staged: guard.staged.drain(..).collect(),
                    deep_links: guard.deep_links.drain(..).collect(),
                    errors: guard.errors.drain(..).collect(),
                }
            }
            Err(_) => PendingOpenEvents {
                staged: Vec::new(),
                deep_links: Vec::new(),
                errors: Vec::new(),
            },
        }
    }
}

pub struct RecentFilesStore {
    file_path: Option<PathBuf>,
    entries: Mutex<Vec<StoredRecentFile>>,
}

impl RecentFilesStore {
    pub fn load(app: &AppHandle) -> Self {
        let path = app
            .path()
            .app_config_dir()
            .ok()
            .map(|dir| dir.join(RECENT_FILE_NAME));
        Self::load_from_path(path)
    }

    pub fn load_from_path(file_path: Option<PathBuf>) -> Self {
        let initial = file_path
            .as_ref()
            .and_then(|p| std::fs::read_to_string(p).ok())
            .and_then(|raw| serde_json::from_str::<Vec<StoredRecentFile>>(&raw).ok())
            .unwrap_or_default();
        Self {
            file_path,
            entries: Mutex::new(initial.into_iter().take(MAX_RECENT_FILES).collect()),
        }
    }

    pub fn record(&self, path: &str, title: &str) {
        let clean_path = path.trim();
        if clean_path.is_empty() {
            return;
        }
        let clean_title = if title.trim().is_empty() {
            Path::new(clean_path)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(clean_path)
                .to_string()
        } else {
            title.trim().to_string()
        };
        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        let Ok(mut guard) = self.entries.lock() else {
            return;
        };
        guard.retain(|e| !e.path.eq_ignore_ascii_case(clean_path));
        guard.insert(
            0,
            StoredRecentFile {
                path: clean_path.to_string(),
                title: clean_title,
                opened_at_ms: now_ms,
            },
        );
        guard.truncate(MAX_RECENT_FILES);

        if let Some(target) = &self.file_path {
            match serde_json::to_string_pretty(&*guard) {
                Ok(encoded) => {
                    if let Err(err) = crate::atomic_write_bytes(target, encoded.as_bytes()) {
                        eprintln!("[KnowNexus] 保存最近打开记录失败: {err}");
                    }
                }
                Err(err) => {
                    eprintln!("[KnowNexus] 序列化最近打开记录失败: {err}");
                }
            }
        }
    }

    pub fn list(&self) -> Vec<RecentFileEntry> {
        let guard = match self.entries.lock() {
            Ok(g) => g,
            Err(_) => return Vec::new(),
        };
        guard
            .iter()
            .map(|e| RecentFileEntry {
                path: e.path.clone(),
                title: e.title.clone(),
                opened_at_ms: e.opened_at_ms,
                exists: Path::new(&e.path).is_file(),
            })
            .collect()
    }
}

/// Parse `knownexus://...` deep links into strictly validated internal routes.
pub fn parse_deep_link_url(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let lower = trimmed.to_ascii_lowercase();
    if !lower.starts_with("knownexus://") {
        return None;
    }
    let rest = &trimmed["knownexus://".len()..];
    if rest.is_empty()
        || rest.contains('\0')
        || rest.contains('\\')
        || rest.contains("..")
        || rest.chars().any(|c| c.is_control())
    {
        return None;
    }
    let (path_part, query_part) = match rest.split_once('?') {
        Some((p, q)) => (p.trim_matches('/'), Some(q)),
        None => (rest.trim_matches('/'), None),
    };
    let mut segments = path_part.split('/').filter(|s| !s.is_empty());
    let head = segments.next()?.to_ascii_lowercase();
    let tail: Vec<&str> = segments.collect();

    let route_base = match head.as_str() {
        "source" | "sources" => {
            if let Some(id) = tail.first() {
                if !id
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
                {
                    return None;
                }
                format!("/sources/{id}")
            } else {
                "/sources".to_string()
            }
        }
        "search" => "/search".to_string(),
        "notes" => "/notes".to_string(),
        "knowledge" | "board" => "/knowledge".to_string(),
        "galaxy" => "/galaxy".to_string(),
        "report" => "/report".to_string(),
        "ask" => "/ask".to_string(),
        "trash" => "/trash".to_string(),
        "settings" => "/settings".to_string(),
        "home" => "/".to_string(),
        _ => return None,
    };

    if let Some(q) = query_part {
        if q.len() > 1024 {
            return None;
        }
        Some(format!("{route_base}?{q}"))
    } else {
        Some(route_base)
    }
}

fn generate_staged_token() -> String {
    let mut bytes = [0u8; 16];
    rand::rngs::OsRng.fill_bytes(&mut bytes);
    let mut out = String::with_capacity(32);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}

/// Validate and copy an external user file into `<data_dir>/inbox/<staged_id>.<ext>`.
/// Rejects directories, symlinks, UNC paths, parent traversal, disallowed extensions, and files > 200 MB.
pub fn stage_external_file(raw_path: &str, data_dir: &Path) -> Result<StagedFileEvent, String> {
    let trimmed = raw_path.trim().trim_matches('"');
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("文件路径不能为空".to_string());
    }
    if trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        return Err("出于安全策略，不支持直接打开网络共享或 UNC 路径文件".to_string());
    }

    let path = Path::new(trimmed);
    for comp in path.components() {
        if matches!(comp, Component::ParentDir) {
            return Err("文件路径不能包含上级目录跳转（..）".to_string());
        }
    }

    let meta = std::fs::symlink_metadata(path).map_err(|_| "文件不存在或无法读取".to_string())?;
    if meta.file_type().is_symlink() {
        return Err("出于安全策略，拒绝导入符号链接文件".to_string());
    }
    if !meta.is_file() {
        return Err("目标不是普通文件，请通过「导入本地目录」导入文件夹".to_string());
    }

    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.trim().to_ascii_lowercase())
        .unwrap_or_default();
    if !ALLOWED_EXTS.contains(&ext.as_str()) {
        return Err(format!(
            "不支持的文件类型（.{}），目前支持 pdf / md / docx / txt",
            if ext.is_empty() { "未知" } else { &ext }
        ));
    }

    let size = meta.len();
    if size == 0 {
        return Err("文件内容为空，无法导入".to_string());
    }
    if size > MAX_STAGE_BYTES {
        return Err("文件超过 200 MB 上限，无法暂存导入".to_string());
    }

    let original_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .map(str::to_string)
        .unwrap_or_else(|| format!("document.{ext}"));

    let inbox_dir = data_dir.join("inbox");
    std::fs::create_dir_all(&inbox_dir)
        .map_err(|e| format!("无法创建暂存目录 inbox: {e}"))?;

    let staged_id = format!("staged_{}.{ext}", generate_staged_token());
    let dest = inbox_dir.join(&staged_id);
    std::fs::copy(path, &dest).map_err(|e| format!("复制文件到暂存目录失败: {e}"))?;

    Ok(StagedFileEvent {
        staged_id,
        name: original_name,
        ext,
        size,
    })
}

fn deliver_open_event<T, F>(app: &AppHandle, event: &str, payload: T, enqueue: F)
where
    T: Clone + Serialize,
    F: Fn(&mut PendingQueueInner, T),
{
    if let Some(queue) = app.try_state::<PendingOpenQueue>() {
        if queue.queue_if_not_ready(|inner| enqueue(inner, payload.clone())) {
            return;
        }
    }

    let delivered = app
        .get_webview_window(crate::window::MAIN_WINDOW_LABEL)
        .is_some()
        && app
            .emit_to(crate::window::MAIN_WINDOW_LABEL, event, payload.clone())
            .is_ok();

    if !delivered {
        if let Some(queue) = app.try_state::<PendingOpenQueue>() {
            queue.enqueue_fallback(|inner| enqueue(inner, payload));
        }
    }
}

/// Dispatch CLI args (from cold start or single-instance callback) without blocking the UI thread.
pub fn handle_external_args(app: &AppHandle, args: Vec<String>) {
    if args.is_empty() {
        return;
    }

    let data_dir = app
        .try_state::<Arc<SidecarManager>>()
        .and_then(|mgr| mgr.connection().data_dir)
        .filter(|d| !d.trim().is_empty())
        .map(PathBuf::from);

    for raw in args {
        let trimmed = raw.trim();
        if trimmed.is_empty() || trimmed.starts_with('-') {
            continue;
        }

        // 1. Deep-link URL (`knownexus://...`)
        if trimmed.to_ascii_lowercase().starts_with("knownexus://") {
            if let Some(route) = parse_deep_link_url(trimmed) {
                let ev = DeepLinkEvent {
                    raw_url: trimmed.to_string(),
                    route,
                };
                deliver_open_event(app, DEEP_LINK_EVENT, ev, PendingQueueInner::push_deep_link);
            }
            continue;
        }

        // 2. External file path — stage on background thread so large files never block UI
        let Some(target_data_dir) = data_dir.clone() else {
            let name = Path::new(trimmed)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(trimmed)
                .to_string();
            let ev = StagedFileErrorEvent {
                name,
                error: "本地服务数据目录尚未就绪，暂时无法暂存打开外部文件".to_string(),
            };
            deliver_open_event(app, OPEN_STAGED_ERROR_EVENT, ev, PendingQueueInner::push_error);
            continue;
        };
        let app_clone = app.clone();
        let file_arg = trimmed.to_string();
        std::thread::spawn(move || {
            stage_and_notify(&app_clone, &file_arg, &target_data_dir);
        });
    }
}

pub fn stage_and_notify(app: &AppHandle, raw_path: &str, data_dir: &Path) {
    match stage_external_file(raw_path, data_dir) {
        Ok(ev) => {
            if let Some(recent) = app.try_state::<RecentFilesStore>() {
                recent.record(raw_path, &ev.name);
            }
            deliver_open_event(app, OPEN_STAGED_EVENT, ev, PendingQueueInner::push_staged);
        }
        Err(err) => {
            let name = Path::new(raw_path)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(raw_path)
                .to_string();
            let ev = StagedFileErrorEvent { name, error: err };
            deliver_open_event(app, OPEN_STAGED_ERROR_EVENT, ev, PendingQueueInner::push_error);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{
        parse_deep_link_url, stage_external_file, DeepLinkEvent, PendingOpenQueue,
        PendingQueueInner, RecentFilesStore, StagedFileErrorEvent,
    };
    use std::path::PathBuf;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("kn-files-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn stages_valid_markdown_and_pdf_into_inbox() {
        let root = temp_dir("valid");
        let data_dir = root.join("data");
        std::fs::create_dir_all(&data_dir).unwrap();
        let md = root.join("notes.md");
        std::fs::write(&md, "# Hello KnowNexus\n").unwrap();

        let staged = stage_external_file(&md.to_string_lossy(), &data_dir).unwrap();
        assert_eq!(staged.name, "notes.md");
        assert_eq!(staged.ext, "md");
        assert!(staged.staged_id.starts_with("staged_"));
        assert!(staged.staged_id.ends_with(".md"));
        assert!(data_dir.join("inbox").join(&staged.staged_id).is_file());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn rejects_directory_unc_traversal_bad_ext_and_empty_file() {
        let root = temp_dir("reject");
        let data_dir = root.join("data");
        std::fs::create_dir_all(&data_dir).unwrap();

        // Directory
        assert!(stage_external_file(&root.to_string_lossy(), &data_dir).is_err());
        // UNC paths
        assert!(stage_external_file(r"\\server\share\doc.pdf", &data_dir).is_err());
        assert!(stage_external_file("//server/share/doc.pdf", &data_dir).is_err());
        // Traversal
        assert!(stage_external_file(r"C:\tmp\..\secret.pdf", &data_dir).is_err());
        // Disallowed extension
        let exe = root.join("run.exe");
        std::fs::write(&exe, b"MZ").unwrap();
        assert!(stage_external_file(&exe.to_string_lossy(), &data_dir).is_err());
        // Empty file
        let empty = root.join("empty.txt");
        std::fs::write(&empty, b"").unwrap();
        assert!(stage_external_file(&empty.to_string_lossy(), &data_dir).is_err());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn parses_valid_knownexus_deep_links_and_rejects_invalid_ones() {
        assert_eq!(
            parse_deep_link_url("knownexus://source/src_123"),
            Some("/sources/src_123".to_string())
        );
        assert_eq!(
            parse_deep_link_url("knownexus://source/src_123?version_id=v2"),
            Some("/sources/src_123?version_id=v2".to_string())
        );
        assert_eq!(
            parse_deep_link_url("knownexus://search?q=spaced"),
            Some("/search?q=spaced".to_string())
        );
        assert_eq!(
            parse_deep_link_url("knownexus://galaxy?concept=c1"),
            Some("/galaxy?concept=c1".to_string())
        );
        assert_eq!(
            parse_deep_link_url("knownexus://report"),
            Some("/report".to_string())
        );
        assert_eq!(
            parse_deep_link_url("knownexus://report?range=30d"),
            Some("/report?range=30d".to_string())
        );
        assert_eq!(parse_deep_link_url("knownexus://../etc/passwd"), None);
        assert_eq!(parse_deep_link_url("https://example.com"), None);
        assert_eq!(parse_deep_link_url("knownexus://unknown/foo"), None);
    }

    #[test]
    fn recent_files_store_persists_caps_at_ten_and_checks_existence() {
        let root = temp_dir("recent");
        let recent_json = root.join("recent.json");
        let store = RecentFilesStore::load_from_path(Some(recent_json.clone()));

        let mut paths = Vec::new();
        for i in 0..12 {
            let p = root.join(format!("doc_{i}.md"));
            std::fs::write(&p, format!("# Doc {i}")).unwrap();
            store.record(&p.to_string_lossy(), &format!("doc_{i}.md"));
            paths.push(p);
        }

        let listed = store.list();
        assert_eq!(listed.len(), 10);
        assert_eq!(listed[0].title, "doc_11.md");
        assert!(listed[0].exists);

        // Removing the latest file updates `exists` cleanly on next read
        std::fs::remove_file(&paths[11]).unwrap();
        let reloaded = RecentFilesStore::load_from_path(Some(recent_json));
        let listed2 = reloaded.list();
        assert_eq!(listed2.len(), 10);
        assert!(!listed2[0].exists);

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn recent_files_store_overwrites_existing_json_and_preserves_latest_order() {
        let root = temp_dir("recent-overwrite");
        let recent_json = root.join("recent.json");
        let first = root.join("first.md");
        let second = root.join("second.md");
        std::fs::write(&first, "# First").unwrap();
        std::fs::write(&second, "# Second").unwrap();

        let store = RecentFilesStore::load_from_path(Some(recent_json.clone()));
        store.record(&first.to_string_lossy(), "first.md");
        let after_first = RecentFilesStore::load_from_path(Some(recent_json.clone())).list();
        assert_eq!(after_first.len(), 1);
        assert_eq!(after_first[0].title, "first.md");

        // Second record must overwrite the existing recent.json on Windows and Unix alike.
        store.record(&second.to_string_lossy(), "second.md");
        let reloaded = RecentFilesStore::load_from_path(Some(recent_json.clone())).list();
        assert_eq!(reloaded.len(), 2);
        assert_eq!(reloaded[0].title, "second.md");
        assert_eq!(reloaded[1].title, "first.md");

        // Re-recording the first file promotes it to index 0 on disk.
        store.record(&first.to_string_lossy(), "first.md");
        let reloaded_again = RecentFilesStore::load_from_path(Some(recent_json)).list();
        assert_eq!(reloaded_again.len(), 2);
        assert_eq!(reloaded_again[0].title, "first.md");
        assert_eq!(reloaded_again[1].title, "second.md");

        // Ensure no temporary files linger after atomic writes.
        let leftover_tmps: Vec<_> = std::fs::read_dir(&root)
            .unwrap()
            .flatten()
            .filter(|entry| entry.file_name().to_string_lossy().ends_with(".tmp"))
            .collect();
        assert!(leftover_tmps.is_empty(), "leftover tmp files: {leftover_tmps:?}");

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn pending_open_queue_buffers_cold_start_and_retains_delivery_fallback() {
        let queue = PendingOpenQueue::empty();
        let dl = DeepLinkEvent {
            raw_url: "knownexus://report".to_string(),
            route: "/report".to_string(),
        };
        let err = StagedFileErrorEvent {
            name: "demo.pdf".to_string(),
            error: "本地服务数据目录尚未就绪".to_string(),
        };

        assert!(queue.queue_if_not_ready(|inner| PendingQueueInner::push_deep_link(inner, dl.clone())));
        assert!(queue.queue_if_not_ready(|inner| PendingQueueInner::push_error(inner, err.clone())));

        let drained = queue.drain();
        assert_eq!(drained.deep_links, vec![dl.clone()]);
        assert_eq!(drained.errors, vec![err.clone()]);

        // Once drained by main window, cold-start buffering turns off; fallback still persists.
        assert!(!queue.queue_if_not_ready(|inner| PendingQueueInner::push_deep_link(inner, dl.clone())));
        queue.enqueue_fallback(|inner| PendingQueueInner::push_deep_link(inner, dl.clone()));
        let fallback_drained = queue.drain();
        assert_eq!(fallback_drained.deep_links, vec![dl]);
    }
}
