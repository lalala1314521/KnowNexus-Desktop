import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import { resolveManualChunk, resolveNodeModulePackage } from "../vite.config.ts";

const FRONTEND_DIR = path.resolve(import.meta.dirname, "..");
const CHUNK_WARNING_LIMIT_BYTES = 500_000; // Vite default chunkSizeWarningLimit = 500 (kB)
const ENTRY_JS_BUDGET = 500 * 1024; // 500 KiB
const ENTRY_CSS_BUDGET = 60 * 1024; // 60 KiB
const NON_KATEX_FONT_BUDGET = 120 * 1024; // 120 KiB

const FORBIDDEN_CDN_RE =
  /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|cloudfront\.net|images\.higgs\.ai/i;

const REQUIRED_LAZY_PREFIXES = [
  "HomePage-",
  "SearchPage-",
  "LibraryPage-",
  "NotesWallView-",
  "NotesStudioPage-",
  "WorkspacePage-",
  "KnowledgePage-",
  "GalaxyPage-",
  "ReportPage-",
  "SettingsPage-",
  "TrashPage-",
  "FirstRunTour-",
  "ImportDialog-",
  "PdfOriginalViewer-",
  "RelationGraphCanvas-",
  "MathMarkdownPlugin-",
];

function findStaticCycles(chunks) {
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const visited = new Set();
  const onStack = new Set();
  const cycles = [];

  function dfs(fileName, trail) {
    visited.add(fileName);
    onStack.add(fileName);
    const chunk = byName.get(fileName);
    for (const imp of chunk?.imports ?? []) {
      if (!byName.has(imp)) continue;
      if (onStack.has(imp)) {
        cycles.push([...trail.slice(trail.indexOf(imp)), imp]);
      } else if (!visited.has(imp)) {
        dfs(imp, [...trail, imp]);
      }
    }
    onStack.delete(fileName);
  }

  for (const c of chunks) {
    if (!visited.has(c.fileName)) dfs(c.fileName, [c.fileName]);
  }
  return cycles;
}

function collectEagerClosure(chunks) {
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const eager = new Set();
  function walk(fileName) {
    if (eager.has(fileName)) return;
    eager.add(fileName);
    for (const imp of byName.get(fileName)?.imports ?? []) {
      if (byName.has(imp)) walk(imp);
    }
  }
  for (const c of chunks) {
    if (c.isEntry) walk(c.fileName);
  }
  return eager;
}

async function buildIsolatedTarget(base, label) {
  const vite = await import(
    pathToFileURL(path.join(FRONTEND_DIR, "node_modules/vite/dist/node/index.js")).href
  );
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), `kn-vite-chunking-${label}-`));
  let capturedBundle = null;
  try {
    await vite.build({
      root: FRONTEND_DIR,
      configFile: path.join(FRONTEND_DIR, "vite.config.ts"),
      base,
      logLevel: "error",
      plugins: [
        {
          name: "test:capture-rollup-bundle",
          enforce: "post",
          generateBundle(_options, bundle) {
            capturedBundle = bundle;
          },
        },
      ],
      build: {
        outDir,
        emptyOutDir: true,
      },
    });

    assert.ok(capturedBundle, `${label}: Rollup bundle must be captured`);
    const html = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
    const chunks = [];
    const assets = [];

    for (const [fileName, item] of Object.entries(capturedBundle)) {
      if (item.type === "chunk") {
        chunks.push({
          fileName,
          baseName: path.posix.basename(fileName),
          bytes: Buffer.byteLength(item.code, "utf8"),
          code: item.code,
          isEntry: item.isEntry,
          isDynamicEntry: item.isDynamicEntry,
          imports: [...item.imports],
          dynamicImports: [...item.dynamicImports],
        });
      } else {
        const buf =
          typeof item.source === "string" ? Buffer.from(item.source, "utf8") : Buffer.from(item.source);
        assets.push({
          fileName,
          baseName: path.posix.basename(fileName),
          bytes: buf.length,
          text: /\.(js|css|html)$/i.test(fileName) ? buf.toString("utf8") : null,
        });
      }
    }

    return { outDir, html, chunks, assets };
  } catch (err) {
    fs.rmSync(outDir, { recursive: true, force: true });
    throw err;
  }
}

