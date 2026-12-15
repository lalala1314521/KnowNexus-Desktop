use crate::window_state::WindowStateStore;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

pub const MAIN_WINDOW_LABEL: &str = "main";
pub const QUICK_CAPTURE_LABEL: &str = "quick-capture";
pub const PREPARE_CLOSE_EVENT: &str = "knownexus://prepare-close";
pub const CLOSE_FLUSH_TIMEOUT_MS: u64 = 2200;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CloseIntent {
    QuitApp,
    DestroyWindow,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PrepareClosePayload {
    label: String,
    reason: &'static str,
}

pub(crate) struct PendingCloseToken {
    done: Mutex<bool>,
    cvar: Condvar,
    finalized: AtomicBool,
}

impl PendingCloseToken {
    fn new() -> Self {
        Self {
            done: Mutex::new(false),
            cvar: Condvar::new(),
            finalized: AtomicBool::new(false),
        }
    }
}

/// Coordinates per-window exit-flush handshakes so pending frontend writes flush cleanly
/// before quit/close, bounded by a hard timeout so a frozen WebView can never hang exit.
pub struct CloseCoordinator {
    pending: Mutex<HashMap<String, Arc<PendingCloseToken>>>,
    bypass_labels: Mutex<HashSet<String>>,
}

impl CloseCoordinator {
    pub fn new() -> Self {
        Self {
            pending: Mutex::new(HashMap::new()),
            bypass_labels: Mutex::new(HashSet::new()),
        }
    }

    pub fn is_bypassed(&self, label: &str) -> bool {
        self.bypass_labels
            .lock()
            .map(|set| set.contains(label))
            .unwrap_or(false)
    }

    pub(crate) fn begin_prepare_close(&self, label: &str) -> Option<Arc<PendingCloseToken>> {
        let mut guard = self.pending.lock().ok()?;
        if guard.contains_key(label) {
            return None;
        }
        let token = Arc::new(PendingCloseToken::new());
        guard.insert(label.to_string(), Arc::clone(&token));
        Some(token)
    }

    pub fn confirm_ready(&self, label: &str) -> bool {
        let token = self
            .pending
            .lock()
            .ok()
            .and_then(|guard| guard.get(label).cloned());
        let Some(token) = token else {
            return false;
        };
        let notified = if let Ok(mut done) = token.done.lock() {
            *done = true;
            token.cvar.notify_all();
            true
        } else {
            false
        };
        notified
    }

    pub(crate) fn wait_for_ready_or_timeout(
        token: &Arc<PendingCloseToken>,
        timeout: Duration,
    ) -> bool {
        let Ok(guard) = token.done.lock() else {
            return false;
        };
        if *guard {
            return true;
        }
        match token.cvar.wait_timeout_while(guard, timeout, |done| !*done) {
            Ok((done_guard, _)) => *done_guard,
            Err(_) => false,
        }
    }

    pub(crate) fn claim_finalization(
        &self,
        label: &str,
        token: &Arc<PendingCloseToken>,
        mark_bypass: bool,
    ) -> bool {
        if token.finalized.swap(true, Ordering::SeqCst) {
            return false;
        }
        if let Ok(mut guard) = self.pending.lock() {
            let matches = guard
                .get(label)
                .map(|cur| Arc::ptr_eq(cur, token))
                .unwrap_or(false);
            if matches {
                guard.remove(label);
            }
        }
        if mark_bypass {
            if let Ok(mut bypass) = self.bypass_labels.lock() {
                bypass.insert(label.to_string());
            }
        }
        true
    }

    pub fn clear_label(&self, label: &str) {
        if let Ok(mut guard) = self.pending.lock() {
            guard.remove(label);
        }
        if let Ok(mut bypass) = self.bypass_labels.lock() {
            bypass.remove(label);
        }
    }
}

fn finalize_window_close(app: AppHandle, label: &str, intent: CloseIntent) {
    match intent {
        CloseIntent::QuitApp => crate::commands::quit_app(app),
        CloseIntent::DestroyWindow => {
            if let Some(webview) = app.get_webview_window(label) {
                if webview.destroy().is_err() {
                    let _ = webview.close();
                }
            }
        }
    }
}

/// Emit `knownexus://prepare-close` to `label` once, wait up to `CLOSE_FLUSH_TIMEOUT_MS`
/// for frontend `confirm_close_ready`, then proceed cleanly with quit or window destroy.
pub fn request_window_close_with_flush(app: AppHandle, label: String, intent: CloseIntent) {
    let Some(coord_state) = app.try_state::<Arc<CloseCoordinator>>() else {
        finalize_window_close(app, &label, intent);
        return;
    };
    let coordinator = Arc::clone(coord_state.inner());
    let Some(token) = coordinator.begin_prepare_close(&label) else {
        return;
    };

    let reason = match intent {
        CloseIntent::QuitApp => "quit",
        CloseIntent::DestroyWindow => "close",
    };

    if let Err(err) = app.emit_to(
        &label,
        PREPARE_CLOSE_EVENT,
        PrepareClosePayload {
            label: label.clone(),
            reason,
        },
    ) {
        eprintln!("[KnowNexus] 发送退出前刷盘事件失败 ({label}): {err}，直接继续关闭");
        if coordinator.claim_finalization(&label, &token, intent == CloseIntent::DestroyWindow) {
            finalize_window_close(app, &label, intent);
        }
        return;
    }

    std::thread::spawn(move || {
        let confirmed = CloseCoordinator::wait_for_ready_or_timeout(
            &token,
            Duration::from_millis(CLOSE_FLUSH_TIMEOUT_MS),
        );
        if !confirmed {
            eprintln!(
                "[KnowNexus] 窗口 {label} 退出前刷盘超过 {}ms 未确认，继续安全关闭",
                CLOSE_FLUSH_TIMEOUT_MS
            );
        }
        if coordinator.claim_finalization(&label, &token, intent == CloseIntent::DestroyWindow) {
            finalize_window_close(app, &label, intent);
        }
    });
}

static ACTIVE_WEBVIEW_DATA_DIR: Mutex<Option<PathBuf>> = Mutex::new(None);

fn resolve_webview_candidates(app: &AppHandle) -> Vec<PathBuf> {
    let mut out = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_WEBVIEW_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            out.push(PathBuf::from(trimmed));
        }
    }
    if let Ok(local_dir) = app.path().app_local_data_dir() {
        out.push(local_dir.join("webview2"));
        out.push(local_dir.join(format!("webview2-session-{}", std::process::id())));
    }
    if let Some(root) = crate::resolve_repo_root() {
        let data_root = root.join("data");
        out.push(data_root.join("desktop-webview2"));
        out.push(data_root.join(format!("desktop-webview2-session-{}", std::process::id())));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            out.push(dir.join("knownexus-webview2"));
        }
    }
    out.push(std::env::temp_dir().join(format!("com.knownexus.desktop-wv2-{}", std::process::id())));
    out
}

