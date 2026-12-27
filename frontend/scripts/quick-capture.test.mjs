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

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(String(key)) ? map.get(String(key)) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(String(key));
    },
    clear() {
      map.clear();
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

let bundleCounter = 0;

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
        name: "quick-capture-test-stubs",
        setup(build) {
          build.onResolve({ filter: /\.css$/ }, (args) => ({
            path: args.path,
            namespace: "empty-css",
          }));
          build.onLoad({ filter: /.*/, namespace: "empty-css" }, () => ({
            contents: "",
            loader: "js",
          }));
          for (const [spec] of Object.entries(extraStubs)) {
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
  // Append unique comment so multiple isolated "windows" get independent module instances.
  const code = `${result.outputFiles[0].text}\n// instance:${++bundleCounter}`;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  return import(dataUrl);
}

function withMockBrowserGlobals(fn) {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const storage = createMemoryStorage();
  globalThis.window = {
    localStorage: storage,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  globalThis.document = {
    documentElement: {
      dataset: {},
      setAttribute() {},
      removeAttribute() {},
    },
    querySelector: () => null,
  };
  return Promise.resolve()
    .then(() => fn({ storage }))
    .finally(() => {
      if (prevWindow === undefined) delete globalThis.window;
      else globalThis.window = prevWindow;
      if (prevDocument === undefined) delete globalThis.document;
      else globalThis.document = prevDocument;
    });
}

async function createIsolatedNotesWindow(tag, hooks) {
  const safeTag = String(tag).replace(/[^a-zA-Z0-9_]/g, "_");
  const globalKey = `__knQuickCaptureWin_${safeTag}_${++bundleCounter}`;
  globalThis[globalKey] = hooks;
  const mod = await loadTsModule("frontend/src/v2/stores/notesExtensionStore.ts", {
    "../../api": `
      export class ApiHttpError extends Error {
        constructor(message, status) {
          super(message);
          this.status = status;
        }
      }
      export const api = {
        workspaceGetNote: (...args) => globalThis[${JSON.stringify(globalKey)}].api.workspaceGetNote(...args),
        workspaceCreateNote: (...args) => globalThis[${JSON.stringify(globalKey)}].api.workspaceCreateNote(...args),
        workspaceUpdateNote: (...args) => globalThis[${JSON.stringify(globalKey)}].api.workspaceUpdateNote(...args).catch((err) => {
          if (err && typeof err.status === "number") throw new ApiHttpError(err.message, err.status);
          throw err;
        }),
        workspaceDeleteNote: (...args) => globalThis[${JSON.stringify(globalKey)}].api.workspaceDeleteNote(...args),
        workspaceUpsertAnnotationExtension: async () => ({}),
        workspaceDeleteAnnotationExtension: async () => ({ deleted: true }),
        workspaceCreateNoteLink: async () => ({ id: "srv-link-1" }),
        workspaceDeleteNoteLink: async () => ({ deleted: true }),
      };
    `,
    "../lib/desktopBridge": `
      export const desktopBridge = {
        window: {
          emitStateSync: (...args) => globalThis[${JSON.stringify(globalKey)}].emitStateSync?.(...args),
        },
      };
    `,
    "./annotationStore": `
      export const registerAnnotationIdReconciler = () => {};
    `,
    "./uiStore": `
      export const useUiStore = { getState: () => ({pushToast: (item) => globalThis[${JSON.stringify(globalKey)}].notify?.(item)}) };
      export const reportWriteFailure = (opts) => globalThis[${JSON.stringify(globalKey)}].reportWriteFailure?.(opts);
    `,
  });
  return {
    mod,
    store: mod.useNotesExtensionStore,
    cleanup() {
      delete globalThis[globalKey];
    },
  };
}

test("RC-Q-1: rapid double-click and Enter bursts submit at most once while in flight", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    const {
      QUICK_CAPTURE_DRAFT_KEY,
      clearStoredCaptureDraft,
      createQuickCaptureSubmitCoordinator,
      writeStoredCaptureDraft,
    } = await loadTsModule("frontend/src/v2/lib/quickCaptureSession.ts");
    const { extractNoteTags } = await loadTsModule("frontend/src/v2/lib/noteSyntax.ts");

    const createGate = deferred();
    const createdPayloads = [];
    const syncEvents = [];
    const win = await createIsolatedNotesWindow("dedupe", {
      api: {
        workspaceCreateNote: async (payload) => {
          createdPayloads.push(payload);
          await createGate.promise;
          return {
            id: payload.id,
            title: payload.title,
            content: payload.content,
            color: payload.color,
            tags: payload.tags,
            pinned: false,
            source_id: null,
            created_at: "2026-12-27 05:20:00",
            updated_at: "2026-12-27 05:20:00",
          };
        },
        workspaceUpdateNote: async () => ({}),
        workspaceDeleteNote: async () => ({ deleted: true }),
      },
      emitStateSync: (domain, entityId) => syncEvents.push({ domain, entityId }),
    });

    try {
      let clearedCount = 0;
      let hideCount = 0;
      let lastSavedId = null;
      const savingTransitions = [];

      const coordinator = createQuickCaptureSubmitCoordinator({
        initialDraft: { title: "", body: "闪念去重测试 #捕获#", color: "amber", spaceId: null },
        extractTags: extractNoteTags,
        persistNote: (payload) => win.store.getState().addStandaloneNoteAsync(payload),
        onSavingChange: (val) => savingTransitions.push(val),
        onClearDraft: () => {
          clearedCount += 1;
        },
        onPersistDraftNow: (d) => writeStoredCaptureDraft(storage, d),
        onClearStoredDraft: () => clearStoredCaptureDraft(storage),
        onSaved: (id) => {
          lastSavedId = id;
        },
        onHide: () => {
          hideCount += 1;
        },
        getHideDelayMs: () => 20,
      });

      // Fire 4 rapid submits in the exact same tick before any React re-render could disable buttons.
      const p1 = coordinator.submit(true);
      const pendingFlush = coordinator.waitForInFlight();
      const p2 = coordinator.submit(true);
      const p3 = coordinator.submit(false);
      const p4 = coordinator.submit(true);

      assert.deepEqual(await p2, { status: "ignored", reason: "in-flight" });
      assert.deepEqual(await p3, { status: "ignored", reason: "in-flight" });
      assert.deepEqual(await p4, { status: "ignored", reason: "in-flight" });
      assert.equal(createdPayloads.length, 1, "only a single POST must be issued");
      assert.equal(coordinator.isInFlight(), true);

      createGate.resolve();
      assert.equal(await pendingFlush, true);
      const r1 = await p1;
      assert.equal(r1.status, "saved");
      assert.equal(coordinator.isInFlight(), false);
      assert.equal(clearedCount, 1);
      assert.equal(lastSavedId, createdPayloads[0].id);
      assert.equal(storage.getItem(QUICK_CAPTURE_DRAFT_KEY), null);
      assert.equal(win.store.getState().standaloneNotes.length, 1);
      assert.deepEqual(syncEvents, [{ domain: "notes", entityId: createdPayloads[0].id }]);
      assert.deepEqual(savingTransitions, [true, false]);

      // Empty submit immediately after clear must be ignored without hitting API.
      const emptyRes = await coordinator.submit(true);
      assert.deepEqual(emptyRes, { status: "ignored", reason: "empty" });
      assert.equal(createdPayloads.length, 1);

      await new Promise((r) => setTimeout(r, 45));
      assert.equal(hideCount, 1, "hide should fire once after hide delay");
      coordinator.dispose();
    } finally {
      win.cleanup();
    }
  });

  // Verify QuickCapturePage wires repeat & IME guards and StrictMode-safe activate/dispose.
  const pageSrc = read("frontend/src/v2/features/capture/QuickCapturePage.tsx");
  assert.match(pageSrc, /createQuickCaptureSubmitCoordinator/);
  assert.match(pageSrc, /if \(event\.repeat\) return;/);
  assert.match(pageSrc, /event\.nativeEvent\.isComposing \|\| event\.keyCode === 229/);
  assert.match(pageSrc, /coordinatorRef\.current\?\.activate\(\)/);
});

