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
  computeSessionContextSummary,
  describeTraceStep,
  formatCompactTokens,
  getReasoningEffortMeta,
  inferContextWindowTokens,
  MAX_ASK_AMENDMENT_LENGTH,
  MAX_ASK_AMENDMENTS,
  normalizeAskAmendments,
  resolveAskSessionTitle,
  sanitizeAskTurnRecord,
  summarizeAskTurnUsage,
} from "../src/v2/lib/askTelemetry.ts";
import { groupSourcesByFolder, matchesFuzzySourceQuery } from "../src/v2/lib/format.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, "..");
const repoRoot = path.resolve(frontendRoot, "..");

async function loadTsModule(relPath, extraStubs = {}) {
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
        name: "ask-test-stubs",
        setup(build) {
          build.onResolve({ filter: /\.css$/ }, (args) => ({
            path: args.path,
            namespace: "empty-css",
          }));
          build.onLoad({ filter: /.*/, namespace: "empty-css" }, () => ({
            contents: "",
            loader: "js",
          }));
          for (const [spec, code] of Object.entries(extraStubs)) {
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
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(dataUrl);
}

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(String(key));
    },
    clear() {
      store.clear();
    },
  };
}

function withMockBrowserGlobals(fn, options = {}) {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevFetch = globalThis.fetch;
  const storage = createMemoryStorage();
  const fastPoll = options.fastPoll === true;
  const mockWin = {
    localStorage: storage,
    setTimeout(callback, ms, ...args) {
      const effectiveMs = fastPoll && typeof ms === "number" && ms <= 500 ? 1 : ms;
      return globalThis.setTimeout(callback, effectiveMs, ...args);
    },
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  globalThis.window = mockWin;
  globalThis.document = {
    documentElement: {
      dataset: {},
      setAttribute() {},
      removeAttribute() {},
    },
    querySelector: () => null,
  };
  return Promise.resolve()
    .then(() => fn({ storage, mockWin }))
    .finally(() => {
      if (prevWindow === undefined) delete globalThis.window;
      else globalThis.window = prevWindow;
      if (prevDocument === undefined) delete globalThis.document;
      else globalThis.document = prevDocument;
      globalThis.fetch = prevFetch;
    });
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("inferContextWindowTokens and formatCompactTokens produce readable desktop telemetry", () => {
  assert.equal(inferContextWindowTokens("anthropic_compatible", "claude-sonnet-4"), 200_000);
  assert.equal(inferContextWindowTokens("deepseek", "deepseek-reasoner"), 64_000);
  assert.equal(inferContextWindowTokens("deepseek", "deepseek-chat"), 128_000);
  assert.equal(inferContextWindowTokens("openai_compatible", "gemini-2.5-pro"), 1_000_000);

  assert.equal(formatCompactTokens(420), "420");
  assert.equal(formatCompactTokens(3240), "3.2k");
  assert.equal(formatCompactTokens(128000), "128k");
  assert.equal(formatCompactTokens(1_000_000), "1.0M");
});

test("computeSessionContextSummary prefers live/turn telemetry and classifies pressure levels", () => {
  const empty = computeSessionContextSummary({
    turns: [],
    draft: "",
    activeModel: { model: "deepseek-chat", provider: "deepseek" },
  });
  assert.equal(empty.usedTokens, 0);
  assert.equal(empty.contextWindow, 128_000);
  assert.equal(empty.level, "ok");

  const populated = computeSessionContextSummary({
    turns: [
      { role: "user", text: "解释模块初始化" },
      {
        role: "assistant",
        text: "单阶段与多阶段初始化。",
        contextUsage: {
          model: "deepseek-reasoner",
          provider: "deepseek",
          context_window: 64_000,
          prompt_tokens: 50_000,
          completion_tokens: 4_000,
          reasoning_tokens: 1_500,
          total_tokens: 54_000,
          usage_ratio: 0.8438,
          estimated: false,
          breakdown: {
            history_turns: 3,
            retrieved_sources: 5,
            history_tokens: 12_000,
            evidence_tokens: 36_000,
          },
        },
      },
    ],
    draft: "继续展开",
  });
  assert.equal(populated.level, "high");
  assert.equal(populated.estimated, false);
  assert.equal(populated.reasoningTokens, 1_500);
  assert.equal(populated.retrievedSources, 5);
  assert.equal(getReasoningEffortMeta("high").label, "深度思考");
  assert.equal(describeTraceStep({ tool_name: "search_source_chunks" }).badge, "原文检索");
  assert.equal(describeTraceStep({ tool_name: "model_reasoning" }).kind, "reasoning");
});

test("agent context indicator excludes prior tool round costs", () => {
  const summary = computeSessionContextSummary({
    turns: [],
    draft: "",
    liveContextUsage: { context_window: 64000, context_tokens: 3200, total_tokens: 80000 },
  });
  assert.equal(summary.usedTokens, 3200);
  assert.equal(summary.usagePct, 5);
});

test("groupSourcesByFolder and matchesFuzzySourceQuery handle full library pickers without truncation", () => {
  const sources = Array.from({ length: 55 }, (_, i) => ({
    id: `s-${i}`,
    title: `文档 ${i}`,
    source_name: i < 30 ? `c-api/file_${i}.txt` : `builtins/mod_${i}.txt`,
    type: "txt",
  }));
  const groups = groupSourcesByFolder(sources);
  assert.equal(groups.length, 2);
  const totalCount = groups.reduce((acc, g) => acc + g.items.length, 0);
  assert.equal(totalCount, 55);
  assert.ok(matchesFuzzySourceQuery(sources[12], "c-api file_12"));
  assert.ok(!matchesFuzzySourceQuery(sources[12], "nonexistent_xyz"));
});

test("sanitizeAskTurnRecord, resolveAskSessionTitle and context summary tolerate legacy or malformed turns", () => {
  const legacyUser = sanitizeAskTurnRecord({ role: "user", content: "  老版本持久化提问  " }, 0);
  assert.equal(legacyUser?.role, "user");
  assert.equal(legacyUser?.text, "  老版本持久化提问  ");
  assert.ok(legacyUser?.id.startsWith("u-legacy-"));

  const missingText = sanitizeAskTurnRecord({ id: "t2", role: "assistant", citations: [{ title: "引用A" }] }, 1);
  assert.equal(missingText?.text, "");
  assert.equal(missingText?.citations?.[0]?.snippet, "");
  assert.equal(sanitizeAskTurnRecord(null, 2), null);

  assert.equal(
    resolveAskSessionTitle({
      turns: [{ role: "user", text: undefined }, { role: "user", content: " 回退标题 " }],
      scope: { label: "文档A" },
    }),
    "回退标题",
  );
  assert.equal(resolveAskSessionTitle({ turns: [], scope: undefined }), "全部资料 · 新会话");

  const safeSummary = computeSessionContextSummary({
    turns: [{ role: "user", text: undefined }],
    draft: undefined,
  });
  assert.equal(safeSummary.historyTokens, 0);
});

test("normalizeAskAmendments, sanitizeAskTurnRecord, and describeTraceStep cover A1 read-only Agent tools", () => {
  assert.equal(MAX_ASK_AMENDMENTS, 8);
  assert.equal(MAX_ASK_AMENDMENT_LENGTH, 2000);

  const oversized = "测".repeat(2150);
  const rawList = [
    "  ",
    123,
    " 补充1 ",
    oversized,
    "补充3",
    "补充4",
    "补充5",
    "补充6",
    "补充7",
    "补充8",
    "补充9-超出上限",
  ];
  const normalized = normalizeAskAmendments(rawList);
  assert.equal(normalized.length, 8);
  assert.equal(normalized[0], "补充1");
  assert.equal(normalized[1].length, 2000);
  assert.equal(normalized[7], "补充8");

  const userWithAmendments = sanitizeAskTurnRecord(
    { id: "u1", role: "user", text: "原问题", at: "10:00", amendments: ["  改意A ", ""] },
    0,
  );
  assert.deepEqual(userWithAmendments?.amendments, ["改意A"]);

  const assistantWithJunk = sanitizeAskTurnRecord(
    { id: "a1", role: "assistant", text: "回答", at: "10:01", amendments: ["不应保留"] },
    1,
  );
  assert.equal(assistantWithJunk?.amendments, undefined);

  assert.deepEqual(describeTraceStep({ type: "tool", tool: "find_sources" }), {
    badge: "查找资料",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "source_versions" }), {
    badge: "资料版本",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "read_source" }), {
    badge: "读取原文",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "search_passages" }), {
    badge: "片段检索",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "find_notes" }), {
    badge: "查找笔记",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "read_note" }), {
    badge: "读取笔记",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "find_spaces" }), {
    badge: "查找专题",
    kind: "tool",
  });
  assert.deepEqual(describeTraceStep({ type: "tool", tool: "search_web" }), {
    badge: "联网检索",
    kind: "web",
  });
  assert.deepEqual(describeTraceStep({ type: "llm", text: "请求模型 · 第 1 轮" }), {
    badge: "模型响应",
    kind: "thought",
  });
  assert.deepEqual(describeTraceStep({ type: "tool_call", tool_name: "custom_readonly_probe" }), {
    badge: "工具调用",
    kind: "tool",
  });
});

test("assistant attachments keep exact IDs, omit note contents and follow annotation promotion", async () => {
  const { noteEntry } = await loadTsModule("frontend/src/v2/lib/assistantEntry.ts", {});
  const item = { kind: "annotation", id: "hl-1", raw: { sourceId: "doc", versionId: "v1" } };
  assert.equal(noteEntry(item, {}), null);
  assert.equal(noteEntry(item, { "doc:v2": [{ id: "a", clientKey: "hl-1" }] }), null);
  const state = noteEntry(item, { "doc:v1": [{ id: "a", clientKey: "hl-1", synced: true }] });
  assert.deepEqual(state.assistantEntry.target, { kind: "annotation", id: "a" });
  assert.deepEqual(state.assistantEntry.selection.sourceVersionIds, ["v1"]);
  const note = noteEntry({ kind: "standalone", id: "n", raw: { title: "旧名", body: "私人正文" } },
    {}, [{ id: "n", title: "已保存" }]);
  assert.match(note.assistantEntry.label, /已保存/);
  assert.deepEqual(note.assistantEntry.target, { kind: "note", id: "n" });
  assert.doesNotMatch(JSON.stringify(note), /私人正文|prompt|draft/);
});

test("api.askAsync keeps legacy positional compatibility and serializes optional agent_mode & amendments", async () => {
  await withMockBrowserGlobals(async () => {
    const sent = [];
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(String(init.body)) });
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, data: { id: "job-1", request_id: sent[sent.length - 1].body.request_id } }),
      };
    };

    const { api } = await loadTsModule("frontend/src/api.ts");

    // 1. Backward-compatible legacy call omits agent_mode and amendments.
    await api.askAsync("旧调用问题", true, undefined, "t-legacy", false, ["v-1"], "req-legacy");
    assert.equal(sent[0].url, "/api/v1/ask/async");
    assert.equal(sent[0].body.question, "旧调用问题");
    assert.deepEqual(sent[0].body.source_version_ids, ["v-1"]);
    assert.equal("agent_mode" in sent[0].body, false);
    assert.equal("amendments" in sent[0].body, false);

    // 2. Formal Agent initial call without agentTaskId sends agent_mode: true and omits agent_task_id.
    const focus = { source_version_id: "v-1", char_start: 12, quote: "原文选段" };
    await api.askAsync(
      "最初问题",
      true,
      undefined,
      "t-agent",
      false,
      undefined,
      "req-agent-1",
      undefined,
      "medium",
      focus,
      { agentMode: true, amendments: [], agentTarget: { kind: "concept", id: "concept-x" } },
    );
    assert.equal(sent[1].body.agent_mode, true);
    assert.equal("agent_target" in sent[1].body, false, "focused selections exclude workspace attachments");
    assert.equal("agent_task_id" in sent[1].body, false);
    assert.deepEqual(sent[1].body.amendments, []);
    assert.deepEqual(sent[1].body.focus, focus);
    assert.equal("source_scope_id" in sent[1].body, false);
    assert.equal("source_version_ids" in sent[1].body, false);

    // 3. Amendments are trimmed, bounded to 8 entries and 2000 chars each; empty source_version_ids [] is preserved.
    const validTaskUuid = "550e8400-e29b-41d4-a716-446655440000";
    await api.askAsync(
      "最初问题",
      true,
      undefined,
      "t-agent",
      false,
      [],
      "req-agent-2",
      undefined,
      "medium",
      undefined,
      {
        agentMode: true,
        agentTaskId: validTaskUuid,
        amendments: [
          "  ",
          "a".repeat(2100),
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9-dropped",
        ],
      },
    );
    assert.equal(sent[2].body.agent_mode, true);
    assert.equal(sent[2].body.agent_task_id, validTaskUuid);
    assert.equal(sent[2].body.amendments.length, 8);
    assert.equal(sent[2].body.amendments[0].length, 2000);
    assert.equal(sent[2].body.amendments[7], "8");
    assert.deepEqual(sent[2].body.source_version_ids, []);
    assert.equal("source_scope_id" in sent[2].body, false);

    // 4. agent_task_id is omitted when agentMode is false or when value is not an ASCII UUID.
    await api.askAsync(
      "非代理模式",
      true,
      undefined,
      "t-no-agent",
      false,
      undefined,
      "req-agent-3",
      undefined,
      "medium",
      undefined,
      { agentMode: false, agentTaskId: validTaskUuid, agentTarget: { kind: "space", id: "space-x" } },
    );
    assert.equal(sent[3].body.agent_mode, false);
    assert.equal("agent_target" in sent[3].body, false);
    assert.equal("agent_task_id" in sent[3].body, false);

    await api.askAsync(
      "非法任务编号",
      true,
      undefined,
      "t-bad-task",
      false,
      undefined,
      "req-agent-4",
      undefined,
      "medium",
      undefined,
      { agentMode: true, agentTaskId: "not-a-uuid", agentTarget: { kind: "concept", id: "concept-x" } },
    );
    assert.equal(sent[4].body.agent_mode, true);
    assert.deepEqual(sent[4].body.agent_target, { kind: "concept", id: "concept-x" });
    assert.equal("agent_task_id" in sent[4].body, false);
  });
});

