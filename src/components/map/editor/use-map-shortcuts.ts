"use client";

import { useEffect, type Dispatch, type RefObject } from "react";
import type Konva from "konva";
import { ROTATION_STEP, type Point } from "@/lib/mapas/geometry";
import type { Tool } from "@/lib/mapas/types";
import type { MapEditorAction, MapEditorState } from "./map-editor-reducer";

export type RightPanOrigin = {
    stageX: number;
    stageY: number;
    startX: number;
    startY: number;
};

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

    useEffect(() => {
        const stage = stageRef.current;
        const container = stage?.container();
        if (!stage || !container) return;

        const resetCursor = () => {
        container.style.cursor =
            tool !== "select"
            ? "crosshair"
            : panModeRef.current
                ? "grab"
                : "default";
        };

        const handleMouseDown = (event: MouseEvent) => {
        if (event.button !== 2) return;
        event.preventDefault();
        rightPanRef.current = {
            stageX: stage.x(),
            stageY: stage.y(),
            startX: event.clientX,
            startY: event.clientY,
        };
        rightPanMovedRef.current = false;
        container.style.cursor = "grabbing";
        };

        const handleMouseMove = (event: MouseEvent) => {
        const origin = rightPanRef.current;
        if (!origin) return;
        if ((event.buttons & 2) === 0) {
            rightPanRef.current = null;
            resetCursor();
            return;
        }
        event.preventDefault();

        const dx = event.clientX - origin.startX;
        const dy = event.clientY - origin.startY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
            rightPanMovedRef.current = true;
        }
        stage.position({ x: origin.stageX + dx, y: origin.stageY + dy });
        stage.batchDraw();
        };

        const handleMouseUp = (event: MouseEvent) => {
        if (event.button !== 2 || !rightPanRef.current) return;
        event.preventDefault();
        rightPanRef.current = null;
        resetCursor();
        };

        const handleContextMenu = (event: MouseEvent) => {
        event.preventDefault();
        if (rightPanMovedRef.current) event.stopImmediatePropagation();
        };

        const handleWindowBlur = () => {
        if (!rightPanRef.current) return;
        rightPanRef.current = null;
        resetCursor();
        };

        container.addEventListener("mousedown", handleMouseDown);
        container.addEventListener("contextmenu", handleContextMenu, true);
        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
        window.addEventListener("blur", handleWindowBlur);

        return () => {
        container.removeEventListener("mousedown", handleMouseDown);
        container.removeEventListener("contextmenu", handleContextMenu, true);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
        window.removeEventListener("blur", handleWindowBlur);
        rightPanRef.current = null;
        };
    }, [panModeRef, rightPanMovedRef, rightPanRef, stageRef, tool]);

    useEffect(() => {
        const isTypingTarget = (target: EventTarget | null) => {
        const element = target as HTMLElement | null;
        return Boolean(
            element &&
            (element.tagName === "INPUT" ||
                element.tagName === "TEXTAREA" ||
                element.tagName === "SELECT" ||
                element.isContentEditable),
        );
        };

        const handleKeyDown = (event: KeyboardEvent) => {
        if (cloudBusy || isTypingTarget(event.target)) return;

        if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") {
            if (infoDialogOpen || areaPanelOpen || labelEditor) return;
            event.preventDefault();
            if (event.shiftKey) redo();
            else undo();
            return;
        }

        if (
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            event.code === "KeyS"
        ) {
            if (infoDialogOpen || areaPanelOpen || labelEditor) return;
            event.preventDefault();
            saveRef.current();
            return;
        }

        if (
            (event.ctrlKey || event.metaKey) &&
            event.shiftKey &&
            event.code === "KeyE"
        ) {
            event.preventDefault();
            handleExport();
            return;
        }

        if (
            (event.ctrlKey || event.metaKey) &&
            event.shiftKey &&
            event.code === "KeyA"
        ) {
            event.preventDefault();
            dispatch({ type: "setAreaPanelOpen", open: true });
            return;
        }

        if (
            event.code === "KeyH" &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !event.shiftKey
        ) {
            if (!event.repeat) {
            panModeRef.current = true;
            dispatch({ type: "setPanMode", active: true });
            }
            return;
        }

        if (
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            event.code === "KeyC"
        ) {
            event.preventDefault();
            copySelection(false);
            return;
        }
        if (
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            event.code === "KeyX"
        ) {
            event.preventDefault();
            copySelection(true);
            return;
        }
        if (
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            event.code === "KeyV"
        ) {
            event.preventDefault();
            pasteClipboard(stageRef.current?.getRelativePointerPosition() ?? null);
            return;
        }
        if (
            event.shiftKey &&
            (event.key === "+" || event.key === "=" || event.code === "NumpadAdd")
        ) {
            event.preventDefault();
            scaleSelectionBy(1.1);
            return;
        }
        if (
            event.shiftKey &&
            (event.key === "-" ||
            event.key === "_" ||
            event.code === "NumpadSubtract")
        ) {
            event.preventDefault();
            scaleSelectionBy(0.9);
            return;
        }

        if (
            event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            event.code === "KeyP"
        ) {
            event.preventDefault();
            activateTool("polygon");
            return;
        }

        if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
            const toolByCode: Record<string, Tool> = {
            KeyV: "select",
            KeyP: "line",
            KeyR: "square",
            KeyT: "triangle",
            KeyN: "add-node",
            KeyD: "door",
            };
            const shortcutTool = toolByCode[event.code];
            if (shortcutTool) {
            event.preventDefault();
            activateTool(shortcutTool);
            return;
            }
            if (event.code === "KeyU") {
            event.preventDefault();
            handleUnionSelected();
            return;
            }
        }

        if (event.key === "Escape") {
            clearMarquee();
            clearColorEdit();
            dispatch({ type: "escapeInteraction" });
            return;
        }

        if (
            (event.key === "Delete" || event.key === "Backspace") &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            selectedIdsRef.current.length > 0
        ) {
            event.preventDefault();
            handleDeleteSelected();
            return;
        }

        if (
            event.key === "Enter" &&
            tool === "polygon" &&
            draftPoints.length >= 6
        ) {
            finishPolygon(draftPoints);
            return;
        }

        if (
            selectedIdsRef.current.length > 0 &&
            (event.key === "[" || event.key === "]")
        ) {
            event.preventDefault();
            rotateSelectedBy(event.key === "]" ? ROTATION_STEP : -ROTATION_STEP);
        }

        if (
            (event.key === "s" || event.key === "S") &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
        ) {
            event.preventDefault();
            dispatch({ type: "toggleSnap" });
        }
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