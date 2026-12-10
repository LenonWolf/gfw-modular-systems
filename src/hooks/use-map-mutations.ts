"use client";

import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { api } from "@/lib/client/http";
import { deleteMap, fetchMapa, fetchMapasPagina, hydrate, MAPS_PAGE_SIZE, type MapListItem, type Workspace } from "@/lib/client/mapas";
import { saveWorkspace } from "@/lib/mapas/cloud";
import { queryKeys } from "@/lib/query/query-keys";

export const MAX_FONDO_BYTES = 2 * 1024 * 1024;
type ListaMapas = InfiniteData<MapListItem[], number>;

export type OperacionMapa = "save" | "open" | "delete" | "upload";

// efectos de interfaz; la caché (lista, detalle y panel) se maneja aquí dentro
export type EfectosMapa = {
  alIniciar?: (operacion: OperacionMapa) => void;
  alFallar?: (operacion: OperacionMapa, error: Error) => void;
  guardado?: (workspace: Workspace) => void;
  abierto?: (workspace: Workspace) => void;
  eliminado?: (idMapa: string) => void;
  fondoSubido?: (path: string) => void;
};

export function useMapList(owner: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.mapas.list(1, owner),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMapasPagina(pageParam),
    getNextPageParam: (lastPage, pages) => (lastPage.length === MAPS_PAGE_SIZE ? pages.length + 1 : undefined),
    retry: false,
  });
}

export function useMapMutations({ owner, efectos = {} }: { owner: string; efectos?: EfectosMapa }) {
  const queryClient = useQueryClient();
  const mapListKey = queryKeys.mapas.list(1, owner);
  // el panel muestra los mismos mapas: se marca viejo tras cualquier cambio
  const invalidarMapas = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.mapas.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.panel.recursos() }),
    ]);

  const saveMutation = useMutation({
    mutationFn: (workspace: Workspace) => saveWorkspace(workspace),
    onMutate: () => efectos.alIniciar?.("save"),
    onError: (error) => efectos.alFallar?.("save", error),
    onSuccess: (saved) => efectos.guardado?.(saved),
    onSettled: invalidarMapas,
  });

  const openMutation = useMutation({
    // staleTime 0: abrir siempre trae la versión guardada más reciente
    mutationFn: async (idMapa: string) => {
      const map = await queryClient.fetchQuery({
        queryKey: queryKeys.mapas.detail(idMapa),
        queryFn: ({ signal }) => fetchMapa(idMapa, signal),
        staleTime: 0,
      });
      return hydrate(map, owner);
    },
    onMutate: () => efectos.alIniciar?.("open"),
    onError: (error) => efectos.alFallar?.("open", error),
    onSuccess: (workspace) => efectos.abierto?.(workspace),
  });

  const deleteMutation = useMutation({
    mutationFn: (idMapa: string) => deleteMap(idMapa),
    onMutate: async (idMapa) => {
      efectos.alIniciar?.("delete");
      await queryClient.cancelQueries({ queryKey: mapListKey });
      const previous = queryClient.getQueryData<ListaMapas>(mapListKey);
      queryClient.setQueryData<ListaMapas>(mapListKey, (current) =>
        current && { ...current, pages: current.pages.map((page) => page.filter((map) => map.idMapa !== idMapa)) },
      );
      return { previous };
    },
    onError: (error, _idMapa, context) => {
      // vuelve a su posición original: se restaura la lista completa, no se reinserta al final
      if (context?.previous) queryClient.setQueryData(mapListKey, context.previous);
      efectos.alFallar?.("delete", error);
    },
    onSuccess: (_result, idMapa) => {
      queryClient.removeQueries({ queryKey: queryKeys.mapas.detail(idMapa) });
      efectos.eliminado?.(idMapa);
    },
    onSettled: invalidarMapas,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!file.size || file.size > MAX_FONDO_BYTES) throw new Error("La imagen debe pesar hasta 2 MiB. Usa una imagen más ligera.");
      const { path } = await api<{ path: string }>("/api/mapas/imagen", { method: "POST", headers: { "Content-Type": file.type }, body: file });
      return path;
    },
    onMutate: () => efectos.alIniciar?.("upload"),
    onError: (error) => efectos.alFallar?.("upload", error),
    onSuccess: (path) => efectos.fondoSubido?.(path),
  });

  const mutations = { save: saveMutation, open: openMutation, delete: deleteMutation, upload: uploadMutation };
  const pending = Object.values(mutations).some((mutation) => mutation.isPending);
  return { ...mutations, pending };
}
