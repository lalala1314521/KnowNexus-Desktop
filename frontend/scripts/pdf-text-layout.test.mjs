import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  effectivePageRotation,
  rotateNormRectForDisplay,
  unrotateNormRectFromDisplay,
} from "../src/v2/lib/pdfAnnotationUtils.ts";
import {
  extractBoxSelectionInfo,
  extractPdfGraphicBoxesFromOperatorList,
  layoutPdfTextItems,
  resolveCorrectedPdfSelection,
  resolveNearestItemInCanonicalSpace,
} from "../src/v2/lib/pdfTextLayout.ts";

const PAGE_DIMS = { pageX: 0, pageY: 0, pageWidth: 600, pageHeight: 800 };

/**
 * Helper to create a PDF.js-style text item from top-down CropBox coordinates
 * (topY = baseline distance from top edge).
 */
function makeItem(str, x, topY, width, fontSize = 11, fontName = "F1") {
  const pdfY = PAGE_DIMS.pageHeight - topY;
  return {
    str,
    dir: "ltr",
    width,
    height: fontSize,
    transform: [fontSize, 0, 0, fontSize, x, pdfY],
    fontName,
    hasEOL: true,
  };
}

const DEFAULT_STYLES = {
  F1: { fontFamily: "sans-serif", ascent: 0.85, descent: -0.2, vertical: false },
};

test("short 2-column interleaved PDF (8 lines/col) splits cleanly into left then right column", () => {
  const items = [];
  for (let i = 0; i < 8; i += 1) {
    const y = 100 + i * 18;
    items.push(makeItem(`Left column sentence ${i + 1}.`, 44, y, 220));
    items.push(makeItem(`Right column sentence ${i + 1}.`, 325, y, 220));
  }

  const layout = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS);
  assert.equal(layout.isMultiColumn, true);
  assert.equal(layout.items.length, 16);

  // First 8 items must all be left column; next 8 must all be right column.
  for (let i = 0; i < 8; i += 1) {
    assert.equal(layout.items[i].str, `Left column sentence ${i + 1}.`);
    assert.equal(layout.items[i].columnIndex, 0);
    assert.equal(layout.items[i].blockKind, "body");
  }
  for (let i = 0; i < 8; i += 1) {
    assert.equal(layout.items[8 + i].str, `Right column sentence ${i + 1}.`);
    assert.equal(layout.items[8 + i].columnIndex, 1);
    assert.equal(layout.items[8 + i].blockKind, "body");
  }

  // Selecting lines 1..3 in left column must NOT include any right-column lines.
  const pages = new Map([[1, layout.items]]);
  const forward = resolveCorrectedPdfSelection(
    { pageNumber: 1, readingIndex: 0, charOffset: 0 },
    { pageNumber: 1, readingIndex: 2, charOffset: layout.items[2].str.length },
    pages,
  );
  assert.ok(forward);
  assert.doesNotMatch(forward.text, /Right column/);
  assert.match(forward.text, /Left column sentence 1/);
  assert.match(forward.text, /Left column sentence 3/);

  // Reverse drag from line 3 back to line 1 must yield identical text and rects.
  const reverse = resolveCorrectedPdfSelection(
    { pageNumber: 1, readingIndex: 2, charOffset: layout.items[2].str.length },
    { pageNumber: 1, readingIndex: 0, charOffset: 0 },
    pages,
  );
  assert.deepEqual(reverse, forward);
});

