import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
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
  Hash,
  Highlighter,
  Info,
  Link2,
  ListTree,
  MoreHorizontal,
  PenLine,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useGalaxyQuery, useSourcesQuery } from "../../api/queries";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { ThemeToggleIcon } from "../../components/ui/ThemeToggleIcon";
import { cn } from "../../lib/cn";
import { copyPlainText, desktopBridge, isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { cleanDisplayTitle, formatShortDate } from "../../lib/format";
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
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useDesktopTabStore } from "../../stores/desktopTabStore";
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
import "../../styles/notes-studio.css";
import {
  buildWikiLinkCandidates,
  WikiLinkPopover,
  type WikiLinkCandidate,
} from "./WikiLinkPopover";

type SmartFilter = "all" | "standalone" | "annotation" | "pinned" | "untagged";
type EditorViewMode = "edit" | "split" | "preview";
type InfoPopoverTab = "outline" | "links" | "relations";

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

function annotationStyleCss(style: HighlightStyle, swatch: string): React.CSSProperties {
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

function BearTagBranch({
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
          active ? "ns-bear-tag-active" : "ns-bear-rail-item",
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
            <BearTagBranch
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
 * Bear x Capacities Three-Pane Native Desktop Notes Studio:
 * - Left: Iconic Bear dark graphite tag rail (`#23252A`) with nested `#parent/child#` tree.
 * - Middle: Pure gallery white note stream with Bear's 3px coral active bar.
 * - Right: Zero fixed top formatting ribbon — pure centered editorial paper,
 *   one floating `[Aa | [[ | ⓘ | ⋯]` pill, and floating Bear TOC / Backlinks Popover.
 */
export default function NotesStudioPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const { data: sources = [] } = useSourcesQuery(false);
  const { data: galaxy } = useGalaxyQuery();
  const concepts = useMemo(() => galaxy?.concepts ?? [], [galaxy]);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const hydrateMultipleFromServer = useAnnotationStore((s) => s.hydrateMultipleFromServer);
  const updateAnnotationNote = useAnnotationStore((s) => s.updateNote);
  const updateAnnotationColor = useAnnotationStore((s) => s.updateColor);
  const removeAnnotation = useAnnotationStore((s) => s.removeAnnotation);

  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const links = useNotesExtensionStore((s) => s.links);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);
  const updateStandaloneNote = useNotesExtensionStore((s) => s.updateStandaloneNote);
  const removeStandaloneNote = useNotesExtensionStore((s) => s.removeStandaloneNote);
  const setAnnotationStyle = useNotesExtensionStore((s) => s.setAnnotationStyle);
  const setAnnotationTags = useNotesExtensionStore((s) => s.setAnnotationTags);
  const toggleAnnotationPinned = useNotesExtensionStore((s) => s.toggleAnnotationPinned);
  const toggleStandalonePinned = useNotesExtensionStore((s) => s.toggleStandalonePinned);
  const removeAnnotationMetadata = useNotesExtensionStore((s) => s.removeAnnotationMetadata);
  const addNoteLink = useNotesExtensionStore((s) => s.addNoteLink);
  const removeNoteLink = useNotesExtensionStore((s) => s.removeNoteLink);

  const activeTagFilter = useDesktopTabStore((s) => s.activeTagFilter);
  const setActiveTagFilter = useDesktopTabStore((s) => s.setActiveTagFilter);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);
  const pushToast = useUiStore((s) => s.pushToast);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);

  const [smartFilter, setSmartFilter] = useState<SmartFilter>("all");
  const [colorFilter, setColorFilter] = useState<HighlightColor | "all">("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(() => params.get("id"));
  const [mobilePane, setMobilePane] = useState<"list" | "editor">(() =>
    params.get("id") ? "editor" : "list",
  );
  const [mobileTagDrawerOpen, setMobileTagDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoPopoverTab>("outline");
  const [editorMode, setEditorMode] = useState<EditorViewMode>("edit");
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});
  const infoPopoverRef = useRef<HTMLElement>(null);
  const infoToggleRef = useRef<HTMLButtonElement>(null);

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
  const [relTargetId, setRelTargetId] = useState("");
  const [relKind, setRelKind] = useState<NoteRelationKind>("supports");
  const [relLabel, setRelLabel] = useState("");

  const [wikiTrigger, setWikiTrigger] = useState<WikiLinkTrigger | null>(null);
  const [wikiActiveIdx, setWikiActiveIdx] = useState(0);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const hydratedKeysRef = useRef<Set<string>>(new Set());

  const reserveWinControls = isTauriDesktop() && !isMacPlatform();
  const reserveMacTrafficLights = isTauriDesktop() && isMacPlatform();

  // Dismiss Bear glass Info popover on outside click or Escape, and mobile tag drawer on Escape.
  useEffect(() => {
    if (!infoOpen && !mobileTagDrawerOpen) return;
    const onMouseDown = (ev: MouseEvent) => {
      if (!infoOpen) return;
      const target = ev.target as Node | null;
      if (
        target &&
        !infoPopoverRef.current?.contains(target) &&
        !infoToggleRef.current?.contains(target)
      ) {
        setInfoOpen(false);
      }
    };
    const onKeyDown = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      if (infoOpen) setInfoOpen(false);
      if (mobileTagDrawerOpen) setMobileTagDrawerOpen(false);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [infoOpen, mobileTagDrawerOpen]);

  useEffect(() => {
    if (sources.length === 0) return;
    const existing = useAnnotationStore.getState().byDoc;
    const pending: Array<{ sourceId: string; versionId: string }> = [];
    for (const s of sources.slice(0, 24)) {
      if (!s.latest_version_id) continue;
      const key = `${s.id}:${s.latest_version_id}`;
      if (existing[key] || hydratedKeysRef.current.has(key)) continue;
      hydratedKeysRef.current.add(key);
      pending.push({ sourceId: s.id, versionId: s.latest_version_id });
    }
    if (pending.length > 0) {
      void hydrateMultipleFromServer(pending, 4);
    }
  }, [sources, hydrateMultipleFromServer]);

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
  const tagTree = useMemo(() => buildNestedTagTree(allItems.map((it) => it.tags)), [allItems]);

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

  const flushDraftNow = useCallback(
    (targetId: string | null, titleVal: string, bodyVal: string) => {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current);
        commitTimerRef.current = null;
      }
      if (!targetId || !dirtyRef.current) return;
      dirtyRef.current = false;
      const existing = useNotesExtensionStore
        .getState()
        .standaloneNotes.find((n) => n.id === targetId);
      if (!existing) return;
      updateStandaloneNote(targetId, { title: titleVal, body: bodyVal });
    },
    [updateStandaloneNote],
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
      setMobileTagDrawerOpen(false);
      setDraftNoteId(created.id);
      setDraftTitle(created.title);
      setDraftBody(created.body);
      dirtyRef.current = false;
      setWikiTrigger(null);
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("new");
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

  const urlNew = params.get("new");
  const urlId = params.get("id");
  const urlTag = params.get("tag");

  useEffect(() => {
    if (urlTag) setActiveTagFilter(normalizeTagPath(urlTag));
  }, [urlTag, setActiveTagFilter]);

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
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current);
      }
      commitTimerRef.current = window.setTimeout(() => {
        commitTimerRef.current = null;
        dirtyRef.current = false;
        updateStandaloneNote(noteId, { title: nextTitle, body: nextBody });
      }, 350);
    },
    [updateStandaloneNote],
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

  const handleEditorKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!wikiTrigger) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setWikiTrigger(null);
      return;
    }
    if (wikiCandidates.length === 0) return;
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
    }
  };

  const handleBodyChange = (nextVal: string, selectionStart: number) => {
    updateActiveBody(nextVal);
    setWikiTrigger(detectWikiLinkTrigger(nextVal, selectionStart));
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

  const handleDeleteItem = (item: StudioNoteItem) => {
    if (commitTimerRef.current !== null && draftLatestRef.current.id === item.id) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (item.kind === "standalone") {
      if (draftLatestRef.current.id === item.id) dirtyRef.current = false;
      removeStandaloneNote(item.id);
      pushToast({ kind: "info", title: `已删除随记「${item.title}」` });
    } else {
      annDirtyRef.current = false;
      removeAnnotation(item.raw.sourceId, item.raw.versionId, item.id);
      removeAnnotationMetadata(item.id);
      pushToast({ kind: "info", title: "已删除原文划线" });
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

  const handleAddTag = (e: FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    const clean = normalizeTagPath(tagInput);
    if (!clean) return;
    setTagInput("");
    if (activeItem.kind === "standalone") {
      const nextTags = Array.from(new Set([...activeItem.raw.tags, clean]));
      updateStandaloneNote(activeItem.id, { tags: nextTags });
    } else {
      const prevTags = extensionsById[activeItem.id]?.tags ?? [];
      setAnnotationTags(activeItem.id, Array.from(new Set([...prevTags, clean])));
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (!activeItem) return;
    if (activeItem.kind === "standalone") {
      const nextTags = activeItem.raw.tags.filter((t) => normalizeTagPath(t) !== tagToRemove);
      const strippedBody = stripInlineTag(draftBody, tagToRemove);
      const bodyChanged = strippedBody !== draftBody;
      if (bodyChanged) {
        setDraftBody(strippedBody);
        dirtyRef.current = false;
      }
      updateStandaloneNote(activeItem.id, {
        tags: nextTags,
        ...(bodyChanged ? { body: strippedBody } : {}),
      });
    } else {
      const prevTags = extensionsById[activeItem.id]?.tags ?? [];
      setAnnotationTags(
        activeItem.id,
        prevTags.filter((t) => normalizeTagPath(t) !== tagToRemove),
      );
      const strippedNote = stripInlineTag(annDraftNote, tagToRemove);
      if (strippedNote !== annDraftNote) {
        setAnnDraftNote(strippedNote);
        updateAnnotationNote(
          activeItem.raw.sourceId,
          activeItem.raw.versionId,
          activeItem.id,
          strippedNote,
        );
      }
    }
    pushToast({ kind: "info", title: `已移除标签 #${tagToRemove}` });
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

  const backlinks = useMemo(() => {
    if (!activeItem) return [];
    const results: Array<{ item: StudioNoteItem; reason: string }> = [];
    const seen = new Set<string>();
    const rawTitle = activeItem.kind === "standalone" ? activeItem.raw.title.trim() : "";

    for (const candidate of allItems) {
      if (candidate.id === activeItem.id) continue;
      const embeds = extractObjectEmbeds(candidate.body);
      if (embeds.some((em) => em.kind === "note" && em.id === activeItem.id)) {
        seen.add(candidate.id);
        results.push({ item: candidate, reason: "正文 [[双链]] 引用" });
        continue;
      }
      if (rawTitle && matchesTitleMention(candidate.body, rawTitle)) {
        seen.add(candidate.id);
        results.push({ item: candidate, reason: "正文提及标题" });
      }
    }

    for (const link of links) {
      const otherId =
        link.fromId === activeItem.id
          ? link.toId
          : link.toId === activeItem.id
            ? link.fromId
            : null;
      if (!otherId || seen.has(otherId)) continue;
      const other = itemById.get(otherId);
      if (other) {
        seen.add(otherId);
        results.push({ item: other, reason: link.label || "关系串联" });
      }
    }
    return results;
  }, [activeItem, allItems, links, itemById]);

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

  const openNoteMoreMenu = (e: React.MouseEvent, item: StudioNoteItem) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    openContextMenu(
      rect.right - 210,
      rect.bottom + 6,
      [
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

  return (
    <div className="relative flex-1 h-full min-h-0 flex overflow-hidden bg-[var(--bg-surface)]">
      {/* Mobile Backdrop for Slide-Out Bear Tag Rail (< md only) */}
      {mobileTagDrawerOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setMobileTagDrawerOpen(false)}
          className="md:hidden fixed inset-0 z-30 bg-black/40"
        />
      ) : null}

      {/* Pane 1: Iconic Bear High-Contrast Dark Graphite Tag Rail */}
      <aside
        aria-label="Bear 标签与视图导航"
        className={cn(
          "ns-bear-rail flex-col shrink-0 h-full select-none",
          mobileTagDrawerOpen
            ? "fixed inset-y-0 left-0 z-40 flex shadow-2xl md:static md:z-auto md:shadow-none"
            : "hidden md:flex",
        )}
        style={{ width: 204 }}
      >
        {/* Top Seamless Window Drag Area + Return to Spaces */}
        <div
          data-tauri-drag-region=""
          className="px-3.5 pt-3.5 pb-3 flex items-center justify-between shrink-0"
          style={{ paddingTop: reserveMacTrafficLights ? 34 : undefined }}
        >
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-1.5 text-xs opacity-75 hover:opacity-100 transition-opacity"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回空间</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateNote(true)}
            title="新建独立笔记"
            aria-label="新建独立笔记"
            className="h-6 w-6 inline-flex items-center justify-center rounded-md opacity-80 hover:opacity-100 hover:bg-white/10 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll px-2.5 pb-4 space-y-5">
          {/* Smart Filters */}
          <div className="space-y-0.5">
            {(
              [
                { id: "all", label: "全部笔记", count: smartCounts.all },
                { id: "standalone", label: "独立随记", count: smartCounts.standalone },
                { id: "annotation", label: "原文划线", count: smartCounts.annotation },
                { id: "pinned", label: "置顶收藏", count: smartCounts.pinned },
                { id: "untagged", label: "未加标签", count: smartCounts.untagged },
              ] as const
            ).map((entry) => {
              const active = smartFilter === entry.id && !activeTagFilter;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-active={active ? "true" : "false"}
                  onClick={() => {
                    setSmartFilter(entry.id);
                    if (activeTagFilter) setActiveTagFilter(null);
                    setMobileTagDrawerOpen(false);
                    setMobilePane("list");
                  }}
                  className="ns-bear-rail-item w-full h-7 px-2.5 rounded-lg flex items-center justify-between text-xs"
                >
                  <span>{entry.label}</span>
                  <span className="tabular-nums text-[11px] opacity-65">{entry.count}</span>
                </button>
              );
            })}
          </div>

          {/* Subtle Color Filter Swatches */}
          <div className="px-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-55">
                色彩标记
              </span>
              {colorFilter !== "all" ? (
                <button
                  type="button"
                  onClick={() => setColorFilter("all")}
                  className="text-[11px] opacity-80 hover:opacity-100 underline"
                >
                  全部
                </button>
              ) : null}
            </div>
            <div className="flex items-center gap-2.5">
              {HIGHLIGHT_COLORS.map((c) => {
                const active = colorFilter === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    aria-label={`按${c.label}筛选`}
                    onClick={() => setColorFilter(active ? "all" : c.id)}
                    className="h-4 w-4 rounded-full transition-transform"
                    style={{
                      backgroundColor: c.swatch,
                      transform: active ? "scale(1.25)" : undefined,
                      boxShadow: active ? "0 0 0 2px #23252a, 0 0 0 3.5px #ffffff" : undefined,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Bear Nested #Tag# Tree */}
          <div className="space-y-1">
            <div className="px-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-55">
                嵌套标签树
              </span>
              {activeTagFilter ? (
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  className="text-[11px] opacity-80 hover:opacity-100 underline"
                >
                  清除
                </button>
              ) : null}
            </div>
            {tagTree.length === 0 ? (
              <p className="px-2 py-1 text-xs opacity-50 leading-relaxed">
                在正文写 #主题/子主题# 自动归类
              </p>
            ) : (
              <div className="space-y-0.5">
                {tagTree.map((node) => (
                  <BearTagBranch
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
                      setMobileTagDrawerOpen(false);
                      setMobilePane("list");
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quiet Bear Rail Footer */}
        <div
          className="px-3 py-2.5 flex items-center justify-between shrink-0"
          style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}
        >
          <button
            type="button"
            onClick={() => navigate("/sources")}
            className="text-xs opacity-65 hover:opacity-100 transition-opacity"
          >
            书架
          </button>
          <button
            type="button"
            onClick={() => navigate("/knowledge")}
            className="text-xs opacity-65 hover:opacity-100 transition-opacity"
          >
            线索网
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              title="切换主题"
              aria-label="切换主题"
              className="h-6 w-6 inline-flex items-center justify-center rounded opacity-70 hover:opacity-100"
            >
              <ThemeToggleIcon dark={resolvedTheme === "dark"} />
            </button>
            <button
              type="button"
              onClick={() => navigate("/settings")}
              title="设置"
              aria-label="工作台设置"
              className="h-6 w-6 inline-flex items-center justify-center rounded opacity-70 hover:opacity-100"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Pane 2: Bear Pure Crisp White Middle Note Stream */}
      <section
        aria-label="笔记列表"
        className={cn(
          "ns-list-pane flex-col shrink-0 h-full border-r border-[var(--border-default)] bg-[var(--bg-surface)]",
          mobilePane === "editor" ? "hidden md:flex" : "flex",
        )}
      >
        <div
          data-tauri-drag-region=""
          className="px-4 h-12 flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileTagDrawerOpen((v) => !v)}
              aria-label="打开 Bear 标签栏"
              className="md:hidden h-7 w-7 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] inline-flex items-center justify-center shrink-0"
            >
              <Hash className="h-3.5 w-3.5" />
            </button>
            <span className="text-sm font-semibold text-[var(--ink-primary)] truncate">
              {activeTagFilter ? `#${activeTagFilter}` : "笔记"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleCreateNote(true)}
              title="新建笔记"
              aria-label="新建笔记"
              className="h-7 w-7 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center justify-center transition-colors"
            >
              <PenLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              title="搜索笔记"
              aria-label="搜索笔记"
              className={cn(
                "h-7 w-7 rounded-full inline-flex items-center justify-center transition-colors",
                searchOpen || searchQuery
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
              )}
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {searchOpen || searchQuery ? (
          <div className="px-3 pb-2.5 shrink-0">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜标题、摘录或 #标签…"
                aria-label="搜索笔记"
                className="w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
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
          </div>
        ) : null}

        <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll px-2.5 pb-4 space-y-1">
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
                    openContextMenu(
                      e.clientX,
                      e.clientY,
                      [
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
                            void copyPlainText(formatObjectEmbed("note", item.id, item.title));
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
                  {/* Bear's Signature 3px Coral Left Active Bar */}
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

      {/* Pane 3: Bear Pure Gallery Editorial Writing Canvas (ZERO Fixed Top Ribbon!) */}
      <main
        className={cn(
          "flex-1 min-w-0 h-full relative flex-col overflow-hidden",
          mobilePane === "list" ? "hidden md:flex" : "flex",
        )}
        style={{ backgroundColor: "var(--bg-paper)" }}
      >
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
              description="支持 #父标签/子标签# 自动归类、输入 [[ 实时双链资料与概念，以及 Bear 浮层目录与反链。"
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
            {/* ONE Compact Floating Bear Pill in Top-Right (Leaves pure gallery canvas!) */}
            <div
              className="ns-floating-pill absolute top-3 z-20 inline-flex items-center gap-0.5 px-1.5 h-8 rounded-full select-none"
              style={{ right: reserveWinControls ? 124 : 20 }}
            >
              {activeItem.kind === "standalone" ? (
                <button
                  type="button"
                  onClick={() =>
                    setEditorMode((m) => (m === "edit" ? "split" : m === "split" ? "preview" : "edit"))
                  }
                  title={`切换视图（当前：${editorMode === "edit" ? "纯编辑" : editorMode === "split" ? "分栏" : "预览"}）`}
                  className="h-6 px-2 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 transition-colors"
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
              ) : null}

              <button
                type="button"
                onClick={handleTriggerWikiButton}
                title="在光标处插入 [[知识对象双链]]"
                className="h-6 px-2 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                [[
              </button>

              <button
                ref={infoToggleRef}
                type="button"
                onClick={() => setInfoOpen((v) => !v)}
                title="Bear 信息浮层（统计 / 大纲 / 反链与串联）"
                aria-label="切换信息浮层"
                className={cn(
                  "h-6 w-6 rounded-full inline-flex items-center justify-center transition-colors",
                  infoOpen
                    ? "bg-[var(--bg-elevated)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <Info className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => openNoteMoreMenu(e, activeItem)}
                title="更多选项（颜色 / 双链 / 拆出独立窗口 / 删除）"
                aria-label="更多操作"
                className="h-6 w-6 rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center justify-center transition-colors"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Bear Floating Rounded Info / TOC / Backlinks Popover (NOT a cramped 4th column!) */}
            {infoOpen ? (
              <aside
                ref={infoPopoverRef}
                aria-label="Bear 浮层大纲与反链"
                className="ns-info-popover absolute top-14 z-30 rounded-2xl p-3.5 flex flex-col v2-spotlight-enter"
                style={{
                  right: 20,
                  width: 268,
                  maxHeight: "calc(100% - 76px)",
                }}
              >
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] mb-3 shrink-0">
                  {(
                    [
                      { id: "outline", label: "大纲", icon: ListTree },
                      { id: "links", label: `反链 ${backlinks.length}`, icon: Link2 },
                      { id: "relations", label: `串联 ${itemRelations.length}`, icon: Compass },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = infoTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setInfoTab(t.id)}
                        className={cn(
                          "h-7 px-1.5 rounded-lg text-[11px] inline-flex items-center justify-center gap-1 transition-colors truncate",
                          active
                            ? "bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold shadow-xs"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                        )}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll space-y-3.5">
                  {infoTab === "outline" ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                          <p className="text-[11px] text-[var(--ink-muted)]">字数</p>
                          <p className="text-sm font-semibold tabular-nums mt-0.5">{metrics.words}</p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]">
                          <p className="text-[11px] text-[var(--ink-muted)]">预计阅读</p>
                          <p className="text-sm font-semibold tabular-nums mt-0.5">
                            {metrics.readingMinutes} 分钟
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[var(--ink-muted)] px-1">
                          文档目录 · TOC
                        </p>
                        {headings.length === 0 ? (
                          <p className="text-xs text-[var(--ink-muted)] px-1">
                            在正文使用 # / ## 标题自动生成目录
                          </p>
                        ) : (
                          <ul className="space-y-0.5">
                            {headings.map((h) => (
                              <li key={`${h.line}-${h.text}`}>
                                <button
                                  type="button"
                                  onClick={() => jumpToHeadingLine(h.line)}
                                  className="w-full text-left py-1 rounded-lg text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] truncate"
                                  style={{ paddingLeft: 8 + (h.level - 1) * 10, paddingRight: 8 }}
                                >
                                  {h.text}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </>
                  ) : infoTab === "links" ? (
                    <>
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-[var(--ink-muted)] px-1">
                          反向链接 ({backlinks.length})
                        </p>
                        {backlinks.length === 0 ? (
                          <p className="text-xs text-[var(--ink-muted)] px-1">
                            暂无其他笔记引用此条目
                          </p>
                        ) : (
                          <ul className="space-y-1.5">
                            {backlinks.map(({ item, reason }) => (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectItem(item.id)}
                                  className="w-full text-left p-2 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] transition-colors space-y-0.5"
                                >
                                  <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                    {reason}
                                  </p>
                                </button>
                              </li>
                            ))}
                          </ul>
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
                                  onClick={() => handleObjectEmbedClick(em)}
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
                    </>
                  ) : (
                    <div className="space-y-3">
                      <form onSubmit={handleCreateRelation} className="space-y-2">
                        <select
                          value={relTargetId}
                          onChange={(e) => setRelTargetId(e.target.value)}
                          aria-label="选择串联目标笔记"
                          className="w-full h-8 px-2 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] focus:outline-none"
                        >
                          <option value="">选择关联的目标笔记…</option>
                          {allItems
                            .filter((it) => it.id !== activeItem.id)
                            .slice(0, 60)
                            .map((it) => (
                              <option key={it.id} value={it.id}>
                                {it.title.slice(0, 30)}
                              </option>
                            ))}
                        </select>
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
                              style={relKind === opt.id ? { backgroundColor: opt.color } : undefined}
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
                          disabled={!relTargetId}
                          className="w-full"
                        >
                          建立串联
                        </Button>
                      </form>

                      {itemRelations.length > 0 ? (
                        <ul className="space-y-1.5 pt-2 border-t border-[var(--border-default)]">
                          {itemRelations.map(({ link, peer, kindMeta }) => (
                            <li
                              key={link.id}
                              className="p-2 rounded-xl bg-[var(--bg-subtle)] flex items-start justify-between gap-2"
                            >
                              <button
                                type="button"
                                disabled={!peer}
                                onClick={() => peer && handleSelectItem(peer.id)}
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
                  )}
                </div>

                {/* Quick Footer Actions inside Popover */}
                <div className="pt-2.5 mt-2.5 border-t border-[var(--border-default)] flex items-center justify-between text-[11px] text-[var(--ink-muted)] shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void copyPlainText(formatObjectEmbed("note", activeItem.id, activeItem.title));
                      pushToast({ kind: "success", title: "已复制 [[笔记双链]]" });
                    }}
                    className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)]"
                  >
                    <Copy className="h-3 w-3" />
                    复制双链
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDetachedWithFeedback(
                        `/notes?id=${encodeURIComponent(activeItem.id)}`,
                        activeItem.title,
                      )
                    }
                    className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    独立窗
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(activeItem)}
                    className="inline-flex items-center gap-1 hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                    删除
                  </button>
                </div>
              </aside>
            ) : null}

            {/* Pure Centered Bear Writing Surface */}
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
                          : "max-w-2xl w-full",
                      )}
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
                            placeholder="+ 添加标签…"
                            aria-label="添加嵌套标签"
                            className="h-6 px-2 rounded-full bg-transparent hover:bg-[var(--bg-subtle)] focus:bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                            style={{ width: 112 }}
                          />
                        </form>
                      </div>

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
                        ) : null}
                        <textarea
                          key={`body-${activeItem.id}`}
                          ref={bodyTextareaRef}
                          value={draftBody}
                          onChange={(e) =>
                            handleBodyChange(
                              e.target.value,
                              e.target.selectionStart ?? e.target.value.length,
                            )
                          }
                          onClick={(e) => {
                            const el = e.currentTarget;
                            setWikiTrigger(detectWikiLinkTrigger(el.value, el.selectionStart ?? 0));
                          }}
                          onKeyDown={handleEditorKeyDown}
                          onBlur={() => {
                            setWikiTrigger(null);
                            const latest = draftLatestRef.current;
                            flushDraftNow(latest.id, latest.title, latest.body);
                          }}
                          placeholder="开始记录思考… 支持 Markdown、LaTeX 公式、#父/子标签#，输入 [[ 实时关联资料、概念或其他笔记。"
                          aria-label="笔记正文"
                          className="ns-editor-textarea flex-1 w-full bg-transparent text-[15px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none ns-pane-scroll"
                        />
                      </div>
                    </div>
                  ) : null}

                  {editorMode !== "edit" ? (
                    <div
                      className={cn(
                        "flex-1 min-w-0 overflow-y-auto ns-pane-scroll px-5 md:px-10 pt-14 pb-16",
                        editorMode === "preview" && "max-w-2xl w-full",
                      )}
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
              <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll">
                <div className="max-w-2xl mx-auto px-5 md:px-10 pt-14 pb-16 space-y-6">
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

                  {/* Clean Bear Style Pills */}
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
                        className="ns-editor-textarea w-full p-4 rounded-2xl bg-[var(--bg-subtle)]/70 focus:bg-[var(--bg-surface)] border border-transparent focus:border-[var(--border-strong)] focus:outline-none text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                      />
                    </div>

                    {annDraftNote.trim() ? (
                      <div className="p-4 rounded-2xl bg-[var(--bg-subtle)]/60">
                        <MarkdownView
                          content={annDraftNote}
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
      </main>
    </div>
  );
}
