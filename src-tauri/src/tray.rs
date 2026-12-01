use crate::sidecar::SidecarManager;
use crate::window::{focus_main_window, toggle_quick_capture};
use std::sync::Arc;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open-main", "打开主工作台", true, None::<&str>)?;
    let capture_item = MenuItem::with_id(
        app,
        "quick-capture",
        "快速捕笔记 (Ctrl+Shift+N)",
        true,
        None::<&str>,
    )?;
    let quit_item = MenuItem::with_id(app, "quit", "退出 KnowNexus", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&open_item, &capture_item, &quit_item])?;

    let mut builder = TrayIconBuilder::with_id("knownexus-tray")
        .menu(&menu)
        .tooltip("脉络 KnowNexus")
        .show_menu_on_left_click(false)
        .on_menu_event(|app_handle, event| match event.id.as_ref() {
            "open-main" => focus_main_window(app_handle),
            "quick-capture" => toggle_quick_capture(app_handle),
            "quit" => {
                if let Some(sidecar) = app_handle.try_state::<Arc<SidecarManager>>() {
                    sidecar.shutdown();
                }
                app_handle.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                focus_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app)?;
    Ok(())
}
