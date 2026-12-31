import { assistantEntry } from "../../lib/assistantEntry";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronUp,
  Clock,
  Compass,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  StickyNote,
  X,
} from "lucide-react";
import type { SourceSummary } from "../../../types";
import { useGraphsQuery, useSourcesQuery } from "../../api/queries";
import {
  SEARCH_TYPE_LABELS,
  flattenSearchGroups,
  readRecentSearches,
  recordRecentSearch,
  searchItemHref,
  useSearchQuery,
  type SearchType,
} from "../search/useSearchQuery";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import {
  BookmarkResumeStrip,
  FormatPaperIcon,
  LiquidOpticalSearchCapsule,
  ReadingStatusBadge,
  formatHumanRelativeTime,
} from "../../components/tactile";
import { AssociativeGlyph } from "../../components/ui/AssociativeGlyphs";
import { Button } from "../../components/ui/Button";
import { LibraryEmptyArt } from "../../components/ui/EmptyIllustrations";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { WatercolorHeroWash } from "../../components/ui/WatercolorArt";
import { prefersReducedMotion } from "../../lib/motion";
import { isMacPlatform } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  cleanPlainSummary,
  extractSourceDisplayMeta,
  formatCompactSourcePath,
} from "../../lib/format";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { sessionDisplayTitle, useAskSessionStore } from "../../stores/askSessionStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/home.css";
import {
  ORBIT_SLOT_COUNT,
  OrbitCardsRing,
  selectOrbitBatch,
  type OrbitCardItem,
} from "./OrbitCardsRing";

type ScrollRecordInput =
  | number
  | { ratio?: number; scrollTop?: number; updatedAt?: string }
  | undefined;

function extractReadingScrollMeta(raw: ScrollRecordInput): {
  ratio: number;
  updatedAt: string;
} {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { ratio: Math.min(1, Math.max(0, raw)), updatedAt: "" };
  }
  if (raw && typeof raw === "object") {
    const ratio = typeof raw.ratio === "number" && Number.isFinite(raw.ratio) ? raw.ratio : 0;
    const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : "";
    return { ratio: Math.min(1, Math.max(0, ratio)), updatedAt };
  }
  return { ratio: 0, updatedAt: "" };
}

