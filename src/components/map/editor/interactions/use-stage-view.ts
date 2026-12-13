"use client";

import { useCallback } from "react";
import type Konva from "konva";
import type { StageInteractionDeps } from "./stage-interaction-deps";

// Vista del lienzo: zoom con la rueda y exportar el mapa como PNG sin la cuadrícula
export function useStageView({ stageRef, gridLayerRef }: StageInteractionDeps) {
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

    return { handleWheel, handleExport };
}