test("mixed 2-column + spanning flowchart + centered caption + lower 2-column preserves exact 5-zone reading order and filters diagram labels during prose selection", () => {
  // Build PDF content stream in deliberately scrambled interleaved order
  const items = [
    // Upper 2 columns (interleaved left/right rows)
    makeItem("Upper left line one discusses inputs.", 44, 80, 225),
    makeItem("Upper right line one introduces the encoder", 325, 80, 225),
    makeItem("Upper left line two continues analysis.", 44, 98, 225),
    makeItem("Upper right line two explains attention.", 325, 98, 225),
    makeItem("Upper left line three finishes part A.", 44, 116, 225),
    makeItem("Upper right line three leads into Figure 1.", 325, 116, 225),

    // Spanning flowchart diagram labels in the middle (y = 240..330)
    makeItem("Input Tokens", 85, 260, 70, 9.5),
    makeItem("Multi-Head", 250, 260, 62, 9.5),
    makeItem("Feed Forward", 425, 260, 72, 9.5),
    makeItem("LayerNorm", 170, 305, 58, 9.5),
    makeItem("Output Logits", 355, 305, 74, 9.5),

    // Centered spanning caption directly below the flowchart (test both x=233 and x=190)
    makeItem("Figure 1: Overview of the spanning flowchart pipeline.", 190, 352, 235, 10),

    // Lower 2 columns (interleaved left/right rows)
    makeItem("Lower left line one resumes after diagram.", 44, 430, 225),
    makeItem("Lower right line one reports benchmark gains.", 325, 430, 225),
    makeItem("Lower left line two gives implementation details.", 44, 448, 225),
    makeItem("Lower right line two concludes the section.", 325, 448, 225),
    makeItem("Lower left line three closes lower left.", 44, 466, 225),
    makeItem("Lower right line three ends the page.", 325, 466, 225),
  ];

  // Simulate PDF.js operator list drawing 3 adjacent flowchart boxes + connecting arrows
  const OPS = {
    save: 10,
    restore: 11,
    transform: 12,
    constructPath: 91,
    clip: 28,
    eoClip: 29,
    endPath: 27,
    stroke: 20,
    paintImageXObject: 85,
  };
  const opList = {
    fnArray: [OPS.constructPath, OPS.constructPath, OPS.constructPath],
    argsArray: [
      // Boxes in PDF bottom-up coordinates corresponding to topY 235..325 -> pdfY 475..565
      [OPS.stroke, [], [70, 475, 210, 565]],
      [OPS.stroke, [], [225, 475, 370, 565]],
      [OPS.stroke, [], [385, 475, 520, 565]],
    ],
  };

  const graphics = extractPdfGraphicBoxesFromOperatorList(opList, OPS, PAGE_DIMS);
  assert.equal(graphics.length, 1, "adjacent flowchart boxes should cluster into one spanning figure box");
  assert.ok(graphics[0].rect.w > 0.7);

  const layout = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS, graphics);
  const texts = layout.items.map((i) => i.str);

  // Verify 5-zone order: ① upper left -> ② upper right -> ③ figure + caption -> ④ lower left -> ⑤ lower right
  const idxUpperLeftEnd = texts.indexOf("Upper left line three finishes part A.");
  const idxUpperRightStart = texts.indexOf("Upper right line one introduces the encoder");
  const idxUpperRightEnd = texts.indexOf("Upper right line three leads into Figure 1.");
  const idxFigLabel = texts.indexOf("Multi-Head");
  const idxCaption = texts.indexOf("Figure 1: Overview of the spanning flowchart pipeline.");
  const idxLowerLeftStart = texts.indexOf("Lower left line one resumes after diagram.");
  const idxLowerRightStart = texts.indexOf("Lower right line one reports benchmark gains.");

  assert.ok(idxUpperLeftEnd < idxUpperRightStart, "upper left must precede upper right");
  assert.ok(idxUpperRightEnd < idxFigLabel, "upper right must precede spanning figure");
  assert.ok(idxFigLabel < idxCaption, "figure labels must precede caption");
  assert.ok(idxCaption < idxLowerLeftStart, "caption must precede lower left");
  assert.ok(idxLowerLeftStart < idxLowerRightStart, "lower left must precede lower right");

  assert.equal(layout.items[idxFigLabel].blockKind, "figure");
  assert.equal(layout.items[idxCaption].blockKind, "caption");

  // Also test without operator list (geometric caption + scattered diagram band fallback)
  const layoutGeoOnly = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS, []);
  const geoTexts = layoutGeoOnly.items.map((i) => i.str);
  assert.ok(
    geoTexts.indexOf("Figure 1: Overview of the spanning flowchart pipeline.") >= 0,
    "centered caption must never be dropped",
  );
  assert.equal(
    layoutGeoOnly.items[geoTexts.indexOf("Multi-Head")].blockKind,
    "figure",
    "geometric fallback must still classify scattered labels above Figure caption as figure",
  );

  // Dragging prose from Upper Right across Spanning Flowchart into Lower Left
  // must exclude diagram labels & floating caption by default (even if browser Range crossed them).
  const pages = new Map([[1, layout.items]]);
  const proseAcross = resolveCorrectedPdfSelection(
    { pageNumber: 1, readingIndex: idxUpperRightEnd, charOffset: 0 },
    { pageNumber: 1, readingIndex: idxLowerLeftStart, charOffset: layout.items[idxLowerLeftStart].str.length },
    pages,
  );
  assert.ok(proseAcross);
  assert.match(proseAcross.text, /Upper right line three/);
  assert.match(proseAcross.text, /Lower left line one/);
  assert.doesNotMatch(proseAcross.text, /Multi-Head|Input Tokens|LayerNorm/);
  assert.doesNotMatch(proseAcross.text, /Figure 1:/);
  assert.equal(proseAcross.excludedFigureItems, 5);
  assert.equal(proseAcross.excludedCaptionItems, 1);

  // Explicit opt-in recovers figure labels without losing any diagram text.
  const proseWithFigures = resolveCorrectedPdfSelection(
    { pageNumber: 1, readingIndex: idxUpperRightEnd, charOffset: 0 },
    { pageNumber: 1, readingIndex: idxLowerLeftStart, charOffset: layout.items[idxLowerLeftStart].str.length },
    pages,
    { includeFigures: true },
  );
  assert.ok(proseWithFigures);
  assert.match(proseWithFigures.text, /Multi-Head/);
  assert.match(proseWithFigures.text, /Figure 1:/);

  // Dragging directly inside the flowchart preserves figure labels natively.
  const idxFigFirst = texts.indexOf("Input Tokens");
  const idxFigLast = texts.indexOf("Output Logits");
  const directFigureDrag = resolveCorrectedPdfSelection(
    { pageNumber: 1, readingIndex: idxFigFirst, charOffset: 0 },
    { pageNumber: 1, readingIndex: idxFigLast, charOffset: layout.items[idxFigLast].str.length },
    pages,
  );
  assert.ok(directFigureDrag);
  assert.equal(directFigureDrag.includesFigureLabels, true);
  assert.match(directFigureDrag.text, /Input Tokens/);
  assert.match(directFigureDrag.text, /Output Logits/);
});

