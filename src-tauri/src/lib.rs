mod commands;
mod files;
mod menu;
mod preferences;
mod shortcut;
mod sidecar;
mod tray;
mod window;
mod window_state;

use files::{PendingOpenQueue, RecentFilesStore};
use preferences::{CloseAction, PreferencesState};
use shortcut::ShortcutRegistryState;
use sidecar::SidecarManager;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;
use tauri::{Manager, RunEvent, WindowEvent};
use window_state::WindowStateStore;

static FILE_OP_SEQ: AtomicU64 = AtomicU64::new(0);

/// Cross-platform atomic file write: writes and syncs to a process-unique sibling
/// temporary file, then replaces `target` safely (including Windows overwrite handling)
/// without discarding filesystem errors.
pub(crate) fn atomic_write_bytes(target: &Path, bytes: &[u8]) -> Result<(), String> {
    if target.is_dir() {
        return Err(format!("目标路径是目录而非文件: {}", target.display()));
    }
    if let Some(parent) = target.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)
                .map_err(|err| format!("无法创建目标目录 {}: {err}", parent.display()))?;
        }
    }

    let seq = FILE_OP_SEQ.fetch_add(1, Ordering::Relaxed);
    let file_name = target
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("file");
    let tmp = target.with_file_name(format!(".{file_name}.{}.{seq}.tmp", std::process::id()));

    {
        let mut file = std::fs::File::create(&tmp)
            .map_err(|err| format!("无法创建临时文件 {}: {err}", tmp.display()))?;
        if let Err(err) = file.write_all(bytes).and_then(|()| file.sync_all()) {
            drop(file);
            let _ = std::fs::remove_file(&tmp);
            return Err(format!("无法写入临时文件 {}: {err}", tmp.display()));
        }
    }

    #[cfg(windows)]
    {
        if let Err(first_err) = std::fs::rename(&tmp, target) {
            if target.is_file() {
                let bak =
                    target.with_file_name(format!(".{file_name}.{}.{seq}.bak", std::process::id()));
                if let Err(bak_err) = std::fs::rename(target, &bak) {
                    let _ = std::fs::remove_file(&tmp);
                    return Err(format!(
                        "无法备份已有文件 {}: {bak_err} (首次重命名失败: {first_err})",
                        target.display()
                    ));
                }
                if let Err(rename_err) = std::fs::rename(&tmp, target) {
                    let rollback_note = match std::fs::rename(&bak, target) {
                        Ok(()) => String::new(),
                        Err(rb_err) => {
                            format!("，且回滚原文件失败 ({}): {rb_err}", bak.display())
                        }
                    };
                    let _ = std::fs::remove_file(&tmp);
                    return Err(format!(
                        "无法保存文件 {}: {rename_err}{rollback_note}",
                        target.display()
                    ));
                }
                // Best-effort cleanup of backup after successful replacement.
                let _ = std::fs::remove_file(&bak);
            } else {
                let _ = std::fs::remove_file(&tmp);
                return Err(format!("无法保存文件 {}: {first_err}", target.display()));
            }
        }
    }

    #[cfg(not(windows))]
    {
        if let Err(err) = std::fs::rename(&tmp, target) {
            let _ = std::fs::remove_file(&tmp);
            return Err(format!("无法保存文件 {}: {err}", target.display()));
        }
    }

    Ok(())
}

