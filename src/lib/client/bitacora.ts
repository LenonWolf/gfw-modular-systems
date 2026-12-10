import type { PaginaBitacora } from "@/components/panel/panel-data";
import type { AccionBitacora } from "@/lib/validation/panel";
import { api } from "./http";

export type ConsultaBitacora = { accion: AccionBitacora; cursor?: string | null; limite?: number };

export function fetchBitacoraPagina({ accion, cursor, limite }: ConsultaBitacora, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (accion !== "Todas") params.set("accion", accion);
  if (cursor) params.set("cursor", cursor);
  if (limite) params.set("limite", String(limite));
  const query = params.toString();
  const url = `/api/panel/bitacora${query ? `?${query}` : ""}`;
  return signal ? api<PaginaBitacora>(url, { signal }) : api<PaginaBitacora>(url);
}
