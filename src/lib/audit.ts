import type { Prisma, PrismaClient } from "@prisma/client";
import prisma from "@/lib/prisma";

type Cliente = PrismaClient | Prisma.TransactionClient;

interface EntradaBitacora {
    idEmp: string;
    idAdmin: string;
    accion: string;
    entidad: string;
    detalle?: Record<string, unknown>;
}

// unica funcion que toca la tabla bitacora, solo hace create
// pasa tx para registrar dentro de una transaccion
export async function registrarBitacora(e: EntradaBitacora, db: Cliente = prisma) {
    await db.bitacora.create({
        data: {
            idEmp: e.idEmp,
            idAdmin: e.idAdmin,
            accionBit: e.accion,
            entidadAfectada: e.entidad,
            historialBit: e.detalle ? JSON.stringify(e.detalle) : null,
        },
    });
}
// nunca se ponen contraseñas, hashes, secretos MFA ni tokens en detalle
// la bitacora es inalterable, así que lo que entre ahi se queda para siempre