fn cleanup_stale_session_dirs(parent: &Path) {
    let Ok(entries) = std::fs::read_dir(parent) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if name.starts_with("webview2-session-") || name.starts_with("desktop-webview2-session-") {
            let _ = std::fs::remove_dir_all(&path);
        }
    }
}

fn set_active_webview_data_dir(dir: PathBuf) {
    if let Ok(mut slot) = ACTIVE_WEBVIEW_DATA_DIR.lock() {
        *slot = Some(dir);
    }
}

fn current_webview_data_dir(app: &AppHandle) -> PathBuf {
    if let Ok(slot) = ACTIVE_WEBVIEW_DATA_DIR.lock() {
        if let Some(dir) = slot.as_ref() {
            return dir.clone();
        }
    }
    resolve_webview_candidates(app)
        .into_iter()
        .find(|cand| crate::is_dir_writable(cand))
        .unwrap_or_else(|| std::env::temp_dir().join("com.knownexus.desktop-webview2"))
}

fn build_main_window_with_dir(app: &AppHandle, data_dir: PathBuf) -> tauri::Result<()> {
    if let Some(coord) = app.try_state::<Arc<CloseCoordinator>>() {
        coord.clear_label(MAIN_WINDOW_LABEL);
    }

    let restored = app
        .try_state::<Arc<WindowStateStore>>()
        .map(|store| store.restore_for(app, MAIN_WINDOW_LABEL, 1360.0, 860.0, 960.0, 640.0));

    let mut builder = WebviewWindowBuilder::new(
        app,
        MAIN_WINDOW_LABEL,
        WebviewUrl::App("index.html".into()),
    )
    .title("脉络 KnowNexus")
    .inner_size(
        restored.map(|g| g.width).unwrap_or(1360.0),
        restored.map(|g| g.height).unwrap_or(860.0),
    )
    .min_inner_size(960.0, 640.0)
    .decorations(false)
    .visible(true)
    .disable_drag_drop_handler()
    .data_directory(data_dir.clone());

    if let Some((x, y)) = restored.and_then(|g| g.position) {
        builder = builder.position(f64::from(x), f64::from(y));
    } else {
        builder = builder.center();
    }

    let win = builder.build()?;
    if restored.map(|g| g.maximized).unwrap_or(false) {
        let _ = win.maximize();
    }
    let _ = win.set_focus();
    set_active_webview_data_dir(data_dir);
    Ok(())
}

