import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_ROOT = path.resolve(import.meta.dirname, "..");

function walkTsxFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsxFiles(full));
    else if (entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

test("globals.css and motion.css enforce physical motion tokens and reduced-motion degradation", () => {
  const globals = fs.readFileSync(path.join(FRONTEND_ROOT, "src/v2/styles/globals.css"), "utf8");
  const motion = fs.readFileSync(path.join(FRONTEND_ROOT, "src/v2/styles/motion.css"), "utf8");

  assert.match(globals, /@import\s+"\.\/motion\.css"/);
  assert.match(globals, /prefers-reduced-motion:\s*reduce/);
  assert.match(globals, /data-reduced-motion="true"/);
  assert.match(globals, /--win-controls-inset-left/);
  assert.match(globals, /--win-controls-inset-right/);

  for (const token of [
    "--ease-out-crisp",
    ".v2-pressable",
    ".v2-dialog-overlay",
    ".v2-dialog-content",
    ".v2-popover-content",
    ".v2-tooltip-content",
    ".v2-sheet-overlay",
    ".v2-sheet-content",
    ".v2-tab-panel",
    ".v2-context-menu",
    'data-side="top"',
    'data-side="bottom"',
    'data-side="left"',
    'data-side="right"',
    'data-state="closed"',
  ]) {
    assert.ok(motion.includes(token), `motion.css must define ${token}`);
  }
});

test("Radix UI primitive wrappers exist without heavy runtime motion bloat", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(FRONTEND_ROOT, "package.json"), "utf8"));
  const deps = pkg.dependencies ?? {};
  for (const required of [
    "@radix-ui/react-dialog",
    "@radix-ui/react-dropdown-menu",
    "@radix-ui/react-popover",
    "@radix-ui/react-select",
    "@radix-ui/react-tabs",
    "@radix-ui/react-tooltip",
    "@radix-ui/react-switch",
  ]) {
    assert.ok(deps[required], `package.json should keep ${required}`);
  }
  assert.equal(deps["framer-motion"], undefined, "framer-motion must not bloat entry JS budget");
  assert.equal(deps["motion"], undefined, "heavy runtime motion library must not bloat entry JS budget");

  for (const wrapper of ["Tabs.tsx", "Sheet.tsx", "Tooltip.tsx", "Popover.tsx", "Select.tsx"]) {
    assert.ok(
      fs.existsSync(path.join(FRONTEND_ROOT, "src/v2/components/ui", wrapper)),
      `UI primitive wrapper ${wrapper} must exist`,
    );
  }
  assert.ok(fs.existsSync(path.join(FRONTEND_ROOT, "src/v2/lib/motion.ts")), "lib/motion.ts must exist");
});

test("business feature pages contain zero raw native <select> elements or hardcoded window-control offsets", () => {
  const featureFiles = walkTsxFiles(path.join(FRONTEND_ROOT, "src/v2/features"));
  assert.ok(featureFiles.length >= 15, "expected feature TSX files");
  for (const file of featureFiles) {
    const src = fs.readFileSync(file, "utf8");
    const rel = path.relative(FRONTEND_ROOT, file);
    assert.doesNotMatch(src, /<select\b/, `${rel} should use CompactSelect instead of raw <select>`);
    assert.doesNotMatch(src, /paddingRight:\s*isTauriDesktop\(\)/, `${rel} should use CSS safe-area variables instead of hardcoded window-control insets`);
  }
});
