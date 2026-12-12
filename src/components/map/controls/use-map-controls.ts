"use client";

import { useCallback, useEffect, useReducer, useRef, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import {
    DEFAULT_MAP_SIZE,
    MAP_SIZE_MAX,
    MAP_SIZE_MIN,
    MAP_SIZE_PRESETS,
    findMapSizePreset,
    isValidMapSize,
    normalizeMapSize,
    type MapSize,
} from "@/lib/mapas/size";
import { cacheWorkspace, cachedWorkspace, type Workspace } from "@/lib/mapas/cloud";
import { esSesionExpirada } from "@/lib/client/http";
import { useMapList, useMapMutations } from "@/hooks/use-map-mutations";
import { pointsWithinRect } from "@/lib/mapas/geometry";
import { failure, messageFor, progress, success } from "@/lib/client/user-messages";
import type { Shape } from "@/lib/mapas/types";
import { mapCustomSizeSchema, mapNameFormSchema } from "@/lib/validation/mapas";
import {
    OPERACIONES,
    createInitialMapControlsState,
    mapControlsReducer,
    type ConfirmAction,
} from "./map-controls-reducer";
import { sizeValues, type SizeFormInput, type SizeFormOutput } from "./map-size-controls";

type NameFormInput = z.input<typeof mapNameFormSchema>;
type NameFormOutput = z.output<typeof mapNameFormSchema>;

export type MapControlsProps = {
    owner: string;
    shapes: Shape[];
    replace: (shapes: Shape[]) => void;
    lock: (locked: boolean) => void;
    background: (src: string | null) => void;
    size: MapSize;
    onSize: (size: MapSize) => void;
    registerSave?: (save: () => void) => void;
};

export function useMapControls({
    owner,
    shapes,
    replace,
    lock,
    background,
    size,
    onSize,
    registerSave,
}: MapControlsProps) {
    const [state, dispatch] = useReducer(
        mapControlsReducer,
        size,
        createInitialMapControlsState,
    );
    const { workspace, choice, initError, message, confirming, lastOperation, customMode } =
        state;

    const dirty = useRef(false);
    const lastShapes = useRef(shapes);
    const mounted = useRef(false);
    const initRun = useRef(0);
    const presetId = findMapSizePreset(size.width, size.height)?.id;

    const nameForm = useForm<NameFormInput, unknown, NameFormOutput>({
        resolver: zodResolver(mapNameFormSchema),
        defaultValues: { nombre: "" },
        mode: "onBlur",
    });
    const sizeForm = useForm<SizeFormInput, unknown, SizeFormOutput>({
        resolver: zodResolver(mapCustomSizeSchema),
        defaultValues: sizeValues(size),
        mode: "onSubmit",
    });
    const { reset: resetName, handleSubmit: handleNameSubmit } = nameForm;
    const { reset: resetSize } = sizeForm;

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

    const apply = useCallback(
        (next: Workspace) => {
        const normalizedSize = normalizeMapSize({ width: next.ancho, height: next.alto });
        const normalized: Workspace = {
            ...next,
            ancho: normalizedSize.width,
            alto: normalizedSize.height,
        };
        cacheWorkspace(normalized);
        dispatch({
            type: "applyWorkspace",
            workspace: normalized,
            customMode: !findMapSizePreset(normalizedSize.width, normalizedSize.height),
        });
        replace(normalized.shapes);
        lastShapes.current = normalized.shapes;
        dirty.current = false;
        resetName({ nombre: normalized.nombre });
        resetSize(sizeValues(normalizedSize));
        onSize(normalizedSize);
        },
        [replace, onSize, resetName, resetSize],
    );

    const resetEditor = useCallback(
        (ownerId: string) => {
        apply({
            owner: ownerId,
            nombre: "Mi mapa",
            ancho: DEFAULT_MAP_SIZE.width,
            alto: DEFAULT_MAP_SIZE.height,
            shapes: [],
        });
        },
        [apply],
    );

    const mutations = useMapMutations({
        owner,
        efectos: {
        alIniciar: (operacion) =>
            dispatch({
            type: "startOperation",
            operation: operacion,
            message: progress(OPERACIONES[operacion].pending),
            }),
        alFallar: (operacion, error) =>
            dispatch({
            type: "setMessage",
            message: messageFor(error, OPERACIONES[operacion].context),
            }),
        guardado: (saved) => {
            apply(saved);
            dispatch({ type: "setMessage", message: success("Mapa guardado correctamente.") });
        },
        abierto: (opened) => {
            apply(opened);
            dispatch({ type: "setMessage", message: success("Mapa cargado correctamente.") });
        },
        eliminado: (idMapa) => {
            dispatch({ type: "setChoice", choice: "" });
            if (workspace?.id === idMapa) {
            resetEditor(owner);
            dispatch({
                type: "setMessage",
                message: success("Mapa eliminado. Se creó un mapa nuevo sin guardar."),
            });
            } else {
            dispatch({ type: "setMessage", message: success("Mapa eliminado correctamente.") });
            }
        },
        fondoSubido: (path) => {
            dirty.current = true;
            dispatch({
            type: "patchWorkspace",
            patch: { imagenMapa: path },
            message: success("Fondo preparado. Guarda el mapa para conservar el fondo."),
            });
        },
        },
    });

    const busy = mutations.pending;
    const loading = !workspace && !initError;
    const loadFailed = initError !== null;
    const failedMutation = lastOperation ? mutations[lastOperation] : null;
    const needsLogin = esSesionExpirada(failedMutation?.error);

    useEffect(() => {
        lock(loading || busy);
    }, [lock, loading, busy]);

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

    const changeSize = (next: MapSize) => {
        if (!workspace) return false;
        if (!isValidMapSize(next)) {
        dispatch({
            type: "setMessage",
            message: failure(`El tamaño debe estar entre ${MAP_SIZE_MIN} y ${MAP_SIZE_MAX} px por lado.`),
        });
        return false;
        }
        if (next.width === size.width && next.height === size.height) return true;
        const rect = { x: 0, y: 0, width: next.width, height: next.height };
        if (shapes.some((shape) => !pointsWithinRect(shape.points, rect))) {
        dispatch({
            type: "setMessage",
            message: failure(
            "No se puede reducir el área: hay figuras fuera del nuevo tamaño. Muévelas o elimínalas primero.",
            ),
        });
        return false;
        }
        dirty.current = true;
        dispatch({
        type: "patchWorkspace",
        patch: { ancho: next.width, alto: next.height },
        message: success(`Tamaño del mapa: ${next.width} × ${next.height} px.`),
        });
        onSize(next);
        return true;
    };

    const changePreset = (id: string) => {
        if (id === "custom") {
        dispatch({ type: "setCustomMode", customMode: true });
        resetSize(sizeValues(size));
        return;
        }
        const preset = MAP_SIZE_PRESETS.find((item) => item.id === id);
        if (!preset) return;
        dispatch({ type: "setCustomMode", customMode: false });
        if (changeSize({ width: preset.width, height: preset.height })) {
        resetSize(sizeValues(preset));
        }
    };

    const handleSubmitCustomSize = (event: FormEvent<HTMLFormElement>) =>
        void sizeForm.handleSubmit(({ width, height }) => {
        const next = { width: Number(width), height: Number(height) };
        if (changeSize(next)) resetSize(sizeValues(next));
        })(event);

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
        if (shapes !== lastShapes.current) {
        dirty.current = true;
        lastShapes.current = shapes;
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
    }, [shapes, workspace, background]);

    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
        if (dirty.current) {
            event.preventDefault();
            event.returnValue = "";
        }
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, []);

    const { mutate: saveWorkspaceMutation } = mutations.save;
    const saveMap = useCallback(() => {
        if (!workspace || busy) return;
        void handleNameSubmit(({ nombre }) =>
        saveWorkspaceMutation({
            ...workspace,
            nombre,
            shapes,
            ancho: size.width,
            alto: size.height,
        }),
        )();
    }, [workspace, busy, shapes, size.width, size.height, saveWorkspaceMutation, handleNameSubmit]);

    useEffect(() => {
        if (!registerSave) return;
        registerSave(saveMap);
        return () => registerSave(() => {});
    }, [registerSave, saveMap]);

    const retry = () => {
        const { save, open, delete: remove, upload } = mutations;
        if (lastOperation === "save" && save.variables) save.mutate(save.variables);
        else if (lastOperation === "open" && open.variables) open.mutate(open.variables);
        else if (lastOperation === "delete" && remove.variables) remove.mutate(remove.variables);
        else if (lastOperation === "upload" && upload.variables) upload.mutate(upload.variables);
    };

    const handleNameChange = (nombre: string) => {
        if (!workspace) return;
        dirty.current = true;
        dispatch({ type: "patchWorkspace", patch: { nombre } });
    };

    const handleUploadBackground = (file?: File) => {
        if (!file || !workspace) return;
        mutations.upload.mutate(file);
    };

    const handleRemoveBackground = () => {
        if (!workspace) return;
        dirty.current = true;
        dispatch({
        type: "patchWorkspace",
        patch: { imagenMapa: null },
        message: success("Fondo quitado. Guarda el mapa para conservar el cambio."),
        });
    };

    const setConfirming = (next: ConfirmAction) =>
        dispatch({ type: "setConfirming", confirming: next });

    const setChoice = (next: string) => dispatch({ type: "setChoice", choice: next });

    const confirmNew = () => {
        setConfirming(null);
        if (!workspace) return;
        resetEditor(workspace.owner);
        setChoice("");
        dispatch({ type: "setMessage", message: success("Mapa nuevo, todavía sin guardar.") });
    };

    const confirmLoad = () => {
        setConfirming(null);
        if (choice) mutations.open.mutate(choice);
    };

    const confirmDelete = () => {
        setConfirming(null);
        if (choice) mutations.delete.mutate(choice);
    };

    return {
        disabled: !workspace || busy,
        disableRemoveBackground: !workspace?.imagenMapa || busy,
        busy,
        loading,
        loadFailed,
        needsLogin,
        choice,
        message,
        confirming,
        customMode,
        presetId,
        nameControl: nameForm.control,
        sizeControl: sizeForm.control,
        maps,
        hasMapsData: Boolean(mapsQuery.data),
        hasNextPage: mapsQuery.hasNextPage,
        isFetchingNextPage: mapsQuery.isFetchingNextPage,
        listFetching: mapsQuery.isFetching,
        listErrorMessage,
        listNeedsLogin,
        isSaving: mutations.save.isPending,
        isOpening: mutations.open.isPending,
        isDeleting: mutations.delete.isPending,
        saveMap,
        initialize,
        retry,
        changePreset,
        handleSubmitCustomSize,
        handleNameChange,
        handleUploadBackground,
        handleRemoveBackground,
        setConfirming,
        setChoice,
        confirmNew,
        confirmLoad,
        confirmDelete,
        fetchNextMaps: () => void mapsQuery.fetchNextPage(),
        refetchMaps: () => void mapsQuery.refetch(),
    };
}