async function runElkWorkerInVm(workerSource, graph) {
  const require = createRequire(import.meta.url);
  const ElkApi = require(path.join(FRONTEND_DIR, "node_modules/elkjs/lib/elk-api.js"));
  let clientOnMessage = null;
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    TypeError,
    RangeError,
    SyntaxError,
    Int8Array,
    Uint8Array,
    Int16Array,
    Uint16Array,
    Int32Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    onmessage: null,
    postMessage(data) {
      queueMicrotask(() => {
        if (typeof clientOnMessage === "function") {
          clientOnMessage({ data: structuredClone(data) });
        }
      });
    },
  };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(workerSource, sandbox);

  const engine = new ElkApi({
    algorithms: ["layered", "rectpacking"],
    workerFactory: () => ({
      set onmessage(fn) {
        clientOnMessage = fn;
      },
      get onmessage() {
        return clientOnMessage;
      },
      postMessage(msg) {
        queueMicrotask(() => {
          if (typeof sandbox.onmessage === "function") {
            sandbox.onmessage({ data: structuredClone(msg) });
          }
        });
      },
      terminate() {},
    }),
  });

  try {
    return await engine.layout(structuredClone(graph));
  } finally {
    engine.terminateWorker();
  }
}

test("resolveNodeModulePackage and resolveManualChunk classify vendor boundaries accurately", () => {
  assert.equal(resolveManualChunk("/node_modules/pdfjs-dist/build/pdf.worker.min.mjs?worker&url"), undefined);
  assert.equal(
    resolveNodeModulePackage("F:\\repo\\frontend\\node_modules\\react-dom\\client.js"),
    "react-dom",
  );
  assert.equal(
    resolveNodeModulePackage("/repo/frontend/node_modules/@sigma/layer-webgl/dist/index.js"),
    "@sigma/layer-webgl",
  );
  assert.equal(
    resolveNodeModulePackage(
      "/repo/frontend/node_modules/rehype-katex/node_modules/katex/dist/katex.mjs",
    ),
    "katex",
  );
  assert.equal(resolveNodeModulePackage("/repo/frontend/src/v2/app/V2App.tsx"), null);

  assert.equal(resolveManualChunk("F:\\app\\node_modules\\react\\index.js"), "vendor-react");
  assert.equal(resolveManualChunk("/app/node_modules/react-router-dom/dist/index.mjs"), "vendor-react");
  assert.equal(resolveManualChunk("/app/node_modules/@tanstack/react-query/build/index.js"), "vendor-query");
  assert.equal(resolveManualChunk("/app/node_modules/sigma/dist/sigma.esm.js"), "vendor-sigma");
  assert.equal(resolveManualChunk("/app/node_modules/@sigma/node-border/dist/index.js"), "vendor-sigma");
  assert.equal(resolveManualChunk("/app/node_modules/graphology/dist/graphology.esm.js"), "vendor-graphology");
  assert.equal(
    resolveManualChunk("/app/node_modules/graphology-communities-louvain/index.js"),
    "vendor-graphology",
  );
  assert.equal(resolveManualChunk("/app/node_modules/mnemonist/fixed-stack.js"), "vendor-graphology");
  assert.equal(resolveManualChunk("/app/node_modules/events/events.js"), "vendor-graphology");
  assert.equal(resolveManualChunk("/app/node_modules/pdfjs-dist/build/pdf.mjs"), "vendor-pdfjs");
  assert.equal(resolveManualChunk("/app/node_modules/@xyflow/react/dist/esm/index.js"), "vendor-xyflow");
  assert.equal(resolveManualChunk("/app/node_modules/d3-zoom/src/zoom.js"), "vendor-xyflow");
  assert.equal(resolveManualChunk("/app/node_modules/classcat/index.js"), "vendor-xyflow");

  // Lazy-only / shared-subset / app modules must NOT be forced into eager vendor chunks.
  for (const id of [
    "/app/node_modules/katex/dist/katex.mjs",
    "/app/node_modules/rehype-katex/index.js",
    "/app/node_modules/remark-math/index.js",
    "/app/node_modules/elkjs/lib/elk-api.js",
    "/app/node_modules/lucide-react/dist/esm/icons/search.js",
    "/app/node_modules/zustand/esm/index.mjs",
    "/app/node_modules/@radix-ui/react-popover/dist/index.mjs",
    "/app/frontend/src/v2/features/galaxy/GalaxyPage.tsx",
  ]) {
    assert.equal(resolveManualChunk(id), undefined, `unexpected manual chunk for ${id}`);
  }
});

