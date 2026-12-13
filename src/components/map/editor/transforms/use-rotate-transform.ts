"use client";

import { useCallback, useRef } from "react";
import type Konva from "konva";
import {
    ROTATE_HANDLE_OFFSET,
    ROTATION_STEP,
    getCentroid,
    getMaxRadius,
    pointsWithinRect,
    rotatePoints,
    type Point,
} from "@/lib/mapas/geometry";
import type { MapHistorySnapshot } from "@/lib/mapas/history";
import type { ShapeTransformDeps } from "./shape-transform-deps";

// Rotación: con el tirador del lienzo y por pasos desde el teclado
export function useRotateTransform(deps: ShapeTransformDeps) {
    const { stageRef, shapesRef, selectedIdsRef, mapRect, selectionRotation, setShapes, dispatch, captureSnapshot, pushUndoSnapshot, recordUndo } = deps;
    const rotateOriginRef = useRef<{
        ids: number[];
        points: Record<number, number[]>;
        rotations: Record<number, number>;
        center: Point;
        rotation: number;
        startPointerAngle: number;
        handleRadius: number;
        appliedDelta: number;
        snapshot: MapHistorySnapshot;
    } | null>(null);

    const handleRotateStart = () => {
        const stage = stageRef.current;
        const ids = selectedIdsRef.current;
        const selected = shapesRef.current.filter((shape) => ids.includes(shape.id));
        if (!stage || selected.length === 0) return;

        const combined = selected.flatMap((shape) => shape.points);
        const center = getCentroid(combined);
        const pointer = stage.getRelativePointerPosition();
        const startPointerAngle = pointer
        ? Math.atan2(pointer.y - center.y, pointer.x - center.x)
        : -Math.PI / 2;

        const points: Record<number, number[]> = {};
        const rotations: Record<number, number> = {};
        for (const shape of selected) {
        points[shape.id] = [...shape.points];
        rotations[shape.id] = shape.rotation ?? 0;
        }

        rotateOriginRef.current = {
        ids,
        points,
        rotations,
        center,
        rotation:
            ids.length === 1 ? rotations[selected[0].id] : selectionRotation,
        startPointerAngle,
        handleRadius: getMaxRadius(combined, center) + ROTATE_HANDLE_OFFSET,
        appliedDelta: 0,
        snapshot: captureSnapshot(),
        };
    };

    const handleRotateMove = (e: Konva.KonvaEventObject<DragEvent>) => {
        const origin = rotateOriginRef.current;
        const stage = stageRef.current;
        if (!origin || !stage) return;

        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;

        const pointerAngle = Math.atan2(
        pointer.y - origin.center.y,
        pointer.x - origin.center.x,
        );
        let delta = pointerAngle - origin.startPointerAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;

        let rotation = origin.rotation + delta;
        if (!e.evt.altKey) {
        rotation = Math.round(rotation / ROTATION_STEP) * ROTATION_STEP;
        }

        const appliedDelta = rotation - origin.rotation;
        const combined = origin.ids.flatMap((id) =>
        rotatePoints(origin.points[id], origin.center, appliedDelta),
        );

        if (!pointsWithinRect(combined, mapRect)) {
        const currentRotation = origin.rotation + origin.appliedDelta;
        e.target.position({
            x: origin.center.x + Math.sin(currentRotation) * origin.handleRadius,
            y: origin.center.y - Math.cos(currentRotation) * origin.handleRadius,
        });
        return;
        }

        origin.appliedDelta = appliedDelta;
        setShapes((prev) =>
        prev.map((shape) => {
            const original = origin.points[shape.id];
            if (!original) return shape;
            return {
            ...shape,
            points: rotatePoints(original, origin.center, appliedDelta),
            rotation: (origin.rotations[shape.id] ?? 0) + appliedDelta,
            };
        }),
        );

        if (origin.ids.length > 1) {
        dispatch({ type: "setSelectionRotation", rotation });
        }

        e.target.position({
        x: origin.center.x + Math.sin(rotation) * origin.handleRadius,
        y: origin.center.y - Math.cos(rotation) * origin.handleRadius,
        });
    };

    const handleRotateEnd = () => {
        const origin = rotateOriginRef.current;
        if (origin && Math.abs(origin.appliedDelta) > 0.01) {
        pushUndoSnapshot(origin.snapshot);
        }
        rotateOriginRef.current = null;
        dispatch({ type: "setGuides", guides: [] });
    };

    const rotateSelectedBy = useCallback(
        (delta: number) => {
        const ids = selectedIdsRef.current;
        const selected = shapesRef.current.filter((shape) =>
            ids.includes(shape.id),
        );
        if (selected.length === 0) return;

        const combined = selected.flatMap((shape) => shape.points);
        const center = getCentroid(combined);
        const rotated = selected.flatMap((shape) =>
            rotatePoints(shape.points, center, delta),
        );
        if (!pointsWithinRect(rotated, mapRect)) return;

        recordUndo();
        setShapes((prev) =>
            prev.map((shape) => {
            if (!ids.includes(shape.id)) return shape;
            return {
                ...shape,
                points: rotatePoints(shape.points, center, delta),
                rotation: (shape.rotation ?? 0) + delta,
            };
            }),
        );

        if (ids.length > 1) {
            dispatch({ type: "addSelectionRotation", delta });
        }
        },
        [dispatch, mapRect, recordUndo, selectedIdsRef, setShapes, shapesRef],
    );

    return { handleRotateStart, handleRotateMove, handleRotateEnd, rotateSelectedBy };
}
