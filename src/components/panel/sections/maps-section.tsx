"use client";

import Link from "next/link";
import { Card, Dropdown, colors, spacing } from "@lenonwolf/scre-design-system";
import type { PanelArea, PanelMap, PanelModule } from "../panel-data";
import { MapPreview } from "../map-preview";
import { PanelAreas } from "../panel-areas";
import { Empty, panelStyles } from "../panel-shared";

type MapsSectionProps = {
    preview: boolean;
    maps: PanelMap[];
    map?: PanelMap;
    mapId: string;
    areas: PanelArea[];
    areaId?: string;
    modules: PanelModule[] | null;
    onSelectMap: (mapId: string) => void;
    onSelectArea: (areaId: string | undefined) => void;
    onOpenModule: (moduleId: string) => void;
};

export function MapsSection({
    preview,
    maps,
    map,
    mapId,
    areas,
    areaId,
    modules,
    onSelectMap,
    onSelectArea,
    onOpenModule,
}: MapsSectionProps) {
    return (
        <div className="grid gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
            <Dropdown
            label={preview ? "Mapa de ejemplo" : "Mapa guardado"}
            options={maps.map((item) => ({ value: item.id, label: item.name }))}
            value={mapId}
            onChange={onSelectMap}
            className="w-full max-w-md"
            />
            <Link href="/mapa" className={panelStyles.control}>
            Abrir editor de mapas <span aria-hidden="true">↗</span>
            </Link>
        </div>

        {map ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
            <Card
                role="region"
                aria-label={map.name}
                className="min-w-0"
                style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
            >
                <h2 className="text-lg font-medium">{map.name}</h2>
                <p className="mt-2 mb-5 text-sm">{map.description}</p>
                <MapPreview map={map} areas={areas} selected={areaId} onSelect={onSelectArea} />
                <p className="mt-4 text-sm leading-7">
                Selecciona una figura para localizar su información en la lista de áreas.
                </p>
            </Card>
            <PanelAreas
                areas={areas}
                modules={modules}
                selected={areaId}
                preview={preview}
                onSelect={onSelectArea}
                openModule={onOpenModule}
            />
            </div>
        ) : (
            <Empty>
            {preview ? (
                "No hay mapas de ejemplo disponibles."
            ) : (
                <>
                Todavía no hay mapas guardados.{" "}
                <Link href="/mapa" className="font-semibold underline underline-offset-4">
                    Crear tu primer mapa
                </Link>
                </>
            )}
            </Empty>
        )}
        </div>
    );
}