test("askSessionStore lazy-freezes all scope on finalResult.source_scope_id, clears empty partial_answer, and never pre-creates scope", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      let createScopeCalls = 0;
      const askCalls = [];
      const pollSnapshots = [
        {
          id: "job-1",
          status: "running",
          stage: "查阅笔记",
          trace: [{ type: "tool_call", tool_name: "search_notes", text: "搜索个人随记" }],
          partial_answer: "旧的中间回答文本",
          partial_reasoning: "中间思考",
        },
        {
          id: "job-1",
          status: "running",
          stage: "查阅资料",
          trace: [
            { type: "tool_call", tool_name: "search_notes", text: "搜索个人随记" },
            { type: "tool_call", tool_name: "search_source_chunks", text: "检索资料原文" },
          ],
          partial_answer: "",
          partial_reasoning: "",
        },
        {
          id: "job-1",
          status: "done",
          stage: "完成",
          trace: [
            { type: "tool_call", tool_name: "search_notes", text: "搜索个人随记" },
            { type: "tool_call", tool_name: "search_source_chunks", text: "检索资料原文" },
          ],
          result: {
            question: "总结最近关于内存模型的资料和笔记",
            answer: "最终整合回答",
            sources: [],
            has_sources: false,
            source_scope_id: "scope-frozen-99",
            trace: [
              { type: "tool_call", tool_name: "search_notes", text: "搜索个人随记" },
              { type: "tool_call", tool_name: "search_source_chunks", text: "检索资料原文" },
            ],
          },
        },
      ];
      let pollIdx = 0;
      const observedLive = [];

      globalThis.__askStoreTestApi = {
        createAskScope: async () => {
          createScopeCalls += 1;
          return { id: "should-never-be-called" };
        },
        askAsync: async (...args) => {
          askCalls.push(args);
          return { id: "job-1", request_id: args[6] };
        },
        job: async () => {
          const snap = pollSnapshots[Math.min(pollIdx, pollSnapshots.length - 1)];
          pollIdx += 1;
          return snap;
        },
        cancelAskRequest: async () => ({ cancelled: true }),
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__askStoreNextReqId = () => `req-${++reqSeq}`;

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__askStoreTestApi; export const createAskRequestId = () => globalThis.__askStoreNextReqId();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry": "export function registerPendingFlush() {} export async function flushAllPendingWrites() { return { ok: true, failed: [] }; }",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        const target = mod.readAgentTarget({ kind: "note", id: "note-x", prompt: "ignored" });
        assert.deepEqual(target, { kind: "note", id: "note-x" });
        assert.equal(mod.readAgentTarget({ kind: "note", id: "x\ny" }), undefined);
        assert.equal(mod.readAgentTarget({ kind: "unknown", id: "x" }), undefined);
        const session = store.getState().createSession({ ...mod.buildAllScope(), target });
        const unsub = store.subscribe((state) => {
          const rt = state.runtimeByThread[session.threadId];
          if (rt) {
            observedLive.push({
              status: rt.status,
              stageText: rt.stageText,
              liveAnswer: rt.liveAnswer,
              liveReasoning: rt.liveReasoning,
              traceLen: rt.liveTrace.length,
            });
          }
        });

        await store.getState().submitQuestion(session.threadId, "总结最近关于内存模型的资料和笔记");
        unsub();

        assert.equal(createScopeCalls, 0, "all scope must NOT pre-create a full-library snapshot");
        assert.equal(askCalls.length, 1);
        assert.equal(askCalls[0][5], undefined, "unfrozen all scope omits sourceVersionIds");
        assert.equal(askCalls[0][7], undefined, "unfrozen all scope omits sourceScopeId");
        assert.equal(askCalls[0][10].agentMode, true);
        assert.deepEqual(askCalls[0][10].agentTarget, { kind: "note", id: "note-x" });
        assert.deepEqual(askCalls[0][10].amendments, []);
        assert.equal(mod.isAsciiUuid(askCalls[0][10].agentTaskId), true);

        // First live runtime snapshot must not inject fake preset retrieval stage text.
        assert.equal(observedLive[0].stageText, "");
        // Poll 1 populated liveAnswer, Poll 2 cleared liveAnswer back to "" when snap.partial_answer === "".
        assert.ok(observedLive.some((s) => s.liveAnswer === "旧的中间回答文本"));
        const clearedIdx = observedLive.findIndex(
          (s, i) => i > 0 && observedLive[i - 1].liveAnswer === "旧的中间回答文本" && s.liveAnswer === "",
        );
        assert.ok(clearedIdx >= 0, "empty string snap.partial_answer must clear previous liveAnswer");
        assert.equal(observedLive[clearedIdx].liveReasoning, "");

        const updatedSession = store.getState().sessions[session.threadId];
        assert.equal(updatedSession.scope.sourceScopeId, "scope-frozen-99");
        assert.equal(updatedSession.turns.length, 2);
        assert.equal(updatedSession.turns[1].text, "最终整合回答");
        assert.equal(updatedSession.turns[1].reasoning, undefined);

        // Second turn in the same thread reuses the backend-frozen source_scope_id and creates a NEW agent_task_id.
        pollIdx = 2;
        await store.getState().submitQuestion(session.threadId, "继续追问");
        assert.equal(askCalls[1][7], "scope-frozen-99");
        assert.equal(askCalls[1][5], undefined);
        assert.equal(mod.isAsciiUuid(askCalls[1][10].agentTaskId), true);
        assert.notEqual(
          askCalls[1][10].agentTaskId,
          askCalls[0][10].agentTaskId,
          "new task in same thread must use a new agent_task_id",
        );
        const left = store.getState().createSession({
          ...mod.buildAllScope(), kind: "source", sourceIds: ["a"], sourceVersionIds: ["v-left"],
        });
        await store.getState().submitQuestion(left.threadId, "解释右栏", {
          focus: { source_version_id: "v-right", quote: "右侧原文" },
        });
        assert.equal(askCalls[2][3], undefined);
        assert.deepEqual(askCalls[2][5], ["v-right"]);
        assert.deepEqual(store.getState().sessions[left.threadId].scope.sourceVersionIds, ["v-left"]);
      } finally {
        delete globalThis.__askStoreTestApi;
        delete globalThis.__askStoreNextReqId;
      }
    },
    { fastPoll: true },
  );
});

test("askSessionStore keeps empty selected/source scopes empty and preserves explicit versions & fixed scope", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      const askCalls = [];
      globalThis.__askScopeApi = {
        createAskScope: async () => {
          throw new Error("createAskScope must never be called");
        },
        askAsync: async (...args) => {
          askCalls.push(args);
          return { id: `job-${askCalls.length}`, request_id: args[6] };
        },
        job: async () => ({
          id: "job-done",
          status: "done",
          result: { question: "q", answer: "ok", sources: [], has_sources: false },
        }),
        cancelAskRequest: async () => ({ cancelled: true }),
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__askScopeReq = () => `req-${++reqSeq}`;

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__askScopeApi; export const createAskRequestId = () => globalThis.__askScopeReq();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry": "export function registerPendingFlush() {} export async function flushAllPendingWrites() { return { ok: true, failed: [] }; }",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        assert.deepEqual(
          mod.resolveAskRequestScope({
            kind: "selected",
            label: "已选 1 份",
            sourceIds: ["s-1"],
            sourceVersionIds: [],
            sourceScopeId: null,
          }),
          { sourceVersionIds: [] },
        );
        assert.deepEqual(
          mod.resolveAskRequestScope({
            kind: "source",
            label: "单篇空版本",
            sourceIds: ["s-1"],
            sourceVersionIds: [],
            sourceScopeId: null,
          }),
          { sourceVersionIds: [] },
        );
        assert.deepEqual(
          mod.resolveAskRequestScope({
            kind: "source",
            label: "显式版本",
            sourceIds: ["s-1"],
            sourceVersionIds: ["v-explicit-2"],
            sourceScopeId: null,
          }),
          { sourceVersionIds: ["v-explicit-2"] },
        );
        assert.deepEqual(
          mod.resolveAskRequestScope({
            kind: "all",
            label: "全部资料",
            sourceIds: [],
            sourceVersionIds: [],
            sourceScopeId: "scope-fixed-1",
          }),
          { sourceScopeId: "scope-fixed-1" },
        );
        assert.deepEqual(
          mod.resolveAskRequestScope({
            kind: "selected",
            label: "固定范围",
            sourceIds: ["s-1"],
            sourceVersionIds: [],
            sourceScopeId: "scope-fixed-sel",
          }),
          { sourceScopeId: "scope-fixed-sel" },
        );

        const store = mod.useAskSessionStore;
        const emptySelected = store.getState().createSession({
          kind: "selected",
          label: "已选 2 份资料",
          sourceIds: ["s1", "s2"],
          sourceVersionIds: [],
          sourceScopeId: null,
        });
        await store.getState().submitQuestion(emptySelected.threadId, "检查空范围");
        assert.deepEqual(askCalls[0][5], [], "empty selected scope must send [] and never fall back to all");
        assert.equal(askCalls[0][7], undefined);

        const emptySource = store.getState().createSession({
          kind: "source",
          label: "待解析资料",
          sourceIds: ["s3"],
          sourceVersionIds: [],
          sourceScopeId: null,
        });
        await store.getState().submitQuestion(emptySource.threadId, "检查单篇空范围");
        assert.deepEqual(askCalls[1][5], [], "empty source scope must send [] and never fall back to all");
        assert.equal(askCalls[1][7], undefined);
      } finally {
        delete globalThis.__askScopeApi;
        delete globalThis.__askScopeReq;
      }
    },
    { fastPoll: true },
  );
});

test("askSessionStore in-flight amend aborts/cancels old request, fences stale write-backs/cleanup, retains amendments, and enforces 8-item cap", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      const askCalls = [];
      const cancelledIds = [];
      const signals = [];
      const jobGates = new Map();

      globalThis.__askAmendApi = {
        askAsync: async (...args) => {
          const callIndex = askCalls.length;
          askCalls.push(args);
          signals.push(args[2]);
          const jobId = `job-${callIndex + 1}`;
          jobGates.set(jobId, deferred());
          return { id: jobId, request_id: args[6] };
        },
        job: async (jobId) => {
          return jobGates.get(jobId).promise;
        },
        cancelAskRequest: async (requestId) => {
          cancelledIds.push(requestId);
          return { request_id: requestId, cancelled: true };
        },
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__askAmendReq = () => `req-${++reqSeq}`;

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__askAmendApi; export const createAskRequestId = () => globalThis.__askAmendReq();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry": "export function registerPendingFlush() {} export async function flushAllPendingWrites() { return { ok: true, failed: [] }; }",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        const focus = { source_version_id: "v-1", char_start: 42, quote: "关键原文" };
        const session = store.getState().createSession({
          kind: "source",
          label: "论文A",
          sourceIds: ["s-1"],
          sourceVersionIds: ["v-1"],
          sourceScopeId: null,
        });

        // Start Run 1
        const run1Promise = store.getState().submitQuestion(session.threadId, "解释核心机制", {
          focus,
          focusLabel: "当前划词",
        });
        await new Promise((r) => setTimeout(r, 15));
        assert.equal(askCalls.length, 1);
        assert.equal(askCalls[0][6], "req-1");
        const stableTaskId = askCalls[0][10].agentTaskId;
        assert.equal(mod.isAsciiUuid(stableTaskId), true);
        assert.deepEqual(askCalls[0][10], { agentMode: true, agentTaskId: stableTaskId, amendments: [] });

        // Amend #1 while Run 1 is running
        const run2Promise = store.getState().amendQuestion(session.threadId, "只列 3 点结论");
        assert.equal(signals[0].aborted, true, "old AbortController must abort immediately on amend");
        assert.deepEqual(cancelledIds, ["req-1"], "old request_id must be cancelled immediately");
        assert.equal(store.getState().runtimeByThread[session.threadId].activeRequestId, "req-2");
        assert.equal(store.getState().runtimeByThread[session.threadId].activeAgentTaskId, stableTaskId);
        assert.deepEqual(store.getState().sessions[session.threadId].turns[0].amendments, ["只列 3 点结论"]);
        assert.equal(store.getState().sessions[session.threadId].turns[0].text, "解释核心机制");

        await new Promise((r) => setTimeout(r, 15));
        assert.equal(askCalls.length, 2);
        assert.equal(askCalls[1][0], "解释核心机制", "original question must stay intact");
        assert.equal(askCalls[1][3], session.threadId, "must stay on the same thread");
        assert.deepEqual(askCalls[1][5], ["v-1"], "original scope must be preserved");
        assert.equal(askCalls[1][6], "req-2", "amended run must use a new request_id");
        assert.deepEqual(askCalls[1][9], focus, "original focus must be preserved");
        assert.deepEqual(askCalls[1][10], {
          agentMode: true,
          agentTaskId: stableTaskId,
          amendments: ["只列 3 点结论"],
        });

        // Amend #2 while Run 2 is running
        const run3Promise = store.getState().amendQuestion(session.threadId, "附上反例");
        assert.equal(signals[1].aborted, true);
        assert.deepEqual(cancelledIds, ["req-1", "req-2"]);
        await new Promise((r) => setTimeout(r, 15));
        assert.equal(askCalls.length, 3);
        assert.equal(askCalls[2][6], "req-3");
        assert.deepEqual(askCalls[2][10], {
          agentMode: true,
          agentTaskId: stableTaskId,
          amendments: ["只列 3 点结论", "附上反例"],
        });

        // Stale Run 1 resolves late with a completed answer; stale Run 2 rejects with an error.
        // Neither may write back turns, clobber runtime, or clear activeRunControllers for Run 3.
        jobGates.get("job-1").resolve({
          id: "job-1",
          status: "done",
          result: { question: "解释核心机制", answer: "过期的旧回答", sources: [], has_sources: false },
        });
        jobGates.get("job-2").reject(new Error("过期的旧任务错误"));
        await Promise.all([run1Promise, run2Promise]);

        const midSession = store.getState().sessions[session.threadId];
        const midRuntime = store.getState().runtimeByThread[session.threadId];
        assert.equal(midSession.turns.length, 1, "stale completed run must NOT append assistant turn");
        assert.equal(midRuntime.status, "running", "stale rejected run must NOT clobber running status");
        assert.equal(midRuntime.activeRequestId, "req-3");
        assert.equal(midRuntime.error, "");

        // Finish Run 3 cleanly
        jobGates.get("job-3").resolve({
          id: "job-3",
          status: "done",
          result: { question: "解释核心机制", answer: "最新调整后的回答", sources: [], has_sources: false },
        });
        const accepted3 = await run3Promise;
        assert.equal(accepted3, true);

        const finalSession = store.getState().sessions[session.threadId];
        assert.equal(finalSession.turns.length, 2);
        assert.equal(finalSession.turns[0].text, "解释核心机制");
        assert.deepEqual(finalSession.turns[0].amendments, ["只列 3 点结论", "附上反例"]);
        assert.equal(finalSession.turns[1].text, "最新调整后的回答");
        assert.equal(store.getState().runtimeByThread[session.threadId].status, "idle");

        // Verify 8-amendment upper limit blocks the 9th amendment without aborting the 8th run.
        const capSession = store.getState().createSession(mod.buildAllScope());
        const baseRun = store.getState().submitQuestion(capSession.threadId, "上限测试");
        await new Promise((r) => setTimeout(r, 15));
        const amendPromises = [];
        for (let i = 1; i <= 8; i += 1) {
          amendPromises.push(store.getState().amendQuestion(capSession.threadId, `调整${i}`));
          await new Promise((r) => setTimeout(r, 10));
        }
        const latestSignalBeforeLimit = signals[signals.length - 1];
        const rejected9th = await store.getState().amendQuestion(capSession.threadId, "调整9-应拒绝");
        assert.equal(rejected9th, false);
        assert.equal(latestSignalBeforeLimit.aborted, false, "9th rejected amendment must not abort active run");

        const lastJobId = `job-${askCalls.length}`;
        jobGates.get(lastJobId).resolve({
          id: lastJobId,
          status: "done",
          result: { question: "上限测试", answer: "第8次调整完成", sources: [], has_sources: false },
        });
        for (const [id, gate] of jobGates.entries()) {
          if (id !== lastJobId) gate.resolve({ id, status: "cancelled" });
        }
        await Promise.all([baseRun, ...amendPromises]);
        assert.equal(store.getState().sessions[capSession.threadId].turns[0].amendments.length, 8);
      } finally {
        delete globalThis.__askAmendApi;
        delete globalThis.__askAmendReq;
      }
    },
    { fastPoll: true },
  );
});