test("RC-Q-2: failed capture retains all input, persists draft, creates no ghost note, and retries cleanly", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    const {
      QUICK_CAPTURE_DRAFT_KEY,
      clearStoredCaptureDraft,
      createQuickCaptureSubmitCoordinator,
      readStoredCaptureDraft,
      writeStoredCaptureDraft,
    } = await loadTsModule("frontend/src/v2/lib/quickCaptureSession.ts");
    const { extractNoteTags } = await loadTsModule("frontend/src/v2/lib/noteSyntax.ts");

    let failMode = true;
    const payloads = [];
    const syncEvents = [];
    const writeFailures = [];
    const win = await createIsolatedNotesWindow("failure-retain", {
      api: {
        workspaceCreateNote: async (payload) => {
          payloads.push(payload);
          if (failMode) {
            throw new Error("本地服务暂时不可用 (503)");
          }
          return {
            id: payload.id,
            title: payload.title,
            content: payload.content,
            color: payload.color,
            tags: payload.tags,
            pinned: false,
            source_id: null,
            created_at: "2026-12-27 05:25:00",
            updated_at: "2026-12-27 05:25:00",
          };
        },
        workspaceUpdateNote: async () => ({}),
        workspaceDeleteNote: async () => ({ deleted: true }),
      },
      emitStateSync: (domain, entityId) => syncEvents.push({ domain, entityId }),
      reportWriteFailure: (opts) => writeFailures.push(opts),
    });

    try {
      let currentError = "";
      let clearCalls = 0;
      let savedCalls = 0;
      let hideCalls = 0;
      let availableSpaces = new Set(["spc_active"]);

      const coordinator = createQuickCaptureSubmitCoordinator({
        initialDraft: {
          title: "离线笔记标题",
          body: "服务断开时输入不能丢失 #验收#",
          color: "emerald",
          spaceId: "spc_active",
        },
        extractTags: extractNoteTags,
        getAvailableSpaceIds: () => availableSpaces,
        persistNote: (payload) => win.store.getState().addStandaloneNoteAsync(payload),
        onErrorChange: (msg) => {
          currentError = msg;
        },
        onClearDraft: () => {
          clearCalls += 1;
        },
        onPersistDraftNow: (d) => writeStoredCaptureDraft(storage, d),
        onClearStoredDraft: () => clearStoredCaptureDraft(storage),
        onSaved: () => {
          savedCalls += 1;
        },
        onHide: () => {
          hideCalls += 1;
        },
        getHideDelayMs: () => 15,
      });

      const submitted = coordinator.submit(true);
      assert.equal(await coordinator.waitForInFlight(), false);
      const failedRes = await submitted;
      assert.equal(failedRes.status, "failed");
      assert.equal(currentError, "本地服务暂时不可用 (503)");
      assert.equal(clearCalls, 0, "failed save must NOT clear form inputs");
      assert.equal(savedCalls, 0, "failed save must NOT mark note as saved");
      assert.equal(hideCalls, 0, "failed save must NOT hide capture window");
      assert.equal(syncEvents.length, 0, "failed save must NOT broadcast state sync");
      assert.equal(
        win.store.getState().standaloneNotes.length,
        0,
        "failed persist-first capture must NOT leave an unpersisted ghost note in store",
      );
      assert.equal(writeFailures.length, 1);
      assert.equal(writeFailures[0].onRetry, undefined, "must not attach duplicate hidden retry");

      // Draft must be preserved in both coordinator and localStorage immediately.
      assert.deepEqual(coordinator.getDraft(), {
        title: "离线笔记标题",
        body: "服务断开时输入不能丢失 #验收#",
        color: "emerald",
        spaceId: "spc_active",
      });
      assert.deepEqual(readStoredCaptureDraft(storage), {
        title: "离线笔记标题",
        body: "服务断开时输入不能丢失 #验收#",
        color: "emerald",
        spaceId: "spc_active",
      });

      // Suppose space was deleted in another window before retry: stale spaceId is stripped cleanly.
      availableSpaces = new Set();
      failMode = false;
      const retryRes = await coordinator.submit(true);
      assert.equal(retryRes.status, "saved");
      assert.equal(currentError, "");
      assert.equal(payloads.length, 2);
      assert.equal(payloads[0].space_id, "spc_active");
      assert.equal(payloads[1].space_id, undefined, "deleted spaceId must not be submitted invisibly");
      assert.equal(clearCalls, 1);
      assert.equal(savedCalls, 1);
      assert.equal(win.store.getState().standaloneNotes.length, 1);
      assert.equal(storage.getItem(QUICK_CAPTURE_DRAFT_KEY), null);

      await new Promise((r) => setTimeout(r, 35));
      assert.equal(hideCalls, 1);
      coordinator.dispose();
    } finally {
      win.cleanup();
    }
  });
});

