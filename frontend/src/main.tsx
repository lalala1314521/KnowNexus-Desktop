import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { configureApiConnection } from "./api";
import App from "./v2/entry";
import { isBootSplashPreviewMode, mountBootSplash } from "./v2/lib/bootSplash";
import { desktopBridge, isDetachedWindow, isTauriDesktop } from "./v2/lib/desktopBridge";
import { LAST_ROUTE_KEY, resolveInitialRoute } from "./v2/lib/lastRoute";

declare global {
  interface Window {
    __KN_DETACHED_ROUTE__?: unknown;
  }
}

// Detached windows pass their target route through an initialization script
// instead of embedding a fragment in WebviewUrl::App (which resolves to
// about:blank). Apply it before HashRouter mounts, and never read LAST_ROUTE_KEY
// when opening a detached window.
const rawDetachedRoute = window.__KN_DETACHED_ROUTE__;
const detachedRoute = typeof rawDetachedRoute === "string" ? rawDetachedRoute.trim() : "";
if (detachedRoute.length > 0) {
  const normalizedDetached = detachedRoute.startsWith("/") ? detachedRoute : `/${detachedRoute}`;
  window.location.hash = `#${normalizedDetached}`;
} else if (!isDetachedWindow()) {
  try {
    const restored = resolveInitialRoute(
      window.localStorage.getItem(LAST_ROUTE_KEY),
      window.location.hash,
    );
    if (restored) window.location.hash = `#${restored}`;
  } catch {
    // Restricted storage: start from the default route.
  }
}

const splashPreview = isBootSplashPreviewMode();
const isQuickCaptureRoute =
  typeof window !== "undefined" && window.location.hash.startsWith("#/quick-capture");
const shouldShowBootSplash = splashPreview || (isTauriDesktop() && !isDetachedWindow() && !isQuickCaptureRoute);
const dismissBootSplash = shouldShowBootSplash
  ? mountBootSplash({ preview: splashPreview })
  : () => {};

async function bootstrap() {
  // The splash is already interactive while Sidecar starts. No editor exists
  // yet, so close/quit can be acknowledged without waiting for its handshake.
  const stopBootListener = desktopBridge.window.onPrepareClose(({ requestId, reason }) => {
    void desktopBridge.window.confirmCloseReady(requestId, reason === "quit" || reason === "close");
  });
  const connection = await desktopBridge.init();
  stopBootListener();
  if (connection.apiBaseUrl || connection.authToken) {
    configureApiConnection({
      apiBaseUrl: connection.apiBaseUrl,
      authToken: connection.authToken,
    });
  }

  if (
    import.meta.env.PROD &&
    !isTauriDesktop() &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator
  ) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/static/app/sw.js", { scope: "/static/app/" }).catch(() => {
        // Service worker registration is an optional progressive desktop enhancement.
      });
    });
  }

  void import("./v2/lib/workspaceHydrator").then((mod) => mod.initWorkspaceHydration());

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  );

  if (!splashPreview) {
    window.requestAnimationFrame(() => {
      window.setTimeout(dismissBootSplash, 140);
    });
  }
}

void bootstrap();
