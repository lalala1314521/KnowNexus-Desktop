use crate::files::{
    stage_and_notify, PendingOpenEvents, PendingOpenQueue, RecentFileEntry, RecentFilesStore,
};
use crate::preferences::{AppPreferences, CloseAction, PreferencesState};
use crate::shortcut::{GlobalShortcutStatus, ShortcutRegistryState};
use crate::sidecar::{
    are_paths_mutually_nested, is_path_inside, migrate_data_dir_non_destructive,
    port_from_base_url, rollback_swapped_data_dir, sidecar_http_json, swap_data_dir_with_staging,
    SidecarConnection, SidecarManager, SidecarStatus, StorageDirOverrides,
};
use crate::window::{
    hide_quick_capture_window, open_detached_window, validate_safe_route, CloseCoordinator,
    MAIN_WINDOW_LABEL,
};
use crate::window_state::WindowStateStore;
use serde::Serialize;
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

const MAX_EXPORT_BYTES: usize = 32 * 1024 * 1024;

static STORAGE_SWITCH_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

pub(crate) struct StorageSwitchGuard;

pub(crate) fn storage_switch_in_progress() -> bool {
    STORAGE_SWITCH_IN_PROGRESS.load(Ordering::SeqCst)
}

impl StorageSwitchGuard {
    pub(crate) fn try_acquire() -> Result<Self, String> {
        if STORAGE_SWITCH_IN_PROGRESS.swap(true, Ordering::SeqCst) {
            return Err("正在退出、切换存储目录或恢复备份，请等待当前操作完成".to_string());
        }
        Ok(Self)
    }
}

impl Drop for StorageSwitchGuard {
    fn drop(&mut self) {
        STORAGE_SWITCH_IN_PROGRESS.store(false, Ordering::SeqCst);
    }
}

