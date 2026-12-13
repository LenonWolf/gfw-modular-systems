import type Konva from "konva";
import { getGridLines } from "@/lib/mapas/geometry";

// Dibuja la cuadrícula visible según el zoom y el desplazamiento actuales del lienzo
export function drawMapGrid(context: Konva.Context, shape: Konva.Shape) {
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
}
