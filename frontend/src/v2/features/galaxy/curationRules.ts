import type {
  ConceptLinkSourceEvidence, GalaxyMergePair, GalaxyMergePreview, GalaxyReviewStatus, SearchSnippet,
} from "../../../types";

export function evidenceLocator(item: ConceptLinkSourceEvidence): SearchSnippet | null {
  if (item.locator_status !== "exact" || !item.source_id || !item.source_version_id || !item.chunk_id ||
      !item.quote || !Number.isSafeInteger(item.start) || !Number.isSafeInteger(item.end) ||
      item.start < 0 || item.end <= item.start) return null;
  return {
    source_id: item.source_id, version_id: item.source_version_id, chunk_id: item.chunk_id,
    start: item.start, end: item.end, text: item.quote, ranges: [],
  };
}

export function canApplyMerge(pair: GalaxyMergePair, plan: GalaxyMergePreview): boolean {
  return Boolean(pair.snapshot_token && pair.winner_id && pair.loser_id && pair.winner_id !== pair.loser_id &&
    plan.ready && !plan.effects.link_collisions.length && plan.winner.id === pair.winner_id &&
    plan.loser.id === pair.loser_id && /^[0-9a-f]{64}$/.test(plan.preview_token));
}

export function reviewStatus(value: unknown): GalaxyReviewStatus | null {
  return value === "confirmed" || value === "pending" || value === "rejected" ? value : null;
}

export const reviewActions: Record<GalaxyReviewStatus, readonly GalaxyReviewStatus[]> = {
  pending: ["confirmed", "rejected"], confirmed: ["pending", "rejected"], rejected: ["pending"],
};

export const reviewLabels = { all: "全部", pending: "待审核", confirmed: "已确认", rejected: "已拒绝" };
export const actionLabels = { pending: "恢复待审", confirmed: "确认关系", rejected: "拒绝关系" };
