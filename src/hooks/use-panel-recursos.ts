"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchPanelRecursos, type PanelRecursos } from "@/lib/client/panel";
import { queryKeys } from "@/lib/query/query-keys";

// mismo margen que el resto de la app; explícito para no depender del proveedor
export const PANEL_STALE_TIME = 30_000;

export type RecursosConConteo = PanelRecursos & { conteo: { mapas: number; areas: number } };

// fuera del componente para que la referencia sea estable y select no se recalcule en cada render
function conConteo(data: PanelRecursos): RecursosConConteo {
  return { ...data, conteo: { mapas: data.maps.length, areas: data.areas.length } };
}

type Opciones = {
  // lo que ya cargó el servidor: se pinta sin indicador de carga
  initialData: PanelRecursos;
  // momento en que el servidor leyó los datos; decide cuándo pasan a estar viejos
  initialDataUpdatedAt?: number;
  preview?: boolean;
};

export function usePanelRecursos({ initialData, initialDataUpdatedAt, preview = false }: Opciones) {
  return useQuery({
    queryKey: queryKeys.panel.recursos({ preview }),
    // en demostración no hay red: la consulta solo devuelve los fixtures
    queryFn: preview ? () => Promise.resolve(initialData) : ({ signal }) => fetchPanelRecursos(signal),
    initialData,
    initialDataUpdatedAt,
    staleTime: preview ? Infinity : PANEL_STALE_TIME,
    select: conConteo,
  });
}
