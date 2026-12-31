import assert from "node:assert/strict";
import test from "node:test";
import {
  BOARD_SCHEMA_VERSION,
  cardResizePatch,
  clampCardWidth,
  cloneOverlay,
  NEXUS_CONCEPT_MIME,
  buildArrowHeadPath,
  buildSmoothCubicSegments,
  buildSmoothSvgPath,
  cleanKnowledgeNodePreview,
  computeAlignedPositions,
  computeArrowHeadGeometry,
  computeGroupBoundsFromItems,
  emptyOverlay,
  exportBoardToStructuredMarkdown,
  extractCardTags,
  extractImageFromHtml,
  extractStandaloneUrl,
  findContainingGroup,
  gaussianSmoothStrokePoints,
  isPointNearStroke,
  normalizeAnchorRect,
  normalizeBoardOverlay,
  pushBoardHistory,
  rdpSimplifyPoints,
  redoBoardHistory,
  resolveStickyCardSurface,
  selectCuratedKnowledgeIds,
  simplifyStrokePoints,
  smoothStrokePoints,
  toAbsolutePoint,
  toRelativePoint,
  toggleChecklistLine,
  undoBoardHistory,
} from "../src/v2/lib/boardOverlayUtils.ts";
import { boardMentions } from "../src/v2/lib/boardMentions.ts";
import { computeSmartSnap } from "../src/v2/lib/boardSnapUtils.ts";

test("normalizeBoardOverlay preserves v1 overlays without groups or node_meta", () => {
  const v1 = {
    positions: { n1: { x: 120.4, y: 240.6 }, bad: { x: "oops", y: 10 } },
    stages: [{ id: "stage-1", title: "阶段 1", color: "#1e56a0", x: 10, y: 20, width: 300, height: 200 }],
    customEdges: [{ id: "ce-1", from: "n1", to: "n2", label: "支撑", color: "#16794c" }],
    pinnedNotes: [{ id: "pnote-1", title: "便签", body: "内容", color: "#d97706", x: 50, y: 60 }],
  };
  const normalized = normalizeBoardOverlay(v1);
  assert.equal(normalized.schema_version, BOARD_SCHEMA_VERSION);
  assert.deepEqual(normalized.positions, { n1: { x: 120, y: 241 } });
  assert.equal(normalized.stages.length, 1);
  assert.equal(normalized.customEdges.length, 1);
  assert.equal(normalized.pinnedNotes.length, 1);
  assert.deepEqual(normalized.groups, []);
  assert.deepEqual(normalized.node_meta, {});
});

test("normalizeBoardOverlay strips dangling parentId references while preserving valid group meta", () => {
  const raw = {
    schema_version: 2,
    positions: { n1: { x: 16, y: 48 } },
    groups: [
      { id: "grp-1", title: "核心论证", color: "#0f766e", x: 100, y: 100, width: 400, height: 300, collapsed: true },
    ],
    node_meta: {
      n1: { zIndex: 12, locked: true, parentId: "grp-1" },
      n2: { parentId: "grp-missing", locked: false },
    },
  };
  const normalized = normalizeBoardOverlay(raw);
  assert.equal(normalized.groups.length, 1);
  assert.equal(normalized.groups[0].collapsed, true);
  assert.deepEqual(normalized.node_meta.n1, { zIndex: 12, locked: true, parentId: "grp-1" });
  assert.deepEqual(normalized.node_meta.n2, { locked: false });
});

test("computeAlignedPositions aligns and distributes unlocked items while skipping locked items", () => {
  const items = [
    { id: "a", x: 24, y: 100, width: 200, height: 80 },
    { id: "b", x: 260, y: 180, width: 200, height: 80 },
    { id: "c", x: 520, y: 140, width: 200, height: 80 },
    { id: "locked-node", x: 999, y: 999, width: 200, height: 80, locked: true },
  ];

  const leftAligned = computeAlignedPositions(items, "left");
  assert.equal(leftAligned.a.x, 24);
  assert.equal(leftAligned.b.x, 24);
  assert.equal(leftAligned.c.x, 24);
  assert.equal(leftAligned["locked-node"], undefined);

  const distH = computeAlignedPositions(items, "distributeH");
  assert.equal(distH.a.x, 24);
  assert.ok(distH.b.x > distH.a.x + 200);
  assert.ok(distH.c.x > distH.b.x + 200);
});

