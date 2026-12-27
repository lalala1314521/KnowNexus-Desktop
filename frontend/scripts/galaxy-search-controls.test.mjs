import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { GalaxySnapshotSearchClient } from "../src/v2/features/galaxy/galaxySearchController.ts";
import { buildGalaxySearchIndex } from "../src/v2/features/galaxy/galaxySearchIndex.ts";

const CONTROLS_PATH = fileURLToPath(
  new URL("../src/v2/features/galaxy/GalaxySearchControls.tsx", import.meta.url),
);

function createFakeClock() {
  let now = 0;
  let nextId = 1;
  const scheduled = new Map();
  const recordedDelays = [];

  const setTimeoutFn = (fn, delay = 0) => {
    const id = nextId++;
    const normalized = Math.max(0, Number(delay) || 0);
    recordedDelays.push(normalized);
    scheduled.set(id, { id, fn, runAt: now + normalized, delay: normalized });
    return id;
  };

  const clearTimeoutFn = (id) => {
    scheduled.delete(id);
  };

  const advanceBy = (ms) => {
    const target = now + ms;
    while (true) {
      let earliest = null;
      for (const entry of scheduled.values()) {
        if (entry.runAt <= target && (!earliest || entry.runAt < earliest.runAt || (entry.runAt === earliest.runAt && entry.id < earliest.id))) {
          earliest = entry;
        }
      }
      if (!earliest) break;
      scheduled.delete(earliest.id);
      now = earliest.runAt;
      earliest.fn();
    }
    now = target;
  };

  return {
    setTimeoutFn,
    clearTimeoutFn,
    advanceBy,
    recordedDelays,
    pendingCount: () => scheduled.size,
  };
}

function createMicroReactHost({ strictMode = true } = {}) {
  let currentComponent = null;
  let hooks = [];
  let hookCursor = 0;
  let pendingEffects = [];
  let activeCleanups = new Map();
  let lastProps = null;
  let lastTree = null;
  let mounted = false;

  const depsChanged = (prev, next) => {
    if (!prev || !next || prev.length !== next.length) return true;
    for (let i = 0; i < prev.length; i += 1) {
      if (!Object.is(prev[i], next[i])) return true;
    }
    return false;
  };

  const hooksApi = {
    memo(component) {
      return component;
    },
    useState(initial) {
      const idx = hookCursor++;
      if (idx >= hooks.length) {
        hooks.push(typeof initial === "function" ? initial() : initial);
      }
      const setState = (updater) => {
        const prev = hooks[idx];
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (!Object.is(prev, next)) {
          hooks[idx] = next;
          rerender();
        }
      };
      return [hooks[idx], setState];
    },
    useRef(initial) {
      const idx = hookCursor++;
      if (idx >= hooks.length) {
        hooks.push({ current: initial });
      }
      return hooks[idx];
    },
    useMemo(factory, deps) {
      const idx = hookCursor++;
      if (idx >= hooks.length || depsChanged(hooks[idx].deps, deps)) {
        hooks[idx] = { value: factory(), deps };
      }
      return hooks[idx].value;
    },
    useEffect(effect, deps) {
      const idx = hookCursor++;
      const prev = hooks[idx];
      if (!prev || depsChanged(prev.deps, deps)) {
        hooks[idx] = { deps };
        pendingEffects.push({ idx, effect, isMount: !prev });
      }
    },
  };

  const flushEffects = () => {
    const queue = pendingEffects;
    pendingEffects = [];
    for (const item of queue) {
      const existingCleanup = activeCleanups.get(item.idx);
      if (typeof existingCleanup === "function") {
        existingCleanup();
        activeCleanups.delete(item.idx);
      }
      const cleanup1 = item.effect();
      if (strictMode && item.isMount) {
        if (typeof cleanup1 === "function") {
          cleanup1();
        }
        const cleanup2 = item.effect();
        if (typeof cleanup2 === "function") {
          activeCleanups.set(item.idx, cleanup2);
        }
      } else if (typeof cleanup1 === "function") {
        activeCleanups.set(item.idx, cleanup1);
      }
    }
  };

  const rerender = () => {
    if (!mounted || !currentComponent) return;
    hookCursor = 0;
    lastTree = currentComponent(lastProps);
    flushEffects();
  };

  return {
    hooksApi,
    mount(component, props) {
      currentComponent = component;
      lastProps = props;
      hooks = [];
      pendingEffects = [];
      activeCleanups = new Map();
      mounted = true;
      rerender();
    },
    update(nextProps) {
      lastProps = { ...lastProps, ...nextProps };
      rerender();
    },
    unmount() {
      mounted = false;
      for (const cleanup of activeCleanups.values()) {
        if (typeof cleanup === "function") cleanup();
      }
      activeCleanups.clear();
    },
    getTree: () => lastTree,
  };
}

