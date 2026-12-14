import assert from "node:assert/strict";
import test from "node:test";
import {
  BOARD_SCHEMA_VERSION,
  buildArrowHeadPath,
  buildSmoothSvgPath,
  cleanKnowledgeNodePreview,
  computeAlignedPositions,
  computeGroupBoundsFromItems,
  emptyOverlay,
  extractCardTags,
  extractImageFromHtml,
  extractStandaloneUrl,
  findContainingGroup,
  isPointNearStroke,
  normalizeBoardOverlay,
  pushBoardHistory,
  redoBoardHistory,
  resolveStickyCardSurface,
  selectCuratedKnowledgeIds,
  simplifyStrokePoints,
  toAbsolutePoint,
  toRelativePoint,
  toggleChecklistLine,
  undoBoardHistory,
} from "../src/v2/lib/boardOverlayUtils.ts";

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
  assert.ok(buildSmoothSvgPath(simplified).startsWith("M 0 0"));
  assert.ok(buildArrowHeadPath(simplified, 4).includes("L 20 10"));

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