test("bordered data table with Table caption is NOT misclassified as a figure", () => {
  const items = [
    makeItem("Table 1: Borrowing limits by member role.", 60, 120, 260, 10.5),
    makeItem("Role", 70, 150, 60),
    makeItem("Loan Days", 220, 150, 80),
    makeItem("Renewals", 380, 150, 70),
    makeItem("Faculty", 70, 170, 60),
    makeItem("30 days", 220, 170, 60),
    makeItem("2 times", 380, 170, 60),
    makeItem("Student", 70, 190, 60),
    makeItem("30 days", 220, 190, 60),
    makeItem("1 time", 380, 190, 60),
  ];

  const graphics = [
    { kind: "drawing", rect: { x: 0.08, y: 0.17, w: 0.8, h: 0.12 } },
  ];

  const layout = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS, graphics);
  assert.equal(
    layout.items.some((i) => i.blockKind === "figure"),
    false,
    "bordered table text must remain selectable body text",
  );
  // Identical "30 days" in two separate table rows must BOTH be preserved!
  const thirtyDays = layout.items.filter((i) => i.str === "30 days");
  assert.equal(thirtyDays.length, 2, "legitimate duplicate cell text at distinct coordinates must stay");
});

test("faux-bold overpainted text at identical coordinates is deduplicated", () => {
  const items = [
    makeItem("Overpainted Heading", 60, 90, 180, 14),
    makeItem("Overpainted Heading", 60.4, 90.2, 180.2, 14), // faux-bold shadow overpaint
    makeItem("Normal body paragraph text.", 60, 120, 220, 11),
  ];
  const layout = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS);
  assert.equal(layout.items.length, 2);
  assert.equal(layout.items[0].str, "Overpainted Heading");
  assert.equal(layout.items[1].str, "Normal body paragraph text.");
});

