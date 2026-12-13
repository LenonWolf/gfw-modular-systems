"use client";

import { useCallback } from "react";
import type { Point } from "@/lib/mapas/geometry";
import {
    createDoor,
    normalizeDoors,
    resolveDoorPlacement,
    type Door,
} from "@/lib/mapas/doors";
import {
    DOOR_STATUS_MESSAGES,
    buildPresetPoints,
    getPresetCenter,
} from "../map-editor-helpers";
import type { MapPointer } from "./map-pointer";
import type { StageInteractionDeps } from "./stage-interaction-deps";

// Crear figuras (polígono, cuadrado, triángulo, línea, nodo) y poner, quitar o girar puertas
export function useShapeBuilders(deps: StageInteractionDeps, { getRawMapPoint, getDoorTolerance }: MapPointer) {
    const { shapesRef, nextIdRef, panModeRef, tool, fillColor, mapRect, setShapes, dispatch, applySelection, recordUndo } = deps;

    const updateDoorPreview = (point: Point | null) => {
        if (!point || tool !== "door" || panModeRef.current) {
        dispatch({ type: "setDoorPreview", preview: null });
        return;
        }

        const placement = resolveDoorPlacement(
        shapesRef.current,
        point,
        getDoorTolerance(),
        );

        if (!placement.target || placement.shapeId === null) {
        dispatch({ type: "setDoorPreview", preview: null });
        if (placement.status === "valid") {
            dispatch({ type: "setMessage", channel: "door", message: null });
        }
        return;
        }

        dispatch({
        type: "setDoorPreview",
        preview: {
            shapeId: placement.shapeId,
            target: placement.target,
            status: placement.status,
        },
        });
        if (placement.status === "valid") {
        dispatch({ type: "setMessage", channel: "door", message: null });
        }
    };

    const finishPolygon = useCallback(
        (points: number[]) => {
        const clean: number[] = [];
        for (let i = 0; i < points.length; i += 2) {
            const x = points[i];
            const y = points[i + 1];
            const lastX = clean[clean.length - 2];
            const lastY = clean[clean.length - 1];
            if (
            clean.length >= 2 &&
            Math.abs(lastX - x) < 0.5 &&
            Math.abs(lastY - y) < 0.5
            ) {
            continue;
            }
            clean.push(x, y);
        }

        if (clean.length < 6) return;

        recordUndo();
        const id = nextIdRef.current++;
        setShapes((prev) => [
            ...prev,
            { id, kind: "polygon", points: clean, fill: fillColor },
        ]);
        dispatch({ type: "setDraftPoints", points: [] });
        applySelection([id]);
        dispatch({ type: "changeTool", tool: "select" });
        },
        [applySelection, dispatch, fillColor, nextIdRef, recordUndo, setShapes],
    );

    const addPresetShape = (kind: "square" | "triangle", x: number, y: number) => {
        const center = getPresetCenter(kind, x, y, mapRect);
        const points = buildPresetPoints(kind, center.x, center.y);
        recordUndo();
        const id = nextIdRef.current++;
        setShapes((prev) => [...prev, { id, kind, points, fill: fillColor }]);
        dispatch({ type: "setDraftPoints", points: [] });
        applySelection([id]);
        dispatch({ type: "changeTool", tool: "select" });
    };

    const addLine = (x1: number, y1: number, x2: number, y2: number) => {
        recordUndo();
        const id = nextIdRef.current++;
        setShapes((prev) => [...prev, { id, kind: "line", points: [x1, y1, x2, y2] }]);
        dispatch({ type: "setDraftPoints", points: [] });
        applySelection([id]);
        dispatch({ type: "changeTool", tool: "select" });
    };

    const insertNodeAt = (shapeId: number, edge: number, point: Point) => {
        const shape = shapesRef.current.find((s) => s.id === shapeId);
        if (!shape) return;
        recordUndo();
        const next = shapesRef.current.map((s) => {
        if (s.id !== shapeId) return s;
        const idx = (edge + 1) * 2;
        const points = [
            ...s.points.slice(0, idx),
            point.x,
            point.y,
            ...s.points.slice(idx),
        ];
        let doors = s.doors ? s.doors.map((d) => ({ ...d })) : undefined;
        if (doors && s.kind !== "line") {
            doors = doors.map((d) => (d.edge > edge ? { ...d, edge: d.edge + 1 } : d));
            doors = normalizeDoors(doors, points, s.kind);
        }
        return { ...s, points, doors };
        });
        shapesRef.current = next;
        setShapes(next);
        applySelection([shapeId]);
    };

    const addDoorFromPlacement = (
        placement: ReturnType<typeof resolveDoorPlacement>,
    ) => {
        if (!placement.target || placement.shapeId === null || placement.status !== "valid") {
        if (placement.status !== "valid") {
            dispatch({
            type: "setMessage",
            channel: "door",
            message: DOOR_STATUS_MESSAGES[placement.status],
            });
        }
        return;
        }

        const shape = shapesRef.current.find((item) => item.id === placement.shapeId);
        if (!shape) return;

        const door = createDoor(shape.points, placement.target);
        recordUndo();
        const nextShapes = shapesRef.current.map((item) =>
        item.id === shape.id
            ? { ...item, doors: [...(item.doors ?? []), door] }
            : item,
        );
        shapesRef.current = nextShapes;
        setShapes(nextShapes);
        applySelection([shape.id]);
        dispatch({ type: "setMessage", channel: "door", message: null });
        updateDoorPreview(getRawMapPoint());
    };

    const removeDoor = (shapeId: number, doorId: string) => {
        recordUndo();
        const nextShapes = shapesRef.current.map((shape) =>
        shape.id === shapeId
            ? {
                ...shape,
                doors: (shape.doors ?? []).filter((door) => door.id !== doorId),
            }
            : shape,
        );
        shapesRef.current = nextShapes;
        setShapes(nextShapes);
        updateDoorPreview(getRawMapPoint());
    };

    const toggleDoorSwing = (shapeId: number, doorId: string) => {
        recordUndo();
        setShapes((prev) =>
        prev.map((shape) =>
            shape.id === shapeId
            ? {
                ...shape,
                doors: (shape.doors ?? []).map((door): Door =>
                    door.id === doorId
                    ? { ...door, swing: door.swing === 1 ? -1 : 1 }
                    : door,
                ),
                }
            : shape,
        ),
        );
    };

    return {
        updateDoorPreview,
        finishPolygon,
        addPresetShape,
        addLine,
        insertNodeAt,
        addDoorFromPlacement,
        removeDoor,
        toggleDoorSwing,
    };
}
