import { Compass, Crosshair, Layers, RotateCcw, Sparkles } from "lucide-react";
import { cn } from "../../lib/cn";

export type AskDiscoveryScopeKind = "all" | "source" | "selected";

export type AskDiscoveryRunStatus = "idle" | "running" | "cancelling" | "error" | "cancelled";

export type AskDiscoveryContext = {
  targetKind?: import("../../../types").AgentTarget["kind"];
  scopeKind: AskDiscoveryScopeKind;
  scopeLabel: string;
  scopeReadable: boolean;
  focusActive: boolean;
  focusLabel?: string | null;
  focusOutsideScope?: boolean;
};

export type AskScopeLike = {
  kind: AskDiscoveryScopeKind;
  label: string;
  sourceIds: string[];
  sourceVersionIds: string[];
  sourceScopeId: string | null;
  target?: import("../../../types").AgentTarget;
};

export type AskScopeSwitchOutcome =
  | { kind: "noop" }
  | { kind: "update"; scope: AskScopeLike }
  | { kind: "new_session"; scope: AskScopeLike };

const TARGET_KIND_LABEL: Record<NonNullable<AskDiscoveryContext["targetKind"]>, string> = {
  note: "笔记",
  board: "白板",
  annotation: "批注",
  concept: "概念",
  space: "专题",
};

