import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiHttpError, api } from "../../api";
import type { ConceptAlignmentReviewState } from "../../types";
import { nextTrashOffset } from "../lib/trashUtils";

function shouldRetrySourceRead(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiHttpError && (error.status === 404 || error.status === 410)) {
    return false;
  }
  return failureCount < 2;
}

export const LIBRARY_PAGE_SIZE = 100;

export type LibraryFilterParams = {
  q?: string;
  type?: string;
  spaceId?: string;
  tag?: string;
  includeArchived?: boolean;
  archivedOnly?: boolean;
};

export const queryKeys = {
  sources: (includeArchived = false, limit = 100) => ["sources", { includeArchived, limit }] as const,
  libraryPage: (filters: LibraryFilterParams) => ["sources", "page", filters] as const,
  libraryOverview: () => ["libraryOverview"] as const,
  source: (id: string) => ["source", id] as const,
  sourceContent: (sourceId: string, versionId: string) => ["sourceContent", sourceId, versionId] as const,
  sourceIndex: (sourceId: string, versionId: string) => ["sourceIndex", sourceId, versionId] as const,
  relatedSources: (sourceId: string) => ["relatedSources", sourceId] as const,
  graphs: (includeArchived = false) => ["graphs", { includeArchived }] as const,
  archivedGraphs: () => ["graphs", "archived"] as const,
  graph: (id: string) => ["graph", id] as const,
  conceptReviews: (graphId?: string, state?: ConceptAlignmentReviewState) =>
    ["conceptReviews", { graphId: graphId ?? "all", state: state ?? "all" }] as const,
  conceptReviewDetail: (reviewId: string | null) => ["conceptReviewDetail", reviewId] as const,
  galaxy: () => ["galaxy"] as const,
  conceptDetail: (conceptId: string | null) => ["conceptDetail", conceptId] as const,
  models: () => ["models"] as const,
  weeklyReport: () => ["weeklyReport"] as const,
  achievements: () => ["achievements"] as const,
  askScopePreview: () => ["askScopePreview"] as const,
  trash: () => ["trash"] as const,
};

export function useSourcesQuery(includeArchived = false, limit = 100) {
  return useQuery({
    queryKey: queryKeys.sources(includeArchived, limit),
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) => api.sources("", limit, includeArchived, signal),
    staleTime: 30_000,
  });
}

export function useLibraryPageQuery(filters: LibraryFilterParams) {
  return useInfiniteQuery({
    queryKey: queryKeys.libraryPage(filters),
    refetchOnWindowFocus: "always",
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.sourcesPage(
        {
          q: filters.q,
          type: filters.type,
          spaceId: filters.spaceId,
          tag: filters.tag,
          includeArchived: filters.includeArchived,
          archivedOnly: filters.archivedOnly,
          limit: LIBRARY_PAGE_SIZE,
          offset: pageParam,
        },
        signal,
      ),
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < LIBRARY_PAGE_SIZE) return undefined;
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    staleTime: 30_000,
  });
}

export function useLibraryOverviewQuery() {
  return useQuery({
    queryKey: queryKeys.libraryOverview(),
    queryFn: ({ signal }) => api.libraryOverview(signal),
    staleTime: 20_000,
  });
}

export function useSourceDetailQuery(sourceId: string) {
  return useQuery({
    queryKey: queryKeys.source(sourceId),
    refetchOnWindowFocus: "always",
    queryFn: () => api.source(sourceId),
    enabled: Boolean(sourceId),
    retry: shouldRetrySourceRead,
    staleTime: 30_000,
  });
}

export function useSourceContentQuery(sourceId: string, versionId: string) {
  return useQuery({
    queryKey: queryKeys.sourceContent(sourceId, versionId),
    queryFn: ({ signal }) => api.sourceContent(sourceId, versionId, signal),
    enabled: Boolean(sourceId && versionId),
    retry: shouldRetrySourceRead,
    staleTime: 60_000,
  });
}

export function useSourceIndexQuery(sourceId: string, versionId: string) {
  return useQuery({
    queryKey: queryKeys.sourceIndex(sourceId, versionId),
    refetchOnWindowFocus: "always",
    queryFn: () => api.sourceIndexStatus(sourceId, versionId),
    enabled: Boolean(sourceId && versionId),
    staleTime: 20_000,
  });
}

export function useRelatedSourcesQuery(sourceId: string | null) {
  return useQuery({
    queryKey: queryKeys.relatedSources(sourceId ?? ""),
    queryFn: ({ signal }) => api.relatedSources(sourceId!, 6, signal),
    enabled: Boolean(sourceId),
    staleTime: 60_000,
  });
}

export function useGraphsQuery(includeArchived = false) {
  return useQuery({
    queryKey: queryKeys.graphs(includeArchived),
    queryFn: ({ signal }) => api.graphs(includeArchived, signal),
    staleTime: 30_000,
  });
}

export function useArchivedGraphsQuery(enabled: boolean) {
  const limit = 50;
  return useInfiniteQuery({
    queryKey: queryKeys.archivedGraphs(),
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.archivedGraphs(pageParam, limit, signal),
    getNextPageParam: (page, _pages, offset) => page.length === limit ? offset + page.length : undefined,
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

export function useAskScopePreviewQuery() {
  return useQuery({
    queryKey: queryKeys.askScopePreview(),
    queryFn: () => api.askScopePreview(),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useTrashQuery() {
  return useInfiniteQuery({
    queryKey: queryKeys.trash(),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.trash(200, pageParam, signal),
    getNextPageParam: (page, _pages, offset) => nextTrashOffset(page, offset),
    staleTime: 10_000,
    retry: 1,
  });
}

export function useInvalidateWorkspace() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["sources"] });
    void qc.invalidateQueries({ queryKey: ["libraryOverview"] });
    void qc.invalidateQueries({ queryKey: ["graphs"] });
    void qc.invalidateQueries({ queryKey: ["galaxy"] });
    void qc.invalidateQueries({ queryKey: ["graph"] });
    void qc.invalidateQueries({ queryKey: ["conceptDetail"] });
    void qc.invalidateQueries({ queryKey: ["conceptReviews"] });
    void qc.invalidateQueries({ queryKey: ["weeklyReport"] });
    void qc.invalidateQueries({ queryKey: ["achievements"] });
    void qc.invalidateQueries({ queryKey: ["askScopePreview"] });
    void qc.invalidateQueries({ queryKey: ["trash"] });
  };
}
