import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import {
  deriveAgentProgress,
  describeExecutionTraceStep,
  isModelPlanStep,
  isReuseStep,
  isToolCallStep,
} from "../src/v2/lib/agentProgress.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, "..");
const repoRoot = path.resolve(frontendRoot, "..");

// Intentionally matches ask-telemetry.test.mjs's exact React & Lucide stubs so
// any accidental extra lucide-react or React hook import is caught here too.
const COMPAT_LUCIDE_ICONS = [
  "Brain",
  "CheckCircle2",
  "Compass",
  "Cpu",
  "Database",
  "Globe",
  "Sparkles",
];

async function loadAgentTraceAccordion() {
  globalThis.__a5React = React;
  globalThis.__a5JsxRuntime = jsxRuntime;
  const lucideStub = COMPAT_LUCIDE_ICONS.map(
    (name) => `export function ${name}() { return null; }`,
  ).join("\n");
  const entryPath = path.join(
    repoRoot,
    "frontend/src/v2/features/workspace/AgentTraceAccordion.tsx",
  );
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
        name: "a5-test-stubs",
        setup(build) {
          build.onResolve({ filter: /^react$/ }, () => ({
            path: "react",
            namespace: "inline-stub",
          }));
          build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
            path: "react/jsx-runtime",
            namespace: "inline-stub",
          }));
          build.onResolve({ filter: /^lucide-react$/ }, () => ({
            path: "lucide-react",
            namespace: "inline-stub",
          }));
          build.onLoad({ filter: /.*/, namespace: "inline-stub" }, (args) => {
            if (args.path === "react") {
              return {
                contents:
                  "export default globalThis.__a5React; export const createElement = globalThis.__a5React.createElement;",
                loader: "js",
              };
            }
            if (args.path === "react/jsx-runtime") {
              return {
                contents:
                  "export const jsx = globalThis.__a5JsxRuntime.jsx; export const jsxs = globalThis.__a5JsxRuntime.jsxs; export const Fragment = globalThis.__a5JsxRuntime.Fragment;",
                loader: "js",
              };
            }
            return { contents: lucideStub, loader: "js" };
          });
        },
      },
    ],
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  const mod = await import(dataUrl);
  return mod.AgentTraceAccordion;
}

function splitOutsideDetails(html) {
  const idx = html.indexOf("<details");
  if (idx < 0) return { outside: html, inside: "" };
  return { outside: html.slice(0, idx), inside: html.slice(idx) };
}

test("A5-UI: deriveAgentProgress tracks multi-version model plans truthfully without guessing or inflating skipped steps", () => {
  const trace = [
    {
      type: "agent_plan",
      plan_version: 1,
      text: "先读取资料再跨区整理",
      steps: [
        { title: "阅读核心资料章节", status: "in_progress" },
        { title: "创建专题并新建笔记", status: "pending" },
        { title: "补充线索白板卡片", status: "pending" },
      ],
    },
    {
      type: "adjustment",
      text: "用户补充：先整理笔记和专题，白板改放最后",
    },
    {
      type: "agent_plan",
      plan_version: 2,
      text: "按补充要求调整步骤顺序",
      steps: [
        { title: "阅读核心资料章节", status: "completed" },
        { title: "联网补充背景", status: "skipped" },
        { title: "创建专题并新建笔记", status: "in_progress" },
        { title: "补充线索白板卡片", status: "pending" },
      ],
    },
  ];

  const liveProgress = deriveAgentProgress(trace, { live: true });
  assert.equal(liveProgress.shouldShowSummary, true);
  assert.equal(liveProgress.toolCallCount, 0);
  assert.equal(liveProgress.reuseCount, 0);
  assert.ok(liveProgress.plan);
  assert.equal(liveProgress.plan.version, 2);
  assert.equal(liveProgress.plan.revisionCount, 2);
  assert.equal(liveProgress.plan.latestNote, "按补充要求调整步骤顺序");
  assert.equal(liveProgress.plan.total, 4);
  assert.equal(liveProgress.plan.completed, 1);
  assert.equal(liveProgress.plan.skipped, 1);
  assert.equal(liveProgress.plan.inProgress, 1);
  assert.equal(liveProgress.plan.pending, 1);
  assert.equal(liveProgress.plan.activeStep?.title, "创建专题并新建笔记");
  assert.equal(liveProgress.plan.allModelStepsResolved, false);
  assert.equal(liveProgress.plan.allModelStepsCompleted, false);
  assert.deepEqual(liveProgress.adjustments, [
    "用户补充：先整理笔记和专题，白板改放最后",
  ]);
  assert.equal(liveProgress.persistence.state, "read_only");
  assert.equal(liveProgress.persistence.hasRealCommit, false);

  // History view with trailing done MUST NOT rewrite unfinished plan steps to completed.
  const historyWithDone = deriveAgentProgress(
    [...trace, { type: "done", text: "输出已截断", tokens: 3200, model_calls: 2, usage_complete: true }],
    { live: false },
  );
  assert.equal(historyWithDone.hasDoneStep, true);
  assert.equal(historyWithDone.plan?.completed, 1);
  assert.equal(historyWithDone.plan?.inProgress, 1);
  assert.equal(historyWithDone.plan?.pending, 1);
  assert.equal(historyWithDone.plan?.allModelStepsResolved, false);
  assert.equal(historyWithDone.persistence.hasRealCommit, false);

  // Malformed step items must not crash or inflate completed count.
  const malformed = deriveAgentProgress([
    {
      type: "agent_plan",
      plan_version: -1,
      steps: [
        { title: "有效步骤", status: "unknown_status" },
        { title: "   ", status: "completed" },
        null,
      ],
    },
  ]);
  assert.equal(malformed.plan?.version, null);
  assert.equal(malformed.plan?.total, 1);
  assert.equal(malformed.plan?.completed, 0);
  assert.equal(malformed.plan?.pending, 1);
});

