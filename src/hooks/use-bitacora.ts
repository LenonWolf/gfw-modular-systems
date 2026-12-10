"use client";

import { useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";
import type { PaginaBitacora, PanelEvent } from "@/components/panel/panel-data";
import { fetchBitacoraPagina } from "@/lib/client/bitacora";
import { queryKeys } from "@/lib/query/query-keys";
import { PANEL_STALE_TIME } from "./use-panel-recursos";
import type { AccionBitacora } from "@/lib/validation/panel";

type Paginas = InfiniteData<PaginaBitacora, string | null>;

function aplanar(data: Paginas): PanelEvent[] {
  return data.pages.flatMap((pagina) => pagina.items);
}

function paginaLocal(eventos: PanelEvent[], accion: AccionBitacora): PaginaBitacora {
  return { items: accion === "Todas" ? eventos : eventos.filter((e) => e.action === accion), nextCursor: null };
}

type Opciones = {
  accion: AccionBitacora;
  // primera página sin filtro que ya trajo el servidor (o los fixtures en demostración)
  primeraPagina?: PaginaBitacora;
  initialDataUpdatedAt?: number;
  preview?: boolean;
  // false cuando la empresa todavía no tiene bitácora disponible
  enabled?: boolean;
};

export function useBitacora({ accion, primeraPagina, initialDataUpdatedAt, preview = false, enabled = true }: Opciones) {
  const usarInicial = accion === "Todas" && primeraPagina !== undefined;
  return useInfiniteQuery({
    queryKey: queryKeys.panel.bitacora({ accion }, { preview }),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      preview
        ? Promise.resolve(paginaLocal(primeraPagina?.items ?? [], accion))
        : fetchBitacoraPagina({ accion, cursor: pageParam }, signal),
    getNextPageParam: (ultima) => ultima.nextCursor ?? undefined,
    initialData: usarInicial ? { pages: [primeraPagina], pageParams: [null] } : undefined,
    initialDataUpdatedAt: usarInicial ? initialDataUpdatedAt : undefined,
    staleTime: preview ? Infinity : PANEL_STALE_TIME,
    enabled,
    select: aplanar,
  });
}