pub(crate) fn is_dir_writable(dir: &Path) -> bool {
    if std::fs::create_dir_all(dir).is_err() {
        return false;
    }
    let seq = FILE_OP_SEQ.fetch_add(1, Ordering::Relaxed);
    let probe = dir.join(format!(".kn-probe-{}-{seq}", std::process::id()));
    match std::fs::write(&probe, b"ok") {
        Ok(()) => {
            let _ = std::fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

pub(crate) fn resolve_repo_root() -> Option<PathBuf> {
    let cwd = std::env::current_dir().ok()?;
    if cwd.join("app").join("web").join("sidecar.py").is_file() {
        return Some(cwd);
    }
    if let Some(parent) = cwd.parent() {
        if parent.join("app").join("web").join("sidecar.py").is_file() {
            return Some(parent.to_path_buf());
        }
    }
    None
}

pub(crate) fn has_quit_flag<I, S>(args: I) -> bool
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    args.into_iter().any(|arg| {
        let trimmed = arg.as_ref().trim();
        trimmed.eq_ignore_ascii_case("--quit") || trimmed.eq_ignore_ascii_case("/quit")
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let quit_requested = has_quit_flag(std::env::args().skip(1));
    let sidecar_manager = Arc::new(SidecarManager::disconnected());
    let sidecar_for_setup = Arc::clone(&sidecar_manager);
    let sidecar_for_exit = Arc::clone(&sidecar_manager);

    let app = tauri::Builder::default()
        .manage(sidecar_manager)
        .manage(ShortcutRegistryState::empty())
        .manage(PendingOpenQueue::empty())
        .manage(commands::ExportedFilesAllowlist::new())
        .manage(Arc::new(window::CloseCoordinator::new()))
        .plugin(tauri_plugin_single_instance::init(|app_handle, args, _cwd| {
            let forwarded: Vec<String> = args.into_iter().skip(1).collect();
            if has_quit_flag(&forwarded) {
                window::request_app_quit_with_flush(app_handle.clone());
                return;
            }
            window::focus_main_window(app_handle);
            files::handle_external_args(app_handle, forwarded);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::get_sidecar_connection,
            commands::get_sidecar_status,
            commands::restart_sidecar,
            commands::get_app_info,
            commands::get_shortcut_statuses,
            commands::restore_backup,
            commands::get_recent_files,
            commands::open_recent_file,
            commands::drain_pending_open_events,
            commands::open_workspace_window,
            commands::focus_main_window,
            commands::set_window_progress,
            commands::emit_state_sync,
            commands::hide_quick_capture,
            commands::set_quick_capture_shortcut,
            commands::save_export_file_with_dialog,
            commands::reveal_path_in_file_manager,
            commands::get_app_preferences,
            commands::set_close_action,
            commands::set_storage_directories,
            commands::confirm_close_ready,
            commands::quit_app,
        ])
        .on_window_event(|win, event| {
            match event {
                WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
                    let app = win.app_handle();
                    if let Some(store) = app.try_state::<Arc<WindowStateStore>>() {
                        if let Some(webview) = app.get_webview_window(win.label()) {
                            store.inner().record_window(&webview);
                        }
                    }
                }
                WindowEvent::CloseRequested { api, .. } => {
                    let app = win.app_handle().clone();
                    if let Some(store) = app.try_state::<Arc<WindowStateStore>>() {
                        if let Some(webview) = app.get_webview_window(win.label()) {
                            store.inner().record_window(&webview);
                        }
                        store.flush();
                    }
                    if win.label() == window::MAIN_WINDOW_LABEL {
                        // Frameless windows must never vanish without an explicit quit/hide decision.
                        api.prevent_close();
                        let action = app
                            .try_state::<PreferencesState>()
                            .map(|state| state.snapshot().close_action)
                            .unwrap_or_default();
                        match action {
                            CloseAction::Tray => {
                                let _ = win.hide();
                            }
                            CloseAction::Quit => {
                                window::request_window_close_with_flush(
                                    app,
                                    win.label().to_string(),
                                    window::CloseIntent::QuitApp,
                                );
                            }
                        }
                    } else {
                        let bypassed = app
                            .try_state::<Arc<window::CloseCoordinator>>()
                            .map(|coord| coord.is_bypassed(win.label()))
                            .unwrap_or(false);
                        if !bypassed {
                            api.prevent_close();
                            window::request_window_close_with_flush(
                                app,
                                win.label().to_string(),
                                window::CloseIntent::DestroyWindow,
                            );
                        }
                    }
                }
                WindowEvent::Destroyed => {
                    let app = win.app_handle();
                    if let Some(coord) = app.try_state::<Arc<window::CloseCoordinator>>() {
                        coord.clear_label(win.label());
                    }
                }
                _ => {}
            }
        })
        .setup(move |app| {
            if quit_requested {
                // Launched with `--quit`/`/quit` when no existing instance was running:
                // return immediately without spawning Sidecar, tray, or windows.
                return Ok(());
            }
            let boot_started = Instant::now();
            // Windows stores the shell preferences alongside the default database.
            // Recover before reading settings or allowing any window-state write.
            if let Ok(dir) = app.path().app_data_dir() {
                sidecar::recover_pending_restore_if_needed(&dir).map_err(std::io::Error::other)?;
            }
            app.manage(PreferencesState::load(app.handle()));
            app.manage(WindowStateStore::load(app.handle()));
            app.manage(RecentFilesStore::load(app.handle()));
            let handle = app.handle();

            // Mark initial Sidecar boot pending before creating the main window so early IPC
            // calls see `"starting"` and wait cleanly while displaying immediate window feedback.
            sidecar_for_setup.prepare_async_startup();

            if let Err(err) = menu::setup_app_menu(handle) {
                eprintln!("[KnowNexus] 应用菜单初始化告警: {err}");
            }
            if let Err(err) = tray::setup_tray(handle) {
                eprintln!("[KnowNexus] 系统托盘初始化失败: {err}");
            }
            shortcut::register_default_shortcuts(handle);
            window::create_main_window(handle).map_err(|err| {
                sidecar_for_setup.shutdown();
                std::io::Error::other(err)
            })?;

            // Start Python Sidecar asynchronously so the main window renders immediately even
            // when antivirus cold-scans the bundled PyInstaller executable.
            let startup_args: Vec<String> = std::env::args().skip(1).collect();
            let bg_handle = handle.clone();
            let bg_sidecar = Arc::clone(&sidecar_for_setup);
            std::thread::spawn(move || {
                if let Err(err) = bg_sidecar.start_initial(&bg_handle) {
                    eprintln!("[KnowNexus] Sidecar 启动告警: {err}");
                }
                bg_sidecar.finish_async_startup();
                files::handle_external_args(&bg_handle, startup_args);
            });

            eprintln!(
                "[KnowNexus] 主窗口已就绪（Sidecar 后台启动中），窗口初始化耗时 {} ms",
                boot_started.elapsed().as_millis()
            );
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Failed to initialize KnowNexus Tauri application");

    if quit_requested {
        app.cleanup_before_exit();
        return;
    }

    app.run(move |app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(store) = app_handle.try_state::<Arc<WindowStateStore>>() {
                store.flush();
            }
            sidecar_for_exit.shutdown();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::{atomic_write_bytes, has_quit_flag};

    #[test]
    fn detects_quit_cli_flags_case_insensitively() {
        assert!(has_quit_flag(["--quit"]));
        assert!(has_quit_flag(["/quit"]));
        assert!(has_quit_flag(["  --QUIT  "]));
        assert!(has_quit_flag(["--foo", "/QUIT", "doc.pdf"]));
        assert!(!has_quit_flag(["--quiet"]));
        assert!(!has_quit_flag(["quit.md"]));
        assert!(!has_quit_flag(["--quit-now"]));
        assert!(!has_quit_flag(Vec::<String>::new()));
    }

    #[test]
    fn atomic_write_bytes_overwrites_cleanly_and_preserves_target_on_failure() {
        let root = std::env::temp_dir().join(format!("kn-atomic-write-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();

        let target = root.join("state.json");
        atomic_write_bytes(&target, br#"{"v":1}"#).unwrap();
        assert_eq!(std::fs::read_to_string(&target).unwrap(), r#"{"v":1}"#);

        atomic_write_bytes(&target, br#"{"v":2}"#).unwrap();
        assert_eq!(std::fs::read_to_string(&target).unwrap(), r#"{"v":2}"#);

        // Attempting to overwrite a directory must fail cleanly without leaving temp/bak files
        // or deleting the directory.
        let dir_target = root.join("occupied-dir");
        std::fs::create_dir_all(&dir_target).unwrap();
        let sentinel = dir_target.join("keep.txt");
        std::fs::write(&sentinel, b"intact").unwrap();
        assert!(atomic_write_bytes(&dir_target, b"bad").is_err());
        assert_eq!(std::fs::read_to_string(&sentinel).unwrap(), "intact");

        let stray: Vec<_> = std::fs::read_dir(&root)
            .unwrap()
            .flatten()
            .filter(|e| {
                let name = e.file_name().to_string_lossy().into_owned();
                name.ends_with(".tmp") || name.ends_with(".bak")
            })
            .collect();
        assert!(stray.is_empty(), "stray temp/bak files left behind: {stray:?}");

        let _ = std::fs::remove_dir_all(&root);
    }
}
