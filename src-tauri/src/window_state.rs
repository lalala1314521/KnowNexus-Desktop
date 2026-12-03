//! 窗口几何与最大化状态持久化（WP-03）。
//!
//! 仅记录主窗口与独立工作区窗口的位置、尺寸和最大化状态，排除 `quick-capture`；
//! 位置/尺寸变化采用 300ms 去抖原子写入 `window-state.json`，启动恢复前按当前
//! 显示器工作区校验边界，避免副屏断开后窗口落到屏幕外。

use crate::window::QUICK_CAPTURE_LABEL;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Manager, WebviewWindow};

const WINDOW_STATE_FILE: &str = "window-state.json";
const DEBOUNCE_MS: u64 = 300;
const MIN_VISIBLE_OVERLAP: i32 = 120;
const MIN_VISIBLE_HEIGHT: i32 = 60;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedWindowGeometry {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    #[serde(default)]
    pub maximized: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MonitorRect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct RestoredGeometry {
    pub position: Option<(i32, i32)>,
    pub width: f64,
    pub height: f64,
    pub maximized: bool,
}

pub struct WindowStateStore {
    /// Lock ordering is strictly `write_lock -> entries`.
    /// `record_window` only locks `entries` so UI resize/move events never block on disk I/O.
    write_lock: Mutex<()>,
    entries: Mutex<HashMap<String, SavedWindowGeometry>>,
    path: Option<PathBuf>,
    revision: AtomicU64,
    dirty: AtomicBool,
}

impl WindowStateStore {
    pub fn load(app: &AppHandle) -> Arc<Self> {
        let path = window_state_path(app);
        let entries = path
            .as_deref()
            .and_then(|p| fs::read_to_string(p).ok())
            .map(|raw| parse_window_state(&raw))
            .unwrap_or_default();
        Arc::new(Self {
            write_lock: Mutex::new(()),
            entries: Mutex::new(entries),
            path,
            revision: AtomicU64::new(0),
            dirty: AtomicBool::new(false),
        })
    }

    pub fn restore_for(
        &self,
        app: &AppHandle,
        label: &str,
        default_w: f64,
        default_h: f64,
        min_w: f64,
        min_h: f64,
    ) -> RestoredGeometry {
        if is_excluded_window(label) {
            return RestoredGeometry {
                position: None,
                width: default_w,
                height: default_h,
                maximized: false,
            };
        }
        let saved = self
            .entries
            .lock()
            .ok()
            .and_then(|map| map.get(label).cloned());
        let monitors = collect_monitor_rects(app);
        resolve_restored_geometry(
            saved.as_ref(),
            &monitors,
            default_w,
            default_h,
            min_w,
            min_h,
        )
    }

    pub fn record_window(self: &Arc<Self>, win: &WebviewWindow) {
        let label = win.label();
        if is_excluded_window(label) {
            return;
        }
        if win.is_minimized().unwrap_or(false) {
            return;
        }
        let maximized = win.is_maximized().unwrap_or(false);
        let scale = win.scale_factor().unwrap_or(1.0).max(0.5);

        let target_rev = {
            let Ok(mut map) = self.entries.lock() else {
                return;
            };
            let updated = if maximized {
                if let Some(existing) = map.get_mut(label) {
                    if existing.maximized {
                        false
                    } else {
                        existing.maximized = true;
                        true
                    }
                } else {
                    let pos = win
                        .outer_position()
                        .map(|p| ((p.x as f64 / scale).round() as i32, (p.y as f64 / scale).round() as i32))
                        .unwrap_or((80, 80));
                    map.insert(
                        label.to_string(),
                        SavedWindowGeometry {
                            x: pos.0,
                            y: pos.1,
                            width: 1360,
                            height: 860,
                            maximized: true,
                        },
                    );
                    true
                }
            } else {
                let Ok(size) = win.inner_size() else {
                    return;
                };
                let Ok(pos) = win.outer_position() else {
                    return;
                };
                let logical_w = (size.width as f64 / scale).round() as u32;
                let logical_h = (size.height as f64 / scale).round() as u32;
                if logical_w < 420 || logical_h < 280 {
                    return;
                }
                let logical_x = (pos.x as f64 / scale).round() as i32;
                let logical_y = (pos.y as f64 / scale).round() as i32;
                let next = SavedWindowGeometry {
                    x: logical_x,
                    y: logical_y,
                    width: logical_w,
                    height: logical_h,
                    maximized: false,
                };
                if map.get(label) == Some(&next) {
                    false
                } else {
                    map.insert(label.to_string(), next);
                    true
                }
            };

            if !updated {
                return;
            }
            self.dirty.store(true, Ordering::SeqCst);
            self.revision.fetch_add(1, Ordering::SeqCst) + 1
        };

        let store = Arc::clone(self);
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(DEBOUNCE_MS));
            if store.revision.load(Ordering::SeqCst) == target_rev {
                store.flush();
            }
        });
    }

    pub fn flush(&self) {
        let _write_guard = self
            .write_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        if !self.dirty.load(Ordering::SeqCst) {
            return;
        }
        let Some(path) = self.path.as_deref() else {
            return;
        };
        let (snapshot, snap_rev) = match self.entries.lock() {
            Ok(map) => (map.clone(), self.revision.load(Ordering::SeqCst)),
            Err(_) => return,
        };
        match write_window_state(path, &snapshot) {
            Ok(()) => {
                // Only clear `dirty` if no newer `record_window` updated state during disk I/O.
                if let Ok(_entries_guard) = self.entries.lock() {
                    if self.revision.load(Ordering::SeqCst) == snap_rev {
                        self.dirty.store(false, Ordering::SeqCst);
                    }
                }
            }
            Err(err) => {
                // Keep `dirty = true` so subsequent flushes or exit retry writing.
                eprintln!("[KnowNexus] 保存窗口几何状态失败: {err}");
            }
        }
    }
}

