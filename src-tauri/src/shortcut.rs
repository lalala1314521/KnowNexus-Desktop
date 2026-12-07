use crate::preferences::PreferencesState;
use crate::window::toggle_quick_capture;
use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

pub const DEFAULT_QUICK_CAPTURE_SHORTCUT: &str = "CmdOrCtrl+Shift+N";

pub const ALLOWED_QUICK_CAPTURE_SHORTCUTS: &[&str] = &[
    "CmdOrCtrl+Shift+N",
    "Alt+Space",
    "CmdOrCtrl+Alt+N",
];

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GlobalShortcutStatus {
    pub id: String,
    pub label: String,
    pub accelerator: String,
    pub registered: bool,
    pub error: Option<String>,
}

pub struct ShortcutRegistryState {
    statuses: Mutex<Vec<GlobalShortcutStatus>>,
}

impl ShortcutRegistryState {
    pub fn empty() -> Self {
        Self {
            statuses: Mutex::new(Vec::new()),
        }
    }

    pub fn set_statuses(&self, items: Vec<GlobalShortcutStatus>) {
        if let Ok(mut guard) = self.statuses.lock() {
            *guard = items;
        }
    }

    pub fn snapshot(&self) -> Vec<GlobalShortcutStatus> {
        self.statuses
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }
}

pub fn register_quick_capture_shortcut(app: &AppHandle, shortcut: &str) -> GlobalShortcutStatus {
    let _ = app.global_shortcut().unregister_all();
    let status = match app
        .global_shortcut()
        .on_shortcut(shortcut, |app_handle, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                toggle_quick_capture(app_handle);
            }
        }) {
        Ok(()) => GlobalShortcutStatus {
            id: "global.quickCapture".to_string(),
            label: "全局灵感胶囊".to_string(),
            accelerator: shortcut.to_string(),
            registered: true,
            error: None,
        },
        Err(err) => {
            let reason = format!("可能已被其他程序占用（{err}）");
            eprintln!("[KnowNexus] 注册全局快捷键 {shortcut} 失败: {reason}");
            GlobalShortcutStatus {
                id: "global.quickCapture".to_string(),
                label: "全局灵感胶囊".to_string(),
                accelerator: shortcut.to_string(),
                registered: false,
                error: Some(reason),
            }
        }
    };

    let list = vec![status.clone()];
    if let Some(state) = app.try_state::<ShortcutRegistryState>() {
        state.set_statuses(list.clone());
    }
    let _ = app.emit("knownexus://shortcut-status", list);
    status
}

pub fn register_default_shortcuts(app: &AppHandle) {
    let preferred = app
        .try_state::<PreferencesState>()
        .and_then(|st| st.snapshot().quick_capture_shortcut)
        .filter(|s| ALLOWED_QUICK_CAPTURE_SHORTCUTS.contains(&s.as_str()))
        .unwrap_or_else(|| DEFAULT_QUICK_CAPTURE_SHORTCUT.to_string());
    let _ = register_quick_capture_shortcut(app, &preferred);
}
