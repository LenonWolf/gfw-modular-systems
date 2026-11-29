import {
  getCompassLabelPosition,
  getCompassNorthPoints,
  getCompassSouthLine,
  getCompassTicks,
} from "@/lib/mapas/compass";
import { COMPASS_STYLE } from "@/lib/mapas/map-visual-style";

export function CompassRoseGlyph({
  x = 0,
  y = 0,
  size = COMPASS_STYLE.size,
}: {
  x?: number;
  y?: number;
  size?: number;
}) {
  const scale = size / COMPASS_STYLE.size;
  const ticks = getCompassTicks();
  const north = getCompassNorthPoints();
  const [southStart, southEnd] = getCompassSouthLine();
  const label = getCompassLabelPosition();
  return (
    <g
      data-compass="rose"
      transform={`translate(${x} ${y}) scale(${scale})`}
      aria-hidden="true"
      pointerEvents="none"
    >
      <circle
        cx={COMPASS_STYLE.centerX}
        cy={COMPASS_STYLE.centerY}
        r={COMPASS_STYLE.radius}
        fill={COMPASS_STYLE.disc}
        stroke={COMPASS_STYLE.discStroke}
        strokeWidth={COMPASS_STYLE.discStrokeWidth}
      />
      <circle
        cx={COMPASS_STYLE.centerX}
        cy={COMPASS_STYLE.centerY}
        r={COMPASS_STYLE.ringRadius}
        fill="none"
        stroke={COMPASS_STYLE.ring}
        strokeWidth={COMPASS_STYLE.ringStrokeWidth}
      />
      {ticks.map((tick, index) => (
        <line
          key={`tick-${index}`}
          x1={tick.start.x}
          y1={tick.start.y}
          x2={tick.end.x}
          y2={tick.end.y}
          stroke={tick.major ? COMPASS_STYLE.majorTick : COMPASS_STYLE.minorTick}
          strokeWidth={
            tick.major ? COMPASS_STYLE.majorTickWidth : COMPASS_STYLE.minorTickWidth
          }
        />
      ))}
      <line
        x1={southStart.x}
        y1={southStart.y}
        x2={southEnd.x}
        y2={southEnd.y}
        stroke={COMPASS_STYLE.south}
        strokeWidth={COMPASS_STYLE.southWidth}
        strokeLinecap="round"
      />
      <polygon
        points={north.map((point) => `${point.x},${point.y}`).join(" ")}
        fill={COMPASS_STYLE.north}
        stroke={COMPASS_STYLE.northStroke}
        strokeWidth={COMPASS_STYLE.northStrokeWidth}
      />
      <text
        x={label.x}
        y={label.y}
        textAnchor="middle"
        dominantBaseline="central"
        fill={COMPASS_STYLE.label}
        fontFamily={COMPASS_STYLE.labelFontFamily}
        fontSize={COMPASS_STYLE.labelFontSize}
        fontWeight={700}
      >
        N
      </text>
    </g>
  );
}

export function CompassRose({
  size = 48,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${COMPASS_STYLE.size} ${COMPASS_STYLE.size}`}
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <CompassRoseGlyph />
    </svg>
  );
}
