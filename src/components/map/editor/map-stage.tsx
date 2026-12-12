"use client";

import {
    Fragment,
    useEffect,
    useRef,
    useState,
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
    Text,
} from "react-konva";
import type Konva from "konva";
import { AREA_NAME_MAX_LENGTH } from "@/lib/mapas/area-storage";
import { getGridLines, type Rect as GeometryRect } from "@/lib/mapas/geometry";
import { getLabelLayout } from "@/lib/mapas/labels";
import {
    COMPASS_STYLE,
    LABEL_STYLE,
    MAP_PALETTE,
} from "@/lib/mapas/map-visual-style";
import { getShapeColor } from "@/lib/mapas/shape-color";
import type { Shape } from "@/lib/mapas/types";
import { CompassRoseKonva, DoorGlyph } from "./konva-glyphs";
import type { SelectionMetrics } from "./map-editor-helpers";
import type { MapEditorAction, MapEditorState } from "./map-editor-reducer";
import { MapStageHandles } from "./map-stage-handles";
import type { RightPanOrigin } from "./use-map-shortcuts";
import type { useShapeTransforms } from "./use-shape-transforms";
import type { useStageInteractions } from "./use-stage-interactions";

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

    const [backgroundImage, setBackgroundImage] = useState<HTMLImageElement | null>(
        null,
    );
    const labelInputRef = useRef<HTMLInputElement>(null);
    const editingLabelShapeId = labelEditor?.shapeId ?? null;

    useEffect(() => {
        if (!backgroundSrc) return;
        let active = true;
        const image = new window.Image();
        image.onload = () => {
        if (active) setBackgroundImage(image);
        };
        image.onerror = () => {
        if (active) setBackgroundImage(null);
        };
        image.src = backgroundSrc;
        return () => {
        active = false;
        };
    }, [backgroundSrc]);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        stage.scale({ x: 1, y: 1 });
        stage.position({ x: 0, y: 0 });
        stage.batchDraw();
    }, [mapSize.height, mapSize.width, stageRef]);

    useEffect(() => {
        if (editingLabelShapeId !== null) {
        labelInputRef.current?.focus();
        }
    }, [editingLabelShapeId]);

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
            <KonvaShape
                sceneFunc={(context, shape) => {
                const stage = shape.getStage();
                if (!stage) return;

                const scale = stage.scaleX();
                const lines = getGridLines({
                    x: stage.x(),
                    y: stage.y(),
                    scale,
                    width: stage.width(),
                    height: stage.height(),
                });

                context.save();
                context.beginPath();
                for (const x of lines.vertical) {
                    context.moveTo(x, lines.top);
                    context.lineTo(x, lines.bottom);
                }
                for (const y of lines.horizontal) {
                    context.moveTo(lines.left, y);
                    context.lineTo(lines.right, y);
                }
                context.setAttr("strokeStyle", "rgba(104, 143, 125, 0.35)");
                context.setAttr("lineWidth", 1 / scale);
                context.stroke();
                context.restore();
                }}
            />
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
                    {shape.doors?.map((door) => {
                    const doorKey = `${shape.id}-${door.id}`;
                    return (
                        <Group
                        key={doorKey}
                        listening={(tool === "select" || tool === "door") && !panMode}
                        onMouseDown={(event) => {
                            if (event.evt.button !== 0 || panModeRef.current) return;
                            if (event.evt.altKey) {
                            event.cancelBubble = true;
                            event.evt.preventDefault();
                            interactions.removeDoor(shape.id, door.id);
                            return;
                            }
                            if (tool === "door") return;
                            event.cancelBubble = true;
                            onSelectShape([shape.id]);
                        }}
                        onMouseEnter={(event) => {
                            if (panModeRef.current || rightPanRef.current) return;
                            dispatch({ type: "setHoveredDoorKey", key: doorKey });
                            const container = event.target.getStage()?.container();
                            if (container) {
                            container.style.cursor = event.evt.altKey
                                ? "not-allowed"
                                : "pointer";
                            }
                        }}
                        onMouseLeave={(event) => {
                            if (rightPanRef.current) return;
                            dispatch({ type: "setHoveredDoorKey", key: null });
                            const container = event.target.getStage()?.container();
                            if (container) {
                            container.style.cursor = panModeRef.current
                                ? "grab"
                                : "default";
                            }
                        }}
                        onDblClick={(event) => {
                            event.cancelBubble = true;
                            interactions.toggleDoorSwing(shape.id, door.id);
                        }}
                        onDblTap={(event) => {
                            event.cancelBubble = true;
                            interactions.toggleDoorSwing(shape.id, door.id);
                        }}
                        onContextMenu={(event) => {
                            event.evt.preventDefault();
                            event.cancelBubble = true;
                            if (rightPanMovedRef.current) return;
                            interactions.removeDoor(shape.id, door.id);
                        }}
                        >
                        <DoorGlyph
                            points={shape.points}
                            door={door}
                            emphasized={hoveredDoorKey === doorKey}
                        />
                        </Group>
                    );
                    })}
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
            <input
            ref={labelInputRef}
            maxLength={AREA_NAME_MAX_LENGTH}
            value={labelEditor.value}
            aria-label="Editar nombre del área"
            onChange={(event) =>
                dispatch({
                type: "updateLabelEditorValue",
                value: event.target.value,
                })
            }
            onFocus={(event) => event.currentTarget.select()}
            onBlur={interactions.commitLabelEditor}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                event.preventDefault();
                interactions.commitLabelEditor();
                } else if (event.key === "Escape") {
                event.preventDefault();
                interactions.cancelLabelEditor();
                }
            }}
            className="absolute z-20 min-h-11 rounded-md border-2 border-forest bg-mint px-2 text-center text-sm font-semibold text-deep shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-deep"
            style={{
                left: labelEditor.left,
                top: labelEditor.top,
                width: labelEditor.width,
            }}
            />
        )}
        </>
    );
}