test("A5-UI: tool call count excludes reuse, model plans, adjustments, recoveries, llm, and done", () => {
  const trace = [
    { type: "llm", text: "请求模型 · 第 1 轮" },
    {
      type: "agent_plan",
      plan_version: 1,
      steps: [{ title: "读取原文", status: "in_progress" }],
    },
    {
      type: "tool",
      tool: "update_plan",
      tool_name: "update_plan",
      text: "更新模型计划",
      steps: [{ title: "读取原文", status: "in_progress" }],
    },
    { type: "tool", tool: "read_source", ok: true, status: "read", areas: ["资料"], summary: "读取第 1 段原文" },
    { type: "info", text: "复用本轮未变化的读取结果", detail: "read_source" },
    { type: "reuse", text: "复用已读取的笔记列表", detail: "find_notes" },
    { type: "adjustment", text: "改由专题归类整理" },
    { type: "recovery", text: "笔记有更新，重读后重试" },
    { type: "tool", tool: "read_note", ok: true, status: "read", areas: ["笔记"], summary: "重新读取笔记" },
    {
      type: "tool",
      tool: "change_workspace",
      ok: true,
      status: "committed",
      areas: ["笔记", "专题"],
      summary: "创建笔记《检索综述》并归入专题《RAG》",
    },
    { type: "done", text: "回答完成", tokens: 6400, model_calls: 3, usage_complete: true },
  ];

  assert.equal(isModelPlanStep(trace[1]), true);
  assert.equal(isModelPlanStep(trace[2]), true);
  assert.equal(isToolCallStep(trace[1]), false);
  assert.equal(isToolCallStep(trace[2]), false);
  assert.equal(isReuseStep(trace[4]), true);
  assert.equal(isReuseStep(trace[5]), true);
  assert.equal(isToolCallStep(trace[4]), false);
  assert.equal(isToolCallStep(trace[5]), false);
  assert.equal(isToolCallStep(trace[3]), true);
  assert.equal(isToolCallStep(trace[8]), true);
  assert.equal(isToolCallStep(trace[9]), true);

  const progress = deriveAgentProgress(trace, { live: false });
  assert.equal(progress.toolCallCount, 3);
  assert.equal(progress.reuseCount, 2);
});

