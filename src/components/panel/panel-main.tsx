"use client";

import type { ReactNode } from "react";
import { Alert } from "@lenonwolf/scre-design-system";
import type { PaginaBitacora, PanelIdentity, PanelResources, PanelMap, PanelArea, PanelEvent } from "./panel-data";
import type { RecursosConConteo } from "@/hooks/use-panel-recursos";
import type { usePanelState } from "./use-panel-state";
import {
  SectionPresence,
  SectionTransition,
  sections,
} from "./panel-navigation";
import { QueryErrorAlert, panelStyles } from "./panel-shared";
import { AccountSection } from "./sections/account-section";
import { ActivitySection } from "./sections/activity-section";
import { MapsSection } from "./sections/maps-section";
import { ModulesSection } from "./sections/modules-section";
import { OverviewSection } from "./sections/overview-section";

type PanelMainProps = {
  preview: boolean;
  identity: PanelIdentity;
  initialResources: PanelResources;
  recursos: RecursosConConteo;
  recursosQuery: {
    isFetching: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  panel: ReturnType<typeof usePanelState>;
  bitacoraDisponible: boolean;
  primeraPagina?: PaginaBitacora;
  loadedAt?: number;
  companyLogo: ReactNode;
  canManageAdmins?: boolean;
  counts: [number, number, number | null];
  firstMap?: PanelMap;
  firstMapAreas: PanelArea[];
  recentEvents: PanelEvent[];
  recientesPending: boolean;
  areas: PanelArea[];
  map?: PanelMap;
};

export function PanelMain(props: PanelMainProps) {
  const {
    preview, identity, initialResources, recursos, recursosQuery, panel,
    bitacoraDisponible, primeraPagina, loadedAt, companyLogo, canManageAdmins,
    counts, firstMap, firstMapAreas, recentEvents, recientesPending, areas, map,
  } = props;
  const { state, dispatch, heading, hydrated, reducedMotion, navigate, openModule, selectArea } = panel;
  const showResourceStatus = state.section === "overview" || state.section === "maps";
  const active = sections.find((item) => item.id === state.section)!;

  return (
    <main id="main-content" className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
      <SectionPresence reduced={Boolean(reducedMotion)} direction={state.direction}>
        <SectionTransition
          key={state.section}
          direction={state.direction}
          animateEntry={hydrated && !reducedMotion}
          busy={showResourceStatus && recursosQuery.isFetching ? true : undefined}
          reduced={Boolean(reducedMotion)}
        >
          <div className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col px-5 pt-7 pb-8 sm:px-8 sm:pt-9 xl:px-12">
            {preview && (
              <Alert className="mb-7" variant="info" title="Demostración del panel">
                Mapas, módulos y actividad de ejemplo. Los cambios no se guardan.
              </Alert>
            )}
            {recursosQuery.isError && showResourceStatus && (
              <QueryErrorAlert
                error={recursosQuery.error}
                title="No se pudieron actualizar los mapas y áreas"
                hasData
                retrying={recursosQuery.isFetching}
                onRetry={() => void recursosQuery.refetch()}
              />
            )}
            <div className="mb-7">
              <p className={panelStyles.small}>
                {preview ? "Organización de ejemplo" : "Tu espacio en SCRE"}
              </p>
              <h1 ref={heading} tabIndex={-1} className="mt-3 w-fit text-3xl font-medium tracking-tight sm:text-4xl">
                {active.label}
              </h1>
              <p className="mt-3 text-sm leading-7">{active.description}</p>
            </div>
            {state.section === "overview" && (
              <OverviewSection identity={identity} preview={preview} counts={counts} firstMap={firstMap}
                firstMapAreas={firstMapAreas} bitacoraDisponible={bitacoraDisponible}
                recentEvents={recentEvents} recientesPending={recientesPending} onNavigate={navigate} />
            )}
            {state.section === "maps" && (
              <MapsSection preview={preview} maps={recursos.maps} map={map} mapId={state.mapId}
                areas={areas} areaId={state.areaId} modules={initialResources.modules}
                onSelectMap={(mapId) => dispatch({ type: "selectMap", mapId })}
                onSelectArea={selectArea} onOpenModule={openModule} />
            )}
            {state.section === "modules" && (
              <ModulesSection preview={preview} modules={initialResources.modules} areas={recursos.areas}
                selectedModuleId={state.moduleId}
                onSelectModule={(moduleId) => dispatch({ type: "selectModule", moduleId })} />
            )}
            {state.section === "activity" && (
              <ActivitySection preview={preview} bitacoraDisponible={bitacoraDisponible}
                primeraPagina={primeraPagina} loadedAt={loadedAt} />
            )}
            {state.section === "account" && (
              <AccountSection identity={identity} preview={preview} companyLogo={companyLogo}
                canManageAdmins={canManageAdmins} />
            )}
            <footer className="mt-auto flex flex-wrap justify-between gap-3 border-t border-forest/30 pt-5 text-xs leading-6">
              <span>SCRE · Sistema modular</span>
              <span>{preview ? "Consulta de recursos de ejemplo" : "Seguridad por diseño."}</span>
            </footer>
          </div>
        </SectionTransition>
      </SectionPresence>
    </main>
  );
}
