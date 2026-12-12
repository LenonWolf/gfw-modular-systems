import { z } from "zod";

// Acciones que la vista permite filtrar ("Todas" desactiva el filtro).
export const ACCIONES_BITACORA = ["Todas", "Creación", "Actualización", "Eliminación", "Acceso", "Seguridad", "Consulta"] as const;
export type AccionBitacora = (typeof ACCIONES_BITACORA)[number];

export const BITACORA_LIMITE_DEFECTO = 20;
export const BITACORA_LIMITE_MAXIMO = 50;

export type CursorBitacora = { fecha: Date; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// El cursor es opaco para el cliente: base64url de "fechaISO|idBit".
export function codificarCursor({ fecha, id }: CursorBitacora): string {
  return btoa(`${fecha.toISOString()}|${id}`).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodificarCursor(valor: string): CursorBitacora | null {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(valor)) return null;
  let texto: string;
  try {
    texto = atob(valor.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return null;
  }
  const [fechaTexto, id, ...resto] = texto.split("|");
  if (resto.length || !fechaTexto || !id || !UUID.test(id)) return null;
  const fecha = new Date(fechaTexto);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString() !== fechaTexto) return null;
  return { fecha, id };
}

export const bitacoraQuerySchema = z.object({
  accion: z.enum(ACCIONES_BITACORA, { error: "Acción no válida." }).default("Todas"),
  cursor: z
    .string()
    .optional()
    .transform((valor, ctx) => {
      if (valor === undefined || valor === "") return undefined;
      const cursor = decodificarCursor(valor);
      if (!cursor) {
        ctx.addIssue({ code: "custom", message: "La página solicitada no es válida." });
        return z.NEVER;
      }
      return cursor;
    }),
  limite: z.coerce
    .number({ error: "El límite debe ser un número." })
    .int("El límite debe ser un número entero.")
    .min(1, "El límite mínimo es 1.")
    .max(BITACORA_LIMITE_MAXIMO, `El límite máximo es ${BITACORA_LIMITE_MAXIMO}.`)
    .default(BITACORA_LIMITE_DEFECTO),
});

export type BitacoraQuery = z.output<typeof bitacoraQuerySchema>;

export function leerBitacoraQuery(searchParams: URLSearchParams) {
  return bitacoraQuerySchema.safeParse({
    accion: searchParams.get("accion") ?? undefined,
    cursor: searchParams.get("cursor") ?? undefined,
    limite: searchParams.get("limite") ?? undefined,
  });
}