test("askSessionStore preserves standalone stop, failure retry with accumulated amendments, and exits immediately on timeout", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      const askCalls = [];
      const cancelledIds = [];
      const jobPollCounts = new Map();
      let mode = "block";
      let blockGate = deferred();

      globalThis.__askControlApi = {
        askAsync: async (...args) => {
          askCalls.push(args);
          return { id: `job-${askCalls.length}`, request_id: args[6] };
        },
        job: async (jobId, signal) => {
          jobPollCounts.set(jobId, (jobPollCounts.get(jobId) ?? 0) + 1);
          if (mode === "timeout") {
            return { id: jobId, status: "timeout", error: "服务端问答超时",
              trace: [{ type: "tool", status: "committed", summary: "新建笔记", areas: ["笔记"] }] };
          }
          if (mode === "done") {
            return {
              id: jobId,
              status: "done",
              result: { question: "重试问题", answer: "重试成功回答", sources: [], has_sources: false },
            };
          }
          return new Promise((resolve, reject) => {
            if (signal?.aborted) {
              reject(new DOMException("已取消", "AbortError"));
              return;
            }
            signal?.addEventListener("abort", () => reject(new DOMException("已取消", "AbortError")), { once: true });
            blockGate.promise.then(resolve, reject);
          });
        },
        cancelAskRequest: async (requestId) => {
          cancelledIds.push(requestId);
          return { request_id: requestId, cancelled: true };
        },
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__askControlReq = () => `req-${++reqSeq}`;

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__askControlApi; export const createAskRequestId = () => globalThis.__askControlReq();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry": "export function registerPendingFlush() {} export async function flushAllPendingWrites() { return { ok: true, failed: [] }; }",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        const focus = { source_version_id: "v-9", char_start: 0, quote: "节选" };
        const session = store.getState().createSession({
          kind: "source",
          label: "资料9",
          sourceIds: ["s-9"],
          sourceVersionIds: ["v-9"],
          sourceScopeId: null,
        });

        // 1. Start + amend + standalone stop
        const p1 = store.getState().submitQuestion(session.threadId, "重试问题", {
          focus,
          focusLabel: "当前划词",
        });
        await new Promise((r) => setTimeout(r, 15));
        const p2 = store.getState().amendQuestion(session.threadId, "限定在第一章");
        await new Promise((r) => setTimeout(r, 15));

        store.getState().cancelQuestion(session.threadId);
        await Promise.all([p1, p2]);
        assert.deepEqual(cancelledIds, ["req-1", "req-2"]);
        const cancelledRt = store.getState().runtimeByThread[session.threadId];
        assert.equal(cancelledRt.status, "cancelled");
        assert.equal(cancelledRt.lastQuestion, "重试问题");
        assert.deepEqual(cancelledRt.lastAmendments, ["限定在第一章"]);
        assert.deepEqual(cancelledRt.lastFocus, focus);

        // 2. Retry hits backend timeout -> must exit immediately on first poll and reuse stable agentTaskId!
        const stableTaskId = askCalls[0][10].agentTaskId;
        assert.equal(askCalls[1][10].agentTaskId, stableTaskId);
        assert.equal(cancelledRt.lastAgentTaskId, stableTaskId);

        mode = "timeout";
        await store.getState().submitQuestion(session.threadId, cancelledRt.lastQuestion, {
          isRetry: true,
        });
        assert.equal(jobPollCounts.get("job-3"), 1, "timeout status must exit polling loop immediately");
        assert.equal(askCalls[2][6], "req-3");
        assert.deepEqual(askCalls[2][10], {
          agentMode: true,
          agentTaskId: stableTaskId,
          amendments: ["限定在第一章"],
        });
        const timeoutRt = store.getState().runtimeByThread[session.threadId];
        assert.equal(timeoutRt.status, "error");
        assert.equal(timeoutRt.error, "服务端问答超时");
        assert.equal(timeoutRt.stoppedTrace[0].summary, "新建笔记");
        assert.deepEqual(timeoutRt.liveTrace, []);
        assert.equal(timeoutRt.lastAgentTaskId, stableTaskId);
        assert.equal(store.getState().sessions[session.threadId].turns.length, 1, "retry must not duplicate user turn");

        // 3. Retry after timeout succeeds without duplicating user turn and preserves amendments & task ID.
        mode = "done";
        await store.getState().submitQuestion(session.threadId, timeoutRt.lastQuestion, {
          isRetry: true,
        });
        assert.equal(askCalls[3][6], "req-4");
        assert.deepEqual(askCalls[3][9], focus);
        assert.equal(store.getState().runtimeByThread[session.threadId].stoppedTrace, undefined);
        assert.deepEqual(askCalls[3][10], {
          agentMode: true,
          agentTaskId: stableTaskId,
          amendments: ["限定在第一章"],
        });
        const doneSession = store.getState().sessions[session.threadId];
        assert.equal(doneSession.turns.length, 2);
        assert.deepEqual(doneSession.turns[0].amendments, ["限定在第一章"]);
        assert.equal(doneSession.turns[1].text, "重试成功回答");
        assert.equal(store.getState().runtimeByThread[session.threadId].status, "idle");
      } finally {
        delete globalThis.__askControlApi;
        delete globalThis.__askControlReq;
      }
    },
    { fastPoll: true },
  );
});

test("A2: askSessionStore uses UUID request_id as first agent_task_id, blocks send on flush failure, and syncs real agent_receipts", async () => {
  await withMockBrowserGlobals(
    async () => {
      const uuids = [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
        "33333333-3333-4333-8333-333333333333",
        "44444444-4444-4444-8444-444444444444",
      ];
      let uuidIdx = 0;
      const askCalls = [];
      const flushResults = [
        { ok: false, failed: ["notes-extension-store", "boards"] },
        { ok: true, failed: [] },
        { ok: true, failed: [] },
      ];
      let flushCalls = 0;

      globalThis.__a2StoreApi = {
        askAsync: async (...args) => {
          askCalls.push(args);
          return { id: `job-a2-${askCalls.length}`, request_id: args[6] };
        },
        job: async (jobId) => ({
          id: jobId,
          status: "done",
          result: {
            question: "把要点整理成随记",
            answer: "已按要求整理并记录。",
            sources: [],
            has_sources: false,
            agent_receipts: [
              { id: "ag_note_1", summary: "新建随记《内存模型要点》", undone: false },
              { id: "ag_board_1", summary: "在白板新增 2 张卡片", undone: false },
              { id: "", summary: "无效空 ID 应过滤", undone: false },
            ],
          },
        }),
        cancelAskRequest: async () => ({ cancelled: true }),
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__a2ReqId = () => uuids[uuidIdx++];
      globalThis.__a2Flush = async () => {
        const res = flushResults[Math.min(flushCalls, flushResults.length - 1)];
        flushCalls += 1;
        return res;
      };

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__a2StoreApi; export const createAskRequestId = () => globalThis.__a2ReqId();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry":
            "export function registerPendingFlush() {} export const flushAllPendingWrites = () => globalThis.__a2Flush();",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        const session = store.getState().createSession(mod.buildAllScope());

        // 1. Flush fails -> blocks sending, does NOT call api.askAsync, preserves task ID (= first UUID request_id) for retry.
        await store.getState().submitQuestion(session.threadId, "把要点整理成随记");
        assert.equal(flushCalls, 1);
        assert.equal(askCalls.length, 0, "failed flushAllPendingWrites must block api.askAsync");
        const blockedRt = store.getState().runtimeByThread[session.threadId];
        assert.equal(blockedRt.status, "error");
        assert.match(blockedRt.error, /笔记草稿.*白板草稿/);
        assert.equal(blockedRt.lastAgentTaskId, uuids[0], "first task id directly reuses UUID request_id");

        // 2. Retry after saving drafts -> new request_id (uuids[1]), reuses stable task id (uuids[0]).
        await store.getState().submitQuestion(session.threadId, blockedRt.lastQuestion, { isRetry: true });
        assert.equal(flushCalls, 2);
        assert.equal(askCalls.length, 1);
        assert.equal(askCalls[0][6], uuids[1], "retry must allocate a new request_id");
        assert.equal(askCalls[0][10].agentTaskId, uuids[0], "retry must reuse stable agent_task_id");

        const afterTurn1 = store.getState().sessions[session.threadId];
        assert.equal(afterTurn1.turns.length, 2);
        const assistantTurn = afterTurn1.turns[1];
        assert.deepEqual(assistantTurn.agentReceipts, [
          { id: "ag_note_1", summary: "新建随记《内存模型要点》", undone: false },
          { id: "ag_board_1", summary: "在白板新增 2 张卡片", undone: false },
        ]);
        const pendingSync = store.getState().pendingReceiptSyncs[assistantTurn.id];
        assert.ok(pendingSync, "completed turn with real receipts must enqueue receipt sync");
        assert.equal(pendingSync.threadId, session.threadId);
        assert.equal(pendingSync.receipts.length, 2);
        assert.equal(mod.hasActiveAskRun(), true, "don't close before the receipt has been reconciled");
        const handled = [];
        const stopWatch = mod.watchAgentReceipts(async (entry) => handled.push(entry.turnId));
        const stopDuplicate = mod.watchAgentReceipts(async (entry) => handled.push(entry.turnId));
        await Promise.resolve();
        await Promise.resolve();
        stopWatch();
        stopDuplicate();
        assert.deepEqual(handled, [assistantTurn.id]);
        assert.equal(mod.hasActiveAskRun(), false);
        assert.equal(store.getState().pendingReceiptSyncs[assistantTurn.id], undefined);

        // 3. Undoing an operation in history updates the turn's receipt state to undone: true.
        const savedTime = store.getState().sessions[session.threadId].updatedAt;
        store.getState().syncTurnReceiptsFromHistory(session.threadId, [
          { id: "ag_note_1", undone_at: 1735400000000 },
          { id: "ag_board_1", undone_at: null },
        ]);
        assert.deepEqual(store.getState().sessions[session.threadId].turns[1].agentReceipts, [
          { id: "ag_note_1", summary: "新建随记《内存模型要点》", undone: true },
          { id: "ag_board_1", summary: "在白板新增 2 张卡片", undone: false },
        ]);

        store.getState().syncTurnReceiptsFromHistory(session.threadId, [{ id: "ag_note_1", undone_at: null }]);
        assert.equal(store.getState().sessions[session.threadId].turns[1].agentReceipts[0].undone, true);
        assert.equal(store.getState().sessions[session.threadId].updatedAt, savedTime);

        // 4. Editing and resending an earlier turn creates a NEW agent_task_id (= uuids[2]).
        await store.getState().submitQuestion(session.threadId, "改写成对照表", { replaceFromIndex: 0 });
        assert.equal(askCalls.length, 2);
        assert.equal(askCalls[1][6], uuids[2]);
        assert.equal(askCalls[1][10].agentTaskId, uuids[2]);
        assert.notEqual(askCalls[1][10].agentTaskId, uuids[0]);
        const local = { ...session, updatedAt: "2026-12-30T09:00:00Z", pinned: true, customTitle: "旧名称" };
        const remote = { ...session, updatedAt: "2026-12-30 10:00:00", draft: "另一窗口的草稿" };
        const merge = (pending) => mod.mergeHydratedAskSessions({ t: remote }, { t: local }, {}, new Set(pending)).t;
        assert.equal(merge([]).draft, remote.draft);
        assert.equal(merge([]).pinned, undefined);
        assert.equal(merge([]).customTitle, undefined);
        assert.equal(merge(["t"]).customTitle, local.customTitle);
        assert.equal(store.getState().createSession(mod.buildAllScope("old-snapshot")).scope.sourceScopeId, null);
      } finally {
        delete globalThis.__a2StoreApi;
        delete globalThis.__a2ReqId;
        delete globalThis.__a2Flush;
      }
    },
    { fastPoll: true },
  );
});

