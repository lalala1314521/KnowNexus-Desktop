import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Flame,
  GraduationCap,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  User,
} from "lucide-react";
import { api } from "../../../api";
import type { ReviewAnswerResult, ReviewSession, ReviewSessionItem } from "../../../types";
import { queryKeys } from "../../api/queries";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input, Textarea } from "../../components/ui/Input";
import { AnimatedCheck, SparkleBurst } from "../../components/ui/MicroMotion";
import { cn } from "../../lib/cn";
import { isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { cleanDisplayTitle, errorMessage } from "../../lib/format";
import { composeMixedReviewQueue, type MixedQueueEntry } from "../../lib/studioLogic";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/review.css";
import { FlashcardDeck, FlashcardItemCard, InstantConceptCard } from "./FlashcardDeck";
import { HighlightReviewDeck } from "./HighlightReviewDeck";
import { MatchingBoard, type MatchingPairItem } from "./MatchingBoard";
import {
  isActiveReviewMode,
  ReviewLobby,
  SPECIALTY_MODES,
  type ActiveReviewModeId,
  type SpecialtyModeId,
} from "./ReviewLobby";

type ReviewView = "lobby" | ActiveReviewModeId;
type QueueEntry = MixedQueueEntry<ReviewSessionItem>;

type NeighborCue = {
  concept_id?: string;
  label: string;
  relation_type: string;
  direction?: string;
};

const RATINGS = [
  { value: 0, label: "忘记", hint: "尽快重学" },
  { value: 1, label: "困难", hint: "回忆吃力" },
  { value: 2, label: "良好", hint: "基本讲清" },
  { value: 3, label: "轻松", hint: "清晰熟练" },
] as const;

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

function parseMatchingPairs(item: ReviewSessionItem | null): MatchingPairItem[] {
  if (!item || item.type !== "matching" || !Array.isArray(item.pairs)) return [];
  return (item.pairs as Array<Record<string, unknown>>)
    .filter(
      (p) =>
        typeof p.concept_id === "string" &&
        typeof p.left === "string" &&
        typeof p.right === "string",
    )
    .map((p) => ({
      concept_id: String(p.concept_id),
      left: String(p.left),
      right: String(p.right),
    }));
}

function itemTypeLabel(type: string): string {
  if (type === "flashcard") return "记忆闪卡";
  if (type === "feynman") return "费曼小讲堂";
  if (type === "socratic") return "关系追问";
  if (type === "cross_doc") return "跨资料迁移";
  if (type === "graph_recall") return "脉络填空";
  if (type === "matching") return "概念连连看";
  return "思维练习";
}

function tutorPersonaTitle(type: string): string {
  if (type === "socratic") return "关系追问 · 书房导师";
  if (type === "cross_doc") return "跨资料对照 · 书房导师";
  return "费曼小讲堂 · 书房导师";
}

function tutorChecklistHint(type: string): string {
  if (type === "socratic") return "思辨线索：关系方向 · 成立前提 · 边界反例";
  if (type === "cross_doc") return "对照线索：两端含义 · 跨文依据 · 可迁移边界";
  return "讲解线索：核心机制 · 适用条件 · 一个具体例子";
}

function queueRowTitle(item: ReviewSessionItem, idx: number): string {
  if (item.concept_label) return item.concept_label;
  if (item.concept) return item.concept;
  if (item.type === "graph_recall") {
    return cleanDisplayTitle(item.graph_title, `脉络填空 #${idx + 1}`);
  }
  if (item.type === "matching") return `概念连连看 #${idx + 1}`;
  return `复习项 #${idx + 1}`;
}

function composeMixedQueue(
  flashcardSession: ReviewSession | null,
  feynmanSession: ReviewSession | null,
  matchingSession: ReviewSession | null,
): QueueEntry[] {
  return composeMixedReviewQueue(flashcardSession, feynmanSession, matchingSession, itemTypeLabel);
}

export default function ReviewPage() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const pushToast = useUiStore((s) => s.pushToast);

  const modeParam = searchParams.get("mode");
  const conceptParam = (searchParams.get("concept") || "").trim();

  const activeView: ReviewView = isActiveReviewMode(modeParam)
    ? modeParam
    : conceptParam
      ? "flashcard"
      : "lobby";

  const activeSpecialtyMeta =
    activeView !== "lobby" && activeView !== "mixed"
      ? SPECIALTY_MODES.find((m) => m.id === activeView) ?? SPECIALTY_MODES[0]
      : null;

  // Specialty mode real backend sessions
  const [sessions, setSessions] = useState<Partial<Record<SpecialtyModeId, ReviewSession>>>({});
  const [sessionStatus, setSessionStatus] = useState<
    Partial<Record<SpecialtyModeId, "loading" | "ready" | "error">>
  >({});
  const [sessionError, setSessionError] = useState<Partial<Record<SpecialtyModeId, string>>>({});
  const [sessionNonce, setSessionNonce] = useState(0);
  const loadedNonceRef = useRef<Partial<Record<SpecialtyModeId, number>>>({});

  // 5-Minute Mixed Review Flow state (each entry retains its authentic sessionId)
  const [mixedQueue, setMixedQueue] = useState<QueueEntry[]>([]);
  const [mixedStatus, setMixedStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [mixedError, setMixedError] = useState("");
  const [mixedNonce, setMixedNonce] = useState(0);
  const loadedMixedNonceRef = useRef<number>(-1);
  const [mixedFlashcardRated, setMixedFlashcardRated] = useState<Record<string, number>>({});
  const [mixedStreak, setMixedStreak] = useState(0);
  const [mixedBestStreak, setMixedBestStreak] = useState(0);

  // Per-mode indices & interaction state
  const [activeIndexByMode, setActiveIndexByMode] = useState<
    Partial<Record<ActiveReviewModeId, number>>
  >({});
  const [flashcardRated, setFlashcardRated] = useState<Record<string, number>>({});
  const [highlightReviewed, setHighlightReviewed] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [results, setResults] = useState<Record<string, ReviewAnswerResult>>({});
  const [structAnswers, setStructAnswers] = useState<Record<string, Record<string, string>>>({});
  const [peekAnswer, setPeekAnswer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [queueExpanded, setQueueExpanded] = useState(false);

  const locatedConceptKeyRef = useRef<string>("");

  // Navigation actions synced cleanly to URL search params
  const goToLobby = useCallback(() => {
    setSubmitError("");
    setSummaryOpen(false);
    setQueueExpanded(false);
    setMixedStreak(0);
    setMixedBestStreak(0);
    setSearchParams({});
  }, [setSearchParams]);

  const selectMode = useCallback(
    (nextMode: ActiveReviewModeId) => {
      setSubmitError("");
      setSummaryOpen(false);
      setQueueExpanded(false);
      setMixedStreak(0);
      setMixedBestStreak(0);
      setSearchParams({ mode: nextMode });
    },
    [setSearchParams],
  );

  const selectConcept = useCallback(
    (conceptId: string) => {
      setSubmitError("");
      setSummaryOpen(false);
      setQueueExpanded(false);
      setMixedStreak(0);
      setMixedBestStreak(0);
      setSearchParams({ mode: "flashcard", concept: conceptId });
    },
    [setSearchParams],
  );

  const continueDueQueue = useCallback(() => {
    setSubmitError("");
    setSummaryOpen(false);
    setMixedStreak(0);
    setMixedBestStreak(0);
    setSearchParams({ mode: "flashcard" });
  }, [setSearchParams]);

  // Load real backend session for active specialty mode
  useEffect(() => {
    if (activeView === "lobby" || activeView === "mixed" || activeView === "highlights") return;
    if (loadedNonceRef.current[activeView] === sessionNonce) return;
    loadedNonceRef.current[activeView] = sessionNonce;

    let alive = true;
    setSessionStatus((prev) => ({ ...prev, [activeView]: "loading" }));
    setSessionError((prev) => ({ ...prev, [activeView]: "" }));

    const desiredCount = activeView === "matching" ? 5 : activeView === "graph_recall" ? 3 : 12;
    void api
      .reviewSession(activeView, desiredCount)
      .then((session) => {
        if (!alive) return;
        setSessions((prev) => ({ ...prev, [activeView]: session }));
        setSessionStatus((prev) => ({ ...prev, [activeView]: "ready" }));
      })
      .catch((err) => {
        if (!alive) return;
        delete loadedNonceRef.current[activeView];
        setSessionStatus((prev) => ({ ...prev, [activeView]: "error" }));
        setSessionError((prev) => ({ ...prev, [activeView]: errorMessage(err, "无法生成复习题组") }));
      });

    return () => {
      alive = false;
    };
  }, [activeView, sessionNonce]);

  // Load parallel real sessions for 5-Minute Mixed Review Flow
  useEffect(() => {
    if (activeView !== "mixed") return;
    if (loadedMixedNonceRef.current === mixedNonce) return;
    loadedMixedNonceRef.current = mixedNonce;

    let alive = true;
    setMixedStatus("loading");
    setMixedError("");

    void Promise.allSettled([
      api.reviewSession("flashcard", 5),
      api.reviewSession("feynman", 5),
      api.reviewSession("matching", 4),
    ]).then(([fcRes, feyRes, matchRes]) => {
      if (!alive) return;
      const fcSession = fcRes.status === "fulfilled" ? fcRes.value : null;
      const feySession = feyRes.status === "fulfilled" ? feyRes.value : null;
      const matchSession = matchRes.status === "fulfilled" ? matchRes.value : null;

      if (!fcSession && !feySession && !matchSession) {
        loadedMixedNonceRef.current = -1;
        setMixedStatus("error");
        const firstErr =
          fcRes.status === "rejected"
            ? fcRes.reason
            : feyRes.status === "rejected"
              ? feyRes.reason
              : matchRes.status === "rejected"
                ? matchRes.reason
                : null;
        setMixedError(errorMessage(firstErr, "暂时无法连接本地复习服务"));
        return;
      }

      const composed = composeMixedQueue(fcSession, feySession, matchSession);
      setMixedQueue(composed);
      setMixedStatus("ready");
      setActiveIndexByMode((prev) => ({ ...prev, mixed: 0 }));
    });

    return () => {
      alive = false;
    };
  }, [activeView, mixedNonce]);

  // Unified queue abstraction across Mixed and Specialty modes
  const currentSpecialtySession =
    activeView !== "lobby" && activeView !== "mixed" ? sessions[activeView] ?? null : null;

  const activeQueue = useMemo<QueueEntry[]>(() => {
    if (activeView === "mixed") return mixedQueue;
    if (activeView === "lobby" || activeView === "highlights" || !currentSpecialtySession) {
      return [];
    }
    return currentSpecialtySession.items.map((item) => ({
      uid: `${activeView}::${item.id}`,
      sessionId: currentSpecialtySession.id,
      item,
      modeTag: itemTypeLabel(item.type),
    }));
  }, [activeView, currentSpecialtySession, mixedQueue]);

  // Star Map Direct Entry: locate concept in due flashcard queue if present
  const flashcardSession = sessions.flashcard ?? null;
  const flashcardStatus = sessionStatus.flashcard;
  const matchedConceptIndex = useMemo(() => {
    if (activeView !== "flashcard" || !conceptParam || !flashcardSession) return -1;
    return flashcardSession.items.findIndex((it) => it.concept_id === conceptParam);
  }, [activeView, conceptParam, flashcardSession]);

  useEffect(() => {
    if (activeView !== "flashcard" || !conceptParam || !flashcardSession) return;
    if (matchedConceptIndex < 0) return;
    const key = `${flashcardSession.id}::${conceptParam}`;
    if (locatedConceptKeyRef.current === key) return;
    locatedConceptKeyRef.current = key;
    setActiveIndexByMode((prev) => ({ ...prev, flashcard: matchedConceptIndex }));
  }, [activeView, conceptParam, flashcardSession, matchedConceptIndex]);

  const showInstantConceptCard =
    activeView === "flashcard" &&
    Boolean(conceptParam) &&
    (flashcardStatus === "ready" || flashcardStatus === "error") &&
    matchedConceptIndex < 0;

  const rawIndex = activeView === "lobby" ? 0 : activeIndexByMode[activeView] ?? 0;
  const safeIndex = activeQueue.length > 0 ? Math.min(rawIndex, activeQueue.length - 1) : 0;
  const activeEntry: QueueEntry | null = activeQueue[safeIndex] ?? null;
  const activeItem: ReviewSessionItem | null = activeEntry?.item ?? null;
  const activeSessionId: string | null = activeEntry?.sessionId ?? null;

  const isModeLoading =
    activeView === "mixed"
      ? mixedStatus === "loading" || mixedStatus === "idle"
      : activeView !== "lobby" && activeView !== "highlights"
        ? sessionStatus[activeView] === "loading" ||
          (!currentSpecialtySession && sessionStatus[activeView] !== "error")
        : false;

  const isModeError =
    activeView === "mixed"
      ? mixedStatus === "error"
      : activeView !== "lobby" && activeView !== "highlights"
        ? sessionStatus[activeView] === "error"
        : false;

  const activeModeErrorText =
    activeView === "mixed"
      ? mixedError
      : activeView !== "lobby" && activeView !== "highlights"
        ? sessionError[activeView] || ""
        : "";

  useEffect(() => {
    setPeekAnswer(false);
    setSubmitError("");
  }, [activeView, safeIndex, activeSessionId]);

  const setActiveIndex = useCallback(
    (idx: number) => {
      if (activeView === "lobby") return;
      setActiveIndexByMode((prev) => ({ ...prev, [activeView]: idx }));
    },
    [activeView],
  );

  const stateKey = activeEntry ? activeEntry.uid : `${activeView}::none`;
  const draft = drafts[stateKey] ?? "";
  const rating = ratings[stateKey] ?? null;
  const result = results[stateKey] ?? null;
  const currentStructAnswer = structAnswers[stateKey] ?? {};

  // Structured item derived data (Graph Recall + Concept Matching)
  const recallGraph = useMemo(() => {
    if (!activeItem || activeItem.type !== "graph_recall") return null;
    const graph = activeItem.graph as
      | {
          id?: string;
          title?: string;
          nodes?: Array<Record<string, unknown>>;
          edges?: Array<{ from_id: string; to_id: string; relation_type?: string; directed?: boolean }>;
        }
      | undefined;
    if (!graph || !Array.isArray(graph.nodes)) return null;
    return {
      title: cleanDisplayTitle(graph.title, "知识脉络"),
      nodes: graph.nodes,
      edges: Array.isArray(graph.edges) ? graph.edges : [],
    };
  }, [activeItem]);

  const recallBlanks = useMemo(
    () => (recallGraph?.nodes ?? []).filter((n) => n.blanked === true),
    [recallGraph],
  );

  const matchPairs = useMemo(() => parseMatchingPairs(activeItem), [activeItem]);

  const checkedMatchingAnswers = useMemo<Record<string, string> | null>(() => {
    if (!result || activeItem?.type !== "matching") return null;
    const map: Record<string, string> = {};
    for (const pair of matchPairs) {
      map[pair.concept_id] = pair.right;
    }
    if (result.answer && typeof result.answer === "object" && !Array.isArray(result.answer)) {
      for (const [k, v] of Object.entries(result.answer as Record<string, unknown>)) {
        if (typeof v === "string") map[k] = v;
      }
    }
    return map;
  }, [activeItem?.type, matchPairs, result]);

  const structComplete =
    activeItem?.type === "graph_recall"
      ? recallBlanks.length > 0 &&
        recallBlanks.every((n) => Boolean((currentStructAnswer[String(n.id)] ?? "").trim()))
      : activeItem?.type === "matching"
        ? matchPairs.length > 0 &&
          matchPairs.every((p) => Boolean(currentStructAnswer[p.concept_id]))
        : false;

  const isEntryDone = useCallback(
    (entry: QueueEntry): boolean => {
      if (activeView === "flashcard") {
        return flashcardRated[entry.item.concept_id || entry.item.id] !== undefined;
      }
      if (entry.item.type === "flashcard") {
        return mixedFlashcardRated[entry.uid] !== undefined;
      }
      return Boolean(results[entry.uid]);
    },
    [activeView, flashcardRated, mixedFlashcardRated, results],
  );

  const currentDoneCount = useMemo(
    () => activeQueue.filter((entry) => isEntryDone(entry)).length,
    [activeQueue, isEntryDone],
  );

  const queueProgressPct =
    activeQueue.length > 0 ? Math.round((currentDoneCount / activeQueue.length) * 100) : 0;

  const reloadCurrentView = useCallback(() => {
    setSubmitError("");
    setSummaryOpen(false);
    setQueueExpanded(false);
    if (activeView === "mixed") {
      loadedMixedNonceRef.current = -1;
      setMixedQueue([]);
      setMixedFlashcardRated({});
      setMixedStreak(0);
      setMixedBestStreak(0);
      setActiveIndexByMode((prev) => ({ ...prev, mixed: 0 }));
      setMixedNonce((n) => n + 1);
      return;
    }
    if (activeView === "lobby" || activeView === "highlights") return;
    delete loadedNonceRef.current[activeView];
    setSessions((prev) => ({ ...prev, [activeView]: undefined }));
    setSessionStatus((prev) => ({ ...prev, [activeView]: undefined }));
    setActiveIndexByMode((prev) => ({ ...prev, [activeView]: 0 }));
    if (activeView === "flashcard") setFlashcardRated({});
    setSessionNonce((n) => n + 1);
  }, [activeView]);

  const toggleRating = (val: number) => {
    setRatings((prev) => {
      if (prev[stateKey] === val) {
        const next = { ...prev };
        delete next[stateKey];
        return next;
      }
      return { ...prev, [stateKey]: val };
    });
  };

  const handleSubmitText = async () => {
    if (!activeSessionId || !activeItem || !draft.trim() || submitting || result) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const answered = await api.answerReview(activeSessionId, {
        item_id: activeItem.id,
        text: draft.trim(),
        ...(rating !== null && rating >= 0 ? { rating } : {}),
      });
      setResults((prev) => ({ ...prev, [stateKey]: answered }));
      if (answered.persisted) {
        void qc.invalidateQueries({ queryKey: queryKeys.weeklyReport() });
        void qc.invalidateQueries({ queryKey: queryKeys.reviewBrief() });
      }
      pushToast({
        kind: "success",
        title: answered.persisted ? "已保存本次复习记录" : "导师已完成点评",
      });
    } catch (err) {
      setSubmitError(errorMessage(err, "提交失败，你的作答内容已保留"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitStructured = async () => {
    if (!activeSessionId || !activeItem || !structComplete || submitting || result) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const payload: Record<string, unknown> = { item_id: activeItem.id };
      if (activeItem.type === "graph_recall") payload.answers = currentStructAnswer;
      if (activeItem.type === "matching") payload.pairs = currentStructAnswer;
      if (rating !== null && rating >= 0) payload.rating = rating;

      const answered = await api.answerReview(activeSessionId, payload);
      setResults((prev) => ({ ...prev, [stateKey]: answered }));
      if (answered.persisted) {
        void qc.invalidateQueries({ queryKey: queryKeys.weeklyReport() });
        void qc.invalidateQueries({ queryKey: queryKeys.reviewBrief() });
      }
      pushToast({
        kind: "success",
        title: answered.persisted ? "已保存本次练习记录" : "已完成配对核对",
      });
    } catch (err) {
      setSubmitError(errorMessage(err, "提交失败，请重试"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextItem = useCallback(() => {
    setSubmitError("");
    if (safeIndex + 1 < activeQueue.length) {
      setActiveIndex(safeIndex + 1);
    } else {
      setSummaryOpen(true);
    }
  }, [activeQueue.length, safeIndex, setActiveIndex]);

  const handleMixedFlashcardRated = useCallback(
    (ratingVal: number) => {
      if (!activeEntry) return;
      setMixedFlashcardRated((prev) => ({ ...prev, [activeEntry.uid]: ratingVal }));
      setMixedStreak((prev) => {
        const next = ratingVal >= 2 ? prev + 1 : 0;
        setMixedBestStreak((best) => Math.max(best, next));
        return next;
      });
      handleNextItem();
    },
    [activeEntry, handleNextItem],
  );

  const activeLabel =
    activeItem?.concept_label ||
    activeItem?.concept ||
    (activeItem?.type === "graph_recall"
      ? recallGraph?.title || "脉络填空"
      : activeItem?.type === "matching"
        ? "概念连连看"
        : "复习概念");
  const activePrompt =
    (typeof activeItem?.display_prompt === "string" && activeItem.display_prompt) ||
    activeItem?.prompt ||
    activeItem?.question ||
    "";
  const activeSourceTitle = cleanDisplayTitle(
    activeItem?.graph_title ||
      (typeof activeItem?.meta?.graph_title === "string" ? activeItem.meta.graph_title : ""),
    "",
  );
  const activeNeighbors = useMemo(() => parseNeighborCues(activeItem), [activeItem]);
  const activeReferenceAnswer =
    typeof activeItem?.answer === "string" ? activeItem.answer.trim() : "";
  const activeEvidence =
    typeof activeItem?.meta?.evidence === "string" ? activeItem.meta.evidence.trim() : "";

  const activeViewLabel =
    activeView === "mixed"
      ? "今日 5 分钟混合复习"
      : activeSpecialtyMeta?.label ?? "思维游乐桌";

  const showTopProgressBar =
    activeView !== "lobby" &&
    activeView !== "highlights" &&
    !showInstantConceptCard &&
    !isModeLoading &&
    !isModeError &&
    activeQueue.length > 0 &&
    !summaryOpen;

  const isStructuredItem =
    activeItem !== null &&
    (activeItem.type === "matching" || activeItem.type === "graph_recall");
  const isTextCoachItem =
    activeItem !== null && activeItem.type !== "flashcard" && !isStructuredItem;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Single-Row Studio Header with Back-to-Lobby & Quick Mode Switcher */}
      <header
        data-tauri-drag-region=""
        className="min-h-12 px-5 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)] shrink-0"
        style={{ paddingRight: isTauriDesktop() && !isMacPlatform() ? 132 : undefined }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {activeView === "lobby" ? (
            <h1 className="reader-serif text-base font-semibold text-[var(--ink-primary)] shrink-0">
              思维游乐桌
            </h1>
          ) : (
            <button
              type="button"
              onClick={goToLobby}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回大厅</span>
            </button>
          )}

          {/* Desktop Quick Mode Switcher */}
          <nav
            className="hidden xl:flex items-center gap-1"
            role="tablist"
            aria-label="复习玩法快速切换"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "mixed"}
              onClick={() => selectMode("mixed")}
              className={cn(
                "px-2.5 h-7 rounded-full text-xs whitespace-nowrap inline-flex items-center gap-1 transition-colors",
                activeView === "mixed"
                  ? "v2-nav-active"
                  : "text-[var(--warm)] hover:bg-[var(--warm-soft)]",
              )}
            >
              <Sparkles className="h-3 w-3" />
              5 分钟混合
            </button>
            <span className="h-3.5 w-px bg-[var(--border-default)] mx-0.5" aria-hidden="true" />
            {SPECIALTY_MODES.map((m) => {
              const active = activeView === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectMode(m.id)}
                  className={cn(
                    "px-2.5 h-7 rounded-full text-xs whitespace-nowrap transition-colors",
                    active
                      ? "v2-nav-active"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                  )}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">周报</span>
          </Link>
          {activeView !== "lobby" && activeView !== "highlights" && !showInstantConceptCard ? (
            <Button size="sm" variant="ghost" onClick={reloadCurrentView} disabled={isModeLoading}>
              <RefreshCw className={cn("h-3.5 w-3.5", isModeLoading && "animate-spin")} />
              换一组
            </Button>
          ) : null}
        </div>
      </header>

      {/* Compact Horizontal Mode Strip for < xl Screens (only when playing a mode) */}
      {activeView !== "lobby" ? (
        <div className="xl:hidden px-5 py-1.5 border-b border-[var(--border-default)] bg-[var(--bg-app)] shrink-0 overflow-x-auto">
          <nav className="flex items-center gap-1" role="tablist" aria-label="复习玩法快速切换">
            <button
              type="button"
              role="tab"
              aria-selected={activeView === "mixed"}
              onClick={() => selectMode("mixed")}
              className={cn(
                "px-2.5 h-7 rounded-full text-xs whitespace-nowrap inline-flex items-center gap-1 transition-colors",
                activeView === "mixed"
                  ? "v2-nav-active"
                  : "text-[var(--warm)] hover:bg-[var(--warm-soft)]",
              )}
            >
              <Sparkles className="h-3 w-3" />
              5 分钟混合
            </button>
            {SPECIALTY_MODES.map((m) => {
              const active = activeView === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectMode(m.id)}
                  className={cn(
                    "px-2.5 h-7 rounded-full text-xs whitespace-nowrap transition-colors",
                    active
                      ? "v2-nav-active"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </nav>
        </div>
      ) : null}

      {/* Full-Width Unbounded Tabletop Canvas (Zero Left w-72 Rail!) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 lg:px-10 py-6 sm:py-8">
        {activeView === "lobby" ? (
          <ReviewLobby
            onSelectMode={selectMode}
            onSelectConcept={selectConcept}
            onImport={() => setImportOpen(true)}
          />
        ) : activeView === "highlights" ? (
          <div className="min-h-full flex flex-col justify-center">
            <HighlightReviewDeck
              activeIndex={rawIndex}
              onSelectIndex={setActiveIndex}
              reviewedIds={highlightReviewed}
              onMarkReviewed={(id) => setHighlightReviewed((prev) => ({ ...prev, [id]: true }))}
            />
          </div>
        ) : showInstantConceptCard ? (
          <div className="min-h-full flex flex-col justify-center">
            <InstantConceptCard
              conceptId={conceptParam}
              onContinueDueQueue={continueDueQueue}
              onBackToLobby={goToLobby}
            />
          </div>
        ) : isModeLoading ? (
          <div className="py-24 flex items-center justify-center gap-2.5 text-sm text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            {conceptParam
              ? "正在从知识星图定位这颗概念星辰…"
              : activeView === "mixed"
                ? "正在为你编排今日 5 分钟混合复习套餐…"
                : `正在结合你的知识脉络生成「${activeViewLabel}」题组…`}
          </div>
        ) : isModeError ? (
          <EmptyState
            icon={<AlertCircle className="h-5 w-5 text-[var(--danger)]" />}
            title={`暂时无法生成「${activeViewLabel}」`}
            description={activeModeErrorText || "请检查本地后端服务后重试。"}
            action={
              <>
                <Button size="sm" variant="primary" onClick={reloadCurrentView}>
                  重试
                </Button>
                <Button size="sm" variant="outline" onClick={goToLobby}>
                  返回复习大厅
                </Button>
              </>
            }
          />
        ) : activeQueue.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-5 w-5" />}
            title={`暂无「${activeViewLabel}」可用题目`}
            description={
              activeView === "cross_doc"
                ? "跨资料迁移需要至少 2 份含跨文档关联的知识脉络，可先切换至记忆卡片或费曼小讲堂。"
                : "导入资料并生成知识脉络后，系统会基于你的真实概念与关系编排复习游戏。"
            }
            action={
              activeView === "cross_doc" ? (
                <Button variant="outline" size="sm" onClick={() => selectMode("flashcard")}>
                  切回记忆卡片
                </Button>
              ) : (
                <>
                  <Button variant="primary" size="sm" onClick={() => setImportOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    导入资料
                  </Button>
                  <Button variant="outline" size="sm" onClick={goToLobby}>
                    返回复习大厅
                  </Button>
                </>
              )
            }
          />
        ) : (
          <div className="max-w-5xl mx-auto w-full space-y-6">
            {/* Compact Top Progress Bar + Expandable Question Number Capsules */}
            {showTopProgressBar ? (
              <section
                aria-label="本次复习进度"
                className="max-w-4xl mx-auto w-full rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Badge variant={activeView === "mixed" ? "warm" : "brand"}>
                      {activeViewLabel}
                    </Badge>
                    {activeView === "mixed" && activeEntry ? (
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        当前：{activeEntry.modeTag}
                      </span>
                    ) : null}
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                      第 {safeIndex + 1} / {activeQueue.length} 题 · 已完成 {currentDoneCount}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 flex-1 sm:flex-initial justify-end">
                    <div className="flex-1 sm:w-36 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                        style={{
                          width: `${Math.max(currentDoneCount > 0 ? 8 : 0, queueProgressPct)}%`,
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setQueueExpanded((v) => !v)}
                      aria-expanded={queueExpanded}
                      className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
                    >
                      <span>题号导航</span>
                      {queueExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {queueExpanded ? (
                  <div className="pt-2.5 border-t border-[var(--border-default)] flex flex-wrap gap-2 v2-spotlight-enter">
                    {activeQueue.map((entry, idx) => {
                      const isActive = idx === safeIndex && !summaryOpen;
                      const done = isEntryDone(entry);
                      const label = queueRowTitle(entry.item, idx);
                      return (
                        <button
                          key={entry.uid}
                          type="button"
                          onClick={() => {
                            setActiveIndex(idx);
                            setSummaryOpen(false);
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-colors max-w-60",
                            isActive
                              ? "v2-nav-active border-[var(--accent)]"
                              : done
                                ? "bg-[var(--ok-soft)] border-transparent text-[var(--ok)]"
                                : "bg-[var(--bg-app)] border-[var(--border-default)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--border-strong)]",
                          )}
                        >
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--ok)]" />
                          ) : (
                            <span className="font-semibold tabular-nums shrink-0">{idx + 1}.</span>
                          )}
                          {activeView === "mixed" ? (
                            <span className="text-[var(--ink-muted)] shrink-0">
                              [{entry.modeTag}]
                            </span>
                          ) : null}
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Stage Content by View & Active Item Type */}
            {summaryOpen && activeView !== "flashcard" ? (
              <div className="max-w-xl mx-auto py-8">
                <div className="v2-paper-card rounded-2xl p-8 text-center space-y-5">
                  <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)] v2-pop-in">
                    <SparkleBurst active />
                    <AnimatedCheck className="h-6 w-6" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="reader-serif text-xl font-semibold text-[var(--ink-primary)]">
                      {activeView === "mixed" ? "今日 5 分钟混合复习已完成" : "本轮练习已完成"}
                    </h2>
                    <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                      本次共完成{" "}
                      <strong className="tabular-nums text-[var(--ink-primary)]">
                        {currentDoneCount}
                      </strong>{" "}
                      / <span className="tabular-nums">{activeQueue.length}</span> 题「
                      {activeViewLabel}」，真实记录已同步至你的记忆曲线。
                    </p>
                    {activeView === "mixed" && mixedBestStreak >= 2 ? (
                      <div className="pt-1 flex justify-center">
                        <Badge variant="warm">
                          <Flame className="h-3.5 w-3.5" />
                          闪卡最高连击 ×{mixedBestStreak}
                        </Badge>
                      </div>
                    ) : null}
                  </div>
                  <div className="pt-2 flex flex-wrap justify-center gap-2.5">
                    <Button variant="outline" onClick={() => setSummaryOpen(false)}>
                      回看本题组
                    </Button>
                    <Button variant="secondary" onClick={goToLobby}>
                      返回思维游乐桌
                    </Button>
                    <Button variant="primary" onClick={reloadCurrentView}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      {activeView === "mixed" ? "再来一组 5 分钟" : "生成下一组"}
                    </Button>
                  </div>
                </div>
              </div>
            ) : activeView === "flashcard" && flashcardSession ? (
              <FlashcardDeck
                sessionId={flashcardSession.id}
                items={flashcardSession.items}
                activeIndex={safeIndex}
                onSelectIndex={setActiveIndex}
                ratedMap={flashcardRated}
                onRated={(key, val) => setFlashcardRated((prev) => ({ ...prev, [key]: val }))}
                onResetSession={() => {
                  setFlashcardRated({});
                  setActiveIndex(0);
                  setSummaryOpen(false);
                }}
                onImport={() => setImportOpen(true)}
                onBackToLobby={goToLobby}
                locatedConceptId={conceptParam || null}
                finished={summaryOpen}
                onFinishedChange={setSummaryOpen}
              />
            ) : activeEntry && activeItem?.type === "flashcard" ? (
              <FlashcardItemCard
                sessionId={activeEntry.sessionId}
                item={activeItem}
                cardPositionLabel={`第 ${safeIndex + 1} / ${activeQueue.length} 题`}
                streak={mixedStreak}
                headerTag={
                  activeView === "mixed" ? "5 分钟混合 · 记忆闪卡" : "自动补位 · 记忆闪卡"
                }
                canPrev={safeIndex > 0}
                canNext={safeIndex + 1 < activeQueue.length}
                onPrev={() => setActiveIndex(safeIndex - 1)}
                onNext={() => setActiveIndex(safeIndex + 1)}
                allowSkip={safeIndex + 1 < activeQueue.length}
                onSkip={() => setActiveIndex(safeIndex + 1)}
                onRatedComplete={handleMixedFlashcardRated}
              />
            ) : activeItem && isStructuredItem ? (
              /* Interactive Concept Matching Board & Graph Recall */
              <div className="max-w-4xl mx-auto space-y-5">
                <article className="v2-paper-card rounded-2xl overflow-hidden">
                  <div className="h-1 w-full bg-[var(--warm)]" />
                  <div className="px-6 py-4 border-b border-[var(--border-default)] flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span>{itemTypeLabel(activeItem.type)}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          第 {safeIndex + 1} / {activeQueue.length} 题
                        </span>
                      </div>
                      <h2 className="reader-serif text-xl font-semibold text-[var(--ink-primary)]">
                        {activeLabel}
                      </h2>
                      <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                        {activePrompt}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={reloadCurrentView}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      换一题
                    </Button>
                  </div>

                  <div className="p-6 space-y-6">
                    {/* Graph Recall */}
                    {activeItem.type === "graph_recall" && recallGraph ? (
                      <div className="space-y-5">
                        {recallGraph.edges.length > 0 ? (
                          <div className="p-4 rounded-xl bg-[var(--bg-app)] border border-[var(--border-default)] space-y-2.5">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">
                              脉络结构线索（高亮标签为待补全节点）
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {recallGraph.edges.slice(0, 12).map((edge, idx) => {
                                const nodeMap = new Map(
                                  recallGraph.nodes.map((n) => [String(n.id), n]),
                                );
                                const blankIdxMap = new Map(
                                  recallBlanks.map((b, i) => [String(b.id), i + 1]),
                                );
                                const renderNodeChip = (nid: string) => {
                                  const blankNo = blankIdxMap.get(nid);
                                  if (blankNo) {
                                    return (
                                      <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                                        缺失节点 #{blankNo}
                                      </span>
                                    );
                                  }
                                  return (
                                    <span className="font-medium text-[var(--ink-primary)]">
                                      {String(nodeMap.get(nid)?.label || nid)}
                                    </span>
                                  );
                                };
                                return (
                                  <div
                                    key={idx}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs"
                                  >
                                    {renderNodeChip(edge.from_id)}
                                    <span className="text-[var(--ink-muted)]">
                                      {edge.directed === false ? "↔" : "→"}{" "}
                                      {edge.relation_type || "关联"}
                                    </span>
                                    {renderNodeChip(edge.to_id)}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl bg-[var(--bg-app)] border border-[var(--border-default)] space-y-2">
                            <p className="text-xs font-medium text-[var(--ink-secondary)]">
                              已保留的脉络节点
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {recallGraph.nodes
                                .filter((n) => n.blanked !== true)
                                .map((n) => (
                                  <Badge key={String(n.id)} variant="neutral">
                                    {String(n.label || n.id)}
                                  </Badge>
                                ))}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {recallBlanks.map((node, idx) => {
                            const fieldId = String(node.id);
                            const hint = typeof node.hint === "string" ? node.hint.trim() : "";
                            return (
                              <div
                                key={fieldId}
                                className="p-4 rounded-xl bg-[var(--bg-app)] border border-[var(--border-default)] space-y-2"
                              >
                                <label
                                  htmlFor={`recall-${fieldId}`}
                                  className="block text-sm font-semibold text-[var(--ink-primary)]"
                                >
                                  缺失节点 #{idx + 1}
                                </label>
                                {hint ? (
                                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                                    线索：{hint}
                                  </p>
                                ) : null}
                                <Input
                                  id={`recall-${fieldId}`}
                                  disabled={Boolean(result) || submitting}
                                  placeholder="填写该位置的概念名称…"
                                  value={currentStructAnswer[fieldId] ?? ""}
                                  onChange={(e) =>
                                    setStructAnswers((prev) => ({
                                      ...prev,
                                      [stateKey]: {
                                        ...(prev[stateKey] ?? {}),
                                        [fieldId]: e.target.value,
                                      },
                                    }))
                                  }
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    {/* Interactive Concept Matching Board */}
                    {activeItem.type === "matching" ? (
                      <MatchingBoard
                        itemKey={stateKey}
                        pairs={matchPairs}
                        value={currentStructAnswer}
                        onChange={(next) =>
                          setStructAnswers((prev) => ({ ...prev, [stateKey]: next }))
                        }
                        disabled={Boolean(result) || submitting}
                        checkedAnswers={checkedMatchingAnswers}
                      />
                    ) : null}

                    <RatingSelector
                      rating={rating}
                      disabled={Boolean(result) || submitting}
                      onToggle={toggleRating}
                    />

                    {submitError ? (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-[var(--danger-soft)] text-sm text-[var(--danger)]"
                      >
                        {submitError}
                      </div>
                    ) : null}

                    {!result ? (
                      <div className="flex justify-end pt-3 border-t border-[var(--border-default)]">
                        <Button
                          variant="primary"
                          disabled={!structComplete || submitting}
                          onClick={() => void handleSubmitStructured()}
                        >
                          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          {submitting ? "正在核对…" : "提交核对"}
                        </Button>
                      </div>
                    ) : (
                      <CoachFeedbackBubble
                        result={result}
                        referenceAnswer={
                          activeItem.type === "graph_recall" &&
                          activeItem.answer &&
                          typeof activeItem.answer === "object"
                            ? Object.values(activeItem.answer as Record<string, string>).join(" · ")
                            : ""
                        }
                        actionLabel={
                          safeIndex + 1 < activeQueue.length
                            ? "下一题"
                            : activeView === "mixed"
                              ? "完成今日 5 分钟复习"
                              : "完成本轮"
                        }
                        onAction={handleNextItem}
                      />
                    )}
                  </div>
                </article>
              </div>
            ) : activeItem && isTextCoachItem ? (
              /* AI Study Tutor Conversational Bubble Flow (Feynman / Socratic / Cross-Doc) */
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Main Dialogue Stream (8 cols) */}
                <div className="xl:col-span-8 space-y-5">
                  {/* Turn 1: AI Study Tutor Question Bubble */}
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="h-9 w-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0 mt-1"
                    >
                      <GraduationCap className="h-4 w-4" />
                    </span>

                    <article className="flex-1 min-w-0 v2-paper-card rounded-2xl rounded-tl-md overflow-hidden">
                      <div className="px-5 py-3 border-b border-[var(--border-default)] bg-[var(--bg-app)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-[var(--accent)]">
                            {tutorPersonaTitle(activeItem.type)}
                          </span>
                          {activeSourceTitle ? (
                            <>
                              <span className="text-[var(--ink-muted)]">·</span>
                              <span className="truncate text-[var(--ink-secondary)]">
                                《{activeSourceTitle}》
                              </span>
                            </>
                          ) : null}
                        </div>
                        <span className="text-[var(--ink-muted)] tabular-nums shrink-0">
                          第 {safeIndex + 1} / {activeQueue.length} 题
                        </span>
                      </div>

                      <div className="p-5 sm:p-6 space-y-3">
                        <h2 className="reader-serif text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] tracking-tight leading-snug">
                          {activeLabel}
                        </h2>
                        <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
                          {activePrompt}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] pt-1">
                          {tutorChecklistHint(activeItem.type)}
                        </p>
                      </div>
                    </article>
                  </div>

                  {/* Turn 2: Your Study Page Answer Bubble */}
                  <div className="flex items-start gap-3 sm:pl-6">
                    <div className="flex-1 min-w-0 v2-paper-card rounded-2xl rounded-tr-md p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-[var(--warm)]" />
                          你的书页作答
                        </span>
                        <span className="text-[var(--ink-muted)] tabular-nums">
                          {draft.trim().length} 字
                        </span>
                      </div>

                      {!result ? (
                        <>
                          <Textarea
                            rows={5}
                            disabled={submitting}
                            value={draft}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [stateKey]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && draft.trim()) {
                                e.preventDefault();
                                void handleSubmitText();
                              }
                            }}
                            placeholder={
                              SPECIALTY_MODES.find((m) => m.id === activeItem.type)?.placeholder ||
                              "用自己的话写清核心机制、适用条件与一个具体例子…"
                            }
                            aria-label="写下你的解释"
                          />

                          <RatingSelector
                            rating={rating}
                            disabled={submitting}
                            onToggle={toggleRating}
                          />

                          {submitError ? (
                            <div
                              role="alert"
                              className="p-3 rounded-xl bg-[var(--danger-soft)] text-sm text-[var(--danger)]"
                            >
                              {submitError}
                            </div>
                          ) : null}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-default)]">
                            <span className="text-xs text-[var(--ink-muted)]">
                              Ctrl + Enter 快速递交
                            </span>
                            <Button
                              variant="primary"
                              disabled={!draft.trim() || submitting}
                              onClick={() => void handleSubmitText()}
                            >
                              {submitting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : null}
                              {submitting ? "导师正在阅读并点评…" : "递交给导师点评"}
                            </Button>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
                            {draft}
                          </p>
                          {rating !== null ? (
                            <div className="flex items-center gap-2 pt-1">
                              <Badge variant="neutral">
                                自评：{RATINGS.find((r) => r.value === rating)?.label ?? rating}
                              </Badge>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>

                    <span
                      aria-hidden="true"
                      className="h-9 w-9 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] inline-flex items-center justify-center shrink-0 mt-1"
                    >
                      <User className="h-4 w-4" />
                    </span>
                  </div>

                  {/* Turn 3: AI Study Tutor Illuminated Evaluation Bubble */}
                  {result ? (
                    <CoachFeedbackBubble
                      result={result}
                      referenceAnswer={activeReferenceAnswer}
                      actionLabel={
                        safeIndex + 1 < activeQueue.length
                          ? "下一题"
                          : activeView === "mixed"
                            ? "完成今日 5 分钟复习"
                            : "完成本轮"
                      }
                      onAction={handleNextItem}
                    />
                  ) : null}
                </div>

                {/* Right Companion Clues & Reference Rail (4 cols) */}
                <aside className="xl:col-span-4 space-y-4">
                  <div className="v2-paper-card rounded-2xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-[var(--ink-primary)]">关联脉络线索</p>
                    {activeNeighbors.length > 0 ? (
                      <ul className="space-y-1.5">
                        {activeNeighbors.map((n, idx) => (
                          <li
                            key={`${n.label}-${idx}`}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-app)] text-xs"
                          >
                            <span className="text-[var(--ink-muted)] shrink-0">
                              {n.direction === "in"
                                ? `← ${n.relation_type}`
                                : `${n.relation_type} →`}
                            </span>
                            <span className="font-medium text-[var(--ink-primary)] truncate">
                              {n.label}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        当前概念暂无额外邻接关系线索，可专注梳理它的定义、作用机制与反例。
                      </p>
                    )}
                    {activeItem.graph_id ? (
                      <Link
                        to={`/knowledge?graph=${encodeURIComponent(activeItem.graph_id)}${activeItem.node_id ? `&node=${encodeURIComponent(activeItem.node_id)}` : ""}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        打开原知识脉络核对
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : null}
                  </div>

                  {/* Spoiler-Protected Reference Peek */}
                  <div className="v2-paper-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">参考要点</p>
                      <button
                        type="button"
                        onClick={() => setPeekAnswer((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        {peekAnswer ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        {peekAnswer ? "隐藏" : "核对提示"}
                      </button>
                    </div>

                    {peekAnswer || result ? (
                      <div className="space-y-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {activeReferenceAnswer ? (
                          <MarkdownView content={activeReferenceAnswer} className="prose-compact" />
                        ) : (
                          <p className="text-xs text-[var(--ink-muted)]">该概念暂无预存参考摘要。</p>
                        )}
                        {activeEvidence ? (
                          <blockquote className="pl-3 border-l-2 border-[var(--warm)] text-xs text-[var(--ink-muted)] leading-relaxed">
                            {activeEvidence}
                          </blockquote>
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        建议先尝试用自己的话作答；如需校准方向，可点击右上角「核对提示」展开参考要点。
                      </p>
                    )}
                  </div>
                </aside>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function RatingSelector({
  rating,
  disabled,
  onToggle,
}: {
  rating: number | null;
  disabled: boolean;
  onToggle: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-[var(--ink-primary)]">
          回忆流畅度自评（用于同步安排 FSRS 下次复习）
        </span>
        <span className="text-xs text-[var(--ink-muted)]">可选</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="自评掌握程度">
        {RATINGS.map((item) => {
          const active = rating === item.value;
          return (
            <button
              key={item.value}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onToggle(item.value)}
              className={cn(
                "px-3 py-2 rounded-xl border text-left transition-colors disabled:opacity-50",
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-default)] bg-[var(--bg-app)] hover:bg-[var(--bg-subtle)]",
              )}
            >
              <p className="text-xs font-semibold text-[var(--ink-primary)]">{item.label}</p>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">{item.hint}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CoachFeedbackBubble({
  result,
  referenceAnswer,
  actionLabel,
  onAction,
}: {
  result: ReviewAnswerResult;
  referenceAnswer?: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const summaryText =
    result.evaluation?.summary || result.evaluation?.feedback || result.feedback;
  const strengths = result.evaluation?.strengths ?? [];
  const gaps = result.evaluation?.gaps ?? [];
  const nextStep = result.evaluation?.next_step?.trim() || "";

  return (
    <div className="flex items-start gap-3 v2-spotlight-enter">
      <span
        aria-hidden="true"
        className="relative h-9 w-9 rounded-full bg-[var(--ok-soft)] text-[var(--ok)] inline-flex items-center justify-center shrink-0 mt-1"
      >
        <SparkleBurst active />
        <AnimatedCheck className="h-4 w-4" />
      </span>

      <div className="flex-1 min-w-0 v2-paper-card rounded-2xl rounded-tl-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
            书房导师点评
          </span>
          <Badge variant={result.persisted ? "success" : "neutral"}>
            {result.persisted ? "已写入 FSRS 计划" : "仅本次反馈"}
          </Badge>
        </div>

        <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-primary)]">
          {summaryText}
        </p>

        {/* Illuminated Strengths */}
        {strengths.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--ok)]">已点亮的讲清要点</p>
            <ul className="space-y-1.5">
              {strengths.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--ok-soft)] text-sm text-[var(--ink-primary)] leading-relaxed"
                >
                  <CheckCircle2 className="h-4 w-4 text-[var(--ok)] shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Illuminated Gaps */}
        {gaps.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--warn)]">可继续补全的缺口</p>
            <ul className="space-y-1.5">
              {gaps.map((gap, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--warn-soft)] text-sm text-[var(--ink-primary)] leading-relaxed"
                >
                  <Lightbulb className="h-4 w-4 text-[var(--warn)] shrink-0 mt-0.5" />
                  <span>{gap}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Gentle Next Step */}
        {nextStep ? (
          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--accent-soft)] text-xs text-[var(--accent)] leading-relaxed">
            <span className="font-semibold">下一步建议：</span>
            {nextStep}
          </div>
        ) : null}

        {referenceAnswer ? (
          <div className="pt-3 border-t border-[var(--border-default)] space-y-1">
            <p className="text-xs font-medium text-[var(--ink-muted)]">参考要点</p>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">{referenceAnswer}</p>
          </div>
        ) : null}

        <div className="flex justify-end pt-1">
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