pub fn is_excluded_window(label: &str) -> bool {
    label == QUICK_CAPTURE_LABEL
}

fn window_state_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .or_else(|| app.path().app_local_data_dir().ok())
        .map(|dir| dir.join(WINDOW_STATE_FILE))
}

fn collect_monitor_rects(app: &AppHandle) -> Vec<MonitorRect> {
    let Ok(monitors) = app.available_monitors() else {
        return Vec::new();
    };
    monitors
        .into_iter()
        .map(|monitor| {
            let scale = monitor.scale_factor().max(0.5);
            let pos = monitor.position();
            let size = monitor.size();
            MonitorRect {
                x: (pos.x as f64 / scale).round() as i32,
                y: (pos.y as f64 / scale).round() as i32,
                width: (size.width as f64 / scale).round().max(1.0) as u32,
                height: (size.height as f64 / scale).round().max(1.0) as u32,
            }
        })
        .collect()
}

pub fn parse_window_state(raw: &str) -> HashMap<String, SavedWindowGeometry> {
    let Ok(mut map) = serde_json::from_str::<HashMap<String, SavedWindowGeometry>>(raw) else {
        return HashMap::new();
    };
    map.retain(|label, _| !is_excluded_window(label));
    map
}

fn rect_visible_on_monitor(x: i32, y: i32, w: u32, h: u32, mon: MonitorRect) -> bool {
    let win_right = x.saturating_add(w as i32);
    let win_bottom = y.saturating_add(h as i32);
    let mon_right = mon.x.saturating_add(mon.width as i32);
    let mon_bottom = mon.y.saturating_add(mon.height as i32);

    let overlap_x = win_right.min(mon_right) - x.max(mon.x);
    let overlap_y = win_bottom.min(mon_bottom) - y.max(mon.y);
    // Top titlebar strip must stay reachable vertically inside the monitor.
    let titlebar_visible = y >= mon.y - 24 && y <= mon_bottom - MIN_VISIBLE_HEIGHT;
    overlap_x >= MIN_VISIBLE_OVERLAP && overlap_y >= MIN_VISIBLE_HEIGHT && titlebar_visible
}

pub fn resolve_restored_geometry(
    saved: Option<&SavedWindowGeometry>,
    monitors: &[MonitorRect],
    default_w: f64,
    default_h: f64,
    min_w: f64,
    min_h: f64,
) -> RestoredGeometry {
    let Some(geom) = saved else {
        return RestoredGeometry {
            position: None,
            width: default_w,
            height: default_h,
            maximized: false,
        };
    };

    let mut width = (geom.width as f64).clamp(min_w, 3840.0);
    let mut height = (geom.height as f64).clamp(min_h, 2160.0);

    if monitors.is_empty() {
        return RestoredGeometry {
            position: Some((geom.x, geom.y)),
            width,
            height,
            maximized: geom.maximized,
        };
    }

    let visible_mon = monitors
        .iter()
        .copied()
        .find(|mon| rect_visible_on_monitor(geom.x, geom.y, width as u32, height as u32, *mon));

    if let Some(mon) = visible_mon {
        // Never restore larger than the host monitor's usable span.
        width = width.min((mon.width as f64).max(min_w));
        height = height.min((mon.height as f64).max(min_h));
        RestoredGeometry {
            position: Some((geom.x, geom.y)),
            width,
            height,
            maximized: geom.maximized,
        }
    } else {
        // Secondary display unplugged or coordinates out of bounds: fall back to centered.
        let primary = monitors[0];
        width = width.min((primary.width as f64).max(min_w));
        height = height.min((primary.height as f64).max(min_h));
        RestoredGeometry {
            position: None,
            width,
            height,
            maximized: geom.maximized,
        }
    }
}

