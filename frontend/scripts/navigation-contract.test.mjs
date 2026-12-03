import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveInitialRoute, shouldPersistLastRoute } from "../src/v2/lib/lastRoute.ts";
import {
  buildKnowledgeHref,
  normalizeLegacyLocation,
  readKnowledgeFocusParam,
  readKnowledgeViewParam,
  resolveSafeBackTarget,
} from "../src/v2/lib/navigation.ts";
import { searchItemHref, sourceLocatorHref } from "../src/v2/features/search/searchUtils.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "../..");

test("resolveInitialRoute and shouldPersistLastRoute isolate detached windows and removed routes", () => {
  assert.equal(resolveInitialRoute("/sources", ""), "/sources");
  assert.equal(resolveInitialRoute("/notes?id=n1", "#/"), "/notes?id=n1");
  assert.equal(resolveInitialRoute("/knowledge?graph=g1&focus=n2", "#"), "/knowledge?graph=g1&focus=n2");
  assert.equal(resolveInitialRoute("/quick-capture", ""), null);
  assert.equal(resolveInitialRoute("/materials", ""), null);
  assert.equal(resolveInitialRoute("/review", ""), null);
  assert.equal(resolveInitialRoute("/sources", "#/galaxy?concept=c1"), null);
  assert.equal(resolveInitialRoute("//evil.example", ""), null);

  assert.equal(shouldPersistLastRoute("/sources?space=s1", false), true);
  assert.equal(shouldPersistLastRoute("/sources?space=s1", true), false);
  assert.equal(shouldPersistLastRoute("/quick-capture", false), false);
  assert.equal(shouldPersistLastRoute("/materials", false), false);
  assert.equal(shouldPersistLastRoute("/review", false), false);
});

test("navigation.ts normalizes legacy routes and builds canonical knowledge URLs", () => {
  assert.equal(buildKnowledgeHref({ graph: "g1" }), "/knowledge?graph=g1");
  assert.equal(buildKnowledgeHref({ graph: "g1", focus: "n1", view: "graph" }), "/knowledge?graph=g1&focus=n1");
  assert.equal(buildKnowledgeHref({ graph: "g1", focus: "n1", view: "outline" }), "/knowledge?graph=g1&focus=n1&view=outline");

  assert.equal(readKnowledgeFocusParam(new URLSearchParams("focus=n1&node=n2")), "n1");
  assert.equal(readKnowledgeFocusParam(new URLSearchParams("node=n2")), "n2");
  assert.equal(readKnowledgeFocusParam(new URLSearchParams("")), null);

  assert.equal(readKnowledgeViewParam(new URLSearchParams("view=outline")), "outline");
  assert.equal(readKnowledgeViewParam(new URLSearchParams("view=graph")), "graph");
  assert.equal(readKnowledgeViewParam(new URLSearchParams("")), "graph");

  assert.equal(normalizeLegacyLocation("/sources", "?space=notes"), "/notes");
  assert.equal(normalizeLegacyLocation("/knowledge", "?graph=g1&node=n2"), "/knowledge?graph=g1&focus=n2");
  assert.equal(normalizeLegacyLocation("/knowledge", "?graph=g1&focus=n2"), null);
  assert.equal(normalizeLegacyLocation("/sources", "?space=custom"), null);

  assert.equal(resolveSafeBackTarget(3, "/sources"), "back");
  assert.equal(resolveSafeBackTarget(0, "/sources"), "/sources");
});

test("searchItemHref and sourceLocatorHref build canonical deep-link routes for all 5 entity types", () => {
  assert.equal(
    sourceLocatorHref("src-1", { version_id: "ver-2", start: 10, end: 42, text: "" }),
    "/sources/src-1?version_id=ver-2&start=10&end=42",
  );
  assert.equal(
    searchItemHref("note", { id: "note-1", title: "n", score: 1, snippets: [] }),
    "/notes?id=note-1",
  );
  assert.equal(
    searchItemHref("graph", { id: "graph-1", title: "g", score: 1, snippets: [] }),
    "/knowledge?graph=graph-1",
  );
  assert.equal(
    searchItemHref("space", { id: "space-1", title: "s", score: 1, snippets: [] }),
    "/sources?space=space-1",
  );
});

test("V2App defines all core desktop workspace routes without removed review route", () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, "frontend/src/v2/app/V2App.tsx"), "utf8");
  for (const routePath of [
    "/quick-capture",
    "/",
    "/search",
    "/sources",
    "/notes",
    "/sources/:sourceId",
    "/ask",
    "/knowledge",
    "/galaxy",
    "/report",
    "/settings",
    "/trash",
  ]) {
    assert.ok(
      src.includes(`path="${routePath}"`),
      `V2App.tsx must register route ${routePath}`,
    );
  }
  assert.doesNotMatch(src, /path="\/review"/, "removed /review route must stay absent");
});
