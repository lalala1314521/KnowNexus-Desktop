use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Condvar, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

const SHUTDOWN_HTTP_CONNECT_TIMEOUT: Duration = Duration::from_secs(1);
const SHUTDOWN_HTTP_IO_TIMEOUT: Duration = Duration::from_secs(2);
const SHUTDOWN_CHILD_WAIT_TIMEOUT: Duration = Duration::from_secs(4);

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SidecarConnection {
    pub api_base_url: String,
    pub auth_token: String,
    pub data_dir: Option<String>,
    pub backup_dir: Option<String>,
    pub log_dir: Option<String>,
}

#[derive(Deserialize)]
struct ReadyEvent {
    event: String,
    port: u16,
}

#[cfg(windows)]
struct WinJobGuard {
    handle: windows_sys::Win32::Foundation::HANDLE,
}

#[cfg(windows)]
unsafe impl Send for WinJobGuard {}

#[cfg(windows)]
impl Drop for WinJobGuard {
    fn drop(&mut self) {
        if !self.handle.is_null() {
            unsafe {
                windows_sys::Win32::Foundation::CloseHandle(self.handle);
            }
        }
    }
}

#[cfg(windows)]
fn attach_kill_on_close_job(child: &Child) -> Option<WinJobGuard> {
    use std::mem::size_of;
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };

    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return None;
        }
        let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        let ok = SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            &info as *const _ as *const std::ffi::c_void,
            size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        if ok == 0 {
            CloseHandle(job);
            return None;
        }
        let proc_handle = child.as_raw_handle() as windows_sys::Win32::Foundation::HANDLE;
        if AssignProcessToJobObject(job, proc_handle) == 0 {
            CloseHandle(job);
            return None;
        }
        Some(WinJobGuard { handle: job })
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SidecarStatus {
    pub state: String,
    pub pid: Option<u32>,
    pub port: Option<u16>,
    pub attempt: u32,
    pub message: Option<String>,
    pub updated_at: u64,
}

#[derive(Clone, Debug, Default)]
pub struct StorageDirOverrides {
    pub custom_data_dir: Option<String>,
    pub custom_backup_dir: Option<String>,
    pub custom_log_dir: Option<String>,
}

pub struct SidecarManager {
    lifecycle_lock: Mutex<()>,
    connection: Mutex<SidecarConnection>,
    child: Mutex<Option<Child>>,
    status: Mutex<SidecarStatus>,
    stopping: AtomicBool,
    restoring: AtomicBool,
    monitor_generation: AtomicU64,
    startup_gate: (Mutex<bool>, Condvar),
    #[cfg(windows)]
    job_guard: Mutex<Option<WinJobGuard>>,
}

impl SidecarManager {
    pub fn disconnected() -> Self {
        Self {
            lifecycle_lock: Mutex::new(()),
            connection: Mutex::new(SidecarConnection {
                api_base_url: String::new(),
                auth_token: String::new(),
                data_dir: None,
                backup_dir: None,
                log_dir: None,
            }),
            child: Mutex::new(None),
            status: Mutex::new(SidecarStatus {
                state: "disconnected".to_string(),
                pid: None,
                port: None,
                attempt: 0,
                message: None,
                updated_at: now_ms(),
            }),
            stopping: AtomicBool::new(false),
            restoring: AtomicBool::new(false),
            monitor_generation: AtomicU64::new(0),
            startup_gate: (Mutex::new(false), Condvar::new()),
            #[cfg(windows)]
            job_guard: Mutex::new(None),
        }
    }

    /// Mark cold-start Sidecar boot as pending before creating the main window so early
    /// frontend IPC calls see `"starting"` and wait cleanly for initial readiness.
    pub fn prepare_async_startup(&self) {
        if std::env::var("KNOWNEXUS_SKIP_SIDECAR").as_deref() == Ok("1") {
            return;
        }
        self.set_startup_pending();
    }

    fn set_startup_pending(&self) {
        let mut pending = self
            .startup_gate
            .0
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        *pending = true;
        drop(pending);
        self.update_status(
            "starting",
            None,
            None,
            0,
            Some("正在启动本地知识引擎…".to_string()),
        );
    }

    pub fn finish_async_startup(&self) {
        let mut pending = self
            .startup_gate
            .0
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        if *pending {
            *pending = false;
            self.startup_gate.1.notify_all();
        }
    }

    pub fn is_startup_pending(&self) -> bool {
        self.startup_gate
            .0
            .lock()
            .map(|guard| *guard)
            .unwrap_or(false)
    }

    pub fn wait_for_startup(&self, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        let mut guard = self
            .startup_gate
            .0
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        while *guard {
            let Some(remaining) = deadline.checked_duration_since(Instant::now()) else {
                return false;
            };
            let (next_guard, wait_res) = self
                .startup_gate
                .1
                .wait_timeout(guard, remaining)
                .unwrap_or_else(|err| err.into_inner());
            guard = next_guard;
            if wait_res.timed_out() && *guard {
                return false;
            }
        }
        true
    }

    pub fn begin_restore(&self, app: &AppHandle) -> bool {
        if self.restoring.swap(true, Ordering::SeqCst) {
            return false;
        }
        // Bump generation so the watchdog exits cleanly and never auto-restarts during restore.
        self.monitor_generation.fetch_add(1, Ordering::SeqCst);
        let status = self.update_status(
            "restoring",
            None,
            None,
            0,
            Some("正在校验并恢复联合备份，服务将短暂重启…".to_string()),
        );
        emit_status(app, &status);
        true
    }

    pub fn end_restore(&self) {
        self.restoring.store(false, Ordering::SeqCst);
    }

    /// Pure state transition for rolling back a failed restore preparation.
    /// Returns `(restored_ready, Some((status_to_emit, monitor_generation_if_ready)))`.
    fn abort_restore_state(&self) -> (bool, Option<(SidecarStatus, Option<u64>)>) {
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        let was_restoring = self.restoring.swap(false, Ordering::SeqCst);
        let status_is_restoring = self
            .status
            .lock()
            .map(|guard| guard.state == "restoring")
            .unwrap_or(false);
        if !was_restoring && !status_is_restoring {
            return (false, None);
        }
        if self.stopping.load(Ordering::SeqCst) {
            return (false, None);
        }

        let live_pid = self.child.lock().ok().and_then(|mut guard| {
            let is_alive = matches!(guard.as_mut().map(Child::try_wait), Some(Ok(None)));
            if is_alive {
                guard.as_ref().map(Child::id)
            } else {
                guard.take();
                None
            }
        });
        let conn = self.connection();
        let port = port_from_base_url(&conn.api_base_url);

        if let Some(pid) = live_pid {
            let ready = self.update_status("ready", Some(pid), port, 0, None);
            let generation = self.monitor_generation.fetch_add(1, Ordering::SeqCst) + 1;
            return (true, Some((ready, Some(generation))));
        }

        // Sidecar process already exited during preparation: move out of `"restoring"` so
        // the UI can offer a visible recovery action instead of spinning forever.
        let fallback_state = if conn.api_base_url.is_empty() {
            "disconnected"
        } else {
            "failed"
        };
        let fallback_msg = if fallback_state == "failed" {
            Some("恢复准备失败且本地服务已停止，请点击重启服务。".to_string())
        } else {
            None
        };
        let next_status = self.update_status(fallback_state, None, None, 0, fallback_msg);
        (false, Some((next_status, None)))
    }

    /// Roll back a failed restore preparation without leaving the manager stuck in `"restoring"`
    /// or without a watchdog. Only restores `"ready"` and respawns `monitor_sidecar` when the
    /// manager was in `"restoring"` and the managed Sidecar child process is still running.
    pub fn abort_restore(self: &Arc<Self>, app_handle: Option<AppHandle>) -> bool {
        let (restored, emitted) = self.abort_restore_state();
        if let (Some(app), Some((status, generation))) = (app_handle, emitted) {
            emit_status(&app, &status);
            if let Some(gen) = generation {
                let manager = Arc::clone(self);
                std::thread::spawn(move || monitor_sidecar(manager, app, gen));
            }
        }
        restored
    }

    pub fn is_restoring(&self) -> bool {
        self.restoring.load(Ordering::SeqCst)
    }

    pub fn status(&self) -> SidecarStatus {
        self.status
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_else(|_| SidecarStatus {
                state: "disconnected".to_string(),
                pid: None,
                port: None,
                attempt: 0,
                message: Some("状态锁不可用".to_string()),
                updated_at: now_ms(),
            })
    }