test("A2: reconcileAgentReceipts refreshes affected domains, protects active drafts, and agent_changes undo avoids removeConfirmedNote and announceActionUndo", async () => {
  const refreshedDomains = [];
  const broadcasts = [];
  const toasts = [];
  const removedNotes = [];
  const announcedUndos = [];
  let membershipInvalidations = 0;
  let hydratedAnnotations = 0;
  const agentTaskUuid = "550e8400-e29b-41d4-a716-446655440000";

  globalThis.__a2HistoryStub = {
    pendingNoteId: "note-dirty-1",
    items: [
      {
        id: "ag_01",
        action: "agent_changes",
        title: "伴读整理",
        destination: "随记库",
        summary: "追加要点到随记",
        turn_id: agentTaskUuid,
        created_at: 1000,
        undone_at: null,
        note_id: "note-dirty-1",
        annotation_id: null,
        graph_id: null,
        source_id: "src-1",
        source_version_id: "ver-1",
        space_id: null,
      },
    ],
    api: {
      actionHistory: async () => globalThis.__a2HistoryStub.items,
      undoAction: async () => ({
        operation: { ...globalThis.__a2HistoryStub.items[0], undone_at: 2000 },
        board: null,
        space: null,
      }),
    },
    refresh: async (domain) => {
      refreshedDomains.push(domain);
    },
    broadcast: (domain, entity) => broadcasts.push([domain, entity]),
    announceUndo: (id) => announcedUndos.push(id),
    hydrateAnnotations: async () => {
      hydratedAnnotations += 1;
    },
    pushToast: (toast) => toasts.push(toast),
    removeConfirmedNote: (id) => removedNotes.push(id),
  };

  try {
    const mod = await loadTsModule("frontend/src/v2/features/workspace/useActionHistory.ts", {
      react:
        "export const useLayoutEffect = () => {}, useRef = current => ({ current }), useState = x => [Array.isArray(x) ? globalThis.__a2HistoryStub.items : x, () => {}];",
      "../../../api":
        "export const api = { actionHistory: (...a) => globalThis.__a2HistoryStub.api.actionHistory(...a), undoAction: (...a) => globalThis.__a2HistoryStub.api.undoAction(...a) }; export class ApiHttpError extends Error {}",
      "../../lib/desktopBridge":
        "export const desktopBridge = { window: { emitStateSync: (...a) => globalThis.__a2HistoryStub.broadcast(...a) } };",
      "../../lib/workspaceHydrator":
        "export const invalidateWorkspaceRefresh = () => {}, announceActionUndo = (id) => globalThis.__a2HistoryStub.announceUndo(id), refreshWorkspaceFromBackend = (d) => globalThis.__a2HistoryStub.refresh(d);",
      "../../stores/annotationStore":
        "export const hasPendingAnnotationEdit = () => false, useAnnotationStore = { getState: () => ({ hydrateAllFromServer: () => globalThis.__a2HistoryStub.hydrateAnnotations(), removeConfirmedAnnotation() {} }) };",
      "../../stores/boardStore":
        "export const hasPendingBoardSync = () => false, useBoardStore = { getState: () => ({ acceptConfirmedBoard: () => true }) };",
      "../../stores/notesExtensionStore":
        "export const hasPendingNoteEdit = (id) => id === globalThis.__a2HistoryStub.pendingNoteId, useNotesExtensionStore = { getState: () => ({ removeConfirmedNote: (id) => globalThis.__a2HistoryStub.removeConfirmedNote(id), removeAnnotationMetadata() {} }) };",
      "../../stores/uiStore":
        "export const useUiStore = { getState: () => ({ pushToast: (t) => globalThis.__a2HistoryStub.pushToast(t), collections: [], hydrateCollectionsFromWorkspace() {} }) };",
    });

    const synced = await mod.reconcileAgentReceipts(
      "thread-a2",
      [{ id: "ag_01", summary: "追加要点到随记", undone: false }],
      { onMembershipChange: () => { membershipInvalidations += 1; } },
    );

    assert.deepEqual(synced.domains, { boards: true, spaces: true, notes: true, annotations: true });
    assert.equal(synced.protectedDrafts, true, "overlapping local note draft must be detected & protected");
    assert.deepEqual(refreshedDomains, ["boards", "spaces", "notes"]);
    assert.equal(hydratedAnnotations, 1);
    assert.equal(membershipInvalidations, 1);
    assert.ok(toasts.some((t) => /草稿/.test(t.title)), "user must be informed that active draft was preserved");
    assert.ok(broadcasts.some(([d, e]) => d === "actions" && e === "thread-a2"));

    // Undo on agent_changes (board=null, space=null, turn_id=agent_task_id, id=ag_01) must NEVER call
    // removeConfirmedNote or announceActionUndo, and must refresh notes/spaces/boards from server truth.
    globalThis.__a2HistoryStub.pendingNoteId = "";
    refreshedDomains.length = 0;
    const undoneCallbacks = [];
    const hook = mod.useActionHistory("thread-a2", (op) => undoneCallbacks.push(op), () => {});
    await hook.dialog.onUndo("ag_01");
    assert.deepEqual(removedNotes, [], "agent_changes undo must NEVER call removeConfirmedNote");
    assert.deepEqual(announcedUndos, [], "agent_changes undo must NEVER call announceActionUndo");
    assert.deepEqual(refreshedDomains, ["notes", "spaces", "boards"]);
    assert.equal(undoneCallbacks.length, 1);
    assert.equal(undoneCallbacks[0].id, "ag_01");
    assert.equal(undoneCallbacks[0].turn_id, agentTaskUuid);

    // Lost undo response recovery for agent_changes via GET /ai/actions/history must also never call announceActionUndo.
    refreshedDomains.length = 0;
    globalThis.__a2HistoryStub.api.undoAction = async () => { throw new TypeError("disconnected"); };
    globalThis.__a2HistoryStub.api.actionHistory = async () => [
      { ...globalThis.__a2HistoryStub.items[0], undone_at: 2001 },
    ];
    const hook2 = mod.useActionHistory("thread-a2", (op) => undoneCallbacks.push(op), () => {});
    await hook2.dialog.onUndo("ag_01");
    assert.deepEqual(removedNotes, []);
    assert.deepEqual(announcedUndos, []);
    assert.deepEqual(refreshedDomains, ["notes", "spaces", "boards"]);
  } finally {
    delete globalThis.__a2HistoryStub;
  }
});

test("AskPane exposes A2 receipt UI, action history link, in-flight amend controls, and avoids permission-level UI or fake presets", () => {
  const askSrc = fs.readFileSync(
    path.resolve(frontendRoot, "src/v2/features/workspace/AskPane.tsx"),
    "utf8",
  );
  const storeSrc = fs.readFileSync(
    path.resolve(frontendRoot, "src/v2/stores/askSessionStore.ts"),
    "utf8",
  );
  const historyDialogSrc = fs.readFileSync(
    path.resolve(frontendRoot, "src/v2/features/workspace/ActionHistoryDialog.tsx"),
    "utf8",
  );

  // Unified companion reading discoverability copy + real receipt display + action history trigger.
  assert.match(askSrc, /资料.*笔记.*专题/);
  assert.match(askSrc, /turn\.agentReceipts/);
  assert.match(askSrc, /查看操作记录/);
  const appSrc = fs.readFileSync(path.resolve(frontendRoot, "src/v2/app/V2App.tsx"), "utf8");
  assert.match(appSrc, /watchAgentReceipts/);
  assert.match(appSrc, /reconcileAgentReceipts/);
  assert.doesNotMatch(askSrc, /consumePendingReceiptSync/);
  assert.match(askSrc, /syncTurnReceiptsFromHistory/);
  assert.match(historyDialogSrc, /打开随记/);

  // Pre-send flushAllPendingWrites coordination & stable agentTaskId wiring.
  assert.match(storeSrc, /flushAllPendingWrites/);
  assert.match(storeSrc, /agentTaskId/);

  // Must not add permission level controls or confirmation modals for A2 autonomous writes.
  assert.doesNotMatch(askSrc, /权限等级|确认执行写入|是否允许写入/);

  // In-flight amend UI + Enter wiring + user-panel amendment retention + standalone stop & retry.
  assert.match(askSrc, /handleAmendQuestion/);
  assert.match(askSrc, /storeAmendQuestion/);
  assert.match(askSrc, /turn\.amendments/);
  assert.match(askSrc, />\s*调整\s*</);
  assert.match(askSrc, />\s*停止\s*</);
  assert.match(askSrc, />\s*重试\s*</);

  // Must not display preset retrieval stages or un-emitted chain-of-thought placeholder text.
  assert.doesNotMatch(askSrc, /当前模型未输出原生思维链文本/);
  assert.doesNotMatch(storeSrc, /正在准备检索范围/);
  assert.doesNotMatch(storeSrc, /正在检索资料并推理回答/);
  assert.doesNotMatch(storeSrc, /createAskScope/);
});

test("A3: summarizeAskTurnUsage distinguishes actual, estimated, usage_complete=false, and missing usage without faking real spend", () => {
  // 1. Complete actual turn with explicit done.model_calls & done.usage_complete=true.
  const actual = summarizeAskTurnUsage({
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "tool", tool: "read_source", text: "读取原文 · 已读取" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
      { type: "tool", tool: "find_notes", text: "查找笔记 · 已读取" },
      { type: "llm", text: "请求模型 · 第 3 轮" },
      { type: "done", text: "回答完成", tokens: 26308, model_calls: 3, usage_complete: true },
    ],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 9_200,
      prompt_tokens: 22_500,
      completion_tokens: 3_808,
      reasoning_tokens: 900,
      total_tokens: 26_308,
      usage_ratio: 0.0719,
      estimated: false,
    },
  });
  assert.equal(actual.modelCalls, 3);
  assert.equal(actual.modelCallsSource, "done");
  assert.equal(actual.totalTokens, 26_308);
  assert.equal(actual.promptTokens, 22_500);
  assert.equal(actual.completionTokens, 3_808);
  assert.equal(actual.reasoningTokens, 900);
  assert.equal(actual.contextTokens, 9_200);
  assert.equal(actual.contextWindow, 128_000);
  assert.equal(actual.usageStatus, "actual");
  assert.equal(actual.usageIncomplete, false);

  // 2. usage_complete=false MUST NEVER pass off cumulative tokens as actual, even if contextUsage.estimated=false.
  const incompleteWithTokens = summarizeAskTurnUsage({
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
      { type: "llm", text: "请求模型 · 第 3 轮" },
      { type: "done", text: "回答完成", tokens: 18_400, model_calls: 3, usage_complete: false },
    ],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 6_100,
      prompt_tokens: 15_000,
      completion_tokens: 3_400,
      total_tokens: 18_400,
      usage_ratio: 0.0477,
      estimated: false,
    },
  });
  assert.equal(incompleteWithTokens.modelCalls, 3);
  assert.equal(incompleteWithTokens.totalTokens, 18_400);
  assert.equal(incompleteWithTokens.contextTokens, 6_100);
  assert.equal(incompleteWithTokens.usageStatus, "estimated");
  assert.equal(incompleteWithTokens.usageIncomplete, true);

  // 3. usage_complete=false with 0 or omitted tokens is missing, never 0 actual.
  const incompleteZero = summarizeAskTurnUsage({
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
      { type: "done", text: "回答完成", tokens: 0, model_calls: 2, usage_complete: false },
    ],
    contextUsage: null,
  });
  assert.equal(incompleteZero.modelCalls, 2);
  assert.equal(incompleteZero.totalTokens, null);
  assert.equal(incompleteZero.contextTokens, null);
  assert.equal(incompleteZero.usageStatus, "missing");
  assert.equal(incompleteZero.usageIncomplete, true);

  const incompleteOmitted = summarizeAskTurnUsage({
    trace: [{ type: "done", text: "回答完成", model_calls: 2, usage_complete: false }],
    contextUsage: null,
  });
  assert.equal(incompleteOmitted.modelCalls, 2);
  assert.equal(incompleteOmitted.totalTokens, null);
  assert.equal(incompleteOmitted.usageStatus, "missing");
  assert.equal(incompleteOmitted.usageIncomplete, true);

  // 4. Zero model calls with usage_complete=true and tokens=0 is genuine 0 actual.
  const zeroCallsActual = summarizeAskTurnUsage({
    trace: [{ type: "done", text: "回答完成", tokens: 0, model_calls: 0, usage_complete: true }],
  });
  assert.equal(zeroCallsActual.modelCalls, 0);
  assert.equal(zeroCallsActual.totalTokens, 0);
  assert.equal(zeroCallsActual.usageStatus, "actual");
  assert.equal(zeroCallsActual.usageIncomplete, false);

  // 4b. Falls back to contextUsage.model_calls when done.model_calls is absent (e.g. live polling snapshot).
  const fromContextUsageCalls = summarizeAskTurnUsage({
    trace: [{ type: "tool", tool: "read_source", text: "读取原文 · 已读取" }],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 5_100,
      model_calls: 2,
      prompt_tokens: 8_000,
      completion_tokens: 1_200,
      total_tokens: 9_200,
      usage_ratio: 0.0398,
      estimated: false,
    },
    live: true,
  });
  assert.equal(fromContextUsageCalls.modelCalls, 2);
  assert.equal(fromContextUsageCalls.modelCallsSource, "context_usage");
  assert.equal(fromContextUsageCalls.totalTokens, 9_200);
  assert.equal(fromContextUsageCalls.contextTokens, 5_100);
  assert.equal(fromContextUsageCalls.usageStatus, "actual");

  // 5. Contradictory usage_complete=true + contextUsage.estimated=true conservatively stays estimated.
  const contradictory = summarizeAskTurnUsage({
    trace: [{ type: "done", text: "回答完成", tokens: 4_200, model_calls: 1, usage_complete: true }],
    contextUsage: {
      model: "test",
      provider: "openai_compatible",
      context_window: 128_000,
      prompt_tokens: 3_000,
      completion_tokens: 1_200,
      total_tokens: 4_200,
      usage_ratio: 0.0328,
      estimated: true,
    },
  });
  assert.equal(contradictory.usageStatus, "estimated");
  assert.equal(contradictory.totalTokens, 4_200);

  // 6. Malformed negative / NaN / Infinity inputs never leak NaN.
  const malformed = summarizeAskTurnUsage({
    trace: [
      {
        type: "done",
        text: "回答完成",
        tokens: Number.NaN,
        model_calls: -2,
        usage_complete: true,
      },
    ],
    contextUsage: {
      model: "x",
      provider: "y",
      context_window: Number.NaN,
      context_tokens: Number.POSITIVE_INFINITY,
      prompt_tokens: -10,
      completion_tokens: Number.NaN,
      total_tokens: -1,
      usage_ratio: 0,
    },
  });
  assert.equal(malformed.modelCalls, null);
  assert.equal(malformed.totalTokens, null);
  assert.equal(malformed.contextTokens, null);
  assert.equal(malformed.contextWindow, null);
  assert.equal(malformed.usageStatus, "missing");
});