test("RC-Q-3: new input during in-flight save or hide delay is preserved and cancels auto-hide", async () => {
  await withMockBrowserGlobals(async ({ storage }) => {
    const {
      clearStoredCaptureDraft,
      createQuickCaptureSubmitCoordinator,
      readStoredCaptureDraft,
      writeStoredCaptureDraft,
    } = await loadTsModule("frontend/src/v2/lib/quickCaptureSession.ts");
    const { extractNoteTags } = await loadTsModule("frontend/src/v2/lib/noteSyntax.ts");

    let gate = deferred();
    const savedBodies = [];
    let seq = 0;

    let clearCalls = 0;
    let hideCalls = 0;
    const savedEvents = [];

    const coordinator = createQuickCaptureSubmitCoordinator({
      initialDraft: { title: "", body: "想法一", color: "amber", spaceId: null },
      extractTags: extractNoteTags,
      persistNote: async (payload) => {
        savedBodies.push(payload.body);
        await gate.promise;
        return { id: `note-srv-${++seq}` };
      },
      onClearDraft: () => {
        clearCalls += 1;
      },
      onPersistDraftNow: (d) => writeStoredCaptureDraft(storage, d),
      onClearStoredDraft: () => clearStoredCaptureDraft(storage),
      onSaved: (id, decision) => savedEvents.push({ id, decision }),
      onHide: () => {
        hideCalls += 1;
      },
      getHideDelayMs: () => 40,
    });

    // StrictMode dispose -> activate must remain functional.
    coordinator.dispose();
    coordinator.activate();

    // 1) User types new input WHILE save #1 is in flight.
    const save1 = coordinator.submit(true);
    coordinator.updateDraft({ body: "想法一\n补充的新灵感" });
    gate.resolve();
    const res1 = await save1;

    assert.equal(res1.status, "saved");
    assert.deepEqual(res1.decision, { kind: "preserve", shouldHide: false });
    assert.equal(savedBodies[0], "想法一");
    assert.equal(clearCalls, 0, "new input typed during save must NOT be wiped");
    assert.equal(coordinator.getDraft().body, "想法一\n补充的新灵感");
    assert.equal(readStoredCaptureDraft(storage).body, "想法一\n补充的新灵感");
    assert.equal(savedEvents.length, 1);
    assert.equal(savedEvents[0].id, "note-srv-1");

    await new Promise((r) => setTimeout(r, 60));
    assert.equal(hideCalls, 0, "auto-hide must NOT fire when new input arrived during save");

    // 2) User submits the preserved draft -> finishes cleanly -> THEN types during the 40ms hide delay.
    gate = deferred();
    gate.resolve();
    const res2 = await coordinator.submit(true);
    assert.equal(res2.status, "saved");
    assert.deepEqual(res2.decision, { kind: "clear", shouldHide: true });
    assert.equal(savedBodies[1], "想法一\n补充的新灵感");
    assert.equal(clearCalls, 1);

    // Within the 40ms hide delay, user begins typing a brand-new note -> pending hide must cancel.
    await new Promise((r) => setTimeout(r, 10));
    coordinator.updateDraft({ body: "第三条闪念" });
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(hideCalls, 0, "typing during post-save hide delay must cancel pending hide");
    assert.equal(coordinator.getDraft().body, "第三条闪念");

    // 3) If save fails while user keeps typing, latest input is kept and submitted on retry.
    const failGate = deferred();
    const retryPayloads = [];
    let shouldFail = true;
    const failCoordinator = createQuickCaptureSubmitCoordinator({
      initialDraft: { title: "", body: "草稿A", color: "sky", spaceId: null },
      extractTags: extractNoteTags,
      persistNote: async (payload) => {
        retryPayloads.push(payload.body);
        if (shouldFail) {
          await failGate.promise;
          throw new Error("timeout");
        }
        return { id: "note-retry-ok" };
      },
      onClearDraft: () => {},
      onPersistDraftNow: (d) => writeStoredCaptureDraft(storage, d),
      onClearStoredDraft: () => clearStoredCaptureDraft(storage),
      onSaved: () => {},
      onHide: () => {},
      getHideDelayMs: () => 10,
    });
    const failedSave = failCoordinator.submit(true);
    failCoordinator.updateDraft({ body: "草稿A + 失败前新增" });
    failGate.resolve();
    assert.equal((await failedSave).status, "failed");
    assert.equal(failCoordinator.getDraft().body, "草稿A + 失败前新增");
    assert.equal(readStoredCaptureDraft(storage).body, "草稿A + 失败前新增");

    shouldFail = false;
    const okRetry = await failCoordinator.submit(false);
    assert.equal(okRetry.status, "saved");
    assert.deepEqual(retryPayloads, ["草稿A", "草稿A + 失败前新增"]);

    coordinator.dispose();
    failCoordinator.dispose();
  });
});