    fn update_status(
        &self,
        state: &str,
        pid: Option<u32>,
        port: Option<u16>,
        attempt: u32,
        message: Option<String>,
    ) -> SidecarStatus {
        let status = SidecarStatus {
            state: state.to_string(),
            pid,
            port,
            attempt,
            message,
            updated_at: now_ms(),
        };
        if let Ok(mut slot) = self.status.lock() {
            *slot = status.clone();
        }
        status
    }

    pub fn connection(&self) -> SidecarConnection {
        self.connection
            .lock()
            .map(|c| c.clone())
            .unwrap_or(SidecarConnection {
                api_base_url: String::new(),
                auth_token: String::new(),
                data_dir: None,
                backup_dir: None,
                log_dir: None,
            })
    }

    /// Start the Sidecar under `lifecycle_lock` and keep a watchdog on the child process.
    pub fn start(self: &Arc<Self>, app: &AppHandle) -> Result<SidecarConnection, String> {
        self.start_with_storage_dirs(app, None)
    }

    /// Cold-start background launcher: aborts without spawning Python if the app has already
    /// begun shutting down before the background thread acquired `lifecycle_lock`.
    pub fn start_initial(self: &Arc<Self>, app: &AppHandle) -> Result<SidecarConnection, String> {
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        if self.stopping.load(Ordering::SeqCst) {
            self.finish_async_startup();
            return Err("应用正在退出，已取消本地服务启动".to_string());
        }
        self.start_locked(app, None, None)
    }

    /// Start the Sidecar using optional candidate storage directory overrides (so callers can
    /// verify the new directories come up cleanly BEFORE persisting `preferences.json`).
    pub fn start_with_storage_dirs(
        self: &Arc<Self>,
        app: &AppHandle,
        storage_overrides: Option<&StorageDirOverrides>,
    ) -> Result<SidecarConnection, String> {
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        self.start_locked(app, storage_overrides, None)
    }

    /// Only the owner of a just-completed swap may boot the uncommitted directory.
    pub(crate) fn start_restored(
        self: &Arc<Self>,
        app: &AppHandle,
        dir: &Path,
    ) -> Result<SidecarConnection, String> {
        let _lock = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        self.end_restore();
        self.start_locked(app, None, Some(dir))
    }

    /// Atomically shut down any running Sidecar and start a fresh instance under `lifecycle_lock`.
    pub fn restart(self: &Arc<Self>, app: &AppHandle) -> Result<SidecarConnection, String> {
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        if self.restoring.load(Ordering::SeqCst) {
            return Err("正在执行备份恢复，暂不支持手动重启本地服务".to_string());
        }
        self.shutdown_locked();
        self.start_locked(app, None, None)
    }

    fn start_locked(
        self: &Arc<Self>,
        app: &AppHandle,
        storage_overrides: Option<&StorageDirOverrides>,
        restored_dir: Option<&Path>,
    ) -> Result<SidecarConnection, String> {
        if std::env::var("KNOWNEXUS_SKIP_SIDECAR").as_deref() == Ok("1") {
            self.finish_async_startup();
            return Ok(self.connection());
        }
        if self.restoring.load(Ordering::SeqCst) {
            self.finish_async_startup();
            return Err("正在执行备份恢复，请稍候".to_string());
        }

        // Prevent spawning a duplicate Sidecar if a live child is already managed.
        let live_child = self
            .child
            .lock()
            .ok()
            .map(|mut guard| {
                let is_alive = matches!(guard.as_mut().map(Child::try_wait), Some(Ok(None)));
                if !is_alive {
                    guard.take();
                }
                is_alive
            })
            .unwrap_or(false);
        if live_child {
            let existing = self.connection();
            if !existing.api_base_url.is_empty() {
                self.finish_async_startup();
                return Ok(existing);
            }
            self.shutdown_locked();
        }

        self.stopping.store(false, Ordering::SeqCst);
        let starting = self.update_status("starting", None, None, 0, None);
        emit_status(app, &starting);

        let result = match self.start_inner(app, storage_overrides, restored_dir) {
            Ok(connection) => {
                self.stopping.store(false, Ordering::SeqCst);
                let port = port_from_base_url(&connection.api_base_url);
                let pid = self
                    .child
                    .lock()
                    .ok()
                    .and_then(|guard| guard.as_ref().map(Child::id));
                let ready = self.update_status("ready", pid, port, 0, None);
                emit_status(app, &ready);
                let generation = self.monitor_generation.fetch_add(1, Ordering::SeqCst) + 1;
                let manager = Arc::clone(self);
                let handle = app.clone();
                std::thread::spawn(move || monitor_sidecar(manager, handle, generation));
                Ok(connection)
            }
            Err(err) => {
                if !self.stopping.load(Ordering::SeqCst) {
                    let failed = self.update_status("failed", None, None, 0, Some(err.clone()));
                    emit_status(app, &failed);
                }
                Err(err)
            }
        };
        self.finish_async_startup();
        result
    }

    fn start_inner(
        &self,
        app: &AppHandle,
        storage_overrides: Option<&StorageDirOverrides>,
        restored_dir: Option<&Path>,
    ) -> Result<SidecarConnection, String> {
        if std::env::var("KNOWNEXUS_SKIP_SIDECAR").as_deref() == Ok("1") {
            return Ok(self.connection());
        }

        let data_dir = match restored_dir {
            Some(dir) if dir.is_dir() && dir.join("learning_agent.db").is_file() => dir.to_owned(),
            Some(_) => return Err("恢复后数据库缺失，已阻止创建空库".into()),
            None => resolve_writable_data_dir(app, storage_overrides)?,
        };
        let backup_dir = resolve_writable_backup_dir(app, &data_dir, storage_overrides);
        let log_dir = resolve_writable_log_dir(app, &data_dir, storage_overrides);

        let token = generate_hex_token();
        let mut cmd = build_sidecar_command(app, &data_dir, &backup_dir, &log_dir, &token)?;
        let mut child = cmd
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .map_err(|e| format!("启动 Python Sidecar 失败: {e}"))?;

        #[cfg(windows)]
        let job_guard = attach_kill_on_close_job(&child);

        let stdout = match child.stdout.take() {
            Some(pipe) => pipe,
            None => {
                terminate_and_reap(&mut child);
                return Err("无法接管 Sidecar stdout 握手管道".to_string());
            }
        };

        let (tx, rx) = mpsc::channel::<Result<u16, String>>();
        std::thread::spawn(move || {
            let reader = BufReader::new(stdout);
            let mut ready_sent = false;
            for line in reader.lines() {
                match line {
                    Ok(text) => {
                        if !ready_sent {
                            let trimmed = text.trim();
                            if trimmed.starts_with('{') {
                                if let Ok(ev) = serde_json::from_str::<ReadyEvent>(trimmed) {
                                    if ev.event == "ready" && ev.port > 0 {
                                        let _ = tx.send(Ok(ev.port));
                                        ready_sent = true;
                                    }
                                }
                            }
                        }
                        // Keep draining stdout until EOF so Python never encounters BrokenPipeError.
                    }
                    Err(err) => {
                        if !ready_sent {
                            let _ = tx.send(Err(format!("读取 Sidecar 握手输出失败: {err}")));
                        }
                        return;
                    }
                }
            }
            if !ready_sent {
                let _ = tx.send(Err("Sidecar 在就绪握手前意外退出".to_string()));
            }
        });

        let handshake_deadline = Instant::now() + Duration::from_secs(35);
        let port = loop {
            if self.stopping.load(Ordering::SeqCst) {
                terminate_and_reap(&mut child);
                return Err("应用正在退出，已中止本地服务启动".to_string());
            }
            let Some(remaining) = handshake_deadline.checked_duration_since(Instant::now()) else {
                terminate_and_reap(&mut child);
                return Err("等待 Python Sidecar 就绪握手超时 (35s)".to_string());
            };
            match rx.recv_timeout(remaining.min(Duration::from_millis(150))) {
                Ok(Ok(p)) => break p,
                Ok(Err(err)) => {
                    terminate_and_reap(&mut child);
                    return Err(err);
                }
                Err(mpsc::RecvTimeoutError::Timeout) => continue,
                Err(mpsc::RecvTimeoutError::Disconnected) => {
                    terminate_and_reap(&mut child);
                    return Err("Sidecar 在就绪握手前意外退出".to_string());
                }
            }
        };

        if let Err(err) = probe_sidecar_health(port, &token, &self.stopping) {
            terminate_and_reap(&mut child);
            return Err(err);
        }

        if self.stopping.load(Ordering::SeqCst) {
            terminate_and_reap(&mut child);
            return Err("应用正在退出，已中止本地服务启动".to_string());
        }

        if let Some(dir) = restored_dir {
            if let Err(err) = finish_restore(dir) {
                terminate_and_reap(&mut child);
                return Err(err);
            }
            let _ = std::fs::remove_file(dir.join(RESTORE_OWNER));
        }

        let conn = SidecarConnection {
            api_base_url: format!("http://127.0.0.1:{port}"),
            auth_token: token,
            data_dir: Some(data_dir.to_string_lossy().to_string()),
            backup_dir: Some(backup_dir.to_string_lossy().to_string()),
            log_dir: Some(log_dir.to_string_lossy().to_string()),
        };

        if let Ok(mut slot) = self.connection.lock() {
            *slot = conn.clone();
        }
        if let Ok(mut child_slot) = self.child.lock() {
            *child_slot = Some(child);
        }
        #[cfg(windows)]
        {
            if let Ok(mut guard_slot) = self.job_guard.lock() {
                *guard_slot = job_guard;
            }
        }

        Ok(conn)
    }