test("group bounds and absolute/relative coordinate conversions round-trip", () => {
  const result = computeGroupBoundsFromItems([
    { id: "n1", x: 120, y: 160, width: 220, height: 86 },
    { id: "n2", x: 400, y: 200, width: 220, height: 86 },
  ]);
  assert.ok(result);
  const group = {
    id: "grp-1",
    title: "分组",
    color: "#1e56a0",
    ...result.bounds,
  };
  const absN1 = toAbsolutePoint(result.relativePositions.n1, group.id, [group]);
  assert.equal(absN1.x, 120);
  assert.equal(absN1.y, 160);

  const found = findContainingGroup({ x: 200, y: 220 }, [group]);
  assert.equal(found?.id, "grp-1");

  const rel = toRelativePoint({ x: 120, y: 160 }, group);
  assert.deepEqual(rel, result.relativePositions.n1);
});

test("board history undo/redo enforces 50-step cap and restores snapshots", () => {
  let history = undefined;
  let current = emptyOverlay();

  for (let i = 1; i <= 55; i += 1) {
    history = pushBoardHistory(history, current);
    current = {
      ...current,
      positions: { ...current.positions, n1: { x: i * 8, y: 0 } },
    };
  }
  assert.equal(history?.past.length, 50);

  const undone = undoBoardHistory(history, current);
  assert.ok(undone);
  assert.equal(undone.overlay.positions.n1.x, 54 * 8);

  const redone = redoBoardHistory(undone.history, undone.overlay);
  assert.ok(redone);
  assert.equal(redone.overlay.positions.n1.x, 55 * 8);
});

test("normalizeBoardOverlay preserves v3 excerpt cards, stacks, dividers, and edge curve styles", () => {
  const raw = {
    schema_version: 3,
    positions: {},
    customEdges: [
      {
        id: "ce-curve",
        from: "pnote-1",
        to: "pnote-2",
        label: "支持",
        color: "#0f766e",
        curve: "straight",
        directed: false,
        animated: true,
      },
    ],
    pinnedNotes: [
      {
        id: "pnote-1",
        title: "原文摘录",
        body: "自注意力能够在单步中建立任意位置之间的依赖。",
        color: "#d97706",
        x: 120.4,
        y: 80.2,
        width: 264,
        kind: "excerpt",
        heading: "h2",
        stackId: "stack-1",
        sourceAnchor: {
          sourceId: "src-1",
          versionId: "ver-1",
          sourceTitle: "Attention Is All You Need",
          quote: "Self-attention relates different positions",
          page: 3,
          charStart: 120,
          charEnd: 185,
        },
      },
      {
        id: "pnote-2",
        title: "自由想法",
        body: "思考延伸",
        color: "#1e56a0",
        x: 420,
        y: 120,
        stackId: "stack-missing",
      },
    ],
    stacks: [
      {
        id: "stack-1",
        title: "核心论据栈",
        color: "#0f766e",
        x: 100,
        y: 60,
        width: 280,
        collapsed: false,
        itemIds: ["pnote-1", "pnote-missing"],
      },
    ],
    dividers: [
      { id: "div-1", title: "实验分析", color: "#1e56a0", y: 420.6 },
    ],
  };

  const normalized = normalizeBoardOverlay(raw);
  assert.equal(normalized.schema_version, BOARD_SCHEMA_VERSION);
  assert.equal(normalized.customEdges[0].curve, "straight");
  assert.equal(normalized.customEdges[0].directed, false);
  assert.equal(normalized.customEdges[0].animated, true);

  assert.equal(normalized.pinnedNotes.length, 2);
  assert.equal(normalized.pinnedNotes[0].kind, "excerpt");
  assert.equal(normalized.pinnedNotes[0].heading, "h2");
  assert.equal(normalized.pinnedNotes[0].width, 264);
  assert.equal(normalized.pinnedNotes[0].stackId, "stack-1");
  assert.equal(normalized.pinnedNotes[0].sourceAnchor?.sourceId, "src-1");
  assert.equal(normalized.pinnedNotes[0].sourceAnchor?.page, 3);
  assert.equal(normalized.pinnedNotes[1].stackId, undefined);

  assert.equal(normalized.stacks.length, 1);
  assert.deepEqual(normalized.stacks[0].itemIds, ["pnote-1"]);
  assert.equal(normalized.dividers.length, 1);
  assert.equal(normalized.dividers[0].y, 421);
});

test("normalizeBoardOverlay preserves image cards, node custom colors, and canvas atmosphere", () => {
  const raw = {
    schema_version: 3,
    positions: {},
    canvasBg: "grid",
    canvasTint: "warm",
    pinnedNotes: [
      {
        id: "pnote-img-1",
        title: "架构示意图",
        body: "核心流程图 #Spring",
        color: "#1e56a0",
        x: 200,
        y: 120,
        width: 288,
        kind: "image",
        imageUrl: "https://cdn.example.test/spring.png",
        imageAlt: "Spring 架构",
      },
    ],
    node_meta: {
      n1: { color: "#d97706", locked: false },
    },
  };
  const normalized = normalizeBoardOverlay(raw);
  assert.equal(normalized.canvasBg, "grid");
  assert.equal(normalized.canvasTint, "warm");
  assert.equal(normalized.pinnedNotes[0].kind, "image");
  assert.equal(normalized.pinnedNotes[0].imageUrl, "https://cdn.example.test/spring.png");
  assert.equal(normalized.pinnedNotes[0].imageAlt, "Spring 架构");
  assert.equal(normalized.node_meta.n1.color, "#d97706");
});