test("RC-Q-4a: notesExtensionStore serializes per-note CREATE/PATCH/DELETE, coalesces bursts, and retries with latest state", async () => {
  await withMockBrowserGlobals(async () => {
    const timeline = [];
    let inFlightForSameNote = 0;
    let maxConcurrency = 0;
    const createGate = deferred();
    const patch1Gate = deferred();
    let patchCount = 0;
    let failNextPatch = false;
    const failureReports = [];

    const db = new Map();
    const win = await createIsolatedNotesWindow("serialized", {
      api: {
        workspaceCreateNote: async (payload) => {
          inFlightForSameNote += 1;
          maxConcurrency = Math.max(maxConcurrency, inFlightForSameNote);
          timeline.push(`create:start:${payload.content}`);
          await createGate.promise;
          const rec = {
            id: payload.id,
            title: payload.title ?? "",
            content: payload.content ?? "",
            color: payload.color ?? "sky",
            tags: payload.tags ?? [],
            pinned: Boolean(payload.pinned),
            source_id: payload.source_id ?? null,
            created_at: "2026-12-27 06:00:00",
            updated_at: "2026-12-27 06:00:00",
          };
          db.set(rec.id, rec);
          timeline.push(`create:end:${rec.content}`);
          inFlightForSameNote -= 1;
          return rec;
        },
        workspaceUpdateNote: async (id, patch) => {
          inFlightForSameNote += 1;
          maxConcurrency = Math.max(maxConcurrency, inFlightForSameNote);
          const idx = ++patchCount;
          timeline.push(`patch#${idx}:start:${JSON.stringify(patch)}`);
          if (idx === 1) {
            await patch1Gate.promise;
          }
          if (failNextPatch) {
            failNextPatch = false;
            inFlightForSameNote -= 1;
            throw new Error("transient patch error");
          }
          const existing = db.get(id);
          if (!existing) {
            inFlightForSameNote -= 1;
            const err = new Error("not found");
            err.status = 404;
            throw err;
          }
          const updated = {
            ...existing,
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            ...(patch.content !== undefined ? { content: patch.content } : {}),
            ...(patch.color !== undefined ? { color: patch.color } : {}),
            ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
            ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
            updated_at: `2026-12-27 06:00:0${idx}`,
          };
          db.set(id, updated);
          timeline.push(`patch#${idx}:end`);
          inFlightForSameNote -= 1;
          return updated;
        },
        workspaceDeleteNote: async (id) => {
          inFlightForSameNote += 1;
          maxConcurrency = Math.max(maxConcurrency, inFlightForSameNote);
          timeline.push(`delete:start:${id}`);
          db.delete(id);
          timeline.push(`delete:end:${id}`);
          inFlightForSameNote -= 1;
          return { deleted: true, id };
        },
      },
      reportWriteFailure: (opts) => failureReports.push(opts),
    });

    try {
      const store = win.store;
      // 1) addStandaloneNote immediately followed by updateStandaloneNote:
      // CREATE must finish before PATCH starts, and in-flight create is protected from remote hydrate.
      const created = store.getState().addStandaloneNote({ title: "草稿", body: "初稿" });
      assert.equal(win.mod.hasPendingNoteEdit(created.id), true);

      // Remote hydration while POST is still in flight must NOT wipe the newly created note.
      store.getState().hydrateFromWorkspace({
        extensionsById: {},
        standaloneNotes: [],
        links: [],
      });
      assert.ok(
        store.getState().standaloneNotes.some((n) => n.id === created.id),
        "in-flight addStandaloneNote must survive remote hydration",
      );

      // Rapid burst of patches queued behind CREATE + PATCH #1.
      const p1 = store.getState().updateStandaloneNote(created.id, { body: "v1" });
      createGate.resolve();
      // Let CREATE finish and PATCH #1 enter flight.
      await new Promise((r) => setTimeout(r, 10));

      const p2 = store.getState().updateStandaloneNote(created.id, { body: "v2" });
      const p3 = store.getState().updateStandaloneNote(created.id, { body: "v3" });
      const p4 = store.getState().updateStandaloneNote(created.id, { pinned: true });
      patch1Gate.resolve();

      assert.deepEqual(await Promise.all([p1, p2, p3, p4]), [true, true, true, true]);
      assert.equal(maxConcurrency, 1, "per-note mutations must never overlap concurrently");
      assert.equal(patchCount, 2, "p2/p3/p4 must coalesce into a single follow-up PATCH");
      assert.equal(db.get(created.id).content, "v3");
      assert.equal(db.get(created.id).pinned, true);
      assert.equal(timeline[0].startsWith("create:start:"), true);
      assert.equal(timeline[1].startsWith("create:end:"), true);
      assert.equal(timeline[2].startsWith("patch#1:start:"), true);

      // 2) Stale retry closure must NOT overwrite newer edits.
      failNextPatch = true;
      assert.equal(await store.getState().updateStandaloneNote(created.id, { body: "failed-old" }), false);
      assert.equal(failureReports.length, 1);
      const retryFromFailedOld = failureReports[0].onRetry;
      assert.equal(typeof retryFromFailedOld, "function");

      // User edits to newer text before clicking Retry on the earlier failure toast.
      assert.equal(await store.getState().updateStandaloneNote(created.id, { body: "newer-v4" }), true);
      assert.equal(db.get(created.id).content, "newer-v4");

      retryFromFailedOld();
      await store.getState().flushPendingSync();
      assert.equal(
        db.get(created.id).content,
        "newer-v4",
        "retrying an older failed save must send latest local content, never stale failed-old",
      );

      // 3) Delete queued behind an active write supersedes unsent patches and waits cleanly.
      const slowPatchGate = deferred();
      let deleteStartedBeforeSlowPatchDone = false;
      let slowPatchDone = false;
      const slowWin = await createIsolatedNotesWindow("delete_order", {
        api: {
          workspaceCreateNote: async (p) => ({
            id: p.id, title: p.title, content: p.content, color: p.color,
            tags: p.tags, pinned: false, source_id: null,
            created_at: "2026-12-27 06:10:00", updated_at: "2026-12-27 06:10:00",
          }),
          workspaceUpdateNote: async (id, patch) => {
            if (patch.content === "in-flight-patch") {
              await slowPatchGate.promise;
              slowPatchDone = true;
            }
            return {
              id, title: "草稿", content: patch.content ?? "", color: "sky",
              tags: [], pinned: false, source_id: null,
              created_at: "2026-12-27 06:10:00", updated_at: "2026-12-27 06:10:01",
            };
          },
          workspaceDeleteNote: async (id) => {
            if (!slowPatchDone) deleteStartedBeforeSlowPatchDone = true;
            return { deleted: true, id };
          },
        },
      });
      try {
        const n = await slowWin.store.getState().addStandaloneNoteAsync({ title: "删前", body: "原文" });
        const inFlightPatch = slowWin.store.getState().updateStandaloneNote(n.id, { body: "in-flight-patch" });
        const queuedPatch = slowWin.store.getState().updateStandaloneNote(n.id, { body: "superseded-patch" });
        const pendingDelete = slowWin.store.getState().removeStandaloneNote(n.id);

        // Unsent queued patch must be superseded immediately by pending delete.
        assert.equal(await queuedPatch, false);
        slowPatchGate.resolve();
        assert.equal(await inFlightPatch, true);
        assert.equal(await pendingDelete, true);
        assert.equal(deleteStartedBeforeSlowPatchDone, false, "DELETE must wait for in-flight PATCH");
        assert.equal(slowWin.store.getState().standaloneNotes.some((x) => x.id === n.id), false);
      } finally {
        slowWin.cleanup();
      }

      const deleteResult = await store.getState().removeStandaloneNote(created.id);
      assert.equal(deleteResult, true);
      assert.equal(db.has(created.id), false);
      assert.equal(store.getState().standaloneNotes.some((n) => n.id === created.id), false);
    } finally {
      win.cleanup();
    }
  });
});

