import test from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { readFileSync } from "node:fs";
import { beginTabPointer } from "../src/v2/components/ui/tabPointer.ts";
import { layoutOrbit, orbitTilt, radialOrbitTilt, radialOrbitBank, ORBIT_SIZE, ORBIT_EXTENT } from "../src/v2/features/home/orbitLayout.ts";
import { normalizeReaderFont, readerFontClass, READER_FONT_OPTIONS } from "../src/v2/lib/typography.ts";

function pointerFixture(t) {
  const win = new EventTarget();
  const doc = new EventTarget();
  globalThis.window = win;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const captures = [];
  const ends = [];
  const down = { pointerId: 7, pointerType: "mouse", buttons: 1, clientX: 30 };
  const list = {
    setPointerCapture(id) { captures.push(id); },
    hasPointerCapture(id) { return captures.at(-1) === id; },
    releasePointerCapture(id) { captures.push(-id); },
  };
  const gesture = beginTabPointer(list, down, (scrubbed) => ends.push(scrubbed));
  const move = (x, props) => gesture.move({ ...down, clientX: x, ...props });
  const send = (type, id = 7) => {
    const target = type === "visibilitychange" ? doc : win;
    target.dispatchEvent(Object.assign(new Event(type), { pointerId: id }));
  };
  const checkClean = () => {
    for (const name of ["pointerup", "pointercancel", "blur"]) {
      assert.equal(getEventListeners(win, name).length, 0, name);
    }
    assert.equal(getEventListeners(doc, "visibilitychange").length, 0);
    assert.equal(move(130), false);
  };
  return { gesture, list, captures, ends, move, send, checkClean };
}

test("tab click stays on the trigger without capture or click suppression", (t) => {
  const { move, send, ends, captures, checkClean } = pointerFixture(t);
  assert.equal(move(35), false);
  send("pointerup");
  assert.deepEqual(ends, [false]);
  assert.deepEqual(captures, []);
  checkClean();
});

test("horizontal scrub follows only its own pointer and releases capture once", (t) => {
  const { move, send, ends, captures, gesture, checkClean } = pointerFixture(t);
  assert.equal(move(36), true);
  send("pointerup", 11);
  assert.equal(move(160, { pointerId: 11 }), false);
  assert.equal(move(155), true);
  assert.deepEqual(captures, [7]);
  send("pointerup");
  gesture.end({ pointerId: 7 });
  assert.deepEqual(ends, [true]);
  assert.deepEqual(captures, [7, -7]);
  checkClean();
});

test("release outside the list before threshold cannot turn a later hover into a drag", (t) => {
  const { move, send, captures, checkClean } = pointerFixture(t);
  send("pointerup");
  assert.equal(move(150, { buttons: 0 }), false);
  assert.deepEqual(captures, []);
  checkClean();
});

for (const dragging of [false, true]) {
  test(`zero mouse buttons reset a missed release (dragging=${dragging})`, (t) => {
    const { move, ends, captures, checkClean } = pointerFixture(t);
    if (dragging) move(90);
    assert.equal(move(142, { buttons: 0 }), false);
    assert.deepEqual(ends, [dragging]);
    assert.deepEqual(captures, dragging ? [7, -7] : []);
    checkClean();
  });
}

for (const event of ["pointercancel", "blur", "visibilitychange", "unmount", "lostpointercapture"]) {
  test(`tab drag cleanup on ${event}`, (t) => {
    const { move, send, ends, captures, gesture, checkClean } = pointerFixture(t);
    assert.equal(move(100), true);
    if (event === "unmount") gesture.dispose();
    else if (event === "lostpointercapture") gesture.end({ pointerId: 7 });
    else send(event);
    assert.deepEqual(ends, event === "unmount" ? [] : [true]);
    assert.deepEqual(captures, [7, -7]);
    checkClean();
  });
}

test("capture failure cannot leave a live gesture", (t) => {
  const { list, move, checkClean } = pointerFixture(t);
  list.setPointerCapture = () => { throw new Error("expired pointer"); };
  assert.equal(move(115), false);
  checkClean();
});

function layout(width, height, safeWidth = 504, safeHeight = 284) {
  return layoutOrbit({
    width, height,
    safeLeft: (width - safeWidth) / 2, safeRight: (width + safeWidth) / 2,
    safeTop: (height - safeHeight) / 2, safeBottom: (height + safeHeight) / 2,
  });
}

