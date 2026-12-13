"use client";

import { useEffect, type Dispatch, type RefObject } from "react";
import type Konva from "konva";
import type { Point } from "@/lib/mapas/geometry";
import type { Tool } from "@/lib/mapas/types";
import type { MapEditorAction, MapEditorState } from "./map-editor-reducer";
import { isTypingTarget, resolveShortcut, type ShortcutAction } from "./map-shortcut-keys";
import { useRightClickPan, type RightPanOrigin } from "./use-right-click-pan";

export type { RightPanOrigin } from "./use-right-click-pan";

// Atajos de teclado, cursor del lienzo, desplazamiento con clic derecho y
// cierre automático de los avisos. Qué hace cada tecla lo decide map-shortcut-keys.ts.
export function useMapShortcuts({
    stageRef,
    saveRef,
    selectedIdsRef,
    panModeRef,
    rightPanRef,
    rightPanMovedRef,
    state,
    dispatch,
    activateTool,
    finishPolygon,
    handleDeleteSelected,
    handleUnionSelected,
    rotateSelectedBy,
    copySelection,
    pasteClipboard,
    scaleSelectionBy,
    undo,
    redo,
    handleExport,
    clearMarquee,
    clearColorEdit,
}: {
    stageRef: RefObject<Konva.Stage | null>;
    saveRef: RefObject<() => void>;
    selectedIdsRef: RefObject<number[]>;
    panModeRef: RefObject<boolean>;
    rightPanRef: RefObject<RightPanOrigin | null>;
    rightPanMovedRef: RefObject<boolean>;
    state: MapEditorState;
    dispatch: Dispatch<MapEditorAction>;
    activateTool: (tool: Tool) => void;
    finishPolygon: (points: number[]) => void;
    handleDeleteSelected: () => void;
    handleUnionSelected: () => void;
    rotateSelectedBy: (delta: number) => void;
    copySelection: (cut?: boolean) => void;
    pasteClipboard: (at?: Point | null) => void;
    scaleSelectionBy: (factor: number) => void;
    undo: () => void;
    redo: () => void;
    handleExport: () => void;
    clearMarquee: () => void;
    clearColorEdit: () => void;
}) {
    const {
        tool,
        panMode,
        cloudBusy,
        draftPoints,
        areaPanelOpen,
        areaDialogShapeId,
        labelEditor,
        messages,
    } = state;
    const infoDialogOpen = areaDialogShapeId !== null;

    useEffect(() => {
        if (!messages.door) return;
        const timer = setTimeout(
        () => dispatch({ type: "setMessage", channel: "door", message: null }),
        4000,
        );
        return () => clearTimeout(timer);
    }, [dispatch, messages.door]);

    useEffect(() => {
        if (!messages.union) return;
        const timer = setTimeout(
        () => dispatch({ type: "setMessage", channel: "union", message: null }),
        4000,
        );
        return () => clearTimeout(timer);
    }, [dispatch, messages.union]);

    useEffect(() => {
        if (!messages.size) return;
        const timer = setTimeout(
        () => dispatch({ type: "setMessage", channel: "size", message: null }),
        4000,
        );
        return () => clearTimeout(timer);
    }, [dispatch, messages.size]);

    useEffect(() => {
        const container = stageRef.current?.container();
        if (!container) return;
        container.style.cursor =
        tool !== "select" ? "crosshair" : panMode ? "grab" : "default";
    }, [panMode, stageRef, tool]);

    useRightClickPan({ stageRef, panModeRef, rightPanRef, rightPanMovedRef, tool });

    useEffect(() => {
        const runShortcut = (action: ShortcutAction) => {
            switch (action.type) {
                case "undo": return undo();
                case "redo": return redo();
                case "save": return saveRef.current();
                case "export": return handleExport();
                case "openAreaPanel": return dispatch({ type: "setAreaPanelOpen", open: true });
                case "startPan":
                    panModeRef.current = true;
                    return dispatch({ type: "setPanMode", active: true });
                case "copy": return copySelection(action.cut);
                case "paste": return pasteClipboard(stageRef.current?.getRelativePointerPosition() ?? null);
                case "scale": return scaleSelectionBy(action.factor);
                case "tool": return activateTool(action.tool);
                case "union": return handleUnionSelected();
                case "escape":
                    clearMarquee();
                    clearColorEdit();
                    return dispatch({ type: "escapeInteraction" });
                case "delete": return handleDeleteSelected();
                case "finishPolygon": return finishPolygon(draftPoints);
                case "rotate": return rotateSelectedBy(action.delta);
                case "toggleSnap": return dispatch({ type: "toggleSnap" });
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            const result = resolveShortcut(event, {
                busy: cloudBusy,
                typing: isTypingTarget(event.target),
                dialogOpen: infoDialogOpen || areaPanelOpen || Boolean(labelEditor),
                tool,
                draftPointCount: draftPoints.length,
                hasSelection: selectedIdsRef.current.length > 0,
            });
            if (!result) return;
            if (result.preventDefault) event.preventDefault();
            runShortcut(result.action);
        };

        const handleKeyUp = (event: KeyboardEvent) => {
        if (event.code === "KeyH") {
            panModeRef.current = false;
            dispatch({ type: "setPanMode", active: false });
        }
        };

        const handleBlur = () => {
        panModeRef.current = false;
        dispatch({ type: "setPanMode", active: false });
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);
        window.addEventListener("blur", handleBlur);

        return () => {
        window.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("keyup", handleKeyUp);
        window.removeEventListener("blur", handleBlur);
        };
    }, [
        activateTool,
        areaPanelOpen,
        clearColorEdit,
        clearMarquee,
        cloudBusy,
        copySelection,
        dispatch,
        draftPoints,
        finishPolygon,
        handleDeleteSelected,
        handleExport,
        handleUnionSelected,
        infoDialogOpen,
        labelEditor,
        panModeRef,
        pasteClipboard,
        redo,
        rotateSelectedBy,
        saveRef,
        scaleSelectionBy,
        selectedIdsRef,
        stageRef,
        tool,
        undo,
    ]);
}