test("Vite config and lazy modules keep warning threshold untouched and avoid main-thread monolithic imports", () => {
  const viteConfigSrc = fs.readFileSync(path.join(FRONTEND_DIR, "vite.config.ts"), "utf8");
  assert.doesNotMatch(
    viteConfigSrc,
    /chunkSizeWarningLimit/,
    "vite.config.ts must not raise or override Vite's default 500 kB chunkSizeWarningLimit",
  );

  const canvasSrc = fs.readFileSync(
    path.join(FRONTEND_DIR, "src/v2/features/knowledge/RelationGraphCanvas.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    canvasSrc,
    /elk\.bundled/,
    "RelationGraphCanvas must not import monolithic main-thread elk.bundled.js",
  );
  assert.match(canvasSrc, /import\(["']elkjs\/lib\/elk-api\.js["']\)/);
  assert.match(canvasSrc, /new URL\(["']elkjs\/lib\/elk-worker\.min\.js["'],\s*import\.meta\.url\)/);

  const pdfViewerSrc = fs.readFileSync(
    path.join(FRONTEND_DIR, "src/v2/features/workspace/PdfOriginalViewer.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    pdfViewerSrc,
    /^\s*import\s+(?!type\b)[^;]+from\s+["']pdfjs-dist["']/m,
    "PdfOriginalViewer must not statically value-import pdfjs-dist",
  );
  assert.match(pdfViewerSrc, /import\(["']pdfjs-dist["']\)/);
});

test("isolated Web and Desktop builds emit zero >500 kB Rollup chunks, zero cycles, zero eager leakage, and working ELK worker", async () => {
  const targets = [
    { label: "web", base: "/static/app/", assetPrefix: "/static/app/assets/" },
    { label: "desktop", base: "./", assetPrefix: "./assets/" },
  ];

  let elkWorkerSourceForVm = null;

  for (const target of targets) {
    const built = await buildIsolatedTarget(target.base, target.label);
    try {
      const { html, chunks, assets } = built;

      // 1. Zero Rollup chunks over Vite's default 500 kB warning limit
      const oversized = chunks.filter((c) => c.bytes > CHUNK_WARNING_LIMIT_BYTES);
      assert.deepEqual(
        oversized.map((c) => `${c.baseName} (${(c.bytes / 1000).toFixed(2)} kB)`),
        [],
        `${target.label}: no Rollup JS chunk may exceed Vite's default 500 kB limit`,
      );

      // 2. Entry JS / CSS / font budgets + dual-target base path compatibility
      const escapedPrefix = target.assetPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const entryJsMatch = html.match(new RegExp(`<script[^>]+src="${escapedPrefix}([^"]+\\.js)"`, "i"));
      const entryCssMatch = html.match(
        new RegExp(`<link[^>]+rel="stylesheet"[^>]+href="${escapedPrefix}([^"]+\\.css)"`, "i"),
      );
      assert.ok(entryJsMatch?.[1], `${target.label}: index.html must reference entry JS under ${target.assetPrefix}`);
      assert.ok(entryCssMatch?.[1], `${target.label}: index.html must reference entry CSS under ${target.assetPrefix}`);

      const entryJsChunk = chunks.find((c) => c.baseName === entryJsMatch[1]);
      const entryCssAsset = assets.find((a) => a.baseName === entryCssMatch[1]);
      assert.ok(entryJsChunk, `${target.label}: entry JS chunk must exist`);
      assert.ok(entryCssAsset, `${target.label}: entry CSS asset must exist`);
      assert.ok(
        entryJsChunk.bytes < ENTRY_JS_BUDGET,
        `${target.label}: entry JS (${entryJsChunk.bytes} B) exceeded 500 KiB budget`,
      );
      assert.ok(
        entryCssAsset.bytes < ENTRY_CSS_BUDGET,
        `${target.label}: entry CSS (${entryCssAsset.bytes} B) exceeded 60 KiB budget`,
      );

      const nonKatexFontBytes = assets
        .filter((a) => /\.(woff2?|ttf|otf)$/i.test(a.baseName) && !a.baseName.startsWith("KaTeX_"))
        .reduce((sum, a) => sum + a.bytes, 0);
      assert.ok(
        nonKatexFontBytes <= NON_KATEX_FONT_BUDGET,
        `${target.label}: non-KaTeX fonts (${nonKatexFontBytes} B) exceeded 120 KiB budget`,
      );

      // 3. Zero static circular chunk dependencies
      const cycles = findStaticCycles(chunks);
      assert.deepEqual(
        cycles,
        [],
        `${target.label}: static circular chunk dependencies detected`,
      );

      // 4. Zero eager leakage from async vendor/feature chunks
      const eagerClosure = collectEagerClosure(chunks);
      const eagerBaseNames = [...eagerClosure].map((fn) => path.posix.basename(fn));
      for (const baseName of eagerBaseNames) {
        assert.ok(
          baseName.startsWith("index-") ||
            baseName.startsWith("vendor-react-") ||
            baseName.startsWith("vendor-query-"),
          `${target.label}: unexpected eager chunk in initial load graph: ${baseName}`,
        );
      }

      const preloads = [
        ...html.matchAll(new RegExp(`<link[^>]+rel="modulepreload"[^>]+href="${escapedPrefix}([^"]+\\.js)"`, "gi")),
      ].map((m) => m[1]);
      for (const p of preloads) {
        assert.ok(
          p.startsWith("vendor-react-") || p.startsWith("vendor-query-"),
          `${target.label}: unexpected modulepreload in index.html: ${p}`,
        );
      }

      // 5. Strict async vendor isolation & worker asset verification
      const staticImportersOf = (chunkFileName) =>
        chunks.filter((c) => c.imports.includes(chunkFileName)).map((c) => c.baseName);
      const dynamicImportersOf = (chunkFileName) =>
        chunks.filter((c) => c.dynamicImports.includes(chunkFileName)).map((c) => c.baseName);

      const sigmaChunk = chunks.find((c) => c.baseName.startsWith("vendor-sigma-"));
      const graphologyChunk = chunks.find((c) => c.baseName.startsWith("vendor-graphology-"));
      const pdfjsChunk = chunks.find((c) => c.baseName.startsWith("vendor-pdfjs-"));
      const xyflowChunk = chunks.find((c) => c.baseName.startsWith("vendor-xyflow-"));
      const elkApiChunk = chunks.find((c) => c.baseName.startsWith("elk-api-"));
      const elkBundledChunk = chunks.find((c) => c.baseName.startsWith("elk.bundled-"));
      const elkWorkerAsset = assets.find((a) => /^elk-worker\.min-[^.]+\.js$/.test(a.baseName));
      const pdfWorkerAsset = assets.find((a) => /^pdf\.worker\.min-[^.]+\.js$/.test(a.baseName));

      assert.ok(sigmaChunk, `${target.label}: vendor-sigma chunk must be emitted`);
      assert.ok(graphologyChunk, `${target.label}: vendor-graphology chunk must be emitted`);
      assert.ok(pdfjsChunk, `${target.label}: vendor-pdfjs chunk must be emitted`);
      assert.ok(xyflowChunk, `${target.label}: vendor-xyflow chunk must be emitted`);
      assert.ok(elkApiChunk, `${target.label}: elk-api lazy chunk must be emitted`);
      assert.equal(elkBundledChunk, undefined, `${target.label}: monolithic elk.bundled chunk must not exist`);
      assert.ok(elkWorkerAsset, `${target.label}: elk-worker.min worker asset must be emitted`);
      assert.ok(pdfWorkerAsset, `${target.label}: pdf.worker.min worker asset must be emitted`);

      assert.ok(
        staticImportersOf(sigmaChunk.fileName).every((n) => n.startsWith("GalaxyPage-")),
        `${target.label}: vendor-sigma must only be imported by GalaxyPage`,
      );
      assert.ok(
        staticImportersOf(graphologyChunk.fileName).every(
          (n) => n.startsWith("GalaxyPage-") || n.startsWith("vendor-sigma-"),
        ),
        `${target.label}: vendor-graphology must only be imported by GalaxyPage/vendor-sigma`,
      );
      assert.deepEqual(
        staticImportersOf(pdfjsChunk.fileName),
        [],
        `${target.label}: vendor-pdfjs must not be statically imported`,
      );
      assert.ok(
        dynamicImportersOf(pdfjsChunk.fileName).length > 0 &&
          dynamicImportersOf(pdfjsChunk.fileName).every((n) => n.startsWith("PdfOriginalViewer-")),
        `${target.label}: vendor-pdfjs must only be dynamically imported by PdfOriginalViewer`,
      );
      assert.ok(
        staticImportersOf(xyflowChunk.fileName).every((n) => n.startsWith("RelationGraphCanvas-")),
        `${target.label}: vendor-xyflow must only be imported by RelationGraphCanvas`,
      );
      assert.deepEqual(
        staticImportersOf(elkApiChunk.fileName),
        [],
        `${target.label}: elk-api must not be statically imported`,
      );
      assert.ok(
        dynamicImportersOf(elkApiChunk.fileName).length > 0 &&
          dynamicImportersOf(elkApiChunk.fileName).every((n) => n.startsWith("RelationGraphCanvas-")),
        `${target.label}: elk-api must only be dynamically imported by RelationGraphCanvas`,
      );

      const pdfChunk = chunks.find((c) => c.baseName.startsWith("PdfOriginalViewer-"));
      assert.ok(pdfChunk?.code.includes(pdfWorkerAsset.baseName), "PDF viewer must reference its emitted worker");
      if (target.label === "web") {
        assert.ok(pdfChunk.code.includes(`${target.assetPrefix}${pdfWorkerAsset.baseName}`));
      } else {
        assert.doesNotMatch(pdfChunk.code, /\/static\/app\/assets\/pdf\.worker/);
      }

      // Verify worker URL reference in RelationGraphCanvas matches target base mode
      const canvasChunk = chunks.find((c) => c.baseName.startsWith("RelationGraphCanvas-"));
      assert.ok(canvasChunk, `${target.label}: RelationGraphCanvas chunk must exist`);
      assert.ok(
        canvasChunk.code.includes(elkWorkerAsset.baseName),
        `${target.label}: RelationGraphCanvas must reference emitted ${elkWorkerAsset.baseName}`,
      );
      if (target.label === "web") {
        assert.ok(
          canvasChunk.code.includes(`${target.assetPrefix}${elkWorkerAsset.baseName}`),
          `web: RelationGraphCanvas must reference ELK worker with /static/app/assets/ prefix`,
        );
        elkWorkerSourceForVm = elkWorkerAsset.text;
      } else {
        assert.doesNotMatch(
          canvasChunk.code,
          /\/static\/app\/assets\/elk-worker/,
          "desktop: RelationGraphCanvas must use relative worker URL, not /static/app/",
        );
      }

      // 6. All 16 required lazy route/feature chunks remain code-split
      for (const prefix of REQUIRED_LAZY_PREFIXES) {
        assert.ok(
          chunks.some((c) => c.baseName.startsWith(prefix)),
          `${target.label}: lazy chunk ${prefix}*.js must be emitted separately`,
        );
      }

      // 7. Zero external CDN URLs across HTML, JS, CSS
      assert.doesNotMatch(html, FORBIDDEN_CDN_RE, `${target.label}: index.html must have zero CDN URLs`);
      for (const c of chunks) {
        assert.doesNotMatch(c.code, FORBIDDEN_CDN_RE, `${target.label}: ${c.baseName} must have zero CDN URLs`);
      }
      for (const a of assets) {
        if (a.text) {
          assert.doesNotMatch(a.text, FORBIDDEN_CDN_RE, `${target.label}: ${a.baseName} must have zero CDN URLs`);
        }
      }
    } finally {
      fs.rmSync(built.outDir, { recursive: true, force: true });
    }
  }

  // 8. End-to-end equivalence test of Vite-emitted elk-worker.min-*.js vs elk.bundled.js
  assert.ok(elkWorkerSourceForVm, "Vite-built elk-worker source must be available for VM verification");
  const require = createRequire(import.meta.url);
  const ElkBundled = require(path.join(FRONTEND_DIR, "node_modules/elkjs/lib/elk.bundled.js"));
  const bundled = new ElkBundled();

  const syntheticGraphs = [
    {
      id: "root",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": "DOWN",
        "elk.spacing.nodeNode": "48",
        "elk.layered.spacing.nodeNodeBetweenLayers": "78",
        "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      },
      children: [
        { id: "q1", width: 248, height: 92 },
        { id: "m1", width: 230, height: 86 },
        { id: "c1", width: 224, height: 62 },
        { id: "out", width: 240, height: 88 },
      ],
      edges: [
        { id: "e1", sources: ["q1"], targets: ["m1"] },
        { id: "e2", sources: ["q1"], targets: ["c1"] },
        { id: "e3", sources: ["m1"], targets: ["out"] },
        { id: "e4", sources: ["c1"], targets: ["out"] },
      ],
    },
    {
      id: "root",
      layoutOptions: {
        "elk.algorithm": "rectpacking",
        "elk.direction": "DOWN",
        "elk.spacing.nodeNode": "48",
        "elk.layered.spacing.nodeNodeBetweenLayers": "78",
        "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      },
      children: [
        { id: "a", width: 224, height: 86 },
        { id: "b", width: 224, height: 62 },
        { id: "c", width: 230, height: 86 },
      ],
      edges: [],
    },
  ];

  for (const graph of syntheticGraphs) {
    const expected = await bundled.layout(structuredClone(graph));
    const actual = await runElkWorkerInVm(elkWorkerSourceForVm, graph);
    assert.deepEqual(
      actual.children.map(({ id, x, y }) => ({ id, x, y })),
      expected.children.map(({ id, x, y }) => ({ id, x, y })),
      `Vite-built elk-worker output must match elk.bundled for algorithm=${graph.layoutOptions["elk.algorithm"]}`,
    );
  }
});
