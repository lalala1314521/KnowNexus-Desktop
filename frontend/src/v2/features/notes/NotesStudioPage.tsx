import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Columns2,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  Hash,
  Highlighter,
  Info,
  LayoutGrid,
  MoreHorizontal,
  Network,
  PenLine,
  Pencil,
  Pin,
  Plus,
  Search,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../api";
import { queryKeys, useSourcesQuery } from "../../api/queries";
import { ContentWidthHandles } from "../../components/desktop/ContentWidthHandles";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { InPageFindBar } from "../../components/desktop/InPageFindBar";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { CompactSelect } from "../../components/ui/Select";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { copyPlainText, desktopBridge } from "../../lib/desktopBridge";
import { cleanDisplayTitle, formatShortDate } from "../../lib/format";
import { applyDomFindMarks, clearDomFindMarks, findTextRanges } from "../../lib/inPageFind";
import {
  autoLinkPaste,
  continueList,
  indentLines,
  toggleLinePrefix,
  wrapSelection,
  type EditResult,
} from "../../lib/markdownEdit";
import { useFlipList } from "../../lib/motion";
import {
  extractNoteTags,
  extractObjectEmbeds,
  formatObjectEmbed,
  type NoteObjectEmbed,
} from "../../lib/noteSyntax";
import {
  buildNestedTagTree,
  computeNoteMetrics,
  detectWikiLinkTrigger,
  extractMarkdownHeadings,
  matchesTagPrefix,
  matchesTitleMention,
  normalizeTagPath,
  stripInlineTag,
  type TagTreeNode,
  type WikiLinkTrigger,
} from "../../lib/tagTree";
import {
  getAllAnnotations,
  HIGHLIGHT_COLORS,
  useAnnotationStore,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import { useBoardStore } from "../../stores/boardStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import {
  getAnnotationStyle,
  HIGHLIGHT_STYLE_OPTIONS,
  NOTE_RELATION_OPTIONS,
  useNotesExtensionStore,
  type HighlightStyle,
  type NoteRelationKind,
  type StandaloneNote,
} from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import { deleteAnnotationWithUndo, deleteNoteWithUndo } from "../../lib/trashActions";
import "../../styles/notes-studio.css";
import {
  buildWikiLinkCandidates,
  WikiLinkPopover,
  type WikiLinkCandidate,
} from "./WikiLinkPopover";
import { SlashCommandPopover } from "./SlashCommandPopover";
import {
  applyNoteTemplate,
  detectSlashCommandTrigger,
  filterSlashCommands,
  formatCurrentTimestamp,
  NOTE_TEMPLATE_PRESETS,
  readNotePaperPrefs,
  resolveNotePaperBackground,
  writeNotePaperPrefs,
  type NotePaperPrefs,
  type NoteTemplatePreset,
  type SlashCommandEntry,
  type SlashCommandTrigger,
} from "./noteEditorPresets";
import { NoteTagOrganizerDialog } from "./NoteTagOrganizerDialog";

const LazyNotesWallView = lazy(() =>
  import("../library/NotesWallView").then((m) => ({ default: m.NotesWallView })),
);

type SmartFilter = "all" | "standalone" | "annotation" | "pinned" | "untagged";
type StudioViewMode = "studio" | "wall";
type EditorViewMode = "edit" | "split" | "preview";
type InfoPopoverTab = "overview" | "outline" | "links";

type StudioNoteItem =
  | {
      kind: "standalone";
      id: string;
      title: string;
      snippet: string;
      body: string;
      color: HighlightColor;
      tags: string[];
      pinned: boolean;
      updatedAt: string;
      createdAt: string;
      raw: StandaloneNote;
    }
  | {
      kind: "annotation";
      id: string;
      title: string;
      snippet: string;
      body: string;
      color: HighlightColor;
      style: HighlightStyle;
      tags: string[];
      pinned: boolean;
      sourceTitle: string;
      updatedAt: string;
      createdAt: string;
      raw: DocumentAnnotation;
    };

function colorMeta(color: HighlightColor) {
  return HIGHLIGHT_COLORS.find((c) => c.id === color) ?? HIGHLIGHT_COLORS[0];
}

function hasPlainWikiTitleLink(text: string, title: string): boolean {
  const clean = title.trim().toLowerCase();
  if (!text || !clean) return false;
  const lower = text.toLowerCase();
  return lower.includes(`[[${clean}]]`) || lower.includes(`[[${clean}|`);
}

function matchBacklinkReason(text: string, activeId: string, activeTitle: string): string | null {
  if (!text) return null;
  const embeds = extractObjectEmbeds(text);
  if (embeds.some((em) => em.kind === "note" && em.id === activeId)) {
    return "正文 [[双链]] 引用";
  }
  if (activeTitle && hasPlainWikiTitleLink(text, activeTitle)) {
    return "正文 [[标题]] 引用";
  }
  if (activeTitle && matchesTitleMention(text, activeTitle)) {
    return "正文提及标题";
  }
  return null;
}

const MARKDOWN_IMAGE_RE = /!\[([^\]]*)\]\(([^)\s]+)([^)]*)\)/g;
const ALT_WIDTH_SUFFIX_RE = /\|\d+(?:px|%)?$/;

function updateMarkdownImageWidth(
  markdown: string,
  targetSrc: string,
  nextWidth: string | null,
): string {
  const normalizedTarget = targetSrc.trim().replace(/&amp;/g, "&");
  if (!markdown || !normalizedTarget) return markdown;
  let changed = false;
  const updated = markdown.replace(
    MARKDOWN_IMAGE_RE,
    (full, rawAlt: string, rawUrl: string, trailing: string) => {
      const unwrapped = rawUrl.replace(/^<|>$/g, "").trim().replace(/&amp;/g, "&");
      if (unwrapped !== normalizedTarget && rawUrl.trim() !== normalizedTarget) {
        return full;
      }
      const baseAlt = rawAlt.replace(ALT_WIDTH_SUFFIX_RE, "").trim();
      const nextAlt = nextWidth
        ? baseAlt
          ? `${baseAlt}|${nextWidth.trim()}`
          : `图片|${nextWidth.trim()}`
        : baseAlt;
      changed = true;
      return `![${nextAlt}](${rawUrl}${trailing})`;
    },
  );
  return changed ? updated : markdown;
}

function annotationStyleCss(style: HighlightStyle, swatch: string): CSSProperties {
  if (style === "highlight") {
    return { backgroundColor: `${swatch}2c`, padding: "2px 5px", borderRadius: 4 };
  }
  const lineStyle =
    style === "wavy-underline" ? "wavy" : style === "dashed-underline" ? "dashed" : "solid";
  return {
    textDecorationLine: "underline",
    textDecorationStyle: lineStyle,
    textDecorationColor: swatch,
    textDecorationThickness: "2px",
    textUnderlineOffset: "4px",
  };
}

