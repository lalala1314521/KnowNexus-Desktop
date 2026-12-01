import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  FileText,
  GitBranch,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  X,
} from "lucide-react";
import type { SourceSummary } from "../../../types";
import { useGraphsQuery, useSourcesQuery } from "../../api/queries";
import { AssociativeGlyph } from "../../components/ui/AssociativeGlyphs";
import { Button } from "../../components/ui/Button";
import { LibraryEmptyArt } from "../../components/ui/EmptyIllustrations";
import { cleanDisplayTitle, formatShortDate, sourceTypeLabel } from "../../lib/format";
import {
  getAllAnnotations,
  HIGHLIGHT_COLORS,
  useAnnotationStore,
} from "../../stores/annotationStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/home.css";
import { OrbitCardsRing, type OrbitCardItem } from "./OrbitCardsRing";

const SOURCE_ACCENTS = ["#1e56a0", "#0f766e", "#d97706", "#7c3aed", "#0284c7", "#be185d"];

function pickAccent(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return SOURCE_ACCENTS[(h >>> 0) % SOURCE_ACCENTS.length];
}

export default function HomePage() {
  const navigate = useNavigate();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const readingProgress = useUiStore((s) => s.readingProgressBySource);
  const pushToast = useUiStore((s) => s.pushToast);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const hydrateMultipleFromServer = useAnnotationStore((s) => s.hydrateMultipleFromServer);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);

  const { data: sources = [], isLoading: sourcesLoading } = useSourcesQuery(false);
  const { data: graphs = [] } = useGraphsQuery(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [quickNoteBody, setQuickNoteBody] = useState("");
  const hydratedKeysRef = useRef<Set<string>>(new Set());

  // Gently hydrate annotations for recent sources so the Orbit Ring & Search reflect real highlights
  useEffect(() => {
    if (sources.length === 0) return;
    const existing = useAnnotationStore.getState().byDoc;
    const pending: Array<{ sourceId: string; versionId: string }> = [];
    for (const s of sources.slice(0, 8)) {
      if (!s.latest_version_id) continue;
      const key = `${s.id}:${s.latest_version_id}`;
      if (existing[key] || hydratedKeysRef.current.has(key)) continue;
      hydratedKeysRef.current.add(key);
      pending.push({ sourceId: s.id, versionId: s.latest_version_id });
    }
    if (pending.length > 0) {
      void hydrateMultipleFromServer(pending, 3);
    }
  }, [sources, hydrateMultipleFromServer]);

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

  // Build authentic Cosmos Orbit cards from real user sources + highlights + standalone notes
  const orbitItems = useMemo<OrbitCardItem[]>(() => {
    const list: OrbitCardItem[] = [];
    for (const src of sources.slice(0, 4)) {
      list.push({
        id: `src-${src.id}`,
        kind: "source",
        title: cleanDisplayTitle(src.title || src.source_name),
        excerpt: src.summary || "",
        accent: pickAccent(src.id),
        badge: sourceTypeLabel(src.type),
        onClick: () => openSource(src),
      });
    }
    for (const hl of allHighlights.slice(0, 3)) {
      const src = sourceById.get(hl.sourceId);
      const colorInfo = HIGHLIGHT_COLORS.find((c) => c.id === hl.color) ?? HIGHLIGHT_COLORS[0];
      list.push({
        id: `hl-${hl.id}`,
        kind: "note",
        title: hl.quote.slice(0, 56),
        excerpt: hl.note || cleanDisplayTitle(src?.title || src?.source_name, "原文摘录"),
        accent: colorInfo.swatch,
        badge: "摘录随记",
        onClick: () => openHighlight(hl),
      });
    }
    for (const sn of standaloneNotes.slice(0, 2)) {
      const colorInfo = HIGHLIGHT_COLORS.find((c) => c.id === sn.color) ?? HIGHLIGHT_COLORS[2];
      list.push({
        id: `sn-${sn.id}`,
        kind: "note",
        title: sn.title || sn.body.slice(0, 48),
        excerpt: sn.title ? sn.body : "",
        accent: colorInfo.swatch,
        badge: "随手记",
        onClick: () => navigate(`/notes?id=${encodeURIComponent(sn.id)}`),
      });
    }
    return list.slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources, allHighlights, standaloneNotes, sourceById]);

  // Real-time cross-object instant search results (spring-reveal under elastic underline)
  const searchMatches = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) return [];
    const results: Array<{
      id: string;
      kind: "source" | "highlight" | "note" | "graph";
      title: string;
      preview: string;
      meta: string;
      onOpen: () => void;
    }> = [];

    for (const src of sources) {
      const title = cleanDisplayTitle(src.title || src.source_name);
      if (
        title.toLowerCase().includes(needle) ||
        (src.summary || "").toLowerCase().includes(needle) ||
        sourceTypeLabel(src.type).toLowerCase().includes(needle)
      ) {
        results.push({
          id: `s-${src.id}`,
          kind: "source",
          title,
          preview: src.summary || "点击直接进入无边框阅读与 AI 伴读",
          meta: sourceTypeLabel(src.type),
          onOpen: () => openSource(src),
        });
      }
      if (results.length >= 6) break;
    }

    for (const hl of allHighlights) {
      if (
        hl.quote.toLowerCase().includes(needle) ||
        hl.note.toLowerCase().includes(needle)
      ) {
        const src = sourceById.get(hl.sourceId);
        results.push({
          id: `h-${hl.id}`,
          kind: "highlight",
          title: hl.quote.slice(0, 72),
          preview: hl.note || cleanDisplayTitle(src?.title || src?.source_name, "点击直跳原文定位"),
          meta: "划线摘录",
          onOpen: () => openHighlight(hl),
        });
      }
      if (results.length >= 9) break;
    }

    for (const sn of standaloneNotes) {
      if (
        sn.title.toLowerCase().includes(needle) ||
        sn.body.toLowerCase().includes(needle) ||
        sn.tags.some((t) => t.toLowerCase().includes(needle))
      ) {
        results.push({
          id: `n-${sn.id}`,
          kind: "note",
          title: sn.title || sn.body.slice(0, 64),
          preview: sn.title ? sn.body : "独立随记",
          meta: "随记",
          onOpen: () => navigate(`/notes?id=${encodeURIComponent(sn.id)}`),
        });
      }
      if (results.length >= 11) break;
    }

    for (const g of graphs) {
      const title = cleanDisplayTitle(g.title);
      if (title.toLowerCase().includes(needle)) {
        results.push({
          id: `g-${g.id}`,
          kind: "graph",
          title,
          preview: g.source_name || "打开刑侦线索白板查看概念与关系",
          meta: "线索白板",
          onOpen: () => navigate(`/knowledge?graph=${encodeURIComponent(g.id)}`),
        });
      }
      if (results.length >= 12) break;
    }

    return results.slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, sources, allHighlights, standaloneNotes, graphs, sourceById]);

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
      color: string;
      updatedAt: string;
      sourceLabel: string;
      onOpen: () => void;
    };
    const out: UnifiedItem[] = [];
    for (const hl of allHighlights.slice(0, 6)) {
      const src = sourceById.get(hl.sourceId);
      const colorInfo = HIGHLIGHT_COLORS.find((c) => c.id === hl.color) ?? HIGHLIGHT_COLORS[0];
      out.push({
        id: hl.id,
        text: hl.quote,
        subtext: hl.note,
        color: colorInfo.swatch,
        updatedAt: hl.updatedAt,
        sourceLabel: cleanDisplayTitle(src?.title || src?.source_name, "原文摘录"),
        onOpen: () => openHighlight(hl),
      });
    }
    for (const sn of standaloneNotes.slice(0, 6)) {
      const colorInfo = HIGHLIGHT_COLORS.find((c) => c.id === sn.color) ?? HIGHLIGHT_COLORS[2];
      out.push({
        id: sn.id,
        text: sn.title ? `${sn.title} — ${sn.body}` : sn.body,
        subtext: sn.tags.map((t) => `#${t}`).join(" "),
        color: colorInfo.swatch,
        updatedAt: sn.updatedAt,
        sourceLabel: "独立随记",
        onOpen: () => navigate(`/notes?id=${encodeURIComponent(sn.id)}`),
      });
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allHighlights, standaloneNotes, sourceById]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      navigate("/ask");
      return;
    }
    navigate(`/ask?question=${encodeURIComponent(q)}`);
  };

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const body = quickNoteBody.trim();
    if (!body) return;
    addStandaloneNote({ body, color: "sky" });
    setQuickNoteBody("");
    setQuickNoteOpen(false);
    pushToast({ kind: "success", title: "已收入随记墙" });
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-surface)]">
      {/* Cosmos Pure Gallery Explore Stage */}
      <section className="v2-home-hero px-6 sm:px-10 pt-10 pb-12">
        <OrbitCardsRing items={orbitItems} />

        <div className="relative z-10 w-full max-w-xl mx-auto flex flex-col items-center text-center space-y-6">
          <h1
            className="text-3xl sm:text-4xl font-bold text-[var(--ink-primary)] leading-tight"
            style={{ letterSpacing: "-0.025em" }}
          >
            探索下一个灵感脉络
          </h1>

          {/* Cosmos Floating Frosted Prism Pill Search */}
          <form onSubmit={handleSearchSubmit} className="w-full max-w-lg">
            <div className="v2-cosmos-pill h-12 px-4 rounded-full flex items-center gap-3">
              <Search className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜书籍、随记、概念，或回车直接向 AI 提问…"
                aria-label="全局检索或向 AI 提问"
                className="flex-1 min-w-0 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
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
                <kbd className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-xs font-sans text-[var(--ink-muted)] shrink-0">
                  ⌘K
                </kbd>
              )}
              <button
                type="submit"
                title="回车语义提问 AI"
                aria-label="向 AI 提问"
                className="v2-prism-dot h-7 w-7 rounded-full inline-flex items-center justify-center text-white shrink-0 hover:scale-105 transition-transform"
              >
                <Sparkles className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          {/* Spring-Reveal Live Search Results Under Underline */}
          {searchQuery.trim() ? (
            <div className="w-full max-w-2xl text-left space-y-2 pt-1">
              {searchMatches.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {searchMatches.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      style={{ animationDelay: `${idx * 35}ms` }}
                      onClick={item.onOpen}
                      className="v2-reveal-card v2-soft-card p-3.5 text-left flex flex-col justify-between gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="font-medium text-[var(--accent)]">{item.meta}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </div>
                      <p className="text-sm font-medium text-[var(--ink-primary)] line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                        {item.preview}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="v2-reveal-card rounded-2xl bg-[var(--bg-app)] p-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-[var(--ink-secondary)]">
                    未找到字面匹配的本地条目，按回车或点击右侧直接让 AI 语义检索全部资料。
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/ask?question=${encodeURIComponent(searchQuery.trim())}`)}
                  >
                    语义提问
                  </Button>
                </div>
              )}
            </div>
          ) : (
            /* Lightweight Quick Action Pills */
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                放入资料
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setQuickNoteOpen((v) => !v)}
              >
                <StickyNote className="h-3.5 w-3.5 text-[var(--warm)]" />
                记一条随记
              </Button>
              <Button size="sm" variant="ghost" onClick={() => navigate("/notes")}>
                <AssociativeGlyph kind="notes" />
                打开随记墙
              </Button>
              <Button size="sm" variant="ghost" onClick={() => navigate("/knowledge")}>
                <AssociativeGlyph kind="board" />
                进入线索白板
              </Button>
            </div>
          )}

          {/* Inline Zero-Friction Quick Note Composer */}
          {quickNoteOpen ? (
            <form
              onSubmit={handleSaveQuickNote}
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
                  保存后可在「资料与笔记 → 随记墙」检索与连线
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
        </div>
      </section>

      {/* Below-the-Fold Clean Workspace Stream */}
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pb-14 space-y-10">
        {/* Continue Reading */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AssociativeGlyph kind="library" />
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">继续研读</h2>
            </div>
            <Link
              to="/sources"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              全部资料（{sources.length}）
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {sourcesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-36 rounded-2xl v2-skeleton" />
              ))}
            </div>
          ) : continueSources.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-app)] p-8 text-center space-y-3">
              <div className="flex justify-center">
                <LibraryEmptyArt />
              </div>
              <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                放入第一份论文、笔记或网页文章
              </h3>
              <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto leading-relaxed">
                支持直接把 PDF、DOCX、Markdown、HTML 或 Obsidian 笔记库拖进窗口，开启无边框精读与 AI 伴读。
              </p>
              <Button variant="primary" size="sm" onClick={() => setImportOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                放入第一份资料
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {continueSources.map((source) => {
                const title = cleanDisplayTitle(source.title || source.source_name);
                const pct = readingProgress[source.id] ?? 0;
                const accent = pickAccent(source.id);
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => openSource(source)}
                    className="v2-soft-card group p-4 text-left flex flex-col justify-between min-h-36"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: accent }}
                          />
                          {sourceTypeLabel(source.type)}
                        </span>
                        <span className="text-[var(--ink-muted)] tabular-nums">
                          {pct > 0 ? `${pct}%` : formatShortDate(source.captured_at)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--ink-primary)] line-clamp-2 leading-snug group-hover:text-[var(--accent)] transition-colors">
                        {title}
                      </h3>
                      {source.summary ? (
                        <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                          {source.summary}
                        </p>
                      ) : null}
                    </div>
                    <div className="pt-3 space-y-1.5">
                      <div className="h-1 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct > 0 ? Math.max(8, pct) : 0}%`,
                            backgroundColor: pct >= 95 ? "var(--ok)" : accent,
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

        {/* Bottom 2-Column Row: Recent Notes (First-Class) & Recent Investigation Boards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AssociativeGlyph kind="notes" />
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                  最近随记与摘录
                </h2>
              </div>
              <Link
                to="/notes"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                进入随记墙（{allHighlights.length + standaloneNotes.length}）
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recentNotes.length === 0 ? (
              <div className="rounded-2xl bg-[var(--bg-app)] p-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  阅读时划词标注，或点上方「记一条随记」，所有想法会自动汇总于此并支持点击直跳原文。
                </p>
                <Button size="sm" variant="secondary" onClick={() => setQuickNoteOpen(true)}>
                  记第一条随记
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {recentNotes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onOpen}
                    className="v2-soft-card p-4 text-left flex flex-col justify-between gap-2.5"
                  >
                    <p
                      className="pl-3 border-l-2 text-sm text-[var(--ink-primary)] leading-relaxed line-clamp-3"
                      style={{ borderLeftColor: item.color }}
                    >
                      {item.text}
                    </p>
                    {item.subtext ? (
                      <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">
                        {item.subtext}
                      </p>
                    ) : null}
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] pt-1">
                      <span className="truncate inline-flex items-center gap-1">
                        <FileText className="h-3 w-3 shrink-0" />
                        {item.sourceLabel}
                      </span>
                      <span className="text-[var(--accent)] shrink-0">直跳定位 →</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AssociativeGlyph kind="board" />
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">线索白板</h2>
              </div>
              <Link
                to="/knowledge"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                全部白板（{graphs.length}）
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {graphs.length === 0 ? (
              <div className="rounded-2xl bg-[var(--bg-app)] p-6 space-y-3">
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  导入资料时可提取结构脉络，也可以在「线索白板」中手动分区、连线并对照原文推演。
                </p>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => navigate("/knowledge")}>
                    <GitBranch className="h-3.5 w-3.5" />
                    打开白板
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => navigate("/galaxy")}>
                    <Compass className="h-3.5 w-3.5" />
                    浏览星图
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {graphs.slice(0, 4).map((g) => (
                  <Link
                    key={g.id}
                    to={`/knowledge?graph=${encodeURIComponent(g.id)}`}
                    className="v2-soft-card p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
                        {cleanDisplayTitle(g.title)}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                        {g.source_name || formatShortDate(g.updated_at || g.created_at)}
                      </p>
                    </div>
                    <GitBranch className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