fn write_window_state(
    path: &Path,
    entries: &HashMap<String, SavedWindowGeometry>,
) -> Result<(), String> {
    let json = serde_json::to_string_pretty(entries)
        .map_err(|err| format!("无法序列化窗口几何状态: {err}"))?;
    crate::atomic_write_bytes(path, json.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::{
        is_excluded_window, parse_window_state, resolve_restored_geometry, MonitorRect,
        SavedWindowGeometry,
    };

    #[test]
    fn excludes_quick_capture_from_persistence() {
        assert!(is_excluded_window("quick-capture"));
        assert!(!is_excluded_window("main"));
        assert!(!is_excluded_window("workspace-sources-abc"));

        let parsed = parse_window_state(
            r#"{
                "main": {"x": 120, "y": 80, "width": 1400, "height": 900, "maximized": false},
                "quick-capture": {"x": 200, "y": 200, "width": 560, "height": 340, "maximized": false}
            }"#,
        );
        assert!(parsed.contains_key("main"));
        assert!(!parsed.contains_key("quick-capture"));
    }

    #[test]
    fn corrupt_window_state_returns_empty_map() {
        assert!(parse_window_state("not valid json").is_empty());
    }

    #[test]
    fn restores_valid_geometry_on_primary_or_secondary_monitor() {
        let monitors = vec![
            MonitorRect { x: 0, y: 0, width: 1920, height: 1080 },
            MonitorRect { x: 1920, y: 0, width: 2560, height: 1440 },
        ];
        let saved = SavedWindowGeometry {
            x: 2100,
            y: 120,
            width: 1440,
            height: 920,
            maximized: true,
        };
        let restored = resolve_restored_geometry(Some(&saved), &monitors, 1360.0, 860.0, 960.0, 640.0);
        assert_eq!(restored.position, Some((2100, 120)));
        assert_eq!(restored.width, 1440.0);
        assert_eq!(restored.height, 920.0);
        assert!(restored.maximized);
    }

    #[test]
    fn falls_back_to_centered_when_secondary_monitor_was_unplugged() {
        let monitors = vec![MonitorRect { x: 0, y: 0, width: 1920, height: 1080 }];
        let offscreen = SavedWindowGeometry {
            x: 2400,
            y: 150,
            width: 1280,
            height: 820,
            maximized: false,
        };
        let restored =
            resolve_restored_geometry(Some(&offscreen), &monitors, 1360.0, 860.0, 960.0, 640.0);
        assert_eq!(restored.position, None);
        assert_eq!(restored.width, 1280.0);
        assert_eq!(restored.height, 820.0);
    }

    #[test]
    fn clamps_undersized_saved_dimensions_to_minimums() {
        let monitors = vec![MonitorRect { x: 0, y: 0, width: 1920, height: 1080 }];
        let tiny = SavedWindowGeometry {
            x: 100,
            y: 100,
            width: 200,
            height: 150,
            maximized: false,
        };
        let restored = resolve_restored_geometry(Some(&tiny), &monitors, 1360.0, 860.0, 960.0, 640.0);
        assert_eq!(restored.position, Some((100, 100)));
        assert_eq!(restored.width, 960.0);
        assert_eq!(restored.height, 640.0);
    }

    #[test]
    fn flush_serializes_concurrent_writes_and_retains_dirty_on_failure() {
        use super::WindowStateStore;
        use std::collections::HashMap;
        use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
        use std::sync::{Arc, Mutex};

        let root = std::env::temp_dir().join(format!("kn-winstate-flush-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();

        // 1. Failing write (target path is a directory) must keep `dirty = true`.
        let dir_as_file = root.join("blocked-dir");
        std::fs::create_dir_all(&dir_as_file).unwrap();
        let mut initial = HashMap::new();
        initial.insert(
            "main".to_string(),
            SavedWindowGeometry {
                x: 40,
                y: 50,
                width: 1200,
                height: 800,
                maximized: false,
            },
        );
        let failing_store = WindowStateStore {
            write_lock: Mutex::new(()),
            entries: Mutex::new(initial.clone()),
            path: Some(dir_as_file.clone()),
            revision: AtomicU64::new(1),
            dirty: AtomicBool::new(true),
        };
        failing_store.flush();
        assert!(failing_store.dirty.load(Ordering::SeqCst));

        // 2. Concurrent flushes on a valid file serialize safely and clear `dirty` on success.
        let target = root.join("window-state.json");
        let store = Arc::new(WindowStateStore {
            write_lock: Mutex::new(()),
            entries: Mutex::new(initial),
            path: Some(target.clone()),
            revision: AtomicU64::new(1),
            dirty: AtomicBool::new(true),
        });
        let mut handles = Vec::new();
        for i in 0..4 {
            let s = Arc::clone(&store);
            handles.push(std::thread::spawn(move || {
                {
                    let mut map = s.entries.lock().unwrap();
                    map.insert(
                        "main".to_string(),
                        SavedWindowGeometry {
                            x: 100 + i,
                            y: 80,
                            width: 1360,
                            height: 860,
                            maximized: false,
                        },
                    );
                    s.dirty.store(true, Ordering::SeqCst);
                    s.revision.fetch_add(1, Ordering::SeqCst);
                }
                s.flush();
            }));
        }
        for h in handles {
            h.join().unwrap();
        }
        store.flush();
        assert!(!store.dirty.load(Ordering::SeqCst));
        let raw = std::fs::read_to_string(&target).unwrap();
        let persisted = parse_window_state(&raw);
        let in_mem = store.entries.lock().unwrap().clone();
        assert_eq!(persisted, in_mem);

        let _ = std::fs::remove_dir_all(&root);
    }
}