test("A5-UI: separates model-marked plan completion and done from real backend persistence across all tool statuses", () => {
  // 1. Plan all completed + done, but ONLY reads -> NEVER committed!
  const readOnlyDone = deriveAgentProgress(
    [
      {
        type: "agent_plan",
        plan_version: 1,
        steps: [
          { title: "检索原文", status: "completed" },
          { title: "核对已有笔记", status: "completed" },
        ],
      },
      { type: "tool", tool: "read_source", ok: true, status: "read", areas: ["资料"], summary: "读取原文" },
      { type: "done", text: "回答完成", tokens: 4200, model_calls: 2, usage_complete: true },
    ],
    { live: false },
  );
  assert.equal(readOnlyDone.plan?.allModelStepsCompleted, true);
  assert.equal(readOnlyDone.hasDoneStep, true);
  assert.equal(readOnlyDone.persistence.state, "read_only");
  assert.equal(readOnlyDone.persistence.hasRealCommit, false);
  assert.deepEqual(readOnlyDone.persistence.committedAreas, []);

  // 2. Plan all completed + done, but write FAILED (and ok:false overrides malformed status) -> failed!
  const failedDespiteDone = deriveAgentProgress(
    [
      {
        type: "agent_plan",
        plan_version: 1,
        steps: [
          { title: "整理白板", status: "completed" },
        ],
      },
      {
        type: "tool",
        tool: "change_workspace",
        ok: false,
        status: "committed",
        areas: ["白板"],
        summary: "白板卡片版本冲突，未提交",
      },
      { type: "done", text: "回答完成", tokens: 5000, model_calls: 2, usage_complete: true },
    ],
    { live: false },
  );
  assert.equal(failedDespiteDone.persistence.state, "failed");
  assert.equal(failedDespiteDone.persistence.hasRealCommit, false);
  assert.equal(failedDespiteDone.persistence.hasUnresolvedFailure, true);
  assert.deepEqual(failedDespiteDone.persistence.failedAreas, ["白板"]);
  assert.equal(failedDespiteDone.blockage?.severity, "danger");
  assert.equal(failedDespiteDone.blockage?.text, "白板卡片版本冲突，未提交");

  // 3. Cross-area real commits deduplicate areas in encounter order.
  const crossAreaCommitted = deriveAgentProgress(
    [
      {
        type: "agent_plan",
        plan_version: 1,
        steps: [
          { title: "新建笔记并归入专题", status: "completed" },
          { title: "同步线索到白板", status: "completed" },
        ],
      },
      {
        type: "tool",
        tool: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["笔记", "专题"],
        summary: "创建笔记《向量检索》并归入专题《RAG》",
      },
      {
        type: "tool",
        tool: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["专题", "白板"],
        summary: "向白板添加 2 张关联卡片",
      },
      { type: "done", text: "回答完成", tokens: 9100, model_calls: 3, usage_complete: true },
    ],
    { live: false },
  );
  assert.equal(crossAreaCommitted.persistence.state, "committed");
  assert.equal(crossAreaCommitted.persistence.hasRealCommit, true);
  assert.equal(crossAreaCommitted.persistence.committedSteps.length, 2);
  assert.deepEqual(crossAreaCommitted.persistence.committedAreas, ["笔记", "专题", "白板"]);

  // 4. Partial commit: first write committed on 笔记, second failed on 白板, followed by done.
  const partialCommit = deriveAgentProgress(
    [
      {
        type: "tool",
        tool: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["笔记"],
        summary: "已创建笔记《实验记录》",
      },
      {
        type: "tool",
        tool: "change_workspace",
        ok: false,
        status: "failed",
        areas: ["白板"],
        summary: "未定位到目标白板，未提交",
      },
      { type: "done", text: "回答完成", tokens: 7200, model_calls: 3, usage_complete: true },
    ],
    { live: false },
  );
  assert.equal(partialCommit.persistence.state, "partial_commit");
  assert.deepEqual(partialCommit.persistence.committedAreas, ["笔记"]);
  assert.deepEqual(partialCommit.persistence.failedAreas, ["白板"]);
  assert.equal(partialCommit.persistence.hasUnresolvedFailure, true);
  assert.equal(partialCommit.blockage?.severity, "danger");

  // 5. Undone & unchanged are distinct from committed.
  const undoneOnly = deriveAgentProgress([
    {
      type: "tool",
      tool: "undo_changes",
      ok: true,
      status: "undone",
      areas: ["笔记", "专题"],
      summary: "已撤销上一组笔记与专题变更",
    },
  ]);
  assert.equal(undoneOnly.persistence.state, "undone");
  assert.equal(undoneOnly.persistence.hasRealCommit, false);
  assert.equal(undoneOnly.persistence.hasRealUndo, true);
  assert.deepEqual(undoneOnly.persistence.undoneAreas, ["笔记", "专题"]);

  const unchangedOnly = deriveAgentProgress([
    {
      type: "tool",
      tool: "change_workspace",
      ok: true,
      status: "unchanged",
      areas: ["专题"],
      summary: "目标条目已在专题中，无需变更",
    },
  ]);
  assert.equal(unchangedOnly.persistence.state, "unchanged");
  assert.equal(unchangedOnly.persistence.hasRealCommit, false);
  assert.equal(unchangedOnly.persistence.hasUnchanged, true);
  assert.deepEqual(unchangedOnly.persistence.unchangedAreas, ["专题"]);
});