test("dirty text preserves metadata edited from another window during hydrate and save", async () => {
  await withMockBrowserGlobals(async () => {
    const win = await createIsolatedNotesWindow("metadata", {
      api: {
        workspaceCreateNote: async (note) => ({ ...note, created_at: "", updated_at: "" }),
        workspaceUpdateNote: async (id) => ({
          id, title: "server", content: "older", tags: ["after"], color: "rose", pinned: false,
        }),
      },
    });
    try {
      const state = win.store.getState();
      const saved = await state.addStandaloneNoteAsync({ title: "draft", body: "writing" });
      state.setStandaloneNoteDirty(saved.id, true);
      state.hydrateFromWorkspace({ extensionsById: {}, links: [], standaloneNotes: [
        { ...saved, title: "server", body: "older", tags: ["before"], color: "sky", pinned: true },
      ] });
      const fields = () => {
        const { title, body, tags, color, pinned } = win.store.getState().standaloneNotes[0];
        return [title, body, tags, color, pinned];
      };
      assert.deepEqual(fields(), ["draft", "writing", ["before"], "sky", true]);
      await state.updateStandaloneNote(saved.id, { body: "done" });
      assert.deepEqual(fields(), ["draft", "done", ["after"], "rose", false]);
    } finally {
      win.cleanup();
    }
  });
});

