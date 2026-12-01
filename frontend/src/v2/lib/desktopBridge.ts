/**
 * Desktop runtime abstraction layer (Web / PWA standalone / PyWebView / Tauri v2).
 * Keeps UI components completely decoupled from native window/IPC/filesystem APIs
 * while avoiding heavy third-party JS SDK imports in the first-load entry bundle.
 */

export type DesktopRuntime = "web" | "pwa" | "pywebview" | "tauri";

export type SyncDomain = "notes" | "boards" | "spaces" | "layouts" | "ask" | "sources" | "all";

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

interface TauriCurrentWindowApi {
  minimize?: () => Promise<void>;
  toggleMaximize?: () => Promise<void>;
  isMaximized?: () => Promise<boolean>;
  close?: () => Promise<void>;
  hide?: () => Promise<void>;
  startDragging?: () => Promise<void>;
  setFocus?: () => Promise<void>;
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
      void win.__TAURI__.event
        .listen<StateSyncEvent>(TAURI_SYNC_EVENT, (ev) => {
          dispatchSyncEvent(ev.payload);
        })
        .then((unlisten) => {
          tauriUnlisten = unlisten;
        })
        .catch(() => {
          // Non-fatal if event plugin is not active in test contexts.
        });
    }
    return;
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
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

    async openDetached(
      route: string,
      title: string,
      opts?: { width?: number; height?: number; label?: string },
    ): Promise<boolean> {
      const cleanRoute = sanitizeDetachedRoute(route);
      if (isTauriDesktop()) {
        try {
          await tauriInvoke("open_workspace_window", {
            route: cleanRoute,
            title,
            width: opts?.width ?? 1120,
            height: opts?.height ?? 760,
            label: opts?.label ?? null,
          });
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
        }).catch(() => {
          // Non-fatal in environments without custom event handler.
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

    onStateSync(cb: SyncListener): () => void {
      ensureSyncTransport();
      syncListeners.add(cb);
      return () => {
        syncListeners.delete(cb);
        if (syncListeners.size === 0 && tauriUnlisten) {
          tauriUnlisten();
          tauriUnlisten = null;
          syncInitialized = false;
        }
      };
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
  },
};
