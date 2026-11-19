"use client";
import { useId, type KeyboardEvent } from "react";
import type { MapAreaInfo, MapDoor, ReadOnlyMapData } from "@/lib/contracts/map-viewer";

function edgePoints(points: readonly number[], edge: number) {
  const count = Math.floor(points.length / 2);
  if (count < 2) return null;
  const i = ((edge % count) + count) % count;
  const n = (i + 1) % count;
  const start = { x: points[i * 2], y: points[i * 2 + 1] };
  const end = { x: points[n * 2], y: points[n * 2 + 1] };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.5) return null;
  return { start, dir: { x: dx / length, y: dy / length }, length };
}

function centroid(points: readonly number[]) {
  const count = Math.floor(points.length / 2);
  if (!count) return { x: 0, y: 0 };
  let x = 0, y = 0;
  for (let i = 0; i < count; i++) { x += points[i * 2]; y += points[i * 2 + 1]; }
  return { x: x / count, y: y / count };
}

function doorVisual(points: readonly number[], door: MapDoor) {
  const edge = edgePoints(points, door.edge);
  if (!edge) return null;
  const width = Math.min(Math.max(8, door.width), edge.length);
  const offset = Math.min(Math.max(0, door.offset), Math.max(0, edge.length - width));
  const hinge = { x: edge.start.x + edge.dir.x * offset, y: edge.start.y + edge.dir.y * offset };
  const end = { x: edge.start.x + edge.dir.x * (offset + width), y: edge.start.y + edge.dir.y * (offset + width) };
  const left = { x: -edge.dir.y, y: edge.dir.x };
  const c = centroid(points);
  const cross = edge.dir.x * (c.y - hinge.y) - edge.dir.y * (c.x - hinge.x);
  const inner = cross >= 0 ? left : { x: -left.x, y: -left.y };
  const leaf = door.swing === 1 ? inner : { x: -inner.x, y: -inner.y };
  const tip = { x: hinge.x + leaf.x * width, y: hinge.y + leaf.y * width };
  return { hinge, end, tip, width };
}

function arcPath(hinge: { x: number; y: number }, radius: number, from: { x: number; y: number }, to: { x: number; y: number }) {
  const a1 = Math.atan2(from.y - hinge.y, from.x - hinge.x);
  const a2 = Math.atan2(to.y - hinge.y, to.x - hinge.x);
  let delta = a2 - a1;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const start = { x: hinge.x + Math.cos(a1) * radius, y: hinge.y + Math.sin(a1) * radius };
  const finish = { x: hinge.x + Math.cos(a1 + delta) * radius, y: hinge.y + Math.sin(a1 + delta) * radius };
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${Math.abs(delta) > Math.PI ? 1 : 0} ${delta > 0 ? 1 : 0} ${finish.x} ${finish.y}`;
}

export function MapDrawing({ map, areas, selected, onSelect, label, onImageError }: {
  map: ReadOnlyMapData;
  areas: readonly Pick<MapAreaInfo, "id" | "name">[];
  selected?: string;
  onSelect?: (id: string) => void;
  label?: string;
  onImageError?: () => void;
}) {
  const grid = useId();
  const width = map.width ?? 900;
  const height = map.height ?? 600;
  const shapes = map.shapes ?? [];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full bg-mint/20" role={onSelect ? "group" : "img"} aria-label={label ?? `Mapa ${map.name} en modo de solo lectura.`}>
      <title>{map.name}</title>
      <defs><pattern id={grid} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" className="stroke-forest/15" strokeWidth="0.6" /></pattern></defs>
      <rect width={width} height={height} fill={`url(#${grid})`} />
      {map.imageSrc ? <image href={map.imageSrc} width={width} height={height} preserveAspectRatio="none" onError={onImageError} /> : null}
      {shapes.map((shape) => {
        const isSelected = Boolean(selected && shape.areaId === selected);
        const pointsStr = Array.from({ length: shape.points.length / 2 }, (_, index) => `${shape.points[index * 2]},${shape.points[index * 2 + 1]}`).join(" ");
        const choose = shape.areaId && areas.some((area) => area.id === shape.areaId) && onSelect ? () => onSelect(shape.areaId!) : undefined;
        const keyboard = choose && shape.areaId && onSelect ? (event: KeyboardEvent<SVGGElement>) => {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(shape.areaId!); }
        } : undefined;
        const areaName = areas.find((area) => area.id === shape.areaId)?.name;
        const doors = shape.doors ?? [];
        const doorEls = doors.map((door) => {
          const v = doorVisual(shape.points, door);
          if (!v) return null;
          return <g key={door.id} aria-hidden="true">
            <line x1={v.hinge.x} y1={v.hinge.y} x2={v.end.x} y2={v.end.y} stroke="var(--mint)" strokeWidth={Math.max(3, v.width * 0.12)} />
            <path d={arcPath(v.hinge, v.width, v.tip, v.end)} fill="none" stroke="#315C48" strokeWidth={1.5} />
            <line x1={v.hinge.x} y1={v.hinge.y} x2={v.tip.x} y2={v.tip.y} stroke="#315C48" strokeWidth={2} strokeLinecap="round" />
            <circle cx={v.hinge.x} cy={v.hinge.y} r={2} fill="#315C48" />
          </g>;
        });
        if (shape.kind === "line") return <g key={shape.id} role={choose ? "button" : undefined} tabIndex={choose ? 0 : undefined} aria-label={choose ? `Seleccionar área ${areaName ?? "del mapa"}` : undefined} onClick={choose} onKeyDown={keyboard} className={choose ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep" : ""}>
          {choose && <polyline points={pointsStr} fill="none" stroke="transparent" strokeWidth={14} pointerEvents="stroke" />}
          <polyline points={pointsStr} fill="none" stroke={isSelected ? "#113323" : shape.fill ?? "#315C48"} strokeWidth={isSelected ? 4 : 2} />
        </g>;
        return <g key={shape.id} role={choose ? "button" : undefined} tabIndex={choose ? 0 : undefined} aria-label={choose ? `Seleccionar área ${areaName ?? "del mapa"}` : undefined} onClick={choose} onKeyDown={keyboard} className={choose ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep" : ""}>
          <polygon points={pointsStr} fill={isSelected ? "#113323" : shape.fill ?? "#A4F4CF"} stroke={isSelected ? "#113323" : "#315C48"} strokeWidth={isSelected ? 3 : 1.5} />
          {doorEls}
        </g>;
      })}
      <rect width={width} height={height} fill="none" className="stroke-forest" strokeWidth={4} />
      {!shapes.length && <text x={width / 2} y={height / 2} textAnchor="middle" className="fill-forest text-lg">Mapa sin figuras</text>}
    </svg>
  );
}