test("A3: summarizeAskTurnUsage and computeSessionContextSummary tolerate legacy messages and missing usage", () => {
  // 1. Legacy A1/A2 turn: llm steps + done.tokens WITHOUT model_calls or usage_complete, WITH contextUsage.
  const legacyAgent = summarizeAskTurnUsage({
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "tool", tool: "read_source", text: "读取原文 · 已读取" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
      { type: "done", text: "回答完成", tokens: 19_155 },
    ],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 9_800,
      prompt_tokens: 17_000,
      completion_tokens: 2_155,
      total_tokens: 19_155,
      usage_ratio: 0.0766,
      estimated: false,
    },
  });
  assert.equal(legacyAgent.modelCalls, 2);
  assert.equal(legacyAgent.modelCallsSource, "trace_llm");
  assert.equal(legacyAgent.totalTokens, 19_155);
  assert.equal(legacyAgent.contextTokens, 9_800);
  assert.equal(legacyAgent.usageStatus, "actual");

  // 2. Legacy turn with done.tokens ONLY (no usage_complete, no contextUsage) stays estimated.
  const legacyDoneOnly = summarizeAskTurnUsage({
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "done", text: "回答完成", tokens: 8_500 },
    ],
    contextUsage: undefined,
  });
  assert.equal(legacyDoneOnly.modelCalls, 1);
  assert.equal(legacyDoneOnly.totalTokens, 8_500);
  assert.equal(legacyDoneOnly.usageStatus, "estimated");

  // 3. Pre-A1 knowledge.answer_question turn (no done, no llm, has contextUsage without context_tokens).
  const preA1 = summarizeAskTurnUsage({
    trace: [
      { type: "plan", tool_name: "plan_retrieval", text: "规划检索" },
      { type: "tool", tool_name: "search_source_chunks", text: "检索原文" },
      { type: "thought", tool_name: "synthesize_answer", text: "调用模型综合推理", tokens: 4_200 },
    ],
    contextUsage: {
      model: "deepseek-reasoner",
      provider: "deepseek",
      context_window: 64_000,
      prompt_tokens: 4_200,
      completion_tokens: 1_400,
      reasoning_tokens: 600,
      total_tokens: 5_600,
      usage_ratio: 0.0875,
      estimated: false,
    },
  });
  assert.equal(preA1.modelCalls, null, "must not fabricate model call count for pre-A1 trace");
  assert.equal(preA1.modelCallsSource, "missing");
  assert.equal(preA1.totalTokens, 5_600);
  assert.equal(preA1.contextTokens, null);
  assert.equal(preA1.usageStatus, "actual");

  // 4. Legacy fallback done{tokens: 0} without contextUsage or usage_complete -> missing.
  const legacyZeroFallback = summarizeAskTurnUsage({
    trace: [{ type: "done", text: "生成完成", tokens: 0 }],
    contextUsage: null,
  });
  assert.equal(legacyZeroFallback.totalTokens, null);
  assert.equal(legacyZeroFallback.usageStatus, "missing");

  // 5. Legacy trace with tool steps only (no done, no contextUsage) -> missing.
  const legacyToolOnly = summarizeAskTurnUsage({
    trace: [{ type: "tool", tool_name: "search_source_chunks", text: "检索原文" }],
    contextUsage: null,
  });
  assert.equal(legacyToolOnly.modelCalls, null);
  assert.equal(legacyToolOnly.totalTokens, null);
  assert.equal(legacyToolOnly.usageStatus, "missing");

  // 6. Live turn before first context_usage arrives.
  const livePending = summarizeAskTurnUsage({
    trace: [{ type: "llm", text: "请求模型 · 第 1 轮" }],
    contextUsage: null,
    live: true,
  });
  assert.equal(livePending.modelCalls, 1);
  assert.equal(livePending.totalTokens, null);
  assert.equal(livePending.usageStatus, "missing");
  assert.equal(livePending.live, true);

  // 7. Malformed contextUsage in computeSessionContextSummary falls back safely without NaN.
  const malformedSummary = computeSessionContextSummary({
    turns: [
      { role: "user", text: "测试问题" },
      {
        role: "assistant",
        text: "测试回答",
        trace: [{ type: "done", text: "回答完成", tokens: 0, model_calls: 1, usage_complete: false }],
        contextUsage: {
          model: "deepseek-chat",
          provider: "deepseek",
          context_window: 128_000,
          context_tokens: 0,
          prompt_tokens: 0,
          completion_tokens: 0,
          total_tokens: 0,
          usage_ratio: 0,
          estimated: false,
        },
      },
    ],
    draft: "",
  });
  assert.equal(Number.isFinite(malformedSummary.usedTokens), true);
  assert.equal(malformedSummary.estimated, true);
  assert.equal(malformedSummary.latestTurnUsageStatus, "missing");
  assert.equal(malformedSummary.latestTurnTotalTokens, null);
  assert.equal(malformedSummary.latestTurnModelCalls, 1);
});

test("A3: multi-turn continuous session separates context window occupancy from per-turn and session cumulative usage", () => {
  const turn1 = {
    role: "assistant",
    text: "第一轮回答",
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "tool", tool: "read_source", text: "读取原文 · 已读取" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
      { type: "done", text: "回答完成", tokens: 7_500, model_calls: 2, usage_complete: true },
    ],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 4_000,
      prompt_tokens: 6_500,
      completion_tokens: 1_000,
      total_tokens: 7_500,
      usage_ratio: 0.0313,
      estimated: false,
    },
  };
  const turn2Incomplete = {
    role: "assistant",
    text: "第二轮回答",
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
      { type: "llm", text: "请求模型 · 第 3 轮" },
      { type: "llm", text: "请求模型 · 第 4 轮" },
      { type: "done", text: "回答完成", tokens: 28_000, model_calls: 4, usage_complete: false },
    ],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 9_600,
      prompt_tokens: 24_000,
      completion_tokens: 4_000,
      total_tokens: 28_000,
      usage_ratio: 0.075,
      estimated: true,
    },
  };
  const turn3Actual = {
    role: "assistant",
    text: "第三轮回答",
    trace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "done", text: "回答完成", tokens: 11_200, model_calls: 1, usage_complete: true },
    ],
    contextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 11_200,
      prompt_tokens: 9_800,
      completion_tokens: 1_400,
      total_tokens: 11_200,
      usage_ratio: 0.0875,
      estimated: false,
    },
  };

  // 1. Mixed 3-turn session: window occupancy = Turn 3's 11,200; session total = 46,700 (estimated due to Turn 2).
  const mixed = computeSessionContextSummary({
    turns: [
      { role: "user", text: "问题1" },
      turn1,
      { role: "user", text: "问题2" },
      turn2Incomplete,
      { role: "user", text: "问题3" },
      turn3Actual,
    ],
    draft: "",
  });
  assert.equal(mixed.usedTokens, 11_200, "window occupancy must use only latest turn context_tokens");
  assert.equal(mixed.contextUsageStatus, "actual");
  assert.equal(mixed.estimated, false);
  assert.equal(mixed.latestTurnTotalTokens, 11_200);
  assert.equal(mixed.latestTurnModelCalls, 1);
  assert.equal(mixed.latestTurnUsageStatus, "actual");
  assert.equal(mixed.sessionTurnCount, 3);
  assert.equal(mixed.sessionTotalTokens, 46_700);
  assert.equal(mixed.sessionModelCalls, 7);
  assert.equal(mixed.sessionUsageStatus, "estimated", "incomplete turn2 must prevent claiming actual session total");
  assert.equal(mixed.sessionMissingUsageTurns, 0);

  // 2. All-actual 2-turn session -> sessionUsageStatus === "actual".
  const allActual = computeSessionContextSummary({
    turns: [
      { role: "user", text: "问题1" },
      turn1,
      { role: "user", text: "问题3" },
      turn3Actual,
    ],
    draft: "",
  });
  assert.equal(allActual.usedTokens, 11_200);
  assert.equal(allActual.sessionTotalTokens, 18_700);
  assert.equal(allActual.sessionModelCalls, 3);
  assert.equal(allActual.sessionUsageStatus, "actual");
  assert.equal(allActual.sessionMissingUsageTurns, 0);

  // 3. Multi-turn session ending with missing-usage turn -> latestTurn is missing, window is estimated (stale), session tracks missing turn.
  const trailingMissing = computeSessionContextSummary({
    turns: [
      { role: "user", text: "问题1" },
      turn1,
      { role: "user", text: "问题2" },
      {
        role: "assistant",
        text: "第二轮无用量回传",
        trace: [{ type: "done", text: "回答完成", tokens: 0, model_calls: 2, usage_complete: false }],
        contextUsage: null,
      },
    ],
    draft: "",
  });
  assert.equal(trailingMissing.latestTurnTotalTokens, null);
  assert.equal(trailingMissing.latestTurnModelCalls, 2);
  assert.equal(trailingMissing.latestTurnUsageStatus, "missing");
  assert.equal(trailingMissing.latestTurnUsageIncomplete, true);
  assert.equal(trailingMissing.estimated, true, "stale earlier contextUsage must not claim actual");
  assert.equal(trailingMissing.contextUsageStatus, "estimated");
  assert.ok(trailingMissing.usedTokens > 4_000, "trailing unmeasured turns add client estimate to window occupancy");
  assert.equal(trailingMissing.sessionTotalTokens, 7_500);
  assert.equal(trailingMissing.sessionUsageStatus, "estimated");
  assert.equal(trailingMissing.sessionMissingUsageTurns, 1);

  // 4. Multi-turn session with an active live turn -> live context_tokens drives window occupancy while aggregating cumulative session spend.
  const withLive = computeSessionContextSummary({
    turns: [{ role: "user", text: "问题1" }, turn1],
    draft: "",
    liveTrace: [
      { type: "llm", text: "请求模型 · 第 1 轮" },
      { type: "tool", tool: "read_source", text: "读取原文 · 已读取" },
      { type: "llm", text: "请求模型 · 第 2 轮" },
    ],
    liveContextUsage: {
      model: "deepseek-chat",
      provider: "deepseek",
      context_window: 128_000,
      context_tokens: 6_400,
      prompt_tokens: 16_000,
      completion_tokens: 3_000,
      total_tokens: 19_000,
      usage_ratio: 0.05,
      estimated: false,
    },
  });
  assert.equal(withLive.usedTokens, 6_400);
  assert.equal(withLive.latestTurnTotalTokens, 19_000);
  assert.equal(withLive.latestTurnModelCalls, 2);
  assert.equal(withLive.latestTurnUsageStatus, "actual");
  assert.equal(withLive.sessionTurnCount, 2);
  assert.equal(withLive.sessionTotalTokens, 26_500);
  assert.equal(withLive.sessionModelCalls, 4);
  assert.equal(withLive.sessionUsageStatus, "actual");
});