/// Create the main window after Sidecar startup using the first writable WebView2 data directory,
/// automatically falling back across LocalAppData -> workspace data/ -> portable exe dir -> temp.
pub fn create_main_window(app: &AppHandle) -> Result<(), String> {
    if app.get_webview_window(MAIN_WINDOW_LABEL).is_some() {
        focus_main_window(app);
        return Ok(());
    }

    let candidates = resolve_webview_candidates(app);
    let mut last_err = String::from("未找到可写的 WebView2 数据目录");

    for cand in candidates {
        if !crate::is_dir_writable(&cand) {
            eprintln!(
                "[KnowNexus] 跳过不可写 WebView2 目录: {}",
                cand.display()
            );
            continue;
        }
        if let Some(parent) = cand.parent() {
            cleanup_stale_session_dirs(parent);
        }
        match build_main_window_with_dir(app, cand.clone()) {
            Ok(()) => {
                eprintln!("[KnowNexus] WebView2 数据目录已就绪: {}", cand.display());
                return Ok(());
            }
            Err(err) => {
                eprintln!(
                    "[KnowNexus] WebView2 在目录 {} 初始化失败 ({err})，继续尝试下一个备用目录…",
                    cand.display()
                );
                last_err = format!("{err} (dir={})", cand.display());
            }
        }
    }

    Err(format!(
        "无法初始化 WebView2 窗口（最后错误: {last_err}）。请检查是否被受控文件夹访问/杀毒软件拦截，或在「设置 → 应用 → Microsoft Edge WebView2 Runtime」执行修复。"
    ))
}

pub fn focus_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(MAIN_WINDOW_LABEL) {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

pub fn hide_quick_capture_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(QUICK_CAPTURE_LABEL) {
        let _ = win.hide();
    }
}

pub fn toggle_quick_capture(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(QUICK_CAPTURE_LABEL) {
        if win.is_visible().unwrap_or(false) {
            let _ = win.hide();
        } else {
            let _ = win.show();
            let _ = win.set_focus();
        }
        return;
    }

    let data_dir = current_webview_data_dir(app);
    let builder = WebviewWindowBuilder::new(
        app,
        QUICK_CAPTURE_LABEL,
        WebviewUrl::App("index.html".into()),
    )
    .title("快速捕笔记 · KnowNexus")
    .inner_size(560.0, 340.0)
    .min_inner_size(420.0, 260.0)
    .center()
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .resizable(true)
    .initialization_script("window.__KN_DETACHED_ROUTE__ = \"/quick-capture\";")
    .disable_drag_drop_handler()
    .data_directory(data_dir);

    if let Ok(win) = builder.build() {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

pub(crate) fn validate_safe_route(route: &str) -> Result<String, String> {
    let clean = route.trim();
    if !clean.starts_with('/')
        || clean.starts_with("//")
        || clean.contains("://")
        || clean.contains("..")
        || clean.contains('\\')
        || clean.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        return Err("非法的工作区路由路径".to_string());
    }
    if !clean
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '/' | '-' | '_' | '.' | '?' | '&' | '=' | '%'))
    {
        return Err("工作区路由包含不允许的字符".to_string());
    }
    Ok(clean.to_string())
}

