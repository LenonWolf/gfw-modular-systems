"use client";

import type { Dispatch, RefObject } from "react";
import { Group } from "react-konva";
import type { Shape, Tool } from "@/lib/mapas/types";
import { DoorGlyph } from "./konva-glyphs";
import type { MapEditorAction } from "./map-editor-reducer";
import type { RightPanOrigin } from "./use-right-click-pan";
import type { useStageInteractions } from "./use-stage-interactions";

type ShapeDoorsProps = {
    shape: Shape;
    tool: Tool;
    panMode: boolean;
    hoveredDoorKey: string | null;
    panModeRef: RefObject<boolean>;
    rightPanRef: RefObject<RightPanOrigin | null>;
    rightPanMovedRef: RefObject<boolean>;
    dispatch: Dispatch<MapEditorAction>;
    onSelectShape: (ids: number[]) => void;
    interactions: ReturnType<typeof useStageInteractions>;
};

// Puertas de una figura: seleccionar, girar (doble clic) y quitar (Alt+clic o clic derecho)
export function ShapeDoors({
    shape,
    tool,
    panMode,
    hoveredDoorKey,
    panModeRef,
    rightPanRef,
    rightPanMovedRef,
    dispatch,
    onSelectShape,
    interactions,
}: ShapeDoorsProps) {
    return (
        <>
            {shape.doors?.map((door) => {
            const doorKey = `${shape.id}-${door.id}`;
            return (
                <Group
                key={doorKey}
                listening={(tool === "select" || tool === "door") && !panMode}
                onMouseDown={(event) => {
                    if (event.evt.button !== 0 || panModeRef.current) return;
                    if (event.evt.altKey) {
                    event.cancelBubble = true;
                    event.evt.preventDefault();
                    interactions.removeDoor(shape.id, door.id);
                    return;
                    }
                    if (tool === "door") return;
                    event.cancelBubble = true;
                    onSelectShape([shape.id]);
                }}
                onMouseEnter={(event) => {
                    if (panModeRef.current || rightPanRef.current) return;
                    dispatch({ type: "setHoveredDoorKey", key: doorKey });
                    const container = event.target.getStage()?.container();
                    if (container) {
                    container.style.cursor = event.evt.altKey
                        ? "not-allowed"
                        : "pointer";
                    }
                }}
                onMouseLeave={(event) => {
                    if (rightPanRef.current) return;
                    dispatch({ type: "setHoveredDoorKey", key: null });
                    const container = event.target.getStage()?.container();
                    if (container) {
                    container.style.cursor = panModeRef.current
                        ? "grab"
                        : "default";
                    }
                }}
                onDblClick={(event) => {
                    event.cancelBubble = true;
                    interactions.toggleDoorSwing(shape.id, door.id);
                }}
                onDblTap={(event) => {
                    event.cancelBubble = true;
                    interactions.toggleDoorSwing(shape.id, door.id);
                }}
                onContextMenu={(event) => {
                    event.evt.preventDefault();
                    event.cancelBubble = true;
                    if (rightPanMovedRef.current) return;
                    interactions.removeDoor(shape.id, door.id);
                }}
                >
                <DoorGlyph
                    points={shape.points}
                    door={door}
                    emphasized={hoveredDoorKey === doorKey}
                />
                </Group>
            );
            })}
        </>
    );
}