test("spatial board helpers clean boilerplate previews, extract tags, toggle checklists, and parse dropped HTML images", () => {
  assert.equal(
    cleanKnowledgeNodePreview("来源自 Spring面试题，位于 15 个片段，属于概念。负责管理 Bean 生命周期"),
    "负责管理 Bean 生命周期",
  );
  assert.equal(
    cleanKnowledgeNodePreview("来源自 Spring面试题，位于 3 个片段，属于概念"),
    "",
  );

  assert.deepEqual(extractCardTags("重点理解 #IoC 和 #Spring/事务，以及 #IoC 重复"), [
    "IoC",
    "Spring/事务",
  ]);
  assert.deepEqual(extractCardTags("# Heading not a tag"), []);

  const toggled = toggleChecklistLine("- [ ] 阅读源码\n- [x] 总结笔记", 0);
  assert.equal(toggled, "- [x] 阅读源码\n- [x] 总结笔记");
  assert.equal(toggleChecklistLine(toggled, 1), "- [x] 阅读源码\n- [ ] 总结笔记");

  const parsedImg = extractImageFromHtml(
    '<p>说明</p><img src="https://cdn.example.test/a.png?x=1&amp;y=2" alt="启动流程" />',
  );
  assert.deepEqual(parsedImg, {
    src: "https://cdn.example.test/a.png?x=1&y=2",
    alt: "启动流程",
  });
  assert.equal(extractImageFromHtml('<img src="javascript:alert(1)" />'), null);
});

test("normalizeBoardOverlay preserves v4 drawing strokes, hidden/curated nodes, link cards, and card resize/fold meta", () => {
  const raw = {
    schema_version: 4,
    positions: {},
    snapToGrid: false,
    defaultCardColor: "#0f766e",
    viewMode: "curated",
    hiddenNodeIds: ["n-hide", "n-hide"],
    pinnedKnowledgeIds: ["n-keep"],
    strokes: [
      {
        id: "stroke-1",
        points: [[0, 0], [10.12, 20.48], [30, 40]],
        color: "#2563eb",
        width: 5,
        kind: "arrow",
      },
      {
        id: "stroke-bad",
        points: [[1, 1]],
        color: "#000",
        width: 4,
        kind: "pen",
      },
    ],
    pinnedNotes: [
      {
        id: "pnote-link",
        title: "文档参考",
        body: "核心设计思路",
        color: "#1e56a0",
        x: 100,
        y: 120,
        width: 264,
        collapsed: true,
        kind: "link",
        linkUrl: "https://example.com/docs",
      },
    ],
    node_meta: {
      n1: { color: "#d97706", width: 320, collapsed: true, customNote: "我的核心总结" },
    },
  };
  const normalized = normalizeBoardOverlay(raw);
  assert.equal(normalized.snapToGrid, false);
  assert.equal(normalized.defaultCardColor, "#0f766e");
  assert.equal(normalized.viewMode, "curated");
  assert.deepEqual(normalized.hiddenNodeIds, ["n-hide"]);
  assert.deepEqual(normalized.pinnedKnowledgeIds, ["n-keep"]);
  assert.equal(normalized.strokes.length, 1);
  assert.equal(normalized.strokes[0].kind, "arrow");
  assert.deepEqual(normalized.strokes[0].points[1], [10.1, 20.5]);
  assert.equal(normalized.pinnedNotes[0].kind, "link");
  assert.equal(normalized.pinnedNotes[0].linkUrl, "https://example.com/docs");
  assert.equal(normalized.pinnedNotes[0].collapsed, true);
  assert.equal(normalized.node_meta.n1.width, 320);
  assert.equal(normalized.node_meta.n1.collapsed, true);
  assert.equal(normalized.node_meta.n1.customNote, "我的核心总结");
});