    pub fn shutdown(&self) {
        // Signal stopping, wake any cold-start waiters, and invalidate watchdog generation
        // immediately so sleeping monitor threads or cold-start handshakes abort promptly.
        self.stopping.store(true, Ordering::SeqCst);
        self.monitor_generation.fetch_add(1, Ordering::SeqCst);
        self.finish_async_startup();
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        self.shutdown_locked();
    }

    fn shutdown_locked(&self) {
        self.stopping.store(true, Ordering::SeqCst);
        self.monitor_generation.fetch_add(1, Ordering::SeqCst);
        self.finish_async_startup();
        // Atomically take connection & child so repeated shutdown calls (tray + Exit) are idempotent.
        let conn = match self.connection.lock() {
            Ok(mut slot) => std::mem::replace(
                &mut *slot,
                SidecarConnection {
                    api_base_url: String::new(),
                    auth_token: String::new(),
                    data_dir: None,
                    backup_dir: None,
                    log_dir: None,
                },
            ),
            Err(_) => return,
        };

        let child_opt = self.child.lock().ok().and_then(|mut guard| guard.take());
        if conn.api_base_url.is_empty() && child_opt.is_none() {
            return;
        }

        if !conn.api_base_url.is_empty() && !conn.auth_token.is_empty() {
            if let Some(port_str) = conn.api_base_url.rsplit(':').next() {
                if let Ok(port) = port_str.parse::<u16>() {
                    let _ = send_sidecar_shutdown(port, &conn.auth_token);
                }
            }
        }

        if let Some(mut child) = child_opt {
            // Closing stdin also notifies the Python stdin EOF watchdog cleanly.
            drop(child.stdin.take());
            let deadline = Instant::now() + SHUTDOWN_CHILD_WAIT_TIMEOUT;
            while Instant::now() < deadline {
                if let Ok(Some(_)) = child.try_wait() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(60));
            }
            if matches!(child.try_wait(), Ok(None)) {
                terminate_and_reap(&mut child);
            }
        }

        // Dropping the Win32 Job Object terminates any lingering descendant process tree cleanly.
        #[cfg(windows)]
        {
            if let Ok(mut guard_slot) = self.job_guard.lock() {
                *guard_slot = None;
            }
        }
        if !self.restoring.load(Ordering::SeqCst) {
            self.update_status("stopped", None, None, 0, None);
        }
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

pub(crate) fn port_from_base_url(base_url: &str) -> Option<u16> {
    base_url.rsplit(':').next().and_then(|port| port.parse().ok())
}

fn emit_status(app: &AppHandle, status: &SidecarStatus) {
    let _ = app.emit("knownexus://sidecar-status", status.clone());
}

/// Watches the child process; on an unexpected exit it restarts with backoff,
/// up to three attempts, and always leaves a visible status for the UI.
fn monitor_sidecar(manager: Arc<SidecarManager>, app: AppHandle, generation: u64) {
    let mut attempt = 0u32;
    loop {
        std::thread::sleep(Duration::from_millis(800));
        if manager.monitor_generation.load(Ordering::SeqCst) != generation
            || manager.stopping.load(Ordering::SeqCst)
            || manager.restoring.load(Ordering::SeqCst)
        {
            return;
        }

        let exited = {
            let mut guard = match manager.child.lock() {
                Ok(guard) => guard,
                Err(_) => return,
            };
            match guard.as_mut() {
                Some(child) => !matches!(child.try_wait(), Ok(None)),
                None => true,
            }
        };

        if !exited {
            continue;
        }

        if manager.monitor_generation.load(Ordering::SeqCst) != generation
            || manager.stopping.load(Ordering::SeqCst)
            || manager.restoring.load(Ordering::SeqCst)
        {
            return;
        }

        attempt = attempt.saturating_add(1);
        if attempt > 3 {
            let _lifecycle = manager
                .lifecycle_lock
                .lock()
                .unwrap_or_else(|err| err.into_inner());
            if manager.monitor_generation.load(Ordering::SeqCst) != generation
                || manager.stopping.load(Ordering::SeqCst)
                || manager.restoring.load(Ordering::SeqCst)
            {
                return;
            }
            let failed = manager.update_status(
                "failed",
                None,
                None,
                attempt,
                Some("本地服务连续退出，已停止自动重启。".to_string()),
            );
            emit_status(&app, &failed);
            return;
        }

        {
            let _lifecycle = manager
                .lifecycle_lock
                .lock()
                .unwrap_or_else(|err| err.into_inner());
            if manager.monitor_generation.load(Ordering::SeqCst) != generation
                || manager.stopping.load(Ordering::SeqCst)
                || manager.restoring.load(Ordering::SeqCst)
            {
                return;
            }
            // Drop the exited child under lifecycle_lock before entering backoff sleep.
            if let Ok(mut guard) = manager.child.lock() {
                if let Some(child) = guard.as_mut() {
                    if matches!(child.try_wait(), Ok(None)) {
                        attempt = 0;
                        continue;
                    }
                }
                guard.take();
            }
            let restarting = manager.update_status(
                "restarting",
                None,
                None,
                attempt,
                Some(format!("本地服务意外退出，正在第 {attempt} 次重启…")),
            );
            emit_status(&app, &restarting);
        }

        let backoff_ms = 1000u64 << (attempt - 1).min(2);
        std::thread::sleep(Duration::from_millis(backoff_ms));

        // Serialize restart transition against manual restart, restore, and app shutdown.
        let _lifecycle = manager
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        if manager.monitor_generation.load(Ordering::SeqCst) != generation
            || manager.stopping.load(Ordering::SeqCst)
            || manager.restoring.load(Ordering::SeqCst)
        {
            return;
        }

        match manager.start_inner(&app, None, None) {
            Ok(connection) => {
                attempt = 0;
                let port = port_from_base_url(&connection.api_base_url);
                let pid = manager
                    .child
                    .lock()
                    .ok()
                    .and_then(|guard| guard.as_ref().map(Child::id));
                let ready = manager.update_status("ready", pid, port, 0, None);
                emit_status(&app, &ready);
            }
            Err(err) => {
                let failed = manager.update_status("failed", None, None, attempt, Some(err));
                emit_status(&app, &failed);
                return;
            }
        }
    }
}

fn terminate_and_reap(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}

fn generate_hex_token() -> String {
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    let mut out = String::with_capacity(64);
    for b in bytes {
        out.push_str(&format!("{b:02x}"));
    }
    out
}

fn resolve_bundled_sidecar(app: &AppHandle) -> Option<PathBuf> {
    let binary_name = if cfg!(windows) {
        "knownexus-sidecar.exe"
    } else {
        "knownexus-sidecar"
    };
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let direct = dir.join(binary_name);
            if direct.is_file() {
                return Some(direct);
            }
            let nested = dir.join("sidecar").join(binary_name);
            if nested.is_file() {
                return Some(nested);
            }
        }
    }
    if !cfg!(debug_assertions) {
        if let Ok(res_dir) = app.path().resource_dir() {
            let res_nested = res_dir.join("sidecar").join(binary_name);
            if res_nested.is_file() {
                return Some(res_nested);
            }
            let res_direct = res_dir.join(binary_name);
            if res_direct.is_file() {
                return Some(res_direct);
            }
        }
    }
    None
}

