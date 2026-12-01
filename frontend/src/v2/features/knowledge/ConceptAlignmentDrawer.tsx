import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  GitMerge,
  Loader2,
  PlusCircle,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { api, MutationOutcomeUnknownError } from "../../../api";
import type { ConceptAlignmentReviewState } from "../../../types";
import {
  queryKeys,
  useConceptAlignmentReviewDetailQuery,
  useConceptAlignmentReviewsQuery,
} from "../../api/queries";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { cn } from "../../lib/cn";
import { errorMessage } from "../../lib/format";
import { useUiStore } from "../../stores/uiStore";

const STATE_LABELS: Record<ConceptAlignmentReviewState, string> = {
  pending: "待处理",
  needs_refresh: "需刷新",
  confirmed: "已确认",
  rejected: "已拒绝",
  superseded: "已过期",
};

function stateVariant(state: ConceptAlignmentReviewState): "warning" | "success" | "danger" | "neutral" {
  if (state === "pending" || state === "needs_refresh") return "warning";
  if (state === "confirmed") return "success";
  if (state === "rejected") return "danger";
  return "neutral";
}

export function ConceptAlignmentDrawer({
  open,
  onOpenChange,
  graphId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  graphId?: string;
}) {
  const qc = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [scopeAll, setScopeAll] = useState(false);
  const [onlyPending, setOnlyPending] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chosenCandidateId, setChosenCandidateId] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [unknownNotice, setUnknownNotice] = useState("");

  const effectiveGraphId = scopeAll ? undefined : graphId;
  const effectiveState: ConceptAlignmentReviewState | undefined = onlyPending ? "pending" : undefined;

  const { data: page, isLoading, isError, error, refetch } = useConceptAlignmentReviewsQuery(
    effectiveGraphId,
    effectiveState,
  );
  const items = page?.items ?? [];
  const activeReviewId =
    selectedId && items.some((i) => i.review_id === selectedId) ? selectedId : (items[0]?.review_id ?? null);

  const {
    data: detail,
    isLoading: detailLoading,
    refetch: refetchDetail,
  } = useConceptAlignmentReviewDetailQuery(open ? activeReviewId : null);

  const refreshAll = async () => {
    setActionError("");
    setUnknownNotice("");
    await qc.invalidateQueries({ queryKey: ["conceptReviews"] });
    await qc.invalidateQueries({ queryKey: ["conceptReviewDetail"] });
    if (graphId) await qc.invalidateQueries({ queryKey: queryKeys.graph(graphId) });
    await refetch();
    if (activeReviewId) await refetchDetail();
  };

  const handleResolve = async (action: "confirm" | "create" | "reject") => {
    if (!detail) return;
    setActionError("");
    setUnknownNotice("");

    const token = action === "create" ? detail.create_preview_token : detail.preview_token;
    if (!token) {
      setActionError("当前预览令牌不可用，请刷新后重试。");
      return;
    }

    const candidateId =
      action === "confirm"
        ? chosenCandidateId || detail.candidates.find((c) => c.available)?.concept_id || null
        : null;

    if (action === "confirm" && !candidateId) {
      setActionError("请先选择一个要合并的目标概念。");
      return;
    }

    setResolving(true);
    try {
      await api.resolveConceptAlignmentReview(detail.review_id, {
        action,
        ...(action === "confirm" ? { candidate_concept_id: candidateId } : {}),
        preview_token: token,
      });
      pushToast({
        kind: "success",
        title:
          action === "confirm"
            ? "已确认概念合并"
            : action === "create"
              ? "已创建独立概念"
              : "已拒绝该概念对齐建议",
      });
      setChosenCandidateId(null);
      await refreshAll();
    } catch (err) {
      if (err instanceof MutationOutcomeUnknownError) {
        setUnknownNotice(err.message);
      } else {
        setActionError(errorMessage(err, "提交审核决定失败"));
      }
    } finally {
      setResolving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="概念对齐审核"
        description="核对新建节点与全局概念库的重名或近义候选，决定合并到已有概念还是创建新概念。"
        className="md:w-11/12 max-w-4xl h-4/5"
      >
        <div className="flex flex-col h-full min-h-0 -mx-6 -my-4">
          {/* Toolbar */}
          <div className="px-6 py-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)]">
                <button
                  type="button"
                  onClick={() => setOnlyPending(true)}
                  className={cn(
                    "px-3 h-7 rounded-full text-xs font-medium transition-colors",
                    onlyPending
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  仅待处理
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyPending(false)}
                  className={cn(
                    "px-3 h-7 rounded-full text-xs font-medium transition-colors",
                    !onlyPending
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  全部记录
                </button>
              </div>
              {graphId ? (
                <button
                  type="button"
                  onClick={() => setScopeAll((v) => !v)}
                  className={cn(
                    "px-3 h-8 rounded-full text-xs font-medium border transition-colors",
                    scopeAll
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  {scopeAll ? "范围：全部脉络" : "范围：本条脉络"}
                </button>
              ) : null}
            </div>
            <Button size="sm" variant="ghost" onClick={() => void refreshAll()}>
              <RefreshCw className="h-3.5 w-3.5" />
              刷新
            </Button>
          </div>

          {unknownNotice ? (
            <div
              role="alert"
              className="px-6 py-2.5 bg-[var(--warn-soft)] border-b border-[var(--border-strong)] flex items-center justify-between gap-2 text-xs"
            >
              <span className="flex items-center gap-2 text-[var(--ink-primary)]">
                <AlertTriangle className="h-4 w-4 text-[var(--warn)] shrink-0" />
                {unknownNotice}
              </span>
              <Button size="sm" variant="outline" onClick={() => void refreshAll()}>
                重新读取
              </Button>
            </div>
          ) : null}

          {/* Two-column Body */}
          <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden bg-[var(--bg-surface)]">
            {isLoading ? (
              <div className="flex-1 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                正在读取对齐队列…
              </div>
            ) : isError ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  title="读取对齐队列失败"
                  description={errorMessage(error)}
                  action={
                    <Button size="sm" onClick={() => void refreshAll()}>
                      重试
                    </Button>
                  }
                />
              </div>
            ) : items.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  icon={<GitMerge className="h-5 w-5" />}
                  title={onlyPending ? "没有待审核的概念对齐项" : "暂无概念对齐记录"}
                  description="当不同资料提取出近义或重名概念时，需要人工裁定的项目会出现在这里。"
                />
              </div>
            ) : (
              <>
                {/* Left Queue */}
                <ul className="sm:w-64 shrink-0 max-h-44 sm:max-h-none border-b sm:border-b-0 sm:border-r border-[var(--border-default)] bg-[var(--bg-app)] overflow-y-auto p-2 space-y-1">
                  {items.map((item) => {
                    const active = item.review_id === activeReviewId;
                    return (
                      <li key={item.review_id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.review_id);
                            setChosenCandidateId(null);
                            setActionError("");
                          }}
                          className={cn(
                            "w-full text-left px-3 py-2.5 rounded-xl border transition-colors",
                            active
                              ? "bg-[var(--bg-surface)] border-[var(--accent)] shadow-xs"
                              : "border-transparent hover:bg-[var(--bg-hover)]",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "text-sm font-medium truncate",
                                active ? "text-[var(--accent)]" : "text-[var(--ink-primary)]",
                              )}
                            >
                              {item.label}
                            </span>
                            <Badge variant={stateVariant(item.state)}>{STATE_LABELS[item.state]}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-[var(--ink-muted)] truncate">{item.graph_title}</p>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {/* Right Decision Detail */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                  {detailLoading || !detail ? (
                    <div className="py-12 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      加载详情中…
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="reader-serif text-lg font-semibold text-[var(--ink-primary)]">
                              {detail.source.label}
                            </h3>
                            <Badge variant={stateVariant(detail.state)}>{STATE_LABELS[detail.state]}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                            所属脉络：{detail.graph_title} · 触发原因：{detail.reason}
                          </p>
                        </div>
                      </div>

                      {detail.source.note ? (
                        <div className="px-4 py-3 rounded-xl bg-[var(--bg-subtle)] border-l-2 border-[var(--warm)] text-sm text-[var(--ink-secondary)] leading-relaxed">
                          {detail.source.note}
                        </div>
                      ) : null}

                      {/* Candidate Existing Concepts */}
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold tracking-wide text-[var(--ink-muted)]">
                          候选已有概念（{detail.candidates.length}）
                        </p>
                        {detail.candidates.length === 0 ? (
                          <p className="text-sm text-[var(--ink-muted)]">无匹配的已有概念候选。</p>
                        ) : (
                          <div className="space-y-2">
                            {detail.candidates.map((cand) => {
                              const currentSelected =
                                chosenCandidateId ?? detail.candidates.find((c) => c.available)?.concept_id;
                              const checked = currentSelected === cand.concept_id;
                              return (
                                <button
                                  key={cand.concept_id}
                                  type="button"
                                  disabled={!cand.available}
                                  onClick={() => setChosenCandidateId(cand.concept_id)}
                                  className={cn(
                                    "w-full text-left p-3.5 rounded-xl border transition-colors disabled:opacity-45",
                                    checked
                                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                      : "v2-paper-card",
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                                      <span
                                        className={cn(
                                          "h-4 w-4 rounded-full inline-flex items-center justify-center border shrink-0",
                                          checked
                                            ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                                            : "border-[var(--border-strong)] bg-[var(--bg-surface)]",
                                        )}
                                      >
                                        {checked ? <Check className="h-3 w-3" /> : null}
                                      </span>
                                      {cand.canonical_label}
                                    </span>
                                    {cand.domain_name ? <Badge variant="neutral">{cand.domain_name}</Badge> : null}
                                  </div>
                                  {cand.summary ? (
                                    <p className="mt-1.5 pl-6 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                                      {cand.summary}
                                    </p>
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Create New Concept Preview */}
                      {detail.create_preview ? (
                        <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-1.5 text-xs">
                          <p className="font-semibold text-[var(--ink-primary)]">
                            新建概念预览：{detail.create_preview.canonical_label}
                          </p>
                          {detail.create_preview.summary ? (
                            <p className="text-[var(--ink-secondary)] leading-relaxed">
                              {detail.create_preview.summary}
                            </p>
                          ) : null}
                          {detail.create_preview.name_candidates.length > 0 ? (
                            <p className="text-[var(--warn)]">
                              注意：概念库中存在 {detail.create_preview.name_candidates.length}{" "}
                              个同名概念，新建后将以独立 ID 区分。
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {detail.blocked_reason ? (
                        <p className="text-xs text-[var(--warn)]">{detail.blocked_reason}</p>
                      ) : null}

                      {actionError ? (
                        <p role="alert" className="text-xs text-[var(--danger)]">
                          {actionError}
                        </p>
                      ) : null}

                      {/* Resolution Actions */}
                      {detail.state === "pending" || detail.state === "needs_refresh" ? (
                        <div className="pt-4 border-t border-[var(--border-default)] flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!detail.can_confirm || resolving}
                            onClick={() => void handleResolve("confirm")}
                          >
                            {resolving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            合并到所选概念
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!detail.can_create || resolving}
                            onClick={() => void handleResolve("create")}
                          >
                            <PlusCircle className="h-3.5 w-3.5" />
                            新建独立概念
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={!detail.can_reject || resolving}
                            onClick={() => void handleResolve("reject")}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            拒绝关联
                          </Button>
                        </div>
                      ) : detail.decision ? (
                        <p className="pt-3 border-t border-[var(--border-default)] text-xs text-[var(--ink-muted)]">
                          已完成裁定：{detail.decision.action}
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
