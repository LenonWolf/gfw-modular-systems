import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { hashPassword } from "@/lib/password";
import { registrarBitacora } from "@/lib/audit";
import { AppError, Errores, conManejoErrores } from "@/lib/errors";
import { crearAdministradorSchema } from "@/lib/validation/administradores";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function puedeGestionarAdmins(rol: string) {
  return rol === "ADMIN_EMPRESA" || rol === "SUPERADMIN";
}

export const GET = conManejoErrores(async () => {
  const account = await authorizedAccount();
  if (!account) throw Errores.noAutenticado();

  const administradores = await prisma.administrador.findMany({
    where: { idEmp: account.empresa.idEmp },
    orderBy: [{ esEncargado: "desc" }, { nombreAdmin: "asc" }],
    select: {
      idAdmin: true,
      nombreAdmin: true,
      correoAdmin: true,
      rolAdmin: true,
      esEncargado: true,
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

export const POST = conManejoErrores(async (req: Request) => {
  const account = await authorizedAccount();
  if (!account) throw Errores.noAutenticado();
  if (!puedeGestionarAdmins(account.rolAdmin)) throw Errores.prohibido();

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    throw new AppError(400, "Datos inválidos");
  }

  const datos = crearAdministradorSchema.parse(rawBody);
  const contraseniaHash = await hashPassword(datos.contrasenia);

  const existente = await prisma.administrador.findUnique({
    where: { correoAdmin: datos.correoAdmin },
    select: { idAdmin: true },
  });

  if (existente) {
    throw Errores.conflicto();
  }

  const creado = await prisma.$transaction(async (tx) => {
    const nuevo = await tx.administrador.create({
      data: {
        idEmp: account.empresa.idEmp,
        nombreAdmin: datos.nombreAdmin,
        correoAdmin: datos.correoAdmin,
        contraseniaAdmin: contraseniaHash,
        rolAdmin: datos.rolAdmin,
        esEncargado: false,
      },
      select: {
        idAdmin: true,
        nombreAdmin: true,
        correoAdmin: true,
        rolAdmin: true,
        esEncargado: true,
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
          correoAdmin: nuevo.correoAdmin,
          rolAdmin: nuevo.rolAdmin,
        },
      },
      tx,
    );

    return nuevo;
  });

  return NextResponse.json(
    { administrador: creado },
    { status: 201, headers: NO_STORE_HEADERS },
  );
});