test("A3: AgentTraceAccordion renders lightweight turn usage across actual, incomplete, missing, legacy, and live states without guessing fees", async () => {
  globalThis.__a3React = React;
  globalThis.__a3JsxRuntime = jsxRuntime;

  try {
    const iconNames = ["Brain", "CheckCircle2", "Compass", "Cpu", "Database", "Globe", "Sparkles"];
    const lucideStub = iconNames
      .map((name) => `export function ${name}() { return null; }`)
      .join("\n");
    const mod = await loadTsModule(
      "frontend/src/v2/features/workspace/AgentTraceAccordion.tsx",
      {
        react: "export default globalThis.__a3React; export const createElement = globalThis.__a3React.createElement;",
        "react/jsx-runtime":
          "export const jsx = globalThis.__a3JsxRuntime.jsx; export const jsxs = globalThis.__a3JsxRuntime.jsxs; export const Fragment = globalThis.__a3JsxRuntime.Fragment;",
        "lucide-react": lucideStub,
      },
    );
    const { AgentTraceAccordion } = mod;
    const renderHtml = (props) => renderToStaticMarkup(React.createElement(AgentTraceAccordion, props));
    const forbiddenFeePattern = /[¥$￥]|美元|人民币|费用|成本|预估花费/;

    // 1. Actual multi-call turn: shows model calls, cumulative actual usage, breakdown, and separate window occupancy.
    const actualHtml = renderHtml({
      trace: [
        { type: "llm", text: "请求模型 · 第 1 轮" },
        { type: "tool", tool: "read_source", text: "读取原文 · 已读取" },
        { type: "llm", text: "请求模型 · 第 2 轮" },
        { type: "tool", tool: "find_notes", text: "查找笔记 · 已读取" },
        { type: "llm", text: "请求模型 · 第 3 轮" },
        { type: "done", text: "回答完成", tokens: 26_308, model_calls: 3, usage_complete: true },
      ],
      contextUsage: {
        model: "deepseek-chat",
        provider: "deepseek",
        context_window: 128_000,
        context_tokens: 9_200,
        prompt_tokens: 22_500,
        completion_tokens: 3_808,
        reasoning_tokens: 900,
        total_tokens: 26_308,
        usage_ratio: 0.0719,
        estimated: false,
      },
      elapsedMs: 12_400,
    });
    assert.match(actualHtml, /data-testid="agent-turn-usage"/);
    assert.match(actualHtml, /模型请求.*3 次/);
    assert.match(actualHtml, /本轮累计.*26k tok.*实际/);
    assert.match(actualHtml, /输入 23k \/ 输出 3\.8k（含思考 900）/);
    assert.match(actualHtml, /窗口占用.*9\.2k \/ 128k tok/);
    assert.match(actualHtml, /累计 26k tok（实际）/);
    assert.doesNotMatch(actualHtml, forbiddenFeePattern);

    // 2. usage_complete=false with positive tokens: NEVER fakes actual, marks estimated & incomplete.
    const incompleteHtml = renderHtml({
      trace: [
        { type: "llm", text: "请求模型 · 第 1 轮" },
        { type: "llm", text: "请求模型 · 第 2 轮" },
        { type: "llm", text: "请求模型 · 第 3 轮" },
        { type: "done", text: "回答完成", tokens: 18_400, model_calls: 3, usage_complete: false },
      ],
      contextUsage: {
        model: "deepseek-chat",
        provider: "deepseek",
        context_window: 128_000,
        context_tokens: 6_100,
        prompt_tokens: 15_000,
        completion_tokens: 3_400,
        total_tokens: 18_400,
        usage_ratio: 0.0477,
        estimated: false,
      },
    });
    assert.match(incompleteHtml, /模型请求.*3 次/);
    assert.match(incompleteHtml, /约 18k tok/);
    assert.match(incompleteHtml, /估算 · 未完整回传/);
    assert.match(incompleteHtml, /累计约 18k tok（估算）/);
    assert.doesNotMatch(incompleteHtml, /实际|实测|实耗/);
    assert.doesNotMatch(incompleteHtml, forbiddenFeePattern);

    // 3. usage_complete=false with 0 tokens and no contextUsage: renders missing, never 0 tok actual.
    const missingIncompleteHtml = renderHtml({
      trace: [
        { type: "llm", text: "请求模型 · 第 1 轮" },
        { type: "llm", text: "请求模型 · 第 2 轮" },
        { type: "done", text: "回答完成", tokens: 0, model_calls: 2, usage_complete: false },
      ],
      contextUsage: null,
    });
    assert.match(missingIncompleteHtml, /模型请求.*2 次/);
    assert.match(missingIncompleteHtml, /缺失 · 未回传/);
    assert.match(missingIncompleteHtml, /用量缺失/);
    assert.doesNotMatch(missingIncompleteHtml, /实际|实测|实耗|0 tok/);

    // 4. Legacy message with llm + done.tokens only (no usage_complete, no contextUsage).
    const legacyHtml = renderHtml({
      trace: [
        { type: "llm", text: "请求模型 · 第 1 轮" },
        { type: "llm", text: "请求模型 · 第 2 轮" },
        { type: "done", text: "回答完成", tokens: 8_500 },
      ],
    });
    assert.match(legacyHtml, /模型请求.*2 次/);
    assert.match(legacyHtml, /约 8\.5k tok/);
    assert.match(legacyHtml, /估算/);
    assert.doesNotMatch(legacyHtml, /实际|实测|实耗/);

    // 5. Legacy message with tool step only (no done, no llm, no contextUsage).
    const legacyMissingHtml = renderHtml({
      trace: [{ type: "tool", tool_name: "search_source_chunks", text: "检索资料原文" }],
    });
    assert.match(legacyMissingHtml, /模型请求.*未记录/);
    assert.match(legacyMissingHtml, /本轮累计.*缺失/);
    assert.doesNotMatch(legacyMissingHtml, /实际|NaN/);

    // 6. Live running turn before usage returns.
    const liveHtml = renderHtml({
      trace: [{ type: "llm", text: "请求模型 · 第 1 轮" }],
      contextUsage: null,
      live: true,
    });
    assert.match(liveHtml, /执行中/);
    assert.match(liveHtml, /模型请求.*1 次/);
    assert.match(liveHtml, /当前累计.*待回传/);
    assert.doesNotMatch(liveHtml, /实际|NaN/);

    // 7. Zero-call actual short-circuit renders 0 次 & 0 tok (actual) cleanly.
    const zeroActualHtml = renderHtml({
      trace: [{ type: "done", text: "回答完成", tokens: 0, model_calls: 0, usage_complete: true }],
    });
    assert.match(zeroActualHtml, /模型请求.*0 次/);
    assert.match(zeroActualHtml, /本轮累计.*0 tok.*实际/);
    assert.match(zeroActualHtml, /累计 0 tok（实际）/);
    assert.doesNotMatch(zeroActualHtml, forbiddenFeePattern);

    // 8. AskPane wires AgentTraceAccordion with contextUsage & distinguishes window occupancy vs cumulative usage without fee guesses.
    const askSrc = fs.readFileSync(
      path.resolve(frontendRoot, "src/v2/features/workspace/AskPane.tsx"),
      "utf8",
    );
    const traceSrc = fs.readFileSync(
      path.resolve(frontendRoot, "src/v2/features/workspace/AgentTraceAccordion.tsx"),
      "utf8",
    );
    assert.match(askSrc, /contextUsage=\{turn\.contextUsage\}/);
    assert.match(askSrc, /contextUsage=\{runtime\.liveContextUsage\}/);
    assert.match(askSrc, /liveTrace:\s*runtime\.liveTrace/);
    assert.match(askSrc, /上下文窗口占用/);
    assert.match(askSrc, /本轮累计用量/);
    assert.match(askSrc, /会话累计/);
    assert.doesNotMatch(traceSrc, /[¥￥]|美元|人民币|费用|成本|预估花费|\$\s*\d/);
  } finally {
    delete globalThis.__a3React;
    delete globalThis.__a3JsxRuntime;
  }
});

test("A6: api.askThreadResume and api.askAsync serialize resume_request_id strictly for explicit agent resume", async () => {
  await withMockBrowserGlobals(async () => {
    const calls = [];
    const candidate = {
      request_id: "req-interrupted-1",
      agent_task_id: "550e8400-e29b-41d4-a716-446655440000",
      thread_id: "ask/thread:1",
      question: "整理两篇资料到笔记和白板",
      amendments: ["先整理笔记"],
      source_version_ids: null,
      source_scope_id: "scope-fixed-1",
      web_search_enabled: true,
      reasoning_effort: "high",
      steps: [{ title: "读取资料", status: "completed" }],
      receipts: [{ id: "rcpt-1", summary: "新建笔记《要点》", undone: false }],
    };

    globalThis.fetch = async (url, init) => {
      calls.push({
        url: String(url),
        method: init?.method ?? "GET",
        cache: init?.cache,
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (String(url).includes("/resume")) {
        const data = calls.length === 1 ? candidate : null;
        return { ok: true, status: 200, json: async () => ({ ok: true, data }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, data: { id: "job-resume-1", request_id: calls[calls.length - 1].body.request_id } }),
      };
    };

    const { api } = await loadTsModule("frontend/src/api.ts");

    const found = await api.askThreadResume("ask/thread:1");
    assert.equal(calls[0].url, "/api/v1/ask/threads/ask%2Fthread%3A1/resume");
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].cache, "no-store");
    assert.deepEqual(found, candidate);

    const empty = await api.askThreadResume("ask/thread:2");
    assert.equal(empty, null);

    // Explicit resume call sends resume_request_id alongside new request_id and original options.
    await api.askAsync(
      candidate.question,
      true,
      undefined,
      candidate.thread_id,
      true,
      undefined,
      "req-new-1",
      "scope-fixed-1",
      "high",
      undefined,
      {
        agentMode: true,
        agentTaskId: candidate.agent_task_id,
        amendments: candidate.amendments,
        resumeRequestId: candidate.request_id,
      },
    );
    assert.equal(calls[2].body.request_id, "req-new-1");
    assert.equal(calls[2].body.resume_request_id, "req-interrupted-1");
    assert.equal(calls[2].body.agent_task_id, candidate.agent_task_id);
    assert.equal(calls[2].body.source_scope_id, "scope-fixed-1");
    assert.equal("source_version_ids" in calls[2].body, false);
    assert.equal(calls[2].body.web_search_enabled, true);
    assert.equal(calls[2].body.reasoning_effort, "high");

    // Non-resume, agentMode=false, and blank resumeRequestId MUST omit resume_request_id.
    await api.askAsync("普通问题", true, undefined, "t-1", false, undefined, "req-new-2", undefined, undefined, undefined, {
      agentMode: true,
      agentTaskId: candidate.agent_task_id,
      amendments: [],
    });
    assert.equal("resume_request_id" in calls[3].body, false);
    assert.equal("reasoning_effort" in calls[3].body, false);

    await api.askAsync("关闭代理", true, undefined, "t-1", false, undefined, "req-new-3", undefined, "low", undefined, {
      agentMode: false,
      resumeRequestId: "req-interrupted-1",
    });
    assert.equal("resume_request_id" in calls[4].body, false);

    await api.askAsync("空白编号", true, undefined, "t-1", false, [], "req-new-4", undefined, undefined, undefined, {
      agentMode: true,
      agentTaskId: candidate.agent_task_id,
      resumeRequestId: "   ",
    });
    assert.equal("resume_request_id" in calls[5].body, false);
    assert.deepEqual(calls[5].body.source_version_ids, []);
  });
});

test("A6: askSessionStore requires manual resume, preserves original task options without duplicating user turns, and omits resume_request_id on amend/retry", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      const askCalls = [];
      const syncEvents = [];
      let flushShouldFail = true;
      let jobMode = "block";
      const jobGates = new Map();

      const candidate = {
        request_id: "req-interrupted-99",
        agent_task_id: "550e8400-e29b-41d4-a716-446655440000",
        thread_id: "",
        question: "跨重启继续整理资料与白板",
        amendments: ["先整理笔记", "白板只放核心结论"],
        source_version_ids: ["v-orig-1", "v-orig-2"],
        source_scope_id: null,
        web_search_enabled: true,
        reasoning_effort: "high",
        steps: [
          { title: "阅读资料", status: "completed" },
          { title: "更新白板", status: "in_progress" },
        ],
        receipts: [{ id: "rcpt-a6-1", summary: "已创建笔记《架构整理》", undone: false }],
      };

      globalThis.__a6ResumeApi = {
        askThreadResume: async (threadId) => ({ ...candidate, thread_id: threadId }),
        askAsync: async (...args) => {
          askCalls.push(args);
          const jobId = `job-a6-${askCalls.length}`;
          jobGates.set(jobId, deferred());
          return { id: jobId, request_id: args[6] };
        },
        job: async (jobId) => {
          if (jobMode === "done") {
            return {
              id: jobId,
              status: "done",
              result: {
                question: candidate.question,
                answer: "已续接完成剩余白板整理。",
                sources: [],
                has_sources: false,
                agent_receipts: [
                  { id: "rcpt-a6-1", summary: "已创建笔记《架构整理》", undone: false },
                  { id: "rcpt-a6-2", summary: "白板新增 2 张结论卡", undone: false },
                ],
              },
            };
          }
          if (jobMode === "fail") {
            return { id: jobId, status: "failed", error: "网络中断" };
          }
          return jobGates.get(jobId).promise;
        },
        cancelAskRequest: async () => ({ cancelled: true }),
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__a6ResumeReq = () => `req-a6-${++reqSeq}`;
      globalThis.__a6ResumeFlush = async () =>
        flushShouldFail ? { ok: false, failed: ["notes"] } : { ok: true, failed: [] };
      globalThis.__a6Sync = (domain, entityId) => syncEvents.push({ domain, entityId });

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__a6ResumeApi; export const createAskRequestId = () => globalThis.__a6ResumeReq();",
          "../lib/desktopBridge":
            "export const desktopBridge = { window: { emitStateSync(d, id) { globalThis.__a6Sync(d, id); } } };",
          "../lib/flushRegistry":
            "export function registerPendingFlush() {} export const flushAllPendingWrites = () => globalThis.__a6ResumeFlush();",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        // Session has different current UI toggles (webEnabled=false, reasoningEffort=low, all scope)
        // and already contains the original user turn before restart (missing the 2nd amendment).
        const session = store.getState().createSession(mod.buildAllScope());
        store.getState().updateSession(session.threadId, (cur) => ({
          ...cur,
          webEnabled: false,
          reasoningEffort: "low",
          turns: [mod.makeUserTurn(candidate.question, undefined, ["先整理笔记"])],
        }));

        // 1. Entering thread checks resume candidate, NEVER auto-resumes.
        const loaded = await store.getState().checkThreadResume(session.threadId);
        assert.equal(loaded?.request_id, "req-interrupted-99");
        assert.equal(askCalls.length, 0, "checking resume must NEVER auto-run askAsync");

        // 2. Dismissing hides banner without running or cancelling.
        store.getState().dismissResumeCandidate(session.threadId);
        assert.equal(
          store.getState().resumeByThread[session.threadId].dismissedRequestId,
          "req-interrupted-99",
        );
        assert.equal(askCalls.length, 0);

        // Re-entering thread clears dismissed flag and re-checks candidate.
        await store.getState().checkThreadResume(session.threadId, { clearDismissed: true });
        assert.equal(store.getState().resumeByThread[session.threadId].dismissedRequestId, null);

        // 3. Pre-send flush failure blocks resume before askAsync, leaves session untouched, and restores candidate.
        await store.getState().resumeInterruptedTask(session.threadId);
        assert.equal(askCalls.length, 0, "pre-send flush failure must block resume");
        assert.equal(store.getState().runtimeByThread[session.threadId].status, "error");
        assert.match(store.getState().runtimeByThread[session.threadId].error, /笔记草稿/);
        assert.deepEqual(
          store.getState().sessions[session.threadId].turns[0].amendments,
          ["先整理笔记"],
          "pre-send flush failure must not mutate session turns before askAsync succeeds",
        );
        assert.equal(
          store.getState().resumeByThread[session.threadId].candidate?.request_id,
          "req-interrupted-99",
          "candidate must stay available after pre-send flush block",
        );

        // 4. Manual resume with flush succeeding sends exact original options & new request_id without duplicating user turn.
        flushShouldFail = false;
        jobMode = "done";
        const resumed = await store.getState().resumeInterruptedTask(session.threadId);
        assert.equal(resumed, true);
        assert.equal(askCalls.length, 1);
        assert.equal(askCalls[0][0], candidate.question);
        assert.equal(askCalls[0][3], session.threadId);
        assert.equal(askCalls[0][4], true, "must preserve candidate.web_search_enabled=true");
        assert.deepEqual(askCalls[0][5], ["v-orig-1", "v-orig-2"], "must preserve original source_version_ids");
        assert.equal(askCalls[0][6], "req-a6-2", "must use fresh request_id");
        assert.equal(askCalls[0][7], undefined);
        assert.equal(askCalls[0][8], "high", "must preserve candidate.reasoning_effort=high");
        assert.deepEqual(askCalls[0][10], {
          agentMode: true,
          agentTaskId: candidate.agent_task_id,
          amendments: ["先整理笔记", "白板只放核心结论"],
          resumeRequestId: "req-interrupted-99",
        });
        assert.ok(
          syncEvents.some((ev) => ev.domain === "ask" && ev.entityId === session.threadId),
          "resuming should broadcast ask sync to other windows",
        );

        const afterResume = store.getState().sessions[session.threadId];
        assert.equal(afterResume.turns.length, 2, "must not duplicate existing user turn");
        assert.deepEqual(afterResume.turns[0].amendments, ["先整理笔记", "白板只放核心结论"]);
        assert.equal(afterResume.turns[1].text, "已续接完成剩余白板整理。");
        assert.equal(afterResume.turns[1].agentReceipts?.length, 2);

        // 5. Mid-flight amend on a resumed run and subsequent ordinary retry NEVER pass resumeRequestId.
        const session2 = store.getState().createSession(mod.buildAllScope());
        await store.getState().checkThreadResume(session2.threadId);
        jobMode = "block";
        const resumeRun = store.getState().resumeInterruptedTask(session2.threadId);
        await new Promise((r) => setTimeout(r, 15));
        assert.equal(askCalls[1][10].resumeRequestId, "req-interrupted-99");
        // session2 had no persisted user turn before crash -> appended once.
        assert.equal(store.getState().sessions[session2.threadId].turns.length, 1);

        jobMode = "fail";
        const amendRun = store.getState().amendQuestion(session2.threadId, "改用表格输出");
        jobGates.get("job-a6-2").resolve({ id: "job-a6-2", status: "cancelled" });
        await Promise.all([resumeRun, amendRun]);
        assert.equal("resumeRequestId" in askCalls[2][10], false, "amend must NOT carry resumeRequestId");
        assert.equal(askCalls[2][10].agentTaskId, candidate.agent_task_id);

        jobMode = "done";
        const errRt = store.getState().runtimeByThread[session2.threadId];
        await store.getState().submitQuestion(session2.threadId, errRt.lastQuestion, { isRetry: true });
        assert.equal("resumeRequestId" in askCalls[3][10], false, "ordinary retry must NOT carry resumeRequestId");
      } finally {
        delete globalThis.__a6ResumeApi;
        delete globalThis.__a6ResumeReq;
        delete globalThis.__a6ResumeFlush;
        delete globalThis.__a6Sync;
      }
    },
    { fastPoll: true },
  );
});