function findElements(node, predicate, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const child of node) findElements(child, predicate, out);
    return out;
  }
  if (predicate(node)) out.push(node);
  if (node.props && "children" in node.props) {
    findElements(node.props.children, predicate, out);
  }
  return out;
}

async function loadCompiledControlsModule(reactHost) {
  const hostId = `__knMicroReactHost_${Math.random().toString(36).slice(2)}`;
  globalThis[hostId] = reactHost.hooksApi;

  const result = await build({
    entryPoints: [CONTROLS_PATH],
    bundle: true,
    write: false,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    jsx: "automatic",
    plugins: [
      {
        name: "micro-react-and-ui-stubs",
        setup(buildApi) {
          buildApi.onResolve({ filter: /^react$/ }, () => ({
            path: "react",
            namespace: "stub",
          }));
          buildApi.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
            path: "react/jsx-runtime",
            namespace: "stub",
          }));
          buildApi.onResolve({ filter: /^lucide-react$/ }, () => ({
            path: "lucide-react",
            namespace: "stub",
          }));
          buildApi.onResolve({ filter: /components\/ui\/(Popover|Tooltip)$/ }, (args) => ({
            path: args.path,
            namespace: "stub",
          }));
          buildApi.onLoad({ filter: /.*/, namespace: "stub" }, (args) => {
            if (args.path === "react") {
              return {
                contents: `
                  const api = globalThis["${hostId}"];
                  export const memo = (...a) => api.memo(...a);
                  export const useState = (...a) => api.useState(...a);
                  export const useRef = (...a) => api.useRef(...a);
                  export const useMemo = (...a) => api.useMemo(...a);
                  export const useEffect = (...a) => api.useEffect(...a);
                `,
                loader: "js",
              };
            }
            if (args.path === "react/jsx-runtime") {
              return {
                contents: `
                  export const Fragment = "Fragment";
                  export const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
                  export const jsxs = (type, props, key) => ({ type, props: props ?? {}, key });
                `,
                loader: "js",
              };
            }
            if (args.path === "lucide-react") {
              return {
                contents: `
                  const Icon = (props) => ({ type: "svg", props });
                  export const ChevronDown = Icon;
                  export const ChevronUp = Icon;
                  export const Loader2 = Icon;
                  export const RefreshCw = Icon;
                  export const Search = Icon;
                  export const SlidersHorizontal = Icon;
                  export const X = Icon;
                `,
                loader: "js",
              };
            }
            return {
              contents: `
                const Pass = (props) => ({ type: "div", props });
                export const Popover = Pass;
                export const PopoverContent = Pass;
                export const PopoverTrigger = Pass;
                export const SimpleTooltip = Pass;
              `,
              loader: "js",
            };
          });
        },
      },
    ],
  });

  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
  try {
    return await import(dataUrl);
  } finally {
    delete globalThis[hostId];
  }
}

function makeSnapshotPage(items, token = "snap-1") {
  return {
    snapshot: {
      token,
      db_uuid: "db-1",
      data_revision: 1,
      semantic_revision: 1,
      domain_input_revision: 1,
      as_of: "2026-12-27T00:00:00+00:00",
      expires_at: "2026-12-27T00:05:00+00:00",
    },
    items,
    totals: {},
    next_cursor: null,
    has_more: false,
  };
}