fn resolve_writable_data_dir(
    app: &AppHandle,
    storage_overrides: Option<&StorageDirOverrides>,
) -> Result<PathBuf, String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_DATA_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    let custom_data = match storage_overrides {
        Some(ov) => ov.custom_data_dir.clone(),
        None => app
            .try_state::<crate::preferences::PreferencesState>()
            .and_then(|prefs| prefs.snapshot().custom_data_dir),
    };
    if let Some(custom) = custom_data {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    if let Ok(app_data) = app.path().app_data_dir() {
        candidates.push(app_data);
    }
    if let Ok(local_data) = app.path().app_local_data_dir() {
        candidates.push(local_data);
    }
    if let Some(root) = crate::resolve_repo_root() {
        candidates.push(root.join("data").join("desktop-data"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("knownexus-data"));
        }
    }

    for cand in candidates {
        if prepare_data_candidate(&cand)? {
            eprintln!("[KnowNexus] 应用数据目录已就绪: {}", cand.display());
            return Ok(cand);
        }
        eprintln!(
            "[KnowNexus] 跳过不可写应用数据目录: {}",
            cand.display()
        );
    }

    Err("无法找到可写的应用数据目录（AppData 与本地工作区均被拒绝访问）".to_string())
}

fn resolve_venv_python(root: &Path) -> Option<PathBuf> {
    let candidate = if cfg!(windows) {
        root.join(".venv").join("Scripts").join("python.exe")
    } else {
        root.join(".venv").join("bin").join("python")
    };
    if candidate.is_file() {
        Some(candidate)
    } else {
        None
    }
}

/// Normalize a path for reliable equality and containment checks even when the target path
/// does not yet exist on disk (resolving the deepest existing ancestor, stripping Windows
/// `\\?\` verbatim prefixes, and folding ASCII case on Windows).
pub(crate) fn normalize_path_for_comparison(path: &Path) -> PathBuf {
    let resolved = if let Ok(canon) = path.canonicalize() {
        canon
    } else {
        let mut suffix_parts = Vec::new();
        let mut cursor = path;
        let base = loop {
            if let Ok(canon) = cursor.canonicalize() {
                break Some(canon);
            }
            let Some(name) = cursor.file_name() else {
                break None;
            };
            suffix_parts.push(name.to_os_string());
            match cursor.parent() {
                Some(parent) if !parent.as_os_str().is_empty() => cursor = parent,
                _ => break None,
            }
        };
        match base {
            Some(mut b) => {
                for part in suffix_parts.into_iter().rev() {
                    b.push(part);
                }
                b
            }
            None => path.to_path_buf(),
        }
    };

    let raw = resolved.to_string_lossy();
    let stripped = if raw.starts_with(r"\\?\UNC\") {
        raw.into_owned()
    } else if let Some(rest) = raw.strip_prefix(r"\\?\") {
        rest.to_string()
    } else {
        raw.into_owned()
    };

    #[cfg(windows)]
    let normalized = stripped.to_ascii_lowercase();
    #[cfg(not(windows))]
    let normalized = stripped;

    PathBuf::from(normalized)
}

fn path_is_inside(candidate: &Path, root: &Path) -> bool {
    let norm_root = normalize_path_for_comparison(root);
    let norm_cand = normalize_path_for_comparison(candidate);
    norm_cand == norm_root || norm_cand.starts_with(&norm_root)
}

/// Returns `true` when `a` and `b` denote distinct paths where one is nested inside the other.
pub(crate) fn are_paths_mutually_nested(a: &Path, b: &Path) -> bool {
    let norm_a = normalize_path_for_comparison(a);
    let norm_b = normalize_path_for_comparison(b);
    if norm_a == norm_b {
        return false;
    }
    norm_a.starts_with(&norm_b) || norm_b.starts_with(&norm_a)
}

