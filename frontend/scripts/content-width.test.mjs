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
  detectSlashCommandTrigger,
  filterSlashCommands,
  NOTE_TEMPLATE_PRESETS,
} from "../src/v2/features/notes/noteEditorPresets.ts";
import { findTextRanges } from "../src/v2/lib/inPageFind.ts";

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

test("detectSlashCommandTrigger detects / commands at line start or whitespace and ignores URLs", () => {
  assert.deepEqual(detectSlashCommandTrigger("/h2", 3), { start: 0, end: 3, query: "h2" });
  assert.deepEqual(detectSlashCommandTrigger("笔记 /todo", 8), { start: 3, end: 8, query: "todo" });
  assert.equal(detectSlashCommandTrigger("https://example.com", 19), null);
  assert.equal(detectSlashCommandTrigger("<div></div>", 9), null);

  const todoMatches = filterSlashCommands("待办");
  assert.ok(todoMatches.some((item) => item.id === "todo"));
  const tplMatches = filterSlashCommands("康奈尔");
  assert.ok(tplMatches.some((item) => item.id === "template:cornell"));
});

test("findTextRanges finds case-insensitive literal matches safely including regex metacharacters", () => {
  const ranges = findTextRanges("Alpha [1] beta alpha [1]", "[1]");
  assert.deepEqual(ranges, [
    { start: 6, end: 9 },
    { start: 21, end: 24 },
  ]);
  assert.equal(findTextRanges("Alpha beta ALPHA", "alpha").length, 2);
  assert.deepEqual(findTextRanges("hello", "   "), []);
});

test("streaming ask, edit-resend, thread-to-note, batch library actions, and Ctrl+F find bar are wired", () => {
  const askSrc = fs.readFileSync(path.resolve("src/v2/features/workspace/AskPane.tsx"), "utf8");
  const askStoreSrc = fs.readFileSync(path.resolve("src/v2/stores/askSessionStore.ts"), "utf8");
  assert.match(askStoreSrc, /partial_answer/);
  assert.match(askStoreSrc, /partial_reasoning/);
  assert.match(askSrc, /liveAnswer/);
  assert.match(askSrc, /liveReasoning/);
  assert.match(askSrc, /handleSaveThreadAsNote/);
  assert.match(askSrc, /editingTurnId/);

  const libSrc = fs.readFileSync(path.resolve("src/v2/features/library/LibraryPage.tsx"), "utf8");
  assert.match(libSrc, /batchUpdateCollectionSources/);
  assert.match(libSrc, /handleBatchArchiveSelected/);

  const headerSrc = fs.readFileSync(
    path.resolve("src/v2/components/desktop/DesktopPageHeader.tsx"),
    "utf8",
  );
  assert.match(headerSrc, /onTitleCommit/);

  const importSrc = fs.readFileSync(path.resolve("src/v2/features/library/ImportDialog.tsx"), "utf8");
  assert.match(importSrc, /IMPORT_PREFS_KEY/);

  const mdSrc = fs.readFileSync(
    path.resolve("src/v2/components/markdown/MarkdownView.tsx"),
    "utf8",
  );
  assert.match(mdSrc, /fetchWorkspaceAttachmentBlob/);
});

test("modelPresets includes OpenCode Go, Anthropic protocol, and local endpoint detection", async () => {
  const { MODEL_PRESETS, PROTOCOL_OPTIONS, isLocalEndpointUrl } = await import(
    "../src/v2/features/settings/modelPresets.ts"
  );
  const opencodeGo = MODEL_PRESETS.find((p) => p.id === "opencode-go");
  assert.ok(opencodeGo, "OpenCode Go preset must exist");
  assert.equal(opencodeGo.endpointUrl, "https://opencode.ai/zen/go/v1");
  assert.ok(
    PROTOCOL_OPTIONS.some((p) => p.value === "anthropic_compatible"),
    "Anthropic compatible protocol must be offered",
  );
  assert.equal(isLocalEndpointUrl("http://127.0.0.1:11434/v1"), true);
  assert.equal(isLocalEndpointUrl("http://192.168.1.20:11434/v1"), true);
  assert.equal(isLocalEndpointUrl("http://10.0.0.8:8000/v1"), true);
  assert.equal(isLocalEndpointUrl("https://opencode.ai/zen/go/v1"), false);
  assert.equal(isLocalEndpointUrl("http://8.8.8.8/v1"), false);

  const settingsSrc = fs.readFileSync(
    path.resolve("src/v2/features/settings/SettingsPage.tsx"),
    "utf8",
  );
  assert.match(settingsSrc, /handleSaveStorageDir/);
  assert.match(settingsSrc, /handleFetchModels/);
  assert.match(settingsSrc, /handleTestConnection/);

  const docSrc = fs.readFileSync(
    path.resolve("src/v2/features/workspace/DocumentPane.tsx"),
    "utf8",
  );
  assert.match(docSrc, /handleReparseVersion/);
  assert.match(docSrc, /reparseSourceVersion/);
});
