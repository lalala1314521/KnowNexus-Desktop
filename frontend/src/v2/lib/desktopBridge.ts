/**
 * Desktop runtime abstraction layer (Web / PWA standalone / PyWebView / Tauri v2).
 * Keeps UI components completely decoupled from native window/IPC/filesystem APIs
 * while avoiding heavy third-party JS SDK imports in the first-load entry bundle.
 */

export type DesktopRuntime = "web" | "pwa" | "pywebview" | "tauri";

export type WindowRole = "main" | "detached" | "quick-capture";

export type CloseAction = "quit" | "tray";

export type AppPreferences = {
  closeAction: CloseAction;
  customDataDir?: string | null;
  customBackupDir?: string | null;
  customLogDir?: string | null;
};

export type SidecarState =
  | "disconnected"
  | "starting"
  | "ready"
  | "restarting"
  | "restoring"
  | "failed"
  | "stopped";

export type GlobalShortcutStatus = {
  id: string;
  label: string;
  accelerator: string;
  registered: boolean;
  error: string | null;
};

export type AppRuntimeInfo = {
  appVersion: string;
  tauriVersion: string;
  os: string;
  arch: string;
  dataDir: string | null;
  backupDir: string | null;
  logDir?: string | null;
};

export type StorageDirectoriesResult = {
  connection: {
    apiBaseUrl: string;
    authToken: string;
    dataDir: string | null;
    backupDir: string | null;
    logDir: string | null;
  };
  preferences: AppPreferences;
  migrated: boolean;
};

export type BackupProgressEvent = {
  phase: string;
  bytesDone: number;
  bytesTotal: number;
  message: string;
};

export type RestoreFinishedEvent = {
  ok: boolean;
  preRestorePath: string | null;
  error: string | null;
};

export type StagedFileEvent = {
  stagedId: string;
  name: string;
  ext: string;
  size: number;
};

export type StagedFileErrorEvent = {
  name: string;
  error: string;
};

export type DeepLinkEvent = {
  rawUrl: string;
  route: string;
};

export type PendingOpenEvents = {
  staged: StagedFileEvent[];
  deepLinks: DeepLinkEvent[];
  errors: StagedFileErrorEvent[];
};

export type RecentFileEntry = {
  path: string;
  title: string;
  openedAtMs: number;
  exists: boolean;
};

export type SaveExportResult = {
  saved: boolean;
  cancelled: boolean;
  path: string | null;
  filename: string;
  usedNativeDialog: boolean;
};

export type SidecarStatus = {
  state: SidecarState;
  pid: number | null;
  port: number | null;
  attempt: number;
  message: string | null;
  updatedAt: number;
};

export type SyncDomain = "notes" | "boards" | "spaces" | "layouts" | "ask" | "sources" | "galaxy" | "actions" | "all";

export type SidecarConnectionInfo = {
  apiBaseUrl: string;
  authToken: string;
  dataDir: string | null;
};

export type StateSyncEvent = {
  domain: SyncDomain;
  sourceWindowId: string;
  entityId?: string;
  ts: number;
};

export type PrepareCloseEvent = {
  label: string;
  reason: "quit" | "close";
};

interface TauriCurrentWindowApi {
  minimize?: () => Promise<void>;
  toggleMaximize?: () => Promise<void>;
  isMaximized?: () => Promise<boolean>;
  close?: () => Promise<void>;
  hide?: () => Promise<void>;
  startDragging?: () => Promise<void>;
  setFocus?: () => Promise<void>;
  setTitle?: (title: string) => Promise<void>;
}

