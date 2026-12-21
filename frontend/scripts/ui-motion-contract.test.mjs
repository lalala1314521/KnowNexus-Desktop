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

function readV2(relPath) {
  return fs.readFileSync(path.join(FRONTEND_ROOT, "src/v2", relPath), "utf8");
}

test("globals.css and motion.css enforce physical motion tokens and reduced-motion degradation", () => {
  const globals = readV2("styles/globals.css");
  const motion = readV2("styles/motion.css");

  assert.match(globals, /@import\s+"\.\/tokens\.css"/);
  assert.match(globals, /@import\s+"\.\/materials\.css"/);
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
    ".v2-tab-panel-enter",
    ".v2-context-menu",
    'data-side="top"',
    'data-side="bottom"',
    'data-side="left"',
    'data-side="right"',
    'data-state="closed"',
  ]) {
    assert.ok(motion.includes(token), `motion.css must define ${token}`);
  }

  // [data-side] rules must be scoped strictly to overlay primitives so unrelated nodes are never affected
  assert.match(
    motion,
    /:is\(\.v2-popover-content,\s*\.v2-tooltip-content,\s*\.v2-sheet-content\)\[data-side="top"\]/,
  );
  assert.doesNotMatch(motion, /^\s*\[data-side="/m);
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
    assert.doesNotMatch(
      src,
      /paddingRight:\s*isTauriDesktop\(\)/,
      `${rel} should use CSS safe-area variables instead of hardcoded window-control insets`,
    );
  }
});

test("Tahoe 26 Slice 1: @layer components isolation, unified tokens, and zero !important / parallel --kn-lg-* wars", () => {
  const tokens = readV2("styles/tokens.css");
  const materials = readV2("styles/materials.css");
  const opticsCss = readV2("components/tactile/optics/liquid-optics-v2.css");
  const tactileCss = readV2("components/tactile/tactile-optical.css");

  // Single source of truth tokens & exact WCAG AA muted ink values
  for (const requiredToken of [
    "--r-shell: 22px",
    "--r-panel: 16px",
    "--r-control: 12px",
    "--r-item: 8px",
    "--r-pill: 9999px",
    "--ink-muted: #5c667a",
    "--ink-muted: #8892a8",
    "--z-popover:",
    "--glass-bg:",
    "--glass-rim:",
  ]) {
    assert.ok(tokens.includes(requiredToken), `tokens.css must define ${requiredToken}`);
  }

  // Materials strictly inside @layer components so Tailwind @layer utilities (`fixed`/`absolute`) win
  assert.match(materials, /@layer\s+components\s*\{/);
  for (const cls of [
    ".v2-glass-bar",
    ".v2-glass-surface",
    ".v2-glass-island",
    ".v2-tahoe-sidebar",
    ".v2-tahoe-nav-pill",
    ".v2-tahoe-canvas",
    ".v2-paper-card",
    ".v2-section-group",
    ".v2-toolbar-group",
    ".v2-btn-primary",
  ]) {
    assert.ok(materials.includes(cls), `materials.css must define ${cls} inside @layer components`);
  }

  // Zero parallel --kn-lg-* definitions, zero !important, zero cross-boundary board overrides
  assert.doesNotMatch(opticsCss, /--kn-lg-(fill|fill-strong|rim|bevel|shadow|track)\b/);
  assert.doesNotMatch(opticsCss, /!important/);
  assert.doesNotMatch(opticsCss, /\.v2-board-dock\b/);
  assert.doesNotMatch(opticsCss, /transition:\s*filter/);
  assert.doesNotMatch(opticsCss, /\.kn-folder-card\b/);
  assert.doesNotMatch(tactileCss, /!important/);
  assert.match(tactileCss, /knSpringRingFill\s+620ms/);

  // Nested glass backoff for AnimatedTabs inside glass containers
  assert.match(opticsCss, /\[data-glass-container="true"\][^{]*\.kn-seg-track/);
});

test("Tahoe 26 Slice 1: LiquidGlassDock, LiquidTeardropMenu, Tabs, Switch, and optical primitives stability contracts", () => {
  const dockSrc = readV2("components/tactile/LiquidGlassDock.tsx");
  const teardropSrc = readV2("components/tactile/optics/LiquidTeardropMenu.tsx");
  const sliderSrc = readV2("components/tactile/optics/LiquidOpticalSlider.tsx");
  const capsuleSrc = readV2("components/tactile/optics/LiquidOpticalSearchCapsule.tsx");
  const spineSrc = readV2("components/tactile/FrostedPageSpine.tsx");
  const tabsSrc = readV2("components/ui/Tabs.tsx");
  const switchSrc = readV2("components/ui/Switch.tsx");
  const buttonSrc = readV2("components/ui/Button.tsx");

  // LiquidGlassDock: main engine effect uses boolean structural flags, not inline object props or resolvedTheme
  assert.match(dockSrc, /\}, \[useRealOptics, filterId, hasCompanion, hasBud\]\);/);
  assert.doesNotMatch(dockSrc, /!backdrop-blur-none|!bg-transparent|!shadow-none/);
  assert.match(dockSrc, /kn-liquid-pill--optical/);
  assert.match(dockSrc, /<OpticalFilterSvg\b/);

  // LiquidTeardropMenu: pure React reactive sub-panel (zero innerHTML / createElement)
  assert.doesNotMatch(teardropSrc, /\.innerHTML\b/);
  assert.doesNotMatch(teardropSrc, /document\.createElement\b/);
  assert.match(teardropSrc, /subscribeOpticalTuning/);
  assert.match(teardropSrc, /prefersReducedMotionNow/);
  assert.match(teardropSrc, /align\?:\s*"right"\s*\|\s*"left"/);
  assert.match(teardropSrc, /<OpticalFilterSvg\b/);

  // Tabs & Switch & Slider: pointer-capture recovery & zero 40ms click race
  assert.match(tabsSrc, /onLostPointerCapture=/);
  assert.match(tabsSrc, /subscribeOpticalTuning/);
  assert.match(tabsSrc, /<OpticalFilterSvg\b/);

  assert.match(switchSrc, /onLostPointerCapture=/);
  assert.doesNotMatch(switchSrc, /setTimeout\([\s\S]{0,80}40\)/);

  assert.match(sliderSrc, /lostpointercapture/);
  assert.match(sliderSrc, /subscribeOpticalTuning/);
  assert.match(sliderSrc, /<OpticalFilterSvg\b/);

  // Search capsule: zero negative margin dark halo hacks
  assert.doesNotMatch(capsuleSrc, /-mx-4\s+-my-3\.5/);
  assert.match(capsuleSrc, /shadowOpacity:\s*0/);
  assert.match(capsuleSrc, /<OpticalFilterSvg\b/);

  // FrostedPageSpine: rAF DOM transform updates, zero setHoverRatio React state thrash
  assert.doesNotMatch(spineSrc, /setHoverRatio/);
  assert.match(spineSrc, /requestAnimationFrame/);

  // Button stays lean without pulling lazy optical assets into entry bundle
  assert.doesNotMatch(buttonSrc, /liquid-optics-v2|liquidOpticsEngine/);

  // Floating glass containers mark data-glass-container="true" for automatic nested-glass backoff
  for (const overlay of [
    "components/ui/Popover.tsx",
    "components/ui/DropdownMenu.tsx",
    "components/ui/Dialog.tsx",
    "components/ui/Sheet.tsx",
    "components/ui/Select.tsx",
  ]) {
    assert.match(
      readV2(overlay),
      /data-glass-container="true"/,
      `${overlay} must mark data-glass-container="true" for nested glass backoff`,
    );
  }
});
