"use client";

import { useCallback, useRef } from "react";
import type Konva from "konva";
import {
    clampPointToRect,
    getBounds,
    rectIntersectsBounds,
    type Point,
    type Rect as GeometryRect,
} from "@/lib/mapas/geometry";
import { resolveDoorPlacement } from "@/lib/mapas/doors";
import type { Shape } from "@/lib/mapas/types";
import {
    MARQUEE_MIN_SIZE,
    buildPresetPoints,
    findNodeInsertion,
    getPresetCenter,
} from "./map-editor-helpers";
import type { StageInteractionDeps } from "./interactions/stage-interaction-deps";
import { createMapPointer } from "./interactions/map-pointer";
import { useShapeBuilders } from "./interactions/use-shape-builders";
import { useAreaLabels } from "./interactions/use-area-labels";
import { useStageView } from "./interactions/use-stage-view";

export type { StageInteractionDeps } from "./interactions/stage-interaction-deps";

// Eventos del lienzo (clic, doble clic, ratón y selección por recuadro). Crear figuras,
// nombrar áreas y la vista del lienzo viven en sus propios hooks dentro de ./interactions
export function useStageInteractions(deps: StageInteractionDeps) {
    const { stageRef, shapesRef, selectedIdsRef, panModeRef, tool, draftPoints, mapRect, dispatch, applySelection } = deps;
    const pointer = createMapPointer(deps);
    const { getMapPoint, getRawMapPoint, getDoorTolerance } = pointer;
    const builders = useShapeBuilders(deps, pointer);
    const { updateDoorPreview, finishPolygon, addPresetShape, addLine, insertNodeAt, addDoorFromPlacement } = builders;
    const areaLabels = useAreaLabels(deps);
    const view = useStageView(deps);

    const marqueeStartRef = useRef<Point | null>(null);
    const marqueeRectRef = useRef<GeometryRect | null>(null);
    const marqueeActiveRef = useRef(false);

    const clearMarquee = useCallback(() => {
        marqueeActiveRef.current = false;
        marqueeStartRef.current = null;
        marqueeRectRef.current = null;
    }, []);

    const handleStageClick = () => {
        if (tool === "select") return;

        if (tool === "door") {
        const point = getRawMapPoint();
        if (!point) return;
        addDoorFromPlacement(
            resolveDoorPlacement(shapesRef.current, point, getDoorTolerance()),
        );
        return;
        }

        const point = getMapPoint();
        if (!point) return;

        if (tool === "add-node") {
        const ins = findNodeInsertion(
            shapesRef.current,
            point,
            stageRef.current?.scaleX() ?? 1,
        );
        if (ins) insertNodeAt(ins.shapeId, ins.edge, ins.point);
        return;
        }

        if (tool === "square" || tool === "triangle") {
        addPresetShape(tool, point.x, point.y);
        return;
        }

        if (tool === "line") {
        if (draftPoints.length === 0) {
            dispatch({ type: "setDraftPoints", points: [point.x, point.y] });
        } else {
            addLine(draftPoints[0], draftPoints[1], point.x, point.y);
        }
        return;
        }

        const scale = stageRef.current?.scaleX() ?? 1;
        if (draftPoints.length >= 6) {
        const distance = Math.hypot(
            point.x - draftPoints[0],
            point.y - draftPoints[1],
        );
        if (distance <= 12 / scale) {
            finishPolygon(draftPoints);
            return;
        }
        }

        dispatch({ type: "appendDraftPoint", x: point.x, y: point.y });
    };

    const handleStageDblClick = () => {
        if (tool === "polygon" && draftPoints.length >= 6) {
        finishPolygon(draftPoints);
        }
    };

    const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (e.evt.button !== 0) return;
        if (tool !== "select" || panModeRef.current) return;
        if (e.target !== e.target.getStage()) return;

        const pointer = e.target.getStage()?.getRelativePointerPosition();
        if (!pointer) return;

        const start = clampPointToRect(pointer, mapRect);
        const rect: GeometryRect = { x: start.x, y: start.y, width: 0, height: 0 };

        marqueeStartRef.current = start;
        marqueeRectRef.current = rect;
        marqueeActiveRef.current = true;
        dispatch({ type: "setMarquee", marquee: rect });
    };

    const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (tool !== "select") {
        const point = tool === "door" ? getRawMapPoint() : getMapPoint();
        dispatch({ type: "setCursorPos", pos: point });
        updateDoorPreview(point);

        if (point && (tool === "square" || tool === "triangle")) {
            const center = getPresetCenter(tool, point.x, point.y, mapRect);
            dispatch({
            type: "setPresetPreview",
            points: buildPresetPoints(tool, center.x, center.y),
            });
        } else {
            dispatch({ type: "setPresetPreview", points: null });
        }

        if (point && tool === "add-node") {
            const ins = findNodeInsertion(
            shapesRef.current,
            point,
            stageRef.current?.scaleX() ?? 1,
            );
            dispatch({ type: "setNodePreview", point: ins ? ins.point : null });
        } else {
            dispatch({ type: "setNodePreview", point: null });
        }
        } else {
        dispatch({ type: "setNodePreview", point: null });
        }

        const start = marqueeStartRef.current;
        if (!marqueeActiveRef.current || !start) return;

        const pointer = e.target.getStage()?.getRelativePointerPosition();
        if (!pointer) return;

        const end = clampPointToRect(pointer, mapRect);
        const rect: GeometryRect = {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
        };
        marqueeRectRef.current = rect;
        dispatch({ type: "setMarquee", marquee: rect });
    };

    const handleStageMouseUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
        if (!marqueeActiveRef.current) return;

        const rect = marqueeRectRef.current;
        clearMarquee();
        dispatch({ type: "setMarquee", marquee: null });

        const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
        if (
        !rect ||
        (rect.width < MARQUEE_MIN_SIZE && rect.height < MARQUEE_MIN_SIZE)
        ) {
        if (!additive) applySelection([]);
        return;
        }

        const hits = shapesRef.current
        .filter((shape) => rectIntersectsBounds(rect, getBounds(shape.points)))
        .map((shape) => shape.id);
        applySelection(additive ? [...selectedIdsRef.current, ...hits] : hits);
    };

    const handleShapeMouseDown = (
        shape: Shape,
        e: Konva.KonvaEventObject<MouseEvent>,
    ) => {
        if (e.evt.button !== 0 || panModeRef.current) return;

        const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
        const current = selectedIdsRef.current;
        if (additive) {
        applySelection(
            current.includes(shape.id)
            ? current.filter((id) => id !== shape.id)
            : [...current, shape.id],
        );
        return;
        }
        if (!current.includes(shape.id)) applySelection([shape.id]);
    };

    return {
        clearMarquee,
        finishPolygon,
        removeDoor: builders.removeDoor,
        toggleDoorSwing: builders.toggleDoorSwing,
        handleStageClick,
        handleStageDblClick,
        handleStageMouseDown,
        handleStageMouseMove,
        handleStageMouseUp,
        handleShapeMouseDown,
        ...view,
        ...areaLabels,
    };
}