test("metadata conflict cannot rebase unsent editor text on another window's newer body", async () => {
  await withMockBrowserGlobals(async () => {
    const row = { id: "dirty-meta", title: "shared", content: "base", color: "amber", tags: [], pinned: false };
    const patches = [], copies = [];
    const win = await createIsolatedNotesWindow("metadata-race", {
      notify: () => {},
      api: {
        workspaceUpdateNote: async (_, p) => {
          patches.push(p);
          throw Object.assign(new Error("conflict"), { status: 409 });
        },
        workspaceGetNote: async () => ({ ...row, content: "remote", color: "rose" }),
        workspaceCreateNote: async input => { copies.push(input); return input; },
      },
    });
    try {
      const state = win.store.getState();
      state.acceptStandaloneNote(row);
      state.setStandaloneNoteDirty(row.id, true);
      assert.equal(await state.updateStandaloneNote(row.id, { color: "sky" }), true);
      const current = () => win.store.getState().standaloneNotes.find(n => n.id === row.id);
      assert.equal(current().body, "base");
      assert.equal(current().color, "rose");
      assert.equal(await state.updateStandaloneNote(row.id, { body: "local" }), true);
      assert.deepEqual(patches[1], { content: "local", expected: { content: "base" } });
      assert.equal(copies.at(-1).content, "local");
      assert.equal(current().body, "remote");
    } finally { win.cleanup(); }
  });
});

test("duplicate flush during recovery waits for the in-flight save without sending an empty patch", async () => {
  await withMockBrowserGlobals(async () => {
    const row = { id: "retry-flush", title: "title", content: "base", color: "rose", tags: [], pinned: false };
    const gate = deferred(), started = deferred(), patches = [];
    const win = await createIsolatedNotesWindow("retry-flush", {
      api: {
        workspaceUpdateNote: async (_, p) => {
          patches.push(p);
          if (patches.length === 1) throw new Error("offline");
          started.resolve();
          await gate.promise;
          return { ...row, content: "second" };
        },
      },
    });
    try {
      const state = win.store.getState();
      state.acceptStandaloneNote(row);
      const save = body => state.updateStandaloneNote(row.id, { body });
      assert.equal(await save("first"), false);
      const retry = save("second");
      await started.promise;
      const duplicate = save("second");
      gate.resolve();
      assert.deepEqual(await Promise.all([retry, duplicate]), [true, true]);
      assert.equal(patches.length, 2);
      assert.deepEqual(patches[1], { content: "second", expected: { content: "base" } });
      assert.equal(win.mod.hasPendingNoteEdit(row.id), false);
    } finally { gate.resolve(); win.cleanup(); }
  });
});

test("simultaneous edits keep the winner and preserve the losing text in one independent note", async () => {
  await withMockBrowserGlobals(async () => {
    const notices = [], patches = [], copies = [];
    const row = { id: "note-cas", title: "shared", content: "base", color: "rose",
      tags: ["保留"], pinned: true, source_id: "s-1", created_at: "", updated_at: "" };
    const win = await createIsolatedNotesWindow("race", {
      notify: n => notices.push(n),
      api: {
        workspaceUpdateNote: async (_, p) => {
          patches.push(p);
          throw Object.assign(new Error("正文冲突"), { status: 409 });
        },
        workspaceGetNote: async () => ({ ...row, content: "winning" }),
        workspaceCreateNote: async input => { copies.push(input); return input; },
      },
    });
    try {
      const state = win.store.getState();
      state.acceptStandaloneNote(row);
      state.setStandaloneNoteDirty(row.id, true);
      assert.equal(await state.updateStandaloneNote(row.id, { title: row.title, body: "mine" }), true);
      assert.deepEqual(patches, [{ content: "mine", expected: { content: "base" } }]);
      assert.equal(copies.length, 1);
      assert.notEqual(copies[0].id, row.id);
      assert.deepEqual([copies[0].content, copies[0].source_id, copies[0].tags], ["mine", "s-1", row.tags]);
      assert.match(copies[0].title, /冲突副本/);
      assert.equal(notices.length, 1);
      assert.equal(win.store.getState().standaloneNotes.find(n => n.id === row.id).body, "winning");
    } finally { win.cleanup(); }
  });
});