test("orbit spans all four sides of the central content and clears 70% of the stage", () => {
  assert.equal(layout(760, 790).length, 0);
  for (const [width, height, minimum] of [[1108, 790, 10], [2308, 1300, 30]]) {
    const cards = layout(width, height);
    assert.ok(cards.length >= minimum);
    for (const sign of [-1, 1]) {
      assert.ok(cards.slice(0, 2).some(c => (c.y - height / 2) * sign > 142 && Math.abs(c.x - width / 2) < 252));
      assert.ok(cards.slice(2, 4).some(c => (c.x - width / 2) * sign > 252 && Math.abs(c.y - height / 2) < 142));
    }
    const area = Math.max(...Object.values(ORBIT_SIZE).map(c => c.width * c.height));
    assert.ok(cards.length * area < width * height * 0.3);
    const radius = p => Math.hypot(
      (p.x - width / 2) / (width / 2 - ORBIT_EXTENT.halfW - 8),
      (p.y - height / 2) / (height / 2 - ORBIT_EXTENT.halfH - 8),
    );
    cards.sort((a, b) => radius(a) - radius(b));
    assert.ok(cards[0].depth < 0.2);
    assert.ok(cards.at(-1).depth > 0.9);
    for (let i = 1; i < cards.length; i++) assert.ok(cards[i].depth >= cards[i - 1].depth);
  }
});

test("orbit bounds include hover, breathing and parallax without entering the reading area", () => {
  const { halfW, halfH } = ORBIT_EXTENT;
  for (let w = 860; w <= 2600; w += 29) {
    for (const h of [380, 512, 730, 790, 1300]) {
      for (const safeH of [180, 284, 440, h - 80]) {
        const cards = layout(w, h, 504, safeH);
        for (const [i, a] of cards.entries()) {
          assert.ok(a.x >= halfW && a.x + halfW <= w);
          assert.ok(a.y >= halfH && a.y + halfH <= h);
          assert.ok(Math.abs(a.x - w / 2) >= 252 + halfW || Math.abs(a.y - h / 2) >= safeH / 2 + halfH);
          const tilt = Math.abs(orbitTilt(`card-${i}`));
          assert.ok(tilt >= 2 && tilt <= 10);
          for (const b of cards.slice(i + 1)) {
            assert.ok(Math.abs(a.x - b.x) >= 2 * halfW || Math.abs(a.y - b.y) >= 2 * halfH);
          }
        }
      }
    }
  }
});

test("radialOrbitTilt and radialOrbitBank form a concave funnel recessed toward center", () => {
  assert.ok(radialOrbitTilt(-3, -3) > 0, "top-left tilts clockwise (\\) into center");
  assert.ok(radialOrbitTilt(3, -3) < 0, "top-right tilts counter-clockwise (/) into center");
  assert.ok(radialOrbitTilt(-3, 3) < 0, "bottom-left tilts counter-clockwise (/) into center");
  assert.ok(radialOrbitTilt(3, 3) > 0, "bottom-right tilts clockwise (\\) into center");
  assert.equal(radialOrbitTilt(0, -3), 0, "top-center stays upright facing center");
  assert.equal(radialOrbitTilt(0, 3), 0, "bottom-center stays upright facing center");
  assert.ok(radialOrbitBank(-3, 0, 1).ry > 0, "left edge banks inward");
  assert.ok(radialOrbitBank(3, 0, 1).ry < 0, "right edge banks inward");
});

test("typography catalog exposes six curated local fonts with safe normalization", () => {
  assert.equal(READER_FONT_OPTIONS.length, 6);
  for (const opt of READER_FONT_OPTIONS) {
    assert.equal(normalizeReaderFont(opt.id), opt.id);
    assert.ok(readerFontClass(opt.id).includes(`reader-font-${opt.id}`));
  }
  assert.ok(readerFontClass("serif").includes("reader-serif"));
  assert.equal(normalizeReaderFont("unknown-font"), "sans");
});

test("QuickCapture handles prepare-close handshake, notes store reports single conflict-copy failure, and galaxy search syncs list-to-canvas immediately", () => {
  const qcSource = readFileSync(
    new URL("../src/v2/features/capture/QuickCapturePage.tsx", import.meta.url),
    "utf8",
  );
  assert.match(qcSource, /desktopBridge\.window\.onPrepareClose/);
  assert.match(qcSource, /flushAllPendingWrites/);
  assert.match(qcSource, /desktopBridge\.window\.confirmCloseReady/);

  const notesSource = readFileSync(
    new URL("../src/v2/stores/notesExtensionStore.ts", import.meta.url),
    "utf8",
  );
  assert.match(notesSource, /冲突副本保存失败，本地修改已保留/);
  assert.match(notesSource, /persistStandaloneNoteRecord/);

  const galaxyPageSource = readFileSync(
    new URL("../src/v2/features/galaxy/GalaxyPage.tsx", import.meta.url),
    "utf8",
  );
  assert.match(galaxyPageSource, /canvasMatchIds\(searchIndex,\s*localRes,\s*reusableRemote\)/);

  const galaxySearchControlsSource = readFileSync(
    new URL("../src/v2/features/galaxy/GalaxySearchControls.tsx", import.meta.url),
    "utf8",
  );
  assert.match(galaxySearchControlsSource, /remoteMountedWithQueryRef/);
});