export default function HomePage() {
  const navigate = useNavigate();
  const isMac = isMacPlatform();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const readingProgress = useUiStore((s) => s.readingProgressBySource);
  const readingScroll = useUiStore((s) => s.readingScrollBySource);
  const exLibrisBySource = useUiStore((s) => s.exLibrisBySource);
  const pushToast = useUiStore((s) => s.pushToast);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const askSessions = useAskSessionStore((s) => s.sessions);
  const lastActiveThreadId = useAskSessionStore((s) => s.lastActiveThreadId);
  const setLastActiveThreadId = useAskSessionStore((s) => s.setLastActiveThreadId);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);

  const { data: sources = [], isLoading: sourcesLoading } = useSourcesQuery(false);
  const { data: graphs = [] } = useGraphsQuery(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchScope, setSearchScope] = useState<SearchType | "all">("all");
  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [quickNoteBody, setQuickNoteBody] = useState("");
  const [orbitBatch, setOrbitBatch] = useState(0);
  const [orbitCapacity, setOrbitCapacity] = useState(ORBIT_SLOT_COUNT);
  const [shelfOpen, setShelfOpen] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);
  const parallaxRafRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el || e.pointerType === "touch" || prefersReducedMotion() || parallaxRafRef.current !== null) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    parallaxRafRef.current = window.requestAnimationFrame(() => {
      parallaxRafRef.current = null;
      el.style.setProperty("--px", nx.toFixed(3));
      el.style.setProperty("--py", ny.toFixed(3));
    });
  };

  const handleHeroPointerLeave = () => {
    if (parallaxRafRef.current !== null) {
      window.cancelAnimationFrame(parallaxRafRef.current);
      parallaxRafRef.current = null;
    }
    const el = heroRef.current;
    if (!el) return;
    el.style.setProperty("--px", "0");
    el.style.setProperty("--py", "0");
  };

  useEffect(() => {
    if (!shelfOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShelfOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shelfOpen]);

  useEffect(() => {
    return () => {
      if (parallaxRafRef.current !== null) {
        window.cancelAnimationFrame(parallaxRafRef.current);
      }
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  // Shared search hook: same backend `/search` contract as the search page and
  // command palette; the inline dropdown only renders the first few hits.
  const searchTypes = useMemo<SearchType[]>(
    () => (searchScope === "all" ? [] : [searchScope]),
    [searchScope],
  );
  const {
    data: searchData,
    isFetching: searchFetching,
    isError: searchError,
  } = useSearchQuery(searchQuery, searchTypes, { limit: 6 });
  const searchEntries = useMemo(
    () => flattenSearchGroups(searchData?.groups).slice(0, 6),
    [searchData],
  );

  // Hydrate all library annotations once so Orbit Ring, counts & quick resume stay consistent
  useEffect(() => {
    const hydrateAll = useAnnotationStore.getState().hydrateAllFromServer;
    if (typeof hydrateAll === "function") {
      void hydrateAll();
    }
  }, []);

  const sourceById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const allHighlights = useMemo(() => getAllAnnotations(byDoc), [byDoc]);

  const openSource = (source: SourceSummary) => {
    const href = source.latest_version_id
      ? `/sources/${encodeURIComponent(source.id)}?version_id=${encodeURIComponent(source.latest_version_id)}`
      : `/sources/${encodeURIComponent(source.id)}`;
    navigate(href);
  };

  const openHighlight = (hl: (typeof allHighlights)[number]) => {
    const q = new URLSearchParams();
    if (hl.versionId) q.set("version_id", hl.versionId);
    if (hl.charStart != null && hl.charEnd != null) {
      q.set("start", String(hl.charStart));
      q.set("end", String(hl.charEnd));
    } else if (hl.quote) {
      q.set("snippet", hl.quote.slice(0, 140));
    }
    navigate(`/sources/${encodeURIComponent(hl.sourceId)}?${q.toString()}`);
  };

  // Fill the measured ring without duplicating a document or note.
  const { orbitItems, totalOrbitPool } = useMemo<{
    orbitItems: OrbitCardItem[];
    totalOrbitPool: number;
  }>(() => {
    const sourceCards: OrbitCardItem[] = sources.map((src) => {
      const meta = extractSourceDisplayMeta(src);
      return {
        id: `src-${src.id}`,
        sourceId: src.id,
        sourceType: src.type,
        kind: "source",
        title: meta.displayTitle,
        excerpt: cleanPlainSummary(meta.excerpt || src.summary || "", 56) || undefined,
        accent: meta.formatTint,
        badge: meta.format,
        readPct: readingProgress[src.id] ?? 0,
        stamped: Boolean(exLibrisBySource[src.id]),
        onClick: () => openSource(src),
      };
    });
    const noteCards: OrbitCardItem[] = [
      ...allHighlights.map((hl): OrbitCardItem => {
        const src = sourceById.get(hl.sourceId);
        const srcTitle = src ? cleanDisplayTitle(src.title, "") : "";
        return {
          id: `hl-${hl.id}`,
          kind: "note",
          title: cleanPlainSummary(hl.quote, 52) || "原文摘录",
          metaLabel: srcTitle ? `摘自 · ${srcTitle}` : "原文摘录",
          accent: "var(--accent)",
          badge: "摘录",
          onClick: () => openHighlight(hl),
        };
      }),
      ...standaloneNotes.map((sn): OrbitCardItem => {
        const cleanTitle = sn.title.trim();
        const firstTag = sn.tags[0] ? `#${sn.tags[0]}` : "随记";
        const snippet = cleanPlainSummary(sn.body, 52);
        return {
          id: `sn-${sn.id}`,
          kind: "note",
          title: cleanTitle || snippet || "未命名随记",
          metaLabel: firstTag,
          accent: "var(--ink-muted)",
          badge: "随记",
          onClick: () => navigate(`/notes?id=${encodeURIComponent(sn.id)}`),
        };
      }),
    ];
    return {
      orbitItems: selectOrbitBatch(sourceCards, noteCards, orbitBatch, orbitCapacity),
      totalOrbitPool: sourceCards.length + noteCards.length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources, allHighlights, standaloneNotes, readingProgress, exLibrisBySource, orbitBatch, orbitCapacity]);

  // Actively reading first, then recently imported
  const continueSources = useMemo(() => {
    return [...sources]
      .sort((a, b) => {
        const pa = readingProgress[a.id] ?? 0;
        const pb = readingProgress[b.id] ?? 0;
        const aActive = pa > 0 && pa < 96 ? 1 : 0;
        const bActive = pb > 0 && pb < 96 ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        return (b.captured_at || "").localeCompare(a.captured_at || "");
      })
      .slice(0, 4);
  }, [sources, readingProgress]);

  const recentNotes = useMemo(() => {
    type UnifiedItem = {
      id: string;
      text: string;
      subtext: string;
      isHighlight: boolean;
      updatedAt: string;
      sourceLabel: string;
      onOpen: () => void;
    };
    const out: UnifiedItem[] = [];
    for (const hl of allHighlights.slice(0, 6)) {
      const src = sourceById.get(hl.sourceId);
      out.push({
        id: hl.id,
        text: cleanPlainSummary(hl.quote, 180) || hl.quote,
        subtext: cleanPlainSummary(hl.note, 120),
        isHighlight: true,
        updatedAt: hl.updatedAt,
        sourceLabel: cleanDisplayTitle(src?.title || src?.source_name, "原文摘录"),
        onOpen: () => openHighlight(hl),
      });
    }
    for (const sn of standaloneNotes.slice(0, 6)) {
      const cleanTitle = cleanPlainSummary(sn.title, 60);
      const cleanBody = cleanPlainSummary(sn.body, 160);
      out.push({
        id: sn.id,
        text: cleanTitle && cleanBody ? `${cleanTitle} — ${cleanBody}` : cleanTitle || cleanBody || "未命名随记",
        subtext: sn.tags.map((t) => `#${t}`).join(" "),
        isHighlight: false,
        updatedAt: sn.updatedAt,
        sourceLabel: "随记",
        onOpen: () => navigate(`/notes?id=${encodeURIComponent(sn.id)}`),
      });
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allHighlights, standaloneNotes, sourceById]);

  const totalNotesCount = allHighlights.length + standaloneNotes.length;

  // Quick resume card: most recent half-read source (or recently read) + latest real AI companion session
  const resumeReading = useMemo(() => {
    if (sources.length === 0) return null;
    const scrollOrder = new Map(Object.keys(readingScroll).map((id, idx) => [id, idx]));

    type ResumeCandidate = {
      source: SourceSummary;
      ratio: number;
      pct: number;
      isMidRead: boolean;
      updatedAt: string;
      orderIdx: number;
    };

    const candidates: ResumeCandidate[] = [];
    for (const src of sources) {
      const scrollMeta = extractReadingScrollMeta(readingScroll[src.id] as ScrollRecordInput);
      const progressRatio = (readingProgress[src.id] ?? 0) / 100;
      const ratio = scrollMeta.ratio > 0 ? scrollMeta.ratio : progressRatio;
      if (ratio <= 0.01) continue;
      const clamped = Math.min(1, Math.max(0, ratio));
      const pct = Math.min(100, Math.max(1, Math.round(clamped * 100)));
      candidates.push({
        source: src,
        ratio: clamped,
        pct,
        isMidRead: clamped > 0.01 && clamped < 0.98,
        updatedAt: scrollMeta.updatedAt,
        orderIdx: scrollOrder.get(src.id) ?? -1,
      });
    }
    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
      if (a.isMidRead !== b.isMidRead) return a.isMidRead ? -1 : 1;
      if (a.updatedAt !== b.updatedAt) return b.updatedAt.localeCompare(a.updatedAt);
      if (a.orderIdx !== b.orderIdx) return b.orderIdx - a.orderIdx;
      return (b.source.captured_at || "").localeCompare(a.source.captured_at || "");
    });

    const best = candidates[0];
    const meta = extractSourceDisplayMeta(best.source);
    const subtitle = best.updatedAt
      ? `${meta.format} · ${formatHumanRelativeTime(best.updatedAt)}`
      : best.pct >= 98
        ? `${meta.format} · 已完成精读，点击回顾`
        : `${meta.format} · 回到上次停留段落`;
    return {
      source: best.source,
      title: meta.displayTitle,
      pct: best.pct,
      subtitle,
      isCompleted: best.pct >= 98,
    };
  }, [sources, readingScroll, readingProgress]);

  const resumeAsk = useMemo(() => {
    const withTurns = Object.values(askSessions).filter((s) => s.turns.length > 0);
    if (withTurns.length === 0) return null;
    const preferred =
      lastActiveThreadId && askSessions[lastActiveThreadId]?.turns.length
        ? askSessions[lastActiveThreadId]
        : [...withTurns].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    if (!preferred) return null;

    const lastTurn = preferred.turns[preferred.turns.length - 1];
    const previewRaw = cleanPlainSummary(lastTurn?.text, 120);
    const rolePrefix = lastTurn?.role === "user" ? "问：" : "答：";
    const userRounds = preferred.turns.filter((t) => t.role === "user").length;
    const roundCount = Math.max(1, userRounds || Math.ceil(preferred.turns.length / 2));

    return {
      threadId: preferred.threadId,
      title: cleanDisplayTitle(sessionDisplayTitle(preferred), "伴读会话"),
      preview: previewRaw ? `${rolePrefix}${previewRaw}` : "点击接续当前伴读对话",
      roundCount,
    };
  }, [askSessions, lastActiveThreadId]);

  const handleResumeAsk = (threadId: string) => {
    setLastActiveThreadId(threadId);
    navigate(`/ask?thread=${encodeURIComponent(threadId)}`);
  };

  const buildSearchHref = (q: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (searchScope !== "all") p.set("type", searchScope);
    const qs = p.toString();
    return qs ? `/search?${qs}` : "/search";
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      navigate(buildSearchHref(""));
      return;
    }
    setRecentSearches(recordRecentSearch(q));
    navigate(buildSearchHref(q));
  };

  const openSearchEntry = (entry: (typeof searchEntries)[number]) => {
    const q = searchQuery.trim();
    if (q) setRecentSearches(recordRecentSearch(q));
    navigate(searchItemHref(entry.type, entry.item));
  };

  const openAllSearchResults = () => {
    const q = searchQuery.trim();
    if (q) setRecentSearches(recordRecentSearch(q));
    navigate(buildSearchHref(q));
  };

  const askWithQuery = () => {
    const q = searchQuery.trim();
    navigate("/ask", { state: assistantEntry({ label: "全部资料", draft: q }) });
  };

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const body = quickNoteBody.trim();
    if (!body) return;
    addStandaloneNote({ body, color: "sky" });
    setQuickNoteBody("");
    setQuickNoteOpen(false);
    pushToast({ kind: "success", title: "已收入笔记库" });
  };

  return (
    <TooltipProvider>
      <div className="relative flex flex-col flex-1 min-h-0 bg-[var(--bg-surface)]">
        <DesktopPageHeader
          title="探索首页"
          scrolled={shelfOpen}
          actions={
            <>
              <Button size="sm" variant="ghost" onClick={() => navigate("/search")}>
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">全文检索</span>
              </Button>
              <Button size="sm" variant="primary" onClick={() => setImportOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>放入资料</span>
              </Button>
            </>
          }
        />

        <div
          className={
            searchQuery.trim() || quickNoteOpen
              ? "flex-1 min-h-0 overflow-y-auto"
              : "flex-1 min-h-0 overflow-hidden flex flex-col"
          }
        >
          {/* Airy Explore Hero Stage with Subtle Watercolor Wash & Parallax Orbit */}
          <section
            ref={heroRef}
            onPointerMove={handleHeroPointerMove}
            onPointerLeave={handleHeroPointerLeave}
            className="v2-home-hero"
          >
            <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
              <WatercolorHeroWash tone="explore" />
            </div>
            <OrbitCardsRing
              items={orbitItems}
              batchKey={orbitBatch}
              dimmed={Boolean(searchFocused || searchQuery.trim() || shelfOpen)}
              onCapacityChange={setOrbitCapacity}
            />

            <div
              data-orbit-safe-zone="true"
              className="relative z-10 w-full max-w-xl mx-auto flex flex-col items-center text-center space-y-5"
            >
              <h2 className="v2-orbit-heading">
                探索下一个灵感脉络
              </h2>

              {/* Expressive Real 2D SDF Optical Liquid Glass Omni Search Dock */}
              <form onSubmit={handleSearchSubmit} className="w-full max-w-xl">
                <LiquidOpticalSearchCapsule focused={searchFocused}>
                  {searchFetching && searchQuery.trim() ? (
                    <Loader2 className="h-4 w-4 text-[var(--accent)] animate-spin shrink-0" />
                  ) : (
                    <Search className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                  )}
                  <input
                    value={searchQuery}
                    onFocus={() => {
                      if (blurTimerRef.current !== null) {
                        window.clearTimeout(blurTimerRef.current);
                        blurTimerRef.current = null;
                      }
                      setSearchFocused(true);
                    }}
                    onBlur={() => {
                      if (blurTimerRef.current !== null) {
                        window.clearTimeout(blurTimerRef.current);
                      }
                      blurTimerRef.current = window.setTimeout(() => {
                        blurTimerRef.current = null;
                        setSearchFocused(false);
                      }, 160);
                    }}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索资料标题、正文、随记或划线… 支持模糊匹配"
                    aria-label="检索知识库，回车查看全部搜索结果"
                    className="flex-1 min-w-0 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  />
                  {searchQuery.trim() && searchData ? (
                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium tabular-nums shrink-0">
                      {searchData.total} 条
                    </span>
                  ) : null}
                  {searchQuery ? (
                    <button
                      type="button"
                      aria-label="清空输入"
                      onClick={() => setSearchQuery("")}
                      className="h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <kbd className="v2-home-search-kbd hidden sm:inline-flex shrink-0">
                      {isMac ? "⌘K" : "Ctrl+K"}
                    </kbd>
                  )}
                  <SimpleTooltip label="向伴读提问">
                    <button
                      type="button"
                      aria-label="向伴读提问"
                      onClick={askWithQuery}
                      className="v2-pressable v2-btn-primary h-8 px-3.5 rounded-full inline-flex items-center gap-1 bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] text-xs font-medium shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>问伴读</span>
                    </button>
                  </SimpleTooltip>
                </LiquidOpticalSearchCapsule>

                {/* Scope Filter Pills & Quick Recent Searches (Smooth Grid Accordion) */}
                <div
                  className="v2-search-expand"
                  data-open={searchQuery.trim() || searchFocused ? "true" : "false"}
                  aria-hidden={!(searchQuery.trim() || searchFocused)}
                >
                  <div className="v2-search-expand-inner">
                    <div className="space-y-2 pb-0.5">
                      <div className="v2-search-scope-row" role="group" aria-label="检索范围筛选">
                        {(
                          [
                            { id: "all", label: "全部" },
                            { id: "source", label: "资料" },
                            { id: "note", label: "随记" },
                            { id: "annotation", label: "划线" },
                            { id: "graph", label: "白板" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            tabIndex={searchQuery.trim() || searchFocused ? 0 : -1}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setSearchScope(opt.id)}
                            data-active={searchScope === opt.id ? "true" : "false"}
                            className="v2-search-scope-pill"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {!searchQuery.trim() && recentSearches.length > 0 ? (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                            <Clock className="h-3 w-3" />
                            最近：
                          </span>
                          {recentSearches.slice(0, 4).map((term) => (
                            <button
                              key={term}
                              type="button"
                              tabIndex={searchQuery.trim() || searchFocused ? 0 : -1}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => setSearchQuery(term)}
                              className="v2-home-recent-chip"
                            >
                              {term}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </form>

              {/* Silky Staggered Live Search Results */}
              {searchQuery.trim() ? (
                <div className="v2-search-stage-enter w-full max-w-2xl text-left space-y-2.5 pt-1">
                  {searchEntries.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {searchEntries.map((entry, idx) => (
                        <button
                          key={`${entry.type}:${entry.item.id}`}
                          type="button"
                          style={{ animationDelay: `${Math.min(idx, 5) * 55}ms` }}
                          onClick={() => openSearchEntry(entry)}
                          className="v2-reveal-card v2-soft-card p-3.5 text-left flex flex-col justify-between gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span className="font-medium text-[var(--accent)] shrink-0">
                                {SEARCH_TYPE_LABELS[entry.type]}
                              </span>
                              {entry.item.subtitle && entry.item.subtitle !== "资料正文" ? (
                                <span
                                  title={entry.item.subtitle}
                                  className="truncate text-[11px] font-mono text-[var(--ink-muted)]"
                                >
                                  {formatCompactSourcePath(entry.item.subtitle)}
                                </span>
                              ) : null}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                          </div>
                          <p className="text-sm font-semibold text-[var(--ink-primary)] line-clamp-1">
                            {cleanDisplayTitle(entry.item.title, "未命名条目")}
                          </p>
                          {entry.item.snippets[0]?.matched_in === "context" ? (
                            <span className="inline-flex items-center self-start max-w-full truncate px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[10px] font-medium text-[var(--accent)]">
                              上下文 · {entry.item.snippets[0].context_label?.trim() || "上下文命中"}
                            </span>
                          ) : null}
                          <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                            {cleanPlainSummary(
                              entry.item.snippets[0]?.text || entry.item.subtitle,
                              140,
                            ) || "点击打开命中位置"}
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : searchFetching ? (
                    <div className="v2-reveal-card v2-home-panel p-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)] shrink-0" />
                      <span>正在检索资料库…</span>
                    </div>
                  ) : (
                    <div className="v2-reveal-card v2-home-panel p-4 flex items-center justify-between gap-3">
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {searchError
                          ? "检索服务暂不可用，按回车进入搜索页重试，或让伴读语义检索全部资料。"
                          : "未找到字面匹配的本地条目，按回车进入搜索页，或让伴读语义检索全部资料。"}
                      </p>
                      <Button size="sm" variant="secondary" onClick={askWithQuery}>
                        语义提问
                      </Button>
                    </div>
                  )}
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={openAllSearchResults}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      查看全部搜索结果
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                /* Minimal Translucent Quick Action Row */
                <div className="v2-hero-actions pt-1">
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="v2-hero-action-chip v2-pressable"
                  >
                    <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>放入资料</span>
                  </button>
                  <button
                    type="button"
                    data-active={quickNoteOpen ? "true" : "false"}
                    aria-pressed={quickNoteOpen}
                    onClick={() => setQuickNoteOpen((v) => !v)}
                    className="v2-hero-action-chip v2-pressable"
                  >
                    <StickyNote className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                    <span>记随记</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/notes")}
                    className="v2-hero-action-chip v2-pressable"
                  >
                    <AssociativeGlyph kind="notes" />
                    <span>笔记库</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/knowledge")}
                    className="v2-hero-action-chip v2-pressable"
                  >
                    <AssociativeGlyph kind="board" />
                    <span>线索白板</span>
                  </button>
                  {orbitCapacity > 0 && totalOrbitPool > orbitCapacity ? (
                    <SimpleTooltip label={`共 ${totalOrbitPool} 项，换一批展示内容`}>
                      <button
                        type="button"
                        onClick={() => setOrbitBatch((n) => n + 1)}
                        className="v2-hero-action-chip v2-pressable"
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                        <span>换一批</span>
                      </button>
                    </SimpleTooltip>
                  ) : null}
                </div>
              )}

              {/* Inline Zero-Friction Quick Note Composer */}
              {quickNoteOpen ? (
                <form
                  onSubmit={handleSaveQuickNote}
                  data-glass-container="true"
                  className="v2-reveal-card v2-glass-island w-full max-w-xl rounded-2xl p-3.5 text-left space-y-2.5"
                >
                  <textarea
                    rows={3}
                    autoFocus
                    value={quickNoteBody}
                    onChange={(e) => setQuickNoteBody(e.target.value)}
                    placeholder="记下此刻的想法、文献灵感或摘要… 支持 #标签# 与 [[source:id|标题]] 对象链接"
                    className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none resize-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[var(--ink-muted)]">
                      保存后可在「笔记库」检索、归类与连线
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setQuickNoteOpen(false)}>
                        取消
                      </Button>
                      <Button size="sm" variant="primary" type="submit" disabled={!quickNoteBody.trim()}>
                        收入随记
                      </Button>
                    </div>
                  </div>
                </form>
              ) : null}

              {/* Tactile Glass Bookmark Resume Strip: Last Reading Progress + Recent Companion */}
              {!searchQuery.trim() && (resumeReading || resumeAsk) ? (
                <div
                  aria-label="继续研读快捷续读卡"
                  className="v2-reveal-card w-full max-w-xl pt-1"
                >
                  <BookmarkResumeStrip
                    source={
                      resumeReading
                        ? {
                            id: resumeReading.source.id,
                            title: resumeReading.title,
                            pct: resumeReading.pct,
                            subtitle: resumeReading.subtitle,
                            onOpen: () => openSource(resumeReading.source),
                          }
                        : null
                    }
                    ask={
                      resumeAsk
                        ? {
                            threadId: resumeAsk.threadId,
                            title: resumeAsk.title,
                            turnCount: resumeAsk.roundCount,
                            preview: resumeAsk.preview,
                            onOpen: () => handleResumeAsk(resumeAsk.threadId),
                          }
                        : null
                    }
                  />
                </div>
              ) : null}
            </div>

            {/* In-stage Bottom Floating Capsule -> Smooth 60fps GPU Upward Liquid Glass Shelf (zero horizontal jump) */}
            {!searchQuery.trim() ? (
              <>
                {shelfOpen ? (
                  <div
                    aria-hidden="true"
                    className="v2-home-shelf-backdrop"
                    onClick={() => setShelfOpen(false)}
                  />
                ) : null}

                <div
                  className="v2-home-shelf-dock"
                  data-open={shelfOpen ? "true" : "false"}
                >
                  <div
                    role="dialog"
                    aria-label="书桌展台"
                    aria-hidden={!shelfOpen}
                    inert={!shelfOpen}
                    className="v2-home-shelf-panel"
                  >
                    <div className="v2-home-shelf-header">
                      <div className="flex items-center gap-2 min-w-0">
                        <Layers className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                        <span className="text-sm font-semibold text-[var(--ink-primary)]">书桌展台</span>
                        <span className="text-xs text-[var(--ink-muted)] hidden sm:inline">
                          继续研读 · 最近沉淀 · 线索白板
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="收起书桌展台"
                        onClick={() => setShelfOpen(false)}
                        className="v2-pressable h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="v2-home-shelf-scroll">
                      {/* Continue Reading */}
                      <section className="space-y-3">
                        <div className="v2-home-section-head">
                          <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                            <AssociativeGlyph kind="library" />
                            <h2 className="v2-home-section-title">继续研读</h2>
                          </div>
                          <Link
                            to="/sources"
                            onClick={() => setShelfOpen(false)}
                            className="v2-home-section-link group tabular-nums"
                          >
                            <span>全部资料（{sources.length}）</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </div>

                        {sourcesLoading ? (
                          <div
                            role="status"
                            aria-live="polite"
                            className="v2-home-panel v2-home-loading-panel"
                          >
                            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" aria-hidden="true" />
                            <span className="text-xs text-[var(--ink-muted)]">正在载入最近研读…</span>
                          </div>
                        ) : continueSources.length === 0 ? (
                          <div className="v2-home-panel p-6 text-center space-y-2.5">
                            <div className="flex justify-center">
                              <LibraryEmptyArt />
                            </div>
                            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                              放入第一份论文、笔记或网页文章
                            </h3>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setShelfOpen(false);
                                setImportOpen(true);
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              放入第一份资料
                            </Button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {continueSources.map((source) => {
                              const meta = extractSourceDisplayMeta(source);
                              const pct = readingProgress[source.id] ?? 0;
                              const scrollMeta = extractReadingScrollMeta(
                                readingScroll[source.id] as ScrollRecordInput,
                              );
                              const isStamped = Boolean(exLibrisBySource[source.id]);
                              const isCompleted = isStamped || pct >= 95;
                              return (
                                <button
                                  key={source.id}
                                  type="button"
                                  onClick={() => {
                                    setShelfOpen(false);
                                    openSource(source);
                                  }}
                                  className="v2-soft-card v2-home-source-card group p-3.5 text-left flex flex-col justify-between gap-2.5"
                                >
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <FormatPaperIcon
                                      format={meta.format}
                                      className="mt-0.5 transition-transform duration-200 group-hover:-translate-y-0.5"
                                    />
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <h3 className="text-xs font-semibold text-[var(--ink-primary)] line-clamp-2 leading-snug group-hover:text-[var(--accent)] transition-colors">
                                        {meta.displayTitle}
                                      </h3>
                                      {meta.excerpt ? (
                                        <p className="text-[11px] text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                                          {meta.excerpt}
                                        </p>
                                      ) : null}
                                    </div>
                                  </div>

                                  <div className="space-y-1.5 pt-0.5">
                                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                                      <ReadingStatusBadge
                                        readPct={pct}
                                        stamped={isStamped}
                                        showPercent={pct > 0 && pct < 95}
                                      />
                                      <span className="tabular-nums truncate">
                                        {formatHumanRelativeTime(scrollMeta.updatedAt || source.captured_at)}
                                      </span>
                                    </div>
                                    <div className="v2-home-progress-track h-1 w-full rounded-full overflow-hidden">
                                      <div
                                        className="h-full rounded-full transition-all duration-300"
                                        style={{
                                          width: `${isCompleted ? 100 : pct > 0 ? Math.max(8, pct) : 0}%`,
                                          backgroundColor: isCompleted ? "var(--ok)" : "var(--accent)",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </section>

                      {/* Bottom 2-Column Row: Recent Notes & Recent Clue Boards */}
                      <div className="v2-home-bottom-grid">
                        <section className="space-y-3 min-w-0">
                          <div className="v2-home-section-head">
                            <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                              <AssociativeGlyph kind="notes" />
                              <h2 className="v2-home-section-title">最近随记与摘录</h2>
                            </div>
                            <Link
                              to="/notes"
                              onClick={() => setShelfOpen(false)}
                              className="v2-home-section-link group tabular-nums"
                            >
                              <span>进入笔记库（{totalNotesCount}）</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </Link>
                          </div>

                          {recentNotes.length === 0 ? (
                            <div className="v2-home-panel p-5 flex flex-wrap items-center justify-between gap-3">
                              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                                阅读时划线批注，或点上方「记随记」，所有想法会自动汇总于此。
                              </p>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setShelfOpen(false);
                                  setQuickNoteOpen(true);
                                }}
                              >
                                记第一条随记
                              </Button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {recentNotes.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    setShelfOpen(false);
                                    item.onOpen();
                                  }}
                                  className="v2-soft-card group p-3.5 text-left flex flex-col justify-between gap-2"
                                >
                                  <p className="pl-2.5 border-l-2 border-[var(--border-strong)] group-hover:border-[var(--accent)] transition-colors text-xs text-[var(--ink-primary)] leading-relaxed line-clamp-3">
                                    {item.text}
                                  </p>
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] pt-0.5">
                                    <span className="truncate inline-flex items-center gap-1.5">
                                      {item.isHighlight ? (
                                        <FileText className="h-3 w-3 shrink-0" />
                                      ) : (
                                        <StickyNote className="h-3 w-3 shrink-0" />
                                      )}
                                      <span className="truncate">{item.sourceLabel}</span>
                                    </span>
                                    <span className="text-[var(--accent)] font-medium shrink-0">直跳 →</span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </section>

                        <section className="space-y-3 min-w-0">
                          <div className="v2-home-section-head">
                            <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                              <AssociativeGlyph kind="board" />
                              <h2 className="v2-home-section-title">线索白板</h2>
                            </div>
                            <Link
                              to="/knowledge"
                              onClick={() => setShelfOpen(false)}
                              className="v2-home-section-link group tabular-nums"
                            >
                              <span>全部白板（{graphs.length}）</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </Link>
                          </div>

                          {graphs.length === 0 ? (
                            <div className="v2-home-panel p-5 space-y-3">
                              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                                导入资料时可提取结构脉络，也可以在「线索白板」中手动分区、连线推演。
                              </p>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setShelfOpen(false);
                                    navigate("/knowledge");
                                  }}
                                >
                                  <GitBranch className="h-3.5 w-3.5" />
                                  打开白板
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setShelfOpen(false);
                                    navigate("/galaxy");
                                  }}
                                >
                                  <Compass className="h-3.5 w-3.5" />
                                  浏览星图
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="v2-home-list-panel">
                              {graphs.slice(0, 4).map((g) => (
                                <Link
                                  key={g.id}
                                  to={`/knowledge?graph=${encodeURIComponent(g.id)}`}
                                  onClick={() => setShelfOpen(false)}
                                  className="v2-home-list-row group"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors truncate">
                                      {cleanDisplayTitle(g.title)}
                                    </p>
                                    <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5 tabular-nums">
                                      {g.source_name || formatHumanRelativeTime(g.updated_at || g.created_at)}
                                    </p>
                                  </div>
                                  <GitBranch className="h-3.5 w-3.5 text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
                                </Link>
                              ))}
                            </div>
                          )}
                        </section>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={shelfOpen ? "收起书桌展台" : "向上展开书桌玻璃展台"}
                    aria-expanded={shelfOpen}
                    data-open={shelfOpen ? "true" : "false"}
                    onClick={() => setShelfOpen((v) => !v)}
                    className="v2-home-shelf-trigger v2-pressable"
                  >
                    <Layers className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    <span className="font-medium text-[var(--ink-primary)]">书桌展台</span>
                    <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
                    <span className="tabular-nums text-[var(--ink-secondary)]">
                      {sources.length} 资料 · {totalNotesCount} 随记 · {graphs.length} 白板
                    </span>
                    <ChevronUp
                      className={
                        shelfOpen
                          ? "h-3.5 w-3.5 text-[var(--ink-muted)] rotate-180 transition-transform duration-200"
                          : "h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200"
                      }
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </>
            ) : null}
          </section>
        </div>
      </div>
    </TooltipProvider>
  );
}