test("cross-page forward and reverse selection produces per-page canonical segments without dropping pages", () => {
  const page1 = layoutPdfTextItems(
    {
      items: [
        makeItem("Page 1 penultimate sentence.", 50, 720, 240),
        makeItem("Page 1 final sentence.", 50, 740, 240),
      ],
      styles: DEFAULT_STYLES,
    },
    PAGE_DIMS,
  );
  const page2 = layoutPdfTextItems(
    {
      items: [
        makeItem("Page 2 opening sentence.", 50, 80, 240),
        makeItem("Page 2 second sentence.", 50, 100, 240),
      ],
      styles: DEFAULT_STYLES,
    },
    PAGE_DIMS,
  );

  const pagesMap = new Map([
    [1, page1.items],
    [2, page2.items],
  ]);

  const forward = resolveCorrectedPdfSelection(
    { pageNumber: 1, readingIndex: 1, charOffset: 0 },
    { pageNumber: 2, readingIndex: 0, charOffset: page2.items[0].str.length },
    pagesMap,
  );
  assert.ok(forward);
  assert.equal(forward.startPage, 1);
  assert.equal(forward.endPage, 2);
  assert.equal(forward.pages.length, 2);
  assert.equal(forward.pages[0].page, 1);
  assert.equal(forward.pages[0].text, "Page 1 final sentence.");
  assert.equal(forward.pages[1].page, 2);
  assert.equal(forward.pages[1].text, "Page 2 opening sentence.");
  assert.equal(forward.text, "Page 1 final sentence.\n\nPage 2 opening sentence.");

  const reverse = resolveCorrectedPdfSelection(
    { pageNumber: 2, readingIndex: 0, charOffset: page2.items[0].str.length },
    { pageNumber: 1, readingIndex: 1, charOffset: 0 },
    pagesMap,
  );
  assert.deepEqual(reverse, forward);
});

test("pointer release in center gutter stays locked to anchor column instead of swallowing right column", () => {
  const items = [];
  for (let i = 0; i < 4; i += 1) {
    const y = 100 + i * 20;
    items.push(makeItem(`Left line ${i + 1}`, 44, y, 220));
    items.push(makeItem(`Right line ${i + 1}`, 335, y, 220));
  }
  const layout = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS);
  const anchorItem = layout.items[0]; // Left line 1

  // Pointer drifted slightly past right edge of left column (x = 264/600 = 0.44) into gutter (0.47) at row 3
  const fallback = resolveNearestItemInCanonicalSpace(
    layout.items,
    { x: 0.47, y: 140 / 800 },
    anchorItem,
  );
  assert.ok(fallback);
  assert.equal(layout.items[fallback.readingIndex].columnIndex, 0);
  assert.equal(layout.items[fallback.readingIndex].str, "Left line 3");
});