export function formatFocusQuotePreview(quote?: string | null, maxChars = 44): string {
  const clean = (quote ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const chars = Array.from(clean);
  if (chars.length <= maxChars) return clean;
  return `${chars.slice(0, Math.max(1, maxChars)).join("")}…`;
}

export function isSameAskScopeSelection(
  current: Pick<AskScopeLike, "kind" | "sourceIds">,
  draftSourceIds: readonly string[],
): boolean {
  if (draftSourceIds.length === 0) {
    return current.kind === "all";
  }
  return (
    current.kind !== "all" &&
    draftSourceIds.length === current.sourceIds.length &&
    draftSourceIds.every((id) => current.sourceIds.includes(id))
  );
}

export function resolveAppliedAskScope(
  current: AskScopeLike,
  candidate: AskScopeLike,
  turnCount: number,
  options?: { explicitAllButton?: boolean },
): AskScopeSwitchOutcome {
  if (candidate.kind === "all" && current.kind === "all") {
    if (!current.target || !options?.explicitAllButton) {
      return { kind: "noop" };
    }
    if (current.target.kind === "note" || current.target.kind === "concept") {
      return { kind: "noop" };
    }
  } else if (
    candidate.kind !== "all" &&
    current.kind !== "all" &&
    candidate.sourceIds.length === current.sourceIds.length &&
    candidate.sourceIds.every((id) => current.sourceIds.includes(id))
  ) {
    return { kind: "noop" };
  }

  if (turnCount === 0) {
    const target = current.target;
    if (target?.kind === "note" || target?.kind === "concept") {
      const objectLabel = current.label.split(" ｜ ")[0];
      return {
        kind: "update",
        scope: { ...candidate, target, label: `${objectLabel} ｜ ${candidate.label}` },
      };
    }
    return { kind: "update", scope: candidate };
  }
  return { kind: "new_session", scope: candidate };
}

export function getScopeSwitchNotice(options: {
  turnCount: number;
  hasDraft: boolean;
  targetKind?: AskDiscoveryContext["targetKind"];
  scopeLabel: string;
  focusActive: boolean;
}): string | null {
  if (options.turnCount > 0) {
    return options.hasDraft
      ? "当前已有对话，变更范围将开启新会话；输入框中的草稿仍保留在原会话中。"
      : "当前已有对话，变更范围将开启新会话。";
  }
  if (options.targetKind) {
    const obj = options.scopeLabel.split(" ｜ ")[0] || TARGET_KIND_LABEL[options.targetKind];
    const keepTarget = options.targetKind === "note" || options.targetKind === "concept";
    const focusNote = options.focusActive ? "，并关闭当前聚焦选区" : "";
    return keepTarget
      ? `当前已绑定「${obj}」；切换资料范围仍保留该对象绑定${focusNote}。`
      : `当前已绑定「${obj}」；变更资料范围将解除该对象绑定${focusNote}。`;
  }
  if (options.focusActive) {
    return "变更资料范围将同时关闭当前聚焦选区。";
  }
  return null;
}

export type AskPromptExample = {
  id: string;
  tag: string;
  mode: "autonomous" | "readonly";
  prompt: string;
};

export type AskBoundaryItem = {
  id: "scope" | "focus" | "ondemand" | "receipt";
  title: string;
  summary: string;
  emphasis: "accent" | "warn" | "neutral";
};

export type AskExecutionModeItem = {
  id: "autonomous" | "manual";
  title: string;
  badge: string;
  summary: string;
};

export type PromptFillResult = {
  nextDraft: string;
  mode: "filled" | "appended" | "unchanged";
};

export function mergePromptExampleIntoDraft(
  currentDraft: string,
  examplePrompt: string,
): PromptFillResult {
  const cleanExample = examplePrompt.trim();
  if (!cleanExample) {
    return { nextDraft: currentDraft, mode: "unchanged" };
  }
  if (!currentDraft.trim()) {
    return { nextDraft: cleanExample, mode: "filled" };
  }
  const trimmedEnd = currentDraft.trimEnd();
  if (trimmedEnd === cleanExample || trimmedEnd.endsWith(`\n${cleanExample}`)) {
    return { nextDraft: currentDraft, mode: "unchanged" };
  }
  const separator = currentDraft.endsWith("\n") ? "" : "\n";
  return {
    nextDraft: `${currentDraft}${separator}${cleanExample}`,
    mode: "appended",
  };
}

export function buildAskComposerPlaceholder(options: {
  runStatus: AskDiscoveryRunStatus;
  amendmentCountReached: boolean;
  maxAmendments: number;
  targetKind?: AskDiscoveryContext["targetKind"];
  scopeKind: AskDiscoveryScopeKind;
  scopeLabel: string;
  scopeReadable: boolean;
  focusActive: boolean;
  focusLabel?: string | null;
  focusOutsideScope?: boolean;
}): string {
  if (options.runStatus === "cancelling") {
    return "正在停止当前回答…";
  }
  if (options.runStatus === "running") {
    if (options.focusActive) {
      return "回答进行中：暂存划词留给下一轮；如需调整当前任务请点「调整」或先清除暂存";
    }
    return options.amendmentCountReached
      ? `本轮调整已达上限（${options.maxAmendments} 条），可先停止或待完成后继续提问`
      : "补充要求或调整方向…（Enter 立即调整，Shift+Enter 换行）";
  }
  if (options.focusActive) {
    const target = options.focusLabel?.trim() || "当前选区";
    const detail = options.focusOutsideScope
      ? "跨范围独立只读，不改变会话范围也不执行写入"
      : options.targetKind
        ? "只读模式，暂停当前对象绑定，不查阅其他资料也不执行写入"
        : "只读模式，不查阅其他资料也不执行写入";
    return `聚焦「${target}」提问（${detail}）…（Enter 发送，Shift+Enter 换行）`;
  }
  if (!options.scopeReadable) {
    return `「${options.scopeLabel}」暂无可读版本，当前仅可只读交流…（Enter 发送，Shift+Enter 换行）`;
  }
  if (options.targetKind) {
    return options.scopeKind === "all"
      ? `围绕「${options.scopeLabel}」提问或整理（全库资料、笔记与专题可用）…（Enter 发送，Shift+Enter 换行）`
      : `围绕「${options.scopeLabel}」提问或整理，也可查阅笔记、专题与范围内白板…（Enter 发送，Shift+Enter 换行）`;
  }
  if (options.scopeKind === "all") {
    return "直接提问、按需查阅资料/笔记/专题，或说明要求自主整理并附回执…（Enter 发送，Shift+Enter 换行）";
  }
  return `基于「${options.scopeLabel}」提问，也可直接查阅或整理笔记、专题与范围内白板…（Enter 发送，Shift+Enter 换行）`;
}

export function getAskBoundaryItems(ctx: AskDiscoveryContext): readonly AskBoundaryItem[] {
  const targetName = ctx.targetKind ? TARGET_KIND_LABEL[ctx.targetKind] : null;
  const scopeSummary = !ctx.scopeReadable
    ? `「${ctx.scopeLabel}」暂无可读版本，当前仅可只读对话，无法查阅正文或写入工作区；切换含可读版本的资料或切至「全部资料」即可启用整理。`
    : targetName
      ? ctx.scopeKind === "all"
        ? `已定位当前${targetName}「${ctx.scopeLabel}」（仅用于指代，不自动授权写入）；当前资料范围为「全部资料」，可按需查阅全库资料原文、笔记、专题与关联白板。`
        : `已定位当前${targetName}「${ctx.scopeLabel}」（仅用于指代，不自动授权写入）；所选资料仅限定可查阅的原文与关联白板，查阅、新建或整理笔记和专题无需切至「全部资料」。`
      : ctx.scopeKind === "all"
        ? "当前为「全部资料」，可查阅全库资料原文、笔记、专题与关联白板。"
        : `「${ctx.scopeLabel}」仅限定可查阅的资料原文与关联白板；查阅、新建或整理笔记和专题无需切至「全部资料」。`;

  const focusExtras: string[] = [];
  if (ctx.focusOutsideScope) {
    focusExtras.push("该选区位于当前会话范围之外，将独立只读解读且不改变会话范围");
  }
  if (targetName) {
    focusExtras.push(`聚焦期间暂停当前${targetName}对象绑定`);
  }
  const focusSummary = ctx.focusActive
    ? `已开启聚焦${ctx.focusLabel ? `（${ctx.focusLabel}）` : ""}，处于只读模式：仅围绕当前选区解读，不查阅其他资料，也不执行笔记、专题或白板写入${focusExtras.length > 0 ? `；${focusExtras.join("；")}` : ""}；如需整理写入请先关闭聚焦。`
    : "开启「聚焦划词 / 聚焦当前章节」或从阅读器划词问 AI 时仅只读解读选区，不查阅其他资料，也不执行写入。";

  return [
    {
      id: "scope",
      title: "资料范围",
      summary: scopeSummary,
      emphasis: !ctx.scopeReadable ? "warn" : "accent",
    },
    {
      id: "focus",
      title: "聚焦选区只读",
      summary: focusSummary,
      emphasis: ctx.focusActive ? "warn" : "neutral",
    },
    {
      id: "ondemand",
      title: "按需查阅或直接答",
      summary:
        "改写、翻译或直接讨论会直接回答；涉及库内原文、笔记、专题或白板核对时才按需查阅，过程可在执行记录查看（联网检索需在「选项」开启）。",
      emphasis: "neutral",
    },
    {
      id: "receipt",
      title: "可回执、可撤销",
      summary:
        "仅在你本轮明确要求整理或修改时，才会分组写入笔记、专题或范围内白板文字卡片；每组写入都显示回执，可在「操作记录」核对或整组撤销（若有后续改动则保留现状，不含永久删除）。",
      emphasis: "neutral",
    },
  ];
}

export function getExecutionModeComparison(): readonly AskExecutionModeItem[] {
  return [
    {
      id: "autonomous",
      title: "AI 自主执行",
      badge: "输入框发指令",
      summary:
        "直接用自然语言说明查阅条件与整理要求，伴读自主查证并按组写入，附带写入回执且可在「操作记录」整组撤销；只查证、起草或注明“不修改”时保持只读。",
    },
    {
      id: "manual",
      title: "界面手动按钮",
      badge: "先预览后确认",
      summary:
        "答复旁的「整理到笔记和白板」「拆成白板卡片组」「收进随记」及顶栏「沉淀为随记」，用于手动把当前答复经变更预览、人工核对后保存，不会重新发起 AI 对话。",
    },
  ];
}

export function getAskPromptExamples(ctx: AskDiscoveryContext): readonly AskPromptExample[] {
  if (ctx.focusActive) {
    return [
      {
        id: "focus-conditions",
        tag: "选区拆解",
        mode: "readonly",
        prompt: "拆解当前选区的核心论点、隐含前提与适用条件，区分原文陈述与推断",
      },
      {
        id: "focus-galaxy-verify",
        tag: "核对证据",
        mode: "readonly",
        prompt: "只根据这段文字，区分作者的主张、引用的观点和未给出证据的推论。",
      },
      {
        id: "focus-draft-note",
        tag: "起草笔记",
        mode: "readonly",
        prompt: "基于当前选区起草一篇随记要点和 2 条白板卡片文案（聚焦选区为只读，仅输出草稿不写入）",
      },
    ];
  }

  if (!ctx.scopeReadable) {
    return [
      {
        id: "unreadable-outline",
        tag: "条件梳理",
        mode: "readonly",
        prompt: "先帮我列出围绕这个主题需要核对的前提假设、适用条件与边界反例",
      },
      {
        id: "unreadable-galaxy-verify",
        tag: "星图关系查证",
        mode: "readonly",
        prompt: "梳理查证星图里「概念 A」与「概念 B」关系时需要重点核对的原文证据与反例",
      },
      {
        id: "unreadable-draft",
        tag: "拟写草稿",
        mode: "readonly",
        prompt: "按“核心结论 / 适用条件 / 待核对问题”拟一份随记草稿，切至可读资料后再整理写入",
      },
    ];
  }

  if (ctx.targetKind) {
    const spaceExamples: [string, string] =
      ctx.scopeKind === "all"
        ? [
            "列出当前专题中的笔记，按主题分组（当前为全库可查，也可按需查找相关资料）。",
            "在当前专题新建一篇复习提纲，结合当前专题笔记列出三个待核对问题。",
          ]
        : [
            "列出当前专题中的笔记和选中的资料，按主题分组。",
            "在当前专题新建一篇复习提纲，依据选中的资料列出三个问题。",
          ];
    const [inspect, change] = {
      note: ["读这篇笔记，找出还没有解决的问题。", "给这篇笔记加上「待复习」标签并置顶，保留其他标签和正文。"],
      board: ["按标题列出这块白板上内容重复的卡片，先不修改。", "根据原文，在这块白板新增一张「适用条件」卡片。如果已有同名卡片，先告诉我。"],
      annotation: ["把我的评论和划线原文分开列出，并标注出处。", "把这条批注整理成一篇独立笔记，区分摘录和我的评论，关联原文版本。"],
      concept: ["核对此概念的关系方向和原文，区分已确认与待审核的关系。", "把这个概念有原文支持的关系整理成一篇笔记，关联资料。缺少证据就先不创建。"],
      space: spaceExamples,
    }[ctx.targetKind];
    return [
      { id: "inspect", tag: "查阅", mode: "readonly", prompt: inspect },
      { id: "organize", tag: "整理", mode: "autonomous", prompt: change },
      { id: "draft", tag: "先看草稿", mode: "readonly", prompt: "基于当前对象起草复习卡片，先不要保存。" },
    ];
  }
  if (ctx.scopeKind === "all") {
    return [
      {
        id: "all-extract-note",
        tag: "提取条件并整理笔记",
        mode: "autonomous",
        prompt:
          "从相关资料中提取适用条件、前提假设与反例，新建一篇随记并归入对应专题（如有同名专题请直接复用）",
      },
      {
        id: "all-galaxy-verify",
        tag: "星图关系查证",
        mode: "readonly",
        prompt:
          "查证星图里「概念 A」与「概念 B」在资料和笔记中的原文依据，说明关系方向、成立条件与缺证之处（只查证不修改）",
      },
      {
        id: "all-update-note",
        tag: "核对补写笔记",
        mode: "autonomous",
        prompt:
          "先查找相关专题下的已有笔记，核对是否遗漏关键条件，在原笔记末尾补充说明并保留已有内容",
      },
    ];
  }

  return [
    {
      id: "scoped-extract-note",
      tag: "提取条件并整理笔记",
      mode: "autonomous",
      prompt:
        "提取当前资料的关键前提、适用条件与反例，新建一篇随记并关联当前资料版本；若已有相关专题请一并归入",
    },
    {
      id: "scoped-galaxy-verify",
      tag: "星图关系查证",
      mode: "readonly",
      prompt:
        "查证星图里「概念 A」与「概念 B」在当前资料和已有笔记中的原文依据，区分事实与推断并标出缺证（只查证不修改）",
    },
    {
      id: "scoped-board-sync",
      tag: "白板与笔记整理",
      mode: "autonomous",
      prompt:
        "读取当前资料和对应白板卡片，补充 2 条遗漏的核心条件卡片到白板，并在回答中列出回执摘要",
    },
  ];
}

function getStatusBadgeMeta(ctx: AskDiscoveryContext): {
  label: string;
  className: string;
} {
  if (ctx.focusActive) {
    return {
      label: ctx.focusOutsideScope
        ? "跨范围聚焦 · 只读"
        : ctx.targetKind
          ? "聚焦选区 · 只读（暂停对象绑定）"
          : "聚焦选区 · 只读",
      className: "bg-[var(--warn-soft)] text-[var(--warn)]",
    };
  }
  if (!ctx.scopeReadable) {
    return {
      label: "暂无可读版本 · 只读",
      className: "bg-[var(--warn-soft)] text-[var(--warn)]",
    };
  }
  if (ctx.targetKind) {
    const kindName = TARGET_KIND_LABEL[ctx.targetKind];
    return {
      label:
        ctx.scopeKind === "all"
          ? `已绑定${kindName} · 全库可查`
          : `已绑定${kindName} · 范围限定原文`,
      className: "bg-[var(--accent-soft)] text-[var(--accent)]",
    };
  }
  if (ctx.scopeKind === "all") {
    return {
      label: "全部资料 · 可查可整理",
      className: "bg-[var(--accent-soft)] text-[var(--accent)]",
    };
  }
  return {
    label: "范围限定原文 · 笔记与专题可用",
    className: "bg-[var(--accent-soft)] text-[var(--accent)]",
  };
}

export type AskDiscoveryEmptySectionProps = {
  context: AskDiscoveryContext;
  compactIsland: boolean;
  hasBriefing: boolean;
  hasDraft?: boolean;
  isRunning: boolean;
  isCancelling: boolean;
  onInsertExample: (prompt: string) => void;
  onOpenGuide: () => void;
};

export function AskDiscoveryEmptySection({
  context,
  compactIsland,
  hasBriefing,
  hasDraft = false,
  isRunning,
  isCancelling,
  onInsertExample,
  onOpenGuide,
}: AskDiscoveryEmptySectionProps) {
  const boundaries = getAskBoundaryItems(context);
  const modes = getExecutionModeComparison();
  const examples = getAskPromptExamples(context);
  const statusBadge = getStatusBadgeMeta(context);
  const dense = compactIsland || hasBriefing;

  const heading = context.focusActive
    ? "当前已开启聚焦选区（只读解读）"
    : !context.scopeReadable
      ? `「${context.scopeLabel}」暂无可读版本`
      : context.targetKind
        ? "围绕「" + context.scopeLabel + "」提问或操作"
      : context.scopeKind === "all"
        ? "按需查阅资料、笔记与专题，或直接发指令整理"
        : `基于「${context.scopeLabel}」伴读，笔记与专题同样可用`;

  const detailsSummaryLabel = context.focusActive
    ? "聚焦选区只读"
    : !context.scopeReadable
      ? "暂无可读版本只读"
      : context.targetKind
        ? `${TARGET_KIND_LABEL[context.targetKind]}对象 · ${context.scopeKind === "all" ? "全库可查" : "所选资料"}`
        : context.scopeKind === "all"
          ? "全部资料"
          : "所选资料";

  const exampleButtons = (
    <div className="grid grid-cols-1 gap-1.5">
      {examples.map((example) => (
        <button
          key={example.id}
          type="button"
          disabled={isCancelling}
          data-testid={`ask-example-${example.id}`}
          data-example-mode={example.mode}
          onClick={() => onInsertExample(example.prompt)}
          className="v2-pressable w-full text-left rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/75 hover:bg-[var(--bg-hover)] disabled:opacity-50 px-3 py-2 transition-colors space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-primary)]">
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded text-[10px] font-medium",
                  example.mode === "autonomous"
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)]",
                )}
              >
                {example.tag}
              </span>
              <span className="text-[10px] text-[var(--ink-muted)]">
                {example.mode === "autonomous" ? "自主执行 · 附回执" : "只读查证 / 草稿"}
              </span>
            </span>
            <span className="text-[10px] text-[var(--accent)] shrink-0">
              {hasDraft ? "追加到草稿" : "填入编辑"}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">{example.prompt}</p>
        </button>
      ))}
    </div>
  );

  return (
    <div
      data-testid="ask-discovery-empty"
      data-layout={compactIsland ? "reader" : "standalone"}
      className={cn("space-y-3.5 text-left", !hasBriefing && "v2-spotlight-enter")}
    >
      <div
        className={cn(
          "rounded-2xl border border-[var(--border-default)] bg-[var(--bg-app)] space-y-3",
          dense ? "p-3.5" : "p-4 sm:p-5",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>伴读自主能力</span>
            </span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-[10px] font-medium",
                statusBadge.className,
              )}
            >
              {statusBadge.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenGuide}
            className="text-[11px] font-medium text-[var(--accent)] hover:underline shrink-0"
          >
            完整说明
          </button>
        </div>

        <h3
          className={cn(
            "font-semibold text-[var(--ink-primary)] leading-snug",
            dense ? "text-sm" : "text-base",
          )}
        >
          {heading}
        </h3>

        {context.focusActive ? (
          <div
            data-testid="ask-discovery-focus-readonly"
            className="flex items-start gap-2 rounded-xl bg-[var(--warn-soft)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          >
            <Crosshair className="h-3.5 w-3.5 text-[var(--warn)] shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              聚焦选区仅用于只读解读，不查阅其他资料，也不执行笔记、专题或白板写入
              {context.focusOutsideScope ? "（该选区独立于当前会话范围）" : ""}
              {context.targetKind ? `（聚焦期间暂停当前${TARGET_KIND_LABEL[context.targetKind]}对象绑定）` : ""}
              ；需要自主整理时请先关闭下方「聚焦」开关。
            </span>
          </div>
        ) : null}

        <details>
          <summary className="cursor-pointer text-xs text-[var(--ink-secondary)]">
            {detailsSummaryLabel} · 查阅范围、保存与撤销
          </summary>
        <dl
          data-testid="ask-discovery-boundaries"
          className={cn("grid gap-2", dense ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2")}
        >
          {boundaries.map((item) => (
            <div
              key={item.id}
              className={cn(
                "rounded-xl border border-[var(--border-default)] px-3 py-2 space-y-0.5",
                item.emphasis === "warn" ? "bg-[var(--warn-soft)]/70" : "bg-[var(--bg-surface)]/80",
              )}
            >
              <dt className="text-[11px] font-semibold text-[var(--ink-primary)]">{item.title}</dt>
              <dd className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {item.summary}
              </dd>
            </div>
          ))}
        </dl>

        <div
          data-testid="ask-discovery-mode-distinction"
          className={cn(
            "grid gap-2 pt-1 border-t border-[var(--border-default)]",
            dense ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2",
          )}
        >
          {modes.map((item) => (
            <div key={item.id} className="space-y-0.5 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[var(--ink-primary)]">{item.title}</span>
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] text-[var(--ink-muted)]">
                  {item.badge}
                </span>
              </div>
              <p className="leading-relaxed text-[var(--ink-secondary)]">{item.summary}</p>
            </div>
          ))}
        </div>
        </details>
      </div>

      {hasDraft ? (
        <details
          data-testid="ask-discovery-examples-collapsed"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 px-3 py-2"
        >
          <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-1.5 text-xs text-[var(--ink-secondary)]">
            <span className="font-medium text-[var(--ink-primary)]">
              参考表达（输入框已有草稿，可随时展开）
            </span>
            <span className="text-[11px] text-[var(--ink-muted)]">
              点击仅追加到草稿末尾 · 不覆盖也不自动发送
            </span>
          </summary>
          <div data-testid="ask-discovery-examples" className="mt-2">
            {exampleButtons}
          </div>
        </details>
      ) : (
        <div data-testid="ask-discovery-examples" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-1">
            <span className="text-xs font-medium text-[var(--ink-primary)]">自然语言示例</span>
            <span className="text-[11px] text-[var(--ink-muted)]">
              {isRunning
                ? "回答进行中：点击仅填入输入框草稿，不会自动发送"
                : "点击仅填入输入框（保留已有输入），可编辑后再发送"}
            </span>
          </div>
          {exampleButtons}
        </div>
      )}
    </div>
  );
}

