"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Stage, Layer, Rect, Line, Circle } from "react-konva";
import Konva from "konva";
import {
  FaArrowPointer,
  FaDrawPolygon,
  FaMagnet,
  FaPen,
  FaPlay,
  FaSquare,
  FaTrash,
} from "react-icons/fa6";
import {
  GRID_SIZE,
  ROTATE_HANDLE_OFFSET,
  ROTATION_STEP,
  SNAP_DISTANCE,
  getCentroid,
  getMaxRadius,
  getRotationHandlePosition,
  rotatePoints,
  snapPoint,
  snapTranslation,
  snapVertex,
  type Guide,
} from "./geometry";

type ShapeKind = "line" | "square" | "triangle" | "polygon";
type Tool = "select" | "line" | "square" | "triangle" | "polygon";

type Shape = {
  id: number;
  kind: ShapeKind;
  points: number[];
  fill?: string;
  rotation?: number;
};

const MAP_WIDTH = 900;
const MAP_HEIGHT = 600;

const PRESET_SIZES = {
  square: { halfWidth: 50, halfHeight: 50 },
  triangle: { halfWidth: 60, halfHeight: 55 },
} as const;

const getPresetCenter = (kind: "square" | "triangle", x: number, y: number) => {
  const { halfWidth, halfHeight } = PRESET_SIZES[kind];
  return {
    x: Math.min(MAP_WIDTH - halfWidth, Math.max(halfWidth, x)),
    y: Math.min(MAP_HEIGHT - halfHeight, Math.max(halfHeight, y)),
  };
};

const buildPresetPoints = (
  kind: "square" | "triangle",
  centerX: number,
  centerY: number
) => {
  const { halfWidth, halfHeight } = PRESET_SIZES[kind];

  if (kind === "square") {
    return [
      centerX - halfWidth,
      centerY - halfHeight,
      centerX + halfWidth,
      centerY - halfHeight,
      centerX + halfWidth,
      centerY + halfHeight,
      centerX - halfWidth,
      centerY + halfHeight,
    ];
  }

  return [
    centerX,
    centerY - halfHeight,
    centerX + halfWidth,
    centerY + halfHeight,
    centerX - halfWidth,
    centerY + halfHeight,
  ];
};
 
const toolButtonClass = (active: boolean) =>
  `h-16 w-16 rounded flex items-center justify-center text-2xl font-bold transition-colors motion-reduce:transition-none ${
    active
      ? "bg-mint text-deep ring-2 ring-forest"
      : "bg-forest text-mint hover:bg-deep"
  }`;

