"use client";

import { useRef, useState } from "react";
import { Stage, Layer, Rect, Line, Circle } from "react-konva";
import Konva from "konva";
import { FaTrash } from "react-icons/fa";

type LineShape = { id: number; points: number[] };

export default function Mapa() {
  const stageRef = useRef<Konva.Stage>(null);
  const borderLayerRef = useRef<Konva.Layer>(null);
  const nextId = useRef(1);
  const downOnStageRef = useRef(false);
  const dragMovedRef = useRef(false);

  const [lines, setLines] = useState<LineShape[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  /* Añadir una línea dinámica al Stage */
  const handleAddLine = () => {
    const points = [
      Math.random() * 800,
      Math.random() * 600,
      Math.random() * 800,
      Math.random() * 600,
    ];

    setLines((prev) => [...prev, { id: nextId.current++, points }]);
  };

  /* Borrar la línea seleccionada */
  const handleDeleteSelected = () => {
    setLines((prev) => prev.filter((line) => line.id !== selectedId));
    setSelectedId(null);
  };

  /* Actualizar un extremo de la línea al arrastrar su handle */
  const handleAnchorDrag = (id: number, anchor: number, e: Konva.KonvaEventObject<DragEvent>) => {
    const { x, y } = e.target.position();

    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const points = [...line.points];
        points[anchor * 2] = x;
        points[anchor * 2 + 1] = y;
        return { ...line, points };
      })
    );
  };

  /* Arrastrar toda la línea moviendo ambos extremos.
     Konva sitúa el nodo en el desplazamiento TOTAL respecto al inicio del drag,
     así que partimos siempre de los puntos originales (no acumulamos). */
  const lineDragOriginRef = useRef<{ id: number; points: number[] } | null>(null);

  const handleLineDragStart = (id: number, points: number[]) => {
    lineDragOriginRef.current = { id, points: [...points] };
    dragMovedRef.current = true;
  };

  const handleLineDragMove = (id: number, e: Konva.KonvaEventObject<DragEvent>) => {
    const origin = lineDragOriginRef.current;
    if (!origin || origin.id !== id) return;

    const node = e.target;
    const dx = node.x();
    const dy = node.y();
    /* Devolvemos el nodo al origen para que la línea renderizada coincida con los puntos */
    node.position({ x: 0, y: 0 });

    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        return {
          ...line,
          points: [
            origin.points[0] + dx,
            origin.points[1] + dy,
            origin.points[2] + dx,
            origin.points[3] + dy,
          ],
        };
      })
    );
  };

  const handleLineDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    e.target.position({ x: 0, y: 0 });
    lineDragOriginRef.current = null;
  };

  /* Mantener el borde fijo: contra-resta la transformación del Stage */
  const syncBorder = () => {
    const stage = stageRef.current;
    const border = borderLayerRef.current;
    if (!stage || !border) return;

    const s = stage.scaleX();
    border.scale({ x: 1 / s, y: 1 / s });
    border.position({ x: -stage.x() / s, y: -stage.y() / s });
  };

  /* Zoom con la rueda del ratón, centrado en el cursor */
  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    /* Punto del mapa bajo el cursor, para que no se desplace al escalar */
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

  /* Exportar Imagen PNG */
  const handleExport = () => {
    const stage = stageRef.current;
    if (!stage) return;

    /* Captura la vista actual: respeta el zoom y el desplazamiento */
    const dataURL = stage.toDataURL({ pixelRatio: 2 });

    const link = document.createElement("a");
    link.download = "mapa.png";
    link.href = dataURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen py-2">
      <h1 className="text-4xl font-bold mb-4">Crear Mapa</h1>

      <div className="flex flex-row items-start gap-4">
        <Stage
          ref={stageRef}
          width={800}
          height={600}
          draggable
          onWheel={handleWheel}
          onMouseDown={(e) => {
            downOnStageRef.current = e.target === e.target.getStage();
            dragMovedRef.current = false;
          }}
          onDragStart={() => {
            dragMovedRef.current = true;
          }}
          onDragMove={syncBorder}
          onMouseUp={() => {
            /* Deseleccionar solo al hacer clic en el fondo, no al panear */
            if (downOnStageRef.current && !dragMovedRef.current) {
              setSelectedId(null);
            }
          }}
        >
          <Layer>
            <Rect x={20} y={20} width={100} height={100} fill="red" listening={false} draggable/>

            {lines.map((line) => {
              const isSelected = line.id === selectedId;
              const isHovered = line.id === hoveredId;

              return (
                <Line
                  key={line.id}
                  points={line.points}
                  stroke={isSelected ? "#e11d48" : isHovered ? "#f59e0b" : "black"}
                  strokeWidth={isSelected ? 6 : 4}
                  hitStrokeWidth={20}
                  shadowColor={isSelected ? "#e11d48" : undefined}
                  shadowBlur={isSelected ? 8 : 0}
                  onMouseEnter={(e) => {
                    setHoveredId(line.id);
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "move";
                  }}
                  onMouseLeave={(e) => {
                    setHoveredId(null);
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "default";
                  }}
                  onMouseDown={() => setSelectedId(line.id)}
                  draggable
                  onDragStart={() => handleLineDragStart(line.id, line.points)}
                  onDragMove={(e) => handleLineDragMove(line.id, e)}
                  onDragEnd={handleLineDragEnd}
                />
              );
            })}

            {/* Handles (extremos) de la línea seleccionada: se pueden arrastrar para cambiar la forma */}
            {lines
              .filter((line) => line.id === selectedId)
              .flatMap((line) =>
                [0, 1].map((anchor) => (
                  <Circle
                    key={`${line.id}-${anchor}`}
                    x={line.points[anchor * 2]}
                    y={line.points[anchor * 2 + 1]}
                    radius={8}
                    fill="#ffffff"
                    stroke="#e11d48"
                    strokeWidth={2}
                    draggable
                    onDragMove={(e) => handleAnchorDrag(line.id, anchor, e)}
                    onMouseEnter={(e) => {
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "move";
                    }}
                    onMouseLeave={(e) => {
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "default";
                    }}
                  />
                ))
              )}

          </Layer>

          {/* Borde fijo del Stage: no se mueve ni escala con el zoom/pan
              (se incluye en el PNG exportado) */}
          <Layer ref={borderLayerRef} listening={false}>
            <Rect
              x={4}
              y={4}
              width={792}
              height={592}
              stroke="black"
              strokeWidth={8}
            />
          </Layer>
        </Stage>

        {/* Columna de acciones */}
        <div className="flex flex-col gap-2">
          {/* Botón cuadrado que añade líneas dinámicamente */}
          <button
            onClick={handleAddLine}
            className="bg-blue-500 hover:bg-blue-700 text-white font-bold h-16 w-16 rounded flex items-center justify-center text-2xl"
            title="Añadir línea"
          >
            +
          </button>

          {/* Botón cuadrado que borra la línea seleccionada */}
          <button
            onClick={handleDeleteSelected}
            disabled={selectedId === null}
            className="bg-red-500 hover:bg-red-700 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white font-bold h-16 w-16 rounded flex items-center justify-center text-2xl"
            title="Borrar línea seleccionada"
          >
            <FaTrash />
          </button>
        </div>
      </div>

      {/*Botón para guardar imagen PNG*/}
      <button
        onClick={handleExport}
        className="mt-4 bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
      >
        Guardar PNG
      </button>
    </div>
  );
}
