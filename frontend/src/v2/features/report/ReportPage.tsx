import { lazy, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  Clock,
  Download,
  Flame,
  GitBranch,
  ImageDown,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Stamp,
  Trash2,
} from "lucide-react";
import type { LibraryOverview, WeeklyReport } from "../../../types";
import {
  useAchievementsQuery,
  useGraphsQuery,
  useLibraryOverviewQuery,
  useSourcesQuery,
  useWeeklyReportQuery,
} from "../../api/queries";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  pickWatercolorPalette,
  WatercolorHeroWash,
  WatercolorSpotArt,
  WatercolorWashStrip,
} from "../../components/ui/WatercolorArt";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { EmptyState } from "../../components/ui/EmptyState";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { desktopBridge } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  errorMessage,
  extractSourceDisplayMeta,
  formatShortDate,
} from "../../lib/format";
import { buildKnowledgeHref } from "../../lib/navigation";
import type { RenderedPoster } from "../../lib/posterExport";
import { buildStudyHeatmap, toLocalDateKey } from "../../lib/studioLogic";
import { useUiStore, type ExLibrisEntry } from "../../stores/uiStore";
import "../../styles/report.css";

const LazyPosterPreviewDialog = lazy(() =>
  import("../../components/desktop/PosterPreviewDialog").then((m) => ({
    default: m.PosterPreviewDialog,
  })),
);

type DayRange = 7 | 5 | 3;

function formatNum(value?: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("zh-CN").format(value);
}

function buildMarkdownReport(
  report: WeeklyReport,
  range: DayRange,
  overview?: LibraryOverview,
  fallbackSourceCount = 0,
): string {
  const days = (report.activity ?? []).slice(-range);
  const lines = [
    `# 脉络知识库周报（截至 ${report.week_end || "今日"}）`,
    "",
    `- 近 7 天新增概念：${formatNum(report.new_concepts)}`,
    `- 近 7 天新增关系：${formatNum(report.new_links)}`,
    `- 知识概念总量：${formatNum(report.total_concepts)}`,
    `- 收录资料总量：${formatNum(overview?.sources ?? fallbackSourceCount)}`,
  ];
  if (overview) {
    lines.push(`- 独立随记与划线：${formatNum(overview.notes)} 条随记 · ${formatNum(overview.annotations)} 条划线`);
  }
  if (typeof report.learning_minutes === "number") lines.push(`- 专注研读时长：${report.learning_minutes} 分钟`);
  if (days.length > 0) {
    lines.push("", `## 近 ${range} 天活动`, "", "| 日期 | 新增概念 | 新增关系 |", "| --- | ---: | ---: |");
    for (const d of days) lines.push(`| ${d.date} | ${d.new_concepts} | ${d.new_links} |`);
  }
  if (report.active_domains.length > 0) {
    lines.push("", "## 活跃领域", "");
    for (const dom of report.active_domains) {
      lines.push(`- **${dom.name}**：${dom.concept_count ?? 0} 个概念`);
    }
  }
  return lines.join("\n");
}

function buildCsvReport(report: WeeklyReport, range: DayRange): string {
  const days = (report.activity ?? []).slice(-range);
  const header = "date,new_concepts,new_links,minutes";
  const rows = days.map(
    (d) => `${d.date},${d.new_concepts},${d.new_links},${d.minutes ?? ""}`,
  );
  return [header, ...rows].join("\n");
}

function buildWeeklyStory(report: WeeklyReport, streak: number): string {
  const parts: string[] = [];
  if (report.new_concepts > 0 || report.new_links > 0) {
    parts.push(
      `近 7 天你新增沉淀了 ${formatNum(report.new_concepts)} 个核心概念、建立了 ${formatNum(report.new_links)} 条知识连线`,
    );
  } else {
    parts.push(`你的个人资料与知识库已累计沉淀 ${formatNum(report.total_concepts)} 个概念`);
  }
  if (report.active_domains.length > 0) {
    parts.push(`最活跃的研究领域是「${report.active_domains[0].name}」`);
  }
  if (typeof report.learning_minutes === "number" && report.learning_minutes > 0) {
    parts.push(`累计专注研读 ${formatNum(report.learning_minutes)} 分钟`);
  }
  if (streak > 1) {
    parts.push(`已保持连续 ${streak} 天记录`);
  }
  return `${parts.join("，")}。`;
}