test("queued writes only advance the baseline of fields acknowledged by this window", async () => {
  await withMockBrowserGlobals(async () => {
    const started = deferred(), gate = deferred(), expected = [];
    const win = await createIsolatedNotesWindow("rebase", {
      api: {
        workspaceUpdateNote: async (id, p) => {
          expected.push(p.expected);
          if (expected.length === 1) { started.resolve(); await gate.promise; }
          return { id, content: p.content, title: "other-window" };
        },
      },
    });
    try {
      const state = win.store.getState();
      const id = "note-cas-queued";
      state.acceptStandaloneNote({ id, title: "old", content: "first", color: "sky", tags: [] });
      const a = state.updateStandaloneNote(id, { title: "old", body: "second" });
      await started.promise;
      const b = state.updateStandaloneNote(id, { title: "changed", body: "third" });
      gate.resolve();
      await Promise.all([a, b]);
      assert.deepEqual(expected, [{ content: "first" }, { title: "old", content: "second" }]);
    } finally { win.cleanup(); }
  });
});

test("a 404 after a remote delete never turns an edit into another create", async () => {
  await withMockBrowserGlobals(async () => {
    let creates = 0;
    const win = await createIsolatedNotesWindow("deleted", {
      api: {
        workspaceCreateNote: async (note) => {
          creates++;
          return { ...note, id: "note-existing", created_at: "", updated_at: "" };
        },
        workspaceUpdateNote: async () => { throw Object.assign(new Error("missing"), { status: 404 }); },
      },
    });
    try {
      const state = win.store.getState();
      const saved = await state.addStandaloneNoteAsync({ title: "deleted", body: "initial" });
      assert.equal(await state.updateStandaloneNote(saved.id, { body: "stale edit" }), false);
      await state.flushPendingSync();
      assert.equal(creates, 1);
    } finally {
      win.cleanup();
    }
  });
});