test("A5-UI: distinguishes active/unresolved blockage from recovered retries", () => {
  // 1. Active recovery in live trace -> blockage visible as warn.
  const activeRecovery = deriveAgentProgress(
    [
      {
        type: "agent_plan",
        plan_version: 1,
        steps: [
          { title: "读取白板", status: "in_progress" },
          { title: "写入卡片", status: "pending" },
        ],
      },
      { type: "tool", tool: "read_board", ok: false, status: "failed", areas: ["白板"], summary: "白板需先确认版本" },
      { type: "recovery", text: "检测到白板版本偏移，正在重新定位后重试" },
    ],
    { live: true },
  );
  assert.equal(activeRecovery.blockage?.kind, "recovery");
  assert.equal(activeRecovery.blockage?.severity, "warn");
  assert.equal(activeRecovery.blockage?.text, "检测到白板版本偏移，正在重新定位后重试");

  // 2. Early failed write + recovery + later committed write on the same area -> resolved!
  const recoveredWrite = deriveAgentProgress(
    [
      {
        type: "tool",
        tool: "change_workspace",
        ok: false,
        status: "failed",
        areas: ["白板"],
        summary: "白板冲突，未提交",
      },
      { type: "recovery", text: "重新读取最新白板后重试写入" },
      { type: "tool", tool: "read_board", ok: true, status: "read", areas: ["白板"], summary: "读取最新白板" },
      {
        type: "tool",
        tool: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["白板"],
        summary: "已新增 2 张白板卡片",
      },
    ],
    { live: false },
  );
  assert.equal(recoveredWrite.blockage, null);
  assert.equal(recoveredWrite.persistence.state, "committed");
  assert.equal(recoveredWrite.persistence.hasUnresolvedFailure, false);
  assert.equal(recoveredWrite.recoveries.length, 1);

  // 3. Failed write + recovery + read-only tool ONLY (never retried write) -> STILL unresolved!
  const failedWriteOnlyReread = deriveAgentProgress(
    [
      {
        type: "tool",
        tool: "change_workspace",
        ok: false,
        status: "failed",
        areas: ["白板"],
        summary: "白板冲突，未提交",
      },
      { type: "recovery", text: "重新读取白板检查差异" },
      { type: "tool", tool: "read_board", ok: true, status: "read", areas: ["白板"], summary: "读取白板" },
      { type: "done", text: "回答完成" },
    ],
    { live: false },
  );
  assert.equal(failedWriteOnlyReread.persistence.state, "failed");
  assert.equal(failedWriteOnlyReread.persistence.hasUnresolvedFailure, true);
  assert.equal(failedWriteOnlyReread.blockage?.severity, "danger");

  // 4. Failed read-only tool + done (no writes) shows blockage without falsely claiming a write commit failed.
  const failedReadOnly = deriveAgentProgress(
    [
      { type: "tool", tool: "read_source", ok: false, status: "failed", areas: ["资料"], summary: "资料版本不可读" },
      { type: "done", text: "回答完成" },
    ],
    { live: false },
  );
  assert.equal(failedReadOnly.blockage?.severity, "danger");
  assert.equal(failedReadOnly.blockage?.text, "资料版本不可读");
  assert.equal(failedReadOnly.persistence.state, "read_only");
  assert.equal(failedReadOnly.persistence.hasWriteActivity, false);

  // 5. Recovered early failure + later unresolved failure on another area keeps only unresolved failure in unresolvedFailedSteps.
  const mixedRecoveryAndFailure = deriveAgentProgress(
    [
      { type: "tool", tool: "change_workspace", ok: false, status: "failed", areas: ["笔记"], summary: "笔记首次冲突" },
      { type: "recovery", text: "重读笔记后重试" },
      { type: "tool", tool: "change_workspace", ok: true, status: "committed", areas: ["笔记"], summary: "已更新笔记《note-taking 指南》" },
      { type: "tool", tool: "change_workspace", ok: false, status: "failed", areas: ["白板"], summary: "白板冲突未提交" },
    ],
    { live: false },
  );
  assert.equal(mixedRecoveryAndFailure.persistence.state, "partial_commit");
  assert.deepEqual(mixedRecoveryAndFailure.persistence.committedAreas, ["笔记"]);
  assert.deepEqual(mixedRecoveryAndFailure.persistence.failedAreas, ["白板"]);
  assert.equal(mixedRecoveryAndFailure.persistence.unresolvedFailedSteps.length, 1);
  assert.equal(mixedRecoveryAndFailure.persistence.unresolvedFailedSteps[0].summary, "白板冲突未提交");
  assert.equal(
    mixedRecoveryAndFailure.persistence.committedSteps[0].summary,
    "已更新笔记《note-taking 指南》",
    "normal hyphenated English words like note-taking must not be stripped as internal IDs",
  );

  // 6. Final-turn transport retry (BeforeStreamError) followed by done with no unresolved failure -> recovered, not active blockage.
  const finalTurnTransportRetry = deriveAgentProgress(
    [
      { type: "tool", tool: "change_workspace", ok: true, status: "committed", areas: ["笔记", "资料库"], summary: "已创建笔记并关联资料" },
      { type: "recovery", text: "连接中断，重试本轮模型请求，已执行操作不会重放" },
      { type: "done", text: "回答完成", tokens: 5200, model_calls: 2, usage_complete: false },
    ],
    { live: false },
  );
  assert.equal(finalTurnTransportRetry.blockage, null);
  assert.equal(finalTurnTransportRetry.recoveries.length, 1);
  assert.equal(finalTurnTransportRetry.persistence.state, "committed");
  assert.deepEqual(finalTurnTransportRetry.persistence.committedAreas, ["笔记", "资料库"]);

  // 7. Stopped trace (cancelled/timeout without done) after recovery keeps blockage visible alongside partial commits.
  const stoppedAfterRecovery = deriveAgentProgress(
    [
      {
        type: "agent_plan",
        plan_version: 1,
        text: "执行计划",
        steps: [
          { title: "整理笔记", status: "completed" },
          { title: "同步白板", status: "in_progress" },
        ],
      },
      { type: "tool", tool: "change_workspace", ok: true, status: "committed", areas: ["笔记"], summary: "已新建笔记" },
      { type: "recovery", text: "连接中断，重试本轮模型请求，已执行操作不会重放" },
    ],
    { live: false },
  );
  assert.equal(stoppedAfterRecovery.blockage?.kind, "recovery");
  assert.equal(stoppedAfterRecovery.blockage?.severity, "warn");
  assert.equal(stoppedAfterRecovery.persistence.state, "committed");
  assert.deepEqual(stoppedAfterRecovery.persistence.committedAreas, ["笔记"]);

  // 8. Real backend failed write sequence: tool(ok:false, status:failed, areas:[], detail:error) + recovery -> live warns, history flags danger failure.
  const backendFailedWriteTrace = [
    {
      type: "tool",
      tool: "change_workspace",
      ok: false,
      status: "failed",
      areas: [],
      text: "按用户要求原子提交工作区变更 · 未完成",
      detail: "笔记已变化。",
    },
    { type: "recovery", text: "操作未提交，正在核对原因" },
  ];
  const liveFailedWrite = deriveAgentProgress(backendFailedWriteTrace, { live: true });
  assert.equal(liveFailedWrite.blockage?.kind, "recovery");
  assert.equal(liveFailedWrite.blockage?.severity, "warn");
  assert.equal(liveFailedWrite.persistence.state, "failed");
  assert.equal(liveFailedWrite.persistence.unresolvedFailedSteps[0]?.summary, "笔记已变化。");

  const doneFailedWrite = deriveAgentProgress(
    [...backendFailedWriteTrace, { type: "done", text: "回答完成" }],
    { live: false },
  );
  assert.equal(doneFailedWrite.blockage?.kind, "failed");
  assert.equal(doneFailedWrite.blockage?.severity, "danger");
  assert.equal(doneFailedWrite.blockage?.text, "笔记已变化。");
  assert.equal(doneFailedWrite.persistence.state, "failed");
});