test("A6: askSessionStore fences stale resume checks across rapid switches/active runs and handles 409/expired by notifying and refreshing", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      const resumeChecks = [];
      const checkGates = [];
      let askError = null;
      let jobResult = {
        id: "job-race-1",
        status: "done",
        result: { question: "q", answer: "ok", sources: [], has_sources: false },
      };

      const makeCandidate = (threadId, reqId, question) => ({
        request_id: reqId,
        agent_task_id: "550e8400-e29b-41d4-a716-446655440000",
        thread_id: threadId,
        question,
        amendments: [],
        source_version_ids: null,
        source_scope_id: null,
        web_search_enabled: false,
        reasoning_effort: null,
        steps: [],
        receipts: [],
      });

      globalThis.__a6RaceApi = {
        askThreadResume: async (threadId, signal) => {
          const idx = resumeChecks.length;
          const gate = deferred();
          resumeChecks.push({ threadId, signal, idx });
          checkGates.push(gate);
          return gate.promise;
        },
        askAsync: async () => {
          if (askError) throw askError;
          return { id: "job-race-1", request_id: "req-ok" };
        },
        job: async () => jobResult,
        cancelAskRequest: async () => ({ cancelled: true }),
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__a6RaceReq = () => `req-race-${++reqSeq}`;

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__a6RaceApi; export const createAskRequestId = () => globalThis.__a6RaceReq();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry":
            "export function registerPendingFlush() {} export async function flushAllPendingWrites() { return { ok: true, failed: [] }; }",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        const sA = store.getState().createSession(mod.buildAllScope());
        const sB = store.getState().createSession(mod.buildAllScope());

        // 1. Out-of-order check on same thread: stale check #0 resolves AFTER check #1 -> must be ignored!
        const check0 = store.getState().checkThreadResume(sA.threadId);
        const check1 = store.getState().checkThreadResume(sA.threadId);
        assert.equal(resumeChecks[0].signal.aborted, true, "superseded check must abort old request");

        checkGates[1].resolve(makeCandidate(sA.threadId, "req-newer", "最新中断任务"));
        await check1;
        // Even if stale transport ignores AbortSignal and resolves late with old payload, sequence fence blocks it.
        checkGates[0].resolve(makeCandidate(sA.threadId, "req-stale", "过期的旧中断任务"));
        await check0;
        assert.equal(store.getState().resumeByThread[sA.threadId].candidate?.request_id, "req-newer");

        // 2. Cross-thread mismatched payload (e.g. proxy/stale misroute) is rejected.
        const checkMismatch = store.getState().checkThreadResume(sB.threadId);
        checkGates[2].resolve(makeCandidate(sA.threadId, "req-wrong-thread", "串线任务"));
        await checkMismatch;
        assert.equal(store.getState().resumeByThread[sB.threadId].candidate, null);

        // 3. 409 Conflict during manual resume clears runtime to idle, shows concise Chinese notice, and immediately refreshes!
        askError = Object.assign(new Error("该任务已由其他窗口继续"), { status: 409 });
        const resume409 = store.getState().resumeInterruptedTask(sA.threadId);
        await new Promise((r) => setTimeout(r, 15));
        // Refresh check (#3) should have been kicked off automatically.
        assert.equal(resumeChecks.length, 4);
        assert.equal(resumeChecks[3].threadId, sA.threadId);
        checkGates[3].resolve(null);
        await resume409;

        assert.equal(store.getState().runtimeByThread[sA.threadId].status, "idle");
        assert.equal(store.getState().resumeByThread[sA.threadId].candidate, null);
        assert.match(store.getState().resumeByThread[sA.threadId].notice, /已刷新|其他窗口/);

        // 4. 410 Expired refreshes and shows notice without leaking IDs.
        const check4 = store.getState().checkThreadResume(sA.threadId);
        checkGates[4].resolve(makeCandidate(sA.threadId, "req-expired-id-77", "将过期任务"));
        await check4;
        askError = Object.assign(new Error("resume expired"), { status: 410 });
        const resume410 = store.getState().resumeInterruptedTask(sA.threadId);
        await new Promise((r) => setTimeout(r, 15));
        assert.equal(resumeChecks.length, 6);
        checkGates[5].resolve(null);
        await resume410;
        assert.equal(store.getState().resumeByThread[sA.threadId].candidate, null);
        assert.match(store.getState().resumeByThread[sA.threadId].notice, /过期|失效/);
        assert.doesNotMatch(store.getState().resumeByThread[sA.threadId].notice, /req-expired-id-77/);

        // 5. Async worker-thread resume conflict during polling (another window won lock in Task.start) also notifies & refreshes!
        askError = null;
        const check5 = store.getState().checkThreadResume(sA.threadId);
        checkGates[6].resolve(makeCandidate(sA.threadId, "req-async-race-88", "并发续接冲突"));
        await check5;
        jobResult = {
          id: "job-race-1",
          status: "failed",
          error: "该任务已变化或已被接续，请刷新会话。",
        };
        const resumeAsyncConflict = store.getState().resumeInterruptedTask(sA.threadId);
        await new Promise((r) => setTimeout(r, 25));
        assert.equal(resumeChecks.length, 8);
        checkGates[7].resolve(null);
        await resumeAsyncConflict;
        assert.equal(store.getState().runtimeByThread[sA.threadId].status, "idle");
        assert.equal(store.getState().resumeByThread[sA.threadId].candidate, null);
        assert.match(store.getState().resumeByThread[sA.threadId].notice, /已被接续|刷新/);

        // 6. Late GET /resume arriving AFTER user starts a new question is ignored!
        jobResult = {
          id: "job-race-1",
          status: "done",
          result: { question: "q", answer: "ok", sources: [], has_sources: false },
        };
        const slowCheck = store.getState().checkThreadResume(sB.threadId);
        const submitRun = store.getState().submitQuestion(sB.threadId, "发起全新问题");
        checkGates[8].resolve(makeCandidate(sB.threadId, "req-late-after-submit", "迟到旧候选"));
        await Promise.all([slowCheck, submitRun]);
        assert.equal(store.getState().resumeByThread[sB.threadId].candidate, null);
      } finally {
        delete globalThis.__a6RaceApi;
        delete globalThis.__a6RaceReq;
      }
    },
    { fastPoll: true },
  );
});

test("A6: AskResumeBanner renders manual resume CTA, original goal & committed summaries without leaking any IDs, and AskPane wires thread-entry & cross-window checks", async () => {
  globalThis.__a6UiReact = React;
  globalThis.__a6UiJsxRuntime = jsxRuntime;

  try {
    const mod = await loadTsModule(
      "frontend/src/v2/features/workspace/AskResumeBanner.tsx",
      {
        react: "export default globalThis.__a6UiReact; export const createElement = globalThis.__a6UiReact.createElement;",
        "react/jsx-runtime":
          "export const jsx = globalThis.__a6UiJsxRuntime.jsx; export const jsxs = globalThis.__a6UiJsxRuntime.jsxs; export const Fragment = globalThis.__a6UiJsxRuntime.Fragment;",
      },
    );
    const { AskResumeBanner } = mod;
    const renderHtml = (props) => renderToStaticMarkup(React.createElement(AskResumeBanner, props));

    const candidate = {
      request_id: "req_secret_987654",
      agent_task_id: "550e8400-e29b-41d4-a716-446655440000",
      thread_id: "ask-thread-secret-42",
      question: "把这两篇论文整理成随记并同步到线索白板",
      amendments: ["优先提炼反例"],
      source_version_ids: ["ver_secret_101"],
      source_scope_id: "scope_secret_202",
      web_search_enabled: false,
      reasoning_effort: "medium",
      steps: [
        { title: "读取核心章节", status: "completed" },
        { title: "写入线索白板卡片", status: "in_progress" },
      ],
      receipts: [
        { id: "rcpt_secret_303", summary: "已新建随记《反例汇总》", undone: false },
        { id: "rcpt_secret_304", summary: "曾新建草稿专题", undone: true },
      ],
    };

    const html = renderHtml({
      candidate,
      notice: "",
      disabled: false,
      onResume: () => {},
      onDismiss: () => {},
      onDismissNotice: () => {},
      onOpenActionHistory: () => {},
    });

    assert.match(html, /data-testid="ask-resume-banner"/);
    assert.match(html, /继续未完成任务/);
    assert.match(html, /把这两篇论文整理成随记并同步到线索白板/);
    assert.match(html, /优先提炼反例/);
    assert.match(html, /已新建随记《反例汇总》/);
    assert.match(html, /曾新建草稿专题/);
    assert.match(html, /已撤销/);
    assert.match(html, /写入线索白板卡片/);

    for (const secretId of [
      "req_secret_987654",
      "550e8400-e29b-41d4-a716-446655440000",
      "ask-thread-secret-42",
      "ver_secret_101",
      "scope_secret_202",
      "rcpt_secret_303",
      "rcpt_secret_304",
    ]) {
      assert.equal(html.includes(secretId), false, `Resume UI must never expose ID: ${secretId}`);
    }

    // Notice-only view after 409 / expired refresh.
    const noticeHtml = renderHtml({
      candidate: null,
      notice: "该未完成任务已过期，已刷新最新状态。",
      disabled: false,
      onResume: () => {},
      onDismiss: () => {},
      onDismissNotice: () => {},
    });
    assert.match(noticeHtml, /data-testid="ask-resume-notice"/);
    assert.match(noticeHtml, /该未完成任务已过期，已刷新最新状态/);
    assert.doesNotMatch(noticeHtml, /继续未完成任务/);

    // Empty state renders nothing.
    assert.equal(
      renderHtml({
        candidate: null,
        notice: "",
        disabled: false,
        onResume: () => {},
        onDismiss: () => {},
        onDismissNotice: () => {},
      }),
      "",
    );

    // AskPane wires thread-entry resume check, cross-window onStateSync refresh, and manual resume button (never auto-runs).
    const askSrc = fs.readFileSync(
      path.resolve(frontendRoot, "src/v2/features/workspace/AskPane.tsx"),
      "utf8",
    );
    assert.match(askSrc, /checkThreadResume/);
    assert.match(askSrc, /resumeInterruptedTask/);
    assert.match(askSrc, /AskResumeBanner/);
    assert.match(askSrc, /onStateSync/);
    assert.match(askSrc, /disabled=\{isRunning \|\| resumeState\.status === "loading"\}/);
    assert.match(askSrc, /runtime\.lastQuestion && !visibleResumeCandidate/);
    // Ensure resumeInterruptedTask is never called inside any useEffect (manual user authorization only).
    const effectBlocks = askSrc.match(/useEffect\([\s\S]*?\n\s*\}, \[[^\]]*\]\);/g) ?? [];
    for (const block of effectBlocks) {
      assert.equal(
        block.includes("resumeInterruptedTask"),
        false,
        "AskPane must never auto-invoke resumeInterruptedTask inside useEffect",
      );
    }
  } finally {
    delete globalThis.__a6UiReact;
    delete globalThis.__a6UiJsxRuntime;
  }
});

