import { memo, type KeyboardEvent } from "react";
import { CompassRoseGlyph } from "@/components/map/compass-rose";
import { doorArcPath, getDoorVisual } from "@/lib/mapas/doors";
import { getLabelLayout } from "@/lib/mapas/labels";
import {
  DOOR_STYLE,
  LABEL_STYLE,
  MAP_PALETTE,
} from "@/lib/mapas/map-visual-style";
import type {
  PanelArea,
  PanelDoor,
  PanelMap,
  PanelShape,
} from "./panel-data";

const DEMO_WIDTH = 600;
const DEMO_HEIGHT = 350;

function DoorMark({ points, door }: { points: number[]; door: PanelDoor }) {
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

function ShapeLabel({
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

function realMap(
  map: PanelMap,
  areas: PanelArea[],
  selected: string | undefined,
  onSelect: ((id: string) => void) | undefined
) {
  const width = map.width ?? 900;
  const height = map.height ?? 600;
  const shapes = map.shapes ?? [];
  const grid = `grid-preview-${map.id}`;
  const compassSize = 64;
  return (
    <>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full bg-mint/20"
        role={onSelect ? "group" : "img"}
        aria-label={`Mapa guardado ${map.name} en modo de solo lectura.`}
      >
        <title>{map.name}</title>
        <defs>
          <pattern
            id={grid}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M20 0H0V20"
              fill="none"
              className="stroke-forest/15"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width={width} height={height} fill={`url(#${grid})`} />
        {map.imageSrc ? (
          <image
            href={map.imageSrc}
            width={width}
            height={height}
            preserveAspectRatio="none"
          />
        ) : null}
        {shapes.map((shape) => {
          const isSelected = Boolean(selected && shape.areaId === selected);
          const pointsStr = Array.from(
            { length: shape.points.length / 2 },
            (_, index) =>
              `${shape.points[index * 2]},${shape.points[index * 2 + 1]}`
          ).join(" ");
          const choose =
            shape.areaId && onSelect ? () => onSelect(shape.areaId!) : undefined;
          const keyboard =
            shape.areaId && onSelect
              ? (event: KeyboardEvent<SVGGElement>) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(shape.areaId!);
                  }
                }
              : undefined;
          const areaName = areas.find((area) => area.id === shape.areaId)?.name;
          const doors =
            shape.kind === "line"
              ? null
              : (shape.doors ?? []).map((door) => (
                  <DoorMark key={door.id} points={shape.points} door={door} />
                ));
          const label = (
            <ShapeLabel
              shape={shape}
              areaName={areaName}
              width={width}
              height={height}
            />
          );
          const accessibilityProps = {
            role: choose ? ("button" as const) : undefined,
            tabIndex: choose ? 0 : undefined,
            "aria-label": choose
              ? `Seleccionar área ${areaName ?? "del mapa"}`
              : undefined,
            onClick: choose,
            onKeyDown: keyboard,
            className: choose
              ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep"
              : "",
          };
          if (shape.kind === "line") {
            return (
              <g key={shape.id} {...accessibilityProps}>
                {choose && (
                  <polyline
                    points={pointsStr}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    pointerEvents="stroke"
                  />
                )}
                <polyline
                  points={pointsStr}
                  fill="none"
                  stroke={
                    isSelected ? MAP_PALETTE.deep : shape.fill ?? MAP_PALETTE.forest
                  }
                  strokeWidth={isSelected ? 4 : 2}
                />
                {label}
              </g>
            );
          }
          return (
            <g key={shape.id} {...accessibilityProps}>
              <polygon
                points={pointsStr}
                fill={
                  isSelected ? MAP_PALETTE.deep : shape.fill ?? MAP_PALETTE.mint
                }
                stroke={
                  isSelected ? MAP_PALETTE.deep : MAP_PALETTE.forest
                }
                strokeWidth={isSelected ? 3 : 1.5}
              />
              {doors}
              {label}
            </g>
          );
        })}
        <rect
          width={width}
          height={height}
          fill="none"
          className="stroke-forest"
          strokeWidth={4}
        />
        <CompassRoseGlyph
          x={Math.max(4, width - compassSize - 20)}
          y={Math.max(4, height - compassSize - 20)}
          size={compassSize}
        />
        {!shapes.length && (
          <text
            x={width / 2}
            y={height / 2}
            textAnchor="middle"
            className="fill-forest text-lg"
          >
            Mapa sin figuras
          </text>
        )}
      </svg>
      <figcaption className="border-t border-forest/30 px-4 py-3 text-xs leading-5">
        Vista de solo lectura · {width} × {height} px. Abre el editor para
        modificarlo.
      </figcaption>
    </>
  );
}

function demoMap(
  map: PanelMap,
  areas: PanelArea[],
  selected: string | undefined,
  onSelect: ((id: string) => void) | undefined
) {
  return (
    <>
      <svg
        viewBox={`0 0 ${DEMO_WIDTH} ${DEMO_HEIGHT}`}
        className="block w-full"
        // con áreas seleccionables, "img" volvería presentacionales a sus botones (axe nested-interactive)
        role={onSelect ? "group" : "img"}
        aria-label={`Plano esquemático de ${map.name}. Consulta las áreas en la lista de información.`}
      >
        <defs>
          <pattern
            id={`grid-${map.id}`}
            width="25"
            height="25"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M25 0H0V25"
              fill="none"
              className="stroke-forest/15"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect
          width={DEMO_WIDTH}
          height={DEMO_HEIGHT}
          fill={`url(#grid-${map.id})`}
        />
        <rect
          x="35"
          y="20"
          width="525"
          height="310"
          rx="9"
          className="fill-mint/30 stroke-forest"
          strokeWidth="2"
        />
        <path
          d="M260 330v-90h65M285 175h260"
          className="stroke-forest/50"
          strokeWidth="2"
          strokeDasharray="5 5"
          fill="none"
        />
        {areas.map((area, index) => (
          <g
            key={area.id}
            role={onSelect ? "button" : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-label={
              onSelect ? `Seleccionar área ${area.name}` : undefined
            }
            onKeyDown={(event) => {
              if (onSelect && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                onSelect(area.id);
              }
            }}
            onClick={() => onSelect?.(area.id)}
            className={
              onSelect
                ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-deep"
                : ""
            }
          >
            <rect
              x={area.x}
              y={area.y}
              width={area.width}
              height={area.height}
              rx="5"
              className={
                selected === area.id
                  ? "fill-deep stroke-deep"
                  : "fill-mint stroke-forest"
              }
              strokeWidth={selected === area.id ? 3 : 1.5}
            />
            <text
              x={area.x + 15}
              y={area.y + 28}
              className={`font-mono text-xs ${selected === area.id ? "fill-mint" : "fill-deep"}`}
            >
              {String(index + 1).padStart(2, "0")}
            </text>
            <text
              x={area.x + 15}
              y={area.y + area.height - 20}
              className={`text-[13px] ${selected === area.id ? "fill-mint" : "fill-deep"}`}
            >
              {area.name}
            </text>
          </g>
        ))}
        <text x="278" y="315" className="fill-deep font-mono text-[10px]">
          ACCESO
        </text>
        <CompassRoseGlyph x={DEMO_WIDTH - 84} y={16} size={64} />
      </svg>
      <figcaption className="border-t border-forest/30 px-4 py-3 text-xs leading-5">
        Consulta visual · No representa coordenadas reales ni un editor
        cartográfico.
      </figcaption>
    </>
  );
}

// memo: la tarjeta del mapa (SVG con todas las figuras) solo se vuelve a dibujar si cambian sus datos o la selección
export const MapPreview = memo(function MapPreview({
  map,
  areas,
  selected,
  onSelect,
}: {
  map: PanelMap;
  areas: PanelArea[];
  selected?: string;
  onSelect?: (id: string) => void;
}) {
  const stored = Array.isArray(map.shapes);
  return (
    <figure className="min-w-0 overflow-hidden rounded-xl border border-forest bg-sage">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-forest/30 px-4 py-3 text-xs">
        <span className="font-medium">{map.name}</span>
        <span>
          {stored ? "Mapa guardado · Solo lectura" : "Esquema de ejemplo"}
        </span>
      </div>
      {stored
        ? realMap(map, areas, selected, onSelect)
        : demoMap(map, areas, selected, onSelect)}
    </figure>
  );
});