pub fn open_detached_window(
    app: &AppHandle,
    route: String,
    title: String,
    width: f64,
    height: f64,
    label: Option<String>,
) -> Result<String, String> {
    let clean_route = validate_safe_route(&route)?;
    let safe_w = if width.is_finite() {
        width.clamp(480.0, 2000.0)
    } else {
        1120.0
    };
    let safe_h = if height.is_finite() {
        height.clamp(360.0, 1400.0)
    } else {
        760.0
    };

    let resolved_label = sanitize_window_label(label.as_deref().unwrap_or(&clean_route));
    if let Some(existing) = app.get_webview_window(&resolved_label) {
        let _ = existing.unminimize();
        let _ = existing.show();
        let _ = existing.set_focus();
        return Ok(resolved_label);
    }

    if let Some(coord) = app.try_state::<Arc<CloseCoordinator>>() {
        coord.clear_label(&resolved_label);
    }

    let restored = app
        .try_state::<Arc<WindowStateStore>>()
        .map(|store| store.restore_for(app, &resolved_label, safe_w, safe_h, 480.0, 360.0));

    let data_dir = current_webview_data_dir(app);
    // A hash fragment inside `WebviewUrl::App` is treated as part of the path by
    // the custom protocol resolver (the window ends up on about:blank). Pass the
    // route through an initialization script instead and let the frontend apply
    // it to the hash router before rendering.
    let route_script = format!(
        "window.__KN_DETACHED_ROUTE__ = {};",
        serde_json::to_string(&clean_route)
            .map_err(|err| format!("无法编码独立窗口路由: {err}"))?
    );
    let mut builder = WebviewWindowBuilder::new(
        app,
        &resolved_label,
        WebviewUrl::App("index.html".into()),
    )
    .title(if title.trim().is_empty() {
        "脉络 KnowNexus"
    } else {
        title.trim()
    })
    .inner_size(
        restored.map(|g| g.width).unwrap_or(safe_w),
        restored.map(|g| g.height).unwrap_or(safe_h),
    )
    .min_inner_size(480.0, 360.0)
    .decorations(false)
    .initialization_script(route_script)
    .disable_drag_drop_handler()
    .data_directory(data_dir);

    if let Some((x, y)) = restored.and_then(|g| g.position) {
        builder = builder.position(f64::from(x), f64::from(y));
    } else {
        builder = builder.center();
    }

    let built = builder
        .build()
        .map_err(|e| format!("创建独立工作区窗口失败: {e}"))?;
    if restored.map(|g| g.maximized).unwrap_or(false) {
        let _ = built.maximize();
    }
    eprintln!(
        "[KnowNexus] 独立窗口已创建 label={} route={} url={:?}",
        resolved_label,
        clean_route,
        built.url().map(|url| url.to_string())
    );

    Ok(resolved_label)
}

fn fnv1a_32_hex(input: &str) -> String {
    let mut hash: u32 = 2_166_136_261;
    for b in input.as_bytes() {
        hash ^= u32::from(*b);
        hash = hash.wrapping_mul(16_777_619);
    }
    format!("{hash:08x}")
}