test("A6-followup: resuming after [user, partial assistant] reuses original user turn, preserves partial receipt (3 messages total), and only matches interrupted tail", async () => {
  await withMockBrowserGlobals(
    async () => {
      let reqSeq = 0;
      const askCalls = [];
      let resumeCandidatesByThread = {};
      let askError = null;
      let nextResult = null;

      globalThis.__a6TailApi = {
        askThreadResume: async (threadId) => resumeCandidatesByThread[threadId] ?? null,
        askAsync: async (...args) => {
          askCalls.push(args);
          if (askError) throw askError;
          return { id: `job-tail-${askCalls.length}`, request_id: args[6] };
        },
        job: async (jobId) => ({
          id: jobId,
          status: "done",
          result: nextResult,
        }),
        cancelAskRequest: async () => ({ cancelled: true }),
        workspaceUpsertAskSession: async () => ({}),
        workspaceDeleteAskSession: async () => ({ deleted: true }),
      };
      globalThis.__a6TailReq = () => `req-tail-${++reqSeq}`;

      try {
        const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
          "../../api":
            "export const api = globalThis.__a6TailApi; export const createAskRequestId = () => globalThis.__a6TailReq();",
          "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
          "../lib/flushRegistry":
            "export function registerPendingFlush() {} export async function flushAllPendingWrites() { return { ok: true, failed: [] }; }",
          "./uiStore": "export function reportWriteFailure() {}",
        });

        const store = mod.useAskSessionStore;
        const question = "整理两篇文档到笔记并同步到白板";
        const taskId = "550e8400-e29b-41d4-a716-446655440000";

        // 1. Real desktop case: interrupted run already produced [user(Q), assistant(partial receipt)] before restart.
        //    Clicking manual resume MUST reuse user(Q), preserve assistant(partial receipt), and result in 3 messages total (NOT 4).
        const sPartial = store.getState().createSession(mod.buildAllScope());
        const origUserTurn = mod.makeUserTurn(question, undefined, ["先整理笔记"]);
        const partialTurn = mod.makeAssistantTurn(
          {
            question,
            answer: "模型未能继续回答。以下是已落库的操作，请到操作记录核对，无需重复执行。",
            partial: true,
            sources: [],
            has_sources: false,
            agent_receipts: [{ id: "rcpt-part-1", summary: "已新建随记《要点》", undone: false }],
          },
          sPartial.threadId,
        );
        assert.equal(partialTurn.partial, true, "makeAssistantTurn must persist partial=true");
        store.getState().updateSession(sPartial.threadId, (cur) => ({
          ...cur,
          turns: [origUserTurn, partialTurn],
        }));

        resumeCandidatesByThread[sPartial.threadId] = {
          request_id: "req-interrupted-partial-1",
          agent_task_id: taskId,
          thread_id: sPartial.threadId,
          question,
          amendments: ["先整理笔记", "补充白板"],
          source_version_ids: null,
          source_scope_id: null,
          web_search_enabled: false,
          reasoning_effort: "medium",
          steps: [
            { title: "新建随记", status: "completed" },
            { title: "同步白板", status: "in_progress" },
          ],
          receipts: [{ id: "rcpt-part-1", summary: "已新建随记《要点》", undone: false }],
        };

        // Checking & hydrating must NEVER auto-execute resume.
        await store.getState().checkThreadResume(sPartial.threadId);
        store.getState().hydrateFromWorkspace({ [sPartial.threadId]: store.getState().sessions[sPartial.threadId] });
        assert.equal(askCalls.length, 0, "must never auto-resume without explicit user click");

        nextResult = {
          question,
          answer: "已续接完成剩余白板卡片。",
          partial: false,
          sources: [],
          has_sources: false,
          agent_receipts: [
            { id: "rcpt-part-1", summary: "已新建随记《要点》", undone: false },
            { id: "rcpt-part-2", summary: "白板新增 2 张卡片", undone: false },
          ],
        };
        await store.getState().resumeInterruptedTask(sPartial.threadId);

        const turnsAfterPartialResume = store.getState().sessions[sPartial.threadId].turns;
        assert.equal(turnsAfterPartialResume.length, 3, "must have 3 messages: original user + partial receipt + resumed answer");
        assert.equal(turnsAfterPartialResume[0].id, origUserTurn.id, "must reuse original user turn ID");
        assert.deepEqual(turnsAfterPartialResume[0].amendments, ["先整理笔记", "补充白板"]);
        assert.equal(turnsAfterPartialResume[1].id, partialTurn.id, "must preserve original partial receipt turn");
        assert.equal(turnsAfterPartialResume[1].agentReceipts?.[0]?.id, "rcpt-part-1");
        assert.equal(turnsAfterPartialResume[2].role, "assistant");
        assert.equal(turnsAfterPartialResume[2].text, "已续接完成剩余白板卡片。");

        // 2. Legacy persisted session (before partial flag existed) with matching receipt ID on trailing assistant turn also reuses original user turn.
        const sLegacyPartial = store.getState().createSession(mod.buildAllScope());
        const legacyUser = mod.makeUserTurn(question);
        const legacyAssistant = {
          id: "a-legacy-partial",
          role: "assistant",
          text: "已落库部分结果，等待继续。",
          at: "10:00",
          agentReceipts: [{ id: "rcpt-legacy-1", summary: "新建笔记", undone: false }],
        };
        store.getState().updateSession(sLegacyPartial.threadId, (cur) => ({
          ...cur,
          turns: [legacyUser, legacyAssistant],
        }));
        resumeCandidatesByThread[sLegacyPartial.threadId] = {
          request_id: "req-legacy-partial-1",
          agent_task_id: taskId,
          thread_id: sLegacyPartial.threadId,
          question,
          amendments: [],
          source_version_ids: null,
          source_scope_id: null,
          web_search_enabled: false,
          reasoning_effort: null,
          steps: [],
          receipts: [{ id: "rcpt-legacy-1", summary: "新建笔记", undone: false }],
        };
        await store.getState().checkThreadResume(sLegacyPartial.threadId);
        await store.getState().resumeInterruptedTask(sLegacyPartial.threadId);
        const legacyTurns = store.getState().sessions[sLegacyPartial.threadId].turns;
        assert.equal(legacyTurns.length, 3);
        assert.equal(legacyTurns[0].id, legacyUser.id);
        assert.equal(legacyTurns[1].id, "a-legacy-partial");

        // 3. Completed previous Q&A with same question (NOT interrupted/partial) must NOT be hijacked — appends new user turn cleanly.
        const sCompletedPrev = store.getState().createSession(mod.buildAllScope());
        const oldUser = mod.makeUserTurn(question);
        const oldCompletedAssistant = mod.makeAssistantTurn(
          {
            question,
            answer: "上一轮已完整回答完毕。",
            partial: false,
            sources: [],
            has_sources: false,
            trace: [{ type: "done", text: "回答完成", tokens: 1200, model_calls: 1, usage_complete: true }],
          },
          sCompletedPrev.threadId,
        );
        store.getState().updateSession(sCompletedPrev.threadId, (cur) => ({
          ...cur,
          turns: [oldUser, oldCompletedAssistant],
        }));
        resumeCandidatesByThread[sCompletedPrev.threadId] = {
          request_id: "req-new-interrupted-2",
          agent_task_id: taskId,
          thread_id: sCompletedPrev.threadId,
          question,
          amendments: [],
          source_version_ids: null,
          source_scope_id: null,
          web_search_enabled: false,
          reasoning_effort: null,
          steps: [],
          receipts: [],
        };
        await store.getState().checkThreadResume(sCompletedPrev.threadId);
        await store.getState().resumeInterruptedTask(sCompletedPrev.threadId);
        const completedPrevTurns = store.getState().sessions[sCompletedPrev.threadId].turns;
        assert.equal(completedPrevTurns.length, 4, "must NOT reuse an older completed turn that is not an interrupted partial tail");
        assert.equal(completedPrevTurns[2].role, "user");
        assert.notEqual(completedPrevTurns[2].id, oldUser.id);

        // 4. Resume conflict (409) clears expired resume button even if stale refresh echoes rejected request_id,
        //    and MUST NOT append orphan user turn or sync session before askAsync succeeds.
        const sConflict = store.getState().createSession(mod.buildAllScope());
        const staleCandidate = {
          request_id: "req-stale-conflict-9",
          agent_task_id: taskId,
          thread_id: sConflict.threadId,
          question,
          amendments: ["补充冲突项"],
          source_version_ids: null,
          source_scope_id: null,
          web_search_enabled: false,
          reasoning_effort: null,
          steps: [],
          receipts: [],
        };
        resumeCandidatesByThread[sConflict.threadId] = staleCandidate;
        await store.getState().checkThreadResume(sConflict.threadId);
        askError = Object.assign(new Error("任务已变化或不可续接，请刷新会话。"), { status: 409 });
        await store.getState().resumeInterruptedTask(sConflict.threadId);

        assert.equal(store.getState().sessions[sConflict.threadId].turns.length, 0, "409 resume must not leave an orphan user turn");
        assert.equal(
          store.getState().resumeByThread[sConflict.threadId].candidate,
          null,
          "expired resume candidate & button must be cleared even if refresh echoes rejected request_id",
        );
        assert.match(store.getState().resumeByThread[sConflict.threadId].notice, /不可续接|刷新/);
        assert.equal(store.getState().runtimeByThread[sConflict.threadId].status, "idle");
        assert.equal(store.getState().runtimeByThread[sConflict.threadId].lastQuestion, "");

        // 5. Same-thread post-run check: partial=true and non-cancelled failure check resume after active clears; user cancel does not.
        askError = null;
        let resumeCheckCalls = 0;
        const origCheck = globalThis.__a6TailApi.askThreadResume;
        globalThis.__a6TailApi.askThreadResume = async (tid) => {
          resumeCheckCalls += 1;
          return origCheck(tid);
        };
        const sSameThread = store.getState().createSession(mod.buildAllScope());
        resumeCandidatesByThread[sSameThread.threadId] = {
          request_id: "req-partial-in-place",
          agent_task_id: taskId,
          thread_id: sSameThread.threadId,
          question: "长任务中途掉线",
          amendments: [],
          source_version_ids: null,
          source_scope_id: null,
          web_search_enabled: false,
          reasoning_effort: null,
          steps: [],
          receipts: [{ id: "rcpt-inline-1", summary: "已提交第一项", undone: false }],
        };
        nextResult = {
          question: "长任务中途掉线",
          answer: "模型未能继续回答。以下是已落库的操作，请到操作记录核对，无需重复执行。",
          partial: true,
          sources: [],
          has_sources: false,
          agent_receipts: [{ id: "rcpt-inline-1", summary: "已提交第一项", undone: false }],
        };
        await store.getState().submitQuestion(sSameThread.threadId, "长任务中途掉线");
        assert.equal(resumeCheckCalls, 1, "partial=true finish must auto-check resumable candidate in-place");
        assert.equal(store.getState().resumeByThread[sSameThread.threadId].candidate?.request_id, "req-partial-in-place");

        // Non-user-cancelled error also auto-checks resume so resume CTA replaces misleading retry.
        const sErr = store.getState().createSession(mod.buildAllScope());
        resumeCandidatesByThread[sErr.threadId] = {
          request_id: "req-err-in-place",
          agent_task_id: taskId,
          thread_id: sErr.threadId,
          question: "异常中断任务",
          amendments: [],
          source_version_ids: null,
          source_scope_id: null,
          web_search_enabled: false,
          reasoning_effort: null,
          steps: [],
          receipts: [],
        };
        const origJob = globalThis.__a6TailApi.job;
        globalThis.__a6TailApi.job = async (jobId) => ({ id: jobId, status: "failed", error: "连接断开" });
        const checksBeforeErr = resumeCheckCalls;
        await store.getState().submitQuestion(sErr.threadId, "异常中断任务");
        assert.equal(resumeCheckCalls, checksBeforeErr + 1, "non-cancelled failure must check resume after active clears");
        assert.equal(store.getState().resumeByThread[sErr.threadId].candidate?.request_id, "req-err-in-place");

        // User-initiated cancel MUST NOT auto-check resume.
        const sCancel = store.getState().createSession(mod.buildAllScope());
        globalThis.__a6TailApi.job = (_jobId, signal) =>
          new Promise((_, reject) => {
            signal?.addEventListener("abort", () => reject(new DOMException("已取消", "AbortError")), { once: true });
          });
        const checksBeforeCancel = resumeCheckCalls;
        const cancelRun = store.getState().submitQuestion(sCancel.threadId, "主动取消任务");
        await new Promise((r) => setTimeout(r, 15));
        store.getState().cancelQuestion(sCancel.threadId);
        await cancelRun;
        assert.equal(resumeCheckCalls, checksBeforeCancel, "user cancel must not check resume");
        globalThis.__a6TailApi.job = origJob;
      } finally {
        delete globalThis.__a6TailApi;
        delete globalThis.__a6TailReq;
      }
    },
    { fastPoll: true },
  );
});

test("关闭窗口先收取输入框草稿，防抖保存失败时必须重试或拒绝关闭", async () => {
  await withMockBrowserGlobals(async () => {
    const started = deferred();
    const pending = deferred();
    const writes = [];
    globalThis.__a9Save = async (id, record) => {
      writes.push(record.scope.draft);
      if (writes.length === 1) { started.resolve(); return pending.promise; }
      if (writes.length === 2) throw new Error("retry failed");
    };
    try {
      const mod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
        "../../api": "export const api = {workspaceUpsertAskSession: globalThis.__a9Save}; export const createAskRequestId = () => 'id';",
        "../lib/desktopBridge": "export const desktopBridge = {window: {emitStateSync() {}}};",
        "../lib/flushRegistry": "export function registerPendingFlush(id, flush, saved) {globalThis.__a9Check = {flush, saved}} export function flushAllPendingWrites() {}",
        "./uiStore": "export function reportWriteFailure() {}",
      });
      const store = mod.useAskSessionStore;
      const { threadId } = store.getState().createSession(mod.buildAllScope(), "在途");
      const { flush, saved } = globalThis.__a9Check;
      await started.promise;
      const closing = flush();
      pending.reject(new Error("write failed"));
      await assert.rejects(closing, /retry failed/);
      assert.equal(saved(), false);
      await flush();
      assert.equal(saved(), true);
      let dirty = true;
      const off = mod.registerComposerDraft({ dirty: () => dirty, flush: () => {
        dirty = false;
        store.getState().updateSession(threadId, (s) => ({ ...s, draft: "最后一次按键" }));
      }});
      assert.equal(saved(), false);
      await flush();
      assert.equal(saved(), true);
      off();
      assert.deepEqual(writes, ["在途", "在途", "在途", "最后一次按键"]);
    } finally {
      delete globalThis.__a9Save;
      delete globalThis.__a9Check;
    }
  });
});

test("专题伴读只补读未载全的成员，拒绝等长错位或残缺列表", async () => {
  const { spaceSelection } = await loadTsModule("frontend/src/v2/lib/assistantEntry.ts", {});
  const all = [{ id: "a" }, { id: "b", archived_at: "2026-12-01" }];
  const never = () => assert.fail("完整列表不应重复读取");
  assert.deepEqual(await spaceSelection([], [], never), []);
  assert.equal(await spaceSelection(["b", "a"], all, never), all);
  assert.equal(await spaceSelection(["a", "b"], [all[0]], async () => all), all);
  assert.equal(await spaceSelection(["a", "b"], [], async () => []), null);
  assert.equal(await spaceSelection(["a", "c"], all, async () => all), null);
  assert.equal(await spaceSelection(["a", "b"], [], async () => [all[0], all[0]]), null);
});
