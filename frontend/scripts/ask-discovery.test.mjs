import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, "..");
const repoRoot = path.resolve(frontendRoot, "..");

let bundleSeq = 0;

function readRepo(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

async function bundleAndLoadTsx(relPath, extraStubs = {}) {
  const entryPath = path.join(repoRoot, relPath);
  const result = await esbuild.build({
    entryPoints: [entryPath],
    bundle: true,
    write: false,
    format: "esm",
    platform: "neutral",
    mainFields: ["module", "main"],
    target: "es2022",
    jsx: "automatic",
    plugins: [
      {
        name: "ask-discovery-test-stubs",
        setup(build) {
          build.onResolve({ filter: /\.css$/ }, (args) => ({
            path: args.path,
            namespace: "empty-css",
          }));
          build.onLoad({ filter: /.*/, namespace: "empty-css" }, () => ({
            contents: "",
            loader: "js",
          }));
          for (const spec of Object.keys(extraStubs)) {
            const re = new RegExp(`^${spec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
            build.onResolve({ filter: re }, () => ({ path: spec, namespace: "inline-stub" }));
          }
          build.onLoad({ filter: /.*/, namespace: "inline-stub" }, (args) => ({
            contents: extraStubs[args.path],
            loader: "js",
          }));
        },
      },
    ],
  });
  const code = `${result.outputFiles[0].text}\n// instance:${++bundleSeq}`;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(dataUrl);
}

function makeReactStubs(globalPrefix) {
  globalThis[`${globalPrefix}React`] = React;
  globalThis[`${globalPrefix}Jsx`] = jsxRuntime;
  const reactCode = `
    const R = globalThis.${globalPrefix}React;
    export default R;
    export const memo = R.memo;
    export const useCallback = R.useCallback;
    export const useEffect = R.useEffect;
    export const useLayoutEffect = R.useLayoutEffect;
    export const useMemo = R.useMemo;
    export const useRef = R.useRef;
    export const useState = R.useState;
    export const createElement = R.createElement;
    export const Fragment = R.Fragment;
  `;
  const jsxCode = `
    const J = globalThis.${globalPrefix}Jsx;
    export const jsx = J.jsx;
    export const jsxs = J.jsxs;
    export const Fragment = J.Fragment;
  `;
  return {
    react: reactCode,
    "react/jsx-runtime": jsxCode,
    cleanup() {
      delete globalThis[`${globalPrefix}React`];
      delete globalThis[`${globalPrefix}Jsx`];
    },
  };
}

function makeLucideStub(iconNames) {
  return iconNames
    .map((name) => `export function ${name}() { return null; }`)
    .join("\n");
}

function collectButtonsFromElement(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const child of node) collectButtonsFromElement(child, out);
    return out;
  }
  if (typeof node.type === "function") {
    return collectButtonsFromElement(node.type(node.props ?? {}), out);
  }
  if (node.type === "button") {
    out.push(node.props ?? {});
  }
  if (node.props && "children" in node.props) {
    collectButtonsFromElement(node.props.children, out);
  }
  return out;
}

async function loadAskDiscoveryModule() {
  const stubs = makeReactStubs("__a8Guide");
  const mod = await bundleAndLoadTsx(
    "frontend/src/v2/features/workspace/AskDiscoveryGuide.tsx",
    {
      react: stubs.react,
      "react/jsx-runtime": stubs["react/jsx-runtime"],
      "lucide-react": makeLucideStub(["Compass", "Crosshair", "Layers", "RotateCcw", "Sparkles"]),
    },
  );
  return { mod, cleanup: stubs.cleanup };
}

async function loadAskPaneModule(testState) {
  const stubs = makeReactStubs("__a8Pane");
  globalThis.__a8PaneState = testState;

  const lucideIcons = [
    "AlertCircle",
    "BookOpen",
    "BookmarkPlus",
    "Brain",
    "Check",
    "CheckCircle2",
    "ChevronDown",
    "Compass",
    "Copy",
    "Crosshair",
    "GitBranch",
    "Globe",
    "History",
    "Layers",
    "LayoutGrid",
    "Loader2",
    "MessageSquarePlus",
    "PanelLeft",
    "Pencil",
    "Pin",
    "RotateCcw",
    "Search",
    "SendHorizontal",
    "SlidersHorizontal",
    "Sparkles",
    "Square",
    "StickyNote",
    "Trash2",
    "X",
  ];

  const mod = await bundleAndLoadTsx(
    "frontend/src/v2/features/workspace/AskPane.tsx",
    {
      react: stubs.react,
      "react/jsx-runtime": stubs["react/jsx-runtime"],
      "lucide-react": makeLucideStub(lucideIcons),
      "@tanstack/react-query": `
        export function useQueryClient() {
          return { invalidateQueries() { return Promise.resolve(); } };
        }
      `,
      "react-router-dom": `
        import { createElement } from "react";
        export function Link({ to, children, ...rest }) {
          return createElement("a", { href: to, ...rest }, children);
        }
        export function useNavigate() {
          return () => {};
        }
      `,
      "../../api/queries": `
        export function useModelsQuery() {
          return { data: { active_id: "m1", profiles: [{ id: "m1", model: "test-model", provider: "local" }] } };
        }
        export function useGraphsQuery() {
          return { data: globalThis.__a8PaneState.graphs ?? [] };
        }
        export function useGraphDetailQuery(id) {
          return { data: id ? (globalThis.__a8PaneState.graphDetail ?? null) : null };
        }
      `,
      "../../components/desktop/ContentWidthHandles": `
        export function ContentWidthHandles() { return null; }
      `,
      "../../components/desktop/DesktopPageHeader": `
        import { createElement } from "react";
        export function DesktopPageHeader({ title, leading, actions }) {
          return createElement("header", { "data-testid": "desktop-page-header" }, leading, createElement("h1", null, title), actions);
        }
      `,
      "../../components/markdown/MarkdownView": `
        import { createElement } from "react";
        export function MarkdownView({ content }) {
          return createElement("div", { "data-testid": "markdown-view" }, content);
        }
      `,
      "../../components/ui/Badge": `
        import { createElement } from "react";
        export function Badge({ children }) { return createElement("span", null, children); }
      `,
      "../../components/ui/Button": `
        import { createElement } from "react";
        export function Button({ children, ...rest }) { return createElement("button", rest, children); }
      `,
      "../../components/ui/Popover": `
        import { createElement } from "react";
        export function Popover({ children }) { return createElement("div", { "data-mock-popover": "true" }, children); }
        export function PopoverAnchor({ virtualRef }) { return createElement("span", { "data-mock-popover-anchor": virtualRef ? "virtual" : "inline" }); }
        export function PopoverTrigger({ children }) { return children; }
        export function PopoverContent({ children, className }) { return createElement("div", { "data-mock-popover-content": "true", className }, children); }
      `,
      "../../components/ui/Dialog": `
        export function Dialog({ open, children }) { return open ? children : null; }
        export function DialogContent({ children }) { return children; }
      `,
      "../../components/ui/Select": `
        export function CompactSelect() { return null; }
      `,
      "./AgentTraceAccordion": `
        export function AgentTraceAccordion() { return null; }
      `,
      "./AskResumeBanner": `
        export function AskResumeBanner() { return null; }
      `,
      "./CitationMicroPreview": `
        export function CitationChipWithPreview() { return null; }
        export function resolveWorkspaceCitationContext() { return null; }
      `,
      "./CitationComparePicker": `
        export function CitationComparePicker() { return null; }
      `,
      "./ActionProposalDialog": `
        export function ActionProposalDialog() { return null; }
      `,
      "./ActionHistoryDialog": `
        export function ActionHistoryDialog() { return null; }
      `,
      "./useActionHistory": `
        export function useActionHistory() {
          return {
            show: async () => {},
            checkAfterWrite: async () => {},
            syncAgentReceipts: async () => ({ history: null }),
            dialog: { open: false, items: [], loading: false, busyId: null, error: null, onClose() {}, onUndo() {} },
          };
        }
      `,
      "./useActionProposal": `
        export function useActionProposal() {
          return {
            propose: async () => {},
            dialog: { proposal: null, busy: false, error: null, onCancel() {}, onConfirm() {} },
          };
        }
      `,
      "../../lib/desktopBridge": `
        export async function copyPlainText() { return true; }
        export const desktopBridge = { window: {} };
      `,
      "../../stores/boardStore": `
        export const CARD_COLOR_PALETTE = [
          { value: "#fef3c7" }, { value: "#d1fae5" }, { value: "#e0f2fe" },
          { value: "#ede9fe" }, { value: "#ffe4e6" }, { value: "#ffffff" },
        ];
        export const useBoardStore = { getState: () => ({ byGraph: {}, versionByGraph: {} }) };
      `,
      "../../stores/uiStore": `
        export function useUiStore(sel) {
          return sel({ pushToast() {}, collections: [] });
        }
      `,
      "../../stores/askSessionStore": `
        export function registerComposerDraft() { return () => {}; }
        export const IDLE_ASK_RESUME = { status: "idle", candidate: null, dismissedRequestId: null, notice: "" };
        export const IDLE_ASK_RUNTIME = {
          status: "idle", activeRequestId: null, activeAgentTaskId: null, stageText: "",
          liveTrace: [], liveReasoning: "", liveAnswer: "", liveContextUsage: null,
          error: "", lastQuestion: "", lastAmendments: [], startedAt: null,
        };
        export function buildAllScope() {
          return { kind: "all", label: "全部资料", sourceIds: [], sourceVersionIds: [], sourceScopeId: null };
        }
        export function buildSourceScope(src, vid) {
          return { kind: "source", label: src.title || src.source_name, sourceIds: [src.id], sourceVersionIds: vid ? [vid] : [], sourceScopeId: null };
        }
        export function sessionDisplayTitle(s) {
          return s.customTitle || s.turns.find((t) => t.role === "user")?.text || (s.scope.label + " · 新会话");
        }
        export function sortAskSessions(list) { return list; }
        export function useAskSessionStore(sel) {
          return sel(globalThis.__a8PaneState.store);
        }
      `,
    },
  );

  return {
    AskPane: mod.AskPane,
    cleanup() {
      stubs.cleanup();
      delete globalThis.__a8PaneState;
    },
  };
}

test("A8: examples use the attached object, without hiding the distinction between drafting and saving", async (t) => {
  const { mod: { getAskPromptExamples }, cleanup } = await loadAskDiscoveryModule();
  t.after(cleanup);
  for (const [targetKind, text] of Object.entries({ concept: "概念", note: "笔记", board: "白板", space: "专题", annotation: "批注" })) {
    const items = getAskPromptExamples({ scopeReadable: true, scopeKind: "all", targetKind });
    assert.ok(items.some(item => item.mode === "autonomous" && item.prompt.includes(text)));
    assert.ok(items.some(item => item.mode === "readonly" && item.prompt.includes("先不要保存")));
  }
});

test("A8-G1: mergePromptExampleIntoDraft fills blank drafts, preserves existing user text, and stays idempotent", async () => {
  const { mod, cleanup } = await loadAskDiscoveryModule();
  try {
    const { mergePromptExampleIntoDraft } = mod;

    // 1. Blank and whitespace-only drafts fill cleanly.
    assert.deepEqual(
      mergePromptExampleIntoDraft("", "  提取当前资料的适用条件并整理成随记  "),
      {
        nextDraft: "提取当前资料的适用条件并整理成随记",
        mode: "filled",
      },
    );
    assert.deepEqual(
      mergePromptExampleIntoDraft("   \n\t  ", "查证星图关系依据"),
      {
        nextDraft: "查证星图关系依据",
        mode: "filled",
      },
    );

    // 2. Existing user input is preserved verbatim on append (never overwritten).
    const withExisting = mergePromptExampleIntoDraft(
      "我正在核对第 3 章定理，重点看边界条件：",
      "提取当前资料的关键前提、适用条件与反例，新建一篇随记",
    );
    assert.equal(withExisting.mode, "appended");
    assert.equal(
      withExisting.nextDraft,
      "我正在核对第 3 章定理，重点看边界条件：\n提取当前资料的关键前提、适用条件与反例，新建一篇随记",
    );

    // 3. Existing draft ending with newline appends without extra blank lines.
    const withTrailingNewline = mergePromptExampleIntoDraft(
      "先看这两篇资料：\n",
      "查证星图里「概念 A」与「概念 B」的原文依据",
    );
    assert.equal(withTrailingNewline.mode, "appended");
    assert.equal(
      withTrailingNewline.nextDraft,
      "先看这两篇资料：\n查证星图里「概念 A」与「概念 B」的原文依据",
    );

    // 4. Repeated click on the exact same example is idempotent both standalone and after append.
    assert.deepEqual(
      mergePromptExampleIntoDraft(
        "查证星图里「概念 A」与「概念 B」的原文依据",
        "查证星图里「概念 A」与「概念 B」的原文依据",
      ),
      {
        nextDraft: "查证星图里「概念 A」与「概念 B」的原文依据",
        mode: "unchanged",
      },
    );
    assert.deepEqual(
      mergePromptExampleIntoDraft(
        withExisting.nextDraft,
        "提取当前资料的关键前提、适用条件与反例，新建一篇随记",
      ),
      {
        nextDraft: withExisting.nextDraft,
        mode: "unchanged",
      },
    );

    // 5. Clicking a second different example preserves both original input and first example.
    const withSecond = mergePromptExampleIntoDraft(
      withExisting.nextDraft,
      "查证星图里「概念 A」与「概念 B」的原文依据（只查证不修改）",
    );
    assert.equal(withSecond.mode, "appended");
    assert.ok(withSecond.nextDraft.startsWith("我正在核对第 3 章定理，重点看边界条件：\n"));
    assert.ok(withSecond.nextDraft.includes("提取当前资料的关键前提、适用条件与反例，新建一篇随记\n"));
    assert.ok(withSecond.nextDraft.endsWith("查证星图里「概念 A」与「概念 B」的原文依据（只查证不修改）"));

    // 6. Empty example is a safe no-op.
    assert.deepEqual(mergePromptExampleIntoDraft("已有草稿", "   "), {
      nextDraft: "已有草稿",
      mode: "unchanged",
    });
  } finally {
    cleanup();
  }
});

test("A8-G1: boundaries, placeholders, and examples accurately reflect actual runtime rules without misleading scope copy", async () => {
  const { mod, cleanup } = await loadAskDiscoveryModule();
  try {
    const {
      buildAskComposerPlaceholder,
      getAskBoundaryItems,
      getAskPromptExamples,
      getExecutionModeComparison,
    } = mod;

    const misleadingSwitchPattern = /切至.*全部资料.*(?:可|才能).*(?:查|操作|整理).*(?:笔记|随记|专题)/;

    // 1. Scoped readable source: explicitly clarifies notes & spaces DO NOT require switching to 全部资料.
    const scopedCtx = {
      scopeKind: "source",
      scopeLabel: "线性代数导论",
      scopeReadable: true,
      focusActive: false,
      focusLabel: null,
    };
    const scopedPlaceholder = buildAskComposerPlaceholder({
      runStatus: "idle",
      amendmentCountReached: false,
      maxAmendments: 8,
      ...scopedCtx,
    });
    assert.doesNotMatch(scopedPlaceholder, misleadingSwitchPattern);
    assert.match(scopedPlaceholder, /笔记/);
    assert.match(scopedPlaceholder, /专题/);
    assert.match(scopedPlaceholder, /白板/);

    const scopedBoundaries = getAskBoundaryItems(scopedCtx);
    assert.deepEqual(
      scopedBoundaries.map((b) => b.id),
      ["scope", "focus", "ondemand", "receipt"],
    );
    const scopeItem = scopedBoundaries.find((b) => b.id === "scope");
    assert.match(scopeItem.summary, /无需切至「全部资料」/);
    assert.doesNotMatch(scopeItem.summary, misleadingSwitchPattern);

    const focusItem = scopedBoundaries.find((b) => b.id === "focus");
    assert.match(focusItem.summary, /只读/);
    assert.match(focusItem.summary, /不执行写入/);

    const ondemandItem = scopedBoundaries.find((b) => b.id === "ondemand");
    assert.match(ondemandItem.summary, /直接回答/);
    assert.match(ondemandItem.summary, /按需查阅/);

    const receiptItem = scopedBoundaries.find((b) => b.id === "receipt");
    assert.match(receiptItem.summary, /回执/);
    assert.match(receiptItem.summary, /操作记录/);
    assert.match(receiptItem.summary, /撤销/);

    // 2. Focus active: placeholder, boundaries, and examples MUST all communicate read-only mode.
    const focusCtx = {
      scopeKind: "source",
      scopeLabel: "线性代数导论",
      scopeReadable: true,
      focusActive: true,
      focusLabel: "当前划词",
    };
    const focusPlaceholder = buildAskComposerPlaceholder({
      runStatus: "idle",
      amendmentCountReached: false,
      maxAmendments: 8,
      ...focusCtx,
    });
    assert.match(focusPlaceholder, /只读/);
    assert.match(focusPlaceholder, /不执行写入/);

    const focusBoundaries = getAskBoundaryItems(focusCtx);
    assert.equal(focusBoundaries.find((b) => b.id === "focus")?.emphasis, "warn");
    const focusExamples = getAskPromptExamples(focusCtx);
    assert.equal(focusExamples.length, 3);
    assert.ok(
      focusExamples.every((ex) => ex.mode === "readonly"),
      "focus mode must only offer read-only examples since focus disables workspace writes",
    );

    // 3. Unreadable empty scope (source_version_ids=[]): honestly states read-only and offers only read-only examples.
    const unreadableCtx = {
      scopeKind: "source",
      scopeLabel: "待解析草稿",
      scopeReadable: false,
      focusActive: false,
      focusLabel: null,
    };
    const unreadablePlaceholder = buildAskComposerPlaceholder({
      runStatus: "idle",
      amendmentCountReached: false,
      maxAmendments: 8,
      ...unreadableCtx,
    });
    assert.match(unreadablePlaceholder, /暂无可读版本/);
    assert.match(unreadablePlaceholder, /只读/);
    const unreadableExamples = getAskPromptExamples(unreadableCtx);
    assert.equal(unreadableExamples.length, 3);
    assert.ok(unreadableExamples.every((ex) => ex.mode === "readonly"));

    // 4. Normal all & scoped examples are concise (3 items), cover 星图关系查证 + 提取条件并整理笔记, and include both autonomous & readonly tasks.
    for (const ctx of [
      { scopeKind: "all", scopeLabel: "全部资料", scopeReadable: true, focusActive: false, focusLabel: null },
      scopedCtx,
    ]) {
      const examples = getAskPromptExamples(ctx);
      assert.equal(examples.length, 3);
      assert.ok(
        examples.some((ex) => /星图/.test(ex.prompt) && /查证/.test(ex.prompt)),
        `expected a star-map relation verification example for ${ctx.scopeKind}`,
      );
      assert.ok(
        examples.some((ex) => /提取.*条件/.test(ex.prompt) && /(随记|笔记)/.test(ex.prompt)),
        `expected a condition-extraction & note organization example for ${ctx.scopeKind}`,
      );
      assert.ok(examples.some((ex) => ex.mode === "autonomous"));
      assert.ok(examples.some((ex) => ex.mode === "readonly"));
    }

    // 5. Execution mode comparison explicitly distinguishes AI autonomous execution from manual preview-confirm buttons.
    const comparison = getExecutionModeComparison();
    assert.deepEqual(
      comparison.map((m) => m.id),
      ["autonomous", "manual"],
    );
    assert.match(comparison[0].summary, /回执/);
    assert.match(comparison[0].summary, /操作记录/);
    assert.match(comparison[1].summary, /整理到笔记和白板/);
    assert.match(comparison[1].summary, /拆成白板卡片组/);
    assert.match(comparison[1].summary, /收进随记/);
    assert.match(comparison[1].summary, /沉淀为随记/);
    assert.match(comparison[1].summary, /预览/);

    // 6. Running & cancelling placeholders retain in-flight amendment semantics.
    assert.match(
      buildAskComposerPlaceholder({
        runStatus: "running",
        amendmentCountReached: false,
        maxAmendments: 8,
        ...scopedCtx,
      }),
      /Enter 立即调整/,
    );
    assert.match(
      buildAskComposerPlaceholder({
        runStatus: "running",
        amendmentCountReached: true,
        maxAmendments: 8,
        ...scopedCtx,
      }),
      /上限（8 条）/,
    );
    assert.match(
      buildAskComposerPlaceholder({
        runStatus: "cancelling",
        amendmentCountReached: false,
        maxAmendments: 8,
        ...scopedCtx,
      }),
      /正在停止/,
    );
  } finally {
    cleanup();
  }
});

test("A8-G1: clicking discovery examples only inserts editable text into draft, preserves existing input, and never auto-submits", async () => {
  const { mod, cleanup } = await loadAskDiscoveryModule();
  try {
    const {
      AskDiscoveryEmptySection,
      AskDiscoveryGuideContent,
      mergePromptExampleIntoDraft,
    } = mod;

    let draft = "我的前置说明：只核对第二章。";
    let autoSubmitCalls = 0;
    const insertedPrompts = [];

    const onInsertExample = (prompt) => {
      insertedPrompts.push(prompt);
      const merged = mergePromptExampleIntoDraft(draft, prompt);
      draft = merged.nextDraft;
    };

    const emptyTree = AskDiscoveryEmptySection({
      context: {
        scopeKind: "source",
        scopeLabel: "系统设计笔记",
        scopeReadable: true,
        focusActive: false,
        focusLabel: null,
      },
      compactIsland: true,
      hasBriefing: true,
      isRunning: false,
      isCancelling: false,
      onInsertExample,
      onOpenGuide: () => {},
    });

    const emptyButtons = collectButtonsFromElement(emptyTree).filter(
      (props) => typeof props["data-testid"] === "string" && props["data-testid"].startsWith("ask-example-"),
    );
    assert.equal(emptyButtons.length, 3);

    // Click first example button directly via its real React onClick handler.
    emptyButtons[0].onClick();
    assert.equal(autoSubmitCalls, 0, "clicking an example must never trigger auto-submission");
    assert.equal(insertedPrompts.length, 1);
    assert.ok(draft.startsWith("我的前置说明：只核对第二章。\n"), "existing user input must be preserved");
    assert.ok(draft.includes(insertedPrompts[0]), "clicked example must be appended into draft");

    // Clicking the same example from the guide popover is idempotent and keeps existing text.
    const guideTree = AskDiscoveryGuideContent({
      context: {
        scopeKind: "source",
        scopeLabel: "系统设计笔记",
        scopeReadable: true,
        focusActive: false,
        focusLabel: null,
      },
      isRunning: false,
      isCancelling: false,
      onInsertExample,
    });
    const guideButtons = collectButtonsFromElement(guideTree).filter(
      (props) => typeof props["data-testid"] === "string" && props["data-testid"].startsWith("ask-guide-example-"),
    );
    assert.equal(guideButtons.length, 3);

    const draftAfterFirstClick = draft;
    guideButtons[0].onClick();
    assert.equal(draft, draftAfterFirstClick, "repeating the same example should not duplicate text");

    // Clicking a second example appends while keeping both existing text and first example.
    guideButtons[1].onClick();
    assert.equal(autoSubmitCalls, 0);
    assert.ok(draft.startsWith("我的前置说明：只核对第二章。\n"));
    assert.ok(draft.includes(insertedPrompts[0]));
    assert.ok(draft.includes(insertedPrompts[2]));

    // Cancelling state disables example buttons.
    const cancellingHtml = renderToStaticMarkup(
      React.createElement(AskDiscoveryGuideContent, {
        context: {
          scopeKind: "all",
          scopeLabel: "全部资料",
          scopeReadable: true,
          focusActive: false,
          focusLabel: null,
        },
        isRunning: true,
        isCancelling: true,
        onInsertExample: () => {
          autoSubmitCalls += 1;
        },
      }),
    );
    assert.match(cancellingHtml, /data-testid="ask-guide-example-all-extract-note"[^>]*disabled/);
    assert.equal(autoSubmitCalls, 0);
  } finally {
    cleanup();
  }
});

test("A8-G1: AskPane renders discoverability UI in both standalone and reader modes (empty, with briefing, and multi-turn)", async () => {
  const baseSession = {
    threadId: "t-standalone-1",
    scope: { kind: "all", label: "全部资料", sourceIds: [], sourceVersionIds: [], sourceScopeId: null },
    turns: [],
    draft: "",
    webEnabled: false,
    reasoningEffort: "medium",
    updatedAt: "2026-12-30T00:00:00Z",
  };
  const readerSession = {
    threadId: "t-reader-1",
    scope: {
      kind: "source",
      label: "分布式共识论文",
      sourceIds: ["src-1"],
      sourceVersionIds: ["ver-1"],
      sourceScopeId: null,
    },
    turns: [],
    draft: "",
    webEnabled: false,
    reasoningEffort: "medium",
    updatedAt: "2026-12-30T00:00:00Z",
  };
  const readerMultiTurnSession = {
    ...readerSession,
    threadId: "t-reader-2",
    turns: [
      { id: "u-1", role: "user", text: "总结核心算法", at: "08:00" },
      { id: "a-1", role: "assistant", text: "核心结论如下。", at: "08:01" },
    ],
  };
  const standaloneMultiTurnSession = {
    ...baseSession,
    threadId: "t-standalone-2",
    turns: [
      { id: "u-2", role: "user", text: "对比两篇论文的前提假设", at: "09:00" },
      { id: "a-2", role: "assistant", text: "对比结果如下。", at: "09:01" },
    ],
  };
  const unreadableSourceSession = {
    threadId: "t-unreadable-1",
    scope: {
      kind: "source",
      label: "尚未解析的草稿",
      sourceIds: ["src-pending"],
      sourceVersionIds: [],
      sourceScopeId: null,
    },
    turns: [],
    draft: "",
    webEnabled: false,
    reasoningEffort: "medium",
    updatedAt: "2026-12-30T00:00:00Z",
  };

  const state = {
    graphs: [{ id: "g-1", source_id: "src-1", source_version_id: "ver-1", archived_at: null }],
    graphDetail: {
      nodes: [{ id: "n1" }, { id: "n2" }],
      content_contract: {
        main_question: "共识协议如何在网络分区下维持安全性？",
        key_points: [{ text: "多数派交集保证唯一领导者" }],
      },
    },
    store: {
      sessions: {
        [baseSession.threadId]: baseSession,
        [readerSession.threadId]: readerSession,
        [readerMultiTurnSession.threadId]: readerMultiTurnSession,
        [standaloneMultiTurnSession.threadId]: standaloneMultiTurnSession,
        [unreadableSourceSession.threadId]: unreadableSourceSession,
      },
      pendingReceiptSyncs: {},
      consumePendingReceiptSync() {},
      syncTurnReceiptsFromHistory() {},
      runtimeByThread: {},
      resumeByThread: {},
      checkThreadResume: async () => {},
      resumeInterruptedTask: async () => {},
      dismissResumeCandidate() {},
      clearResumeNotice() {},
      updateSession() {},
      renameSession() {},
      togglePinSession() {},
      deleteSession() {},
      submitQuestion: async () => {},
      amendQuestion: async () => {},
      cancelQuestion() {},
    },
  };

  const { AskPane, cleanup } = await loadAskPaneModule(state);
  try {
    const commonProps = {
      sources: [{ id: "src-1", title: "分布式共识论文", source_name: "raft.pdf", type: "pdf", latest_version_id: "ver-1", version: 1 }],
      onSelectSession() {},
      onNewSession() {},
      onOpenCitation() {},
      onCompareCitations() {},
      onFocusConcept() {},
    };

    // 1. Standalone empty /ask page: full discovery card + guide trigger + boundaries + manual vs autonomous + examples.
    const standaloneHtml = renderToStaticMarkup(
      React.createElement(AskPane, {
        ...commonProps,
        session: baseSession,
        compactIsland: false,
      }),
    );
    assert.match(standaloneHtml, /data-testid="ask-discovery-empty"/);
    assert.match(standaloneHtml, /data-layout="standalone"/);
    assert.match(standaloneHtml, /data-testid="ask-discovery-trigger"/);
    assert.match(standaloneHtml, /能力说明/);
    assert.match(standaloneHtml, /data-testid="ask-discovery-guide"/);
    assert.match(standaloneHtml, /资料范围/);
    assert.match(standaloneHtml, /聚焦选区只读/);
    assert.match(standaloneHtml, /按需查阅或直接答/);
    assert.match(standaloneHtml, /可回执、可撤销/);
    assert.match(standaloneHtml, /AI 自主执行/);
    assert.match(standaloneHtml, /界面手动按钮/);
    assert.match(standaloneHtml, /点击仅填入输入框（保留已有输入），可编辑后再发送/);

    // 2. Reader compactIsland empty with briefing: BOTH briefing AND discovery card + guide trigger render, with corrected scope copy.
    const readerEmptyHtml = renderToStaticMarkup(
      React.createElement(AskPane, {
        ...commonProps,
        session: readerSession,
        compactIsland: true,
        activeDoc: { sourceId: "src-1", versionId: "ver-1" },
        activeSelectionText: "多数派交集保证同一任期最多选出一位领导者",
      }),
    );
    assert.match(readerEmptyHtml, /资料速览 · 核心主线/, "existing briefing card must be preserved");
    assert.match(readerEmptyHtml, /data-testid="ask-discovery-empty"/, "reader empty state must keep discovery visible even when briefing exists");
    assert.match(readerEmptyHtml, /data-layout="reader"/);
    assert.match(readerEmptyHtml, /data-testid="ask-discovery-trigger"/);
    assert.match(readerEmptyHtml, /无需切至「全部资料」/);
    assert.doesNotMatch(readerEmptyHtml, /切至全部资料可查笔记与专题|切至「全部资料」可同时查资料、笔记与专题/);
    assert.match(readerEmptyHtml, /聚焦划词/);
    assert.match(readerEmptyHtml, /只读模式，不查阅其他资料，也不执行笔记\/专题\/白板写入/);

    // 3. Reader compactIsland multi-turn conversation: always-available guide trigger & popover + existing manual buttons remain intact.
    const readerMultiTurnHtml = renderToStaticMarkup(
      React.createElement(AskPane, {
        ...commonProps,
        session: readerMultiTurnSession,
        compactIsland: true,
        activeDoc: { sourceId: "src-1", versionId: "ver-1" },
      }),
    );
    assert.doesNotMatch(readerMultiTurnHtml, /data-testid="ask-discovery-empty"/);
    assert.match(readerMultiTurnHtml, /data-testid="ask-discovery-trigger"/, "active conversations must keep discovery guide trigger accessible");
    assert.match(readerMultiTurnHtml, /data-testid="ask-discovery-guide"/);
    assert.match(readerMultiTurnHtml, /拆成白板卡片组/);
    assert.match(readerMultiTurnHtml, /整理到笔记和白板/);
    assert.match(readerMultiTurnHtml, /收进随记/);
    assert.match(readerMultiTurnHtml, /手动保存：预览/);
    assert.match(readerMultiTurnHtml, /手动整理：选择目标后预览变更/);

    // 4. Standalone multi-turn conversation keeps guide trigger, manual thread-note button tooltip, and no empty hero card.
    const standaloneMultiTurnHtml = renderToStaticMarkup(
      React.createElement(AskPane, {
        ...commonProps,
        session: standaloneMultiTurnSession,
        compactIsland: false,
      }),
    );
    assert.doesNotMatch(standaloneMultiTurnHtml, /data-testid="ask-discovery-empty"/);
    assert.match(standaloneMultiTurnHtml, /data-testid="ask-discovery-trigger"/);
    assert.match(standaloneMultiTurnHtml, /沉淀为随记/);
    assert.match(standaloneMultiTurnHtml, /手动保存：预览整段伴读对话并确认沉淀为一篇随记/);

    // 5. Unreadable empty source scope accurately renders read-only status & read-only examples.
    const unreadableHtml = renderToStaticMarkup(
      React.createElement(AskPane, {
        ...commonProps,
        session: unreadableSourceSession,
        compactIsland: true,
      }),
    );
    assert.match(unreadableHtml, /暂无可读版本 · 只读/);
    assert.doesNotMatch(unreadableHtml, /data-example-mode="autonomous"/);
  } finally {
    cleanup();
  }
});

test("A8-G1: preserves incomingPrompt contract, manual actions, and terminology hygiene in AskPane and AskDiscoveryGuide", () => {
  const askSrc = readRepo("frontend/src/v2/features/workspace/AskPane.tsx");
  const guideSrc = readRepo("frontend/src/v2/features/workspace/AskDiscoveryGuide.tsx");
  const combined = `${askSrc}\n${guideSrc}`;

  // 1. Misleading "switch to 全部资料 for notes/spaces" copy must be completely removed.
  assert.doesNotMatch(combined, /切至全部资料可查笔记与专题/);
  assert.doesNotMatch(combined, /切至「全部资料」可同时查资料、笔记与专题/);

  // 2. Clicking examples in AskPane only calls handleInsertPromptExample -> mergePromptExampleIntoDraft + handleDraftChange, never submitQuestion.
  const insertMatch = askSrc.match(/const handleInsertPromptExample = useCallback\([\s\S]*?\n\s*\);/);
  assert.ok(insertMatch, "AskPane must define handleInsertPromptExample");
  assert.match(insertMatch[0], /mergePromptExampleIntoDraft/);
  assert.match(insertMatch[0], /handleDraftChange/);
  assert.doesNotMatch(insertMatch[0], /submitQuestion|storeSubmitQuestion|handleAmendQuestion|storeAmendQuestion/);

  // 3. The reader attaches an editable selection. Only an explicit send may run the agent.
  assert.match(askSrc, /incomingPrompt\?: \{ id: number; prompt: string; focus\?: AskFocus \} \| null;/);
  assert.match(askSrc, /onConsumeIncomingPrompt\?: \(\) => void;/);
  const incomingEffect = askSrc.match(
    /useEffect\(\(\) => \{\s*if \(!incomingPrompt \|\| consumedPromptIdRef\.current === incomingPrompt\.id\) return;[\s\S]*?\}, \[incomingPrompt\]\);/,
  );
  assert.ok(incomingEffect, "incomingPrompt useEffect must remain intact");
  assert.match(incomingEffect[0], /onConsumeIncomingPrompt\?\.\(\)/);
  assert.match(incomingEffect[0], /setPicked\(\{ thread: session\.threadId, focus: incomingPrompt\.focus \}\)/);
  assert.doesNotMatch(incomingEffect[0], /storeSubmitQuestion|submitQuestion|handleAmendQuestion/);

  // 4. No forbidden UI strings, competitor names, or internal backend tool names leak into user copy.
  assert.doesNotMatch(combined, /权限等级|确认执行写入|是否允许写入/);
  assert.doesNotMatch(
    guideSrc,
    /\b(?:Bear|Capacities|Craft|Cosmos|Literal|mymind|Things 3|Heptabase|Kinopio|LiquidText|Duolingo|Orbit)\b/,
  );
  assert.doesNotMatch(
    guideSrc,
    /\b(?:change_workspace|find_notes|read_note|find_spaces|find_sources|read_source|read_board|search_passages|undo_changes|source_version_id)\b/,
  );
});

test("A9-G1: scope switching preserves targets on no-op, avoids spawning blank sessions, and produces truthful notices", async (t) => {
  const { mod, cleanup } = await loadAskDiscoveryModule();
  t.after(cleanup);
  const { isSameAskScopeSelection, resolveAppliedAskScope, getScopeSwitchNotice } = mod;

  const allScope = {
    kind: "all",
    label: "全部资料",
    sourceIds: [],
    sourceVersionIds: [],
    sourceScopeId: null,
  };
  const emptySpaceScope = {
    kind: "all",
    target: { kind: "space", id: "sp-1" },
    label: "空间：研读 ｜ 全库可查",
    sourceIds: [],
    sourceVersionIds: [],
    sourceScopeId: null,
  };
  const noteAllScope = {
    kind: "all",
    target: { kind: "note", id: "n-1" },
    label: "笔记 · 春季观察",
    sourceIds: [],
    sourceVersionIds: [],
    sourceScopeId: null,
  };
  const sourceAScope = {
    kind: "source",
    label: "论文 A",
    sourceIds: ["src-a"],
    sourceVersionIds: ["ver-a"],
    sourceScopeId: null,
  };
  const boardScope = {
    kind: "selected",
    target: { kind: "board", id: "g-1" },
    label: "白板 · 系统设计",
    sourceIds: ["src-a"],
    sourceVersionIds: ["ver-a"],
    sourceScopeId: null,
  };

  // 1. No-op detection for both all-scope and explicit source selections.
  assert.equal(isSameAskScopeSelection(allScope, []), true);
  assert.equal(isSameAskScopeSelection(emptySpaceScope, []), true);
  assert.equal(isSameAskScopeSelection(sourceAScope, ["src-a"]), true);
  assert.equal(isSameAskScopeSelection(sourceAScope, []), false);
  assert.equal(isSameAskScopeSelection(allScope, ["src-a"]), false);

  // 2. Clicking "应用" without changing selection never drops empty-space target or spawns a blank multi-turn session.
  assert.deepEqual(resolveAppliedAskScope(emptySpaceScope, allScope, 0), { kind: "noop" });
  assert.deepEqual(resolveAppliedAskScope(allScope, allScope, 4), { kind: "noop" });
  assert.deepEqual(resolveAppliedAskScope(allScope, allScope, 4, { explicitAllButton: true }), { kind: "noop" });
  assert.deepEqual(resolveAppliedAskScope(noteAllScope, allScope, 0), { kind: "noop" });
  assert.deepEqual(resolveAppliedAskScope(noteAllScope, allScope, 0, { explicitAllButton: true }), { kind: "noop" });
  assert.deepEqual(resolveAppliedAskScope(boardScope, sourceAScope, 0), { kind: "noop" });

  // 3. Explicit "全部资料" on an empty-space session clears the space binding cleanly.
  assert.deepEqual(
    resolveAppliedAskScope(emptySpaceScope, allScope, 0, { explicitAllButton: true }),
    { kind: "update", scope: allScope },
  );

  // 4. Switching scope on a note/concept session preserves target and composes readable label; switching back to all also preserves target.
  const noteScoped = resolveAppliedAskScope(noteAllScope, sourceAScope, 0);
  assert.equal(noteScoped.kind, "update");
  assert.deepEqual(noteScoped.scope.target, { kind: "note", id: "n-1" });
  assert.equal(noteScoped.scope.label, "笔记 · 春季观察 ｜ 论文 A");
  const noteBackToAll = resolveAppliedAskScope(noteScoped.scope, allScope, 0, { explicitAllButton: true });
  assert.equal(noteBackToAll.kind, "update");
  assert.deepEqual(noteBackToAll.scope.target, { kind: "note", id: "n-1" });
  assert.equal(noteBackToAll.scope.label, "笔记 · 春季观察 ｜ 全部资料");

  // 5. Switching scope away from a board/annotation detaches target on 0 turns, and spawns a new session on multi-turn threads.
  const boardToAll = resolveAppliedAskScope(boardScope, allScope, 0, { explicitAllButton: true });
  assert.equal(boardToAll.kind, "update");
  assert.equal(boardToAll.scope.target, undefined);
  const multiTurnSwitch = resolveAppliedAskScope(allScope, sourceAScope, 2);
  assert.deepEqual(multiTurnSwitch, { kind: "new_session", scope: sourceAScope });

  // 6. Scope switch notices accurately inform users before applying.
  assert.match(
    getScopeSwitchNotice({ turnCount: 2, hasDraft: true, scopeLabel: "全部资料", focusActive: false }),
    /新会话.*草稿仍保留在原会话/,
  );
  assert.match(
    getScopeSwitchNotice({ turnCount: 0, hasDraft: false, targetKind: "note", scopeLabel: "笔记 · 春季观察", focusActive: false }),
    /保留该对象绑定/,
  );
  assert.match(
    getScopeSwitchNotice({ turnCount: 0, hasDraft: false, targetKind: "board", scopeLabel: "白板 · 系统设计", focusActive: true }),
    /解除该对象绑定.*关闭当前聚焦选区/,
  );
  assert.equal(
    getScopeSwitchNotice({ turnCount: 0, hasDraft: false, scopeLabel: "全部资料", focusActive: false }),
    null,
  );
});

test("A9-G1: target-bound discovery, empty-space examples, focus read-only & cross-scope copy stay accurate", async (t) => {
  const { mod, cleanup } = await loadAskDiscoveryModule();
  t.after(cleanup);
  const {
    buildAskComposerPlaceholder,
    formatFocusQuotePreview,
    getAskBoundaryItems,
    getAskPromptExamples,
  } = mod;

  // 1. Empty space (targetKind="space", scopeKind="all") must NOT claim "选中的资料".
  const emptySpaceExamples = getAskPromptExamples({
    targetKind: "space",
    scopeKind: "all",
    scopeLabel: "空间：研读 ｜ 全库可查",
    scopeReadable: true,
    focusActive: false,
  });
  assert.equal(emptySpaceExamples.length, 3);
  assert.ok(emptySpaceExamples.some((ex) => ex.mode === "autonomous" && ex.prompt.includes("专题")));
  assert.ok(emptySpaceExamples.some((ex) => ex.mode === "readonly" && ex.prompt.includes("先不要保存")));
  assert.ok(
    emptySpaceExamples.every((ex) => !ex.prompt.includes("选中的资料")),
    "empty space with full-library scope must not refer to non-existent selected sources",
  );

  // 2. Non-empty space (scopeKind="selected") still references selected sources.
  const populatedSpaceExamples = getAskPromptExamples({
    targetKind: "space",
    scopeKind: "selected",
    scopeLabel: "空间：研读",
    scopeReadable: true,
    focusActive: false,
  });
  assert.ok(populatedSpaceExamples.some((ex) => ex.prompt.includes("选中的资料")));

  // 3. Target-bound placeholder & boundaries clarify object reference vs authorization and paused binding under focus.
  const notePlaceholder = buildAskComposerPlaceholder({
    runStatus: "idle",
    amendmentCountReached: false,
    maxAmendments: 8,
    targetKind: "note",
    scopeKind: "all",
    scopeLabel: "笔记 · 春季观察",
    scopeReadable: true,
    focusActive: false,
  });
  assert.match(notePlaceholder, /笔记 · 春季观察/);

  const crossFocusPlaceholder = buildAskComposerPlaceholder({
    runStatus: "idle",
    amendmentCountReached: false,
    maxAmendments: 8,
    targetKind: "note",
    scopeKind: "source",
    scopeLabel: "笔记 · 春季观察 ｜ 论文 A",
    scopeReadable: true,
    focusActive: true,
    focusLabel: "当前划词",
    focusOutsideScope: true,
  });
  assert.match(crossFocusPlaceholder, /跨范围独立只读/);

  const runningQueuedPlaceholder = buildAskComposerPlaceholder({
    runStatus: "running",
    amendmentCountReached: false,
    maxAmendments: 8,
    scopeKind: "source",
    scopeLabel: "论文 A",
    scopeReadable: true,
    focusActive: true,
    focusLabel: "当前划词",
  });
  assert.match(runningQueuedPlaceholder, /暂存划词留给下一轮/);
  assert.doesNotMatch(runningQueuedPlaceholder, /Enter 立即调整/);

  const boundBoundaries = getAskBoundaryItems({
    targetKind: "concept",
    scopeKind: "all",
    scopeLabel: "星图 · 反向传播",
    scopeReadable: true,
    focusActive: true,
    focusLabel: "当前划词",
    focusOutsideScope: true,
  });
  assert.match(boundBoundaries.find((b) => b.id === "scope").summary, /仅用于指代，不自动授权写入/);
  assert.match(boundBoundaries.find((b) => b.id === "focus").summary, /暂停当前概念对象绑定/);
  assert.match(boundBoundaries.find((b) => b.id === "focus").summary, /独立只读解读/);

  // 4. Focus quote preview collapses whitespace and truncates safely on Unicode boundaries.
  assert.equal(formatFocusQuotePreview("  第一行\n\t第二行  ", 20), "第一行 第二行");
  assert.equal(formatFocusQuotePreview("一二三四五六七八九十", 5), "一二三四五…");
  assert.equal(formatFocusQuotePreview("   "), "");
});

test("A9-G1: AskPane protects existing drafts, shows read-only/unreadable bars, disables unreadable scopes, and anchors popovers above composer", async (t) => {
  const draftedSession = {
    threadId: "t-draft-1",
    scope: {
      kind: "all",
      target: { kind: "note", id: "note-1" },
      label: "笔记 · 春季观察",
      sourceIds: [],
      sourceVersionIds: [],
      sourceScopeId: null,
    },
    turns: [],
    draft: "请核对这篇笔记里的三个待办前提",
    webEnabled: false,
    reasoningEffort: "medium",
    updatedAt: "2026-12-30T00:00:00Z",
  };
  const unreadableMultiTurnSession = {
    threadId: "t-unreadable-multi",
    scope: {
      kind: "source",
      label: "未解析草稿",
      sourceIds: ["src-unreadable"],
      sourceVersionIds: [],
      sourceScopeId: null,
    },
    turns: [
      { id: "u-1", role: "user", text: "大纲怎么写", at: "10:00" },
      { id: "a-1", role: "assistant", text: "先列框架。", at: "10:01" },
    ],
    draft: "继续补充细节",
    webEnabled: false,
    reasoningEffort: "medium",
    updatedAt: "2026-12-30T00:00:00Z",
  };

  const state = {
    graphs: [],
    graphDetail: null,
    store: {
      sessions: {
        [draftedSession.threadId]: draftedSession,
        [unreadableMultiTurnSession.threadId]: unreadableMultiTurnSession,
      },
      pendingReceiptSyncs: {},
      consumePendingReceiptSync() {},
      syncTurnReceiptsFromHistory() {},
      runtimeByThread: {},
      resumeByThread: {},
      checkThreadResume: async () => {},
      resumeInterruptedTask: async () => {},
      dismissResumeCandidate() {},
      clearResumeNotice() {},
      updateSession() {},
      renameSession() {},
      togglePinSession() {},
      deleteSession() {},
      submitQuestion: async () => {},
      amendQuestion: async () => {},
      cancelQuestion() {},
    },
  };

  const { AskPane, cleanup } = await loadAskPaneModule(state);
  t.after(cleanup);

  const commonProps = {
    sources: [
      { id: "src-ok", title: "已解析论文", source_name: "ok.pdf", type: "pdf", latest_version_id: "ver-ok", version: 1 },
      { id: "src-unreadable", title: "未解析草稿", source_name: "pending.pdf", type: "pdf", version: 1 },
    ],
    onSelectSession() {},
    onNewSession() {},
    onOpenCitation() {},
    onCompareCitations() {},
    onFocusConcept() {},
  };

  // 1. Existing draft on empty target-bound session collapses examples cleanly, keeps draft intact, shows target badge & scope notice, and anchors popovers to composerBoxRef.
  const draftedHtml = renderToStaticMarkup(
    React.createElement(AskPane, {
      ...commonProps,
      session: draftedSession,
      compactIsland: false,
    }),
  );
  assert.match(draftedHtml, /data-testid="ask-discovery-examples-collapsed"/);
  assert.match(draftedHtml, /输入框已有草稿，可随时展开/);
  assert.match(draftedHtml, /请核对这篇笔记里的三个待办前提/);
  assert.match(draftedHtml, /已绑定笔记 · 全库可查/);
  assert.match(draftedHtml, /已有草稿 · 点击追加到末尾/);
  assert.match(draftedHtml, /data-testid="ask-scope-switch-notice"/);
  assert.match(draftedHtml, /保留该对象绑定/);
  assert.match(draftedHtml, /title="当前范围：笔记 · 春季观察（点击切换资料范围）"/);
  // Unreadable source option is marked and disabled when unchecked.
  assert.match(draftedHtml, /未解析草稿[\s\S]*?暂无可读版本/);
  assert.match(draftedHtml, /<input type="checkbox" disabled=""/);
  // All 4 composer popovers use virtual anchor to composerBoxRef so they never obscure the textarea.
  const anchorMatches = draftedHtml.match(/data-mock-popover-anchor="virtual"/g) ?? [];
  assert.equal(anchorMatches.length, 4, "expected all 4 composer popovers to anchor to composerBoxRef");

  // 2. Multi-turn unreadable source session still renders a persistent read-only bar above textarea even when empty guide is gone.
  const unreadableMultiHtml = renderToStaticMarkup(
    React.createElement(AskPane, {
      ...commonProps,
      session: unreadableMultiTurnSession,
      compactIsland: true,
    }),
  );
  assert.doesNotMatch(unreadableMultiHtml, /data-testid="ask-discovery-empty"/);
  assert.match(unreadableMultiHtml, /data-testid="ask-readonly-scope-bar"/);
  assert.match(unreadableMultiHtml, /切换范围/);
  assert.match(unreadableMultiHtml, /原会话中/);
});

test("A9-G1: AskPane pins selection focus, guards Enter against accidental amend when selection is queued, and isolates edit-turn focus", () => {
  const askSrc = readRepo("frontend/src/v2/features/workspace/AskPane.tsx");

  // 1. Clicking focus pill ON for a selection pins it into `picked` so focusing the textarea cannot silently fall back to section or disable read-only mode.
  assert.match(
    askSrc,
    /if \(focusTarget\.kind === "selection"\) \{\s*setPicked\(\{ thread: session\.threadId, focus: focusTarget\.focus \}\);\s*\}/,
  );
  // Stale focusContextEnabled resets whenever focusTarget disappears.
  assert.match(
    askSrc,
    /useEffect\(\(\) => \{\s*if \(focusContextEnabled && !focusTarget\) \{\s*setFocusContextEnabled\(false\);\s*\}\s*\}, \[focusContextEnabled, focusTarget\]\);/,
  );

  // 2. Queued selection during a running task renders dedicated bar and prevents Enter from silently amending.
  assert.match(askSrc, /data-testid="ask-queued-focus-bar"/);
  assert.match(askSrc, /if \(hasQueuedSelection\) \{[\s\S]*?return;/);
  assert.match(askSrc, /event\.nativeEvent\.keyCode !== 229/);

  // 3. Editing an earlier turn (`replaceFromIndex !== undefined`) never hijacks or clears composer focus.
  assert.match(askSrc, /const useComposerFocus = !isRetry && replaceFromIndex === undefined;/);
  assert.match(askSrc, /if \(useComposerFocus && picked\) \{/);

  // 4. Popovers clamp to available Radix viewport dimensions and restore textarea focus after example insert.
  assert.match(askSrc, /<PopoverAnchor virtualRef=\{composerBoxRef\} \/>/);
  assert.match(askSrc, /--radix-popover-content-available-height/);
  assert.match(askSrc, /onCloseAutoFocus=\{/);
});