test("RC-Q-4b: dual-window concurrent persistence, cross-window refresh, and stale-snapshot fence", async () => {
  await withMockBrowserGlobals(async () => {
    // Shared synthetic SQLite-equivalent backend for Window A (Main) and Window B (QuickCapture / Detached).
    const serverNotes = new Map([
      [
        "note-shared-1",
        {
          id: "note-shared-1",
          title: "共享笔记",
          content: "初始正文",
          color: "amber",
          tags: [],
          pinned: false,
          source_id: null,
          created_at: "2026-12-27 07:00:00",
          updated_at: "2026-12-27 07:00:00",
        },
      ],
      [
        "note-shared-2",
        {
          id: "note-shared-2",
          title: "第二条笔记",
          content: "原内容2",
          color: "sky",
          tags: [],
          pinned: false,
          source_id: null,
          created_at: "2026-12-27 07:00:00",
          updated_at: "2026-12-27 07:00:00",
        },
      ],
    ]);

    const snapshotPayload = () => ({
      extensionsById: {},
      standaloneNotes: Array.from(serverNotes.values()).map((n) => ({
        id: n.id,
        title: n.title,
        body: n.content,
        color: n.color,
        tags: [...n.tags],
        pinned: n.pinned,
        sourceId: n.source_id ?? undefined,
        createdAt: n.created_at,
        updatedAt: n.updated_at,
      })),
      links: [],
    });

    let patchGateA = null;
    let failCreateA = false;
    const makeBackendApi = (winName) => ({
      workspaceCreateNote: async (payload) => {
        if (winName === "A" && failCreateA) {
          throw new Error("sidecar temporarily busy");
        }
        const rec = {
          id: payload.id,
          title: payload.title ?? "",
          content: payload.content ?? "",
          color: payload.color ?? "amber",
          tags: [...(payload.tags ?? [])],
          pinned: Boolean(payload.pinned),
          source_id: payload.source_id ?? null,
          created_at: "2026-12-27 07:00:00",
          updated_at: "2026-12-27 07:00:00",
        };
        serverNotes.set(rec.id, rec);
        return rec;
      },
      workspaceUpdateNote: async (id, patch) => {
        if (winName === "A" && patchGateA) {
          const g = patchGateA;
          patchGateA = null;
          await g.promise;
        }
        const existing = serverNotes.get(id);
        if (!existing) {
          const err = new Error("not found");
          err.status = 404;
          throw err;
        }
        const updated = {
          ...existing,
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.content !== undefined ? { content: patch.content } : {}),
          ...(patch.color !== undefined ? { color: patch.color } : {}),
          ...(patch.tags !== undefined ? { tags: [...patch.tags] } : {}),
          ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
          // Same-second SQLite UTC timestamp to exercise same-second stale snapshot fencing.
          updated_at: "2026-12-27 07:00:00",
        };
        serverNotes.set(id, updated);
        return updated;
      },
      workspaceDeleteNote: async (id) => {
        serverNotes.delete(id);
        return { deleted: true, id };
      },
    });

    const syncLog = [];
    const winA = await createIsolatedNotesWindow("winA", {
      api: makeBackendApi("A"),
      emitStateSync: (domain, entityId) => syncLog.push({ from: "A", domain, entityId }),
    });
    const winB = await createIsolatedNotesWindow("winB", {
      api: makeBackendApi("B"),
      emitStateSync: (domain, entityId) => syncLog.push({ from: "B", domain, entityId }),
    });

    try {
      // Initial hydration in both windows.
      winA.store.getState().hydrateFromWorkspace(snapshotPayload());
      winB.store.getState().hydrateFromWorkspace(snapshotPayload());

      // 1) Window B (QuickCapture) saves a new note while Window A is actively editing note-shared-1.
      winA.store.getState().setStandaloneNoteDirty("note-shared-1", true);
      winA.store.setState({
        standaloneNotes: winA.store.getState().standaloneNotes.map((n) =>
          n.id === "note-shared-1" ? { ...n, body: "A正在编辑未落库" } : n,
        ),
      });
      const captured = await winB.store.getState().addStandaloneNoteAsync({
        title: "胶囊新记",
        body: "来自快速捕获窗口",
        color: "emerald",
        tags: ["灵感"],
      });
      // Window A receives cross-window sync and refreshes from backend.
      winA.store.getState().hydrateFromWorkspace(snapshotPayload());
      assert.ok(
        winA.store.getState().standaloneNotes.some((n) => n.id === captured.id),
        "Main window must receive QuickCapture note on refresh",
      );
      assert.equal(
        winA.store.getState().standaloneNotes.find((n) => n.id === "note-shared-1")?.body,
        "A正在编辑未落库",
        "Main window dirty edit must be preserved during QuickCapture refresh",
      );
      winA.store.getState().setStandaloneNoteDirty("note-shared-1", false);
      winA.store.getState().hydrateFromWorkspace(snapshotPayload());

      // 2) Stale snapshot race: Window A starts PATCH on note-shared-1 while Window B saves note-shared-2.
      // Window A's in-flight snapshot reads BEFORE A's PATCH commits, and arrives AFTER A's PATCH finishes.
      const gateA = deferred();
      patchGateA = gateA;
      const saveA = winA.store.getState().updateStandaloneNote("note-shared-1", { body: "A已落库正文" });
      assert.equal(
        await winB.store.getState().updateStandaloneNote("note-shared-2", { body: "B已落库正文2" }),
        true,
      );
      // Snapshot taken BEFORE Window A's PATCH committed (still has "初始正文" for note-shared-1, same second!).
      const staleSnapshot = snapshotPayload();
      assert.equal(
        staleSnapshot.standaloneNotes.find((n) => n.id === "note-shared-1")?.body,
        "初始正文",
      );

      gateA.resolve();
      assert.equal(await saveA, true);
      assert.equal(winA.mod.hasPendingNoteEdit("note-shared-1"), false);

      // Now the stale snapshot arrives AFTER saveA completed.
      winA.store.getState().hydrateFromWorkspace(staleSnapshot);
      assert.equal(
        winA.store.getState().standaloneNotes.find((n) => n.id === "note-shared-1")?.body,
        "A已落库正文",
        "stale pre-write snapshot must NOT roll back Window A's just-committed note",
      );
      assert.equal(
        winA.store.getState().standaloneNotes.find((n) => n.id === "note-shared-2")?.body,
        "B已落库正文2",
        "Window A must still adopt Window B's newer update on note-shared-2",
      );

      // 3) Genuine remote edit from Window B on the SAME note (even within the same second!) must be accepted.
      assert.equal(
        await winB.store.getState().updateStandaloneNote("note-shared-1", { body: "B的最新协作修改" }),
        true,
      );
      winA.store.getState().hydrateFromWorkspace(snapshotPayload());
      assert.equal(
        winA.store.getState().standaloneNotes.find((n) => n.id === "note-shared-1")?.body,
        "B的最新协作修改",
        "genuine newer edit from Window B must propagate to Window A immediately",
      );

      // 4) Dual-window partial field updates on the SAME note converge without clobbering each other.
      const [okBody, okPin] = await Promise.all([
        winA.store.getState().updateStandaloneNote("note-shared-1", { body: "双窗收敛正文" }),
        winB.store.getState().updateStandaloneNote("note-shared-1", { pinned: true }),
      ]);
      assert.equal(okBody, true);
      assert.equal(okPin, true);
      await Promise.all([
        winA.store.getState().flushPendingSync(),
        winB.store.getState().flushPendingSync(),
      ]);
      winA.store.getState().hydrateFromWorkspace(snapshotPayload());
      winB.store.getState().hydrateFromWorkspace(snapshotPayload());
      for (const w of [winA, winB]) {
        const converged = w.store.getState().standaloneNotes.find((n) => n.id === "note-shared-1");
        assert.equal(converged?.body, "双窗收敛正文");
        assert.equal(converged?.pinned, true);
      }

      // 5) Failed sync addStandaloneNote in Window A stays protected from Window B hydration until recovered.
      failCreateA = true;
      const offlineNote = winA.store.getState().addStandaloneNote({ title: "离线新建", body: "待同步" });
      await winA.store.getState().flushPendingSync();
      winA.store.getState().hydrateFromWorkspace(snapshotPayload());
      assert.ok(
        winA.store.getState().standaloneNotes.some((n) => n.id === offlineNote.id),
        "failed local create must survive remote hydration until recovered or deleted",
      );
      failCreateA = false;
      assert.equal(
        await winA.store.getState().updateStandaloneNote(offlineNote.id, { body: "恢复后正文" }),
        true,
      );
      winB.store.getState().hydrateFromWorkspace(snapshotPayload());
      assert.equal(
        winB.store.getState().standaloneNotes.find((n) => n.id === offlineNote.id)?.body,
        "恢复后正文",
      );
    } finally {
      winA.cleanup();
      winB.cleanup();
    }
  });
});