function createBaseProps({ initialQuery = "", snapshotToken = "snap-1", searchClient }) {
  const concepts = [
    { id: "c1", canonical_label: "Spring Boot", summary: "", mention_count: 4 },
    { id: "c2", canonical_label: "Redis Cache", summary: "", mention_count: 2 },
  ];
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const searchIndex = buildGalaxySearchIndex(concepts, {});
  const canvasCalls = [];
  const mirrorCalls = [];
  const staleCalls = [];
  return {
    props: {
      initialQuery,
      searchIndex,
      allConceptsById: byId,
      visibleConceptsById: byId,
      conceptCommunityMap: {},
      domainFilter: "all",
      isBackendDomainFilter: false,
      effectiveHideIsolated: false,
      dataTruncated: false,
      snapshotToken,
      searchClient,
      legendExpanded: false,
      hasActiveFilterDot: false,
      onToggleLegend: () => {},
      onQueryMirrorChange: (q) => mirrorCalls.push(q),
      onCanvasQueryChange: (q, ids) => canvasCalls.push({ q, ids }),
      onSelectConcept: () => {},
      onSwitchToList: () => {},
      onSnapshotStale: (tok) => staleCalls.push(tok),
      onManualRefresh: () => {},
    },
    canvasCalls,
    mirrorCalls,
    staleCalls,
  };
}

async function flushMicrotasks(rounds = 4) {
  for (let i = 0; i < rounds; i += 1) {
    await Promise.resolve();
  }
}

function installFakeWindow(t, clock) {
  const prevWindow = globalThis.window;
  globalThis.window = {
    setTimeout: clock.setTimeoutFn,
    clearTimeout: clock.clearTimeoutFn,
  };
  return () => {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  };
}

test("mounted non-empty initialQuery fires remote search at 0ms even under StrictMode", async (t) => {
  const clock = createFakeClock();
  const restoreWindow = installFakeWindow(t, clock);
  const reactHost = createMicroReactHost({ strictMode: true });
  t.after(() => {
    reactHost.unmount();
    restoreWindow();
  });

  const mod = await loadCompiledControlsModule(reactHost);

  const requests = [];
  const searchClient = new GalaxySnapshotSearchClient((req, signal) => {
    requests.push({ query: req.query, signal });
    return Promise.resolve(
      makeSnapshotPage([
        {
          id: "c1",
          canonical_label: "Spring Boot",
          summary: "",
          mention_count: 4,
          aliases: ["Spring别名"],
        },
      ]),
    );
  });

  const { props } = createBaseProps({ initialQuery: "Spring别名", searchClient });
  reactHost.mount(mod.GalaxyCanvasSearchBox, props);

  // StrictMode runs mount effect -> cleanup -> remount effect: BOTH mount passes must schedule 0ms,
  // and only the second (surviving) 0ms timer should execute the actual remote search.
  assert.deepEqual(clock.recordedDelays, [0, 0]);
  assert.equal(requests.length, 0);

  clock.advanceBy(0);
  await flushMicrotasks();

  assert.equal(requests.length, 1);
  assert.equal(requests[0].query, "Spring别名");
  assert.equal(requests[0].signal.aborted, false);
});

test("mounted non-empty initialQuery keeps 0ms when snapshotToken arrives after initial render", async (t) => {
  const clock = createFakeClock();
  const restoreWindow = installFakeWindow(t, clock);
  const reactHost = createMicroReactHost({ strictMode: true });
  t.after(() => {
    reactHost.unmount();
    restoreWindow();
  });

  const mod = await loadCompiledControlsModule(reactHost);

  const requests = [];
  const searchClient = new GalaxySnapshotSearchClient((req) => {
    requests.push(req.query);
    return Promise.resolve(makeSnapshotPage([]));
  });

  const { props } = createBaseProps({
    initialQuery: "Spring",
    snapshotToken: null,
    searchClient,
  });
  reactHost.mount(mod.GalaxyCanvasSearchBox, props);

  assert.equal(clock.recordedDelays.length, 0);
  assert.equal(requests.length, 0);

  reactHost.update({ snapshotToken: "snap-1" });
  assert.deepEqual(clock.recordedDelays, [0]);

  clock.advanceBy(0);
  await flushMicrotasks();
  assert.deepEqual(requests, ["Spring"]);
});