export type AskDiscoveryGuideContentProps = {
  context: AskDiscoveryContext;
  hasDraft?: boolean;
  isRunning: boolean;
  isCancelling: boolean;
  onInsertExample: (prompt: string) => void;
};

export function AskDiscoveryGuideContent({
  context,
  hasDraft = false,
  isRunning,
  isCancelling,
  onInsertExample,
}: AskDiscoveryGuideContentProps) {
  const boundaries = getAskBoundaryItems(context);
  const modes = getExecutionModeComparison();
  const examples = getAskPromptExamples(context);
  const statusBadge = getStatusBadgeMeta(context);

  return (
    <div data-testid="ask-discovery-guide" className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
          <Compass className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span>伴读自主能力与边界</span>
        </div>
        <span
          className={cn(
            "px-2 py-0.5 rounded-full text-[10px] font-medium",
            statusBadge.className,
          )}
        >
          {statusBadge.label}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
          <Layers className="h-3 w-3 shrink-0" />
          <span>实际边界</span>
        </div>
        <ul className="space-y-1.5">
          {boundaries.map((item) => (
            <li
              key={item.id}
              className={cn(
                "rounded-xl border border-[var(--border-default)] px-2.5 py-2 space-y-0.5",
                item.emphasis === "warn" ? "bg-[var(--warn-soft)]/70" : "bg-[var(--bg-subtle)]/70",
              )}
            >
              <p className="text-[11px] font-semibold text-[var(--ink-primary)]">{item.title}</p>
              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {item.summary}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-[var(--border-default)]">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
          <RotateCcw className="h-3 w-3 shrink-0" />
          <span>手动按钮与 AI 自主执行的区别</span>
        </div>
        <div className="space-y-1.5">
          {modes.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 space-y-0.5"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                  {item.title}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] text-[var(--ink-muted)]">
                  {item.badge}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {item.summary}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-[var(--border-default)]">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
            自然语言例子（点击填入输入框）
          </span>
          <span className="text-[10px] text-[var(--ink-muted)]">
            {isRunning
              ? "回答中仅填入草稿"
              : hasDraft
                ? "已有草稿 · 点击追加到末尾"
                : "保留已有输入 · 不自动发起"}
          </span>
        </div>
        <div className="space-y-1.5">
          {examples.map((example) => (
            <button
              key={example.id}
              type="button"
              disabled={isCancelling}
              data-testid={`ask-guide-example-${example.id}`}
              data-example-mode={example.mode}
              onClick={() => onInsertExample(example.prompt)}
              className="w-full text-left rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-hover)] disabled:opacity-50 px-2.5 py-2 transition-colors space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-medium",
                    example.mode === "autonomous"
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "bg-[var(--bg-surface)] text-[var(--ink-secondary)]",
                  )}
                >
                  {example.tag}
                </span>
                <span className="text-[10px] text-[var(--accent)]">
                  {hasDraft ? "追加到草稿" : "填入编辑"}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {example.prompt}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
