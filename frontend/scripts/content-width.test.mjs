import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeAutoTextareaHeight,
  computeOutwardDragWidth,
  resolveComposerMaxHeight,
  resolveContentColumnWidth,
} from "../src/v2/lib/contentWidthUtils.ts";
import {
  applyNoteTemplate,
  NOTE_TEMPLATE_PRESETS,
} from "../src/v2/features/notes/noteEditorPresets.ts";

test("resolveContentColumnWidth computes adaptive defaults and clamps user drag preferences", () => {
  // Adaptive default on wide desktop column (1400 * 0.64 = 896)
  assert.equal(resolveContentColumnWidth(1400, null), 896);
  // Adaptive default capped at defaultMax (920) on ultra-wide monitors
  assert.equal(resolveContentColumnWidth(2000, null), 920);
  // Adaptive default floors at defaultMin (680) when room allows
  assert.equal(resolveContentColumnWidth(900, null), 680);
  // User preference allowed wider than defaultMax up to columnWidth - edgeBudget
  assert.equal(resolveContentColumnWidth(1400, 1180), 1180);
  assert.equal(resolveContentColumnWidth(1400, 1600), 1304);
  // User preference floored at minWidth
  assert.equal(resolveContentColumnWidth(1400, 320), 560);
  // Narrow split pane safely clamps adaptive default
  assert.equal(resolveContentColumnWidth(700, null), 604);
});

test("computeOutwardDragWidth mirrors left and right edge drags symmetrically", () => {
  // Dragging right edge outward (+50px) widens centered column by +100px
  assert.equal(computeOutwardDragWidth("right", 720, 500, 550), 820);
  // Dragging right edge inward (-40px) narrows centered column by -80px
  assert.equal(computeOutwardDragWidth("right", 720, 500, 460), 640);
  // Dragging left edge outward (-50px) widens centered column by +100px
  assert.equal(computeOutwardDragWidth("left", 720, 300, 250), 820);
  // Dragging left edge inward (+30px) narrows centered column by -60px
  assert.equal(computeOutwardDragWidth("left", 720, 300, 330), 660);
});

test("composer auto-height grows with text and caps cleanly without crowding responses", () => {
  const fullMax = resolveComposerMaxHeight(900, false);
  assert.ok(fullMax >= 120 && fullMax <= 200);
  const islandMax = resolveComposerMaxHeight(900, true);
  assert.ok(islandMax >= 92 && islandMax <= 148);

  // Single short line stays compact with hidden scrollbar
  assert.deepEqual(computeAutoTextareaHeight(38, 38, fullMax), {
    height: 38,
    overflowY: "hidden",
  });
  // Multi-line prompt expands smoothly up to cap
  assert.deepEqual(computeAutoTextareaHeight(112, 38, fullMax), {
    height: 112,
    overflowY: "hidden",
  });
  // Very long prompt caps at maxHeight and enables internal scrolling
  assert.deepEqual(computeAutoTextareaHeight(420, 38, fullMax), {
    height: fullMax,
    overflowY: "auto",
  });
});

test("NotesStudioPage and AskPane share synchronized --kn-content-width and edge handles", () => {
  const notesSrc = fs.readFileSync(
    path.resolve("src/v2/features/notes/NotesStudioPage.tsx"),
    "utf8",
  );
  const askSrc = fs.readFileSync(
    path.resolve("src/v2/features/workspace/AskPane.tsx"),
    "utf8",
  );

  assert.match(notesSrc, /<ContentWidthHandles/);
  assert.match(notesSrc, /var\(--kn-content-width/);

  assert.match(askSrc, /<ContentWidthHandles/);
  // Both AI response stream and bottom composer must consume the shared width variable
  const askWidthRefs = askSrc.match(/var\(--kn-content-width/g) ?? [];
  assert.ok(
    askWidthRefs.length >= 2,
    `Expected AskPane thread and composer to both bind --kn-content-width, found ${askWidthRefs.length}`,
  );
  assert.match(askSrc, /syncTextareaHeight/);
  assert.match(askSrc, /rows=\{1\}/);
});

test("ContentWidthHandles resolves host via child strip parentElement on mount before parent ref attaches", () => {
  const handlesSrc = fs.readFileSync(
    path.resolve("src/v2/components/desktop/ContentWidthHandles.tsx"),
    "utf8",
  );
  assert.match(handlesSrc, /leftStripRef\.current\?\.parentElement/);
  assert.match(handlesSrc, /resolveHost/);
});

test("DocumentPane integrates ContentWidthHandles and ImportDialog animates measured body height", () => {
  const docSrc = fs.readFileSync(
    path.resolve("src/v2/features/workspace/DocumentPane.tsx"),
    "utf8",
  );
  assert.match(docSrc, /<ContentWidthHandles/);
  assert.match(docSrc, /setStoredContentWidth/);
  assert.match(docSrc, /var\(--kn-content-width/);

  const importSrc = fs.readFileSync(
    path.resolve("src/v2/features/library/ImportDialog.tsx"),
    "utf8",
  );
  assert.match(importSrc, /ResizeObserver/);
  assert.match(importSrc, /setBodyMeasureEl/);
  assert.match(importSrc, /v2-tab-panel-enter/);
});

test("applyNoteTemplate populates blank notes and preserves existing body when appending", () => {
  const tpl = NOTE_TEMPLATE_PRESETS[0];
  const fresh = applyNoteTemplate("未命名笔记", "", tpl);
  assert.equal(fresh.title, tpl.suggestedTitle);
  assert.equal(fresh.body, tpl.body);

  const appended = applyNoteTemplate("已有标题", "已有正文内容", tpl);
  assert.equal(appended.title, "已有标题");
  assert.ok(appended.body.startsWith("已有正文内容\n\n---\n\n"));
  assert.ok(appended.body.endsWith(tpl.body));
});
