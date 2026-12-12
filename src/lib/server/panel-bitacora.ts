import "server-only";
import prisma from "@/lib/prisma";
import type { PaginaBitacora, PanelEvent } from "@/components/panel/panel-data";
import { BITACORA_LIMITE_DEFECTO, codificarCursor, type AccionBitacora, type CursorBitacora } from "@/lib/validation/panel";

// traduce los codigos guardados en la base a textos para la vista
const ACCIONES: Record<string, { action: PanelEvent["action"]; entity: string }> = {
  REGISTRO: { action: "Creación", entity: "Registro de la empresa" },
  MAPA_CREADO: { action: "Creación", entity: "Mapa" },
  MAPA_ACTUALIZADO: { action: "Actualización", entity: "Mapa" },
  MAPA_ELIMINADO: { action: "Eliminación", entity: "Mapa" },
  MAPA_CONSULTADO: { action: "Consulta", entity: "Mapa" },
  AREA_CONSULTADA: { action: "Consulta", entity: "Área" },
  AREA_ACTUALIZADA: { action: "Actualización", entity: "Área" },
  AREA_CONSULTA_FALLIDA: { action: "Seguridad", entity: "Intento fallido de abrir área" },
  AREA_ACTUALIZACION_FALLIDA: { action: "Seguridad", entity: "Intento fallido de editar área" },
  IMAGEN_SUBIDA: { action: "Creación", entity: "Imagen subida" },
  MAPA_CREACION_FALLIDA: { action: "Seguridad", entity: "Intento fallido de crear mapa" },
  MAPA_ACTUALIZACION_FALLIDA: { action: "Seguridad", entity: "Intento fallido de editar mapa" },
  MAPA_CONSULTA_FALLIDA: { action: "Seguridad", entity: "Intento fallido de abrir mapa" },
  MAPA_ELIMINACION_FALLIDA: { action: "Seguridad", entity: "Intento fallido de eliminar mapa" },
  LOGIN_OK: { action: "Acceso", entity: "Inicio de sesión" },
  CIERRE_SESION: { action: "Acceso", entity: "Cierre de sesión" },
  LOGIN_FALLIDO: { action: "Acceso", entity: "Intento de inicio de sesión fallido" },
  LOGIN_BLOQUEO: { action: "Seguridad", entity: "Cuenta bloqueada temporalmente" },
  REVALIDACION_OK: { action: "Acceso", entity: "Revalidación de sesión" },
  REVALIDACION_FALLIDA: { action: "Acceso", entity: "Intento de revalidación fallido" },
  REVALIDACION_BLOQUEO: { action: "Seguridad", entity: "Cuenta bloqueada al revalidar sesión" },
  INVITACION_ENVIADA: { action: "Creación", entity: "Invitación de administrador enviada" },
  INVITACION_REENVIADA: { action: "Actualización", entity: "Invitación de administrador reenviada" },
  CUENTA_ACTIVADA: { action: "Acceso", entity: "Cuenta activada" },
  SOLICITUD_RECUPERACION: { action: "Seguridad", entity: "Solicitud de recuperación de contraseña" },
  CONTRASENIA_RESTABLECIDA: { action: "Seguridad", entity: "Contraseña restablecida" },
  RECUPERACION_CODIGO_INCORRECTO: { action: "Seguridad", entity: "Código de recuperación incorrecto" },
  RECUPERACION_CODIGO_AGOTADO: { action: "Seguridad", entity: "Código de recuperación agotado" },
};

type Detalle = { nombre?: unknown; nombreAnterior?: unknown; areasAgregadas?: unknown; areasEliminadas?: unknown };

// lee el detalle (JSON) sin tronar si viene mal
function leerDetalle(historial: string | null): Detalle {
  if (!historial) return {};
  try {
    const detalle: unknown = JSON.parse(historial);
    return detalle && typeof detalle === "object" ? (detalle as Detalle) : {};
  } catch {
    return {};
  }
}

function contar(valor: unknown) {
  return Array.isArray(valor) ? valor.length : 0;
}

// arma un texto corto: "Mapa: Planta baja (antes «Planta», +1 área)"
function describir(base: string, d: Detalle) {
  let texto = typeof d.nombre === "string" ? `${base}: ${d.nombre}` : base;
  const cambios: string[] = [];
  if (typeof d.nombreAnterior === "string") cambios.push(`antes «${d.nombreAnterior}»`);
  const mas = contar(d.areasAgregadas);
  const menos = contar(d.areasEliminadas);
  if (mas) cambios.push(`+${mas} área${mas === 1 ? "" : "s"}`);
  if (menos) cambios.push(`−${menos} área${menos === 1 ? "" : "s"}`);
  if (cambios.length) texto += ` (${cambios.join(", ")})`;
  return texto;
}

// codigos de la base que corresponden a cada accion filtrable de la vista
const CODIGOS_POR_ACCION = Object.entries(ACCIONES).reduce<Record<string, string[]>>((grupos, [codigo, { action }]) => {
  (grupos[action] ??= []).push(codigo);
  return grupos;
}, {});

export type { PaginaBitacora };
export type OpcionesBitacora = { accion?: AccionBitacora; cursor?: CursorBitacora; limite?: number };

// solo lectura y siempre filtrado por la empresa de la sesion.
// El orden (fecha desc, id asc) es total, asi el cursor no repite ni salta eventos con la misma fecha.
export async function paginaBitacora(
  idEmp: string,
  { accion = "Todas", cursor, limite = BITACORA_LIMITE_DEFECTO }: OpcionesBitacora = {},
): Promise<PaginaBitacora> {
  const filas = await prisma.bitacora.findMany({
    where: {
      idEmp,
      ...(accion !== "Todas" ? { accionBit: { in: CODIGOS_POR_ACCION[accion] ?? [] } } : {}),
      ...(cursor
        ? { OR: [{ fechaBit: { lt: cursor.fecha } }, { fechaBit: cursor.fecha, idBit: { gt: cursor.id } }] }
        : {}),
    },
    orderBy: [{ fechaBit: "desc" }, { idBit: "asc" }],
    // una fila extra indica si hay otra pagina sin hacer un conteo aparte
    take: limite + 1,
    select: {
      idBit: true,
      accionBit: true,
      fechaBit: true,
      historialBit: true,
      administrador: { select: { nombreAdmin: true } },
    },
  });

  const visibles = filas.slice(0, limite);
  const ultima = visibles.at(-1);
  return {
    items: visibles.map((fila) => {
      const info = ACCIONES[fila.accionBit] ?? { action: "Otro" as const, entity: fila.accionBit };
      return {
        id: fila.idBit,
        actor: fila.administrador.nombreAdmin,
        action: info.action,
        entity: describir(info.entity, leerDetalle(fila.historialBit)),
        timestamp: fila.fechaBit.toISOString(),
      };
    }),
    nextCursor: filas.length > limite && ultima ? codificarCursor({ fecha: ultima.fechaBit, id: ultima.idBit }) : null,
  };
}
