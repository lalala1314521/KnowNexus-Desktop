import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const COMMANDS_PATH = path.resolve(import.meta.dirname, "../src/v2/app/commands.ts");
const MENU_RS_PATH = path.resolve(import.meta.dirname, "../../src-tauri/src/menu.rs");

function extractCommandIdUnion(source) {
  const unionMatch = source.match(/export type CommandId\s*=([\s\S]*?);/);
  assert.ok(unionMatch, "CommandId union type must exist in commands.ts");
  return [...unionMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

function extractCommandSpecs(source) {
  const specsBlockMatch = source.match(/const COMMAND_SPECS:\s*CommandSpec\[\]\s*=\s*\[([\s\S]*?)\n\];/);
  assert.ok(specsBlockMatch, "COMMAND_SPECS block must exist in commands.ts");
  const block = specsBlockMatch[1];

  const ids = [];
  for (const m of block.matchAll(/\bid:\s*"([^"]+)"/g)) {
    ids.push(m[1]);
  }
  const navEntries = [];
  for (const m of block.matchAll(
    /navigationCommand\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"(?:\s*,\s*"([^"]+)")?\s*\)/g,
  )) {
    ids.push(m[1]);
    navEntries.push({
      id: m[1],
      label: m[2],
      route: m[3],
      chord: m[4] ? m[4].toLowerCase() : null,
    });
  }

  const accelerators = [];
  for (const m of block.matchAll(/\baccelerator:\s*"([^"]+)"/g)) {
    accelerators.push(m[1].toLowerCase());
  }

  const chords = navEntries.map((entry) => entry.chord).filter(Boolean);

  return { ids, accelerators, chords, navEntries };
}

function extractRustMenuIds(source) {
  const constMap = new Map();
  for (const m of source.matchAll(/pub const (COMMAND_[A-Z0-9_]+):\s*&str\s*=\s*"([^"]+)"/g)) {
    constMap.set(m[1], m[2]);
  }
  const blockMatch = source.match(/pub const MENU_COMMAND_IDS:\s*&\[&str\]\s*=\s*&\[([\s\S]*?)\];/);
  assert.ok(blockMatch, "MENU_COMMAND_IDS must exist in src-tauri/src/menu.rs");

  const ids = [];
  for (const rawLine of blockMatch[1].split("\n")) {
    const line = rawLine.trim().replace(/,$/, "");
    if (!line || line.startsWith("//")) continue;
    const strMatch = line.match(/^"([^"]+)"$/);
    if (strMatch) {
      ids.push(strMatch[1]);
    } else if (constMap.has(line)) {
      ids.push(constMap.get(line));
    }
  }

  const goItemsMatch = source.match(/pub\(super\) const GO_ITEMS:\s*&\[MenuItemSpec\]\s*=\s*&\[([\s\S]*?)\n\s*\];/);
  assert.ok(goItemsMatch, "GO_ITEMS must exist in src-tauri/src/menu.rs");
  const goIds = [];
  for (const m of goItemsMatch[1].matchAll(/\bid:\s*(?:"([^"]+)"|(COMMAND_[A-Z0-9_]+))/g)) {
    goIds.push(m[1] ?? constMap.get(m[2]));
  }

  return { ids, constMap, goIds };
}

test("commands.ts defines unique command IDs, accelerators, chords, and exports catalog helpers", () => {
  const src = fs.readFileSync(COMMANDS_PATH, "utf8");
  const unionIds = extractCommandIdUnion(src);
  const { ids, accelerators, chords, navEntries } = extractCommandSpecs(src);

  assert.ok(ids.length >= 21, `expected >= 21 commands, got ${ids.length}`);
  assert.equal(new Set(ids).size, ids.length, "command IDs must be unique");
  assert.deepEqual(
    [...new Set(unionIds)].sort(),
    [...new Set(ids)].sort(),
    "CommandId union and COMMAND_SPECS IDs must match 100%",
  );
  assert.equal(new Set(accelerators).size, accelerators.length, "accelerators must not conflict");
  assert.equal(new Set(chords).size, chords.length, "g-chord keys must not conflict");
  assert.doesNotMatch(src, /后续版本接入/, "menu commands should no longer use placeholder notices");

  const navSearch = navEntries.find((entry) => entry.id === "nav.search");
  assert.deepEqual(
    navSearch,
    { id: "nav.search", label: "全文检索", route: "/search", chord: "f" },
    "nav.search must be registered with route /search and chord g f",
  );

  assert.match(src, /export type CommandSpec\b/, "CommandSpec type must be exported");
  assert.match(
    src,
    /export function getNavigationCommands\(\):\s*readonly CommandSpec\[\]/,
    "getNavigationCommands helper must be exported with expected signature",
  );
  assert.match(
    src,
    /export function getCommandById\(id:\s*CommandId\):\s*CommandSpec \| undefined/,
    "getCommandById helper must be exported with expected signature",
  );
});

test("commands.ts and src-tauri/src/menu.rs share the exact same command ID set", () => {
  const tsSrc = fs.readFileSync(COMMANDS_PATH, "utf8");
  const rsSrc = fs.readFileSync(MENU_RS_PATH, "utf8");

  const { ids: rawTsIds, navEntries } = extractCommandSpecs(tsSrc);
  const { ids: rawRsIds, constMap, goIds } = extractRustMenuIds(rsSrc);

  assert.equal(constMap.get("COMMAND_NAV_SEARCH"), "nav.search", "COMMAND_NAV_SEARCH must equal nav.search");

  const tsIds = [...new Set(rawTsIds)].sort();
  const rsIds = [...new Set(rawRsIds)].sort();
  assert.equal(rawRsIds.length, rsIds.length, "menu.rs MENU_COMMAND_IDS must not contain duplicates");
  assert.deepEqual(tsIds, rsIds, "menu.rs MENU_COMMAND_IDS and commands.ts COMMAND_SPECS must stay identical");

  const tsNavIds = navEntries.map((entry) => entry.id).sort();
  assert.deepEqual(
    [...new Set(goIds)].sort(),
    tsNavIds,
    "menu.rs GO_ITEMS must strictly match navigation commands in commands.ts",
  );
});
