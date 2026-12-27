import type { QueryClient } from "@tanstack/react-query";

// Review, merge and undo all change the snapshot token. The inspector's
// token-scoped children reload from the new snapshot, never the consumed one.
export function refreshGalaxyViews(client: QueryClient) {
  const keys = ["galaxy", "conceptDetail", "graphs", "graph", "conceptReviews", "conceptReviewDetail",
    "libraryOverview", "weeklyReport", "achievements", "askScopePreview"];
  return Promise.all(keys.map((key) =>
    client.invalidateQueries({ queryKey: [key] }, { throwOnError: true })));
}