test("A5-UI: AgentTraceAccordion shows plan progress, blockage, and cross-area persistence outside collapsed details in both history and live views", async () => {
  const AgentTraceAccordion = await loadAgentTraceAccordion();
  try {
    const renderHtml = (props) =>
      renderToStaticMarkup(React.createElement(AgentTraceAccordion, props));

    // 1. Collapsed history turn (live=false) with plan + cross-area commits + reuse + adjustment.
    const historyTrace = [
      {
        type: "agent_plan",
        plan_version: 2,
        text: "改为同步更新笔记、专题与白板",
        steps: [
          { title: "阅读资料并提取要点", status: "completed" },
          { title: "创建笔记并归入专题", status: "completed" },
          { title: "补充线索白板卡片", status: "in_progress" },
          { title: "复核引用", status: "skipped" },
        ],
      },
      { type: "adjustment", text: "追加白板整理要求" },
      { type: "tool", tool: "read_source", ok: true, status: "read", areas: ["资料"], summary: "读取核心章节" },
      { type: "info", text: "复用本轮未变化的读取结果", detail: "read_source" },
      {
        type: "tool",
        tool: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["笔记", "专题"],
        summary: "新建笔记《注意力机制》并归入专题《深度学习》",
      },
      {
        type: "tool",
        tool: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["白板"],
        summary: "向白板添加 3 张线索卡",
      },
      { type: "done", text: "回答完成", tokens: 12_400, model_calls: 4, usage_complete: true },
    ];
    const collapsedHtml = renderHtml({ trace: historyTrace, elapsedMs: 8500, live: false });
    const { outside, inside } = splitOutsideDetails(collapsedHtml);

    // <details> must stay collapsed when live=false.
    assert.doesNotMatch(inside, /^<details[^>]*\bopen\b/);
    // Outside collapsed <details>, user sees plan progress, version, note, adjustment, AND real cross-area commits!
    assert.match(outside, /data-testid="agent-progress-summary"/);
    assert.match(outside, /模型计划/);
    assert.match(outside, /第 2 版/);
    assert.match(outside, /步骤 2\/4/);
    assert.match(outside, /跳过 1/);
    assert.match(outside, /补充线索白板卡片/);
    assert.match(outside, /要求已调整/);
    assert.match(outside, /追加白板整理要求/);
    assert.match(outside, /保存结果/);
    assert.match(outside, /已保存 2 组/);
    assert.match(outside, /笔记/);
    assert.match(outside, /专题/);
    assert.match(outside, /白板/);
    assert.match(outside, /新建笔记《注意力机制》并归入专题《深度学习》/);
    assert.match(outside, /向白板添加 3 张线索卡/);
    // Tool call count excludes agent_plan & reuse: 3 real tools + 1 reuse.
    assert.match(inside, /工具调用 3 次/);
    assert.match(inside, /复用 1 次/);
    assert.match(inside, /8\.5s/);

    // 2. Plan completed + done with NO real commits -> explicitly distinguishes model plan from persistence!
    const fakeCompleteHtml = renderHtml({
      trace: [
        {
          type: "agent_plan",
          plan_version: 1,
          steps: [
            { title: "整理资料摘要", status: "completed" },
            { title: "准备写入建议", status: "completed" },
          ],
        },
        { type: "tool", tool: "read_source", ok: true, status: "read", areas: ["资料"], summary: "读取原文" },
        { type: "done", text: "回答完成", tokens: 3100, model_calls: 2, usage_complete: true },
      ],
      live: false,
    });
    const fakeSplit = splitOutsideDetails(fakeCompleteHtml);
    assert.match(fakeSplit.outside, /步骤 2\/2/);
    assert.match(fakeSplit.outside, /模型已标记全部步骤结束/);
    assert.doesNotMatch(fakeSplit.outside, /保存结果结果/);
    assert.match(fakeSplit.outside, /保存结果/);
    assert.match(fakeSplit.outside, /没有保存变更/);
    assert.doesNotMatch(fakeSplit.outside, /已保存|保存成功/);

    // 3. Live running view (live=true) with active blockage & pending persistence.
    const liveHtml = renderHtml({
      trace: [
        {
          type: "agent_plan",
          plan_version: 1,
          text: "执行计划",
          steps: [
            { title: "核对专题成员", status: "completed" },
            { title: "更新白板卡片", status: "in_progress" },
          ],
        },
        { type: "recovery", text: "白板内容有更新，正在重新读取" },
      ],
      live: true,
    });
    const liveSplit = splitOutsideDetails(liveHtml);
    assert.match(liveSplit.inside, /^<details[^>]*\bopen(?:=""|\b)/);
    assert.doesNotMatch(liveSplit.outside, /调整说明：执行计划/);
    assert.match(liveSplit.outside, /遇到问题/);
    assert.match(liveSplit.outside, /白板内容有更新，正在重新读取/);
    assert.match(liveSplit.outside, /暂未保存变更/);

    // 4. Legacy trace (no plan, no write status) & no-plan write trace compatibility.
    const legacyHtml = renderHtml({
      trace: [
        { type: "plan", tool_name: "plan_retrieval", text: "规划检索" },
        { type: "tool", tool_name: "search_source_chunks", text: "检索原文片段" },
        { type: "done", text: "回答完成", tokens: 2000, model_calls: 1, usage_complete: true },
      ],
      live: false,
    });
    assert.doesNotMatch(legacyHtml, /data-testid="agent-progress-summary"/);
    assert.match(legacyHtml, /工具调用 1 次/);

    const noPlanWriteHtml = renderHtml({
      trace: [
        {
          type: "tool",
          tool: "change_workspace",
          ok: true,
          status: "committed",
          areas: ["笔记"],
          summary: "新建笔记《快速摘录》",
        },
        { type: "done", text: "回答完成", tokens: 1800, model_calls: 1, usage_complete: true },
      ],
      live: false,
    });
    const noPlanSplit = splitOutsideDetails(noPlanWriteHtml);
    assert.match(noPlanSplit.outside, /data-testid="agent-progress-summary"/);
    assert.doesNotMatch(noPlanSplit.outside, /data-testid="agent-plan-progress"/);
    assert.match(noPlanSplit.outside, /保存结果/);
    assert.match(noPlanSplit.outside, /已保存 1 组/);
    assert.match(noPlanSplit.outside, /新建笔记《快速摘录》/);

    // 5. Empty trace renders nothing.
    assert.equal(renderHtml({ trace: [] }), "");
  } finally {
    delete globalThis.__a5React;
    delete globalThis.__a5JsxRuntime;
  }
});