export default function Mapa() {
  const stageRef = useRef<Konva.Stage>(null);
  const borderLayerRef = useRef<Konva.Layer>(null);
  const gridLayerRef = useRef<Konva.Layer>(null);
  const nextId = useRef(1);
  const downOnStageRef = useRef(false);
  const dragMovedRef = useRef(false);

  const [shapes, setShapes] = useState<Shape[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [draftPoints, setDraftPoints] = useState<number[]>([]);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [fillColor, setFillColor] = useState("#3b82f6");
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [guides, setGuides] = useState<Guide[]>([]);

  const getSnapThreshold = () =>
    SNAP_DISTANCE / (stageRef.current?.scaleX() ?? 1);

  const getOtherPoints = (id: number) =>
    shapes.filter((shape) => shape.id !== id).map((shape) => shape.points);

  const getMapPoint = () => {
    const stage = stageRef.current;
    if (!stage) return null;

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return null;

    if (
      pointer.x < 0 ||
      pointer.x > MAP_WIDTH ||
      pointer.y < 0 ||
      pointer.y > MAP_HEIGHT
    ) {
      return null;
    }

    const snapped = snapPoint({
      point: { x: pointer.x, y: pointer.y },
      others: shapes.map((shape) => shape.points),
      threshold: getSnapThreshold(),
      enabled: snapEnabled,
    });

    return { x: snapped.x, y: snapped.y };
  };

  const addPresetShape = (kind: "square" | "triangle", x: number, y: number) => {
    const center = getPresetCenter(kind, x, y);
    const points = buildPresetPoints(kind, center.x, center.y);
    const id = nextId.current++;

    setShapes((prev) => [...prev, { id, kind, points, fill: fillColor }]);
    setDraftPoints([]);
    setSelectedId(id);
    setTool("select");
  };

  const addLine = (x1: number, y1: number, x2: number, y2: number) => {
    const id = nextId.current++;

    setShapes((prev) => [
      ...prev,
      { id, kind: "line", points: [x1, y1, x2, y2] },
    ]);
    setDraftPoints([]);
    setSelectedId(id);
    setTool("select");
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

      const id = nextId.current++;
      setShapes((prev) => [
        ...prev,
        { id, kind: "polygon", points: clean, fill: fillColor },
      ]);
      setDraftPoints([]);
      setSelectedId(id);
      setTool("select");
    },
    [fillColor]
  );

  const handleDeleteSelected = () => {
    if (selectedId === null) return;
    setShapes((prev) => prev.filter((shape) => shape.id !== selectedId));
    setSelectedId(null);
  };

  const shapeDragOriginRef = useRef<{ id: number; points: number[] } | null>(
    null
  );

  const rotateOriginRef = useRef<{
    id: number;
    points: number[];
    center: { x: number; y: number };
    rotation: number;
    startPointerAngle: number;
    handleRadius: number;
  } | null>(null);

  const handleShapeDragStart = (shape: Shape) => {
    shapeDragOriginRef.current = { id: shape.id, points: [...shape.points] };
    dragMovedRef.current = true;
  };

  const handleShapeDragMove = (
    id: number,
    e: Konva.KonvaEventObject<DragEvent>
  ) => {
    const origin = shapeDragOriginRef.current;
    if (!origin || origin.id !== id) return;

    const node = e.target;
    const rawDx = node.x();
    const rawDy = node.y();
    node.position({ x: 0, y: 0 });

    const snapped = snapTranslation({
      points: origin.points,
      dx: rawDx,
      dy: rawDy,
      others: getOtherPoints(id),
      threshold: getSnapThreshold(),
      enabled: snapEnabled,
    });

    setGuides(snapped.guides);
    setShapes((prev) =>
      prev.map((shape) => {
        if (shape.id !== id) return shape;
        return {
          ...shape,
          points: origin.points.map((value, index) =>
            value + (index % 2 === 0 ? snapped.dx : snapped.dy)
          ),
        };
      })
    );
  };

  const handleShapeDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    e.target.position({ x: 0, y: 0 });
    shapeDragOriginRef.current = null;
    setGuides([]);
  };

  const handleVertexDrag = (
    id: number,
    anchor: number,
    e: Konva.KonvaEventObject<DragEvent>
  ) => {
    const { x, y } = e.target.position();

    const snapped = snapVertex({
      point: { x, y },
      others: getOtherPoints(id),
      threshold: getSnapThreshold(),
      enabled: snapEnabled,
    });

    e.target.position({ x: snapped.x, y: snapped.y });
    setGuides(snapped.guides);
    setShapes((prev) =>
      prev.map((shape) => {
        if (shape.id !== id) return shape;
        const points = [...shape.points];
        points[anchor * 2] = snapped.x;
        points[anchor * 2 + 1] = snapped.y;
        return { ...shape, points };
      })
    );
  };

  const handleRotateStart = (shape: Shape) => {
    const stage = stageRef.current;
    if (!stage) return;

    const center = getCentroid(shape.points);
    const pointer = stage.getRelativePointerPosition();
    const startPointerAngle = pointer
      ? Math.atan2(pointer.y - center.y, pointer.x - center.x)
      : -Math.PI / 2;

    rotateOriginRef.current = {
      id: shape.id,
      points: [...shape.points],
      center,
      rotation: shape.rotation ?? 0,
      startPointerAngle,
      handleRadius: getMaxRadius(shape.points, center) + ROTATE_HANDLE_OFFSET,
    };
    dragMovedRef.current = true;
  };

  const handleRotateMove = (
    id: number,
    e: Konva.KonvaEventObject<DragEvent>
  ) => {
    const origin = rotateOriginRef.current;
    const stage = stageRef.current;
    if (!origin || origin.id !== id || !stage) return;

    const pointer = stage.getRelativePointerPosition();
    if (!pointer) return;

    const pointerAngle = Math.atan2(
      pointer.y - origin.center.y,
      pointer.x - origin.center.x
    );
    let delta = pointerAngle - origin.startPointerAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;

    let rotation = origin.rotation + delta;

    if (!e.evt.altKey) {
      rotation = Math.round(rotation / ROTATION_STEP) * ROTATION_STEP;
    }

    const appliedDelta = rotation - origin.rotation;
    setShapes((prev) =>
      prev.map((shape) =>
        shape.id === id
          ? {
              ...shape,
              points: rotatePoints(
                origin.points,
                origin.center,
                appliedDelta
              ),
              rotation,
            }
          : shape
      )
    );

    e.target.position({
      x: origin.center.x + Math.sin(rotation) * origin.handleRadius,
      y: origin.center.y - Math.cos(rotation) * origin.handleRadius,
    });
  };

  const handleRotateEnd = () => {
    rotateOriginRef.current = null;
    setGuides([]);
  };

  const rotateSelectedBy = useCallback(
    (delta: number) => {
      if (selectedId === null) return;
      setShapes((prev) =>
        prev.map((shape) => {
          if (shape.id !== selectedId) return shape;
          const center = getCentroid(shape.points);
          return {
            ...shape,
            points: rotatePoints(shape.points, center, delta),
            rotation: (shape.rotation ?? 0) + delta,
          };
        })
      );
    },
    [selectedId]
  );

  const handleStageClick = () => {
    if (tool === "select") return;

    const point = getMapPoint();
    if (!point) return;

    if (tool === "square" || tool === "triangle") {
      addPresetShape(tool, point.x, point.y);
      return;
    }

    if (tool === "line") {
      if (draftPoints.length === 0) {
        setDraftPoints([point.x, point.y]);
      } else {
        addLine(draftPoints[0], draftPoints[1], point.x, point.y);
      }
      return;
    }

    const stage = stageRef.current;
    const scale = stage?.scaleX() ?? 1;

    if (draftPoints.length >= 6) {
      const distance = Math.hypot(
        point.x - draftPoints[0],
        point.y - draftPoints[1]
      );
      if (distance <= 12 / scale) {
        finishPolygon(draftPoints);
        return;
      }
    }

    setDraftPoints((prev) => [...prev, point.x, point.y]);
  };

  const handleStageDblClick = () => {
    if (tool === "polygon" && draftPoints.length >= 6) {
      finishPolygon(draftPoints);
    }
  };

  const handleStageMouseMove = () => {
    if (tool === "select") return;
    setCursorPos(getMapPoint());
  };

  const syncBorder = () => {
    const stage = stageRef.current;
    const border = borderLayerRef.current;
    if (!stage || !border) return;

    const s = stage.scaleX();
    border.scale({ x: 1 / s, y: 1 / s });
    border.position({ x: -stage.x() / s, y: -stage.y() / s });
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

    const scaleBy = 1.05;
    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const raw = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const newScale = Math.min(4, Math.max(0.2, raw));

    stage.scale({ x: newScale, y: newScale });
    stage.position({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });

    syncBorder();
  };

  const handleExport = () => {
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
  };

  useEffect(() => {
    const container = stageRef.current?.container();
    if (!container) return;
    container.style.cursor = tool === "select" ? "default" : "crosshair";
  }, [tool]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Escape") {
        setDraftPoints([]);
        setCursorPos(null);
        setTool("select");
        return;
      }

      if (
        event.key === "Enter" &&
        tool === "polygon" &&
        draftPoints.length >= 6
      ) {
        finishPolygon(draftPoints);
        return;
      }

      if (
        selectedId !== null &&
        (event.key === "[" || event.key === "]")
      ) {
        event.preventDefault();
        rotateSelectedBy(event.key === "]" ? ROTATION_STEP : -ROTATION_STEP);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tool, draftPoints, finishPolygon, selectedId, rotateSelectedBy]);

  let presetPreview: number[] | null = null;
  if (cursorPos && (tool === "square" || tool === "triangle")) {
    const center = getPresetCenter(tool, cursorPos.x, cursorPos.y);
    presetPreview = buildPresetPoints(tool, center.x, center.y);
  }

  const selectedShape =
    shapes.find((shape) => shape.id === selectedId) ?? null;
  const rotateCenter = selectedShape
    ? getCentroid(selectedShape.points)
    : null;
  const rotateHandle =
    selectedShape && rotateCenter
      ? (() => {
          const raw = getRotationHandlePosition(
            selectedShape.points,
            selectedShape.rotation ?? 0
          );
          const margin = 14;
          return {
            x: Math.min(MAP_WIDTH - margin, Math.max(margin, raw.x)),
            y: Math.min(MAP_HEIGHT - margin, Math.max(margin, raw.y)),
          };
        })()
      : null;

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-sage text-deep py-2">
      <nav aria-label="Navegación del editor">
        <Link
          href="/panel"
          className="fixed left-4 top-4 z-10 inline-flex min-h-11 items-center rounded-lg border border-forest bg-sage px-4 py-2 text-sm font-medium text-deep transition-colors hover:bg-mint motion-reduce:transition-none"
        >
          ← Volver al panel
        </Link>
      </nav>
      <h1 className="text-4xl font-bold mb-4">Crear Mapa</h1>

      <div className="flex flex-row items-start gap-4">
        <div className="flex flex-col">
          <Stage
            ref={stageRef}
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            draggable={tool === "select"}
            onWheel={handleWheel}
            onClick={handleStageClick}
            onDblClick={handleStageDblClick}
            onMouseMove={handleStageMouseMove}
            onMouseDown={(e) => {
              downOnStageRef.current = e.target === e.target.getStage();
              dragMovedRef.current = false;
            }}
            onDragStart={() => {
              dragMovedRef.current = true;
            }}
            onDragMove={syncBorder}
            onMouseUp={() => {
              if (
                tool === "select" &&
                downOnStageRef.current &&
                !dragMovedRef.current
              ) {
                setSelectedId(null);
              }
            }}
          >
            <Layer ref={gridLayerRef} listening={false}>
              {snapEnabled &&
                Array.from(
                  { length: Math.floor(MAP_WIDTH / GRID_SIZE) + 1 },
                  (_, index) => (
                    <Line
                      key={`grid-v-${index}`}
                      points={[
                        index * GRID_SIZE,
                        0,
                        index * GRID_SIZE,
                        MAP_HEIGHT,
                      ]}
                      stroke="#688f7d"
                      strokeWidth={1}
                      opacity={0.35}
                      listening={false}
                    />
                  )
                )}
              {snapEnabled &&
                Array.from(
                  { length: Math.floor(MAP_HEIGHT / GRID_SIZE) + 1 },
                  (_, index) => (
                    <Line
                      key={`grid-h-${index}`}
                      points={[
                        0,
                        index * GRID_SIZE,
                        MAP_WIDTH,
                        index * GRID_SIZE,
                      ]}
                      stroke="#688f7d"
                      strokeWidth={1}
                      opacity={0.35}
                      listening={false}
                    />
                  )
                )}
            </Layer>

            <Layer>
              {shapes.map((shape) => {
                const isSelected = shape.id === selectedId;
                const isHovered = shape.id === hoveredId;
                const isLine = shape.kind === "line";
                const strokeColor = isSelected
                  ? "#113323"
                  : isHovered
                    ? "#688F7D"
                    : isLine
                      ? "#315C48"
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
                  <Line
                    key={shape.id}
                    points={shape.points}
                    closed={shape.kind !== "line"}
                    fill={shape.kind === "line" ? undefined : shape.fill}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    hitStrokeWidth={20}
                    shadowColor={isSelected ? "#113323" : undefined}
                    shadowBlur={isSelected ? 8 : 0}
                    listening={tool === "select"}
                    draggable={tool === "select"}
                    onMouseEnter={(e) => {
                      setHoveredId(shape.id);
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "move";
                    }}
                    onMouseLeave={(e) => {
                      setHoveredId(null);
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "default";
                    }}
                    onMouseDown={() => setSelectedId(shape.id)}
                    onDragStart={() => handleShapeDragStart(shape)}
                    onDragMove={(e) => handleShapeDragMove(shape.id, e)}
                    onDragEnd={handleShapeDragEnd}
                  />
                );
              })}

              {guides.map((guide, index) => (
                <Line
                  key={`guide-${guide.orientation}-${index}`}
                  points={
                    guide.orientation === "v"
                      ? [guide.position, 0, guide.position, MAP_HEIGHT]
                      : [0, guide.position, MAP_WIDTH, guide.position]
                  }
                  stroke="#688f7d"
                  strokeWidth={1.5}
                  dash={[6, 6]}
                  listening={false}
                />
              ))}

              {presetPreview && (
                <Line
                  points={presetPreview}
                  closed
                  fill={fillColor}
                  opacity={0.35}
                  stroke="#113323"
                  strokeWidth={2}
                  dash={[6, 4]}
                  listening={false}
                />
              )}

              {tool !== "select" && draftPoints.length > 0 && cursorPos && (
                <Line
                  points={[
                    ...draftPoints,
                    cursorPos.x,
                    cursorPos.y,
                  ]}
                  stroke="#113323"
                  strokeWidth={2}
                  dash={[8, 6]}
                  listening={false}
                />
              )}

              {tool !== "select" &&
                Array.from(
                  { length: draftPoints.length / 2 },
                  (_, index) => (
                    <Circle
                      key={`draft-${index}`}
                      x={draftPoints[index * 2]}
                      y={draftPoints[index * 2 + 1]}
                      radius={5}
                      fill="#113323"
                      listening={false}
                    />
                  )
                )}

              {tool === "select" &&
                shapes
                  .filter((shape) => shape.id === selectedId)
                  .flatMap((shape) =>
                    Array.from(
                      { length: shape.points.length / 2 },
                      (_, anchor) => (
                        <Circle
                          key={`${shape.id}-${anchor}`}
                          x={shape.points[anchor * 2]}
                          y={shape.points[anchor * 2 + 1]}
                          radius={8}
                          fill="#a4f4cf"
                          stroke="#113323"
                          strokeWidth={2}
                          draggable
                          onDragMove={(e) =>
                            handleVertexDrag(shape.id, anchor, e)
                          }
                          onDragEnd={() => setGuides([])}
                          onMouseEnter={(e) => {
                            const container =
                              e.target.getStage()?.container();
                            if (container) container.style.cursor = "move";
                          }}
                          onMouseLeave={(e) => {
                            const container =
                              e.target.getStage()?.container();
                            if (container) container.style.cursor = "default";
                          }}
                        />
                      )
                    )
                  )}

              {tool === "select" &&
                selectedShape &&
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
                      stroke="#315c48"
                      strokeWidth={1.5}
                      dash={[4, 4]}
                      opacity={0.6}
                      listening={false}
                    />
                    <Circle
                      x={rotateHandle.x}
                      y={rotateHandle.y}
                      radius={9}
                      fill="#a4f4cf"
                      stroke="#113323"
                      strokeWidth={2}
                      draggable
                      onMouseEnter={(e) => {
                        const container = e.target.getStage()?.container();
                        if (container) container.style.cursor = "grab";
                      }}
                      onMouseLeave={(e) => {
                        const container = e.target.getStage()?.container();
                        if (container) container.style.cursor = "default";
                      }}
                      onDragStart={() => handleRotateStart(selectedShape)}
                      onDragMove={(e) =>
                        handleRotateMove(selectedShape.id, e)
                      }
                      onDragEnd={handleRotateEnd}
                    />
                  </>
                )}
            </Layer>

            <Layer ref={borderLayerRef} listening={false}>
              <Rect
                x={4}
                y={4}
                width={792}
                height={592}
                stroke="#315c48"
                strokeWidth={2}
              />
            </Layer>
          </Stage>

          {tool !== "select" && (
            <p className="mt-2 max-w-[800px] text-sm text-zinc-600">
              {tool === "polygon"
                ? "Clic para añadir puntos · doble clic o Enter para cerrar · Esc para cancelar"
                : tool === "line"
                  ? draftPoints.length === 0
                    ? "Haz clic para fijar el inicio de la línea · Esc para cancelar"
                    : "Haz clic para fijar el final de la línea · Esc para cancelar"
                  : `Haz clic en el mapa para colocar el ${
                      tool === "square" ? "cuadrado" : "triángulo"
                    } · Esc para cancelar`}
            </p>
          )}

          {tool === "select" && selectedShape && (
            <p className="mt-2 max-w-[800px] text-sm text-zinc-600">
              Arrastra el tirador superior para girar · Alt para giro libre ·
              [ ] para pasos de 15°
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <button
            onClick={() => {
              setTool("select");
              setDraftPoints([]);
            }}
            className={toolButtonClass(tool === "select")}
            title="Seleccionar y mover figuras"
          >
            <FaArrowPointer />
          </button>

          <button
            onClick={() => {
              setTool("line");
              setDraftPoints([]);
            }}
            className={toolButtonClass(tool === "line")}
            title="Dibujar línea con dos clics"
          >
            <FaPen />
          </button>

          <button
            onClick={() => {
              setTool("square");
              setDraftPoints([]);
            }}
            className={toolButtonClass(tool === "square")}
            title="Colocar cuadrado"
          >
            <FaSquare />
          </button>

          <button
            onClick={() => {
              setTool("triangle");
              setDraftPoints([]);
            }}
            className={toolButtonClass(tool === "triangle")}
            title="Colocar triángulo"
          >
            <FaPlay />
          </button>

          <button
            onClick={() => {
              setTool("polygon");
              setDraftPoints([]);
            }}
            className={toolButtonClass(tool === "polygon")}
            title="Dibujar polígono por puntos"
          >
            <FaDrawPolygon />
          </button>

          <button
            onClick={() => setSnapEnabled((enabled) => !enabled)}
            className={toolButtonClass(snapEnabled)}
            title={
              snapEnabled
                ? "Desactivar imán y rejilla"
                : "Activar imán y rejilla"
            }
            aria-label="Imán y rejilla"
            aria-pressed={snapEnabled}
          >
            <FaMagnet />
          </button>

          <label
            className="flex flex-col items-center gap-1 text-xs"
            title="Color de relleno de las figuras nuevas"
          >
            <span>Color</span>
            <input
              type="color"
              value={fillColor}
              onChange={(e) => setFillColor(e.target.value)}
              className="h-10 w-16 cursor-pointer rounded border border-forest"
            />
          </label>

          <button
            onClick={handleDeleteSelected}
            disabled={selectedId === null}
            className="h-16 w-16 rounded flex items-center justify-center text-2xl font-bold border-2 border-forest bg-transparent text-deep transition-colors enabled:hover:bg-deep enabled:hover:text-mint disabled:border-forest/40 disabled:text-forest/60 disabled:cursor-not-allowed motion-reduce:transition-none"
            title="Borrar figura seleccionada"
          >
            <FaTrash />
          </button>
        </div>
      </div>

      <button
        onClick={handleExport}
        className="mt-4 min-h-11 rounded-lg bg-forest px-5 py-2 font-medium text-mint transition-colors hover:bg-deep motion-reduce:transition-none"
      >
        Guardar PNG
      </button>
    </div>
  );
}