interface TauriGlobalApi {
  core?: {
    invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
  event?: {
    listen: <T = unknown>(
      event: string,
      handler: (event: { payload: T }) => void,
    ) => Promise<() => void>;
    emit?: (event: string, payload?: unknown) => Promise<void>;
  };
  window?: {
    getCurrentWindow?: () => TauriCurrentWindowApi;
  };
  dialog?: {
    open?: (options?: Record<string, unknown>) => Promise<string | string[] | null>;
  };
  opener?: {
    openUrl?: (url: string) => Promise<void>;
  };
}

interface DesktopWindowGlobals {
  pywebview?: {
    api?: {
      open_external?: (url: string) => Promise<void> | void;
      pick_file?: () => Promise<string | null>;
    };
  };
  __TAURI__?: TauriGlobalApi;
  __TAURI_INTERNALS__?: {
    invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
  __KN_DETACHED_ROUTE__?: unknown;
}

const SYNC_CHANNEL_NAME = "knownexus-workspace-sync";
const TAURI_SYNC_EVENT = "knownexus://state-sync";

function globals(): DesktopWindowGlobals {
  return (typeof window !== "undefined" ? window : {}) as DesktopWindowGlobals;
}

function makeWindowId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `win_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  );
}

const CURRENT_WINDOW_ID = makeWindowId();

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  const win = globals();
  const invoker = win.__TAURI__?.core?.invoke ?? win.__TAURI_INTERNALS__?.invoke;
  if (!invoker) return null;
  return invoker<T>(cmd, args);
}

export function detectDesktopRuntime(): DesktopRuntime {
  if (typeof window === "undefined") return "web";
  const win = globals();
  if (win.__TAURI__ || win.__TAURI_INTERNALS__) return "tauri";
  if (win.pywebview?.api) return "pywebview";
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone ? "pwa" : "web";
}

export function isStandaloneDesktop(): boolean {
  return detectDesktopRuntime() !== "web";
}

export function isTauriDesktop(): boolean {
  return detectDesktopRuntime() === "tauri";
}

function isQuickCaptureRoute(route: string): boolean {
  const trimmed = route.trim();
  if (!trimmed) return false;
  const normalized = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  return (
    normalized === "/quick-capture" ||
    normalized.startsWith("/quick-capture?") ||
    normalized.startsWith("/quick-capture/")
  );
}

export function getWindowRole(): WindowRole {
  if (typeof window === "undefined") return "main";
  const rawDetached = globals().__KN_DETACHED_ROUTE__;
  const detachedRoute = typeof rawDetached === "string" ? rawDetached.trim() : "";
  const hashRoute = window.location?.hash ?? "";
  const pathname = window.location?.pathname ?? "";
  if (
    isQuickCaptureRoute(hashRoute) ||
    isQuickCaptureRoute(pathname) ||
    isQuickCaptureRoute(detachedRoute)
  ) {
    return "quick-capture";
  }
  if (detachedRoute.length > 0) {
    return "detached";
  }
  return "main";
}

export function isDetachedWindow(): boolean {
  return getWindowRole() === "detached";
}

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /mac|darwin/i.test(navigator.platform || navigator.userAgent || "");
}

export function desktopRuntimeLabel(runtime: DesktopRuntime = detectDesktopRuntime()): string {
  switch (runtime) {
    case "tauri":
      return "桌面原生应用 (Tauri v2)";
    case "pywebview":
      return "桌面原生窗口 (PyWebView)";
    case "pwa":
      return "独立桌面窗口 (PWA)";
    default:
      return "浏览器工作台 (可安装为独立窗口)";
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  const win = globals();
  if (win.__TAURI__?.opener?.openUrl) {
    await win.__TAURI__.opener.openUrl(url);
    return;
  }
  if (win.pywebview?.api?.open_external) {
    await win.pywebview.api.open_external(url);
    return;
  }
  if (typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export async function copyPlainText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below.
    }
  }
  if (typeof document === "undefined") return false;
  const el = document.createElement("textarea");
  el.value = text;
  el.style.position = "fixed";
  el.style.opacity = "0";
  document.body.appendChild(el);
  el.select();
  try {
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    document.body.removeChild(el);
    return false;
  }
}

type SyncListener = (event: StateSyncEvent) => void;
const syncListeners = new Set<SyncListener>();
let broadcastChannel: BroadcastChannel | null = null;
let tauriUnlisten: (() => void) | null = null;
let syncInitialized = false;
let syncReady: Promise<boolean> = Promise.resolve(false);
const pendingFsListenerPromises = new Set<Promise<void>>();

function trackFsListenerRegistration(reg: Promise<void>): void {
  const tracked = reg.finally(() => {
    pendingFsListenerPromises.delete(tracked);
  });
  pendingFsListenerPromises.add(tracked);
}

function dispatchSyncEvent(payload: unknown): void {
  if (!payload || typeof payload !== "object") return;
  const msg = payload as Partial<StateSyncEvent>;
  if (!msg.domain || msg.sourceWindowId === CURRENT_WINDOW_ID) return;
  const event: StateSyncEvent = {
    domain: msg.domain,
    sourceWindowId: String(msg.sourceWindowId || ""),
    entityId: typeof msg.entityId === "string" ? msg.entityId : undefined,
    ts: typeof msg.ts === "number" ? msg.ts : Date.now(),
  };
  for (const listener of syncListeners) {
    try {
      listener(event);
    } catch {
      // Isolate subscriber errors.
    }
  }
}

function ensureSyncTransport(): void {
  if (syncInitialized || typeof window === "undefined") return;
  syncInitialized = true;

  // Use a single transport per runtime (Tauri IPC events in desktop; BroadcastChannel in Web/PWA)
  // to guarantee each remote window receives exactly one sync notification per mutation.
  if (isTauriDesktop()) {
    const win = globals();
    if (win.__TAURI__?.event?.listen) {
      syncReady = win.__TAURI__.event
        .listen<StateSyncEvent>(TAURI_SYNC_EVENT, (ev) => {
          dispatchSyncEvent(ev.payload);
        })
        .then((unlisten) => {
          // The last component can unmount before listen() returns. A new
          // subscriber during that interval shares this pending registration.
          if (!syncListeners.size) {
            syncInitialized = false;
            unlisten();
            return false;
          }
          tauriUnlisten = unlisten;
          return true;
        })
        .catch((err) => {
          syncInitialized = false;
          console.debug("[KnowNexus][bridge] state-sync listener unavailable", err);
          return false;
        });
    } else {
      syncInitialized = false;
      syncReady = Promise.resolve(false);
    }
    return;
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      syncReady = Promise.resolve(true);
      broadcastChannel.onmessage = (ev: MessageEvent<unknown>) => {
        dispatchSyncEvent(ev.data);
      };
    } catch {
      broadcastChannel = null;
    }
  }
}

export function sanitizeDetachedRoute(route: string): string {
  const normalized = route.startsWith("/") ? route : `/${route}`;
  const qIndex = normalized.indexOf("?");
  const encodeUnsafe = (segment: string) =>
    segment.replace(
      /[^\x21-\x7E]|%(?![0-9A-Fa-f]{2})/g,
      (ch) => encodeURIComponent(ch),
    );
  if (qIndex < 0) {
    return encodeUnsafe(normalized);
  }
  const pathPart = encodeUnsafe(normalized.slice(0, qIndex));
  // URLSearchParams encodes spaces as `+`, which Rust's strict route allowlist rejects; normalize `+` to `%20`.
  const queryPart = encodeUnsafe(normalized.slice(qIndex + 1)).replace(/\+/g, "%20");
  return `${pathPart}?${queryPart}`;
}

export const desktopBridge = {
  get runtime(): DesktopRuntime {
    return detectDesktopRuntime();
  },

  windowId: CURRENT_WINDOW_ID,

  app: {
    async getPreferences(): Promise<AppPreferences> {
      if (!isTauriDesktop()) return { closeAction: "quit" };
      try {
        const prefs = await tauriInvoke<{
          closeAction?: unknown;
          customDataDir?: string | null;
          customBackupDir?: string | null;
          customLogDir?: string | null;
        }>("get_app_preferences");
        return {
          closeAction: prefs?.closeAction === "tray" ? "tray" : "quit",
          customDataDir: typeof prefs?.customDataDir === "string" ? prefs.customDataDir : null,
          customBackupDir: typeof prefs?.customBackupDir === "string" ? prefs.customBackupDir : null,
          customLogDir: typeof prefs?.customLogDir === "string" ? prefs.customLogDir : null,
        };
      } catch {
        return { closeAction: "quit" };
      }
    },

    async setStorageDirectories(input: {
      dataDir?: string | null;
      backupDir?: string | null;
      logDir?: string | null;
      migrateExisting?: boolean;
    }): Promise<StorageDirectoriesResult> {
      if (!isTauriDesktop()) {
        throw new Error("当前非桌面原生模式");
      }
      const res = await tauriInvoke<StorageDirectoriesResult>("set_storage_directories", {
        dataDir: input.dataDir === undefined ? null : (input.dataDir ?? ""),
        backupDir: input.backupDir === undefined ? null : (input.backupDir ?? ""),
        logDir: input.logDir === undefined ? null : (input.logDir ?? ""),
        migrateExisting: input.migrateExisting ?? true,
      });
      if (!res) {
        throw new Error("桌面壳未返回目录切换结果");
      }
      return res;
    },

    async setCloseAction(action: CloseAction): Promise<boolean> {
      if (!isTauriDesktop()) return false;
      try {
        await tauriInvoke("set_close_action", { action });
        return true;
      } catch {
        return false;
      }
    },

    async quit(): Promise<void> {
      if (!isTauriDesktop()) return;
      try {
        await tauriInvoke("quit_app");
      } catch {
        // Exit failures are surfaced by the caller where a visible action exists.
      }
    },

    async getAppInfo(): Promise<AppRuntimeInfo | null> {
      if (!isTauriDesktop()) return null;
      try {
        return await tauriInvoke<AppRuntimeInfo>("get_app_info");
      } catch {
        return null;
      }
    },

    async getShortcutStatuses(): Promise<GlobalShortcutStatus[]> {
      if (!isTauriDesktop()) return [];
      try {
        const res = await tauriInvoke<GlobalShortcutStatus[]>("get_shortcut_statuses");
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },

    async setQuickCaptureShortcut(shortcut: string): Promise<GlobalShortcutStatus> {
      if (!isTauriDesktop()) {
        throw new Error("仅桌面原生端支持修改系统级全局快捷键。");
      }
      const res = await tauriInvoke<GlobalShortcutStatus>("set_quick_capture_shortcut", { shortcut });
      if (!res) throw new Error("未收到快捷键注册响应。");
      return res;
    },

    async restoreBackup(backupId: string): Promise<void> {
      if (!isTauriDesktop()) {
        throw new Error("仅桌面原生端支持在线编排离线恢复，Web 模式请使用命令行恢复工具。");
      }
      await tauriInvoke("restore_backup", { backupId });
    },

    onBackupProgress(cb: (event: BackupProgressEvent) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      void win.__TAURI__.event
        .listen<BackupProgressEvent>("knownexus://backup-progress", (ev) => {
          if (ev.payload && typeof ev.payload.phase === "string") cb(ev.payload);
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] backup-progress listener unavailable", err);
        });
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },

    onRestoreFinished(cb: (event: RestoreFinishedEvent) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      void win.__TAURI__.event
        .listen<RestoreFinishedEvent>("knownexus://restore-finished", (ev) => {
          if (ev.payload && typeof ev.payload.ok === "boolean") cb(ev.payload);
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] restore-finished listener unavailable", err);
        });
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },
  },

  sidecar: {
    async getStatus(): Promise<SidecarStatus | null> {
      if (!isTauriDesktop()) return null;
      try {
        return await tauriInvoke<SidecarStatus>("get_sidecar_status");
      } catch {
        return null;
      }
    },

    async restart(): Promise<boolean> {
      if (!isTauriDesktop()) return false;
      try {
        await tauriInvoke("restart_sidecar");
        return true;
      } catch {
        return false;
      }
    },

    onStatus(cb: (status: SidecarStatus) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      void win.__TAURI__.event
        .listen<SidecarStatus>("knownexus://sidecar-status", (ev) => {
          const payload = ev.payload;
          if (payload && typeof payload.state === "string") cb(payload);
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] sidecar-status listener unavailable", err);
        });
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },
  },

  async init(): Promise<SidecarConnectionInfo> {
    if (isTauriDesktop()) {
      try {
        const conn = await tauriInvoke<{
          api_base_url?: string;
          apiBaseUrl?: string;
          auth_token?: string;
          authToken?: string;
          data_dir?: string | null;
          dataDir?: string | null;
        }>("get_sidecar_connection");
        if (conn) {
          return {
            apiBaseUrl: conn.apiBaseUrl ?? conn.api_base_url ?? "",
            authToken: conn.authToken ?? conn.auth_token ?? "",
            dataDir: conn.dataDir ?? conn.data_dir ?? null,
          };
        }
      } catch {
        // Fallback to relative origin when running frontend outside Tauri sidecar.
      }
    }
    return { apiBaseUrl: "", authToken: "", dataDir: null };
  },

  window: {
    async minimize(): Promise<void> {
      try {
        const current = globals().__TAURI__?.window?.getCurrentWindow?.();
        if (current?.minimize) await current.minimize();
      } catch {
        // Ignore window control errors outside interactive desktop contexts.
      }
    },

    async toggleMaximize(): Promise<void> {
      try {
        const current = globals().__TAURI__?.window?.getCurrentWindow?.();
        if (current?.toggleMaximize) await current.toggleMaximize();
      } catch {
        // Ignore window control errors outside interactive desktop contexts.
      }
    },

    async isMaximized(): Promise<boolean> {
      try {
        const current = globals().__TAURI__?.window?.getCurrentWindow?.();
        if (current?.isMaximized) return await current.isMaximized();
      } catch {
        // Fall through to false.
      }
      return false;
    },

    async close(): Promise<void> {
      try {
        const current = globals().__TAURI__?.window?.getCurrentWindow?.();
        if (current?.close) await current.close();
      } catch {
        // Ignore close errors.
      }
    },

    async startDragging(): Promise<void> {
      try {
        const current = globals().__TAURI__?.window?.getCurrentWindow?.();
        if (current?.startDragging) await current.startDragging();
      } catch {
        // Ignore drag errors.
      }
    },

    async setTitle(title: string): Promise<void> {
      if (!title || !isTauriDesktop()) return;
      try {
        const current = globals().__TAURI__?.window?.getCurrentWindow?.();
        if (current?.setTitle) await current.setTitle(title);
      } catch {
        // Window title is cosmetic; failures must not affect document loading.
      }
    },

    async setProgressBar(
      status: "none" | "normal" | "indeterminate" | "error" | "paused",
      progress?: number,
    ): Promise<void> {
      if (!isTauriDesktop()) return;
      try {
        await tauriInvoke("set_window_progress", {
          status,
          progress:
            typeof progress === "number" && Number.isFinite(progress)
              ? Math.max(0, Math.min(100, Math.round(progress)))
              : null,
        });
      } catch {
        // Native taskbar progress is progressive enhancement; ignore errors cleanly.
      }
    },

    async openDetached(
      route: string,
      title: string,
      opts?: { width?: number; height?: number; label?: string },
    ): Promise<boolean> {
      const cleanRoute = sanitizeDetachedRoute(route);
      if (isTauriDesktop()) {
        try {
          const creation = tauriInvoke("open_workspace_window", {
            route: cleanRoute,
            title,
            width: opts?.width ?? 1120,
            height: opts?.height ?? 760,
            label: opts?.label ?? null,
          });
          await Promise.race([
            creation,
            new Promise((_, reject) =>
              window.setTimeout(
                () => reject(new Error("独立窗口创建超时")),
                15_000,
              ),
            ),
          ]);
          return true;
        } catch {
          return false;
        }
      }
      if (typeof window !== "undefined") {
        const popup = window.open(`${window.location.pathname}#${cleanRoute}`, "_blank", "noopener");
        return Boolean(popup);
      }
      return false;
    },

    async focusMainWindow(route?: string): Promise<boolean> {
      if (!isTauriDesktop()) return false;
      try {
        const trimmed = route?.trim();
        const cleanRoute = trimmed ? sanitizeDetachedRoute(trimmed) : null;
        await tauriInvoke("focus_main_window", { route: cleanRoute });
        return true;
      } catch {
        return false;
      }
    },

    /** Listen for tray/menu navigation requests (e.g. open settings). */
    onNavigate(cb: (path: string) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      void win.__TAURI__.event
        .listen<string>("knownexus://navigate", (ev) => {
          if (typeof ev.payload === "string" && ev.payload.startsWith("/")) cb(ev.payload);
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] navigate listener unavailable", err);
        });
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },

    /** Listen for Rust-initiated close handshake so pending store writes flush before exit. */
    onPrepareClose(cb: (ev: PrepareCloseEvent) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      void win.__TAURI__.event
        .listen<Partial<PrepareCloseEvent> | string>("knownexus://prepare-close", (ev) => {
          const payload = ev.payload;
          if (typeof payload === "string" && payload.trim()) {
            cb({ label: payload.trim(), reason: "close" });
            return;
          }
          if (payload && typeof payload === "object" && typeof payload.label === "string") {
            cb({
              label: payload.label,
              reason: payload.reason === "quit" ? "quit" : "close",
            });
          }
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] prepare-close listener unavailable", err);
        });
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },

    async confirmCloseReady(label?: string): Promise<boolean> {
      if (!isTauriDesktop()) return false;
      try {
        await tauriInvoke("confirm_close_ready", { label: label ?? null });
        return true;
      } catch (err) {
        console.debug("[KnowNexus][bridge] confirm_close_ready failed", err);
        return false;
      }
    },

    async hideQuickCapture(): Promise<void> {
      if (isTauriDesktop()) {
        try {
          await tauriInvoke("hide_quick_capture");
        } catch {
          // Ignore quick-capture hide errors.
        }
        return;
      }
      if (typeof window !== "undefined" && window.history.length > 1) {
        window.history.back();
      }
    },

    emitStateSync(domain: SyncDomain, entityId?: string): void {
      const payload: StateSyncEvent = {
        domain,
        sourceWindowId: CURRENT_WINDOW_ID,
        entityId,
        ts: Date.now(),
      };
      if (isTauriDesktop()) {
        void tauriInvoke("emit_state_sync", {
          domain,
          sourceWindowId: CURRENT_WINDOW_ID,
          entityId: entityId ?? null,
        }).catch((err) => {
          console.debug("[KnowNexus][bridge] emit_state_sync unavailable", err);
        });
        return;
      }
      ensureSyncTransport();
      if (broadcastChannel) {
        try {
          broadcastChannel.postMessage(payload);
        } catch {
          // Ignore closed channel errors.
        }
      }
    },

    onStateSync(cb: SyncListener) {
      syncListeners.add(cb);
      ensureSyncTransport();
      const unsubscribe = () => {
        syncListeners.delete(cb);
        if (syncListeners.size === 0 && tauriUnlisten) {
          tauriUnlisten();
          tauriUnlisten = null;
          syncInitialized = false;
        }
      };
      return Object.assign(unsubscribe, { ready: syncReady });
    },
  },

  fs: {
    async pickFile(filters?: Array<{ name: string; extensions: string[] }>): Promise<string | null> {
      const win = globals();
      if (win.__TAURI__?.dialog?.open) {
        const picked = await win.__TAURI__.dialog.open({
          multiple: false,
          directory: false,
          ...(filters ? { filters } : {}),
        });
        return typeof picked === "string" ? picked : null;
      }
      if (win.pywebview?.api?.pick_file) {
        return win.pywebview.api.pick_file();
      }
      return null;
    },

    async pickDirectory(): Promise<string | null> {
      const win = globals();
      if (win.__TAURI__?.dialog?.open) {
        const picked = await win.__TAURI__.dialog.open({
          multiple: false,
          directory: true,
        });
        return typeof picked === "string" ? picked : null;
      }
      return null;
    },

    async revealInFileManager(path: string): Promise<boolean> {
      if (!isTauriDesktop() || !path) return false;
      try {
        await tauriInvoke("reveal_path_in_file_manager", { path });
        return true;
      } catch {
        return false;
      }
    },

    async saveExportFile(options: {
      defaultFilename: string;
      filterName: string;
      extensions: string[];
      blob: Blob;
    }): Promise<SaveExportResult> {
      const { defaultFilename, filterName, extensions, blob } = options;
      if (isTauriDesktop()) {
        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = "";
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
        }
        const dataBase64 = btoa(binary);
        const res = await tauriInvoke<{
          saved: boolean;
          cancelled: boolean;
          path: string | null;
        }>("save_export_file_with_dialog", {
          defaultFilename,
          filterName,
          extensions,
          dataBase64,
        });
        if (res) {
          return {
            saved: Boolean(res.saved),
            cancelled: Boolean(res.cancelled),
            path: res.path ?? null,
            filename: defaultFilename,
            usedNativeDialog: true,
          };
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = defaultFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      return {
        saved: true,
        cancelled: false,
        path: null,
        filename: defaultFilename,
        usedNativeDialog: false,
      };
    },

    async getRecentFiles(): Promise<RecentFileEntry[]> {
      if (!isTauriDesktop()) return [];
      try {
        const res = await tauriInvoke<RecentFileEntry[]>("get_recent_files");
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },

    async openRecentFile(path: string): Promise<boolean> {
      if (!isTauriDesktop() || !path) return false;
      try {
        await tauriInvoke("open_recent_file", { path });
        return true;
      } catch {
        return false;
      }
    },

    async drainPendingOpenEvents(): Promise<PendingOpenEvents> {
      if (!isTauriDesktop()) return { staged: [], deepLinks: [], errors: [] };
      try {
        if (pendingFsListenerPromises.size > 0) {
          await Promise.allSettled([...pendingFsListenerPromises]);
        }
        const res = await tauriInvoke<PendingOpenEvents>("drain_pending_open_events");
        return {
          staged: Array.isArray(res?.staged) ? res.staged : [],
          deepLinks: Array.isArray(res?.deepLinks) ? res.deepLinks : [],
          errors: Array.isArray(res?.errors) ? res.errors : [],
        };
      } catch {
        return { staged: [], deepLinks: [], errors: [] };
      }
    },

    onOpenStaged(cb: (ev: StagedFileEvent) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      const registration = win.__TAURI__.event
        .listen<StagedFileEvent>("knownexus://open-staged", (ev) => {
          if (ev.payload && typeof ev.payload.stagedId === "string") cb(ev.payload);
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] open-staged listener unavailable", err);
        });
      trackFsListenerRegistration(registration);
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },

    onOpenStagedError(cb: (ev: StagedFileErrorEvent) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      const registration = win.__TAURI__.event
        .listen<StagedFileErrorEvent>("knownexus://open-staged-error", (ev) => {
          if (ev.payload && typeof ev.payload.error === "string") cb(ev.payload);
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] open-staged-error listener unavailable", err);
        });
      trackFsListenerRegistration(registration);
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },

    onDeepLink(cb: (ev: DeepLinkEvent) => void): () => void {
      const win = globals();
      if (!isTauriDesktop() || !win.__TAURI__?.event?.listen) return () => {};
      let disposed = false;
      let unlisten: (() => void) | null = null;
      const registration = win.__TAURI__.event
        .listen<DeepLinkEvent>("knownexus://deep-link", (ev) => {
          if (ev.payload && typeof ev.payload.route === "string" && ev.payload.route.startsWith("/")) {
            cb(ev.payload);
          }
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        })
        .catch((err) => {
          console.debug("[KnowNexus][bridge] deep-link listener unavailable", err);
        });
      trackFsListenerRegistration(registration);
      return () => {
        disposed = true;
        if (unlisten) {
          unlisten();
          unlisten = null;
        }
      };
    },
  },
};