test("extractBoxSelectionInfo distinguishes pure image region, figure with labels/caption, and prose excerpt", () => {
  const items = [
    makeItem("Upper left body line one.", 44, 80, 220),
    makeItem("Upper right body line one.", 325, 80, 220),
    makeItem("Upper left body line two.", 44, 98, 220),
    makeItem("Upper right body line two.", 325, 98, 220),
    makeItem("Encoder", 120, 260, 60, 9.5),
    makeItem("Decoder", 360, 260, 60, 9.5),
    makeItem("Figure 2: Encoder-Decoder schematic.", 170, 310, 240, 10),
  ];
  const graphics = [{ kind: "image", rect: { x: 0.1, y: 0.28, w: 0.8, h: 0.1 } }];
  const layout = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS, graphics);

  // 1. Box over blank/scanned image area -> pure image
  const pureImage = extractBoxSelectionInfo(layout.items, { x: 0.1, y: 0.65, w: 0.7, h: 0.2 });
  assert.equal(pureImage.kind, "image");
  assert.equal(pureImage.text, "");

  // 2. Box over flowchart + caption -> figure_with_text preserving both labels and caption
  const figBox = extractBoxSelectionInfo(layout.items, { x: 0.08, y: 0.26, w: 0.84, h: 0.18 });
  assert.equal(figBox.kind, "figure_with_text");
  assert.equal(figBox.hasFigureItems, true);
  assert.match(figBox.text, /Encoder/);
  assert.match(figBox.text, /Decoder/);
  assert.match(figBox.caption, /Figure 2:/);

  // 3. Box over prose region -> text_excerpt
  const proseBox = extractBoxSelectionInfo(layout.items, { x: 0.05, y: 0.07, w: 0.42, h: 0.08 });
  assert.equal(proseBox.kind, "text_excerpt");
  assert.match(proseBox.text, /Upper left body line one/);
});