const COLD_START_SPLASH_SCRIPT: &str = r#"(function(){
  try {
    if (document.getElementById('kn-boot-splash')) return;
    var root = document.getElementById('root');
    if (root && root.childElementCount > 0) return;
    var storedTheme = '';
    try { storedTheme = window.localStorage.getItem('nexus-v2-theme') || ''; } catch (_) {}
    var isDark = storedTheme === 'dark'
      || (storedTheme !== 'light' && (document.documentElement.getAttribute('data-theme') === 'dark'
        || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)));
    var reduced = document.documentElement.getAttribute('data-reduced-motion') === 'true'
      || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var bg = isDark ? '#0b0d13' : '#f5f4f0';
    var fg = isDark ? '#eef1f7' : '#171c26';
    var style = document.createElement('style');
    style.id = 'kn-boot-splash-style';
    style.textContent = '@keyframes knMB{0%,100%{transform:scaleX(.32);opacity:.42}50%{transform:scaleX(1);opacity:.95}}'
      + '@keyframes knMR{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}'
      + '@keyframes knMS{0%{opacity:0;transform:scale(1.22) rotate(-6deg)}65%{opacity:1;transform:scale(.97) rotate(.5deg)}100%{opacity:1;transform:none}}'
      + '#kn-boot-splash{position:fixed;inset:0;z-index:99999;overflow:hidden;background:'+bg+';color:'+fg+';user-select:none;font-family:"PingFang SC","Microsoft YaHei UI","Segoe UI",system-ui,sans-serif;opacity:1;transform:scale(1);transition:opacity .42s cubic-bezier(.22,1,.36,1),transform .46s cubic-bezier(.22,1,.36,1)}'
      + '#kn-boot-splash[data-leaving="true"]{opacity:0;transform:scale(1.022);pointer-events:none}';
    (document.head || document.documentElement).appendChild(style);
    var el = document.createElement('div');
    el.id = 'kn-boot-splash';
    el.setAttribute('data-tauri-drag-region', '');
    var cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    var veil = document.createElement('div');
    veil.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:' + (isDark
      ? 'radial-gradient(ellipse 68% 64% at 50% 50%,rgba(11,13,19,.06) 12%,rgba(11,13,19,.52) 68%,rgba(8,10,15,.92) 100%)'
      : 'radial-gradient(ellipse 68% 64% at 50% 50%,rgba(245,244,240,.28) 12%,rgba(245,244,240,.42) 66%,rgba(235,236,240,.82) 100%)') + ';';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭窗口');
    closeBtn.textContent = '×';
    closeBtn.style.cssText = 'position:fixed;top:12px;right:14px;z-index:10;width:30px;height:30px;border:1px solid '
      + (isDark ? 'rgba(255,255,255,.1)' : 'rgba(21,25,35,.1)') + ';border-radius:999px;background:'
      + (isDark ? 'rgba(22,26,36,.52)' : 'rgba(255,255,255,.62)') + ';color:'
      + (isDark ? 'rgba(226,232,244,.7)' : 'rgba(68,76,94,.74)') + ';font-size:16px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;';
    closeBtn.addEventListener('click', function(){
      try {
        var cur = window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow && window.__TAURI__.window.getCurrentWindow();
        if (cur && cur.close) cur.close();
      } catch (_) {}
    });
    var center = document.createElement('div');
    center.style.cssText = 'position:relative;z-index:4;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;pointer-events:none;animation:knMR .68s cubic-bezier(.22,1,.36,1) both;';
    var seal = document.createElement('div');
    seal.textContent = '脉';
    seal.style.cssText = 'width:34px;height:34px;border-radius:9px;display:grid;place-items:center;font-family:"Source Han Serif SC","Noto Serif CJK SC","Songti SC","STSong",Georgia,serif;font-size:16px;font-weight:700;line-height:1;color:'
      + (isDark ? '#f6ebe8' : '#fffaf8') + ';background:linear-gradient(145deg,#c9453c 0%,#a92e28 100%);box-shadow:'
      + (isDark ? 'inset 0 0 0 1.5px rgba(255,235,230,.34),0 10px 28px -6px rgba(201,69,60,.52)' : 'inset 0 0 0 1.5px rgba(255,250,248,.42),0 10px 24px -8px rgba(185,48,42,.38)')
      + ';animation:knMS .56s cubic-bezier(.22,1,.36,1) 80ms both;';
    var lk = document.createElement('div');
    lk.style.cssText = 'display:inline-flex;align-items:center;gap:14px;line-height:1;';
    var cn = document.createElement('span');
    cn.textContent = '脉络';
    cn.style.cssText = 'font-family:"Source Han Serif SC","Noto Serif CJK SC","Songti SC","STSong",Georgia,serif;font-size:clamp(30px,3.4vw,42px);font-weight:700;letter-spacing:.1em;color:' + (isDark ? '#f3f5fa' : '#151923') + ';';
    var sep = document.createElement('span');
    sep.style.cssText = 'width:1px;height:22px;background:' + (isDark ? 'rgba(238,241,247,.2)' : 'rgba(21,25,35,.16)') + ';';
    var en = document.createElement('span');
    en.textContent = 'KnowNexus';
    en.style.cssText = 'font-size:clamp(22px,2.5vw,30px);font-weight:600;letter-spacing:-.025em;color:' + (isDark ? 'rgba(232,238,248,.88)' : 'rgba(26,33,48,.84)') + ';';
    lk.appendChild(cn); lk.appendChild(sep); lk.appendChild(en);
    var motto = document.createElement('div');
    motto.textContent = '沉淀思绪 · 织就脉络';
    motto.style.cssText = 'font-family:"Source Han Serif SC","Noto Serif CJK SC","Songti SC","STSong",Georgia,serif;font-size:12px;letter-spacing:.34em;padding-left:.34em;color:' + (isDark ? 'rgba(182,194,218,.68)' : 'rgba(74,84,104,.72)') + ';';
    var stw = document.createElement('div');
    stw.style.cssText = 'margin-top:12px;display:flex;flex-direction:column;align-items:center;gap:9px;font-size:11.5px;letter-spacing:.08em;color:' + (isDark ? 'rgba(164,178,204,.68)' : 'rgba(88,98,118,.76)') + ';';
    var stl = document.createElement('span'); stl.textContent = '正在唤醒本地知识引擎';
    var th = document.createElement('div');
    th.style.cssText = 'width:112px;height:1.5px;border-radius:999px;transform-origin:center;background:' + (isDark
      ? 'linear-gradient(90deg,transparent,rgba(96,165,250,.85),rgba(52,211,153,.72),transparent)'
      : 'linear-gradient(90deg,transparent,rgba(37,99,235,.72),rgba(13,148,136,.62),transparent)')
      + ';' + (reduced ? '' : 'animation:knMB 2.1s cubic-bezier(.4,0,.2,1) infinite;');
    stw.appendChild(stl); stw.appendChild(th);
    center.appendChild(seal); center.appendChild(lk); center.appendChild(motto); center.appendChild(stw);
    el.appendChild(cv); el.appendChild(veil); el.appendChild(closeBtn); el.appendChild(center);
    (document.body || document.documentElement).appendChild(el);
    var ctx = cv.getContext('2d');
    var W = window.innerWidth || 1360, H = window.innerHeight || 860, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var onR = function(){ W = Math.max(320, window.innerWidth || 1360); H = Math.max(240, window.innerHeight || 860); dpr = Math.min(window.devicePixelRatio || 1, 1.5); cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr); };
    onR(); window.addEventListener('resize', onR);
    var pal = isDark ? ['96,165,250','52,211,153','234,179,96','147,174,248','226,102,96'] : ['37,99,235','13,148,136','196,132,48','79,98,206','186,68,62'];
    var strands = [];
    for (var si=0; si<15; si++) strands.push({ sp:(si/14-.5)*2, ph:si*.62, fr:.42+(si%4)*.11, am:26+(si%5)*14, rgb:pal[si%5], w:si%3===0?1.55:.95, so:(si*.23)%1, ss:.14+(si%4)*.035 });
    var raf = 0, stopped = false, t0 = performance.now();
    var paint = function(now){
      if (stopped || !ctx) return;
      var t = reduced ? 2.4 : (now - t0)*0.001 + 2.4;
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
      var cx = W*.5, cy = H*.5, md = Math.min(W,H);
      var mist = function(x,y,r,c){ var g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,c); g.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); };
      mist(cx-W*.14+Math.cos(t*.38)*34, cy-H*.08+Math.sin(t*.31)*24, md*.56, isDark?'rgba(56,118,224,.16)':'rgba(37,99,235,.085)');
      mist(cx+W*.16+Math.sin(t*.33)*32, cy+H*.1+Math.cos(t*.29)*24, md*.52, isDark?'rgba(38,178,148,.13)':'rgba(13,148,136,.075)');
      mist(cx+Math.sin(t*.44)*18, cy-H*.12+Math.cos(t*.39)*16, md*.38, isDark?'rgba(218,152,76,.1)':'rgba(206,138,56,.065)');
      for (var ri=0; ri<3; ri++){
        var cyc=(t*.16+ri/3)%1, rad=md*(.14+cyc*.34), al=Math.sin(cyc*Math.PI)*(isDark?.16:.11);
        ctx.beginPath(); ctx.arc(cx,cy,rad,0,Math.PI*2);
        ctx.strokeStyle=(isDark?'rgba(186,206,242,':'rgba(52,76,128,')+al.toFixed(3)+')'; ctx.lineWidth=1; ctx.stroke();
      }
      ctx.save(); ctx.globalCompositeOperation = isDark ? 'screen' : 'source-over';
      var ba = isDark ? .26 : .2;
      for (var i=0; i<strands.length; i++){
        var s = strands[i], pts = [];
        for (var k=0; k<=48; k++){
          var p=k/48, x=-W*.06+p*W*1.12, dm=Math.abs(p-.5)*2, pi=.2+.8*Math.pow(dm,1.38);
          var wv=Math.sin(p*Math.PI*2.2+t*s.fr+s.ph)*s.am*(.45+.55*pi)+Math.cos(p*Math.PI*3.6-t*s.fr*.7+s.ph)*s.am*.28;
          pts.push([x, cy+s.sp*H*.4*pi+wv]);
        }
        ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]);
        for (var k2=1; k2<pts.length; k2++) ctx.lineTo(pts[k2][0],pts[k2][1]);
        ctx.strokeStyle='rgba('+s.rgb+','+(ba*.42).toFixed(3)+')'; ctx.lineWidth=s.w*4.5; ctx.lineCap='round'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]);
        for (var k3=1; k3<pts.length; k3++) ctx.lineTo(pts[k3][0],pts[k3][1]);
        var gr=ctx.createLinearGradient(0,0,W,0);
        gr.addColorStop(0,'rgba('+s.rgb+',0)'); gr.addColorStop(.22,'rgba('+s.rgb+','+(ba*.85).toFixed(3)+')');
        gr.addColorStop(.5,'rgba('+s.rgb+','+(ba*1.35).toFixed(3)+')'); gr.addColorStop(.78,'rgba('+s.rgb+','+(ba*.85).toFixed(3)+')');
        gr.addColorStop(1,'rgba('+s.rgb+',0)');
        ctx.strokeStyle=gr; ctx.lineWidth=s.w; ctx.stroke();
        var u=(s.so+t*s.ss)%1, ix=Math.min(pts.length-2,Math.floor(u*(pts.length-1))), fc=u*(pts.length-1)-ix;
        var nx=pts[ix][0]+(pts[ix+1][0]-pts[ix][0])*fc, ny=pts[ix][1]+(pts[ix+1][1]-pts[ix][1])*fc, ef=Math.sin(u*Math.PI);
        if (ef>.05){
          var ng=ctx.createRadialGradient(nx,ny,0,nx,ny,9);
          ng.addColorStop(0,'rgba('+s.rgb+','+(ef*(isDark?.92:.72)).toFixed(3)+')');
          ng.addColorStop(.45,'rgba('+s.rgb+','+(ef*.28).toFixed(3)+')');
          ng.addColorStop(1,'rgba('+s.rgb+',0)');
          ctx.fillStyle=ng; ctx.beginPath(); ctx.arc(nx,ny,9,0,Math.PI*2); ctx.fill();
        }
      }
      ctx.restore();
      if (!reduced) raf = window.requestAnimationFrame(paint);
    };
    paint(t0);
    var done = false;
    var cleanup = function(){
      stopped = true; if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onR);
      var s = document.getElementById('kn-boot-splash'); if (s && s.parentNode) s.parentNode.removeChild(s);
      var st = document.getElementById('kn-boot-splash-style'); if (st && st.parentNode) st.parentNode.removeChild(st);
    };
    var dismiss = function(){
      if (done) return; done = true;
      el.setAttribute('data-leaving', 'true');
      window.setTimeout(cleanup, reduced ? 80 : 440);
    };
    window.__knDismissBootSplash = dismiss;
    if (root && typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(function(){
        if (root.childElementCount > 0) {
          obs.disconnect();
          window.requestAnimationFrame(function(){ window.setTimeout(dismiss, 140); });
        }
      });
      obs.observe(root, { childList: true });
    }
  } catch (_) {}
})();"#;