function StudioTagBranch({
  node,
  depth,
  activeTag,
  expanded,
  onToggleExpand,
  onSelect,
}: {
  node: TagTreeNode;
  depth: number;
  activeTag: string | null;
  expanded: Record<string, boolean>;
  onToggleExpand: (path: string, currentOpen: boolean) => void;
  onSelect: (path: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isOpen = expanded[node.fullPath] ?? depth === 0;
  const active = activeTag === node.fullPath;

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 h-7 rounded-lg pr-2 text-xs transition-colors",
          active
            ? "ns-tag-active"
            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
        )}
        style={{ paddingLeft: 8 + depth * 12 }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isOpen ? `折叠 ${node.segment}` : `展开 ${node.segment}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.fullPath, isOpen);
            }}
            className="h-4 w-4 inline-flex items-center justify-center rounded opacity-70 hover:opacity-100 shrink-0"
          >
            {isOpen ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => onSelect(node.fullPath)}
          className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate"
        >
          <Hash className="h-3 w-3 opacity-65 shrink-0" />
          <span className="truncate">{node.segment}</span>
        </button>
        <span className="text-[11px] opacity-60 tabular-nums shrink-0">{node.count}</span>
      </div>
      {hasChildren && isOpen ? (
        <div className="space-y-0.5 mt-0.5">
          {node.children.map((child) => (
            <StudioTagBranch
              key={child.fullPath}
              node={child}
              depth={depth + 1}
              activeTag={activeTag}
              expanded={expanded}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Two-Pane Native Desktop Notes Studio + Lazy Card Wall:
 * - Global DesktopSidebar provides unified navigation & nested `#tag#` tree (no duplicate dark rail).
 * - Top DesktopPageHeader switches between `studio` and `?view=wall` (NotesWallView).
 * - Left pane: Compact smart filter, tag popover, color swatches, and FLIP-animated note stream.
 * - Right pane: Pure centered editorial paper with floating pill & Radix Info Popover.
 */
export default function NotesStudioPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const { data: sources = [] } = useSourcesQuery(false);
  const [galaxyRequested, setGalaxyRequested] = useState(false);
  const { data: galaxy } = useQuery({
    queryKey: queryKeys.galaxy(),
    queryFn: ({ signal }) => api.galaxy(signal),
    enabled: galaxyRequested,
    staleTime: 30_000,
  });
  const concepts = useMemo(() => galaxy?.concepts ?? [], [galaxy]);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const updateAnnotationNote = useAnnotationStore((s) => s.updateNote);
  const updateAnnotationColor = useAnnotationStore((s) => s.updateColor);
  const boardByGraph = useBoardStore((s) => s.byGraph);

  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const links = useNotesExtensionStore((s) => s.links);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);
  const updateStandaloneNote = useNotesExtensionStore((s) => s.updateStandaloneNote);
  const setStandaloneNoteDirty = useNotesExtensionStore((s) => s.setStandaloneNoteDirty);
  const setAnnotationStyle = useNotesExtensionStore((s) => s.setAnnotationStyle);
  const setAnnotationTags = useNotesExtensionStore((s) => s.setAnnotationTags);
  const toggleAnnotationPinned = useNotesExtensionStore((s) => s.toggleAnnotationPinned);
  const toggleStandalonePinned = useNotesExtensionStore((s) => s.toggleStandalonePinned);
  const addNoteLink = useNotesExtensionStore((s) => s.addNoteLink);
  const removeNoteLink = useNotesExtensionStore((s) => s.removeNoteLink);

  const openContextMenu = useContextMenuStore((s) => s.openMenu);
  const pushToast = useUiStore((s) => s.pushToast);

  const [paperPrefs, setPaperPrefs] = useState<NotePaperPrefs>(() => readNotePaperPrefs());

  const updatePaperPrefs = useCallback((patch: Partial<NotePaperPrefs>) => {
    setPaperPrefs((prev) => {
      const next = { ...prev, ...patch };
      writeNotePaperPrefs(next);
      return next;
    });
  }, []);

  // URL search params override saved view preference when explicitly provided (e.g. deep links).
  const urlNew = params.get("new");
  const urlId = params.get("id");
  const urlTag = params.get("tag");
  const urlView = params.get("view");

  const viewMode: StudioViewMode =
    urlView === "wall"
      ? "wall"
      : urlView === "studio" || Boolean(urlId) || urlNew === "1"
        ? "studio"
        : paperPrefs.studioView;
  const activeTagFilter = useMemo(() => {
    const clean = urlTag ? normalizeTagPath(urlTag) : "";
    return clean || null;
  }, [urlTag]);

  const setActiveTagFilter = useCallback(
    (tag: string | null) => {
      const clean = tag ? normalizeTagPath(tag) : "";
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (clean) next.set("tag", clean);
          else next.delete("tag");
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setViewMode = useCallback(
    (nextView: StudioViewMode) => {
      updatePaperPrefs({ studioView: nextView });
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextView === "wall") next.set("view", "wall");
          else next.delete("view");
          return next;
        },
        { replace: true },
      );
    },
    [setParams, updatePaperPrefs],
  );

  const editorMode: EditorViewMode = paperPrefs.editorMode;
  const setEditorMode = useCallback(
    (next: EditorViewMode | ((prev: EditorViewMode) => EditorViewMode)) => {
      setPaperPrefs((prev) => {
        const resolved = typeof next === "function" ? next(prev.editorMode) : next;
        if (resolved === prev.editorMode) return prev;
        const updated = { ...prev, editorMode: resolved };
        writeNotePaperPrefs(updated);
        return updated;
      });
    },
    [],
  );

  const [smartFilter, setSmartFilter] = useState<SmartFilter>("all");
  const [colorFilter, setColorFilter] = useState<HighlightColor | "all">("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    () => params.get("id") || paperPrefs.lastSelectedId,
  );
  const [mobilePane, setMobilePane] = useState<"list" | "editor">(() =>
    params.get("id") ? "editor" : "list",
  );
  const [tagPopoverOpen, setTagPopoverOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoPopoverTab>("overview");
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});

  // Buffered local draft state for standalone notes
  const [draftNoteId, setDraftNoteId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const dirtyRef = useRef(false);
  const draftLatestRef = useRef<{ id: string | null; title: string; body: string }>({
    id: null,
    title: "",
    body: "",
  });
  const commitTimerRef = useRef<number | null>(null);

  // Annotation note draft
  const [annDraftId, setAnnDraftId] = useState<string | null>(null);
  const [annDraftNote, setAnnDraftNote] = useState("");
  const annDirtyRef = useRef(false);
  const handledNewRef = useRef(false);
  const lastUrlIdRef = useRef<string | null>(params.get("id"));

  const [tagInput, setTagInput] = useState("");
  const [tagOrganizerItemId, setTagOrganizerItemId] = useState<string | null>(null);
  const [relTargetId, setRelTargetId] = useState("");
  const [relKind, setRelKind] = useState<NoteRelationKind>("supports");
  const [relLabel, setRelLabel] = useState("");

  const [wikiTrigger, setWikiTrigger] = useState<WikiLinkTrigger | null>(null);
  const [wikiActiveIdx, setWikiActiveIdx] = useState(0);
  const [slashTrigger, setSlashTrigger] = useState<SlashCommandTrigger | null>(null);
  const [slashActiveIdx, setSlashActiveIdx] = useState(0);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const paperPaneRef = useRef<HTMLElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const syncingScrollRef = useRef<"editor" | "preview" | null>(null);
  const scrollSyncTimerRef = useRef<number | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findActiveIndex, setFindActiveIndex] = useState(0);
  const [previewFindCount, setPreviewFindCount] = useState(0);

  const editFindMatches = useMemo(
    () => (findOpen && findQuery.trim() ? findTextRanges(draftBody, findQuery) : []),
    [findOpen, findQuery, draftBody],
  );
  const activeFindCount =
    editorMode === "preview" ? previewFindCount : editFindMatches.length;

  useEffect(() => {
    if (viewMode !== "studio") return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        setFindOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode]);

  const focusEditFindMatch = useCallback(
    (index: number) => {
      if (editFindMatches.length === 0) return;
      const safe = ((index % editFindMatches.length) + editFindMatches.length) % editFindMatches.length;
      const range = editFindMatches[safe];
      const el = bodyTextareaRef.current;
      if (!el || !range) return;
      el.setSelectionRange(range.start, range.end);
      const beforeLines = draftBody.slice(0, range.start).split("\n").length - 1;
      const linePx = paperPrefs.fontSize * paperPrefs.lineHeight;
      el.scrollTop = Math.max(0, beforeLines * linePx - el.clientHeight / 3);
    },
    [editFindMatches, draftBody, paperPrefs.fontSize, paperPrefs.lineHeight],
  );

  useEffect(() => {
    const previewEl = previewScrollRef.current;
    if (!findOpen || !findQuery.trim() || editorMode !== "preview") {
      clearDomFindMarks(previewEl);
      setPreviewFindCount(0);
      return;
    }
    const count = applyDomFindMarks(previewEl, findQuery, findActiveIndex);
    setPreviewFindCount(count);
    return () => {
      clearDomFindMarks(previewEl);
    };
  }, [findOpen, findQuery, findActiveIndex, editorMode, draftBody]);

  useEffect(() => {
    const hydrateAll = useAnnotationStore.getState().hydrateAllFromServer;
    if (typeof hydrateAll === "function") {
      void hydrateAll();
    }
  }, []);

  useEffect(() => {
    return () => {
      if (scrollSyncTimerRef.current !== null) {
        window.clearTimeout(scrollSyncTimerRef.current);
        scrollSyncTimerRef.current = null;
      }
    };
  }, []);

  const syncSplitScroll = useCallback(
    (source: "editor" | "preview", fromEl: HTMLElement | null, toEl: HTMLElement | null) => {
      if (editorMode !== "split" || !fromEl || !toEl) return;
      if (syncingScrollRef.current && syncingScrollRef.current !== source) return;
      const maxFrom = fromEl.scrollHeight - fromEl.clientHeight;
      const maxTo = toEl.scrollHeight - toEl.clientHeight;
      if (maxFrom <= 0 || maxTo <= 0) return;

      syncingScrollRef.current = source;
      const ratio = Math.min(1, Math.max(0, fromEl.scrollTop / maxFrom));
      toEl.scrollTop = Math.round(ratio * maxTo);

      if (scrollSyncTimerRef.current !== null) {
        window.clearTimeout(scrollSyncTimerRef.current);
      }
      scrollSyncTimerRef.current = window.setTimeout(() => {
        syncingScrollRef.current = null;
        scrollSyncTimerRef.current = null;
      }, 60);
    },
    [editorMode],
  );

  const sourceById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const allAnnotations = useMemo(() => getAllAnnotations(byDoc), [byDoc]);

  const allItems = useMemo<StudioNoteItem[]>(() => {
    const list: StudioNoteItem[] = [];
    for (const note of standaloneNotes) {
      const mergedTags = Array.from(
        new Set([...note.tags, ...extractNoteTags(note.body)].map(normalizeTagPath).filter(Boolean)),
      );
      const displayTitle =
        note.title.trim() ||
        note.body.trim().split(/\r?\n/)[0]?.replace(/^#+\s*/, "").slice(0, 40) ||
        "未命名笔记";
      list.push({
        kind: "standalone",
        id: note.id,
        title: displayTitle,
        snippet: note.body.replace(/\s+/g, " ").trim().slice(0, 110) || "空白随记，点击开始写作…",
        body: note.body,
        color: note.color,
        tags: mergedTags,
        pinned: Boolean(note.pinned),
        updatedAt: note.updatedAt,
        createdAt: note.createdAt,
        raw: note,
      });
    }
    for (const ann of allAnnotations) {
      const ext = extensionsById[ann.id];
      const mergedTags = Array.from(
        new Set(
          [...(ext?.tags ?? []), ...extractNoteTags(ann.note)].map(normalizeTagPath).filter(Boolean),
        ),
      );
      const src = sourceById.get(ann.sourceId);
      const sourceTitle = src ? cleanDisplayTitle(src.title || src.source_name) : "关联资料";
      list.push({
        kind: "annotation",
        id: ann.id,
        title: ann.quote.replace(/\s+/g, " ").trim().slice(0, 48) || "原文划线摘录",
        snippet: ann.note.trim() || ann.quote.replace(/\s+/g, " ").trim().slice(0, 110),
        body: ann.note,
        color: ann.color,
        style: getAnnotationStyle(extensionsById, ann.id),
        tags: mergedTags,
        pinned: Boolean(ext?.pinned),
        sourceTitle,
        updatedAt: ann.updatedAt,
        createdAt: ann.createdAt,
        raw: ann,
      });
    }
    return list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
    });
  }, [standaloneNotes, allAnnotations, extensionsById, sourceById]);

  const itemById = useMemo(() => new Map(allItems.map((it) => [it.id, it])), [allItems]);
  const allTagLists = useMemo(() => allItems.map((it) => it.tags), [allItems]);
  const tagTree = useMemo(() => buildNestedTagTree(allTagLists), [allTagLists]);
  const quickTagPaths = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      for (const raw of item.tags) {
        const clean = normalizeTagPath(raw);
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
      .slice(0, 4)
      .map(([path]) => path);
  }, [allItems]);

  const smartCounts = useMemo(
    () => ({
      all: allItems.length,
      standalone: allItems.filter((it) => it.kind === "standalone").length,
      annotation: allItems.filter((it) => it.kind === "annotation").length,
      pinned: allItems.filter((it) => it.pinned).length,
      untagged: allItems.filter((it) => it.tags.length === 0).length,
    }),
    [allItems],
  );

  const filteredItems = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (smartFilter === "standalone" && item.kind !== "standalone") return false;
      if (smartFilter === "annotation" && item.kind !== "annotation") return false;
      if (smartFilter === "pinned" && !item.pinned) return false;
      if (smartFilter === "untagged" && item.tags.length > 0) return false;
      if (colorFilter !== "all" && item.color !== colorFilter) return false;
      if (activeTagFilter && !matchesTagPrefix(item.tags, activeTagFilter)) return false;
      if (!needle) return true;
      const sourceText = item.kind === "annotation" ? `${item.sourceTitle} ${item.raw.quote}` : "";
      return `${item.title} ${item.body} ${sourceText} ${item.tags.join(" ")}`
        .toLowerCase()
        .includes(needle);
    });
  }, [allItems, smartFilter, colorFilter, activeTagFilter, searchQuery]);

  const filteredItemKeys = useMemo(() => filteredItems.map((item) => item.id), [filteredItems]);
  const bindNoteCardRef = useFlipList<HTMLDivElement>(filteredItemKeys);

  const [saveState, setSaveState] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState("");
  const saveSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (wikiTrigger && !galaxyRequested) {
      setGalaxyRequested(true);
    }
  }, [wikiTrigger, galaxyRequested]);

  const formatSaveClock = () =>
    new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });

  const commitStandaloneDraft = useCallback(
    async (targetId: string, titleVal: string, bodyVal: string): Promise<boolean> => {
      const seq = ++saveSeqRef.current;
      if (mountedRef.current && draftLatestRef.current.id === targetId) {
        setSaveState("saving");
      }
      const ok = await updateStandaloneNote(targetId, { title: titleVal, body: bodyVal });
      const stillCurrent =
        mountedRef.current &&
        seq === saveSeqRef.current &&
        draftLatestRef.current.id === targetId;
      if (ok) {
        if (!dirtyRef.current || draftLatestRef.current.id !== targetId) {
          setStandaloneNoteDirty(targetId, false);
        }
        if (stillCurrent) {
          setSaveState("saved");
          setSavedAt(formatSaveClock());
        }
      } else {
        if (draftLatestRef.current.id === targetId) {
          dirtyRef.current = true;
          setStandaloneNoteDirty(targetId, true);
        }
        if (stillCurrent) {
          setSaveState("error");
        }
      }
      return ok;
    },
    [updateStandaloneNote, setStandaloneNoteDirty],
  );

  const flushDraftNow = useCallback(
    (targetId: string | null, titleVal: string, bodyVal: string, force = false) => {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current);
        commitTimerRef.current = null;
      }
      if (!targetId || (!dirtyRef.current && !force)) return;
      dirtyRef.current = false;
      const existing = useNotesExtensionStore
        .getState()
        .standaloneNotes.find((n) => n.id === targetId);
      if (!existing) {
        setStandaloneNoteDirty(targetId, false);
        return;
      }
      void commitStandaloneDraft(targetId, titleVal, bodyVal);
    },
    [commitStandaloneDraft, setStandaloneNoteDirty],
  );

  useEffect(() => {
    draftLatestRef.current = { id: draftNoteId, title: draftTitle, body: draftBody };
  }, [draftNoteId, draftTitle, draftBody]);

  useEffect(() => {
    return () => {
      const latest = draftLatestRef.current;
      flushDraftNow(latest.id, latest.title, latest.body);
    };
  }, [flushDraftNow]);

  const openDetachedWithFeedback = useCallback(
    (route: string, title: string) => {
      void desktopBridge.window.openDetached(route, title).then((ok) => {
        pushToast(
          ok
            ? { kind: "info", title: `已在独立窗口打开「${title}」` }
            : { kind: "error", title: `无法拆出独立窗口「${title}」` },
        );
      });
    },
    [pushToast],
  );

  const handleCreateNote = useCallback(
    (focusTitle = true) => {
      const latest = draftLatestRef.current;
      flushDraftNow(latest.id, latest.title, latest.body);
      const initialTags = activeTagFilter ? [activeTagFilter] : [];
      const created = addStandaloneNote({
        title: "未命名笔记",
        body: "",
        color: colorFilter === "all" ? "sky" : colorFilter,
        tags: initialTags,
      });
      if (smartFilter === "annotation" || smartFilter === "pinned") {
        setSmartFilter("all");
      }
      lastUrlIdRef.current = created.id;
      setSelectedId(created.id);
      setMobilePane("editor");
      setTagPopoverOpen(false);
      setDraftNoteId(created.id);
      setDraftTitle(created.title);
      setDraftBody(created.body);
      dirtyRef.current = false;
      setWikiTrigger(null);
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("new");
          next.delete("view");
          next.set("id", created.id);
          return next;
        },
        { replace: true },
      );
      if (editorMode === "preview") setEditorMode("edit");
      if (focusTitle) {
        window.setTimeout(() => {
          titleInputRef.current?.focus();
          titleInputRef.current?.select();
        }, 30);
      }
    },
    [
      flushDraftNow,
      activeTagFilter,
      addStandaloneNote,
      colorFilter,
      smartFilter,
      editorMode,
      setParams,
    ],
  );

  useEffect(() => {
    if (urlNew !== "1") {
      handledNewRef.current = false;
      return;
    }
    if (handledNewRef.current) return;
    handledNewRef.current = true;
    handleCreateNote(true);
  }, [urlNew, handleCreateNote]);

  useEffect(() => {
    if (urlId && urlId !== lastUrlIdRef.current) {
      lastUrlIdRef.current = urlId;
      setSelectedId(urlId);
    } else if (!urlId) {
      lastUrlIdRef.current = null;
    }
  }, [urlId]);

  const activeItem = useMemo<StudioNoteItem | null>(() => {
    if (selectedId) {
      const direct = itemById.get(selectedId);
      if (direct) return direct;
    }
    return filteredItems[0] ?? allItems[0] ?? null;
  }, [selectedId, itemById, filteredItems, allItems]);

  useEffect(() => {
    const nextId = activeItem?.id ?? null;
    if (!nextId || nextId === paperPrefs.lastSelectedId) return;
    updatePaperPrefs({ lastSelectedId: nextId });
  }, [activeItem?.id, paperPrefs.lastSelectedId, updatePaperPrefs]);

  useEffect(() => {
    if (!activeItem) {
      const latest = draftLatestRef.current;
      if (latest.id && dirtyRef.current) {
        flushDraftNow(latest.id, latest.title, latest.body);
      }
      setDraftNoteId(null);
      setAnnDraftId(null);
      annDirtyRef.current = false;
      setWikiTrigger(null);
      return;
    }
    if (activeItem.kind === "standalone") {
      if (draftNoteId !== activeItem.id) {
        const latest = draftLatestRef.current;
        if (latest.id && dirtyRef.current) {
          flushDraftNow(latest.id, latest.title, latest.body);
        }
        setDraftNoteId(activeItem.id);
        setDraftTitle(activeItem.raw.title);
        setDraftBody(activeItem.raw.body);
        dirtyRef.current = false;
        setSaveState("idle");
        setWikiTrigger(null);
      } else if (
        !dirtyRef.current &&
        (activeItem.raw.title !== draftTitle || activeItem.raw.body !== draftBody)
      ) {
        setDraftTitle(activeItem.raw.title);
        setDraftBody(activeItem.raw.body);
      }
    } else {
      const latest = draftLatestRef.current;
      if (latest.id && dirtyRef.current) {
        flushDraftNow(latest.id, latest.title, latest.body);
      }
      setDraftNoteId(null);
      if (annDraftId !== activeItem.id) {
        setAnnDraftId(activeItem.id);
        setAnnDraftNote(activeItem.raw.note);
        annDirtyRef.current = false;
        setWikiTrigger(null);
      } else if (!annDirtyRef.current && activeItem.raw.note !== annDraftNote) {
        setAnnDraftNote(activeItem.raw.note);
      }
    }
  }, [activeItem, draftNoteId, draftTitle, draftBody, annDraftId, annDraftNote, flushDraftNow]);

  const scheduleStandaloneSave = useCallback(
    (noteId: string, nextTitle: string, nextBody: string) => {
      dirtyRef.current = true;
      setStandaloneNoteDirty(noteId, true);
      setSaveState("dirty");
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current);
      }
      commitTimerRef.current = window.setTimeout(() => {
        commitTimerRef.current = null;
        dirtyRef.current = false;
        void commitStandaloneDraft(noteId, nextTitle, nextBody);
      }, 350);
    },
    [commitStandaloneDraft, setStandaloneNoteDirty],
  );

  const activeTextForEditing =
    activeItem?.kind === "standalone"
      ? draftBody
      : activeItem?.kind === "annotation"
        ? annDraftNote
        : "";

  const wikiCandidates = useMemo(
    () =>
      wikiTrigger
        ? buildWikiLinkCandidates(
            wikiTrigger.query,
            sources,
            concepts,
            standaloneNotes,
            activeItem?.id,
          )
        : [],
    [wikiTrigger, sources, concepts, standaloneNotes, activeItem?.id],
  );

  useEffect(() => {
    setWikiActiveIdx(0);
  }, [wikiTrigger?.query]);

  const slashCommands = useMemo(
    () => (slashTrigger ? filterSlashCommands(slashTrigger.query) : []),
    [slashTrigger],
  );

  useEffect(() => {
    setSlashActiveIdx(0);
  }, [slashTrigger?.query]);

  const updateActiveBody = useCallback(
    (nextBody: string) => {
      if (!activeItem) return;
      if (activeItem.kind === "standalone") {
        setDraftBody(nextBody);
        scheduleStandaloneSave(activeItem.id, draftTitle, nextBody);
      } else {
        annDirtyRef.current = true;
        setAnnDraftNote(nextBody);
        updateAnnotationNote(
          activeItem.raw.sourceId,
          activeItem.raw.versionId,
          activeItem.id,
          nextBody,
        );
      }
    },
    [activeItem, draftTitle, scheduleStandaloneSave, updateAnnotationNote],
  );

  const handleResizeMarkdownImage = useCallback(
    (src: string, nextWidth: string | null) => {
      if (!activeItem) return;
      const nextBody = updateMarkdownImageWidth(activeTextForEditing, src, nextWidth);
      if (nextBody === activeTextForEditing) return;
      updateActiveBody(nextBody);
    },
    [activeItem, activeTextForEditing, updateActiveBody],
  );

  const handleInsertWikiCandidate = useCallback(
    (candidate: WikiLinkCandidate) => {
      if (!activeItem || !wikiTrigger) return;
      const embed = `${formatObjectEmbed(candidate.kind, candidate.id, candidate.label)} `;
      const before = activeTextForEditing.slice(0, wikiTrigger.start);
      const after = activeTextForEditing.slice(wikiTrigger.end);
      const nextBody = `${before}${embed}${after}`;
      const nextCaret = before.length + embed.length;

      updateActiveBody(nextBody);
      setWikiTrigger(null);

      if (candidate.kind === "note" && candidate.id !== activeItem.id) {
        addNoteLink({
          fromId: activeItem.id,
          toId: candidate.id,
          kind: "extends",
          label: "双链引用",
        });
      }

      window.setTimeout(() => {
        const el = bodyTextareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(nextCaret, nextCaret);
        }
      }, 0);
    },
    [activeItem, wikiTrigger, activeTextForEditing, updateActiveBody, addNoteLink],
  );

  const handleTriggerWikiButton = () => {
    if (!activeItem) return;
    if (activeItem.kind === "standalone" && editorMode === "preview") {
      setEditorMode("split");
      const start = activeTextForEditing.length;
      const next = `${activeTextForEditing}[[`;
      updateActiveBody(next);
      const caret = start + 2;
      setWikiTrigger({ start, end: caret, query: "" });
      window.setTimeout(() => {
        const el = bodyTextareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(caret, caret);
        }
      }, 30);
      return;
    }
    const el = bodyTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? activeTextForEditing.length;
    const end = el.selectionEnd ?? start;
    const next = `${activeTextForEditing.slice(0, start)}[[${activeTextForEditing.slice(end)}`;
    updateActiveBody(next);
    const caret = start + 2;
    setWikiTrigger({ start, end: caret, query: "" });
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    }, 0);
  };

  const applyTextareaEdit = (el: HTMLTextAreaElement, result: EditResult) => {
    const prev = el.value;
    if (result.text !== prev) {
      // Replace only the minimal differing slice via execCommand so native Ctrl+Z undo keeps working.
      let prefixLen = 0;
      const minLen = Math.min(prev.length, result.text.length);
      while (prefixLen < minLen && prev[prefixLen] === result.text[prefixLen]) {
        prefixLen += 1;
      }
      let suffixLen = 0;
      while (
        suffixLen < minLen - prefixLen &&
        prev[prev.length - 1 - suffixLen] === result.text[result.text.length - 1 - suffixLen]
      ) {
        suffixLen += 1;
      }
      const oldEnd = prev.length - suffixLen;
      const inserted = result.text.slice(prefixLen, result.text.length - suffixLen);
      let appliedNative = false;
      try {
        el.focus();
        el.setSelectionRange(prefixLen, oldEnd);
        appliedNative = document.execCommand("insertText", false, inserted);
      } catch {
        appliedNative = false;
      }
      if (!appliedNative || el.value !== result.text) {
        handleBodyChange(result.text, result.selectionEnd);
      }
    }
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  type QuickFormatAction =
    | "h1"
    | "h2"
    | "h3"
    | "bold"
    | "italic"
    | "code"
    | "quote"
    | "todo"
    | "bullet"
    | "codeblock"
    | "math"
    | "table"
    | "hr"
    | "timestamp";

  const runFormatAction = (action: QuickFormatAction) => {
    if (!activeItem || activeItem.kind !== "standalone") return;
    if (editorMode === "preview") setEditorMode("edit");

    const execute = () => {
      const el = bodyTextareaRef.current;
      if (!el) return;
      const value = el.value;
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      if (action === "h1") return applyTextareaEdit(el, toggleLinePrefix(value, start, end, "# "));
      if (action === "h2") return applyTextareaEdit(el, toggleLinePrefix(value, start, end, "## "));
      if (action === "h3") return applyTextareaEdit(el, toggleLinePrefix(value, start, end, "### "));
      if (action === "quote") return applyTextareaEdit(el, toggleLinePrefix(value, start, end, "> "));
      if (action === "todo") return applyTextareaEdit(el, toggleLinePrefix(value, start, end, "- [ ] "));
      if (action === "bullet") return applyTextareaEdit(el, toggleLinePrefix(value, start, end, "- "));
      if (action === "bold") return applyTextareaEdit(el, wrapSelection(value, start, end, "**"));
      if (action === "italic") return applyTextareaEdit(el, wrapSelection(value, start, end, "*"));
      if (action === "code") return applyTextareaEdit(el, wrapSelection(value, start, end, "`"));

      const needsLeadingNewline = start > 0 && value[start - 1] !== "\n";
      const lead = needsLeadingNewline ? "\n\n" : "";
      if (action === "codeblock") {
        const snippet = `${lead}\`\`\`\n\n\`\`\`\n`;
        const caret = start + lead.length + 4;
        return applyTextareaEdit(el, {
          text: value.slice(0, start) + snippet + value.slice(end),
          selectionStart: caret,
          selectionEnd: caret,
        });
      }
      if (action === "math") {
        const selected = value.slice(start, end) || "E = mc^2";
        const snippet = `${lead}$$\n${selected}\n$$\n`;
        const caretStart = start + lead.length + 3;
        return applyTextareaEdit(el, {
          text: value.slice(0, start) + snippet + value.slice(end),
          selectionStart: caretStart,
          selectionEnd: caretStart + selected.length,
        });
      }
      if (action === "table") {
        const snippet = `${lead}| 列一 | 列二 | 列三 |\n| --- | --- | --- |\n|  |  |  |\n`;
        const caret = start + lead.length + 2;
        return applyTextareaEdit(el, {
          text: value.slice(0, start) + snippet + value.slice(end),
          selectionStart: caret,
          selectionEnd: caret + 2,
        });
      }
      if (action === "hr") {
        const snippet = `${lead}---\n\n`;
        const caret = start + snippet.length;
        return applyTextareaEdit(el, {
          text: value.slice(0, start) + snippet + value.slice(end),
          selectionStart: caret,
          selectionEnd: caret,
        });
      }
      const stamp = formatCurrentTimestamp();
      return applyTextareaEdit(el, {
        text: value.slice(0, start) + stamp + value.slice(end),
        selectionStart: start + stamp.length,
        selectionEnd: start + stamp.length,
      });
    };

    if (editorMode === "preview") {
      window.setTimeout(execute, 0);
    } else {
      execute();
    }
  };

  const handleApplyTemplate = (template: NoteTemplatePreset) => {
    if (!activeItem || activeItem.kind !== "standalone") return;
    if (editorMode === "preview") setEditorMode("edit");
    const next = applyNoteTemplate(draftTitle, draftBody, template);
    setDraftTitle(next.title);
    setDraftBody(next.body);
    scheduleStandaloneSave(activeItem.id, next.title, next.body);
    setPresetsOpen(false);
    pushToast({ kind: "success", title: `已应用「${template.label}」模板` });
    window.setTimeout(() => {
      const el = bodyTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(next.body.length, next.body.length);
      }
    }, 0);
  };

  const handleSelectSlashCommand = (item: SlashCommandEntry) => {
    const trigger = slashTrigger;
    const el = bodyTextareaRef.current;
    setSlashTrigger(null);
    if (!trigger || !el || !activeItem || activeItem.kind !== "standalone") return;

    const current = el.value;
    const stripped = current.slice(0, trigger.start) + current.slice(trigger.end);
    const caret = trigger.start;

    if (item.id === "wikilink") {
      const next = `${stripped.slice(0, caret)}[[${stripped.slice(caret)}`;
      updateActiveBody(next);
      setWikiTrigger({ start: caret, end: caret + 2, query: "" });
      window.setTimeout(() => {
        el.focus();
        el.setSelectionRange(caret + 2, caret + 2);
      }, 0);
      return;
    }

    if (item.id.startsWith("template:")) {
      const tplId = item.id.slice("template:".length);
      const tpl = NOTE_TEMPLATE_PRESETS.find((t) => t.id === tplId);
      if (tpl) {
        const next = applyNoteTemplate(draftTitle, stripped, tpl);
        setDraftTitle(next.title);
        setDraftBody(next.body);
        scheduleStandaloneSave(activeItem.id, next.title, next.body);
        pushToast({ kind: "success", title: `已插入「${tpl.label}」模板` });
        window.setTimeout(() => {
          el.focus();
          el.setSelectionRange(next.body.length, next.body.length);
        }, 0);
      }
      return;
    }

    // First remove `/query`, then apply the requested formatting action at the caret.
    applyTextareaEdit(el, { text: stripped, selectionStart: caret, selectionEnd: caret });
    window.setTimeout(() => {
      runFormatAction(item.id as QuickFormatAction);
    }, 0);
  };

  const handleEditorPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const imageFile = item.getAsFile();
          if (!imageFile) continue;
          e.preventDefault();
          const el = e.currentTarget;
          const insertAt = el.selectionStart ?? el.value.length;
          const insertEnd = el.selectionEnd ?? insertAt;
          const placeholder = "![正在保存图片…]()";
          applyTextareaEdit(el, {
            text: el.value.slice(0, insertAt) + placeholder + el.value.slice(insertEnd),
            selectionStart: insertAt,
            selectionEnd: insertAt + placeholder.length,
          });
          void api
            .uploadWorkspaceAttachment(imageFile)
            .then((uploaded) => {
              const targetEl = bodyTextareaRef.current;
              const currentText = targetEl ? targetEl.value : draftLatestRef.current.body;
              const altName = (imageFile.name || "粘贴图片").replace(/\.[^.]+$/, "") || "粘贴图片";
              const markdownImg = `![${altName}](${uploaded.url})`;
              const replaced = currentText.includes(placeholder)
                ? currentText.replace(placeholder, markdownImg)
                : `${currentText.replace(/\s+$/, "")}\n\n${markdownImg}\n`;
              updateActiveBody(replaced);
              pushToast({ kind: "success", title: "图片已保存至本地并插入笔记" });
            })
            .catch((err) => {
              const targetEl = bodyTextareaRef.current;
              const currentText = targetEl ? targetEl.value : draftLatestRef.current.body;
              if (currentText.includes(placeholder)) {
                updateActiveBody(currentText.replace(placeholder, ""));
              }
              pushToast({
                kind: "error",
                title: "粘贴图片失败",
                description: err instanceof Error ? err.message : "请确认后端服务正常运行",
              });
            });
          return;
        }
      }
    }
    const el = e.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (start === end) return;
    const pasted = e.clipboardData?.getData("text/uri-list") || e.clipboardData?.getData("text/plain") || "";
    const selected = el.value.slice(start, end);
    const linked = autoLinkPaste(selected, pasted.split(/\r?\n/)[0] || "");
    if (!linked) return;
    e.preventDefault();
    const nextText = el.value.slice(0, start) + linked + el.value.slice(end);
    applyTextareaEdit(el, {
      text: nextText,
      selectionStart: start,
      selectionEnd: start + linked.length,
    });
  };

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Protect Chinese/CJK IME composition completely.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;

    if (slashTrigger) {
      if (e.key === "Escape") {
        e.preventDefault();
        setSlashTrigger(null);
        return;
      }
      if (slashCommands.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSlashActiveIdx((idx) => (idx + 1) % slashCommands.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSlashActiveIdx((idx) => (idx - 1 + slashCommands.length) % slashCommands.length);
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          const target = slashCommands[slashActiveIdx] ?? slashCommands[0];
          if (target) handleSelectSlashCommand(target);
          return;
        }
      }
    }

    if (wikiTrigger) {
      if (e.key === "Escape") {
        e.preventDefault();
        setWikiTrigger(null);
        return;
      }
      if (wikiCandidates.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setWikiActiveIdx((idx) => (idx + 1) % wikiCandidates.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setWikiActiveIdx((idx) => (idx - 1 + wikiCandidates.length) % wikiCandidates.length);
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          const target = wikiCandidates[wikiActiveIdx] ?? wikiCandidates[0];
          if (target) handleInsertWikiCandidate(target);
          return;
        }
      }
    }

    const el = e.currentTarget;
    const mod = e.ctrlKey || e.metaKey;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const value = el.value;

    if (mod && !e.altKey) {
      const lower = e.key.toLowerCase();
      if (lower === "s") {
        e.preventDefault();
        const latest = draftLatestRef.current;
        flushDraftNow(latest.id, latest.title, latest.body, true);
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const latest = draftLatestRef.current;
        flushDraftNow(latest.id, latest.title, latest.body, true);
        el.blur();
        return;
      }
      if (!e.shiftKey && lower === "b") {
        e.preventDefault();
        applyTextareaEdit(el, wrapSelection(value, start, end, "**"));
        return;
      }
      if (!e.shiftKey && lower === "i") {
        e.preventDefault();
        applyTextareaEdit(el, wrapSelection(value, start, end, "*"));
        return;
      }
      if (e.shiftKey && lower === "k") {
        e.preventDefault();
        applyTextareaEdit(el, wrapSelection(value, start, end, "[", "](https://)"));
        return;
      }
      if (!e.shiftKey && (e.key === "`" || e.code === "Backquote")) {
        e.preventDefault();
        applyTextareaEdit(el, wrapSelection(value, start, end, "`"));
        return;
      }
      if (!e.shiftKey && (e.key === "1" || e.key === "2" || e.key === "3")) {
        e.preventDefault();
        applyTextareaEdit(el, toggleLinePrefix(value, start, end, `${"#".repeat(Number(e.key))} `));
        return;
      }
      if (e.shiftKey && (e.key === "7" || e.code === "Digit7")) {
        e.preventDefault();
        applyTextareaEdit(el, toggleLinePrefix(value, start, end, "1. "));
        return;
      }
      if (e.shiftKey && (e.key === "8" || e.code === "Digit8")) {
        e.preventDefault();
        applyTextareaEdit(el, toggleLinePrefix(value, start, end, "- "));
        return;
      }
      if (e.shiftKey && (e.key === "." || e.key === ">" || e.code === "Period")) {
        e.preventDefault();
        applyTextareaEdit(el, toggleLinePrefix(value, start, end, "> "));
        return;
      }
    }

    if (e.key === "Tab" && !mod && !e.altKey && editorMode !== "preview") {
      e.preventDefault();
      applyTextareaEdit(el, indentLines(value, start, end, e.shiftKey ? -1 : 1));
      return;
    }

    if (e.key === "Escape" && !mod && !e.altKey && !e.shiftKey) {
      el.blur();
      return;
    }

    if (e.key === "Enter" && !mod && !e.altKey && !e.shiftKey && start === end) {
      const continued = continueList(value, start);
      if (continued) {
        e.preventDefault();
        applyTextareaEdit(el, continued);
      }
    }
  };

  const handleBodyChange = (nextVal: string, selectionStart: number) => {
    updateActiveBody(nextVal);
    const nextWiki = detectWikiLinkTrigger(nextVal, selectionStart);
    setWikiTrigger(nextWiki);
    setSlashTrigger(
      nextWiki || activeItem?.kind !== "standalone"
        ? null
        : detectSlashCommandTrigger(nextVal, selectionStart),
    );
  };

  const handleSelectItem = (id: string) => {
    const latest = draftLatestRef.current;
    if (latest.id && dirtyRef.current) {
      flushDraftNow(latest.id, latest.title, latest.body);
    }
    lastUrlIdRef.current = id;
    setSelectedId(id);
    setMobilePane("editor");
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("id", id);
        return next;
      },
      { replace: true },
    );
  };

  const handleDeleteItem = async (item: StudioNoteItem) => {
    if (commitTimerRef.current !== null && draftLatestRef.current.id === item.id) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (item.kind === "standalone") {
      if (draftLatestRef.current.id === item.id) dirtyRef.current = false;
      const removed = await deleteNoteWithUndo({ id: item.id, title: item.title });
      if (!removed) return;
    } else {
      annDirtyRef.current = false;
      const removed = await deleteAnnotationWithUndo({
        id: item.id,
        sourceId: item.raw.sourceId,
        versionId: item.raw.versionId,
      });
      if (!removed) return;
    }
    if (selectedId === item.id || params.get("id") === item.id) {
      lastUrlIdRef.current = null;
      setSelectedId(null);
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (next.get("id") === item.id) next.delete("id");
          return next;
        },
        { replace: true },
      );
    }
  };

  const addTagToItem = useCallback(
    (item: StudioNoteItem, rawPath: string) => {
      const clean = normalizeTagPath(rawPath);
      if (!clean) return;
      if (item.kind === "standalone") {
        const nextTags = Array.from(new Set([...item.raw.tags, clean]));
        updateStandaloneNote(item.id, { tags: nextTags });
      } else {
        const prevTags = extensionsById[item.id]?.tags ?? [];
        setAnnotationTags(item.id, Array.from(new Set([...prevTags, clean])));
      }
      pushToast({ kind: "success", title: `已归类到 #${clean}` });
    },
    [extensionsById, updateStandaloneNote, setAnnotationTags, pushToast],
  );

  const removeTagFromItem = useCallback(
    (item: StudioNoteItem, rawPath: string) => {
      const clean = normalizeTagPath(rawPath);
      if (!clean) return;
      if (item.kind === "standalone") {
        const nextTags = item.raw.tags.filter((t) => normalizeTagPath(t) !== clean);
        const currentBody = activeItem?.id === item.id ? draftBody : item.raw.body;
        const strippedBody = stripInlineTag(currentBody, clean);
        const bodyChanged = strippedBody !== currentBody;
        if (activeItem?.id === item.id && bodyChanged) {
          setDraftBody(strippedBody);
          dirtyRef.current = false;
        }
        updateStandaloneNote(item.id, {
          tags: nextTags,
          ...(strippedBody !== item.raw.body ? { body: strippedBody } : {}),
        });
      } else {
        const prevTags = extensionsById[item.id]?.tags ?? [];
        setAnnotationTags(
          item.id,
          prevTags.filter((t) => normalizeTagPath(t) !== clean),
        );
        const currentNote = activeItem?.id === item.id ? annDraftNote : item.raw.note;
        const strippedNote = stripInlineTag(currentNote, clean);
        if (strippedNote !== item.raw.note) {
          if (activeItem?.id === item.id) setAnnDraftNote(strippedNote);
          updateAnnotationNote(
            item.raw.sourceId,
            item.raw.versionId,
            item.id,
            strippedNote,
          );
        }
      }
      pushToast({ kind: "info", title: `已移除标签 #${clean}` });
    },
    [
      activeItem?.id,
      draftBody,
      annDraftNote,
      extensionsById,
      updateStandaloneNote,
      setAnnotationTags,
      updateAnnotationNote,
      pushToast,
    ],
  );

  const tagOrganizerItem = tagOrganizerItemId ? itemById.get(tagOrganizerItemId) ?? null : null;

  const handleAddTag = (e: FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    const clean = normalizeTagPath(tagInput);
    if (!clean) return;
    setTagInput("");
    addTagToItem(activeItem, clean);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (!activeItem) return;
    removeTagFromItem(activeItem, tagToRemove);
  };

  const handleObjectEmbedClick = (embed: NoteObjectEmbed) => {
    if (embed.kind === "source") {
      navigate(`/sources/${encodeURIComponent(embed.id)}`);
    } else if (embed.kind === "concept") {
      navigate(`/galaxy?concept=${encodeURIComponent(embed.id)}`);
    } else if (embed.kind === "note") {
      if (itemById.has(embed.id)) {
        handleSelectItem(embed.id);
      } else {
        pushToast({ kind: "info", title: `未找到目标笔记「${embed.label}」` });
      }
    }
  };

  const openAnnotationInReader = (ann: DocumentAnnotation, detached = false) => {
    const queryParts: string[] = [];
    if (ann.versionId) queryParts.push(`version_id=${encodeURIComponent(ann.versionId)}`);
    if (typeof ann.charStart === "number") queryParts.push(`start=${ann.charStart}`);
    if (typeof ann.charEnd === "number") queryParts.push(`end=${ann.charEnd}`);
    if (ann.quote) queryParts.push(`snippet=${encodeURIComponent(ann.quote.slice(0, 80))}`);
    const suffix = queryParts.join("&");
    const path = `/sources/${encodeURIComponent(ann.sourceId)}${suffix ? `?${suffix}` : ""}`;
    if (detached) {
      const src = sourceById.get(ann.sourceId);
      const label = src ? cleanDisplayTitle(src.title || src.source_name) : "原文对照";
      openDetachedWithFeedback(path, label);
    } else {
      navigate(path);
    }
  };

  const metrics = useMemo(() => {
    if (!activeItem) return computeNoteMetrics("");
    const text =
      activeItem.kind === "standalone"
        ? `${draftTitle}\n${draftBody}`
        : `${activeItem.raw.quote}\n${annDraftNote}`;
    return computeNoteMetrics(text);
  }, [activeItem, draftTitle, draftBody, annDraftNote]);

  const headings = useMemo(
    () => (activeItem?.kind === "standalone" ? extractMarkdownHeadings(draftBody) : []),
    [activeItem?.kind, draftBody],
  );

  const outgoingEmbeds = useMemo(
    () => extractObjectEmbeds(activeTextForEditing),
    [activeTextForEditing],
  );

  const backlinksData = useMemo(() => {
    type NoteBacklink = {
      id: string;
      title: string;
      snippet: string;
      reason: string;
    };
    type BoardBacklink = {
      key: string;
      graphId: string;
      cardTitle: string;
      boardLabel: string;
      reason: string;
      href: string;
    };
    type AnnotationBacklink = {
      id: string;
      title: string;
      sourceTitle: string;
      reason: string;
    };

    const noteBacklinks: NoteBacklink[] = [];
    const boardBacklinks: BoardBacklink[] = [];
    const annotationBacklinks: AnnotationBacklink[] = [];

    if (!activeItem) {
      return { noteBacklinks, boardBacklinks, annotationBacklinks, totalCount: 0 };
    }

    const activeId = activeItem.id;
    const rawTitle =
      activeItem.kind === "standalone" ? activeItem.raw.title.trim() : activeItem.title.trim();
    const activeTitle = rawTitle === "未命名笔记" ? "" : rawTitle;
    const seenNoteIds = new Set<string>();
    const seenAnnIds = new Set<string>();

    // 1. Other standalone notes
    for (const note of standaloneNotes) {
      if (note.id === activeId) continue;
      const reason = matchBacklinkReason(note.body, activeId, activeTitle);
      if (!reason) continue;
      seenNoteIds.add(note.id);
      const displayTitle =
        note.title.trim() ||
        note.body.trim().split(/\r?\n/)[0]?.replace(/^#+\s*/, "").slice(0, 40) ||
        "未命名笔记";
      noteBacklinks.push({
        id: note.id,
        title: displayTitle,
        snippet: note.body.replace(/\s+/g, " ").trim().slice(0, 72),
        reason,
      });
    }

    // 2. Spatial board cards (pinnedNotes across all boards in boardStore)
    for (const [graphId, overlay] of Object.entries(boardByGraph)) {
      if (!overlay?.pinnedNotes?.length) continue;
      const isSourceBoard = graphId.startsWith("source-board:");
      const sourceBoardId = isSourceBoard ? graphId.slice("source-board:".length) : "";
      const boundSource = sourceBoardId ? sourceById.get(sourceBoardId) : undefined;
      const href = isSourceBoard
        ? `/sources/${encodeURIComponent(sourceBoardId)}`
        : `/knowledge?graph=${encodeURIComponent(graphId)}`;

      for (const card of overlay.pinnedNotes) {
        const combined = `${card.title || ""}\n${card.body || ""}\n${card.sourceAnchor?.quote || ""}`;
        let reason = matchBacklinkReason(combined, activeId, activeTitle);
        if (!reason && activeItem.kind === "annotation" && card.sourceAnchor?.annotationId === activeId) {
          reason = "摘录卡源自此批注";
        }
        if (!reason) continue;

        const boardLabel = boundSource
          ? cleanDisplayTitle(boundSource.title || boundSource.source_name, "资料空间白板")
          : card.sourceAnchor?.sourceTitle
            ? cleanDisplayTitle(card.sourceAnchor.sourceTitle, "线索白板")
            : isSourceBoard
              ? "资料空间白板"
              : "线索白板";
        const cardTitle =
          (card.title || "").trim() ||
          (card.body || "").replace(/\s+/g, " ").trim().slice(0, 42) ||
          "白板便签卡片";

        boardBacklinks.push({
          key: `${graphId}:${card.id}`,
          graphId,
          cardTitle,
          boardLabel,
          reason,
          href,
        });
      }
    }

    // 3. Source annotations mentioning or linking to this note
    for (const ann of allAnnotations) {
      if (ann.id === activeId) continue;
      const reason = matchBacklinkReason(ann.note, activeId, activeTitle);
      if (!reason) continue;
      seenAnnIds.add(ann.id);
      const src = sourceById.get(ann.sourceId);
      const sourceTitle = src ? cleanDisplayTitle(src.title || src.source_name) : "关联资料";
      annotationBacklinks.push({
        id: ann.id,
        title: ann.quote.replace(/\s+/g, " ").trim().slice(0, 44) || "原文划线摘录",
        sourceTitle,
        reason,
      });
    }

    // Include explicit manual relations in matching buckets if not already detected
    for (const link of links) {
      const otherId =
        link.fromId === activeId ? link.toId : link.toId === activeId ? link.fromId : null;
      if (!otherId) continue;
      const other = itemById.get(otherId);
      if (!other) continue;
      if (other.kind === "standalone" && !seenNoteIds.has(otherId)) {
        seenNoteIds.add(otherId);
        noteBacklinks.push({
          id: other.id,
          title: other.title,
          snippet: other.snippet.slice(0, 72),
          reason: link.label || "关系串联",
        });
      } else if (other.kind === "annotation" && !seenAnnIds.has(otherId)) {
        seenAnnIds.add(otherId);
        annotationBacklinks.push({
          id: other.id,
          title: other.title,
          sourceTitle: other.sourceTitle,
          reason: link.label || "关系串联",
        });
      }
    }

    return {
      noteBacklinks,
      boardBacklinks,
      annotationBacklinks,
      totalCount: noteBacklinks.length + boardBacklinks.length + annotationBacklinks.length,
    };
  }, [activeItem, standaloneNotes, allAnnotations, boardByGraph, links, itemById, sourceById]);

  const itemRelations = useMemo(() => {
    if (!activeItem) return [];
    return links
      .filter((l) => l.fromId === activeItem.id || l.toId === activeItem.id)
      .map((link) => {
        const peerId = link.fromId === activeItem.id ? link.toId : link.fromId;
        const peer = itemById.get(peerId) ?? null;
        const kindMeta =
          NOTE_RELATION_OPTIONS.find((opt) => opt.id === link.kind) ?? NOTE_RELATION_OPTIONS[0];
        return { link, peer, kindMeta };
      });
  }, [activeItem, links, itemById]);

  const jumpToHeadingLine = (lineNumber: number) => {
    if (activeItem?.kind === "standalone" && editorMode === "preview") {
      setEditorMode("edit");
    }
    window.setTimeout(() => {
      const el = bodyTextareaRef.current;
      if (!el) return;
      const lines = el.value.split(/\r?\n/);
      let offset = 0;
      for (let i = 0; i < Math.min(lineNumber - 1, lines.length); i += 1) {
        offset += lines[i].length + 1;
      }
      el.focus();
      el.setSelectionRange(offset, offset);
    }, 0);
  };

  const handleCreateRelation = (e: FormEvent) => {
    e.preventDefault();
    if (!activeItem || !relTargetId || relTargetId === activeItem.id) return;
    const created = addNoteLink({
      fromId: activeItem.id,
      toId: relTargetId,
      kind: relKind,
      label: relLabel,
    });
    if (created) {
      setRelTargetId("");
      setRelLabel("");
      pushToast({ kind: "success", title: "已建立跨笔记关系串联" });
    } else {
      pushToast({ kind: "info", title: "该关系串联已存在" });
    }
  };

  const openNoteMoreMenu = (e: ReactMouseEvent, item: StudioNoteItem) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const itemTagSet = new Set(item.tags.map((t) => normalizeTagPath(t)));
    openContextMenu(
      rect.right - 210,
      rect.bottom + 6,
      [
        {
          id: "organize-tags",
          label: "归类到多级标签…",
          onSelect: () => setTagOrganizerItemId(item.id),
        },
        ...quickTagPaths.map((tagPath) => {
          const has = itemTagSet.has(tagPath);
          return {
            id: `quick-tag-${tagPath}`,
            label: `${has ? "✓ " : "+ "}#${tagPath}`,
            onSelect: () => {
              if (has) removeTagFromItem(item, tagPath);
              else addTagToItem(item, tagPath);
            },
          };
        }),
        { id: "sep-tag", separator: true },
        {
          id: "toggle-pin",
          label: item.pinned ? "取消置顶" : "置顶收藏",
          onSelect: () => {
            if (item.kind === "standalone") {
              toggleStandalonePinned(item.id);
            } else {
              toggleAnnotationPinned(item.id);
            }
          },
        },
        ...(item.kind === "standalone"
          ? [
              {
                id: "mode-edit",
                label: "纯编辑视图",
                onSelect: () => setEditorMode("edit"),
              },
              {
                id: "mode-split",
                label: "编辑 + 预览分栏",
                onSelect: () => setEditorMode("split"),
              },
              {
                id: "mode-preview",
                label: "纯阅读预览视图",
                onSelect: () => setEditorMode("preview"),
              },
              { id: "sep-mode", separator: true },
            ]
          : []),
        ...HIGHLIGHT_COLORS.map((c) => ({
          id: `color-${c.id}`,
          label: `标记颜色：${c.label}${item.color === c.id ? " ✓" : ""}`,
          onSelect: () => {
            if (item.kind === "standalone") {
              updateStandaloneNote(item.id, { color: c.id });
            } else {
              updateAnnotationColor(item.raw.sourceId, item.raw.versionId, item.id, c.id);
            }
          },
        })),
        { id: "sep-actions", separator: true },
        {
          id: "copy-embed",
          label: "复制 [[笔记双链]]",
          onSelect: () => {
            void copyPlainText(formatObjectEmbed("note", item.id, item.title));
            pushToast({ kind: "success", title: "已复制 [[笔记双链]]" });
          },
        },
        {
          id: "detach-win",
          label: "拆出为独立桌面窗口",
          onSelect: () =>
            openDetachedWithFeedback(`/notes?id=${encodeURIComponent(item.id)}`, item.title),
        },
        { id: "sep-del", separator: true },
        {
          id: "delete-note",
          label: item.kind === "standalone" ? "删除此随记" : "删除此划线",
          danger: true,
          onSelect: () => handleDeleteItem(item),
        },
      ],
      item.title,
    );
  };

  const smartFilterOptions = useMemo(
    () => [
      { value: "all" as SmartFilter, label: `全部笔记 (${smartCounts.all})` },
      { value: "standalone" as SmartFilter, label: `独立随记 (${smartCounts.standalone})` },
      { value: "annotation" as SmartFilter, label: `原文划线 (${smartCounts.annotation})` },
      { value: "pinned" as SmartFilter, label: `置顶收藏 (${smartCounts.pinned})` },
      { value: "untagged" as SmartFilter, label: `未加标签 (${smartCounts.untagged})` },
    ],
    [smartCounts],
  );

  const relationTargetOptions = useMemo(
    () => [
      { value: "", label: "选择关联的目标笔记…" },
      ...allItems
        .filter((it) => it.id !== activeItem?.id)
        .slice(0, 60)
        .map((it) => ({
          value: it.id,
          label: it.title.slice(0, 30),
        })),
    ],
    [allItems, activeItem?.id],
  );

  const safeRelTargetId = useMemo(
    () => (relationTargetOptions.some((opt) => opt.value === relTargetId) ? relTargetId : ""),
    [relationTargetOptions, relTargetId],
  );

  return (
    <TooltipProvider>
      <div className="relative flex-1 h-full min-h-0 flex flex-col overflow-hidden bg-[var(--bg-surface)]">
        <DesktopPageHeader
          title="笔记库"
          subtitle={
            activeTagFilter
              ? viewMode === "wall"
                ? `#${activeTagFilter}`
                : `#${activeTagFilter} · ${filteredItems.length} 条`
              : `${allItems.length} 条笔记`
          }
          actions={
            <>
              {viewMode === "wall" ? (
                <div className="relative hidden sm:block">
                  <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="筛选卡片墙…"
                    aria-label="筛选笔记"
                    className="h-7 w-40 pl-7 pr-6 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      aria-label="清空搜索"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              ) : null}

              <AnimatedTabs<StudioViewMode>
                value={viewMode}
                onValueChange={setViewMode}
                ariaLabel="切换笔记视图"
                items={[
                  { value: "studio", label: "精编", icon: <PenLine className="h-3 w-3" /> },
                  { value: "wall", label: "卡片墙", icon: <LayoutGrid className="h-3 w-3" /> },
                ]}
              />

              <Button
                size="sm"
                variant="primary"
                className="h-7 px-2.5 text-xs"
                onClick={() => handleCreateNote(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">新建笔记</span>
              </Button>
            </>
          }
        />

        {viewMode === "wall" ? (
          <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll px-4 sm:px-6 py-4">
            <div className="max-w-6xl mx-auto space-y-3">
              {activeTagFilter ? (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-xs text-[var(--accent)]">
                  <span className="truncate">当前标签过滤：#{activeTagFilter}</span>
                  <button
                    type="button"
                    onClick={() => setActiveTagFilter(null)}
                    className="inline-flex items-center gap-1 font-medium hover:underline shrink-0"
                  >
                    <X className="h-3 w-3" />
                    清除标签
                  </button>
                </div>
              ) : null}
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs text-[var(--ink-muted)]">
                    正在加载笔记卡片墙…
                  </div>
                }
              >
                <LazyNotesWallView
                  sources={sources}
                  searchQuery={searchQuery}
                  mode="wall"
                  activeTag={activeTagFilter}
                  onTagChange={setActiveTagFilter}
                />
              </Suspense>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Pane 1: Pure Crisp White Note Stream with Compact Smart Filter Bar */}
            <section
              aria-label="笔记列表"
              className={cn(
                "ns-list-pane flex-col shrink-0 h-full border-r border-[var(--border-default)] bg-[var(--bg-surface)]",
                mobilePane === "editor" ? "hidden md:flex" : "flex",
              )}
            >
              <div className="px-3 pt-2.5 pb-2 space-y-2 border-b border-[var(--border-default)] shrink-0">
                <div className="flex items-center gap-1.5">
                  <CompactSelect<SmartFilter>
                    value={smartFilter}
                    onValueChange={(next) => {
                      setSmartFilter(next);
                      setMobilePane("list");
                    }}
                    ariaLabel="按智能分组筛选笔记"
                    options={smartFilterOptions}
                    className="h-7 flex-1 min-w-0 px-2.5 text-xs bg-[var(--bg-subtle)] border-transparent shadow-none"
                  />

                  <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
                    <SimpleTooltip
                      label={activeTagFilter ? `标签筛选：#${activeTagFilter}` : "按嵌套标签筛选"}
                    >
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          aria-label="按嵌套标签筛选"
                          className={cn(
                            "v2-pressable h-7 w-7 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors",
                            activeTagFilter || tagPopoverOpen
                              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                          )}
                        >
                          <Hash className="h-3.5 w-3.5" />
                        </button>
                      </PopoverTrigger>
                    </SimpleTooltip>
                    <PopoverContent
                      align="start"
                      sideOffset={6}
                      className="w-60 p-2.5 rounded-xl flex flex-col max-h-80"
                    >
                      <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-[var(--border-default)] shrink-0">
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          嵌套标签树
                        </span>
                        {activeTagFilter ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTagFilter(null);
                              setTagPopoverOpen(false);
                            }}
                            className="text-xs text-[var(--accent)] hover:underline"
                          >
                            清除
                          </button>
                        ) : null}
                      </div>
                      <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll pt-1.5 space-y-0.5">
                        {tagTree.length === 0 ? (
                          <p className="px-2 py-2 text-xs text-[var(--ink-muted)] leading-relaxed">
                            在正文写 #主题/子主题# 自动归类
                          </p>
                        ) : (
                          tagTree.map((node) => (
                            <StudioTagBranch
                              key={node.fullPath}
                              node={node}
                              depth={0}
                              activeTag={activeTagFilter}
                              expanded={expandedTags}
                              onToggleExpand={(path, currentOpen) =>
                                setExpandedTags((prev) => ({ ...prev, [path]: !currentOpen }))
                              }
                              onSelect={(path) => {
                                setActiveTagFilter(activeTagFilter === path ? null : path);
                                setTagPopoverOpen(false);
                                setMobilePane("list");
                              }}
                            />
                          ))
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>

                  <SimpleTooltip label="搜索笔记">
                    <button
                      type="button"
                      onClick={() => setSearchOpen((v) => !v)}
                      aria-label="搜索笔记"
                      className={cn(
                        "v2-pressable h-7 w-7 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors",
                        searchOpen || searchQuery
                          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                      )}
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                  </SimpleTooltip>
                </div>

                {/* Color Filter Swatches + Active Tag Chip */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {HIGHLIGHT_COLORS.map((c) => {
                      const active = colorFilter === c.id;
                      return (
                        <SimpleTooltip
                          key={c.id}
                          label={active ? `取消${c.label}筛选` : `按${c.label}筛选`}
                        >
                          <button
                            type="button"
                            aria-label={`按${c.label}筛选`}
                            onClick={() => setColorFilter(active ? "all" : c.id)}
                            className={cn(
                              "h-3.5 w-3.5 rounded-full transition-transform",
                              active
                                ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                                : "opacity-65 hover:opacity-100",
                            )}
                            style={{ backgroundColor: c.swatch }}
                          />
                        </SimpleTooltip>
                      );
                    })}
                    {colorFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => setColorFilter("all")}
                        className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] ml-0.5"
                      >
                        全部
                      </button>
                    ) : null}
                  </div>

                  {activeTagFilter ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium max-w-36">
                      <span className="truncate">#{activeTagFilter}</span>
                      <button
                        type="button"
                        aria-label="清除标签过滤"
                        onClick={() => setActiveTagFilter(null)}
                        className="hover:opacity-75 shrink-0"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                      {filteredItems.length} 条
                    </span>
                  )}
                </div>

                {searchOpen || searchQuery ? (
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="搜标题、摘录或 #标签…"
                      aria-label="搜索笔记"
                      className="w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        aria-label="清空搜索"
                        onClick={() => setSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll px-2.5 py-2 space-y-1">
                {filteredItems.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2.5">
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">
                      {allItems.length === 0 ? "还没有任何笔记" : "暂无匹配结果"}
                    </p>
                    <Button size="sm" variant="secondary" onClick={() => handleCreateNote(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      写第一篇笔记
                    </Button>
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const active = activeItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        ref={bindNoteCardRef(item.id)}
                        role="button"
                        tabIndex={0}
                        data-active={active ? "true" : "false"}
                        onClick={() => handleSelectItem(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectItem(item.id);
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          const itemTagSet = new Set(item.tags.map((t) => normalizeTagPath(t)));
                          openContextMenu(
                            e.clientX,
                            e.clientY,
                            [
                              {
                                id: "organize-tags",
                                label: "归类到多级标签…",
                                onSelect: () => setTagOrganizerItemId(item.id),
                              },
                              ...quickTagPaths.map((tagPath) => {
                                const has = itemTagSet.has(tagPath);
                                return {
                                  id: `quick-tag-${tagPath}`,
                                  label: `${has ? "✓ " : "+ "}#${tagPath}`,
                                  onSelect: () => {
                                    if (has) removeTagFromItem(item, tagPath);
                                    else addTagToItem(item, tagPath);
                                  },
                                };
                              }),
                              { id: "sep-tag", separator: true },
                              {
                                id: "pin",
                                label: item.pinned ? "取消置顶" : "置顶收藏",
                                onSelect: () => {
                                  if (item.kind === "standalone") {
                                    toggleStandalonePinned(item.id);
                                  } else {
                                    toggleAnnotationPinned(item.id);
                                  }
                                },
                              },
                              ...(item.kind === "annotation"
                                ? [
                                    {
                                      id: "open-src",
                                      label: "跳回原文定位",
                                      onSelect: () => openAnnotationInReader(item.raw, false),
                                    },
                                  ]
                                : []),
                              {
                                id: "copy-link",
                                label: "复制 [[笔记双链]]",
                                onSelect: () => {
                                  void copyPlainText(
                                    formatObjectEmbed("note", item.id, item.title),
                                  );
                                  pushToast({ kind: "success", title: "已复制双链引用" });
                                },
                              },
                              {
                                id: "detach-note",
                                label: "在独立桌面窗口打开",
                                onSelect: () =>
                                  openDetachedWithFeedback(
                                    `/notes?id=${encodeURIComponent(item.id)}`,
                                    item.title,
                                  ),
                              },
                              { id: "sep-del", separator: true },
                              {
                                id: "delete",
                                label: item.kind === "standalone" ? "删除此随记" : "删除此划线",
                                danger: true,
                                onSelect: () => handleDeleteItem(item),
                              },
                            ],
                            item.title,
                          );
                        }}
                        className="ns-note-card p-3 pl-4 cursor-pointer select-none"
                      >
                        {/* Signature 3px Coral Left Active Bar */}
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2.5 bottom-2.5 rounded-r-full"
                            style={{ width: 3, backgroundColor: "var(--coral)" }}
                          />
                        ) : null}

                        <div className="flex items-start justify-between gap-1.5">
                          <p className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.pinned ? <Pin className="h-3 w-3 text-[var(--coral)]" /> : null}
                            {item.kind === "annotation" ? (
                              <Highlighter className="h-3 w-3 text-[var(--ink-muted)]" />
                            ) : null}
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                          {item.snippet}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                          <span className="truncate">
                            {item.kind === "annotation"
                              ? item.sourceTitle
                              : item.tags[0]
                                ? `#${item.tags[0]}`
                                : "随记"}
                          </span>
                          <span className="tabular-nums shrink-0">
                            {formatShortDate(item.updatedAt || item.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Pane 2: Pure Gallery Editorial Writing Canvas */}
            <section
              ref={paperPaneRef}
              aria-label="笔记写作纸面"
              className={cn(
                "flex-1 min-w-0 h-full relative flex-col overflow-hidden transition-colors duration-200",
                mobilePane === "list" ? "hidden md:flex" : "flex",
              )}
              style={{ backgroundColor: resolveNotePaperBackground(paperPrefs.paper) }}
            >
              <ContentWidthHandles
                containerRef={paperPaneRef}
                storageKey="nexus-v2-notes-content-width"
                disabled={!activeItem || (activeItem.kind === "standalone" && editorMode === "split")}
                minWidth={540}
                edgeBudget={64}
                handleGap={4}
                safeEdge={16}
              />
              <InPageFindBar
                open={findOpen && Boolean(activeItem)}
                query={findQuery}
                matchCount={activeFindCount}
                activeIndex={findActiveIndex}
                placeholder="在当前笔记中查找…"
                className="top-12"
                onQueryChange={(next) => {
                  setFindQuery(next);
                  setFindActiveIndex(0);
                  if (editorMode !== "preview" && next.trim()) {
                    const nextRanges = findTextRanges(draftBody, next);
                    if (nextRanges.length > 0 && bodyTextareaRef.current) {
                      bodyTextareaRef.current.setSelectionRange(
                        nextRanges[0].start,
                        nextRanges[0].end,
                      );
                    }
                  }
                }}
                onPrev={() => {
                  const nextIdx =
                    activeFindCount > 0
                      ? (findActiveIndex - 1 + activeFindCount) % activeFindCount
                      : 0;
                  setFindActiveIndex(nextIdx);
                  if (editorMode !== "preview") focusEditFindMatch(nextIdx);
                }}
                onNext={() => {
                  const nextIdx = activeFindCount > 0 ? (findActiveIndex + 1) % activeFindCount : 0;
                  setFindActiveIndex(nextIdx);
                  if (editorMode !== "preview") focusEditFindMatch(nextIdx);
                }}
                onClose={() => {
                  setFindOpen(false);
                  setFindQuery("");
                }}
              />
              <button
                type="button"
                onClick={() => setMobilePane("list")}
                className="md:hidden absolute top-3 left-4 z-20 inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-secondary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>列表</span>
              </button>
              {!activeItem ? (
                <div className="flex-1 flex items-center justify-center p-8">
                  <EmptyState
                    icon={<StickyNote className="h-5 w-5 text-[var(--accent)]" />}
                    title="静谧写作纸面"
                    description="支持 #父标签/子标签# 自动归类、输入 [[ 实时双链资料与概念，以及笔记浮层概览、大纲与反链。"
                    action={
                      <Button variant="primary" size="sm" onClick={() => handleCreateNote(true)}>
                        <Plus className="h-4 w-4" />
                        新建一篇笔记
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  {/* Compact Floating Pill in Top-Right (uses CSS var(--win-controls-inset-right)) */}
                  <div className="ns-floating-pill absolute top-3 z-20 inline-flex items-center gap-0.5 px-1.5 h-8 rounded-full select-none">
                    {activeItem.kind === "standalone" ? (
                      <SimpleTooltip
                        label={`切换视图（当前：${editorMode === "edit" ? "纯编辑" : editorMode === "split" ? "分栏" : "预览"}）`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setEditorMode((m) =>
                              m === "edit" ? "split" : m === "split" ? "preview" : "edit",
                            )
                          }
                          aria-label="切换编辑与预览视图"
                          className="v2-pressable h-6 px-2 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 transition-colors"
                        >
                          {editorMode === "edit" ? (
                            <Pencil className="h-3 w-3" />
                          ) : editorMode === "split" ? (
                            <Columns2 className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                          <span>Aa</span>
                        </button>
                      </SimpleTooltip>
                    ) : null}

                    {activeItem.kind === "standalone" && saveState !== "idle" ? (
                      saveState === "error" ? (
                        <button
                          type="button"
                          onClick={() => flushDraftNow(draftNoteId, draftTitle, draftBody, true)}
                          className="v2-pressable h-6 px-2 rounded-full text-xs font-medium text-[var(--danger)] bg-[var(--danger-soft)] hover:opacity-90 transition-opacity"
                          title="与本地服务同步失败，点击重试保存"
                        >
                          保存失败 · 重试
                        </button>
                      ) : (
                        <span
                          aria-live="polite"
                          className={cn(
                            "px-2 text-xs tabular-nums select-none",
                            saveState === "dirty" || saveState === "saving"
                              ? "text-[var(--ink-muted)]"
                              : "text-[var(--ink-secondary)]",
                          )}
                        >
                          {saveState === "dirty"
                            ? "未保存"
                            : saveState === "saving"
                              ? "保存中…"
                              : savedAt
                                ? `已保存 ${savedAt}`
                                : "已保存"}
                        </span>
                      )
                    ) : null}

                    <SimpleTooltip label="在光标处插入 [[知识对象双链]]">
                      <button
                        type="button"
                        onClick={handleTriggerWikiButton}
                        aria-label="插入知识对象双链"
                        className="v2-pressable h-6 px-2 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        [[
                      </button>
                    </SimpleTooltip>

                    {activeItem.kind === "standalone" ? (
                      <Popover open={presetsOpen} onOpenChange={setPresetsOpen}>
                        <SimpleTooltip label="快捷格式、笔记模板与纸面排版预设">
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              aria-label="编辑预设与排版"
                              className={cn(
                                "v2-pressable h-6 px-2 rounded-full text-xs font-medium inline-flex items-center gap-1 transition-colors",
                                presetsOpen
                                  ? "bg-[var(--bg-elevated)] text-[var(--accent)] shadow-xs"
                                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                              )}
                            >
                              <SlidersHorizontal className="h-3 w-3" />
                              <span className="hidden sm:inline">预设</span>
                            </button>
                          </PopoverTrigger>
                        </SimpleTooltip>

                        <PopoverContent
                          align="end"
                          sideOffset={8}
                          aria-label="编辑预设与排版面板"
                          className="w-80 max-w-[92vw] p-3.5 rounded-2xl space-y-3.5"
                        >
                          {/* Quick Markdown Format Inserts */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                                快捷格式插入
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updatePaperPrefs({ showFormatBar: !paperPrefs.showFormatBar })
                                }
                                className={cn(
                                  "text-[11px] px-2 py-0.5 rounded-full transition-colors",
                                  paperPrefs.showFormatBar
                                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                    : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                                )}
                              >
                                {paperPrefs.showFormatBar ? "格式栏：开" : "常驻格式栏"}
                              </button>
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {(
                                [
                                  { id: "h1", label: "H1 标题" },
                                  { id: "h2", label: "H2 标题" },
                                  { id: "h3", label: "H3 小节" },
                                  { id: "bold", label: "加粗" },
                                  { id: "italic", label: "斜体" },
                                  { id: "code", label: "行内码" },
                                  { id: "quote", label: "引用" },
                                  { id: "todo", label: "待办" },
                                  { id: "bullet", label: "列表" },
                                  { id: "codeblock", label: "代码块" },
                                  { id: "math", label: "公式" },
                                  { id: "table", label: "表格" },
                                  { id: "hr", label: "分割线" },
                                  { id: "timestamp", label: "时间戳" },
                                ] as const
                              ).map((btn) => (
                                <button
                                  key={btn.id}
                                  type="button"
                                  onClick={() => {
                                    runFormatAction(btn.id);
                                    setPresetsOpen(false);
                                  }}
                                  className="v2-pressable h-7 px-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[11px] text-[var(--ink-primary)] transition-colors truncate"
                                >
                                  {btn.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Structured Note Templates */}
                          <div className="space-y-1.5 pt-2.5 border-t border-[var(--border-default)]">
                            <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                              结构化模板预设
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {NOTE_TEMPLATE_PRESETS.map((tpl) => (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  onClick={() => handleApplyTemplate(tpl)}
                                  className="v2-pressable p-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-left transition-colors"
                                >
                                  <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                    {tpl.label}
                                  </p>
                                  <p className="text-[10px] text-[var(--ink-muted)] truncate mt-0.5">
                                    {tpl.desc}
                                  </p>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Paper Typography Presets */}
                          <div className="space-y-2 pt-2.5 border-t border-[var(--border-default)]">
                            <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                              纸面排版预设
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  { id: "sans", label: "无衬线" },
                                  { id: "serif", label: "衬线纸感" },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => updatePaperPrefs({ font: opt.id })}
                                  className={cn(
                                    "h-7 rounded-lg text-xs transition-colors",
                                    paperPrefs.font === opt.id
                                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { size: 14 as const, label: "小 14" },
                                  { size: 15 as const, label: "中 15" },
                                  { size: 17 as const, label: "大 17" },
                                ]
                              ).map((opt) => (
                                <button
                                  key={opt.size}
                                  type="button"
                                  onClick={() => updatePaperPrefs({ fontSize: opt.size })}
                                  className={cn(
                                    "h-7 rounded-lg text-xs tabular-nums transition-colors",
                                    paperPrefs.fontSize === opt.size
                                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { lh: 1.65 as const, label: "紧凑行距" },
                                  { lh: 1.85 as const, label: "标准行距" },
                                  { lh: 2.05 as const, label: "宽松行距" },
                                ]
                              ).map((opt) => (
                                <button
                                  key={opt.lh}
                                  type="button"
                                  onClick={() => updatePaperPrefs({ lineHeight: opt.lh })}
                                  className={cn(
                                    "h-7 rounded-lg text-[11px] transition-colors",
                                    paperPrefs.lineHeight === opt.lh
                                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { id: "default" as const, label: "默认纸面" },
                                  { id: "sepia" as const, label: "暖纸护眼" },
                                  { id: "bamboo" as const, label: "竹青静读" },
                                ]
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => updatePaperPrefs({ paper: opt.id })}
                                  className={cn(
                                    "h-7 rounded-lg text-[11px] transition-colors",
                                    paperPrefs.paper === opt.id
                                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                      : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    ) : null}

                    <Popover open={infoOpen} onOpenChange={setInfoOpen}>
                      <SimpleTooltip label="笔记信息（概览 / 大纲 / 反链）">
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            aria-label="切换信息浮层"
                            className={cn(
                              "v2-pressable h-6 w-6 rounded-full inline-flex items-center justify-center transition-colors",
                              infoOpen
                                ? "bg-[var(--bg-elevated)] text-[var(--ink-primary)] shadow-xs"
                                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                            )}
                          >
                            <Info className="h-3.5 w-3.5" />
                          </button>
                        </PopoverTrigger>
                      </SimpleTooltip>

                      <PopoverContent
                        align="end"
                        sideOffset={8}
                        aria-label="笔记浮层概览、大纲与反链"
                        className="ns-info-popover p-3.5 rounded-2xl flex flex-col"
                      >
                        <AnimatedTabs<InfoPopoverTab>
                          value={infoTab}
                          onValueChange={setInfoTab}
                          ariaLabel="笔记信息标签页"
                          className="ns-info-tabs mb-3 shrink-0"
                          items={[
                            { value: "overview", label: "概览" },
                            { value: "outline", label: "大纲" },
                            {
                              value: "links",
                              label: "反链",
                              badge:
                                backlinksData.totalCount + itemRelations.length > 0 ? (
                                  <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                                    {backlinksData.totalCount + itemRelations.length}
                                  </span>
                                ) : undefined,
                            },
                          ]}
                        />

                        <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll space-y-3.5">
                          {infoTab === "overview" ? (
                            <>
                              <div className="grid grid-cols-2 gap-2">
                                <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                                  <p className="text-[11px] text-[var(--ink-muted)]">字数</p>
                                  <p className="text-sm font-semibold tabular-nums mt-0.5">
                                    {metrics.words}
                                  </p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                                  <p className="text-[11px] text-[var(--ink-muted)]">预计阅读</p>
                                  <p className="text-sm font-semibold tabular-nums mt-0.5">
                                    {metrics.readingMinutes} 分钟
                                  </p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                                  <p className="text-[11px] text-[var(--ink-muted)]">段落数</p>
                                  <p className="text-sm font-semibold tabular-nums mt-0.5">
                                    {metrics.paragraphs}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setInfoTab("links")}
                                  className="p-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-left transition-colors"
                                >
                                  <p className="text-[11px] text-[var(--ink-muted)]">反向链接</p>
                                  <p className="text-sm font-semibold tabular-nums mt-0.5 text-[var(--accent)]">
                                    {backlinksData.totalCount}
                                  </p>
                                </button>
                              </div>

                              <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] space-y-2 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--ink-muted)]">条目类型</span>
                                  <span className="font-medium text-[var(--ink-primary)]">
                                    {activeItem.kind === "standalone" ? "独立随记" : "原文划线"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--ink-muted)]">最近更新</span>
                                  <span className="tabular-nums text-[var(--ink-secondary)]">
                                    {formatShortDate(activeItem.updatedAt || activeItem.createdAt)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-default)]">
                                  <span className="text-[var(--ink-muted)]">色彩标记</span>
                                  <div className="flex items-center gap-1.5">
                                    {HIGHLIGHT_COLORS.map((c) => (
                                      <button
                                        key={c.id}
                                        type="button"
                                        aria-label={`设为${c.label}`}
                                        onClick={() => {
                                          if (activeItem.kind === "standalone") {
                                            updateStandaloneNote(activeItem.id, { color: c.id });
                                          } else {
                                            updateAnnotationColor(
                                              activeItem.raw.sourceId,
                                              activeItem.raw.versionId,
                                              activeItem.id,
                                              c.id,
                                            );
                                          }
                                        }}
                                        className={cn(
                                          "h-3.5 w-3.5 rounded-full transition-transform",
                                          activeItem.color === c.id
                                            ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                                            : "opacity-65 hover:opacity-100",
                                        )}
                                        style={{ backgroundColor: c.swatch }}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </>
                          ) : infoTab === "outline" ? (
                            <div className="space-y-1">
                              <p className="text-[11px] font-semibold text-[var(--ink-muted)] px-1">
                                文档目录 · TOC ({headings.length})
                              </p>
                              {headings.length === 0 ? (
                                <p className="text-xs text-[var(--ink-muted)] px-1 leading-relaxed">
                                  在正文使用 # / ## 标题自动生成目录
                                </p>
                              ) : (
                                <ul className="space-y-0.5">
                                  {headings.map((h) => (
                                    <li key={`${h.line}-${h.text}`}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          jumpToHeadingLine(h.line);
                                          setInfoOpen(false);
                                        }}
                                        className="w-full text-left py-1 rounded-lg text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] truncate"
                                        style={{
                                          paddingLeft: 8 + (h.level - 1) * 10,
                                          paddingRight: 8,
                                        }}
                                      >
                                        {h.text}
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ) : (
                            <>
                              <div className="space-y-2.5">
                                <div className="flex items-center justify-between px-1">
                                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                                    反向链接 ({backlinksData.totalCount})
                                  </p>
                                  {backlinksData.totalCount > 0 ? (
                                    <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                                      笔记 {backlinksData.noteBacklinks.length} · 白板{" "}
                                      {backlinksData.boardBacklinks.length} · 批注{" "}
                                      {backlinksData.annotationBacklinks.length}
                                    </span>
                                  ) : null}
                                </div>

                                {backlinksData.totalCount === 0 ? (
                                  <p className="text-xs text-[var(--ink-muted)] px-1 leading-relaxed">
                                    暂无其他笔记、空间白板卡片或资料批注引用此条目
                                  </p>
                                ) : (
                                  <div className="space-y-2.5">
                                    {backlinksData.noteBacklinks.length > 0 ? (
                                      <div className="ns-backlink-group">
                                        <p className="px-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                                          <StickyNote className="h-3 w-3 text-[var(--warm)] shrink-0" />
                                          <span>其他独立笔记</span>
                                          <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                                            ({backlinksData.noteBacklinks.length})
                                          </span>
                                        </p>
                                        <ul className="space-y-1">
                                          {backlinksData.noteBacklinks.map((entry) => (
                                            <li key={entry.id}>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleSelectItem(entry.id);
                                                  setInfoOpen(false);
                                                }}
                                                className="ns-backlink-card space-y-0.5"
                                              >
                                                <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                                  {entry.title}
                                                </p>
                                                <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                                  {entry.reason}
                                                  {entry.snippet ? ` · ${entry.snippet}` : ""}
                                                </p>
                                              </button>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    ) : null}

                                    {backlinksData.boardBacklinks.length > 0 ? (
                                      <div className="ns-backlink-group">
                                        <p className="px-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                                          <Network className="h-3 w-3 text-[var(--accent)] shrink-0" />
                                          <span>空间白板卡片</span>
                                          <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                                            ({backlinksData.boardBacklinks.length})
                                          </span>
                                        </p>
                                        <ul className="space-y-1">
                                          {backlinksData.boardBacklinks.map((entry) => (
                                            <li key={entry.key}>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  navigate(entry.href);
                                                  setInfoOpen(false);
                                                }}
                                                className="ns-backlink-card space-y-0.5"
                                              >
                                                <div className="flex items-center justify-between gap-1.5">
                                                  <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                                    {entry.cardTitle}
                                                  </p>
                                                  <ArrowUpRight className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
                                                </div>
                                                <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                                  {entry.boardLabel} · {entry.reason}
                                                </p>
                                              </button>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    ) : null}

                                    {backlinksData.annotationBacklinks.length > 0 ? (
                                      <div className="ns-backlink-group">
                                        <p className="px-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                                          <Highlighter className="h-3 w-3 text-[var(--coral)] shrink-0" />
                                          <span>资料随记批注</span>
                                          <span className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                                            ({backlinksData.annotationBacklinks.length})
                                          </span>
                                        </p>
                                        <ul className="space-y-1">
                                          {backlinksData.annotationBacklinks.map((entry) => (
                                            <li key={entry.id}>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleSelectItem(entry.id);
                                                  setInfoOpen(false);
                                                }}
                                                className="ns-backlink-card space-y-0.5"
                                              >
                                                <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                                  {entry.title}
                                                </p>
                                                <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                                  {entry.sourceTitle} · {entry.reason}
                                                </p>
                                              </button>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    ) : null}
                                  </div>
                                )}
                              </div>

                              <div className="space-y-1.5 pt-2 border-t border-[var(--border-default)]">
                                <p className="text-[11px] font-semibold text-[var(--ink-muted)] px-1">
                                  本文出链 ({outgoingEmbeds.length})
                                </p>
                                {outgoingEmbeds.length === 0 ? (
                                  <p className="text-xs text-[var(--ink-muted)] px-1">
                                    输入 [[ 即可引用资料、概念或随记
                                  </p>
                                ) : (
                                  <ul className="space-y-1">
                                    {outgoingEmbeds.map((em, idx) => (
                                      <li key={`${em.kind}-${em.id}-${idx}`}>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleObjectEmbedClick(em);
                                            setInfoOpen(false);
                                          }}
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs text-left"
                                        >
                                          {em.kind === "source" ? (
                                            <FileText className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                                          ) : em.kind === "concept" ? (
                                            <Compass className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
                                          ) : (
                                            <StickyNote className="h-3.5 w-3.5 text-[var(--warm)] shrink-0" />
                                          )}
                                          <span className="truncate flex-1">{em.label}</span>
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              <div className="space-y-2.5 pt-2 border-t border-[var(--border-default)]">
                                <p className="text-[11px] font-semibold text-[var(--ink-muted)] px-1">
                                  跨笔记串联 ({itemRelations.length})
                                </p>
                                <form onSubmit={handleCreateRelation} className="space-y-2">
                                  <CompactSelect
                                    value={safeRelTargetId}
                                    onValueChange={setRelTargetId}
                                    options={relationTargetOptions}
                                    placeholder="选择关联的目标笔记…"
                                    ariaLabel="选择串联目标笔记"
                                    className="h-8 px-2.5 text-xs bg-[var(--bg-subtle)] border-transparent shadow-none"
                                  />
                                  <div className="flex items-center gap-1">
                                    {NOTE_RELATION_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setRelKind(opt.id)}
                                        className={cn(
                                          "flex-1 h-7 rounded-lg text-[11px] font-medium transition-colors",
                                          relKind === opt.id
                                            ? "text-white"
                                            : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
                                        )}
                                        style={
                                          relKind === opt.id
                                            ? { backgroundColor: opt.color }
                                            : undefined
                                        }
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                  <input
                                    value={relLabel}
                                    onChange={(e) => setRelLabel(e.target.value)}
                                    placeholder="可选说明…"
                                    className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                                  />
                                  <Button
                                    type="submit"
                                    size="sm"
                                    variant="primary"
                                    disabled={!safeRelTargetId}
                                    className="w-full"
                                  >
                                    建立串联
                                  </Button>
                                </form>

                                {itemRelations.length > 0 ? (
                                  <ul className="space-y-1.5">
                                    {itemRelations.map(({ link, peer, kindMeta }) => (
                                      <li
                                        key={link.id}
                                        className="p-2 rounded-xl bg-[var(--bg-subtle)] flex items-start justify-between gap-2"
                                      >
                                        <button
                                          type="button"
                                          disabled={!peer}
                                          onClick={() => {
                                            if (peer) {
                                              handleSelectItem(peer.id);
                                              setInfoOpen(false);
                                            }
                                          }}
                                          className="min-w-0 flex-1 text-left space-y-1"
                                        >
                                          <span
                                            className="inline-block px-1.5 py-0.5 rounded text-[10px] text-white"
                                            style={{ backgroundColor: kindMeta.color }}
                                          >
                                            {kindMeta.label}
                                            {link.label ? ` · ${link.label}` : ""}
                                          </span>
                                          <p className="text-xs text-[var(--ink-primary)] truncate">
                                            {peer ? peer.title : "已删除条目"}
                                          </p>
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="删除串联"
                                          onClick={() => removeNoteLink(link.id)}
                                          className="p-1 text-[var(--ink-muted)] hover:text-[var(--danger)]"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            </>
                          )}
                        </div>

                        {/* Quick Footer Actions inside Popover */}
                        <div className="pt-2.5 mt-2.5 border-t border-[var(--border-default)] flex items-center justify-between text-[11px] text-[var(--ink-muted)] shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              void copyPlainText(
                                formatObjectEmbed("note", activeItem.id, activeItem.title),
                              );
                              pushToast({ kind: "success", title: "已复制 [[笔记双链]]" });
                            }}
                            className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)]"
                          >
                            <Copy className="h-3 w-3" />
                            复制双链
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              openDetachedWithFeedback(
                                `/notes?id=${encodeURIComponent(activeItem.id)}`,
                                activeItem.title,
                              );
                              setInfoOpen(false);
                            }}
                            className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            独立窗
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInfoOpen(false);
                              void handleDeleteItem(activeItem);
                            }}
                            className="inline-flex items-center gap-1 hover:text-[var(--danger)]"
                          >
                            <Trash2 className="h-3 w-3" />
                            删除
                          </button>
                        </div>
                      </PopoverContent>
                    </Popover>

                    <SimpleTooltip label="更多操作（颜色 / 双链 / 独立窗口 / 删除）">
                      <button
                        type="button"
                        onClick={(e) => openNoteMoreMenu(e, activeItem)}
                        aria-label="更多操作"
                        className="v2-pressable h-6 w-6 rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center justify-center transition-colors"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </SimpleTooltip>
                  </div>

            {/* Pure Centered Editorial Writing Surface */}
            {activeItem.kind === "standalone" ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div
                  className={cn(
                    "flex-1 min-h-0 flex overflow-hidden",
                    editorMode !== "split" && "justify-center",
                  )}
                >
                  {editorMode !== "preview" ? (
                    <div
                      className={cn(
                        "relative flex-1 min-w-0 flex flex-col px-5 md:px-10 pt-14 pb-10",
                        editorMode === "split"
                          ? "border-r border-[var(--border-default)]"
                          : "w-full",
                      )}
                      style={
                        editorMode === "split"
                          ? undefined
                          : { maxWidth: "var(--kn-content-width, 680px)" }
                      }
                    >
                      <input
                        key={`title-${activeItem.id}`}
                        ref={titleInputRef}
                        value={draftTitle}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDraftTitle(v);
                          scheduleStandaloneSave(activeItem.id, v, draftBody);
                        }}
                        onBlur={() => {
                          const latest = draftLatestRef.current;
                          flushDraftNow(latest.id, latest.title, latest.body);
                        }}
                        placeholder="无标题笔记…"
                        aria-label="笔记标题"
                        className="w-full bg-transparent text-3xl font-bold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none mb-3"
                        style={{ letterSpacing: "-0.02em" }}
                      />

                      {/* Subtle Inline Tag Pills */}
                      <div className="flex flex-wrap items-center gap-1.5 mb-5">
                        {activeItem.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)]"
                          >
                            <button
                              type="button"
                              onClick={() => setActiveTagFilter(tag)}
                              className="hover:text-[var(--accent)]"
                            >
                              #{tag}
                            </button>
                            <button
                              type="button"
                              aria-label={`移除标签 ${tag}`}
                              onClick={() => handleRemoveTag(tag)}
                              className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                        <form onSubmit={handleAddTag} className="inline-flex items-center">
                          <input
                            value={tagInput}
                            onChange={(e) => setTagInput(e.target.value)}
                            placeholder="+ 添加标签（支持 父/子）…"
                            aria-label="添加嵌套标签"
                            className="h-6 px-2 rounded-full bg-transparent hover:bg-[var(--bg-subtle)] focus:bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                            style={{ width: 158 }}
                          />
                        </form>
                        <button
                          type="button"
                          onClick={() => setTagOrganizerItemId(activeItem.id)}
                          title="可视化管理多级标签分类"
                          className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent)] transition-colors"
                        >
                          <FolderTree className="h-3 w-3" />
                          <span>多级分类</span>
                        </button>
                      </div>

                      {paperPrefs.showFormatBar ? (
                        <div
                          role="toolbar"
                          aria-label="精简 Markdown 格式栏"
                          className="flex flex-wrap items-center gap-1 pb-2.5 mb-2.5 border-b border-[var(--border-default)] select-none"
                        >
                          {(
                            [
                              { id: "h1", label: "H1" },
                              { id: "h2", label: "H2" },
                              { id: "h3", label: "H3" },
                              { id: "bold", label: "B" },
                              { id: "italic", label: "I" },
                              { id: "code", label: "</>" },
                              { id: "quote", label: "引用" },
                              { id: "todo", label: "待办" },
                              { id: "bullet", label: "列表" },
                              { id: "math", label: "$$" },
                              { id: "table", label: "表格" },
                              { id: "timestamp", label: "时间" },
                            ] as const
                          ).map((btn) => (
                            <button
                              key={btn.id}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => runFormatAction(btn.id)}
                              className="v2-pressable h-6 px-2 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>
                      ) : null}

                      <div className="relative flex-1 min-h-0 flex flex-col">
                        {wikiTrigger ? (
                          <WikiLinkPopover
                            query={wikiTrigger.query}
                            candidates={wikiCandidates}
                            activeIndex={wikiActiveIdx}
                            onHoverIndex={setWikiActiveIdx}
                            onSelect={handleInsertWikiCandidate}
                            onClose={() => setWikiTrigger(null)}
                          />
                        ) : slashTrigger ? (
                          <SlashCommandPopover
                            query={slashTrigger.query}
                            items={slashCommands}
                            activeIndex={slashActiveIdx}
                            onHoverIndex={setSlashActiveIdx}
                            onSelect={handleSelectSlashCommand}
                            onClose={() => setSlashTrigger(null)}
                          />
                        ) : null}
                        <textarea
                          key={`body-${activeItem.id}`}
                          ref={bodyTextareaRef}
                          data-width-scrollport="true"
                          value={draftBody}
                          onChange={(e) =>
                            handleBodyChange(
                              e.target.value,
                              e.target.selectionStart ?? e.target.value.length,
                            )
                          }
                          onClick={(e) => {
                            const el = e.currentTarget;
                            const caret = el.selectionStart ?? 0;
                            const nextWiki = detectWikiLinkTrigger(el.value, caret);
                            setWikiTrigger(nextWiki);
                            setSlashTrigger(
                              nextWiki ? null : detectSlashCommandTrigger(el.value, caret),
                            );
                          }}
                          onKeyDown={handleEditorKeyDown}
                          onPaste={handleEditorPaste}
                          onScroll={(e) =>
                            syncSplitScroll("editor", e.currentTarget, previewScrollRef.current)
                          }
                          onBlur={() => {
                            setWikiTrigger(null);
                            setSlashTrigger(null);
                            const latest = draftLatestRef.current;
                            flushDraftNow(latest.id, latest.title, latest.body);
                          }}
                          placeholder="开始记录思考… 输入 / 唤起格式与模板命令，输入 [[ 关联资料或概念，支持直接粘贴本地图片与 LaTeX 公式。"
                          aria-label="笔记正文"
                          style={{
                            fontSize: `${paperPrefs.fontSize}px`,
                            lineHeight: paperPrefs.lineHeight,
                          }}
                          className={cn(
                            "ns-editor-textarea flex-1 w-full bg-transparent text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none ns-pane-scroll",
                            paperPrefs.font === "serif" && "reader-serif",
                          )}
                        />
                      </div>
                    </div>
                  ) : null}

                  {editorMode !== "edit" ? (
                    <div
                      ref={previewScrollRef}
                      onScroll={(e) =>
                        syncSplitScroll("preview", e.currentTarget, bodyTextareaRef.current)
                      }
                      data-width-scrollport={editorMode === "preview" ? "true" : undefined}
                      className={cn(
                        "flex-1 min-w-0 overflow-y-auto ns-pane-scroll px-5 md:px-10 pt-14 pb-16",
                        editorMode === "preview" && "w-full",
                        paperPrefs.font === "serif" && "reader-serif",
                      )}
                      style={
                        {
                          ...(editorMode === "preview"
                            ? { maxWidth: "var(--kn-content-width, 680px)" }
                            : {}),
                          "--doc-font-size": `${paperPrefs.fontSize}px`,
                          "--doc-line-height": String(paperPrefs.lineHeight),
                        } as CSSProperties
                      }
                    >
                      {editorMode === "preview" ? (
                        <h1
                          className="text-3xl font-bold text-[var(--ink-primary)] mb-6"
                          style={{ letterSpacing: "-0.02em" }}
                        >
                          {draftTitle || "未命名笔记"}
                        </h1>
                      ) : null}
                      {draftBody.trim() ? (
                        <MarkdownView
                          content={draftBody}
                          onResizeImage={handleResizeMarkdownImage}
                          onObjectClick={handleObjectEmbedClick}
                          onTagClick={(tag) => setActiveTagFilter(normalizeTagPath(tag))}
                        />
                      ) : (
                        <p className="text-sm text-[var(--ink-muted)] pt-2">
                          输入 Markdown、#标签# 或 [[双链]] 后将在此渲染预览。
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              /* Editorial Annotation Inspector */
              <div
                data-width-scrollport="true"
                className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll"
              >
                <div
                  className="w-full mx-auto px-5 md:px-10 pt-14 pb-16 space-y-6"
                  style={{ maxWidth: "var(--kn-content-width, 680px)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] min-w-0">
                      <BookOpen className="h-4 w-4 text-[var(--accent)] shrink-0" />
                      <span className="truncate font-semibold">{activeItem.sourceTitle}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => openAnnotationInReader(activeItem.raw, false)}
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                        跳回原文高亮
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openAnnotationInReader(activeItem.raw, true)}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        独立窗对照
                      </Button>
                    </div>
                  </div>

                  <blockquote
                    className="ns-quote-highlight px-5 py-4 reader-serif text-base text-[var(--ink-primary)] leading-8"
                    style={{ borderLeftColor: colorMeta(activeItem.color).swatch }}
                  >
                    <span
                      style={annotationStyleCss(
                        activeItem.style,
                        colorMeta(activeItem.color).swatch,
                      )}
                    >
                      {activeItem.raw.quote}
                    </span>
                  </blockquote>

                  {/* Clean Highlight Style Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {HIGHLIGHT_STYLE_OPTIONS.map((opt) => {
                      const selected = activeItem.style === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAnnotationStyle(activeItem.id, opt.id)}
                          className={cn(
                            "h-7 px-3 rounded-full text-xs transition-colors",
                            selected
                              ? "bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium"
                              : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Personal Note Editor with [[ Autocomplete */}
                  <div className="space-y-2.5">
                    <div className="relative">
                      {wikiTrigger ? (
                        <WikiLinkPopover
                          query={wikiTrigger.query}
                          candidates={wikiCandidates}
                          activeIndex={wikiActiveIdx}
                          onHoverIndex={setWikiActiveIdx}
                          onSelect={handleInsertWikiCandidate}
                          onClose={() => setWikiTrigger(null)}
                        />
                      ) : null}
                      <textarea
                        key={`ann-${activeItem.id}`}
                        ref={bodyTextareaRef}
                        rows={7}
                        value={annDraftNote}
                        onChange={(e) =>
                          handleBodyChange(
                            e.target.value,
                            e.target.selectionStart ?? e.target.value.length,
                          )
                        }
                        onKeyDown={handleEditorKeyDown}
                        onBlur={() => {
                          setWikiTrigger(null);
                          annDirtyRef.current = false;
                        }}
                        placeholder="写下针对这条原文摘录的理解、疑问或 [[双链]]…"
                        className="ns-editor-textarea w-full p-4 rounded-2xl bg-[var(--bg-subtle)] focus:bg-[var(--bg-surface)] border border-transparent focus:border-[var(--border-strong)] focus:outline-none text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                      />
                    </div>

                    {annDraftNote.trim() ? (
                      <div className="p-4 rounded-2xl bg-[var(--bg-subtle)]/60">
                        <MarkdownView
                          content={annDraftNote}
                          onResizeImage={handleResizeMarkdownImage}
                          onObjectClick={handleObjectEmbedClick}
                          onTagClick={(tag) => setActiveTagFilter(normalizeTagPath(tag))}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
                </>
              )}
            </section>
          </div>
        )}
      </div>
      <NoteTagOrganizerDialog
        open={Boolean(tagOrganizerItem)}
        onOpenChange={(open) => {
          if (!open) setTagOrganizerItemId(null);
        }}
        target={
          tagOrganizerItem
            ? {
                id: tagOrganizerItem.id,
                title: tagOrganizerItem.title,
                tags: tagOrganizerItem.tags,
              }
            : null
        }
        allTagLists={allTagLists}
        onAddTag={(path) => {
          if (tagOrganizerItem) addTagToItem(tagOrganizerItem, path);
        }}
        onRemoveTag={(path) => {
          if (tagOrganizerItem) removeTagFromItem(tagOrganizerItem, path);
        }}
      />
    </TooltipProvider>
  );
}
