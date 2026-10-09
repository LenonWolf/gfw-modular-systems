"use client";

import { useRef, useState } from "react";
import { Stage, Layer, Rect, Line, Circle } from "react-konva";
import Konva from "konva";
import { FaTrash } from "react-icons/fa";

type LineShape = { id: number; points: number[] };

export default function Mapa() {
  const stageRef = useRef<Konva.Stage>(null);
  const nextId = useRef(1);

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

  /* Exportar Imagen PNG */
  const handleExport = () => {
    if (!stageRef.current) return;

    const dataURL = stageRef.current.toDataURL({ pixelRatio: 2 });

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
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) setSelectedId(null);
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
                    if (container) container.style.cursor = "pointer";
                  }}
                  onMouseLeave={(e) => {
                    setHoveredId(null);
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "default";
                  }}
                  onMouseDown={() => setSelectedId(line.id)}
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

            {/* Borde grueso del Stage (se incluye en el PNG exportado) */}
            <Rect
              x={4}
              y={4}
              width={792}
              height={592}
              stroke="black"
              strokeWidth={8}
              listening={false}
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
