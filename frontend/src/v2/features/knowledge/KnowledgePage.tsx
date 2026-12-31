import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { flushSync } from "react-dom";
import { assistantEntry } from "../../lib/assistantEntry";
import { flushAllPendingWrites } from "../../lib/flushRegistry";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  MessageSquare,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  GitMerge,
  ListTree,
  Loader2,
  MoreHorizontal,
  Network,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  Plus,
  Quote,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { api } from "../../../api";
import type { Graph, GraphDetail, GraphNode } from "../../../types";
import { cleanKnowledgeNodePreview } from "../../lib/boardOverlayUtils";
import {
  queryKeys,
  useArchivedGraphsQuery,
  useConceptAlignmentReviewsQuery,
  useGraphDetailQuery,
  useGraphsQuery,
  useInvalidateWorkspace,
  useSourceContentQuery,
  useSourceDetailQuery,
  useSourcesQuery,
} from "../../api/queries";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { ErrorBoundary } from "../../components/desktop/ErrorBoundary";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { EmptyState } from "../../components/ui/EmptyState";
import { FieldLabel, Input, Textarea } from "../../components/ui/Input";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { CompactSelect } from "../../components/ui/Select";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { desktopBridge } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  errorMessage,
  formatShortDate,
  nodeTypeLabel,
  relationTypeLabel,
} from "../../lib/format";
import { prefersReducedMotion } from "../../lib/motion";
import {
  buildKnowledgeHref,
  readKnowledgeFocusParam,
  readKnowledgeViewParam,
  type KnowledgeViewMode,
} from "../../lib/navigation";
import { locateClueParagraph } from "../../lib/tagTree";
import { resolveActiveGraphId } from "../../lib/trashUtils";
import { STAGE_COLORS, useBoardStore, type BoardSourceAnchor } from "../../stores/boardStore";
import { useUiStore } from "../../stores/uiStore";
import { MoveToTrashDialog } from "../trash/MoveToTrashDialog";
import type { DocumentLocator } from "../workspace/DocumentPane";
import { ConceptAlignmentDrawer } from "./ConceptAlignmentDrawer";
import { boardMentions } from "../../lib/boardMentions";
import type { NormalizedEdge, PendingBoardExcerpt } from "./RelationGraphCanvas";

const LazyRelationGraphCanvas = lazy(() =>
  import("./RelationGraphCanvas").then((mod) => ({ default: mod.RelationGraphCanvas })),
);

const LazyDocumentPane = lazy(() =>
  import("../workspace/DocumentPane").then((mod) => ({ default: mod.DocumentPane })),
);

type NodeMineralKey = "question" | "conclusion" | "method" | "case" | "formula" | "concept" | "source";

type NodeMineralTone = {
  key: NodeMineralKey;
  label: string;
  accent: string;
  softBg: string;
  serifTitle: boolean;
};

function classifyNodeKey(nodeType?: string | null): NodeMineralKey {
  const t = (nodeType || "").trim().toLowerCase();
  if (t === "question") return "question";
  if (t === "conclusion") return "conclusion";
  if (t === "method" || t === "mechanism") return "method";
  if (t === "case" || t === "example" || t === "evidence") return "case";
  if (t === "formula") return "formula";
  if (t === "source") return "source";
  return "concept";
}

function getNodeDisplayLabel(nodeType?: string | null): string {
  const t = (nodeType || "").trim().toLowerCase();
  if (t === "mechanism") return "机制";
  if (t === "evidence") return "证据";
  if (t === "example") return "示例";
  return nodeTypeLabel(nodeType);
}

function getNodeMineralTone(nodeType: string | null | undefined, isDark: boolean): NodeMineralTone {
  const key = classifyNodeKey(nodeType);
  const label = getNodeDisplayLabel(nodeType);

  switch (key) {
    case "question":
      return {
        key,
        label,
        accent: "var(--warm)",
        softBg: "var(--warm-soft)",
        serifTitle: true,
      };
    case "conclusion":
      return {
        key,
        label,
        accent: "var(--warn)",
        softBg: "var(--warn-soft)",
        serifTitle: true,
      };
    case "method":
      return {
        key,
        label,
        accent: "var(--accent)",
        softBg: "var(--accent-soft)",
        serifTitle: false,
      };
    case "case":
      return {
        key,
        label,
        accent: isDark ? "#b89ce6" : "#6f4e9e",
        softBg: isDark ? "rgba(184, 156, 230, 0.16)" : "#f3eefb",
        serifTitle: false,
      };
    case "formula":
      return {
        key,
        label,
        accent: isDark ? "#8baae4" : "#35558f",
        softBg: isDark ? "rgba(139, 170, 228, 0.16)" : "#ecf1fa",
        serifTitle: false,
      };
    case "source":
      return {
        key,
        label,
        accent: "var(--ink-secondary)",
        softBg: "var(--bg-subtle)",
        serifTitle: false,
      };
    case "concept":
    default:
      return {
        key: "concept",
        label,
        accent: isDark ? "#7cb4d8" : "#2f6282",
        softBg: isDark ? "rgba(124, 180, 216, 0.16)" : "#eaf2f7",
        serifTitle: false,
      };
  }
}

function normalizeEdges(detail: GraphDetail | undefined): NormalizedEdge[] {
  if (!detail) return [];
  const edges: NormalizedEdge[] = [];
  const seen = new Set<string>();

  for (const rel of detail.relations ?? []) {
    const key = `${rel.from_node_id}\0${rel.to_node_id}\0${rel.relation_type}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      id: rel.id,
      from: rel.from_node_id,
      to: rel.to_node_id,
      relationType: rel.relation_type || "related",
      directed: rel.directed === true,
      status: rel.review_status || "pending",
      reviewable: true,
      evidence: rel.evidence ?? [],
      auditReason: rel.audit_suggestion?.reason,
    });
  }

  for (const link of detail.links ?? []) {
    const key = `${link.from_node_id}\0${link.to_node_id}\0${link.relation_type ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      id: link.id,
      from: link.from_node_id,
      to: link.to_node_id,
      relationType: link.relation_type || "related",
      directed: false,
      status: "unmarked",
      reviewable: false,
      evidence: link.note ? [{ quote: link.note }] : [],
    });
  }

  return edges;
}

function downloadTextFile(filename: string, content: string, mime = "text/markdown;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function buildMarkdownExport(detail: GraphDetail, edges: NormalizedEdge[]): string {
  const lines: string[] = [`# ${detail.graph.title}`, ""];
  if (detail.content_contract?.main_question) {
    lines.push(`> **核心问题**：${detail.content_contract.main_question}`, "");
  }
  if (detail.content_contract?.key_points?.length) {
    lines.push("## 关键结论", "");
    for (const kp of detail.content_contract.key_points) {
      lines.push(`- **${kp.text}**${kp.importance_reason ? ` — ${kp.importance_reason}` : ""}`);
    }
    lines.push("");
  }
  lines.push("## 知识节点", "");
  for (const node of detail.nodes) {
    lines.push(`- **${node.label}** (${nodeTypeLabel(node.node_type)})${node.note ? `：${node.note}` : ""}`);
  }
  if (edges.length > 0) {
    const byId = new Map(detail.nodes.map((n) => [n.id, n.label]));
    lines.push("", "## 关系列表", "");
    for (const e of edges) {
      if (e.status === "rejected") continue;
      lines.push(
        `- ${byId.get(e.from) ?? e.from} ${e.directed ? "→" : "↔"} [${relationTypeLabel(e.relationType)}] ${byId.get(e.to) ?? e.to}`,
      );
    }
  }
  return lines.join("\n");
}

function statusBadge(status: NormalizedEdge["status"]) {
  if (status === "confirmed") return <Badge variant="success">已确认</Badge>;
  if (status === "pending") return <Badge variant="warning">待审核</Badge>;
  if (status === "rejected") return <Badge variant="danger">已拒绝</Badge>;
  return <Badge variant="neutral">未标注</Badge>;
}

