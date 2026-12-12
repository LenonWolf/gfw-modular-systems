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
    ROTATE_HANDLE_OFFSET,
    ROTATION_STEP,
    SNAP_DISTANCE,
    clampPointToRect,
    clampTranslationToBounds,
    getBounds,
    getCentroid,
    getCombinedBounds,
    getMaxRadius,
    getScaleHandlePoint,
    pointsWithinRect,
    rotatePoints,
    scalePointsFromAnchor,
    type Point,
    type Rect as GeometryRect,
    type ScaleHandle,
} from "@/lib/mapas/geometry";
import {
    clearSnapSession,
    createSnapSession,
    snapTranslationWithSession,
    snapVertexWithSession,
} from "@/lib/mapas/snapping";
import { deleteArea, getArea } from "@/lib/mapas/area-storage";
import { normalizeDoors } from "@/lib/mapas/doors";
import { unionRejectionMessage, unionShapes } from "@/lib/mapas/union";
import { resizeRejectionMessage, resizeShapesToSize } from "@/lib/mapas/resize";
import { withShapeColor } from "@/lib/mapas/shape-color";
import type { MapHistorySnapshot } from "@/lib/mapas/history";
import type { AreaRecord, Shape } from "@/lib/mapas/types";
import { failure, success } from "@/lib/client/user-messages";
import type { SelectionSizeDraft } from "../selection-size-control";
import type { MapEditorAction } from "./map-editor-reducer";

export function useShapeTransforms({
    stageRef,
    shapesRef,
    selectedIdsRef,
    nextIdRef,
    mapRect,
    snapEnabled,
    selectionRotation,
    setShapes,
    dispatch,
    applySelection,
    captureSnapshot,
    pushUndoSnapshot,
    recordUndo,
    cacheBeforeArea,
}: {
    stageRef: RefObject<Konva.Stage | null>;
    shapesRef: RefObject<Shape[]>;
    selectedIdsRef: RefObject<number[]>;
    nextIdRef: RefObject<number>;
    mapRect: GeometryRect;
    snapEnabled: boolean;
    selectionRotation: number;
    setShapes: Dispatch<SetStateAction<Shape[]>>;
    dispatch: Dispatch<MapEditorAction>;
    applySelection: (ids: number[]) => void;
    captureSnapshot: (areas?: AreaRecord[]) => MapHistorySnapshot;
    pushUndoSnapshot: (snapshot: MapHistorySnapshot) => void;
    recordUndo: (areas?: AreaRecord[]) => void;
    cacheBeforeArea: (nextShapes: Shape[]) => void;
}) {
    const snapSessionRef = useRef(createSnapSession());
    const clipboardRef = useRef<{ shapes: Shape[] } | null>(null);
    const pasteOffsetRef = useRef(0);
    const colorEditRef = useRef<{
        snapshot: MapHistorySnapshot;
        changed: boolean;
    } | null>(null);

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

    const copySelection = useCallback(
        (cut = false) => {
        const ids = new Set(selectedIdsRef.current);
        const selected = shapesRef.current.filter((s) => ids.has(s.id));
        if (selected.length === 0) return;
        clipboardRef.current = {
            shapes: selected.map((s) => ({
            ...s,
            serverId: undefined,
            areaId: undefined,
            points: [...s.points],
            doors: s.doors?.map((d) => ({ ...d })),
            })),
        };
        pasteOffsetRef.current = 0;
        if (cut) {
            const areas = selected
            .map((s) => (s.areaId ? getArea(s.areaId) : null))
            .filter((a): a is AreaRecord => Boolean(a));
            for (const s of selected) if (s.areaId) deleteArea(s.areaId);
            recordUndo(areas);
            const next = shapesRef.current.filter((s) => !ids.has(s.id));
            shapesRef.current = next;
            setShapes(next);
            applySelection([]);
        }
        },
        [applySelection, recordUndo, selectedIdsRef, setShapes, shapesRef],
    );

    const pasteClipboard = useCallback(
        (at?: Point | null) => {
        const clip = clipboardRef.current;
        if (!clip || clip.shapes.length === 0) return;
        pasteOffsetRef.current += 24;
        const off = pasteOffsetRef.current;
        const baseX = clip.shapes[0].points[0] ?? 0;
        const baseY = clip.shapes[0].points[1] ?? 0;
        let created = clip.shapes.map((src) => {
            const id = nextIdRef.current++;
            const dx = at ? at.x - baseX + off : off;
            const dy = at ? at.y - baseY + off : off;
            return {
            ...src,
            id,
            points: src.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)),
            doors: src.doors?.map((d) => ({ ...d })),
            } as Shape;
        });
        const bounds = getBounds(created.flatMap((s) => s.points));
        let sx = 0;
        let sy = 0;
        if (bounds.minX < mapRect.x) sx = mapRect.x - bounds.minX;
        if (bounds.minY < mapRect.y) sy = mapRect.y - bounds.minY;
        if (bounds.maxX + sx > mapRect.x + mapRect.width) {
            sx = mapRect.x + mapRect.width - bounds.maxX;
        }
        if (bounds.maxY + sy > mapRect.y + mapRect.height) {
            sy = mapRect.y + mapRect.height - bounds.maxY;
        }
        created = created.map((s) => {
            const pts = s.points.map((v, i) => v + (i % 2 === 0 ? sx : sy));
            return {
            ...s,
            points: pts,
            doors: s.doors ? normalizeDoors(s.doors, pts, s.kind) : undefined,
            };
        });
        recordUndo();
        const next = [...shapesRef.current, ...created];
        shapesRef.current = next;
        setShapes(next);
        applySelection(created.map((s) => s.id));
        },
        [applySelection, mapRect, nextIdRef, recordUndo, setShapes, shapesRef],
    );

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

    return {
        beginColorEdit,
        applyColor,
        commitColorEdit,
        clearColorEdit,
        handleDeleteSelected,
        handleUnionSelected,
        applySize,
        handleShapeDragStart,
        handleShapeDragMove,
        handleShapeDragEnd,
        handleVertexDragStart,
        handleVertexDrag,
        handleVertexDragEnd,
        handleRotateStart,
        handleRotateMove,
        handleRotateEnd,
        rotateSelectedBy,
        copySelection,
        pasteClipboard,
        scaleSelectionBy,
        handleScaleDragStart,
        handleScaleDragMove,
        handleScaleDragEnd,
    };
}