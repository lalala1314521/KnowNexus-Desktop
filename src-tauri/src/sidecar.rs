use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};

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

pub struct SidecarManager {
    connection: Mutex<SidecarConnection>,
    child: Mutex<Option<Child>>,
    #[cfg(windows)]
    job_guard: Mutex<Option<WinJobGuard>>,
}

impl SidecarManager {
    pub fn disconnected() -> Self {
        Self {
            connection: Mutex::new(SidecarConnection {
                api_base_url: String::new(),
                auth_token: String::new(),
                data_dir: None,
            }),
            child: Mutex::new(None),
            #[cfg(windows)]
            job_guard: Mutex::new(None),
        }
    }

    pub fn connection(&self) -> SidecarConnection {
        self.connection
            .lock()
            .map(|c| c.clone())
            .unwrap_or(SidecarConnection {
                api_base_url: String::new(),
                auth_token: String::new(),
                data_dir: None,
            })
    }

    pub fn start(&self, app: &AppHandle) -> Result<SidecarConnection, String> {
        if std::env::var("KNOWNEXUS_SKIP_SIDECAR").as_deref() == Ok("1") {
            return Ok(self.connection());
        }

        let data_dir = resolve_writable_data_dir(app)?;

        let token = generate_hex_token();
        let mut cmd = build_sidecar_command(&data_dir, &token)?;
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

        let port = match rx.recv_timeout(Duration::from_secs(20)) {
            Ok(Ok(p)) => p,
            Ok(Err(err)) => {
                terminate_and_reap(&mut child);
                return Err(err);
            }
            Err(_) => {
                terminate_and_reap(&mut child);
                return Err("等待 Python Sidecar 就绪握手超时 (20s)".to_string());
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
        // Atomically take connection & child so repeated shutdown calls (tray + Exit) are idempotent.
        let conn = match self.connection.lock() {
            Ok(mut slot) => std::mem::replace(
                &mut *slot,
                SidecarConnection {
                    api_base_url: String::new(),
                    auth_token: String::new(),
                    data_dir: None,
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

fn resolve_bundled_sidecar() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    let binary_name = if cfg!(windows) {
        "knownexus-sidecar.exe"
    } else {
        "knownexus-sidecar"
    };
    let direct = dir.join(binary_name);
    if direct.is_file() {
        return Some(direct);
    }
    let nested = dir.join("sidecar").join(binary_name);
    if nested.is_file() {
        return Some(nested);
    }
    None
}

fn is_dir_writable(dir: &std::path::Path) -> bool {
    if std::fs::create_dir_all(dir).is_err() {
        return false;
    }
    let probe = dir.join(format!(".kn-data-probe-{}", std::process::id()));
    match std::fs::write(&probe, b"ok") {
        Ok(()) => {
            let _ = std::fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

fn resolve_writable_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(explicit) = std::env::var("KNOWNEXUS_DATA_DIR") {
        let trimmed = explicit.trim();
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
    if let Some(root) = resolve_repo_root() {
        candidates.push(root.join("data").join("desktop-data"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("knownexus-data"));
        }
    }

    for cand in candidates {
        if is_dir_writable(&cand) {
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

fn resolve_repo_root() -> Option<PathBuf> {
    let cwd = std::env::current_dir().ok()?;
    if cwd.join("app").join("web").join("sidecar.py").is_file() {
        return Some(cwd);
    }
    if let Some(parent) = cwd.parent() {
        if parent.join("app").join("web").join("sidecar.py").is_file() {
            return Some(parent.to_path_buf());
        }
    }
    None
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

fn build_sidecar_command(data_dir: &PathBuf, token: &str) -> Result<Command, String> {
    let parent_pid = std::process::id().to_string();
    let mut cmd = if let Some(bundled) = resolve_bundled_sidecar() {
        Command::new(bundled)
    } else {
        let root = resolve_repo_root()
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
        .env("KNOWNEXUS_SIDECAR_TOKEN", token)
        .env("KNOWNEXUS_PARENT_PID", parent_pid)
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
    use super::generate_hex_token;

    #[test]
    fn generates_64_char_lowercase_hex_token() {
        let t1 = generate_hex_token();
        let t2 = generate_hex_token();
        assert_eq!(t1.len(), 64);
        assert!(t1.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()));
        assert_ne!(t1, t2);
    }
}
