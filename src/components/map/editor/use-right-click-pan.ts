"use client";

import { useEffect, type RefObject } from "react";
import type Konva from "konva";
import type { Tool } from "@/lib/mapas/types";

export type RightPanOrigin = {
    stageX: number;
    stageY: number;
    startX: number;
    startY: number;
};

// Desplazar el lienzo arrastrando con el botón derecho. Si hubo arrastre,
// se cancela el menú contextual para que no aparezca al soltar.
export function useRightClickPan({
    stageRef,
    panModeRef,
    rightPanRef,
    rightPanMovedRef,
    tool,
}: {
    stageRef: RefObject<Konva.Stage | null>;
    panModeRef: RefObject<boolean>;
    rightPanRef: RefObject<RightPanOrigin | null>;
    rightPanMovedRef: RefObject<boolean>;
    tool: Tool;
}) {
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
}
