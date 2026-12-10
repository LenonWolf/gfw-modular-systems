"use client";

import { memo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { PanelArea, PanelModule } from "./panel-data";

function AreaImage({ area }: { area: PanelArea }) {
  const [failed, setFailed] = useState(false);
  return area.imageSrc && !failed
    ? <Image src={area.imageSrc} alt={`Imagen de ${area.name}`} unoptimized width={800} height={600} onError={() => setFailed(true)} className="mt-4 h-auto max-h-80 w-full rounded-xl border border-forest/40 bg-sage object-contain" />
    : <p className="mt-4 rounded-xl border border-dashed border-forest bg-sage p-5 text-sm text-deep">{failed ? "No se pudo cargar la imagen del área." : "Sin imagen del área."}</p>;
}

// memo: al elegir otra área solo se dibujan de nuevo la que se abre y la que se cierra
const AreaCard = memo(function AreaCard({ area, index, isSelected, modules, preview, onSelect, openModule }: {
  area: PanelArea; index: number; isSelected: boolean; modules: PanelModule[] | null; preview: boolean;
  onSelect: (id: string | undefined) => void; openModule: (id: string) => void;
}) {
  const linked = modules?.filter((item) => item.areaId === area.id) ?? [];
  const toggle = () => onSelect(isSelected ? undefined : area.id);
  return <article id={`panel-area-${area.id}`} tabIndex={-1} aria-labelledby={`panel-area-title-${area.id}`} className={`min-w-0 scroll-mt-6 rounded-xl border p-4 ${isSelected ? "border-deep bg-mint ring-2 ring-forest" : "border-forest/40 bg-sage"}`}>
    <h3 id={`panel-area-title-${area.id}`}><button type="button" aria-label={`${String(index + 1).padStart(2, "0")} ${area.name}`} aria-pressed={isSelected} aria-expanded={isSelected} aria-controls={`panel-area-info-${area.id}`} onClick={toggle} className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left font-semibold"><span className="font-mono text-xs">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 break-words">{area.name}</span><span className="ml-auto" aria-hidden="true">{isSelected ? "−" : "+"}</span></button></h3>
    <button type="button" aria-label={`${isSelected ? "Ocultar" : "Mostrar"} información de ${area.name}`} aria-expanded={isSelected} aria-controls={`panel-area-info-${area.id}`} onClick={toggle} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-forest bg-mint px-4 py-2 text-sm font-medium text-deep transition-colors hover:bg-forest hover:text-mint motion-reduce:transition-none">{isSelected ? "Ocultar información" : "Mostrar información"}</button>
    <div id={`panel-area-info-${area.id}`} hidden={!isSelected}>
    <AreaImage key={area.imageSrc ?? "empty"} area={area} />
    <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{area.description || "Sin descripción."}</p>
    {!preview && <Link href={`/mapa/areas/${encodeURIComponent(area.id)}?mapa=${encodeURIComponent(area.mapId)}`} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg border border-forest bg-forest px-4 py-2 text-sm font-medium text-mint transition-colors hover:bg-deep motion-reduce:transition-none" aria-label={`Editar información de ${area.name}`}>Editar información <span aria-hidden="true" className="ml-2">↗</span></Link>}
    {linked.length > 0 && <div className="mt-5 border-t border-forest/30 pt-4"><h4 className="text-sm font-semibold">Módulos vinculados</h4><div className="mt-3 grid gap-2">{linked.map((item) => <button type="button" key={item.id} onClick={() => openModule(item.id)} className="min-h-11 rounded-lg border border-forest px-4 py-2 text-left text-sm hover:bg-mint motion-reduce:transition-none">{item.title} →</button>)}</div></div>}
    {!linked.length && <p className="mt-4 text-xs leading-6">{!modules ? "Los módulos informativos aún no están disponibles." : preview ? "Esta área no tiene módulos de ejemplo." : "Esta área no tiene módulos vinculados."}</p>}
    </div>
  </article>;
});

export function PanelAreas({ areas, modules, selected, preview, onSelect, openModule }: {
  areas: PanelArea[]; modules: PanelModule[] | null; selected?: string; preview: boolean;
  onSelect: (id: string | undefined) => void; openModule: (id: string) => void;
}) {
  return <section aria-labelledby="panel-areas-title" className="min-w-0 rounded-2xl border border-forest/35 bg-mint/30 p-5 text-deep sm:p-6">
    <h2 id="panel-areas-title" className="text-lg font-medium">Áreas del mapa</h2>
    <p className="mt-2 text-sm leading-7">Abre un área para consultar su información.</p>
    {!areas.length ? <p role="status" className="mt-5 rounded-xl border border-dashed border-forest p-5 text-sm">Este mapa no tiene áreas {preview ? "de ejemplo" : "guardadas"}.</p> : <div className="mt-5 grid gap-5">
      {areas.map((area, index) => <AreaCard key={area.id} area={area} index={index} isSelected={selected === area.id} modules={modules} preview={preview} onSelect={onSelect} openModule={openModule} />)}
    </div>}
  </section>;
}
