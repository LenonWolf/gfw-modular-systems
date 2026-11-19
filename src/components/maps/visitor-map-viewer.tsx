"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { MapDrawing } from "./map-drawing";
import type { MapAreaInfo, VisitorMapData } from "@/lib/contracts/map-viewer";

const button = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-forest bg-mint px-4 py-2 text-sm font-medium text-deep transition-colors hover:bg-forest hover:text-mint focus-visible:outline-deep disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";

function AreaImage({ area }: { area: MapAreaInfo }) {
  const [failed, setFailed] = useState(false);
  if (!area.imageSrc || failed) return <p className="mt-4 rounded-lg border border-dashed border-forest bg-sage p-4 text-sm text-deep">{failed ? "No se pudo cargar la imagen del área." : "Esta área no tiene imagen."}</p>;
  return <Image src={area.imageSrc} alt={`Imagen de ${area.name}`} unoptimized width={800} height={600} onError={() => setFailed(true)} className="mt-4 h-auto max-h-80 w-full rounded-lg border border-forest bg-sage object-contain" />;
}

/** Visor de presentación. El contenedor proporciona únicamente datos autorizados. */
export function VisitorMapViewer({ map }: { map: VisitorMapData | null }) {
  if (!map || !Number.isFinite(map.width ?? 900) || !Number.isFinite(map.height ?? 600) || (map.width ?? 900) <= 0 || (map.height ?? 600) <= 0) {
    return <p role="status" className="rounded-xl border border-dashed border-forest bg-sage p-6 text-sm text-deep">No hay un mapa disponible para consultar.</p>;
  }
  return <LoadedMap key={map.id} map={map} />;
}

function LoadedMap({ map }: { map: VisitorMapData }) {
  const prefix = useId();
  const [selected, setSelected] = useState<string>();
  const [zoom, setZoom] = useState(0);
  const [failedBackground, setFailedBackground] = useState<string | null>(null);
  const areaList = useRef<HTMLElement>(null);
  const scale = 1 + zoom * 0.5;
  const active = map.areas.find((area) => area.id === selected)?.id;

  function selectFromMap(id: string) {
    setSelected(id);
    requestAnimationFrame(() => {
      const card = areaList.current?.querySelectorAll<HTMLElement>("article");
      const index = map.areas.findIndex((area) => area.id === id);
      const element = index >= 0 ? card?.[index] : undefined;
      element?.focus({ preventScroll: true });
      element?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
    });
  }

  return <section aria-labelledby={`${prefix}-title`} className="min-w-0 rounded-2xl border border-forest/40 bg-sage p-4 text-deep sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h2 id={`${prefix}-title`} className="break-words text-2xl font-medium">{map.name}</h2>{map.description && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{map.description}</p>}</div>
      <span className="rounded-full border border-forest bg-mint px-3 py-2 text-xs font-medium">Solo consulta</span>
    </header>
    <div className="mt-5 grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
      <div className="min-w-0">
        <div role="group" aria-label="Controles del mapa" className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" className={button} aria-label="Alejar mapa" disabled={zoom === 0} onClick={() => setZoom((n) => Math.max(0, n - 1))}>−</button>
          <output aria-live="polite" aria-label="Nivel de zoom" className="min-w-14 text-center font-mono text-sm">{Math.round(scale * 100)}%</output>
          <button type="button" className={button} aria-label="Acercar mapa" disabled={zoom === 4} onClick={() => setZoom((n) => Math.min(4, n + 1))}>+</button>
          <button type="button" className={button} disabled={zoom === 0} onClick={() => setZoom(0)}>Ajustar mapa</button>
        </div>
        <div role="region" aria-label="Plano del recinto" tabIndex={0} className="max-h-[70svh] overflow-auto rounded-xl border border-forest bg-mint/20">
          <div style={{ width: `${scale * 100}%` }} data-testid="visitor-map-surface">
            <MapDrawing map={map} areas={map.areas} selected={active} onSelect={selectFromMap} onImageError={() => setFailedBackground(map.imageSrc ?? null)} />
          </div>
        </div>
        {map.imageSrc && failedBackground === map.imageSrc && <p role="status" className="mt-3 rounded-lg border border-forest bg-mint p-3 text-sm">No se pudo cargar el fondo. Puedes seguir consultando las figuras y áreas.</p>}
        <p className="mt-3 text-xs leading-6">Selecciona un área en el plano o en la lista. Acerca el mapa y desplázate para ver más detalle.</p>
      </div>
      <section ref={areaList} aria-labelledby={`${prefix}-areas`} className="min-w-0 rounded-xl border border-forest/40 bg-mint/30 p-4">
        <h3 id={`${prefix}-areas`} className="text-lg font-medium">Áreas del mapa</h3>
        {!map.areas.length ? <p className="mt-3 text-sm leading-7">Este mapa no tiene información de áreas.</p> : <div className="mt-4 grid gap-3">
          {map.areas.map((area, index) => {
            const open = active === area.id;
            return <article key={area.id} tabIndex={-1} className={`min-w-0 scroll-mt-4 rounded-lg border p-3 ${open ? "border-deep bg-mint" : "border-forest bg-sage"}`}>
              <h4><button type="button" aria-expanded={open} aria-controls={`${prefix}-area-${index}`} onClick={() => setSelected(open ? undefined : area.id)} className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left text-sm font-semibold">
                <span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 break-words">{area.name}</span><span aria-hidden="true" className="ml-auto">{open ? "−" : "+"}</span>
              </button></h4>
              <div id={`${prefix}-area-${index}`} hidden={!open}>
                {open && <><AreaImage key={area.imageSrc ?? "empty"} area={area} /><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{area.description || "Sin descripción."}</p></>}
              </div>
            </article>;
          })}
        </div>}
      </section>
    </div>
  </section>;
}
