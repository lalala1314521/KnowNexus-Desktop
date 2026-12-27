//! Linked only into a temporary copy of the desktop crate by run.py.
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

#[derive(Default)]
struct Reports(Mutex<std::collections::BTreeMap<String, String>>);

#[tauri::command]
fn record_probe(
    app: AppHandle,
    window: WebviewWindow,
    reports: State<'_, Reports>,
    phase: String,
    id: String,
    detail: String,
) -> Result<(), String> {
    let mut seen = reports.0.lock().map_err(|e| e.to_string())?;
    let key = format!("{}:{phase}", window.label());
    println!("{key} {id} {detail}");
    if phase == "error" || seen.insert(key, id.clone()).is_some() {
        app.exit(1);
        return Ok(());
    }
    if seen.contains_key(&format!("main:{phase}"))
        && seen.contains_key(&format!("workspace-sync:{phase}"))
    {
        if seen[&format!("main:{phase}")] == seen[&format!("workspace-sync:{phase}")] {
            app.exit(2);
        } else if phase == "done" {
            println!("SYNC_OK");
            app.exit(0);
        } else {
            app.emit("probe-start", (phase, seen.clone()))
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

pub fn run_probe() {
    tauri::Builder::default()
        .manage(Reports::default())
        .invoke_handler(tauri::generate_handler![
            crate::commands::emit_state_sync,
            record_probe
        ])
        .setup(|app| {
            for label in ["main", "workspace-sync"] {
                let window = WebviewWindowBuilder::new(app, label, WebviewUrl::default())
                    .title(format!("KnowNexus IPC verification / {label}"))
                    .inner_size(480.0, 320.0)
                    .focused(false)
                    .build()?;
                println!("WINDOW {} {:?}", label, window.hwnd()?);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("isolated Tauri IPC verification");
}
