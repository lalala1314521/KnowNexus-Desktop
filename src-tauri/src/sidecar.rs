use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};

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

pub struct SidecarManager {
    lifecycle_lock: Mutex<()>,
    connection: Mutex<SidecarConnection>,
    child: Mutex<Option<Child>>,
    status: Mutex<SidecarStatus>,
    stopping: AtomicBool,
    restoring: AtomicBool,
    monitor_generation: AtomicU64,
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
            #[cfg(windows)]
            job_guard: Mutex::new(None),
        }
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

    #[cfg(test)]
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
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        self.start_locked(app)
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
        self.start_locked(app)
    }

    fn start_locked(self: &Arc<Self>, app: &AppHandle) -> Result<SidecarConnection, String> {
        if std::env::var("KNOWNEXUS_SKIP_SIDECAR").as_deref() == Ok("1") {
            return Ok(self.connection());
        }
        if self.restoring.load(Ordering::SeqCst) {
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
                return Ok(existing);
            }
            self.shutdown_locked();
        }

        let starting = self.update_status("starting", None, None, 0, None);
        emit_status(app, &starting);

        match self.start_inner(app) {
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
                let failed = self.update_status("failed", None, None, 0, Some(err.clone()));
                emit_status(app, &failed);
                Err(err)
            }
        }
    }

    fn start_inner(&self, app: &AppHandle) -> Result<SidecarConnection, String> {
        if std::env::var("KNOWNEXUS_SKIP_SIDECAR").as_deref() == Ok("1") {
            return Ok(self.connection());
        }

        let data_dir = resolve_writable_data_dir(app)?;
        recover_pending_restore_if_needed(&data_dir);
        let backup_dir = resolve_writable_backup_dir(app, &data_dir);
        let log_dir = resolve_writable_log_dir(app, &data_dir);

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

        let port = match rx.recv_timeout(Duration::from_secs(35)) {
            Ok(Ok(p)) => p,
            Ok(Err(err)) => {
                terminate_and_reap(&mut child);
                return Err(err);
            }
            Err(_) => {
                terminate_and_reap(&mut child);
                return Err("等待 Python Sidecar 就绪握手超时 (35s)".to_string());
            }
        };

        if let Err(err) = probe_sidecar_health(port, &token) {
            terminate_and_reap(&mut child);
            return Err(err);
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
        // Signal stopping & invalidate watchdog generation immediately so any sleeping
        // monitor thread aborts rather than racing to restart before we acquire the lock.
        self.stopping.store(true, Ordering::SeqCst);
        self.monitor_generation.fetch_add(1, Ordering::SeqCst);
        let _lifecycle = self
            .lifecycle_lock
            .lock()
            .unwrap_or_else(|err| err.into_inner());
        self.shutdown_locked();
    }

    fn shutdown_locked(&self) {
        self.stopping.store(true, Ordering::SeqCst);
        self.monitor_generation.fetch_add(1, Ordering::SeqCst);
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
            let deadline = Instant::now() + Duration::from_secs(12);
            while Instant::now() < deadline {
                if let Ok(Some(_)) = child.try_wait() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(80));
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

        match manager.start_inner(&app) {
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

fn resolve_writable_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_DATA_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    if let Some(prefs) = app.try_state::<crate::preferences::PreferencesState>() {
        if let Some(custom) = prefs.snapshot().custom_data_dir {
            let trimmed = custom.trim();
            if !trimmed.is_empty() {
                candidates.push(PathBuf::from(trimmed));
            }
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
        if crate::is_dir_writable(&cand) {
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

fn resolve_venv_python(root: &std::path::Path) -> Option<PathBuf> {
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

fn path_is_inside(candidate: &std::path::Path, root: &std::path::Path) -> bool {
    let norm_root = root.canonicalize().unwrap_or_else(|_| root.to_path_buf());
    let norm_cand = candidate
        .canonicalize()
        .unwrap_or_else(|_| candidate.to_path_buf());
    norm_cand == norm_root || norm_cand.starts_with(&norm_root)
}

/// Resolve an independent backup directory strictly outside `data_dir` so offline
/// restore directory swaps never displace backup history.
pub(crate) fn resolve_writable_backup_dir(app: &AppHandle, data_dir: &std::path::Path) -> PathBuf {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_BACKUP_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    if let Some(prefs) = app.try_state::<crate::preferences::PreferencesState>() {
        if let Some(custom) = prefs.snapshot().custom_backup_dir {
            let trimmed = custom.trim();
            if !trimmed.is_empty() {
                candidates.push(PathBuf::from(trimmed));
            }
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
        if path_is_inside(&cand, data_dir) {
            continue;
        }
        if crate::is_dir_writable(&cand) {
            eprintln!("[KnowNexus] 联合备份目录已就绪: {}", cand.display());
            return cand;
        }
    }

    std::env::temp_dir().join("knownexus-backups")
}

pub(crate) fn resolve_writable_log_dir(app: &AppHandle, data_dir: &std::path::Path) -> PathBuf {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_LOG_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            candidates.push(PathBuf::from(trimmed));
        }
    }
    if let Some(prefs) = app.try_state::<crate::preferences::PreferencesState>() {
        if let Some(custom) = prefs.snapshot().custom_log_dir {
            let trimmed = custom.trim();
            if !trimmed.is_empty() {
                candidates.push(PathBuf::from(trimmed));
            }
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

fn copy_dir_recursive_no_symlinks(src: &std::path::Path, dst: &std::path::Path) -> Result<bool, String> {
    if !src.is_dir() {
        return Ok(false);
    }
    std::fs::create_dir_all(dst)
        .map_err(|e| format!("无法创建目标子目录 {}: {e}", dst.display()))?;
    let mut copied_any = false;
    let entries = std::fs::read_dir(src)
        .map_err(|e| format!("无法读取源目录 {}: {e}", src.display()))?;
    for entry in entries.flatten() {
        let src_path = entry.path();
        let meta = match std::fs::symlink_metadata(&src_path) {
            Ok(m) => m,
            Err(_) => continue,
        };
        if meta.file_type().is_symlink() {
            continue;
        }
        let dst_path = dst.join(entry.file_name());
        if meta.is_dir() {
            if copy_dir_recursive_no_symlinks(&src_path, &dst_path)? {
                copied_any = true;
            }
        } else if meta.is_file() && !dst_path.exists() {
            std::fs::copy(&src_path, &dst_path)
                .map_err(|e| format!("复制文件失败 ({}): {e}", src_path.display()))?;
            copied_any = true;
        }
    }
    Ok(copied_any)
}

/// Non-destructively migrate core KnowNexus files from `old_dir` to `new_dir` when
/// switching `data_dir`. Skips migration if `new_dir/learning_agent.db` already exists.
pub(crate) fn migrate_data_dir_non_destructive(
    old_dir: &std::path::Path,
    new_dir: &std::path::Path,
) -> Result<bool, String> {
    let old_norm = old_dir.canonicalize().unwrap_or_else(|_| old_dir.to_path_buf());
    let new_norm = new_dir.canonicalize().unwrap_or_else(|_| new_dir.to_path_buf());
    if old_norm == new_norm || !old_norm.is_dir() {
        return Ok(false);
    }
    if new_norm.join("learning_agent.db").exists() {
        return Ok(false);
    }
    std::fs::create_dir_all(&new_norm)
        .map_err(|e| format!("无法创建新数据目录 {}: {e}", new_norm.display()))?;
    let mut copied = false;
    for fname in ["learning_agent.db", "learning_agent.db-wal", "learning_agent.db-shm"] {
        let src = old_norm.join(fname);
        if src.is_file() {
            let meta = std::fs::symlink_metadata(&src)
                .map_err(|e| format!("无法读取源文件属性: {e}"))?;
            if !meta.file_type().is_symlink() {
                std::fs::copy(&src, new_norm.join(fname))
                    .map_err(|e| format!("迁移数据库文件 {fname} 失败: {e}"))?;
                copied = true;
            }
        }
    }
    for folder in ["source_objects", "note_attachments", "secrets"] {
        let src_dir = old_norm.join(folder);
        if src_dir.is_dir() {
            let meta = std::fs::symlink_metadata(&src_dir)
                .map_err(|e| format!("无法读取源目录属性: {e}"))?;
            if !meta.file_type().is_symlink()
                && copy_dir_recursive_no_symlinks(&src_dir, &new_norm.join(folder))?
            {
                copied = true;
            }
        }
    }
    Ok(copied)
}

pub(crate) fn is_path_inside(candidate: &std::path::Path, root: &std::path::Path) -> bool {
    path_is_inside(candidate, root)
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PendingRestoreMarker {
    data_dir: String,
    pre_restore_dir: String,
    staging_dir: String,
}

fn pending_restore_marker_path(data_dir: &std::path::Path) -> Option<PathBuf> {
    data_dir
        .parent()
        .map(|parent| parent.join(".knownexus-restore.pending.json"))
}

/// Startup self-check: never start with a half-swapped data directory.
/// If a previous restore crashed between moving `data_dir` aside and moving staging into place,
/// roll `pre_restore_dir` back into `data_dir` and discard incomplete staging files.
pub fn recover_pending_restore_if_needed(data_dir: &std::path::Path) {
    let Some(marker_path) = pending_restore_marker_path(data_dir) else {
        return;
    };
    if !marker_path.is_file() {
        return;
    }
    let parsed = std::fs::read_to_string(&marker_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<PendingRestoreMarker>(&raw).ok());

    if let Some(marker) = parsed {
        let pre = PathBuf::from(&marker.pre_restore_dir);
        let staging = PathBuf::from(&marker.staging_dir);
        if !data_dir.exists() && pre.is_dir() {
            match std::fs::rename(&pre, data_dir) {
                Ok(()) => eprintln!(
                    "[KnowNexus] 检测到未完成的恢复标记，已自动回滚原数据目录: {}",
                    data_dir.display()
                ),
                Err(err) => eprintln!(
                    "[KnowNexus] 自动回滚原数据目录失败 ({} -> {}): {err}",
                    pre.display(),
                    data_dir.display()
                ),
            }
        }
        if staging.is_dir() && staging.parent() == data_dir.parent() && staging != data_dir {
            let _ = std::fs::remove_dir_all(&staging);
        }
    }
    let _ = std::fs::remove_file(&marker_path);
}

/// Swap `data_dir` with a verified sibling `staging_dir`, keeping a timestamped
/// `data.pre-restore-*` backup and automatically rolling back if the final rename fails.
pub fn swap_data_dir_with_staging(
    data_dir: &std::path::Path,
    staging_dir: &std::path::Path,
) -> Result<PathBuf, String> {
    if !staging_dir.is_dir() {
        return Err("恢复暂存目录不存在".to_string());
    }
    let parent = data_dir
        .parent()
        .ok_or_else(|| "无法确定数据目录的上级目录".to_string())?;
    if staging_dir.parent() != Some(parent) || staging_dir == data_dir || path_is_inside(staging_dir, data_dir) {
        return Err("恢复暂存目录必须与数据目录同级且不能位于数据目录内部".to_string());
    }

    let pre_restore_dir = parent.join(format!("data.pre-restore-{}", now_ms()));
    let marker_path = parent.join(".knownexus-restore.pending.json");
    let marker = PendingRestoreMarker {
        data_dir: data_dir.to_string_lossy().to_string(),
        pre_restore_dir: pre_restore_dir.to_string_lossy().to_string(),
        staging_dir: staging_dir.to_string_lossy().to_string(),
    };
    let marker_json = serde_json::to_string_pretty(&marker)
        .map_err(|err| format!("无法序列化恢复状态标记: {err}"))?;
    std::fs::write(&marker_path, marker_json)
        .map_err(|err| format!("无法写入恢复保护标记: {err}"))?;

    let had_existing = data_dir.exists();
    if had_existing {
        if let Err(err) = std::fs::rename(data_dir, &pre_restore_dir) {
            let _ = std::fs::remove_file(&marker_path);
            let _ = std::fs::remove_dir_all(staging_dir);
            return Err(format!("无法备份当前数据目录（可能有文件被占用）: {err}"));
        }
    }

    if let Err(err) = std::fs::rename(staging_dir, data_dir) {
        if had_existing && pre_restore_dir.is_dir() {
            let _ = std::fs::rename(&pre_restore_dir, data_dir);
        }
        let _ = std::fs::remove_dir_all(staging_dir);
        let _ = std::fs::remove_file(&marker_path);
        return Err(format!("替换数据目录失败，已自动回滚到恢复前状态: {err}"));
    }

    let _ = std::fs::remove_file(&marker_path);
    Ok(pre_restore_dir)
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

fn probe_sidecar_health(port: u16, token: &str) -> Result<(), String> {
    let addr = format!("127.0.0.1:{port}");
    for _ in 0..20 {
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
    let mut stream = TcpStream::connect(format!("127.0.0.1:{port}"))?;
    // Allow up to 12s so Python finishes jobs (5s) + domain refresh (5s) + WAL checkpoint cleanly.
    stream.set_read_timeout(Some(Duration::from_secs(12)))?;
    stream.set_write_timeout(Some(Duration::from_secs(2)))?;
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
        generate_hex_token, parse_http_response, port_from_base_url,
        recover_pending_restore_if_needed, swap_data_dir_with_staging, PendingRestoreMarker,
        SidecarManager,
    };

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
    fn parses_plain_and_chunked_http_responses() {
        let plain = b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{\"ok\":true}";
        assert_eq!(parse_http_response(plain).unwrap(), (200, "{\"ok\":true}".to_string()));

        let chunked = b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n6\r\n{\"ok\":\r\n5\r\ntrue}\r\n0\r\n\r\n";
        assert_eq!(parse_http_response(chunked).unwrap(), (200, "{\"ok\":true}".to_string()));
    }

    #[test]
    fn swaps_data_dir_with_staging_and_recovers_interrupted_restore() {
        let root = std::env::temp_dir().join(format!("kn-restore-swap-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data_dir = root.join("data");
        let staging_dir = root.join(".knownexus-restore-123");
        std::fs::create_dir_all(&data_dir).unwrap();
        std::fs::create_dir_all(&staging_dir).unwrap();
        std::fs::write(data_dir.join("marker.txt"), b"old").unwrap();
        std::fs::write(staging_dir.join("marker.txt"), b"new").unwrap();

        let pre = swap_data_dir_with_staging(&data_dir, &staging_dir).unwrap();
        assert_eq!(std::fs::read_to_string(data_dir.join("marker.txt")).unwrap(), "new");
        assert_eq!(std::fs::read_to_string(pre.join("marker.txt")).unwrap(), "old");
        assert!(!staging_dir.exists());

        // Simulate crash mid-swap: data_dir missing, pre_restore exists, marker left behind.
        std::fs::remove_dir_all(&data_dir).unwrap();
        let stray_staging = root.join(".knownexus-restore-stray");
        std::fs::create_dir_all(&stray_staging).unwrap();
        let marker_path = root.join(".knownexus-restore.pending.json");
        let marker = PendingRestoreMarker {
            data_dir: data_dir.to_string_lossy().to_string(),
            pre_restore_dir: pre.to_string_lossy().to_string(),
            staging_dir: stray_staging.to_string_lossy().to_string(),
        };
        std::fs::write(&marker_path, serde_json::to_string(&marker).unwrap()).unwrap();

        recover_pending_restore_if_needed(&data_dir);
        assert_eq!(std::fs::read_to_string(data_dir.join("marker.txt")).unwrap(), "old");
        assert!(!stray_staging.exists());
        assert!(!marker_path.exists());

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
