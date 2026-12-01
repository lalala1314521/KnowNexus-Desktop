mod commands;
mod shortcut;
mod sidecar;
mod tray;
mod window;

use sidecar::SidecarManager;
use std::sync::Arc;
use tauri::{RunEvent, WindowEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let sidecar_manager = Arc::new(SidecarManager::disconnected());
    let sidecar_for_setup = Arc::clone(&sidecar_manager);
    let sidecar_for_exit = Arc::clone(&sidecar_manager);

    let app = tauri::Builder::default()
        .manage(sidecar_manager)
        .plugin(tauri_plugin_single_instance::init(|app_handle, _args, _cwd| {
            window::focus_main_window(app_handle);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::get_sidecar_connection,
            commands::open_workspace_window,
            commands::emit_state_sync,
            commands::hide_quick_capture,
            commands::reveal_path_in_file_manager,
        ])
        .on_window_event(|win, event| {
            if win.label() == window::MAIN_WINDOW_LABEL {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    // Minimize to system tray on close; explicit exit lives in tray menu.
                    api.prevent_close();
                    let _ = win.hide();
                }
            }
        })
        .setup(move |app| {
            let handle = app.handle();
            if let Err(err) = sidecar_for_setup.start(handle) {
                eprintln!("[KnowNexus] Sidecar 启动告警: {err}");
            }
            if let Err(err) = tray::setup_tray(handle) {
                eprintln!("[KnowNexus] 系统托盘初始化失败: {err}");
            }
            shortcut::register_default_shortcuts(handle);
            window::create_main_window(handle).map_err(|err| {
                sidecar_for_setup.shutdown();
                std::io::Error::other(err)
            })?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Failed to initialize KnowNexus Tauri application");

    app.run(move |_app_handle, event| {
        if let RunEvent::Exit = event {
            sidecar_for_exit.shutdown();
        }
    });
}