test("A5-UI: never renders tool arguments, raw source excerpts, trace reasoning prose, raw tool IDs, or internal IDs", async () => {
  const AgentTraceAccordion = await loadAgentTraceAccordion();
  try {
    const adversarialTrace = [
      {
        type: "agent_plan",
        plan_version: 1,
        text: "同步整理 note_987654 与 550e8400-e29b-41d4-a716-446655440000 的要点",
        steps: [
          {
            title: "整理 source-board:src_4201 线索",
            status: "completed",
          },
          {
            title: "写入笔记 note_id=note_secret_88",
            status: "in_progress",
          },
        ],
      },
      {
        type: "reasoning",
        text: "SECRET_INTERNAL_REASONING_TEXT",
        detail: "SECRET_REASONING_DETAIL",
      },
      {
        type: "thought",
        text: "SECRET_INTERMEDIATE_THOUGHT_PROSE",
      },
      {
        type: "info",
        text: "复用本轮未变化的读取结果",
        detail: "read_source",
      },
      {
        type: "tool",
        tool: "search_passages",
        tool_name: "search_passages",
        ok: true,
        status: "read",
        areas: ["资料", "source_versions", "550e8400-e29b-41d4-a716-446655440000"],
        summary: "检索相关段落",
        detail: '输入: {"query":"SECRET_PARAM_QUERY"}\n结果: SECRET_RAW_OBSERVATION',
        items: ["SECRET_ITEM_EXCERPT_OR_ID"],
        tool_args: {
          query: "SECRET_QUERY_ARG",
          queries: ["SECRET_QUERY_LIST_ARG"],
          old: "SECRET_OLD_CONTENT",
          new: "SECRET_NEW_CONTENT",
          source_version_id: "ver_secret_101",
        },
        call_id: "call_secret_9999",
        receipt_id: "receipt_secret_8888",
        content: "SECRET_RAW_SOURCE_CONTENT",
        quote: "SECRET_RAW_QUOTE",
        snippet: "SECRET_RAW_SNIPPET",
        reasoning: "SECRET_STEP_REASONING",
        thinking: "SECRET_STEP_THINKING",
      },
      {
        type: "tool",
        tool: "change_workspace",
        tool_name: "change_workspace",
        ok: true,
        status: "committed",
        areas: ["笔记", "白板"],
        summary: "更新笔记与白板（call_abc12345）",
        detail: "change_workspace",
        call_id: "call_abc12345",
      },
      {
        type: "done",
        text: "回答完成",
        tokens: 4500,
        model_calls: 2,
        usage_complete: true,
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(AgentTraceAccordion, { trace: adversarialTrace, live: false }),
    );

    const forbiddenStrings = [
      "SECRET_INTERNAL_REASONING_TEXT",
      "SECRET_REASONING_DETAIL",
      "SECRET_INTERMEDIATE_THOUGHT_PROSE",
      "SECRET_PARAM_QUERY",
      "SECRET_RAW_OBSERVATION",
      "SECRET_ITEM_EXCERPT_OR_ID",
      "SECRET_QUERY_ARG",
      "SECRET_QUERY_LIST_ARG",
      "SECRET_OLD_CONTENT",
      "SECRET_NEW_CONTENT",
      "SECRET_RAW_SOURCE_CONTENT",
      "SECRET_RAW_QUOTE",
      "SECRET_RAW_SNIPPET",
      "SECRET_STEP_REASONING",
      "SECRET_STEP_THINKING",
      "note_987654",
      "note_secret_88",
      "550e8400-e29b-41d4-a716-446655440000",
      "source-board:src_4201",
      "ver_secret_101",
      "call_secret_9999",
      "receipt_secret_8888",
      "call_abc12345",
      "read_source",
      "change_workspace",
      "search_passages",
      "source_versions",
      "查询词",
    ];
    for (const secret of forbiddenStrings) {
      assert.equal(
        html.includes(secret),
        false,
        `Rendered HTML must never leak forbidden value: ${secret}`,
      );
    }
    // Safe Chinese labels still render cleanly!
    assert.match(html, /保存结果/);
    assert.match(html, /笔记/);
    assert.match(html, /白板/);
    assert.match(html, /检索相关段落/);
  } finally {
    delete globalThis.__a5React;
    delete globalThis.__a5JsxRuntime;
  }
});

test("A5-UI: static guardrails for terminology, CSS source boundary, and ask-telemetry compatibility", () => {
  const progressLibSrc = fs.readFileSync(
    path.join(frontendRoot, "src/v2/lib/agentProgress.ts"),
    "utf8",
  );
  const summarySrc = fs.readFileSync(
    path.join(frontendRoot, "src/v2/features/workspace/AgentProgressSummary.tsx"),
    "utf8",
  );
  const accordionSrc = fs.readFileSync(
    path.join(frontendRoot, "src/v2/features/workspace/AgentTraceAccordion.tsx"),
    "utf8",
  );
  const terminologySrc = fs.readFileSync(
    path.join(repoRoot, "docs/USER_GUIDE.md"),
    "utf8",
  );

  // globals.css excludes ../lib from Tailwind scanning; agentProgress.ts must not hold Tailwind classes.
  assert.doesNotMatch(progressLibSrc, /\b(?:bg-\[|text-\[|border-\[|px-\d|py-\d|rounded-)/);

  // No competitor product names or fee wording in user-facing UI code.
  const competitorRe = /Bear|Capacities|Craft|Cosmos|Literal|mymind|Things 3|Heptabase|Kinopio|LiquidText|Duolingo|Orbit/;
  const feeRe = /[¥￥]|美元|人民币|费用|成本|预估花费|\$\s*\d/;
  for (const [name, src] of [
    ["agentProgress.ts", progressLibSrc],
    ["AgentProgressSummary.tsx", summarySrc],
    ["AgentTraceAccordion.tsx", accordionSrc],
  ]) {
    assert.doesNotMatch(src, competitorRe, `${name} must not contain competitor names`);
    assert.doesNotMatch(src, feeRe, `${name} must not contain fee/price guesses`);
  }

  // Verify describeExecutionTraceStep covers workspace write & board tools cleanly.
  assert.equal(
    describeExecutionTraceStep({ type: "tool", tool: "read_board", ok: true, status: "read" }).badge,
    "白板查阅",
  );
  assert.equal(
    describeExecutionTraceStep({ type: "tool", tool: "change_workspace", ok: true, status: "committed" }).badge,
    "工作区变更",
  );
  assert.equal(
    describeExecutionTraceStep({ type: "tool", tool: "undo_changes", ok: true, status: "undone" }).badge,
    "撤销变更",
  );
  assert.equal(
    describeExecutionTraceStep({ type: "tool", tool: "list_operations", ok: true, status: "read" }).badge,
    "操作记录",
  );

  // Verify USER_GUIDE.md documents A5 terms.
  for (const term of ["执行记录", "模型计划", "要求已调整", "遇到问题", "保存结果", "结果复用"]) {
    assert.ok(terminologySrc.includes(term), `docs/USER_GUIDE.md should define ${term}`);
  }
});
