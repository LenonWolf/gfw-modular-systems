"use client";

import { useCallback, useRef } from "react";
import type Konva from "konva";
import {
    getCentroid,
    getCombinedBounds,
    getScaleHandlePoint,
    pointsWithinRect,
    scalePointsFromAnchor,
    type Point,
    type ScaleHandle,
} from "@/lib/mapas/geometry";
import { normalizeDoors } from "@/lib/mapas/doors";
import type { MapHistorySnapshot } from "@/lib/mapas/history";
import type { ShapeTransformDeps } from "./shape-transform-deps";

// Escala: con los tiradores del lienzo y por factor desde el teclado
export function useScaleTransform(deps: ShapeTransformDeps) {
    const { shapesRef, selectedIdsRef, mapRect, setShapes, captureSnapshot, pushUndoSnapshot, recordUndo } = deps;
    const scaleDragRef = useRef<{
        handle: ScaleHandle;
        ids: number[];
        points: Record<number, number[]>;
        bounds: { minX: number; minY: number; maxX: number; maxY: number };
        center: Point;
        start: Point;
        startDist: number;
        snapshot: MapHistorySnapshot;
        moved: boolean;
    } | null>(null);

    const scaleSelectionBy = useCallback(
        (factor: number) => {
        const ids = selectedIdsRef.current;
        const selected = shapesRef.current.filter((s) => ids.includes(s.id));
        if (selected.length === 0) return;
        const center = getCentroid(selected.flatMap((s) => s.points));
        const scaled: Record<number, number[]> = {};
        for (const s of selected) {
            scaled[s.id] = scalePointsFromAnchor(s.points, center, factor, factor);
        }
        if (!pointsWithinRect(Object.values(scaled).flat(), mapRect)) return;
        recordUndo();
        const next = shapesRef.current.map((s) => {
            const pts = scaled[s.id];
            if (!pts) return s;
            return {
            ...s,
            points: pts,
            doors: s.doors ? normalizeDoors(s.doors, pts, s.kind) : s.doors,
            };
        });
        shapesRef.current = next;
        setShapes(next);
        },
        [mapRect, recordUndo, selectedIdsRef, setShapes, shapesRef],
    );

    const handleScaleDragStart = useCallback(
        (handle: ScaleHandle, e: Konva.KonvaEventObject<DragEvent>) => {
        const ids = selectedIdsRef.current;
        const selected = shapesRef.current.filter((s) => ids.includes(s.id));
        const stage = e.target.getStage();
        if (!stage || selected.length === 0) return;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;
        const bounds = getCombinedBounds(selected.map((s) => s.points));
        const center = getCentroid(selected.flatMap((s) => s.points));
        const points: Record<number, number[]> = {};
        for (const s of selected) points[s.id] = [...s.points];
        const startDist = Math.max(
            1,
            Math.hypot(pointer.x - center.x, pointer.y - center.y),
        );
        scaleDragRef.current = {
            handle,
            ids,
            points,
            bounds,
            center,
            start: pointer,
            startDist,
            snapshot: captureSnapshot(),
            moved: false,
        };
        },
        [captureSnapshot, selectedIdsRef, shapesRef],
    );

    const handleScaleDragMove = useCallback(
        (handle: ScaleHandle, e: Konva.KonvaEventObject<DragEvent>) => {
        const origin = scaleDragRef.current;
        const stage = e.target.getStage();
        if (!origin || origin.handle !== handle || !stage) return;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return;
        const evt = e.evt as MouseEvent;
        const symmetric = evt.altKey;
        const uniform = evt.shiftKey;
        const minS = 12;
        const bw = Math.max(minS, origin.bounds.maxX - origin.bounds.minX);
        const bh = Math.max(minS, origin.bounds.maxY - origin.bounds.minY);
        let anchor = { x: origin.center.x, y: origin.center.y };
        let sx = 1;
        let sy = 1;

        if (symmetric) {
            anchor = origin.center;
            const dx0 = origin.start.x - origin.center.x;
            const dy0 = origin.start.y - origin.center.y;
            const dx1 = pointer.x - origin.center.x;
            const dy1 = pointer.y - origin.center.y;
            const affectsX = handle.includes("e") || handle.includes("w");
            const affectsY = handle.includes("n") || handle.includes("s");
            const rx = Math.max(
            0.1,
            Math.abs(dx1) / Math.max(minS / 2, Math.abs(dx0) || bw / 2),
            );
            const ry = Math.max(
            0.1,
            Math.abs(dy1) / Math.max(minS / 2, Math.abs(dy0) || bh / 2),
            );
            if (affectsX && affectsY) {
            sx = rx;
            sy = ry;
            } else if (affectsX) {
            sx = rx;
            sy = 1;
            } else if (affectsY) {
            sy = ry;
            sx = 1;
            } else {
            const f = Math.max(0.1, Math.hypot(dx1, dy1) / origin.startDist);
            sx = f;
            sy = f;
            }
            if (uniform) {
            const f =
                affectsX && affectsY
                ? Math.max(sx, sy)
                : affectsX
                    ? sx
                    : affectsY
                    ? sy
                    : Math.max(sx, sy);
            sx = f;
            sy = f;
            }
        } else {
            const ax = handle.includes("w")
            ? origin.bounds.maxX
            : handle.includes("e")
                ? origin.bounds.minX
                : origin.center.x;
            const ay = handle.includes("n")
            ? origin.bounds.maxY
            : handle.includes("s")
                ? origin.bounds.minY
                : origin.center.y;
            anchor = { x: ax, y: ay };
            if (handle.includes("e")) sx = Math.max(0.1, (pointer.x - anchor.x) / bw);
            else if (handle.includes("w")) {
            sx = Math.max(0.1, (anchor.x - pointer.x) / bw);
            }
            if (handle.includes("s")) sy = Math.max(0.1, (pointer.y - anchor.y) / bh);
            else if (handle.includes("n")) {
            sy = Math.max(0.1, (anchor.y - pointer.y) / bh);
            }
            if (uniform) {
            const f =
                handle.includes("e") || handle.includes("w")
                ? sx
                : handle.includes("n") || handle.includes("s")
                    ? sy
                    : Math.max(sx, sy);
            sx = f;
            sy = f;
            }
            if ((handle === "n" || handle === "s") && !uniform) sx = 1;
            if ((handle === "e" || handle === "w") && !uniform) sy = 1;
        }

        const scaled: Record<number, number[]> = {};
        for (const id of origin.ids) {
            scaled[id] = scalePointsFromAnchor(origin.points[id], anchor, sx, sy);
        }
        if (!pointsWithinRect(Object.values(scaled).flat(), mapRect)) return;
        origin.moved = true;
        setShapes((prev) =>
            prev.map((s) => {
            const pts = scaled[s.id];
            if (!pts) return s;
            return {
                ...s,
                points: pts,
                doors: s.doors ? normalizeDoors(s.doors, pts, s.kind) : s.doors,
            };
            }),
        );
        e.target.position(
            getScaleHandlePoint(getCombinedBounds(Object.values(scaled)), handle),
        );
        },
        [mapRect, setShapes],
    );

    const handleScaleDragEnd = useCallback(() => {
        const origin = scaleDragRef.current;
        if (origin?.moved) pushUndoSnapshot(origin.snapshot);
        scaleDragRef.current = null;
    }, [pushUndoSnapshot]);

    return { scaleSelectionBy, handleScaleDragStart, handleScaleDragMove, handleScaleDragEnd };
}
