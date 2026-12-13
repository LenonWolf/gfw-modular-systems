"use client";

import { useEffect, useRef, type Dispatch, type RefObject } from "react";
import { cacheWorkspace, cachedWorkspace, type Workspace } from "@/lib/mapas/cloud";
import { failure, messageFor, success } from "@/lib/client/user-messages";
import type { Shape } from "@/lib/mapas/types";
import type { MapControlsAction } from "./map-controls-reducer";

// Borrador local del editor: arranca desde la copia del navegador (o un mapa nuevo),
// la mantiene al día con cada cambio y avisa antes de salir si hay cambios sin guardar
export function useWorkspaceDraft({
    owner,
    shapes,
    workspace,
    apply,
    resetEditor,
    dispatch,
    background,
    dirtyRef,
    lastShapesRef,
}: {
    owner: string;
    shapes: Shape[];
    workspace: Workspace | null;
    apply: (next: Workspace) => void;
    resetEditor: (ownerId: string) => void;
    dispatch: Dispatch<MapControlsAction>;
    background: (src: string | null) => void;
    dirtyRef: RefObject<boolean>;
    lastShapesRef: RefObject<Shape[]>;
}) {
    const mounted = useRef(false);
    const initRun = useRef(0);

    const initialize = async () => {
        const currentRun = ++initRun.current;
        const alive = () => mounted.current && initRun.current === currentRun;

        dispatch({ type: "initStart" });
        if (!alive()) return;
        try {
        const cached = cachedWorkspace();
        if (cached?.owner === owner) apply(cached);
        else resetEditor(owner);
        dispatch({
            type: "setMessage",
            message: success("Listo. Pulsa Guardar mapa para conservar tus cambios."),
        });
        } catch (e) {
        if (alive()) {
            dispatch({ type: "initFail", error: e, message: messageFor(e, "session") });
        }
        }
    };

    useEffect(() => {
        mounted.current = true;
        void Promise.resolve().then(initialize);
        return () => {
        mounted.current = false;
        initRun.current += 1;
        };
        // Inicializa una sola vez; las recargas manuales usan initialize.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [owner]);

    useEffect(() => {
        if (!workspace) return;
        background(
        workspace.imagenMapa
            ? `/api/mapas/imagen?path=${encodeURIComponent(workspace.imagenMapa)}`
            : null,
        );
        if (shapes !== lastShapesRef.current) {
        dirtyRef.current = true;
        lastShapesRef.current = shapes;
        }
        try {
        cacheWorkspace({ ...workspace, shapes });
        } catch {
        queueMicrotask(() =>
            dispatch({
            type: "setMessage",
            message: failure(
                "No se pudo guardar el borrador en este navegador. Guarda el mapa antes de salir.",
            ),
            }),
        );
        }
    }, [shapes, workspace, background, dirtyRef, dispatch, lastShapesRef]);

    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
        if (dirtyRef.current) {
            event.preventDefault();
            event.returnValue = "";
        }
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirtyRef]);

    return { initialize };
}