fn sanitize_window_label(raw: &str) -> String {
    let mut suffix = String::with_capacity(48);
    let mut truncated = false;
    for ch in raw.chars() {
        let mapped = if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' {
            Some(ch.to_ascii_lowercase())
        } else if ch == '/' || ch == '?' || ch == '=' || ch == '&' {
            Some('-')
        } else {
            None
        };
        if let Some(c) = mapped {
            if suffix.len() >= 32 {
                truncated = true;
                break;
            }
            suffix.push(c);
        }
    }
    let trimmed = suffix.trim_matches('-');
    if trimmed.is_empty() {
        "workspace-view".to_string()
    } else if truncated {
        let stem = trimmed.trim_start_matches("workspace-").trim_matches('-');
        let prefix = if stem.is_empty() { "view" } else { stem };
        format!("workspace-{prefix}-{}", fnv1a_32_hex(raw))
    } else if trimmed.starts_with("workspace-") {
        trimmed.to_string()
    } else {
        format!("workspace-{trimmed}")
    }
}

#[cfg(test)]
mod tests {
    use super::{sanitize_window_label, validate_safe_route, CloseCoordinator};
    use std::sync::Arc;
    use std::time::{Duration, Instant};

    #[test]
    fn close_coordinator_wakes_immediately_on_confirm_and_finalizes_once() {
        let coord = Arc::new(CloseCoordinator::new());
        let token = coord.begin_prepare_close("main").expect("first begin succeeds");
        assert!(
            coord.begin_prepare_close("main").is_none(),
            "duplicate close request while pending must be ignored"
        );

        let coord_bg = Arc::clone(&coord);
        let handle = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(20));
            assert!(coord_bg.confirm_ready("main"));
        });

        let started = Instant::now();
        let confirmed = CloseCoordinator::wait_for_ready_or_timeout(&token, Duration::from_secs(2));
        handle.join().unwrap();

        assert!(confirmed, "expected early confirmation before timeout");
        assert!(
            started.elapsed() < Duration::from_millis(500),
            "confirm_ready must wake immediately without waiting full timeout"
        );
        assert!(coord.claim_finalization("main", &token, true));
        assert!(
            !coord.claim_finalization("main", &token, true),
            "finalization must execute at most once"
        );
        assert!(coord.is_bypassed("main"));

        coord.clear_label("main");
        assert!(!coord.is_bypassed("main"));
    }

    #[test]
    fn close_coordinator_times_out_cleanly_without_hanging() {
        let coord = CloseCoordinator::new();
        let token = coord
            .begin_prepare_close("workspace-doc")
            .expect("begin succeeds");

        let confirmed =
            CloseCoordinator::wait_for_ready_or_timeout(&token, Duration::from_millis(40));
        assert!(!confirmed, "unconfirmed window must time out cleanly");
        assert!(coord.claim_finalization("workspace-doc", &token, true));
        assert!(!coord.confirm_ready("workspace-doc"));
    }

    #[test]
    fn validates_safe_routes_and_blocks_injection() {
        assert_eq!(validate_safe_route("/sources/src_1?v=2").unwrap(), "/sources/src_1?v=2");
        assert!(validate_safe_route("https://evil.example").is_err());
        assert!(validate_safe_route("//evil.example/path").is_err());
        assert!(validate_safe_route("/sources/../etc").is_err());
        assert!(validate_safe_route("/sources/a\nb").is_err());
        assert!(validate_safe_route("/sources/<script>").is_err());
    }

    #[test]
    fn sanitizes_window_labels_to_workspace_namespace() {
        assert_eq!(sanitize_window_label("/sources/abc_123"), "workspace-sources-abc_123");
        assert_eq!(sanitize_window_label("workspace-board"), "workspace-board");
        assert_eq!(sanitize_window_label("///"), "workspace-view");
    }

    #[test]
    fn distinguishes_long_routes_with_hash_suffix() {
        let a = sanitize_window_label(
            "/sources/very_long_source_identifier_123456?version_id=v1&start=100",
        );
        let b = sanitize_window_label(
            "/sources/very_long_source_identifier_123456?version_id=v1&start=200",
        );
        assert_ne!(a, b);
        assert!(a.starts_with("workspace-"));
        assert!(b.starts_with("workspace-"));
    }
}
