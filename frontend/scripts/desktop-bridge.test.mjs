import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, "..");
const repoRoot = path.resolve(frontendRoot, "..");

function read(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

test("saved graph keeps its verified identity and only resumes unfinished phases", async () => {
  const { generationTaskUpdate, resumeGenerationRequest } = await loadTsModule(
    "frontend/src/v2/lib/generationTask.ts",
  );
  const task = { id: "local", jobId: "g1", status: "generating", progress: 84 };
  const snap = {
    id: "g1", attempt: 1, status: "timeout", core_saved: true, resumable: true,
    persisted_graph_id: "original", result: { id: "stale", resumable: true },
    elapsed_ms: 302400, total_tokens: 123197, error: "任务超过允许处理时间",
  };
  const saved = { ...task, ...generationTaskUpdate(task, snap) };
  assert.equal(saved.status, "saved");
  assert.equal(saved.retryable, false);
  assert.equal(saved.graphId, "original");
  assert.equal(saved.progress, 90);
  assert.equal(saved.totalTokens, snap.total_tokens);
  assert.equal(saved.error, undefined);
  assert.deepEqual(resumeGenerationRequest(saved), { graph_id: "original", request_id: "post-save-1" });
  assert.deepEqual(resumeGenerationRequest(saved), resumeGenerationRequest({ ...saved }));
  assert.notEqual(resumeGenerationRequest({ ...saved, attempt: 2 }).request_id, "post-save-1");

  for (const override of [
    { core_saved: false }, { resumable: false }, { phase_status_unavailable: true }, { persisted_graph_id: null },
  ]) {
    const next = generationTaskUpdate(task, { ...snap, ...override });
    assert.equal(next.retryable, false);
    assert.equal(resumeGenerationRequest(next), null);
  }
  for (const status of ["interrupted", "cancelled", "error", "done"]) {
    assert.equal(generationTaskUpdate(task, { ...snap, status }).status, "saved");
  }
  assert.equal(generationTaskUpdate(task, { id: "g1", status: "done", result: { id: "graph" } }).status, "done");
  assert.equal(generationTaskUpdate(task, { id: "g1", status: "timeout", retryable: true }).retryable, true);
  assert.equal(generationTaskUpdate(task, { ...snap, id: "old" }), null);
  assert.equal(generationTaskUpdate({ ...task, attempt: 2 }, snap), null);
  assert.equal(generationTaskUpdate(saved, snap), null);
});

test("api.ts injects X-KnowNexus-Token across all fetch transports and raises ApiHttpError", () => {
  const apiSrc = read("frontend/src/api.ts");
  assert.match(apiSrc, /export const SIDECAR_TOKEN_HEADER = "X-KnowNexus-Token"/);
  assert.match(apiSrc, /export function configureApiConnection\(/);
  assert.match(apiSrc, /throw new ApiHttpError\(/);
  assert.match(apiSrc, /workspaceSnapshot:/);
  assert.match(apiSrc, /workspaceMigrateLocal:/);
  assert.match(apiSrc, /workspaceUpsertBoardOverlay:/);
  assert.doesNotMatch(apiSrc, /fetch\(`\$\{API_ROOT\}/, "No hardcoded static API_ROOT fetch calls should remain");
});

test("P5-E: retry during a delayed failed write checks fresh state before acknowledging", async () => {
  const { createPrepareCloseHandler } = await loadTsModule("frontend/src/v2/lib/flushRegistry.ts");
  const replies = [];
  let release;
  let tries = 0;
  const first = new Promise(resolve => { release = resolve; });
  const handle = createPrepareCloseHandler(
    async () => ++tries === 1 ? first : true,
    async (id, ok) => { replies.push([id, ok]); return true; },
  );
  const a = handle({ requestId: 20 });
  const b = handle({ requestId: 21 });
  await new Promise(setImmediate);
  assert.equal(tries, 1);
  assert.equal(replies.length, 0);
  release(false);
  await Promise.all([a, b]);
  assert.deepEqual(replies, [[20, false], [21, true]]);
});

test("P5-E: a failed annotation write cannot pass a second flush just because its timer is gone", async () => {
  await withMockBrowserGlobals(async () => {
    let allow = false;
    let registered;
    window.captureHandler = (fn, check) => { registered = { fn, check }; };
    window.updateStub = async () => { if (!allow) throw new Error("disk full"); };
    const mod = await loadTsModule("frontend/src/v2/stores/annotationStore.ts", {
      "../../api": "export const api = { updateSourceAnnotation: () => window.updateStub() };",
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
      "../lib/flushRegistry": "export function registerPendingFlush(_, fn, check) { window.captureHandler(fn, check); }",
      "./uiStore": "export function reportWriteFailure(info) { window.retry = info.onRetry; }",
    });
    mod.useAnnotationStore.setState({ byDoc: { "s:v": [{ id: "a", note: "", synced: true }] } });
    mod.useAnnotationStore.getState().updateNote("s", "v", "a", "keep");
    await assert.rejects(registered.fn, /disk full/);
    await registered.fn();
    assert.equal(registered.check(), false);
    allow = true;
    await window.retry();
    assert.equal(registered.check(), true);
  });
});

test("P5-E: check for unsaved edits after concurrent flushes settle, including idle failed queues", async () => {
  const { registerPendingFlush, flushAllPendingWrites } = await loadTsModule("frontend/src/v2/lib/flushRegistry.ts");
  let saved = false;
  const unregister = registerPendingFlush("queue", async () => {}, () => saved);
  assert.deepEqual(await flushAllPendingWrites(), { ok: false, failed: ["queue"] });
  const unregisterDraft = registerPendingFlush("draft", async () => {
    await Promise.resolve();
    saved = true;
  });
  assert.equal((await flushAllPendingWrites()).ok, true);
  unregisterDraft();
  unregister();
});

test("P5-E: restore failure, duplicate event and a later quit each acknowledge the right request", async () => {
  await withMockBrowserGlobals(async () => {
    const acks = [];
    let receive;
    window.__TAURI__ = {
      event: { listen: async (_, listener) => { receive = listener; return () => {}; } },
      core: { invoke: async (name, args) => {
        assert.equal(name, "confirm_close_ready");
        acks.push(args);
        return true;
      } },
    };
    const { desktopBridge: { window: bridge } } = await loadTsModule("frontend/src/v2/lib/desktopBridge.ts");
    const { createPrepareCloseHandler } = await loadTsModule("frontend/src/v2/lib/flushRegistry.ts");
    const seen = [];
    let writes = 0;
    const handle = createPrepareCloseHandler(async () => ++writes > 1, bridge.confirmCloseReady);
    const stop = bridge.onPrepareClose((ev) => { seen.push(ev.reason); void handle(ev); });
    const send = (requestId, reason) => receive({ payload: { requestId, reason, label: "main" } });
    send(0, "close");
    send(11, "restore");
    send(11, "restore");
    await new Promise(setImmediate);
    send(12, "quit");
    await new Promise(setImmediate);
    stop();
    send(13, "storage");
    assert.deepEqual(seen, ["restore", "restore", "quit"]);
    assert.equal(writes, 2);
    assert.deepEqual(acks, [{ requestId: 11, ok: false }, { requestId: 12, ok: true }]);
  });
});

test("P5-E: false, empty rejection, storage quota and outstanding writes fail closed", async () => {
  const { writeStoredCaptureDraft } = await loadTsModule("frontend/src/v2/lib/quickCaptureSession.ts");
  const draft = { title: "draft", body: "keep", color: "blue", spaceId: null };
  assert.equal(writeStoredCaptureDraft(null, draft), false);
  assert.equal(writeStoredCaptureDraft({ setItem() { throw new Error("quota"); } }, draft), false);
  assert.equal(writeStoredCaptureDraft(createMemoryStorage(), draft), true);
  const { createPrepareCloseHandler, flushAllPendingWrites, registerPendingFlush } =
    await loadTsModule("frontend/src/v2/lib/flushRegistry.ts");
  const replies = [];
  const handle = createPrepareCloseHandler(
    async () => (await flushAllPendingWrites(30)).ok,
    async (id, ok) => { replies.push([id, ok]); return true; },
  );
  const remove = registerPendingFlush("test-false", async () => false);
  const reject = registerPendingFlush("test-empty-rejection", () => Promise.reject());
  const failed = await flushAllPendingWrites(100);
  assert.deepEqual(failed.failed.sort(), ["test-empty-rejection", "test-false"]);
  remove(); reject();
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const stop = registerPendingFlush("test-timeout", () => pending);
  await handle({ requestId: 1 });
  await handle({ requestId: 2 });
  release(true);
  await new Promise(setImmediate);
  stop();
  await handle({ requestId: 3 });
  assert.deepEqual(replies, [[1, false], [2, false], [3, true]]);
});

test("desktopBridge.ts keeps single transport per runtime and Tauri v2 global IPC without npm bloat", () => {
  const bridgeSrc = read("frontend/src/v2/lib/desktopBridge.ts");
  assert.match(bridgeSrc, /export function detectDesktopRuntime\(/);
  assert.match(bridgeSrc, /get_sidecar_connection/);
  assert.match(bridgeSrc, /open_workspace_window/);
  assert.match(bridgeSrc, /set_window_progress/);
  assert.match(bridgeSrc, /hide_quick_capture/);
  assert.match(bridgeSrc, /emit_state_sync/);
  assert.match(bridgeSrc, /get_app_preferences/);
  assert.match(bridgeSrc, /set_close_action/);
  assert.match(bridgeSrc, /quit_app/);
  assert.match(bridgeSrc, /get_sidecar_status/);
  assert.match(bridgeSrc, /restart_sidecar/);
  assert.match(bridgeSrc, /knownexus:\/\/navigate/);
  assert.match(bridgeSrc, /knownexus:\/\/sidecar-status/);
  assert.match(bridgeSrc, /BroadcastChannel/);
  assert.match(bridgeSrc, /if \(isTauriDesktop\(\)\) \{[\s\S]*?return;/, "Tauri must not double-emit over BroadcastChannel");
  assert.doesNotMatch(bridgeSrc, /from "@tauri-apps\//, "desktopBridge must use withGlobalTauri to keep first-load JS lean");
});

test("boardStore and notesExtensionStore guard 409 single-flight concurrency and hl- temp IDs", () => {
  const boardSrc = read("frontend/src/v2/stores/boardStore.ts");
  assert.match(boardSrc, /inFlightGraphs/);
  assert.match(boardSrc, /dirtyGraphs/);
  assert.match(boardSrc, /err instanceof ApiHttpError && err\.status === 409/);
  assert.match(boardSrc, /versionByGraph\[graphId\] \?\? 0/);

  const notesSrc = read("frontend/src/v2/stores/notesExtensionStore.ts");
  assert.match(notesSrc, /export function isTemporaryAnnotationId\(/);
  assert.match(notesSrc, /startsWith\("hl-"\)/);
  assert.match(notesSrc, /persistNoteLinkToServer/);

  const hydratorSrc = read("frontend/src/v2/lib/workspaceHydrator.ts");
  assert.match(hydratorSrc, /isTemporaryAnnotationId/);
  assert.match(hydratorSrc, /refreshSeq/);
  assert.match(hydratorSrc, /isServerWorkspaceEmpty/);
  assert.match(hydratorSrc, /shouldRecoverLocalWorkspace/);
  assert.doesNotMatch(
    hydratorSrc,
    /missingLocalNotes/,
    "must not re-POST individually deleted rows into a populated remote DB",
  );
  assert.match(hydratorSrc, /localNotesExist && !serverNotesExist/);
});

test("all 5 frontend stores wire SQLite write-through and workspace hydration", () => {
  const storeFiles = [
    "frontend/src/v2/stores/notesExtensionStore.ts",
    "frontend/src/v2/stores/boardStore.ts",
    "frontend/src/v2/stores/islandStore.ts",
    "frontend/src/v2/stores/askSessionStore.ts",
    "frontend/src/v2/stores/uiStore.ts",
  ];
  for (const rel of storeFiles) {
    const src = read(rel);
    assert.match(src, /hydrate.*FromWorkspace/, `${rel} must expose workspace hydration action`);
    assert.match(src, /desktopBridge\.window\.emitStateSync/, `${rel} must emit cross-window sync events`);
  }
});

test("main.tsx skips Service Worker registration in Tauri runtime and bootstraps Sidecar connection", () => {
  const mainSrc = read("frontend/src/main.tsx");
  assert.match(mainSrc, /desktopBridge\.init\(\)/);
  assert.match(mainSrc, /configureApiConnection\(/);
  assert.match(mainSrc, /!isTauriDesktop\(\)/);
  assert.match(mainSrc, /initWorkspaceHydration\(\)/);
});

test("Tauri v2 shell enforces explicit CSP and path containment", () => {
  const conf = JSON.parse(read("src-tauri/tauri.conf.json"));
  assert.equal(typeof conf.app.security.csp, "string");
  assert.match(conf.app.security.csp, /default-src 'self'/);
  assert.match(conf.app.security.csp, /object-src 'none'/);

  const commandsRs = read("src-tauri/src/commands.rs");
  assert.match(commandsRs, /validate_reveal_target/);
  assert.match(commandsRs, /strip_windows_verbatim_prefix/);
  assert.match(commandsRs, /is_symlink\(\)/);
});

test("frameless native desktop shell removes browser tabs/status bar and wires Bear Studio + Detective Board", () => {
  const shellSrc = read("frontend/src/v2/app/AppShell.tsx");
  assert.match(shellSrc, /DesktopSidebar/);
  assert.match(shellSrc, /FloatingWindowControls/);
  assert.match(shellSrc, /DesktopContextMenu/);
  assert.doesNotMatch(shellSrc, /DesktopTitlebar/, "DesktopTitlebar must remain removed");
  assert.doesNotMatch(shellSrc, /DesktopTopBar/, "Browser-style DesktopTopBar must remain removed");
  assert.doesNotMatch(shellSrc, /DesktopStatusBar/, "IDE-style DesktopStatusBar must remain removed");
  assert.match(
    shellSrc,
    /<FloatingWindowControls \/>\s*<TaskTray \/>\s*<main\b/,
    "TaskTray must live inside the vertical main canvas column above <main>, never as a flex-row sibling",
  );
  const taskTraySrc = read("frontend/src/v2/app/TaskTray.tsx");
  assert.match(taskTraySrc, /data-task-dock="desktop-popover"/);
  assert.match(taskTraySrc, /desktopBridge\.window\.setProgressBar/);

  const controlsSrc = read("frontend/src/v2/components/desktop/FloatingWindowControls.tsx");
  assert.match(controlsSrc, /isMac \?/, "FloatingWindowControls must render controls on both macOS and Windows");
  assert.match(controlsSrc, /#ff5f57/, "macOS frameless window must expose traffic-light close control");

  const v2AppSrc = read("frontend/src/v2/app/V2App.tsx");
  assert.match(v2AppSrc, /const NotesStudioPage = lazy\(/);
  assert.match(v2AppSrc, /path="\/notes" element=\{<NotesStudioPage \/>\}/);

  const notesPageSrc = read("frontend/src/v2/features/notes/NotesStudioPage.tsx");
  assert.match(notesPageSrc, /WikiLinkPopover/);
  assert.match(notesPageSrc, /buildNestedTagTree/);
  assert.match(notesPageSrc, /detectWikiLinkTrigger/);
  assert.match(notesPageSrc, /openDetached/);
  assert.match(notesPageSrc, /\/galaxy\?concept=/);
  assert.match(notesPageSrc, /matchesTitleMention/);
  assert.match(notesPageSrc, /handledNewRef/);
  assert.doesNotMatch(notesPageSrc, /ns-bear-rail/, "duplicate notes sidebar rail must remain removed");
  assert.match(notesPageSrc, /ns-info-popover/);

  const knowledgeSrc = read("frontend/src/v2/features/knowledge/KnowledgePage.tsx");
  assert.match(knowledgeSrc, /locateClueParagraph/);
  assert.match(knowledgeSrc, /v2-clue-source-drawer/);
  assert.match(knowledgeSrc, /v2-clue-highlight-block/);

  const notesStoreSrc = read("frontend/src/v2/stores/notesExtensionStore.ts");
  assert.match(notesStoreSrc, /未命名笔记/);
  assert.match(notesStoreSrc, /err instanceof ApiHttpError && err\.status === 404/);

  const windowRs = read("src-tauri/src/window.rs");
  assert.match(windowRs, /fnv1a_32_hex/);
});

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
        name: "test-stubs",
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
  let setCount = 0;
  return {
    get setCount() {
      return setCount;
    },
    resetCount() {
      setCount = 0;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      setCount += 1;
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

function withMockBrowserGlobals(fn) {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevFetch = globalThis.fetch;
  const storage = createMemoryStorage();
  const mockWin = {
    localStorage: storage,
    setTimeout: globalThis.setTimeout.bind(globalThis),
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

test("P4-B: confirmed card groups use one undo step and never overwrite concurrent edits", async () => {
  await withMockBrowserGlobals(async () => {
    const mod = await loadTsModule("frontend/src/v2/stores/boardStore.ts", {
      "../../api": `
        export class ApiHttpError extends Error { status = 409; }
        export const api = {
          workspaceUpsertBoardOverlay: async (id, payload, version) => {
            globalThis.__boardVersions.push(version);
            throw new ApiHttpError("conflict");
          },
        };
      `,
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
      "../lib/flushRegistry": "export function registerPendingFlush() {}",
      "./uiStore": "export function reportWriteFailure() {}",
    });
    const get = mod.useBoardStore.getState;
    const card = { id: "pnote-1", title: "中心", body: "内容", x: 20, y: 30, color: "#2563eb" };
    const payload = { schema_version: 4, pinnedNotes: [card, { ...card, id: "pnote-2" }] };
    const result = { graph_id: "g", version: 1, payload };
    globalThis.__boardVersions = [];
    try {
      assert.ok(get().acceptConfirmedBoard(result));
      assert.ok(get().acceptConfirmedBoard(result));
      assert.equal(get().byGraph.g.pinnedNotes.length, 2);
      assert.equal(get().historyByGraph.g.past.length, 1);
      assert.equal(mod.hasPendingBoardSync("g"), false);
      assert.ok(get().undo("g"));
      assert.equal(get().byGraph.g.pinnedNotes.length, 0);
      assert.equal(get().acceptConfirmedBoard({ ...result, version: 2 }), false);
      get().hydrateFromWorkspace({ g: { version: 2, overlay: payload } });
      assert.equal(get().versionByGraph.g, 1);
      await assert.rejects(get().flushPendingSync());
      assert.deepEqual(globalThis.__boardVersions, [1]);
      assert.equal(get().versionByGraph.g, 1);
      assert.equal(get().byGraph.g.pinnedNotes.length, 0);
      assert.equal(mod.hasPendingBoardSync("g"), true);
    } finally {
      delete globalThis.__boardVersions;
    }
  });
});

test("P4-C: atomic board updates cannot be replayed locally or revived by an older snapshot", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    const { useBoardStore, hasPendingBoardSync } = await loadTsModule("frontend/src/v2/stores/boardStore.ts", {
      "../../api": "export class ApiHttpError extends Error {} export const api = {};",
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
      "../lib/flushRegistry": "export function registerPendingFlush() {}",
      "./uiStore": "export function reportWriteFailure() {}",
    });
    const get = useBoardStore.getState;
    const manual = { id: "manual", title: "手工卡片", body: "保留", x: 5, y: 10, color: "#2563eb" };
    const organized = { ...manual, id: "organized", title: "整理卡片" };
    const original = { schema_version: 4, pinnedNotes: [manual] };
    const withOrganized = { ...original, pinnedNotes: [manual, organized] };
    assert.ok(get().acceptConfirmedBoard({ graph_id: "g", version: 1, payload: original }));
    assert.equal(get().historyByGraph.g.past.length, 1);
    assert.ok(get().acceptConfirmedBoard({ graph_id: "g", version: 2, payload: withOrganized }, true));
    assert.deepEqual(get().byGraph.g.pinnedNotes.map(({ id }) => id), ["manual", "organized"]);
    assert.equal(get().undo("g"), false);
    assert.equal(get().redo("g"), false);

    assert.ok(get().acceptConfirmedBoard({ graph_id: "g", version: 3, payload: original }, true));
    assert.equal(get().undo("g"), false);
    assert.equal(get().redo("g"), false);
    get().hydrateFromWorkspace({ g: { version: 2, overlay: withOrganized } });
    assert.equal(get().versionByGraph.g, 3);
    assert.deepEqual(get().byGraph.g.pinnedNotes.map(({ id }) => id), ["manual"]);
    assert.deepEqual(
      JSON.parse(storage.getItem("nexus-v2-investigation-boards")).g.pinnedNotes.map(({ id }) => id),
      ["manual"],
    );
    assert.equal(hasPendingBoardSync("g"), false);
  });
});

test("P4-C: an older document annotation response cannot revive an annotation after global hydration", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    let finishOldLoad;
    const oldLoad = new Promise((resolve) => { finishOldLoad = resolve; });
    const annotation = {
      id: "ann_old", source_id: "source", source_version_id: "version",
      quote: "原文", note: "批注", color: "amber", created_at: "2026-12-17", updated_at: "2026-12-17",
    };
    let documentResponse = oldLoad;
    globalThis.__annotationHydrationApi = {
      sourceAnnotations: () => documentResponse,
      listAllAnnotations: async () => [],
    };
    try {
      const { useAnnotationStore } = await loadTsModule("frontend/src/v2/stores/annotationStore.ts", {
        "../../api": "export const api = globalThis.__annotationHydrationApi;",
        "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
        "../lib/flushRegistry": "export function registerPendingFlush() {}",
        "./uiStore": "export function reportWriteFailure() {}",
      });
      const get = useAnnotationStore.getState;
      get().acceptAnnotation(annotation);
      const pending = get().loadFromServer("source", "version");
      assert.equal(get().byDoc["source:version"][0].id, "ann_old");
      await get().hydrateAllFromServer();
      assert.deepEqual(get().byDoc, {});
      finishOldLoad([annotation]);
      await pending;
      assert.deepEqual(get().byDoc, {});
      assert.deepEqual(JSON.parse(storage.getItem("nexus-v2-doc-annotations")), {});

      documentResponse = Promise.resolve([{ ...annotation, id: "ann_new" }]);
      await get().loadFromServer("source", "version");
      assert.deepEqual(get().byDoc["source:version"].map(({ id }) => id), ["ann_new"]);
    } finally {
      delete globalThis.__annotationHydrationApi;
    }
  });
});

test("confirmed annotations fence only their own document while another read is in flight", async () => {
  await withMockBrowserGlobals(async () => {
    const reads = new Map();
    const annotation = (sourceId, id) => ({
      id, source_id: sourceId, source_version_id: "version",
      quote: "原文", note: "", color: "amber", created_at: "2026-12-17", updated_at: "2026-12-17",
    });
    globalThis.__annotationDocumentRaceApi = {
      sourceAnnotations: (id) => new Promise((resolve) => { reads.set(id, resolve); }),
    };
    try {
      const { useAnnotationStore } = await loadTsModule("frontend/src/v2/stores/annotationStore.ts", {
        "../../api": "export const api = globalThis.__annotationDocumentRaceApi;",
        "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
        "../lib/flushRegistry": "export function registerPendingFlush() {}",
        "./uiStore": "export function reportWriteFailure() {}",
      });
      const get = useAnnotationStore.getState;
      const oldA = get().loadFromServer("a", "version");
      const unrelatedB = get().loadFromServer("b", "version");
      get().acceptAnnotation(annotation("a", "old"));
      get().removeConfirmedAnnotation("a", "version", "old");
      get().acceptAnnotation(annotation("a", "new"));

      reads.get("b")([annotation("b", "visible")]);
      await unrelatedB;
      reads.get("a")([annotation("a", "old")]);
      await oldA;
      assert.deepEqual(get().byDoc["b:version"]?.map(({ id }) => id), ["visible"]);
      assert.deepEqual(get().byDoc["a:version"]?.map(({ id }) => id), ["new"]);
    } finally {
      delete globalThis.__annotationDocumentRaceApi;
    }
  });
});

test("an older annotation snapshot preserves newer document reads and confirmed removals", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    const annotation = (sourceId, id) => ({
      id, source_id: sourceId, source_version_id: "version",
      quote: "原文", note: "", color: "amber", created_at: "2026-12-17", updated_at: "2026-12-17",
    });
    let finishSnapshot;
    globalThis.__annotationSnapshotRaceApi = {
      listAllAnnotations: () => new Promise((resolve) => { finishSnapshot = resolve; }),
      sourceAnnotations: async () => [annotation("b", "fresh")],
    };
    try {
      const { useAnnotationStore } = await loadTsModule("frontend/src/v2/stores/annotationStore.ts", {
        "../../api": "export const api = globalThis.__annotationSnapshotRaceApi;",
        "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync() {} } };",
        "../lib/flushRegistry": "export function registerPendingFlush() {}",
        "./uiStore": "export function reportWriteFailure() {}",
      });
      const get = useAnnotationStore.getState;
      const oldSnapshot = get().hydrateAllFromServer();
      await get().loadFromServer("b", "version");
      finishSnapshot([annotation("a", "snapshot"), annotation("b", "stale")]);
      await oldSnapshot;

      const expectedIds = { "a:version": ["snapshot"], "b:version": ["fresh"] };
      const ids = (byDoc) => Object.fromEntries(
        Object.entries(byDoc).map(([key, items]) => [key, items.map(({ id }) => id)]),
      );
      assert.deepEqual(ids(get().byDoc), expectedIds);

      const snapshotBeforeRemoval = get().hydrateAllFromServer();
      get().removeConfirmedAnnotation("c", "version", "removed");
      finishSnapshot([annotation("a", "snapshot"), annotation("b", "fresh"), annotation("c", "removed")]);
      await snapshotBeforeRemoval;
      assert.deepEqual(ids(get().byDoc), expectedIds);
      assert.deepEqual(ids(JSON.parse(storage.getItem("nexus-v2-doc-annotations"))), expectedIds);
    } finally {
      delete globalThis.__annotationSnapshotRaceApi;
    }
  });
});

test("Audit #9 & #24: islandStore normalizes zIndex into [30..34] and defers localStorage writes during drag", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    const mod = await loadTsModule("frontend/src/v2/stores/islandStore.ts", {
      "../../api": "export const api = { workspaceUpsertWindowLayout: () => Promise.resolve({}) };",
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync: () => {} } };",
    });

    const { ISLAND_Z_MIN, ISLAND_Z_MAX, normalizeIslandZIndices, useIslandStore } = mod;
    assert.equal(ISLAND_Z_MIN, 30);
    assert.equal(ISLAND_Z_MAX, 34);

    // Corrupted legacy zIndex values (including > 50 that used to cover modals) clamp into [30..34]
    const corrupted = {
      ask: { id: "ask", mode: "floating", x: 100, y: 100, width: 400, height: 500, zIndex: 999 },
      notes: { id: "notes", mode: "floating", x: 120, y: 120, width: 400, height: 500, zIndex: 88 },
      radar: { id: "radar", mode: "closed", x: 140, y: 140, width: 390, height: 500, zIndex: -5 },
      typography: { id: "typography", mode: "closed", x: 160, y: 160, width: 340, height: 440, zIndex: 70 },
      toc: { id: "toc", mode: "closed", x: 40, y: 88, width: 280, height: 460, zIndex: 55 },
    };
    const normalized = normalizeIslandZIndices(corrupted);
    const zValues = Object.values(normalized).map((i) => i.zIndex).sort((a, b) => a - b);
    assert.deepEqual(zValues, [30, 31, 32, 33, 34]);
    assert.equal(normalized.ask.zIndex, 34);
    assert.equal(normalized.notes.zIndex, 33);
    assert.equal(normalized.radar.zIndex, 30);

    // Repeatedly focusing islands 60 times must never exceed zIndex 34
    const ids = ["ask", "notes", "radar", "typography", "toc"];
    for (let i = 0; i < 60; i += 1) {
      useIslandStore.getState().bringToFront(ids[i % ids.length]);
    }
    const afterLoop = Object.values(useIslandStore.getState().islands).map((it) => it.zIndex);
    assert.ok(afterLoop.every((z) => z >= 30 && z <= 34), `zIndex escaped [30..34]: ${afterLoop}`);
    assert.equal(useIslandStore.getState().islands.toc.zIndex, 34);

    // Drag moves with persist:false must NOT touch localStorage until commitIslandLayout()
    storage.resetCount();
    useIslandStore.getState().moveIsland("ask", 210, 140, { persist: false });
    useIslandStore.getState().moveIsland("ask", 240, 160, { persist: false });
    useIslandStore.getState().resizeIsland("ask", 480, 600, { persist: false });
    assert.equal(storage.setCount, 0, "drag/resize frames must not write localStorage");
    assert.equal(useIslandStore.getState().islands.ask.x, 240);
    assert.equal(useIslandStore.getState().islands.ask.width, 480);
    useIslandStore.getState().commitIslandLayout();
    assert.equal(storage.setCount, 1, "commitIslandLayout should persist once on pointerup");
  });
});

test("Audit #8: cross-window deletions do not resurrect in askSessionStore, workspaceHydrator, or uiStore", async () => {
  await withMockBrowserGlobals(async () => {
    const askMod = await loadTsModule("frontend/src/v2/stores/askSessionStore.ts", {
      "../../api":
        "export const api = { workspaceUpsertAskSession: () => Promise.resolve({}), workspaceDeleteAskSession: () => Promise.resolve({ deleted: true }), cancelAskRequest: () => Promise.resolve({}) }; export const createAskRequestId = () => 'req-1';",
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync: () => {} } };",
    });

    const baseScope = { kind: "all", label: "全部资料", sourceIds: [], sourceVersionIds: [], sourceScopeId: null };
    const mkSession = (threadId, updatedAt, turns = []) => ({
      threadId,
      scope: baseScope,
      turns,
      draft: "",
      webEnabled: false,
      reasoningEffort: "medium",
      updatedAt,
    });

    const merged = askMod.mergeHydratedAskSessions(
      { "t-keep": mkSession("t-keep", "2026-12-08T10:00:00Z") },
      {
        "t-keep": mkSession("t-keep", "2026-12-08T09:00:00Z"),
        "t-deleted-remote": mkSession("t-deleted-remote", "2026-12-08T11:00:00Z"),
        "t-running-local": mkSession("t-running-local", "2026-12-08T11:00:00Z"),
        "t-pending-sync": mkSession("t-pending-sync", "2026-12-08T11:00:00Z"),
      },
      {
        "t-running-local": { ...askMod.IDLE_ASK_RUNTIME, status: "running" },
      },
      new Set(["t-pending-sync"]),
    );

    assert.ok(merged["t-keep"], "server-present session stays");
    assert.equal(merged["t-deleted-remote"], undefined, "remotely deleted idle session must NOT resurrect");
    assert.ok(merged["t-running-local"], "actively running local session is preserved");
    assert.ok(merged["t-pending-sync"], "unsynced new local session is preserved");

    const hydratorMod = await loadTsModule("frontend/src/v2/lib/workspaceHydrator.ts", {
      "../../api": "export const api = { actionHistory: async () => [{ id: 'ag_1', undone_at: 1 }], workspaceSnapshot: async () => globalThis.__workspaceSnap };",
      "./desktopBridge": "export const desktopBridge = { window: { emitStateSync: (domain, entityId) => { globalThis.__localUndo = { domain, entityId }; }, onStateSync: (cb) => { globalThis.__sendWorkspaceSync = cb; return () => {}; } } };",
      "../stores/annotationStore": "export const useAnnotationStore = { getState: () => ({ hydrateAllFromServer: async () => {} }) };",
      "../stores/askSessionStore":
        "export const readAgentTarget = (x) => x; export const normalizeReasoningEffort = (x) => x; export const sanitizeAskTurns = (x) => x || []; export const sessionDisplayTitle = () => ''; export const useAskSessionStore = { getState: () => ({ sessions: globalThis.__a9Sessions || {}, syncTurnReceiptsFromHistory(id, rows) { globalThis.__a9Undo = [id, rows] }, hydrateFromWorkspace: () => {} }) };",
      "../stores/boardStore":
        "export const normalizeBoardOverlay = (x) => x; export const useBoardStore = { getState: () => ({ byGraph: {}, hydrateFromWorkspace: () => {} }) };",
      "../stores/islandStore":
        "export const ISLAND_LAYOUT_KEY = 'reader-islands'; export const useIslandStore = { getState: () => ({ islands: {}, hydrateFromWorkspace: () => {} }) };",
      "../stores/notesExtensionStore":
        "export const decodeRelationLabel = () => ({ kind: 'supports' }); export const isTemporaryAnnotationId = () => false; export const useNotesExtensionStore = { getState: () => ({ standaloneNotes: [], extensionsById: {}, links: [], hydrateFromWorkspace: () => {} }) };",
      "../stores/uiStore":
        "export const DESKTOP_PREFS_LAYOUT_KEY = 'desktop-prefs'; export const useUiStore = { getState: () => ({ collections: [], exportPrefsPayload: () => ({}), hydrateCollectionsFromWorkspace: () => {}, hydratePrefsFromWorkspace: () => {} }) };",
    });

    const emptySnap = {
      spaces: [],
      standalone_notes: [],
      annotation_extensions: {},
      note_links: [],
      board_overlays: {},
      window_layouts: {},
      ask_ui_sessions: [],
    };
    const populatedSnap = {
      ...emptySnap,
      window_layouts: { "desktop-prefs": { payload: { theme: "light" } } },
    };
    const localWithNote = {
      standalone_notes: [{ id: "note-1", title: "Old", content: "Body" }],
    };

    // P4-C: a remote undo can arrive before the originating window gets its confirmation.
    globalThis.__workspaceSnap = populatedSnap;
    window.localStorage.setItem("nexus-v2-migrated-v1", "1");
    try {
      assert.equal(await hydratorMod.initWorkspaceHydration(), populatedSnap);
      globalThis.__a9Sessions = { t: { turns: [{ agentReceipts: [{ id: "ag_1" }] }] } };
      globalThis.__sendWorkspaceSync({ domain: "actions", entityId: "t" });
      await Promise.resolve();
      assert.deepEqual(globalThis.__a9Undo, ["t", [{ id: "ag_1", undone_at: 1 }]]);
      const first = hydratorMod.watchActionUndos();
      const second = hydratorMod.watchActionUndos();
      globalThis.__sendWorkspaceSync({ domain: "notes", entityId: "action:receipt-1" });
      first.close();
      globalThis.__sendWorkspaceSync({ domain: "notes", entityId: "action:receipt-2" });
      assert.equal(first.has("receipt-1"), true);
      assert.equal(first.has("receipt-2"), false);
      assert.equal(second.has("receipt-2"), true);
      hydratorMod.announceActionUndo("local");
      assert.deepEqual(globalThis.__localUndo, { domain: "notes", entityId: "action:local" });
      assert.equal(first.has("local"), false);
      assert.equal(second.has("local"), true);
      assert.equal(second.has("unrelated"), false);
      second.close();
      assert.equal(await hydratorMod.refreshWorkspaceFromBackend("spaces"), populatedSnap);
    } finally {
      delete globalThis.__localUndo;
      delete globalThis.__sendWorkspaceSync;
      delete globalThis.__workspaceSnap;
      delete globalThis.__a9Sessions;
      delete globalThis.__a9Undo;
    }
    assert.equal(hydratorMod.isServerWorkspaceEmpty(emptySnap), true);
    assert.equal(hydratorMod.isServerWorkspaceEmpty(populatedSnap), false);
    assert.equal(hydratorMod.shouldRecoverLocalWorkspace(emptySnap, localWithNote), true);
    assert.equal(
      hydratorMod.shouldRecoverLocalWorkspace(populatedSnap, localWithNote),
      false,
      "must NOT re-migrate deleted local notes into an already populated remote DB",
    );
    assert.equal(hydratorMod.shouldRecoverLocalWorkspace(emptySnap, {}), false);

    // uiStore exLibrisBySource adopts server truth (deletions propagate when no local sync pending)
    const uiMod = await loadTsModule("frontend/src/v2/stores/uiStore.ts", {
      "../../api": "export const api = { workspaceUpsertWindowLayout: () => Promise.resolve({}) };",
      "../lib/desktopBridge":
        "export const desktopBridge = { window: { emitStateSync: () => {} }, app: { setCloseAction: async () => true } };",
    });
    uiMod.useUiStore.setState({
      exLibrisBySource: {
        "src-keep": { sourceId: "src-keep", title: "Keep", stampedAt: "2026-12-08T10:00:00Z", reflection: "", annotationCount: 0, paletteIndex: 0 },
        "src-deleted": { sourceId: "src-deleted", title: "Deleted", stampedAt: "2026-12-08T10:00:00Z", reflection: "", annotationCount: 0, paletteIndex: 1 },
      },
    });
    uiMod.useUiStore.getState().hydratePrefsFromWorkspace({
      exLibrisBySource: {
        "src-keep": { sourceId: "src-keep", title: "Keep", stampedAt: "2026-12-08T10:00:00Z", reflection: "done", annotationCount: 2, paletteIndex: 0 },
      },
    });
    const nextEx = uiMod.useUiStore.getState().exLibrisBySource;
    assert.ok(nextEx["src-keep"]);
    assert.equal(nextEx["src-deleted"], undefined, "deleted exLibris stamp must not linger after server sync");
  });
});

test("Audit #10: notesExtensionStore protects dirty edits and only recreates missing local notes", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    let updateMode = "ok";
    let createCalls = 0;
    globalThis.__testNotesMock = {
      workspaceUpdateNote: async () => {
        if (updateMode === "fail") throw new Error("network down");
        if (updateMode === "404") {
          const err = new Error("not found");
          err.status = 404;
          throw err;
        }
        return {};
      },
      workspaceCreateNote: async () => {
        createCalls += 1;
        return {};
      },
    };

    const notesMod = await loadTsModule("frontend/src/v2/stores/notesExtensionStore.ts", {
      "../../api": `
        export class ApiHttpError extends Error {
          constructor(msg, status) { super(msg); this.status = status; }
        }
        export const api = {
          workspaceUpdateNote: (...args) => globalThis.__testNotesMock.workspaceUpdateNote(...args).catch((e) => {
            if (e && e.status === 404) throw new ApiHttpError(e.message, 404);
            throw e;
          }),
          workspaceCreateNote: (...args) => globalThis.__testNotesMock.workspaceCreateNote(...args),
          workspaceDeleteNote: async () => ({ deleted: true }),
          workspaceCreateNoteLink: async () => ({ id: "srv-link-1" }),
          workspaceDeleteNoteLink: async () => ({ deleted: true }),
        };
      `,
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync: () => {} } };",
      "./annotationStore": "export const registerAnnotationIdReconciler = () => {};",
    });

    const store = notesMod.useNotesExtensionStore;
    const created = store.getState().addStandaloneNote({ title: "Draft", body: "Initial" });

    updateMode = "ok";
    assert.equal(await store.getState().updateStandaloneNote(created.id, { body: "Saved v1" }), true);

    updateMode = "fail";
    assert.equal(await store.getState().updateStandaloneNote(created.id, { body: "Failed v2" }), false);

    updateMode = "404";
    const beforeCreate = createCalls;
    assert.equal(await store.getState().updateStandaloneNote(created.id, { body: "Recovered v3" }), true);
    assert.equal(createCalls, beforeCreate + 1, "404 recovery should recreate missing note on server");

    // Dirty note must NOT be clobbered by cross-window hydration
    store.getState().setStandaloneNoteDirty(created.id, true);
    store.getState().hydrateFromWorkspace({
      extensionsById: {},
      standaloneNotes: [{ ...created, body: "Stale server text" }],
      links: [],
    });
    assert.equal(
      store.getState().standaloneNotes.find((n) => n.id === created.id)?.body,
      "Recovered v3",
      "dirty note being edited must not be overwritten by hydration",
    );
    store.getState().setStandaloneNoteDirty(created.id, false);

    const confirmed = {
      id: "note_confirmed", title: "伴读随记", content: "正文", color: "sky", tags: [],
      pinned: false, created_at: "2026-12-17", updated_at: "2026-12-17",
    };
    store.getState().acceptStandaloneNote(confirmed);
    const beforeMissingConfirmed = createCalls;
    assert.equal(await store.getState().updateStandaloneNote(confirmed.id, { body: "本地修改" }), false);
    assert.equal(createCalls, beforeMissingConfirmed, "a missing confirmed note must never trigger POST recovery");

    store.getState().setStandaloneNoteDirty(confirmed.id, true);
    const dirtyConfirmed = () => store.getState().standaloneNotes.find((n) => n.id === confirmed.id);
    const remoteConfirmed = { ...dirtyConfirmed(), body: "服务端旧正文" };
    const otherNotes = store.getState().standaloneNotes.filter((n) => n.id !== confirmed.id);
    for (const sourceId of ["linked", undefined]) {
      store.getState().hydrateFromWorkspace({
        extensionsById: {},
        standaloneNotes: [...otherNotes, { ...remoteConfirmed, sourceId }],
        links: [],
      });
      assert.equal(dirtyConfirmed()?.sourceId, sourceId);
      assert.equal(dirtyConfirmed()?.body, "本地修改");
    }
    store.getState().removeConfirmedNote(confirmed.id);
    const other = store.getState().standaloneNotes.find((n) => n.id === created.id);
    store.getState().hydrateFromWorkspace({ extensionsById: {}, standaloneNotes: [other], links: [] });
    assert.equal(store.getState().standaloneNotes.find((n) => n.id === confirmed.id)?.body, "本地修改");
    store.getState().setStandaloneNoteDirty(confirmed.id, false);
    store.getState().removeConfirmedNote(confirmed.id);
    assert.deepEqual(store.getState().standaloneNotes.map(({ id }) => id), [created.id]);
    assert.deepEqual(
      JSON.parse(storage.getItem("nexus-v2-note-extensions")).standaloneNotes.map(({ id }) => id),
      [created.id],
    );
    delete globalThis.__testNotesMock;
  });
});

test("P4-C: single and batch collection edits send only their source deltas", async () => {
  await withMockBrowserGlobals(async () => {
    const calls = [];
    const serverIds = new Set(["unchanged", "remove-one", "newer-window"]);
    const source = (id) => ({ item_type: "source", item_id: id });
    globalThis.__collectionDeltaApi = {
      workspaceReplaceSpaceItems: async (id, items, mode) => {
        calls.push([id, items, mode]);
        for (const { item_id: sourceId } of items) {
          if (mode === "remove") serverIds.delete(sourceId);
          else serverIds.add(sourceId);
        }
        return {
          id, name: "专题", color: "#1e56a0",
          items: [...Array.from(serverIds, source), { item_type: "note", item_id: "note_other" }],
        };
      },
    };
    try {
      const { useUiStore } = await loadTsModule("frontend/src/v2/stores/uiStore.ts", {
        "../../api": "export const api = globalThis.__collectionDeltaApi;",
        "../lib/desktopBridge":
          "export const desktopBridge = { window: { emitStateSync() {} }, app: { setCloseAction: async () => true } };",
        "../lib/flushRegistry": "export function registerPendingFlush() {}",
      });
      const get = useUiStore.getState;
      get().hydrateCollectionsFromWorkspace([{
        id: "space", name: "专题", color: "#1e56a0", sourceIds: ["unchanged", "remove-one"],
      }]);
      assert.equal(await get().toggleSourceInCollection("space", "remove-one"), true);
      assert.equal(await get().toggleSourceInCollection("space", "add-one"), true);
      assert.equal(await get().batchUpdateCollectionSources("space", ["batch-a", "batch-b"], "add"), true);
      assert.equal(await get().batchUpdateCollectionSources("space", ["batch-a", "unchanged"], "remove"), true);
      assert.deepEqual(calls, [
        ["space", [source("remove-one")], "remove"],
        ["space", [source("add-one")], "add"],
        ["space", [source("batch-a"), source("batch-b")], "add"],
        ["space", [source("batch-a"), source("unchanged")], "remove"],
      ]);
      assert.deepEqual(new Set(get().collections[0].sourceIds), new Set(["newer-window", "add-one", "batch-b"]));
    } finally {
      delete globalThis.__collectionDeltaApi;
    }
  });
});

test("P4-D: inbox sends only opaque proposal IDs and explicit confirmations", async () => {
  await withMockBrowserGlobals(async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      assert.equal(init.method, "POST");
      assert.match(url, /\/api\/v1\/ai\/actions\/organization\//);
      calls.push([url.split("/").at(-1), JSON.parse(init.body)]);
      return { ok: true, status: 200, json: async () => ({ ok: true, data: { id: url.endsWith("/dismiss") ? "ignore" : "batch" } }) };
    };
    const { api } = await loadTsModule("frontend/src/api.ts");
    await api.organizationScan(new AbortController().signal);
    await api.organizationDismiss("ignore");
    assert.equal((await api.organizationApply(["one", "two"])).id, "batch");
    await api.organizationUndo("batch");
    assert.deepEqual(calls, [
      ["scan", {}], ["dismiss", { id: "ignore" }],
      ["apply", { ids: ["one", "two"], confirmed: true }],
      ["undo", { id: "batch", confirmed: true }],
    ]);
  });
});

function loadHistoryHook() {
  return loadTsModule("frontend/src/v2/features/workspace/useActionHistory.ts", {
    react: `export const useLayoutEffect = () => {}, useRef = current => ({ current }),
      useState = x => [Array.isArray(x) ? globalThis.__undoCase.items : x, () => {}];`,
    "../../../api": `export const api = {
      undoAction: () => globalThis.__undoCase.api.undoAction(),
      actionHistory: () => globalThis.__undoCase.api.actionHistory(),
    }; export class ApiHttpError extends Error {}`,
    "../../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync: (...args) => globalThis.__undoCase.broadcast?.(...args) } };",
    "../../lib/workspaceHydrator": `export const invalidateWorkspaceRefresh = () => {},
      announceActionUndo = id => globalThis.__undoCase.emit(id), refreshWorkspaceFromBackend = async () => {};`,
    "../../stores/annotationStore": "export const hasPendingAnnotationEdit = () => false, useAnnotationStore = {};",
    "../../stores/boardStore": "export const hasPendingBoardSync = () => false, useBoardStore = {};",
    "../../stores/notesExtensionStore": "export const hasPendingNoteEdit = () => false, useNotesExtensionStore = {};",
    "../../stores/uiStore": "export const useUiStore = {};",
  });
}

test("an early empty history cannot consume an unverified write's refresh", async () => {
  let items = [];
  const events = [];
  globalThis.__undoCase = { items, api: { actionHistory: async () => items },
    broadcast: (domain) => events.push(domain) };
  try {
    const { useActionHistory } = await loadHistoryHook();
    const history = useActionHistory("t", () => {}, () => {});
    const pending = { action: "create_cards", turn_id: "turn", thread_id: "t",
      graph_id: "g", source_id: "doc", source_version_id: "v1" };
    history.checkAfterWrite(pending);
    events.length = 0;
    await history.show();
    items = [{ ...pending, id: "other", graph_id: "g2", undone_at: null }];
    await history.show();
    assert.deepEqual(events, []);
    items = [{ ...pending, id: "committed", undone_at: null }];
    const other = useActionHistory("another-thread", () => {}, () => {});
    await other.show();
    assert.deepEqual(events, []);
    const remounted = useActionHistory("t", () => {}, () => {});
    await remounted.show();
    await remounted.show();
    assert.deepEqual(events, ["boards", "actions"]);
  } finally {
    delete globalThis.__undoCase;
  }
});

test("lost undo response fences a delayed confirm only when history verifies that same receipt", async () => {
  const action = { id: "one", action: "save_note", note_id: "n", turn_id: "turn", undone_at: null };
  for (const committed of [false, true]) {
    const calls = [];
    globalThis.__undoCase = {
      items: [action],
      emit: (id) => calls.push(id),
      api: {
        undoAction: async () => { calls.push("post"); throw new TypeError("disconnected"); },
        actionHistory: async () => [
          { ...action, id: "other", undone_at: 123 },
          { ...action, undone_at: committed ? 123 : null },
        ],
      },
    };
    try {
      const { useActionHistory } = await loadHistoryHook();
      const history = useActionHistory("thread", (op) => calls.push("confirmed:" + op.id), () => {});
      await history.dialog.onUndo("one");
      assert.deepEqual(calls, committed ? ["post", "one", "confirmed:one"] : ["post"]);
    } finally {
      delete globalThis.__undoCase;
    }
  }
});

test("action writes require receipts and never replay an ambiguous commit", async () => {
  await withMockBrowserGlobals(async () => {
    const { api, ApiHttpError, MutationOutcomeUnknownError } = await loadTsModule("frontend/src/api.ts");
    let posts = 0;
    const responses = [
      () => { throw new TypeError("disconnected"); },
      () => ({ ok: true, json: async () => { throw new SyntaxError("cut"); } }),
      () => ({ ok: true, json: async () => ({ ok: true, data: {} }) }),
      () => ({ ok: true, json: async () => ({ ok: true, data: { operation: { id: "other" } } }) }),
      () => ({ ok: true, json: async () => ({ ok: true, data: { id: "wrong" } }) }),
      () => ({ ok: false, status: 409, json: async () => ({ ok: false, error: "conflict" }) }),
    ];
    globalThis.fetch = async (_, init) => {
      assert.equal(init.method, "POST");
      return responses[posts++]();
    };
    await assert.rejects(api.confirmAction("p", "t", "auth"), MutationOutcomeUnknownError);
    await assert.rejects(api.organizationApply(["id"]), MutationOutcomeUnknownError);
    await assert.rejects(api.organizationDismiss("id"), MutationOutcomeUnknownError);
    await assert.rejects(api.undoAction("op", "t"), MutationOutcomeUnknownError);
    await assert.rejects(api.organizationUndo("batch"), MutationOutcomeUnknownError);
    await assert.rejects(api.undoAction("op", "t"), (e) => e instanceof ApiHttpError && e.status === 409);
    assert.equal(posts, responses.length);
  });
});

test("P4-D: closing an incremental scan forwards abort to the active request", async () => {
  await withMockBrowserGlobals(async () => {
    const controller = new AbortController();
    let sent = 0;
    globalThis.fetch = async (_url, { signal }) => new Promise((_, reject) => {
      sent++;
      signal.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")), { once: true });
    });
    const { api } = await loadTsModule("frontend/src/api.ts");
    const inFlight = api.organizationScan(controller.signal);
    controller.abort();
    await assert.rejects(inFlight, { name: "AbortError" });
    assert.equal(sent, 1);
  });
});

test("Audit #7 & #11-fe: api.ts enforces tiered long timeouts and sends optional title in parseSource FormData", async () => {
  await withMockBrowserGlobals(async () => {
    const captured = [];
    globalThis.fetch = async (url, init) => {
      captured.push({ url, init });
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, data: { content: "hello", preview: {}, source_name: "Custom Title" } }),
      };
    };

    const apiMod = await loadTsModule("frontend/src/api.ts");
    assert.equal(apiMod.API_TIMEOUT_LONG_MS, 180_000);
    assert.equal(apiMod.API_TIMEOUT_GALAXY_REFRESH_MS, 210_000);
    assert.equal(apiMod.API_TIMEOUT_VAULT_IMPORT_MS, 300_000);

    await apiMod.api.parseSource({ text: "# Heading\nBody", title: "  Custom Title  " });
    assert.equal(captured.length, 1);
    assert.ok(captured[0].init.body instanceof FormData);
    assert.equal(captured[0].init.body.get("text"), "# Heading\nBody");
    assert.equal(captured[0].init.body.get("title"), "Custom Title");
  });
});

test("Audit #6, #10, #18 & #19: recursive tag filter, stable job key, WCAG AA muted ink, and fullLabel search", async () => {
  await withMockBrowserGlobals(async () => {
    const sidebarMod = await loadTsModule("frontend/src/v2/components/desktop/DesktopSidebar.tsx", {
      "../../api/queries": "export const useLibraryOverviewQuery=()=>({}); export const useSourcesQuery=()=>({}); export const useTrashQuery=()=>({});",
      "../../lib/desktopBridge": "export const desktopBridge={}; export const isMacPlatform=()=>false; export const isTauriDesktop=()=>false;",
      "../../stores/annotationStore": "export const getAllAnnotations=()=>[]; export const useAnnotationStore=()=>({});",
      "../../stores/contextMenuStore": "export const useContextMenuStore=()=>({});",
      "../../stores/notesExtensionStore": "export const useNotesExtensionStore=()=>({});",
      "../../stores/taskStore": "export const useTaskStore=()=>({});",
      "../../stores/uiStore": "export const COLLECTION_COLORS=[]; export const useUiStore=()=>({});",
      "../ui/BrandMark": "export const BrandMark=()=>null;",
      "../ui/Dialog": "export const Dialog=()=>null; export const DialogContent=()=>null;",
      "../ui/Input": "export const FieldLabel=()=>null; export const Input=()=>null;",
      "../ui/Button": "export const Button=()=>null;",
      "../ui/ThemeToggleIcon": "export const ThemeSwitch=()=>null; export const ThemeToggleIcon=()=>null;",
      "../ui/Tooltip": "export const SimpleTooltip=()=>null; export const TooltipProvider=()=>null;",
      "../ui/AssociativeGlyph": "export const AssociativeGlyph=()=>null;",
      "../../lib/noteSyntax": "export const extractNoteTags=()=>[];",
      "../../lib/cn": "export const cn=(...a)=>a.filter(Boolean).join(' ');",
      "../../lib/tagTree": "export const buildNestedTagTree=()=>[]; export const normalizeTagPath=(s)=>s;",
    });

    const tree = [
      {
        segment: "ai",
        fullPath: "ai",
        count: 5,
        children: [
          { segment: "attention", fullPath: "ai/attention", count: 3, children: [] },
          { segment: "rlhf", fullPath: "ai/rlhf", count: 2, children: [] },
        ],
      },
      {
        segment: "math",
        fullPath: "math",
        count: 2,
        children: [{ segment: "linear", fullPath: "math/linear", count: 2, children: [] }],
      },
    ];
    const matchedSub = sidebarMod.filterTagTree(tree, "attention");
    assert.equal(matchedSub.length, 1);
    assert.equal(matchedSub[0].fullPath, "ai");
    assert.deepEqual(
      matchedSub[0].children.map((c) => c.fullPath),
      ["ai/attention"],
    );
    assert.equal(sidebarMod.filterTagTree(tree, "ai")[0].children.length, 2);
    assert.deepEqual(sidebarMod.filterTagTree(tree, "no-such-tag"), []);

    // Audit #10: TaskTray buildActiveJobIdsKey ignores progress/stage churn and array order
    const taskTrayMod = await loadTsModule("frontend/src/v2/app/TaskTray.tsx", {
      "../../api": "export const api={}; export class MutationOutcomeUnknownError extends Error {};",
      "../api/queries": "export const useInvalidateWorkspace=()=>()=>{};",
      "../components/ui/Button": "export const Button=()=>null;",
      "../components/ui/MicroMotion": "export const AnimatedCheck=()=>null;",
      "../lib/desktopBridge": "export const desktopBridge={}; export const isDetachedWindow=()=>false; export const isMacPlatform=()=>false;",
      "../stores/taskStore": "export const useTaskStore=()=>({});",
      "../stores/uiStore": "export const useUiStore=()=>({});",
    });
    const keyA = taskTrayMod.buildActiveJobIdsKey([
      { id: "t2", status: "generating", jobId: "job-2" },
      { id: "t1", status: "generating", jobId: "job-1" },
      { id: "t3", status: "done", jobId: "job-3" },
    ]);
    const keyB = taskTrayMod.buildActiveJobIdsKey([
      { id: "t1", status: "generating", jobId: "job-1" },
      { id: "t2", status: "generating", jobId: "job-2" },
    ]);
    assert.equal(keyA, keyB, "activeJobIdsKey must be stable across ordering and non-generating tasks");
    assert.equal(keyA, "t1:job-1|t2:job-2");
    assert.equal(taskTrayMod.buildActiveJobIdsKey([{ id: "t1", status: "done", jobId: "job-1" }]), "");
  });

  const taskTraySrc = read("frontend/src/v2/app/TaskTray.tsx");
  assert.match(taskTraySrc, /const sidebarHidden = detached \|\| zenMode;/);
  assert.match(taskTraySrc, /\[activeJobIdsKey,/);

  // Audit #6 & #19 CSS: no hover:brightness-95 filter bloat & WCAG AA --ink-muted
  const nodesSrc = read("frontend/src/v2/features/knowledge/SpatialBoardNodes.tsx");
  assert.doesNotMatch(nodesSrc, /hover:brightness-95/);
  const globalsSrc = read("frontend/src/v2/styles/globals.css");
  assert.match(globalsSrc, /--ink-muted:\s*#5c667a/i);
  assert.match(globalsSrc, /--ink-muted:\s*#8892a8/i);

  // Audit #18: GalaxySigmaCanvas layout depends only on [data] & search matches fullLabel
  const galaxySrc = read("frontend/src/v2/features/galaxy/GalaxySigmaCanvas.tsx");
  assert.match(galaxySrc, /\}, \[data\]\);/);
  // The canvas consumes the search index's IDs. Search past the display truncation
  // boundary, including a second item with exactly the same visible prefix.
  const { buildGalaxySearchIndex, queryGalaxySearchIndex, canvasMatchIds } =
    await import("../src/v2/features/galaxy/galaxySearchIndex.ts");
  const prefix = "very long shared prefix ".repeat(3);
  const index = buildGalaxySearchIndex([
    { id: "one", canonical_label: prefix + "Needle" },
    { id: "two", canonical_label: prefix + "Other" },
  ], {});
  const result = queryGalaxySearchIndex(index, { mode: "canvas", domainFilter: "all", query: "needle" });
  assert.deepEqual(canvasMatchIds(index, result, []), new Set(["one"]));
  assert.match(galaxySrc, /for \(const id of queryIds\) if \(graph\.hasNode\(id\)\) include\(id,/);
});

test("Slice B: flushRegistry runs handlers concurrently, isolates errors, and honors timeout ceiling", async () => {
  const mod = await loadTsModule("frontend/src/v2/lib/flushRegistry.ts");
  const { registerPendingFlush, flushAllPendingWrites, getRegisteredFlushIds } = mod;

  let syncRan = false;
  let asyncRan = false;
  const unregA = registerPendingFlush("test-sync", () => {
    syncRan = true;
  });
  const unregB = registerPendingFlush("test-async", async () => {
    await new Promise((r) => setTimeout(r, 15));
    asyncRan = true;
  });

  assert.deepEqual(getRegisteredFlushIds().sort(), ["test-async", "test-sync"]);
  const okRes = await flushAllPendingWrites(500);
  assert.equal(okRes.ok, true);
  assert.deepEqual(okRes.failed, []);
  assert.equal(syncRan, true);
  assert.equal(asyncRan, true);

  // Error isolation + timeout ceiling
  const unregErr = registerPendingFlush("test-fail", async () => {
    throw new Error("disk full");
  });
  const unregHang = registerPendingFlush("test-hang", () => new Promise(() => {}));

  const started = Date.now();
  const failRes = await flushAllPendingWrites(60);
  const elapsed = Date.now() - started;

  assert.equal(failRes.ok, false);
  assert.ok(failRes.failed.includes("test-fail"), "rejected handler must be recorded in failed");
  assert.ok(failRes.failed.includes("test-hang"), "stalled handler must time out and be recorded");
  assert.ok(elapsed < 400, `flushAllPendingWrites must not hang past timeout (elapsed=${elapsed}ms)`);

  unregA();
  unregB();
  unregErr();
  unregHang();
  assert.deepEqual(getRegisteredFlushIds(), []);
});

test("Slice B: zero silent write swallows, debounced error toast with retry, and ErrorBoundary/Flush-on-Exit wiring", async () => {
  const checkedFiles = [
    "frontend/src/v2/stores/annotationStore.ts",
    "frontend/src/v2/stores/askSessionStore.ts",
    "frontend/src/v2/stores/boardStore.ts",
    "frontend/src/v2/stores/islandStore.ts",
    "frontend/src/v2/stores/notesExtensionStore.ts",
    "frontend/src/v2/stores/uiStore.ts",
    "frontend/src/v2/lib/desktopBridge.ts",
  ];
  for (const rel of checkedFiles) {
    const src = read(rel);
    assert.doesNotMatch(
      src,
      /\.catch\(\s*\(\s*\)\s*=>\s*(\{\s*\}|undefined)\s*\)/,
      `${rel} must not contain silent .catch(() => {}) write swallows`,
    );
  }

  for (const rel of [
    "frontend/src/v2/stores/boardStore.ts",
    "frontend/src/v2/stores/askSessionStore.ts",
    "frontend/src/v2/stores/uiStore.ts",
    "frontend/src/v2/stores/islandStore.ts",
  ]) {
    const src = read(rel);
    assert.match(src, /flushPendingSync\s*:/, `${rel} must expose flushPendingSync()`);
    assert.match(src, /registerPendingFlush\(/, `${rel} must register with flushRegistry`);
  }

  const bridgeSrc = read("frontend/src/v2/lib/desktopBridge.ts");
  assert.match(bridgeSrc, /onPrepareClose\(/);
  assert.match(bridgeSrc, /confirmCloseReady\(/);
  assert.match(bridgeSrc, /knownexus:\/\/prepare-close/);
  assert.match(bridgeSrc, /confirm_close_ready/);

  const shellSrc = read("frontend/src/v2/app/AppShell.tsx");
  assert.match(shellSrc, /onPrepareClose/);
  assert.match(shellSrc, /flushAllPendingWrites\(1800\)/);
  assert.match(shellSrc, /confirmCloseReady/);
  assert.match(shellSrc, /pagehide/);

  const ebSrc = read("frontend/src/v2/components/desktop/ErrorBoundary.tsx");
  assert.match(ebSrc, /本区域渲染异常/);
  assert.match(ebSrc, /重试加载/);
  assert.match(ebSrc, /onReset\?:/);

  const v2AppSrc = read("frontend/src/v2/app/V2App.tsx");
  assert.match(v2AppSrc, /<ErrorBoundary variant="panel" resetKey=\{location\.pathname\}>/);

  // Verify live write-failure toast surfacing & deduplication on debounced store flush
  await withMockBrowserGlobals(async () => {
    let calls = 0;
    globalThis.__testFlushFail = () => {
      calls += 1;
      return Promise.reject(new Error("sidecar offline"));
    };
    const islandMod = await loadTsModule("frontend/src/v2/stores/islandStore.ts", {
      "../../api":
        "export const api = { workspaceUpsertWindowLayout: (...args) => globalThis.__testFlushFail(...args) };",
      "../lib/desktopBridge": "export const desktopBridge = { window: { emitStateSync: () => {} } };",
    });

    islandMod.useIslandStore.getState().openIsland("ask");
    await assert.rejects(() => islandMod.useIslandStore.getState().flushPendingSync());
    assert.equal(calls, 1);

    // Calling flush again quickly must still attempt write but cooldown-dedupe duplicate toast spam
    await assert.rejects(() => islandMod.useIslandStore.getState().flushPendingSync());
    assert.equal(calls, 2);
    delete globalThis.__testFlushFail;

    // Verify uiStore.reportWriteFailure surfaces retryable error toast and dedupes rapid bursts
    const uiMod = await loadTsModule("frontend/src/v2/stores/uiStore.ts", {
      "../../api": "export const api = { workspaceUpsertWindowLayout: () => Promise.resolve({}) };",
      "../lib/desktopBridge":
        "export const desktopBridge = { window: { emitStateSync: () => {} }, app: { setCloseAction: async () => true } };",
    });
    let retried = false;
    uiMod.reportWriteFailure({
      scope: "test:burst",
      title: "保存失败",
      error: new Error("timeout"),
      onRetry: () => {
        retried = true;
      },
      cooldownMs: 5000,
    });
    uiMod.reportWriteFailure({
      scope: "test:burst",
      title: "保存失败",
      error: new Error("timeout again"),
      cooldownMs: 5000,
    });
    const toasts = uiMod.useUiStore.getState().toasts;
    assert.equal(toasts.length, 1, "rapid failures in same scope must be debounced/deduped");
    assert.equal(toasts[0].kind, "error");
    assert.equal(toasts[0].action?.label, "重试");
    await toasts[0].action?.onClick();
    assert.equal(retried, true);
  });
});

test("A9-G2b: confirmed PATCH 404 on a remotely deleted/undone note forks a conflict copy and unblocks close", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    let flushCheck = null;
    let lastFailure = null;
    const toasts = [];
    const syncEvents = [];
    const createdPayloads = [];
    let getMode = "404";
    let createMode = "ok";
    let updateMode = "404";
    let getCalls = 0;

    globalThis.__a9g2bNotesMock = {
      registerFlush: (_id, _fn, check) => { flushCheck = check; },
      pushToast: (item) => toasts.push(item),
      reportWriteFailure: (info) => { lastFailure = info; },
      emitStateSync: (domain, entityId) => syncEvents.push([domain, entityId]),
      workspaceGetNote: async (id) => {
        getCalls += 1;
        if (getMode === "404") throw { status: 404, message: "独立笔记不存在" };
        if (getMode === "500") throw { status: 500, message: "server error" };
        return {
          id,
          title: "远端正文",
          content: "winning",
          color: "amber",
          tags: ["远程"],
          pinned: false,
          source_id: "src-1",
          created_at: "2026-12-30 01:00:00",
          updated_at: "2026-12-30 01:05:00",
        };
      },
      workspaceUpdateNote: async () => {
        if (updateMode === "404") throw { status: 404, message: "独立笔记不存在" };
        if (updateMode === "409") throw { status: 409, message: "正文冲突" };
        return {};
      },
      workspaceCreateNote: async (payload) => {
        if (createMode === "fail") throw new Error("disk full");
        createdPayloads.push(payload);
        return {
          ...payload,
          created_at: "2026-12-30 02:00:00",
          updated_at: "2026-12-30 02:00:00",
        };
      },
    };

    try {
      const notesMod = await loadTsModule("frontend/src/v2/stores/notesExtensionStore.ts", {
        "../../api": `
          export class ApiHttpError extends Error {
            constructor(message, status) { super(message); this.status = status; }
          }
          const wrap = (fn) => (...args) => fn(...args).catch((e) => {
            if (e && typeof e.status === "number") throw new ApiHttpError(e.message, e.status);
            throw e;
          });
          export const api = {
            workspaceGetNote: wrap((...args) => globalThis.__a9g2bNotesMock.workspaceGetNote(...args)),
            workspaceUpdateNote: wrap((...args) => globalThis.__a9g2bNotesMock.workspaceUpdateNote(...args)),
            workspaceCreateNote: wrap((...args) => globalThis.__a9g2bNotesMock.workspaceCreateNote(...args)),
            workspaceDeleteNote: async () => ({ deleted: true }),
            workspaceCreateNoteLink: async () => ({ id: "srv-link-1" }),
            workspaceDeleteNoteLink: async () => ({ deleted: true }),
          };
        `,
        "../lib/desktopBridge":
          "export const desktopBridge = { window: { emitStateSync: (...args) => globalThis.__a9g2bNotesMock.emitStateSync(...args) } };",
        "../lib/flushRegistry":
          "export const registerPendingFlush = (...args) => globalThis.__a9g2bNotesMock.registerFlush(...args);",
        "./annotationStore": "export const registerAnnotationIdReconciler = () => {};",
        "./uiStore": `
          export const useUiStore = { getState: () => ({ pushToast: (t) => globalThis.__a9g2bNotesMock.pushToast(t) }) };
          export const reportWriteFailure = (info) => globalThis.__a9g2bNotesMock.reportWriteFailure(info);
        `,
      });

      const store = notesMod.useNotesExtensionStore;
      const persisted = {
        id: "note_persisted_1",
        title: "研读随记",
        content: "旧正文",
        color: "sky",
        tags: ["主题A"],
        pinned: true,
        source_id: "src-1",
        created_at: "2026-12-30 01:00:00",
        updated_at: "2026-12-30 01:00:00",
      };

      // 1. Confirmed PATCH 404 + GET 404: forks a new-ID conflict copy, removes dead original, unblocks close.
      store.getState().acceptStandaloneNote(persisted);
      store.setState({
        links: [{ id: "link-1", fromId: persisted.id, toId: "note-other", kind: "supports", createdAt: "" }],
      });
      store.getState().setStandaloneNoteDirty(persisted.id, true);
      assert.equal(flushCheck(), false);
      assert.equal(
        await store.getState().updateStandaloneNote(persisted.id, { body: "另一窗删除前的新增改稿" }),
        true,
      );
      assert.equal(createdPayloads.length, 1);
      assert.notEqual(createdPayloads[0].id, persisted.id, "must never resurrect deleted note with original id");
      assert.equal(createdPayloads[0].title, "研读随记（冲突副本）");
      assert.equal(createdPayloads[0].content, "另一窗删除前的新增改稿");
      assert.deepEqual(createdPayloads[0].tags, ["主题A"]);
      assert.equal(createdPayloads[0].source_id, "src-1");
      assert.equal(store.getState().standaloneNotes.some((n) => n.id === persisted.id), false);
      assert.equal(store.getState().standaloneNotes.some((n) => n.id === createdPayloads[0].id), true);
      assert.equal(store.getState().links.length, 0);
      assert.equal(notesMod.hasPendingNoteEdit(persisted.id), false);
      assert.equal(flushCheck(), true, "close flush guard must unblock once conflict copy is persisted");
      assert.equal(toasts.at(-1)?.title, "原笔记已在其他窗口删除或撤销");
      assert.deepEqual(syncEvents.at(-1), ["notes", createdPayloads[0].id]);
      assert.equal(
        JSON.parse(storage.getItem("nexus-v2-note-extensions")).standaloneNotes.some((n) => n.id === persisted.id),
        false,
      );

      // 2. Copy persistence failure: retains local draft, blocks close, surfaces retry, and recovers on retry.
      const persisted2 = { ...persisted, id: "note_persisted_2", title: "副本失败用例" };
      store.getState().acceptStandaloneNote(persisted2);
      store.getState().setStandaloneNoteDirty(persisted2.id, true);
      createMode = "fail";
      lastFailure = null;
      assert.equal(
        await store.getState().updateStandaloneNote(persisted2.id, { body: "必须保留的本地草稿" }),
        false,
      );
      assert.equal(lastFailure?.title, "冲突副本保存失败，本地修改已保留");
      assert.equal(
        store.getState().standaloneNotes.find((n) => n.id === persisted2.id)?.body,
        "必须保留的本地草稿",
        "failed copy must never drop local draft",
      );
      assert.equal(flushCheck(), false, "failed conflict copy must keep blocking window close");

      createMode = "ok";
      lastFailure.onRetry();
      await store.getState().flushPendingSync();
      assert.equal(createdPayloads.length, 2);
      assert.notEqual(createdPayloads[1].id, persisted2.id);
      assert.equal(createdPayloads[1].content, "必须保留的本地草稿");
      assert.equal(store.getState().standaloneNotes.some((n) => n.id === persisted2.id), false);
      assert.equal(flushCheck(), true, "retrying conflict copy must unblock window close");

      // 3. Unconfirmed 404 (GET returns 200 restored note or 500 error): fails closed without forking or deleting.
      for (const mode of ["200", "500"]) {
        const persistedGuard = { ...persisted, id: `note_guard_${mode}`, title: `守卫_${mode}` };
        store.getState().acceptStandaloneNote(persistedGuard);
        getMode = mode;
        const countBefore = createdPayloads.length;
        assert.equal(
          await store.getState().updateStandaloneNote(persistedGuard.id, { body: "暂不建副本" }),
          false,
        );
        assert.equal(createdPayloads.length, countBefore, `GET ${mode} must not fork a deleted-note copy`);
        assert.equal(
          store.getState().standaloneNotes.find((n) => n.id === persistedGuard.id)?.body,
          "暂不建副本",
        );
        assert.equal(flushCheck(), false);
        // Clean up via confirmed 404 so subsequent assertions start clean.
        getMode = "404";
        assert.equal(
          await store.getState().updateStandaloneNote(persistedGuard.id, { body: "暂不建副本" }),
          true,
        );
        assert.equal(flushCheck(), true);
      }

      // 4. Metadata-only 404 while editor holds unsent text keeps local note until text flushes.
      const persistedMeta = { ...persisted, id: "note_meta_dirty", title: "元信息并发" };
      store.getState().acceptStandaloneNote(persistedMeta);
      store.getState().setStandaloneNoteDirty(persistedMeta.id, true);
      assert.equal(await store.getState().updateStandaloneNote(persistedMeta.id, { color: "rose" }), true);
      assert.equal(
        store.getState().standaloneNotes.some((n) => n.id === persistedMeta.id),
        true,
        "must not drop local note while editor still holds unsent text",
      );
      assert.equal(flushCheck(), false, "unsent editor text must still block close");
      assert.equal(
        await store.getState().updateStandaloneNote(persistedMeta.id, { body: "编辑器最终正文" }),
        true,
      );
      assert.equal(createdPayloads.at(-1)?.content, "编辑器最终正文");
      assert.equal(createdPayloads.at(-1)?.color, "rose");
      assert.equal(store.getState().standaloneNotes.some((n) => n.id === persistedMeta.id), false);
      assert.equal(flushCheck(), true);

      // 5. Initial create retry (unpersistedCreateIds) still recovers with original ID and skips GET check.
      createMode = "fail";
      const localNew = store.getState().addStandaloneNote({ title: "离线新建", body: "初稿" });
      await store.getState().flushPendingSync();
      assert.equal(flushCheck(), false);
      createMode = "ok";
      const getCallsBeforeInitial = getCalls;
      assert.equal(await store.getState().updateStandaloneNote(localNew.id, { body: "补写内容" }), true);
      assert.equal(getCalls, getCallsBeforeInitial, "unpersisted create recovery must not probe GET");
      assert.equal(createdPayloads.at(-1)?.id, localNew.id, "unpersisted create retry must preserve original id");
      assert.equal(flushCheck(), true);

      // 6. Same-field 409 conflict remains intact (keeps original with server winner + saves conflict copy).
      const conflictNote = { ...persisted, id: "note_409", title: "同字段冲突" };
      store.getState().acceptStandaloneNote(conflictNote);
      updateMode = "409";
      getMode = "200";
      const copiesBefore409 = createdPayloads.length;
      assert.equal(await store.getState().updateStandaloneNote(conflictNote.id, { body: "我的改稿" }), true);
      assert.equal(createdPayloads.length, copiesBefore409 + 1);
      assert.notEqual(createdPayloads.at(-1)?.id, conflictNote.id);
      assert.equal(createdPayloads.at(-1)?.content, "我的改稿");
      assert.equal(store.getState().standaloneNotes.find((n) => n.id === conflictNote.id)?.body, "winning");
      assert.equal(flushCheck(), true);
    } finally {
      delete globalThis.__a9g2bNotesMock;
    }
  });
});