test("drawing geometry, machine-artifact preview cleaning, URL detection, and curated hub selection work cleanly", () => {
  assert.equal(
    cleanKnowledgeNodePreview("关系命题claim-37的object端点；逐字引文已核验。依据：和业务无关、但又必须要做的事情"),
    "",
  );
  assert.equal(
    cleanKnowledgeNodePreview("面向切面编程，将横切关注点模块化，提高可维护性 依据：AOP**..."),
    "面向切面编程，将横切关注点模块化，提高可维护性",
  );

  const rawPts = [[0, 0], [0.5, 0.5], [10, 0], [20, 10]];
  const simplified = simplifyStrokePoints(rawPts, 3);
  assert.equal(simplified.length, 3);
  const smoothPath = buildSmoothSvgPath(simplified);
  assert.ok(smoothPath.startsWith("M 0 0"));
  assert.ok(smoothPath.includes(" C "));
  const arrowPath = buildArrowHeadPath(simplified, 4);
  assert.ok(arrowPath.includes("20 10"));
  assert.ok(arrowPath.includes(" Q "));

  const stroke = { id: "s1", points: [[0, 0], [100, 0]], color: "#2563eb", width: 4, kind: "pen" };
  assert.equal(isPointNearStroke({ x: 50, y: 8 }, stroke, 12), true);
  assert.equal(isPointNearStroke({ x: 50, y: 40 }, stroke, 12), false);

  assert.equal(extractStandaloneUrl("https://spring.io/projects/spring-boot"), "https://spring.io/projects/spring-boot");
  assert.equal(extractStandaloneUrl("看看 https://spring.io 这个网站"), null);
  assert.equal(extractStandaloneUrl("javascript:alert(1)"), null);

  const surfaceLight = resolveStickyCardSurface("#d97706", false);
  const surfaceDark = resolveStickyCardSurface("#d97706", true);
  assert.equal(surfaceLight.bg, "#fef5c3");
  assert.equal(surfaceDark.bg, "#312915");

  const nodes = Array.from({ length: 10 }, (_, i) => ({ id: `n${i}` }));
  const edges = [
    { from: "n0", to: "n1", status: "confirmed" },
    { from: "n0", to: "n2", status: "confirmed" },
    { from: "n0", to: "n3", status: "pending" },
    { from: "n4", to: "n5", status: "pending" },
  ];
  const curated = selectCuratedKnowledgeIds(
    nodes,
    edges,
    {
      customEdges: [],
      node_meta: { n8: { color: "#0f766e" } },
      hiddenNodeIds: ["n1"],
      pinnedKnowledgeIds: ["n9"],
    },
    { maxHubs: 4 },
  );
  assert.equal(curated.has("n0"), true);
  assert.equal(curated.has("n8"), true);
  assert.equal(curated.has("n9"), true);
  assert.equal(curated.has("n1"), false);
  assert.equal(curated.size, 4);
});

test("rdpSimplifyPoints removes hand-jitter noise while preserving sharp corners and endpoints", () => {
  const jitteryLine = [
    [0, 0],
    [10, 0.4],
    [20, -0.5],
    [30, 0.6],
    [40, 0],
    [50, 0.2],
    [50, 40], // deliberate 90-degree corner at (50, 0.2) -> (50, 40)
    [50.4, 60],
    [50, 80],
  ];
  const rdp = rdpSimplifyPoints(jitteryLine, 2.0);
  assert.deepEqual(rdp[0], [0, 0]);
  assert.deepEqual(rdp[rdp.length - 1], [50, 80]);
  assert.ok(rdp.length <= 4, `Expected <= 4 points after RDP, got ${rdp.length}`);
  assert.ok(
    rdp.some(([x, y]) => Math.abs(x - 50) <= 1 && Math.abs(y - 0.2) <= 1),
    "Deliberate 90-degree corner must be preserved",
  );
});

test("smoothStrokePoints Chaikin subdivision and Catmull-Rom cubic Bezier paths produce silky curves", () => {
  const corner = [[0, 0], [50, 0], [50, 50]];
  const chaikin = smoothStrokePoints(corner, 2);
  assert.deepEqual(chaikin[0], [0, 0]);
  assert.deepEqual(chaikin[chaikin.length - 1], [50, 50]);
  assert.ok(chaikin.length > corner.length * 3);
  // Midpoints around the corner should curve inward away from the sharp (50, 0) vertex
  assert.ok(chaikin.every(([x, y]) => !(x === 50 && y === 0)));

  const cubic = buildSmoothCubicSegments(corner);
  assert.ok(cubic);
  assert.deepEqual(cubic.start, [0, 0]);
  assert.ok(cubic.segments.length >= 4);
  const lastSeg = cubic.segments[cubic.segments.length - 1];
  assert.equal(lastSeg[4], 50);
  assert.equal(lastSeg[5], 50);

  const svgPath = buildSmoothSvgPath(corner);
  assert.ok(svgPath.startsWith("M 0 0 C "));
  assert.ok(svgPath.endsWith("50 50"));

  // Arrowhead tangent should look back ~28px along arc length so terminal micro-jitter does not flip direction
  const arrowStroke = [
    [0, 0],
    [20, 0],
    [40, 0],
    [60, 0],
    [61, 2], // tiny 2px upward-downward micro-jitter at pointer up
  ];
  const geo = computeArrowHeadGeometry(arrowStroke, 4);
  assert.ok(geo);
  assert.deepEqual(geo.tip, [61, 2]);
  // Both wings should trail behind the tip (x < tip.x) because overall tangent is rightward
  assert.ok(geo.leftWing[0] < geo.tip[0]);
  assert.ok(geo.rightWing[0] < geo.tip[0]);
  assert.equal(NEXUS_CONCEPT_MIME, "application/x-knownexus-concept");
});

