import { CompassRoseGlyph } from "@/components/map/compass-rose";
import type { PanelArea, PanelMap } from "../panel-data";

const DEMO_WIDTH = 600;
const DEMO_HEIGHT = 350;

// Esquema de ejemplo para el modo demostración (sin figuras guardadas)
export function demoMap(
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

