"use client";

import type { RefObject } from "react";
import { Circle, Line, Rect } from "react-konva";
import { getScaleHandlePoint } from "@/lib/mapas/geometry";
import { MAP_PALETTE } from "@/lib/mapas/map-visual-style";
import type { Shape } from "@/lib/mapas/types";
import { DoorGlyph } from "./konva-glyphs";
import {
    GUIDE_EXTENT,
    SCALE_HANDLES,
    type SelectionMetrics,
} from "./map-editor-helpers";
import type { MapEditorState } from "./map-editor-reducer";
import type { RightPanOrigin } from "./use-map-shortcuts";
import type { useShapeTransforms } from "./use-shape-transforms";

type MapStageHandlesProps = {
    shapes: Shape[];
    state: MapEditorState;
    selection: SelectionMetrics;
    panModeRef: RefObject<boolean>;
    rightPanRef: RefObject<RightPanOrigin | null>;
    transforms: ReturnType<typeof useShapeTransforms>;
};

export function MapStageHandles({
    shapes,
    state,
    selection,
    panModeRef,
    rightPanRef,
    transforms,
}: MapStageHandlesProps) {
    const {
        tool,
        panMode,
        fillColor,
        draftPoints,
        cursorPos,
        presetPreview,
        nodePreview,
        marquee,
        guides,
        doorPreview,
    } = state;
    const {
        selectedId,
        selectedShapes,
        selectionBounds,
        groupBounds,
        rotateCenter,
        rotateHandle,
        previewShape,
        previewDoor,
    } = selection;

    return (
        <>
        {groupBounds && (
            <Rect
            x={groupBounds.minX}
            y={groupBounds.minY}
            width={groupBounds.maxX - groupBounds.minX}
            height={groupBounds.maxY - groupBounds.minY}
            stroke="#688F7D"
            strokeWidth={2}
            dash={[6, 4]}
            strokeScaleEnabled={false}
            listening={false}
            />
        )}

        {tool === "select" && selectedShapes.length === 1 && selectionBounds && (
            <Rect
            x={selectionBounds.minX}
            y={selectionBounds.minY}
            width={selectionBounds.maxX - selectionBounds.minX}
            height={selectionBounds.maxY - selectionBounds.minY}
            stroke="#688F7D"
            strokeWidth={1.5}
            dash={[6, 4]}
            strokeScaleEnabled={false}
            listening={false}
            />
        )}

        {tool === "select" &&
            selectionBounds &&
            !panMode &&
            SCALE_HANDLES.map((handle) => {
            const p = getScaleHandlePoint(selectionBounds, handle);
            return (
                <Rect
                key={`scale-${handle}`}
                x={p.x - 6}
                y={p.y - 6}
                width={12}
                height={12}
                fill={MAP_PALETTE.mint}
                stroke={MAP_PALETTE.deep}
                strokeWidth={2}
                draggable
                dragOnTop
                onMouseEnter={(e) => {
                    const c = e.target.getStage()?.container();
                    if (c) c.style.cursor = `${handle}-resize`;
                }}
                onMouseLeave={(e) => {
                    const c = e.target.getStage()?.container();
                    if (c) c.style.cursor = "default";
                }}
                onDragStart={(e) => {
                    e.cancelBubble = true;
                    transforms.handleScaleDragStart(handle, e);
                }}
                onDragMove={(e) => {
                    e.cancelBubble = true;
                    transforms.handleScaleDragMove(handle, e);
                }}
                onDragEnd={(e) => {
                    e.cancelBubble = true;
                    transforms.handleScaleDragEnd();
                    const np = getScaleHandlePoint(selectionBounds, handle);
                    e.target.position({ x: np.x - 6, y: np.y - 6 });
                }}
                />
            );
            })}

        {marquee && (
            <Rect
            x={marquee.x}
            y={marquee.y}
            width={marquee.width}
            height={marquee.height}
            fill="rgba(164, 244, 207, 0.25)"
            stroke="#315C48"
            strokeWidth={1.5}
            dash={[5, 5]}
            strokeScaleEnabled={false}
            listening={false}
            />
        )}

        {guides.map((guide, index) => (
            <Line
            key={`guide-${guide.orientation}-${index}`}
            points={
                guide.orientation === "v"
                ? [guide.position, -GUIDE_EXTENT, guide.position, GUIDE_EXTENT]
                : [-GUIDE_EXTENT, guide.position, GUIDE_EXTENT, guide.position]
            }
            stroke="#688f7d"
            strokeWidth={1.5}
            dash={[6, 6]}
            listening={false}
            />
        ))}

        {(tool === "square" || tool === "triangle") && presetPreview && (
            <Line
            points={presetPreview}
            closed
            fill={fillColor}
            opacity={0.35}
            stroke={MAP_PALETTE.deep}
            strokeWidth={2}
            dash={[6, 4]}
            listening={false}
            />
        )}

        {tool !== "select" && draftPoints.length > 0 && cursorPos && (
            <Line
            points={[...draftPoints, cursorPos.x, cursorPos.y]}
            stroke={MAP_PALETTE.deep}
            strokeWidth={2}
            dash={[8, 6]}
            listening={false}
            />
        )}

        {tool === "add-node" && nodePreview && (
            <Circle
            x={nodePreview.x}
            y={nodePreview.y}
            radius={7}
            fill={MAP_PALETTE.mint}
            stroke={MAP_PALETTE.deep}
            strokeWidth={2}
            listening={false}
            />
        )}

        {tool === "door" && previewShape && previewDoor && (
            <DoorGlyph
            points={previewShape.points}
            door={previewDoor}
            ghost
            invalid={doorPreview?.status !== "valid"}
            />
        )}

        {tool !== "select" &&
            Array.from({ length: draftPoints.length / 2 }, (_, index) => (
            <Circle
                key={`draft-${index}`}
                x={draftPoints[index * 2]}
                y={draftPoints[index * 2 + 1]}
                radius={5}
                fill={MAP_PALETTE.deep}
                listening={false}
            />
            ))}

        {tool === "select" &&
            shapes
            .filter((shape) => shape.id === selectedId)
            .flatMap((shape) =>
                Array.from({ length: shape.points.length / 2 }, (_, anchor) => (
                <Circle
                    key={`${shape.id}-${anchor}`}
                    x={shape.points[anchor * 2]}
                    y={shape.points[anchor * 2 + 1]}
                    radius={8}
                    fill={MAP_PALETTE.mint}
                    stroke={MAP_PALETTE.deep}
                    strokeWidth={2}
                    listening={!panMode}
                    draggable={!panMode}
                    onDragStart={() => transforms.handleVertexDragStart(shape.id, anchor)}
                    onDragMove={(e) => transforms.handleVertexDrag(shape.id, anchor, e)}
                    onDragEnd={transforms.handleVertexDragEnd}
                    onMouseEnter={(e) => {
                    if (panModeRef.current || rightPanRef.current) return;
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "move";
                    }}
                    onMouseLeave={(e) => {
                    if (rightPanRef.current) return;
                    const container = e.target.getStage()?.container();
                    if (container) {
                        container.style.cursor = panModeRef.current ? "grab" : "default";
                    }
                    }}
                />
                )),
            )}

        {tool === "select" &&
            selectedShapes.length > 0 &&
            rotateCenter &&
            rotateHandle && (
            <>
                <Line
                points={[
                    rotateCenter.x,
                    rotateCenter.y,
                    rotateHandle.x,
                    rotateHandle.y,
                ]}
                stroke={MAP_PALETTE.forest}
                strokeWidth={1.5}
                dash={[4, 4]}
                opacity={0.6}
                listening={false}
                />
                <Circle
                x={rotateHandle.x}
                y={rotateHandle.y}
                radius={9}
                fill={MAP_PALETTE.mint}
                stroke={MAP_PALETTE.deep}
                strokeWidth={2}
                listening={!panMode}
                draggable={!panMode}
                onMouseEnter={(e) => {
                    if (panModeRef.current || rightPanRef.current) return;
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "grab";
                }}
                onMouseLeave={(e) => {
                    if (rightPanRef.current) return;
                    const container = e.target.getStage()?.container();
                    if (container) {
                    container.style.cursor = panModeRef.current ? "grab" : "default";
                    }
                }}
                onDragStart={transforms.handleRotateStart}
                onDragMove={transforms.handleRotateMove}
                onDragEnd={transforms.handleRotateEnd}
                />
            </>
            )}
        </>
    );
}