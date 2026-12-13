"use client";

import type { RefObject } from "react";
import { Group, Rect, Text } from "react-konva";
import type { Rect as GeometryRect } from "@/lib/mapas/geometry";
import { getLabelLayout } from "@/lib/mapas/labels";
import { LABEL_STYLE } from "@/lib/mapas/map-visual-style";
import type { Shape } from "@/lib/mapas/types";
import type { LabelEditorState } from "./map-editor-reducer";
import type { RightPanOrigin } from "./use-right-click-pan";
import type { useStageInteractions } from "./use-stage-interactions";

type ShapeLabelsProps = {
    shapes: Shape[];
    mapRect: GeometryRect;
    labelEditor: LabelEditorState | null;
    panModeRef: RefObject<boolean>;
    rightPanRef: RefObject<RightPanOrigin | null>;
    onSelectShape: (ids: number[]) => void;
    interactions: ReturnType<typeof useStageInteractions>;
};

// Etiquetas con el nombre de cada área; doble clic abre el editor de la etiqueta
export function ShapeLabels({
    shapes,
    mapRect,
    labelEditor,
    panModeRef,
    rightPanRef,
    onSelectShape,
    interactions,
}: ShapeLabelsProps) {
    return (
        <>
        {shapes.map((shape) => {
            if (!shape.name || labelEditor?.shapeId === shape.id) return null;
            const layout = getLabelLayout(shape, mapRect);
            if (!layout.visible || !layout.text) return null;

            return (
            <Group
                key={`label-${shape.id}`}
                x={layout.x}
                y={layout.y}
                onMouseDown={(event) => {
                if (event.evt.button !== 0 || panModeRef.current) return;
                event.cancelBubble = true;
                onSelectShape([shape.id]);
                }}
                onMouseEnter={(event) => {
                if (panModeRef.current || rightPanRef.current) return;
                const container = event.target.getStage()?.container();
                if (container) container.style.cursor = "text";
                }}
                onMouseLeave={(event) => {
                if (rightPanRef.current) return;
                const container = event.target.getStage()?.container();
                if (container) {
                    container.style.cursor = panModeRef.current
                    ? "grab"
                    : "default";
                }
                }}
                onDblClick={(event) => {
                event.cancelBubble = true;
                interactions.startLabelEditor(shape, event);
                }}
                onDblTap={(event) => {
                event.cancelBubble = true;
                interactions.startLabelEditor(shape, event);
                }}
            >
                <Rect
                width={layout.width}
                height={layout.height}
                fill={LABEL_STYLE.fill}
                stroke={LABEL_STYLE.stroke}
                strokeWidth={LABEL_STYLE.strokeWidth}
                cornerRadius={LABEL_STYLE.radius}
                />
                <Text
                width={layout.width}
                height={layout.height}
                text={layout.text}
                fontSize={layout.fontSize}
                fontStyle="bold"
                fill={LABEL_STYLE.text}
                align="center"
                verticalAlign="middle"
                padding={0}
                wrap={layout.maxLines > 1 ? "word" : "none"}
                lineHeight={LABEL_STYLE.lineHeight}
                listening={false}
                />
            </Group>
            );
        })}
        </>
    );
}
