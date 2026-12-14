import { memo, useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useReactFlow, useViewport } from "@xyflow/react";
import {
  buildArrowHeadPath,
  buildSmoothSvgPath,
  isPointNearStroke,
  simplifyStrokePoints,
  type BoardStroke,
  type BoardStrokeKind,
} from "../../lib/boardOverlayUtils";

export type DrawingToolMode = BoardStrokeKind | "eraser";

export type BoardDrawingLayerProps = {
  strokes: BoardStroke[];
  active: boolean;
  tool: DrawingToolMode;
  color: string;
  strokeWidth: number;
  isDark: boolean;
  onCommitStroke: (input: {
    points: Array<[number, number]>;
    color: string;
    width: number;
    kind: BoardStrokeKind;
    opacity?: number;
  }) => void;
  onEraseStroke: (strokeId: string) => void;
};

function renderStrokeElement(stroke: BoardStroke, isDark: boolean) {
  const pathD = buildSmoothSvgPath(stroke.points);
  if (!pathD) return null;
  const isHighlighter = stroke.kind === "highlighter";
  const opacity = stroke.opacity ?? (isHighlighter ? 0.34 : 0.94);

  return (
    <g
      key={stroke.id}
      style={{
        mixBlendMode: isHighlighter ? (isDark ? "screen" : "multiply") : undefined,
      }}
    >
      <path
        d={pathD}
        fill="none"
        stroke={stroke.color}
        strokeWidth={stroke.width}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={opacity}
      />
      {stroke.kind === "arrow" ? (
        <path
          d={buildArrowHeadPath(stroke.points, stroke.width)}
          fill="none"
          stroke={stroke.color}
          strokeWidth={stroke.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={opacity}
        />
      ) : null}
    </g>
  );
}

export const BoardDrawingLayer = memo(function BoardDrawingLayer({
  strokes,
  active,
  tool,
  color,
  strokeWidth,
  isDark,
  onCommitStroke,
  onEraseStroke,
}: BoardDrawingLayerProps) {
  const { x: vx, y: vy, zoom } = useViewport();
  const { screenToFlowPosition } = useReactFlow();

  const [draftPoints, setDraftPoints] = useState<Array<[number, number]>>([]);
  const drawingRef = useRef(false);
  const erasingRef = useRef(false);
  const draftPointsRef = useRef<Array<[number, number]>>([]);
  const erasedInGestureRef = useRef<Set<string>>(new Set());

  const eraseAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const pt = screenToFlowPosition({ x: clientX, y: clientY });
      const radius = 14 / Math.max(0.35, zoom);
      for (const stroke of strokes) {
        if (erasedInGestureRef.current.has(stroke.id)) continue;
        if (isPointNearStroke(pt, stroke, radius)) {
          erasedInGestureRef.current.add(stroke.id);
          onEraseStroke(stroke.id);
        }
      }
    },
    [screenToFlowPosition, zoom, strokes, onEraseStroke],
  );

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!active || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);

      if (tool === "eraser") {
        erasingRef.current = true;
        erasedInGestureRef.current = new Set();
        eraseAtClientPoint(e.clientX, e.clientY);
        return;
      }

      drawingRef.current = true;
      const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const initial: Array<[number, number]> = [[pt.x, pt.y]];
      draftPointsRef.current = initial;
      setDraftPoints(initial);
    },
    [active, tool, eraseAtClientPoint, screenToFlowPosition],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!active) return;
      if (erasingRef.current && tool === "eraser") {
        e.preventDefault();
        e.stopPropagation();
        eraseAtClientPoint(e.clientX, e.clientY);
        return;
      }
      if (!drawingRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      const prev = draftPointsRef.current;
      const last = prev[prev.length - 1];
      if (last) {
        const dx = pt.x - last[0];
        const dy = pt.y - last[1];
        if (dx * dx + dy * dy < 3.2) return;
      }
      const next: Array<[number, number]> = [...prev, [pt.x, pt.y]];
      draftPointsRef.current = next;
      setDraftPoints(next);
    },
    [active, tool, eraseAtClientPoint, screenToFlowPosition],
  );

  const finishStroke = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release failures when pointer already ended.
        }
      }
      if (erasingRef.current) {
        erasingRef.current = false;
        erasedInGestureRef.current = new Set();
        return;
      }
      if (!drawingRef.current) return;
      drawingRef.current = false;
      const raw = draftPointsRef.current;
      draftPointsRef.current = [];
      setDraftPoints([]);
      if (raw.length < 2 || tool === "eraser") return;
      const simplified = simplifyStrokePoints(raw, tool === "highlighter" ? 3.5 : 2.2);
      if (simplified.length < 2) return;
      const effectiveWidth = tool === "highlighter" ? Math.max(14, strokeWidth * 3.2) : strokeWidth;
      onCommitStroke({
        points: simplified,
        color,
        width: effectiveWidth,
        kind: tool,
        opacity: tool === "highlighter" ? 0.34 : 0.94,
      });
    },
    [tool, strokeWidth, color, onCommitStroke],
  );

  const activeDraftStroke: BoardStroke | null =
    draftPoints.length >= 2 && tool !== "eraser"
      ? {
          id: "__draft__",
          points: draftPoints,
          color,
          width: tool === "highlighter" ? Math.max(14, strokeWidth * 3.2) : strokeWidth,
          kind: tool,
          opacity: tool === "highlighter" ? 0.34 : 0.94,
        }
      : null;

  return (
    <>
      <svg
        aria-hidden="true"
        className="v2-board-drawing-svg pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        style={{ zIndex: 4 }}
      >
        <g transform={`translate(${vx} ${vy}) scale(${zoom})`}>
          {strokes.map((stroke) => renderStrokeElement(stroke, isDark))}
          {activeDraftStroke ? renderStrokeElement(activeDraftStroke, isDark) : null}
        </g>
      </svg>

      {active ? (
        <div
          role="application"
          aria-label="自由手绘涂鸦层"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={
            tool === "eraser"
              ? "v2-board-drawing-capture is-eraser"
              : "v2-board-drawing-capture is-drawing"
          }
        />
      ) : null}
    </>
  );
});
