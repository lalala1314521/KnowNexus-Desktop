import { useEffect, useState } from "react";
import { desktopBridge, type SidecarStatus } from "../lib/desktopBridge";

/**
 * Tracks the native Sidecar lifecycle so the UI can show a visible, actionable
 * state instead of silently failing every database-backed page.
 */
export function useSidecarStatus(): SidecarStatus | null {
  const [status, setStatus] = useState<SidecarStatus | null>(null);

  useEffect(() => {
    let alive = true;
    const apply = (next: SidecarStatus | null) => {
      if (alive && next) setStatus(next);
    };

    void desktopBridge.sidecar.getStatus().then(apply);
    const unsubscribe = desktopBridge.sidecar.onStatus(apply);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void desktopBridge.sidecar.getStatus().then(apply);
    }, 15_000);

    return () => {
      alive = false;
      unsubscribe();
      window.clearInterval(timer);
    };
  }, []);

  return status;
}
