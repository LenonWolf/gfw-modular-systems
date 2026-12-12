import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { hashPassword } from "@/lib/password";
import { registrarBitacora } from "@/lib/audit";
import { AppError, Errores, manejarError } from "@/lib/errors";
import { crearAdministradorSchema } from "@/lib/validation/administradores";
import { ipDe } from "@/lib/server/rate-limit";
import { puedeGestionarRol } from "@/lib/admin-roles";
import { generarToken } from "@/lib/server/recovery-crypto";
import { emitirInvitacion } from "@/lib/server/invitacion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};
const MAX_BODY_BYTES = 4 * 1024;
const HORA_MS = 60 * 60 * 1000;
export const MAX_OPERACIONES_ADMIN_POR_HORA = 30;

const memoriaRateLimit = new Map<string, { ventana: number; conteo: number }>();

export function limpiarMemoriaRateLimitAdmin() {
  memoriaRateLimit.clear();
}

export function puedeGestionarAdmins(rol: string) {
  return rol === "ADMIN_EMPRESA" || rol === "SUPERADMIN";
}

export function verificarOrigenAdmin(req: Request): void {
  let esperado: string;
  try {
    esperado = new URL(process.env.NEXTAUTH_URL ?? "").origin;
  } catch {
    throw new AppError(503, "Servicio no disponible");
  }
  if (req.headers.get("origin") !== esperado) {
    throw new AppError(403, "Solicitud no permitida");
  }
}

export async function leerJsonAdmin(req: Request): Promise<unknown> {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get("content-type") ?? "")) {
    throw new AppError(415, "Formato no permitido");
  }
  const texto = await req.text();
  if (new TextEncoder().encode(texto).length > MAX_BODY_BYTES) {
    throw new AppError(413, "Solicitud demasiado grande");
  }
  try {
    return JSON.parse(texto || "{}");
  } catch {
    throw new AppError(400, "Datos inválidos");
  }
}

export async function verificarLimiteAdmin(
  req: Request,
  idAdmin: string,
  accion: "crear_admin" | "eliminar_admin" | "actualizar_admin",
): Promise<void> {
  const ip = ipDe(req);
  const ventanaTs = Math.floor(Date.now() / HORA_MS) * HORA_MS;
  const clave = `${accion}:${idAdmin}:${ip}`;

  const clienteLimite = (
    prisma as unknown as {
      limiteTasa?: {
        upsert: (args: {
          where: { clave_ventana: { clave: string; ventana: Date } };
          create: { clave: string; ventana: Date; conteo: number };
          update: { conteo: { increment: number } };
          select: { conteo: true };
        }) => Promise<{ conteo: number }>;
      };
    }
  ).limiteTasa;

  if (clienteLimite?.upsert) {
    try {
      const fila = await clienteLimite.upsert({
        where: { clave_ventana: { clave, ventana: new Date(ventanaTs) } },
        create: { clave, ventana: new Date(ventanaTs), conteo: 1 },
        update: { conteo: { increment: 1 } },
        select: { conteo: true },
      });
      if (fila.conteo > MAX_OPERACIONES_ADMIN_POR_HORA) {
        throw new AppError(429, "Demasiadas solicitudes. Inténtalo más tarde.");
      }
      return;
    } catch (error) {
      if (error instanceof AppError) throw error;
    }
  }

  const actual = memoriaRateLimit.get(clave);
  const conteo = actual && actual.ventana === ventanaTs ? actual.conteo + 1 : 1;
  memoriaRateLimit.set(clave, { ventana: ventanaTs, conteo });
  if (conteo > MAX_OPERACIONES_ADMIN_POR_HORA) {
    throw new AppError(429, "Demasiadas solicitudes. Inténtalo más tarde.");
  }
}

export function conRespuestaSeguraAdmin<A extends unknown[]>(
  handler: (req: Request, ...args: A) => Promise<Response>,
) {
  return async (req: Request, ...args: A): Promise<Response> => {
    try {
      const response = await handler(req, ...args);
      for (const [k, v] of Object.entries(NO_STORE_HEADERS)) {
        response.headers.set(k, v);
      }
      return response;
    } catch (error) {
      const response = manejarError(error);
      for (const [k, v] of Object.entries(NO_STORE_HEADERS)) {
        response.headers.set(k, v);
      }
      return response;
    }
  };
}

