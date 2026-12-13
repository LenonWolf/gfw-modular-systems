"use client";

import { useCallback, useRef } from "react";
import { getBounds, type Point } from "@/lib/mapas/geometry";
import { deleteArea, getArea } from "@/lib/mapas/area-storage";
import { normalizeDoors } from "@/lib/mapas/doors";
import type { AreaRecord, Shape } from "@/lib/mapas/types";
import type { ShapeTransformDeps } from "./shape-transform-deps";

// Copiar, cortar y pegar figuras dentro del editor
export function useClipboard(deps: ShapeTransformDeps) {
    const { shapesRef, selectedIdsRef, nextIdRef, mapRect, setShapes, applySelection, recordUndo } = deps;
    const clipboardRef = useRef<{ shapes: Shape[] } | null>(null);
    const pasteOffsetRef = useRef(0);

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

    return { copySelection, pasteClipboard };
}
