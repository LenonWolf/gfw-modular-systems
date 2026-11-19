import type { KeyboardEvent } from "react";
import type { PanelArea, PanelDoor, PanelMap } from "./panel-data";

const DEMO_WIDTH = 600;
const DEMO_HEIGHT = 350;

function edgePoints(points: number[], edge: number) {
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

function centroid(points: number[]) {
  const count = Math.floor(points.length / 2);
  if (!count) return { x: 0, y: 0 };
  let x = 0, y = 0;
  for (let i = 0; i < count; i++) { x += points[i * 2]; y += points[i * 2 + 1]; }
  return { x: x / count, y: y / count };
}

function doorVisual(points: number[], door: PanelDoor) {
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

function realMap(map: PanelMap, areas: PanelArea[], selected: string | undefined, onSelect: ((id: string) => void) | undefined) {
  const width = map.width ?? 900;
  const height = map.height ?? 600;
  const shapes = map.shapes ?? [];
  const grid = `grid-preview-${map.id}`;
  return <>
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full bg-mint/20" role={onSelect ? "group" : "img"} aria-label={`Mapa guardado ${map.name} en modo de solo lectura.`}>
      <title>{map.name}</title>
      <defs><pattern id={grid} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" className="stroke-forest/15" strokeWidth="0.6" /></pattern></defs>
      <rect width={width} height={height} fill={`url(#${grid})`} />
      {map.imageSrc ? <image href={map.imageSrc} width={width} height={height} preserveAspectRatio="none" /> : null}
      {shapes.map((shape) => {
        const isSelected = Boolean(selected && shape.areaId === selected);
        const pointsStr = Array.from({ length: shape.points.length / 2 }, (_, index) => `${shape.points[index * 2]},${shape.points[index * 2 + 1]}`).join(" ");
        const choose = shape.areaId && onSelect ? () => onSelect(shape.areaId!) : undefined;
        const keyboard = shape.areaId && onSelect ? (event: KeyboardEvent<SVGGElement>) => {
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
    <figcaption className="border-t border-forest/30 px-4 py-3 text-xs leading-5">Vista de solo lectura · {width} × {height} px. Abre el editor para modificarlo.</figcaption>
  </>;
}

function demoMap(map: PanelMap, areas: PanelArea[], selected: string | undefined, onSelect: ((id: string) => void) | undefined) {
  return <>
    <svg viewBox={`0 0 ${DEMO_WIDTH} ${DEMO_HEIGHT}`} className="block w-full" role="img" aria-label={`Plano esquemático de ${map.name}. Consulta las áreas en la lista de información.`}>
      <defs><pattern id={`grid-${map.id}`} width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" className="stroke-forest/15" strokeWidth="0.7" /></pattern></defs>
      <rect width={DEMO_WIDTH} height={DEMO_HEIGHT} fill={`url(#grid-${map.id})`} />
      <rect x="35" y="20" width="525" height="310" rx="9" className="fill-mint/30 stroke-forest" strokeWidth="2" />
      <path d="M260 330v-90h65M285 175h260" className="stroke-forest/50" strokeWidth="2" strokeDasharray="5 5" fill="none" />
      {areas.map((area, index) => <g key={area.id} role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={onSelect ? `Seleccionar área ${area.name}` : undefined} onKeyDown={(event) => { if (onSelect && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onSelect(area.id); } }} onClick={() => onSelect?.(area.id)} className={onSelect ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-deep" : ""}>
        <rect x={area.x} y={area.y} width={area.width} height={area.height} rx="5" className={selected === area.id ? "fill-deep stroke-deep" : "fill-mint stroke-forest"} strokeWidth={selected === area.id ? 3 : 1.5} />
        <text x={area.x + 15} y={area.y + 28} className={`font-mono text-xs ${selected === area.id ? "fill-mint" : "fill-deep"}`}>{String(index + 1).padStart(2, "0")}</text>
        <text x={area.x + 15} y={area.y + area.height - 20} className={`text-[13px] ${selected === area.id ? "fill-mint" : "fill-deep"}`}>{area.name}</text>
      </g>)}
      <text x="278" y="315" className="fill-deep font-mono text-[10px]">ACCESO</text>
      <path d="M575 55V30m-5 7 5-7 5 7" className="stroke-deep" fill="none" strokeWidth="1.5" /><text x="571" y="21" className="fill-deep text-[10px]">N</text>
    </svg>
    <figcaption className="border-t border-forest/30 px-4 py-3 text-xs leading-5">Consulta visual · No representa coordenadas reales ni un editor cartográfico.</figcaption>
  </>;
}

export function MapPreview({ map, areas, selected, onSelect }: { map: PanelMap; areas: PanelArea[]; selected?: string; onSelect?: (id: string) => void }) {
  const stored = Array.isArray(map.shapes);
  return <figure className="min-w-0 overflow-hidden rounded-xl border border-forest bg-sage">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-forest/30 px-4 py-3 text-xs"><span className="font-medium">{map.name}</span><span>{stored ? "Mapa guardado · Solo lectura" : "Esquema de ejemplo"}</span></div>
    {stored ? realMap(map, areas, selected, onSelect) : demoMap(map, areas, selected, onSelect)}
  </figure>;
}
