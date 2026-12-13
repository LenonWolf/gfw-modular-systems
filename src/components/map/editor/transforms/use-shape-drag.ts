"use client";

import { useRef } from "react";
import type Konva from "konva";
import {
    SNAP_DISTANCE,
    clampPointToRect,
    clampTranslationToBounds,
    type Point,
} from "@/lib/mapas/geometry";
import {
    clearSnapSession,
    createSnapSession,
    snapTranslationWithSession,
    snapVertexWithSession,
} from "@/lib/mapas/snapping";
import { normalizeDoors } from "@/lib/mapas/doors";
import type { MapHistorySnapshot } from "@/lib/mapas/history";
import type { Shape } from "@/lib/mapas/types";
import type { ShapeTransformDeps } from "./shape-transform-deps";

// Arrastre de figuras completas y de vértices, con snapping y límites del mapa
export function useShapeDrag(deps: ShapeTransformDeps) {
    const { stageRef, shapesRef, selectedIdsRef, mapRect, snapEnabled, setShapes, dispatch, applySelection, captureSnapshot, pushUndoSnapshot } = deps;
    const snapSessionRef = useRef(createSnapSession());

    const shapeDragOriginRef = useRef<{
        ids: number[];
        points: Record<number, number[]>;
        startPointer: Point;
        snapshot: MapHistorySnapshot;
        lastDx: number;
        lastDy: number;
    } | null>(null);

    const vertexDragOriginRef = useRef<{
        id: number;
        anchor: number;
        original: Point;
        startPointer: Point;
        snapshot: MapHistorySnapshot;
        moved: boolean;
    } | null>(null);

    const getSnapThreshold = () =>
        SNAP_DISTANCE / (stageRef.current?.scaleX() ?? 1);

    const getOtherPoints = (id: number) =>
        shapesRef.current
        .filter((shape) => shape.id !== id)
        .map((shape) => shape.points);

    const getOtherPointsExcluding = (ids: number[]) =>
        shapesRef.current
        .filter((shape) => !ids.includes(shape.id))
        .map((shape) => shape.points);

    const handleShapeDragStart = (shape: Shape) => {
        const currentIds = selectedIdsRef.current;
        const ids = currentIds.includes(shape.id) ? currentIds : [shape.id];
        if (!currentIds.includes(shape.id)) applySelection([shape.id]);

        const points: Record<number, number[]> = {};
        for (const item of shapesRef.current) {
        if (ids.includes(item.id)) points[item.id] = [...item.points];
        }

        const startPointer =
        stageRef.current?.getRelativePointerPosition() ?? { x: 0, y: 0 };
        clearSnapSession(snapSessionRef.current);
        shapeDragOriginRef.current = {
        ids,
        points,
        startPointer,
        snapshot: captureSnapshot(),
        lastDx: 0,
        lastDy: 0,
        };
    };

    const handleShapeDragMove = (
        id: number,
        e: Konva.KonvaEventObject<DragEvent>,
    ) => {
        const origin = shapeDragOriginRef.current;
        const stage = stageRef.current;
        if (!origin || !origin.points[id] || !stage) return;

        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;
        e.target.position({ x: 0, y: 0 });

        const combined = origin.ids.flatMap((itemId) => origin.points[itemId]);
        const snapped = snapTranslationWithSession(snapSessionRef.current, {
        points: combined,
        dx: pointer.x - origin.startPointer.x,
        dy: pointer.y - origin.startPointer.y,
        others: getOtherPointsExcluding(origin.ids),
        threshold: getSnapThreshold(),
        enabled: snapEnabled,
        });
        const clamped = clampTranslationToBounds({
        points: combined,
        dx: snapped.dx,
        dy: snapped.dy,
        rect: mapRect,
        });

        origin.lastDx = clamped.dx;
        origin.lastDy = clamped.dy;
        dispatch({ type: "setGuides", guides: snapped.guides });
        setShapes((prev) =>
        prev.map((shape) => {
            const original = origin.points[shape.id];
            if (!original) return shape;
            return {
            ...shape,
            points: original.map(
                (value, index) => value + (index % 2 === 0 ? clamped.dx : clamped.dy),
            ),
            };
        }),
        );
    };

    const handleShapeDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
        e.target.position({ x: 0, y: 0 });
        const origin = shapeDragOriginRef.current;
        if (
        origin &&
        (Math.abs(origin.lastDx) > 0.01 || Math.abs(origin.lastDy) > 0.01)
        ) {
        pushUndoSnapshot(origin.snapshot);
        }
        shapeDragOriginRef.current = null;
        clearSnapSession(snapSessionRef.current);
        dispatch({ type: "setGuides", guides: [] });
    };

    const handleVertexDragStart = (id: number, anchor: number) => {
        const stage = stageRef.current;
        const shape = shapesRef.current.find((item) => item.id === id);
        if (!stage || !shape) return;

        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        clearSnapSession(snapSessionRef.current);
        vertexDragOriginRef.current = {
        id,
        anchor,
        original: {
            x: shape.points[anchor * 2],
            y: shape.points[anchor * 2 + 1],
        },
        startPointer: pointer,
        snapshot: captureSnapshot(),
        moved: false,
        };
    };

    const handleVertexDrag = (
        id: number,
        anchor: number,
        e: Konva.KonvaEventObject<DragEvent>,
    ) => {
        const origin = vertexDragOriginRef.current;
        const stage = stageRef.current;
        if (!origin || origin.id !== id || origin.anchor !== anchor || !stage) {
        return;
        }

        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        const raw = {
        x: origin.original.x + pointer.x - origin.startPointer.x,
        y: origin.original.y + pointer.y - origin.startPointer.y,
        };
        const snapped = snapVertexWithSession(snapSessionRef.current, {
        points: [raw.x, raw.y],
        dx: 0,
        dy: 0,
        others: getOtherPoints(id),
        threshold: getSnapThreshold(),
        enabled: snapEnabled,
        });
        const finalPoint = clampPointToRect(
        { x: snapped.dx + raw.x, y: snapped.dy + raw.y },
        mapRect,
        );

        origin.moved =
        Math.abs(finalPoint.x - origin.original.x) > 0.01 ||
        Math.abs(finalPoint.y - origin.original.y) > 0.01;
        e.target.position(finalPoint);
        dispatch({ type: "setGuides", guides: snapped.guides });
        setShapes((prev) =>
        prev.map((shape) => {
            if (shape.id !== id) return shape;
            const points = [...shape.points];
            points[anchor * 2] = finalPoint.x;
            points[anchor * 2 + 1] = finalPoint.y;
            return { ...shape, points };
        }),
        );
    };

    const handleVertexDragEnd = () => {
        const origin = vertexDragOriginRef.current;
        if (origin) {
        if (origin.moved) pushUndoSnapshot(origin.snapshot);
        setShapes((prev) =>
            prev.map((shape) =>
            shape.id === origin.id && shape.doors?.length
                ? {
                    ...shape,
                    doors: normalizeDoors(shape.doors, shape.points, shape.kind),
                }
                : shape,
            ),
        );
        }
        vertexDragOriginRef.current = null;
        clearSnapSession(snapSessionRef.current);
        dispatch({ type: "setGuides", guides: [] });
    };

    return { handleShapeDragStart, handleShapeDragMove, handleShapeDragEnd, handleVertexDragStart, handleVertexDrag, handleVertexDragEnd };
}
