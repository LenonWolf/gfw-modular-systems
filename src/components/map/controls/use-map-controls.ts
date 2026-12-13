"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import {
    DEFAULT_MAP_SIZE,
    findMapSizePreset,
    normalizeMapSize,
    type MapSize,
} from "@/lib/mapas/size";
import { cacheWorkspace, type Workspace } from "@/lib/mapas/cloud";
import { esSesionExpirada } from "@/lib/client/http";
import { useMapMutations } from "@/hooks/use-map-mutations";
import { messageFor, progress, success } from "@/lib/client/user-messages";
import type { Shape } from "@/lib/mapas/types";
import { mapNameFormSchema } from "@/lib/validation/mapas";
import {
    OPERACIONES,
    createInitialMapControlsState,
    mapControlsReducer,
    type ConfirmAction,
} from "./map-controls-reducer";
import { sizeValues } from "./map-size-controls";
import { useMapSize } from "./use-map-size";
import { useWorkspaceDraft } from "./use-workspace-draft";
import { useSavedMaps } from "./use-saved-maps";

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

    const nameForm = useForm<NameFormInput, unknown, NameFormOutput>({
        resolver: zodResolver(mapNameFormSchema),
        defaultValues: { nombre: "" },
        mode: "onBlur",
    });
    const { reset: resetName, handleSubmit: handleNameSubmit } = nameForm;
    const { sizeForm, resetSize, presetId, changePreset, handleSubmitCustomSize } = useMapSize({
        size,
        shapes,
        workspace,
        dispatch,
        onSize,
        dirtyRef: dirty,
    });

    const savedMaps = useSavedMaps(owner);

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

    const { initialize } = useWorkspaceDraft({
        owner,
        shapes,
        workspace,
        apply,
        resetEditor,
        dispatch,
        background,
        dirtyRef: dirty,
        lastShapesRef: lastShapes,
    });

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
        ...savedMaps,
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
    };
}
