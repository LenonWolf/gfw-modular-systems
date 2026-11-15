import type { KeyboardEvent } from "react";
import type { PanelArea, PanelMap } from "./panel-data";

const DEMO_WIDTH = 600;
const DEMO_HEIGHT = 350;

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
        const points = Array.from({ length: shape.points.length / 2 }, (_, index) => `${shape.points[index * 2]},${shape.points[index * 2 + 1]}`).join(" ");
        const choose = shape.areaId && onSelect ? () => onSelect(shape.areaId!) : undefined;
        const keyboard = shape.areaId && onSelect ? (event: KeyboardEvent<SVGGElement>) => {
          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(shape.areaId!); }
        } : undefined;
        const areaName = areas.find((area) => area.id === shape.areaId)?.name;
        if (shape.kind === "line") return <polyline key={shape.id} points={points} fill="none" stroke={isSelected ? "#113323" : shape.fill ?? "#315C48"} strokeWidth={isSelected ? 4 : 2} />;
        return <g key={shape.id} role={choose ? "button" : undefined} tabIndex={choose ? 0 : undefined} aria-label={choose ? `Seleccionar área ${areaName ?? "del mapa"}` : undefined} onClick={choose} onKeyDown={keyboard} className={choose ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep" : ""}>
          <polygon points={points} fill={isSelected ? "#113323" : shape.fill ?? "#A4F4CF"} stroke={isSelected ? "#113323" : "#315C48"} strokeWidth={isSelected ? 3 : 1.5} />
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
    <svg viewBox={`0 0 ${DEMO_WIDTH} ${DEMO_HEIGHT}`} className="block w-full" role="img" aria-label={`Plano esquemático de ${map.name}. Selecciona un área en la lista inferior.`}>
      <defs><pattern id={`grid-${map.id}`} width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" className="stroke-forest/15" strokeWidth="0.7" /></pattern></defs>
      <rect width={DEMO_WIDTH} height={DEMO_HEIGHT} fill={`url(#grid-${map.id})`} />
      <rect x="35" y="20" width="525" height="310" rx="9" className="fill-mint/30 stroke-forest" strokeWidth="2" />
      <path d="M260 330v-90h65M285 175h260" className="stroke-forest/50" strokeWidth="2" strokeDasharray="5 5" fill="none" />
      {areas.map((area, index) => <g key={area.id} onClick={() => onSelect?.(area.id)} className={onSelect ? "cursor-pointer" : ""}>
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