/// Resolve an independent backup directory strictly outside `data_dir` so offline
/// restore directory swaps never displace backup history.
pub(crate) fn resolve_writable_backup_dir(
    app: &AppHandle,
    data_dir: &Path,
    storage_overrides: Option<&StorageDirOverrides>,
) -> PathBuf {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_BACKUP_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    let custom_backup = match storage_overrides {
        Some(ov) => ov.custom_backup_dir.clone(),
        None => app
            .try_state::<crate::preferences::PreferencesState>()
            .and_then(|prefs| prefs.snapshot().custom_backup_dir),
    };
    if let Some(custom) = custom_backup {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    if let Ok(local_data) = app.path().app_local_data_dir() {
        candidates.push(local_data.join("backups"));
    }
    if let Some(parent) = data_dir.parent() {
        candidates.push(parent.join("knownexus-backups"));
    }
    if let Some(root) = crate::resolve_repo_root() {
        candidates.push(root.join("data").join("backups"));
    }

    for cand in candidates {
        if path_is_inside(&cand, data_dir) || path_is_inside(data_dir, &cand) {
            continue;
        }
        if crate::is_dir_writable(&cand) {
            eprintln!("[KnowNexus] 联合备份目录已就绪: {}", cand.display());
            return cand;
        }
    }

    std::env::temp_dir().join("knownexus-backups")
}

pub(crate) fn resolve_writable_log_dir(
    app: &AppHandle,
    data_dir: &Path,
    storage_overrides: Option<&StorageDirOverrides>,
) -> PathBuf {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_LOG_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    let custom_log = match storage_overrides {
        Some(ov) => ov.custom_log_dir.clone(),
        None => app
            .try_state::<crate::preferences::PreferencesState>()
            .and_then(|prefs| prefs.snapshot().custom_log_dir),
    };
    if let Some(custom) = custom_log {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    candidates.push(data_dir.join("logs"));

    for cand in candidates {
        if crate::is_dir_writable(&cand) {
            return cand;
        }
    }
    data_dir.join("logs")
}

mod migration;
pub(crate) use migration::migrate_data_dir_non_destructive;

pub(crate) fn is_path_inside(candidate: &std::path::Path, root: &std::path::Path) -> bool {
    path_is_inside(candidate, root)
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PendingRestoreMarker {
    data_dir: String,
    pre_restore_dir: String,
    staging_dir: String,
    #[serde(default)]
    owner: Option<String>,
}

const RESTORE_OWNER: &str = ".knownexus-restore-owner";

fn remove_owned_stage(dir: &Path, marker: &PendingRestoreMarker) -> Result<(), String> {
    let Some(owner) = &marker.owner else {
        return Ok(());
    };
    if owner.len() != 64 || !migration::metadata(dir)?.is_some_and(|m| m.is_dir()) {
        return Ok(());
    }
    let sentinel = dir.join(RESTORE_OWNER);
    if migration::metadata(&sentinel)?.is_some_and(|m| m.is_file())
        && std::fs::read_to_string(&sentinel).as_ref().ok() == Some(owner)
    {
        std::fs::remove_dir_all(dir)
            .map_err(|e| format!("暂存副本无法清理 {}: {e}", dir.display()))?;
    }
    Ok(())
}

fn pending_restore_marker_path(data_dir: &Path) -> Result<PathBuf, String> {
    let name = data_dir
        .file_name()
        .and_then(|v| v.to_str())
        .ok_or_else(|| "无法确定恢复标记所属目录".to_string())?;
    Ok(data_dir.with_file_name(format!(".{name}.knownexus-restore.pending.json")))
}

pub(crate) fn finish_restore(data_dir: &Path) -> Result<(), String> {
    std::fs::remove_file(pending_restore_marker_path(data_dir)?)
        .map_err(|e| format!("无法提交恢复状态: {e}"))
}

// A writability probe creates its target. Always recover first, including when
// an earlier launch already re-created the directory for window preferences.
fn prepare_data_candidate(dir: &Path) -> Result<bool, String> {
    recover_pending_restore_if_needed(dir)?;
    Ok(crate::is_dir_writable(dir))
}

pub(crate) fn recover_pending_restore_if_needed(data_dir: &Path) -> Result<(), String> {
    let Some(parent) = data_dir.parent() else {
        return Ok(());
    };
    let scoped = pending_restore_marker_path(data_dir)?;
    let legacy = parent.join(".knownexus-restore.pending.json");
    for path in [&scoped, &legacy] {
        let raw = match std::fs::read(path) {
            Ok(raw) => raw,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => continue,
            Err(e) => return Err(format!("无法读取恢复标记 {}: {e}", path.display())),
        };
        let marker: PendingRestoreMarker = serde_json::from_slice(&raw)
            .map_err(|e| format!("恢复标记损坏，已停止启动 {}: {e}", path.display()))?;
        if normalize_path_for_comparison(Path::new(&marker.data_dir))
            != normalize_path_for_comparison(data_dir)
        {
            if path == &legacy {
                continue;
            }
            return Err("恢复标记与当前资料库不匹配".into());
        }
        let pre = PathBuf::from(&marker.pre_restore_dir);
        let staging = PathBuf::from(&marker.staging_dir);
        let prefix = format!(
            "{}.pre-restore-",
            data_dir.file_name().unwrap().to_string_lossy()
        );
        let valid_pre = pre
            .file_name()
            .and_then(|s| s.to_str())
            .is_some_and(|name| {
                name.strip_prefix(&prefix)
                    .or_else(|| {
                        (path == &legacy)
                            .then(|| name.strip_prefix("data.pre-restore-"))
                            .flatten()
                    })
                    .is_some_and(|tail| tail.parse::<u64>().is_ok())
            });
        let same_parent = |p: &Path| {
            p.parent().is_some_and(|dir| {
                normalize_path_for_comparison(dir) == normalize_path_for_comparison(parent)
            })
        };
        if !valid_pre
            || !same_parent(&pre)
            || !same_parent(&staging)
            || !staging
                .file_name()
                .is_some_and(|v| v.to_string_lossy().starts_with(".knownexus-restore-"))
            || staging == data_dir
            || pre == data_dir
        {
            return Err("恢复标记路径异常，已保留现场并阻止启动".into());
        }
        migration::metadata(data_dir)?;
        migration::metadata(&staging)?;
        if migration::metadata(&pre)?.is_some() {
            // A durable marker plus a pre-image means the new database has not
            // passed the Sidecar health check, even if the second rename finished.
            rollback_swapped_data_dir(data_dir, &pre)?;
        } else if !data_dir.join("learning_agent.db").is_file() {
            return Err("恢复前副本和有效数据目录无法确认，已阻止启动空库".into());
        }
        if path == &scoped {
            remove_owned_stage(&staging, &marker)?;
        }
        std::fs::remove_file(path).map_err(|e| format!("清理恢复标记失败: {e}"))?;
        if staging.is_dir() {
            // A legacy marker does not prove ownership of arbitrary directory contents.
            let _ = std::fs::remove_dir(&staging);
        }
    }
    Ok(())
}

/// Swap `data_dir` with a verified sibling `staging_dir`, keeping a timestamped
/// `data.pre-restore-*` backup and automatically rolling back if the final rename fails.
pub fn swap_data_dir_with_staging(
    data_dir: &std::path::Path,
    staging_dir: &std::path::Path,
) -> Result<PathBuf, String> {
    if !migration::metadata(staging_dir)?.is_some_and(|m| m.is_dir())
        || !staging_dir
            .file_name()
            .is_some_and(|v| v.to_string_lossy().starts_with(".knownexus-restore-"))
    {
        return Err("恢复暂存目录不存在或不属于当前恢复任务".to_string());
    }
    let parent = data_dir
        .parent()
        .ok_or_else(|| "无法确定数据目录的上级目录".to_string())?;
    if staging_dir.parent() != Some(parent)
        || staging_dir == data_dir
        || path_is_inside(staging_dir, data_dir)
    {
        return Err("恢复暂存目录必须与数据目录同级且不能位于数据目录内部".to_string());
    }

    let dir_stem = data_dir
        .file_name()
        .and_then(|name| name.to_str())
        .filter(|name| !name.trim().is_empty())
        .unwrap_or("data");
    let pre_restore_dir = parent.join(format!("{dir_stem}.pre-restore-{}", now_ms()));
    let marker_path = pending_restore_marker_path(data_dir)?;
    if !migration::metadata(data_dir)?.is_some_and(|m| m.is_dir())
        || marker_path.try_exists().map_err(|e| e.to_string())?
        || pre_restore_dir.try_exists().map_err(|e| e.to_string())?
    {
        return Err("恢复前目录缺失或已有未完成恢复，请先核对数据目录".into());
    }
    let marker = PendingRestoreMarker {
        data_dir: data_dir.to_string_lossy().to_string(),
        pre_restore_dir: pre_restore_dir.to_string_lossy().to_string(),
        staging_dir: staging_dir.to_string_lossy().to_string(),
        owner: Some(generate_hex_token()),
    };
    let marker_json = serde_json::to_string_pretty(&marker)
        .map_err(|err| format!("无法序列化恢复状态标记: {err}"))?;
    let mut owner_file = std::fs::File::create_new(staging_dir.join(RESTORE_OWNER))
        .map_err(|err| format!("创建暂存归属标记失败: {err}"))?;
    owner_file
        .write_all(marker.owner.as_deref().unwrap().as_bytes())
        .and_then(|()| owner_file.sync_all())
        .map_err(|err| format!("写入暂存归属标记失败: {err}"))?;
    drop(owner_file);
    if let Err(err) = crate::atomic_write_bytes(&marker_path, marker_json.as_bytes()) {
        remove_owned_stage(staging_dir, &marker)?;
        return Err(err);
    }

    if let Err(err) = std::fs::rename(data_dir, &pre_restore_dir) {
        remove_owned_stage(staging_dir, &marker)
            .and_then(|_| finish_restore(data_dir))
            .map_err(|cleanup| format!("无法备份当前数据目录: {err}，{cleanup}"))?;
        return Err(format!("无法备份当前数据目录（可能有文件被占用）: {err}"));
    }
    if let Err(err) = std::fs::rename(staging_dir, data_dir) {
        rollback_swapped_data_dir(data_dir, &pre_restore_dir)
            .map_err(|rb| format!("替换目录失败: {err}，回滚失败，已保留恢复标记: {rb}"))?;
        remove_owned_stage(staging_dir, &marker)
            .and_then(|_| finish_restore(data_dir))
            .map_err(|cleanup| format!("替换数据目录失败: {err}，{cleanup}"))?;
        return Err(format!("替换数据目录失败，已自动回滚到恢复前状态: {err}"));
    }
    // Leave the marker in place until start_restored completes its health check.
    Ok(pre_restore_dir)
}

/// Roll back a completed `swap_data_dir_with_staging` when restarting Sidecar on the restored
/// directory fails. Moves the failed restored directory aside and restores `pre_restore_dir`.
pub fn rollback_swapped_data_dir(
    data_dir: &std::path::Path,
    pre_restore_dir: &std::path::Path,
) -> Result<(), String> {
    if !pre_restore_dir.is_dir() {
        return Err("未找到恢复前数据目录，无法自动回滚".to_string());
    }
    let parent = data_dir
        .parent()
        .ok_or_else(|| "无法确定数据目录的上级目录".to_string())?;
    let dir_stem = data_dir
        .file_name()
        .and_then(|name| name.to_str())
        .filter(|name| !name.trim().is_empty())
        .unwrap_or("data");
    let failed_aside = parent.join(format!(
        "{dir_stem}.failed-restore-{}",
        generate_hex_token()
    ));

    let moved_failed = if data_dir.exists() {
        std::fs::rename(data_dir, &failed_aside)
            .map_err(|err| format!("无法移开恢复失败的数据目录: {err}"))?;
        true
    } else {
        false
    };

    if let Err(err) = std::fs::rename(pre_restore_dir, data_dir) {
        if moved_failed && failed_aside.is_dir() {
            let _ = std::fs::rename(&failed_aside, data_dir);
        }
        return Err(format!("无法将恢复前副本还原到数据目录: {err}"));
    }

    // Never recursively remove a directory recreated by the shell or the user.
    // Only a paired marker and nonce attest that this is our staging copy.
    if moved_failed {
        let marker = std::fs::read(pending_restore_marker_path(data_dir)?)
            .ok()
            .and_then(|raw| serde_json::from_slice::<PendingRestoreMarker>(&raw).ok());
        if let Some(marker) = marker.filter(|m| Path::new(&m.pre_restore_dir) == pre_restore_dir) {
            if let Err(err) = remove_owned_stage(&failed_aside, &marker) {
                eprintln!("[KnowNexus] {err}");
            }
        }
    }
    Ok(())
}

fn build_sidecar_command(
    app: &AppHandle,
    data_dir: &PathBuf,
    backup_dir: &PathBuf,
    log_dir: &PathBuf,
    token: &str,
) -> Result<Command, String> {
    let parent_pid = std::process::id().to_string();
    let mut cmd = if let Some(bundled) = resolve_bundled_sidecar(app) {
        let mut bin_cmd = Command::new(bundled);
        bin_cmd.current_dir(data_dir);
        bin_cmd
    } else {
        let root = crate::resolve_repo_root()
            .ok_or_else(|| "未找到打包的 Sidecar 可执行文件，也未定位到项目根目录".to_string())?;
        if let Some(venv_python) = resolve_venv_python(&root) {
            let mut py_cmd = Command::new(venv_python);
            py_cmd.args(["-m", "app.web.sidecar"]).current_dir(root);
            py_cmd
        } else {
            let mut dev_cmd = Command::new("uv");
            dev_cmd
                .args(["run", "python", "-m", "app.web.sidecar"])
                .current_dir(root);
            dev_cmd
        }
    };

    cmd.env("KNOWNEXUS_DATA_DIR", data_dir)
        // Inherited paths must not override the workspace selected by the shell.
        .env_remove("DATABASE_PATH")
        .env("KNOWNEXUS_BACKUP_DIR", backup_dir)
        .env("KNOWNEXUS_LOG_DIR", log_dir)
        .env("KNOWNEXUS_SIDECAR_TOKEN", token)
        .env("KNOWNEXUS_PARENT_PID", parent_pid)
        .env("PYTHONUTF8", "1")
        .env("PYTHONUNBUFFERED", "1");

    if cfg!(debug_assertions) {
        cmd.env("KNOWNEXUS_DEV_MODE", "1");
    }

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    Ok(cmd)
}

pub fn sidecar_http_json(
    port: u16,
    token: &str,
    method: &str,
    path: &str,
    body_json: Option<&str>,
    timeout_secs: u64,
) -> Result<(u16, String), String> {
    let mut stream = TcpStream::connect(format!("127.0.0.1:{port}"))
        .map_err(|err| format!("无法连接本地服务 (127.0.0.1:{port}): {err}"))?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(timeout_secs)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(5)));

    let body = body_json.unwrap_or("");
    let req = if body_json.is_some() {
        format!(
            "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nX-KnowNexus-Token: {token}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )
    } else {
        format!(
            "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nX-KnowNexus-Token: {token}\r\nConnection: close\r\n\r\n"
        )
    };
    stream
        .write_all(req.as_bytes())
        .map_err(|err| format!("发送本地服务请求失败: {err}"))?;

    let mut raw = Vec::new();
    stream
        .read_to_end(&mut raw)
        .map_err(|err| format!("读取本地服务响应失败: {err}"))?;
    parse_http_response(&raw)
}

fn decode_chunked_body(raw: &[u8]) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut cursor = 0usize;
    while cursor < raw.len() {
        let Some(rel_end) = raw[cursor..].windows(2).position(|w| w == b"\r\n") else {
            return Err("分块 HTTP 响应不完整".to_string());
        };
        let size_line = std::str::from_utf8(&raw[cursor..cursor + rel_end])
            .map_err(|_| "分块 HTTP 长度头无效".to_string())?;
        let hex_part = size_line.split(';').next().unwrap_or("").trim();
        let size = usize::from_str_radix(hex_part, 16)
            .map_err(|_| format!("无法解析分块长度: {hex_part}"))?;
        cursor += rel_end + 2;
        if size == 0 {
            break;
        }
        if cursor + size + 2 > raw.len() {
            return Err("分块 HTTP 正文截断".to_string());
        }
        out.extend_from_slice(&raw[cursor..cursor + size]);
        cursor += size + 2;
    }
    Ok(out)
}

fn parse_http_response(raw: &[u8]) -> Result<(u16, String), String> {
    let Some(split) = raw.windows(4).position(|w| w == b"\r\n\r\n") else {
        return Err("本地服务返回了无效的 HTTP 响应".to_string());
    };
    let head = std::str::from_utf8(&raw[..split])
        .map_err(|_| "本地服务响应头不是有效 UTF-8".to_string())?;
    let status_code = head
        .lines()
        .next()
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|code| code.parse::<u16>().ok())
        .ok_or_else(|| "无法解析 HTTP 状态码".to_string())?;
    let is_chunked = head.lines().any(|line| {
        let lower = line.to_ascii_lowercase();
        lower.starts_with("transfer-encoding:") && lower.contains("chunked")
    });
    let body_bytes = if is_chunked {
        decode_chunked_body(&raw[split + 4..])?
    } else {
        raw[split + 4..].to_vec()
    };
    let body = String::from_utf8_lossy(&body_bytes).into_owned();
    Ok((status_code, body))
}

