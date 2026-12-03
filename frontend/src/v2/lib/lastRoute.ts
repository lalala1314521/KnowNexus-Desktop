export const LAST_ROUTE_KEY = "nexus-v2:last-route";

const RESTORABLE_ROUTE_PREFIXES = [
  "/search",
  "/sources",
  "/notes",
  "/ask",
  "/knowledge",
  "/galaxy",
  "/report",
  "/settings",
  "/trash",
];

function isRestorableRoute(route: string): boolean {
  if (route === "/" || route.startsWith("/?")) return true;
  return RESTORABLE_ROUTE_PREFIXES.some(
    (prefix) =>
      route === prefix ||
      route.startsWith(`${prefix}?`) ||
      route.startsWith(`${prefix}/`),
  );
}

/**
 * Decide whether the current route should be persisted for cold-start restoration.
 * Detached windows and non-restorable routes (such as `/quick-capture` and `/materials`)
 * must never overwrite the main window's startup route.
 */
export function shouldPersistLastRoute(route: string, isDetached: boolean): boolean {
  if (isDetached) return false;
  const trimmed = (route || "").trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  return isRestorableRoute(trimmed);
}

/**
 * Decide whether the last visited route should be restored on a cold start.
 * Quick capture, legacy redirects, and removed routes must never become the
 * startup route, and an explicit hash (detached windows, deep links) always wins.
 */
export function resolveInitialRoute(
  saved: string | null,
  currentHash: string,
): string | null {
  if (currentHash && currentHash !== "#" && currentHash !== "#/") return null;
  const route = (saved || "").trim();
  if (!route.startsWith("/") || route.startsWith("//")) return null;
  if (!isRestorableRoute(route)) return null;
  return route;
}
