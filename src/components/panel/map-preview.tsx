import { memo } from "react";
import type { PanelArea, PanelMap } from "./panel-data";
import { demoMap } from "./map-preview/demo-map";
import { realMap } from "./map-preview/real-map";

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
