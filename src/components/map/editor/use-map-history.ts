"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type Dispatch,
    type RefObject,
} from "react";
import {
    getArea,
    shapeSnapshot,
    subscribeAreaStorage,
    updateAreaName,
    updateAreaShape,
    upsertArea,
} from "@/lib/mapas/area-storage";
import { cachedWorkspace, cacheWorkspace } from "@/lib/mapas/cloud";
import {
    createHistorySnapshot,
    popHistorySnapshot,
    pushHistorySnapshot,
    type MapHistorySnapshot,
} from "@/lib/mapas/history";
import type { AreaRecord, Shape } from "@/lib/mapas/types";
import type { MapEditorAction } from "./map-editor-reducer";

export function useMapHistory({
    selectedIdsRef,
    dispatch,
}: {
    selectedIdsRef: RefObject<number[]>;
    dispatch: Dispatch<MapEditorAction>;
}) {
    const [shapes, setShapes] = useState<Shape[]>([]);
    const shapesRef = useRef<Shape[]>([]);
    const nextIdRef = useRef(1);
    const undoStackRef = useRef<MapHistorySnapshot[]>([]);
    const redoStackRef = useRef<MapHistorySnapshot[]>([]);
    const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        shapesRef.current = shapes;
    }, [shapes]);

    useEffect(() => {
        return subscribeAreaStorage(() => {
        setShapes((prev) => {
            let changed = false;
            const next = prev.map((shape) => {
            if (!shape.areaId) return shape;
            const area = getArea(shape.areaId);
            if (!area || area.name === shape.name) return shape;
            changed = true;
            return { ...shape, name: area.name };
            });
            if (changed) shapesRef.current = next;
            return changed ? next : prev;
        });
        });
    }, []);

    useEffect(() => {
        if (persistTimerRef.current) clearTimeout(persistTimerRef.current);

        const areaShapes = shapes.filter((shape) => shape.areaId);
        if (areaShapes.length === 0) return;

        persistTimerRef.current = setTimeout(() => {
        for (const shape of areaShapes) {
            updateAreaShape(shape.areaId!, shapeSnapshot(shape));
        }
        }, 350);

        return () => {
        if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
        };
    }, [shapes]);

    const captureSnapshot = useCallback(
        (areas: AreaRecord[] = []) =>
        createHistorySnapshot(shapesRef.current, selectedIdsRef.current, areas),
        [selectedIdsRef],
    );

    const pushUndoSnapshot = useCallback((snapshot: MapHistorySnapshot) => {
        undoStackRef.current = pushHistorySnapshot(undoStackRef.current, snapshot);
        redoStackRef.current = [];
    }, []);

    const recordUndo = useCallback(
        (areas: AreaRecord[] = []) => pushUndoSnapshot(captureSnapshot(areas)),
        [captureSnapshot, pushUndoSnapshot],
    );

    const resetHistory = useCallback(() => {
        undoStackRef.current = [];
        redoStackRef.current = [];
    }, []);

    const restoreSnapshot = useCallback(
        (snapshot: MapHistorySnapshot) => {
        const copy = createHistorySnapshot(
            snapshot.shapes,
            snapshot.selection,
            snapshot.areas,
        );

        for (const area of copy.areas) upsertArea(area);

        const next = copy.shapes;
        for (const shape of next) {
            if (!shape.areaId) continue;
            const area = getArea(shape.areaId);
            if (!area) continue;
            if (shape.name && area.name !== shape.name) {
            updateAreaName(shape.areaId, shape.name);
            }
            updateAreaShape(shape.areaId, shapeSnapshot(shape));
        }

        shapesRef.current = next;
        setShapes(next);

        const ids = new Set(next.map((shape) => shape.id));
        const validSelection = Array.from(
            new Set(copy.selection.filter((id) => ids.has(id))),
        );
        selectedIdsRef.current = validSelection;
        dispatch({ type: "restoreAfterSnapshot", selection: validSelection });
        },
        [dispatch, selectedIdsRef],
    );

    const undo = useCallback(() => {
        const { snapshot, rest } = popHistorySnapshot(undoStackRef.current);
        if (!snapshot) return;

        undoStackRef.current = rest;
        redoStackRef.current = pushHistorySnapshot(
        redoStackRef.current,
        captureSnapshot(),
        );
        restoreSnapshot(snapshot);
    }, [captureSnapshot, restoreSnapshot]);

    const redo = useCallback(() => {
        const { snapshot, rest } = popHistorySnapshot(redoStackRef.current);
        if (!snapshot) return;

        redoStackRef.current = rest;
        undoStackRef.current = pushHistorySnapshot(
        undoStackRef.current,
        captureSnapshot(),
        );
        restoreSnapshot(snapshot);
    }, [captureSnapshot, restoreSnapshot]);

    const replaceShapes = useCallback(
        (loaded: Shape[]) => {
        nextIdRef.current = Math.max(0, ...loaded.map((shape) => shape.id)) + 1;
        shapesRef.current = loaded;
        selectedIdsRef.current = [];
        resetHistory();
        setShapes(loaded);
        dispatch({ type: "resetForLoadedShapes" });
        },
        [dispatch, resetHistory, selectedIdsRef],
    );

    const cacheBeforeArea = useCallback((nextShapes: Shape[]) => {
        const workspace = cachedWorkspace();
        if (workspace) cacheWorkspace({ ...workspace, shapes: nextShapes });
        for (const shape of nextShapes) {
        if (shape.areaId) updateAreaShape(shape.areaId, shapeSnapshot(shape));
        }
    }, []);

    return {
        shapes,
        setShapes,
        shapesRef,
        nextIdRef,
        captureSnapshot,
        pushUndoSnapshot,
        recordUndo,
        undo,
        redo,
        replaceShapes,
        cacheBeforeArea,
    };
}