import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const DIST_DIR = path.resolve(import.meta.dirname, "../../app/web/static/app");
const ASSETS_DIR = path.join(DIST_DIR, "assets");

const ENTRY_JS_BUDGET = 500 * 1024; // 500 KiB
const ENTRY_CSS_BUDGET = 60 * 1024; // 60 KiB
const NON_KATEX_FONT_BUDGET = 120 * 1024; // No CJK webfont bundles allowed

test("WP-22 bundle performance budget summary and thresholds", () => {
  const html = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf8");
  const jsMatch = html.match(/<script[^>]+src="\/static\/app\/assets\/([^"]+\.js)"/i);
  const cssMatch = html.match(/<link[^>]+rel="stylesheet"[^>]+href="\/static\/app\/assets\/([^"]+\.css)"/i);
  assert.ok(jsMatch?.[1], "entry JS not found in index.html");
  assert.ok(cssMatch?.[1], "entry CSS not found in index.html");

  const entryJsName = jsMatch[1];
  const entryCssName = cssMatch[1];
  const entryJsSize = fs.statSync(path.join(ASSETS_DIR, entryJsName)).size;
  const entryCssSize = fs.statSync(path.join(ASSETS_DIR, entryCssName)).size;

  const files = fs.readdirSync(ASSETS_DIR).map((name) => ({
    name,
    size: fs.statSync(path.join(ASSETS_DIR, name)).size,
  }));

  const jsChunks = files.filter((f) => f.name.endsWith(".js")).sort((a, b) => b.size - a.size);
  const nonKatexFonts = files.filter(
    (f) => /\.(woff2?|ttf|otf)$/i.test(f.name) && !f.name.startsWith("KaTeX_"),
  );
  const nonKatexFontBytes = nonKatexFonts.reduce((acc, f) => acc + f.size, 0);

  const pdfChunk = jsChunks.find((f) => f.name.startsWith("PdfOriginalViewer-"));
  const searchChunk = jsChunks.find((f) => f.name.startsWith("SearchPage-"));
  const trashChunk = jsChunks.find((f) => f.name.startsWith("TrashPage-"));

  console.log(
    `[perf-budget] entryJS=${entryJsName} (${(entryJsSize / 1024).toFixed(2)} KiB / 500 KiB) | ` +
      `entryCSS=${entryCssName} (${(entryCssSize / 1024).toFixed(2)} KiB / 60 KiB) | ` +
      `nonKatexFonts=${(nonKatexFontBytes / 1024).toFixed(2)} KiB | ` +
      `largestJS=${jsChunks[0]?.name} (${((jsChunks[0]?.size ?? 0) / 1024).toFixed(1)} KiB)`,
  );

  assert.ok(
    entryJsSize < ENTRY_JS_BUDGET,
    `Entry JS exceeded 500 KiB budget: ${entryJsSize} B (${(entryJsSize / 1024).toFixed(2)} KiB)`,
  );
  assert.ok(
    entryCssSize < ENTRY_CSS_BUDGET,
    `Entry CSS exceeded 60 KiB budget: ${entryCssSize} B (${(entryCssSize / 1024).toFixed(2)} KiB)`,
  );
  assert.ok(
    nonKatexFontBytes <= NON_KATEX_FONT_BUDGET,
    `Non-KaTeX font assets exceeded 120 KiB budget (no CJK fonts allowed): ${nonKatexFontBytes} B`,
  );
  assert.ok(pdfChunk, "PdfOriginalViewer must be split into a lazy chunk");
  assert.ok(searchChunk, "SearchPage must be split into a lazy chunk");
  assert.ok(trashChunk, "TrashPage must be split into a lazy chunk");
});