test("normal typing uses 220ms debounce, cancels pending timers, and aborts in-flight requests", async (t) => {
  const clock = createFakeClock();
  const restoreWindow = installFakeWindow(t, clock);
  const reactHost = createMicroReactHost({ strictMode: true });
  t.after(() => {
    reactHost.unmount();
    restoreWindow();
  });

  const mod = await loadCompiledControlsModule(reactHost);

  const inFlight = [];
  const searchClient = new GalaxySnapshotSearchClient((req, signal) => {
    let resolveFn;
    const promise = new Promise((resolve) => {
      resolveFn = resolve;
    });
    inFlight.push({ query: req.query, signal, resolve: resolveFn });
    return promise;
  });

  const { props } = createBaseProps({ initialQuery: "", searchClient });
  reactHost.mount(mod.GalaxyCanvasSearchBox, props);

  const getInput = () =>
    findElements(reactHost.getTree(), (el) => el.type === "input")[0];

  // First normal keystroke: must schedule 220ms (not 0ms).
  getInput().props.onChange({ target: { value: "re" } });
  assert.equal(clock.recordedDelays.includes(mod.REMOTE_SEARCH_DEBOUNCE_MS), true);
  assert.equal(clock.recordedDelays.includes(0), false);

  // Typing again before 220ms cancels the earlier pending timer.
  clock.advanceBy(150);
  getInput().props.onChange({ target: { value: "red" } });
  clock.advanceBy(100);
  assert.equal(inFlight.length, 0, "cancelled 're' timer must not fire");

  // Completing 220ms after 'red' starts an in-flight request.
  clock.advanceBy(120);
  assert.equal(inFlight.length, 1);
  assert.equal(inFlight[0].query, "red");
  assert.equal(inFlight[0].signal.aborted, false);

  // Typing a new query ('kafka') while 'red' is in-flight must immediately abort 'red'.
  getInput().props.onChange({ target: { value: "kafka" } });
  assert.equal(inFlight[0].signal.aborted, true, "old in-flight request must be aborted");

  // Even if the stale 'red' promise resolves late, it must not poison state.
  inFlight[0].resolve(
    makeSnapshotPage([{ id: "stale", canonical_label: "Stale Red", summary: "", mention_count: 1 }]),
  );
  await flushMicrotasks();

  // Advancing 219ms does not fire yet; 220ms fires 'kafka'.
  clock.advanceBy(219);
  assert.equal(inFlight.length, 1);
  clock.advanceBy(1);
  assert.equal(inFlight.length, 2);
  assert.equal(inFlight[1].query, "kafka");
  assert.equal(inFlight[1].signal.aborted, false);

  inFlight[1].resolve(
    makeSnapshotPage([{ id: "c2", canonical_label: "Redis Cache", summary: "", mention_count: 2 }]),
  );
  await flushMicrotasks();
});