/** Format raw LLM notes & Sphinx/RST bullet quotes into clean readable Markdown for sidebars. */
function formatInspectorMarkdown(raw: string): string {
  let text = (raw || "").replace(/\r\n/g, "\n").trim();
  if (!text) return "";
  text = text.replace(/^[ \t]*[*=~^]{4,}[ \t]*$/gm, "");
  text = text.replace(/\s+---\s+/g, " — ");
  const starBulletCount = (text.match(/(?:^|\s)\*\s+(?=\S)/g) ?? []).length;
  if (starBulletCount >= 2) {
    text = text.replace(/(^|\s)\*\s+(?=\S)/g, (_, lead: string) => (lead ? "\n- " : "- "));
  }
  text = text.replace(/"([A-Za-z_][A-Za-z0-9_.\- ]{0,24})"/g, "`$1`");
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

type HighlightScrollState = "locating" | "verified" | "offscreen" | "none";

function isHighlightVisibleInDrawer(container: HTMLElement, el: HTMLElement): boolean {
  const containerRect = container.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  if (containerRect.height <= 0 || elRect.height <= 0) return false;
  const visibleTop = Math.max(elRect.top, containerRect.top);
  const visibleBottom = Math.min(elRect.bottom, containerRect.bottom);
  const visibleHeight = visibleBottom - visibleTop;
  const minRequired = Math.min(elRect.height * 0.45, 48);
  return (
    visibleHeight >= minRequired &&
    elRect.top < containerRect.bottom - 16 &&
    elRect.bottom > containerRect.top + 16
  );
}

function scrollDrawerToHighlight(
  container: HTMLElement,
  el: HTMLElement,
  behavior: ScrollBehavior,
): void {
  const containerRect = container.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  if (containerRect.height <= 0) return;
  const offset =
    elRect.height < containerRect.height
      ? (containerRect.height - elRect.height) * 0.35
      : 24;
  const rawTarget = container.scrollTop + (elRect.top - containerRect.top) - offset;
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  const clampedTarget = Math.min(maxScroll, Math.max(0, rawTarget));
  if (typeof container.scrollTo === "function") {
    container.scrollTo({ top: clampedTarget, behavior });
  } else {
    container.scrollTop = clampedTarget;
  }
}

export default function KnowledgePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const routeState = useLocation().state;
  const qc = useQueryClient();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const isDark = resolvedTheme === "dark";

  const selectedGraphId = params.get("graph");
  const view: KnowledgeViewMode = readKnowledgeViewParam(params);

  const current = useGraphsQuery(false);
  const graphs = current.data ?? [];
  const invalidateWorkspace = useInvalidateWorkspace();

  const [leavingGraphId, setLeavingGraphId] = useState<string | null>(null);
  const activeGraphId = resolveActiveGraphId(selectedGraphId, graphs, leavingGraphId);
  useEffect(() => {
    if (leavingGraphId && selectedGraphId !== leavingGraphId) setLeavingGraphId(null);
  }, [selectedGraphId, leavingGraphId]);

  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
    error: detailErr,
    refetch: refetchDetail,
  } = useGraphDetailQuery(activeGraphId);

  const addPinnedNote = useBoardStore((s) => s.addPinnedNote);

  const focusParam = readKnowledgeFocusParam(params);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [archivedOnly, setArchivedOnly] = useState(false);
  const archived = useArchivedGraphsQuery(switcherOpen && archivedOnly);
  const catalog = archivedOnly ? archived : current;
  const entries = useMemo(() => {
    if (!archivedOnly) return current.data ?? [];
    const all = archived.data?.pages.flat() ?? [];
    return [...new Map(all.map((g) => [g.id, g])).values()];
  }, [archivedOnly, current.data, archived.data]);
  const [showRejected, setShowRejected] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(focusParam);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [alignmentOpen, setAlignmentOpen] = useState(false);
  const [sourceSplitOpen, setSourceSplitOpen] = useState(false);
  const [forceInspectorOpen, setForceInspectorOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"source" | "detail">("source");
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [cardTitle, setCardTitle] = useState("");
  const [cardBody, setCardBody] = useState("");
  const [cardColor, setCardColor] = useState<string>(STAGE_COLORS[0]);
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<Set<string>>(() => new Set());
  const [nodeTypeFilter, setNodeTypeFilter] = useState<NodeMineralKey | "all">("all");
  const [outlineScrolled, setOutlineScrolled] = useState(false);
  const highlightBlockRef = useRef<HTMLDivElement | null>(null);
  const sourceDrawerScrollRef = useRef<HTMLDivElement | null>(null);
  const sourceDrawerContentRef = useRef<HTMLDivElement | null>(null);
  const [highlightScrollState, setHighlightScrollState] = useState<HighlightScrollState>("none");
  const [highlightJumpNonce, setHighlightJumpNonce] = useState(0);

  const syncFocusParam = useCallback(
    (nextNodeId: string | null) => {
      setSelectedNodeId(nextNodeId);
      setParams(
        (prev) => {
          const currentFocus = readKnowledgeFocusParam(prev);
          const hasLegacyNode = prev.has("node");
          if (currentFocus === nextNodeId && !hasLegacyNode) return prev;
          const next = new URLSearchParams(prev);
          next.delete("node");
          if (nextNodeId) next.set("focus", nextNodeId);
          else next.delete("focus");
          return next;
        },
        { replace: true, state: routeState },
      );
    },
    [setParams, routeState],
  );

  // Canonicalize legacy `?node=` query param into `?focus=`.
  useEffect(() => {
    if (!params.has("node")) return;
    const canonicalFocus = readKnowledgeFocusParam(params);
    setParams(
      (prev) => {
        if (!prev.has("node")) return prev;
        const next = new URLSearchParams(prev);
        next.delete("node");
        if (canonicalFocus) next.set("focus", canonicalFocus);
        return next;
      },
      { replace: true, state: routeState },
    );
  }, [params, setParams, routeState]);

  // Parallel Left Document Reader + Multi-Document Excerpt & Image Sync
  const { data: allSources = [] } = useSourcesQuery(false);
  const [parallelReaderOpen, setParallelReaderOpen] = useState(false);
  const [parallelReaderPct, setParallelReaderPct] = useState(44);
  const [draggingParallelSplit, setDraggingParallelSplit] = useState(false);
  const [parallelSourceId, setParallelSourceId] = useState<string>("");
  const [parallelVersionId, setParallelVersionId] = useState<string | undefined>(undefined);
  const [parallelLocator, setParallelLocator] = useState<DocumentLocator | null>(null);
  const [pendingExcerpt, setPendingExcerpt] = useState<PendingBoardExcerpt | null>(null);
  const parallelStageRef = useRef<HTMLDivElement>(null);

  const effectiveParallelSourceId =
    parallelSourceId || detail?.graph.source_id || allSources[0]?.id || "";
  const effectiveParallelVersionId =
    parallelSourceId && parallelSourceId !== detail?.graph.source_id
      ? parallelVersionId
      : parallelVersionId ?? (detail?.graph.source_version_id || undefined);

  const parallelCoversSource = Boolean(
    parallelReaderOpen &&
      detail?.graph.source_id &&
      effectiveParallelSourceId === detail.graph.source_id,
  );
  const drawerOpen = Boolean(
    sourceSplitOpen ||
      forceInspectorOpen ||
      (!parallelCoversSource && (selectedNodeId || selectedEdgeId)),
  );
  const needSourcePassage = Boolean(
    detail?.graph.source_id &&
      (drawerOpen || (parallelReaderOpen && (selectedNodeId || selectedEdgeId))),
  );
  const splitSourceId = needSourcePassage && detail?.graph.source_id ? detail.graph.source_id : "";
  const { data: splitSourceDetail, isLoading: splitSourceDetailLoading } = useSourceDetailQuery(
    splitSourceId && !detail?.graph.source_version_id ? splitSourceId : "",
  );
  const splitLatestVersionId = useMemo(() => {
    const versions = splitSourceDetail?.versions ?? [];
    if (versions.length === 0) return "";
    return [...versions].sort((a, b) => (b.version_number ?? 0) - (a.version_number ?? 0))[0]?.id ?? "";
  }, [splitSourceDetail?.versions]);
  const splitVersionId = detail?.graph.source_version_id || splitLatestVersionId;
  const {
    data: splitSourceContent,
    isLoading: splitSourceContentLoading,
  } = useSourceContentQuery(splitSourceId, splitVersionId);
  const splitSourceLoading = splitSourceDetailLoading || splitSourceContentLoading;

  const { data: pendingAlignments } = useConceptAlignmentReviewsQuery(activeGraphId ?? undefined, "pending");
  const pendingAlignmentCount = pendingAlignments?.items?.length ?? 0;

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const leaveGraph = (id: string) => {
    // 避免删除最后一块白板后，在列表重新加载前又将其作为默认白板打开。
    qc.setQueryData<Graph[]>(queryKeys.graphs(), (rows) => rows?.filter((g) => g.id !== id));
    if (activeGraphId !== id) return;
    // HashRouter 异步提交新地址。先让旧深链的详情订阅退出，再清理查询缓存。
    if (selectedGraphId === id) flushSync(() => setLeavingGraphId(id));
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("focus");
      next.delete("node");
      next.delete("graph");
      return next;
    }, { replace: true, state: routeState });
  };

  const changeArchive = async (graph: Graph, restore: boolean) => {
    if (archiveBusy) return;
    setArchiveBusy(true);
    const title = cleanDisplayTitle(graph.title, "未命名白板");
    try {
      if (restore) {
        await api.restoreGraph(graph.id);
        pushToast({ kind: "success", title: `已取消归档白板「${title}」` });
      } else {
        await api.archiveGraph(graph.id);
        leaveGraph(graph.id);
        pushToast({
          kind: "info",
          title: `已归档白板「${title}」`,
          description: "可在脉络书目的「已归档」中查看和恢复，长期保留。",
          timeoutMs: 8000,
          action: { label: "撤销", onClick: () => changeArchive(graph, true) },
        });
      }
      invalidateWorkspace();
    } catch (err) {
      pushToast({ kind: "error", title: restore ? "取消归档失败" : "归档失败", description: errorMessage(err) });
    } finally {
      setArchiveBusy(false);
    }
  };

  const parallelSourceOptions = useMemo(
    () =>
      allSources.map((src) => ({
        value: src.id,
        label: cleanDisplayTitle(src.title || src.source_name || src.id),
      })),
    [allSources],
  );

  const handleSelectCanvasNode = useCallback(
    (id: string | null) => {
      syncFocusParam(id);
      if (!id) {
        setSourceSplitOpen(false);
        setForceInspectorOpen(false);
      }
    },
    [syncFocusParam],
  );

  const handleSelectCanvasEdge = useCallback((id: string | null) => {
    setSelectedEdgeId(id);
    if (!id) setForceInspectorOpen(false);
  }, []);

  const handleRequestAddCanvasNode = useCallback(() => {
    setAddCardOpen(true);
  }, []);

  const handleSendExcerptToBoard = useCallback((anchor: BoardSourceAnchor) => {
    setPendingExcerpt({ nonce: Date.now() + Math.random(), anchor });
  }, []);

  const handleSendImageToBoard = useCallback(
    (payload: {
      imageUrl: string;
      alt: string;
      sourceId: string;
      versionId?: string;
      sourceTitle: string;
    }) => {
      setPendingExcerpt({
        nonce: Date.now() + Math.random(),
        imageUrl: payload.imageUrl,
        imageAlt: payload.alt,
        anchor: {
          sourceId: payload.sourceId,
          versionId: payload.versionId,
          sourceTitle: payload.sourceTitle,
          quote: payload.alt || undefined,
        },
      });
    },
    [],
  );

  const handleInspectNodeDetails = useCallback(
    (nodeId: string) => {
      syncFocusParam(nodeId);
      setDrawerTab("detail");
      setForceInspectorOpen(true);
    },
    [syncFocusParam],
  );

  const handleJumpNodeToParallelReader = useCallback(
    (nodeId: string) => {
      lastSyncedParallelClueRef.current = "";
      syncFocusParam(nodeId);
      if (detail?.graph.source_id) {
        setParallelReaderOpen(true);
        setParallelSourceId(detail.graph.source_id);
        setParallelVersionId(detail.graph.source_version_id || undefined);
      }
    },
    [syncFocusParam, detail?.graph.source_id, detail?.graph.source_version_id],
  );

  const handleJumpToSourceAnchor = useCallback((anchor: BoardSourceAnchor) => {
    setParallelReaderOpen(true);
    setParallelSourceId(anchor.sourceId);
    setParallelVersionId(anchor.versionId);
    setParallelLocator({
      start: anchor.charStart ?? undefined,
      end: anchor.charEnd ?? undefined,
      snippet: anchor.quote,
      page: anchor.page ?? null,
      rect: anchor.rect ?? null,
      nonce: Date.now(),
    });
  }, []);

  const handleParallelSplitPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDraggingParallelSplit(true);
      const onMove = (moveEv: PointerEvent) => {
        const rect = parallelStageRef.current?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return;
        const pct = ((moveEv.clientX - rect.left) / rect.width) * 100;
        setParallelReaderPct(Math.round(Math.min(62, Math.max(28, pct))));
      };
      const onUp = () => {
        setDraggingParallelSplit(false);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [],
  );

  const handleCreateBoardCard = (event: FormEvent) => {
    event.preventDefault();
    if (!detail) return;
    const title = cardTitle.trim();
    const body = cardBody.trim();
    if (!title && !body) return;
    addPinnedNote(detail.graph.id, {
      title: title || "白板随记",
      body,
      color: cardColor,
    });
    setCardTitle("");
    setCardBody("");
    setAddCardOpen(false);
    pushToast({ kind: "success", title: "已在白板固定新卡片" });
  };

  useEffect(() => {
    setSelectedNodeId(focusParam);
    if (focusParam) setSelectedEdgeId(null);
  }, [focusParam]);

  useEffect(() => {
    setSelectedEdgeId(null);
    setExpandedEvidenceIds(new Set());
    setNodeTypeFilter("all");
    setOutlineScrolled(false);
    setParallelSourceId("");
    setParallelVersionId(undefined);
    setParallelLocator(null);
  }, [activeGraphId]);

  const filteredGraphs = useMemo(() => {
    const needle = catalogQuery.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter((g) =>
      [g.title, g.source_name, g.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle)),
    );
  }, [entries, catalogQuery]);

  const allEdges = useMemo(() => normalizeEdges(detail), [detail]);
  const mentions = useMemo<NormalizedEdge[]>(() =>
    boardMentions(detail?.nodes ?? [], allEdges).map(({ id, from, to, quote }) => ({
      id, from, to, relationType: "原文提及", directed: false, status: "unmarked",
      reviewable: false, evidence: [{ quote }], mention: true,
    })), [detail?.nodes, allEdges]);
  const visibleEdges = useMemo(
    () => (showRejected ? allEdges : allEdges.filter((e) => e.status !== "rejected")),
    [allEdges, showRejected],
  );
  const canvasEdges = useMemo(() => [...visibleEdges, ...mentions], [visibleEdges, mentions]);
  const nodeById = useMemo(
    () => new Map((detail?.nodes ?? []).map((n) => [n.id, n])),
    [detail?.nodes],
  );
  const edgeDegreeByNode = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of visibleEdges) {
      map.set(e.from, (map.get(e.from) ?? 0) + 1);
      map.set(e.to, (map.get(e.to) ?? 0) + 1);
    }
    return map;
  }, [visibleEdges]);

  const nodeFilterChips = useMemo(() => {
    const counts = new Map<NodeMineralKey, { tone: NodeMineralTone; count: number }>();
    for (const node of detail?.nodes ?? []) {
      const tone = getNodeMineralTone(node.node_type, isDark);
      const prev = counts.get(tone.key);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(tone.key, { tone, count: 1 });
      }
    }
    return Array.from(counts.values());
  }, [detail?.nodes, isDark]);

  const filteredNodes = useMemo(() => {
    const list = detail?.nodes ?? [];
    if (nodeTypeFilter === "all") return list;
    return list.filter((n) => classifyNodeKey(n.node_type) === nodeTypeFilter);
  }, [detail?.nodes, nodeTypeFilter]);

  const selectedNode: GraphNode | null = selectedNodeId ? nodeById.get(selectedNodeId) ?? null : null;
  const selectedEdge: NormalizedEdge | null = selectedEdgeId
    ? canvasEdges.find((e) => e.id === selectedEdgeId) ?? null
    : null;

  const pendingCount = allEdges.filter((e) => e.status === "pending").length;
  const rejectedCount = allEdges.filter((e) => e.status === "rejected").length;

  const activeGraphMeta = useMemo(
    () => graphs.find((g) => g.id === activeGraphId) ?? null,
    [graphs, activeGraphId],
  );

  const activeTitle = cleanDisplayTitle(detail?.graph.title || activeGraphMeta?.title, "知识脉络");

  const selectGraph = (id: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("graph", id);
        next.delete("node");
        next.delete("focus");
        return next;
      },
      { replace: true, state: routeState },
    );
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSwitcherOpen(false);
  };

  const setView = (nextView: KnowledgeViewMode) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextView === "outline") next.set("view", "outline");
        else next.delete("view");
        return next;
      },
      { replace: true, state: routeState },
    );
  };

  const toggleKeyPointEvidence = (id: string) => {
    setExpandedEvidenceIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleReviewRelation = async (edgeId: string, status: "confirmed" | "pending" | "rejected") => {
    if (!activeGraphId) return;
    setReviewBusy(true);
    try {
      await api.reviewGraphRelation(edgeId, status);
      await qc.invalidateQueries({ queryKey: queryKeys.graph(activeGraphId) });
      pushToast({
        kind: "success",
        title: status === "confirmed" ? "已确认关系" : status === "rejected" ? "已拒绝关系" : "已标为待审核",
      });
    } catch (err) {
      pushToast({ kind: "error", title: "更新关系状态失败", description: errorMessage(err) });
    } finally {
      setReviewBusy(false);
    }
  };

  const sourceLink = detail?.graph.source_id
    ? `/sources/${encodeURIComponent(detail.graph.source_id)}${
        detail.graph.source_version_id
          ? `?version_id=${encodeURIComponent(detail.graph.source_version_id)}`
          : ""
      }`
    : null;

  const activeClueQueries = useMemo<string[]>(() => {
    const out: string[] = [];
    if (selectedNode) {
      if (selectedNode.evidence?.trim()) out.push(selectedNode.evidence.trim());
      for (const e of allEdges) {
        if (e.from === selectedNode.id || e.to === selectedNode.id) {
          for (const ev of e.evidence) {
            if (ev.quote?.trim()) out.push(ev.quote.trim());
          }
        }
      }
      if (selectedNode.label?.trim()) out.push(selectedNode.label.trim());
      if (selectedNode.note?.trim()) {
        const firstLine = selectedNode.note.trim().split(/\r?\n/)[0];
        if (firstLine) out.push(firstLine);
      }
    } else if (selectedEdge) {
      for (const ev of selectedEdge.evidence) {
        if (ev.quote?.trim()) out.push(ev.quote.trim());
      }
      const fromLabel = nodeById.get(selectedEdge.from)?.label;
      const toLabel = nodeById.get(selectedEdge.to)?.label;
      if (fromLabel) out.push(fromLabel);
      if (toLabel) out.push(toLabel);
    }
    return out;
  }, [selectedNode, selectedEdge, allEdges, nodeById]);

  const locatedPassage = useMemo(
    () => locateClueParagraph(splitSourceContent?.version?.parsed_content ?? "", activeClueQueries),
    [splitSourceContent?.version?.parsed_content, activeClueQueries],
  );

  const clueDeepSourceLink = useMemo(() => {
    if (!detail?.graph.source_id) return null;
    const queryParts: string[] = [];
    if (splitVersionId) queryParts.push(`version_id=${encodeURIComponent(splitVersionId)}`);
    const snippet = locatedPassage?.matchedQuery || activeClueQueries[0] || "";
    if (snippet) queryParts.push(`snippet=${encodeURIComponent(snippet.slice(0, 120))}`);
    const suffix = queryParts.join("&");
    return `/sources/${encodeURIComponent(detail.graph.source_id)}${suffix ? `?${suffix}` : ""}`;
  }, [detail?.graph.source_id, splitVersionId, locatedPassage?.matchedQuery, activeClueQueries]);

  // Dismiss source/detail slide-over drawer cleanly with Escape when no modal/popover/input is active.
  useEffect(() => {
    if (!drawerOpen || addCardOpen || alignmentOpen || switcherOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || ev.defaultPrevented) return;
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      syncFocusParam(null);
      setSelectedEdgeId(null);
      setSourceSplitOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, addCardOpen, alignmentOpen, switcherOpen, syncFocusParam]);

  // Clicking a clue node opens straight to Source Highlight when the graph has a linked source.
  useEffect(() => {
    if (selectedNodeId && detail?.graph.source_id) {
      setDrawerTab("source");
    } else if (selectedEdgeId) {
      setDrawerTab("detail");
    }
  }, [selectedNodeId, selectedEdgeId, detail?.graph.source_id]);

  const handleJumpToHighlight = useCallback(() => {
    const container = sourceDrawerScrollRef.current;
    const el = highlightBlockRef.current;
    if (!container || !el) {
      setHighlightScrollState("offscreen");
      return;
    }
    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    scrollDrawerToHighlight(container, el, behavior);
    if (isHighlightVisibleInDrawer(container, el)) {
      setHighlightScrollState("verified");
    } else {
      setHighlightScrollState("locating");
    }
    setHighlightJumpNonce((n) => n + 1);
  }, []);

  // Reliably scroll the source drawer container to the highlighted passage and verify viewport visibility.
  useEffect(() => {
    if (!drawerOpen || drawerTab !== "source" || !detail?.graph.source_id || splitSourceLoading || !locatedPassage) {
      setHighlightScrollState("none");
      return;
    }
    const container = sourceDrawerScrollRef.current;
    if (!container) {
      setHighlightScrollState("offscreen");
      return;
    }

    let cancelled = false;
    let userInteracted = false;
    let pendingRaf: number | null = null;
    const timers: number[] = [];

    const clearScheduledAutoScroll = () => {
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
      if (pendingRaf !== null) {
        window.cancelAnimationFrame(pendingRaf);
        pendingRaf = null;
      }
    };

    const verifyOnly = () => {
      if (cancelled) return;
      const el = highlightBlockRef.current;
      if (!el) {
        setHighlightScrollState("offscreen");
        return;
      }
      setHighlightScrollState(isHighlightVisibleInDrawer(container, el) ? "verified" : "offscreen");
    };

    const alignAndVerify = (finalCheck: boolean) => {
      if (cancelled) return;
      const el = highlightBlockRef.current;
      if (!el) {
        setHighlightScrollState(finalCheck ? "offscreen" : "locating");
        return;
      }
      if (!userInteracted && !isHighlightVisibleInDrawer(container, el)) {
        scrollDrawerToHighlight(container, el, "auto");
      }
      if (isHighlightVisibleInDrawer(container, el)) {
        setHighlightScrollState("verified");
      } else {
        setHighlightScrollState(finalCheck || userInteracted ? "offscreen" : "locating");
      }
    };

    const scheduleCoalescedAlign = () => {
      if (cancelled || userInteracted) return;
      if (pendingRaf !== null) return;
      pendingRaf = window.requestAnimationFrame(() => {
        pendingRaf = null;
        alignAndVerify(false);
      });
    };

    const handleUserTakeover = () => {
      if (userInteracted) return;
      userInteracted = true;
      clearScheduledAutoScroll();
      verifyOnly();
    };

    const handleUserKeyDown = (ev: KeyboardEvent) => {
      if (
        ev.key === "ArrowUp" ||
        ev.key === "ArrowDown" ||
        ev.key === "PageUp" ||
        ev.key === "PageDown" ||
        ev.key === "Home" ||
        ev.key === "End" ||
        ev.key === " "
      ) {
        handleUserTakeover();
      }
    };

    const handleScroll = () => {
      if (cancelled) return;
      const el = highlightBlockRef.current;
      if (!el) return;
      const visible = isHighlightVisibleInDrawer(container, el);
      if (visible) {
        setHighlightScrollState("verified");
      } else if (userInteracted) {
        setHighlightScrollState("offscreen");
      }
    };

    const handleMediaSettle = (ev: Event) => {
      if (cancelled || userInteracted) return;
      const target = ev.target;
      if (target instanceof HTMLImageElement) {
        scheduleCoalescedAlign();
      }
    };

    setHighlightScrollState("locating");

    pendingRaf = window.requestAnimationFrame(() => {
      pendingRaf = null;
      alignAndVerify(false);
    });

    const retryDelays = [80, 240, 520, 950] as const;
    retryDelays.forEach((delay, idx) => {
      const isFinal = idx === retryDelays.length - 1;
      timers.push(
        window.setTimeout(() => {
          alignAndVerify(isFinal);
        }, delay),
      );
    });

    container.addEventListener("wheel", handleUserTakeover, { passive: true });
    container.addEventListener("touchstart", handleUserTakeover, { passive: true });
    container.addEventListener("touchmove", handleUserTakeover, { passive: true });
    container.addEventListener("pointerdown", handleUserTakeover, { passive: true });
    container.addEventListener("keydown", handleUserKeyDown);
    container.addEventListener("scroll", handleScroll, { passive: true });
    container.addEventListener("load", handleMediaSettle, true);
    container.addEventListener("error", handleMediaSettle, true);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        if (!userInteracted) {
          scheduleCoalescedAlign();
        } else {
          verifyOnly();
        }
      });
      resizeObserver.observe(container);
      if (sourceDrawerContentRef.current) {
        resizeObserver.observe(sourceDrawerContentRef.current);
      }
    }

    return () => {
      cancelled = true;
      clearScheduledAutoScroll();
      resizeObserver?.disconnect();
      container.removeEventListener("wheel", handleUserTakeover);
      container.removeEventListener("touchstart", handleUserTakeover);
      container.removeEventListener("touchmove", handleUserTakeover);
      container.removeEventListener("pointerdown", handleUserTakeover);
      container.removeEventListener("keydown", handleUserKeyDown);
      container.removeEventListener("scroll", handleScroll);
      container.removeEventListener("load", handleMediaSettle, true);
      container.removeEventListener("error", handleMediaSettle, true);
    };
  }, [
    drawerOpen,
    drawerTab,
    detail?.graph.source_id,
    splitSourceLoading,
    locatedPassage,
    selectedNodeId,
    selectedEdgeId,
    highlightJumpNonce,
  ]);

  // Sync left parallel DocumentPane directly to the selected knowledge card / edge passage!
  const lastSyncedParallelClueRef = useRef("");
  useEffect(() => {
    if (!parallelReaderOpen || !detail?.graph.source_id) {
      lastSyncedParallelClueRef.current = "";
      return;
    }
    const clueKey = selectedNodeId
      ? `node:${selectedNodeId}`
      : selectedEdgeId
        ? `edge:${selectedEdgeId}`
        : "";
    if (!clueKey) {
      lastSyncedParallelClueRef.current = "";
      return;
    }
    // Only auto-sync when left reader is viewing this graph's linked source (or not manually switched elsewhere).
    if (parallelSourceId && parallelSourceId !== detail.graph.source_id) {
      return;
    }
    // Wait briefly for locatedPassage if source content is still loading; fall back cleanly to activeClueQueries[0].
    const bestSnippet = (
      locatedPassage?.match?.trim() ||
      locatedPassage?.matchedQuery?.trim() ||
      activeClueQueries[0] ||
      ""
    ).slice(0, 320);
    if (!bestSnippet) return;

    const syncToken = `${clueKey}:${bestSnippet.slice(0, 60)}`;
    if (lastSyncedParallelClueRef.current === syncToken) return;
    lastSyncedParallelClueRef.current = syncToken;

    let exactStart: number | undefined;
    let exactEnd: number | undefined;
    const evidenceSource = selectedEdge
      ? selectedEdge.evidence
      : allEdges
          .filter((e) => e.from === selectedNodeId || e.to === selectedNodeId)
          .flatMap((e) => e.evidence);
    const firstWithOffsets = evidenceSource.find(
      (ev) => typeof ev.start === "number" && typeof ev.end === "number" && ev.end > ev.start,
    );
    if (firstWithOffsets && typeof firstWithOffsets.start === "number" && typeof firstWithOffsets.end === "number") {
      exactStart = firstWithOffsets.start;
      exactEnd = firstWithOffsets.end;
    }

    setParallelLocator({
      start: exactStart,
      end: exactEnd,
      snippet: bestSnippet,
      nonce: Date.now(),
    });
  }, [
    parallelReaderOpen,
    parallelSourceId,
    detail?.graph.source_id,
    selectedNodeId,
    selectedEdgeId,
    selectedEdge,
    allEdges,
    locatedPassage,
    activeClueQueries,
  ]);

  const selectedNodeTone = selectedNode ? getNodeMineralTone(selectedNode.node_type, isDark) : null;

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-surface)]">
        {/* Unified Desktop Page Header */}
        <DesktopPageHeader
          title={activeTitle}
          scrolled={view === "outline" && outlineScrolled}
          subtitle={[
            focusParam && detail && !nodeById.has(focusParam) ? "引用节点已不可用" : "",
            detail?.graph.archived_at ? "已归档" : "",
            detail?.graph.excluded_from_galaxy ? "未纳入当前星图" : "",
            pendingCount > 0 ? `${pendingCount} 条待审关系` : "",
          ].filter(Boolean).join(" · ") || undefined}
          leading={
            <Popover open={switcherOpen} onOpenChange={setSwitcherOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title="切换知识脉络"
                  aria-label="切换知识脉络"
                  aria-expanded={switcherOpen}
                  className="v2-pressable inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                >
                  <GitBranch className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  {graphs.length > 0 ? (
                    <span className="tabular-nums">{graphs.length}</span>
                  ) : null}
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0 transition-transform duration-150",
                      switcherOpen && "rotate-180",
                    )}
                  />
                </button>
              </PopoverTrigger>

              <PopoverContent
                side="bottom"
                align="start"
                sideOffset={8}
                collisionPadding={12}
                style={{ padding: 0 }}
                className="w-80 sm:w-96 max-w-full overflow-hidden"
              >
                {/* Popover Header */}
                <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="reader-serif text-sm font-semibold text-[var(--ink-primary)]">
                      知识脉络书目
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--glass-nested-bg)] text-xs text-[var(--ink-muted)] tabular-nums">
                      {entries.length}{archivedOnly && archived.hasNextPage ? "+" : ""}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant={archivedOnly ? "secondary" : "ghost"}
                    aria-pressed={archivedOnly}
                    onClick={() => { setArchivedOnly(!archivedOnly); setCatalogQuery(""); }}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {archivedOnly ? "返回未归档" : "已归档"}
                  </Button>
                  <SimpleTooltip label="刷新脉络书目" side="bottom">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="刷新脉络书目"
                      onClick={() => void catalog.refetch()}
                    >
                      <RefreshCw className={cn("h-3.5 w-3.5", catalog.isFetching && "animate-spin")} />
                    </Button>
                  </SimpleTooltip>
                </div>

                {/* Search Filter */}
                <div className="p-3 border-b border-[var(--border-default)]">
                  <label className="relative block">
                    <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={catalogQuery}
                      onChange={(e) => setCatalogQuery(e.target.value)}
                      placeholder={archivedOnly ? "筛选已载入的归档白板…" : "按标题、所属资料或简介筛选…"}
                      aria-label="筛选脉络"
                      className="w-full h-9 pl-9 pr-8 rounded-full bg-[var(--glass-nested-bg)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {catalogQuery ? (
                      <button
                        type="button"
                        aria-label="清空筛选"
                        onClick={() => setCatalogQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </label>
                </div>

                {/* Book-list Entries */}
                <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                  {catalog.isLoading ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      正在读取脉络书目…
                    </div>
                  ) : catalog.isError && !catalog.data ? (
                    <p className="p-3 text-xs text-[var(--danger)]">{errorMessage(catalog.error)}</p>
                  ) : filteredGraphs.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--ink-muted)]">
                      {catalogQuery.trim() ? "没有找到匹配的脉络" : archivedOnly ? "暂无已归档白板" : "暂无知识脉络"}
                    </p>
                  ) : (
                    filteredGraphs.map((g) => {
                      const active = g.id === activeGraphId;
                      const cleanTitle = cleanDisplayTitle(g.title, "未命名脉络");
                      const dateLabel = formatShortDate(g.updated_at || g.created_at);
                      return (
                        <div
                          key={g.id}
                          className={cn(
                            "group/row w-full rounded-xl transition-colors flex items-center gap-1 pr-1.5",
                            active
                              ? "v2-nav-active"
                              : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => selectGraph(g.id)}
                            className="v2-pressable flex-1 min-w-0 text-left px-3 py-2.5 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                className="reader-serif text-sm font-semibold truncate text-[var(--ink-primary)]"
                                title={cleanTitle}
                              >
                                {cleanTitle}
                              </p>
                              <div className="mt-1 flex items-center gap-2 text-xs text-[var(--ink-muted)] min-w-0">
                                {g.source_name ? (
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <BookOpen className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{cleanDisplayTitle(g.source_name, g.source_name)}</span>
                                  </span>
                                ) : null}
                                <span className="shrink-0 tabular-nums">{dateLabel}</span>
                              </div>
                            </div>
                            {active ? (
                              <Check className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                            ) : null}
                          </button>
                          <SimpleTooltip label={archivedOnly ? "取消归档" : "归档白板（长期保留）"} side="right">
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={archiveBusy}
                              aria-label={`${archivedOnly ? "取消归档" : "归档白板"} ${cleanTitle}`}
                              onClick={() => void changeArchive(g, archivedOnly)}
                            >
                              {archivedOnly ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                            </Button>
                          </SimpleTooltip>
                          <SimpleTooltip label="移入回收站" side="right">
                            <button
                              type="button"
                              disabled={archiveBusy}
                              aria-label={`将白板 ${cleanTitle} 移入回收站`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSwitcherOpen(false);
                                setDeleteTarget({ id: g.id, title: cleanTitle });
                              }}
                              className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] opacity-70 hover:opacity-100 hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </SimpleTooltip>
                        </div>
                      );
                    })
                  )}
                  {archivedOnly && archived.hasNextPage ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={archived.isFetching}
                      onClick={() => void archived.fetchNextPage()}
                    >
                      {archived.isFetchNextPageError ? "重试加载" : archived.isFetchingNextPage ? "正在加载…" : "加载更多归档白板"}
                    </Button>
                  ) : null}
                </div>
              </PopoverContent>
            </Popover>
          }
          center={
            <AnimatedTabs
              value={view}
              onValueChange={setView}
              ariaLabel="切换线索白板或结构大纲"
              items={[
                { value: "graph", label: "线索白板", icon: <Network className="h-3.5 w-3.5" /> },
                { value: "outline", label: "结构大纲", icon: <ListTree className="h-3.5 w-3.5" /> },
              ]}
            />
          }
          actions={
            <>
              {allSources.length > 0 ? (
                <SimpleTooltip label="在左侧展开并行原文阅读（支持跨文档切换与拖拽摘录到白板）" side="bottom">
                  <Button
                    size="sm"
                    variant={parallelReaderOpen ? "secondary" : "ghost"}
                    onClick={() => setParallelReaderOpen((v) => !v)}
                  >
                    {parallelReaderOpen ? (
                      <PanelLeftClose className="h-3.5 w-3.5" />
                    ) : (
                      <PanelLeft className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden md:inline">阅读分屏</span>
                  </Button>
                </SimpleTooltip>
              ) : null}

              {detail?.graph.source_id ? (
                <SimpleTooltip label="展开或收起右侧原文高亮抽屉" side="bottom">
                  <Button
                    size="sm"
                    variant={drawerOpen && drawerTab === "source" ? "secondary" : "ghost"}
                    onClick={() => {
                      if (drawerOpen && drawerTab === "source" && !selectedNodeId && !selectedEdgeId) {
                        setSourceSplitOpen(false);
                      } else {
                        setSourceSplitOpen(true);
                        setDrawerTab("source");
                      }
                    }}
                  >
                    {drawerOpen && drawerTab === "source" ? (
                      <PanelRightClose className="h-3.5 w-3.5" />
                    ) : (
                      <PanelRight className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden md:inline">原文抽屉</span>
                  </Button>
                </SimpleTooltip>
              ) : null}

              {detail?.graph.source_id && detail.graph.source_version_id && !detail.graph.archived_at && (
                <SimpleTooltip label="带着当前白板和原文版本打开伴读" side="bottom">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="在伴读中使用当前白板"
                    onClick={async () => {
                      const graph = detail.graph;
                      if (!graph.source_id || !graph.source_version_id) return;
                      if (!(await flushAllPendingWrites(1800)).ok) {
                        pushToast({ kind: "error", title: "请先处理未保存的白板改动" });
                        return;
                      }
                      navigate("/ask", {
                        state: assistantEntry({
                          target: { kind: "board", id: graph.id },
                          label: "白板 · " + cleanDisplayTitle(graph.title, "当前白板"),
                          selection: { sourceIds: [graph.source_id], sourceVersionIds: [graph.source_version_id] },
                        }),
                      });
                    }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">伴读</span>
                  </Button>
                </SimpleTooltip>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="更多白板操作与导出"
                    title={
                      pendingAlignmentCount > 0
                        ? `更多白板操作（${pendingAlignmentCount} 条待裁定概念对齐）`
                        : "更多白板操作与导出"
                    }
                    className="relative"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                    {pendingAlignmentCount > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--warn)]"
                      />
                    ) : null}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>视图与协作</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => setAlignmentOpen(true)}>
                    <GitMerge className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                    <span className="flex-1">概念对齐建议</span>
                    {pendingAlignmentCount > 0 ? (
                      <span className="tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn)] leading-none">
                        {pendingAlignmentCount}
                      </span>
                    ) : null}
                  </DropdownMenuItem>
                  {sourceLink ? (
                    <DropdownMenuItem onSelect={() => navigate(sourceLink)}>
                      <FileText className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                      <span>打开关联全文</span>
                    </DropdownMenuItem>
                  ) : null}
                  {activeGraphId ? (
                    <DropdownMenuItem
                      onSelect={() => {
                        const route = buildKnowledgeHref({
                          graph: activeGraphId,
                          focus: selectedNodeId ?? undefined,
                          view,
                        });
                        void desktopBridge.window.openDetached(route, activeTitle).then((ok) => {
                          pushToast(
                            ok
                              ? { kind: "info", title: `已在独立窗口打开「${activeTitle}」` }
                              : { kind: "error", title: `无法拆出独立窗口「${activeTitle}」` },
                          );
                        });
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                      <span>拆出独立白板窗口</span>
                    </DropdownMenuItem>
                  ) : null}

                  {detail ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>导出与显示</DropdownMenuLabel>
                      <DropdownMenuItem
                        onSelect={() =>
                          downloadTextFile(
                            `${detail.graph.title || "knowledge"}.md`,
                            buildMarkdownExport(detail, allEdges),
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                        <span>导出 Markdown</span>
                      </DropdownMenuItem>
                      {detail.graph.mermaid_code ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            downloadTextFile(
                              `${detail.graph.title || "knowledge"}.mmd`,
                              detail.graph.mermaid_code!,
                              "text/plain;charset=utf-8",
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                          <span>导出 Mermaid</span>
                        </DropdownMenuItem>
                      ) : null}
                      {rejectedCount > 0 ? (
                        <DropdownMenuItem onSelect={() => setShowRejected((v) => !v)}>
                          <Eye className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                          <span>
                            {showRejected ? "隐藏已拒绝关系" : `显示已拒绝关系 (${rejectedCount})`}
                          </span>
                        </DropdownMenuItem>
                      ) : null}

                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>白板维护</DropdownMenuLabel>
                      <DropdownMenuItem
                        disabled={archiveBusy}
                        onSelect={() => void changeArchive(detail.graph, Boolean(detail.graph.archived_at))}
                      >
                        <Archive className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                        <span>{detail.graph.archived_at ? "取消归档" : "归档白板（长期保留）"}</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        danger
                        disabled={archiveBusy}
                        onSelect={() => setDeleteTarget({ id: detail.graph.id, title: activeTitle })}
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>将当前白板移入回收站…</span>
                      </DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        />

      {/* Main Full-Width Stage + Optional Parallel Left Document Reader + Contextual Right Inspector */}
      <div
        ref={parallelStageRef}
        className={cn(
          "relative flex-1 min-h-0 flex overflow-hidden",
          draggingParallelSplit && "select-none cursor-col-resize",
        )}
      >
        {parallelReaderOpen && effectiveParallelSourceId ? (
          <>
            <section
              aria-label="并行原文阅读区"
              style={{ width: `${parallelReaderPct}%`, minWidth: 300, maxWidth: "65%" }}
              className="hidden lg:flex h-full flex-col bg-[var(--bg-surface)] shrink-0 overflow-hidden"
            >
              {/* Minimalist seamlessly blended split-pane header (zero stacked bars / heavy double hairlines) */}
              <div className="h-9 px-3.5 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <BookOpen className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                  {parallelSourceOptions.length > 1 ? (
                    <CompactSelect<string>
                      value={effectiveParallelSourceId}
                      onValueChange={(nextId) => {
                        setParallelSourceId(nextId);
                        setParallelVersionId(undefined);
                        setParallelLocator(null);
                      }}
                      options={parallelSourceOptions}
                      ariaLabel="切换对照阅读资料"
                      className="h-7 text-xs max-w-64"
                    />
                  ) : (
                    <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                      {parallelSourceOptions[0]?.label || "关联原文"}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  title="关闭阅读分屏"
                  aria-label="关闭阅读分屏"
                  onClick={() => setParallelReaderOpen(false)}
                  className="v2-pressable h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <ErrorBoundary
                  variant="panel"
                  title="原文分屏渲染遇到异常"
                  resetKey={effectiveParallelSourceId}
                  onClosePanel={() => setParallelReaderOpen(false)}
                >
                  <Suspense
                    fallback={
                      <div className="h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在加载原文阅读器…
                      </div>
                    }
                  >
                    <LazyDocumentPane
                      sourceId={effectiveParallelSourceId}
                      versionId={effectiveParallelVersionId}
                      locator={parallelLocator}
                      showPageHeader={false}
                      onVersionChange={(nextVer) => {
                        setParallelVersionId(nextVer);
                        setParallelLocator(null);
                      }}
                      onClearLocator={() => setParallelLocator(null)}
                      onSendExcerptToBoard={handleSendExcerptToBoard}
                      onSendImageToBoard={handleSendImageToBoard}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            </section>
            <div
              role="separator"
              aria-orientation="vertical"
              title="拖动调整阅读与白板宽度，双击复位"
              data-dragging={draggingParallelSplit ? "true" : "false"}
              onPointerDown={handleParallelSplitPointerDown}
              onDoubleClick={() => setParallelReaderPct(44)}
              className="hidden lg:block v2-parallel-splitter"
            />
          </>
        ) : null}

        <div className="flex-1 min-w-0 h-full overflow-hidden">
          {!activeGraphId && !current.isLoading ? (
            <div className="h-full flex items-center justify-center bg-[var(--bg-app)]">
              <EmptyState
                icon={<GitBranch className="h-5 w-5" />}
                title="暂无未归档白板"
                description="导入一份资料并开启「自动生成知识脉络」，即可在空间白板中拖拽卡片、拉线串联逻辑并对照原文。"
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button variant="primary" size="sm" onClick={() => setImportOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      导入资料生成白板
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => { setArchivedOnly(true); setCatalogQuery(""); setSwitcherOpen(true); }}
                    >
                      查看已归档白板
                    </Button>
                    <Link
                      to="/sources"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      去书架选资料
                    </Link>
                    <Link
                      to="/galaxy"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      查看概念星图
                    </Link>
                  </div>
                }
              />
            </div>
          ) : detailLoading ? (
            <div className="h-full flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)] bg-[var(--bg-app)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在加载线索白板…
            </div>
          ) : detailError ? (
            <div className="h-full flex items-center justify-center bg-[var(--bg-app)]">
              <EmptyState
                icon={<AlertCircle className="h-5 w-5 text-[var(--danger)]" />}
                title="脉络读取失败"
                description={errorMessage(detailErr)}
                action={
                  <Button size="sm" onClick={() => void refetchDetail()}>
                    重试
                  </Button>
                }
              />
            </div>
          ) : detail && view === "graph" ? (
            <ErrorBoundary variant="panel" title="线索白板画布暂时遇到异常" resetKey={activeGraphId}>
              <Suspense
                fallback={
                  <div className="h-full flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)] bg-[var(--bg-app)]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    正在加载线索白板引擎…
                  </div>
                }
              >
                <LazyRelationGraphCanvas
                  graphId={detail.graph.id}
                  boardTitle={activeTitle}
                  linkedSourceId={detail.graph.source_id ?? undefined}
                  nodes={detail.nodes}
                  edges={canvasEdges}
                  selectedNodeId={selectedNodeId}
                  selectedEdgeId={selectedEdgeId}
                  focusNodeId={focusParam}
                  pendingExcerpt={pendingExcerpt}
                  hasLinkedSource={Boolean(detail.graph.source_id)}
                  onSelectNode={handleSelectCanvasNode}
                  onSelectEdge={handleSelectCanvasEdge}
                  onRequestAddNode={handleRequestAddCanvasNode}
                  onJumpToSourceAnchor={handleJumpToSourceAnchor}
                  onInspectNodeDetails={handleInspectNodeDetails}
                  onJumpNodeToSource={handleJumpNodeToParallelReader}
                />
              </Suspense>
            </ErrorBoundary>
          ) : detail ? (
            <ErrorBoundary variant="panel" title="结构大纲渲染遇到异常" resetKey={activeGraphId}>
            <div
              className="h-full overflow-y-auto bg-[var(--bg-app)]"
              onScroll={(ev) => {
                const next = ev.currentTarget.scrollTop > 8;
                setOutlineScrolled((prev) => (prev === next ? prev : next));
              }}
              onClick={(ev) => {
                if (!drawerOpen) return;
                const el = ev.target as HTMLElement | null;
                if (el?.closest("button, a, input, textarea, [role='button']")) return;
                syncFocusParam(null);
                setSelectedEdgeId(null);
                setSourceSplitOpen(false);
              }}
            >
              <article className="max-w-4xl mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-8">
                {/* Editorial Manuscript Masthead */}
                <header className="space-y-3 pb-6 border-b border-[var(--border-default)]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent)]">
                      <BookOpen className="h-3.5 w-3.5" />
                      结构大纲
                    </span>
                    {detail.graph.source_name ? (
                      <>
                        <span aria-hidden="true">·</span>
                        {sourceLink ? (
                          <Link
                            to={sourceLink}
                            className="inline-flex items-center gap-1 hover:text-[var(--accent)] transition-colors"
                          >
                            {cleanDisplayTitle(detail.graph.source_name, detail.graph.source_name)}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : (
                          <span>{cleanDisplayTitle(detail.graph.source_name, detail.graph.source_name)}</span>
                        )}
                      </>
                    ) : null}
                    {detail.graph.updated_at || detail.graph.created_at ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatShortDate(detail.graph.updated_at || detail.graph.created_at)}
                        </span>
                      </>
                    ) : null}
                  </div>

                  <h1 className="reader-serif text-2xl sm:text-3xl font-semibold text-[var(--ink-primary)] tracking-tight leading-tight">
                    {activeTitle}
                  </h1>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
                      <span className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] tabular-nums">
                        {detail.nodes.length} 个概念
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] tabular-nums">
                        {visibleEdges.length} 条语义关系
                      </span>
                      {pendingCount > 0 ? (
                        <Badge variant="warning">{pendingCount} 条待审关系</Badge>
                      ) : null}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setView("graph")}>
                      <Network className="h-3.5 w-3.5" />
                      在线索白板中探索
                    </Button>
                  </div>
                </header>

                {/* Core Question: Editorial Epigraph Box */}
                {detail.content_contract?.main_question ? (
                  <blockquote
                    className="rounded-r-2xl rounded-l-md border border-[var(--border-default)] border-l-4 bg-[var(--warm-soft)] px-5 py-4 sm:px-6 sm:py-5 space-y-2"
                    style={{ borderLeftColor: "var(--warm)" }}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--warm)]">
                      <Quote className="h-3.5 w-3.5 shrink-0" />
                      核心问题 · 卷首引语
                    </div>
                    <p className="reader-serif text-base sm:text-lg font-medium text-[var(--ink-primary)] leading-relaxed">
                      {detail.content_contract.main_question}
                    </p>
                  </blockquote>
                ) : null}

                {/* Key Conclusions: Numbered Manuscript Thesis Cards */}
                {detail.content_contract?.key_points?.length ? (
                  <section className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="reader-serif text-lg font-semibold text-[var(--ink-primary)]">
                        关键结论
                      </h2>
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                        共 {detail.content_contract.key_points.length} 条论点
                      </span>
                    </div>

                    <div className="space-y-3">
                      {detail.content_contract.key_points.map((kp, index) => {
                        const quotes = (kp.evidence ?? []).filter((ev) => ev.quote?.trim());
                        const isExpanded = expandedEvidenceIds.has(kp.id);
                        const numLabel = String(index + 1).padStart(2, "0");

                        return (
                          <div key={kp.id} className="v2-paper-card rounded-2xl p-5 space-y-3">
                            <div className="flex items-start gap-3.5">
                              <span className="h-7 w-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold tabular-nums inline-flex items-center justify-center shrink-0 mt-0.5">
                                {numLabel}
                              </span>
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <p className="reader-serif text-base font-semibold text-[var(--ink-primary)] leading-relaxed">
                                  {kp.text}
                                </p>
                                {kp.importance_reason ? (
                                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                                    {kp.importance_reason}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            {quotes.length > 0 ? (
                              <div className="pl-10 space-y-2">
                                <button
                                  type="button"
                                  onClick={() => toggleKeyPointEvidence(kp.id)}
                                  aria-expanded={isExpanded}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                                  )}
                                  <span>
                                    {isExpanded ? "收起原文依据" : `展开原文依据（${quotes.length}）`}
                                  </span>
                                </button>

                                {!isExpanded ? (
                                  <p className="text-xs text-[var(--ink-muted)] line-clamp-1 pl-3 border-l-2 border-[var(--border-strong)]">
                                    {quotes[0].quote}
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {quotes.map((ev, qIdx) => (
                                      <div
                                        key={qIdx}
                                        className="px-3.5 py-2.5 rounded-r-xl bg-[var(--bg-subtle)] border-l-2 border-[var(--warm)]"
                                      >
                                        <MarkdownView
                                          content={formatInspectorMarkdown(ev.quote)}
                                          className="prose-compact"
                                        />
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : null}

                {/* Knowledge Nodes: Semantic Mineral Color Cards */}
                <section className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="reader-serif text-lg font-semibold text-[var(--ink-primary)]">
                      核心概念
                    </h2>
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                      {filteredNodes.length === detail.nodes.length
                        ? `共 ${detail.nodes.length} 个`
                        : `显示 ${filteredNodes.length} / ${detail.nodes.length}`}
                    </span>
                  </div>

                  {nodeFilterChips.length > 1 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNodeTypeFilter("all")}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors",
                          nodeTypeFilter === "all"
                            ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]"
                            : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-default)] hover:bg-[var(--bg-hover)]",
                        )}
                      >
                        全部
                        <span className="tabular-nums opacity-75">{detail.nodes.length}</span>
                      </button>
                      {nodeFilterChips.map(({ tone, count }) => {
                        const active = nodeTypeFilter === tone.key;
                        return (
                          <button
                            key={tone.key}
                            type="button"
                            onClick={() => setNodeTypeFilter(active ? "all" : tone.key)}
                            className={cn(
                              "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors",
                              active
                                ? "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]"
                                : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-default)] hover:bg-[var(--bg-hover)]",
                            )}
                          >
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: tone.accent }}
                            />
                            {tone.label}
                            <span className="tabular-nums opacity-75">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredNodes.map((node) => {
                      const active = selectedNodeId === node.id;
                      const tone = getNodeMineralTone(node.node_type, isDark);
                      const degree = edgeDegreeByNode.get(node.id) ?? 0;

                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => {
                            setSelectedEdgeId(null);
                            syncFocusParam(node.id);
                          }}
                          className={cn(
                            "text-left p-4 rounded-2xl flex flex-col gap-2 transition-colors",
                            active
                              ? "border border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs"
                              : "v2-paper-card",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
                              style={{ backgroundColor: tone.softBg, color: tone.accent }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: tone.accent }}
                              />
                              {tone.label}
                            </span>
                            {degree > 0 ? (
                              <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                                {degree} 关联
                              </span>
                            ) : null}
                          </div>

                          <p
                            className={cn(
                              "text-sm font-semibold text-[var(--ink-primary)] leading-snug",
                              tone.serifTitle && "reader-serif text-base",
                            )}
                          >
                            {node.label}
                          </p>

                          {node.note ? (
                            <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                              {node.note}
                            </p>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Concept Relations: Warm Reviewable List */}
                {visibleEdges.length > 0 || rejectedCount > 0 ? (
                  <section className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="reader-serif text-lg font-semibold text-[var(--ink-primary)]">
                        概念关系
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span className="tabular-nums">显示 {visibleEdges.length} 条</span>
                        {rejectedCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => setShowRejected((v) => !v)}
                            className="text-[var(--accent)] hover:underline font-medium"
                          >
                            {showRejected ? "隐藏已拒绝" : `显示已拒绝 (${rejectedCount})`}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {visibleEdges.length > 0 ? (
                      <div className="v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden">
                        {visibleEdges.map((edge) => {
                          const fromNode = nodeById.get(edge.from);
                          const toNode = nodeById.get(edge.to);
                          const fromLabel = fromNode?.label ?? edge.from;
                          const toLabel = toNode?.label ?? edge.to;
                          const fromTone = getNodeMineralTone(fromNode?.node_type, isDark);
                          const toTone = getNodeMineralTone(toNode?.node_type, isDark);
                          const active = selectedEdgeId === edge.id;

                          return (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => {
                                syncFocusParam(null);
                                setSelectedEdgeId(edge.id);
                              }}
                              className={cn(
                                "w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors",
                                active ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-subtle)]",
                              )}
                            >
                              <div className="min-w-0 flex flex-wrap items-center gap-2 text-sm">
                                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                                  <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{ backgroundColor: fromTone.accent }}
                                  />
                                  {fromLabel}
                                </span>
                                <span className="text-[var(--ink-muted)] text-xs">
                                  {edge.directed ? "→" : "↔"}
                                </span>
                                <Badge variant="brand">{relationTypeLabel(edge.relationType)}</Badge>
                                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                                  <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{ backgroundColor: toTone.accent }}
                                  />
                                  {toLabel}
                                </span>
                              </div>
                              <div className="shrink-0">{statusBadge(edge.status)}</div>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </section>
                ) : null}

                {/* Saved Full Markdown Outline */}
                {detail.graph.markdown_outline ? (
                  <section className="space-y-3.5 pt-2">
                    <h2 className="reader-serif text-lg font-semibold text-[var(--ink-primary)]">
                      完整手稿大纲
                    </h2>
                    <div className="v2-paper-card rounded-2xl p-6 sm:p-8">
                      <MarkdownView content={detail.graph.markdown_outline} />
                    </div>
                  </section>
                ) : null}
              </article>
            </div>
            </ErrorBoundary>
          ) : null}
        </div>

        {/* Unified Floating Slide-Over Source & Detail Drawer */}
        {drawerOpen ? (
          <aside
            aria-label="原文抽屉与概念详情"
            className="v2-clue-source-drawer"
          >
            <ErrorBoundary
              variant="panel"
              title="原文抽屉渲染遇到异常"
              resetKey={activeGraphId}
              onClosePanel={() => {
                syncFocusParam(null);
                setSelectedEdgeId(null);
                setSourceSplitOpen(false);
                setForceInspectorOpen(false);
              }}
            >
            {/* Top Drawer Header with Seamless Switcher */}
            <div className="h-12 px-4 flex items-center justify-between gap-2 border-b border-[var(--border-default)] shrink-0">
              {detail?.graph.source_id && (selectedNode || selectedEdge) ? (
                <AnimatedTabs
                  nested
                  value={drawerTab}
                  onValueChange={setDrawerTab}
                  ariaLabel="切换抽屉视图"
                  items={[
                    { value: "source", label: "原文高亮" },
                    { value: "detail", label: selectedNode ? "线索详情" : "关系审核" },
                  ]}
                />
              ) : (
                <span className="reader-serif text-sm font-semibold text-[var(--ink-primary)] truncate">
                  {drawerTab === "source" && detail?.graph.source_id
                    ? cleanDisplayTitle(detail.graph.source_name, "原文高亮定位")
                    : selectedNode
                      ? "线索详情"
                      : "关系依据与审核"}
                </span>
              )}

              <button
                type="button"
                aria-label="收起抽屉回到全屏线索网"
                onClick={() => {
                  syncFocusParam(null);
                  setSelectedEdgeId(null);
                  setSourceSplitOpen(false);
                  setForceInspectorOpen(false);
                }}
                className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawerTab === "source" && detail?.graph.source_id ? (
              <>
                {/* Active Clue Context Strip inside Source Highlight Drawer */}
                {selectedNode || selectedEdge ? (
                  <div className="px-5 py-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] space-y-1 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                        {selectedNode
                          ? selectedNode.label
                          : selectedEdge
                            ? `${nodeById.get(selectedEdge.from)?.label ?? selectedEdge.from} → ${nodeById.get(selectedEdge.to)?.label ?? selectedEdge.to}`
                            : ""}
                      </span>
                      {!locatedPassage ? (
                        <span
                          data-highlight-scroll-state={highlightScrollState}
                          className="text-xs text-[var(--ink-muted)] shrink-0"
                        >
                          全文对照
                        </span>
                      ) : highlightScrollState === "verified" ? (
                        <span
                          data-highlight-scroll-state="verified"
                          className="text-xs font-medium text-[var(--ok)] shrink-0"
                        >
                          已高亮定位原文
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-highlight-scroll-state={highlightScrollState}
                          onClick={handleJumpToHighlight}
                          className="v2-pressable text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
                        >
                          跳到高亮段落
                        </button>
                      )}
                    </div>
                    {selectedNode && cleanKnowledgeNodePreview(selectedNode.note) ? (
                      <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                        {cleanKnowledgeNodePreview(selectedNode.note)}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {/* Borderless Paper Reading Body with Pulsing Clue Highlight */}
                <div ref={sourceDrawerScrollRef} className="flex-1 overflow-y-auto px-6 py-5">
                  {splitSourceLoading ? (
                    <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      正在定位原始文档段落…
                    </div>
                  ) : splitSourceContent?.version?.parsed_content ? (
                    locatedPassage ? (
                      <div ref={sourceDrawerContentRef} className="space-y-1">
                        {locatedPassage.before ? (
                          <MarkdownView
                            content={locatedPassage.before}
                            className="prose-compact text-sm opacity-75"
                          />
                        ) : null}
                        <div
                          ref={highlightBlockRef}
                          key={`hl-${selectedNodeId ?? selectedEdgeId ?? "src"}`}
                          className="v2-clue-highlight-block"
                        >
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--warn)] mb-1">
                            <Bookmark className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>线索对应原文段落</span>
                          </div>
                          <MarkdownView
                            content={locatedPassage.match}
                            className="prose-compact text-sm"
                          />
                        </div>
                        {locatedPassage.after ? (
                          <MarkdownView
                            content={locatedPassage.after}
                            className="prose-compact text-sm opacity-75"
                          />
                        ) : null}
                      </div>
                    ) : (
                      <MarkdownView
                        content={splitSourceContent.version.parsed_content}
                        className="prose-compact text-sm"
                      />
                    )
                  ) : (
                    <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
                      暂未读取到关联原文内容。
                    </p>
                  )}
                </div>

                {/* Tahoe Floating Reader Bottom Capsule */}
                <div className="px-4 py-3 flex items-center justify-center shrink-0">
                  <div
                    data-glass-container="true"
                    className="v2-glass-bar v2-reader-dark-capsule"
                  >
                    {clueDeepSourceLink ? (
                      <Link
                        to={clueDeepSourceLink}
                        className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors"
                      >
                        全屏精读
                      </Link>
                    ) : null}
                    {clueDeepSourceLink ? (
                      <>
                        <span className="opacity-30">|</span>
                        <button
                          type="button"
                          onClick={() => {
                            const label = cleanDisplayTitle(detail.graph.source_name, "原文对照");
                            void desktopBridge.window.openDetached(clueDeepSourceLink, label).then((ok) => {
                              pushToast(
                                ok
                                  ? { kind: "info", title: `已在独立窗口打开「${label}」` }
                                  : { kind: "error", title: `无法拆出独立窗口「${label}」` },
                              );
                            });
                          }}
                          className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors"
                        >
                          独立窗 ↗
                        </button>
                      </>
                    ) : null}
                    <span className="opacity-30">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        syncFocusParam(null);
                        setSelectedEdgeId(null);
                        setSourceSplitOpen(false);
                      }}
                      className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      回到全屏线索网
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {selectedNode && selectedNodeTone ? (
                  <>
                    <div className="space-y-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
                        style={{ backgroundColor: selectedNodeTone.softBg, color: selectedNodeTone.accent }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: selectedNodeTone.accent }}
                        />
                        {selectedNodeTone.label}
                      </span>
                      <h3 className="reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug">
                        {selectedNode.label}
                      </h3>
                    </div>

                    {selectedNode.note ? (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[var(--ink-muted)]">说明</p>
                        <MarkdownView
                          content={formatInspectorMarkdown(selectedNode.note)}
                          className="prose-compact text-sm"
                        />
                      </div>
                    ) : null}

                    {selectedNode.evidence ? (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[var(--ink-muted)]">原文依据</p>
                        <div className="p-3 rounded-r-xl bg-[var(--bg-subtle)] border-l-2 border-[var(--warm)]">
                          <MarkdownView
                            content={formatInspectorMarkdown(selectedNode.evidence)}
                            className="prose-compact"
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">相连线索</p>
                      {(() => {
                        const related = allEdges.filter(
                          (e) => e.from === selectedNode.id || e.to === selectedNode.id,
                        );
                        if (related.length === 0) {
                          return <p className="text-xs text-[var(--ink-muted)]">暂无相连的语义关系。</p>;
                        }
                        return (
                          <div className="space-y-1.5">
                            {related.map((e) => {
                              const otherId = e.from === selectedNode.id ? e.to : e.from;
                              const otherLabel = nodeById.get(otherId)?.label ?? otherId;
                              return (
                                <button
                                  key={e.id}
                                  type="button"
                                  onClick={() => {
                                    syncFocusParam(null);
                                    setSelectedEdgeId(e.id);
                                  }}
                                  className="w-full text-left px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2 transition-colors"
                                >
                                  <span className="truncate text-[var(--ink-primary)]">
                                    {relationTypeLabel(e.relationType)} · {otherLabel}
                                  </span>
                                  {statusBadge(e.status)}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="pt-2 border-t border-[var(--border-default)] space-y-2">
                      {clueDeepSourceLink ? (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setDrawerTab("source")}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            在抽屉中高亮原文
                          </button>
                          <Link
                            to={clueDeepSourceLink}
                            className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)]"
                          >
                            全屏阅读
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={
                            selectedNode.concept_id
                              ? `/galaxy?concept=${encodeURIComponent(selectedNode.concept_id)}`
                              : "/galaxy"
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                        >
                          <Network className="h-3 w-3" />
                          在星图中查看
                        </Link>
                        {detail?.graph.source_id ? (
                          <Link
                            to={`/sources?highlight=${encodeURIComponent(detail.graph.source_id)}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                          >
                            <BookOpen className="h-3 w-3" />
                            在书架中定位资料
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </>
                ) : selectedEdge ? (
                  <>
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="brand">{relationTypeLabel(selectedEdge.relationType)}</Badge>
                        {selectedEdge.mention
                          ? <Badge variant="neutral">仅供定位原文</Badge>
                          : statusBadge(selectedEdge.status)}
                      </div>
                      <div className="reader-serif text-base font-semibold text-[var(--ink-primary)] leading-snug flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEdgeId(null);
                            syncFocusParam(selectedEdge.from);
                          }}
                          className="text-left hover:text-[var(--accent)] transition-colors"
                        >
                          {nodeById.get(selectedEdge.from)?.label ?? selectedEdge.from}
                        </button>
                        <span className="text-[var(--ink-muted)] font-sans text-sm">
                          {selectedEdge.directed ? "→" : "↔"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEdgeId(null);
                            syncFocusParam(selectedEdge.to);
                          }}
                          className="text-left hover:text-[var(--accent)] transition-colors"
                        >
                          {nodeById.get(selectedEdge.to)?.label ?? selectedEdge.to}
                        </button>
                      </div>
                    </div>

                    {selectedEdge.evidence.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[var(--ink-muted)]">原文证据</p>
                        {selectedEdge.evidence.map((ev, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-r-xl bg-[var(--bg-subtle)] border-l-2 border-[var(--accent)]"
                          >
                            <MarkdownView
                              content={formatInspectorMarkdown(ev.quote)}
                              className="prose-compact"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--ink-muted)]">这条关系暂未附带原文引文。</p>
                    )}

                    {selectedEdge.auditReason ? (
                      <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] space-y-1">
                        <p className="font-semibold text-[var(--ink-primary)]">AI 复核参考</p>
                        <p className="leading-relaxed">{selectedEdge.auditReason}</p>
                      </div>
                    ) : null}

                    {selectedEdge.reviewable ? (
                      <div className="pt-4 border-t border-[var(--border-default)] space-y-2.5">
                        <p className="text-xs font-semibold text-[var(--ink-muted)]">人工审核</p>
                        <div className="grid grid-cols-3 gap-1.5">
                          <Button
                            size="sm"
                            variant={selectedEdge.status === "confirmed" ? "primary" : "outline"}
                            disabled={reviewBusy}
                            onClick={() => void handleReviewRelation(selectedEdge.id, "confirmed")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            确认
                          </Button>
                          <Button
                            size="sm"
                            variant={selectedEdge.status === "pending" ? "secondary" : "outline"}
                            disabled={reviewBusy}
                            onClick={() => void handleReviewRelation(selectedEdge.id, "pending")}
                          >
                            <Clock className="h-3.5 w-3.5" />
                            待审
                          </Button>
                          <Button
                            size="sm"
                            variant={selectedEdge.status === "rejected" ? "danger" : "outline"}
                            disabled={reviewBusy}
                            onClick={() => void handleReviewRelation(selectedEdge.id, "rejected")}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            拒绝
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            )}
            </ErrorBoundary>
          </aside>
        ) : null}
      </div>

      <ConceptAlignmentDrawer
        open={alignmentOpen}
        onOpenChange={setAlignmentOpen}
        graphId={activeGraphId ?? undefined}
      />

      {/* New Whiteboard Note Card Dialog */}
      <Dialog open={addCardOpen} onOpenChange={setAddCardOpen}>
        <DialogContent
          title="在线索白板新增随记卡片"
          description="创建后可直接拖拽布局，或从卡片边缘拉线连接到任意概念。"
        >
          <form onSubmit={handleCreateBoardCard} className="space-y-4">
            <div>
              <FieldLabel htmlFor="board-card-title">卡片标题</FieldLabel>
              <Input
                id="board-card-title"
                placeholder="例如：实验反例 / 核心假设 / 待验证问题"
                value={cardTitle}
                onChange={(e) => setCardTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div>
              <FieldLabel htmlFor="board-card-body">推演说明（支持 [[对象]] 与 #标签#）</FieldLabel>
              <Textarea
                id="board-card-body"
                rows={4}
                placeholder="写下你的批注、质疑或关键线索…"
                value={cardBody}
                onChange={(e) => setCardBody(e.target.value)}
              />
            </div>

            <div>
              <FieldLabel>强调色条</FieldLabel>
              <div className="flex items-center gap-2">
                {STAGE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`选择颜色 ${hex}`}
                    aria-pressed={cardColor === hex}
                    onClick={() => setCardColor(hex)}
                    className={cn(
                      "h-6 w-6 rounded-full transition-transform",
                      cardColor === hex && "ring-2 ring-offset-2 ring-[var(--accent)] scale-105",
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button variant="ghost" onClick={() => setAddCardOpen(false)}>
                取消
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={!cardTitle.trim() && !cardBody.trim()}
              >
                <Plus className="h-3.5 w-3.5" />
                固定到白板
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <MoveToTrashDialog
        type="graph"
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onMoved={leaveGraph}
      />
      </div>
    </TooltipProvider>
  );
}
