/**
 * Pure route contract helpers (zero React / DOM dependencies) serving as the
 * single source of truth for Knowledge Board queries, legacy route normalization,
 * breadcrumbs, and safe history-stack back resolution.
 */

export type BreadcrumbSegment = {
  label: string;
  to?: string;
};

/** Open the board saved in the receipt, even after the first graph is generated. */
export function actionBoardHref(target: {
  graph_id: string | null; source_id: string | null; source_version_id: string | null;
}): string | null {
  const { graph_id: graph, source_id: source, source_version_id: version } = target;
  if (!graph) return null;
  if (!graph.startsWith("source-board:")) return buildKnowledgeHref({ graph });
  if (!source || !version || graph !== `source-board:${source}`) return null;
  return `/sources/${encodeURIComponent(source)}?${new URLSearchParams({ version_id: version, board_id: graph })}`;
}

export type KnowledgeViewMode = "graph" | "outline";

export type KnowledgeRouteQuery = {
  graph?: string;
  focus?: string;
  view?: KnowledgeViewMode;
};

/**
 * Build a canonical `/knowledge` href with optional `graph`, `focus`, and `view` params.
 * Default view (`"graph"`) is omitted to keep URLs concise.
 */
export function buildKnowledgeHref(query: KnowledgeRouteQuery = {}): string {
  const params = new URLSearchParams();
  const graph = query.graph?.trim();
  const focus = query.focus?.trim();
  if (graph) params.set("graph", graph);
  if (focus) params.set("focus", focus);
  if (query.view === "outline") params.set("view", "outline");
  const suffix = params.toString();
  return suffix ? `/knowledge?${suffix}` : "/knowledge";
}

/**
 * Read the focused node ID from `/knowledge` query params.
 * Prefers canonical `focus` while remaining backward-compatible with legacy `node`.
 */
export function readKnowledgeFocusParam(params: URLSearchParams): string | null {
  const focus = params.get("focus")?.trim();
  if (focus) return focus;
  const legacyNode = params.get("node")?.trim();
  return legacyNode || null;
}

/**
 * Read the active view mode for `/knowledge`.
 * Only explicit `"outline"` activates outline view; all other values default to `"graph"`.
 */
export function readKnowledgeViewParam(params: URLSearchParams): KnowledgeViewMode {
  return params.get("view")?.trim() === "outline" ? "outline" : "graph";
}

/**
 * Normalize deprecated route patterns into their canonical targets:
 * - `/sources?space=notes` -> `/notes` (preserving any extra params)
 * - `/knowledge?...&node=X` (without non-empty `focus`) -> `/knowledge?...&focus=X`
 * Returns `null` when no normalization is needed.
 */
export function normalizeLegacyLocation(pathname: string, search: string): string | null {
  const cleanPath = pathname.trim();
  const params = new URLSearchParams(search);

  if (cleanPath === "/sources") {
    if (params.get("space")?.trim().toLowerCase() === "notes") {
      params.delete("space");
      const suffix = params.toString();
      return suffix ? `/notes?${suffix}` : "/notes";
    }
    return null;
  }

  if (cleanPath === "/knowledge") {
    const focus = params.get("focus")?.trim();
    const legacyNode = params.get("node")?.trim();
    if (!focus && legacyNode) {
      params.delete("node");
      params.set("focus", legacyNode);
      return `/knowledge?${params.toString()}`;
    }
    return null;
  }

  return null;
}

/**
 * Determine whether a "back" control should pop browser history or fall back to an explicit route.
 * Returns `"back"` when the router history stack index is > 0; otherwise returns `fallbackTo`.
 */
export function resolveSafeBackTarget(
  historyIndex: number,
  fallbackTo: string,
): "back" | string {
  if (Number.isFinite(historyIndex) && historyIndex > 0) {
    return "back";
  }
  return fallbackTo || "/";
}