test("clearing input cancels pending/in-flight search and subsequent re-typing uses 220ms", async (t) => {
  const clock = createFakeClock();
  const restoreWindow = installFakeWindow(t, clock);
  const reactHost = createMicroReactHost({ strictMode: true });
  t.after(() => {
    reactHost.unmount();
    restoreWindow();
  });

  const mod = await loadCompiledControlsModule(reactHost);

  const inFlight = [];
  const searchCalls = [];
  const searchClient = new GalaxySnapshotSearchClient((req, signal) => {
    let resolveFn;
    const promise = new Promise((resolve) => {
      resolveFn = resolve;
    });
    inFlight.push({ query: req.query, signal, resolve: resolveFn });
    return promise;
  });
  const origSearch = searchClient.search.bind(searchClient);
  searchClient.search = (req, signal) => {
    searchCalls.push({ query: req.query, signal });
    return origSearch(req, signal);
  };

  const { props } = createBaseProps({ initialQuery: "Spring", searchClient });
  reactHost.mount(mod.GalaxyCanvasSearchBox, props);

  // Fire initial 0ms remote search so it becomes in-flight.
  clock.advanceBy(0);
  assert.equal(searchCalls.length, 1);
  assert.equal(inFlight.length, 1);
  assert.equal(inFlight[0].signal.aborted, false);

  // Click the clear button (`aria-label="清空搜索"`) while request is in-flight.
  const clearBtn = findElements(
    reactHost.getTree(),
    (el) => el.type === "button" && el.props["aria-label"] === "清空搜索",
  )[0];
  assert.ok(clearBtn, "clear button must be rendered for non-empty query");
  clearBtn.props.onClick();

  assert.equal(inFlight[0].signal.aborted, true, "clearing input must abort in-flight request");
  assert.equal(
    findElements(reactHost.getTree(), (el) => el.type === "input")[0].props.value,
    "",
  );

  // Late resolution of aborted request must be ignored.
  inFlight[0].resolve(
    makeSnapshotPage([{ id: "c1", canonical_label: "Spring Boot", summary: "", mention_count: 4 }]),
  );
  await flushMicrotasks();

  // Re-typing the original initialQuery after clearing is normal input -> must use 220ms.
  const delaysBeforeRetype = clock.recordedDelays.length;
  const input = findElements(reactHost.getTree(), (el) => el.type === "input")[0];
  input.props.onChange({ target: { value: "Spring" } });

  const newDelays = clock.recordedDelays.slice(delaysBeforeRetype);
  assert.ok(newDelays.includes(mod.REMOTE_SEARCH_DEBOUNCE_MS), `expected 220ms debounce, got ${newDelays}`);
  assert.equal(newDelays.includes(0), false, "re-typing initialQuery after clear must not reuse 0ms mount delay");

  clock.advanceBy(219);
  assert.equal(searchCalls.length, 1);
  clock.advanceBy(1);
  assert.equal(searchCalls.length, 2);
  assert.equal(searchCalls[1].query, "Spring");
});

test("clearing before initial 0ms timer fires prevents remote search and cancels mount privilege", async (t) => {
  const clock = createFakeClock();
  const restoreWindow = installFakeWindow(t, clock);
  const reactHost = createMicroReactHost({ strictMode: true });
  t.after(() => {
    reactHost.unmount();
    restoreWindow();
  });

  const mod = await loadCompiledControlsModule(reactHost);

  const requests = [];
  const searchClient = new GalaxySnapshotSearchClient((req) => {
    requests.push(req.query);
    return Promise.resolve(makeSnapshotPage([]));
  });

  const { props } = createBaseProps({ initialQuery: "Spring", searchClient });
  reactHost.mount(mod.GalaxyCanvasSearchBox, props);

  // Clear immediately BEFORE the 0ms timer fires.
  const clearBtn = findElements(
    reactHost.getTree(),
    (el) => el.type === "button" && el.props["aria-label"] === "清空搜索",
  )[0];
  clearBtn.props.onClick();

  clock.advanceBy(500);
  await flushMicrotasks();
  assert.equal(requests.length, 0, "cleared pending 0ms search must not fire");

  // Re-typing 'Spring' must now use 220ms debounce.
  const input = findElements(reactHost.getTree(), (el) => el.type === "input")[0];
  input.props.onChange({ target: { value: "Spring" } });
  clock.advanceBy(219);
  assert.equal(requests.length, 0);
  clock.advanceBy(1);
  await flushMicrotasks();
  assert.deepEqual(requests, ["Spring"]);
});