test("exportBoardToStructuredMarkdown organizes dividers, groups, stacks, excerpts, images, links, concepts, and edges", () => {
  const overlay = normalizeBoardOverlay({
    schema_version: 4,
    positions: {
      c1: { x: 10, y: 50 },
      c2: { x: 300, y: 520 },
    },
    dividers: [
      { id: "div-2", title: "实验验证", color: "#1e56a0", y: 460 },
      { id: "div-1", title: "核心原理", color: "#0f766e", y: 120 },
    ],
    groups: [
      { id: "grp-1", title: "架构分组", color: "#1e56a0", x: 40, y: 180, width: 420, height: 220 },
    ],
    stacks: [
      {
        id: "stack-1",
        title: "关键论据栈",
        color: "#0f766e",
        x: 520,
        y: 200,
        width: 280,
        itemIds: ["pnote-stack-1", "pnote-stack-2"],
      },
    ],
    pinnedNotes: [
      {
        id: "pnote-intro",
        title: "前置想法",
        body: "先梳理核心假设",
        color: "#d97706",
        x: 40,
        y: 40,
        kind: "note",
      },
      {
        id: "pnote-in-grp",
        title: "原文摘录",
        body: "解释为什么并行度高",
        color: "#d97706",
        x: 20,
        y: 60,
        kind: "excerpt",
        sourceAnchor: {
          sourceId: "src-1",
          sourceTitle: "Transformer 论文",
          quote: "Self-attention connects all positions with O(1) path length",
          page: 4,
        },
      },
      {
        id: "pnote-stack-1",
        title: "论据一",
        body: "梯度传播稳定",
        color: "#0f766e",
        x: 520,
        y: 220,
        kind: "note",
        stackId: "stack-1",
      },
      {
        id: "pnote-stack-2",
        title: "参考文档",
        body: "官方实现说明",
        color: "#1e56a0",
        x: 520,
        y: 280,
        kind: "link",
        linkUrl: "https://example.org/spec",
        stackId: "stack-1",
      },
      {
        id: "pnote-img",
        title: "结构图",
        body: "多头注意力示意",
        color: "#1e56a0",
        x: 60,
        y: 510,
        kind: "image",
        imageUrl: "/api/v1/workspace/attachments/abcd.png",
        imageAlt: "多头注意力图",
      },
    ],
    node_meta: {
      "pnote-in-grp": { parentId: "grp-1" },
      c1: { parentId: "grp-1", customNote: "我的概念批注" },
    },
    customEdges: [
      {
        id: "ce-1",
        from: "c1",
        to: "c2",
        label: "推导",
        color: "#2563eb",
        directed: true,
      },
    ],
  });

  const md = exportBoardToStructuredMarkdown({
    title: "注意力机制白板",
    overlay,
    visibleConcepts: [
      { id: "c1", label: "自注意力", note: "原始说明" },
      { id: "c2", label: "长程依赖", note: "来源自 论文，位于 5 个片段，属于概念。捕获全局上下文" },
    ],
  });

  assert.ok(md.startsWith("# 注意力机制白板"));
  const idxIntro = md.indexOf("前置想法");
  const idxCh1 = md.indexOf("## 核心原理");
  const idxGrp = md.indexOf("### 架构分组");
  const idxQuote = md.indexOf("> Self-attention connects all positions with O(1) path length");
  const idxStack = md.indexOf("### 关键论据栈");
  const idxLink = md.indexOf("[参考文档](https://example.org/spec)");
  const idxCh2 = md.indexOf("## 实验验证");
  const idxImg = md.indexOf("![多头注意力图](/api/v1/workspace/attachments/abcd.png)");
  const idxConcept2 = md.indexOf("- **长程依赖**：捕获全局上下文");
  const idxEdges = md.indexOf("## 核心连线摘要");

  assert.ok(idxIntro > 0 && idxIntro < idxCh1);
  assert.ok(idxCh1 < idxGrp && idxGrp < idxQuote);
  assert.ok(md.includes("- **自注意力**：我的概念批注"));
  assert.ok(idxGrp < idxStack && idxStack < idxLink);
  assert.ok(idxStack < idxCh2 && idxCh2 < idxImg);
  assert.ok(idxCh2 < idxConcept2);
  assert.ok(idxEdges > idxCh2);
  assert.ok(md.includes("- **自注意力** → [推导] **长程依赖**"));
});

