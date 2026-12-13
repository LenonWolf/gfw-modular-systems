import type { KeyboardEvent } from "react";
import { CompassRoseGlyph } from "@/components/map/compass-rose";
import { MAP_PALETTE } from "@/lib/mapas/map-visual-style";
import type { PanelArea, PanelMap } from "../panel-data";
import { DoorMark, ShapeLabel } from "./map-preview-marks";

// Vista previa de un mapa guardado: figuras, puertas y etiquetas a escala real, en solo lectura
export function realMap(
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
