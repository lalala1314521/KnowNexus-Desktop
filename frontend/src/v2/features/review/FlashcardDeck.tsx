import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Flame,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { api } from "../../../api";
import type { ReviewSessionItem } from "../../../types";
import { queryKeys, useConceptDetailQuery } from "../../api/queries";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ReviewEmptyArt } from "../../components/ui/EmptyIllustrations";
import { EmptyState } from "../../components/ui/EmptyState";
import { AnimatedCheck, SparkleBurst } from "../../components/ui/MicroMotion";
import { cn } from "../../lib/cn";
import { cleanDisplayTitle, errorMessage, masteryLabel, relationTypeLabel } from "../../lib/format";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/review.css";

function isReviewShortcutBlocked(target: HTMLElement | null): boolean {
  if (typeof document !== "undefined" && document.querySelector('[role="dialog"]')) {
    return true;
  }
  if (!target) return false;
  return (
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.isContentEditable
  );
}

type NeighborCue = {
  concept_id?: string;
  label: string;
  relation_type: string;
  direction?: string;
};

const CARD_RATINGS = [
  {
    value: 0,
    keyHint: "1",
    label: "忘记",
    tone: "hover:border-[var(--danger)] hover:bg-[var(--danger-soft)]",
  },
  {
    value: 1,
    keyHint: "2",
    label: "困难",
    tone: "hover:border-[var(--warn)] hover:bg-[var(--warn-soft)]",
  },
  {
    value: 2,
    keyHint: "3",
    label: "良好",
    tone: "hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]",
  },
  {
    value: 3,
    keyHint: "4",
    label: "轻松",
    tone: "hover:border-[var(--ok)] hover:bg-[var(--ok-soft)]",
  },
] as const;

export function estimateFsrsInterval(rating: number, stabilityDays?: number | null): string {
  const base = stabilityDays && stabilityDays > 0 ? stabilityDays : 1;
  if (rating === 0) return "10 分钟后";
  if (rating === 1) {
    const d = Math.max(1, Math.round(base * 0.8));
    return `${d} 天后`;
  }
  if (rating === 2) {
    const d = Math.max(2, Math.round(base * 2.4));
    return d >= 30 ? `${Math.round(d / 30)} 个月后` : `${d} 天后`;
  }
  const d = Math.max(5, Math.round(base * 4.5));
  return d >= 30 ? `${Math.round(d / 30)} 个月后` : `${d} 天后`;
}

function parseNeighborCues(item: ReviewSessionItem | null): NeighborCue[] {
  const raw = item?.meta?.neighbors;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry) => ({
      concept_id: typeof entry.concept_id === "string" ? entry.concept_id : undefined,
      label: String(entry.label || ""),
      relation_type: String(entry.relation_type || "关联"),
      direction: typeof entry.direction === "string" ? entry.direction : "out",
    }))
    .filter((n) => Boolean(n.label));
}

