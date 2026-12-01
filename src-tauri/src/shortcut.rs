use crate::window::toggle_quick_capture;
use tauri::AppHandle;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub const DEFAULT_QUICK_CAPTURE_SHORTCUT: &str = "CmdOrCtrl+Shift+N";

pub fn register_default_shortcuts(app: &AppHandle) {
    let shortcut = DEFAULT_QUICK_CAPTURE_SHORTCUT;
    if let Err(err) = app.global_shortcut().on_shortcut(shortcut, |app_handle, _shortcut, event| {
        if event.state == ShortcutState::Pressed {
            toggle_quick_capture(app_handle);
        }
    }) {
        eprintln!("[KnowNexus] 注册全局快捷键 {shortcut} 失败（可能被其他程序占用）: {err}");
    }
}