test("pdf-viewer.css stays lazy-loaded, scoped to @layer components, zero !important, and includes PDF.js 6.5 TextLayer & rotation rules", () => {
  const frontendRoot = path.resolve(import.meta.dirname, "..");
  const css = fs.readFileSync(path.join(frontendRoot, "src/v2/styles/pdf-viewer.css"), "utf8");
  const globals = fs.readFileSync(path.join(frontendRoot, "src/v2/styles/globals.css"), "utf8");

  assert.doesNotMatch(globals, /pdf-viewer\.css/, "pdf-viewer.css must NEVER be eagerly imported in globals.css");
  assert.match(css, /@layer components\s*\{/);
  assert.doesNotMatch(css, /!important/i, "pdf-viewer.css must contain zero !important overrides");

  for (const requiredRule of [
    "--text-scale-factor",
    "--min-font-size-inv",
    "--font-height",
    "--scale-x",
    "--rotate",
    'data-main-rotation="90"',
    'data-main-rotation="180"',
    'data-main-rotation="270"',
    'data-prose-selecting="true"',
    ".endOfContent",
  ]) {
    assert.ok(css.includes(requiredRule), `pdf-viewer.css must include ${requiredRule}`);
  }
});

/**
 * Build a minimal valid PDF 1.4 binary buffer in memory with exact byte-offset xref table.
 */
function buildSyntheticPdfBytes(pagesSpec) {
  const objects = [];
  // 1: Catalog, 2: Pages, 3: Helvetica Font
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const pageObjIds = pagesSpec.map((_, idx) => 4 + idx * 2);
  objects.push(`<< /Type /Pages /Count ${pagesSpec.length} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  for (let i = 0; i < pagesSpec.length; i += 1) {
    const spec = pagesSpec[i];
    const contentId = 5 + i * 2;
    const rotatePart = spec.rotate ? ` /Rotate ${spec.rotate}` : "";
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${spec.width} ${spec.height}]${rotatePart} ` +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    const stream = spec.stream;
    const byteLen = Buffer.byteLength(stream, "latin1");
    objects.push(`<< /Length ${byteLen} >>\nstream\n${stream}\nendstream`);
  }

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}

test("short aligned body columns around a caption remain selectable in either direction", () => {
  const items = [];
  for (const [prefix, y] of [["Top", 70], ["Bottom", 440]]) {
    for (let i = 0; i < 8; ++i) {
      items.push(makeItem(prefix + " left " + i, 38, y + i * 17, 105));
      items.push(makeItem(prefix + " right " + i, 326, y + i * 17, 105));
    }
  }
  items.push(makeItem("Input", 85, 292, 35), makeItem("Output", 395, 292, 40),
    makeItem("Fig 1. Overview", 224, 378, 90));
  const { items: lines } = layoutPdfTextItems({ items, styles: DEFAULT_STYLES }, PAGE_DIMS,
    [{ rect: { x: 0.06, y: 0.30, w: 0.88, h: 0.14 }, kind: "drawing" }]);
  assert.equal(lines.filter(i => i.blockKind === "body").length, 32);
  const pages = new Map([[1, lines]]);
  const a = { pageNumber: 1, readingIndex: lines.findIndex(i => i.str === "Top right 6"), charOffset: 0 };
  const b = { pageNumber: 1, readingIndex: lines.findIndex(i => i.str === "Bottom left 1"), charOffset: 13 };
  const result = resolveCorrectedPdfSelection(a, b, pages);
  assert.match(result.text, /Top right 6\s+Top right 7\s+Bottom left 0\s+Bottom left 1/);
  assert.deepEqual(resolveCorrectedPdfSelection(b, a, pages), result);
});

test("real pdfjs-dist@6.5.438 getDocument + getTextContent + getOperatorList + /Rotate 90 end-to-end integration", async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

  const page1Stream = [
    // Upper 2-column interleaved text
    "BT /F1 11 Tf 44 720 Td (Upper left paragraph line one.) Tj ET",
    "BT /F1 11 Tf 325 720 Td (Upper right paragraph line one.) Tj ET",
    "BT /F1 11 Tf 44 702 Td (Upper left paragraph line two.) Tj ET",
    "BT /F1 11 Tf 325 702 Td (Upper right paragraph line two.) Tj ET",
    "BT /F1 11 Tf 44 684 Td (Upper left paragraph line three.) Tj ET",
    "BT /F1 11 Tf 325 684 Td (Upper right paragraph line three.) Tj ET",
    // Spanning vector flowchart box (x=70..530, pdfY=470..580 => topY=220..330)
    "q 1 w 70 470 460 110 re S Q",
    "BT /F1 9.5 Tf 95 535 Td (Input Node) Tj ET",
    "BT /F1 9.5 Tf 270 535 Td (Router) Tj ET",
    "BT /F1 9.5 Tf 430 535 Td (Output Node) Tj ET",
    // Centered caption below flowchart
    "BT /F1 10 Tf 190 448 Td (Figure 1: Real PDF spanning flowchart.) Tj ET",
    // Lower 2-column interleaved text
    "BT /F1 11 Tf 44 370 Td (Lower left paragraph line one.) Tj ET",
    "BT /F1 11 Tf 325 370 Td (Lower right paragraph line one.) Tj ET",
    "BT /F1 11 Tf 44 352 Td (Lower left paragraph line two.) Tj ET",
    "BT /F1 11 Tf 325 352 Td (Lower right paragraph line two.) Tj ET",
  ].join("\n");

  const page2Stream = [
    "BT /F1 12 Tf 60 700 Td (Rotated page opening text.) Tj ET",
    "BT /F1 12 Tf 60 680 Td (Rotated page second line.) Tj ET",
  ].join("\n");

  const pdfBytes = buildSyntheticPdfBytes([
    { width: 600, height: 800, rotate: 0, stream: page1Stream },
    { width: 600, height: 800, rotate: 90, stream: page2Stream },
  ]);

  const loadingTask = pdfjs.getDocument({ data: pdfBytes, verbosity: 0 });
  const doc = await loadingTask.promise;
  try {
    assert.equal(doc.numPages, 2);

    // Page 1: real PDF.js textContent + operatorList -> XY-Cut + figure detection
    const page1 = await doc.getPage(1);
    const vp1 = page1.getViewport({ scale: 1, rotation: effectivePageRotation(page1.rotate, 0) });
    const [x0, y0, x1, y1] = vp1.viewBox;
    const dims1 = { pageX: x0, pageY: y0, pageWidth: x1 - x0, pageHeight: y1 - y0 };

    const tc1 = await page1.getTextContent();
    const ops1 = await page1.getOperatorList();
    const graphicBoxes = extractPdfGraphicBoxesFromOperatorList(ops1, pdfjs.OPS, dims1);
    assert.ok(graphicBoxes.length >= 1, "real PDF.js operatorList must detect spanning vector rectangle");
    assert.ok(graphicBoxes[0].rect.w > 0.7);

    const layout1 = layoutPdfTextItems(tc1, dims1, graphicBoxes);
    const texts1 = layout1.items.map((i) => i.str);

    const ulEnd = texts1.indexOf("Upper left paragraph line three.");
    const urStart = texts1.indexOf("Upper right paragraph line one.");
    const urEnd = texts1.indexOf("Upper right paragraph line three.");
    const figIdx = texts1.indexOf("Router");
    const capIdx = texts1.indexOf("Figure 1: Real PDF spanning flowchart.");
    const llStart = texts1.indexOf("Lower left paragraph line one.");
    const lrStart = texts1.indexOf("Lower right paragraph line one.");

    assert.ok(ulEnd >= 0 && urStart > ulEnd);
    assert.ok(figIdx > urEnd);
    assert.ok(capIdx > figIdx);
    assert.ok(llStart > capIdx);
    assert.ok(lrStart > llStart);
    assert.equal(layout1.items[figIdx].blockKind, "figure");
    assert.equal(layout1.items[capIdx].blockKind, "caption");

    // Dragging prose across spanning figure excludes figure labels & floating caption
    const sel = resolveCorrectedPdfSelection(
      { pageNumber: 1, readingIndex: urEnd, charOffset: 0 },
      { pageNumber: 1, readingIndex: llStart, charOffset: layout1.items[llStart].str.length },
      new Map([[1, layout1.items]]),
    );
    assert.ok(sel);
    assert.match(sel.text, /Upper right paragraph line three/);
    assert.match(sel.text, /Lower left paragraph line one/);
    assert.doesNotMatch(sel.text, /Input Node|Router|Output Node|Figure 1:/);

    // Page 2: built-in /Rotate 90 combined with manual viewer rotation
    const page2 = await doc.getPage(2);
    assert.equal(page2.rotate, 90);
    const eff0 = effectivePageRotation(page2.rotate, 0);
    const eff90 = effectivePageRotation(page2.rotate, 90);
    assert.equal(eff0, 90);
    assert.equal(eff90, 180);

    const vp2Display = page2.getViewport({ scale: 1.5, rotation: eff0 });
    // Portrait 600x800 rotated 90 deg at 1.5x => landscape 1200x900
    assert.equal(Math.round(vp2Display.width), 1200);
    assert.equal(Math.round(vp2Display.height), 900);

    // Canonical rect stays invariant when user rotates page2 from 0 -> +90 -> +180
    const tc2 = await page2.getTextContent();
    const [rx0, ry0, rx1, ry1] = vp2Display.viewBox;
    const layout2 = layoutPdfTextItems(tc2, {
      pageX: rx0,
      pageY: ry0,
      pageWidth: rx1 - rx0,
      pageHeight: ry1 - ry0,
    });
    assert.equal(layout2.items.length, 2);
    const canonical = layout2.items[0].rect;
    for (const userRot of [0, 90, 180, 270]) {
      const eff = effectivePageRotation(page2.rotate, userRot);
      const shown = rotateNormRectForDisplay(canonical, eff);
      const restored = unrotateNormRectFromDisplay(shown, eff);
      assert.ok(Math.abs(restored.x - canonical.x) < 1e-5);
      assert.ok(Math.abs(restored.y - canonical.y) < 1e-5);
      assert.ok(Math.abs(restored.w - canonical.w) < 1e-5);
      assert.ok(Math.abs(restored.h - canonical.h) < 1e-5);
    }
  } finally {
    await loadingTask.destroy();
  }
});