export const GET = conRespuestaSeguraAdmin(async () => {
  const account = await authorizedAccount();
  if (!account) throw Errores.noAutenticado();

  const rolesVisibles =
    account.rolAdmin === "SUPERADMIN"
      ? undefined
      : { in: ["ADMIN_EMPRESA" as const, "OPERADOR" as const] };

  const administradores = await prisma.administrador.findMany({
    where: {
      idEmp: account.empresa.idEmp,
      ...(rolesVisibles ? { rolAdmin: rolesVisibles } : {}),
    },
    orderBy: [{ esEncargado: "desc" }, { nombreAdmin: "asc" }],
    select: {
      idAdmin: true,
      nombreAdmin: true,
      correoAdmin: true,
      rolAdmin: true,
      esEncargado: true,
      cuentaActivada: true,
      intentosFallidos: true,
      bloqueadoHasta: true,
    },
  });

  return NextResponse.json(
    {
      administradores,
      currentAdminId: account.idAdmin,
      canManage: puedeGestionarAdmins(account.rolAdmin),
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
});

export const POST = conRespuestaSeguraAdmin(async (req: Request) => {
  verificarOrigenAdmin(req);

  const account = await authorizedAccount();
  if (!account) throw Errores.noAutenticado();
  if (!puedeGestionarAdmins(account.rolAdmin)) throw Errores.prohibido();

  await verificarLimiteAdmin(req, account.idAdmin, "crear_admin");

  const rawBody = await leerJsonAdmin(req);
  if (
    typeof rawBody === "object" &&
    rawBody !== null &&
    "rolAdmin" in rawBody &&
    rawBody.rolAdmin === "SUPERADMIN"
  ) {
    throw Errores.prohibido();
  }
  const datos = crearAdministradorSchema.parse(rawBody);
  if (!puedeGestionarRol(account.rolAdmin, datos.rolAdmin)) {
    throw Errores.prohibido();
  }

  const existente = await prisma.administrador.findUnique({
    where: { correoAdmin: datos.correoAdmin },
    select: { idAdmin: true },
  });

  if (existente) {
    throw Errores.conflicto();
  }

  const contraseniaHash = await hashPassword(generarToken());
  const creado = await prisma.$transaction(async (tx) => {
    const nuevo = await tx.administrador.create({
      data: {
        idEmp: account.empresa.idEmp,
        nombreAdmin: datos.nombreAdmin,
        correoAdmin: datos.correoAdmin,
        contraseniaAdmin: contraseniaHash,
        rolAdmin: datos.rolAdmin,
        esEncargado: false,
        cuentaActivada: false,
      },
      select: {
        idAdmin: true,
        nombreAdmin: true,
        correoAdmin: true,
        rolAdmin: true,
        esEncargado: true,
        cuentaActivada: true,
        intentosFallidos: true,
        bloqueadoHasta: true,
      },
    });

    await registrarBitacora(
      {
        idEmp: account.empresa.idEmp,
        idAdmin: account.idAdmin,
        accion: "CREACION_ADMIN",
        entidad: "Administrador",
        detalle: {
          idAdminCreado: nuevo.idAdmin,
          rolAdmin: nuevo.rolAdmin,
        },
      },
      tx,
    );

    return nuevo;
  });

  await emitirInvitacion({
    idAdmin: creado.idAdmin,
    idEmp: account.empresa.idEmp,
    nombreAdmin: creado.nombreAdmin,
    correoAdmin: creado.correoAdmin,
    razonSocial: account.empresa.razonSocial,
    idActor: account.idAdmin,
    accionBitacora: "INVITACION_ENVIADA",
  });

  return NextResponse.json(
    { administrador: creado },
    { status: 201, headers: NO_STORE_HEADERS },
  );
});