const COLD_START_SPLASH_CLEANUP_SCRIPT: &str = r#"(function(){
  try {
    var dismiss = function(){
      if (typeof window.__knDismissBootSplash === 'function') {
        window.__knDismissBootSplash();
        return;
      }
      var s = document.getElementById('kn-boot-splash');
      if (s && s.parentNode) s.parentNode.removeChild(s);
      var st = document.getElementById('kn-boot-splash-style');
      if (st && st.parentNode) st.parentNode.removeChild(st);
    };
    var root = document.getElementById('root');
    if (root && root.childElementCount > 0) {
      dismiss();
    } else {
      window.setTimeout(dismiss, 1500);
    }
  } catch (_) {}
})();"#;

/// Session-scoped allowlist of files explicitly written by the user through the native Save dialog,
/// enabling safe "Reveal in File Manager" without exposing arbitrary host paths.
pub struct ExportedFilesAllowlist {
    paths: Mutex<Vec<PathBuf>>,
}

impl ExportedFilesAllowlist {
    pub fn new() -> Self {
        Self {
            paths: Mutex::new(Vec::new()),
        }
    }

    pub fn record(&self, path: PathBuf) {
        if let Ok(mut guard) = self.paths.lock() {
            if let Some(pos) = guard.iter().position(|p| p == &path) {
                guard.remove(pos);
            }
            guard.push(path);
            if guard.len() > 32 {
                let overflow = guard.len() - 32;
                guard.drain(0..overflow);
            }
        }
    }

