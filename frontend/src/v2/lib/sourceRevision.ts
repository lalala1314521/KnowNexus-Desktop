import type { SourceDetail, SourceIndexStatus } from "../../types";

/** An explicit citation or an open editor always wins over a background refresh. */
export function resolveReaderVersion(
  source: SourceDetail | undefined,
  requestedId?: string,
  editBaseId?: string,
) {
  return editBaseId || requestedId || source?.current_version_id || source?.versions[0]?.id || "";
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
  return {
    label: retained ? "沿用同版索引" : semantic ? "索引可用" : "全文可检索",
    description: [
      retained ? "本次重建尚未成功，继续使用此版本已验证的索引。" : "全文检索已可用。",
      semantic ? "语义检索已可用。" : "语义检索暂不可用。",
    ].join(""),
    complete: !retained && semantic,
  };
}
