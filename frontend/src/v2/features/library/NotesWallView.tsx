import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Link2,
  Plus,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { SourceSummary } from "../../../types";
import { Button } from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import { cleanDisplayTitle, formatShortDate } from "../../lib/format";
import {
  extractNoteTags,
  formatObjectEmbed,
  parseNoteTokens,
  type NoteObjectEmbed,
} from "../../lib/noteSyntax";
import {
  getAllAnnotations,
  HIGHLIGHT_COLORS,
  useAnnotationStore,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import {
  getAnnotationStyle,
  useNotesExtensionStore,
  type StandaloneNote,
} from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

type UnifiedNoteCard =
  | {
      kind: "annotation";
      id: string;
      color: HighlightColor;
      styleLabel: string;
      primaryText: string;
      secondaryText: string;
      tags: string[];
      pinned: boolean;
      linkCount: number;
      sourceTitle: string;
      updatedAt: string;
      raw: DocumentAnnotation;
    }
  | {
      kind: "standalone";
      id: string;
      color: HighlightColor;
      styleLabel: string;
      primaryText: string;
      secondaryText: string;
      tags: string[];
      pinned: boolean;
      linkCount: number;
      sourceTitle: string;
      updatedAt: string;
      raw: StandaloneNote;
    };

const STYLE_LABELS: Record<string, string> = {
  highlight: "荧光高亮",
  "solid-underline": "实线下划",
  "wavy-underline": "波浪下划",
  "dashed-underline": "虚线下划",
};

function renderInlineRichText(
  text: string,
  onEmbedClick: (embed: NoteObjectEmbed) => void,
  onTagClick: (tag: string) => void,
) {
  const tokens = parseNoteTokens(text);
  return tokens.map((tok, idx) => {
    if (tok.type === "embed") {
      return (
        <button
          key={`e-${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEmbedClick(tok.embed);
          }}
          className="inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium hover:underline"
        >
          {tok.embed.label}
        </button>
      );
    }
    if (tok.type === "tag") {
      return (
        <button
          key={`t-${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTagClick(tok.tag);
          }}
          className="inline-flex items-center mx-0.5 px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--accent)] text-xs"
        >
          #{tok.tag}
        </button>
      );
    }
    return <span key={`s-${idx}`}>{tok.value}</span>;
  });
}

export function NotesWallView({
  sources,
  searchQuery,
  mode = "wall",
}: {
  sources: SourceSummary[];
  searchQuery: string;
  mode?: "wall" | "serendipity";
}) {
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const removeAnnotation = useAnnotationStore((s) => s.removeAnnotation);
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const links = useNotesExtensionStore((s) => s.links);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);
  const updateStandaloneNote = useNotesExtensionStore((s) => s.updateStandaloneNote);
  const setAnnotationPinned = useNotesExtensionStore((s) => s.setAnnotationPinned);
  const removeStandaloneNote = useNotesExtensionStore((s) => s.removeStandaloneNote);
  const removeAnnotationMetadata = useNotesExtensionStore((s) => s.removeAnnotationMetadata);

  const [colorFilter, setColorFilter] = useState<HighlightColor | "all">("all");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [linkedOnly, setLinkedOnly] = useState(false);

  // New standalone note quick composer state
  const [composerTitle, setComposerTitle] = useState("");
  const [composerBody, setComposerBody] = useState("");
  const [composerColor, setComposerColor] = useState<HighlightColor>("sky");
  const [composerExpanded, setComposerExpanded] = useState(false);

  // Serendipity index
  const [serendipityIdx, setSerendipityIdx] = useState(0);

  const sourceById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);

  const linkCountById = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of links) {
      map.set(l.fromId, (map.get(l.fromId) ?? 0) + 1);
      map.set(l.toId, (map.get(l.toId) ?? 0) + 1);
    }
    return map;
  }, [links]);

  const allCards = useMemo<UnifiedNoteCard[]>(() => {
    const out: UnifiedNoteCard[] = [];
    for (const hl of getAllAnnotations(byDoc)) {
      const ext = extensionsById[hl.id];
      const style = getAnnotationStyle(extensionsById, hl.id);
      const inlineTags = extractNoteTags(`${hl.quote} ${hl.note}`);
      const tags = Array.from(new Set([...(ext?.tags ?? []), ...inlineTags]));
      const src = sourceById.get(hl.sourceId);
      out.push({
        kind: "annotation",
        id: hl.id,
        color: hl.color,
        styleLabel: STYLE_LABELS[style] ?? "荧光高亮",
        primaryText: hl.quote,
        secondaryText: hl.note,
        tags,
        pinned: Boolean(ext?.pinned),
        linkCount: linkCountById.get(hl.id) ?? 0,
        sourceTitle: cleanDisplayTitle(src?.title || src?.source_name, "原文摘录"),
        updatedAt: hl.updatedAt,
        raw: hl,
      });
    }
    for (const sn of standaloneNotes) {
      const inlineTags = extractNoteTags(`${sn.title} ${sn.body}`);
      const tags = Array.from(new Set([...sn.tags, ...inlineTags]));
      const src = sn.sourceId ? sourceById.get(sn.sourceId) : undefined;
      out.push({
        kind: "standalone",
        id: sn.id,
        color: sn.color,
        styleLabel: "独立随记",
        primaryText: sn.title || sn.body,
        secondaryText: sn.title ? sn.body : "",
        tags,
        pinned: Boolean(sn.pinned),
        linkCount: linkCountById.get(sn.id) ?? 0,
        sourceTitle: src ? cleanDisplayTitle(src.title || src.source_name) : "随手记录",
        updatedAt: sn.updatedAt,
        raw: sn,
      });
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [byDoc, extensionsById, standaloneNotes, sourceById, linkCountById]);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of allCards) {
      for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
  }, [allCards]);

  const filtered = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return allCards.filter((card) => {
      if (colorFilter !== "all" && card.color !== colorFilter) return false;
      if (tagFilter && !card.tags.includes(tagFilter)) return false;
      if (linkedOnly && card.linkCount === 0) return false;
      if (!needle) return true;
      return (
        card.primaryText.toLowerCase().includes(needle) ||
        card.secondaryText.toLowerCase().includes(needle) ||
        card.sourceTitle.toLowerCase().includes(needle) ||
        card.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
  }, [allCards, colorFilter, tagFilter, linkedOnly, searchQuery]);

  const openAnnotationInDoc = (hl: DocumentAnnotation) => {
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

  const handleEmbedClick = (embed: NoteObjectEmbed) => {
    if (embed.kind === "source") {
      navigate(`/sources/${encodeURIComponent(embed.id)}`);
    } else if (embed.kind === "concept") {
      navigate(`/galaxy?concept=${encodeURIComponent(embed.id)}`);
    } else {
      navigate("/notes");
    }
  };

  const handleSaveStandalone = (e: React.FormEvent) => {
    e.preventDefault();
    const body = composerBody.trim();
    if (!body) return;
    addStandaloneNote({
      title: composerTitle.trim(),
      body,
      color: composerColor,
      tags: extractNoteTags(`${composerTitle} ${body}`),
    });
    setComposerTitle("");
    setComposerBody("");
    setComposerExpanded(false);
    pushToast({ kind: "success", title: "新随记已保存" });
  };

  const insertSourceEmbed = (src: SourceSummary) => {
    const title = cleanDisplayTitle(src.title || src.source_name);
    const token = formatObjectEmbed("source", src.id, title);
    setComposerBody((prev) => (prev ? `${prev} ${token}` : token));
    setComposerExpanded(true);
  };

  // Serendipity Focus Mode (mymind inspired)
  if (mode === "serendipity") {
    if (allCards.length === 0) {
      return (
        <div className="v2-serendipity-stage">
          <div className="v2-serendipity-card text-center space-y-3">
            <StickyNote className="h-6 w-6 mx-auto text-[var(--accent)]" />
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
              重逢漫游还没有素材
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
              在阅读文档时划下重点，或在随记墙写下灵感；这里会在柔焦画布中为你随机唤醒旧日笔记。
            </p>
            <Button size="sm" variant="primary" onClick={() => navigate("/notes")}>
              去随记墙写第一条
            </Button>
          </div>
        </div>
      );
    }

    const current = allCards[serendipityIdx % allCards.length];
    const colorInfo =
      HIGHLIGHT_COLORS.find((c) => c.id === current.color) ?? HIGHLIGHT_COLORS[0];

    return (
      <div className="v2-serendipity-stage">
        {/* Softly Blurred Ambient Memory Cards Field (mymind Serendipity) */}
        <div aria-hidden="true" className="v2-serendipity-blur-layer">
          <div
            className="absolute rounded-2xl bg-[var(--bg-elevated)] shadow-lg"
            style={{ width: 160, height: 190, top: "8%", left: "6%" }}
          />
          <div
            className="absolute rounded-2xl shadow-lg"
            style={{ width: 170, height: 140, top: "10%", right: "8%", backgroundColor: "rgba(253, 230, 138, 0.72)" }}
          />
          <div
            className="absolute rounded-2xl shadow-lg"
            style={{ width: 150, height: 180, bottom: "10%", left: "10%", backgroundColor: "rgba(191, 219, 254, 0.72)" }}
          />
          <div
            className="absolute rounded-2xl shadow-lg"
            style={{ width: 165, height: 170, bottom: "8%", right: "9%", backgroundColor: "rgba(254, 205, 211, 0.72)" }}
          />
        </div>

        {/* Luminous Razor-Sharp Center Memory Card */}
        <div className="v2-serendipity-card space-y-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: colorInfo.swatch }}
              />
              {current.sourceTitle}
            </span>
            <span className="tabular-nums inline-flex items-center gap-2">
              {current.pinned ? (
                <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium">
                  已留存
                </span>
              ) : null}
              <span>
                {(serendipityIdx % allCards.length) + 1} / {allCards.length}
              </span>
            </span>
          </div>

          <div className="reader-serif text-3xl leading-none" style={{ color: "var(--coral)" }}>
            “
          </div>

          <blockquote className="reader-serif text-lg sm:text-xl leading-9 text-[var(--ink-primary)]">
            {renderInlineRichText(current.primaryText, handleEmbedClick, (tag) => {
              setTagFilter(tag);
              navigate(`/notes?tag=${encodeURIComponent(tag)}`);
            })}
          </blockquote>

          <div className="reader-serif text-3xl leading-none" style={{ color: "var(--coral)" }}>
            ”
          </div>

          {current.secondaryText ? (
            <p className="rounded-xl bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--ink-secondary)] leading-relaxed text-left">
              {renderInlineRichText(current.secondaryText, handleEmbedClick, (tag) => {
                setTagFilter(tag);
                navigate(`/notes?tag=${encodeURIComponent(tag)}`);
              })}
            </p>
          ) : null}

          <div className="pt-2 flex items-center justify-center gap-3 text-xs text-[var(--ink-muted)]">
            {current.kind === "annotation" ? (
              <button
                type="button"
                onClick={() => openAnnotationInDoc(current.raw)}
                className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline font-medium"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                回到原文定位
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/ask?question=${encodeURIComponent(`请结合我的资料库延伸解读这段笔记：\n\n> ${current.primaryText.slice(0, 260)}`)}`,
                )
              }
              className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              问 AI 延伸
            </button>
          </div>
        </div>

        {/* mymind Frosted Circular Glass Orbs (放回 / 留存) */}
        <div className="relative z-10 mt-8 flex items-center gap-6">
          <button
            type="button"
            onClick={() => setSerendipityIdx((n) => (n + 1) % allCards.length)}
            className="v2-serendipity-orb text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            放回
          </button>
          <button
            type="button"
            onClick={() => {
              if (current.kind === "annotation") {
                setAnnotationPinned(current.id, true);
              } else {
                updateStandaloneNote(current.id, { pinned: true });
              }
              pushToast({
                kind: "success",
                title: current.pinned
                  ? "已在置顶收藏中保留，切换下一条记忆重逢"
                  : "已留存至置顶收藏，切换下一条记忆重逢",
              });
              setSerendipityIdx((n) => (n + 1) % allCards.length);
            }}
            className="v2-serendipity-orb text-[var(--ink-primary)] font-semibold"
          >
            {current.pinned ? "已留存" : "留存"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Zero-Friction Standalone Note Composer (Bear + Capacities Syntax) */}
      <form
        onSubmit={handleSaveStandalone}
        className="rounded-2xl bg-[var(--bg-app)] p-4 space-y-3 transition-colors"
      >
        {composerExpanded ? (
          <input
            value={composerTitle}
            onChange={(e) => setComposerTitle(e.target.value)}
            placeholder="随记标题（可选）"
            className="w-full bg-transparent text-sm font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
        ) : null}

        <textarea
          rows={composerExpanded ? 3 : 2}
          value={composerBody}
          onFocus={() => setComposerExpanded(true)}
          onChange={(e) => setComposerBody(e.target.value)}
          placeholder="写一条随时可检索的个人随记… 用 #标签# 分类，或点击下方嵌入资料对象胶囊"
          className="w-full bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none resize-none leading-relaxed"
        />

        {composerExpanded ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setComposerColor(c.id)}
                    className={cn(
                      "h-4 w-4 rounded-full transition-transform",
                      composerColor === c.id
                        ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                        : "opacity-65 hover:opacity-100",
                    )}
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>

              {sources.length > 0 ? (
                <select
                  aria-label="嵌入资料引用"
                  defaultValue=""
                  onChange={(e) => {
                    const src = sources.find((s) => s.id === e.target.value);
                    if (src) insertSourceEmbed(src);
                    e.target.value = "";
                  }}
                  className="h-7 px-2.5 rounded-full bg-[var(--bg-surface)] text-xs text-[var(--ink-secondary)] border border-[var(--border-default)] focus:outline-none"
                >
                  <option value="">+ 嵌入资料对象…</option>
                  {sources.slice(0, 15).map((s) => (
                    <option key={s.id} value={s.id}>
                      {cleanDisplayTitle(s.title || s.source_name).slice(0, 32)}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setComposerExpanded(false);
                  setComposerTitle("");
                  setComposerBody("");
                }}
              >
                取消
              </Button>
              <Button size="sm" variant="primary" type="submit" disabled={!composerBody.trim()}>
                <Plus className="h-3.5 w-3.5" />
                保存随记
              </Button>
            </div>
          </div>
        ) : null}
      </form>

      {/* Lightweight Filter Bar: Color + #Tags + Linked */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setColorFilter("all")}
            className={cn(
              "h-7 px-3 rounded-full text-xs font-medium transition-colors",
              colorFilter === "all"
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
            )}
          >
            全部 ({allCards.length})
          </button>
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setColorFilter((cur) => (cur === c.id ? "all" : c.id))}
              className={cn(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs transition-colors",
                colorFilter === c.id
                  ? "bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-medium"
                  : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.swatch }} />
              {c.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setLinkedOnly((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs transition-colors",
              linkedOnly
                ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
            )}
          >
            <Link2 className="h-3 w-3" />
            已连线
          </button>
        </div>

        {allTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            {allTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter((cur) => (cur === tag ? "" : tag))}
                className={cn(
                  "h-6 px-2.5 rounded-full text-xs transition-colors",
                  tagFilter === tag
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                )}
              >
                #{tag} ({count})
              </button>
            ))}
            {tagFilter ? (
              <button
                type="button"
                aria-label="清除标签筛选"
                onClick={() => setTagFilter("")}
                className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Content-First Notes Stream */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-app)] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            {allCards.length === 0 ? "随记墙还是空的" : "当前筛选条件下没有匹配的随记"}
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            {allCards.length === 0
              ? "在上方直接写一条随记，或在阅读资料时划词高亮、拖入串联板。"
              : "尝试清空颜色、标签或关键词筛选条件。"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((card) => {
            const colorInfo =
              HIGHLIGHT_COLORS.find((c) => c.id === card.color) ?? HIGHLIGHT_COLORS[0];
            return (
              <article
                key={card.id}
                className="v2-content-card group p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: colorInfo.swatch }}
                      />
                      {card.styleLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {card.linkCount > 0 ? (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] tabular-nums">
                          <Link2 className="h-3 w-3" />
                          {card.linkCount}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-label="删除随记"
                        onClick={() => {
                          if (card.kind === "annotation") {
                            removeAnnotation(card.raw.sourceId, card.raw.versionId, card.id);
                            removeAnnotationMetadata(card.id);
                          } else {
                            removeStandaloneNote(card.id);
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] transition-opacity"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p
                    className="pl-3 border-l-2 text-sm leading-relaxed text-[var(--ink-primary)] line-clamp-5"
                    style={{ borderLeftColor: colorInfo.swatch }}
                  >
                    {renderInlineRichText(card.primaryText, handleEmbedClick, setTagFilter)}
                  </p>

                  {card.secondaryText ? (
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-4">
                      {renderInlineRichText(card.secondaryText, handleEmbedClick, setTagFilter)}
                    </p>
                  ) : null}
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="truncate">
                    {card.sourceTitle} · {formatShortDate(card.updatedAt)}
                  </span>
                  {card.kind === "annotation" ? (
                    <button
                      type="button"
                      onClick={() => openAnnotationInDoc(card.raw)}
                      className="shrink-0 inline-flex items-center gap-0.5 font-medium text-[var(--accent)] hover:underline"
                    >
                      原文
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