    pub fn contains(&self, path: &Path) -> bool {
        self.paths
            .lock()
            .map(|guard| guard.iter().any(|p| p == path))
            .unwrap_or(false)
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveExportFileResult {
    pub saved: bool,
    pub cancelled: bool,
    pub path: Option<String>,
}

pub(crate) fn sanitize_export_filename(raw: &str, fallback: &str) -> String {
    let trimmed = raw.trim();
    let cleaned: String = trimmed
        .chars()
        .map(|ch| match ch {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' | '\0' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect();
    let cleaned = cleaned.trim_matches('.').trim().to_string();
    if cleaned.is_empty() {
        fallback.to_string()
    } else {
        cleaned.chars().take(120).collect()
    }
}

pub(crate) fn decode_base64_bytes(input: &str) -> Result<Vec<u8>, String> {
    let clean: Vec<u8> = input
        .bytes()
        .filter(|b| !b.is_ascii_whitespace())
        .collect();
    if clean.is_empty() {
        return Ok(Vec::new());
    }
    if clean.len() % 4 != 0 {
        return Err("导出数据 Base64 长度不合法".to_string());
    }
    let estimated = (clean.len() / 4) * 3;
    if estimated > MAX_EXPORT_BYTES {
        return Err("导出文件超过大小限制 (32 MiB)".to_string());
    }
    let decode_char = |b: u8| -> Result<u8, String> {
        match b {
            b'A'..=b'Z' => Ok(b - b'A'),
            b'a'..=b'z' => Ok(b - b'a' + 26),
            b'0'..=b'9' => Ok(b - b'0' + 52),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err("导出数据包含非法 Base64 字符".to_string()),
        }
    };
    let mut out = Vec::with_capacity(estimated);
    for chunk in clean.chunks_exact(4) {
        let a = decode_char(chunk[0])?;
        let b = decode_char(chunk[1])?;
        out.push((a << 2) | (b >> 4));
        if chunk[2] != b'=' {
            let c = decode_char(chunk[2])?;
            out.push((b << 4) | (c >> 2));
            if chunk[3] != b'=' {
                let d = decode_char(chunk[3])?;
                out.push((c << 6) | d);
            }
        } else if chunk[3] != b'=' {
            return Err("导出数据 Base64 填充不合法".to_string());
        }
    }
    Ok(out)
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppRuntimeInfo {
    pub app_version: String,
    pub tauri_version: String,
    pub os: String,
    pub arch: String,
    pub data_dir: Option<String>,
    pub backup_dir: Option<String>,
    pub log_dir: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageDirectoriesResult {
    pub connection: SidecarConnection,
    pub preferences: AppPreferences,
    pub migrated: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct BackupProgressPayload {
    phase: String,
    bytes_done: u64,
    bytes_total: u64,
    message: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RestoreFinishedPayload {
    ok: bool,
    pre_restore_path: Option<String>,
    error: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct StateSyncPayload {
    domain: String,
    source_window_id: String,
    entity_id: Option<String>,
    ts: u64,
}

#[tauri::command]
pub async fn get_sidecar_connection(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<SidecarManager>>,
) -> Result<SidecarConnection, String> {
    if state.is_startup_pending() {
        let _ = window.eval(COLD_START_SPLASH_SCRIPT);
        let manager = state.inner().clone();
        let _ = tauri::async_runtime::spawn_blocking(move || {
            manager.wait_for_startup(Duration::from_secs(45));
        })
        .await;
        let _ = window.eval(COLD_START_SPLASH_CLEANUP_SCRIPT);
    }
    Ok(state.connection())
}

#[tauri::command]
pub fn get_sidecar_status(state: State<'_, Arc<SidecarManager>>) -> SidecarStatus {
    state.status()
}

#[tauri::command]
pub fn restart_sidecar(app: AppHandle, state: State<'_, Arc<SidecarManager>>) {
    let manager = state.inner().clone();
    std::thread::spawn(move || {
        let Ok(_guard) = StorageSwitchGuard::try_acquire() else { return; };
        if let Err(err) = manager.restart(&app) {
            eprintln!("[KnowNexus] 手动重启 Sidecar 失败: {err}");
        }
    });
}

#[tauri::command]
pub fn get_app_preferences(state: State<'_, PreferencesState>) -> AppPreferences {
    state.snapshot()
}

#[tauri::command]
pub fn set_close_action(
    state: State<'_, PreferencesState>,
    action: CloseAction,
) -> Result<AppPreferences, String> {
    state.set_close_action(action)
}

#[tauri::command]
pub fn get_app_info(app: AppHandle, state: State<'_, Arc<SidecarManager>>) -> AppRuntimeInfo {
    let conn = state.connection();
    AppRuntimeInfo {
        app_version: app.package_info().version.to_string(),
        tauri_version: tauri::VERSION.to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        data_dir: conn.data_dir,
        backup_dir: conn.backup_dir,
        log_dir: conn.log_dir,
    }
}

fn validate_custom_dir_input(raw: &str, label: &str) -> Result<PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err(format!("{label}不能为空"));
    }
    if trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        return Err(format!("{label}不能使用网络共享或 UNC 路径"));
    }
    let path = PathBuf::from(trimmed);
    if !path.is_absolute() {
        return Err(format!("{label}必须是绝对路径"));
    }
    for comp in path.components() {
        if matches!(comp, Component::ParentDir) {
            return Err(format!("{label}不能包含上级目录跳转 (..)"));
        }
    }
    if path.exists() {
        let meta = std::fs::symlink_metadata(&path)
            .map_err(|e| format!("无法读取{label}属性: {e}"))?;
        if meta.file_type().is_symlink() {
            return Err(format!("{label}不能是符号链接"));
        }
        if !meta.is_dir() {
            return Err(format!("{label}目标已存在且不是目录"));
        }
    }
    if label == "数据目录" {
        crate::sidecar::recover_pending_restore_if_needed(&path)?;
    }
    if !crate::is_dir_writable(&path) {
        return Err(format!("{label}不可写，请检查文件夹权限"));
    }
    Ok(path.canonicalize().unwrap_or(path))
}

pub(crate) fn validate_storage_dir_relations(
    old_data_dir: Option<&Path>,
    target_data_dir: Option<&Path>,
    target_backup_dir: Option<&Path>,
) -> Result<(), String> {
    if let (Some(backup), Some(data)) = (target_backup_dir, target_data_dir) {
        if is_path_inside(backup, data) || is_path_inside(data, backup) {
            return Err("备份目录与数据目录不能相同或相互嵌套，以免恢复时覆盖备份历史".to_string());
        }
    }
    if let (Some(old_d), Some(new_d)) = (old_data_dir, target_data_dir) {
        if are_paths_mutually_nested(old_d, new_d) {
            return Err(
                "目标数据目录不能与当前数据目录相互嵌套（不能位于当前目录内部或包含当前目录）"
                    .to_string(),
            );
        }
    }
    Ok(())
}

pub(crate) fn resolve_migration_target_data_dir(
    parsed_data: &Option<Option<String>>,
    default_data_dir: Option<&Path>,
) -> Option<PathBuf> {
    match parsed_data {
        Some(Some(d)) => Some(PathBuf::from(d)),
        Some(None) => default_data_dir.map(Path::to_path_buf),
        None => None,
    }
}

#[tauri::command]
pub async fn set_storage_directories(
    app: AppHandle,
    prefs: State<'_, PreferencesState>,
    sidecar: State<'_, Arc<SidecarManager>>,
    data_dir: Option<String>,
    backup_dir: Option<String>,
    log_dir: Option<String>,
    migrate_existing: Option<bool>,
) -> Result<StorageDirectoriesResult, String> {
    if sidecar.is_restoring() {
        return Err("正在执行备份恢复，请等待完成后再切换存储目录".to_string());
    }
    let _switch_guard = StorageSwitchGuard::try_acquire()?;

    let old_prefs = prefs.snapshot();
    let old_conn = sidecar.connection();
    let default_data_dir = app
        .path()
        .app_data_dir()
        .ok()
        .or_else(|| app.path().app_local_data_dir().ok());
    let old_data_dir = old_conn
        .data_dir
        .as_deref()
        .filter(|d| !d.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| {
            old_prefs
                .custom_data_dir
                .as_deref()
                .filter(|d| !d.trim().is_empty())
                .map(PathBuf::from)
        })
        .or_else(|| default_data_dir.clone());

    // Empty string resets to default (Some(None)); omitted (None) leaves unchanged.
    let parsed_data = match data_dir {
        None => None,
        Some(raw) if raw.trim().is_empty() => Some(None),
        Some(raw) => {
            let valid = validate_custom_dir_input(&raw, "数据目录")?;
            let clean = strip_windows_verbatim_prefix(&valid)?;
            Some(Some(clean))
        }
    };
    let parsed_backup = match backup_dir {
        None => None,
        Some(raw) if raw.trim().is_empty() => Some(None),
        Some(raw) => {
            let valid = validate_custom_dir_input(&raw, "备份目录")?;
            let clean = strip_windows_verbatim_prefix(&valid)?;
            Some(Some(clean))
        }
    };
    let parsed_log = match log_dir {
        None => None,
        Some(raw) if raw.trim().is_empty() => Some(None),
        Some(raw) => {
            let valid = validate_custom_dir_input(&raw, "日志目录")?;
            let clean = strip_windows_verbatim_prefix(&valid)?;
            Some(Some(clean))
        }
    };

    if matches!(parsed_data, Some(None)) {
        let Some(ref def_dir) = default_data_dir else {
            return Err("无法解析系统默认应用数据目录，无法恢复默认目录".to_string());
        };
        crate::sidecar::recover_pending_restore_if_needed(def_dir)?;
        if !crate::is_dir_writable(def_dir) {
            return Err(format!(
                "默认应用数据目录不可写，无法恢复默认目录: {}",
                def_dir.display()
            ));
        }
    }

    let next_overrides = StorageDirOverrides {
        custom_data_dir: match &parsed_data {
            Some(v) => v.clone(),
            None => old_prefs.custom_data_dir.clone(),
        },
        custom_backup_dir: match &parsed_backup {
            Some(v) => v.clone(),
            None => old_prefs.custom_backup_dir.clone(),
        },
        custom_log_dir: match &parsed_log {
            Some(v) => v.clone(),
            None => old_prefs.custom_log_dir.clone(),
        },
    };

    let effective_target_data = next_overrides
        .custom_data_dir
        .as_deref()
        .map(PathBuf::from)
        .or_else(|| default_data_dir.clone());
    let effective_target_backup = next_overrides
        .custom_backup_dir
        .as_deref()
        .map(PathBuf::from);

    // Guard against mutually nested source/target data directories and backup/data overlap
    // BEFORE stopping Sidecar or mutating any files.
    validate_storage_dir_relations(
        old_data_dir.as_deref(),
        effective_target_data.as_deref(),
        effective_target_backup.as_deref(),
    )?;

    let should_migrate = migrate_existing.unwrap_or(true);
    let target_new_data =
        resolve_migration_target_data_dir(&parsed_data, default_data_dir.as_deref());

    // Transactionally stop Sidecar, migrate data, and verify Sidecar comes up cleanly on the
    // candidate directories BEFORE persisting `preferences.json`. On any failure, roll back and
    // restart Sidecar on the original untouched preferences.
    let manager = sidecar.inner().clone();
    let app_handle = app.clone();
    let candidate_overrides = next_overrides.clone();
    let (connection, migration, _paused) = tauri::async_runtime::spawn_blocking(move || {
        let paused = crate::window::flush_all_windows_blocking(
            &app_handle,
            "storage",
            Duration::from_millis(crate::window::CLOSE_FLUSH_TIMEOUT_MS),
        )?;
        manager.shutdown();

        let migrate_res = if should_migrate {
            if let (Some(old_d), Some(new_d)) =
                (old_data_dir.as_deref(), target_new_data.as_deref())
            {
                migrate_data_dir_non_destructive(old_d, new_d)
            } else {
                Ok(Default::default())
            }
        } else {
            Ok(Default::default())
        };

        let migration = match migrate_res {
            Ok(m) => m,
            Err(migrate_err) => {
                let rollback_note = match manager.start(&app_handle) {
                    Ok(_) => "，已自动恢复原目录服务".to_string(),
                    Err(rb_err) => format!("，且回滚重启原目录服务失败: {rb_err}"),
                };
                return Err(format!("数据目录迁移失败: {migrate_err}{rollback_note}"));
            }
        };

        let trial = manager
            .start_with_storage_dirs(&app_handle, Some(&candidate_overrides))
            .and_then(|conn| {
                if let Some(expected) = target_new_data.as_deref() {
                    let actual = conn.data_dir.as_deref().map(Path::new);
                    if actual.map(crate::sidecar::normalize_path_for_comparison)
                        != Some(crate::sidecar::normalize_path_for_comparison(expected))
                    {
                        return Err("本地服务未使用指定目录，已取消切换".to_string());
                    }
                }
                Ok(conn)
            });
        match trial {
            Ok(conn) => Ok::<_, String>((conn, migration, paused)),
            Err(start_err) => {
                manager.shutdown();
                let start_err = migration.rollback(start_err);
                let rollback_note = match manager.start(&app_handle) {
                    Ok(_) => "，已回滚并恢复原目录服务".to_string(),
                    Err(rb_err) => format!("，且回滚重启原目录服务失败: {rb_err}"),
                };
                Err(format!(
                    "新目录启动本地服务失败: {start_err}{rollback_note}"
                ))
            }
        }
    })
    .await
    .map_err(|err| format!("切换目录任务异常中止: {err}"))??;

    let next_prefs = match prefs.set_storage_directories(parsed_data, parsed_backup, parsed_log) {
        Ok(saved) => saved,
        Err(save_err) => {
            let rb_manager = sidecar.inner().clone();
            let rb_app = app.clone();
            let error = tauri::async_runtime::spawn_blocking(move || {
                rb_manager.shutdown();
                let error = migration.rollback(format!("保存存储目录偏好失败: {save_err}"));
                match rb_manager.start(&rb_app) {
                    Ok(_) => format!("{error}，已回滚恢复原目录服务"),
                    Err(err) => format!("{error}，且回滚重启原目录服务失败: {err}"),
                }
            })
            .await
            .unwrap_or_else(|err| format!("存储目录回滚任务异常: {err}"));
            return Err(error);
        }
    };

    let migrated = migration.commit();
    Ok(StorageDirectoriesResult {
        connection,
        preferences: next_prefs,
        migrated,
    })
}

#[tauri::command]
pub fn get_shortcut_statuses(
    state: State<'_, ShortcutRegistryState>,
) -> Vec<GlobalShortcutStatus> {
    state.snapshot()
}

#[tauri::command]
pub fn get_recent_files(state: State<'_, RecentFilesStore>) -> Vec<RecentFileEntry> {
    state.list()
}

#[tauri::command]
pub fn open_recent_file(
    app: AppHandle,
    sidecar: State<'_, Arc<SidecarManager>>,
    path: String,
) -> Result<(), String> {
    let data_dir = sidecar
        .connection()
        .data_dir
        .filter(|d| !d.trim().is_empty())
        .map(PathBuf::from)
        .ok_or_else(|| "应用数据目录尚未初始化".to_string())?;
    std::thread::spawn(move || {
        stage_and_notify(&app, &path, &data_dir);
    });
    Ok(())
}

#[tauri::command]
pub fn drain_pending_open_events(
    window: tauri::WebviewWindow,
    state: State<'_, PendingOpenQueue>,
) -> PendingOpenEvents {
    if window.label() != MAIN_WINDOW_LABEL {
        return PendingOpenEvents {
            staged: Vec::new(),
            deep_links: Vec::new(),
            errors: Vec::new(),
        };
    }
    state.drain()
}

/// Orchestrate offline backup restoration:
/// 1) Sidecar verifies and copies backup into sibling staging dir,
/// 2) Suppress watchdog auto-restart & stop Sidecar to release DB/log locks,
/// 3) Atomically swap data_dir with staging (preserving data.pre-restore-*),
/// 4) Restart Sidecar and emit `knownexus://restore-finished`.
#[tauri::command]
pub fn restore_backup(
    app: AppHandle,
    state: State<'_, Arc<SidecarManager>>,
    backup_id: String,
) -> Result<(), String> {
    let trimmed = backup_id.trim().to_string();
    if trimmed.is_empty()
        || trimmed == "."
        || trimmed == ".."
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
    {
        return Err("备份 ID 不合法".to_string());
    }

    let storage_guard = StorageSwitchGuard::try_acquire()
        .map_err(|_| "正在切换存储目录，请等待完成后再执行备份恢复".to_string())?;

    let conn = state.connection();
    let port = port_from_base_url(&conn.api_base_url)
        .ok_or_else(|| "本地服务尚未就绪，无法准备恢复".to_string())?;
    let data_dir_str = conn
        .data_dir
        .clone()
        .filter(|d| !d.trim().is_empty())
        .ok_or_else(|| "应用数据目录尚未初始化，无法执行恢复".to_string())?;
    let data_dir = PathBuf::from(data_dir_str);
    let token = conn.auth_token.clone();

    let manager = state.inner().clone();

    std::thread::spawn(move || {
        let _storage_guard = storage_guard;
        let emit_progress = |phase: &str, bytes_done: u64, bytes_total: u64, message: &str| {
            let _ = app.emit(
                "knownexus://backup-progress",
                BackupProgressPayload {
                    phase: phase.to_string(),
                    bytes_done,
                    bytes_total,
                    message: message.to_string(),
                },
            );
        };

        emit_progress("preparing", 0, 0, "正在刷盘各窗口未保存修改并校验备份清单…");
        let paused = crate::window::flush_all_windows_blocking(
            &app, "restore", Duration::from_millis(crate::window::CLOSE_FLUSH_TIMEOUT_MS),
        );
        let _paused = match paused {
            Ok(guard) if manager.begin_restore(&app) => guard,
            other => {
                let _ = app.emit("knownexus://restore-finished", RestoreFinishedPayload {
                    ok: false,
                    pre_restore_path: None,
                    error: Some(other.err().unwrap_or_else(|| "已有正在进行的恢复任务".into())),
                });
                return;
            }
        };

        let poll_stop = Arc::new(AtomicBool::new(false));
        let poll_stop_bg = Arc::clone(&poll_stop);
        let poll_app = app.clone();
        let poll_token = token.clone();
        let poller = std::thread::spawn(move || {
            while !poll_stop_bg.load(Ordering::SeqCst) {
                std::thread::sleep(Duration::from_millis(250));
                if poll_stop_bg.load(Ordering::SeqCst) {
                    break;
                }
                if let Ok((200, body)) = sidecar_http_json(
                    port,
                    &poll_token,
                    "GET",
                    "/api/v1/system/restore/status",
                    None,
                    3,
                ) {
                    if let Ok(val) = serde_json::from_str::<serde_json::Value>(&body) {
                        if let Some(data) = val.get("data") {
                            let phase = data
                                .get("phase")
                                .and_then(|v| v.as_str())
                                .unwrap_or("preparing");
                            let bytes_done = data
                                .get("bytes_done")
                                .and_then(|v| v.as_u64())
                                .unwrap_or(0);
                            let bytes_total = data
                                .get("bytes_total")
                                .and_then(|v| v.as_u64())
                                .unwrap_or(0);
                            let msg = data
                                .get("message")
                                .and_then(|v| v.as_str())
                                .unwrap_or("正在校验与复制备份文件…");
                            let _ = poll_app.emit(
                                "knownexus://backup-progress",
                                BackupProgressPayload {
                                    phase: phase.to_string(),
                                    bytes_done,
                                    bytes_total,
                                    message: msg.to_string(),
                                },
                            );
                        }
                    }
                }
            }
        });

        let payload_json = serde_json::json!({ "backup_id": trimmed }).to_string();
        let prepare_res = sidecar_http_json(
            port,
            &token,
            "POST",
            "/api/v1/system/restore/prepare",
            Some(&payload_json),
            300,
        );
        poll_stop.store(true, Ordering::SeqCst);
        let _ = poller.join();

        let fail_prepare = |err_msg: String| {
            manager.abort_restore(Some(app.clone()));
            let _ = app.emit(
                "knownexus://restore-finished",
                RestoreFinishedPayload {
                    ok: false,
                    pre_restore_path: None,
                    error: Some(err_msg),
                },
            );
        };

        let staging_path = match prepare_res {
            Ok((200, body)) => {
                match serde_json::from_str::<serde_json::Value>(&body) {
                    Ok(val) if val.get("ok").and_then(|v| v.as_bool()) == Some(true) => {
                        match val
                            .get("data")
                            .and_then(|d| d.get("staging"))
                            .and_then(|s| s.as_str())
                        {
                            Some(path) if !path.trim().is_empty() => PathBuf::from(path),
                            _ => {
                                fail_prepare("恢复准备未返回有效的暂存目录路径".to_string());
                                return;
                            }
                        }
                    }
                    Ok(val) => {
                        let msg = val
                            .get("error")
                            .and_then(|e| e.get("message").or(Some(e)))
                            .and_then(|m| m.as_str())
                            .unwrap_or("备份校验或恢复准备失败")
                            .to_string();
                        fail_prepare(msg);
                        return;
                    }
                    Err(err) => {
                        fail_prepare(format!("无法解析恢复准备响应: {err}"));
                        return;
                    }
                }
            }
            Ok((status, body)) => {
                let msg = serde_json::from_str::<serde_json::Value>(&body)
                    .ok()
                    .and_then(|v| {
                        v.get("error")
                            .and_then(|e| e.get("message").or(Some(e)))
                            .and_then(|m| m.as_str())
                            .map(str::to_string)
                    })
                    .unwrap_or_else(|| format!("恢复准备失败 (HTTP {status})"));
                fail_prepare(msg);
                return;
            }
            Err(err) => {
                fail_prepare(err);
                return;
            }
        };

        emit_progress("stopping", 0, 0, "正在停止本地服务以释放数据库句柄…");
        manager.shutdown();

        emit_progress("swapping", 0, 0, "正在切换数据目录并保留恢复前副本…");
        let swap_result = swap_data_dir_with_staging(&data_dir, &staging_path);

        emit_progress("restarting", 0, 0, "正在重启本地服务…");
        let restart_result = if swap_result.is_ok() {
            manager.start_restored(&app, &data_dir)
        } else {
            manager.end_restore();
            manager.start(&app)
        };

        match (swap_result, restart_result) {
            (Ok(pre_path), Ok(_)) => {
                emit_progress("done", 1, 1, "恢复完成，本地服务已就绪。");
                let _ = app.emit(
                    "knownexus://restore-finished",
                    RestoreFinishedPayload {
                        ok: true,
                        pre_restore_path: Some(pre_path.to_string_lossy().to_string()),
                        error: None,
                    },
                );
            }
            (Err(swap_err), _) => {
                let _ = app.emit(
                    "knownexus://restore-finished",
                    RestoreFinishedPayload {
                        ok: false,
                        pre_restore_path: None,
                        error: Some(swap_err),
                    },
                );
            }
            (Ok(pre_path), Err(start_err)) => {
                // Restored directory failed to boot Sidecar: roll back automatically so the app
                // never stays stuck on an unbootable dataset.
                manager.shutdown();
                let rollback_msg = match rollback_swapped_data_dir(&data_dir, &pre_path)
                    .and_then(|()| crate::sidecar::finish_restore(&data_dir))
                {
                    Ok(()) => match manager.start(&app) {
                        Ok(_) => "；已自动回滚到恢复前数据目录并重启服务".to_string(),
                        Err(rb_start_err) => {
                            format!("；已自动回滚原数据目录，但重启服务仍失败: {rb_start_err}")
                        }
                    },
                    Err(rb_err) => format!("；且自动回滚失败（恢复前副本仍位于 {}）: {rb_err}", pre_path.display()),
                };
                let _ = app.emit(
                    "knownexus://restore-finished",
                    RestoreFinishedPayload {
                        ok: false,
                        pre_restore_path: pre_path.exists().then(|| pre_path.to_string_lossy().to_string()),
                        error: Some(format!("数据目录切换后启动本地服务失败: {start_err}{rollback_msg}")),
                    },
                );
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub fn confirm_close_ready(
    window: tauri::WebviewWindow,
    coordinator: State<'_, Arc<CloseCoordinator>>,
    request_id: u64,
    ok: bool,
) -> bool {
    // Bind acknowledgements to the actual IPC caller, never a client-provided label.
    coordinator.confirm_ready(window.label(), request_id, ok)
}

/// Finalize application exit after windows have flushed: hide windows, shut down Sidecar, exit.
pub(crate) fn finalize_app_quit(app: AppHandle) {
    if let Some(store) = app.try_state::<Arc<WindowStateStore>>() {
        store.flush();
    }
    // The caller is already on the dedicated quit thread and holds the storage guard.
    for window in app.webview_windows().values() {
        let _ = window.hide();
    }
    if let Some(sidecar) = app.try_state::<Arc<SidecarManager>>() {
        sidecar.shutdown();
    }
    app.exit(0);
}

/// Request a coordinated application exit: flush every live window before shutting down Sidecar.
#[tauri::command]
pub fn quit_app(app: AppHandle) {
    crate::window::request_app_quit_with_flush(app);
}

#[tauri::command]
pub async fn open_workspace_window(
    app: AppHandle,
    route: String,
    title: String,
    width: Option<f64>,
    height: Option<f64>,
    label: Option<String>,
) -> Result<String, String> {
    // Async commands run off the event-loop thread; blocking sync commands on
    // the main thread deadlocks while WebView2 creates a second window.
    open_detached_window(
        &app,
        route,
        title,
        width.unwrap_or(1120.0),
        height.unwrap_or(760.0),
        label,
    )
}

#[tauri::command]
pub fn focus_main_window(app: AppHandle, route: Option<String>) -> Result<(), String> {
    let safe_route = match route.as_deref().map(str::trim).filter(|r| !r.is_empty()) {
        Some(raw) => Some(validate_safe_route(raw)?),
        None => None,
    };

    if app.get_webview_window(MAIN_WINDOW_LABEL).is_none() {
        return Err("主工作台窗口当前不可用".to_string());
    }

    crate::window::focus_main_window(&app);

    if let Some(target_route) = safe_route {
        app.emit_to(MAIN_WINDOW_LABEL, "knownexus://navigate", target_route)
            .map_err(|err| format!("主窗口路由切换失败: {err}"))?;
    }

    Ok(())
}

#[tauri::command]
pub fn set_window_progress(
    app: AppHandle,
    status: String,
    progress: Option<u64>,
) -> Result<(), String> {
    let Some(win) = app.get_webview_window(MAIN_WINDOW_LABEL) else {
        return Ok(());
    };
    let parsed_status = match status.trim().to_ascii_lowercase().as_str() {
        "normal" => ProgressBarStatus::Normal,
        "indeterminate" => ProgressBarStatus::Indeterminate,
        "error" => ProgressBarStatus::Error,
        "paused" => ProgressBarStatus::Paused,
        _ => ProgressBarStatus::None,
    };
    let clamped_progress = progress.map(|p| p.min(100));
    let state = ProgressBarState {
        status: Some(parsed_status),
        progress: if matches!(parsed_status, ProgressBarStatus::None | ProgressBarStatus::Indeterminate) {
            None
        } else {
            clamped_progress
        },
    };
    win.set_progress_bar(state)
        .map_err(|err| format!("更新任务栏进度失败: {err}"))
}

#[tauri::command]
pub fn emit_state_sync(
    app: AppHandle,
    domain: String,
    source_window_id: String,
    entity_id: Option<String>,
) -> Result<(), String> {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    app.emit(
        "knownexus://state-sync",
        StateSyncPayload {
            domain,
            source_window_id,
            entity_id,
            ts,
        },
    )
    .map_err(|e| format!("跨窗口同步广播失败: {e}"))
}

#[tauri::command]
pub fn hide_quick_capture(app: AppHandle) {
    hide_quick_capture_window(&app);
}

#[tauri::command]
pub fn set_quick_capture_shortcut(
    app: AppHandle,
    prefs: State<'_, PreferencesState>,
    shortcut: String,
) -> Result<GlobalShortcutStatus, String> {
    let trimmed = shortcut.trim();
    if !crate::shortcut::ALLOWED_QUICK_CAPTURE_SHORTCUTS.contains(&trimmed) {
        return Err("不支持的快捷键组合，请从预设列表中选择".to_string());
    }
    let status = crate::shortcut::register_quick_capture_shortcut(&app, trimmed);
    if status.registered {
        prefs.set_quick_capture_shortcut(Some(trimmed.to_string()))?;
    }
    Ok(status)
}

#[tauri::command]
pub async fn save_export_file_with_dialog(
    app: AppHandle,
    allowlist: State<'_, ExportedFilesAllowlist>,
    default_filename: String,
    filter_name: String,
    extensions: Vec<String>,
    data_base64: String,
) -> Result<SaveExportFileResult, String> {
    let bytes = decode_base64_bytes(&data_base64)?;
    let safe_name = sanitize_export_filename(&default_filename, "knownexus-export.png");
    let clean_filter = if filter_name.trim().is_empty() {
        "导出文件".to_string()
    } else {
        filter_name.trim().chars().take(48).collect()
    };
    let clean_exts: Vec<String> = extensions
        .into_iter()
        .map(|ext| ext.trim().trim_start_matches('.').to_ascii_lowercase())
        .filter(|ext| !ext.is_empty() && ext.chars().all(|c| c.is_ascii_alphanumeric()))
        .collect();
    let is_image = clean_exts.iter().any(|e| matches!(e.as_str(), "png" | "jpg" | "jpeg" | "webp"));

    let default_dir = if is_image {
        app.path()
            .picture_dir()
            .or_else(|_| app.path().download_dir())
            .or_else(|_| app.path().desktop_dir())
            .ok()
    } else {
        app.path()
            .download_dir()
            .or_else(|_| app.path().document_dir())
            .or_else(|_| app.path().desktop_dir())
            .ok()
    };

    let app_handle = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        let mut builder = app_handle.dialog().file().set_file_name(&safe_name);
        if let Some(dir) = default_dir.filter(|d| d.is_dir()) {
            builder = builder.set_directory(dir);
        }
        if !clean_exts.is_empty() {
            let ext_refs: Vec<&str> = clean_exts.iter().map(String::as_str).collect();
            builder = builder.add_filter(&clean_filter, &ext_refs);
        }
        builder.blocking_save_file()
    })
    .await
    .map_err(|err| format!("保存对话框任务异常: {err}"))?;

    let Some(file_path) = picked else {
        return Ok(SaveExportFileResult {
            saved: false,
            cancelled: true,
            path: None,
        });
    };

    let target_path = file_path
        .into_path()
        .map_err(|err| format!("无法解析所选保存路径: {err}"))?;
    let target_raw = target_path.to_string_lossy();
    if target_raw.starts_with(r"\\") || target_raw.starts_with("//") {
        return Err("不支持直接保存到 UNC 网络共享路径".to_string());
    }
    if target_path.exists() {
        if let Ok(meta) = std::fs::symlink_metadata(&target_path) {
            if meta.file_type().is_symlink() {
                return Err("拒绝覆盖符号链接文件".to_string());
            }
        }
    }

    let write_target = target_path.clone();
    tauri::async_runtime::spawn_blocking(move || crate::atomic_write_bytes(&write_target, &bytes))
        .await
        .map_err(|err| format!("写入导出文件任务异常: {err}"))??;

    let canonical = target_path.canonicalize().unwrap_or_else(|_| target_path.clone());
    allowlist.record(canonical.clone());
    let display_path = strip_windows_verbatim_prefix(&canonical)
        .unwrap_or_else(|_| target_path.to_string_lossy().into_owned());

    Ok(SaveExportFileResult {
        saved: true,
        cancelled: false,
        path: Some(display_path),
    })
}

#[tauri::command]
pub fn reveal_path_in_file_manager(
    state: State<'_, Arc<SidecarManager>>,
    allowlist: State<'_, ExportedFilesAllowlist>,
    path: String,
) -> Result<(), String> {
    let safe_path = match validate_exported_reveal_target(&path, &allowlist) {
        Some(exported) => exported,
        None => {
            let conn = state.connection();
            let data_dir_str = conn
                .data_dir
                .filter(|d| !d.trim().is_empty())
                .ok_or_else(|| "Sidecar 应用数据目录尚未初始化，拒绝访问本地文件系统".to_string())?;
            let data_dir = PathBuf::from(data_dir_str);
            let backup_dir = conn
                .backup_dir
                .filter(|d| !d.trim().is_empty())
                .map(PathBuf::from);
            let log_dir = conn
                .log_dir
                .filter(|d| !d.trim().is_empty())
                .map(PathBuf::from);
            validate_reveal_target(&path, &data_dir, backup_dir.as_deref(), log_dir.as_deref())?
        }
    };

    #[cfg(target_os = "windows")]
    {
        let display_path = strip_windows_verbatim_prefix(&safe_path)?;
        Command::new("explorer")
            .arg(format!("/select,{display_path}"))
            .spawn()
            .map_err(|e| format!("打开资源管理器失败: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &safe_path.to_string_lossy()])
            .spawn()
            .map_err(|e| format!("打开 Finder 失败: {e}"))?;
        return Ok(());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let dir = safe_path.parent().unwrap_or(&safe_path);
        Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| format!("打开文件管理器失败: {e}"))?;
        return Ok(());
    }
}

fn validate_exported_reveal_target(
    raw: &str,
    allowlist: &ExportedFilesAllowlist,
) -> Option<PathBuf> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains('\0') || trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        return None;
    }
    let candidate = Path::new(trimmed);
    for comp in candidate.components() {
        if matches!(comp, Component::ParentDir) {
            return None;
        }
    }
    let meta = std::fs::symlink_metadata(candidate).ok()?;
    if meta.file_type().is_symlink() {
        return None;
    }
    let canonical = candidate.canonicalize().ok()?;
    if allowlist.contains(&canonical) {
        Some(canonical)
    } else {
        None
    }
}

/// Enforce strict containment inside the managed app data directory or backup directory,
/// rejecting UNC paths, parent traversal segments, and symbolic links before touching Explorer/Finder.
pub(crate) fn validate_reveal_target(
    raw: &str,
    data_dir: &Path,
    backup_dir: Option<&Path>,
    log_dir: Option<&Path>,
) -> Result<PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("文件路径不能为空".to_string());
    }
    // Reject Windows UNC / network share paths before any filesystem metadata probe.
    if trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        return Err("拒绝访问网络共享或 UNC 路径".to_string());
    }

    let candidate = Path::new(trimmed);
    for comp in candidate.components() {
        if matches!(comp, Component::ParentDir) {
            return Err("文件路径不能包含上级目录跳转".to_string());
        }
    }

    let meta = std::fs::symlink_metadata(candidate)
        .map_err(|_| "目标文件或目录不存在".to_string())?;
    if meta.file_type().is_symlink() {
        return Err("拒绝打开符号链接路径".to_string());
    }

    let canonical_root = data_dir
        .canonicalize()
        .map_err(|e| format!("无法解析应用数据根目录: {e}"))?;
    let canonical_target = candidate
        .canonicalize()
        .map_err(|e| format!("无法解析目标本地路径: {e}"))?;

    let mut matched_root: Option<PathBuf> = None;

    if canonical_target.starts_with(&canonical_root) {
        // Restrict reveals to managed subdirectories (source_objects / logs) or root data_dir itself.
        let allowed_subs = [
            canonical_root.join("source_objects"),
            canonical_root.join("logs"),
        ];
        if canonical_target == canonical_root
            || allowed_subs.iter().any(|sub| canonical_target.starts_with(sub))
        {
            matched_root = Some(canonical_root.clone());
        } else {
            return Err("仅允许定位资料原件目录、日志目录、备份目录或应用数据根目录".to_string());
        }
    } else if let Some(bdir) = backup_dir {
        if let Ok(canonical_backup) = bdir.canonicalize() {
            if canonical_target.starts_with(&canonical_backup) {
                matched_root = Some(canonical_backup);
            }
        }
    }
    if matched_root.is_none() {
        if let Some(ldir) = log_dir {
            if let Ok(canonical_log) = ldir.canonicalize() {
                if canonical_target.starts_with(&canonical_log) {
                    matched_root = Some(canonical_log);
                }
            }
        }
    }

    let Some(root_for_symlink_check) = matched_root else {
        return Err("目标路径超出 KnowNexus 应用数据目录、日志目录或备份目录范围".to_string());
    };

    // Ensure no intermediate component between root and candidate is a symlink.
    if let Ok(rel) = canonical_target.strip_prefix(&root_for_symlink_check) {
        let mut cursor = root_for_symlink_check;
        for comp in rel.components() {
            cursor.push(comp);
            if let Ok(step_meta) = std::fs::symlink_metadata(&cursor) {
                if step_meta.file_type().is_symlink() {
                    return Err("拒绝经过符号链接访问本地路径".to_string());
                }
            }
        }
    }

    Ok(canonical_target)
}

pub(crate) fn strip_windows_verbatim_prefix(path: &Path) -> Result<String, String> {
    let raw = path.to_string_lossy();
    if raw.starts_with(r"\\?\UNC\") {
        return Err("拒绝访问 UNC 网络共享路径".to_string());
    }
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        return Ok(stripped.to_string());
    }
    Ok(raw.into_owned())
}

#[cfg(test)]
mod tests {
    use super::{
        decode_base64_bytes, resolve_migration_target_data_dir, sanitize_export_filename,
        strip_windows_verbatim_prefix, validate_exported_reveal_target, validate_reveal_target,
        validate_storage_dir_relations, ExportedFilesAllowlist,
    };
    use std::path::{Path, PathBuf};

    #[test]
    fn validates_storage_dir_nesting_and_backup_isolation() {
        let root = std::env::temp_dir().join(format!("kn-storage-rel-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let data_a = root.join("data");
        let data_sub = data_a.join("child");
        let data_b = root.join("data_new");
        let backups = root.join("backups");
        let backups_inside_data = data_b.join("backups");
        std::fs::create_dir_all(&data_a).unwrap();
        std::fs::create_dir_all(&data_b).unwrap();
        std::fs::create_dir_all(&backups).unwrap();

        // Reject target inside source and source inside target.
        assert!(validate_storage_dir_relations(Some(&data_a), Some(&data_sub), None).is_err());
        assert!(validate_storage_dir_relations(Some(&data_sub), Some(&data_a), None).is_err());
        assert!(validate_storage_dir_relations(Some(&data_a), Some(&root), None).is_err());

        // Reject backup inside data, data inside backup, and identical backup/data.
        assert!(
            validate_storage_dir_relations(Some(&data_a), Some(&data_b), Some(&backups_inside_data))
                .is_err()
        );
        assert!(validate_storage_dir_relations(Some(&data_a), Some(&data_b), Some(&root)).is_err());
        assert!(
            validate_storage_dir_relations(Some(&data_a), Some(&data_b), Some(&data_b)).is_err()
        );

        // Allow identical old/new data dir (no-op) and disjoint data + backup directories.
        assert!(validate_storage_dir_relations(Some(&data_a), Some(&data_a), Some(&backups)).is_ok());
        assert!(validate_storage_dir_relations(Some(&data_a), Some(&data_b), Some(&backups)).is_ok());

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn resolves_default_app_data_dir_for_reset_migration() {
        let default_dir = PathBuf::from(r"C:\Users\demo\AppData\Roaming\com.knownexus.desktop");
        assert_eq!(
            resolve_migration_target_data_dir(&Some(None), Some(default_dir.as_path())),
            Some(default_dir.clone())
        );
        assert_eq!(
            resolve_migration_target_data_dir(
                &Some(Some(r"D:\KnowNexusData".to_string())),
                Some(default_dir.as_path()),
            ),
            Some(PathBuf::from(r"D:\KnowNexusData"))
        );
        assert_eq!(
            resolve_migration_target_data_dir(&None, Some(default_dir.as_path())),
            None
        );
    }

    #[test]
    fn decodes_base64_and_sanitizes_export_filenames() {
        assert_eq!(decode_base64_bytes("SGVsbG8=").unwrap(), b"Hello");
        assert_eq!(decode_base64_bytes("aGVsbG8gd29ybGQ=").unwrap(), b"hello world");
        assert!(decode_base64_bytes("not-valid!").is_err());
        assert_eq!(
            sanitize_export_filename("a/b:c*d?e.png", "fallback.png"),
            "a_b_c_d_e.png"
        );
        assert_eq!(sanitize_export_filename("   ...  ", "fallback.png"), "fallback.png");
    }

    #[test]
    fn exported_allowlist_only_permits_recorded_files() {
        let dir = std::env::temp_dir().join(format!("kn-export-allow-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let allowed = dir.join("poster.png");
        let other = dir.join("other.png");
        std::fs::write(&allowed, b"png").unwrap();
        std::fs::write(&other, b"png").unwrap();

        let list = ExportedFilesAllowlist::new();
        let canon = allowed.canonicalize().unwrap();
        list.record(canon);
        assert!(validate_exported_reveal_target(&allowed.to_string_lossy(), &list).is_some());
        assert!(validate_exported_reveal_target(&other.to_string_lossy(), &list).is_none());

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_unc_and_parent_traversal_paths() {
        let root = std::env::temp_dir();
        assert!(validate_reveal_target(r"\\evil\share\secret.pdf", &root, None, None).is_err());
        assert!(validate_reveal_target("//evil/share/secret.pdf", &root, None, None).is_err());
        assert!(validate_reveal_target(r"C:\Windows\..\System32\cmd.exe", &root, None, None).is_err());
        assert!(validate_reveal_target("", &root, None, None).is_err());
    }

    #[test]
    fn enforces_data_dir_and_managed_subdirectory_containment() {
        let base = std::env::temp_dir().join(format!("kn-reveal-test-{}", std::process::id()));
        let backups = std::env::temp_dir().join(format!("kn-reveal-backups-{}", std::process::id()));
        let logs = std::env::temp_dir().join(format!("kn-reveal-logs-{}", std::process::id()));
        let objects = base.join("source_objects");
        let secrets = base.join("secrets");
        std::fs::create_dir_all(&objects).unwrap();
        std::fs::create_dir_all(&secrets).unwrap();
        std::fs::create_dir_all(&backups).unwrap();
        std::fs::create_dir_all(&logs).unwrap();
        let ok_file = objects.join("doc.pdf");
        let secret_file = secrets.join("vault.key");
        let backup_item = backups.join("backup-1");
        let log_file = logs.join("backend.log");
        std::fs::create_dir_all(&backup_item).unwrap();
        std::fs::write(&ok_file, b"pdf").unwrap();
        std::fs::write(&secret_file, b"key").unwrap();
        std::fs::write(&log_file, b"log").unwrap();

        assert!(validate_reveal_target(&ok_file.to_string_lossy(), &base, Some(&backups), Some(&logs)).is_ok());
        assert!(validate_reveal_target(&backup_item.to_string_lossy(), &base, Some(&backups), Some(&logs)).is_ok());
        assert!(validate_reveal_target(&log_file.to_string_lossy(), &base, Some(&backups), Some(&logs)).is_ok());
        assert!(validate_reveal_target(&secret_file.to_string_lossy(), &base, Some(&backups), Some(&logs)).is_err());

        let _ = std::fs::remove_dir_all(&base);
        let _ = std::fs::remove_dir_all(&backups);
        let _ = std::fs::remove_dir_all(&logs);
    }

    #[test]
    fn strips_windows_verbatim_prefix_and_rejects_unc_verbatim() {
        let stripped = strip_windows_verbatim_prefix(Path::new(r"\\?\C:\Users\demo\file.pdf")).unwrap();
        assert_eq!(stripped, r"C:\Users\demo\file.pdf");
        assert!(strip_windows_verbatim_prefix(Path::new(r"\\?\UNC\host\share\a.pdf")).is_err());
    }
}
