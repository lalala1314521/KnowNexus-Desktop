import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  Loader2,
  RefreshCw,
  Stamp,
} from "lucide-react";
import { api } from "../../../api";
import type { WeeklyReport } from "../../../types";
import {
  useAchievementsQuery,
  useGraphsQuery,
  useSourcesQuery,
  useWeeklyReportQuery,
} from "../../api/queries";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { EmptyState } from "../../components/ui/EmptyState";
import { cn } from "../../lib/cn";
import { isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { cleanDisplayTitle, errorMessage, masteryLabel } from "../../lib/format";
import { buildStudyHeatmap, toLocalDateKey } from "../../lib/studioLogic";
import { useUiStore } from "../../stores/uiStore";

type DayRange = 7 | 5 | 3;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function formatNum(value?: number | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("zh-CN").format(value);
}

function buildMarkdownReport(report: WeeklyReport, range: DayRange): string {
  const days = (report.activity ?? []).slice(-range);
  const lines = [
    `# 脉络学习纪念周报（截至 ${report.week_end || "今日"}）`,
    "",
    `- 近 7 天新增概念：${formatNum(report.new_concepts)}`,
    `- 近 7 天新增关系：${formatNum(report.new_links)}`,
    `- 知识概念总量：${formatNum(report.total_concepts)}`,
    `- 当前待复习项：${formatNum(report.next_week_review_pressure)}`,
  ];
  if (typeof report.review_events === "number") lines.push(`- 复习事件：${report.review_events} 次`);
  if (typeof report.learning_minutes === "number") lines.push(`- 学习时长：${report.learning_minutes} 分钟`);
  if (days.length > 0) {
    lines.push("", `## 近 ${range} 天活动`, "", "| 日期 | 新增概念 | 新增关系 |", "| --- | ---: | ---: |");
    for (const d of days) lines.push(`| ${d.date} | ${d.new_concepts} | ${d.new_links} |`);
  }
  if (report.active_domains.length > 0) {
    lines.push("", "## 活跃领域", "");
    for (const dom of report.active_domains) {
      const ratio = dom.mastery_ratio != null ? `${Math.round(dom.mastery_ratio * 100)}%` : "—";
      lines.push(`- **${dom.name}**：${dom.concept_count ?? 0} 个概念（掌握率 ${ratio}）`);
    }
  }
  return lines.join("\n");
}

function buildCsvReport(report: WeeklyReport, range: DayRange): string {
  const days = (report.activity ?? []).slice(-range);
  const header = "date,new_concepts,new_links,review,minutes";
  const rows = days.map(
    (d) => `${d.date},${d.new_concepts},${d.new_links},${d.review ?? ""},${d.minutes ?? ""}`,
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
  const { data: report, isLoading, isError, error, refetch, isFetching } = useWeeklyReportQuery();
  const { data: achievements = [] } = useAchievementsQuery();
  const { data: graphs = [] } = useGraphsQuery(false);
  const { data: sources = [] } = useSourcesQuery(false);
  const pushToast = useUiStore((s) => s.pushToast);

  const [range, setRange] = useState<DayRange>(7);
  const [exportingAnki, setExportingAnki] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const days = useMemo(() => (report?.activity ?? []).slice(-range), [report?.activity, range]);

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
        (d.review ?? 0) +
        (d.minutes && d.minutes > 0 ? 1 : 0);
      bump(d.date, score);
    }
    for (const g of graphs) bump(g.created_at, 2);
    for (const s of sources) bump(s.captured_at, 1);

    return buildStudyHeatmap(counts, new Date(), 91);
  }, [report?.activity, graphs, sources]);

  const focusedDate = selectedDate ?? heatmap.latestActiveDate;

  const dayFootprint = useMemo(() => {
    if (!focusedDate) return null;
    const activityRow =
      (report?.activity ?? []).find((d) => toLocalDateKey(d.date) === focusedDate) ?? null;
    const daySources = sources.filter((s) => toLocalDateKey(s.captured_at) === focusedDate);
    const dayGraphs = graphs.filter((g) => toLocalDateKey(g.created_at) === focusedDate);
    const cellCount = heatmap.cells.find((c) => c.date === focusedDate)?.count ?? 0;
    return { date: focusedDate, activityRow, daySources, dayGraphs, cellCount };
  }, [focusedDate, report?.activity, sources, graphs, heatmap.cells]);

  const handleExportText = (format: "md" | "csv" | "json") => {
    if (!report) return;
    const stamp = report.week_end || new Date().toISOString().slice(0, 10);
    if (format === "md") {
      downloadBlob(
        new Blob([buildMarkdownReport(report, range)], { type: "text/markdown;charset=utf-8" }),
        `knownexus-report-${stamp}.md`,
      );
    } else if (format === "csv") {
      downloadBlob(
        new Blob([buildCsvReport(report, range)], { type: "text/csv;charset=utf-8" }),
        `knownexus-activity-${stamp}.csv`,
      );
    } else {
      downloadBlob(
        new Blob([JSON.stringify(report, null, 2)], { type: "application/json;charset=utf-8" }),
        `knownexus-report-${stamp}.json`,
      );
    }
    pushToast({ kind: "success", title: `已导出 ${format.toUpperCase()} 知识统计报告` });
  };

  const handleExportAnki = async () => {
    setExportingAnki(true);
    try {
      const blob = await api.downloadAnki();
      downloadBlob(blob, `knownexus-deck-${new Date().toISOString().slice(0, 10)}.apkg`);
      pushToast({ kind: "success", title: "已导出 Anki 卡片包 (.apkg)" });
    } catch (err) {
      pushToast({ kind: "error", title: "Anki 导出失败", description: errorMessage(err) });
    } finally {
      setExportingAnki(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Studio Editorial Header */}
      <header
        data-tauri-drag-region=""
        className="h-12 px-5 flex items-center justify-between gap-3 border-b border-[var(--border-default)] shrink-0"
        style={{ paddingRight: isTauriDesktop() && !isMacPlatform() ? 132 : undefined }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">统计与导出</h1>
          {report?.week_end ? (
            <span className="hidden sm:inline text-xs text-[var(--ink-muted)] tabular-nums">
              截至 {report.week_end}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)]">
            {([7, 5, 3] as DayRange[]).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setRange(val)}
                className={cn(
                  "px-2.5 h-7 rounded-full text-xs font-medium transition-colors tabular-nums",
                  range === val
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                )}
              >
                近 {val} 天
              </button>
            ))}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" disabled={!report || exportingAnki}>
                {exportingAnki ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                导出
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => handleExportText("md")}>导出 Markdown (.md)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleExportText("csv")}>导出活动明细 (.csv)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleExportText("json")}>导出原始数据 (.json)</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void handleExportAnki()}>
                导出 Anki 卡片包 (.apkg)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button size="icon" variant="ghost" aria-label="刷新周报" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
          </Button>
        </div>
      </header>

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
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Editorial Weekly Magazine Masthead */}
            <section className="v2-paper-card rounded-2xl p-6 sm:p-7 space-y-5">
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

              <h2 className="reader-serif text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug">
                {buildWeeklyStory(report, heatmap.streak)}
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-default)]">
                {[
                  { label: "本周新概念", value: formatNum(report.new_concepts), hint: "近 7 天写入" },
                  { label: "本周新连线", value: formatNum(report.new_links), hint: "近 7 天建立" },
                  { label: "知识总量", value: formatNum(report.total_concepts), hint: "全局概念快照" },
                  { label: "待整理条目", value: formatNum(report.next_week_review_pressure), hint: "建议回溯梳理" },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-3">
                    <p className="text-xs text-[var(--ink-secondary)]">{kpi.label}</p>
                    <p className="reader-serif mt-1 text-2xl font-semibold text-[var(--ink-primary)] tabular-nums leading-none">
                      {kpi.value}
                    </p>
                    <p className="mt-1.5 text-xs text-[var(--ink-muted)]">{kpi.hint}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Interactive 90-Day Footprint Heatmap */}
            <section className="v2-paper-card p-5 sm:p-6 rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">
                    近 90 天时间胶囊
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    点击任意一天的小方块，回看当日导入的资料与生成的知识脉络
                  </p>
                </div>
                <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                  活跃 {heatmap.activeDays} / 91 天
                </span>
              </div>

              <div className="overflow-x-auto pb-1">
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateRows: "repeat(7, 13px)",
                    gridAutoFlow: "column",
                    width: "max-content",
                  }}
                >
                  {heatmap.cells.map((cell) => {
                    const active = focusedDate === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${cell.date}，${cell.count} 项记录`}
                        title={`${cell.date} · ${cell.count > 0 ? `${cell.count} 项学习记录` : "无记录"}`}
                        onClick={() => setSelectedDate(cell.date)}
                        className={cn(
                          "h-3 w-3 rounded-xs transition-transform hover:scale-110",
                          active && "ring-2 ring-[var(--warm)] ring-offset-1",
                        )}
                        style={{
                          backgroundColor:
                            cell.level === 0
                              ? "var(--bg-subtle)"
                              : cell.level === 1
                                ? "color-mix(in srgb, var(--accent) 28%, var(--bg-subtle))"
                                : cell.level === 2
                                  ? "color-mix(in srgb, var(--accent) 52%, var(--bg-subtle))"
                                  : cell.level === 3
                                    ? "color-mix(in srgb, var(--accent) 78%, var(--bg-subtle))"
                                    : "var(--accent)",
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Footprint Detail */}
              {dayFootprint ? (
                <div className="rounded-xl bg-[var(--bg-subtle)] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink-primary)] tabular-nums">
                      {dayFootprint.date} · 当日知识足迹
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)] tabular-nums">
                      {dayFootprint.activityRow ? (
                        <>
                          <span>新增概念 {dayFootprint.activityRow.new_concepts}</span>
                          <span>·</span>
                          <span>新增关系 {dayFootprint.activityRow.new_links}</span>
                          {dayFootprint.activityRow.review ? (
                            <>
                              <span>·</span>
                              <span>复习 {dayFootprint.activityRow.review} 次</span>
                            </>
                          ) : null}
                          {dayFootprint.activityRow.minutes ? (
                            <>
                              <span>·</span>
                              <span>学习 {dayFootprint.activityRow.minutes} 分钟</span>
                            </>
                          ) : null}
                        </>
                      ) : (
                        <span>{dayFootprint.cellCount > 0 ? `共 ${dayFootprint.cellCount} 项活动` : "这一天在休息，没有记录"}</span>
                      )}
                    </div>
                  </div>

                  {dayFootprint.daySources.length > 0 || dayFootprint.dayGraphs.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {dayFootprint.daySources.map((src) => (
                        <Link
                          key={src.id}
                          to={
                            src.latest_version_id
                              ? `/sources/${encodeURIComponent(src.id)}?version_id=${encodeURIComponent(src.latest_version_id)}`
                              : `/sources/${encodeURIComponent(src.id)}`
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors"
                        >
                          <BookOpen className="h-3 w-3 text-[var(--warm)]" />
                          <span className="max-w-xs truncate">{cleanDisplayTitle(src.title || src.source_name)}</span>
                        </Link>
                      ))}
                      {dayFootprint.dayGraphs.map((g) => (
                        <Link
                          key={g.id}
                          to={`/knowledge?graph=${encodeURIComponent(g.id)}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors"
                        >
                          <GitBranch className="h-3 w-3 text-[var(--accent)]" />
                          <span className="max-w-xs truncate">{cleanDisplayTitle(g.title)}</span>
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-1.5 text-xs text-[var(--ink-muted)]">
                <span>少</span>
                {[0, 1, 2, 3, 4].map((lv) => (
                  <span
                    key={lv}
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{
                      backgroundColor:
                        lv === 0
                          ? "var(--bg-subtle)"
                          : lv === 1
                            ? "color-mix(in srgb, var(--accent) 28%, var(--bg-subtle))"
                            : lv === 2
                              ? "color-mix(in srgb, var(--accent) 52%, var(--bg-subtle))"
                              : lv === 3
                                ? "color-mix(in srgb, var(--accent) 78%, var(--bg-subtle))"
                                : "var(--accent)",
                    }}
                  />
                ))}
                <span>多</span>
              </div>
            </section>

            {/* Activity Chart */}
            <section className="v2-paper-card p-5 sm:p-6 rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">
                    每日知识生长（近 {range} 天）
                  </h2>
                  <div className="mt-1 flex items-center gap-3 text-xs text-[var(--ink-muted)] tabular-nums">
                    {typeof report.review_events === "number" ? <span>复习事件 {report.review_events} 次</span> : null}
                    {typeof report.learning_minutes === "number" ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        累计专注 {report.learning_minutes} 分钟
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-xs bg-[var(--accent)]" />
                    新增概念
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-xs bg-[var(--warm)]" />
                    新增关系
                  </span>
                </div>
              </div>

              {days.length > 0 ? (
                <ActivityBarChart days={days} />
              ) : (
                <div className="py-10 text-center text-sm text-[var(--ink-muted)] flex flex-col items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  <span>近 {range} 天暂无活动记录</span>
                </div>
              )}
            </section>

            {/* Bottom Two Columns: Domains + Top Concepts & Ex-Libris Stamp Wall */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Active Domains */}
              <section className="v2-paper-card p-5 sm:p-6 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">活跃领域版图</h2>
                  <Link to="/galaxy" className="text-xs font-medium text-[var(--accent)] hover:underline">
                    前往星图 →
                  </Link>
                </div>

                {report.active_domains.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[var(--ink-muted)]">暂无已归类领域</p>
                ) : (
                  <ul className="space-y-3.5">
                    {report.active_domains.map((dom) => {
                      const pct = dom.mastery_ratio != null ? Math.round(dom.mastery_ratio * 100) : null;
                      return (
                        <li key={dom.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-[var(--ink-primary)] truncate">{dom.name}</span>
                            <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                              {dom.concept_count ?? 0} 概念{pct != null ? ` · 掌握 ${pct}%` : ""}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${pct ?? 0}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Top 5 Retrievability + Ex-Libris Stamp Achievements */}
              <div className="space-y-5">
                <section className="v2-paper-card p-5 sm:p-6 rounded-2xl space-y-3">
                  <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">核心稳固概念 Top 5</h2>
                  {report.mastery_top5.length === 0 ? (
                    <p className="py-4 text-center text-sm text-[var(--ink-muted)]">
                      随着资料研读与标注沉淀，这里会汇总理解最稳固的核心概念。
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border-default)]">
                      {report.mastery_top5.map((item) => (
                        <li key={item.concept_id} className="py-2.5 flex items-center justify-between gap-2">
                          <Link
                            to={`/galaxy?concept=${encodeURIComponent(item.concept_id)}`}
                            className="text-sm font-medium text-[var(--ink-primary)] hover:text-[var(--accent)] truncate"
                          >
                            {item.label}
                          </Link>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.mastery ? <Badge variant="neutral">{masteryLabel(item.mastery)}</Badge> : null}
                            <span className="text-xs font-semibold tabular-nums text-[var(--accent)]">
                              {item.retrievability != null ? `${Math.round(item.retrievability * 100)}%` : "—"}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {achievements.length > 0 ? (
                  <section className="v2-paper-card p-5 sm:p-6 rounded-2xl space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Award className="h-4 w-4 text-[var(--warm)]" />
                        <h2 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">阶段里程碑</h2>
                      </div>
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                        已达成 {achievements.filter((a) => a.unlocked).length} / {achievements.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {achievements.map((ach) => {
                        const pct = Math.round((ach.progress ?? 0) * 100);
                        return (
                          <div
                            key={ach.id}
                            className={cn(
                              "relative rounded-xl border border-dashed p-3 flex items-center justify-between gap-2.5 transition-colors",
                              ach.unlocked
                                ? "border-[var(--warm)] bg-[var(--warm-soft)] text-[var(--ink-primary)]"
                                : "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={cn(
                                  "h-7 w-7 rounded-full inline-flex items-center justify-center shrink-0",
                                  ach.unlocked
                                    ? "bg-[var(--warm)] text-[var(--accent-ink)]"
                                    : "bg-[var(--bg-surface)] text-[var(--ink-muted)]",
                                )}
                              >
                                <Stamp className="h-3.5 w-3.5" />
                              </span>
                              <div className="min-w-0">
                                <p className="reader-serif text-xs font-semibold truncate">{ach.name}</p>
                                <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                                  {ach.unlocked ? "已落印收藏" : `进度 ${pct}%`}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ActivityBarChart({
  days,
}: {
  days: NonNullable<WeeklyReport["activity"]>;
}) {
  const width = 760;
  const height = 210;
  const pad = { top: 18, right: 16, bottom: 32, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = Math.max(4, ...days.map((d) => Math.max(d.new_concepts, d.new_links)));
  const yTicks = [0, Math.ceil(maxVal / 2), maxVal];
  const slotW = plotW / Math.max(1, days.length);
  const barW = Math.min(22, slotW * 0.28);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-52 select-none"
      role="img"
      aria-label="每日新增概念与关系柱状图"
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
        const cx = pad.left + slotW * idx + slotW / 2;
        const h1 = day.new_concepts > 0 ? Math.max(3, (day.new_concepts / maxVal) * plotH) : 0;
        const h2 = day.new_links > 0 ? Math.max(3, (day.new_links / maxVal) * plotH) : 0;
        const base = pad.top + plotH;
        return (
          <g key={day.date}>
            {h1 > 0 ? (
              <rect x={cx - barW - 2} y={base - h1} width={barW} height={h1} rx={4} fill="var(--accent)">
                <title>{`${day.date} · 新增概念 ${day.new_concepts}`}</title>
              </rect>
            ) : null}
            {h2 > 0 ? (
              <rect x={cx + 2} y={base - h2} width={barW} height={h2} rx={4} fill="var(--warm)">
                <title>{`${day.date} · 新增关系 ${day.new_links}`}</title>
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
