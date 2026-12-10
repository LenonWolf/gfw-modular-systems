// fetch comun del cliente: sin cache del navegador y con errores legibles
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const text = await response.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* respuesta no JSON */ }
  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
        ? data.error
        : "No se pudo completar la operación";
    throw new ApiError(response.status, message);
  }
  if (text && data === null) throw new ApiError(502, "Respuesta inválida del servidor");
  return data as T;
}

export function esSesionExpirada(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}
