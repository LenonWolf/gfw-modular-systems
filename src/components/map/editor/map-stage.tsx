"use client";

import {
    Fragment,
    useEffect,
    type Dispatch,
    type RefObject,
} from "react";
import {
    Group,
    Image as KonvaImage,
    Layer,
    Line,
    Rect,
    Shape as KonvaShape,
    Stage,
} from "react-konva";
import type Konva from "konva";
import type { Rect as GeometryRect } from "@/lib/mapas/geometry";
import {
    COMPASS_STYLE,
    MAP_PALETTE,
} from "@/lib/mapas/map-visual-style";
import { getShapeColor } from "@/lib/mapas/shape-color";
import type { Shape } from "@/lib/mapas/types";
import { CompassRoseKonva } from "./konva-glyphs";
import { LabelEditorInput } from "./label-editor-input";
import type { SelectionMetrics } from "./map-editor-helpers";
import type { MapEditorAction, MapEditorState } from "./map-editor-reducer";
import { ShapeDoors } from "./map-stage-doors";
import { drawMapGrid } from "./map-stage-grid";
import { MapStageHandles } from "./map-stage-handles";
import { ShapeLabels } from "./map-stage-labels";
import type { RightPanOrigin } from "./use-map-shortcuts";
import type { useShapeTransforms } from "./use-shape-transforms";
import type { useStageInteractions } from "./use-stage-interactions";
import { useHtmlImage } from "./use-html-image";

type MapStageProps = {
    stageRef: RefObject<Konva.Stage | null>;
    gridLayerRef: RefObject<Konva.Layer | null>;
    panModeRef: RefObject<boolean>;
    rightPanRef: RefObject<RightPanOrigin | null>;
    rightPanMovedRef: RefObject<boolean>;
    shapes: Shape[];
    mapRect: GeometryRect;
    state: MapEditorState;
    selection: SelectionMetrics;
    dispatch: Dispatch<MapEditorAction>;
    onSelectShape: (ids: number[]) => void;
    transforms: ReturnType<typeof useShapeTransforms>;
    interactions: ReturnType<typeof useStageInteractions>;
};

