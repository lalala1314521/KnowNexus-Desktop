import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const DIST_DIR = path.resolve(import.meta.dirname, "../../app/web/static/app");
const ASSETS_DIR = path.join(DIST_DIR, "assets");
const SRC_DIR = path.resolve(import.meta.dirname, "../src");

test("production index.html exists and uses /static/app/ base", () => {
  const indexPath = path.join(DIST_DIR, "index.html");
  assert.ok(fs.existsSync(indexPath), "app/web/static/app/index.html must exist");
  const html = fs.readFileSync(indexPath, "utf8");
  assert.match(html, /\/static\/app\/assets\//);
  assert.match(html, /\/static\/app\/manifest\.webmanifest/);
  assert.doesNotMatch(html, /fonts\.googleapis\.com|cloudfront\.net|images\.higgs\.ai/i);
});

test("PWA standalone desktop assets exist in production static output", () => {
  const manifestPath = path.join(DIST_DIR, "manifest.webmanifest");
  const swPath = path.join(DIST_DIR, "sw.js");
  assert.ok(fs.existsSync(manifestPath), "manifest.webmanifest must exist");
  assert.ok(fs.existsSync(swPath), "sw.js must exist");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.start_url, "/static/app/index.html");
  assert.equal(manifest.scope, "/static/app/");
  const sw = fs.readFileSync(swPath, "utf8");
  assert.match(sw, /\/static\/app\/index\.html/);
  assert.match(sw, /\/api\//);
});

test("first-load entry JS is under 500 kB and CSS is under 60 kB", () => {
  const html = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf8");
  const jsMatch = html.match(/<script[^>]+src="\/static\/app\/assets\/([^"]+\.js)"/i);
  const cssMatch = html.match(/<link[^>]+rel="stylesheet"[^>]+href="\/static\/app\/assets\/([^"]+\.css)"/i);
  assert.ok(jsMatch?.[1], "index.html must reference a main entry JS script");
  assert.ok(cssMatch?.[1], "index.html must reference a main entry CSS stylesheet");

  const entryJs = jsMatch[1];
  const entryCss = cssMatch[1];
  const jsSize = fs.statSync(path.join(ASSETS_DIR, entryJs)).size;
  const cssSize = fs.statSync(path.join(ASSETS_DIR, entryCss)).size;
  assert.ok(jsSize < 500 * 1024, `entry JS (${entryJs}) should stay <500KB, got ${Math.round(jsSize / 1024)}KB`);
  assert.ok(cssSize < 60 * 1024, `entry CSS (${entryCss}) should stay <60KB, got ${(cssSize / 1024).toFixed(2)}KB`);
});

test("route-level and KaTeX lazy chunks are emitted separately from entry bundle", () => {
  const files = fs.readdirSync(ASSETS_DIR);
  for (const prefix of [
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
  ]) {
    assert.ok(
      files.some((f) => f.startsWith(prefix) && f.endsWith(".js")),
      `lazy chunk ${prefix}*.js should be code-split`,
    );
  }
});

test("zero external CDN URLs appear across all built HTML, JS, and CSS assets", () => {
  const forbidden = /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|cloudfront\.net|images\.higgs\.ai/i;
  const html = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf8");
  assert.doesNotMatch(html, forbidden, "index.html must not reference external CDN URLs");

  for (const file of fs.readdirSync(ASSETS_DIR)) {
    if (!file.endsWith(".js") && !file.endsWith(".css")) continue;
    // Skip pdfjs worker / vendor bundles only if they contain benign comments? No, check everything!
    const text = fs.readFileSync(path.join(ASSETS_DIR, file), "utf8");
    assert.doesNotMatch(text, forbidden, `asset ${file} must not reference external CDN URLs`);
  }
});

test("legacy UI shells and removed review module are absent from frontend/src and dist", () => {
  assert.ok(!fs.existsSync(path.join(SRC_DIR, "study-ui")), "study-ui should be removed");
  assert.ok(!fs.existsSync(path.join(SRC_DIR, "nexus")), "nexus should be removed");
  assert.ok(!fs.existsSync(path.join(SRC_DIR, "App.tsx")), "legacy App.tsx should be removed");
  assert.ok(!fs.existsSync(path.join(SRC_DIR, "v2/features/review")), "removed review feature directory should not exist");
  assert.ok(!fs.existsSync(path.join(SRC_DIR, "v2/styles/review.css")), "removed review.css should not exist");
  assert.ok(!fs.existsSync(path.join(SRC_DIR, "v2/stores/desktopTabStore.ts")), "removed dead desktopTabStore should not exist");
  const files = fs.readdirSync(ASSETS_DIR);
  assert.ok(
    !files.some((f) => f.startsWith("ReviewPage-")),
    "ReviewPage bundle chunk must not be emitted in production assets",
  );
});
