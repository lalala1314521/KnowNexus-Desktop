import { noteEntry } from "../../lib/assistantEntry";
import { flushAllPendingWrites } from "../../lib/flushRegistry";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronLeft,
  FolderTree,
  Layers,
  LayoutGrid,
  Link2,
  PenLine,
  Pin,
  Plus,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { SourceSummary } from "../../../types";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import {
  GlassNoteDeck,
  LiquidGlassDock,
  formatHumanRelativeTime,
  resolvePaperFormatColor,
} from "../../components/tactile";
import { Button } from "../../components/ui/Button";
import { CompactSelect, type SelectOption } from "../../components/ui/Select";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { cn } from "../../lib/cn";
import { cleanDisplayTitle, cleanPlainSummary, resolveSourceFormat } from "../../lib/format";
import { useFlipList } from "../../lib/motion";
import {
  extractNoteTags,
  formatObjectEmbed,
  parseNoteTokens,
  type NoteObjectEmbed,
} from "../../lib/noteSyntax";
import { matchesTagPrefix, normalizeTagPath, stripInlineTag } from "../../lib/tagTree";
import { deleteAnnotationWithUndo, deleteNoteWithUndo } from "../../lib/trashActions";
import {
  getAllAnnotations,
  HIGHLIGHT_COLORS,
  useAnnotationStore,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import {
  getAnnotationStyle,
  useNotesExtensionStore,
  type StandaloneNote,
} from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import { NoteTagOrganizerDialog } from "../notes/NoteTagOrganizerDialog";
import "../../styles/library.css";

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

type NoteColorFilter = HighlightColor | "all";
type NoteSortMode = "updated" | "pinned";
type WallLayoutMode = "cards" | "decks";
type DeckGroupBy = "source" | "tag";

type NoteDeckGroup = {
  key: string;
  label: string;
  tone: string;
  cards: UnifiedNoteCard[];
  previewLines: string[];
  subtitle: string;
  isFallback: boolean;
  latestUpdatedAt: string;
};

const DECK_TAG_PALETTE = [
  "#2563eb",
  "#0d9488",
  "#d97706",
  "#7c3aed",
  "#cf4b3f",
  "#0284c7",
] as const;

function pickDeckTagTone(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return DECK_TAG_PALETTE[(hash >>> 0) % DECK_TAG_PALETTE.length];
}

const STYLE_LABELS: Record<string, string> = {
  highlight: "荧光高亮",
  "solid-underline": "实线下划",
  "wavy-underline": "波浪下划",
  "dashed-underline": "虚线下划",
};

const COLOR_FILTER_OPTIONS: ReadonlyArray<SelectOption<NoteColorFilter>> = [
  { value: "all", label: "全部颜色" },
  ...HIGHLIGHT_COLORS.map((c) => ({ value: c.id, label: c.label })),
];

const SORT_OPTIONS: ReadonlyArray<SelectOption<NoteSortMode>> = [
  { value: "updated", label: "最近更新" },
  { value: "pinned", label: "置顶优先" },
];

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
  activeTag,
  onTagChange,
}: {
  sources: SourceSummary[];
  searchQuery: string;
  mode?: "wall" | "serendipity";
  activeTag?: string | null;
  onTagChange?: (tag: string | null) => void;
}) {
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const updateAnnotationNote = useAnnotationStore((s) => s.updateNote);
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const links = useNotesExtensionStore((s) => s.links);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);
  const updateStandaloneNote = useNotesExtensionStore((s) => s.updateStandaloneNote);
  const setAnnotationPinned = useNotesExtensionStore((s) => s.setAnnotationPinned);
  const setAnnotationTags = useNotesExtensionStore((s) => s.setAnnotationTags);

  const [tagOrganizerCardId, setTagOrganizerCardId] = useState<string | null>(null);

  const [colorFilter, setColorFilter] = useState<NoteColorFilter>("all");
  const [sortMode, setSortMode] = useState<NoteSortMode>("updated");
  const [localTagFilter, setLocalTagFilter] = useState<string>("");
  const isTagControlled = onTagChange !== undefined;
  const tagFilter = isTagControlled ? (activeTag ?? "") : localTagFilter;
  const applyTagFilter = (next: string) => {
    if (isTagControlled) {
      onTagChange(next || null);
    } else {
      setLocalTagFilter(next);
    }
  };
  const [linkedOnly, setLinkedOnly] = useState(false);

  // New standalone note quick composer state
  const [composerTitle, setComposerTitle] = useState("");
  const [composerBody, setComposerBody] = useState("");
  const [composerColor, setComposerColor] = useState<HighlightColor>("sky");
  const [composerExpanded, setComposerExpanded] = useState(false);

  // Card wall layout mode (flat cards vs frosted index note decks)
  const [wallLayout, setWallLayout] = useState<WallLayoutMode>("cards");
  const [deckGroupBy, setDeckGroupBy] = useState<DeckGroupBy>("source");
  const [openDeckKey, setOpenDeckKey] = useState<string | null>(null);

  // Serendipity history trail & optical dock magnetic pulse counter
  const [serendipityTrail, setSerendipityTrail] = useState<string[]>([]);
  const [serendipityPos, setSerendipityPos] = useState(0);
  const [dockPulseNonce, setDockPulseNonce] = useState(0);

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
        styleLabel: "随记",
        primaryText: sn.title || sn.body,
        secondaryText: sn.title ? sn.body : "",
        tags,
        pinned: Boolean(sn.pinned),
        linkCount: linkCountById.get(sn.id) ?? 0,
        sourceTitle: src ? cleanDisplayTitle(src.title || src.source_name) : "随记",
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
    const list = allCards.filter((card) => {
      if (colorFilter !== "all" && card.color !== colorFilter) return false;
      if (tagFilter && !matchesTagPrefix(card.tags, tagFilter)) return false;
      if (linkedOnly && card.linkCount === 0) return false;
      if (!needle) return true;
      return (
        card.primaryText.toLowerCase().includes(needle) ||
        card.secondaryText.toLowerCase().includes(needle) ||
        card.sourceTitle.toLowerCase().includes(needle) ||
        card.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
    if (sortMode === "pinned") {
      return [...list].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    }
    return list;
  }, [allCards, colorFilter, tagFilter, linkedOnly, searchQuery, sortMode]);

  const embedOptions = useMemo<ReadonlyArray<SelectOption<string>>>(
    () =>
      sources.slice(0, 15).map((s) => ({
        value: s.id,
        label: cleanDisplayTitle(s.title || s.source_name).slice(0, 32),
      })),
    [sources],
  );

  const noteDecks = useMemo<NoteDeckGroup[]>(() => {
    const buckets = new Map<
      string,
      {
        key: string;
        label: string;
        tone: string;
        cards: UnifiedNoteCard[];
        isFallback: boolean;
        latestUpdatedAt: string;
      }
    >();

    const pushToBucket = (
      key: string,
      label: string,
      tone: string,
      card: UnifiedNoteCard,
      isFallback: boolean,
    ) => {
      const existing = buckets.get(key);
      if (existing) {
        existing.cards.push(card);
        if (card.updatedAt > existing.latestUpdatedAt) {
          existing.latestUpdatedAt = card.updatedAt;
        }
      } else {
        buckets.set(key, {
          key,
          label,
          tone,
          cards: [card],
          isFallback,
          latestUpdatedAt: card.updatedAt,
        });
      }
    };

    for (const card of filtered) {
      if (deckGroupBy === "source") {
        const boundSourceId =
          card.kind === "annotation" ? card.raw.sourceId : card.raw.sourceId || "";
        if (boundSourceId) {
          const src = sourceById.get(boundSourceId);
          const tone = src
            ? resolvePaperFormatColor(resolveSourceFormat(src))
            : "#3b82f6";
          pushToBucket(`src:${boundSourceId}`, card.sourceTitle, tone, card, false);
        } else {
          pushToBucket("standalone:root", "独立随记", "#3b82f6", card, true);
        }
      } else {
        const topTags = Array.from(
          new Set(
            card.tags
              .map((t) => normalizeTagPath(t).split("/")[0])
              .filter(Boolean),
          ),
        );
        if (topTags.length === 0) {
          pushToBucket("tag:__untagged__", "独立随记", "#64748b", card, true);
        } else {
          for (const rootTag of topTags) {
            pushToBucket(
              `tag:${rootTag}`,
              `#${rootTag}`,
              pickDeckTagTone(rootTag),
              card,
              false,
            );
          }
        }
      }
    }

    return Array.from(buckets.values())
      .map((bucket): NoteDeckGroup => ({
        ...bucket,
        previewLines: bucket.cards.slice(0, 3).map(
          (c) =>
            cleanPlainSummary(c.primaryText, 64) ||
            cleanPlainSummary(c.secondaryText, 64) ||
            "空白随记",
        ),
        subtitle: `最近更新 · ${formatHumanRelativeTime(bucket.latestUpdatedAt)}`,
      }))
      .sort((a, b) => {
        if (a.isFallback !== b.isFallback) return a.isFallback ? 1 : -1;
        if (b.cards.length !== a.cards.length) return b.cards.length - a.cards.length;
        return b.latestUpdatedAt.localeCompare(a.latestUpdatedAt);
      });
  }, [filtered, deckGroupBy, sourceById]);

  const activeDeck = useMemo(
    () => (openDeckKey ? noteDecks.find((d) => d.key === openDeckKey) ?? null : null),
    [noteDecks, openDeckKey],
  );

  const visibleWallCards = useMemo(
    () => (wallLayout === "decks" && activeDeck ? activeDeck.cards : filtered),
    [wallLayout, activeDeck, filtered],
  );

  const flipKeys = useMemo(() => visibleWallCards.map((card) => card.id), [visibleWallCards]);
  const getCardFlipRef = useFlipList<HTMLElement>(flipKeys);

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

  const allTagLists = useMemo(() => allCards.map((c) => c.tags), [allCards]);

  const cardById = useMemo(() => new Map(allCards.map((c) => [c.id, c])), [allCards]);

  const serendipityCurrent = useMemo(() => {
    if (allCards.length === 0) return null;
    const id = serendipityTrail[serendipityPos];
    return (id ? cardById.get(id) : undefined) ?? allCards[0] ?? null;
  }, [allCards, cardById, serendipityTrail, serendipityPos]);

  const serendipityCurrentIdx = useMemo(() => {
    if (!serendipityCurrent) return 0;
    const idx = allCards.findIndex((c) => c.id === serendipityCurrent.id);
    return idx >= 0 ? idx : 0;
  }, [allCards, serendipityCurrent]);

  const prevSerendipityPos = useMemo(() => {
    for (let i = serendipityPos - 1; i >= 0; i -= 1) {
      if (cardById.has(serendipityTrail[i])) return i;
    }
    return -1;
  }, [serendipityPos, serendipityTrail, cardById]);

  const handleSerendipityNext = useCallback(() => {
    setDockPulseNonce((n) => n + 1);
    if (!serendipityCurrent || allCards.length <= 1) return;

    const baseTrail =
      serendipityTrail.length > 0 && serendipityTrail[serendipityPos] === serendipityCurrent.id
        ? serendipityTrail.slice(0, serendipityPos + 1)
        : [serendipityCurrent.id];

    const visited = new Set(baseTrail);
    const unvisited = allCards.filter(
      (c) => c.id !== serendipityCurrent.id && !visited.has(c.id),
    );
    const pool =
      unvisited.length > 0
        ? unvisited
        : allCards.filter((c) => c.id !== serendipityCurrent.id);
    if (pool.length === 0) return;

    const picked = pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
    const nextTrail = [...baseTrail, picked.id].slice(-60);
    setSerendipityTrail(nextTrail);
    setSerendipityPos(nextTrail.length - 1);
  }, [allCards, serendipityCurrent, serendipityTrail, serendipityPos]);

  const handleSerendipityPrev = useCallback(() => {
    if (prevSerendipityPos < 0) return;
    setSerendipityPos(prevSerendipityPos);
  }, [prevSerendipityPos]);

  const handleToggleSerendipityPin = useCallback(() => {
    if (!serendipityCurrent) return;
    const nextPinned = !serendipityCurrent.pinned;
    if (serendipityCurrent.kind === "annotation") {
      setAnnotationPinned(serendipityCurrent.id, nextPinned);
    } else {
      updateStandaloneNote(serendipityCurrent.id, { pinned: nextPinned });
    }
    pushToast({
      kind: "success",
      title: nextPinned ? "已置顶收藏" : "已取消置顶收藏",
    });
  }, [serendipityCurrent, setAnnotationPinned, updateStandaloneNote, pushToast]);

  useEffect(() => {
    if (mode !== "serendipity" || tagOrganizerCardId || allCards.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const isInteractiveFocus = Boolean(
        target?.closest('button, a, [role="button"], [role="menuitem"], [tabindex="0"]'),
      );
      if (event.key === " ") {
        if (isInteractiveFocus) return;
        event.preventDefault();
        handleSerendipityNext();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleSerendipityNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handleSerendipityPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, tagOrganizerCardId, allCards.length, handleSerendipityNext, handleSerendipityPrev]);

  const addTagToCard = useCallback(
    (card: UnifiedNoteCard, rawPath: string) => {
      const clean = normalizeTagPath(rawPath);
      if (!clean) return;
      if (card.kind === "standalone") {
        const nextTags = Array.from(new Set([...card.raw.tags, clean]));
        updateStandaloneNote(card.id, { tags: nextTags });
      } else {
        const nextTags = Array.from(new Set([...card.tags, clean]));
        setAnnotationTags(card.id, nextTags);
      }
      pushToast({ kind: "success", title: `已归类到 #${clean}` });
    },
    [updateStandaloneNote, setAnnotationTags, pushToast],
  );

  const removeTagFromCard = useCallback(
    (card: UnifiedNoteCard, rawPath: string) => {
      const clean = normalizeTagPath(rawPath);
      if (!clean) return;
      if (card.kind === "standalone") {
        const nextTags = card.raw.tags.filter((t) => normalizeTagPath(t) !== clean);
        const nextBody = stripInlineTag(card.raw.body, clean);
        updateStandaloneNote(card.id, {
          tags: nextTags,
          ...(nextBody !== card.raw.body ? { body: nextBody } : {}),
        });
      } else {
        const nextTags = card.tags.filter((t) => normalizeTagPath(t) !== clean);
        setAnnotationTags(card.id, nextTags);
        const nextNote = stripInlineTag(card.raw.note, clean);
        if (nextNote !== card.raw.note) {
          updateAnnotationNote(card.raw.sourceId, card.raw.versionId, card.id, nextNote);
        }
      }
    },
    [updateStandaloneNote, setAnnotationTags, updateAnnotationNote],
  );

  const tagOrganizerCard = tagOrganizerCardId ? cardById.get(tagOrganizerCardId) ?? null : null;
  const tagOrganizerTarget = tagOrganizerCard
    ? {
        id: tagOrganizerCard.id,
        title: cleanPlainSummary(tagOrganizerCard.primaryText, 48) || "未命名笔记",
        tags: tagOrganizerCard.tags,
      }
    : null;

  const openCardContextMenu = (e: React.MouseEvent, card: UnifiedNoteCard) => {
    e.preventDefault();
    const quickTags = allTags.slice(0, 4).map(([tag]) => tag);
    const cardTagSet = new Set(card.tags.map((t) => normalizeTagPath(t)));
    openContextMenu(
      e.clientX,
      e.clientY,
      [
        {
          id: "organize-tags",
          label: "归类到多级标签…",
          onSelect: () => setTagOrganizerCardId(card.id),
        },
        ...quickTags.map((tag) => {
          const norm = normalizeTagPath(tag);
          const has = cardTagSet.has(norm);
          return {
            id: `quick-tag-${norm}`,
            label: `${has ? "✓ " : "+ "}#${norm}`,
            onSelect: () => {
              if (has) removeTagFromCard(card, norm);
              else addTagToCard(card, norm);
            },
          };
        }),
        { id: "sep-tag", separator: true },
        {
          id: "pin-card",
          label: card.pinned ? "取消置顶" : "置顶收藏",
          onSelect: () => {
            if (card.kind === "annotation") {
              setAnnotationPinned(card.id, !card.pinned);
            } else {
              updateStandaloneNote(card.id, { pinned: !card.pinned });
            }
          },
        },
        card.kind === "standalone"
          ? {
              id: "open-studio",
              label: "在笔记库中编辑",
              onSelect: () => navigate(`/notes?id=${encodeURIComponent(card.id)}`),
            }
          : {
              id: "open-source",
              label: "跳回原文定位",
              onSelect: () => openAnnotationInDoc(card.raw),
            },
        { id: "sep-del", separator: true },
        {
          id: "delete-card",
          label: card.kind === "standalone" ? "删除此随记" : "删除此划线批注",
          danger: true,
          onSelect: () => {
            if (card.kind === "annotation") {
              void deleteAnnotationWithUndo({
                id: card.id,
                sourceId: card.raw.sourceId,
                versionId: card.raw.versionId,
              });
            } else {
              void deleteNoteWithUndo({
                id: card.id,
                title: cleanPlainSummary(card.primaryText, 40),
              });
            }
          },
        },
      ],
      cleanPlainSummary(card.primaryText, 32) || "笔记操作",
    );
  };

  // Serendipity Focus Mode
  if (mode === "serendipity") {
    if (allCards.length === 0 || !serendipityCurrent) {
      return (
        <div className="v2-serendipity-stage">
          <div className="v2-serendipity-card text-center space-y-3">
            <StickyNote className="h-6 w-6 mx-auto text-[var(--accent)]" />
            <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
              随机重温还没有内容
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
              在阅读资料时划线批注，或在笔记库写下随记；这里会为你随机唤醒旧日随记与摘录。
            </p>
            <Button size="sm" variant="primary" onClick={() => navigate("/notes")}>
              去笔记库写第一条
            </Button>
          </div>
        </div>
      );
    }

    const current = serendipityCurrent;
    const colorInfo =
      HIGHLIGHT_COLORS.find((c) => c.id === current.color) ?? HIGHLIGHT_COLORS[0];
    const standaloneTitle =
      current.kind === "standalone"
        ? current.raw.title.trim() ||
          cleanPlainSummary(current.raw.body.split(/\r?\n/)[0] || "", 48) ||
          "随记"
        : "";
    const markdownBody =
      current.kind === "standalone" ? current.raw.body.trim() : current.secondaryText.trim();

    return (
      <div className="v2-serendipity-stage">
        {/* Subtle Neutral Ambient Card Silhouettes */}
        <div aria-hidden="true" className="v2-serendipity-blur-layer">
          <div
            className="v2-serendipity-ghost"
            style={{ width: 160, height: 190, top: "8%", left: "6%" }}
          />
          <div
            className="v2-serendipity-ghost"
            style={{ width: 170, height: 140, top: "10%", right: "8%" }}
          />
          <div
            className="v2-serendipity-ghost"
            style={{ width: 150, height: 180, bottom: "10%", left: "10%" }}
          />
          <div
            className="v2-serendipity-ghost"
            style={{ width: 165, height: 170, bottom: "8%", right: "9%" }}
          />
        </div>

        {/* Clean Center Memory Card */}
        <div
          onContextMenu={(e) => openCardContextMenu(e, current)}
          className="v2-serendipity-card space-y-4"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)] min-w-0">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: colorInfo.swatch }}
              />
              <span className="truncate">{current.sourceTitle}</span>
            </span>
            <span className="tabular-nums inline-flex items-center gap-2 shrink-0">
              {current.pinned ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium">
                  <Pin className="h-2.5 w-2.5" />
                  已收藏
                </span>
              ) : null}
              <span>{formatHumanRelativeTime(current.updatedAt)}</span>
            </span>
          </div>

          {current.kind === "annotation" ? (
            <>
              <div className="reader-serif text-3xl leading-none text-[var(--border-strong)] select-none">
                “
              </div>
              <blockquote className="reader-serif text-lg sm:text-xl leading-9 text-[var(--ink-primary)]">
                {renderInlineRichText(current.primaryText, handleEmbedClick, (tag) => {
                  navigate(`/notes?tag=${encodeURIComponent(tag)}`);
                })}
              </blockquote>
              <div className="reader-serif text-3xl leading-none text-[var(--border-strong)] select-none">
                ”
              </div>
            </>
          ) : (
            <h2 className="reader-serif text-lg sm:text-xl font-semibold text-[var(--ink-primary)] leading-snug pt-1">
              {standaloneTitle}
            </h2>
          )}

          {markdownBody ? (
            <div className="v2-serendipity-md">
              <MarkdownView
                content={markdownBody}
                onObjectClick={handleEmbedClick}
                onTagClick={(tag) => navigate(`/notes?tag=${encodeURIComponent(tag)}`)}
              />
            </div>
          ) : null}

          <div className="pt-1 flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--ink-muted)]">
            <button
              type="button"
              onClick={() => setTagOrganizerCardId(current.id)}
              className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              <FolderTree className="h-3.5 w-3.5" />
              多级标签分类
            </button>
            <button
              type="button"
              onClick={async () => {
                const result = await flushAllPendingWrites(1800);
                const state = result.ok && noteEntry(current, useAnnotationStore.getState().byDoc,
                  useNotesExtensionStore.getState().standaloneNotes);
                if (state) navigate("/ask", { state });
                else pushToast({ kind: "error", title: "笔记或批注尚未保存，请稍后重试" });
              }}
              className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              带到伴读
            </button>
          </div>
        </div>

        {/* Single-Instance Optical Liquid Glass Magnetic Dock */}
        <div className="relative z-10 mt-6 flex flex-col items-center gap-2">
          <LiquidGlassDock
            opticalLens
            pulseNonce={dockPulseNonce}
            ariaLabel="随机重温控制"
            companion={{
              icon: <Sparkles className="h-4 w-4 text-[var(--accent)]" />,
              label: "随机换一张（空格 / →）",
              onClick: handleSerendipityNext,
              disabled: allCards.length <= 1,
            }}
          >
            <button
              type="button"
              onClick={handleSerendipityPrev}
              disabled={prevSerendipityPos < 0}
              title="返回上一张（←）"
              className="kn-liquid-btn"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>上一张</span>
            </button>

            <span className="kn-liquid-divider" aria-hidden="true" />

            <span
              className="px-2 text-xs font-medium tabular-nums text-[var(--ink-secondary)]"
              aria-label={`当前第 ${serendipityCurrentIdx + 1} 条，共 ${allCards.length} 条`}
            >
              {serendipityCurrentIdx + 1} / {allCards.length}
            </span>

            <span className="kn-liquid-divider" aria-hidden="true" />

            <button
              type="button"
              onClick={() => {
                if (current.kind === "annotation") {
                  openAnnotationInDoc(current.raw);
                } else {
                  navigate(`/notes?id=${encodeURIComponent(current.id)}`);
                }
              }}
              title={current.kind === "annotation" ? "打开原文定位" : "在笔记库打开详情"}
              className="kn-liquid-btn"
            >
              {current.kind === "annotation" ? (
                <ArrowUpRight className="h-3.5 w-3.5" />
              ) : (
                <PenLine className="h-3.5 w-3.5" />
              )}
              <span>{current.kind === "annotation" ? "打开原文" : "打开详情"}</span>
            </button>

            <span className="kn-liquid-divider" aria-hidden="true" />

            <button
              type="button"
              onClick={handleToggleSerendipityPin}
              data-active={current.pinned ? "true" : "false"}
              aria-pressed={current.pinned}
              title={current.pinned ? "取消置顶收藏" : "置顶收藏"}
              className="kn-liquid-btn"
            >
              <Pin className="h-3.5 w-3.5" />
              <span>{current.pinned ? "已收藏" : "置顶收藏"}</span>
            </button>
          </LiquidGlassDock>

          <p className="text-[11px] text-[var(--ink-muted)] select-none">
            ← 上一张 · 空格 / → 随机换一张
          </p>
        </div>

        <NoteTagOrganizerDialog
          open={Boolean(tagOrganizerCard)}
          onOpenChange={(open) => {
            if (!open) setTagOrganizerCardId(null);
          }}
          target={tagOrganizerTarget}
          allTagLists={allTagLists}
          onAddTag={(path) => {
            if (tagOrganizerCard) addTagToCard(tagOrganizerCard, path);
          }}
          onRemoveTag={(path) => {
            if (tagOrganizerCard) removeTagFromCard(tagOrganizerCard, path);
          }}
        />
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 max-w-6xl mx-auto space-y-5">
      {/* Zero-Friction Standalone Note Composer */}
      <form
        onSubmit={handleSaveStandalone}
        className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-app)] p-4 space-y-3 transition-colors"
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
                      "h-4 w-4 rounded-full transition-opacity",
                      composerColor === c.id
                        ? "ring-2 ring-offset-1 ring-[var(--ink-primary)]"
                        : "opacity-65 hover:opacity-100",
                    )}
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>

              {embedOptions.length > 0 ? (
                <CompactSelect<string>
                  value=""
                  onValueChange={(sourceId) => {
                    const src = sources.find((s) => s.id === sourceId);
                    if (src) insertSourceEmbed(src);
                  }}
                  options={embedOptions}
                  placeholder="+ 嵌入资料对象…"
                  ariaLabel="嵌入资料引用"
                  className="h-7 w-44 text-xs"
                />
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

      {/* Restrained Filter, Sort & Deck Layout Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              共 {filtered.length} / {allCards.length} 条
            </span>
            <CompactSelect<NoteColorFilter>
              value={colorFilter}
              onValueChange={setColorFilter}
              options={COLOR_FILTER_OPTIONS}
              ariaLabel="按颜色筛选随记"
              className="h-7 w-28 text-xs"
            />
            <CompactSelect<NoteSortMode>
              value={sortMode}
              onValueChange={setSortMode}
              options={SORT_OPTIONS}
              ariaLabel="随记排序方式"
              className="h-7 w-28 text-xs"
            />
            <button
              type="button"
              aria-pressed={linkedOnly}
              onClick={() => setLinkedOnly((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-xs transition-colors",
                linkedOnly
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]",
              )}
            >
              <Link2 className="h-3 w-3" />
              已连线
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {wallLayout === "decks" ? (
              <div
                role="group"
                aria-label="卡叠聚合维度"
                className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)] text-xs"
              >
                {(
                  [
                    { id: "source", label: "按来源" },
                    { id: "tag", label: "按标签" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={deckGroupBy === opt.id}
                    onClick={() => {
                      setDeckGroupBy(opt.id);
                      setOpenDeckKey(null);
                    }}
                    className={cn(
                      "h-6 px-2.5 rounded-md font-medium transition-colors",
                      deckGroupBy === opt.id
                        ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : null}

            <AnimatedTabs<WallLayoutMode>
              value={wallLayout}
              onValueChange={(next) => {
                setWallLayout(next);
                setOpenDeckKey(null);
              }}
              ariaLabel="切换平铺卡片与索引卡叠"
              items={[
                { value: "cards", label: "平铺卡片", icon: <LayoutGrid className="h-3 w-3" /> },
                { value: "decks", label: "索引卡叠", icon: <Layers className="h-3 w-3" /> },
              ]}
            />
          </div>
        </div>

        {allTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
            {allTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => applyTagFilter(tagFilter === tag ? "" : tag)}
                className={cn(
                  "h-6 px-2.5 rounded-full text-xs tabular-nums transition-colors",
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
                onClick={() => applyTagFilter("")}
                className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Content-First Notes Stream or Frosted Index Note Decks */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-app)] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            {allCards.length === 0 ? "随记墙还是空的" : "当前筛选条件下没有匹配的随记"}
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            {allCards.length === 0
              ? "在上方直接写一条随记，或在阅读资料时划线批注、拖入线索白板。"
              : "尝试清空颜色、标签或关键词筛选条件。"}
          </p>
        </div>
      ) : wallLayout === "decks" && !openDeckKey ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-1">
          {noteDecks.map((deck) => (
            <GlassNoteDeck
              key={deck.key}
              label={deck.label}
              count={deck.cards.length}
              previewLines={deck.previewLines}
              tone={deck.tone}
              subtitle={deck.subtitle}
              onClick={() => setOpenDeckKey(deck.key)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {wallLayout === "decks" && openDeckKey ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/75">
              <nav aria-label="索引卡叠路径" className="flex items-center gap-1.5 text-xs min-w-0">
                <button
                  type="button"
                  onClick={() => setOpenDeckKey(null)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors shrink-0"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>全部卡叠</span>
                </button>
                <span className="text-[var(--ink-muted)]">/</span>
                {activeDeck ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)] truncate">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: activeDeck.tone }}
                      />
                      <span className="truncate">{activeDeck.label}</span>
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                      ({activeDeck.cards.length} 条)
                    </span>
                  </>
                ) : (
                  <span className="text-[var(--ink-muted)]">空卡叠</span>
                )}
              </nav>
              <button
                type="button"
                onClick={() => setOpenDeckKey(null)}
                className="text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
              >
                返回全部卡叠
              </button>
            </div>
          ) : null}

          {wallLayout === "decks" && openDeckKey && !activeDeck ? (
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-app)] p-8 text-center space-y-2.5">
              <p className="text-sm font-medium text-[var(--ink-primary)]">
                该卡叠在当前筛选条件下已无条目
              </p>
              <Button size="sm" variant="secondary" onClick={() => setOpenDeckKey(null)}>
                返回全部卡叠
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleWallCards.map((card) => {
                const colorInfo =
                  HIGHLIGHT_COLORS.find((c) => c.id === card.color) ?? HIGHLIGHT_COLORS[0];
                return (
                  <article
                    key={card.id}
                    ref={getCardFlipRef(card.id)}
                    onContextMenu={(e) => openCardContextMenu(e, card)}
                    className="v2-content-card relative overflow-hidden !rounded-2xl group p-4 pl-5 flex flex-col justify-between gap-3.5"
                  >
                    {/* Delicate translucent left fluorescent filament */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 top-3.5 bottom-3.5 w-[3px] rounded-r-full opacity-75 group-hover:opacity-100 transition-opacity duration-200"
                      style={{
                        backgroundColor: colorInfo.swatch,
                        boxShadow: `0 0 10px ${colorInfo.swatch}45`,
                      }}
                    />

                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)] min-w-0">
                          <span className="truncate">{card.styleLabel}</span>
                          {card.pinned ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium shrink-0">
                              <Pin className="h-2.5 w-2.5" />
                              置顶
                            </span>
                          ) : null}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {card.linkCount > 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] tabular-nums">
                              <Link2 className="h-2.5 w-2.5" />
                              {card.linkCount}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            aria-label="删除随记"
                            onClick={() => {
                              if (card.kind === "annotation") {
                                void deleteAnnotationWithUndo({
                                  id: card.id,
                                  sourceId: card.raw.sourceId,
                                  versionId: card.raw.versionId,
                                });
                              } else {
                                void deleteNoteWithUndo({
                                  id: card.id,
                                  title: cleanPlainSummary(card.primaryText, 40),
                                });
                              }
                            }}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-all"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-[13.5px] leading-[1.65] text-[var(--ink-primary)] line-clamp-5">
                        {renderInlineRichText(
                          cleanPlainSummary(card.primaryText),
                          handleEmbedClick,
                          applyTagFilter,
                        )}
                      </p>

                      {card.secondaryText ? (
                        <p className="text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-4">
                          {renderInlineRichText(
                            cleanPlainSummary(card.secondaryText),
                            handleEmbedClick,
                            applyTagFilter,
                          )}
                        </p>
                      ) : null}
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border-default)]/80 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                      <span className="truncate tabular-nums">
                        {card.sourceTitle} · {formatHumanRelativeTime(card.updatedAt)}
                      </span>
                      <div className="shrink-0 inline-flex items-center gap-2">
                        {(() => {
                          const conceptEmbed = parseNoteTokens(
                            `${card.primaryText} ${card.secondaryText}`,
                          ).find((t) => t.type === "embed" && t.embed.kind === "concept");
                          const targetUrl =
                            conceptEmbed && conceptEmbed.type === "embed"
                              ? `/galaxy?concept=${encodeURIComponent(conceptEmbed.embed.id)}`
                              : "/galaxy";
                          return (
                            <button
                              type="button"
                              onClick={() => navigate(targetUrl)}
                              title="在概念星图中查看关联概念"
                              className="inline-flex items-center gap-0.5 text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                            >
                              星图
                            </button>
                          );
                        })()}
                        {card.kind === "annotation" ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/sources?highlight=${encodeURIComponent(card.raw.sourceId)}`)
                              }
                              title="在书架中高亮对应资料"
                              className="inline-flex items-center gap-0.5 text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                            >
                              书架
                            </button>
                            <button
                              type="button"
                              onClick={() => openAnnotationInDoc(card.raw)}
                              className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] hover:underline"
                            >
                              原文
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </>
                        ) : card.raw.sourceId ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/sources?highlight=${encodeURIComponent(card.raw.sourceId!)}`)
                            }
                            title="在书架中高亮关联资料"
                            className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] hover:underline"
                          >
                            书架
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      <NoteTagOrganizerDialog
        open={Boolean(tagOrganizerCard)}
        onOpenChange={(open) => {
          if (!open) setTagOrganizerCardId(null);
        }}
        target={tagOrganizerTarget}
        allTagLists={allTagLists}
        onAddTag={(path) => {
          if (tagOrganizerCard) addTagToCard(tagOrganizerCard, path);
        }}
        onRemoveTag={(path) => {
          if (tagOrganizerCard) removeTagFromCard(tagOrganizerCard, path);
        }}
      />
    </div>
  );
}
