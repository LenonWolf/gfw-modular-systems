"use client";

import { useCallback, useRef } from "react";
import { deleteArea, getArea } from "@/lib/mapas/area-storage";
import { unionRejectionMessage, unionShapes } from "@/lib/mapas/union";
import { resizeRejectionMessage, resizeShapesToSize } from "@/lib/mapas/resize";
import { withShapeColor } from "@/lib/mapas/shape-color";
import type { MapHistorySnapshot } from "@/lib/mapas/history";
import type { AreaRecord, Shape } from "@/lib/mapas/types";
import { failure, success } from "@/lib/client/user-messages";
import type { SelectionSizeDraft } from "../../selection-size-control";
import type { ShapeTransformDeps } from "./shape-transform-deps";

// Acciones sobre la selección: color, borrar, unir y tamaño exacto
export function useSelectionActions(deps: ShapeTransformDeps) {
    const { shapesRef, selectedIdsRef, nextIdRef, mapRect, setShapes, dispatch, applySelection, captureSnapshot, pushUndoSnapshot, recordUndo, cacheBeforeArea } = deps;
    const colorEditRef = useRef<{
        snapshot: MapHistorySnapshot;
        changed: boolean;
    } | null>(null);

    const beginColorEdit = useCallback(() => {
        if (colorEditRef.current || selectedIdsRef.current.length === 0) return;
        colorEditRef.current = { snapshot: captureSnapshot(), changed: false };
    }, [captureSnapshot, selectedIdsRef]);

    const applyColor = useCallback(
        (color: string) => {
        dispatch({ type: "setFillColor", color });
        if (selectedIdsRef.current.length === 0) return;
        setShapes((prev) => withShapeColor(prev, selectedIdsRef.current, color));
        if (colorEditRef.current) colorEditRef.current.changed = true;
        },
        [dispatch, selectedIdsRef, setShapes],
    );

    const commitColorEdit = useCallback(() => {
        const edit = colorEditRef.current;
        colorEditRef.current = null;
        if (edit?.changed) pushUndoSnapshot(edit.snapshot);
    }, [pushUndoSnapshot]);

    const clearColorEdit = useCallback(() => {
        colorEditRef.current = null;
    }, []);

    const handleDeleteSelected = useCallback(() => {
        if (selectedIdsRef.current.length === 0) return;
        const ids = new Set(selectedIdsRef.current);
        const areas: AreaRecord[] = [];

        for (const shape of shapesRef.current) {
        if (!ids.has(shape.id) || !shape.areaId) continue;
        const area = getArea(shape.areaId);
        if (area) areas.push(area);
        deleteArea(shape.areaId);
        }

        recordUndo(areas);
        setShapes((prev) => prev.filter((shape) => !ids.has(shape.id)));
        applySelection([]);
    }, [applySelection, recordUndo, selectedIdsRef, setShapes, shapesRef]);

    const handleUnionSelected = useCallback(() => {
        const current = shapesRef.current;
        const selected = current.filter((shape) =>
        selectedIdsRef.current.includes(shape.id),
        );
        const result = unionShapes(selected, mapRect);
        if (!result.ok) {
        dispatch({
            type: "setMessage",
            channel: "union",
            message: failure(unionRejectionMessage(result.reason)),
        });
        return;
        }

        const ids = new Set(result.removedIds);
        const areas: AreaRecord[] = [];
        for (const shape of selected) {
        if (!shape.areaId) continue;
        const area = getArea(shape.areaId);
        if (area) areas.push(area);
        }
        const insertAt = Math.min(
        ...current.map((shape, index) => (ids.has(shape.id) ? index : Infinity)),
        );
        recordUndo(areas);

        const merged: Shape = { ...result.shape, id: nextIdRef.current++ };
        const next = current.filter((shape) => !ids.has(shape.id));
        next.splice(Number.isFinite(insertAt) ? insertAt : next.length, 0, merged);
        cacheBeforeArea(next);
        shapesRef.current = next;
        setShapes(next);
        applySelection([merged.id]);
        dispatch({
        type: "setMessage",
        channel: "union",
        message: success("Figuras unidas correctamente."),
        });
    }, [
        applySelection,
        cacheBeforeArea,
        dispatch,
        mapRect,
        nextIdRef,
        recordUndo,
        selectedIdsRef,
        setShapes,
        shapesRef,
    ]);

    const applySize = useCallback(
        (draft: SelectionSizeDraft): boolean => {
        const selected = shapesRef.current.filter((shape) =>
            selectedIdsRef.current.includes(shape.id),
        );
        const result = resizeShapesToSize(
            selected,
            Number(draft.width),
            Number(draft.height),
            mapRect,
        );
        if (!result.ok) {
            dispatch({
            type: "setMessage",
            channel: "size",
            message: failure(resizeRejectionMessage(result.reason)),
            });
            return false;
        }

        const resizedById = new Map(
            result.shapes.map((shape) => [shape.id, shape]),
        );
        const next = shapesRef.current.map(
            (shape) => resizedById.get(shape.id) ?? shape,
        );
        recordUndo();
        cacheBeforeArea(next);
        shapesRef.current = next;
        setShapes(next);
        dispatch({
            type: "setMessage",
            channel: "size",
            message: success(
            `Tamaño aplicado: ${Math.round(Number(draft.width))} × ${Math.round(Number(draft.height))} px.`,
            ),
        });
        return true;
        },
        [
        cacheBeforeArea,
        dispatch,
        mapRect,
        recordUndo,
        selectedIdsRef,
        setShapes,
        shapesRef,
        ],
    );

    return { beginColorEdit, applyColor, commitColorEdit, clearColorEdit, handleDeleteSelected, handleUnionSelected, applySize };
}