export function FlashcardItemCard({
  sessionId,
  item,
  cardPositionLabel,
  streak = 0,
  headerTag,
  canPrev = false,
  canNext = false,
  onPrev,
  onNext,
  allowSkip = false,
  onSkip,
  onRatedComplete,
}: {
  sessionId: string | null;
  item: ReviewSessionItem;
  cardPositionLabel?: string;
  streak?: number;
  headerTag?: string;
  canPrev?: boolean;
  canNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  allowSkip?: boolean;
  onSkip?: () => void;
  onRatedComplete: (rating: number, nextIntervalLabel: string) => void;
}) {
  const qc = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncError, setSyncError] = useState("");

  useEffect(() => {
    setRevealed(false);
    setSyncError("");
  }, [item.id, sessionId]);

  const { data: detail, isLoading: detailLoading } = useConceptDetailQuery(item.concept_id ?? null);

  const label = item.concept_label || item.concept || "概念";
  const promptText =
    (typeof item.display_prompt === "string" && item.display_prompt) ||
    item.prompt ||
    `回想「${label}」的核心机制、边界与典型用例。`;
  const sourceTitle = cleanDisplayTitle(
    item.graph_title || (typeof item.meta?.graph_title === "string" ? item.meta.graph_title : ""),
    "",
  );
  const neighbors = parseNeighborCues(item);
  const evidence = typeof item.meta?.evidence === "string" ? item.meta.evidence.trim() : "";
  const answerText =
    (typeof item.answer === "string" && item.answer.trim()) ||
    detail?.concept?.summary ||
    detail?.concept?.description ||
    detail?.mentions?.[0]?.note ||
    "暂无自动摘要，可点击下方出处链接直接核对原脉络节点。";
  const mastery = detail?.concept?.mastery?.mastery;
  const reviewCount = detail?.concept?.mastery?.review_count ?? 0;
  const retrievability = detail?.concept?.mastery?.retrievability ?? 0.85;
  const stabilityDays = reviewCount > 0 ? Math.max(1, reviewCount * 2 * retrievability) : 1;

  const handleRate = useCallback(
    async (rating: number) => {
      if (busy) return;
      setBusy(true);
      setSyncError("");
      const ratingMeta = CARD_RATINGS.find((r) => r.value === rating);
      const nextInterval = estimateFsrsInterval(rating, stabilityDays);
      let persisted = false;
      let succeeded = false;
      try {
        if (sessionId) {
          const answered = await api.answerReview(sessionId, {
            item_id: item.id,
            text: `记忆卡片自评：${ratingMeta?.label ?? rating}`,
            rating,
          });
          persisted = Boolean(answered.persisted);
          void qc.invalidateQueries({ queryKey: queryKeys.weeklyReport() });
          void qc.invalidateQueries({ queryKey: queryKeys.reviewBrief() });
        }
        succeeded = true;
      } catch (err) {
        const msg = errorMessage(err, "网络波动，未能同步到后端");
        setSyncError(msg);
        pushToast({
          kind: "error",
          title: "本次评分未同步保存",
          description: msg,
        });
      } finally {
        setBusy(false);
      }
      if (succeeded) {
        setRevealed(false);
        pushToast({
          kind: "success",
          title: `已记为「${ratingMeta?.label ?? ""}」· 预计 ${nextInterval}重逢`,
          description: persisted ? "已同步更新 FSRS 记忆曲线" : undefined,
        });
        onRatedComplete(rating, nextInterval);
      }
    },
    [busy, item.id, onRatedComplete, pushToast, qc, sessionId, stabilityDays],
  );

  // Keyboard-first ergonomics: Space / Enter flip, 1-4 rate, ArrowLeft / ArrowRight navigate
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (isReviewShortcutBlocked(target)) return;

      if (event.code === "Space" || event.key === "Enter") {
        if (target?.closest("a, button")) return;
        event.preventDefault();
        setRevealed((v) => !v);
        return;
      }
      if (event.key === "ArrowLeft" && canPrev && onPrev) {
        event.preventDefault();
        onPrev();
        return;
      }
      if (event.key === "ArrowRight" && canNext && onNext) {
        event.preventDefault();
        onNext();
        return;
      }
      if (revealed && !busy) {
        if (event.key === "1") void handleRate(0);
        else if (event.key === "2") void handleRate(1);
        else if (event.key === "3") void handleRate(2);
        else if (event.key === "4") void handleRate(3);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, canNext, canPrev, handleRate, onNext, onPrev, revealed]);

  return (
    <div className="max-w-3xl w-full mx-auto space-y-5">
      {/* 3D Tactile Flip Flashcard */}
      <div className="v2-card-perspective">
        <div className={cn("v2-card-inner grid", revealed && "v2-card-flipped")}>
          {/* FRONT FACE */}
          <article
            aria-hidden={revealed}
            className={cn(
              "v2-card-face v2-paper-card col-start-1 row-start-1 rounded-2xl overflow-hidden flex flex-col justify-between min-h-80",
              revealed ? "pointer-events-none" : "pointer-events-auto",
            )}
          >
            <div>
              <div className="h-1 w-full bg-[var(--accent)]" />

              {/* Header */}
              <div className="px-6 py-3 border-b border-[var(--border-default)] flex items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                  <span className="truncate text-[var(--ink-secondary)]">
                    {sourceTitle || "知识脉络概念"}
                  </span>
                  {mastery ? (
                    <>
                      <span>·</span>
                      <span className="shrink-0">{masteryLabel(mastery)}</span>
                    </>
                  ) : null}
                  {headerTag ? <Badge variant="warm">{headerTag}</Badge> : null}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {streak >= 2 ? (
                    <span className="v2-pop-in inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] text-xs font-semibold tabular-nums">
                      <Flame className="h-3 w-3" />
                      连击 ×{streak}
                    </span>
                  ) : null}

                  {cardPositionLabel ? (
                    <span className="tabular-nums">{cardPositionLabel}</span>
                  ) : null}

                  {onPrev || onNext ? (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={!canPrev}
                        tabIndex={revealed ? -1 : 0}
                        onClick={onPrev}
                        title="上一张 (←)"
                        aria-label="上一张"
                        className="h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] disabled:opacity-35 transition-colors"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canNext}
                        tabIndex={revealed ? -1 : 0}
                        onClick={onNext}
                        title="下一张 (→)"
                        aria-label="下一张"
                        className="h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] disabled:opacity-35 transition-colors"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Interactive Front Body (Click anywhere here to flip) */}
            <button
              type="button"
              tabIndex={revealed ? -1 : 0}
              onClick={() => setRevealed(true)}
              aria-label={`翻面查看「${label}」的参考解析`}
              className="flex-1 w-full px-6 sm:px-9 py-8 text-left flex flex-col justify-between gap-6 hover:bg-[var(--bg-elevated)] transition-colors group"
            >
              <div className="space-y-4">
                <h2 className="reader-serif text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] tracking-tight leading-snug">
                  {label}
                </h2>
                <p className="text-base leading-relaxed text-[var(--ink-secondary)]">
                  {promptText}
                </p>

                {neighbors.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {neighbors.slice(0, 4).map((n, idx) => (
                      <span
                        key={`${n.label}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)]"
                      >
                        <span className="text-[var(--ink-muted)]">
                          {n.direction === "in" ? `← ${n.relation_type}` : `${n.relation_type} →`}
                        </span>
                        <span className="font-medium text-[var(--ink-primary)]">{n.label}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="pt-4 border-t border-dashed border-[var(--border-default)] flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors">
                <span>先在脑中默想答案，轻点卡片或按 Space 翻面核对</span>
                <span className="font-medium shrink-0">翻面 →</span>
              </div>
            </button>
          </article>

          {/* BACK FACE */}
          <article
            aria-hidden={!revealed}
            className={cn(
              "v2-card-face v2-card-back v2-paper-card col-start-1 row-start-1 rounded-2xl overflow-hidden flex flex-col justify-between min-h-80",
              revealed ? "pointer-events-auto" : "pointer-events-none",
            )}
          >
            <div>
              <div className="h-1 w-full bg-[var(--warm)]" />

              {/* Back Header */}
              <div className="px-6 py-3 border-b border-[var(--border-default)] bg-[var(--bg-app)] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge variant="brand">参考解析</Badge>
                  <span className="reader-serif font-semibold text-sm text-[var(--ink-primary)] truncate">
                    {label}
                  </span>
                </div>

                <button
                  type="button"
                  tabIndex={revealed ? 0 : -1}
                  onClick={() => setRevealed(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  翻回正面
                </button>
              </div>
            </div>

            {/* Back Content */}
            <div className="flex-1 px-6 sm:px-9 py-6 space-y-5">
              {detailLoading && !item.answer ? (
                <div className="py-6 flex items-center gap-2 text-sm text-[var(--ink-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                  正在读取概念解析…
                </div>
              ) : (
                <MarkdownView content={answerText} className="text-sm sm:text-base leading-relaxed" />
              )}

              {evidence ? (
                <blockquote className="pl-4 py-2.5 pr-3 border-l-2 border-[var(--warm)] bg-[var(--bg-app)] rounded-r-xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                  “{evidence}”
                </blockquote>
              ) : null}

              {detail?.mentions?.length ? (
                <div className="pt-3 border-t border-[var(--border-default)] flex flex-wrap items-center gap-3">
                  {detail.mentions.slice(0, 3).map((m) => (
                    <Link
                      key={`${m.graph_id}-${m.node_id}`}
                      tabIndex={revealed ? 0 : -1}
                      to={`/knowledge?graph=${encodeURIComponent(m.graph_id)}&node=${encodeURIComponent(m.node_id)}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <span>核对原脉络：{cleanDisplayTitle(m.graph_title, m.graph_title)}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </article>
        </div>
      </div>

      {/* Bottom Ergonomic Action Bar (Fitts's Law) */}
      {!revealed ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--ink-muted)]">
            快捷键：Space / Enter 翻面 · ← / → 切换卡片
          </span>
          <div className="flex items-center gap-2">
            {allowSkip && onSkip ? (
              <Button variant="ghost" size="sm" onClick={onSkip}>
                跳过
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            <Button variant="primary" onClick={() => setRevealed(true)} className="px-6">
              翻面查看解析（Space）
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 v2-spotlight-enter">
          {syncError ? (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)] text-xs text-[var(--danger)] flex items-center justify-between gap-2"
            >
              <span>评分同步失败：{syncError}。卡片已保留当前状态，请重试评分。</span>
              <button
                type="button"
                onClick={() => setSyncError("")}
                className="shrink-0 font-medium underline"
              >
                知道了
              </button>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span>对照解析，评估回忆流畅度以安排 FSRS 下次重逢（快捷键 1–4）：</span>
            {streak >= 1 ? (
              <span className="text-[var(--warm)] font-medium">选「良好 / 轻松」延续连击</span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="group" aria-label="记忆流畅度评分">
            {CARD_RATINGS.map((ratingItem) => (
              <button
                key={ratingItem.value}
                type="button"
                disabled={busy}
                onClick={() => void handleRate(ratingItem.value)}
                className={cn(
                  "px-4 py-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-left transition-all active:scale-95 disabled:opacity-50",
                  ratingItem.tone,
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    {ratingItem.label}
                  </span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-xs font-sans text-[var(--ink-muted)]">
                    {ratingItem.keyHint}
                  </kbd>
                </div>
                <p className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                  下次重逢：{estimateFsrsInterval(ratingItem.value, stabilityDays)}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function FlashcardDeck({
  sessionId,
  items,
  activeIndex,
  onSelectIndex,
  ratedMap,
  onRated,
  onResetSession,
  onImport,
  onBackToLobby,
  locatedConceptId,
  finished,
  onFinishedChange,
}: {
  sessionId: string | null;
  items: ReviewSessionItem[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  ratedMap: Record<string, number>;
  onRated: (itemKey: string, rating: number) => void;
  onResetSession: () => void;
  onImport: () => void;
  onBackToLobby?: () => void;
  locatedConceptId?: string | null;
  finished?: boolean;
  onFinishedChange?: (finished: boolean) => void;
}) {
  const pushToast = useUiStore((s) => s.pushToast);

  const [internalFinished, setInternalFinished] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);

  const isFinished = finished ?? internalFinished;
  const setIsFinished = useCallback(
    (next: boolean) => {
      if (onFinishedChange) onFinishedChange(next);
      else setInternalFinished(next);
    },
    [onFinishedChange],
  );

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const current = items[safeIndex] ?? null;
  const itemKey = current?.concept_id || current?.id || "";

  const doneCount = items.filter((it) => ratedMap[it.concept_id || it.id] !== undefined).length;
  const easyCount = items.filter((it) => (ratedMap[it.concept_id || it.id] ?? -1) >= 2).length;

  useEffect(() => {
    setInternalFinished(false);
    setStreak(0);
    setBestStreak(0);
  }, [sessionId, locatedConceptId]);

  useEffect(() => {
    setInternalFinished(false);
  }, [activeIndex]);

  const handleRatedComplete = useCallback(
    (rating: number) => {
      if (!current) return;
      onRated(itemKey, rating);
      setStreak((prev) => {
        const next = rating >= 2 ? prev + 1 : 0;
        setBestStreak((best) => Math.max(best, next));
        return next;
      });
      if (safeIndex + 1 >= items.length) {
        setIsFinished(true);
        pushToast({ kind: "success", title: `完成本轮 ${items.length} 张记忆卡片` });
      } else {
        onSelectIndex(safeIndex + 1);
      }
    },
    [current, itemKey, items.length, onRated, onSelectIndex, pushToast, safeIndex, setIsFinished],
  );

  if (items.length === 0) {
    return (
      <EmptyState
        illustration={<ReviewEmptyArt />}
        title="今天没有到期记忆卡片"
        description="导入资料并生成知识脉络后，关键概念与关系会自动进入每日记忆队列。"
        action={
          <Button variant="primary" size="sm" onClick={onImport}>
            导入资料
          </Button>
        }
      />
    );
  }

  if (isFinished) {
    return (
      <div className="max-w-xl mx-auto w-full v2-paper-card rounded-2xl p-8 text-center space-y-5">
        <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)] v2-pop-in">
          <SparkleBurst active />
          <AnimatedCheck className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h2 className="reader-serif text-xl font-semibold text-[var(--ink-primary)]">
            本轮记忆卡片已完成
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
            共翻阅 <strong className="tabular-nums text-[var(--ink-primary)]">{doneCount}</strong> 张卡片，其中{" "}
            <strong className="tabular-nums text-[var(--ok)]">{easyCount}</strong> 张达到「良好 / 轻松」熟练度。
          </p>
          {bestStreak >= 2 ? (
            <div className="pt-1 flex justify-center">
              <Badge variant="warm">
                <Flame className="h-3.5 w-3.5" />
                本轮最高连击 ×{bestStreak}
              </Badge>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button variant="outline" onClick={() => setIsFinished(false)}>
            回看本组卡片
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              onResetSession();
              setStreak(0);
              setBestStreak(0);
              setIsFinished(false);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            再来一轮
          </Button>
          {onBackToLobby ? (
            <Button variant="secondary" onClick={onBackToLobby}>
              返回思维游乐桌
            </Button>
          ) : null}
          <Link to="/report">
            <Button variant="primary">查看周报进展</Button>
          </Link>
        </div>
      </div>
    );
  }

  const isStarMatch = Boolean(locatedConceptId && current.concept_id === locatedConceptId);

  return (
    <div className="w-full space-y-4">
      {isStarMatch ? (
        <div className="max-w-3xl mx-auto px-4 py-2.5 rounded-xl bg-[var(--warm-soft)] border border-[var(--border-default)] flex items-center justify-between gap-2 text-xs text-[var(--warm)]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            已从知识星图为你定位到这颗到期星辰，完成评分后将自动更新 FSRS 调度
          </span>
        </div>
      ) : null}

      <FlashcardItemCard
        sessionId={sessionId}
        item={current}
        cardPositionLabel={`${safeIndex + 1} / ${items.length}`}
        streak={streak}
        headerTag={isStarMatch ? "星图直达" : undefined}
        canPrev={safeIndex > 0}
        canNext={safeIndex + 1 < items.length}
        onPrev={() => onSelectIndex(safeIndex - 1)}
        onNext={() => onSelectIndex(safeIndex + 1)}
        allowSkip={safeIndex + 1 < items.length}
        onSkip={() => onSelectIndex(safeIndex + 1)}
        onRatedComplete={handleRatedComplete}
      />
    </div>
  );
}

/**
 * Star Map Instant Self-Test Card (`?concept=<id>` when not in current due queue).
 * Explicitly read-only: NEVER writes forged FSRS persistence.
 */
export function InstantConceptCard({
  conceptId,
  onContinueDueQueue,
  onBackToLobby,
}: {
  conceptId: string;
  onContinueDueQueue: () => void;
  onBackToLobby: () => void;
}) {
  const { data: detail, isLoading, isError } = useConceptDetailQuery(conceptId);
  const [revealed, setRevealed] = useState(false);
  const [selfCheck, setSelfCheck] = useState<"confident" | "revisit" | null>(null);

  useEffect(() => {
    setRevealed(false);
    setSelfCheck(null);
  }, [conceptId]);

  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (isReviewShortcutBlocked(target)) return;
      if (event.code === "Space" || event.key === "Enter") {
        if (target?.closest("a, button")) return;
        event.preventDefault();
        setRevealed((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detail]);

  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
        正在从知识星图取下这颗概念星辰…
      </div>
    );
  }

  if (isError || !detail?.concept) {
    return (
      <EmptyState
        illustration={<ReviewEmptyArt />}
        title="未找到该概念星辰"
        description="该概念可能已被合并或移除，你可以直接进入今日到期复习队列继续巩固。"
        action={
          <>
            <Button variant="primary" size="sm" onClick={onContinueDueQueue}>
              继续今日到期复习队列
            </Button>
            <Link to="/galaxy">
              <Button variant="outline" size="sm">
                返回知识星图
              </Button>
            </Link>
          </>
        }
      />
    );
  }

  const concept = detail.concept;
  const label = concept.canonical_label || "概念";
  const mastery = concept.mastery?.mastery;
  const primaryMention = detail.mentions?.[0];
  const sourceTitle = cleanDisplayTitle(primaryMention?.graph_title, "知识星图概念");
  const answerText =
    concept.summary?.trim() ||
    concept.description?.trim() ||
    primaryMention?.note?.trim() ||
    "该概念暂无预存摘要，可点击下方链接回到原知识脉络核对上下文。";

  return (
    <div className="max-w-3xl w-full mx-auto space-y-5">
      {/* Honest Non-Due Notice Banner */}
      <div className="px-4 py-3 rounded-xl bg-[var(--warm-soft)] border border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[var(--warm)] font-medium">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>星辰即时自测 · 非到期队列</span>
          <span className="text-[var(--ink-secondary)] font-normal">
            （该概念尚未到期，本次热身不会改写 FSRS 排期数据）
          </span>
        </div>
        <button
          type="button"
          onClick={onContinueDueQueue}
          className="text-xs font-semibold text-[var(--accent)] hover:underline shrink-0"
        >
          切至今日到期队列 →
        </button>
      </div>

      {/* 3D Flip Self-Test Card */}
      <div className="v2-card-perspective">
        <div className={cn("v2-card-inner grid", revealed && "v2-card-flipped")}>
          {/* Front */}
          <article
            aria-hidden={revealed}
            className={cn(
              "v2-card-face v2-paper-card col-start-1 row-start-1 rounded-2xl overflow-hidden flex flex-col justify-between min-h-80",
              revealed ? "pointer-events-none" : "pointer-events-auto",
            )}
          >
            <div>
              <div className="h-1 w-full bg-[var(--warm)]" />
              <div className="px-6 py-3 border-b border-[var(--border-default)] flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <div className="flex items-center gap-2 min-w-0">
                  <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--warm)]" />
                  <span className="truncate text-[var(--ink-secondary)]">{sourceTitle}</span>
                  {mastery ? (
                    <>
                      <span>·</span>
                      <span className="shrink-0">{masteryLabel(mastery)}</span>
                    </>
                  ) : null}
                </div>
                <Badge variant="warm">即时自测 · 非到期队列</Badge>
              </div>
            </div>

            <button
              type="button"
              tabIndex={revealed ? -1 : 0}
              onClick={() => setRevealed(true)}
              aria-label={`翻面查看「${label}」的概念摘要`}
              className="flex-1 w-full px-6 sm:px-9 py-8 text-left flex flex-col justify-between gap-6 hover:bg-[var(--bg-elevated)] transition-colors group"
            >
              <div className="space-y-4">
                <h2 className="reader-serif text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] tracking-tight leading-snug">
                  {label}
                </h2>
                <p className="text-base leading-relaxed text-[var(--ink-secondary)]">
                  试着用自己的话回想「{label}」的核心含义、适用条件，以及它在你资料脉络中的位置。
                </p>

                {detail.links.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {detail.links.slice(0, 4).map((lnk) => (
                      <span
                        key={lnk.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)]"
                      >
                        <span className="text-[var(--ink-muted)]">
                          {relationTypeLabel(lnk.relation_type)}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="pt-4 border-t border-dashed border-[var(--border-default)] flex items-center justify-between text-xs text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors">
                <span>完成回忆后，轻点卡片或按 Space 翻面核对</span>
                <span className="font-medium shrink-0">翻面核对 →</span>
              </div>
            </button>
          </article>

          {/* Back */}
          <article
            aria-hidden={!revealed}
            className={cn(
              "v2-card-face v2-card-back v2-paper-card col-start-1 row-start-1 rounded-2xl overflow-hidden flex flex-col justify-between min-h-80",
              revealed ? "pointer-events-auto" : "pointer-events-none",
            )}
          >
            <div>
              <div className="h-1 w-full bg-[var(--accent)]" />
              <div className="px-6 py-3 border-b border-[var(--border-default)] bg-[var(--bg-app)] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge variant="brand">概念摘要</Badge>
                  <span className="reader-serif font-semibold text-sm text-[var(--ink-primary)] truncate">
                    {label}
                  </span>
                </div>
                <button
                  type="button"
                  tabIndex={revealed ? 0 : -1}
                  onClick={() => setRevealed(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  翻回正面
                </button>
              </div>
            </div>

            <div className="flex-1 px-6 sm:px-9 py-6 space-y-5">
              <MarkdownView content={answerText} className="text-sm sm:text-base leading-relaxed" />

              {detail.mentions.length > 0 ? (
                <div className="pt-3 border-t border-[var(--border-default)] space-y-2">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">
                    出处脉络（共 {detail.mentions.length} 处提及）
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {detail.mentions.slice(0, 3).map((m) => (
                      <Link
                        key={`${m.graph_id}-${m.node_id}`}
                        tabIndex={revealed ? 0 : -1}
                        to={`/knowledge?graph=${encodeURIComponent(m.graph_id)}&node=${encodeURIComponent(m.node_id)}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        <span>{cleanDisplayTitle(m.graph_title, m.graph_title)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </article>
        </div>
      </div>

      {/* Bottom Action Bar */}
      {!revealed ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={onBackToLobby}>
            返回思维游乐桌
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onContinueDueQueue}>
              继续今日到期复习队列
            </Button>
            <Button variant="primary" onClick={() => setRevealed(true)} className="px-6">
              翻面查看摘要（Space）
            </Button>
          </div>
        </div>
      ) : (
        <div className="v2-paper-card rounded-2xl p-5 space-y-4 v2-spotlight-enter">
          {selfCheck ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
                  <SparkleBurst active={selfCheck === "confident"} />
                  <AnimatedCheck className="h-4 w-4" />
                </span>
                <p className="text-sm font-medium text-[var(--ink-primary)]">
                  {selfCheck === "confident"
                    ? "这颗星辰依然明亮！准备好继续今天的到期复习了吗？"
                    : "已记下你的自查感受，建议顺便点开上方原脉络温习上下文。"}
                </p>
              </div>
              <Button variant="primary" onClick={onContinueDueQueue}>
                继续今日到期复习队列
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--ink-secondary)]">
                即时自查（不改动 FSRS 记录）：刚才是否顺利想起来了？
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setSelfCheck("revisit")}>
                  还想再看看原文
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setSelfCheck("confident")}>
                  已清晰回忆
                </Button>
                <Button size="sm" variant="primary" onClick={onContinueDueQueue}>
                  继续今日到期复习队列
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link
              to={`/galaxy?concept=${encodeURIComponent(concept.id)}`}
              className="text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              ← 回到概念星图查看邻域
            </Link>
            <button
              type="button"
              onClick={onBackToLobby}
              className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
            >
              返回复习大厅
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
