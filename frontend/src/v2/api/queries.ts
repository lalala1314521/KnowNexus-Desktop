import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import type { ConceptAlignmentReviewState } from "../../types";

export const queryKeys = {
  sources: (includeArchived = false) => ["sources", { includeArchived }] as const,
  source: (id: string) => ["source", id] as const,
  sourceContent: (sourceId: string, versionId: string) => ["sourceContent", sourceId, versionId] as const,
  sourceIndex: (sourceId: string, versionId: string) => ["sourceIndex", sourceId, versionId] as const,
  graphs: (includeArchived = false) => ["graphs", { includeArchived }] as const,
  graph: (id: string) => ["graph", id] as const,
  conceptReviews: (graphId?: string, state?: ConceptAlignmentReviewState) =>
    ["conceptReviews", { graphId: graphId ?? "all", state: state ?? "all" }] as const,
  conceptReviewDetail: (reviewId: string | null) => ["conceptReviewDetail", reviewId] as const,
  galaxy: () => ["galaxy"] as const,
  conceptDetail: (conceptId: string | null) => ["conceptDetail", conceptId] as const,
  models: () => ["models"] as const,
  weeklyReport: () => ["weeklyReport"] as const,
  achievements: () => ["achievements"] as const,
  reviewBrief: () => ["reviewBrief"] as const,
  askScopePreview: () => ["askScopePreview"] as const,
};

export function useSourcesQuery(includeArchived = false) {
  return useQuery({
    queryKey: queryKeys.sources(includeArchived),
    queryFn: ({ signal }) => api.sources("", 1000, includeArchived, signal),
    staleTime: 30_000,
  });
}

export function useSourceDetailQuery(sourceId: string) {
  return useQuery({
    queryKey: queryKeys.source(sourceId),
    queryFn: () => api.source(sourceId),
    enabled: Boolean(sourceId),
    staleTime: 30_000,
  });
}

export function useSourceContentQuery(sourceId: string, versionId: string) {
  return useQuery({
    queryKey: queryKeys.sourceContent(sourceId, versionId),
    queryFn: ({ signal }) => api.sourceContent(sourceId, versionId, signal),
    enabled: Boolean(sourceId && versionId),
    staleTime: 60_000,
  });
}

export function useSourceIndexQuery(sourceId: string, versionId: string) {
  return useQuery({
    queryKey: queryKeys.sourceIndex(sourceId, versionId),
    queryFn: () => api.sourceIndexStatus(sourceId, versionId),
    enabled: Boolean(sourceId && versionId),
    staleTime: 20_000,
  });
}

export function useGraphsQuery(includeArchived = false) {
  return useQuery({
    queryKey: queryKeys.graphs(includeArchived),
    queryFn: ({ signal }) => api.graphs(includeArchived, signal),
    staleTime: 30_000,
  });
}

export function useGraphDetailQuery(graphId: string | null) {
  return useQuery({
    queryKey: queryKeys.graph(graphId ?? ""),
    queryFn: () => api.graph(graphId!),
    enabled: Boolean(graphId),
    staleTime: 20_000,
  });
}

export function useModelsQuery() {
  return useQuery({
    queryKey: queryKeys.models(),
    queryFn: () => api.modelProfiles(),
    staleTime: 30_000,
  });
}

export function useWeeklyReportQuery() {
  return useQuery({
    queryKey: queryKeys.weeklyReport(),
    queryFn: () => api.weeklyReport(),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useAchievementsQuery() {
  return useQuery({
    queryKey: queryKeys.achievements(),
    queryFn: () => api.achievements(),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useGalaxyQuery() {
  return useQuery({
    queryKey: queryKeys.galaxy(),
    queryFn: ({ signal }) => api.galaxy(signal),
    staleTime: 30_000,
  });
}

export function useConceptDetailQuery(conceptId: string | null) {
  return useQuery({
    queryKey: queryKeys.conceptDetail(conceptId),
    queryFn: ({ signal }) => api.concept(conceptId!, signal),
    enabled: Boolean(conceptId),
    staleTime: 30_000,
  });
}

export function useConceptAlignmentReviewsQuery(graphId?: string, state?: ConceptAlignmentReviewState) {
  return useQuery({
    queryKey: queryKeys.conceptReviews(graphId, state),
    queryFn: ({ signal }) => api.conceptAlignmentReviews({ graphId, state, limit: 50 }, signal),
    staleTime: 20_000,
    retry: 1,
  });
}

export function useConceptAlignmentReviewDetailQuery(reviewId: string | null) {
  return useQuery({
    queryKey: queryKeys.conceptReviewDetail(reviewId),
    queryFn: ({ signal }) => api.conceptAlignmentReview(reviewId!, signal),
    enabled: Boolean(reviewId),
    staleTime: 0,
  });
}

export function useReviewBriefQuery() {
  return useQuery({
    queryKey: queryKeys.reviewBrief(),
    queryFn: () => api.reviewBrief(),
    staleTime: 30_000,
  });
}

export function useAskScopePreviewQuery() {
  return useQuery({
    queryKey: queryKeys.askScopePreview(),
    queryFn: () => api.askScopePreview(),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useInvalidateWorkspace() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["sources"] });
    void qc.invalidateQueries({ queryKey: ["graphs"] });
    void qc.invalidateQueries({ queryKey: ["galaxy"] });
    void qc.invalidateQueries({ queryKey: ["conceptReviews"] });
    void qc.invalidateQueries({ queryKey: ["weeklyReport"] });
    void qc.invalidateQueries({ queryKey: ["achievements"] });
    void qc.invalidateQueries({ queryKey: ["askScopePreview"] });
    void qc.invalidateQueries({ queryKey: ["reviewBrief"] });
  };
}
