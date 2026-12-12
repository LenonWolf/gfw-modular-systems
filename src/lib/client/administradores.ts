import type { PanelAdmin } from "@/components/panel/panel-data";
import type { CrearAdministradorInput, RolAsignable } from "@/lib/validation/administradores";

export type AdministradoresResponse = {
  administradores: PanelAdmin[];
  currentAdminId?: string;
  canManage?: boolean;
};

export class AdminRequestError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "AdminRequestError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPanelAdmin(value: unknown): value is PanelAdmin {
  if (!isRecord(value)) return false;
  const validRole =
    value.rolAdmin === "SUPERADMIN" ||
    value.rolAdmin === "ADMIN_EMPRESA" ||
    value.rolAdmin === "OPERADOR";
  const validLockedUntil =
    value.bloqueadoHasta === undefined ||
    value.bloqueadoHasta === null ||
    typeof value.bloqueadoHasta === "string" ||
    value.bloqueadoHasta instanceof Date;
  return (
    typeof value.idAdmin === "string" &&
    typeof value.nombreAdmin === "string" &&
    typeof value.correoAdmin === "string" &&
    validRole &&
    typeof value.esEncargado === "boolean" &&
    (value.cuentaActivada === undefined ||
      typeof value.cuentaActivada === "boolean") &&
    (value.intentosFallidos === undefined ||
      typeof value.intentosFallidos === "number") &&
    validLockedUntil
  );
}

function apiErrorMessage(payload: unknown, fallback: string) {
  return isRecord(payload) && typeof payload.error === "string"
    ? payload.error
    : fallback;
}

async function readAdminResponse(
  url: string,
  init: RequestInit,
  fallback: string,
): Promise<unknown> {
  const response = await fetch(url, init);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AdminRequestError(
      apiErrorMessage(payload, fallback),
      response.status,
    );
  }
  return payload;
}

export async function fetchAdministradores(): Promise<AdministradoresResponse> {
  const payload = await readAdminResponse(
    "/api/administradores",
    { method: "GET", headers: { Accept: "application/json" } },
    "No se pudo cargar el equipo de la empresa.",
  );
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.administradores) ||
    !payload.administradores.every(isPanelAdmin) ||
    typeof payload.currentAdminId !== "string" ||
    typeof payload.canManage !== "boolean"
  ) {
    throw new Error("La respuesta de administradores no tiene un formato válido.");
  }
  return {
    administradores: payload.administradores,
    currentAdminId: payload.currentAdminId,
    canManage: payload.canManage,
  };
}

async function readAdminMutation(
  url: string,
  init: RequestInit,
  fallback: string,
): Promise<PanelAdmin> {
  const payload = await readAdminResponse(url, init, fallback);
  if (!isRecord(payload) || !isPanelAdmin(payload.administrador)) {
    throw new Error("La respuesta del servidor no contiene un administrador válido.");
  }
  return payload.administrador;
}

const JSON_HEADERS = { "Content-Type": "application/json", Accept: "application/json" };
const adminUrl = (idAdmin: string) => `/api/administradores/${encodeURIComponent(idAdmin)}`;

export type ActualizarAdministradorVariables =
  | { idAdmin: string; accion: "desbloquear" }
  | { idAdmin: string; accion: "cambiar_rol"; rolAdmin: RolAsignable };

export function crearAdministrador(datos: CrearAdministradorInput) {
  return readAdminMutation(
    "/api/administradores",
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(datos) },
    "No se pudo registrar la cuenta.",
  );
}

export function actualizarAdministrador(variables: ActualizarAdministradorVariables) {
  const body =
    variables.accion === "desbloquear"
      ? { accion: variables.accion }
      : { accion: variables.accion, rolAdmin: variables.rolAdmin };
  return readAdminMutation(
    adminUrl(variables.idAdmin),
    { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(body) },
    variables.accion === "desbloquear"
      ? "No se pudo desbloquear la cuenta."
      : "No se pudo actualizar el rol.",
  );
}

export async function eliminarAdministrador(idAdmin: string): Promise<void> {
  const payload = await readAdminResponse(
    adminUrl(idAdmin),
    { method: "DELETE", headers: { Accept: "application/json" } },
    "No se pudo eliminar la cuenta.",
  );
  if (!isRecord(payload) || payload.ok !== true || payload.idAdmin !== idAdmin) {
    throw new Error("La respuesta del servidor no confirmó la eliminación.");
  }
}

export async function reenviarInvitacion(idAdmin: string): Promise<void> {
  await readAdminResponse(
    `${adminUrl(idAdmin)}/reenviar-invitacion`,
    { method: "POST", headers: { Accept: "application/json" } },
    "No se pudo reenviar la invitación.",
  );
}
