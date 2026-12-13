"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { Icon } from "@/components/onboarding/visuals";
import { filterModules, type PanelArea, type PanelModule } from "../panel-data";
import { Empty, Unavailable, panelStyles } from "../panel-shared";

type ModulesSectionProps = {
    preview: boolean;
    modules: PanelModule[] | null;
    areas: PanelArea[];
    selectedModuleId?: string;
    onSelectModule: (id: string | undefined) => void;
};

export function ModulesSection({
    preview,
    modules,
    areas,
    selectedModuleId,
    onSelectModule,
}: ModulesSectionProps) {
    const [filters, setFilters] = useState({ query: "", status: "Todos" });

    const filtered = useMemo(
        () => filterModules(modules ?? [], filters.query, filters.status),
        [modules, filters.query, filters.status],
    );

    if (!modules) {
        return (
        <Unavailable title="Módulos informativos aún no disponibles">
            Aquí podrás crear y consultar el contenido informativo vinculado a cada área de tus
            mapas. Mientras tanto, puedes preparar tus espacios en el editor de mapas.{" "}
            <Link href="/mapa" className="font-semibold underline underline-offset-4">
            Abrir editor de mapas
            </Link>
        </Unavailable>
        );
    }

    const selectedModule = filtered.find((item) => item.id === selectedModuleId);

    return (
        <div className="grid gap-6">
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)_auto]">
            <Input
            label="Buscar módulos"
            type="search"
            value={filters.query}
            onChange={(event) => {
                setFilters((prev) => ({ ...prev, query: event.target.value }));
                onSelectModule(undefined);
            }}
            placeholder="Título del módulo"
            className="w-full min-w-0"
            />
            <label className="text-sm font-medium">
            Estado del módulo
            <select
                value={filters.status}
                onChange={(event) => {
                setFilters((prev) => ({ ...prev, status: event.target.value }));
                onSelectModule(undefined);
                }}
                className={panelStyles.field}
            >
                {["Todos", "Publicado", "Borrador"].map((status) => (
                <option key={status}>{status}</option>
                ))}
            </select>
            </label>
            <Button
            type="button"
            variant="secondary"
            onClick={() => setFilters({ query: "", status: "Todos" })}
            >
            Limpiar filtros
            </Button>
        </div>

        <p role="status" className="text-xs">
            {filtered.length}{" "}
            {preview ? "módulos de ejemplo encontrados" : "módulos encontrados"}
        </p>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            {/* Excepción nativa: tarjetas seleccionables con aria-pressed */}
            <div className="grid gap-3">
            {filtered.map((item) => {
                const isSelected = selectedModuleId === item.id;
                const areaName =
                areas.find((area) => area.id === item.areaId)?.name ?? "Área no disponible";

                return (
                <button
                    type="button"
                    key={item.id}
                    aria-pressed={isSelected}
                    onClick={() => onSelectModule(item.id)}
                    className={`${panelStyles.card} text-left transition-colors hover:bg-mint motion-reduce:transition-none ${
                    isSelected ? "border-forest bg-mint" : ""
                    }`}
                >
                    <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-forest px-3 py-1 text-xs">
                    <Icon name={item.status === "Publicado" ? "check" : "layers"} />
                    {item.status}
                    {preview ? " · Ejemplo" : ""}
                    </span>
                    <h2 className="break-words text-lg font-medium">{item.title}</h2>
                    {isSelected && <span className="mt-2 block text-xs font-semibold">Seleccionado</span>}
                    <p className="mt-2 text-xs leading-6">{areaName}</p>
                </button>
                );
            })}
            {!filtered.length && (
                <Empty>
                No encontramos módulos con esos filtros. Usa Limpiar filtros para volver a verlos.
                </Empty>
            )}
            </div>

            <section className={panelStyles.card} aria-label="Detalle del módulo" aria-live="polite">
            {selectedModule ? (
                <>
                <p className={panelStyles.small}>
                    {preview ? "Contenido de ejemplo" : "Contenido"}
                </p>
                <h2 className="mt-3 break-words text-xl font-medium">{selectedModule.title}</h2>
                <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">
                    {selectedModule.content}
                </p>
                </>
            ) : (
                <>
                <Icon name="layers" />
                <h2 className="mt-4 text-lg font-medium">Información con propósito</h2>
                <p className="mt-3 text-sm leading-7">
                    Abre un módulo para consultar su contenido. Esta vista es de solo lectura.
                </p>
                </>
            )}
            </section>
        </div>
        </div>
    );
}