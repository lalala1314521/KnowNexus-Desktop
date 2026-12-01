import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Clock,
  Compass,
  GitBranch,
  Highlighter,
  Layers,
  Link2,
  MessageCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { useReviewBriefQuery, useWeeklyReportQuery } from "../../api/queries";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useAnnotationStore } from "../../stores/annotationStore";

export type SpecialtyModeId =
  | "flashcard"
  | "highlights"
  | "feynman"
  | "socratic"
  | "cross_doc"
  | "graph_recall"
  | "matching";

export type ActiveReviewModeId = "mixed" | SpecialtyModeId;

export type SpecialtyModeMeta = {
  id: SpecialtyModeId;
  label: string;
  shortLabel: string;
  kind: "flashcard" | "highlights" | "text" | "structured";
  duration: string;
  tag: string;
  tagline: string;
  helper: string;
  placeholder: string;
  color: string;
  tint: string;
  icon: LucideIcon;
};

export const SPECIALTY_MODES: SpecialtyModeMeta[] = [
  {
    id: "flashcard",
    label: "记忆卡片",
    shortLabel: "记忆卡",
    kind: "flashcard",
    duration: "3–5 分钟",
    tag: "经典巩固",
    tagline: "3D 翻面主动回忆，配 FSRS 遗忘曲线自动排期下次重逢。",
    helper: "先在脑中主动回忆，再翻面核对原文解析与 FSRS 调度",
    placeholder: "",
    color: "#225952",
    tint: "rgba(34, 89, 82, 0.12)",
    icon: Layers,
  },
  {
    id: "highlights",
    label: "划线回顾",
    shortLabel: "划线书摘",
    kind: "highlights",
    duration: "2–4 分钟",
    tag: "书摘漫游",
    tagline: "像翻阅杂志书摘卡一样重温伴读划线，随时记下此刻新灵感。",
    helper: "重温伴读中留下的四色划线与批注，随时补充新想法",
    placeholder: "",
    color: "#b96028",
    tint: "rgba(185, 96, 40, 0.12)",
    icon: Highlighter,
  },
  {
    id: "feynman",
    label: "费曼小讲堂",
    shortLabel: "费曼讲堂",
    kind: "text",
    duration: "5–8 分钟",
    tag: "深度输出",
    tagline: "把概念用大白话讲给外行听，由书房导师逐条点亮亮点与盲区。",
    helper: "用自己的话讲清核心机制与例子，获得导师逐条反馈",
    placeholder: "用自己的话写清它的核心机制、适用条件，以及一个具体例子…",
    color: "#3a5ba0",
    tint: "rgba(58, 91, 160, 0.12)",
    icon: MessageCircle,
  },
  {
    id: "socratic",
    label: "关系追问",
    shortLabel: "关系追问",
    kind: "text",
    duration: "5–7 分钟",
    tag: "思辨推演",
    tagline: "沿着知识脉络上下游追问因果、前提与边界反例，打通思路。",
    helper: "沿概念脉络推演上下游因果、前提条件与失效边界",
    placeholder: "写明概念间的因果/包含/依赖方向、前提条件与反例…",
    color: "#6b4c9a",
    tint: "rgba(107, 76, 154, 0.12)",
    icon: Compass,
  },
  {
    id: "cross_doc",
    label: "跨资料迁移",
    shortLabel: "跨资料迁移",
    kind: "text",
    duration: "6–10 分钟",
    tag: "融会贯通",
    tagline: "把两份不同资料中的概念并置对照，核验跨文证据与迁移边界。",
    helper: "对照两份资料的语义异同与证据依据，辨别可迁移边界",
    placeholder: "对比两份资料中的语义异同，说明哪些结论可迁移、哪些需限定条件…",
    color: "#8e4351",
    tint: "rgba(142, 67, 81, 0.12)",
    icon: ArrowLeftRight,
  },
  {
    id: "graph_recall",
    label: "脉络填空",
    shortLabel: "脉络填空",
    kind: "structured",
    duration: "3–5 分钟",
    tag: "结构还原",
    tagline: "依据脉络上下游的连线线索，补全被遮盖的关键概念节点。",
    helper: "顺着关系连线与提示线索，还原被遮罩的脉络节点",
    placeholder: "",
    color: "#2d6a4f",
    tint: "rgba(45, 106, 79, 0.12)",
    icon: GitBranch,
  },
  {
    id: "matching",
    label: "概念连连看",
    shortLabel: "连连看",
    kind: "structured",
    duration: "2–4 分钟",
    tag: "轻松热身",
    tagline: "左右点选概念与核心定义，拉出彩色矿物连线完成思维配对。",
    helper: "点选左侧概念与右侧定义，用彩色曲线完成一一配对",
    placeholder: "",
    color: "#b36619",
    tint: "rgba(179, 102, 25, 0.12)",
    icon: Link2,
  },
];

