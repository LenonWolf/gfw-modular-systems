import { doorArcPath, getDoorVisual } from "@/lib/mapas/doors";
import { getLabelLayout } from "@/lib/mapas/labels";
import { DOOR_STYLE, LABEL_STYLE } from "@/lib/mapas/map-visual-style";
import type { PanelDoor, PanelShape } from "../panel-data";

// Marcas comunes a la vista previa real y a la de ejemplo: puertas y etiquetas de áreas
export function DoorMark({ points, door }: { points: number[]; door: PanelDoor }) {
  const visual = getDoorVisual(points, door);
  if (!visual) return null;
  const { hinge, end, tip, width } = visual;
  const arc = doorArcPath(hinge, width, tip, end);
  return (
    <g aria-hidden="true" pointerEvents="none">
      <line
        x1={hinge.x}
        y1={hinge.y}
        x2={end.x}
        y2={end.y}
        stroke={DOOR_STYLE.halo}
        strokeWidth={DOOR_STYLE.barWidth + DOOR_STYLE.barHaloExtra}
        strokeLinecap="round"
      />
      <line
        x1={hinge.x}
        y1={hinge.y}
        x2={end.x}
        y2={end.y}
        stroke={DOOR_STYLE.accent}
        strokeWidth={DOOR_STYLE.barWidth}
        strokeLinecap="round"
      />
      <path
        d={arc}
        fill="none"
        stroke={DOOR_STYLE.halo}
        strokeWidth={DOOR_STYLE.arcHaloWidth}
      />
      <path
        d={arc}
        fill="none"
        stroke={DOOR_STYLE.accent}
        strokeWidth={DOOR_STYLE.arcWidth}
      />
      <line
        x1={hinge.x}
        y1={hinge.y}
        x2={tip.x}
        y2={tip.y}
        stroke={DOOR_STYLE.halo}
        strokeWidth={DOOR_STYLE.leafHaloWidth}
        strokeLinecap="round"
      />
      <line
        x1={hinge.x}
        y1={hinge.y}
        x2={tip.x}
        y2={tip.y}
        stroke={DOOR_STYLE.accent}
        strokeWidth={DOOR_STYLE.leafWidth}
        strokeLinecap="round"
      />
      <circle
        cx={hinge.x}
        cy={hinge.y}
        r={DOOR_STYLE.hingeRadius}
        fill={DOOR_STYLE.accent}
        stroke={DOOR_STYLE.halo}
        strokeWidth={DOOR_STYLE.hingeStrokeWidth}
      />
    </g>
  );
}

export function ShapeLabel({
  shape,
  areaName,
  width,
  height,
}: {
  shape: PanelShape;
  areaName?: string;
  width: number;
  height: number;
}) {
  if (!areaName) return null;
  const layout = getLabelLayout(
    { kind: shape.kind, points: shape.points, name: areaName },
    { x: 0, y: 0, width, height }
  );
  if (!layout.visible) return null;
  const lineHeight = layout.fontSize * LABEL_STYLE.lineHeight;
  const firstY =
    layout.y + layout.height / 2 - ((layout.lines.length - 1) * lineHeight) / 2;
  return (
    <g aria-hidden="true" pointerEvents="none">
      <rect
        x={layout.x}
        y={layout.y}
        width={layout.width}
        height={layout.height}
        rx={LABEL_STYLE.radius}
        fill={LABEL_STYLE.fill}
        stroke={LABEL_STYLE.stroke}
        strokeWidth={LABEL_STYLE.strokeWidth}
      />
      <text
        textAnchor="middle"
        fontSize={layout.fontSize}
        fontWeight={700}
        fill={LABEL_STYLE.text}
      >
        {layout.lines.map((line, index) => (
          <tspan
            key={`${line}-${index}`}
            x={layout.x + layout.width / 2}
            y={firstY + index * lineHeight}
          >
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}
