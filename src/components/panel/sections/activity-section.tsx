"use client";

import { useCallback, useMemo, useReducer, useRef } from "react";
import { Button, Card, Dropdown, Input, colors, spacing } from "@lenonwolf/scre-design-system";
import { useBitacora } from "@/hooks/use-bitacora";
import { ACCIONES_BITACORA, type AccionBitacora } from "@/lib/validation/panel";
import { filterEvents, type PaginaBitacora } from "../panel-data";
import { EventList, QueryErrorAlert, Unavailable, panelStyles } from "../panel-shared";

type ActivityState = {
    query: string;
    action: AccionBitacora;
    announcement: string;
};

type ActivityAction =
    | { type: "setQuery"; query: string }
    | { type: "setAction"; action: AccionBitacora }
    | { type: "setAnnouncement"; announcement: string }
    | { type: "reset" };

const initialState: ActivityState = {
    query: "",
    action: "Todas",
    announcement: "",
};

function activityReducer(state: ActivityState, action: ActivityAction): ActivityState {
    switch (action.type) {
        case "setQuery":
        return { ...state, query: action.query };
        case "setAction":
        return { ...state, action: action.action, announcement: "" };
        case "setAnnouncement":
        return { ...state, announcement: action.announcement };
        case "reset":
        return initialState;
    }
}

type ActivityProps = {
    preview: boolean;
    bitacoraDisponible: boolean;
    primeraPagina?: PaginaBitacora;
    loadedAt?: number;
};

export function ActivitySection(props: ActivityProps) {
    if (!props.bitacoraDisponible) {
        return (
        <Unavailable title="Bitácora aún no disponible">
            Aquí podrás consultar quién creó, actualizó o consultó tus mapas y módulos, con fecha y
            hora. Esta sección se habilitará en una próxima versión.
        </Unavailable>
        );
    }
    return <ActivityContent {...props} />;
}

function ActivityContent({ preview, primeraPagina, loadedAt }: ActivityProps) {
    const [state, dispatch] = useReducer(activityReducer, initialState);
    const loadMoreButton = useRef<HTMLButtonElement>(null);
    const historyEnd = useRef<HTMLParagraphElement>(null);

    const bitacoraQuery = useBitacora({
        primeraPagina,
        initialDataUpdatedAt: loadedAt,
        preview,
        enabled: true,
        accion: state.action,
    });

    const loadedEvents = bitacoraQuery.data;
    // la acción ya se filtró en el servidor; aquí solo se busca por texto sobre lo cargado
    const events = useMemo(
        () => filterEvents(loadedEvents ?? [], state.query, state.action),
        [loadedEvents, state.query, state.action],
    );

    const { fetchNextPage, isFetchingNextPage } = bitacoraQuery;
    const loadMoreEvents = useCallback(async () => {
        // sin `loading` en el botón: deshabilitarlo le quitaría el foco a quien lo pulsó
        if (isFetchingNextPage) return;
        const before = loadedEvents?.length ?? 0;
        const hadFocus = document.activeElement === loadMoreButton.current;
        dispatch({ type: "setAnnouncement", announcement: "" });

        const result = await fetchNextPage();
        if (result.isError) return;

        const added = (result.data?.length ?? before) - before;
        dispatch({
        type: "setAnnouncement",
        announcement:
            added === 1 ? "Se cargó 1 evento más." : `Se cargaron ${added} eventos más.`,
        });

        // si ya no hay más, el botón desaparece: el foco pasa al aviso de fin en vez de perderse
        if (!result.hasNextPage && hadFocus) {
        requestAnimationFrame(() => historyEnd.current?.focus({ preventScroll: true }));
        }
    }, [fetchNextPage, isFetchingNextPage, loadedEvents]);

    return (
        <div className="grid gap-6">
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(140px,220px)_auto]">
            <Input
            label="Buscar entidad"
            className="w-full min-w-0"
            type="search"
            value={state.query}
            onChange={(event) => dispatch({ type: "setQuery", query: event.target.value })}
            placeholder="Mapa o módulo"
            />
            <Dropdown
            label="Acción"
            className="w-full"
            options={ACCIONES_BITACORA.map((action) => ({ label: action, value: action }))}
            value={state.action}
            onChange={(value) =>
                dispatch({ type: "setAction", action: value as AccionBitacora })
            }
            />
            <Button type="button" variant="secondary" onClick={() => dispatch({ type: "reset" })}>
            Limpiar filtros
            </Button>
        </div>

        {bitacoraQuery.isError && (
            <QueryErrorAlert
            error={bitacoraQuery.error}
            title={
                bitacoraQuery.isFetchNextPageError
                ? "No se pudieron cargar más eventos"
                : "No se pudo cargar la bitácora"
            }
            hasData={Boolean(loadedEvents?.length)}
            retrying={bitacoraQuery.isFetching}
            onRetry={() =>
                void (bitacoraQuery.isFetchNextPageError
                ? loadMoreEvents()
                : bitacoraQuery.refetch())
            }
            />
        )}

        <Card
            role="region"
            aria-label="Historial de actividad"
            aria-busy={bitacoraQuery.isFetching}
            className="min-w-0"
            style={{ padding: spacing.lg, borderColor: colors.borderSubtle }}
        >
            <h2 className="text-lg font-medium">{preview ? "Historial de ejemplo" : "Historial"}</h2>
            <p className="mt-2 text-xs leading-6">
            Solo lectura · Horarios en tu zona horaria
            {preview ? " · Estos eventos no representan acciones de tu cuenta." : ""}
            </p>

            {bitacoraQuery.isPending ? (
            <p role="status" className="py-6 text-sm leading-7">
                Cargando eventos…
            </p>
            ) : bitacoraQuery.isError && !loadedEvents ? null : (
            <EventList items={events} />
            )}

            {bitacoraQuery.hasNextPage && (
            <Button
                ref={loadMoreButton}
                type="button"
                variant="secondary"
                className={`mt-4 w-full ${panelStyles.dsFocus}`}
                aria-busy={isFetchingNextPage}
                onClick={() => void loadMoreEvents()}
            >
                {isFetchingNextPage ? "Cargando eventos…" : "Cargar más eventos"}
            </Button>
            )}

            {bitacoraQuery.isSuccess &&
            !bitacoraQuery.hasNextPage &&
            Boolean(loadedEvents?.length) && (
                <p
                ref={historyEnd}
                tabIndex={-1}
                className="mt-4 border-t border-forest/30 pt-4 text-xs leading-6 focus-visible:outline-2 focus-visible:outline-deep"
                >
                Llegaste al inicio del historial
                {state.action === "Todas" ? "" : " para esta acción"}.
                </p>
            )}

            <p role="status" aria-live="polite" className="sr-only">
            {state.announcement}
            </p>
        </Card>
        </div>
    );
}