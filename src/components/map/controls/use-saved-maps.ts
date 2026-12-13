"use client";

import { esSesionExpirada } from "@/lib/client/http";
import { useMapList } from "@/hooks/use-map-mutations";
import { failure } from "@/lib/client/user-messages";

// Lista paginada de mapas guardados (useInfiniteQuery) con su mensaje de error
export function useSavedMaps(owner: string) {
    const mapsQuery = useMapList(owner);
    const maps = mapsQuery.data?.pages.flat() ?? [];
    const listNeedsLogin = mapsQuery.isError && esSesionExpirada(mapsQuery.error);
    const listErrorMessage = mapsQuery.isError
        ? failure(
            listNeedsLogin
            ? "Tu sesión expiró. Inicia sesión de nuevo para cargar o guardar mapas."
            : "No se pudo cargar la lista de mapas guardados. Puedes seguir editando y guardar el mapa; recarga la página para ver la lista.",
        )
        : null;

    return {
        maps,
        hasMapsData: Boolean(mapsQuery.data),
        hasNextPage: mapsQuery.hasNextPage,
        isFetchingNextPage: mapsQuery.isFetchingNextPage,
        listFetching: mapsQuery.isFetching,
        listErrorMessage,
        listNeedsLogin,
        fetchNextMaps: () => void mapsQuery.fetchNextPage(),
        refetchMaps: () => void mapsQuery.refetch(),
    };
}
