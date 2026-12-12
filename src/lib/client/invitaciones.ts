import { ApiError } from "./http";

export type VerificacionInvitacion = {
  nombreAdmin: string;
  empresa: string;
};

const ERROR_VERIFICACION = "No se pudo comprobar el enlace. Inténtalo de nuevo.";
const ERROR_RED = "No se pudo comprobar el enlace. Revisa tu conexión e inténtalo de nuevo.";

// null = invitación inválida, vencida o usada; lanza ApiError si no se pudo comprobar
export async function verificarInvitacion(
  token: string,
  signal?: AbortSignal,
): Promise<VerificacionInvitacion | null> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/activar-cuenta?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, ERROR_RED);
  }
  const payload: unknown = await response.json().catch(() => null);
  const data = typeof payload === "object" && payload !== null ? payload : null;
  if (!response.ok) {
    const message = data && "error" in data && typeof data.error === "string" ? data.error : ERROR_VERIFICACION;
    throw new ApiError(response.status, message);
  }
  if (
    data &&
    "valido" in data && data.valido === true &&
    "nombreAdmin" in data && typeof data.nombreAdmin === "string" &&
    "empresa" in data && typeof data.empresa === "string"
  ) {
    return { nombreAdmin: data.nombreAdmin, empresa: data.empresa };
  }
  return null;
}