export function isActiveReviewMode(value: string | null): value is ActiveReviewModeId {
  if (!value) return false;
  if (value === "mixed") return true;
  return SPECIALTY_MODES.some((m) => m.id === value);
}

export function ReviewLobby({
  onSelectMode,
  onSelectConcept,
  onImport,
}: {
  onSelectMode: (mode: ActiveReviewModeId) => void;
  onSelectConcept: (conceptId: string) => void;
  onImport: () => void;
}) {
  const { data: report } = useWeeklyReportQuery();
  const { data: brief } = useReviewBriefQuery();
  const byDoc = useAnnotationStore((s) => s.byDoc);

  const highlightCount = useMemo(() => {
    const seen = new Set<string>();
    for (const list of Object.values(byDoc)) {
      for (const item of list) {
        seen.add(item.id);
      }
    }
    return seen.size;
  }, [byDoc]);

  const dueConcepts = useMemo(
    () => (brief?.concepts ?? []).filter((c) => Boolean(c.label)),
    [brief?.concepts],
  );

  const dueCount =
    typeof report?.next_week_review_pressure === "number" && report.next_week_review_pressure > 0
      ? report.next_week_review_pressure
      : dueConcepts.length;

  const totalConcepts = report?.total_concepts ?? 0;
  const weeklyEvents = report?.review_events ?? 0;

  return (
    <div className="max-w-5xl mx-auto w-full space-y-8 pb-6">
      {/* Editorial Tabletop Greeting */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
            <span className="inline-block h-2 w-2 rounded-full bg-[var(--warm)]" />
            <span>思维游乐桌</span>
            {report ? (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <span className="text-[var(--ink-muted)] tabular-nums">
                  知识库 {totalConcepts} 概念 · 本周已完成 {weeklyEvents} 次复习
                </span>
              </>
            ) : null}
          </div>
          <h2 className="reader-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink-primary)]">
            挑一局轻松的思维热身，唤醒沉睡的概念
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {totalConcepts === 0 ? (
            <Button size="sm" variant="outline" onClick={onImport}>
              <Plus className="h-3.5 w-3.5" />
              导入资料
            </Button>
          ) : null}
          <Link to="/report">
            <Button size="sm" variant="ghost">
              <BarChart3 className="h-3.5 w-3.5" />
              本周纪念册
            </Button>
          </Link>
        </div>
      </section>

      {/* Hero Featured Card: Today's 5-Minute Mixed Review Flow */}
      <section className="v2-paper-card relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(185, 96, 40, 0.16) 0%, rgba(34, 89, 82, 0.08) 55%, transparent 75%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1"
          style={{
            background: "linear-gradient(90deg, var(--accent) 0%, var(--warm) 100%)",
          }}
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="warm">
                <Sparkles className="h-3 w-3" />
                今日主推
              </Badge>
              <Badge variant="brand">
                <Clock className="h-3 w-3" />
                约 5 分钟 · 5 题混合流
              </Badge>
              {dueCount > 0 ? (
                <span className="text-xs font-medium text-[var(--warm)] tabular-nums">
                  {dueCount} 颗概念星辰待擦亮
                </span>
              ) : (
                <span className="text-xs text-[var(--ok)] font-medium">记忆状态清澈，可随时热身</span>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="reader-serif text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug">
                今日 5 分钟混合复习
              </h3>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                系统自动编排一局节奏轻快的 5 题微套餐——先用 3 张记忆闪卡热身，再玩 1 局彩色连线配对，最后用 1 次费曼小讲堂把思路讲透。每题均实时写入 FSRS 遗忘曲线。
              </p>
            </div>

            {/* 5-Minute Recipe Pills */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                <Layers className="h-3.5 w-3.5" />
                3 张记忆闪卡
              </span>
              <span className="text-[var(--ink-muted)]">+</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] font-medium">
                <Link2 className="h-3.5 w-3.5" />
                1 局概念连连看
              </span>
              <span className="text-[var(--ink-muted)]">+</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-medium">
                <MessageCircle className="h-3.5 w-3.5 text-[var(--accent)]" />
                1 次费曼小讲堂
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <Button
              variant="primary"
              onClick={() => onSelectMode("mixed")}
              className="px-6 h-11 text-sm"
            >
              开始今日 5 分钟复习
              <ArrowRight className="h-4 w-4" />
            </Button>
            <span className="text-xs text-[var(--ink-muted)] text-center lg:text-right">
              某题型为空时将自动由其他真题补足
            </span>
          </div>
        </div>

        {/* Upcoming Due Concepts Quick Polish Strip */}
        {dueConcepts.length > 0 ? (
          <div className="relative mt-6 pt-4 border-t border-[var(--border-default)] flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--ink-muted)] shrink-0">
              待擦亮星辰：
            </span>
            {dueConcepts.slice(0, 6).map((c, idx) =>
              c.id ? (
                <button
                  key={`${c.id}-${idx}`}
                  type="button"
                  onClick={() => onSelectConcept(c.id!)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-xs text-[var(--ink-secondary)] transition-colors"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--warm)]" />
                  <span className="truncate max-w-44">{c.label}</span>
                </button>
              ) : (
                <span
                  key={`${c.label}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-app)] text-xs text-[var(--ink-secondary)]"
                >
                  {c.label}
                </span>
              ),
            )}
          </div>
        ) : null}
      </section>

      {/* 7 Specialty Tabletop Skill Cards Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h3 className="reader-serif text-lg font-semibold text-[var(--ink-primary)]">
              专项思维玩法
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              按此刻心情与精力，挑选任意一种桌上玩法单点突破
            </p>
          </div>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            共 {SPECIALTY_MODES.length} 种玩法
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SPECIALTY_MODES.map((modeMeta) => {
            const Icon = modeMeta.icon;
            const extraTag =
              modeMeta.id === "highlights" && highlightCount > 0
                ? `${highlightCount} 条书摘`
                : modeMeta.tag;

            return (
              <button
                key={modeMeta.id}
                type="button"
                onClick={() => onSelectMode(modeMeta.id)}
                className="v2-paper-card group relative rounded-2xl p-5 text-left flex flex-col justify-between gap-4 overflow-hidden"
              >
                {/* Mineral Spine Indicator */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1"
                  style={{ backgroundColor: modeMeta.color }}
                />

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-10 w-10 rounded-xl inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: modeMeta.tint,
                        color: modeMeta.color,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <div className="flex items-center gap-1.5 text-xs">
                      <span
                        className="px-2 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: modeMeta.tint,
                          color: modeMeta.color,
                        }}
                      >
                        {extraTag}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--ink-muted)] tabular-nums">
                        <Clock className="h-3 w-3" />
                        {modeMeta.duration}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="reader-serif text-base font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {modeMeta.label}
                    </h4>
                    <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                      {modeMeta.tagline}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between text-xs font-medium text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors">
                  <span>进入此玩法</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
