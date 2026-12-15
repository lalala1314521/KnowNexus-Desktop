import { memo } from "react";
import { useViewport } from "@xyflow/react";
import {
  computeSmartSnap,
  type SmartSnapResult,
  type SnapBox,
  type SnapGuideLine,
} from "../../lib/boardSnapUtils";

export { computeSmartSnap, type SmartSnapResult, type SnapBox, type SnapGuideLine };

export type BoardSnapGuidesProps = {
  guides: ReadonlyArray<SnapGuideLine>;
};

/**
 * Viewport-aligned SVG hairline dashed alignment guides rendered during live card dragging.
 * Cleared immediately on drag stop with zero DOM overhead while idle.
 */
export const BoardSnapGuides = memo(function BoardSnapGuides({ guides }: BoardSnapGuidesProps) {
  const { x: vx, y: vy, zoom } = useViewport();

  if (guides.length === 0) return null;

  const safeZoom = Math.max(0.25, zoom);
  const strokeWidth = 1 / safeZoom;
  const dash = 4 / safeZoom;
  const dotRadius = 2.2 / safeZoom;

  return (
    <svg
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className="v2-board-snap-guides pointer-events-none absolute inset-0 h-full w-full overflow-visible"
    >
      <g transform={`translate(${vx} ${vy}) scale(${zoom})`}>
        {guides.map((guide, index) =>
          guide.orientation === "vertical" ? (
            <g key={`v-${guide.coord}-${index}`}>
              <line
                x1={guide.coord}
                y1={guide.from}
                x2={guide.coord}
                y2={guide.to}
                stroke="var(--accent)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${dash}`}
                strokeOpacity={0.85}
              />
              <circle
                cx={guide.coord}
                cy={guide.from}
                r={dotRadius}
                fill="var(--accent)"
                fillOpacity={0.75}
              />
              <circle
                cx={guide.coord}
                cy={guide.to}
                r={dotRadius}
                fill="var(--accent)"
                fillOpacity={0.75}
              />
            </g>
          ) : (
            <g key={`h-${guide.coord}-${index}`}>
              <line
                x1={guide.from}
                y1={guide.coord}
                x2={guide.to}
                y2={guide.coord}
                stroke="var(--accent)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${dash}`}
                strokeOpacity={0.85}
              />
              <circle
                cx={guide.from}
                cy={guide.coord}
                r={dotRadius}
                fill="var(--accent)"
                fillOpacity={0.75}
              />
              <circle
                cx={guide.to}
                cy={guide.coord}
                r={dotRadius}
                fill="var(--accent)"
                fillOpacity={0.75}
              />
            </g>
          ),
        )}
      </g>
    </svg>
  );
});
