import type { VisitorMapData } from "@/lib/contracts/map-viewer";

// Datos ficticios precargados. Esta demostración no consulta ninguna base.
export const demoVisitorMap: VisitorMapData = {
  id: "visitor-demo", name: "Sede central", description: "Planta baja · Encuentra el espacio que buscas.", width: 900, height: 600,
  shapes: [
    { id: "reception", kind: "square", fill: "#A4F4CF", areaId: "reception", points: [60, 320, 330, 320, 330, 540, 60, 540], doors: [{ id: "door", edge: 1, offset: 60, width: 48, swing: 1 }] },
    { id: "office", kind: "polygon", fill: "#A9C2B6", areaId: "office", points: [60, 60, 420, 60, 420, 240, 60, 240] },
    { id: "meeting", kind: "polygon", fill: "#A4F4CF", areaId: "meeting", points: [500, 60, 840, 60, 840, 240, 500, 240] },
    { id: "passage", kind: "line", fill: "#315C48", points: [450, 280, 450, 550] },
    { id: "access", kind: "triangle", fill: "#688F7D", points: [670, 360, 780, 520, 560, 520] },
  ],
  areas: [
    { id: "reception", name: "Recepción", description: "Punto de bienvenida y orientación. Aquí puedes solicitar información sobre los servicios y las áreas del recinto.", imageSrc: "/maps/visitor-demo-area.svg" },
    { id: "office", name: "Atención a visitantes", description: "Consulta los servicios disponibles y recibe acompañamiento para encontrar el área que necesitas." },
    { id: "meeting", name: "Sala de reuniones", description: "Espacio destinado a encuentros de trabajo. Consulta su disponibilidad con el personal de recepción." },
  ],
};
