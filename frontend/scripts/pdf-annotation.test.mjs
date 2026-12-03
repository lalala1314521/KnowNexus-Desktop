import assert from "node:assert/strict";
import test from "node:test";
import {
  clientRectsToCanonicalNormRects,
  normalizeRotation,
  rotateNormRectForDisplay,
  unrotateNormRectFromDisplay,
} from "../src/v2/lib/pdfAnnotationUtils.ts";

test("rotateNormRectForDisplay and unrotateNormRectFromDisplay round-trip across all rotations", () => {
  const original = { x: 0.12, y: 0.25, w: 0.4, h: 0.08 };
  for (const rot of [0, 90, 180, 270]) {
    const displayed = rotateNormRectForDisplay(original, rot);
    const restored = unrotateNormRectFromDisplay(displayed, rot);
    assert.ok(Math.abs(restored.x - original.x) < 1e-5, `x mismatch at rot=${rot}`);
    assert.ok(Math.abs(restored.y - original.y) < 1e-5, `y mismatch at rot=${rot}`);
    assert.ok(Math.abs(restored.w - original.w) < 1e-5, `w mismatch at rot=${rot}`);
    assert.ok(Math.abs(restored.h - original.h) < 1e-5, `h mismatch at rot=${rot}`);
  }
});

test("clientRectsToCanonicalNormRects clamps bounds and skips tiny artifacts", () => {
  const pageBox = { left: 100, top: 200, width: 500, height: 800 };
  const rects = clientRectsToCanonicalNormRects(
    [
      { left: 150, top: 280, width: 250, height: 40 },
      { left: 100, top: 200, width: 1, height: 1 }, // ignored noise
      { left: 90, top: 190, width: 600, height: 900 }, // clamped to [0, 1]
    ],
    pageBox,
    0,
  );
  assert.equal(rects.length, 2);
  assert.deepEqual(rects[0], { x: 0.1, y: 0.1, w: 0.5, h: 0.05 });
  assert.deepEqual(rects[1], { x: 0, y: 0, w: 1, h: 1 });
});

test("normalizeRotation snaps arbitrary angles cleanly", () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(360), 0);
  assert.equal(normalizeRotation(-90), 270);
});
