use crate::menu::{COMMAND_APP_QUIT, COMMAND_NAV_SETTINGS, MENU_EVENT};
use crate::window::{focus_main_window, toggle_quick_capture, MAIN_WINDOW_LABEL};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter};

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open-main", "打开主工作台", true, None::<&str>)?;
    let capture_item = MenuItem::with_id(
        app,
        "quick-capture",
        "快速捕笔记 (Ctrl+Shift+N)",
        true,
        None::<&str>,
    )?;
    // 托盘“设置/退出”复用应用命令 id，与 macOS 原生菜单和前端 COMMANDS 一致。
    let settings_item =
        MenuItem::with_id(app, COMMAND_NAV_SETTINGS, "设置", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit_item =
        MenuItem::with_id(app, COMMAND_APP_QUIT, "退出 KnowNexus", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[&open_item, &capture_item, &settings_item, &separator, &quit_item],
    )?;

    let mut builder = TrayIconBuilder::with_id("knownexus-tray")
        .menu(&menu)
        .tooltip("脉络 KnowNexus")
        .show_menu_on_left_click(false)
        .on_menu_event(|app_handle, event| match event.id.as_ref() {
            "open-main" => focus_main_window(app_handle),
            "quick-capture" => toggle_quick_capture(app_handle),
            COMMAND_NAV_SETTINGS => {
                focus_main_window(app_handle);
                // 与原生应用菜单同一条命令通道；只投递主窗口，避免独立窗口重复响应。
                let _ = app_handle.emit_to(
                    MAIN_WINDOW_LABEL,
                    MENU_EVENT,
                    COMMAND_NAV_SETTINGS,
                );
            }
            COMMAND_APP_QUIT => crate::window::request_app_quit_with_flush(app_handle.clone()),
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