fn probe_sidecar_health(port: u16, token: &str, stopping: &AtomicBool) -> Result<(), String> {
    let addr = format!("127.0.0.1:{port}");
    for _ in 0..20 {
        if stopping.load(Ordering::SeqCst) {
            return Err("应用正在退出，已中止健康检查".to_string());
        }
        if let Ok(mut stream) = TcpStream::connect(&addr) {
            let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
            let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
            let req = format!(
                "GET /api/v1/system/health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nX-KnowNexus-Token: {token}\r\nConnection: close\r\n\r\n"
            );
            if stream.write_all(req.as_bytes()).is_ok() {
                let mut buf = [0u8; 256];
                if let Ok(n) = stream.read(&mut buf) {
                    let head = String::from_utf8_lossy(&buf[..n]);
                    if head.contains("200 OK") {
                        return Ok(());
                    }
                }
            }
        }
        std::thread::sleep(Duration::from_millis(120));
    }
    Err(format!("Sidecar 健康探针检查失败 (127.0.0.1:{port})"))
}

fn send_sidecar_shutdown(port: u16, token: &str) -> std::io::Result<()> {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&addr, SHUTDOWN_HTTP_CONNECT_TIMEOUT)?;
    // Bound HTTP shutdown I/O tightly (2s) so total shutdown stays within ~6-8s even under AV/disk load.
    stream.set_read_timeout(Some(SHUTDOWN_HTTP_IO_TIMEOUT))?;
    stream.set_write_timeout(Some(SHUTDOWN_HTTP_IO_TIMEOUT))?;
    let req = format!(
        "POST /api/v1/system/shutdown HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nX-KnowNexus-Token: {token}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
    );
    stream.write_all(req.as_bytes())?;
    let mut drain = [0u8; 256];
    let _ = stream.read(&mut drain);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{
        are_paths_mutually_nested, generate_hex_token, is_path_inside,
        migrate_data_dir_non_destructive, parse_http_response, port_from_base_url,
        recover_pending_restore_if_needed, swap_data_dir_with_staging, PendingRestoreMarker,
        SidecarConnection, SidecarManager, SHUTDOWN_CHILD_WAIT_TIMEOUT,
        SHUTDOWN_HTTP_CONNECT_TIMEOUT, SHUTDOWN_HTTP_IO_TIMEOUT,
    };
    use std::process::{Command, Stdio};
    use std::sync::atomic::Ordering;
    use std::sync::Arc;
    use std::time::{Duration, Instant};

    #[cfg(windows)]
    use std::os::windows::process::CommandExt;

    #[test]
    fn generates_64_char_lowercase_hex_token() {
        let t1 = generate_hex_token();
        let t2 = generate_hex_token();
        assert_eq!(t1.len(), 64);
        assert!(t1.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()));
        assert_ne!(t1, t2);
    }

    #[test]
    fn parses_port_from_connection_base_url() {
        assert_eq!(port_from_base_url("http://127.0.0.1:43123"), Some(43123));
        assert_eq!(port_from_base_url("http://127.0.0.1"), None);
        assert_eq!(port_from_base_url(""), None);
    }

    #[test]
    fn new_manager_reports_a_visible_disconnected_state() {
        let manager = SidecarManager::disconnected();
        assert_eq!(manager.status().state, "disconnected");
        assert!(!manager.is_restoring());
        assert!(manager.status().updated_at > 0);
    }

    #[test]
    fn shutdown_timeout_budget_stays_within_eight_seconds() {
        let worst_case =
            SHUTDOWN_HTTP_CONNECT_TIMEOUT + SHUTDOWN_HTTP_IO_TIMEOUT + SHUTDOWN_CHILD_WAIT_TIMEOUT;
        assert!(
            worst_case <= Duration::from_secs(8),
            "worst-case shutdown timeout {worst_case:?} exceeds 8s budget"
        );
        assert!(SHUTDOWN_HTTP_IO_TIMEOUT <= Duration::from_secs(2));
        assert!(SHUTDOWN_CHILD_WAIT_TIMEOUT <= Duration::from_secs(4));
    }

    #[test]
    fn abort_restore_handles_non_restoring_dead_child_and_live_child() {
        let manager = Arc::new(SidecarManager::disconnected());

        // 1. Not restoring -> no-op.
        assert!(!manager.abort_restore_state().0);
        assert_eq!(manager.status().state, "disconnected");

        // 2. Restoring without a live child -> clears restoring flag and never gets stuck in "restoring".
        manager.restoring.store(true, Ordering::SeqCst);
        manager.update_status("restoring", None, None, 0, Some("restoring".to_string()));
        if let Ok(mut conn) = manager.connection.lock() {
            conn.api_base_url = "http://127.0.0.1:43210".to_string();
        }
        assert!(!manager.abort_restore_state().0);
        assert!(!manager.is_restoring());
        assert_eq!(manager.status().state, "failed");

        // 3. Restoring with a live child -> rolls back cleanly to "ready" with pid, port, and new generation.
        #[cfg(windows)]
        let mut dummy_cmd = {
            let mut c = Command::new("cmd");
            c.args(["/C", "ping -n 6 127.0.0.1 >NUL"])
                .creation_flags(super::CREATE_NO_WINDOW);
            c
        };
        #[cfg(not(windows))]
        let mut dummy_cmd = {
            let mut c = Command::new("sleep");
            c.arg("5");
            c
        };
        let child = dummy_cmd
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .expect("spawn dummy child for abort_restore test");
        let child_pid = child.id();

        if let Ok(mut slot) = manager.child.lock() {
            *slot = Some(child);
        }
        if let Ok(mut conn) = manager.connection.lock() {
            *conn = SidecarConnection {
                api_base_url: "http://127.0.0.1:43210".to_string(),
                auth_token: "test-token".to_string(),
                data_dir: None,
                backup_dir: None,
                log_dir: None,
            };
        }
        manager.restoring.store(true, Ordering::SeqCst);
        manager.update_status("restoring", None, None, 0, Some("restoring".to_string()));
        let gen_before = manager.monitor_generation.load(Ordering::SeqCst);

        let (restored, emitted) = manager.abort_restore_state();
        assert!(restored);
        assert!(matches!(emitted, Some((_, Some(gen))) if gen > gen_before));
        assert!(!manager.is_restoring());
        let st = manager.status();
        assert_eq!(st.state, "ready");
        assert_eq!(st.pid, Some(child_pid));
        assert_eq!(st.port, Some(43210));
        assert!(manager.monitor_generation.load(Ordering::SeqCst) > gen_before);

        // Clean up the dummy child process immediately so tests stay fast.
        if let Ok(mut slot) = manager.child.lock() {
            if let Some(mut c) = slot.take() {
                super::terminate_and_reap(&mut c);
            }
        }
        if let Ok(mut conn) = manager.connection.lock() {
            conn.api_base_url.clear();
            conn.auth_token.clear();
        }
        manager.shutdown();
    }

    #[test]
    fn detects_mutually_nested_paths_and_rejects_nested_migration() {
        let root = std::env::temp_dir().join(format!("kn-nested-mig-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let dir_a = root.join("data");
        let dir_a_sub = dir_a.join("nested_sub");
        let dir_sibling = root.join("data2");
        std::fs::create_dir_all(&dir_a).unwrap();
        std::fs::write(dir_a.join("learning_agent.db"), b"sqlite-stub").unwrap();

        // Same path is not mutually nested.
        assert!(!are_paths_mutually_nested(&dir_a, &dir_a));
        // Existing parent vs non-existing child must be detected as nested in both directions.
        assert!(are_paths_mutually_nested(&dir_a, &dir_a_sub));
        assert!(are_paths_mutually_nested(&dir_a_sub, &dir_a));
        assert!(is_path_inside(&dir_a_sub, &dir_a));
        // Sibling with shared string prefix must NOT be falsely flagged.
        assert!(!are_paths_mutually_nested(&dir_a, &dir_sibling));
        assert!(!is_path_inside(&dir_sibling, &dir_a));

        // Migration into a nested subdir or enclosing parent must fail cleanly.
        assert!(migrate_data_dir_non_destructive(&dir_a, &dir_a_sub).is_err());
        assert!(migrate_data_dir_non_destructive(&dir_a, &root).is_err());

        // Migration to an independent sibling dir succeeds non-destructively.
        assert_eq!(
            migrate_data_dir_non_destructive(&dir_a, &dir_sibling).unwrap().commit(),
            true
        );
        assert!(dir_sibling.join("learning_agent.db").is_file());
        assert!(dir_a.join("learning_agent.db").is_file());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn async_startup_gate_wakes_waiters_on_finish_and_shutdown() {
        let manager = Arc::new(SidecarManager::disconnected());
        manager.set_startup_pending();
        assert!(manager.is_startup_pending());
        assert_eq!(manager.status().state, "starting");

        let m_waiter = Arc::clone(&manager);
        let waiter = std::thread::spawn(move || {
            let started = Instant::now();
            let settled = m_waiter.wait_for_startup(Duration::from_secs(5));
            (settled, started.elapsed())
        });

        std::thread::sleep(Duration::from_millis(40));
        manager.finish_async_startup();
        let (settled, elapsed) = waiter.join().unwrap();
        assert!(settled);
        assert!(elapsed < Duration::from_secs(2));
        assert!(!manager.is_startup_pending());

        // Shutdown must also wake any pending cold-start waiter promptly.
        manager.set_startup_pending();
        let m_waiter2 = Arc::clone(&manager);
        let waiter2 = std::thread::spawn(move || m_waiter2.wait_for_startup(Duration::from_secs(5)));
        std::thread::sleep(Duration::from_millis(40));
        manager.shutdown();
        assert!(waiter2.join().unwrap());
        assert!(!manager.is_startup_pending());
    }

    #[test]
    fn parses_plain_and_chunked_http_responses() {
        let plain = b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{\"ok\":true}";
        assert_eq!(parse_http_response(plain).unwrap(), (200, "{\"ok\":true}".to_string()));

        let chunked = b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n6\r\n{\"ok\":\r\n5\r\ntrue}\r\n0\r\n\r\n";
        assert_eq!(parse_http_response(chunked).unwrap(), (200, "{\"ok\":true}".to_string()));
    }

    #[test]
    fn swaps_data_dir_with_staging_and_recovers_interrupted_restore() {
        let root =
            std::env::temp_dir().join(format!("kn-restore-swap-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data_dir = root.join("data");
        let staging_dir = root.join(".knownexus-restore-123");
        std::fs::create_dir_all(&data_dir).unwrap();
        std::fs::create_dir_all(&staging_dir).unwrap();
        std::fs::write(data_dir.join("marker.txt"), b"old").unwrap();
        std::fs::write(staging_dir.join("marker.txt"), b"new").unwrap();

        let pre = swap_data_dir_with_staging(&data_dir, &staging_dir).unwrap();
        assert_eq!(
            std::fs::read_to_string(data_dir.join("marker.txt")).unwrap(),
            "new"
        );
        assert_eq!(
            std::fs::read_to_string(pre.join("marker.txt")).unwrap(),
            "old"
        );
        assert!(!staging_dir.exists());

        super::finish_restore(&data_dir).unwrap();
        // Simulate crash mid-swap: data_dir missing, pre_restore exists, marker left behind.
        std::fs::remove_dir_all(&data_dir).unwrap();
        let stray_staging = root.join(".knownexus-restore-stray");
        std::fs::create_dir_all(&stray_staging).unwrap();
        let marker_path = root.join(".knownexus-restore.pending.json");
        let marker = PendingRestoreMarker {
            data_dir: data_dir.to_string_lossy().to_string(),
            pre_restore_dir: pre.to_string_lossy().to_string(),
            staging_dir: stray_staging.to_string_lossy().to_string(),
            owner: None,
        };
        std::fs::write(&marker_path, serde_json::to_string(&marker).unwrap()).unwrap();

        recover_pending_restore_if_needed(&data_dir).unwrap();
        assert_eq!(
            std::fs::read_to_string(data_dir.join("marker.txt")).unwrap(),
            "old"
        );
        assert!(!stray_staging.exists());
        assert!(!marker_path.exists());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn crash_between_renames_recovers_before_directory_probe_even_with_recreated_config() {
        for recreated in [true, false] {
            let root = std::env::temp_dir().join(generate_hex_token());
            let data = root.join("library");
            let stage = root.join(".knownexus-restore-test");
            let pre = root.join("library.pre-restore-123");
            std::fs::create_dir_all(&pre).unwrap();
            std::fs::create_dir(&stage).unwrap();
            std::fs::write(pre.join("learning_agent.db"), b"original").unwrap();
            if recreated {
                std::fs::create_dir(&data).unwrap();
                std::fs::write(data.join("window-state.json"), b"{}").unwrap();
            }
            let marker = PendingRestoreMarker {
                data_dir: data.to_string_lossy().into_owned(),
                pre_restore_dir: pre.to_string_lossy().into_owned(),
                staging_dir: stage.to_string_lossy().into_owned(),
                owner: None,
            };
            let path = super::pending_restore_marker_path(&data).unwrap();
            std::fs::write(&path, serde_json::to_vec(&marker).unwrap()).unwrap();
            assert!(super::prepare_data_candidate(&data).unwrap());
            assert_eq!(
                std::fs::read(data.join("learning_agent.db")).unwrap(),
                b"original"
            );
            assert!(!path.exists());
            assert!(!pre.exists());
            std::fs::remove_dir_all(root).unwrap();
        }
    }

    #[test]
    fn health_check_is_the_restore_commit_point() {
        for healthy in [false, true] {
            let root = std::env::temp_dir().join(generate_hex_token());
            let data = root.join("library");
            let stage = root.join(".knownexus-restore-test");
            std::fs::create_dir_all(&data).unwrap();
            std::fs::create_dir(&stage).unwrap();
            std::fs::write(data.join("learning_agent.db"), b"old").unwrap();
            std::fs::write(stage.join("learning_agent.db"), b"new").unwrap();
            let pre = swap_data_dir_with_staging(&data, &stage).unwrap();
            let marker = super::pending_restore_marker_path(&data).unwrap();
            assert!(marker.is_file());
            assert!(super::prepare_data_candidate(&root.join("other")).unwrap());
            assert!(marker.is_file());
            if healthy {
                super::finish_restore(&data).unwrap();
            }
            assert!(super::prepare_data_candidate(&data).unwrap());
            let expected = if healthy { b"new" } else { b"old" };
            assert_eq!(
                std::fs::read(data.join("learning_agent.db")).unwrap(),
                expected
            );
            assert_eq!(pre.exists(), healthy);
            assert!(!std::fs::read_dir(&root)
                .unwrap()
                .flatten()
                .any(|entry| entry
                    .file_name()
                    .to_string_lossy()
                    .contains("failed-restore-")));
            assert!(!marker.exists());
            std::fs::remove_dir_all(root).unwrap();
        }
    }

    #[test]
    fn corrupt_or_unrecoverable_marker_never_falls_back_to_empty_database() {
        let root = std::env::temp_dir().join(generate_hex_token());
        std::fs::create_dir(&root).unwrap();
        let data = root.join("library");
        let path = super::pending_restore_marker_path(&data).unwrap();
        std::fs::write(&path, b"{").unwrap();
        assert!(super::prepare_data_candidate(&data).is_err());
        let mut marker = PendingRestoreMarker {
            data_dir: data.to_string_lossy().into_owned(),
            pre_restore_dir: root
                .join("library.pre-restore-1")
                .to_string_lossy()
                .into_owned(),
            staging_dir: root
                .join(".knownexus-restore-test")
                .to_string_lossy()
                .into_owned(),
            owner: None,
        };
        std::fs::write(&path, serde_json::to_vec(&marker).unwrap()).unwrap();
        assert!(super::prepare_data_candidate(&data).is_err());
        std::fs::write(&marker.pre_restore_dir, b"not a directory").unwrap();
        assert!(super::prepare_data_candidate(&data).is_err());
        marker.pre_restore_dir = root.join("unrelated").to_string_lossy().into_owned();
        std::fs::create_dir(&marker.pre_restore_dir).unwrap();
        std::fs::write(&path, serde_json::to_vec(&marker).unwrap()).unwrap();
        assert!(super::prepare_data_candidate(&data).is_err());
        assert!(path.is_file());
        assert!(!data.exists());
        assert!(root.join("unrelated").is_dir());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rollback_swapped_data_dir_and_scoped_pre_restore_name() {
        let root = std::env::temp_dir().join(format!("kn-restore-rb-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data_dir = root.join("com.knownexus.desktop");
        let staging_dir = root.join(".knownexus-restore-999");
        std::fs::create_dir_all(&data_dir).unwrap();
        std::fs::create_dir_all(&staging_dir).unwrap();
        std::fs::write(data_dir.join("marker.txt"), b"original-good").unwrap();
        std::fs::write(staging_dir.join("marker.txt"), b"broken-restored").unwrap();

        let pre = swap_data_dir_with_staging(&data_dir, &staging_dir).unwrap();
        let pre_name = pre.file_name().unwrap().to_string_lossy().to_string();
        assert!(
            pre_name.starts_with("com.knownexus.desktop.pre-restore-"),
            "pre-restore directory must be scoped to data_dir name, got: {pre_name}"
        );
        assert_eq!(std::fs::read_to_string(data_dir.join("marker.txt")).unwrap(), "broken-restored");

        super::rollback_swapped_data_dir(&data_dir, &pre).unwrap();
        assert_eq!(std::fs::read_to_string(data_dir.join("marker.txt")).unwrap(), "original-good");
        assert!(!pre.exists());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn migrate_data_dir_copies_assets_and_cleans_up_on_error() {
        let root = std::env::temp_dir().join(format!("kn-migrate-atomic-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let old_dir = root.join("old");
        let new_dir = root.join("new");
        std::fs::create_dir_all(old_dir.join("source_objects")).unwrap();
        std::fs::create_dir_all(old_dir.join("secrets")).unwrap();
        std::fs::write(old_dir.join("learning_agent.db"), b"sqlite-bytes").unwrap();
        std::fs::write(old_dir.join("source_objects").join("doc1"), b"payload").unwrap();
        std::fs::write(old_dir.join("secrets").join("vault.key"), b"fernet-key").unwrap();

        assert!(super::migrate_data_dir_non_destructive(&old_dir, &new_dir).unwrap().commit());
        assert_eq!(std::fs::read(new_dir.join("learning_agent.db")).unwrap(), b"sqlite-bytes");
        assert_eq!(std::fs::read(new_dir.join("source_objects").join("doc1")).unwrap(), b"payload");
        assert_eq!(std::fs::read(new_dir.join("secrets").join("vault.key")).unwrap(), b"fernet-key");

        // Second run skips non-destructively when target DB already exists.
        assert!(!super::migrate_data_dir_non_destructive(&old_dir, &new_dir).unwrap().commit());

        // Failure case: target contains a file blocking `secrets` directory creation -> must not leave learning_agent.db behind.
        let blocked_dir = root.join("blocked");
        std::fs::create_dir_all(&blocked_dir).unwrap();
        std::fs::write(blocked_dir.join("secrets"), b"blocking-file").unwrap();
        assert!(super::migrate_data_dir_non_destructive(&old_dir, &blocked_dir).is_err());
        assert!(!blocked_dir.join("learning_agent.db").exists());
        assert!(!blocked_dir.join("source_objects").exists());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn concurrent_shutdown_calls_are_serialized_and_idempotent() {
        let manager = std::sync::Arc::new(SidecarManager::disconnected());
        let mut handles = Vec::new();
        for _ in 0..4 {
            let m = std::sync::Arc::clone(&manager);
            handles.push(std::thread::spawn(move || {
                m.shutdown();
            }));
        }
        for handle in handles {
            handle.join().unwrap();
        }
        assert_eq!(manager.status().state, "disconnected");
    }
}