test("gaussianSmoothStrokePoints and convex-hull B-spline buildSmoothCubicSegments suppress mouse jitter with zero overshoot", () => {
  // Simulate a shaky horizontal mouse line oscillating +/- 6px in Y
  const shaky = [
    [0, 50],
    [12, 56],
    [24, 44],
    [36, 56],
    [48, 44],
    [60, 56],
    [72, 44],
    [84, 50],
  ];
  const denoised = gaussianSmoothStrokePoints(shaky, 2);
  assert.deepEqual(denoised[0], [0, 50]);
  assert.deepEqual(denoised[denoised.length - 1], [84, 50]);
  // Peak Y amplitude should drop significantly from +/- 6px
  const maxDeviation = Math.max(...denoised.map(([, y]) => Math.abs(y - 50)));
  assert.ok(maxDeviation < 3.5, `Expected denoised deviation < 3.5, got ${maxDeviation}`);

  // Variation-diminishing B-spline must never overshoot the input bounding box [44, 56]
  const cubic = buildSmoothCubicSegments(shaky);
  assert.ok(cubic);
  for (const [, cy1, , cy2, , y] of cubic.segments) {
    assert.ok(cy1 >= 44 && cy1 <= 56, `Control point cy1=${cy1} overshot convex hull`);
    assert.ok(cy2 >= 44 && cy2 <= 56, `Control point cy2=${cy2} overshot convex hull`);
    assert.ok(y >= 44 && y <= 56, `Endpoint y=${y} overshot convex hull`);
  }
});

test("computeSmartSnap aligns left/center/right and top/middle/bottom within 6px threshold and emits hairline guides", () => {
  const peerA = { id: "peer-a", x: 100, y: 80, width: 200, height: 80 }; // centerX=200, right=300, centerY=120, bottom=160
  const peerB = { id: "peer-b", x: 500, y: 300, width: 160, height: 100 }; // centerX=580, right=660, centerY=350, bottom=400

  // 1. Left edge snap (+4px off -> snaps to 100), Y intentionally clear of both peers
  const leftSnap = computeSmartSnap(
    { id: "drag", x: 104, y: 210, width: 140, height: 60 },
    [peerA, peerB],
    6,
  );
  assert.equal(leftSnap.snappedX, true);
  assert.equal(leftSnap.snappedY, false);
  assert.equal(leftSnap.x, 100);
  assert.equal(leftSnap.y, 210);
  assert.equal(leftSnap.guides.length, 1);
  assert.equal(leftSnap.guides[0].orientation, "vertical");
  assert.equal(leftSnap.guides[0].coord, 100);
  assert.ok(leftSnap.guides[0].from < 80 && leftSnap.guides[0].to > 270);

  // 2. CenterX + CenterY simultaneous snap
  const centerSnap = computeSmartSnap(
    { id: "drag", x: 145, y: 317, width: 100, height: 60 }, // centerX=195 (5px from 200), centerY=347 (3px from 350)
    [peerA, peerB],
    6,
  );
  assert.equal(centerSnap.snappedX, true);
  assert.equal(centerSnap.snappedY, true);
  assert.equal(centerSnap.x, 150); // new centerX = 200
  assert.equal(centerSnap.y, 320); // new centerY = 350
  assert.equal(centerSnap.guides.length, 2);
  assert.equal(centerSnap.guides[0].orientation, "vertical");
  assert.equal(centerSnap.guides[0].coord, 200);
  assert.equal(centerSnap.guides[1].orientation, "horizontal");
  assert.equal(centerSnap.guides[1].coord, 350);

  // 3. Right-edge to right-edge + bottom-edge to bottom-edge snap
  const rightBottomSnap = computeSmartSnap(
    { id: "drag", x: 165, y: 114, width: 140, height: 50 }, // right=305 (5px from 300), bottom=164 (4px from 160)
    [peerA],
    6,
  );
  assert.equal(rightBottomSnap.snappedX, true);
  assert.equal(rightBottomSnap.snappedY, true);
  assert.equal(rightBottomSnap.x, 160); // right = 300
  assert.equal(rightBottomSnap.y, 110); // bottom = 160

  // 4. Top-edge snap within threshold (exact 6px boundary, centerY=146 / bottom=206 far from peerA)
  const topBoundarySnap = computeSmartSnap(
    { id: "drag", x: 750, y: 86, width: 120, height: 120 },
    [peerA],
    6,
  );
  assert.equal(topBoundarySnap.snappedX, false);
  assert.equal(topBoundarySnap.snappedY, true);
  assert.equal(topBoundarySnap.y, 80);
  assert.equal(topBoundarySnap.guides.length, 1);
  assert.equal(topBoundarySnap.guides[0].orientation, "horizontal");
  assert.equal(topBoundarySnap.guides[0].coord, 80);
});

