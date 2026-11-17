import "server-only";
import prisma from "../prisma";
import type { PanelEvent } from "@/components/panel/panel-data";

// traduce los codigos guardados en la base a textos para la vista
const ACCIONES: Record<string, { action: PanelEvent["action"]; entity: string }> = {
    REGISTRO: { action: "Creación", entity: "Registro de la empresa" },
    MAPA_CREADO: { action: "Creación", entity: "Mapa" },
    MAPA_ACTUALIZADO: { action: "Actualización", entity: "Mapa" },
    LOGIN_OK: { action: "Acceso", entity: "Inicio de sesión" },
    LOGIN_FALLIDO: { action: "Acceso", entity: "Intento de inicio de sesión fallido" },
    LOGIN_BLOQUEO: { action: "Seguridad", entity: "Cuenta bloqueada temporalmente" },
    SOLICITUD_RECUPERACION: { action: "Seguridad", entity: "Solicitud de recuperación de contraseña" },
    CONTRASENIA_RESTABLECIDA: { action: "Seguridad", entity: "Contraseña restablecida" },
};

// saca el nombre del recurso del detalle (JSON) sin tronar si viene mal
function nombreDe(historial: string | null) {
    if (!historial) return null;
    try {
        const detalle = JSON.parse(historial) as { nombre?: unknown };
        return typeof detalle.nombre === "string" ? detalle.nombre : null;
    } catch {
        return null;
    }
}

// solo lectura y siempre filtrado por la empresa de la sesion
export async function eventosDelPanel(idEmp: string, limite = 200): Promise<PanelEvent[]> {
    const filas = await prisma.bitacora.findMany({
        where: { idEmp },
        orderBy: [{ fechaBit: "desc" }, { idBit: "asc" }],
        take: limite,
        select: {
            idBit: true,
            accionBit: true,
            fechaBit: true,
            historialBit: true,
            administrador: { select: { nombreAdmin: true } },
        },
    });
    
    return filas.map((fila) => {
        const info = ACCIONES[fila.accionBit] ?? { action: "Otro" as const, entity: fila.accionBit };
        const nombre = nombreDe(fila.historialBit);
        return {
            id: fila.idBit,
            actor: fila.administrador.nombreAdmin,
            action: info.action,
            entity: nombre ? `${info.entity}: ${nombre}` : info.entity,
            timestamp: fila.fechaBit.toISOString(),
        };
    });
}