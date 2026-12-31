import assert from "node:assert/strict";
import test from "node:test";
import {
  clientRectsToCanonicalNormRects,
  codePointToUtf16Index,
  effectivePageRotation,
  mergeLineNormRects,
  normalizeRotation,
  pdfRunEdge,
  resolvePdfFocus,
  rotateNormRectForDisplay,
  sliceByCodePoints,
  unrotateNormRectFromDisplay,
  utf16IndexToCodePoint,
  utf16RangeToCodePointRange,
} from "../src/v2/lib/pdfAnnotationUtils.ts";

test("run edges are stable under rotation without snapping interior word selections", () => {
  const box = { left: 30, top: 10, width: 120, height: 80 };
  assert.equal(pdfRunEdge(box, { x: 149, y: 20 }, 0), "end");
  assert.equal(pdfRunEdge(box, { x: 149, y: 20 }, 180), "start");
  assert.equal(pdfRunEdge(box, { x: 32, y: 11 }, 90), "start");
  assert.equal(pdfRunEdge(box, { x: 32, y: 11 }, 270), "end");
  assert.equal(pdfRunEdge(box, { x: 147, y: 20 }, 0), null);
  assert.equal(pdfRunEdge(box, { x: 151, y: 20 }, 0), null);
});

function versionWithLines(parsed_content, ...pages) {
  return {
    id: "v1", parsed_content,
    structure: { layout: { version_id: "v1", original: { status: "matched",
      pages: pages.map((lines, i) => ({ page: i + 1, lines })) } } },
  };
}

test("PDF focus uses page, column and Unicode offsets for repeated text", () => {
  const text = "重复𠀀";
  const first = { start: 1, end: 4, text, rect: [0.1, 0.2, 0.2, 0.04] };
  const second = { start: 5, end: 8, text, rect: [0.6, 0.2, 0.2, 0.04] };
  const version = versionWithLines("🙂重复𠀀\n重复𠀀\n重复𠀀", [first, second], [{ ...second, start: 9, end: 12 }]);
  const seg = { page: 1, text, rects: [{ x: 0.6, y: 0.2, w: 0.2, h: 0.04 }] };
  assert.deepEqual(resolvePdfFocus(version, [seg]), { start: 5, quote: text });
  assert.deepEqual(resolvePdfFocus(version, [{ ...seg, page: 2 }]), { start: 9, quote: text });
  assert.equal(resolvePdfFocus(version, [{ ...seg, page: 3 }]), null);
  assert.equal(resolvePdfFocus({ ...version, id: "v2" }, [seg]), null);
  version.structure.layout.original.status = "text_mismatch";
  assert.equal(resolvePdfFocus(version, [seg]), null);
});

test("PDF focus requires glyph evidence to distinguish repetitions on one line", () => {
  const line = { start: 0, end: 3, text: "字 字", rect: [0.1, 0.1, 0.3, 0.1] };
  const version = versionWithLines("字 字", [line]);
  const seg = { page: 1, text: "字", rects: [{ x: 0.3, y: 0.1, w: 0.1, h: 0.1 }] };
  assert.equal(resolvePdfFocus(version, [seg]), null);
  line.glyphs = [[0.1, 0.1, 0.1, 0.1], null, [0.3, 0.1, 0.1, 0.1]];
  assert.deepEqual(resolvePdfFocus(version, [seg]), { start: 2, quote: "字" });
  assert.equal(resolvePdfFocus(version, [{ ...seg, rects: [{ x: 0, y: 0, w: 1, h: 1 }] }]), null);
});

test("PDF focus restores saved whitespace and page separators, never omitted labels", () => {
  const rect = [0, 0, 1, 1];
  const quote = "a\r\nb\n\n## 第 2 页\n\nc";
  const one = [{ start: 0, end: 1, text: "a", rect }, { start: 3, end: 4, text: "b", rect }];
  const two = [{ start: quote.length - 1, end: quote.length, text: "c", rect }];
  const v = versionWithLines(quote, one, two);
  const rects = [{ x: 0, y: 0, w: 1, h: 1 }];
  const seg = [{ page: 1, text: "a b", rects }, { page: 2, text: "c", rects }];
  assert.deepEqual(resolvePdfFocus(v, seg), { start: 0, quote });
  assert.equal(resolvePdfFocus({ ...v, parsed_content: quote.replace("\r\n", "图名") }, seg), null);
  assert.equal(resolvePdfFocus(v, [{ ...seg[0], text: "a" }, seg[1]]), null);
});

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

test("effectivePageRotation combines built-in PDF /Rotate with manual viewer rotation cleanly", () => {
  const canonical = { x: 0.18, y: 0.32, w: 0.28, h: 0.06 };
  for (const pageRotate of [0, 90, 180, 270]) {
    for (const userRot of [0, 90, 180, 270]) {
      const effective = effectivePageRotation(pageRotate, userRot);
      assert.equal(effective, normalizeRotation(pageRotate + userRot));
      const shown = rotateNormRectForDisplay(canonical, effective);
      const back = unrotateNormRectFromDisplay(shown, effective);
      assert.ok(Math.abs(back.x - canonical.x) < 1e-5);
      assert.ok(Math.abs(back.y - canonical.y) < 1e-5);
      assert.ok(Math.abs(back.w - canonical.w) < 1e-5);
      assert.ok(Math.abs(back.h - canonical.h) < 1e-5);
    }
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

test("mergeLineNormRects merges adjacent fragments on one line without bridging column gutters", () => {
  const merged = mergeLineNormRects([
    { x: 0.08, y: 0.2, w: 0.06, h: 0.018 },
    { x: 0.145, y: 0.201, w: 0.09, h: 0.018 },
    // Same Y, far across column gutter
    { x: 0.55, y: 0.2, w: 0.2, h: 0.018 },
    // Next line in left column
    { x: 0.08, y: 0.24, w: 0.22, h: 0.018 },
  ]);
  assert.equal(merged.length, 3);
  assert.ok(Math.abs(merged[0].x - 0.08) < 1e-5);
  assert.ok(Math.abs(merged[0].w - 0.155) < 1e-5);
  assert.ok(Math.abs(merged[1].x - 0.55) < 1e-5);
  assert.ok(Math.abs(merged[2].y - 0.24) < 1e-5);
});

test("UTF-16 and Unicode code-point offset conversions handle emoji, CJK Ext-B, and combining marks", () => {
  // 'A' (1), '😀' (2 UTF-16, 1 CP), '中' (1), '𠀀' (2 UTF-16, 1 CP), 'e\u0301' (2 UTF-16, 2 CPs), '\r\n' (2)
  const sample = "A😀中𠀀e\u0301\r\n尾";
  const target = "中𠀀e\u0301";
  const startUtf16 = sample.indexOf(target);
  const endUtf16 = startUtf16 + target.length;

  assert.equal(startUtf16, 3); // A(1) + 😀(2)
  assert.equal(utf16IndexToCodePoint(sample, startUtf16), 2); // A(1) + 😀(1)
  const cpRange = utf16RangeToCodePointRange(sample, startUtf16, endUtf16);
  assert.deepEqual(cpRange, { start: 2, end: 6 }); // 中(1) + 𠀀(1) + e(1) + \u0301(1)
  assert.equal(sliceByCodePoints(sample, cpRange.start, cpRange.end), target);
  assert.equal(codePointToUtf16Index(sample, cpRange.start), startUtf16);
  assert.equal(codePointToUtf16Index(sample, cpRange.end), endUtf16);
});

test("normalizeRotation snaps arbitrary angles cleanly", () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(360), 0);
  assert.equal(normalizeRotation(-90), 270);
});