test("computeSmartSnap ignores self and peers beyond threshold", () => {
  const selfBox = { id: "card-1", x: 200, y: 200, width: 200, height: 80 };
  const farPeer = { id: "card-2", x: 215, y: 215, width: 200, height: 80 }; // 15px > 6px

  const result = computeSmartSnap(selfBox, [selfBox, farPeer], 6);
  assert.equal(result.snappedX, false);
  assert.equal(result.snappedY, false);
  assert.equal(result.x, 200);
  assert.equal(result.y, 200);
  assert.deepEqual(result.guides, []);
});

test("height-only resize survives normalization, zoom and folding without pinning the width", () => {
  const height = cardResizePatch("height", 220, 96, 50, 60, 0.5, 156, 480);
  assert.deepEqual(height, { height: 216 });
  assert.deepEqual(cardResizePatch("width", 220, 96, 30, 85, 1.5, 156, 480), { width: 240 });
  assert.deepEqual(cardResizePatch("both", 220, 96, 400, -80, 1, 156, 480), { width: 480, height: 60 });
  const saved = normalizeBoardOverlay({
    ...emptyOverlay(),
    node_meta: { n1: height, n2: { ...height, collapsed: true }, n3: { height: NaN } },
    pinnedNotes: [{ id: "free", title: "笔记", body: "正文", x: 5, y: 8, height: 400 }],
  });
  assert.deepEqual(saved.node_meta.n1, height);
  assert.equal(saved.node_meta.n2.height, 216);
  assert.equal(saved.node_meta.n3, undefined);
  assert.equal(saved.pinnedNotes[0].height, 400);
});

test("board mentions use unique literal evidence, excluding rejected pairs and partial identifiers", () => {
  const nodes = [
    { id: "a", label: "- **镜像**：只读模板", evidence: "镜像是只读模板。" },
    { id: "b", label: "容器", evidence: "容器依赖镜像，执行 CMDLINE。" },
    { id: "c", label: "CMD", evidence: "执行 CMD 时" },
    { id: "d", label: "只读模板", evidence: "找不到该词" },
  ];
  const edges = boardMentions(nodes, []);
  assert.deepEqual(edges.map((e) => [e.from, e.to, e.quote]), [["b", "a", nodes[1].evidence]]);
  assert.deepEqual(boardMentions(nodes, [{ from: "a", to: "b" }]), []);
  assert.deepEqual(boardMentions([...nodes, { ...nodes[0], id: "a2" }], []), []);
});

