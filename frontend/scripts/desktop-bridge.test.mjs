import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, "..");
const repoRoot = path.resolve(frontendRoot, "..");

function read(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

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
  assert.match(hydratorSrc, /missingLocalNotes/);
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
