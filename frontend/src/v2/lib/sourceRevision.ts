import type { SourceDetail, SourceIndexStatus, SourceVersion } from "../../types";

/** An explicit citation or an open editor always wins over a background refresh. */
export function resolveReaderVersion(
  source: SourceDetail | undefined,
  requestedId?: string,
  editBaseId?: string,
) {
  return editBaseId || requestedId || source?.current_version_id || source?.versions[0]?.id || "";
}

export type ReaderVersionState = {
  effectiveVersionId: string;
  latestVersionId: string;
  requestedVersionId: string;
  requestedMissing: boolean;
  isHistorical: boolean;
  activeVersion?: SourceVersion;
  latestVersion?: SourceVersion;
};

/**
 * Resolve reader version metadata while distinguishing:
 * 1) Current latest version
 * 2) Explicit valid historical version (read-only)
 * 3) Missing/unavailable requested citation version (explicit fallback to available version)
 */
export function inspectReaderVersionState(
  source: SourceDetail | undefined,
  requestedId?: string,
  editBaseId?: string,
): ReaderVersionState {
  const cleanRequested = (requestedId ?? "").trim();
  const cleanEditBase = (editBaseId ?? "").trim();
  const versions = source?.versions ?? [];
  const latestVersionId = source?.current_version_id || versions[0]?.id || "";
  const latestVersion = versions.find((item) => item.id === latestVersionId);

  if (cleanEditBase) {
    const activeVersion = versions.find((item) => item.id === cleanEditBase);
    return {
      effectiveVersionId: cleanEditBase,
      latestVersionId,
      requestedVersionId: cleanRequested,
      requestedMissing: false,
      isHistorical: Boolean(latestVersionId && cleanEditBase !== latestVersionId),
      activeVersion,
      latestVersion,
    };
  }

  if (!source) {
    const effectiveVersionId = resolveReaderVersion(source, cleanRequested || undefined);
    return {
      effectiveVersionId,
      latestVersionId: "",
      requestedVersionId: cleanRequested,
      requestedMissing: false,
      isHistorical: false,
    };
  }

  if (cleanRequested) {
    const matched = versions.find((item) => item.id === cleanRequested);
    if (matched) {
      return {
        effectiveVersionId: matched.id,
        latestVersionId,
        requestedVersionId: cleanRequested,
        requestedMissing: false,
        isHistorical: Boolean(latestVersionId && matched.id !== latestVersionId),
        activeVersion: matched,
        latestVersion,
      };
    }
    if (latestVersionId) {
      return {
        effectiveVersionId: latestVersionId,
        latestVersionId,
        requestedVersionId: cleanRequested,
        requestedMissing: true,
        isHistorical: false,
        activeVersion: latestVersion,
        latestVersion,
      };
    }
  }

  return {
    effectiveVersionId: latestVersionId,
    latestVersionId,
    requestedVersionId: cleanRequested,
    requestedMissing: false,
    isHistorical: false,
    activeVersion: latestVersion,
    latestVersion,
  };
}

export function readerIndexState(state: SourceIndexStatus) {
  if (!state.active_matches_current || state.parse_status && state.parse_status !== "ready") {
    const pending = state.status === "building" || state.status === "pending";
    return {
      label: pending ? "索引待完成" : "索引需重建",
      description: pending
        ? "正文可阅读，全文索引尚未完成。稍后可点击索引状态重试。"
        : "正文可阅读，全文检索暂不可用。点击索引状态可重建。",
      complete: false,
    };
  }
  const semantic = state.semantic_available === true;
  const retained = state.status !== "ready";
  if (!semantic && state.semantic_status === "needs_rebuild") {
    return {
      label: "语义索引需重建",
      description: "全文检索仍可用。当前模型与已存向量不匹配，需为此版本重建语义索引。",
      complete: false,
    };
  }
  if (!semantic && state.semantic_status === "pending") {
    return {
      label: "全文可检索",
      description: "全文检索已可用。语义索引尚待核验，首次使用本地向量模型后可再查看。",
      complete: false,
    };
  }
  return {
    label: retained ? "沿用同版索引" : semantic ? "索引可用" : "全文可检索",
    description: [
      retained ? "本次重建尚未成功，继续使用此版本已验证的索引。" : "全文检索已可用。",
      semantic ? "语义检索已可用。" : "语义检索暂不可用。",
    ].join(""),
    complete: !retained && semantic,
  };
}
