"use client";

import Link from "next/link";
import { Button, Card, colors, spacing } from "@lenonwolf/scre-design-system";
import { Icon } from "@/components/onboarding/visuals";
import type { PanelArea, PanelEvent, PanelIdentity, PanelMap } from "../panel-data";
import { MapPreview } from "../map-preview";
import type { Section } from "../panel-navigation";
import { Empty, EventList, panelStyles } from "../panel-shared";

type OverviewProps = {
    identity: PanelIdentity;
    preview: boolean;
    counts: [number, number, number | null];
    firstMap?: PanelMap;
    firstMapAreas: PanelArea[];
    bitacoraDisponible: boolean;
    recentEvents: PanelEvent[];
    recientesPending: boolean;
    onNavigate: (section: Section) => void;
};

export function OverviewSection({
    identity,
    preview,
    counts,
    firstMap,
    firstMapAreas,
    bitacoraDisponible,
    recentEvents,
    recientesPending,
    onNavigate,
}: OverviewProps) {
    const labels = preview
        ? ["Mapas de ejemplo", "Áreas de ejemplo", "Módulos de ejemplo"]
        : ["Mapas guardados", "Áreas guardadas", "Módulos"];

    return (
        <div className="grid gap-6">
        <Card
            role="region"
            aria-label="Resumen de organización"
            className="min-w-0"
            style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
        >
            <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
                <h2 className="break-words text-xl font-medium">Bienvenido, {identity.name}.</h2>
                <p className="mt-2 break-words text-sm leading-6">
                {identity.company} · {identity.location}
                </p>
            </div>
            <span className="rounded-full border border-forest px-3 py-2 text-xs">
                {preview ? "Recursos de ejemplo" : "Mapas en solo lectura"}
            </span>
            </div>
        </Card>

        {/* Excepción nativa: tarjetas de resumen que navegan a una sección (etiqueta, número e icono) */}
        <div className="grid gap-3 sm:grid-cols-3">
            {labels.map((label, index) => {
            const count = counts[index];
            return (
                <button
                key={label}
                type="button"
                onClick={() => onNavigate(index === 2 ? "modules" : "maps")}
                className={`${panelStyles.card} group flex min-h-28 items-end justify-between gap-3 text-left transition-colors hover:bg-mint motion-reduce:transition-none`}
                aria-label={
                    count === null
                    ? `Explorar ${label.toLowerCase()}: aún no disponible`
                    : `Explorar ${label.toLowerCase()}: ${count}`
                }
                >
                <span>
                    <span className={panelStyles.small}>{label}</span>
                    {count === null ? (
                    <strong className="mt-3 block text-lg font-medium">No disponible</strong>
                    ) : (
                    <strong className="mt-3 block font-mono text-4xl font-normal">
                        {String(count).padStart(2, "0")}
                    </strong>
                    )}
                </span>
                {count !== null && <Icon name="arrow" />}
                </button>
            );
            })}
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card
            role="region"
            aria-label="Una vista de tus espacios"
            className="min-w-0"
            style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
            >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-medium">Una vista de tus espacios</h2>
                <Button type="button" variant="secondary" onClick={() => onNavigate("maps")}>
                Ver mapas <span aria-hidden="true">↗</span>
                </Button>
            </div>
            {firstMap ? (
                <MapPreview map={firstMap} areas={firstMapAreas} />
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
            </Card>

            <Card
            role="region"
            aria-label="Actividad reciente"
            className="min-w-0"
            style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
            >
            <p className={`${panelStyles.small} mb-2`}>
                {preview ? "Trazabilidad de ejemplo" : "Trazabilidad"}
            </p>
            <h2 className="text-lg font-medium">Actividad reciente</h2>
            {!bitacoraDisponible ? (
                <p className="mt-4 text-sm leading-7">
                La bitácora de actividad aún no está disponible.
                </p>
            ) : recientesPending ? (
                <p role="status" className="mt-4 text-sm leading-7">
                Cargando actividad…
                </p>
            ) : (
                <EventList items={recentEvents} />
            )}
            <Button
                type="button"
                variant="secondary"
                className="mt-4 w-full"
                onClick={() => onNavigate("activity")}
            >
                Consultar bitácora
            </Button>
            </Card>
        </div>
        </div>
    );
}