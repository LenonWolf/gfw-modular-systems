"use client";

import {
    useCallback,
    useRef,
    type Dispatch,
    type RefObject,
    type SetStateAction,
} from "react";
import type Konva from "konva";
import {
    SNAP_DISTANCE,
    clampPointToRect,
    getBounds,
    rectIntersectsBounds,
    type Point,
    type Rect as GeometryRect,
} from "@/lib/mapas/geometry";
import { snapPoint } from "@/lib/mapas/snapping";
import {
    createAreaRecord,
    getArea,
    shapeSnapshot,
    updateAreaName,
    upsertArea,
} from "@/lib/mapas/area-storage";
import {
    createDoor,
    normalizeDoors,
    resolveDoorPlacement,
    type Door,
} from "@/lib/mapas/doors";
import { getLabelLayout } from "@/lib/mapas/labels";
import type { Shape, Tool } from "@/lib/mapas/types";
import {
    DOOR_HIT_TOLERANCE,
    DOOR_STATUS_MESSAGES,
    MARQUEE_MIN_SIZE,
    buildPresetPoints,
    findNodeInsertion,
    getPresetCenter,
} from "./map-editor-helpers";
import type { LabelEditorState, MapEditorAction } from "./map-editor-reducer";

export function useStageInteractions({
    stageRef,
    gridLayerRef,
    shapesRef,
    selectedIdsRef,
    nextIdRef,
    panModeRef,
    tool,
    draftPoints,
    fillColor,
    snapEnabled,
    mapRect,
    labelEditor,
    setShapes,
    dispatch,
    applySelection,
    recordUndo,
    cacheBeforeArea,
}: {
    stageRef: RefObject<Konva.Stage | null>;
    gridLayerRef: RefObject<Konva.Layer | null>;
    shapesRef: RefObject<Shape[]>;
    selectedIdsRef: RefObject<number[]>;
    nextIdRef: RefObject<number>;
    panModeRef: RefObject<boolean>;
    tool: Tool;
    draftPoints: number[];
    fillColor: string;
    snapEnabled: boolean;
    mapRect: GeometryRect;
    labelEditor: LabelEditorState | null;
    setShapes: Dispatch<SetStateAction<Shape[]>>;
    dispatch: Dispatch<MapEditorAction>;
    applySelection: (ids: number[]) => void;
    recordUndo: () => void;
    cacheBeforeArea: (nextShapes: Shape[]) => void;
}) {
    const marqueeStartRef = useRef<Point | null>(null);
    const marqueeRectRef = useRef<GeometryRect | null>(null);
    const marqueeActiveRef = useRef(false);
    const labelEditDoneRef = useRef(false);

    const clearMarquee = useCallback(() => {
        marqueeActiveRef.current = false;
        marqueeStartRef.current = null;
        marqueeRectRef.current = null;
    }, []);

    const getMapPoint = () => {
        const stage = stageRef.current;
        if (!stage) return null;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return null;

        const snapped = snapPoint({
        point: { x: pointer.x, y: pointer.y },
        others: shapesRef.current.map((shape) => shape.points),
        threshold: SNAP_DISTANCE / (stage.scaleX() ?? 1),
        enabled: snapEnabled,
        });
        return clampPointToRect({ x: snapped.x, y: snapped.y }, mapRect);
    };

    const getRawMapPoint = () => {
        const stage = stageRef.current;
        if (!stage) return null;
        const pointer = stage.getRelativePointerPosition();
        if (!pointer) return null;
        return clampPointToRect({ x: pointer.x, y: pointer.y }, mapRect);
    };

    const getDoorTolerance = () =>
        DOOR_HIT_TOLERANCE / (stageRef.current?.scaleX() ?? 1);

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

    const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
        e.evt.preventDefault();
        const stage = stageRef.current;
        if (!stage) return;

        const oldScale = stage.scaleX();
        const pointer = stage.getPointerPosition();
        if (!pointer) return;

        const mousePointTo = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
        };

        const direction = e.evt.deltaY > 0 ? -1 : 1;
        const raw = direction > 0 ? oldScale * 1.05 : oldScale / 1.05;
        const newScale = Math.min(4, Math.max(0.2, raw));

        stage.scale({ x: newScale, y: newScale });
        stage.position({
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
        });
        stage.batchDraw();
    };

    const handleExport = useCallback(() => {
        const stage = stageRef.current;
        if (!stage) return;

        const gridLayer = gridLayerRef.current;
        const gridVisible = gridLayer?.visible() ?? false;
        gridLayer?.visible(false);

        const dataURL = stage.toDataURL({ pixelRatio: 2 });
        gridLayer?.visible(gridVisible);

        const link = document.createElement("a");
        link.download = "mapa.png";
        link.href = dataURL;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, [gridLayerRef, stageRef]);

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
        clearMarquee,
        finishPolygon,
        removeDoor,
        toggleDoorSwing,
        handleStageClick,
        handleStageDblClick,
        handleStageMouseDown,
        handleStageMouseMove,
        handleStageMouseUp,
        handleShapeMouseDown,
        handleWheel,
        handleExport,
        applyAreaName,
        openAreaInfo,
        startLabelEditor,
        commitLabelEditor,
        cancelLabelEditor,
    };
}