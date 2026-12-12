"use client";

import { useMemo, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { useBitacora } from "@/hooks/use-bitacora";
import { usePanelRecursos } from "@/hooks/use-panel-recursos";
import type { PaginaBitacora, PanelIdentity, PanelResources } from "./panel-data";
import {
  PanelHeader,
  PanelMobileDrawer,
  PanelSidebar,
} from "./panel-navigation";
import { PanelMain } from "./panel-main";
import { usePanelState } from "./use-panel-state";

export { EventItem } from "./panel-shared";

type PanelProps = {
  identity: PanelIdentity;
  resources: PanelResources;
  eventsCursor?: string | null;
  loadedAt?: number;
  preview?: boolean;
  sessionAction: ReactNode;
  companyLogo: ReactNode;
  initialMapId?: string;
  initialAreaId?: string;
  canManageAdmins?: boolean;
};

export function CompanyPanel({ preview = false, ...props }: PanelProps) {
  return (
    <MotionConfig reducedMotion="user">
      <PanelContent preview={preview} {...props} />
    </MotionConfig>
  );
}

function PanelContent({
  identity,
  resources: initialResources,
  eventsCursor = null,
  loadedAt,
  preview,
  sessionAction,
  companyLogo,
  initialMapId,
  initialAreaId,
  canManageAdmins,
}: PanelProps & { preview: boolean }) {
  const recursosQuery = usePanelRecursos({
    initialData: { maps: initialResources.maps, areas: initialResources.areas },
    initialDataUpdatedAt: loadedAt,
    preview,
  });
  const recursos = recursosQuery.data!;
  const validInitialMap = recursos.maps.some((item) => item.id === initialMapId)
    ? initialMapId
    : undefined;
  const panel = usePanelState({
    validInitialMap,
    initialAreaId,
    firstMapId: recursos.maps[0]?.id,
  });
  const bitacoraDisponible = initialResources.events !== null;
  const primeraPagina = useMemo<PaginaBitacora | undefined>(
    () => initialResources.events
      ? { items: initialResources.events, nextCursor: eventsCursor }
      : undefined,
    [initialResources.events, eventsCursor],
  );
  const recientesQuery = useBitacora({
    primeraPagina,
    initialDataUpdatedAt: loadedAt,
    preview,
    enabled: bitacoraDisponible,
    accion: "Todas",
  });
  const map = recursos.maps.find((item) => item.id === panel.state.mapId);
  const areas = useMemo(
    () => recursos.areas.filter((item) => item.mapId === panel.state.mapId),
    [recursos.areas, panel.state.mapId],
  );
  const firstMap = recursos.maps[0];
  const firstMapAreas = useMemo(
    () => (firstMap ? recursos.areas.filter((item) => item.mapId === firstMap.id) : []),
    [recursos.areas, firstMap],
  );
  const recentEvents = useMemo(
    () => recientesQuery.data?.slice(0, 3) ?? [],
    [recientesQuery.data],
  );
  const counts: [number, number, number | null] = [
    recursos.conteo.mapas,
    recursos.conteo.areas,
    initialResources.modules?.length ?? null,
  ];
  return (
    <div className="h-svh overflow-hidden bg-sage text-deep lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <PanelSidebar
        company={identity.company}
        sessionAction={sessionAction}
        section={panel.state.section}
        navigate={panel.navigate}
        preview={Boolean(preview)}
      />
      <div className="flex h-svh min-w-0 flex-col overflow-hidden">
        <PanelHeader menuButton={panel.menuButton} menu={panel.menu} preview={Boolean(preview)} />
        <PanelMobileDrawer
          menu={panel.menu}
          menuButton={panel.menuButton}
          section={panel.state.section}
          navigate={panel.navigate}
          company={identity.company}
          sessionAction={sessionAction}
        />
        <PanelMain
          preview={Boolean(preview)}
          identity={identity}
          initialResources={initialResources}
          recursos={recursos}
          recursosQuery={{
            isFetching: recursosQuery.isFetching,
            isError: recursosQuery.isError,
            error: recursosQuery.error,
            refetch: recursosQuery.refetch,
          }}
          panel={panel}
          bitacoraDisponible={bitacoraDisponible}
          primeraPagina={primeraPagina}
          loadedAt={loadedAt}
          companyLogo={companyLogo}
          canManageAdmins={canManageAdmins}
          counts={counts}
          firstMap={firstMap}
          firstMapAreas={firstMapAreas}
          recentEvents={recentEvents}
          recientesPending={recientesQuery.isPending}
          areas={areas}
          map={map}
        />
      </div>
    </div>
  );
}
