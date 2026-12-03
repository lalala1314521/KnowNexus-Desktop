use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

const PREFERENCES_FILE: &str = "preferences.json";

/// What the main window does when the user closes it.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CloseAction {
    /// Quit the whole application (default, matches normal desktop windows).
    #[default]
    Quit,
    /// Hide to the tray so the global quick-capture shortcut keeps working.
    Tray,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppPreferences {
    #[serde(default)]
    pub close_action: CloseAction,
}

/// Managed state holding the current preferences and where they are persisted.
pub struct PreferencesState {
    prefs: Mutex<AppPreferences>,
    path: Option<PathBuf>,
}

impl PreferencesState {
    pub fn load(app: &AppHandle) -> Self {
        let path = preferences_path(app);
        let prefs = path
            .as_deref()
            .map(read_preferences)
            .unwrap_or_default();
        Self {
            prefs: Mutex::new(prefs),
            path,
        }
    }

    pub fn snapshot(&self) -> AppPreferences {
        self.prefs
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }

    pub fn set_close_action(&self, action: CloseAction) -> Result<AppPreferences, String> {
        let mut guard = self
            .prefs
            .lock()
            .map_err(|_| "关闭行为偏好当前不可用".to_string())?;
        let next = AppPreferences {
            close_action: action,
            ..guard.clone()
        };

        // Hold the mutex across persistence and in-memory update so concurrent callers
        // serialize disk writes and memory never diverges from disk.
        if let Some(path) = self.path.as_deref() {
            write_preferences(path, &next)?;
        }

        *guard = next.clone();
        Ok(next)
    }
}

fn preferences_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .or_else(|| app.path().app_local_data_dir().ok())
        .map(|dir| dir.join(PREFERENCES_FILE))
}

fn read_preferences(path: &Path) -> AppPreferences {
    match fs::read_to_string(path) {
        Ok(raw) => parse_preferences(&raw),
        Err(_) => AppPreferences::default(),
    }
}

fn parse_preferences(raw: &str) -> AppPreferences {
    serde_json::from_str::<AppPreferences>(raw).unwrap_or_default()
}

fn write_preferences(path: &Path, prefs: &AppPreferences) -> Result<(), String> {
    let json =
        serde_json::to_string_pretty(prefs).map_err(|err| format!("无法序列化应用偏好: {err}"))?;
    crate::atomic_write_bytes(path, json.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::{parse_preferences, CloseAction};

    #[test]
    fn missing_or_invalid_preferences_default_to_quit() {
        assert_eq!(parse_preferences("{}").close_action, CloseAction::Quit);
        assert_eq!(parse_preferences("not json").close_action, CloseAction::Quit);
        assert_eq!(
            parse_preferences(r#"{"closeAction":"unknown"}"#).close_action,
            CloseAction::Quit
        );
    }

    #[test]
    fn parses_tray_close_action() {
        assert_eq!(
            parse_preferences(r#"{"closeAction":"tray"}"#).close_action,
            CloseAction::Tray
        );
    }

    #[test]
    fn serializes_camel_case_contract_for_frontend() {
        let json = serde_json::to_string(&super::AppPreferences {
            close_action: CloseAction::Tray,
        })
        .unwrap();
        assert_eq!(json, r#"{"closeAction":"tray"}"#);
    }

    #[test]
    fn concurrent_set_close_action_keeps_memory_and_disk_consistent() {
        use super::{read_preferences, AppPreferences, PreferencesState};
        use std::sync::{Arc, Mutex};

        let root = std::env::temp_dir().join(format!("kn-prefs-sync-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let target = root.join("preferences.json");

        let state = Arc::new(PreferencesState {
            prefs: Mutex::new(AppPreferences::default()),
            path: Some(target.clone()),
        });

        let mut handles = Vec::new();
        for i in 0..8 {
            let st = Arc::clone(&state);
            handles.push(std::thread::spawn(move || {
                let action = if i % 2 == 0 {
                    CloseAction::Tray
                } else {
                    CloseAction::Quit
                };
                st.set_close_action(action).unwrap();
            }));
        }
        for h in handles {
            h.join().unwrap();
        }

        assert_eq!(read_preferences(&target), state.snapshot());
        let _ = std::fs::remove_dir_all(&root);
    }
}
