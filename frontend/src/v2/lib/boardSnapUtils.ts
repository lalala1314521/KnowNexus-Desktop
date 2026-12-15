export type SnapBox = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SnapGuideLine = {
  orientation: "vertical" | "horizontal";
  /** Position in flow coordinates (x for vertical line, y for horizontal line). */
  coord: number;
  /** Span start in flow coordinates along the perpendicular axis. */
  from: number;
  /** Span end in flow coordinates along the perpendicular axis. */
  to: number;
};

export type SmartSnapResult = {
  x: number;
  y: number;
  snappedX: boolean;
  snappedY: boolean;
  guides: SnapGuideLine[];
};

const GUIDE_OVERHANG = 14;
const EPSILON = 1e-6;

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function isValidBox(box: SnapBox): boolean {
  return (
    Number.isFinite(box.x) &&
    Number.isFinite(box.y) &&
    Number.isFinite(box.width) &&
    Number.isFinite(box.height) &&
    box.width > 0 &&
    box.height > 0
  );
}

/**
 * Compute smart alignment snap offsets and hairline guide segments for a dragged card
 * against nearby peer cards on left/centerX/right and top/centerY/bottom edges.
 */
export function computeSmartSnap(
  draggingBox: SnapBox,
  peerBoxes: ReadonlyArray<SnapBox>,
  threshold = 6,
): SmartSnapResult {
  if (!isValidBox(draggingBox)) {
    return {
      x: Number.isFinite(draggingBox.x) ? draggingBox.x : 0,
      y: Number.isFinite(draggingBox.y) ? draggingBox.y : 0,
      snappedX: false,
      snappedY: false,
      guides: [],
    };
  }

  const tol = Math.max(0, Number.isFinite(threshold) ? threshold : 6);
  const dragXAnchors: readonly [number, number, number] = [
    draggingBox.x,
    draggingBox.x + draggingBox.width / 2,
    draggingBox.x + draggingBox.width,
  ];
  const dragYAnchors: readonly [number, number, number] = [
    draggingBox.y,
    draggingBox.y + draggingBox.height / 2,
    draggingBox.y + draggingBox.height,
  ];

  let bestXDist = Infinity;
  let bestDx = 0;
  let bestXCoord: number | null = null;

  let bestYDist = Infinity;
  let bestDy = 0;
  let bestYCoord: number | null = null;

  const validPeers: SnapBox[] = [];
  for (const peer of peerBoxes) {
    if (peer.id === draggingBox.id || !isValidBox(peer)) continue;
    validPeers.push(peer);

    const peerXTargets: readonly [number, number, number] = [
      peer.x,
      peer.x + peer.width / 2,
      peer.x + peer.width,
    ];
    for (let i = 0; i < 3; i += 1) {
      const dragAnchor = dragXAnchors[i];
      for (let j = 0; j < 3; j += 1) {
        const peerTarget = peerXTargets[j];
        const delta = peerTarget - dragAnchor;
        const dist = Math.abs(delta);
        if (dist <= tol + EPSILON && dist < bestXDist - EPSILON) {
          bestXDist = dist;
          bestDx = delta;
          bestXCoord = peerTarget;
        }
      }
    }

    const peerYTargets: readonly [number, number, number] = [
      peer.y,
      peer.y + peer.height / 2,
      peer.y + peer.height,
    ];
    for (let i = 0; i < 3; i += 1) {
      const dragAnchor = dragYAnchors[i];
      for (let j = 0; j < 3; j += 1) {
        const peerTarget = peerYTargets[j];
        const delta = peerTarget - dragAnchor;
        const dist = Math.abs(delta);
        if (dist <= tol + EPSILON && dist < bestYDist - EPSILON) {
          bestYDist = dist;
          bestDy = delta;
          bestYCoord = peerTarget;
        }
      }
    }
  }

  const snappedX = bestXCoord !== null;
  const snappedY = bestYCoord !== null;
  const nextX = snappedX ? roundCoord(draggingBox.x + bestDx) : draggingBox.x;
  const nextY = snappedY ? roundCoord(draggingBox.y + bestDy) : draggingBox.y;

  const guides: SnapGuideLine[] = [];

  if (bestXCoord !== null) {
    let minY = nextY;
    let maxY = nextY + draggingBox.height;
    for (const peer of validPeers) {
      const peerXTargets = [peer.x, peer.x + peer.width / 2, peer.x + peer.width];
      if (peerXTargets.some((t) => Math.abs(t - bestXCoord) <= 0.5)) {
        if (peer.y < minY) minY = peer.y;
        if (peer.y + peer.height > maxY) maxY = peer.y + peer.height;
      }
    }
    guides.push({
      orientation: "vertical",
      coord: roundCoord(bestXCoord),
      from: roundCoord(minY - GUIDE_OVERHANG),
      to: roundCoord(maxY + GUIDE_OVERHANG),
    });
  }

  if (bestYCoord !== null) {
    let minX = nextX;
    let maxX = nextX + draggingBox.width;
    for (const peer of validPeers) {
      const peerYTargets = [peer.y, peer.y + peer.height / 2, peer.y + peer.height];
      if (peerYTargets.some((t) => Math.abs(t - bestYCoord) <= 0.5)) {
        if (peer.x < minX) minX = peer.x;
        if (peer.x + peer.width > maxX) maxX = peer.x + peer.width;
      }
    }
    guides.push({
      orientation: "horizontal",
      coord: roundCoord(bestYCoord),
      from: roundCoord(minX - GUIDE_OVERHANG),
      to: roundCoord(maxX + GUIDE_OVERHANG),
    });
  }

  return {
    x: nextX,
    y: nextY,
    snappedX,
    snappedY,
    guides,
  };
}