export default function ReportPage() {
  const location = useLocation();
  const { data: report, isLoading, isError, error, refetch, isFetching } = useWeeklyReportQuery();
  const { data: achievements = [] } = useAchievementsQuery();
  const { data: graphs = [] } = useGraphsQuery(false);
  const { data: sources = [] } = useSourcesQuery(false, 500);
  const { data: overview } = useLibraryOverviewQuery();
  const pushToast = useUiStore((s) => s.pushToast);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const exLibrisBySource = useUiStore((s) => s.exLibrisBySource);
  const updateExLibrisReflection = useUiStore((s) => s.updateExLibrisReflection);
  const removeExLibris = useUiStore((s) => s.removeExLibris);
  const seenMilestoneIds = useUiStore((s) => s.seenMilestoneIds);
  const markMilestonesSeen = useUiStore((s) => s.markMilestonesSeen);

  const [range, setRange] = useState<DayRange>(7);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [poppingDate, setPoppingDate] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<"auto" | "reading" | "knowledge">("auto");
  const [stampingId, setStampingId] = useState<string | null>(null);
  const stampTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const [exportingPoster, setExportingPoster] = useState(false);
  const [previewPoster, setPreviewPoster] = useState<RenderedPoster | null>(null);
  const [editingExId, setEditingExId] = useState<string | null>(null);
  const [editingExDraft, setEditingExDraft] = useState("");

  const sourceById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);

  const exLibrisList = useMemo(
    () =>
      Object.values(exLibrisBySource).sort((a, b) =>
        (b.stampedAt || "").localeCompare(a.stampedAt || ""),
      ),
    [exLibrisBySource],
  );

  // Scroll smoothly to Ex-Libris collection when landing via `/report#exlibris`
  useEffect(() => {
    if (location.hash === "#exlibris") {
      window.requestAnimationFrame(() => {
        document.getElementById("exlibris")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [location.hash, isLoading]);

  useEffect(() => {
    return () => {
      if (stampTimerRef.current !== null) {
        window.clearTimeout(stampTimerRef.current);
        stampTimerRef.current = null;
      }
      if (popTimerRef.current !== null) {
        window.clearTimeout(popTimerRef.current);
        popTimerRef.current = null;
      }
    };
  }, []);

  // Auto-trigger damped-spring stamp animation for newly unlocked milestones once.
  // Managed via ref so updating `seenMilestoneIds` never cancels the animation timer.
  useEffect(() => {
    const newlyUnlocked = achievements.filter(
      (a) => a.unlocked && !seenMilestoneIds.includes(a.id),
    );
    if (newlyUnlocked.length === 0) return;
    markMilestonesSeen(newlyUnlocked.map((a) => a.id));
    const first = newlyUnlocked[0];
    setStampingId(first.id);
    if (stampTimerRef.current !== null) {
      window.clearTimeout(stampTimerRef.current);
    }
    stampTimerRef.current = window.setTimeout(() => {
      setStampingId((cur) => (cur === first.id ? null : cur));
      stampTimerRef.current = null;
    }, 900);
    pushToast({
      kind: "success",
      title: `自动落印新里程碑：${newlyUnlocked.map((a) => a.name).join("、")}`,
      description: "已自动收藏至你的阶段里程碑藏书票。",
      timeoutMs: 5500,
    });
  }, [achievements, seenMilestoneIds, markMilestonesSeen, pushToast]);

  const handleStampReplay = (id: string) => {
    setStampingId(null);
    if (stampTimerRef.current !== null) {
      window.clearTimeout(stampTimerRef.current);
      stampTimerRef.current = null;
    }
    window.requestAnimationFrame(() => {
      setStampingId(id);
      stampTimerRef.current = window.setTimeout(() => {
        setStampingId((cur) => (cur === id ? null : cur));
        stampTimerRef.current = null;
      }, 720);
    });
  };

  const handleExlibrisTilt = (e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--tilt-y", `${((px - 0.5) * 10).toFixed(2)}deg`);
    el.style.setProperty("--tilt-x", `${((0.5 - py) * 10).toFixed(2)}deg`);
  };

  const resetExlibrisTilt = (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty("--tilt-x", "0deg");
    e.currentTarget.style.setProperty("--tilt-y", "0deg");
  };

  const handleExportPoster = async () => {
    if (!report || exportingPoster) return;
    setExportingPoster(true);
    try {
      const { renderWeeklyReportPoster } = await import("../../lib/posterExport");
      const rendered = await renderWeeklyReportPoster({
        weekEnd: report.week_end || new Date().toISOString().slice(0, 10),
        story: buildWeeklyStory(report, heatmap.streak),
        streak: heatmap.streak,
        kpis: [
          {
            label: "收录资料",
            value: formatNum(overview?.sources ?? sources.length),
            hint: overview
              ? `${formatNum(overview.notes)} 随记 · ${formatNum(overview.annotations)} 划线`
              : "个人资料库总量",
          },
          {
            label: "累计专注",
            value:
              typeof report.learning_minutes === "number"
                ? `${formatNum(report.learning_minutes)}m`
                : "—",
            hint: "阅读与整理计时",
          },
          { label: "本周新概念", value: formatNum(report.new_concepts), hint: "近 7 天写入" },
          { label: "本周新连线", value: formatNum(report.new_links), hint: "近 7 天建立" },
          { label: "知识总量", value: formatNum(report.total_concepts), hint: "全局概念快照" },
        ],
        heatmapCells: heatmap.cells.map((c) => ({ date: c.date, level: c.level })),
        activeDays: heatmap.activeDays,
        domains: report.active_domains.map((d) => ({
          name: d.name,
          count: d.concept_count ?? 0,
        })),
        achievements: achievements.map((a) => ({
          name: a.name,
          unlocked: a.unlocked,
          progressPct: Math.round((a.progress ?? 0) * 100),
        })),
        dark: resolvedTheme === "dark",
      });
      setPreviewPoster(rendered);
    } catch (err) {
      pushToast({ kind: "error", title: "海报生成失败", description: errorMessage(err) });
    } finally {
      setExportingPoster(false);
    }
  };

  const handleExportExLibrisPoster = async (entry: ExLibrisEntry) => {
    if (exportingPoster) return;
    setExportingPoster(true);
    try {
      const src = sourceById.get(entry.sourceId);
      const meta = src ? extractSourceDisplayMeta(src) : null;
      const { renderExLibrisCardPoster } = await import("../../lib/posterExport");
      const rendered = await renderExLibrisCardPoster({
        title: meta?.displayTitle || entry.title,
        reflection: entry.reflection,
        stampedAt: entry.stampedAt,
        annotationCount: entry.annotationCount,
        folderName: meta?.folderName || undefined,
        dark: resolvedTheme === "dark",
      });
      setPreviewPoster(rendered);
    } catch (err) {
      pushToast({ kind: "error", title: "藏书票生成失败", description: errorMessage(err) });
    } finally {
      setExportingPoster(false);
    }
  };

  const days = useMemo(() => (report?.activity ?? []).slice(-range), [report?.activity, range]);
  const enrichedDays = useMemo(() => {
    const importedByDay = new Map<string, number>();
    for (const s of sources) {
      const key = toLocalDateKey(s.captured_at);
      if (key) importedByDay.set(key, (importedByDay.get(key) ?? 0) + 1);
    }
    return days.map((d) => ({
      ...d,
      minutesValue: Number(d.minutes ?? 0),
      importedSources: importedByDay.get(toLocalDateKey(d.date) || d.date) ?? 0,
    }));
  }, [days, sources]);

  const resolvedChartMode: "reading" | "knowledge" = useMemo(() => {
    if (chartMode !== "auto") return chartMode;
    const hasKnowledge = enrichedDays.some((d) => d.new_concepts > 0 || d.new_links > 0);
    return hasKnowledge ? "knowledge" : "reading";
  }, [chartMode, enrichedDays]);

  const heatmap = useMemo(() => {
    const counts = new Map<string, number>();
    const bump = (iso: string | null | undefined, amount = 1) => {
      if (!iso || amount <= 0) return;
      const day = toLocalDateKey(iso);
      if (!day) return;
      counts.set(day, (counts.get(day) ?? 0) + amount);
    };
    for (const d of report?.activity ?? []) {
      const score =
        (d.new_concepts ?? 0) +
        (d.new_links ?? 0) +
        (d.minutes && d.minutes > 0 ? 1 : 0);
      bump(d.date, score);
    }
    for (const g of graphs) bump(g.created_at, 2);
    for (const s of sources) bump(s.captured_at, 1);

    return buildStudyHeatmap(counts, new Date(), 91);
  }, [report?.activity, graphs, sources]);

  const focusedDate = selectedDate ?? heatmap.latestActiveDate;
  const todayDateKey = useMemo(() => toLocalDateKey(new Date().toISOString()) || "", []);

  const heatmapMeta = useMemo(() => {
    const colCount = Math.max(13, Math.ceil(heatmap.cells.length / 7));
    const cellByDate = new Map(heatmap.cells.map((c) => [c.date, c]));
    const activeCells = heatmap.cells.filter((c) => c.count > 0);
    let peakCell: (typeof heatmap.cells)[number] | null = null;
    for (const c of activeCells) {
      if (!peakCell || c.count > peakCell.count) peakCell = c;
    }
    const monthLabels: string[] = [];
    let lastMonth = "";
    for (let col = 0; col < colCount; col += 1) {
      const firstCell = heatmap.cells[col * 7];
      if (!firstCell) {
        monthLabels.push("");
        continue;
      }
      const m = firstCell.date.slice(5, 7);
      if (m && m !== lastMonth) {
        lastMonth = m;
        monthLabels.push(`${Number(m)}月`);
      } else {
        monthLabels.push("");
      }
    }
    const weekdayNames = ["日", "一", "二", "三", "四", "五", "六"];
    const rowWeekdays = Array.from({ length: 7 }, (_, rowIdx) => {
      const sample = heatmap.cells[rowIdx];
      if (!sample || rowIdx % 2 !== 0) return "";
      const dt = new Date(`${sample.date}T00:00:00`);
      return Number.isNaN(dt.getTime()) ? "" : weekdayNames[dt.getDay()];
    });
    return {
      colCount,
      cellByDate,
      activeCells,
      peakDate: peakCell?.date ?? null,
      monthLabels,
      rowWeekdays,
    };
  }, [heatmap.cells]);

  const triggerCellPop = (dateKey: string) => {
    setSelectedDate(dateKey);
    setPoppingDate(dateKey);
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
    }
    popTimerRef.current = window.setTimeout(() => {
      setPoppingDate((cur) => (cur === dateKey ? null : cur));
      popTimerRef.current = null;
    }, 360);
  };

  const handleWanderRandomDay = () => {
    const pool = heatmapMeta.activeCells;
    if (pool.length === 0) return;
    const candidates = pool.length > 1 ? pool.filter((c) => c.date !== focusedDate) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
    if (pick) triggerCellPop(pick.date);
  };

  const previewDate = hoveredDate ?? focusedDate;
  const previewMood = useMemo(() => {
    if (!previewDate) return null;
    const cell = heatmapMeta.cellByDate.get(previewDate);
    const level = cell?.level ?? 0;
    const count = cell?.count ?? 0;
    const isPeak = heatmapMeta.peakDate !== null && heatmapMeta.peakDate === previewDate;
    const moodMap = [
      { emoji: "🌙", label: "静谧蓄力", hint: "留白休息日" },
      { emoji: "🌱", label: "悄然萌芽", hint: "轻度收录或阅读" },
      { emoji: "📘", label: "稳步沉淀", hint: "持续推进知识脉络" },
      { emoji: "🔥", label: "深度心流", hint: "高密度研读与输出" },
      { emoji: "✨", label: "灵感爆发", hint: "超级高产知识日" },
    ];
    const mood = moodMap[Math.min(4, Math.max(0, level))];
    return { date: previewDate, count, isPeak, ...mood };
  }, [previewDate, heatmapMeta]);

  const dayFootprint = useMemo(() => {
    if (!focusedDate) return null;
    const activityRow =
      (report?.activity ?? []).find((d) => toLocalDateKey(d.date) === focusedDate) ?? null;
    const daySources = sources.filter((s) => toLocalDateKey(s.captured_at) === focusedDate);
    const dayGraphs = graphs.filter((g) => toLocalDateKey(g.created_at) === focusedDate);
    const cellCount = heatmap.cells.find((c) => c.date === focusedDate)?.count ?? 0;
    return { date: focusedDate, activityRow, daySources, dayGraphs, cellCount };
  }, [focusedDate, report?.activity, sources, graphs, heatmap.cells]);

  const handleExportText = async (format: "md" | "csv" | "json") => {
    if (!report) return;
    const stamp = report.week_end || new Date().toISOString().slice(0, 10);
    let blob: Blob;
    let defaultFilename: string;
    let filterName: string;
    if (format === "md") {
      blob = new Blob([buildMarkdownReport(report, range, overview, sources.length)], {
        type: "text/markdown;charset=utf-8",
      });
      defaultFilename = `knownexus-report-${stamp}.md`;
      filterName = "Markdown 报告";
    } else if (format === "csv") {
      blob = new Blob([buildCsvReport(report, range)], { type: "text/csv;charset=utf-8" });
      defaultFilename = `knownexus-activity-${stamp}.csv`;
      filterName = "CSV 表格";
    } else {
      blob = new Blob([JSON.stringify(report, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      defaultFilename = `knownexus-report-${stamp}.json`;
      filterName = "JSON 原始数据";
    }
    try {
      const res = await desktopBridge.fs.saveExportFile({
        defaultFilename,
        filterName,
        extensions: [format],
        blob,
      });
      if (res.cancelled) return;
      if (res.path) {
        pushToast({
          kind: "success",
          title: `已导出 ${format.toUpperCase()} 知识统计报告`,
          description: res.path,
          timeoutMs: 8000,
          action: {
            label: "打开文件夹",
            onClick: () => void desktopBridge.fs.revealInFileManager(res.path!),
          },
        });
      } else {
        pushToast({
          kind: "success",
          title: `已导出 ${format.toUpperCase()} 知识统计报告`,
          description: `已保存至浏览器默认下载目录：${res.filename}`,
          timeoutMs: 6000,
        });
      }
    } catch (err) {
      pushToast({ kind: "error", title: "导出失败", description: errorMessage(err) });
    }
  };

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full min-h-0">
        {/* Unified Desktop Page Header */}
        <DesktopPageHeader
          title="统计与导出"
          subtitle={report?.week_end ? `截至 ${report.week_end}` : undefined}
          backTo="/"
          center={
            <AnimatedTabs
              value={String(range)}
              onValueChange={(val) => setRange(Number(val) as DayRange)}
              ariaLabel="切换统计天数范围"
              items={[
                { value: "7", label: "近 7 天" },
                { value: "5", label: "近 5 天" },
                { value: "3", label: "近 3 天" },
              ]}
            />
          }
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" disabled={!report}>
                    <Download className="h-3.5 w-3.5" />
                    导出
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void handleExportPoster()} disabled={exportingPoster}>
                    预览并导出水彩周报海报 (.png)
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleExportText("md")}>
                    导出 Markdown (.md)
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleExportText("csv")}>
                    导出活动明细 (.csv)
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleExportText("json")}>
                    导出原始数据 (.json)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <SimpleTooltip label="刷新周报" side="bottom">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="刷新周报"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
                </Button>
              </SimpleTooltip>
            </>
          }
        />

      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 sm:py-8">
        {isLoading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            正在汇总知识库统计…
          </div>
        ) : isError || !report ? (
          <EmptyState
            icon={<AlertCircle className="h-5 w-5 text-[var(--danger)]" />}
            title="暂时无法读取统计报告"
            description={errorMessage(error, "请确认本地后端服务正在运行。")}
            action={
              <Button size="sm" onClick={() => void refetch()}>
                重试
              </Button>
            }
          />
        ) : (
          <div style={{ maxWidth: 1440 }} className="mx-auto space-y-5">
            {/* Editorial Weekly Magazine Masthead with Delicate Watercolor Wash */}
            <section className="relative overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-7 space-y-5 shadow-xs">
              <div className="absolute inset-0 pointer-events-none">
                <WatercolorHeroWash tone="report" />
              </div>
              <div className="relative z-10 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                    <CalendarDays className="h-3.5 w-3.5" />
                    本周知识沉淀
                  </span>
                  {heatmap.streak > 0 ? (
                    <Badge variant="warm" className="tabular-nums">
                      <Flame className="h-3 w-3" />
                      连续记录 {heatmap.streak} 天
                    </Badge>
                  ) : null}
                </div>

                <h2 className="reader-serif text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug max-w-4xl">
                  {buildWeeklyStory(report, heatmap.streak)}
                </h2>

                <div className="v2-report-kpis pt-4 border-t border-[var(--border-default)]">
                  {[
                    {
                      label: "收录资料",
                      value: formatNum(overview?.sources ?? sources.length),
                      hint: overview
                        ? `${formatNum(overview.notes)} 随记 · ${formatNum(overview.annotations)} 划线`
                        : "个人资料库总量",
                    },
                    {
                      label: "累计专注",
                      value:
                        typeof report.learning_minutes === "number"
                          ? `${formatNum(report.learning_minutes)}m`
                          : "—",
                      hint: "阅读与整理计时",
                    },
                    { label: "本周新概念", value: formatNum(report.new_concepts), hint: "近 7 天写入" },
                    { label: "本周新连线", value: formatNum(report.new_links), hint: "近 7 天建立" },
                    { label: "知识总量", value: formatNum(report.total_concepts), hint: "全局概念快照" },
                  ].map((kpi) => (
                    <div key={kpi.label} className="space-y-1">
                      <p className="text-xs text-[var(--ink-secondary)]">{kpi.label}</p>
                      <p className="reader-serif text-2xl font-semibold text-[var(--ink-primary)] tabular-nums leading-none">
                        {kpi.value}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] tabular-nums">{kpi.hint}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Adaptive 2-Column Bento Row: 90-Day Time Capsule + Multi-Metric Activity Chart */}
            <div className="v2-report-bento">
              {/* Interactive 90-Day Footprint Heatmap */}
              <section className="v2-report-bento-main v2-section-group p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">
                      近 90 天时间胶囊
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      点击任意一天的小方块，回看当日导入的资料、专注时长与生成的知识脉络
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
                    {heatmap.streak > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] font-medium">
                        <Flame className="h-3 w-3" />
                        连续 {heatmap.streak} 天
                      </span>
                    ) : null}
                    {heatmapMeta.activeCells.length > 1 ? (
                      <button
                        type="button"
                        onClick={handleWanderRandomDay}
                        title="随机抽选一个有学习足迹的日子重温"
                        className="v2-pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                      >
                        <Sparkles className="h-3 w-3" />
                        随机漫游
                      </button>
                    ) : null}
                    <span>活跃 {heatmap.activeDays} / 91 天</span>
                    <div className="hidden sm:flex items-center gap-1">
                      <span>少</span>
                      {[0, 1, 2, 3, 4].map((lv) => (
                        <span
                          key={lv}
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{
                            backgroundColor:
                              lv === 0
                                ? "var(--bg-surface)"
                                : lv === 1
                                  ? "color-mix(in srgb, var(--accent) 26%, var(--bg-surface))"
                                  : lv === 2
                                    ? "color-mix(in srgb, var(--accent) 50%, var(--bg-surface))"
                                    : lv === 3
                                      ? "color-mix(in srgb, var(--accent) 76%, var(--bg-surface))"
                                      : "var(--accent)",
                          }}
                        />
                      ))}
                      <span>多</span>
                    </div>
                  </div>
                </div>

                {/* Responsive full-width 13-week x 7-day capsule grid (padded & overflow-y hidden to eliminate hover scrollbar jitter) */}
                <div className="v2-heatmap-scroll" onMouseLeave={() => setHoveredDate(null)}>
                  <div className="v2-heatmap-frame">
                    <div
                      className="v2-heatmap-months"
                      style={{
                        gridTemplateColumns: `repeat(${heatmapMeta.colCount}, minmax(14px, 1fr))`,
                      }}
                    >
                      {heatmapMeta.monthLabels.map((lbl, idx) => (
                        <span key={idx} className="truncate">
                          {lbl}
                        </span>
                      ))}
                    </div>
                    <div className="v2-heatmap-weekdays" aria-hidden="true">
                      {heatmapMeta.rowWeekdays.map((wd, idx) => (
                        <span key={idx}>{wd}</span>
                      ))}
                    </div>
                    <div
                      className="grid gap-1.5"
                      style={{
                        gridTemplateRows: "repeat(7, minmax(14px, 1fr))",
                        gridTemplateColumns: `repeat(${heatmapMeta.colCount}, minmax(14px, 1fr))`,
                        gridAutoFlow: "column",
                      }}
                    >
                      {heatmap.cells.map((cell) => {
                        const active = focusedDate === cell.date;
                        const isPeak = heatmapMeta.peakDate === cell.date && cell.count > 0;
                        const isToday = todayDateKey === cell.date;
                        return (
                          <button
                            key={cell.date}
                            type="button"
                            data-active={active ? "true" : "false"}
                            data-peak={isPeak ? "true" : "false"}
                            data-today={isToday ? "true" : "false"}
                            data-pop={poppingDate === cell.date ? "true" : "false"}
                            aria-pressed={active}
                            aria-label={`${cell.date}，${cell.count} 项记录`}
                            title={`${cell.date} · ${cell.count > 0 ? `${cell.count} 项学习记录${isPeak ? " · 90天高光日" : ""}` : "无记录"}`}
                            onMouseEnter={() => setHoveredDate(cell.date)}
                            onFocus={() => setHoveredDate(cell.date)}
                            onClick={() => triggerCellPop(cell.date)}
                            className="v2-report-cell"
                            style={{
                              backgroundColor:
                                cell.level === 0
                                  ? "var(--bg-surface)"
                                  : cell.level === 1
                                    ? "color-mix(in srgb, var(--accent) 26%, var(--bg-surface))"
                                    : cell.level === 2
                                      ? "color-mix(in srgb, var(--accent) 50%, var(--bg-surface))"
                                      : cell.level === 3
                                        ? "color-mix(in srgb, var(--accent) 76%, var(--bg-surface))"
                                        : "var(--accent)",
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Hover / Focus Mood Bar (fixed height, zero layout shift) */}
                {previewMood ? (
                  <div className="v2-heatmap-mood-bar">
                    <div className="flex items-center gap-2 min-w-0">
                      <span aria-hidden="true">{previewMood.emoji}</span>
                      <span className="font-medium text-[var(--ink-primary)] shrink-0">
                        {previewMood.label}
                      </span>
                      <span className="text-[var(--ink-muted)] truncate">
                        {previewMood.date} · {previewMood.count > 0 ? `${previewMood.count} 项学习足迹` : previewMood.hint}
                      </span>
                    </div>
                    {previewMood.isPeak ? (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] font-medium shrink-0">
                        ★ 90天高光日
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)] shrink-0 hidden sm:inline">
                        {hoveredDate ? "点击锁定查看" : "悬停方格探索"}
                      </span>
                    )}
                  </div>
                ) : null}

                {/* Selected Day Footprint Detail */}
                {dayFootprint ? (
                  <div className="pt-3.5 border-t border-[var(--border-default)] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink-primary)] tabular-nums">
                        {dayFootprint.date} · 当日知识足迹
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)] tabular-nums">
                        {dayFootprint.daySources.length > 0 ? (
                          <>
                            <span>收录资料 {dayFootprint.daySources.length}</span>
                            <span>·</span>
                          </>
                        ) : null}
                        {dayFootprint.activityRow ? (
                          <>
                            <span>新增概念 {dayFootprint.activityRow.new_concepts}</span>
                            <span>·</span>
                            <span>新增关系 {dayFootprint.activityRow.new_links}</span>
                            {dayFootprint.activityRow.minutes ? (
                              <>
                                <span>·</span>
                                <span>研读 {dayFootprint.activityRow.minutes} 分钟</span>
                              </>
                            ) : null}
                          </>
                        ) : (
                          <span>{dayFootprint.cellCount > 0 ? `共 ${dayFootprint.cellCount} 项活动` : "这一天在休息，没有记录"}</span>
                        )}
                      </div>
                    </div>

                    {dayFootprint.daySources.length > 0 || dayFootprint.dayGraphs.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {dayFootprint.daySources.slice(0, 8).map((src) => (
                          <Link
                            key={src.id}
                            to={
                              src.latest_version_id
                                ? `/sources/${encodeURIComponent(src.id)}?version_id=${encodeURIComponent(src.latest_version_id)}`
                                : `/sources/${encodeURIComponent(src.id)}`
                            }
                            className="v2-pressable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors"
                          >
                            <BookOpen className="h-3 w-3 text-[var(--warm)]" />
                            <span className="v2-report-chip-label">{cleanDisplayTitle(src.title || src.source_name)}</span>
                          </Link>
                        ))}
                        {dayFootprint.daySources.length > 8 ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[var(--bg-surface)] text-xs text-[var(--ink-muted)] tabular-nums">
                            +{dayFootprint.daySources.length - 8} 份
                          </span>
                        ) : null}
                        {dayFootprint.dayGraphs.map((g) => (
                          <Link
                            key={g.id}
                            to={buildKnowledgeHref({ graph: g.id })}
                            className="v2-pressable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors"
                          >
                            <GitBranch className="h-3 w-3 text-[var(--accent)]" />
                            <span className="v2-report-chip-label">{cleanDisplayTitle(g.title)}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>

              {/* Multi-Metric Activity Chart */}
              <section className="v2-report-bento-side v2-section-group p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)] tabular-nums">
                      {resolvedChartMode === "reading"
                        ? `每日研读与收录（近 ${range} 天）`
                        : `每日知识生长（近 ${range} 天）`}
                    </h2>
                    <div className="mt-1 flex items-center gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
                      {typeof report.learning_minutes === "number" ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          累计专注 {formatNum(report.learning_minutes)} 分钟
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs">
                    <button
                      type="button"
                      onClick={() => setChartMode("reading")}
                      className={cn(
                        "px-2 py-1 rounded-md transition-colors",
                        resolvedChartMode === "reading"
                          ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      研读与收录
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode("knowledge")}
                      className={cn(
                        "px-2 py-1 rounded-md transition-colors",
                        resolvedChartMode === "knowledge"
                          ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      概念与连线
                    </button>
                  </div>
                </div>

                {enrichedDays.length > 0 ? (
                  <ActivityBarChart days={enrichedDays} mode={resolvedChartMode} />
                ) : (
                  <div className="py-10 text-center text-sm text-[var(--ink-muted)] flex flex-col items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    <span className="tabular-nums">近 {range} 天暂无活动记录</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-4 text-xs text-[var(--ink-secondary)]">
                  {resolvedChartMode === "reading" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-[var(--accent)]" />
                        专注时长（分钟）
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-[var(--ok)]" />
                        新收录资料
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-[var(--accent)]" />
                        新增概念
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-[var(--warm)]" />
                        新增关系
                      </span>
                    </>
                  )}
                </div>
              </section>
            </div>

            {/* Adaptive 3-Column Bottom Row: Domains + Recent Boards + Milestones */}
            <div className="v2-report-bottom">
              {/* Active Domains */}
              <section className="v2-section-group p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">活跃领域版图</h2>
                  <Link to="/galaxy" className="text-xs font-medium text-[var(--accent)] hover:underline">
                    前往星图 →
                  </Link>
                </div>

                {report.active_domains.length === 0 ? (
                  <div className="py-6 flex flex-col items-center text-center gap-2">
                    <WatercolorSpotArt kind="compass" className="w-20 h-16" />
                    <p className="text-xs text-[var(--ink-muted)]">生成知识脉络后，将自动汇聚你的学科版图</p>
                  </div>
                ) : (
                  <ul className="space-y-3.5">
                    {(() => {
                      const maxCount = Math.max(
                        1,
                        ...report.active_domains.map((d) => d.concept_count ?? 0),
                      );
                      return report.active_domains.map((dom) => {
                        const count = dom.concept_count ?? 0;
                        const widthPct = Math.max(4, Math.round((count / maxCount) * 100));
                        return (
                          <li key={dom.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-[var(--ink-primary)] truncate">{dom.name}</span>
                              <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                                {formatNum(count)} 个概念
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--accent)]"
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                          </li>
                        );
                      });
                    })()}
                  </ul>
                )}
              </section>

              {/* Recent Knowledge Boards */}
              <section className="v2-section-group p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">近期沉淀白板</h2>
                  <Link to="/knowledge" className="text-xs font-medium text-[var(--accent)] hover:underline">
                    全部白板 →
                  </Link>
                </div>
                {graphs.length === 0 ? (
                  <div className="py-6 flex flex-col items-center text-center gap-2">
                    <WatercolorSpotArt kind="books" className="w-20 h-16" />
                    <p className="text-xs text-[var(--ink-muted)] leading-relaxed max-w-xs">
                      导入资料并生成知识脉络后，这里会汇总你近期整理的线索白板。
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--border-default)]">
                    {graphs.slice(0, 6).map((g) => (
                      <li key={g.id} className="py-2.5 flex items-center justify-between gap-2">
                        <Link
                          to={buildKnowledgeHref({ graph: g.id })}
                          className="text-sm font-medium text-[var(--ink-primary)] hover:text-[var(--accent)] truncate"
                        >
                          {cleanDisplayTitle(g.title)}
                        </Link>
                        <span className="text-xs tabular-nums text-[var(--ink-muted)] shrink-0">
                          {formatShortDate(g.updated_at || g.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Ex-Libris Stamp Achievements */}
              {achievements.length > 0 ? (
                <section className="v2-report-milestones v2-section-group p-5 sm:p-6 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-[var(--warm)]" />
                      <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">阶段里程碑</h2>
                    </div>
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                      已达成 {achievements.filter((a) => a.unlocked).length} / {achievements.length}
                    </span>
                  </div>
                  <div className="v2-report-milestone-grid">
                    {achievements.map((ach) => {
                      const pct = Math.round((ach.progress ?? 0) * 100);
                      const isStamping = stampingId === ach.id;
                      return (
                        <button
                          key={ach.id}
                          type="button"
                          data-unlocked={ach.unlocked ? "true" : "false"}
                          onPointerMove={handleExlibrisTilt}
                          onPointerLeave={resetExlibrisTilt}
                          onClick={() => {
                            if (ach.unlocked) handleStampReplay(ach.id);
                          }}
                          title={ach.unlocked ? "点击重播藏书票落印动效" : `完成进度 ${pct}%`}
                          className="v2-exlibris-card text-left flex items-center justify-between gap-2.5 w-full"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "h-8 w-8 rounded-full inline-flex items-center justify-center shrink-0",
                                ach.unlocked
                                  ? "bg-[var(--warm)] text-[var(--accent-ink)]"
                                  : "bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
                              )}
                            >
                              <Stamp className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                                {ach.name}
                              </p>
                              <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                                {ach.unlocked ? "藏书票已收藏 · 点击重印" : `进度 ${pct}%`}
                              </p>
                              {!ach.unlocked ? (
                                <div className="mt-1 h-1 w-24 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[var(--warm)]"
                                    style={{ width: `${Math.max(4, pct)}%` }}
                                  />
                                </div>
                              ) : null}
                            </div>
                          </div>
                          {ach.unlocked ? (
                            <span
                              data-stamping={isStamping ? "true" : "false"}
                              className="v2-exlibris-seal shrink-0"
                            >
                              {isStamping ? <span className="v2-exlibris-bloom" aria-hidden="true" /> : null}
                              已落印
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}
            </div>
            {/* Collected Reading Ex-Libris Album (Real Stamped Books + Reflections + PNG Export) */}
            <section id="exlibris" className="v2-section-group p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Stamp className="h-4 w-4 text-[var(--warm)]" />
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">
                    我的藏书票印册
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-xs text-[var(--ink-muted)] tabular-nums">
                    已收藏 {exLibrisList.length} 枚
                  </span>
                </div>
                <span className="text-xs text-[var(--ink-muted)]">
                  在阅读器精读至文末自动落印 · 支持记录读后感与导出实体藏书票 PNG
                </span>
              </div>

              {exLibrisList.length === 0 ? (
                <div className="py-7 px-4 rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col items-center text-center gap-2.5">
                  <span className="h-10 w-10 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] inline-flex items-center justify-center">
                    <Stamp className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">印册还空着，等你盖下第一枚藏书票</p>
                  <p className="text-xs text-[var(--ink-muted)] max-w-md leading-relaxed">
                    阅读任意资料滚动到文末时会自动触发「已读落印」并弹出读后感卡片，你也可以随时在阅读器顶栏手动落印；已落印资料会在资料库书架中高亮标记并归入此处。
                  </p>
                  <Link
                    to="/sources"
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    去资料库挑一篇精读
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {exLibrisList.map((entry) => {
                    const src = sourceById.get(entry.sourceId);
                    const meta = src ? extractSourceDisplayMeta(src) : null;
                    const displayTitle = meta?.displayTitle || entry.title;
                    const wc = pickWatercolorPalette(entry.sourceId);
                    const isEditing = editingExId === entry.sourceId;

                    return (
                      <article
                        key={entry.sourceId}
                        onPointerMove={handleExlibrisTilt}
                        onPointerLeave={resetExlibrisTilt}
                        data-unlocked="true"
                        className="v2-exlibris-card relative overflow-hidden p-0 flex flex-col justify-between"
                      >
                        <div className="relative h-14 overflow-hidden border-b border-[var(--border-default)]">
                          <WatercolorWashStrip
                            palette={wc}
                            variant={(entry.paletteIndex ?? 0) % 4}
                            className="v2-wc-strip"
                          />
                          <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[10px] font-mono tracking-wider text-[var(--ink-secondary)]">
                              EX LIBRIS · {formatShortDate(entry.stampedAt)}
                            </span>
                            <span className="v2-exlibris-seal">已落印</span>
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <Link
                              to={`/sources/${encodeURIComponent(entry.sourceId)}`}
                              className="reader-serif text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] line-clamp-2 transition-colors"
                            >
                              《{displayTitle}》
                            </Link>
                            {meta?.folderName ? (
                              <p className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                                {meta.folderName}/{meta.fileName}
                              </p>
                            ) : null}

                            {isEditing ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  updateExLibrisReflection(entry.sourceId, editingExDraft);
                                  setEditingExId(null);
                                  pushToast({ kind: "success", title: "已更新藏书票读后感" });
                                }}
                                className="pt-1 space-y-1.5"
                              >
                                <input
                                  autoFocus
                                  value={editingExDraft}
                                  onChange={(e) => setEditingExDraft(e.target.value)}
                                  maxLength={140}
                                  placeholder="写下一句读后感或核心结论…"
                                  className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--accent)] text-xs text-[var(--ink-primary)] focus:outline-none"
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingExId(null)}
                                    className="px-2 h-6 rounded text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                  >
                                    取消
                                  </button>
                                  <button
                                    type="submit"
                                    className="px-2.5 h-6 rounded bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium"
                                  >
                                    保存
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <p className="pt-1 text-xs text-[var(--ink-secondary)] leading-relaxed italic line-clamp-3">
                                {entry.reflection
                                  ? `“${entry.reflection}”`
                                  : "尚未写读后感，点击下方「写感言」即可印在此藏书票上。"}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingExId(entry.sourceId);
                                  setEditingExDraft(entry.reflection || "");
                                }}
                                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                              >
                                <Pencil className="h-3 w-3" />
                                {entry.reflection ? "改感言" : "写感言"}
                              </button>
                              <button
                                type="button"
                                disabled={exportingPoster}
                                onClick={() => void handleExportExLibrisPoster(entry)}
                                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors"
                              >
                                <ImageDown className="h-3 w-3" />
                                导出藏书票 PNG
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label="移除该藏书票"
                              onClick={() => {
                                removeExLibris(entry.sourceId);
                                pushToast({ kind: "info", title: `已从印册移除《${displayTitle}》` });
                              }}
                              className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
      </div>

      {previewPoster ? (
        <Suspense fallback={null}>
          <LazyPosterPreviewDialog
            poster={previewPoster}
            onClose={() => setPreviewPoster(null)}
          />
        </Suspense>
      ) : null}
    </TooltipProvider>
  );
}

function ActivityBarChart({
  days,
  mode,
}: {
  days: Array<
    NonNullable<WeeklyReport["activity"]>[number] & {
      minutesValue: number;
      importedSources: number;
    }
  >;
  mode: "reading" | "knowledge";
}) {
  const width = 540;
  const height = 220;
  const pad = { top: 20, right: 16, bottom: 30, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const seriesA = days.map((d) => (mode === "reading" ? d.minutesValue : d.new_concepts));
  const seriesB = days.map((d) => (mode === "reading" ? d.importedSources : d.new_links));
  const rawMax = Math.max(4, ...seriesA, ...seriesB);
  const maxVal = Math.ceil(rawMax);
  const yTicks = [0, Math.ceil(maxVal / 2), maxVal];
  const slotW = plotW / Math.max(1, days.length);
  const barW = Math.min(20, slotW * 0.28);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="v2-report-chart"
      role="img"
      aria-label={mode === "reading" ? "每日专注研读与资料收录柱状图" : "每日新增概念与关系柱状图"}
    >
      {yTicks.map((tick) => {
        const y = pad.top + plotH - (tick / maxVal) * plotH;
        return (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="var(--border-default)" strokeDasharray="3 3" />
            <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--ink-muted)">
              {tick}
            </text>
          </g>
        );
      })}

      {days.map((day, idx) => {
        const valA = seriesA[idx];
        const valB = seriesB[idx];
        const cx = pad.left + slotW * idx + slotW / 2;
        const h1 = valA > 0 ? Math.max(4, (valA / maxVal) * plotH) : 0;
        const h2 = valB > 0 ? Math.max(4, (valB / maxVal) * plotH) : 0;
        const base = pad.top + plotH;
        return (
          <g key={day.date}>
            {h1 > 0 ? (
              <rect x={cx - barW - 2} y={base - h1} width={barW} height={h1} rx={5} fill="var(--accent)">
                <title>
                  {mode === "reading"
                    ? `${day.date} · 专注研读 ${valA} 分钟`
                    : `${day.date} · 新增概念 ${valA}`}
                </title>
              </rect>
            ) : null}
            {h2 > 0 ? (
              <rect
                x={cx + 2}
                y={base - h2}
                width={barW}
                height={h2}
                rx={5}
                fill={mode === "reading" ? "var(--ok)" : "var(--warm)"}
              >
                <title>
                  {mode === "reading"
                    ? `${day.date} · 新收录资料 ${valB} 份`
                    : `${day.date} · 新增关系 ${valB}`}
                </title>
              </rect>
            ) : null}
            <text x={cx} y={height - 10} textAnchor="middle" fontSize="11" fill="var(--ink-muted)">
              {day.date.length >= 10 ? day.date.slice(5) : day.date}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