test("P1 table cards (kind: table, tableVersion: 1) and sourceAnchor.rect survive whitelist normalization, cloning, resizing, and Markdown export without rewriting raw body", () => {
  const rawTableBody = [
    "| 身份 | 借阅期限（天） | 续借次数 |",
    "| --- | ---: | ---: |",
    "| 教师 | 30 | 2 |",
    "| 学生 | 30 | 1 |",
    "",
    "注：单位为自然日；已被预约图书不可续借。",
  ].join("\n");

  const rawOverlay = {
    ...emptyOverlay(),
    pinnedNotes: [
      {
        id: "pnote-table-1",
        kind: "table",
        tableVersion: 1,
        title: "表 2：借阅规则",
        body: rawTableBody,
        color: "#1e56a0",
        x: 120,
        y: 80,
        width: 720,
        height: 460,
        sourceAnchor: {
          sourceId: "src-rules",
          versionId: "ver-2",
          sourceTitle: "图书馆借阅办法.pdf",
          page: 4,
          rect: { x: 0.08, y: 0.22, w: 0.84, h: 0.31 },
        },
      },
      {
        id: "pnote-img-1",
        kind: "image",
        title: "图 3：流程图",
        body: "跨栏流程图原图",
        color: "#0f766e",
        x: 120,
        y: 580,
        imageUrl: "/api/v1/workspace/attachments/abc123.png",
        imageAlt: "图 3 流程图",
        sourceAnchor: {
          sourceId: "src-paper",
          versionId: "ver-1",
          sourceTitle: "Paper.pdf",
          page: 3,
          rect: { x: 0.1, y: 0.3, w: 0.8, h: 0.25 },
        },
      },
      {
        id: "pnote-legacy-img",
        kind: "image",
        title: "旧版图片锚点",
        body: "",
        color: "#64748b",
        x: 500,
        y: 580,
        imageUrl: "/api/v1/workspace/attachments/legacy.png",
        sourceAnchor: {
          sourceId: "src-old",
          versionId: "ver-old",
          sourceTitle: "Legacy.pdf",
          page: 7,
          // Malformed rect must be ignored without dropping page / versionId / imageUrl
          rect: { x: NaN, y: 0, w: 0, h: -1 },
        },
      },
      {
        id: "pnote-link-1",
        kind: "link",
        title: "官方规范",
        body: "参考链接说明",
        color: "#1e56a0",
        x: 500,
        y: 80,
        linkUrl: "https://example.org/spec",
        sourceAnchor: {
          sourceId: "src-rules",
          versionId: "ver-2",
          sourceTitle: "图书馆借阅办法.pdf",
          page: 5,
        },
      },
    ],
  };

  const normalized = normalizeBoardOverlay(rawOverlay);
  const tableCard = normalized.pinnedNotes.find((n) => n.id === "pnote-table-1");
  const imgCard = normalized.pinnedNotes.find((n) => n.id === "pnote-img-1");
  const legacyImg = normalized.pinnedNotes.find((n) => n.id === "pnote-legacy-img");
  const linkCard = normalized.pinnedNotes.find((n) => n.id === "pnote-link-1");

  assert.ok(tableCard);
  assert.equal(tableCard.kind, "table");
  assert.equal(tableCard.tableVersion, 1);
  // Raw body must remain 100% verbatim
  assert.equal(tableCard.body, rawTableBody);
  // Table cards allow wider custom widths up to 960px
  assert.equal(tableCard.width, 720);
  assert.equal(tableCard.height, 460);
  assert.deepEqual(tableCard.sourceAnchor?.rect, { x: 0.08, y: 0.22, w: 0.84, h: 0.31 });
  assert.equal(tableCard.sourceAnchor?.page, 4);
  assert.equal(tableCard.sourceAnchor?.versionId, "ver-2");

  // Image card keeps imageUrl, imageAlt, page, versionId, and CropBox rect
  assert.ok(imgCard);
  assert.equal(imgCard.kind, "image");
  assert.equal(imgCard.imageUrl, "/api/v1/workspace/attachments/abc123.png");
  assert.equal(imgCard.imageAlt, "图 3 流程图");
  assert.equal(imgCard.sourceAnchor?.page, 3);
  assert.deepEqual(imgCard.sourceAnchor?.rect, { x: 0.1, y: 0.3, w: 0.8, h: 0.25 });

  // Malformed rect is safely dropped while preserving page-level fallback & imageUrl
  assert.ok(legacyImg);
  assert.equal(legacyImg.imageUrl, "/api/v1/workspace/attachments/legacy.png");
  assert.equal(legacyImg.sourceAnchor?.page, 7);
  assert.equal(legacyImg.sourceAnchor?.versionId, "ver-old");
  assert.equal(legacyImg.sourceAnchor?.rect, undefined);

  // Link card keeps linkUrl + sourceAnchor
  assert.ok(linkCard);
  assert.equal(linkCard.kind, "link");
  assert.equal(linkCard.linkUrl, "https://example.org/spec");
  assert.equal(linkCard.sourceAnchor?.page, 5);

  // Width clamping distinguishes table vs regular card limits
  assert.equal(clampCardWidth(1200, "table"), 960);
  assert.equal(clampCardWidth(120, "table"), 220);
  assert.equal(clampCardWidth(800, "note"), 520);

  // normalizeAnchorRect clamps slightly out-of-range coordinates and rejects zero-area
  assert.deepEqual(normalizeAnchorRect({ x: -0.1, y: 0.9, w: 0.5, h: 0.3 }), {
    x: 0,
    y: 0.9,
    w: 0.5,
    h: 0.1,
  });
  assert.equal(normalizeAnchorRect({ x: 0.2, y: 0.2, w: 0, h: 0.1 }), undefined);

  // cloneOverlay deep-clones sourceAnchor.rect cleanly
  const cloned = cloneOverlay(normalized);
  const clonedTable = cloned.pinnedNotes.find((n) => n.id === "pnote-table-1");
  assert.ok(clonedTable?.sourceAnchor?.rect);
  clonedTable.sourceAnchor.rect.x = 0.99;
  assert.equal(tableCard.sourceAnchor?.rect?.x, 0.08);

  // Markdown export preserves raw table Markdown (headers, units, footnotes) without list indentation corruption
  const md = exportBoardToStructuredMarkdown({
    title: "测试白板",
    overlay: normalized,
  });
  assert.ok(md.includes("#### 表 2：借阅规则 — 来源：图书馆借阅办法.pdf（第 4 页）"));
  assert.ok(md.includes(rawTableBody), "exported Markdown must embed raw table body verbatim");

  // Backward compatibility: if an older client strips unknown kind/tableVersion, body still renders intact
  const legacyClientView = normalizeBoardOverlay({
    ...emptyOverlay(),
    pinnedNotes: [
      {
        id: "pnote-table-old-client",
        title: "表 2：借阅规则",
        body: rawTableBody,
        color: "#1e56a0",
        x: 0,
        y: 0,
      },
    ],
  });
  assert.equal(legacyClientView.pinnedNotes[0].kind, undefined);
  assert.equal(legacyClientView.pinnedNotes[0].body, rawTableBody);
});
