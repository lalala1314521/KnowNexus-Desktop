use crate::sidecar::{SidecarConnection, SidecarManager};
use crate::window::{hide_quick_capture_window, open_detached_window};
use serde::Serialize;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct StateSyncPayload {
    domain: String,
    source_window_id: String,
    entity_id: Option<String>,
    ts: u64,
}

#[tauri::command]
pub fn get_sidecar_connection(state: State<'_, Arc<SidecarManager>>) -> SidecarConnection {
    state.connection()
}

#[tauri::command]
pub fn open_workspace_window(
    app: AppHandle,
    route: String,
    title: String,
    width: Option<f64>,
    height: Option<f64>,
    label: Option<String>,
) -> Result<(), String> {
    open_detached_window(
        &app,
        route,
        title,
        width.unwrap_or(1120.0),
        height.unwrap_or(760.0),
        label,
    )
}

#[tauri::command]
pub fn emit_state_sync(
    app: AppHandle,
    domain: String,
    source_window_id: String,
    entity_id: Option<String>,
) -> Result<(), String> {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    app.emit(
        "knownexus://state-sync",
        StateSyncPayload {
            domain,
            source_window_id,
            entity_id,
            ts,
        },
    )
    .map_err(|e| format!("跨窗口同步广播失败: {e}"))
}

#[tauri::command]
pub fn hide_quick_capture(app: AppHandle) {
    hide_quick_capture_window(&app);
}

#[tauri::command]
pub fn reveal_path_in_file_manager(
    state: State<'_, Arc<SidecarManager>>,
    path: String,
) -> Result<(), String> {
    let data_dir_str = state
        .connection()
        .data_dir
        .filter(|d| !d.trim().is_empty())
        .ok_or_else(|| "Sidecar 应用数据目录尚未初始化，拒绝访问本地文件系统".to_string())?;
    let data_dir = PathBuf::from(data_dir_str);
    let safe_path = validate_reveal_target(&path, &data_dir)?;

    #[cfg(target_os = "windows")]
    {
        let display_path = strip_windows_verbatim_prefix(&safe_path)?;
        Command::new("explorer")
            .arg(format!("/select,{display_path}"))
            .spawn()
            .map_err(|e| format!("打开资源管理器失败: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &safe_path.to_string_lossy()])
            .spawn()
            .map_err(|e| format!("打开 Finder 失败: {e}"))?;
        return Ok(());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let dir = safe_path.parent().unwrap_or(&safe_path);
        Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| format!("打开文件管理器失败: {e}"))?;
        return Ok(());
    }
}

/// Enforce strict containment inside the managed app data directory, rejecting UNC paths,
/// parent traversal segments, and symbolic links before touching Explorer/Finder.
pub(crate) fn validate_reveal_target(raw: &str, data_dir: &Path) -> Result<PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("文件路径不能为空".to_string());
    }
    // Reject Windows UNC / network share paths before any filesystem metadata probe.
    if trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        return Err("拒绝访问网络共享或 UNC 路径".to_string());
    }

    let candidate = Path::new(trimmed);
    for comp in candidate.components() {
        if matches!(comp, Component::ParentDir) {
            return Err("文件路径不能包含上级目录跳转".to_string());
        }
    }

    let meta = std::fs::symlink_metadata(candidate)
        .map_err(|_| "目标文件或目录不存在".to_string())?;
    if meta.file_type().is_symlink() {
        return Err("拒绝打开符号链接路径".to_string());
    }

    let canonical_root = data_dir
        .canonicalize()
        .map_err(|e| format!("无法解析应用数据根目录: {e}"))?;
    let canonical_target = candidate
        .canonicalize()
        .map_err(|e| format!("无法解析目标本地路径: {e}"))?;

    if !canonical_target.starts_with(&canonical_root) {
        return Err("目标路径超出 KnowNexus 应用数据目录范围".to_string());
    }

    // Restrict reveals to managed subdirectories (source_objects / logs) or root data_dir itself.
    let allowed_roots = [
        canonical_root.clone(),
        canonical_root.join("source_objects"),
        canonical_root.join("logs"),
    ];
    let allowed = canonical_target == canonical_root
        || allowed_roots[1..]
            .iter()
            .any(|sub| canonical_target.starts_with(sub));
    if !allowed {
        return Err("仅允许定位资料原件目录、日志目录或应用数据根目录".to_string());
    }

    // Ensure no intermediate component between canonical_root and candidate is a symlink.
    if let Ok(rel) = canonical_target.strip_prefix(&canonical_root) {
        let mut cursor = canonical_root.clone();
        for comp in rel.components() {
            cursor.push(comp);
            if let Ok(step_meta) = std::fs::symlink_metadata(&cursor) {
                if step_meta.file_type().is_symlink() {
                    return Err("拒绝经过符号链接访问本地路径".to_string());
                }
            }
        }
    }

    Ok(canonical_target)
}

#[cfg(any(target_os = "windows", test))]
pub(crate) fn strip_windows_verbatim_prefix(path: &Path) -> Result<String, String> {
    let raw = path.to_string_lossy();
    if raw.starts_with(r"\\?\UNC\") {
        return Err("拒绝访问 UNC 网络共享路径".to_string());
    }
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        return Ok(stripped.to_string());
    }
    Ok(raw.into_owned())
}

#[cfg(test)]
mod tests {
    use super::{strip_windows_verbatim_prefix, validate_reveal_target};
    use std::path::Path;

    #[test]
    fn rejects_unc_and_parent_traversal_paths() {
        let root = std::env::temp_dir();
        assert!(validate_reveal_target(r"\\evil\share\secret.pdf", &root).is_err());
        assert!(validate_reveal_target("//evil/share/secret.pdf", &root).is_err());
        assert!(validate_reveal_target(r"C:\Windows\..\System32\cmd.exe", &root).is_err());
        assert!(validate_reveal_target("", &root).is_err());
    }

    #[test]
    fn enforces_data_dir_and_managed_subdirectory_containment() {
        let base = std::env::temp_dir().join(format!("kn-reveal-test-{}", std::process::id()));
        let objects = base.join("source_objects");
        let secrets = base.join("secrets");
        std::fs::create_dir_all(&objects).unwrap();
        std::fs::create_dir_all(&secrets).unwrap();
        let ok_file = objects.join("doc.pdf");
        let secret_file = secrets.join("vault.key");
        std::fs::write(&ok_file, b"pdf").unwrap();
        std::fs::write(&secret_file, b"key").unwrap();

        assert!(validate_reveal_target(&ok_file.to_string_lossy(), &base).is_ok());
        assert!(validate_reveal_target(&secret_file.to_string_lossy(), &base).is_err());

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn strips_windows_verbatim_prefix_and_rejects_unc_verbatim() {
        let stripped = strip_windows_verbatim_prefix(Path::new(r"\\?\C:\Users\demo\file.pdf")).unwrap();
        assert_eq!(stripped, r"C:\Users\demo\file.pdf");
        assert!(strip_windows_verbatim_prefix(Path::new(r"\\?\UNC\host\share\a.pdf")).is_err());
    }
}
