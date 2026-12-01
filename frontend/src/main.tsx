import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { configureApiConnection } from "./api";
import App from "./v2/entry";
import { desktopBridge, isTauriDesktop } from "./v2/lib/desktopBridge";

async function bootstrap() {
  const connection = await desktopBridge.init();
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
}

void bootstrap();