export function MapStage({
    stageRef,
    gridLayerRef,
    panModeRef,
    rightPanRef,
    rightPanMovedRef,
    shapes,
    mapRect,
    state,
    selection,
    dispatch,
    onSelectShape,
    transforms,
    interactions,
}: MapStageProps) {
    const {
        mapSize,
        backgroundSrc,
        selectedIds,
        hoveredId,
        hoveredDoorKey,
        tool,
        panMode,
        snapEnabled,
        labelEditor,
    } = state;

    const backgroundImage = useHtmlImage(backgroundSrc);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        stage.scale({ x: 1, y: 1 });
        stage.position({ x: 0, y: 0 });
        stage.batchDraw();
    }, [mapSize.height, mapSize.width, stageRef]);

    return (
        <>
        <Stage
            ref={stageRef}
            width={mapSize.width}
            height={mapSize.height}
            draggable={tool === "select" && panMode}
            onWheel={interactions.handleWheel}
            onContextMenu={(event) => event.evt.preventDefault()}
            onClick={interactions.handleStageClick}
            onDblClick={interactions.handleStageDblClick}
            onMouseMove={interactions.handleStageMouseMove}
            onMouseDown={interactions.handleStageMouseDown}
            onMouseUp={interactions.handleStageMouseUp}
            onMouseLeave={() => {
            dispatch({ type: "setCursorPos", pos: null });
            dispatch({ type: "setDoorPreview", preview: null });
            }}
            onDragStart={(e) => {
            if (e.target !== e.target.getStage()) return;
            const container = e.target.getStage()?.container();
            if (container) container.style.cursor = "grabbing";
            }}
            onDragEnd={(e) => {
            if (e.target !== e.target.getStage()) return;
            const container = e.target.getStage()?.container();
            if (container) {
                container.style.cursor = panModeRef.current ? "grab" : "default";
            }
            }}
        >
            <Layer listening={false}>
            {backgroundSrc && backgroundImage && (
                <KonvaImage
                image={backgroundImage}
                width={mapSize.width}
                height={mapSize.height}
                />
            )}
            </Layer>

            <Layer ref={gridLayerRef} listening={false} visible={snapEnabled}>
            <KonvaShape sceneFunc={drawMapGrid} />
            </Layer>

            <Layer>
            {shapes.map((shape) => {
                const isSelected = selectedIds.includes(shape.id);
                const isHovered = shape.id === hoveredId;
                const isLine = shape.kind === "line";
                const strokeColor =
                !isLine && isSelected
                    ? MAP_PALETTE.deep
                    : !isLine && isHovered
                    ? MAP_PALETTE.green
                    : isLine
                        ? getShapeColor(shape)
                        : undefined;
                const strokeWidth = isLine
                ? isSelected
                    ? 6
                    : 4
                : isSelected
                    ? 3
                    : isHovered
                    ? 2
                    : 0;

                return (
                <Fragment key={shape.id}>
                    <Line
                    points={shape.points}
                    closed={shape.kind !== "line"}
                    fill={shape.kind === "line" ? undefined : getShapeColor(shape)}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    hitStrokeWidth={20}
                    shadowColor={isSelected ? MAP_PALETTE.deep : undefined}
                    shadowBlur={isSelected ? 8 : 0}
                    listening={tool === "select" && !panMode}
                    draggable={tool === "select" && !panMode}
                    onMouseEnter={(e) => {
                        if (panModeRef.current || rightPanRef.current) return;
                        dispatch({ type: "setHoveredId", id: shape.id });
                        const container = e.target.getStage()?.container();
                        if (container) container.style.cursor = "move";
                    }}
                    onMouseLeave={(e) => {
                        if (rightPanRef.current) return;
                        dispatch({ type: "setHoveredId", id: null });
                        const container = e.target.getStage()?.container();
                        if (container) {
                        container.style.cursor = panModeRef.current
                            ? "grab"
                            : "default";
                        }
                    }}
                    onMouseDown={(e) => interactions.handleShapeMouseDown(shape, e)}
                    onDragStart={() => transforms.handleShapeDragStart(shape)}
                    onDragMove={(e) => transforms.handleShapeDragMove(shape.id, e)}
                    onDragEnd={transforms.handleShapeDragEnd}
                    />
                    <ShapeDoors
                        shape={shape}
                        tool={tool}
                        panMode={panMode}
                        hoveredDoorKey={hoveredDoorKey}
                        panModeRef={panModeRef}
                        rightPanRef={rightPanRef}
                        rightPanMovedRef={rightPanMovedRef}
                        dispatch={dispatch}
                        onSelectShape={onSelectShape}
                        interactions={interactions}
                    />
                </Fragment>
                );
            })}

            <MapStageHandles
                shapes={shapes}
                state={state}
                selection={selection}
                panModeRef={panModeRef}
                rightPanRef={rightPanRef}
                transforms={transforms}
            />
            </Layer>

            <Layer listening={tool === "select" && !panMode}>
            <ShapeLabels
                shapes={shapes}
                mapRect={mapRect}
                labelEditor={labelEditor}
                panModeRef={panModeRef}
                rightPanRef={rightPanRef}
                onSelectShape={onSelectShape}
                interactions={interactions}
            />
            </Layer>

            <Layer listening={false}>
            <Rect
                x={0}
                y={0}
                width={mapSize.width}
                height={mapSize.height}
                stroke={MAP_PALETTE.forest}
                strokeWidth={4}
            />
            <Group
                x={Math.max(4, mapSize.width - COMPASS_STYLE.size - 20)}
                y={Math.max(4, mapSize.height - COMPASS_STYLE.size - 20)}
                listening={false}
            >
                <CompassRoseKonva />
            </Group>
            </Layer>
        </Stage>

        {labelEditor && (
            <LabelEditorInput
            labelEditor={labelEditor}
            dispatch={dispatch}
            interactions={interactions}
            />
        )}
        </>
    );
}
