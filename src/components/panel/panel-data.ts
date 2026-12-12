import type { RolAdministrador } from "@/lib/admin-roles";

export type PanelIdentity = {
  company: string;
  location: string;
  name: string;
  email: string;
  role: string;
  roleCode: RolAdministrador;
};
export type PanelDoor = {
  id: string;
  edge: number;
  offset: number;
  width: number;
  swing: 1 | -1;
};
export type PanelShape = {
  id: string;
  kind: "line" | "square" | "triangle" | "polygon";
  points: number[];
  fill: string | null;
  areaId?: string;
  doors?: PanelDoor[];
};
export type PanelMap = {
  id: string;
  name: string;
  description: string;
  width?: number;
  height?: number;
  imageSrc?: string | null;
  shapes?: PanelShape[];
};
export type PanelArea = {
  id: string; mapId: string; name: string; description: string; imageSrc?: string | null;
  x: number; y: number; width: number; height: number;
};
export type PanelModule = {
  id: string; areaId: string; title: string; status: "Publicado" | "Borrador"; content: string;
};
export type PanelEvent = {
  id: string; actor: string;
  action: "Creación" | "Actualización" | "Eliminación" | "Consulta" | "Acceso" | "Seguridad" | "Otro";
  entity: string; timestamp: string;
};
// una página de la bitácora; nextCursor es null al llegar al final del historial
export type PaginaBitacora = { items: PanelEvent[]; nextCursor: string | null };
export type PanelAdmin = {
  idAdmin: string;
  nombreAdmin: string;
  correoAdmin: string;
  rolAdmin: "SUPERADMIN" | "ADMIN_EMPRESA" | "OPERADOR";
  esEncargado: boolean;
  cuentaActivada?: boolean;
  intentosFallidos?: number;
  bloqueadoHasta?: string | Date | null;
};
export type PanelResources = {
  maps: PanelMap[]; areas: PanelArea[];
  // null: la sección todavía no tiene fuente de datos real; [] significa que no hay registros
  modules: PanelModule[] | null; events: PanelEvent[] | null;
};

export const previewIdentity: PanelIdentity = {
  company: "Organización de ejemplo", location: "Mérida, Yucatán, México",
  name: "Alex Demo", email: "admin@example.com", role: "Administrador de empresa",
  roleCode: "ADMIN_EMPRESA",
};

export const demoAdmins: PanelAdmin[] = [
  {
    idAdmin: "00000000-0000-4000-8000-000000000001",
    nombreAdmin: "Alex Demo",
    correoAdmin: "admin@example.com",
    rolAdmin: "ADMIN_EMPRESA",
    esEncargado: true,
  },
  {
    idAdmin: "00000000-0000-4000-8000-000000000002",
    nombreAdmin: "Valeria Operación",
    correoAdmin: "operaciones@example.com",
    rolAdmin: "OPERADOR",
    esEncargado: false,
  },
];

export const demoResources: PanelResources & { modules: PanelModule[]; events: PanelEvent[] } = {
  maps: [
    { id: "demo-central", name: "Sede central", description: "Recinto administrativo · Planta baja" },
    { id: "demo-services", name: "Centro de servicios", description: "Recinto de atención · Planta única" },
  ],
  areas: [
    { id: "demo-reception", mapId: "demo-central", name: "Recepción", description: "Punto de bienvenida y orientación para visitantes.", x: 55, y: 190, width: 180, height: 120 },
    { id: "demo-care", mapId: "demo-central", name: "Atención a clientes", description: "Espacio de consulta y acompañamiento a clientes.", x: 55, y: 40, width: 260, height: 125 },
    { id: "demo-admin", mapId: "demo-central", name: "Administración", description: "Área de coordinación y gestión interna del recinto.", x: 340, y: 40, width: 200, height: 125 },
    { id: "demo-meeting", mapId: "demo-central", name: "Sala de reuniones", description: "Espacio de trabajo y encuentros del equipo.", x: 345, y: 190, width: 195, height: 120 },
    { id: "demo-service", mapId: "demo-services", name: "Orientación", description: "Información general sobre los servicios disponibles.", x: 65, y: 65, width: 210, height: 220 },
    { id: "demo-support", mapId: "demo-services", name: "Soporte", description: "Acompañamiento para resolver solicitudes.", x: 310, y: 65, width: 220, height: 220 },
  ],
  modules: [
    { id: "demo-welcome", areaId: "demo-reception", title: "Bienvenida al recinto", status: "Publicado", content: "Conoce los espacios y encuentra el área que necesitas. Acércate a recepción para recibir orientación personalizada." },
    { id: "demo-hours", areaId: "demo-care", title: "Horarios de atención", status: "Publicado", content: "Horario de ejemplo: lunes a viernes de 09:00 a 17:00 h. Estos horarios son ilustrativos y no representan la operación de tu empresa." },
    { id: "demo-guide", areaId: "demo-admin", title: "Guía de servicios", status: "Borrador", content: "Contenido de ejemplo en preparación. Aquí se describirían los servicios y los puntos de contacto de la organización." },
    { id: "demo-meetings", areaId: "demo-meeting", title: "Uso de la sala", status: "Publicado", content: "Espacio destinado a reuniones de equipo. Consulta con el personal responsable antes de utilizarlo." },
    { id: "demo-orientation", areaId: "demo-service", title: "Directorio de servicios", status: "Borrador", content: "Directorio ilustrativo de los servicios disponibles en este recinto." },
  ],
  events: [
    { id: "demo-event-3", actor: "Equipo de demostración", action: "Consulta", entity: "Sede central", timestamp: "2026-10-28T16:45:00Z" },
    { id: "demo-event-2", actor: "Editor de ejemplo", action: "Actualización", entity: "Guía de servicios", timestamp: "2026-10-28T15:20:00Z" },
    { id: "demo-event-1", actor: "Administrador de ejemplo", action: "Creación", entity: "Centro de servicios", timestamp: "2026-10-27T14:00:00Z" },
  ],
};

export function resourceCounts(resources: PanelResources): [number, number, number | null] {
  return [resources.maps.length, resources.areas.length, resources.modules?.length ?? null];
}
export function filterModules(modules: PanelModule[], query: string, status: string) {
  return modules.filter((item) => item.title.toLocaleLowerCase("es-MX").includes(query.trim().toLocaleLowerCase("es-MX")) && (status === "Todos" || item.status === status));
}
export function filterEvents(events: PanelEvent[], query: string, action: string) {
  return events.filter((item) => item.entity.toLocaleLowerCase("es-MX").includes(query.trim().toLocaleLowerCase("es-MX")) && (action === "Todas" || item.action === action));
}
export function eventDate(timestamp: string, timeZone = "UTC") {
  const fecha = new Date(timestamp);
  const texto = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone }).format(fecha);
  return `${texto} ${zonaCorta(fecha, timeZone)}`;
}

// "UTC", "GMT-6", etc. (dateStyle no se puede combinar con timeZoneName)
export function zonaCorta(fecha: Date, timeZone: string) {
  return new Intl.DateTimeFormat("es-MX", { timeZone, timeZoneName: "short" })
    .formatToParts(fecha).find((p) => p.type === "timeZoneName")?.value ?? timeZone;
}