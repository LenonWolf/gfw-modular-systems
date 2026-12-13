"use client";

import { useRef } from "react";
import type Konva from "konva";
import {
    createAreaRecord,
    getArea,
    shapeSnapshot,
    updateAreaName,
    upsertArea,
} from "@/lib/mapas/area-storage";
import { getLabelLayout } from "@/lib/mapas/labels";
import type { Shape } from "@/lib/mapas/types";
import type { StageInteractionDeps } from "./stage-interaction-deps";

// Nombre de las áreas: diálogo de información y edición de la etiqueta sobre el lienzo
export function useAreaLabels(deps: StageInteractionDeps) {
    const { stageRef, shapesRef, selectedIdsRef, mapRect, labelEditor, setShapes, dispatch, applySelection, recordUndo, cacheBeforeArea } = deps;
    const labelEditDoneRef = useRef(false);

    const applyAreaName = (
        shapeId: number,
        value: string,
    ): { ok: true } | { ok: false; error: string } => {
        const shape = shapesRef.current.find((item) => item.id === shapeId);
        if (!shape) {
        return {
            ok: false,
            error:
            "La figura ya no existe en el mapa. Cierra este diálogo y selecciona otra.",
        };
        }

        const cleanName = value.trim();
        if (!cleanName) {
        return { ok: false, error: "Escribe un nombre para el área." };
        }

        if (shape.areaId) {
        if (!getArea(shape.areaId)) {
            return {
            ok: false,
            error:
                "El área ya no está disponible. Cierra este diálogo y selecciona la figura de nuevo.",
            };
        }
        const result = updateAreaName(shape.areaId, cleanName);
        if (!result.ok) return result;

        recordUndo();
        const next = shapesRef.current.map((item) =>
            item.id === shape.id ? { ...item, name: cleanName } : item,
        );
        setShapes(next);
        cacheBeforeArea(next);
        return { ok: true };
        }

        const record = createAreaRecord({
        name: cleanName,
        shape: shapeSnapshot(shape),
        });
        const result = upsertArea(record);
        if (!result.ok) return result;

        recordUndo();
        const next = shapesRef.current.map((item) =>
        item.id === shape.id
            ? { ...item, name: record.name, areaId: record.id }
            : item,
        );
        setShapes(next);
        cacheBeforeArea(next);
        return { ok: true };
    };

    const openAreaInfo = () => {
        if (selectedIdsRef.current.length !== 1) return;
        const shape = shapesRef.current.find(
        (item) => item.id === selectedIdsRef.current[0],
        );
        if (!shape) return;
        dispatch({ type: "setAreaDialogShapeId", shapeId: shape.id });
    };

    const startLabelEditor = (
        shape: Shape,
        event: Konva.KonvaEventObject<MouseEvent | TouchEvent>,
    ) => {
        const stage = stageRef.current;
        if (!stage || !shape.name) return;

        const layout = getLabelLayout(shape, mapRect);
        if (!layout.visible) return;

        const scale = stage.scaleX() || 1;
        const position = event.target.getAbsolutePosition();
        labelEditDoneRef.current = false;
        applySelection([shape.id]);
        dispatch({
        type: "setLabelEditor",
        editor: {
            shapeId: shape.id,
            left: position.x,
            top: position.y,
            width: Math.max(120, layout.width * scale),
            value: shape.name,
        },
        });
    };

    const commitLabelEditor = () => {
        if (!labelEditor || labelEditDoneRef.current) return;
        labelEditDoneRef.current = true;
        const editor = labelEditor;
        dispatch({ type: "setLabelEditor", editor: null });
        void applyAreaName(editor.shapeId, editor.value);
    };

    const cancelLabelEditor = () => {
        labelEditDoneRef.current = true;
        dispatch({ type: "setLabelEditor", editor: null });
    };

    return {
        applyAreaName,
        openAreaInfo,
        startLabelEditor,
        commitLabelEditor,
        cancelLabelEditor,
    };
}
