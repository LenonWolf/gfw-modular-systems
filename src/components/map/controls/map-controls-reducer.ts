import type { Workspace } from "@/lib/mapas/cloud";
import { findMapSizePreset, type MapSize } from "@/lib/mapas/size";
import type { OperacionMapa } from "@/hooks/use-map-mutations";
import {
    progress,
    type MessageContext,
    type UserMessage,
} from "@/lib/client/user-messages";

export type ConfirmAction = "new" | "load" | "delete" | null;

export const OPERACIONES: Record<
    OperacionMapa,
    { context: MessageContext; pending: string }
> = {
    save: { context: "map-save", pending: "Guardando el mapa…" },
    open: { context: "map-load", pending: "Abriendo el mapa…" },
    delete: { context: "map-delete", pending: "Eliminando el mapa…" },
    upload: { context: "map-image", pending: "Subiendo la imagen de fondo…" },
};

export type MapControlsState = {
    workspace: Workspace | null;
    choice: string;
    // único estado de la inicialización: el error, si lo hubo (cargando = sin workspace ni error)
    initError: unknown;
    message: UserMessage;
    confirming: ConfirmAction;
    lastOperation: OperacionMapa | null;
    customMode: boolean;
};

export function createInitialMapControlsState(size: MapSize): MapControlsState {
    return {
        workspace: null,
        choice: "",
        initError: null,
        message: progress("Preparando el editor…"),
        confirming: null,
        lastOperation: null,
        customMode: !findMapSizePreset(size.width, size.height),
    };
}

export type MapControlsAction =
    | { type: "initStart" }
    | { type: "initFail"; error: unknown; message: UserMessage }
    | { type: "applyWorkspace"; workspace: Workspace; customMode: boolean }
    | { type: "patchWorkspace"; patch: Partial<Workspace>; message?: UserMessage }
    | { type: "setChoice"; choice: string }
    | { type: "setMessage"; message: UserMessage }
    | { type: "setConfirming"; confirming: ConfirmAction }
    | { type: "startOperation"; operation: OperacionMapa; message: UserMessage }
    | { type: "setCustomMode"; customMode: boolean };

export function mapControlsReducer(
    state: MapControlsState,
    action: MapControlsAction,
): MapControlsState {
    switch (action.type) {
        case "initStart":
        return {
            ...state,
            initError: null,
            message: progress("Preparando el editor…"),
        };
        case "initFail":
        return {
            ...state,
            initError: action.error,
            message: action.message,
        };
        case "applyWorkspace":
        return {
            ...state,
            workspace: action.workspace,
            customMode: action.customMode,
        };
        case "patchWorkspace":
        return {
            ...state,
            workspace: state.workspace
            ? { ...state.workspace, ...action.patch }
            : null,
            message: action.message ?? state.message,
        };
        case "setChoice":
        return { ...state, choice: action.choice };
        case "setMessage":
        return { ...state, message: action.message };
        case "setConfirming":
        return { ...state, confirming: action.confirming };
        case "startOperation":
        return {
            ...state,
            lastOperation: action.operation,
            message: action.message,
        };
        case "setCustomMode":
        return { ...state, customMode: action.customMode };
    }
}